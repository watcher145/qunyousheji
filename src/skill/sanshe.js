import { lib, game, get, ui, _status } from "noname";
import { qunyouYeGain } from "./identityYe.js";
import {
	qunyou_adjustHandTo, qunyou_adjustHpTo, qunyou_aoyue_execute,
	qunyou_cardNameLength,
	qunyou_chouci_discardByName, qunyou_chouci_isNormalTrick,
	qunyou_chouci_namesToRecord, qunyou_chouci_records,
	qunyou_combo_break, qunyou_combo_getDiscardCards, qunyou_combo_isDiscard,
	qunyou_combo_isDraw, qunyou_cuisheng_viewAs, qunyou_cycleState,
	qunyou_danpo_isPhaseUsing, qunyou_danpo_list, qunyou_danpo_matches,
	qunyou_dingyi_targets, qunyou_dusheng_getUnusedSuits,
	qunyou_dusheng_tryBinglin, qunyou_fenzi_maxHandPlayers,
	qunyou_fuzhen_zoneCount, qunyou_gainCount, qunyou_getDiscardSuits,
	qunyou_getPreviousUseNumber, qunyou_getState,
	qunyou_discardCountThisRound,
	qunyou_gouxian_useDamageCards, qunyou_gudan_cleanup,
	qunyou_gudan_discardCards, qunyou_gudan_gainCard, qunyou_gudan_track,
	qunyou_gushe_assignCards, qunyou_gushe_cards,
	qunyou_gushe_getDiscardFromEvent, qunyou_gushe_getLastDiscardCard,
	qunyou_gushe_getTopCard, qunyou_gushe_rank, qunyou_gushe_showCards,
	qunyou_gushe_targets, qunyou_gushe_useRemaining, qunyou_hanguo_visibleTag,
	qunyou_gumingMove, qunyou_skillMove,
	qunyou_haoxianCanGain, qunyou_haoxianGainSequential,
	qunyou_huameng_clear, qunyou_huameng_skillList,
	qunyou_isPositiveMultiple, qunyou_jianjiang_getShownCards,
	qunyou_jianjiang_hasTaggedCard, qunyou_jianjiang_isMinHand,
	qunyou_jianjiang_syncHolder, qunyou_jicheng_addLimitLoss,
	qunyou_jicheng_adjustHand, qunyou_jicheng_finishTurn,
	qunyou_jicheng_options, qunyou_jicheng_redCompareCount,
	qunyou_jicheng_targets, qunyou_jingfa_getCompareEvent,
	qunyou_jingfa_getEventStorage, qunyou_jingfa_sameSuitAndType,
	qunyou_jingfa_sum, qunyou_jingce_clear, qunyou_jingce_modeText,
	qunyou_jingce_recordUse, qunyou_jingce_storage,
	qunyou_jingce_targetCount, qunyou_jingce_usedSuitsText,
	qunyou_jingce_usedTypesText, qunyou_junming_hasUsed,
	qunyou_junming_markUsed, qunyou_longjue_isFull,
	qunyou_longjue_remaining, qunyou_longjue_vcards,
	qunyou_qionfu_basicVcards, qunyou_rongguo_compareCards,
	qunyou_rongguo_targets, qunyou_shenshi_areaTargets,
	qunyou_shenshi_canAddTarget, qunyou_shenshi_canRemoveTarget,
	qunyou_shenshi_getTurnDiscardCards, qunyou_taowei_compare,
	qunyou_taowei_matchStage, qunyou_taowei_reuseCard,
	qunyou_taowei_useCards, qunyou_tongxian_canUse, qunyou_tongxian_type,
	qunyou_turnDiscards, qunyou_turnSuits,
	qunyou_validNumber, qunyou_weitai_isSingleTarget,
	qunyou_weitai_storage, qunyou_weitai_viewAs,
	qunyou_weishi_entries, qunyou_weishi_mark, qunyou_weishi_storage,
	qunyou_xiongbo_compareCards, qunyou_xiongbo_debaters,
	qunyou_xiongbo_majorityTargets, qunyou_xiongbo_selfCards,
	qunyou_yunxian_sameColorActivate, qunyou_zhaduo_compareCards,
	qunyou_zhaduo_nonWinners, qunyou_zhaduo_targets,
	qunyou_zhashu_cards, qunyou_zhashu_clear, qunyou_zhashu_storage,
	qunyou_zhichao_lostEquips, qunyou_zhihu_handCounts,
	qunyou_zhihu_handCountsText, qunyou_zhihu_modeText,
	qunyou_zhihu_noDamage, qunyou_zhihu_storage, qunyou_zhihu_sync,
	qunyou_zhitian_execute,
	qunyou_zhitian_getExecutor, qunyou_zhitian_isDamageUnique,
	qunyou_zhouli_activate, qunyou_zhouli_bottomCards,
	qunyou_zhouli_topCards, qunyou_zhuoqu_addNumber,
	qunyou_zhuoqu_isBlocked, qunyou_zhuoqu_isCurrentUse,
	qunyou_zhuoqu_isOutsideDiscardPhase,
	qunyou_chengshi_restore, qunyou_touxie_candidates, qunyou_isInstantCard,
	qunyou_yinshen_canUse, qunyou_yinshen_records, qunyou_yinshen_usableNames,
	qunyou_lingzhen_limit, qunyou_lingzhen_useLoop
} from "./helpers.js";

// 君侧：两侧牌名的初始分布（六个牌名始终各属一侧，转化与移侧围绕此状态进行）
const XUANDIE_JUNCE_INIT = [
	["sha", "jiu", "tiesuo"],
	["shan", "tao", "guohe"],
];
const xuandie_junce_getSides = (player) => player.storage.xuandie_junce_sides || XUANDIE_JUNCE_INIT;
const xuandie_junce_sideIndexOf = (player, name) => lib.xuandie_junce_getSides(player).findIndex((side) => side.includes(name));

// 相赴：四种差值结果对应的印牌（类别 0相思·杀 1相逢·酒 2相失·闪 3相守·桃）
const XUANDIE_XIANGFU_NAMES = ["sha", "jiu", "shan", "tao"];
// 差值（使用者手牌数−搭档手牌数）调整后的变化：少者摸一张、多者弃一张，故差值向0靠近2；相等则不变
const xuandie_xiangfu_diffAfter = (dOld) => (dOld > 0 ? dOld - 2 : dOld < 0 ? dOld + 2 : 0);
const xuandie_xiangfu_category = (dOld, dNew) => {
	if (dNew === dOld) return 3; // 相守·未变化
	if (dNew === 0) return 1; // 相逢·变为0
	if (dOld * dNew < 0) return 2; // 相失·变为相反数
	return 0; // 相思·正负性不变
};

// 击楫：刷新「击」标记（行三可发动时击字变红）并保证「击」位于「楫」上方
const xuandie_jiji_refreshMark = (player) => {
	const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
	const active = counts[2] <= counts[0] && counts[2] <= counts[1];
	const markJi = player.marks["xuandie_jiji"];
	if (markJi) {
		const el = markJi.querySelector(".skillmark") || markJi.querySelector(".background");
		if (el) el.style.color = active ? "#ff4444" : "";
	}
	const markCard = player.marks["xuandie_jiji_markCard"];
	if (markJi && markCard && markJi.nextElementSibling !== markCard) {
		player.node.marks.insertBefore(markJi, markCard);
	}
};

// 分辙/窮擊 —— 发动时机可移动的双技能公共工具
export const qunyouPhaseNames = ["准备", "摸牌", "出牌", "弃牌", "结束"];
const qunyouPhaseEvents = ["phaseZhunbei", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"];
// 阶段触发事件（phaseXBegin/Before）回调里的 event 就是 phaseX 事件本体，用 event.name 定位阶段
const qunyouPhaseIndex = (event) => qunyouPhaseEvents.indexOf(event.name);

// 挑龙 —— 当前是否处于"打出"（响应）窗口：
// chooseButton.dialog/prompt 里 _status.event 可能是 chooseToUse/chooseToRespond 本体，
// 也可能已被 filterButton 推进到内层 chooseButton 事件，故两级都查
const qunyouTiaolongRespond = () => {
	const evt = _status.event;
	if (!evt) return false;
	if (evt.name == "chooseToRespond") return true;
	const parent = typeof evt.getParent == "function" ? evt.getParent() : null;
	return !!parent?.name && parent.name == "chooseToRespond";
};

// 忌刻 —— 四个固定位次选项（①②③④）；storage 记录已删除项的下标
export const qunyou_jike_del = (player) => player.storage.qunyou_jike_del || [];
export const qunyou_jike_texts = () => [
	`摸两张牌，你于本回合获得${get.poptip("olbihun")}`,
	"此牌目标或结算次数+1",
	"造成1点冰属性伤害",
	"恢复一项并执行之",
];
// ②的两个子可行性。结算+1：响应专用牌（notarget：闪/无懈）的响应在本次结算内完成、无"再结算一次"可言，均不可；目标+1：亦排除置入区域类（装备/延时锦囊：一张实体牌只有一个区域可去，与装备同类）——用引擎"额外指定目标"的标准判定 targetEnabled2（会看牌的 modTarget 标志——酒/无中生有这类 toself 即时牌的 filterTarget 只许自己，canUse 会误判为无人可加，原生额外目标技能如 newjiang.js:1622/7424 即用 targetEnabled2），再配合 targetInRange 保持距离合法性
const qunyou_jike_placement = (card) => {
	const t = get.type(card);
	if (t === "equip" || t === "delay") {
		return true;
	}
	const st = get.subtype(card);
	return !!(st && st.startsWith("equip"));
};
const qunyou_jike_settleable = (trigger) => {
	const card = trigger?.card;
	if (!card) {
		return false;
	}
	return !get.info(card)?.notarget && !qunyou_jike_placement(card);
};
const qunyou_jike_extraTargets = (player, trigger) => {
	const card = trigger?.card;
	if (!card || qunyou_jike_placement(card)) {
		return [];
	}
	return game.filterPlayer(
		(current) => !trigger.targets.includes(current) && lib.filter.targetEnabled2(card, player, current) && lib.filter.targetInRange(card, player, current)
	);
};
// 可执行项：未被删除；②还须当前牌至少一种子可行；④还须存在已删除的①②③可供恢复
const qunyou_jike_selectable = (player, trigger) => {
	const del = lib.qunyou_jike_del(player);
	return ["①", "②", "③", "④"].filter(
		(label, i) =>
			!del.includes(i) &&
			(i !== 1 || qunyou_jike_settleable(trigger) || qunyou_jike_extraTargets(player, trigger).length > 0) &&
			(i !== 3 || del.some((j) => j < 3))
	);
};
// 执行第 i 项效果（不含删除选项），供直接执行与④的"执行该项"复用；返回 false 表示该次执行被放弃（外层不删除选项、不弃牌）
const qunyou_jike_exec = async (player, trigger, i) => {
	if (i === 0) {
		await player.draw(2);
		player.addTempSkill("olbihun", "phaseAfter");
	} else if (i === 1) {
		const canSettle = qunyou_jike_settleable(trigger);
		const extra = qunyou_jike_extraTargets(player, trigger);
		if (canSettle && extra.length) {
			// 两种子都可行：二选一，取消则视为放弃本项
			const sub = await player
				.chooseControl("目标", "结算", "cancel2")
				.set("prompt", "忌刻：为此牌选择目标+1或结算次数+1")
				.set("choiceList", ['<span class="bluetext">此牌目标+1</span>', '<span class="bluetext">此牌结算次数+1</span>'])
				.set("ai", () => (_status.event.controls.includes("目标") ? "目标" : "结算"))
				.forResult();
			if (sub?.control === "目标") {
				const targetResult = await player
					.chooseTarget("忌刻：为此牌额外指定一个目标", (card, p, target) => extra.includes(target))
					.set("ai", (target) => get.effect(target, trigger.card, player, player))
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) {
					return false;
				}
				trigger.targets.addArray(targetResult.targets);
			} else if (sub?.control === "结算") {
				trigger.effectCount++;
				game.log(trigger.card, "将额外结算一次");
			} else {
				return false;
			}
		} else if (canSettle) {
			// 仅结算+1可行：跳过二选一
			trigger.effectCount++;
			game.log(trigger.card, "将额外结算一次");
		} else {
			// 仅目标+1可行：直接选目标
			const targetResult = await player
				.chooseTarget("忌刻：为此牌额外指定一个目标", true, (card, p, target) => extra.includes(target))
				.set("ai", (target) => get.effect(target, trigger.card, player, player))
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) {
				return false;
			}
			trigger.targets.addArray(targetResult.targets);
		}
	} else if (i === 2) {
		const result = await player
			.chooseTarget("忌刻：选择一名角色，对其造成1点冰属性伤害", true)
			.set("ai", (target) => {
				const player2 = get.player();
				if (target === player2 || get.attitude(player2, target) > 0) {
					return -20;
				}
				return get.damageEffect(target, player2, player2, "ice") <= -1 ? 10 : -10;
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			return false;
		}
		// damage 事件的 this 是受伤者，传入的 player 参数是伤害来源
		await result.targets[0].damage(player, 1, "ice");
	}
	return true;
};
// 删除/恢复的统一差量入口：每有一次"减少"事件弃一张牌、每有一次"增加"事件摸一张牌（一次操作删多项也只算一次减少）
const qunyou_jike_change = async (player, newDel) => {
	const old = lib.qunyou_jike_del(player);
	const sorted = [...new Set(newDel)].sort((a, b) => a - b);
	const gained = sorted.filter((j) => !old.includes(j));
	const lost = old.filter((j) => !sorted.includes(j));
	if (!gained.length && !lost.length) {
		return;
	}
	player.storage.qunyou_jike_del = sorted;
	if (gained.length && player.countDiscardableCards(player, "he")) {
		await player
			.chooseToDiscard("忌刻：选项总数量减少，弃置一张牌", 1, "he", true)
			.set("ai", (card) => -get.value(card, player))
			.forResult();
	}
	if (lost.length) {
		await player.draw(1);
	}
};

// 散设 — 其余 qunyou_* 技能
// 犷勇②用：你使用的「上张有目标的牌」的所有目标（跳过已离场者；排除当前正在使用的这张）
function qunyouGuangyongLastTargets(player, current) {
	const history = player.getHistory("useCard") || [];
	for (let i = history.length - 1; i >= 0; i--) {
		const evt = history[i];
		if (evt == current) continue;
		const targets = (evt.targets || []).filter((target) => target.isIn());
		if (targets.length) return targets;
	}
	return [];
}
lib.qunyouGuangyongLastTargets = qunyouGuangyongLastTargets;

// 戰危：X = 本回合进入弃牌堆、且当前仍在弃牌堆的【杀】数量
// 原生写法 get.discarded().filterInD("d")（对齐「金烬」olsbjinjin onlyOL/skill.js:3386、
// 「圆融」dcyuanrong、本包「织宫」qunyou_zhigong）—— 已被拿走的不算，同一张牌只算一次。
function qunyou_zhanwei2_shaCount() {
	return get
		.discarded()
		.filter((card) => get.itemtype(card) === "card" && get.name(card, false) === "sha")
		.filterInD("d").length;
}

// 蠻服：本次事件中"不因使用而置入弃牌堆"的牌（任意角色）
function qunyou_manfu_discardCards(event) {
	if (!event) return [];
	// 使用牌路径：cardsDiscard → orderingDiscard → useCard；打出走 respond，不算"使用"
	if (event.name === "cardsDiscard") {
		const evt = event.getParent();
		if (evt && evt.name === "orderingDiscard") {
			const src = evt.relatedEvent || evt.getParent();
			if (src && src.name === "useCard") return [];
		}
	}
	const cards = event.name === "cardsDiscard" || typeof event.getd !== "function" ? event.cards || [] : event.getd();
	return (cards || []).filter((card) => card && get.itemtype(card) === "card" && get.position(card, true) === "d");
}

// 蠻服：本次进弃牌堆的牌中、本回合尚未因此技能获得过的花色
function qunyou_manfu_availableSuits(player, cards) {
	const used = player.storage.qunyou_manfu_used || [];
	const suits = [];
	for (const card of cards) {
		const suit = get.suit(card, false);
		if (!lib.suit.includes(suit) || used.includes(suit) || suits.includes(suit)) continue;
		suits.push(suit);
	}
	return suits;
}

// 王號：与你距离为1、且有【杀】可交的群势力其他角色
function qunyou_wanghao_targets(player) {
	return game.filterPlayer((current) => {
		if (current === player || !current.isIn()) return false;
		if (current.group !== "qun") return false;
		if (player.distanceTo(current) !== 1) return false;
		return current.countCards("h", (card) => get.name(card, current) === "sha") > 0;
	});
}

// 龙辔：四个主要阶段各自盯一个手牌数名次（第五大→判定、第四大→摸牌、第三大→出牌、第二大→弃牌）。
// 并列手牌数共享同一名次且下一名次不跳号：手牌数降序去重后的第 N 个值即"第N大"。
const QUNYOU_LONGPEI_RANKS = { phaseJudge: 5, phaseDraw: 4, phaseUse: 3, phaseDiscard: 2 };
const QUNYOU_LONGPEI_PHASES = ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard"];
const QUNYOU_LONGPEI_PHASE_TEXT = { phaseJudge: "判定阶段", phaseDraw: "摸牌阶段", phaseUse: "出牌阶段", phaseDiscard: "弃牌阶段" };
const qunyou_longpei_inGame = () => game.filterPlayer(() => true);
function qunyou_longpei_rank(player) {
	const counts = qunyou_longpei_inGame().map((current) => current.countCards("h")).unique();
	counts.sort((a, b) => b - a);
	return counts.indexOf(player.countCards("h")) + 1;
}
// 「第N大」本局不再可能：名次要有 N 个不同的手牌数、即至少 N 名角色。这里把离场角色也算进来，
// 因为离场者还会回到场上（outCount 每轮减一，player.js:9574 in()），只有连他们加起来都不够 N 人才是真的永不可达
const qunyou_longpei_impossible = (rank) => game.filterPlayer(() => true, null, true).length < rank;
const qunyou_longpei_rankName = (rank) => `第${["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][rank - 1] || rank}大`;
// mark 悬浮用的状态速览：一行一档，不挤占固定高度的标记窗口
function qunyou_longpei_stateText(player) {
	const extra = player.storage.qunyou_longpei_extra || [];
	const lines = QUNYOU_LONGPEI_PHASES.map((phase) => {
		const state = extra.includes(phase) ? "每回合额外执行" : "未补偿";
		return `${QUNYOU_LONGPEI_PHASE_TEXT[phase]}（需${qunyou_longpei_rankName(QUNYOU_LONGPEI_RANKS[phase])}）：${state}`;
	});
	const inGame = qunyou_longpei_inGame().length;
	const total = game.filterPlayer(() => true, null, true).length;
	const count = total > inGame ? `场上${inGame}名，含离场共${total}名角色` : `场上${inGame}名角色`;
	return `当前手牌数名次：第${qunyou_longpei_rank(player)}（${count}）<br>${lines.join("<br>")}`;
}

// 延跸：本体与其标记/交还子技能不能当作"可交出的技能"
const QUNYOU_YANBI_SELF = ["qunyou_yanbi", "qunyou_yanbi_mark", "qunyou_yanbi_back"];
const qunyou_yanbi_candidates = (player) =>
	player.skills.filter((id) => {
		const info = lib.skill[id];
		return !!info && !info.fixed && !QUNYOU_YANBI_SELF.includes(id) && !id.startsWith("_");
	});

// 挂到 lib：技能对象的函数体（content/filter/intro）会被 StepCompiler 取源码在全局作用域重编，
// 模块内的局部名编译后不可见（同本文件 qunyouGuangyongLastTargets 的写法）
lib.qunyouLongpeiRanks = QUNYOU_LONGPEI_RANKS;
lib.qunyouLongpeiPhases = QUNYOU_LONGPEI_PHASES;
lib.qunyouLongpeiPhaseText = QUNYOU_LONGPEI_PHASE_TEXT;
lib.qunyouLongpeiRank = qunyou_longpei_rank;
lib.qunyouLongpeiImpossible = qunyou_longpei_impossible;
lib.qunyouLongpeiStateText = qunyou_longpei_stateText;
lib.qunyouYanbiCandidates = qunyou_yanbi_candidates;

// ===== 濯莲 / 清隐 / 止喧 =====
// 清隐的剩余项数直接存 `player.storage.qunyou_qingyin`（数字 0~4）：
// mark 角标与 intro 的 $ 都读这个数字；**不要写 onremove 清 storage**——
// 隐匿会 removeSkill，清掉 storage 会让剩余项数每次隐匿都重置回 4。
const QUNYOU_QINGYIN_TOTAL = 4;
export const QUNYOU_QINGYIN_TEXTS = ["隐匿", "摸X张牌", "受到1点伤害", "使用其中的一张牌"];
export const qunyou_qingyin_len = (player) => {
	const num = player.storage.qunyou_qingyin;
	if (typeof num != "number" || Number.isNaN(num)) {
		return QUNYOU_QINGYIN_TOTAL;
	}
	return Math.max(0, Math.min(QUNYOU_QINGYIN_TOTAL, num));
};
const qunyou_qingyin_setLen = (player, num) => {
	player.storage.qunyou_qingyin = Math.max(0, Math.min(QUNYOU_QINGYIN_TOTAL, num));
	if (player.hasSkill("qunyou_qingyin")) {
		player.markSkill("qunyou_qingyin");
	}
};
// 止喧：本回合（含当前这次）的登场次数。
// showCharacter 事件在 start() 时就写进了全局历史（gameEvent.js:204），
// 所以用「最近的 phase 祖先的 player === 当前回合角色」就能圈定本回合。
const qunyou_zhixuan_count = () => {
	const current = _status.currentPhase;
	if (!current) {
		return 0;
	}
	return game.getGlobalHistory("everything", (evt) => {
		if (evt.name != "showCharacter") {
			return false;
		}
		// 未命中时 getParent 返回 {}（真值），必须核对 .player
		const phase = evt.getParent("phase");
		return phase.player === current;
	}).length;
};
// 再次隐匿：复用 xiaobai.js 里已经调好顺序的本体隐匿镜像（lib.xiaobaiEnterHidden）。
// 那段逻辑（先 removeSkill 再 hiddenSkills.addArray、nohp/rawHp、unseen 类名）踩过坑，
// 这里只做守卫，不重复实现。
const qunyou_enterHidden = (player) => {
	if (player.isUnseen(2)) {
		return false;
	}
	if (typeof lib.xiaobaiEnterHidden != "function") {
		console.error("[群友设计] 隐匿 helper 缺失：lib.xiaobaiEnterHidden（xiaobai.js 未加载？）");
		return false;
	}
	lib.xiaobaiEnterHidden(player);
	return true;
};

// 喝断③：取「当前正在进行的那个阶段」事件 —— 事件链上最近的、名字在 lib.phaseName 里的祖先。
// ⚠️ 不能用 event.getParent("phase")：那拿到的是**外层整个回合的 phase 事件**（各阶段是
//    phaseUse / phaseDraw 等独立子事件），对它 finish() 会把出牌阶段之后的弃牌阶段、
//    结束阶段一起砍掉 —— 表现为「回合被强制中断」（喝断③原来的 bug 就是这个）。
// ⚠️ 也不能用 getParent(name) 逐个试：未命中时返回 {}（真值），必须核对 .name（R6）。
const sansheHedanPhaseEvent = (event) => {
	let current = event?.parent;
	while (current) {
		if (lib.phaseName.includes(current.name)) {
			return current.finished ? null : current;
		}
		current = current.parent;
	}
	return null;
};
lib.sansheHedanPhaseEvent = sansheHedanPhaseEvent;

lib.qunyouQingyinTotal = QUNYOU_QINGYIN_TOTAL;
lib.qunyouQingyinTexts = QUNYOU_QINGYIN_TEXTS;
lib.qunyouQingyinLen = qunyou_qingyin_len;
lib.qunyouQingyinSetLen = qunyou_qingyin_setLen;
lib.qunyouZhixuanCount = qunyou_zhixuan_count;
lib.qunyouEnterHidden = qunyou_enterHidden;

export const skills = {
// === 翱月 ===
	qunyou_aoyue: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "water",
		group: ["qunyou_aoyue_dying"],
		enable: "phaseUse",
		filter(event, player) {
			return !player.awakenedSkills.includes("qunyou_aoyue") && player.maxHp > 1;
		},
		async content(event, trigger, player) {
			await lib.qunyou_aoyue_execute(player, event.name);
		},
		subSkill: {
			dying: {
				audio: "qunyou_aoyue",
				trigger: { player: "dying" },
				direct: true,
				filter(event, player) {
					return !player.awakenedSkills.includes("qunyou_aoyue") && player.maxHp > 1;
				},
				async content(event, trigger, player) {
					const result = await player.chooseBool(get.prompt2("qunyou_aoyue")).set("choice", true).forResult();
					if (!result?.bool) {
						return;
					}
					player.logSkill("qunyou_aoyue");
					await lib.qunyou_aoyue_execute(player, "qunyou_aoyue");
				},
				sub: true,
			},
			backup: {
				filterCard(card) {
					return get.itemtype(card) === "card";
				},
				position: "hes",
				selectCard: 1,
				popname: true,
				log: false,
				check(card) {
					return 8 - get.value(card);
				},
				precontent(event, trigger, player) {
					player.storage.qunyou_aoyue_count = Math.max(0, (player.storage.qunyou_aoyue_count || 0) - 1);
					player.markSkill("qunyou_aoyue_count");
				},
				sub: true,
			},
			count: {
				charlotte: true,
				mark: true,
				marktext: "月",
				intro: {
					content(_storage, player) {
						return `本次“翱月”还可将${player.storage.qunyou_aoyue_count || 0}张牌当【杀】或【决斗】使用`;
					},
				},
				onremove(player) {
					delete player.storage.qunyou_aoyue_count;
				},
				sub: true,
			},
			reset: {
				charlotte: true,
				trigger: { source: "damageSource" },
				forced: true,
				locked: false,
				popup: false,
				filter(event, player) {
					return !!event.getParent("qunyou_aoyue_backup")?.name && player.awakenedSkills.includes("qunyou_aoyue");
				},
				content(event, trigger, player) {
					player.restoreSkill("qunyou_aoyue");
					game.log(player, "重置了〖翱月〗");
					player.removeSkill(event.name);
				},
				sub: true,
			},
		},
		ai: {
			order: 7.5,
			result: {
				player(player) {
					return player.hp <= 2 ? 2 : 1;
				},
			},
		},
	},
// === 秉德 ===
	qunyou_bingde: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return player.countDiscardableCards(player, "he") >= 3;
		},
		async content(event, trigger, player) {
			const result = await player.chooseToDiscard("秉德：弃置三张牌", 3, "he", true).set("ai", (card) => -get.value(card, player)).forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_bingde");
			await player.draw(2);
		},
		ai: {
			order: 6,
			result: {
				player: 1,
			},
		},
	},
// === 才若 ===
	qunyou_cairuo: {
		audio: 2,
		locked: true,
		forced: true,
		popup: false,
		mark: true,
		marktext: "才",
		mod: {
			maxHandcardFinal(player, num) {
				return lib.skill.qunyou_handcard_delta.trackLimitFinal(player, num);
			},
		},
		init(player) {
			if (!Array.isArray(player.storage.qunyou_cairuo_logs)) {
				player.storage.qunyou_cairuo_logs = [];
			}
			player.storage.qunyou_handcard_last = lib.skill.qunyou_handcard_delta.computeLimit(player);
			player.markSkill("qunyou_cairuo");
		},
		clearPending(player) {
			delete player.storage.qunyou_cairuo_pending;
			delete player.storage.qunyou_cairuo_pending_at;
			delete player.storage.qunyou_cairuo_pending_label;
			delete player.storage.qunyou_cairuo_pending_card;
			delete player.storage.qunyou_cairuo_pending_category;
		},
		isTrickCard(card, player) {
			const t = get.type(card, player);
			const t2 = get.type2(card, player);
			return t === "trick" || t2 === "trick" || t === "delay" || t2 === "delay";
		},
		/** 牌大类：basic / trick / equip / delay 等 */
		getCardCategory(card, player) {
			if (!card) {
				return;
			}
			return get.type(card, player) || get.type(card, null, false);
		},
		isSameCardType(cardA, cardB, player) {
			const skill = lib.skill.qunyou_cairuo;
			const ca = skill.getCardCategory(cardA, player);
			const cb = skill.getCardCategory(cardB, player);
			return ca && cb && ca === cb;
		},
		isNextSameTypeOrTrick(pendingCategory, pendingCard, nextCard, player) {
			const skill = lib.skill.qunyou_cairuo;
			if (skill.isTrickCard(nextCard, player)) {
				return "trick";
			}
			const nextCategory = skill.getCardCategory(nextCard, player);
			const prevCategory = pendingCategory || skill.getCardCategory(pendingCard, player);
			if (prevCategory && nextCategory && prevCategory === nextCategory) {
				return "sameType";
			}
			return false;
		},
		/** 本轮内是否已有人（含自己、此前）使用过该牌名的锦囊/延时锦囊 */
		isTrickNameUsedThisRound(card, player, event) {
			const name = get.name(card, player);
			const skill = lib.skill.qunyou_cairuo;
			return (
				game.getRoundHistory("useCard", (evt) => {
					if (evt === event) {
						return false;
					}
					const p = evt.player;
					if (!p || !evt.card) {
						return false;
					}
					if (!skill.isTrickCard(evt.card, p)) {
						return false;
					}
					return get.name(evt.card, p) === name;
				}).length > 0
			);
		},
		logChange(player, reason, oldLimit, newLimit) {
			if (!Array.isArray(player.storage.qunyou_cairuo_logs)) {
				player.storage.qunyou_cairuo_logs = [];
			}
			let line = reason;
			if (newLimit !== oldLimit) {
				line += `（${get.cnNumber(oldLimit)}→${get.cnNumber(newLimit)}）`;
			} else if (newLimit === 0) {
				line += "（手牌上限已为0，不再减少）";
			}
			player.storage.qunyou_cairuo_logs.push(line);
			game.log(player, "〖才若〗：" + line);
			player.markSkill("qunyou_cairuo");
		},
		intro: {
			markcount(storage, player) {
				return player.getHandcardLimit();
			},
			content(storage, player) {
				const base = Math.max(player.hp, 0);
				const raw = player.storage.qunyou_handcard_delta || 0;
				const offset = Math.max(-base, raw);
				let text = `手牌上限${get.cnNumber(player.getHandcardLimit())}（体力${get.cnNumber(base)}`;
				if (offset) {
					text += offset > 0 ? `+${offset}` : offset;
				}
				text += "）";
				const logs = player.storage.qunyou_cairuo_logs || [];
				if (logs.length) {
					text += "<br>最近记录：<br>" + logs.slice(-6).join("<br>");
				}
				return text;
			},
		},
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			return event.player === player;
		},
		async content(event, trigger, player) {
			const skill = lib.skill.qunyou_cairuo;
			const card = trigger.card;
			const isTrick = skill.isTrickCard(card, player);
			const cardLabel = get.translation(card);
			const useIndex = player.getHistory("useCard").length;
			if (
				player.storage.qunyou_cairuo_pending &&
				typeof player.storage.qunyou_cairuo_pending_at === "number" &&
				useIndex > player.storage.qunyou_cairuo_pending_at
			) {
				const prevLabel = player.storage.qunyou_cairuo_pending_label || "牌";
				const pendingCard = player.storage.qunyou_cairuo_pending_card;
				const pendingCategory = player.storage.qunyou_cairuo_pending_category;
				const match = skill.isNextSameTypeOrTrick(pendingCategory, pendingCard, card, player);
				let reason;
				if (match === "trick") {
					reason = `使用${prevLabel}后下一张${cardLabel}为锦囊牌，手牌上限+1`;
				} else if (match === "sameType") {
					const typeName = get.translation(pendingCategory || skill.getCardCategory(pendingCard, player));
					reason = `使用${prevLabel}后下一张${cardLabel}与其同为${typeName}，手牌上限+1`;
				} else {
					reason = `使用${prevLabel}后下一张${cardLabel}既非锦囊也不与其同类型，手牌上限-1`;
				}
				await lib.skill.qunyou_handcard_delta.applyDelta(player, match ? 1 : -1, {
					skill: "qunyou_cairuo",
					reason,
				});
				skill.clearPending(player);
			}
			if (isTrick) {
				const isRepeat = skill.isTrickNameUsedThisRound(card, player, trigger);
				const reason = isRepeat
					? `本轮场内已使用过${cardLabel}，手牌上限-1`
					: `本轮场内首次使用${cardLabel}，手牌上限+1`;
				await lib.skill.qunyou_handcard_delta.applyDelta(player, isRepeat ? -1 : 1, {
					skill: "qunyou_cairuo",
					reason,
				});
			} else {
				player.storage.qunyou_cairuo_pending = true;
				player.storage.qunyou_cairuo_pending_at = useIndex;
				player.storage.qunyou_cairuo_pending_label = cardLabel;
				player.storage.qunyou_cairuo_pending_card = card;
				player.storage.qunyou_cairuo_pending_category = skill.getCardCategory(card, player);
			}
			player.logSkill("qunyou_cairuo");
		},
		group: ["qunyou_cairuo_clear", "qunyou_cairuo_sync"],
		subSkill: {
			sync: {
				charlotte: true,
				trigger: { player: "changeHpAfter" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					const skill = lib.skill.qunyou_handcard_delta;
					player.storage.qunyou_handcard_last = skill.getLimitBeforeHpChange(player, trigger.num);
					skill.clampOffset(player);
					player.getHandcardLimit();
				},
			},
			clear: {
				charlotte: true,
				trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				async content(event, trigger, player) {
					lib.skill.qunyou_cairuo.clearPending(player);
					delete player.storage.qunyou_cairuo_logs;
				},
			},
		},
	},
	// === 诚质 ===
	qunyou_chengzhi: {
		audio: 2,
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			if (!player.hasHistory('lose')) {
				return false;
			}
			if (!event.player?.isIn()) {
				return false;
			}
			if (player.hasSkill("qunyou_chengzhi_block")) {
				return false;
			}
			return ui.cardPile.hasChildNodes() || ui.discardPile.hasChildNodes();
		},
		// 当前回合角色将获得检索中点数唯一最大的牌:队友才发动,避免资敌
		check(trigger, player) {
			return trigger.player?.isIn?.() && get.attitude(player, trigger.player) > 0;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			// 检索：依次亮出牌堆顶的牌，直到亮出锦囊牌
			const revealed = [];
			let trick = null;
			while (!trick) {
				if (!ui.cardPile.hasChildNodes()) {
					if (!ui.discardPile.hasChildNodes()) {
						break;
					}
					await game.washCard();
					if (!ui.cardPile.hasChildNodes()) {
						break;
					}
				}
				const card = get.cards(1)[0];
				await game.cardsGotoOrdering(card);
				revealed.push(card);
				await target.showCards(card, get.translation(target) + "检索牌堆顶的牌");
				if (get.type2(card) == "trick") {
					trick = card;
				} else {
					await game.delay(0.5);
				}
			}
			if (!revealed.length) {
				return;
			}
			const max = Math.max(...revealed.map(card => get.number(card)));
			const maxCards = revealed.filter(card => get.number(card) == max);
			if (maxCards.length == 1) {
				// 其获得亮出牌中点数唯一最大的牌，你获得剩余亮出的牌
				const card = maxCards[0];
				revealed.remove(card);
				await target.gain(card, "gain2");
				if (revealed.length) {
					await player.gain(revealed, "gain2");
				}
				return;
			}
			// 否则你须将检索的锦囊牌当【无中生有】使用，然后此技能本轮失效
			if (trick) {
				revealed.remove(trick);
				await player.useCard({ name: "wuzhong" }, [trick], player, false);
				// 「此技能本轮失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("qunyou_chengzhi_block", "qunyou_chengzhi");
				player.addTempSkill("qunyou_chengzhi_block", "roundStart");
			}
			// 其余亮出牌置入弃牌堆
			if (revealed.length) {
				for (const card of revealed) {
					card.fix();
					ui.discardPile.appendChild(card);
				}
				game.log(target, "将", revealed, "置入了弃牌堆");
			}
		},
		subSkill: {
			block: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_chengzhi_block");
				},
			},
		},
	},
	// === 赤途 ===
	qunyou_chitu: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { source: "damage", player: "damage" },
		filter(event, player) {
			// 你造成伤害 → 展示受伤角色；你受到伤害 → 展示伤害来源
			const target = event.player == player ? event.source : event.player;
			return !!target?.isIn();
		},
		async content(event, trigger, player) {
			const target = trigger.player == player ? trigger.source : trigger.player;
			// 展示目标角色的所有手牌，X 为其中花色数
			const hand = target.getCards("h");
			if (hand.length) {
				await target.showCards(hand, get.translation(target) + "的手牌");
			}
			const X = new Set(hand.map(card => get.suit(card)).filter(suit => suit && suit != "none")).size;
			// 将挑龙转至第X项；同项视为无法转换
			let converted = false;
			if (X >= 1 && X <= 4) {
				const state = player.storage.qunyou_tiaolong || 0;
			if (state != X - 1) {
				player.storage.qunyou_tiaolong = X - 1;
				player.updateMarks("qunyou_tiaolong");
				game.log(player, "将", "#g【挑龙】", "转至了第" + get.cnNumber(X) + "项");
				converted = true;
			}
		}
		if (converted) {
			// 摸至X张牌：把手牌补到X张，已≥X则不摸
			await player.draw(Math.max(0, X - player.countCards("h")));
			return;
		}
			// 若无法转换，你回复1点体力
			if (player.isDamaged()) {
				await player.recover();
				return;
			}
			// 若无法回复，其重铸两张红色牌
			const recastable = target.getCards("hes", card => get.color(card) == "red" && target.canRecast(card));
			if (recastable.length >= 2) {
				const result = await target
					.chooseCard("hes", 2, true, "赤途：请重铸两张红色牌")
					.set("filterCard", card => get.color(card) == "red" && get.player().canRecast(card))
					.set("ai", card => 6 - get.value(card))
					.forResult();
				if (result?.cards?.length == 2) {
					await target.recast(result.cards);
					return;
				}
			}
			// 若无法重铸，你摸三张牌
			await player.draw(3);
		},
	},
// === 冲阵 ===
	qunyou_chongzhen: {
		audio: 2,
		// 自己使用或打出基本牌后；或【龙威】令其他角色使用或打出基本牌后
		// （龙威替代的使用/打出事件 player 是被帮助者，故用 global + event.skill 判定）
		trigger: { global: ["useCardAfter", "respondAfter"] },
		filter(event, player) {
			if (event.player != player && event.skill != "qunyou_longwei") return false;
			if (get.type2(event.card, false) != "basic") return false;
			return game.hasPlayer((target) => target != player && target.isIn() && player.inRange(target));
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseTarget("冲阵：你可以与攻击范围内的一名角色交换位置", (card, me, target) => target != me && me.inRange(target))
				.forResult();
			if (!result?.bool || !result.targets?.length) return void (event.result = { bool: false });
			event.result = { bool: true, cost_data: { target: result.targets[0] } };
		},
		async content(event, trigger, player) {
			const target = event.cost_data.target;
			if (!target?.isIn() || !player.isIn()) return;
			// 本回合内已换过位 → 回合结束时需换回本回合起始位置
			player.storage.qunyou_chongzhen_swapped = true;
			// 官方换位写法：game.broadcastAll 包 game.swapSeat
			// （swapSeat 会调 arrangePlayers 重排座位链，换位后 getSeatNum/inRange 都变了）
			game.broadcastAll((t1, t2) => game.swapSeat(t1, t2), player, target);
		},
		// 触发技的发动意愿走顶层 check：只有攻击范围内存在敌方角色时才值得换位
		check(event, player) {
			return game.hasPlayer((target) => {
				if (target == player || !target.isIn() || !player.inRange(target)) return false;
				return get.attitude(player, target) < 0;
			});
		},
		group: ["qunyou_chongzhen_seat", "qunyou_chongzhen_reset"],
		subSkill: {
			// 每回合开始时记录自己所在的位置（座位号）
			seat: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "phaseBegin" },
				content(event, trigger, player) {
					player.storage.qunyou_chongzhen_seat = player.getSeatNum();
				},
			},
			// 本回合结束时，与本回合开始时位置上的角色交换位置（复位）
			reset: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "phaseEnd" },
				filter(event, player) {
					return player.storage.qunyou_chongzhen_swapped === true;
				},
				async content(event, trigger, player) {
					player.storage.qunyou_chongzhen_swapped = false;
					const seat = player.storage.qunyou_chongzhen_seat;
					if (typeof seat != "number" || !player.isIn()) return;
					const target = game.filterPlayer((current) => current != player && current.isIn() && current.getSeatNum() == seat)[0];
					if (!target) return;
					game.broadcastAll((t1, t2) => game.swapSeat(t1, t2), player, target);
				},
			},
		},
	},
// === 愁辞 ===
	qunyou_chouci: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		mark: true,
		marktext: "辞",
		init(player) {
			qunyou_chouci_records(player);
		},
		onremove(player) {
			delete player.storage.qunyou_chouci;
		},
		intro: { content: "已记录牌名：$" },
		group: ["qunyou_chouci_record_use"],
		trigger: {
			global: "phaseJieshuBegin",
		},
		filter(event, player) {
			return qunyou_chouci_records(player).length > 0;
		},
		async content(event, trigger, player) {
			const records = lib.qunyou_chouci_records(player);
			const list = records.map((name) => ["锦囊", "", name]);
			const chosen = await player
				.chooseButton(["愁辞：请选择要移除的牌名", [list, "vcard"]], true)
				.set("ai", (button) => {
					const name = button.link[2];
					const cardLike = { name, isCard: true };
					if (player.hasUseTarget(cardLike, true, false)) {
						return 2 + player.getUseValue(cardLike, null, true);
					}
					return lib.qunyou_chouci_discardByName(name).reduce((sum, card) => sum + get.value(card, player), 0);
				})
				.forResult();
			if (!chosen?.bool || !chosen.links?.length) {
				return;
			}
			const name = chosen.links[0][2];
			player.unmarkAuto("qunyou_chouci", [name]);
			game.log(player, "移除了", `#y${get.translation(name)}`, "并发动了", "#g【愁辞】");
			const cardLike = { name, isCard: true };
			const choices = [];
			if (player.hasUseTarget(cardLike, true, false)) {
				choices.push("视为使用此牌");
			}
			const discardCards = lib.qunyou_chouci_discardByName(name);
			if (discardCards.length) {
				choices.push("从弃牌堆中获得与此牌名相同的牌");
			}
			if (!choices.length) {
				return;
			}
			const result = await player
				.chooseControl(choices)
				.set("prompt", `愁辞：已移除【${get.translation(name)}】，请选择一项`)
				.set("ai", () => {
					if (choices.includes("视为使用此牌")) {
						return "视为使用此牌";
					}
					return choices[0];
				})
				.forResult();
			player.logSkill("qunyou_chouci");
			if (result.control === "视为使用此牌") {
				await player.chooseUseTarget(cardLike, true, false).set("prompt", `愁辞：视为使用【${get.translation(name)}】`).forResult();
				return;
			}
			await player.gain(discardCards, "gain2");
		},
		subSkill: {
			record_use: {
				charlotte: true,
				trigger: {
					global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"],
				},
				forced: true,
				filter(event, player, name) {
					if (name === "cardsDiscardAfter") {
						if (event.getParent()?.name !== "orderingDiscard" || !event.cards?.filterInD("d").length) {
							return false;
						}
					}
					const names = qunyou_chouci_namesToRecord(event, player);
					if (!names.length) {
						return false;
					}
					event.qunyou_chouci_names = names;
					return true;
				},
				// 必须是 async：同步 content 会被 StepCompiler 反编译重建，模块级 helper 的闭包会丢（R26）
				async content(event, trigger, player) {
					game.log(player, "【愁辞调试E】进入record_use.content");
					try {
						const names = trigger.qunyou_chouci_names || lib.qunyou_chouci_namesToRecord(trigger, player);
						game.log(player, `【愁辞调试F】本次牌名=${names.length ? names.map((name) => get.translation(name)).join("、") : "（空）"}`);
						let records = player.storage.qunyou_chouci;
						game.log(player, `【愁辞调试G1】原始storage类型=${Array.isArray(records) ? "array" : typeof records}`);
						if (Array.isArray(records)) {
							// do nothing
						} else if (typeof records === "string" && records.length) {
							records = [records];
							player.storage.qunyou_chouci = records;
						} else {
							records = [];
							player.storage.qunyou_chouci = records;
						}
						game.log(player, `【愁辞调试G2】现有记录=${records.length ? records.map((name) => get.translation(name)).join("、") : "（空）"}`);
						const added = [];
						for (const name of names) {
							game.log(player, `【愁辞调试H】检查牌名=${get.translation(name)}`);
							if (typeof name === "string" && name.length && !records.includes(name)) {
								records.push(name);
								added.push(name);
								game.log(player, `【愁辞调试I】已写入=${get.translation(name)}`);
							}
						}
						game.log(player, `【愁辞调试J】新增数=${added.length}`);
						if (!added.length) {
							game.log(player, "【愁辞调试K】没有新增记录，直接返回");
							return;
						}
						player.markSkill("qunyou_chouci");
						game.log(player, "【愁辞调试L】markSkill完成");
						game.log(player, "记录了", `#y${added.map((name) => get.translation(name)).join("、")}`, "到", "#g【愁辞】");
						game.log(player, "当前【愁辞】记录为", `#y${records.length ? records.map((name) => get.translation(name)).join("、") : "（空）"}`);
					} catch (error) {
						game.log(player, `【愁辞报错】${error?.message || error}`);
					}
				},
				"skill_id": "qunyou_chouci_record_use",
				sub: true,
				sourceSkill: "qunyou_chouci",
			},
		},
	},
// === 筹幄 ===
	// ==================== 筹幄：手牌数=体力值时二选一 ====================
	qunyou_chouwo: {
		audio: 2,
		trigger: { player: ["loseAfter", "gainAfter", "changeHpAfter"] },
		filter(event, player) {
			// 变化后两项数值相等才询问；hp>0 顺带排除濒死中弹询问
			if (player.countCards("h") != player.hp || player.hp <= 0) return false;
			if (event.name == "changeHp") return event.changedHp != 0;
			// gain：getg 不受 getlx 影响；lose：直读 event.hs（分类字段无条件挂载，不受 getlx 影响）
			if (event.name == "gain") return Boolean(event.getg?.(player)?.length);
			return Boolean(event.hs?.length);
		},
		async content(event, trigger, player) {
			// 小按钮式选择：**不要带 choiceList** —— 带的话引擎会渲染成"大选择栏"（知识库 #43：
			// 花色等小选项用 chooseControl 小按钮，参考原生 collab.js:2251 / jsrg.js:2563 的写法）。
			// 选项直接写中文，result.control 就是该中文串。
			// ⚠️ 未受伤时「回复1点体力」不可选（recover 无效）→ 该选项直接不显示。
			const choices = ["摸两张牌"];
			if (player.isDamaged()) choices.push("回复1点体力");
			// ⚠️ 取消按钮要自己带上：引擎只在「有 choiceList」时才自动 push "cancel2"（content.js:7443），
			//    去掉 choiceList 改小按钮后，必须手动把 "cancel2" 放进 controls 里才保留取消。
			choices.push("cancel2");
			const result = await player
				.chooseControl(choices)
				.set("prompt", "筹幄：选择一项")
				.set("ai", () => {
					const current = get.player();
					if (current.isDamaged() && current.hp <= 2) return "回复1点体力";
					return "摸两张牌";
				})
				.forResult();
			// 取消（cancel2）与原逻辑一致：走 else 分支 = 摸两张牌
			if (result.control == "回复1点体力") {
				await player.recover(1);
			} else {
				await player.draw(2);
			}
		},
		ai: { result: { player: 1 } },
	},
// === 躇步 ===
	qunyou_chubu: {
		audio: 2,
		forced: true,
		locked: true,
		popup: false,
		silent: true,
		firstDo: true,
		mark: true,
		marktext: "躇",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_chubu_state)) {
				player.storage.qunyou_chubu_state = 0;
			}
		},
		intro: {
			markcount(storage, player) {
				return qunyou_getState(player, "qunyou_chubu") + 1;
			},
			content(storage, player) {
				const state = lib.qunyou_getState(player, "qunyou_chubu");
				if (state === 0) return "①若与你上使用牌点数递减";
				if (state === 1) return "②若与你上使用牌点数递减，②则弃置所有手牌摸1张牌";
				return "③若与你上使用牌点数递减，③则弃置所有手牌摸1张牌，③并减1点体力上限";
			},
		},
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			const current = qunyou_validNumber(event.card, player);
			const last = qunyou_getPreviousUseNumber(player, event);
			return current !== null && last !== null && current < last;
		},
		async content(event, trigger, player) {
			const state = lib.qunyou_getState(player, "qunyou_chubu");
			if (state >= 1) {
				const handCount = player.countCards("h");
				if (handCount > 0) {
					await player.chooseToDiscard("h", true, handCount, "allowChooseAll").forResult();
				}
				await player.draw();
			}
			if (state >= 2) {
				await player.loseMaxHp();
			}
			lib.qunyou_cycleState(player, "qunyou_chubu");
		},
	},
// === 翠屏 ===
	qunyou_cuiping: {
		audio: 2,
		locked: true,
		mod: {
			targetEnabled(card, player, target) {
				if (
					target !== _status.currentPhase ||
					!target.hasSkill("qunyou_cuiping") ||
					player === target
				)
					return;
				if (!target.getHistory("useCard", (evt) => get.color(evt.card) === "black").length)
					return false;
			},
		},
		group: "qunyou_cuiping_respond",
		subSkill: {
			respond: {
				charlotte: true,
				popup: false,
				locked: true,
				trigger: { global: "useCardBefore" },
				forced: true,
				filter(event, player) {
					if (_status.currentPhase !== player || event.player === player) return false;
					return !!player.getHistory("useCard", (evt) => get.color(evt.card) === "red").length;
				},
				content(event, trigger) {
					trigger.nowuxie = true;
					// ⚠️ useCardBefore 时引擎还没初始化 directHit（那是 content.useCard 第 0 步，
					// content.js:9161-9163），这里只能赋值，不能 .addArray。
					trigger.directHit = game.players.slice();
				},
			},
		},
	},
// === 摧升 ===
	qunyou_cuisheng: {
		audio: 2,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (event.player !== player || !event.card) {
				return false;
			}
			// 非虚拟：与 olliubing 一致需有实体牌；另用 get.is.virtualCard 排除纯虚拟牌
			if (!event.cards?.length || get.is.virtualCard(event.card)) {
				return false;
			}
			return !!qunyou_cuisheng_viewAs(event, player);
		},
		check(event, player) {
			const viewAs = qunyou_cuisheng_viewAs(event, player);
			if (!viewAs) {
				return false;
			}
			return player.hasUseTarget(viewAs, true, false);
		},
		async content(event, trigger, player) {
			// content 第一参为技能事件，第二参 trigger 才是 useCard（见 ArrayCompiler.js）
			const viewAs = lib.qunyou_cuisheng_viewAs(trigger, player);
			if (!viewAs || !player.hasUseTarget(viewAs, true, false)) {
				return;
			}
			const t = get.type(trigger.card, player, false);
			const prompt =
				t === "basic"
					? "摧升：视为使用一张火【杀】"
					: t === "trick"
						? "摧升：视为使用一张【戮力同心】"
						: "摧升：视为使用一张【铁索连环】";
			player.logSkill("qunyou_cuisheng");
			await player
				.chooseUseTarget(viewAs, true, false)
				.set("prompt", prompt)
				.set("logSkill", "qunyou_cuisheng")
				.forResult();
		},
		ai: {
			effect: {
				// 签名 (card, player, target)：第一参是牌，第二参才是用牌者（引擎 effect_use 调用约定）
				player_use(card, player, target) {
					if (!card || get.is.virtualCard(card)) {
						return;
					}
					const t = get.type(card, player, false);
					let viewAs;
					if (t === "basic") {
						viewAs = get.autoViewAs({ name: "sha", nature: "fire", isCard: true });
					} else if (t === "trick") {
						viewAs = get.autoViewAs({ name: "lulitongxin", isCard: true });
					} else if (t === "equip") {
						viewAs = get.autoViewAs({ name: "tiesuo", isCard: true });
					}
					if (!viewAs || !player.hasUseTarget(viewAs, true, false)) {
						return;
					}
					return 0.2;
				},
			},
		},
	},
	// === 殆鋩 ===
	qunyou_daimang: {
		audio: 2,
		// chooseToUse/chooseToRespond：最后一张弃牌堆普通锦囊为【无懈可击】时可在响应窗口发动（hiddenCard 供 hasWuxie 预检）
		enable: ["phaseUse", "chooseToUse", "chooseToRespond"],
		hiddenCard(player, name) {
			const last = lib.skill.qunyou_daimang.lastTrick();
			return !!last && name == last.name && player.countCards("hes") >= 3;
		},
		init(player) {
			// 标记底字与弃牌堆状态同步
			const last = lib.skill.qunyou_daimang.lastTrick();
			lib.translate["qunyou_daimang_bg"] = last ? get.translation(last.name) : "鋩";
		},
		mark: true,
		marktext: "鋩",
		intro: {
			content(storage, player) {
				const last = lib.skill.qunyou_daimang.lastTrick();
				return last ? `最后置入弃牌堆的普通锦囊牌：${get.translation(last.name)}` : "还没有锦囊牌置入弃牌堆";
			},
		},
		filter(event, player) {
			if (player.countCards("hes") < 3) return false;
			const last = lib.skill.qunyou_daimang.lastTrick();
			if (!last) return false;
			// 防自递归：本技能自身选择流程事件里 filterCard 已被包装，直接放行
			if (event.skill == "qunyou_daimang" || event._skill == "qunyou_daimang") return true;
			return event.filterCard(get.autoViewAs({ name: last.name, isCard: true }, "unsure"), player, event);
		},
		filterCard: true,
		selectCard: 3,
		position: "hes",
		viewAs(cards, player) {
			const last = lib.skill.qunyou_daimang.lastTrick();
			if (!last || cards.length < 3) {
				// 点击/缓存期防御：无材料或材料不足时返回占位（选中后引擎实时重算）
				return { name: last ? last.name : "wuzhong", isCard: true };
			}
			return get.autoViewAs({ name: last.name, isCard: true }, cards);
		},
		check(card) {
			if (_status.event.getParent().type != "phase") return 1;
			return 4 - get.value(card);
		},
		lastTrick() {
			// 最后一张置入弃牌堆的普通锦囊牌（从弃牌堆顶向下找，普通锦囊=非延时）
			for (let i = ui.discardPile.childNodes.length - 1; i >= 0; i--) {
				const card = ui.discardPile.childNodes[i];
				if (get.itemtype(card) == "card" && get.type(card) == "trick") {
					return card;
				}
			}
			return null;
		},
		ai: {
			order: 4,
			result: { player: 1 },
		},
		group: ["qunyou_daimang_after", "qunyou_daimang_mark"],
		subSkill: {
			mark: {
				// 标记底字随弃牌堆变化：显示最后置入弃牌堆的普通锦囊牌名
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"] },
				async content(event, trigger, player) {
					const last = lib.skill.qunyou_daimang.lastTrick();
					const name = last ? get.translation(last.name) : "鋩";
					if (lib.translate["qunyou_daimang_bg"] != name) {
						lib.translate["qunyou_daimang_bg"] = name;
						if (player.marks.qunyou_daimang) {
							// _bg 在标记创建时渲染，改动后重建标记
							player.unmarkSkill("qunyou_daimang");
							player.markSkill("qunyou_daimang");
						}
					}
				},
			},
			after: {
				charlotte: true,
				forced: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.skill == "qunyou_daimang";
				},
				async content(event, trigger, player) {
					// 若此牌目标不包括你：横置或失去〖权惘〗（已横置则"横置"不可选，只剩单选项时自动结算）
					if (!trigger.targets.includes(player)) {
						const options = [];
						if (!player.isLinked()) options.push("横置");
						if (player.hasSkill("qunyou_quanwang")) options.push("失去权惘");
						if (options.length) {
							const pen = await player
								.chooseControl(options)
								.set("prompt", "殆鋩：此牌目标不包括你")
								.set("direct", options.length == 1)
								.set("ai", () => options[0])
								.forResult();
							if (pen.control == "横置") {
								await player.link(true);
							} else {
								player.removeSkill("qunyou_quanwang");
								for (const m of player.storage.qunyou_quanwang_mirrors || []) {
									player.removeSkill(m);
									delete lib.skill[m];
								}
								player.storage.qunyou_quanwang_mirrors = [];
							}
						}
					}
					// 此技能上升一格
					lib.qunyou_skillMove(player, "qunyou_daimang", 1);
				},
			},
		},
	},
	// === 荡阵 ===
	qunyou_dangzhen: {
		audio: 2,
		forced: true,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (!event.targets || event.targets.length !== 1) return false;
			if (!event.targets[0].isIn()) return false;
			return true;
		},
		async content(event, trigger, player) {
			const target = trigger.targets[0];
			const prev = player.storage.qunyou_dangzhen_prev;
			if (prev !== undefined && target !== prev) {
				await target.damage(1, player);
			} else {
				await target.draw();
			}
		},
		group: ["qunyou_dangzhen_record", "qunyou_dangzhen_init"],
		subSkill: {
			record: {
				charlotte: true,
				trigger: { global: "useCard" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return event.targets && event.targets.length === 1 && event.targets[0].isIn();
				},
				content(event, trigger, player) {
					player.storage.qunyou_dangzhen_prev = player.storage.qunyou_dangzhen_cur;
					player.storage.qunyou_dangzhen_cur = trigger.targets[0];
				},
				sub: true,
				sourceSkill: "qunyou_dangzhen",
			},
			init: {
				charlotte: true,
				trigger: { player: "phaseAfter" },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					delete player.storage.qunyou_dangzhen_prev;
					delete player.storage.qunyou_dangzhen_cur;
				},
				sub: true,
				sourceSkill: "qunyou_dangzhen",
			},
		},
	},
// === 胆破 ===
	qunyou_danpo: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		filter(event, player) {
			return qunyou_danpo_list(event, player, "response").length > 0;
		},
		hiddenCard(player, name) {
			if (!lib.inpile.includes(name)) {
				return false;
			}
			return qunyou_danpo_list(_status.event, player, "response").some((info) => info[2] === name);
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("胆破：选择响应牌", [qunyou_danpo_list(event, player, "response"), "vcard"], "hidden");
			},
			check(button) {
				const player = get.player();
				const card = { name: button.link[2], nature: button.link[3], isCard: true };
				if (_status.event.getParent()?.type !== "phase") {
					return 1;
				}
				return player.getUseValue(card, null, true);
			},
			backup(links) {
				return {
					audio: "qunyou_danpo",
					sourceSkill: "qunyou_danpo",
					position: "hes",
					// 素材筛选：position:"hes" 已限定区域，这里只需排除非实体牌（本技能是"将一张牌当X使用"）
					filterCard(card, player) {
						return get.itemtype(card) === "card" && get.position(card, true) !== "x";
					},
					selectCard: 1,
					check(card) {
						return 6 - get.value(card);
					},
					viewAs: {
						name: links[0][2],
						nature: links[0][3],
						isCard: true,
					},
					popname: true,
				};
			},
			prompt(links) {
				return `胆破：将一张牌当${get.translation(links[0][3]) || ""}【${get.translation(links[0][2])}】${_status.event?.name === "chooseToRespond" ? "打出" : "使用"}`;
			},
		},
		group: ["qunyou_danpo_phase", "qunyou_danpo_reset"],
		subSkill: {
			phase: {
				audio: "qunyou_danpo",
				enable: ["phaseUse", "chooseToUse", "chooseToRespond"],
				filter(event, player) {
					return qunyou_danpo_isPhaseUsing(player) && qunyou_danpo_list(event, player, "use").length > 0;
				},
				hiddenCard(player, name) {
					if (!qunyou_danpo_isPhaseUsing(player) || !lib.inpile.includes(name)) {
						return false;
					}
					return qunyou_danpo_list(_status.event, player, "use").some((info) => info[2] === name);
				},
				chooseButton: {
					dialog(event, player) {
						return ui.create.dialog("胆破：选择可使用或打出的牌", [qunyou_danpo_list(event, player, "use"), "vcard"], "hidden");
					},
					check(button) {
						const player = get.player();
						if (_status.event?.name === "chooseToRespond") {
							return 1;
						}
						return player.getUseValue({ name: button.link[2], nature: button.link[3], isCard: true }, null, true);
					},
					backup(links) {
						return {
							audio: "qunyou_danpo",
							sourceSkill: "qunyou_danpo",
							position: "hes",
							filterCard(card, player) {
								return qunyou_danpo_matches(card, links[0][2], links[0][3], "use", player);
							},
							selectCard: 1,
							check(card) {
								return 6 - get.value(card);
							},
							viewAs: {
								name: links[0][2],
								nature: links[0][3],
								isCard: true,
							},
							popname: true,
							precontent(event, trigger, player) {
								const name = event.result.card?.name || links[0][2];
								player.addTempSkill("qunyou_danpo_phase_used", "phaseUseAfter");
								player.markAuto("qunyou_danpo_phase_used", [name]);
							},
						};
					},
					prompt(links) {
						return `胆破：将一张牌当${get.translation(links[0][3]) || ""}【${get.translation(links[0][2])}】${_status.event?.name === "chooseToRespond" ? "打出" : "使用"}`;
					},
				},
				ai: {
					order: 7,
					result: {
						player: 1,
					},
				},
			},
			reset: {
				charlotte: true,
				trigger: { player: "changeHp" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					player.removeSkill("qunyou_danpo_phase_used");
				},
			},
			phase_used: {
				charlotte: true,
				onremove: true,
				mark: true,
				intro: {
					content: "本出牌阶段已以此法使用或打出过$",
				},
				sub: true,
			},
		},
		ai: {
			respondSha: true,
			respondShan: true,
			skillTagFilter(player, tag) {
				if (tag === "respondSha") {
					return qunyou_danpo_list(_status.event, player, "response").some((info) => info[2] === "sha") || (qunyou_danpo_isPhaseUsing(player) && qunyou_danpo_list(_status.event, player, "use").some((info) => info[2] === "sha"));
				}
				if (tag === "respondShan") {
					return qunyou_danpo_list(_status.event, player, "response").some((info) => info[2] === "shan");
				}
				return false;
			},
		},
	},
	// === 蹈烈 ===
	qunyou_daolie: {
		audio: 2,
		enable: "phaseUse",
		async content(event, trigger, player) {
			const targetResult = await player
				.chooseTarget("蹈烈：选择一名其他角色", true, (card, p, t) => p != t)
				.set("ai", (target) => get.effect(player, { name: "juedou" }, target, player))
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) return;
			const target = targetResult.targets[0];
			const num = player.getDamagedHp();
			const hs = player.countCards("h");
			if (hs > num) {
				await player
					.chooseToDiscard(`蹈烈：弃置${get.cnNumber(hs - num)}张手牌调整至${get.cnNumber(num)}张`, hs - num, "h", "allowChooseAll")
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
			} else if (hs < num) {
				await player.drawTo(num);
			}
			const before = new Map();
			for (const p of game.filterPlayer()) before.set(p, p.getHistory("damage").length);
			await target.useCard({ name: "juedou", isCard: true }, player);
			let gained = false;
			for (const p of game.filterPlayer()) {
				if (!p.isAlive() || p.getHistory("damage").length <= before.get(p)) continue;
				gained = true;
				game.log(p, "因决斗受到了伤害，获得了技能", "#g【争绝】");
				p.popup("获得【争绝】");
				p.addSkill("qunyou_zhengjue");
			}
			if (!gained) game.log("蹈烈：这场【决斗】未造成伤害");
		},
		ai: {
			order: 5,
			result: {
				player(player) {
					return game.hasPlayer(t => t !== player && get.effect(player, { name: "juedou" }, t, player) * get.attitude(player, t) > 0.5) ? 1 : 0;
				},
				target(player, target) {
					const att = get.attitude(player, target);
					const juedouEff = get.effect(player, { name: "juedou" }, target, player);
					const zhengjueRisk = att <= 0 ? -0.5 : 0;
					return juedouEff * att + zhengjueRisk;
				},
			},
		},
	},
// === 定略 ===
	qunyou_dinglue: {
		audio: 2,
		group: ["qunyou_dinglue_dying"],
		trigger: { player: "changeHpAfter" },
		forced: true,
		filter(event, player) {
			return event.changedHp != 0 && player.hasShownCards();
		},
		async content(event, trigger, player) {
			const typeNames = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
			const available = Object.keys(typeNames).filter((key) =>
				player.getCards("h").some((card) => {
					if (!get.is.shownCard(card)) return false;
					const t = get.type(card);
					return (t == "delay" ? "trick" : t) == key;
				})
			);
			if (!available.length) return;
			let control;
			if (available.length == 1) {
				control = typeNames[available[0]];
			} else {
				const result = await player
					.chooseControl(available.map((key) => typeNames[key]))
					.set("prompt", "定略：暗置一种类型的明置牌")
					.set("ai", () => {
						// 明置类别集合越小越安全；基本牌最危险（杀最多），装备留作回血盾
						for (const key of ["basic", "trick", "equip"]) {
							if (available.includes(key)) return typeNames[key];
						}
						return 0;
					})
					.forResult();
				control = result?.control;
			}
			if (!control) return;
			const chosenType = Object.keys(typeNames).find((key) => typeNames[key] === control);
			const cards = player.getCards("h", (card) => {
				if (!get.is.shownCard(card)) return false;
				const t = get.type(card);
				return (t == "delay" ? "trick" : t) == chosenType;
			});
			if (!cards.length) return;
			await player.hideShownCards(cards, "visible_qunyou_mingce", "visible_qunyou_xianlv");
		},
		subSkill: {
			dying: {
				audio: "qunyou_dinglue",
				charlotte: true,
				trigger: { player: "dying" },
				direct: true,
				firstDo: true,
				filter(event, player) {
					return game.hasPlayer((current) => current != player);
				},
				async content(event, trigger, player) {
					const next = player.chooseTarget(true, "定略：令一名其他角色获得技能〖明策〗", (card, player2, target) => {
						return target != player2;
					});
					next.set("ai", (target) => {
						// 已有明策的角色再获得会静默失效，优先给没有的队友
						if (target.hasSkill("qunyou_mingce")) return -999;
						return get.attitude(get.player(), target);
					});
					const result = await next.forResult();
					if (!result?.bool || !result.targets?.length) return;
					const target = result.targets[0];
					player.logSkill("qunyou_dinglue", target);
					target.addSkill("qunyou_mingce");
					game.log(target, "获得了技能", "#g【明策】");
				},
			},
		},
	},
// === 定仪 ===
	qunyou_dingyi: {
		audio: 2,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		ai: {
			order: 5,
			result: { player: 1 },
		},
		intro: {
			content(storage) {
				return storage
					? "阴：重铸你与一名角色各一张牌。"
					: "阳：你与一名角色各摸一张牌。";
			},
		},
		trigger: { global: "useCardAfter" },
		direct: true,
		filter(event, player) {
			if (!event.targets || event.targets.length !== 1) {
				return false;
			}
			if (event.player !== player && event.targets[0] !== player) {
				return false;
			}
			return qunyou_dingyi_targets(player, !!player.storage.qunyou_dingyi).length > 0;
		},
		async content(event, trigger, player) {
			const yin = !!player.storage.qunyou_dingyi;
			const targets = lib.qunyou_dingyi_targets(player, yin);
			if (!targets.length) {
				return;
			}
			// 目标 AI：阳优先选队友（自己只作兜底）；阴同原生〖奇制〗——自己 2 > 敌方 1 > 队友 0.5
			const targetAi = (targetx) => {
				const me = player;
				if (!yin) {
					return targetx == me ? 0.5 : get.attitude(me, targetx);
				}
				if (targetx == me) {
					return 2;
				}
				return get.attitude(me, targetx) <= 0 ? 1 : 0.5;
			};
			// 只能选一名角色时，自动跳过目标选择环节（本技能是"你可以"，因此仍保留一次发动确认）
			let target = null;
			if (targets.length == 1) {
				const confirm = await player
					.chooseBool(get.prompt("qunyou_dingyi"), yin ? "重铸你与一名角色各一张牌" : "你与一名角色各摸一张牌")
					.set("ai", () => targetAi(targets[0]) > 0)
					.forResult();
				if (!confirm?.bool) {
					return;
				}
				target = targets[0];
			} else {
				const result = await player
					.chooseTarget(
						get.prompt("qunyou_dingyi"),
						yin ? "重铸你与一名角色各一张牌" : "你与一名角色各摸一张牌",
						(card, p, targetx) => targets.includes(targetx)
					)
					.set("ai", targetAi)
					.forResult();
				if (!result?.bool || !result.targets?.length) {
					return;
				}
				target = result.targets[0];
			}
			player.logSkill("qunyou_dingyi", target);
			if (!yin) {
				await player.draw();
				if (target.isIn()) {
					await target.draw();
				}
			} else if (target === player) {
				const recast = await player
					.chooseCard("定仪：重铸两张牌", 2, "he", true, (card, p) => p.canRecast(card, p))
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
				if (recast?.bool && recast.cards?.length) {
					await player.recast(recast.cards);
				}
			} else {
				const recast1 = await player
					.chooseCard("定仪：重铸一张牌", "he", true, (card, p) => p.canRecast(card, p))
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
				if (recast1?.bool && recast1.cards?.length) {
					await player.recast(recast1.cards);
				}
				if (target.isIn()) {
					const recast2 = await target
						.chooseCard("定仪：重铸一张牌", "he", true, (card, p) => p.canRecast(card, player))
						.set("ai", (card) => 6 - get.value(card))
						.forResult();
					if (recast2?.bool && recast2.cards?.length) {
						await target.recast(recast2.cards);
					}
				}
			}
			if (target.isIn()) {
				const fieldCards = player.getCards("ej").concat(target === player ? [] : target.getCards("ej"));
				const choices = ["本轮不能成为〖定仪〗目标"];
				if (fieldCards.length) {
					choices.push("弃置场上的一张牌");
				}
				const choice = await target
					.chooseControl(choices)
					.set("prompt", "定仪：请选择一项")
					// 只能选一项时，自动跳过选择环节
					.set("direct", choices.length == 1)
					.set("ai", () => (fieldCards.length ? "弃置场上的一张牌" : "本轮不能成为〖定仪〗目标"))
					.forResult();
				if (choice.control === "弃置场上的一张牌") {
					const discard = await target
						.chooseButton(["定仪：弃置你或其场上的一张牌", fieldCards], true)
						.set("ai", (button) => {
							const owner = get.owner(button.link);
							return get.attitude(target, owner) <= 0 ? get.value(button.link, owner) : -get.value(button.link, owner);
						})
						.forResult();
					if (discard?.bool && discard.links?.length) {
						const card = discard.links[0];
						const owner = get.owner(card);
						if (owner) {
							await owner.discard(card);
						}
					}
				} else {
					player.storage.qunyou_dingyi_blocked ??= [];
					player.storage.qunyou_dingyi_blocked.add(target);
				}
			}
			player.changeZhuanhuanji("qunyou_dingyi");
		},
		group: "qunyou_dingyi_reset",
		subSkill: {
			reset: {
				charlotte: true,
				trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					player.storage.qunyou_dingyi_blocked = [];
				},
			},
		},
	},
	// === 栋澜 ===
	qunyou_donglan: {
		audio: 2,
		group: ["qunyou_donglan_count", "qunyou_donglan_reset"],
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			// 本阶段累计使用数恰好等于 X
			return (player.storage.qunyou_donglan_count || 0) == (player.storage.qunyou_donglan_x || 1);
		},
		check(event, player) {
			// 摸X张为纯收益，正常发动
			return true;
		},
		async content(event, trigger, player) {
			const X = player.storage.qunyou_donglan_x || 1;
			// 摸X张（必做）
			await player.draw(X);
			// 二选一：翻倍 或 使用杀（无可使用的杀→直接翻倍）
			// canUse 自带 cardEnabled 阶段限制，出牌阶段外杀不可用；此处手写 forceEnable 版判定
const canSha =
					player.countCards("hes", card => get.name(card, player) == "sha") >= X &&
					game.hasPlayer(cur => {
						const vsha = { name: "sha", isCard: true };
						return (
							lib.filter.cardEnabled(vsha, player, "forceEnable") &&
							lib.filter.targetInRange(vsha, player, cur) &&
							lib.filter.targetEnabled(vsha, player, cur)
						);
					});
				if (!canSha) {
					player.storage.qunyou_donglan_x = X * 2;
					player.updateMarks("qunyou_donglan");
					game.log(player, "的", "#g【栋澜】", "X翻倍为", get.cnNumber(X * 2));
					return;
				}
				const choice = await player
					.chooseControl("令X翻倍", `弃${get.cnNumber(X)}张【杀】`)
					.set("prompt", "栋澜：选择一项")
					.set("choiceList", [`令本阶段X翻倍（${X}→${X * 2}）`, `弃置${get.cnNumber(X)}张【杀】，视为使用一张【杀】`])
					.set("ai", () => {
						const p = get.player();
						if (
							p.countCards("hes", card => get.name(card, p) == "sha") >= X &&
							game.hasPlayer(cur => {
								return get.attitude(p, cur) < 0 &&
									lib.filter.cardEnabled({ name: "sha", isCard: true }, p, "forceEnable") &&
									lib.filter.targetInRange({ name: "sha", isCard: true }, p, cur) &&
									lib.filter.targetEnabled({ name: "sha", isCard: true }, p, cur);
							})
						) {
							return `弃${get.cnNumber(X)}张【杀】`;
						}
						return "令X翻倍";
					})
					.forResult();
				if (!choice?.control || choice.control == "cancel2") {
					player.storage.qunyou_donglan_x = X * 2;
					player.updateMarks("qunyou_donglan");
					return;
				}
				if (choice.control == "令X翻倍") {
					player.storage.qunyou_donglan_x = X * 2;
					player.updateMarks("qunyou_donglan");
					game.log(player, "的", "#g【栋澜】", "X翻倍为", get.cnNumber(X * 2));
					return;
				}
				// 弃置X张杀，视为使用一张杀
				// 先选X张杀弃置
				const discardResult = await player
					.chooseCard("hes", X, true, `栋澜：弃置${get.cnNumber(X)}张【杀】`)
					.set("filterCard", (card) => get.name(card, player) == "sha")
					.set("ai", card => 6 - get.value(card))
					.forResult();
				if (!discardResult?.bool || !discardResult.cards?.length) {
					// 取消弃牌：回滚为翻倍
					player.storage.qunyou_donglan_x = X * 2;
					player.updateMarks("qunyou_donglan");
					return;
				}
				await player.discard(discardResult.cards);
				// X 同步为当前计数+1（视为使用的杀计入计数后==X，继续触发）
				player.storage.qunyou_donglan_x = (player.storage.qunyou_donglan_count || 0) + 1;
				player.updateMarks("qunyou_donglan");
				// 选目标并使用虚拟杀
				const targetResult = await player
					.chooseTarget("栋澜：视为使用一张【杀】", (card, player, target) => {
						const vsha = { name: "sha", isCard: true };
						return (
							lib.filter.cardEnabled(vsha, player, "forceEnable") &&
							lib.filter.targetInRange(vsha, player, target) &&
							lib.filter.targetEnabled(vsha, player, target)
						);
					})
					.set("ai", target => get.damageEffect(target, player, player))
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) {
					return;
				}
				// 不计入次数：addCount=false 时引擎不把这张杀计入 stat.card 计数（content.js:8952）
				const useEvent = player.useCard({ name: "sha", isCard: true }, targetResult.targets[0]);
				useEvent.addCount = false;
				await useEvent.forResult();
		},
		mark: true,
		marktext: "澜",
		intro: {
			markcount(storage, player) {
				return player.storage.qunyou_donglan_x || 1;
			},
			content(storage, player) {
				const count = player.storage.qunyou_donglan_count || 0;
				const X = player.storage.qunyou_donglan_x || 1;
				return `本阶段已使用${get.cnNumber(count)}张牌；使用第${get.cnNumber(X)}张牌后可发动【栋澜】`;
			},
		},
		onremove(player) {
			delete player.storage.qunyou_donglan_count;
			delete player.storage.qunyou_donglan_x;
		},
		subSkill: {
			count: {
				// 本阶段你使用牌计数（useCard1 先于主技能 useCardAfter）
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCard1" },
				content(event, trigger, player) {
					player.storage.qunyou_donglan_count = (player.storage.qunyou_donglan_count || 0) + 1;
					player.updateMarks("qunyou_donglan");
				},
			},
			reset: {
				// 每个阶段（六个子阶段）开始时重置：计数=0，X=1
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: {
					global: [
						"phaseZhunbeiBegin",
						"phaseJudgeBegin",
						"phaseDrawBegin",
						"phaseUseBegin",
						"phaseDiscardBegin",
						"phaseJieshuBegin",
					],
				},
				content(event, trigger, player) {
					player.storage.qunyou_donglan_count = 0;
					player.storage.qunyou_donglan_x = 1;
					player.updateMarks("qunyou_donglan");
				},
			},
		},
	},
// === 独胜 ===
	qunyou_dusheng: {
		audio: 2,
		enable: "phaseUse",
		init(player) {
			player.storage.qunyou_dusheng_used ??= [];
		},
		filter(event, player) {
			if (!get.info("binglinchengxiax")) {
				return false;
			}
			if (!qunyou_dusheng_getUnusedSuits(player).length) {
				return false;
			}
			return game.hasPlayer((current) => current !== player && current.isIn());
		},
		async content(event, trigger, player) {
			const unused = lib.qunyou_dusheng_getUnusedSuits(player);
			let aiSuit = unused[0] || "cancel2";
			let bestScore = -1;
			for (const s of unused) {
				const myCards = player.getCards("hes", (c) => get.suit(c, player) === s);
				if (!myCards.length) continue;
				const score = myCards.length * 10 - myCards.reduce((sum, c) => sum + get.value(c, player), 0);
				if (score > bestScore) {
					bestScore = score;
					aiSuit = s;
				}
			}
			let suit;
			if (unused.length === 1) {
				const go = await player
					.chooseBool(`独胜：是否使用${get.translation(unused[0])}花色？`)
					.set("ai", () => aiSuit === unused[0])
					.forResult();
				if (!go?.bool) return;
				suit = unused[0];
			} else {
				const suitResult = await player
					.chooseControl(...unused, "cancel2")
					.set("prompt", get.prompt("qunyou_dusheng"))
					.set("ai", () => aiSuit)
					.set("unused", unused)
					.forResult();
				if (!suitResult?.control || suitResult.control === "cancel2") {
					return;
				}
				suit = suitResult.control;
			}
			const targetResult = await player
				.chooseTarget(get.prompt("qunyou_dusheng"), "选择一名其他角色", true, (card, p, t) => p !== t && t.isIn())
				.set("ai", (t) => get.attitude(player, t))
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) {
				return;
			}
			const target = targetResult.targets[0];
			player.storage.qunyou_dusheng_used ??= [];
			if (!player.storage.qunyou_dusheng_used.includes(suit)) {
				player.storage.qunyou_dusheng_used.push(suit);
			}
			player.logSkill("qunyou_dusheng", target);
			await lib.qunyou_dusheng_tryBinglin(player, suit);
			await lib.qunyou_dusheng_tryBinglin(target, suit);
			const remaining = lib.suit.length - player.storage.qunyou_dusheng_used.length;
			if (remaining > 0 && player.countCards("hes")) {
				const max = Math.min(remaining, player.countCards("hes"));
				const recastResult = await player
					.chooseCard(`独胜：是否重铸至多${remaining}张牌？`, [1, max], "hes")
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
				if (recastResult?.bool && recastResult.cards?.length) {
					await player.recast(recastResult.cards);
				}
			}
		},
		group: ["qunyou_dusheng_used"],
		subSkill: {
			used: {
				charlotte: true,
				trigger: { player: "phaseAfter" },
				silent: true,
				content(event, trigger, player) {
					delete player.storage.qunyou_dusheng_used;
				},
			},
		},
		ai: {
			order: 6,
			result: {
				player: 1,
			},
		},
	},
// === 度势 ===
	// ==================== 度势：成为锦囊目标后 扣置/取回 武将牌上的牌 ====================
	qunyou_dushi: {
		audio: 2,
		trigger: { target: "useCardToTargeted" },
		mark: true,
		marktext: "势",
		intro: { content: "expansion", markcount: "expansion" },
		filter(event, player) {
			// 锦囊判断必须 get.type2（含延时锦囊，get.type 对延时返回 "delay"）
			if (get.type2(event.card) != "trick") return false;
			return player.countCards("h") > 0 || player.getExpansions("qunyou_dushi").length > 0;
		},
		async content(event, trigger, player) {
			const expansions = player.getExpansions(event.name);
			const hasHand = player.countCards("h") > 0;
			const hasExp = expansions.length > 0;
			let control;
			if (hasHand && hasExp) {
				const result = await player
					.chooseControl(["put", "get", "cancel2"])
					.set("prompt", "度势：选择一项")
					.set("choiceList", ["将任意张手牌扣置于武将牌上", "获得武将牌上任意张牌"])
					.set("ai", () => "get")
					.forResult();
				if (result.control == "cancel2") return;
				control = result.control;
			} else {
				control = hasHand ? "put" : "get";
			}
			if (control == "get") {
				const result = await player
					.chooseButton(["度势：获得武将牌上任意张牌", expansions], true)
					.set("selectButton", [1, expansions.length])
					.set("ai", (button) => get.value(button.link))
					.forResult();
				if (!result?.bool || !result.links?.length) return;
				await player.gain(result.links, "gain2");
				// 拿回手牌后清掉 gaintag，牌面不残留技能标记
				result.links.forEach((card) => card.gaintag.remove(event.name));
			} else {
				const result = await player
					.chooseCard("h", [1, player.countCards("h")], true)
					.set("prompt", "度势：将任意张手牌扣置于武将牌上")
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
				if (!result?.cards?.length) return;
				const next = player.addToExpansion(result.cards, "gain2");
				next.gaintag.add(event.name);
				await next;
			}
		},
		ai: { result: { player: 1 } },
	},
// === 方圆 ===
	qunyou_fangyuan: {
		charlotte: true,
		locked: true,
		mod: {
			cardnumber(card) {
				if (get.position(card) != "h") return;
				if (typeof card.number != "number") return;
				if (get.is.shownCard(card)) {
					if (card.number != 13) return card.number + 1;
				} else if (card.hasGaintag("daozhi_tag")) {
					if (card.number != 1) return card.number - 1;
				}
			},
			ignoredHandcard(card) {
				return get.is.shownCard(card) || card.hasGaintag("daozhi_tag");
			},
		},
	},
// === 伐竖 ===
	qunyou_fashu: {
		audio: 2,
		locked: true,
		forced: true,
		usable: 1,
		// 伤害+1 必须在结算前改（damageBegin1）；受到/造成共用此时机，自伤只收集一次
		trigger: {
			player: "damageBegin1",
			source: "damageBegin1",
		},
		filter(event, player) {
			if (!player.isIn()) return false;
			// 对方：造成伤害时=受伤角色，受到伤害时=伤害来源；无来源/对方不在场 → 不发动（用户确认）
			const other = event.source == player ? event.player : event.source;
			return get.itemtype(other) == "player" && other.isIn();
		},
		async content(event, trigger, player) {
			const other = trigger.source == player ? trigger.player : trigger.source;
			if (other.countConnectedCards() == player.countConnectedCards()) {
				await player.draw(2);
				if (other != player && other.isIn()) {
					await other.draw(2);
				}
			} else {
				trigger.num++;
			}
		},
	},
// === 焚辎 ===
	qunyou_fenzi: {
		audio: 2,
		enable: "phaseUse",
		init(player) {
			if (typeof player.storage.qunyou_fenzi_count !== "number") {
				player.storage.qunyou_fenzi_count = 0;
			}
		},
		filter(event, player) {
			if (player.hasSkill("qunyou_fenzi_disabled")) {
				return false;
			}
			return qunyou_fenzi_maxHandPlayers().length > 0;
		},
		async content(event, trigger, player) {
			const x = player.storage.qunyou_fenzi_count || 0;
			player.storage.qunyou_fenzi_count = x + 1;
			if (x > 0) {
				await player.draw(x);
			}
			const targets = lib.qunyou_fenzi_maxHandPlayers();
			if (!targets.length) {
				return;
			}
			let target = targets[0];
			if (targets.length > 1) {
				const result = await player
					.chooseTarget(
						get.prompt("qunyou_fenzi"),
						"对一名手牌数最多的角色造成1点火焰伤害",
						true,
						(card, p, t) => targets.includes(t)
					)
					.set("ai", (t) => get.damageEffect(t, player, player, "fire"))
					.forResult();
				if (!result?.bool || !result.targets?.length) {
					return;
				}
				target = result.targets[0];
			}
			if (!target?.isIn()) {
				return;
			}
			player.logSkill("qunyou_fenzi", target);
			await target.damage("fire", player);
		},
		group: ["qunyou_fenzi_disable"],
		subSkill: {
			disable: {
				trigger: { player: "changeHp" },
				forced: true,
				popup: false,
				charlotte: true,
				filter(event, player) {
					return event.num < 0;
				},
				content(event, trigger, player) {
					// 「本回合此技能失效」用 disableSkill 才会让技能描述变灰
					player.disableSkill("qunyou_fenzi_disabled", "qunyou_fenzi");
					player.addTempSkill("qunyou_fenzi_disabled", "phaseAfter");
				},
			},
			disabled: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_fenzi_disabled");
				},
			},
		},
		ai: {
			order: 9,
			result: {
				player(player) {
					if (player.hasSkill("qunyou_fenzi_disabled")) {
						return 0;
					}
					const x = player.storage.qunyou_fenzi_count || 0;
					const targets = qunyou_fenzi_maxHandPlayers().filter(t => t !== player);
					if (!targets.length) {
						return 0;
					}
					let best = 0;
					for (const target of targets) {
						best = Math.max(best, get.damageEffect(target, player, player, "fire"));
					}
					return best + x * 1.5;
				},
			},
		},
	},
// === 覆暗 ===
	// ==================== 覆暗：横置→重置翻面；背面朝上被指定时须额外指定目标 ====================
	// 描述（锁定技）：一名横置角色受到属性伤害时，若你横置，你重置并翻面；背面朝上的你
	//                 成为基本牌或锦囊牌的目标时，须为之额外指定一名角色为目标。
	//
	// 关键实现点：
	//  · 两段效果作用对象/时机完全不同，用**数组 trigger** 合并成一条技能够用
	//    （不涉及觉醒/禁用级联，无需拆 group；两段都强制发动：前半是锁定效果、
	//     后半"须为之额外指定"也是强制的）。
	//  · 前半段时机 damageBegin4（伤害结算前）：条件 = 受伤者是**横置**角色、造成的是
	//    **属性伤害**（`event.hasNature()` 无参即"是否有任意属性"）、且**你**横置。
	//    效果按确认口径 = **重置 + 固定翻到背面**：
	//      `player.link(false)`（重置，横置→正）、`player.turnOver(true)`（翻到背面，
	//      已是背面则 no-op —— 语义见 player.js 的 turnOver(bool)，bool=true 表示"翻到背面"）。
	//  · 后半段时机 useCard2（指定目标阶段，此时还能追加目标）：条件 = 你是该牌的**目标**、
	//    你**背面朝上**、牌是基本/锦囊。效果 = 你选一名**合法**目标，追加进去。
	//    ⚠️ 追加目标必须**同时** push 进 `targets` 与 `triggeredTargets2` 两个数组
	//    （引擎用 triggeredTargets2 去重"该目标是否已结算过 useCardToTarget"，
	//     只 push targets 会导致新目标漏掉目标侧事件）——官方范例见 mobile/skill.js:25247。
	//  · 锁定技的显示靠 `forced: true`（get.is.locked 自动生效），**不需要** locked 字段。
	//
	//  ★★ 血泪教训（本技能曾两段全废，务必记住）★★
	//  ① **filter / content 里区分时机只能用「触发事件名」，不能用 `event.name`**！
	//     引擎给技能 content 传参的链路（content.js:3671-3675）：
	//         const next = game.createEvent(event.skill);   // ← 事件名 = 技能ID
	//         next._trigger = trigger;                       // ← 真正被触发的事件（damage / useCard）
	//         next.triggername = event.triggername;          // ← 触发时机名（"damageBegin4"）
	//     所以 content 里：`trigger.name` 是 **"damage"**（不是 "damageBegin4"）、
	//     `event.name` 是 **"qunyou_fuan"**（技能ID）。写 `if (trigger.name == "damageBegin4")`
	//     **永远为假** → 前半段代码一次都没跑过。
	//     filter 同理：签名是 `filter(event, player, triggerName, indexedData)`
	//     （lib/index.js:10765），**`event.name` 仍是 "damage"**，必须用第 3 个参数 `name`。
	//  ② **「别人对我用牌」必须用 `global` 槽**。`player: "useCard2"` 的语义是
	//     `player === event.player`（lib/index.js:10740-10742 `if (role !== "global" && player !== event[role])`），
	//     即"**你**是使用者"；别人对你用【杀】时 event.player 是那个人 → 槽位直接 false，
	//     filter 根本没被调用（表现为"完全不弹/不触发"）。范例：`olguangao`（sp/skill.js:18692）用 global。
	//  ③ `player.turnOver(true)` **返回事件、是异步的，必须 `await`**（player.js:9524），
	//     不 await 时该事件可能没被插进队列就丢了 → "翻面"不生效。
	qunyou_fuan: {
		audio: 2,
		forced: true,
		trigger: {
			global: ["damageBegin4", "useCard2"],
		},
		filter(event, player, name) {
			if (!player.isIn()) {
				return false;
			}
			if (name == "damageBegin4") {
				// 一名横置角色受到属性伤害时，若你横置
				return event.hasNature() && event.player != player && event.player.isLinked() && player.isLinked();
			}
			if (name == "useCard2") {
				// 背面朝上的你成为基本牌或锦囊牌的目标时
				if (!player.isTurnedOver() || !event.targets?.includes(player)) {
					return false;
				}
				if (!["basic", "trick"].includes(get.type(event.card, null, false))) {
					return false;
				}
				// 该牌须允许追加目标（不可多目标化的牌不能硬加；多目标牌本身按各自规则结算）
				const info = get.info(event.card);
				if (info?.allowMultiple == false || info?.multitarget) {
					return false;
				}
				return game.hasPlayer(current => {
					if (current == player || event.targets.includes(current)) {
						return false;
					}
					return lib.filter.targetEnabled2(event.card, event.player, current) && lib.filter.targetInRange(event.card, event.player, current);
				});
			}
			return false;
		},
		async content(event, trigger, player) {
			if (event.triggername == "damageBegin4") {
				// 你重置并翻面（确认口径：重置 + 固定翻到背面）
				player.popup("重置", "fire");
				player.popup("翻面");
				game.log(player, "执行", "#g重置并翻面");
				await player.link(false);
				// ⚠️ turnOver 是异步事件，必须 await，否则事件未入队就被丢弃 → 翻面不生效
				await player.turnOver(true);
				return;
			}
			// 成为目标时：额外指定一名角色为目标
			// ⚠️ 这里 `trigger` 就是 useCard 事件本身（引擎传的 `_trigger`，见 content.js:3673），
			//    **不要**写 `trigger.getParent()` —— 那会拿到它的父事件（chooseToUse 等），
			//    往里 push targets 完全无效（原本的 bug 之一）。
			const card = trigger.card;
			const extra = await player
				.chooseTarget(
					"覆暗：须为" + get.translation(card) + "额外指定一名角色为目标",
					(cardx, playerx, target) => {
						if (target == player || trigger.targets.includes(target)) {
							return false;
						}
						return lib.filter.targetEnabled2(trigger.card, trigger.player, target) && lib.filter.targetInRange(trigger.card, trigger.player, target);
					},
					true
				)
				.set("card", trigger.card)
				.set("ai", target => {
					const { card: cardx, player: me } = get.event();
					return get.effect(target, cardx, trigger.player, me);
				})
				.forResult();
			if (extra?.bool && extra.targets?.length) {
				// ⚠️ `triggeredTargets2` 由 useCard 的 content 在 `_triggerTo` 里惰性初始化
				//    （content.js:9258-9260），而 useCard2 触发在该步**之前**（content.js:9220 vs 9317）
				//    → 此处它很可能是 undefined，直接 .addArray 会 TypeError，必须兜底建数组。
				if (!Array.isArray(trigger.triggeredTargets2)) {
					trigger.triggeredTargets2 = [];
				}
				trigger.targets.addArray(extra.targets);
				trigger.triggeredTargets2.addArray(extra.targets);
				game.log(extra.targets, "成为了", card, "的额外目标");
			}
		},
	},
// === 扶风 ===
	qunyou_fufeng: {
		audio: 2,
		locked: true,
		group: ["qunyou_fufeng_fu"],
		onremove(player) {
			delete player.storage.qunyou_fufeng_buff;
			delete player.storage.qunyou_fufeng_gained;
			player.removeSkill("qunyou_fufeng_fu");
			player.unmarkSkill("qunyou_fufeng_fu");
		},
		/** 手牌上限经过 target（含升高越过、降低落到） */
		crossedLimit(old, neu, target) {
			if (old === neu) {
				return false;
			}
			return (old < target && neu >= target) || (old > target && neu === target);
		},
		getIntroContent(player) {
			const buffs = player.getStorage("qunyou_fufeng_buff") || [];
			const lines = [];
			if (buffs.includes(1)) {
				lines.push("下一张使用的牌无距离无次数限制");
			}
			if (buffs.includes(2)) {
				lines.push("下一次造成伤害后，摸两张牌");
			}
			return lines.join("<br>");
		},
		syncFuMark(player) {
			const buffs = player.getStorage("qunyou_fufeng_buff") || [];
			if (!buffs.length) {
				player.removeSkill("qunyou_fufeng_fu");
				player.unmarkSkill("qunyou_fufeng_fu");
				return;
			}
			if (!player.hasSkill("qunyou_fufeng_fu")) {
				player.addSkill("qunyou_fufeng_fu");
			}
			player.markSkill("qunyou_fufeng_fu");
			player.updateMarks("qunyou_fufeng_fu");
		},
		addBuff(player, id) {
			const buffs = player.getStorage("qunyou_fufeng_buff") || [];
			if (buffs.includes(id)) {
				return;
			}
			player.storage.qunyou_fufeng_buff = buffs.concat([id]);
			lib.skill.qunyou_fufeng.syncFuMark(player);
		},
		removeBuff(player, id) {
			const buffs = player.getStorage("qunyou_fufeng_buff");
			if (!Array.isArray(buffs) || !buffs.includes(id)) {
				return;
			}
			player.storage.qunyou_fufeng_buff = buffs.filter((b) => b !== id);
			lib.skill.qunyou_fufeng.syncFuMark(player);
		},
		async gain3(player) {
			const gained = player.getStorage("qunyou_fufeng_gained") || [];
			const cards = lib.skill.qunyou_hunsui.turnDiscards(player).filter((card) => !gained.includes(card));
			if (!cards.length) {
				return;
			}
			player.logSkill("qunyou_fufeng");
			const result = await player
				.chooseCardButton("扶风：获得一张未以此法获得过的本回合弃牌堆的牌", cards, true)
				.set("ai", (button) => get.value(button.link, player))
				.forResult();
			if (result?.bool && result.links?.length) {
				const list = player.getStorage("qunyou_fufeng_gained") || [];
				player.storage.qunyou_fufeng_gained = list.concat([result.links[0]]);
				await player.gain(result.links, "gain2");
			}
		},
		async onLimitChange(player, oldLimit, newLimit) {
			const skill = lib.skill.qunyou_fufeng;
			const actualNew = typeof newLimit === "number" ? newLimit : player.getHandcardLimit();
			if (actualNew === oldLimit) {
				return;
			}
			if (actualNew > oldLimit) {
				player.logSkill("qunyou_fufeng");
				await player.draw();
			}
			if (skill.crossedLimit(oldLimit, actualNew, 1)) {
				skill.grantUse1(player);
			}
			if (skill.crossedLimit(oldLimit, actualNew, 2)) {
				skill.grantDamage2(player);
			}
			if (skill.crossedLimit(oldLimit, actualNew, 3)) {
				await skill.gain3(player);
			}
		},
		grantUse1(player) {
			const skill = lib.skill.qunyou_fufeng;
			skill.addBuff(player, 1);
			player
				.when({ player: "useCard1" })
				.step((event, trigger, player) => {
					if (trigger.addCount !== false) {
						trigger.addCount = false;
						const stat = player.getStat().card;
						const name = trigger.card.name;
						if (typeof stat[name] === "number" && stat[name] > 0) {
							stat[name]--;
						}
					}
					skill.removeBuff(player, 1);
				})
				.assign({
					mod: {
						cardUsable: () => Infinity,
						targetInRange: () => true,
					},
				});
		},
		grantDamage2(player) {
			const skill = lib.skill.qunyou_fufeng;
			skill.addBuff(player, 2);
			player
				.when({ source: "damageSource" })
				.filter((evt, p) => evt.source === p && evt.num > 0)
				.step(async (event, trigger, player) => {
					player.logSkill("qunyou_fufeng");
					skill.removeBuff(player, 2);
					await player.draw(2);
				});
		},
		subSkill: {
			fu: {
				charlotte: true,
				mark: true,
				marktext: "扶",
				intro: {
					markcount() {
						return 1;
					},
					content(storage, player) {
						return lib.skill.qunyou_fufeng.getIntroContent(player);
					},
				},
			},
		},
	},
	// === 腐虐 ===
	qunyou_funve: {
		audio: 2,
		locked: true,
		forced: true,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return storage
					? "阴：观看牌堆顶你手牌数张牌，依次使用其中的红色牌。若未能使用牌，你视为使用【万箭齐发】。"
					: "阳：观看牌堆顶你手牌数张牌，依次使用其中的黑色牌。若未能使用牌，你视为使用【万箭齐发】。";
			},
		},
		trigger: { player: "drawBegin" },
		filter(event) {
			// 摸牌数已被其它效果归零时不再替换，避免无意义触发
			return event.num > 0;
		},
		async content(event, trigger, player) {
			// 「你的摸牌操作改为」：取消本次摸牌
			trigger.changeToZero();
			const yin = !!player.storage.qunyou_funve;
			const num = player.countCards("h");
			const viewed = num > 0 ? get.cards(num) : [];
			if (viewed.length) {
				game.log(player, "观看了牌堆顶的", get.cnNumber(viewed.length), "张牌");
				await player.viewCards(`腐虐：观看牌堆顶的${get.cnNumber(viewed.length)}张牌`, viewed);
			}
			const unused = [];
			let used = false;
			for (const card of viewed.slice(0)) {
				// 阳：黑色牌；阴：红色牌。只遵守距离与可用性，不限次数与阶段
				const color = get.color(card);
				const match = yin ? color === "red" : color === "black";
				if (match && player.hasUseTarget(card)) {
					const result = await player.chooseUseTarget(card, true, false).forResult();
					if (result?.bool) {
						used = true;
						continue;
					}
				}
				unused.push(card);
			}
			// 未使用的牌放回牌堆顶（保持原本的先后顺序）
			if (unused.length) {
				await game.cardsGotoPile(unused.slice(0).reverse(), "insert");
			}
			// 未能使用牌，则视为使用【万箭齐发】
			if (!used) {
				const wanjian = { name: "wanjian", isCard: true };
				if (player.hasUseTarget(wanjian)) {
					await player.chooseUseTarget(wanjian, true, false, "腐虐：视为使用【万箭齐发】");
				}
			}
			player.changeZhuanhuanji("qunyou_funve");
		},
	},
	// === 覆水 ===
	qunyou_fushui: {
		audio: 2,
		locked: true,
		forced: true,
		zhuSkill: true,
		trigger: { player: "dying" },
		async content(event, trigger, player) {
			// 1. 将所有手牌交给一名体力值全场最大的角色
			const maxHp = Math.max(...game.players.map((current) => current.getHp()));
			const result = await player
				.chooseTarget("覆水：将你的所有手牌交给一名体力值全场最大的角色", true, (card, player2, target) => target.getHp() === maxHp)
				.set("ai", (target) => get.attitude(player, target))
				.forResult();
			const target = result?.targets?.[0];
			if (target) {
				const cards = player.getCards("h");
				if (cards.length) {
					await target.gain(cards, "give", player);
				}
			}
			// 2. 失去所有技能（含本技能）
			player.clearSkills();
			// 3. 体力上限、体力值、手牌数调整至3
			game.log(player, "将体力上限、体力值和手牌数调整至3");
			player.maxHp = 3;
			await player.changeHp(3 - player.hp);
			const delta = player.countCards("h") - 3;
			if (delta > 0) {
				await player.chooseToDiscard({ position: "h", selectCard: delta, forced: true, allowChooseAll: true });
			} else if (delta < 0) {
				await player.draw({ num: -delta });
			}
		},
	},
// === 覆阵 ===
	qunyou_fuzhen: {
		audio: 2,
		// 每回合限一次（同胆持 olsbdanchi：usable 1；选「否」不消耗次数）
		direct: true,
		usable: 1,
		// 时机参考 character/onlyOL/skill.js old_olsbdanchi、character/xianding/skill.js xinlvli
		trigger: {
			source: "damageSource",
			player: "damageEnd",
		},
		forceDie: true,
		filter(event, player, name) {
			if (!event.num || event.num <= 0) {
				return false;
			}
			// 自伤：damageEnd / damageSource 都会挂到同一角色，只保留 damageEnd
			if (event.player === event.source) {
				return name === "damageEnd" && event.player === player;
			}
			if (name === "damageSource") {
				return event.source === player;
			}
			if (name === "damageEnd") {
				return event.player === player;
			}
			return false;
		},
		check(event, player) {
			return qunyou_fuzhen_zoneCount(player) !== player.hp;
		},
		async content(event, trigger, player) {
			const go = await player
				.chooseBool(get.prompt2("qunyou_fuzhen"))
				.set("ai", () => {
					// 仅当调整能带来收益(摸牌:z<hp;回血/配合移陵弃牌:z>hp)才发动,其余不发动
					const z = lib.qunyou_fuzhen_zoneCount(player);
					const hp = player.hp;
					if (z === hp) {
						return 0;
					}
					return 1;
				})
				.forResult();
			if (!go?.bool) {
				return;
			}
			const ctrl = await player
				.chooseControl("将体力调整至区域内牌数", "将区域内牌数调整至体力")
				.set("prompt", get.prompt2("qunyou_fuzhen"))
				.set("ai", () => {
					const z = lib.qunyou_fuzhen_zoneCount(player);
					const hp = player.hp;
					const maxHp = player.maxHp;
					const capped = Math.max(0, Math.min(z, maxHp));
					const harmA = Math.max(0, hp - capped) + Math.max(0, z - maxHp);
					if (harmA >= 2 && game.hasPlayer((cur) => cur !== player && get.attitude(player, cur) < 0)) {
						return 0;
					}
					if (z > hp + 1) {
						return 1;
					}
					if (z < hp) {
						return 1;
					}
					return Math.random() > 0.45 ? 0 : 1;
				})
				.forResult();
			if (ctrl.index !== 0 && ctrl.index !== 1) {
				return;
			}
			player.logSkill("qunyou_fuzhen");
			let nHarm = 0;
			if (ctrl.index === 0) {
				const z = lib.qunyou_fuzhen_zoneCount(player);
				const newHp = Math.max(0, Math.min(z, player.maxHp));
				const overflow = Math.max(0, z - player.maxHp);
				const oldHp = player.hp;
				const lostHp = Math.max(0, oldHp - newHp);
				const delta = newHp - oldHp;
				if (delta !== 0) {
					await player.changeHp(delta);
				}
				nHarm = lostHp + overflow;
			} else if (ctrl.index === 1) {
				const hp = player.hp;
				let guard = 0;
				while (guard++ < 80) {
					if (lib.qunyou_fuzhen_zoneCount(player) <= hp) {
						break;
					}
					if (!player.countCards("hej")) {
						break;
					}
					const r = await player
						.discardPlayerCard({
							target: player,
							selectButton: 1,
							position: "hej",
							forced: true,
							prompt: "覆阵：弃置区域内的一张牌",
						})
						.forResult();
					if (!r?.bool || !r.cards?.length) {
						break;
					}
				}
				guard = 0;
				while (guard++ < 80) {
					if (lib.qunyou_fuzhen_zoneCount(player) >= hp) {
						break;
					}
					await player.draw();
				}
			} else {
				return;
			}
			if (nHarm <= 0) {
				return;
			}
			const pick = await player
				.chooseTarget(
					`覆阵：依次对至多${get.cnNumber(nHarm)}名其他角色各造成1点伤害`,
					[1, nHarm],
					lib.filter.notMe
				)
				.set("ai", (target) => {
					if (get.attitude(player, target) >= 0) {
						return -1;
					}
					return get.damageEffect(target, player, player);
				})
				.forResult();
			if (!pick?.bool || !pick.targets?.length) {
				return;
			}
			const ordered = pick.targets.sortBySeat?.(player) ?? pick.targets;
			for (const t of ordered) {
				if (!t?.isIn() || !player.isIn()) {
					break;
				}
				await t.damage(1, player);
			}
		},
	},
// === 耕读 ===
	qunyou_gengdu: {
		audio: 2,
		trigger: { player: "phaseChange" },
		direct: true,
		filter(event, player) {
			const phaseBase = event.phaseList[event.num].split("|")[0].split("-")[0];
			if (phaseBase.startsWith("skip")) return false;
			if (player.countCards("h") > player.getHandcardLimit())
				return phaseBase !== "phaseDiscard";
			else
				return phaseBase !== "phaseDraw";
		},
		async content(event, trigger, player) {
			const over = player.countCards("h") > player.getHandcardLimit();
			const phaseBase = trigger.phaseList[trigger.num].split("|")[0].split("-")[0];
			const phaseCN = { phaseZhunbei: "准备", phaseJudge: "判定", phaseDraw: "摸牌", phaseUse: "出牌", phaseDiscard: "弃牌", phaseJieshu: "结束" }[phaseBase];
			const r = await player.chooseBool(get.prompt("qunyou_gengdu"),
				`将${phaseCN}阶段改为${over ? "弃牌" : "摸牌"}阶段`
			).set("ai", () => {
				// 仅在明显占优时接受：未超限时把弃牌阶段换成摸牌；超限时用准备/判定阶段提前卸牌。
				// 恒接受会把出牌阶段也换掉，白白损失整个阶段
				if (!over) return phaseBase == "phaseDiscard";
				return phaseBase == "phaseZhunbei" || phaseBase == "phaseJudge";
			}).forResult();
			if (!r.bool) return;
			trigger.phaseList[trigger.num] = `${over ? "phaseDiscard" : "phaseDraw"}|${event.name}`;
		},
		ai: {
			threaten: 2,
		},
	},
// === 公清 ===
qunyou_gongqing: {
	audio: 2,
	forced: true, // 锁定技
	trigger: {
		player: "damageBegin", // 触发时机：当你受到伤害时
	},
	filter: function(event, player) {
		// 必须存在合法的伤害来源
		return event.source && event.source.isIn();
	},
	async content(event, trigger, player) {
		const source = trigger.source;
		const range = source.getAttackRange(); // 动态获取伤害来源当前的攻击范围
		
		if (range < 3) {
			// 判断是否不是本回合首次受到伤害
			const history = player.getHistory("damage");
			// 过滤并排除掉当前正在触发、还未真正扣血结算的这笔伤害事件本身
			const prevDamageCount = history.filter(evt => evt !== trigger).length;
			
			if (prevDamageCount > 0) {
				trigger.cancel(); // 满足条件：防止此伤害
				game.log(player, "触发锁定技【公清】，防止了来自", source, "的本次伤害");
			}
		} else if (range > 3) {
			trigger.num++; // 满足条件：此伤害+1
			game.log(player, "触发锁定技【公清】，使其受到的伤害值 +1");
		}
	}
},
// === 构陷 ===
qunyou_gouxian: {
	audio: 2,
	trigger: { player: "useCard2" },
	filter(event, player) {
		player.storage.qunyou_gouxian_used = player.storage.qunyou_gouxian_used || [];
		if (player.storage.qunyou_gouxian_used.includes(event.card.name)) return false;
		const type = get.type(event.card);
		if (type !== "basic" && type !== "trick") return false;
		if (get.tag(event.card, "damage")) return true;
		return event.targets && event.targets.some(t => get.itemtype(t) === "player" && t !== player);
	},
	check(event, player) {
		if (get.tag(event.card, "damage")) return true;
		return event.targets && event.targets.length > 1;
	},
	async content(event, trigger, player) {
		player.storage.qunyou_gouxian_used = player.storage.qunyou_gouxian_used || [];
		player.storage.qunyou_gouxian_used.push(trigger.card.name);
		player.addTempSkill("qunyou_gouxian_clear", { player: "phaseBefore" });
		if (get.tag(trigger.card, "damage")) {
			
			const targetResult = await player.chooseTarget(
				"将" + get.translation(trigger.card) + "交给一名其他角色",
				lib.filter.notMe
			).set("ai", target => get.attitude(player, target)).forResult();
			if (targetResult.targets && targetResult.targets.length) {
				player.storage.qunyou_gouxian_giveTarget = targetResult.targets[0];
				player.storage.qunyou_gouxian_giveCard = trigger.card;
				player.addTempSkill("qunyou_gouxian_give", "roundEnd");
			}
		} else {
			
			player.storage.qunyou_gouxian_effect = {
				card: trigger.card,
				targets: trigger.targets.slice(),
			};
			trigger.targets = [];
			player.addTempSkill("qunyou_gouxian_effect", "roundEnd");
		}
	},
	subSkill: {
		clear: {
			onremove(player) {
				player.storage.qunyou_gouxian_used = [];
			},
			charlotte: true,
		},
		give: {
			trigger: { player: "useCardAfter" },
			forced: true,
			popup: false,
			charlotte: true,
			filter(event, player) {
				return !!player.storage.qunyou_gouxian_giveTarget;
			},
			async content(event, trigger, player) {
				const target = player.storage.qunyou_gouxian_giveTarget;
				const card = player.storage.qunyou_gouxian_giveCard;
				delete player.storage.qunyou_gouxian_giveTarget;
				delete player.storage.qunyou_gouxian_giveCard;
				const giveCards = card.cards || [card];
				await player.give(giveCards, target);
			},
			onremove(player) {
				delete player.storage.qunyou_gouxian_giveTarget;
				delete player.storage.qunyou_gouxian_giveCard;
			},
		},
		effect: {
			trigger: { player: "useCardAfter" },
			forced: true,
			popup: false,
			charlotte: true,
			filter(event, player) {
				return !!player.storage.qunyou_gouxian_effect;
			},
			async content(event, trigger, player) {
				const info = player.storage.qunyou_gouxian_effect;
				delete player.storage.qunyou_gouxian_effect;
				const targetResult = await player.chooseTarget(
					"选择" + get.translation(info.card) + "的一名目标角色",
					(card, player, target) => target !== player && info.targets.includes(target)
				).set("ai", target => -get.attitude(player, target)).forResult();
				if (!targetResult.targets || !targetResult.targets.length) return;
				const target = targetResult.targets[0];
				const handCards = target.getCards("h");
				if (!handCards.length) return;
				await target.showCards(handCards, get.translation(player) + "发动了【构陷】");
				const damageCards = handCards.filter(c => get.tag(c, "damage"));
				const nonDamageCards = handCards.filter(c => !get.tag(c, "damage"));
				if (damageCards.length && nonDamageCards.length) {
					const choice = await player.chooseControl("使用伤害牌", "弃置非伤害牌")
						.set("prompt", "构陷：选择对" + get.translation(target) + "的处理方式")
						.set("ai", () => "使用伤害牌")
						.forResult();
					if (choice.control === "使用伤害牌") {
						await lib.qunyou_gouxian_useDamageCards(player, target, damageCards);
					} else {
						await target.discard(nonDamageCards);
					}
				} else if (damageCards.length) {
					await lib.qunyou_gouxian_useDamageCards(player, target, damageCards);
				} else {
					await target.discard(nonDamageCards);
				}
			},
			onremove(player) {
				delete player.storage.qunyou_gouxian_effect;
			},
		},
	},
},
// === 观微 ===
	qunyou_guanwei: {
	audio: 2,
	trigger: {
		global: "phaseUseEnd", // 触发时机：一名角色的出牌阶段结束后
	},
	filter: function(event, player) {
		// 1. 检查技能拥有者潘濬自己是否有牌可弃置
		if (!player.countCards("hes")) return false;
		
		const target = event.player;
		if (!target || !target.isIn()) return false;
		
		// 2. 核心逻辑：获取目标在该出牌阶段使用的所有牌
		const history = target.getHistory("useCard", function(evt) {
			return evt.getParent("phaseUse") === event;
		});
		
		if (history.length < 2) return false; // 必须至少使用过两张牌
		
		// 检查这些牌的花色是否均相同且合法
		const firstSuit = get.suit(history[0].card, target);
		if (!lib.suit.includes(firstSuit)) return false;
		
		const allSameSuit = history.every(evt => get.suit(evt.card, target) === firstSuit);
		if (!allSameSuit) return false;
		
		// 3. 每回合各花色限一次
		player.storage.qunyou_guanwei_suits ??= [];
		if (player.storage.qunyou_guanwei_suits.includes(firstSuit)) return false;
		
		return true;
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		const history = target.getHistory("useCard", function(evt) {
			return evt.getParent("phaseUse") === trigger;
		});
		const suit = get.suit(history[0].card, target);
		
		// 记录该花色本回合已被发动过
		player.storage.qunyou_guanwei_suits.push(suit);
		
		// 4. 弃置一张牌并执行效果
		const discardResult = await player.chooseToDiscard("hes", true, "观微：请弃置一张牌").forResult();
		if (discardResult.bool) {
			// 目标摸两张牌
			await target.draw(2);
			
			if (target.isIn()) {
				// 成功插入并执行额外阶段，计数器 +1 
				player.storage.qunyou_guanwei_count = (player.storage.qunyou_guanwei_count || 0) + 1;
				
				// 令其立即执行一个额外的出牌阶段
				await target.phaseUse();
			}
		}
	},
	// 触发技的发动意愿走顶层 check（result/threat 对触发决策无消费）：
	// 只有当出牌阶段结束者是队友时才值得弃一张牌喂他额外出牌阶段
	check(event, player) {
		return get.attitude(player, event.player) > 0;
	},
	group: ["qunyou_guanwei_draw", "qunyou_guanwei_reset", "qunyou_guanwei_ai_core"],
	subSkill: {
		// 结算回合结束摸牌效果：X为本回合执行出牌阶段数-1
		draw: {
			trigger: {
				global: "phaseEnd", // 当该角色回合结束时
			},
			forced: true,
			filter: function(event, player) {
				// 只要计数器大于0，说明成功触发过额外阶段，符合摸牌条件
				return player.storage.qunyou_guanwei_count > 0;
			},
			async content(event, trigger, player) {
				const x = player.storage.qunyou_guanwei_count;
				if (x > 0) {
					player.logSkill("qunyou_guanwei");
					await player.draw(x);
				}
				player.storage.qunyou_guanwei_count = 0; // 及时销毁数据
			}
		},
		// 清空每回合各花色限一次的标记
		reset: {
			trigger: {
				global: "phaseAfter", // 回合彻底完全结束后重置，最为安全
			},
			forced: true,
			popup: false,
			content: function(event, trigger, player) {
				player.storage.qunyou_guanwei_suits = [];
				player.storage.qunyou_guanwei_count = 0;
			}
		},
		// AI配合逻辑
		ai_core: {
			ai: {
				// 1. 出牌顺序提升：发现手牌满足观微条件时，AI会极度优先将该花色的前两张牌连续打出
				order: function(item, player) {
					if (_status.currentPhase !== player) return;
					const card = item.card;
					if (!card || !player.canUse(card, player)) return;
					
					const guanweiMaster = player.getFriends().find(current => current.hasSkill("qunyou_guanwei"));
					if (!guanweiMaster || !guanweiMaster.countCards("hes")) return;
					
					const suit = get.suit(card, player);
					const usedSuits = guanweiMaster.storage.qunyou_guanwei_suits || [];
					if (usedSuits.includes(suit)) return;
					
					const history = player.getHistory("useCard", function(evt) {
						return evt.getParent("phaseUse") !== null;
					});
					
					const allCards = player.getCards("h");
					const usedCount = history.filter(evt => get.suit(evt.card, player) === suit).length;
					const handCount = allCards.filter(c => get.suit(c, player) === suit && player.canUse(c, player)).length;
					
					// 如果（该阶段已出该花色 + 手牌还能出该花色）的总数 >= 2，说明这条路线可以配合观微，大幅提前优先级
					if (usedCount + handCount >= 2) {
						return 35; 
					}
				},
				// 2. 强行终止出牌：打完两张同花色之后，若AI再试图出杂色牌，底层核心会强制灌入“空过/取消”判定
				chooseToUse: function(current, player) {
					if (_status.currentPhase !== player) return;
					
					const guanweiMaster = player.getFriends().find(current => current.hasSkill("qunyou_guanwei"));
					if (!guanweiMaster || !guanweiMaster.countCards("hes")) return;
					
					const history = player.getHistory("useCard", function(evt) {
						return evt.getParent("phaseUse") !== null;
					});
					const usedSuits = guanweiMaster.storage.qunyou_guanwei_suits || [];
					
					// 扫描目前所有仍能用来配合观微的候选纯净路线
					const allCards = player.getCards("h");
					const validSuitMap = {};
					lib.suit.forEach(suit => {
						if (usedSuits.includes(suit)) return;
						const usedCount = history.filter(evt => get.suit(evt.card, player) === suit).length;
						const handCount = allCards.filter(c => get.suit(c, player) === suit && player.canUse(c, player)).length;
						if (usedCount + handCount >= 2) {
							validSuitMap[suit] = { used: usedCount, total: usedCount + handCount };
						}
					});

					// 执行硬核拦截与否则放行：
					if (history.length > 0) {
						// 如果已经开始出牌，并且之前出的牌保持纯净
						const firstSuit = get.suit(history[0].card, player);
						const allSameSuit = history.every(evt => get.suit(evt.card, player) === firstSuit);
						
						if (allSameSuit && validSuitMap[firstSuit]) {
							// 状态 A：如果在这个出牌阶段内，同花色已经【成功使用了至少2张】
							if (history.length >= 2) {
								// 此时如果AI想要打出杂色牌，立刻封死它的出牌可能，让它只能选择“结束阶段”
								if (current && current.card && get.suit(current.card, player) !== firstSuit) {
									if (_status.event && _status.event.name === 'chooseToUse') {
										_status.event.result = { bool: false }; // 向底层主循环注入 取消 信号
									}
									return false;
								}
							} else {
								// 状态 B：才出了1张，还没满2张。如果AI想混入别的花色，也予以驳回，逼它去用下一张同花色
								if (current && current.card && get.suit(current.card, player) !== firstSuit) {
									if (_status.event && _status.event.name === 'chooseToUse') {
										_status.event.result = { bool: false };
									}
									return false;
								}
							}
						}
					} else {
						// 如果阶段开局一张手牌都没打过，判断有没有能够做观微的计划
						const hasValidPlan = Object.keys(validSuitMap).length > 0;
						if (hasValidPlan) {
							const bestSuit = Object.keys(validSuitMap)[0];
							// 第一张牌如果想打别的杂色，拒绝，直到AI对准最优花色的牌开始打为止
							if (current && current.card && get.suit(current.card, player) !== bestSuit) {
								if (_status.event && _status.event.name === 'chooseToUse') {
									_status.event.result = { bool: false };
								}
								return false;
							}
						}
						// 【否则放行】：如果开局扫描后发现无法凑出任何2张同花色的牌，此段完全放行，AI可以按原生逻辑正常打光所有爆发。
					}
				}
			}
		}
	}
},
	// === 龟酬 ===
	qunyou_guchou: {
		audio: 2,
		// link 事件本身不会被派发（引擎只在 loop 里派发 linkBefore/linkBegin/linkEnd/linkAfter），
		// 必须挂 linkAfter；filter 里 event.name 仍是原事件名 "link"（参照原生 refaen）
		trigger: { global: ["linkAfter", "dying"] },
		filter(event, player) {
			if (event.player == player) return false;
			// 没有手牌可交则整个技能不询问（content 里 getCards("h")[0] 必为 undefined）
			if (!player.countCards("h")) return false;
			if (event.name == "dying") return true;
			if (event.name == "link") return event.player.isLinked();
			return false;
		},
		check(event, player) {
			return player.countCards("h") > 0 && get.attitude(player, event.player) > 0;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const leftCard = player.getCards("h")[0];
			if (!leftCard) return;
			await player.give(leftCard, target);
			target.storage.qunyou_guchou_source = player.playerid;
			target.addSkill("qunyou_guchou_resolve");
			target.addMark("qunyou_guchou_resolve", 1, false);
			game.log(player, "因", "#g【龟酬】", "将一张手牌交给了", target);
		},
		subSkill: {
			resolve: {
				name: "龟酬",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				mark: true,
				marktext: "酬",
				intro: {
					content(storage, player) {
						return "等待脱离横置或濒死状态后触发龟酬重铸";
					},
				},
				trigger: { player: ["dyingAfter", "linkEnd"] },
				filter(event, player) {
					if (!player.storage.qunyou_guchou_source) return false;
					if (event.name == "dying") return player.hp > 0;
					if (event.name == "link") return !player.isLinked();
					return false;
				},
				async content(event, trigger, player) {
					const sourceId = player.storage.qunyou_guchou_source;
					delete player.storage.qunyou_guchou_source;
					player.removeMark("qunyou_guchou_resolve", 1, false);
					player.removeSkill("qunyou_guchou_resolve");
					const sourcePlayer = game.findPlayer(p => p.playerid == sourceId);
					if (!sourcePlayer?.isIn()) return;
					const myCount = sourcePlayer.countCards("he");
					let myAll = false, myResultCards = [];
					if (myCount == 0) {
						myAll = true;
					} else if (myCount <= 3) {
						myResultCards = sourcePlayer.getCards("he").slice(0);
						myAll = true;
					} else {
						const myResult = await sourcePlayer
							.chooseCard("he", 3, true, `龟酬：${get.translation(player)}已脱离，请重铸三张牌`)
							.set("filterCard", (card) => lib.filter.cardRecastable(card, sourcePlayer))
							.set("ai", card => 6 - get.value(card))
							.forResult();
						if (myResult?.bool && myResult.cards?.length) myResultCards = myResult.cards;
					}
					if (myResultCards.length) await sourcePlayer.recast(myResultCards);
					const theirCount = player.countCards("he");
					let theirAll = false, theirResultCards = [];
					if (theirCount == 0) {
						theirAll = true;
					} else if (theirCount <= 3) {
						theirResultCards = player.getCards("he").slice(0);
						theirAll = true;
					} else {
						const theirResult = await player
							.chooseCard("he", 3, true, "龟酬：请重铸三张牌")
							.set("filterCard", (card) => lib.filter.cardRecastable(card, player))
							.set("ai", card => 6 - get.value(card))
							.forResult();
						if (theirResult?.bool && theirResult.cards?.length) theirResultCards = theirResult.cards;
					}
					if (theirResultCards.length) await player.recast(theirResultCards);
					const myShort = myAll;
					const myColorDiff = myResultCards.length > 0 ? new Set(myResultCards.map(c => get.color(c, false))).size > 1 : false;
					const theirShort = theirAll;
					const theirColorDiff = theirResultCards.length > 0 ? new Set(theirResultCards.map(c => get.color(c, false))).size > 1 : false;
					let targetDraw = 0, sourceDraw = 0;
					if (myShort) targetDraw++;
					if (myColorDiff) targetDraw++;
					if (theirShort) sourceDraw++;
					if (theirColorDiff) sourceDraw++;
					if (targetDraw > 0) await player.draw(targetDraw);
					if (sourceDraw > 0) await sourcePlayer.draw(sourceDraw);
				},
			},
		},
	},
// === 孤胆 ===
	qunyou_gudan: {
		audio: 2,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		discardCards(player) {
			return qunyou_gudan_discardCards(player);
		},
		cleanup(player, cards) {
			qunyou_gudan_cleanup(player, cards);
		},
		intro: {
			content(storage) {
				return storage
					? "阴：出牌阶段结束时，若手牌数不大于体力值，你的下个阶段改为摸牌阶段，否则你从游戏外获得一张【随机应变】，进入弃牌堆后销毁之。"
					: "阳：出牌阶段结束时，若手牌数不大于体力值，你的下个阶段改为出牌阶段，否则你从游戏外获得一张【涯角枪】，进入弃牌堆后销毁之。";
			},
		},
		trigger: { player: "phaseUseEnd" },
		forced: true,
		async content(event, trigger, player) {
			if (player.countCards("h") <= player.hp) {
				const phase = trigger.getParent("phase", true);
				if (phase?.phaseList && typeof phase.num === "number" && phase.num + 1 < phase.phaseList.length) {
					phase.phaseList[phase.num + 1] = `${player.storage.qunyou_gudan ? "phaseDraw" : "phaseUse"}|qunyou_gudan`;
				}
			} else {
				const card = lib.qunyou_gudan_gainCard(player.storage.qunyou_gudan ? "suijiyingbian" : "yajiaoqiang");
				await player.gain(card, "gain2");
				lib.qunyou_gudan_track(player, [card]);
			}
			player.changeZhuanhuanji("qunyou_gudan");
		},
		group: "qunyou_gudan_destroy",
		subSkill: {
			destroy: {
				charlotte: true,
				trigger: {
					player: "loseAfter",
					global: ["loseAsyncAfter", "gainAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
				},
				forced: true,
				popup: false,
				filter(event, player) {
					return (player.getStorage("qunyou_gudan_cards") || []).length > 0;
				},
				content(event, trigger, player) {
					const cards = lib.skill.qunyou_gudan.discardCards(player);
					if (cards.length) {
						lib.skill.qunyou_gudan.cleanup(player, cards);
						game.cardsGotoSpecial(cards);
						game.log(cards, "被销毁了");
					} else {
						lib.skill.qunyou_gudan.cleanup(player);
					}
				},
				sub: true,
			},
		},
	},
// === 标记 ===
	// —— 标记效果规则技（出牌阶段统一入口 + 当桃 + 弃牌阶段上限+2）——
	qunyou_guozhan_marks: {
		ruleSkill: true,
		enable: "phaseUse",
		filter(event, player) {
			return ["qunyou_yexinjia", "qunyou_xianqu", "qunyou_yinyang", "qunyou_zhulianbihe"].some(mark => player.hasMark(`${mark}_mark`));
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("###标记###弃置一枚对应的标记，发动其对应的效果");
			},
			chooseControl(event, player) {
				const list = [],
					bool = player.hasMark("qunyou_yexinjia_mark");
				if (bool || player.hasMark("qunyou_xianqu_mark")) {
					list.push("先驱");
				}
				if (bool || player.hasMark("qunyou_zhulianbihe_mark")) {
					list.push("珠联(摸牌)");
					if (event.filterCard({ name: "tao", isCard: true }, player, event)) {
						list.push("珠联(桃)");
					}
				}
				if (bool || player.hasMark("qunyou_yinyang_mark")) {
					list.push("阴阳鱼");
				}
				list.push("cancel2");
				return list;
			},
			check() {
				const player = get.player(),
					bool = player.hasMark("qunyou_yexinjia_mark"),
					evt = get.event().getParent();
				if ((bool || player.hasMark("qunyou_xianqu_mark")) && !player.hasSkillTag("keepXianqu", false, null, true) && 4 - player.countCards("h") > 1) {
					return "先驱";
				}
				if (bool || player.hasMark("qunyou_zhulianbihe_mark")) {
					if (evt.filterCard({ name: "tao", isCard: true }, player, evt) && get.effect_use(player, { name: "tao" }, player) > 0) {
						return "珠联(桃)";
					}
					if (
						player.getHandcardLimit() - player.countCards("h") > 1 &&
						!game.hasPlayer(function (current) {
							return current != player && current.isFriendOf(player) && current.hp + current.countCards("h", "shan") <= 2;
						})
					) {
						return "珠联(摸牌)";
					}
				}
				if (player.hasMark("qunyou_yinyang_mark") && player.getHandcardLimit() - player.countCards("h") > 0) {
					return "阴阳鱼";
				}
				return "cancel2";
			},
			backup(result, player) {
				switch (result.control) {
					case "珠联(桃)":
						return get.copy(lib.skill.qunyou_zhulianbihe_tao);
					case "珠联(摸牌)":
						return {
							async content(event, trigger, player) {
								await player.draw(2);
								// 野心家标记充当珠联璧合使用 → 日志按充当的标记记录（珠庭觉醒条件识别用）
								player.storage.qunyou_yewang_lastrole = "qunyou_zhulianbihe_mark";
								player.removeMark(player.hasMark("qunyou_zhulianbihe_mark") ? "qunyou_zhulianbihe_mark" : "qunyou_yexinjia_mark", 1);
							},
						};
					case "阴阳鱼":
						return {
							async content(event, trigger, player) {
								await player.draw();
								// 野心家标记充当阴阳鱼使用 → 日志按充当的标记记录（魚淵觉醒条件识别用）
								player.storage.qunyou_yewang_lastrole = "qunyou_yinyang_mark";
								player.removeMark(player.hasMark("qunyou_yinyang_mark") ? "qunyou_yinyang_mark" : "qunyou_yexinjia_mark", 1);
							},
						};
					case "先驱":
						return { content: lib.skill.qunyou_xianqu_mark.content };
				}
			},
		},
		ai: {
			order: 1,
			result: { player: 1 },
		},
	},
// === 鼓舌 ===
	qunyou_gushe: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return qunyou_gushe_targets(player).length > 0 && !!qunyou_gushe_getTopCard();
		},
		filterTarget(_card, player, target) {
			return qunyou_gushe_targets(player).includes(target);
		},
		selectTarget: 1,
		check(_card, player, target) {
			return -get.attitude(player, target) / Math.max(1, target.countCards("h"));
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const extraCards = {
				topCard: lib.qunyou_gushe_getTopCard(),
				discardCard: lib.qunyou_gushe_getLastDiscardCard(player),
			};
			const compare = await player.chooseToCompare(target).forResult();
			if (!compare?.player) {
				return;
			}
			const compareCards = lib.qunyou_gushe_cards(compare, player, extraCards);
			await lib.qunyou_gushe_showCards(player, compareCards);
			const rank = lib.qunyou_gushe_rank(compareCards, compare.player);
			if (rank === 1) {
				const gainResult = await player
					.chooseButton(["鼓舌：获得一张拼点牌", compareCards.map((entry) => entry.card)], true)
					.set("ai", (button) => get.value(button.link))
					.forResult();
				if (gainResult?.bool && gainResult.links?.length) {
					await player.gain(gainResult.links[0], "gain2");
					const remaining = compareCards.filter((entry) => entry.card !== gainResult.links[0]);
					await lib.qunyou_gushe_useRemaining(player, remaining);
				}
				return;
			}
			if (rank === 2) {
				const handcards = player.getCards("h");
				if (handcards.length) {
					await player.discard(handcards);
				}
				await player.draw(2);
				return;
			}
			if (rank === 3) {
				await player.damage(2);
				return;
			}
			await lib.qunyou_gushe_assignCards(player, target, compareCards);
		},
		group: "qunyou_gushe_record",
		subSkill: {
			record: {
				charlotte: true,
trigger: { global: ["loseAfter", "cardsDiscardAfter"] },
				forced: true,
				popup: false,
				// 必须是 async：同步 content 会被 StepCompiler 反编译重建，模块级 helper 的闭包会丢（R26）
				async content(event, trigger, player) {
					const phaseId = _status.currentPhase?.playerid;
					if (!phaseId) {
						delete player.storage.qunyou_gushe_lastDiscard;
						return;
					}
					const card = lib.qunyou_gushe_getDiscardFromEvent(trigger);
					if (card) {
						player.storage.qunyou_gushe_lastDiscard = { phaseId, card };
					}
				},
				sub: true,
			},
		},
		ai: {
			order: 8,
			result: {
				player: 1,
				// 拼点目标：敌意越大、其手牌越多越值得拼（与原顶层 check 公式一致；顶层 check 对主动技选目标无消费）
				target(player, target) {
					return -get.attitude(player, target) / Math.max(1, target.countCards("h"));
				},
			},
		},
	},
// === 孤我 ===
	qunyou_guwo: {
		audio: 2,
		forced: true,
		locked: true,
		popup: false,
		silent: true,
		firstDo: true,
		mark: true,
		marktext: "孤",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_guwo_state)) {
				player.storage.qunyou_guwo_state = 0;
			}
		},
		intro: {
			markcount(storage, player) {
				return qunyou_getState(player, "qunyou_guwo") + 1;
			},
			content(storage, player) {
				const state = lib.qunyou_getState(player, "qunyou_guwo");
				if (state === 0) return "①若与你上使用牌点数递增";
				if (state === 1) return "②若与你上使用牌点数递增，②则将体力调整至手牌数";
				return "③若与你上使用牌点数递增，③则将体力调整至手牌数，③手牌调整至已损失体力数";
			},
		},
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			const current = qunyou_validNumber(event.card, player);
			const last = qunyou_getPreviousUseNumber(player, event);
			return current !== null && last !== null && current > last;
		},
		async content(event, trigger, player) {
			const state = lib.qunyou_getState(player, "qunyou_guwo");
			if (state >= 1) {
				await lib.qunyou_adjustHpTo(player, player.countCards("h"));
			}
			if (state >= 2) {
				await lib.qunyou_adjustHandTo(player, player.getDamagedHp());
			}
			lib.qunyou_cycleState(player, "qunyou_guwo");
		},
	},
	qunyou_handcard_delta: {
		charlotte: true,
		// 改手牌上限必须挂 handcard.png（R18）。这里 storage 直接写、不走 addMark，
		// 所以用 mark: true 让 addSkill / updateMarks 自动挂标记（player.js:10954、:4603）。
		mark: true,
		markimage: "image/card/handcard.png",
		intro: {
			name: "手牌上限修正",
			content(storage, player) {
				const offset = player.storage.qunyou_handcard_delta || 0;
				return `<li>手牌上限${offset >= 0 ? "+" : ""}${offset}<br><li>当前手牌上限：${player.getHandcardLimit()}`;
			},
		},
		onremove(player) {
			delete player.storage.qunyou_handcard_delta;
		},
		/** 偏移量下限为 -当前体力，超出则写回 storage */
		clampOffset(player) {
			let offset = player.storage.qunyou_handcard_delta;
			if (typeof offset !== "number") {
				return false;
			}
			const base = Math.max(player.hp, 0);
			const minOffset = -base;
			if (offset >= minOffset) {
				return false;
			}
			if (minOffset === 0) {
				delete player.storage.qunyou_handcard_delta;
				if (player.hasSkill("qunyou_handcard_delta")) {
					player.removeSkill("qunyou_handcard_delta");
				}
			} else {
				player.storage.qunyou_handcard_delta = minOffset;
			}
			if (player.hasSkill("qunyou_cairuo")) {
				player.markSkill("qunyou_cairuo");
			}
			return true;
		},
		mod: {
			maxHandcard(player, num) {
				const skill = lib.skill.qunyou_handcard_delta;
				if (player.storage.qunyou_handcard_delta) {
					skill.clampOffset(player);
				}
				const offset = player.storage.qunyou_handcard_delta || 0;
				const minOffset = -num;
				return num + Math.max(minOffset, offset);
			},
		},
		getBaseLimit(player) {
			const offset = player.storage.qunyou_handcard_delta || 0;
			if (!offset) {
				return Math.max(player.hp, 0);
			}
			const saved = offset;
			delete player.storage.qunyou_handcard_delta;
			const had = player.hasSkill("qunyou_handcard_delta");
			if (had) {
				player.removeSkill("qunyou_handcard_delta");
			}
			const base = player.getHandcardLimit();
			player.storage.qunyou_handcard_delta = saved;
			if (had) {
				player.addSkill("qunyou_handcard_delta");
			}
			return base;
		},
		/** 给定体力与偏移，计算手牌上限（不读当前 getHandcardLimit） */
		getLimitAt(hp, offset) {
			const base = Math.max(hp, 0);
			const off = typeof offset === "number" ? offset : 0;
			const minOffset = -base;
			return Math.max(0, base + Math.max(minOffset, off));
		},
		getLimitBeforeHpChange(player, hpDelta) {
			const oldHp = player.hp - hpDelta;
			return lib.skill.qunyou_handcard_delta.getLimitAt(
				oldHp,
				player.storage.qunyou_handcard_delta,
			);
		},
		/** 按 体力+偏移 公式计算当前手牌上限（与 mod 一致） */
		computeLimit(player) {
			const skill = lib.skill.qunyou_handcard_delta;
			skill.clampOffset(player);
			return skill.getLimitAt(player.hp, player.storage.qunyou_handcard_delta);
		},
		/**
		 * 挂在才若 maxHandcardFinal：每次引擎结算完手牌上限后对比缓存，有变化则排队通知扶风/浑随
		 */
		trackLimitFinal(player, num) {
			const skill = lib.skill.qunyou_handcard_delta;
			const newLimit = Math.max(0, num);
			const oldLimit = player.storage.qunyou_handcard_last;
			if (typeof oldLimit !== "number") {
				player.storage.qunyou_handcard_last = newLimit;
				return newLimit;
			}
			if (oldLimit === newLimit) {
				return newLimit;
			}
			player.storage.qunyou_handcard_last = newLimit;
			skill.enqueueLimitChange(player, oldLimit, newLimit);
			return newLimit;
		},
		enqueueLimitChange(player, oldLimit, newLimit) {
			if (oldLimit === newLimit) {
				return;
			}
			const id = player.playerid;
			_status.qunyou_handcard_limit_queue ??= {};
			const q = _status.qunyou_handcard_limit_queue[id];
			if (q) {
				q.newLimit = newLimit;
			} else {
				_status.qunyou_handcard_limit_queue[id] = { player, oldLimit, newLimit };
			}
			if (_status.qunyou_handcard_limit_flush) {
				return;
			}
			_status.qunyou_handcard_limit_flush = true;
			const parent = get.event();
			game
				.createEvent("qunyou_handcardLimitFlush", false, parent)
				.setContent(async () => {
					_status.qunyou_handcard_limit_flush = false;
					const queue = _status.qunyou_handcard_limit_queue || {};
					_status.qunyou_handcard_limit_queue = {};
					for (const key of Object.keys(queue)) {
						const item = queue[key];
						if (!item?.player?.isIn()) {
							continue;
						}
						await lib.skill.qunyou_handcard_delta.flushLimitChange(
							item.player,
							item.oldLimit,
							item.newLimit,
						);
					}
				});
		},
		async flushLimitChange(player, oldLimit, newLimit) {
			if (player.hasSkill("qunyou_cairuo")) {
				player.markSkill("qunyou_cairuo");
			}
			await lib.skill.qunyou_handcard_delta.notifyLimitChange(player, oldLimit, newLimit);
		},
		async notifyLimitChange(player, oldLimit, newLimit) {
			if (player.hasSkill("qunyou_fufeng")) {
				await lib.skill.qunyou_fufeng.onLimitChange(player, oldLimit, newLimit);
			}
			if (player.hasSkill("qunyou_hunsui") && newLimit === 0) {
				await lib.skill.qunyou_hunsui.missionSuccess(player);
			}
		},
		async applyDelta(player, delta, log) {
			const skill = lib.skill.qunyou_handcard_delta;
			skill.clampOffset(player);
			const oldLimit = skill.computeLimit(player);
			const baseLimit = skill.getBaseLimit(player);
			const minOffset = -baseLimit;
			let oldOffset = player.storage.qunyou_handcard_delta || 0;
			oldOffset = Math.max(minOffset, oldOffset);
			let newOffset = oldOffset + delta;
			if (delta < 0) {
				newOffset = Math.max(minOffset, newOffset);
			}
			const newLimit = Math.max(0, baseLimit + newOffset);
			if (newOffset === 0) {
				delete player.storage.qunyou_handcard_delta;
				if (player.hasSkill("qunyou_handcard_delta")) {
					player.removeSkill("qunyou_handcard_delta");
				}
			} else {
				player.storage.qunyou_handcard_delta = newOffset;
				if (!player.hasSkill("qunyou_handcard_delta")) {
					player.addSkill("qunyou_handcard_delta");
				}
			}
			if (log?.skill === "qunyou_cairuo" && log.reason) {
				lib.skill.qunyou_cairuo.logChange(player, log.reason, oldLimit, newLimit);
			} else if (log?.reason) {
				const tag = log.skill ? `〖${get.translation(log.skill)}〗` : "";
				game.log(player, tag ? tag + "：" + log.reason : log.reason);
			}
			if (player.hasSkill("qunyou_cairuo")) {
				player.markSkill("qunyou_cairuo");
			}
			// 写入变化前上限，再让 getHandcardLimit 走 maxHandcardFinal 统一检测
			player.storage.qunyou_handcard_last = oldLimit;
			player.getHandcardLimit();
			return { oldLimit, newLimit: player.storage.qunyou_handcard_last };
		},
	},
// === 撼国 ===
	qunyou_hanguo: {
		audio: 2,
		locked: true,
		forced: true,
		group: ["qunyou_hanguo_show", "qunyou_hanguo_reuse"],
	},
	qunyou_hanguo_reuse: {
		charlotte: true,
		trigger: { player: "useCardAfter" },
		prompt2: "撼国：你可再次使用此牌",
		popup: false,
		priority: 1,
		filter(event, player) {
			const card = event.qunyou_taowei_reuseCard;
			if (!card || !event.qunyou_taowei_participated) return false;
			const type = get.type(card);
			if (type !== "basic" && type !== "trick") return false;
			return player.hasUseTarget(card);
		},
		check: () => 1,
		async content(event, trigger, player) {
			await player
				.chooseUseTarget(trigger.qunyou_taowei_reuseCard, lib.qunyou_taowei_useCards(player, trigger), true, false)
				.set("prompt", `撼国：你可再次使用${get.translation(trigger.card)}`)
				.forResult();
		},
	},
	qunyou_hanguo_show: {
		charlotte: true,
		trigger: {
			player: ["enterGame", "gainAfter", "loseAfter", "hideShownCardsAfter"],
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		forced: true,
		popup: false,
		filter(event, player) {
			return player.countCards("h") > player.getShownCards().length;
		},
		async content(event, trigger, player) {
			const cards = player.getCards("h").filter(card => !player.getShownCards().includes(card));
			if (cards.length) {
				await player.addShownCards({
					cards,
					gaintag: [lib.qunyou_hanguo_visibleTag()],
				});
			}
		},
	},
// === 豪贤 ===
	qunyou_haoxian: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "metal",
		mark: true,
		marktext: "贤",
		intro: {
			content(storage, player) {
				return player.awakenedSkills.includes("qunyou_haoxian") ? "限定技已发动" : "限定技未发动";
			},
		},
		trigger: {
			player: "gainAfter",
			global: "loseAsyncAfter",
		},
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		filter(event, player) {
			const count = qunyou_gainCount(event, player);
			return count > 0 && !player.awakenedSkills.includes("qunyou_haoxian") && player.countCards("he") >= count && qunyou_haoxianCanGain(player, count) && !(player.storage.qunyou_haoxian_record || []).includes(count);
		},
		async content(event, trigger, player) {
			const count = lib.qunyou_gainCount(trigger, player);
			const result = await player
				.chooseBool(get.prompt2("qunyou_haoxian"))
				.set("choice", player.countCards("h") >= count)
				.forResult();
			if (!result?.bool) {
				return;
			}
			player.storage.qunyou_haoxian_record ??= [];
			player.storage.qunyou_haoxian_record.push(count);
			player.addTempSkill("qunyou_haoxian_record", "phaseAfter");
			player.logSkill("qunyou_haoxian");
			player.awakenSkill("qunyou_haoxian");
			const discard = await player.chooseToDiscard("he", true, count).set("prompt", `豪贤：请弃置${count}张牌`).forResult();
			const number = discard?.cards?.length || 0;
			if (!number) {
				return;
			}
			const { lostTargets } = await lib.qunyou_haoxianGainSequential(player, number, number);
			const targets = lostTargets.filter(target => target?.isIn?.());
			if (!targets.length) {
				return;
			}
			const choose = await player
				.chooseTarget([1, targets.length], "豪贤：对任意名因此失去牌的角色各造成1点伤害", (card, player, target) => {
					return _status.event.targets.includes(target);
				})
				.set("targets", targets)
				.set("ai", target => get.damageEffect(target, player, player))
				.forResult();
			if (!choose?.bool || !choose.targets?.length) {
				return;
			}
			for (const target of choose.targets) {
				if (target.isIn()) {
					await target.damage(player);
				}
			}
		},
		subSkill: {
			record: {
				onremove(player) {
					player.storage.qunyou_haoxian_record = [];
				},
			},
		},
	},
	// === 喝断 ===
	// ①当你需要使用【杀】时，你可以与一名角色拼点，若你赢，视为使用之。
	// ②当一张伤害牌被抵消后，你可以使用一张【杀】（正常距离与次数限制）。
	// ③当你的【杀】造成伤害后，若当前回合角色为你或受伤角色，你可以结束当前阶段。
	qunyou_hedan: {
		audio: 2,
		group: ["qunyou_hedan_sha", "qunyou_hedan_responded", "qunyou_hedan_phase"],
		subSkill: {
			// ① 当你需要使用【杀】时：可与一名其他角色拼点，若你赢，视为使用一张【杀】。
			// ⚠️ 标准形态照原生「闲婉 xianwan」（yingbian/skill.js:1629）与「起乱 jsrgqiluan」
			//    （jsrg/skill.js:7）：`enable:"chooseToUse"` + `viewAs` 印牌 + `filterCard:()=>false`
			//    + `selectCard:-1`，技能的附带动作（这里是拼点）放 **`precontent`**。
			//    这样【杀】由**引擎**按正常流程使用 —— 次数(usable:1)/距离/目标合法性全部自动校验，
			//    按钮也只在 `event.filterCard(viewAs)` 通过时才出现（不用自己判）。
			//    ⚠️ 早先没写 `viewAs`、改由 content 里 `chooseUseTarget` 自己印牌，既绕过了校验
			//       （还误传第三个参数 false 把次数限制关掉），交互也和"视为使用"不一致。
			sha: {
				audio: "qunyou_hedan",
				enable: "chooseToUse",
				filter(event, player) {
					if (player.storage.qunyou_hedan_using) {
						return false; // 防自递归（viewAs 结算期间不再提供）
					}
					// 需要有可拼点的对手
					if (!game.hasPlayer((target) => target !== player && target.isIn() && player.canCompare(target))) {
						return false;
					}
					// 手里的手牌要够拼（拼点会耗一张）
					if (!player.countCards("h")) {
						return false;
					}
					// 当前时机确实需要【杀】吗？由引擎的 filterCard 判定（含次数/距离/目标）
					return typeof event.filterCard === "function" && event.filterCard({ name: "sha", isCard: true }, player, event);
				},
				viewAs: { name: "sha", isCard: true },
				filterCard: () => false,
				selectCard: -1,
				selectTarget: 1,
				prompt: "与一名其他角色拼点，若你赢，视为使用一张【杀】",
				log: false,
				// 拼点在 precontent 里做；失败则把 event.result.bool 置 false 取消这次"使用"
				async precontent(event, trigger, player) {
					player.storage.qunyou_hedan_using = true; // 防自递归：本次"视为使用"结算期间不再提供按钮
					try {
						const targetResult = await player
							.chooseTarget(get.prompt("qunyou_hedan"), "与一名其他角色拼点，若你赢，视为使用一张【杀】", (card, p, target) => {
								return target !== p && target.isIn() && p.canCompare(target);
							})
							.set("ai", (target) => {
								const p = get.player();
								const nums = p.getCards("h").map((c) => get.number(c, p));
								const maxNum = nums.length ? Math.max(...nums) : 0;
								// 手中最大点数越高越值得拼；目标手牌越少越值得拼
								return (maxNum >= 10 ? 2 : maxNum >= 8 ? 1 : 0) - get.attitude(p, target) / Math.max(1, target.countCards("h"));
							})
							.forResult();
						if (!targetResult?.bool || !targetResult.targets?.length) {
							event.result.bool = false; // 未选拼点对象 → 取消使用
							return;
						}
						const target = targetResult.targets[0];
						player.logSkill("qunyou_hedan", target);
						const compare = await player.chooseToCompare(target).forResult();
						if (!compare?.bool) {
							event.result.bool = false; // 拼点没赢 → 取消使用
							return;
						}
						game.log(player, "拼点成功，视为使用一张【杀】");
					} finally {
						delete player.storage.qunyou_hedan_using;
					}
				},
				ai: {
					respondSha: true,
					order: 8,
					result: { player: 1 },
					skillTagFilter(player) {
						return player.countCards("h") > 0 && game.hasPlayer((target) => target !== player && target.isIn() && player.canCompare(target));
					},
				},
			},
			// ② 一张伤害牌被【闪】抵消或被【无懈可击】抵消后：可使用一张【杀】（正常限制）
			// ⚠️ 用 global 槽（不是 player）：任意角色的伤害牌被抵消都触发，不限自己。
			// ⚠️ 不要在 content 里自己造"是否使用一张【杀】"的询问——那等于绕过①。
			//    ② 的语义是"此时你**需要**使用一张【杀】"，应当**制造一个使用时机**，
			//    让①（enable:"chooseToUse"）的按钮在里面自然出现，由它负责拼点+印杀。
			//    即：抵消后开一个**空的 chooseToUse**（不由②自己指定 filterCard），
			//    ① 的 filter 会在其中判定"当前能否用杀"并给出按钮。
			responded: {
				audio: "qunyou_hedan",
				trigger: { global: ["shaMiss", "eventNeutralized"] },
				direct: true,
				clearTime: true,
				filter(event, player) {
					// shaMiss：某张【杀】被【闪】抵消；eventNeutralized：某张牌被【无懈可击】抵消
					// （两个事件里 event.player = 使用者、event.target = 被杀的目标）
					const card = event.card || event._neutralize_event?.card;
					if (!card || !get.tag(card, "damage")) {
						return false;
					}
					if (!player.isIn()) {
						return false;
					}
					// 需要能拼点（①承接时会耗一张手牌去拼）且手里有牌
					return player.countCards("h") > 0 && game.hasPlayer((target) => target !== player && target.isIn() && player.canCompare(target));
				},
				async content(event, trigger, player) {
					// 抵消后 = 一个"你需要使用【杀】"的时机：开一次 chooseToUse，
					// 让①（enable:"chooseToUse"）的「喝断」按钮在其中自然出现，由它拼点+印杀。
					const next = player.chooseToUse();
					next.set("prompt", "喝断：你可以使用一张【杀】");
					await next.forResult();
				},
			},
			// ③ 你的【杀】造成伤害后：若当前回合角色为你或受伤角色，可结束当前阶段
			// ⚠️ 只结束**当前那一个阶段**，不能让回合提前结束：
			//    出牌阶段 → 给 phaseUse 事件置 skipped（chooseToUse 循环在 content.js:4478 判 `!event.skipped`
			//      后退出，之后 phaseUseEnd/phaseUseAfter 照常派发、外层 phase 继续进入弃牌阶段）。
			//      原生同款：onlyOL.js:3044、collab.js:4496（oldingbao）、diy.js:5748。
			//    其他阶段 → 对**该阶段自己的事件** finish()，外层 phase 的 num++ 循环照常走下一阶段。
			// ⚠️⚠️ 曾经的 bug：用 `event.getParent("phase")` 拿到的是**外层整个回合的 phase 事件**，
			//    对它 `skipped = true; finish();` 会把出牌阶段之后的弃牌阶段、结束阶段全部吞掉
			//    （gameEvent.js:159-161：content 执行中被 finish 的事件，其后续子事件直接 resolve），
			//    表现为「喝断一发动，回合就被强制中断」。
			// ⚠️⚠️ 另一坑：**不能用 `get.event()` 去判"在不在阶段里"**。
			//    `get.event()` = `_status.event` = 当前正在结算的事件，filter 里它未必是那个伤害事件，
			//    而阶段事件是**几乎所有事件**的祖先 → 判定恒为真 → 技能到处乱触发。
			//    必须用触发参数 `event`（伤害事件）自己的祖先链（lib.sansheHedanPhaseEvent）。
			phase: {
				audio: "qunyou_hedan",
				direct: true,
				trigger: { source: "damage" },
				filter(event, player) {
					if (!event.card || get.name(event.card) !== "sha") {
						return false;
					}
					const current = _status.currentPhase;
					if (!current || (current !== player && current !== event.player)) {
						return false;
					}
					// 必须真的处在某个阶段里（事件链上挂着阶段事件），且该阶段还没结束
					return !!lib.sansheHedanPhaseEvent(event);
				},
				async content(event, trigger, player) {
					const choice = await player
						.chooseBool(get.prompt("qunyou_hedan"), "结束当前阶段？")
						.set("ai", () => false)
						.forResult();
					if (!choice?.bool) {
						return;
					}
					player.logSkill("qunyou_hedan");
					const phaseEvt = lib.sansheHedanPhaseEvent(event);
					if (!phaseEvt) {
						return;
					}
					game.log(_status.currentPhase || player, "结束了", get.translation(phaseEvt.name));
					player.line(_status.currentPhase || player, "thunder");
					if (phaseEvt.name === "phaseUse") {
						// 出牌阶段：置 skipped 即可 —— chooseToUse 循环在 content.js:4478 判 `!event.skipped` 后退出，
						// 随后 phaseUseEnd / phaseUseAfter 正常派发，外层 phase 继续进入弃牌阶段。
						// 原生同款：onlyOL.js:3044、collab.js:4496（oldingbao）、diy.js:5748。
						phaseEvt.skipped = true;
					} else {
						// 其他阶段（摸牌/弃牌…）：该阶段 content 不检查 skipped，直接结束这个阶段事件；
						// 外层 phase 的循环会照常 num++ 进入下一阶段，不会吞掉后续阶段。
						phaseEvt.finish();
					}
				},
			},
		},
	},
	// === 合众 ===
	qunyou_hezhong: {
		audio: 2,
		locked: true,
		forced: true,
		// 与原生应变规则技能同拍：yingbian 时机（使用确认后、目标结算前），战论同款
		trigger: { player: "yingbian" },
		filter(event, player) {
			// 单目标伤害牌（判定同官方冲击 sm_chongji：get.is.damageCard 排除闪电等延时伤害牌）
			if (!(event.targets?.length == 1 && get.is.damageCard(event.card))) {
				return false;
			}
			if (!lib.yingbian.condition.complex.has("zhuzhan")) return false;
			// 牌自带原版助战/force 应变时不再让位：合众的助战窗口照常开启，与原生助战（若有）一起结算
			// 带有助战/force 以外其他应变条件的牌仍由原生系统结算
			return get.yingbianConditions(event.card).every(condition => condition == "zhuzhan" || condition == "force");
		},
		async content(event, trigger, player) {
			// 复用原生助战窗口工厂（战论同款）：按座次询问、首个助战者生效、弃同类型手牌
			trigger.yingbianZhuzhanAI = (asked, card, source, targets) => cardx => {
				// 队友愿意为拥有者的额外结算助战（选低价值牌）；敌对/中立不助战
				if (get.attitude(asked, source) <= 0) return 0;
				return 5 - get.value(cardx);
			};
			const next = lib.yingbian.condition.complex.get("zhuzhan")(trigger);
			// 自定义 AI 只作用于合众自己的助战窗口，不影响原生助战窗口
			delete trigger.yingbianZhuzhanAI;
			await next;
			if (!next.result?.bool) return;
			// 首个助战者生效：此牌额外结算一次 + 沽名上升一格
			trigger.effectCount++;
			game.log(trigger.card, "额外结算一次");
			lib.qunyou_gumingMove(player, 1);
		},
	},
// === 懷綏 ===
	qunyou_huaisui: {
		audio: 2,
		enable: "phaseUse",
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return  (storage ? "阴：将一张黑牌当【兵粮寸断】使用" : "阳：将一张红牌当【远交近攻】使用") + "，并令手牌数小于你的目标摸一张牌。";
			},
		},
		filter(event, player) {
			const bool = player.storage.qunyou_huaisui;
			const name = bool ? "bingliang" : "yuanjiao";
			const color = bool ? "black" : "red";
			if (!player.countCards("hes", (card) => get.color(card, player) == color)) {
				return false;
			}
			const vcard = get.autoViewAs({ name, isCard: true }, "unsure");
			return player.hasUseTarget(vcard);
		},
		filterCard(card, player) {
			const bool = player.storage.qunyou_huaisui;
			return get.color(card, player) == (bool ? "black" : "red");
		},
		position: "hes",
		viewAs(cards, player) {
			const bool = player.storage.qunyou_huaisui;
			return { name: bool ? "bingliang" : "yuanjiao", isCard: true };
		},
		onuse(event, player) {
			player.changeZhuanhuanji("qunyou_huaisui");
		},
		prompt(event, player) {
			const bool = player.storage.qunyou_huaisui;
			return bool
				? "懷綏：将一张黑牌当【兵粮寸断】使用，并令手牌数小于你的目标摸一张牌"
				: "懷綏：将一张红牌当【远交近攻】使用，并令手牌数小于你的目标摸一张牌";
		},
		check(card) {
			return 8 - get.value(card);
		},
		ai: {
			order: 6,
			result: { player: 1 },
		},
		group: ["qunyou_huaisui_draw"],
		subSkill: {
			draw: {
				audio: "qunyou_huaisui",
				name: "懷綏",
				forced: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					if (event.skill != "qunyou_huaisui" || !event.targets || !event.targets.length) {
						return false;
					}
					return event.targets.some((target) => target.isIn() && target.countCards("h") < player.countCards("h"));
				},
				async content(event, trigger, player) {
					const targets = trigger.targets.filter((target) => target.isIn() && target.countCards("h") < player.countCards("h"));
					for (const target of targets) {
						await target.draw();
					}
				},
			},
		},
	},
// === 化盟 ===
	qunyou_huameng: {
		audio: 2,
		trigger: { source: "damageBegin4" },
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		mark: true,
		marktext: "盟",
		intro: {
			content(storage, player) {
				const list = player.storage.qunyou_huameng_skills || [];
				return list.length ? `当前因【化盟】获得技能：${list.map((skill) => get.translation(skill)).join("、")}` : "当前未因【化盟】获得技能";
			},
		},
		filter(event, player) {
			const usedTargets = player.storage.qunyou_huameng_usedTargets || [];
			return event.player && event.num > 0 && !usedTargets.includes(event.player.playerid);
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const boolResult = await player.chooseBool(get.prompt("qunyou_huameng"), `防止对${get.translation(target)}造成的伤害并与其议事`).set("ai", () => {
				// 收人头优先:此伤害足以令目标进入濒死时不防,其余情况能回血/可偷技能才发动
				if (trigger.num >= target.hp) return 0;
				if (player.hp < player.maxHp) return 1;
				const list = lib.qunyou_huameng_skillList(target, player);
				if (list.length) return 1;
				return 0;
			}).forResult();
			if (!boolResult?.bool || !target?.isIn?.()) {
				return;
			}
			if (!Array.isArray(player.storage.qunyou_huameng_usedTargets)) {
				player.storage.qunyou_huameng_usedTargets = [];
			}
			if (!player.storage.qunyou_huameng_usedTargets.includes(target.playerid)) {
				player.storage.qunyou_huameng_usedTargets.push(target.playerid);
			}
			player.addTempSkill("qunyou_huameng_round", "roundStart");
			trigger.cancel();
			player.logSkill("qunyou_huameng", target);
			const debate = await player.chooseToDebate([player, target]).set("prompt", get.prompt("qunyou_huameng")).set("prompt2", `与${get.translation(target)}议事`).set("ai", (card) => get.color(card) === "red" ? 1 : 0).forResult();
			const opinion = debate?.opinion;
			if (opinion === "red") {
				await player.recover();
				const thirdTargets = game.filterPlayer((current) => current !== player && current !== target && (player.canUse({ name: "sha", isCard: true }, current, false) || target.canUse({ name: "sha", isCard: true }, current, false)));
				if (thirdTargets.length) {
					const targetResult = await player
						.chooseTarget("化盟：先选择一名第三人，再由你与其依次对该角色使用【杀】", true, (card, player, current) => {
							return get.event().thirdTargets.includes(current);
						})
						.set("thirdTargets", thirdTargets)
						.set("ai", (current) => get.damageEffect(current, player, player))
						.forResult();
					const third = targetResult?.targets?.[0];
					if (third?.isIn?.()) {
						for (const source of [player, target]) {
							if (!source.isIn() || !third.isIn() || !source.countCards("h", { name: "sha" }) || !source.canUse({ name: "sha", isCard: true }, third, false)) {
								continue;
							}
							await source
								.chooseToUse({
									prompt: `化盟：对${get.translation(third)}使用一张【杀】`,
									position: "h",
									filterCard(card, player) {
										return get.name(card, player) === "sha";
									},
									filterTarget(card, player, current) {
										return current === get.event().qunyou_huameng_third;
									},
									selectTarget: 1,
									forced: true,
								})
								.set("qunyou_huameng_third", third)
								.set("addCount", false)
								.forResult();
						}
					}
				}
			} else if (opinion === "black" && target.isIn()) {
				const list = lib.qunyou_huameng_skillList(target, player);
				if (list.length) {
					const result = await player.chooseControl(list).set("prompt", `化盟：获得${get.translation(target)}武将牌上的一个技能，直到你下次受到其他角色造成的伤害`).set("choiceList", list.map((skill) => get.translation(skill))).set("ai", () => list[0]).forResult();
					const skill = result?.control;
					if (skill) {
						const storage = player.storage.qunyou_huameng_skills || [];
						if (!storage.includes(skill)) {
							storage.push(skill);
						}
						player.storage.qunyou_huameng_skills = storage;
						player.addAdditionalSkill("qunyou_huameng", storage.slice());
						player.addTempSkill("qunyou_huameng_clear", { player: "damageAfter" });
						player.markSkill("qunyou_huameng");
					}
				}
			}
		},
		subSkill: {
			clear: {
				charlotte: true,
				trigger: { player: "damageAfter" },
				forced: true,
				popup: false,
				filter(event) {
					return !!event.source && event.source !== event.player;
				},
				onremove(player) {
					if (!(player.storage.qunyou_huameng_skills || []).length) {
						return;
					}
					qunyou_huameng_clear(player);
				},
				sub: true,
			},
			round: {
				charlotte: true,
				onremove(player) {
					delete player.storage.qunyou_huameng_usedTargets;
				},
				sub: true,
			},
		},
	},
// === 晦默 ===
	qunyou_huimo: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			// 所选角色须为其他角色且势力互不相同
			return target != player && !ui.selected.targets.some((current) => current.group == target.group);
		},
		// 任意名不同势力的角色：至少两名（单一角色无“不同势力”可言）
		selectTarget: [2, Infinity],
		complexTarget: true,
		filter(event, player) {
			const groups = new Set(game.filterPlayer((current) => current != player).map((current) => current.group));
			return groups.size >= 2;
		},
		ai: {
			order: 6,
			result: {
				player: 1,
				// 目标自己会择优选取，但被卷入“弃至最少”终归有风险：友方轻微偏好，敌方劝退
				target(player, target) {
					return get.attitude(player, target) > 0 ? 0.5 : -0.5;
				},
			},
		},
		async content(event, trigger, player) {
			// 同一出牌阶段只结算一次：不依赖 usable/filterEnable（其 _skillChoice 缓存可能跨 chooseToUse 复用）
			const pue = event.getParent("phaseUse");
			if (pue) {
				if (pue._huimo_used) {
					event.finish();
					return;
				}
				pue._huimo_used = true;
			}
			const ctu = event.getParent("chooseToUse");
			if (ctu) {
				// 强制下一次 game.check 重新过滤技能按钮，让“晦默”按钮在发动后消失
				delete ctu._skillChoice;
			}
			const choosers = [player, ...event.targets];
			const map = await game.chooseAnyOL(choosers, lib.skill.qunyou_huimo.chooseItem, [choosers]).forResult();
			const comparePlayers = choosers.filter((cur) => map.get(cur)?.control == "共同拼点" && cur.countCards("h") > 0);
			const drawPlayers = choosers.filter((cur) => map.get(cur)?.control == "摸一张牌");
			// 1. 选“摸一张牌”者各摸一张
			for (const cur of drawPlayers) {
				if (cur.isIn()) await cur.draw();
			}
			// 2. 选共同拼点的角色一起拼点（全程只进行这一次；平局无赢家）
			let winner = null;
			let compareEvt = null;
			if (comparePlayers.length >= 2) {
				compareEvt = comparePlayers[0].chooseToCompare(comparePlayers.slice(1)).setContent("chooseToCompareMeanwhile");
				const result = await compareEvt.forResult();
				winner = result?.winner || null;
			} else if (comparePlayers.length == 1) {
				// 只有一人选择共同拼点：直接成为赢家，无需拼点
				winner = comparePlayers[0];
			}
			// 3. 有赢者，其获得所有拼点牌（没有赢家直接跳过）
			if (winner?.isIn() && compareEvt?.lose_list) {
				const cards = compareEvt.lose_list.map((list) => list[1]).flat().filterInD("od");
				if (cards.length) await winner.gain(cards, "gain2");
			}
			// 4. 其他角色（除赢家）将手牌数弃至与最少者相同
			const alive = choosers.filter((cur) => cur.isIn());
			if (!alive.length) return;
			const min = Math.min(...alive.map((cur) => cur.countCards("h")));
			for (const cur of alive) {
				if (cur == winner) continue;
				const num = cur.countCards("h") - min;
				if (num > 0) await cur.chooseToDiscard(num, "h", true);
			}
		},
		chooseItem(current, choosers) {
			// 没有手牌可拼，只能选“摸一张牌”：自动选定，跳过选择环节
			if (!current.countCards("h")) {
				return { forResult: async () => ({ control: "摸一张牌" }) };
			}
			// 博弈：手牌比全场最少者多 2 张以上时，拼点输了也只是弃到最少（与选摸牌相当），
			// 赢了还能拿拼点牌；只多 1 张或已是最少时选摸牌更稳。
			const alive = (choosers || []).filter((cur) => cur?.isIn());
			const min = alive.length ? Math.min(...alive.map((cur) => Math.max(1, cur.countCards("h")))) : current.countCards("h");
			const control = current.countCards("h") - min >= 2 ? "共同拼点" : "摸一张牌";
			return current
				.chooseControl(["共同拼点", "摸一张牌"])
				.set("prompt", "晦默：请选择一项")
				.set("ai", () => control);
		},
	},
// === 晦倾 ===
qunyou_huiqing: {
	enable: ["chooseToUse", "chooseToRespond"],
	filter(event, player) {
		const X = _status.discarded.length;
		if (!X || X <= 0) return false;
		if (!player.countCards("hes")) return false;
		const lastCount = player.storage.qunyou_huiqing_record;
		const max = lastCount != null ? Math.min(X, lastCount - 1) : X;
		if (max < 1) return false;
		for (const name of ["sha", "shan", "tao", "jiu"]) {
			if (event.filterCard(get.autoViewAs({ name }, "unsure"), player, event)) return true;
		}
		return false;
	},
	hiddenCard(player, name) {
		if (!["sha", "shan", "tao", "jiu"].includes(name)) return false;
		const X = _status.discarded.length;
		if (!X || X <= 0) return false;
		const lastCount = player.storage.qunyou_huiqing_record;
		const max = lastCount != null ? Math.min(X, lastCount - 1) : X;
		if (max < 1) return false;
		return player.countCards("hes") > 0;
	},
	chooseButton: {
		dialog(event, player) {
			const list = [];
			for (const name of ["sha", "shan", "tao", "jiu"]) {
				if (event.filterCard(get.autoViewAs({ name }, "unsure"), player, event)) {
					list.push(["基本", "", name]);
				}
			}
			return ui.create.dialog("晦倾", [list, "vcard"], "hidden");
		},
		filter(button, player) {
			const evt = _status.event.getParent();
			return evt.filterCard({ name: button.link[2], isCard: true }, player, evt);
		},
		check(button) {
			const card = { name: button.link[2] };
			const player = _status.event.player;
			if (_status.event.getParent().type != "phase") return 1;
			if (card.name == "jiu") return 0;
			if (card.name == "sha" && player.hasSkill("jiu")) return 0;
			return player.getUseValue(card, null, true);
		},
		backup(links, player) {
			const name = links[0][2];
			return {
				filterCard: true,
				selectCard() {
					const p = _status.event.player;
					const X = _status.discarded.length;
					const lastCount = p.storage.qunyou_huiqing_last;
					const max = lastCount != null ? Math.min(X, lastCount - 1) : X;
					return [1, Math.max(1, max)];
				},
				position: "hes",
				popname: true,
				viewAs: { name, isCard: true },
				check(card) {
					return 6 - get.value(card);
				},
				precontent(event, trigger, player) {
					const count = event.result.cards.length;
					player.storage.qunyou_huiqing_record = count;
					player.addTempSkill("qunyou_huiqing_record", { player: "phaseBeginStart" });
				},
			};
		},
		prompt(links, player) {
			return `将若干张牌当${get.translation(links[0][2])}使用或打出`;
		},
	},
	ai: {
		// 印牌技出牌阶段排序依赖 ai.order(get.order),缺失时 AI 出牌阶段不会主动选择此技
		order: 5,
		result: { player: 1 },
		respondSha: true,
		respondShan: true,
		save: true,
		skillTagFilter(player, tag) {
			const X = _status.discarded.length;
			if (!X || X <= 0) return false;
			const lastCount = player.storage.qunyou_huiqing_record;
			const max = lastCount != null ? Math.min(X, lastCount - 1) : X;
			if (max < 1) return false;
			return player.countCards("hes") > 0;
		},
	},
	subSkill: {
		record: { charlotte: true, onremove: true },
	},
},
// === 浑随 ===
	qunyou_hunsui: {
		audio: 2,
		dutySkill: true,
		derivation: "qunyou_fufeng",
		initDiscards(player) {
			if (!Array.isArray(player.storage.qunyou_hunsui_discards)) {
				player.storage.qunyou_hunsui_discards = [];
			}
		},
		turnDiscards(player) {
			const list = [];
			const seen = new Set();
			const push = (card) => {
				if (get.position(card, true) != "d") {
					return;
				}
				for (const id of [card.cardid, card._cardid, card]) {
					if (id != null && id !== false && id !== -1 && !seen.has(id)) {
						seen.add(id);
						list.push(card);
						return;
					}
				}
			};
			for (const card of player.storage.qunyou_hunsui_discards || []) {
				push(card);
			}
			return list;
		},
		turnNames(player) {
			const names = [];
			for (const card of lib.skill.qunyou_hunsui.turnDiscards(player)) {
				const name = get.name(card);
				if (!names.includes(name)) {
					names.push(name);
				}
			}
			return names;
		},
		usableDiscards(player) {
			return lib.skill.qunyou_hunsui.turnDiscards(player).filter((card) => player.hasUseTarget(card, true, false));
		},
		async missionSuccess(player) {
			if (!player.hasSkill("qunyou_hunsui")) {
				return;
			}
			player.awakenSkill("qunyou_hunsui");
			game.log(player, "成功完成使命");
			await game.delayx();
			player.removeSkill("qunyou_hunsui");
			await player.addSkills("qunyou_fufeng");
		},
		init(player) {
			lib.skill.qunyou_hunsui.initDiscards(player);
		},
		group: ["qunyou_hunsui_record", "qunyou_hunsui_reset", "qunyou_hunsui_end"],
		mod: {
			targetEnabled(card, player, target) {
				if (!target.hasSkill("qunyou_hunsui")) {
					return;
				}
				if (lib.skill.qunyou_hunsui.turnNames(target).includes(get.name(card, player))) {
					return false;
				}
			},
			targetEnabled2(card, player, target) {
				if (!target.hasSkill("qunyou_hunsui")) {
					return;
				}
				if (lib.skill.qunyou_hunsui.turnNames(target).includes(get.name(card, player))) {
					return false;
				}
			},
		},
		subSkill: {
			record: {
				trigger: { global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"] },
				forced: true,
				popup: false,
				filter(event) {
					if (!_status.currentPhase) {
						return false;
					}
					if (event.name == "cardsDiscard") {
						return event.getParent().name == "orderingDiscard" && event.cards.filterInD("d").length > 0;
					}
					return event.position == ui.discardPile && event.cards?.filterInD("d").length > 0;
				},
				content(event, trigger, player) {
					lib.skill.qunyou_hunsui.initDiscards(player);
					const cards = trigger.cards.filterInD("d");
					player.storage.qunyou_hunsui_discards.addArray(cards);
				},
			},
			reset: {
	trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					if (event.triggername == "phaseBegin") {
						player.storage.qunyou_hunsui_discards = [];
					}
				},
			},
			end: {
				audio: "qunyou_hunsui",
				trigger: { global: "phaseJieshuBegin" },
				forced: true,
				popup: false,
				filter(event, player) {
					if (!player.hasSkill("qunyou_hunsui")) {
						return false;
					}
					if (player.getHandcardLimit() === 0) {
						return true;
					}
					return lib.skill.qunyou_hunsui.usableDiscards(player).length > 0;
				},
				async content(event, trigger, player) {
					const skill = lib.skill.qunyou_hunsui;
					if (player.getHandcardLimit() === 0) {
						await skill.missionSuccess(player);
						return;
					}
					const cards = skill.usableDiscards(player);
					if (!cards.length) {
						return;
					}
					const result = await player
						.chooseCardButton("浑随：选择一张本回合弃牌堆的牌并使用", cards, true)
						.set("ai", (button) => {
							const card = button.link;
							if (get.position(card, true) != "d") {
								return 0;
							}
							if (player.hasUseTarget(card, true, false)) {
								return player.getUseValue(card) + 2;
							}
							return 0;
						})
						.forResult();
					if (!result?.bool || !result.links?.length) {
						return;
					}
					const card = result.links[0];
					if (get.position(card, true) != "d" || !player.hasUseTarget(card, true, false)) {
						return;
					}
					player.logSkill("qunyou_hunsui");
					const useResult = await player.chooseUseTarget(card, true, false).forResult();
					if (!useResult?.bool) {
						return;
					}
					await lib.skill.qunyou_handcard_delta.applyDelta(player, -1, {
						skill: "qunyou_hunsui",
						reason: "使用弃牌堆的牌，手牌上限-1",
					});
				},
			},
		},
	},
// === 惑溺 ===
	qunyou_huoni: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filterTarget(card, player, target) {
			// 可选自己；"此阶段未以此法选择过"按描述记录（限一次下暂不构成约束）
			return !(player.getStorage("qunyou_huoni_used") || []).includes(target.playerid);
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			// 翻面
			player.turnOver();
			// 将手牌数调整至3
			await lib.qunyou_adjustHandTo(player, 3);
			// 记录目标
			(player.storage.qunyou_huoni_used ??= []).push(target.playerid);
			// 其获得你的一张手牌：自己选可见手牌；他人选为顺手牵羊式暗选（你的手牌对其他角色不可见）
			let card;
			if (target == player) {
				const res = await player.chooseCard("h", true).set("prompt", "惑溺：获得你的一张手牌").forResult();
				card = res?.cards?.[0];
			} else {
				const res = await target.gainPlayerCard(player, "h", true).set("prompt", "惑溺：获得" + get.translation(player) + "的一张手牌").forResult();
				card = res?.cards?.[0] || res?.links?.[0];
			}
			if (!card) return;
			if (get.color(card) == "red") {
				// 你观看其手牌并使用其中一张（谏诤式：仅当前可使用的牌可选，无可使用则可不使用）
				const forced = target.hasCard((i) => player.hasUseTarget(i), "h");
				const res2 = await player
					.choosePlayerCard(target, "h", "visible", forced, "惑溺：观看其手牌，使用其中一张")
					.set("filterButton", (button) => get.event().player.hasUseTarget(button.link))
					.set("ai", (button) => get.event().player.getUseValue(button.link))
					.forResult();
				const useCard = res2?.links?.[0];
				if (useCard) {
					await player.chooseUseTarget(useCard, true);
				}
			} else {
				// 其视为使用一张【决斗】（目标自选，不计入出牌次数）
				await target.chooseUseTarget({ name: "juedou", isCard: true }, true, false);
			}
		},
		group: ["qunyou_huoni_clear"],
		subSkill: {
			clear: {
				name: "惑溺",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "phaseUseAfter" },
				content(event, trigger, player) {
					delete player.storage.qunyou_huoni_used;
				},
			},
		},
		ai: {
			order: 4,
			result: {
				target(player, target) {
					// 自己为目标收益稳定；他人获得你的牌有利，但可能被你使用其手牌
					if (target == player) return 2;
					return -1 + Math.min(target.countCards("h"), 2) * 0.5;
				},
			},
		},
	},
// === 激昂 ===
	qunyou_jiang: {
		audio: 2,
		sunbenSkill: true,
		getUsable(player, event) {
			// 不能直接用裸的 event 形参：hiddenCard / ai.skillTagFilter 这类预检调用不带事件，
			// 形参是 undefined，此时必须回退到 _status.event。
			const evt = event ?? _status.event;
			const phase = evt?.getParent("phase");
			if (!phase || phase.name !== "phase") return [];
			const cards = qunyou_shenshi_getTurnDiscardCards(phase);
			const seen = new Set();
			const unique = [];
			for (const card of cards) {
				if (card == null) continue;
				const id = card.cardid ?? card._cardid ?? card;
				if (id != null && id !== false && id !== -1 && !seen.has(id)) {
					seen.add(id);
					unique.push(card);
				}
			}
			return unique.filter(card => {
				const vcard = { name: get.name(card, player), nature: get.nature(card), isCard: true, storage: { qunyou_jiang: true } };
				if (typeof evt?.filterCard !== "function") return true;
				return evt.filterCard(vcard, player, evt);
			});
		},
		enable: ["chooseToUse", "chooseToRespond"],
		trigger: { player: "useCardAfter" },
		direct: true,
		popup: false,
		filter(event, player, name) {
			if (name === "useCardAfter") {
				return event.player === player && event.card?.storage?.qunyou_jiang;
			}
			return lib.skill.qunyou_jiang.getUsable(player, event).length > 0;
		},
		hiddenCard(player, name) {
			// 印本回合弃牌堆的牌：按 getUsable 实扫放行（含杀/桃；只放行闪/无懈会让濒死求桃等预检打不开）
			return lib.skill.qunyou_jiang.getUsable(player).some(card => get.name(card, player) === name);
		},
		chooseButton: {
			dialog(event, player) {
				const cards = lib.skill.qunyou_jiang.getUsable(player, event);
				if (!cards.length) return ui.create.dialog("激昂：本回合弃牌堆无可合法使用的牌");
				return ui.create.dialog("激昂：选择一张本回合弃牌堆的牌", [cards, "card"]);
			},
			check(button) {
				const player = get.player();
				return player.getUseValue(button.link);
			},
			backup(links, player) {
				const card = links[0];
				return {
					audio: "qunyou_jiang",
					sourceSkill: "qunyou_jiang",
					viewAs: { name: get.name(card), nature: get.nature(card), isCard: true, storage: { qunyou_jiang: true } },
					filterCard: () => false,
					selectCard: -1,
					popname: true,
					precontent(event, trigger, player) {
						player.removeSkill("qunyou_jiang_sunben");
						player.addSkill("qunyou_jiang_sunben");
					},
				};
			},
			prompt(links) {
				return "激昂：使用" + get.translation(links[0]);
			},
		},
		group: ["qunyou_jiang_unlimit"],
		async content(event, trigger, player) {
			if (!player.isIn()) return;
			// 昂扬：发动后先失效，再调整体力。
			// ⚠️ loseHp 可能让角色进入濒死；若此时激昂仍生效，濒死求桃窗会把它当成"可用的桃"
			// 再次弹出（二次触发），干扰/跳过正常求桃 → 必须先 disable 再 loseHp。
			player.disableSkill("qunyou_jiang_awake", "qunyou_jiang");
			if (player.hp >= player.maxHp) {
				await player.loseHp(1);
			} else {
				const choice = await player
					.chooseControl(["体力-1", "体力+1"])
					.set("prompt", "激昂：调整体力值")
					.set("ai", () => {
						if (player.hp <= 1 || player.isDamaged()) return "体力+1";
						return "体力-1";
					})
					.forResult();
				if (choice.control === "体力+1") await player.recover(1);
				else await player.loseHp(1);
			}
			// 昂扬条件「体力值变化到一」：sunben 的 changeHp 监听会在变化时恢复；这里兜底一次
			if (player.hp === 1 && !player.hasSkill("qunyou_jiang")) player.restoreSkill("qunyou_jiang");
		},
		ai: {
			order: 1,
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag) {
				if (tag === "respondSha") {
					return lib.skill.qunyou_jiang.getUsable(player).some(c => get.name(c, player) === "sha");
				}
				if (tag === "respondShan") {
					return lib.skill.qunyou_jiang.getUsable(player).some(c => get.name(c, player) === "shan");
				}
				if (tag === "save") {
					return lib.skill.qunyou_jiang.getUsable(player).some(c => get.name(c, player) === "tao");
				}
				return false;
			},
			result: { player: 1 },
		},
		subSkill: {
			unlimit: {
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (card.storage?.qunyou_jiang) return Infinity;
					},
				},
				trigger: { player: "useCard1" },
				forced: true,
				popup: false,
				firstDo: true,
				filter(event, player) {
					return event.card?.storage?.qunyou_jiang;
				},
				content(event, trigger, player) {
					if (trigger.addCount !== false) {
						trigger.addCount = false;
						const stat = player.getStat().card, name = trigger.card.name;
						if (typeof stat[name] == "number") stat[name]--;
					}
				},
			sub: true,
			sourceSkill: "qunyou_jiang",
		},
		sunben: {
				charlotte: true,
				// 激昂条件：体力值变化到一 或 使用红色伤害牌
				trigger: { player: ["changeHp", "useCard"] },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player, name) {
					if (name === "useCard") return get.color(event.card) === "red" && !!get.tag(event.card, "damage");
					return player.hp === 1;
				},
				content(event, trigger, player) {
					// 技能还在生效（例如激昂牌本身是红伤害牌）时不消耗监听，等真正失效后再恢复
					if (!player.hasSkill("qunyou_jiang", null, null, false) || player.hasSkill("qunyou_jiang")) return;
					player.removeSkill("qunyou_jiang_sunben");
					player.popup("激昂");
					player.restoreSkill("qunyou_jiang");
					game.log(player, "恢复了技能", "#g【激昂】");
				},
			},
		},
	},
// === 荐降 ===
	qunyou_jianjiang: {
		audio: 2,
		trigger: { global: "phaseJieshuBegin" },
		direct: true,
		filter(event, player) {
			if (!event.player?.isIn() || !event.player.countCards("h")) {
				return false;
			}
			if (!qunyou_jianjiang_isMinHand(event.player)) {
				return false;
			}
			if (!qunyou_jianjiang_getShownCards(event.player).length) {
				return false;
			}
			const phase = event.getParent();
			return player.hasHistory("gain", (evt) => evt.getParent("phase") == phase && evt.cards?.length);
		},
		async content(event, trigger, player) {
			const current = trigger.player;
			const shownCards = lib.qunyou_jianjiang_getShownCards(current);
			const boolResult = await player
				.chooseBool(get.prompt("qunyou_jianjiang"), `分配${get.translation(current)}的一张明置手牌`)
				.set("choice", true)
				.forResult();
			if (!boolResult?.bool || !current.isIn() || !shownCards.length) {
				return;
			}
			const cardResult = await player
				.chooseButton([`荐降：选择${get.translation(current)}的一张明置手牌`, shownCards], true)
				.set("ai", (button) => get.value(button.link, get.player(), "raw"))
				.forResult();
			const card = cardResult?.links?.[0];
			if (!card || !current.getCards("h").includes(card) || !get.is.shownCard(card)) {
				return;
			}
			const targetResult = await player
				.chooseTarget("荐降：选择获得此牌的角色", true)
				.set("ai", (target) => {
					const player = get.player();
					const source = _status.event.getTrigger().player;
					let att = get.attitude(player, target);
					if (target == source) {
						att += 1;
					}
					return att;
				})
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) {
				return;
			}
			const target = targetResult.targets[0];
			current.addGaintag([card], "qunyou_jianjiang_tag");
			await target.gain(card, current, "giveAuto", "bySelf");
			lib.qunyou_jianjiang_syncHolder(current);
			lib.qunyou_jianjiang_syncHolder(target);
		},
		group: ["qunyou_jianjiang_clear", "qunyou_jianjiang_transfer"],
		subSkill: {
			effect: {
				charlotte: true,
				onremove(player) {
					delete player.storage.qunyou_jianjiang_effect;
				},
				mark: true,
				intro: {
					content() {
						return "你持有因【荐降】被分配的牌；你使用牌不能指定手牌数全场最少的角色为目标";
					},
				},
				mod: {
					playerEnabled(card, player, target) {
						if (!qunyou_jianjiang_hasTaggedCard(player, "qunyou_jianjiang_tag")) {
							return;
						}
						if (qunyou_jianjiang_isMinHand(target)) {
							return false;
						}
					},
				},
				sub: true,
			},
			clear: {
				charlotte: true,
				trigger: {
					player: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter", "cardsDiscardAfter"],
				},
				forced: true,
				popup: false,
				filter(event, player) {
					return player.hasSkill("qunyou_jianjiang_effect") && !qunyou_jianjiang_hasTaggedCard(player, "qunyou_jianjiang_tag");
				},
				content(event, trigger, player) {
					player.removeSkill("qunyou_jianjiang_effect");
				},
				sub: true,
				sourceSkill: "qunyou_jianjiang",
			},
			transfer: {
				charlotte: true,
				trigger: {
					player: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					global: ["loseAfter", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter", "cardsDiscardAfter"],
				},
				forced: true,
				popup: false,
				filter(event, player) {
					return game.hasPlayer((current) => current.isIn() && (current.hasSkill("qunyou_jianjiang_effect") || qunyou_jianjiang_hasTaggedCard(current, "qunyou_jianjiang_tag")));
				},
				// 必须是 async：同步 content 会被 StepCompiler 反编译重建，模块级 helper 的闭包会丢（R26）
				async content() {
					for (const current of game.filterPlayer()) {
						lib.qunyou_jianjiang_syncHolder(current);
					}
				},
				sub: true,
				sourceSkill: "qunyou_jianjiang",
			},
		},
	},
// === 岌城 ===
	qunyou_jicheng: {
		audio: 2,
		enable: "phaseUse",
		filter(_event, player) {
			return qunyou_jicheng_targets(player).length > 0;
		},
		async content(event, _trigger, player) {
			const targetResult = await player
				.chooseTarget(get.prompt("qunyou_jicheng"), "与一名其他角色拼点", true, (_card, p, target) => {
					return lib.qunyou_jicheng_targets(p).includes(target);
				})
				.set("ai", (target) => {
					const player = get.player();
					return -get.attitude(player, target) / Math.max(1, target.countCards("h"));
				})
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) {
				return;
			}
			const target = targetResult.targets[0];
			player.logSkill("qunyou_jicheng", target);
			const compare = await player.chooseToCompare(target).forResult();
			if (!compare || compare.bool) {
				return;
			}
			const redCount = lib.qunyou_jicheng_redCompareCount(compare, player);
			lib.qunyou_jicheng_addLimitLoss(player, redCount);
			const options = lib.qunyou_jicheng_options(player);
			if (!options.length) {
				return;
			}
			const controlResult = await player
				.chooseControl(...options)
				.set("prompt", "岌城：选择一项令手牌数等于手牌上限")
				.set("ai", () => {
					const player = get.player();
					const options = get.event().controls;
					if (options.includes("将一张牌当【决斗】使用")) {
						return "将一张牌当【决斗】使用";
					}
					if (options.includes("摸两张牌") && player.countCards("h") < player.getHandcardLimit()) {
						return "摸两张牌";
					}
					return options[0];
				})
				.forResult();
			const choice = controlResult?.control;
			if (choice === "摸两张牌") {
				await player.draw(2);
			} else if (choice === "将一张牌当【决斗】使用") {
				const duel = await player
					.chooseCardTarget({
						prompt: "岌城：将一张手牌当【决斗】使用",
						position: "h",
						selectCard: 1,
						filterCard(card, player) {
							return player.hasUseTarget({ name: "juedou", cards: [card] }, false);
						},
						filterTarget(_card, player, target) {
							return target !== player && player.canUse({ name: "juedou", cards: ui.selected.cards }, target, false);
						},
						ai1(card) {
							return 6 - get.value(card);
						},
						ai2(target) {
							const player = get.player();
							return get.effect(target, { name: "juedou" }, player, player);
						},
						// filterTarget 读 ui.selected.cards ⇒ 关掉目标缓存（game/index.js:6916 filterCache）
						complexTarget: true,
					})
					.forResult();
				if (duel?.bool && duel.cards?.length && duel.targets?.length) {
					await player.useCard({ name: "juedou" }, duel.cards, duel.targets[0], false);
				}
			} else if (choice === "将手牌数调整至手牌上限，结束回合") {
				await lib.qunyou_jicheng_adjustHand(player);
				lib.qunyou_jicheng_finishTurn(event, player);
			}
		},
		mod: {
			maxHandcard(player, num) {
				return num - (player.storage.qunyou_jicheng_effect || 0);
			},
		},
		subSkill: {
			effect: {
				charlotte: true,
				mark: true,
				markimage: "image/card/handcard.png",
				intro: {
					name: "继承",
					content(_storage, player) {
						return `<li>本回合手牌上限-${player.storage.qunyou_jicheng_effect || 0}<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
				onremove(player) {
					delete player.storage.qunyou_jicheng_effect;
				},
				sub: true,
			},
		},
		ai: {
			order: 7,
			result: {
				player: 1,
			},
		},
	},
// === 集党 ===
// 当你成为黑色牌目标时，你可与当前回合角色拼点：
//   没赢（含平）→ 其横置，然后你与所有已横置的角色依次各摸一张牌；
//   赢 → 你将对方（当前回合角色）的拼点牌当【闪电】使用。
// 参考：横置 = link(true)/isLinked()、"各摸一张" = game.asyncDraw（原生「结营」nzry_jieying，character/extra.js:3371）；
//   "将拼点牌当【闪电】使用" = chooseUseTarget({name:"shandian"},[card],true)
//   （原生「泥首」olnishou，character/sp.js:21822；拼点结束后牌在弃牌堆，get.position(card,true)==="d"，
//    同原生「制霸」zhiba，character/shenhua.js:4552 的 filterInD("d")）。
	qunyou_jidang: {
		audio: 2,
		trigger: { target: "useCardToTargeted" },
		logTarget: () => _status.currentPhase,
		filter(event, player) {
			if (get.color(event.card) !== "black") return false;
			const cur = _status.currentPhase;
			if (!cur || !cur.isIn() || cur === player) return false;
			if (!player.canCompare(cur, true, true)) return false;
			return (player.countCards("h") > 0 || player.countCards("ej") > 0) && (cur.countCards("h") > 0 || cur.countCards("ej") > 0);
		},
		check(event, player) {
			const cur = _status.currentPhase;
			return !!cur && cur !== player && get.attitude(player, cur) < 0;
		},
		async content(event, trigger, player) {
			const cur = _status.currentPhase;
			if (!cur || !cur.isIn() || cur === player) return;
			const result = await player.chooseToCompare(cur).forResult();
			if (!result || result.cancelled) return;
			if (!result.bool) {
				if (!cur.isLinked()) await cur.link(true);
				const list = game.filterPlayer((current) => current === player || current.isLinked());
				list.sortBySeat(player);
				await game.asyncDraw(list);
			} else {
				const card = result.target;
				if (card && get.position(card, true) === "d" && player.hasUseTarget(get.autoViewAs({ name: "shandian" }, [card]))) {
					await player.chooseUseTarget({ name: "shandian" }, [card], true);
				}
			}
		},
	},
// === 击稷 ===
	qunyou_jiji: {
		audio: 2,
		trigger: {
			player: "loseAfter",
			global: ["gainAfter", "equipAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		filter(event, player) {
			if (!player.isIn()) return false;
			if (event.getg?.(player)?.length) return true;
			if (event.getl?.(player)?.hs?.length) return true;
			return false;
		},
		direct: true,
		async content(event, trigger, player) {
			let change = 0;
			if (trigger.getg?.(player)?.length) {
				change = trigger.getg(player).length;
			} else if (trigger.getl?.(player)?.hs?.length) {
				change = trigger.getl(player).hs.length;
			}
			if (!change) return;
			const myHand = player.countCards("h");
			const targets = game.filterPlayer(p =>
				p != player && p.isIn() && Math.abs(p.countCards("h") - myHand) === change
			);
			if (!targets.length) return;
			const str = targets.map(t => get.translation(t) + "（" + t.countCards("h") + "张）").join("，");
			const result = await player.chooseBool(
				get.prompt("qunyou_jiji"),
				"手牌数变化" + change + "点，可对" + str + "各造成1点伤害"
			).set("ai", () => {
				// 伤害无差别波及所有差值角色:敌人数须多于队友数,且队友状态还行(无人濒死/残血)才发动
				const foes = targets.filter((t) => get.attitude(player, t) < 0);
				const mates = targets.filter((t) => get.attitude(player, t) > 0);
				if (foes.length <= mates.length) return 0;
				if (mates.some((t) => t.isDying() || t.hp <= 1)) return 0;
				return 1;
			}).forResult();
			if (!result.bool) return;
			player.logSkill("qunyou_jiji");
			for (const target of targets) {
				await target.damage(player);
			}
		},
	},
	// === 忌刻 ===
	qunyou_jike: {
		audio: 2,
		direct: true,
		trigger: { player: "useCard" },
		init(player) {
			if (!Array.isArray(player.storage.qunyou_jike_del)) {
				player.storage.qunyou_jike_del = [];
			}
		},
		onremove(player) {
			delete player.storage.qunyou_jike_del;
		},
		filter(event, player) {
			return lib.qunyou_jike_selectable(player, event).length > 0;
		},
		async content(event, trigger, player) {
			const texts = lib.qunyou_jike_texts();
			const labels = ["①", "②", "③", "④"];
			const del = lib.qunyou_jike_del(player);
			const usable = lib.qunyou_jike_selectable(player, trigger);
			const choiceList = labels.map((label, i) =>
				usable.includes(label)
					? `<span class="bluetext">${label}${texts[i]}</span>`
					: `<span style="opacity:0.5">${label}${texts[i]}（${del.includes(i) ? "已删除" : "此牌不可执行"}）</span>`
			);
			let aiPick = "cancel2";
			if (usable.includes("③") && game.hasPlayer((current) => current != player && get.damageEffect(current, player, player, "ice") <= -1)) {
				aiPick = "③";
			} else if (usable.includes("①") && player.countCards("h") < player.getHandcardLimit()) {
				aiPick = "①";
			} else if (usable.includes("②")) {
				aiPick = "②";
			} else if (usable.includes("④")) {
				aiPick = "④";
			}
			let picked;
			if (usable.length === 1) {
				const index = labels.indexOf(usable[0]);
				const go = await player
					.chooseBool(`忌刻：是否执行${usable[0]}${texts[index]}，然后删除此项？`)
					.set("prompt2", choiceList.join("<br>"))
					.set("ai", () => aiPick === usable[0])
					.forResult();
				if (go?.bool) picked = usable[0];
			} else {
				const result = await player
					.chooseControl(...usable, "cancel2")
					.set("prompt", "忌刻：选择执行一项，然后删除此项")
					.set("choiceList", choiceList)
					.set("ai", () => aiPick)
					.forResult();
				picked = result?.control;
			}
			if (!picked || picked === "cancel2" || !usable.includes(picked)) {
				return;
			}
			player.logSkill("qunyou_jike");
			const index = labels.indexOf(picked);
			if (index === 3) {
				// ④：先选择要恢复的项并执行该项 → 删去④ → 恢复选择的项
				const candidates = lib.qunyou_jike_del(player).filter((j) => j < 3);
				if (!candidates.length) {
					return;
				}
				let restore;
				if (candidates.length === 1) {
					const label = labels[candidates[0]];
					const go = await player
						.chooseBool(`忌刻：是否恢复并执行${label}${texts[candidates[0]]}？`)
						.set("ai", () => true)
						.forResult();
					if (go?.bool) restore = label;
				} else {
					const sub = await player
						.chooseControl(...candidates.map((j) => labels[j]), "cancel2")
						.set("prompt", "忌刻：选择一项恢复并执行")
						.set("choiceList", candidates.map((j) => `<span class="bluetext">恢复${labels[j]}${texts[j]}</span>`))
						.set("ai", () => _status.event.controls.slice().remove("cancel2")[0])
						.forResult();
					restore = sub?.control;
				}
				if (!restore || !candidates.map((j) => labels[j]).includes(restore)) {
					return;
				}
				const restoreIndex = labels.indexOf(restore);
				if ((await lib.qunyou_jike_exec(player, trigger, restoreIndex)) === false) {
					return;
				}
				await lib.qunyou_jike_change(player, [...lib.qunyou_jike_del(player), 3]);
				await lib.qunyou_jike_change(player, lib.qunyou_jike_del(player).filter((j) => j !== restoreIndex));
				return;
			}
			if ((await lib.qunyou_jike_exec(player, trigger, index)) === false) {
				return;
			}
			await lib.qunyou_jike_change(player, [...del, index]);
		},
		group: ["qunyou_jike_clear"],
		subSkill: {
			clear: {
				name: "忌刻",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseAfter" },
				filter(event, player) {
					return lib.qunyou_jike_del(player).length > 0;
				},
				async content(event, trigger, player) {
					await lib.qunyou_jike_change(player, []);
				},
			},
		},
	},
// === 矜伐 ===
	qunyou_jinfa: {
		audio: 2,
		trigger: { player: "phaseChange" },
		filter(event, player) {
			// 即将进入摸牌阶段
			return event.phaseList?.[event.num]?.startsWith("phaseDraw");
		},
		check(event, player) {
			return player.countCards("h") > 2;
		},
		async content(event, trigger, player) {
			// 摸牌阶段改为执行一个弃牌阶段（只做「换阶段」这一件事，
			// 与下面的「弃牌计数 / 下回合结算」是两条独立的逻辑）
			trigger.phaseList[trigger.num] = `phaseDiscard|${event.name}`;
			await game.delayx();
		},
		mark: true,
		marktext: "伐",
		intro: {
			name2: "伐",
			markcount: (storage, player) => player.countMark("qunyou_jinfa"),
			content(storage, player) {
				const n = player.countMark("qunyou_jinfa");
				return n > 0 ? `弃牌阶段已弃置 ${n} 张牌，下回合开始时摸 ${2 * n} 张牌` : "尚未在弃牌阶段弃置过牌";
			},
		},
		onremove(player) {
			const n = player.countMark("qunyou_jinfa");
			if (n > 0) {
				player.removeMark("qunyou_jinfa", n, false);
			}
		},
		group: ["qunyou_jinfa_count", "qunyou_jinfa_settle"],
		subSkill: {
			count: {
				charlotte: true,
				// ⚠️ 弃牌阶段的弃置走 `player.discard()` → `player.lose(cards, ui.discardPile)`，
				// **不会**触发 cardsDiscard（content.js:4444 用的是 chooseToDiscard）→ 必须监听 loseAfter
				trigger: { player: "loseAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					// 与是否发动矜伐**无关**：你于任意弃牌阶段每弃置一张牌都计数
					if (event.type != "discard") return false;
					const phase = event.getParent("phaseDiscard");
					if (phase.name !== "phaseDiscard") return false;
					return (event.cards || []).length > 0;
				},
				content(event, trigger, player) {
					const n = (trigger.cards || []).length;
					if (n > 0) {
						player.addMark("qunyou_jinfa", n, false);
					}
				},
				sub: true,
				sourceSkill: "qunyou_jinfa",
			},
			settle: {
				charlotte: true,
				// 你的下一个回合开始时结算（只要有累计弃置就结算）
				audio: "qunyou_jinfa",
				trigger: { player: "phaseBegin" },
				forced: true,
				filter(event, player) {
					return player.countMark("qunyou_jinfa") > 0;
				},
				async content(event, trigger, player) {
					const n = player.countMark("qunyou_jinfa");
					if (n > 0) {
						player.removeMark("qunyou_jinfa", n, false);
					}
					if (n <= 0) return;
					player.logSkill("qunyou_jinfa");
					game.log(player, "上个弃牌阶段共弃置", n, "张牌，摸", 2 * n, "张牌");
					await player.draw(2 * n);
					// 若你的体力上限此时不为全场最高，你增加1点体力上限并回复1点体力
					if (game.hasPlayer((current) => current.maxHp > player.maxHp)) {
						await player.gainMaxHp();
						if (player.isIn() && player.isDamaged()) await player.recover();
					}
				},
				sub: true,
				sourceSkill: "qunyou_jinfa",
			},
		},
	},
// === 精策 ===
	qunyou_jingce: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return storage ? "阴：将手牌数调整至你本回合使用牌的类别数。" : "阳：将手牌数调整至你本回合使用牌的花色数。";
			},
		},
		trigger: { player: "useCardAfter" },
		direct: true,
		init(player, skill) {
			qunyou_jingce_storage(player);
			player.addSkill(skill + "_mark");
		},
		onremove(player, skill) {
			player.removeSkill(skill + "_mark");
			player.removeSkill(skill + "_reset");
			qunyou_jingce_clear(player);
		},
		filter(event, player) {
			return event.player === player;
		},
		async content(event, trigger, player) {
			lib.qunyou_jingce_recordUse(player, trigger.card);
			player.addTempSkill("qunyou_jingce_reset", { global: "phaseAfter" });
			const target = lib.qunyou_jingce_targetCount(player);
			const prompt = player.storage.qunyou_jingce
				? `你可以将手牌数调整至你本回合使用牌的类别数（${target}）`
				: `你可以将手牌数调整至你本回合使用牌的花色数（${target}）`;
			const result = await player.chooseBool(get.prompt("qunyou_jingce"), prompt).set("choice", true).forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_jingce");
			await lib.qunyou_adjustHandTo(player, target);
			player.changeZhuanhuanji("qunyou_jingce");
			player.updateMarks("qunyou_jingce_mark");
		},
		subSkill: {
			reset: {
				charlotte: true,
				onremove(player) {
					qunyou_jingce_clear(player);
				},
				sub: true,
			},
			mark: {
				charlotte: true,
				mark: true,
				marktext: "策",
				intro: {
					content(storage, player) {
						return [
							`当前模式：${lib.qunyou_jingce_modeText(player)}`,
							`本回合已使用花色：${lib.qunyou_jingce_usedSuitsText(player)}`,
							`本回合已使用类型：${lib.qunyou_jingce_usedTypesText(player)}`,
						].join("<br>");
					},
				},
				sub: true,
			},
		},
	},
// === 竟伐 ===
	qunyou_jingfa: {
		audio: 2,
		getCompareEvent(trigger) {
			return qunyou_jingfa_getCompareEvent(trigger);
		},
		getEventStorage(compareEvent, player) {
			return qunyou_jingfa_getEventStorage(compareEvent, player);
		},
		ai: {
			order: 5,
			result: { player: 1 },
		},
		group: ["qunyou_jingfa_begin", "qunyou_jingfa_effect"],
		subSkill: {
			begin: {
				audio: "qunyou_jingfa",
				trigger: { global: "chooseToCompareBegin" },
				filter(event, player) {
					if (!player.countCards("he")) {
						return false;
					}
					if (event.player === player) {
						return true;
					}
					if (event.target === player) {
						return true;
					}
					return Array.isArray(event.targets) && event.targets.includes(player);
				},
				direct: true,
				async content(event, trigger, player) {
					const compareEvent = lib.skill.qunyou_jingfa.getCompareEvent(trigger);
					if (!compareEvent || lib.qunyou_jingfa_getEventStorage(compareEvent, player)) {
						return;
					}
					const chooseResult = await player
						.chooseCard("he", [1, Infinity], get.prompt("qunyou_jingfa"), "你可以弃置任意张牌作为本次拼点的额外牌，然后可选择是否改点", "allowChooseAll")
						.set("ai", (card) => 6 - get.value(card))
						.forResult();
					if (!chooseResult?.bool || !chooseResult.cards?.length) {
						return;
					}
					player.logSkill("qunyou_jingfa");
					const cards = chooseResult.cards.slice();
					const storage = lib.qunyou_jingfa_getEventStorage(compareEvent, player, true);
					storage.cards = cards;
					storage.number = lib.qunyou_jingfa_sum(cards, player);
					const canRecast = lib.qunyou_jingfa_sameSuitAndType(cards, player) && cards.every((card) => player.canRecast(card));
					if (canRecast) {
						await player.recast(cards);
					} else {
						await player.discard(cards);
					}
					const boolResult = await player
						.chooseBool(`是否发动【${get.translation("qunyou_jingfa")}】改为本次拼点点数？`, `将本次拼点点数改为至多13的${get.strNumber(storage.number, true)}点加原拼点牌点数`)
						.set("choice", storage.number >= 6)
						.forResult();
					if (boolResult?.bool) {
						storage.modify = true;
					}
				},
			},
			effect: {
				audio: "qunyou_jingfa",
				trigger: { player: "compareFixing", target: "compareFixing" },
				forced: true,
				locked: false,
				popup: false,
				filter(event, player) {
					const compareEvent = qunyou_jingfa_getCompareEvent(event);
					const storage = qunyou_jingfa_getEventStorage(compareEvent, player);
					return !!storage?.modify && storage.number > 0;
				},
				content(event, trigger, player) {
					const compareEvent = lib.skill.qunyou_jingfa.getCompareEvent(trigger);
					const storage = lib.skill.qunyou_jingfa.getEventStorage(compareEvent, player);
					if (!storage?.modify) {
						return;
					}
					if (trigger.player === player) {
						trigger.num1 = Math.min(13, get.number(trigger.card1, player) + storage.number);
					} else {
						trigger.num2 = Math.min(13, get.number(trigger.card2, player) + storage.number);
					}
					game.log(player, "的拼点牌点数改为", `#y${get.strNumber(trigger.player === player ? trigger.num1 : trigger.num2, true)}`);
				},
			},
		},
	},
// === 精括 ===
	qunyou_jingkuo: {
		audio: 2,
		group: ["qunyou_jingkuo_check"],
		mod: {
			cardEnabled(card) {
				if (card.storage && card.storage.qunyou_jingkuo_vcard) return true;
			},
		},
		onremove(player) {
			delete player.storage.qunyou_jingkuo_state;
			delete player.storage.qunyou_jingkuo_busy;
		},
		getCounts(player) {
			const counts = [0, 0, 0];
			for (const card of player.getCards("h")) {
				if (get.is.shownCard(card)) counts[1]++;
				else if (card.hasGaintag("daozhi_tag")) counts[2]++;
				else counts[0]++;
			}
			return counts;
		},
		async update(player) {
			if (!player.isIn()) return;
			const counts = lib.skill.qunyou_jingkuo.getCounts(player);
			const prev = player.storage.qunyou_jingkuo_state || null;
			player.storage.qunyou_jingkuo_state = counts;
			if (!prev) return;
			// 0,0,0（手牌为空）也视为三者相等；eq(prev) 保证同一相等态不重复结算
			const eq = (arr) => arr[0] == arr[1] && arr[1] == arr[2];
			if (!eq(counts) || eq(prev)) return;
			if (player.storage.qunyou_jingkuo_busy) return;
			player.storage.qunyou_jingkuo_busy = true;
			try {
				player.logSkill("qunyou_jingkuo");
				const tricks = get.inpile("trick").filter((name) => name != "wuxie");
				if (!tricks.length) return;
				const result = await player
					.chooseButton(["精括：视为使用一张普通锦囊牌", [tricks.map((name) => ["trick", "", name]), "vcard"]], true)
					.set("ai", (button) => get.player().getUseValue({ name: button.link[2], isCard: true }, null, true))
					.forResult();
						if (!result?.bool || !result.links?.length) return;
						const vcard = get.autoViewAs(
							{ name: result.links[0][2], isCard: true, storage: { qunyou_jingkuo_vcard: true } },
							"unsure"
						);
						await player.chooseUseTarget({
							card: vcard,
							addCount: false,
							// prompt 不传：有目标牌走默认"选择【X】的目标"（content.js:2265），
							// 无中生有等自目标牌走默认"是否对自己使用"确认框（content.js:2207）
						});
					} finally {
				delete player.storage.qunyou_jingkuo_busy;
			}
		},
		subSkill: {
			check: {
				audio: "qunyou_jingkuo",
				charlotte: true,
				trigger: {
					player: ["loseAfter", "gainAfter", "addShownCardsAfter", "hideShownCardsAfter"],
					// 手牌数变化入口全家桶（知识库 #18）：装备/判定区/移出路径不走 loseAfter
					global: ["loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
				},
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					if (event.name != "loseAsync") return true;
					const evt = event.getl ? event.getl(player) : null;
					return !!(evt && evt.hs && evt.hs.length);
				},
				async content(event, trigger, player) {
					await lib.skill.qunyou_jingkuo.update(player);
				},
			},
		},
	},
	// === 绩陂 ===
	qunyou_jipo: {
		audio: 2,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			markcount(storage, player) {
				return player.storage.qunyou_jipo_x || 0;
			},
			content(storage, player) {
				const X = player.storage.qunyou_jipo_x || 0;
				if (storage) return `转换技，②你可将${get.cnNumber(X + 1)}张牌置于牌堆顶，视为使用【桃】。`;
				return "转换技，①当有角色重铸牌时，你可令其重铸数可+X。";
			},
		},
		// ① 重铸触发拆到 recast；② 的使用后收尾（转换技切换 + X 递增）拆到 use，都靠 group 挂载。
		// 原先 ① 与 ② 写在同一对象里，filter/content 键重复被 ② 覆盖，导致 ① 永远不触发
		group: ["qunyou_jipo_recast", "qunyou_jipo_use"],
		// ② 印桃：标准 viewAs 印基本牌写法（原生参照 急救 jijiu standard.js:2247、战意·桃 zhanyi_basic_tao sp/skill.js:36568）
		// 只声明 enable/viewAs/filterCard/selectCard，选目标、可用时机、濒死响应全部交给引擎按【桃】自身规则处理
		// （card/standard.js:530：toself + enable=你已受伤 + savable + filterTarget）
		enable: "chooseToUse",
		position: "he",
		filter(event, player) {
			if (player.storage.qunyou_jipo !== true) return false;
			const X = player.storage.qunyou_jipo_x || 0;
			if (player.countCards("he") < X + 1) return false;
			// 防自递归：点击技能后 event.backup(skill) 会把本技能 filterCard 包装成 event.filterCard
			// （gameEvent.js:757-771 / ui/click/index.js:2935），此时不能再探测
			if (event.skill == "qunyou_jipo") return true;
			return event.filterCard(get.autoViewAs({ name: "tao", isCard: true }), player, event);
		},
		filterCard(card, player, event) {
			// 防自递归：同上
			const evt = event || _status.event;
			if (evt && (evt.skill == "qunyou_jipo" || evt._skill == "qunyou_jipo")) return true;
			return evt.filterCard(card, player, evt);
		},
		selectCard() {
			return (get.player().storage.qunyou_jipo_x || 0) + 1;
		},
		viewAs: { name: "tao" },
		prompt(event, player) {
			return `绩陂：将${get.cnNumber((player.storage.qunyou_jipo_x || 0) + 1)}张牌置于牌堆顶，视为使用【桃】`;
		},
		check(card) {
			return 8 - get.value(card);
		},
		// 喂濒死求桃预检（引擎只读技能顶层 hiddenCard；缺它 AI 无法用绩陂印桃自救/救人）
		hiddenCard(player, name) {
			if (name != "tao" || player.storage.qunyou_jipo !== true) return false;
			return player.countCards("he") >= (player.storage.qunyou_jipo_x || 0) + 1;
		},
		async precontent(event, trigger, player) {
			// 材料牌的去向是「牌堆顶」而不是弃牌堆：先移入牌堆顶，再清空 result.cards，
			// 引擎就不会再把这批牌弃置（对照逾围 xuandie_yuwei 的移出方式使用牌写法）
			const cards = event.result?.cards || [];
			if (!cards.length) return;
			await game.cardsGotoPile(cards, "insert"); // insert = pile.insertBefore(…, pile.firstChild)，即牌堆顶
			game.log(player, "将", cards.length, "张牌置于了牌堆顶");
			event.result.card = get.autoViewAs({ name: "tao", isCard: true });
			event.result.cards = [];
		},
		ai: {
			order: 6,
			result: { player: 1 },
			// 喂濒死求桃预检三件套（AI 才能用绩陂印桃自救/救人）
			save: true,
			skillTagFilter(player, tag) {
				if (tag != "save") return false;
				return player.storage.qunyou_jipo === true && player.countCards("he") >= (player.storage.qunyou_jipo_x || 0) + 1;
			},
		},
		subSkill: {
			use: {
				// ② 使用后收尾：X 递增 + 转换技切换（挂 useCardAfter，确保是真正用出去才算）
				name: "绩陂",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.skill == "qunyou_jipo";
				},
				content(event, trigger, player) {
					player.storage.qunyou_jipo_x = (player.storage.qunyou_jipo_x || 0) + 1;
					player.updateMarks("qunyou_jipo");
					player.changeZhuanhuanji("qunyou_jipo");
				},
			},
			recast: {
				name: "绩陂",
				charlotte: true,
				trigger: { global: "recast" },
				logTarget: "player",
				filter(event, player) {
					if (player.storage.qunyou_jipo !== false) return false;
					return !!event.player && event.player.isIn();
				},
				async content(event, trigger, player) {
					const X = player.storage.qunyou_jipo_x || 0;
					player.changeZhuanhuanji("qunyou_jipo");
					const recaster = trigger.player;
					if (X > 0 && recaster.isIn()) {
						const maxExtra = Math.min(X, recaster.countCards("he", (card) => lib.filter.cardRecastable(card, recaster)));
						if (maxExtra > 0) {
							const result = await recaster
								.chooseCard("he", [1, maxExtra], `绩陂：${get.translation(player)}令你再重铸最多${get.cnNumber(maxExtra)}张牌`)
								.set("filterCard", (card) => lib.filter.cardRecastable(card, recaster))
								.set("ai", card => 6 - get.value(card))
								.forResult();
							if (result?.bool && result.cards?.length) {
								await recaster.recast(result.cards);
							}
						}
					}
				},
			},
		},
		init(player, skill) {
			if (!player.storage.qunyou_jipo_x) player.storage.qunyou_jipo_x = 0;
			if (player.storage.qunyou_jipo === undefined) player.storage.qunyou_jipo = false;
		},
		onremove(player) {
			delete player.storage.qunyou_jipo;
			delete player.storage.qunyou_jipo_x;
		},
	},
// === 酒思 ===
	qunyou_jiusi: {
		audio: 2,
		enable: "chooseToUse",
		hiddenCard(player, name) {
			if (name === "jiu") {
				return !player.isTurnedOver();
			}
			return false;
		},
		filter(event, player) {
			if (player.isTurnedOver()) {
				return false;
			}
			return event.filterCard({ name: "jiu", isCard: true }, player, event);
		},
		async content(event, trigger, player) {
			if (_status.event.getParent(2)?.type === "dying") {
				event.dying = player;
				event.type = "dying";
			}
			player.logSkill("qunyou_jiusi");
			await player.turnOver();
			await player.useCard({ name: "jiu", isCard: true }, player);
			const result = await player.judge().forResult();
			if (!result?.card) {
				return;
			}
			const card = result.card;
			if (get.name(card) === "jiu") {
				if (player.isTurnedOver()) {
					await player.turnOver();
				}
				return;
			}
			if (get.position(card, true) === "d") {
				await player.gain(card, "gain2");
			}
		},
		ai: {
			save: true,
			skillTagFilter(player) {
				return !player.isTurnedOver() && _status.event?.dying === player;
			},
			order: 5,
			result: {
				player(player) {
					if (_status.event?.dying === player || player.isTurnedOver()) {
						return 2;
					}
					if (_status.event.getParent()?.name === "phaseUse") {
						if (player.countCards("h", "jiu") > 0) {
							return 0;
						}
						if (!player.countCards("h", "sha")) {
							return 0;
						}
					}
					return 1;
				},
			},
		},
	},
	// === 绝澜 ===
	qunyou_juelan: {
		audio: 2,
		locked: true,
		forced: true,
		// 必须排在【白银狮子】之后：两者同为 damageBegin4，而 get.priority 给装备技罚 -25
		// （狮子 equipSkill → -25），排序 b.priority - a.priority 降序 → 值大的先动。
		// 狮子先把大于1的伤害改成1后，"大于体力值"不再成立，绝澜不再介入。
		priority: -1,
		// 受到大于体力值的伤害：取消伤害，改为失去1点体力
		trigger: { player: "damageBegin4" },
		filter(event, player) {
			return event.num > player.hp;
		},
		async content(event, trigger, player) {
			trigger.cancel();
			await player.loseHp(1);
		},
		group: ["qunyou_juelan_recover", "qunyou_juelan_full"],
		subSkill: {
			recover: {
				name: "绝澜",
				charlotte: true,
				forced: true,
				// 回复量大于已损失体力（会溢出）：取消回复，改为+1体力上限
				trigger: { player: "recoverBegin" },
				filter(event, player) {
					return player.isDamaged() && event.num > player.maxHp - player.hp;
				},
				async content(event, trigger, player) {
					trigger.cancel();
					await player.gainMaxHp(1);
				},
			},
			full: {
				name: "绝澜",
				charlotte: true,
				forced: true,
				// 满血受到回复效果：取消回复，体力减至1，获得减少值点护甲
				trigger: { player: "recoverBegin" },
				filter(event, player) {
					return !player.isDamaged() && event.num > 0;
				},
				async content(event, trigger, player) {
					const reduce = player.hp - 1;
					if (reduce <= 0) {
						trigger.cancel();
						return;
					}
					trigger.cancel();
					await player.changeHujia(reduce);
					await player.loseHp(reduce);
				},
			},
		},
	},
// === 隽鸣 ===
	qunyou_junming: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		group: ["qunyou_junming_gain", "qunyou_junming_recover"],
		subSkill: {
			gain: {
				audio: "qunyou_junming",
				trigger: { player: "gainAfter" },
				direct: true,
				filter(event, player) {
					if (qunyou_junming_hasUsed(player, "gain")) {
						return false;
					}
					if (!(event.getg?.(player) || []).length) {
						return false;
					}
					if (_status.currentPhase === player && event.getParent("phaseDraw")?.name) {
						return false;
					}
					return game.hasPlayer((target) => target.hp <= player.hp && target.isDamaged());
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("隽鸣：你可令一名体力值不大于你的角色回复1点体力", (card, player, target) => {
							return target.hp <= player.hp && target.isDamaged();
						})
						.set("ai", (target) => {
							const player = get.player();
							return get.recoverEffect(target, player, player);
						})
						.forResult();
					if (!result?.bool || !result.targets?.length) {
						return;
					}
					lib.qunyou_junming_markUsed(player, "gain");
					player.logSkill("qunyou_junming", result.targets);
					await result.targets[0].recover();
				},
				sub: true,
			},
			recover: {
				audio: "qunyou_junming",
				trigger: { player: "recoverAfter" },
				direct: true,
				filter(event, player) {
					if (qunyou_junming_hasUsed(player, "recover") || _status.currentPhase === player || !event.num) {
						return false;
					}
					return game.hasPlayer((target) => target.hp <= player.hp);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("隽鸣：你可令一名体力值不大于你的角色摸一张牌", (card, player, target) => {
							return target.hp <= player.hp;
						})
						.set("ai", (target) => {
							const player = get.player();
							return get.attitude(player, target);
						})
						.forResult();
					if (!result?.bool || !result.targets?.length) {
						return;
					}
					lib.qunyou_junming_markUsed(player, "recover");
					player.logSkill("qunyou_junming", result.targets);
					await result.targets[0].draw();
				},
				sub: true,
			},
			used: {
				charlotte: true,
				mark: true,
				marktext: "鸣",
				intro: {
					content(storage) {
						const list = Array.isArray(storage) ? storage.slice() : [];
						if (!list.length) {
							return "本回合未发动过“隽鸣”";
						}
						const text = [];
						if (list.includes("gain")) {
							text.push("已发动过得牌分支");
						}
						if (list.includes("recover")) {
							text.push("已发动过回复分支");
						}
						return text.join("；");
					},
				},
				onremove(player) {
					delete player.storage.qunyou_junming_used;
				},
				sub: true,
			},
		},
	},
// === 箜声 ===
	qunyou_kongsheng: {
		audio: 2,
		// 「你的体力值 或 你装备区内牌的花色数变化时」
		// changeHp 是引擎显式 trigger 的裸名事件（content.js:11487），带 event.changedHp 变化量
		trigger: { player: ["changeHp", "equipAfter", "loseAfter", "loseAsyncAfter"] },
		filter(event, player) {
			if (event.name == "changeHp") return event.changedHp != 0;
			// 只认「你」的装备区
			if (event.player && event.player != player) return false;
			const count = lib.skill.qunyou_kongsheng.suitCount;
			const now = count(player.getCards("e"));
			// 用事件自带的「变化前」信息反推，避免在 filter 里写 storage（filter 可能被多次调用）
			let before;
			if (event.name == "equip") {
				const added = event.cards || [];
				before = count(player.getCards("e").filter((card) => !added.includes(card)));
			} else {
				const lost = event.es || event.getl?.(event.player)?.es || [];
				if (!lost.length) return false;
				before = count([...player.getCards("e"), ...lost]);
			}
			return now != before;
		},
		suitCount(cards) {
			return new Set(cards.map((card) => get.suit(card)).filter((suit) => suit)).size;
		},
		async cost(event, trigger, player) {
			const current = _status.currentPhase;
			if (!current?.isIn() || !current.countCards("he")) return void (event.result = { bool: false });
			const res = await player
				.choosePlayerCard({
					target: current,
					position: "he",
					selectButton: [1, Infinity],
					prompt: `箜声：将${get.translation(current)}的任意张牌扣置于其武将牌上`,
					allowChooseAll: true,
				})
				.set("ai", (button) => 5 - get.value(button.link))
				.forResult();
			if (!res?.bool || !res.cards?.length) return void (event.result = { bool: false });
			event.result = { bool: true, cost_data: { cards: res.cards, current } };
		},
		async content(event, trigger, player) {
			const { cards, current } = event.cost_data;
			if (!current?.isIn() || !cards?.length) return;
			const next = current.addToExpansion(cards, player, "give");
			next.gaintag.add("qunyou_kongsheng");
			await next;
			// 扣置牌的显示（牌背 + 数量）：挂在**牌主**身上
			current.addSkill("qunyou_kongsheng_mark");
			current.updateMarks();
		},
		group: ["qunyou_kongsheng_jieshu"],
		subSkill: {
			// 「本回合的结束阶段，你观看这些牌并可以使用其中一张，然后令当前回合角色获得其余牌」
			jieshu: {
				charlotte: true,
				sub: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseJieshuBegin" },
				filter(event, player) {
					return event.player.getExpansions("qunyou_kongsheng").length > 0;
				},
				async content(event, trigger, player) {
					const current = trigger.player;
					const cards = current.getExpansions("qunyou_kongsheng").slice();
					if (!cards.length) return;
					player.logSkill("qunyou_kongsheng");
					// 观看（列出牌面）并**可以**使用其中一张
					const res = await player
						.chooseCardButton("箜声：观看这些牌，并可以使用其中一张", cards, 1)
						.set("ai", (button) => player.getUseValue(button.link))
						.forResult();
					const picked = res?.links?.[0];
					if (picked && player.hasUseTarget(picked)) {
						await player.chooseUseTarget(picked, true, false).forResult();
					}
					// 其余牌交给当前回合角色
					const rest = current.getExpansions("qunyou_kongsheng").slice();
					if (rest.length) await current.gain(rest, "gain2");
					if (!current.getExpansions("qunyou_kongsheng").length) current.removeSkill("qunyou_kongsheng_mark");
				},
			},
			// 扣置牌的标记：**牌背**（不显示牌面），markcount 显示数量。
			// ⚠️ 不进 group —— 牌是扣在「当前回合角色」身上的，由 content 手动 addSkill
			mark: {
				charlotte: true,
				sub: true,
				mark: true,
				marktext: "箜",
				intro: {
					name: "箜声",
					content: (storage, player) => `武将牌上扣置了 ${player.getExpansions("qunyou_kongsheng").length} 张牌（牌背）`,
					markcount: (storage, player) => player.getExpansions("qunyou_kongsheng").length,
				},
			},
		},
		// 触发技的发动意愿走顶层 check：扣置的是当前回合角色的牌，只对敌方回合值得发动
		check(event, player) {
			const current = _status.currentPhase;
			return Boolean(current && current != player && get.attitude(player, current) < 0);
		},
	},
// === 犷勇 ===
	// ==================== 犷勇：转换技，改此牌目标并夺取原目标各一张牌 ====================
	qunyou_guangyong: {
		audio: 2,
		mark: true,
		zhuanhuanji: true,
		marktext: "☯",
		// 时机用 useCardToTarget（成为目标时）——TRIGGER_REFERENCE 明确「改 card 用这个」；
		// 耽意用的 useCardToPlayered 已在目标结算阶段，改不动目标了。
		trigger: { player: "useCardToTarget" },
		filter(event, player) {
			// 每个目标都会派发一次，只在首个目标时询问一次
			if (!event.isFirstTarget || !player.isIn()) return false;
			// ② 状态需要有「上张有目标的牌」可指，否则该项无从执行
			if (player.storage.qunyou_guangyong && !lib.qunyouGuangyongLastTargets(player, event.getParent("useCard")).length) return false;
			return true;
		},
		async cost(event, trigger, player) {
			const state = Boolean(player.storage.qunyou_guangyong);
			const use = trigger.getParent("useCard");
			const to = state ? lib.qunyouGuangyongLastTargets(player, use) : [player];
			const names = to.map((target) => get.translation(target)).join("、");
			const res = await player
				.chooseBool(`犷勇：是否将此牌目标改为${names}？`)
				.set("ai", () => true)
				.forResult();
			event.result = res?.bool ? { bool: true, cost_data: { targets: to } } : { bool: false };
		},
		async content(event, trigger, player) {
			const use = trigger.getParent("useCard");
			// 原目标（改之前），用来「各获得一张牌」
			const origin = (use?.targets || trigger.targets || []).slice(0);
			const to = event.cost_data.targets || [];
			if (use) use.targets = to.slice(0);
			// 获得原目标中除你外所有目标的各一张牌（由你选）
			for (const target of origin) {
				if (target == player) continue;
				if (!player.isIn()) break;
				if (!target.isIn() || !target.countCards("he")) continue;
				await player.gainPlayerCard(target, "he", true);
			}
			// 若改后目标含你，你摸一张牌
			if (player.isIn() && to.includes(player)) await player.draw(1);
			// 转换状态：走引擎标准接口，☯ mark 才会跟着旋转
			player.changeZhuanhuanji("qunyou_guangyong");
		},
			intro: {
				// 转换技惯例文本：按 storage 显示当前状态那条；②状态额外列出「上张有目标的牌」的目标
				content(storage, player) {
					const head = storage
						? "转换技，当你使用牌指定目标时，你可以将此牌目标改为你使用的上张有目标的牌的所有目标，以获得原目标中除你外所有目标的各一张牌；若改后目标含你，你摸一张牌。"
						: "转换技，当你使用牌指定目标时，你可以将此牌目标改为你，以获得原目标中除你外所有目标的各一张牌；若改后目标含你，你摸一张牌。";
					if (!storage) return head;
					const list = lib.qunyouGuangyongLastTargets(player, null);
					const text = list.length ? list.map((target) => get.translation(target)).join("、") : "暂无";
					return `${head}<br>你使用的上张有目标的牌的目标：${text}`;
				},
			},
		ai: { result: { player: 1 } },
	},
	// === 滥奢 ===
	qunyou_lanshe: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			// 「使用手牌」：本次用牌有实体牌从手牌离开（转化牌的实体牌来自手牌也算）
			return player.hasHistory("lose", (evt) => {
				const evtx = evt.relatedEvent || evt.getParent();
				return evt.hs.length > 0 && evtx == event;
			});
		},
		async content(event, trigger, player) {
			const num = player.maxHp;
			if (num <= 0) return;
			// 牌堆顶的X张牌（X为你的体力上限，不足则全取）
			const cards = get.cards(num);
			if (!cards.length) return;
			player.$throw(cards);
			game.log(player, "弃置了牌堆顶的", cards);
			await game.cardsDiscard(cards);
			// 从弃牌堆中获得其中点数最大的一张（并列最大则全部获得）
			const maxNumber = Math.max(...cards.map((card) => get.number(card)));
			const gains = cards.filter((card) => get.number(card) === maxNumber);
			if (gains.length) {
				await player.gain(gains, "gain2");
			}
		},
	},
// === 连筹 ===
qunyou_lianchou: {
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		const X = _status.discarded.length;
		if (X <= 0) return false;
		const suits = new Set();
		player.getCards("h").forEach(c => suits.add(get.suit(c, player)));
		return suits.size === X;
	},
	async content(event, trigger, player) {
		const X = _status.discarded.length;
		await player.draw(player.countCards("h"));
		const skills = game.filterSkills(player.getStockSkills(true, true), player);
		const idx = X - 1;
		if (idx >= 0 && idx < skills.length) {
			player.refreshSkill(skills[idx]);
		}
	},
	ai: {
		order: 7,
		result: { player: 1 },
	},
},
// === 良姻 ===
	qunyou_liangyin: {
		audio: 2,
		// 「有牌移出或移回游戏时」——trigger/filter 照搬原生 olliangyin（character/shenhua.js:591-604）
		trigger: { global: ["loseAfter", "gainAfter", "addToExpansionAfter", "cardsGotoSpecialAfter", "loseAsyncAfter"] },
		filter(event, player) {
			// 移出游戏（进 special/storage 区）
			if (event.name == "lose" || event.name == "loseAsync") {
				return event.getlx !== false && event.toStorage == true;
			}
			if (event.name == "cardsGotoSpecial") return !event.notrigger;
			// 移回游戏（从 special/xs 区移回）
			if (event.name == "gain") {
				return game.hasPlayer((cur) => {
					const evt = event.getl(cur);
					return evt && (evt.xs?.length > 0 || evt.ss?.length > 0);
				});
			}
			// addToExpansion（置于武将牌上，用户确认算「移出游戏」）
			return true;
		},
		async cost(event, trigger, player) {
			const ctrl = await player
				.chooseControl(["令一名角色摸一张牌", "弃置一名角色一张牌", "cancel2"])
				.set("prompt", get.prompt("qunyou_liangyin"))
				.set("ai", () => "令一名角色摸一张牌")
				.forResult();
			if (!ctrl?.control || ctrl.control == "cancel2") return void (event.result = { bool: false });
			const draw = ctrl.control == "令一名角色摸一张牌";
			const res = await player
				.chooseTarget(draw ? "良姻：令一名角色摸一张牌" : "良姻：弃置一名角色一张牌", true, (card, me, target) => target.isIn())
				.set("ai", (target) => (draw ? 1 : -1) * get.attitude(player, target))
				.forResult();
			if (!res?.bool || !res.targets?.length) return void (event.result = { bool: false });
			event.result = { bool: true, cost_data: { draw, target: res.targets[0] } };
		},
		async content(event, trigger, player) {
			const { draw, target } = event.cost_data;
			if (!target?.isIn()) return;
			if (draw) {
				await target.draw(1);
			} else if (target.countDiscardableCards(player, "he") > 0) {
				await player.discardPlayerCard(target, "he", true, "良姻：弃置其一张牌");
			}
		},
		check(event, player) {
			return true;
		},
	},
	// === 聊伐 ===
	qunyou_liaofa: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "useCard" },
		filter(event, player) {
			// 普通锦囊：get.type 对延时锦囊返回 "delay"，天然排除
			return get.type(event.card) == "trick";
		},
		async content(event, trigger, player) {
			// 官方多重结算机制（fuyu 同款）：effectCount 增加，引擎在目标结算循环里 goto 重跑整牌结算
			trigger.effectCount++;
		},
	},
// === 灵玉 ===
	qunyou_lingyu: {
		audio: 2,
		trigger: { player: "useCard" },
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		filter(event, player) {
			return true
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("qunyou_lingyu"), "是否弃置一张牌发动灵玉？")
				.set("ai", () => {
                if (player.countCards("h") > 2) return true;
                // isCard 是属性不是函数；受伤判断用 isDamaged()
                if (get.name(trigger.card) === "sha" && trigger.targets && trigger.targets.some(t => t.isDamaged())) return true;
                return false;
            })
				.forResult();
			if (!result?.bool) {
				return;
			}
			const discardResult = await player
				.chooseToDiscard("灵玉：请选择要弃置的牌", 1, "he", true)
				.set("ai", (card) => {
					const player = _status.event.player;
					const blacks = player.getCards("h").filter(c => get.color(c, player) === "black").length;
					const reds = player.getCards("h").filter(c => get.color(c, player) === "red").length;
					const col = get.color(card, player);
					const bonus = col === "black" ? Math.max(0, blacks - reds) : Math.max(0, reds - blacks);
					return bonus + 6 - get.value(card);
				})
				.forResult();
			if (!discardResult?.bool || !discardResult.cards?.length) {
				return;
			}
			player.logSkill("qunyou_lingyu");
			const discardedCard = discardResult.cards[0];
        const color = get.color(discardedCard, player);
        
        const handCards = player.getCards("h");
        const usingCard = trigger.card;
        const otherHands = handCards.filter(c => c !== usingCard);
        let blackCount = 0, redCount = 0;
        for (let card of otherHands) {
            const c = get.color(card, player);
            if (c === "black") blackCount++;
            else if (c === "red") redCount++;
        }
        const isEqual = (blackCount === redCount);
        const extra = isEqual ? 1 : 0;

        if (color === "black") {
            trigger.baseDamage ??= 1;
            trigger.baseDamage += (1 + extra);
            game.log(trigger.card, "此牌效果", `#y+${1 + extra}`);
        } else if (color === "red") {
            await player.draw(1 + extra);
        }
		},
	},
// === 灵镇 ===
	qunyou_lingzhen: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return !player.hasSkill("qunyou_lingzhen_disabled");
		},
		async content(event, trigger, player) {
			const limit = lib.qunyou_lingzhen_limit(player, "qunyou_lingzhen");
			const used = await lib.qunyou_lingzhen_useLoop(player, "qunyou_lingzhen", limit);
			if (player.isIn()) {
				await player.draw();
			}
			if (used < limit && player.isIn()) {
				// 「本阶段此技能失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("qunyou_lingzhen_disabled", "qunyou_lingzhen");
				player.addTempSkill("qunyou_lingzhen_disabled", "phaseAfter");
			}
		},
		subSkill: {
			disabled: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_lingzhen_disabled");
				},
			},
		},
		ai: {
			order: 7,
			result: {
				player: 1,
			},
		},
	},
// === 灵震 ===
	qunyou_lingzhen2: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return !player.hasSkill("qunyou_lingzhen2_disabled");
		},
		async content(event, trigger, player) {
			const limit = lib.qunyou_lingzhen_limit(player, "qunyou_lingzhen2");
			await player.draw();
			const used = await lib.qunyou_lingzhen_useLoop(player, "qunyou_lingzhen2", limit);
			if (used < limit && player.isIn()) {
				// 「本阶段此技能失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("qunyou_lingzhen2_disabled", "qunyou_lingzhen2");
				player.addTempSkill("qunyou_lingzhen2_disabled", "phaseAfter");
			}
		},
		subSkill: {
			disabled: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_lingzhen2_disabled");
				},
			},
		},
		ai: {
			order: 7.1,
			result: {
				player: 1,
			},
		},
	},
	// === 令智 ===
	qunyou_lingzhi: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "gainBegin" },
		filter(event, player) {
			if (!event.cards || event.cards.length <= 1) return false;
			const hand = player.countCards("h");
			if (hand <= player.maxHp && hand <= player.getHandcardLimit()) {
				return false;
			}
			return player.canMoveCard() || player.countCards("he") > 0;
		},
		async content(event, trigger, player) {
			const options = [];
			if (player.canMoveCard()) {
				options.push("移动场上的一张牌");
			}
            if (player.countCards("he") > 0) {
			options.push("分配一张你的牌给其他角色");
		    }
			if (!options.length) {
				return;
			}
			let choice = options[0];
			if (options.length > 1) {
				const ctrl = await player
					.chooseControl(options)
					.set("prompt", "令智：请选择一项")
					.set("ai", () => options[0])
					.forResult();
				choice = ctrl.control ?? choice;
			}
			if (choice === "移动场上的一张牌") {
				await player.moveCard(true, "令智：请移动场上的一张牌");
			} else {
				const cardResult = await player
					.chooseCard("he", 1, true)
					.set("prompt", "令智：请选择要分配的一张牌")
					.set("ai", card => 8 - get.value(card))
					.forResult();
				if (!cardResult?.cards?.length) {
					return;
				}
				const card = cardResult.cards[0];
				const targetResult = await player
					.chooseTarget(true, "令智：请选择要分配" + get.translation(card) + "的目标（其他角色）", (card2, player2, target) => target !== player && target.isIn())
					.set("ai", target => {
						const player2 = get.player();
						return get.value(card, target) * get.attitude(player2, target);
					})
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) {
					return;
				}
				await player.give(card, targetResult.targets[0]);
			}
		},
	},
// === 龙绝 ===
	qunyou_longjue: {
		audio: 2,
		chargeSkill: 7,
		enable: ["chooseToUse", "chooseToRespond"],
		usable(skill, player) {
			return Math.max(0, player.maxHp - 1);
		},
		init(player) {
			if (!player.countMark("charge")) {
				player.addMark("charge", 1, false);
			}
		},
		filter(event, player) {
			if (!player.countCharge() || !qunyou_longjue_remaining(player)) {
				return false;
			}
			return qunyou_longjue_vcards(event, player).length > 0;
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("龙绝：视为使用或打出一张基本牌", [qunyou_longjue_vcards(event, player), "vcard"], "hidden");
			},
			check(button) {
				const player = _status.event.player;
				const card = { name: button.link[2], nature: button.link[3], isCard: true };
				if (_status.event.getParent()?.type !== "phase") {
					return 1;
				}
				return player.getUseValue(card, null, true);
			},
			backup(links) {
				return {
					audio: "qunyou_longjue",
					sourceSkill: "qunyou_longjue",
					viewAs: {
						name: links[0][2],
						nature: links[0][3],
						isCard: true,
					},
					filterCard: () => false,
					selectCard: -1,
					popname: true,
					precontent(event, trigger, player) {
						player.removeCharge();
					},
				};
			},
			prompt(links) {
				return `龙绝：消耗1点蓄力点，视为使用或打出【${get.translation({ name: links[0][2], nature: links[0][3] })}】`;
			},
		},
		hiddenCard(player, name) {
			if (get.type(name) !== "basic" || !player.countCharge() || !qunyou_longjue_remaining(player)) {
				return false;
			}
			return true;
		},
		group: ["qunyou_longjue_charge", "qunyou_longjue_bonus"],
		ai: {
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag) {
				if (tag === "respondSha") {
					return lib.skill.qunyou_longjue.hiddenCard(player, "sha");
				}
				if (tag === "respondShan") {
					return lib.skill.qunyou_longjue.hiddenCard(player, "shan");
				}
				if (tag === "save") {
					return lib.skill.qunyou_longjue.hiddenCard(player, "tao");
				}
				return false;
			},
			order: 9,
			result: {
				player(player) {
					if (_status.event.dying) {
						return get.attitude(player, _status.event.dying);
					}
					return 1;
				},
			},
		},
		subSkill: {
			backup: {},
			charge: {
				audio: "qunyou_longjue",
				trigger: { player: "changeHp" },
				forced: true,
				filter(event, player) {
					return player.countCharge(true) > 0;
				},
				content(event, trigger, player) {
					player.addCharge();
				},
			},
			bonus: {
				audio: "qunyou_longjue",
				trigger: { player: "useCard" },
				forced: true,
				filter(event, player) {
					return (
						qunyou_longjue_isFull(player) &&
						get.type(event.card, player, false) === "basic" &&
						(get.tag(event.card, "damage") > 0 || get.tag(event.card, "recover") > 0)
					);
				},
				content(event, trigger, player) {
					trigger.baseDamage ??= 1;
					trigger.baseDamage++;
				},
			},
		},
	},
// === 龙辔 ===
// 锁定技：手牌数名次对应跳过哪个主要阶段（第五→判定、第四→摸牌、第三→出牌、第二→弃牌），每次跳过令一名角色摸一张牌。
// 名次能否达成只取决于角色数（含离场者），某一档永不可达后，对应阶段本局额外执行一次作为补偿。
	qunyou_longpei: {
		audio: 2,
		locked: true,
		forced: true,
		mark: true,
		marktext: "辔",
		group: ["qunyou_longpei_track", "qunyou_longpei_again"],
		init(player) {
			if (!Array.isArray(player.storage.qunyou_longpei_extra)) {
				player.storage.qunyou_longpei_extra = [];
			}
		},
		intro: {
			name: "龙辔",
			content(storage, player) {
				return lib.qunyouLongpeiStateText(player);
			},
		},
		trigger: { player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"] },
		filter(event, player) {
			const rank = lib.qunyouLongpeiRanks[event.name];
			return rank != null && lib.qunyouLongpeiRank(player) === rank;
		},
		async content(event, trigger, player) {
			// phaseXBefore 的宿主事件就是该阶段事件本体，cancel 即跳过此阶段
			trigger.cancel();
			game.log(player, "跳过了", lib.qunyouLongpeiPhaseText[trigger.name]);
			const result = await player
				.chooseTarget(get.prompt("qunyou_longpei"), "龙辔：令一名角色摸一张牌", true)
				.set("ai", (target) => get.attitude(player, target))
				.forResult();
			const target = result?.targets?.[0];
			if (target?.isIn()) {
				await target.draw(1);
			}
		},
		onremove(player) {
			delete player.storage.qunyou_longpei_extra;
		},
		subSkill: {
			// 开局与每次有人死亡后各查一次：把本局永不可达的档位永久锁进 extra
			track: {
				name: "龙辔",
				audio: "qunyou_longpei",
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: ["gameStart", "dieAfter"] },
				content(event, trigger, player) {
					const extra = player.storage.qunyou_longpei_extra || [];
					let changed = false;
					for (const phase of lib.qunyouLongpeiPhases) {
						if (extra.includes(phase) || !lib.qunyouLongpeiImpossible(lib.qunyouLongpeiRanks[phase])) {
							continue;
						}
						extra.push(phase);
						changed = true;
					}
					player.storage.qunyou_longpei_extra = extra;
					if (changed) {
						player.updateMarks("qunyou_longpei");
					}
				},
			},
			// 每个回合：已锁定为永不可达的阶段正常结束后，紧接着再执行一次
			again: {
				name: "龙辔",
				audio: "qunyou_longpei",
				forced: true,
				silent: true,
				popup: false,
				trigger: { player: ["phaseJudgeAfter", "phaseDrawAfter", "phaseUseAfter", "phaseDiscardAfter"] },
				filter(event, player) {
					if (event._extraPhaseReason == "qunyou_longpei") return false;
					if (!(player.storage.qunyou_longpei_extra || []).includes(event.name)) return false;
					const evt = event.getParent("phase");
					if (evt?.name != "phase" || !Array.isArray(evt.phaseList)) return false;
					// 本回合该阶段已排过补偿（phaseList 每回合独立）→ 不重复插入
					return !evt.phaseList.includes(`${event.name}|qunyou_longpei`);
				},
				content(event, trigger, player) {
					const evt = trigger.getParent("phase");
					if (evt?.name != "phase" || !Array.isArray(evt.phaseList) || typeof trigger.phaseIndex != "number") {
						return;
					}
					evt.phaseList.splice(trigger.phaseIndex + 1, 0, `${trigger.name}|qunyou_longpei`);
				},
			},
		},
	},
// === 龙威 ===
	qunyou_longwei: {
		audio: 2,
		// 与你距离不大于1的角色需要使用或打出基本牌时（仅响应类：杀→闪、南蛮/决斗→杀、万箭→闪、濒死→桃/酒）
		trigger: { global: ["chooseToUseBegin", "chooseToRespondBegin"] },
		filter(event, player) {
			if (event.player == player) return false;
			if (player.hasSkill("qunyou_longwei_used")) return false;
			if (get.distance(player, event.player) > 1) return false;
			if (!player.countCards("hes")) return false;
			if (!lib.skill.qunyou_longwei.isValidAsk(event)) return false;
			return lib.skill.qunyou_longwei.getVcards(event, player).length > 0;
		},
		// 只认「需要使用/打出基本牌」的响应窗口，**排除出牌阶段的空闲用牌时段**（event.type == "phase"）：
		//   · 杀指定目标后需使用【闪】 → chooseToUse，type = "respondShan"（card/standard.js:161-162）
		//   · 濒死需使用【桃】/【酒】 → chooseToUse，type = "dying"（content.js:72）
		//   · 响应【南蛮入侵】/【决斗】打出【杀】、【万箭齐发】打出【闪】 → chooseToRespond（standard.js:1253/1602/2027）
		//   · 借刀杀人类「被要求使用【杀】」 → chooseToUse 带 respondTo（standard.js:2809）
		isValidAsk(event) {
			if (event.name == "chooseToRespond") return true;
			if (event.name != "chooseToUse") return false;
			if (event.type == "respondShan" || event.type == "dying") return true;
			// 「响应某张牌」的询问带 respondTo；出牌阶段空闲用牌既无 respondTo、type 又是 "phase"，双重排除
			return Boolean(event.respondTo) && event.type != "phase";
		},
		// 该询问需要哪些基本牌（用 event.filterCard 判定，同原生济乡 jsrg.js:8139）
		getVcards(event, player) {
			return get.inpileVCardList((info) => {
				if (info[0] != "basic") return false;
				return event.filterCard({ name: info[2], nature: info[3] }, event.player, event);
			});
		},
		async cost(event, trigger, player) {
			const list = lib.skill.qunyou_longwei.getVcards(trigger, player);
			if (!list.length) return void (event.result = { bool: false });
			const reason = trigger.name == "chooseToUse" ? "使用" : "打出";
			let link;
			if (list.length == 1) {
				link = list[0];
			} else {
				const pick = await player
					.chooseButton([
						`###${get.prompt("qunyou_longwei", trigger.player)}###<div class="text center">${get.translation(trigger.player)}需要${reason}一张基本牌，是否${reason}之？</div>`,
						[list, "vcard"],
					])
					.set("ai", () => Math.random() + 1)
					.forResult();
				if (!pick?.bool || !pick.links?.length) return void (event.result = { bool: false });
				link = pick.links[0];
			}
			const name = link[2],
				nature = link[3];
			const vcard = { name, nature, isCard: true };
			const next = player.chooseCardTarget({
				prompt: get.prompt("qunyou_longwei", trigger.player),
				prompt2: `将一张牌当【${get.translation(name)}】${reason}，然后你可以弃置攻击范围内一名角色的一张牌，若为装备牌则你可以使用之。`,
				filterCard: () => true,
				position: "hes",
				selectCard: 1,
				ai1(card) {
					return 6 - get.value(card);
				},
				_get_card: vcard,
			});
			// 转接原询问的目标限制（如濒死求桃的 filterTarget）——同原生济乡 jsrg.js:8209-8227
			for (const key of ["filterTarget", "selectTarget", "ai2"]) delete next[key];
			for (const key in trigger) {
				if (!(key in next)) next[key] = trigger[key];
			}
			if (typeof trigger.filterTarget == "function" || trigger.selectTarget != null) {
				next.filterTargetx = trigger.filterTarget || (() => false);
				next.filterTarget = function (card2, player2, target) {
					card2 = _status.event._get_card;
					player2 = _status.event.getTrigger().player;
					return this.filterTargetx.apply(this, arguments);
				};
				if (typeof next.selectTarget != "number" && typeof next.selectTarget != "function" && get.itemtype(next.selectTarget) != "select") {
					next.selectTarget = 1;
				}
			} else {
				delete next.filterTarget;
				next.selectTarget = 0;
			}
			const result = await next.forResult();
			if (!result?.bool || !result.cards?.length) return void (event.result = { bool: false });
			event.result = { bool: true, cost_data: { card: result.cards[0], name, nature, targets: result.targets || [] } };
		},
		logTarget: "player",
		async content(event, trigger, player) {
			const { card, name, nature, targets } = event.cost_data;
			if (!card) return;
			// 每回合限一次（随当前回合结束清除）
			player.addTempSkill("qunyou_longwei_used", { global: "phaseAfter" });
			// 这张牌本身当作所需的基本牌，由被帮助的角色使用/打出
			// skill 标记：【冲阵】据此判定「龙威令他人使用/打出基本牌」
			trigger.untrigger();
			trigger.set("responded", true);
			const result = { bool: true, cards: [card], card: get.autoViewAs({ name, nature }, [card]), skill: "qunyou_longwei" };
			if (targets.length) result.targets = targets;
			trigger.result = result;
			// 后续：你可以弃置攻击范围内一名角色的一张牌，若为装备牌则你可以使用之
			await lib.skill.qunyou_longwei.followUp(player);
		},
		async followUp(player) {
			if (!player.isIn()) return;
			if (!game.hasPlayer((target) => target.isIn() && player.inRange(target))) return;
			const result = await player
				.chooseTarget("龙威：你可以弃置攻击范围内一名角色的一张牌", (card, me, target) => target.isIn() && me.inRange(target))
				.forResult();
			if (!result?.bool || !result.targets?.length) return;
			const target = result.targets[0];
			if (!target.isIn()) return;
			const discard = await player.discardPlayerCard(target, "he", true, "龙威：弃置其一张牌").forResult();
			if (!discard?.bool || !discard.cards?.length) return;
			const card = discard.cards[0];
			if (get.type(card) != "equip") return;
			await player.chooseUseTarget(card).set("prompt", "龙威：是否使用此装备牌？");
		},
		subSkill: {
			used: { charlotte: true },
		},
		check(event, player) {
			return get.attitude(player, event.player) > 0;
		},
	},
// === 屡战 ===
	qunyou_luzhan: {
		audio: 2,
		ai: {
			order: 7,
			result: { player: 1 },
		},
		enable: "chooseToUse",
		hiddenCard(player, name) {
			if (name === "juedou") {
				return player.countCards("hs", card => get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay") > 0;
			}
			if (name === "jiu") {
				return player.countCards("hs", card => card.name === "sha") > 0;
			}
			return false;
		},
		filter(event, player) {
			const list = [];
			if (player.countCards("hs", card => get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay")) {
				list.push({ name: "juedou", isCard: true, storage: { qunyou_luzhan: true, qunyou_luzhan_as: "juedou" } });
			}
			if (player.countCards("hs", card => card.name === "sha")) {
				list.push({ name: "jiu", isCard: true, storage: { qunyou_luzhan: true, qunyou_luzhan_as: "jiu" } });
			}
			return list.some(card => event.filterCard(card, player, event));
		},
		chooseButton: {
			dialog(event, player) {
				const list = [];
				if (player.countCards("hs", card => get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay") > 0) {
					list.push(["锦囊", "", "juedou"]);
				}
				if (player.countCards("hs", card => card.name === "sha") > 0) {
					list.push(["基本", "", "jiu"]);
				}
				return ui.create.dialog("屡战", [list, "vcard"], "hidden");
			},
			filter(button, player) {
				const evt = get.event().getParent();
				const link = button.link;
				return evt.filterCard(get.autoViewAs({ name: link[2], nature: link[3], storage: { qunyou_luzhan: true, qunyou_luzhan_as: link[2] } }, "unsure"), player, evt);
			},
			check(button) {
				const link = button.link;
				return get.player().getUseValue(get.autoViewAs({ name: link[2], nature: link[3] }, "unsure"));
			},
			backup(links) {
				const name = links[0][2];
				const nature = links[0][3];
				return {
					audio: "qunyou_luzhan",
					popname: true,
					position: "hs",
filterCard(card) {
					if (name === "juedou") {
						return get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay";
					}
					return card.name === "sha";
				},
					check(card) {
						return 7 - get.value(card);
					},
					viewAs: {
						name,
						nature,
						isCard: true,
						storage: { qunyou_luzhan: true, qunyou_luzhan_as: name },
					},
				};
			},
			prompt(links) {
				return "将一张手牌当做" + (get.translation(links[0][3]) || "") + get.translation(links[0][2]) + "使用";
			},
		},
		group: ["qunyou_luzhan_duel_window", "qunyou_luzhan_jiu_window"],
		subSkill: {
			duel_window: {
				charlotte: true,
				trigger: { player: "useCard1" },
				forced: true,
				popup: false,
				filter(event, player) {
					return event.card?.storage?.qunyou_luzhan_as === "juedou";
				},
				content(event, trigger, player) {
					player.storage.qunyou_luzhan_duel_card = trigger.card;
					player.addSkill("qunyou_luzhan_duel_state");
				},
				sub: true,
			},
			duel_state: {
				charlotte: true,
				mark: true,
				marktext: "战",
				intro: {
					content: "当前这张【决斗】结算结束前，手牌中的【杀】视为【酒】",
				},
				mod: {
					cardname(card) {
						if (get.position(card) !== "h") {
							return;
						}
						if (card.name === "sha") {
							return "jiu";
						}
					},
					cardnature(card) {
						if (get.position(card) !== "h") {
							return;
						}
						if (card.name === "sha") {
							return false;
						}
					},
				},
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				filter(event, player) {
					return player.storage.qunyou_luzhan_duel_card === event.card;
				},
				content(event, trigger, player) {
					delete player.storage.qunyou_luzhan_duel_card;
					player.removeSkill("qunyou_luzhan_duel_state");
				},
				onremove(player) {
					delete player.storage.qunyou_luzhan_duel_card;
				},
				sub: true,
			},
			jiu_window: {
				charlotte: true,
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				filter(event, player) {
					return event.card?.storage?.qunyou_luzhan_as === "jiu" && player.hasSkill("jiu");
				},
				content(event, trigger, player) {
					player.addSkill("qunyou_luzhan_jiu_state");
				},
				sub: true,
			},
			jiu_state: {
				charlotte: true,
				mark: true,
				marktext: "战",
				intro: {
					content: "酒状态结束前，手牌中的锦囊牌视为【决斗】",
				},
				mod: {
					cardname(card) {
						if (get.position(card) !== "h") {
							return;
						}
						if (get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay") {
							return "juedou";
						}
					},
					cardnature(card) {
						if (get.position(card) !== "h") {
							return;
						}
						if (get.type(card, null, false) === "trick" || get.type(card, null, false) === "delay") {
							return false;
						}
					},
				},
				trigger: { player: "useCardAfter", global: "phaseAfter" },
				forced: true,
				popup: false,
				filter(event, player) {
					return !player.hasSkill("jiu");
				},
				content(event, trigger, player) {
					player.removeSkill("qunyou_luzhan_jiu_state");
				},
				sub: true,
			},
		},
	},
// === 蠻服 ===
// 锁定技，回合内每种花色限一次，有角色的牌不因使用置入弃牌堆后，你获得其中一种花色的牌，
// 若为红桃，你回复1点体力。
// 入口参考原生「宽济」twkuanji / 「沦佚」clanlunyi；"不因使用"判定参考原生「诱言」youyan。
	qunyou_manfu: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { global: ["loseAfter", "cardsDiscardAfter"] },
		filter(event, player) {
			// 回合内：仅当前回合角色为你时才发动
			if (_status.currentPhase !== player) return false;
			const cards = lib.qunyou_manfu_discardCards(event);
			if (!cards.length) return false;
			return lib.qunyou_manfu_availableSuits(player, cards).length > 0;
		},
		async content(event, trigger, player) {
			const cards = lib.qunyou_manfu_discardCards(trigger);
			const suits = lib.qunyou_manfu_availableSuits(player, cards);
			if (!suits.length) return;
			const groups = {};
			for (const card of cards) {
				const suit = get.suit(card, false);
				if (!suits.includes(suit)) continue;
				(groups[suit] = groups[suit] || []).push(card);
			}
			let suit = suits[0];
			if (suits.length > 1) {
				const result = await player
					.chooseControl(suits)
					.set("prompt", "蠻服：选择获得其中一种花色的牌")
					.set("ai", () => {
						const { player: me, suits: list, groups: map } = get.event();
						if (me.isDamaged() && map.heart) return "heart";
						return list.slice().sort((a, b) => map[b].length - map[a].length)[0];
					})
					.set("suits", suits)
					.set("groups", groups)
					.forResult();
				if (result.control && suits.includes(result.control)) suit = result.control;
			}
			const gain = groups[suit] || [];
			if (!gain.length) return;
			player.storage.qunyou_manfu_used = (player.storage.qunyou_manfu_used || []).concat([suit]);
			await player.gain(gain, "gain2");
			if (player.isIn() && suit === "heart") {
				await player.recover(1);
			}
		},
		group: ["qunyou_manfu_reset"],
		subSkill: {
			// "本回合"清空：每回合开始时重置已用花色
			reset: {
				charlotte: true,
				trigger: { global: "phaseBeginStart" },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					delete player.storage.qunyou_manfu_used;
				},
			},
		},
	},
	// === 莽战 ===
	qunyou_mangzhan: {
		audio: 2,
		trigger: {
			player: ["chooseToRespondAfter", "chooseToUseAfter", "chooseToRespondBegin", "chooseToUseBegin"],
			target: "shaDamage",
			global: "_wuxieAfter",
		},
		forced: true,
		filter(event, player, name) {
			if (name === "shaDamage") {
				const shaEvent = event._trigger || event.getTrigger?.() || event;
				if (shaEvent.directHit || shaEvent.directHit2) return false;
				if (shaEvent.qunyou_mangzhan_counted) return false;
				const responded = game.hasGlobalHistory("everything", (evt) => {
					return evt.triggername === "shaMiss" && evt._trigger === shaEvent && evt._result?.bool && evt._result.result === "shaned";
				});
				return !responded;
			}
			if (name === "chooseToRespondBegin" || name === "chooseToUseBegin") {
				if (name === "chooseToUseBegin" && event.type !== "wuxie") return false;
				if (event.name === "chooseToRespond") {
					return player.hasCard((card) => event.filterCard(card, player, event) && lib.filter.cardRespondable(card, player, event), "hs");
				}
				return player.hasCard((card) => event.filterCard(card, player, event), "hs");
			}
			if (event.name == "chooseToUse" && event.type == "wuxie") return false;
			if (event.name == "_wuxie") {
				const directHit = event._trigger?.getParent()?.directHit;
				if (directHit?.length && directHit.includes(player)) return false;
				if (event.wuxieresult && event.wuxieresult == player) return false;
				return true;
			}
			return event.respondTo && !event.result.bool;
		},
		async content(event, trigger, player) {
			const name = event.triggername;
			if (name === "chooseToRespondBegin" || name === "chooseToUseBegin") {
				trigger.set("forced", true);
				return;
			}
			if (name === "chooseToUseAfter" && event.type === "respondShan") {
				const parent = event.getParent();
				if (parent?.name === "sha") {
					parent.qunyou_mangzhan_counted = true;
				}
			}
			player.addTempSkill("qunyou_mangzhan_c", "phaseAfter");
			player.addMark("qunyou_mangzhan", 1);
			if (player.countMark("qunyou_mangzhan") === player.getHp()) {
				await player.draw(player.getHp());
			}
		},
		intro: { content: "mark", name2: "莽" },
		marktext: "莽",
		subSkill: {
			c: {
				charlotte: true,
				onremove(player) {
					player.removeMark("qunyou_mangzhan", player.countMark("qunyou_mangzhan"));
				},
			},
		},
	},
// === 明策 ===
	qunyou_mingce: {
		audio: 2,
		group: ["qunyou_mingce_target", "qunyou_mingce_clear"],
		enable: "chooseToUse",
		hiddenCard(player, name) {
			return lib.inpile.includes(name) && get.type(name) == "trick" && !(player.storage.qunyou_mingce_used || []).includes(name) && player.hasCard((card) => !get.is.shownCard(card), "h");
		},
		filter(event, player) {
			// 印牌条件：有牌可明置（与其他普通锦囊牌一致，无懈同款）；候选限本回合未以此法使用过的普通锦囊
			if (!player.hasCard((card) => !get.is.shownCard(card), "h")) return false;
			const used = player.storage.qunyou_mingce_used || [];
			return get.inpile("trick").some((name) => !used.includes(name) && event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event));
		},
		chooseButton: {
			dialog(event, player) {
				// 候选以当前用牌请求探测：出牌阶段=全部普通锦囊（无懈不可主动使用，自动排除）；限本回合未以此法使用过
				const used = player.storage.qunyou_mingce_used || [];
				const tricks = get.inpile("trick").filter((name) => !used.includes(name) && event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event));
				return ui.create.dialog("明策：视为使用一张普通锦囊牌", [tricks.map((name) => ["trick", "", name]), "vcard"]);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				const player = get.player();
				return player.getUseValue(get.autoViewAs({ name: button.link[2], isCard: true }), null, true);
			},
			backup(links, player) {
				return {
					audio: "qunyou_mingce",
					filterCard: () => false,
					selectCard: 0,
					viewAs: { name: links[0][2], isCard: true },
					log: false,
					async precontent(event, trigger, player) {
						player.logSkill("qunyou_mingce");
						await lib.skill.qunyou_mingce.mingzhi(player);
						// 记入本回合已用牌名（clear 子技能于下回合开始时清空）
						(player.storage.qunyou_mingce_used ??= []).push(links[0][2]);
					},
				};
			},
			prompt(links) {
				return "明策：明置一种类型的所有牌，视为使用一张【" + get.translation(links[0][2]) + "】";
			},
		},
		// 明置一种类型的所有手牌（主动印牌与无懈接口共用）
		async mingzhi(player) {
			const typeNames = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
			const available = ["basic", "trick", "equip"].filter(
				(type) =>
					player.countCards("h", (card) => {
						if (get.is.shownCard(card)) return false;
						const t = get.type(card);
						return (t == "delay" ? "trick" : t) == type;
					}) > 0
			);
			if (!available.length) return;
			let chosenType;
			if (available.length == 1) {
				chosenType = available[0];
			} else {
				const result = await player
					.chooseControl(available.map((type) => typeNames[type]))
					.set("prompt", "明策：选择一种类型，明置手牌中该类型的所有牌")
					.set("ai", () => {
						// 优先并入已明置的类别（不扩大明置集合），其次装备→锦囊→基本
						const shown = new Set(
							player.getShownCards().map((card) => {
								const t = get.type(card);
								return t == "delay" ? "trick" : t;
							})
						);
						for (const type of ["equip", "trick", "basic"]) {
							if (shown.has(type) && available.includes(type)) return typeNames[type];
						}
						for (const type of ["equip", "trick", "basic"]) {
							if (available.includes(type)) return typeNames[type];
						}
						return 0;
					})
					.forResult();
				if (!result?.control) return;
				chosenType = Object.keys(typeNames).find((key) => typeNames[key] === result.control);
			}
			const cards = player.getCards("h", (card) => {
				if (get.is.shownCard(card)) return false;
				const t = get.type(card);
				return (t == "delay" ? "trick" : t) == chosenType;
			});
			if (!cards.length) return;
			await player.addShownCards(cards, "visible_qunyou_mingce");
		},
		mod: {
			cardUsable(card, player) {
				const list = get.itemtype(card) == "card" ? [card] : card.cards || [];
				if (list.some((c) => c.hasGaintag && get.is.shownCard(c))) return Infinity;
			},
			targetInRange(card, player) {
				const list = get.itemtype(card) == "card" ? [card] : card.cards || [];
				if (list.some((c) => c.hasGaintag && get.is.shownCard(c))) return true;
			},
		},
		ai: {
			order: 5,
			result: { player: 1 },
		},
		subSkill: {
			clear: {
				// 本回合以此法使用过的锦囊名记录，回合开始时清空
				name: "明策",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseBeginStart" },
				filter(event, player) {
					return (player.storage.qunyou_mingce_used || []).length > 0;
				},
				content(event, trigger, player) {
					delete player.storage.qunyou_mingce_used;
				},
			},
			target: {
				name: "明策",
				audio: "qunyou_mingce",
				charlotte: true,
				trigger: { target: "useCardToTarget" },
				forced: true,
				filter(event, player) {
					return player.hasShownCards();
				},
				async content(event, trigger, player) {
					const category = (card) => {
						const t = get.type(card);
						return t == "delay" ? "trick" : t;
					};
					const revealed = player.getShownCards();
					if (!revealed.length) return;
					const matched = revealed.some((card) => category(card) == category(trigger.card));
					if (matched) {
						await player.loseHp();
					} else if (player.isDamaged()) {
						await player.recover();
					}
				},
			},
		},
	},
// === 观海 ===
	qunyou_guanhai: {
		audio: 2,
		trigger: { player: "phaseJieshu" },
		direct: true,
		mark: true,
		marktext: "海",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_guanhai_count)) player.storage.qunyou_guanhai_count = 0;
		},
		intro: {
			name: "观海",
			markcount(storage, player) {
				return player.storage.qunyou_guanhai_count || 0;
			},
			content(storage, player) {
				return `已发动过${player.storage.qunyou_guanhai_count || 0}次`;
			},
		},
		filter(event, player) {
			return ui.cardPile.hasChildNodes() || ui.discardPile.hasChildNodes();
		},
		async content(event, trigger, player) {
			const X = (player.storage.qunyou_guanhai_count || 0) + 1;
			const bool = await player
				.chooseBool(`观海：是否发动？（观看牌堆顶${get.cnNumber(X)}张牌，获得其中一种颜色的牌）`)
				.set("ai", () => true)
				.forResult();
			if (!bool?.bool) return;
			player.logSkill("qunyou_guanhai");
			player.storage.qunyou_guanhai_count = X;
			const num = Math.min(X, Math.max(1, ui.cardPile.childElementCount));
			const cards = get.cards(num, true);
			if (!cards.length) return;
			await player.viewCards("观海：观看牌堆顶的牌", cards);
			const avail = ["red", "black"].filter((color) => cards.some((card) => get.color(card) == color));
			const list = avail.length ? avail : ["red", "black"];
			let color = avail[0];
			// 只有一种颜色时跳过选择，直接获得
			if (list.length > 1) {
				const result = await player
					.chooseControl(list)
					.set("prompt", "观海：选择一种颜色的牌获得")
					.set(
						"choiceList",
						list.map((color) => {
							const gains = cards.filter((card) => get.color(card) == color);
							return `${get.translation(color)}：${gains.length ? get.translation(gains) : "无"}`;
						}),
					)
					.set("ai", () => {
						const controls = get.event().controls.slice();
						const value = (color) => cards.filter((card) => get.color(card) == color).reduce((sum, card) => sum + get.value(card, player), 0);
						controls.sort((a, b) => value(b) - value(a));
						return controls[0];
					})
					.forResult();
				color = result?.control;
			}
			const gains = cards.filter((card) => get.color(card) == color);
			if (gains.length) await player.gain(gains, "gain2");
			player.updateMarks("qunyou_guanhai");
		},
	},
// === 慨歌 ===
	qunyou_kaige: {
		audio: 2,
		trigger: { global: "damageEnd" },
		usable: 1,
		filter(event, player) {
			return event.source && event.source != player && event.player;
		},
		logTarget: "source",
		check(event, player) {
			const damaged = event.player;
			if (!damaged || !damaged.isAlive() || get.attitude(player, damaged) <= 0) return false;
			const source = event.source;
			const mine = Math.max(player.countCards("h", (card) => get.color(card) == "red"), player.countCards("h", (card) => get.color(card) == "black"));
			const theirs = Math.max(source.countCards("h", (card) => get.color(card) == "red"), source.countCards("h", (card) => get.color(card) == "black"));
			return mine >= theirs;
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			const damaged = trigger.player;
			const pick = async (target, isOwner) => {
				const avail = ["red", "black"].filter((color) => target.countCards("h", (card) => get.color(card) == color) > 0);
				const list = avail.length ? avail : ["red", "black"];
				const result = await target
					.chooseControl(list)
					.set("prompt", "慨歌：选择一种颜色的手牌弃置")
					.set(
						"choiceList",
						list.map((color) => {
							const cards = target.getCards("h", (card) => get.color(card) == color);
							return `${get.translation(color)}：${cards.length ? get.translation(cards) : "无"}`;
						}),
					)
					.set("qunyou_kaige_damaged", damaged)
					.set("ai", () => {
						const controls = get.event().controls.slice();
						controls.sort((a, b) => target.countCards("h", (card) => get.color(card) == b) - target.countCards("h", (card) => get.color(card) == a));
						// 发动者想促成回血 → 弃得越多越好；伤害来源则看与受伤角色的关系
						if (isOwner) return controls[0];
						const damaged2 = get.event().qunyou_kaige_damaged;
						const wantHeal = damaged2 && get.attitude(target, damaged2) > 0;
						return wantHeal ? controls[controls.length - 1] : controls[0];
					})
					.forResult();
				return result?.control || list[0];
			};
			const myColor = await pick(player, true);
			const srcColor = await pick(source, false);
			const myCards = player.getCards("h", (card) => get.color(card) == myColor);
			const srcCards = source.getCards("h", (card) => get.color(card) == srcColor);
			game.log(player, "与", source, "各弃置了一种颜色的手牌", `（${myCards.length} 比 ${srcCards.length}）`);
			if (myCards.length) await player.discard(myCards);
			if (srcCards.length) await source.discard(srcCards);
			if (myCards.length >= srcCards.length && damaged.isAlive()) await damaged.recover();
		},
	},
// === 壮心 ===
	qunyou_zhuangxin: {
		audio: 2,
		locked: true,
		init(player, skill) {
			lib.skill.qunyou_zhuangxin.update(player);
		},
		onremove(player, skill) {
			player.removeAdditionalSkill(skill);
		},
		update(player) {
			const cards = player.getCards("h");
			let target;
			if (cards.length && cards.every((card) => get.color(card) == "red")) target = "spolxixiang";
			else if (cards.length && cards.every((card) => get.color(card) == "black")) target = "spolzhubei";
			else target = "rejianxiong";
			const cur = player.additionalSkills.qunyou_zhuangxin;
			if (Array.isArray(cur) && cur.length == 1 && cur[0] == target) return;
			player.addAdditionalSkill("qunyou_zhuangxin", target);
			game.log(player, "视为拥有", "#g【" + get.translation(target) + "】");
		},
		group: ["qunyou_zhuangxin_change"],
		subSkill: {
			change: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: ["loseAfter", "gainAfter", "phaseBegin", "phaseEnd"], global: ["loseAsyncAfter"] },
				content(event, trigger, player) {
					lib.skill.qunyou_zhuangxin.update(player);
				},
			},
		},
	},
// === 翩仪 ===
	qunyou_pianyi: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer(
				(target) =>
					target.isIn() &&
					target.countCards("h") > 0 &&
					!player.getStorage("qunyou_pianyi_targets").includes(target),
			);
		},
		filterTarget(card, player, target) {
			return (
				target.isIn() &&
				target.countCards("h") > 0 &&
				!player.getStorage("qunyou_pianyi_targets").includes(target)
			);
		},
		async content(event, trigger, player) {
			const target = event.target;
			player.markAuto("qunyou_pianyi_targets", [target]);
			player.addTempSkill("qunyou_pianyi_clear", "phaseAfter");
			player.logSkill("qunyou_pianyi", target);

			const handCards = target.getCards("h");
			if (!handCards.length) return;

			const spades = handCards.filter((c) => get.suit(c, target) === "spade");
			const nonSpades = handCards.filter((c) => get.suit(c, target) !== "spade");

			// 将所有手牌当一张【酒】使用（转化牌）
			const vcard = get.autoViewAs({ name: "jiu" }, handCards);
			await target.useCard(vcard, handCards, target);

			// 两项选择
			const drawOption = `摸${nonSpades.length}张牌`;
			const spadeOption = `依次使用${spades.length}张♠牌`;

			let targetChoice;
			if (!spades.length) {
				targetChoice = 0;
			} else if (!nonSpades.length) {
				targetChoice = 1;
			} else {
				const result = await target
					.chooseControl([drawOption, spadeOption])
					.set("prompt", "翩仪：抉择")
					.set("ai", () => {
						// 自己是 target（选择者），player 是发动者
						const att = get.attitude(target, player);
						const shaInSpades = spades.some((c) => get.name(c, target) === "sha");
						let useVal = 0;
						for (const s of spades) useVal += get.effect(target, s, target, target);
						if (att > 0) {
							if (shaInSpades && useVal > nonSpades.length) return 1;
							return 0;
						}
						return useVal > nonSpades.length ? 1 : 0;
					})
					.forResult();
				targetChoice = result?.index ?? 0;
			}

			const execDraw = async (who) => {
				if (nonSpades.length > 0) await who.draw(nonSpades.length);
			};
			const execSpades = async (who) => {
				for (const spade of spades) {
					if (!who.isIn()) break;
					// 直接以该♠牌为素材使用，不经过 gain
					await who.chooseUseTarget(spade, [spade], true, false);
				}
			};

			if (targetChoice === 0) {
				await execDraw(target);
				await execSpades(player);
			} else {
				await execSpades(target);
				await execDraw(player);
			}
		},
		subSkill: {
			clear: {
				charlotte: true,
				onremove(player) {
					player.unmarkAuto("qunyou_pianyi_targets", player.getStorage("qunyou_pianyi_targets").slice());
				},
			},
		},
	ai: {
		order: 5,
		result: {
			player: 1,
			// 引擎按 (player, target) 调用 result.target（第一参是使用者，不是牌）
			target(player, target) {
				const p = player;
				const mySpades = p.getCards("h").filter((c) => get.suit(c, p) === "spade");
				if (mySpades.length) return target === p ? 10 : -1;
				const spades = target.getCards("h").filter((c) => get.suit(c, target) === "spade");
				let score = 0;
				if (get.attitude(p, target) <= 0) score += 3;
				if (spades.length) score += 2;
				return score;
			},
		},
		// 原此处有一段误从隐山复制来的 ai.check(弃牌摸已损逻辑),与翩仪无关且 ai.check 无消费点,
		// 已删除;翩仪为选目标技,选牌无需 check,目标收益由上方 result.target 驱动
	},
	},
// === 奇兵 ===
	qunyou_qibing: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		// ⚠️ 卡牌 content 的包装**不能放 precontent.js**：那时 `lib.card` 尚未加载
		//    （与 `lib.skill` 同一个时机问题，precontent.js 自己的注释就写了这一点），
		//    `lib.card.binglinchengxiax` 会是 undefined → 包装被静默跳过 → 奇兵就没有"额外亮出"环节。
		//    改到 init（角色获得技能时，已在游戏内，lib.card 已就绪）。
		init(player) {
			lib.skill.qunyou_qibing.patchBinglin();
		},
		// 包装【兵临城下】`binglinchengxiax`（character/shiji.js:459）的 content：
		// 带 `storage.qunyou_qibing` 的 vcard 走"额外亮出"分支；其余情况完全透传原实现。
		patchBinglin() {
			const info = lib.card?.binglinchengxiax;
			if (!info || info.__qunyou_qibing_patched) return;
			const origContent = info.content;
			info.__qunyou_qibing_patched = true;
			info.content = async function (event, trigger, player) {
				const cfg = event.card?.storage?.qunyou_qibing;
				const { target } = event;
				const fallback = () => origContent.call(this, event, trigger, player);
				if (!cfg?.num || !player.isIn() || !target?.isIn()) return fallback();
				const pool = qunyou_turnDiscards();
				if (!pool.length) return fallback();
				const res = await player
					.chooseButton(["奇兵：选择等量张牌作为额外亮出的牌（选择的顺序即亮出顺序）", [pool, "card"]], [cfg.num, cfg.num])
					.set("ai", (button) => {
						// 额外亮出的牌会被逐个尝试当【杀】使用 → 优先挑【杀】
						if (get.name(button.link) == "sha") return 10;
						return 1 + get.value(button.link) * 0.01;
					})
					.forResult();
				const extra = res?.links ?? [];
				if (!extra.length) return fallback();
				// —— 以下照抄原 content，只把 showCards 改成「牌堆顶 4 张 + 额外牌（在后）」 ——
				event.showCards = [...get.cards(4, true), ...extra];
				await game.cardsGotoOrdering(event.showCards);
				await player.showCards(event.showCards, `${get.translation(player)}使用了【${get.translation(event.card)}】`, true).set("clearArena", false);
				if (player.isIn() && target.isIn() && event.showCards.length) {
					for (const card of event.showCards.slice()) {
						if (get.name(card) === "sha" && player.canUse(card, target, false)) {
							event.showCards.remove(card);
							await player.useCard({ card, targets: [target], addCount: false });
						}
					}
				}
				game.broadcastAll(ui.clear);
				if (event.showCards.length) {
					await game.cardsGotoPile(event.showCards.reverse(), "insert");
				}
			};
		},
		filter(event, player) {
			return player.countCards("he") > 0;
		},
		async content(event, trigger, player) {
			// 兜底：确保包装就位（防 init 早于 lib.card 的极端情况）
			lib.skill.qunyou_qibing.patchBinglin();
			// ① 弃置任意张牌
			const discard = await player
				.chooseToDiscard({
					prompt: "奇兵：弃置任意张牌，然后视为使用一张【兵临城下】",
					position: "he",
					selectCard: [1, Infinity],
					allowChooseAll: true,
				})
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			if (!discard?.bool || !discard.cards?.length) return;
			// ② 选择目标（同【兵临城下】自身规则：不能指定自己）
			const targetRes = await player.chooseTarget("奇兵：视为使用【兵临城下】，选择目标", lib.filter.notMe).forResult();
			if (!targetRes?.bool || !targetRes.targets?.length) return;
			// ③ 视为使用【兵临城下】；把"额外亮出数"挂在 vcard 上，
			//    precontent.js 包装过的卡牌 content 会读它，追加等量张本回合弃牌堆的牌一起亮出
			const vcard = get.autoViewAs({ name: "binglinchengxiax" }, []);
			vcard.storage = { qunyou_qibing: { num: discard.cards.length } };
			await player.useCard(vcard, targetRes.targets, "qunyou_qibing");
		},
		ai: {
			order: 5,
			result: { player: 1 },
		},
	},
// === 奇略 ===
qunyou_qilue: {
	audio: 2,
	enable: "phaseUse",
	discardCount: qunyou_discardCountThisRound,
	filter(event, player) {
		const removed = player.storage.qunyou_qilue_removed || [];
		const nums = player.storage.qunyou_qilue_nums || [];
		if (!removed.includes(1) && nums.length >= 6) {
			return false;
		}
		return true;
	},
	async content(event, trigger, player) {
		const removed = player.storage.qunyou_qilue_removed || (player.storage.qunyou_qilue_removed = []);
		const nums = player.storage.qunyou_qilue_nums || (player.storage.qunyou_qilue_nums = []);
		const phaseEvent = event.getParent("phaseUse");
		const usedNames = game.getGlobalHistory("useCard", (h) => {
			return h.getParent("phaseUse") === phaseEvent && h.player.isIn();
		}).map((h) => get.name(h.card)).toUniqued();
		const useUnusedTrick = async (user) => {
			const list = get.inpileVCardList((info) => {
				if (get.type(info[2], null, false) !== "trick" || get.info(info[2])?.type === "delay") {
					return false;
				}
				if (!removed.includes(3) && usedNames.includes(info[2])) {
					return false;
				}
				return true;
			});
			if (!list.length) {
				return;
			}
			const result = await user
				.chooseButton(["奇略：视为使用一张本阶段未使用过的普通锦囊牌（取消则失去1点体力）", [list, "vcard"]], true)
				.set("ai", (button) => {
					const p = get.player();
					return p.getUseValue({ name: button.link[2], nature: button.link[3] });
				})
				.forResult();
			if (!result?.bool || !result.links?.length) {
				if (!removed.includes(4)) {
					await user.loseHp();
				}
				return;
			}
			const name = result.links[0][2];
			const useResult = await user.chooseUseTarget(get.autoViewAs({ name, nature: result.links[0][3] }, "unsure"), true, false).forResult();
			if (!useResult?.bool) {
				if (!removed.includes(4)) {
					await user.loseHp();
				}
				return;
			}
			usedNames.push(name);
			if (removed.includes(4)) {
				await user.loseHp();
			}
		};
		const result = await player
			.chooseTarget("奇略：令一名角色将手牌数调整至一个本阶段未因此法调整过的数", (card, p, target) => true)
			.set("ai", (target) => {
				const p = get.player();
				// 手牌差接近度之外必须叠敌我态度：否则 AI 会把补牌/削牌效果落在敌人头上
				return Math.min(5, Math.max(0, 3 - Math.abs(target.countCards("h") - p.countCards("h")))) + get.attitude(p, target) * 2 + (target === p ? 0.5 : 0);
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) return;
		const target = result.targets[0];
		const canNums = [0, 1, 2, 3, 4, 5].filter((n) => removed.includes(1) || !nums.includes(n));
		const numResult = await player
			.chooseControl(canNums.map((n) => `${n}`))
			.set("prompt", `奇略：将${get.translation(target)}的手牌数调整至多少？（本阶段已用过：${nums.length ? nums.join("、") : "无"}）`)
			.set("ai", () => {
				const evt = _status.event;
				const cur = evt.target.countCards("h");
				let best = 0, bestScore = -Infinity;
				for (const n of evt.nums) {
					const score = -Math.abs(cur - n) - Math.abs(n - get.player().countCards("h"));
					if (score > bestScore) {
						bestScore = score;
						best = n;
					}
				}
				return evt.controls.indexOf(`${best}`);
			})
			.set("target", target)
			.set("nums", canNums)
			.forResult();
		if (!numResult?.control) return;
		const num = parseInt(numResult.control, 10);
		nums.push(num);
		if (target.countCards("h") < num) {
			await target.drawTo(num);
		} else if (target.countCards("h") > num) {
			await target.chooseToDiscard("奇略：弃置手牌至" + num + "张", target.countCards("h") - num, "h", true).forResult();
		}
		player.updateMarks("qunyou_qilue");
		const usedByTarget = !removed.includes(2) ? target.countCards("h") >= player.countCards("h") : target.countCards("h") < player.countCards("h");
		const usedByPlayer = !removed.includes(3) ? target.countCards("h") <= player.countCards("h") : target.countCards("h") > player.countCards("h");
		if (usedByTarget) {
			await useUnusedTrick(target);
		}
		if (usedByPlayer) {
			await useUnusedTrick(player);
		}
	},
	mark: true,
	marktext: "奇",
	intro: {
		markcount(storage, player) {
			const removed = player.storage.qunyou_qilue_removed || [];
			return removed.length;
		},
		content(storage, player) {
			const removed = player.storage.qunyou_qilue_removed || [];
			return `已删去${removed.length ? removed.map((n) => `第${get.cnNumber(n)}个“未”`).join("、") : "无"}。本回合弃牌堆牌数：${lib.skill.qunyou_qilue.discardCount()}`;
		},
	},
	group: ["qunyou_qilue_record", "qunyou_qilue_clear", "qunyou_qilue_clearNums"],
	subSkill: {
		record: {
			charlotte: true,
			trigger: {
				global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
			},
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				if (_status.currentPhase !== player) {
					return false;
				}
				const removed = player.storage.qunyou_qilue_removed || [];
				if (removed.includes(6)) {
					return false;
				}
				let discardCards;
				try {
					discardCards = (event.getd() || []).filter((c) => c && get.itemtype(c) === "card" && get.position(c) === "d");
				} catch (e) {
					discardCards = [];
				}
				if (!discardCards.length) return false;
				if (event.name == "cardsDiscard") {
					const parent = event.getParent();
					if (parent?.name == "orderingDiscard") {
						const related = parent.relatedEvent || parent.getParent();
						if (related?.name == "useCard") {
							return false;
						}
					}
				}
				const usedTypes = game.getGlobalHistory("useCard", (evt) => {
					return evt.player.isIn();
				}).map((evt) => get.type2(evt.card, false));
				const condReverse = removed.includes(5);
				const categories = discardCards.map((c) => get.type2(c, false));
				const result = categories.some((type) => {
					if (type !== "basic" && type !== "trick" && type !== "equip") return false;
					const used = usedTypes.includes(type);
					return condReverse ? used : !used;
				});
				return result;
			},
			content(event, trigger, player) {
				const removed = player.storage.qunyou_qilue_removed || (player.storage.qunyou_qilue_removed = []);
				const X = lib.skill.qunyou_qilue.discardCount();
				const remaining = [1, 2, 3, 4, 5, 6].filter((n) => !removed.includes(n));
				if (X < 1 || X > remaining.length) return;
				const toRemove = 7 - X;
				if (!removed.includes(toRemove)) {
					removed.push(toRemove);
				}
				player.updateMarks("qunyou_qilue");
				game.log(player, `删去了“奇略”倒数第${get.cnNumber(X)}个“未”字`);
			},
		},
		clear: {
			charlotte: true,
			trigger: { global: "phaseAfter" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				if (player.storage.qunyou_qilue_removed?.length) {
					delete player.storage.qunyou_qilue_removed;
					player.updateMarks("qunyou_qilue");
				}
			},
		},
		clearNums: {
			charlotte: true,
			trigger: { global: "phaseUseAfter" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				if (player.storage.qunyou_qilue_nums?.length) {
					delete player.storage.qunyou_qilue_nums;
					player.updateMarks("qunyou_qilue");
				}
			},
		},
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 轻捷 ===
qunyou_qingjie: {
    audio: 2,
    trigger: { player: "useCardAfter" },
    filter(event, player) {
        const type = get.type2(event.card);
        return type === "basic" || type === "trick" || type === "equip";
    },
    ai: {
        order: 6,
        result: { player: 1 },
    },
    async content(event, trigger, player) {
        const type = get.type2(trigger.card);
        if (type === "basic") {
            const cardsResult = await player.chooseCard({
                position: "h",
                selectCard: [0, Infinity],
                prompt: "轻捷：重铸任意张手牌",
            }).set("ai", lib.skill.zhiheng.check).forResult();
            if (cardsResult.cards?.length) {
                await player.recast(cardsResult.cards);
            }
        } else if (type === "trick") {
            const targetResult = await player.chooseTarget(
                "轻捷：弃置一名其他角色一张牌", true,
                (card, p, t) => t !== p && t.countDiscardableCards(p, "he") > 0
            ).set("ai", target => {
                const player = _status.event.player;
                return get.effect(target, { name: "guohe_copy2" }, player, player);
            }).forResult();
            if (targetResult.targets?.length) {
                await player.discardPlayerCard(targetResult.targets[0], "he", true);
            }
        } else if (type === "equip") {
            await player.chooseUseTarget(
                { name: "sha", isCard: true },
                "轻捷：视为使用一张【杀】", false
            );
        }
    },
},
// === 青盟 ===
	qunyou_qingmeng: {
    audio: 2,
    trigger: { player: "damageBegin" },
    direct: true,
    ai: {
        order: 1,
        result: { player: 1 },
        // 卖血收益标记:受伤即摸牌,降低敌人打你的意愿(数值为设计约定,可调)
        effect: {
            target(card, player, target) {
                if (get.tag(card, "damage")) return [1, 0.5];
            },
        },
    },
    filter(event, player) {
        return true;
    },
    async content(event, trigger, player) {
        const hand = player.getCards("h");
        let hasBlack = false, hasRed = false;
        for (let card of hand) {
            const col = get.color(card, player);
            if (col === "black") hasBlack = true;
            if (col === "red") hasRed = true;
            if (hasBlack && hasRed) break;
        }
        
        const noBlack = !hasBlack;
        const noRed = !hasRed;
        
        if (!noBlack && !noRed) return;
        
        player.logSkill("qunyou_qingmeng");
        let damageMinus = 0;
        let drawCount = 0;
        
        if (noBlack && noRed) {
            const choice = await player.chooseControl(["此次伤害-1", "额外摸一张牌"]).set("prompt", "青盟：你既无黑色也无红色手牌，请选择额外效果").set("ai", () => player.hp <= 1 ? "此次伤害-1" : "额外摸一张牌").forResult();
            if (choice && choice.control === "此次伤害-1") {
                damageMinus += 1;
            } else if (choice && choice.control === "额外摸一张牌") {
                drawCount += 1;
            }
        }
		    if (noBlack || noRed) {
            drawCount += 2;
        }
        if (damageMinus > 0) {
            trigger.num = Math.max(0, (trigger.num ?? 1) - damageMinus);
            game.log(`伤害 #y-${damageMinus}`);
        }
        if (drawCount > 0) {
            await player.draw(drawCount);
            game.log(`摸 #y${drawCount} 张牌`);
        }
        }
    },
// === 勤战 ===
qunyou_qinzhan: {
	audio: 2,
	group: ["qunyou_qinzhan_attack"],
	trigger: {
		global: ["damageAfter"]
	},
	filter: function(event, player, name) {

		if (name === "damageAfter") {
			return event.player !== player && event.num >= 2;
		}
		return false;
	},
	direct: true,
	content: async function(event, trigger, player) {
		const name = event.triggername;

		if (name === "damageAfter") {
			const result = await player.chooseBool(
				get.prompt("qunyou_qinzhan"),
				"是否减少1点体力上限，并令“绮武”的一个数字+1？"
			).set("ai", () => {
				return player.maxHp > 2;
			}).forResult();
			
			if (result && result.bool) {
				player.logSkill("qunyou_qinzhan", trigger.player);
				await player.loseMaxHp(1);
				
				if(player.storage.qunyou_qiwu_X === undefined)
				{
					player.storage.qunyou_qiwu_X = 1;
				}
				if(player.storage.qunyou_qiwu_Y === undefined)
				{
					player.storage.qunyou_qiwu_Y = 1;
				}
				
				const choice = await player.chooseControl("弃置基本牌数", "对其造成伤害值").set("prompt", "勤战：请选择令〖绮武〗的哪一个数字+1？").set("ai", () => 1).forResult();
				
				if (choice.control === "弃置基本牌数") {
					player.storage.qunyou_qiwu_X++;
					game.log(player, "使〖绮武〗的数字", "#y弃置基本牌数", "+1");
				} else {
					player.storage.qunyou_qiwu_Y++;
					game.log(player, "使〖绮武〗的数字", "#y对其造成伤害值", "+1");
				}
				
				// 3. 更新技能标记（如果有标记显示的话）
				//player.updateMarks("qunyou_qiwu");
			}
		}
	}
},
// === 勤战 ===
qunyou_qinzhan_attack: {
	name: "勤战",
	audio: 2, // 技能语音数量，可根据实际调整
	charlotte: true,
    trigger: {
        global: "phaseJieshuBegin", // 触发时机：任意角色的结束阶段开始时
    },
	filter: function(event, player) {
        if (!player.hasCard(card => player.canUse(card, player), "hs") && !player.hasCard({name: "sha", isCard: true}, "hs")) {
        }
        
        // 2. 核心逻辑：过滤本回合所有角色的伤害历史记录
        return game.hasPlayer(function(current) {
            // 获取该角色本回合受到的伤害历史
            const history = current.getHistory("damage");
            return history.some(evt => {
                // 判断条件：伤害是由【杀】（sha）造成的
                return evt.card && evt.card.name === "sha";
            });
        });
    },
    check: function(event, player) {
        // AI 检查：判断当前是否有值得使用【杀】的目标
        return player.hasUseTarget({ name: "sha", isCard: true });
    },
    content: async function(event, trigger, player) {
        // 提示发动技能，并引导使用一张【杀】
        await player.chooseToUse({
            prompt: "是否发动【勤战】，使用一张【杀】？",
            filterCard: { name: "sha" }, // 只能选名字为【杀】的牌
            position: "hs" // 从手牌或装备区选择
        }).forResult();
    }
},
// === 琼赋 ===
	qunyou_qionfu: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		usable: 1,
		trigger: {
			global: "useCardAfter",
		},
		filter(event, player) {
			const records = qunyou_chouci_records(player);
			if (!records?.length) {
				return false;
			}
			if (!qunyou_qionfu_basicVcards(player).length) {
				return false;
			}
			if (!qunyou_chouci_isNormalTrick(event.card)) {
				return false;
			}
			return records.includes(get.name(event.card, false));
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseBool(get.prompt2(event.skill)).set("ai", () => lib.qunyou_qionfu_basicVcards(player).length > 0).forResult();
		},
		async content(event, trigger, player) {
			const list = lib.qunyou_qionfu_basicVcards(player);
			if (!list.length) {
				return;
			}
			const result = await player
				.chooseButton([get.prompt("qunyou_qionfu"), [list, "vcard"]], true)
				.set("filterButton", (button) => {
					const card = { name: button.link[2], isCard: true };
					return get.player().hasUseTarget(card, true, false);
				})
				.set("ai", (button) => get.player().getUseValue({ name: button.link[2], isCard: true }, null, true))
				.forResult();
			if (!result?.bool || !result.links?.length) {
				return;
			}
			const name = result.links[0][2];
			player.logSkill("qunyou_qionfu");
			await player.chooseUseTarget({ name, isCard: true }, true, false).set("prompt", `琼赋：视为使用【${get.translation(name)}】`).forResult();
		},
	},
// === 淇禳 ===
	qunyou_qirang: {
		audio: 2,
		direct: true,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			// 使用手牌：本次用牌有实体牌从手牌离开（滥奢同款判定，转化牌的实体牌来自手牌也算）
			if (!player.hasHistory("lose", (evt) => {
				const evtx = evt.relatedEvent || evt.getParent();
				return evt.hs.length > 0 && evtx == event;
			})) {
				return false;
			}
			// 此牌当前处于处理区/弃牌堆（排除已进入装备区/判定区的装备与延时锦囊）
			if (!event.cards?.some((card) => {
				const pos = get.position(card, true);
				return pos == "o" || pos == "d";
			})) {
				return false;
			}
			// 至少有一侧本轮未获得过牌
			const sides = player.storage.qunyou_qirang_sides;
			return !sides?.top || !sides?.bottom;
		},
		async content(event, trigger, player) {
			const cards = trigger.cards.filter((card) => {
				const pos = get.position(card, true);
				return pos == "o" || pos == "d";
			});
			if (!cards.length) return;
			const sides = player.storage.qunyou_qirang_sides || { top: false, bottom: false };
			const sideNames = [];
			if (!sides.top) sideNames.push("牌堆顶");
			if (!sides.bottom) sideNames.push("牌堆底");
			if (!sideNames.length) return;
			let side = null;
			if (sideNames.length === 1) {
				const go = await player
					.chooseBool(`淇禳：是否将${get.translation(cards[0])}${cards.length > 1 ? "等牌" : ""}置于${sideNames[0]}？`)
					.set("ai", () => sideNames[0] === "牌堆底")
					.forResult();
				if (go?.bool) side = sideNames[0];
			} else {
				const result = await player
					.chooseControl(sideNames.concat("cancel2"))
					.set(
						"prompt",
						`淇禳：是否将${get.translation(cards[0])}${cards.length > 1 ? "等牌" : ""}置于${sideNames.join("或")}？`
					)
					.set("ai", () => (sideNames.includes("牌堆底") ? "牌堆底" : "cancel2"))
					.forResult();
				if (result?.control !== "cancel2") side = result.control;
			}
			if (!side) return;
			player.logSkill("qunyou_qirang");
			if (side == "牌堆顶") {
				await game.cardsGotoPile(cards, "insert");
				game.log(player, "将", cards, "置于了牌堆顶");
			} else {
				await game.cardsGotoPile(cards);
				game.log(player, "将", cards, "置于了牌堆底");
			}
		},
		// 洞烛先机流程（摸牌时/使用普通锦囊牌时两个入口共用；不受"本轮未获得牌的一侧"限制）
		dongzhu(player) {
			return (async () => {
				const targetResult = await player
					.chooseTarget(
						"淇禳：视为使用【洞烛先机】",
						"令一名其他角色卜算，你从选择的牌堆一侧摸两张牌",
						true,
						(card, p, target) => target != p
					)
					.set("ai", (target) => {
						// 卜算对象：优先队友（好感越高越优先，手牌少的队友略加权）；
						// 没有队友时才退而选敌人，且选威胁最小的（手牌越少越不构成威胁）
						const p = get.player();
						const att = get.attitude(p, target);
						const hands = target.countCards("h");
						if (att > 0) return 100 + att - hands * 0.01;
						return att - hands * 0.01;
					})
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) return;
				const target = targetResult.targets[0];
				// 卜算者是自己人还是敌人：决定"他该怎么摆牌"与"你该摸哪一侧"
				const friendly = target === player || get.attitude(player, target) > 0;
				player.logSkill("qunyou_qirang", target);
				game.log(player, "视为使用了一张【洞烛先机】");
				// 该角色卜算2：摆牌 AI 按敌我区分（引擎默认 AI 是按"当前回合角色"的牌价值留顶，对敌友一视同仁）
				//   队友 → 把对你价值高的牌留在牌堆顶，你从顶摸即可拿到
				//   敌人 → 把对你价值高的牌沉到牌堆底（烂牌留顶），你改从底摸把好牌捞回来
				await target
					.chooseToGuanxing(2)
					.set("prompt", `洞烛先机：${get.translation(target)}卜算2`)
					.set("processAI", (list) => {
						const cards = list[0][1].slice();
						// 按"对淇禳持有者的价值"降序
						cards.sort((a, b) => get.value(b, player) - get.value(a, player));
						const top = [];
						while (cards.length && get.value(cards[0], player) > 6) {
							top.push(cards.shift());
						}
						if (friendly) {
							// 队友：好牌留顶
							return [top, cards];
						}
						// 敌人：好牌（top）沉底，剩下的烂牌留顶
						return [cards, top];
					});
				// 你从选择的牌堆一侧摸两张牌（摸牌追踪器自动标记该侧为已获得）
				const drawResult = await player
					.chooseControl("牌堆顶", "牌堆底")
					.set("prompt", "淇禳：你从牌堆的哪一侧摸牌？")
					.set("ai", () => (friendly ? "牌堆顶" : "牌堆底"))
					.forResult();
				if (drawResult?.control == "牌堆底") {
					await player.draw({ num: 2, bottom: true });
				} else {
					await player.draw(2);
				}
			})();
		},
		mark: true,
		intro: {
			content(storage, player) {
				const s = player.storage.qunyou_qirang_sides || { top: false, bottom: false };
				return `本轮已获得牌堆${s.top ? "顶✓" : "顶✗"}、${s.bottom ? "底✓" : "底✗"}侧的牌`;
			},
		},
		onremove(player) {
			delete player.storage.qunyou_qirang_sides;
		},
		group: ["qunyou_qirang_draw", "qunyou_qirang_trick", "qunyou_qirang_track", "qunyou_qirang_reset"],
		subSkill: {
			draw: {
				audio: "qunyou_qirang",
				charlotte: true,
				direct: true,
				// 你不因此技能摸牌时（摸牌结算前，可改为）
				trigger: { player: "drawBegin" },
				filter(event, player) {
					// 不因此技能（洞烛先机流程自身的摸牌不再触发）
					// 注意：getParent(name) 未命中时返回 {}（真值），必须用 ?.name 判断是否真命中
					if (
						event.getParent("qunyou_qirang")?.name ||
						event.getParent("qunyou_qirang_draw")?.name ||
						event.getParent("qunyou_qirang_trick")?.name
					) {
						return false;
					}
					// 初始分牌不询问
					if (event.getParent("gameDraw")?.name) {
						return false;
					}
					const result = event.num > 0;
					return result;
				},
				async content(event, trigger, player) {
					const num = trigger.num;
					const bool = await player
						.chooseBool(get.prompt("qunyou_qirang"), "改为视为使用一张【洞烛先机】：令一名其他角色卜算，你从选择的牌堆一侧摸两张牌（本次摸牌改为不摸）")
						.set("ai", () => num <= 2)
						.forResult();
					if (!bool?.bool) return;
					player.logSkill("qunyou_qirang");
					// 改为：放弃本次摸牌（回视 changeToZero 同款，摸牌结算前生效）
					trigger.changeToZero();
					// 视为使用【洞烛先机】
					await lib.skill.qunyou_qirang.dongzhu(player);
				},
				sub: true,
				sourceSkill: "qunyou_qirang",
			},
			trick: {
				audio: "qunyou_qirang",
				charlotte: true,
				direct: true,
				// 你不因此技能使用普通锦囊牌时（使用牌结算前，可改为）
				trigger: { player: "useCard" },
				filter(event, player) {
					// 普通锦囊牌（get.type 对延时锦囊返回 "delay"）
					if (get.type(event.card) != "trick") {
						return false;
					}
					// 不因此技能（getParent(name) 未命中返回 {}（真值），必须 ?.name 判断）
					if (
						event.getParent("qunyou_qirang")?.name ||
						event.getParent("qunyou_qirang_draw")?.name ||
						event.getParent("qunyou_qirang_trick")?.name
					) {
						return false;
					}
					return true;
				},
				async content(event, trigger, player) {
					const bool = await player
						.chooseBool(get.prompt("qunyou_qirang"), `改为视为使用一张【洞烛先机】：令一名其他角色卜算，你从选择的牌堆一侧摸两张牌（${get.translation(trigger.card)}的结算改为不结算）`)
						.set("ai", () => false)
						.forResult();
					if (!bool?.bool) return;
					player.logSkill("qunyou_qirang");
					// 改为：此牌的结算改为不结算（useCard 裸时机在效果结算前，cancel 走 finish 与无懈 neutralize 同机制）
					trigger.cancel();
					game.log(player, "将", trigger.card, "改为视为使用了一张【洞烛先机】");
					// 视为使用【洞烛先机】
					await lib.skill.qunyou_qirang.dongzhu(player);
				},
				sub: true,
				sourceSkill: "qunyou_qirang",
			},
			track: {
				charlotte: true,
				// 摸牌后标记从哪侧获得了牌（含洞烛先机流程的摸牌 → 两侧都获得过则技能不再发动）
				trigger: { player: "drawAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return event.num > 0;
				},
				content(event, trigger, player) {
					player.storage.qunyou_qirang_sides = player.storage.qunyou_qirang_sides || { top: false, bottom: false };
					// 注意：content 第一参是技能自身事件，摸牌事件是第二参 trigger（bottom 标记在摸牌事件上）
					if (trigger.bottom) {
						player.storage.qunyou_qirang_sides.bottom = true;
					} else {
						player.storage.qunyou_qirang_sides.top = true;
					}
					player.updateMark("qunyou_qirang");
				},
				sub: true,
				sourceSkill: "qunyou_qirang",
			},
			reset: {
				charlotte: true,
				trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					delete player.storage.qunyou_qirang_sides;
					player.updateMark("qunyou_qirang");
				},
				sub: true,
				sourceSkill: "qunyou_qirang",
			},
		},
	},
// === 绮武 ===
qunyou_qiwu: {
    audio: 2,
    trigger: { player: "useCardToPlayered" },
    forced: true,
	mark: true,
	marktext: "绮",
	intro: {
			content(storage,player) {
				const x = player.storage.qunyou_qiwu_X ?? 1;
				const y = player.storage.qunyou_qiwu_Y ?? 1;
				return `弃置${x}张基本牌，造成的伤害 +${y}`;
			},
		},
    // 过滤：你使用的伤害牌指定其他角色为目标
    filter(event, player) {
        if (event.target === player || !event.target.isIn()) return false;
        return get.tag(event.card, "damage") > 0;
    },
    async content(event, trigger, player) {
        const target = trigger.target;
        
				if(player.storage.qunyou_qiwu_X === undefined)
				{
					player.storage.qunyou_qiwu_X = 1;
				}
				if(player.storage.qunyou_qiwu_Y === undefined)
				{
					player.storage.qunyou_qiwu_Y = 1;
				}

        // 动态读取当前的数字，若未被“勤战”加过点，默认值为 1
        const numX = player.storage.qunyou_qiwu_X;
        const numY = player.storage.qunyou_qiwu_Y;

        player.logSkill("qunyou_qiwu", target);

        // 其须弃置 X 张基本牌
        const result = await target.chooseToDiscard(
            `绮武：请弃置 ${numX} 张基本牌，否则此牌不能响应且对其造成的伤害 +${numY}`,
            numX, "he", 
            (card, target) => get.type(card, target) === "basic"
        ).set("ai", (card) => 6 - get.value(card)).forResult();

        // 检查是否足额弃置了基本牌
        if (result?.bool && result.cards?.length === numX) {
            // 找出其中是【杀】的牌
            const shas = result.cards.filter(card => get.name(card, false) === "sha" && get.position(card, true) === "d");
            if (shas.length > 0) {
                await player.gain(shas, "gain2");
            }
        } else {
            // 否则：不能响应此牌
            // ⚠️ useCardToPlayered 时引擎还没初始化 directHit（那是 content.useCard 第 0 步，
            // content.js:9161-9163），这里只能赋值（或先判 Array.isArray），不能直接 .add。
            // 数组在后续 content.js:9575 的 `event.directHit.includes(next.target)` 消费。
            if (!Array.isArray(trigger.directHit)) trigger.directHit = [];
            trigger.directHit.add(target);
            // 且对其造成的伤害 + Y
            // 利用 useCardToPlayered 时机，将增伤逻辑挂载到对应的伤害事件前置或此牌结算中
            target.addTempSkill("qunyou_qiwu_buff");
            target.storage.qunyou_qiwu_buff = (target.storage.qunyou_qiwu_buff || 0) + numY;
        }
    },
    subSkill: {
        buff: {
            charlotte: true,
            trigger: { player: "damageBegin4" },
            forced: true,
            popup: false,
            filter(event, player) {
                return event.getParent().target === player && player.storage.qunyou_qiwu_buff > 0;
            },
            content(event, trigger, player) {
                trigger.num += player.storage.qunyou_qiwu_buff;
                delete player.storage.qunyou_qiwu_buff;
                player.removeSkill("qunyou_qiwu_buff");
            }
        }
    }
},
// === 权谋 ===
	qunyou_quanmou: {
		audio: 2,
		trigger: { player: "gainAfter", global: "loseAsyncAfter" },
		direct: true,
		mark: true,
		markimage: "image/card/handcard.png",
		intro: {
			name: "权谋",
			content(storage, player) {
				const num = player.countMark("qunyou_quanmou") || 0;
				return `<li>永久手牌上限+${num}<br><li>当前手牌上限：${player.getHandcardLimit()}`;
			},
		},
		filter(event, player) {
			if (event.name === "gain") {
				return (event.getg?.(player) || []).length > 0;
			}
			const lost = event.getl?.(player)?.cards2 || [];
			if (!lost.length || !event.getg) {
				return false;
			}
			return game.hasPlayer((target) => target !== player && (event.getg(target) || []).some((card) => lost.includes(card)));
		},
		async content(event, trigger, player) {
			const cards = (trigger.getg?.(player) || []).slice();
			let target = player;
			if (trigger.name !== "gain") {
				const lost = trigger.getl?.(player)?.cards2 || [];
				target = game.filterPlayer((current) => current !== player && (trigger.getg?.(current) || []).some((card) => lost.includes(card)))[0] || null;
			}
			if (!target?.isIn?.()) {
				return;
			}
			const result = await player.chooseBool(get.prompt("qunyou_quanmou"), `你可以对${get.translation(target)}造成1点伤害，然后令这些牌获得“权谋”标记且无次数限制，并令你的手牌上限永久+1`).set("ai", () => {
				// 自伤换标记：残血不干；伤他人：只愿伤敌人
				if (target == player) return player.hp > 1;
				return get.attitude(player, target) < 0;
			}).forResult();
			if (!result?.bool) {
				return;
			}
			const before = target.getHistory("damage").length;
			await target.damage(player);
			if (target.getHistory("damage").length <= before) {
				return;
			}
			const tagged = cards.filter((card) => get.owner(card) === player && get.position(card) === "h");
			if (tagged.length) {
				player.addGaintag(tagged, "qunyou_quanmou");
			}
			player.addMark("qunyou_quanmou", 1, false);
			player.markSkill("qunyou_quanmou");
		},
		mod: {
			cardUsable(card, player) {
				return get.position(card) === "h" && card.hasGaintag("qunyou_quanmou") ? Infinity : undefined;
			},
			maxHandcard(player, num) {
				return num + player.countMark("qunyou_quanmou");
			},
		},
	},
	// === 权惘 ===
	// 模型（用户定稿）：视为装备着全场除坐骑外的武器/防具/宝物——即获得它们的**一次性效果**（trigger 类技能），
	// 到该技能自己的时机触发时，须重铸全部♥牌作为代价才能发动；持续类效果（mod/enable）**不生效**，
	// 故连弩（效果在 mod）、木牛（enable 主动技）天然不在借用范围，无需任何名单。
	qunyou_quanwang: {
		audio: 2,
		// 记录「已发动过效果的装备名」：描述里"若你发动过同名效果"需要有处可查，
		// 同时让玩家能看到哪些装备效果已被记录过。
		mark: true,
		marktext: "惘",
		intro: {
			// 引擎：标记浮窗在创建时固定 node.info，intro.content 读的是 storage 快照，
			// 所以每次记录后都要 markSkill(name, true) 重新同步 storage 才会刷新（见 content ③）。
			content(storage, player) {
				const used = player.storage.qunyou_quanwang_used;
				if (!Array.isArray(used) || !used.length) {
					return "还未发动过任何装备效果：下次发动不会触发后续。";
				}
				const names = [...new Set(used)].map(name => `【${get.translation(name)}】`).join("、");
				return `已发动过效果的装备：${names}。再次发动同名装备效果时，须翻面${player.hasSkill("qunyou_daimang") ? "或失去【殆鋩】" : ""}。`;
			},
		},
		init(player) {
			if (!Array.isArray(player.storage.qunyou_quanwang_used)) {
				player.storage.qunyou_quanwang_used = [];
			}
			if (!Array.isArray(player.storage.qunyou_quanwang_mirrors)) {
				player.storage.qunyou_quanwang_mirrors = [];
			}
			// 初始建立装备效果镜像
			player.addSkill("qunyou_quanwang_sync");
			lib.skill.qunyou_quanwang.syncMirrors(player);
			// init 时标记尚未创建（addSkill 里 init 早于 mark），这里补挂一次；
			// 传 true 才会 syncStorage，否则浮窗内容停在旧快照
			player.markSkill("qunyou_quanwang", true);
		},
		group: ["qunyou_quanwang_sync"],
		syncDisable(player) {},
		syncMirrors(player) {
			// 重入保护：借来的效果结算中会重铸♥牌 → 产生 lose 事件 → 再次触发 sync。
			// 此时绝不能移除正在执行的镜像（removeSkill 会打断 content 后续的上升一格等逻辑），
			// 等结算完再统一重算。
			if (player._qunyou_quanwang_flowing) return;
			// 自初始化存储：不依赖 init 的调用顺序
			if (!Array.isArray(player.storage.qunyou_quanwang_used)) {
				player.storage.qunyou_quanwang_used = [];
			}
			if (!Array.isArray(player.storage.qunyou_quanwang_mirrors)) {
				player.storage.qunyou_quanwang_mirrors = [];
			}
			// 收集当前场上非坐骑装备的「一次性效果」技能。
			// 客观判据（不是名单，自定义装备同样适用）：
			//   ① info.trigger 存在 —— 有可借的时机；
			//   ② info.content 是函数 —— 有时机内可执行的效果；
			//   ③ 无 info.mod —— 持续类效果都写在 mod 里（如连弩 mod.cardUsable），
			//      本技能只借"一次性效果"，持续效果不生效，故带 mod 的不借（连弩因此天然排除）；
			//   ④ 无 info.enable —— enable 是主动技（如木牛 enable:"phaseUse"），不是触发类，天然排除；
			//   ⑤ 排除以装备/失去结算自身状态为时机的技能（equipAfter/loseAfter 类）——
			//      这类时机与 sync 同频派发，借用会在装备结算内嵌套触发导致无限递归。
			const selfSettleEvents = ["equipAfter", "loseAfter", "loseAsyncAfter", "dieAfter"];
			const candidates = [];
			for (const target of game.filterPlayer()) {
				for (const card of target.getCards("e")) {
					const st = get.subtype(card);
					// equip3/equip4 = 进攻/防御坐骑，描述明确排除
					if (st == "equip3" || st == "equip4") continue;
					for (const s of get.skillsFromEquips([card])) {
						const info = lib.skill[s];
						if (!info || !info.trigger || typeof info.content != "function") continue;
						if (info.mod || info.enable) continue;
						const triggersSelfSettle = Object.values(info.trigger).some(evts => (Array.isArray(evts) ? evts : [evts]).some(e => selfSettleEvents.includes(e)));
						if (triggersSelfSettle) continue;
						if (!candidates.includes(s)) candidates.push(s);
					}
				}
			}
			const owned = player.storage.qunyou_quanwang_mirrors;
			// 移除失效镜像
			for (let i = owned.length - 1; i >= 0; i--) {
				const m = owned[i];
				const skillId = m.slice("qunyou_quanwang_m_".length);
				if (!candidates.includes(skillId)) {
					player.removeSkill(m);
					delete lib.skill[m];
					owned.splice(i, 1);
				}
			}
			// 新增镜像（动态 lib.skill 条目，闭包持有对应装备技能 id）
			for (const s of candidates) {
				const m = "qunyou_quanwang_m_" + s;
				if (owned.includes(m)) continue;
				if (!lib.skill[m]) {
					// trigger 角色字段改写为 player：借用后"你"就是技能持有者，
					// 引擎按 `player !== event[role]` 派发（library/index.js:10524-10526），
					// 原技能写 target/source 的（如藤甲1/3、仁王盾）在借用语境下都应落在"你"身上。
					// 注意：原 trigger 可能同时有多个角色键（player/target/source），统一并入 player 时
					// 必须**合并数组**而不是直接赋值，否则后者会覆盖前者、丢掉时机。
					const rewriteTrigger = (trigger) => {
						const next = {};
						const push = (role, val) => {
							const list = Array.isArray(val) ? val.slice(0) : [val];
							if (!next[role]) next[role] = list;
							else {
								next[role] = (Array.isArray(next[role]) ? next[role] : [next[role]]).slice(0);
								for (const v of list) if (!next[role].includes(v)) next[role].push(v);
							}
						};
						for (const role of Object.keys(trigger)) {
							push(role === "global" ? "global" : "player", trigger[role]);
						}
						return next;
					};
					lib.skill[m] = {
						charlotte: true,
						trigger: rewriteTrigger(lib.skill[s].trigger),
						// ★ 可选发动：原为 forced:true，会在自动重铸♥牌之后才弹询问。
						// 现在把「是否发动」放在 cost（唯一的询问入口），重铸下沉到 content，
						// 取消时既不重铸、也不推进技能位置、也不记录效果。
						popup: false,
						silent: true,
						filter(event, player) {
							if (!player.hasSkill("qunyou_quanwang")) return false;
							if (player._qunyou_quanwang_flowing) return false;
							// 同一触发事件只结算一次（多镜像同时命中时由首个执行）
							if (event._qunyou_quanwang_done) return false;
							// 重铸代价：必须有可重铸的♥牌（含手牌区与装备区，用户定稿"含 he 区域"）
							if (!player.countCards("he", card => get.suit(card) == "heart" && lib.filter.cardRecastable(card, player))) return false;
							// 该装备仍在场上（效果来源消失则不可借）
							if (!game.hasPlayer(target => target.getCards("e").some(card => get.skillsFromEquips([card]).includes(s)))) return false;
							// 原技能自身 filter 以"你"为语境复评（异常按不可发动处理）
							const equipInfo = lib.skill[s];
							if (equipInfo.filter) {
								try {
									if (!equipInfo.filter(event, player)) return false;
								} catch (e) {
									return false;
								}
							}
							return true;
						},
						// 找到当前提供该效果的装备牌（可能已易主，每次现查）
						equipCardOf() {
							return game.filterPlayer(target2 => target2.getCards("e").some(card => get.skillsFromEquips([card]).includes(s)))
								.map(target2 => target2.getCards("e").find(card => get.skillsFromEquips([card]).includes(s)))
								.find(Boolean);
						},
						async cost(event, trigger, player) {
							const card = lib.skill[m].equipCardOf();
							const equipName = card ? get.translation(card.name) : get.translation(s);
							const hearts = player.getCards("he", c => get.suit(c) == "heart" && lib.filter.cardRecastable(c, player));
							// 已发动过同名效果 → 后果提前告知，玩家可据此决定是否仍要发动
							let warn = "";
							if (card && player.getStorage("qunyou_quanwang_used").includes(card.name)) {
								warn = `<br><span class="yellowtext">你发动过同名效果：${equipName}，本次结算后将须翻面${player.hasSkill("qunyou_daimang") ? "或失去【殆鋩】" : ""}。</span>`;
							}
							const prompt = `权惘：是否重铸所有♥牌（${hearts.length}张），发动【${equipName}】的效果？${warn}`;
							// 与原生 cost 写法一致：取消 → 无 bool，引擎直接 return，不进入 content
							event.result = await player.chooseBool(prompt).set("ai", () => {
								// 装备效果本身值得一用，且♥牌可再摸回；已发动过（要翻面）时更保守
								const equipId = card ? card.name : s;
								const costly = player.getStorage("qunyou_quanwang_used").includes(equipId);
								// 只能翻面时，残局（场上角色≤2）翻面的损失最大，不主动付这个代价
								if (costly && !player.hasSkill("qunyou_daimang")) {
									return false;
								}
								return true;
							}).forResult();
						},
						async content(event, trigger, player) {
							trigger._qunyou_quanwang_done = true;
							player._qunyou_quanwang_flowing = true;
							try {
								// ① 代价：重铸所有♥牌（含 he 区）
								const hearts = player.getCards("he", card => get.suit(card) == "heart" && lib.filter.cardRecastable(card, player));
								if (hearts.length) await player.recast(hearts);
								// ② 同名效果惩罚：发动过同名效果 → 翻面或失去〖殆鋩〗
								const equipName = lib.skill[m].equipCardOf()?.name;
								if (equipName && player.getStorage("qunyou_quanwang_used").includes(equipName)) {
									const options = ["翻面"];
									if (player.hasSkill("qunyou_daimang")) options.push("失去殆鋩");
									const pen = await player
										.chooseControl(options)
										.set("prompt", "权惘：你发动过同名效果")
										.set("ai", () => (player.hasSkill("qunyou_daimang") ? options[options.length - 1] : options[0]))
										.forResult();
									if (pen.control == "翻面") await player.turnOver();
									else player.removeSkill("qunyou_daimang");
								}
								// ③ 记录（mark 同步刷新）：首次发动没有后续，靠这里区分
								if (equipName) {
									player.storage.qunyou_quanwang_used.push(equipName);
									// 第二个参数 true = syncStorage，浮窗内容才会反映最新已发动列表
									player.markSkill("qunyou_quanwang", true);
								}
								// ④ 以"你"为语境结算原装备效果（同一触发事件）
								const info = lib.skill[s];
								if (info?.content) {
									const skillEvent = game.createEvent(s + "_quanwang");
									skillEvent.player = player;
									skillEvent._trigger = trigger;
									skillEvent.setContent(info.content);
									await skillEvent.forResult();
								}
								// ⑤ 权惘上升一格
								lib.qunyou_skillMove(player, "qunyou_quanwang", 1);
							} finally {
								player._qunyou_quanwang_flowing = false;
							}
						},
					};
				}
				player.addSkill(m);
				owned.push(m);
			}
		},
		subSkill: {
			sync: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["equipAfter", "loseAfter", "loseAsyncAfter", "dieAfter"] },
				async content(event, trigger, player) {
					// 触发期异常会杀死引擎事件链（表现为游戏卡死），这里兜底
					try {
						lib.skill.qunyou_quanwang.syncMirrors(player);
					} catch (e) {
						console.error("qunyou_quanwang syncMirrors error:", e);
					}
				},
			},
		},
	},
	// === 趋势 ===
	qunyou_qushi: {
		audio: 2,
		trigger: { player: ["chooseToRespondBefore", "chooseToUseBefore"] },
		direct: true,
		filter(event, player) {
			if (event.responded) return false;
			if (player.hasSkill("qunyou_qushi_used")) return false;
			if (_status.currentPhase === player) return false;
			if (!player.hasUseTarget({ name: "dz_mantianguohai", isCard: true })) return false;
			return ["sha", "shan", "tao", "jiu"].some((name) => event.filterCard({ name, isCard: true }, player, event));
		},
		async content(event, trigger, player) {
			const { bool } = await player
				.chooseBool(get.prompt("qunyou_qushi"), "视为使用一张【瞒天过海】")
				.set("ai", () => {
					if (player.isDying()) return false;
					return player.getUseValue({ name: "dz_mantianguohai", isCard: true }) > 1;
				})
				.forResult();
			if (!bool) return;
			player.logSkill("qunyou_qushi");
			player.addTempSkill("qunyou_qushi_used", "roundStart");
			await player.chooseUseTarget({ name: "dz_mantianguohai", isCard: true, storage: { qunyou_qushi: true } });
		},
		group: ["qunyou_qushi_record", "qunyou_qushi_usable"],
		subSkill: {
			used: {
				charlotte: true,
			},
			record: {
				charlotte: true,
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return event.card?.storage?.qunyou_qushi;
				},
				content(event, trigger, player) {
					const evtx = trigger;
					const names = [];
					for (const evt of player.getHistory("gain")) {
						if (evt.getParent("useCard") !== evtx) continue;
						for (const card of evt.cards ?? []) {
							const type = get.type(card, false);
							if (type !== "basic" && type !== "trick") continue;
							const name = get.name(card, false);
							if (!names.includes(name)) names.push(name);
						}
					}
					if (!names.length) return;
					player.addTempSkill("qunyou_qushi_mark", { global: "phaseAfter" });
					player.markAuto("qunyou_qushi_mark", names);
				},
				sub: true,
				sourceSkill: "qunyou_qushi",
			},
			mark: {
				charlotte: true,
				onremove: true,
				mark: true,
				intro: {
					content: "本回合你可视为使用或打出：$",
				},
				sub: true,
			},
			usable: {
				enable: ["chooseToUse", "chooseToRespond"],
				filter(event, player) {
					const list = player.storage.qunyou_qushi_mark ?? [];
					if (!list.length) return false;
					return list.some((name) => event.filterCard({ name, isCard: true }, player, event));
				},
				chooseButton: {
					dialog(event, player) {
						const list = (player.storage.qunyou_qushi_mark ?? []).filter((name) => event.filterCard({ name, isCard: true }, player, event));
						if (!list.length) return ui.create.dialog("趋势：无可视为使用或打出的即时牌");
						return ui.create.dialog("趋势：选择一张要视为使用或打出的牌", [list, "vcard"]);
					},
					check(button) {
						const player = get.player();
						return player.getUseValue({ name: button.link[2], isCard: true });
					},
					backup(links, player) {
						return {
							audio: "qunyou_qushi",
							sourceSkill: "qunyou_qushi",
							viewAs: { name: links[0][2], isCard: true },
							filterCard: () => false,
							selectCard: -1,
							popname: true,
						};
					},
					prompt(links) {
						return `趋势：视为使用或打出${get.translation(links[0][2])}`;
					},
				},
				hiddenCard(player, name) {
					return (player.storage.qunyou_qushi_mark ?? []).includes(name);
				},
				ai: {
					order: 7,
					// 响应预检三件套：标记池里有对应牌名才让杀/闪/桃的响应窗口评估到本技能
					respondSha: true,
					respondShan: true,
					save: true,
					skillTagFilter(player, tag) {
						if (tag == "respondSha") return (player.storage.qunyou_qushi_mark ?? []).includes("sha");
						if (tag == "respondShan") return (player.storage.qunyou_qushi_mark ?? []).includes("shan");
						if (tag == "save") return (player.storage.qunyou_qushi_mark ?? []).includes("tao");
						return false;
					},
					result: {
						player: 1,
					},
				},
			},
		},
	},
// === 驅炎 ===
	// —— 驅炎（觉醒技）——
	qunyou_quyan: {
		audio: 2,
		juexingji: true,
		skillAnimation: true,
		animationColor: "fire",
		trigger: { player: "phaseUseAfter" },
		forced: true,
		filter(event, player) {
			if (player.storage.qunyou_quyan) {
				return false;
			}
			const log = player.storage.qunyou_yewang_marklog || [];
			// 只看本回合【出牌阶段内】的记录：摸牌阶段的 draw 记录 stage 是 phaseDraw，不算"本阶段摸牌"
			const inStage = log.filter(item => item.phase == game.phaseNumber && item.stage == "phaseUse");
			const usedXianqu = inStage.some(item => item.kind == "mark" && item.mark == "qunyou_xianqu_mark");
			const drawHits = inStage.filter(item => item.kind == "draw");
			const noDraw = !drawHits.length;
			return usedXianqu && noDraw;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			player.addSkill("qunyou_quyan_extra");
		},
	},
// === 驅炎 ===
	qunyou_quyan_extra: {
		name: "驅炎",
		charlotte: true,
		audio: "qunyou_quyan",
		// 觉醒后的常驻效果以 mark 可视化：图标字"炎"，悬浮文本=常驻效果描述
		mark: true,
		marktext: "炎",
		intro: { name: "驅炎", content: "此后你获得过牌的出牌阶段结束时，你分配1点火焰伤害。" },
		trigger: { global: "phaseUseAfter" },
		forced: true,
		filter(event, player) {
			if (!player.isIn()) {
				return false;
			}
			// 你本出牌阶段获得过牌（限定 stage=phaseUse，摸牌阶段的获得不算）
			const log = player.storage.qunyou_yewang_marklog || [];
			return log.some(item => (item.kind == "gain" || item.kind == "draw") && item.phase == game.phaseNumber && item.stage == "phaseUse");
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseTarget("驅炎：分配1点火焰伤害给一名角色", () => true, true)
				.set("ai", target => get.damageEffect(target, player, player, "fire"))
				.forResult();
			if (result?.bool && result?.targets?.length) {
				await result.targets[0].damage(player, 1, "fire");
			}
		},
	},
// === 燃陳 ===
	qunyou_ranchen: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { global: ["roundStart", "roundEnd"] },
		// ⚠️ roundStart / roundEnd 都是在 **phase 事件**上派发的（content.js:3283 / 4076），
		// 所以 event.name 恒为 "phase"，必须用 filter 的第三个参数 name / content 里的 event.triggername
		filter(event, player, name) {
			// 结束时只在本轮开始时确实跑过才处理（storage 里存的是 {top}，top 可能为 null）
			if (name === "roundEnd") {
				return player.storage.qunyou_ranchen != null;
			}
			return true;
		},
		async content(event, trigger, player) {
			const name = event.triggername;
			// 「体力值唯一最高的角色」：并列最高视为不存在
			const uniqueTop = () => {
				let top = null,
					count = 0;
				for (const current of game.filterPlayer((p) => p.isIn())) {
					if (!top || current.hp > top.hp) {
						top = current;
						count = 1;
					} else if (current.hp == top.hp) {
						count++;
					}
				}
				return count === 1 ? top : null;
			};
			const top = uniqueTop();
			if (name === "roundStart") {
				player.storage.qunyou_ranchen = { top };
				// 每轮开始时若没有体力值唯一最多的角色 → 你摸两张牌
				if (!top && player.isIn()) await player.draw(2);
				return;
			}
			const last = player.storage.qunyou_ranchen?.top || null;
			delete player.storage.qunyou_ranchen;
			// 情况 2：本轮结束时不存在唯一最多 → 无事发生（但仍按新描述摸两张牌）
			if (!top) {
				if (player.isIn()) await player.draw(2);
				return;
			}
			// 情况 3：与本轮开始时相同 → 其减 X 点体力上限（X 为其手牌数）
			if (last && last == top) {
				player.logSkill("qunyou_ranchen", top);
				const x = top.countCards("h");
				if (x > 0 && top.isIn()) await top.loseMaxHp(x);
				return;
			}
			// 情况 1：本轮开始时不存在唯一最多，或两轮角色不同 → 你指定一名角色视为对其使用一张【决斗】
			player.logSkill("qunyou_ranchen");
			const res = await player
				.chooseTarget("燃陳：指定一名角色视为对其使用一张【决斗】", 1, (card, p, target) => target != top)
				.set("ai", (target) => (get.attitude(target, top) < 0 ? 1 : -1))
				.forResult();
			if (!res?.bool || !res.targets?.length || !top.isIn()) return;
			await res.targets[0].useCard({ name: "juedou", isCard: true }, [top], false, "qunyou_ranchen");
		},
		onremove(player) {
			delete player.storage.qunyou_ranchen;
		},
	},
// === 荣国 ===
	qunyou_rongguo: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return qunyou_rongguo_targets(player).length > 0;
		},
		async content(event, trigger, player) {
			let stoppedByFailure = false;
			const nonWinners = [];
			while (player.isIn()) {
				const targets = lib.qunyou_rongguo_targets(player);
				if (!targets.length) {
					break;
				}
				const targetResult = await player
					.chooseTarget(get.prompt("qunyou_rongguo"), "与一名其他角色拼点", true, (card, p, target) => {
						return lib.qunyou_rongguo_targets(p).includes(target);
					})
					.set("ai", (target) => {
						const player = get.player();
						return -get.attitude(player, target) / Math.max(1, target.countCards("h"));
					})
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) {
					break;
				}
				const target = targetResult.targets[0];
				player.logSkill("qunyou_rongguo", target);
				const compare = await player.chooseToCompare(target).forResult();
				if (!compare) {
					break;
				}
				const losers = compare.tie ? [player, target] : compare.bool ? [target] : [player];
				for (const current of losers) {
					if (current && !nonWinners.includes(current)) {
						nonWinners.push(current);
					}
				}
				if (!compare.bool) {
					stoppedByFailure = true;
					for (const current of nonWinners) {
						if (!current?.isIn()) {
							continue;
						}
						if (!game.hasPlayer((dest) => dest !== current && current.canUse({ name: "sha", isCard: true }, dest, false))) {
							continue;
						}
						await current
							.chooseUseTarget({ name: "sha", isCard: true }, true, false)
							.set("prompt", "荣国：视为使用一张【杀】")
							.forResult();
					}
					break;
				}
				const compareCards = lib.qunyou_rongguo_compareCards(compare);
				if (compareCards.length) {
					const put = await player
						.chooseCardButton("荣国：是否将一张拼点牌置于牌堆顶？", compareCards, false)
						.set("ai", (button) => {
							return get.value(button.link, get.player()) - 4;
						})
						.forResult();
					if (put?.bool && put.links?.length) {
						const [card] = put.links;
						if (["o", "d"].includes(get.position(card, true))) {
							game.log(player, "将", card, "置于牌堆顶");
							await game.cardsGotoPile([card], "insert");
						}
					}
				}
				const continueTargets = lib.qunyou_rongguo_targets(player);
				if (!continueTargets.length) {
					break;
				}
				const goon = await player
					.chooseBool("荣国：是否继续拼点？")
					.set("ai", () => {
						const p = get.player();
						if (p.countCards("h") < 3) return false;
						if (!lib.qunyou_rongguo_targets(p).length) return false;
						const nums = p.getCards("h").map((c) => get.number(c, p)).sort((a, b) => b - a);
						if (nums[0] >= 11) return true;
						return nums[0] >= 9 && nums[1] >= 8;
					})
					.forResult();
				if (!goon?.bool) {
					break;
				}
			}
			if (!stoppedByFailure && player.isIn()) {
				const num = player.maxHp - player.countCards("h");
				if (num > 0) {
					await player.draw(num);
				}
			}
		},
		ai: {
			order: 7,
			result: {
				player: 1,
			},
		},
	},
// === 冠勇 ===
qunyou_sc1_guanyong: {
    audio: "ext:群友设计/audio:2", // 直接使用音频文件名
    trigger: { global: "damageEnd" }, // 一名角色受到伤害后
    forced: true, // 锁定技
    filter(event, player) {
        const target = event.player;

        if (!target || !target.isIn()) return false;
        if (player.storage.qunyou_sc1_guanyong_marked?.includes(target)) return false;
        if (target !== player) {
            return target.countCards("h") > 0;
        } else {
            return player.countCards("h") > 0;
        }
    },
    async content(event, trigger, player) {
        if (!player.storage.qunyou_sc1_guanyong_marked) player.storage.qunyou_sc1_guanyong_marked = [];

		var num = Math.random() < 0.5 ? 1 : 2;
        
        // 2. 拼接出完整的文件名：qunyou_sc1_guanyong1 或 qunyou_sc1_guanyong2
        // game.playSkillAudio(文件名, false, 'ext:扩展名')

        const target = trigger.player;
        let card = null;

        // 1. 获得或展示手牌
        if (target !== player) {
            // 你获得其一张手牌（通过 gainPlayerCard 自动亮出或直接获取并触发 log）
            const result = await player.gainPlayerCard(target, "h", true).forResult();
            if (result && result.cards && result.cards.length) {
                card = result.cards[0];
            }
        } else {
            // 若其为你则改为你展示一张手牌
            const result = await player.chooseCard("冠勇：展示一张手牌", "h", true).forResult();
            if (result && result.cards && result.cards.length) {
                card = result.cards[0];
                await player.showCards([card], `${get.translation(player)}因【冠勇】展示了手牌`);
            }
        }

        if (!card) return; // 如果未能成功获取或展示牌则中止

        player.storage.qunyou_sc1_guanyong_marked.add(target);
        if (!player.hasSkill("qunyou_sc1_guanyong_clear")) {
            player.addTempSkill("qunyou_sc1_guanyong_clear", { global: "roundStart" });
        }

        // 2. 检测牌的属性与类型
        const isRed = get.color(card, player) === "red";
        const isBasic = get.type(card, player) === "basic";

        // 红色牌：你摸一张牌
        if (isRed) {
            await player.draw(1);
        }

        // 基本牌：令此牌造成的伤害或回复的体力+1
        if (isBasic) {
            // 在卡牌本体上做个标记，以供伤害/回复事件检测
            card.storage.qunyou_sc1_guanyong_plus = true;
            player.addGaintag([card], "qunyou_sc1_guanyong_mark");
            
            player.addSkill("qunyou_sc1_guanyong_modifier");
            if (!player.hasSkill("qunyou_sc1_guanyong_cleanup")) {
                player.addSkill("qunyou_sc1_guanyong_cleanup");
            }
        }

		if(isRed && isBasic) {
        player.popup("乘势", "fire");
        if (get.owner(card) === player && ["h", "e"].includes(get.position(card))) {
            // 检查无距离和次数限制下是否可以使用
            // 临时添加无视距离和次数的技能效果，以使 chooseToUse 能够正确检测该牌可用
            player.addTempSkill("qunyou_sc1_guanyong_infinite");
            
            const useResult = await player.chooseToUse({
                prompt: `冠勇：使用【${get.translation(card)}】（无距离和次数限制），若无法使用则取消以将其弃置`,
                filterCard: (c) => c === card,
                forced: false // 这里给玩家选择使用的机会，如果卡牌符合规则能用就用，点取消或者不能用就自动弃置
            }).forResult();

            player.removeSkill("qunyou_sc1_guanyong_infinite");

            if (!useResult || !useResult.bool) {
                // 无法使用或取消使用，则直接弃置
                await player.discard(card);
            }
            // 无论使用成功还是弃置成功，回复一点体力
            await player.recover(1);
        	}
		}
	},
},
qunyou_sc1_guanyong_cleanup: {
    charlotte: true,
    trigger: { global: "loseAsyncAfter" },
    forced: true,
    popup: false,
    silent: true,
    filter(event, player) {
        const cards = event.getl(player)?.cards2 || [];
        if (!cards.some(c => get.itemtype(c) == "card" && c.storage?.qunyou_sc1_guanyong_plus)) return false;
        // 正在使用中不清理（+1 效果仍需 storage），等 modifier 的 content 负责清理
        if (event.getParent(evt => evt.name === "useCard", false, true)) return false;
        return true;
    },
    content(event, trigger, player) {
        const cards = trigger.getl(player).cards2;
        for (const card of cards) {
            if (get.itemtype(card) == "card" && card.storage?.qunyou_sc1_guanyong_plus) {
                delete card.storage.qunyou_sc1_guanyong_plus;
                player.removeGaintag("qunyou_sc1_guanyong_mark", card);
            }
        }
    },
},
qunyou_sc1_guanyong_clear: {
    charlotte: true,
    onremove: (player) => {
        delete player.storage.qunyou_sc1_guanyong_marked;
    },
},
qunyou_sc1_guanyong_infinite: {
    charlotte: true,
    mod: {
        cardUsable(player, card) {
            return Infinity; // 无次数限制
        },
        targetInRange(player, card, target) {
            return true; // 无距离限制
        }
    }
},
qunyou_sc1_guanyong_modifier: {
    charlotte: true,
    trigger: {
        source: "damageBegin1",   // 伤害造成前
        player: "recoverBegin1"   // 回复进行前
    },
    forced: true,
    popup: false,
    filter(event, player) {
        // 检查造成伤害或回复的牌是否带有刚刚被标记的属性
        return event.card && event.card.storage && event.card.storage.qunyou_sc1_guanyong_plus === true;
    },
    content(event, trigger, player) {
        trigger.num++; // 伤害值或回复量 +1
        // 「应势/冠勇」标记以 gaintag 形式挂在真实牌上；trigger.card 可能是虚拟牌（无 removeGaintag 方法），
        // 故改走 player.removeGaintag，并对虚拟牌取其底牌清理（真实牌上从未打过标记也无副作用）
        const markCards = get.itemtype(trigger.card) == "card" ? [trigger.card] : (trigger.card.cards || []).filter((c) => get.itemtype(c) == "card");
        if (markCards.length) player.removeGaintag("qunyou_sc1_guanyong_mark", markCards);
        delete trigger.card.storage.qunyou_sc1_guanyong_plus;
        game.log(trigger.card, "受到【冠勇】加成，效果+1");
    },
},
// === 平征 ===
qunyou_sc1_pingzheng: {
    audio: 2,
    ai: {
        order: 5,
        result: { player: 1 },
    },
    trigger: { player: "phaseUseBegin" },
    // 出牌阶段开始时即可发动
    filter(event, player) {
        return game.hasPlayer(current => current !== player);
    },
    // 使用 check / cost 询问，把失去体力改为玩家可以选择的项
    async cost(event, trigger, player) {
        event.result = await player.chooseBool(
            get.prompt2("qunyou_sc1_pingzheng"),
            "是否失去1点体力，令至多两名其他角色各选择一项？"
        ).set("ai", () => {
            // AI 判断：若体力大于1且场上有敌人，则倾向于发动
            return player.hp > 1 && game.hasPlayer(current => current !== player && get.attitude(player, current) < 0);
        }).forResult();
    },
    async content(event, trigger, player) {
        // 此时玩家点击了确定，尝试失去1点体力，如果失去了才执行后续
        const loseResult = await player.loseHp(1);
        
        // 确保失去体力成功，且自己依然在场，再选择目标
        if (!player.isIn()) return;

        // 令你选择至多两名其他角色
        const targetResult = await player.chooseTarget(
            "平征：请选择至多两名其他角色",
            [1, 2], // 至多两名
            (card, player, target) => target !== player
        ).set("ai", (target) => {
            // 选项一=自己摸1并对目标决斗：评估决斗对目标的净效果 + 态度
            const p = _status.event.player;
            const eff = get.effect(target, { name: "juedou" }, p, p);
            return eff - get.attitude(p, target) * 0.5;
        }).forResult();

        if (targetResult && targetResult.bool && targetResult.targets?.length) {
            const targets = targetResult.targets.slice();
            
            // 依次执行
            for (const target of targets) {
                if (!target.isIn() || !player.isIn()) continue;

                // 检查目标是否有两张相同颜色的手牌
                const handcards = target.getCards("h");
                const redCount = handcards.filter(c => get.color(c, target) === "red").length;
                const blackCount = handcards.filter(c => get.color(c, target) === "black").length;
                const canChooseOption2 = (redCount >= 2 || blackCount >= 2);

                const controls = ["选项一：令其摸一张牌并视为对其决斗"];
                if (canChooseOption2) {
                    controls.push("选项二：交给他两张相同颜色的手牌");
                }

                const choiceResult = await target.chooseControl(controls)
                    .set("prompt", `平征：请对 ${get.translation(player)} 选择一项执行`)
                    .set("ai", () => {
                        if (get.attitude(target, player) > 0 && canChooseOption2) {
                            return "选项二：交给他两张相同颜色的手牌";
                        }
                        return "选项一：令其摸一张牌并视为对其决斗";
                    }).forResult();

                if (choiceResult && choiceResult.control) {
                    if (choiceResult.control.includes("选项一")) {
                        await player.draw(1);
                        if (player.isIn() && target.isIn()) {
                            await player.useCard({ name: "juedou", isCard: true }, target, false);
                        }
                    } else if (choiceResult.control.includes("选项二")) {
                        const giveResult = await target.chooseCard(
                            "平征：请选择两张相同颜色的手牌交给 " + get.translation(player),
                            2, true,
                            (card, target) => {
                                const chosen = _status.event.cards || [];
                                if (chosen.length === 0) return true;
                                return get.color(card, target) === get.color(chosen[0], target);
                            }
                        ).set("ai", (card) => {
                            return 6 - get.value(card);
                        }).forResult();

                        if (giveResult && giveResult.bool && giveResult.cards?.length === 2) {
                            await target.give(giveResult.cards, player);
                        }
                    }
                }
            }
        }
    }
},
// === 上兵 ===
qunyou_shangbing: {
	audio: 2,
	enable: ["chooseToUse", "chooseToRespond"],
	filter(event, player) {
		return player.countCards("h") >= 2;
	},
	chooseButton: {
		dialog(event, player) {
			var list = [];
			for (var name of lib.inpile) {
				if (get.type(name) !== "basic") continue;
				if (event.filterCard(get.autoViewAs({ name }, "unsure"), player, event)) {
					list.push(["基本", "", name]);
				}
			}
			if (event.filterCard(get.autoViewAs({ name: "wuxie" }, "unsure"), player, event)) {
				list.push(["锦囊", "", "wuxie"]);
			}
			return ui.create.dialog("上兵", [list, "vcard"], "hidden");
		},
		filter(button, player) {
			var evt = _status.event.getParent();
			return evt.filterCard({ name: button.link[2], isCard: true }, player, evt);
		},
		check(button) {
			if (_status.event.getParent().type != "phase") return 1;
			var player = _status.event.player;
			return player.getUseValue({ name: button.link[2] }, null, true);
		},
		backup(links, player) {
			return {
				filterCard(card, player) { return get.position(card) === "h"; },
				selectCard() { return _status.event.player.countCards("h") - 1; },
				position: "h",
				viewAs: { name: links[0][2], isCard: true },
				popname: true,
				check(card) {
					return 6 - get.value(card);
				},
				precontent() {
					player.storage.qunyou_shangbing_lastName = event.result.card.name;
					player.storage.qunyou_shangbing_lastCount = event.result.cards.length;
				},
			};
		},
		prompt(links, player) {
			return "将" + get.cnNumber(player.countCards("h") - 1) + "张手牌当【" + get.translation(links[0][2]) + "】使用或打出";
		},
	},
	hiddenCard(player, name) {
		if (player.countCards("h") < 2) return false;
		if (name === "wuxie") return true;
		if (get.type(name) === "basic") return true;
		return false;
	},
	group: "qunyou_shangbing_lose",
	ai: {
		respondSha: true,
		respondShan: true,
		save: true,
		skillTagFilter(player, tag) {
			return player.countCards("h") >= 2;
		},
		order: 1,
		result: { player: 1 },
	},
	subSkill: {
		lose: {
			trigger: { player: "loseAfter" },
			filter(event, player) {
				const hs = event.getl(player)?.hs;
				return hs?.length === 1 && !player.countCards("h") && player.storage.qunyou_shangbing_lastName;
			},
			async content(event, trigger, player) {
				const card = trigger.getl(player).hs[0];
				await player.showCards(card, get.translation(player) + "发动了【上兵】");
				const lastName = player.storage.qunyou_shangbing_lastName;
				if (lastName && get.name(card) === lastName) {
					const X = player.storage.qunyou_shangbing_lastCount || 0;
					if (X > 0) await player.draw(X);
				}
			},
		},
		backup: {},
	},
},
// === 摄魂 ===
	qunyou_shehun: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((target) => target != player && target.hasDiscardableCards(player, "he"));
		},
		filterTarget(card, player, target) {
			return target != player && target.hasDiscardableCards(player, "he");
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			// harvested：本次流程中以此法弃置的红色牌（流程结束后由你获得）
			const harvested = [];
			while (player.isIn() && target.isIn() && target.hasDiscardableCards(player, "he")) {
				// 每张【树上开花】都是独立的 useCard 事件：可被无懈可击响应；
				// 原版结算由 qunyou_shehun_effect 在 kaihuaBegin 时机拦截改写（织乱 threed_zhi_luan 同款模式）；
				// 被无懈则本次无弃置、无展示（record 保持为空）→ 按「均为黑色」处理，直接结束整个流程
				const record = { discarded: [], shown: [] };
				await player.useCard(
					{ name: "kaihua", storage: { qunyou_shehun: record } },
					target,
					false,
					"qunyou_shehun"
				);
				for (const card of record.discarded) {
					if (get.color(card) == "red" && !harvested.includes(card)) {
						harvested.push(card);
					}
				}
				// 无懈成功或无牌可弃：本次无弃置且无展示 → 直接结束整个流程（此前已确认的规则）
				if (!record.discarded.length && !record.shown.length) {
					break;
				}
				// 停止判定：本次弃置的牌全黑，或本次展示的牌全黑 → 结束流程；
				// 空集合（如目标没有手牌、未发生展示）不算满足，只按实际弃置/展示的牌判断
				if (
					(record.discarded.length && record.discarded.every((card) => get.color(card) == "black"))
					|| (record.shown.length && record.shown.every((card) => get.color(card) == "black"))
				) {
					break;
				}
			}
			// 流程结束后，获得所有仍在弃牌堆中的红色牌
			const gains = harvested.filter((card) => get.position(card, true) == "d");
			if (gains.length && player.isIn()) {
				await player.gain(gains, "gain2");
			}
		},
		ai: {
			order: 7,
			result: {
				player: 1,
				target: -1,
			},
		},
		group: ["qunyou_shehun_effect"],
		subSkill: {
			// 拦截子技能：卡牌子事件（名字=牌名，content.js:9436）在 Begin 阶段先派 useCardToBegin（gameEvent.js:216，
			// 无懈 _wuxie 也挂此时机且 priority 5 先于本技能结算），故此时无懈已结算完毕；
			// _neutralized/_cancelled 防无懈成功或事件已被取消后误执行
			effect: {
				charlotte: true,
				name: "摄魂",
				trigger: { player: "useCardToBegin" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					// 只拦截摄魂流程中带标记的虚拟【树上开花】；牌堆里的真实树上开花原样结算，零影响
					return event.skill == "qunyou_shehun"
						&& event.card?.name == "kaihua"
						&& event.card?.storage?.qunyou_shehun
						&& !event._neutralized
						&& !event._cancelled;
				},
				async content(event, trigger, player) {
					// 取消原版【树上开花】结算（目标自己弃牌→摸牌），改按摄魂流程执行
					trigger.cancel();
					const target = trigger.targets[0];
					const record = trigger.card.storage.qunyou_shehun;
					if (!target?.isIn() || !target.hasDiscardableCards(player, "he")) {
						return;
					}
					// 弃置前快照其装备区：「帐灯」生效期间，从装备区弃出的牌按基本牌（酒）处理，不触发「弃装备多摸一张」
					const equips = target.getCards("e");
					const result = await player
						.discardPlayerCard({
							target,
							position: "he",
							selectButton: [1, 2],
							forced: true,
							visible: true,
							prompt: `树上开花：弃置${get.translation(target)}一至两张牌`,
						})
						.forResult();
					const cards = result?.cards || [];
					record.discarded = cards.slice(0);
					record.shown = [];
					if (!cards.length) {
						return;
					}
					// 展示（弃置后、摸牌前）：目标没有手牌时跳过此步骤
					if (target.countCards("h") > 0) {
						const show = target.showHandcards(`树上开花：展示${get.translation(target)}的所有手牌`);
						await show;
						record.shown = show.cards || [];
					}
					const countEquip = cards.some((card) => equips.includes(card)) && !player.hasSkill("qunyou_zhandeng_active");
					await target.draw(cards.length + (countEquip ? 1 : 0));
				},
			},
		},
	},
	// === 神离 ===
	qunyou_shenli: {
		audio: 2,
		locked: true,
		forced: true,
		// 与合众同拍：yingbian 时机
		trigger: { player: "yingbian" },
		filter(event, player) {
			// 多目标锦囊牌
			if (!event.targets || event.targets.length <= 1 || get.type2(event.card) != "trick") {
				return false;
			}
			if (!lib.yingbian.condition.complex.has("zhuzhan")) return false;
			// 牌自带原版助战/force 应变时不再让位：神离的助战窗口照常开启，与原生助战（若有）一起结算
			// 带有助战/force 以外其他应变条件的牌仍由原生系统结算
			return get.yingbianConditions(event.card).every(condition => condition == "zhuzhan" || condition == "force");
		},
		async content(event, trigger, player) {
			// 复用原生助战窗口工厂；AI 按助战者身份与牌性质分档
			trigger.yingbianZhuzhanAI = (asked, card, source, targets) => cardx => {
				const idx = source.skills.indexOf("clanguming");
				// 沽名是否已降至最后一个可见技能位（此时下降不给拥有者带来移动收益）
				const atBottom = idx >= 0 && !source.skills.slice(idx + 1).some(skill => lib.translate[skill + "_info"]);
				if (targets && targets.includes(asked)) {
					// 助战者是目标：伤害牌目标助战=躲避伤害（沽名在末位时更划算）；
					// 无中生有（收益牌）、铁索连环（中性牌）等目标不助战
					if (get.tag(card, "damage") > 0) {
						return (get.tag(card, "damage") || 1) * 3 + (atBottom ? 3 : 0) - get.value(cardx);
					}
					return 0;
				}
				// 非目标：助战=摸一张牌，仅队友愿意（顺带帮沽名下降）
				if (get.attitude(asked, source) <= 0) return 0;
				return 4 - get.value(cardx);
			};
			const next = lib.yingbian.condition.complex.get("zhuzhan")(trigger);
			// 自定义 AI 只作用于神离自己的助战窗口，不影响原生助战窗口
			delete trigger.yingbianZhuzhanAI;
			await next;
			if (!next.result?.bool) return;
			// 首个助战者生效：是此牌目标则排除自己，否则摸一张牌 + 沽名下降一格
			const assistant = next.zhuzhanresult;
			if (trigger.targets.includes(assistant)) {
				trigger.excluded.add(assistant);
				game.log(assistant, "不再被", trigger.card, "结算");
			} else {
				await assistant.draw();
			}
			lib.qunyou_gumingMove(player, -1);
		},
	},
// === 审时 ===
	qunyou_shenshi: {
		audio: 2,
		trigger: { target: "useCardToTargeted" },
		direct: true,
		filter(event, player) {
			if (player.countCards("he") < 3) {
				return false;
			}
			if (!(get.type2(event.card, false) == "basic" || qunyou_chouci_isNormalTrick(event.card))) {
				return false;
			}
			const phase = event.getParent("phase");
			return qunyou_shenshi_areaTargets(event.card, player, event.player).length > 0 || qunyou_shenshi_getTurnDiscardCards(phase).length > 0;
		},
		async content(event, trigger, player) {
			const phase = trigger.getParent("phase");
			const discardCards = lib.qunyou_shenshi_getTurnDiscardCards(phase);
			const areaTargets = lib.qunyou_shenshi_areaTargets(trigger.card, player, trigger.player);
			if (!discardCards.length && !areaTargets.length) {
				return;
			}
			const boolResult = await player
				.chooseBool(get.prompt("qunyou_shenshi"), "你可以用三张牌交换一名角色区域或本回合弃牌堆的一张牌")
				.set("ai", () => player.countCards("he") >= 5 ? 1 : 0)
				.forResult();
			if (!boolResult?.bool) {
				return;
			}
			const cardResult = await player
				.chooseCard("he", 3, true, "审时：选择三张用于交换的牌")
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			if (!cardResult?.bool || cardResult.cards?.length != 3) {
				return;
			}
			const costCards = cardResult.cards.slice();
			let mode = null;
			if (areaTargets.length && discardCards.length) {
				const control = await player
					.chooseControl(["交换角色区域里的牌", "交换本回合弃牌堆的牌"])
					.set("prompt", "审时：选择交换来源")
					.set("ai", () => player.countCards("he") >= 5 ? "交换角色区域里的牌" : "交换本回合弃牌堆的牌")
					.forResult();
				mode = control.control == "交换本回合弃牌堆的牌" ? "discard" : "area";
			} else {
				mode = areaTargets.length ? "area" : "discard";
			}
			let exchangeTarget = null;
			let gainedCard = null;
			if (mode == "area") {
				const targetResult = await player
					.chooseTarget("审时：选择一名角色，交换其区域里的一张牌", true, (card, player, target) => {
						return lib.qunyou_shenshi_areaTargets(trigger.card, player, trigger.player).includes(target);
					})
					.set("ai", (target) => -get.attitude(get.player(), target) + target.countCards("j") + target.countCards("e") * 0.5)
					.forResult();
				if (!targetResult?.bool || !targetResult.targets?.length) {
					return;
				}
				exchangeTarget = targetResult.targets[0];
				const zoneResult = await player.choosePlayerCard(exchangeTarget, "hej", true).set("visible", true).forResult();
				gainedCard = zoneResult?.cards?.[0] || zoneResult?.links?.[0];
				if (!gainedCard) {
					return;
				}
				await player.gain(gainedCard, exchangeTarget, "giveAuto", "bySelf");
				if (exchangeTarget.isIn()) {
					await exchangeTarget.gain(costCards, player, "giveAuto");
				} else {
					await player.loseToDiscardpile(costCards);
				}
				const fewer = player.countCards("h") < exchangeTarget.countCards("h") ? player : player.countCards("h") > exchangeTarget.countCards("h") ? exchangeTarget : null;
				const canAdjust = lib.qunyou_shenshi_canAddTarget(trigger.getParent(), trigger.player, exchangeTarget) || lib.qunyou_shenshi_canRemoveTarget(trigger.getParent(), exchangeTarget);
				let choice = null;
				if (fewer && canAdjust) {
					const control = await player
						.chooseControl(["令手牌较少者摸一张牌并明置", "添加或减少其为此牌目标"])
						.set("prompt", "审时：请选择后续效果")
						.set("ai", () => "添加或减少其为此牌目标")
						.forResult();
					choice = control.control;
				} else if (fewer) {
					choice = "令手牌较少者摸一张牌并明置";
				} else if (canAdjust) {
					choice = "添加或减少其为此牌目标";
				}
				if (choice == "令手牌较少者摸一张牌并明置" && fewer?.isIn()) {
					const draw = fewer.draw();
					await draw;
					const drawn = draw.result?.cards || [];
					if (drawn.length) {
						await fewer.addShownCards(drawn, "visible_qunyou_shenshi");
					}
				} else if (choice == "添加或减少其为此牌目标") {
					const parent = trigger.getParent();
					const canAdd = lib.qunyou_shenshi_canAddTarget(parent, trigger.player, exchangeTarget);
					const canRemove = lib.qunyou_shenshi_canRemoveTarget(parent, exchangeTarget);
					if (canAdd && canRemove) {
						const control = await player
							.chooseControl(["增加其为目标", "减少其为目标"])
							.set("prompt", `审时：调整${get.translation(exchangeTarget)}为${get.translation(trigger.card)}的目标状态`)
							.set("ai", () => (trigger.targets?.includes(exchangeTarget) ? "减少其为目标" : "增加其为目标"))
							.forResult();
						if (control.control == "增加其为目标") {
							parent.targets.add(exchangeTarget);
							game.log(exchangeTarget, "成为了", trigger.card, "的额外目标");
						} else {
							parent.targets.remove(exchangeTarget);
							parent.triggeredTargets1?.remove?.(exchangeTarget);
							parent.triggeredTargets2?.remove?.(exchangeTarget);
							parent.triggeredTargets3?.remove?.(exchangeTarget);
							parent.triggeredTargets4?.remove?.(exchangeTarget);
							if (trigger.targets?.includes(exchangeTarget)) {
								trigger.targets.remove(exchangeTarget);
								if (exchangeTarget == player) {
									trigger.untrigger();
								}
							}
							game.log(exchangeTarget, "从", trigger.card, "的目标中移除");
						}
					} else if (canAdd) {
						parent.targets.add(exchangeTarget);
						game.log(exchangeTarget, "成为了", trigger.card, "的额外目标");
					} else if (canRemove) {
						parent.targets.remove(exchangeTarget);
						parent.triggeredTargets1?.remove?.(exchangeTarget);
						parent.triggeredTargets2?.remove?.(exchangeTarget);
						parent.triggeredTargets3?.remove?.(exchangeTarget);
						parent.triggeredTargets4?.remove?.(exchangeTarget);
						if (trigger.targets?.includes(exchangeTarget)) {
							trigger.targets.remove(exchangeTarget);
							if (exchangeTarget == player) {
								trigger.untrigger();
							}
						}
						game.log(exchangeTarget, "从", trigger.card, "的目标中移除");
					}
				}
			} else {
				const discardResult = await player
					.chooseButton(["审时：选择本回合弃牌堆中的一张牌", discardCards], true)
					.set("ai", (button) => get.value(button.link, get.player(), "raw"))
					.forResult();
				gainedCard = discardResult?.links?.[0];
				if (!gainedCard) {
					return;
				}
				await player.gain(gainedCard, "gain2");
				await player.loseToDiscardpile(costCards);
			}
		},
		// order/result 原先写在技能对象开头，被这里第二个 ai 整体覆盖（对象重复键静默覆盖），
		// 现已合并为同一个 ai 对象。此技是纯触发技（无 enable），二者本就是惰性配置，行为不变。
		ai: {
			order: 5,
			result: { player: 1 },
			effect: {
				target(card, player, target) {
					if (target.countCards("he") < 3) {
						return;
					}
					if (get.type2(card, false) == "basic" || qunyou_chouci_isNormalTrick(card)) {
						return 0.8;
					}
				},
			},
		},
	},
// === 酾才 ===
	qunyou_shicai: {
		audio: 2,
		locked: true,
		forced: true,
		popup: false,
		trigger: {
			player: ["useCardAfter", "damageEnd"],
		},
		filter(event, player, name) {
			if (player.hasSkill("qunyou_shicai_disabled")) {
				return false;
			}
			if (name === "useCardAfter") {
				return event.card?.name === "jiu";
			}
			return player.isTurnedOver();
		},
		async content(event, trigger, player) {
			if (event.triggername === "useCardAfter") {
				player.addSkill("qunyou_shicai_effect");
				return;
			}
			player.logSkill("qunyou_shicai");
			await player.turnOver();
			await player.draw(2);
			player.removeSkill("qunyou_shicai_effect");
			// 「本轮此技能失效」用 disableSkill 才会让技能描述变灰
			player.disableSkill("qunyou_shicai_disabled", "qunyou_shicai");
			player.addTempSkill("qunyou_shicai_disabled", { global: "roundEnd" });
		},
		subSkill: {
			effect: {
				charlotte: true,
				forced: true,
				popup: false,
				mark: true,
				intro: {
					content: "下一张牌无距离和次数限制",
				},
				mod: {
					cardUsable() {
						return Infinity;
					},
					targetInRange() {
						return true;
					},
				},
				trigger: {
					player: "useCard1",
				},
				firstDo: true,
				filter(event, player) {
					return player.hasSkill("qunyou_shicai_effect");
				},
				content(event, trigger, player) {
					player.removeSkill("qunyou_shicai_effect");
					if (trigger.addCount !== false) {
						trigger.addCount = false;
						const stat = player.getStat().card;
						const name = trigger.card.name;
						if (typeof stat[name] === "number" && stat[name] > 0) {
							stat[name]--;
						}
					}
				},
			},
			disabled: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_shicai_disabled");
				},
			},
		},
	},
// === 识李 ===
	qunyou_shili: {
		audio: 2,
		trigger: { player: ["gainAfter", "loseAfter"] },
		filter(event, player) {
			// 不以此法：排除本技能视为使用【推心置腹】造成的获得/失去
			const use = event.getParent("useCard");
			if (use?.card?.storage?.qunyou_shili) return false;
			let cards = [];
			if (event.name == "gain") {
				cards = (event.cards || []).slice(0);
			} else {
				const lose = event.getl?.(player);
				cards = lose ? (lose.cards2 || []).slice(0) : [];
			}
			if (cards.length != 2) return false;
			event._qunyou_shili_cards = cards;
			return true;
		},
		async content(event, trigger, player) {
			const cards = trigger._qunyou_shili_cards || [];
			const use = await player
				.chooseUseTarget({ name: "tuixinzhifu", isCard: true, storage: { qunyou_shili: true } }, "识李：是否视为使用一张【推心置腹】？")
				.forResult();
			if (!use?.bool || !use.targets?.length) return;
			const target = use.targets[0];
			// 给目标分配一张触发此技能的牌（从其当前位置取：在手牌则直接给，在弃牌堆则取出给）
			const gainable = cards.filter((card) => get.position(card) == "h" || get.position(card, true) == "d");
			if (!gainable.length) return;
			let card = gainable[0];
			if (gainable.length > 1) {
				const pick = await player
					.chooseButton(["识李：选择分配给" + get.translation(target) + "的牌", gainable])
					.set("ai", (button) => (get.attitude(player, target) > 0 ? get.value(button.link) : 6 - get.value(button.link)))
					.forResult();
				card = pick?.links?.[0] || card;
			}
			if (get.position(card) == "h") {
				await player.give([card], target);
			} else {
				await target.gain([card], "gain2");
				game.log(card, "被分配给了", target);
			}
		},
	},
// === 视势 ===
	qunyou_shishi: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return !player.hasSkill("qunyou_shishi_disabled") && player.countCards("he") >= 3;
		},
		viewAs: { name: "dongzhuxianji", isCard: true, storage: { qunyou_shishi: true } },
		filterCard: true,
		selectCard: 3,
		position: "he",
		prompt: "将三张牌当【洞烛先机】使用",
		check(card) { return 1 / get.value(card); },
		ai: {
			// 出牌阶段 AI 排序依赖 ai.order(此前缺失,AI 不会主动发动);三张牌有成本,取中低值
			order: 4,
			result: { player: 1 },
		},
		group: "qunyou_shishi_fire",
		subSkill: {
			fire: {
				audio: "qunyou_shishi",
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					if (event.card?.name != "dongzhuxianji") return false;
					return event.card?.storage?.qunyou_shishi;
				},
				direct: true,
				async content(event, trigger, player) {
					const targetResult = await player.chooseTarget({
						prompt: "选择一名角色，令其视为使用一张【火攻】",
						forced: true,
					}).set("ai", (target) => get.attitude(player, target)).forResult();
					if (!targetResult.bool) return;
					const fireChar = targetResult.targets[0];
					const huogong_card = get.autoViewAs({ name: "huogong", isCard: true });
					if (!fireChar.hasUseTarget(huogong_card)) return;
					const fireTargetResult = await fireChar.chooseTarget({
						prompt: get.translation(fireChar) + "请选择【火攻】的目标",
						filterTarget(card, player, target) {
							return player.canUse(get.autoViewAs({ name: "huogong", isCard: true }), target);
						},
						forced: true,
					}).set("ai", (target) => -get.attitude(fireChar, target)).forResult();
					if (!fireTargetResult.bool) return;
					const fireTarget = fireTargetResult.targets[0];
					await fireChar.useCard(huogong_card, fireTarget, false);
					const counts = [
						player.countCards("h"),
						fireChar.countCards("h"),
						fireTarget.countCards("h"),
					];
					if (counts[0] !== counts[1] || counts[0] !== counts[2]) {
						// 技能失效的呈现 = 描述变灰：disableSkill 让引擎在技能面板用 opacity:0.5 渲染，
						// 再挂独立载体承载到本回合结束的恢复（载体不能放进主技能 group，否则会被级联禁用）。
						player.disableSkill("qunyou_shishi_disabled", "qunyou_shishi");
						player.addTempSkill("qunyou_shishi_disabled", { player: "phaseAfter" });
						player.popup("视势已失效");
					}
				},
			},
			disabled: {
				charlotte: true,
				// 载体只负责恢复：到期 removeSkill → onremove 把禁用表项撤掉。
				// enableSkill 的参数必须是「禁用方键」= disableSkill 的第一个参数。
				onremove(player) {
					player.enableSkill("qunyou_shishi_disabled");
				},
			},
		},
	},
	// === 施诿 ===
	qunyou_shiwei: {
		audio: 2,
		trigger: { global: "phaseJieshuBegin" },
		direct: true,
		filter(event, player) {
			const target = event.player;
			if (!target || !target.isIn()) return false;
			if ((player.storage.qunyou_shiwei_usedTo ?? []).includes(target.playerid)) return true;
			if ((player.storage.qunyou_shiwei_missedBy ?? []).includes(target.playerid)) return true;
			return target.countCards("h") === 0;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const usedTo = (player.storage.qunyou_shiwei_usedTo ?? []).includes(target.playerid);
			const missedBy = (player.storage.qunyou_shiwei_missedBy ?? []).includes(target.playerid);
			const noHand = target.countCards("h") === 0;
			const n = (usedTo ? 1 : 0) + (missedBy ? 1 : 0) + (noHand ? 1 : 0);
			player.logSkill("qunyou_shiwei", target);
			if (n >= 2 && player.hasSkill("qunyou_qushi_used")) {
				player.removeSkill("qunyou_qushi_used");
				game.log(player, "重置了", "#g【趋势】");
			}
			for (let i = 0; i < n; i++) {
				const result = await player
					.chooseToUse({
						prompt: `施诿：你可以使用至多${get.cnNumber(n)}张牌`,
					filterCard(card) {
						const info = get.info(card);
						if (!info || typeof info.enable === "undefined") return false;
						return lib.filter.cardEnabled(card, player, "forceEnable");
					},
						addCount: false,
						ai1(card) {
							const player = get.player();
							if (get.tag(card, "damage") && player.hasValueTarget(card)) {
								return 10 + get.cacheOrder(card);
							}
							return get.cacheOrder(card);
						},
					})
					.forResult();
				if (!result?.bool) break;
			}
		},
		group: ["qunyou_shiwei_recordUse", "qunyou_shiwei_recordMiss"],
		subSkill: {
			recordUse: {
				charlotte: true,
				trigger: { global: "useCardToPlayer" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return event.target === player;
				},
				content(event, trigger, player) {
					player.storage.qunyou_shiwei_usedTo ??= [];
					if (!player.storage.qunyou_shiwei_usedTo.includes(trigger.player.playerid)) {
						player.storage.qunyou_shiwei_usedTo.push(trigger.player.playerid);
					}
				},
				sub: true,
				sourceSkill: "qunyou_shiwei",
			},
			recordMiss: {
				charlotte: true,
				trigger: { global: ["shaMiss", "eventNeutralized"] },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player, name) {
					if (event.type != "card") return false;
					if (name == "shaMiss") return event.target === player;
					return event._neutralize_event?.player === player;
				},
				content(event, trigger, player) {
					player.storage.qunyou_shiwei_missedBy ??= [];
					const victim = trigger.player;
					if (!victim) return;
					if (!player.storage.qunyou_shiwei_missedBy.includes(victim.playerid)) {
						player.storage.qunyou_shiwei_missedBy.push(victim.playerid);
					}
				},
				sub: true,
				sourceSkill: "qunyou_shiwei",
			},
		},
	},
	// === 势众 ===
	// 出牌阶段限X次：usable 支持函数 (skill, player)（lib/index.js:10852-10859），X=挟民连招条件数（至少1）。
	// 「本回合获得的牌」：芳许 mbfangxu 范本（onChooseToUse 收集 getHistory("gain")，filter/filterCard 读事件数据）。
	// 兵临城下 id=binglinchengxiax（character/shiji/card.js:180）；它放回牌堆顶的剩余牌 = 卡牌事件的 event.showCards。
	// 逐张当闪电判定牌：player.judge() + directresult 固定判定牌 + 闪电的 judge/judge2（content.js:11903 judge 流程）。
	qunyou_shizhong: {
		audio: 2,
		enable: "chooseToUse",
		position: "he",
		usable(skill, player) {
			return Math.max(1, (player.storage.qunyou_xiemin_condition || []).length);
		},
		onChooseToUse(event) {
			const player = event.player;
			if (game.online) return;
			const info = get.info("qunyou_shizhong");
			if ((player.getStat().skill.qunyou_shizhong || 0) >= info.usable("qunyou_shizhong", player)) return;
			event.set(
				"qunyou_shizhong",
				(() => {
					event.qunyou_shizhong ??= {};
					event.qunyou_shizhong[player.playerid] = player.getHistory("gain").reduce((cards, evt) => cards.addArray(evt.cards), []);
					return event.qunyou_shizhong;
				})()
			);
		},
		filter(event, player) {
			const cards = player.getCards("he", (card) => event.qunyou_shizhong?.[player.playerid]?.includes(card));
			if (!cards.length) return false;
			// 自身选择流程跳过探测，避免 filterCard 自递归（印牌类技能同款）
			if (event.skill == "qunyou_shizhong" || event._skill == "qunyou_shizhong") return true;
			if (!event.filterCard) return true;
			return event.filterCard(get.autoViewAs({ name: "binglinchengxiax", isCard: true }, "unsure"), player, event);
		},
		filterCard(card, player, event) {
			const evt = event || get.event();
			return !!evt?.qunyou_shizhong?.[player.playerid]?.includes(card);
		},
		selectCard: 1,
		viewAs: { name: "binglinchengxiax", storage: { qunyou_shizhong: true } },
		prompt: "势众：将一张本回合获得的牌当【兵临城下】使用",
		check(card) {
			return 6 - get.value(card);
		},
		ai: {
			order: 4.5,
			result: { player: 1 },
		},
		group: ["qunyou_shizhong_judge"],
		subSkill: {
			// 放回牌堆顶的剩余牌，按堆顶顺序依次当【闪电】的判定牌对你结算
			judge: {
				name: "势众",
				charlotte: true,
				forced: true,
				trigger: { player: "binglinchengxiaxAfter" },
				filter(event, player) {
					return !!(event.card?.storage?.qunyou_shizhong && Array.isArray(event.showCards) && event.showCards.length > 0);
				},
				async content(event, trigger, player) {
					// showCards 在卡牌 content 末尾被 reverse() 过：反转回「牌堆顶顺序」逐张结算
					const cards = trigger.showCards.slice().reverse();
					const shandian = lib.card.shandian;
					for (const card of cards) {
						if (!card || !player.isIn()) break;
						const judgeEvent = player.judge();
						judgeEvent.directresult = card;
						judgeEvent.judgestr = "闪电";
						judgeEvent.judge = shandian.judge;
						judgeEvent.judge2 = shandian.judge2;
						const result = await judgeEvent.forResult();
						if (result?.bool === false) {
							await player.damage(3, "thunder", "nosource");
						}
					}
				}
			},
		},
	},
// === 疏守 ===
	qunyou_shushou: {
		audio: 2,
		locked: true,
		forced: true,
		mark: true,
		marktext: "守",
		intro: {
			// 角标 = 本回合还剩多少次（前四张牌各触发一次；第3项会清零重算）
			markcount(storage, player) {
				// 返回字符串：0 也要显示（引擎对 number 0 会隐藏角标）
				return String(Math.max(0, 4 - (player.storage.qunyou_shushou_used || 0)));
			},
			// 按"用牌后手牌"推演各字数牌的结算结果；后果相同的字数合并成 X-Y 字；1字恒为摸一张，不展示。
			// 疏守在使用牌结算后触发 → 这张牌已离手（手牌-1）；若该牌自己摸/获得牌，只在结构变化时提示。
			content(storage, player) {
				const used = player.storage.qunyou_shushou_used || 0;
				const remain = Math.max(0, 4 - used);
				if (!remain) {
					return "本回合剩余0次，再用牌不会触发疏守（下回合开始时重置）。";
				}
				const base = Math.max(0, player.countCards("h") - 1);
				// 与 content 的循环完全同口径：指针从首项开始，可执行则计 1 次并后移，无法执行则跳回首项
				// emptied：某次"弃置四张"恰好把手牌弃到 0（"弃光"）
				const simulate = (X, N) => {
					let h = N, ptr = 0, draws = 0, discards = 0, resets = 0, emptied = false;
					for (let done = 0; done < X; ) {
						if (ptr == 0) {
							h++;
							draws++;
							done++;
							ptr = 1;
						} else if (ptr == 1) {
							if (h >= 4) {
								if (h == 4) emptied = true;
								h -= 4;
								discards++;
								done++;
								ptr = 2;
							} else {
								ptr = 0;
							}
						} else if (ptr == 2) {
							resets++;
							done++;
							ptr = 3;
						} else {
							ptr = 0;
						}
					}
					return { h, draws, discards, resets, emptied };
				};
				// 分组键：弃光/重置/总弃置量相同即可合并（多摸的牌并入"最终手牌数"体现）；
				// 纯摸牌项各字长摸的张数不同，不合并
				const keyOf = (s) => (s.discards || s.resets ? `${s.emptied}|${s.resets}|${s.discards}` : `draw|${s.draws}`);
				const structOf = (X, N) => {
					const s = simulate(X, N);
					return `${s.emptied}|${s.resets}|${s.discards}`;
				};
				const uniqNums = (arr) => [...new Set(arr)].sort((a, b) => a - b).join("/");
				const describe = (group) => {
					const first = group.sims[0];
					let str = first.emptied ? "先弃光" : first.discards ? `弃${get.cnNumber(first.discards * 4)}张` : `摸${get.cnNumber(first.draws)}张`;
					if (first.resets) str += first.emptied ? "并重置" : "、次数重置";
					const label = group.start == group.end ? group.start : group.start + "-" + group.end;
					return `${label}字：${str}，手牌数最终为${uniqNums(group.sims.map((s) => s.h))}`;
				};
				const buildLines = (N) => {
					const lines = [];
					let group = null,
						key = null;
					for (let x = 2; x <= 5; x++) {
						const sim = simulate(x, N),
							k = keyOf(sim);
						if (k == key) {
							group.end = x;
							group.sims.push(sim);
						} else {
							if (group) lines.push(describe(group));
							group = { start: x, end: x, sims: [sim] };
							key = k;
						}
					}
					if (group) lines.push(describe(group));
					return lines;
				};
				const lines = buildLines(base);
				// 该牌自己摸/获得牌 → 结算时手牌变多。只在"结构"真的变化（弃置/重置次数变了）时提示，
				// 单纯最终手牌顺延不赘述；常见获得量为 1~2 张（顺手/无中）。
				const extras = [];
				for (const gain of [1, 2]) {
					/** @type {[number, string][]} */
					const changed = [];
					for (let x = 2; x <= 5; x++) {
						if (structOf(x, base) == structOf(x, base + gain)) continue;
						const a = simulate(x, base),
							b = simulate(x, base + gain);
						const parts = [];
						if (b.discards > a.discards) parts.push(`多弃${get.cnNumber((b.discards - a.discards) * 4)}张`);
						if (b.resets > a.resets) parts.push(`多重置${get.cnNumber(b.resets - a.resets)}次`);
						if (b.discards < a.discards) parts.push(`少弃${get.cnNumber((a.discards - b.discards) * 4)}张`);
						if (a.emptied && !b.emptied) parts.push("不再弃光");
						if (!a.emptied && b.emptied) parts.push("改为弃光");
						changed.push([x, parts.join("、") || `最终手牌变为${b.h}`]);
					}
					if (!changed.length) continue;
					/** @type {{ start: number, end: number, text: string }[]} */
					const segs = [];
					for (const [x, t] of changed) {
						const last = segs[segs.length - 1];
						if (last && last.end == x - 1 && last.text == t) last.end = x;
						else segs.push({ start: x, end: x, text: t });
					}
					extras.push(`若此牌获得${get.cnNumber(gain)}张：` + segs.map((s) => `${s.start == s.end ? s.start : s.start + "-" + s.end}字${s.text}`).join("；"));
				}
				return `本回合剩余${get.cnNumber(remain)}次（按用牌后手牌${base}推演）` + "。<br>" + lines.join("<br>") + (extras.length ? "<br>※ " + extras.join("<br>※ ") : "");
			},
		},
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			// 每回合使用前四张牌各触发一次（第3项执行后计数清零，窗口重新可用）
			return (player.storage.qunyou_shushou_used || 0) <= 4;
		},
		async content(event, trigger, player) {
			// X = 所使用牌的牌名字数（按显示名计）
			const X = get.translation(get.name(trigger.card)).length;
			const items = ["draw", "discard", "reset", "none"];
			// 循环执行：指针从首项开始，可执行则执行并计 1 次，无法执行则跳回首项不计数，直至执行满 X 次
			let ptr = 0;
			for (let done = 0; done < X; ) {
				const item = items[ptr];
				let executed = false;
				if (item == "draw") {
					await player.draw();
					executed = true;
				} else if (item == "discard") {
					if (player.countCards("h") >= 4) {
						await player.chooseToDiscard(4, "h", true);
						executed = true;
					}
				} else if (item == "reset") {
					// 视为未使用过牌：清空本技能计数与本回合用牌 stat（次数限制等随之归零）
					player.storage.qunyou_shushou_used = 0;
					player.updateMarks("qunyou_shushou");
					const stat = player.getStat("card");
					for (const key in stat) {
						delete stat[key];
					}
					executed = true;
				}
				// 第4项“此项无法执行”恒不可执行
				if (executed) {
					done++;
					ptr = (ptr + 1) % 4;
				} else {
					ptr = 0;
				}
			}
		},
		onremove(player) {
			delete player.storage.qunyou_shushou_used;
		},
		group: ["qunyou_shushou_record"],
		subSkill: {
			record: {
				// 每回合用牌计数（第3项执行后清零；回合开始清零）
				name: "疏守",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCard1", global: "phaseBeginStart" },
				content(event, trigger, player) {
					if (event.triggername == "useCard1") {
						player.storage.qunyou_shushou_used = (player.storage.qunyou_shushou_used || 0) + 1;
					} else {
						delete player.storage.qunyou_shushou_used;
					}
					player.updateMarks("qunyou_shushou");
				},
			},
		},
	},
// === 术作 ===
	qunyou_shuzuo: {
		audio: 2,
		trigger: { player: "equipAfter" },
		filter(event, player) {
			// 展示手牌并拼点：自己需有手牌，场上需有其他有手牌的角色
			if (!player.countCards("h")) return false;
			return game.hasPlayer((current) => current != player && current.countCards("h") > 0);
		},
		check(event, player) {
			// AI 只在"有合算目标"时发动（人类玩家照常被询问）：
			//   队友 → 稳赚（赢者摸两张牌、输者被拉平，己方净增手牌）
			//   敌人 → 只有手牌不比你少 2 张以上才合算：
			//     比你多 → 你拼赢、赢者弃两张牌把对方拉下来
			//     只少 1 张 → 对方拼赢摸两张牌，你被拉平到"对方手牌+1"，仍是净赚
			//     少 2 张以上 → 你被拉低且对方净增，明确亏，不发动
			const pH = player.countCards("h");
			return game.hasPlayer((current) => {
				if (current === player || current.countCards("h") <= 0) return false;
				if (get.attitude(player, current) > 0) return true;
				return current.countCards("h") >= pH - 1;
			});
		},
		async content(event, trigger, player) {
			// 展示手牌
			const hands = player.getCards("h");
			await player.showCards(hands, get.translation(player) + "发动【术作】展示手牌");
			// 选择拼点目标（对方需有手牌）
			const targetResult = await player
				.chooseTarget("术作：与一名其他角色拼点", (card, p, target) => target != p && target.countCards("h") > 0)
				.set("ai", (target) => {
					const p = get.player();
					const att = get.attitude(p, target);
					const gap = Math.abs(p.countCards("h") - target.countCards("h"));
					// 队友：手牌差越大，输者被拉平到赢者手牌数时的净收益越大 → 越优先
					if (att > 0) return 10 + att + gap * 0.1;
					// 敌人：手牌比你多时你才是"手牌少的一方"（你拼赢、赢者弃牌把对方拉低）
					if (target.countCards("h") > p.countCards("h")) return 5 + gap * 0.1 - att * 0.1;
					// 其余敌人：收益一般，垫底但仍有分（避免 AI 直接取消拼点，白展示一次手牌）
					return 0.1 + gap * 0.01;
				})
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) return;
			const target = targetResult.targets[0];
			player.logSkill("qunyou_shuzuo", target);
			const friendly = get.attitude(player, target) > 0;
			// 谁该赢：队友 → 让手牌多的一方拼赢（输者少牌，被拉平后净赚）；
			//         敌人 → 让手牌少的一方拼赢（输者多牌，被拉平后净亏）
			const wantPlayerWin = friendly
				? player.countCards("h") >= target.countCards("h")
				: player.countCards("h") <= target.countCards("h");
			// 拼点 AI：想赢的一方出"刚好能赢对方最小牌"的最小牌（少亏牌），想输的一方出最小的牌
			const minNumber = (current) => {
				const cards = current.getCards("h");
				return cards.length ? Math.min(...cards.map((card) => get.number(card))) : 0;
			};
			const pMin = minNumber(player);
			const tMin = minNumber(target);
			const compareAi = (card) => {
				const owner = get.owner(card) || get.player();
				const isPlayer = owner === player;
				const num = get.number(card);
				if (isPlayer === wantPlayerWin) {
					return num > (isPlayer ? tMin : pMin) ? 1000 - num : num;
				}
				return -num;
			};
			// 拼点
			const compare = await player.chooseToCompare(target, compareAi).forResult();
			if (!compare) return;
			// 没有赢家（平局）：无事发生
			if (compare.tie) {
				game.log(player, "与", target, "拼点平局，无事发生");
				return;
			}
			const winner = compare.bool ? player : target;
			const loser = compare.bool ? target : player;
			// 赢者摸两张牌或弃两张牌（可弃的牌不足两张时不提供弃牌项）
			const canDiscard = winner.countCards("he", (card) => lib.filter.cardDiscardable(card, winner, "qunyou_shuzuo")) >= 2;
			const controls = canDiscard ? ["摸两张牌", "弃两张牌"] : ["摸两张牌"];
			// 由"输者"决定选哪项（输者的手牌数才是被改写的那一方）：
			//   输者是自己人 → 摸牌（把目标手牌数抬高，输者补齐时多拿）
			//   输者是敌人   → 弃牌（把目标手牌数压低，把敌人拉下来）
			const loserFriendly = loser === player || get.attitude(player, loser) > 0;
			const choiceResult = await winner
				.chooseControl(controls)
				.set("prompt", "术作：你赢得了拼点")
				.set("ai", () => (loserFriendly || !canDiscard ? "摸两张牌" : "弃两张牌"))
				.forResult();
			if (choiceResult.control == "弃两张牌") {
				await winner.chooseToDiscard(2, "he", true).forResult();
			} else {
				await winner.draw(2);
			}
			// 输者调整手牌数与对方（赢者）相同
			await lib.qunyou_adjustHandTo(loser, winner.countCards("h"));
		},
		ai: {
			order: 5,
			result: {
				player: 1,
			},
		},
	},
// === 滔威 ===
	qunyou_taowei: {
		audio: 2,
		comboSkill: true,
		mark: true,
		marktext: "威",
		intro: {
			content(storage, player) {
				const data = player.storage.qunyou_taowei_data;
				if (!data) return "连招未开始";
				const list = data.cards || [];
				const text = list.map(c => get.translation(c)).join("、");
				return `进度 ${data.stage ?? 0}/3 · ${text ? "已参与：" + text : "无"}${data.used ? " · 已完成" : ""}`;
			},
		},
		trigger: { player: "useCardAfter" },
		forced: true,
		popup: false,
		priority: 20,
		filter(event, player) {
			if (_status.currentPhase !== player) return false;
			const data = player.storage.qunyou_taowei_data;
			if (data?.used) return false;
			return qunyou_taowei_useCards(player, event).length > 0;
		},
		async content(event, trigger, player) {
			if (!player.storage.qunyou_taowei_data) {
				player.storage.qunyou_taowei_data = { stage: 0, cards: [] };
			}
			const data = player.storage.qunyou_taowei_data;
			let matched = lib.qunyou_taowei_matchStage(player, trigger, data.stage);
			let wasReset = false;
			if (!matched) {
				data.stage = 0;
				data.cards = [];
				wasReset = true;
				matched = lib.qunyou_taowei_matchStage(player, trigger, 0);
				if (!matched) return;
			}
			data.cards.push(matched);
			data.stage++;
			if (!wasReset) {
				trigger.qunyou_taowei_participated = true;
			}
			trigger.qunyou_taowei_matchCard = matched;
			trigger.qunyou_taowei_reuseCard = lib.qunyou_taowei_reuseCard(player, trigger);
			if (data.stage >= 3) {
				data.used = true;
				trigger.qunyou_taowei_finish = true;
			}
		},
		group: ["qunyou_taowei_resolve", "qunyou_taowei_clear"],
	},
	qunyou_taowei_clear: {
		charlotte: true,
		trigger: { player: "phaseUseAfter" },
		forced: true,
		popup: false,
		filter(event, player) {
			return !!player.storage.qunyou_taowei_data;
		},
		content(event, trigger, player) {
			delete player.storage.qunyou_taowei_data;
		},
	},
	qunyou_taowei_resolve: {
		charlotte: true,
		trigger: { player: "useCardAfter" },
		forced: true,
		popup: false,
		priority: 10,
		filter(event) {
			return !!event.qunyou_taowei_finish;
		},
		async content(event, trigger, player) {
			const data = player.storage.qunyou_taowei_data;
			if (!data) return;
			const cards = data.cards.slice(0, 3);
			const notWins = {};
			let selfNotWin = 0;
			const order = [];
			for (let i = 0; i < cards.length; i++) {
				if (!game.hasPlayer(target => target !== player && target.countCards("h") > 0)) break;
				const result = await player
					.chooseTarget(`滔威：第${get.cnNumber(i + 1)}次拼点`, true, (card, p, target) => {
						return target !== p && target.countCards("h") > 0;
					})
					.set("ai", target => -get.attitude(player, target))
					.forResult();
				if (!result?.bool || !result.targets?.length) break;
				const target = result.targets[0];
				const compare = await lib.qunyou_taowei_compare(player, target, cards[i]);
				const id = target.playerid;
				notWins[id] ??= 0;
				if (!order.includes(target)) order.push(target);
				if (compare?.tie || compare?.bool) notWins[id]++;
				else selfNotWin++;
			}
			for (const target of order) {
				if (target?.isIn?.() && (notWins[target.playerid] || 0) > selfNotWin) {
					await target.damage(player);
				}
			}
		},
	},
	// === 祈征 ===
	// 锁定技：手牌上限为7；手牌中的【桃】【酒】仅能当【增兵减灶】或【兵临城下】使用。
	// 「只能当X使用」照原生界梁子 olliangzi（collab.js:3149）：
	//   mod.cardEnabled 封锁使用窗 + mod.cardSavable 封锁濒死求桃窗（两条链独立，缺一不可）；
	//   转化走 enable chooseToUse + chooseButton 二选名（olliangzi 同款形态）。
	// 手牌上限为绝对值语义（mod.maxHandcard 非 undefined 直接替换，memory 61）。
	qunyou_qizheng: {
		audio: 2,
		forced: true,
		locked: true,
		mod: {
			maxHandcard(player, num) {
				return 7;
			},
			// 手牌中的【桃】【酒】不能按原牌名使用（转化后的牌名已变，天然不受影响）
			cardEnabled(card, player) {
				if (get.position(card) != "h") return;
				if (!["tao", "jiu"].includes(get.name(card))) return;
				return false;
			},
			// 濒死求桃窗走 cardSavable 链（与 cardEnabled 独立）——不封锁则濒死时仍能当【桃】救人
			cardSavable(card, player) {
				if (get.position(card) != "h") return;
				if (!["tao", "jiu"].includes(get.name(card))) return;
				return false;
			},
		},
		enable: "chooseToUse",
		// 同过实：顶层不写 filterCard / selectCard / position，素材交给 backup 承担，
		// 否则会出现「点按钮 → 选牌 → 选牌面 → 再选牌」的两轮选牌。
		viewAsFilter(player) {
			return player.countCards("h", (card) => ["tao", "jiu"].includes(get.name(card))) > 0;
		},
		chooseButton: {
			dialog(event, player) {
				const list = [
					["锦囊", "", "zengbin"],
					["锦囊", "", "binglinchengxiax"],
				].filter((info) => event.filterCard(get.autoViewAs({ name: info[2], isCard: true }, "unsure"), player, event));
				if (!list.length) return ui.create.dialog("祈征：将一张【桃】或【酒】当作", "hidden");
				const dialog = ui.create.dialog("祈征：将一张【桃】或【酒】当作", [list, "vcard"], "hidden");
				// 只有一个可选牌面时自动选中（原生标准写法：猘锋 newjiang.js:556、烈志 bingshi.js:2900）
				dialog.direct = true;
				return dialog;
			},
			filter(button, player) {
				const evt = get.event().getParent();
				return evt.filterCard(get.autoViewAs({ name: button.link[2], isCard: true }, "unsure"), player, evt);
			},
			check(button) {
				const evt = get.event().getParent();
				if (evt.type != "phase") return 1;
				return get.player().getUseValue(get.autoViewAs({ name: button.link[2], isCard: true }), null, true);
			},
			backup(links, player) {
				const name = links[0][2];
				return {
					audio: "qunyou_qizheng",
					filterCard(card) {
						if (get.position(card) != "h") return false;
						return ["tao", "jiu"].includes(get.name(card));
					},
					selectCard: 1,
					position: "h",
					viewAs: { name, isCard: true },
					popname: true,
				};
			},
			prompt(links) {
				return "祈征：将一张【桃】或【酒】当作【" + get.translation(links[0][2]) + "】使用";
			},
		},
		filter(event, player) {
			if (event.skill == "qunyou_qizheng" || event._skill == "qunyou_qizheng") return player.countCards("h") > 0;
			if (!player.countCards("h", (card) => ["tao", "jiu"].includes(get.name(card)))) return false;
			return ["zengbin", "binglinchengxiax"].some((name) => event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event));
		},
		hiddenCard(player, name) {
			if (name != "zengbin" && name != "binglinchengxiax") return false;
			return player.countCards("h", (card) => ["tao", "jiu"].includes(get.name(card))) > 0;
		},
		ai: {
			order: 8,
			result: { player: 1 },
		},
	},
	// === 禳星 ===
	// 当你处于濒死状态时，牌堆顶七张牌对你可见，且你可以将其中一张♦牌当【桃】使用。
	qunyou_rangxing: {
		audio: 2,
		// 濒死时开启：把牌堆顶 7 张牌置为「对你可见」，并提供 ♦ 当【桃】的转化
		trigger: { player: "dyingBegin" },
		forced: true,
		popup: false,
		async content(event, trigger, player) {
			player.addTempSkill("qunyou_rangxing_view", { global: ["dyingAfter"] });
		},
		subSkill: {
			view: {
				charlotte: true,
				mark: true,
				marktext: "星",
				intro: {
					name: "禳星",
					// 「牌堆顶七张牌对你可见」：mark 浮窗列出牌堆顶 7 张（照原生知天 olsbzhitian 的 intro.mark 范式）
					mark(dialog, count = 0, player) {
						if (player !== game.me) return "牌堆顶七张牌可见";
						const cards = lib.skill.qunyou_rangxing.getTopCards();
						if (!cards.length) return dialog.addText("牌堆顶无牌");
						dialog.add(cards);
					},
				},
			},
		},
		// 牌堆顶七张（照知天 olsbzhitian.getCards：Array.from(ui.cardPile.childNodes).slice(0, num)）
		getTopCards() {
			if (game.online) return [];
			if (ui.cardPile?.hasChildNodes !== false) {
				return Array.from(ui.cardPile.childNodes).slice(0, 7);
			}
			return [];
		},
		// 联机同步（照知天 olsbzhitian.sync）
		sync: {
			getTopCards() {
				if (ui.cardPile?.hasChildNodes !== false) {
					return Array.from(ui.cardPile.childNodes).slice(0, 7);
				}
				return [];
			},
		},
		// ♦ 牌当【桃】使用（濒死窗口）——素材必须来自**牌堆顶七张**，不能用手牌里的♦
		enable: "chooseToUse",
		filterCard: () => false,
		selectCard: -1,
		viewAs: { name: "tao", isCard: true },
		// 濒死时先选「牌堆顶七张」里的一张♦作为素材（chooseButton），再走标准 useCard
		chooseButton: {
			dialog(event, player) {
				// 「牌堆顶七张牌对你可见」⇒ dialog 显示**全部 7 张**（不预先过滤），
				// 只有♦牌可点（由 filter 限制），其余牌仍可见但不可选。
				const cards = lib.skill.qunyou_rangxing.getTopCards();
				if (!cards.length) return ui.create.dialog("禳星：牌堆顶无牌");
				return ui.create.dialog("禳星：将牌堆顶的一张♦牌当【桃】使用", [cards, "card"], "hidden");
			},
			filter(button, player) {
				// 只允许♦牌被选中（其它牌仍在对话框里可见，但不可点）
				return get.suit(button.link) == "diamond";
			},
			check(button) {
				return 1;
			},
			backup(links, player) {
				const card = links[0];
				return {
					audio: "qunyou_rangxing",
					filterCard: () => false,
					selectCard: -1,
					viewAs: { name: "tao", isCard: true },
					// 素材 = 牌堆顶选中的那张实体牌
					async precontent(event, trigger, player2) {
						if (!card || get.position(card, true) != "c" || get.suit(card) != "diamond") {
							event.result.bool = false;
							return;
						}
						event.result.cards = [card];
					},
				};
			},
			prompt(links) {
				return "禳星：将牌堆顶的" + get.translation(links[0]) + "当【桃】使用";
			},
		},
		filter(event, player) {
			if (event.skill == "qunyou_rangxing" || event._skill == "qunyou_rangxing") return true;
			// 只在濒死求桃窗口生效
			if (!player.isDying()) return false;
			// 牌堆顶七张里有 ♦ 牌可当桃
			return lib.skill.qunyou_rangxing.getTopCards().some((card) => get.suit(card) == "diamond");
		},
		prompt: "禳星：将牌堆顶的一张♦牌当【桃】使用",
		ai: {
			order: 9,
			save: true,
			skillTagFilter(player, tag) {
				if (tag != "save") return false;
				return lib.skill.qunyou_rangxing.getTopCards().some((card) => get.suit(card) == "diamond");
			},
		},
	},
	// === 妆神 ===
	// 一名角色的结束阶段，你可以对其使用一张非基本牌；结算结束后，若其手牌数变化，
	// 你用其任意张手牌交换牌堆顶七张牌中的等量张牌。
	// 「对其使用一张非基本牌」= 选牌即用（用户 2026-11-22 拍板：目标自动锁定为该角色，
	// 不再有目标选择环节；借刀杀人结算内的「选杀目标」由牌自身流程保留）。
	// 装备牌/无中生有这类 toself 牌（filterTarget 要求 target===player）也能对 target 使用：
	// 给 target 挂目标视角的 mod.targetEnabled（张方口径，memory 202）——默认链放行不了的
	// toself 牌按「target 为使用者」自查（装备含 canEquip 替换预检），普通牌走原规则。
	// 无距离限制：chooseCard 过滤不查距离（targetEnabled 不含）+ 结算 nodistance=true
	// （content.js:2259 逐目标 canUse 读 event.nodistance）。
	// 「你用其手牌交换牌堆顶」= 重言 starzhongyan（sp2.js:3469）范式：chooseToMove 双列表
	// （你为操作者）+ filterMove 限跨列 + filterOk 校验等量且至少一对 + 反向 insert 置顶结算。
	qunyou_zhuangshen_equip: {
		charlotte: true,
		mod: {
			targetEnabled(card, player, target) {
				// 仅妆神的使用窗/结算内生效（事件标志，双路覆盖：chooseToUse 直读、useCard 沿父链）
				const evt = get.event();
				const flag = evt && (evt.qunyou_zhuangshen_equip || evt.getParent("useCard")?.qunyou_zhuangshen_equip);
				if (!flag) return;
				// ⚠️ 两个坑：
				//  ① 本 mod 内严禁调用 lib.filter.targetEnabled/targetEnabledx——其内部
				//     checkMod("targetEnabled") 会回到本 mod → 无限递归（栈溢出，2026-11-22 实测）；
				//  ② filterTarget 不一定是函数（增兵减灶 zengbin 是布尔 true，sp.js:342）——
				//     按原生 targetEnabled 尾段口径（library/index.js:11117-11123）分派：布尔直用、
				//     函数调用、其它=false。
				const info = get.info(card);
				if (!info || info.type == "basic") return;
				const filterTarget = info.filterTarget;
				const judge = (user) => {
					if (typeof filterTarget === "boolean") return filterTarget;
					if (typeof filterTarget === "function") return Boolean(filterTarget(card, user, target));
					return false;
				};
				// 默认链（本 mod 之后的 targetEnabled 尾段）能放行的（顺手/过拆/兵临/增兵减灶/借刀…）
				// 返回 undefined 走原规则；默认链拦掉的 toself 牌（无中生有/装备）以 target 为使用者自查
				if (judge(player)) return;
				return judge(target);
			},
		},
	},
	qunyou_zhuangshen: {
		// 引擎在触发技派发前已自动 logSkill（content.js:3731）；本技 content 里手动记录目标，故关掉自动那条避免双日志（同纶模式）
		popup: false,
		audio: 2,
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			if (!player.isIn() || !event.player?.isIn()) return false;
			// ① 实体非基本牌可对 target 使用（普通牌 canUse；toself 牌（无中生有/装备）按
			//    「target 为使用者」自查口径——结算时由 target 视角 mod 放行，此处同口径预判）
			if (
				player.countCards("he", (card) => {
					if (get.type(card) == "basic") return false;
					return player.canUse(card, event.player, false, true) || lib.filter.targetEnabled(card, event.player, event.player);
				}) > 0
			) {
				return true;
			}
			// ② 通用转化聚合（不硬编码任何转化技）：任意非基本牌名经 hasUsableCard 判定——
			//    它聚合手牌实体 + 全部 enable chooseToUse 转化技的 viewAsFilter/hiddenCard
			//    （player.js:2951），技能 filter 内的 event.filterCard(vcard) 会自动采用
			//    当前窗的过滤口径 → 未来新增的印牌技无需改妆神。
			//    窗外评估不校验各技 filter（hasUsableCard 的已知口径），可能略宽——
			//    宽弹出的窗若无候选可点取消跳过，不会卡死。
			return lib.inpile.some((name) => get.type(name) != "basic" && player.hasUsableCard(name, "use"));
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const res = await player
				.chooseBool(`妆神：是否对${get.translation(target)}使用一张非基本牌？`)
				.set("ai", () => {
					// 队友（或自己）才配合：换牌主要为其调整手牌
					return target == player || get.attitude(player, target) > 0;
				})
				.forResult();
			event.result = res?.bool ? { bool: true, cost_data: { target } } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.cost_data.target;
			if (!target?.isIn() || !player.isIn()) return;
			const before = target.countCards("h");
			// toself 牌（无中生有/装备）放行：给 target 挂目标视角 mod，本次 useCard 结算完自动卸下
			target.addTempSkill("qunyou_zhuangshen_equip", { global: "useCardAfter" });
			// 使用窗（保留祈征等印牌技按钮：chooseToUse 窗会列出全部 enable chooseToUse 技能）。
			// 「选了牌直接用」：selectTarget=-1 → 引擎 processSelection 自动选中唯一可选目标
			// （check.js range[1]<=-1 分支，装备/无中不点目标的同款机制）→ 无需手动点目标。
			// filterTarget 锁死唯一目标=该角色；targetEnabledx 不含距离（顺手等 range 牌可选）；
			// 印牌技（祈征/挑龙）走 backup → result.card（转化后的牌），普通牌用 picked.cards[0]。
			const use = await player
				.chooseToUse({
					prompt: `妆神：对${get.translation(target)}使用一张非基本牌（无距离限制）`,
					chooseonly: true,
					// 事件标志：mod.targetEnabled 的生效判据（窗内直读；useCard 沿父链）
					qunyou_zhuangshen_equip: true,
					// position 含装备区（装备牌可对 target 使用）；filter 与 cost.filter 同口径
					// → 没有可选内容时 filter=false，技能自动跳过、不弹询问
					position: "he",
					filterCard: (card) => get.type(card) != "basic" && player.canUse(card, target, false, true),
					selectTarget: -1,
					filterTarget: (card, me, to) => to == target && lib.filter.targetEnabledx(card, me, to),
				})
				.forResult();
			const picked = use?.cost_data?.result || use;
			if (!use?.bool || !picked?.cards?.length) return;
			const targets = (picked.targets || []).filter((t) => t?.isIn());
			if (!targets.length) return;
			if (!targets.includes(target)) return;
			player.logSkill("qunyou_zhuangshen", target);
			// 印牌技经 backup → result.card（如祈征的增兵减灶/兵临城下 vcard）；普通牌用实体牌。
			// targets=[target]：「对其使用」=以该角色为唯一目标（南蛮/万箭等也只对其结算；
			// 无中生有 content 按 event.target 摸牌、装备 equipCard 装到 event.target 身上）；
			// 结算逐目标 canUse 查距离（content.js:2259 读 event.nodistance）——置 true 同步绕过
			const useEvt = player.useCard(picked.card || picked.cards[0], picked.cards, targets);
			useEvt.nodistance = true;
			useEvt.qunyou_zhuangshen_equip = true;
			await useEvt;
			if (!target.isIn() || !player.isIn()) return;
			// 结算结束后，若其手牌数变化
			const after = target.countCards("h");
			if (after == before) return;
			const topCards = lib.skill.qunyou_rangxing.getTopCards();
			if (!topCards.length || !target.countCards("h")) return;
			// 「你用其任意张手牌交换牌堆顶七张牌中的等量张牌」：你是操作者（重言范式）
			const result = await player
				.chooseToMove(`妆神：用${get.translation(target)}的手牌与牌堆顶的牌交换（任意对，两组需等量）`, true)
				.set("list", [
					["牌堆顶", topCards.slice()],
					[get.translation(target) + "的手牌", target.getCards("h").slice()],
				])
				.set("filterMove", (from, to, moved) => {
					// 只允许跨列表交换，禁止同列重排
					if (typeof to == "number") return false;
					const pos1 = moved[0].includes(from.link) ? 0 : 1;
					const pos2 = moved[0].includes(to.link) ? 0 : 1;
					return pos1 != pos2;
				})
				.set("filterOk", (moved) => {
					// 「等量张」且至少一对：堆顶列里混入的手牌数 == 手牌列里混入的堆顶牌数
					const n1 = moved[0].filter((card) => get.owner(card)).length;
					const n2 = moved[1].filter((card) => !get.owner(card)).length;
					return n1 > 0 && n1 == n2;
				})
				.set("processAI", (list) => {
					// 为 target 调整（cost 已按态度过滤）：其手牌里价值最低的与牌堆顶价值高于它的牌贪心配对
					const tops = list[0][1].slice();
					const hands = list[1][1].slice();
					const val = (card) => get.value(card, target);
					const topSorted = tops.slice().sort((a, b) => val(b) - val(a));
					const handSorted = hands.slice().sort((a, b) => val(a) - val(b));
					const used = new Set();
					const pairs = [];
					for (const hand of handSorted) {
						const best = topSorted.find((card) => !used.has(card) && val(card) > val(hand));
						if (best) {
							used.add(best);
							pairs.push([best, hand]);
						}
					}
					const newTops = tops.slice();
					const newHands = hands.slice();
					for (const [top, hand] of pairs) {
						newTops[newTops.indexOf(top)] = hand;
						newHands[newHands.indexOf(hand)] = top;
					}
					return [newTops, newHands];
				})
				.forResult();
			if (!result?.bool) return;
			// 结算（照重言 starzhongyan：换出的手牌置顶，亮出的堆顶牌进其手牌）
			const lose = result.moved[0].slice();
			const gain = result.moved[1].slice().filter((card) => !get.owner(card));
			if (lose.some((card) => get.owner(card))) {
				await target.lose(
					lose.filter((card) => get.owner(card)),
					ui.special
				);
			}
			await game.cardsGotoPile(lose.slice().reverse(), "insert");
			game.updateRoundNumber();
			if (gain.length) {
				await target.gain(gain, "draw");
			}
			game.log(player, "令", target, "与牌堆顶交换了", get.cnNumber(gain.length), "张牌");
		},
		ai: {
			order: 4,
			result: { player: 1 },
		},
	},
	// === 挑龙 ===
	qunyou_tiaolong: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_tiaolong)) {
				player.storage.qunyou_tiaolong = 0;
			}
		},
		mark: true,
		marktext: "龙",
		intro: {
			// 标记数字 = 当前处于第几项（①~④）
			markcount(storage, player) {
				return (storage || 0) + 1;
			},
			content(storage, player) {
				const names = ["杀", "闪", "酒", "桃"];
				const state = storage || 0;
				const prev = names[(state + 3) % 4], next = names[(state + 1) % 4];
				return `当前第${get.cnNumber(state + 1)}项：非基本牌可当作【${names[state]}】使用；上一状态【${prev}】的同名牌仅可当作【决斗】使用，下一状态【${next}】的同名牌仅可当作【无懈可击】使用。`;
			},
		},
		filter(event, player) {
			// 候选：当前状态牌（非基本材料）/决斗（上一状态同名牌）/无懈（下一状态同名牌）
			// 防自递归：本技能自身选择流程事件（含 backup 流程）里 filterCard 已被包装为事件层，直接放行
			if (event.skill == "qunyou_tiaolong" || event._skill == "qunyou_tiaolong") {
				return player.countCards("hes") > 0;
			}
			const state = player.storage.qunyou_tiaolong || 0;
			const names = ["sha", "shan", "jiu", "tao"];
			const cur = names[state], prev = names[(state + 3) % 4], next = names[(state + 1) % 4];
			if (player.hasCard(card => get.type(card) != "basic", "hes") && event.filterCard(get.autoViewAs({ name: cur, isCard: true }, "unsure"), player, event)) return true;
			if (player.hasCard(card => get.name(card) == prev, "hes") && event.filterCard(get.autoViewAs({ name: "juedou", isCard: true }, "unsure"), player, event)) return true;
			if (player.hasCard(card => get.name(card) == next, "hes") && event.filterCard(get.autoViewAs({ name: "wuxie", isCard: true }, "unsure"), player, event)) return true;
			return false;
		},
		hiddenCard(player, name) {
			const state = player.storage.qunyou_tiaolong || 0;
			const names = ["sha", "shan", "jiu", "tao"];
			if (name == names[state]) return player.hasCard(card => get.type(card) != "basic", "hes");
			if (name == "juedou") return player.hasCard(card => get.name(card) == names[(state + 3) % 4], "hes");
			if (name == "wuxie") return player.hasCard(card => get.name(card) == names[(state + 1) % 4], "hes");
			return false;
		},
		mod: {
			// 上一/下一状态同名牌封锁正常使用（转化出的 vcard 名为当前状态名/决斗/无懈，不受影响）
			cardEnabled(card, player) {
				const state = player.storage.qunyou_tiaolong || 0;
				const names = ["sha", "shan", "jiu", "tao"];
				const name = get.name(card);
				if (name == names[(state + 3) % 4] || name == names[(state + 1) % 4]) {
					return false;
				}
			},
		},
		chooseButton: {
			dialog(event, player) {
				const state = player.storage.qunyou_tiaolong || 0;
				const names = ["sha", "shan", "jiu", "tao"];
				// 打出（响应）窗口里只有当前状态牌可能合法（杀/闪），
				// 【决斗】【无懈可击】只在"使用"时才有意义，响应窗口不列
				const respond = qunyouTiaolongRespond();
				const list = respond ? [["基本", "", names[state]]] : [["基本", "", names[state]], ["锦囊", "", "juedou"], ["锦囊", "", "wuxie"]];
				return ui.create.dialog(`挑龙：视为${respond ? "打出" : "使用"}一张牌`, [list, "vcard"], "hidden");
			},
			filter(button, player) {
				const evt = _status.event.getParent();
				const state = player.storage.qunyou_tiaolong || 0;
				const names = ["sha", "shan", "jiu", "tao"];
				const name = button.link[2];
				const prev = names[(state + 3) % 4], next = names[(state + 1) % 4];
				if (name == "juedou") {
					if (!player.hasCard(card => get.name(card) == prev, "hes")) return false;
				} else if (name == "wuxie") {
					if (!player.hasCard(card => get.name(card) == next, "hes")) return false;
				} else if (name == names[state]) {
					if (!player.hasCard(card => get.type(card) != "basic", "hes")) return false;
				} else {
					return false;
				}
				return evt.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, evt);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				return get.player().getUseValue(get.autoViewAs({ name: button.link[2], isCard: true }), null, true);
			},
			backup(links, player) {
				const state = player.storage.qunyou_tiaolong || 0;
				const names = ["sha", "shan", "jiu", "tao"];
				const name = links[0][2];
				const prev = names[(state + 3) % 4], next = names[(state + 1) % 4];
				let filterCard, viewAs;
				if (name == "juedou") {
					filterCard = card => get.name(card) == prev;
					viewAs = { name: "juedou", isCard: true };
				} else if (name == "wuxie") {
					filterCard = card => get.name(card) == next;
					viewAs = { name: "wuxie", isCard: true };
				} else {
					filterCard = card => get.type(card) != "basic";
					viewAs = { name, isCard: true };
				}
				return {
					audio: "qunyou_tiaolong",
					filterCard,
					selectCard: 1,
					position: "hes",
					viewAs,
					popname: true,
				};
			},
			prompt(links, player) {
				const state = player.storage.qunyou_tiaolong || 0;
				const names = ["sha", "shan", "jiu", "tao"];
				const name = links[0][2];
				const prev = names[(state + 3) % 4], next = names[(state + 1) % 4];
				// 响应窗口说"打出"，出牌窗口说"使用"
				const verb = qunyouTiaolongRespond() ? "打出" : "使用";
				if (name == "juedou") return "挑龙：将一张【" + get.translation(prev) + "】当作【决斗】" + verb;
				if (name == "wuxie") return "挑龙：将一张【" + get.translation(next) + "】当作【无懈可击】" + verb;
				return "挑龙：将一张非基本牌当作【" + get.translation(name) + "】" + verb;
			},
		},
		ai: {
			order: 4,
			result: { player: 1 },
			// 响应预检三件套：按当前状态实扫素材，杀/闪/桃的响应窗口才能评估到本技能
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag) {
				const state = player.storage.qunyou_tiaolong || 0;
				const cur = ["sha", "shan", "jiu", "tao"][state];
				const hasMat = player.hasCard(card => get.type(card) != "basic", "hes");
				if (tag == "respondSha") return cur == "sha" && hasMat;
				if (tag == "respondShan") return cur == "shan" && hasMat;
				if (tag == "save") return cur == "tao" && hasMat;
				return false;
			},
		},
		group: ["qunyou_tiaolong_advance"],
		subSkill: {
			advance: {
				// 转换技：仅"非基本牌当作当前状态牌"的主转化发动后才转入下一状态（④后回绕至①）；
				// 决斗/无懈的附带转化不推进——其 vcard 名为 juedou/wuxie，与当前状态牌名比对即可区分
				// （filter 先于 content 执行，此时状态尚未推进，event.card 名与当前状态名一致即主转化）
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: ["useCardAfter", "respondAfter"] },
				filter(event, player) {
					if (event.skill != "qunyou_tiaolong_backup") return false;
					const state = player.storage.qunyou_tiaolong || 0;
					return event.card && get.name(event.card) == ["sha", "shan", "jiu", "tao"][state];
				},
				async content(event, trigger, player) {
					const state = player.storage.qunyou_tiaolong || 0;
					player.storage.qunyou_tiaolong = (state + 1) % 4;
					player.updateMarks("qunyou_tiaolong");
				},
			},
		},
	},
// === 同弦 ===
	qunyou_tongxian: {
		audio: 2,
		trigger: { global: "useCardAfter" },
		forced: true,
		filter(event, player) {
			if (!event.player?.isIn() || !event.card || !player.isIn()) {
				return false;
			}
			const type = qunyou_tongxian_type(event.card, event.player);
			if (!["basic", "trick", "equip"].includes(type)) {
				return false;
			}
			const history = event.player.getHistory("useCard", (evt) => evt !== event && qunyou_tongxian_type(evt.card, event.player) === type);
			if (history.length) {
				return false;
			}
			return player.hasCard((card) => qunyou_tongxian_canUse(player, card, type), "hs");
		},
		async content(event, trigger, player) {
			const type = lib.qunyou_tongxian_type(trigger.card, trigger.player);
			if (!player.hasCard((card) => lib.qunyou_tongxian_canUse(player, card, type), "hs")) {
				return;
			}
			player.addTempSkill("qunyou_tongxian_effect");
			const useResult = await player
				.chooseToUse({
					prompt: `同弦：使用一张${get.translation(type)}牌`,
					position: "hs",
					forced: true,
					// ⚠️ P103：filterCard 会被引擎的可用性预检用**别的事件**调用（hasUsableCard / Check.card /
					//    各 filterTrigger），此时 get.event().qunyou_tongxian_type 是 undefined ⇒ 传进 canUse 会误判。
					//    用引擎传入的 event 形参 + 父链兜底，取不到就安全返回 false。
					filterCard(card, player, event) {
						const evt = event || get.event();
						const type2 = evt?.qunyou_tongxian_type || (typeof evt?.getParent === "function" ? evt.getParent()?.qunyou_tongxian_type : null);
						if (!type2) return false;
						return lib.qunyou_tongxian_canUse(player, card, type2);
					},
				})
				.set("qunyou_tongxian_type", type)
				.set("addCount", false)
				.forResult();
			if (useResult?.bool) {
				await player.draw();
			} else {
				player.removeSkill("qunyou_tongxian_effect");
			}
		},
		subSkill: {
			effect: {
				charlotte: true,
				trigger: { player: "useCard" },
				forced: true,
				popup: false,
				filter(event) {
					return !!event.card;
				},
				content(event, trigger, player) {
					if (trigger.addCount !== false) {
						trigger.addCount = false;
						const stat = player.getStat().card;
						const name = trigger.card.name;
						if (typeof stat[name] === "number") {
							stat[name]--;
						}
						game.log(trigger.card, "不计入次数限制");
					}
					trigger.directHit.addArray(game.players);
					game.log(trigger.card, "不可被响应");
					player.removeSkill(event.name);
				},
			},
		},
	},
	// === 投协 ===
	qunyou_touxie: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "fire",
		popup: false,
		trigger: { global: "useCard" },
		filter(event, player) {
			// 即时牌（基本牌或普通锦囊牌）指定唯一目标时
			if (!qunyou_isInstantCard(event.card)) return false;
			if (event.targets?.length !== 1) return false;
			// 已横置时无法横置，不能发动
			if (player.isLinked()) return false;
			if (!player.countCards("he")) return false;
			return qunyou_touxie_candidates(event.card, event.player, event.targets).length > 0;
		},
		check(event, player) {
			// AI：仅对队友发动
			return event.player !== player && event.player?.isIn?.() && get.attitude(player, event.player) > 0;
		},
		async cost(event, trigger, player) {
			const user = trigger.player;
			const candidates = lib.qunyou_touxie_candidates(trigger.card, user, trigger.targets);
			if (!candidates.length) {
				event.result = { bool: false };
				return;
			}
			const max = Math.min(candidates.length, player.countCards("he"));
			// 交给使用者的牌，其数量即为此牌增加的目标数
			const giveResult = await player
				.chooseCard("he", [1, max], true)
				.set("prompt", `投协：交给${get.translation(user)}若干张牌（至多${get.cnNumber(max)}张）`)
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			if (!giveResult?.bool || !giveResult.cards?.length) {
				event.result = { bool: false };
				return;
			}
			const num = giveResult.cards.length;
			// 为此牌增加等量目标
			const targetResult = await player
				.chooseTarget(
					`投协：为${get.translation(trigger.card)}增加${get.cnNumber(num)}个目标`,
					num,
					(card, player2, target) => get.event().candidates.includes(target)
				)
				.set("candidates", candidates)
				.set("cardx", trigger.card)
				.set("user", user)
				.set("ai", (target) => get.effect(target, get.event().cardx, get.event().user, get.event().player))
				.forResult();
			if (!targetResult?.bool || targetResult.targets?.length !== num) {
				event.result = { bool: false };
				return;
			}
			event.result = {
				bool: true,
				cost_data: {
					cards: giveResult.cards.slice(),
					targets: targetResult.targets.slice(),
				},
			};
		},
		async content(event, trigger, player) {
			const { cards, targets } = event.cost_data || {};
			if (!cards?.length || !targets?.length) return;
			const user = trigger.player;
			const num = cards.length;
			const added = targets.slice();
			player.awakenSkill(event.name);
			player.logSkill(event.name);
			// 横置
			if (!player.isLinked()) await player.link(true);
			// 交给使用者
			await player.give(cards.slice(), user);
			// 为此牌增加目标
			for (const target of added) {
				if (!trigger.targets.includes(target)) trigger.targets.push(target);
			}
			game.log(player, "为", trigger.card, "增加了", added, "作为目标");
			// 使用者下次摸牌后你摸等量的牌
			player.storage.qunyou_touxie_draw = { player: user, count: num };
			player.addSkill("qunyou_touxie_draw");
			// 以此法增加的目标本轮下次对你造成的伤害+1（同名目标重复记录，同轮内叠加）
			const record = player.storage.qunyou_touxie_extra || { round: game.roundNumber, targets: [] };
			record.round = game.roundNumber;
			for (const target of added) record.targets.push(target);
			player.storage.qunyou_touxie_extra = record;
			player.addTempSkill("qunyou_touxie_damage", { global: "roundStart" });
		},
		subSkill: {
			draw: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "drawAfter" },
				filter(event, player) {
					const record = player.storage.qunyou_touxie_draw;
					return !!record && event.player === record.player;
				},
				async content(event, trigger, player) {
					const record = player.storage.qunyou_touxie_draw;
					delete player.storage.qunyou_touxie_draw;
					player.removeSkill("qunyou_touxie_draw");
					if (record?.count > 0) await player.draw(record.count);
				},
				onremove(player) {
					delete player.storage.qunyou_touxie_draw;
				},
			},
			damage: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "damageBegin1" },
				filter(event, player) {
					const record = player.storage.qunyou_touxie_extra;
					if (!record || record.round !== game.roundNumber) return false;
					return !!event.source && event.player === player && record.targets.includes(event.source);
				},
				async content(event, trigger, player) {
					const record = player.storage.qunyou_touxie_extra;
					const count = record.targets.filter((target) => target === trigger.source).length;
					record.targets.remove(trigger.source);
					trigger.num += count;
					game.log(player, "令", trigger.source, "本轮对其造成的下次伤害+", count);
					if (!record.targets.length) {
						delete player.storage.qunyou_touxie_extra;
						player.removeSkill("qunyou_touxie_damage");
					}
				},
				onremove(player) {
					delete player.storage.qunyou_touxie_extra;
				},
			},
		},
		ai: {
			order: 1,
			result: { player: 1 },
		},
	},
// === 囤田 ===
	qunyou_tuntian: {
		audio: 2,
		// 「需交代信息（已有花色）才能决策」→ direct:true + content 开头 chooseBool
		// （AGENTS.md 标签决策表；不写 direct 的话引擎会先弹一次"是否发动"，变成两次询问）
		direct: true,
		// 「你的牌进入弃牌堆后」：**失去牌全家桶**（同扩展「沦佚」clanlunyi，src/skill/clan.js:150-152）
		trigger: { global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"] },
		filter(event, player) {
			if (!player.isIn()) return false;
			// 自己"弃置任意张"期间的弃置不再触发（防询问递归）；由此集齐的摸牌由 content 尾部补判负责
			if (player.storage.qunyou_tuntian_discarding) return false;
			if (!lib.skill.qunyou_tuntian.getEntered(event, player).length) return false;
			// 描述「且本回合弃牌堆花色数不为4」：本次进入**之前**花色已满 4（早已集齐）→ 不再触发
			// （按进入前口径算，否则补齐第 4 色的那张牌会把摸牌分支也堵死）
			return lib.skill.qunyou_tuntian.beforeSuits(event, player).length < 4;
		},
		// 本次事件里「你的牌进入弃牌堆」的那部分。
		// ⚠️ 两类事件必须分开处理，否则会误取**别人**的牌（典型：别人的判定牌）：
		//   · `loseAsync` / `cardsDiscard` 是**聚合**事件 —— `event.cards` 含**所有人**的牌，
		//     且 cardsDiscard 根本没有 player。**只能靠 `event.getd(player)`**（内部按 `evt.player` 筛，
		//     game/index.js:951/1300），**绝不能用 cards 兜底**。
		//   · `lose` / `equip` / `addJudge` / `addToExpansion` 是**单人**事件 —— `event.player` 就是牌主；
		//     其中除 lose 外都没有 getd（player.js:8319 只给 gain 定义了），所以必须用 `cards` 兜底。
		// 最后统一只认「确实在弃牌堆」的牌。
		getEntered(event, player) {
			const inPile = (card) => get.position(card, true) == "d";
			if (event.name == "loseAsync" || event.name == "cardsDiscard") {
				return (event.getd?.(player) || []).filter(inPile);
			}
			if (event.player && event.player != player) return [];
			return (event.cards || []).filter(inPile);
		},
		// 本次进入**之前**的本回合弃牌堆花色（排除本次进入的牌）——filter 的「不为4」门槛与 content 摸牌分支共用同一口径
		beforeSuits(event, player) {
			const entered = lib.skill.qunyou_tuntian.getEntered(event, player);
			const all = qunyou_turnDiscards();
			return [...new Set(all.filter((card) => !entered.includes(card)).map((card) => get.suit(card)).filter((suit) => suit))];
		},
		// 本回合弃牌堆已有的花色（mark 与询问共用同一口径，实现见 helpers.js qunyou_turnDiscards）
		turnSuits() {
			return qunyou_turnSuits();
		},
		async content(event, trigger, player) {
			const suitsOf = (cards) => [...new Set(cards.map((card) => get.suit(card)).filter((suit) => suit))];
			const all = lib.qunyou_turnDiscards();
			const after = suitsOf(all);
			// 本次进入之前的花色（filter 的「不为4」门槛已保证它 <4）
			const before = lib.skill.qunyou_tuntian.beforeSuits(trigger, player);
			// 本次弃牌让本回合弃牌堆花色从 <4 变 4（"因此集齐"）→ 直接摸两张牌，不询问
			if (before.length < 4 && after.length >= 4) {
				player.logSkill("qunyou_tuntian");
				game.log(player, "因【囤田】集齐四种花色，摸两张牌");
				await player.draw(2);
				return;
			}
			// 其余情况（本次进入前仍不足 4 种，弃完后依旧不足）→ 先交代信息再问。
			// direct:true 下引擎不弹"是否发动"，所以这里用 chooseBool 承载"是否弃置任意张牌"，
			// 并把**已有花色**写进 prompt2。
			const suitText = after.map((suit) => get.translation(suit)).join("、");
			const ok = await player
				.chooseBool(get.prompt("qunyou_tuntian"), `本回合弃牌堆的花色已有：${suitText}，是否弃置任意张牌？`)
				.forResult();
			if (!ok?.bool) return;
			player.logSkill("qunyou_tuntian");
			// 闸门：自己弃置期间的弃置事件被 filter 拦掉（防递归再询问）
			player.storage.qunyou_tuntian_discarding = true;
			const res = await player
				.chooseToDiscard({
					prompt: "囤田：弃置任意张牌",
					position: "he",
					selectCard: [1, Infinity],
					allowChooseAll: true,
				})
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			delete player.storage.qunyou_tuntian_discarding;
			// 赴国同款夹逼补判：闸门拦掉了"自己弃置"的触发摸牌路径，
			// 自己弃置的牌若令花色"因此集齐"→ 在这里补摸两张（否则靠自己弃牌补齐4色永远摸不到）
			const own = res?.cards || [];
			if (own.length && player.isIn()) {
				const post = lib.qunyou_turnDiscards();
				const postAfter = suitsOf(post);
				const postBefore = suitsOf(post.filter((card) => !own.includes(card)));
				if (postBefore.length < 4 && postAfter.length >= 4) {
					player.logSkill("qunyou_tuntian");
					game.log(player, "因【囤田】集齐四种花色，摸两张牌");
					await player.draw(2);
				}
			}
		},
		// mark 子技能**不进 group**：addSkillTrigger 对 group 成员只挂 trigger/init、不 markSkill
		// （player.js:10740-10766；addSkill 的自动渲染只认直接添加的技能）→ 必须由 init 显式 markSkill
		// （与扩展里已验证的 xiaobai_shegeng_tx、原生 clanshixi 同款）
		init(player) {
			player.markSkill("qunyou_tuntian_mark");
		},
		group: ["qunyou_tuntian_sync"],
		subSkill: {
			// 囤田的 mark：**实时显示**本回合弃牌堆已有的花色（悬浮）+ 数量（角标）
			mark: {
				charlotte: true,
				sub: true,
				mark: true,
				marktext: "囤",
				intro: {
					name: "囤田",
					// 函数型 content = 悬停时实时求值（docs/呈现与可视化标准.md 第二节 2），不用手动刷
					content: (storage, player) => {
						const suits = qunyou_turnSuits();
						return "本回合弃牌堆的花色已有：" + (suits.length ? suits.map((suit) => get.translation(suit)).join("、") : "无");
					},
					// ⚠️ 角标只在 updateMarks 时重算 → 由 sync 子技能在弃牌堆变化时刷新
					markcount: () => qunyou_turnSuits().length,
				},
			},
			// 本回合弃牌堆变化 / 回合切换 → 刷新囤田 mark 的角标
			sync: {
				charlotte: true,
				sub: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["loseAfter", "cardsDiscardAfter", "loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter", "phaseAfter", "roundStart"] },
				content(event, trigger, player) {
					player.updateMarks();
				},
			},
		},
		// 触发本身无代价（是否弃牌由 chooseToDiscard 决定）→ 总是发动
		check(event, player) {
			return true;
		},
	},
// === 王號 ===
// 主公技，当你每回合首次因弃置失去牌后，距离为1的群势力角色可以各交给你一张【杀】。
// 主公技参考原生「聚敛」oljulian；"各交给"参考原生「受嘱」twshouzhu 的逐个 chooseToGive。
	qunyou_wanghao: {
		audio: 2,
		zhuSkill: true,
		locked: false,
		forced: true,
		trigger: { player: "discardAfter" },
		filter(event, player) {
			if (player.storage.qunyou_wanghao_used) return false;
			return lib.qunyou_wanghao_targets(player).length > 0;
		},
		async content(event, trigger, player) {
			player.storage.qunyou_wanghao_used = true;
			const targets = lib.qunyou_wanghao_targets(player);
			for (const target of targets) {
				if (!player.isIn() || !target.isIn()) continue;
				await target
					.chooseToGive({
						target: player,
						position: "h",
						selectCard: [1, 1],
						filterCard: (card) => get.name(card, target) === "sha",
						prompt: `${get.translation(player)}对你发动了【王號】，是否交给其一张【杀】？`,
						ai: (card) => (get.attitude(target, player) > 0 ? 6 - get.value(card, target) : 0),
					})
					.forResult();
			}
		},
		group: ["qunyou_wanghao_reset"],
		subSkill: {
			// "每回合首次"清空：每回合开始时重置
			reset: {
				charlotte: true,
				trigger: { global: "phaseBeginStart" },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					delete player.storage.qunyou_wanghao_used;
				},
			},
		},
	},
// === 妄横 ===
// 锁定技。若你场上有牌（装备区+判定区；"场上有牌" = countCards("ej") > 0，
//   同原生「三恇」clansankuang.getNum，character/clan.js:7078）：
//   ① 你始终横置 —— 照原生「结营」nzry_jieying 的 linkBefore 取消手法（character/extra.js:3371）；
//   ② 仅能用场上点数最大的牌拼点 —— 钉死拼点牌（chooseToCompareBegin + trigger.fixedResult，
//      原生「撼战」hanzhan，character/refresh.js:10056）。
// 否则：① 你不能进入横置状态；② 拼点时须重铸至少一张牌，令你的拼点牌增加等量点数
//   （改 num1/num2：原生 dcsbjibian 的 player.when({global:"compare"})，character/xianding.js:19049）。
	qunyou_wangheng: {
		audio: 2,
		forced: true,
		trigger: {
			player: ["linkBefore", "enterGame"],
			global: ["phaseBefore", "equipAfter", "addJudgeAfter"],
		},
		filter(event, player) {
			const has = player.countCards("ej") > 0;
			if (event.name === "link") {
				return has ? player.isLinked() : !player.isLinked();
			}
			if (event.name === "equip" || event.name === "addJudge") {
				return event.player === player && has && !player.isLinked();
			}
			return has && !player.isLinked();
		},
		async content(event, trigger, player) {
			if (trigger.name === "link") {
				trigger.cancel();
			} else {
				await player.link(true);
			}
		},
		group: ["qunyou_wangheng_compare"],
		subSkill: {
			compare: {
				audio: "qunyou_wangheng",
				charlotte: true,
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: "chooseToCompareBegin" },
				filter(event, player) {
					if (player === event.player) return true;
					if (event.targets) return event.targets.includes(player);
					return player === event.target;
				},
				async content(event, trigger, player) {
					const cards = player.getCards("ej");
					if (cards.length) {
						let best = cards[0],
							bestNum = get.number(best, player);
						for (const card of cards) {
							const num = get.number(card, player);
							if (num > bestNum) {
								best = card;
								bestNum = num;
							}
						}
						if (!trigger.fixedResult) trigger.fixedResult = {};
						trigger.fixedResult[player.playerid] = best;
						game.log(player, "只能用场上点数最大的牌", best, "拼点");
						return;
					}
					const recastable = player.getCards("h").filter((card) => player.canRecast(card));
					if (!recastable.length) return;
					const result = await player
						.chooseCard({
							prompt: "妄横：重铸至少一张牌，令你的拼点牌点数增加等量点数",
							selectCard: [1, Infinity],
							position: "h",
							filterCard: (card, p) => p.canRecast(card),
							forced: true,
							ai: (card) => 5 - get.value(card),
						})
						.forResult();
					if (!result.bool || !result.cards?.length) return;
					const num = result.cards.length;
					await player.recast(result.cards);
					player
						.when({ global: "compare" })
						.filter((evt) => evt === trigger && (evt.player === player || evt.target === player))
						.step((event2, trigger2, player2) => {
							if (trigger2.player === player2) {
								trigger2.num1 += num;
							} else {
								trigger2.num2 += num;
							}
							game.log(player2, "的拼点牌点数+", num);
						});
				},
			},
		},
	},
// === 挽澜 ===
	qunyou_wanlan: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "fire",
		logTarget: "player",
		trigger: { global: "dying" },
		filter(event, player) {
			return event.player.isAlive();
		},
		async cost(event, trigger, player) {
			if (!player.countCards("h")) return;
			event.result = await player
				.chooseBool(get.prompt2("qunyou_wanlan"), `弃置所有手牌并令${get.translation(trigger.player)}回复体力至1点`)
				.set("ai", () => get.attitude(player, trigger.player) > 0)
				.forResult();
		},
		async content(event, trigger, player) {
			player.awakenSkill("qunyou_wanlan");
			await player.discard(player.getCards("h"));
			const dying = trigger.player;
			await dying.recover(1 - dying.hp);
			player.when({ global: "dyingAfter" }).then(async (event, trigger, player) => {
				const cur = _status.currentPhase;
				if (cur?.isIn()) {
					await cur.damage(player);
				}
			});
		},
	},
	// === 威势 ===
	// 你参与拼点后，若你的拼点牌点数 ≥ 某对手的两倍，本回合该对手的拼点牌视为【影】；
	// 若 ≥ 五倍，本回合该对手的手牌均视为【影】。（【影】= 黑桃A的 basic 牌，见 character/jsrg.js）
	// ⚠️ 比的是点数（共同拼点同样是比点数）；"视为【影】"参考"争绝"的 mod.cardname 手法。
	qunyou_weishi: {
		audio: 2,
		// 三种拼点形态各自的事件收尾：单目标 / 多目标 / 共同拼点（引擎按 "事件名+After" 自动触发）
		trigger: { global: ["chooseToCompareAfter", "chooseToCompareMultipleAfter", "chooseToCompareMeanwhileAfter"] },
		forced: true,
		filter(event, player) {
			return qunyou_weishi_entries(event).some((entry) => entry.player === player);
		},
		async content(event, trigger, player) {
			const entries = lib.qunyou_weishi_entries(trigger);
			const mine = entries.find((entry) => entry.player === player);
			if (!mine) {
				return;
			}
			for (const entry of entries) {
				const other = entry.player;
				if (!other || other === player || !other.isIn()) {
					continue;
				}
				// 点数非正（0/未取到）不参与比较
				if (!(mine.num > 0) || !(entry.num > 0)) {
					continue;
				}
				const big = mine.num >= entry.num * 5;
				const small = mine.num >= entry.num * 2;
				if (!small) {
					continue;
				}
				if (!lib.qunyou_weishi_mark(other, big)) {
					continue;
				}
				player.logSkill("qunyou_weishi", other);
				player.line(other, "green");
				other.popup("影");
				game.log(player, "令", other, "本回合的", "#y" + (big ? "手牌" : "拼点牌"), "均视为【影】");
			}
		},
		subSkill: {
			// 2 倍档：本回合该角色参与拼点时，其拼点牌视为【影】（即黑桃 A，点数 1）。
			// ⚠️ 拼点点数由 get.number 决定，与 cardname 无关（content.ts:7112 的 getNum），
			//    所以必须**直接改 compare 事件的 num1/num2**，不能靠 mod.cardname。
			//    参考原生「惑乱」renhuoluan（collab/skill.js:3906）的 .when("compare") 手法。
			compare: {
				charlotte: true,
				mark: true,
				marktext: "影",
				intro: { name: "威势", content: "本回合你的拼点牌均视为【影】" },
				// 档位记录随技能一起清（否则下回合 level 残留，威势会被误判为"已挂同一档"而不再生效）
				onremove: (player, skill) => {
					if (player.storage.qunyou_weishi_level) {
						player.storage.qunyou_weishi_level.level = 0;
					}
				},
				// 每次拼点结算前，把自己那一侧的拼点牌点数改成【影】= 1。
				// ⚠️ 三种拼点形态的字段差异（都在 content.ts）：
				//    单目标 chooseToCompare：player/target/card1/card2/num1/num2 齐全（7130 处触发）
				//    多目标 chooseToCompareMultiple：首次触发 target=null、只有 num1（6698）；
				//        之后逐个对手循环时**会 delete event.player**，只留 target/num2（6707-6708）
				//    共同拼点 chooseToCompareMeanwhile：每次循环 player/target/num1/num2 齐全（6917）
				//    所以两侧必须用 if/else 分别处理，且不能假设两个字段都存在。
				trigger: { global: "compare" },
				forced: true,
				filter(event, player) {
					return event.player === player || event.target === player;
				},
				async content(event, trigger, player) {
					// 已经是【影】(点数 1) 就跳过，避免无意义的重复播报
					const needFix = (card, num) => !(num === 1 && get.name(card, player) === "ying");
					if (trigger.player === player && needFix(trigger.card1, trigger.num1)) {
						player.logSkill("qunyou_weishi");
						trigger.num1 = 1;
						game.log(player, "的拼点牌", trigger.card1, "视为【影】");
					} else if (trigger.target === player && needFix(trigger.card2, trigger.num2)) {
						player.logSkill("qunyou_weishi");
						trigger.num2 = 1;
						game.log(player, "的拼点牌", trigger.card2, "视为【影】");
					}
				},
			},
			// 5 倍档：本回合该角色的手牌均视为【影】——即所有手牌都是黑桃 A，
			// 拼点时自然按 A(=1) 计算，同时牌名也按【影】认。
			// ⚠️ cardname 只管"牌名"（get.name 的 mod 键），点数由 cardnumber 管
			//    （get.number → checkMod(..., "cardnumber")，get/index.js:3529）。
			//    只写 cardname 而不写 cardnumber，拼点仍按原牌点数结算 —— 这就是"10 倍档
			//    反而比 2 倍档弱"的根源（升档时还会 removeSkill 掉改 num 的 compare 子技能）。
			//    官方同时改两处的范式见 character/refresh/skill.js:4785 decadejinjiu。
			hand: {
				charlotte: true,
				mark: true,
				marktext: "影",
				intro: { name: "威势", content: "本回合你的手牌均视为【影】" },
				onremove: (player, skill) => {
					if (player.storage.qunyou_weishi_level) {
						player.storage.qunyou_weishi_level.level = 0;
					}
				},
				mod: {
					cardname(card, player) {
						return "ying";
					},
					cardnumber(card, player) {
						return 1;
					},
				},
			},
		},
	},
// === 危台 ===
	qunyou_weitai: {
		audio: 2,
		forced: true,
		locked: true,
		mark: true,
		marktext: "危",
		intro: {
			content(storage, player) {
				return lib.qunyou_weitai_storage(player) ? "本阶段已获得牌：单目标牌将改按对应牌结算" : "本阶段未获得牌";
			},
		},
		init(player) {
			qunyou_weitai_storage(player);
		},
		viewAs(name) {
			return get.autoViewAs({ name, isCard: true });
		},
		storage(player) {
			if (typeof player.storage.qunyou_weitai !== "boolean") {
				player.storage.qunyou_weitai = false;
			}
			return player.storage.qunyou_weitai;
		},
		isSingleTarget(event) {
			return !!event.card && Array.isArray(event.targets) && event.targets.length === 1;
		},
		group: ["qunyou_weitai_gain", "qunyou_weitai_clear", "qunyou_weitai_use", "qunyou_weitai_target"],
		subSkill: {
			gain: {
				charlotte: true,
				trigger: { player: "gainAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return (event.getg?.(player) || []).length > 0;
				},
				content(event, trigger, player) {
					player.storage.qunyou_weitai = true;
					player.markSkill("qunyou_weitai");
				},
				sub: true,
			},
			clear: {
				charlotte: true,
				trigger: { global: ["phaseZhunbeiBegin", "phaseJudgeBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin", "phaseJieshuBegin", "phaseAfter"] },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					player.storage.qunyou_weitai = false;
					player.markSkill("qunyou_weitai");
				},
				sub: true,
			},
			use: {
				audio: "qunyou_weitai",
				trigger: { player: "useCard2" },
				forced: true,
				silent: true,
				filter(event, player) {
					return qunyou_weitai_storage(player) && qunyou_weitai_isSingleTarget(event) && get.name(event.card, player) !== "juedou";
				},
			content(event, trigger, player) {
				trigger.card = lib.skill.qunyou_weitai.viewAs("juedou");
				game.log(player, "使用的单目标牌按", "#y决斗", "结算");
			},
			sub: true,
		},
		target: {
			audio: "qunyou_weitai",
			trigger: { target: "useCardToTarget" },
			forced: true,
			silent: true,
			filter(event, player) {
				return qunyou_weitai_storage(player) && qunyou_weitai_isSingleTarget(event) && get.name(event.card, event.player) !== "chenghuodajie";
			},
			content(event, trigger, player) {
				const useEvent = trigger.getParent();
				if (useEvent?.card) {
					useEvent.card = lib.skill.qunyou_weitai.viewAs("chenghuodajie");
					game.log(useEvent.player, "对", player, "使用的单目标牌按", "#y趁火打劫", "结算");
				}
			},
			sub: true,
		},
		},
		onremove(player) {
			delete player.storage.qunyou_weitai;
		},
	},
// === 武圣 ===
	qunyou_wusheng: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		// 区域内存在红牌/伤害牌/基本牌任一，且至少能印出一种候选
		filter(event, player) {
			return lib.skill.qunyou_wusheng.getCandidateCards(event, player).length > 0;
		},
		// 红色基本牌（存在红色实体的基本牌）：桃/闪/酒/杀/火杀
		redBasics() {
			const list = ["tao", "shan", "jiu", "sha"];
			// 火杀（红色）；雷杀/冰杀无红色实体，不列入
			if (lib.inpile_nature.includes("fire")) list.push("sha_fire");
			return list;
		},
		// 生成"可印候选"：遍历牌堆牌池，按三组素材条件生成 [类型, "", 牌名, 属性, 组] 按钮数据
		getCandidateCards(event, player) {
			const list = [];
			const hasRed = player.hasCard((card) => get.color(card) === "red", "hes");
			const hasDamage = player.hasCard((card) => get.is.damageCard(card), "hes");
			const hasBasic = player.hasCard((card) => get.type(card) === "basic", "hes");
			// ①红牌 → 当【伤害+基本】的牌（杀及其属性变体，遍历牌堆）
			if (hasRed) {
				for (const name of lib.inpile) {
					if (get.type(name) != "basic" || !get.tag({ name }, "damage")) continue;
					if (event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event)) {
						list.push([get.translation(get.type(name)), "", name, "", "g1"]);
					}
				}
				// 杀属性变体（火/雷/冰杀）——红牌可印任意伤害基本牌
				for (const nature of lib.inpile_nature) {
					const vcard = get.autoViewAs({ name: "sha", nature, isCard: true }, "unsure");
					if (event.filterCard(vcard, player, event)) {
						list.push([get.translation(get.type("sha")), "", "sha", nature, "g1"]);
					}
				}
			}
			// ②伤害牌 → 当【红色+基本】的牌（红色基本牌=桃/闪/酒/杀/火杀，印出强制红）
			if (hasDamage) {
				for (const name of lib.skill.qunyou_wusheng.redBasics()) {
					const isFireSha = name == "sha_fire";
					const cardName = isFireSha ? "sha" : name;
					const nature = isFireSha ? "fire" : "";
					const vcard = get.autoViewAs({ name: cardName, nature, isCard: true, color: "red" }, "unsure");
					if (event.filterCard(vcard, player, event)) {
						list.push([get.translation(get.type(cardName)), "", cardName, nature, "g2"]);
					}
				}
			}
			// ③基本牌 → 当【红色+伤害】的牌（牌堆中非延时伤害牌，印出强制红；杀含火变体，雷/冰非红不列）
			if (hasBasic) {
				for (const name of lib.inpile) {
					if (get.type(name) == "delay" || !get.tag({ name }, "damage")) continue;
					const vcard = get.autoViewAs({ name, isCard: true, color: "red" }, "unsure");
					if (event.filterCard(vcard, player, event)) {
						list.push([get.translation(get.type(name)), "", name, "", "g3"]);
					}
				}
				// 红色伤害杀=火杀（雷/冰无红实体）
				if (lib.inpile_nature.includes("fire")) {
					const vcard = get.autoViewAs({ name: "sha", nature: "fire", isCard: true, color: "red" }, "unsure");
					if (event.filterCard(vcard, player, event)) {
						list.push([get.translation(get.type("sha")), "", "sha", "fire", "g3"]);
					}
				}
			}
			return list;
		},
		// 构建候选 vcard（组决定是否强制红、属性变体；格式参照原生义烈：[类型,"",牌名,属性,组]）
		makeVCard(buttonLink) {
			const [, , name, nature, group] = buttonLink;
			const forcedRed = group != "g1";
			return get.autoViewAs({ name, nature: nature || undefined, isCard: true, ...(forcedRed ? { color: "red" } : {}) }, "unsure");
		},
		chooseButton: {
			dialog(event, player) {
				const list = lib.skill.qunyou_wusheng.getCandidateCards(event, player);
				return ui.create.dialog("武圣", [list, "vcard"], "hidden");
			},
			filter(button, player) {
				const evt = _status.event.getParent();
				return evt.filterCard(lib.skill.qunyou_wusheng.makeVCard(button.link), player, evt);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				const player = _status.event.player;
				return player.getUseValue(lib.skill.qunyou_wusheng.makeVCard(button.link), null, true);
			},
			backup(links, player) {
				const name = links[0][2];
				const nature = links[0][3] || "";
				const group = links[0][4];
				const forcedRed = group != "g1";
				return {
					audio: "qunyou_wusheng",
					filterCard(card) {
						if (group == "g1") return get.color(card) === "red";
						if (group == "g2") return get.is.damageCard(card);
						return get.type(card) === "basic";
					},
					selectCard: 1,
					position: "hes",
					viewAs: { name, nature, isCard: true, ...(forcedRed ? { color: "red" } : {}) },
					popname: true,
				};
			},
			prompt(links, player) {
				const name = links[0][2];
				const nature = links[0][3] || "";
				return "将一张红色/伤害/基本牌当" + (nature ? get.translation(nature) : "") + "【" + get.translation(name) + "】使用或打出";
			},
		},
		hiddenCard(player, name) {
			// 只能声明牌堆中存在的牌名
			if (!lib.inpile?.includes(name)) return false;
			if (name == "sha") {
				// 杀可被红牌/伤害牌/基本牌印出（含属性变体）
				return (
					player.hasCard((card) => get.color(card) === "red", "hes") ||
					player.hasCard((card) => get.tag(card, "damage"), "hes") ||
					player.hasCard((card) => get.type(card) === "basic", "hes")
				);
			}
			if (get.type(name) == "basic") {
				// 基本牌可被伤害牌印出（红色基本牌）
				return player.hasCard((card) => get.is.damageCard(card), "hes");
			}
			if (get.type(name) != "delay" && get.tag({ name }, "damage")) {
				// 伤害牌可被基本牌印出（红色伤害牌）
				return player.hasCard((card) => get.type(card) === "basic", "hes");
			}
			return false;
		},
		ai: {
			respondSha: true,
			respondShan: true,
			save: true,
			order: 5,
			result: { player: 1 },
			skillTagFilter(player, tag, arg) {
				if (!player.countCards("hes")) return false;
				if (tag == "respondSha" || tag == "respondShan" || tag == "save") return true;
				return false;
			},
		},
	},
// === 武威 ===
qunyou_wuwei: {
	audio: 2,
	enable: ["chooseToUse", "chooseToRespond"],
	group: ["qunyou_wuwei_target", "qunyou_wuwei_damage"],
	filter(event, player) {
		if (player.hasSkill("qunyou_wuwei_used")) return false;
		if (!player.countCards("hes", { color: "red" })) return false;
		for (var name of lib.inpile) {
			var card = { name: name, isCard: true };
			if (name == "sha") {
				if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) return true;
				for (var nature of lib.inpile_nature) {
					card.nature = nature;
					if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) return true;
				}
			} else if (get.type(name) == "trick") {
				if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) return true;
			}
		}
		return false;
	},
	hiddenCard(player, name) {
		return (name == "sha" || get.type(name) == "trick") && !player.hasSkill("qunyou_wuwei_used") && player.countCards("hes", { color: "red" }) > 0;
	},
	chooseButton: {
		dialog(event, player) {
			var cards = [];
			for (var name of lib.inpile) {
				var card = { name: name, isCard: true };
				if (name == "sha") {
					if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) cards.push(["基本", "", "sha"]);
					for (var nature of lib.inpile_nature) {
						card.nature = nature;
						if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) cards.push(["基本", "", "sha", nature]);
					}
				} else if (get.type(name) == "trick") {
					if (event.filterCard(get.autoViewAs(card, "unsure"), player, event)) cards.push(["锦囊", "", name]);
				}
			}
			return ui.create.dialog("武威", [cards, "vcard"]);
		},
		check(button) {
			// AI 选产物牌名：按实际使用价值挑，而不是恒选第一个（杀）
			return get.player().getUseValue({ name: button.link[2], nature: button.link[3], isCard: true }, null, true);
		},
		backup(links, player) {
			return {
				audio: "qunyou_wuwei",
				filterCard: { color: "red" },
				selectCard: [1, Infinity],
				position: "hes",
				popname: true,
				check(card) { return 6 - get.value(card); },
				viewAs: { name: links[0][2], nature: links[0][3], storage: { qunyou_wuwei: true } },
				precontent() {
					player.logSkill("qunyou_wuwei");
					delete event.result.skill;
					player.addTempSkill("qunyou_wuwei_used");
					event.result.card.storage.qunyou_wuwei_x = event.result.cards.length;
				},
			};
		},
		prompt(links, player) {
			return "将若干张红色牌当做" + (get.translation(links[0][3]) || "") + get.translation(links[0][2]) + "使用";
		},
	},
	subSkill: {
		used: { charlotte: true },
		target: {
			trigger: { player: "useCard2" },
			forced: true,
			charlotte: true,
			filter(event, player) {
				if (!event.card?.storage?.qunyou_wuwei) return false;
				if (_status.currentPhase !== player) return false;
				var X = event.card.storage.qunyou_wuwei_x || 0;
				return X > 0 && game.hasPlayer(function (target) {
					return lib.filter.targetEnabled2(event.card, player, target) && lib.filter.targetInRange(event.card, player, target);
				});
			},
			async content(event, trigger, player) {
				var X = trigger.card.storage.qunyou_wuwei_x;
				var result = await player.chooseTarget({
					prompt: "武威：为此牌选择1至" + get.cnNumber(X) + "名目标",
					selectTarget: [1, X],
					forced: true,
					filterTarget(card, player, target) {
						var card2 = get.event().card;
						return lib.filter.targetEnabled2(card2, player, target) && lib.filter.targetInRange(card2, player, target);
					},
				}).set("card", trigger.card).set("ai", function (target) {
					return get.damageEffect(target, player, player) > 0 ? 2 : 0.5;
				}).forResult();
				if (result.targets?.length) {
					trigger.targets.length = 0;
					trigger.targets.addArray(result.targets);
				}
			},
		},
		damage: {
			trigger: { source: "damageBegin" },
			forced: true,
			charlotte: true,
			filter(event, player) {
				if (!event.card?.storage?.qunyou_wuwei) return false;
				var useCardEvt = event.getParent("useCard");
				return useCardEvt && useCardEvt.targets?.length === 1;
			},
			content(event, trigger, player) {
				var X = trigger.card.storage.qunyou_wuwei_x || 0;
				trigger.num += X;
			},
		},
	},
	ai: {
		respondSha: true,
		skillTagFilter(player) {
			return !player.hasSkill("qunyou_wuwei_used") && player.countCards("hes", { color: "red" }) > 0;
		},
		order: 4,
		result: { player: 1 },
	},
},
// === 显略 ===
	qunyou_xianlue: {
		audio: 2,
		locked: true,
		trigger: { player: "useCard" },
		forced: true,
		filter(event, player) {
			const card = event.card;
			const number = qunyou_validNumber(card, player);
			if (!Number.isInteger(number)) {
				return false;
			}
			const gains = player.getHistory("gain");
			for (let i = gains.length - 1; i >= 0; i--) {
				const evt = gains[i];
				if (!evt?.cards?.length) {
					continue;
				}
				const phase = evt.getParent("phase", true);
				if (phase?.player !== player) {
					continue;
				}
				return qunyou_isPositiveMultiple(number, evt.cards.length);
			}
			return false;
		},
		content(event, trigger, player) {
			if (get.tag(trigger.card, "damage") > 0 || get.tag(trigger.card, "recover") > 0) {
				trigger.baseDamage++;
			}
			if (player.awakenedSkills.includes("qunyou_haoxian")) {
				player.restoreSkill("qunyou_haoxian");
			}
		},
	},
// === 先鉴 ===
	qunyou_xianjian: {
		audio: 2,
		locked: true,
		forced: true,
		group: ["qunyou_xianjian_choose", "qunyou_xianjian_main", "qunyou_xianjian_clear"],
		intro: {
			name: "先鉴",
			content(storage, player) {
				return storage ? `已选择的角色：${get.translation(storage)}` : "尚未选择角色";
			},
		},
		// 手牌调整至体力上限（content 里经 lib.skill.qunyou_xianjian.adjustHand 调用，
		// 不用模块级 helper：content 会被「全局化沙盒」用 new Function 执行，模块作用域标识符会 ReferenceError）
		async adjustHand(player2, limit) {
			const num = Math.max(0, limit);
			const current = player2.countCards("h");
			if (current < num) {
				await player2.draw(num - current);
			} else if (current > num) {
				await player2.chooseToDiscard("h", true, current - num).forResult();
			}
		},
		subSkill: {
			// 游戏开始时，你选择一名其他角色（标记「鉴」挂在持有者身上，悬浮显示所选角色）
			choose: {
				charlotte: true,
				sub: true,
				popup: false,
				trigger: { global: "gameStart" },
				forced: true,
				filter(event, player) {
					return game.hasPlayer((current) => current !== player);
				},
				async content(event, trigger, player) {
					const result = await player
						.chooseTarget("先鉴：选择一名其他角色", true, (card, player2, target) => target !== player2)
						.set("ai", (target) => get.attitude(get.player(), target))
						.forResult();
					const target = result?.targets?.[0];
					if (!target) return;
					player.logSkill("qunyou_xianjian", target);
					player.storage.qunyou_xianjian = target;
					player.markSkill("qunyou_xianjian");
				},
			},
			// 其体力值每回合首次变化后：你回复/失去等量体力；方向不同则调整手牌
			main: {
				charlotte: true,
				sub: true,
				popup: false,
				trigger: { global: "changeHpAfter" },
				forced: true,
				filter(event, player) {
					const target = player.storage.qunyou_xianjian;
					if (!target || !target.isIn()) return false;
					if (event.player !== target) return false;
					if (!event.changedHp) return false;
					return !player.storage.qunyou_xianjian_used;
				},
				async content(event, trigger, player) {
					const target = player.storage.qunyou_xianjian;
					if (!target) return;
					player.storage.qunyou_xianjian_used = true;
					const num = Math.abs(trigger.changedHp);
					// 其体力上升 = 其回复
					const targetUp = trigger.changedHp > 0;
					const result = await player
						.chooseControl("回复", "失去")
						.set("prompt", `先鉴：${get.translation(target)}${targetUp ? "回复" : "失去"}了${num}点体力，你选择回复或失去等量体力`)
						.set("ai", () => (player.isDamaged() ? 0 : 1))
						.forResult();
					if (!result?.control) return;
					const isRecover = result.control === "回复";
					player.logSkill("qunyou_xianjian", target);
					if (isRecover) {
						await player.recover(num);
					} else {
						await player.loseHp(num);
					}
					// 方向不同时（回复↔你 / 失去↔其，一一对应）
					if (isRecover === targetUp) return;
					const who = isRecover ? player : target;
					await lib.skill.qunyou_xianjian.adjustHand(who, who.maxHp);
				},
			},
			// 每回合开始时清掉「本回合已触发」标记（描述是每回合首次，不是每轮）
			clear: {
				charlotte: true,
				sub: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseBefore" },
				forced: true,
				filter(event, player) {
					return Boolean(player.storage.qunyou_xianjian_used);
				},
				content(event, trigger, player) {
					player.storage.qunyou_xianjian_used = false;
				},
			},
		},
	},
// === 弦率 ===
	qunyou_xianlv: {
		audio: 2,
		group: ["qunyou_xianlv_use1", "qunyou_xianlv_gougu"],
		// 精括三桶：[普通, 明置, 倒置]；相等才算达成
		aiHidden(player) {
			return player.getCards("h").filter((card) => !get.is.shownCard(card) && !card.hasGaintag("daozhi_tag"));
		},
		aiTripleFit(player, card) {
			const n = get.number(card);
			if (typeof n != "number") return 0;
			return [[3, 4, 5], [6, 8, 10], [5, 12, 13]].filter(
				(t) =>
					t.includes(n) &&
					t.filter((x) => x != n).every((x) => player.countCards("hes", (c) => c !== card && get.number(c) === x) > 0)
			).length;
		},
		aiHasFit(player) {
			return lib.skill.qunyou_xianlv.aiHidden(player).some((card) => lib.skill.qunyou_xianlv.aiTripleFit(player, card) > 0);
		},
		// 返回当前应选的方向；无法三桶相等时返回 null
		aiEqualDir(player) {
			const [n, s, r] = lib.skill.qunyou_jingkuo.getCounts(player);
			const H = n + s + r;
			if (H % 3 !== 0) return null;
			const k = H / 3;
			if (n <= 0 || s > k || r > k) return null;
			if (n == k && s == k && r == k) return null;
			return s <= r ? "倒置一张手牌" : "明置一张手牌";
		},
		aiDir(player) {
			const eq = lib.skill.qunyou_xianlv.aiEqualDir(player);
			if (eq) return eq;
			return lib.skill.qunyou_xianlv.aiHasFit(player) ? "倒置一张手牌" : "明置一张手牌";
		},
		subSkill: {
			use1: {
				audio: "qunyou_xianlv",
				charlotte: true,
				trigger: { player: "useCardAfter" },
				direct: true,
				filter(event, player) {
					if (player.storage.qunyou_jingkuo_busy) return false;
					return player.hasCard((card) => !get.is.shownCard(card) && !card.hasGaintag("daozhi_tag"), "h");
				},
				async content(event, trigger, player) {
					const go = await player
						.chooseBool(get.prompt("qunyou_xianlv"), "你可以明置或倒置一张暗置手牌")
						.set("ai", () => {
							// 已达成三桶相等就停手，否则优先凑相等，其次凑勾股数
							const p = get.player();
							const [n, s, r] = lib.skill.qunyou_jingkuo.getCounts(p);
							const H = n + s + r;
							const k = H / 3;
							if (Number.isInteger(k) && n == k && s == k && r == k) return false;
							return !!lib.skill.qunyou_xianlv.aiEqualDir(p) || lib.skill.qunyou_xianlv.aiHasFit(p);
						})
						.forResult();
					if (!go?.bool) return;
					const result = await player
						.chooseControl(["明置一张手牌", "倒置一张手牌"])
						.set("prompt", "弦率：请选择一项")
						.set("ai", () => lib.skill.qunyou_xianlv.aiDir(get.player()))
						.forResult();
					if (!result?.control) return;
					const isMing = result.control == "明置一张手牌";
					const next = player.chooseCard(
						"h",
						true,
						"弦率：" + (isMing ? "明置" : "倒置") + "一张暗置手牌",
						(card) => !get.is.shownCard(card) && !card.hasGaintag("daozhi_tag")
					);
					next.set("ai", (card) => {
						const fit = lib.skill.qunyou_xianlv.aiTripleFit(player, card);
						// 倒置优先凑勾股；明置优先低价值（只公开信息，不消耗牌）
						return isMing ? fit * 2 - get.value(card) * 0.1 : fit * 20 - get.value(card) * 0.1;
					});
					const result2 = await next.forResult();
					if (!result2?.cards?.length) return;
					const cards = result2.cards;
					player.logSkill("qunyou_xianlv");
					if (isMing) {
						await player.addShownCards(cards, "visible_qunyou_xianlv");
					} else {
						game.log(player, "倒置了", cards);
						game.broadcastAll((cards2) => cards2.forEach((card2) => card2.addGaintag("daozhi_tag")), cards);
					}
					await lib.skill.qunyou_jingkuo.update(player);
				},
			},
			gougu: {
				audio: "qunyou_xianlv",
				charlotte: true,
				trigger: { global: "useCard" },
				direct: true,
				filter(event, player) {
					if (player.storage.qunyou_jingkuo_busy) return false;
					if (!event.card) return false;
					const num = get.number(event.card);
					if (typeof num != "number") return false;
					const triples = [
						[3, 4, 5],
						[6, 8, 10],
						[5, 12, 13],
					];
					return triples.some((t) => {
						if (!t.includes(num)) return false;
						const rest = t.filter((x) => x != num);
						return (
							player.countCards("hes", (card) => get.number(card) == rest[0]) > 0 &&
							player.countCards("hes", (card) => get.number(card) == rest[1]) > 0
						);
					});
				},
				async content(event, trigger, player) {
					const num = get.number(trigger.card);
					const triples = [
						[3, 4, 5],
						[6, 8, 10],
						[5, 12, 13],
					];
					const validPairs = [];
					for (const t of triples) {
						if (!t.includes(num)) continue;
						const rest = t.filter((x) => x != num);
						if (
							player.countCards("hes", (card) => get.number(card) == rest[0]) > 0 &&
							player.countCards("hes", (card) => get.number(card) == rest[1]) > 0
						) {
							validPairs.push(rest);
						}
					}
					if (!validPairs.length) return;
					const go = await player
						.chooseBool(get.prompt("qunyou_xianlv"), "弃置两张点数与此牌点数构成勾股数的牌，然后摸三张牌")
						.set("ai", () => true)
						.forResult();
					if (!go?.bool) return;
					let pair = validPairs[0];
					if (validPairs.length > 1) {
						const ctrlResult = await player
							.chooseControl(validPairs.map((p) => p.join("和") + "点"))
							.set("prompt", "弦率：选择要弃置的勾股数组合")
							.set("ai", () => {
								// 各组合收益相同（都摸三张），选要弃掉的牌总价值最低的一对
								let best = 0;
								let bestValue = Infinity;
								validPairs.forEach((p, i) => {
									const value = p.reduce((sum, n) => {
										const costs = player
											.getCards("hes")
											.filter((card) => get.number(card) == n)
											.sort((a, b) => get.value(a) - get.value(b));
										return sum + (costs.length ? get.value(costs[0]) : 0);
									}, 0);
									if (value < bestValue) {
										bestValue = value;
										best = i;
									}
								});
								return best;
							})
							.forResult();
						const idx = validPairs.findIndex((p) => p.join("和") + "点" == ctrlResult?.control);
						if (idx >= 0) pair = validPairs[idx];
					}
					player.logSkill("qunyou_xianlv");
					const r1 = await player
						.chooseCard("hes", true, "弦率：选择一张点数为" + pair[0] + "的牌", (card) => get.number(card) == pair[0])
						.forResult();
					if (!r1?.cards?.length) return;
					const r2 = await player
						.chooseCard(
							"hes",
							true,
							"弦率：选择一张点数为" + pair[1] + "的牌",
							(card) => get.number(card) == pair[1] && !r1.cards.includes(card)
						)
						.forResult();
					if (!r2?.cards?.length) return;
					await player.discard(r1.cards.concat(r2.cards));
					await player.draw(3);
				},
			},
		},
	},
	// ===== 野望/珠庭/魚淵/驅炎 =====
	// 依赖下方搬运的 qunyou_ 国战标记系统（原版在 mode/guozhan，身份局不会加载，
	// 故以 qunyou_ 前缀复制；规则技由〖野望〗发动时 addSkill 给持有者——
	// 扩展技能不走 game.importSkill，"_"前缀不会自动全局挂载）。
	// ⚠️ 记录/持续子技能一律独立 addSkill 挂载、绝不进 group：
	// awakenSkill 会沿 group 级联禁用（player.js:11251），进 group 觉醒后即停摆。
	// —— 标记本体（intro 供 addMark 显示悬浮说明；先驱含效果 content）——
	qunyou_xianqu_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后将手牌摸至四张并观看一名其他角色的一张武将牌。" },
		async content(event, trigger, player) {
			// 野心家标记充当先驱使用 → 日志按充当的标记记录（驅炎觉醒条件识别用）
			player.storage.qunyou_yewang_lastrole = "qunyou_xianqu_mark";
			player.removeMark(player.hasMark("qunyou_xianqu_mark") ? "qunyou_xianqu_mark" : "qunyou_yexinjia_mark", 1);
			await player.drawTo(4);
			if (
				game.hasPlayer(current => {
					return current != player && current.isUnseen(2);
				})
			) {
				let result = await player
					.chooseTarget("是否观看一名其他角色的一张暗置武将牌？", (card, player, target) => {
						return target != player && target.isUnseen(2);
					})
					.set("ai", target => {
						const player = get.player();
						if (target.isUnseen()) {
							const next = player.getNext();
							if (target != next) {
								return 10;
							}
							return 9;
						}
						return -get.attitude(player, target);
					})
					.forResult();
				if (result?.bool && result?.targets?.length) {
					const [target] = result.targets;
					const controls = [];
					if (target.isUnseen(0)) {
						controls.push("主将");
					}
					if (target.isUnseen(1)) {
						controls.push("副将");
					}
					if (!controls.length) {
						return;
					}
					player.line(target, "green");
					result = controls.length == 1 ? { control: controls[0] } : await player.chooseControl(controls).forResult();
					if (!result?.control) {
						return;
					}
					await target.showCharacter(result.control == "主将" ? 0 : 1);
				} else {
					player.removeSkill("qunyou_xianqu_mark");
				}
			}
		},
	},
// === 险战 ===
	qunyou_xianzhan: {
		audio: 2,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return storage
					? "阴：每轮你使用第奇数张牌结算后，失去本回合你已使用牌的花色数点体力。你回复体力溢出时，摸溢出值张牌；因失去体力进入濒死状态时，摸场上已受伤角色数张牌。"
					: "阳：每轮你使用第奇数张牌结算后，回复本回合你已使用牌的花色数点体力。你回复体力溢出时，摸溢出值张牌；因失去体力进入濒死状态时，摸场上已受伤角色数张牌。";
			},
		},
		trigger: { player: "useCardAfter" },
		forced: true,
		filter(event, player) {
			return player.getRoundHistory("useCard").length % 2 === 1;
		},
		async content(event, trigger, player) {
			const suits = player.getHistory("useCard").reduce((list, evt) => {
				const suit = get.suit(evt.card);
				if (lib.suit.includes(suit) && !list.includes(suit)) list.push(suit);
				return list;
			}, []);
			const num = suits.length;
			if (num <= 0) return;
			if (player.storage.qunyou_xianzhan) {
				await player.loseHp(num);
			} else {
				const beforeHp = player.hp;
				await player.recover(num);
				const overflow = num - (player.hp - beforeHp);
				if (overflow > 0) {
					await player.draw(overflow);
				}
			}
			player.changeZhuanhuanji("qunyou_xianzhan");
		},
		group: "qunyou_xianzhan_dying",
		subSkill: {
			dying: {
				trigger: { player: "dying" },
				forced: true,
				popup: false,
				filter(event, player) {
					const loseHp = event.getParent("loseHp", true);
					if (!loseHp) return false;
					const trigger = loseHp.getParent("trigger");
					return trigger && trigger.skill === "qunyou_xianzhan";
				},
				async content(event, trigger, player) {
					const injured = game.players.filter(p => p.isDamaged()).length;
					if (injured > 0) await player.draw(injured);
				},
			},
		},
		ai: {
			threaten: 1.2,
		},
	},
	// === 相推 ===
	// 两方恒为「摸牌者 ↔ 相推拥有者」：拥有者自己摸牌后自选一名其他角色收牌；其他角色摸牌后，由该角色决定是否交牌给拥有者。
	// 「上次如此做的角色」全桌共用一条记录，挂在拥有者身上（拥有者不在场则技能也随之消失，记录一并作废）。
	qunyou_xiangtui: {
		audio: 2,
		// direct：content 里的选牌窗口即唯一的"是否发动"入口（不可强制时带取消，必须分配时不带）
		direct: true,
		trigger: { global: "gainAfter" },
		filter(event, player) {
			// 只认摸牌：gain 事件的父事件名为 draw 才算"摸牌后"
			if (event.getParent().name != "draw") {
				return false;
			}
			const actor = event.player;
			if (!actor?.isIn() || actor.countCards("h") <= 0) {
				return false;
			}
			return actor !== player || game.filterPlayer((current) => current !== player).length > 0;
		},
		async content(event, trigger, player) {
			// 技能事件（event）的 player 是技能拥有者，摸牌者要从宿主 gain 事件取
			const actor = trigger.player;
			const last = player.getStorage("qunyou_xiangtui", null);
			// 「若上次如此做的角色此时手牌数全场最大，则必须分配」（isMaxHandcard 默认允许并列）
			const forced = !!last && last.isIn() && last.isMaxHandcard();
			if (actor === player) {
				const result = await actor
					.chooseCardTarget({
						prompt: forced ? "相推：必须将至少一张手牌交给一名其他角色" : "相推：是否将至少一张手牌交给一名其他角色",
						position: "h",
						selectCard: [1, Infinity],
						selectTarget: 1,
						forced,
						filterCard: () => true,
						filterTarget: (_card, _p, target) => target !== actor && target.isIn(),
						ai1: (card) => -get.value(card),
						ai2: (target) => get.attitude(actor, target),
					})
					.forResult();
				if (!result?.bool) {
					return;
				}
				const target = result.targets?.[0];
				if (!target || !result.cards?.length) {
					return;
				}
				await actor.give(result.cards, target);
				player.setStorage("qunyou_xiangtui", actor);
				player.markSkillCharacter("qunyou_xiangtui", actor, "相推", "上次〖相推〗交牌的角色<br>其手牌数全场最大时，下一次〖相推〗必须分配");
			} else {
				const result = await actor
					.chooseToGive({
						prompt: forced
							? `相推：必须交至少一张手牌给${get.translation(player)}`
							: `相推：是否交至少一张手牌给${get.translation(player)}`,
						target: player,
						position: "h",
						selectCard: [1, Infinity],
						forced,
						ai: (card) => -get.value(card),
					})
					.forResult();
				if (result?.bool && result.cards?.length) {
					// chooseToGive 的 content 已把牌移交给 target，这里只补记录
					player.setStorage("qunyou_xiangtui", actor);
					player.markSkillCharacter("qunyou_xiangtui", actor, "相推", "上次〖相推〗交牌的角色<br>其手牌数全场最大时，下一次〖相推〗必须分配");
				}
			}
		},
		onremove(player) {
			player.unmarkSkill("qunyou_xiangtui");
			delete player.storage.qunyou_xiangtui;
		},
	},
	// === 挟民 ===
	// 连招技（【杀】）：进度推进/条件扩展参照原生连招技聚澜 xiaobai_julan（useCard1 + condition/progress storage + mark 子技能）。
	// 完成连招后的「你可以…」在 content 内 chooseBool 询问（forced 技能不弹"是否发动"，content 内询问即唯一入口，取消即不发动）。
	// 「获得目标角色一张牌」= he 区（知识库：获得XX一张牌 → position "he" + hasGainableCards 预检）。
	qunyou_xiemin: {
		audio: 2,
		comboSkill: true,
		locked: false,
		init(player, skill) {
			if (!player.storage.qunyou_xiemin_condition) {
				player.storage.qunyou_xiemin_condition = ["sha"];
			}
			player.addSkill(`${skill}_mark`);
		},
		onremove(player, skill) {
			player.removeSkill(`${skill}_mark`);
			delete player.storage.qunyou_xiemin_condition;
			delete player.storage.qunyou_xiemin_progress;
		},
		trigger: { player: "useCard1" },
		forced: true,
		popup: false,
		silent: true,
		filter(event, player) {
			const cond = player.storage.qunyou_xiemin_condition;
			if (!cond?.length) return false;
			return (player.storage.qunyou_xiemin_progress || 0) < cond.length;
		},
		async content(event, trigger, player) {
			const cond = player.storage.qunyou_xiemin_condition || ["sha"];
			const progress = player.storage.qunyou_xiemin_progress || 0;
			if (get.name(trigger.card) !== cond[progress]) {
				// 与当前条件不符：清空进度（聚澜同款）
				if (progress > 0) {
					player.storage.qunyou_xiemin_progress = 0;
					player.markSkill("qunyou_xiemin_mark");
				}
				return;
			}
			const next = progress + 1;
			player.storage.qunyou_xiemin_progress = next;
			if (next < cond.length) {
				player.markSkill("qunyou_xiemin_mark");
				return;
			}
			// 连招完成：先清空进度，再询问是否将【杀】加入连招条件（并获得那张【杀】第一个目标的一张牌）
			player.storage.qunyou_xiemin_progress = 0;
			player.markSkill("qunyou_xiemin_mark");
			const target = trigger.targets?.[0];
			const canGain = !!target && target.isIn() && target.hasGainableCards(player, "he");
			const result = await player
				.chooseBool(
					get.prompt("qunyou_xiemin"),
					canGain
						? `将【杀】加入连招条件，并获得${get.translation(target)}的一张牌`
						: "将【杀】加入连招条件"
				)
				.forResult();
			if (!result?.bool) return;
			cond.push("sha");
			player.storage.qunyou_xiemin_condition = cond;
			player.markSkill("qunyou_xiemin_mark");
			if (canGain) {
				player.logSkill("qunyou_xiemin", target);
				await player.gainPlayerCard({ target, position: "he", forced: true });
			}
		},
		subSkill: {
			// 连招进度标记：挟 + 右下角「进度/条件数」（聚澜 mark 同款：init 挂载、markSkill 刷新）
			mark: {
				name: "挟民",
				charlotte: true,
				marktext: "挟",
				intro: {
					name: "挟民",
					content(storage, player) {
						const cond = player.storage.qunyou_xiemin_condition || ["sha"];
						const progress = player.storage.qunyou_xiemin_progress || 0;
						return `连招进度：${progress}/${cond.length}`;
					},
					markcount(storage, player) {
						const cond = player.storage.qunyou_xiemin_condition || ["sha"];
						const progress = player.storage.qunyou_xiemin_progress || 0;
						return `${progress}/${cond.length}`;
					},
				},
				init(player, skill) {
					player.markSkill(skill);
				},
				onremove(player, skill) {
					player.unmarkSkill(skill);
				},
			},
		},
	},
// === 兴世 ===
	qunyou_xingshi: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		zhuSkill: true,
		trigger: { global: "damageSource" },
		direct: true,
		filter(event, player) {
			const source = event.source;
			if (player.hasSkill("qunyou_xingshi_used") || !source?.isIn() || source === player || source.group !== "shu") {
				return false;
			}
			if (!event.card || !["sha", "juedou"].includes(get.name(event.card, source))) {
				return false;
			}
			return player.countCards("hes") && game.hasPlayer((target) => target.group === "shu");
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("qunyou_xingshi", trigger.source), "将一张牌当做仅指定蜀势力角色为目标的【桃园结义】使用")
				.set("ai", () => {
				const shuDamaged = game.filterPlayer((t) => t.group === "shu" && t.isDamaged());
				if (!shuDamaged.length) return false;
				const ally = shuDamaged.filter((t) => get.attitude(player, t) > 0).length;
				const foe = shuDamaged.filter((t) => get.attitude(player, t) < 0).length;
				return ally > foe;
			})
				.forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_xingshi", trigger.source);
			const backupName = "qunyou_xingshi_backup";
			const next = player.chooseToUse();
			next.set("openskilldialog", "兴世：将一张牌当做仅指定蜀势力角色为目标的【桃园结义】使用");
			next.set("norestore", true);
			next.set("_backupevent", backupName);
			next.set("custom", {
				add: {},
				replace: {
					window() {},
				},
			});
			next.backup(backupName);
			const useResult = await next.forResult();
			if (useResult?.bool) {
				player.addTempSkill("qunyou_xingshi_used", { global: "phaseAfter" });
			}
		},
		subSkill: {
			backup: {
				viewAs: { name: "taoyuan", isCard: true },
				filterCard(card) {
					return get.itemtype(card) === "card";
				},
				position: "hes",
				selectCard: 1,
				filterTarget(card, player, target) {
					return target.group === "shu";
				},
				selectTarget: -1,
				popname: true,
				log: false,
				check(card) {
					return 8 - get.value(card);
				},
				sub: true,
			},
			used: {
				charlotte: true,
				onremove: true,
				sub: true,
			},
		},
	},
// === 凶搏 ===
	qunyou_xiongbo: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter(event, player) {
			return player.countCards("h") && qunyou_xiongbo_debaters(player).length > 0;
		},
		direct: true,
		async content(event, trigger, player) {
			const debaters = lib.qunyou_xiongbo_debaters(player);
			if (!debaters.length) {
				return;
			}
			const boolResult = await player
				.chooseBool(get.prompt2("qunyou_xiongbo"))
				.set("ai", () => lib.qunyou_xiongbo_debaters(get.player()).length > 1)
				.forResult();
			if (!boolResult?.bool) {
				return;
			}
			const debate = await player
				.chooseToDebate(debaters)
				.set("prompt", get.prompt("qunyou_xiongbo"))
				.set("prompt2", "令除一号位外的所有其他角色议事，然后与其他多数派共同拼点")
				.set("ai", (card) => get.color(card) === "black" ? 1 : 0)
				.forResult();
			const majority = lib.qunyou_xiongbo_majorityTargets(debate, player);
			if (!majority.length) {
				return;
			}
			player.logSkill("qunyou_xiongbo", majority);
			const next = player.chooseToCompare(majority, (card) => get.number(card)).setContent("chooseToCompareMeanwhile");
			const result = await next.forResult();
			if (!result) {
				return;
			}
			const nums = [next.num1].concat(result.num2 || []);
			const players = [player].concat(next.targets || []);
			let max = 0;
			let winner = null;
			for (let i = 0; i < nums.length; i++) {
				const num = nums[i];
				if (num > max) {
					max = num;
					winner = players[i];
				} else if (num === max) {
					winner = null;
				}
			}
			const compareCards = lib.qunyou_xiongbo_compareCards(result);
			const extraCards = lib.qunyou_jingfa_getEventStorage(next, player)?.cards || [];
			if (winner === player) {
				const gainCards = compareCards.slice();
				for (const card of extraCards) {
					if (card && ["o", "d"].includes(get.position(card, true)) && !gainCards.includes(card)) {
						gainCards.push(card);
					}
				}
				if (gainCards.length) {
					await player.gain(gainCards, "gain2");
				}
				return;
			}
			const cards = lib.qunyou_xiongbo_selfCards(next, player);
			while (true) {
				const cardsx = cards.filter((card) => ["o", "d"].includes(get.position(card, true)) && player.hasUseTarget(card));
				if (!cardsx.length) {
					break;
				}
				const useResult = await player
					.chooseButton(["凶搏：是否依次使用你的拼点相关牌？", cardsx], false)
					.set("filterButton", (button) => _status.event.player.hasUseTarget(button.link))
					.set("ai", (button) => _status.event.player.getUseValue(button.link) + 0.1)
					.forResult();
				if (!useResult?.bool || !useResult.links?.length) {
					break;
				}
				const card = useResult.links[0];
				cards.remove(card);
				player.$gain2(card, false);
				await game.delayx();
				await player.chooseUseTarget(true, card, false);
			}
		},
	},
// === 雄姿 ===
qunyou_xiongzi: {
	audio: 2,
	trigger: { player: "phaseBegin" },
	forced: true,
	mark: true,
	marktext: "雄",
	intro: {
		content: function(storage, player) {
			var ids = player.storage.qunyou_xiongzi_discardIds || [];
			var suits = { spade: 0, heart: 0, club: 0, diamond: 0 };
			for (var i = 0; i < ui.discardPile.childNodes.length; i++) {
				var card = ui.discardPile.childNodes[i];
				if (get.itemtype(card) != "card") continue;
				if (ids.includes(card.cardid)) continue;
				var s = get.suit(card);
				if (suits[s] !== undefined) suits[s]++;
			}
			return "♠" + suits.spade + " ♥" + suits.heart + " ♣" + suits.club + " ♦" + suits.diamond;
		},
	},
	async content(event, trigger, player) {
		player.storage.qunyou_xiongzi_discardIds = [];
		for (var i = 0; i < ui.discardPile.childNodes.length; i++) {
			var card = ui.discardPile.childNodes[i];
			if (get.itemtype(card) == "card")
				player.storage.qunyou_xiongzi_discardIds.push(card.cardid);
		}
		player.markSkill("qunyou_xiongzi");
	},
	group: ["qunyou_xiongzi_replace", "qunyou_xiongzi_effect", "qunyou_xiongzi_update", "qunyou_xiongzi_hide"],
	subSkill: {
		replace: {
			trigger: { player: "phaseChange" },
			forced: true,
			popup: false,
			filter(event, player) {
				var phase = event.phaseList[event.num];
				if (!phase || phase.includes("|")) return false;
				return ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard"].some(p => phase.startsWith(p));
			},
			async content(event, trigger, player) {
				trigger.phaseList[trigger.num] = "phaseUse|qunyou_xiongzi";
			},
		},
		effect: {
			trigger: { player: "phaseUseAfter" },
			forced: true,
			filter(event, player) {
				return event._extraPhaseReason === "qunyou_xiongzi";
			},
			async content(event, trigger, player) {
				var targetResult = await player.chooseTarget("雄姿：选择一名角色", true, () => true)
					.set("ai", target => -get.attitude(player, target)).forResult();
				if (!targetResult.bool) return;
				var target = targetResult.targets[0];
				event._xiongzi_target = target;
				var suitResult = await player.chooseControl("spade", "heart", "club", "diamond")
					.set("prompt", "雄姿：选择一种花色")
					.set("ai", function() {
						var evt = _status.event;
						var p = evt.player;
						var t = evt.getParent()._xiongzi_target;
						if (!t) return "spade";
						var controls = evt.controls;
						var bestSuit = controls[0];
						var bestScore = -Infinity;
						for (var i = 0; i < controls.length; i++) {
							var count = t.getCards("hse").filter(c => get.suit(c) == controls[i]).length;
							var score = get.attitude(p, t) > 0 ? count : -count;
							if (score > bestScore) { bestScore = score; bestSuit = controls[i]; }
						}
						return bestSuit;
					})
					.forResult();
				var suit = suitResult.control;
				var discardCount = 0;
				for (var i = 0; i < ui.discardPile.childNodes.length; i++) {
					var card = ui.discardPile.childNodes[i];
					if (get.itemtype(card) == "card" && get.suit(card) == suit
						&& !player.storage.qunyou_xiongzi_discardIds.includes(card.cardid))
						discardCount++;
				}
				var X = discardCount + 1;
				var suitCards = target.getCards("hse").filter(c => get.suit(c) == suit);
				if (suitCards.length >= X) {
					game.broadcastAll(function(num, s) {
						lib.skill.qunyou_xiongzi_backup.selectCard = num;
						lib.skill.qunyou_xiongzi_backup.filterCard = function(card) {
							return get.suit(card) == s;
						};
					}, X, suit);
					var next = target.chooseToUse();
					next.set("openskilldialog", "雄姿：将" + get.cnNumber(X) + "张" + get.translation(suit) + "牌当【无中生有】使用");
					next.set("norestore", true);
					next.set("addCount", false);
					next.set("_backupevent", "qunyou_xiongzi_backup");
					next.set("custom", { add: {}, replace: { window() {} } });
					next.backup("qunyou_xiongzi_backup");
					await next;
				} else {
					await target.damage(1, "fire");
				}
			},
		},
		update: {
			trigger: { global: "cardsDiscardAfter" },
			forced: true,
			popup: false,
			filter(event, player) {
				return player === _status.currentPhase;
			},
			async content(event, trigger, player) {
				player.markSkill("qunyou_xiongzi");
			},
		},
		hide: {
			trigger: { player: "phaseAfter" },
			forced: true,
			popup: false,
			async content(event, trigger, player) {
				player.unmarkSkill("qunyou_xiongzi");
			},
		},
		backup: {
			filterCard(card) { return get.itemtype(card) == "card"; },
			position: "hse",
			viewAs: { name: "wuzhong", isCard: true },
			selectCard: 1,
			popname: true,
			log: false,
			check(card) { return 8 - get.value(card); },
			sub: true,
		},
	},
	ai: {
		order: 1,
		result: { player: 1 },
	},
},
	// === 鬩墙 ===
	qunyou_xiqiang: {
		audio: 2,
		locked: true,
		forced: true,
		init(player) {
			// 机关子技能经 additionalSkills 挂载（不进 player.skills，避免污染“最下方的技能”判定）
			player.addAdditionalSkill("qunyou_xiqiang_machinery", "qunyou_xiqiang_sync", true);
			if (!Array.isArray(player.storage.qunyou_xiqiang_lost)) {
				player.storage.qunyou_xiqiang_lost = [];
			}
		},
		trigger: { player: "damageAfter", source: "damageAfter" },
		filter(event, player) {
			// 仅统计武将牌上可见的技能（有 _info 翻译者）；隐形机关技能不算
			return player.skills.some(skill => lib.translate[skill + "_info"]);
		},
		async content(event, trigger, player) {
			// 失去武将牌上最下方的（可见）技能直到本轮结束
			let last = null;
			for (let i = player.skills.length - 1; i >= 0; i--) {
				if (lib.translate[player.skills[i] + "_info"]) {
					last = player.skills[i];
					break;
				}
			}
			if (!last) return;
			const lost = player.getStorage("qunyou_xiqiang_lost");
			lost.push({ name: last, index: player.skills.indexOf(last) });
			player.removeSkill(last);
			// restore 动态独立挂载（被失去的可能是鬩墙自身，group 链会断，须独立存活到本轮结束）
			player.addAdditionalSkill("qunyou_xiqiang_machinery", "qunyou_xiqiang_restore", true);
			game.log(player, "失去了", "#g【" + get.translation(last) + "】", "直到本轮结束");
			lib.skill.qunyou_xiqiang.syncDisable(player);
		},
		syncDisable(player) {
			// 维护“此技能上方的技能失效”：当前上方技能禁用，原上方技能恢复
			// ⚠️ enableSkill 的参数是“禁用者键”（disableSkill(key, skill) 把 key 记进 disabledSkills[skill]），
			//    传被禁用的技能名会什么也移除不掉（参照 awakenSkill：disableSkill(skill+"_awake", skill) ↔ enableSkill(skill+"_awake")）
			const idx = player.skills.indexOf("qunyou_xiqiang");
			const above = idx > 0 ? player.skills[idx - 1] : null;
			const current = player.storage.qunyou_xiqiang_disabled;
			if (above != current) {
				if (current) {
					player.enableSkill("qunyou_xiqiang");
				}
				if (above) {
					player.disableSkill("qunyou_xiqiang", above);
				}
				player.storage.qunyou_xiqiang_disabled = above || null;
			}
		},
		subSkill: {
			sync: {
				// 捕捉技能列表的顺序/成员变化（沽名在准备阶段移动技能、技能被移除、
				// 痛悼等濒死结算内的技能恢复（removeSkill+addSkill 重建列表）等）
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["phaseZhunbeiEnd", "phaseAfter", "roundStart", "dyingAfter"] },
				async content(event, trigger, player) {
					lib.skill.qunyou_xiqiang.syncDisable(player);
				},
			},
			restore: {
				// 本轮结束：取回本回合因鬩墙失去的技能（按失去时的位置插回）
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "roundEnd" },
				filter(event, player) {
					return player.getStorage("qunyou_xiqiang_lost").length > 0;
				},
				async content(event, trigger, player) {
					const lost = player.getStorage("qunyou_xiqiang_lost").slice(0).sort((a, b) => a.index - b.index);
					for (const entry of lost) {
						if (player.skills.includes(entry.name)) continue;
						player.addSkill(entry.name);
						const cur = player.skills.indexOf(entry.name);
						if (cur >= 0) {
							player.skills.splice(cur, 1);
							player.skills.splice(Math.min(entry.index, player.skills.length), 0, entry.name);
						}
					}
					player.setStorage("qunyou_xiqiang_lost", []);
					player.removeSkill("qunyou_xiqiang_restore");
					_status.event.clearStepCache();
					lib.skill.qunyou_xiqiang.syncDisable(player);
				},
			},
		},
	},
// === 踅贞 ===
	qunyou_xuezhen: {
		audio: 2,
		locked: true,
		forced: true,
		popup: false,
		trigger: { player: "changeHpAfter" },
		mark: true,
		marktext: "贞",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_xuezhen_count)) {
				player.storage.qunyou_xuezhen_count = 0;
			}
		},
		intro: {
			name: "踅贞",
			markcount(storage, player) {
				return player.storage.qunyou_xuezhen_count || 0;
			},
			content(storage, player) {
				const count = player.storage.qunyou_xuezhen_count || 0;
				return `本局已发生${count}次体力变化；第${get.cnNumber(count + 1)}次${(count + 1) % 2 ? "触发" : "不触发"}`;
			},
		},
		filter(event, player) {
			return Boolean(event.changedHp);
		},
		async content(event, trigger, player) {
			// 本局体力变化计数（含本技能自身造成的调整；变化量为 0 时 filter 已挡掉，不计入）
			const count = (player.storage.qunyou_xuezhen_count || 0) + 1;
			player.storage.qunyou_xuezhen_count = count;
			player.markSkill("qunyou_xuezhen");
			// 本局第偶数次变化：仅计数
			if (count % 2 === 0) return;
			const num = Math.abs(trigger.changedHp);
			// 本次变化方向：上升即回复
			const up = trigger.changedHp > 0;
			const result = await player
				.chooseControl("同向", "反向")
				.set("prompt", `踅贞：你本局第${get.cnNumber(count)}次体力变化（${up ? "回复" : "失去"}${num}点），须同向或反向调整等量体力`)
				.set("ai", () => {
					// 回复方向：同向=再回复+上限+1，恒优
					if (up) return 0;
					// 失去体力方向：同向=再失去 num+上限+1；反向=回复 num+上限-1
					// 同向可能濒死时反向保命；上限只有 1 时反向掉上限更危险
					if (player.maxHp <= 1) return 0;
					return player.hp - num <= 1 ? 1 : 0;
				})
				.forResult();
			if (!result?.control) return;
			player.logSkill("qunyou_xuezhen");
			const same = result.control === "同向";
			// 同向 = 与本次变化同方向；反向 = 相反方向
			const isRecover = same ? up : !up;
			if (isRecover) {
				await player.recover(num);
			} else {
				await player.loseHp(num);
			}
			// 同向 → 体力上限+1；反向 → 体力上限-1
			if (same) {
				await player.gainMaxHp();
			} else {
				await player.loseMaxHp();
			}
			if (!player.isIn()) return;
			// 张数下限：同向 = 已损失体力；反向 = 体力上限（至少 1 张）
			const need = Math.max(1, same ? player.getDamagedHp() : player.maxHp);
			if (player.countCards("he") < need) return;
			const list = get.inpile("trick").filter((name) => player.hasUseTarget({ name, isCard: true }));
			if (!list.length) return;
			const chosen = await player
				.chooseButton([`踅贞：将至少${need}张牌当一张普通锦囊牌使用`, [list.map((name) => ["trick", "", name]), "vcard"]], true)
				.set("filterButton", (button) => player.hasUseTarget({ name: button.link[2], isCard: true }))
				.set("ai", (button) => player.getUseValue({ name: button.link[2], isCard: true }))
				.forResult();
			const name = chosen?.links?.[0]?.[2];
			if (!name) return;
			const cardResult = await player.chooseCard("he", [need, Infinity], true, `踅贞：选择至少${need}张牌当【${get.translation(name)}】使用`).forResult();
			const cards = cardResult?.cards || [];
			if (cards.length < need) return;
			await player.chooseUseTarget({
				card: get.autoViewAs({ name, isCard: true }, cards),
				cards,
				forced: true,
			});
		},
	},
// === 续天 ===
	qunyou_xutian: {
		audio: 2,
		locked: true,
		forced: true,
		popup: false,
		silent: true,
		trigger: { global: "cardsDiscardAfter" },
		filter(event, player) {
			return event.cards?.length > 0;
		},
		async content(event, trigger, player) {
			const card = trigger.cards[trigger.cards.length - 1];
			const last = player.storage.qunyou_xutian_last;
			const same = !!last && (get.suit(card) == get.suit(last) || get.type2(card) == get.type2(last));
			player.storage.qunyou_xutian_last = card;
			if (!same) return;
			player.storage.qunyou_xutian_count = (player.storage.qunyou_xutian_count || 0) + 1;
			const x = player.storage.qunyou_xutian_count % 3;
			if (x === 0) return;
			const skills = player.getStockSkills(true, true);
			const skill = skills[x - 1];
			if (skill) {
				player.refreshSkill(skill);
			}
		},
		onremove(player) {
			delete player.storage.qunyou_xutian_last;
			delete player.storage.qunyou_xutian_count;
		},
	},
// === 延跸 ===
// 主公技：每轮开始把自身一个技能（连 group/子技能一起）交给另一名同势力角色，受方决定何时交还。
// 受方撑不到本轮结束（死亡/离场）则其技能不再触发交还，借出的技能随之作废。
	qunyou_yanbi: {
		audio: 2,
		zhuSkill: true,
		// direct：content 里的目标窗口即唯一的"是否发动"入口（带取消）
		direct: true,
		trigger: { global: "roundStart" },
		filter(event, player) {
			return (
				lib.qunyouYanbiCandidates(player).length > 0 &&
				game.hasPlayer((current) => current !== player && current.group === player.group)
			);
		},
		async content(event, trigger, player) {
			const t1 = await player
				.chooseTarget(
					get.prompt("qunyou_yanbi"),
					`将你的一个技能交给一名其他${get.translation(player.group)}势力角色`,
					(_card, _p, target) => target !== player && target.group === player.group
				)
				.set("ai", (target) => get.attitude(player, target))
				.forResult();
			const target = t1?.targets?.[0];
			if (!target?.isIn()) {
				return;
			}
			// 受方已有的技能 addSkill 会静默失效，不能进候选
			const skills = lib.qunyouYanbiCandidates(player).filter((id) => !target.hasSkill(id));
			if (!skills.length) {
				return;
			}
			const picked = await player
				.chooseControl()
				.set("choiceList", skills.map((id) => get.translation(id)))
				.set("prompt", `延跸：交给${get.translation(target)}一个技能`)
				.set("ai", () => 0)
				.forResult();
			const main = skills[picked?.index];
			if (!main) {
				return;
			}
			// addSkill 不会自动展开 group，主技能连同 group/subSkill 一起搬
			const list = game.expandSkills([main], true);
			await player.removeSkills(list);
			await target.addSkills(list);
			game.log(player, "将", `#y【${get.translation(main)}】`, "交给了", target);
			const back = await target
				.chooseControl()
				.set("choiceList", ["立即交还", "本轮结束时交还"])
				.set("prompt", `延跸：【${get.translation(main)}】何时交还？`)
				.set("ai", () => 1)
				.forResult();
			if (!back?.index) {
				await target.removeSkills(list);
				await player.addSkills(list);
				return;
			}
			target.setStorage("qunyou_yanbi_back", { from: player, skills: list });
			target.addSkill("qunyou_yanbi_back");
			player.setStorage("qunyou_yanbi_out", { target, skills: list });
			player.addSkill("qunyou_yanbi_mark");
		},
		onremove(player) {
			player.removeSkill("qunyou_yanbi_mark");
		},
		subSkill: {
			// 拥有者侧标记：技能借出期间显示在拥有者武将牌上；本轮结束时无论是否成功交还都清掉
			mark: {
				name: "延跸",
				charlotte: true,
				mark: true,
				marktext: "跸",
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: "roundEnd" },
				content(event, trigger, player) {
					player.removeSkill("qunyou_yanbi_mark");
				},
				intro: {
					name: "延跸",
					content(storage, player) {
						const out = player.storage.qunyou_yanbi_out;
						if (!out?.skills?.length) {
							return "未交出技能";
						}
						const names = out.skills.map((id) => `【${get.translation(id)}】`).join(" ");
						const who = out.target?.isIn() ? get.translation(out.target) : "已离场角色";
						return `已把${names}交给${who}，本轮结束时交还。`;
					},
				},
				onremove(player) {
					delete player.storage.qunyou_yanbi_out;
				},
			},
			// 受方侧监听：本轮结束时把借来的技能交还（受方阵亡时该技能不再触发，技能留在其身上=作废）
			back: {
				name: "延跸",
				charlotte: true,
				mark: true,
				marktext: "跸",
				audio: "qunyou_yanbi",
				forced: true,
				silent: true,
				popup: false,
				intro: {
					name: "延跸",
					content(storage, player) {
						const data = player.storage.qunyou_yanbi_back;
						if (!data?.skills?.length) {
							return "本轮结束时将借来的技能交还。";
						}
						return `本轮结束时将${data.skills.map((id) => `【${get.translation(id)}】`).join(" ")}交还。`;
					},
				},
				trigger: { global: "roundEnd" },
				filter(event, player) {
					return (player.storage.qunyou_yanbi_back?.skills || []).length > 0;
				},
				async content(event, trigger, player) {
					const data = player.storage.qunyou_yanbi_back;
					delete player.storage.qunyou_yanbi_back;
					const list = data?.skills || [];
					if (list.length) {
						await player.removeSkills(list);
						if (data.from?.isIn()) {
							await data.from.addSkills(list);
							game.log(player, "将", `#y【${get.translation(list[0])}】`, "交还给了", data.from);
						}
					}
					if (data.from?.hasSkill("qunyou_yanbi_mark")) {
						data.from.removeSkill("qunyou_yanbi_mark");
					}
					player.removeSkill("qunyou_yanbi_back");
				},
				onremove(player) {
					delete player.storage.qunyou_yanbi_back;
				},
			},
		},
	},
// === 養隙 ===
	qunyou_yangxi: {
		audio: 2,
		trigger: { global: "phaseBeginStart" },
		filter(event, player) {
			const target = event.player;
			return (
				target != player &&
				target.isIn() &&
				target.countCards("h") > 0 &&
				target.inRange(player) &&
				target.countCards("h") > player.countCards("h")
			);
		},
		// 拿牌对象由敌我决定:敌人必拿(白赚一张),队友不拿(拿到伤害牌会被反打且无法响应)
		check(event, player) {
			return get.attitude(player, event.player) < 0;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const result = await player
				.gainPlayerCard({
					target,
					position: "h",
					prompt: "養隙：你可以获得" + get.translation(target) + "的一张手牌",
				})
				.forResult();
			const card = result?.cards?.[0];
			if (!card) return;
			if (get.is.damageCard(card)) {
				// 若为伤害牌：其对你使用之（无视距离与合法性），且你无法响应（directHit）
				const next = target.useCard(card, player, false);
				next.directHit = [player];
				await next;
			}
		},
	},
	// === 曜兵 ===
	qunyou_yaobing: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { source: "damageAfter" },
		async content(event, trigger, player) {
			await player.draw(Math.max(0, player.hp));
		},
	},
// === 野望 ===
	// —— 野望（锁定技）——
	qunyou_yewang: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { global: "gameStart" },
		async content(event, trigger, player) {
			player.addMark("qunyou_xianqu_mark", 1);
			player.addMark("qunyou_zhulianbihe_mark", 1);
			player.addMark("qunyou_yinyang_mark", 1);
			player.addMark("qunyou_yexinjia_mark", 1);
			// 标记效果规则技 + 记录子技能：独立挂载（不进 group，见文件头说明）
			player.addSkill(["qunyou_guozhan_marks", "qunyou_zhulianbihe_tao", "qunyou_yinyang_mark_add", "qunyou_yewang_log", "qunyou_yewang_die"]);
		},
		group: ["qunyou_yewang_change"],
		subSkill: {
			log: {
				name: "野望",
				charlotte: true,
				trigger: { player: ["removeMark", "gainAfter"] },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					if (event.name == "removeMark") {
						const ok = ["qunyou_xianqu_mark", "qunyou_zhulianbihe_mark", "qunyou_yinyang_mark", "qunyou_yexinjia_mark"].includes(event.markName);
						return ok;
					}
					return event.name == "gain";
				},
				content(event, trigger, player) {
					const log = (player.storage.qunyou_yewang_marklog ??= []);
					// 阶段级标识：沿事件父链找最近的 phase 系宿主（phaseDraw/phaseUse/phaseJieshu…）。
					// ⚠️ game.phaseNumber 是回合号——同一回合内摸牌阶段与出牌阶段相同，不能当阶段用
					let cur = _status.event, stage = "";
					for (let i = 0; i < 12 && cur; i++) {
						if (cur.name && cur.name.indexOf("phase") == 0) {
							stage = cur.name;
							break;
						}
						cur = cur.parent;
					}
				if (trigger.name == "removeMark") {
					// 野心家标记充当其他标记使用时，按「充当的标记」记录（珠庭/魚淵/驅炎的觉醒条件
					// 分别只认 zhulianbihe/yinyang/xianqu——直接记 yexinjia 本名会让替身使用永不满足）。
					// lastrole 由各消耗点在 removeMark 前登记，此处消费并清空。
					let mark = trigger.markName;
					if (mark == "qunyou_yexinjia_mark" && player.storage.qunyou_yewang_lastrole) {
						mark = player.storage.qunyou_yewang_lastrole;
					}
					player.storage.qunyou_yewang_lastrole = null;
					log.push({ kind: "mark", mark, round: game.roundNumber, phase: game.phaseNumber, stage });
				} else {
						log.push({ kind: trigger.animate == "draw" ? "draw" : "gain", round: game.roundNumber, phase: game.phaseNumber, stage });
					}
				},
			},
			die: {
				name: "野望",
				charlotte: true,
				trigger: { global: "dieAfter" },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					player.storage.qunyou_yewang_dieround = game.roundNumber;
				},
			},
			change: {
				name: "野望",
				charlotte: true,
				trigger: { player: "removeMark" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					if (event.markName != "qunyou_yexinjia_mark" || player.identity == "ye") {
						return false;
					}
					// removeMark 触发时 storage 已扣减完毕，此处四种标记应全部归零
					return (
						!player.countMark("qunyou_xianqu_mark") &&
						!player.countMark("qunyou_zhulianbihe_mark") &&
						!player.countMark("qunyou_yinyang_mark") &&
						!player.countMark("qunyou_yexinjia_mark")
					);
				},
				async content(event, trigger, player) {
					// 亮出原身份
					if (!player.identityShown) {
						player.setIdentity();
						player.identityShown = true;
						player.node.identity.classList.remove("guessing");
						game.log(player, "的身份是", `#g${get.translation(`${player.identity}2`) || get.translation(player.identity)}`);
					}
					// 变更为野心家（qunyouYeGain 内部会挂〖跋扈〗〖飞扬〗并打日志）
					lib.qunyouYeGain(player);
					// 变身后的野心家身份保持公开
					player.identityShown = true;
					player.setIdentity();
					player.node.identity.classList.remove("guessing");
				},
			},
		},
	},
	qunyou_yexinjia_mark: {
		intro: {
			content: "◇你可以弃置此标记，并发动【先驱】标记或【珠联璧合】标记或【阴阳鱼】标记的效果。",
		},
	},
// === 异存 ===
	qunyou_yicun: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			// 须有手牌，且全部不可使用（用户确认：空手牌不算）；includecard=true → 次数耗尽的杀也算“不可使用”
			if (!player.countCards("h")) return false;
			if (player.countCards("h", (card) => player.hasUseTarget(card, true, true))) return false;
			return game.hasPlayer((current) => current != player && !current.hasSkill("qunyou_yicun_picked"));
		},
		filterTarget(card, player, target) {
			// 本回合未以此法选择过的其他角色（picked 标记随回合结束自动过期）
			return lib.filter.notMe(card, player, target) && !target.hasSkill("qunyou_yicun_picked");
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target?.isIn()) return;
			// 标记“本回合已以此法选择过”（选定即消耗，随回合结束过期）
			target.addTempSkill("qunyou_yicun_picked", { global: "phaseAfter" });
			await player.showHandcards("异存：展示手牌");
			await target.showHandcards("异存：展示手牌");
			const mySuits = player.getCards("h").map((card) => get.suit(card, player));
			const tsSuits = target.getCards("h").map((card) => get.suit(card, target));
			// 双向对称（用户确认）：对方独有的花色→我打对方；我独有的花色→对方打我
			const suitsOnlyTarget = [...new Set(tsSuits)].filter((s) => !mySuits.includes(s));
			const suitsOnlyMe = [...new Set(mySuits)].filter((s) => !tsSuits.includes(s));
			const hpBefore = player.hp;
			let dealt = 0;
			for (const s of suitsOnlyTarget) {
				if (!target.isIn() || !player.isIn()) break;
				await target.damage(player, 1);
				dealt++;
			}
			for (const s of suitsOnlyMe) {
				if (!player.isIn() || !target.isIn()) break;
				await player.damage(target, 1);
			}
			// 摸牌：造成过伤害→摸伤害数；未造成伤害→改为摸两张
			if (player.isIn()) {
				await player.draw(dealt > 0 ? dealt : 2);
			}
			// 若你未受到伤害（hp 无变化，含伤害被防止的情形），本回合可再次发动
			if (player.isIn() && player.hp === hpBefore) {
				delete player.getStat("skill").qunyou_yicun;
				game.log(player, "未受到伤害，#g【异存】", "视为未发动过");
			}
		},
		subSkill: {
			picked: {
				charlotte: true,
			},
		},
		ai: {
			order: 4,
			result: {
				player(player) {
					return player.countCards("h") ? 0.1 : 0;
				},
				target(player, target) {
					if (get.attitude(player, target) >= 0) return 0;
					const mySuits = player.getCards("h").map((card) => get.suit(card, player));
					const tsSuits = target.getCards("h").map((card) => get.suit(card, target));
					const deal = [...new Set(tsSuits)].filter((s) => !mySuits.includes(s)).length;
					const take = [...new Set(mySuits)].filter((s) => !tsSuits.includes(s)).length;
					return deal - take;
				},
			},
		},
	},
// === 移陵 ===
	qunyou_yiling: {
		audio: 2,
		comboSkill: true,
		locked: false,
		_priority: 20,
		breakCombo(player) {
			qunyou_combo_break(player, "qunyou_yiling");
		},
		init(player) {
			player.addSkill("qunyou_yiling_mark");
		},
		onremove(player, skill) {
			player.removeSkill("qunyou_yiling_mark");
			qunyou_combo_break(player, skill);
		},
		group: ["qunyou_yiling_mark"],
		trigger: {
			player: ["loseAfter", "discardAfter"],
			global: "loseAsyncAfter",
		},
		filter(event, player) {
			if (event.qunyou_yiling) {
				return false;
			}
			if (!player.storage.qunyou_yiling_pending) {
				return false;
			}
			return qunyou_combo_isDiscard(event, player);
		},
		async cost(event, trigger, player) {
			const cards = lib.qunyou_combo_getDiscardCards(trigger, player).filter((card) => get.itemtype(card) === "card");
			if (!cards.length) {
				return;
			}
			event.result = await player
				.chooseBool(get.prompt2(event.skill))
				.set("ai", () => cards.some((card) => get.value(card, player) < 6))
				.forResult();
		},
		oncancel(trigger, player) {
			qunyou_combo_break(player, "qunyou_yiling");
		},
		async content(event, trigger, player) {
			trigger.set("qunyou_yiling", true);
			lib.qunyou_combo_break(player, "qunyou_yiling");
			const cards = lib.qunyou_combo_getDiscardCards(trigger, player).filter((card) => get.itemtype(card) === "card");
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseCardButton("移陵：选择一张本次弃置的牌", cards, true)
				.set("ai", (button) => get.value(button.link, player))
				.forResult();
			if (!result?.bool || !result.links?.length) {
				return;
			}
			const card = result.links[0];
			player.logSkill("qunyou_yiling");
			if (get.position(card, true) === "d" && player.hasUseTarget(card, true, false)) {
				await player.chooseUseTarget(card, true, false).set("prompt", "移陵：使用该牌").forResult();
			}
			if (get.position(card, true) === "d") {
				game.log(player, "将", card, "置于牌堆顶");
				await game.cardsGotoPile([card], "insert");
			}
		},
		subSkill: {
			mark: {
				charlotte: true,
				trigger: {
					player: ["gainAfter", "loseAfter", "discardAfter"],
					global: "loseAsyncAfter",
				},
				forced: true,
				popup: false,
				silent: true,
				firstDo: true,
				filter(event, player, name) {
					if (name === "gainAfter") {
						if (player.storage.qunyou_yiye_pending) {
							return false;
						}
						return qunyou_combo_isDraw(event, player);
					}
					if (!player.storage.qunyou_yiling_pending) {
						return false;
					}
					if (qunyou_combo_isDiscard(event, player)) {
						return false;
					}
					return true;
				},
				content(event, trigger, player) {
					if (event.triggername === "gainAfter") {
						player.storage.qunyou_yiling_pending = true;
						player.addTip("qunyou_yiling_mark", "移陵 可连击");
						return;
					}
					lib.skill.qunyou_yiling.breakCombo(player);
				},
				"skill_id": "qunyou_yiling_mark",
				sub: true,
				sourceSkill: "qunyou_yiling",
			},
		},
		ai: {
			order: 6,
			result: {
				player: 1,
			},
		},
	},
	// === 英魄 ===
	qunyou_yingpo: {
		audio: 2,
		trigger: { player: "changeHpAfter" },
		async content(event, trigger, player) {
			if (!player.isIn()) return;
			if (player.isDying()) return;
			player.removeSkill("qunyou_yingpo_recover");
			player.addSkill("qunyou_yingpo_recover");
			const target = await player
				.chooseTarget("英魄：令一名其他角色选择一项", (card, p, t) => p != t)
				.set("ai", (target) => {
					const player = _status.event.player;
					if (player.getDamagedHp() == 1 && target.countCards("he") == 0) return 0;
					if (get.attitude(player, target) > 0) return 10 + get.attitude(player, target);
					if (player.getDamagedHp() == 1) return -1;
					return 1;
				})
				.forResult();
			if (!target.bool || !target.targets?.length) return;
			const target2 = target.targets[0];
			const num = player.getDamagedHp();
			let directcontrol = num == 1;
			if (!directcontrol) {
				const str1 = "摸" + get.cnNumber(num, true) + "弃一";
				const str2 = "摸一弃" + get.cnNumber(num, true);
				directcontrol = (await player
					.chooseControl(str1, str2, (event2, player2) => {
						if (player2.isHealthy()) return 1 - _status.event.choice;
						return _status.event.choice;
					})
					.set("choice", get.attitude(player, target2) > 0 ? 0 : 1)
					.forResult()).control === str1;
			}
			if (directcontrol) {
				if (num > 0) await target2.draw(num);
				await target2.chooseToDiscard(true, "he");
			} else {
				await target2.draw();
				if (num > 0) await target2.chooseToDiscard(num, true, "he", "allowChooseAll");
			}
			// 英魂结算后，将你的手牌数调整1张（向上/向下）
			if (player.isIn()) {
				const controls = ["手牌+1"];
				if (player.countCards("h", (card) => lib.filter.cardDiscardable(card, player)) > 0) controls.push("手牌-1");
				const adjust = await player
					.chooseControl(controls)
					.set("prompt", "英魄：将你的手牌数调整1张")
					.set("direct", controls.length == 1)
					.set("ai", () => {
						const me = get.player();
						if (controls.includes("手牌-1") && me.countCards("h") > me.getHandcardLimit()) return "手牌-1";
						return "手牌+1";
					})
					.forResult();
				if (adjust.control === "手牌-1") {
					await player.chooseToDiscard("h", true);
				} else {
					await player.draw(1);
				}
			}
			// 昂扬：手牌数变化为1 → 不失效（与激昂「体力值变化到一」同款）
			if (player.countCards("h") !== 1) player.disableSkill("qunyou_yingpo_awake", "qunyou_yingpo");
		},
		subSkill: {
			recover: {
				charlotte: true,
				// 激昂条件：手牌数变化为1 或 成为红色伤害牌的目标
				trigger: {
					player: ["loseAfter"],
					global: ["useCardToTarget", "equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
				},
				forced: true,
				popup: false,
				silent: true,
				filter(event, player, name) {
					if (name === "useCardToTarget") {
						return event.target === player && !!get.tag(event.card, "damage") && get.color(event.card) === "red";
					}
					// 手牌数变化为1：事件结算后手牌数为1，且本次事件确实改变了手牌数
					const after = player.countCards("h");
					if (after !== 1) return false;
					const gain = event.getg ? event.getg(player).filter((card) => get.position(card, true) === "h").length : 0;
					const lose = event.getl ? event.getl(player).hs.length : 0;
					return after - gain + lose !== 1;
				},
				content(event, trigger, player) {
					// 技能还在生效时不消耗监听，等真正失效后再恢复
					if (!player.hasSkill("qunyou_yingpo", null, null, false) || player.hasSkill("qunyou_yingpo")) return;
					player.removeSkill("qunyou_yingpo_recover");
					player.popup("英魄");
					player.restoreSkill("qunyou_yingpo");
					game.log(player, "恢复了技能", "#g【英魄】");
				},
			},
		},
	},
// === 引胡 ===
	qunyou_yinhu: {
		audio: 2,
		enable: "phaseUse",
		limited: true,
		skillAnimation: true,
		animationColor: "fire",
		filter(event, player) {
			const x = player.countCards("e");
			if (!game.hasPlayer((current) => get.distance(player, current) <= x && current.countCards("he") > 0)) {
				return false;
			}
			return player.hasUseTarget({ name: "huogong", isCard: true });
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const x = player.countCards("e");
			// 选择距离×以内的一名角色（自己距离0，可以选自己）
			const result = await player
				.chooseTarget({
					forced: true,
					prompt: "引胡：选择距离" + get.cnNumber(x) + "以内的一名角色，将其一张牌当【火攻】使用",
					filterTarget(card, player, target) {
						return get.distance(player, target) <= x && target.countCards("he") > 0;
					},
					ai(target) {
						const player = get.player();
						if (target == player) {
							return 1;
						}
						return -get.attitude(player, target) / 10 - target.countCards("he") / 20;
					},
				})
				.forResult();
			const target = result?.targets?.[0];
			if (!target) {
				return;
			}
			// 选择其一张牌（手牌+装备区）
			const cardResult = await player
				.choosePlayerCard(target, true, "he", "引胡：选择" + (target == player ? "你" : get.translation(target)) + "的一张牌当【火攻】使用")
				.forResult();
			const cardx = cardResult?.cards?.[0];
			if (!cardx) {
				return;
			}
			// 当【火攻】使用（材料牌随使用结算离开原区域）
			const vcard = get.autoViewAs({ name: "huogong" }, [cardx]);
			if (!player.hasUseTarget(vcard)) {
				return;
			}
			const next = player.chooseUseTarget(vcard, [cardx], true);
			next.set("prompt", "引胡：选择【火攻】的目标");
			await next;
			// 此牌结算后：是否造成过伤害
			const dealt = game.hasPlayer2(
				(current) =>
					current.hasHistory("damage", (evt) => {
						return evt.getParent("useCard", true)?.getParent() == next;
					}),
				true
			);
			if (!target.isIn()) {
				return;
			}
			if (dealt) {
				// 其可以视为对相同的目标使用一张【杀】
				const huogongTargets = (next.result?.targets || []).filter((current) => current.isIn());
				if (huogongTargets.length) {
					const bool = await target
						.chooseBool(`引胡：是否视为对${get.translation(huogongTargets)}使用一张【杀】？`)
						.set("huogongTargets", huogongTargets)
						.set("ai", () => {
							const huogongTargets = get.event().huogongTargets;
							return huogongTargets.every((current) => get.effect(current, { name: "sha" }, target, target) > 0);
						})
						.forResult();
					if (bool?.bool) {
						await target.useCard({ name: "sha", isCard: true }, huogongTargets, false, "qunyou_yinhu");
					}
				}
			} else if (player.countCards("e") > 0) {
				// 其获得你场上的装备牌
				await target.gain(player.getCards("e"), player, "give");
			}
		},
ai: {
				order: 6,
				result: {
					player: 1,
				},
			},
		},
	// === 引身 ===
	qunyou_yinshen: {
		audio: 2,
		forced: true,
		mark: true,
		marktext: "引",
		init(player) {
			qunyou_yinshen_records(player);
		},
		onremove(player) {
			delete player.storage.qunyou_yinshen;
		},
		intro: {
			content(storage, player) {
				const records = lib.qunyou_yinshen_records(player);
				return records.length ? `已成为目标的即时牌：${get.translation(records)}` : "尚未成为过即时牌的目标";
			},
		},
		trigger: { player: "damageEnd" },
		filter(event, player) {
			// 此伤害为非属性伤害，或伤害值等于1
			if (!(!event.nature || event.num === 1)) return false;
			return qunyou_yinshen_usableNames(player).length > 0;
		},
		async content(event, trigger, player) {
			const names = lib.qunyou_yinshen_usableNames(player);
			if (!names.length) return;
			let name = names[0];
			if (names.length > 1) {
				const list = names.map((current) => [get.type(current) === "basic" ? "基本" : "锦囊", "", current]);
				const chooseResult = await player
					.chooseButton(["引身：选择视为使用的牌", [list, "vcard"]], true)
					.set("ai", (button) => {
						const player2 = get.player();
						return 1 + player2.getUseValue({ name: button.link[2], isCard: true }, null, true);
					})
					.forResult();
				if (!chooseResult?.bool || !chooseResult.links?.length) return;
				name = chooseResult.links[0][2];
			}
			// 发动日志由引擎统一处理（非 direct 技能）
			const useResult = await player
				.chooseUseTarget(get.autoViewAs({ name, isCard: true }), true, false)
				.set("prompt", `引身：视为使用【${get.translation(name)}】`)
				.forResult();
			// 然后横置此牌目标
			for (const target of useResult?.targets || []) {
				if (target?.isIn() && !target.isLinked()) await target.link(true);
			}
			// 乘势：此伤害为非属性伤害且伤害值等于1时，执行的后续
			if (!trigger.nature && trigger.num === 1) {
				lib.qunyou_chengshi_restore(player);
				game.log(player, "触发了乘势效果，其技能还原为了游戏开始时的状态");
			}
		},
		group: ["qunyou_yinshen_record"],
		subSkill: {
			record: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { target: "useCardToTarget" },
				filter(event, player) {
					if (!qunyou_isInstantCard(event.card)) return false;
					const name = event.card?.name;
					return !!name && !qunyou_yinshen_records(player).includes(name);
				},
				async content(event, trigger, player) {
					const name = trigger.card?.name;
					if (!name) return;
					const records = lib.qunyou_yinshen_records(player);
					if (records.includes(name)) return;
					records.push(name);
					player.markSkill("qunyou_yinshen");
				},
			},
		},
		ai: {
			order: 1,
			result: { player: 1 },
		},
	},
	qunyou_yinyang_add: {
		charlotte: true,
		// 改手牌上限必须挂 handcard.png（R18）；固定 +2、无 storage，用 mark: true 自动挂标记
		mark: true,
		markimage: "image/card/handcard.png",
		intro: {
			name: "阴阳鱼",
			content(storage, player) {
				return `<li>手牌上限+2<br><li>当前手牌上限：${player.getHandcardLimit()}`;
			},
		},
		mod: {
			maxHandcard(player, num) {
				return num + 2;
			},
		},
	},
	qunyou_yinyang_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸一张牌。<br>◇弃牌阶段，你可以弃置此标记，然后本回合手牌上限+2。" },
	},
// === 阴阳鱼 ===
	qunyou_yinyang_mark_add: {
		ruleSkill: true,
		trigger: { player: "phaseDiscardBegin" },
		filter(event, player) {
			return ["qunyou_yexinjia_mark", "qunyou_yinyang_mark"].some(mark => player.hasMark(mark)) && player.needsToDiscard();
		},
		prompt(event, player) {
			return `是否弃置一枚【${player.hasMark("qunyou_yinyang_mark") ? "阴阳鱼" : "野心家"}】标记，使本回合的手牌上限+2？`;
		},
		async content(event, trigger, player) {
			player.addTempSkill("qunyou_yinyang_add", "phaseAfter");
			// 野心家标记充当阴阳鱼使用 → 日志按充当的标记记录（魚淵觉醒条件识别用）
			player.storage.qunyou_yewang_lastrole = "qunyou_yinyang_mark";
			player.removeMark(player.hasMark("qunyou_yinyang_mark") ? "qunyou_yinyang_mark" : "qunyou_yexinjia_mark", 1);
		},
	},
// === 夷业 ===
	qunyou_yiye: {
		audio: 2,
		comboSkill: true,
		locked: false,
		_priority: 20,
		init(player) {
			player.addSkill("qunyou_yiye_mark");
		},
		onremove(player, skill) {
			player.removeSkill("qunyou_yiye_mark");
			qunyou_combo_break(player, skill);
		},
		group: ["qunyou_yiye_mark"],
		trigger: {
			player: "gainAfter",
		},
		filter(event, player) {
			if (event.qunyou_yiye) {
				return false;
			}
			if (!player.storage.qunyou_yiye_pending) {
				return false;
			}
			return qunyou_combo_isDraw(event, player);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2(event.skill))
				.set("ai", () => {
					const cards = trigger.getg?.(player) || [];
					return (
						cards.some((card) => get.value(card, player) <= 5) ||
						player.hasUseTarget({ name: "huogong", isCard: true }, true, false)
					);
				})
				.forResult();
		},
		oncancel(trigger, player) {
			qunyou_combo_break(player, "qunyou_yiye");
		},
		async content(event, trigger, player) {
			trigger.set("qunyou_yiye", true);
			lib.qunyou_combo_break(player, "qunyou_yiye");
			const cards = (trigger.getg?.(player) || []).filter((card) => get.itemtype(card) === "card");
			player.logSkill("qunyou_yiye");
			if (cards.length) {
				const recast = await player
					.chooseBool("夷业：是否重铸本次摸到的牌？")
					.set("ai", () => cards.some((card) => get.value(card, player) <= 5))
					.forResult();
				if (recast?.bool) {
					await player.recast(cards);
				}
			}
			const huogong = { name: "huogong", isCard: true };
			if (player.hasUseTarget(huogong, true, false)) {
				await player.chooseUseTarget(huogong, true, false).set("prompt", "夷业：视为使用一张【火攻】").forResult();
			}
		},
		subSkill: {
			mark: {
				charlotte: true,
				trigger: {
					player: ["loseAfter", "discardAfter"],
					global: "loseAsyncAfter",
				},
				forced: true,
				popup: false,
				silent: true,
				firstDo: true,
				filter(event, player) {
					return qunyou_combo_isDiscard(event, player);
				},
				content(event, trigger, player) {
					player.storage.qunyou_yiye_pending = true;
					player.addTip("qunyou_yiye_mark", "夷业 可连击");
				},
				"skill_id": "qunyou_yiye_mark",
				sub: true,
				sourceSkill: "qunyou_yiye",
			},
		},
		ai: {
			order: 6,
			result: {
				player: 1,
			},
		},
	},
// === 毅勇 ===
	qunyou_yiyong: {
		audio: 2,
		trigger: { player: "useCard" },
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		filter(event, player) {
			return player.getHp() > 0 && (event.card?.name === "sha" || get.tag(event.card, "damage") > 0);
		},
		async content(event, trigger, player) {
			const max = Math.min(player.getHp(), 3);
			if (max < 1) {
				return;
			}
			// 一次性把三项摆成多选按钮：选几项就失去几点体力。
			// 原生范本：character/bingshi.js 战烈 potzhanlie（textbutton 多选 + selectButton 动态上限 + 逐项 ai 估值）
			const cardName = get.translation(trigger.card);
			const buttons = [
				["伤害+1", `令${cardName}的基础伤害值+1`],
				["不可响应", `令${cardName}不可被响应`],
				["结算后摸三张牌", `${cardName}结算完毕后，你摸三张牌`],
			];
			const result = await player
				.chooseButton([`${get.prompt("qunyou_yiyong")}：选择任意项（每选择一项，你失去1点体力）`, [buttons, "textbutton"]])
				.set("selectButton", [1, max])
				.set("ai", (button) => {
					if (player.getHp() <= 2) {
						return -1;
					}
					const scores = {
						"伤害+1": get.tag(trigger.card, "damage") > 0 ? 4 : -1,
						"不可响应": (trigger.targets || []).length * 2,
						"结算后摸三张牌": 3,
					};
					// AI 只选收益最高的一项，避免为了堆效果过度失血
					const best = Object.keys(scores).reduce((a, b) => (scores[a] >= scores[b] ? a : b));
					return button.link === best ? scores[best] : -1;
				})
				.forResult();
			if (!result.bool || !result.links?.length) {
				return;
			}
			const choices = result.links.slice();
			player.logSkill("qunyou_yiyong");
			await player.loseHp(choices.length);
			for (const choice of choices) {
				if (choice === "伤害+1") {
					trigger.baseDamage ??= 1;
					trigger.baseDamage++;
					game.log(trigger.card, "造成的伤害", "#y+1");
				} else if (choice === "不可响应") {
					trigger.directHit.addArray(game.players);
					game.log(trigger.card, "不可被响应");
				} else if (choice === "结算后摸三张牌") {
					player.storage.qunyou_yiyong_draw_event = trigger;
					player.addTempSkill("qunyou_yiyong_draw");
				}
			}
		},
		subSkill: {
			draw: {
				charlotte: true,
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				filter(event, player) {
					return player.storage.qunyou_yiyong_draw_event === event;
				},
				async content(event, trigger, player) {
					delete player.storage.qunyou_yiyong_draw_event;
					player.removeSkill("qunyou_yiyong_draw");
					await player.draw(3);
				},
				onremove(player) {
					delete player.storage.qunyou_yiyong_draw_event;
				},
			},
		},
	},
// === 游龙 ===
	qunyou_youlong: {
		audio: 2,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (event.player !== player) {
				return false;
			}
			const n = event.targets?.length ?? 0;
			if (n % 2 === 1) {
				return false;
			}
			return player.canMoveCard();
		},
		check(event, player) {
			return player.canMoveCard(true);
		},
		async content(event, trigger, player) {
			const result = await player.moveCard(true).forResult();
			if (!result?.card) {
				return;
			}
			const endpoint = result.targets?.[1];
			if (!endpoint?.isIn()) {
				return;
			}
			player.logSkill("qunyou_youlong", endpoint);
			await endpoint
				.chooseUseTarget({ name: "sha", isCard: true }, true, false)
				.set("prompt", "游龙：视为使用一张【杀】")
				.set("logSkill", "qunyou_youlong")
				.forResult();
		},
		ai: {
			effect: {
				// 签名 (card, player, target)：第一参是牌，第二参才是用牌者（引擎 effect_use 调用约定）
				player_use: (card, player, target) => {
					if (!player.canMoveCard(true)) {
						return;
					}
					const ev = get.event();
					const ts = ev?.targets;
					const n = ts?.length ?? 0;
					if (n % 2 === 1) {
						return;
					}
					return 0.25;
				},
			},
		},
	},
// === 圆难 ===
qunyou_yuannan: {
	enable: "phaseUse",
	filter(event, player) {
		const X = _status.discarded.length;
		if (!X || X <= 0) return false;
		if (!player.countCards("he", card => player.canRecast(card))) return false;
		const used = player.getStorage("qunyou_yuannan_used");
		if (!used.includes("A")) return true;
		if (used.includes("B")) return false;
		const suits = qunyou_getDiscardSuits();
		if (suits.size >= 4) return false;
		const missing = lib.suit.slice().filter(s => !suits.has(s));
		if (missing.length > X) return false;
		const avail = new Set();
		player.getCards("he", card => {
			if (player.canRecast(card)) avail.add(get.suit(card, player));
		});
		return missing.every(s => avail.has(s));
	},
	async content(event, trigger, player) {
		const X = _status.discarded.length;
		const used = player.getStorage("qunyou_yuannan_used");
		const entryA = !used.includes("A");
		const suits = lib.qunyou_getDiscardSuits();
		const missing = suits.size < 4 ? lib.suit.slice().filter(s => !suits.has(s)) : [];
		const avail = new Set();
		player.getCards("he", card => {
			if (player.canRecast(card)) avail.add(get.suit(card, player));
		});
		const entryB = !used.includes("B") && suits.size < 4 && missing.length <= X && missing.every(s => avail.has(s));

		let entry = "A";
		if (entryA && entryB) {
			const result = await player.chooseControl(["出牌重铸", "补齐花色"]).set("prompt", "圆难：请选择重铸方式")
				.set("ai", () => {
					const player = _status.event.player;
					if (player.needsToDiscard()) return 0;
					return 1;
				})
				.forResult();
			entry = result.control === "补齐花色" ? "B" : "A";
		} else if (entryB) {
			entry = "B";
		}

		let cards;
		if (entry === "B") {
			const suits2 = lib.qunyou_getDiscardSuits();
			const missing2 = lib.suit.slice().filter(s => !suits2.has(s));
			const picked = [];
			for (const suit of missing2) {
				const result = await player.chooseCard("he", true, `圆难：选择一张${get.translation(suit)}牌重铸`, card => {
					return get.suit(card, player) === suit && !picked.includes(card) && player.canRecast(card);
				})
				.set("ai", card => -get.value(card, player))
				.forResult();
				if (!result.bool) return;
				picked.push(...result.cards);
			}
			const remaining = X - missing2.length;
			if (remaining > 0) {
				const result = await player.chooseCard("he", remaining, true, `圆难：再选${remaining}张牌重铸`, card => {
					return !picked.includes(card) && player.canRecast(card);
				})
				.set("ai", card => -get.value(card, player))
				.forResult();
				if (!result.bool) return;
				cards = picked.concat(result.cards);
			} else {
				cards = picked;
			}
		} else {
			const result = await player.chooseCard("he", X, true, `圆难：选择${X}张牌重铸`, card => {
				return player.canRecast(card);
			})
			.set("ai", card => -get.value(card, player))
			.forResult();
			if (!result.bool) return;
			cards = result.cards;
		}

		await player.recast(cards);

		player.addTempSkill("qunyou_yuannan_used", { player: "phaseBeginStart" });
		player.markAuto("qunyou_yuannan_used", [entry]);

		const trickNames = lib.inpile.filter(name => {
			const info = get.info({ name });
			if (!info || info.type !== "trick") return false;
			if (info.delay) return false;
			const st = info.selectTarget;
			if (st === 1) return true;
			if (Array.isArray(st) && st[0] === 1 && st[1] === 1) return true;
			return false;
		});

		const btnResult = await player.chooseButton([`圆难：选择一张单目标非延时锦囊牌`, [trickNames.map(n => ["锦囊", "", n]), "vcard"]])
			.set("ai", button => player.getUseValue({ name: button.link[2] }))
			.forResult();
		if (!btnResult.bool) return;
		const trickName = btnResult.links[0][2];

		const vcard = get.autoViewAs({ name: trickName }, "unsure");
		await player.chooseUseTarget(vcard, true);
	},
	ai: {
		order: 6,
		result: { player: 1 },
	},
	subSkill: {
		used: { charlotte: true, onremove: true },
	},
},
// === 迂策 ===
	qunyou_yuce: {
		audio: 2,
		// 契定技（照原生 乞施 sxrmqishi / 殚瘁 sxrmdancui）：storage 切换 契定技/锁定技 标签，
		// 任一效果发动时 awakenQidingSkill 契定（其内部已契定则早退，不重复播报），契定后两效果均变强制。
		// ⚠️ 两条路径共用结尾：“然后回复一点体力并视为使用一张【过河拆桥】”（用户确认的断句）
		locked(skill, player) {
			return Boolean(player?.storage?.qunyou_yuce);
		},
		qidingSkill(skill, player) {
			return !player?.storage?.qunyou_yuce;
		},
		mark: true,
		intro: { content: "qidingSkill" },
		trigger: {
			player: ["gainAfter", "dying"],
		},
		filter(event, player) {
			if (event.name == "gain") {
				// 效果A：摸牌阶段外获得的牌（仍在手中且可弃置的至少一张）
				// 「没回复体力 → 拿回弃掉的牌」自己也是一次获得，契定后不挡会无限连锁
				if (player.storage.qunyou_yuce_gaining) return false;
				if (event.getParent("phaseDraw", true)?.player == player) return false;
				const gained = event.getg?.(player) || [];
				return player.getDiscardableCards(player, "h").some((card) => gained.includes(card));
			}
			if (event.name == "dying") {
				// 效果B：每回合首次进入濒死（标记由 cost 设置——无论是否发动都消耗“首次”）
				return !player.hasSkill("qunyou_yuce_dying_used");
			}
			return false;
		},
		async cost(event, trigger, player) {
			const qiding = Boolean(player.storage.qunyou_yuce);
			if (event.triggername == "gainAfter") {
				const gained = trigger.getg?.(player) || [];
				const cards = player.getDiscardableCards(player, "h").filter((card) => gained.includes(card));
				if (!cards.length) return void (event.result = { bool: false });
				if (qiding) {
					event.result = { bool: true, cards };
				} else {
					const result = await player
						.chooseBool(get.prompt("qunyou_yuce"), "弃置这些牌，然后回复一点体力并视为使用一张【过河拆桥】")
						// 满体力时回复不成立 ⇒ 弃掉的牌会原样回手，还白得一发【过河拆桥】，净收益为正；
						// 未满体力则是拿这些牌换 1 点体力，价值看血线，保守判否（与旧实现一致）。
						.set("ai", () => player.isHealthy())
						.forResult();
					event.result = { bool: result?.bool === true, cards };
				}
				return;
			}
			// dying 分支：“每回合首次”在此消耗（选择与否都算）
			player.addTempSkill("qunyou_yuce_dying_used", { global: "phaseAfter" });
			if (qiding) {
				event.result = { bool: true };
			} else {
				const result = await player
					.chooseBool(get.prompt("qunyou_yuce"), "令本回合其他角色不能对你使用【桃】，然后回复一点体力并视为使用一张【过河拆桥】")
					.set("ai", () => true)
					.forResult();
				event.result = { bool: result?.bool === true };
			}
		},
		async content(event, trigger, player) {
			player.awakenQidingSkill(event.name);
			// 「因此进入弃牌堆的牌」的基线：发动前先把弃牌堆里已有的牌存一份，
			// 结尾取差集就是本次自己弃置的牌 + 【过河拆桥】拆掉进弃牌堆的牌
			//（弃牌堆顶是最后一个 childNode，原生同款取法 Array.from(ui.discardPile.childNodes)）
			const pileBefore = new Set(Array.from(ui.discardPile.childNodes));
			if (event.triggername == "gainAfter") {
				// 效果A：弃置这些牌
				const gained = trigger.getg?.(player) || [];
				const cards = player.getDiscardableCards(player, "h").filter((card) => gained.includes(card));
				if (cards.length) await player.discard(cards);
			} else {
				// 效果B：本回合其他角色不能对你使用【桃】（cardSavable/targetEnabled 双 mod，
				// 濒死求桃预检 canSave→cardSavable 也会被拦）
				for (const current of game.filterPlayer((current) => current != player)) {
					current.addTempSkill("qunyou_yuce_notao", { global: "phaseAfter" });
					current.storage.qunyou_yuce_notao = player;
				}
			}
			// 共同结尾：回复一点体力并视为使用一张【过河拆桥】
			// 「若你没有因此回复体力」= recover 实际没回：满体力时 content.recover 会把 num 夹成 0、
			// 连 recoverBegin 都不派发（noname/library/element/content.js 的 recover 开头），
			// 故用体力值前后比较判断；濒死分支 hp<=0 必然回得到体力，不会进这里。
			const hpBefore = player.hp;
			await player.recover(1);
			const recovered = player.hp > hpBefore;
			const guohe = get.autoViewAs({ name: "guohe", isCard: true });
			if (player.hasUseTarget(guohe)) {
				await player.chooseUseTarget(guohe, "迂策：视为使用一张【过河拆桥】", true);
			}
			// 若没有因此回复体力，你获得因此进入弃牌堆的牌（自己弃置的 + 过河拆桥拆掉的）
			if (!recovered) {
				const gained = Array.from(ui.discardPile.childNodes).filter((card) => !pileBefore.has(card));
				if (gained.length) {
					// ⚠️ 拿回的牌会产生新的 gainAfter，契定后（锁定技、无询问）会无限连锁：
					// 拿回 → 再次「获得牌后弃置这些牌」→ 又没回复体力 → 再拿回。
					// 用一次性标记让 filter 跳过这一次自己造成的 gain 事件。
					player.storage.qunyou_yuce_gaining = true;
					try {
						await player.gain(gained, "gain2");
					} finally {
						delete player.storage.qunyou_yuce_gaining;
					}
				}
			}
		},
		subSkill: {
			dying_used: {
				charlotte: true,
			},
			notao: {
				charlotte: true,
				onremove: true,
				mod: {
					cardSavable(card, player, target) {
						if (card.name == "tao" && target == player.storage.qunyou_yuce_notao) return false;
					},
					targetEnabled(card, player, target) {
						if (card.name == "tao" && target == player.storage.qunyou_yuce_notao) return false;
					},
				},
			},
		},
	},
// === 蕴贤 ===
	qunyou_yunxian: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		trigger: {
			player: "loseAfter",
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		direct: true,
		filter(event, player) {
			const lost = event.getl?.(player);
			const hs = lost?.hs || [];
			if (hs.length !== 1) {
				return false;
			}
			return ["red", "black"].includes(get.color(hs[0], player));
		},
		async content(event, trigger, player) {
			const hs = trigger.getl(player).hs;
			const card = hs[0];
			const color = get.color(card, player);
			const cards = color === "red" ? lib.qunyou_zhouli_topCards(2) : lib.qunyou_zhouli_bottomCards(2);
			if (!cards.length) {
				return;
			}
			const result = await player
				.chooseButton([
					`蕴贤：选择一张牌${color === "red" ? "置于牌堆底" : "置于牌堆顶"}`,
					cards,
				], true)
				.set("ai", (button) => {
					const current = button.link;
					return color === "red" ? -get.value(current, get.player()) : get.value(current, get.player());
				})
				.forResult();
			if (!result?.bool || !result.links?.length) {
				return;
			}
			const chosen = result.links[0];
			if (get.position(chosen, true) === "c") {
				chosen.fix();
				if (color === "red") {
					ui.cardPile.appendChild(chosen);
					game.log(player, "将", chosen, "置于了牌堆底");
				} else {
					ui.cardPile.insertBefore(chosen, ui.cardPile.firstChild);
					game.log(player, "将", chosen, "置于了牌堆顶");
				}
				await game.delayx();
			}
			await lib.qunyou_yunxian_sameColorActivate(player, cards);
		},
	},
// === 魚淵 ===
	// —— 魚淵（觉醒技）——
	qunyou_yuyuan: {
		audio: 2,
		juexingji: true,
		skillAnimation: true,
		animationColor: "soil",
		trigger: { player: "phaseEnd" },
		forced: true,
		filter(event, player) {
			if (player.storage.qunyou_yuyuan) {
				return false;
			}
			// 本回合使用过【阴阳鱼】标记
			const log = player.storage.qunyou_yewang_marklog || [];
			if (!log.some(item => item.kind == "mark" && item.mark == "qunyou_yinyang_mark" && item.phase == game.phaseNumber)) {
				return false;
			}
			// 本回合场上有牌被弃置（discard/discardMultiple 的 lose/cardsDiscard 三条路径）
			return game.getGlobalHistory("everything").some(
				evt => evt.name == "discard" || evt.name == "cardsDiscard" || (evt.name == "lose" && evt.type == "discard")
			);
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			player.addSkill("qunyou_yuyuan_extra");
		},
	},
// === 魚淵 ===
	qunyou_yuyuan_extra: {
		name: "魚淵",
		charlotte: true,
		audio: "qunyou_yuyuan",
		// 觉醒后的常驻效果以 mark 可视化：图标字"渊"，悬浮文本=常驻效果描述
		mark: true,
		marktext: "渊",
		intro: { name: "魚淵", content: "此后你有牌被弃置的回合结束时，你移动场上的一张牌。" },
		trigger: { player: "phaseEnd" },
		forced: true,
		filter(event, player) {
			if (!player.isIn()) {
				return false;
			}
			// 你有牌被弃置（本回合；getHistory("lose") 天然是回合级）
			return player.getHistory("lose").some(evt => evt.type == "discard");
		},
		async content(event, trigger, player) {
			await player.moveCard(true).forResult();
		},
	},
// === 诈夺 ===
	qunyou_zhaduo: {
		audio: 2,
		trigger: { player: "phaseZhunbeiBegin" },
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		filter(event, player) {
			return qunyou_zhaduo_targets(player).some((source) => {
				return qunyou_zhaduo_targets(player).some((target) => target !== source && source.canCompare(target));
			});
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseTarget(get.prompt("qunyou_zhaduo"), "令两名角色拼点", 2, (card, p, target) => {
					if (!lib.qunyou_zhaduo_targets(p).includes(target)) {
						return false;
					}
					if (!ui.selected.targets.length) {
						return lib.qunyou_zhaduo_targets(p).some((current) => current !== target && target.canCompare(current));
					}
					return ui.selected.targets[0].canCompare(target);
				})
				// filterTarget 读 ui.selected.targets ⇒ 关掉目标缓存（game/index.js:6916 filterCache）
				.set("complexTarget", true)
				.set("ai", (target) => {
					const player = get.player();
					return -get.attitude(player, target) + target.countCards("he") / 10;
				})
				.forResult();
			if (!result?.bool || result.targets?.length !== 2) {
				return;
			}
			const [source, target] = result.targets;
			player.logSkill("qunyou_zhaduo", [source, target]);
			const compare = await source.chooseToCompare(target).forResult();
			if (!compare) {
				return;
			}
			const compareCards = lib.qunyou_zhaduo_compareCards(compare);
			if (compareCards.length === 1) {
				await player.gain(compareCards, "gain2");
			} else if (compareCards.length > 1) {
				const compareResult = await player
					.chooseButton(["诈夺：获得一张拼点牌", compareCards], true)
					.set("ai", (button) => get.value(button.link))
					.forResult();
				if (compareResult?.bool && compareResult.links?.length) {
					await player.gain(compareResult.links, "gain2");
				}
			}
			for (const current of lib.qunyou_zhaduo_nonWinners(compare, source, target)) {
				if (current.countCards("he")) {
					await player.gainPlayerCard(current, "he", true);
				}
			}
			if (compare.tie) {
				return;
			}
			const winner = compare.bool ? source : target;
			if (!winner?.isIn() || !winner.canUse({ name: "juedou", isCard: true }, player, false)) {
				return;
			}
			const duel = await winner
				.chooseBool(`诈夺：是否视为对${get.translation(player)}使用一张【决斗】？`)
				.set("ai", () => get.effect(player, { name: "juedou" }, winner, winner) > 0)
				.forResult();
			if (duel?.bool) {
				await winner.useCard({ name: "juedou", isCard: true }, player, false);
			}
		},
	},
// === 帐灯 ===
	qunyou_zhandeng: {
		audio: 2,
		trigger: { player: "phaseBegin" },
		forced: true,
		// 注意：本 content 为「同步」函数，会被 StepCompiler 解构源码后重编译（只保留 event/trigger/player + lib/game/get/ui/_status），
		// 因此内部不能引用任何模块级标识符，装备技能的收集逻辑只能就地展开
		content(event, trigger, player) {
			// 你的回合内：其他角色装备区的牌均视为基本牌（酒），其装备技能无效
			for (const current of game.filterPlayer((target) => target != player)) {
				const list = [];
				for (const cardx of current.getCards("e")) {
					const info = get.info(cardx, false);
					const skills = info && info.skills;
					if (!Array.isArray(skills)) continue;
					for (const skill of skills) {
						// 只禁用确实注册过的技能：disableSkill 内部会读 lib.skill[技能].group（player.js:11251），未注册会抛错
						if (lib.skill[skill] && !list.includes(skill)) list.push(skill);
					}
				}
				if (list.length) {
					current.disableSkill("qunyou_zhandeng_effect", list);
				}
			}
			// 标记「帐灯生效中」（供本技能其余子技能与【树上开花】判定）。
			// 注意：「active」绝不能放进主技能的 group —— 否则 hasSkill 恒为真，
			// addTempSkill 会直接 return（player.js:11578），临时技变成永久技、onremove 永不触发
			player.addTempSkill("qunyou_zhandeng_active", "phaseAfter");
			// 其他角色的装备牌获得【酒】的完整属性：濒死时可当【酒】自救、可完成「使用一张牌」类请求。
			// 动态挂载到每名其他角色、你的回合结束自动过期（同样绝不放进 group）
			game.countPlayer((current) => {
				if (current != player) {
					current.addTempSkill("qunyou_zhandeng_others", "phaseAfter");
				}
			});
		},
		group: ["qunyou_zhandeng_newequip", "qunyou_zhandeng_save"],
		subSkill: {
			// 仅作为 disableSkill / enableSkill 的标记键使用（enableSkill 的参数必须是「禁用方」技能名，player.js:11263）
			effect: {
				charlotte: true,
				sub: true,
			},
			// 帐灯生效中；回合结束移除时解除全部禁用
			active: {
				charlotte: true,
				sub: true,
				onremove(player) {
					for (const current of game.filterPlayer()) {
						current.enableSkill("qunyou_zhandeng_effect");
					}
				},
			},
			// 生效期间新装备的牌，其装备技能同样无效（equipAfter 触发极频繁，故 forced + popup:false + silent 三件套齐备）
			newequip: {
				charlotte: true,
				sub: true,
				name: "帐灯",
				trigger: { global: "equipAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return player.hasSkill("qunyou_zhandeng_active") && event.player != player;
				},
				// 同主技能：同步 content 需自包含，不可引用模块级标识符
				content(event, trigger, player) {
					const list = [];
					const info = get.info(trigger.card, false);
					const skills = info && info.skills;
					if (Array.isArray(skills)) {
						for (const skill of skills) {
							if (lib.skill[skill] && !list.includes(skill)) list.push(skill);
						}
					}
					if (list.length) {
						trigger.player.disableSkill("qunyou_zhandeng_effect", list);
					}
				},
			},
			// 濒死时，可将装备区的一张牌当【桃】对自己使用
			save: {
				charlotte: true,
				sub: true,
				name: "帐灯",
				enable: ["chooseToUse"],
				position: "e",
				filter(event, player) {
					return event.type == "dying" && event.dying == player && player.countCards("e") > 0;
				},
				filterCard(card) {
					return get.position(card) == "e";
				},
				selectCard: 1,
				viewAs: { name: "tao", isCard: true },
				prompt: "帐灯：将装备区的一张牌当【桃】使用",
				check(card) {
					return 15 - get.value(card);
				},
				// hiddenCard 必须位于技能顶层：濒死求桃预检 canSave 只读 info.hiddenCard（player.js:2988），写在 ai 内不会被消费
				hiddenCard(player, name) {
					return name == "tao" && player.countCards("e") > 0;
				},
				ai: {
					save: true,
					skillTagFilter(player, tag, arg) {
						// arg 为濒死角色；本技能只能救自己
						return tag == "save" && arg == player && player.countCards("e") > 0;
					},
					result: {
						player: 1,
					},
				},
			},
			// —— 你的回合内，其他角色可将装备区的牌当【酒】使用 ——
			// 覆盖两类窗口：①濒死求酒（酒 savable 自救恒可、濒死结算 recover 1 且不耗次数，card/extra.js:69/86）；
			// ②各种「使用一张牌」类请求（filter 用 event.filterCard 探测到【酒】可用即显示）。
			// 全局转化技模板参照 jsrgpiqi_kanpo（SKILL.md 2.2）；动态挂载，绝不放进 group（temp 互斥陷阱）
			others: {
				charlotte: true,
				name: "帐灯",
				enable: ["chooseToUse"],
				position: "e",
				filter(event, player) {
					if (!player.countCards("e")) {
						return false;
					}
					if (event.skill == "qunyou_zhandeng_others" || event._skill == "qunyou_zhandeng_others") {
						// 自身选择流程：跳过 event.filterCard 探测（防 filterCard 包装自递归，知识库#58）
						return true;
					}
					return event.filterCard(get.autoViewAs({ name: "jiu" }, "unsure"), player, event);
				},
				filterCard(card) {
					return get.position(card) == "e";
				},
				selectCard: 1,
				viewAs: { name: "jiu", isCard: true },
				prompt: "帐灯：将装备区的一张牌当【酒】使用",
				check(card) {
					if (_status.event.type == "dying") {
						return 15;
					}
					return 5 - get.value(card);
				},
				// 濒死求酒预检三件套：canSave 只扫手牌 + save 标签，装备区印酒必须靠它接通询问（知识库#61）
				hiddenCard(player, name) {
					return name == "jiu" && player.countCards("e") > 0;
				},
				ai: {
					save: true,
					skillTagFilter(player, tag, arg) {
						// 酒只能自救（savable: dying === player，card/extra.js:70）
						return tag == "save" && arg == player && player.countCards("e") > 0;
					},
					result: {
						player(player2) {
							if (_status.event.type == "dying") {
								return 2;
							}
							return 0;
						},
					},
				},
			},
		},
	},
// === 战围 ===
	qunyou_zhanwei: {
		audio: 2,
		enable: "phaseUse",
		usable: 2,
		filter(event, player) {
			return game.hasPlayer(target => target !== player && player.canCompare(target));
		},
		async content(event, trigger, player) {
			const targetResult = await player
				.chooseTarget(get.prompt("qunyou_zhanwei"), "与一名角色拼点", true, (card, p, target) => {
					return target !== p && p.canCompare(target);
				})
				.set("ai", target => -get.attitude(player, target))
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) return;
			const target = targetResult.targets[0];
			player.logSkill("qunyou_zhanwei", target);
			const compare = await player.chooseToCompare(target).forResult();
			if (!compare?.player) return;
			if (!target.isIn()) return;
			if (compare.bool) {
				if (get.position(compare.player, true) !== "o" && get.position(compare.player, true) !== "d") return;
				await target.gain(compare.player, "gain2");
				if (player.canUse({ name: "juedou", isCard: true }, target, false)) {
					await player.useCard({ name: "juedou", isCard: true }, target, false);
				}
			} else {
				if (!player.isIn()) return;
				if (get.position(compare.target, true) !== "o" && get.position(compare.target, true) !== "d") return;
				await player.gain(compare.target, "gain2");
				if (target.canUse({ name: "juedou", isCard: true }, player, false)) {
					await target.useCard({ name: "juedou", isCard: true }, player, false);
				}
			}
		},
		ai: {
			order: 6,
			result: {
				player(player) {
					if (!game.hasPlayer(target => target !== player && get.effect(target, { name: "juedou" }, player, player) > 0)) return 0;
					const hasSha = player.countCards("h", (c) => get.name(c, player) === "sha") > 0;
					const canTank = player.hp >= 3;
					return hasSha || canTank ? 1 : 0;
				},
			},
		},
	},
// === 戰危 ===
// 你可以将手牌数调整至X，视为使用或打出无次数限制的【杀】，若你因此摸牌，此技能本回合失效
// （X为本回合进入弃牌堆的【杀】数量，至多为5）。
// 虚拟印牌（不消耗实体牌）：参考原生「穷途」olqiongtu 的 filterCard:()=>false + selectCard:0 + precontent；
// 无次数限制参考原生「先著」olxianzhu 的 mod.cardUsable → Infinity + addCount=false。
	qunyou_zhanwei2: {
		audio: 2,
		locked: false,
		enable: ["chooseToUse", "chooseToRespond"],
		viewAs: { name: "sha", isCard: true, storage: { qunyou_zhanwei2: true } },
		filterCard: () => false,
		selectCard: 0,
		log: false,
		// 喂 hasSha 预检（引擎只读技能顶层 hiddenCard，不能放进 ai）
		hiddenCard(player, name) {
			return name === "sha" && !player.hasSkill("qunyou_zhanwei2_disabled");
		},
		filter(event, player) {
			if (player.hasSkill("qunyou_zhanwei2_disabled")) return false;
			// 手牌数已等于 X（调整无变化）时不能发动
			const x = Math.min(lib.qunyou_zhanwei2_shaCount(), 5);
			return player.countCards("h") !== x;
		},
		// ⚠️ 必须 async：precontent 会被 StepCompiler 编译，只有 async 才保留模块作用域闭包
		async precontent(event, trigger, player) {
			player.logSkill("qunyou_zhanwei2");
			const x = Math.min(lib.qunyou_zhanwei2_shaCount(), 5);
			const before = player.countCards("h");
			await lib.qunyou_adjustHandTo(player, x);
			// 因调整而摸牌 → 本回合此技能失效
			if (player.isIn() && player.countCards("h") > before) {
				// 「本回合此技能失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("qunyou_zhanwei2_disabled", "qunyou_zhanwei2");
				player.addTempSkill("qunyou_zhanwei2_disabled", "phaseAfter");
			}
			// 不计入出杀次数（useResult 读 chooseToUse 事件的 addCount）
			event.getParent().addCount = false;
		},
		mod: {
			cardUsable(card) {
				if (card.storage && card.storage.qunyou_zhanwei2) {
					return Infinity;
				}
			},
		},
		ai: {
			order: 4,
			result: { player: 1 },
			respondSha: true,
			skillTagFilter(player, tag, arg) {
				if (player.hasSkill("qunyou_zhanwei2_disabled")) return false;
				return tag === "respondSha";
			},
		},
		subSkill: {
			disabled: {
				charlotte: true,
				sub: true,
				onremove(player) {
					player.enableSkill("qunyou_zhanwei2_disabled");
				},
			},
		},
	},
// === 诈书 ===
	qunyou_zhashu: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		mark: true,
		marktext: "书",
		intro: {
			content(storage, player) {
				const info = lib.qunyou_zhashu_storage(player);
				const target = info.target ? game.filterPlayer((current) => current.playerid === info.target)[0] : null;
				const count = lib.qunyou_zhashu_cards(player).length;
				return target ? `回合结束时需交还给${get.translation(target)}的牌数：${count}` : "当前没有待交还的牌";
			},
		},
		filter(event, player) {
			return player.countCards("h") > 0 && game.hasPlayer((target) => target.isDamaged() && player.canCompare(target));
		},
		filterTarget(card, player, target) {
			return target.isDamaged() && player.canCompare(target);
		},
		selectTarget: 1,
		async content(event, trigger, player) {
			const target = event.target;
			const compare = await player.chooseToCompare(target).forResult();
			if (!compare?.bool || !target.isIn()) {
				return;
			}
			const giveResult = await player.chooseCard("h", true, `诈书：交给${get.translation(target)}一张手牌`).set("ai", (card) => 6 - get.value(card)).forResult();
			const giveCard = giveResult?.cards?.[0];
			if (!giveCard) {
				return;
			}
			const color = get.color(giveCard, false);
			await target.gain(giveCard, player, "giveAuto", "bySelf");
			if (!target.isIn()) {
				return;
			}
			const gainCards = target.getCards("h", (card) => get.color(card, false) === color);
			if (!gainCards.length) {
				lib.qunyou_zhashu_clear(player);
				return;
			}
			await player.gain(gainCards, target, "giveAuto", "bySelf");
			player.addGaintag(gainCards, "qunyou_zhashu");
			const storage = lib.qunyou_zhashu_storage(player);
			storage.target = target.playerid;
			player.markSkill("qunyou_zhashu");
		},
		group: "qunyou_zhashu_return",
		subSkill: {
			return: {
				charlotte: true,
				trigger: { player: "phaseJieshuBegin" },
				forced: true,
				popup: false,
				filter(event, player) {
					const storage = qunyou_zhashu_storage(player);
					return !!storage.target;
				},
				async content(event, trigger, player) {
					const storage = lib.qunyou_zhashu_storage(player);
					const target = game.filterPlayer((current) => current.playerid === storage.target)[0];
					const cards = lib.qunyou_zhashu_cards(player);
					if (cards.length) {
						player.removeGaintag("qunyou_zhashu", cards);
					}
					if (target?.isIn?.() && cards.length) {
						await target.gain(cards, player, "giveAuto", "bySelf");
					}
					lib.qunyou_zhashu_clear(player);
				},
				sub: true,
			},
		},
		ai: {
			order: 7,
			result: {
				player: 1,
				// 拿走同色手牌的目标：敌意越大越值得（还可能把牌送给对手再拿走）
				target(player, target) {
					return -get.attitude(player, target);
				},
			},
		},
	},
	// === 争绝 ===
	qunyou_zhengjue: {
		charlotte: true,
		trigger: { source: "damage" },
		forced: true,
		mod: {
			cardname(card, player) {
				return "sha";
			},
		},
		content(event, trigger, player) {
			player.removeSkill("qunyou_zhengjue");
			player.popup("失去争绝");
			game.log(player, "造成伤害，失去了技能", "#g【争绝】");
		},
	},
// === 震襄 ===
qunyou_zhenxiang: {
	audio: 2,
	comboSkill: true,
	trigger: { player: "useCard" },
	filter(event, player) {
		var isRed = get.color(event.card) == "red";
		if (!isRed && event.cards?.length) {
			isRed = event.cards.every(function (c) { return get.color(c) == "red"; });
		}
		if (!isRed) return false;
		var evt = lib.skill.dcjianying.getLastUsed(player, event);
		if (!evt || !evt.card || evt.qunyou_zhenxiang) return false;
		var type = get.type(evt.card);
		return type == "trick" || type == "delay";
	},
	async cost(event, trigger, player) {
		event.result = await player.chooseBool(get.prompt2("qunyou_zhenxiang")).set("ai", () => {
			const targets = trigger.targets || [];
			if (!targets.length) return true;
			for (const t of targets) {
				if (get.attitude(player, t) <= 0) return true;
			}
			return targets.some((t) => t.countCards("j") > 0 || t.getCards("he").some((c) => get.value(c, t) < 3));
		}).forResult();
	},
	async content(event, trigger, player) {
		trigger.set("qunyou_zhenxiang", true);
		if (trigger.targets?.length) {
			for (var target of trigger.targets.sortBySeat()) {
				await target.draw(1);
				await player.discardPlayerCard(target, "hej", [1, 1], true);
				await target.damage(1, "thunder");
			}
		} else {
			await player.draw(2);
		}
	},
	ai: {
		result: { player: 1 },
	},
	},
// === 制朝 ===
	qunyou_zhichao: {
		audio: 2,
		trigger: { player: "loseAfter", global: "loseAsyncAfter" },
		forced: true,
		filter(event, player) {
			return qunyou_zhichao_lostEquips(event, player).length > 0;
		},
		async content(event, trigger, player) {
			const tao = { name: "tao", isCard: true };
			const canTao = game.hasPlayer((target) => target.isDamaged());
			// ②「当前回合结束时移动装备」：需要有当前回合；本回合已选择过②（临时子技能还在）则不能再选。
			// 不按「此刻是否有可移动的装备」预判——该效果是延时的，回合后段可能出现可移动的装备牌
			const canMove = !!_status.currentPhase?.isIn() && !player.hasSkill("qunyou_zhichao_move");
			const choices = [];
			if (canTao) {
				choices.push("使用【桃】");
			}
			if (canMove) {
				choices.push("移动场上一张装备牌");
			}
			if (!choices.length) {
				return;
			}
			const result = await player
				.chooseControl(choices)
				.set("prompt", "制朝：请选择一项")
				// 只能选一项时，自动跳过选择环节
				.set("direct", choices.length == 1)
				.set("ai", () => {
					const me = get.player();
					// ①的【桃】是虚拟牌（不消耗手牌）：只有能救到友方（回复收益为正）时才用，
					// 否则宁可选②，避免给敌方回血
					const healable = game.hasPlayer((target) => target.isDamaged() && get.recoverEffect(target, me, me) > 0);
					if (choices.includes("使用【桃】") && healable) {
						return "使用【桃】";
					}
					if (choices.includes("移动场上一张装备牌")) {
						return "移动场上一张装备牌";
					}
					return "使用【桃】";
				})
				.forResult();
			if (result.control === "使用【桃】") {
				// 只能选一名受伤角色时，自动跳过选择环节
				const damaged = game.filterPlayer((target) => target.isDamaged());
				let target = damaged.length == 1 ? damaged[0] : null;
				if (!target) {
					const targetResult = await player
						.chooseTarget("制朝：选择【桃】的目标", true, (card, p, targetx) => targetx.isDamaged())
						.set("ai", (targetx) => get.recoverEffect(targetx, player, player))
						.forResult();
					if (!targetResult?.bool || !targetResult.targets?.length) {
						return;
					}
					target = targetResult.targets[0];
				}
				await player.useCard(tao, [target], false);
			} else if (result.control === "移动场上一张装备牌") {
				// 挂临时子技能：既是「本回合已选过②」的计时器（默认 expire 到本回合 phaseAfter），
				// 也是「回合结束时移动装备」这个待兑现状态的可见标记
				player.addTempSkill("qunyou_zhichao_move");
			}
		},
		subSkill: {
			move: {
				charlotte: true,
				mark: true,
				marktext: "朝",
				intro: { content: "本回合结束时，你移动场上一张装备牌" },
				// phaseEnd = 整回合所有阶段跑完后派发一次（不是"结束阶段"），符合"当前回合结束时"
				trigger: { global: "phaseEnd" },
				forced: true,
				popup: false,
				async content(event, trigger, player) {
					if (player.isIn() && player.canMoveCard(null, true)) {
						await player.moveCard(true).set("nojudge", true);
					}
				},
			},
		},
	},
// === 植党 ===
	qunyou_zhidang: {
		audio: 2,
		locked: true,
		forced: true,
		mod: {
			// 植党②：使用连接牌无距离无次数限制
			targetInRange(card, player, target, now) {
				if (get.is.connectedCard(card)) {
					return true;
				}
			},
			cardUsable(card, player, num) {
				if (get.is.connectedCard(card)) {
					return Infinity;
				}
			},
		},
		getLostConnected(event, current) {
			if (!event || !current?.isIn?.()) return [];
			const hasTag = (evt, card) =>
				!!evt?.gaintag_map?.[card.cardid]?.includes("visible_sxrm_connect_tag") ||
				!!get.is.connectedCard(card);
			if (event.name == "lose") {
				if (event.player != current || !Array.isArray(event.hs)) return [];
				return event.hs.filter((card) => hasTag(event, card));
			}
			const cards = [];
			const loseEvts = current.getHistory?.("lose", (evt) => evt.getParent() == event) || [];
			for (const evt of loseEvts) {
				for (const card of evt.hs || []) {
					if (hasTag(evt, card) && !cards.includes(card)) {
						cards.push(card);
					}
				}
			}
			return cards;
		},
		trigger: {
			// 植党①：使用牌时（原生"当你使用牌时"惯例：宗族流/垂灵/恋对均用 useCard）
			player: "useCard",
			// 植党③：一名角色失去连接牌（覆盖 useCard/discard 的 loseAfter 与 gain/loseAsync 等父级移动事件，
			// 且通过 evt.gaintag_map 读取失去前的连接标签，避免 _connect(firstDo) 清掉标志后漏判）
			global: ["loseAfter", "loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter", "gainAfter"],
		},
		filter(event, player) {
			if (!player.isIn()) return false;
			if (event.name == "useCard") {
				// "连接你与此牌目标"需要你以外的目标作连接对象：无目标牌（闪/无懈/装备等）与纯自目标牌（桃等）不触发
				if (!(event.targets || []).some((current) => current != player)) return false;
				return [player, ...(event.targets || [])].some((current) => {
					return current.isIn() && current.countCards("h", (card) => !get.is.connectedCard(card)) > 0;
				});
			}
			return game.hasPlayer((current) => {
				const lost = lib.skill.qunyou_zhidang.getLostConnected(event, current);
				if (!lost.length) return false;
				return current == player || current.countCards("h") == 0;
			});
		},
		async content(event, trigger, player) {
			if (event.triggername == "useCard") {
				// 植党①：连接你与此牌目标各一张未连接的手牌（你替每名角色选，姻谋/宿伍同款）
				const connects = new Map();
				for (const current of [player, ...(trigger.targets || [])].sortBySeat().toUniqued()) {
					if (!current.isIn()) continue;
					const cards = current.getCards("h", (card) => !get.is.connectedCard(card));
					if (!cards.length) continue;
					const result =
						cards.length == 1
							? { bool: true, links: cards }
							: await player
									.choosePlayerCard(current, "h", true)
									.set("filterButton", (button) => !get.is.connectedCard(button.link))
									.set("ai", (button) => {
										const { player: me, target: owner } = get.event();
										const val = get.value(button.link, owner);
										return owner == me || get.attitude(me, owner) > 0 ? -val : val;
									})
									.forResult();
					if (result?.bool && result.links?.length) {
						connects.set(current, result.links);
					}
				}
				for (const [current, cards] of connects) {
					await current.connectCards(cards);
				}
			} else {
				// 植党③：两个"若"均按失去连接牌当时的状态独立判断
				for (const loser of game.filterPlayer().sortBySeat(player)) {
					const lost = lib.skill.qunyou_zhidang.getLostConnected(trigger, loser);
					if (!lost.length) continue;
					const hadNoHand = loser.countCards("h") == 0;
					if (loser == player) {
						await player.draw(lost.length);
					}
					if (hadNoHand) {
						if (player.hasSkill("qunyou_fashu")) {
							if (typeof player.refreshSkill == "function") {
								player.refreshSkill("qunyou_fashu");
							} else {
								delete player.getStat("skill").qunyou_fashu;
								delete player.getStat("triggerSkill").qunyou_fashu;
							}
							game.log(player, "重置了技能", "#g【" + get.translation("qunyou_fashu") + "】");
						}
						if (loser.isIn()) {
							await loser.damage(player, 1, "fire");
						}
					}
				}
			}
		},
	},
// === 织宫 ===
	// ==================== 织宫：回合结束时把弃牌堆黑非基本牌当铁索连环 ====================
	// 描述：一名其他角色回合结束时，你可将本回合进入弃牌堆的一张黑色非基本牌当【铁索连环】
	//       对你与其使用；以此法横置的角色摸一张牌，且若你与其攻击范围均包含的角色均横置，
	//       你可使用该黑色牌。
	//
	// 关键实现点：
	//  · 时机 phaseEnd（回合大阶段结束）。"本回合进入弃牌堆"用 get.discarded() 取
	//    （汇总本回合所有 cardsDiscard / 入弃牌堆事件），再用 filterInD("d") 只保留
	//    **当前仍在弃牌堆**的牌 —— 已被拿走的牌不算（对齐 dcyuanrong 圆融的取牌法）。
	//  · 材料牌在**弃牌堆**里，不在手牌，所以选牌必须用 `chooseButton` + 区域牌（对齐圆融），
	//    不能用 `chooseCard(position)`。
	//  · 「当【铁索连环】对你与其使用」：铁索对已横置者的效果是**重置**，故本题要让
	//    "以此法横置的角色摸一张牌" 精确 —— 先记下使用前就横置的人，摸牌只发给
	//    **使用后由正变横**的角色。
	//  · 「该黑色牌」= 就用刚才那张材料牌，按它**原本的牌名**使用。
	qunyou_zhigong: {
		audio: 2,
		// 本回合进入弃牌堆、且当前仍在弃牌堆的牌
		discardedThisTurn() {
			return get.discarded().filterInD("d");
		},
		// 可作为本题材料的牌：黑色 + 非基本
		validCards() {
			return get.info("qunyou_zhigong")
				.discardedThisTurn()
				.filter(card => get.color(card) == "black" && get.type(card) != "basic");
		},
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			// 「一名其他角色回合结束时」——排除自己的回合
			if (event.player == player || !event.player?.isIn() || !player.isIn()) {
				return false;
			}
			return get.info("qunyou_zhigong").validCards().length > 0;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const cards = get.info("qunyou_zhigong").validCards();
			if (!cards.length || !target?.isIn()) {
				return;
			}
			// 选材料牌（弃牌堆里的牌 → 用 chooseButton + 区域）
			const result = await player
				.chooseButton(
					[
						`###织宫：将本回合进入弃牌堆的一张黑色非基本牌当【铁索连环】对你与${get.translation(target)}使用###弃牌堆`,
						cards,
					],
					true
				)
				.set("ai", button => 6 - get.value(button.link))
				.forResult();
			if (!result?.bool || !result.links?.length) {
				return;
			}
			const material = result.links[0];
			// ⚠️ 牌没有 isIn()（那是玩家的方法）！牌的"还在不在"要用 get.position(card, true)，
			// 牌自己的方法只有 isInPile() / hasPosition()。写成 material.isIn() 会直接 TypeError。
			if (!material || get.position(material, true) != "d") {
				return;
			}
			const linkTargets = [player, target].filter(current => current.isIn());
			if (linkTargets.length < 2) {
				return;
			}
			// 使用前就横置的人（铁索对他们只会"重置"，不属于"以此法横置"）
			const wasLinked = new Set(linkTargets.filter(current => current.isLinked()));
			const vcard = get.autoViewAs({ name: "tiesuo" }, [material]);
			// 不要在这里再 player.logSkill：触发技激活时引擎已自动记一次「发动了【织宫】」，
			// 而 useCard(..., "qunyou_zhigong") 内部还会记一次「使用了铁索连环」。
			// 再手动 logSkill 会变成三行重复日志（对齐官方 yingbian/skill.js:4629 的写法）。
			await player.useCard(vcard, [material], linkTargets, "qunyou_zhigong");
			// 「以此法横置的角色摸一张牌」= 因本次使用而由正变横的角色
			const newlyLinked = linkTargets.filter(current => current.isIn() && current.isLinked() && !wasLinked.has(current));
			for (const current of newlyLinked) {
				await current.draw();
			}
			// 追加项：若"你与其攻击范围均包含的角色"全部横置，你可使用该黑色牌（原牌名）
			const covered = game.filterPlayer(current => current.isIn() && player.inRange(current) && target.inRange(current));
			if (!covered.length || !covered.every(current => current.isLinked())) {
				return;
			}
			if (!material || get.position(material, true) != "d") {
				return;
			}
			// ⚠️ 这里是「**使用**该黑色牌」（用实体牌本身），不是「视为使用」！
			// 必须把**实体卡牌对象 material 直接**传给 chooseUseTarget / hasUseTarget。
			// 写成 `get.autoViewAs({ name: material.name }, [material])` 会生成 VCard
			//（get.itemtype 返回 "vcard"），引擎走「视为使用」路径 → 日志显示「视为使用」，
			// 且丢失原牌的实体属性（装备牌的装备流程、延时锦囊进判定区等都会走错分支）。
			// 传实体牌时 chooseUseTarget 内部 get.itemtype(card) == "card"，
			// 不会包 vcard，最终走 player.useCard(material, targets, [material])。（范例 clan.js:5456）
			if (!player.hasUseTarget(material)) {
				return;
			}
			await player.chooseUseTarget(material, get.translation(material) + "：织宫", false);
		},
		ai: { threaten: 1.6 },
	},
// === 纸虎 ===
	qunyou_zhihu: {
		audio: 2,
		forced: true,
		locked: true,
		mark: true,
		marktext: "虎",
		storage(player) {
			return qunyou_zhihu_storage(player);
		},
		intro: {
			content(storage, player) {
				return [
					`固定状态：${lib.qunyou_zhihu_modeText(player)}`,
					`全场手牌排序：${lib.qunyou_zhihu_handCountsText()}`,
					`本轮未造成伤害牌数：${lib.qunyou_zhihu_storage(player).count || 0}`,
				].join("<br>");
			},
		},
		init(player) {
			qunyou_zhihu_storage(player);
		},
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			return !!event.card && qunyou_zhihu_noDamage(player, event);
		},
		async content(event, trigger, player) {
			const storage = lib.qunyou_zhihu_storage(player);
			storage.count = (storage.count || 0) + 1;
			player.markSkill("qunyou_zhihu");
			const index = storage.count;
			const list = lib.qunyou_zhihu_handCounts();
			const rankValue = list[Math.max(0, Math.min(list.length - 1, index - 1))] ?? 0;
			const rankChoice = `恒为第${get.cnNumber(index)}大（${rankValue}张）`;
			const choices = ["恒为1张", rankChoice];
			const result = await player
				.chooseControl(choices)
				.set("prompt", `纸虎：请选择令手牌数永久恒为的一项`)
				.set("ai", () => {
					const player = get.player();
					const current = player.countCards("h");
					const rankValue = get.event().rankValue;
					const rankChoice = get.event().rankChoice;
					if (rankValue > current && rankValue >= 2) {
						return rankChoice;
					}
					return "恒为1张";
				})
				.set("rankChoice", rankChoice)
				.set("rankValue", rankValue)
				.forResult();
			if (!result?.control) {
				return;
			}
			if (result.control === "恒为1张") {
				storage.mode = "one";
				storage.index = 1;
			} else {
				storage.mode = "rank";
				storage.index = index;
			}
			player.markSkill("qunyou_zhihu");
			await lib.qunyou_zhihu_sync(player);
		},
		group: ["qunyou_zhihu_round", "qunyou_zhihu_sync"],
		subSkill: {
			round: {
				charlotte: true,
				trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					lib.skill.qunyou_zhihu.storage(player).count = 0;
					player.markSkill("qunyou_zhihu");
				},
				sub: true,
			},
			sync: {
				charlotte: true,
				trigger: {
					player: ["gainAfter", "loseAfter"],
					global: [
						"equipAfter",
						"addJudgeAfter",
						"gainAfter",
						"loseAsyncAfter",
						"addToExpansionAfter",
						"cardsDiscardAfter",
						"dieAfter",
						"changeHpAfter",
					],
				},
				forced: true,
				popup: false,
				filter(event, player) {
					const storage = qunyou_zhihu_storage(player);
					return !!storage.mode && !storage.syncing;
				},
				async content(event, trigger, player) {
					await lib.qunyou_zhihu_sync(player);
				},
				sub: true,
			},
		},
		onremove(player) {
			delete player.storage.qunyou_zhihu;
		},
	},
// === 知天 ===
	qunyou_zhitian: {
		audio: 2,
		trigger: {
			player: "useCardToPlayered",
			target: "useCardToTargeted",
		},
		direct: true,
		filter(event, player) {
			return qunyou_zhitian_isDamageUnique(event, player);
		},
		async content(event, trigger, player) {
			const executor = lib.qunyou_zhitian_getExecutor(trigger, player);
			if (!executor?.isIn() || !executor.countCards("he")) {
				return;
			}
			const promptTarget = executor === player ? "你" : get.translation(executor);
			const result = await player
				.chooseBool(get.prompt("qunyou_zhitian"), `令${promptTarget}发动“天命”（改为手牌数唯一最小的其他角色也可如此做）`)
				.set("ai", () => get.attitude(get.player(), executor) > 0)
				.forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_zhitian", executor);
			await lib.qunyou_zhitian_execute(executor, "qunyou_zhitian");
		},
	},
// === 振锋 ===
// 每轮限一次，其他角色摸牌后，你可重铸至多等量张牌并展示其所摸牌，
// 然后你依次将被重铸牌中与其展示颜色相同的牌当做【决斗】对其使用。
// 「至多等量」= 上限是对方本次所摸牌数 N，可以少选（不能多选）；selectCard 是 [1, min(N, 可重铸牌数)]，
// 可重铸牌一张都没有才不满足发动条件。
// 「重铸」用引擎的 player.recast(cards)（player.js:1580-1619）：默认把牌放进弃牌堆
// （recastingLose → loseToDiscardpile，:1596-1600）再摸等量张（recastingGain → draw(cards.length)，:1608-1612）。
// 选牌用 chooseCard 而不是 chooseToDiscard——后者会直接弃置，重铸要在 content 里自己调 recast。
// 原生同款：clan.js:5172-5183（chooseCard → recast(result.cards)）。
// 「每轮限一次」不用引擎 round 字段：酣战③会给本轮额度+1（player.js:3004 / lib/index.js:10852
// 的 round 判定是死的 round - (roundNumber - _roundcount)），额度要能加就自己记次数。
qunyou_zhenfeng: {
	audio: 2,
	trigger: { global: "drawAfter" },
	filter(event, player) {
		// 只响应其他角色；摸到的牌在 event.result.cards（content.js:10072-10075）
		if (event.player === player || !player.isIn()) return false;
		const cards = event.result?.cards;
		if (!Array.isArray(cards) || !cards.length) return false;
		// 至少有一张可重铸的牌（canRecast → lib.filter.cardRecastable，lib/index.js:10692-10711）
		if (!player.countCards("he", (card) => player.canRecast(card))) return false;
		return lib.skill.qunyou_zhenfeng.getUsed(player) < lib.skill.qunyou_zhenfeng.getLimit(player);
	},
	getUsed(player) {
		return player.storage.qunyou_zhenfeng_used || 0;
	},
	getLimit(player) {
		return 1 + (player.storage.qunyou_zhenfeng_bonus || 0);
	},
	async cost(event, trigger, player) {
		const drawn = trigger.result.cards.slice(0);
		// 「至多等量」= 上限为对方所摸张数，可少选
		const num = drawn.length;
		// 实际可重铸张数（不足时上限跟着降，避免弹窗无解）
		const maxNum = Math.min(num, player.countCards("he", (card) => player.canRecast(card)));
		// 展示牌的颜色集合（引擎数组方法名是 toUniqued，没有 toUnique；noname/init/polyfill.js:430）
		const colors = drawn.map((c) => get.color(c)).toUniqued();
		// 选要重铸的牌：chooseCard（不直接弃置），真正的重铸在 content 里做。
		// 不传 forced：本技能是"你可以"，取消按钮即放弃发动。
		const result = await player
			.chooseCard(get.prompt("qunyou_zhenfeng"), [1, maxNum], "he", (card, player2) => player2.canRecast(card))
			.set("prompt2", `重铸至多${get.cnNumber(num)}张牌，然后展示${get.translation(trigger.player)}所摸的${get.cnNumber(num)}张牌，将重铸牌中与其颜色相同的牌当【决斗】对其使用`)
			.set("ai", (card) => {
				// 颜色对得上展示牌才有意义；对不上给低分（仍可被选来凑数）
				const match = colors.includes(get.color(card));
				return (match ? 4 : 0) + 6 - get.value(card);
			})
			.forResult();
		if (!result?.bool || !result.cards?.length) {
			return void (event.result = { bool: false });
		}
		event.result = { bool: true, cards: result.cards, cost_data: { drawn } };
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		const recasted = event.cards.slice(0);
		const drawn = event.cost_data.drawn;
		// 消耗本轮次数（酣战③可加额度）：用 addTempSkill(roundStart) + addMark 记账，
		// 与同文件〖众矢〗qunyou_zhongshi_used 同款（mark 的数字角标来自 storage 的数值）
		player.addTempSkill("qunyou_zhenfeng_used", "roundStart");
		player.addMark("qunyou_zhenfeng_used", 1, false);
		player.logSkill("qunyou_zhenfeng", target);
		// 重铸：牌进弃牌堆并摸等量张（player.recast，player.js:1580-1619）
		await player.recast(recasted);
		if (!player.isIn() || !target.isIn()) return;
		// 公开展示其所摸牌（全场可见）
		await target.showCards(drawn, `${get.translation(player)}发动了【振锋】`);
		if (!target.isIn()) return;
		// 重铸牌逐张比对颜色，颜色相同的当【决斗】对其使用
		const colors = drawn.map((card) => get.color(card)).toUniqued();
		const matches = recasted.filter((card) => colors.includes(get.color(card)));
		for (const card of matches) {
			if (!player.isIn() || !target.isIn()) break;
			// 该牌可能已被其他效果移出弃牌堆（洗牌/获得等），不在弃牌堆就跳过
			if (get.position(card) !== "d") continue;
			const vcard = get.autoViewAs({ name: "juedou", isCard: true }, [card]);
			if (!player.canUse(vcard, target, false)) continue;
			await player.useCard(vcard, [card], target, "qunyou_zhenfeng");
		}
	},
	subSkill: {
		used: {
			charlotte: true,
			onremove: true,
			mark: true,
			marktext: "锋",
			intro: {
				markcount(storage) {
					return storage;
				},
				content(storage, player) {
					const skill = lib.skill.qunyou_zhenfeng;
					return `本轮已发动${get.cnNumber(storage || 0)}次，上限${get.cnNumber(skill.getLimit(player))}次`;
				},
			},
		},
		// 每轮开始时重置次数与酣战加的额度（临时技能自身也会在 roundStart 移除）
		reset: {
			charlotte: true,
			forced: true,
			popup: false,
			trigger: { global: "roundStart" },
			content(event, trigger, player) {
				delete player.storage.qunyou_zhenfeng_used;
				delete player.storage.qunyou_zhenfeng_bonus;
				player.unmarkSkill("qunyou_zhenfeng_used");
			},
		},
	},
	group: ["qunyou_zhenfeng_reset"],
},
// === 酣战 ===
// 当你造成过伤害的阶段结束后，你可执行此阶段你造成伤害次数项：
// 1.摸三张牌；2.当前回合角色执行一个摸牌阶段；3.本轮"振锋"次数+1。
// 「阶段结束后」= 各子阶段 **After**（不是 End）：
//   · End 阶段：所有角色的该阶段 End 触发按座次依次结算，酣战会排在座次靠前的自己身上，
//     导致座次靠后的角色（如〖愁诉〗）随后摸牌再触发〖振锋〗时，本阶段的振锋额度已被用掉/收益落空。
//   · After 阶段：该阶段事件彻底结算完（所有角色的 End 都跑完）之后才派发，酣战天然排在最后。
//   引擎依据：GameEvent.loop()（gameEvent.js:212-257）对**每个**事件自动派发
//   Before(:227) → Begin(:229) → content → End(:247) → After(:249)，所以 `phaseXxxAfter` 是真实时机；
//   After 在 `next.forResult()` 之前跑完，此时 `phase.num` 尚未自增（content.js:4302），
//   下面「插入一个额外摸牌阶段」的 splice(num+1) 仍然正确。
//   phaseEnd 是整回合跑完派发一次（TRIGGER_REFERENCE.md:25,46），不要和这里的子阶段混用。
qunyou_hanzhan: {
	audio: 2,
	trigger: {
		global: [
			"phaseZhunbeiAfter",
			"phaseJudgeAfter",
			"phaseDrawAfter",
			"phaseUseAfter",
			"phaseDiscardAfter",
			"phaseJieshuAfter",
		],
	},
	direct: true,
	filter(event, player) {
		if (!player.isIn()) return false;
		return lib.skill.qunyou_hanzhan.getDamageCount(player, event) > 0;
	},
	// 本阶段你造成的伤害事件数（每次伤害算1，不按伤害值叠加）
	getDamageCount(player, trigger) {
		const phase = trigger.getParent("phase");
		if (phase?.name !== "phase") return 0;
		return player.getHistory("sourceDamage", (evt) => {
			// 伤害必须发生在本阶段事件之内：用事件对象身份比对（同一 phase 里可能插入过额外的同名阶段）。
			// ⚠️ getParent 未命中返回 {}（真值），所以只能比身份，不能当布尔用。
			if (evt.getParent("phase") !== phase) return false;
			return evt.getParent(trigger.name) === trigger;
		}).length;
	},
	async content(event, trigger, player) {
		const num = lib.skill.qunyou_hanzhan.getDamageCount(player, trigger);
		if (num <= 0) return;
		// "你可执行…"：先问是否发动（direct 跳过 cost，所以询问写在 content 开头）
		const confirm = await player
			.chooseBool(get.prompt("qunyou_hanzhan"), `执行${get.cnNumber(num)}项：⒈摸三张牌；⒉令当前回合角色执行一个摸牌阶段${player.hasSkill("qunyou_zhenfeng") ? "；⒊本轮〖振锋〗次数+1" : ""}`)
			.set("ai", () => true)
			.forResult();
		if (!confirm?.bool) return;
		player.logSkill("qunyou_hanzhan");
		// 逐项询问：可重复选同一项（按设计确认），共 num 次
		for (let i = 0; i < num; i++) {
			if (!player.isIn()) return;
			const choices = ["摸三张牌", "令当前回合角色执行一个摸牌阶段"];
			// ③ 本轮振锋次数+1：需要有振锋才有意义（没有该技能就不给这个选项）
			if (player.hasSkill("qunyou_zhenfeng")) {
				choices.push("本轮〖振锋〗次数+1");
			}
			const result = await player
				.chooseControl(choices)
				.set("prompt", `酣战：请选择第${get.cnNumber(i + 1)}项（共${get.cnNumber(num)}项）`)
				.set("direct", choices.length == 1)
				.set("ai", () => {
					const me = get.player();
					// 缺牌先摸牌；已用过振锋且还有额度需求则攒额度；否则摸牌
					if (me.countCards("h") < 2) return "摸三张牌";
					if (choices.includes("本轮〖振锋〗次数+1") && me.storage.qunyou_zhenfeng_used > 0) {
						return "本轮〖振锋〗次数+1";
					}
					return "摸三张牌";
				})
				.forResult();
			if (!result?.control || result.control == "cancel2") {
				return;
			}
			if (result.control == "摸三张牌") {
				await player.draw(3);
			} else if (result.control == "令当前回合角色执行一个摸牌阶段") {
				const current = _status.currentPhase;
				if (!current?.isIn()) continue;
				// 往当前回合的 phaseList 里插入一个摸牌阶段（千嶂/涉猎同款，clan.js:340-343）
				const evt = trigger.getParent("phase", true, true);
				if (evt?.phaseList && typeof evt.num == "number") {
					evt.phaseList.splice(evt.num + 1, 0, "phaseDraw|qunyou_hanzhan");
				}
			} else if (result.control == "本轮〖振锋〗次数+1") {
				player.storage.qunyou_zhenfeng_bonus = (player.storage.qunyou_zhenfeng_bonus || 0) + 1;
				if (player.hasSkill("qunyou_zhenfeng_used")) {
					player.markSkill("qunyou_zhenfeng_used");
				}
			}
		}
	},
},
// === 率土 ===
// 若你不是本回合失去牌唯一最多的角色，当你失去牌后，你可以摸一张牌并可以使用一张牌。
qunyou_shuaitu: {
	audio: 2,
	// loseAsync 事件本身没有 player 字段，批量失去必须用 global 收
	trigger: { player: "loseAfter", global: "loseAsyncAfter" },
	// 本次事件里该玩家失去的牌。
	// lose 事件直读 hs/es/js/ss（content.js:11063-11067 无条件赋值；getlx:false 时 getl 返回空 map，红线 13）；
	// loseAsync 事件的 hs/es 挂在子 lose 上，只能用 getl 汇总（game/index.js:970-1003）。
	getLostCards(player, event) {
		if (event.name == "loseAsync") {
			const map = event.getl(player);
			return [...(map?.hs || []), ...(map?.es || []), ...(map?.js || []), ...(map?.ss || [])];
		}
		return [...(event.hs || []), ...(event.es || []), ...(event.js || []), ...(event.ss || [])];
	},
	// 本回合某角色失去的牌数
	// 用不带 filter 的重载直接拿真数组（player.js:11889-11890），再走普通数组方法。
	getTurnLostCount(player) {
		const list = player.getHistory("lose");
		if (!Array.isArray(list)) return 0;
		return list.reduce(
			(sum, evt) => sum + (evt.hs?.length || 0) + (evt.es?.length || 0) + (evt.js?.length || 0) + (evt.ss?.length || 0),
			0
		);
	},
	filter(event, player) {
		if (!player.isIn()) return false;
		// 批量失去的每个子 lose 统一交给 loseAsyncAfter，避免同一次失去触发两次
		if (event.name == "lose" && event.getParent("loseAsync")?.name == "loseAsync") return false;
		const skill = lib.skill.qunyou_shuaitu;
		const lost = skill.getLostCards(player, event);
		if (!lost.length) return false;
		// “本回合失去牌唯一最多”者不能发动：并列最多仍可发动。
		// 口径：判定时**排除本次正在失去的这批牌**（只扣自己），即看“在这次失去之前”你是不是唯一最多。
		// 否则自己回合弃牌阶段一弃牌，自己必然是全场唯一最多 → 永远不触发。
		let max = -1;
		let tops = [];
		// 含已阵亡角色：其本回合失去的牌同样计入统计
		for (const cur of game.players.concat(game.dead || [])) {
			let num = skill.getTurnLostCount(cur);
			if (cur === player) num = Math.max(0, num - lost.length);
			if (num > max) {
				max = num;
				tops = [cur];
			} else if (num == max) {
				tops.push(cur);
			}
		}
		return !(tops.length == 1 && tops[0] == player);
	},
	async cost(event, trigger, player) {
		// 描述里只有一个“可以”，询问是否发动；效果固定为摸一张牌并可以使用一张牌
		const result = await player
			.chooseBool(get.prompt("qunyou_shuaitu"), "摸一张牌，然后可以使用一张牌")
			.set("ai", () => true)
			.forResult();
		event.result = { bool: !!result?.bool };
	},
	async content(event, trigger, player) {
		await player.draw(1);
		if (!player.isIn()) return;
		await player.chooseToUse("率土：使用一张牌").forResult();
	},
},
// === 众矢 ===
qunyou_zhongshi: {
	audio: 2,
	shiwuSkill: true,
	categories: () => ["奋武技"],
	trigger: { global: "discardAfter" },
	forced: true,
	filter(event, player) {
		if (event.player === player) return false;
		if (!event.cards || event.cards.length < 2) return false;
		const used = player.countMark("qunyou_zhongshi_used") || 0;
		const allowed = Math.min(5,
			player.getRoundHistory("damage")
				.concat(player.getRoundHistory("sourceDamage"))
				.reduce((sum, evt) => sum + evt.num, 0) + 1
		);
		return used < allowed;
	},
	async content(event, trigger, player) {
		player.addTempSkill("qunyou_zhongshi_used", "roundStart");
		player.addMark("qunyou_zhongshi_used", 1, false);
		var count = trigger.cards.length;
		var target = trigger.player;
		await player.draw(count);
		await target.draw(count);
		var targetName = get.translation(player);
		var choice = await target.chooseControl(
			"令攻击范围内含有" + targetName + "的角色依次可以对" + targetName + "使用一张伤害牌",
			"令" + targetName + "失去一点体力"
		).set("prompt", "众矢：请选择对" + targetName + "的处理方式")
			.set("ai", (function(_owner) {
				return function(event, player) {
					const att = get.attitude(player, _owner);
					if (att > 0) {
						return 1; // 友方只会让主人失去1点体力，而不是号召全场攻击他
					}
					const count = game.filterPlayer(function(p) {
						if (p === _owner || !p.inRange(_owner)) {
							return false;
						}
						return p.getCards("h").some(function(c) {
							return get.tag(c, "damage") >= 1 && p.canUse(c, _owner);
						});
					}).length;
					return count <= 2 ? 1 : 0;
				};
			})(player))
			.forResult();
		if (choice.control.indexOf("使用一张伤害牌") !== -1) {
			var inRange = game.filterPlayer(function(p) {
				return p !== player && p.inRange(player);
			}).sortBySeat();
			for (var i = 0; i < inRange.length; i++) {
				var chara = inRange[i];
				if (!chara.isIn()) continue;
				var hasCard = chara.getCards("h").some(function(c) {
					return get.tag(c, "damage") >= 1 && chara.canUse(c, player);
				});
				if (!hasCard) continue;
				await chara.chooseToUse(
					"众矢：是否对" + get.translation(player) + "使用一张伤害牌？",
					(function(_chara, _player) {
						return function(card) {
							return get.tag(card, "damage") >= 1 && _chara.canUse(card, _player);
						};
					})(chara, player),
					player,
					-1
				);
			}
		} else {
			await player.loseHp(1);
		}
	},
	subSkill: {
		used: {
			charlotte: true,
			onremove: true,
			intro: { content: "本轮已发动#次【众矢】" },
		},
	},
},
// === 忠炎 ===
	qunyou_zhongyan: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "orange",
		logTarget: "player",
		trigger: { global: "useCard1" },
		filter(event, player) {
			if (_status.dying.length) return false;
			if (!event.targets?.length) return false;
			const color = get.color(event.card);
			return color == "red" || color == "black";
		},
		async cost(event, trigger, player) {
			const name = get.color(trigger.card) == "red" ? "火攻" : "过河拆桥";
			event.result = await player
				.chooseBool(get.prompt2("qunyou_zhongyan"), `令此牌视为【${name}】`)
				// 限定技仅对敌人使用:把敌人使用的牌改成【火攻】/【过河拆桥】;使用者非敌人(队友/自己)不烧
				.set("ai", () => get.attitude(player, trigger.player) < 0)
				.forResult();
		},
		async content(event, trigger, player) {
			player.awakenSkill("qunyou_zhongyan");
			const color = get.color(trigger.card);
			trigger.card = get.autoViewAs({ name: color == "red" ? "huogong" : "guohe", isCard: true }, trigger.cards);
			player.storage.qunyou_zhongyan_use = trigger;
			player.addSkill("qunyou_zhongyan_discard");
			player.addTempSkill("qunyou_zhongyan_clear", { global: "phaseAfter" });
		},
		subSkill: {
			discard: {
				charlotte: true,
				trigger: { global: "useCardAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					const use = player.storage.qunyou_zhongyan_use;
					return !!use && event === use;
				},
				async content(event, trigger, player) {
					player.removeSkill("qunyou_zhongyan_discard");
					delete player.storage.qunyou_zhongyan_use;
					const cards = game.players.reduce((list, target) => {
						const history = target.getHistory("lose", evt => {
							if (evt.type != "discard" || evt.getlx === false) return false;
							let e = evt;
							let depth = 0;
							while (e && depth < 12) {
								if (e === trigger) return true;
								e = e.parent;
								depth++;
							}
							return false;
						});
						if (!history.length) {
							return list;
						}
						return list.addArray(history.reduce((listx, evt) => [...listx, ...evt.cards], []));
					}, []);
					const discarded = cards.filterInD("d");
					if (!discarded.length) {
						return;
					}
					const result = await player
						.chooseControl(["获得此牌", "置于牌堆顶"], "cancel2")
						.set("prompt", "忠炎：处理因此被弃置的牌")
						.set("ai", () => {
							// 有价值的牌收下；普通牌控顶（牌堆顶后摸到，可影响下家）
							const p = get.player();
							const values = discarded.map((card) => get.value(card, p));
							const best = Math.max(...values);
							const total = values.reduce((a, b) => a + b, 0);
							const equip = discarded.some((card) => get.type(card) == "equip" && get.equipValue(card, p) >= 6);
							return best >= 6 || total >= 10 || equip ? 0 : 1;
						})
						.forResult();
					if (result.control == "获得此牌") {
						await player.gain(discarded, "gain2");
					} else if (result.control == "置于牌堆顶") {
						await game.cardsGotoPile(discarded, "insert");
					}
				},
				sub: true,
				sourceSkill: "qunyou_zhongyan",
			},
			clear: {
				charlotte: true,
				onremove(player) {
					player.removeSkill("qunyou_zhongyan_discard");
					delete player.storage.qunyou_zhongyan_use;
				},
				sub: true,
				sourceSkill: "qunyou_zhongyan",
			},
		},
	},
// === 骤劫 ===
qunyou_zhoujie: {
    audio: 2,
    enable: "phaseUse",
    limited: true,
	ai: {
		order: 5,
		result: { player: 1 },
	},
    filter(event, player) {
        const range = player.getAttackRange();
        if (range <= 0) return false;
        return game.hasPlayer(current =>
            current !== player && current.isIn() &&
            player.inRange(current) &&
            current.countGainableCards(player, "hej") > 0
        );
    },
    async content(event, trigger, player) {
        player.awakenSkill(event.name);
        const range = player.getAttackRange();
        let remaining = range;
        while (remaining > 0) {
            const available = game.filterPlayer(current =>
                current !== player && current.isIn() &&
                player.inRange(current) &&
                current.countGainableCards(player, "hej") > 0
            );
            if (!available.length) break;
            const targetResult = await player.chooseTarget(
                `骤劫：选择要获得牌的角色（剩余${remaining}张）`,
                true,
                (card, p, t) => t !== player && available.includes(t)
            ).set("ai", target => get.attitude(player, target) <= 0 ? 1 : 0).forResult();
            if (!targetResult.bool) break;
            const target = targetResult.targets[0];
            const maxCards = Math.min(remaining, target.countGainableCards(player, "hej"));
            const gainResult = await player.choosePlayerCard(
                target, "hej", true, [1, maxCards]
            ).set("prompt", `骤劫：选择要获得的牌（至多${maxCards}张）`)
             .set("ai", (button) => get.value(button.link, target))
             .forResult();
            if (!gainResult.bool || !gainResult.cards?.length) break;
            await player.gain(gainResult.cards, target, "give");
            remaining -= gainResult.cards.length;
        }
    },
},
// === 妯娌 ===
	qunyou_zhouli: {
		audio: 2,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return storage ? "当前为阴状态：结束阶段，你可亮出牌堆底的一张牌并获得之。" : "当前为阳状态：准备阶段，你可亮出牌堆顶的一张牌并使用之。";
			},
		},
		trigger: {
			player: ["phaseZhunbeiBegin", "phaseJieshuBegin"],
		},
		direct: true,
		// 时机名是 filter 的第 3 个形参（noname/library/index.js:10837）；
		// 第一参是宿主事件 phaseZhunbei / phaseJieshu，没有 triggername
		filter(event, player, name) {
			if (name === "phaseZhunbeiBegin") {
				return !player.storage.qunyou_zhouli && ui.cardPile.childElementCount > 0;
			}
			return !!player.storage.qunyou_zhouli && ui.cardPile.childElementCount > 0;
		},
		async content(event, trigger, player) {
			const yin = !!player.storage.qunyou_zhouli;
			const prompt = yin ? "亮出牌堆底的一张牌并获得之" : "亮出牌堆顶的一张牌并使用之";
			const result = await player.chooseBool(get.prompt("qunyou_zhouli"), prompt).set("ai", () => true).forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_zhouli");
			await lib.qunyou_zhouli_activate(player, "qunyou_zhouli");
		},
	},
// === 周旋 ===
	qunyou_zhouxuan: {
		audio: 2,
		zhuanhuanji: true,
		mark: true,
		marktext: "☯",
		intro: {
			content(storage) {
				return storage
					? "阴：你使用装备牌或牌名字数不小于体力值的牌后，摸一半的手牌。"
					: "阳：你使用装备牌或牌名字数不小于体力值的牌后，弃一半的手牌。";
			},
		},
		trigger: { player: "useCardAfter" },
		forced: true,
		filter(event, player) {
			if (get.type2(event.card) === "equip") return true;
			return qunyou_cardNameLength(event.card, player) >= player.hp;
		},
		async content(event, trigger, player) {
			if (player.storage.qunyou_zhouxuan) {
				const half = Math.ceil(player.countCards("h") / 2);
				if (half <= 0) return;
				await player.draw(half);
			} else {
				const half = Math.floor(player.countCards("h") / 2);
				if (half <= 0) return;
				await player.chooseToDiscard("h", true, half);
			}
			const myCount = player.countCards("h");
			const allCounts = game.players.map(p => p.countCards("h"));
			const isMax = allCounts.every(c => myCount >= c);
			const isMin = allCounts.every(c => myCount <= c);
			if (isMax || isMin) {
				const result = await player
					.chooseTarget("周旋：对一名角色造成1点伤害", true)
					.set("ai", (target) => get.damageEffect(target, player, player))
					.forResult();
				if (result.bool) {
					await result.targets[0].damage(1, player);
				}
			}
			player.changeZhuanhuanji("qunyou_zhouxuan");
		},
	},
// === 逐辉 ===
	/*
	// === 分辙 ===
	qunyou_fenzhe: {
		audio: 2,
		mark: true,
		marktext: "辙",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_fenzhe)) {
				player.storage.qunyou_fenzhe = 0;
			}
		},
		intro: {
			content(storage, player) {
				const idx = Number.isInteger(storage) ? storage : 0;
				return `当前发动时机：${qunyouPhaseNames[idx]}阶段开始时`;
			},
		},
		trigger: { player: ["phaseZhunbeiBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin", "phaseJieshuBegin"] },
		filter(event, player) {
			return qunyouPhaseIndex(event) === player.storage.qunyou_fenzhe;
		},
		mod: {
			// 手牌上限减少至0（每次发动重新设为0，此后一直为0）
			maxHandcard(player) {
				if (player.storage.qunyou_fenzhe_zero) {
					return 0;
				}
			},
		},
		ai: {
			result: {
				player(player2) {
					// 没有值得调虎离山的敌人时不发动（发动必吃手牌上限0）
					return game.hasPlayer(current => current != player2 && get.attitude(player2, current) < 0) ? 1 : -1;
				},
			},
		},
		async content(event, trigger, player) {
			player.storage.qunyou_fenzhe_zero = true;
			const cur = player.storage.qunyou_fenzhe;
			// 选项"数字.阶段名"：0=不移动，可后移至本回合结束阶段开始时；只剩0时跳过选择
			const options = [];
			for (let i = cur; i <= 4; i++) {
				options.push(`${i}.${qunyouPhaseNames[i]}阶段`);
			}
			let choice;
			if (options.length == 1) {
				choice = options[0];
			} else {
				const result = await player
					.chooseControl(options)
					.set("prompt", "分辙：选择此技能下次发动的时机")
					.set("ai", () => {
						// 一般只后移1或2个阶段（限制一至两个敌人），不多移
						const enemies = game.countPlayer(current => current != player && get.attitude(player, current) < 0);
						const move = enemies >= 2 ? 2 : enemies >= 1 ? 1 : 0;
						return options[Math.min(move, 4 - cur)];
					})
					.forResult();
				choice = result.control;
			}
			const moved = options.indexOf(choice);
			player.storage.qunyou_fenzhe = cur + moved;
			player.updateMarks("qunyou_fenzhe");
			// 本回合可对游戏外（移出游戏）的角色使用牌
			if (!player.hasSkill("qunyou_fenzhe_wai")) {
				player.addTempSkill("qunyou_fenzhe_wai", "phaseAfter");
			}
			// 视为使用等量张【调虎离山】（无可选目标时强制使用会永久等待，必须先探测）
			const diao = { name: "diaohulishan", isCard: true };
			for (let i = 0; i < moved; i++) {
				if (!player.isIn()) {
					break;
				}
				if (!player.hasUseTarget(diao)) {
					break;
				}
				await player.chooseUseTarget(diao, true, false);
			}
		},
		subSkill: {
			wai: {
				charlotte: true,
				sub: true,
				name: "分辙",
				trigger: { player: ["chooseToUseBegin", "chooseToRespondBegin"] },
				forced: true,
				popup: false,
				silent: true,
				content(event, trigger, player) {
					// 目标选择池加入移出游戏的角色（game.Check.target 读 event.includeOut）
					trigger.includeOut = true;
				},
			},
		},
	},
	// === 窮擊 ===
	qunyou_qiongji: {
		audio: 2,
		mark: true,
		marktext: "窮",
		init(player) {
			if (!Number.isInteger(player.storage.qunyou_qiongji)) {
				player.storage.qunyou_qiongji = 4;
			}
		},
		intro: {
			content(storage, player) {
				const idx = Number.isInteger(storage) ? storage : 4;
				let str = `当前发动时机：${qunyouPhaseNames[idx]}阶段开始时`;
				const pen = player.storage.qunyou_qiongji_pen;
				if (Number.isInteger(pen)) {
					str += `<br>下个${qunyouPhaseNames[pen]}阶段开始前：弃置所有手牌`;
				}
				return str;
			},
		},
		trigger: { player: ["phaseZhunbeiBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin", "phaseJieshuBegin"] },
		filter(event, player) {
			return qunyouPhaseIndex(event) === player.storage.qunyou_qiongji;
		},
		ai: {
			result: { player: 1 },
		},
		async content(event, trigger, player) {
			const cur = player.storage.qunyou_qiongji;
			// 选项"数字.阶段名"：0=不移动，可前移至准备阶段开始时（其下个发生点）；只剩0时跳过选择
			const options = [];
			for (let i = cur; i >= 0; i--) {
				options.push(`${cur - i}.${qunyouPhaseNames[i]}阶段`);
			}
			let choice;
			if (options.length == 1) {
				choice = options[0];
			} else {
				const result = await player
					.chooseControl(options)
					.set("prompt", "窮擊：选择此技能下次发动的时机")
					// 逐步前移（先移到弃牌阶段、再逐步到准备阶段）收益最好
					.set("ai", () => (options.length > 1 ? options[1] : options[0]))
					.forResult();
				choice = result.control;
			}
			const moved = options.indexOf(choice);
			player.storage.qunyou_qiongji = cur - moved;
			player.updateMarks("qunyou_qiongji");
			// 摸三张牌
			await player.draw(3);
			// 视为使用一张【杀】（无可选目标时强制使用会永久等待，必须先探测）
			if (player.isIn() && player.hasUseTarget({ name: "sha", isCard: true })) {
				await player.chooseUseTarget({ name: "sha", isCard: true }, true, false);
			}
			// 下个该阶段开始前弃置所有手牌
			player.storage.qunyou_qiongji_pen = player.storage.qunyou_qiongji;
			player.updateMarks("qunyou_qiongji");
		},
		group: ["qunyou_qiongji_pen"],
		subSkill: {
			pen: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: ["phaseZhunbeiBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore", "phaseJieshuBefore"] },
				filter(event, player) {
					return qunyouPhaseIndex(event) === player.storage.qunyou_qiongji_pen;
				},
				async content(event, trigger, player) {
					player.storage.qunyou_qiongji_pen = null;
					const cards = player.getCards("h");
					if (cards.length) {
						await player.discard(cards);
					}
				},
			},
		},
	},
	*/
	// === 逐辉 ===
	qunyou_zhuhui: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "phaseUseEnd" },
		filter(event, player) {
			return player.isIn();
		},
		async content(event, trigger, player) {
			// 手牌数、体力值、同势力角色数（同势力角色数含自己）每有一项为1，视为使用一张火【杀】
			const items = [player.countCards("h"), player.hp, game.countPlayer(current => current.group == player.group)];
			const times = items.filter(num => num == 1).length;
			for (let i = 0; i < times; i++) {
				if (!player.isIn()) {
					break;
				}
				const vcard = { name: "sha", nature: "fire", isCard: true, storage: { qunyou_zhuhui: true } };
				// 无合法目标（攻击范围内无人等）则不再继续视为使用
				if (!game.hasPlayer(current => player.canUse(vcard, current))) {
					break;
				}
				await player.chooseUseTarget(vcard, true, false);
			}
			// 以此法造成的总伤害：sourceDamage=造成的伤害（damage 是受到的伤害），按牌上的逐辉标记筛选（本回合内正常的火杀不会误计）
			const totalDamage = player
				.getHistory("sourceDamage", evt => evt.card?.storage?.qunyou_zhuhui)
				.reduce((sum, evt) => sum + (evt.num || 0), 0);
			const heal = totalDamage;
			// 总伤害不大于0时不触发后续
			if (heal > 0) {
				// 仅当还有下个阶段可供更改时才询问（当前出牌阶段是最后一个槽位时不弹）
				const phase = trigger.getParent("phase", true);
				const canChange = !!phase?.phaseList && typeof phase.num === "number" && phase.num + 1 < phase.phaseList.length;
				if (canChange) {
					const go = await player
						.chooseBool(`逐辉：是否回复${heal}点体力并将你的下个阶段改为出牌阶段？`)
						.set("choice", true)
						.forResult();
					if (go.bool) {
						await player.recover(heal);
						// 下个阶段改为出牌阶段（孤胆同款写法；下个阶段是结束阶段时同样可改）
						phase.phaseList[phase.num + 1] = "phaseUse";
					}
				}
			}
		},
	},
	qunyou_zhulianbihe_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸两张牌。<br>◇你可以将此标记当做【桃】使用。" },
	},
// === 珠联 ===
	qunyou_zhulianbihe_tao: {
		ruleSkill: true,
		enable: "chooseToUse",
		viewAsFilter(player) {
			return ["qunyou_yexinjia_mark", "qunyou_zhulianbihe_mark"].some(mark => player.hasMark(mark));
		},
		viewAs: {
			name: "tao",
			isCard: true,
		},
		filterCard: () => false,
		selectCard: -1,
		// 喂濒死求桃预检 + AI 意愿（引擎只读技能顶层 hiddenCard）
		hiddenCard(player, name) {
			if (name != "tao") return false;
			return ["qunyou_yexinjia_mark", "qunyou_zhulianbihe_mark"].some(mark => player.hasMark(mark));
		},
		ai: {
			order: 5,
			save: true,
			skillTagFilter(player, tag) {
				if (tag != "save") return false;
				return ["qunyou_yexinjia_mark", "qunyou_zhulianbihe_mark"].some(mark => player.hasMark(mark));
			},
			result: { player: 1 },
		},
		async precontent(event, trigger, player) {
			// 野心家标记充当珠联璧合使用 → 日志按充当的标记记录（珠庭觉醒条件识别用）
			player.storage.qunyou_yewang_lastrole = "qunyou_zhulianbihe_mark";
			player.removeMark(player.hasMark("qunyou_zhulianbihe_mark") ? "qunyou_zhulianbihe_mark" : "qunyou_yexinjia_mark", 1);
		},
	},
// === 灼躯 ===
	qunyou_zhuoqu: {
		audio: 2,
		enable: "chooseToUse",
		mark: true,
		ai: {
			order: 7,
			result: { player: 1 },
		},
		marktext: "灼",
		intro: {
			markcount(storage, player) {
				return Array.isArray(player.storage.qunyou_zhuoqu_numbers) ? player.storage.qunyou_zhuoqu_numbers.length : 0;
			},
			content(storage, player) {
				const list = Array.isArray(player.storage.qunyou_zhuoqu_numbers) ? player.storage.qunyou_zhuoqu_numbers : [];
				return `不能使用或打出的点数：${list.length ? list.map(num => get.strNumber(num)).join("、") : "无"}`;
			},
		},
		init(player) {
			if (!Array.isArray(player.storage.qunyou_zhuoqu_numbers)) player.storage.qunyou_zhuoqu_numbers = [];
		},
		onremove(player) {
			delete player.storage.qunyou_zhuoqu_numbers;
		},
		filter(event, player) {
			return player.countCards("hes") > 0 && event.filterCard({ name: "wuzhong", isCard: true }, player, event);
		},
		chooseButton: {
			dialog() {
				return ui.create.dialog("灼躯", [[["锦囊", "", "wuzhong"]], "vcard"]);
			},
			check(button) {
				return get.player().getUseValue({ name: "wuzhong", isCard: true }, null, true);
			},
			backup(links, player) {
				// ⚠️ backup 里的 check / filterCard / position 等是**回调**，可以引用模块级 import；
				// 但 onuse 被 StepCompiler 当作 step content 重新编译（StepCompiler.js:80 的
				// `new this.functionConstructor(...)`），编译产物只拿到 `StepParser.topVars`
				// （引擎全局）⇒ 引用 helpers.js 的具名导出会 `ReferenceError: xxx is not defined`。
				// 故 onuse / precontent 里一律走 `lib.` 上挂的版本（见 lib.qunyouValidNumber）。
				return {
					audio: "qunyou_zhuoqu",
					sourceSkill: "qunyou_zhuoqu",
					selectCard: 1,
					filterCard(card, player2) {
						return !qunyou_zhuoqu_isBlocked(player2, card);
					},
					popname: true,
					viewAs: {
						name: "wuzhong",
						isCard: true,
						storage: { qunyou_zhuoqu: true },
					},
					check(card) {
						return 7 - get.value(card);
					},
					position: "hes",
					async onuse(result, player2) {
						const card = result.cards?.[0];
						const number = lib.qunyouValidNumber(card, player2);
						if (number !== null) {
							lib.qunyou_zhuoqu_addNumber(player2, number);
						}
					},
					async precontent(event, trigger, player2) {
						const card = event.result?.cards?.[0];
						const number = lib.qunyouValidNumber(card, player2);
						if (number !== null) {
							lib.qunyou_zhuoqu_addNumber(player2, number);
						}
					},
				};
			},
			prompt() {
				return "将一张牌当【无中生有】使用";
			},
		},
		mod: {
			cardEnabled(card, player) {
				if (qunyou_zhuoqu_isCurrentUse()) return;
				if (qunyou_zhuoqu_isBlocked(player, card)) return false;
			},
			cardRespondable(card, player) {
				if (qunyou_zhuoqu_isCurrentUse()) return;
				if (qunyou_zhuoqu_isBlocked(player, card)) return false;
			},
			cardSavable(card, player) {
				if (qunyou_zhuoqu_isCurrentUse()) return;
				if (qunyou_zhuoqu_isBlocked(player, card)) return false;
			},
		},
		group: ["qunyou_zhuoqu_probe", "qunyou_zhuoqu_unlock"],
		subSkill: {
			probe: {
				charlotte: true,
				trigger: {
					player: ["useCard1", "useCardAfter"],
				},
				forced: true,
				popup: false,
				filter(event) {
					return !!event.card?.storage?.qunyou_zhuoqu;
				},
				content(event, trigger, player) {
				},
				sub: true,
			},
			unlock: {
				charlotte: true,
				trigger: {
					player: "loseAfter",
					global: "loseAsyncAfter",
				},
				forced: true,
				popup: false,
				filter(event, player) {
					const outside = qunyou_zhuoqu_isOutsideDiscardPhase(event);
					const lost = event.getl?.(player);
					const cards0 = Array.isArray(event.cards) ? event.cards : [];
					const cards1 = Array.isArray(event.cards2) ? event.cards2 : [];
					const cards2 = Array.isArray(lost?.cards2) ? lost.cards2 : [];
					if (!outside || event.type !== "discard" || event.getlx === false) return false;
					let cards = [];
					if (cards0.length) cards = cards0;
					else if (cards1.length) cards = cards1;
					else if (cards2.length) cards = cards2;
					cards = cards.filter(card => get.position(card, true) === "d");
					if (!cards.length) return false;
					const blocked = Array.isArray(player.storage.qunyou_zhuoqu_numbers) ? player.storage.qunyou_zhuoqu_numbers.slice() : [];
					const hits = [...new Set(cards.map(card => qunyou_validNumber(card, player)).filter(num => Number.isInteger(num) && blocked.includes(num)))];
					if (hits.length) {
						player.storage.qunyou_zhuoqu_pending_remove = hits.slice();
					}
					return hits.length > 0;
				},
				content(event, trigger, player) {
					try {
						const hits = Array.isArray(player.storage.qunyou_zhuoqu_pending_remove) ? player.storage.qunyou_zhuoqu_pending_remove.slice() : [];
						delete player.storage.qunyou_zhuoqu_pending_remove;
						const current = Array.isArray(player.storage.qunyou_zhuoqu_numbers) ? player.storage.qunyou_zhuoqu_numbers.slice() : [];
						if (!hits.length) return;
						player.storage.qunyou_zhuoqu_numbers = current.filter(num => !hits.includes(num));
						if (player.storage.qunyou_zhuoqu_numbers.length) player.markSkill("qunyou_zhuoqu");
						else player.unmarkSkill("qunyou_zhuoqu");
						player.updateMarks("qunyou_zhuoqu");
					} catch (e) {
						console.error("[群友设计] 灼躯解封失败", e);
					}
				},
				sub: true,
			},
			backup: {
				audio: "qunyou_zhuoqu",
				sub: true,
				sourceSkill: "qunyou_zhuoqu",
			},
		},
	},
// === 珠庭 ===
	// —— 珠庭（觉醒技）——
	qunyou_zhuting: {
		audio: 2,
		juexingji: true,
		skillAnimation: true,
		animationColor: "water",
		trigger: { global: "roundEnd" },
		forced: true,
		filter(event, player) {
			if (player.storage.qunyou_zhuting) {
				return false;
			}
			// 本轮使用过【珠联璧合】标记
			const log = player.storage.qunyou_yewang_marklog || [];
			if (!log.some(item => item.kind == "mark" && item.mark == "qunyou_zhulianbihe_mark" && item.round == game.roundNumber)) {
				return false;
			}
			// 本轮有角色死亡
			return player.storage.qunyou_yewang_dieround == game.roundNumber;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			player.addSkill("qunyou_zhuting_extra");
		},
	},
// === 珠庭 ===
	qunyou_zhuting_extra: {
		name: "珠庭",
		charlotte: true,
		audio: "qunyou_zhuting",
		// 觉醒后的常驻效果以 mark 可视化：图标字"庭"，悬浮文本=常驻效果描述
		mark: true,
		marktext: "庭",
		intro: { name: "珠庭", content: "此后有角色死亡的轮次结束时，你执行一个额外回合。" },
		trigger: { global: "roundEnd" },
		forced: true,
		filter(event, player) {
			return player.isIn() && player.storage.qunyou_yewang_dieround == game.roundNumber;
		},
		async content(event, trigger, player) {
			player.insertPhase("qunyou_zhuting_extra");
		},
	},
// === 恣胜 ===
	qunyou_zisheng: {
		audio: 2,
		locked: true,
		group: ["qunyou_zisheng_clear"],
		trigger: { player: "useCardAfter" },
		forced: true,
		popup: false,
		filter(event, player) {
			return !!event.card;
		},
		async content(event, trigger, player) {
			player.storage.qunyou_zisheng_used_count = (player.storage.qunyou_zisheng_used_count || 0) + 1;
			const count = player.storage.qunyou_zisheng_used_count;
			const gainCount = game.getGlobalHistory("everything", (evt) => evt.name == "gain").length;
			const discardCount = game.getGlobalHistory("everything", (evt) => evt.name == "discard").length;
			const damageCount = game.getGlobalHistory("everything", (evt) => evt.name == "damage").length;
			if (count % 3 !== 0) {
				return;
			}
			player.storage.qunyou_zisheng_actcount = (player.storage.qunyou_zisheng_actcount || 0) + 1;
			const usedCount = player.storage.qunyou_zisheng_actcount - 1;   // 本回合已发动次数（不含本次）
			const X = [gainCount, discardCount, damageCount].filter((n) => usedCount < n).length;
			player.logSkill("qunyou_zisheng");
			await player.draw(X);
			player.addSkill("qunyou_zisheng_effect");
		},
		subSkill: {
			effect: {
				charlotte: true,
				forced: true,
				popup: false,
				mark: true,
				intro: {
					content: "下一张牌无距离和次数限制",
				},
				mod: {
					cardUsable() {
						return Infinity;
					},
					targetInRange() {
						return true;
					},
				},
				trigger: { player: "useCard1" },
				firstDo: true,
				filter(event, player) {
					return player.hasSkill("qunyou_zisheng_effect");
				},
				content(event, trigger, player) {
					player.removeSkill("qunyou_zisheng_effect");
					if (trigger.addCount !== false) {
						trigger.addCount = false;
						const stat = player.getStat().card;
						const name = trigger.card.name;
						if (typeof stat[name] === "number" && stat[name] > 0) {
							stat[name]--;
						}
					}
				},
				sub: true,
			},
			clear: {
				charlotte: true,
				trigger: { global: "phaseAfter" },
				forced: true,
				popup: false,
				filter(event, player) {
					return !!player.storage.qunyou_zisheng_used_count || !!player.storage.qunyou_zisheng_actcount || player.hasSkill("qunyou_zisheng_effect");
				},
				content(event, trigger, player) {
					//delete player.storage.qunyou_zisheng_used_count;
					delete player.storage.qunyou_zisheng_actcount;
					//if (player.hasSkill("qunyou_zisheng_effect")) {
					//	player.removeSkill("qunyou_zisheng_effect");
					//}
				},
				sub: true,
			},
		},
	},
// === 作保 ===
	qunyou_zuobao: {
		audio: 2,
		trigger: { player: "damageBegin4" },
		usable: 1,
		direct: true,
		filter(event, player) {
			return event.num > 0 && player.countCards("h") === player.hp;
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("qunyou_zuobao"), "摸一张牌并防止此伤害")
				.set("ai", () => true)
				.forResult();
			if (!result?.bool) {
				return;
			}
			player.logSkill("qunyou_zuobao");
			await player.draw();
			trigger.cancel();
		},
		ai: {
			nomulti: true,
			maixie: true,
			maixie_hp: true,
			// effect.target 第一参为牌、第三参为技能拥有者:手牌数=体力值时伤害会被防止,
			// 敌人打之无收益 → 效果归零;已发动过(usable 耗尽)或条件不符则 fall-through 走默认
			effect: {
				target(card, player, target) {
					if (!get.tag(card, "damage")) return;
					if (target.getStat("skill").qunyou_zuobao) return;
					if (target.countCards("h") === target.hp) return [0, 0];
				},
			},
		},
	},

// === 毅魄 ===
	qunyou_yipo: {
		audio: 2,
		trigger: { player: ["useCard", "respond"] },
		// 自定义 cost 已承担"是否发动"询问，引擎不再补弹技能名
		popup: false,
		mark: true,
		marktext: "毅",
		intro: {
			markcount(storage, player) {
				return player.storage.qunyou_yipo_refuse || 0;
			},
			content(storage, player) {
				const num = player.storage.qunyou_yipo_refuse || 0;
				return num > 0 ? `本回合已拒绝发动${num}次，回合结束时发动${num}次英魂。` : "本回合尚未拒绝发动";
			},
		},
		filter(event, player) {
			// "使用或打出手牌"：当前事件导致手牌失去（躁厉 zaoli 同款判定）
			return player.hasHistory("lose", (evt) => {
				const evtx = evt.relatedEvent || evt.getParent();
				return evt.hs && evt.hs.length > 0 && evtx === event;
			});
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseBool(get.prompt("qunyou_yipo"), "失去1点体力并摸一张牌？")
				// AI 偏向拒绝攒英魂；仅在空手且体力>1 时接受一次过牌
				.set("ai", () => player.hp > 1 && player.countCards("h") === 0)
				.forResult();
			if (!res?.bool) {
				player.storage.qunyou_yipo_refuse = (player.storage.qunyou_yipo_refuse || 0) + 1;
				player.markSkill("qunyou_yipo");
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true };
		},
		async content(event, trigger, player) {
			await player.loseHp(1);
			if (player.isIn()) await player.draw(1);
		},
		group: ["qunyou_yipo_end"],
		subSkill: {
			end: {
				charlotte: true,
				sub: true,
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: "phaseEnd" },
				filter(event, player) {
					return player.isIn() && (player.storage.qunyou_yipo_refuse || 0) > 0;
				},
				async content(event, trigger, player) {
					const num = player.storage.qunyou_yipo_refuse || 0;
					player.storage.qunyou_yipo_refuse = 0;
					player.unmarkSkill("qunyou_yipo");
					for (let i = 0; i < num; i++) {
						if (!player.isIn() || !game.hasPlayer((target) => target != player && target.isIn())) break;
						// 每次英魂重新选目标；目标 AI 沿用原生英魂 cost 的评估
						const res = await player
							.chooseTarget(`毅魄：发动第${i + 1}次英魂，选择一名其他角色`, true, (card, me, target) => target != me && target.isIn())
							.set("ai", (target) => {
								const damaged = player.getDamagedHp();
								if (damaged == 1 && target.countCards("he") == 0) return 0;
								const att = get.attitude(player, target);
								if (att > 0) return 10 + att;
								if (damaged == 1) return -1;
								return 1;
							})
							.forResult();
						if (!res?.bool || !res.targets?.length) break;
						await player.useSkill("yinghun", res.targets);
					}
				},
			},
		},
		onremove(player) {
			delete player.storage.qunyou_yipo_refuse;
		},
	},

// === 击楫 ===
	xuandie_jiji: {
		audio: 2,
		// 行三仅可「使用」（无懈窗口/濒死求桃走 chooseToUse），不可打出，故无 chooseToRespond
		enable: ["chooseToUse"],
		// 「击」标记：三行发动次数（行三可发动时击字变红，见 xuandie_jiji_refreshMark）
		mark: true,
		intro: {
			content(storage, player) {
				const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
				return "移出/移去 " + counts[0] + " 次；摸牌 " + counts[1] + " 次；视为使用 " + counts[2] + " 次";
			},
		},
		init(player) {
			player.storage.xuandie_jiji_counts ||= [0, 0, 0];
			// 先创建「楫」标记，随后自动创建的「击」标记（本技能 mark）自然位于其上方
			player.markSkill("xuandie_jiji_markCard");
			xuandie_jiji_refreshMark(player);
		},
		// 行三：视为使用一张移出牌（虚拟使用，牌留在武将牌上；无懈/桃/闪经事件探测自然接通）
		filter(event, player) {
			if (event.skill == "xuandie_jiji" || event._skill == "xuandie_jiji") {
				// 自身选择流程：跳过常规可用性探测（彼时 event.filterCard 已被包装），仅查次数与移出牌
				const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
				if (!(counts[2] <= counts[0] && counts[2] <= counts[1])) return false;
				return player.countExpansions("xuandie_jiji_markCard") > 0;
			}
			const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
			// 本行次数不超过其余两行（允许并列）
			if (!(counts[2] <= counts[0] && counts[2] <= counts[1])) return false;
			const exps = player.getExpansions("xuandie_jiji_markCard");
			if (!exps.length) return false;
			return exps.some((card) => event.filterCard(get.autoViewAs({ name: get.name(card) }, "unsure"), player, event));
		},
		// hiddenCard 必须位于技能顶层：引擎 hasUsableCard/hasWuxie 预检只读 info.hiddenCard（player.js:2988），
		// 写在 ai 内不被消费
		hiddenCard(player, name) {
			const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
			if (!(counts[2] <= counts[0] && counts[2] <= counts[1])) return false;
			return player.getExpansions("xuandie_jiji_markCard").some((card) => get.name(card) == name);
		},
		chooseButton: {
			dialog(event, player) {
				const exps = player.getExpansions("xuandie_jiji_markCard");
				const seen = new Set();
				const list = [];
				for (const card of exps) {
					const name = get.name(card);
					const nature = get.nature(card);
					const key = name + (nature || "");
					if (seen.has(key)) continue;
					seen.add(key);
					list.push([get.type(name), "", name, nature]);
				}
				return ui.create.dialog("击楫：视为使用一张移出牌", [list, "vcard"]);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				return get.player().getUseValue(get.autoViewAs({ name: button.link[2], nature: button.link[3] }, null, true));
			},
			backup(links, player) {
				return {
					audio: "xuandie_jiji",
					filterCard: () => false,
					selectCard: 0,
					viewAs: { name: links[0][2], nature: links[0][3], isCard: true, storage: { xuandie_jiji_line3: true } },
					log: false,
					async precontent(event, trigger, player) {
						player.logSkill("xuandie_jiji");
						const counts = (player.storage.xuandie_jiji_counts ||= [0, 0, 0]);
						counts[2]++;
						lib.xuandie_jiji_refreshMark(player);
					},
				};
			},
			prompt(links) {
				return "击楫：视为使用一张移出牌【" + get.translation(links[0][2]) + "】（牌留在武将牌上）";
			},
		},
		ai: {
			order: 5,
			// 卫境同款接口：respondSha/respondShan 标签是“使用型”询问的可达开关（本引擎闪响应即使用闪，
			// 走 chooseToUse(type respondShan)），skillTagFilter 排除打出型检查（arg === "respond"）；
			// save 打开濒死求桃询问（canSave）；hiddenCard 见技能顶层（喂 hasWuxie 无懈预检）
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, arg) {
				const counts = player.storage.xuandie_jiji_counts || [0, 0, 0];
				// 行三当前可发动（次数不超过其余两行）
				if (!(counts[2] <= counts[0] && counts[2] <= counts[1])) return false;
				const names = player.getExpansions("xuandie_jiji_markCard").map((card) => get.name(card));
				if (tag == "save") {
					// arg 为濒死角色对象
					return names.includes("tao");
				}
				// 仅使用：打出型检查不放行
				if (arg === "respond") return false;
				switch (tag) {
					case "respondSha":
						return names.includes("sha");
					case "respondShan":
						return names.includes("shan");
				}
				return false;
			},
			result: {
				player(player) {
					if (_status.event.type == "dying") {
						return get.attitude(player, _status.event.dying);
					}
					return 1;
				},
			},
		},
		group: ["xuandie_jiji_move", "xuandie_jiji_draw", "xuandie_jiji_markCard"],
		subSkill: {
			move: {
				// 行一：当即时牌进入弃牌堆后，移出（手牌/装备区同名牌置于武将牌上）或移去（武将牌上同名牌置于弃牌堆）
				audio: "xuandie_jiji",
				name: "击楫",
				charlotte: true,
				direct: true,
				trigger: { global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter", "equipAfter"] },
				filter(event, player) {
					return event.getd?.().some((card) => {
						const name = get.name(card, false);
						if (get.type(name) != "basic" && get.type(name) != "trick") return false; // 即时牌
						if (player.getCards("he").some((c) => get.name(c, player) == name)) return true;
						return player.getExpansions("xuandie_jiji_markCard").some((c) => get.name(c) == name);
					});
				},
				async content(event, trigger, player) {
					const entered = trigger.getd().filter((card) => {
						const name = get.name(card, false);
						if (get.type(name) != "basic" && get.type(name) != "trick") return false;
						return player.getCards("he").some((c) => get.name(c, player) == name) || player.getExpansions("xuandie_jiji_markCard").some((c) => get.name(c) == name);
					});
					const names = [...new Set(entered.map((card) => get.name(card, false)))];
					let targetName;
					if (names.length > 1) {
						const pick = await player
							.chooseButton(["击楫：有即时牌进入弃牌堆，选择一张进行移出/移去", [names.map((n) => [get.type(n), "", n]), "vcard"]], true)
							.set("ai", (button) => get.player().getUseValue({ name: button.link[2] }))
							.forResult();
						targetName = pick?.links?.[0]?.[2];
						if (!targetName) return;
					} else {
						targetName = names[0];
					}
					const outs = player.getCards("he").filter((c) => get.name(c, player) == targetName);
					const ins = player.getExpansions("xuandie_jiji_markCard").filter((c) => get.name(c) == targetName);
					// direct + chooseBool 交待信息：双向、仅可移出、仅可移去三种措辞
					let boolPrompt;
					if (outs.length && ins.length) {
						boolPrompt = "击楫：是否移出或移去一张【" + get.translation(targetName) + "】？";
					} else if (outs.length) {
						boolPrompt = "击楫：是否移出一张【" + get.translation(targetName) + "】（置于武将牌上）？";
					} else {
						boolPrompt = "击楫：是否移去武将牌上的一张【" + get.translation(targetName) + "】（置于弃牌堆）？";
					}
					const result = await player.chooseBool(boolPrompt).set("ai", () => true).forResult();
					if (!result?.bool) return;
					player.logSkill("xuandie_jiji_move");
					let moveOut = outs.length > 0;
					if (outs.length && ins.length) {
						const ctrl = await player
							.chooseControl(["移出：将一张同名牌置于武将牌上", "移去：将武将牌上的一张同名牌置于弃牌堆"])
							.set("prompt", "击楫：请选择方式")
							// 移出：牌保留、X+1；移去：少 1 张牌、X-1，只多一个计数，净亏
							.set("ai", () => 0)
							.forResult();
						moveOut = ctrl.control.startsWith("移出");
					}
					if (moveOut) {
						let card = outs[0];
						if (outs.length > 1) {
							const pick = await player.chooseCard("he", true, "击楫：选择移出的一张同名牌", (c) => outs.includes(c)).forResult();
							card = pick?.cards?.[0] ?? card;
						}
						if (card) await player.addToExpansion({ cards: [card], source: player, animate: "give", gaintag: ["xuandie_jiji_markCard"] });
					} else {
						let card = ins[0];
						if (ins.length > 1) {
							const pick = await player.chooseButton(["击楫：选择移去的一张同名牌", ins], true).set("ai", (button) => get.value(button.link)).forResult();
							card = pick?.links?.[0] ?? card;
						}
						if (card) await player.loseToDiscardpile({ cards: [card] });
					}
					const counts = (player.storage.xuandie_jiji_counts ||= [0, 0, 0]);
					counts[0]++;
					lib.xuandie_jiji_refreshMark(player);
				},
			},
			draw: {
				// 行二（蒺藜式）：本回合使用第X张牌后（X=移出牌数），可以摸牌至X张
				audio: "xuandie_jiji",
				name: "击楫",
				charlotte: true,
				direct: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					const X = player.countExpansions("xuandie_jiji_markCard");
					if (X < 1) return false;
					if (player.getHistory("useCard").length != X) return false;
					return player.countCards("h") < X;
				},
				async content(event, trigger, player) {
					const X = player.countExpansions("xuandie_jiji_markCard");
					const result = await player
						.chooseBool("击楫：你本回合已使用了第" + X + "张牌，是否摸牌至" + X + "张？")
						.set("ai", () => true)
						.forResult();
					if (!result?.bool) return;
					player.logSkill("xuandie_jiji_draw");
					const counts = (player.storage.xuandie_jiji_counts ||= [0, 0, 0]);
					counts[1]++;
					lib.xuandie_jiji_refreshMark(player);
					await player.drawTo(X);
				},
			},
			markCard: {
				// 「楫」标记：显示武将牌上的移出牌牌面
				name: "击楫",
				charlotte: true,
				mark: true,
				intro: {
					content: "expansion",
					markcount: "expansion",
				},
			},
		},
	},
// === 君侧 ===
	xuandie_junce: {
		audio: 2,
		enable: "chooseToUse",
		init(player) {
			if (!player.storage.xuandie_junce_sides) {
				player.storage.xuandie_junce_sides = [
					["sha", "jiu", "tiesuo"],
					["shan", "tao", "guohe"],
				];
			}
		},
		// hiddenCard：君侧能印出另一侧的牌名（含【闪】【桃】）⇒ 必须喂预检，否则闪窗(hasShan)/濒死窗(canSave)
		// 会在开窗前把持有者跳过。判定与 filter 同源：材料须属于某一侧，其"另一侧"的牌名里包含 name
		// （单牌名侧对外表现为【无中生有】）
		hiddenCard(player, name) {
			const sides = lib.xuandie_junce_getSides(player);
			return player.getCards("hes").some((card) => {
				const idx = xuandie_junce_sideIndexOf(player, get.name(card, player));
				if (idx < 0) return false;
				const other = sides[1 - idx];
				const names = other.length == 1 ? ["wuzhong"] : other;
				return names.includes(name);
			});
		},
		filter(event, player) {
			// 防自递归：本技能自身的选择流程事件里 event.filterCard 已是本技能过滤层的包装，不能再调（逾围同款）
			if (event.skill == "xuandie_junce" || event._skill == "xuandie_junce") {
				return player.getCards("hes").some((card) => xuandie_junce_sideIndexOf(player, get.name(card, player)) >= 0);
			}
			// 材料须属于某一侧；其另一侧的牌名（单牌名侧视为【无中生有】）中存在当前可使用的候选
			const sides = lib.xuandie_junce_getSides(player);
			return player.getCards("hes").some((card) => {
				const idx = xuandie_junce_sideIndexOf(player, get.name(card, player));
				if (idx < 0) return false;
				const other = sides[1 - idx];
				const names = other.length == 1 ? ["wuzhong"] : other;
				return names.some((name) => event.filterCard(get.autoViewAs({ name }, "unsure"), player, event));
			});
		},
		chooseButton: {
			dialog(event, player) {
				const sides = lib.xuandie_junce_getSides(player);
				// 单牌名侧的候选显示为【无中生有】（光环）
				const list0 = get.inpileVCardList((info) => (sides[0].length == 1 ? ["wuzhong"] : sides[0]).includes(info[2]));
				const list1 = get.inpileVCardList((info) => (sides[1].length == 1 ? ["wuzhong"] : sides[1]).includes(info[2]));
				/** @type {any[]} */
				const args = ["君侧：选择转化后的牌名"];
				if (list0.length) {
					args.push('<div class="text center">甲侧牌名（以乙侧的牌使用）</div>', [list0, "vcard"]);
				}
				if (list1.length) {
					args.push('<div class="text center">乙侧牌名（以甲侧的牌使用）</div>', [list1, "vcard"]);
				}
				return ui.create.dialog(...args);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				return get.player().getUseValue(get.autoViewAs({ name: button.link[2] }, null, true));
			},
			backup(links, player) {
				const info = links[0];
				const displayName = info[2];
				const sides = lib.xuandie_junce_getSides(player);
				let targetName = displayName;
				if (displayName == "wuzhong") {
					// 光环候选：还原为单牌名侧的原名牌名
					const single = sides.find((side) => side.length == 1);
					targetName = single ? single[0] : displayName;
				}
				const targetIdx = sides.findIndex((side) => side.includes(targetName));
				return {
					audio: "xuandie_junce",
					// 材料须在目标牌名的另一侧
					filterCard(card, player2) {
						return xuandie_junce_sideIndexOf(player2, get.name(card, player2)) == 1 - targetIdx;
					},
					selectCard: 1,
					position: "hes",
					viewAs: { name: displayName, isCard: true, storage: { xuandie_junce_target: targetName } },
					popname: true,
				};
			},
			prompt(links) {
				const info = links[0];
				const displayName = info[2];
				const shown = displayName == "wuzhong" ? "【无中生有】（原牌名见技能描述）" : "【" + get.translation(displayName) + "】";
				return "君侧：将另一侧的一张牌当" + shown + "使用，结算后你可以选择将两个牌名移至同侧";
			},
		},
		ai: {
			order: 5,
			result: { player: 1 },
		},
		group: ["xuandie_junce_move"],
		subSkill: {
			move: {
				// 转化牌使用结算后：选择将两个牌名之一移至对方所在一侧（单牌名侧的牌名不能移出，唯一合法项自动执行）
				charlotte: true,
				direct: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.card?.storage?.xuandie_junce_target && event.cards?.length;
				},
				async content(event, trigger, player) {
					const sides = lib.xuandie_junce_getSides(player);
					const fromName = get.name(trigger.cards[0], player); // 转换前的牌名
					const toName = trigger.card.storage.xuandie_junce_target; // 转换后的牌名（光环时为原名）
					const iFrom = sides.findIndex((side) => side.includes(fromName));
					const iTo = sides.findIndex((side) => side.includes(toName));
					if (iFrom < 0 || iTo < 0 || iFrom == iTo) return;
					const canA = sides[iTo].length > 1; // 将转换后牌名移向转换前牌名一侧
					const canB = sides[iFrom].length > 1; // 将转换前牌名移向转换后牌名一侧
					let opt = -1;
					if (canA && canB) {
						const result = await player
							.chooseControl()
							.set("choiceList", [
								"将【" + get.translation(toName) + "】移至【" + get.translation(fromName) + "】所在一侧",
								"将【" + get.translation(fromName) + "】移至【" + get.translation(toName) + "】所在一侧",
							])
							.set("prompt", "君侧：请选择移至同侧的方式")
							.set("ai", () => {
								// 模拟两种移法，计算手牌可转化成的最高价值差：哪边收益高选哪边
								const hand = player.getCards("h");
								const V = (name) => get.value({ name }, player) || 1;
								const score = (state) =>
									hand.reduce((sum, card) => {
										const name = get.name(card, player);
										const k = state.findIndex((side) => side.includes(name));
										if (k < 0) return sum;
										const other = state[1 - k];
										const best = other.length == 1 ? V("wuzhong") : Math.max(...other.map((x) => V(x)));
										return sum + Math.max(0, best - get.value(card, player));
									}, 0);
								const s0 = sides.map((side) => side.slice());
								const s1 = sides.map((side) => side.slice());
								s0[iTo] = s0[iTo].filter((name) => name != toName);
								s0[iFrom].push(toName);
								s1[iFrom] = s1[iFrom].filter((name) => name != fromName);
								s1[iTo].push(fromName);
								return score(s1) > score(s0) ? 1 : 0;
							})
							.forResult();
						opt = result.index;
					} else if (canA) {
						opt = 0;
					} else if (canB) {
						opt = 1;
					}
					if (opt == 0) {
						sides[iTo].remove(toName);
						sides[iFrom].push(toName);
						game.log(player, "将", "#g【" + get.translation(toName) + "】", "移至了", "#g【" + get.translation(fromName) + "】", "所在一侧");
					} else if (opt == 1) {
						sides[iFrom].remove(fromName);
						sides[iTo].push(fromName);
						game.log(player, "将", "#g【" + get.translation(fromName) + "】", "移至了", "#g【" + get.translation(toName) + "】", "所在一侧");
					}
				},
			},
		},
	},
// === 相赴 ===
	xuandie_xiangfu: {
		audio: 2,
		enable: "chooseToUse",
		// hiddenCard：相赴能印【杀/酒/闪/桃】（描述无"出牌阶段"限制 ⇒ 闪响应窗/濒死窗都要能用）
		// ⇒ 必须喂预检（hasShan / canSave），否则那些窗口在开窗前就把持有者跳过。
		// 判定与 filter 同源：该类别本轮未用 + 存在能产生该结果的搭档
		hiddenCard(player, name) {
			const cat = XUANDIE_XIANGFU_NAMES.indexOf(name);
			if (cat < 0) return false;
			if ((player.storage.xuandie_xiangfu_used || []).includes(cat)) return false;
			return game.hasPlayer((current) => {
				if (current == player) return false;
				const dOld = player.countCards("h") - current.countCards("h");
				return lib.xuandie_xiangfu_category(dOld, lib.xuandie_xiangfu_diffAfter(dOld)) == cat;
			});
		},
		filter(event, player) {
			// 防自递归：自身选择流程里 event.filterCard 已被包装为备份的过滤层（恒 false），跳过常规可用性探测
			if (event.skill == "xuandie_xiangfu" || event._skill == "xuandie_xiangfu") {
				const used = player.storage.xuandie_xiangfu_used || [];
				return [0, 1, 2, 3].some(
					(cat) =>
						!used.includes(cat) &&
						game.hasPlayer((current) => {
							if (current == player) return false;
							const dOld = player.countCards("h") - current.countCards("h");
							return lib.xuandie_xiangfu_category(dOld, lib.xuandie_xiangfu_diffAfter(dOld)) == cat;
						})
				);
			}
			// 任一类别：本轮未用 + 存在能产生该结果的搭档 + 该牌常规可用（桃需已受伤，闪不可主动使用）
			const used = player.storage.xuandie_xiangfu_used || [];
			return game.hasPlayer((current) => {
				if (current == player) return false;
				const dOld = player.countCards("h") - current.countCards("h");
				const cat = lib.xuandie_xiangfu_category(dOld, lib.xuandie_xiangfu_diffAfter(dOld));
				if (used.includes(cat)) return false;
				return event.filterCard(get.autoViewAs({ name: XUANDIE_XIANGFU_NAMES[cat] }, "unsure"), player, event);
			});
		},
		chooseButton: {
			dialog(event, player) {
				const used = player.storage.xuandie_xiangfu_used || [];
				const cats = [0, 1, 2, 3].filter((cat) => {
					if (used.includes(cat)) return false;
					if (!event.filterCard(get.autoViewAs({ name: XUANDIE_XIANGFU_NAMES[cat] }, "unsure"), player, event)) return false;
					return game.hasPlayer((current) => {
						if (current == player) return false;
						const dOld = player.countCards("h") - current.countCards("h");
						return lib.xuandie_xiangfu_category(dOld, lib.xuandie_xiangfu_diffAfter(dOld)) == cat;
					});
				});
				const list = get.inpileVCardList((info) => cats.includes(XUANDIE_XIANGFU_NAMES.indexOf(info[2])));
				return ui.create.dialog(
					"相赴：调整手牌，视为使用基本牌（相思·杀｜相逢·酒｜相失·闪｜相守·桃）",
					[list, "vcard"]
				);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") return 1;
				return get.player().getUseValue(get.autoViewAs({ name: button.link[2] }, null, true));
			},
			backup(links, player) {
				const name = links[0][2];
				return {
					audio: "xuandie_xiangfu",
					filterCard: () => false,
					selectCard: 0,
					viewAs: { name, isCard: true, storage: { xuandie_xiangfu: true } },
					log: false,
					async precontent(event, trigger, player) {
						const cat = XUANDIE_XIANGFU_NAMES.indexOf(name);
						// 选搭档（其手牌数差值变化须产生该结果）
						const result = await player
							.chooseTarget(true, "相赴：选择一名角色，与其将手牌向彼此调整一张", (card, player2, target) => {
								if (target == player2) return false;
								const dOld = player2.countCards("h") - target.countCards("h");
								return lib.xuandie_xiangfu_category(dOld, lib.xuandie_xiangfu_diffAfter(dOld)) == cat;
							})
							.set("ai", (target) => {
								// 调整使手牌少者得牌、多者弃牌： uniformly 偏好态度较低（敌方）的搭档
								return -get.attitude(get.player(), target);
							})
							.forResult();
						const partner = result?.targets?.[0];
						if (!partner) {
							event.cancel();
							return;
						}
						// 一心：仅首任搭档获得〖相赴〗；本体换搭档或借用者选错人，持有者均永久失去，此后不再授予任何人
						const owner = game.findPlayer((cur) => cur.hasSkill("xuandie_yixin"));
						if (player.hasSkill("xuandie_yixin")) {
							const state = (player.storage.xuandie_yixin ||= { first: null, holder: null, banned: [] });
							if (!state.holder) {
								if (!state.first) {
									// 首任搭档：唯一一次授予
									state.first = partner;
									state.holder = partner;
									partner.addSkill("xuandie_xiangfu");
									game.log(partner, "视为拥有", "#g【相赴】");
								}
							} else if (partner != state.holder) {
								// 本体换搭档：当前持有者永久失去，不再授予任何人
								state.holder.removeSkill("xuandie_xiangfu");
								if (!state.banned.includes(state.holder)) state.banned.push(state.holder);
								game.log(state.holder, "永久失去", "#g【相赴】");
								state.holder = null;
							}
						} else if (owner && player != owner) {
							const state = (owner.storage.xuandie_yixin ||= { first: null, holder: null, banned: [] });
							if (partner != owner && state.holder == player) {
								// 借用者相赴时未选择本体：永久失去，不再授予任何人
								player.removeSkill("xuandie_xiangfu");
								if (!state.banned.includes(player)) state.banned.push(player);
								state.holder = null;
								game.log(player, "因〖相赴〗未选择", owner, "，永久失去", "#g【相赴】");
							}
						}
						// 双向调整：手牌少者摸一张，多者弃一张（自选），相等则均不变
						const dOld = player.countCards("h") - partner.countCards("h");
						if (dOld > 0) {
							await player.chooseToDiscard(1, "h", true);
							await partner.draw();
						} else if (dOld < 0) {
							await player.draw();
							await partner.chooseToDiscard(1, "h", true);
						}
						// 每轮各限一次（各使用者独立计数）
						(player.storage.xuandie_xiangfu_used ||= []).push(cat);
					},
				};
			},
			prompt(links) {
				return "相赴：与一名其他角色将手牌向彼此调整一张，按差值变化视为使用【" + get.translation(links[0][2]) + "】";
			},
		},
		ai: {
			order: 5,
			result: { player: 1 },
		},
		group: ["xuandie_xiangfu_reset"],
		subSkill: {
			reset: {
				// 每轮各限一次：轮次开始清空（本体与借用者各自独立）
				charlotte: true,
				trigger: { global: "roundStart" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return player.storage.xuandie_xiangfu_used?.length;
				},
				content(event, trigger, player) {
					player.storage.xuandie_xiangfu_used = [];
				},
			},
		},
	},
// === 一心 ===
	xuandie_yixin: {
		locked: true,
		mark: true,
		marktext: "一",
		intro: {
			content(storage, player) {
				const state = player.storage.xuandie_yixin;
				if (!state?.first) return "当前没有参与过〖相赴〗的其他角色";
				const holder = state.holder ? "当前持有者：" + get.translation(state.holder) + "（视为拥有〖相赴〗）" : "〖相赴〗已被永久失去，不再有任何角色获得";
				const banned = state.banned?.length ? "；已永久失去者：" + state.banned.map((cur) => get.translation(cur)).join("、") : "";
				return "首任搭档：" + get.translation(state.first) + "；" + holder + banned;
			},
		},
		// 授予/转移/永久收回逻辑实现于〖相赴〗的 precontent（搭档选择发生在彼处，一心为其锁定声明与状态展示）
	},
// === 逾围 ===
	xuandie_yuwei: {
		audio: 2,
		enable: "chooseToUse",
		position: "h",
		filter(event, player) {
			// 有可“以移出方式使用”的手牌（任意牌型；可用性由 event.filterCard 按牌面探测）
			// 防自递归：本技能自身的选择流程事件里 event.filterCard 已是本技能过滤层的包装，不能再调
			const inner = event.skill == "xuandie_yuwei";
			return player.hasCard((card) => inner || event.filterCard(card, player, event), "h");
		},
		filterCard(card, player, event) {
			event = event || _status.event;
			// 防自递归：同上（gameEvent.js:761 会把本技能 filterCard 包装为事件的 filterCard/filterCard2）
			if (event && (event.skill == "xuandie_yuwei" || event._skill == "xuandie_yuwei")) return true;
			return event.filterCard(card, player, event);
		},
		selectCard: 1,
		viewAs(cards, player) {
			// 以牌面本身使用：透传牌名/属性/花色/点数
			const card = cards && cards[0];
			if (!card) {
				// 点击/缓存期尚无选中材料：返回占位（选中材料后引擎会实时按真牌重算）
				return { name: "sha", isCard: true };
			}
			return get.autoViewAs({ name: get.name(card), nature: get.nature(card), suit: get.suit(card), number: get.number(card), isCard: true }, cards);
		},
		async precontent(event, trigger, player) {
			// 以移出方式使用：牌先置于武将牌上（移出游戏，官方笔伐/威肆同款 addToExpansion），再结算
			const cards = event.result?.cards || [];
			if (!cards.length) return;
			const card = cards[0];
			player.addToExpansion(card);
			const type = get.type(card);
			if (type == "basic" || type == "trick") {
				// 基本牌/普通锦囊：以无实体材料的虚拟牌结算，实体牌留在武将牌上
				event.result.card = get.autoViewAs({ name: get.name(card), nature: get.nature(card), suit: get.suit(card), number: get.number(card), isCard: true });
				event.result.cards = [];
			}
			// 装备牌/延时锦囊：保留实体牌参与结算，结算时由引擎带入装备区/判定区（“去它该去的地方”）
		},
		check(card) {
			if (_status.event.type != "phase") return 1;
			return get.order(card);
		},
		prompt(event, player) {
			if (lib.config.extension_群友设计_xuandie_xunguan == "false") {
				return "逾围：以移出方式使用一张牌，摸牌至X张（X为此牌点数），本技能失效至你使用X张牌，失效X回合后失去、失去X回合后获得";
			}
			return "逾围：以移出方式使用一张牌，摸牌至X张（X为此牌点数），本技能失效至你使用X张牌，失效X回合后失去";
		},
		ai: {
			order: 4,
			result: { player: 1 },
		},
		// ⚠️ count 不可放进主技能 group：awakenSkill 的 disableSkill 会递归失效 group 子技能（player.js:11249），
		// 计数器将永不触发；须由 effect.content 动态 addSkill 独立挂载。
		// restore/lose 为纯标记定义（不 addSkill，面板无条目），挂在 count 的 group 下进入 expandSkills 名单，
		// 躲过 checkMarks 清扫（player.js:11271），"复/失"气泡才能在失效期存活
		group: ["xuandie_yuwei_effect"],
		subSkill: {
			effect: {
				// 使用后：摸牌至X张并封印本技能
				forced: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.skill == "xuandie_yuwei" && get.number(event.card) > 0;
				},
async content(event, trigger, player) {
						const X = get.number(trigger.card);
						await player.drawTo(X);
						// 完全体：保存X供"获"阶段使用
						if (lib.config.extension_群友设计_xuandie_xunguan == "false") {
							player.storage.xuandie_yuwei_getX = X;
						}
						// 用 awakenSkill/restoreSkill 对：与已用限定技/昂扬技同款的失效变灰显示
						player.awakenSkill("xuandie_yuwei");
						player.addSkill("xuandie_yuwei_count");
						// 数值标记：addMark/removeMark 自带实时刷新
						player.addMark("xuandie_yuwei_restore", X, false);
						player.addMark("xuandie_yuwei_lose", X, false);
					},
			},
			count: {
				// 封印计数：使用X张牌后恢复；失效X个回合后永久失去（完全体：失去X回合后重新获得）
				name: "逾围",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				// 原先此处写 onremove: true，被下方 onremove 函数整体覆盖（对象重复键静默覆盖）。
				// onremove: true 的语义是 delete storage[技能名]，已并入下方函数，行为不变。
				// 携带"复/失"两个纯标记定义：进入 expandSkills 名单，防止 checkMarks 清掉气泡
				// "获"mark 由 gettimer 独立管理（不放在这里，因为失去技能时要清掉一切）
				group: ["xuandie_yuwei_restore", "xuandie_yuwei_lose"],
				trigger: { player: "useCard1", global: "phaseBeginStart" },
				filter(event, player) {
					return player.awakenedSkills.includes("xuandie_yuwei");
				},
				async content(event, trigger, player) {
					if (event.triggername == "useCard1") {
						player.removeMark("xuandie_yuwei_restore", 1, false);
						if (player.countMark("xuandie_yuwei_restore") <= 0) {
							// 解封（restoreSkill 与 awakenSkill 对应，技能名恢复正常显示）
							player.restoreSkill("xuandie_yuwei", true);
							player.unmarkSkill("xuandie_yuwei_restore");
							player.unmarkSkill("xuandie_yuwei_lose");
							player.removeSkill("xuandie_yuwei_count");
							game.log(player, "的技能", "#g【逾围】", "恢复了");
						}
					} else {
						player.removeMark("xuandie_yuwei_lose", 1, false);
						if (player.countMark("xuandie_yuwei_lose") <= 0) {
							if (lib.config.extension_群友设计_xuandie_xunguan == "false") {
								// 完全体：先像普通版一样完全清理技能（面板消失+mark全清）
								const X = player.storage.xuandie_yuwei_getX || 1;
								player.removeSkills("xuandie_yuwei");
								player.unmarkSkill("xuandie_yuwei_restore");
								player.unmarkSkill("xuandie_yuwei_lose");
								player.unmarkSkill("xuandie_yuwei_get");
								player.removeSkill("xuandie_yuwei_count");
								// 再开独立"获"计时器
								player.addSkill("xuandie_yuwei_gettimer");
								player.addMark("xuandie_yuwei_get", X, false);
								game.log(player, "的技能", "#g【逾围】", "将在" + X + "个回合后重新获得");
							} else {
								// 普通版：永久失去
								player.removeSkills("xuandie_yuwei");
								player.unmarkSkill("xuandie_yuwei_restore");
								player.unmarkSkill("xuandie_yuwei_lose");
								player.unmarkSkill("xuandie_yuwei_get");
								player.removeSkill("xuandie_yuwei_count");
								game.log(player, "失去了技能", "#g【逾围】");
							}
						}
					}
				},
				onremove(player, skill) {
					delete player.storage.xuandie_yuwei_restore;
					delete player.storage.xuandie_yuwei_lose;
					delete player.storage.xuandie_yuwei_get;
					delete player.storage.xuandie_yuwei_getX;
					// 补齐原 onremove: true 的语义（delete storage[技能名]）
					delete player.storage.xuandie_yuwei_count;
				},
			},
			gettimer: {
				// 完全体专属：失效X回合后重新获得的倒计时器
				// 独立于 count（count 会在"失"→0时被 removeSkill 清理），单独监听回合
				name: "逾围",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseBeginStart" },
				filter(event, player) {
					return player.countMark("xuandie_yuwei_get") > 0;
				},
				async content(event, trigger, player) {
					player.removeMark("xuandie_yuwei_get", 1, false);
					if (player.countMark("xuandie_yuwei_get") <= 0) {
						// 重新获得：清除 awakened 状态，恢复技能
						player.awakenedSkills.remove("xuandie_yuwei");
						player.addSkill("xuandie_yuwei");
						player.unmarkSkill("xuandie_yuwei_get");
						player.removeSkill("xuandie_yuwei_gettimer");
						game.log(player, "的技能", "#g【逾围】", "重新获得了");
					}
				},
				onremove(player, skill) {
					delete player.storage.xuandie_yuwei_get;
					delete player.storage.xuandie_yuwei_getX;
				},
			},
			restore: {
				// 恢复倒计时标记（markcount = storage 数值，addMark/removeMark 实时刷新）
				name: "逾围",
				mark: true,
				marktext: "复",
				intro: {
					content(storage, player) {
						return "还需使用" + storage + "张牌，〖逾围〗才能恢复";
					},
				},
			},
			lose: {
				// 失去倒计时标记
				name: "逾围",
				mark: true,
				marktext: "失",
				intro: {
					content(storage, player) {
						return "〖逾围〗失效" + storage + "个回合后失去";
					},
				},
			},
			get: {
				// 获得倒计时标记（完全体专属）
				name: "逾围",
				mark: true,
				marktext: "获",
				intro: {
					content(storage, player) {
						return "〖逾围〗将在" + storage + "个回合后重新获得";
					},
				},
			},
		},
	},
	// === 凶逆 ===
	// 五层横置：每被解除一次横置扣1层、失去1点体力上限、额定摸牌数与攻击范围+1，然后重新横置；
	// 全部解除后可指定属性伤害的连环传导顺序。
	qunyou_xiongni: {
		audio: 2,
		locked: true,
		trigger: { global: "gameStart" },
		forced: true,
		async content(event, trigger, player) {
			player.addSkill("qunyou_xiongni_layer");
			player.setMark("qunyou_xiongni_layer", 5);
			player.addSkill("qunyou_xiongni_bonus");
			await player.link(true);
		},
		onremove(player) {
			player.removeSkill("qunyou_xiongni_layer");
			player.removeSkill("qunyou_xiongni_bonus");
			player.removeSkill("qunyou_xiongni_order");
		},
		subSkill: {
			// 横置层数（markcount = 剩余层数）
			layer: {
				name: "凶逆",
				marktext: "链",
				intro: {
					content(storage, player) {
						return `横置层数：${player.countMark("qunyou_xiongni_layer")}`;
					},
				},
				trigger: { player: "linkAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return !player.isLinked() && player.countMark("qunyou_xiongni_layer") > 0;
				},
				async content(event, trigger, player) {
					player.removeMark("qunyou_xiongni_layer", 1, false);
					player.addMark("qunyou_xiongni_bonus", 1, false);
					await player.loseMaxHp(1);
					if (!player.isAlive()) return;
					if (player.countMark("qunyou_xiongni_layer") > 0) {
						await player.link(true);
					} else {
						player.addSkill("qunyou_xiongni_order");
						game.log(player, "的五层横置状态已经全部解除");
					}
				},
			},
			// 每解除一层的增益（storage = 已解除层数）：额定摸牌数与攻击范围+1
			bonus: {
				name: "凶逆",
				markimage: "image/card/attackRange.png",
				intro: {
					content(storage, player) {
						const n = player.countMark("qunyou_xiongni_bonus");
						return `<li>额定摸牌数+${n}<br><li>攻击范围+${n}<br><li>当前攻击范围：${player.getAttackRange()}`;
					},
				},
				mod: {
					attackRange(player, num) {
						return num + player.countMark("qunyou_xiongni_bonus");
					},
				},
				trigger: { player: "phaseDrawBegin2" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					return !event.numFixed && player.countMark("qunyou_xiongni_bonus") > 0;
				},
				content(event, trigger, player) {
					trigger.num += player.countMark("qunyou_xiongni_bonus");
				},
			},
			// 五层全部解除后的「指定传导顺序」状态载体（动态注册全局劫持技能）
			order: {
				charlotte: true,
				init(player) {
					game.addGlobalSkill("qunyou_xiongni_order_hook", player);
				},
				onremove(player) {
					game.removeGlobalSkill("qunyou_xiongni_order_hook", player);
				},
			},
			// 属性伤害传导改由持有者指定顺序。priority 必须高于引擎 _lianhuan（silent 生效后为1）
			order_hook: {
				charlotte: true,
				_priority: 5,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "damageAfter" },
				filter(event, player) {
					return event.lianhuanable == true && game.hasPlayer((cur) => cur.isAlive() && cur.hasSkill("qunyou_xiongni_order"));
				},
				async content(event, trigger, player) {
					// 先掐掉引擎默认的座次传导，再由持有者指定顺序重放
					trigger.lianhuanable = false;
					// 本次重放产生的传导伤害不再二次劫持
					if (trigger._qunyou_xiongni_chain) return;
					const owner = game.findPlayer((cur) => cur.isAlive() && cur.hasSkill("qunyou_xiongni_order"));
					if (!owner) return;
					const targets = game.filterPlayer((cur) => cur != trigger.player && cur.isLinked()).sortBySeat(trigger.player);
					if (!targets.length) return;
					let order = targets.slice();
					if (targets.length > 1) {
						const go = await owner.chooseBool("凶逆：是否指定属性伤害的传递顺序？（取消则按座次）").set("ai", () => 1).forResult();
						if (go?.bool) {
							const remaining = targets.slice();
							const chosen = [];
							while (remaining.length > 1) {
								const res = await owner
									.chooseTarget(`凶逆：选择下一位受到传导的角色（剩余${remaining.length}名）`, true, (card, me, t) => remaining.includes(t))
									.set("ai", (target) => (target ? -get.attitude(owner, target) : 0))
									.forResult();
								if (!res?.targets?.length) break;
								const t = res.targets[0];
								chosen.push(t);
								remaining.remove(t);
							}
							chosen.push(...remaining);
							order = chosen;
						}
					}
					const { num, nature, cards, card, source } = trigger;
					for (const target of order) {
						if (!target.isAlive() || !target.isLinked()) continue;
						const evt = target.damage(num, nature, cards, card, source || "nosource");
						evt.set("_qunyou_xiongni_chain", true);
						await evt;
					}
				},
			},
		},
	},
	// === 观变 ===
	// 每轮结束时，你与一名其他角色依次执行额外回合（你先，再对方）；
	// 期间所有角色非锁定技失效、造成的伤害均视为火焰伤害。
	// 两个额外回合结束后，造成伤害较少的角色与未造成伤害的角色分别失去1点体力（可叠加）。
	qunyou_guanbian: {
		audio: 2,
		forced: true,
		trigger: { global: "roundEnd" },
		filter(event, player) {
			return player.isAlive() && game.hasPlayer((cur) => cur != player && cur.isAlive());
		},
		async content(event, trigger, player) {
			const res = await player
				.chooseTarget("观变：选择一名其他角色与你依次执行额外回合", true, (card, me, t) => t != me)
				.set("ai", (target) => (target ? -get.attitude(player, target) : 0))
				.forResult();
			if (!res?.targets?.length) return;
			const target = res.targets[0];
			// 期间所有角色非锁定技失效（原本已有 fengyin 的不重复挂、也不误删）
			const blocked = [];
			for (const cur of game.filterPlayer()) {
				if (!cur.hasSkill("fengyin")) {
					cur.addSkill("fengyin");
					blocked.push(cur);
				}
			}
			// 期间所有伤害均视为火焰伤害
			game.addGlobalSkill("qunyou_guanbian_fire");
			const dealt = new Map([[player, 0], [target, 0]]);
			const collect = () => {
				for (const cur of [player, target]) {
					const sum = cur.getHistory("sourceDamage").reduce((n, evt) => n + (evt.num || 0), 0);
					dealt.set(cur, (dealt.get(cur) || 0) + sum);
				}
			};
			try {
				// phase 带技能名 → lib.onround 不把额外回合判为新的一轮
				await player.phase("qunyou_guanbian");
				collect();
				if (target.isAlive()) {
					await target.phase("qunyou_guanbian");
					collect();
				}
			} finally {
				game.removeGlobalSkill("qunyou_guanbian_fire");
				for (const cur of blocked) {
					if (cur.hasSkill("fengyin")) cur.removeSkill("fengyin");
				}
			}
			const a = dealt.get(player) || 0,
				b = dealt.get(target) || 0;
			const lose = async (cur) => {
				if (!cur.isAlive()) return;
				await cur.loseHp(1);
			};
			// 「造成伤害较少的角色与未造成伤害的角色分别失去1点体力」——两个条件可叠加；
			// 不再无条件让你失去体力（用户定稿：去掉「与你」）。
			if (a < b) await lose(player);
			else if (b < a) await lose(target);
			if (a == 0) await lose(player);
			if (b == 0) await lose(target);
		},
		subSkill: {
			// 观变期间的伤害转化：临时注册为全局技能
			fire: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "damageBegin1" },
				content(event, trigger, player) {
					game.setNature(trigger, "fire");
				},
			},
		},
	},
	// === 鬩怨 ===
	// 与你距离不大于1的角色回合开始时，你可以令其视为对你使用一张可以展示任意张花色各不相同牌的【火攻】。
	// 若造成伤害，其本回合至多只能使用X张牌；若其未造成伤害或使用牌达到上限后，你摸X张牌（X为你的展示牌数）。
	qunyou_xieyuan: {
		audio: 2,
		trigger: { global: "phaseBegin" },
		filter(event, player) {
			if (!event.player?.isIn()) return false;
			// 与你距离不大于1（含自己，距离 0）
			if (get.distance(player, event.player) > 1) return false;
			// 火攻目标（你）必须有手牌可展示
			return player.countCards("h") > 0;
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseBool(get.prompt("qunyou_xieyuan"), `令${get.translation(trigger.player)}视为对你使用一张【火攻】（你可展示任意张花色各不相同的手牌）`)
				.set("ai", () => true)
				.forResult();
			event.result = { bool: !!res?.bool };
		},
		async content(event, trigger, player) {
			const turnPlayer = trigger.player;
			// 展示任意张花色各不相同的手牌（1~4），X = 张数
			const result = await player
				.chooseCard("h", [1, 4], true, "鬩怨：展示任意张花色各不相同的手牌", (card) => !ui.selected.cards.some((c) => get.suit(c) === get.suit(card)))
				// 过滤依赖已选牌，关缓存（否则首检结果被缓存，同花色仍可选）
				.set("complexCard", true)
				.set("ai", (card) => 1 - get.value(card))
				.forResult();
			if (!result?.bool || !result.cards?.length) return;
			const revealed = result.cards.slice();
			const X = revealed.length;
			const suits = revealed.map((card) => get.suit(card));
			// 令其视为对你使用一张【火攻】（真实牌，可被无懈；展示/弃牌规则由子技能改写）
			const next = turnPlayer.useCard({ name: "huogong", isCard: true }, [], [player], "qunyou_xieyuan");
			next.set("qunyou_xieyuan", true);
			next.set("qunyou_xieyuan_cards", revealed);
			next.set("qunyou_xieyuan_suits", suits);
			await next;
			// 是否真的造成伤害（排除被防止/无懈）
			const damaged = player.getHistory("damage", (evt) => evt.source === turnPlayer && evt.num > 0 && evt.getParent("useCard") === next).length > 0;
			if (!damaged) {
				await player.draw(X);
				return;
			}
			// 造成伤害：其本回合至多使用X张牌；达到上限后你摸X张
			turnPlayer.addTempSkill("qunyou_xieyuan_limit");
			turnPlayer.setStorage("qunyou_xieyuan_limit", { ownerId: player.playerid, limit: X, done: false });
			turnPlayer.markSkill("qunyou_xieyuan_limit");
			// 火攻本身已计入一次使用
			if (turnPlayer.countUsed() >= X) {
				turnPlayer.storage.qunyou_xieyuan_limit.done = true;
				await player.draw(X);
			}
		},
		group: ["qunyou_xieyuan_huogong"],
		subSkill: {
			// 改写这张火攻：目标展示“你已选好的牌”，使用者弃置与其中任一花色相同的牌
			huogong: {
				charlotte: true,
				trigger: { global: "huogongBegin" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					const useEvt = event.getParent("useCard");
					return !!useEvt?.qunyou_xieyuan && event.target === player;
				},
				content(event, trigger, player) {
					const useEvt = trigger.getParent("useCard");
					const revealed = useEvt?.qunyou_xieyuan_cards || [];
					const suits = useEvt?.qunyou_xieyuan_suits || revealed.map((card) => get.suit(card));
					trigger.set("chooseToShow", async () => ({ bool: true, cards: revealed.slice() }));
					trigger.set("filterDiscard", (card) => suits.includes(get.suit(card)));
				},
			},
			// 本回合至多使用X张牌（挂在回合角色身上，回合结束移除）
			limit: {
				charlotte: true,
				name: "鬩怨",
				mark: true,
				onremove: true,
				intro: {
					markcount(storage) {
						return storage?.limit ?? 0;
					},
					content(storage, player) {
						const limit = storage?.limit ?? 0;
						return `本回合至多使用${get.cnNumber(limit)}张牌（已使用${get.cnNumber(player.countUsed())}张）`;
					},
				},
				mod: {
					cardEnabled(card, player) {
						const storage = player.storage.qunyou_xieyuan_limit;
						if (storage && player.countUsed() >= storage.limit) return false;
					},
					cardSavable(card, player) {
						const storage = player.storage.qunyou_xieyuan_limit;
						if (storage && player.countUsed() >= storage.limit) return false;
					},
				},
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				silent: true,
				filter(event, player) {
					const storage = player.storage.qunyou_xieyuan_limit;
					return !!storage && !storage.done && player.countUsed() >= storage.limit;
				},
				async content(event, trigger, player) {
					const storage = player.storage.qunyou_xieyuan_limit;
					if (!storage || storage.done) return;
					storage.done = true;
					const owner = game.players.concat(game.dead).find((p) => p.playerid == storage.ownerId);
					if (owner?.isIn()) await owner.draw(storage.limit);
				},
			},
		},
	},
// === 清隐 ===
// 四项固定列表，剩余项数存 storage.qunyou_qingyin（4→0）。濯莲删尾、止喧复原。
// 出牌阶段**直接选要弃的牌**（不先问 X），弃几张就依次执行前几项（X = 弃置数，1~剩余项数）。
// 周始：X == 剩余项数（本次把剩余项全执行完了）且还有被删除的项时，
//       追加执行「紧邻的删除项」= 第（剩余项数+1）项。删尾 ⇒ 该项必然是被删掉的。
// 例：剩 2 项弃 2 张 → 执行 1、2，再周始执行 3；剩 3 项弃 3 张 → 执行 1、2、3，再周始执行 4。
qunyou_qingyin: {
	audio: 2,
	mark: true,
	marktext: "隐",
	intro: {
		name: "清隐",
		content: "剩余项数：$<br>周始：执行完所有剩余项后，追加执行相邻的删除项",
	},
	enable: "phaseUse",
	init(player) {
		if (typeof player.storage.qunyou_qingyin != "number") {
			player.storage.qunyou_qingyin = lib.qunyouQingyinTotal;
		}
	},
	filter(event, player) {
		if (lib.qunyouQingyinLen(player) <= 0 || player.countCards("hes") <= 0) return false;
		// AI/托管每个出牌阶段只允许发动一次：第 2 项「摸X张牌」会把刚弃的牌摸回来，
		// 手牌数不减少 ⇒ AI 可以「弃2摸2」无限重复；弃牌窗被取消时引擎也会重新给出按钮。
		// 人类不受此限（描述允许重复发动）。
		// 注意 isUnderControl(true) 对「本地人类自己」返回 true（player.js 的 isUnderControl：
		// this === me 且 self 为真 ⇒ true），所以「AI 或托管」要写成取反或 _status.auto。
		if ((!player.isUnderControl(true) || _status.auto) && player.storage.qunyou_qingyin_phase === game.phaseNumber) {
			return false;
		}
		return true;
	},
	async content(event, trigger, player) {
		// 必须在任何 await 之前写：AI 取消弃牌后 filter 仍为真，引擎会再次给出按钮 → 无限循环。
		player.storage.qunyou_qingyin_phase = game.phaseNumber;
		const len = lib.qunyouQingyinLen(player);
		const max = Math.min(len, player.countCards("hes"));
		if (max <= 0) {
			return;
		}
		// 不做「先选 X 再选牌」：直接让玩家选要弃的牌，弃几张就执行前几项（X = 弃置数，1~剩余项数）。
		// 第 4 项要用的就是这些牌，所以弃牌结果必须留在 discarded 里。
		const discardResult = await player
			.chooseToDiscard({
				prompt: `清隐：弃置X张牌，依次执行前X项（剩余${len}项：${lib.qunyouQingyinTexts.slice(0, len).join("、")}）`,
				selectCard: [1, max],
				position: "hes",
			})
			.set("ai", (card) => {
				// AI 只执行到第 2 项为止（第 3 项是「受到1点伤害」，不能主动吃）；
				// 同时至少弃 1 张，否则 chooseToDiscard 会取消、技能白发动。
				const target = Math.max(1, Math.min(lib.qunyouQingyinLen(player), 2));
				if (ui.selected.cards.length >= target) return -1;
				return 2 - get.value(card);
			})
			.forResult();
		if (!discardResult?.bool) {
			return;
		}
		// 本次弃置的牌：第 4 项「使用其中的一张牌」直接拿弃牌堆里的这些牌来用，
		// 与「离论」同款（clan.js:4647-4659：filterInD("d") → chooseButton → $gain2 → chooseUseTarget）
		const discarded = (discardResult.cards || []).slice();
		const x = discarded.length;
		if (x < 1) {
			return;
		}
		player.logSkill("qunyou_qingyin");
		const exec = async (index) => {
			switch (index) {
				case 1: {
					if (lib.qunyouEnterHidden(player)) {
						game.log(player, "进入了隐匿状态");
					}
					break;
				}
				case 2: {
					await player.draw(x);
					break;
				}
				case 3: {
					await player.damage(1);
					break;
				}
				case 4: {
					const cards = discarded.filterInD("d").filter((card) => player.hasUseTarget(card));
					if (!cards.length) {
						game.log(player, "没有可使用的牌");
						break;
					}
					const { bool, links } = await player
						.chooseButton(["清隐：是否使用其中的一张牌？", cards])
						.set("filterButton", (button) => get.event().player.hasUseTarget(button.link))
						.set("ai", (button) => get.event().player.getUseValue(button.link))
						.forResult();
					if (!bool || !links?.length) {
						break;
					}
					const card = links[0];
					player.$gain2(card, false);
					await game.delayx();
					await player.chooseUseTarget(true, card, false);
					break;
				}
			}
		};
		for (let i = 1; i <= x; i++) {
			if (!player.isIn() || player.hp <= 0) {
				return;
			}
			await exec(i);
		}
		if (x == len && len < lib.qunyouQingyinTotal) {
			game.log(player, "「周始」：执行第", len + 1, "项");
			await exec(len + 1);
		}
	},
	ai: {
		order: 1,
		result: { player: 0.1 },
	},
},
// === 濯莲 ===
// 锁定技：一次获得/失去「多张且不同类型」的牌后，二选一：删除清隐最后一项 / 失去1点体力。
// 「多张」按 ≥2 张、「不同类型」按 get.type2（基本/锦囊/装备）去重后 ≥2 种判。
// 清隐已删空时只剩「失去1点体力」一项，不再询问。
qunyou_zhuolian: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: ["gainAfter", "loseAfter"] },
	filter(event, player) {
		const cards = (event.cards || []).filter((card) => card && get.position(card, true));
		if (cards.length < 2) {
			return false;
		}
		return new Set(cards.map((card) => get.type2(card))).size >= 2;
	},
	async content(event, trigger, player) {
		const len = lib.qunyouQingyinLen(player);
		// 已经没有可删除的项，只能失去体力
		if (len <= 0) {
			await player.loseHp(1);
			return;
		}
		const del = "删除最后一项";
		const lose = "失去1点体力";
		const result = await player
			.chooseControl(del, lose)
			.set("prompt", `濯莲：删除「清隐」的最后一项，或失去1点体力（当前剩余${len}项）`)
			.set("choiceList", [
				`<span class="bluetext">删除第${len}项「${lib.qunyouQingyinTexts[len - 1]}」</span>`,
				`<span class="bluetext">失去1点体力</span>`,
			])
			.set("ai", () => (get.player().hp > 2 ? lose : del))
			.forResult();
		if (result?.control == del) {
			lib.qunyouQingyinSetLen(player, len - 1);
			game.log(player, "删除了「清隐」的第", len, "项");
			return;
		}
		await player.loseHp(1);
	},
},
// === 止喧 ===
// 隐匿技：登场后，若本次是本回合第「体力值」次登场（全局计数，含本次），
// 可复原清隐（剩余项数回到 4）并回复1点体力。
// 注意 filter 里读的 player.hp 是 $showCharacter 已经还原过的真实体力（隐匿体 1/1 已还原）。
qunyou_zhixuan: {
	audio: 2,
	hiddenSkill: true,
	trigger: { player: "showCharacterAfter" },
	filter(event, player) {
		if (!event.toShow?.some((name) => (get.character(name, 3) || []).includes("qunyou_zhixuan"))) {
			return false;
		}
		return lib.qunyouZhixuanCount() == player.hp;
	},
	async cost(event, trigger, player) {
		event.result = await player
			.chooseBool(get.prompt("qunyou_zhixuan"), "复原「清隐」并回复1点体力")
			.set("ai", () => true)
			.forResult();
	},
	async content(event, trigger, player) {
		lib.qunyouQingyinSetLen(player, lib.qunyouQingyinTotal);
		await player.recover();
	},
},
// === 凌烈 ===
qunyou_linglie: {
	audio: 2,
	enable: ["chooseToUse", "chooseToRespond"],
	hiddenCard(player, name) {
		if (name === "tao") return lib.qunyouLinglieCan(player, 0);
		if (name === "sha") return lib.qunyouLinglieCan(player, 1);
		if (name === "shan") return lib.qunyouLinglieCan(player, 2);
		if (name === "wuxie") return lib.qunyouLinglieCan(player, 3) && player.countCards("h") > 0;
		if (name === "juedou") return lib.qunyouLinglieCan(player, 4);
		return false;
	},
	filter(event, player) {
		if (event.skill === "qunyou_linglie" || event._skill === "qunyou_linglie") return true;
		if (typeof event.filterCard !== "function") return false;
		return lib.qunyouLinglieList(event, player).length > 0;
	},
	chooseButton: {
		dialog(event, player) {
			const list = lib.qunyouLinglieList(event, player);
			if (!list.length) return ui.create.dialog("凌烈：没有可视为使用的牌");
			const dialog = ui.create.dialog("凌烈", [list, "vcard"]);
			if (list.length === 1) dialog.direct = true;
			return dialog;
		},
		check(button) {
			const name = button.link[2];
			const evt = get.event();
			const parent = typeof evt?.getParent === "function" ? evt.getParent() : null;
			if (!parent || parent.name === "chooseToRespond" || parent.type !== "phase") {
				return name === "juedou" ? 0.5 : 1;
			}
			const player = get.player();
			if (name === "juedou" && player.hp <= 1) return 0;
			return player.getUseValue(new lib.element.VCard({ name, isCard: true }));
		},
		backup(links, player) {
			const name = links[0][2];
			const base = {
				audio: "qunyou_linglie",
				viewAs: { name, isCard: true },
				popname: true,
				log: false,
			};
			if (name === "wuxie") {
				return {
					...base,
					filterCard: true,
					position: "h",
					selectCard: [1, Infinity],
					ai1(card) {
						if (ui.selected.cards.length > 0) return -1;
						return 8 - get.value(card);
					},
					async precontent(event, trigger, player2) {
						player2.logSkill("qunyou_linglie");
						const stat = player2.getStat("skill");
						stat.qunyou_linglie_3 = (stat.qunyou_linglie_3 || 0) + 1;
					},
				};
			}
			const branchMap = { tao: 0, sha: 1, shan: 2, juedou: 4 };
			const idx = branchMap[name] ?? 1;
			return {
				...base,
				filterCard: () => false,
				selectCard: -1,
				async precontent(event, trigger, player2) {
					player2.logSkill("qunyou_linglie");
					const stat = player2.getStat("skill");
					const key = `qunyou_linglie_${idx}`;
					stat[key] = (stat[key] || 0) + 1;
					if (name === "tao") {
						event.result._apply_args = { qunyou_linglie_adjust: true };
					} else if (name === "sha") {
						event.result._apply_args = { qunyou_linglie_directHit: true };
					} else if (name === "shan") {
						event.result._apply_args = { qunyou_linglie_draw: true };
					} else if (name === "juedou") {
						await player2.loseHp();
					}
				},
			};
		},
		prompt(links) {
			const name = links[0][2];
			if (name === "tao") return "凌烈：视为使用一张【桃】并将手牌调整至体力上限";
			if (name === "sha") return "凌烈：视为使用或打出不可响应的【杀】";
			if (name === "shan") return "凌烈：视为使用或打出【闪】并摸一张牌";
			if (name === "wuxie") return "凌烈：将任意张手牌当【无懈可击】使用";
			return "凌烈：失去1点体力，视为使用【决斗】";
		},
	},
	group: ["qunyou_linglie_directHit", "qunyou_linglie_draw", "qunyou_linglie_adjust"],
	subSkill: {
		directHit: {
			charlotte: true,
			priority: 10,
			forced: true,
			popup: false,
			trigger: { player: "useCard" },
			filter(event) {
				return !!event.qunyou_linglie_directHit;
			},
			async content(event, trigger) {
				game.log(trigger.card, "不可响应");
				trigger.directHit.addArray(game.players);
			},
		},
		draw: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: ["useCard", "respond"] },
			filter(event) {
				return !!event.qunyou_linglie_draw;
			},
			async content(event, trigger, player) {
				await player.draw();
			},
		},
		adjust: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "useCard" },
			filter(event) {
				return !!event.qunyou_linglie_adjust;
			},
			async content(event, trigger, player) {
				await lib.qunyou_adjustHandTo(player, player.maxHp);
			},
		},
	},
	ai: {
		respondSha: true,
		respondShan: true,
		save: true,
		directHit_ai: true,
		skillTagFilter(player, tag, arg) {
			if (tag === "save") return lib.qunyouLinglieCan(player, 0);
			if (tag === "respondSha") return lib.qunyouLinglieCan(player, 1);
			if (tag === "respondShan") return lib.qunyouLinglieCan(player, 2);
			if (tag === "directHit_ai") {
				if (!arg?.card) return false;
				return arg.card.name === "sha" && arg.card.skill === "qunyou_linglie_backup";
			}
		},
		order(item, player) {
			const evt = _status.event;
			if (!evt) return 3.1;
			if (evt.name === "chooseToRespond" || evt.type !== "phase") return 4;
			return 3.1;
		},
		result: { player: 1 },
	},
},
// === 远筹 ===
qunyou_yuanchou: {
	audio: 2,
	init() {
		lib.skill.qunyou_yuanchou.patchBinglin();
	},
	patchBinglin() {
		const info = lib.card?.binglinchengxiax;
		if (!info || info.__qunyou_yuanchou_patched) return;
		const origContent = info.content;
		info.__qunyou_yuanchou_patched = true;
		info.content = async function (event, trigger, player) {
			const cfg = event.card?.storage?.qunyou_yuanchou;
			const { target } = event;
			const fallback = () => origContent.call(this, event, trigger, player);
			if (!cfg || !player.isIn() || !target?.isIn()) return fallback();
			const [minNum, maxNum] = cfg.range || [null, null];
			const inRange = (card) => {
				if (minNum == null || maxNum == null) return false;
				const n = get.number(card);
				return typeof n === "number" && n >= minNum && n <= maxNum;
			};
			event.showCards = get.cards(4, true);
			await game.cardsGotoOrdering(event.showCards);
			await player.showCards(event.showCards, `${get.translation(player)}使用了【${get.translation(event.card)}】`, true).set("clearArena", false);
			if (player.isIn() && target.isIn() && event.showCards.length) {
				for (const card of event.showCards.slice()) {
					if ((get.name(card) === "sha" || inRange(card)) && player.canUse(card, target, false)) {
						event.showCards.remove(card);
						await player.useCard({ card, targets: [target], addCount: false });
					}
				}
			}
			const toTop = [];
			const toBottom = [];
			for (const card of event.showCards.slice()) {
				if (!inRange(card) && player.isIn()) {
					const res = await player
						.chooseBool(`远筹：是否将${get.translation(card)}改为置于牌堆底？`)
						.set("ai", () => get.value(card, player) < 5)
						.forResult();
					if (res?.bool) toBottom.push(card);
					else toTop.push(card);
				} else {
					toTop.push(card);
				}
			}
			game.broadcastAll(ui.clear);
			if (toTop.length) {
				await game.cardsGotoPile(toTop.reverse(), "insert");
			}
			if (toBottom.length) {
				game.log(player, "将", toBottom, "置于牌堆底");
				await game.cardsGotoPile(toBottom);
			}
		};
	},
	trigger: { global: "phaseZhunbeiBegin" },
	filter(event, player) {
		const actor = event.player;
		if (!actor?.isIn()) return false;
		if (actor !== player && !actor.isMaxHandcard()) return false;
		if (ui.cardPile.childNodes.length + ui.discardPile.childNodes.length < 2) return false;
		return actor.hasUseTarget({ name: "binglinchengxiax", isCard: true });
	},
	async cost(event, trigger, player) {
		const actor = trigger.player;
		const prompt =
			actor === player
				? get.prompt("qunyou_yuanchou")
				: get.prompt("qunyou_yuanchou", actor);
		const prompt2 =
			actor === player
				? "将牌堆底两张牌当【兵临城下】使用"
				: `令${get.translation(actor)}将牌堆底两张牌当【兵临城下】使用`;
		event.result = await player
			.chooseBool(prompt, prompt2)
			.set("ai", () => {
				const att = get.attitude(player, actor);
				if (att <= 0) return false;
				return game.hasPlayer((cur) => cur !== actor && actor.canUse({ name: "binglinchengxiax", isCard: true }, cur) && get.attitude(player, cur) < 0);
			})
			.forResult();
	},
	async content(event, trigger, player) {
		lib.skill.qunyou_yuanchou.patchBinglin();
		const actor = trigger.player;
		if (!actor?.isIn()) return;
		const targetRes = await actor
			.chooseTarget("远筹：选择【兵临城下】的目标", true, (card, player2, target) => actor.canUse({ name: "binglinchengxiax", isCard: true }, target))
			.set("ai", (target) => get.effect(target, { name: "binglinchengxiax", isCard: true }, actor, actor))
			.forResult();
		if (!targetRes?.bool || !targetRes.targets?.length) return;
		const target = targetRes.targets[0];
		const bottomCards = get.bottomCards(2);
		if (!bottomCards.length) return;
		const nums = bottomCards.map((c) => get.number(c)).filter((n) => typeof n === "number");
		const range = nums.length === 2 ? [Math.min(nums[0], nums[1]), Math.max(nums[0], nums[1])] : [null, null];
		await actor.useCard(
			{
				name: "binglinchengxiax",
				isCard: true,
				storage: { qunyou_yuanchou: { range } },
			},
			bottomCards,
			[target],
			"qunyou_yuanchou"
		);
	},
},
// === 殊谋 ===
qunyou_shumou: {
	audio: 2,
	trigger: { player: "damageEnd" },
	filter(event, player) {
		const lastDiscards = lib.qunyouShumouLastDiscards();
		if (!lastDiscards.length) return false;
		return game.hasPlayer((cur) => player.canCompare(cur, true));
	},
	async cost(event, trigger, player) {
		const lastDiscards = lib.qunyouShumouLastDiscards();
		if (!lastDiscards.length) return;
		const targetRes = await player
			.chooseTarget("殊谋：选择一名角色，用上次进入弃牌堆的牌与其拼点", (card, player2, target) => player2.canCompare(target, true))
			.set("ai", (target) => {
				const att = get.attitude(player, target);
				return att < 0 ? 10 - att : -1;
			})
			.forResult();
		if (!targetRes?.bool || !targetRes.targets?.length) return;
		const target = targetRes.targets[0];
		let chosenCard = lastDiscards[0];
		if (lastDiscards.length > 1) {
			const cardRes = await player
				.chooseButton(["殊谋：选择用于拼点的牌", lastDiscards], true)
				.set("ai", (button) => get.number(button.link) || 0)
				.forResult();
			if (!cardRes?.bool || !cardRes.links?.length) return;
			chosenCard = cardRes.links[0];
		}
		event.result = {
			bool: true,
			targets: [target],
			cost_data: { target, card: chosenCard },
		};
	},
	async content(event, trigger, player) {
		const { target, card: compareCard } = event.cost_data || {};
		if (!target?.isIn() || !player.canCompare(target, true) || !compareCard || get.position(compareCard, true) !== "d") {
			return;
		}
		const cmpRes = await player
			.chooseToCompare(target)
			.set("fixedResult", { [player.playerid]: compareCard })
			.forResult();
		if (!cmpRes || cmpRes.cancelled) return;
		const pCard1 = cmpRes.player || compareCard;
		const pCard2 = cmpRes.target;
		const judgeRes = await player.judge().forResult();
		const judgeCard = judgeRes?.card;
		const three = [pCard1, pCard2, judgeCard].filter(Boolean);
		const colors = three.map((c) => get.color(c));
		const sameColor = three.length === 3 && (colors[0] === "red" || colors[0] === "black") && colors[0] === colors[1] && colors[1] === colors[2];
		const winner = !cmpRes.tie && cmpRes.winner?.isIn() ? cmpRes.winner : null;
		const validInstant = [];
		if (sameColor && winner && winner.countCards("he") >= 3) {
			const seen = new Set();
			for (const c of three) {
				const name = get.name(c);
				const nature = get.nature(c) || "";
				const type = get.type(c);
				if ((type !== "basic" && type !== "trick") || name === "shan" || name === "wuxie") continue;
				const key = `${name}|${nature}`;
				if (seen.has(key)) continue;
				seen.add(key);
				if (winner.hasUseTarget(get.autoViewAs({ name, nature }, "unsure"))) {
					validInstant.push([type, nature, name]);
				}
			}
		}
		if (validInstant.length > 0) {
			const changeRes = await player
				.chooseBool(`殊谋：以上三张牌颜色相同，是否改为令${get.translation(winner)}将三张牌当其中一张即时牌使用？`)
				.set("ai", () => get.attitude(player, winner) > 0)
				.forResult();
			if (changeRes?.bool) {
				let picked = validInstant[0];
				if (validInstant.length > 1) {
					const btnRes = await winner
						.chooseButton(["殊谋：选择要视为使用的即时牌", [validInstant, "vcard"]], true)
						.set("ai", (button) => winner.getUseValue(new lib.element.VCard({ name: button.link[2], nature: button.link[1], isCard: true })) || 1)
						.forResult();
					if (!btnRes?.bool || !btnRes.links?.length) return;
					picked = btnRes.links[0];
				}
				const [, vNature, vName] = picked;
				const cardRes = await winner
					.chooseCard("he", 3, true, `殊谋：选择三张牌当【${vNature ? get.translation(vNature) : ""}${get.translation(vName)}】使用`)
					.set("ai", (c) => 6 - get.value(c, winner))
					.forResult();
				if (cardRes?.bool && cardRes.cards?.length === 3) {
					const usedVcard = get.autoViewAs({ name: vName, nature: vNature }, cardRes.cards);
					if (winner.hasUseTarget(usedVcard)) {
						await winner.chooseUseTarget(usedVcard, cardRes.cards, true);
					}
				}
				return;
			}
		}
		// 默认：从仍在弃牌堆的三张牌中分配两张
		const pool = three.filter((c) => get.position(c, true) === "d");
		for (let i = 0; i < 2 && pool.length > 0; i++) {
			let chosen = pool[0];
			if (pool.length > 1) {
				const pickRes = await player
					.chooseButton([`殊谋：选择要分配的牌（第${i + 1}/2张）`, pool], true)
					.set("ai", (button) => get.value(button.link, player))
					.forResult();
				if (!pickRes?.bool || !pickRes.links?.length) break;
				chosen = pickRes.links[0];
			}
			const recvRes = await player
				.chooseTarget(1, true, `殊谋：选择获得${get.translation(chosen)}的角色`)
				.set("ai", (target) => get.attitude(player, target) * (get.value(chosen, target) + 1))
				.forResult();
			if (recvRes?.bool && recvRes.targets?.length) {
				await recvRes.targets[0].gain(chosen, "gain2");
			}
			pool.remove(chosen);
		}
	},
},
// === 过实 ===
// 描述：锁定技，你的锦囊牌只能当做“智囊”使用。当你成为锦囊牌的目标时，使用者须重铸一张锦囊牌使之无法被响应，
//   否则取消之。
//
// 七问：
//   谁   = ①前半段：你（把手里/装备区/判定区的锦囊牌强制改写成智囊名）；②后半段：使用者（须重铸）与
//          你（成为目标方，触发者）。
//   何时 = ①常驻改写 → mod.cardEnabled（封锁原牌名）+ chooseToUse 转化窗；
//          ②「成为锦囊牌的目标时」→ target: "useCardToTargeted"（content.js:9366-9389 逐目标派发）。
//   条件 = ①持有锦囊牌；②该牌是锦囊（get.type2 == "trick"）且目标是你本人。
//   代价 = 无（锁定技，「须」由使用者承担）。
//   效果 = ①锦囊牌只能当智囊牌使用；
//          ②使用者重铸一张锦囊牌 → **整张牌**都无法被响应（用户定稿）；
//            否则把「你」这个目标从这次结算里取消。
//   持续 = ①常驻；②单次结算。
//   边界 = 使用者没有其它锦囊牌可重铸 → 直接走「否则取消之」；
//          同一张牌有多个目标时只询问一次（牌级效果，见 filter 里的 _qunyou_guoshi_done），
//          无懈等无目标牌不进入本流程。
//
// 「只能当X使用」照原生界梁子 olliangzi（character/collab.js:2289-2310）与祈征 qunyou_qizheng：
//   mod.cardEnabled 封锁使用窗 + mod.cardSavable 封锁濒死窗（两条链独立，缺一不可，
//   见 技能工作流/docs/强制视为类技能写法.md §二）。
//   封锁判据照 olliangzi：只认带 `cards` 数组的**实体牌**，转化出的虚拟牌天然放行，
//   否则会把自己转化出的智囊牌一起封死（死锁）。
// 「智囊」不写死三张：get.zhinangs() 读 lib.config.zhinang_tricks（get/index.js:841），
//   实测配置含【过河拆桥】【无懈可击】【无中生有】【洞烛先机】四张，写死会漏牌。
//   翻译里的「智囊」用 get.poptip("rule_zhinang")——原生统一写法
//   （bingshi.js:7570 spmiaolve、shiji.js:11395 lingce、tw.js:30082 twylyanshi 等 12 处），
//   该 poptip 定义在 noname/library/poptip.js:10，info 里也写明默认就是这四张。
// 无懈的特殊性（技能工作流/docs/印牌类技能标准.md §3 轴④）：
//   无懈不能主动使用，只在无懈窗（event.type == "wuxie"）里打出 ⇒ filter 必须按窗口分流，
//   预检必须走 hiddenCard（hasWuxie 只认 hiddenCard / hiddenWuxie / 静态 viewAs.name=="wuxie"）。
// 「无法被响应」= useEvent.directHit.addArray(全体)（原生 qiaoli character/sp.js:26077 整体加的写法）；
//   directHit 在第 12 步被消费（content.js:9576，按目标逐个判 includes），
//   晚于 useCardToTargeted（第 5 步），此处写入有效。
// 「否则取消之」= useEvent.excluded.add(player)（原生同款见 threed_anzhi / ft_tongji）。
qunyou_guoshi: {
	audio: 2,
	forced: true,
	locked: true,
	mod: {
		// 照原生 olliangzi（collab.js:2293-2310）的判据：只封锁「实体锦囊牌」。
		// 「cards 存在且是数组」= 这张牌的底牌在玩家区域里（实体牌）；转化出来的虚拟牌没有这个特征，
		// 天然放行 —— 否则会把自己转化出的智囊牌也一起封掉（死锁）。
		cardEnabled(card, player) {
			if (!card || !Array.isArray(card.cards) || !card.cards.length) return;
			// 转化目标名（智囊牌本身）放行
			if (lib.qunyouGuoshiNames().includes(get.name(card))) return;
			// 底牌里只要有一张是锦囊就算锦囊牌
			if (!card.cards.some((c) => get.type2(c, player) == "trick")) return;
			return false;
		},
		// 濒死求桃窗独立一条链（两条链缺一不可，见 强制视为类技能写法.md §二）
		cardSavable(card, player) {
			if (!card || !Array.isArray(card.cards) || !card.cards.length) return;
			if (lib.qunyouGuoshiNames().includes(get.name(card))) return;
			if (!card.cards.some((c) => get.type2(c, player) == "trick")) return;
			return false;
		},
	},
	enable: "chooseToUse",
	// 无懈窗的通行证：hasWuxie 只认 hiddenCard / hiddenWuxie / 静态 viewAs.name=="wuxie"
	hiddenCard(player, name) {
		if (!lib.qunyouGuoshiNames().includes(name)) return false;
		return lib.qunyouGuoshiMaterials(player).length > 0;
	},
	filter(event, player) {
		// 技能点选后 filterCard 已被事件接管，首行放行（印牌类技能标准.md §0.4）
		if (event.skill === "qunyou_guoshi" || event._skill === "qunyou_guoshi") return true;
		if (typeof event.filterCard !== "function") return false;
		const materials = lib.qunyouGuoshiMaterials(player);
		if (!materials.length) return false;
		// ① 这个窗口需不需要智囊名（函数式 viewAs 引擎不替我判牌名）
		//    无懈只在无懈窗可用：event.type == "wuxie"（松烟 potsongyan character/bingshi.js:1632 同款）
		const need = lib.qunyouGuoshiNames().filter((name) => {
			if (name == "wuxie" && event.type != "wuxie") return false;
			if (name != "wuxie" && event.type == "wuxie") return false;
			return event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event);
		});
		if (!need.length) return false;
		return true;
	},
	// ⚠️ 顶层**不写** selectCard / position / filterCard。
	// 顶层写这些 = 告诉引擎「点技能按钮前必须先选牌」，于是出现
	// 「点按钮 → 选牌 → 选牌面 → 再选牌」的两轮选牌。
	// 原生转化技（猘锋 dczhifeng character/newjiang.js:488-527、清严 potqingyan bingshi.js）顶层都只有
	// enable + filter + viewAsFilter + chooseButton，素材由 backup 的 filterCard/selectCard 承担。
	viewAsFilter(player) {
		return lib.qunyouGuoshiMaterials(player).length > 0;
	},
	chooseButton: {
		dialog(event, player) {
			const list = lib
				.qunyouGuoshiNames()
				.filter((name) => {
					if (name == "wuxie" && event.type != "wuxie") return false;
					if (name != "wuxie" && event.type == "wuxie") return false;
					return event.filterCard(get.autoViewAs({ name, isCard: true }, "unsure"), player, event);
				})
				.map((name) => ["锦囊", "", name]);
			if (!list.length) return ui.create.dialog("过实：将一张锦囊牌当作", "hidden");
			const dialog = ui.create.dialog("过实：将一张锦囊牌当作", [list, "vcard"], "hidden");
			// 只有一个可选牌面时自动选中，不再让玩家点一次（原生标准写法：
			// 猘锋 dczhifeng character/newjiang.js:556、烈志 pot_liezhi bingshi.js:2900、清严 potqingyan bingshi.js:3005）。
			// 印【无懈可击】这种只剩一个候选的窗口，这一步就是多余的点击。
			dialog.direct = true;
			return dialog;
		},
		filter(button, player) {
			const evt = get.event().getParent();
			return evt.filterCard(get.autoViewAs({ name: button.link[2], isCard: true }, "unsure"), player, evt);
		},
		check(button) {
			const evt = get.event().getParent();
			if (evt.type == "wuxie") return 9 - get.value({ name: button.link[2] });
			if (evt.type != "phase") return 1;
			return get.player().getUseValue(get.autoViewAs({ name: button.link[2], isCard: true }), null, true);
		},
		backup(links, player) {
			const name = links[0][2];
			return {
				audio: "qunyou_guoshi",
				// 照原生猘锋 dczhifeng（character/newjiang.js:612-664）/ 清严 potqingyan（bingshi.js:3008-3031）：
				// backup 正常带 filterCard + selectCard，选完牌面后再由玩家指定被转化的素材牌。
				// 只有一个牌面时的「少点一次」由 dialog.direct 承担（见上），不在这里省。
				filterCard(card, player2) {
					return get.type2(card, player2) == "trick";
				},
				selectCard: 1,
				position: "hej",
				viewAs: { name, isCard: true },
				popname: true,
				check(card) {
					return 6 - get.value(card);
				},
				async precontent(event, trigger, player2) {
					player2.logSkill("qunyou_guoshi");
				},
			};
		},
		prompt(links) {
			return "过实：将一张锦囊牌当作【" + get.translation(links[0][2]) + "】使用";
		},
	},
	// ②「当你成为锦囊牌的目标时，使用者须重铸一张锦囊牌使之无法被响应，否则取消之」
	group: ["qunyou_guoshi_target"],
	subSkill: {
		target: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { target: "useCardToTargeted" },
			filter(event, player) {
				if (event.target !== player) return false;
				// 只对「锦囊牌」生效
				const card = event.card;
				if (!card) return false;
				const cards = event.cards && event.cards.length ? event.cards : [card];
				const isTrick = cards.some((c) => get.type2(c) == "trick") || get.type2(card) == "trick";
				if (!isTrick) return false;
				// 使用者必须存活即可 —— **不排除「使用者就是自己」**：
				// 自己使用锦囊牌指定自己为目标时同样要触发（自己须重铸一张其它锦囊牌，否则此牌对自己取消）。
				const user = event.player;
				if (!user || !user.isIn()) return false;
				// 同一张牌只处理一次：useCardToTargeted 是逐目标派发的，多目标锦囊会对每个目标各来一遍，
				// 但「重铸一张锦囊牌」与「整张牌不可被响应」都是牌级的，重复询问没有意义。
				// 标记挂在 useCard 事件上（不是 useCardToTargeted），窗口之间共享。
				const useEvent = event.getParent("useCard");
				if (!useEvent || useEvent.name != "useCard") return false;
				if (useEvent._qunyou_guoshi_done) return false;
				return true;
			},
			async content(event, trigger, player) {
				const user = trigger.player;
				const useEvent = trigger.getParent("useCard");
				if (!user?.isIn() || !useEvent || useEvent.name != "useCard") return;
				if (useEvent._qunyou_guoshi_done) return;
				useEvent._qunyou_guoshi_done = true;
				// 「使用者须重铸一张锦囊牌」：候选 = 使用者手上/装备/判定区里的锦囊牌（不含正在使用的那张）
				const pool = user.getCards("hej", (card) => get.type2(card, user) == "trick" && !(trigger.cards || []).includes(card));
				let recast = false;
				if (pool.length) {
					// 「须」= 强制：有牌就必须选，取消了也按「未重铸」处理（走否则分支）
					const result = await user
						.chooseCard("过实：须重铸一张锦囊牌，否则此牌对" + get.translation(player) + "无效", "hej", true, (card) => pool.includes(card))
						.set("ai", (card) => 6 - get.value(card))
						.forResult();
					if (result?.bool && result.cards?.length) {
						await user.recast(result.cards);
						recast = true;
					}
				}
				if (recast) {
					// 重铸成功 → 整张牌都无法被响应（用户定稿：不是只对"你"）。
					// directHit.addArray(game.players) 让这张牌对所有目标都不可响应，
					// 原生 qiaoli character/sp.js:26077 就是整体加的写法。
					useEvent.directHit ??= [];
					useEvent.directHit.addArray(game.players.concat(game.dead));
					game.log(player, "的", "#g【过实】", "：", user, "重铸了锦囊牌，", trigger.card, "无法被响应");
				} else {
					// 未重铸 → 取消之（把这个目标从本次结算里摘掉）
					if (!useEvent.excluded) useEvent.excluded = [];
					useEvent.excluded.add(player);
					game.log(player, "的", "#g【过实】", "：", user, "未重铸锦囊牌，", trigger.card, "对其被取消");
				}
			},
		},
	},
	ai: {
		order: 8,
		result: { player: 1 },
	},
},

// === 才器 ===
// 描述：锁定技，若你的手牌数不小于3/2/1/0，你视为拥有“奇才”/“狂才”/“傲才”/“恃才”。
// 实现：「视为拥有」= addAdditionalSkills 挂账、removeAdditionalSkills 按账回收（同 threed_shixing 失兴，
//   原生 xinfu_qianchong / baobian / olanle / relinglong 同款），不复制那四个原生技能的实现。
//   ⚠️ 两个引擎方法都返回 changeSkills **事件**（player.js:10908-10921 createEvent），必须 await，
//      否则 additionalSkills 账目还没写回就往下判，have 恒为空 → 每回合整批重加且删不掉。
//   四个技能都是原生已注册 id：reqicai（refresh.js:14951 奇才）/ rekuangcai（huicui.js:16405 狂才）/
//      aocai（sp.js:41805 傲才）/ nzry_shicai（shenhua.js:2819 恃才）。
qunyou_caiqi: {
	audio: 2,
	// 静默：这是「视为拥有」的状态同步，不是需要玩家感知的发动。
	// silent 会自动带 popup:false（game/index.js:8307-8313），无 popup、无「发动了才器」日志。
	silent: true,
	forced: true,
	locked: true,
	init(player, skill) {
		lib.qunyouCaiqiRefresh(player, skill);
	},
	onremove(player, skill) {
		player.removeAdditionalSkill("qunyou_caiqi_additional");
	},
	// 需要重算的场景：
	//   ① 自己的手牌数变了（摸/弃/获得/失去）→ player 系三个时机；
	//   ② 其他角色的手牌数变了 → 会影响「众数」判定（傲才）；
	//   ③ 角色死亡/离场 → "场上还有谁"变了。
	// 时机照本扩倚阀 xiaobai_yifa_mark（xiaobai.js:17112-17130）。
	// ⚠️ 为什么必须加 gameStart + phaseBegin 兜底（否则开局技能栏看不到奇才/狂才）：
	//   ① init 时 _status.event 常为空，refresh 直接 early-return；
	//   ② 初始发牌走 directgain，**不派发 gainAfter**（content.js:3239），所以开局那次发牌触发不到本技能；
	//   ③ 发牌期间 gameDrawed 还是 false，gain/lose 的 trigger 被 gameEvent.js:425 直接 return 拦掉。
	//   三者叠加 ⇒ 手牌数已定、却一次都没刷上。gameStart / 每回合 phaseBegin（此时手牌数一定已确定）兜底刷新。
	// ⚠️ filter 只判「时机/资格」，真正的「要不要变」交给 refresh 内部：对比 want/have，无变化就 return，
	//    不会重复加技能、不会写日志。即使装备进出、判定区变化等事件触发了 filter，refresh 也会空转返回。
	trigger: {
		player: ["gainAfter", "loseAfter", "discardAfter", "phaseBegin"],
		global: ["gameStart", "gainAfter", "loseAfter", "loseAsyncAfter", "dieAfter"],
	},
	filter(event, player) {
		return player.isIn();
	},
	async content(event, trigger, player) {
		await lib.qunyouCaiqiRefresh(player, "qunyou_caiqi");
	},
	intro: {
		content(storage, player) {
			const list = lib.qunyouCaiqiGet(player);
			if (!list.length) return "当前未视为拥有技能";
			return `当前视为拥有${list.map((name) => "〖" + get.translation(name) + "〗").join("、")}`;
		},
	},
	ai: {
		threaten: 1,
	},
},
}
// 凌烈：每回合各限一次的条件判定与可用牌面列表
const qunyouLinglieCan = (player, num) => {
	if (!player) return false;
	const hc = player.countCards("h");
	const hp = player.hp;
	const match = num === 4 ? hc >= 4 || hp >= 4 : hc === num || hp === num;
	if (!match) return false;
	return !((player.getStat("skill")?.[`qunyou_linglie_${num}`] || 0) > 0);
};
const qunyouLinglieList = (event, player) => {
	if (!event || !player || typeof event.filterCard !== "function") return [];
	const isRespond = event.name === "chooseToRespond";
	const entries = [
		[0, "tao"],
		[1, "sha"],
		[2, "shan"],
		[3, "wuxie"],
		[4, "juedou"],
	];
	const list = [];
	for (const [num, name] of entries) {
		if (!qunyouLinglieCan(player, num)) continue;
		if (isRespond && num !== 1 && num !== 2) continue;
		if (num === 3) {
			if (event.type !== "wuxie" || player.countCards("h") <= 0) continue;
		} else {
			if (event.type === "wuxie") continue;
		}
		if (event.filterCard(get.autoViewAs({ name, isCard: true }, []), player, event)) {
			list.push([get.type(name), "", name]);
		}
	}
	return list;
};
// 龙威的「响应标签」判定（供 precontent.js 注册的全局技能 qunyou_longwei_tag 使用）：
// 附近是否存在「可用的龙威持有者」。有 → 让引擎认为该角色「有【杀】/【闪】」。
// 否则 skip_shan（"无闪自动取消"）等预检会让没杀/闪的角色**根本不弹响应窗口**，龙威拦不到。
// 手法同护驾 hujia（character/standard.js:516-527）/ 激将 jijiang：hasSha()/hasShan()
// 会回退到 hasSkillTag("respondSha"/"respondShan")（player.js:13516/13535）。
export const qunyou_longwei_tagFilter = (player) =>
	game.hasPlayer(
		(cur) =>
			cur != player &&
			cur.isIn() &&
			cur.hasSkill("qunyou_longwei") &&
			!cur.hasSkill("qunyou_longwei_used") &&
			cur.countCards("hes") &&
			get.distance(cur, player) <= 1
	);

// ===== StepCompiler 可见性：编译后的回调（content/cost/precontent/onuse）里只能用引擎注入的名字，
// 模块作用域的函数/import 全部丢失，所以这里统一挂到 lib 上，回调里写 lib.xxx。
lib.qunyou_jike_texts = qunyou_jike_texts;
lib.qunyou_jike_del = qunyou_jike_del;
lib.qunyou_jike_selectable = qunyou_jike_selectable;
lib.qunyou_jike_exec = qunyou_jike_exec;
lib.qunyou_jike_change = qunyou_jike_change;
lib.qunyou_manfu_discardCards = qunyou_manfu_discardCards;
lib.qunyou_manfu_availableSuits = qunyou_manfu_availableSuits;
lib.qunyou_wanghao_targets = qunyou_wanghao_targets;
lib.qunyouYeGain = qunyouYeGain;
lib.qunyou_zhanwei2_shaCount = qunyou_zhanwei2_shaCount;
lib.xuandie_jiji_refreshMark = xuandie_jiji_refreshMark;
lib.xuandie_junce_getSides = xuandie_junce_getSides;
lib.xuandie_xiangfu_diffAfter = xuandie_xiangfu_diffAfter;
lib.xuandie_xiangfu_category = xuandie_xiangfu_category;
lib.qunyouLinglieCan = qunyouLinglieCan;
lib.qunyouLinglieList = qunyouLinglieList;
const qunyouShumouLastDiscards = () => {
	const gh = _status.globalHistory || [];
	for (let g = gh.length - 1; g >= 0; g--) {
		const moves = gh[g]?.cardMove || [];
		for (let i = moves.length - 1; i >= 0; i--) {
			const evt = moves[i];
			if (evt.name !== "cardsDiscard" && (evt.name !== "lose" || evt.position !== ui.discardPile)) continue;
			const moved = (Array.isArray(evt.cards2) ? evt.cards2 : evt.cards) || [];
			const inDiscard = moved.filter((c) => c && get.position(c, true) === "d");
			if (inDiscard.length) return inDiscard;
		}
	}
	return [];
};
lib.qunyouShumouLastDiscards = qunyouShumouLastDiscards;

// ===== 过实 / 才器 的模块级辅助 =====
// 技能回调经 StepCompiler 重编译后拿不到模块作用域（R26），一律挂 lib 调用。

// 「智囊」牌名：读 lib.config.zhinang_tricks（get/index.js:841 的 get.zhinangs）。
// 不写死三张：实测配置是 ["guohe","wuxie","wuzhong","dongzhuxianji"]，写死会漏【洞烛先机】。
lib.qunyouGuoshiNames = function () {
	const list = get.zhinangs?.() || [];
	return list.filter((name) => typeof name === "string" && lib.inpile.includes(name));
};

// 过实的转化素材：手牌/装备区/判定区里的锦囊牌
lib.qunyouGuoshiMaterials = function (player) {
	if (!player || typeof player.getCards !== "function") return [];
	return player.getCards("hej", (card) => get.type2(card, player) == "trick");
};

// 才器：按「手牌数的数论性质（取反表述）」给出「视为拥有」的四个技能（纯函数：filter/content/intro 共用同一口径）。
// 四档**各自独立判定、累加**（用户定稿）：满足几条就给几个技能。
//   手牌数为非偶数（奇数）→ 奇才 reqicai
//   手牌数为非合数        → 狂才 rekuangcai   （0、1、质数都算非合数）
//   手牌数为非众数        → 傲才 aocai        （「众数」定义：场上至少有一名其他角色的手牌数与你的相同；非众数 = 没有）
//   手牌数为非质数        → 恃才 nzry_shicai  （0、1、合数都算非质数）
// 例：手牌 3 张 ⇒ 奇数(非偶数)+质数(非合数) ⇒ 奇才+狂才（3 是质数，故非质数不成立 → 无恃才）；
//     手牌 4 张 ⇒ 合数 ⇒ 非质数(恃才) 成立、非合数不成立；4 是偶数 ⇒ 非偶数不成立。
lib.qunyouCaiqiGet = function (player) {
	if (!player) return [];
	const num = player.countCards("h");
	const result = [];
	if (num % 2 !== 0) result.push("reqicai"); // 非偶数
	if (!lib.qunyouCaiqiIsComposite(num)) result.push("rekuangcai"); // 非合数
	if (!lib.qunyouCaiqiIsMode(player, num)) result.push("aocai"); // 非众数
	if (!lib.qunyouCaiqiIsPrime(num)) result.push("nzry_shicai"); // 非质数
	return result;
};

// 质数判定：1 和 0 不算质数（数论惯例）。2 是质数。
lib.qunyouCaiqiIsPrime = function (num) {
	if (typeof num != "number" || num < 2) return false;
	if (num == 2) return true;
	if (num % 2 === 0) return false;
	for (let i = 3; i * i <= num; i += 2) {
		if (num % i === 0) return false;
	}
	return true;
};

// 合数判定：大于 1 且不是质数（4、6、8、9…；0 和 1 既非质数也非合数）。
lib.qunyouCaiqiIsComposite = function (num) {
	return typeof num == "number" && num > 1 && !lib.qunyouCaiqiIsPrime(num);
};

// 众数判定（用户定义）：场上至少有一名**其他**角色的手牌数与 player 相同。
lib.qunyouCaiqiIsMode = function (player, num) {
	if (!player) return false;
	return game.hasPlayer((current) => current != player && current.isIn() && current.countCards("h") === num);
};

// 才器：把「视为拥有」同步进技能栏 —— 与账目整对比，补漏的、删多余的。
// ⚠️ addAdditionalSkills / removeAdditionalSkills 返回 changeSkills 事件，必须 await。
// ⚠️ 移除必须用**单数版 removeAdditionalSkill(key, 单个技能名)** 逐个删：
//    复数版 removeAdditionalSkills(key, 数组) 的语义是「把 key 账目下**所有**可移除技能清空」
//    （player.js:11090-11115 getRemovableAdditionalSkills 的 target 为数组时忽略数组内容、返回全部），
//    会把手牌数仍需要的技能一起删掉——表现为「获得奇才狂才后，又失去全部4个技能」。
lib.qunyouCaiqiRefresh = async function (player, skill) {
	if (!player || !skill) return;
	if (!player.hasSkill(skill, null, null, false)) return;
	if (!_status.event) return;
	const key = "qunyou_caiqi_additional";
	const want = lib.qunyouCaiqiGet(player);
	const own = player.additionalSkills?.[key];
	const have = Array.isArray(own) ? own.slice() : own ? [own] : [];
	const add = want.filter((name) => !have.includes(name));
	const remove = have.filter((name) => !want.includes(name));
	if (!add.length && !remove.length) return;
	// 先加后删：新增的技能要保留，只精确删掉「不再需要」的那些
	if (add.length) await player.addAdditionalSkills(key, add, true);
	for (const name of remove) {
		// 逐个精确移除（单数版 second 参数传 string，player.js:11105-11108 才只删这一个）
		if (player.additionalSkills?.[key]?.includes?.(name)) {
			player.removeAdditionalSkill(key, name);
		}
	}
};
