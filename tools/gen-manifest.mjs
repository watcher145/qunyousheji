// 生成在线更新清单：file.json（文件路径+大小）与 info.json 的 lastEditTime
// GitHub Actions 在每次推送到 main 后运行本脚本（见 .github/workflows/update-manifest.yml），
// 也可以本地手动运行：node tools/gen-manifest.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.join(__dirname, '..');

// 更新时间取值优先级：命令行参数 > 环境变量 HEAD_COMMIT_TIME（CI 传入触发提交的时间）> 当前时间。
// 同一提交无论何时/何地重新生成，结果字节级一致，避免 CI 重复提交。
let lastEditTime = '';
const timeArgIndex = process.argv.indexOf('--time');
if (timeArgIndex !== -1 && process.argv[timeArgIndex + 1]) {
	lastEditTime = process.argv[timeArgIndex + 1];
} else if (process.env.HEAD_COMMIT_TIME) {
	lastEditTime = formatTime(new Date(process.env.HEAD_COMMIT_TIME));
}
if (!lastEditTime) {
	lastEditTime = formatTime(new Date());
}

function formatTime(date) {
	const parts = new Intl.DateTimeFormat('zh-CN', {
		timeZone: 'Asia/Shanghai',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hour12: false,
	}).formatToParts(date);
	const time = Object.fromEntries(parts.filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
	return `${time.year}/${time.month}/${time.day} ${time.hour}:${time.minute}:${time.second}`;
}

// 文本文件统一按 CRLF 归一后计字节数，二进制文件直接取实际字节数，
// 保证 Windows / Linux（CI）下生成结果一致（与活动武将扩展同款口径）
const getFileSize = filePath => {
	const buffer = fs.readFileSync(filePath);
	if (buffer.includes(0)) return buffer.length;
	return Buffer.byteLength(buffer.toString('utf8').replace(/\r?\n/g, '\r\n'), 'utf8');
};

// 不纳入清单的目录/文件：git 元数据、本地备份、更新临时目录，以及清单自身
const ignoreNames = new Set(['.git', '.github', '.ai-fix-backup', '.vscode', 'node_modules', 'update_temp', 'update_backup']);
const ignoreFiles = new Set(['info.json', 'file.json']);
const walkFiles = dir => {
	let result = [];
	for (const name of fs.readdirSync(dir)) {
		if (ignoreNames.has(name)) continue;
		const fullPath = path.join(dir, name);
		const stat = fs.statSync(fullPath);
		if (stat.isDirectory()) result.push(...walkFiles(fullPath));
		else if (stat.isFile()) {
			const relativePath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
			if (ignoreFiles.has(relativePath)) continue;
			result.push({
				path: relativePath,
				size: getFileSize(fullPath),
			});
		}
	}
	return result;
};

const keepIfSame = process.argv.includes('--keep-if-same');
const files = walkFiles(rootDir).sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const fileJsonPath = path.join(rootDir, 'file.json');
const infoPath = path.join(rootDir, 'info.json');
const info = JSON.parse(fs.readFileSync(infoPath, 'utf8'));

if (keepIfSame && fs.existsSync(fileJsonPath)) {
	try {
		const prev = JSON.parse(fs.readFileSync(fileJsonPath, 'utf8'));
		if (
			prev &&
			typeof prev.lastEditTime === 'string' &&
			prev.lastEditTime === info.lastEditTime &&
			JSON.stringify(prev.files) === JSON.stringify(files)
		) {
			console.log(`更新清单已是最新，跳过重写：${files.length} 个文件，版本时间 ${prev.lastEditTime}`);
			process.exit(0);
		}
	} catch {}
}

fs.writeFileSync(fileJsonPath, JSON.stringify({ lastEditTime, files }, null, '\t') + '\n', 'utf8');
info.lastEditTime = lastEditTime;
fs.writeFileSync(infoPath, JSON.stringify(info, null, '\t') + '\n', 'utf8');

console.log(`更新清单生成完毕：${files.length} 个文件，版本时间 ${lastEditTime}`);
