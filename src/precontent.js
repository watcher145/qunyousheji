import { lib, game, get, _status } from "noname";
import dynamicTranslates from "./translate/dynamicTranslate.js";
import { getXiaobaiPack, getChashuiPack, getThreedPack, getThreedGuozhanPack } from "./package.js";
import { qunyou_longwei_tagFilter } from "./skill/sanshe.js";
import { qunyou_clearVisiblePile, qunyou_getVisiblePileTop, qunyou_hasVisiblePile, qunyou_isPileCardVisible, qunyou_markPileVisible } from "./skill/visiblePile.js";
import { setupCunsiUi } from "./skill/cunsiUi.js";

/**
 * 扩展加载时执行：可在此注册 lib.namePrefix、合并 lib.dynamicTranslate 等
 */
export function precontent() {
	// 牌堆可见牌：供本扩展及外部扩展统一读写（数据在 _status，每局重建）
	lib.qunyouVisiblePile = {
		getVisibleTop: qunyou_getVisiblePileTop,
		hasAnyVisible: qunyou_hasVisiblePile,
		isVisible: qunyou_isPileCardVisible,
		markVisible: qunyou_markPileVisible,
		clear: qunyou_clearVisiblePile,
	};
	// 存思（魏华存）牌面呈现与点击手牌数看背面：尽早挂接 ui.click.count
	setupCunsiUi();
	lib.namePrefix.set("群友", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "STXingkai, KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#E0E0E0";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "群友";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("问鼎", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "STLiti, '隶书', KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#FFD700";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "问鼎";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("崖柴", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "KaiTi, '楷体', STKaiti, sans-serif";
			style.fontSize = "12px";
			style.color = "#B388FF";
			style.textShadow = "0 0 1px rgba(0,0,0,0.85), 0 0 2px rgba(0,0,0,0.5)";
			style.fontWeight = "normal";
			style.letterSpacing = "-0.5px";
			span.textContent = "崖柴";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("3D", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "SimHei, '黑体', sans-serif";
			style.fontSize = "12px";
			style.color = "#90EE90";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "3D";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("秋风", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "STXingkai, KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#FF5A36";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "秋风";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("小白", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "SimSun, KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#FFFFFF";
			//style.textShadow = "-1px -1px 0 #000000, 1px -1px 0 #000000, -1px 1px 0 #000000, 1px 1px 0 #000000";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "小白";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("自书", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "KaiTi, '楷体', STKaiti, sans-serif";
			style.fontSize = "11px";
			style.color = "#c8cdd1";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "自书";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("濯名", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "YouYuan, KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#9ec5ff";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "濯名";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set('蝶设', {
        color: '#ff6a6a',
        showName: '蝶',
    });
	// 猫咪大院：仿原生雁翎前缀（library/index.js namePrefix 表"雁翎"项），emoji 作为前缀显示
	lib.namePrefix.set("猫咪", {
		getSpan: () => {
			const span = document.createElement("span");
			span.style.fontFamily = "NonameSuits";
			span.textContent = "🐱";
			return span.outerHTML;
		},
	});
	lib.namePrefix.set("谋", {
		color: "#def7ca",
		nature: "woodmm",
	});
	lib.namePrefix.set("魔", {
		color: "#2e002e",
		nature: "firemm",
	});
	lib.namePrefix.set("嗔", {
		color: "#c8cdd1",
	});
	lib.namePrefix.set("梦", {
		color: "#6affe2",
		nature: "watermm",
	});
	lib.namePrefix.set("武", {
		color: "#c8cdd1",
		nature: "woodmm",
	});
	lib.namePrefix.set("威", {
		color: "#ff9966",
        nature: "glodenmm",
	});
	lib.namePrefix.set("朔", {
		color: "#dbdbdb",
        nature: "glodenmm",
	});
	lib.namePrefix.set("弦", {
		color: "#9ec5ff",
        nature: "watermm",
	});
	lib.namePrefix.set("望", {
		color: "#ffe9a8",
        nature: "shenmm",
	});
	lib.namePrefix.set("晦", {
		color: "#3d3d3d",
        nature: "blackmm",
	});
	lib.namePrefix.set("新", {
		color: "#fefedc",
		nature: "shenmm",
	});
	lib.namePrefix.set("西夏", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "KaiTi, '楷体', STLiti,  '隶书', sans-serif";
			style.fontSize = "11px";
			style.color = "#00c2a8";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "西夏";
			return span.outerHTML;
		},
	});
	// 山河如梦：方正舒体取流动笔意，石青（青绿山水颜料色）+ 深色描边防势力光圈发虚
	lib.namePrefix.set("山河", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "FZShuTi, '方正舒体', STXingkai, KaiTi, '楷体', sans-serif";
			style.fontSize = "12px";
			style.color = "#2c9fcb";
			style.textShadow = "0 0 1px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.55)";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "山河";
			return span.outerHTML;
		},
	});
	// 星玉扩展：华文新魏取玉册碑刻之意（全套前缀未用过的新魏体），芙蓉玉粉 + 深色描边防势力光圈发虚
	lib.namePrefix.set("星玉", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "STXinwei, '华文新魏', FZYaoTi, KaiTi, '楷体', sans-serif";
			style.fontSize = "12px";
			style.color = "#f7a8c4";
			style.textShadow = "0 0 1px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.55)";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "星玉";
			return span.outerHTML;
		},
	});
	// 子子杯：取卡面右下角“子子”落款印的洋红色，楷体加浅描边保证势力光圈上可读
	lib.namePrefix.set("子子", {
		getSpan: () => {
			const span = document.createElement("span"), style = span.style;
			style.writingMode = style.webkitWritingMode = "horizontal-tb";
			style.fontFamily = "STXingkai, KaiTi, '楷体', sans-serif";
			style.fontSize = "11px";
			style.color = "#ff7cc0";
			style.textShadow = "0 0 1px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.55)";
			style.fontWeight = "bold";
			style.letterSpacing = "-0.5px";
			span.textContent = "子子";
			return span.outerHTML;
		},
	});
	// 茶水贤设：🍵 单 emoji 前缀。
	// 为什么不走「换字体+配色」：本扩已有 15 个二字文字前缀，「茶水」有单 emoji 可直读（🍵），
	// 在选将列表里能和其他前缀一眼区分。
	//
	// ⚠️ 写法必须与「猫咪大院」完全一致（见上面 `lib.namePrefix.set("猫咪")`）：
	//    **只设 `fontFamily = "NonameSuits"`，不设 fontSize / lineHeight / verticalAlign**。
	//    emoji 走 `font/suits.woff2` 字形，尺寸由所在行的继承字号决定；一旦手写 fontSize
	//    就会比同排的其他前缀明显偏小（踩过：写了 12px 导致 🍵 比「猫咪」🐱 小一圈）。
	//    同理不要加 filter/lineHeight/verticalAlign —— 都会破坏基线对齐。
	//
	// 本扩唯一的新花样：**逐角色换杯**。`getSpan(prefix, name)` 的第二参就是角色 id，
	//   读 `lib.translate[<id>_teaprefix]` 可单独指定 🫖/🧋/🍃…（缺省 🍵），
	//   只在 `src/character/translate.js` 加一行即可，不必改这里。
	// ⚠️ 链路：get.slimNameHorizontal 会把 `lib.translate[id+"_prefix"]` 按 `|` 拆段、
	//   逐段从译名开头 startsWith 切掉再换成 span —— 所以译名必须真以「茶水」开头，
	//   emoji 只出现在本函数的渲染结果里，**不要写进译名**。
	lib.namePrefix.set("茶水", {
		getSpan: (prefix, name) => {
			const custom = name && lib.translate?.[`${name}_teaprefix`];
			const emoji = typeof custom == "string" && custom.trim() ? custom.trim() : "🍵";
			const span = document.createElement("span");
			span.style.fontFamily = "NonameSuits";
			span.textContent = emoji;
			return span.outerHTML;
		},
	});
	// 注册汉势力
	game.addGroup("han", "汉", "汉势力", {
		color: "#FAD6A2",
		image: "ext:群友设计/image/card/group_han.png",
	});

	// 来自活动武将扩展
	lib.poptip.add({
		name: "奋武技",
		id: "rule_shiwuSkill",
		info: "奋武技的使用次数为本轮你造成和受到的伤害值+1，至多为5。",
	});

	// 蓄势技（rule_xushiSkill）：技能描述内用 ${get.poptip("rule_xushiSkill")} 引用
	lib.poptip.add({
		name: "蓄势技",
		id: "rule_xushiSkill",
		info: "带有蓄势技标签的技能于一局游戏内发动次数上限为1；当牌堆切洗后，重置所有角色拥有的所有蓄势技的已发动次数。拥有蓄势技的角色对每个蓄势技均拥有单独的可执行动作：出牌阶段，你可以弃置三张牌并重置自己于此回合内未发动过的此蓄势技的已发动次数（已发动次数为0的蓄势技不能被主动重置）。",
	});
	lib.poptip.add({
		name: "蓄势",
		id: "rule_xushi",
		info: "选择一个于此回合内未发动过且已发动次数大于0的蓄势技，重置其已发动次数。",
	});

	// 预演（rule_yuyan）：技能描述内用 ${get.poptip("rule_yuyan")} 引用
	lib.poptip.add({
		name: "预演",
		id: "rule_yuyan",
		info: "对应独立流程开始时记录所有角色的体力值；此流程结束时，将所有存活角色的体力值调整至各自的记录值。",
	});

	// ==================== 覆盖（rule_fugai）====================
	// 概念气泡：技能描述内用 ${get.poptip("rule_fugai")} 引用
	lib.poptip.add({
		name: "覆盖",
		id: "rule_fugai",
		info: '当一名角色使用非虚拟的基本牌或普通锦囊牌指定目标后，在它生效前，拥有覆盖类技能的角色可将一张基本牌或普通锦囊牌放置于此牌之上，称为"覆盖"。被覆盖牌的使用者改为对原目标使用覆盖牌（对该牌的所有目标生效），覆盖牌结算后进弃牌堆；若覆盖牌无法对目标生效，则令被覆盖牌无效。',
	});
	// 全局结算替换机制。结算结构参照乐诸葛果「乘烟」dcchengyan（记录挂在牌上 + useCardToBegin 时 setContent），
	// 注册方式参照十周年UI（precontent 里 Object.assign(lib.skill) + game.addGlobalSkill：precontent 执行时
	// package 里的技能尚未合并进 lib.skill，addGlobalSkill 查不到会静默返回 false）。
	// 没有技能发动覆盖时，牌对象的 qunyou_fugai 记录不存在 → 本技能 filter 恒假 → 牌完全按原版结算。
	if (!lib.skill.global.includes("qunyou_fugai_replace")) {
		Object.assign(lib.skill, {
			qunyou_fugai_replace: {
				charlotte: true,
				trigger: { global: "useCardToBegin" },
				forced: true,
				popup: false,
				silent: true,
				firstDo: true,
				filter(event) {
					return Boolean(event.card?.storage?.qunyou_fugai);
				},
				async content(event, trigger, player) {
					const record = trigger.card.storage.qunyou_fugai;
					const cover = record.card;
					// 覆盖牌无法对目标生效（如【闪】无 filterTarget、【桃】对满血目标）→ 被覆盖牌对该目标无效。
					// 只判"允许"不判距离（targetEnabled），与乘烟一致：覆盖后不重查距离
					if (!lib.filter.targetEnabled(cover, trigger.player, trigger.target)) {
						game.log(trigger.card, "被覆盖，对", trigger.target, "无效");
						trigger.cancel();
						return;
					}
					// 改为按覆盖牌的牌名结算（乘烟同款：只换结算 content，不改 event.card——
					// 无懈可否、伤害 tag 仍按原牌判断）
					trigger.setContent(lib.card[cover.name].content);
				},
			},
		});
		game.addGlobalSkill("qunyou_fugai_replace");
	}

	// 龙威（skill/sanshe.js）：让「距离≤1 内有可用龙威持有者」的角色被引擎认为「有【杀】/【闪】」。
	// 否则 skip_shan（"无闪自动取消"）等预检会让没杀/闪的角色**根本不弹响应窗口** → 龙威拦不到。
	// 手法同护驾 hujia（character/standard.js:516-527）/ 激将 jijiang：hasSha()/hasShan()
	// 会回退到 hasSkillTag("respondSha"/"respondShan")（player.js:13516/13535）。
	// ⚠️ 必须做成**全局技能**——预检查的是「被帮助者」的 hasSha/hasShan，不是龙威持有者的。
	if (!lib.skill.global.includes("qunyou_longwei_tag")) {
		Object.assign(lib.skill, {
			qunyou_longwei_tag: {
				charlotte: true,
				ai: {
					respondSha: true,
					respondShan: true,
					skillTagFilter: qunyou_longwei_tagFilter,
				},
			},
		});
		game.addGlobalSkill("qunyou_longwei_tag");
	}

	// 奇兵对【兵临城下】`binglinchengxiax` 的 content 包装**不在这里**：
	// precontent 执行时 `lib.card` 尚未加载（同 lib.skill 的时机问题），`lib.card.binglinchengxiax`
	// 会是 undefined → 包装被静默跳过。已移到 `skill/sanshe.js` 的 `qunyou_qibing.patchBinglin()`
	// （由技能 `init` + 首次使用时调用）。

	/* 分辙全局补丁暂时停用（含修复），排查卡死
	// 分辙：令持有 qunyou_fenzhe_wai 的角色本回合可对游戏外（移出游戏）的角色使用牌。
	// 引擎在目标过滤（lib.filter.targetEnabledx/2/3、targetEnabled）与结算口（content.js:9400/9790）
	// 都按牌定义的 info.includeOut 拦截离场目标，这里按"使用者持有 wai"放行；死亡角色不放行。
	if (!lib.filter.__qunyou_fenzhe_out) {
		lib.filter.__qunyou_fenzhe_out = true;
		const allowOutTarget = (fn) =>
			function (card, player, target) {
				if (
					target && !target.removed && target.isOut() &&
					player && player.isIn() && player.hasSkill("qunyou_fenzhe_wai") && card
				) {
					const info = get.info(card);
					if (info && !info.includeOut) {
						info.includeOut = true;
						try {
							return fn.call(this, card, player, target);
						} finally {
							delete info.includeOut;
						}
					}
				}
				return fn.call(this, card, player, target);
			};
		for (const name of ["targetEnabledx", "targetEnabled", "targetEnabled2", "targetEnabled3"]) {
			// 防御：引擎缺少某个过滤器时跳过，避免包装出调用即抛错的死函数
			if (typeof lib.filter[name] != "function") {
				continue;
			}
			lib.filter[name] = allowOutTarget(lib.filter[name]);
		}
		// 结算口按 get.info(event.card, false).includeOut 判断，窄条件代理放行
		const origInfo = get.info;
		get.info = function (item, player) {
			const result = origInfo.apply(this, arguments);
			if (
				player === false &&
				result && !result.includeOut &&
				typeof item == "object" && item != null && item.name &&
				_status.event?.name == "useCard" &&
				_status.event.player?.hasSkill("qunyou_fenzhe_wai")
			) {
				const proxied = Object.create(result);
				proxied.includeOut = true;
				return proxied;
			}
			return result;
		};
	}
	*/

	// 摄魂：原版【树上开花】的 ai.wuxie 恒为 0（它通常利目标）；摄魂的用法（storage 带标记）对目标是
	// 纯损失（被撕1-2张牌+全手牌展示），这里包一层让 AI 按有害锦囊的惯例决定是否无懈，
	// 其余所有场合原样透传原函数，不影响原版行为
	if (lib.card.kaihua?.ai) {
		const kaihuaWuxie = lib.card.kaihua.ai.wuxie;
		lib.card.kaihua.ai.wuxie = function (target, card, player, viewer, status) {
			if (card?.storage?.qunyou_shehun) {
				if (!target) {
					return 0;
				}
				// 判定结构与乐不思蜀等有害锦囊一致（|态度|过小不出无懈；友方/目标自己出，敌方不出）
				const att = get.attitude(viewer, target) * status;
				return att < 1 ? 0 : att;
			}
			return typeof kaihuaWuxie == "function" ? kaihuaWuxie.call(this, target, card, player, viewer, status) : kaihuaWuxie;
		};
	}

	// 求对：由〖求对〗转化出的【决斗】（VCard 上带 chashui_qiudui_card 标记）对邓展是「有收益」的
	// （戎笔决斗能赢→摸2；输了捡一大把牌）。所以**邓展的队友不该对它出无懈**（原版决斗 ai.wuxie
	// 会把队友当成"帮邓展"而去无懈，等于白亏一张）。其余场合原样透传原函数。
	if (lib.card.juedou?.ai) {
		const juedouWuxie = lib.card.juedou.ai.wuxie;
		lib.card.juedou.ai.wuxie = function (target, card, player, viewer, status) {
			if (card?.chashui_qiudui_card && target?.hasSkill?.("chashui_qiudui")) {
				// target=邓展：队友（viewer 对邓展友善）不出无懈；敌人照常
				const att = get.attitude(viewer, target);
				return att > 0 ? 0 : typeof juedouWuxie == "function" ? juedouWuxie.call(this, target, card, player, viewer, status) : juedouWuxie;
			}
			return typeof juedouWuxie == "function" ? juedouWuxie.call(this, target, card, player, viewer, status) : juedouWuxie;
		};
	}


	for (const key of Object.keys(dynamicTranslates)) {
		if (!lib.dynamicTranslate[key]) {
			lib.dynamicTranslate[key] = dynamicTranslates[key];
		}
	}
	// 若武将译名需前缀着色，与奇臣传一致在此注册，例如：
	// lib.namePrefix.set("群", { color: "#90caf9" });

	// 小白杯：注册为一个**独立的武将包（大包）**，包内按 FreeKill 的「届」分小包。
	// 大包必须走 game.import("character", 包对象)（与活动武将扩展的 11 个包同样写法），
	// 只在主包的 characterSort 里加顶层键是无效的——顶层键必须对应一个真实存在的武将包。
	game.import("character", getXiaobaiPack());

	// 茶水贤设：同构的第二个独立大包（小包表 chashuiSort / getChashuiPack 都在 package.js）
	game.import("character", getChashuiPack());

	// 3D吧赛：同构的第三个独立大包（小包表 threedSort / getThreedPack 都在 package.js）
	game.import("character", getThreedPack());
	// 16J 国战将另用隐藏过滤包登记 onlyguozhan；主 3D 包不整体进入国战过滤。
	const threedGuozhanPack = getThreedGuozhanPack();
	game.import("character", threedGuozhanPack);
	lib.characterGuozhanFilter.add(threedGuozhanPack.name);
}
