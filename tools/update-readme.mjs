import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const DIR = dirname(dirname(fileURLToPath(import.meta.url)));

function read(name) {
  return readFileSync(join(DIR, 'src', name), 'utf8');
}

// --- Parse characterSort from package.js ---
const pkgSrc = read('package.js');

function parseObj(src, varName) {
  const rx = new RegExp(`(?:const|let|var)\\s+${varName}\\s*=\\s*(\\{[\\s\\S]*?\\});`, 'm');
  const m = src.match(rx);
  if (!m) throw new Error(`Cannot find ${varName}`);
  return m[1];
}

function parseObjText(text) {
  text = text.replace(/;(\s*[}\]])/g, '$1');
  // 先剥掉行注释（// ...），否则注释会与相邻数组元素被 split(',') 拼成一个脏项，
  // 造成该元素（如紧跟注释的 maokuo_qinyilu）从包列表里丢失、被误判为“未打包”。
  text = text.replace(/\/\/[^\n]*/g, '');
  const result = {};
  const pairRx = /(\w+)\s*:\s*((?:"[^"]*")|(?:\[[\s\S]*?\]))/g;
  let match;
  while ((match = pairRx.exec(text)) !== null) {
    const key = match[1];
    let val = match[2];
    if (val.startsWith('[')) {
      const arrStr = val.slice(1, -1);
      result[key] = arrStr.split(',').map(s => s.trim().replace(/^"|"$/g, '')).filter(Boolean);
    } else {
      result[key] = val.slice(1, -1);
    }
  }
  return result;
}

function parseObjStringValues(text) {
  const result = {};
  // 同时匹配单引号与双引号的字符串值（intro 里含 style="..." 的条目会用单引号包裹）
  const pairRx = /(\w+)\s*:\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)')/g;
  let match;
  while ((match = pairRx.exec(text)) !== null) {
    result[match[1]] = match[2] ?? match[3];
  }
  return result;
}

function parseAllCharacterIds(dataSrc) {
  const ids = [];
  const keyRx = /^\s*(\w+):\s*\{/gm;
  let match;
  while ((match = keyRx.exec(dataSrc)) !== null) {
    ids.push(match[1]);
  }
  return ids;
}

// --- Parse ---
const characterSort = parseObjText(parseObj(pkgSrc, 'characterSort'));
// 小白杯已升级为**独立武将包**（precontent 里 game.import 注册），不再出现在 characterSort，
// 但它的 8 个「届」小包仍要进索引，故单独解析 xiaobaiSort。
const xiaobaiSort = parseObjText(parseObj(pkgSrc, 'xiaobaiSort'));
const xiaobaiIdSet = new Set(Object.values(xiaobaiSort).flat());
// 茶水贤设同理：第二个独立大包（getChashuiPack），小包表 chashuiSort。
const chashuiSort = parseObjText(parseObj(pkgSrc, 'chashuiSort'));
const chashuiIdSet = new Set(Object.values(chashuiSort).flat());
// 3D吧赛：第三个独立大包（getThreedPack），包内按「届」（9J–17J）分小包 threedSort。
const threedSort = parseObjText(parseObj(pkgSrc, 'threedSort'));
const threedIdSet = new Set(Object.values(threedSort).flat());
const sortTranslate = parseObjStringValues(parseObj(pkgSrc, 'characterSortTranslate'));

const introSrc = read('character/intro.js');
const characterIntro = parseObjStringValues(introSrc);

const translateSrc = read('character/translate.js');
const characterTranslate = parseObjStringValues(translateSrc);

const dataSrc = read('character/data.js');
const allIds = parseAllCharacterIds(dataSrc);

// 双面武将的**背面**与正面是同一个角色，README 索引只列一次 —— 否则会出现
// 「小白羊献容、小白羊献容」这种重复行。
// ⚠️ 不能把 dualSideCharacter 的**值**全收进来：正面也会指向背面（互为双面），
//    那样会把正反两面一起排除。按约定只排除 `_hidden` 背面 id。
const dualBackIds = new Set();
for (const m of dataSrc.matchAll(/\b(\w*_hidden)\s*:/g)) dualBackIds.add(m[1]);
const listableIds = (ids) => ids.filter((id) => !dualBackIds.has(id));

// --- Extract designer/source name ---
function extractDesigner(id) {
  const intro = characterIntro[id] || '';
  const m = intro.match(/(?:设计|来源)[：:]\s*([^<。\n]+)/);
  if (m) return m[1].trim();
  return '未知';
}

function getDisplayName(id) {
  return characterTranslate[id] || id;
}

// --- Collect all packaged IDs ---
const packagedIds = new Set();
for (const [pkg, ids] of Object.entries(characterSort)) {
  for (const id of ids) packagedIds.add(id);
}
for (const id of xiaobaiIdSet) packagedIds.add(id);
for (const id of chashuiIdSet) packagedIds.add(id);
for (const id of threedIdSet) packagedIds.add(id);

// 特殊包：这两个包的角色不加后缀
const specialPkgs = new Set(['qunyou_yongdong', 'qunyou_gaijin']);

// --- Classify ---
const packages = {};
const packageModify = {}; // 记录包内角色的修改/补设信息
const gaishe = [];
const needImprove = [];
const collectedDesigner = [];
const collectedSource = [];

for (const id of allIds) {
  // 双面武将背面与正面同属一个角色，索引只列正面一次
  if (dualBackIds.has(id)) continue;
  const intro = characterIntro[id] || '';
  const designer = extractDesigner(id);
  const isBV = /^BV\d/.test(designer);
  const hasSource = intro.includes('来源：');
  const hasModify = intro.includes('修改') || intro.includes('补充');
  const needsImprove = intro.includes('需要改进');
  const isBVOrSourceOnly = /^BV\d/.test(designer) || (intro.includes('来源：') && !intro.includes('设计：'));

  // 检测补设：多作者且有"（补设）"标记，或 设计：xxx && yyy（补设）
  const hasPatch = /设计[：:].*&&.*?[\(（]补设[\)）]/.test(intro) || /[\(（]补设[\)）]/.test(intro);

  if (packagedIds.has(id)) {
    // 来源-only（只有 BV 号/来源、没有设计者）的角色不进包的设计者索引——
    // 包内未打包一视同仁，统一归入「收集到的好设，但只有来源」
    if (isBVOrSourceOnly) {
      collectedSource.push(id);
      continue;
    }
    // 找出角色所属的包
    let charPkg = null;
    for (const [pkg, ids] of Object.entries({ ...characterSort, ...xiaobaiSort, ...chashuiSort, ...threedSort })) {
      if (ids.includes(id)) {
        charPkg = pkg;
        break;
      }
    }
    (packages[charPkg] ??= []).push(id);

    // 记录包内角色的修改/补设后缀（所有包通用：特殊包也加（修改）/（补设）后缀）
    if (charPkg) {
      if (intro.includes('修改') || intro.includes('补充')) {
        packageModify[id] = '修改';
      } else if (hasPatch) {
        packageModify[id] = '补设';
      }
      // 但「改设和补设」专辑只收普通包的（特殊包 yongdong/gaijin 只在自身包内加后缀，不进专辑）
      // 「改设和补设」专辑只收「群友散设(qunyou_sanshe)」里的改/补设角色；
      // 小白杯、茶水贤设、秋风、3D 等其余专题/独立包（统称特殊包）只在自身包内加（修改）/（补设）后缀，不进本专辑。
      if (packageModify[id] && charPkg === 'qunyou_sanshe') {
        gaishe.push(id);
      }
    }
    continue;
  }

  // 未打包角色：加入补设检测（复用外层已声明的 hasPatch）
  if (hasModify || hasPatch) {
    gaishe.push(id);
  } else if (intro.includes('需要改进')) {
    needImprove.push(id);
  } else if (/^BV\d/.test(extractDesigner(id)) || (intro.includes('来源：') && !intro.includes('设计：'))) {
    collectedSource.push(id);
  } else {
    collectedDesigner.push(id);
  }
}

// --- Helpers: merge same-designer entries into one line ---
function makeMergedLines(ids) {
  const groups = {};
  for (const id of ids) {
    const designer = extractDesigner(id);
    const name = getDisplayName(id);
    (groups[designer] ??= []).push(name);
  }
  return Object.entries(groups).map(([designer, names]) =>
    `- \`${designer}\`：${names.join('、')}`
  );
}

// 带后缀的版本：给包内角色加上（修改）/（补设）后缀
function makeMergedLinesWithSuffix(ids) {
  const groups = {};
  for (const id of ids) {
    const designer = extractDesigner(id);
    let name = getDisplayName(id);
    const suffix = packageModify[id];
    if (suffix) name += `（${suffix}）`;
    (groups[designer] ??= []).push(name);
  }
  return Object.entries(groups).map(([designer, names]) =>
    `- \`${designer}\`：${names.join('、')}`
  );
}

// --- Generate sections ---
const sections = [];

// Hardcoded yachaiclan groups: 3 lines by clan family
const yachaiclanGroups = [
  ["yachaiclan_cuiyan", "yachaiclan_wangxiang", "yachaiclan_diaochan", "yachaiclan_wuyi", "yachaiclan_xunyu"],
  ["yachaiclan_luxun", "yachaiclan_lukang", "yachaiclan_luji", "yachaiclan_luyun", "yachaiclan_luji2", "yachaiclan_luyusheng", "yachaiclan_lukai"],
  ["yachaiclan_zhugeliang", "yachaiclan_zhugezhan", "yachaiclan_zhugeshang", "yachaiclan_zhugejin", "yachaiclan_zhugeke", "yachaiclan_zhugedan", "yachaiclan_zhugeliang2"],
];

// Package order: follow characterSort, but yongdong & gaijin are handled separately at the very end
const pkgLast = ['qunyou_yongdong', 'qunyou_gaijin'];
const pkgOrder = Object.keys(characterSort).filter(
  p => !pkgLast.includes(p)
);

// Build package sections (first block)
// 普通包（characterSort）：每个包一个 ### 标题
const pkgSections = [];
for (const pkg of pkgOrder) {
  const ids = packages[pkg];
  if (!ids || ids.length === 0) continue;
  // 「群友散设」现在收纳了所有散装武将，README 标题改为「收集到的好设（群友散设）」
  const pkgName = pkg === 'qunyou_sanshe' ? '收集到的好设（群友散设）' : (sortTranslate[pkg] || pkg);

  let lines;
  if (pkg === 'yachaiclan') {
    lines = yachaiclanGroups.map(group => {
      const names = group.map(id => getDisplayName(id));
      return '- `崖柴xxxF（B站）`：' + names.join('、');
    });
  } else {
    // 包内角色使用带后缀版本
    lines = makeMergedLinesWithSuffix(ids);
  }
  pkgSections.push(`### ${pkgName}\n${lines.join('\n')}`);
}

// 小白杯是**独立大包**（xiaobaiSort 里的 8 个「届」是它的小包）：
// 大包用 ### 写「小白杯」，每个小包用 #### 写届名，小包下面列设计者。
const xiaobaiOrder = Object.keys(xiaobaiSort);
if (xiaobaiOrder.length > 0) {
  const subSections = [];
  for (const pkg of xiaobaiOrder) {
    const ids = listableIds(xiaobaiSort[pkg]);
    if (!ids || ids.length === 0) continue;
    const subName = sortTranslate[pkg] || pkg;
    subSections.push(`#### ${subName}\n${makeMergedLinesWithSuffix(ids).join('\n')}`);
  }
  if (subSections.length > 0) {
    // 大包名固定为「小白杯」（与 package.js 里 getXiaobaiPack 的 name / precontent 注册名一致），
    // 不用 sortTranslate.xiaobai —— 那个键在 pkgPrefixMap 里是「小白」（前缀用），容易取错。
    // 用 <details> 折叠，默认收起。
    pkgSections.push(`<details>\n<summary><b>小白杯</b>（点击展开/收起）</summary>\n\n${subSections.join('\n\n')}\n\n</details>`);
  }
}

// 茶水贤设也是**独立大包**（getChashuiPack），写法与小白杯一致：
// 大包用 #### 写每个专题小包，整体用 <details> 折叠。
const chashuiOrder = Object.keys(chashuiSort);
if (chashuiOrder.length > 0) {
  const subSections = [];
  for (const pkg of chashuiOrder) {
    const ids = listableIds(chashuiSort[pkg]);
    if (!ids || ids.length === 0) continue;
    const subName = sortTranslate[pkg] || pkg;
    subSections.push(`#### ${subName}\n${makeMergedLinesWithSuffix(ids).join('\n')}`);
  }
  if (subSections.length > 0) {
    // 大包名固定「茶水贤设」（= getChashuiPack 的 name / precontent 注册名）；<details> 折叠，默认收起
    pkgSections.push(`<details>\n<summary><b>茶水贤设</b>（点击展开/收起）</summary>\n\n${subSections.join('\n\n')}\n\n</details>`);
  }
}

// 3D吧赛也是**独立大包**（getThreedPack），写法与小白杯、茶水贤设一致：
// 大包用 #### 写每个「届」小包，整体用 <details> 折叠，默认收起。
const threedOrder = Object.keys(threedSort);
if (threedOrder.length > 0) {
  const subSections = [];
  for (const pkg of threedOrder) {
    const ids = listableIds(threedSort[pkg]);
    if (!ids || ids.length === 0) continue;
    const subName = sortTranslate[pkg] || pkg;
    subSections.push(`#### ${subName}\n${makeMergedLinesWithSuffix(ids).join('\n')}`);
  }
  if (subSections.length > 0) {
    // 大包名固定「3D吧赛」（= getThreedPack 的 name / precontent 注册名）；<details> 折叠，默认收起
    pkgSections.push(`<details>\n<summary><b>3D吧赛</b>（点击展开/收起）</summary>\n\n${subSections.join('\n\n')}\n\n</details>`);
  }
}

// 「收集到的好设，但只有来源」紧跟「群友散设」：这批角色多为群友散设包内、只知来源未知设计者
const sourceSection = collectedSource.length > 0
  ? '### 收集到的好设，但只有来源\n' + makeMergedLines(collectedSource).join('\n')
  : null;
if (sourceSection) {
  sections.push([...pkgSections.slice(0, 1), sourceSection, ...pkgSections.slice(1)].join('\n\n'));
} else {
  sections.push(pkgSections.join('\n\n'));
}

// Non-package sections
if (collectedDesigner.length > 0) {
  sections.push('\n### 收集到的好设\n' + makeMergedLines(collectedDesigner).join('\n'));
}

if (gaishe.length > 0) {
  const lines = ['#有些设计由于存在强度问题或技能逻辑需要修改或补充，特此列出，欢迎提出意见'];
  for (const id of gaishe) {
    const designer = extractDesigner(id);
    const name = getDisplayName(id);
    const intro = characterIntro[id] || '';
    const modM = intro.match(/修改[：:]\s*([^<。\n]+)/);
    if (modM) {
      lines.push(`- \`${designer}\`：${name}（修改：${modM[1].trim()}）`);
    } else {
      lines.push(`- \`${designer}\`：${name}`);
    }
  }
  sections.push('\n### 改设和补设\n' + lines.join('\n'));
}

if (needImprove.length > 0) {
  sections.push('\n### 需要改进的设计\n' + makeMergedLines(needImprove).join('\n'));
}

// Last packages: 能永动的武将, 有问题的设计 (very end; 带（修改）/（补设）后缀，但不进“改设和补设”专辑)
for (const pkg of pkgLast) {
  const ids = packages[pkg];
  if (!ids || ids.length === 0) continue;
  const pkgName = sortTranslate[pkg] || pkg;
  sections.push(`\n### ${pkgName}\n${makeMergedLinesWithSuffix(ids).join('\n')}`);
}

const newContent = sections.join('\n');

// --- Read current README and replace from "设计者与来源索引" ---
const readmePath = join(DIR, 'README.md');
const readme = readFileSync(readmePath, 'utf8');

const marker = '## 设计者与来源索引';
const idx = readme.indexOf(marker);
if (idx === -1) {
  console.error('Error: Cannot find "## 设计者与来源索引" in README.md');
  process.exit(1);
}

const before = readme.slice(0, idx);
const output = before + marker + '\n\n' + newContent + '\n';

// 沙箱里 writeFileSync 可能 EPERM：加 --stdout 只打印结果，供上层工具写盘。
if (process.argv.includes('--stdout')) {
  process.stdout.write(output);
} else {
  writeFileSync(readmePath, output, 'utf8');
}
