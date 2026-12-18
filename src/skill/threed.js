import { lib, game, get, ui, _status } from "noname";

// 3D吧赛（threed_*）全部技能单文件。
// 全部 threed_* 技能对象与专属辅助都在本文件。

// ===== 董和（3D9J03）· 示俭 / 整风 的共享工具 =====
// 示俭的三态类别会被整风改写，所以类别表必须只有一份真源（同源原则 AGENTS.md §6）：
//   storage.threed_shijian_types = [type1, type2, type3]（整风上置的牌按选择顺序写回）
//   storage.threed_shijian       = 态号（发动后手动 +1 并取模轮转）
// filter 与 dynamicTranslate 都读这两个函数，描述与实现不会漂移。
const THREED_SHIJIAN_DEFAULT_TYPES = ["basic", "equip", "trick"];

const threedShijianTypes = (player) => {
	const list = player?.storage?.threed_shijian_types;
	if (Array.isArray(list) && list.length === 3 && list.every((t) => typeof t == "string" && t)) {
		return list.slice(0);
	}
	return THREED_SHIJIAN_DEFAULT_TYPES.slice(0);
};

// 态号：发动示俭后手动 +1 并对 3 取模，避免启用引擎的旋转转换图。
const threedShijianState = (player) => {
	const num = player?.storage?.threed_shijian;
	const n = typeof num == "number" ? num : 0;
	return ((n % 3) + 3) % 3;
};

const threedShijianType = (player) => threedShijianTypes(player)[threedShijianState(player)];

// 「不因使用而置入弃牌堆」的统一取牌口径（原生 zhenbian newjiang.js:3610 / tianren xianding.js:14390 /
// olsbwujing onlyOL.js:6953 同款）：
//   · lose：只认 position === 弃牌堆。使用/打出的牌进处理区（ui.ordering），前置失去进 ui.special，
//     都被这一条排除；批量弃置（discardMultiple）的子 lose 也是 position=弃牌堆，会被算进来。
//   · cardsDiscard：结算区 flush 进弃牌堆；getParent() 是 orderingDiscard 时 relatedEvent 是
//     useCard/respond，其中只有 useCard 算「因使用」（打出≠使用，与原生口径一致）。
const threedShijianDiscarded = (event) => {
	const out = [];
	if (!event) return out;
	let cards = null;
	if (event.name === "lose") {
		if (event.position !== ui.discardPile) return out;
		// 用 event.cards 而非 cards2：cards2 只汇总手牌+装备（content.js:11031），会漏掉判定区的牌
		cards = event.cards;
	} else if (event.name === "cardsDiscard") {
		const src = event.getParent()?.relatedEvent || event.getParent();
		if (src?.name === "useCard") return out;
		cards = event.cards;
	}
	if (!Array.isArray(cards)) return out;
	for (const card of cards) {
		if (!card || out.includes(card)) continue;
		if (get.position(card, true) !== "d") continue;
		out.push(card);
	}
	return out;
};

// 整风：你与其手牌中能凑出「三张不同类别」的牌池（供 filter 与 content 共用）
const threedZhengfengPool = (player, target) => {
	const pool = [];
	if (player?.isIn()) pool.addArray(player.getCards("h"));
	if (target?.isIn() && target !== player) pool.addArray(target.getCards("h"));
	return pool;
};

const threedZhengfengCanPlace = (player, target) => {
	const pool = threedZhengfengPool(player, target);
	return new Set(pool.map((card) => get.type2(card))).size >= 3;
};

// ===== 郭嘉（3D9J10）· 拂局 十态 / 复炬 X 的共享工具 =====
// 同源原则（AGENTS §6）：态号只由 threedFujuIndex 一处算，filter / cost / content /
// dynamicTranslate / 复炬 全部读它，描述与实际判定永不漂移。
// 十态标签（与描述逐字对应，dynamicTranslate 高亮当前态、cost 的 prompt 也用它）
const THREED_FUJU_LABELS = [
	"区域中牌",
	"体力",
	"手牌",
	"攻击范围",
	"体力上限",
	"装备区牌",
	"手牌上限",
	"装备栏",
	"判定区牌",
	"非锁定技",
];
const THREED_FUJU_MARKS = ["①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨", "⑩"];

// 态号 0~9：changeZhuanhuanji 对 zhuanhuanji:"number" 是 addMark(+1) 累加不取模
// （player.js:2283-2320），必须 %10 还原（原生 chashui_shimi chashui.js:11354 同款）。
const threedFujuIndex = (player) => {
	const num = player?.storage?.threed_fuju;
	const n = typeof num === "number" ? num : 0;
	return ((n % 10) + 10) % 10;
};

// ⑩「非锁定技」的取数口径：完全照抄原生 fengyin 的 skillBlocker
// （noname/library/skill.js:1656-1658）：排除 persevereSkill、charlotte、锁定技。
// 额外排除「拂局」自身——⑩ 若能禁掉拂局，十态机器就整个失效（自我引用）。
const threedFujuSkills = (player) => {
	if (!player) return [];
	return player.getSkills(null, false, false).filter((skill) => {
		const info = lib.skill[skill];
		if (!info) return false;
		if (skill === "threed_fuju") return false;
		if (info.persevereSkill || info.charlotte) return false;
		if (player.disabledSkills?.[skill]?.length) return false;
		return !get.is.locked(skill, player);
	});
};

// 十态当前数值。顺序必须与 THREED_FUJU_LABELS 一致，快照按下标比较。
const threedFujuValues = (player) => {
	if (!player) return Array(10).fill(0);
	return [
		player.countCards("hej"), // ① 区域中牌 = 手牌+装备区+判定区
		player.hp, // ② 体力
		player.countCards("h"), // ③ 手牌
		player.getAttackRange(false), // ④ 攻击范围（false = 不算临时增减，取面板值）
		player.maxHp, // ⑤ 体力上限
		player.countCards("e"), // ⑥ 装备区牌
		player.getHandcardLimit(), // ⑦ 手牌上限
		player.countDisabledSlot(), // ⑧ 装备栏（被废除的个数）
		player.countCards("j"), // ⑨ 判定区牌
		threedFujuSkills(player).length, // ⑩ 非锁定技
	];
};

// 复炬的 X = 「拂局」状态编号的一半，向上取整。态号 1~10 ⇒ X = ceil(态号/2) = 1~5。
// 用 storage 直读而不查 hasSkill：hasSkill 会展开 group 并受 disabledSkills 过滤
// （game/index.js:9601-9607），拂局一旦被 ⑩ 之类效果禁掉，复炬的 X 就会假性归零。
// 没学过拂局时 storage.threed_fuju 是 undefined ⇒ 态号 0 ⇒ X = 0 ⇒ 复炬整段不成立。
const threedFujuX = (player) => {
	if (!player) return 0;
	if (typeof player.storage?.threed_fuju != "number") return 0;
	return Math.ceil((threedFujuIndex(player) + 1) / 2);
};

// 该角色在「下一态 next」下有没有可减的内容：没有就不该成为合法目标。
const threedFujuCanReduce = (target, next) => {
	if (!target?.isIn()) return false;
	switch (next) {
		case 0:
			return target.countCards("hej") > 0;
		case 1:
			return target.hp > 0;
		case 2:
			return target.countCards("h") > 0;
		case 3:
			return target.getAttackRange(false) > 0;
		case 4:
			return target.maxHp > 1;
		case 5:
			return target.countCards("e") > 0;
		case 6:
			return target.getHandcardLimit() > 0;
		case 7:
			return target.countEnabledSlot() > 0;
		case 8:
			return target.countCards("j") > 0;
		case 9:
			return threedFujuSkills(target).length > 0;
	}
	return false;
};

// 执行「下一态 next 减1」。所有异步事件都 await（R19）。
const threedFujuReduce = async (target, next, source) => {
	if (!target?.isIn()) return;
	switch (next) {
		// ① 区域中牌：弃置其区域里的一张牌（手牌/装备/判定皆可，get.position 决定弃置路径）
		case 0: {
			if (target.countCards("hej") > 0) {
				await target.chooseToDiscard({ position: "hej", selectCard: [1, 1], forced: true, prompt: "拂局：弃置一张区域中的牌" }).forResult();
			}
			break;
		}
		// ② 体力：直接失去 1 点体力（loseHp 不走伤害，不触发伤害类技能）
		case 1: {
			await target.loseHp(1);
			break;
		}
		// ③ 手牌：弃置一张手牌
		case 2: {
			if (target.countCards("h") > 0) {
				await target.chooseToDiscard({ position: "h", selectCard: [1, 1], forced: true, prompt: "拂局：弃置一张手牌" }).forResult();
			}
			break;
		}
		// ④ 攻击范围：派生值，靠 mod 累减（载体技 threed_fuju_range）
		case 3: {
			target.addSkill("threed_fuju_range");
			target.addMark("threed_fuju_range", 1, false);
			break;
		}
		// ⑤ 体力上限：扣 1 点上限（至少保留 1，否则角色会直接死亡）
		case 4: {
			if (target.maxHp > 1) await target.loseMaxHp(1);
			break;
		}
		// ⑥ 装备区牌：弃置其装备区一张牌
		case 5: {
			if (target.countCards("e") > 0) {
				await target.chooseToDiscard({ position: "e", selectCard: [1, 1], forced: true, prompt: "拂局：弃置一张装备区里的牌" }).forResult();
			}
			break;
		}
		// ⑦ 手牌上限：派生值，靠 mod 累减（载体技 threed_fuju_handcard）
		case 6: {
			target.addSkill("threed_fuju_handcard");
			target.addMark("threed_fuju_handcard", 1, false);
			break;
		}
		// ⑧ 装备栏：废除一个（原生 dcxiankuang xianding.js:13742 同款）
		case 7: {
			if (target.countEnabledSlot() > 0) {
				await target.chooseToDisable({
					selectButton: [1, 1],
					ai(button) {
						const me = get.player();
						const eq = me.getCards("e", (c) => get.subtype(c) === button.link)[0];
						return eq ? 5 - get.equipValue(eq, me) : 10;
					},
				});
			}
			break;
		}
		// ⑨ 判定区牌：弃置其判定区一张牌
		case 8: {
			if (target.countCards("j") > 0) {
				await target.chooseToDiscard({ position: "j", selectCard: [1, 1], forced: true, prompt: "拂局：弃置一张判定区里的牌" }).forResult();
			}
			break;
		}
		// ⑩ 非锁定技：令其一个非锁定技失效（原生 fengyin library/skill.js:1646-1671 的 skillBlocker 口径）
		case 9: {
			const list = threedFujuSkills(target);
			if (!list.length) break;
			// 优先让敌人威胁最高的一技失效
			const skill = list.toSorted((a, b) => (lib.skill[b]?.threaten || 1) - (lib.skill[a]?.threaten || 1))[0];
			// disableSkill(禁用方键, 被禁技能id)：disabledSkills[被禁技能] = [禁用方键]（player.js:11265-11266）
			target.disableSkill("threed_fuju", skill);
			game.log(target, "的技能", `#y${get.translation(skill)}`, "失效了");
			break;
		}
	}
};

// 挂到 lib 上：content/cost 经 StepCompiler 重编译后模块作用域丢失，回调里只能写 lib.xxx。
lib.threedFujuLabels = THREED_FUJU_LABELS;
lib.threedFujuMarks = THREED_FUJU_MARKS;
lib.threedFujuIndex = threedFujuIndex;
lib.threedFujuValues = threedFujuValues;
lib.threedFujuX = threedFujuX;
lib.threedFujuCanReduce = threedFujuCanReduce;
lib.threedFujuReduce = threedFujuReduce;

// 挂到 lib 上：content/cost 经 StepCompiler 重编译后模块作用域丢失，回调里只能写 lib.xxx。
lib.threedShijianTypes = threedShijianTypes;
lib.threedShijianState = threedShijianState;
lib.threedShijianType = threedShijianType;
lib.threedShijianDiscarded = threedShijianDiscarded;
lib.threedZhengfengPool = threedZhengfengPool;
lib.threedZhengfengCanPlace = threedZhengfengCanPlace;

// 群赛角色的技能

// ============ 模块级辅助（先声明，技能对象会引用 lib.xxx 或同作用域函数）============
// ---- threed_11j_hanfu.js 前置辅助 ----
// 3D吧赛 11J 单武将文件：3D11J008 韩馥（一人一文件，避免多人同时写 threed.js 互相覆盖）。
// 约定：本文件只放这名武将的技能对象；模块级辅助一律挂到 lib 上供 StepCompiler 重编译后的回调使用。
// ---- threed_11j_liuchong.js 前置辅助 ----
// 3D11J007 刘宠（群 4/4，称号：羽丰翼折，设计：扬林0602）
// 本文件只放这一个武将的两个技能。`threed.js` 曾被多人并发整体重写，按「一人一文件」约定独立成文件；
// `skill/index.js` 的 threed 汇总会把它并进同一命名空间（技能 id 仍是自己那一套前缀）。
// 约定：技能回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级变量。
// ---- threed_11j_luji.js 前置辅助 ----
// 3D11J004 陆机 · 辩亡 / 匡难（一人一文件：本文件只放陆机的技能与 lib 辅助）
//
// ── 辩亡「延迟结算」用的原生范式（核心）──
//   ① player.damage / recover / loseHp 只是「建事件 + setContent」的壳
//      （player.js:8620-8727 / 8734-8793 / 8825-8839），真正结算在
//      content.js:11169-11359 / 11360-11387 / 11388-11409 ⇒ cancel() 掉原事件 = 这次变动没发生。
//   ② cancel() = untrigger + finish + 派发 `<名>Cancelled`（gameEvent.js:625-637），是原生
//      「防止伤害 / 防止回复」的标准范式（dawu3 extra.js:2430 / dcmaimeng_deEffect collab.js:4237 /
//      offline.js:8864）；本技能不想打扰别的技能，故传 cancel(true, null, "notrigger")。
//   ③ 重放 = 按字段重建同一事件：damage 的 num/source/card/cards/nature 都是 player.damage()
//      里逐字段挂上去的（player.js:8627-8704），用对象字面量喂回去即可完整复刻。
//   ④ 「本回合结束时」= phaseAfter（content.js:4304-4315，清 _status.currentPhase 之前），宿主回合用
//      getParent("phase") 认；原生 refresh.js:1020 / offline.js:24977 / sp.js:8978 都是「在某个 After
//      里回放被拦下的事件」的同型写法。
//   ⑤ 待结算队列挂在宿主回合的 phase 事件上（不挂角色）⇒ 同一角色跨回合被推迟天然隔离；重放回来的
//      事件若再次进入辩亡，其体力已变化，lib.threedLujiCanSettle 会挡住，不会无限推迟同一个因子。

// ============================================================================
// 陆机的模块级辅助：一律挂 lib（技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见，R26）
// ============================================================================
// 「每回合限一次」以回合序号记账（延时结算时「当前回合」已变，不能用 useSkill 历史）；
// filter 与 dynamicTranslate 读同一对字段，描述与实现同源（AGENTS §6）。
lib.threedLujiRoundKey = () => (typeof game.phaseNumber == "number" ? `p${game.phaseNumber}` : `r${game.roundNumber}`);
lib.threedLujiUsedInRound = (player) => {
	const used = player?.storage?.threed_bianwang_used;
	return !!used && used === lib.threedLujiRoundKey();
};
lib.threedLujiMarkUsed = (player) => {
	if (player) player.storage.threed_bianwang_used = lib.threedLujiRoundKey();
};
lib.threedLujiIsDamage = (evt) => evt?.name === "damage";
// 「受到伤害或失去体力」两条链；剩下的只有 recover 一条
lib.threedLujiIsHpLoss = (evt) => lib.threedLujiIsDamage(evt) || evt?.name === "loseHp";
// ①扣减类：此刻真能扣掉体力（hp > 0）
lib.threedLujiCanLose = (target) => !!target && target.isIn() && target.hp > 0;
// ②回复类：此刻真能回复（满血时 recover 自己就截断成 0，content.js:11362-11365）
lib.threedLujiCanRecover = (target) => !!target && target.isIn() && target.hp < target.maxHp;
lib.threedLujiCanSettle = (evt, target) =>
	lib.threedLujiIsHpLoss(evt) ? lib.threedLujiCanLose(target) : lib.threedLujiCanRecover(target);
// 宿主回合：用 phase 事件本身当句柄（getParent 未命中返回 {}，必须核 .name，R6）
lib.threedLujiPhase = (evt) => {
	const phase = evt?.getParent?.("phase");
	return phase && phase.name === "phase" && phase.player ? phase : null;
};
// 待结算队列挂在 phase 事件上（不挂角色）
lib.threedLujiQueue = (phase) => {
	if (!phase.threed_luji_bw) phase.threed_luji_bw = [];
	return phase.threed_luji_bw;
};
// 只搬「重建这次结算」需要的数据字段：事件对象上还有方法与内部状态，不能整体复用
lib.threedLujiSnapshot = (evt) => {
	const data = {};
	Object.keys(evt).forEach((key) => {
		if (key.startsWith("_")) return;
		const value = evt[key];
		if (typeof value == "function" || value == null) return;
		data[key] = Array.isArray(value) ? value.slice(0) : value;
	});
	return data;
};
// 重放：按字段重建同一种体力变动事件
// boost = 陆机「匡难·激昂」带来的辩亡增伤（0/1），加到本次结算的伤害值/回复值上
lib.threedLujiReplay = async (player, evt, boost = 0) => {
	const data = lib.threedLujiSnapshot(evt);
	if (lib.threedLujiIsDamage(evt)) {
		await player
			.damage({
				num: (typeof data.num == "number" ? data.num : 1) + boost,
				source: data.source,
				card: data.card,
				cards: data.cards,
				nature: data.nature,
				nohujia: data.nohujia,
			})
			.set("threed_luji_replay", true);
	} else if (evt.name == "loseHp") {
		// 「失去体力」是伤害值/回复值之外的第三种，不受辩亡增伤影响
		await player.loseHp(typeof data.num == "number" ? data.num : 1).set("threed_luji_replay", true);
	} else if (evt.name == "recover") {
		await player
			.recover({
				num: (typeof data.num == "number" ? data.num : 1) + boost,
				source: data.source,
				card: data.card,
				cards: data.cards,
			})
			.set("threed_luji_replay", true);
	}
};
// 结算一条记录：原对象还能结算就结算原对象；否则可改由陆机指定的另一名角色；都不行则作废
// boost 读取陆机「匡难·激昂」的辩亡增伤（仅当陆机身上挂着 boost 且是本回合）
lib.threedLujiSettle = async (luji, entry) => {
	const { evt, player: target } = entry;
	if (!evt || !target) return;
	const isRecover = !lib.threedLujiIsHpLoss(evt);
	// 陆机「匡难·激昂」：本回合辩亡结算的伤害值/回复值 +1（挂 boost 且回合键一致）
	let boost = 0;
	if (luji?.hasSkill?.("threed_kuangnan_boost") && luji.storage?.threed_kuangnan_boost_key === lib.threedLujiRoundKey()) {
		boost = 1;
	}
	if (target.isIn() && lib.threedLujiCanSettle(evt, target)) {
		game.log(target, "结算了", "#y辩亡", "推迟的因子", boost ? `（匡难+${boost}）` : "");
		await lib.threedLujiReplay(target, evt, boost);
		return;
	}
	if (luji?.isIn() && luji.hasSkill("threed_bianwang")) {
		const canPick = (current) => current !== target && lib.threedLujiCanSettle(evt, current);
		if (game.hasPlayer(canPick)) {
			const result = await luji
				.chooseTarget(
					`辩亡：${get.translation(target)}已没有能${isRecover ? "回复" : "扣减"}的体力，是否令另一名角色结算之？`,
					(card, player, current) => canPick(current),
					false
				)
				.set("ai", (current) => {
					const me = get.player();
					// 扣减类优先高伤害收益敌人；回复类优先需要回血的队友
					return isRecover ? get.recoverEffect(current, me, me) : get.damageEffect(current, evt.source, me, evt.nature);
				})
				.forResult();
			const next = result?.bool ? result.targets?.[0] : null;
			if (next?.isIn()) {
				luji.logSkill("threed_bianwang", next);
				game.log(next, "代替", target, "结算了", "#y辩亡", "推迟的因子", boost ? `（匡难+${boost}）` : "");
				await lib.threedLujiReplay(next, evt, boost);
				return;
			}
		}
	}
	game.log(target, "已无法结算", "#y辩亡", "推迟的因子");
};
lib.threedLujiFlush = async (luji, phase) => {
	const queue = phase?.threed_luji_bw;
	if (!Array.isArray(queue) || !queue.length) return;
	phase.threed_luji_bw = [];
	for (const entry of queue) {
		await lib.threedLujiSettle(luji, entry);
	}
};
// 匡难候选：「其」攻击范围内的一名已受伤角色（inRange 对自身为真，故含其自己）
lib.threedLujiKuangnanTargets = (owner) => {
	if (!owner?.isIn()) return [];
	return game.filterPlayer((current) => current.isIn() && current.isDamaged() && owner.inRange(current)).sortBySeat(owner);
};

// ---- 精彀 ----
// 攻击范围的极值类型："max" / "min" / "both"（全场相等，既最大又最小）/ ""（非极值）。
// 引擎没有 isMaxAttackRange/isMinAttackRange，照原生 isMaxHp/isMinHp（player.js:12723-12751）的 every 口径自写：
//   · isMaxHp(false) 用 `value.getHp <= this.getHp`（非 only 时并列也算最大）；
//   · isMinHp(false) 用 `value.getHp >= this.getHp`（非 only 时并列也算最小）。
// 用 getAttackRange(false)：不带 raw，避免把 -1 坐骑算进攻击范围（呈现标准 §八 要点 5）。
lib.threed_jinggouExtremeKind = (player) => {
	if (!player?.isIn || !player.isIn()) return "";
	const my = player.getAttackRange(false);
	const others = game.filterPlayer((current) => current.isIn() && current !== player);
	const isMax = others.every((current) => current.getAttackRange(false) <= my);
	const isMin = others.every((current) => current.getAttackRange(false) >= my);
	if (isMax && isMin) return "both"; // 全场攻击范围相等：并列极值
	if (isMax) return "max";
	if (isMin) return "min";
	return "";
};
// 是否处于极值（max/min/both 任一）
lib.threed_jinggouIsExtreme = (player) => !!lib.threed_jinggouExtremeKind(player);
// 精彀第二段：因本技能未造成伤害后 → 令一名角色本轮攻击范围 +1 或 -1
lib.threed_jinggouNoDamage = async (player) => {
	const result = await player
		.chooseTarget("精彀：令一名角色本轮攻击范围+1或-1", true, (card, me, target) => target.isIn())
		.set("ai", (target) => {
			const me = get.player();
			if (target === me && me.hasSkill("threed_jinggou")) {
				const beforeKind = lib.threed_jinggouExtremeKind(me);
				const myRange = me.getAttackRange(false);
				const others = game.filterPlayer((cur) => cur.isIn() && cur !== me);
				const checkDir = (delta) => {
					const nextRange = Math.max(0, myRange + delta);
					if (nextRange === myRange) return false;
					const isMax = others.every((c) => c.getAttackRange(false) <= nextRange);
					const isMin = others.every((c) => c.getAttackRange(false) >= nextRange);
					const nextKind = isMax && isMin ? "both" : isMax ? "max" : isMin ? "min" : "";
					return !!nextKind && nextKind !== beforeKind;
				};
				if ((checkDir(1) || checkDir(-1)) && game.hasPlayer((cur) => get.damageEffect(cur, me, me) > 0)) {
					return 6;
				}
			}
			// 队友加攻距、敌人减攻距；对多数情况给队友 +1
			return get.attitude(me, target) > 0 ? 3 : -3;
		})
		.forResult();
	const target = result?.targets?.[0];
	if (!target?.isIn()) return;
	const dir = await player
		.chooseControl(["+1", "-1"])
		.set("dialogcontrol", true)
		.set("prompt", `精彀：令${get.translation(target)}本轮攻击范围`)
		.set("ai", () => {
			const me = get.player();
			if (target === me && me.hasSkill("threed_jinggou")) {
				const beforeKind = lib.threed_jinggouExtremeKind(me);
				const myRange = me.getAttackRange(false);
				const others = game.filterPlayer((cur) => cur.isIn() && cur !== me);
				const checkDir = (delta) => {
					const nextRange = Math.max(0, myRange + delta);
					if (nextRange === myRange) return false;
					const isMax = others.every((c) => c.getAttackRange(false) <= nextRange);
					const isMin = others.every((c) => c.getAttackRange(false) >= nextRange);
					const nextKind = isMax && isMin ? "both" : isMax ? "max" : isMin ? "min" : "";
					return !!nextKind && nextKind !== beforeKind;
				};
				if (checkDir(1)) return 0;
				if (checkDir(-1)) return 1;
			}
			return get.attitude(me, target) > 0 ? 0 : 1;
		})
		.forResult();
	const num = dir?.control == "-1" || dir?.index == 1 ? -1 : 1;
	// 改攻距前的真实值（供改后判断「自己的攻距是否因本段变化而跨入极值」用）
	const beforeNum = target.getAttackRange(false);
	const beforeKindTarget = lib.threed_jinggouExtremeKind(target);
	if (typeof target.storage.threed_jinggou_range != "number") target.storage.threed_jinggou_range = 0;
	target.storage.threed_jinggou_range += num;
	target.addTempSkill("threed_jinggou_range", "roundEnd");
	if (target.storage.threed_jinggou_range == 0) target.unmarkSkill("threed_jinggou_range");
	else target.markSkill("threed_jinggou_range");
	game.log(player, "令", target, "本轮攻击范围", num >= 0 ? "#y+" + num : "#g" + num);
	// ⚠️ 技能导致的攻击范围变化不会派发任何全局事件（getAttackRange(false) 是纯函数计算，
	//    改 storage/挂 mod.attackRange 都不触发 equipAfter/loseAfter 等）。所以前半段「你的攻击范围
	//    变为全场最大/最小」无法靠监听捕获技能改攻距。这里在**改完攻距后主动补判一次**（用户读法：
	//    只看你自己的攻距变化；别人的变化不触发前半段）：
	//      · 先把基准 last_num/last_kind 同步到**改后**状态，避免后续事件/本段 track 重复触发；
	//      · 若改后你自己「攻距数值真的变了 && 处于极值 && 极值类型与改前不同」⇒ 触发前半段造成伤害。
	//    这次伤害会打 threed_jinggou_damage 标记，第二段 filter 排除它 ⇒ 链自然终止，不会死循环。
	if (target === player) {
		const afterNum = target.getAttackRange(false);
		const afterKind = lib.threed_jinggouExtremeKind(target);
		player.storage.threed_jinggou_last_num = afterNum;
		player.storage.threed_jinggou_last_kind = afterKind;
		// 同一次攻距跃迁只结算一次：仅当数值变了且跨入（新的）极值态才补触发前半段
		if (afterNum !== beforeNum && afterKind && afterKind !== beforeKindTarget) {
			await lib.threed_jinggouTryDamage(player);
		}
	}
};
// 精彀第一段「须对一名角色造成1点伤害」的公共结算体（主技 content 与后半段主动补判共用）。
lib.threed_jinggouTryDamage = async (player) => {
	if (!player?.isIn || !player.isIn()) return;
	// 「须对一名角色造成1点伤害」：目标由你选（含自己），无取消路径
	const result = await player
		.chooseTarget("精彀：对一名角色造成1点伤害", true, (card, player2, target) => target.isIn())
		.set("ai", (target) => {
			const me = get.player();
			return get.damageEffect(target, me, me);
		})
		.forResult();
	const target = result?.targets?.[0];
	if (!target?.isIn()) return;
	player.logSkill("threed_jinggou", target);
	// 标记「这是精彀造成的伤害」，供第二段「不因此技能造成伤害」的伤害来源监听排除
	await target.damage(player, 1).set("threed_jinggou_damage", true);
};
// 辩亡动态描述（转换技两态高亮；同源：读 storage.threed_bianwang 与 threed_bianwang_used）
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_bianwang = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const used = lib.threedLujiUsedInRound(player);
	let one = "①受到伤害或失去体力结算开始";
	let two = "②回复体力前";
	if (player?.storage?.threed_bianwang) two = blue(two);
	else one = blue(one);
	return (
		`转换技，每回合限一次${used ? "（本回合已发动）" : ""}，一名角色` +
		one +
		"/" +
		two +
		"，你可以令之于本回合结束时结算，若此时其没有能扣减/回复的体力，你能令另一名角色结算之。"
	);
};
// ---- threed_11j_qiaozhou.js 前置辅助 ----
// 3D11J003 谯周（蜀 · 3勾玉 · 董扬之规 · 设计：龙哥头屑）
// 一人一文件：这里只放谯周的仇国 / 谏降与它们的辅助，不碰 threed.js（那个文件被多人并行整体 write 打散过）。
// 约定：模块级辅助一律挂 lib —— 技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见（R26）。

// 资料：
//   仇国：锁定技，一名角色使用【杀】时，若你的手牌为全场最少，你摸一张牌，然后若该角色为你且体力为全场最少，
//         你令此【杀】无效并回复1点体力。
//   谏降：回合结束时，若你于本回合回复过体力或使用过装备牌，你可以令一名其他角色选择一项：
//         视为拥有“仇国”直到你回合开始；视为拥有“黩武”直到其回合结束。
//
// ---- 仇国·七问 ----
//   谁   = 技能拥有者（谯周本人，或谏降授出的角色）：摸牌 / 取消【杀】 / 回复都由持有者执行；
//   何时 = 「一名角色使用【杀】时」→ useCard 时机（content.js:9322 step4 派发；此时该牌已过 useCard1/useCard2，
//          尚未指定目标，且 canceled 已定型）。不用 useCardToBefore —— 那张事件的 trigger 是 useCardToPlayer，
//          改它只对“单个目标失效”有效，抵消不了整张【杀】；
//   条件 = ①持有者手牌为全场最少（isMinHandcard()，player.js:12814，不要求唯一）
//          ②后半段：该【杀】的使用者就是持有者，且持有者体力为全场最少（isMinHp()，player.js:12743）；
//   代价 = 无（锁定技，描述里没有“可以”）；
//   效果 = player.draw(1)；后半段把 useCard 整个事件作废（清空 targets + all_excluded），然后 player.recover()；
//   持续 = 立即；
//   边界 = useCard 被 all_excluded 后事件直接 finish、不会重新派发，所以不会“摸牌→再触发”死循环；
//          「其」按最自然读法 = 使用这张【杀】的角色（即“若该角色为你”）；他人用【杀】时后半段不生效；
//          已被其它技能抵消（cancelled）的【杀】不再触发。
//
// 取证（3+ 同模式原生）：
//   · zj_wuzhe_effect（character/offline.js:21174-21176）：在 useCard 时机 `trigger.targets.length = 0;
//     trigger.all_excluded = true;` —— 后续 step6~15 全部因 all_excluded 提前 return，step12 的
//     excluded 判定（content.js:9530）根本走不到，这才是“令此牌无效”的正确落点；
//   · jsrgdangren（character/jsrg.js:764-768）同款组合；
//   · jsrglonglin（character/jsrg.js:13801）用 useCardToPlayered + excluded.addArray，属“单目标失效”语境，不是同一契约；
//   · 「手牌为全场最少」= isMinHandcard()（diy.js:1659-1662 的译名即“全场最少（或之一）”）。
//
// ---- 谏降·七问 ----
//   谁   = 谯周发动并选目标；被选中的其他角色做二选一；
//   何时 = 「回合结束时」→ phaseAfter（phase 事件在全部阶段跑完后派发一次；phaseJieshuBegin 是“结束阶段开始时”，
//          若本回合阶段被跳过，它反而早于实际结束点，语义不对。本包 threed_wenbing 同取 phaseAfter）；
//   条件 = 谯周本回合「回复过体力」或「使用过装备牌」；
//   代价 = 无（“可以” → cost 里留取消路径）；
//   效果 = 目标二选一：①视为拥有“仇国”直到谯周回合开始；②视为拥有“黩武”直到其回合结束；
//   持续 = 「视为拥有」= 把真技能 addSkill 挂到目标身上（同 threed_shixing 的口径，不是隐形簿记），
//          再用 addTempSkill 的 expire 系统登记回收点：
//          ①expire = { global: "phaseAfter" }：之后第一个回合结束 = 谯周的下个回合结束；
//          ②expire = { global: "phaseAnyAfter" }：之后第一个“任何”回合结束 = 其自己的回合结束；
//   边界 = 目标死亡时 tempSkills 会随死亡整体清空，不会残留；目标本来就拥有仇国时照样可挂（账目按来源分开记，
//          removeAdditionalSkill 经 hasAnotherSKill 检查不会误删，player.js:11084-11116）；
//          黩武是原生技能 id（src/character/sp/skill.js:45310），直接原样授出，不复制实现。
//
// 本回合记录口径：
//   回复：game.getGlobalHistory("changeHp", evt => evt.getParent().name == "recover" && evt.changedHp > 0)
//         （原生 mingluan，character/huicui.js:2078 的判断方式）。player.actionHistory 本身没有 recover 字段
//         （player.js:117-129，只有 useCard/respond/skipped/lose/gain/sourceDamage/damage/custom/useSkill），
//         所以不能用 player.getHistory("recover")；
//   装备：player.hasHistory("useCard", evt => get.type(evt.card, player) == "equip")
//         （iterHistory 只读“当前回合”的 actionHistory，player.js:11847-11865）。
//
// 取证（3+ 同模式原生）：
//   · olzhouxi（character/onlyOL.js:8849-8866）`await player.addTempSkills(skill, { player: "phaseBegin" })`；
//   · xwshoufa（character/collab.js:8728-8810）把别人“视为拥有”的技能挂进 target.addAdditionalSkills(键, skill, true)，
//     并在自己的 phaseBegin 用 removeAdditionalSkills 整笔回收；
//   · dcbaibian（character/collab.js:4057-4072）`addTempSkills(skill, { player: "phaseAfter" })`；
//   · stdwuyou（character/sixiang.js:5951-5996）：addAdditionalSkills 挂账 + 载体到期整笔回收；
//   · 黩武 = duwu（原生出牌阶段技能，自带 ai.order / ai.result，无需另补 AI）。

// 「视为拥有」的挂账来源键：键只对拥有者自己有意义，onremove / 到期时整笔回收。
// 刻意与技能 id 分开，避免和 lib.skill 的 threed_ 命名空间混在一起。
lib.threedJiangxiangKey = function (player) {
	return "threed_jiangxiang_" + (player ? player.playerid : "0");
};

// 授出：先挂真技能，再按账记一笔，最后借 addTempSkill 的 expire 系统登记到期回收点。
// 不 await addAdditionalSkill —— 它是同步函数（player.js:11040）。
lib.threedJiangxiangGrant = function (target, skill, expire) {
	if (!target || !target.isIn() || !lib.skill[skill]) return;
	const key = lib.threedJiangxiangKey(target);
	target.addSkill(skill);
	target.addAdditionalSkill(key, skill, true);
	// expire 必须与技能自己的 trigger 不同名（坑-清单 row 15）：仇国监听 useCard、黩武是出牌阶段技能，均不冲突。
	target.addTempSkill(key, expire);
};

// 「谯周本回合回复过体力或使用过装备牌」
lib.threedJiangxiangTriggered = function (player) {
	if (!player) return false;
	const recovered = game.getGlobalHistory("changeHp", (evt) => {
		if (!evt || evt.player != player) return false;
		const parent = evt.getParent && evt.getParent();
		return !!parent && parent.name == "recover" && evt.changedHp > 0;
	}).length;
	if (recovered) return true;
	return player.hasHistory("useCard", (evt) => !!(evt && evt.card) && get.type(evt.card, player) == "equip");
};
// ---- threed_11j_wangling.js 前置辅助 ----
// ============================================================================
// 3D11J001 王凌（魏 4 血）· 孤辰拱北
//
// 原文：
//   【障川】若场上一种颜色的牌多于其它颜色，你可以将一张该颜色的牌当【无懈可击】或【闪】使用或打出；
//          你可以代替手牌少于你的角色使用或打出【闪】。
//   【星变】限定技，回合结束后，你可以展示手牌并将“障川”不能转化的牌置于武将牌上（需不少于其它牌），
//          失去“障川”并获得“回澜”，然后没有手牌的你获得一个额外回合。
//   （回澜——你可以将“星变”牌当【无中生有】或【杀】使用或打出；
//          你可以对手牌不多于“星变”牌的其他角色使用【无中生有】或不计入次数限制的【杀】。）
//
// 约定：本文件只放王凌三个技能；共用判定一律挂 lib（StepCompiler 重编译后模块级局部名不可见，R26）。
// ---- threed_11j_xiahouxuan.js 前置辅助 ----
// 3D11J002 夏侯玄（魏 · 3勾玉 · 日月参商 · 设计：好孩子系我）
// 一人一文件：这里只放夏侯玄的朗怀 / 玄论与它们的辅助，不碰 threed.js。
// 约定：模块级辅助一律挂 lib —— 技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见（R26）。
// ---- threed_11j_zhangzhongjing.js 前置辅助 ----
// === 3D11J006 张仲景 · 祛寒 / 敞堂 ===
// 一人一文件（11J 起 threed.js 由多人并行写，已改为按武将分文件；skill/index.js 自动汇总 threed*.js）。
//
// 资料原文：
//   【祛寒】出牌阶段，你可以展示一名其他角色一至X张手牌，你需弃置一张为其中一张牌花色的牌令其回复1点体力；
//          否则本阶段“祛寒”失效（X为其已损失的体力值）。
//   【敞堂】结束阶段，你可以选择除你以外手牌最少的一名其他角色，然后你展示手牌，从该角色开始，
//          每名其他角色能交给你一张与你手牌花色均不同的牌，摸两张牌。
//
// 原生取证（同模式的 3 个以上）：
//   · 展示他人手牌再选牌：guimou（character/mobile.js:16136-16153，choosePlayerCard(target,"h","visible")）；
//     spshiji（character/shiji.js:4000-4014，viewHandcards）。"visible" 参数见 player.js:6882。
//   · 「本阶段失效」：olyouque（character/sp.js:9150，tempBanSkill(…,["phaseChange","phaseUseAfter"])）、
//     dcxunjie（character/huicui.js:6921，filter 里 isTempBanned 守卫）、
//     potdaozhuan（character/bingshi.js:6835，isTempBanned + 次数一起判）。
//     tempBanSkill 实现见 player.js:11633-11660；失效还会被 lib.filter.filterEnable（library/index.js:10567-10579）
//     挡在技能按钮之外，所以「本阶段失效」必须用它，而不是自己存一个 storage 标记。
//   · 「展示手牌后由他人交牌」：shuaiyan（character/mobile.js:27750-27765，showHandcards + chooseCard("he",true) + give）。
//   · 「从某角色开始依次询问」：potnigu（character/bingshi.js:2560-2575，filterPlayer 后 sortBySeat）；
//     交牌用 chooseToGive（player.js:5789 / content.js:5262-5278，自带 gain 与 giver 归因）。
//
// ---- 祛寒 七问 ----
//   谁 = 发动者是你；被展示者是一名其他角色（已损失体力 ≥1 且有手牌）。
//   何时 = 出牌阶段（enable:"phaseUse"）。
//   条件 = 本阶段「祛寒」未失效 + 至少一名合法目标。
//   代价 = 展示其 1~X 张手牌后，你必须（forced）弃置一张与展示牌之一同花色的牌；办不到就是失败分支。
//   效果 = 其回复 1 点体力；失败分支不回复，且「本阶段祛寒失效」。
//   持续 = 失效走 tempBanSkill（storage.temp_ban_threed_quhan），到期取 ["phaseAfter","phaseBeforeStart"]。
//   次数 = 描述未限次，故不写 usable。**失效判据只认 temp_ban，不能认 get.skillCount**：chooseToUse 发动技能时
//          引擎会自动累加 stat.skill（content.js:10135），拿它当判据会让第二次发动无条件失败。
//   边界 = X=已损失体力（maxHp-hp），Y=min(X, 其手牌数)，Y=0 即非法目标；展示牌可能无花色（转化牌/特殊牌），
//          无花色不参与匹配，全无花色就直接失效；弃牌走 chooseToDiscard（filterCard 过 lib.filter.cardDiscardable 保护链）。
//
// ---- 敞堂 七问 ----
//   谁 = 你发动；A=「除你以外手牌最少的一名其他角色」（并列最少时全给，由你挑）；A 起的每名其他角色按座位顺序
//        各自决定是否交牌；牌给你，摸两张的也是你。
//   何时 = 结束阶段（{player:"phaseJieshuBegin"}；phaseJieshu 是整回合结束，见 R15）。
//   代价 = 无（只是展示自己的手牌）。
//   效果 = ①showCards 一次展示你全部手牌；②从 A 起 sortBySeat(A) 依次 chooseToGive，
//          可交「有花色且花色不在你手牌花色集合内」的一张（不 forced ⇒ 每人都有取消路径）；
//          ③全部问完后统一 give（第三参 true ⇒ 明置）；④你摸两张牌。
//   持续 = 立即（花色快照只用于本次 content）。
//   边界 = 你无手牌时 filter 不成立（「与手牌花色均不同」的口径不存在）；先问后给，避免前一位交牌让后一位的手牌
//          中途变化；give 前复核牌仍在其手牌里。
//
// 呈现：无常驻状态（祛寒失效是引擎临时失效，日志已点明），故不设 mark；技能名/描述在 src/translate/threed.js。
// AI：祛寒用 get.recoverEffect 给目标打分（弃一张换回血）；敞堂在顶层 check 判「有友方愿意交牌」。
// ---- threed_12j_huji.js 前置辅助 ----
// 3D12J004 胡济（蜀 4/4，称号：忠荩之效，设计：梦阑歌）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`
// （子代理约定：不改 `threed.js` / `index.js` / `package.js`）。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。
// ---- threed_12j_kebineng.js 前置辅助 ----
// 3D12J007 轲比能（群 4/4，称号：雄兼漠南，设计：宴衁）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。
// ---- threed_12j_liaoli.js 前置辅助 ----
// 3D12J003 廖立（蜀 3/3，称号：騧足难踏，设计：理亚）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`
// （子代理约定：不改 `threed.js` / `index.js` / `package.js`）。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。
// ---- threed_12j_lougui.js 前置辅助 ----
// 3D12J002 娄圭（魏 · 3/3 · 枕霜梦梅 · 设计：盛夏的方程式X）
// 一人一文件：本文件只放娄圭的三技能（凝备/坔城/尽策）。汇总 import 由主代理统一加到 `threed.js`。
// 约定：技能回调会被 StepCompiler 重编译，模块级辅助一律挂 lib，不读模块级局部名（R26）。
//
// —— 概念落点（全部回原生取证）——
// · “将一张黑色非装备牌置入防具栏”：把一个实体牌装进 equip2 槽。
//   原生范本：newjiang.js juzhi(踞峙) :505-589 / xianding.js dchuashang(华裳) :25600-25690 ——
//   做法是 `get.autoViewAs({name:原有牌名}, [实体牌])` 造一张 viewAs 牌，赋 `subtypes = ["equip2"]`，
//   再 `player.equip(vcard)` 走正规换装链（content.js:918 equip 事件：旧防具自动 lose，触发 equipAfter 全家桶）。
//   get.subtypes 认 `obj.subtypes` 数组覆盖（get/index.js:630），canEquip 也读它（player.js:2098），
//   因此非装备牌也能落进防具栏，且 `player.getCards("e")` 能取回这张实体牌。
// · “授予技能 / 所有角色失去技能”：player.addSkill/removeSkill；批量失去用 game.filterPlayer(...).forEach(removeSkill)。
// · “轮次结束时”：global:"roundEnd"（坑-清单触发类；范本 offline.js:10655、clan.js:5321、tw.js:15423）。
// · “体力值唯一最大”：player.isMaxHp(true)（player.js:12725，only=true 判唯一）。
// · “从别人区域选至多两张牌”：choosePlayerCard({target, position, selectButton:[0,2]})（选择环节写法 §七；
//   范本 sp2.js:13253 对象式，结果 result.links 即选中的实体牌）。
// · “重铸”：player.recast(cards)（player.js:1582）。 “收回”：player.gain(card)。 “使用”：player.useCard({card, targets})。
// ---- threed_12j_sunhe.js 前置辅助 ----
// 3D12J005 孙和（吴 3/3，称号：季子绝途，设计：漢志的勞倫斯）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`
// （子代理约定：不改 `threed.js` / `index.js` / `package.js`）。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。
// ---- threed_12j_zhangkai.js 前置辅助 ----
// 3D12J008 张闿（群 3/4，称号：诡随贪豺，设计：zhengqunheng）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。
// ---- threed_12j_zhouchu.js 前置辅助 ----
// 3D12J006 周处（吴 5/5，称号：云蛟何惧，设计：我是不是大大怪）
// 一人一文件：本文件只放这一个武将的技能。汇总 import 由主代理统一加到 `threed.js`
// （子代理约定：不改 `threed.js` / `index.js` / `package.js`）。
// 约定：回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，不读模块级局部名（R26）。

// ============================================================================
// 砚斥（拼点 + 将拼点牌当【杀】对其使用）
// ============================================================================
// 七问：
//   谁   = 徐母发动（挑选拼点牌、决定是否当【杀】使用）；目标 = 该回合开始、体力值大于徐母的角色。
//   何时 = 「角色的回合开始时」→ 全局时机 phaseBegin（整回合开头，非准备阶段）。
//          依据：zquanji（yijiang.js:14532）global:"phaseBegin" = 其他角色「回合开始时」。
//   条件 = ①该角色 != 徐母；②其体力值 > 徐母（getHp）；③双方可拼点（player.canCompare）；
//          ④徐母有一张「黑色牌或基本牌」可作拼点牌。
//   代价 = 消耗一张黑色牌或基本牌作拼点牌（并入拼点 lose 链弃置）；可选（「可以」）。
//   效果 = 与其拼点；若「之」（**徐母自己的拼点牌** result.player）为黑色基本牌（黑色且基本牌），
//          或徐母赢（result.bool），徐母可以「将你的拼点牌当【杀】对其使用」——此【杀】**不受距离限制**。
//   持续 = 立即。
//   边界 = 无可拼点牌 → 不触发；任一方空手拼点被取消 → result 为 undefined（可选链 F5）；
//          当【杀】使用**直接指向拼点的那个角色**（不再弹目标选择），且不受距离限制（useCard 阶段不校验距离）；
//          仍按常规计入【杀】使用次数（描述只写"不受距离限制"）。
//
// 出处（搜 3+ 同模式原生）：
//   · zquanji（yijiang.js:14532）global:"phaseBegin" + canCompare + chooseToCompare —— 时机与资格。
//   · xinzhuikong（mobile.js:25355）体力值比较 + 拼点后「视为对其使用【杀】」。
//   · olniluan / niluan（sp.js:19928 / 33370）「将一张黑色牌当【杀】对其使用」的印牌与目标限定。
//   · stdzhuikong（sixiang.js:5892）fixedResult[playerid] 固定拼点牌 + 拼点后用 result 里的牌 chooseUseTarget。
const threed_yanchi = {
	audio: 2,
	trigger: { global: "phaseBegin" },
	// 拼点资格 + 体力值条件
	filter(event, player) {
		const target = event.player;
		if (!target || target == player || !target.isIn()) return false;
		if (target.getHp() <= player.getHp()) return false;
		if (!player.canCompare(target)) return false;
		return player.countCards("h", (card) => lib.skill.threed_yanchi.isYanchiCard(card, player)) > 0;
	},
	// 「黑色牌或基本牌」判定（供 filter / cost / AI 共用）
	isYanchiCard(card, player) {
		return get.color(card, player) == "black" || get.type(card) == "basic";
	},
	// 发动入口：挑选一张黑色牌或基本牌作拼点牌；取消 = 不发动（「可以」的取消路径）
	async cost(event, trigger, player) {
		const target = trigger.player;
		const result = await player
			.chooseCard("h", 1, `砚斥：用一张黑色牌或基本牌与${get.translation(target)}拼点`)
			.set("filterCard", (card) => lib.skill.threed_yanchi.isYanchiCard(card, player))
			.set("ai", (card) => {
				const me = get.player();
				if (get.attitude(me, trigger.player) >= 0) return -1;
				const blackBasicBonus = get.color(card, me) == "black" && get.type2(card, me) == "basic" ? 1.5 : 0;
				return 6 - get.value(card, me) + (get.number(card, me) || 0) / 13 + blackBasicBonus;
			})
			.forResult();
		if (!result?.bool || !result.cards?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { card: result.cards[0] } };
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		const myCard = event.cost_data?.card;
		if (!target?.isIn() || !myCard) return;
		player.logSkill("threed_yanchi", target);
		// 「若之为黑色基本牌或你赢」的**前半句在拼点前就能定**：用的是不是黑色基本牌与拼点结果无关。
		// 所以先在拼点前算好，避免依赖拼点后 result 里的牌对象/位置。
		// 「之」= 你打出的那张拼点牌（myCard），要求它**同时**是黑色且是基本牌。
		const myBlackBasic = get.color(myCard, player) == "black" && get.type2(myCard, player) == "basic";
		// 固定徐母的拼点牌（跳过其选牌窗），对方正常选牌；照 stdzhuikong 的 fixedResult 用法
		const next = player.chooseToCompare(target);
		if (!next.fixedResult) next.fixedResult = {};
		next.fixedResult[player.playerid] = myCard;
		const result = await next.forResult();
		// F5：任一方无手牌 → 拼点被取消（result.cancelled / result 为空）⇒ 没真正拼点，不发动后续
		if (!result || result.cancelled) return;
		const card1 = result.player || myCard; // 徐母的拼点牌（= 「之」）
		const won = !!result.bool;
		// 条件 = (用黑色基本牌) 或 (你拼点赢)。注意是「或」，输了但用黑色基本牌**照样发动**。
		if (!won && !myBlackBasic) return;
		// 「你可以将你的拼点牌当【杀】对其使用」——目标就是刚才拼点的那个角色，无需再选目标。
		// 拼点牌此时在弃牌堆，先取回手牌再使用（useCard 需牌在可用区域）。
		if (!card1 || !target.isIn()) return;
		const sha = { name: "sha", isCard: true };
		// 用 canUse 第 3 参 false 跳过距离检查（player.js:10479）；useCard 阶段本身也不校验距离。
		if (!player.canUse(sha, target, false)) return;
		// 「可以」：先用 chooseBool 给取消路径（描述是「可以」），确认后直接使用，不再弹目标选择。
		const go = await player
			.chooseBool(`砚斥：是否将拼点牌当【杀】对${get.translation(target)}使用？`)
			.set("ai", () => get.effect(target, get.autoViewAs(sha, [card1]), player, player) > 0)
			.forResult();
		if (!go?.bool || !player.isIn() || !target.isIn()) return;
		// 拼点牌在弃牌堆 → 先获得（若已不在弃牌堆则放弃）
		if (get.position(card1) != "d" && !player.getCards("he").includes(card1)) return;
		if (!player.getCards("he").includes(card1)) await player.gain([card1], "gain2");
		if (!player.getCards("he").includes(card1)) return;
		// 直接对 target 使用：不经 chooseUseTarget，所以没有目标选择环节；也不受距离限制。
		// （不传 addCount:false——描述只写"不受距离限制"，仍应计入【杀】的使用次数）
		await player.useCard(get.autoViewAs(sha, [card1]), [card1], target);
	},
	ai: {
		expose: 0.2,
		threaten: 1.1,
	},
};

// ============================================================================
// 召忠（其他角色的出牌阶段限一次：其交【闪】/【桃】给徐母，令徐母视为对其指定角色使用【无中生有】）
// ============================================================================
// 七问：
//   谁   = 发起者 = 出牌阶段的「其他角色」（其交牌、其指定【无中生有】的目标）；执行者 = 徐母（决定是否使用）。
//   何时 = 其他角色的出牌阶段（global 提供 phaseUse 主动技 threed_zhaozhong_use）。
//   条件 = 徐母持有召忠且未失效；发起者有【闪】或【桃】；有合法目标。
//   代价 = 发起者交出一张【闪】或【桃】给徐母（交给即归徐母）；每个出牌阶段限一次。
//   效果 = 徐母「视为对**任意一名角色**使用【无中生有】」（不受【无中生有】自身
//          「只能对自己」的 filterTarget 限制，由发起者指定）；徐母「可以拒绝使用之」，若拒绝：
//          令「召忠」无效直至徐母拼点赢（disableSkill 变灰 + 独立载体恢复触发器）。
//   持续 = 交给立即；「召忠无效」持续到徐母拼点获胜（事件条件恢复）。
//   边界 = 无可交牌 → 不能用；指定目标死亡 → 放弃（牌已交出，徐母保留）；
//          「召忠无效」用 storage.threed_zhaozhong_ban 记录（同源：use.filter / dynamicTranslate / 恢复都读它）。
//
// 出处（搜 3+ 同模式原生）：
//   · psxiaolu / psxiaolu_give（offline.js:40273）「其他角色出牌阶段限一次，其可以交给你一张牌…」global + give 同型。
//   · olsbyanliang / olsbyanliang_give（onlyOL.js:12632）global give 的 prepare / filterTarget 写法。
//   · pothanzhan（bingshi.js:7489）「你视为对其使用一张【决斗】」player.useCard(vcard, target, false)。
//   · stdmingfa（sixiang.js:6370）+ 坑-技能失效与标记显示 写法 A+ —— disableSkill/enableSkill + 独立载体范式。
const threed_zhaozhong = {
	audio: 2,
	// 给其他角色提供一个「出牌阶段限一次」的主动技窗口（子技能由引擎注册为 threed_zhaozhong_use）
	global: "threed_zhaozhong_use",
	// 动态描述：召忠失效时后缀变灰（同源：读 storage.threed_zhaozhong_ban）
	dynamicTranslate(player, skill) {
		const base = lib.translate?.threed_zhaozhong_info || "召忠";
		if (player?.storage?.threed_zhaozhong_ban) {
			return `<span class="bluetext">${base}</span><br><span class="bluetext">（〖召忠〗已失效：直至你拼点赢）</span>`;
		}
		return base;
	},
	// 「令召忠无效直至你拼点赢」：置 ban 标记 + disableSkill 变灰 + 挂独立载体（不进 group）
	ban(player) {
		player.storage.threed_zhaozhong_ban = true;
		player.disableSkill("threed_zhaozhong_disabled", "threed_zhaozhong");
		player.addSkill("threed_zhaozhong_disabled");
		game.log(player, "的", "#g【召忠】", "失效，直至其拼点赢");
	},
	// 「【闪】或【桃】」判定（供 use.filter / filterCard 共用）
	isGiveCard(card, player) {
		const name = get.name(card, player);
		return name == "shan" || name == "tao";
	},
	subSkill: {
		use: {
			audio: "threed_zhaozhong",
			enable: "phaseUse",
			// 每个出牌阶段限一次：发起者用过后挂 threed_zhaozhong_used，filter 挡掉
			filter(event, player) {
				if (player.hasSkill("threed_zhaozhong_used")) return false;
				if (!player.countCards("he", (card) => lib.skill.threed_zhaozhong.isGiveCard(card, player))) return false;
				return game.hasPlayer((target) => {
					return target != player && target.hasSkill("threed_zhaozhong") && !target.storage.threed_zhaozhong_ban;
				});
			},
			filterTarget(card, player, target) {
				return target != player && target.hasSkill("threed_zhaozhong") && !target.storage.threed_zhaozhong_ban;
			},
			filterCard(card, player) {
				return lib.skill.threed_zhaozhong.isGiveCard(card, player);
			},
			position: "he",
			discard: false,
			lose: false,
			delay: false,
			line: true,
			log: false,
			prompt() {
				const player = get.player();
				const list = game.filterPlayer((current) => {
					return current != player && current.hasSkill("threed_zhaozhong") && !current.storage.threed_zhaozhong_ban;
				});
				let str = "将一张【闪】或【桃】交给" + get.translation(list);
				if (list.length > 1) str += "中的一人";
				return str + "，令其视为对一名角色使用【无中生有】";
			},
			check(card) {
				return 6 - get.value(card);
			},
			async content(event, trigger, player) {
				// player = 发起者；event.target = 徐母；event.cards = 交出的【闪】/【桃】
				const xumu = event.target;
				if (!xumu?.isIn()) return;
				const card = event.cards?.[0];
				if (!card) return;
				player.logSkill("threed_zhaozhong", xumu);
				player.addTempSkill("threed_zhaozhong_used", "phaseUseEnd");
				await player.give(card, xumu);
				// 指定一名角色（【无中生有】的目标）——「任意一名角色」，不受【无中生有】自身
				// filterTarget（只能对自己）的限制，只要是存活角色即可（用户确认）。
				const wz = new lib.element.VCard({ name: "wuzhong", isCard: true });
				const result = await player
					.chooseTarget("召忠：指定一名角色，令" + get.translation(xumu) + "视为对该角色使用【无中生有】", true, (c, p, t) =>
						t.isIn()
					)
					.set("ai", (target) => {
						return get.effect(target, { name: "wuzhong" }, xumu, get.player());
					})
					.forResult();
				if (!result?.bool || !result.targets?.length) return;
				const tgt = result.targets[0];
				// 徐母决定是否「视为对 tgt 使用【无中生有】」
				const useIt = await xumu
					.chooseBool(`召忠：是否视为对${get.translation(tgt)}使用【无中生有】？`)
					.set("ai", () => get.effect(tgt, { name: "wuzhong" }, xumu, xumu) > 0)
					.forResult();
				if (useIt?.bool && tgt.isIn()) {
					// 直接对指定目标使用（不经 canUse，避免被【无中生有】自身的 filterTarget 挡下）
					await xumu.useCard(wz, tgt, false);
				} else {
					// 拒绝使用：令召忠无效直至徐母拼点赢
					lib.skill.threed_zhaozhong.ban(xumu);
				}
			},
			ai: {
				order: 8,
				result: {
					player(player, target) {
						return get.attitude(player, target) > 0 ? 1 : -5;
					},
					target(player, target) {
						return get.attitude(player, target) > 0 ? 2 : -5;
					},
				},
				expose: 0.2,
			},
		},
	},
};

// ============================================================================
// 召忠配套技能（独立顶层技能，不能进 threed_zhaozhong.group——disableSkill 会沿 group 级联禁用）
// ============================================================================
// threed_zhaozhong_used：发起者本出牌阶段已用过召忠的标记（temp，phaseUseEnd 自动清理）
const threed_zhaozhong_used = {
	charlotte: true,
};

// threed_zhaozhong_disabled：徐母「召忠」失效的载体（disableSkill 变灰 + 恢复触发器）。
// 恢复条件：徐母拼点赢（chooseToCompareAfter / compareMultipleAfter 且 winner 为徐母）。
// ⚠️ 不挂 mark：「失效」的呈现就是主技能描述变灰（disableSkill，get/index.js:5040-5083 自动 opacity:0.5）
//    + 主技能 dynamicTranslate 的「已失效」蓝字；再挂一个「忠」图标属重复呈现
//    （《坑-技能失效与标记显示.md》写法 A：载体只承载恢复，不写 mark；同颂酒/御境/点解口径）。
const threed_zhaozhong_disabled = {
	charlotte: true,
	onremove(player, skill) {
		// 载体被移除（含死亡清理）时撤禁用表项；恢复主流程也走这里
		player.enableSkill("threed_zhaozhong_disabled");
		delete player.storage.threed_zhaozhong_ban;
	},
	trigger: { global: ["chooseToCompareAfter", "compareMultipleAfter"] },
	forced: true,
	popup: false,
	silent: true,
	filter(event, player) {
		if (!player.hasSkill("threed_zhaozhong_disabled")) return false;
		// 徐母拼点赢：event.result.winner 为徐母，或（she 发起且 bool 为真）
		const result = event.result;
		if (!result) return false;
		return result.winner === player || (event.player === player && result.bool === true);
	},
	async content(event, trigger, player) {
		// 先启用主技能禁用表项，再移除载体（onremove 里还会再 enable 一次，幂等）
		player.enableSkill("threed_zhaozhong_disabled");
		delete player.storage.threed_zhaozhong_ban;
		player.popup("召忠");
		game.log(player, "拼点获胜，恢复了技能", "#g【召忠】");
		player.removeSkill("threed_zhaozhong_disabled");
	},
};

// ===== 来自 threed_14j_g1.js 的模块级辅助 =====
// ============================================================================
// 3D14J 第 1 组：王忠（threed_wangzhong）与 梁习（threed_liangxi）
// ============================================================================

// 动态描述：与 filter / content 同源，实时读取已用次数与当前阵亡角色数上限
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_dangu = function (player) {
	const used = player ? player.getStorage("threed_dangu_count", 0) : 0;
	const max = game.dead.length;
	const zaowang = player?.storage?.threed_zaowang_used ? "（已发动“造王”）" : "";
	return `每局限X次${used || max ? `（已发动${used}/${max}次）` : ""}，你进入濒死状态时，你可以将体力值回复至X，若如此做，你不能以此法外的方式回复体力，直到你发动“造王”。（X为阵亡角色数）${zaowang}`;
};

// ===== 来自 threed_14j_g2.js 的模块级辅助 =====
// ============================================================================
// 3D14J 武将组2：
//   · 3D14J003 陈祗（蜀 · 3/3 · 合义利物 · 设计：叆叇惜弦）：threed_yishu, threed_zongchou
//   · 3D14J004 阎宇（蜀 · 4/4 · 宿功累进 · 设计：我12345咧个去）：threed_lizhen
//
// 约定：独立临时文件，模块级辅助统一挂到 lib.*，技能对象内联写进 export const skills。
// ============================================================================

// ----------------------------------------------------------------------------
// 陈祗 · 【异术】模块级辅助
// ----------------------------------------------------------------------------

/**
 * 判断一张牌能否由 actor 对原目标集合 targets 使用（配合【异术】替换用牌）。
 * @param {Card} card - 陈祗准备展示的牌
 * @param {Player} actor - 原牌使用者
 * @param {Player[]} targets - 原牌目标列表
 * @param {GameEvent} [origTrigger] - 原 useCard 事件
 * @returns {boolean}
 */
lib.threedYishuCanUse = function (card, actor, targets, origTrigger) {
	if (!card || !actor?.isIn()) return false;
	const info = get.info(card, false);
	if (!info) return false;
	if (info.multicheck && !info.multicheck(card, actor)) return false;
	if (!lib.filter.cardEnabled(card, actor)) return false;
	if (!lib.filter.cardUsable(card, actor)) return false;

	const targetList = Array.isArray(targets) ? targets : [];
	if (targetList.some((t) => !t?.isIn())) return false;

	if (info.notarget) {
		return targetList.length === 0;
	}
	if (!targetList.length) return false;

	if (info.singleCard && info.filterAddedTarget) {
		if (!lib.filter.filterTarget2(card, actor, targetList[0])) return false;
		if (targetList.length === 1) return true;
		if (targetList.length === 2) {
			return Boolean(info.filterAddedTarget(card, actor, targetList[1], targetList[0]));
		}
		return false;
	}

	return targetList.every((t) => lib.filter.filterTarget2(card, actor, t));
};

// ----------------------------------------------------------------------------
// 阎宇 · 【励镇】模块级辅助
// ----------------------------------------------------------------------------
// 【阅读说明（按最自然读法）】：
// 1. 「每回合每种牌名各限一次，你使用实体牌对所有目标角色结算完毕后…」
//    修饰触发条件，即本回合内每种触发来源实体牌的牌名（event.card.name）各限触发一次。
// 2. 「视为对其中一名目标角色使用一张【火攻】/【决斗】/雷【杀】；…
//     若其中包含与该实体牌花色/类别/点数相同的牌，防止此伤害」
//    按同位斜杠配对：【火攻】对应花色、【决斗】对应类别、雷【杀】对应点数。

lib.threedLizhenChoices = [
	{ key: "huogong", kind: "suit", link: ["trick", "", "huogong"], label: "【火攻】（验花色）" },
	{ key: "juedou", kind: "type", link: ["trick", "", "juedou"], label: "【决斗】（验类别）" },
	{ key: "leisha", kind: "number", link: ["basic", "", "sha", "thunder"], label: "雷【杀】（验点数）" },
];

lib.threedLizhenVCard = function (link) {
	if (!Array.isArray(link)) return null;
	const vcardData = { name: link[2], isCard: true };
	if (link[3]) vcardData.nature = link[3];
	return new lib.element.VCard(vcardData);
};

lib.threedLizhenKind = function (link) {
	if (!Array.isArray(link)) return "suit";
	if (link[2] === "juedou") return "type";
	if (link[2] === "sha") return "number";
	return "suit";
};

lib.threedLizhenUsedNames = function (player) {
	const rec = player?.storage?.threed_lizhen_used;
	if (!rec || rec.phaseNumber !== game.phaseNumber || !Array.isArray(rec.names)) return [];
	return rec.names;
};

lib.threedLizhenMarkUsed = function (player, cardName) {
	if (!player || !cardName) return;
	if (!player.storage.threed_lizhen_used || player.storage.threed_lizhen_used.phaseNumber !== game.phaseNumber) {
		player.storage.threed_lizhen_used = { phaseNumber: game.phaseNumber, names: [] };
	}
	player.storage.threed_lizhen_used.names.add(cardName);
};

lib.threedLizhenCanUse = function (player, vcard, target) {
	if (!player?.isIn() || !vcard || !target?.isIn()) return false;
	return player.canUse(vcard, target, vcard.name === "sha" ? false : undefined);
};

lib.threedLizhenPairs = function (player, targets) {
	const out = [];
	if (!player?.isIn() || !Array.isArray(targets)) return out;
	for (const item of lib.threedLizhenChoices) {
		const vcard = lib.threedLizhenVCard(item.link);
		const validTargets = targets.filter((t) => lib.threedLizhenCanUse(player, vcard, t));
		if (validTargets.length) {
			out.push({ item, vcard, validTargets });
		}
	}
	return out;
};

// ===== 来自 threed_14j_g3.js 的模块级辅助 =====
// 3D14J 第3组（单文件独立交付，由主代理合并进 threed.js）：
// - 3D14J005 李娥（threed_lie）：threed_yeshen（冶身）、threed_qiaoduan（巧锻）
// - 3D14J006 张承（threed_zhangcheng）：threed_juxian（聚贤）、threed_jungui（隽轨）
// 约定：所有模块级辅助挂 lib，技能对象内联写入 export const skills。

// ============================================================================
// 张承 · 聚贤 辅助函数
// ============================================================================

// ── 流程（用户定稿，分号消歧版）──
//   出牌阶段每项限一次。你展示一张牌，将之置于一项：
//     项1 = 牌堆顶；项2 = 一名其他角色的手牌区或装备区；
//   然后展示并获得「另一个区域」的一张牌（项1 的另一区域 = 其他角色的手牌/装备区；
//   项2 的另一区域 = 牌堆顶）；
//   若两张牌（置于的、获得的）颜色不同 ⇒ 你选择另一名其他角色（不能是项1 获得牌的那名角色），
//   令其发动另一项：其展示一张牌并置于另一项的位置（项2 的放置目标固定为上者，区域判定与
//   选择都由放置者做）；另一项只有放置、没有获得环节。两项的发动各记账。
//
// 「放置」：把 card 置于 target 的手牌区或装备区。
// 区域判定（用户定稿）：card 是装备且 target 对应装备栏为空 ⇒ 由**放置者**在两区中选择；
// 否则直接放手牌区（无选择环节）。展示后流程强制走完，不提供取消。
lib.threedJuxianPlace = async (placer, card, target) => {
	let zone = "手牌区";
	if (get.type(card, placer) === "equip" && target.canEquip(card, true)) {
		const res = await placer
			.chooseControl(["手牌区", "装备区"])
			.set("prompt", `聚贤：将${get.translation(card)}置于${get.translation(target)}的哪个区域？`)
			.set("ai", () => {
				const me = get.player();
				const cur = target.getCards("e", (c) => get.subtype(c) === get.subtype(card, me))[0];
				if (get.attitude(me, target) > 0) {
					return !cur || get.equipValue(card, target) > get.equipValue(cur, target) ? "装备区" : "手牌区";
				}
				if (cur && get.equipValue(cur, target) > get.equipValue(card, target)) return "装备区";
				return target.countGainableCards(me, "e") > 0 ? "手牌区" : "装备区";
			})
			.forResult();
		if (res?.control === "装备区") zone = "装备区";
	}
	return zone;
};

// 第二段（两张牌颜色不同时）：你选择另一名其他角色发动另一项。
// 执行者是 B（其自己选一张手牌展示）；另一项 = firstItem 之外的那项；
//   · 另一项 = 项1：B 将牌置于牌堆顶；
//   · 另一项 = 项2：B 将牌置于 gainTarget（项1 获得牌的角色）的手牌区或装备区，
//     区域判定依据 B 展示的牌、由 B 选择（目标固定，不是 B 选）；
// 另一项只有放置、没有获得环节；强制发动（描述无「可以」）。发动同样占用「每项限一次」。
lib.threedJuxianFollowup = async (player, firstItem, gainTarget) => {
	const otherItem = firstItem === "1" ? "2" : "1";
	const exclude = firstItem === "1" ? gainTarget : null;
	const bRes = await player
		.chooseTarget(
			`聚贤：选择另一名其他角色发动另一项（${otherItem === "1" ? "将其展示的牌置于牌堆顶" : "将其展示的牌置于" + (gainTarget ? get.translation(gainTarget) : "") + "的手牌区或装备区"}）`,
			true,
			(c, p2, t) => t !== p2 && t.isIn() && t !== get.event().ex && t.countCards("h") > 0
		)
		.set("ex", exclude)
		.set("ai", (t) => {
			const me = get.player();
			const att = get.attitude(me, t);
			if (att < 0) {
				const giftBonus = otherItem === "2" && gainTarget && get.attitude(me, gainTarget) > 0 ? 3 : 0;
				return -att + giftBonus;
			}
			return -att;
		})
		.forResult();
	if (!bRes?.bool || !bRes.targets?.length) return;
	const B = bRes.targets[0];
	if (!B.isIn() || !B.countCards("h")) return;
	// B 展示一张牌（B 自己选，强制）
	const pick = await B
		.chooseCard("h", true, 1, `聚贤：选择一张牌展示并置于${otherItem === "1" ? "牌堆顶" : get.translation(gainTarget) + "的手牌区或装备区"}`)
		.set("ai", (card) => 6 - get.value(card, B))
		.forResult();
	if (!pick?.bool || !pick.cards?.length) return;
	const card = pick.cards[0];
	if (!card) return;
	await B.showCards([card], `${get.translation(player)}对${get.translation(B)}发动了【聚贤】`);
	// 另一项的发动同样占用「每项限一次」
	if (player.isIn()) {
		player.addTempSkill("threed_juxian_used", "phaseUseAfter");
		player.markAuto("threed_juxian_used", [otherItem]);
	}
	if (otherItem === "1") {
		// B 将牌置于牌堆顶
		if (B.isIn() && B.getCards("h").includes(card)) {
			B.$throw(get.position(card) === "h" ? 1 : card, 1000);
			game.log(B, "将", card, "置于牌堆顶");
			await B.lose([card], ui.cardPile, "insert");
			game.updateRoundNumber();
		}
	} else {
		// B 将牌置于 gainTarget 的手牌区或装备区（目标固定，区域判定与选择由 B 做）
		if (B.isIn() && gainTarget?.isIn() && B.getCards("h").includes(card)) {
			const zone = await lib.threedJuxianPlace(B, card, gainTarget);
			if (zone === "装备区") await gainTarget.equip(card);
			else await B.give([card], gainTarget, true);
		}
	}
};

// 执行【聚贤】：选项（只剩一项可发动则跳过选择环节）→ 展示一张牌 → 置于 →
// 展示并获得另一个区域的一张牌 → 两张牌颜色不同 ⇒ 选另一名其他角色发动另一项。
lib.threedJuxianExecute = async (player) => {
	if (!player?.isIn() || !player.countCards("he")) return false;
	const used = player.getStorage("threed_juxian_used");
	const can1 = !used.includes("1");
	const can2 = !used.includes("2") && game.hasPlayer((p) => p !== player && p.isIn());
	// ① 选项：两项都可用才弹选择；只剩一项直接执行（用户定稿：跳过选择环节）
	let item = null;
	if (can1 && can2) {
		const ctrlRes = await player
			.chooseControl(["1. 置于牌堆顶", "2. 置于一名其他角色的手牌区或装备区", "cancel2"])
			// ⚠️ 不传 dialogcontrol：该模式把 "cancel2" 渲染成**选项文字**（content.js:7568-7587）；
			//    不传时走 ui.create.control（content.js:7614），cancel2 由引擎渲染成底部「取消」按钮。
			.set("prompt", "聚贤：请选择要发动的项")
			.set("ai", () => {
				const me = get.player();
				if (me.needsToDiscard() > 0) return 0;
				const hasEnemyGain = game.hasPlayer(
					(p) => p !== me && p.isIn() && get.attitude(me, p) < 0 && p.countGainableCards(me, "he") > 0
				);
				if (hasEnemyGain && me.hasCard((c) => get.value(c, me) < 6, "he")) return 0;
				if (game.hasPlayer((p) => p !== me && p.isIn() && get.attitude(me, p) > 0)) return 1;
				return 0;
			})
			.forResult();
		if (!ctrlRes?.control || ctrlRes.control === "cancel2") return false;
		item = ctrlRes.control.startsWith("1") ? "1" : "2";
	} else if (can1) item = "1";
	else if (can2) item = "2";
	else return false;
	// ② 展示一张牌（取消点：这里取消 = 整体不发动、不记账）
	const cardRes = await player
		.chooseCard("he", false, `聚贤：选择一张牌展示并置于${item === "1" ? "牌堆顶" : "一名其他角色的手牌区或装备区"}`)
		.set("ai", (card) => 6 - get.value(card, player))
		.forResult();
	if (!cardRes?.bool || !cardRes.cards?.length) return false;
	const card1 = cardRes.cards[0];
	// 记账（每项限一次；phaseUseAfter 自动清）
	player.addTempSkill("threed_juxian_used", "phaseUseAfter");
	player.markAuto("threed_juxian_used", [item]);
	await player.showCards([card1], `${get.translation(player)}发动了【聚贤】`);
	// ③ 置于 + 展示并获得另一个区域的一张牌
	const color1 = get.color(card1, player);
	let color2 = null;
	let gainTarget = null; // 项1 从其区域获得牌的其他角色
	if (item === "1") {
		// 置于牌堆顶
		if (player.isIn() && player.getCards("he").includes(card1)) {
			player.$throw(get.position(card1) === "h" ? 1 : card1, 1000);
			game.log(player, "将", card1, "置于牌堆顶");
			await player.lose([card1], ui.cardPile, "insert");
			game.updateRoundNumber();
		}
		// 另一个区域 = 一名其他角色的手牌区或装备区：先选角色，再从其两区选一张展示并获得
		if (player.isIn() && game.hasPlayer((p) => p !== player && p.isIn() && p.countGainableCards(player, "he") > 0)) {
			const tRes = await player
				.chooseTarget("聚贤：选择一名其他角色，展示并获得其手牌区或装备区的一张牌", true, (c, p2, t) => t !== p2 && t.isIn() && t.countGainableCards(p2, "he") > 0)
				.set("ai", (t) => {
					const me = get.player();
					return get.attitude(me, t) < 0 ? t.countCards("he") + t.countCards("e") : -1;
				})
				.forResult();
			const target = tRes?.targets?.[0];
			if (target?.isIn()) {
				gainTarget = target;
				const gainRes = await player
					.choosePlayerCard(target, "he", true, `聚贤：展示并获得${get.translation(target)}手牌区或装备区的一张牌`)
					.set("filterButton", (button) => lib.filter.canBeGained(button.link, get.player(), target))
					.set("ai", get.buttonValue)
					.forResult();
				if (gainRes?.cards?.length) {
					const card2 = gainRes.cards[0];
					color2 = get.color(card2, target);
					await target.showCards([card2], `${get.translation(player)}发动了【聚贤】`);
					if (player.isIn() && target.isIn()) {
						await player.gain([card2], target, "give", "bySelf");
					}
				}
			}
		}
	} else {
		// 项2：先选一名其他角色，再按展示牌的类型决定区域（装备且对应栏空 ⇒ 二选一；否则手牌区）
		const tRes = await player
			.chooseTarget(`聚贤：选择将${get.translation(card1)}置于哪名其他角色的手牌区或装备区`, true, (c, p2, t) => t !== p2 && t.isIn())
			.set("ai", (t) => get.attitude(get.player(), t))
			.forResult();
		if (!tRes?.bool || !tRes.targets?.length) return true;
		const target = tRes.targets[0];
		if (player.isIn() && target.isIn() && player.getCards("he").includes(card1)) {
			const zone = await lib.threedJuxianPlace(player, card1, target);
			if (zone === "装备区") await target.equip(card1);
			else await player.give([card1], target, true);
		}
		// 另一个区域 = 牌堆顶：展示牌堆顶的牌然后获得
		const topCard = get.cards(1)[0];
		if (topCard) {
			await game.cardsGotoOrdering([topCard]);
			await player.showCards([topCard], `${get.translation(player)}发动了【聚贤】`);
			color2 = get.color(topCard, player);
			if (player.isIn()) await player.gain([topCard], "gain2");
		}
	}
	// ④ 两张牌颜色不同 ⇒ 选另一名其他角色发动另一项（只放置，无获得）
	if (color1 && color2 && color1 !== "none" && color2 !== "none" && color1 !== color2 && player.isIn()) {
		await lib.threedJuxianFollowup(player, item, gainTarget);
	}
	return true;
};


// ============================================================================
// 张承 · 隽轨 辅助函数
// ============================================================================

// 获取角色本回合使用过的牌的花色列表（去重）
lib.threedJunguiUsedSuits = (player) => {
	const suits = [];
	player.getHistory("useCard", (evt) => {
		const suit = get.suit(evt.card);
		if (lib.suit.includes(suit) && !suits.includes(suit)) {
			suits.push(suit);
		}
	});
	return suits;
};

// 评估【隽轨】目标收益（纯函数，无副作用）
lib.threedJunguiScoreTarget = (player, target) => {
	const att = get.attitude(player, target);
	if (att === 0) return 0;
	const usedSuits = lib.threedJunguiUsedSuits(player);
	const currentSuits = target
		.getCards("h")
		.map((c) => get.suit(c, target))
		.filter((s) => lib.suit.includes(s))
		.unique();
	// 摸两张后大约增加的净弃置花色估算
	const expectedDiscard = Math.min(4, currentSuits.length + (target.countCards("h") === 0 ? 1.5 : 0.7));
	if (att > 0) {
		const expectedReclaim = Math.min(expectedDiscard, (expectedDiscard * usedSuits.length) / 4);
		return (2 - expectedDiscard + expectedReclaim) * get.attitude(player, target);
	}
	// 对敌方：我方不令其收回任何牌，净牌差约为 2 - expectedDiscard
	return (expectedDiscard - 2) * (-att);
};

// ===== 来自 threed_14j_g4.js 的模块级辅助 =====
// ============================================================================
// 3D14J 第 4 组单文件（仅存放 3D14J007 鲍信 与 3D14J008 袁熙）
//
// 武将清单：
//   1. threed_baoxin（3D鲍信，群 4/4，称号：德昭济北，设计：突然消失）
//      - threed_xianjue（先觉）
//   2. threed_yuanxi（3D袁熙，群 4/4，称号：沉缶破瓮，设计：传说中的易大剧）
//      - threed_wanwan（纨纨）
//      - threed_ranran（然然）
//      - threed_linlin（凛凛）
//
// 约定：
//   - 模块级辅助一律挂到 lib 上，供 StepCompiler 重编后的回调与合并进 threed.js 后共用（R26）。
//   - 技能对象全部内联写进 export const skills，避免合并时 TDZ（3D吧赛规范 §1）。
// ============================================================================

// ---------- 模块级辅助（挂在 lib 上） ----------

// 判定阶段事件是否为「额定阶段」：
//   引擎 content.js:4260-4273 在解析 phaseList[num] 时，对 "阶段名|来源技能" 会写入
//   event._extraPhaseReason = 来源技能（额外阶段）；直接由 phase 容器派发的额定阶段无此字段，
//   且直接父事件为 "phase"（对照原生 olsbduduan character/onlyOL.js:6433）。
lib.threedIsRatedPhase = function (event) {
	if (!event || event._extraPhaseReason) return false;
	return event.getParent?.()?.name === "phase";
};

// 在当前回合宿主 phase 事件的 phaseList[num + 1] 紧后依次插入额外阶段：
//   每个阶段名附带 `|${reason}`，引擎会在阶段事件上写入 _extraPhaseReason = reason。
lib.threedInsertExtraPhases = function (trigger, phaseNames, reason) {
	if (!trigger || !Array.isArray(phaseNames) || !phaseNames.length) return false;
	const phase = trigger.getParent("phase", true);
	if (!phase || phase.name !== "phase" || !Array.isArray(phase.phaseList) || typeof phase.num !== "number") {
		return false;
	}
	const entries = phaseNames.map((name) => `${name}|${reason}`);
	phase.phaseList.splice(phase.num + 1, 0, ...entries);
	return true;
};

// 统计本次【先觉】使用过的牌中实际造成过伤害的「牌数」（每张牌至多计 1，不按伤害点数/受伤人数重复计）。
// content.js:11246 仅在伤害实际造成（num > 0）后才推入 player.getHistory("damage")；
// 同时用 getParent("threed_xianjue", true) === skillEvent 绑定到本次技能结算。
lib.threedXianjueDamageCount = function (skillEvent, usedCards) {
	if (!skillEvent || !Array.isArray(usedCards) || !usedCards.length) return 0;
	const allPlayers = game.filterPlayer2(null, null, true);
	return usedCards.filter((card) =>
		allPlayers.some(
			(current) =>
				current.getHistory("damage", (evt) => {
					if (!evt || evt.num <= 0 || evt.unreal) return false;
					if (evt.getParent("threed_xianjue", true) !== skillEvent) return false;
					return evt.card === card || evt.cards?.includes(card) || evt.card?.cards?.includes(card);
				}).length > 0
		)
	).length;
};

// ---------- 技能定义 ----------

// ===== 来自 threed_14j_g5.js 的模块级辅助 =====
// ============================================================================
// 3D14J009 神袁绍（神 · 5/5 · 九野狩鹿 · 设计：会乱武的袁绍）
//
// 技能：
//   1. threed_jifa（积阀）
//   2. threed_leiye（累业）
//   3. threed_diewang（迭王）
//
// 一人一文件临时模块：仅导出神袁绍技能与 lib 辅助；合并进 threed.js 时可将前置辅助段
// 置于文件头部、skills 成员内联进 export const skills = { ... }。
// 约定：技能回调会被 StepCompiler 重编译，模块级辅助统一挂载到 lib 上（R26）。
// ============================================================================

// ----------------------------------------------------------------------------
// 【积阀】七问拆解与原生对照：
//   1. 谁：player = 神袁绍（技能拥有者）；target = 当前阶段的回合角色（event.player，含自己）。
//   2. 何时：global: ["phaseJudgeBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin"]。
//      用 filter 第 3 参 name 与 content 的 event.triggername 区分四项（R7）。
//   3. 条件：该项本轮未发动过（!player.getStorage("threed_jifa_used").includes(branch.key)），
//      目标存活且有手牌（target.countCards("h") > 0，否则无法观看/选择），且满足对应条件：
//        - judge：target.countCards("j") > 0（需判定）
//        - draw：target.countCards("h") > 0（有手牌）
//        - use：target.isDamaged()（已受伤）
//        - discard：target.needsToDiscard() > 0（需弃牌）
//   4. 代价：无；"你可以" → cost 内用 chooseBool 询问，取消不扣本轮该项次数也不偷看手牌。
//   5. 效果：观看其手牌并选择其中一张牌，然后分别：
//        - judge：置于牌堆顶（target.lose(cards, ui.cardPile, "insert")）
//        - draw：重铸（target.recast(cards)；无可重铸牌时仅观看手牌后结束，避免卡死）
//        - use：由神袁绍使用（player.chooseUseTarget(card, false, false)；无可用牌时仅观看后结束）
//        - discard：弃置（target.discard(cards, player)；无可弃置牌时仅观看后结束）
//   6. 持续：每轮每项限一次 → threed_jifa_used 临时子技 expire = "roundStart" + markAuto 记项。
//   7. 边界：隐藏手牌不在 filter 泄密（"使用"项不在 filter 判手牌是否可用，在观看后判；
//      forced 选择前先校验对应可执行牌集合非空，防止全按钮禁用导致人机界面卡死）。
//
// 原生对照：
//   · 每轮每项限一次 + markAuto("xxx_used", ...) + roundStart：xiongjin(newjiang.js:3539)、
//     olhongji(sp.js:21757)、olhuiyun(sp.js:22188)
//   · 观看手牌并重铸其一张牌：zc26_...(offline.js:5890)、jsrgfennan(jsrg.js:13390)
//   · 选其手牌置于牌堆顶：rexianyuan(tw.js:8754-8758)
//   · 使用他人手牌（useCard 原生按 get.owner 取牌主执行 lose）：content.js:9231-9258
// ----------------------------------------------------------------------------
lib.threedJifaBranches = {
	phaseJudgeBegin: {
		key: "judge",
		label: "判定阶段",
		condText: "需判定",
		action: "置于牌堆顶",
		cond: (target) => target.countCards("j") > 0,
	},
	phaseDrawBegin: {
		key: "draw",
		label: "摸牌阶段",
		condText: "有手牌",
		action: "重铸",
		cond: (target) => target.countCards("h") > 0,
	},
	phaseUseBegin: {
		key: "use",
		label: "出牌阶段",
		condText: "已受伤",
		action: "使用",
		cond: (target) => target.isDamaged(),
	},
	phaseDiscardBegin: {
		key: "discard",
		label: "弃牌阶段",
		condText: "需弃牌",
		action: "弃置",
		cond: (target) => target.needsToDiscard() > 0,
	},
};

lib.threedJifaBranchList = [
	lib.threedJifaBranches.phaseJudgeBegin,
	lib.threedJifaBranches.phaseDrawBegin,
	lib.threedJifaBranches.phaseUseBegin,
	lib.threedJifaBranches.phaseDiscardBegin,
];

lib.threedJifaBranch = function (triggername) {
	return lib.threedJifaBranches[triggername] || null;
};

lib.threedJifaShouldActivate = function (player, target, key) {
	if (!player || !target) return false;
	const att = get.attitude(player, target);
	const hs = target.getCards("h");
	if (!hs.length) return false;
	switch (key) {
		case "judge": {
			const jCards = target.getCards("j");
			const hasLebu = jCards.some((c) => get.name(c, false) === "lebu");
			const hasBing = jCards.some((c) => get.name(c, false) === "bingliang");
			const hasShanDian = jCards.some((c) => get.name(c, false) === "shandian");
			if (att < 0) return true;
			if (att > 0) {
				if (hasLebu && hs.some((c) => get.suit(c, target) === "heart")) return true;
				if (hasBing && hs.some((c) => get.suit(c, target) === "club")) return true;
				if (hasShanDian && hs.some((c) => get.suit(c, target) !== "spade" || get.number(c, target) < 2 || get.number(c, target) > 9)) return true;
				return hs.some((card) => get.value(card, target) < 0);
			}
			return false;
		}
		case "draw": {
			if (att > 0) return hs.some((card) => lib.filter.cardRecastable(card, target) && get.value(card, target) < 5);
			if (att < 0) return hs.some((card) => lib.filter.cardRecastable(card, target) && get.value(card, target) >= 7);
			return false;
		}
		case "use": {
			const usable = hs.filter((card) => player.hasUseTarget(card, null, false));
			if (!usable.length) return false;
			if (att < 0) return usable.some((card) => player.getUseValue(card, null, false) > 0);
			return usable.some((card) => player.getUseValue(card, null, false) > get.value(card, target) * 0.7);
		}
		case "discard": {
			// ⚠ cardDiscardable 第 3 参是事件/触发名字符串（引擎会 .getParent() 取 name），
			//   不能传 Player 对象（会 TypeError: event.getParent is not a function，2026-11-28 实测）
			if (att < 0) return hs.some((card) => lib.filter.cardDiscardable(card, target, "threed_jifa"));
			return hs.some((card) => lib.filter.cardDiscardable(card, target, "threed_jifa") && get.value(card, target) < 0);
		}
		default:
			return false;
	}
};

lib.threedJifaPickAi = function (player, target, card, key) {
	if (!player || !target || !card) return 0;
	const att = get.attitude(player, target);
	switch (key) {
		case "judge": {
			const jCards = target.getCards("j");
			const hasLebu = jCards.some((c) => get.name(c, false) === "lebu");
			const hasBing = jCards.some((c) => get.name(c, false) === "bingliang");
			const hasShanDian = jCards.some((c) => get.name(c, false) === "shandian");
			const suit = get.suit(card, target);
			const num = get.number(card, target);
			if (att > 0) {
				if (hasLebu && suit === "heart") return 50 - get.value(card, target);
				if (hasBing && suit === "club") return 50 - get.value(card, target);
				if (hasShanDian && suit === "spade" && num >= 2 && num <= 9) return -50;
				return -get.value(card, target);
			}
			if (att < 0) {
				if (hasShanDian && suit === "spade" && num >= 2 && num <= 9) return 80 + get.value(card, target);
				if (hasLebu && suit !== "heart") return 30 + get.value(card, target);
				if (hasBing && suit !== "club") return 30 + get.value(card, target);
			}
			return get.value(card, target);
		}
		case "draw":
			return att > 0 ? 6 - get.value(card, target) : get.value(card, target);
		case "use": {
			const useVal = player.getUseValue(card, null, false);
			if (att < 0) return useVal > 0 ? useVal + 2 : -1;
			return useVal - get.value(card, target) * 0.7;
		}
		case "discard":
			return att > 0 ? -get.value(card, target) : get.value(card, target);
		default:
			return get.value(card, target);
	}
};

lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_jifa = function (player) {
	const used = player?.getStorage?.("threed_jifa_used") || [];
	const fmt = (key, text) => (used.includes(key) ? `<span style="opacity:0.5;text-decoration:line-through;">${text}</span>` : `<span class="bluetext">${text}</span>`);
	const conds = [
		fmt("judge", "需判定"),
		fmt("draw", "有手牌"),
		fmt("use", "已受伤"),
		fmt("discard", "需弃牌"),
	].join("/");
	const phases = [
		fmt("judge", "判定"),
		fmt("draw", "摸牌"),
		fmt("use", "出牌"),
		fmt("discard", "弃牌"),
	].join("/");
	const actions = [
		fmt("judge", "置于牌堆顶"),
		fmt("draw", "重铸"),
		fmt("use", "使用"),
		fmt("discard", "弃置"),
	].join("/");
	return `每轮每项限一次，一名${conds}的角色的${phases}阶段开始时，你可以观看其手牌并选择其中一张牌，然后将之${actions}。`;
};

// ----------------------------------------------------------------------------
// 【累业】七问拆解与原生对照：
//   1. 谁：player = 神袁绍（死亡时发动）；target = 被指定的一名存活其他角色。
//   2. 何时：player: "die"（锁定技，须带 forceDie: true；chooseTarget 自带 forceDie: true）。
//   3. 条件：场上存在存活的其他角色（game.hasPlayer((c) => c !== player && c.isIn())）。
//   4. 代价：无（锁定技）。
//   5. 效果：令 target 获得仅于其下个出牌阶段开始时触发一次的【乱武】（threed_leiye_luanwu）；
//      若本次【乱武】结算中有除 target 外的角色阵亡，target 获得【积阀】（addSkills("threed_jifa")）。
//   6. 持续：threed_leiye_luanwu 用 addTempSkill(..., { player: ["phaseUseAfter", "phaseUseOmitted"] })
//      挂载，避免与自身触发时机 phaseUseBegin 撞名；若触发发动，content 结束时立即移除。
//   7. 边界：若 target 下个出牌阶段被跳过（checkSkipped），phaseUseSkipped 不触发 expire，
//      保留至真正进入下个出牌阶段开始；结算期间用 childEvents 递归检索 die 事件，
//      精确判定「除其外的角色于此次【乱武】结算中阵亡」。
//
// 原生对照：
//   · die + forceDie: true：duanchang(shenhua.js:4823)、oljieming(refresh.js:3658)
//   · 乱武结算（最近距离目标使用【杀】否则失去1点体力）：luanwu(shenhua.js:6149)、sbluanwu(sb.js:2519)
//   · 递归 childEvents 检索子事件：xiaobai_lvjie(xiaobai.js:10090)
// ----------------------------------------------------------------------------
lib.threedLeiyeHasOtherDeath = function (evt, actor) {
	if (!evt) return false;
	const stack = [evt];
	while (stack.length) {
		const cur = stack.pop();
		if (cur !== evt && cur?.name === "die" && cur.player && cur.player !== actor) {
			return true;
		}
		if (Array.isArray(cur?.childEvents)) {
			for (const child of cur.childEvents) {
				stack.push(child);
			}
		}
	}
	return false;
};

lib.threedLeiyeTargetAi = function (player, target) {
	if (!player || !target) return 0;
	const att = get.attitude(player, target);
	if (att <= 0) return att;
	// 队友越接近乱武收益高且自身高血量/有杀更安全
	let score = att * 2;
	if (target.hp >= 2) score += 2;
	if (target.countCards("hs", "sha") > 0) score += 1;
	return score;
};

lib.threedLeiyeLuanwuShouldUse = function (player) {
	if (!player) return false;
	if (typeof lib.skill?.luanwu?.ai?.result?.player === "function") {
		return lib.skill.luanwu.ai.result.player(player) > 0;
	}
	return game.hasPlayer((current) => current !== player && get.attitude(player, current) < 0 && current.hp === 1);
};

// ----------------------------------------------------------------------------
// 【迭王】七问拆解与引擎源码核对：
//   1. 谁：player = 神袁绍持有者（跨局持久化对本地玩家 game.me 生效）。
//   2. 何时：游戏结束时 → 核对 noname/game/index.js:6095-6793，game.over 不派发 GameEvent，
//      统一调用 lib.onover[i](resultbool)（6784-6786）。
//   3. 条件：resultbool === true 且 game.me 持有未被屏蔽的 threed_diewang。
//   4. 代价：无（锁定技，marked locked: true）。
//   5. 效果：通过 game.saveExtensionConfig("群友设计", "threed_diewang_zhu", true) 持久记录；
//      下局游戏身份局分发身份牌前（mode/identity.js:1593 chooseCharacter，step0 第 1968-1980 行
//      读取 chooseCharacter 事件的 event.identity 并提到身份列表首项赋给 game.players[0] === game.me），
//      设置 evt.identity = "zhu" 并清除本次配置标记。
//   6. 持续：单次跨局生效（在下一局身份局分发身份时消费并重置为 false）。
//   7. 边界：联机模式、3v3v2（purple，无 "zhu" 身份）、brawl.identityShown 固定身份局不覆盖；
//      若本扩展加载时 lib.arenaReady 为真实数组则推入注册，兼容 mock 测试环境。
// ----------------------------------------------------------------------------
lib.threedDiewangConfigKey = "threed_diewang_zhu";
lib.threedDiewangFullConfigKey = "extension_群友设计_threed_diewang_zhu";

lib.threedDiewangSavePending = function (val) {
	const flag = Boolean(val);
	if (lib.config) {
		lib.config[lib.threedDiewangFullConfigKey] = flag;
	}
	if (typeof game.saveExtensionConfig === "function") {
		game.saveExtensionConfig("群友设计", lib.threedDiewangConfigKey, flag);
	} else if (typeof game.saveConfig === "function") {
		game.saveConfig(lib.threedDiewangFullConfigKey, flag);
	}
};

lib.threedDiewangSetup = function () {
	if (Array.isArray(lib.onover) && !lib._threedDiewangOnover) {
		lib._threedDiewangOnover = true;
		lib.onover.push((resultbool) => {
			if (resultbool === true && game.me?.hasSkill?.("threed_diewang", null, false)) {
				lib.threedDiewangSavePending(true);
			}
		});
	}
	if (
		lib.config?.mode === "identity" &&
		typeof game.chooseCharacter === "function" &&
		!game.chooseCharacter._threedDiewangPatched
	) {
		const origChooseCharacter = game.chooseCharacter;
		game.chooseCharacter = function (...args) {
			const pending = Boolean(lib.config?.[lib.threedDiewangFullConfigKey]);
			const res = origChooseCharacter.apply(this, args);
			if (
				pending &&
				!_status.connectMode &&
				_status.mode !== "purple" &&
				game.players?.length &&
				(!_status.brawl || !_status.brawl.identityShown)
			) {
				const queue = _status.event?.next;
				const evt = Array.isArray(queue) ? queue.findLast((item) => item?.name === "chooseCharacter") : null;
				if (evt) {
					lib.threedDiewangSavePending(false);
					evt.identity = "zhu";
					game.log(game.me, "触发", "#g【迭王】", "，直接拿取主公身份牌");
				}
			}
			return res;
		};
		game.chooseCharacter._threedDiewangPatched = true;
	}
};

if (Array.isArray(lib.arenaReady)) {
	if (!lib._threedDiewangArenaQueued) {
		lib._threedDiewangArenaQueued = true;
		lib.arenaReady.push(() => lib.threedDiewangSetup());
	}
} else if (Array.isArray(lib.onover)) {
	lib.threedDiewangSetup();
}

// ===== 3D13J007 吕据：直驱 / 死生 辅助 =====
lib.threedZhiquIsInstant = function (card) {
	if (!card || !card.name) return false;
	if (get.itemtype(card) === "card" && get.position(card) === "j") return false;
	const info = lib.card[card.name];
	return !!info && (info.type === "basic" || info.type === "trick");
};
lib.threedZhiquLabels = ["①无视次数", "②无视距离", "③无视目标数"];
// 判断某一项「无视」对这张牌**是否真的有意义**——没意义的项不该出现在额外选择的列表里，
// 整张牌都没意义时连选择环节都不该弹（用户要求：无目标 / 本就没限制的牌不进入选择）。
//
// ⚠️ 描述是「额外触发**序号小于当前项**的任意项效果」⇒ 只有 ①② 可能被额外触发：
//    当前项 ① → 没有下位项（不弹）；
//    当前项 ② → 下位项只有 ①；
//    当前项 ③ → 下位项 ①②。
//    ③「无视目标数」序号最大，**永远不可能是下位项**，只能在它是当前项时由 mod.selectTarget 生效。
//    所以本函数只需判断 ① 与 ②（③ 传进来一律 false，属于防御性写法）。
//   ① 无视次数：该牌名有使用次数上限（info.usable 为数字/函数，如【杀】）才有意义。
//   ② 无视距离：该牌需要选目标（非 notarget）、且能选到自己以外的角色（排除【无中生有】这类 toself 牌）。
lib.threedZhiquMeaningful = function (card, player, index) {
	if (!card || !lib.threedZhiquIsInstant(card)) return false;
	const info = get.info(card);
	if (!info) return false;
	if (index === 0) {
		return typeof info.usable === "number" || typeof info.usable === "function" || info.updateUsable != null;
	}
	if (index === 1) {
		if (info.notarget) return false;
		// 只对自己使用的牌（【桃】/【酒】/【无中生有】等 toself / 目标是自己的 filterTarget）没有距离概念
		if (info.toself) return false;
		const ft = info.filterTarget;
		if (typeof ft === "function") {
			// 若对任意其他存活角色都不可选，说明这张牌不涉及距离
			const others = game.filterPlayer((cur) => cur !== player && cur.isIn());
			if (others.length && !others.some((cur) => ft(card, player, cur))) return false;
		}
		return true;
	}
	return false;
};
// 这张牌「当前项 + 可选下位项」里，真正有意义的下位项序号（0..state-1）。
lib.threedZhiquExtraChoices = function (player, card) {
	const state = lib.threedZhiquState(player);
	const list = [];
	for (let index = 0; index < state; index++) {
		if (lib.threedZhiquMeaningful(card, player, index)) list.push(index);
	}
	return list;
};

lib.threedZhiquState = function (player) {
	const value = player?.storage?.threed_zhiqu;
	return typeof value === "number" ? ((value % 3) + 3) % 3 : 0;
};
// mod（选牌/选目标阶段）只放行**当前转换项**本身；「额外触发的下位项」在使用牌时（useCard1）才选择，
// 由 content 里自己应用（追加 targets / 退次数），所以这里不再读 storage.threed_zhiqu_armed。
lib.threedZhiquIgnores = function (player) {
	return [lib.threedZhiquState(player)];
};

// ===== 3D13J008 吕壹：诬罔 / 抵讦 / 专欲 辅助 =====
lib.threedWuwangLimit = function (player) {
	const value = player?.storage?.threed_wuwang_limit;
	return typeof value === "number" && value > 0 ? value : 1;
};
lib.threedWuwangUsed = function (player) {
	const rec = player?.storage?.threed_wuwang_rec;
	return rec && rec.round === game.roundNumber ? rec.count || 0 : 0;
};
lib.threedWuwangCanUse = function (player) {
	return lib.threedWuwangUsed(player) < lib.threedWuwangLimit(player);
};
lib.threedWuwangMark = function (player) {
	player.storage.threed_wuwang_rec = { round: game.roundNumber, count: lib.threedWuwangUsed(player) + 1 };
};
// 诬罔牌 tag：剩余的「此次获得的牌」打上它，标记「其使用这些牌时可以额外指定诬罔拥有者为目标」。
// eternal_ 前缀跨区域保留（card.js:216-237）；判断写法照原生 potwanglie：底牌 card.cards.some(c => c.hasGaintag(tag))
// （bingshi.js:5669/5700）。翻译条目 eternal_threed_wuwang 已在 translate/threed.js 提供。
lib.threedWuwangTag = "eternal_threed_wuwang";
// 判断「本次使用的牌」是否带诬罔 tag：虚拟牌看底牌 cards，实体牌看自身。
lib.threedWuwangHit = function (event) {
	const has = (card) => card?.hasGaintag?.(lib.threedWuwangTag);
	if (Array.isArray(event?.cards) && event.cards.some(has)) return true;
	if (Array.isArray(event?.card?.cards) && event.card.cards.some(has)) return true;
	return has(event?.card) && get.itemtype(event.card) == "card";
};
lib.threedDijieLimit = function (player) {
	const value = player?.storage?.threed_dijie_limit;
	return typeof value === "number" && value > 0 ? value : 1;
};
lib.threedDijieUsed = function (player) {
	const value = player?.storage?.threed_dijie_count;
	return typeof value === "number" ? value : 0;
};
lib.threedDijieCanUse = function (player) {
	return lib.threedDijieUsed(player) < lib.threedDijieLimit(player);
};
lib.threedDijieMark = function (player) {
	player.storage.threed_dijie_count = lib.threedDijieUsed(player) + 1;
	if (lib.threedDijieUsed(player) >= lib.threedDijieLimit(player)) {
		player.storage.threed_dijie_reached = true;
	}
};

// 诬罔 / 抵讦 的动态描述（AGENTS §6 同源）：次数上限读 lib.threedWuwangLimit / lib.threedDijieLimit
// ——与 filter / content 读的是同一个 storage（threed_wuwang_limit / threed_dijie_limit），
// 专欲（threed_zhuanyu）把它们 +1 后，描述里的次数随之变化（skillInfoTranslation 实时调用，无需主动刷新）。
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_wuwang = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const limit = lib.threedWuwangLimit(player);
	const used = lib.threedWuwangUsed(player);
	const state = used ? `（本${used >= limit ? "已用完" : `已发动${get.cnNumber(used)}次`}）` : "";
	return (
		`每轮限${blue(get.cnNumber(limit))}次${state}，当其他角色于其回合内摸牌时，你可以令其额外摸一张牌，` +
		"然后你观看其此次获得的手牌并获得其中一张；若如此做，其于此回合内使用此次获得的牌时可以额外指定你为目标。"
	);
};
lib.dynamicTranslate.threed_dijie = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const limit = lib.threedDijieLimit(player);
	return (
		`出牌阶段限${blue(get.cnNumber(limit))}次，你可以与一名角色拼点，然后手牌数最大的角色` +
		"可以依次对没赢的角色使用一张【杀】；你的拼点牌亮出前，你可以令所有拼点牌的点数均视为A。"
	);
};
// 逝潮动态描述（拥有者技能面板）：「第（）大」的数字随 storage.threed_shichao_rank 变化并高亮；
// 同源：dynamicTranslate 与 content / mark 读同一个 storage（AGENTS §6）。
lib.dynamicTranslate.threed_shichao = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const rank = player?.storage?.threed_shichao_rank || 1;
	return (
		`锁定技，回合开始时，你选择一名手牌数为全场第${blue(`（${get.cnNumber(rank)}）`)}大的角色，将手牌数调整至与其相等；` +
		`当其于你的下回合开始前对你造成伤害时，其可以防止之，然后令${blue("（）")}内的数字+1（当前第${rank}大）。`
	);
};

// ============================================================================
// 3D15J004 霍弋（蜀 4/4，称号：渺地沉烟，设计：abeeabee）
// 本文件只放这一名武将的两个技能：threed_yujing（御境）、threed_wangling2（望陵）。
// 望陵的技能 id 用 threed_wangling2 —— threed_wangling 已被 11J 王凌的角色 id 占用。
//
// ── 「路径」读法（DIY 概念，引擎没有现成实现）──
//   对一张牌，「使用者 → 目标」在座位环上有顺时针 / 逆时针两条弧，去掉始终点后剩下的角色就是这条路
//   「经过」的角色；其中较短的一条（等长时两条都算）就是「一张牌途径若干名角色的最短路线」。
//   一张牌有多个目标 ⇒ 每个目标各得一条（或并列两条）最短路线，这些就是该牌的「所有可能路径」：
//     · 其中最长者 =「较长路径」，最短者 =「较短路径」（并列时都算）；
//     · 较长路径经过你 ⇒「较长路径经过你」；较短路径经过主公 ⇒「较短路径经过主公」。
//   不经过任何角色的空路线不算「途径若干名角色」，直接忽略（因此相邻单人目标不产生路径）。
//
// ── 「交换两项宾语」读法（规则二义，此处显式标注）──
//   御境原句「较长路径经过你、较短路径经过主公」中，「经过」的两个宾语是「你」「主公」。望陵交换的就是
//   这两个宾语：交换后御境读作「较长路径经过主公、较短路径经过你」，其余不变。
//   （另一种读法是「交换三项限定项中的两项」，但那样三项仍然同时成立，语义恒等于交换前，故不取。）
//
// ── 七问：御境 ──
//   谁   = 霍弋发动；被无效牌的「使用者」；「你」「主公」「未受伤的目标角色」是随后各得一张牌的人；
//   何时 = 任意角色使用牌「指定目标后」= useCard 事件（content.js:9303，step 4；此前 useCard2 已把目标
//          加满），不是 useCardToTarget（那已进入逐个目标结算，牌已经拦不住了）；
//   条件 = ① 较长路径经过你；② 较短路径经过主公；③ 该牌有未受伤（hp==maxHp）的目标。三者同时成立；
//   代价 = 无（牌是使用者的）；发动本身可选择取消；
//   效果 = 令此牌无效（targets 清空 + all_excluded，同 dcchongwang huicui.js:12505-12508）；
//          然后「可」令上述角色依次各获得使用者一张牌；若实际获得过牌，御境本轮内失效；
//   持续 = 本轮失效用 game.roundNumber 记账（本包 lib.threedLujiRoundKey 同款写法）；
//          望陵的「本回合交换 / 不能发动」用 game.phaseNumber 记账（content.js:2910，每个回合 +1）；
//   边界 = 使用者是霍弋本人不发动；无目标牌（无中/闪/装备）不触发；主公不存在（非身份/非君主模式）不触发；
//          使用者没牌则不获得、也不触发本轮失效；拿走牌的人按座次依次结算，中途离场/牌拿空则跳过。
//
// ── 七问：望陵 ──
//   谁   = 霍弋（交换宾语）；主公（选择摸两张并封霍弋的御境）；
//   何时 = 主公成为【杀】的目标时 = global useCardToTarget 且 event.target 为主公
//          （mbshuxing mobile.js:8616-8629 同款）；
//   条件 = 霍弋有御境，且御境本轮/本回合都还可发动；
//   代价 = 无；
//   效果 = 于本回合内交换御境的两项宾语（你 ↔ 主公）；然后主公可选择摸两张牌，并令霍弋本回合不能发动御境；
//   持续 = 本回合（game.phaseNumber 记账，下一回合自动失效）；
//   边界 = 主公已离场/无主公不触发；主公拒绝摸牌则只交换、不封技能。
//
// ── 原生取证（同模式 3+）──
//   · 「一名角色成为【杀】的目标时」：mbshuxing character/mobile.js:8616-8655（global useCardToTarget +
//     evt.excluded.add(target)）；rezhenwei character/refresh.js:2387；fenwei character/refresh.js:16627（令此牌无效）；
//   · 「令此牌无效」：dcchongwang character/huicui.js:12505-12508（trigger.targets.length = 0 +
//     trigger.all_excluded = true + game.log(card,"被无效了")）；jun_leling character/offline.js:29622-29647
//     （trigger.getParent().excluded.add(player)，单目标无效）；
//   · 「使用者使用牌指定目标后」：clanjuewei character/clan.js:2687-2709（useCardToPlayered/useCard 系列，
//     区分 isFirstTarget）；jsrgtushe character/jsrg.js:11038（只在指定目标后的窗口结算）；
//   · 「主公」：get.zhu(player)（noname/get/index.js:1985-2040；身份局读 game.zhu.isZhu，国战读同势力君主），
//     原生 diy.js:6692 / shenhua.js:6200 读 game.zhu；
//   · 「依次获得其一张牌」：player.gainPlayerCard(target,"he",true)（player.js:7019，content 结果 res.cards），
//     原生 collab.js:5533 / collab.js:7668 / clan.js:412 同款；「依次」= [...].sortBySeat()（content.js:10377）；
//   · 「本轮」记账：game.roundNumber（game/index.js:42、8088-8097）+ 本包 lib.threedLujiRoundKey；
//     「本回合内不能发动」：yijiang xincaishi 的 subSkill_2 + filter 读同一状态（character/yijiang.js:2132-2144）。
//
// ── 呈现 / AI ──
//   呈现：御境常驻状态（本轮是否失效 / 本回合是否被封 / 宾语是否交换）用 mark + intro 承载；
//        规则文本随「交换」变化，走 lib.dynamicTranslate（get/index.js:3852-3853 优先读它）。
//   AI：御境看此牌对己方目标的总收益（get.effect 求和）为负才发动；「是否拿牌」看使用者是否为敌对；
//        望陵看主公是否为队友且这一【杀】是否危险；主公侧看霍弋是否为敌对。
// ============================================================================
// 模块级辅助：一律挂 lib（技能回调会被 StepCompiler 重编译，模块级局部名重编后不可见，R26）
// ============================================================================
lib.threedHuoyiRoundKey = function () {
	return typeof game.roundNumber == "number" ? `r${game.roundNumber}` : "r?";
};
// game.phaseNumber 在「回合开始时」phasing 里 +1（content.js:2910），同一个回合内不变 ⇒ 天然是「本回合」的句柄
lib.threedHuoyiTurnKey = function () {
	return typeof game.phaseNumber == "number" ? `t${game.phaseNumber}` : "t?";
};
lib.threedHuoyiRoundBanned = function (player) {
	return !!player && player.storage?.threed_yujing_offRound === lib.threedHuoyiRoundKey();
};
lib.threedHuoyiTurnBanned = function (player) {
	return !!player && player.storage?.threed_yujing_offTurn === lib.threedHuoyiTurnKey();
};
lib.threedHuoyiSwapped = function (player) {
	return !!player && player.storage?.threed_yujing_swapTurn === lib.threedHuoyiTurnKey();
};
// 主公：身份局 = game.zhu；国战 = 同势力君主；其他模式无主公则返回 null（get/index.js:1985-2040）
lib.threedHuoyiLord = function (player) {
	const lord = get.zhu(player) || get.zhu();
	return lord && lord.isIn() ? lord : null;
};
// 座位环上 from→to 的两条弧（顺时针/逆时针），去掉始终点
lib.threedHuoyiArcs = function (from, to) {
	const players = game.players.slice().sort((a, b) => a.seatNum - b.seatNum);
	const total = players.length;
	const start = players.indexOf(from);
	const end = players.indexOf(to);
	if (total < 2 || start < 0 || end < 0 || start === end) {
		return [];
	}
	const arcs = [];
	for (const step of [1, -1]) {
		const arc = [];
		for (let i = 1; i < total; i++) {
			const current = players[((start + step * i) % total + total) % total];
			if (current === to) {
				break;
			}
			arc.push(current);
		}
		arcs.push(arc);
	}
	return arcs;
};
// seat 是否在某目标的「较长 / 较短」路径上（多目标 ⇒ 任一目标满足即可；等长并列 ⇒ 都算）
lib.threedHuoyiPathHit = function (source, targets, seat, type) {
	const paths = [];
	for (const target of targets) {
		const arcs = lib.threedHuoyiArcs(source, target);
		if (!arcs.length) {
			continue;
		}
		// 每个目标只取最短路线；不经过角色的空路线不算「途径若干名角色」
		const min = Math.min(...arcs.map((arc) => arc.length));
		for (const arc of arcs) {
			if (arc.length && arc.length === min) {
				paths.push(arc);
			}
		}
	}
	if (!paths.length) {
		return false;
	}
	const lengths = paths.map((path) => path.length);
	const bound = type === "long" ? Math.max(...lengths) : Math.min(...lengths);
	return paths.some((path) => path.length === bound && path.includes(seat));
};
// 御境的三项限定项同时成立才算命中；返回本轮要用的上下文（主公/目标/未受伤目标）
lib.threedHuoyiMatch = function (event, player) {
	if (!event || !event.player || !Array.isArray(event.targets) || !event.targets.length) {
		return null;
	}
	if (event.player === player) {
		return null;
	}
	const lord = lib.threedHuoyiLord(player);
	if (!lord) {
		return null;
	}
	const targets = event.targets.filter((target) => target && target.isIn());
	if (!targets.length) {
		return null;
	}
	// ③ 目标为未受伤角色（存在未受伤的目标即可）
	const unwounded = targets.filter((target) => target.hp >= target.maxHp);
	if (!unwounded.length) {
		return null;
	}
	const swapped = lib.threedHuoyiSwapped(player);
	const longSeat = swapped ? lord : player;
	const shortSeat = swapped ? player : lord;
	if (!lib.threedHuoyiPathHit(event.player, targets, longSeat, "long")) {
		return null;
	}
	if (!lib.threedHuoyiPathHit(event.player, targets, shortSeat, "short")) {
		return null;
	}
	return { lord, targets, unwounded, swapped };
};
// 动态描述：交换后读法变化（只把要交换的两段标蓝），失效状态由「描述变灰」表达（disableSkill 自动渲染），
// 不再在正文里追加状态文字 —— 见 docs/坑-技能失效与标记显示.md
lib.threedHuoyiDesc = function (player) {
	const swapped = lib.threedHuoyiSwapped(player);
	// 只把「要交换的两个部分」标蓝：未交换时是「你 / 主公」，已交换时是「主公 / 你」
	const longText = swapped ? "主公" : "你";
	const shortText = swapped ? "你" : "主公";
	const long = `<span class="bluetext">${longText}</span>`;
	const short = `<span class="bluetext">${shortText}</span>`;
	return `你可以令：较长路径经过${long}、较短路径经过${short}、目标为未受伤角色的牌于指定目标后无效；然后你可令上述角色依次获得使用者一张牌，若如此做，“御境”于本轮内失效。`;
};
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_yujing = function (player) {
	return lib.threedHuoyiDesc(player);
};

// ===== 3D13J009 韦昭：籍注 / 荈酒 辅助 =====
lib.threedJizhuNameLength = function (card) {
	if (!card) return 0;
	return String(get.translation(get.name(card, false)) || "").length;
};

// ===== 3D13J010 刘璋：据土 / 疑絮 / 引狼 辅助 =====
// 「明置」的引擎标准写法 = player.addShownCards(cards, "visible_xxx")（player.js:1236-1263）：
// 牌留在手牌区、对所有人持续可见；tag **必须**以 visible_ 开头才被引擎当明置处理。
// 旧 lib.threedMingzhi 用 addCardKnower + 自造 faceup_tag，UI 上没有明置呈现，且共享 tag 会让
// 引狼明置的牌被疑絮读出（交叉污染），已废弃——各技能用各自的 visible_ tag。
// 据土（threed_jutu）明置 tag：maxHandcard / cardname / 疑絮的「明置牌」都只认它。
lib.threedJutuTag = "visible_threed_jutu";
lib.threedLiuzhangRevealed = function (player, type) {
	return player
		.getCards("h")
		.filter((card) => card.hasGaintag(lib.threedJutuTag))
		.filter((card) => (type ? get.type2(card, player) === type : true));
};
// 引狼（threed_yinlang）明置 tag 与「引狼」牌 tag：
//   · 明置 = addShownCards(cards, "visible_threed_yinlang")；
//   · 「引狼」牌 tag（eternal_ 跨区域保留）标记「此【杀】被使用时，使用者可令引狼拥有者成为额外目标」。
lib.threedYinlangFaceup = "visible_threed_yinlang";
lib.threedYinlangTag = "eternal_threed_yinlang";
// 判断「本次使用的牌」是否带引狼 tag：虚拟牌看底牌 cards，实体牌看自身（同 threedWuwangHit 口径）。
lib.threedYinlangHit = function (event) {
	const has = (card) => card?.hasGaintag?.(lib.threedYinlangTag);
	if (Array.isArray(event?.cards) && event.cards.some(has)) return true;
	if (Array.isArray(event?.card?.cards) && event.card.cards.some(has)) return true;
	return has(event?.card) && get.itemtype(event.card) == "card";
};
lib.threedYinlangPhase = function (event) {
	const phase = event?.getParent ? event.getParent("phase") : null;
	return phase && phase.name === "phase" ? phase : null;
};
lib.threedYinlangPool = function (phase) {
	if (!phase) return [];
	const pool = [];
	game.getGlobalHistory("cardMove", (evt) => {
		if (evt.getParent("phase") !== phase) return;
		for (const card of evt.cards || []) {
			if (get.position(card, true) === "d" && !pool.includes(card)) pool.push(card);
		}
	});
	return pool;
};
lib.threedYinlangTargets = function (player) {
	const targeted = new Set();
	player.getHistory("useCard", (evt) => {
		for (const target of evt.targets || []) targeted.add(target);
	});
	return game.filterPlayer((current) => !targeted.has(current)).sortBySeat();
};

// ===== 3D13J011 蹇硕：分野 / 逝潮 辅助 =====
//
// ── 分队拼点（自建机制，事件名仍是 chooseToCompare 以复用引擎契约）──
// 流程：发起者选一名其他角色（红方）→ 其余角色【同时】选择加入蓝方/红方/不加入 →
//       参与拼点的角色各自选拼点牌（原生 chooseCardOL，type:"compare"）→ 比较两队点数【总值】→
//       总值大的一方**全部**视为拼点赢、另一方**全部**视为输；平局则全员平局。
//
// ── 与原生拼点技能的兼容契约（全部照引擎三个 content 的写法）──
//   · 事件名 chooseToCompare ⇒ loop 自动派发 Before/Begin（gameEvent.js:223-256）；
//     End/After 由本 content 手动派发，最后置 _triggered=4 阻止 loop 重复派发。
//   · event.player（发起者）/ event.target（被拼点者）/ event.targets（其余参与者）
//     ⇒ 原生技能靠这三个字段判断「我是否参与」（酣战 refresh.js:10061、旧酣鱼 sp.js:5300）。
//   · 选牌用 player.chooseCardOL(list, "请选择拼点牌", true, position)
//     .set("small").set("filterCard").set("type","compare").set("ai").set("source")
//     ⇒ `.set("type","compare")` 是天辩（enable:"chooseCard" + filter(event.type=="compare")，
//     yijiang.js:3120）能开窗的前提。
//   · 消费 event.fixedResult[playerid]（酣战 refresh.js:10092）与
//     result[i].skill + lib.skill[skill].onCompare(player)（天辩 yijiang.js:3123、御鬼 key.js:9777）。
//   · 牌去向：game.loseAsync({lose_list}).setContent("chooseToCompareLose") → 扣置到处理区，
//     结算后由 orderingDiscard 进弃牌堆（content.js:5992-6001 / 11040-11049）。
//   · 派发 compareCardShowBefore → compare（逐个）→ compareFixing（逐个）：
//     逐个派发时 `delete event.player`（同 Meanwhile content.js:6130），避免发起者重复触发。
//
// ── 为什么「每个参与者各派发一次 chooseToCompareAfter」（B 方案）──
//   胜方是多人，但原生技能用 `result.winner === me` / `[event.player, event.target].some(c => c == me)`
//   判断输赢与参与。复用**同一个事件对象**、临时改写成「该参与者视角」再 trigger，能让：
//     · 心纵（mobile.js:26522，content 摸牌、非幂等）只在本人那一次命中 ⇒ 只摸 1 次；
//     · 战识_draw（newjiang.js:465，`event == arr[0]`）与 tw.js:12940（`evt === trigger`）
//       这类靠**事件对象引用**匹配的技能仍然成立（新建 N 个事件则引用断裂、这些技能失效）；
//     · 御鬼/刺夕/酣战_gain/晋纵识/psyaozhuo（content 均为「获得弃牌堆里的拼点牌」）天然幂等。
lib.threedFenyieSidesLabel = function (side) {
	return side === "blue" ? "蓝方" : "红方";
};
// 分野的【杀】：视为使用、无距离限制、不计入使用次数（useCard 第 4 参 false ⇒ addCount=false）。
lib.threedFenyieSha = function (player, target) {
	const sha = get.autoViewAs({ name: "sha", isCard: true }, []);
	return player.useCard(sha, [], target, false);
};
// 分队拼点的发起入口：选队 → 建拼点事件。返回 { winners, losers, tie, sides } 或 null（取消）。
lib.threedFenyieCompare = async function (player, target) {
	if (!player?.isIn() || !target?.isIn()) return null;
	const blue = [player];
	const red = [target];
	// ① 选队：其余角色【同时】选择（chooseAnyOL：人类并发等待、AI 随后依次执行，game/index.js:9812）
	const others = game
		.filterPlayer((current) => current !== player && current !== target && current.isIn() && current.countCards("h") > 0)
		.sortBySeat();
	if (others.length) {
		const map = await game
			.chooseAnyOL(
				others,
				(current, eventId) => {
					const dialog = ui.create.dialog("分野：选择加入哪一方并扣置一张手牌作为拼点牌");
					dialog.add(
						`<div class="text center"><span style="color:#3b82f6">■ 蓝方</span>（发起拼点者）：${get.translation(player)}</div>`
					);
					dialog.add(
						`<div class="text center"><span style="color:#ef4444">■ 红方</span>（被拼点者）：${get.translation(target)}</div>`
					);
					const next = current.chooseControl("加入蓝方", "加入红方", "不加入");
					next.set("dialog", dialog);
					next.set("id", eventId);
					next.set("_global_waiting", true);
					next.set("ai", () => {
						const me = get.player();
						if (get.attitude(me, player) > 0) return 0;
						if (get.attitude(me, target) > 0) return 1;
						return 2;
					});
					return next;
				},
				[]
			)
			.forResult();
		for (const current of others) {
			if (!current.isIn()) continue;
			const control = map?.get?.(current)?.control;
			if (control === "加入蓝方") blue.push(current);
			else if (control === "加入红方") red.push(current);
		}
	}
	// ② 建拼点事件（事件名必须是 chooseToCompare，loop 才会自动派发 Before/Begin）
	const evt = game.createEvent("chooseToCompare");
	evt.player = player;
	evt.target = target;
	evt.targets = [...blue, ...red].filter((current) => current !== player);
	evt.threed_fenyie_sides = { blue, red };
	evt.filterCard ??= lib.filter.all;
	evt.ai ??= (card) => get.number(card) - get.value(card, get.player()) * 0.4;
	evt.setContent(lib.threedFenyieCompareContent);
	await evt;
	const outcome = evt.threed_fenyie_outcome;
	if (!outcome) return null;
	return outcome;
};
// 分队拼点 content（写成函数形式，setContent 会走 compiler.compile；只读 lib / event / player）
lib.threedFenyieCompareContent = async function (event, trigger, player) {
	const sides = event.threed_fenyie_sides;
	if (!sides) {
		event.result = { cancelled: true, bool: false };
		return;
	}
	const target = event.target;
	const participants = [...sides.blue, ...sides.red].filter((current) => current?.isIn());
	if (!participants.includes(player) || !participants.includes(target)) {
		event.result = { cancelled: true, bool: false };
		return;
	}
	game.log(player, "对", target, "发起了分队拼点");
	// ── 选牌（原生契约；type:"compare" 让天辩等 chooseCard 技能能开窗）──
	event.list = participants.filter((current) => !event.fixedResult?.[current.playerid]);
	let results = [];
	if (event.list.length) {
		const chooseEvt = player
			.chooseCardOL(event.list, "请选择拼点牌", true, event.position)
			.set("small", event.small)
			.set("filterCard", event.filterCard)
			.set("type", "compare")
			.set("ai", event.ai)
			.set("source", player);
		chooseEvt.aiCard = (current) => {
			const hs = current.getCards("h").slice();
			const event2 = _status.event;
			const aiFn = typeof event2?.ai === "function" ? event2.ai : (c) => get.number(c) - get.value(c, current) * 0.4;
			event2.player = current;
			hs.sort((a, b) => aiFn(b) - aiFn(a));
			delete event2.player;
			return { bool: true, cards: [hs[0]] };
		};
		await chooseEvt;
		results = chooseEvt.result || [];
	}
	// ── 消费：fixedResult 优先，其次 onCompare 替换拼点牌 ──
	const lose_list = [];
	const cardMap = new Map();
	for (const current of participants) {
		let cards = [];
		if (event.fixedResult?.[current.playerid]) {
			cards = [event.fixedResult[current.playerid]];
		} else {
			const index = event.list.indexOf(current);
			const r = results[index];
			if (r?.skill && lib.skill[r.skill]?.onCompare) {
				current.logSkill(r.skill);
				r.cards = lib.skill[r.skill].onCompare(current);
			}
			cards = r?.cards || [];
		}
		cards = (cards || []).filter((card) => get.itemtype(card) == "card");
		if (cards.length) {
			lose_list.push([current, cards]);
			cardMap.set(current, cards[0]);
		}
	}
	if (!cardMap.size) {
		event.result = { cancelled: true, bool: false };
		return;
	}
	// ── 牌扣置到处理区（结算后由 orderingDiscard 进弃牌堆）──
	await game.loseAsync({ lose_list }).setContent("chooseToCompareLose");
	event.lose_list = lose_list;
	event.cards = lose_list.map((i) => i[1][0]);
	event.getNum = (card) => {
		for (const i of event.lose_list) {
			if (i[1].includes && i[1].includes(card)) return get.number(card, i[0]);
		}
		return get.number(card, false);
	};
	await event.trigger("compareCardShowBefore");
	// ── 逐个派发 compare（发起者那次 target=null；其余 delete event.player，避免发起者重复触发）──
	const nums = new Map();
	event.card1 = cardMap.get(player);
	event.num1 = event.getNum(event.card1);
	event.card2 = cardMap.get(target);
	event.num2 = event.getNum(event.card2);
	event.target = null;
	await event.trigger("compare");
	nums.set(player, event.num1);
	const rest = participants.filter((current) => current !== player);
	for (const current of rest) {
		event.target = current;
		event.card2 = cardMap.get(current);
		event.num2 = event.getNum(event.card2);
		delete event.player;
		await event.trigger("compare");
		nums.set(current, event.num2);
	}
	event.player = player;
	event.target = target;
	event.card2 = cardMap.get(target);
	event.num2 = nums.get(target);
	// ── 逐个派发 compareFixing（技能可再改点数）──
	event.target = null;
	await event.trigger("compareFixing");
	nums.set(player, event.num1);
	for (const current of rest) {
		event.target = current;
		event.card2 = cardMap.get(current);
		event.num2 = nums.get(current);
		delete event.player;
		await event.trigger("compareFixing");
		nums.set(current, event.num2);
	}
	event.player = player;
	event.target = target;
	event.card2 = cardMap.get(target);
	event.num2 = nums.get(target);
	// ── 比较两队点数【总值】──
	const sumOf = (list) => list.reduce((sum, current) => sum + (nums.get(current) || 0), 0);
	const sumBlue = sumOf(sides.blue);
	const sumRed = sumOf(sides.red);
	const tie = sumBlue === sumRed;
	const winSide = tie ? null : sumBlue > sumRed ? sides.blue : sides.red;
	const loseSide = tie ? null : sumBlue > sumRed ? sides.red : sides.blue;
	const winners = (winSide || []).filter((current) => current.isIn());
	const losers = (loseSide || []).filter((current) => current.isIn());
	game.log(
		player,
		`的分队拼点：蓝方总值`,
		"#y" + sumBlue,
		"，红方总值",
		"#y" + sumRed,
		tie ? "，平局" : `，${lib.threedFenyieSidesLabel(sumBlue > sumRed ? "blue" : "red")}胜`
	);
	// ── result：兼容字段（单挑结构）+ 分队字段 ──
	event.result = {
		player: event.card1,
		target: event.card2,
		num1: nums.get(player),
		num2: nums.get(target),
		bool: !tie && sumBlue > sumRed,
		winner: winners[0] || null,
		winners: winners.slice(),
		losers: losers.slice(),
		tie,
		targets: rest.slice(),
		sides: {
			blue: { members: sides.blue.slice(), nums: sides.blue.map((current) => nums.get(current) || 0), sum: sumBlue },
			red: { members: sides.red.slice(), nums: sides.red.map((current) => nums.get(current) || 0), sum: sumRed },
		},
	};
	event.threed_fenyie_outcome = { winners, losers, tie, sides: event.result.sides };
	// ── 结算展示：两队分区 + 各自的拼点牌 + 总值 ──
	const dialog = ui.create.dialog("分野：分队拼点结算");
	dialog.add(
		`<div class="text center"><span style="color:#3b82f6">■ 蓝方</span>（总值 <b>${sumBlue}</b>）：${sides.blue
			.map((current) => get.translation(current))
			.join("、")}</div>`
	);
	const blueCards = sides.blue.map((current) => cardMap.get(current)).filter(Boolean);
	if (blueCards.length) dialog.add(blueCards);
	dialog.add(
		`<div class="text center"><span style="color:#ef4444">■ 红方</span>（总值 <b>${sumRed}</b>）：${sides.red
			.map((current) => get.translation(current))
			.join("、")}</div>`
	);
	const redCards = sides.red.map((current) => cardMap.get(current)).filter(Boolean);
	if (redCards.length) dialog.add(redCards);
	dialog.open();
	await game.delayx(2);
	dialog.close();
	// ── 派发 End 一次 + After 每人一次（B 方案：复用同一事件对象，临时改写成该参与者视角）──
	await event.trigger("chooseToCompareEnd");
	const saved = {
		player: event.player,
		target: event.target,
		targets: event.targets,
		winner: event.winner,
		result: event.result,
	};
	for (const current of participants) {
		if (!current.isIn()) continue;
		const inWin = winners.includes(current);
		const rival = (inWin ? losers : winners)[0] || (current === player ? target : player);
		event.player = current;
		event.target = rival;
		event.targets = [current, rival].filter(Boolean);
		event.winner = tie ? null : inWin ? current : rival;
		event.result = {
			...saved.result,
			player: cardMap.get(current) || null,
			target: cardMap.get(rival) || null,
			num1: nums.get(current) || 0,
			num2: nums.get(rival) || 0,
			bool: !tie && inWin,
			winner: tie ? null : inWin ? current : rival,
		};
		await event.trigger("chooseToCompareAfter");
	}
	Object.assign(event, saved);
	// 阻止 loop 再自动派发 End/After（gameEvent.js:243-254：_triggered===4 时直接 return）
	event._triggered = 4;
};

// ============================================================================
// 3D15J003 徐邈（魏 · 3体力 · 丹景青山 · 设计：舆人）
//
// 技能：
// 【绘骨】每回合限一次，当你处于【酒】状态时，你可以视为使用本回合进入弃牌堆的一张即时牌。
// 【清贤】当你不因"清贤"执行下述任一项后，你可以执行其一邻项（首尾项相连）：
//         1、进入【酒】状态；2、使用一张牌；3、脱离【酒】状态；4、摸一张牌。
//
// 一人一文件：只放本武将的两个技能对象与模块级辅助（一律挂 lib，AGENTS R26）。
// 技能对象内联写，不用 `const threed_xxx = ...` + 简写（合并进 threed.js 时会 TDZ）。
// 本扩无引擎注入，game/get/lib/ui/_status 只来自上方 import（AGENTS R24）。
// ============================================================================
// ----------------------------------------------------------------------------
// 公共概念（原生取证）
// ----------------------------------------------------------------------------
// · 「【酒】状态」= 引擎临时技能 "jiu" + player.storage.jiu：
//     card/extra.js:94-110 使用【酒】时 `target.storage.jiu += baseDamage` 并
//     `game.broadcastAll(... target2.addSkill("jiu") ...)`；
//     card/extra.js:1026-1044 jiu.trigger(useCard1) 把 storage.jiu 加到【杀】的 baseDamage；
//     card/extra.js:1048-1059 jiu.onremove 清 node.jiu 并 delete storage.jiu；
//     card/extra.js:1080-1092 jiu2（player useCardAfter 使用【杀】/ global phaseAfter 回合结束）
//     `game.broadcastAll(player2 => player2.removeSkill("jiu"))` 即「脱离【酒】状态」。
//   ⇒ 处于【酒】状态 == player.hasSkill("jiu")（本扩 threed.js 阮籍【吟翎】同口径）。
//   ⇒ 引擎里 addSkill/removeSkill 不发技能事件（filterTrigger 只认 game.trigger 的事件名），
//     所以「进入/脱离酒状态」只能按 jiu 的生命周期观测：本文件在 useCardAfter / gainAfter /
//     global phaseAfter 三个观测点上用 storage 快照比对 hasSkill("jiu")。
// · 「即时牌」= get.type(card, null, false) ∈ {"basic","trick"}（延时锦囊是 "delay"、
//   装备是 "equip"，天然排除；同 13J 阮籍【吟翎】口径）。
// · 「本回合进入弃牌堆的牌」= get.discarded()（noname/get/index.js:1027-1035，
//   按本回合 globalHistory 的 cardsDiscard / position==discardPile 聚合），再 filterInD("d")
//   要求仍在弃牌堆（原生 stdzhiyan sixiang.js:3239、olleiluan sp.js:14265、chuiti sp.js:29544 同口径）。
// · 「视为使用」= 凭空印牌（无素材）：chooseButton + backup{filterCard:()=>false, selectCard:-1,
//   viewAs}，原生 pot_liezhi character/bingshi.js:3086-3155 同款骨架；
//   运行时牌面 + 无 respond 标签 ⇒ 必须自带 hiddenCard（印牌类技能标准 §0.2 F2）。
// ----------------------------------------------------------------------------
// 绘骨：候选牌与虚拟牌
// ----------------------------------------------------------------------------
lib.threedHuiguCards = function () {
	return get
		.discarded()
		.filterInD("d")
		.unique()
		.filter((card) => {
			const type = get.type(card, null, false);
			return type === "basic" || type === "trick";
		});
};
lib.threedHuiguVCard = function (card) {
	const info = { name: get.name(card, false), isCard: true };
	const nature = get.nature(card, false);
	if (nature) info.nature = nature;
	return new lib.element.VCard(info);
};
// ----------------------------------------------------------------------------
// 清贤：四项的文本 / 邻项 / 观测
// ----------------------------------------------------------------------------
lib.threedQingxianText = {
	1: "进入【酒】状态",
	2: "使用一张牌",
	3: "脱离【酒】状态",
	4: "摸一张牌",
};
// 邻项（首尾项相连）：1↔2、2↔3、3↔4、4↔1
lib.threedQingxianAdjacent = {
	1: [2, 4],
	2: [1, 3],
	3: [2, 4],
	4: [3, 1],
};
// 当前可执行的邻项：
//   1「进入【酒】状态」只在不处于【酒】状态时可执行（否则是空操作，且引擎 storage.jiu 会叠加层数，
//     与「酒不叠加」的牌面规则冲突）；3「脱离【酒】状态」只在处于【酒】状态时可执行。
lib.threedQingxianOptions = function (item, player) {
	const drunk = !!player.hasSkill("jiu");
	return (lib.threedQingxianAdjacent[item] || []).filter((i) => {
		if (i === 1) return !drunk;
		if (i === 3) return drunk;
		return true;
	});
};
// 本事件里「不因清贤」执行了哪些项（纯函数，不写 storage：filter 可能被 filterTrigger 多次调用）。
//   进入/脱离 = 与上次观测快照比对 hasSkill("jiu")；
//   使用一张牌 = 自己的 useCard（打出走 respond，不在此列）；
//   摸一张牌   = gain 且直接父事件是 draw（原生 mobile.js:7756 同判法）。
lib.threedQingxianItems = function (event, player) {
	if (!player || typeof player.isIn !== "function" || !player.isIn()) return [];
	if (player.storage && player.storage.threed_qingxian_busy) return [];
	const cur = !!player.hasSkill("jiu");
	const saved = player.storage && player.storage.threed_qingxian_jiu;
	const prev = typeof saved === "boolean" ? saved : cur;
	const items = [];
	if (cur !== prev) items.push(cur ? 1 : 3);
	const name = event && event.name;
	if (name === "useCard") {
		items.push(2);
	} else if (name === "gain") {
		// 直接父事件是 draw 且**恰好摸 1 张**（用户实锤：摸 2 张不该触发④）；
		// 张数读 draw 事件自身的 num（player.draw(n) 一次事件摸 n 张）
		const parent = typeof event.getParent === "function" ? event.getParent() : null;
		if (parent && parent.name === "draw" && parent.num === 1) items.push(4);
	}
	items.sort((a, b) => a - b);
	return items;
};
// 各邻项对 AI 的估值（同步、纯；供 cost 的 chooseControl.ai 使用）
lib.threedQingxianAIValues = function (player) {
	const selfPhase = !!player && _status.currentPhase === player;
	const hasUsableCard =
		!!player &&
		player.hasCard((c) => player.hasUseTarget(c) && player.getUseValue(c) > 0, "hs");
	const needHuiguJiu =
		!!player &&
		player.hasSkill("threed_huigu") &&
		!player.hasSkill("threed_huigu_used") &&
		lib.threedHuiguCards().length > 0;
	return {
		"摸一张牌": 1,
		"进入【酒】状态": selfPhase || needHuiguJiu ? (needHuiguJiu ? 1.8 : 0.75) : 0.1,
		"使用一张牌": hasUsableCard ? (selfPhase ? 0.45 : 1.3) : 0,
		// 脱离【酒】会白丢酒的伤害加成，AI 不值当
		"脱离【酒】状态": 0,
	};
};
// 进入【酒】状态（照 card/extra.js:99-108 + 本扩 xiaobai.js:1134-1146 的写法补特效）
lib.threedQingxianEnterJiu = function (player) {
	if (!player || typeof player.isIn !== "function" || !player.isIn()) return;
	if (player.hasSkill("jiu")) return;
	player.storage.jiu = (player.storage.jiu || 0) + 1;
	game.addVideo("jiuNode", player, true);
	game.broadcastAll((player2) => {
		player2.addSkill("jiu");
		if (!player2.node.jiu && lib.config.jiu_effect) {
			player2.node.jiu = ui.create.div(".playerjiu", player2.node.avatar);
			player2.node.jiu2 = ui.create.div(".playerjiu", player2.node.avatar2);
		}
	}, player);
	game.log(player, "执行清贤：进入【酒】状态");
};
// 脱离【酒】状态（jiu.onremove 会清 node.jiu / storage.jiu，card/extra.js:1048-1059）
lib.threedQingxianLeaveJiu = function (player) {
	if (!player || !player.hasSkill("jiu")) return;
	game.addVideo("jiuNode", player, false);
	game.broadcastAll((player2) => player2.removeSkill("jiu"), player);
	game.log(player, "执行清贤：脱离【酒】状态");
};
// 执行一项
lib.threedQingxianPerform = async function (item, player) {
	if (!player || typeof player.isIn !== "function" || !player.isIn()) return;
	if (item === 1) {
		lib.threedQingxianEnterJiu(player);
		return;
	}
	if (item === 3) {
		lib.threedQingxianLeaveJiu(player);
		return;
	}
	if (item === 4) {
		game.log(player, "执行清贤：摸一张牌");
		await player.draw(1);
		return;
	}
	if (item === 2) {
		// 「使用一张牌」= 正常的使用窗（合法性、次数、距离全交引擎，可取消）
		await player.chooseToUse("清贤：你可以使用一张牌");
	}
};

// ============================================================================
// 3D15J007 徐琨（吴 · 4/4 · 苇舟逆浪 · 设计：猪）
//   技能：threed_ninglan（凝澜）、threed_jitun（击湍）
//
// 独立临时文件（不修改 threed.js / character/* / translate/* / package.js）。
// 所有模块级辅助挂 lib，技能对象内联于 export const skills，兼容 StepCompiler 与合并。
//
// ── 取证 ──
// ①「冰冻伤害」= 冰属性伤害：引擎 lib.nature 里有 "ice"（noname/library/index.js:13113-13119），
//   原生用 event.hasNature("ice") 认（jsrgninghan character/jsrg.js:5343），文案写作「冰冻伤害」
//   （同处 13720 的 _info）。判伤用 get.damageEffect(t, src, viewer, "ice")。
// ②「弃牌效果」= 冰属性伤害自带的【冰冻】规则技 lib.card.sha.global:"icesha_skill"
//   （card/standard.js:103 / 3249-3256）：`防止即将造成的伤害，改为依次弃置其两张牌`
//   （译名 card/standard.js:4493）。它挂在 sha 牌的 global 上，牌局里只要有【杀】就全局生效
//   （noname/library/element/card.js:299-307：createCard 时 addGlobalSkill），触发口径是
//   `source: damageBegin3` + `event.hasNature("ice") && event.notLink() && 目标有 he 牌`，
//   所以「分配1点冰冻伤害」天然会弹这条“伤害还是弃牌”的选择；强制分支按同款实现（防止伤害+弃两张）。
// ③「【随机应变】」牌 id = `suijiyingbian`（card/yingbian.js:4，译名 :825）；其牌面由全局技
//   `suijiyingbian_skill`（card/yingbian.js:390-425）通过 mod.cardname/cardnature 改成
//   `player.storage.suijiyingbian`（本回合使用的上一张基本牌/普通锦囊），phaseBeginStart 清空。
//   ⇒ 本技能读同一处 storage（同源原则），避免“描述说随机应变、实际用了别的牌”。
// ④「无法被响应」= 无懈不能被无懈：lib.card._wuxie 的 filter 首行认
//   `event.card.storage?.nowuxie`（card/standard.js:3957），命中即不开“无懈的无懈”窗口。
//   故印出的虚拟【无懈可击】把 nowuxie 写进 storage。
// ⑤ 无懈窗入口：chooseToUse + type === "wuxie"（响应与抵消.md §1）；静态 viewAs.name === "wuxie"
//   是 hasWuxie 预检唯一认的形态（player.js:13490 附近），无素材三件套见印牌类技能标准 §1。
// ============================================================================
// 【随机应变】视为的牌名/属性：与 suijiyingbian_skill 读同一处 storage；
// 牌堆未启用应变包（全局技未注册）时，按“本回合使用的上一张基本牌/普通锦囊”兜底。
lib.threedJitunSuijiName = (player) => {
	if (!player) return null;
	const stored = player.storage?.suijiyingbian;
	if (typeof stored == "string" && lib.card[stored]) {
		return { name: stored, nature: player.storage?.suijiyingbian_nature };
	}
	let last = null;
	for (const evt of player.getAllHistory("useCard", () => true).concat(player.getAllHistory("respond", () => true))) {
		// 仅看本回合
	}
	const turnEvents = [];
	for (const evt of player.getHistory("useCard")) {
		if (!evt?.card) continue;
		const type = get.type(evt.card);
		if (type === "basic" || type === "trick") turnEvents.push({ id: evt.id || 0, card: evt.card });
	}
	for (const evt of player.getHistory("respond")) {
		if (!evt?.card) continue;
		const type = get.type(evt.card);
		if (type === "basic" || type === "trick") turnEvents.push({ id: evt.id || 0, card: evt.card });
	}
	turnEvents.sort((a, b) => a.id - b.id);
	last = turnEvents.length ? turnEvents[turnEvents.length - 1].card : null;
	if (last && lib.card[last.name]) return { name: last.name, nature: get.nature(last) };
	return null;
};

// ============================================================================
// 3D15J008 张布（吴 / 4 体力 / 称号：寒鸟失秋 / 设计：abeeabee）
//
// 一名一文件：本文件只放张布的两个技能对象（threed_anquan 按权、threed_renbian 刃变）。
// 合并进 threed.js 时把 `export const skills = { … }` 里这两个对象原样插到 `export const skills = {` 之后即可：
//   · 技能对象全部内联，**没有任何模块级局部依赖**（共用逻辑挂成技能对象上的 $xxx 方法，合并后仍可从 lib.skill 取到）；
//   · 文件头唯一的 import 与 threed.js 一致。
// ============================================================================
//
// ── 概念取证：「暗置于你的各一张手牌下」在引擎里怎么落地 ─────────────────────
//   · 引擎没有「牌下压牌」的区域，原生把「扣置/暗置」的牌放角色的**特殊区**（position "s"）：
//     get/index.js:3789-3791 —— parentNode 是 handcards 且牌带 glows 类 ⇒ 位置 "s"。
//     这类牌显示在持有者手牌区里、不计入手牌数，但持有者“如手牌般”可用（见下）。
//   · 放入方式：player.loseToSpecial(cards, tag, target)（player.js:2431-2448）
//       = loseAsync({player, cards, tag, toStorage:true, target})
//         → player.lose(cards, ui.special) → target.directgains(cards2, null, tag)
//       （directgains：player.js:8191-8245，加 gaintag + glows 并塞进手牌节点）。
//     原生同款：asara_shelu「影」key.js:5207 `target.loseToSpecial(cards22, "asara_yingwei", player)`；
//               gnjinfan「铃」newjiang.js:6768 `player.loseToSpecial(event.cards, "gnjinfan")`。
//   · 「如手牌般使用或打出」是特殊区的天然性质：chooseToUse/chooseToRespond 默认 position 为 "hs"
//     （player.js:5684-5686 / 5716 起），而 getCards("hs") 含 "s"（player.js:5093-5160）。
//     因此牌进了 "s" 区就自动能当手牌用；gnjinfan 用 mod.cardEnabled2 在“技能不在”时关掉这种可用性
//     （newjiang.js:6849-6861 的 gnjinfan_nouse）——本文件对〖刃变〗照抄这一手。
//   · 归还/获得：直接 target.gain(cards, "gain2")；gain 会先把牌从原持有者的 "s" 区 lose 掉再
//     directgain（content.js:10400-10440），不需要另造 API。
//   · 「重铸」：player.recast(cards)（player.js:1582-1621），默认 lose 到弃牌堆 + 摸等量牌。
//     原生用例：clan.js:1066 / huicui.js:10915 / bingshi.js:5403 都是 `await player.recast(cards)`。
//   · 【毒】的牌 id = "du"（card/yongjian.js:7-26，type basic，global 里挂 g_du / g_du_give）。
//     注意：g_du 的①是「正面向上离开手牌区 ⇒ 失去 1 点体力」（card/yongjian.js:566-604），
//     所以“当【毒】重铸”**不能**真的把牌改成 du（那样重铸会先扣血），见下面刃变②的边界说明。
//
// ── 按权 七问 ───────────────────────────────────────────────────────────────
//   谁   = 张布：从一名其他角色（target）手里取至多三张手牌，再选自己的若干张手牌当“底牌”。
//   何时 = 弃牌阶段开始时 ⇒ player:"phaseDiscardBegin"（gnjinfan 同一时机：newjiang.js:6728。
//          R15：阶段开始是 phaseDiscardBegin，phaseEnd 是整回合结束）。
//   条件 = 自己至少一张手牌（要有底牌压），场上至少一名其他角色有手牌。
//   代价 = 无（牌最终要还，取来只是“借”）。
//   效果 = target 的至多三张手牌 → 张布的特殊区（gaintag threed_anquan），每张压在自己一张手牌下，称为“柄”。
//   持续 = ①张布失去“柄之上的那张手牌”后 ⇒ 所有“柄”交给该角色；
//          ②下次发动〖按权〗时先还清旧“柄”再取新的。
//          注：描述写的是「将所有“柄”交给该角色」（不是“其上的柄”）⇒ 任一张底牌离手就把全部“柄”归还。
//   边界 = “至多三张”= 1~3 张，且 ≤ min(目标手牌数, 自己手牌数)（一张底牌只能压一张柄）；
//          任一选择可取消 = 不发动；cost 选完到 content 之间目标手牌可能变动 ⇒ 用 cardid 重新核一遍。
//
// ── 刃变 七问 ───────────────────────────────────────────────────────────────
//   谁   = 张布：使用/打出的牌若是“底牌”，可获得其下的“柄”；“柄”本身可如手牌般使用/打出。
//   何时 = ①使用或打出一张牌时 ⇒ player:["useCard","respond"]；
//          ②“然后”用掉一张“柄”之后 ⇒ player:["useCardAfter","respondAfter"]。
//   条件 = ①该牌在“柄”映射里且其下还有“柄”；②用掉的实体牌本身是“柄”（刃变②）。
//   代价 = ①无（“可”）；②使用“柄”后须把对应手牌当【毒】重铸（无“可”字 ⇒ 锁定）。
//   效果 = ①获得该柄（进手牌）；②重铸对应手牌（置入弃牌堆 + 摸一张），日志按描述写成“当【毒】重铸”。
//   持续 = 立即。
//   边界 = 用掉底牌时，其余“柄”随“失去柄之上的牌”一起归还（见按权）；重铸只动对应手牌，
//          若该手牌已不在手牌区（异常）则跳过重铸。
//
// ── 时序 / 事件归属（本技能最容易写错的地方，先读这段再改代码）────────────────
//   · 使用/打出一张手牌时，实体牌在 useCard / respond 的 **step 0** 就 lose 到 ui.ordering
//     （content.js:9250 / 9258 使用、10308 / 10316 打出，均 set("type","use")）；
//     而 useCard 时机在 step 4（content.js:9322）、respond 时机在末步（content.js:10319）。
//     也就是说「失去柄之上的牌」的 loseAfter **先于** useCard/respond 时机发生。
//   · 所以按权的归还触发必须在 filter 里认出“本次失去的底牌正是当前正在使用/打出的那张”，
//     把处置权交给〖刃变〗（刃变接受 ⇒ 获得该柄；拒绝 ⇒ 仍执行归还）。
//     归因写法：trigger.getParent("useCard") / trigger.getParent("respond")（未命中返回 {}，必须核 .name；
//     原生同款：onlyOL.js:8984 evt.getParent() == event.getParent("useCard")、chashui.js:11234）。
//   · 刃变②里重铸对应手牌 ⇒ 那张底牌离手 ⇒ 按权的归还触发照常执行（重铸的 lose 里 parent 链上虽然有
//     useCard，但失去的牌不是 useCard.cards 里的牌 ⇒ 不会被当成“正在使用”而跳过）。
//   · 归属解析：storage 里只存 playerid，取人用 game.playerMap / lib.playerOL（sp.js:6723 同款）。
//
// ── 呈现 / AI ───────────────────────────────────────────────────────────────
//   · “柄”是常驻可视状态 ⇒ mark:true + marktext "柄" + intro（只显示张数，不泄露暗置牌面）。
//   · AI：按权 = 选人多牌多的敌人（-态度×手牌数）、柄随机取（暗置，不许偷看）、底牌选价值最低的；
//         刃变① = 能白拿牌就发动（chooseBool ai 恒 true）。全部同步、纯、无副作用。
// ============================================================================

// ===== 3D13J012 管宁：游学 / 承经 辅助 =====
lib.threedYouxueDistance = function (from, to, total) {
	if (!total || total <= 1) return 0;
	const diff = Math.abs(from - to) % total;
	return Math.min(diff, total - diff);
};
lib.threedYouxueSeat = function (player) {
	const total = game.players.length;
	const seat = player?.storage?.threed_youxue_seat;
	if (!total || typeof seat !== "number" || seat < 1) return null;
	return Math.min(seat, total);
};
lib.threedYouxueUpper = function (player) {
	const seat = lib.threedYouxueSeat(player);
	if (seat == null) return null;
	const total = game.players.length;
	return game.players[(seat - 1 + total - 1) % total] || null;
};
lib.threedYouxueLower = function (player) {
	const seat = lib.threedYouxueSeat(player);
	if (seat == null) return null;
	const total = game.players.length;
	return game.players[(seat - 1 + 1) % total] || null;
};
lib.threedChengjingLastCards = function (upper) {
	if (!upper) return [];
	const rounds = _status.globalHistory || [];
	for (let i = rounds.length - 1; i >= 0; i--) {
		const events = (rounds[i]?.useCard || []).filter((evt) => {
			if (evt.player !== upper || !evt.card) return false;
			const ph = evt.getParent?.("phase");
			return ph && ph.name === "phase" && ph.player === upper;
		});
		if (!events.length) continue;
		const lastPhase = events[events.length - 1].getParent("phase");
		const same = events.filter((evt) => evt.getParent("phase") === lastPhase);
		const cards = [];
		const seen = new Set();
		for (const evt of same) {
			const card = evt.card;
			const type = get.type(card, null, false);
			if (type !== "basic" && type !== "trick") continue;
			const name = get.name(card, false);
			const nature = get.nature(card);
			const key = `${name}|${nature || ""}`;
			if (seen.has(key)) continue;
			seen.add(key);
			cards.push(card);
		}
		if (cards.length) return cards;
	}
	return [];
};

// 揽娇：血位全表面板 —— **表格布局**（不用 flex/定宽列，任何弹窗宽度下都不会重叠；同一条 HTML 同时用于
//   自建 dialog 与 mark info.content 兜底渲染）。阳＝左侧（hp-1 血位）、阴＝右侧（hp+1 血位）、
//   身下＝当前体力值血位（献艳可与此牌交换）。
console.log("[threed] 揽娇血位面板 v4 已加载（自建弹窗 + 表格布局 + 点名字看技能）");
lib.threedLanjiaoPanel = function (player) {
	const map = (player && player.storage.threed_lanjiao_map) || {};
	const state = !!(player && player.storage.threed_lanjiao);
	const hp = player ? player.hp : 0;
	const maxHp = player ? player.maxHp : 5;
	const grant = (player && player.storage.threed_lanjiao_grant) || {};
	const grantPos = typeof grant.pos == "number" ? grant.pos : -1;
	let rows = "";
	for (let i = maxHp; i >= 1; i--) {
		const id = map[i];
		const valid = id && get.character(id);
		const name = valid ? get.translation(id) : "（无武将牌）";
		const isGrant = i == grantPos && !!grant.id;
		const isBody = i == hp;
		const tags = [];
		if (isGrant) tags.push('<span style="color:#7fdc8f;">当前</span>');
		if (isBody) tags.push('<span style="color:#e8c060;">身下</span>');
		const bg = isGrant ? "background:rgba(46,160,67,0.22);" : isBody ? "background:rgba(218,165,32,0.16);" : "";
		rows +=
			`<tr style="${bg}">` +
			`<td style="width:46px;color:#aaa;white-space:nowrap;padding:1px 3px;">${i}血位</td>` +
			`<td${valid ? ` data-threed-general="${id}" style="padding:1px 3px;text-align:left;word-break:break-all;cursor:pointer;color:#cfe9ff;text-decoration:underline;"` : ` style="padding:1px 3px;text-align:left;word-break:break-all;"`}>${name}</td>` +
			`<td style="white-space:nowrap;padding:1px 3px;font-size:11px;">${tags.join(" ")}</td>` +
			`</tr>`;
	}
	let skillsLine = "";
	if (grant.id && get.character(grant.id)) {
		const list = (lib.character[grant.id][3] || []).map((s) => `【${get.translation(s)}】`).join("");
		skillsLine = `<div style="text-align:left;font-size:12px;color:#8fd18f;padding:3px 1px 1px;">视为拥有：${list || "（无技能）"}</div>`;
	}
	return (
		`<div style="text-align:left;font-size:12px;">` +
		`<div style="text-align:center;font-weight:bold;padding-bottom:2px;">当前转换态：${state ? "阴（右侧）" : "阳（左侧）"}</div>` +
		`<table style="width:100%;border-collapse:collapse;border:1px solid rgba(255,255,255,0.25);">${rows}</table>` +
		skillsLine +
		`<div style="font-size:11px;color:#888;padding-top:3px;line-height:1.4;">点武将名可看技能；阳＝左(hp−1)；阴＝右(hp+1)；身下＝献艳位（面板 v4）</div>` +
		`</div>`
	);
};
// 某武将的技能详情（面板内切换视图用）：名字 + 势力/性别 + 全部技能名与描述
lib.threedLanjiaoGeneralDetail = function (id) {
	const info = get.character(id) || [];
	const skills = (info[3] || []).filter((s) => lib.translate[s + "_info"]);
	let rows = "";
	for (const s of skills) {
		const name = get.translation(s);
		const text = get.skillInfoTranslation(s, null, false);
		rows += `<div style="text-align:left;padding:2px 2px 4px;border-bottom:1px solid rgba(255,255,255,0.08);"><span style="color:#e8c060;">【${name}】</span><span>${text}</span></div>`;
	}
	if (!rows) rows = `<div style="text-align:left;color:#999;padding:4px 2px;">（该武将没有可显示的技能）</div>`;
	const group = info[1] ? get.translation(info[1]) : "";
	const sex = info[0] ? get.translation(info[0]) : "";
	return (
		`<div style="text-align:left;font-size:12px;">` +
		`<div style="text-align:center;font-weight:bold;">${get.translation(id)}</div>` +
		`<div style="text-align:center;font-size:11px;color:#aaa;padding-bottom:3px;">${group}　${sex}</div>` +
		rows +
		`<div data-threed-back class="text center" style="cursor:pointer;color:#8fd18f;padding-top:5px;">← 返回血位表</div>` +
		`</div>`
	);
};
// 面板视图切换：generalId 为空=血位表，否则=该武将技能详情（点武将名进入，点返回回来）
lib.threedLanjiaoRenderPanel = function (dialog, player, generalId) {
	if (!dialog || !dialog.content) return;
	dialog.content.innerHTML = "";
	if (generalId && get.character(generalId)) {
		const node = dialog.add(lib.threedLanjiaoGeneralDetail(generalId));
		const back = node && node.querySelector ? node.querySelector("[data-threed-back]") : null;
		if (back) {
			back.addEventListener(lib.config.touchscreen ? "touchend" : "click", function (e) {
				if (e && e.stopPropagation) e.stopPropagation();
				lib.threedLanjiaoRenderPanel(dialog, player, null);
			});
		}
	} else {
		const node = dialog.add(lib.threedLanjiaoPanel(player));
		if (node && node.addEventListener) {
			node.addEventListener(lib.config.touchscreen ? "touchend" : "click", function (e) {
				const cell = e.target && e.target.closest ? e.target.closest("[data-threed-general]") : null;
				if (!cell) return;
				if (e && e.stopPropagation) e.stopPropagation();
				lib.threedLanjiaoRenderPanel(dialog, player, cell.getAttribute("data-threed-general"));
			});
		}
	}
	// 切换视图后重设高度（初始高度由 placePoppedDialog 设置，内容变化后需同步）
	try {
		const winH = (ui.window && ui.window.offsetHeight) || 720;
		dialog.style.height = Math.min(winH - 20, (dialog.content.scrollHeight || 0) + 8) + "px";
	} catch (e) {}
};
// 揽娇·当前女将 mark 的左键界面：显式设宽（250~344px，随窗口）+ 直接渲染表格式面板
//   （表格布局在任何宽度下都不重叠；上一版的 flex 行卡片在 220px 默认弹窗里会挤爆，已废弃）。
lib.threedLanjiaoCurIntro = function (uiintro, player) {
	if (!uiintro || !player || !player.storage) {
		return;
	}
	try {
		const winWidth = (ui.window && ui.window.offsetWidth) || 1024;
		uiintro.style.width = Math.max(250, Math.min(344, winWidth - 80)) + "px";
		lib.threedLanjiaoRenderPanel(uiintro, player, null);
	} catch (e) {
		console.error("[threed] 揽娇界面渲染失败", e);
		try {
			uiintro.add(`<div style="padding:6px;color:#e88;">揽娇界面渲染失败：${e?.message || e}</div>`);
		} catch (e2) {}
	}
};
// 揽娇血位面板：**独立弹窗**（不再依赖 get.nodeintro 的 hook 链）。
//   背景：nodeintro 的 info.mark/_customintro 分支在装了十周年UI等换皮扩展时会被绕过/改序（十周年UI 把 mark
//   容器换成 .dui-marks 并覆写 ui.click.card/intro/markSkillCharacter 全家），第三方 nodeintro 包装（活动武将）
//   也会插队——靠 hook 不可靠。改为确定性方案：给 mark 节点设 `_nointro = true` 让 nodeintro 首行直接 return
//   （get/index.js:4911，引擎/第三方都无从弹小窗），再自己绑 click 打开本函数创建的 dialog。
//   宽度/排版完全由 lib.threedLanjiaoCurIntro 控制（显式 uiintro.style.width，不触碰 CSS 固定值）。
lib.threedLanjiaoOpenPanel = function (player, evt) {
	if (!player || !ui || !ui.window) return;
	try {
		// 已有面板先关掉（重复点击/点另一个 mark 时切换）
		if (lib._threedLanjiaoPanelDialog && lib._threedLanjiaoPanelDialog.parentNode) {
			lib._threedLanjiaoPanelDialog.delete();
			if (lib._threedLanjiaoPanelLayer) lib._threedLanjiaoPanelLayer.delete();
			lib._threedLanjiaoPanelDialog = null;
			lib._threedLanjiaoPanelLayer = null;
		}
		const dialog = ui.create.dialog("hidden", "notouchscroll");
		dialog.classList.add("popped");
		dialog.classList.add("static");
		dialog.noresume = true;
		lib.threedLanjiaoCurIntro(dialog, player);
		ui.window.appendChild(dialog);
		const layer = ui.create.div(".poplayer", ui.window);
		const close = function (e2) {
			try { game.closePoptipDialog?.(); } catch (e3) {}
			dialog.delete();
			layer.delete();
			lib._threedLanjiaoPanelDialog = null;
			lib._threedLanjiaoPanelLayer = null;
			if (e2 && e2.stopPropagation) e2.stopPropagation();
			if (e2 && e2.preventDefault) e2.preventDefault();
			return false;
		};
		layer.addEventListener(lib.config.touchscreen ? "touchend" : "click", close);
		if (!lib.config.touchscreen) layer.oncontextmenu = close;
		const pt = (evt && (typeof evt.clientX == "number" ? evt : evt.changedTouches && evt.changedTouches[0])) || { clientX: 160, clientY: 160 };
		lib.placePoppedDialog(dialog, { clientX: pt.clientX || 160, clientY: pt.clientY || 160 });
		dialog.style.zIndex = 21;
		lib._threedLanjiaoPanelDialog = dialog;
		lib._threedLanjiaoPanelLayer = layer;
	} catch (e) {
		console.error("[threed] 揽娇面板打开失败", e);
	}
};
// 给 mark 节点绑「打开血位面板」：_nointro 关掉引擎/第三方的默认 mark 弹窗（含 220px 内容窗），
//   自绑 click/touchend 打开 threedLanjiaoOpenPanel。节点被重建时（markSkillCharacter 新建）会重新绑。
lib.threedLanjiaoBindMark = function (player, node) {
	if (!node || !node.addEventListener) return;
	node._nointro = true;
	if (node._threedLanjiaoClickBound) return;
	node._threedLanjiaoClickBound = true;
	node.addEventListener(
		lib.config.touchscreen ? "touchend" : "click",
		function (e) {
			if (e && e.stopPropagation) e.stopPropagation();
			lib.threedLanjiaoOpenPanel(player, e);
		}
	);
};
// 揽娇：按**当前**体力值与阴阳态重算「视为拥有」的女将，并同步增删其技能（用户 11-28 拍板：体力值一变，
//   对应血位的女将就应实时变化；此前做成"回合内快照"是过度解读，已废除）。
//   阴阳态只在回合开始时翻转（changeZhuanhuanji）；本函数只按当前 hp 重取血位：
//   阳(false)=hp-1（左侧）、阴(true)=hp+1（右侧）。只增删发生变化的技能（不动没变的），返回是否发生变化。
lib.threedLanjiaoApply = function (player, log) {
	if (!player || !player.storage) return false;
	const map = player.storage.threed_lanjiao_map || {};
	const state = !!player.storage.threed_lanjiao;
	const pos = state ? player.hp + 1 : player.hp - 1;
	const id = map[pos] && lib.character[map[pos]] ? map[pos] : null;
	const prev = player.storage.threed_lanjiao_grant || { pos: null, id: null, skills: [] };
	const prevSkills = Array.isArray(prev.skills) ? prev.skills : [];
	const changed = prev.id !== id;
	if (changed) {
		// 只移除此前由本技能授予且仍是临时技的（避免误删角色自身技能）
		for (const s of prevSkills) {
			if (typeof s == "string" && player.tempSkills && player.tempSkills[s] != void 0) player.removeSkill(s);
		}
	}
	const skills = changed ? (id ? (lib.character[id][3] || []).slice() : []) : prevSkills.slice();
	if (changed) {
		for (const s of skills) player.addTempSkill(s, { global: "phaseAfter" });
		if (log) {
			if (id) game.log(player, "视为拥有", get.translation(id), "的技能");
			else game.log(player, "的", pos, "血位没有武将牌，未获得技能");
		}
	}
	player.storage.threed_lanjiao_grant = { pos, id, skills };
	lib.threedLanjiaoRefreshMark(player);
	return changed;
};
// 揽娇/献艳头像 mark 重刷：cur=当前视为拥有技能的女将（点开=血位全表），body=身下女将（实时）。
//   mark id 必须是 lib.skill 已注册键（updateMark 对 marks 键读 lib.skill[i]，player.js:4738 会炸未注册 id）——
//   故用内嵌载体子技 threed_lanjiao_cur / threed_lanjiao_body 注册 id（相谶 markSkillCharacter 同路径
//   player.js:10260；markCharacter 本身只建 DOM 不注册 player.marks，player.js:10301）。
//   「当前女将」用 phaseBegin 授予时的快照 storage.threed_lanjiao_grant（回合中体力变化不改变已授予的技能）。
lib.threedLanjiaoRefreshMark = function (player) {
	if (!player || !player.marks) return;
	const map = player.storage.threed_lanjiao_map || {};
	const grant = player.storage.threed_lanjiao_grant || {};
	const panel = lib.threedLanjiaoPanel(player);
	const curId = grant.id;
	if (curId && get.character(curId)) {
		player.storage.threed_lanjiao_cur = curId;
		player.markSkillCharacter("threed_lanjiao_cur", curId, "揽娇·当前女将", panel);
		lib.threedLanjiaoBindMark(player, player.marks["threed_lanjiao_cur"]);
	} else {
		delete player.storage.threed_lanjiao_cur;
		const old = player.marks["threed_lanjiao_cur"];
		if (old) {
			delete old._customintro;
			player.unmarkSkill("threed_lanjiao_cur");
		}
	}
	const bodyId = map[player.hp];
	if (bodyId && get.character(bodyId)) {
		player.storage.threed_lanjiao_body = bodyId;
		player.markSkillCharacter(
			"threed_lanjiao_body",
			bodyId,
			"献艳·身下女将",
			`当前${player.hp}血位的武将牌：${get.translation(bodyId)}（献艳可与此牌交换）`
		);
		// 身下 mark 也开同一个血位面板（身下高亮其中一行）
		lib.threedLanjiaoBindMark(player, player.marks["threed_lanjiao_body"]);
	} else {
		delete player.storage.threed_lanjiao_body;
		const old = player.marks["threed_lanjiao_body"];
		if (old) {
			delete old._customintro;
			player.unmarkSkill("threed_lanjiao_body");
		}
	}
	// ☯ 主技 mark（若该 UI 下存在）也绑同一面板：点任何一个揽娇 mark 都能打开血位表
	if (player.marks["threed_lanjiao"]) lib.threedLanjiaoBindMark(player, player.marks["threed_lanjiao"]);
};
export const skills = {
// === 猫眼 ===
threed_cat_eye: {
	locked: true,
	init(player, skill) {
		lib.translate.threed_cat_mark = "invisible";
		lib.translate.threed_cat_bottom = "牌堆底";
		game.filterPlayer(target => target !== player).forEach(target => {
			lib.translate["threed_cat_from_" + target.name] = get.translation(target);
		});
		if (!player.storage.threed_cat_bottom_card) {
			player.storage.threed_cat_bottom_card = null;
		}
		if (!Array.isArray(player.storage.threed_cat_gained_cards)) {
			player.storage.threed_cat_gained_cards = [];
		}
		if (!Array.isArray(player.storage.threed_cat_used_types)) {
			player.storage.threed_cat_used_types = [];
		}
		player.addSkill(skill + "_view");
		player.addSkill(skill + "_sync");
		player.addSkill(skill + "_phase");
		player.addSkill(skill + "_roundReset");
		player.addSkill(skill + "_gain");
	},
	onremove(player, skill) {
		lib.skill.threed_cat_eye.clearAll(player);
		player.removeSkill(skill + "_view");
		player.removeSkill(skill + "_sync");
		player.removeSkill(skill + "_phase");
		player.removeSkill(skill + "_roundReset");
		player.removeSkill(skill + "_gain");
	},
	getCatCards(player) {
		return player.getCards("s", card => {
			if (!card.gaintag) return false;
			return card.gaintag.some(tag => tag.startsWith("threed_cat_"));
		});
	},
	getRealCards(player) {
		const result = [];
		const bottom = player.storage.threed_cat_bottom_card;
		if (bottom && get.position(bottom, true) === "c") {
			result.push(bottom);
		}
		for (const card of player.storage.threed_cat_gained_cards || []) {
			if (card && get.position(card, true) != null && get.position(card, true) !== "d") {
				result.push(card);
			}
		}
		return result;
	},
	clearFakeCards(player, ids) {
		const cards = player.getCards("s", card => {
			if (!card.gaintag || !card.gaintag.some(tag => tag.startsWith("threed_cat_"))) return false;
			return !ids || ids.includes(card._cardid);
		});
		game.deleteFakeCards(cards);
	},
	syncCards(player) {
		const real = lib.skill.threed_cat_eye.getRealCards(player);
		const realIds = real.map(card => card.cardid);
		const fakeCards = lib.skill.threed_cat_eye.getCatCards(player);
		const staleFakes = fakeCards.filter(card => !realIds.includes(card._cardid));
		if (staleFakes.length) {
			lib.skill.threed_cat_eye.clearFakeCards(player, staleFakes.map(card => card._cardid));
		}
		const bottom = player.storage.threed_cat_bottom_card;
		if (bottom && get.position(bottom, true) !== "c") {
			player.storage.threed_cat_bottom_card = null;
			lib.skill.threed_cat_eye.addBottomCard(player);
		}
		player.storage.threed_cat_gained_cards = (player.storage.threed_cat_gained_cards || []).filter(card => {
			return card && get.position(card, true) != null && get.position(card, true) !== "d";
		});
		return lib.skill.threed_cat_eye.getRealCards(player);
	},
	clearAll(player) {
		lib.skill.threed_cat_eye.clearFakeCards(player);
		player.storage.threed_cat_bottom_card = null;
		player.storage.threed_cat_gained_cards = [];
	},
	addBottomCard(player) {
		const cards = get.bottomCards(1, true);
		if (!cards.length) return;
		player.storage.threed_cat_bottom_card = cards[0];
		game.addCardKnower(cards, player);
		player.directgains(game.createFakeCards(cards), null, ["threed_cat_mark", "threed_cat_bottom"]);
	},
	addGainedCard(player, target, card) {
		if (!card) return;
		const pos = get.position(card, true);
		if (pos == null) return;
		const bottom = player.storage.threed_cat_bottom_card;
		if (bottom && bottom.cardid === card.cardid) return;
		const gained = player.storage.threed_cat_gained_cards || [];
		if (gained.some(cardx => cardx.cardid === card.cardid)) return;
		gained.push(card);
		player.storage.threed_cat_gained_cards = gained;
		game.addCardKnower([card], player);
		const fromTag = "threed_cat_from_" + target.name;
		if (!lib.translate[fromTag]) {
			lib.translate[fromTag] = get.translation(target);
		}
		player.directgains(game.createFakeCards([card]), null, ["threed_cat_mark", fromTag]);
	},
	isTypeUsed(player, card) {
		const usedTypes = player.storage.threed_cat_used_types || [];
		return usedTypes.includes(get.type2(card, player));
	},
	recordType(player, card) {
		const type = get.type2(card, player);
		if (["basic", "trick", "equip"].includes(type)) {
			const list = player.storage.threed_cat_used_types || [];
			if (!list.includes(type)) {
				list.push(type);
				player.storage.threed_cat_used_types = list;
			}
		}
	},
	getGainedPairs(event, player) {
		const pairs = [];
		if (event.name === "loseAsync") {
			if (Array.isArray(event.gain_list)) {
				for (const [target, cards] of event.gain_list) {
					if (target !== player && target.isIn && cards?.length) {
						for (const card of cards) pairs.push([target, card]);
					}
				}
			}
		} else {
			if (event.player !== player && event.player?.isIn && event.cards?.length) {
				for (const card of event.cards) pairs.push([event.player, card]);
			}
		}
		return pairs;
	},
	mod: {
		cardEnabled(card, player) {
			if (player !== _status.currentPhase) return;
			const fakeCards = lib.skill.threed_cat_eye.getCatCards(player);
			const target = card?.cards?.length ? card.cards[0] : card;
			if (fakeCards.includes(target) && lib.skill.threed_cat_eye.isTypeUsed(player, target)) {
				return false;
			}
		},
	},
	group: ["threed_cat_eye_view", "threed_cat_eye_sync", "threed_cat_eye_phase", "threed_cat_eye_roundReset", "threed_cat_eye_gain"],
	subSkill: {
		view: {
			charlotte: true,
			forced: true,
			popup: false,
			firstDo: true,
			trigger: {
				player: ["useCardBefore", "respondBefore"],
			},
			filter(event, player) {
				const fakeCards = lib.skill.threed_cat_eye.getCatCards(player);
				return event.cards?.some(card => fakeCards.includes(card));
			},
			async content(event, trigger, player) {
				const fakeCards = lib.skill.threed_cat_eye.getCatCards(player);
				const realCards = lib.skill.threed_cat_eye.syncCards(player);
				const usedFakes = [];
				const usedIds = [];
				trigger.cards = trigger.cards.map(card => {
					if (!fakeCards.includes(card)) return card;
					const real = realCards.find(cardx => cardx.cardid === card._cardid);
					if (real) {
						usedFakes.push(card);
						usedIds.push(real.cardid);
						return real;
					}
					return card;
				});
				if (trigger.card?.cards) {
					trigger.card.cards = trigger.cards;
				}
				if (usedIds.length) {
					player.storage.threed_cat_gained_cards = (player.storage.threed_cat_gained_cards || []).filter(card => !usedIds.includes(card.cardid));
					lib.skill.threed_cat_eye.clearFakeCards(player, usedIds);
					if (trigger.name === "useCard") {
						lib.skill.threed_cat_eye.recordType(player, trigger.card);
					}
					const toOrdering = [];
					for (const card of trigger.cards) {
						if (!usedIds.includes(card.cardid)) continue;
						const pos = get.position(card, true);
						if (pos === "c") {
							toOrdering.push(card);
						} else if (pos === "h") {
							const owner = get.owner(card);
							if (owner && owner !== player) {
								await owner.lose(card, ui.ordering);
							}
						}
					}
					if (toOrdering.length) {
						await game.cardsGotoOrdering(toOrdering);
					}
					lib.skill.threed_cat_eye.syncCards(player);
				}
				game.deleteFakeCards(usedFakes);
			},
			"skill_id": "threed_cat_eye_view",
			sub: true,
			sourceSkill: "threed_cat_eye",
			"_priority": 0,
		},
		sync: {
			charlotte: true,
			forced: true,
			silent: true,
			popup: false,
			trigger: {
				global: ["gainEnd", "equipEnd", "addJudgeEnd", "loseEnd", "loseAsyncEnd", "addToExpansionEnd", "cardsGotoOrderingBegin", "cardsDiscardAfter", "loseToDiscardpile"],
			},
		filter(event, player) {
			const bottom = player.storage.threed_cat_bottom_card;
			const gained = player.storage.threed_cat_gained_cards || [];
			const cards = event.cards || [];
			if (bottom && cards.some(card => card.cardid === bottom.cardid)) return true;
			if (gained.length && cards.some(card => gained.some(g => g.cardid === card.cardid))) return true;
			return false;
		},
			content(event, trigger, player) {
				lib.skill.threed_cat_eye.syncCards(player);
			},
			"skill_id": "threed_cat_eye_sync",
			sub: true,
			sourceSkill: "threed_cat_eye",
			"_priority": 1,
		},
		phase: {
			charlotte: true,
			trigger: {
				player: ["phaseBegin", "phaseAfter"],
			},
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				if (event.triggername === "phaseBegin") {
					lib.skill.threed_cat_eye.addBottomCard(player);
				} else {
					lib.skill.threed_cat_eye.clearAll(player);
				}
			},
			"skill_id": "threed_cat_eye_phase",
			sub: true,
			sourceSkill: "threed_cat_eye",
			"_priority": 0,
		},
		roundReset: {
			charlotte: true,
			trigger: {
				global: "roundStart",
			},
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				player.storage.threed_cat_used_types = [];
			},
			"skill_id": "threed_cat_eye_roundReset",
			sub: true,
			sourceSkill: "threed_cat_eye",
			"_priority": 0,
		},
		gain: {
			charlotte: true,
			forced: true,
			silent: true,
			popup: false,
			trigger: {
				global: ["gainAfter", "equipAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter"],
			},
			filter(event, player) {
				if (_status.currentPhase !== player) return false;
				return lib.skill.threed_cat_eye.getGainedPairs(event, player).length > 0;
			},
			content(event, trigger, player) {
				const pairs = lib.skill.threed_cat_eye.getGainedPairs(trigger, player);
				for (const [target, card] of pairs) {
					lib.skill.threed_cat_eye.addGainedCard(player, target, card);
				}
			},
			"skill_id": "threed_cat_eye_gain",
			sub: true,
			sourceSkill: "threed_cat_eye",
			"_priority": 0,
		},
	},
	"skill_id": "threed_cat_eye",
	"_priority": 0,
},
// === 享恶 ===
threed_xiang_e: {
	audio: 2,
	trigger: { player: "phaseDiscardEnd" },
	direct: true,
	filter(event, player) {
		return game.hasPlayer(target => target !== player);
	},
	async content(event, trigger, player) {
		const discarded = [];
		player.getHistory("lose", evt => {
			if (evt.type === "discard" && evt.getParent("phaseDiscard") === trigger) {
				discarded.addArray(evt.cards);
			}
		});
		if (!discarded.length) {
			const result = await player
				.chooseTarget(get.prompt2("threed_xiang_e"), "令一名其他角色执行一个弃牌阶段", lib.filter.notMe)
				.set("ai", target => -get.attitude(player, target) * Math.max(0, target.countCards("h") - target.getHandcardLimit()))
				.forResult();
			if (result?.bool && result.targets?.length) {
				const target = result.targets[0];
				player.logSkill("threed_xiang_e", target);
				const next = target.phaseDiscard();
				event.next.remove(next);
				trigger.next.push(next);
			}
		} else {
			const result = await player
				.chooseTarget(get.prompt2("threed_xiang_e"), "令一名角色发动【崩坏】", lib.filter.all)
				.set("ai", target => -get.attitude(player, target) * (target.hp === target.maxHp ? 2 : 1))
				.forResult();
			if (result?.bool && result.targets?.length) {
				const target = result.targets[0];
				player.logSkill("threed_xiang_e", target);
				const { control } = await target
					.chooseControl("失去1点体力", "减1点体力上限", function(event2, player2) {
						if (player2.hp == player2.maxHp) {
							return "失去1点体力";
						}
						if (player2.hp < player2.maxHp - 1 || player2.hp <= 2) {
							return "减1点体力上限";
						}
						return "失去1点体力";
					})
					.set("prompt", "崩坏：失去1点体力或减1点体力上限")
					.forResult();
				if (control == "失去1点体力") {
					await target.loseHp();
				} else {
					await target.loseMaxHp(true);
				}
			}
		}
	},
	"skill_id": "threed_xiang_e",
	"_priority": 0,
},
// === 恤遗 ===
threed_xuyi1: {
	global: "threed_xuyi1_use",
	subSkill: {
		use: {
			audio: 2,
			name: "恤遗",
			enable: ["chooseToUse", "chooseToRespond"],
			filter(event, player) {
				if (player.countCards("h")) {
					return false;
				}
				if (player.hasSkill("threed_xuyi1_banned") || player.hasSkill("threed_xuyi1_cool")) {
					return false;
				}
				if (!game.hasPlayer(cur => cur.hasSkill("threed_xuyi1"))) {
					return false;
				}
				if (event.type == "dying" && event.dying != player) {
					return false;
				}
				return event.filterCard({ name: "tao", isCard: true }, player, event);
			},
			selectTarget: 1,
			filterTarget(card, player, target) {
				return target.hasSkill("threed_xuyi1");
			},
				ai: {
					save: true,
					skillTagFilter(player, tag, arg) {
						if (player.countCards("h")) {
							return false;
						}
						if (player.hasSkill("threed_xuyi1_banned") || player.hasSkill("threed_xuyi1_cool")) {
							return false;
						}
						if (!game.hasPlayer(cur => cur.hasSkill("threed_xuyi1"))) {
							return false;
						}
						return arg == player;
					},
					order: 2,
					result: {
						player(player) {
							if (_status.event.type == "dying" && _status.event.dying == player) {
								return 4;
							}
							// 目标大概率会拒绝时不发起（拒绝无任何收益，防止 AI 反复空发起）
							const owner = game.hasPlayer(cur => cur.hasSkill("threed_xuyi1") && get.attitude(cur, player) > 0);
							return owner ? 1 : -1;
						},
						target(player, target) {
							if (target == player) {
								return 2;
							}
							if (_status.event.type == "dying") {
								return 1;
							}
							return get.attitude(player, target);
						},
					},
				},
				async content(event, trigger, player) {
					const target = event.targets[0];
					if (player !== target) {
						const choice = await target
							.chooseBool(`恤遗：是否同意与${get.translation(player)}各摸一张牌并视为使用【桃】？`)
							.set("ai", () => get.attitude(target, player) > 0)
							.forResult();
						if (!choice?.bool) {
							// 被拒绝后本回合内不再发起：拒绝不产生任何状态变化，
							// 否则 AI 在出牌阶段的 chooseToUse 循环里会无限重复发起恤遗
							player.addTempSkill("threed_xuyi1_cool", "phaseAfter");
							return;
						}
					}
				player.logSkill("threed_xuyi1", target);
				const dying = player.hp <= 0;
				if (dying) {
					if (player === target) {
						await player.draw();
					} else {
						await game.asyncDraw([player, target]);
					}
				} else {
					if (player !== target) {
						await player.draw();
					}
					await target.drawTo(target.getHandcardLimit());
				}
				await player.useCard(get.autoViewAs({ name: "tao", isCard: true }), [player]);
				if (!dying && player.isIn() && target.isIn()) {
					player.addSkill("threed_xuyi1_banned");
				}
			},
			"skill_id": "threed_xuyi1_use",
			sub: true,
			sourceSkill: "threed_xuyi1",
			"_priority": 0,
		},
			banned: {
				charlotte: true,
				sub: true,
			},
			cool: {
				charlotte: true,
				sub: true,
			},
	},
	"skill_id": "threed_xuyi1",
	"_priority": 0,
},
// === 序仪 ===
threed_xuyi2: {
	audio: 2,
	enable: "chooseToUse",
	filterCard: true,
	selectCard: -1,
	position: "h",
	viewAs: { name: "wuxie" },
	filter(event, player) {
		if (!player.countCards("h")) {
			return false;
		}
		const used = player.storage.threed_xuyi2_used || [];
		return !used.includes(player.countCards("h"));
	},
	viewAsFilter(player) {
		if (!player.countCards("h")) {
			return false;
		}
		const used = player.storage.threed_xuyi2_used || [];
		return !used.includes(player.countCards("h"));
	},
	// hiddenCard 位于技能顶层:喂 hasWuxie 无懈预检(引擎只读 info.hiddenCard,player.js:2988)
	hiddenCard(player, name) {
		if (name != "wuxie" || !player.countCards("h")) {
			return false;
		}
		const used = player.storage.threed_xuyi2_used || [];
		return !used.includes(player.countCards("h"));
	},
	check(card) {
		const me = get.player();
		const hs = me.getCards("h");
		if (hs.length >= 4) return -1;
		if (hs.length === 3 && me.getHandcardLimit() < 4) return 0;
		const sumVal = hs.reduce((s, c) => s + get.value(c, me), 0);
		return sumVal <= 11 ? 8 - get.value(card, me) : -1;
	},
	ai: {
		order: 4,
	},
	onuse(result, player) {
		if (!Array.isArray(player.storage.threed_xuyi2_used)) {
			player.storage.threed_xuyi2_used = [];
		}
		const n = player.countCards("h");
		if (!player.storage.threed_xuyi2_used.includes(n)) {
			player.storage.threed_xuyi2_used.push(n);
		}
		player.markSkill("threed_xuyi2");
	},
	group: ["threed_xuyi2_effect"],
	mod: {
		maxHandcard(player, num) {
			return num + player.countMark("threed_xuyi2_handcard");
		},
	},
	mark: true,
	marktext: "序",
	intro: {
		content(storage, player) {
			const used = (player.storage.threed_xuyi2_used || []).slice().sort((a, b) => a - b);
			return `已发动的手牌数：${used.length ? used.map(n => get.cnNumber(n)).join("、") : "无"}`;
		},
	},
	subSkill: {
		handcard: {
			charlotte: true,
			mark: true,
			markimage: "image/card/handcard.png",
			intro: {
				/** 标题必须显式写，否则退回 get.translation("threed_xuyi2_handcard") = 技能 id */
				name: "序仪",
				content(num, player) {
					var str = "<li>手牌上限";
					if (num >= 0) {
						str += "+";
					}
					str += num;
					str += "<br><li>当前手牌上限：";
					str += player.getHandcardLimit();
					return str;
				},
			},
		},
		effect: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: {
				player: "useCardAfter",
			},
			filter(event, player) {
				return event.skill === "threed_xuyi2" && event.card?.name === "wuxie";
			},
			async content(event, trigger, player) {
				player.addMark("threed_xuyi2_handcard", 1, false);
				const result = await player
					.chooseTarget(get.prompt2("threed_xuyi2"), "令一名手牌上限不小于你的角色摸两张牌", (card, p, target) => target.getHandcardLimit() >= player.getHandcardLimit())
					.set("ai", target => get.attitude(get.player(), target) * (target.hasSkillTag("nogain") ? 0.1 : 1))
					.forResult();
				if (result?.bool && result.targets?.length) {
					await result.targets[0].draw(2);
				}
			},
			"skill_id": "threed_xuyi2_effect",
			sub: true,
			sourceSkill: "threed_xuyi2",
			"_priority": 0,
		},
	},
	"skill_id": "threed_xuyi2",
	"_priority": 0,
},
// === 远振 ===
threed_yuanzhen: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "useCardToPlayered", target: "useCardToTargeted" },
	filter(event, player) {
		if (!event.targets || event.targets.length != 1) {
			return false;
		}
		// 另一名角色（我方使用牌时为目标；对方使用牌时为我方）
		const other = player == event.player ? event.target : event.player;
		if (other == player || !other?.isIn()) {
			return false;
		}
		return player.distanceTo(other) != 1;
	},
	logTarget(trigger, player) {
		return player == trigger.player ? trigger.target : trigger.player;
	},
	async content(event, trigger, player) {
		const target = player == trigger.player ? trigger.target : trigger.player;
		const canDiscard = target.countDiscardableCards(player, "hej") > 0;
		// 对方无牌可弃时只剩「令你摸一张牌」一个选项
		if (!canDiscard) {
			await player.draw();
			return;
		}
		const result = await target
			.chooseControl([`令${get.translation(player)}弃置你的一张牌`, `令${get.translation(player)}摸一张牌`])
			.set("dialogcontrol", true)
			.set("prompt", "远振：请选择一项")
			.set("sourcex", player)
			.set("ai", () => {
				const self = get.player();
				const enemy = get.event().sourcex;
				// 对方是队友 → 一定让队友摸牌
				if (get.attitude(self, enemy) > 0) {
					return 1;
				}
				const cards = self.getCards("hej", (card) => lib.filter.canBeDiscarded(card, enemy, self));
				// 无牌可弃时只剩「令你摸牌」
				if (!cards.length) {
					return 1;
				}
				// 被弃哪张由「你」来挑，按最值钱的一张估算损失；暗手牌按 4 分估
				let worst = 4;
				for (const card of cards) {
					if (card.isKnownBy(self)) {
						worst = Math.max(worst, get.value(card, self));
					}
				}
				// 手里有关键牌（价值高），或牌少到被拆一张就伤筋动骨 → 宁可让对手摸一张
				if (worst >= 6.5 || (cards.length <= 2 && worst >= 5)) {
					return 1;
				}
				return 0;
			})
			.forResult();
		if (result.index === 0) {
			const cardResult = await player.choosePlayerCard(target, "hej", true, `远振：弃置${get.translation(target)}的一张牌`).forResult();
			if (cardResult?.bool && cardResult.cards?.length) {
				await target.modedDiscard({ cards: cardResult.cards, discarder: player });
			}
		} else {
			await player.draw();
		}
	},
},
// === 织乱 ===
threed_zhi_luan: {
	audio: 2,
	enable: "chooseToUse",
	filterCard(card, player) {
		if (get.name(card) !== "sha") {
			return false;
		}
		const catCards = lib.skill.threed_cat_eye.getCatCards(player);
		if (catCards.includes(card) && lib.skill.threed_cat_eye.isTypeUsed(player, { name: "jiedao", isCard: true })) {
			return false;
		}
		return true;
	},
	position: "hes",
	viewAsFilter(player) {
		const catCards = lib.skill.threed_cat_eye.getCatCards(player);
		const trickUsed = lib.skill.threed_cat_eye.isTypeUsed(player, { name: "jiedao", isCard: true });
		return player.countCards("hes", card => {
			if (get.name(card) !== "sha") {
				return false;
			}
			if (catCards.includes(card) && trickUsed) {
				return false;
			}
			return true;
		});
	},
	viewAs: { name: "jiedao" },
	check(card) {
		return 5 - get.value(card, get.player());
	},
	onuse(result, player) {
		player.addTempSkill("threed_zhi_luan_effect");
	},
	ai: {
		// 出牌阶段 AI 排序依赖 ai.order;收益评估沿用【借刀杀人】自带的 result
		order: 4,
	},
	subSkill: {
		effect: {
			trigger: { player: "gainBefore" },
			forced: true,
			popup: false,
			charlotte: true,
			filter(event, player) {
				const jiedao = event.getParent("jiedao");
				if (!jiedao || jiedao.skill !== "threed_zhi_luan" || !jiedao.addedTarget?.isIn()) {
					return false;
				}
				const cards = event.cards || [];
				return cards.length > 0 && cards.some(card => get.subtypes(card)?.includes("equip1"));
			},
			async content(event, trigger, player) {
				const jiedao = trigger.getParent("jiedao");
				const target = jiedao.target;
				const addedTarget = jiedao.addedTarget;
				const go = await player
					.chooseBool(get.prompt2("threed_zhi_luan"), `改为：你获得${get.translation(target)}一张牌，${get.translation(target)}获得${get.translation(addedTarget)}一张牌，${get.translation(addedTarget)}从牌堆底摸一张牌`)
					.set("ai", () =>
						addedTarget && addedTarget.isIn() && target && target.isIn() && (get.attitude(player, target) < 0 || get.attitude(player, addedTarget) <= 0) ? 1 : 0
					)
					.forResult();
				if (!go?.bool) {
					return;
				}
				trigger.cancel();
				player.logSkill("threed_zhi_luan");
				await player.gainPlayerCard({ target, position: "he", forced: true });
				if (target.isIn() && addedTarget.isIn() && addedTarget.hasGainableCards(target, "he")) {
					await target.gainPlayerCard({ target: addedTarget, position: "he", forced: true });
				}
				if (addedTarget.isIn()) {
					await addedTarget.draw(1, "bottom");
				}
			},
			"skill_id": "threed_zhi_luan_effect",
			sub: true,
			sourceSkill: "threed_zhi_luan",
			"_priority": 0,
		},
	},
	"skill_id": "threed_zhi_luan",
	"_priority": 0,
},
// === 制戎 ===
threed_zhiyong: {
	audio: 2,
	trigger: { player: "phaseUseBegin" },
	// 场上需存在「某角色装备区有牌」且「存在另一名角色可将其置入」
	filter(event, player) {
		return lib.skill.threed_zhiyong.getTargets(player).length > 0;
	},
	// 返回所有可被移动的装备牌（[owner, card] 数组）
	getTargets(player) {
		const list = [];
		for (const owner of game.filterPlayer()) {
			for (const card of owner.getCards("e")) {
				if (game.hasPlayer((current) => current != owner && current.canEquip(card, true))) {
					list.push([owner, card]);
				}
			}
		}
		return list;
	},
	// 统一打分：从 from 取 card 置入 to，随后 from 视为对 to 使用【过河拆桥】
	// 收益 = 抢走 from 装备 + 装备流向 + from 对 to 用过河拆桥
	evaluate(player, from, card, to) {
		// 硬闸：来源是队友 → 拆队友牌 + 让队友互殴，纯内耗，一律不选
		if (get.attitude(player, from) > 0) {
			return -999;
		}
		const value = get.value(card, to) || get.value(card);
		const attTo = get.attitude(player, to);
		// ① 抢装备：from 失去一件装备 → 敌方战力受损，对我方是收益
		let score = -get.attitude(player, from) * value;
		// ② 装备最终归属 to：给队友/自己 → 增强己方(+)；给敌人 → 增强敌方(−)
		score += attTo * value;
		// ③ from 对 to 用过河拆桥：让 to 掉一张牌。
		//    to 是队友 → 实打实亏一张；to 是敌人 → 多半拆掉的就是刚塞过去的那张，收益折半
		const guohe = attTo > 0 ? 4 : attTo < 0 ? 2 : 3;
		score += -attTo * guohe;
		return score;
	},
	async cost(event, trigger, player) {
		// 第一步：选择装备牌来源角色（按「从该角色取牌的最优组合」打分，队友恒为负分）
		const result = await player
			.chooseTarget(get.prompt2(event.skill), (card, player2, target) => {
				return target.countCards("e", (cardx) => game.hasPlayer((current) => current != target && current.canEquip(cardx, true))) > 0;
			})
			.set("ai", (target) => {
				const player2 = get.player();
				const skill = lib.skill.threed_zhiyong;
				let best = -999;
				for (const card of target.getCards("e")) {
					for (const to of game.filterPlayer()) {
						if (to == target || !to.canEquip(card, true)) {
							continue;
						}
						best = Math.max(best, skill.evaluate(player2, target, card, to));
					}
				}
				return best;
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, targets: [result.targets[0]] };
	},
	logTarget: "targets",
	async content(event, trigger, player) {
		const from = event.targets[0];
		if (!from?.isIn()) {
			return;
		}
		// 第二步：选择要移动的装备牌（按最优去向打分）
		const skill = lib.skill.threed_zhiyong;
		const cardResult = await player
			.choosePlayerCard(from, "e", true, `制戎：选择${get.translation(from)}装备区的一张牌`)
			.set("filterButton", (button) => game.hasPlayer((current) => current != from && current.canEquip(button.link, true)))
			.set("ai", (button) => {
				const player2 = get.player();
				const cardx = button.link;
				let best = -999;
				for (const to of game.filterPlayer()) {
					if (to == from || !to.canEquip(cardx, true)) {
						continue;
					}
					best = Math.max(best, skill.evaluate(player2, from, cardx, to));
				}
				return best;
			})
			.forResult();
		if (!cardResult?.bool || !cardResult.cards?.length) {
			return;
		}
		const card = cardResult.cards[0];
		if (!from.isIn()) {
			return;
		}
		// 第三步：选择置入的目标角色（按同一打分函数选最优）
		const targetResult = await player
			.chooseTarget(`制戎：将${get.translation(card)}置入一名角色的装备区`, (cardx, player2, target) => {
				return target != from && target.canEquip(card, true);
			})
			.set("ai", (target) => {
				const player2 = get.player();
				return skill.evaluate(player2, from, card, target);
			})
			.forResult();
		if (!targetResult?.bool || !targetResult.targets?.length) {
			return;
		}
		const to = targetResult.targets[0];
		player.line(from);
		player.line(to, "green");
		// 置入装备区：先从原主人处失去，再直接装备（可直接顶掉原装备）
		from.$give(card, to);
		await game.delay(0.3);
		await from.lose(card, ui.special);
		await to.equip(card);
		await game.delay();
		// 前者视为对后者使用【过河拆桥】
		if (!from.isIn() || !to.isIn()) {
			return;
		}
		const vcard = get.autoViewAs({ name: "guohe" });
		if (!from.canUse(vcard, to, false)) {
			return;
		}
		await from.useCard(vcard, to, false, event.name);
	},
	ai: {
		order: 8,
		result: {
			player(player) {
				return lib.skill.threed_zhiyong.canBenefit(player) ? 1 : 0;
			},
		},
	},
	// 是否存在「整体正收益」的组合（队友的来源直接排除）
	canBenefit(player) {
		const skill = lib.skill.threed_zhiyong;
		for (const [from, card] of skill.getTargets(player)) {
			for (const to of game.filterPlayer()) {
				if (to == from || !to.canEquip(card, true)) {
					continue;
				}
				if (skill.evaluate(player, from, card, to) > 0) {
					return true;
				}
			}
		}
		return false;
	},
},

// === 专摄（3D9J01 曹爽）===
// 描述：其他角色的出牌阶段开始时，你可以将一张手牌正面朝上交给该角色，则当其在此回合内：
//   使用与之名称相同的基本牌或普通锦囊牌时，你可额外（无距离限制）为之选择一个目标；
//   未使用与之名称相同的牌，你可在回合结束时对其造成1点伤害。
// 实现：phaseUseBegin 交牌并记录 (target → {card, used})；useCardToTargeted 时若牌名相同则追加目标
//       （追加目标手法照 native xinlianhuan：trigger.targets.addArray，mobile.js:16921-16936）；
//       phaseAfter 检查 used 标记，未使用则造成1点伤害。
threed_zhuanshe: {
	audio: 2,
	trigger: { global: "phaseUseBegin" },
	filter(event, player) {
		// 其他角色的出牌阶段、你有手牌可交
		return event.player != player && event.player.isIn() && player.countCards("h") > 0;
	},
	async cost(event, trigger, player) {
		const target = trigger.player;
		// 「可以」：给出取消路径
		const result = await player
			.chooseCard({
				position: "h",
				selectCard: [1, 1],
				prompt: `专摄：将一张手牌正面朝上交给${get.translation(target)}`,
				ai: (card) => {
					const me = get.player();
					const val = get.value(card, me);
					const att = get.attitude(me, target);
					if (att > 0) {
						if (val >= 7) return 0;
						return 7 - val + (get.type(card) === "basic" || get.type(card) === "trick" ? 2 : 0);
					}
					const cname = get.name(card, me);
					if (["shan", "wuxie", "du"].includes(cname)) return 7 - val;
					if (!target.hasUseTarget(card) && val < 5) return 5 - val;
					return 0;
				},
			})
			.forResult();
		if (!result?.bool || !result.cards?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { card: result.cards[0], target } };
	},
	async content(event, trigger, player) {
		const { card, target } = event.cost_data;
		if (!card || !target?.isIn()) return;
		// 正面朝上交给该角色
		await player.give([card], target, "give2");
		player.logSkill("threed_zhuanshe", target);
		// 记录本回合的契约：牌名 + 是否已使用
		if (!player.storage.threed_zhuanshe_record) player.storage.threed_zhuanshe_record = {};
		player.storage.threed_zhuanshe_record[target.playerid] = {
			target,
			cardName: get.name(card),
			cardType: get.type(card),
			used: false,
			turn: game.roundNumber,
		};
		player.addTempSkill("threed_zhuanshe_used", { global: "phaseAfter" });
		player.addTempSkill("threed_zhuanshe_extra", { global: "phaseAfter" });
		player.addTempSkill("threed_zhuanshe_punish", { global: "phaseAfter" });
	},
	subSkill: {
		used: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { global: "useCard" },
			filter(event, player) {
				const rec = player.storage.threed_zhuanshe_record || {};
				const data = rec[event.player.playerid];
				if (!data || data.target !== event.player || data.used) return false;
				return get.name(event.card) == data.cardName;
			},
			async content(event, trigger, player) {
				const data = player.storage.threed_zhuanshe_record?.[trigger.player.playerid];
				if (data) data.used = true;
			},
		},
		// 追加目标：该角色本回合使用同名基本牌/普通锦囊时，你可额外选一个目标
		extra: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { global: "useCard2" },
			filter(event, player) {
				const rec = player.storage.threed_zhuanshe_record || {};
				const data = rec[event.player.playerid];
				if (!data || data.target !== event.player) return false;
				if (get.name(event.card) != data.cardName) return false;
				// 只对基本牌/普通锦囊生效
				const type = get.type(event.card);
				if (type != "basic" && type != "trick") return false;
				if (get.type(event.card) == "delay") return false;
				return true;
			},
			async content(event, trigger, player) {
				const data = player.storage.threed_zhuanshe_record[trigger.player.playerid];
				if (!data) return;
				data.used = true;
				// 目标合法性按“牌的使用者”判定，而不是按专摄拥有者；无距离限制故不查 targetInRange。
				const user = trigger.player;
				const hasTarget = game.hasPlayer((current) => {
					return !trigger.targets.includes(current) && lib.filter.targetEnabled2(trigger.card, user, current);
				});
				if (!hasTarget) return;
				const result = await player
					.chooseTarget(
						"专摄：为" + get.translation(trigger.card) + "额外指定一个目标（无距离限制）",
						(card, player2, target) => {
							if (_status.event.sourcex.includes(target)) return false;
							return lib.filter.targetEnabled2(_status.event.card, _status.event.userx, target);
						}
					)
					.set("sourcex", trigger.targets)
					.set("card", trigger.card)
					.set("userx", user)
					.set("ai", (target) => {
						return get.effect(target, _status.event.card, _status.event.userx, get.player());
					})
					.forResult();
				if (!result?.bool || !result.targets?.length) return;
				trigger.targets.addArray(result.targets);
				game.log(result.targets, "也成为了", trigger.card, "的目标");
			},
		},
		// 未使用同名牌 → 回合结束时造成1点伤害
		punish: {
			charlotte: true,
			popup: false,
			silent: true,
			trigger: { global: "phaseAfter" },
			filter(event, player) {
				if (!player.isIn()) return false;
				const rec = player.storage.threed_zhuanshe_record || {};
				const data = rec[event.player.playerid];
				return !!data && data.target === event.player && !data.used && event.player.isIn();
			},
			async cost(event, trigger, player) {
				const rec = player.storage.threed_zhuanshe_record || {};
				if (rec[trigger.player.playerid]) delete rec[trigger.player.playerid];
				const result = await player
					.chooseBool(`专摄：是否对${get.translation(trigger.player)}造成1点伤害？`)
					.set("ai", () => get.attitude(player, trigger.player) < 0)
					.forResult();
				if (result?.bool) event.result = { bool: true };
			},
			async content(event, trigger, player) {
				if (!trigger.player.isIn()) return;
				player.logSkill("threed_zhuanshe", trigger.player);
				await trigger.player.damage(player, 1);
			},
		},
	},
	ai: {
		order: 1,
		result: { player: 1 },
	},
},

// === 危秋（3D9J01 曹爽）===
// 描述：锁定技，一名角色回复体力前，若你没有手牌，改为令你摸一张牌。
// 实现：recoverBegin 时机，把「回复」改为「你摸一张」——trigger.cancel() 取消回复，再 player.draw(1)。
// 注意：这是「改为」，不是「额外」——所以必须取消原回复。
threed_weiqiu: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { global: "recoverBegin" },
	filter(event, player) {
		// 你没有手牌
		return player.countCards("h") === 0 && event.player?.isIn();
	},
	async content(event, trigger, player) {
		// 「改为令你摸一张牌」：取消该次回复
		trigger.cancel();
		player.logSkill("threed_weiqiu");
		await player.draw(1);
	},
	ai: {
		threaten: 1.1,
	},
},

// === 稳兵（3D9J05 孙韶）===
// 描述：回合结束时，你可以将手牌摸至或弃置至X张，若你未以此法摸牌，X+1（X起始为2）；
//   当你的体力回复或扣减时，若X回复或扣减相应值后最终值不小于0，你可以取消并令X回复或扣减相应值。
// 实现：
//   ① 时机 phaseAfter =「回合结束时」：phase 事件在所有阶段跑完后派发一次（content.js:4314），
//      不是结束阶段 phaseJieshu；trigger 用 player 角色（phase 事件的 player 就是回合角色）。
//   ② X 是跨回合持久值：player.storage.threed_wenbing，init 兜底 2（addSkillTrigger 先跑 init
//      再渲染 mark，player.js:10769 / 10959，所以首帧角标就是 2）；mark 数字角标显示当前 X。
//   ③ 第一分支「摸至/弃置至 X 张」：两者互斥——手牌少于 X 只能摸（player.draw(delta)）、
//      多于 X 只能弃（chooseToDiscard）、正好等于 X 时本句无事可做。
//   ④ 「若你未以此法摸牌，X+1」：只有本次真的选了弃置才 +1；摸牌分支 X 不变，
//      取消（含手牌正好等于 X 时直接跳过）不算「以此法」，也不涨 X。
//   ⑤ 第二句是 recoverBegin / damageBegin4 / loseHpBegin 的可选替代：回复时 X 加实际回复量；
//      伤害或流失体力扣减时 X 扣实际扣减量，且只有扣减后 X≥0 才开放。确认后 cancel 原事件，只改 X
//      （伤害取最终伤害窗，避免把已被护甲/技能减免的数值拿去扣 X）。
threed_wenbing: {
	audio: 2,
	trigger: { player: "phaseAfter" },
	group: ["threed_wenbing_replace"],
	direct: true,
	mark: true,
	marktext: "稳",
	intro: {
		name: "稳兵",
		content(storage, player) {
			const x = lib.skill.threed_wenbing.getX(player);
			return `<li>当前X：${x}<li>回合结束时，你可以将手牌摸至或弃置至X张；若你未以此法摸牌，X+1。<li>当你的体力回复或扣减时，若X回复或扣减相应值后最终值不小于0，你可以取消并令X回复或扣减相应值。`;
		},
	},
	init(player, skill) {
		if (typeof player.storage[skill] != "number") player.storage[skill] = 2;
	},
	onremove: true,
	getX(player) {
		const num = player.storage.threed_wenbing;
		return typeof num == "number" ? Math.max(0, Math.floor(num)) : 2;
	},
	setX(player, num) {
		player.storage.threed_wenbing = Math.max(0, Math.floor(num));
		player.markSkill("threed_wenbing");
		game.log(player, "的【稳兵】X变为", "#g" + player.storage.threed_wenbing);
	},
	getReplaceAmount(event, player) {
		const num = Math.max(0, Math.floor(Number(event?.num) || 0));
		if (event?.name === "recover") {
			return Math.min(num, Math.max(0, player.maxHp - player.hp));
		}
		return num;
	},
	async content(event, trigger, player) {
		const skill = "threed_wenbing";
		const self = lib.skill[skill];
		let logged = false;
		const log = () => {
			if (!logged) {
				logged = true;
				player.logSkill(skill);
			}
		};
		// ---- 分支一：将手牌摸至 / 弃置至 X 张 ----
		// 「摸至」和「弃置至」互斥：手牌少于 X 只能摸、多于 X 只能弃、正好等于 X 时本句无事可做（不涨 X）。
		let x = self.getX(player);
		const hand = player.countCards("h");
		if (hand != x) {
			const isDraw = hand < x;
			const mainControl = isDraw ? "draw" : "discard";
			// AI 只做收益判断；是否发动由 chooseBool 的单一询问承载
			let aiChoice = mainControl;
			if (!isDraw) {
				// 弃置分支：要弃的牌很少、或手里本来就有留不住的牌时才值得用「X+1」换
				const num = hand - x;
				const bad = player.getCards("h").filter((card) => get.value(card) < 5).length;
				if (num > 1 && bad < num) aiChoice = "cancel2";
			}
			const result = await player
				.chooseBool(isDraw ? `稳兵：是否将手牌摸至${get.cnNumber(x)}张？` : `稳兵：是否将手牌弃置至${get.cnNumber(x)}张？`)
				.set("prompt2", isDraw ? `摸${get.cnNumber(x - hand)}张，X不变` : `弃置${get.cnNumber(hand - x)}张，然后X+1`)
				.set("ai", () => aiChoice !== "cancel2")
				.forResult();
			if (result?.bool) {
				log();
				if (isDraw) {
					await player.draw(x - hand);
					// 摸牌分支：X 不变
				} else {
					await player
						.chooseToDiscard({
							position: "h",
							selectCard: hand - x,
							forced: true,
							allowChooseAll: true,
							prompt: `稳兵：将手牌弃置至${get.cnNumber(x)}张`,
						})
						.forResult();
					// 「若你未以此法摸牌，X+1」= 本次选了弃置
					x += 1;
					self.setX(player, x);
				}
			}
			}
		},
	subSkill: {
		replace: {
			charlotte: true,
			sub: true,
			trigger: { player: ["recoverBegin", "damageBegin4", "loseHpBegin"] },
			filter(event, player) {
				const self = lib.skill.threed_wenbing;
				const num = self.getReplaceAmount(event, player);
				if (num <= 0) return false;
				return event.name === "recover" || self.getX(player) >= num;
			},
			async cost(event, trigger, player) {
				const self = lib.skill.threed_wenbing;
				const num = self.getReplaceAmount(trigger, player);
				const x = self.getX(player);
				const recovering = trigger.name === "recover";
				const prompt = recovering
					? `稳兵：是否取消本次回复${get.cnNumber(num)}点体力，令X+${get.cnNumber(num)}（当前X：${x}）？`
					: `稳兵：是否取消本次扣减${get.cnNumber(num)}点体力，令X-${get.cnNumber(num)}（最终X：${x - num}）？`;
				const result = await player.chooseBool(prompt).set("ai", () => !recovering || !player.isDying()).forResult();
				event.result = { bool: !!result?.bool };
			},
			async content(event, trigger, player) {
				const self = lib.skill.threed_wenbing;
				const num = self.getReplaceAmount(trigger, player);
				const x = self.getX(player);
				const recovering = trigger.name === "recover";
				if (num <= 0 || (!recovering && x < num)) return;
				trigger.cancel();
				self.setX(player, recovering ? x + num : x - num);
				player.logSkill("threed_wenbing");
				game.log(player, recovering ? "以【稳兵】的X替代了本次体力回复" : "以【稳兵】的X替代了本次体力扣减");
			},
		},
	},
	ai: {
		threaten: 1.3,
	},
},

// === 平西（3D9J08 成公英）===
// 描述：出牌阶段开始时，你可以重铸或使用一张【杀】，然后指定一名其他角色。其需执行相同的操作，否则你视为执行另一项。
// 实现：
//   ① 时机 phaseUseBegin（自己的出牌阶段开始时）。「可以」⇒ cost 里 chooseControl 带 cancel2（唯一询问入口，R8）。
//   ② 两项的可行性与执行：
//      - 重铸：与引擎自带重铸按钮同源——player.canRecast(card, null, true)（lib.skill._recasting.filterCard,
//        noname/library/skill.js:1915；strict 见 index.js:10414-10420，只认手牌区 + recastable/chongzhu），
//        执行用 player.recast（content.js:620，弃牌堆 + 摸等量牌）。
//      - 使用【杀】：player.chooseToUse 只放行【杀】并 forced（原生 olchanshuang character/sp.js:16923-16941 同款），
//        走完整使用流程、计入次数；可行性自己判 countUsed 与 getCardUsable，
//        因为 hasUsableCard 只查 cardEnabled 不查次数（player.js:2973）。
//   ③ 「然后指定一名其他角色」chooseTarget 限其他角色，取目标后复核 isIn（§4.3）。
//   ④ 「其需执行相同的操作」——由目标自己 chooseControl 选（只列此刻可行的项 + 「不执行」）；
//      选同一项并执行成功 ⇒ 你不再有下文；否则（选了另一项 / 不执行 / 根本做不到）落「否则」。
//      注意「其需」在本实现里保留为「目标可选」，因为「否则」分支本身就给了对方不做的好处——
//      若强制其执行，这条「否则」就永远走不到，等于把描述后半句写死。
//   ⑤ 「否则你视为执行另一项」——「视为」按字面不耗素材：
//      另一项是【杀】⇒ chooseUseTarget 印虚拟杀（addCount:false，需有合法目标）；
//      另一项是重铸 ⇒ 取重铸唯一的结算结果，摸一张牌。
threed_pingxi: {
	audio: 2,
	// 关掉引擎在 content 前那次「无目标」的技能记录（content.js:3731-3735），
	// 改在 content 里指定完目标后自己 logSkill + line
	popup: false,
	trigger: { player: "phaseUseBegin" },
	filter(event, player) {
		const self = lib.skill.threed_pingxi;
		return self.canRecast(player) || self.shaUsable(player);
	},
	canRecast(player) {
		// 平西的重铸对象固定为手牌中的【杀】；普通【杀】没有 recastable 标记，
		// 不能套用引擎通用重铸按钮的 strict 判定。
		return player.countCards("h", (card) => get.name(card, player) === "sha") > 0;
	},
	// 精确判「此刻能否真的使用一张【杀】」：
	// 平西是「不计入次数」而非「无次数限制」——仍需先有可用次数，只是实际使用时不消耗它。
	// hasUsableCard 只查 cardEnabled；次数用 pure=true 自己减，兼容非当前回合角色与诸葛连弩等修正。
	shaUsable(player) {
		if (!player.hasUsableCard("sha")) return false;
		if (player.countUsed("sha") >= player.getCardUsable("sha", true)) return false;
		return player.hasUseTarget({ name: "sha", isCard: true });
	},
	async doRecast(player) {
		if (!lib.skill.threed_pingxi.canRecast(player)) return false;
		const result = await player
			.chooseCard({
				position: "h",
				selectCard: 1,
				forced: true,
				filterCard: (card) => get.position(card) === "h" && get.name(card, player) === "sha",
				prompt: "平西：请重铸一张【杀】",
			})
			.set("ai", (card) => 5 - get.value(card, get.player()))
			.forResult();
		if (!result?.bool || !result.cards?.length) return false;
		await player.recast(result.cards);
		return true;
	},
	async useSha(player) {
		if (!lib.skill.threed_pingxi.shaUsable(player)) return false;
		const result = await player
			.chooseToUse({
				prompt: "平西：请使用一张【杀】",
				forced: true,
				addCount: false,
				filterCard(card, player2) {
					if (get.name(card, player2) != "sha") return false;
					return lib.filter.filterCard.apply(this, arguments);
				},
			})
			.forResult();
		return !!result?.bool;
	},
	async viewAsSha(player) {
		const card = { name: "sha", isCard: true };
		if (!player.hasUseTarget(card, void 0, false)) return false;
		const result = await player
			.chooseUseTarget({
				card,
				forced: true,
				addCount: false,
				prompt: "平西：视为使用一张【杀】",
			})
			.forResult();
		return !!result?.bool;
	},
	async doAction(player, choice, viewAs) {
		const self = lib.skill.threed_pingxi;
		if (choice == "recast") {
			if (viewAs) {
				// 「视为重铸」不耗素材：重铸的唯一结算结果是「弃一张摸一张」，视为版就只摸一张
				await player.draw();
				return true;
			}
			return await self.doRecast(player);
		}
		if (viewAs) return await self.viewAsSha(player);
		return await self.useSha(player);
	},
	async cost(event, trigger, player) {
		const self = lib.skill.threed_pingxi;
		const options = [];
		const keys = [];
		if (self.canRecast(player)) {
			keys.push("recast");
			options.push("重铸一张【杀】");
		}
		if (self.shaUsable(player)) {
			keys.push("sha");
			options.push("使用一张【杀】");
		}
		options.push("取消");
		const result = await player
			.chooseControl(options)
			.set("prompt", "平西：重铸或使用一张【杀】")
			.set("ai", () => {
				const me = get.player();
				// 有值得打的目标就出杀（真杀换对方一张杀 / 换一次免费摸牌），否则重铸保底
				if (keys.includes("sha") && me.hasValueTarget({ name: "sha", isCard: true })) return keys.indexOf("sha");
				if (keys.includes("recast")) return keys.indexOf("recast");
				return options.length - 1;
			})
			.forResult();
		const control = keys[result?.index];
		if (!control) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { choice: control } };
	},
	async content(event, trigger, player) {
		const self = lib.skill.threed_pingxi;
		const choice = event.cost_data?.choice;
		if (!choice) return;
		// 只在这里记一次技能日志：popup:false 已关掉引擎在 content 之前那次「无目标」记录
		// （content.js:3731-3735），目标选出来之后再 player.line 补连线。
		player.logSkill("threed_pingxi");
		// ① 你先执行选定的一项
		await self.doAction(player, choice);
		if (!player.isIn()) return;
		// ② 「然后指定一名其他角色」
		const targetResult = await player
			.chooseTarget("平西：指定一名其他角色", (card, player2, target) => target != player2)
			.set("ai", (target) => -get.attitude(get.player(), target) + (target.countCards("h") === 0 ? 3 : 0))
			.forResult();
		if (!targetResult?.bool || !targetResult.targets?.length) return;
		const target = targetResult.targets[0];
		if (!target?.isIn()) return;
		player.line(target);
		// ③ 「其需执行相同的操作」——由目标自己选（chooseControl），选项只给此刻可行的那些；
		//    「取消」= 不执行，等价于没做同一项。
		const options = [];
		const keys = [];
		if (self.canRecast(target)) {
			keys.push("recast");
			options.push("重铸一张【杀】");
		}
		if (self.shaUsable(target)) {
			keys.push("sha");
			options.push("使用一张【杀】");
		}
		options.push("不执行");
		let same = false;
		if (keys.length) {
			const sameResult = await target
				.chooseControl(options)
				.set(
					"prompt",
					`平西：${get.translation(player)}选择了${choice == "recast" ? "重铸一张牌" : "使用一张【杀】"}，请执行相同的操作`
				)
				.set("ai", () => {
					// 不做同一项就要白送你另一项 ⇒ 只要代价不亏本就照做
					const me = get.player();
					if (!keys.includes(choice)) return options.length - 1;
					if (choice == "sha") {
						return me.hasValueTarget({ name: "sha", isCard: true }) ? keys.indexOf("sha") : options.length - 1;
					}
					return keys.indexOf("recast");
				})
				.forResult();
			if (keys[sameResult?.index] === choice) same = await self.doAction(target, choice);
		}
		// ④ 「否则你视为执行另一项」——没做同一项（选了另一项 / 取消 / 根本做不到）都算「否则」；
		//    「视为」按字面不耗素材：另一项是【杀】⇒ 印虚拟杀（addCount:false）；
		//    另一项是重铸 ⇒ 取重铸唯一的结算结果，摸一张牌。
		if (!same && player.isIn()) {
			await self.doAction(player, choice == "recast" ? "sha" : "recast", true);
		}
	},
	ai: {
		threaten: 1.2,
	},
},

// === 望志（3D9J08 成公英）===
// 描述：当你获得牌后，你可以将其中一张黑桃牌置于武将牌上；你可以将所有“望志”牌当一张【杀】或【闪】使用或打出，此牌结算后你摸等量的牌。
// 实现：
//   ① 第一部分 gainAfter（原生 difa character/sp2.js:9200-9217 同款时机；「可以」⇒ cost 里 chooseCard 不 forced，
//      取消即不发动）：content 里 addToExpansion(card, "gain2").gaintag.add(技能id)
//      （原生 tuntian character/shenhua.js:4247-4249 同款；addToExpansion content.js:10721-10726 会按 gaintag 自动 markSkill）。
//   ② 第二部分是印牌技（印牌类技能标准.md）：
//      轴⑤「使用或打出」⇒ enable = ["chooseToUse", "chooseToRespond"]；
//      轴①素材 = 武将牌上的全部“望志”牌；轴③牌面运行时 ⇒ chooseButton + backup（顶层不放静态 viewAs，
//      否则 filterEnable index.js:10628-10635 会拿它替玩家判牌名，多牌名场景必错）；
//      backup 里 selectCard:-1 + position:"x" + filterCard 闭包只认这些牌 ⇒ check.js:57 的 `range[1] <= -1`
//      分支自动全选（noname/game/check.js:57），照原生 jibing character/mobile.js:22657-22727 与
//      starchengfeng character/sp2.js:3020-3090 的扩展区转化写法。
//   ③ 「此牌结算后你摸等量的牌」：useCardAfter / respondAfter 判 event.skill == "threed_wangzhi_backup"
//      （backup 的 skill 名由 content.js:4789 event.backup(`${event.buttoned}_backup`) 写入，原生
//      jibing 的 wangjing character/mobile.js:22772 同款判法），摸 trigger.cards.length 张。
//   ④ 呈现：marktext + intro.content/markcount "expansion"，**不写 mark: true**——
//      「牌在武将牌上才显示」这一档由 addToExpansion 的 gaintag 自动 markSkill 负责
//      （content.js:10721-10726），写 mark: true 会在技能挂上时就渲染一个空标记
//      （player.js:10959-10986）。原生 tuntian character/shenhua.js:4259-4263 与
//      jibing character/mobile.js:22756 都是这个写法。markcount 按 gaintag 数
//      （player.js:4710-4711），悬浮正文按 expansion 渲染。
threed_wangzhi: {
	audio: 2,
	enable: ["chooseToUse", "chooseToRespond"],
	marktext: "志",
	intro: {
		content: "expansion",
		markcount: "expansion",
	},
	// 预检通行证（响应与抵消.md「hiddenCard / 开窗预检」）：只认杀/闪，别为【无懈】或【桃】开窗
	hiddenCard(player, name) {
		if (name != "sha" && name != "shan") return false;
		return player.getExpansions("threed_wangzhi").length > 0;
	},
	filter(event, player) {
		// 首行放行：技能已点选后 filterCard 已被 backup 接管（印牌类技能标准.md §0.4）
		if (event.skill == "threed_wangzhi" || event._skill == "threed_wangzhi") return true;
		if (typeof event.filterCard != "function") return false;
		const cards = player.getExpansions("threed_wangzhi");
		if (!cards.length) return false;
		// ② 用假牌探窗口需不需要我这张牌，别自己猜 event.name
		return ["sha", "shan"].some((name) => event.filterCard(get.autoViewAs({ name, isCard: true }, cards), player, event));
	},
	chooseButton: {
		dialog(event, player) {
			const cards = player.getExpansions("threed_wangzhi");
			const names = ["sha", "shan"].filter((name) =>
				event.filterCard(get.autoViewAs({ name, isCard: true }, cards), player, event)
			);
			// dialog 必须返回 Dialog，不能裸 return（印牌类技能标准.md §7.10，
			// 引擎 content.js:4710-4734 拿到返回值立刻读 dialog.direct）
			if (!names.length) return ui.create.dialog("望志：没有可视为使用的牌");
			// vcard 按钮的 link 就是 [type, "", name]（ui/create/index.js:3078-3086），backup 靠 link[2] 取牌名
			const dialog = ui.create.dialog("望志", [names.map((name) => [get.type(name), "", name]), "vcard"]);
			// 只有一种可选牌面时不用让玩家再点一次
			if (names.length == 1) dialog.direct = true;
			return dialog;
		},
		check(button) {
			// 打出窗（闪响应等）的 getUseValue 常常是 0 或负，会让 AI 直接不选；
			// 照原生 starchengfeng character/sp2.js:3048-3057：非出牌阶段一律给 1。
			const evt = get.event();
			const parent = typeof evt?.getParent == "function" ? evt.getParent() : null;
			if (!parent || parent.type != "phase") return 1;
			return get.player().getUseValue({ name: button.link[2], isCard: true });
		},
		backup(links, player) {
			const name = links[0][2];
			const cards = player.getExpansions("threed_wangzhi").slice();
			return {
				audio: "threed_wangzhi",
				// 素材 = 扩展区全部“望志”牌；selectCard:-1 让引擎自动全选
				filterCard(card) {
					return cards.includes(card);
				},
				selectCard: -1,
				position: "x",
				viewAs: { name, isCard: true },
			};
		},
		prompt(links, player) {
			return `望志：将${get.cnNumber(player.getExpansions("threed_wangzhi").length)}张“望志”牌当【${get.translation(links[0][2])}】使用或打出`;
		},
	},
	group: ["threed_wangzhi_gain", "threed_wangzhi_draw"],
	onremove(player, skill) {
		const cards = player.getExpansions(skill);
		if (cards.length) player.loseToDiscardpile(cards);
	},
	subSkill: {
		// 第一部分：获得牌后，可将其中一张黑桃牌置于武将牌上
		gain: {
			audio: "threed_wangzhi",
			charlotte: true,
			trigger: { player: "gainAfter" },
			filter(event, player) {
				// 牌必须此刻还在手牌区（gain 完可能已被别的技能移走）
				return (event.cards || []).some((card) => get.suit(card) == "spade" && get.position(card, true) == "h");
			},
			async cost(event, trigger, player) {
				const cards = (trigger.cards || []).filter(
					(card) => get.suit(card) == "spade" && get.position(card, true) == "h"
				);
				if (!cards.length) {
					event.result = { bool: false };
					return;
				}
				const result = await player
					.chooseCard({
						position: "h",
						selectCard: 1,
						filterCard: (card) => cards.includes(card),
						prompt: "望志：将一张黑桃牌置于武将牌上",
					})
					// 不 forced ⇒ AI 由 chooseCard 的评分决定是否取消（ai.basic.chooseCard 取最高分，<=0 即放弃）。
					// 望志牌可反复当【杀】/【闪】，结算后还摸回等量牌，所以基本都该存；
					// 只是别把关键时刻的【桃】/【无懈】换成杀闪，也别存本来就等价的【杀】/【闪】。
					.set("ai", (card) => {
						const name = get.name(card);
						let score = 6 - get.value(card);
						if (name == "sha" || name == "shan") score -= 2;
						if (name == "tao" || name == "wuxie") score -= 4;
						return score;
					})
					.forResult();
				if (!result?.bool || !result.cards?.length) {
					event.result = { bool: false };
					return;
				}
				event.result = { bool: true, cost_data: { card: result.cards[0] } };
			},
			async content(event, trigger, player) {
				const card = event.cost_data?.card;
				if (!card || get.position(card, true) != "h") return;
				const next = player.addToExpansion(card, "gain2");
				next.gaintag.add("threed_wangzhi");
				await next;
			},
		},
		// 第二部分收尾：此牌结算后摸等量的牌
		draw: {
			audio: "threed_wangzhi",
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: ["useCardAfter", "respondAfter"] },
			filter(event, player) {
				return event.skill == "threed_wangzhi_backup" && (event.cards || []).length > 0;
			},
			async content(event, trigger, player) {
				const num = (trigger.cards || []).length;
				if (num > 0) await player.draw(num);
				// 牌全部用掉后刷新标记：没写 mark:true，引擎不会自动收
				// （player.js:4738 只在 mark == "auto" 时 unmarkSkill）
				if (player.getExpansions("threed_wangzhi").length) player.updateMark("threed_wangzhi");
				else player.unmarkSkill("threed_wangzhi");
			},
		},
	},
	ai: {
		// 「使用或打出」双用：两个标签都不拒 arg（印牌类技能标准.md §4）
		respondSha: true,
		respondShan: true,
		skillTagFilter(player) {
			return player.getExpansions("threed_wangzhi").length > 0;
		},
		order(item, player) {
			if (player?.getExpansions("threed_wangzhi").length) return 6;
			return 1;
		},
		result: { player: 1 },
	},
},

// === 示俭（3D9J03 董和）===
// 描述：转换技，当一张①基本牌②装备牌③锦囊牌不因使用而置入弃牌堆时，你可以令一名非当前回合角色获得此牌，
//   或令当前回合角色交给你一张牌。
// 七问：
//   谁   = 触发者是董和（global 监听，牌可以是任何人的）；受影响者 = 非当前回合角色 / 当前回合角色。
//   何时 = 「不因使用而置入弃牌堆」之后 ⇒ loseAfter / cardsDiscardAfter（After 档）。
//   条件 = 进入弃牌堆的那张牌的类别 === 当前态对应的类别（类别表可被〖整风〗改写）。
//   代价 = 无（纯收益型触发，但有「令当前回合角色交给你一张牌」的对手让渡）。
//   效果 = 二选一：①非当前回合角色获得此牌；②当前回合角色交给你一张牌。
//   持续 = 立即；随后 changeZhuanhuanji 推进到下一态（三态轮转）。
//   边界 = 同一次牌移动可能有多张同类牌 ⇒ getIndex 按「张」拆成多个触发；牌已不在弃牌堆则不结算。
//
// 事件口径（原生 zhenbian newjiang.js:3610 / tianren xianding.js:14390 / olsbwujing onlyOL.js:6953 同款）：
//   · lose：只认 position === 弃牌堆。使用/打出的牌先失去到处理区（ui.ordering）再 flush，position 对不上，
//     所以「因使用」被自然排除；批量弃置（discardMultiple）的子 lose 的 position 就是弃牌堆，会被算进来。
//   · cardsDiscard：结算区 flush 进弃牌堆；parent 是 orderingDiscard 时 relatedEvent 是 useCard/respond，
//     其中只有 useCard 算「因使用」（打出 ≠ 使用，与原生口径一致）。
//   去重：同一张牌只会经历「一次 lose(→弃牌堆)」或「一次 cardsDiscard」，两条入口不会重复计数。
threed_shijian: {
	audio: 2,
	// 三态转换技：本扩不启用旋转转换图，状态由 storage 手动轮转。
	categories: () => ["转换技"],
	mark: true,
	marktext: "俭",
	intro: {
		// 角标 = 当前态序号 1/2/3（storage 是累加值不取模，必须 %3，原生 chashui_shimi chashui.js:11354 同款）
		markcount(storage) {
			const n = typeof storage == "number" ? storage : 0;
			return (((n % 3) + 3) % 3) + 1;
		},
		// 与技能面板同源：都走 lib.dynamicTranslate，避免两处各写一份类别表而漂移（AGENTS §6）
		content(storage, player) {
			// dynamicTranslate 在本文件末尾才赋值；mark 可能在注册完成前就被渲染，兜底成基础描述
			const fn = lib.dynamicTranslate?.threed_shijian;
			return typeof fn == "function" ? fn(player, "threed_shijian") : lib.translate.threed_shijian_info || "示俭";
		},
	},
	init(player, skill) {
		if (typeof player.storage[skill] != "number") player.storage[skill] = 0;
	},
	// 类别表是示俭的状态（由整风写入），随示俭一起清理；只写 true 会留下孤儿 threed_shijian_types
	onremove(player, skill) {
		delete player.storage[skill];
		delete player.storage.threed_shijian_types;
	},
	trigger: { global: ["loseAfter", "cardsDiscardAfter"] },
	// 先列出本次弃置的所有牌，再由 filter 按结算当时的示俭状态逐张筛选。
	getIndex(event, player) {
		return lib.threedShijianDiscarded(event);
	},
	filter(event, player, name, card) {
		if (!player.isIn() || !card) return false;
		// 拒绝不换态，后续同类牌仍可询问；发动后换态，剩余非同类的牌自动失去资格。
		return get.position(card, true) == "d" && get.type2(card) === lib.threedShijianType(player);
	},
	async cost(event, trigger, player) {
		const card = event.indexedData;
		const current = _status.currentPhase;
		const others = game.filterPlayer((target) => target.isIn() && target !== current);
		const actions = [];
		const choiceList = [];
		if (others.length) {
			actions.push("give");
			choiceList.push(`令一名非当前回合角色获得${get.translation(card)}`);
		}
		if (current && current.isIn() && current.countCards("he") > 0) {
			actions.push("take");
			choiceList.push(`令${get.translation(current)}交给你一张牌`);
		}
		if (!actions.length) {
			event.result = { bool: false };
			return;
		}
		let aiChoice = "cancel2";
		if (current && current !== player && get.attitude(player, current) < 0 && current.countCards("he") > 0) {
			aiChoice = actions.indexOf("take");
		} else if (others.some((p) => get.attitude(player, p) > 0)) {
			aiChoice = actions.indexOf("give");
		}
		const result = await player
			.chooseControl(choiceList)
			.set("prompt", get.prompt2("threed_shijian"))
			// ⚠️ 不传 dialogcontrol：该模式把 controls 里的 "cancel2" 渲染成**选项文字**（content.js:7568-7587）；
			//    不传时走 ui.create.control（content.js:7614），cancel2 由引擎渲染成底部「取消」按钮。
			.set("choice", aiChoice)
			.set("ai", () => get.event().choice)
			.forResult();
		const action = result?.control && result.control !== "cancel2" ? actions[result.index] : "cancel2";
		if (!result || action === "cancel2") {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { control: action } };
		if (action === "give") {
			const pick = await player
				.chooseTarget(
					`示俭：令一名非当前回合角色获得${get.translation(card)}`,
					(card2, player2, target) => target.isIn() && target !== _status.currentPhase,
					true
				)
				.set("ai", (target) => get.attitude(get.player(), target))
				.forResult();
			if (!pick?.bool || !pick.targets?.length) {
				event.result = { bool: false };
				return;
			}
			event.result.targets = pick.targets;
		}
	},
	async content(event, trigger, player) {
		const card = event.indexedData;
		const control = event.cost_data?.control;
		if (card && get.position(card, true) == "d") {
			if (control == "give") {
				const target = event.targets?.[0];
				if (target && target.isIn()) await target.gain({ cards: [card], animate: "gain2" });
			} else if (control == "take") {
				const current = _status.currentPhase;
				if (current && current.isIn() && current.countCards("he") > 0) {
					await current
						.chooseToGive(player, "he", true, `示俭：交给${get.translation(player)}一张牌`)
						.forResult();
				}
			}
		}
		player.storage.threed_shijian = ((player.storage.threed_shijian || 0) + 1) % 3;
		player.markSkill("threed_shijian");
	},
},

// === 整风（3D9J03 董和）===
// 描述：出牌阶段限一次，你可以观看一名手牌不少于你的角色的手牌，然后你可以将你与其共计三张不同类别的手牌
//   依次置于武将牌上后获得原“整风”牌；“整风”牌的类别依次替换“示俭”中每个状态的类别。
// 七问：
//   谁   = 董和发动；目标 = 手牌数 ≥ 董和手牌数的角色（含自己）。
//   何时 = 出牌阶段（enable:"phaseUse"），限一次（usable:1）。
//   条件 = 目标手牌数不少于你；「三张不同类别」= 基本/装备/锦囊三类各一张（get.type2 把延时锦囊并入锦囊）。
//   代价 = 三张手牌（你与其合计）离开手牌区；但「获得原整风牌」把上一次的三张收回来。
//   效果 = ①观看目标手牌；②三张不同类别的牌置于武将牌上（gaintag = 技能 id）；③获得原「整风」牌；
//         ④把这三张的类别按选择顺序写进示俭的三态类别表。
//   持续 = 「整风」牌常驻武将牌上直到下次发动 / 技能移除；类别改写是永久的（直到再次发动）。
//   边界 = 首次发动时没有「原整风牌」⇒ 只上置不获得；手牌凑不出三类 ⇒ 只能观看，不能上置。
threed_zhengfeng: {
	audio: 2,
	enable: "phaseUse",
	usable: 1,
	mark: true,
	marktext: "整",
	intro: { content: "expansion", markcount: "expansion" },
	filter(event, player) {
		return game.hasPlayer((target) => lib.skill.threed_zhengfeng.filterTarget(null, player, target));
	},
	filterTarget(card, player, target) {
		return target.isIn() && target.countCards("h") >= player.countCards("h");
	},
	async content(event, trigger, player) {
		const target = event.target;
		player.logSkill("threed_zhengfeng", target);
		// 「观看」：目标不是自己时才需要开窗口（viewHandcards 内部已判 isMine/在线，AI 与真人同源）
		if (target !== player) await player.viewHandcards(target);
		// 第二个「可以」：是否真的上置三张牌（取消 = 只看牌，不再上置）
		if (!lib.threedZhengfengCanPlace(player, target)) return;
		const bool = await player
			.chooseBool("整风：是否将你与其共计三张不同类别的手牌依次置于武将牌上？")
			.set("ai", () => get.attitude(player, target) < 0 || player.getExpansions("threed_zhengfeng").length >= 3)
			.forResult();
		if (!bool?.bool) return;
		// 选牌窗口：同时展示双方手牌，按点击顺序「依次」上置（ui.selected.buttons 是点击顺序）
		const dialog = ["整风：将你与其共计三张不同类别的手牌依次置于武将牌上"];
		if (player.countCards("h")) dialog.push('<div class="text center">你的手牌</div>', player.getCards("h"));
		if (target !== player && target.countCards("h")) {
			dialog.push(`<div class="text center">${get.translation(target)}的手牌</div>`, target.getCards("h"));
		}
		const result = await player
			.chooseButton(3, true)
			.set("createDialog", dialog)
			// filterButton 每次 game.check() 重算（check.js:102 → processSelection），
			// 所以读 ui.selected.buttons 做「类别互不相同」的联动限制是成立的（原生 dcqiangzhi 同款）
			.set("filterButton", (button) => {
				const card = button.link;
				const owner = get.owner(card);
				if (!owner) return false;
				// 只认双方手牌区的牌（已在扩展区/装备区的同名牌不算）
				if (!owner.getCards("h").includes(card)) return false;
				const type = get.type2(card);
				return !ui.selected.buttons.some((selected) => get.type2(selected.link) === type);
			})
			.set("ai", (button) => {
				const me = get.player();
				const owner = get.owner(button.link);
				if (owner === me) return 6 - get.value(button.link, me);
				if (owner && get.attitude(me, owner) < 0) return 20 + get.value(button.link, owner);
				return 6 - get.value(button.link, owner || me);
			})
			.forResult();
		if (!result?.bool || result.links?.length !== 3) return;
		const links = result.links.slice(0);
		// ⚠️ 先快照旧的「整风」牌：新牌上置后它们同处扩展区、同 gaintag，事后就分不出来了
		const old = player.getExpansions("threed_zhengfeng").slice(0);
		const next = player.addToExpansion(links, "gain2");
		next.gaintag.add("threed_zhengfeng");
		await next;
		// 「整风」牌的类别依次替换「示俭」中每个状态的类别
		player.storage.threed_shijian_types = links.map((card) => get.type2(card));
		game.log(
			player,
			"将",
			"#g〖示俭〗",
			"的三个状态类别依次改为",
			links.map((card) => `#g${get.translation(get.type2(card))}牌`).join("、")
		);
		if (old.length) await player.gain({ cards: old, animate: "gain2" });
		player.updateMarks();
	},
	onremove(player, skill) {
		const cards = player.getExpansions(skill);
		if (cards.length) player.loseToDiscardpile(cards);
	},
	ai: {
		order: 6,
		result: {
			player: 1,
			target(player, target) {
				const canPlace = lib.threedZhengfengCanPlace(player, target);
				const expLen = player.getExpansions("threed_zhengfeng").length;
				if (target === player) return canPlace && expLen >= 3 ? 2 : 0.2;
				if (get.attitude(player, target) < 0) return canPlace ? 5 : 0.5;
				return canPlace && expLen >= 3 ? 1 : 0;
			},
		},
	},
},

// === 肆立（3D9J06 濮阳兴）===
// 描述：每轮限一次，当其他角色受到伤害后，你可以指定另一名角色，若受到下一次伤害的不为你指定的角色，其回复1点体力。
// 实现：
//   ① 时机/次数：global damageAfter（「其他角色受到伤害后」，loop 自动后缀）+ round:1
//      （「每轮限一次」用引擎字段全托管：logSkill 写 player.js:9758-9762，roundStart 清 11166-11168，
//       触发技的可用性判定在 library/index.js:10564）。不用手写 storage 记账。
//   ② 「可以」：cost 里 chooseTarget，带取消路径（result.bool=false 即不发动、不扣次数）。
//   ③ 目标「另一名角色」：三国杀固定用语里「另一名」是相对**紧邻上文的那个角色**说的
//      （原生同款：劝架 collab.js:12482「其他角色于其回合内对另一名角色造成伤害后」——
//       此处的「另一名」正是相对伤害来源而言）。所以这里 = 除「刚受到伤害的角色」以外的角色，
//      **不排除你自己**（描述写的是「另一名」而不是「其他角色」）：
//      指定自己 → 下一次伤害打到别人身上，你回复1点体力，这是这套设计的核心收益。
//   ④ 「下一次伤害」是跨回合的单次监听：不能用 addTempSkill(phaseAfter)（伤害可能下一轮才来），
//      所以用常驻 subSkill threed_sili_watch 手动 addSkill/removeSkill，命中即消费（只判一次）。
//      原生同款：zhiwei2 huicui.js:17722（storage 存玩家对象 + addSkill 常驻监听 + 命中自摘）。
//      ⚠️ 只存**一个**待结算目标：描述里「你指定的角色」是定指单数，所以新一次指定会顶替
//      上一次未结算的指定（正常情况下伤害每轮都会发生，两者几乎等价；取单值可把效果封顶在
//      1 点回复，不会因为跨轮累积出「一次伤害回复多人」）。
//   ⑤ 「其」= 你指定的角色：下一次伤害的承受者 ≠ 指定角色 ⇒ 指定角色回复1点体力；
//      无论命中与否都清掉状态（「下一次」是一次性的，命中/未命中都只判一次）。
//   ⑥ 边界：指定角色已离场/死亡 ⇒ 只清理不回复；技能被移除 ⇒ onremove 一并清 storage 与监听。
//   ⑦ 触发顺序：发动时给原伤害打 threed_sili_source 标记；addSkill 会把 watch 补进当前
//      arrangeTrigger，watch 的 filter 必须排除这个标记，才能保证只消费“下一次”伤害。
threed_sili: {
	audio: 2,
	round: 1,
	trigger: { global: "damageAfter" },
	filter(event, player) {
		// 其他角色受到伤害后，且场上存在「除刚受伤者以外」的角色可指定（含你自己）
		return event.player !== player && game.hasPlayer((current) => current !== event.player && current.isIn());
	},
	async cost(event, trigger, player) {
		// 闭包捕获受伤者：cost 是 async（AsyncCompiler 直接复用原函数，闭包不丢），
		// 不依赖 _status.event 在 filterTarget 被调时恰好指向本事件。
		const hurt = trigger.player;
		const result = await player
			.chooseTarget("肆立：指定一名角色", (card, player2, target) => target !== hurt && target.isIn())
			.set("prompt2", "若下一次伤害不由此角色承受，其回复1点体力")
			.set("ai", (target) =>
				target.isDamaged() ? get.recoverEffect(target, player, player) : get.attitude(player, target) * 0.05
			)
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { target: result.targets[0] } };
	},
	async content(event, trigger, player) {
		const target = event.cost_data?.target;
		if (!target?.isIn()) return;
		player.logSkill("threed_sili", target);
		// 状态挂在技能自己的 storage 上，intro.content 直接读同一处（同源）
		player.storage.threed_sili = target;
		// addSkill 会把新监听补进当前 arrangeTrigger，标记原伤害，避免“下一次”被本次发动伤害消费
		trigger.threed_sili_source = true;
		player.addSkill("threed_sili_watch");
		player.markSkill("threed_sili");
		game.log(player, "指定了", target);
	},
	onremove(player) {
		delete player.storage.threed_sili;
		player.removeSkill("threed_sili_watch");
	},
	mark: true,
	intro: {
		name: "肆立",
		// 待结算目标恒为 1 个，数字角标没有信息量
		nocount: true,
		content(storage, player) {
			const target = player.storage.threed_sili;
			if (!target) return "当前未指定角色";
			return `当前指定：${get.translation(target)}<br>若下一次伤害不由此角色承受，其回复1点体力`;
		},
	},
	subSkill: {
		// 「下一次伤害」的一次性监听：命中即自行摘除
		watch: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { global: "damageAfter" },
			filter(event, player) {
				return !!player.storage.threed_sili && !event.threed_sili_source;
			},
			async content(event, trigger, player) {
				const target = player.storage.threed_sili;
				// 先消费状态再判定：无论命中与否，「下一次」都只判一次
				delete player.storage.threed_sili;
				player.removeSkill("threed_sili_watch");
				player.unmarkSkill("threed_sili");
				if (!target?.isIn()) return;
				// 受到下一次伤害的正是被指定的角色 ⇒ 不回复
				if (trigger.player === target) return;
				// 注意：这里不能 logSkill("threed_sili")——带 round 的技能 logSkill 会重写
				// threed_sili_roundcount（player.js:9758-9762），等于把冷却又刷新一轮。
				game.log(player, "发动了", "#g〖肆立〗", "：", target, "回复1点体力");
				await target.recover();
			},
		},
	},
},

// === 辛土（3D9J06 濮阳兴）===
// 描述：锁定技，摸牌阶段开始时，你展示牌堆顶的四张牌并依次使用之（无法使用则不使用），
//   然后若你此次使用的牌数：不小于X，你弃置装备区里的一张牌；大于X，你结束摸牌阶段（X为你当前的体力值）。
// 实现：
//   ① 时机：phaseDrawBegin —— loop 在 phaseDraw 的 Before→Begin 处自动派发（gameEvent.js:220-230），
//      早于显式 phaseDrawBegin1/2（content.js:4397-4400），所以此时取牌/用牌不会干扰本次摸牌数。
//   ② 取牌与展示：get.cards(4) 从牌堆顶取 4 张 → game.cardsGotoOrdering 进处理区
//      （引擎会挂 orderingDiscard：技能事件结束后，仍在处理区的牌自动进弃牌堆，content.js:2594-2645，
//       所以「无法使用」的牌不用自己弃）→ player.showCards 亮给全场。
//   ③ 依次使用：player.hasUseTarget(card) 判「能否使用」，不能则跳过（= 无法使用则不使用）；
//      能用则 chooseUseTarget({card, forced:true})。
//      同款原生：olkuisi character/sp.js:21465、xinfu_denglou character/sp.js:46307
//      （都是「牌堆顶取牌 → 逐张 chooseUseTarget」）。
//      ⚠️ 这里**故意不传 addCount:false / nodistance**：描述只说「使用之」，
//      没有任何「不计次数」「无距离限制」的字样，所以这些牌走完全正常的牌规则
//      （距离照算、杀照占次数）。传 addCount:false 会让本回合已出过杀的人还能再用一张，
//      那是描述里没有的放宽，属于给技能偷偷加效果。
//      若某张牌因次数/距离确实用不了，chooseUseTarget 会自己返回 bool:false
//      （content.js:2234-2238 先查 cardEnabled/cardUsable），不计入 used，也不会卡住。
//   ④ 结算顺序按描述：先比 X（此处读 player.hp = 结算时的当前体力值），
//      used >= X 且装备区有牌 ⇒ 强制弃置装备区一张（原生同款 chooseToDiscard("e", true)）；
//      used > X ⇒ trigger.finish() 结束摸牌阶段。
//      R27：结束「当前阶段」只 finish 该阶段自己的事件，绝不动 getParent("phase")；
//      finish 后 loop 仍会走 End/After 与 orderingDiscard（gameEvent.js:226-250），不会吞后续阶段。
threed_xintu: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "phaseDrawBegin" },
	async content(event, trigger, player) {
		player.logSkill("threed_xintu");
		const cards = get.cards(4);
		if (!cards.length) return;
		await game.cardsGotoOrdering(cards);
		await player.showCards(cards, "辛土：展示牌堆顶的四张牌");
		let used = 0;
		for (const card of cards.slice(0)) {
			if (!player.isIn()) break;
			// 无法使用则不使用
			if (!player.hasUseTarget(card)) continue;
			const result = await player
				.chooseUseTarget({
					card,
					forced: true,
				})
				.forResult();
			if (result?.bool) used++;
		}
		const X = player.hp;
		game.log(player, `辛土：本次使用了${get.cnNumber(used)}张牌（X=${get.cnNumber(X)}）`);
		if (used >= X && player.countCards("e") > 0) {
			await player.chooseToDiscard("e", true, "辛土：弃置装备区里的一张牌");
		}
		if (used > X) {
			game.log(player, "结束了摸牌阶段");
			trigger.finish();
		}
	},
},

// === 探骊（3D9J04 宗预）===
// 描述：其他角色使用的装备牌结算后，你可以使用一张手牌，于此牌结算后选择一项：
//   1、你摸一张牌，令其弃置该装备牌；2、其摸一张牌，你将该装备牌置入另一名角色的装备区。
// 七问：
//   谁   = 宗预发动；「其」= 使用该装备牌的其他角色；选项二的落点 = 除「其」以外的一名角色（含宗预）。
//   何时 = global useCardAfter（装备牌结算完毕；loop 自动后缀 After，gameEvent.js:249）。
//   条件 = 使用者不是宗预；牌是装备牌；该装备牌（单张实体牌）已在使用者装备区；宗预有能用的手牌。
//   代价 = 使用一张手牌（走正常使用规则：距离/次数/目标全按牌自身，不额外放宽）。
//   效果 = 该手牌结算后二选一：①宗预摸1张并令其弃置该装备牌；②其摸1张，该装备牌置入另一名角色的装备区。
//   持续 = 立即。
//   边界 = 该装备牌已离开装备区 ⇒ filter 直接不触发（两个选项都无意义，避免「白用一张手牌」）；
//          选项二必须有能装备该牌的落点；某一项不可行时只列另一项；两项都不可行则不询问。
// 引擎依据：
//   · useCardAfter 时装备已装好：useCard → equipCard（content.js:3197）→ player.equip → content.equip
//     的 handleEquip → addVirtualEquip（content.js:993、player.js:15244）。
//   · 普通装备牌（单张实体牌）直接作为 VCard 进装备区，故 get.position(card)=="e"、
//     get.owner(card)=使用者（get/index.js:3780）。
//   · 「使用一张手牌」必须 chooseToUse 单对象模式 + chooseonly（player.js:5640、content.js:4814）：
//     chooseonly 下引擎不自动使用，结果包在 result.cost_data.result 里，由本技能显式 useResult。
//   · 「令其弃置指定牌」用 modedDiscard（尊重 canBeDiscarded 保护，player.js:7835）。
//   · 落点合法性用 canEquip(card, true)：替换沿用引擎 replaceEquip 流程（content.js:842-1108），
//     故 equip 内部那句 canEquip(card2) 在替换后必然通过，不会误弃置。
threed_tanli: {
	audio: 2,
	trigger: { global: "useCardAfter" },
	filter(event, player) {
		if (!event.player || event.player === player) return false;
		if (!event.card || get.type(event.card) !== "equip") return false;
		// 只处理「一张实体装备牌」的正常使用：此时底牌本身就在使用者装备区里
		// （content.equip → addVirtualEquip 对非转化牌直接复用底牌，content.js:1048/993）。
		if (event.cards?.length !== 1) return false;
		const card = event.cards[0];
		if (!card || get.position(card) !== "e") return false;
		if (get.owner(card) !== event.player) return false;
		// 必须有「用出去有意义」的手牌，否则只是弹一个空窗让人取消
		return player.hasCard((card2) => player.hasUseTarget(card2), "h");
	},
	async cost(event, trigger, player) {
		const equipCard = trigger.cards[0];
		// 「可以」：这个使用窗同时就是「是否发动」的入口，取消 = 不发动、不消耗任何东西。
		const result = await player
			.chooseToUse({
				prompt: get.prompt2("threed_tanli"),
				position: "h",
				chooseonly: true,
			})
			.forResult();
		if (!result?.bool || !result.cards?.length) {
			event.result = { bool: false };
			return;
		}
		// 只透传纯数据，避免把 chooseToUse 的 cost_data 自引用带进来（联机会序列化失败）
		event.result = {
			bool: true,
			cost_data: {
				equipCard,
				use: {
					card: result.card,
					cards: result.cards.slice(0),
					targets: (result.targets || []).slice(0),
					skill: result.skill,
				},
			},
		};
	},
	async content(event, trigger, player) {
		const { equipCard, use } = event.cost_data;
		const user = trigger.player;
		// 走引擎自己的 useResult：onresult / onuse / logSkill / 归因 / addCount 全部由它托管。
		const useEvent = player.useResult(use, event);
		if (useEvent) await useEvent;
		// —— 于此牌结算后 ——
		const stillEquipped = get.position(equipCard) == "e" && get.owner(equipCard) === user;
		const moveTargets = stillEquipped
			? game.filterPlayer((current) => current !== user && current.isIn() && current.canEquip(equipCard, true))
			: [];
		const keys = [],
			list = [];
		if (stillEquipped) {
			keys.push("discard");
			list.push("你摸一张牌，令其弃置该装备牌");
		}
		if (moveTargets.length) {
			keys.push("move");
			list.push("其摸一张牌，你将该装备牌置入另一名角色的装备区");
		}
		if (!keys.length) return;
		const result = await player
			.chooseControl(list)
			.set("dialogcontrol", true)
			.set("prompt", "探骊：于此牌结算后选择一项")
			.set("keys", keys)
			.set("user", user)
			.set("equipCard", equipCard)
			.set("moveTargets", moveTargets)
			.set("ai", () => {
				const evt = get.event();
				const me = get.player();
				const keys2 = evt.keys;
				if (keys2.length === 1) return 0;
				// 其是敌人：两项都能拔掉其装备，但选项一还能白摸一张，优先选项一
				if (get.attitude(me, evt.user) < 0) return keys2.indexOf("discard");
				// 其是友方：两项都会让其失去装备，但选项二至少把牌留在队友手里
				const good = evt.moveTargets.some((current) => get.attitude(me, current) > 0 && get.equipValue(evt.equipCard, current) > 0);
				return keys2.indexOf(good ? "move" : "discard");
			})
			.forResult();
		const key = keys[result?.index] || null;
		if (key === "discard") {
			await player.draw();
			// 尊重 canBeDiscarded 保护：modedDiscard 会把受保护的牌留在原处
			if (get.position(equipCard) == "e" && get.owner(equipCard) === user) {
				await user.modedDiscard({ cards: [equipCard], discarder: player });
			}
		} else if (key === "move") {
			await user.draw();
			const resultx = await player
				.chooseTarget({
					prompt: `探骊：将${get.translation(equipCard)}置入一名角色的装备区`,
					filterTarget(card, player2, target) {
						const evt = get.event();
						return target !== evt.user && target.isIn() && target.canEquip(evt.equipCard, true);
					},
					ai(target) {
						const evt = get.event();
						return get.attitude(get.player(), target) * (2 + get.value(evt.equipCard, target));
					},
				})
				.set("user", user)
				.set("equipCard", equipCard)
				.forResult();
			const target = resultx?.targets?.[0];
			// 选目标期间状态可能已变，落点前再核一次
			if (target?.isIn() && get.position(equipCard) == "e" && get.owner(equipCard) === user && target.canEquip(equipCard, true)) {
				player.line(target, "green");
				await target.equip(equipCard);
			}
		}
	},
},

// === 等竞（3D9J04 宗预）===
// 描述：锁定技，你没有牌的装备栏视为装备着场上牌唯一最多的其他角色装备区里对应子类别的牌。
// 七问：
//   谁   = 宗预；参照者 = 「其他角色」里装备区牌数唯一最多的那名（严格大于其余每一名，且至少 1 张）。
//   何时 = 锁定技常驻；任何可能改变装备区分布的时机都重算（见 trigger）。
//   条件 = 宗预该装备栏没有牌（hasEmptySlot 同时排除已废除的栏，符合「没有牌」的直觉）。
//   代价 = 无（锁定技，无询问、无消耗）。
//   效果 = 该栏视为装备着参照者装备区里对应子类别的那张牌（按牌名 addExtraEquip），
//          并额外获得该牌的装备技能（addAdditionalSkill，olfuzai 同款）；
//          距离/攻击范围另由 mod 补齐（addExtraEquip 只影响显示，不进 vcardsMap.equips）。
//   持续 = 状态同步，随装备区变化实时重算。
//   边界 = 参照者不存在 / 并列最多 / 最多为 0 ⇒ 清空视为装备；参照者该子类别无牌 ⇒ 该栏留空；
//          装备栏被废除 ⇒ hasEmptySlot 为假，自动不显示。
// 引擎依据：
//   · addExtraEquip/removeExtraEquip（player.js:413/440）→ $handleEquipChange（player.js:14992）
//     用 get.subtype(name) 决定落在哪一栏，并且只在该栏 hasEmptySlot 时渲染（15084-15117）。
//   · extraEquip **不**写入 vcardsMap.equips，故 getVEquips/getEquipRange 读不到它：
//     装备技能必须 addAdditionalSkill 补（olfuzai onlyOL.js:4678-4681），
//     距离/攻击范围必须用 mod 补（twhuangzhu tw.js:7048-7060）。
//   · 刷新时机照抄 olfuzai_equip（onlyOL.js:4627-4630）：装备区/判定区/扩展区/手牌变化都重算。
//   · 重算前先比签名，避免每次 gainAfter 都 remove+add 造成无意义的 broadcast 抖动。
threed_dengjing: {
	audio: 2,
	locked: true,
	forced: true,
	popup: false,
	silent: true,
	trigger: {
		global: [
			"phaseBefore",
			"loseAfter",
			"loseAsyncAfter",
			"equipAfter",
			"addToExpansionAfter",
			"addJudgeAfter",
			"gainAfter",
		],
		player: ["enterGame", "disableEquipAfter", "enableEquipAfter", "changeSkillsAfter"],
	},
	// 只在「应当视为装备的内容」真的变了才进 content：addExtraEquip/addAdditionalSkill 本身
	// 也会引发 changeSkills 之类的连锁事件，没有这道闸就会反复 remove+add 抖动。
	filter(event, player) {
		return lib.threedDengjingSignature(player) !== (player.storage.threed_dengjing_sig || "");
	},
	init(player, skill) {
		lib.threedDengjingSync(player, skill);
	},
	onremove(player, skill) {
		player.removeExtraEquip(skill);
		player.removeAdditionalSkill(skill);
		player.setStorage("threed_dengjing_names", []);
		delete player.storage.threed_dengjing_sig;
	},
	async content(event, trigger, player) {
		lib.threedDengjingSync(player, "threed_dengjing");
	},
	mod: {
		// 视为装备的武器/坐骑不写入 vcardsMap.equips，getEquipRange/getGlobalFrom/To 读不到，
		// 因此在这里按牌名把距离加成补回去（与 twhuangzhu 同款思路）。
		attackRange(player, num) {
			return num - lib.threedDengjingDistance(player, "attackFrom");
		},
		globalFrom(from, to, distance) {
			return distance + lib.threedDengjingDistance(from, "globalFrom");
		},
		globalTo(from, to, distance) {
			return distance + lib.threedDengjingDistance(to, "globalTo");
		},
	},
},
// === 侠行 ===
// 描述：转换技，①一名角色处于濒死状态时/其回合开始时，你可以将一张牌置于牌堆顶，
//       视为其使用一张【桃】/【酒】；②当你需要使用一张【杀】（无次数限制）或【闪】时，你可以视为使用之，然后摸一张牌。
//   状态 = storage.threed_xiaxing：false/undefined 为①，true 为②；zhuanhuanji:true 提供传统两态旋转 mark。
//   ① 与② 不同时开放：① 成功后转②，② 的虚拟杀/闪实际使用后转①并摸一张。
threed_xiaxing: {
	audio: 2,
	zhuanhuanji: true,
	mark: true,
	marktext: "☯",
	intro: {
		name: "侠行",
		content(storage) {
			return storage
				? "②当你需要使用一张【杀】（无次数限制）或【闪】时，你可以视为使用之，然后摸一张牌。"
				: "①一名角色处于濒死状态时/其回合开始时，你可以将一张牌置于牌堆顶，视为其使用一张【桃】/【酒】。";
		},
	},
	trigger: { global: ["dying", "phaseBegin"] },
	group: ["threed_xiaxing_use", "threed_xiaxing_draw"],
	mod: {
		cardUsable(card) {
			if (card?.name === "sha" && card?.storage?.threed_xiaxing) return Infinity;
		},
	},
	filter(event, player, name) {
		if (player.storage.threed_xiaxing) return false;
		const target = event.player;
		if (!target || !target.isIn()) return false;
		if (!player.countCards("he")) return false;
		const dying = name === "dying";
		if (dying && target.hp > 0) return false;
		if (dying) return Boolean(lib.filter.cardSavable({ name: "tao", isCard: true }, target, target));
		return target.canUse({ name: "jiu", isCard: true }, target);
	},
	async cost(event, trigger, player) {
		const target = trigger.player;
		const dying = event.triggername === "dying";
		const vname = dying ? "tao" : "jiu";
		event.result = await player
			.chooseCard("he", `侠行：将一张牌置于牌堆顶，视为${get.translation(target)}使用一张【${get.translation(vname)}】？`)
			.set("targetx", target)
			.set("dyingx", dying)
			.set("ai", (card) => {
				const { player: player2, targetx, dyingx } = get.event();
				let value;
				if (dyingx) {
					const att = get.attitude(player2, targetx);
					if (att <= 0) return 0;
					value = att > 2 ? 7 : 4;
				} else if (targetx === player2) {
					value = player2.hasCard((c) => get.name(c, player2) === "sha" && player2.hasValueTarget(c), "h") ? 5 : 2;
				} else {
					value = 0.5;
				}
				return value - get.value(card, player2);
			})
			.forResult();
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		const dying = event.triggername === "dying";
		const vname = dying ? "tao" : "jiu";
		const card = event.cards[0];
		await player.lose(card, ui.cardPile, "insert");
		game.log(player, "将", "#y一张牌", "置于了牌堆顶");
		await target.useCard(get.autoViewAs({ name: vname, isCard: true }), target);
		player.changeZhuanhuanji("threed_xiaxing");
	},
	subSkill: {
		use: {
			audio: 2,
			charlotte: true,
			enable: "chooseToUse",
			hiddenCard(player, name) {
				if (name !== "sha" && name !== "shan") return false;
				return Boolean(player.storage.threed_xiaxing);
			},
			filter(event, player) {
				if (!player.storage.threed_xiaxing) return false;
				if (event.type === "wuxie") return false;
				for (const name of ["sha", "shan"]) {
					const vcard = { name, isCard: true, storage: { threed_xiaxing: true } };
					if (event.filterCard(vcard, player, event)) return true;
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const vcards = [];
					for (const name of ["sha", "shan"]) {
						const vcard = { name, isCard: true, storage: { threed_xiaxing: true } };
						if (event.filterCard(vcard, player, event)) vcards.push(["基本", "", name]);
					}
					const dialog = ui.create.dialog("侠行", [vcards, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					const evt = get.event().getParent();
					if (evt?.type !== "phase") return 1;
					return get.player().getUseValue({ name: button.link[2], isCard: true });
				},
				backup(links) {
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: links[0][2], isCard: true, storage: { threed_xiaxing: true } },
						popname: true,
						async precontent(event, trigger, player) {
							player.changeZhuanhuanji("threed_xiaxing");
						},
					};
				},
				prompt(links) {
					const name = links[0][2];
					return `侠行：视为使用一张【${get.translation(name)}】${name === "sha" ? "（无次数限制）" : ""}`;
				},
			},
			ai: {
				order(item, player) {
					const event = _status.event;
					const playerx = player || event?.player;
					if (!playerx || typeof event?.filterCard !== "function") return 0;
					const sha = { name: "sha", isCard: true, storage: { threed_xiaxing: true } };
					if (event.filterCard(sha, playerx, event)) {
						if (
							!playerx.hasShan() &&
							!game.hasPlayer(
								(current) =>
									playerx.canUse(sha, current) &&
									current.hp === 1 &&
									get.effect(current, sha, playerx, playerx) > 0
							)
						) {
							return 0;
						}
						return 2.95;
					}
					return 3.15;
				},
				respondSha: true,
				respondShan: true,
				skillTagFilter(player, tag, arg) {
					if (arg === "respond") return false;
					return Boolean(player.storage.threed_xiaxing);
				},
				result: { player: 1 },
			},
		},
		draw: {
			charlotte: true,
			forced: true,
			popup: false,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return event.skill === "threed_xiaxing_use_backup";
			},
			async content(event, trigger, player) {
				player.logSkill("threed_xiaxing");
				await player.draw();
			},
		},
	},
},

// === 先识（3D9J02 董昭）===
// 描述：一名角色的回合开始时，你可以观看牌堆顶的三张牌（若你上轮发动“先识”没有角色获得牌，则翻倍），
//   然后执行以下本轮未执行过的一项：1、展示其中任意数量相同颜色的牌，其获得之；
//   2、将其中任意数量的牌置入弃牌堆。
// 实现要点：
//   ① 时机：`{ global: "phaseBegin" }`——「一名角色的回合开始时」是任意角色的回合，
//      phaseBegin 在 _status.currentPhase 已赋值之后派发（content.js:4182/4191 赋值，:4242 派发），
//      trigger.player 就是回合角色（即描述里的「其」）。
//   ② 「本轮未执行过的一项」是逐项独立的次数，不是引擎的 `round: 1`（那只管整个技能每轮一次），
//      所以自己用 storage 记账：{ round, used:{one,two} }，round 记 game.roundNumber，
//      换轮时由 ensureRound() 一次性翻页（content.js:4104 每轮开始 ++game.roundNumber）。
//   ③ 「若你上轮发动“先识”没有角色获得牌，则翻倍」读的是上一轮的结局：
//      lastActivated（上轮发动过）&& !lastGained（那次没有角色获得牌）⇒ 看六张。
//      上轮压根没发动则不算「发动了却没获得」，按描述不翻倍（描述的主语是「你上轮发动『先识』」）。
//   ④ 观看牌堆顶：get.cards(n, true) 取牌并放回（get/index.js:3478-3508，putBack 保序），
//      再 game.cardsGotoOrdering 挪到处理区、player.viewCards 观看（原生 tuiyan 同款 xianding.js:51998-52003）；
//      结算完把剩下的牌 cardsGotoPile(剩余.reverse(), "insert") 原序压回牌堆顶。
//      顺序验证：reverse 后逐张 insertBefore(firstChild)，三轮后恢复 [顶,次,三] 的原序。
//   ⑤ 选项一「相同颜色」用 chooseCardButton 的 filterButton 读 ui.selected.buttons 做联动限制
//      （原生 xinfu_zhenxing sp2.js:15861-15871 用同花色的同款写法）；「其获得之」= 回合角色 gain。
//   ⑥ 选项二「置入弃牌堆」= game.cardsDiscard（game/index.js:1290，content :2563），
//      对处理区(o)的牌同样有效（原生 orderingDiscard content.js:2594-2598 就是这么用的）。
//   ⑦ 两个选项都是「任意数量」，按最自然读法取 ≥1（selectButton [1, 张数]），且执行不可取消
//      ——描述里唯一的「可以」在「你可以观看」这一层，选项本身是「然后执行」。
threed_xianshi: {
	audio: 2,
	trigger: { global: "phaseBegin" },
	mark: true,
	marktext: "识",
	intro: {
		name: "先识",
		content(storage, player) {
			const st = lib.skill.threed_xianshi.ensureRound(player);
			const left = [];
			if (!st.used.one) left.push("①展示并令其获得");
			if (!st.used.two) left.push("②置入弃牌堆");
			const double = st.lastActivated && !st.lastGained;
			return `<li>本轮剩余选项：${left.length ? left.join("、") : "无"}<li>下次观看：${double ? "六张（上轮无角色获得牌）" : "三张"}`;
		},
	},
	init(player, skill) {
		player.storage[skill] = {
			round: game.roundNumber,
			used: { one: false, two: false },
			gained: false,
			activated: false,
			lastActivated: false,
			lastGained: false,
		};
	},
	onremove: true,
	// 跨轮翻页：把上一轮的结局收进 lastActivated/lastGained，再清空本轮记账。
	// filter 与 content 都调它（filter 一定先跑），因此换轮后的第一次询问读到的就是上一轮的数据。
	ensureRound(player) {
		const skill = "threed_xianshi";
		let st = player.storage[skill];
		if (!st || typeof st != "object" || Array.isArray(st)) {
			st = player.storage[skill] = {};
		}
		if (!st.used || typeof st.used != "object") st.used = { one: false, two: false };
		if (st.round !== game.roundNumber) {
			const adjacent = st.round === game.roundNumber - 1;
			st.lastActivated = adjacent && Boolean(st.activated);
			st.lastGained = adjacent && Boolean(st.gained);
			st.round = game.roundNumber;
			st.used = { one: false, two: false };
			st.gained = false;
			st.activated = false;
		}
		return st;
	},
	// 两项都已执行过时，本次发动没有可执行的内容，直接不询问。
	filter(event, player) {
		const st = lib.skill.threed_xianshi.ensureRound(player);
		return !(st.used.one && st.used.two);
	},
	// AI：队友（或自己）的回合值得发动；非队友的回合只有在「选项二还能用」时才发动
	// ——选项二是把牌堆顶的坏牌清掉，对己方无亏；只剩选项一等于白送牌，就不发动。
	check(trigger, player) {
		const st = lib.skill.threed_xianshi.ensureRound(player);
		const friendly = trigger.player == player || get.attitude(player, trigger.player) > 0;
		if (friendly) return true;
		return !st.used.two;
	},
	async content(event, trigger, player) {
		const skill = "threed_xianshi";
		const self = lib.skill[skill];
		const st = self.ensureRound(player);
		const turn = trigger.player;
		const double = st.lastActivated && !st.lastGained;
		const num = double ? 6 : 3;
		const cards = get.cards(num, true);
		if (!cards.length) return;
		await game.cardsGotoOrdering(cards);
		game.log(player, `观看了牌堆顶的${get.cnNumber(cards.length)}张牌${double ? "（上轮发动先识没有角色获得牌，翻倍）" : ""}`);
		await player.viewCards(`先识：牌堆顶的${get.cnNumber(cards.length)}张牌`, cards);
		st.activated = true;
		// 本轮可执行的选项
		const options = [];
		const keys = [];
		if (!st.used.one) {
			keys.push("one");
			options.push(`1、展示其中任意数量相同颜色的牌，令${get.translation(turn)}获得之`);
		}
		if (!st.used.two) {
			keys.push("two");
			options.push("2、将其中任意数量的牌置入弃牌堆");
		}
		let control = keys[0];
		if (keys.length > 1) {
			const friendly = get.attitude(player, turn) > 0;
			const aiChoice = friendly ? 0 : 1;
			const result = await player
				.chooseControl(options)
				.set("dialogcontrol", true)
				.set("prompt", get.prompt(skill))
				.set("choice", aiChoice)
				.set("ai", () => get.event().choice)
				.forResult();
			if (result?.index >= 0 && result.index < keys.length) control = keys[result.index];
		}
		if (control == "one") {
			st.used.one = true;
			const result = await player
				.chooseCardButton({
					cards,
					prompt: `先识：展示其中任意数量相同颜色的牌，令${get.translation(turn)}获得之`,
					select: [1, cards.length],
					forced: true,
					// 联动限制：已选的牌与当前按钮必须同色（原生 xinfu_zhenxing 同款）
					filter(button) {
						const color = get.color(button.link);
						return ui.selected.buttons.every((btn) => get.color(btn.link) == color);
					},
					ai(button) {
						const me = get.player();
						const target = get.event().turnPlayer;
						const att = get.attitude(me, target);
						const selected = ui.selected.buttons || [];
						if (att <= 0) {
							return selected.length >= 1 ? -10 : 10 - get.value(button.link, target);
						}
						const cColor = get.color(button.link);
						const sameColorSum = cards
							.filter((c) => get.color(c) === cColor)
							.reduce((sum, c) => sum + Math.max(0.5, get.value(c, target)), 0);
						return sameColorSum + get.value(button.link, target) * 0.5;
					},
				})
				.set("turnPlayer", turn)
				.forResult();
			const gained = result?.bool ? result.links.slice() : [];
			if (gained.length) {
				game.log(player, "展示了", gained, "，令", turn, "获得之");
				await turn.gain(gained, "gain2");
				st.gained = true;
				cards.removeArray(gained);
			}
		} else if (control == "two") {
			st.used.two = true;
			const result = await player
				.chooseCardButton({
					cards,
					prompt: "先识：将其中任意数量的牌置入弃牌堆",
					select: [1, cards.length],
					forced: true,
					ai(button) {
						const me = get.player();
						const target = get.event().turnPlayer;
						const val = get.value(button.link, target);
						return get.attitude(me, target) > 0 ? 5 - val : val - 5;
					},
				})
				.set("turnPlayer", turn)
				.forResult();
			const discarded = result?.bool ? result.links.slice() : [];
			if (discarded.length) {
				cards.removeArray(discarded);
				await game.cardsDiscard(discarded);
				game.log(player, "将", discarded, "置入了弃牌堆");
			}
		}
		// 剩下的牌按原序压回牌堆顶
		if (cards.length) {
			await game.cardsGotoPile(cards.slice().reverse(), "insert");
		}
		player.markSkill(skill);
	},
},

// === 造王（3D9J02 董昭）===
// 描述：限定技，出牌阶段，你可以令一名其他角色加1点体力上限、回复1点体力并摸三张牌，
//   然后亮出其身份牌。若其为：忠臣，其与主公交换身份牌；反贼，当其死亡时，主公方获胜。
// 实现要点：
//   ① 限定技用引擎的 limited（noname/game/index.js:8230-8236 自动补 mark/intro.content="limited"/
//      skillAnimation/init 置 storage=false），content 开头 player.awakenSkill 关掉技能
//      （player.js:11195-11206）。原生同款 olzaowang character/sp.js:29360-29452。
//   ② 「一名其他角色」= filterTarget: lib.filter.notMe（lib.filter.notMe 在 library/index.js:11292）。
//   ③ 加体力上限/回复/摸牌：gainMaxHp(1) / recover() / draw(3)（player.js:8871 / 8734 / 7615）。
//   ④ 亮出身份牌只在身份局有意义：target.showIdentity() 由 mode/identity.js:3290-3310 挂到 Player 上，
//      其余模式没有这个方法，所以先 get.mode() == "identity" 守卫、再判 typeof。
//      与原生 olzaowang 的差异：原生只挂 _effect 不亮身份，本技能按描述显式亮出。
//   ⑤ 忠臣⇒交换身份牌：照搬原生换身份写法（mobile.js:32393-32414 mbfenxin 的 broadcastAll 段），
//      交换 identity 后各自 showIdentity()（该方法会自己补/删 isZhu，identity.js:3298-3302），
//      再更新 game.zhu 并派发 zhuUpdate（sp2.js:15166 bingzhao 在等这个时机）。
//   ⑥ 反贼⇒当其死亡时主公方获胜：给该角色挂常驻 subSkill（threed_zaowang_kill），
//      trigger { player: "die" } + forced + forceDie（死人要能触发，见 library/index.js:10515），
//      content 直接 game.over(主公方)。原生 olzaowang_kill 同款（sp.js:29437-29450）。
//   ⑦ 描述没写「由主公方造成伤害」这一限制（原生 olzaowang 有），按描述不额外加守卫。
threed_zaowang: {
	audio: 2,
	enable: "phaseUse",
	limited: true,
	skillAnimation: true,
	animationColor: "water",
	mark: true,
	marktext: "王",
	// 显式给 intro：limited 虽会在注册期补 content:"limited"（game/index.js:8232-8233），
	// 但那是运行期补丁，静态检查与浮窗标题都读不到；这里写全，"limited" 走引擎的
	// 「已发动/未发动」分支（get/index.js:4812-4817）。
	intro: {
		name: "造王",
		content: "limited",
	},
	filterTarget: lib.filter.notMe,
	async content(event, trigger, player) {
		const { target } = event;
		player.awakenSkill(event.name);
		await target.gainMaxHp();
		await target.recover();
		await target.draw(3);
		game.log(player, "令", target, "增加了1点体力上限、回复了1点体力并摸了三张牌");
		if (get.mode() != "identity") return;
		// 亮出其身份牌
		game.broadcastAll((t) => {
			if (typeof t.showIdentity == "function") t.showIdentity();
		}, target);
		game.log(player, "亮出了", target, "的身份牌");
		const zhu = game.zhu;
		if (["zhong", "mingzhong"].includes(target.identity) && zhu && zhu != target && zhu.identity != target.identity) {
			// 忠臣：其与主公交换身份牌
			game.broadcastAll((a, b) => {
				const id = a.identity;
				a.identity = b.identity;
				b.identity = id;
				if (typeof a.showIdentity == "function") a.showIdentity();
				if (typeof b.showIdentity == "function") b.showIdentity();
				// 换完之后谁是主公/谁是明忠，按新身份重挂指针（showIdentity 只补 isZhu，不碰 game.zhu/game.zhong）
				if (["zhu", "mingzhong"].includes(a.identity)) game.zhu = a;
				else if (["zhu", "mingzhong"].includes(b.identity)) game.zhu = b;
				if (a.identity == "mingzhong") game.zhong = a;
				else if (b.identity == "mingzhong") game.zhong = b;
			}, target, zhu);
			game.log(target, "与", zhu, "交换了身份牌");
			await event.trigger("zhuUpdate");
		} else if (target.identity == "fan") {
			// 反贼：当其死亡时，主公方获胜
			target.addSkill("threed_zaowang_kill");
			target.markSkill("threed_zaowang_kill");
			game.log(player, "标记了反贼", target, "：当其死亡时，主公方获胜");
		}
	},
	ai: {
		order: 2,
		result: {
			target(player, target) {
				const att = get.attitude(player, target);
				if (get.mode() == "identity" && _status.mode !== "purple") {
					if (player.identity === "fan") return 0;
					if (att <= 0) return -5;
					if (target.identityShown || target.isZhu) {
						if (["zhong", "mingzhong"].includes(target.identity)) return 20;
						if (target.identity == "zhu") return 10;
						if (target.identity == "nei") return 5;
					}
					return att >= 3 ? att : 0;
				}
				return att > 0 ? 10 : -5;
			},
		},
	},
	subSkill: {
		kill: {
			charlotte: true,
			trigger: { player: "die" },
			forced: true,
			forceDie: true,
			skillAnimation: true,
			animationColor: "wood",
			mark: true,
			marktext: "王",
			intro: { content: "当其死亡时，主公方获胜" },
			filter(event, player) {
				return player.identity == "fan";
			},
			async content(event, trigger, player) {
				game.log("反贼", player, "死亡，主公方获胜");
				game.over(["zhu", "zhong", "mingzhong"].includes(game.me.identity));
			},
		},
	},
},

// === 淼形 / 浮世（3D9J09 甄姬）===
// 【淼形】锁定技，分发起始手牌时，共发你三份起始手牌，你将其中两份移出游戏，称为“水相”；
//        摸牌阶段结束时，你须将至少一份“水相”摸至或弃置至手牌数。
// 【浮世】每名角色的回合限一次，当你使用或打出的基本牌结算后，你可以用所有手牌交换一份“水相”，
//        然后你可以指定一名男性角色，其可以用所有手牌交换其指定的一份“水相”。
//
// 规则分句 → 引擎落点（七问拆解）
//   ①「分发起始手牌时，共发你三份起始手牌」：`global:"gameDrawBegin"` 改写 `trigger.num`，
//      ×3 只作用于自己。gameDraw 对每名角色用 `num(player)` 现算份数（content.js:3213-3214），
//      所以函数式改写能逐人生效。原生同款：dcsbjianwei character/xianding.js:8971-8985、
//      dclieti character/collab.js:6786-6809。
//   ②「你将其中两份移出游戏，称为'水相'」：三份手牌按 `Math.ceil(hs.length/3)` 均分，
//      自己选一份留作手牌，另两份各自 `addToExpansion` 上置武将牌，gaintag 分别为
//      `threed_miaoxing_1` / `threed_miaoxing_2` —— 这就是两份“水相”。
//      「移出游戏」用扩展区而非 `lose(ui.special)`：后文要“交换”“摸至/弃置至”这些牌，
//      扩展区是引擎唯一支持按 gaintag 稳定枚举与取回的区域（`getExpansions(tag)`，
//      player.js:10054）。原生同款 potsifeng character/bingshi.js:1589-1615。
//      上置时机：`gameDrawBegin` 只改了份数，牌还没到手，所以用 subSkill `out` 在
//      `phaseBefore`（game.phaseNumber === 0，首个回合开始前）手牌真的到位后再分组上置。
//   ③「摸牌阶段结束时，你须将至少一份'水相'摸至或弃置至手牌数」：`player:"phaseDrawAfter"`，
//      锁定（forced）。读法：**任选一组**“水相”，把该组张数调整为与当前手牌数相等——
//      该组少于手牌数就从牌堆摸差额补进该组（“摸至”）；多于手牌数就从该组弃置差额（“弃置至”）；
//      相等则改组无需动作。至少调整一组，故只有可选项从“与手牌数不等”的组里出。
//   ④「每名角色的回合限一次」：不是 `round:1`（每“轮”），也不是 `usable:1`（每“自己回合”）。
//      按当前回合角色的 `playerid` 记进 storage 判重，`global:"phaseBefore"`（每个回合开始）
//      清空 —— 回合一开始清，于是本回合内只能用一次，下一名角色的回合又能用。
//      （技能工作流/docs/次数与限制类写法.md F5；AGENTS.md §4.5）
//   ⑤「当你使用或打出的基本牌结算后」：`player:["useCardAfter","respondAfter"]`，
//      用 `get.type(event.card) == "basic"` 判基本牌。`respond` 无 `result`，牌在 `event.card`
//      （AGENTS.md §4.4 R14）。
//   ⑥「你可以用所有手牌交换一份'水相'」：原子交换 = **先**把选中那组“水相”整组摸到手，
//      **再**把交换前的手牌整组上置回同一个 gaintag。顺序不可反：先上置手牌会让
//      `getCards("h")` 变空，之后就没有“所有手牌”可交换了。两组牌都在 addToExpansion/gain
//      事件族内移动，不产生 lose→gain 链断裂（AGENTS.md §4.4）。
//   ⑦「然后你可以指定一名男性角色，其可以用所有手牌交换其指定的一份'水相'」：给该男性角色
//      一次独立的可取消 `chooseControl`（取消则不交换）；交换方向是“该角色的全部手牌 ↔ 你的水相”，
//      即该角色把全部手牌上置到你的武将牌（同一个 gaintag），并把你那份“水相”摸走。
threed_miaoxing: {
	audio: 2,
	trigger: { global: "gameDrawBegin" },
	// 锁定技：`forced: true` 已让 get.is.locked 判为锁定技（get/is.js:610-612），无需再写 locked。
	forced: true,
	mark: true,
	marktext: "水",
	intro: {
		// 标题显式写“水相”，否则会退回 get.translation(技能 id)
		name: "水相",
		// 角标显示「第1组/第2组」张数。不用 "expansion"：它只统计 skill id 本身那个 tag
		// （player.js:4710-4711），而这里有两个 tag。
		markcount(storage, player) {
			const num1 = player.countExpansions("threed_miaoxing_1");
			const num2 = player.countExpansions("threed_miaoxing_2");
			// 两组都空时返回 0（假值），引擎会隐藏数字角标（player.js:4721-4731）
			return num1 || num2 ? `${num1}/${num2}` : 0;
		},
		content(storage, player) {
			return lib.skill.threed_miaoxing.intro.desc(player);
		},
		// 自定义辅助键（引擎不读 intro.desc，只在下面两处被本技能自己调用）：
		// get/index.js:5403-5431 是 if/else —— info.mark 是函数时只走 mark，content 分支不执行，
		// 所以说明文字必须由 mark 自己写出来，两处共用这一份文案避免漂移。
		desc(player) {
			const list = [];
			for (let i = 1; i <= 2; i++) {
				const num = player.countExpansions(`threed_miaoxing_${i}`);
				list.push(`<li>第${get.cnNumber(i, true)}组“水相”：${num ? `${get.cnNumber(num)}张` : "无"}`);
			}
			return `<li>“水相”指你因〖淼形〗移出游戏的两组牌。<li>分发起始手牌时共发你三份，你选一份作手牌，另两份成为“水相”。<li>摸牌阶段结束时，你须将至少一份“水相”摸至或弃置至与手牌数相等。${list.join("")}`;
		},
		// mark 负责把实际的“水相”牌摆进浮窗（签名 get/index.js:5404 是 (dialog, storage, player, evt, skill)）。
		// 只有本人或被操控时才展示牌面，否则只报张数（原生同款 potsifeng character/bingshi.js:1596-1614）。
		mark(dialog, storage, player) {
			dialog.addText(lib.skill.threed_miaoxing.intro.desc(player));
			const visible = player === game.me || player.isUnderControl();
			for (let i = 1; i <= 2; i++) {
				const cards = player.getExpansions(`threed_miaoxing_${i}`);
				if (!cards.length) continue;
				const str = `第${get.cnNumber(i, true)}组`;
				if (visible) {
					dialog.addText(str);
					dialog.addAuto(cards);
				} else {
					dialog.addText(`${str}“水相”有${get.cnNumber(cards.length)}张`);
				}
			}
			return false;
		},
	},
	async content(event, trigger, player) {
		const me = player;
		const numx = trigger.num;
		trigger.num = (player2) => {
			const base = typeof numx === "function" ? numx(player2) : numx;
			return player2 === me ? 3 * base : base;
		};
		// 牌真正到手要等 gameDraw 的 content 跑完，用标记让 subSkill.out 在首个回合开始前接手。
		// 用 storage 而不是 player 自定义属性：storage 会被引擎广播/存档，联机下也一致。
		player.setStorage("threed_miaoxing_pending", true);
	},
	group: ["threed_miaoxing_out", "threed_miaoxing_balance"],
	subSkill: {
		out: {
			// charlotte：不在技能栏单独显示（辅助子技）
			charlotte: true,
			// phaseBefore 在 game.phaseNumber === 0 时是首个回合开始前，此时起始手牌已发完。
			trigger: { global: "phaseBefore", player: "enterGame" },
			filter(event, player) {
				return (event.name !== "phase" || game.phaseNumber === 0) && !!player.storage.threed_miaoxing_pending;
			},
			forced: true,
			popup: false,
			async content(event, trigger, player) {
				delete player.storage.threed_miaoxing_pending;
				const hs = player.getCards("h");
				if (!hs.length) return;
				// 三份均分：每份 Math.ceil(n/3)，余数归前几份
				const num = Math.ceil(hs.length / 3);
				const groups = [hs.slice(0, num), hs.slice(num, 2 * num), hs.slice(2 * num)].filter((g) => g.length);
				if (groups.length <= 1) return;
				// 自己选一份留作手牌，其余（最多两组）成为“水相”
				const dialog = ["淼形：选择一份作为你的手牌，其余两份移出游戏称为“水相”"];
				const controls = [];
				groups.forEach((cards, index) => {
					const str = `第${get.cnNumber(index + 1, true)}份`;
					controls.push(str);
					dialog.addArray([`<span class="text center">${str}</span>`, cards]);
				});
				const result = await player
					.chooseControl(controls)
					.set("dialog", dialog)
					.set("ai", () => {
						// AI：留价值最高的一份作手牌
						const me2 = get.player();
						let best = 0,
							bestValue = -Infinity;
						groups.forEach((cards, index) => {
							const value = cards.reduce((sum, card) => sum + get.value(card, me2), 0);
							if (value > bestValue) {
								bestValue = value;
								best = index;
							}
						});
						return best;
					})
					.forResult();
				const keepIndex = typeof result?.index === "number" ? result.index : 0;
				const others = groups.filter((cards, index) => index !== keepIndex).slice(0, 2);
				for (let i = 0; i < others.length; i++) {
					const tag = `threed_miaoxing_${i + 1}`;
					const next = player.addToExpansion(others[i], player, "giveAuto");
					next.gaintag.add(tag);
					await next;
				}
				player.markSkill("threed_miaoxing");
				game.log(player, "将", get.cnNumber(others.reduce((sum, cards) => sum + cards.length, 0)), "张牌移出游戏，称为“水相”");
			},
		},
		balance: {
			trigger: { player: "phaseDrawAfter" },
			filter(event, player) {
				// 只要还有一组“水相”且该组张数 ≠ 手牌数，就还有事可做
				const hand = player.countCards("h");
				return [1, 2].some((i) => {
					const num = player.countExpansions(`threed_miaoxing_${i}`);
					return num !== hand;
				});
			},
			forced: true,
			async content(event, trigger, player) {
				const hand = player.countCards("h");
				const adjustOne = async (pick) => {
					const tag = `threed_miaoxing_${pick}`;
					const expansions = player.getExpansions(tag);
					const del = hand - expansions.length;
					if (del > 0) {
						const next = player.addToExpansion(get.cards(del), player, "draw");
						next.gaintag.add(tag);
						await next;
					} else if (del < 0) {
						const result2 = await player
							.chooseButton([`淼形：从第${get.cnNumber(pick, true)}组“水相”中弃置${get.cnNumber(-del)}张`, expansions], -del, true)
							.set("ai", (button) => -get.value(button.link, get.player()))
							.forResult();
						if (result2?.bool && result2?.links?.length) {
							await player.loseToDiscardpile(result2.links);
						}
					}
					player.markSkill("threed_miaoxing");
				};

				const need = [1, 2].filter((i) => player.countExpansions(`threed_miaoxing_${i}`) !== hand);
				if (!need.length) return;
				const dialog = ["淼形：将至少一份“水相”摸至或弃置至与手牌数相等"];
				const controls = [];
				for (const i of need) {
					const cards = player.getExpansions(`threed_miaoxing_${i}`);
					const str = `第${get.cnNumber(i, true)}组`;
					controls.push(str);
					dialog.addArray([`<span class="text center">${str}（${get.cnNumber(cards.length)}张）</span>`, cards]);
				}
				const result = await player
					.chooseControl(controls)
					.set("dialog", dialog)
					.set("ai", () => {
						let best = 0,
							bestScore = -Infinity;
						need.forEach((i, index) => {
							const cnt = player.countExpansions(`threed_miaoxing_${i}`);
							const delta = hand - cnt;
							// 优先补牌扩充（delta > 0），必须弃牌时尽量弃最少
							const score = delta > 0 ? 100 + delta : -Math.abs(delta);
							if (score > bestScore) {
								bestScore = score;
								best = index;
							}
						});
						return best;
					})
					.forResult();
				const pick = typeof result?.index === "number" && need[result.index] ? need[result.index] : need[0];
				await adjustOne(pick);

				const rest = [1, 2].filter((i) => i !== pick && player.countExpansions(`threed_miaoxing_${i}`) !== hand);
				if (rest.length && player.isIn()) {
					const other = rest[0];
					const otherCards = player.getExpansions(`threed_miaoxing_${other}`);
					const go = await player
						.chooseBool(`淼形：是否继续将第${get.cnNumber(other, true)}组“水相”（${get.cnNumber(otherCards.length)}张）调整至${get.cnNumber(hand)}张？`)
						.set("ai", () => otherCards.length < hand)
						.forResult();
					if (go?.bool) {
						await adjustOne(other);
					}
				}
			},
		},
	},
	onremove(player) {
		delete player.storage.threed_miaoxing_pending;
		const cards = [1, 2].flatMap((i) => player.getExpansions(`threed_miaoxing_${i}`));
		if (cards.length) player.loseToDiscardpile(cards);
	},
},

threed_fushi: {
	audio: 2,
	trigger: { player: ["useCardAfter", "respondAfter"] },
	filter(event, player) {
		if (get.type(event.card) !== "basic") return false;
		// 每名角色的回合限一次：按当前回合角色的 playerid 判重
		const used = player.getStorage("threed_fushi_used");
		if (used.includes(_status.currentPhase?.playerid)) return false;
		// 必须至少有一份非空“水相”可换（空组换了等于白送手牌）
		return [1, 2].some((i) => player.countExpansions(`threed_miaoxing_${i}`) > 0);
	},
	// 次数由 storage 判重，不用 usable/round（AGENTS.md §4.5；docs 次数与限制类写法.md F5）
	async cost(event, trigger, player) {
		// pools 与 choices 一一对应：choices 里只放非空组，所以 AI 必须返回 pools 的下标，
		// 不能返回 1/2 组号（否则空组被跳过时下标会错位，取到 undefined）。
		const pools = [];
		const choices = [];
		const dialog = [get.prompt(event.skill), '<span class="text center">用所有手牌交换一份“水相”</span>'];
		for (let i = 1; i <= 2; i++) {
			const cards = player.getExpansions(`threed_miaoxing_${i}`);
			// 空组不算“一份水相”：选了它等于把全部手牌白送进扩展区、什么也换不回来。
			if (!cards.length) continue;
			const str = `第${get.cnNumber(i, true)}组`;
			pools.push({ group: i, cards });
			choices.push(str);
			dialog.addArray([`<span class="text center">${str}（${get.cnNumber(cards.length)}张）</span>`, cards]);
		}
		if (!choices.length) {
			event.result = { bool: false };
			return;
		}
		const result = await player
			.chooseControl(choices, "cancel2")
			.set("dialog", dialog)
			.set("ai", () => get.event().choice)
			.set(
				"choice",
				(() => {
					// AI：换来那一组比换出手牌更值才换
					const fn = player === _status.currentPhase ? "useful" : "value";
					const handValue = player.getCards("h").reduce((sum, card) => sum + get[fn](card, player), 0);
					let best = -1,
						bestValue = -Infinity;
					pools.forEach((pool, index) => {
						const value = pool.cards.reduce((sum, card) => sum + get[fn](card, player), 0);
						if (value > bestValue) {
							bestValue = value;
							best = index;
						}
					});
					if (best < 0 || bestValue <= handValue) return "cancel2";
					return best;
				})()
			)
			.forResult();
		event.result = {
			bool: result?.control !== "cancel2",
			cost_data: typeof result?.index === "number" && pools[result.index] ? pools[result.index].group : 0,
		};
	},
	async content(event, trigger, player) {
		// 记次数：按当前回合角色的 playerid 记录，回合开始（subSkill.reset）清空
		const phase = _status.currentPhase;
		if (phase) player.markAuto("threed_fushi_used", [phase.playerid]);
		const index = event.cost_data;
		const tag = `threed_miaoxing_${index}`;
		// 原子交换：先摸走这一组“水相”，再把交换前的手牌上置回同一个 tag。
		// 顺序不可反：先上置手牌会让 getCards("h") 变空，之后就没有“所有手牌”可交换了。
		const gain = player.getExpansions(tag).slice(0);
		const hs = player.getCards("h").slice(0);
		if (hs.length) {
			const next = player.addToExpansion(hs, player, "giveAuto");
			next.gaintag.add(tag);
			await next;
		}
		if (gain.length) {
			await player.gain(gain, "draw");
			game.log(player, `获得了${get.cnNumber(gain.length)}张“水相”`);
		}
		player.markSkill("threed_miaoxing");
		// 第二段：可以指定一名男性角色，其可以用所有手牌交换其指定的一份“水相”
		if (![1, 2].some((i) => player.countExpansions(`threed_miaoxing_${i}`) > 0)) return;
		const targets = game.filterPlayer((current) => current.hasSex("male"));
		if (!targets.length) return;
		const result = await player
			.chooseTarget("浮世：是否令一名男性角色用所有手牌交换其指定的一份“水相”？", (card, player2, target) => {
				if (!target.hasSex("male")) return false;
				return target.countCards("h") > 0 || [1, 2].some((i) => player2.countExpansions(`threed_miaoxing_${i}`) > 0);
			})
			.set("ai", (target) => {
				const me2 = get.player();
				// 只对队友发动
				return get.attitude(me2, target) > 0 ? 1 : -1;
			})
			.forResult();
		if (!result?.bool || !result?.targets?.length) return;
		const target = result.targets[0];
		player.line(target);
		// 该男性角色自己选一份“水相”，可取消
		// 同 cost：pools2 与 choices2 一一对应，下标不能直接当组号用。
		const pools2 = [];
		const choices2 = [];
		const dialog2 = [get.prompt(event.name), '<span class="text center">用所有手牌交换一份“水相”</span>'];
		for (let i = 1; i <= 2; i++) {
			const cards = player.getExpansions(`threed_miaoxing_${i}`);
			// 同上：空组不算“一份水相”
			if (!cards.length) continue;
			const str = `第${get.cnNumber(i, true)}组`;
			pools2.push({ group: i, cards });
			choices2.push(str);
			dialog2.addArray([`<span class="text center">${str}（${get.cnNumber(cards.length)}张）</span>`, cards]);
		}
		if (!choices2.length) return;
		const result2 = await target
			.chooseControl(choices2, "cancel2")
			.set("dialog", dialog2)
			.set("ai", () => get.event().choice)
			.set(
				"choice",
				(() => {
					const fn = target === _status.currentPhase ? "useful" : "value";
					const handValue = target.getCards("h").reduce((sum, card) => sum + get[fn](card, target), 0);
					let best = -1,
						bestValue = -Infinity;
					pools2.forEach((pool, index) => {
						const value = pool.cards.reduce((sum, card) => sum + get[fn](card, target), 0);
						if (value > bestValue) {
							bestValue = value;
							best = index;
						}
					});
					// 队友视角：换来价值更高才换
					if (best < 0 || bestValue <= handValue) return "cancel2";
					return best;
				})()
			)
			.forResult();
		if (result2?.control === "cancel2" || typeof result2?.index !== "number" || !pools2[result2.index]) return;
		const tag2 = `threed_miaoxing_${pools2[result2.index].group}`;
		const gain2 = player.getExpansions(tag2).slice(0);
		const hs2 = target.getCards("h").slice(0);
		if (hs2.length) {
			const next = player.addToExpansion(hs2, player, "giveAuto");
			next.gaintag.add(tag2);
			await next;
		}
		if (gain2.length) {
			await target.gain(gain2, player, "giveAuto");
			game.log(target, `获得了${get.cnNumber(gain2.length)}张“水相”`);
		}
		player.markSkill("threed_miaoxing");
	},
	group: ["threed_fushi_reset"],
	subSkill: {
		reset: {
			charlotte: true,
			forced: true,
			popup: false,
			// 每个回合开始清空：本回合内只能用一次，下一名角色的回合又能用
			trigger: { global: "phaseBefore" },
			content(event, trigger, player) {
				const used = player.getStorage("threed_fushi_used");
				used.length = 0;
				player.unmarkAuto("threed_fushi_used");
			},
		},
	},
	onremove(player) {
		player.getStorage("threed_fushi_used").length = 0;
		player.unmarkAuto("threed_fushi_used");
	},
	ai: {
		threaten: 1.2,
	},
},

// === 拂局（3D9J10 郭嘉）===
// 描述：转换技，你当前状态对应的数值增加或减少后，你可以令一名角色将下一状态对应的内容减1：
//   ①区域中牌②体力③手牌④攻击范围⑤体力上限⑥装备区牌⑦手牌上限⑧装备栏⑨判定区牌⑩非锁定技。
// 七问：
//   谁   = 郭嘉发动；受影响者 = 郭嘉选择的「一名角色」（含自己）。
//   何时 = 郭嘉当前状态所映射的那个数值「增加或减少后」——十态各对应一组事件（见 filter）。
//   条件 = 只有当前状态那个数值真的变了才可发动；数值快照存在 storage.threed_fuju_snap。
//   代价 = 无；但发动后转换技前进一格（changeZhuanhuanji），下一态的内容被减1。
//   效果 = 把「下一状态」对应的内容对该角色 -1（牌/体力/上限直接失去，范围与手牌上限走 mod 累减，
//         装备栏走 disableEquip，非锁定技走 disableSkill）。
//   持续 = 减益永久（④⑦⑧⑩ 常驻，直到技能移除或游戏结束）。
//   边界 = 无可减内容则不成为合法目标；效果结算期间置 busy 防止自我递归触发。
threed_fuju: {
	audio: 2,
	// 十态转换技：changeZhuanhuanji 对 zhuanhuanji:"number" 只做 addMark(+1) 累加不取模
	// （player.js:2283-2320），所以态号必须 %10 还原；zhuanhuanItemNum 缺省返回 2
	// （get/index.js:7135-7148）⇒ 必须显式 zhuanhuanLimit:10，否则 ☯ 只转两档。
	zhuanhuanji: "number",
	zhuanhuanLimit: 10,
	mark: true,
	marktext: "☯",
	intro: {
		// 角标 = 当前态序号 1~10（storage 是累加值，必须 %10）
		markcount(storage) {
			const n = typeof storage === "number" ? storage : 0;
			return (((n % 10) + 10) % 10) + 1;
		},
		// 与技能面板同源：都走 lib.dynamicTranslate（AGENTS §6），避免两处各写一份十态表
		content(storage, player) {
			const fn = lib.dynamicTranslate?.threed_fuju;
			return typeof fn === "function" ? fn(player, "threed_fuju") : lib.translate.threed_fuju_info || "拂局";
		},
	},
	init(player, skill) {
		if (typeof player.storage[skill] != "number") player.storage[skill] = 0;
		// 初始快照：让「第一次真实变动」就能触发（否则首个事件会被当成无变化而漏发）
		player.storage.threed_fuju_snap = lib.threedFujuValues(player);
	},
	onremove(player) {
		delete player.storage.threed_fuju_snap;
		delete player.storage.threed_fuju_busy;
		// ⑩ 的失效以 "threed_fuju" 作 disableSkill 的禁用方键（disabledSkills[被禁技能]=[键]），
		// 所以解除时 enableSkill("threed_fuju") 会把所有由拂局造成的失效一并清掉。
		game.players.concat(game.dead || []).forEach((target) => target && target.enableSkill("threed_fuju"));
	},
	trigger: {
		player: [
			"loseAfter",
			"gainAfter",
			"changeHp",
			"loseMaxHpAfter",
			"gainMaxHpAfter",
			"disableEquipAfter",
			"enableEquipAfter",
			"changeSkillsAfter",
		],
		// 全局牌区变动也要听：equipAfter（上装备）/ addJudgeAfter（上延时锦囊）/
		// loseAsyncAfter（批量移动）/ addToExpansionAfter（置于武将牌上）/ cardsGotoSpecialAfter（移出游戏）
		// 都会改动 ①区域中牌 或 ⑥装备区牌 或 ⑨判定区牌 的数值。
		global: ["equipAfter", "addJudgeAfter", "loseAsyncAfter", "addToExpansionAfter", "cardsGotoSpecialAfter"],
	},
	// filter 只做「这个事件可能改动十态中的任意一项」的粗筛：十态共享同一份快照，
	// 若 filter 按当前态收窄，非当前态的数值变化就不会刷新快照，等到转换到那一态时
	// 会拿陈旧快照误判（漏发或连发）。精确判定放在 cost 里做（快照在那里无条件刷新）。
	filter(event, player) {
		if (!player.isIn()) return false;
		// 效果结算期间（内部又产生 lose/gain/changeHp 事件）不允许再次触发
		return !player.storage.threed_fuju_busy;
	},
	// 数值比较放在 cost：cost 一定会执行（无论玩家最终是否发动），
	// 所以快照在这里无条件刷新，不会因「玩家取消」而留下陈旧快照反复触发。
	async cost(event, trigger, player) {
		const now = lib.threedFujuValues(player);
		const old = Array.isArray(player.storage.threed_fuju_snap) ? player.storage.threed_fuju_snap.slice(0) : now.slice(0);
		player.storage.threed_fuju_snap = now.slice(0);
		const index = lib.threedFujuIndex(player);
		if (now[index] === old[index]) {
			event.result = { bool: false };
			return;
		}
		const next = (index + 1) % 10;
		if (!game.hasPlayer((target) => lib.threedFujuCanReduce(target, next))) {
			event.result = { bool: false };
			return;
		}
		const scoreFujuTarget = (target) => {
			if (!lib.threedFujuCanReduce(target, next)) return -100;
			if (next === 8) {
				const jCards = target.getCards("j");
				if (!jCards.length) return -10;
				return Math.max(...jCards.map((c) => -get.effect(target, c, target, player)));
			}
			return -get.attitude(player, target);
		};
		const bestScore = Math.max(...game.filterPlayer((t) => lib.threedFujuCanReduce(t, next)).map(scoreFujuTarget));
		const label = lib.threedFujuLabels[next];
		const bool = await player
			.chooseBool(`拂局：是否令一名角色将「${label}」减1？`)
			.set("ai", () => bestScore > 0)
			.forResult();
		if (!bool?.bool) {
			event.result = { bool: false };
			return;
		}
		const pick = await player
			.chooseTarget(
				`拂局：令一名角色将「${label}」减1`,
				(card, player2, target) => lib.threedFujuCanReduce(target, next),
				true
			)
			.set("ai", scoreFujuTarget)
			.forResult();
		if (!pick?.bool || !pick.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { next }, targets: pick.targets };
	},
	async content(event, trigger, player) {
		const target = event.targets?.[0];
		const next = typeof event.cost_data?.next === "number" ? event.cost_data.next : (lib.threedFujuIndex(player) + 1) % 10;
		// 防递归：减益过程本身会产生 lose/gain/changeHp 事件，屏蔽掉
		player.storage.threed_fuju_busy = true;
		try {
			await lib.threedFujuReduce(target, next, player);
			player.changeZhuanhuanji("threed_fuju");
		} finally {
			delete player.storage.threed_fuju_busy;
			// 减益已改变了「下一态」的数值，必须重新取快照，否则转换后立刻再次触发形成死循环
			player.storage.threed_fuju_snap = lib.threedFujuValues(player);
		}
	},
},

// === 浮遽（3D9J10 郭嘉）===
// 描述：锁定技，你于装备区牌置入弃牌堆后废除一个装备栏；你于使用非【杀】的基本牌后将体力上限减至体力值。
// 七问：
//   谁   = 郭嘉自己（两段都以「你」为主语，锁定技无选择权）。
//   何时 = ①你装备区的牌进入弃牌堆后（loseAfter 且 position 为弃牌堆）；
//         ②你使用非【杀】基本牌后（useCardAfter）。
//   条件 = ①必须是「装备区 → 弃牌堆」这条路径（换装备走 player.lose(...,"visible")，位置默认弃牌堆，
//         content.js:1096；装备/使用走的 lose 进 ui.special，被 position 判据排除）；
//         ②牌是基本牌且不是【杀】，且体力上限确实高于当前体力。
//   代价 = 无（锁定技）。
//   效果 = ①废除一个装备栏（chooseToDisable，原生 dcxiankuang xianding.js:13742 同款）；
//         ②体力上限减至当前体力值（差值 = maxHp - hp）。
//   持续 = 永久（装备栏废除与体力上限扣减都不回复）。
//   边界 = 装备栏已全废 / maxHp<=hp 时该段不做事；getlx:false 的 lose 直读 event.es（R13）。
threed_fujv: {
	audio: 2,
	locked: true,
	forced: true,
	// 两段是独立的分句与独立时机，按 R2 拆 subSkill + group（同一技能对象不能写两套 filter/content）
	group: ["threed_fujv_equip", "threed_fujv_basic"],
	subSkill: {
		// ① 你于装备区牌置入弃牌堆后废除一个装备栏
		equip: {
			locked: true,
			forced: true,
			trigger: { player: "loseAfter" },
			filter(event, player) {
				if (!player.isIn()) return false;
				// 只认「装备区 → 弃牌堆」：换装备走 player.lose(result.cards,"visible")，position 默认
				// 弃牌堆（content.js:1096）；使用/装备走的 lose 进 ui.special，被 position 判据排除。
				// getlx:false 的 lose 没有 getl，必须直读 event.es（content.js:11063-11067，R13）。
				if (!Array.isArray(event.es) || !event.es.length) return false;
				if (!event.es.some((card) => get.position(card, true) === "d")) return false;
				return player.countEnabledSlot() > 0;
			},
			async content(event, trigger, player) {
				// 优先废除空装备栏，避免弃置已有装备触发无限连锁
				await player.chooseToDisable({
					selectButton: [1, 1],
					ai(button) {
						const me = get.player();
						const eq = me.getCards("e", (c) => get.subtype(c) === button.link)[0];
						return eq ? 5 - get.equipValue(eq, me) : 10;
					},
				});
			},
		},
		// ② 你于使用非【杀】的基本牌后将体力上限减至体力值
		basic: {
			locked: true,
			forced: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				const card = event.card;
				if (!card || !player.isIn()) return false;
				// 非【杀】的基本牌 = 桃 / 酒；火杀雷杀等变体的 name 仍是 "sha"（library/index.js:13149-13164）
				if (get.type(card) !== "basic" || card.name === "sha") return false;
				return player.maxHp > player.hp;
			},
			async content(event, trigger, player) {
				// 「减至体力值」= 差值 = maxHp - hp（loseMaxHp 是相对扣减，player.js:8846-8864）
				const num = player.maxHp - player.hp;
				if (num > 0) await player.loseMaxHp(num);
			},
		},
	},
},

// === 复炬（3D9J10 郭嘉）===
// 描述：当你受到伤害时，你可以令一名角色摸/弃置X张牌（X为「拂局」状态编号的一半，向上取整），
//       若其此次以此法操作的牌数大于其之前/当前的牌数，你失去「复炬」直到其杀死角色/死亡。
// 七问：
//   谁   = 郭嘉发动；目标 = 郭嘉选择的「一名角色」（含自己）；摸或弃由郭嘉选。
//   何时 = 郭嘉受到伤害时（damageBegin3：content.js:11186 派发且 await；damageBegin4 不 await，
//         本技能要开摸/弃询问，必须挂在能等的窗口）。
//   条件 = 「拂局」状态编号 ≥ 1，即 X ≥ 1（没学拂局则整段不成立）。
//   代价 = 无；但可能因「操作的牌数 > 其牌数」而失去复炬。
//   效果 = 目标摸 X 张 或 弃置至多 X 张；随后比较实际移动数与该角色牌数。
//   持续 = 失去复炬一直持续到「其」杀死角色或死亡，由独立载体技 threed_fuju2_lost 恢复。
//   边界 = X 由 lib.threedFujuX 统一算，与动态描述同源；目标空手牌时摸牌段仍成立、弃牌段直接结束。
// 规则二义（AGENTS §2.1「要问」类）已按最自然读法实现并在交付说明中点明：
//   「其之前/当前的牌数」= 摸牌段比「摸牌前的手牌数」，弃牌段比「弃牌后的手牌数」。
threed_fuju2: {
	audio: 2,
	// 必须用 damageBegin3 而不是 damageBegin4：引擎里只有前四档是 await 的，
	// damageBegin4 写的是裸 `event.trigger("damageBegin4")`（content.js:11190），
	// 不等待回调 ⇒ 摸/弃牌询问会与伤害结算竞速，被这次伤害打死的郭嘉将永远发不出技能。
	trigger: { player: "damageBegin3" },
	filter(event, player) {
		return player.isIn() && lib.threedFujuX(player) > 0;
	},
	async cost(event, trigger, player) {
		const x = lib.threedFujuX(player);
		if (x <= 0) {
			event.result = { bool: false };
			return;
		}
		const scoreFuju2 = (target) => {
			const att = get.attitude(player, target);
			const h = target.countCards("h");
			if (att > 0) {
				if (target.hasSkillTag("nogain")) return 0;
				const risk = h < x && target.hp > 2 && x > 2 ? 4 : 0;
				return att * x - risk;
			}
			if (att < 0 && h > 0) {
				const d = Math.min(x, h);
				const risk = h <= x ? 4 : 0;
				return -att * d - risk;
			}
			return -10;
		};
		const bestTargetScore = Math.max(...game.filterPlayer((t) => t.isIn()).map(scoreFuju2));
		const bool = await player
			.chooseBool(`复炬：是否令一名角色摸或弃置${x}张牌？`)
			.set("ai", () => bestTargetScore > 0)
			.forResult();
		if (!bool?.bool) {
			event.result = { bool: false };
			return;
		}
		const pick = await player
			.chooseTarget(`复炬：令一名角色摸或弃置${x}张牌`, (card, player2, target) => target.isIn(), true)
			.set("ai", scoreFuju2)
			.forResult();
		if (!pick?.bool || !pick.targets?.length) {
			event.result = { bool: false };
			return;
		}
		const target = pick.targets[0];
		const result = await player
			.chooseControl([`令其摸${x}张牌`, `令其弃置${x}张牌`])
			.set("prompt", `复炬：令${get.translation(target)}摸${x}张牌，还是弃置${x}张牌？`)
			// 队友摸牌、敌人弃牌；敌人手牌为0时避免无效弃牌
			.set("ai", () => {
				const t = get.event().target;
				if (!t) return 0;
				if (get.attitude(get.player(), t) > 0) return 0;
				return t.countCards("h") > 0 ? 1 : 0;
			})
			.set("target", target)
			.forResult();
		event.result = { bool: true, cost_data: { mode: result?.index === 1 ? "discard" : "draw" }, targets: [target] };
	},
	async content(event, trigger, player) {
		const target = event.targets?.[0];
		const x = lib.threedFujuX(player);
		const mode = event.cost_data?.mode === "discard" ? "discard" : "draw";
		if (!target?.isIn() || x <= 0) return;
		const before = target.countCards("h");
		let moved = 0;
		let base = 0;
		if (mode === "draw") {
			await target.draw(x);
			moved = target.countCards("h") - before;
			// 摸牌段比「之前」的手牌数
			base = before;
		} else {
			if (!before) return;
			await target
				.chooseToDiscard("h", Math.min(x, before), true, `复炬：弃置${Math.min(x, before)}张牌`)
				.forResult();
			moved = before - target.countCards("h");
			// 弃牌段比「当前」（弃置后）的手牌数
			base = target.countCards("h");
		}
		if (moved > base) {
			// 失去复炬：disableSkill(载体key, 技能id)；恢复由载体技在 dieAfter 调 enableSkill(key)
			player.storage.threed_fuju2_lost = target.playerid;
			player.addSkill("threed_fuju2_lost");
			player.disableSkill("threed_fuju2_lost", "threed_fuju2");
			game.log(player, "失去了技能", "#y复炬");
		}
	},
},

// 复炬的恢复载体：不能放进 threed_fuju2 的 group（disableSkill 会级联禁用 group，
// player.js:11267-11270），所以用 addSkill 独立挂载。
// 键名沿用本扩 `_awake`/`_lost` 直调约定：disableSkill("threed_fuju2_lost", "threed_fuju2")
// ↔ enableSkill("threed_fuju2_lost")（坑-技能失效与标记显示 §④）。
threed_fuju2_lost: {
	charlotte: true,
	forced: true,
	silent: true,
	trigger: { global: "dieAfter" },
	filter(event, player) {
		const id = player.storage.threed_fuju2_lost;
		if (id == null) return false;
		// 死亡角色仍留在 game.playerMap（content.js:11606-11607 只从 game.players 摘除），
		// 所以 playerid 查得到；查不到说明已彻底离场，本次不恢复。
		const target = game.playerMap?.[id];
		if (!target) return false;
		// 「其杀死角色」= 目标为击杀者；「其死亡」= 目标本人死亡（event.player 是死者）
		return event.player === target || event.source === target;
	},
	async content(event, trigger, player) {
		// enableSkill 收的是 disableSkill 的第一个参数（禁用方键），不是被禁的技能 id
		player.enableSkill("threed_fuju2_lost");
		// 先 enableSkill 再 removeSkill：removeSkill 会触发本技 onremove
		player.removeSkill("threed_fuju2_lost");
		delete player.storage.threed_fuju2_lost;
	},
	onremove(player) {
		// 兜底：技能被移除时确保解禁
		player.enableSkill("threed_fuju2_lost");
	},
},

// 拂局 ④攻击范围 / ⑦手牌上限 的减益载体。
// 这两项都是派生值，只能靠 mod 累减（player.js:12304 attackRange / player.js:12388-12394 maxHandcard）。
// 完全照抄原生 clanfenjian_debuff（clan.js:1471-1484）与 clan.chenliuwushi（clan.js:8076）的形态：
//   **不写 mark/marktext**，用 markimage 固定图标；onremove:true 清 storage；
//   intro.markcount 显示负值、intro.content 用 `#` 占位当前值。
// 理由：mark 渲染优先级 markimage → markimage2 → marktext 兜底字符（player.js:10363-10394），
// 写了 mark:true 会走 mark 通道把 markimage 吃掉（R18 / 呈现与可视化标准 §范本B）。
threed_fuju_range: {
	charlotte: true,
	onremove: true,
	markimage: "image/card/attackRange.png",
	intro: {
		name: "拂局·攻击范围",
		markcount: (storage) => -storage,
		content: "攻击范围-#",
	},
	mod: {
		attackRange(player, num) {
			return num - player.countMark("threed_fuju_range");
		},
	},
},
threed_fuju_handcard: {
	charlotte: true,
	onremove: true,
	markimage: "image/card/handcard.png",
	intro: {
		name: "拂局·手牌上限",
		markcount: (storage) => -storage,
		content: "手牌上限-#",
	},
	mod: {
		maxHandcard(player, num) {
			return num - player.countMark("threed_fuju_handcard");
		},
	},
},

// === 示烈（3D10J003 罗宪）===
// 描述：每回合限一次，当你需要使用一张【杀】或【闪】时，你可以明置任意数量点数之和大于或等于X的手牌，
//   视为使用之。若为等于，你摸与此次明置牌张数等量的牌（X为你与当前回合角色的体力值之和）。
// 七问：
//   谁   = 罗宪自己。X = 罗宪.hp + 当前回合角色.hp（同一人时按字面相加两次）；回合外 _status.currentPhase
//          会被 delete（content.js:4319），此时省略当前回合角色项，只算罗宪自己的体力。
//   何时 = 「需要使用【杀】或【闪】时」⇒ enable:"chooseToUse"。杀→闪的响应窗本身就是 chooseToUse
//          （card/standard.js:161-162 设 type:"respondShan"），与原生 weijing（character/sp.js:34366）同措辞同入口；
//          决斗/南蛮/万箭的「打出」走 chooseToRespond，本技能不覆盖（skillTagFilter 拒 arg==="respond"）。
//   条件 = 「每回合限一次」⇒ usable:1。主动技桶是 getStat("skill")（filterEnable index.js:10636-10644、
//          hasUsableCard player.js:2997-3005）；useCard 会按 sourceSkill 把 backup 的计数写进同一桶
//          （content.js:4774 写 sourceSkill、:9186-9199 累加），所以用过一次后自动挡住，换回合由引擎重建 stat 重置
//          （content.js:4137）。另需手牌点数总和够 X，否则任何子集都凑不出。
//   代价 = 明置任意数量手牌。明置用 addShownCards（牌留在手牌区、对所有人持续可见，visible_ tag），
//          不是 showCards 的一次性「展示」；本扩 maokuo_kuolue（maokuo.js:625）与 xiaobai_liufang
//          （xiaobai.js:9656）的「明置」都是 addShownCards。
//   效果 = 视为使用【杀】/【闪】。明置的牌**不作底牌**，所以照原生 potqingyan 清壳
//          （character/bingshi.js:3234-3241：换 result.card 为纯 VCard、清空 result.cards），牌仍留在手牌；
//          「若为等于，你摸与此次明置牌张数等量的牌」按描述语序放在这张牌结算后（subSkill.draw 钩 useCardAfter）。
//   持续 = 一次性。
//   边界 = 至少明置 1 张（selectCard 函数强制递增到满足，count==0 时返回 [1,1] 堵住「明置 0 张白嫖」）；
//          点数 "unsure" 按 0 算；X 下限 0（濒死体力为负时按 0 算，此时永远「大于」，不会摸牌）。
//          没有素材时 precontent 用 result.cancel = true 重开窗口（bool=false 会结束出牌阶段）。
threed_shilie: {
	audio: 2,
	enable: "chooseToUse",
	usable: 1,
	// X 缓存在宿主 chooseToUse 上：filter / dialog / selectCard / backup / precontent 读同一个值，
	// 避免「选牌时满足、结算时不等」的漂移（hasUsableCard 预检也会先调 onChooseToUse，player.js:3043-3045）。
	onChooseToUse(event) {
		if (!event.player) return;
		event.set("shilieX", lib.threedShilieX(event.player));
	},
	// 开窗预检（响应与抵消.md「hiddenCard / 开窗预检」）：只放行基本牌，
	// 绝不放行锦囊/无懈——hiddenCard 对锦囊返回 true 会开出根本出不了的窗口。
	hiddenCard(player, name) {
		if (get.type(name) != "basic") return false;
		return lib.threedShilieCan(player);
	},
	filter(event, player) {
		// 首行放行：技能已点选后 filterCard 已被 backup 接管（印牌类技能标准.md §0.4）
		if (event.skill == "threed_shilie" || event._skill == "threed_shilie") return true;
		// 无懈窗不是「需要使用基本牌」，直接排掉
		if (event.type == "wuxie") return false;
		if (typeof event.filterCard != "function") return false;
		const x = typeof event.shilieX == "number" ? event.shilieX : lib.threedShilieX(player);
		if (!lib.threedShilieCan(player, x)) return false;
		// 用假牌探窗口需不需要任一基本牌，别自己猜 event.name（闪响应窗/求桃窗的 event.name 也是 chooseToUse）
		return get.inpileVCardList((info) => info[0] == "basic").some((info) =>
			event.filterCard(new lib.element.VCard({ name: info[2], nature: info[3], isCard: true }), player, event)
		);
	},
	chooseButton: {
		dialog(event, player) {
			const list = get.inpileVCardList((info) => {
				if (info[0] != "basic") return false;
				return event.filterCard(new lib.element.VCard({ name: info[2], nature: info[3], isCard: true }), player, event);
			});
			// dialog 必须返回 Dialog，不能裸 return（印牌类技能标准.md §7.10）
			if (!list.length) return ui.create.dialog("示烈：没有可视为使用的牌");
			const dialog = ui.create.dialog("示烈", [list, "vcard"]);
			// 只有一种可选牌面时不用再点一次
			if (list.length == 1) dialog.direct = true;
			return dialog;
		},
		check(button) {
			// 响应窗（闪响应/求桃）的 getUseValue 常是 0 或负，会让 AI 直接不选；非出牌阶段一律给 1
			const evt = get.event();
			const parent = typeof evt?.getParent == "function" ? evt.getParent() : null;
			if (!parent || parent.type != "phase") return 1;
			return get.player().getUseValue(new lib.element.VCard({ name: button.link[2], nature: button.link[3], isCard: true }));
		},
		backup(links, player) {
			const [, , name, nature] = links[0];
			const evt = get.event();
			const xnum = typeof evt?.shilieX == "number" ? evt.shilieX : lib.threedShilieX(player);
			return {
				audio: "threed_shilie",
				filterCard: () => true,
				ignoreMod: true,
				position: "h",
				// 「任意数量、点数之和 ≥ X」：至少 1 张、上限不限；由 filterOk 校验点数之和 ≥ X，
				// 避免 selectCard 返回 [count, count] 锁死选牌上限或导致 AI 选满 1 张即提前 return true。
				selectCard: [1, Infinity],
				filterOk() {
					const cards = ui.selected.cards;
					if (!cards.length) return false;
					const event2 = get.event();
					const x = typeof event2?.shilieX == "number" ? event2.shilieX : xnum;
					let sum = 0;
					for (const card of cards) {
						const num = get.number(card);
						sum += typeof num == "number" ? num : 0;
					}
					return sum >= x;
				},
				// AI 逐张评分：优先凑出正好为 X 倍数且尽可能多张的手牌，否则取超过 X 最小的值
				ai1(card) {
					const me = get.player();
					const event2 = get.event();
					const x = typeof event2?.shilieX == "number" ? event2.shilieX : xnum;
					const selected = ui.selected.cards || [];
					let sum = 0;
					for (const cardx of selected) {
						const num = get.number(cardx);
						sum += typeof num == "number" ? num : 0;
					}
					if (selected.length > 0 && sum >= x && (x === 0 || sum % x === 0)) return -1;
					const cnum = get.number(card);
					const cval = typeof cnum == "number" ? cnum : 0;
					const after = sum + cval;
					const base = Math.max(1, 20 - get.value(card, me));
					if (x > 0) {
						const rest = me
							.getCards("h")
							.filter((c) => c !== card && !selected.includes(c));
						const maxSum = after + rest.reduce((s, c) => s + Math.max(0, get.number(c) || 0), 0);
						const reach = new Array(maxSum + 1).fill(false);
						if (after <= maxSum) reach[after] = true;
						for (const rc of rest) {
							const rn = get.number(rc) || 0;
							if (rn <= 0) continue;
							for (let s = maxSum; s >= after + rn; s--) {
								if (reach[s - rn]) reach[s] = true;
							}
						}
						let canHitMult = false;
						for (let m = x; m <= maxSum; m += x) {
							if (reach[m]) {
								canHitMult = true;
								break;
							}
						}
						if (after >= x && after % x === 0) return base + 1000;
						if (canHitMult) return base + 500 + cval;
						if (selected.length > 0 && sum >= x) return -1;
						if (after < x) return base + 100 + after;
						return Math.max(1, base + 50 - (after - x));
					}
					if (selected.length > 0 && sum >= x) return -1;
					return base + 1000;
				},
				viewAs: { name, nature, isCard: true, suit: "none", number: null },
				popname: true,
				log: false,
				async precontent(event, trigger, player2) {
					player2.logSkill("threed_shilie");
					const res = event.result;
					const cards = (res.cards || []).slice();
					if (!cards.length) {
						// 没有素材：重开窗口（用 cancel 而不是 bool=false，后者会结束出牌阶段）
						res.cancel = true;
						return;
					}
					let sum = 0;
					for (const card of cards) {
						const num = get.number(card);
						sum += typeof num == "number" ? num : 0;
					}
					// 明置：牌留在手牌区、对所有人持续可见（visible_ tag），不是一次性展示
					await player2.addShownCards(cards, "visible_threed_shilie");
					// 清壳：明置的牌不作为这张虚拟牌的底牌（原生 potqingyan，character/bingshi.js:3234-3241）
					res.card = new lib.element.VCard({ name, nature, isCard: true });
					res.cards = [];
					// 「点数和若为X的倍数，你摸与此次明置牌张数等量的牌」：张数挂到 useCard 事件上，
					// 由 subSkill.draw 在这张牌结算后摸（_apply_args 会被 useResult 复制进 useCard，player.js:7367-7371）
					const isMultiple = xnum === 0 ? sum === 0 : sum % xnum === 0;
					if (isMultiple) res._apply_args = { threed_shilie_draw: cards.length };
				},
			};
		},
		prompt(links) {
			const evt = get.event();
			const x = typeof evt?.shilieX == "number" ? evt.shilieX : lib.threedShilieX(get.player());
			const natureStr = links[0][3] ? get.translation(links[0][3]) : "";
			return `示烈：明置任意数量点数之和不小于${get.cnNumber(x)}的手牌，视为使用一张${natureStr}【${get.translation(links[0][2])}】`;
		},
	},
	group: ["threed_shilie_draw"],
	subSkill: {
		// 「点数和若为X的倍数，你摸与此次明置牌张数等量的牌」——描述语序在这张牌之后，所以钩 useCardAfter
		// （「视为使用」走 useCard 链，不是 respond；判 skill 名的写法照 threed_wangzhi_draw）
		draw: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return event.skill == "threed_shilie_backup" && (event.threed_shilie_draw || 0) > 0;
			},
			async content(event, trigger, player) {
				const num = trigger.threed_shilie_draw;
				if (num > 0) await player.draw(num);
			},
		},
	},
	ai: {
		// 「使用」全基本牌预检：覆盖 chooseToUse（杀/闪/桃/酒）；打出窗（决斗/南蛮/万箭）不覆盖（印牌类技能标准.md §4）
		respondSha: true,
		respondShan: true,
		save: true,
		skillTagFilter(player, tag, arg) {
			if (arg === "respond") return false;
			return lib.threedShilieCan(player);
		},
		order(item, player) {
			const event = _status.event;
			const playerx = player || event?.player;
			if (!playerx || typeof event?.filterCard !== "function") return 0;
			if (event.filterCard({ name: "tao", isCard: true }, playerx, event) && playerx.isDamaged()) {
				return 5.5;
			}
			if (event.filterCard({ name: "sha", isCard: true }, playerx, event)) {
				if (
					!playerx.hasShan() &&
					!game.hasPlayer(
						(current) =>
							playerx.canUse("sha", current) &&
							current.hp === 1 &&
							get.effect(current, { name: "sha" }, playerx, playerx) > 0
					)
				) {
					return 0;
				}
				const x = typeof event.shilieX === "number" ? event.shilieX : lib.threedShilieX(playerx);
				if (x > 0 && playerx.getCards("h").reduce((s, c) => s + (get.number(c) || 0), 0) >= x) {
					return 4.5;
				}
				return 2.95;
			}
			return 3.15;
		},
		result: { player: 1 },
	},
},

// === 逆势（3D10J005 张悌）===
// 描述：锁定技，准备阶段，你须与手牌少于你的一名其他角色交换手牌。若你为手牌最少的角色，
//   你须先将手牌摸至比手牌数最少的其他角色多一张牌；若你为装备最少的角色，
//   你须先将体力回复比体力值最多的其他角色少一点体力。乘势：获得“竭御”直到下回合开始。
// 实现：① 「准备阶段」= phaseZhunbeiBegin（不是 phaseBegin/phaseZhunbeiEnd）；
//   锁定技 + 「须」⇒ locked + forced，没有取消路径，全部动作写在 content 里。
//   ② 「若你为手牌最少的角色」按最自然读法：没有任何其他角色手牌严格少于你（并列时你也算最少），
//      直接用原生 player.isMinHandcard()（player.js:12812，only=false 即「不小于我的都算并列」）。
//   ③ 「先」= 交换之前：以「手牌数最少的其他角色」为基准，player.draw(minOthers + 1 - 自己手牌数)。
//      摸完后自己必然比最少的其他角色多一张，于是②一定能选出交换对象。
//   ④ 「若你为装备最少的角色」同款用原生 player.isMinEquip()（player.js:12848，并列算最少）。
//      「体力回复比体力值最多的其他角色少一点体力」= 回复至 (其他角色最高体力 - 1)；
//      不超过自己的体力上限（player.recover 本身也会截断，这里显式 Math.min 更清楚）。
//   ⑤ 「交换手牌」用引擎原生 player.swapHandcards（player.js:8078 → content.js:10329：先 loseAsync
//      到处理区再 gaincardMultiple 交换），不手写 lose/gain。原生同款：
//      potgongmou（bingshi.js:3421）、jsrgguiji（jsrg.js:5932）、olzhenshan（onlyOL.js:1888）。
//   ⑥ 「乘势」= 本扩固定用语，指前置条件全部满足后的附加效果（同 qunyou_sc1_guanyong 冠勇
//      sanshe.js:9072 的 player.popup("乘势","fire")、qunyou_pantan 叛探 xiaobai.js:11028）。
//      不是独立技能，不需要写 _info，只在实现里做效果。
//      「获得竭御」= 原生技能 jieyu（character/mobile.js:15712），按 id 授予。
//      「直到下回合开始」= 自己的下个准备阶段前，原生写法 addTempSkill(id, { player: "phaseBefore" }）
//      （refresh.js:14400 new_tishen2、refresh.js:15376 reluoyi2 同款）。
threed_nishi: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "phaseZhunbeiBegin" },
	filter(event, player) {
		// 有第二名角色在场就一定有动作：手牌少于你 → 直接交换；你最少 → 先摸到「最少者+1」再交换。
		return game.hasPlayer((current) => current != player && current.isIn());
	},
	async content(event, trigger, player) {
		// 「乘势」= 前置分支的条件**全部**满足时才触发的附加效果（同本扩冠勇 sanshe.js:9072
		// `if (isRed && isBasic)`、叛探 xiaobai.js:11029 `if (hasDamage && hasSame)`）。
		// 逆势的两个前置条件就是下面 ①②（手牌最少 / 装备最少），必须在做任何改动手牌/体力的动作前
		// 就固定下来 —— 摸牌会改变手牌数、回复会改变体力，事后重判会得出不同结论。
		const minHandcard = player.isMinHandcard();
		const minEquip = player.isMinEquip();
		// ① 若你为手牌最少的角色（含并列）：先摸至比手牌数最少的其他角色多一张
		if (minHandcard) {
			const others = game.filterPlayer((current) => current != player && current.isIn());
			if (others.length) {
				const min = Math.min(...others.map((current) => current.countCards("h")));
				const num = min + 1 - player.countCards("h");
				if (num > 0) await player.draw(num);
			}
		}
		// ② 若你为装备最少的角色（含并列）：先回复体力至比体力值最多的其他角色少一点
		if (minEquip) {
			const others = game.filterPlayer((current) => current != player && current.isIn());
			if (others.length) {
				const maxHp = Math.max(...others.map((current) => current.getHp()));
				const num = maxHp - 1 - player.getHp();
				// 不能超过体力上限；num<=0 时无需回复
				if (num > 0) await player.recover(Math.min(num, player.maxHp - player.hp));
			}
		}
		// ③ 与一名手牌少于你的其他角色交换手牌
		const targets = game.filterPlayer((current) => current != player && current.isIn() && current.countCards("h") < player.countCards("h"));
		let target = null;
		if (targets.length == 1) {
			target = targets[0];
		} else if (targets.length > 1) {
			const result = await player
				.chooseTarget("逆势：与一名手牌少于你的其他角色交换手牌", true, (card, player2, target2) => {
					return target2 != player2 && target2.isIn() && target2.countCards("h") < player2.countCards("h");
				})
				// 换到价值更高的手牌才划算
				.set("ai", (target2) => {
					const player2 = get.player();
					const sumVal = (cards, viewer) => cards.reduce((sum, card) => sum + get.value(card, viewer), 0);
					const tCards = target2.getCards("h");
					const mCards = player2.getCards("h");
					const tValForMe = sumVal(tCards, player2);
					const mValForMe = sumVal(mCards, player2);
					const tValForTarget = sumVal(tCards, target2);
					const mValForTarget = sumVal(mCards, target2);
					const att = get.attitude(player2, target2);
					if (att < 0) return (tValForMe - mValForMe) - (mValForTarget - tValForTarget);
					if (att > 0) return (tValForMe - mValForMe) + (mValForTarget - tValForTarget) * 0.6 + (player2.needsToDiscard() > 0 ? 1.5 : 0.5);
					return tValForMe - mValForMe;
				})
				.forResult();
			if (result?.bool && result.targets?.length) target = result.targets[0];
		}
		if (target?.isIn()) {
			player.logSkill("threed_nishi", target);
			player.line(target, "green");
			await player.swapHandcards(target);
		}
		// ④ 乘势：两个前置条件（手牌最少 且 装备最少）**同时**满足时才获得“竭御”直到下回合开始。
		// 「乘势」在本扩是固定用语，指前置分支的条件全部满足后追加的效果：
		//   冠勇 qunyou_sc1_guanyong 为 `if (isRed && isBasic)`（sanshe.js:9072）；
		//   叛探为 `if (hasDamage && hasSame)`（xiaobai.js:11029）。
		//   逆势的对应条件即 ①②，用改动前固定的 minHandcard / minEquip 判定（二者互不包含）。
		// 「竭御」取外服版本 twjieyu（character/tw.js:25912），按 id 授予。
		// 「直到下回合开始」= 自己的下个准备阶段前，原生写法 addTempSkill(id, { player: "phaseBefore" })
		// （refresh.js:14400 new_tishen2、refresh.js:15376 reluoyi2 同款）。
		if (minHandcard && minEquip) {
			player.popup("乘势", "fire");
			player.addTempSkill("twjieyu", { player: "phaseBefore" });
			game.log(player, "触发了乘势：获得了", "#g【竭御】", "直到下回合开始");
		}
	},
},

// === 覆江（3D10J005 张悌）===
// 描述：其他角色获得你的牌时，若其装备区里：有牌，你可以弃置其中一张牌；没有牌，你可以对该角色造成1点伤害。
//
// 原生参考（字段结构照抄）：
//   · 推诚 dcsbtuicheng（xianding.js:22960）：「其他角色获得你的牌」= global:["gainAfter","loseAsyncAfter"]
//     + getIndex 列出获得方 + filter 用 getl(player).cards2 与 getg(target) 求交；
//   · 弘援 olhongyuan（sp.js:22938）、新恩怨 xinenyuan1（yijiang.js:13409）：同为该双时机组合。
//   ⚠️ 时机名是 loseAsyncAfter（不是 loseAsyncEnd）；原生 28 处同款。
//
// 本技能多一层情况（交换手牌 逆势 swapHandcards）：
//   swapHandcards 分两步（content.js:10329-10345）：
//     ① loseAsync({player,target,cards1,cards2}) → 双方把牌 lose 到处理区（swapHandcardsx）；
//     ② loseAsync({gain_list}) → gaincardMultiple 发牌。
//   第②步没有传 player/cards，所以 gaincardMultiple 里 `if (player && cards)` 不成立（content.js:5493），
//   该事件不产生 lose 子事件 ⇒ 第②步的 getl(player) 为空；而牌此时已在处理区、get.owner 也为空，
//   第②步内建 gain 也不建 lose（content.js:10403-10434）。
//   所以「交换」路径上，getl 判据必须回退到「回溯牌移动历史」：看这些牌在被获得前是否由你失去。
//   getGlobalHistory("cardMove") 是原生查牌移动历史的通用入口（jsrg.js:10279、xianding.js:27268 等）。
threed_fujiang: {
	audio: 2,
	trigger: { global: ["gainAfter", "loseAsyncAfter"] },
	getIndex(event, player) {
		if (!event.getg || !event.getl) return [];
		const lost = event.getl(player)?.cards2 || [];
		return game.filterPlayer((current) => {
			if (current === player || !current.isIn()) return false;
			const got = event.getg(current) || [];
			if (!got.length) return false;
			// ① 常规路径：本事件就记录了「我失去了这些牌」（推诚同款判据）
			if (lost.length && got.some((card) => lost.includes(card))) return true;
			// ② 交换/批量路径：本事件没有 lose 记录，回溯牌移动历史判断归属
			return got.some((card) => lib.threedFujiangWasMine(card, player));
		}).sortBySeat();
	},
	filter(event, player, triggername, indexedData) {
		// indexedData 是 filter 的第 4 个形参（library/index.js:10837），不是 event.indexedData
		return !!indexedData;
	},
	logTarget(trigger, player, triggername, indexedData) {
		return indexedData;
	},
	async content(event, trigger, player) {
		const target = event.indexedData;
		if (!target?.isIn()) return;
		if (target.countCards("e") > 0) {
			// 「有牌，你可以弃置其中一张牌」
			await player.discardPlayerCard(target, "e", 1, true);
		} else {
			// 「没有牌，你可以对该角色造成1点伤害」
			await target.damage(1, player);
		}
	},
	check(trigger, player, triggername, indexedData) {
		const target = indexedData;
		if (!target?.isIn()) return false;
		// 有装备就弃装备（对敌方才有意义），没装备就砸伤害
		if (target.countCards("e") > 0) return get.attitude(player, target) < 0;
		return get.damageEffect(target, player, player) > 0;
	},
	ai: {
		threaten: 1.2,
	},
},

// === 三思（3D10J006 诸葛靓）===
// 描述：转换技，出牌阶段限一次，你可以重铸①两张牌②三种类别的牌③四种花色的牌，令一名角色摸三张牌。
// 实现：三态转换技用 zhuanhuanji:"number" + zhuanhuanLimit:3（缺省 2，get/index.js:7135-7148 必须显式给 3），
//      态号经 lib.threedSansiIndex 取 %3；dynamicTranslate 与 filter/content 读同一处（同源原则）。
//      ①两张牌 = 任意两张；②三种类别 = 基本/装备/锦囊各一；③四种花色 = 四种花色各一。
//      「重铸」走 player.recast（引擎统一入口），重铸后令一名角色摸三张。
// 辅助函数 lib.threedSansiIndex / lib.threedSansiPick 定义在文件末尾（对象外）。
threed_sansi: {
	audio: 2,
	zhuanhuanji: "number",
	zhuanhuanLimit: 3,
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		return !!lib.threedSansiPick(player, lib.threedSansiIndex(player));
	},
		filterCard(card, player) {
			const index = lib.threedSansiIndex(player);
			if (index === 0) return true;
			if (index === 1) {
				const t = get.type2(card, player);
				return !ui.selected.cards.some((c) => get.type2(c, player) === t);
			}
			const s = get.suit(card, player);
			return !ui.selected.cards.some((c) => get.suit(c, player) === s);
		},
		complexCard: true,
		selectCard() {
			const index = lib.threedSansiIndex(get.player());
			return [2, 3, 4][index] || 2;
		},
		position: "he",
		check(card) {
			const me = get.player();
			return 7 - get.value(card, me);
		},
		async content(event, trigger, player) {
			await player.recast(event.cards);
		if (!player.isIn()) return;
		// 「令一名角色摸三张牌」
		const result = await player
			.chooseTarget("三思：令一名角色摸三张牌", true, lib.filter.all)
			.set("ai", (target) => {
				const me = get.player();
				return get.attitude(me, target) * (target.hasSkillTag("nogain") ? 0.1 : 1);
			})
			.forResult();
		const target = result?.bool ? result.targets?.[0] : player;
		if (target?.isIn()) await target.draw(3);
		player.changeZhuanhuanji("threed_sansi");
	},
	mark: true,
	marktext: "☯",
	intro: {
		content(storage, player) {
			return lib.dynamicTranslate.threed_sansi(player);
		},
		markcount(storage, player) {
			return lib.threedSansiIndex(player) + 1;
		},
	},
	ai: {
		order: 7.8,
		result: { player: 1 },
	},
},

// === 竭忠（3D10J006 诸葛靓）===
// 描述：每轮限一次，其他角色进入濒死时，你可以令其将体力值回复至1点，然后你转换"三思"的状态；
//      然后若"三思"状态：为①，你失去1点体力；为③，重置此技能。
// 实现：round:1 由引擎管每轮一次；dying 事件锁定其他角色；「回复至1点」用 recoverTo；
//      转换走 changeZhuanhuanji；① 态失去1点体力；③ 态重置本轮次数（清 _roundcount）。
threed_jiezhong: {
	audio: 2,
	round: 1,
	trigger: { global: "dying" },
	filter(event, player) {
		return event.player != player && event.player?.isIn() && player.hasSkill("threed_sansi");
	},
	async cost(event, trigger, player) {
		event.result = await player
			.chooseBool("竭忠：令" + get.translation(trigger.player) + "将体力值回复至1点，然后转换「三思」的状态？")
			.set("ai", () => {
				const me = get.player();
				if (get.attitude(me, trigger.player) <= 0) return false;
				const curIdx = lib.threedSansiIndex(me);
				// 从③转至①会使自己失去1点体力，仅剩1血时防自杀
				if (curIdx === 2 && me.hp <= 1 && !me.hasSkillTag("nodie") && !me.hasCard("tao", "h")) return false;
				return true;
			})
			.forResult();
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		if (!target?.isIn()) return;
		player.logSkill("threed_jiezhong", target);
		// 回复至 1 点（recoverTo 是引擎标准写法，原生多处使用）
		await target.recoverTo(1);
		// 转换三思
		if (player.hasSkill("threed_sansi")) player.changeZhuanhuanji("threed_sansi");
		// 按转换后的状态处理
		const index = lib.threedSansiIndex(player);
		if (index == 0) {
			// ①：你失去1点体力
			await player.loseHp(1);
		} else if (index == 2) {
			// ③：重置此技能（清本轮次数）
			if (player.storage) delete player.storage.threed_jiezhong_roundcount;
		}
	},
	ai: {
		threaten: 1.2,
	},
},

// === 涟洏（3D10J002 薛灵芸）===
// 描述：当你使用不因此技能获得的红色牌后，你可以获得之并令之不计入手牌上限，
//   然后你只能使用点数不大于此牌的牌直到回合结束。
// 七问：
//   谁 = 你（使用牌的玩家）；何时 = useCardAfter；条件 = 该牌颜色为红、点数可知、
//        且**不是涟洏自己以此法获得的牌**（否则获得→再用→再获得，无限循环）；
//   代价 = 无（「可以」= 发动或不发动，都不扣次数）；
//   效果 = ① 获得之；② 令这些牌不计入手牌上限（gaintag + mod.ignoredHandcard）；③ 本回合只能使用点数不大于此牌的牌；
//   持续 = 牌立即进手牌；「不计入手牌上限」常驻（gaintag 一直在）；限制挂 addTempSkill(…, { player: "phaseAfter" }) → 本回合结束卸下；
//   边界 = 实体牌逐张拿；转化牌取材料最小点数；凭空虚拟牌点数未知 → 不发动（无法表达"不大于"）。
// 取证（3+ 同模式原生，匹配入口/事件归属/选择窗口/生命周期四项）：
//   · 「使用后仍在弃牌堆的实体牌」→ filterInD 口径（polyfill.js:276 `pos.includes(get.position(card, true))`，默认 "o"=弃牌堆）。
//     原生 ollihuo4（refresh.js:7892 filter + :7895 `trigger.cards.filterInD()`）、rezhongyong（refresh.js:7910）、
//     yijiang.js:11310、huicui.js:12524。牌在 useCard 结算后由 orderingDiscard 冲进弃牌堆；
//     处理区（ui.ordering）/ 移出区（s）都不算 ⇒ 必须走位置判定，不能直接 gain(event.cards)。
//   · 「本回合只能用点数小于 X 的牌」→ 临时子技 + mod.cardEnabled2 否决：原生 jsrgyoujin_forbid
//     （jsrg.js:2843-2859，addTempSkill + markAuto 存点数 + cardEnabled2）与 gnjinfan_nouse（newjiang.js:6808-6821）。
//     用 cardEnabled2 而不是 cardEnabled：lib.filter.cardEnabled（index.js:10761-10771）**先**查 cardEnabled2、
//     命中即返回；只用 cardEnabled 会被 cardEnabled2 的 "unchanged" 放行先短路掉。
//   · 「不计入手牌上限」→ gaintag + mod.ignoredHandcard：本扩 threed_zhongxie_mark（钟歇）同款，
//     原生 mbkoulve（mobile.js:5240）同族。
//   · 上限值存 provider.storage（与 jsrgyoujin 的 markAuto 同口径），呈现配 mark 子技（R18）。
threed_lianer: {
	audio: 2,
	trigger: { player: "useCardAfter" },
	// 常驻「不计入手牌上限」的 mod 载体（读 gaintag，必须常驻，故进 group）
	group: ["threed_lianer_ignore"],
	filter(event, player) {
		if (!event.card || get.color(event.card, false) != "red") return false;
		// 「不因此技能获得的红色牌」：涟洏自己获得时打了 lib.threedLianerTag，带该 tag 的牌不再触发
		// （否则「获得 → 本回合再用 → 再获得」无限循环）。判定看**实体牌**（gaintag 在实体牌上）。
		const ents = lib.threedLianerEntities(event);
		if (ents.length && ents.every((card) => card.hasGaintag?.(lib.threedLianerTag))) return false;
		// 点数未知（凭空虚拟牌）→ 无法表达"小于此牌"，直接不发动
		return typeof lib.threedLianerValue(event) == "number";
	},
	async cost(event, trigger, player) {
		// 「可以」：给取消路径。能拿实体牌 → 文案讲"获得并限制"；拿不到实体 → 只讲"限制"
		const cards = lib.threedLianerCards(trigger);
		const name = get.translation(trigger.card);
		const text = lib.threedLianerText(trigger.card);
		const prompt = cards.length
			? `涟洏：获得${name}并令之不计入手牌上限，然后本回合你只能使用点数不大于${text}的牌？`
			: `涟洏：本回合你只能使用点数不大于${text}的牌，是否发动？`;
		const result = await player
			.chooseBool(prompt)
			.set("ai", () => lib.threedLianerAiValue(get.player(), get.event().triggerx))
			.set("triggerx", trigger)
			.forResult();
		event.result = { bool: !!result?.bool, cost_data: { cards } };
	},
	async content(event, trigger, player) {
		const value = lib.threedLianerValue(trigger);
		if (typeof value != "number") return;
		player.logSkill("threed_lianer");
		// ① 获得之：只拿"此刻仍在弃牌堆"的实体牌（filterInD 口径；已被移走的拿不到）
		const cards = (event.cost_data?.cards || []).filter((card) => get.position(card, true) == "o");
		if (cards.length) {
			await player.gain(cards, "gain2");
			// ② 令这些牌不计入手牌上限：打上常驻 gaintag（threed_lianer_ignore 的 mod 读它）
			player.addGaintag(cards, lib.threedLianerTag);
			game.log(player, "获得的", cards, "不计入手牌上限");
		}
		// ③ 本回合只能用点数不大于此牌的牌：临时子技 + 覆盖式写入上限并刷新 markcount
		player.addTempSkill("threed_lianer_ban", { player: "phaseAfter" });
		player.setStorage("threed_lianer_ban", value);
		player.updateMark("threed_lianer_ban");
		game.log(player, "本回合只能使用点数不大于", "#y" + lib.threedLianerText(trigger.card), "的牌");
	},
	subSkill: {
		// 常驻：涟洏获得的牌不计入手牌上限（读 gaintag，故必须常驻而非临时）
		ignore: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			mod: {
				ignoredHandcard(card, player) {
					if (card.hasGaintag?.(lib.threedLianerTag)) return true;
				},
			},
		},
		// 本回合的「只能用点数不大于 X 的牌」限制。charlotte = 不进技能栏、不可被他人看见/禁用。
		ban: {
			charlotte: true,
			forced: true,
			popup: false,
			mark: true,
			marktext: "涟",
			onremove: true,
			intro: {
				content: "本回合你只能使用点数不大于$的牌",
			},
			mod: {
				cardEnabled2(card, player) {
					const limit = player.storage?.threed_lianer_ban;
					if (typeof limit != "number") return;
					// 手牌实体会直接进来；虚拟牌走 autoViewAs 时末参不是实体，
					// 用 try { get.card() } 读当前选择拿实体（mod键总表 §1.2 的 cardEnabled2 读法）
					let real = card;
					if (get.itemtype(real) != "card") {
						try {
							real = get.card();
						} catch (e) {
							return;
						}
						if (!real || get.itemtype(real) != "card") return;
						if (!player.getCards("hs").includes(real)) return;
					}
					const num = get.number(real, player);
					if (typeof num != "number") return;
					if (num > limit) return false;
				},
			},
		},
	},
},

// === 暗织（3D10J002 薛灵芸）===
// 描述：一名角色的回合开始时，若最近进入并在弃牌堆的牌包含黑色，你可以指定一名角色，
//       此回合其第一次成为黑色牌的目标时，此牌对其无效。
// 七问：
//   谁 = 你在任意角色回合开始时发动，指定任意一名角色（含自己）为本回合的保护对象；
//   何时 = global phaseBegin（每名角色回合开始，含你的回合）；条件 = 最近一批进弃牌堆的牌含黑色且仍在弃牌堆；
//   代价 = 无；效果 = 本回合内置一次性监听：该角色第一次成为黑色牌的目标时，此牌对其无效；
//   持续 = 本回合（子技 addTempSkill(…, { player: "phaseAfter" }) 到该回合结束卸下）；
//   边界 = 监听子技挂在"被指定角色"身上才拿得到 target 时机，用 storage 记 used；同回合重发覆盖式重挂；
//          虚拟牌颜色取 trigger.card（useCardToTargeted 的 event.card 就是被使用的牌，content.js:9374）。
// 取证（3+ 同模式原生）：
//   · 「成为牌的目标时令此牌对其无效」→ trigger:{target:"useCardToTargeted"} + useCard.excluded.add(target)：
//     xinfu_fuyin（shenhua.js:1356-1377，含"每回合第一次"的历史判定范式）、twliuli（tw.js:9282-9317）、
//     sbyijue/其他 excluded 写法。消费点：useCard 第 12 步 `if (event.excluded.includes(targets[num]))` → 走
//     useCardToExcluded、不结算（content.js:9530-9541）；useCardToTargeted 是第 10 步（content.js:9441），
//     且第 10 步的 next.excluded 与 useCard 的 event.excluded 是**同一个数组**（content.js:9378）⇒ 写入即生效。
//   · 「回合开始时」的全局监听：`trigger:{global:"phaseBegin"}` 是原生常规写法。
//   · 「指定一名角色 + 本回合记录」：本扩 threed_zhuanshe 的 storage + addTempSkill 范式。
//   · 「本回合第一次」= 子技自己的 used 标志；不借用 isFirstTarget4（那个是"本次使用的第一个目标"，口径不符）。
//   · 弃牌堆口径见 lib.threedAnzhiRecentCards（R16：堆顶是最后一个 childNode）。
threed_anzhi: {
	audio: 2,
	trigger: { global: "phaseBegin" },
	filter(event, player) {
		return lib.threedAnzhiHasBlack();
	},
	async cost(event, trigger, player) {
		const result = await player
			.chooseTarget(
				"暗织：指定一名角色，其本回合第一次成为黑色牌的目标时，此牌对其无效",
				lib.filter.all
			)
			.set("ai", (target) => {
				const player2 = get.player();
				if (!lib.threedAnzhiCountBlack(player2, target)) return 0;
				const att = get.attitude(player2, target);
				if (att <= 0) return att;
				let weight = target == player2 ? 1.5 : 1;
				if (target.hp <= 2) weight *= 1.4;
				if (trigger.player === target) weight *= 0.5;
				return att * weight;
			})
			.forResult();
		event.result = { bool: !!result?.bool, cost_data: { target: result?.targets?.[0] } };
	},
	async content(event, trigger, player) {
		const target = event.cost_data?.target;
		if (!target?.isIn()) return;
		player.logSkill("threed_anzhi", target);
		// 监听子技必须挂在「被保护的角色」身上才能拿到 target:"useCardToTargeted" 的时机，
		// 所以数据挂 target；拥有者只在命中时借 data.owner 补一条日志。
		// 覆盖式写入：同一回合内若先前已指定过别人，直接改挂（旧目标身上的 tempSkill 到本回合结束自然卸下）。
		target.setStorage("threed_anzhi_data", { owner: player, used: false });
		target.addTempSkill("threed_anzhi_effect");
		target.markSkill("threed_anzhi_effect");
	},
	subSkill: {
		// 一次性监听：挂在「被指定的角色」身上，本回合第一次成为黑色牌的目标时把此牌从其目标里剔除
		effect: {
			charlotte: true,
			forced: true,
			popup: false,
			mark: true,
			marktext: "织",
			onremove(player) {
				delete player.storage.threed_anzhi_data;
			},
			intro: {
				content: "本回合你第一次成为黑色牌的目标时，此牌对你无效",
			},
			trigger: { target: "useCardToTargeted" },
			filter(event, player) {
				const data = player.storage?.threed_anzhi_data;
				if (!data || data.used) return false;
				if (get.color(event.card, false) != "black") return false;
				// 已被其他效果排除的目标不重复算
				if (Array.isArray(event.excluded) && event.excluded.includes(player)) return false;
				return true;
			},
			async content(event, trigger, player) {
				const data = player.storage?.threed_anzhi_data;
				if (!data || data.used) return;
				data.used = true;
				// 「此牌对其无效」= 把它加进 useCard 的 excluded；第 12 步读到后改走 useCardToExcluded 不结算
				trigger.getParent().excluded.add(player);
				game.log(trigger.card, "对", player, "无效");
				if (data.owner && data.owner.isIn() && data.owner.hasSkill("threed_anzhi")) {
					data.owner.logSkill("threed_anzhi", player);
				}
				player.removeSkill("threed_anzhi_effect");
			},
		},
	},
},

// === 屯守（3D10J008 黄祖）===
// 描述：出牌阶段开始时，你可以摸两张牌，然后本回合你使用牌指定其他角色为目标后，将其一张牌扣置于你的武将牌上；
//   若你使用的牌点数大于你此阶段使用的上一张牌，你将武将牌上的一张牌翻面；
//   回合结束时，你获得武将牌上正面向上的所有牌，将其余牌置入弃牌堆。
//
// 七问：
//   谁   = 全部由你（黄祖）执行：摸牌 / 扣置到"你的"武将牌 / 翻面 / 收牌；被扣牌的是该牌的目标角色。
//   何时 = ①出牌阶段开始时 → phaseUseBegin（引擎在 phaseUse 内容里显式派发，content.js:4463）；
//          ②使用牌逐目标结算前 → useCardToTargeted（content.js:9441，step 10）；
//          ③点数比较 → useCardAfter（此时「这张牌算不算被使用了」已定案）；
//          ④回合结束时 → phaseAfter（坑-清单 R15：phase 内容跑完所有阶段后派发一次，content.js:4313-4314）。
//   条件 = ①「可以」：cost 里 chooseBool，取消即整条不生效；②「你本回合使用的牌」= 本回合内、你使用的牌；
//          ③「大于你此阶段使用的上一张牌」：本阶段还没有上一张时不算（没有可比对象），
//             点数取 get.number，无点数的虚拟牌返回 undefined ⇒ 视为不满足，不去猜。
//   代价 = 无。
//   效果 = ①摸两张；②你使用牌指定目标后，扣置其一张牌到你武将牌上（牌本身照常结算）；
//          ③把武将牌上的一张牌翻面；④回合结束获得正面朝上的、其余置入弃牌堆。
//   持续 = 本回合（storage.threed_tunshou_turn 存回合号，回合号一变自动失效；子技按 phaseAfter 卸）。
//   边界 = 目标离场/出局不处理；目标手牌+装备+判定全空时无牌可扣，该目标的"改为"落空；
//          同一张牌有多个目标时逐个各自扣置一张，互不影响；武将牌上没牌时③不触发。
//
// 「指定目标后扣牌」的时机选择：
//   用 `player: "useCardToTargeted"`（content.js:9366-9389，useCard 第 5 步逐目标派发），
//   它是「这张牌指定了这个目标」之后、牌面对该目标结算之前的窗口，正好对应"指定目标后"。
//   原生在此时机里做异步询问的先例：xianding.js:50593 dclianhuo 在这里 `await player.judge()`，
//   shenhua.js:3818 烈弓在这里改 directHit / customArgs —— 说明该时机可安全 await 选择事件。
//
//   ⚠️ 与旧实现的区别：**不再摘目标**。
//   旧描述是"你使用的牌对其他角色的效果**改为**…"，所以走 `useEvent.excluded.add(target)`
//   让牌面对该目标完全不执行（content.js:9530-9541 改走 useCardToExcluded）；
//   现描述改为"指定目标后，将其一张牌扣置于你的武将牌上"——牌**照常结算**，扣牌是额外追加的收益。
//   因此这里既不碰 excluded，也不需要再往 useCard 里插子事件。
//
//   · 扣置 = `addToExpansion({cards, source, animate:"giveAuto", gaintag})`（原生 xinpojun 破军
//     character/yijiang.js:9352-9360 / xinqingjian 清俭 character/mobile.js:28893-28897 / xiansi 陷嗣）。
//     引擎里"扣置"就是背面朝上（addToExpansion 不给 addKnower，牌面朝下）。
//   · "正面/背面"原生没有牌的朝向属性：x 区的牌靠 gaintag 归属（`getExpansions(tag)` =
//     `getCards("x", card => card.hasGaintag(tag))`，player.js:10054-10056），所以"翻面"就是把牌从
//     `threed_tunshou`（正面朝上）挪到 `threed_tunshou_down`（背面朝上），卡牌 tag 的增删 API 是
//     card.addGaintag / card.removeGaintag（card.js:217 / :239）。用两条 tag 而不是自定义布尔字段：
//     countExpansions / getExpansions / mark 的引擎原生路径全部可用。
threed_tunshou: {
	audio: 2,
	trigger: { player: "phaseUseBegin" },
	filter(event, player) {
		return player.isIn();
	},
	// 「你可以」的唯一询问入口（AGENTS §4.2 / R8）：取消则整条不生效（不摸牌、也没有本回合的效果替换）
	async cost(event, trigger, player) {
		const result = await player
			.chooseBool("屯守：摸两张牌，然后本回合你使用牌指定其他角色为目标后，将其一张牌扣置于你的武将牌上？")
			.set("frequentSkill", "threed_tunshou")
			// AI：摸两张是纯赚，且之后能把目标的牌变成自己武将牌上的资源 ⇒ 恒为正
			.set("ai", () => 1)
			.forResult();
		event.result = { bool: !!result?.bool };
	},
	async content(event, trigger, player) {
		player.logSkill("threed_tunshou");
		await player.draw(2);
		// 生效范围 = 本回合：回合号一变（换人/新一轮）自动失效，无需逐处清理
		player.setStorage("threed_tunshou_turn", game.roundNumber);
		// 本回合临时挂上"使用牌时 / 点数比较"两个静默子技能，phaseAfter 自动卸
		player.addTempSkill("threed_tunshou_use", { global: "phaseAfter" });
		player.addTempSkill("threed_tunshou_flip", { global: "phaseAfter" });
		player.addTempSkill("threed_tunshou_lastnum", { global: "phaseAfter" });
		// 立即显示 mark（此时还没用牌，markcount 为 0 不显示数字；用牌后 lastnum 会刷新角标）
		player.markSkill("threed_tunshou");
	},
	// 「上一张牌」按阶段算：出牌阶段结束就清空（常驻，由主技能 group 挂）
	group: ["threed_tunshou_clear", "threed_tunshou_end"],
	mark: true,
	marktext: "守",
	intro: {
		name: "屯守",
		content(storage, player) {
			const last = player.storage?.threed_tunshou_lastnum;
			const lastTip = typeof last == "number" ? `上一张使用牌的点数：${last}（角标）。` : "本阶段还没有使用过牌。";
			const all = lib.threedTunshouCards(player);
			if (!all.length) return `${lastTip}<br>武将牌上没有牌。`;
			const up = all.filter((card) => lib.threedTunshouIsUp(card));
			return `${lastTip}<br>武将牌上有${get.cnNumber(all.length)}张牌，其中正面朝上${get.cnNumber(up.length)}张。回合结束时你获得正面朝上的，将其余置入弃牌堆。`;
		},
		markcount(storage, player) {
			// 显示「上一张牌的点数」；没有上一张时不显示角标（返回 0 = 假值，引擎隐藏数字，player.js:4721-4731）
			const last = player.storage?.threed_tunshou_lastnum;
			return typeof last == "number" ? last : 0;
		},
		// 浮窗分"正面/背面"两组展示牌面；只有本人或被操控时才看得到牌（原生 potsifeng 同款口径）
		mark(dialog, storage, player) {
			const all = lib.threedTunshouCards(player);
			if (!all.length) {
				dialog.addText("武将牌上没有牌。");
				return;
			}
			const visible = player === game.me || player.isUnderControl();
			const up = all.filter((card) => lib.threedTunshouIsUp(card));
			const down = all.filter((card) => !lib.threedTunshouIsUp(card));
			dialog.addText(`正面朝上（回合结束时获得）：${get.cnNumber(up.length)}张`);
			if (up.length) {
				if (visible) dialog.addAuto(up);
				else dialog.addText("（不可见）");
			}
			dialog.addText(`背面朝上（回合结束时置入弃牌堆）：${get.cnNumber(down.length)}张`);
			if (down.length) {
				if (visible) dialog.addAuto(down);
				else dialog.addText("（不可见）");
			}
		},
	},
	subSkill: {
		// ②「本回合你使用牌指定其他角色为目标后，将其一张牌扣置于你的武将牌上」
		//
		// useCardToTargeted 每张牌对每个目标各派发一次（content.js:9366-9389 逐目标建子事件），
		// 因此多目标牌天然是"每个目标各扣置一张"。
		// ⚠️ 与原实现的关键区别：**不再摘目标、不取消这张牌对该角色的效果**。
		//   原写法是 `useEvent.excluded.add(target)`，让牌面对该目标完全不执行（"效果改为"），
		//   现在描述改成"指定目标后，将其一张牌扣置于你的武将牌上"——牌照常结算，扣牌是额外追加的。
		use: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "useCardToTargeted" },
			filter(event, player) {
				if (event.player !== player) return false;
				if (!lib.threedTunshouActive(player)) return false;
				if (!event.target || event.target === player || !event.target.isIn()) return false;
				const useEvent = event.getParent("useCard");
				if (!useEvent || useEvent.name != "useCard") return false;
				// 已被别处排除的目标：这张牌对它不结算，也不再追加扣牌
				const excluded = useEvent.excluded;
				if (excluded && typeof excluded.has == "function" && excluded.has(event.target)) return false;
				// 目标没有任何牌可扣时不必发动（避免空询问）
				return event.target.countCards("hej") > 0;
			},
			async content(event, trigger, player) {
				const target = trigger.target;
				if (!target?.isIn()) return;
				if (!target.countCards("hej")) return;
				player.logSkill("threed_tunshou", [target]);
				game.log(trigger.card, "指定", target, "为目标，屯守：将", target, "一张牌扣置于", player, "的武将牌上");
				// 扣置 = 背面朝上置于武将牌上（打背面 tag），走原生 addToExpansion
				const result = await player
					.choosePlayerCard(target, "hej", true, "屯守：将" + get.translation(target) + "的一张牌扣置于你的武将牌上")
					// AI：优先拿对方的装备/判定牌（干扰最大），队友的牌尽量不拿
					.set("ai", (button) => {
						const card = button.link;
						const me = get.player();
						const att = get.attitude(me, target);
						const pos = get.position(card, true);
						if (pos == "j") return -get.effect(target, card, target, me);
						const val = get.buttonValue(button);
						if (att > 0) return -val - (pos == "e" ? 2 : 0);
						return val + (pos == "e" ? 2 : 0);
					})
					.forResult();
				if (!result?.bool || !result.cards?.length) return;
				player.line(target, "green");
				const add = player.addToExpansion(result.cards, "giveAuto", target);
				add.gaintag.add(THREED_TUNSHOU_DOWN);
				await add;
				game.log(player, "将", target, get.cnNumber(result.cards.length) + "张牌扣置于武将牌上", "#y" + "屯守");
			},
		},
		// 「上一张牌的点数」：每次使用牌后都要记，与是否满足翻面条件无关 ⇒ 单独一个静默子技能。
		// ⚠️ 必须用 lastDo（最后执行），不能 firstDo：两者都挂在同一个 useCardAfter 事件上，
		//    firstDo 会**先**把本张牌点数写进 lastnum，随后 flip 读到的就是本张牌自己 ⇒ num<=last 恒成立，永不翻面。
		//    lastDo 保证 flip（普通）跑完、判定用的是「上一张」点数后，才把本张点数更新为新的 lastnum。
		lastnum: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			lastDo: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return lib.threedTunshouInPhaseUse(player);
			},
			async content(event, trigger, player) {
				const num = get.number(trigger.card);
				if (typeof num == "number") {
					player.storage.threed_tunshou_lastnum = num;
					// 角标要实时反映「上一张点数」：改完 storage 后刷新 mark 才会重绘数字
					player.markSkill("threed_tunshou");
				}
			},
		},
		// ③「若你使用的牌点数大于你此阶段使用的上一张牌，你将武将牌上的一张牌翻面」
		flip: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				if (!lib.threedTunshouActive(player)) return false;
				if (!lib.threedTunshouInPhaseUse(player)) return false;
				const num = get.number(event.card);
				if (typeof num != "number") return false;
				const last = player.storage?.threed_tunshou_lastnum;
				// 本阶段还没有上一张牌：不存在"大于"
				if (typeof last != "number") return false;
				if (num <= last) return false;
				// 武将牌上要有牌可翻
				return lib.threedTunshouCards(player).length > 0;
			},
			async content(event, trigger, player) {
				const cards = lib.threedTunshouCards(player);
				if (!cards.length) return;
				// 描述没指定翻哪张 ⇒ 由你选（取消则翻第一张，避免"点取消就白嫖"）
				const result = await player
					.chooseCardButton("屯守：将武将牌上的一张牌翻面", cards, true)
					.set("ai", (button) => {
						const me = get.player();
						return lib.threedTunshouIsUp(button.link)
							? 50 - get.value(button.link, me)
							: 100 + get.value(button.link, me);
					})
					.forResult();
				const card = result?.bool && result.links?.length ? result.links[0] : cards[0];
				if (!card) return;
				player.logSkill("threed_tunshou");
				lib.threedTunshouFlip(player, card);
				game.log(player, "将", get.translation(card), "翻至", lib.threedTunshouIsUp(card) ? "正面朝上" : "背面朝上");
				player.markSkill("threed_tunshou");
			},
		},
		// 「上一张牌」按阶段算：出牌阶段结束清空，下个出牌阶段重新开始比较
		clear: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "phaseUseAfter" },
			async content(event, trigger, player) {
				delete player.storage.threed_tunshou_lastnum;
				// 上一张点数清空 ⇒ 角标也应消失（markcount 返回 0 时引擎隐藏数字）
				player.markSkill("threed_tunshou");
			},
		},
		// ④「回合结束时，你获得武将牌上正面向上的所有牌，将其余牌置入弃牌堆」
		// 时机 phaseAfter（R15）；trigger 角色用 player —— phase 事件的 player 就是回合角色。
		end: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "phaseAfter" },
			filter(event, player) {
				return lib.threedTunshouCards(player).length > 0;
			},
			async content(event, trigger, player) {
				const all = lib.threedTunshouCards(player);
				if (!all.length) return;
				// 只统计此刻仍在 x 区的牌（中途可能被别的效果移走）
				const inArea = all.filter((card) => player.getCards("x").includes(card));
				const up = inArea.filter((card) => lib.threedTunshouIsUp(card));
				const down = inArea.filter((card) => !lib.threedTunshouIsUp(card));
				player.logSkill("threed_tunshou");
				if (up.length) {
					// 必须先摘 tag 再 gain：否则牌进手牌后仍挂着武将牌的归属 tag
					for (const card of up) lib.threedTunshouClearTag(card);
					await player.gain(up, "gain2");
					game.log(player, "获得了武将牌上正面向上的", get.cnNumber(up.length) + "张牌");
				}
				if (down.length) {
					for (const card of down) lib.threedTunshouClearTag(card);
					await game.cardsDiscard(down);
					game.log(player, "将其余", get.cnNumber(down.length) + "张牌置入弃牌堆");
				}
				player.markSkill("threed_tunshou");
				if (!lib.threedTunshouCards(player).length) {
					player.storage.threed_tunshou = 0;
					player.unmarkSkill("threed_tunshou");
				}
			},
		},
	},
},
// === 奋计（3D10J001 赵昂）===
// 描述：摸牌/弃牌阶段开始时，你可以视为使用一张未以此法使用过的普通锦囊牌，
//       然后将此阶段摸牌/弃牌数改为该牌造成伤害值/目标数。
// 七问：谁=自己；何时=自己的摸牌阶段开始时 / 弃牌阶段开始时；条件=存在「未以此法使用过」且该阶段用得上的普通锦囊；
//       代价=无；效果=视为使用 + 改写本阶段数值；持续=每阶段各至多一次；边界=无合法牌名不询问、取消不记账。
// 实现要点（AGENTS R2：一个技能对象只能一套 filter/content ⇒ 两个阶段拆 subSkill + group）：
//   ① draw：loop 在 phaseDraw 的 Before→Begin 派发 phaseDrawBegin（gameEvent.js:218/228），早于显式
//      phaseDrawBegin1/2（content.js:4397-4400），此时改 trigger.num 仍被引擎读走（content.js:4406-4414）。
//   ② discard：命名事件 phaseDiscard 由 content.js:4509 在 `event.num = needsToDiscard()`（:4498）之后
//      显式派发，引擎读 num 在 :4512 —— 这是「弃牌数被改写」的唯一落点，所以 trigger 写 `phaseDiscard`
//      而不是 `phaseDiscardBegin`（后者由 loop 的 Before/Begin 在 :4498 之前派发，那时 num 还没算出来）。
//   ③ 两个 num 的落点不同：摸牌直接改 `trigger.num`；弃牌改 `trigger.getParent("phaseDiscard").num`
//      （trigger 是命名事件，父事件才是阶段本体）。改写后按 needsToDiscard 的公式补算一遍，
//      保证「改为 0」不会退化成「弃全部手牌」（引擎的 num<=0 早退在 :4499，改写时已经错过）。
//   ④ 记录：storage.threed_fenji_used 存牌名，本次真的用出去才记账（取消不记账），onremove 清理。
threed_fenji: {
	audio: 2,
	mark: true,
	marktext: "计",
	onremove: true,
	init(player) {
		if (!Array.isArray(player.storage.threed_fenji_used)) player.storage.threed_fenji_used = [];
	},
	group: ["threed_fenji_draw", "threed_fenji_discard"],
	intro: {
		name: "奋计",
		content(storage, player) {
			const used = lib.threedFenjiUsed(player);
			if (!used.length) return "尚未以此法使用过普通锦囊牌。";
			return `已以此法使用过：${used.map((name) => `【${get.translation(name)}】`).join("、")}`;
		},
	},
	ai: {
		threaten: 1.2,
	},
	subSkill: {
		// 摸牌阶段开始时：视为使用一张未用过的普通锦囊，然后把摸牌数改为该牌的伤害值
		draw: {
			audio: "threed_fenji",
			sourceSkill: "threed_fenji",
			trigger: { player: "phaseDrawBegin" },
			filter(event, player) {
				return lib.threedFenjiList(player, event, "draw").length > 0;
			},
			async cost(event, trigger, player) {
				const list = lib.threedFenjiList(player, trigger, "draw");
				if (!list.length) {
					event.result = { bool: false };
					return;
				}
				const result = await player
					.chooseBool("奋计：是否视为使用一张未以此法使用过的普通锦囊牌？", `若如此做，摸牌数改为该牌造成的伤害值；可用：${lib.threedFenjiListText(list)}`)
					.set("ai", () => lib.threedFenjiAiWant(player, list, "draw", trigger.num))
					.forResult();
				if (!result?.bool) {
					event.result = { bool: false };
					return;
				}
				event.result = { bool: true, cost_data: { list, baseNum: trigger.num } };
			},
			async content(event, trigger, player) {
				const list = event.cost_data?.list || [];
				const name = await lib.threedFenjiPick(player, list, "draw", event.cost_data?.baseNum);
				if (!name) return;
				const useRes = await lib.threedFenjiUse(player, name);
				if (!useRes?.ok) return;
				// 真的用出去了才记账（「未以此法使用过」的账本）
				lib.threedFenjiRecord(player, name);
				player.popup(get.translation(name));
				const num = useRes.damage;
				trigger.num = num;
				game.log(player, `奋计：本阶段摸牌数改为${get.cnNumber(num)}`);
				if (num <= 0) {
					// 0 张 ⇒ 跳过摸牌；不显式跳过的话 phaseDraw 在 num=0 时什么都不做，等于把摸牌阶段空跑一遍
					trigger.changeToZero();
				}
			},
		},
		// 弃牌阶段开始时：视为使用一张未用过的普通锦囊，然后把弃牌数改为该牌的目标数
		discard: {
			audio: "threed_fenji",
			sourceSkill: "threed_fenji",
			trigger: { player: "phaseDiscardBegin" },
			filter(event, player) {
				return lib.threedFenjiList(player, event, "discard").length > 0;
			},
			async cost(event, trigger, player) {
				const list = lib.threedFenjiList(player, trigger, "discard");
				if (!list.length) {
					event.result = { bool: false };
					return;
				}
				const result = await player
					.chooseBool("奋计：是否视为使用一张以此法未使用过的普通锦囊牌？", `若如此做，弃牌数改为该牌的目标数；可用：${lib.threedFenjiListText(list)}`)
					.set("ai", () => lib.threedFenjiAiWant(player, list, "discard"))
					.forResult();
				if (!result?.bool) {
					event.result = { bool: false };
					return;
				}
				event.result = { bool: true, cost_data: { list } };
			},
			async content(event, trigger, player) {
				const list = event.cost_data?.list || [];
				const name = await lib.threedFenjiPick(player, list, "discard");
				if (!name) return;
				const useRes = await lib.threedFenjiUse(player, name);
				if (!useRes?.ok) return;
				lib.threedFenjiRecord(player, name);
				player.popup(get.translation(name));
				const num = useRes.targetCount;
				trigger.cancel();
				game.log(player, `奋计：本阶段弃牌数改为${get.cnNumber(num)}`);
				if (num > 0 && player.countDiscardableCards(player, "h") > 0) {
					const discardNum = Math.min(num, player.countDiscardableCards(player, "h"));
					await player.chooseToDiscard("h", discardNum, true, `奋计：弃置${get.cnNumber(discardNum)}张牌`);
				}
			},
		},
	},
},

// === 治书（3D10J004 陈寿）===
// 描述：当你于出牌阶段使用有花色的牌指定目标后，你可以摸一张牌并声明一名目标角色的势力
//       （需与此阶段声明的花色与势力均不同），此阶段内该花色的牌仅能指定该势力角色、
//       该势力角色仅能成为该花色的牌的目标。
// 七问：
//   谁   = 发动者是陈寿；限制的作用对象是「本阶段内使用牌的角色」与「该势力角色」。
//   何时 = 「出牌阶段使用有花色的牌指定目标后」⇒ useCardToTargeted 的 player 角色（引擎 _triggerTo 把
//          player 设为使用者、逐目标派发，content.js:9352-9387 / 9441），再用 isPhaseUsing 锁出牌阶段（player.js:3301）。
//   条件 = 牌有花色（get.suit(card) 有值）；存在至少一名「合法可声明」的势力（lib.threedZhishuPickable）。
//   代价 = 无（描述未写代价）。
//   效果 = 摸一张牌 + 锁定一条「花色 ↔ 势力」。
//   持续 = 本次出牌阶段：记录挂在 storage.threed_zhishu 上并以 phaseUse 事件对象为键，跨阶段天然失效；
//          phaseUseBegin / phaseBegin / phaseJieshuBegin 兜底清空（见文件末尾 lib.threedZhishu*）。
//   边界 = 五势力（魏/蜀/吴/群/神）任何一个都必须「与此阶段已声明的势力不同」，花色同理；
//          可声明对象 = 此牌目标里势力在合法集合内、且场上仍有存活角色属于该势力者；
//          一个都声明不了 ⇒ 无事可做 ⇒ filter 直接不通过（不弹询问）。
//
// 双向限制（「仅能指定／仅能成为」）：
//   · 方向 A「该花色的牌仅能指定该势力角色」= 使用者视角 ⇒ mod.playerEnabled（checkMod 末参是使用者）。
//   · 方向 B「该势力角色仅能成为该花色的牌的目标」= 目标视角 ⇒ mod.targetEnabled（末参是被指定目标）。
//     两个键都读「当前出牌阶段」的记录，而不是跨阶段残留值。
//   原生同款取证：olmaotu_effect 用 targetEnabled 做目标侧封锁（collab.js:7764-7776）；
//   nsxiuxin 用 targetEnabled 做花色封锁（diy.js:7004-7013）；
//   xinzhizheng 用 playerEnabled 做使用者侧封锁（mobile.js:17674-17683）。
//   两个键都只返回 false / undefined，绝不 return true，否则会短路牌自身的 filterTarget
//   （技能工作流/docs/mod键总表.md §0.1）。
//   mod 内部只用 storage / player.group / get.suit，不回调任何会再触发 checkMod 的 getter（防递归）。
//
// 「摸一张牌」排在声明之后：若摸到的正是关键牌，它不会被自己刚立下的规则挡住（更自然的读法）。
threed_zhishu: {
	audio: 2,
	trigger: { player: "useCardToTargeted" },
	mark: true,
	marktext: "書",
	group: ["threed_zhishu_clear", "threed_zhishu_mod"],
	intro: {
		name: "治书",
		content(storage, player) {
			return lib.threedZhishuIntro(player);
		},
		markcount(storage, player) {
			return lib.threedZhishuRecordOf(player).length;
		},
	},
	filter(event, player) {
		if (!player.isPhaseUsing()) return false;
		if (!get.suit(event.card)) return false;
		if (!event.targets?.length) return false;
		return lib.threedZhishuPickable(player, event.card, event.targets).length > 0;
	},
	async cost(event, trigger, player) {
		const list = lib.threedZhishuPickable(player, trigger.card, trigger.targets);
		const suit = get.suit(trigger.card);
		const names = { wei: "魏", shu: "蜀", wu: "吴", qun: "群", shen: "神" };
		const labels = list.map((one) => names[one]);
		const other = lib.suit.filter((one) => !lib.threedZhishuDeclaredSuits(player).includes(one));
		let prompt2 = `摸一张牌并声明一名目标角色的势力（需与此阶段声明的花色与势力均不同）。本次花色：${get.translation(suit)}；可选势力：${labels.join("、")}。`;
		if (other.length) prompt2 += `本阶段尚未声明的花色：${other.map((one) => get.translation(one)).join("、")}。`;
		const aiChoice = lib.threedZhishuAiPick(player, list, suit);
		const aiIndex = list.indexOf(aiChoice);
		let group;
		if (labels.length === 1) {
			const go = await player
				.chooseBool(`治书：是否声明${labels[0]}势力？`)
				.set("prompt2", prompt2)
				.set("ai", () => aiIndex === 0)
				.forResult();
			if (!go?.bool) {
				event.result = { bool: false };
				return;
			}
			group = list[0];
		} else {
			const result = await player
				.chooseControl(labels.concat(["cancel2"]))
				.set("prompt", get.prompt("threed_zhishu"))
				.set("prompt2", prompt2)
				.set("ai", () => (aiIndex >= 0 ? aiIndex : "cancel2"))
				.forResult();
			group = list[result?.index];
			if (!group || result.control === "cancel2") {
				event.result = { bool: false };
				return;
			}
		}
		event.result = { bool: true, cost_data: { group, suit } };
	},
	async content(event, trigger, player) {
		const { group, suit } = event.cost_data;
		const names = { wei: "魏", shu: "蜀", wu: "吴", qun: "群", shen: "神" };
		player.logSkill("threed_zhishu");
		lib.threedZhishuAdd(player, suit, group);
		game.log(player, "本阶段：", "#g" + get.translation(suit), "花色的牌仅能指定", "#g" + names[group], "势力角色");
		await player.draw(1);
	},
	subSkill: {
		mod: {
			charlotte: true,
			global: "threed_zhishu_mod",
			mod: {
				playerEnabled(card, player, target) {
					const suit = get.suit(card, player);
					if (!suit) return;
					for (const owner of game.filterPlayer((p) => p.hasSkill("threed_zhishu"))) {
						const rec = lib.threedZhishuRecordOf(owner);
						for (const one of rec) {
							if (one.suit === suit && target.group !== one.group) return false;
						}
					}
				},
				targetEnabled(card, player, target) {
					const suit = get.suit(card, player);
					for (const owner of game.filterPlayer((p) => p.hasSkill("threed_zhishu"))) {
						const rec = lib.threedZhishuRecordOf(owner);
						for (const one of rec) {
							if (target.group === one.group && suit !== one.suit) return false;
						}
					}
				},
			},
		},
		clear: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: ["phaseUseBegin", "phaseBegin"] },
			filter(event, player) {
				return lib.threedZhishuRec(player).length > 0;
			},
			async content(event, trigger, player) {
				lib.threedZhishuClear(player);
			},
		},
	},
	ai: {
		threaten: 1.2,
	},
},

// === 寻录（3D10J004 陈寿）===
// 描述：回合结束时，你可以展示一张武将牌，若你本回合发动“治书”声明过该势力且弃牌堆里有对应花色的牌，
//       你获得其中一张牌，否则你执行一个额外的出牌阶段。
// 七问：
//   谁   = 陈寿自己。
//   何时 = 「回合结束时」⇒ player:"phaseAfter"（phase 事件在所有阶段跑完后派发一次，content.js:4313-4315；
//          与同包 稳兵/专摄 同口径，不是结束阶段 phaseJieshu）。
//   条件 = 「可以」⇒ cost 里给取消路径；「展示哪张武将牌」与「是否发动」合并成一次 chooseTarget。
//   代价 = 无。
//   效果 = 二选一：① 展示的势力本回合被治书声明过、且弃牌堆里有该花色的牌 ⇒ 获得其中一张；
//          ② 否则 ⇒ 执行一个额外的出牌阶段。
//   持续 = 一次性。
//   边界 = 只能选「本回合声明过」的势力对应角色；取消 = 直接执行额外的出牌阶段；
//          没有可展示对象 ⇒ 只能走「否则」⇒ 直接进额外出牌阶段；
//          翻面角色视为摊开其武将牌；暗将（国战）⇒ 展示即明置。
//
// 「展示一张武将牌」的载体：无参数 showCharacter() 在非国战是空操作（isUnseen 全假，
// player.js:2581-2589），所以明置走原生 jdtaishi 的 target.showCharacter(2)（offline.js:18905）；
// 非暗置角色用 game.addVideo("showCharacter") 在录像里留下「展示了一张武将牌」的记录，UI 以日志呈现。
threed_xunlu: {
	audio: 2,
	trigger: { player: "phaseEnd" },
	filter(event, player) {
		return player.isIn();
	},
	async cost(event, trigger, player) {
		const prompt2 =
			"展示一张武将牌：若你本回合发动「治书」声明过该势力且弃牌堆里有对应花色的牌，你获得其中一张牌；否则你执行一个额外的出牌阶段。";
		const next = player.chooseTarget(get.prompt("threed_xunlu"), prompt2, (card, player2, target) => target.isIn());
		next.set("ai", (target) => {
			const me = get.event().player;
			const gainScore = lib.threedXunluScore(me, target, trigger);
			if (gainScore > 0) return 1 + gainScore;
			const basePhase = lib.threedXunluPhaseValue(me);
			if (target.isUnseen(2) && get.attitude(me, target) > 0) return Math.max(0.05, basePhase - 1);
			return basePhase;
		});
		const result = await next.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { target: result.targets[0] } };
	},
	async content(event, trigger, player) {
		const target = event.cost_data.target || player;
		player.logSkill("threed_xunlu", target === player ? undefined : target);
		// ---- 展示一张武将牌 ----
		lib.threedXunluReveal(target, player);
		// ---- 判定：该势力本回合被声明过？弃牌堆里有对应花色的牌？----
		const rec = lib.threedZhishuRec(player).filter((one) => (one.phase === trigger || one.key === trigger) && one.group === target.group);
		const cards = rec.length ? lib.threedZhishuDiscardPile(rec.map((one) => one.suit).unique()) : [];
		if (cards.length) {
			let gain;
			if (cards.length === 1) {
				gain = cards[0];
			} else {
				const result = await player
					.chooseButton(
						[`寻录：获得弃牌堆里的一张牌（${cards.map((one) => get.translation(get.suit(one))).unique().join("／")}花色）`, cards],
						true
					)
					.set("ai", (button) => get.value(button.link, get.player()))
					.forResult();
				if (result?.bool && result?.links?.length) gain = result.links[0];
			}
			if (gain) await player.gain(gain, "gain2");
			return;
		}
		game.log(
			player,
			"展示了",
			get.translation(target),
			"的武将牌（",
			"#g" + get.translation(target.group),
			"势力）：本回合未声明过该势力，或弃牌堆里没有对应花色的牌"
		);
		// ---- 否则：执行一个额外的出牌阶段 ----
		lib.threedXunluExtraPhase(player, trigger);
	},
	ai: {
		threaten: 1.1,
	},
},

threed_shixing: {
	audio: false,
	forced: true,
	popup: false,
	init(player, skill) {
		// 开局/中途获得技能时先按当前条件挂一次（照 baobian 的 init，character/sp.js:44168-44186）
		// init 是同步回调，refresh 是 async（内部要 await changeSkills），这里不阻塞：
		// refresh 自己会等到事件结算完，期间条件变了也不会错账（每次都按账目整对比）。
		lib.threedShixingRefresh(player, skill);
	},
	onremove(player, skill) {
		// 失去"失兴"时按账回收它授出的所有技能（olanle 同款，character/collab.js:5648-5651）
		// 用 lib 上的键，不能引用模块级 const（StepCompiler 重编译后不可见）
		player.removeAdditionalSkill(lib.THREED_SHIXING_KEY);
	},
	trigger: {
		global: ["useCardBegin", "useCardAfter", "phaseBeforeStart", "dieAfter"],
	},
	filter(event, player) {
		if (!player.hasSkill("threed_shixing", null, null, false)) return false;
		if (event.name == "useCard" || event.name == "useCardAfter") {
			// 只有锦囊牌被使用才可能改变"本回合有没有锦囊被使用"
			const cards = event.cards && event.cards.length ? event.cards : event.card ? [event.card] : [];
			return cards.some((card) => get.type2(card) == "trick");
		}
		if (event.name == "dieAfter") {
			// 只有女性角色死亡才可能改变"是否有存活的女性角色"
			return event.player?.sex == "female";
		}
		// phaseBeforeStart：回合切换后重算"本回合有无锦囊被使用"
		return true;
	},
	async content(event, trigger, player) {
		// ⚠️ 必须用 phaseBeforeStart 而不是 phaseBefore：
		//    phaseBefore 在 content.js:4079 派发，而新一层 globalHistory 要到 :4118-4124 才 push，
		//    所以 phaseBefore 时读到的是**上一个回合**的历史（上回合有人用过锦囊就会误判成"本回合已用"，
		//    于是不给酒诗，表现为"自己回合开始技能没了"）。
		//    phaseBeforeStart（content.js:4150）在 push 之后，才是"本回合"口径。
		await lib.threedShixingRefresh(player, "threed_shixing");
	},
	// 呈现：技能栏里写明当前视为拥有哪些（intro.content 读的是实现同一个函数，同源）
	intro: {
		content(storage, player) {
			const list = lib.threedShixingGet(player);
			if (!list.length) return "当前未视为拥有技能";
			return `当前视为拥有${list.map((name) => "〖" + get.translation(name) + "〗").join("、")}`;
		},
	},
	ai: {
		// 锁定技不参与主动选发；授出的三个原生技能自带 AI
		threaten: 1,
	},
},

// === 党锢（3D10J007 刘宏）===
// 描述：回合结束时，你可以横置至多X名角色（X为群势力角色数）；其他角色的弃牌阶段，若其处于“连环状态”，
//   其装备区里的牌视为手牌。
// 七问：
//   谁   = 前半段刘宏自己发动、目标任意角色；后半段受益人「其他角色」——站在刘宏这侧给目标临时授技；
//   何时 = 前半段 phaseJieshuBegin（结束阶段开始＝「回合结束时」的标准入口）；
//          后半段 phaseDiscardBegin（其他角色的弃牌阶段开始时）；
//   条件 = 前半段 X = 群势力角色数，且至少有 1 名未横置角色可选；后半段该角色处于连环状态（isLinked）；
//   代价 = 无（「可以」→ cost 里留取消路径）；
//   效果 = 前半段 player.link(true)（原生 API，player.js:9608-9623）；
//          后半段「装备区里的牌视为手牌」＝ 该角色于弃牌阶段可以把手牌数不够的部分用装备区补；
//   持续 = 横置是永久状态；后半段到该阶段结束（addTempSkill，expire = phaseDiscardAfter）；
//   边界 = X 可为 0 → 不触发；可选目标必须 !isLinked()；只"其他角色"享受后半段（自己不吃）；
//          目标可能在阶段内死亡（addTempSkill 随死亡自然清掉）。
// 后半段实现（关键取证）：
//   全库没有「装备区牌视为手牌」的字面实现（grep「视为手牌」character/** 0 命中），但有两处同构：
//   ① ryoichi_tuipi（character/key.js:7238-7265）「装备区的牌于弃牌阶段内计入手牌上限」——把自己重写弃牌阶段
//      content，用 chooseToDiscard(num, true, "he") 允许弃装备区；
//   ② mod.ignoredHandcard（lib.filter.ignoredHandcard，noname/library/index.js:10379）与 needsToDiscard
//      （player.js:13243-13263）：默认所有手牌都按 !canIgnoreHandcard 计入手牌上限。
//   所以"装备区牌视为手牌"必须同时做两步，缺一不可：
//      a) ignoredHandcard 让目标装备区的牌不计入手牌上限（否则手牌+装备都会被数进去，等于罚他多弃）；
//      b) 弃牌阶段的 chooseToDiscard 位置从 h 扩到 he，并在 filterCard 里放行自己的装备牌
//         （引擎 chooseToDiscard 的 position 默认 "h"，见 player.js:5932 getCards(this.position)
//          与 player.js:5310 rangecards；不扩位置的话"视为手牌"没有任何出口）。
//   b) 的载体是 threed_danggu_effect，由 subSkill.link 在目标弃牌阶段开始时 addTempSkill 临时授出
//   （expire 写法照 shiji.js:3858 / 3943 的 { player: ["phaseDiscardAfter","phaseAfter"] }），
//   阶段一结束自动摘掉 ⇒ 不会污染出牌阶段/其他阶段。
threed_danggu: {
	audio: 2,
	trigger: { player: "phaseJieshuBegin" },
	filter(event, player) {
		if (lib.threedDangguX(player) < 1) return false;
		return game.hasPlayer((current) => !current.isLinked());
	},
	async cost(event, trigger, player) {
		const x = lib.threedDangguX(player);
		const max = Math.min(x, game.countPlayer((current) => !current.isLinked()));
		const result = await player
			.chooseTarget(`党锢：横置至多${get.cnNumber(x)}名角色`, [1, max], (card, player2, target) => !target.isLinked())
			// 横置＝将来属性伤害/连环传导的受害者，优先给敌人（-get.attitude）
			.set("ai", (target) => -get.attitude(player, target))
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: result.targets };
	},
	async content(event, trigger, player) {
		const targets = (event.cost_data || []).filter((target) => target?.isIn() && !target.isLinked());
		if (!targets.length) return;
		player.logSkill("threed_danggu", targets);
		for (const target of targets) await target.link(true);
	},
	group: ["threed_danggu_link"],
	ai: {
		order: 1,
		result: { player: 1 },
	},
	subSkill: {
		// 「其他角色的弃牌阶段，若其处于连环状态，其装备区里的牌视为手牌」的授技端
		link: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			firstDo: true,
			trigger: { global: "phaseDiscardBegin" },
			filter(event, player) {
				const target = event.player;
				return target != player && target?.isIn() && target.isLinked();
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				// 幂等：同一阶段内已授过就不再授（重复挂载会冲掉 exit 过期点）
				if (target.hasSkill("threed_danggu_effect", null, null, false)) return;
				target.addTempSkill("threed_danggu_effect", { player: ["phaseDiscardAfter", "phaseAfter"] });
				player.logSkill("threed_danggu", target);
			},
		},
		// 授给「处于连环状态的其他角色」的临时技：装备区里的牌视为手牌
		effect: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			mark: true,
			onremove: true,
			intro: {
				content: "弃牌阶段内，你的装备区里的牌视为手牌",
			},
			trigger: { player: "phaseDiscardBegin" },
			filter(event, player) {
				return player.isLinked() && player.countCards("e") > 0;
			},
			async content(event, trigger, player) {
				const num = player.needsToDiscard() + player.countCards("e");
				trigger.cancel();
				if (num > 0 && player.countDiscardableCards(player, "he") > 0) {
					await player.chooseToDiscard("he", Math.min(num, player.countDiscardableCards(player, "he")), true);
				}
			},
		},
	},
},
	// === 遁附（3D16J004 廖立）——主代理实现 ===
	// 描述：当你受到伤害后，你可以弃置一个区域内的所有牌，然后摸牌至体力上限，若未以此法摸牌则回复1点体力。
	// 体力上限为双倍单位（16J 国战口径，真实体力=上限/2，运行时 maxHp 可能出现奇数=半格阴阳鱼）：
	// 「摸牌至体力上限」按达到语义取上整（惯例补全，见 _append）。
	threed_dunfu: {
		audio: 2,
		trigger: { player: "damageAfter" },
		filter(event, player) {
			return player.countCards("hej") > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt("threed_dunfu"), "弃置一个区域内的所有牌，然后摸牌至体力上限；若未以此法摸牌则回复1点体力")
				.set("ai", () => {
					const me = get.player();
					return me.countCards("h") < Math.ceil(me.maxHp) || me.isDamaged() || me.countCards("j") > 0;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const zones = [];
			if (player.countCards("h")) zones.push("手牌区");
			if (player.countCards("e")) zones.push("装备区");
			if (player.countCards("j")) zones.push("判定区");
			if (!zones.length) return;
			const res = await player
				.chooseControl(zones)
				.set("prompt", "遁附：选择弃置哪个区域内的所有牌")
				.set("ai", () => {
					const me = get.player();
					let best = zones[0],
						bestv = Infinity;
					for (const z of zones) {
						let v;
						if (z == "判定区") {
							v = me.getCards("j").reduce((s, c) => s + get.effect(me, c, me, me), 0);
						} else if (z == "装备区") {
							v = me.getCards("e").reduce((s, c) => s + get.equipValue(c, me), 0);
						} else {
							v = me.getCards("h").reduce((s, c) => s + get.value(c, me), 0) - me.countCards("h") * 4.5;
						}
						if (v < bestv) {
							bestv = v;
							best = z;
						}
					}
					return best;
				})
				.forResult();
			const zoneKey = res.control == "手牌区" ? "h" : res.control == "装备区" ? "e" : "j";
			const cs = player.getCards(zoneKey);
			if (cs.length) await player.discard(cs);
			const before = player.countCards("h");
			const drawn = Math.max(0, Math.ceil(player.maxHp) - before);
			if (drawn > 0) {
				const drawRes = await player.draw(drawn);
				if (!drawRes?.cards?.length && player.isIn()) {
					await player.recover(1);
				}
			} else {
				await player.recover(1); // 「若未以此法摸牌则回复1点体力」
			}
		},
	},
	// === 谤讥（3D16J004 廖立）===
	// 描述：出牌阶段，你可以弃置一名其他角色X张牌，然后该角色选择一项：1.摸一张牌；2.对你造成X点伤害。
	//       你可以移除此武将牌以防止此技能造成的伤害（X为你此阶段发动“谤讥”的次数）。
	// X 计数：storage 按 game.phaseNumber 口径（坑-清单 row 23 惯例）；「移除武将牌」16J 赛制=离开游戏（player.out，惯例补全）。
	// AI 防死循环：每次发动 used 递增，filterTarget 要求目标手牌 ≥X，牌数枯竭自然终止（坑-清单 row 112）。
	threed_bangji: {
		audio: 2,
		enable: "phaseUse",
		filterTarget(card, player, target) {
			const st = player.storage.threed_bangji;
			const used = st && st.turn == game.phaseNumber ? st.used : 0;
			return target != player && target.countCards("he") >= used + 1;
		},
		async content(event, trigger, player) {
			const target = event.target;
			const st = player.storage.threed_bangji;
			const used = st && st.turn == game.phaseNumber ? st.used : 0;
			const X = used + 1;
			player.storage.threed_bangji = { turn: game.phaseNumber, used: X };
			await player.discardPlayerCard(target, "he", X, true, `谤讥：弃置${get.translation(target)}的${X}张牌`);
			if (!target.isIn() || !player.isIn()) return;
			const choice = await target
				.chooseControl([`摸一张牌`, `对${get.translation(player)}造成${X}点伤害`])
				.set("prompt", "谤讥：请选择一项")
				.set("ai", () => (get.attitude(target, player) > 0 ? `摸一张牌` : `对${get.translation(player)}造成${X}点伤害`))
				.forResult();
			if (choice && choice.control == "摸一张牌") {
				await target.draw(1);
			} else {
				const removeRes = await player
					.chooseBool("谤讥：是否移除此武将牌以防止此伤害？", "移除后你离开游戏（16J体力上限制赛制）")
					.set("ai", () => get.player().hp <= X)
					.forResult();
				if (removeRes && removeRes.bool) {
					player.out();
				} else {
					await player.damage(target, X);
				}
			}
		},
		ai: {
			order: 6,
			result: {
				target(player2, target2) {
					const att = get.attitude(player2, target2);
					const st = player2.storage.threed_bangji;
					const X = (st && st.turn == game.phaseNumber ? st.used : 0) + 1;
					if (att > 0) return -X;
					if (X >= player2.hp + player2.hujia && !player2.hasSkillTag("nodie")) return -100;
					const hasDunfu = player2.hasSkill("threed_dunfu");
					if (X === 1 && hasDunfu && player2.hp >= 2 && player2.countCards("h") < Math.ceil(player2.maxHp) - 1) {
						return 4;
					}
					if (X === 1 && player2.hp >= 4 && get.damageEffect(player2, target2, player2) >= -2.5) return 2;
					if (hasDunfu && player2.hp >= X + 2 && player2.countCards("h") <= 1) return 2;
					return -20;
				},
			},
		},
	},
	// === 谏强（3D16J005 刘基）——主代理实现 ===
	// 描述：与你势力相同的角色成为其他角色使用牌的唯一目标时，你可以弃置两张与此牌颜色不同的牌并取消之。若此牌点数在你弃置的牌之间，你获得之。
	// 时点：target:"useCardToBefore"（原生 nsyuanchou 同款）；唯一目标下取消该目标即令此牌对其无效。
	// 获得的是实体底牌 trigger.cards，避免对虚拟牌调用 gain。
	// 「点数在弃牌之间」按含端点包夹（惯例补全）。
	threed_jianqiang: {
		audio: 2,
		trigger: { global: "useCardToBefore" },
		filter(event, player) {
			if (get.mode() !== "guozhan") return false;
			if (!event.targets || event.targets.length !== 1) return false;
			const ally = event.target;
			if (!ally?.isIn() || event.player == ally || !ally.isFriendOf(player)) return false;
			return player.countCards("he", (c) => get.color(c) != get.color(event.card)) >= 2;
		},
		async cost(event, trigger, player) {
			const card = trigger.card;
			const ally = trigger.target;
			const threat = -get.effect(ally, card, trigger.player, player);
			if (threat <= 0) {
				event.result = { bool: false };
				return;
			}
			const cands = player.getCards("he", (c) => get.color(c) != get.color(card) && lib.filter.cardDiscardable(c, player));
			if (cands.length < 2) {
				event.result = { bool: false };
				return;
			}
			const n = get.number(card);
			const canGain = Array.isArray(trigger.cards) && trigger.cards.some((c) => get.itemtype(c) === "card");
			const gainVal = canGain ? Math.max(3, get.value(card, player)) : 0;
			let bestPair = null;
			let bestNet = -Infinity;
			for (let i = 0; i < cands.length; i++) {
				for (let j = i + 1; j < cands.length; j++) {
					const a = cands[i],
						b = cands[j];
					const costVal = get.value(a, player) + get.value(b, player);
					const na = get.number(a),
						nb = get.number(b);
					const bracketed = n >= Math.min(na, nb) && n <= Math.max(na, nb);
					const net = threat * 2 + (bracketed ? gainVal : 0) - costVal;
					if (net > bestNet) {
						bestNet = net;
						bestPair = [a, b];
					}
				}
			}
			const minThreshold = ally.hp <= 1 ? -4 : 0;
			event.result = await player
				.chooseCard("he", 2, `谏强：弃置两张与${get.translation(card)}颜色不同的牌并取消之`, (c) => get.color(c) != get.color(card))
				.set("bestPair", bestNet >= minThreshold ? bestPair : null)
				.set("ai", (c) => {
					const bp = get.event().bestPair;
					if (!bp) return -1;
					return bp.includes(c) ? 10 : -1;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			await player.discard(event.cards);
			const ns = event.cards.map((c) => get.number(c));
			const n = get.number(trigger.card);
			trigger.cancel(); // 唯一目标下取消目标时机即令此牌对其无效
			if (n >= Math.min(...ns) && n <= Math.max(...ns)) {
				const cards = (trigger.cards || []).filter((card) => get.itemtype(card) === "card");
				if (cards.length) {
					await player.gain(cards, trigger.player, "give");
					game.log(player, "获得了", cards);
				}
			}
		},
	},
	// === 宠用（3D16J005 刘基）===
	// 描述：每轮限一次，与你势力相同的角色的出牌阶段，其可以将一张装备牌置于你装备区，然后你将手牌摸至x（x为其装备区牌数）。
	// 实现：phaseUseBegin 自动给同势力盟友发放授权 tempSkill；盟友实际使用时才消耗本轮次数。
	//       跨玩家装备照 clan.js:1600「置于其他角色装备区」= target.equip(card) 家法；摸至 x 按 draw(x-手牌)。
	threed_chongyong: {
		audio: 2,
		forced: true,
		trigger: { global: "phaseUseBegin" },
		filter(event, player) {
			if (get.mode() !== "guozhan") return false;
			const st = player.storage.threed_chongyong_round;
			if (st == game.roundNumber) return false; // 每轮限一次（实际使用时消耗）
			const current = event.player;
			return current && current.isIn() && current != player && current.isFriendOf(player);
		},
		async content(event, trigger, player) {
			const ally = trigger.player;
			ally.storage.threed_chongyong_owner = player;
			ally.addTempSkill("threed_chongyong_o", { global: "phaseUseEnd" });
		},
	},
	threed_chongyong_o: {
		// 授权技：挂到同势力角色的技能栏（可见可点，不加 charlotte——坑-清单 row 34 授权可见性）
		enable: "phaseUse",
		onremove(player) {
			delete player.storage.threed_chongyong_owner;
		},
		filter(event, player) {
			if (get.mode() !== "guozhan") return false;
			const owner = player.storage.threed_chongyong_owner;
			if (!owner || !owner.isIn() || !player.isFriendOf(owner) || owner.storage.threed_chongyong_round === game.roundNumber) return false;
			return player.countCards("he", (c) => get.type(c) == "equip" && owner.canEquip(c)) > 0;
		},
		filterCard(card, player) {
			const owner = player.storage.threed_chongyong_owner;
			return owner && owner.isIn() && get.type(card) == "equip" && owner.canEquip(card);
		},
		selectCard: 1,
		position: "he",
		async content(event, trigger, player) {
			const owner = player.storage.threed_chongyong_owner;
			const card = event.cards[0];
			owner.storage.threed_chongyong_round = game.roundNumber;
			await owner.equip(card); // 置于其装备区（clan.js:1600 家法，替换原装备走换装链）
			if (!owner.isIn()) return;
			const x = player.countCards("e");
			const n = Math.max(0, x - owner.countCards("h"));
			if (n > 0) await owner.draw(n); // 你将手牌摸至 x（x 为其装备区牌数）
		},
		ai: {
			order: 7,
			result: {
				player(player2) {
					const owner = player2.storage.threed_chongyong_owner;
					return owner && get.attitude(player2, owner) > 0 ? 1 : -1;
				},
			},
		},
	},
	// ===== 揽娇（3D17J009 神·董卓）——主代理实现 =====
	// 机制（虚神诸葛亮 xu_chushan 骨架 + 转换技轮换）：
	//   勾玉位↔女将映射 storage.threed_lanjiao_map = {血量位:女将id}（开局按 maxHp 随机抽女性武将，
	//   _status.characterlist / get.gainableCharacters 三层兜底 + 排除场上角色名 + sex 过滤，
	//   虚界 xu_chushan:3273-3291 同款）。阴阳态=storage.threed_lanjiao（changeZhuanhuanji 翻同一键，
	//   与 ☯ mark / intro 同源；true=阴→取 hp+1 位，false=阳→取 hp-1 位）。
	//   每回合开始（global phaseBegin）：**先翻面再按新状态取位**，授予该女将全部技能
	//   （lib.character[id][3] 不过滤，addTempSkill {global:"phaseAfter"} 于此回合内）。
	//   体力值变化（player changeHpAfter）：阴阳态不变，**按当前体力值实时重取**血位女将并换技能
	//   （用户拍板：每个血位对应不同女将，血量一变对应女将必须跟着变；授予快照 storage.threed_lanjiao_grant
	//   只是记录当前生效项，用于增删差集）。
	//   边界：位<1 / >maxHp / map 无该位（新加体力上限空位）→ 不获得技能（仍翻面/仍随血量重算）。
	// 呈现（用户 11-28 拍板改版）：
	//   ☯ mark=转换技传统 mark（mark:true+marktext，addSkill 时由 info.mark 自动建立，原生 clanfuyao 同款）；
	//   头像 mark 只留两个（不再把全部女将挂在武将牌上）：
	//     threed_lanjiao_cur  = 当前视为拥有技能的女将（点开=血位全表面板 lib.threedLanjiaoPanel）；
	//     threed_lanjiao_body = 身下（当前体力值血位）女将，实时刷新（changeHpAfter 监听挂在 threed_xianyan）。
	//   mark id 必须注册（updateMark 读 lib.skill[i].mark，player.js:4738），故用内嵌载体子技注册。
	threed_lanjiao: {
		audio: 2,
		zhuanhuanji: true,
		locked: true,
		forced: true,
		mark: true,
		marktext: "☯",
		intro: {
			name: "揽娇",
			// ☯ mark 点击同样打开血位面板（skill mark 的 node.info 与 lib.skill.intro 同一对象，get/index.js:5403 优先于 content）
			mark(uiintro, storage, player) {
				lib.threedLanjiaoCurIntro(uiintro, player);
			},
			content(storage, player) {
				const state = !!(player && player.storage.threed_lanjiao);
				const grant = (player && player.storage.threed_lanjiao_grant) || {};
				let name = "（空位，未获得技能）";
				if (grant.id && get.character(grant.id)) name = get.translation(grant.id);
				return (
					`当前转换态：${state ? "阴（右侧）" : "阳（左侧）"}<br>` +
					`视为拥有：${name}${grant.id ? "的技能" : ""}<br>` +
					`点击任一女将头像标记可查看全部血位的武将牌。`
				);
			},
		},
		trigger: { global: "phaseBegin", player: "changeHpAfter" },
		filter(event, player, name) {
			// changeHpAfter 分支：体力值变化 → 按当前血位实时重取女将（阴阳态不变）；需 map 已初始化
			if (name == "changeHpAfter") {
				return player.isIn() && !!player.storage.threed_lanjiao_map;
			}
			// 空位也要翻面（转换技语义），故只判存活；抽将初始化在 content 内做
			return player.isIn();
		},
		async content(event, trigger, player) {
			if (event.triggername == "changeHpAfter") {
				if (!player.storage.threed_lanjiao_map) return;
				lib.threedLanjiaoApply(player, true);
				return;
			}
			if (!player.storage.threed_lanjiao_map) {
				// 游戏开始：随机抽取 maxHp 枚女性武将代替每枚勾玉（虚界 xu_chushan:3273-3291 三层兜底同款）
				let list;
				if (_status.characterlist) {
					list = _status.characterlist.filter((name) => lib.character[name]);
				} else if (_status.connectMode) {
					list = get.charactersOL((name) => lib.character[name]);
				} else {
					list = get.gainableCharacters();
				}
				const players = [...game.players, ...game.dead];
				const usedNames = new Set();
				players.forEach((p) => {
					if (p.name) usedNames.add(p.name);
					if (p.name1) usedNames.add(p.name1);
					if (p.name2) usedNames.add(p.name2);
				});
				list = list.filter((name) => !usedNames.has(name) && lib.character[name][0] == "female");
				list.randomSort();
				const map = {};
				for (let i = 1; i <= player.maxHp; i++) {
					map[i] = list[i - 1] || null;
				}
				player.storage.threed_lanjiao_map = map;
				// 初始置阴（true），首次 phaseBegin 翻转为阳（左=hp-1 位），与此前首回合行为一致
				player.storage.threed_lanjiao = true;
				game.log(player, "抽取了", Object.values(map).filter((id) => id).length, "张女性武将牌代替勾玉");
			}
			// 转换：先翻面，再按新状态取位（阳=false→hp-1 左；阴=true→hp+1 右）
			player.changeZhuanhuanji("threed_lanjiao");
			lib.threedLanjiaoApply(player, true);
		},
		onremove(player) {
			// 交还临时授予的技能（仅移除仍为临时技的）
			const grant = player.storage.threed_lanjiao_grant;
			if (grant && Array.isArray(grant.skills)) {
				for (const s of grant.skills) {
					if (typeof s == "string" && player.tempSkills && player.tempSkills[s] != void 0) player.removeSkill(s);
				}
			}
			delete player.storage.threed_lanjiao_map;
			delete player.storage.threed_lanjiao_grant;
			delete player.storage.threed_lanjiao_cur;
			delete player.storage.threed_lanjiao_body;
			for (const key of ["threed_lanjiao_cur", "threed_lanjiao_body"]) {
				if (player.marks && player.marks[key]) player.unmarkSkill(key);
			}
		},
		subSkill: {
			// 载体子技：注册 mark id（无实体效果，charlotte 隐藏；markSkillCharacter 用此 id 建头像 mark）
			cur: {
				charlotte: true,
			},
			body: {
				charlotte: true,
			},
		},
	},
	// ===== 颠鸾（3D17J009 神·董卓）=====
	// 翻面=原生 turnOver（背面跳过回合的引擎托管翻面）。「每项限一次」：翻背/翻正各自每出牌阶段一次，
	//   storage 锚定 game.phaseNumber；正面只可翻背、背面只可翻正（filter 互斥）。
	threed_dianluan: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			const st = player.storage.threed_dianluan_used;
			const phase = st && st.turn == game.phaseNumber ? st.used : {};
			if (!player.isTurnedOver()) {
				return !phase.back;
			}
			return !phase.front;
		},
		async content(event, trigger, player) {
			const st = player.storage.threed_dianluan_used;
			const used = st && st.turn == game.phaseNumber ? st.used : {};
			if (!player.isTurnedOver()) {
				used.back = true;
				player.storage.threed_dianluan_used = { turn: game.phaseNumber, used };
				await player.turnOver();
				await player.recover(1); // 翻至背面 → 回复1点体力
			} else {
				used.front = true;
				player.storage.threed_dianluan_used = { turn: game.phaseNumber, used };
				await player.turnOver();
				await player.loseHp(1); // 翻至正面 → 失去1点体力
			}
		},
		ai: {
			order: 1.2,
			result: {
				player(player) {
					const st = player.storage.threed_dianluan_used;
					const used = st && st.turn == game.phaseNumber ? st.used : {};
					if (used.back || used.front) return 0;
					if (player.isTurnedOver()) {
						if (player.hp <= 1 && !player.hasCard("tao", "h") && !player.hasSkillTag("nodie")) return -10;
						return player.hp >= 3 || (player.hp === 2 && player.countCards("h") >= 2) || player.hasCard("tao", "h")
							? 2
							: 0;
					}
					if (!player.isDamaged()) return 0;
					return player.hp <= 1 || player.getDamagedHp() >= 2 ? 1.5 : 0;
				},
			},
		},
	},
	// ===== 献艳（3D17J009 神·董卓）=====
	// 其他男性角色每局各限一次，其出牌阶段可发动：性别改女 + 以自己的武将牌与身下（当前体力位）的女将牌
	//   **交换**（参考原生【许身】reinitCharacter——changeCharacter 自动换技能并维护 characterlist 回池，
	//   content.js:334-352）。交换后：神董卓该血位=男角色原武将（性别视为女），男角色武将牌=女将牌，
	//   其技能随之变为该女将的技能（用户确认「技能肯定变了」）。身下位无女将（新加上限空位）→ 不可发动。
	//   另承担「献艳·身下女将」mark 的实时刷新：player changeHpAfter → 重刷头像 mark（体力值改变=身下换牌）。
	threed_xianyan: {
		audio: 2,
		forced: true,
		popup: false,
		silent: true,
		trigger: { player: "changeHpAfter" },
		filter(event, player) {
			return !!player.storage.threed_lanjiao_map;
		},
		async content(event, trigger, player) {
			lib.threedLanjiaoRefreshMark(player);
		},
		onremove(player) {
			delete player.storage.threed_xianyan_used;
		},
		global: "threed_xianyan_use",
		subSkill: {
			use: {
				name: "献艳",
				enable: "phaseUse",
				filter(event, player) {
					if (typeof player.hasSex != "function" || !player.hasSex("male")) return false;
					return game.hasPlayer((cur) => {
						if (cur == player || !cur.hasSkill("threed_xianyan")) return false;
						if (cur.storage.threed_xianyan_used?.includes(player.playerid)) return false;
						return !!cur.storage.threed_lanjiao_map?.[cur.hp];
					});
				},
				filterTarget(card, player, target) {
					if (target == player || !target.hasSkill("threed_xianyan")) return false;
					if (target.storage.threed_xianyan_used?.includes(player.playerid)) return false;
					return !!target.storage.threed_lanjiao_map?.[target.hp];
				},
				selectTarget() {
					const player = get.player();
					const valid = game.filterPlayer((cur) => {
						if (cur == player || !cur.hasSkill("threed_xianyan")) return false;
						if (cur.storage.threed_xianyan_used?.includes(player.playerid)) return false;
						return !!cur.storage.threed_lanjiao_map?.[cur.hp];
					});
					return valid.length === 1 ? -1 : 1;
				},
				async content(event, trigger, player) {
					const dongzhuo = event.targets[0];
					const map = dongzhuo?.storage?.threed_lanjiao_map;
					const femaleId = map?.[dongzhuo.hp];
					if (!femaleId) return;
					const maleId = player.name1;
					map[dongzhuo.hp] = maleId;
					player.sex = "female";
					await player.reinitCharacter(player.name1, femaleId);
					if (!Array.isArray(dongzhuo.storage.threed_xianyan_used)) dongzhuo.storage.threed_xianyan_used = [];
					dongzhuo.storage.threed_xianyan_used.push(player.playerid);
					lib.threedLanjiaoRefreshMark(dongzhuo);
					game.log(player, "与", dongzhuo, "交换了武将牌");
				},
				ai: {
					order: 5,
					result: {
						target(player, target) {
							if (get.attitude(player, target) <= 0) return 0;
							const femaleId = target?.storage?.threed_lanjiao_map?.[target.hp];
							if (!femaleId) return 0;
							const fRank = get.rank(femaleId, true);
							const mRank = get.rank(player.name1, true);
							if (fRank > mRank + 0.5) return 2;
							return player.countCards("h") <= 1 && fRank >= mRank ? 1 : 0;
						},
					},
				},
			},
		},
	},
	// ===== 慎探（3D16J002 司马芝）——子代理实现、主代理合并 =====
	// 触发时机 useCardToPlayered + isFirstTarget + targets.length==1：原生 jsrgzhuiming/jsrgfendi（character/jsrg.js:5121/10625）同款。
	// 「普通【杀】」= !get.natureList(card).length（newjiang.js:1679 同款）。
	// 「结算两次」：useCard 事件 effectCount++，引擎 step15 effectedCount<effectCount 时 goto(11) 重跑全部目标
	//   （content.js:9630-9640；原生 olfengzi sp.js:30070、fuyu newjiang.js:665、dczixi huicui.js:6266 同款）。
	// 「目标每响应一次便回复1点体力」：respond 事件 respondTo=[杀使用者,杀牌]（content.js:5089），全局 respondAfter 过滤。
	threed_shentan: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "useCardToPlayered" },
		filter(event, player) {
			return event.isFirstTarget && event.targets.length == 1 && event.card.name == "sha" && !get.natureList(event.card).length && event.target.isIn();
		},
		async content(event, trigger, player) {
			const useCardEvt = trigger.getParent();
			useCardEvt.effectCount++;
			useCardEvt.threed_shentan_effected = true;
			game.log(trigger.card, "结算两次");
		},
		onremove(player) {
			delete player.storage.threed_shentan_markused;
		},
		group: ["threed_shentan_recover"],
		ai: {
			effect: {
				player_use(card, player, target) {
					if (typeof card !== "object" || card.name !== "sha" || get.natureList(card).length) return;
					if (!target || target === player || get.attitude(player, target) >= 0) return;
					if (target.countCards("h") === 0) return [1, 0, 1.8, 0];
					if (target.isHealthy()) return [1, 0, 1.6, 0];
					if (target.countCards("h") >= 2) return [1, 0, 0.4, 0];
					return [1, 0, 1.2, 0];
				},
			},
		},
		subSkill: {
			recover: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "respondAfter" },
				filter(event, player) {
					if (!event.respondTo || !event.respondTo.length) return false;
					if (event.respondTo[0] !== player) return false;
					const useCardEvt = event.getParent((evt) => evt.name == "useCard");
					if (!useCardEvt || useCardEvt.name != "useCard" || useCardEvt.threed_shentan_effected !== true) return false;
					return event.player.isIn();
				},
				async content(event, trigger, player) {
					await trigger.player.recover(1);
				},
			},
		},
	},
	// ===== 躬耘（3D16J002 司马芝）=====
	// 「回复体力至体力上限后」：global recoverEnd（量<=0 时引擎置 _triggered=null，End/After 不派发，content.js:11383）。
	// 阴阳鱼/珠联璧合镜像 mode/guozhan.js 语义自建（本包 sanshe.js qunyou_yewang 同款）。
	// 「每轮弃置标记的次数上限为一」四入口共用 storage.threed_shentan_markused 锚定 game.roundNumber。
	threed_gongyun: {
		audio: 2,
		trigger: { global: "recoverEnd" },
		filter(event, player) {
			if (get.mode() !== "guozhan") return false;
			return event.player?.isIn() && event.player.hp >= event.player.maxHp && player.countCards("he") > 0;
		},
		async cost(event, trigger, player) {
			const canConvert = player.countMark("threed_yinyang_mark") > 0;
			event.result = await player
				.chooseToDiscard(
					"he",
					get.prompt("threed_gongyun"),
					canConvert ? "弃置一张牌，然后获得一枚“阴阳鱼”标记，或将你的一枚“阴阳鱼”标记改为“珠联璧合”标记" : "弃置一张牌，然后获得一枚“阴阳鱼”标记"
				)
				.set("ai", (card) => {
					const me = get.player();
					const bonus = me.countMark("threed_yinyang_mark") > 0 ? 1 : 0;
					return 6 + bonus - get.value(card, me);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			if (player.countMark("threed_yinyang_mark") > 0) {
				const result = await player
					.chooseControl(["获得“阴阳鱼”", "改为“珠联璧合”"])
					.set("prompt", "躬耘：选择一项")
					.set("ai", () => 1) // 珠联璧合（摸2/当桃）严格优于阴阳鱼（摸1/手牌上限+2）
					.forResult();
				if (result && result.index == 1) {
					player.removeMark("threed_yinyang_mark", 1);
					player.addMark("threed_zhulianbihe_mark", 1);
					return;
				}
			}
			player.addMark("threed_yinyang_mark", 1);
		},
		group: ["threed_gongyun_marks", "threed_gongyun_tao", "threed_gongyun_hand", "threed_gongyun_handadd"],
		subSkill: {
			// 出牌阶段：弃「阴阳鱼」摸一张 / 弃「珠联璧合」摸两张（镜像 mode/guozhan.js _guozhan_marks:38452）
			// 主代理合并修正：原 chooseButton+chooseControl 混合形态引擎不读 → 改 chooseControl 直选（家法，坑-清单 row 26 ai 返回字符串）
			marks: {
				ruleSkill: true,
				enable: "phaseUse",
				filter(event, player) {
					if (player.hasSkill("threed_shentan") && player.storage.threed_shentan_markused === game.roundNumber) return false; // 每轮弃置标记次数上限为一（慎探）
					return player.hasMark("threed_yinyang_mark") || player.hasMark("threed_zhulianbihe_mark");
				},
				async content(event, trigger, player) {
					const opts = [];
					if (player.hasMark("threed_zhulianbihe_mark")) opts.push("珠联璧合");
					if (player.hasMark("threed_yinyang_mark")) opts.push("阴阳鱼");
					let mark = null;
					if (opts.length === 1) {
						const go = await player
							.chooseBool(`标记：是否弃置一枚“${opts[0]}”标记并发动其效果？`)
							.set("ai", () => true)
							.forResult();
						if (go?.bool) mark = opts[0];
					} else {
						const res = await player
							.chooseControl(opts.concat("cancel2"))
							.set("prompt", "标记：弃置一枚对应的标记，发动其对应的效果")
							.set("ai", () => {
								// AI 不选 cancel2：弃标记必推进状态（坑-清单 row 112）
								if (opts.includes("珠联璧合") && player.getHandcardLimit() - player.countCards("h") > 1) return "珠联璧合";
								return opts.includes("阴阳鱼") && player.getHandcardLimit() - player.countCards("h") > 0 ? "阴阳鱼" : opts[0];
							})
							.forResult();
						if (res?.control !== "cancel2") mark = res.control;
					}
					if (!mark) return;
					if (player.hasSkill("threed_shentan")) {
						player.storage.threed_shentan_markused = game.roundNumber;
					}
					if (mark == "珠联璧合") {
						player.removeMark("threed_zhulianbihe_mark", 1);
						await player.draw(2);
					} else {
						player.removeMark("threed_yinyang_mark", 1);
						await player.draw();
					}
				},
				ai: {
					order: 7.5,
					result: { player: 1 },
				},
			},
			// 珠联璧合当【桃】（镜像 mode/guozhan.js _zhulianbihe_mark_tao:38582 / 本包 sanshe.js qunyou_zhulianbihe_tao:16059）
			tao: {
				ruleSkill: true,
				enable: "chooseToUse",
				viewAsFilter(player) {
					return player.hasMark("threed_zhulianbihe_mark") && !(player.hasSkill("threed_shentan") && player.storage.threed_shentan_markused === game.roundNumber);
				},
				viewAs: {
					name: "tao",
					isCard: true,
				},
				filterCard: () => false,
				selectCard: -1,
				hiddenCard(player, name) {
					if (name != "tao") return false;
					return player.hasMark("threed_zhulianbihe_mark") && !(player.hasSkill("threed_shentan") && player.storage.threed_shentan_markused === game.roundNumber);
				},
				ai: {
					order: 1.5,
					save: true,
					skillTagFilter(player, tag) {
						if (tag != "save") return false;
						return player.hasMark("threed_zhulianbihe_mark") && !(player.hasSkill("threed_shentan") && player.storage.threed_shentan_markused === game.roundNumber);
					},
					result: { player: 1 },
				},
				async precontent(event, trigger, player) {
					if (player.hasSkill("threed_shentan")) {
						player.storage.threed_shentan_markused = game.roundNumber;
					}
					player.removeMark("threed_zhulianbihe_mark", 1);
				},
			},
			// 弃牌阶段：弃「阴阳鱼」→ 本回合手牌上限+2（镜像 mode/guozhan.js _yinyang_mark_add:38598）
			// 主代理合并修正：ask 改 cost 承载（R8 家法），原 prompt/check 字段形态不确定被引擎消费
			hand: {
				ruleSkill: true,
				trigger: { player: "phaseDiscardBegin" },
				filter(event, player) {
					return player.hasMark("threed_yinyang_mark") && player.needsToDiscard() > 0 && !(player.hasSkill("threed_shentan") && player.storage.threed_shentan_markused === game.roundNumber);
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseBool(get.prompt("threed_gongyun_hand"), "是否弃置一枚【阴阳鱼】标记，使本回合的手牌上限+2？")
						.set("ai", () => get.player().needsToDiscard() > 0)
						.forResult();
				},
				async content(event, trigger, player) {
					if (player.hasSkill("threed_shentan")) {
						player.storage.threed_shentan_markused = game.roundNumber;
					}
					player.addTempSkill("threed_gongyun_handadd", "phaseAfter");
					player.removeMark("threed_yinyang_mark", 1);
				},
			},
			// 手牌上限+2 载体（R18：手牌上限 mod 配 handcard.png + 当前值；qunyou_yinyang_add 同款）
			handadd: {
				charlotte: true,
				mark: true,
				markimage: "image/card/handcard.png",
				intro: {
					name: "阴阳鱼",
					content(storage, player) {
						return `<li>本回合手牌上限+2<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
				mod: {
					maxHandcard(player, num) {
						return num + 2;
					},
				},
			},
		},
	},
	// ===== 标记本体（仅为 addMark 提供显示 intro，不作为技能挂载；guozhan.js:43522 / sanshe.js:13758 同款）=====
	threed_yinyang_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸一张牌。<br>◇弃牌阶段，你可以弃置此标记，然后本回合手牌上限+2。<br>◇每轮你弃置标记的次数上限为一（〖慎探〗）。" },
	},
	threed_zhulianbihe_mark: {
		intro: { content: "◇出牌阶段，你可以弃置此标记，然后摸两张牌。<br>◇你可以将此标记当做【桃】使用。<br>◇每轮你弃置标记的次数上限为一（〖慎探〗）。" },
	},
	// ===== 息肩/靶向（3D16J008 成公英）——主代理实现 =====
	// 围攻/队列 API：mode/guozhan.js 的 Player 扩展（sieged/siege/inline/isFriendOf/getNext/getPrevious，:845-900）。
	// 本部署仅国战会话加载这些方法 → 全部判定用 typeof 守卫：非国战会话安全休眠，国战会话自动生效。
	// 【调虎离山】= card/guozhan.js:1054 diaohulishan（仅国战且 lib.inpile 启用时可用）。
	// 「围攻关系减少」= 场上 sieged() 玩家计数快照对比（每个围攻关系恰有一名被围攻角色）。
	threed_xijian: {
		audio: 2,
		trigger: { player: "phaseUseBegin" },
		filter(event, player) {
			if (get.mode() !== "guozhan" || !lib.inpile?.includes("diaohulishan")) return false;
			return player.countCards("h", (card) => get.color(card) == "black" && player.hasUseTarget(get.autoViewAs({ name: "diaohulishan", isCard: true }, [card]))) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCard("h", 1, get.prompt("threed_xijian"), (card) => get.color(card) == "black" && get.player().hasUseTarget(get.autoViewAs({ name: "diaohulishan", isCard: true }, [card])))
				.set("ai", (card) => {
					const me = get.player();
					const vcard = get.autoViewAs({ name: "diaohulishan", isCard: true }, [card]);
					const useVal = me.getUseValue(vcard);
					const hasAllySieged = game.hasPlayer((cur) => cur.sieged?.() && get.attitude(me, cur) > 0);
					if (useVal <= 0 && !hasAllySieged) return -1;
					return 5.5 - get.value(card, me) + Math.max(0, useVal * 0.5);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const pre = game.countPlayer((cur) => typeof cur.sieged == "function" && cur.sieged()); // 围攻关系快照
			const vcard = get.autoViewAs({ name: "diaohulishan", isCard: true }, event.cards);
			await player.chooseUseTarget(vcard, event.cards, true);
			const post = game.countPlayer((cur) => typeof cur.sieged == "function" && cur.sieged());
			if (post >= pre) return; // 围攻关系未减少 → 条件分支不触发
			// 令场上一个队列的所有角色各摸一张牌：选一个处于队列的角色，收集其队列（相邻同势力链，双向延伸）
			const inlinePlayers = game.filterPlayer((cur) => typeof cur.inline == "function" && cur.inline());
			if (!inlinePlayers.length) return;
			const res = await player
				.chooseTarget("息肩：选择一个队列中的一名角色，该队列的所有角色各摸一张牌", (card2, player2, target) => get.event().inl.includes(target))
				.set("inl", inlinePlayers)
				.set("ai", (target) => {
					const me = get.player();
					const queue = [target];
					let walk = target;
					while (true) {
						walk = walk.getNext();
						if (!walk || walk == target || queue.includes(walk) || !walk.isFriendOf(target) || typeof walk.inline != "function" || !walk.inline()) break;
						queue.push(walk);
					}
					walk = target;
					while (true) {
						walk = walk.getPrevious();
						if (!walk || walk == target || queue.includes(walk) || !walk.isFriendOf(target) || typeof walk.inline != "function" || !walk.inline()) break;
						queue.push(walk);
					}
					return queue.reduce((sum, p) => sum + get.attitude(me, p), 0);
				})
				.forResult();
			const head = res && res.targets && res.targets[0];
			if (!head) return;
			const queue = [head];
			let walk = head;
			while (true) {
				walk = walk.getNext();
				if (!walk || walk == head || queue.includes(walk) || !walk.isFriendOf(head) || typeof walk.inline != "function" || !walk.inline()) break;
				queue.push(walk);
			}
			walk = head;
			while (true) {
				walk = walk.getPrevious();
				if (!walk || walk == head || queue.includes(walk) || !walk.isFriendOf(head) || typeof walk.inline != "function" || !walk.inline()) break;
				queue.push(walk);
			}
			for (const p of queue) {
				if (p.isIn()) await p.draw(1);
			}
		},
	},
	// 靶向：被围攻角色均在攻击范围内（mod.targetInRange 挂使用者视角，mod键总表 §1.3）；
	// 「若其已在你的攻击范围内」= inRange() 自然范围判定（inRange 不消费 targetInRange mod，两者分离）→ 伤害+1。
	threed_baxiang: {
		audio: 2,
		locked: true,
		mod: {
			inRange(from, to) {
				if (from?._threed_baxiang_checking) return;
				if (get.mode() !== "guozhan") return;
				if (typeof to?.sieged == "function" && to.sieged()) return true;
			},
		},
		trigger: { source: "damageBegin1" },
		filter(event, player) {
			if (get.mode() !== "guozhan") return false;
			const t = event.player;
			if (!t || t == player || typeof t.sieged != "function" || !t.sieged()) return false;
			player._threed_baxiang_checking = true;
			try {
				return player.inRange(t);
			} finally {
				delete player._threed_baxiang_checking;
			}
		},
		async content(event, trigger, player) {
			trigger.num++;
		},
		ai: {
			effect: {
				player_use(card, player, target) {
					if (get.mode() !== "guozhan" || typeof card !== "object" || !get.tag(card, "damage")) return;
					if (!target || target == player || typeof target.sieged != "function" || !target.sieged()) return;
					player._threed_baxiang_checking = true;
					let naturalRange = false;
					try {
						naturalRange = player.inRange(target);
					} finally {
						delete player._threed_baxiang_checking;
					}
					if (naturalRange && !player.hasSkillTag("jueqing", false, target)) {
						return [1, 0, 1.5, 0];
					}
				},
			},
		},
	},
	// ===== 果毅（3D16J003 邓方）——子代理实现、主代理合并 =====
	// 描述：出牌阶段限一次，你可以令一名角色摸一张牌并选择一项：1.展示并交给你两张牌，你本回合只能使用这些颜色的牌；2.你本回合使用牌后，可以弃置其一张牌。
	// 色禁 mod.cardEnabled+cardSavable 成对封锁（mbkubai_guanjued mobile.js:7596 同源）；追弃授权挂邓方（询问/日志作用于持有者）。
	// 语义取舍（子代理默认读法，交付说明）：选项二每次使用牌后各询问一次；「一名角色」含自己；目标手牌<2 跳过选项一。
	threed_guoyi: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: true,
		async content(event, trigger, player) {
			const target = event.targets[0];
			await target.draw();
			if (!target.isIn() || !player.isIn()) return;
			// 选项一要求目标能展示并交给两张牌；不够两张时按惯例跳过询问，直接执行选项二
			let index = 1;
			if (target.countCards("he") >= 2) {
				const choice = await target
					.chooseControl([
						`展示并交给${get.translation(player)}两张牌，${get.translation(player)}本回合只能使用这些颜色的牌`,
						`${get.translation(player)}本回合使用牌后，可以弃置你一张牌`,
					])
					.set("dialogcontrol", true)
					.set("prompt", `【果毅】：请选择一项`)
					.set("guoyiSource", player)
					.set("ai", () => {
						const player2 = get.player();
						const source = get.event().guoyiSource;
						if (get.attitude(player2, source) >= 0) {
							return 0;
						}
						// 敌方：邓方剩余手牌不少于两张时，本回合大概率会用掉两张以上，固定交两张（可挑最无用的）损失更可控
						return source.countCards("h") >= 2 ? 0 : 1;
					})
					.forResult();
				if (choice?.index === 0) {
					index = 0;
				}
			}
			if (index === 0) {
				const give = await target
					.chooseCard("he", 2, true, `果毅：请展示并交给${get.translation(player)}两张牌`)
					.set("guoyiSrc", player)
					.set("ai", (card) => {
						const me = get.player();
						const src = get.event().guoyiSrc;
						const att = get.attitude(me, src);
						let score = 6 - get.value(card, me);
						if (ui.selected.cards.length) {
							const c0 = get.color(ui.selected.cards[0], me);
							const c1 = get.color(card, me);
							if (att >= 0) score += c1 !== c0 ? 3 : -1;
							else score += c1 === c0 ? 3 : -2;
						}
						return score;
					})
					.forResult();
				const cards2 = give.cards;
				if (cards2 && cards2.length) {
					await target.showCards(cards2, `果毅：${get.translation(target)}展示了牌`);
					await target.give(cards2, player, true);
					const colors = [];
					for (const card of cards2) {
						const color = get.color(card);
						if (!colors.includes(color)) {
							colors.push(color);
						}
					}
					if (colors.length) {
						player.storage.threed_guoyi_lock = colors;
						player.addTempSkill("threed_guoyi_lock", { player: "phaseEnd" });
						player.markSkill("threed_guoyi_lock");
					}
				}
			} else {
				player.storage.threed_guoyi_o = target;
				player.addTempSkill("threed_guoyi_o", { player: "phaseEnd" });
				player.markSkill("threed_guoyi_o");
			}
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					// 目标先摸一张牌（get.effect 按邓方视角计正负）；随后的“二选一”按阵营估算代价
					const eff = get.effect(target, { name: "draw" }, player, player);
					if (get.attitude(player, target) > 0) {
						// 友方/自己：会选“展示并交给”，牌在阵营内转移（自指时净摸三张）
						return eff + 0.5;
					}
					// 敌方：摸完即有牌可交，会被迫交两张牌或被逐次弃牌，邓方净赚
					if (target.countCards("h") >= 1) {
						return eff + 8;
					}
					if (player.hasCard((c) => c.name !== "wuzhong" && player.hasUseTarget(c), "h")) {
						return eff + 4;
					}
					// 空手敌方且无后续牌可用：摸1后收益不划算
					return eff;
				},
			},
		},
		subSkill: {
			// 选项一：色禁——你本回合只能使用这些颜色的牌（回合结束失效）
			lock: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "色",
				intro: {
					name: "果毅·色禁",
					content(_1, player) {
						const colors = player.getStorage("threed_guoyi_lock");
						if (Array.isArray(colors) && colors.length) {
							return `本回合只能使用颜色为${get.translation(colors)}的牌`;
						}
						return "本回合只能使用这些颜色的牌";
					},
				},
				mod: {
					// 颜色封锁：使用与濒死救桃必须成对（mod键总表 §1.2）
					cardEnabled(card, player) {
						const colors = player.getStorage("threed_guoyi_lock");
						if (Array.isArray(colors) && colors.length) {
							const color = get.color(card);
							if (color != "unsure" && !colors.includes(color)) {
								return false;
							}
						}
					},
					cardSavable(card, player) {
						const colors = player.getStorage("threed_guoyi_lock");
						if (Array.isArray(colors) && colors.length) {
							const color = get.color(card);
							if (color != "unsure" && !colors.includes(color)) {
								return false;
							}
						}
					},
				},
			},
			// 选项二：追弃授权——你本回合使用牌后，可以弃置其一张牌（每次使用牌后询问一次，可取消）
			o: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "毅",
				intro: {
					name: "果毅·追弃",
					content(_1, player) {
						const target = player.getStorage("threed_guoyi_o");
						if (get.itemtype(target) == "player" && target.isIn()) {
							return `本回合使用牌后，你可以弃置${get.translation(target)}一张牌`;
						}
						return "无效果";
					},
				},
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					const target = player.getStorage("threed_guoyi_o");
					if (get.itemtype(target) != "player" || !target.isIn()) {
						return false;
					}
					return target.countDiscardableCards(player, "he") > 0;
				},
				async cost(event, trigger, player) {
					const target = player.getStorage("threed_guoyi_o");
					event.result = await player
						.chooseBool(`果毅：是否弃置${get.translation(target)}一张牌？`)
						.set("ai", () => {
							const player2 = get.player();
							const target2 = player2.getStorage("threed_guoyi_o");
							if (get.itemtype(target2) != "player" || !target2.isIn()) {
								return false;
							}
							return get.effect(target2, { name: "guohe_copy" }, player2, player2) > 0;
						})
						.forResult();
				},
				async content(event, trigger, player) {
					const target = player.getStorage("threed_guoyi_o");
					if (get.itemtype(target) != "player" || !target.isIn() || !target.countDiscardableCards(player, "he")) {
						return;
					}
					await player.discardPlayerCard(target, "he", true, `果毅：弃置${get.translation(target)}一张牌`);
				},
			},
		},
	},
	// ===== 更狩（3D16J006 朱异）——子代理实现、主代理合并 =====
	// 分句①：damageSource 来源侧时机（防止→damageCancelled、零伤→damageZero 均不派发，stdkuangfu 同契约）；
	// 「依次」= sortBySeat(player) 锚定朱异第一 + 逐人 chooseControl（jiefan yijiang.js:9802 同款 UX）；
	// 「摸或弃置」弃哪张由朱异自选（nstuilun diy.js:3058 / dcwoheng xianding.js:29608 惯例）。
	// 分句②拆子技（R2）：phaseUseEnd + 「没有此阶段获得的手牌」= 当前手牌 ∩ 本阶段 gain 历史 == 空
	//   （pothuilv_effect bingshi.js:1765 同构）；触发式印牌默认遵守距离次数（potzhanlie_lie 同款）。
	threed_gengshou: {
		audio: 2,
		forced: true,
		trigger: { source: "damageSource" },
		filter(event, player) {
			return event.card && event.card.name == "sha";
		},
		async content(event, trigger, player) {
			// 你 + 攻击范围内角色，按座位序（朱异自身锚定第一）依次询问
			const targets = game.filterPlayer((current) => current == player || player.inRange(current));
			targets.sortBySeat(player);
			for (const current of targets) {
				if (!current.isIn() || !player.isIn()) {
					continue;
				}
				current.addTempClass("target");
				player.line(current);
				const list = ["摸一张牌"];
				if (player.countDiscardableCards(player, "he") > 0) {
					list.push("弃置一张牌");
				}
				let action = null;
				if (list.length === 1) {
					const prompt = current == player ? "更狩：是否摸一张牌？" : `更狩：是否令${get.translation(player)}摸一张牌？`;
					const go = await current
						.chooseBool(prompt)
						.set("ai", () => current == player || get.attitude(current, player) > 0)
						.forResult();
					if (go?.bool) action = list[0];
				} else {
					const prompt =
						current == player
							? "更狩：你是否摸一张牌或弃置一张牌？"
							: `更狩：是否令${get.translation(player)}摸一张牌或弃置一张牌？`;
					// 「target」= 受益者朱异（jiefan .set("target",…) 同款）；evt.player==evt.target 即朱异自选
					const result = await current
						.chooseControl(list, "cancel2")
						.set("prompt", prompt)
						.set("target", player)
						.set("ai", () => {
							const evt = get.event();
							if (evt.player == evt.target) {
								return "摸一张牌";
							}
							const att = get.attitude(evt.player, evt.target);
							if (att > 0) {
								return "摸一张牌";
							}
							if (att < 0 && evt.controls.includes("弃置一张牌")) {
								return "弃置一张牌";
							}
							return "cancel2";
						})
						.forResult();
					if (result.control !== "cancel2") action = result.control;
				}
				if (action == "摸一张牌") {
					await player.draw();
				} else if (action == "弃置一张牌") {
					// 「令你弃置一张牌」：弃置动作由朱异执行、朱异自选哪张（nstuilun/dcwoheng 惯例）
					await player.chooseToDiscard("he", true);
				}
			}
		},
		group: ["threed_gengshou_sha"],
		subSkill: {
			sha: {
				// event 即 phaseUse 事件（content.js:4489 显式 trigger("phaseUseEnd")，loop 后缀）
				trigger: { player: "phaseUseEnd" },
				direct: true,
				filter(event, player) {
					// 「没有此阶段获得的手牌」= 当前手牌 ∩ 本 phaseUse 期间获得的牌 == 空
					// （getHistory 回合口径 + getParent("phaseUse") 恒等过滤，pothuilv_effect 同构）
					const gained = [];
					player.getHistory("gain", (evt) => evt.getParent("phaseUse") == event).forEach((evt) => gained.addArray(evt.cards));
					if (player.getCards("h").some((card) => gained.includes(card))) {
						return false;
					}
					// 还得真的用得出这张【杀】——视为使用**不计次**（措辞口径，P112 实锤），
					// 距离照常：hasUseTarget 第三参 false = 不查次数
					return player.hasUseTarget({ name: "sha", isCard: true }, null, false);
				},
				async content(event, trigger, player) {
					// 触发式印牌：「视为使用」不计次——addCount:false（印的杀不占杀次数）
					const next = player.chooseUseTarget({
						prompt: get.prompt("threed_gengshou"),
						prompt2: "你没有此阶段获得的手牌，可以视为使用一张【杀】",
						card: get.autoViewAs({ name: "sha", isCard: true }),
						addCount: false,
					});
					next.set("logSkill", "threed_gengshou");
					await next;
				},
			},
		},
	},
	// ===== 奋忠（3D16J001 庞淯）——子代理实现、主代理合并 =====
	// 三项国战概念判定：野心家=identity=="ye"（其余模式恒满足）；小势力=isNotMajor()（player.js:13054，
	//   庸肆 gz_new_yongsi mode/guozhan.js:21640 同款消费）；被围攻=sieged()（player.js:13144 基类安全桩，
	//   身份模式 isFriendOf 退化→恒 false）。mod/intro/dynamicTranslate 全部经 getCount 同源。
	threed_fenzhong: {
		audio: false,
		locked: true,
		forced: true,
		mark: true,
		marktext: "忠",
		intro: {
			name: "奋忠",
			content(_storage, player) {
				const num = lib.skill.threed_fenzhong.getCount(player);
				return `当前满足${num}项：攻击范围+${num}、手牌上限+${num}<br>当前手牌上限：${player.getHandcardLimit()}<br>当前攻击范围：${player.getAttackRange(false)}`;
			},
		},
		// 呈现：dynamicTranslate 走本包注册表 src/translate/dynamicTranslate.js（引擎 get/index.js:3852 只读
		// lib.dynamicTranslate，技能对象字段不消费——主代理合并修正），条目见该文件 threed_fenzhong。
		getCount(player) {
			if (get.mode() !== "guozhan") return 0;
			let num = 0;
			if (player.identity != "ye") {
				num++;
			}
			if (player.identity != "unknown" && player.isNotMajor()) {
				num++;
			}
			if (player.sieged()) {
				num++;
			}
			return num;
		},
		mod: {
			attackRange(player, num) {
				return num + lib.skill.threed_fenzhong.getCount(player);
			},
			maxHandcard(player, num) {
				return num + lib.skill.threed_fenzhong.getCount(player);
			},
		},
	},
	// ===== 铭烈（3D16J001 庞淯）=====
	// 受伤后与一名角色交换至少一张手牌（chooseCardOL 蓄志 xvzhi 同款，张数不必相等）；
	// 本回合首次对其发动则其摸一张（storage 记 playerid，global phaseBegin 每回合清空）；
	// 交换过牌的角色获得回合结束杀窗（tempSkill 过期点 phaseAfter——过期检查先于该时机触发列表构建，
	// phaseEnd 触发先执行、phaseAfter 才移除，无前缀误命中；chooseToUse 锁杀锁目标，解烦 oldjiefan 同款）。
	threed_minglie: {
		audio: 2,
		trigger: { player: "damageEnd" },
		filter(event, player) {
			if (!player.isIn() || !player.countCards("h")) {
				return false;
			}
			return game.hasPlayer((current) => current != player && current.countCards("h") > 0);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt("threed_minglie"), "你可与其他角色交换至少一张手牌", (card, player2, target) => {
					return target != player2 && target.countCards("h") > 0;
				})
				.set("ai", (target) => {
					const player2 = get.player();
					const att = get.attitude(player2, target);
					if (!target.countCards("h")) {
						return 0;
					}
					const usedList = player2.storage.threed_minglie_used || [];
					const isFirst = !usedList.includes(target.playerid);
					if (att > 0) {
						let val = att + 2 + (isFirst ? 2 : 0);
						if (player2.hasCard((card) => get.value(card, player2) < 4, "h")) val += 1;
						return val;
					}
					const minMyVal = Math.min(...player2.getCards("h").map((c) => get.value(c, player2)));
					return (isFirst ? -2 : 0) + (minMyVal <= 3.5 && target.countCards("h") >= 3 ? 3 : -3);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target || !target.isIn() || !target.countCards("h")) {
				return;
			}
			// 双方各选择至少一张手牌互换（原生蓄志 xvzhi chooseCardOL 同款；结果按 list 顺序对齐）
			const next = player.chooseCardOL([player, target], "h", true, [1, Infinity], `铭烈：请选择你要交出的手牌（至少一张，将与${get.translation(target)}互换）`, "allowChooseAll");
			next.set("ai", (card) => {
				const me = get.player();
				return card.name === "du" ? 5 : -get.value(card, me);
			});
			next.set("aiCard", (cur) => {
				const hs = cur
					.getCards("h")
					.slice()
					.sort((a, b) => {
						const va = a.name === "du" ? -5 : get.value(a, cur);
						const vb = b.name === "du" ? -5 : get.value(b, cur);
						return va - vb;
					});
				const dus = hs.filter((c) => c.name === "du");
				return { bool: true, cards: dus.length ? dus : [hs[0]] };
			});
			next._args.remove("glow_result");
			const result = await next.forResult();
			if (!Array.isArray(result) || !result[0]?.cards?.length || !result[1]?.cards?.length) {
				return;
			}
			await player.swapHandcards(target, result[0].cards, result[1].cards);
			// 本回合首次对其发动 → 其摸一张牌（playerid 记账，每回合开始清空）
			if (!Array.isArray(player.storage.threed_minglie_used)) {
				player.storage.threed_minglie_used = [];
			}
			const first = !player.storage.threed_minglie_used.includes(target.playerid);
			if (first) {
				player.storage.threed_minglie_used.push(target.playerid);
			}
			if (first && target.isIn()) {
				await target.draw();
			}
			// 交换过牌的角色获得杀窗：临时技过期点 phaseAfter（tempSkills 过期检查先于该时机的触发列表构建，
			// 故 phaseEnd 触发先执行、phaseAfter 才移除；relatedTrigger 仅含 phaseAny，无前缀误命中）
			if (target.isIn()) {
				target.addTempSkill("threed_minglie_sha", "phaseAfter");
			}
			if (player.isIn()) {
				player.addTempSkill("threed_minglie_sha", "phaseAfter");
			}
		},
		onremove(player) {
			delete player.storage.threed_minglie_used;
		},
		group: ["threed_minglie_reset"],
		subSkill: {
			// 每回合开始清空「本回合已交换对象」记录（global phaseBegin 挂 phase 事件，任何角色回合都清）
			reset: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "phaseBegin" },
				async content(event, trigger, player) {
					player.storage.threed_minglie_used = [];
				},
			},
			// 授予交换对象的回合结束杀窗（direct：chooseToUse 即询问，可取消；施放者是交换角色本身）
			sha: {
				charlotte: true,
				direct: true,
				mark: true,
				marktext: "烈",
				intro: {
					name: "铭烈",
					content: "本回合结束时，你可以对当前回合角色使用一张【杀】",
				},
				trigger: { global: "phaseEnd" },
				filter(event, player) {
					if (!event.player || event.player == player || !event.player.isIn()) {
						return false;
					}
					return player.hasCard((card) => get.name(card) == "sha" && player.canUse(card, event.player), "hs");
				},
				async content(event, trigger, player) {
					await player.chooseToUse({
						filterCard(card, player2, event2) {
							if (get.name(card) != "sha") {
								return false;
							}
							return lib.filter.filterCard.apply(this, arguments);
						},
						prompt: `铭烈：你可对当前回合角色${get.translation(trigger.player)}使用一张【杀】`,
					})
						.set("minglie_target", trigger.player)
						.set("filterTarget", function (card, player2, target) {
							return target == get.event().minglie_target && lib.filter.filterTarget.apply(this, arguments);
						})
						.set("targetRequired", true)
						.set("complexSelect", true)
						.set("complexTarget", true)
						.set("logSkill", [event.name, trigger.player]);
				},
			},
		},
	},
	// ===== 叛约（3D16J007 阎行）——子代理实现、主代理合并 =====
	// 静态 viewAs 承载「杀当勠力同心」（武圣 standard.js:1346 同骨架）；「目标须包含你」=
	//   mod.playerEnabled 否决不同侧目标（§9.3 放行 undefined/否决 false；谓词与勠力同心
	//   changeTarget card/guozhan.js:789-797 完全一致，sideOf 唯一同源出口）。
	// 同侧谓词与勠力同心 changeTarget 一致：guozhan 用 isMajor() 阵营判定，versus 用 isFriendOf；
	//   非 guozhan/versus 或牌堆未启用勠力同心时整技休眠。
	// useCardAfter 认领本技能转化（event.skill 透传，hm_cuiji_backup 同款）；「因此摸牌」=
	//   hasHistory(evt=>evt.getParent("useCard")===trigger)（=== 具体事件，坑-清单 row 28）；
	// 「使用此【杀】」= 底牌实体牌（useCardAfter 先于 orderingDiscard，gameEvent.js:248-251，不双弃）；
	//   分支① other.chooseUseTarget(sha,true)，分支② canUse 复核后 useCard（maihuo_effect 同款兜底）。
	threed_panyue: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			// 首行放行：技能已点选后的选择流程不再重复预检（印牌标准 §0.4/§7.5）
			if (event.skill == "threed_panyue" || event._skill == "threed_panyue") {
				return true;
			}
			// 勠力同心是国战/对战牌；非对应模式或牌堆未启用时整技休眠。
			if (!["guozhan", "versus"].includes(get.mode()) || !lib.inpile?.includes("lulitongxin")) {
				return false;
			}
			if (typeof lib.card.lulitongxin?.enable === "function" && !lib.card.lulitongxin.enable({ name: "lulitongxin", isCard: true }, player)) {
				return false;
			}
			// 素材：手牌中有【杀】（静态 viewAs 引擎只挡牌名，素材须自查，F4）
			if (!player.countCards("h", (card) => get.name(card) == "sha")) {
				return false;
			}
			// 「另一名目标角色」须存在：场上有同侧的其他角色（sideOf 与 changeTarget 同款谓词）
			return game.hasPlayer((current) => current != player && lib.skill.threed_panyue.sideOf(current, player));
		},
		filterCard: (card) => get.name(card) == "sha",
		position: "h",
		viewAs: { name: "lulitongxin", isCard: true },
		prompt: "叛约：将一张【杀】当【勠力同心】使用（目标须包含你）",
		check(card) {
			return 5 - get.value(card);
		},
		// 「目标须包含你」：否决与你不同侧的目标（放行返回 undefined，否决才 return false，§9.3）
		mod: {
			playerEnabled(card, player, target) {
				if (card.name != "lulitongxin") {
					return;
				}
				const evt = get.event();
				const sk = evt?.skill || evt?._skill || evt?.getParent?.("useCard")?.skill;
				if (sk !== "threed_panyue") {
					return;
				}
				if (!lib.skill.threed_panyue.sideOf(target, player)) {
					return false;
				}
			},
		},
		// 同侧判定唯一出口（同源原则）：filter / mod / 动态描述全经它；谓词与
		// 勠力同心 changeTarget（card/guozhan.js:789-797）完全一致
		sideOf(current, player) {
			if (current == player) {
				return true;
			}
			if (get.mode() === "versus") {
				return current.isFriendOf(player);
			}
			return current.isMajor() === player.isMajor();
		},
		ai: {
			order: 6,
		},
		group: ["threed_panyue_effect"],
		subSkill: {
			// 第二句：本技能转化的勠力同心结算完毕后，按「若你因此摸牌」执行分支
			effect: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					// 认领：本技能的转化使用（useCard.skill 由 useResult 透传，原生同款 hm_cuiji_backup）
					if (event.skill != "threed_panyue" || !event.card || event.card.name != "lulitongxin") {
						return false;
					}
					// 转化素材（实体【杀】）仍在（底牌随虚拟牌，player.js:7481）
					if (!event.cards || !event.cards.some((card) => get.name(card) == "sha")) {
						return false;
					}
					return event.targets ? event.targets.some((target) => target != player && target.isIn()) : false;
				},
				async content(event, trigger, player) {
					const sha = trigger.cards.find((card) => get.name(card) == "sha");
					if (!sha) {
						return;
					}
					const others = trigger.targets.filter((target) => target != player && target.isIn());
					if (!others.length) {
						return;
					}
					// 「若你因此摸牌」：本人在这次勠力同心结算中摸过牌（=== 具体事件，坑-清单 row 28）
					const drew = player.hasHistory("gain", (evt) => evt.getParent("useCard") === trigger);
					if (drew) {
						// 分句①：你令另一名目标角色使用此【杀】——其自选目标，按杀自身规则（chooseUseTarget 默认查距离）
						const users = others.filter((target) => target.hasUseTarget(sha));
						if (!users.length) {
							return;
						}
						let user = users[0];
						if (users.length > 1) {
							const result = await player
								.chooseTarget("叛约：令一名目标角色使用此【杀】", true, (card, player2, target) => users.includes(target))
								.set("ai", (target) => get.attitude(get.player(), target))
								.forResult();
							if (!result || !result.targets || !result.targets.length) {
								return;
							}
							user = result.targets[0];
						}
						if (user.isIn()) {
							await user.chooseUseTarget(sha, true);
						}
					} else {
						// 分句②：你对另一名目标角色使用此【杀】——目标固定，按杀自身规则复核（距离+次数）后使用；
						// 不合法则跳过（maihuo_effect 同款兜底）
						const legal = others.filter((target) => target.isIn() && player.canUse(sha, target, void 0, true));
						if (!legal.length) {
							return;
						}
						let target = legal[0];
						if (legal.length > 1) {
							const result = await player
								.chooseTarget("叛约：对一名目标角色使用此【杀】", true, (card, player2, current) => legal.includes(current))
								.set("ai", (current) => get.effect(current, { name: "sha", isCard: true }, player, player))
								.forResult();
							if (!result || !result.targets || !result.targets.length) {
								return;
							}
							target = result.targets[0];
						}
						if (target.isIn() && player.isIn() && player.canUse(sha, target, void 0, true)) {
							await player.useCard({ card: sha, cards: [sha], targets: [target] });
						}
					}
				},
			},
		},
	},
	// ===== 威绥（3D17J003 马忠）——子代理实现、主代理合并 =====
	// 「连招技」= 原生引擎标签 comboSkill:true（get/index.js:817 加"连招技"分类），原生同构
	//   dcxiaoben（xianding.js:9655 伤害牌+非基本牌）、dczhuitao（xianding.js:18574 黑色牌+伤害牌）：
	//   连招对 =（前一半=上一张使用的牌，后一半=当前使用的牌），getLastUsed（dcjianying
	//   refresh.js:4357 原型），trigger.set(name,true) 防同牌复用；AI 配 mod.aiOrder（dcxiaoben 同款）。
	// 「连招技」概念由马忠子代理在 card/character 全库取证确认——回应"本体一定有"。
	threed_weisui: {
		audio: 2,
		comboSkill: true,
		locked: false,
		trigger: { player: "useCard" },
		filter(event, player) {
			// 连招后一半：当前使用的牌是非伤害牌（前一半=上一张，见下）
			if (get.is.damageCard(event.card)) {
				return false;
			}
			const evt = lib.skill.threed_weisui.getLastUsed(player, event);
			if (!evt || !evt.card || evt.threed_weisui) {
				return false;
			}
			// 连招前一半：上一张使用的牌是伤害牌
			if (!get.is.damageCard(evt.card)) {
				return false;
			}
			// 「展示手牌」需要有手牌
			return player.countCards("h") > 0;
		},
		async cost(event, trigger, player) {
			const counts = lib.skill.threed_weisui.getCounts(player);
			// 选项估值在 cost 里同步算好（AI 回调纯读，R28）；死选项不列出（dcwoheng 式）
			const opts = [];
			// 选项1：你的手牌区——依次执行至多 x1 次「移动场上一张牌」
			if (counts.x1 > 0 && player.canMoveCard()) {
				opts.push({
					key: "hand",
					val: 3.5 * counts.x1,
					text: `手牌区：依次执行至多${get.cnNumber(counts.x1)}次：移动场上一张牌`,
				});
			}
			// 选项2：弃牌堆——至多 x2 张【南蛮入侵】置牌堆底 + 一名角色回复等量体力
			if (counts.x2 > 0) {
				let bestEff = 0;
				let bestMissing = 0;
				game.players.forEach((current) => {
					const missing = Math.max(0, current.maxHp - current.hp);
					if (missing <= 0) {
						return;
					}
					const eff = get.recoverEffect(current, player, player);
					if (eff > bestEff) {
						bestEff = eff;
						bestMissing = missing;
					}
				});
				opts.push({
					key: "discard",
					val: Math.min(counts.x2, bestMissing) * bestEff,
					text: `弃牌堆：将至多${get.cnNumber(counts.x2)}张【南蛮入侵】置于牌堆底，令一名角色回复等量体力`,
				});
			}
			// 选项3：其他游戏内区域——摸 x3 张 + 将一张牌置于牌堆顶（后半只需一张手牌，恒可选）
			opts.push({
				key: "other",
				// 摸 X+1 张（描述定稿）：X 为其他区域内【南蛮入侵】张数，恒至少摸 1 张
				val: 4.5 * Math.max(1, counts.x3 + 1),
				text: `其他游戏内区域：摸${get.cnNumber(Math.max(1, counts.x3 + 1))}张牌，然后将一张牌置于牌堆顶`,
			});
			// 先选择是否发动与哪一项，确认后再展示手牌，避免取消时提前泄露手牌
			// ⚠️ 不要用 `dialogcontrol: true`：该模式把 controls 里的 "cancel2" 渲染成**选项文字**
			//    （content.js:7568-7587 逐条 add 成 popup 文本），取消就成了一个选项。
			//    不传 dialogcontrol 时走 `ui.create.control(event.controls)`（content.js:7614），
			//    "cancel2" 由引擎渲染成底部「取消」**按钮**——这是本扩呈现规范（同拜泪/砚斥）。
			const result = await player
				.chooseControl(opts.map((opt) => opt.text), "cancel2")
				.set("prompt", `${get.translation("threed_weisui")}：是否展示手牌并选择一项？（X为对应区域内【南蛮入侵】张数之和）`)
				.set("weisui_opts", opts)
				.set("ai", () => {
					const evt = get.event();
					let best = null;
					let bestVal = 0.1;
					for (const opt of evt.weisui_opts) {
						if (opt.val > bestVal) {
							bestVal = opt.val;
							best = opt;
						}
					}
					return best ? best.text : "cancel2";
				})
				.forResult();
			if (!result?.control || result.control == "cancel2") {
				return;
			}
			const chosen = opts.find((opt) => opt.text == result.control);
			if (!chosen) {
				return;
			}
			await player.showHandcards(`${get.translation("threed_weisui")}：展示手牌`);
			event.result = { bool: true, cost_data: { choice: chosen.key, x1: counts.x1, x2: counts.x2, x3: counts.x3 } };
		},
		async content(event, trigger, player) {
			// 本牌已作为连招后一半被消耗，不再充当前一半（dcxiaoben/dczhuitao 同款）
			trigger.set(event.name, true);
			const { choice, x1, x2, x3 } = event.cost_data;
			if (choice == "hand") {
				// 1.你的手牌区：依次执行至多 x1 次「移动场上一张牌」（至多=可随时停止，走蛟同款循环）
				for (let i = 0; i < x1; i++) {
					if (!player.isIn()) {
						return;
					}
					if (!player.canMoveCard()) {
						return;
					}
					const result = await player
						.moveCard({ prompt: `威绥：移动场上的一张牌（第${get.cnNumber(i + 1)}次，至多${get.cnNumber(x1)}次）` })
						.forResult();
					if (!result?.bool || !result?.card) {
						return;
					}
				}
			} else if (choice == "discard") {
				// 2.弃牌堆：将至多 x2 张【南蛮入侵】置于牌堆底，令一名角色回复等量体力
				const nanmans = Array.from(ui.discardPile.childNodes).filter((card) => card.name == "nanman");
				if (!nanmans.length) {
					return;
				}
				const result = await player
					.chooseCardButton(nanmans, `威绥：将至多${get.cnNumber(x2)}张【南蛮入侵】置于牌堆底`, true, [1, Math.min(x2, nanmans.length)])
					.set("ai", (button) => 1)
					.forResult();
				const cards = result?.links || [];
				if (!cards.length) {
					return;
				}
				await game.cardsGotoPile(cards);
				game.log(player, "将", cards, "置于牌堆底");
				const num = cards.length;
				const targetResult = await player
					.chooseTarget(`威绥：令一名角色回复${get.cnNumber(num)}点体力`, true)
					.set("ai", (target) => get.recoverEffect(target, player, player))
					.forResult();
				if (targetResult?.bool && targetResult.targets?.length) {
					await targetResult.targets[0].recover(num);
				}
			} else {
				// 3.其他游戏内区域：摸 X+1 张牌（描述定稿），然后将一张牌置于牌堆顶
				// X = 其他区域内【南蛮入侵】张数（x3 可能为 0 甚至负，钳到至少摸 1 张）
				await player.draw(Math.max(1, x3 + 1));
				if (player.countCards("he") > 0) {
					const result = await player
						.chooseCard("he", true, `威绥：选择一张牌置于牌堆顶`)
						.set("ai", (card) => 7 - get.value(card))
						.forResult();
					if (result?.cards?.length) {
						await player.lose(result.cards, ui.cardPile, "insert");
						game.log(player, "将", result.cards, "置于牌堆顶");
					}
				}
			}
		},
		// 连招前半就绪时，鼓励 AI 用出非伤害牌完成连招（dcxiaoben 同款）
		mod: {
			aiOrder(player, card, num) {
				if (typeof card === "object") {
					const evt = lib.skill.threed_weisui.getLastUsed(player);
					if (evt?.card && get.is.damageCard(evt.card) && !evt.threed_weisui && !get.is.damageCard(card) && player.countCards("h") > 0) {
						return num + 10;
					}
				}
			},
		},
		init(player, skill) {
			player.addSkill(`${skill}_mark`);
		},
		onremove(player, skill) {
			player.removeSkill(`${skill}_mark`);
		},
		// 上一张使用的牌（连招前一半）：dcjianying getLastUsed 原型（refresh.js:4357）
		getLastUsed(player, event) {
			const history = player.getAllHistory("useCard");
			let index;
			if (event) {
				index = history.indexOf(event) - 1;
			} else {
				index = history.length - 1;
			}
			if (index >= 0) {
				return history[index];
			}
			return false;
		},
		// X 的统计口径（filter/cost/content 同源读它）：
		// x1=你的手牌区；x2=弃牌堆；x3=其他游戏内区域（牌堆+处理区+全员 hejs−你的手牌）
		getCounts(player) {
			const inHand = player.getCards("h", (card) => card.name == "nanman");
			const inDiscard = Array.from(ui.discardPile.childNodes).filter((card) => card.name == "nanman");
			const others = [];
			if (ui.cardPile) {
				for (const card of ui.cardPile.childNodes) {
					if (card.name == "nanman") {
						others.push(card);
					}
				}
			}
			if (ui.ordering) {
				for (const card of ui.ordering.childNodes) {
					if (card.name == "nanman") {
						others.push(card);
					}
				}
			}
			game.players.forEach((current) => {
				others.addArray(current.getCards("hesj", (card) => card.name == "nanman"));
			});
			return {
				x1: inHand.length,
				x2: inDiscard.length,
				x3: others.length - inHand.length,
			};
		},
		subSkill: {
			mark: {
				// 连招进度 tip（dcxiaoben/dczhuitao _mark 同款）：上一张是伤害牌 → "威绥 可连击"
				charlotte: true,
				init(player, skill) {
					const evt = lib.skill.threed_weisui.getLastUsed(player);
					if (evt?.card && get.is.damageCard(evt.card) && !evt.threed_weisui) {
						player.addTip(skill, "威绥 可连击");
					}
				},
				onremove(player, skill) {
					player.removeTip(skill);
				},
				trigger: { player: ["useCard1", "useCardAfter"] },
				forced: true,
				popup: false,
				firstDo: true,
				async content(event, trigger, player) {
					if (event.triggername == "useCard1") {
						if (get.is.damageCard(trigger.card)) {
							player.addTip(event.name, "威绥 可连击");
						} else {
							player.removeTip(event.name);
						}
					} else if (trigger.threed_weisui) {
						player.removeTip(event.name);
					}
				},
			},
		},
	},
	// ===== 峙围（3D17J001 姜叙）——子代理实现、主代理合并 =====
	// 议事走引擎原生 chooseToDebate（player.js:2151 → content.js:1139-1280，jsrgchushi/jsrgshanzheng
	//   同款 callback；本包 chashui.js:9821 近对是两人比色特例，无可复用结构）。
	// 「你参与议事时展示至多X张同色手牌」= chooseToDebateBegin + 往 trigger.fixedResult 注入
	//   [player, card] 对（jsrgxiongbao jsrg.js:11685-11726 官方路径；不占 OL 名额、每张各计一票）。
	// 「出牌阶段共限X次」= usable 函数式（dczhifeng newjiang.js:784 同款）；inRange 对 from==to 恒 false
	//   天然排除自己。
	threed_zhiwei: {
		audio: 2,
		enable: "phaseUse",
		// 「出牌阶段共限X次」：X 为变量（攻击范围内包含你的角色数），usable 函数式（filterEnable 以
		// (skill, player) 调用并比对 get.skillCount，index.js:10636-10644）
		usable(skill, player) {
			return lib.skill.threed_zhiwei.getX(player);
		},
		filter(event, player) {
			return lib.skill.threed_zhiwei.getX(player) > 0 && game.hasPlayer((current) => current.countCards("h") > 0);
		},
		filterTarget(card, player, target) {
			// 参与议事须能展示手牌（引擎 chooseToDebate 也按 hasCards("h") 过滤，提前拦掉防空耗次数）
			return target.countCards("h") > 0;
		},
		selectTarget() {
			return [1, lib.skill.threed_zhiwei.getX(get.player())];
		},
		multitarget: true,
		async content(event, trigger, player) {
			const next = player.chooseToDebate(event.targets.slice()).set("callback", lib.skill.threed_zhiwei.debateCallback);
			await next;
		},
		// 议事红黑分支：event=debateCallback 事件（event.debateResult=议事结果副本），原生 jsrgshanzheng
		// callback 同款签名。议事牌不移动，仍在各参与者手牌里。
		async debateCallback(event, trigger, player) {
			const result = event.debateResult;
			if (!result || !result.bool || (result.opinion != "red" && result.opinion != "black")) {
				return;
			}
			// 各议事角色的议事牌（[target, card] 对，姜叙多张展示即多对）
			const map = new Map();
			for (const color of ["red", "black", "others"]) {
				const pairs = result[color];
				if (!Array.isArray(pairs)) {
					continue;
				}
				for (const pair of pairs) {
					if (!pair || !pair[0] || get.itemtype(pair[1]) != "card") {
						continue;
					}
					if (!map.has(pair[0])) {
						map.set(pair[0], []);
					}
					map.get(pair[0]).push(pair[1]);
				}
			}
			const targets = (result.targets || []).filter((current) => current && current.isIn());
			targets.sortBySeat();
			const colorText = result.opinion == "red" ? "红色" : "黑色";
			for (const target of targets) {
				if (!target.isIn()) {
					continue;
				}
				const cards = (map.get(target) || []).filter((card) => get.itemtype(card) == "card" && get.position(card, true) == "h");
				if (!cards.length) {
					continue;
				}
				if (result.opinion == "red") {
					const go = await target
						.chooseBool(`峙围：是否弃置${get.cnNumber(cards.length)}张议事牌，然后摸等量张牌？`)
						.set("zhiwei_cards", cards)
						.set("ai", () => cards.every((card) => get.value(card) <= 4.5))
						.forResult();
					if (go?.bool) {
						await target.discard(cards);
						// 「摸等量张牌」：按实际弃置的张数摸（旧代码 draw() 无参 = 只摸 1 张，用户实锤）
						if (target.isIn()) await target.draw(cards.length);
					}
				} else {
					// 「使用任意张议事牌，然后摸等量张牌」（描述定稿 2026-12）
					// ⚠️ 旧实现：while 循环里每轮重开 chooseToUse，且 `break` 只跳出**当轮**，
					//    外层 continue 到下一个 target 前还会把剩余议事牌再摆一遍 ⇒ 玩家点了取消
					//    之后又被要求使用剩下的牌（用户实锤）。同时旧代码每用一张各摸一张，
					//    与「摸等量张」不等价。
					// 新语义：**每人只有一次使用流程**——连续使用，一旦取消即结束该角色本流程；
					//    全部结束后按「实际使用的张数」一次性摸等量张。
					// 实现要点：单轮 chooseToUse 只能使用一张牌（selectCard 控制的是**素材**），
					//    所以仍需循环，但循环条件改成「玩家上一次是主动取消 ⇒ 退出整个流程」。
					let usedCount = 0;
					while (target.isIn()) {
						const hs = target.getCards("h").filter((card) => cards.includes(card) && target.hasUseTarget(card));
						if (!hs.length) {
							break;
						}
						const useResult = await target
							.chooseToUse({
								prompt: `峙围：是否使用一张议事牌（至多${get.cnNumber(hs.length)}张，使用后摸等量张牌）？`,
								// ⚠️ filterCard 会被引擎在**任意时机**调用（如 hasUsableCard 预检链：
								//    card/zhulu.js 的 filterTrigger → player.hasUsableCard → 本函数），
								//    此时 _status.event 不是本 chooseToUse 事件 ⇒ get.event().zhiwei_useCards
								//    为 undefined ⇒ `.includes` 抛 TypeError 打断整条触发链。
								//    所以必须：① 从事件自身/父链取候选表；② 无上下文时安全返回 false。
								filterCard(card, player2, event2) {
									const evt = event2 || get.event();
									const list = evt?.zhiwei_useCards || (typeof evt?.getParent === "function" ? evt.getParent()?.zhiwei_useCards : null);
									if (!Array.isArray(list)) return false;
									return list.includes(card);
								},
							})
							.set("zhiwei_useCards", hs)
							.forResult();
						// 取消 ⇒ 结束本角色整个使用流程（不再重开，剩余议事牌不再提示）
						if (!useResult || !useResult.bool) {
							break;
						}
						usedCount++;
					}
					// 摸等量张（一次性），替代旧的「每用一张摸一张」
					if (usedCount > 0 && target.isIn()) {
						await target.draw(usedCount);
					}
				}
			}
		},
		// 同源原则：峙围的 X 唯一计出口，usable/filterTarget/selectTarget/dynamicTranslate/展示子技全读它
		getX(player) {
			// inRange 方向：from.inRange(to)=「to 在 from 攻击范围内」；from==to 恒 false，天然排除自己
			return game.countPlayer((current) => current.inRange(player));
		},
		ai: {
			order: 7,
			result: {
				target(player2, target) {
					if (target == player2) {
						return 1;
					}
					return get.attitude(player2, target) > 0 ? 1 : -1;
				},
			},
		},
		group: ["threed_zhiwei_show"],
		subSkill: {
			show: {
				audio: "threed_zhiwei",
				// 「你参与议事时」：任何议事（含他人发起）先于选牌 OL 派发 chooseToDebateBegin
				// （gameEvent.js:227-229 自动 Begin），jsrgxiongbao 同款把预展示牌注入 fixedResult
				trigger: { global: "chooseToDebateBegin" },
				filter(event, player) {
					if (!event.list || !event.list.includes(player)) {
						return false;
					}
					if (Array.isArray(event.fixedResult) && event.fixedResult.some((i) => i[0] == player)) {
						return false;
					}
					if (player.countCards("h") < 1) {
						return false;
					}
					return lib.skill.threed_zhiwei.getX(player) > 0;
				},
				// cost 承载可选发动（R8/R10）：chooseCard 非强制，取消即不展示、继续走原生 OL 选牌
				async cost(event, trigger, player) {
					const x = lib.skill.threed_zhiwei.getX(player);
					const result = await player
						.chooseCard({
							position: "h",
							selectCard: [1, x],
							prompt: `峙围：你可以展示至多${x}张同色手牌参与本次议事（每张各计一票）`,
							filterCard(card, player2) {
								if (!ui.selected.cards.length) {
									return true;
								}
								return get.color(card, player2) == get.color(ui.selected.cards[0], player2);
							},
							ai(card) {
								// 展示本身无损失（后续弃置/使用均可取消），尽量多凑低价值同色牌抬票数
								const current = get.player();
								let val = 9 - get.value(card);
								if (ui.selected.cards.length) {
									val += ui.selected.cards.length;
								} else {
									const hs = current.getCards("h");
									const reds = hs.filter((h) => get.color(h, current) == "red").length;
									const blacks = hs.filter((h) => get.color(h, current) == "black").length;
									val += Math.max(reds, blacks) * 0.2;
								}
								return val;
							},
						})
						// ⚠️ 必须开 complexCard（坑-清单 P60）：filterCard 里读了 ui.selected.cards 做
						//    「同色」约束，但 complexCard **没有默认值** ⇒ 引擎只在空选择时算一次可选项、
						//    之后原样复用（game/index.js:6903-6915 + check.js:21-40）
						//    ⇒ 选了第一张红色后，黑色牌仍然能点（用户实锤：实际能选不同颜色）。
						.set("complexCard", true)
						.forResult();
					event.result = result;
				},
				async content(event, trigger, player) {
					if (!Array.isArray(trigger.fixedResult)) {
						trigger.fixedResult = [];
					}
					for (const card of event.cards) {
						trigger.fixedResult.push([player, card]);
					}
				},
			},
		},
	},
	// ===== 恪义（3D17J001 姜叙）——子代理实现、主代理合并 =====
	// 强制视为三层（强制视为类 §二/§三 + 印牌标准 §9.3）：双封锁原牌名（含濒死求桃窗 cardSavable）+
	//   二选名转化窗（火宴式 chooseButton）+ playerEnabled 目标解锁/自指决斗改写。
	// 「最后一张手牌」= 手牌数恰为 1（isActive）；打出/响应不受限（不写 cardRespondable）。
	// 转化牌识别：viewAs.storage:{threed_keyi_view:true}（dczhifeng 同款，VCard 复制 storage）。
	threed_keyi: {
		audio: 2,
		forced: true,
		locked: true,
		mod: {
			// ① 封锁原牌名（使用链）+ 解锁【桃】enable 体力门：cardEnabled 链在 enable 存在时先查 mod
			//   （index.js:10780-10787），tao 返回 true 即绕过 isDamaged 门（满体力也能给别人用）
			cardEnabled(card, player) {
				const name = get.name(card);
				if (card.storage && card.storage.threed_keyi_view) {
					// 本技转化牌：桃解锁体力门；无中生有/决斗走原链
					if (name == "tao") {
						return true;
					}
					return;
				}
				if (!lib.skill.threed_keyi.isActive(player)) {
					return;
				}
				if (name == "tao") {
					// 最后一张手牌当【桃】（含天然桃）：解锁 enable 体力门
					return true;
				}
				if (name == "wuzhong") {
					return;
				}
				// 其余原牌名封锁（仅「使用」链；打出/响应不受限，不写 cardRespondable）
				if (lib.skill.threed_keyi.isLastHandCard(card, player)) {
					return false;
				}
				return;
			},
			// ② 濒死求桃窗独立链（漏掉则濒死时仍能按原牌名求桃）：只放行桃，其余封锁
			cardSavable(card, player) {
				const name = get.name(card);
				if (card.storage && card.storage.threed_keyi_view) {
					if (name == "tao") {
						return;
					}
					return false;
				}
				if (!lib.skill.threed_keyi.isActive(player)) {
					return;
				}
				if (name == "tao") {
					return;
				}
				if (lib.skill.threed_keyi.isLastHandCard(card, player)) {
					return false;
				}
				return;
			},
			// ③ 目标解锁「对任意角色」
			//   描述：「…对任意角色使用；若目标为你，前句对应牌名于你的出牌阶段内改为【决斗】」
			//   ⇒ 「目标为你」只是**改名条件**：对自己用过一次后该牌名改写为【决斗】；
			//     改名后的【决斗】与普通决斗一样，可指定**任意其他角色**（不能自指，由牌自身规则决定）。
			playerEnabled(card, player, target) {
				const name = get.name(card);
				const converted = card.storage && card.storage.threed_keyi_view;
				if (name == "juedou") {
					// 转化出的【决斗】= 普通决斗：**不覆盖**牌自身目标规则（决斗 filterTarget 要求
					// target != player），返回 undefined 让它走原链——否则 return true 会短路，
					// 决斗连自己都能选（错误）。
					return;
				}
				if (name != "wuzhong" && name != "tao") {
					return;
				}
				if (!converted && !lib.skill.threed_keyi.isLastHandCard(card, player)) {
					return;
				}
				// 【桃】：任意**已受伤**角色（含自己）——桃的回血对满体力角色无意义，
				//   原牌 filterTarget 是 `target === player && target.isDamaged()`（card/standard.js:540-545），
				//   这里返回布尔会短路牌自身规则（index.js:11391-11394），所以两处限制都要一并改写：
				//   放开「只能对自己」、保留「必须已受伤」。同源：nameUsable / backup.filterTarget。
				if (name == "tao") {
					return target.isDamaged();
				}
				// 【无中生有】：任意角色（含自己）
				return true;
			},
		},
		// 动态描述：引擎**只读 lib.dynamicTranslate[name]**（get/index.js:3852-3853、
		// ui/click/index.js:2968-2969），技能对象上的 dynamicTranslate 字段不会被消费
		// ——所以这里不写字段，实现在文件末尾 lib.dynamicTranslate.threed_keyi。
		// —— 转化窗：素材 = 最后一张手牌（自动全选，不弹选牌窗）——
		//   enable 仍用 chooseToUse：点技能按钮 → 选牌名（只剩一个时自动跳过）→ 直接进入目标选择；
		//   素材用 selectCard:-1 自动全选「最后一张手牌」，不弹选牌窗。
		enable: "chooseToUse",
		// 素材 = 最后一张手牌（自动全选，不弹选牌窗）；selectCard:-1 时引擎把 filterCard 为真的
		// 牌自动加入 uiSelected（check.js:57-60），所以这里必须放行那张牌，否则底牌为空。
		filterCard(card, player) {
			return lib.skill.threed_keyi.isLastHandCard(card, player);
		},
		selectCard: -1,
		position: "h",
		// ⚠️ 这里**不再写 filter**：下面（chooseButton 之后）的同名 filter 才是生效的那个，
		//   同对象里写两套 filter 只有后者生效（坑-清单 R2），旧的恒 true 版本已删除。
		chooseButton: {
			// 描述定稿：「你的最后一张手牌仅能当【无中生有】或【桃】对任意角色使用；
			//   若目标为你，前句对应牌名于你的出牌阶段内改为【决斗】。」
			// ⇒ 这是**记忆性状态**：某个牌名一旦被你「对自己」用过一次，此后该牌名在出牌阶段内
			//   就变成【决斗】（列表项本身变成决斗），而不是当次使用临时换名。
			//   状态存 player.storage.threed_keyi_selfUsed = { wuzhong: true, tao: true }。
			dialog(event, player) {
				const used = lib.skill.threed_keyi.getSelfUsed(player);
				const inPhase = event.type == "phase";
				const list = [];
				for (const base of ["wuzhong", "tao"]) {
					// 出牌阶段内且该牌名已被「对自己」用过 ⇒ 这一项显示为【决斗】
					const showName = inPhase && used[base] ? "juedou" : base;
					// 可用性检查：该牌名此刻没有任何合法目标就不列进列表
					//   （旧实现用 event.filterCard 过滤，但那是本技「最后一张手牌」的素材过滤，
					//    对虚拟牌恒 false ⇒ 永远退回全量列表，等于没筛，用户实锤）
					if (!lib.skill.threed_keyi.nameUsable(player, showName)) {
						continue;
					}
					list.push([get.type(base) == "basic" ? "基本" : "锦囊", "", showName, "", base]);
				}
				const dialog = ui.create.dialog("恪义：将最后一张手牌当作", [list, "vcard"], "hidden");
				// 只剩一个牌名 ⇒ 跳过选择环节：dialog.direct 会被 chooseToUse 转成 chooseButton 的
				//   direct（content.js:4728-4731），唯一按钮直接选中（content.js:6874
				//   `event.direct && num == selectButton[0]`），直接进目标选择。
				if (list.length === 1) {
					dialog.direct = true;
				}
				return dialog;
			},
			filter(button, player) {
				const evt = get.event().getParent();
				const name = button.link[2];
				// 【决斗】只在出牌阶段内出现（状态已由 dialog 决定，这里兜底）
				if (name == "juedou" && evt.type != "phase") return false;
				return true;
			},
			check(button) {
				const name = button.link[2];
				return get.player().getUseValue(get.autoViewAs({ name, isCard: true, storage: { threed_keyi_view: true } }), null, true);
			},
			backup(links, player) {
				const showName = links[0][2];
				// base = 原始牌名（wuzhong/tao）；showName 可能已被状态改写成 juedou
				const base = links[0][4] || showName;
				return {
					audio: "threed_keyi",
					// 「最后一张手牌」= 唯一那张，**必须作为底牌消耗**：
					//   selectCard:-1 让引擎走「全选」分支（check.js:57-60）——filterCard 返回 true 的牌
					//   会被自动加入 uiSelected ⇒ 成为 useCard 的底牌（player.js:7359 传 result.cards）。
					//   ⚠️ 若写成 filterCard:()=>false，一张都不选 ⇒ 底牌为空 ⇒ 转化牌退化成虚拟牌、
					//      手牌不被消耗（用户实锤）。所以这里必须放行「最后一张手牌」。
					filterCard(card, player2) {
						return lib.skill.threed_keyi.isLastHandCard(card, player2);
					},
					selectCard: -1,
					position: "h",
					viewAs: { name: showName, isCard: true, storage: { threed_keyi_view: true, threed_keyi_base: base } },
					// 让玩家选目标（桃/无中默认 selectTarget:-1 会自动圈选，不弹目标窗）
					selectTarget: 1,
					filterTarget(card, player2, target) {
						if (!target || target.removed) return false;
						if (target.isDead() || target.isOut()) return false;
						// 「若目标为你，前句对应牌名…改为【决斗】」——「目标为你」只是**改名条件**；
						// 改名之后它就是一张普通【决斗】，可指定**任意其他角色**为目标
						// （旧实现写成 target===player2 把决斗锁成自指，用户实锤错误）。
						if (showName === "juedou") {
							// 普通决斗规则（card/standard.js:1994-1996）：只要求 target !== player
							return target !== player2;
						}
						// 【桃】任意**已受伤**角色（含自己）：满体力角色不是合法目标
						//   （与 mod.playerEnabled / nameUsable 同源）
						if (showName === "tao") {
							return target.isDamaged();
						}
						// 【无中生有】：任意角色（含自己）
						return true;
					},
					async precontent(event, trigger, player2) {
						// 记账：本次是否「对自己」使用了该牌名（base），供后续在出牌阶段内改判为决斗。
						// event.result 是重开窗的 result（含 targets）；取不到就退回 ui.selected.targets。
						const targets = (event.result && Array.isArray(event.result.targets) && event.result.targets) || ui.selected.targets || [];
						if (targets.includes(player2)) {
							lib.skill.threed_keyi.setSelfUsed(player2, base);
						}
					},
					check(card) {
						return 1;
					},
					popname: true,
				};
			},
			prompt(links) {
				return "恪义：将你的最后一张手牌当作【" + get.translation(links[0][2]) + "】使用";
			},
		},
		filter(event, player) {
			// backup 重入豁免（qizheng 同款）：选完牌名后窗内 filterCard 已切到素材过滤
			if (event.skill == "threed_keyi" || event._skill == "threed_keyi" || event.skill == "threed_keyi_backup" || event.buttoned == "threed_keyi") {
				return player.countCards("h") > 0;
			}
			if (player.countCards("h") != 1) {
				return false;
			}
			// 候选名与 dialog 同源：出牌阶段内、已被「对自己」用过的牌名 ⇒ 该项是【决斗】
			const used = lib.skill.threed_keyi.getSelfUsed(player);
			const inPhase = event.type == "phase";
			const names = [];
			for (const base of ["wuzhong", "tao"]) {
				names.push(inPhase && used[base] ? "juedou" : base);
			}
			// 至少有一个牌名此刻有合法目标（与 dialog / playerEnabled 同源）
			return names.some((name) => lib.skill.threed_keyi.nameUsable(player, name));
		},
		// 响应窗/宿主窗预检（强制视为类 §四）：只放行两个常驻转化名——【决斗】是出牌阶段内的
		//   改名产物，不进 hiddenCard（否则「对其使用一张决斗」类宿主窗会被错误聚合）
		hiddenCard(player, name) {
			if (name != "wuzhong" && name != "tao") {
				return false;
			}
			// 【桃】没有任何合法目标（全员满体力）时不能当桃用（与 nameUsable 同源）
			if (name == "tao" && !lib.skill.threed_keyi.nameUsable(player, "tao")) {
				return false;
			}
			return player.countCards("h") == 1;
		},
		ai: {
			order: 8,
			result: { player: 1 },
		},
		// 技能移除/角色离场时清掉记忆状态（storage 生命周期，AGENTS §4.5）
		onremove(player) {
			if (player?.storage) delete player.storage.threed_keyi_selfUsed;
		},
		// —— 辅助（挂 lib.skill 供重编译后的回调读取）——
		isActive(player) {
			// 「你的最后一张手牌」：手牌数恰为 1
			return player.countCards("h") == 1;
		},
		// 「若目标为你，前句对应牌名于你的出牌阶段内改为【决斗】」的记忆状态：
		//   storage.threed_keyi_selfUsed = { wuzhong: true, tao: true }
		//   某牌名一旦被「对自己」用过一次，此后该牌名在出牌阶段内显示/使用为【决斗】。
		//   这是**持久状态**（不随回合清除），与描述「前句对应牌名…改为决斗」的改写语义一致。
		getSelfUsed(player) {
			const s = player?.storage?.threed_keyi_selfUsed;
			return s && typeof s === "object" ? s : {};
		},
		setSelfUsed(player, base) {
			if (!player || !base) return;
			if (!player.storage) player.storage = {};
			if (!player.storage.threed_keyi_selfUsed || typeof player.storage.threed_keyi_selfUsed !== "object") {
				player.storage.threed_keyi_selfUsed = {};
			}
			player.storage.threed_keyi_selfUsed[base] = true;
			// 同步 mark / 面板（若有）
			if (typeof player.markSkill === "function" && player.hasSkill("threed_keyi")) player.markSkill("threed_keyi");
		},
		isLastHandCard(card, player) {
			if (!card || !player) {
				return false;
			}
			const hs = player.getCards("h");
			if (hs.length != 1) {
				return false;
			}
			if (card == hs[0]) {
				return true;
			}
			// 虚拟牌带底牌（转化牌 cards=[素材]）
			return Array.isArray(card.cards) && card.cards.includes(hs[0]);
		},
		// 牌名可用性：该牌名此刻是否**至少有一个合法目标**。
		// 同源（AGENTS §6）：dialog 的列表项、技能 filter 的按钮可见性、backup.filterTarget、
		//   mod.playerEnabled 全部读这一个函数，避免「列表里能选、选完没目标」的漂移。
		nameUsable(player, showName) {
			if (!player || !player.isIn()) {
				return false;
			}
			// 【桃】只能对已受伤角色使用（card/standard.js:540-545 filterTarget/modTarget 同判据）；
			//   全员满体力 ⇒ 桃没有任何合法目标 ⇒ 不该出现在牌名列表里。
			if (showName == "tao") {
				return game.hasPlayer((current) => current.isIn() && current.isDamaged());
			}
			// 【决斗】须有另一名在座角色（card/standard.js:1994-1996 target !== player）
			if (showName == "juedou") {
				return game.hasPlayer((current) => current.isIn() && current !== player);
			}
			// 【无中生有】摸牌目标无门槛
			return true;
		},
		// 「于你的出牌阶段内」：沿事件链找最近的使用窗判定——出牌阶段窗 type=="phase"
		// （content.js:4474），濒死求桃窗 type=="dying"（content.js:72）恒不算；无 type 的宿主窗
		// 继承外层语境；落到 phaseUse（自己回合的出牌阶段链）也算
		inPhaseUse(player) {
			let evt = get.event();
			for (let i = 0; evt && evt.name && i < 16; i++) {
				if (evt.name == "chooseToUse") {
					if (evt.type == "phase") {
						return evt.player == player;
					}
					if (evt.type == "dying") {
						return false;
					}
					evt = evt.parent;
					continue;
				}
				if (evt.name == "phaseUse") {
					return evt.player == player;
				}
				evt = evt.parent;
			}
			return false;
		},
	},
	// === 理棼/揆势（3D17J002 焦彝）===
	// 描述：理棼——轮次开始时，你可以令自己与一名其他角色于此轮内获得“急攻”；轮次结束时，若你与其于本轮在是否发动
	//   “急攻”的选择上一致/不一致，你观看其手牌并获得或交给其一张牌/对其造成1点伤害。
	//   揆势——每回合限一次，若拥有衍生技“急攻”的其他角色于上轮内未造成/造成过伤害，你可以将最后一张手牌当【金蝉脱壳】/【洞烛先机】使用。
	// 取证：
	//   · 【金蝉脱壳】= jinchan（card/sp.js:7，card content 读 event.getParent(3)._trigger 上的 jinchan 旗标后才中和原牌并摸二）——
	//     揆势金蝉分支完全镜像原生 g_jinchan（card/sp.js:566，含 event.getParent()?.directHit 原样过滤）：在宿主 useCard 事件挂
	//     trigger.jinchan 旗标，并隔一层执行器事件（game.createEvent 第三参显式指父，getParent(3) 才落在本技能事件上），
	//     直连 useCard 会差一层导致只有摸二、不中和；respondTo 同步在 useCard 上。
	//   · 【洞烛先机】= dongzhuxianji（card/yingbian.js:160，enable:true 的 toself 普通锦囊），印牌类标准 §2「触发+写死」骨架。
	//   · 「上轮内」= hasRoundHistory(key, filter, 1)（player.js:11831，按 actionHistory 的轮分页，原生 bingshi/huicui 在用）。
	//   · 「每回合限一次」= usable:1，触发技走 triggerSkill 桶、cost 确认后才计数，两个分支窗口共享同一计数。
	//   · 「急攻」= 复制原生袁谭同名技（character/yijiang.js:7382，jigong2 = maxHandcardBase 绝对基数），cost 记录“是否发动”
	//     选择供理棼轮末比对（未询问视为“不发动”）。
	threed_lingfen: {
		trigger: { global: "roundStart" },
		filter(event, player) {
			return player.isIn() && game.hasPlayer((current) => current !== player && current.isIn());
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseTarget(`理棼：选择一名其他角色，你与其于此轮内获得“急攻”`, (card, p, target) => target !== p && target.isIn())
				.set("ai", (target) => {
					// 交给敌对角色：不一致可造成伤害、一致可观看并拆牌，收益稳定为正；交给友方要承担“不一致”的伤害风险，AI 不主动选
					const p = get.player();
					return get.attitude(p, target) < 0 ? 2 + Math.random() : 0;
				})
				.forResult();
			event.result = result;
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target || !target.isIn()) {
				return;
			}
			// 清掉上一轮残留，再记录本轮配对与轮号（轮末比对只认本轮戳记）
			delete player.storage.threed_lingfen_partner;
			delete player.storage.threed_lingfen_round;
			delete player.storage.threed_jigong_choice;
			delete target.storage.threed_jigong_choice;
			player.storage.threed_lingfen_partner = target;
			player.storage.threed_lingfen_round = game.roundNumber;
			// 探针要判「本轮仍在配对窗口内」，双方都记一份轮号
			target.storage.threed_lingfen_round = game.roundNumber;
			// 直接授予原生技能「急攻」jigong（不复制实现），另挂探针记录本轮是否发动
			player.addTempSkill("jigong", "roundEnd");
			target.addTempSkill("jigong", "roundEnd");
			player.addTempSkill("threed_jigong_probe", "roundEnd");
			target.addTempSkill("threed_jigong_probe", "roundEnd");
		},
		group: ["threed_lingfen_lingfen_end"],
		subSkill: {
			lingfen_end: {
				trigger: { global: "roundEnd" },
				forced: true,
				filter(event, player) {
					if (!player.isIn()) {
						return false;
					}
					// 只结算“本轮 granted”的配对；配对对象中途死亡则本轮不结算
					if (player.storage.threed_lingfen_round !== game.roundNumber) {
						return false;
					}
					const target = player.storage.threed_lingfen_partner;
					if (!target || !target.isIn()) {
						return false;
					}
					// “是否发动急攻”的选择：询问时记录，未询问视为“不发动”（false）
					const mine = player.storage.threed_jigong_choice === true;
					const theirs = target.storage.threed_jigong_choice === true;
					if (mine === theirs) {
						// 一致：观看其手牌并获得或交给其一张牌，至少一方须有牌
						return target.countCards("he") > 0 || player.countCards("he") > 0;
					}
					// 不一致：对其造成1点伤害
					return true;
				},
				async content(event, trigger, player) {
					const target = player.storage.threed_lingfen_partner;
					const mine = player.storage.threed_jigong_choice === true;
					const theirs = target.storage.threed_jigong_choice === true;
					// 先取值再清理，避免残留数据污染下一轮
					delete player.storage.threed_lingfen_partner;
					delete player.storage.threed_lingfen_round;
					delete target.storage.threed_lingfen_round;
					delete player.storage.threed_jigong_choice;
					delete target.storage.threed_jigong_choice;
					if (mine === theirs) {
						const canGain = target.countCards("he") > 0;
						const canGive = player.countCards("he") > 0;
						if (!canGain && !canGive) {
							return;
						}
						// 观看其手牌（有手牌才看）
						if (target.countCards("h") > 0) {
							await player.viewHandcards(target);
						}
						let gain = canGain && !canGive;
						if (canGain && canGive) {
							const choice = await player
								.chooseControl([
									`获得${get.translation(target)}的一张牌`,
									`交给${get.translation(target)}一张牌`,
								])
								.set("dialogcontrol", true)
								.set("ai", () => (get.attitude(player, target) <= 0 ? 0 : 1))
								.forResult();
							gain = choice?.index === 0;
						}
						if (gain) {
							await player.gainPlayerCard(target, "visible", "he", true);
						} else {
							const give = await player.chooseCard("he", true, `理棼：交给${get.translation(target)}一张牌`).forResult();
							if (give.cards?.length) {
								await player.give(give.cards, target);
							}
						}
					} else {
						await target.damage(1, player, "nocard");
					}
				},
			},
		},
	},
	threed_kuishi: {
		trigger: { target: "useCardToBefore" },
		filter(event, player) {
			if (player.hasSkill("threed_kuishi_used") || player.countCards("h") !== 1) {
				return false;
			}
			// 金蝉脱壳分支：开窗条件与原生 g_jinchan（card/sp.js:566）逐条一致
			if (event.player === player) {
				return false;
			}
			if (event.getParent()?.directHit?.includes(player)) {
				return false;
			}
			// 存在“上轮内未造成伤害”的其他“急攻”持有者（与标记同源，AGENTS §6）
			return lib.skill.threed_kuishi.canPrint(player, "jinchan");
		},
		async cost(event, trigger, player) {
			if (player.countCards("h") !== 1) {
				event.result = { bool: false };
				return;
			}
			const result = await player
				.chooseBool(`揆势：是否将最后一张手牌当【金蝉脱壳】使用？`)
				.set("ai", () => {
					return -get.effect(player, trigger.card, trigger.player, player) > 0;
				})
				.forResult();
			event.result = result;
		},
		async content(event, trigger, player) {
			const hs = player.getCards("h");
			if (hs.length !== 1) {
				return;
			}
			player.addTempSkill("threed_kuishi_used");
			const vcard = get.autoViewAs({ name: "jinchan", isCard: true }, hs);
			trigger.jinchan = true;
			const executor = game.createEvent("threed_kuishi_use", false, event);
			executor.player = player;
			executor.vcard = vcard;
			executor.hs = hs;
			executor.hostTrigger = trigger;
			executor.setContent(async (event2, trigger2, player2) => {
				const next = player2.useCard(event2.vcard, [], event2.hs.slice(0));
				next.set("respondTo", [event2.hostTrigger.player, event2.hostTrigger.card]);
				await next;
			});
			await executor;
			delete trigger.jinchan;
		},
		group: ["threed_kuishi_dongzhu", "threed_kuishi_mark"],
		// —— 呈现：本轮能印哪张牌（洞烛先机 / 金蝉脱壳）——
		// 描述的两个分支只由「拥有“急攻”的其他角色于上轮内是否造成过伤害」决定，一轮之内不变。
		// mark 正面的文字来自 lib.translate[`${id}_bg`]，是 init 时按 marktext 写死的静态值
		// （game/index.js:8304-8306 / 8251-8253），所以用**两个标记载体**分别代表两张牌：
		// 条件成立才挂上，两个都成立就两个都挂（描述允许同时成立）。
		canPrint(player, branch) {
			if (!player || !player.isIn()) {
				return false;
			}
			return game.hasPlayer(
				(current) =>
					current !== player &&
					current.isIn() &&
					current.hasSkill("jigong") &&
					(branch == "dongzhu" ? current.hasRoundHistory("sourceDamage", null, 1) : !current.hasRoundHistory("sourceDamage", null, 1))
			);
		},
		// 按 canPrint 的结果挂/摘两个标记（轮次边界与死亡时重算）
		refreshMark(player) {
			if (!player || !player.isIn()) {
				return;
			}
			const skill = lib.skill.threed_kuishi;
			if (skill.canPrint(player, "dongzhu")) {
				player.markSkill("threed_kuishi_mark_dongzhu");
			} else {
				player.unmarkSkill("threed_kuishi_mark_dongzhu");
			}
			if (skill.canPrint(player, "jinchan")) {
				player.markSkill("threed_kuishi_mark_jinchan");
			} else {
				player.unmarkSkill("threed_kuishi_mark_jinchan");
			}
		},
		// 技能被移除时摘掉两个标记（标记不归 storage 管，引擎不会自动清）
		onremove(player) {
			if (!player) {
				return;
			}
			player.unmarkSkill("threed_kuishi_mark_dongzhu");
			player.unmarkSkill("threed_kuishi_mark_jinchan");
		},
		subSkill: {
			used: { charlotte: true },
			// 标记载体（不挂到角色身上，只由 refreshMark 直接 markSkill）
			mark_dongzhu: {
				charlotte: true,
				mark: true,
				marktext: "烛",
				intro: {
					name: "揆势·洞烛先机",
					content: "本轮你可以将最后一张手牌当【洞烛先机】使用。<br>（条件：拥有“急攻”的其他角色于上轮内造成过伤害）",
				},
			},
			mark_jinchan: {
				charlotte: true,
				mark: true,
				marktext: "蝉",
				intro: {
					name: "揆势·金蝉脱壳",
					content: "本轮你可以将最后一张手牌当【金蝉脱壳】使用。<br>（条件：拥有“急攻”的其他角色于上轮内未造成伤害）",
				},
			},
			// 刷新器：轮次边界重算。priority -1 ⇒ 优先级 -99，排在理棼（priority 0）授予“急攻”
			//   之后执行（触发按 priority 降序，gameEvent.js:385），所以能看见本轮新挂上的急攻。
			mark: {
				charlotte: true,
				silent: true,
				priority: -1,
				trigger: { global: ["roundStart", "roundEnd", "dieAfter"] },
				filter(event, player) {
					return player.isIn();
				},
				content(event, trigger, player) {
					lib.skill.threed_kuishi.refreshMark(player);
				},
			},
			dongzhu: {
				enable: "phaseUse",
				filter(event, player) {
					if (player.hasSkill("threed_kuishi_used") || player.countCards("h") !== 1) {
						return false;
					}
					// 与标记同源（AGENTS §6）：标记说能印，这里就一定能点
					return lib.skill.threed_kuishi.canPrint(player, "dongzhu");
				},
				filterCard: true,
				selectCard: 1,
				position: "h",
				viewAs: { name: "dongzhuxianji", isCard: true },
				prompt: "揆势：将最后一张手牌当【洞烛先机】使用",
				async precontent(event, trigger, player) {
					player.addTempSkill("threed_kuishi_used");
				},
				ai: {
					order: 6,
				},
			},
		},
	},
	// 理棼的「是否发动过急攻」探针：不实现急攻本体，只监听原生 jigong 技能事件。
	// ⚠️ 触发名必须是 `jigongBegin`，**不能是裸 "jigong"**：
	//   引擎给每个事件触发的名字一律是 `事件名 + Before/Begin/End/After`（gameEvent.js:213-219
	//   `this.trigger(this.name + trigger2)`，_triggered 0→Before、1→Begin，见 :226-229），
	//   技能事件（content.js:3741 `createEvent(event.skill)`）走的是同一套 loop，所以裸 "jigong"
	//   永远不会被触发；裸名只在 content 是 `emptyEvent` 时才触发（content.js:11
	//   `event.trigger(event.name)`）。
	//   ⇒ 旧写法 `global: "jigong"` 永不命中，两边都读成 false ⇒ 轮末恒判「一致」，
	//     描述里的「不一致则造成1点伤害」永远走不到（用户实锤）。
	//   急攻事件只在玩家**确认发动**之后才创建（content.js:3699 判 result.bool 后才 createEvent），
	//   所以 Begin 一响就等于「这一轮他真的发动过急攻」。
	threed_jigong_probe: {
		charlotte: true,
		forced: true,
		silent: true,
		popup: false,
		trigger: { global: "jigongBegin" },
		filter(event, player) {
			// 只认「自己是否发动」，且本轮仍处于理棼配对窗口内
			return event.player === player && player.storage.threed_lingfen_round === game.roundNumber;
		},
		async content(event, trigger, player) {
			player.storage.threed_jigong_choice = true;
		},
	},
	// === 推己/复定（3D17J004 李恢）===
	// 描述：推己——出牌阶段结束时，你可以视为使用【推心置腹】/【树上开花】且你可以额外交出/弃置任意张牌；
	//   该牌结算后，若你的手牌数不大于体力上限，你回复1点体力。
	//   复定——每回合限一次，你可以将手牌数调整至1以视为使用【杀】或【闪】，然后令一名手牌数多于你的角色获得并
	//   展示你的所有手牌；若均为【杀】或【闪】，你可以获得至多两名除其之外的角色各一张牌。
	// 取证：
	//   · 【推心置腹】= tuixinzhifu（card/yongjian.js:123，距离1+其区域内有可获得牌；jsrg.js:3966 刘永丹心为"视为使用"先例）；
	//     【树上开花】= kaihua（card/zhulu.js:191，toself 锦囊，弃1-2摸等量、弃装备多摸1）。
	//   · 斜杠配对：推心置腹→额外交出、树上开花→额外弃置。两者都做成**合并**：
	//     额外动作不是独立询问，而是把原生那一步的**数量上限**放开：
	//       【树上开花】原生「弃置一至两张牌」→ 放开成「一至任意张」，摸牌仍走原生公式
	//         （弃置张数 + 有装备牌则多摸1）。见 subSkill.kaihua。
	//       【推心置腹】原生「恰好交还 num 张」→ 放开成「num 至任意张」，额外交出的牌一并交给同一目标。
	//         见 subSkill.tuix。
	//     实现方式照 3D董白·织乱（threed_zhi_luan_effect，本文件 :3632）改借刀杀人的套路：
	//       **钩原生结算里的内层事件**（chooseToDiscardBegin / chooseToGiveBegin），只改那一步的
	//       selectCard，不重写牌的 content、也不改 useCard ⇒ 无懈可击窗口照旧（它在 useCard 的步骤里，
	//       早于牌的效果事件）。
	//     ⚠️ 旧实现把额外动作放在 useCard **之前**（树上开花要弃的牌被吞光 ⇒ 原生 content 第一行
	//       `if (!target.hasCards("he")) return;` 直接返回，一张都摸不到，用户实锤），或**之后**做成
	//       独立询问（不参与牌自身的数量结算），都不对。
	//   · 复定骨架= 原生娴婉 xianwan（character/yingbian.js:1700：enable:"chooseToUse"+静态 viewAs+filterCard:()=>false+
	//     selectCard:-1+precontent 前置动作）与蝶舞 nsdiewu（character/diy.js:4025：sha/shan 双子技 viewAsFilter）合体；
	//     杀→闪/借刀窗口均为 chooseToUse 型（响应与抵消.md §一），决斗/南蛮/万箭为打出型、enable 只写 chooseToUse 天然排除。
	//   · "每回合限一次"= threed_fuding_used 临时技 addTempSkill("roundEnd")（precontent 确认后计数，R8），两个窗口共享；
	//     引擎 addSkill 对未注册 id 直接 return（player.js addSkill: if (!info) return），故 used 必须以 subSkill 注册。
	//   · 后续"获得并展示"流程挂 useCardAfter + event.skill 追踪本次视为使用（nsdiewu_draw 同款口径）。
	threed_tuiji: {
		trigger: { player: "phaseUseEnd" },
		group: ["threed_tuiji_kaihua", "threed_tuiji_tuix"],
		subSkill: {
			// 【树上开花】合并结算：**不重写牌的 content**，而是钩住牌结算内部那一次弃牌询问，
			//   把原生「弃置一至两张牌」的**选择上限**放开成「一至任意张」。
			//   做法与 3D董白·织乱（threed_zhi_luan_effect，本文件 :3632）同型：钩原生流程里的**内层事件**，
			//   只改那一步，useCard 本身（含无懈可击窗口）完全不动 ⇒ 无懈窗口天然保留。
			//   · 摸牌不用管：原生 content 自己按 `result.cards.length + (有装备牌 ? 1 : 0)` 结算（card/zhulu.js:203-205）。
			//   · 识别方式：标记挂在**虚拟牌**的 storage 上（get.autoViewAs 会复制进 VCard），
			//     不用 player.storage 是为了防泄漏——牌被无懈抵消时不会留下脏标记影响下一张树上开花。
			kaihua: {
				charlotte: true,
				silent: true,
				trigger: { global: "chooseToDiscardBegin" },
				filter(event, player) {
					// getParent 未命中返回 {}（真值），所以要逐层核 .name/.card
					const kaihua = event.getParent("kaihua");
					return kaihua?.name === "kaihua" && kaihua.card?.storage?.threed_tuiji_merge === true;
				},
				content: async (event, trigger, player) => {
					// 上限 = 当前 he 区的牌数（原生是 2）
					trigger.selectCard = [1, Math.max(trigger.player.countCards(trigger.position || "he"), 1)];
					// AI 仍按原生「1-2 张」的取舍走：放开上限后 ai.basic.chooseCard 会一路挑到没有正收益为止，
					// 等于把整手牌倒掉。这里在已选 2 张后返回负值，让 AI 停在 2 张。
					const baseAi = trigger.ai;
					if (typeof baseAi == "function") {
						trigger.ai = (card, cards) => (ui.selected.cards.length >= 2 ? -1 : baseAi(card, cards));
					}
				},
			},
			// 【推心置腹】合并结算：同样**不重写牌的 content**，只钩住它内部那一次「交牌」询问
			//   （card/yongjian.js:132-140 `player.chooseToGive(target, num, …, "he", true)`），
			//   把原生「恰好交 num 张」的上限放开成「交 num 至任意张」⇒ 额外交出的牌一并交给同一目标。
			//   · 下限必须保留 num：那是牌本身要求「获得其几张就还其几张」的部分，不是额外。
			tuix: {
				charlotte: true,
				silent: true,
				trigger: { global: "chooseToGiveBegin" },
				filter(event, player) {
					const card = event.getParent("tuixinzhifu");
					return card?.name === "tuixinzhifu" && card.card?.storage?.threed_tuiji_merge === true;
				},
				content: async (event, trigger, player) => {
					// 原生 selectCard = [num, num]；下限保留，上限放开到 he 区牌数
					const raw = trigger.selectCard;
					const min = Array.isArray(raw) ? raw[0] : typeof raw == "number" ? raw : 1;
					const max = Math.max(trigger.player.countCards(trigger.position || "he"), min);
					trigger.selectCard = [min, max];
					// 原生 prompt 写死了「交给X两张牌」，放开上限后会误导，改写提示
					trigger.prompt = `推己：交给${get.translation(trigger.target)}${get.cnNumber(min)}至任意张牌`;
					// AI 仍按原生「恰好 num 张」走，否则 ai.basic.chooseCard 会把能交的都交出去
					const baseAi = trigger.ai;
					if (typeof baseAi == "function") {
						trigger.ai = (card, cards) => (ui.selected.cards.length >= min ? -1 : baseAi(card, cards));
					}
				},
			},
		},
		filter(event, player) {
			return player.isIn();
		},
		async cost(event, trigger, player) {
			const tuixTargets = [];
			game.hasPlayer((current) => {
				if (current !== player && current.isIn() && player.canUse({ name: "tuixinzhifu" }, current)) {
					tuixTargets.push(current);
				}
				return false;
			});
			// —— 选择环节：选择框 + 底部「取消」按钮 ——
			//   不用 chooseControl：它把选项渲染成底部控制栏的一排按钮（用户实锤不要这种）。
			//   chooseButton + "textbutton" 把选项放进对话框，取消由引擎的 Check.confirm 渲染成底部按钮
			//   （game/index.js:6979-6983：未选中任何按钮时 confirm 带 "c" ⇒ 出现「取消」）。
			//   同款写法见原生 bingshi.js:4690「飞径」。
			const choices = [];
			if (tuixTargets.length) {
				choices.push(["tuixinzhifu", "视为使用【推心置腹】，交出张数不限（可额外交出任意张牌）"]);
			}
			choices.push(["kaihua", "视为使用【树上开花】，弃置张数不限（额外弃置的牌也计入摸牌数）"]);
			const choice = await player
				.chooseButton(["推己：视为使用一张牌（之后可额外交出或弃置任意张牌）", [choices, "textbutton"]])
				.set("ai", (button) => {
					const p = get.player();
					if (button.link == "tuixinzhifu") {
						let eff = -1;
						for (const target of tuixTargets) {
							eff = Math.max(eff, get.effect(target, { name: "tuixinzhifu", isCard: true }, p, p));
						}
						return eff;
					}
					return get.effect(p, { name: "kaihua", isCard: true }, p, p);
				})
				.forResult();
			const branch = choice?.bool ? choice.links?.[0] : null;
			if (!branch) {
				event.result = { bool: false };
				return;
			}
			if (branch === "tuixinzhifu") {
				const tResult = await player
					.chooseTarget(`推己：选择【推心置腹】的目标`, (card, p, target) => target !== p && p.canUse({ name: "tuixinzhifu" }, target))
					.set("ai", (target) => {
						// 距离1目标换牌收益
						return get.effect(target, { name: "tuixinzhifu", isCard: true }, get.player(), get.player());
					})
					.forResult();
				if (!tResult?.bool || !tResult.targets?.length) {
					event.result = { bool: false };
					return;
				}
				event.result = { bool: true, cost_data: { branch }, targets: [tResult.targets[0]] };
			} else {
				event.result = { bool: true, cost_data: { branch } };
			}
		},
		async content(event, trigger, player) {
			const branch = event.cost_data?.branch;
			const target = event.targets?.[0];
			// ① 让「视为使用」的牌按 useCard 流程完整结算（无素材虚拟牌，底牌显式给空数组）。
			//    【树上开花】挂 threed_tuiji_merge ⇒ subSkill.kaihua 钩住牌结算内层的 chooseToDiscard，
			//      把「弃置一至两张」放开成「一至任意张」；摸牌仍由原生 content 按弃置张数算
			//      ⇒ 额外弃置已合并进牌自己的结算，牌的使用流程（含无懈窗口）原样不动。
			//    【推心置腹】同理：subSkill.tuix 钩住内层的 chooseToGive，把「恰好还 num 张」
			//      放开成「num 至任意张」⇒ 额外交出已合并进牌自己的结算。
			const viewAs = { name: branch, isCard: true };
			// 标记挂在**虚拟牌**上：subSkill.kaihua / subSkill.tuix 靠它认出「这是推己的这次使用」
			viewAs.storage = { threed_tuiji_merge: true };
			const vcard = get.autoViewAs(viewAs);
			let used = false;
			if (branch === "tuixinzhifu") {
				if (target?.isIn() && player.canUse({ name: "tuixinzhifu" }, target)) {
					await player.useCard(vcard, [target], []);
					used = true;
				}
			} else {
				await player.useCard(vcard, [player], []);
				used = true;
			}
			if (!used || !player.isIn()) {
				return;
			}
			// ② 两个分支的「额外交出/弃置」都已合并进牌自己的结算（subSkill.tuix / subSkill.kaihua），
			//    这里不再单独询问任何额外动作。
			// ③ 该牌结算后：手牌数不大于体力上限 → 回复1点体力
			if (player.isIn() && player.isDamaged() && player.countCards("h") <= player.maxHp) {
				await player.recover(1);
			}
		},
	},
	threed_fuding: {
		group: ["threed_fuding_sha", "threed_fuding_shan", "threed_fuding_flow"],
		subSkill: {
			sha: {
				enable: "chooseToUse",
				viewAs: { name: "sha", isCard: true },
				filterCard: () => false,
				selectCard: -1,
				prompt: "复定：将手牌数调整至1并视为使用【杀】",
				filter(event, player) {
					// 窗口内可用性由该窗口的 filterCard 决定（杀次数限制等照常约束）
					return event.filterCard && event.filterCard({ name: "sha", isCard: true }, player, event) && player.countCards("h") >= 1 && !player.hasSkill("threed_fuding_used");
				},
				async precontent(event, trigger, player) {
					player.addTempSkill("threed_fuding_used");
					const num = player.countCards("h");
					if (num > 1) {
						await player.chooseToDiscard("h", num - 1, true, "复定：将手牌数调整至1");
					}
				},
				ai: {
					order() {
						return get.order({ name: "sha" }) + 0.1;
					},
					respondSha: true,
					skillTagFilter(player, tag, arg) {
						return arg !== "respond" && player.countCards("h") >= 1 && !player.hasSkill("threed_fuding_used");
					},
					effect: {
						target(card, player, target, current) {
							if (get.tag(card, "respondSha") && current < 0) {
								return 0.6;
							}
						}
					}
				}
			},
			shan: {
				enable: "chooseToUse",
				viewAs: { name: "shan", isCard: true },
				filterCard: () => false,
				selectCard: -1,
				prompt: "复定：将手牌数调整至1并视为使用【闪】",
				filter(event, player) {
					return event.filterCard && event.filterCard({ name: "shan", isCard: true }, player, event) && player.countCards("h") >= 1 && !player.hasSkill("threed_fuding_used");
				},
				async precontent(event, trigger, player) {
					player.addTempSkill("threed_fuding_used");
					const num = player.countCards("h");
					if (num > 1) {
						await player.chooseToDiscard("h", num - 1, true, "复定：将手牌数调整至1");
					}
				},
				ai: {
					order() {
						return get.order({ name: "shan" }) - 0.2;
					},
					respondShan: true,
					skillTagFilter(player, tag, arg) {
						return arg !== "respond" && player.countCards("h") >= 1 && !player.hasSkill("threed_fuding_used");
					},
					effect: {
						target(card, player, target, current) {
							if (get.tag(card, "respondShan") && current < 0) {
								return 0.6;
							}
						}
					}
				}
			},
			flow: {
				trigger: { player: "useCardAfter" },
				forced: true,
				filter(event, player) {
					if (event.skill !== "threed_fuding_sha" && event.skill !== "threed_fuding_shan") {
						return false;
					}
					if (!player.isIn() || player.countCards("h") <= 0) {
						return false;
					}
					return game.hasPlayer(
						(current) => current !== player && current.isIn() && current.countCards("h") > player.countCards("h")
					);
				},
				async content(event, trigger, player) {
					const tResult = await player
						.chooseTarget(true, `复定：令一名手牌数多于你的角色获得并展示你的所有手牌`, (card, p, current) => current !== p && current.isIn() && current.countCards("h") > p.countCards("h"))
						.set("ai", (target) => {
							const p = get.player();
							// 手牌均为杀/闪时送出后可拿回两张，收益为正；否则选友方送牌
							const allSF = p.getCards("h").every((card) => get.name(card) === "sha" || get.name(card) === "shan");
							return allSF ? 1 + Math.random() : get.attitude(p, target) > 0 ? 1 : 0.5;
						})
						.forResult();
					const target = tResult.targets?.[0];
					if (!target || !target.isIn()) {
						return;
					}
					const cards = player.getCards("h");
					if (!cards.length) {
						return;
					}
					await player.give(cards, target);
					await player.showCards(cards, `${get.translation(target)}获得并展示了${get.translation(player)}的手牌`);
					const isShaShan = cards.every((card) => get.name(card) === "sha" || get.name(card) === "shan");
					if (isShaShan) {
						const result = await player
							.chooseTarget([0, 2], `复定：你可以获得至多两名除${get.translation(target)}之外的角色各一张牌`, (card, p, current) => current !== target && current.isIn() && current.countCards("he") > 0)
							.set("ai", (target2) => {
								const p = get.player();
								return get.attitude(p, target2) < 0 ? 2 + Math.random() : 0;
							})
							.forResult();
						const gains = result.targets || [];
						for (const current of gains) {
							if (current.isIn() && current.countCards("he") > 0) {
								await player.gainPlayerCard(current, "he", true);
							}
						}
					}
				},
			},
			used: {
				charlotte: true,
				silent: true,
				popup: false,
			},
		},
	},
	// === 蓄矢/尚义（3D17J005 蒋钦）===
	// 描述：蓄矢——出牌阶段限一次，你可以重铸至多角色数张手牌，于之后等量个回合结束时视为使用【杀】，且可额外
	//   指定任意名于该回合内失去过牌的角色为目标。
	//   尚义——每轮每项限一次，当你造成伤害时，你可以先令上一名造成伤害的角色摸两张牌；当你受到伤害时，上一名
	//   造成伤害的角色可以先令你摸两张牌。
	// 取证：
	//   · 重铸= player.recast（player.js:1582，置弃牌堆+摸等量、cardRecastable 非 strict 无同名牌限制），
	//     写法照抄同威 tongwei（newjiang.js:4795：enable phaseUse+filterCard:cardRecastable+discard/lose/delay:false）。
	//   · phaseEnd= 整回合时机挂 phase 事件（content.js:4307），跨角色监听用 global 槽（坑 row 111，sbweiliu 同款）；
	//     **发动当回合也计数**（用户口径：重铸1张就在当前回合结束时发动），故倒数器不排首回合。
	//   · **呈现**：一次发动一个 mark（不是牌 tag、不是单一计数）——
	//     ① mark id 每次新建（threed_xushi_mark_1/2/…），正面统一「矢」；
	//        运行时创建的载体不走 finishSkill，`_bg`/名字/`intro` 都要手动补（lib.translate[id + "_bg"]）。
	//     ② 角标 markcount = 剩余回合数（读 player.storage[id].rounds）；
	//        悬浮文本 = 剩余回合数 + 当前回合失去过牌的角色（也就是额外目标候选）。
	//     ③ 归零 → 摘 mark → fireSha：视为使用一张【杀】，基础目标按牌自身规则，额外目标任意名且不受距离限制。
	//     ④ 多次发动 ⇒ 多个 mark 并存，各自独立倒数（用户明确这是正常行为）。
	//   · 凭空杀= dcporui（huicui.js:8581）get.autoViewAs({name:"sha",isCard:true})+useCard；cards=[] 不耗底牌；
	//     裸 useCard 不走 cardUsable 门（content.js:2234），第三参字符串= event.skill 归因（player.js:7407-7414）。
	//   · 「该回合内失去过牌」= hasHistory("lose",evt=>evt.cards2.length)（dcporui 同口径；getHistory=本回合帧）。
	//   · 「上一名造成伤害的角色」= sourceDamage 只进来源个人历史、无全局帧键 ⇒ record 子技 global:"damageAfter"
	//     记 trigger.source（被防止/抵消/零伤均 finish ⇒ damageAfter 派发=实际造成伤害），damageBegin 读 storage
	//     天然排除本次；「先」=扣血前摸（nsjuxian diy.js:3972 damageBegin2 同款）；尚义②询问对象=该来源（授予询问）。
	//   · 「每轮每项限一次」= round:1 引擎托管（index.js:10564/10648），两项独立 subSkill=独立计数桶。
	threed_xushi: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h", (card) => lib.filter.cardRecastable(card, player)) > 0;
		},
		filterCard(card, player) {
			return lib.filter.cardRecastable(card, player);
		},
		position: "h",
		selectCard() {
			// 「至多角色数张」：上限=当前存活角色数（tongwei/clanfuyao 式函数 selectCard）
			return [1, Math.max(1, game.players.length)];
		},
		// 引擎不自动弃置选中牌——弃置由 recast 事件自己结算（tongwei 同款三件套）
		discard: false,
		lose: false,
		delay: false,
		popname: true,
		check(card) {
			return 6 - get.value(card);
		},
		async content(event, trigger, player) {
			const num = event.cards.length;
			await player.recast(event.cards);
			// 一次发动 = 一个 mark；markcount（剩余回合数）= 本次重铸张数
			lib.skill.threed_xushi.addMark(player, num);
		},
		group: ["threed_xushi_arrow"],
		// —— mark 管理 ——
		// 一次发动一个 mark，多次发动就有多个 mark（用户口径：这是正常的，各自独立倒数）。
		// mark id 每次新建（threed_xushi_mark_1/2/…），正面文字统一「矢」；
		//   角标 markcount = 剩余回合数，悬浮文本 = 剩余回合数 + 当前回合失去过牌的角色。
		markPrefix: "threed_xushi_mark_",
		addMark(player, rounds) {
			const skill = lib.skill.threed_xushi;
			skill.markSeq = (skill.markSeq || 0) + 1;
			const id = `${skill.markPrefix}${skill.markSeq}`;
			// 运行时创建的 mark 载体：marktext 不会走 finishSkill 的 _bg 注册，必须手动补 translate
			lib.skill[id] = {
				charlotte: true,
				mark: true,
				marktext: "矢",
				intro: {
					// fixed：这张 mark 不是角色持有的技能，checkMarks（player.js:11287-11295）会按
					// 「mark id 是否在 getSkills 里」清理，不写 fixed 会被误删
					fixed: true,
					name: "蓄矢",
					markcount(storage) {
						return Math.max(storage?.rounds ?? 0, 0);
					},
					content(storage) {
						return lib.skill.threed_xushi.markIntro(storage);
					},
				},
			};
			lib.translate[id] = "蓄矢";
			lib.translate[`${id}_bg`] = "矢";
			if (!player.storage) {
				player.storage = {};
			}
			player.storage[id] = { rounds: Math.max(rounds, 1) };
			player.markSkill(id);
			player.updateMarks();
		},
		// 悬浮文本：剩余回合数 + 当前回合失去过牌的角色（也就是额外目标的候选）
		markIntro(storage) {
			const rounds = Math.max(storage?.rounds ?? 0, 0);
			const names = game
				.filterPlayer((current) => current.isIn() && current.hasHistory("lose", (evt) => evt.cards2.length > 0))
				.map((current) => get.translation(current));
			return `剩余${rounds}个回合。当前回合失去过牌的角色：${names.length ? names.join("、") : "无"}`;
		},
		getMarks(player) {
			const prefix = lib.skill.threed_xushi.markPrefix;
			const storage = player?.storage || {};
			return Object.keys(storage)
				.filter((key) => key.startsWith(prefix) && storage[key] && typeof storage[key].rounds == "number")
				.map((key) => ({ id: key, rounds: storage[key].rounds }));
		},
		removeMark(player, id) {
			player.unmarkSkill(id);
			if (player.storage) {
				delete player.storage[id];
			}
			delete lib.skill[id];
			delete lib.translate[id];
			delete lib.translate[`${id}_bg`];
		},
		onremove(player) {
			// 技能被移除时把 mark 与对应的 lib.skill/translate 一起清掉
			const skill = lib.skill.threed_xushi;
			for (const one of skill.getMarks(player)) {
				skill.removeMark(player, one.id);
			}
		},
		// 归零时结算：视为使用一张【杀】；额外目标 = 本回合失去过牌的角色，任意名且不受距离限制
		async fireSha(player) {
			const vcard = get.autoViewAs({ name: "sha", isCard: true });
			// ① 基础目标：按【杀】自身规则（含距离），至多一个、可以没有
			const baseList = game.filterPlayer((current) => current != player && current.isIn() && player.canUse(vcard, current));
			let base = [];
			if (baseList.length) {
				const result = await player
					.chooseTarget(`蓄矢：选择【杀】的目标（可跳过）`, [0, 1], (card, player2, target) => get.event().xushi_base.includes(target))
					.set("xushi_base", baseList)
					.set("xushi_card", vcard)
					.set("ai", (target) => get.effect(target, get.event().xushi_card, get.event().player, get.event().player))
					.forResult();
				if (result?.bool && result.targets?.length) {
					base = result.targets.slice();
				}
			}
			// ② 额外目标：本回合内失去过牌的角色，任意名、不受距离限制、不与基础目标重复
			const extraList = game.filterPlayer((current) => current.isIn() && current != player && !base.includes(current) && player.canUse(vcard, current, false) && current.hasHistory("lose", (evt) => evt.cards2.length > 0));
			let extras = [];
			if (extraList.length) {
				const result = await player
					.chooseTarget(`蓄矢：可额外指定任意名于本回合内失去过牌的角色为目标（不受距离限制）`, [0, Infinity], (card, player2, target) => get.event().xushi_extra.includes(target))
					.set("xushi_extra", extraList)
					.set("xushi_card", vcard)
					.set("ai", (target) => get.effect(target, get.event().xushi_card, get.event().player, get.event().player))
					.forResult();
				if (result?.bool && result.targets?.length) {
					extras = result.targets.slice();
				}
			}
			// ③ 一个目标都没有 ⇒ 本次视为使用不结算（mark 已在倒数器里移除）
			const targets = base.concat(extras);
			if (!targets.length) {
				return;
			}
			// 纯虚拟【杀】：cards 为空不消耗底牌；第三参字符串 = event.skill 归因蓄矢（log/音频）
			await player.useCard(vcard, targets, "threed_xushi");
		},
		ai: {
			order: 7,
			result: {
				player(player) {
					const cards = player.getCards("h", (card) => lib.filter.cardRecastable(card, player));
					if (!cards.length) {
						return 0;
					}
					cards.sort((a, b) => get.value(a) - get.value(b));
					const num = Math.min(cards.length, game.players.length);
					let sum = 0;
					for (let i = 0; i < num; i++) {
						sum += 6 - get.value(cards[i]);
					}
					return sum;
				},
			},
		},
		subSkill: {
			// 倒数器：每个回合结束时点（含发动当回合）把所有 mark 的 rounds -1，归零就结算一支【杀】
			arrow: {
				charlotte: true,
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: "phaseEnd" },
				filter(event, player) {
					return player.isIn() && lib.skill.threed_xushi.getMarks(player).length > 0;
				},
				async content(event, trigger, player) {
					const skill = lib.skill.threed_xushi;
					const fireList = [];
					for (const one of skill.getMarks(player)) {
						const store = player.storage[one.id];
						if (!store) {
							continue;
						}
						store.rounds = (store.rounds || 0) - 1;
						if (store.rounds <= 0) {
							fireList.push(one.id);
						}
					}
					player.updateMarks();
					for (const id of fireList) {
						skill.removeMark(player, id);
						await skill.fireSha(player);
					}
				},
			},
		},
	},
	threed_shangyi: {
		audio: 2,
		group: ["threed_shangyi_da", "threed_shangyi_shou", "threed_shangyi_record"],
		onremove(player) {
			delete player.storage.threed_shangyi_last;
		},
		subSkill: {
			record: {
				// 记录子技：每次实际造成伤害后记录来源（高频监听三件套：forced+silent+popup:false）
				charlotte: true,
				forced: true,
				silent: true,
				popup: false,
				trigger: { global: "damageAfter" },
				filter(event, player) {
					return event.source != void 0;
				},
				async content(event, trigger, player) {
					player.storage.threed_shangyi_last = trigger.source;
				},
			},
			da: {
				// 尚义①：当你造成伤害时，你可以先令上一名造成伤害的角色摸两张牌
				audio: "threed_shangyi",
				charlotte: true,
				round: 1,
				trigger: { source: "damageBegin1" },
				filter(event, player) {
					const last = player.storage.threed_shangyi_last;
					return last != void 0 && last.isIn();
				},
				async cost(event, trigger, player) {
					const last = player.storage.threed_shangyi_last;
					const result = await player
						.chooseBool(`尚义：是否先令${get.translation(last)}摸两张牌？`)
						.set("shangyi_target", last)
						.set("ai", () => {
							const evt = get.event();
							if (evt.player == evt.shangyi_target) {
								return true;
							}
							return get.attitude(evt.player, evt.shangyi_target) > 0;
						})
						.forResult();
					if (result?.bool) {
						event.result = { bool: true, targets: [last] };
					}
				},
				async content(event, trigger, player) {
					const target = event.targets[0];
					if (target && target.isIn()) {
						player.line(target);
						await target.draw(2);
					}
				},
			},
			shou: {
				// 尚义②：当你受到伤害时，上一名造成伤害的角色可以先令你摸两张牌（询问对象=该来源）
				audio: "threed_shangyi",
				charlotte: true,
				round: 1,
				trigger: { player: "damageBegin2" },
				filter(event, player) {
					const last = player.storage.threed_shangyi_last;
					return last != void 0 && last.isIn();
				},
				async cost(event, trigger, player) {
					const last = player.storage.threed_shangyi_last;
					const result = await last
						.chooseBool(`尚义：是否先令${get.translation(player)}摸两张牌？`)
						.set("shangyi_target", player)
						.set("ai", () => {
							const evt = get.event();
							if (evt.player == evt.shangyi_target) {
								return true;
							}
							return get.attitude(evt.player, evt.shangyi_target) > 0;
						})
						.forResult();
					if (result?.bool) {
						event.result = { bool: true, targets: [last] };
					}
				},
				async content(event, trigger, player) {
					await player.draw(2);
				},
			},
		},
	},
	// === 荧谈/掖反（3D17J007 魏讽）===
	// 描述：荧谈——轮次开始时，你可以令所有角色：于此轮内弃牌阶段弃牌后，均可获得其中一张【杀】。若如此做，
	//   你于此轮内使用目标唯一的即时牌时，可以展示对方至少两张手牌，若其中没有【杀】，该牌不可被抵消。
	//   掖反——出牌阶段，你可以获得并展示一名手牌多于你的角色的一张牌，然后你可以使用一张即时牌（无次数限制）；
	//   若你使用了此次获得的牌，你重复此流程。流程结束后，若没有角色于其间死亡，你结束此阶段。
	// 取证：
	//   · 「即时牌」= get.type ∈ {"basic","trick"}（原生 newjiang.js:6651 威风同口径；延时 "delay"、装备 "equip" 天然排除）。
	//   · 「不可被抵消」= useCard 事件 directHit **数组** push（content.js:9160 初始化为 []、:9575 用 includes 消费；
	//     原生规范写法 push：huicui.js:14993 / mobile.js:25481 / refresh.js:8699 / shenhua.js:3838——注意 directHit 没有
	//     .add 方法，第三方的 .add() 是坏写法）；directHit 同时短路【闪】与【无懈】（standard.js:4177 无懈目标检查）。
	//   · 「结束此阶段」= 置 phaseUse.skipped（R27，消费点 content.js:4478；diy.js:5747 与 maokuo_huifo 同款）。
	//   · 「获得并展示一张牌」= dchuibian（collab.js:4093-4107）顺序：choosePlayerCard(he,target,true) → gain → showCards。
	//   · 「无次数限制」= chooseToUse(函数式 filterCard 走 cardEnabled 跳过 cardUsable) + .set("addCount", false)
	//     （diy.js:3210 诗梦同款；addCount 经 useResult 传播到 useCard，player.js:7360）。
	//   · 「轮次开始时」= roundStart 派发在 phase 事件上 ⇒ global 槽（坑 row 111）；grant 技 expire {global:"roundEnd"}。
	//   · 「弃牌阶段弃牌后」= player:"discardAfter" + getParent("phaseDiscard")?.name 核（R6；diy.js:2840 同款），
	//     content 里二次核 get.position(card,true)=="d" 防间隙被拿走。
	//   · 「其间死亡」= getGlobalHistory("everything") 快照下标后 slice 回放判 name=="die"（gameEvent.js:204 每事件 push）。
	//   · AI 防死循环：可重复 phaseUse 的取消路径必须有门禁——AI/托管每阶段一次（isUnderControl(true) 对人类返回 true、
	//     身份模式 AI 返回 false，故条件 !isUnderControl||_status.auto 只拦 AI/托管，不拦人类）。
	threed_yingtan: {
		audio: 2,
		trigger: { global: "roundStart" },
		// roundStart 派发在 phase 事件上（event.player=回合角色），必须 global 槽 + filter 自判（坑 row 111）
		filter(event, player) {
			return player.isIn();
		},
		async cost(event, trigger, player) {
			const go = await player
				.chooseBool(
					`荧谈：是否令所有角色于本轮内弃牌阶段弃牌后，均可获得其中一张【杀】？`,
					"若如此做，你于此轮内使用目标唯一的即时牌时，可以展示对方至少两张手牌，若其中没有【杀】，该牌不可被抵消。"
				)
				.set("ai", () => {
					// 手中有能造成伤害的即时牌时开启收益更高（效果B强进攻；效果A全场对称）
					const me = get.player();
					return me.countCards("h", (card) => ["basic", "trick"].includes(get.type(card)) && get.tag(card, "damage") > 0) > 0;
				})
				.forResult();
			event.result = { bool: !!go?.bool };
		},
		async content(event, trigger, player) {
			// 效果A：所有角色（含自己）本轮内弃牌阶段弃牌后可获其中一张【杀】
			for (const current of game.players) {
				current.addTempSkill("threed_yingtan_gain", { global: "roundEnd" });
			}
			// 效果B：自己本轮内目标唯一即时牌的展示→不可被抵消
			player.addTempSkill("threed_yingtan_eff", { global: "roundEnd" });
			game.log(player, "令所有角色于本轮内弃牌阶段弃牌后，均可获得其中一张【杀】");
		},
		subSkill: {
			// 效果A子技：授予每个角色的「弃牌阶段弃牌后可获得其中一张【杀】」
			gain: {
				charlotte: true,
				mark: true,
				marktext: "荧",
				intro: { content: "本轮内：弃牌阶段弃牌后，你可以获得其中一张【杀】" },
				trigger: { player: "discardAfter" },
				filter(event, player) {
					// 仅「弃牌阶段」的弃置：getParent 未命中返回 {}，必须核 .name（R6）
					if (event.getParent("phaseDiscard")?.name != "phaseDiscard") {
						return false;
					}
					return (event.cards || []).some((card) => get.name(card) == "sha" && get.position(card, true) == "d");
				},
				async cost(event, trigger, player) {
					const go = await player
						.chooseBool(`荧谈：是否获得你于此弃牌阶段弃置的牌中的一张【杀】？`)
						.set("ai", () => 1)
						.forResult();
					event.result = { bool: !!go?.bool };
				},
				async content(event, trigger, player) {
					// content 里二次核位置：cost 确认到结算之间牌可能被其他技能拿走
					const shas = (trigger.cards || []).filter((card) => get.name(card) == "sha" && get.position(card, true) == "d");
					if (!shas.length) {
						return;
					}
					let gainCards = [shas[0]];
					if (shas.length > 1) {
						const res = await player
							.chooseCardButton(shas, `荧谈：选择获得其中一张【杀】`, true)
							.set("ai", (button) => get.value(button.link, get.player()))
							.forResult();
						gainCards = res?.links?.length ? res.links : [shas[0]];
					}
					if (!gainCards.length) {
						return;
					}
					await player.gain(gainCards, "gain2");
				},
			},
			// 效果B子技：自己本轮内「目标唯一即时牌 → 展示对方≥2手牌 → 无【杀】则不可被抵消」
			eff: {
				charlotte: true,
				mark: true,
				marktext: "谈",
				intro: { content: "本轮内：使用目标唯一的即时牌时，可以展示对方至少两张手牌，若其中没有【杀】，该牌不可被抵消" },
				// useCard 裸名触发点 content.js:9322，directHit 生效点在其后的 useCardToTarget（:9575-9576）
				trigger: { player: "useCard" },
				filter(event, player) {
					if (!event.card || !event.targets?.length) {
						return false;
					}
					// 目标唯一，且「对方」不含自己（无中生有/桃等自指牌不符）
					if (event.targets.length != 1 || event.targets[0] == player) {
						return false;
					}
					// 即时牌：基本牌/普通锦囊（延时 "delay"、装备 "equip" 天然排除）
					const type = get.type(event.card);
					if (type != "basic" && type != "trick") {
						return false;
					}
					// 「至少两张手牌」：不足两张则无法发动此项
					return event.targets[0].countCards("h") >= 2;
				},
				async cost(event, trigger, player) {
					const target = trigger.targets[0];
					const go = await player
						.chooseBool(
							`荧谈：是否展示${get.translation(target)}的至少两张手牌？`,
							`若其中没有【杀】，【${get.translation(trigger.card)}】不可被抵消。`
						)
						.set("eff_target", target)
						.set("eff_card", trigger.card)
						.set("ai", () => {
							// 上下文走事件属性（坑 row 26），回调纯读
							const evt = get.event();
							const target2 = evt.eff_target;
							const card2 = evt.eff_card;
							if (!target2 || !card2) {
								return false;
							}
							// 目标至少有两张非杀手牌时才可能达成「其中没有【杀】」
							if (target2.countCards("h", (c) => get.name(c) != "sha") < 2) {
								return false;
							}
							return get.effect(target2, card2, evt.player, evt.player) > 0;
						})
						.forResult();
					event.result = { bool: !!go?.bool };
				},
				async content(event, trigger, player) {
					const target = trigger.targets[0];
					// cost 询问期间对方手牌可能变动，不足两张则本项无法执行（防 [2,n] 上界<下界，坑 row 49）
					const num = target.countCards("h");
					if (num < 2) {
						return;
					}
					const res = await player
						.choosePlayerCard("h", target, true, `荧谈：选择展示${get.translation(target)}的至少两张手牌`, [2, num])
						.set("ai", (button) => (get.name(button.link) == "sha" ? 0 : 1 + get.value(button.link)))
						.forResult();
					const cards = res?.cards || [];
					if (cards.length < 2) {
						return;
					}
					// 「展示」：牌主为 showCards 发起者（jsrg.js:10646 / bingshi.js:947 同款）
					await target.showCards(cards, `${get.translation(player)}对${get.translation(target)}发动了【荧谈】`);
					if (!cards.some((card) => get.name(card) == "sha")) {
						// directHit 是数组，用 push（content.js:9160 初始化 []，原生 huicui.js:14993 等均 push）；
						// directHit 同时关闪与无懈窗（standard.js:4177），不另写禁无懈
						trigger.directHit.push(target);
						game.log(trigger.card, "不可被抵消");
					}
				},
				ai: {
					directHit_ai: true,
					skillTagFilter(player2, tag, arg) {
						// 判空 arg（必中与禁响 F3：探测调用会传空 arg）
						if (!arg?.card || !arg?.target || arg.target == player2) {
							return false;
						}
						const type = get.type(arg.card);
						if (type != "basic" && type != "trick") {
							return false;
						}
						// 近似预判：目标有至少两张非杀手牌时，AI 才认定此牌可达成「不可被抵消」
						//（「目标唯一」无法在标签层判定，多目标牌会略高估，见 _append）
						return arg.target.countCards("h", (card) => get.name(card) != "sha") >= 2;
					},
				},
			},
		},
	},
	threed_yefan: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			// AI/托管每阶段最多发动一次（坑-清单「可重复 phaseUse」条①：取消路径不得空转死循环）；
			// isUnderControl(true) 对本地人类/其操控角色为 true、身份模式 AI 为 false ⇒ 此门只拦 AI/托管
			if ((!player.isUnderControl(true) || _status.auto) && player.getStorage("threed_yefan_phase") === game.phaseNumber) {
				return false;
			}
			return game.hasPlayer((current) => {
				return current != player && current.countCards("h") > player.countCards("h") && current.hasGainableCards(player, "he");
			});
		},
		async content(event, trigger, player) {
			// AI 门槛标记必须写在任何 await 之前（坑-清单「可重复 phaseUse」条②）
			player.setStorage("threed_yefan_phase", game.phaseNumber);
			// 「其间死亡」检测：everything 历史收录每个事件（gameEvent.js:204），phaseUse 内不跨回合帧
			const everything = game.getGlobalHistory("everything");
			const startIdx = everything.length;
			let processStarted = false;
			while (true) {
				if (!player.isIn()) {
					return;
				}
				if (!game.hasPlayer((current) => current != player && current.countCards("h") > player.countCards("h") && current.hasGainableCards(player, "he"))) {
					// 没有手牌多于你的角色可继续：流程结束
					break;
				}
				// 步骤1：选一名手牌多于你的角色（不强制——「可以」，首次取消=流程未开始，不结束阶段）
				const targetRes = await player
					.chooseTarget(`掖反：获得并展示一名手牌多于你的角色的一张牌`, (card, player2, target) => {
						return target != player2 && target.countCards("h") > player2.countCards("h") && target.hasGainableCards(player2, "he");
					})
					.set("ai", (target) => {
						const me = get.player();
						const att = get.attitude(me, target);
						if (att >= 0) return -1;
						return -att + 0.05 * target.countCards("h");
					})
					.forResult();
				if (!targetRes?.bool || !targetRes.targets?.length) {
					break;
				}
				const target = targetRes.targets[0];
				// 选定目标后必选一张牌（确认后的必做选择可强制）；「一张牌」= 手牌或装备区（he）
				// 选目标与选牌之间对方牌可能被其他技能拿走：无可获得的牌则流程结束
				if (!target.isIn() || !target.hasGainableCards(player, "he")) {
					break;
				}
				const cardRes = await player
					.choosePlayerCard("he", target, true, `掖反：获得并展示${get.translation(target)}的一张牌`)
					.set("ai", get.buttonValue)
					.forResult();
				const card = cardRes?.cards?.[0];
				if (!card) {
					break;
				}
				processStarted = true;
				// 「获得并展示」：dchuibian（collab.js:4106-4107）同款顺序——先获得后展示
				await player.gain(card);
				await player.showCards([card], `${get.translation(player)}发动了【掖反】`);
				// 步骤2：可以使用一张即时牌（无次数限制）——自定义 filterCard 走 cardEnabled 跳过次数
				// 检查（diy.js:3210 同款），addCount=false 经 useResult 传播到 useCard 不计数
				const useRes = await player
					.chooseToUse(
						function (card2, player2) {
							const type = get.type(card2);
							if (type != "basic" && type != "trick") {
								return false;
							}
							return lib.filter.cardEnabled.apply(this, arguments);
						},
						`掖反：是否使用一张即时牌？（无次数限制）`
					)
					.set("addCount", false)
					.forResult();
				if (!useRes?.bool) {
					break;
				}
				// 「若你使用了此次获得的牌，你重复此流程」：result.cards 含实体牌/转化素材
				if (!(useRes.cards || []).includes(card)) {
					break;
				}
			}
			// 流程已开始且结束：若没有角色于其间死亡，你结束此阶段（R27：置 phaseUse.skipped，
			// 消费点 content.js:4478；diy.js:5747-5751 / 本扩 maokuo_huifo 同款）
			if (processStarted && player.isIn()) {
				const died = everything.slice(startIdx).some((evt) => evt && evt.name == "die");
				if (!died) {
					const phaseUseEvt = event.getParent("phaseUse", true);
					if (phaseUseEvt) {
						phaseUseEvt.skipped = true;
					}
				}
			}
		},
		ai: {
			order: 0.5,
			result: {
				player(player) {
					return game.hasPlayer(
						(current) =>
							current != player &&
							get.attitude(player, current) < 0 &&
							current.countCards("h") > player.countCards("h") &&
							current.hasGainableCards(player, "he")
					)
						? 1
						: 0;
				},
			},
		},
		onremove(player, skill) {
			delete player.storage.threed_yefan_phase;
		},
	},
	// === 疑决（3D11J008 韩馥）===
	// 描述：锁定技，回合开始时，你亮出牌堆顶的X张牌（X为你的体力值）。你能使用其中一张牌，若使用该牌时你令
	//   所有目标角色依次选择其中一张牌并获得之，该牌结算后你能重复此流程。结算完成后，若仍有“疑决”牌，你失去1点体力。
	//
	// ---- 七问 ----
	//   谁   = 韩馥（亮牌 / 选牌使用）/ 该牌的所有目标角色（依次选牌并各获得一张）；
	//   何时 = 「回合开始时」= 阶段流程之前：content.js:4242 派发 phaseBegin，阶段循环 4245-4253 才逐个跑
	//          phaseZhunbei…，所以用 player:"phaseBegin"，不是 phaseZhunbeiBegin；
	//   条件 = 锁定技无发动条件；只要 X>0（hp 为 0 即已濒死，X 取 max(0,hp)，此时既不亮牌也不掉体力）；
	//   代价 = 无。使用牌是「能」= 可以；「重复此流程」也是「能」= 可以；两处都有取消路径；
	//   效果 = ① 亮出牌堆顶 X 张（get.cards(X) -> cardsGotoOrdering -> showCards + storage + mark）；
	//          ② 你能使用其中一张（chooseButton 选牌 -> chooseUseTarget 自己选目标使用）；
	//          ③ 该牌的所有目标依次（sortBySeat）从剩余“疑决”牌里选一张并获得；
	//          ④ 该牌结算后你能重复 -> 回到 ② 再问一次；⑤ 结算完成后若仍有“疑决”牌，你失去1点体力；
	//   持续 = 一次性。被用掉 / 被目标拿走的牌离开牌池；收尾时池中剩余的全部失去1点体力（只掉一次），
	//          然后清 storage + unmarkSkill，不留跨回合状态；
	//   边界 = 牌堆不足 X 张则亮到几张算几张；没有可用的牌直接收尾、不弹窗；无目标的牌（闪/无懈）白用掉一张；
	//          目标离场跳过；韩馥中途死亡（被反噬/失去体力）立即中断；
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「亮出牌堆顶N张并展示」：olchenshu character/sp.js:20664-20668（get.cards + showCards(..., true)
	//     + clearArena:false + log 改写）；huicui / xianding 多处 showCards 同款；
	//   · 「从亮出的牌里选一张使用」：huicui chenjian character/huicui.js:15689-15700（chooseButton 选牌
	//     -> chooseUseTarget(true, card, false) -> cards.removeArray）；clan.js:3420/4650/6815 同族；
	//   · 「所有目标角色依次选择」：content.gainMultiple content.js:10377-10386（[...targets].sortBySeat() 逐个询问）；
	//   · 「获得之」：target.gain([card], "gain2")（player.js:8273；牌此时在处理区 "o"，gain 会先 removeOrdering）；
	//   · 「仍有牌则失去体力」：player.loseHp(1)（player.js），本包 qunsai.js 多处 loseHp 后接 isIn 判断。
	//
	// ---- 呈现 / AI ----
	//   呈现：mark + marktext "疑"（lib 有此字的颜色定义，index.js:13276）+ intro 列出当前“疑决”牌；
	//        规则文本不随状态变，不需要 dynamicTranslate。
	//   呈现（锁定技）：只写 locked —— forced 会让 createTrigger 跳过询问直接执行（content.js:3595），
	//        而正文里有两处「你能…」的玩家询问，所以让引擎代劳会吞掉玩家的选择；
	//   AI：锁定技没有 check/order；选牌窗 ai 用 getUseValue，目标选牌 ai 用 get.value。
	//
	// ---- 防死循环 ----
	//   每轮循环体只有两条出口：(a) 用掉一张 ⇒ 该牌离开牌池，池必减 1；(b) 取消使用 / 池空 / 死亡 ⇒ break。
	//   另加 loopGuard 硬上限「轮数 <= 初始张数 + 1」，即使出现「取消后重问」的异常路径也不会原地空转。
	threed_yijue: {
		audio: 2,
		locked: true,
		trigger: { player: "phaseBegin" },
		filter(event, player) {
			// 锁定技无询问：只要还能亮牌就发动
			return player.hp > 0;
		},
		async content(event, trigger, player) {
			// 每一轮流程（用户定稿）：
			//   ① 亮出牌堆顶 X 张（X = 当前体力值）；
			//   ② 选其中一张使用（没有可用的就选不了，本轮单纯亮出）；
			//   ③ 使用该牌时令该牌的所有目标角色依次选一张“疑决”牌并获得之；
			//   ④ 该牌结算完成后；
			//   ⑤ 若仍有“疑决”牌（本轮亮出却没用掉/没被拿走的），你失去 1 点体力；
			//   ⑥ 询问是否重复流程 → 是则回到 ① 重新亮 X 张，否则结束。
			// 关键：失去体力是**每一轮**结算后按剩余判断（不是整个技能最后判一次）；重复=重新亮牌。
			let roundGuard = 0;
			const maxRounds = 50; // 硬上限，防失控（正常每轮必掉血且为“可选择重复”，不会无限）
			while (player.isIn() && roundGuard++ < maxRounds) {
				const x = Math.max(0, player.hp);
				const drawn = x ? get.cards(x) : [];
				if (!drawn.length) break;
				await game.cardsGotoOrdering(drawn);
				const live = drawn.filter((card) => get.position(card, true) == "o");
				if (!live.length) break;
				player.storage.threed_yijue = live.slice(0);
				player.markSkill("threed_yijue");
				await player
					.showCards(live.slice(0), `${get.translation(player)}发动了【${get.translation("threed_yijue")}】`, true)
					.set("clearArena", false)
					.set("log", (cards, player2) => [player2, "亮出了牌堆顶的", cards]);
				// ② 选一张使用。用户定稿：没有使用的牌 → 单纯亮出，整个流程直接中断，无后续（不判掉血、不重复）。
				const pool = player.storage.threed_yijue;
				const usable = pool.filter((card) => {
					const info = get.info(card);
					if (info?.notarget) return false;
					return player.hasUseTarget(card, null, false);
				});
				let used = false;
				if (usable.length) {
					const result = await player
						.chooseButton(
							[
								`###${get.prompt("threed_yijue")}###<div class="text center">你可以使用一张“疑决”牌（不使用则本阶段结束）</div>`,
								usable.slice(0),
							],
							false
						)
						.set("ai", (button) => {
							const current = _status.event.player;
							return current.getUseValue(button.link);
						})
						.forResult();
					const card = result?.bool && result.links?.length ? result.links[0] : null;
					if (card && pool.includes(card) && get.position(card, true) == "o") {
						player.logSkill("threed_yijue");
						pool.remove(card);
						// ③ 使用该牌时：令该牌所有目标依次各选一张“疑决”牌并获得（强制，无询问），
						//    使用装备牌时目标即自己 → 自己选一张获得。
						let watching = true;
						player
							.when("useCard")
							.filter((evt2) => watching && (evt2.cards?.includes(card) || evt2.card === card))
							.step(async (event2, trigger2, player2) => {
								watching = false;
								const targets = (trigger2.targets || []).slice(0).filter((current) => current.isIn());
								const rest = player2.storage.threed_yijue;
								if (!targets.length || !rest || !rest.length) return;
								for (const target of targets.sortBySeat(player2)) {
									if (!player2.isIn() || !target.isIn()) continue;
									if (!rest.length) break;
									player2.line(target, "green");
									const pick =
										rest.length === 1
											? { bool: true, links: rest.slice(0) }
											: await target
													.chooseButton([`疑决：${get.translation(player2)}令你选择一张牌并获得之`, rest.slice(0)], true)
													.set("ai", (button) => get.value(button.link, target))
													.forResult();
									if (!pick?.bool || !pick.links?.length) continue;
									const gained = pick.links[0];
									if (!rest.includes(gained)) continue;
									rest.remove(gained);
									await target.gain([gained], "gain2");
								}
							});
						// 直接用该牌、跳过 chooseUseTarget 的「是否对…使用」二次确认（用户诉求）。
						// 分两种情况：
						//  · toself/固定目标牌（selectTarget 解析 range[1] <= -1，如无中只对自己）：
						//    预先算好合法目标传入 targets，再 forced:true → 引擎走「直接使用」分支，不再弹确认。
						//  · 需玩家选目标的牌（如杀）：不预填 targets，引擎弹 chooseTarget 让你选目标；
						//    选定即使用，本身没有额外确认框（非 notarget 分支不弹 chooseBool）。
						const info0 = get.info(card);
						let evt;
						const range0 = info0?.selectTarget != null ? get.select(get.copy(info0.selectTarget)) : null;
						const rangeArr = range0 == null ? null : typeof range0 == "number" ? [range0, range0] : range0;
						if (rangeArr && rangeArr[1] <= -1) {
							const preset = game.filterPlayer((c) => player.canUse(card, c, false, false));
							evt = player.chooseUseTarget({ card, targets: preset, forced: true, addCount: false });
						} else {
							evt = player.chooseUseTarget({ card, forced: true, addCount: false });
						}
						const useResult = await evt.forResult();
						watching = false;
						if (!useResult?.bool) {
							// 取消使用：把牌放回池 → 本轮视为没用牌，直接中断（无掉血、无重复）
							if (!pool.includes(card) && get.position(card, true) == "o") pool.push(card);
						} else {
							used = true;
						}
					}
				}
				// 没有使用任何牌 → 单纯亮出即结束：收尾（剩余牌进弃牌堆）后直接中断，不判掉血、不重复
				if (!used) {
					const rest0 = (player.storage.threed_yijue || []).slice(0).filter((card) => get.position(card, true) == "o");
					if (player.storage.threed_yijue) delete player.storage.threed_yijue;
					if (player.hasSkill("threed_yijue")) player.unmarkSkill("threed_yijue");
					if (rest0.length) await game.cardsDiscard(rest0);
					return;
				}
				// ④ 结算完成：本轮剩余 = 仍在处理区、既没用掉也没被拿走的“疑决”牌
				const left = (player.storage.threed_yijue || []).slice(0).filter((card) => get.position(card, true) == "o");
				if (player.storage.threed_yijue) delete player.storage.threed_yijue;
				if (player.hasSkill("threed_yijue")) player.unmarkSkill("threed_yijue");
				// 剩余牌进弃牌堆（避免滞留处理区）
				if (left.length) await game.cardsDiscard(left);
				// ⑤ 若仍有“疑决”牌，你失去 1 点体力
				if (left.length && player.isIn()) {
					game.log(player, "还有", left.length, "张“疑决”牌未结算");
					await player.loseHp(1);
				}
				// ⑥ 是否重复流程
				if (!player.isIn() || player.hp <= 0) break;
				const again = await player
					.chooseBool(`疑决：是否重复流程（再次亮出牌堆顶${player.hp}张牌）？`)
					.set("roundGuard", roundGuard)
					.set("ai", () => {
						const me = get.player();
						const evt = get.event();
						if ((evt.roundGuard || 0) >= 5) return false;
						if (ui.cardPile.childNodes.length + ui.discardPile.childNodes.length <= 0) return false;
						return me.hp === 1 || me.hp >= 3 || me.hasCard("tao", "h");
					})
					.forResult();
				if (!again?.bool) break;
			}
		},
		mark: true,
		marktext: "疑",
		intro: {
			name: "疑决",
			content(storage) {
				const cards = get.itemtype(storage) == "cards" ? storage : [];
				if (!cards.length) return "当前没有“疑决”牌";
				return `当前“疑决”牌：${get.translation(cards)}`;
			},
		},
		ai: {
			threaten: 1.4,
		},
	},
	// ========================================================================
	// 3D11J007 刘宠：精彀 / 末焱
	// ========================================================================

	// === 精彀（3D11J007 刘宠）===
	// 描述：锁定技，你使用的武器牌结算后，若你的攻击范围为全场最大或最小（或之一），你须对一名角色造成1点伤害。
	//
	// 七问：
	//   ① 谁：你（player）用牌、你判定范围、你对目标造成伤害（damage 的 source = 你）。
	//   ② 何时：「使用的武器牌结算后」= useCardAfter，再判用的那张是武器牌（子类别 equip1）。
	//   ③ 条件：你的攻击范围为全场最大或最小（并列也算）——取全场最大/最小值，看是否等于你的。
	//   ④ 代价：「须」= 强制，无取消；「对一名角色」的目标由你选，是选择不是代价。
	//   ⑤ 效果：对一名角色造成 1 点伤害（普通伤害，无属性、无牌归因）。
	//   ⑥ 持续：立即。
	//   ⑦ 边界：攻击范围用 player.getAttackRange()（含 mod/装备）；全场按存活角色算；
	//      目标可为任何存活角色（含自己，牌面写「一名角色」）。
	//
	// 原生取证（同模式 3+）：
	//   · 「武器牌 / 子类别 equip1 判定」：native dcmieji character/refresh.js:3121 `get.subtype(card) == "equip1"`；
	//     qiangxix character/shenhua.js:6722、reqiangxi character/refresh.js:13407 同款写法。
	//   · 「使用牌结算后」：玩家侧 useCardAfter 是 useCard 事件的 loop 自动后缀（gameEvent.js:213-256），
	//     宿主事件上 player 就是用牌者，card/cards 就是刚结算的牌。
	//   · 「攻击范围为全场最大/最小」：player.getAttackRange()（player.js:12279，含 attackRange/attackRangeFinal mod）；
	//     全场 gather 照本扩 chashui_chouren 的「体力最大」写法（Math.max + game.filterPlayer）。
	//   · 「造成1点伤害」：target.damage(source, num)（player.js:8620），source 显式给「你」。
	//
	// 呈现：锁定技，无常驻状态，不需要 mark（技能名/说明由 translate/threed.js 提供）。
	// AI：锁定技不可取消，没有 check；目标选择用 get.damageEffect（「须」不因 AI 意愿跳过）。
	// === 精彀 ===
	// 描述：锁定技，当你的攻击范围变为全场最大或最小，你须对一名角色造成1点伤害。
	//   当你不因此技能造成伤害后，你须令一名角色本轮攻击范围+1或-1。
	// 说明（用户定稿）：
	//   · 「全场最大或最小」本就包含「之一」（并列）的情况；
	//   · 「变为」是**状态跃迁**：从「非极值」跳到「极值」才触发；一直处于极值时反复变动不重复触发。
	//
	// 实现要点：
	//   ① 攻击范围变化没有统一的引擎事件，监听一组**可能改变攻距**的事件：
	//      equipAfter（换武器/马）、loseAfter（失去装备）、gainAfter、phaseBegin（回合开始重算）。
	//   ② 「变为」用状态跃迁：storage.threed_jinggou_last 记「上一次是否处于极值」。
	//      · 主效果（普通执行）读**旧值**：当前极值 && 旧值非 true ⇒ 触发；
	//      · track 子技能（lastDo 最后执行）无条件把 last 更新为「当前是否极值」。
	//      这样「离开极值」时 filter 虽不触发，但 track 会把 last 置 false，下次再进极值能再触发。
	//   ③ 第二段「不因此技能造成伤害后」= 本技能造成的那次伤害未真正扣血（被防止/免疫/目标被保护）。
	//      判据：damage 前后对比目标 hp，hp 未降（且目标未以其它方式绕过）即视为「没造成伤害」。
	//      兑现 = 令一名角色本轮攻击范围 +1 或 -1（范本 B：attackRange.png mark，roundEnd 过期）。
	threed_jinggou: {
		audio: 2,
		locked: true,
		forced: true,
		// 初始对齐：记自己「上次攻击范围数值」和「上次极值类型」，避免开局第一次事件误判为「刚变为极值」
		init(player) {
			player.storage.threed_jinggou_last_num = player.getAttackRange(false);
			player.storage.threed_jinggou_last_kind = lib.threed_jinggouExtremeKind(player);
		},
		// ⚠️ global 事件是**任何角色**牌区/回合变化都派发：别人装装备会改变全场「最大/最小」阈值，
		//    可能让我被动成为极值，但**我的攻击范围数值根本没变**——那不是「我的攻击范围变为极值」，不该触发。
		//    所以 filter 必须要求「自己的攻击范围数值真的变了」（curNum !== lastNum）才继续判极值。
		trigger: { global: ["equipAfter", "loseAfter", "gainAfter", "phaseBegin"] },
		filter(event, player) {
			if (!player.isIn()) return false;
			const curNum = player.getAttackRange(false);
			// ① 自己的攻击范围数值没变 → 不是「我的攻击范围变为」，直接排除（解决“别人装装备误触发”）
			if (curNum === player.storage.threed_jinggou_last_num) return false;
			// ② 变化后必须处于极值
			const kind = lib.threed_jinggouExtremeKind(player);
			if (!kind) return false;
			// ③ 且极值类型与上次不同（非极值→极值、max↔min、↔both 都算“变为”；一直 max 只是数值变不算）
			return kind !== player.storage.threed_jinggou_last_kind;
		},
		async content(event, trigger, player) {
			if (!player.isIn()) return;
			// 先记下当前状态，保证同一状态下连续事件不再触发（主效果自己置位，不依赖 track 顺序）
			player.storage.threed_jinggou_last_num = player.getAttackRange(false);
			player.storage.threed_jinggou_last_kind = lib.threed_jinggouExtremeKind(player);
			// 「须对一名角色造成1点伤害」走公共结算体（与后半段主动补判共用同一套伤害+标记逻辑）
			await lib.threed_jinggouTryDamage(player);
		},
		onremove(player) {
			delete player.storage.threed_jinggou_last_num;
			delete player.storage.threed_jinggou_last_kind;
		},
		subSkill: {
			// 状态同步：任何相关事件后，把 last_num/last_kind 对齐到当前真实状态。
			// ⚠️ 必须 lastDo（最后执行）：主效果（普通）先读**旧值**判断「是否变为极值」，本技能最后再更新基准；
			//    若这里先跑，会把基准改成当前值，主效果 filter 判 curNum===lastNum 恒真 → 永不触发。
			track: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				lastDo: true,
				trigger: { global: ["equipAfter", "loseAfter", "gainAfter", "phaseBegin"] },
				filter(event, player) {
					return player.isIn();
				},
				async content(event, trigger, player) {
					player.storage.threed_jinggou_last_num = player.getAttackRange(false);
					player.storage.threed_jinggou_last_kind = lib.threed_jinggouExtremeKind(player);
				},
			},
			// 攻击范围 ±1（本轮）的可见 mark 载体（范本 B：attackRange.png，不写 mark/marktext）
			range: {
				audio: false,
				charlotte: true,
				forced: true,
				popup: false,
				onremove: true,
				markimage: "image/card/attackRange.png",
				intro: {
					name: "精彀",
					content(storage, player) {
						return `<li>攻击范围${storage >= 0 ? "+" : ""}${storage}（本轮）<br><li>当前攻击范围：${player.getAttackRange(false)}`;
					},
				},
				mod: {
					attackRange(player, num) {
						const add = player.storage.threed_jinggou_range;
						if (typeof add == "number") return Math.max(0, num + add);
					},
				},
			},
			// 第二段：「当你不因此技能造成伤害后」= 你（source）造成伤害后，若该伤害**不是**精彀第一段造成的，
			// 则令一名角色本轮攻击范围 +1 或 -1。精彀第一段给那次 damage 打了 threed_jinggou_damage 标记排除。
			nodamage: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { source: "damageSource" },
				filter(event, player) {
					// 排除精彀自己造成的那次伤害；其余的伤害（用牌/技能等任何来源）都触发
					return !event.threed_jinggou_damage;
				},
				async content(event, trigger, player) {
					await lib.threed_jinggouNoDamage(player);
				},
			},
		},
		group: ["threed_jinggou_track", "threed_jinggou_nodamage"],
	},

	// === 末焱（3D11J007 刘宠）===
	// 描述：每轮开始时，你可以亮出牌堆顶的三张牌，令一名角色选择并获得其中至少一张牌；本轮其受到伤害时，
	//       若其手牌数不大于X，此伤害+X（X为其此次得到的牌数）。
	//
	// 七问：
	//   ① 谁：你（player）亮牌、指定目标；目标自己选牌并获得；加成作用于「其」（目标）受到的伤害。
	//   ② 何时：每轮开始时 = global:"roundStart"（content.js:4143-4146，在 roundStart 角色的 phase 事件上派发，
	//      全体角色都会收到）；伤害侧是 damageBegin 修改窗（本技能用 damageBegin2，目标侧技能惯例）。
	//   ③ 条件：发动 = 你「可以」，牌堆顶有牌；「一名角色」= 任意存活角色（含自己）。
	//      伤害侧条件 = 本轮该角色有记录且其当前手牌数 <= X。
	//   ④ 代价：无牌面代价；「选择并获得其中至少一张」是目标须执行的选择（selectButton 下限 1），
	//      你自己的发动有取消路径（cost 里取消 = 不发动）。
	//   ⑤ 效果：亮出（showCards）→ 选择并获得（chooseButton + gain）→ 记 X → 本轮改伤害数值。
	//   ⑥ 持续：本轮。两条落法都用到：
	//      · 效果本体 → 给目标挂临时技 threed_moyan_effect（addTempSkill 到 roundEnd，过期自动 removeSkill，
	//        引擎顺带清 storage，player.js:11497-11524）；
	//      · 数值 X → 目标 storage.threed_moyan_effect（数字）；施术者 storage.threed_moyan_x 只留作显示。
	//   ⑦ 边界：牌堆顶不足三张时按实际张数（get.cards 会在需要时洗牌，极端 0 张则不执行）；
	//      目标中途离场则跳过（isIn 检查）；伤害侧用 event.player（damageBegin 的 player 就是受伤者）。
	//
	// 原生取证（同模式 3+）：
	//   · 「每轮开始时亮出牌堆顶N张 + 角色选并获得」：jsrg_new_lirang character/jsrg.js:10501-10538
	//     （global:"roundStart" → get.cards(4) → game.cardsGotoOrdering → showCards → chooseButton
	//      → gain("gain2") → filterInD 收尾）；dcsbchengce character/xianding.js:11423 同族（roundStart + 牌堆顶）。
	//   · 「本轮记住 目标+数值」：本扩既有范式 threed_zhuanshe（storage 记 [playerid] + addTempSkill + 清理）；
	//     原生不写对象 storage 的变体是 addTempSkill(..., {global:"roundEnd"}) 与 target.when({global:"roundEnd"})，
	//     见 dcsbchengce character/xianding.js:11516、psxiebing character/offline.js:35071。
	//   · 「受到伤害时改数值」：trigger.num += X（伤害与体力类技能写法.md 骨架 A；原生 kotarou_rewrite_damage key.js:1308）。
	//   · 「其手牌数」在 damageBegin 读 trigger.player.countCards("h")，即受伤瞬间的手牌数。
	//
	// 呈现：
	//   · 受害者：threed_moyan_effect 自带 mark + intro（content 的 $ 由引擎用 storage 填）。
	//   · 施术者：threed_moyan 用自定义 markcount（对象 storage 默认数不出角标，player.js:4705-4730），
	//     intro.content 列出本轮谁拿到了几张。
	//   · 规则文本不随状态变，不需要 dynamicTranslate。
	// AI：发动意愿在 cost 的 chooseTarget ai 里（取消 = 不发）；选牌由目标按 get.value 决定。
	threed_moyan: {
		audio: 2,
		trigger: { global: "roundStart" },
		// 施术者侧只保留 storage.threed_moyan_x 记账（供「不因末焱造成伤害」等查询），
		// 不再显示「焱」mark（用户定稿：去掉施术者的「焱」标记，只保留受害者身上的「末焱·加成」mark）。
		async cost(event, trigger, player) {
			// 一处「可以」：目标任意存活角色（含自己）；取消 = 不发动
			const result = await player
				.chooseTarget(get.prompt2("threed_moyan"), [1, 1], (card, player2, target) => {
					return target.isIn();
				})
				.set("prompt", "末焱：亮出牌堆顶三张牌，令一名角色选择并获得其中至少一张牌")
				.set("ai", (target) => {
					const player2 = get.player();
					if (target == player2) {
						return player2.hp >= 3 || player2.countCards("h") >= 3 ? 10 : 3;
					}
					const att = get.attitude(player2, target);
					if (att > 0 && target.hp >= 3 && target.countCards("h") >= 2) return att + 4;
					return att > 0 ? att : -2;
				})
				.forResult();
			event.result = {
				bool: !!result?.bool && !!result?.targets?.length,
				targets: result?.targets || [],
			};
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			const cards = get.cards(3);
			if (!cards.length) return;
			await game.cardsGotoOrdering(cards);
			player.logSkill("threed_moyan", target);
			await player.showCards(cards, `${get.translation(player)}发动了「末焱」`);
			// 「亮出」→ 牌进处理区（"o"）；把它当作本次选择的候选
			const gains = cards.filter((card) => get.position(card, true) == "o");
			if (!gains.length) return;
			const result = await target
				.chooseButton(["末焱：获得其中至少一张牌", gains], [1, gains.length], true)
				.set("ai", (button) => {
					const me = get.player();
					const selected = ui.selected.buttons;
					const val = get.value(button.link, me);
					if (!selected.length) return val;
					if (me.hp <= 2 && me.countCards("h") + selected.length <= 2 && val < 7) return -1;
					if (get.event().gains.length <= selected.length + 1) return 0;
					return val;
				})
				.set("gains", gains)
				.set("complexSelect", true)
				.forResult();
			const take = (result?.links || []).filter((card) => card && get.position(card, true) == "o");
			if (!take.length) {
				// 兜底：真拿不到就不记 X，牌回牌堆顶
				await game.cardsGotoPile(
					cards
						.filter((card) => get.position(card, true) == "o")
						.slice()
						.reverse(),
					"insert"
				);
				return;
			}
			const x = take.length;
			await target.gain(take, "gain2");
			const remain = gains.filter((card) => get.position(card, true) == "o");
			if (remain.length) {
				await game.cardsDiscard(remain);
			}
			if (!target.isIn()) return;
			// ① 本轮效果的载体：临时技到 roundEnd（引擎到期 removeSkill，顺带清 storage）
			target.addTempSkill("threed_moyan_effect", "roundEnd");
			target.storage.threed_moyan_effect = x;
			target.markSkill("threed_moyan_effect");
			// ② 施术者侧记录（仅记账，供查询；不再显示「焱」mark）
			if (!player.storage.threed_moyan_x) player.storage.threed_moyan_x = {};
			player.storage.threed_moyan_x[target.playerid] = x;
		},
		onremove(player) {
			// 技能被移除时把显示记录一并清掉；已挂到别人身上的临时技按 roundEnd 自行过期
			delete player.storage.threed_moyan_x;
		},
		group: ["threed_moyan_clear"],
		subSkill: {
			clear: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "roundEnd" },
				filter(event, player) {
					return !!player.storage.threed_moyan_x;
				},
				async content(event, trigger, player) {
					delete player.storage.threed_moyan_x;
				},
			},
			// 目标侧：本轮其受到伤害时，若手牌数不大于X，此伤害+X
			effect: {
				charlotte: true,
				locked: true,
				forced: true,
				mark: true,
				intro: {
					name: "末焱·加成",
					content: "本轮你受到伤害时，若你的手牌数不大于$，此伤害+$。",
				},
				trigger: { global: "damageBegin2" },
				filter(event, player) {
					if (event.player != player) return false;
					const x = typeof player.storage.threed_moyan_effect == "number" ? player.storage.threed_moyan_effect : 0;
					return x > 0 && player.countCards("h") <= x;
				},
				async content(event, trigger, player) {
					const x = typeof player.storage.threed_moyan_effect == "number" ? player.storage.threed_moyan_effect : 0;
					if (x <= 0) return;
					trigger.num += x;
					game.log(player, "的「末焱」令此伤害+", x);
				},
			},
		},
	},
	// ---- 辩亡 ----
	// 七问：
	//   谁   = 陆机发动；对象「一名角色」（不限，含自己）。
	//   何时 = ①damageBefore / loseHpBefore；②recoverBefore（按当前转换态）。
	//   条件 = 该角色此刻真做得成：扣减类要 hp>1（扣到 0 必进濒死 ⇒ 视为做不成）；回复类要 hp<maxHp
	//          （满血时 recover 自己就截断成 0，content.js:11362-11365）。
	//   代价 = 每回合限一次（本回合内任一态发动过都算已用）。
	//   效果 = 取消并记录；回合结束时按入队顺序结算，原对象做不成时可改由另一名做得成的角色结算之。
	//   持续 = 至本回合结束。
	//   边界 = 目标死亡/离场直接丢弃；重放只搬数值与归因字段（不带内部状态）。
	threed_bianwang: {
		audio: 2,
		// 二态转换技：布尔翻转（player.js:2283-2320），只能 changeZhuanhuanji，不手改 storage
		zhuanhuanji: true,
		dynamicTranslate(player, skill) {
			const fn = lib.dynamicTranslate?.threed_bianwang;
			return typeof fn == "function" ? fn(player, skill) : lib.translate?.threed_bianwang_info || "辩亡";
		},
		init(player, skill) {
			if (typeof player.storage[skill] != "boolean") player.storage[skill] = false;
		},
		onremove(player, skill) {
			delete player.storage[skill];
			delete player.storage.threed_bianwang_used;
		},
		// 两态是不同时机 + 回合结束时的统一结算，按 R2 拆 subSkill + group
		group: ["threed_bianwang_damage", "threed_bianwang_recover", "threed_bianwang_flush"],
		subSkill: {
			// ① 受到伤害或失去体力结算开始
			damage: {
				trigger: {
					global: ["damageBefore", "loseHpBefore"],
					player: ["damageBefore", "loseHpBefore"],
				},
				filter(event, player) {
					if (!player.isIn()) return false;
					// 当前转换态必须是①（false = ①）
					if (player.storage.threed_bianwang) return false;
					if (lib.threedLujiUsedInRound(player)) return false;
					if (!lib.threedLujiIsHpLoss(event)) return false;
					// 不接自己重放出来的那一次
					if (event.threed_luji_replay) return false;
					if (!(event.num > 0)) return false;
					if (!lib.threedLujiPhase(event)) return false;
					return lib.threedLujiCanSettle(event, event.player);
				},
				async cost(event, trigger, player) {
					const target = trigger.player;
					const str = lib.threedLujiIsDamage(trigger) ? "受到伤害" : "失去体力";
					const result = await player
						.chooseBool(`辩亡：是否令${get.translation(target)}${str}的结算推迟至本回合结束时？`)
						.set("ai", () => {
							const me = get.player();
							const t = get.event().target;
							const trig = get.event().getTrigger();
							if (!t || !trig) return false;
							const att = get.attitude(me, t);
							const boosted = me.hasSkill("threed_kuangnan_boost");
							const num = trig.num || 1;
							if (att < 0) return boosted && get.damageEffect(t, trig.source, me, trig.nature) > 0;
							if (att > 0) {
								if (boosted && t.hp > num) return false;
								return t.hp <= num || (t.hp + t.hujia <= num + 1 && num >= 2);
							}
							return false;
						})
						.set("target", target)
						.forResult();
					if (!result?.bool) {
						event.result = { bool: false };
						return;
					}
					event.result = { bool: true, targets: [target] };
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					const phase = lib.threedLujiPhase(trigger);
					if (!phase || !target) return;
					// 先入队再取消（取消会派发 Cancelled，这里用 notrigger 挡掉，顺序仍写稳）
					lib.threedLujiQueue(phase).push({ player: target, evt: trigger });
					lib.threedLujiMarkUsed(player);
					player.changeZhuanhuanji("threed_bianwang");
					player.line(target);
					game.log(target, lib.threedLujiIsDamage(trigger) ? "受到的伤害" : "失去的体力", "将推迟至本回合结束时结算");
					trigger.cancel(true, null, "notrigger");
				},
			},
			// ② 回复体力前
			recover: {
				trigger: {
					global: "recoverBefore",
					player: "recoverBefore",
				},
				filter(event, player) {
					if (!player.isIn()) return false;
					// 当前转换态必须是②（true = ②）
					if (!player.storage.threed_bianwang) return false;
					if (lib.threedLujiUsedInRound(player)) return false;
					if (event.threed_luji_replay) return false;
					if (!(event.num > 0)) return false;
					if (!lib.threedLujiPhase(event)) return false;
					return lib.threedLujiCanSettle(event, event.player);
				},
				async cost(event, trigger, player) {
					const target = trigger.player;
					const result = await player
						.chooseBool(`辩亡：是否令${get.translation(target)}回复体力的结算推迟至本回合结束时？`)
						.set("ai", () => {
							const me = get.player();
							const t = get.event().target;
							if (!t) return false;
							const att = get.attitude(me, t);
							if (att < 0) return t.hp <= 1 || t.isDying();
							if (att > 0 && me.hasSkill("threed_kuangnan_boost")) {
								return t.hp > 1 && t.getDamagedHp() >= 2;
							}
							return false;
						})
						.set("target", target)
						.forResult();
					if (!result?.bool) {
						event.result = { bool: false };
						return;
					}
					event.result = { bool: true, targets: [target] };
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					const phase = lib.threedLujiPhase(trigger);
					if (!phase || !target) return;
					lib.threedLujiQueue(phase).push({ player: target, evt: trigger });
					lib.threedLujiMarkUsed(player);
					player.changeZhuanhuanji("threed_bianwang");
					player.line(target);
					game.log(target, "的回复体力", "将推迟至本回合结束时结算");
					trigger.cancel(true, null, "notrigger");
				},
			},
			// 本回合结束时的统一结算（主效果的一部分，进 group，不单独可见）
			flush: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "phaseAfter" },
				filter(event, player) {
					if (!player.isIn()) return false;
					// 只结算「本回合」：宿主回合就是 phaseAfter 的那个角色本身
					return !!event.player && Array.isArray(event.threed_luji_bw) && event.threed_luji_bw.length > 0;
				},
				async content(event, trigger, player) {
					await lib.threedLujiFlush(player, trigger);
				},
			},
		},
	},

	// ---- 匡难（昂扬技）----
	// 描述：昂扬技，一名角色的回合开始时，你可以令其攻击范围内的一名已受伤角色回复1点体力。
	//   激昂：后者造成或前者受到伤害；且此伤害事件发动的回合结束时，你发动“辩亡”中结算的伤害值或回复值+1。
	//
	// 昂扬技原生范式（twlijian / twquanqian，character/tw.js:12019-12119 / 12323）：
	//   · `sunbenSkill: true` 打标记；
	//   · 主效果发动后 `awakenSkill(主技)` 让主技失效（进 disabledSkills，按钮变灰）；
	//   · 挂一个 `sunben` 子技能监听「激昂条件」，满足时 `restoreSkill(主技)` 恢复。
	//   本技能沿用这套：激昂 =「后者（回复目标）造成 / 前者（本回合角色）受到伤害」。
	//
	// 七问：
	//   谁   = 陆机发动；对象 =「其」（本回合角色）攻击范围内的一名已受伤角色（inRange 含其自己）。
	//   何时 = ①一名角色的回合开始时（global phaseBegin）；②激昂条件 = 后者造成 / 前者受到伤害（damageBegin1）。
	//   条件 = 不在激昂失效态；存在合法目标。
	//   代价 = 发动后进入激昂失效态（awakenSkill），直到后者造成 / 前者受到伤害。
	//   效果 = 其回复 1 点体力；激昂触发的那次伤害事件所在回合结束时，陆机发动辩亡结算的伤害值/回复值+1
	//          （本回合内有效，挂「辩亡增伤」mark 在陆机身上，辩亡重放时读取加值）。
	//   持续 = 激昂失效到条件满足；辩亡 +1 只到该回合结束（phaseAfter 清）。
	//   边界 = 「前者」离场则不解除（isIn 恒 false）；目标离场/满血则不发动（filter 已挡）。
	threed_kuangnan: {
		audio: 2,
		sunbenSkill: true,
		trigger: { global: "phaseBegin" },
		filter(event, player) {
			if (!player.isIn()) return false;
			// 激昂失效期整段禁用（awakenSkill 之后；awakenedSkills 是数组，用 includes）
			if (player.awakenedSkills?.includes?.("threed_kuangnan")) return false;
			return lib.threedLujiKuangnanTargets(event.player).length > 0;
		},
		async cost(event, trigger, player) {
			const owner = trigger.player;
			const list = lib.threedLujiKuangnanTargets(owner);
			if (!list.length) {
				event.result = { bool: false };
				return;
			}
			const result = await player
				.chooseTarget(
					`匡难：令${get.translation(owner)}攻击范围内的一名已受伤角色回复1点体力`,
					(card, player2, target) => target.isIn() && list.includes(target) && target.isDamaged(),
					false
				)
				.set("ai", (target) => {
					const me = get.player();
					const ownerAtt = get.attitude(me, owner);
					return get.recoverEffect(target, me, me) * (ownerAtt < 0 ? 1.3 : 1);
				})
				.forResult();
			const target = result?.bool ? result.targets?.[0] : null;
			if (!target) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cost_data: { owner }, targets: [target] };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			const owner = event.cost_data?.owner || trigger.player;
			if (!target || !owner) return;
			// 「若你（陆机）于该回复体力事件中能发动辩亡，基数+1」：判据复用辩亡的可结算判定，两技同源
			let base = 1;
			const probe = { name: "recover" };
			if (
				player.hasSkill("threed_bianwang") &&
				player.storage.threed_bianwang === true &&
				!lib.threedLujiUsedInRound(player) &&
				lib.threedLujiCanSettle(probe, target)
			) {
				base += 1;
			}
			player.logSkill("threed_kuangnan", [target, owner]);
			await target.recover(base);
			// 激昂失效：主技变灰，挂 sunben 载体等「后者造成 / 前者受到伤害」
			player.awakenSkill("threed_kuangnan");
			player.addSkill("threed_kuangnan_sunben");
			player.storage.threed_kuangnan_sunben = { former: owner.playerid, latter: target.playerid };
			// 失效态 mark：显示具体角色名（谁造成 / 谁受到伤害后解除）
			player.markSkill("threed_kuangnan_sunben");
			game.log(player, "进入激昂状态，直到", target, "造成或", owner, "受到伤害前，不能再次发动", "#y匡难");
		},
		onremove(player) {
			player.storage.threed_kuangnan_sunben && delete player.storage.threed_kuangnan_sunben;
			if (player.hasSkill("threed_kuangnan_sunben")) player.removeSkill("threed_kuangnan_sunben");
			if (player.hasSkill("threed_kuangnan_boost")) player.removeSkill("threed_kuangnan_boost");
		},
		subSkill: {
			// 激昂条件满足：后者造成 / 前者受到伤害 → 恢复主技；且该伤害事件所在回合结束时辩亡 +1
			sunben: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				mark: true,
				marktext: "昂",
				intro: {
					name: "匡难·激昂",
					content(storage, player) {
						const data = player.storage.threed_kuangnan_sunben;
						if (!data) return "（激昂已解除）";
						const latter = game.playerMap?.[data.latter];
						const former = game.playerMap?.[data.former];
						const latterName = latter ? get.translation(latter) : "？";
						const formerName = former ? get.translation(former) : "？";
						return `激昂：${latterName}造成伤害，或${formerName}受到伤害后，恢复【匡难】。`;
					},
				},
				trigger: { global: "damageBegin1" },
				filter(event, player) {
					const data = player.storage.threed_kuangnan_sunben;
					if (!data) return false;
					const latter = game.playerMap?.[data.latter];
					const former = game.playerMap?.[data.former];
					return (!!latter && event.source === latter) || (!!former && event.player === former);
				},
				async content(event, trigger, player) {
					// 激昂条件达成：恢复主技、清失效 mark
					delete player.storage.threed_kuangnan_sunben;
					player.removeSkill("threed_kuangnan_sunben");
					if (player.hasSkill("threed_kuangnan", null, null, false)) player.restoreSkill("threed_kuangnan");
					// 「此伤害事件发动的回合结束时，你发动辩亡中结算的伤害值或回复值+1」
					// 挂「辩亡增伤」mark 在自己身上，辩亡重放时读取加值；回合结束（phaseAfter）清除
					player.addSkill("threed_kuangnan_boost");
					player.storage.threed_kuangnan_boost_key = lib.threedLujiRoundKey();
					player.markSkill("threed_kuangnan_boost");
					game.log(player, "激昂触发：恢复", "#y匡难", "，本回合发动", "#y辩亡", "结算的伤害值或回复值+1");
				},
			},
			// 辩亡 +1：本回合内有效，挂在陆机身上（mark 显示），phaseAfter 清除。
			// 真正的加值在 lib.threedLujiSettle 里读 player.storage.threed_kuangnan_boost_key 判定「本回合」。
			boost: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				mark: true,
				marktext: "增",
				onremove: true,
				intro: {
					name: "匡难·辩亡增伤",
					content: "本回合你发动【辩亡】结算的伤害值或回复值+1。",
				},
				trigger: { global: "phaseAfter" },
				filter(event, player) {
					// 只在本回合结束时清：phaseAfter 的回合若与挂 mark 时的回合键一致即清
					return !!player.storage.threed_kuangnan_boost_key && lib.threedLujiRoundKey() === player.storage.threed_kuangnan_boost_key;
				},
				async content(event, trigger, player) {
					delete player.storage.threed_kuangnan_boost_key;
					player.removeSkill("threed_kuangnan_boost");
					game.log(player, "本回合的", "#y辩亡", "增伤效果结束");
				},
			},
		},
	},
	// === 惠理（3D11J005 骆统）===
	// 描述：每轮开始时，你将以下标记补至1枚：“民”~基本牌，“政”~锦囊牌，“军”~装备牌；
	//   当你成为牌的目标时，你弃对应的上述标记；当你弃标记时，你可以令一名角色摸一张牌。
	//
	// 七问：
	//   谁   = 你（补标记 / 成为目标时弃标记的当事人 / 弃标记后可令任意一名角色摸牌）。
	//   何时 = ①「每轮开始时」= global:"roundStart"（引擎在 content.js:4143-4145 每轮派发一次）；
	//          ②「当你成为牌的目标时」= player:"useCardToTargeted"，该时机触发事件上的 event.target
	//             就是「成为这张牌目标的那个角色」（content.js:9366-9387：next.target = target），
	//             所以这是本时机下「player == 目标」的标准写法（原生 sbxueyi character/sb.js:6822、
	//             nsweiyuan character/diy.js:3820 同形）；
	//          ③「当你弃标记时」= 监听 `removeMark` 事件（见下）。
	//   条件 = ② 只在对应类别标记 >0 时有效果；① 锁定。
	//   代价 = ② 弃掉一枚对应标记。
	//   效果 = ③ 令一名角色摸一张牌。
	//   持续 = 标记跨轮常驻（数字 storage），每轮「补至1枚」重新计算。
	//   边界 = 延时锦囊 get.type2 也是 trick，按「锦囊牌」→ 政 归类；虚拟牌按 get.type 正常映射；
	//          同一张牌指定你多次就逐次结算；标记为 0 时不派发事件、不询问、不出日志。
	//
	// 呈现（三种标记必须可见）：
	//   三个子技能 min/zheng/jun 各是一个 `mark: true` 的数字 mark（图标字 民/政/军），storage 就是数字 0/1；
	//   角标由引擎按数字 storage 自动渲染（player.js:4716-4717），标题取内嵌 `name`
	//   （game/index.js:8245-8249 把 subSkill.name 注册成翻译），marktext 另写一份 `_bg`（game/index.js:8253-8255）
	//   保证图标字是「民/政/军」而不是技能名首字。原生「多个独立效果各一个 mark」同款：
	//   mjdingyi 的 0/1/2/3（character/shiji.js:8587）、potzhuangshi_directHit（character/bingshi.js:4410）。
	//   不用 markAuto：markAuto 的 storage 是数组，本标记是 0/1 的数值状态，数字走 addMark/removeMark 才对。
	//   三个子技能只当「看得见的容器」，自身没有触发时机；事件监听全在父技能上（同一技能对象不能写
	//   两套 filter/content，R2）。
	threed_huili: {
		audio: 2,
		// 「补至1枚」是锁定的；「弃标记→摸一张牌」那半句的可选性在被监听子技能的询问里取消
		forced: true,
		group: ["threed_huili_min", "threed_huili_zheng", "threed_huili_jun", "threed_huili_draw"],
		// ⚠️ 三个 mark 子技能必须**显式 addSkill** 才会常驻显示：
		//    addMark() 内部只调 markSkill()，而 markSkill 建出的 mark 节点要求技能在 player.skills 里才稳定
		//    （原生 mjdingyi 的 mark 子技能也是在 content 里 target.addSkill(skill) 挂上去的，shiji.js:8627）。
		//    只靠 group 展开只注册 trigger，不会把纯 mark 子技能 addSkill ⇒ 技能栏看不到 民/政/军 标记。
		//    失去惠理时 onremove 一并摘掉（marks/storage 由 removeSkill 自动清）。
		init(player, skill) {
			for (const id of ["threed_huili_min", "threed_huili_zheng", "threed_huili_jun"]) {
				if (!player.hasSkill(id, null, null, false)) player.addSkill(id);
			}
			// 开局先按「补至1枚」对齐一次（每轮 roundStart 也会再补）
			lib.threed_huili.refill(player);
		},
		onremove(player) {
			for (const id of ["threed_huili_min", "threed_huili_zheng", "threed_huili_jun"]) {
				if (player.hasSkill(id, null, null, false)) player.removeSkill(id);
			}
		},
		// 「每轮开始补至1枚」= global:"roundStart"；「当你成为牌的目标时」= **target**:"useCardToTargeted"。
		// ⚠️ 成为目标必须用 `target:` 角色，不能用 `player:`：`player:"useCardToTargeted"` 的 player 是「出牌者」
		//    而不是「目标」，自己出牌给自己时会碰巧命中，回合外别人对你用【桃】就永远触发不到（本次 bug 根因）。
		trigger: { global: "roundStart", target: "useCardToTargeted" },
		filter(event, player, name) {
			if (name == "roundStart" || event.name == "roundStart") return true;
			// target:"useCardToTargeted"：本时机被触发的就是「成为目标的那个角色」，即 player 自己
			if (event.target != player) return false;
			return !!lib.threed_huili.typeOfCard(event.card);
		},
		async content(event, trigger, player) {
			if (event.triggername == "roundStart" || trigger.name == "roundStart") {
				// 兜底：确保三个可见 mark 技能在位（init 之外，防止个别加载路径漏挂）
				for (const id of ["threed_huili_min", "threed_huili_zheng", "threed_huili_jun"]) {
					if (!player.hasSkill(id, null, null, false)) player.addSkill(id);
				}
				// 「补至1枚」：三种标记各补满到 1（setMark 语义：多了移除、少了补上）
				const changed = lib.threed_huili.refill(player);
				if (!changed) return;
				player.logSkill("threed_huili");
				game.log(player, "将", "#g【惠理·民】【惠理·政】【惠理·军】", "补至各1枚");
				return;
			}
			const type = lib.threed_huili.typeOfCard(trigger.card || event.card);
			if (!type || lib.threed_huili.count(player, type) <= 0) return;
			player.logSkill("threed_huili");
			game.log(player, "成为", trigger.card || event.card, "的目标，弃置了", `#g【惠理·${lib.threed_huili.typeName(type)}】`);
			lib.threed_huili.remove(player, type, { num: 1 });
		},
		subSkill: {
			min: {
				name: "惠理·民",
				charlotte: true,
				mark: true,
				marktext: "民",
				intro: {
					name: "惠理·民",
					content(storage, player) {
						return lib.threed_huili.introText(player, "basic");
					},
				},
			},
			zheng: {
				name: "惠理·政",
				charlotte: true,
				mark: true,
				marktext: "政",
				intro: {
					name: "惠理·政",
					content(storage, player) {
						return lib.threed_huili.introText(player, "trick");
					},
				},
			},
			jun: {
				name: "惠理·军",
				charlotte: true,
				mark: true,
				marktext: "军",
				intro: {
					name: "惠理·军",
					content(storage, player) {
						return lib.threed_huili.introText(player, "equip");
					},
				},
			},
			// 「当你弃标记时，你可以令一名角色摸一张牌」——所有弃标记路径的统一监听点。
			// 监听引擎自己也会派发的 `removeMark` 事件（player.js:4606-4613 的形状：
			// player / num / markName / log + forceDie + includeOut + emptyEvent），
			// 统一入口 lib.threed_huili.remove 派发同一形状的事件 → 任何路径弃标记都会走到这里。
			draw: {
				charlotte: true,
				sourceSkill: "threed_huili",
				trigger: { global: "removeMark" },
				forced: true,
				popup: false,
				filter(event, player) {
					if (event.player != player) return false;
					return lib.threed_huili.types.includes(lib.threed_huili.typeOfMark(event.markName));
				},
				async content(event, trigger, player) {
					const typeName = lib.threed_huili.typeName(lib.threed_huili.typeOfMark(trigger.markName));
					// 「可以」：chooseTarget 不带 forced，取消即不摸
					const result = await player
						.chooseTarget(`惠理：你弃置了【惠理·${typeName}】，是否令一名角色摸一张牌？`, (card, me, target) => {
							return !!target?.isIn();
						})
						.set("ai", (target) => get.effect(target, { name: "draw" }, get.player(), get.player()))
						.forResult();
					if (!result?.bool || !result.targets?.length) return;
					player.logSkill("threed_huili", result.targets);
					player.line(result.targets, "green");
					await game.asyncDraw(result.targets);
				},
			},
		},
	},

	// === 直疏（3D11J005 骆统）===
	// 描述：出牌阶段，若你有“惠理”标记，你可以令一名其他角色使用一张牌，若其以此法使用了牌，你须选择一项：
	//   1.移去对应标记，其回复1点体力；2.你使用相同类型的一张牌；3.本阶段“直疏”失效。
	//   说明（用户定稿）：其使用的牌**不受标记限制**；没有对应类别的标记时，不能选择第 1 项。
	//
	// 七问：
	//   谁   = 你（发动者）→ 一名其他角色（描述里的「其」）→ 其用牌后由「你」选择后续。
	//   何时 = 出牌阶段主动技（enable: "phaseUse"）。
	//   条件 = 你有任一「惠理」标记（民/政/军任一 >0），且场上有其他角色。
	//   代价 = 其用牌后你须三选一（1 移去对应标记并令其回复 / 2 自己使用同类型牌 / 3 本阶段直疏失效）。
	//   效果 = 其使用一张牌（任意类型）；随后按你所选项结算。
	//   持续 = 选项 3 的「本阶段失效」用 addTempSkill(..., "phaseUseAfter") 承载。
	//   边界 = 其未使用牌 → 无后续（描述只对「使用了牌」规定后续）；其用牌类别若你没有对应标记 → 禁选 1；
	//          你使用同类型牌时，若你也没有该类别的牌 → 该选项退化为可选但用不出（用不出则按 3 收尾，避免卡死）。
	threed_zhishu2: {
		audio: 2,
		enable: "phaseUse",
		// 用顶层 filterTarget/selectTarget 让引擎自动选「一名其他角色」执行者（与谤讥等本扩主动技同构），
		// 不要把选目标塞进 content —— enable:phaseUse 主动技靠顶层 filterTarget 才稳定弹出目标选择。
		filterTarget(card, player, target) {
			if (target == player || !target.isIn()) return false;
			if (
				(!player.isUnderControl(true) || _status.auto) &&
				player.storage.threed_zhishu2_tried?.phase === game.phaseNumber &&
				player.storage.threed_zhishu2_tried.targets.includes(target.playerid)
			) {
				return false;
			}
			return true;
		},
		selectTarget: 1,
		filter(event, player) {
			// 有任一惠理标记，且场上存在其他角色可被指定为执行者
			return (
				lib.threed_huili.types.some((type) => lib.threed_huili.count(player, type) > 0) &&
				game.hasPlayer((cur) => cur != player && cur.isIn())
			);
		},
		async content(event, trigger, player) {
			const target = event.target;
			if (!target?.isIn()) return;
			if (player.storage.threed_zhishu2_tried?.phase !== game.phaseNumber) {
				player.storage.threed_zhishu2_tried = { phase: game.phaseNumber, targets: [] };
			}
			player.storage.threed_zhishu2_tried.targets.add(target.playerid);
			player.logSkill("threed_zhishu2", target);
			// ① 令其使用一张牌（任意类型，不受标记限制）
			const useResult = await target
				.chooseToUse({
					prompt: "直疏：请使用一张牌",
					filterCard(card, player2, event2) {
						if (get.itemtype(card) != "card") return false;
						return lib.filter.filterCard(card, player2, event2);
					},
				})
				.forResult();
			// 其未使用牌 → 无后续
			if (!useResult?.bool) return;
			// ② 其使用的牌的类别（对应标记 = 该类别；民/政/军之外返回 null）
			const usedType = lib.threed_huili.typeOfCard(useResult.card || useResult.cards?.[0]);
			const hasMark = !!usedType && lib.threed_huili.count(player, usedType) > 0;
			// 选项 2 「你使用相同类型的一张牌」：必须你 hs 区里确实有该类别、且此刻用得出的牌，才作为可选项出现。
			// 先用 hasCard(类别) 卡一道，再用 lib.filter.filterCard 校验「此刻可用」（次数/距离等）；filterCard 抛错则退回只看类别。
			const canSelfUse =
				!!usedType &&
				player.hasCard((card) => {
					if (get.itemtype(card) != "card") return false;
					if (lib.threed_huili.typeOfCard(card) != usedType) return false;
					try {
						return lib.filter.filterCard(card, player, _status.event);
					} catch (e) {
						return true;
					}
				}, "hs");
			const typeName = usedType ? lib.threed_huili.typeName(usedType) : "";
			const catName = usedType ? lib.threed_zhishu2.catName(usedType) : "牌";
			// ③ 你须选择一项。选项 1 仅当有对应标记、选项 2 仅当你有同类可用牌时出现
			const option1 = `移去「惠理·${typeName}」标记，令${get.translation(target)}回复1点体力`;
			const option2 = `你使用一张${catName}`;
			const option3 = "令本阶段「直疏」失效";
			const choiceList = [];
			const keyMap = [];
			if (hasMark) {
				choiceList.push(option1);
				keyMap.push("remove");
			}
			if (canSelfUse) {
				choiceList.push(option2);
				keyMap.push("self");
			}
			choiceList.push(option3);
			keyMap.push("off");
			// 只有选项 3 可选时，跳过选择直接失效（不再弹一个单选窗）
			if (choiceList.length <= 1) {
				lib.threed_zhishu2.disable(player);
				return;
			}
			const chosen = await player
				.chooseControl(choiceList)
				.set("dialogcontrol", true)
				.set("prompt", `直疏：${get.translation(target)}使用了牌，请选择一项`)
				.set("zs_target", target)
				.set("zs_hasMark", hasMark)
				.set("zs_usedType", usedType)
				.set("zs_len", choiceList.length)
				.set("ai", () => {
					// AI：能回复队友血就优先 1；否则能出同类型牌就 2；都不划算选 3
					const evt = get.event();
					const me = get.player();
					const t = evt.zs_target;
					if (evt.zs_hasMark && t && t.isIn() && t.isDamaged() && get.attitude(me, t) > 0) return 0;
					// 有选项 2（说明 canSelfUse）时，选项 2 的下标 = hasMark ? 1 : 0
					if (evt.zs_usedType && lib.threed_zhishu2.hasCardOfType(me, evt.zs_usedType)) return evt.zs_hasMark ? 1 : 0;
					return evt.zs_len - 1;
				})
				.forResult();
			const key = keyMap[typeof chosen?.index == "number" ? chosen.index : choiceList.length - 1] || "off";
			if (key == "remove") {
				// 1. 移去对应标记，其回复1点
				if (usedType && lib.threed_huili.count(player, usedType) > 0) lib.threed_huili.remove(player, usedType, { num: 1 });
				if (target.isIn() && target.isDamaged()) await target.recover();
				return;
			}
			if (key == "self") {
				// 2. 你使用相同类型的一张牌
				const selfResult = await player
					.chooseToUse({
						prompt: `直疏：请使用一张${catName}`,
						filterCard(card, player2, event2) {
							if (get.itemtype(card) != "card") return false;
							if (lib.threed_huili.typeOfCard(card) != get.event().huiliType) return false;
							if (!lib.filter.filterCard(card, player2, event2)) return false;
							return true;
						},
					})
					.set("huiliType", usedType)
					.forResult();
				// 用不出同类型牌 → 按「本阶段直疏失效」收尾（三项里选2但兑现不了，退化为3，避免卡死）
				if (!selfResult?.bool) lib.threed_zhishu2.disable(player);
				return;
			}
			// 3. 本阶段直疏失效
			lib.threed_zhishu2.disable(player);
		},
		ai: {
			order: 5,
			result: {
				player: 2,
				target(player, target) {
					if (!target || !target.isIn() || target.countCards("h") === 0) return 0;
					const att = get.attitude(player, target);
					if (att <= 0) return -2;
					return target.countCards("h") >= 2 || target.isDamaged() ? 3 : 1.5;
				},
			},
		},
		onremove(player) {
			delete player.storage.threed_zhishu2_tried;
		},
		subSkill: {
			// 「本阶段直疏失效」的载体：只负责 disableSkill/enableSkill 的机制，不需要可见 mark。
			// 独立挂载（不进 group），阶段结束随 addTempSkill 移除并恢复主技。
			off: {
				charlotte: true,
				onremove(player, skill) {
					player.enableSkill(skill);
				},
			},
		},
	},

	// === 仇国（3D11J003 谯周）===
	threed_qiuguo: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { global: "useCard" },
		filter(event, player) {
			if (!event || !event.player || !event.card) return false;
			if (get.name(event.card) != "sha") return false;
			// 已被其它技能抵消的【杀】不再结算，这里也就不再摸牌
			if (event.cancelled) return false;
			return player.isMinHandcard();
		},
		async content(event, trigger, player) {
			player.logSkill("threed_qiuguo", trigger.player);
			await player.draw(1);
			if (trigger.player != player || !player.isIn() || trigger.cancelled) return;
			if (!player.isMinHp()) return;
			// 「你令此【杀】无效」：把整个 useCard 事件作废（zj_wuzhe_effect offline.js:21174-21176 同款）
			trigger.targets.length = 0;
			trigger.all_excluded = true;
			game.log(trigger.card, "对", player, "无效");
			await player.recover();
		},
		ai: {
			effect: {
				player_use(card, player, target) {
					if (typeof card === "object" && card.name === "sha" && player.isMinHandcard()) {
						if (player.isMinHp()) {
							return [0, get.recoverEffect(player, player, player) + 1.5, 0, 0];
						}
						return [1, 1];
					}
				},
			},
			threaten: 1.2,
		},
	},

	// === 谏降（3D11J003 谯周）===
	threed_jiangxiang: {
		audio: 2,
		trigger: { player: "phaseAfter" },
		filter(event, player) {
			if (!lib.threedJiangxiangTriggered(player)) return false;
			return game.hasPlayer((current) => current != player);
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseTarget(
					get.prompt("threed_jiangxiang"),
					"令一名其他角色选择：视为拥有〖仇国〗直到你回合开始；或视为拥有〖黩武〗直到其回合结束",
					lib.filter.notMe
				)
				.set("ai", (target) => {
					const source = get.player();
					return get.attitude(source, target);
				})
				.forResult();
			if (!result?.bool || !result.targets?.length) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cost_data: result.targets[0] };
		},
		async content(event, trigger, player) {
			const target = event.cost_data;
			if (!target || !target.isIn()) return;
			player.logSkill("threed_jiangxiang", target);
			const result = await target
				.chooseControl(["仇国", "黩武"])
				.set("prompt", `谏降：请选择一项（${get.translation(player)}令你选择）`)
				.set("prompt2", "视为拥有〖仇国〗直到其回合开始；或视为拥有〖黩武〗直到你回合结束")
				.set("ai", () => {
					const me = get.player();
					if (_status.currentPhase == me) return me.hp >= 2 && me.countCards("he") >= 2 ? "黩武" : "仇国";
					if (me.isMinHandcard() || me.isMinHp() || me.countCards("h") <= 2) return "仇国";
					return me.countCards("h") >= 3 && me.hp >= 2 ? "黩武" : "仇国";
				})
				.forResult();
			const picked = result?.control == "黩武" ? "黩武" : "仇国";
			if (picked == "仇国") {
				target.storage.threed_jiangxiang_from = player;
				target.addAdditionalSkills("threed_jiangxiang_qiuguo", ["threed_qiuguo"], true);
				target.addTempSkill("threed_jiangxiang_qiuguo", "forever");
				game.log(target, "视为拥有", "#g【仇国】", "直到", player, "的回合开始");
			} else {
				target.addAdditionalSkills("threed_jiangxiang_duwu", ["duwu"], true);
				target.addTempSkill("threed_jiangxiang_duwu", { player: "phaseAfter" });
				game.log(target, "视为拥有", "#g【黩武】", "直到其回合结束");
			}
			target.popup(picked, picked == "仇国" ? "metal" : "fire");
		},
		subSkill: {
			qiuguo: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: "phaseBegin" },
				filter(event, player) {
					return event.player === player.storage.threed_jiangxiang_from;
				},
				async content(event, trigger, player) {
					player.removeSkill("threed_jiangxiang_qiuguo");
				},
				onremove(player) {
					delete player.storage.threed_jiangxiang_from;
					player.removeAdditionalSkills("threed_jiangxiang_qiuguo");
				},
			},
			duwu: {
				charlotte: true,
				onremove(player) {
					player.removeAdditionalSkills("threed_jiangxiang_duwu");
				},
			},
		},
		ai: {
			order: 1,
			result: {
				// 目标由 cost 的 chooseTarget ai 按好感度选出；给队友才是正收益
				player: 1,
			},
		},
	},
	// === 障川（3D11J001 王凌）===
	// 七问：
	//   谁   = 王凌；第二段是「手牌少于王凌的其他角色」需要【闪】时，由王凌顶替。
	//   何时 = 使用/打出窗口（chooseToUse + chooseToRespond 双窗）；第二段钩其他角色这两个窗口的 Begin。
	//   条件 = 场上某色牌严格最多；第二段还要对方手牌少于王凌。
	//   代价 = 用掉一张该颜色的牌。
	//   效果 = ①视为使用/打出【无懈可击】或【闪】；②代替该角色使用/打出【闪】。
	//   持续 = 即时。
	//   边界 = 没素材不能白嫖；「不能转化的牌」= 不属于当前障川色的牌（障川色里的牌都可作素材，
	//          含障川色里的【无懈】/【闪】，星变按「非障川色」挑不能转化的牌，与此口径一致）；
	//          无懈窗必须 hiddenCard（hasWuxie 只认它）。
	//
	// 选型（印牌类技能标准.md）：
	//   轴① 有素材 position "hs" / selectCard 1；轴③ 函数式 viewAs（牌名由窗口定）；
	//   轴④ 无懈必须限 event.type == "wuxie"；轴⑤ 「使用或打出」= chooseToUse + chooseToRespond。
	//   原生参照：kanpo（黑牌当无懈，character/shenhua.js:6391-6438）、longdan_sha/shan（杀闪互转、
	//   双 enable + respondSha/respondShan，character/standard.js:1565-1638）、
	//   jijiu（position "hes" + viewAsFilter，standard.js:2225-2264）、
	//   hujia（代替使用/打出闪，standard.js:445-515）、
	//   stdhuiji_effect（sixiang.js:6310-6365，写 result + responded 顶替他人响应窗）。
	threed_zhangchuan: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		group: ["threed_zhangchuan_rescue"],
		viewAs(cards, player) {
			return lib.threedZhangchuanViewAs(cards, player);
		},
		position: "hes",
		selectCard: 1,
		filterCard(card, player) {
			// 只按「是否当前最多颜色的牌」筛素材（描述：将一张该颜色的牌当【无懈】/【闪】）。
			// ⚠️ 不要照抄 §0.6③ 的 event.skill 自放行守卫：那套骨架的 filterCard 内部会调 event.filterCard
			//    导致递归才需要自放行；这里 lib.threedZhangchuanFilterCard 是纯颜色判断、不递归，
			//    加了守卫反而会在「点技能→backup→event.skill=本技能」的选牌阶段恒为真、绕过颜色限制（可选任意牌）。
			return lib.threedZhangchuanFilterCard(card, player);
		},
		// 无懈窗的通行证（响应与抵消.md）：hasWuxie 只认 hiddenCard / hiddenWuxie / 静态 viewAs.name=="wuxie"。
		// 按牌名收窄，别为其它锦囊开窗——障川只印【无懈】和【闪】。
		hiddenCard(player, name) {
			if (name !== "wuxie" && name !== "shan") return false;
			if (!lib.threedZhangchuanColor()) return false;
			return player.countCards("hes", (card) => lib.threedZhangchuanFilterCard(card, player)) > 0;
		},
		filter(event, player) {
			// 首行放行：技能点选后 filterCard 已被事件接管（印牌类技能标准.md §0.4）
			if (event.skill === "threed_zhangchuan" || event._skill === "threed_zhangchuan") return true;
			if (typeof event.filterCard !== "function") return false;
			// ① 这个窗口需不需要我的牌（函数式 viewAs 引擎不替我判牌名）
			const need = ["shan", "wuxie"].filter((name) => event.filterCard({ name, isCard: true }, player, event));
			if (!need.length) return false;
			// ② 我有没有素材 / 颜色条件成立（filterEnable 从不查素材）
			return need.some((name) => lib.threedZhangchuanCan(player, name, event));
		},
		check(card) {
			const me = get.player();
			const event = _status.event;
			if (event.type === "wuxie") return 8.5 - get.value(card, me);
			return (me.hp <= 1 ? 9.5 : 7.5) - get.value(card, me);
		},
		prompt: "障川：将一张场上颜色最多的颜色的牌当【无懈可击】或【闪】使用或打出",
		ai: {
			// 「使用或打出」双用：两个标签都不拒 arg（印牌类技能标准.md §4）
			respondShan: true,
			skillTagFilter(player) {
				const maxColor = lib.threedZhangchuanColor();
				if (!maxColor) return false;
				return player.hasCard((card) => lib.threedZhangchuanFilterCard(card, player), "hes");
			},
			order(item, player) {
				const event = _status.event;
				// 打出窗的 _status.event.type 是 undefined ⇒ 认 event.name
				if (event?.name === "chooseToRespond") return 3.2;
				if (event?.type === "wuxie") return 8;
				return 3.2;
			},
			useful: -1,
			value: -1,
		},
		subSkill: {
			// 「你可以代替手牌少于你的角色使用或打出【闪】」——第二段。
			// 入口照原生护驾 hujia（standard.js:445-515）与挥战 stdhuiji_effect（sixiang.js:6310-6365）：
			// 钩宿主响应窗口的 Begin，顶替方选一张【闪】，成功就写宿主 result 并置 responded = true；
			// 宿主窗口首步看到 responded 就不再给被替者弹窗（content.js:4525 / :4850）。
			// 与护驾的差别：护驾的牌由护驾者自己出，这里出的是王凌的【闪】，所以王凌自己选牌，
			// 再把 result 交给被替者的事件（content.js:5084 以事件 player 落牌）。
			rescue: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["chooseToUseBegin", "chooseToRespondBegin"] },
				filter(event, player) {
					if (event.responded) return false;
					const target = event.player;
					if (!target || target === player || !target.isIn() || !player.isIn()) return false;
					// 「手牌少于你」
					if (target.countCards("h") >= player.countCards("h")) return false;
					// 只在响应/打出【闪】的窗口里顶替（排除自己出牌阶段的空闲用牌窗）
					if (event.type === "phase") return false;
					// 这个窗口对「被替者」而言要的是【闪】
					if (typeof event.filterCard !== "function") return false;
					if (!event.filterCard({ name: "shan", isCard: true }, target, event)) return false;
					// 王凌自己真的拿得出【闪】：手里有真【闪】，或用障川能印出来
					if (player.hasCards("hs", "shan")) return true;
					return lib.threedZhangchuanCan(player, "shan", event);
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					// 同一窗口内同一角色只问一次：把被替者挂到宿主事件上
					trigger._threedZhangchuanRescue = trigger._threedZhangchuanRescue || [];
					if (trigger._threedZhangchuanRescue.includes(target)) return;
					trigger._threedZhangchuanRescue.push(target);
					const go = await player
						.chooseBool(`障川：是否代替手牌少于你的${get.translation(target)}使用或打出【闪】？`)
						.set("targetx", target)
						.set("ai", () => {
							const { player: player2, targetx } = get.event();
							if (!targetx?.isIn() || targetx === player2) return 0;
							const att = get.attitude(player2, targetx);
							if (att <= 0) return 0;
							const shan = player2.countCards("h", (card) => get.name(card, player2) === "shan");
							if (shan >= 2) return 1;
							if (shan === 1) {
								return player2.hp >= 2 && (targetx.hp <= 1 || targetx.hp < player2.hp);
							}
							if (!lib.threedZhangchuanColor()) return 0;
							const maxKeepVal = targetx.hp <= 1 ? 9 : 7;
							return player2.hasCard(
								(c) => lib.threedZhangchuanFilterCard(c, player2) && get.value(c, player2) < maxKeepVal,
								"hes"
							);
						})
						.forResult();
					if (!go?.bool) return;
					// 选【闪】：真牌优先，没有真牌时用障川转化（一次仍只出一张）
					const real = player.getCards("hs", (card) => get.name(card, player) === "shan");
					const mats = player.getCards("hes", (card) => lib.threedZhangchuanFilterCard(card, player));
					let cards = [];
					let vcard = null;
					if (real.length) {
						const pick = await player
							.chooseCard("hs", 1, true, `障川：选择一张【闪】代替${get.translation(target)}使用或打出`)
							.set("filterCard", (card) => real.includes(card))
							.set("ai", (card) => 7 - get.value(card, get.player()))
							.forResult();
						if (!pick?.bool || !pick.cards?.length) return;
						cards = pick.cards.slice();
						vcard = { name: "shan", isCard: true };
					} else if (mats.length) {
						const pick = await player
							.chooseCard(
								"hes",
								1,
								true,
								`障川：将一张场上颜色最多的颜色的牌当【闪】代替${get.translation(target)}使用或打出`,
							)
							.set("filterCard", (card) => mats.includes(card))
							.set("ai", (card) => 7 - get.value(card, get.player()))
							.forResult();
						if (!pick?.bool || !pick.cards?.length) return;
						cards = pick.cards.slice();
						vcard = { name: "shan", isCard: true };
					}
					if (!vcard || !cards.length) return;
					player.logSkill("threed_zhangchuan", target);
					await player.loseToDiscardpile(cards);
					// 写回宿主窗口：由王凌消耗牌并替代为纯虚拟【闪】
					trigger.result = { bool: true, card: vcard, cards: [] };
					trigger.responded = true;
					trigger.animate = false;
					game.log(player, "代替", target, "使用或打出了", "#g【闪】");
				},
			},
		},
	},

	// === 星变（3D11J001 王凌）===
	// 七问：
	//   谁   = 王凌（展示与上置的都是他自己的手牌）。
	//   何时 = 回合结束后（global phaseAfter；限定技保证只一次）。
	//   条件 = 有手牌；且「障川不能转化的牌」不少于其它牌（置 n 张时须 n >= 总数 - n）。
	//   代价 = 把手牌里那部分牌移出（置武将牌上）。
	//   效果 = 展示手牌 → 置牌 → 失去障川、获得回澜 → 没有手牌则获得一个额外回合。
	//   持续 = 置上的牌常驻；额外回合在回合结束后立刻插入。
	//   边界 = 没手牌不能发动；「不少于其它牌」按置张数判，可选下限 = ceil(总数/2)，
	//          且不超过「不能转化的牌」张数（filter 已先判可行性）。
	//
	// 补的空档（按最自然读法，交付说明里点明）：
	//   · 「障川不能转化的牌」= 不属于当前障川色的牌（障川把「当前最多颜色的牌」当【无懈】/【闪】，
	//     所以非该色的牌都印不出，即为「不能转化」）。障川色里的牌本身可作素材，不算不能转化。
	//   · 「需不少于其它牌」= 置上的张数不少于留在手里的张数，即 n >= 总数 - n。
	//   · 「回合结束后」= 你的回合结束后（主语省略，照 mbfengying mobile.js:3182 / 纳陛 nabi，均 player:"phaseAfter"）。
	//     额外回合用 player.insertPhase()：必须在自己的 phase 里插才能落到正确位置；
	//     若写成 global，别人回合结束时把自己的额外回合插进别人回合流程会错乱。
	threed_xingbian: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "wood",
		mark: true,
		marktext: "星",
		// 显式写全：limited 会在注册期补 intro.content = "limited"（noname/game/index.js:8230-8236），
		// 但那是运行期补丁，静态检查与浮窗标题读不到。
		intro: {
			name: "星变",
			content: "limited",
		},
		// 「回合结束后」按惯例指「你的回合结束后」（主语省略，同 mbfengying/nabi）。
		// 且「获得一个额外回合」用 insertPhase 插入，必须在**自己刚结束的 phase** 里插才落点正确；
		// 若写成 global，别人回合结束时会把自己的额外回合错插进别人的回合流程里。
		trigger: { player: "phaseAfter" },
		filter(event, player) {
			if (!player.isIn()) return false;
			const all = player.getCards("h");
			if (!all.length) return false;
			const legal = all.filter((card) => !lib.threedZhangchuanFilterCard(card, player));
			// 「需不少于其它牌」：至少要能把「不能转化的牌」置到不少于总数的一半
			return legal.length >= all.length - legal.length;
		},
		check(event, player) {
			const all = player.getCards("h");
			const legal = all.filter((card) => !lib.threedZhangchuanFilterCard(card, player));
			if (legal.length === all.length) {
				if (all.length === 1 && player.hp <= 1 && get.name(all[0], player) === "tao") return false;
				return all.length >= 2 || player.isDamaged();
			}
			return all.length >= 4 && legal.length >= 3;
		},
		async content(event, trigger, player) {
			const all = player.getCards("h");
			// ① 展示手牌
			await player.showCards(all, `${get.translation(player)}发动了【星变】`);
			const legal = all.filter((card) => !lib.threedZhangchuanFilterCard(card, player));
			if (!legal.length) return;
			// ② 「需不少于其它牌」：置 n 张后手上剩 总数-n 张，须 n >= 总数-n
			const low = Math.min(Math.max(Math.ceil(all.length / 2), 1), legal.length);
			const result = await player
				.chooseCard(`星变：将不少于${get.cnNumber(low)}张“障川”不能转化的牌置于你的武将牌上`, {
					position: "h",
					cards: legal,
					selectCard: [low, legal.length],
				})
				.set("allLen", all.length)
				.set("legalLen", legal.length)
				.set("ai", (card) => {
					const me = get.player();
					const evt = get.event();
					if (evt.legalLen === evt.allLen) return 12 - get.value(card, me);
					return 6 - get.value(card, me);
				})
				.forResult();
			const cards = result?.bool ? (result.cards || []).filter((card) => legal.includes(card)) : [];
			if (cards.length < low) return;
			player.awakenSkill(event.name);
			// ③ 置于武将牌上（gaintag 用技能 id；回澜按 getExpansions("threed_xingbian") 取回）
			const next = player.addToExpansion(cards, "give", "threed_xingbian");
			next.gaintag.add("threed_xingbian");
			await next;
			game.log(player, "将", cards, "置于了武将牌上");
			player.markSkill("threed_xingbian");
			// ④ 失去“障川”，获得“回澜”
			player.removeSkill("threed_zhangchuan");
			player.addSkill("threed_huilan");
			game.log(player, "失去了【障川】并获得了【回澜】");
			// ⑤ 没有手牌的你获得一个额外回合
			if (!player.countCards("h") && player.isIn()) {
				game.log(player, "获得了一个额外的回合");
				player.insertPhase();
			}
		},
		ai: {
			order: 10,
			result: { player: 1 },
		},
		onremove(player) {
			player.unmarkSkill("threed_xingbian");
		},
	},

	// === 回澜（3D11J001 王凌，星变获得）===
	// 七问：
	//   谁   = 王凌。
	//   何时 = 使用/打出窗口（chooseToUse + chooseToRespond）。
	//   条件 = 武将牌上有“星变”牌。
	//   代价 = 用掉一张“星变”牌。
	//   效果 = ①将“星变”牌当【无中生有】或【杀】使用/打出；
	//          ②对目标层放宽（手牌不多于“星变”牌数的其他角色可被指定），且这张【杀】不计入次数限制。
	//   持续 = 即时。
	//   边界 = 无懈窗不插入（回澜印不出无懈，hiddenCard 只放行【杀】）。
	//
	// 选型：轴③ 运行时牌面 = chooseButton + backup（印牌类技能标准.md §2「enable + 运行时」），
	//   素材来自武将牌（扩展区）= position "x" + filterCard 限定，照本扩 threed_wangzhi
	//   （qunsai.js:9480-9632）与 threed_shilie（qunsai.js:11485-11653）的骨架。
	//   「不计入次数限制」用 addCount:false（§5），写在子技能里对 useCard 事件置位。
	threed_huilan: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		group: ["threed_huilan_free"],
		// 预检通行证（印牌类技能标准.md §0.2 F2）：只认【杀】，
		// 【无中生有】只在出牌阶段主动使用，不该让引擎为它开响应窗。
		hiddenCard(player, name) {
			return name === "sha" && player.getExpansions("threed_xingbian").length > 0;
		},
		filter(event, player) {
			if (event.skill === "threed_huilan" || event._skill === "threed_huilan") return true;
			if (!player.getExpansions("threed_xingbian").length) return false;
			if (typeof event.filterCard !== "function") return false;
			// 回澜只印【无中生有】/【杀】，无懈窗直接排除
			if (event.type === "wuxie") return false;
			return ["wuzhong", "sha"].some((name) => event.filterCard({ name, isCard: true }, player, event));
		},
		chooseButton: {
			dialog(event, player) {
				const names = ["wuzhong", "sha"].filter((name) => event.filterCard({ name, isCard: true }, player, event));
				// dialog 必须返回 Dialog，不能裸 return（印牌类技能标准.md §7.10）
				if (!names.length) return ui.create.dialog("回澜：没有可视为使用的牌");
				const dialog = ui.create.dialog("回澜", [names.map((name) => [get.type(name), "", name]), "vcard"]);
				if (names.length === 1) dialog.direct = true;
				return dialog;
			},
			check(button) {
				const evt = get.event();
				const parent = typeof evt?.getParent === "function" ? evt.getParent() : null;
				// 打出窗的 getUseValue 常常是 0 或负，非出牌阶段一律给 1（照 threed_wangzhi / 原生 starchengfeng）
				if (!parent || parent.type !== "phase") return 1;
				return get.player().getUseValue({ name: button.link[2], isCard: true });
			},
			backup(links, player) {
				const name = links[0][2];
				const cards = player.getExpansions("threed_xingbian").slice();
				return {
					audio: "threed_huilan",
					filterCard(card) {
						return cards.includes(card);
					},
					position: "x",
					selectCard: 1,
					viewAs: { name, isCard: true },
					check(card) {
						return 10 - get.value(card, get.player()) * 0.1;
					},
					// ② 目标层的放宽（描述是「可以」，不是「只能」）。
					//    ⚠️ parent filter 链（lib.filter.targetEnabled, index.js:11390-11406）会先问 playerEnabled，
					//    只要它返回值 !== "unchanged" 就直接 Boolean(它) 短路掉牌自身 filterTarget。
					//    所以「不干预」必须显式 return "unchanged"（返回 undefined 会被当成 false ⇒ 反把目标禁掉）。
					//    无中自身 filterTarget 只允许自己，要为「手牌不多于星变牌数的其他角色」放开，
					//    必须对这些目标返回 true 才能真正绕过该 filterTarget。
					mod: {
						playerEnabled(card, from, target) {
							if (!from.getExpansions("threed_xingbian").length) return "unchanged";
							const name2 = get.name(card, from);
							if (name2 !== "sha" && name2 !== "wuzhong") return "unchanged";
							// 无中放宽：手牌不多于“星变”牌数的其他角色可作为目标
							if (name2 === "wuzhong" && target !== from) {
								const num = from.getExpansions("threed_xingbian").length;
								return target.countCards("h") <= num ? true : "unchanged";
							}
							return "unchanged";
						},
					},
				};
			},
			prompt(links) {
				return `回澜：将一张“星变”牌当【${get.translation(links[0][2])}】使用或打出`;
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				return player.getExpansions("threed_xingbian").length > 0;
			},
			order(item, player) {
				const event = _status.event;
				if (event?.name === "chooseToRespond") return 3.5;
				if (player?.getExpansions("threed_xingbian").length) return 3.8;
				return 1;
			},
			result: { player: 1 },
		},
		onremove(player) {
			const cards = player.getExpansions("threed_xingbian");
			if (cards.length) player.loseToDiscardpile(cards);
			player.unmarkSkill("threed_xingbian");
		},
		mod: {
			// 无中放宽到「手牌不多于星变牌数的其他角色」需要同时改两处：
			//   · targetEnabled：选目标 / canUse 判定阶段放行这些人（checkMod 里返回值非 "unchanged" 才会生效）；
			//   · backup 的 playerEnabled：真正使用该虚拟牌时短路无中自身「只许自己」的 filterTarget。
			// 不适用时一律显式 return "unchanged"——返回 undefined 等价于「不写回」，语义虽同但仍显式更稳。
			targetEnabled(card, player, target) {
				if (get.name(card, player) !== "wuzhong") return "unchanged";
				if (target === player) return "unchanged";
				const num = player.getExpansions("threed_xingbian").length;
				return target.countCards("h") <= num ? true : "unchanged";
			},
			selectTarget(card, player, range) {
				if (get.name(card, player) === "wuzhong" && range[1] === -1) {
					const num = player.getExpansions("threed_xingbian").length;
					if (game.hasPlayer((cur) => cur !== player && cur.countCards("h") <= num)) {
						range[0] = 1;
						range[1] = 1;
					}
				}
			},
			cardUsable(card, player, num) {
				if (card?.name === "sha") {
					const targets = ui.selected?.targets || [];
					const x = player.getExpansions("threed_xingbian").length;
					if (targets.length && targets.every((t) => t !== player && t.countCards("h") <= x)) {
						return Infinity;
					}
				}
			},
		},
		subSkill: {
			free: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCard" },
				filter(event, player) {
					if (event.card?.name !== "sha") return false;
					const x = player.getExpansions("threed_xingbian").length;
					return Boolean(event.targets?.some((t) => t !== player && t.countCards("h") <= x));
				},
				async content(event, trigger, player) {
					trigger.addCount = false;
				},
			},
		},
	},
	// === 朗怀（3D11J002 夏侯玄）===
	// 描述：转换技，摸牌阶段，你可以展示手牌（无牌则不展示）并改为摸其中①包含②缺少花色数的牌。
	//
	// 七问：
	//   ① 谁：夏侯玄自己（转换技拥有者）。② 何时：自己的摸牌阶段，摸牌数被读取之前。
	//   ③ 条件：摸牌数未被固定（!event.numFixed）；当前态对应张数 > 0。
	//   ④ 代价：无（替换摸牌数，不弃牌不交牌）。
	//   ⑤ 效果：展示手牌（无牌则不展示）→ trigger.num = X → 转换状态；
	//      X①=手牌包含的花色数、X②=手牌缺少的花色数（4-包含数）。
	//   ⑥ 持续：立即，只影响本次摸牌阶段。⑦ 边界：无手牌时 X①=0、X②=4，且跳过展示；无花色牌不算一种花色。
	//
	// 时机取证（本包 R1 的注脚）：content.js:4394-4419 的 phaseDraw 是
	//   trigger("phaseDrawBegin1") → trigger("phaseDrawBegin2") → `let num = event.num; player.draw(num)`。
	// 摸牌数在 phaseDrawBegin2 的 arrangeTrigger 全部结算完之后才被读走 —— 这正是原生 yingzi
	// 在 phaseDrawBegin2 里 trigger.num++ 生效的原因（standard.js:1870-1877），也是 luoyi（standard.js:827-844）、
	// olqisi（sp.js:27181-27217）改 num 的入口。所以「改为摸 X 张」挂 phaseDrawBegin2。
	//
	// 呈现：zhuanhuanji:true 由引擎给「转换技」浮窗标签与 ☯；规则文本随态变一律走 dynamicTranslate
	//   （同源：这里与 content 都读 storage.threed_langhuai）。
	// AI：「改为 X 张」是否划算只比张数——X 不小于原摸牌数才换（等于也换，能顺便转换状态）。
	threed_langhuai: {
		audio: 2,
		// 二态转换技：布尔翻转（player.js:2283-2320），别手改 storage
		zhuanhuanji: true,
		// 引擎取技能描述优先读 lib.dynamicTranslate（get/index.js:3850-3860），询问面板 prompt2 同源
		dynamicTranslate(player, skill) {
			const fn = lib.dynamicTranslate?.threed_langhuai;
			return typeof fn == "function" ? fn(player, skill) : lib.translate?.threed_langhuai_info || "朗怀";
		},
		intro: {
			content(storage, player, skill) {
				return get.skillInfoTranslation?.(skill, player) || lib.translate?.[`${skill}_info`] || lib.translate?.threed_langhuai_info || "朗怀";
			},
		},
		// 布尔型转换技自己置初值（标签模板库 §8）
		init(player, skill) {
			if (typeof player.storage[skill] != "boolean") player.storage[skill] = false;
		},
		onremove(player, skill) {
			delete player.storage[skill];
		},
		trigger: { player: "phaseDrawBegin2" },
		filter(event, player) {
			if (!player.isIn()) return false;
			// 摸牌数被固定（changeToZero / 别的技能锁死）时不得改写，原生 yingzi/luoyi 同款守卫
			if (event.numFixed) return false;
			return true;
		},
		async cost(event, trigger, player) {
			const num = lib.threedLanghuaiNum(player);
			if (lib.threedXuanlunLocked(player)) {
				event.result = { bool: true, cost_data: { num } };
				return;
			}
			const state = player.storage.threed_langhuai ? "②缺少花色" : "①包含花色";
			const result = await player
				.chooseBool(
					`朗怀：可以改为摸${get.cnNumber(num)}张牌？`,
					`你当前为${state}态（手牌包含${get.cnNumber(lib.threedLanghuaiSuitCount(player))}种花色），本阶段摸牌数将改为${get.cnNumber(num)}`
				)
				.set("frequentSkill", "threed_langhuai")
				.set("ai", () => {
					const me = get.player();
					if (me.hasSkillTag("nodraw")) return false;
					const trig = get.event().getTrigger();
					return num >= (trig?.num || 2);
				})
				.forResult();
			if (!result?.bool) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cost_data: { num } };
		},
		async content(event, trigger, player) {
			const num = event.cost_data?.num ?? lib.threedLanghuaiNum(player);
			// 「展示手牌（无牌则不展示）」
			const hs = player.getCards("h");
			if (hs.length) await player.showCards(hs, `${get.translation(player)}发动了【朗怀】`);
			trigger.num = num;
			game.log(player, `朗怀：本阶段摸牌数改为${get.cnNumber(num)}`);
			if (num <= 0) trigger.changeToZero();
			// 转换技：本次发动后翻转状态（num 已改写，翻转不影响本次）
			player.changeZhuanhuanji("threed_langhuai");
		},
	},

	// === 玄论（3D11J002 夏侯玄）===
	// 描述：当你受到伤害后，你可以摸四张牌；你发动此技能的回合结束时，须选择一项：
	//       将四张牌以任意顺序置于牌堆底；或令“朗怀”和“玄论”删除“可以”，删除该选项。
	//
	// 七问：
	//   ① 谁：夏侯玄（受到伤害者）。② 何时：damageAfter；收尾挂在「本次发动所在回合」的 phaseEnd。
	//   ③ 条件：未删「可以」⇒ 询问；已删 ⇒ 锁定自动发动（同源：dynamicTranslate 读同一字段）。
	//   ④ 代价：无。⑤ 效果：摸四张；回合结束时须二选一（①置于牌堆底 ②删除「可以」并删除该选项）。
	//   ⑥ 持续：四张牌只跟本次发动；「删除该选项」永久（storage 布尔，onremove 清理）。
	//   ⑦ 边界：那四张牌已不在手牌 ⇒ 选项①做不成，只剩②；两项都不可行 ⇒ 静默结束，不追问。
	//
	// 机制取证：
	//   · 置于牌堆底 = game.cardsGotoPile(cards) 不带 "insert"：$cardsGotoPile 走 appendChild = 队尾 = 牌堆底
	//     （game/index.js:1426-1446）；原生 xunxun（refresh.js:16743）、twshouzhu（tw.js:9836-9862）同款。
	//     ⚠️ 不用 player.lose(cards, ui.cardPile, "bottom")：lose 固定 appendChild、不认 "bottom"（content.js:10994-10996），
	//     且会多派发 lose 事件，让别的技能把「放进牌堆」当成失去牌来响应。
	//   · 「以任意顺序」= chooseToMove 单列，数组中顺序即进堆顺序（原生 twshouzhu / xunxun 同款）。
	//   · 「删除可以」= storage 布尔 + dynamicTranslate 返回「须」/「可以」，实现（cost 是否询问）读同一个值。
	threed_xuanlun: {
		audio: 2,
		mark: true,
		marktext: "玄",
		intro: {
			name: "玄论",
			content(storage, player, skill) {
				const info = get.skillInfoTranslation?.(skill, player) || lib.translate?.threed_xuanlun_info || "玄论";
				if (!Array.isArray(player?.storage?.threed_xuanlun_cards)) return info;
				const left = lib.threedXuanlunCards(player);
				return `${info}<br>本回合待置于牌堆底：${left.length ? get.translation(left) : "（四张牌已不在手牌）"}`;
			},
		},
		onremove(player) {
			delete player.storage.threed_xuanlun;
			delete player.storage.threed_xuanlun_locked;
			delete player.storage.threed_xuanlun_cards;
		},
		trigger: { player: "damageAfter" },
		filter(event, player) {
			return player.isIn();
		},
		async cost(event, trigger, player) {
			if (lib.threedXuanlunLocked(player)) {
				event.result = { bool: true };
				return;
			}
			const result = await player
				.chooseBool(
					"玄论：是否摸四张牌？",
					"若如此做，此回合结束时你须选择一项：将这四张牌以任意顺序置于牌堆底；或令“朗怀”和“玄论”删除“可以”，删除该选项"
				)
				.set("frequentSkill", "threed_xuanlun")
				.set("ai", () => true)
				.forResult();
			if (!result?.bool) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true };
		},
		async content(event, trigger, player) {
			const next = player.draw(4);
			await next;
			const cards = (next.result?.cards || []).slice(0);
			// 记下这四张牌：「将四张牌置于牌堆底」用的就是它们
			player.storage.threed_xuanlun_cards = cards;
			if (player.hasSkill("threed_xuanlun")) player.markSkill("threed_xuanlun");
			game.log(player, "发动了", "#y玄论", "，将于本回合结束时选择一项");
			// 「你发动此技能的回合结束时」：只认本次发动所在的那个回合
			const phase = trigger.getParent("phase");
			if (!phase || phase.name !== "phase") return;
			player
				.when({ global: "phaseEnd" })
				.filter((evt) => evt === phase)
				.step(async (event2, trigger2, player2) => {
					await lib.threedXuanlunSettle(player2, cards);
				});
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target) {
					if (get.tag(card, "damage") && !player.hasSkillTag("jueqing", false, target)) {
						if (target.hp <= 1) return;
						return [1, 0.8];
					}
				},
			},
			threaten: 1.2,
		},
	},
	threed_quhan: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			if (player.isTempBanned("threed_quhan")) return false;
			return game.hasPlayer((target) => lib.skill.threed_quhan.filterTarget(null, player, target));
		},
		filterTarget(card, player, target) {
			if (target == player || !target.isIn()) return false;
			// 已损失体力 ≥1，且手牌数 >0（否则无从展示、无从匹配花色）
			return target.maxHp - target.hp >= 1 && target.countCards("h") > 0;
		},
		selectTarget() {
			return [1, 1];
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target?.isIn()) return;
			// 关键数值在第一个 await 之前整体取好，之后只读这些局部变量
			const x = Math.max(0, target.maxHp - target.hp);
			const y = Math.min(x, target.countCards("h"));
			if (y <= 0) return;
			player.logSkill("threed_quhan", target);
			// ① 展示其 1~Y 张手牌（"visible" ⇒ 这些手牌对选择者明置；不 forced，玩家取消即不发动）
			const result = await player
				.choosePlayerCard(target, "h", [1, y], "visible", true)
				.set("prompt", `祛寒：请展示${get.translation(target)}一至${get.cnNumber(y)}张手牌`)
				.set("ai", (button) => {
					const me = get.player();
					const tar = get.event().target;
					const suit = get.suit(button.link, tar);
					if ((ui.selected.buttons || []).length >= 1) return -1;
					const matches = me
						.getCards("he")
						.filter((c) => lib.filter.cardDiscardable(c, me) && suit && suit !== "none" && get.suit(c, me) === suit);
					if (!matches.length) return -10;
					const minCost = Math.min(...matches.map((c) => get.value(c, me)));
					return 100 - minCost;
				})
				.forResult();
			const shown = (result?.cards || []).slice(0);
			if (!shown.length) return;
			await target.showCards(shown, `${get.translation(player)}发动了【祛寒】`);
			// ② 展示后按花色匹配：你须弃置一张与展示牌之一同花色的牌（无花色牌不参与匹配）
			const suits = shown.map((card) => get.suit(card, target)).filter((suit) => suit && suit != "none");
			const canPay = suits.length > 0 && player.countDiscardableCards(player, "he", (card) => suits.includes(get.suit(card, player))) > 0;
			if (!canPay) {
				// ③ 否则本阶段「祛寒」失效
				player.tempBanSkill("threed_quhan", ["phaseAfter", "phaseBeforeStart"]);
				game.log(player, "没有与展示牌花色相同的牌，本阶段", "#g〖祛寒〗", "失效");
				return;
			}
			const discardResult = await player
				.chooseToDiscard("he", true, 1, (card) => suits.includes(get.suit(card, player)), "祛寒：请弃置一张与展示牌花色相同的牌，令其回复1点体力")
				.set("ai", (card) => 6.5 - get.value(card, get.player()))
				.forResult();
			if (!discardResult?.cards?.length) {
				player.tempBanSkill("threed_quhan", ["phaseAfter", "phaseBeforeStart"]);
				return;
			}
			// ④ 令其回复 1 点体力（recover 自带「已满血/已离场」处理）
			if (target.isIn()) await target.recover();
		},
		ai: {
			// 收益看「目标缺不缺血、是不是友方」：get.recoverEffect 已按态度取正负，再扣掉弃一张牌的成本
			order: 3,
			result: {
				target(player, target) {
					if (!lib.skill.threed_quhan.filterTarget(null, player, target)) return 0;
					if (player.countDiscardableCards(player, "he") <= 0) return 0;
					return get.recoverEffect(target, player, player) - 1.2;
				},
			},
		},
	},

	threed_changtang: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			// 你必须有手牌（才有「与你手牌花色均不同」的口径），且场上另有存活角色
			if (!player.isIn() || !player.countCards("h")) return false;
			return game.hasPlayer((current) => current != player && current.isIn());
		},
		async cost(event, trigger, player) {
			// 「你可以选择除你以外手牌最少的一名其他角色」：并列最少时全部可选，由你决定
			const others = game.filterPlayer((current) => current != player && current.isIn());
			if (!others.length) {
				event.result = { bool: false };
				return;
			}
			const min = Math.min(...others.map((current) => current.countCards("h")));
			const result = await player
				.chooseTarget("敞堂：请选择除你以外手牌最少的一名其他角色", (card, player2, target) => {
					return get.event().range.includes(target);
				})
				.set("range", others.filter((current) => current.countCards("h") == min))
				.set("ai", (target) => {
					const me = get.player();
					const mySuits = new Set(
						me
							.getCards("h")
							.map((c) => get.suit(c, me))
							.filter((s) => s && s !== "none")
					);
					if (mySuits.size >= 4) return -10;
					const hasAlly = game.hasPlayer(
						(current) => current !== me && current.isIn() && get.attitude(current, me) > 0 && current.countCards("he") > 0
					);
					if (!hasAlly) return -10;
					const att = get.attitude(me, target);
					if (att > 0) return att + 5;
					return mySuits.size <= 2 ? 1 : -5;
				})
				.forResult();
			if (!result?.bool || !result.targets?.length) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cost_data: { target: result.targets[0] } };
		},
		async content(event, trigger, player) {
			const start = event.cost_data?.target;
			if (!start?.isIn()) return;
			// ① 展示你的手牌（一次性展示；之后只按花色快照判断，不看牌的实际去向）
			const hand = player.getCards("h");
			await player.showCards(hand, `${get.translation(player)}发动了【敞堂】`);
			const suits = hand.map((card) => get.suit(card, player)).filter((suit) => suit && suit != "none");
			// ② 从 A 开始、按座位顺序依次询问每名其他角色（A 自己也要问，且排第一）
			const askList = game.filterPlayer((current) => current != player && current.isIn());
			askList.sortBySeat(start);
			const given = [];
			if (suits.length) {
				// 「与你手牌花色均不同」：有花色且不在你的花色集合里（无花色牌不算花色不同的牌）
				// ⚠ 第 3 参 suits 用闭包直取，不能读 get.event().suits：本函数还会在 content 里被
				//   current.countCards("h", filterCard) 调用，那时 get.event() 是 content 事件、没有 suits
				//   （2026-11-28 实锤：Cannot read properties of undefined (reading 'includes')）
				const filterCard = (card, player2) => {
					const suit = get.suit(card, player2);
					if (!suit || suit == "none") return false;
					return !suits.includes(suit);
				};
				for (const current of askList) {
					if (!current.isIn()) continue;
					if (!current.countCards("he", filterCard)) continue;
					// 不 forced：「能交给」= 可以不给
					const result = await current
						.chooseToGive(player, "敞堂：是否交给" + get.translation(player) + "一张与其手牌花色均不同的牌？", "he", filterCard)
						.set("suits", suits.slice(0))
						.set("ai", (card) => {
							const giver = get.player();
							// 友方摸两张回报高，便宜及中等牌皆可交；敌方不交
							return get.attitude(giver, get.event().target) > 0 ? 11 - get.value(card, giver) : -5;
						})
						.forResult();
					if (!result?.bool || !result.cards?.length) continue;
					given.push([current, result.cards[0]]);
				}
			} else {
				game.log(player, "的手牌均无花色，无人能交出与其手牌花色均不同的牌");
			}
			// ③ 统一明置交出并由交牌者摸两张牌
			for (const [current, card] of given) {
				if (!current.isIn() || !["h", "e"].includes(get.position(card, true))) continue;
				await current.give(card, player, true);
				if (current.isIn()) await current.draw(2);
			}
		},
		check(event, player) {
			// 有愿意给你牌的友方就发动
			return game.hasPlayer((current) => {
				if (current == player || !current.isIn()) return false;
				return get.attitude(current, player) > 0 && current.countCards("he") > 0;
			});
		},
		ai: {
			order: 3,
			result: { player: 1 },
		},
	},
	// === 渐军（3D12J004 胡济）===
	// 描述（原文）：你/其他角色使用牌指定其他角色/你为目标时，你可选择这些角色区域里的共计至多三张牌，
	//   然后依次令这些角色：弃置其中明置的手牌；明置其中暗置的手牌；将其中场上的牌收回手牌且本回合不能使用这些牌。
	//
	// ---- 七问 ----
	//   谁   = 胡济（player）发动并选择牌。「这些角色」= 此牌的**使用者**与**目标**两方（trigger.player / trigger.target）。
	//          两个方向都会触发：胡济自己用牌指定他人（player 侧）、他人用牌指定胡济（target 侧）。
	//   何时 = 「使用牌指定…为目标时」= useCardToTargeted 类时机。双向入口：
	//          player:"useCardToPlayered"（我使用牌指定别人时，对我的每个目标各触发一次）、
	//          target:"useCardToTargeted"（别人使用牌指定我时，对我触发一次）。
	//          原生二元组同款：roulin shenhua.js:6036 `{ player: "useCardToPlayered", target: "useCardToTargeted" }`、
	//          wushuang standard.js:2321 同款。
	//   条件 = 描述只写了「使用牌指定…为目标时」，没有牌种/伤害/距离等额外守卫。
	//          必要守卫只有两条（都是「这些角色」定义本身决定的，不算额外加）：
	//            ① 使用者与目标须是不同角色（描述「指定其他角色/你」本身就是两方，自己的牌指向自己不算）；
	//            ② 这些角色区域（手牌/装备/判定 = "hej"）里合计至少有一张可选牌。
	//   代价 = 无牌面代价（「可选择」可取消）。
	//   效果 = 从这些角色区域里**共计至多三张**牌里，对每张牌按其所在区域与明暗状态归入三支：
	//            ① 明置的手牌 → 令其弃置；
	//            ② 暗置的手牌 → 令其明置（addShownCards，gaintag 以 visible_ 开头）；
	//            ③ 场上的牌（装备区/判定区 = "ej"）→ 收回其手牌，且**本回合不能使用**这些牌。
	//          一支牌只会落进一个桶（手牌且明/手牌且暗/场上，互斥）。
	//   持续 = ① 弃置、② 明置 立即且不可逆（明置是永久状态，直到被暗置）；
	//          ③ 的「本回合不能使用」持续到本回合结束（addTempSkill 默认 expire 为回合结束）。
	//   边界 = 这些角色已离场/已死 → isIn() 过滤，跳过其牌；
	//          某些角色区域无牌 → 只从有牌的角色里选（filter 已保证至少一张）；
	//          牌在选择后、结算前被移走 → 结算时按实时位置（get.position）归类，拿不到就跳过；
	//          判定区的牌被「收回手牌」= 该延时锦囊离开判定区进入手牌（效果即作废，符合「收回手牌」字面）；
	//          两个方向上「这些角色」顺序固定为 [使用者, 目标]，保证「依次令这些角色」确定。
	//
	// ---- 明置/暗置手牌的判定（本条最关键，已在原生摸清）----
	//   · 判定一张手牌是否「明置」：`get.is.shownCard(card)`（noname/get/is.js:214）——
	//     读 card.gaintag，存在以 "visible_"（或 "eternal_visible_"）开头的 tag 即视为明置。
	//   · 取某角色全部明置手牌：`player.getShownCards()`（noname/library/element/player.js:1318）/
	//     `player.countShownCards()` / `player.hasShownCards()`（同文件 :1326/:1338）。
	//   · 「令其明置一张暗置手牌」= `player.addShownCards({ cards, gaintag: ["visible_xxx"] })`
	//     （player.js:1238；content.js:448-461 加 visible_ tag 并记日志）。gaintag **必须**以 visible_ 开头才会被
	//     shownCard 认作明置。原生同款：zhaoran yingbian.js:3941、nsfengli diy.js:5261、fuuko_xingdiao key.js:3563。
	//   · 因此实现里「明置手牌」= position=="h" 且 get.is.shownCard(card)；「暗置手牌」= position=="h" 且 !shownCard。
	//
	// ---- 「本回合不能使用这些牌」的禁用标记（原生摸清）----
	//   · 范式 = funan（character/yijiang.js:2902-2923 的 subSkill.use）：
	//     给牌打一个专属 gaintag，再给持有者临时挂一个带 `mod.cardEnabled2` 的技能：
	//       mod.cardEnabled2(card, player) { if (card.hasGaintag(TAG)) return false; }
	//     该技能用 `addTempSkill(id)`（默认 expire = 本回合 phaseAfter，player.js:11588/11598）自动在回合末卸下，
	//     onremove 里 `player.removeGaintag(TAG)` 清标记。
	//   · 本技能把「收回手牌」的牌用 `gain({ cards, gaintag: [TAG] })` 收进手牌（gain 会给入手牌打 gaintag，
	//     player.js:8273 起；funan 同款），并给该角色 `addTempSkill("threed_jianjun_seal")`。
	//
	// ---- 原生取证（同模式 3+，多角色多张共选 / 收回场上牌）----
	//   · 「任意名角色区域里的共计至多 N 张牌」的**多玩家多张共选**：dcluochong character/xianding.js:41964
	//     —— chooseTarget 循环选角色 → choosePlayerCard(target, true, "hej", [1, num]) 选牌 → num 递减；
	//     同款「各区域/场上」：olshandao sp.js:16783（选任意名角色、各选区域里的牌）。
	//   · 「收回场上的牌到手牌」：先取得 "ej"/"e"/"j" 区的牌（tw.js:6718 `i.getCards("ej")` 拼对话框），
	//     再 `player.gain({cards, animate:"gain2"})` 收入手牌（gain 对装备/判定区牌同样生效，落点手牌区）。
	//   · 「弃置手牌」由牌主执行：`target.discard(cards, player)`（弃别人的牌归因，摸弃文档 F3）。
	//   · 「明置一张手牌」：addShownCards（见上，diy.js:5261 等）。
	//   · 「一张牌不能使用」：mod.cardEnabled2（funan yijiang.js:2916；其余 mod 消费者见 mod 键总表）。
	//
	// ---- 呈现 ----
	//   · 无 mark：技能整体即时结算，没有常驻可视状态需要标；「本回合不能使用」的标记是挂在牌上的 gaintag，
	//     由 seal 子技能的 mod 生效，无需额外 mark。
	//   · 规则文本不随状态变 → 只用 translate/threed.js 的 `threed_jianjun_info`（完整原文），无 dynamicTranslate。
	//
	// ---- AI ----
	//   可选发动（「可」）→ cost 里 chooseBool 决定是否发动：
	//     · 敌方的明置/暗置手牌或装备/判定牌被处理，对敌方多是损失 → 发动；
	//     · 若唯一涉及的都是友方（含自己），发动通常亏牌，倾向于不发动。
	//   选择牌的 AI：对敌方角色优先拿其价值高的牌（get.buttonValue），对友方取负；
	//     优先弃/明置敌方手牌、收回敌方场上关键装备（收回=其失去场上牌且本回合不能用）。
	//   这里用统一口径：选牌时按 get.attitude 决定正负收益，收到自己牌为负（避免自伤）。
	threed_jianjun: {
		audio: 2,
		trigger: { player: "useCardToPlayered", target: "useCardToTargeted" },
		filter(event, player) {
			// 使用者与目标须为不同角色（「指定其他角色/你」= 两方），否则「这些角色」退化为单方，跳过
			const other = event.player === player ? event.target : event.player;
			if (!other || other === player) {
				return false;
			}
			// 这些角色区域（hej）合计至少有一张可选牌
			const roles = [event.player, event.target];
			return roles.some((current) => current && current.isIn() && current.countCards("hej") > 0);
		},
		async cost(event, trigger, player) {
			// 「可」→ 是否发动：若有涉及敌方角色或友方判定区有牌则倾向发动
			const roles = [trigger.player, trigger.target].filter((current) => current && current.isIn());
			const player2 = player;
			const hasTargetValue = roles.some((current) => {
				if (current === player2) {
					return current.getCards("j").some((c) => get.effect(current, c, current, player2) < 0);
				}
				if (get.attitude(player2, current) < 0) return current.countCards("hej") > 0;
				return current.getCards("j").some((c) => get.effect(current, c, current, player2) < 0);
			});
			const result = await player
				.chooseBool(get.prompt2("threed_jianjun"), "选择这些角色区域里的共计至多三张牌")
				.set("ai", () => hasTargetValue)
				.forResult();
			event.result = { bool: !!result?.bool, cost_data: { roles: roles.map((current) => current) } };
		},
		async content(event, trigger, player) {
			// 「这些角色」＝ 使用者与目标，顺序固定 [使用者, 目标]，保证「依次令这些角色」
			const roles = [trigger.player, trigger.target].filter((current) => current && current.isIn());
			player.logSkill("threed_jianjun", roles);
			const scoreCard = (me, t, card) => {
				const pos = get.position(card);
				const att = get.attitude(me, t);
				if (pos === "j") return -get.effect(t, card, t, me);
				if (pos === "e") {
					if (t === me || att >= 0) return -get.equipValue(card, t);
					return get.equipValue(card, t) + 1;
				}
				if (att >= 0) return -2;
				return get.is.shownCard(card) ? get.value(card, t) + 2 : 1.5;
			};
			// —— 多角色多张共选：共计至多三张，按角色循环，num 递减 ——
			let num = 3;
			/** @type {Map<any, any[]>} 角色 → 其被选中的牌 */
			const selected = new Map();
			while (num > 0) {
				// 还能从中取牌的角色（区域里有尚未被选中的牌）
				const candidates = roles.filter((current) => {
					if (!current.isIn()) return false;
					const picked = selected.get(current) || [];
					return current.getCards("hej").some((c) => !picked.includes(c));
				});
				if (!candidates.length) {
					break;
				}
				const result = await player
					.chooseTarget(get.prompt2("threed_jianjun"), (card, player2, target) => {
						return candidates.includes(target);
					})
					.set("ai", (target) => {
						const player2 = get.player();
						const picked = selected.get(target) || [];
						const avail = target.getCards("hej").filter((c) => !picked.includes(c));
						if (!avail.length) return 0;
						const best = Math.max(...avail.map((c) => scoreCard(player2, target, c)));
						return best > 0 ? best : 0;
					})
					.forResult();
				if (!result?.bool) {
					break;
				}
				const target = result.targets[0];
				const picked = selected.get(target) || [];
				const takeResult = await player
					.choosePlayerCard(target, true, "hej", [1, num], `渐军：选择${get.translation(target)}区域内的牌（最多${num}张）`)
					.set("jianjunPicked", picked)
					.set("filterButton", (button) => !get.event().jianjunPicked.includes(button.link))
					.set("ai", (button) => scoreCard(get.player(), get.event().target, button.link))
					.forResult();
				const cards = takeResult?.cards ?? [];
				if (!cards.length) {
					break;
				}
				num -= cards.length;
				const exist = selected.get(target);
				if (exist) {
					exist.addArray(cards);
				} else {
					selected.set(target, cards.slice(0));
				}
			}
			if (!selected.size) {
				return;
			}
			// —— 依次令这些角色：按 [使用者, 目标] 顺序逐个结算 ——
			for (const role of roles) {
				const cards = selected.get(role);
				if (!cards || !cards.length || !role.isIn()) {
					continue;
				}
				// 按当前实时位置归类（防止选后牌被移走前错误归类）
				const handShown = [];
				const handHidden = [];
				const field = [];
				for (const card of cards) {
					const pos = get.position(card);
					if (pos === "h") {
						if (get.is.shownCard(card)) {
							handShown.push(card);
						} else {
							handHidden.push(card);
						}
					} else if (pos === "e" || pos === "j") {
						field.push(card);
					}
				}
				// ① 弃置其中明置的手牌（由牌主执行，归因弃牌者）
				if (handShown.length) {
					player.line(role, "green");
					await role.discard(handShown, player);
				}
				// ② 明置其中暗置的手牌（addShownCards，tag 须 visible_ 开头）
				if (handHidden.length) {
					player.line(role, "yellow");
					await role.addShownCards({ cards: handHidden, gaintag: ["visible_threed_jianjun"] });
				}
				// ③ 将其中场上的牌收回手牌且本回合不能使用这些牌
				if (field.length) {
					player.line(role, "fire");
					await role.gain({
						cards: field,
						source: player,
						animate: "gain2",
						log: true,
						gaintag: ["threed_jianjun_seal"],
					});
					role.addTempSkill("threed_jianjun_seal");
					game.log(role, "以此法获得的牌本回合不能使用");
				}
				await game.delayx();
			}
		},
		subSkill: {
			// 「本回合不能使用这些牌」：funan_use 同款（yijiang.js:2911-2923）
			seal: {
				charlotte: true,
				onremove(player) {
					player.removeGaintag("threed_jianjun_seal");
				},
				mod: {
					cardEnabled2(card, player) {
						if (get.itemtype(card) === "card" && card.hasGaintag("threed_jianjun_seal")) {
							return false;
						}
					},
				},
			},
		},
	},
	// ====================================================================================
	// 枭行 threed_xiaoxing —— 锁定技，攻击范围与手牌上限 +3；进入濒死时若轮次>1且伤害来源装备武器牌，
	//   其可废除武器栏令你失去「枭行」。
	// ------------------------------------------------------------------------------------
	// 七问：
	//   谁   = 轲比能（player）：修正作用于自己；濒死时做决定的是「伤害来源」（event.source）。
	//   何时 = ① 持续性 mod：无时机；② 发动 =「你进入濒死状态时」= player:"dying"。
	//   条件 = 锁定技无「可以」（修饰发动）；濒死分支：game.roundNumber > 1 且 event.source 装备武器牌
	//          （source.getEquip(1) 真）。
	//   代价 = 濒死分支由伤害来源选择：可废除其武器栏（source.disableEquip("equip1")）。
	//   效果 = 攻击范围+3、手牌上限+3；来源废除武器栏 ⇒ 轲比能失去「枭行」（removeSkill）。
	//   持续 = +3 持续到技能失去；濒死分支立即。
	//   边界 = 来源无武器 / 轮次数=1 ⇒ 濒死时不给来源选项；来源可拒绝（可选）；无来源⇒不发动。
	// 原生取证（同模式 3+）：
	//   · mod.attackRange：clanfenjian_debuff(character/clan.js:1470)、potyinxian_range(character/bingshi.js:2315)、
	//     pxxuchang_effect(character/sp.js:4864)。
	//   · mod.maxHandcard：chenliuwushi(character/clan.js:8076)、clandandao、olhedao_hand(character/sp.js:10960)。
	//   · 「进入濒死状态时」+ 伤害来源：liechi(character/mobile.js:26861) trigger:{player:"dying"} filter 核 event.source。
	//   · 「废除装备栏」：zuici(character/shiji.js:10802) player.disableEquip(type)；player.js:1856 disableEquip。
	//   · 「轮次数」：game.roundNumber（noname/game/index.js:42 起 0，每轮 skill.js:1810 ++）。
	// 呈现：R18 范本 B —— 攻击范围用 attackRange.png、手牌上限用 handcard.png，各挂一个 mark 子技。
	threed_xiaoxing: {
		audio: 2,
		locked: true,
		forced: true,
		group: ["threed_xiaoxing_range", "threed_xiaoxing_handcard"],
		init(player) {
			// group 子技不会自动 mark（呈现与可视化标准 §1.3），在这里显式挂上两个数值 mark。
			// 对照原生 potyinxian_range(bingshi.js:2313)/mbxiugeng_handcard(bingshi.js:4995)：
			// 数值 mark 必须把加成值写进 storage（addMark），否则 markimage 上不显示数字角标（引擎
			// player.js:4703 需要 storage 为数字 / intro.markcount 才渲染角标）。这里给两个 +3 各 addMark 3。
			if (player.hasSkill("threed_xiaoxing")) {
				if (player.countMark("threed_xiaoxing_range") != 3) {
					player.removeMark("threed_xiaoxing_range", player.countMark("threed_xiaoxing_range"), false);
					player.addMark("threed_xiaoxing_range", 3, false);
				}
				if (player.countMark("threed_xiaoxing_handcard") != 3) {
					player.removeMark("threed_xiaoxing_handcard", player.countMark("threed_xiaoxing_handcard"), false);
					player.addMark("threed_xiaoxing_handcard", 3, false);
				}
				player.markSkill("threed_xiaoxing_range");
				player.markSkill("threed_xiaoxing_handcard");
			}
		},
		mod: {
			attackRange(player, num) {
				if (player.hasSkill("threed_xiaoxing")) return num + player.countMark("threed_xiaoxing_range");
			},
			maxHandcard(player, num) {
				if (player.hasSkill("threed_xiaoxing")) return num + player.countMark("threed_xiaoxing_handcard");
			},
		},
		trigger: { player: "dying" },
		filter(event, player) {
			// 锁定技：濒死分支仅在「轮次数大于一」且伤害来源装备武器牌时才有动作；否则静默（lock 仍生效）。
			return game.roundNumber > 1 && event.source?.isIn?.() && !!event.source.getEquip(1);
		},
		async content(event, trigger, player) {
			const source = trigger.source;
			// 「其可废除其武器栏」：由伤害来源选择（可选可取消）。
			const boolResult = await source
				.chooseBool(`枭行：是否废除你的武器栏，令${get.translation(player)}失去「枭行」？`)
				.set("ai", () => {
					// 敌人愿意拆掉自己的武器去废掉这身强化；队友一般不愿意自废武器。
					return get.attitude(source, player) < 0;
				})
			.forResult();
		const bool = !!boolResult?.bool;
			if (!bool) return;
			await source.disableEquip("equip1");
			player.removeSkill("threed_xiaoxing");
			game.log(source, "废除了武器栏，", player, "失去了", "#g【枭行】");
		},
	},
	// 攻击范围 +3 的数值 mark（charlotte：不进技能栏；markimage 只在无 mark:true 时生效）
	// 对照原生 potyinxian_range(bingshi.js:2313)：markimage + intro.content，数值存 storage → 角标自动显示。
	// ⚠️ markimage 的 mark 节点没有 .image 子元素，引擎 player.js:4703 会走「显示角标」分支，
	//    只要 storage 是数字（靠主技 init 的 addMark 3）就能渲染出「3」的角标——之前漏了 addMark 所以角标空。
	threed_xiaoxing_range: {
		charlotte: true,
		forced: true,
		popup: false,
		audio: false,
		onremove: true,
		markimage: "image/card/attackRange.png",
		intro: {
			name: "枭行",
			content(num, player) {
				return `<li>攻击范围+3<br><li>当前攻击范围：${player.getAttackRange(false)}`;
			},
		},
	},
	// 手牌上限 +3 的数值 mark（对照原生 mbxiugeng_handcard bingshi.js:4995）
	threed_xiaoxing_handcard: {
		charlotte: true,
		forced: true,
		popup: false,
		audio: false,
		onremove: true,
		markimage: "image/card/handcard.png",
		intro: {
			name: "枭行",
			content(num, player) {
				return `<li>手牌上限+3<br><li>当前手牌上限：${player.getHandcardLimit()}`;
			},
		},
	},

	// ====================================================================================
	// 狼志 threed_langzhi —— 结束阶段，你可令你攻击范围内的所有角色各展示一张牌，你选择其中任意张牌并
	//   选择一项：1.用等量牌替换这些牌；2.获得这些牌，失去「狼志」。
	// ============================================================================
	// 七问：
	//   谁   = 轲比能（player）令攻击范围内的角色各展示；轲比能选牌、选项、执行效果。
	//   何时 = 「结束阶段」= player:"phaseJieshuBegin"（qinqing character/yijiang.js:4986 同款）。
	//   条件 = 「可以」⇒ 可选；攻击范围内须有角色。
	//   代价 = 选项1「用等量牌替换」= 轲比能拿牌后，为每张被拿走的牌向原持有者各还一张自己的手牌（等量兑换）；
	//          选项2 「获得这些牌」= 直接获得，代价是失去「狼志」。
	//   效果 = 展示 → 选牌 → 交换 / 夺取（夺 ⇒ removeSkill 狼志）。
	//   持续 = 立即；失去狼志为永久。
	//   边界 = 攻击范围内无角色 ⇒ 不发动；某角色无手牌 ⇒ 不展示（不参与选牌）；
	//          无可选牌 ⇒ 中止；选项1 若自己手牌不足以「等量兑换」，只兑换能兑的（拿走的牌不因缺牌退回，交付说明已点明）。
	// 原生取证（同模式 3+）：
	//   · 「攻击范围内的所有角色同时展示一张手牌」= potceduan(character/bingshi.js:3269)：game.chooseAnyOL + showCards。
	//   · 「结束阶段」phaseJieshuBegin：qinqing(character/yijiang.js:4986)。
	//   · 「用等量牌替换」：tongbo(character/yijiang.js:3597) 手牌↔容器等量交换；xingzuo(character/xianding.js:49184)。
	//   · 「获得这些牌」：player.gain(cards,'give')（player.js:8273）。
	threed_langzhi: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return game.hasPlayer((current) => current != player && player.inRange(current) && current.countCards("he") > 0);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("threed_langzhi"))
				.set("ai", () => {
					// 攻击范围内有敌人牌就值得发动；否则一般不发。
					return game.hasPlayer(
						(current) => current != player && player.inRange(current) && current.countCards("he") > 0 && get.attitude(player, current) < 0
					);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			// ① 令攻击范围内所有有牌的角色各展示一张牌
			const targets = game.filterPlayer((current) => current != player && player.inRange(current) && current.countCards("he") > 0);
			if (!targets.length) return;
			const map = await game.chooseAnyOL(targets, lib.skill.threed_langzhi.showCard, []).forResult();
			const shown = [];
			for (const target of targets) {
				const result = map.get(target);
				if (result?.bool && result.cards?.length) shown.addArray(result.cards);
			}
			if (!shown.length) return;
			// 展示时在每张牌上标注「展示它的角色名」（仿 清谈 qingtan，character/huicui.js:16150-16155）：
			// showCards 本身不标 owner，用 customButton 对每张牌按钮叠加角色名。
			await player
				.showCards(shown, `${get.translation(player)}发动了【狼志】`)
				.set("customButton", (button) => {
					const owner = get.owner(button.link);
					if (owner) game.createButtonCardsetion(`${owner.getName(true)}`, button);
				})
				.set("delay_time", 4)
				.set("multipleShow", true);
			// ② 选择其中任意张牌（至少一张）。用自定义 dialog 分组显示，每张牌标注展示它的角色名
			//    （仿清谈 qingtan character/huicui.js:16162-16175：ui.create.dialog + buttonPresets.card +
			//     game.createButtonCardsetion）。chooseCardButton 平铺无法标注 owner，故改用 chooseButton。
			const cardToOwner = new Map();
			for (const target of targets) {
				const result = map.get(target);
				if (!result?.bool || !result.cards?.length) continue;
				for (const card of result.cards) cardToOwner.set(card, target);
			}
			const dialog = ui.create.dialog("狼志：选择其中任意张牌", "hidden");
			const choosable = [];
			for (const target of targets) {
				const result = map.get(target);
				if (!result?.bool || !result.cards?.length) continue;
				dialog.add(`【${get.translation(target)}】展示了：`);
				dialog.add(
					result.cards.map((card) => [card, cardToOwner.get(card)]),
					(item, type, position, noclick, node) => {
						node = ui.create.buttonPresets.card(item[0], type, position, noclick);
						if (item[1]) game.createButtonCardsetion(`${item[1].getName(true)}`, node);
						return node;
					}
				);
				choosable.addArray(result.cards);
			}
			const choose = await player
				.chooseButton({
					dialog,
					forced: true,
					selectButton: [1, choosable.length],
					ai(button) {
						const me = get.player();
						const owner = get.owner(button.link);
						const val = get.value(button.link, owner || me);
						if (owner && get.attitude(me, owner) > 0) {
							if (val < 0) return -5;
							const myJunk = me.getCards("he").some((c) => get.value(c, me) < 4);
							return myJunk && val < 5 ? 1 : -2;
						}
						const myVals = me
							.getCards("he")
							.map((c) => get.value(c, me))
							.sort((a, b) => a - b);
						const idx = (ui.selected.buttons || []).length;
						if (idx > 0 && idx < myVals.length && val <= myVals[idx] + 0.5) return -1;
						return val;
					},
				})
				.set("closeDialog", true)
				.forResult();
			const chosen = (choose?.links || []).filter((c) => c && shown.includes(c));
			if (!chosen.length) return;
			// 记录每张被拿走的牌的原持有者（gain 之前读取）
			const owners = new Map();
			for (const card of chosen) {
				const owner = get.owner(card);
				if (owner && !owners.has(owner)) owners.set(owner, []);
				if (owner) owners.get(owner).push(card);
			}
			// ③ 选择一项
			const ctrl = await player
				.chooseControl(["用等量牌替换这些牌", "获得这些牌，失去「狼志」"])
				.set("dialogcontrol", true)
				.set("prompt", "狼志：选择一项")
				.set("ai", () => {
					const myVals = player
						.getCards("he")
						.map((c) => get.value(c, player))
						.sort((a, b) => a - b);
					let idx = 0;
					let giveCost = 0;
					for (const [owner, cards] of owners) {
						const att = get.attitude(player, owner);
						for (let i = 0; i < cards.length; i++) {
							const v = idx < myVals.length ? myVals[idx++] : 0;
							if (att < 0) giveCost += Math.max(0, v) * 1.8;
							else if (att > 0) giveCost += Math.max(0, v) * 0.3;
							else giveCost += Math.max(0, v);
						}
					}
					const qunAllies = game.countPlayer((p) => p !== player && p.isIn() && p.group === "qun" && get.attitude(player, p) > 0);
					let keepVal = player.hasZhuSkill("threed_fuyi") && qunAllies > 0 ? 5.5 : 10;
					if (player.hp <= 1 && player.countCards("he") <= chosen.length) keepVal = 4;
					return giveCost >= keepVal ? 1 : 0;
				})
				.forResult();
			const option = ctrl?.index;
			if (option === 1) {
				// 获得这些牌 ⇒ 失去狼志
				await player.gain(chosen, "give");
				player.removeSkill("threed_langzhi");
				game.log(player, "获得了【狼志】展示的牌，并失去了", "#g【狼志】");
				return;
			}
			// 选项一：用等量牌替换这些牌 —— 拿走这些牌后，按各原持有者被拿的牌数，各还一张自己的手牌做「替换」。
			await player.gain(chosen, "give");
			for (const [owner, cards] of owners) {
				if (!owner.isIn()) continue;
				for (let i = 0; i < cards.length; i++) {
					if (!player.countCards("he")) break;
					const give = await player
						.chooseCard("he", `狼志：用一张牌替换${get.translation(owner)}被拿走的牌`, 1, true)
						.set("ai", (card) => {
							const me = get.player();
							return get.attitude(me, owner) > 0 ? get.value(card, owner) : -get.value(card, me) - get.value(card, owner) * 0.5;
						})
						.forResult();
					const gift = give?.cards?.[0];
					if (!gift) break;
					await player.give(gift, owner);
				}
			}
		},
		// chooseAnyOL 的展示用函数：每名角色展示一张牌
		showCard(player, eventId) {
			const next = player.chooseCard("狼志：展示一张牌", "he", true);
			next.set("id", eventId);
			next.set("_global_waiting", true);
			return next;
		},
	},

	// ====================================================================================
	// 附义 threed_fuyi —— 主公技，其他群势力角色执行奖惩时，若你已失去「枭行」或「狼志」，其可改为令你
	//   获得其中一或两个；若为两个，你摸三张牌，失去「附义」。
	// ============================================================================
	// 七问：
	//   谁   = 其他群势力角色（奖惩执行者 = 击杀来源 event.source）做选择；轲比能（player）获得技能/摸牌。
	//   何时 = 「执行奖惩时」= 某角色死亡触发奖惩那一刻 = global:"dieBefore"（此时 dieAfter2 尚未执行，
	//          可 set("noDieAfter2", true) 拦截奖励。引擎无独立 "reward" 事件，奖惩硬编码在 dieAfter2，
	//          拦截点见 noname/library/element/content.js:11694-11697；被 dieBefore 挡在身前，
	//          dcwujie character/sp2/skill.js:5720 就是用 trigger.set("noDieAfter2", true) 抹掉正式奖励）。
	//   条件 = 主公技三件套（zhuSkill + hasZhuSkill 自检）；来源存在、群势力、不是你；你已失去枭行或狼志；
	//          且本次死亡确实会给来源发「奖惩」（照抄 identity.js:3136-3148 的奖励条件）。
	//   代价 = 来源放弃自己的奖惩（noDieAfter2）。
	//   效果 = 令你获得「其中一或两个」（被失去的 枭行/狼志）；若两个 ⇒ 你摸三张 + 失去「附义」。
	//   持续 = 获得技能持久；失去附义永久。
	//   边界 = 你的枭行狼志都在 ⇒ 不触发；两技能都在手上不可选；来源可拒绝；来源非群/就是你 ⇒ 不触发。
	// 原生取证（同模式 3+）：
	//   · 拦截 dieAfter2：dcwujie(character/sp2/skill.js:5708) trigger:{player:"dieBefore"} trigger.set("noDieAfter2",true)。
	//   · 奖惩替换：gz_chuchong(mode/guozhan.js:18075) trigger:{source:"dieAfter"} + noDieAfter2 skillTag。
	//   · 主公技三件套：hujia(character/standard.js:445) zhuSkill + player.hasZhuSkill。
	//   · 群势力判定：hujia filter `current.group === "wei"`（本处改 qun）。
	threed_fuyi: {
		audio: 2,
		zhuSkill: true,
		logTarget: "source",
		trigger: { global: "dieBefore" },
		filter(event, player) {
			if (!player.hasZhuSkill("threed_fuyi")) return false;
			if (get.mode() != "identity" || (_status.mode && _status.mode != "normal")) return false;
			const source = event.source;
			if (!source || source == player || !source.isIn()) return false;
			if (source.group != "qun") return false;
			// 你至少要失去过枭行或狼志其中之一
			const lostX = !player.hasSkill("threed_xiaoxing", null, null, false);
			const lostL = !player.hasSkill("threed_langzhi", null, null, false);
			if (!lostX && !lostL) return false;
			// 本次死亡是否真的会给来源发放身份奖惩（照抄 identity.js dieAfter2 的奖励条件）
			const dying = event.player;
			if (!dying) return false;
			const id = dying.identity;
			if (id === "fan" || id === "commoner" || id === "mingzhong") return true;
			if (id === "zhong" && source.identity === "zhu" && source.isZhu) return true;
			return false;
		},
		async cost(event, trigger, player) {
			// 让「其他群势力角色」（= 击杀来源）决定是否改为令轲比能获得技能
			const source = trigger.source;
			const lost = [];
			if (!player.hasSkill("threed_xiaoxing", null, null, false)) lost.push("threed_xiaoxing");
			if (!player.hasSkill("threed_langzhi", null, null, false)) lost.push("threed_langzhi");
			const boolResult = await source
				.chooseBool(
					`附义：${get.translation(player)}已失去【枭行】【狼志】。是否放弃你本次的奖惩，改为令其获得其中一或两个？`
				)
				.set("ai", () => {
					// 队友会乐意把技能还给主公；敌人不放弃自己的奖励。
					return get.attitude(source, player) > 0;
				})
			.forResult();
		const bool = !!boolResult?.bool;
			event.result = { bool: !!bool, cost_data: { lost: lost.slice(), source } };
		},
		async content(event, trigger, player) {
			const { lost, source } = event.cost_data;
			if (!lost || !lost.length) return;
			// 抹掉来源本次的身份奖惩（拦截 dieAfter2）
			trigger.set("noDieAfter2", true);
			// 令轲比能「获得其中一或两个」——由来源决定给一个还是两个（两个需两者皆失）。
			let chosen = lost.slice();
			if (lost.length >= 2) {
				const num = await source
					.chooseControl([
						`令其获得「${get.translation(lost[0])}」或「${get.translation(lost[1])}」中的一个`,
						"令其获得两个（其摸三张牌，失去「附义」）",
					])
					.set("dialogcontrol", true)
					.set("prompt", "附义：令其获得其中一或两个技能")
					.set("ai", () => (get.attitude(source, player) > 0 ? 1 : 0))
					.forResult();
				if (num?.index === 1) {
					chosen = lost.slice();
				} else {
					// 只给一个：让来源挑一个
					const names = lost.map((s) => get.translation(s));
					const pick = await source
						.chooseControl(names)
						.set("prompt", "附义：令其获得其中哪一个技能")
						.set("ai", () => 0)
						.forResult();
					if (pick?.index >= 0 && pick.index < lost.length) chosen = [lost[pick.index]];
				}
			}
			if (!chosen.length) return;
			for (const sid of chosen) {
				if (!player.hasSkill(sid, null, null, false)) player.addSkill(sid);
			}
			// 若为两个 ⇒ 你摸三张牌，失去「附义」
			if (chosen.length >= 2) {
				await player.draw(3);
				player.removeSkill("threed_fuyi");
				game.log(player, "摸了三张牌，并失去了", "#g【附义】");
			}
		},
	},
	// === 忿论（3D12J003 廖立）===
	// 描述（原文）：一名其他角色的结束阶段开始时，若其于此回合内使用的牌曾被牌响应，你可与包括该角色在内的至多两名角色共同拼点。
	//
	// ---- 七问 ----
	//   谁   = 廖立（player）：你发起拼点；对方是「一名其他角色」（结束阶段的主人）+ 至多一名额外角色。
	//   何时 = 「一名其他角色的结束阶段开始时」= global:"phaseJieshuBegin"（clan.js:758 / huicui.js:779 等
	//          都是 global:"phaseJieshuBegin" 同款入口；结束阶段的 begin 时机，不是 phaseEnd）。
	//   条件 = ① 是「其他角色」⇒ event.player !== player；
	//          ②「其于此回合内使用的牌曾被牌响应」⇒ 该角色本回合 useCard 历史里存在一张牌，
	//             在全场本回合的 respond/useCard 事件的 respondTo[1] 里出现过（dcsigong huicui.js:9583-9591 同款取证口径）。
	//   代价 = 无牌面代价（拼点牌亮出后本身会失去，属拼点机制，不是额外代价）。
	//   效果 = 与「包括该角色在内的至多两名角色」共同拼点 = 发起者（廖立）对 1~2 名目标做「共同拼点」，
	//          该角色必为其中之一，另可再加入至多一名角色（0 或 1 个额外目标）。
	//   持续 = 立即（一次拼点结算）。
	//   边界 = 至少要有该角色（必选）；额外角色可 0；拼点资格用 player.canCompare(target)（双方有手牌）；
	//          任一方空手时共同拼点会 cancelled（content.js:6005-6016），用可选链读结果；
	//          「共同拼点」是所有人同一场比最大，结果是单一 winner（非逐对 bool）。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「结束阶段开始时（他人）」：dcsigong huicui.js:9575 global:"phaseJieshuBegin"；
	//     clan.js:758、huicui.js:779、mobile.js:4778 均为 global:"phaseJieshuBegin"。
	//   · 「本回合内使用牌被响应过」：dcsigong huicui.js:9583-9591 —— 收集全场 useCard/respond 历史，
	//     filter(i => i.respondTo).map(e => e.respondTo)，再看 event.player.hasHistory("useCard", evt => respondEvts.some(l => l[1]==evt.card))。
	//     本技能同一口径（respondTo = [原使用者, 原牌]，content.js:5089 写入）。
	//   · 「共同拼点」= chooseToCompare(targets).setContent("chooseToCompareMeanwhile")
	//     （content.js:6002-6217；范本 twdanlie character/tw.js:11381）。**默认的 chooseToCompare(数组) 是
	//     chooseToCompareMultiple = 逐对比点，不是同时比最大**，必须 setContent 才是共同拼点。
	//     结果 result.winner = 唯一最大者（平局 winner=null），result.num1[]/num2[] 为各对点数。
	//   · 「拼点输的次数」：这一场共同拼点里 winner!==廖立 即算输 1 次（玩家按「场数」理解，见 qicai 的 X）。
	//
	// ---- 呈现 ----
	//   无常驻可视状态（一次结算即止），不需要 mark。
	//
	// ---- AI ----
	//   触发技：cost 只做「是否发动」的选择（chooseBool）。AI 判断：若廖立手牌大（愿意拼）且对目标有利则发动；
	//   简化：仅当手牌点数最大牌点数够高、且至少一个目标为敌方时发动（get.effect(拼点) 难打分，用 attitude 近似）。
	threed_fenlun: {
		audio: 2,
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			if (event.player === player || !event.player.isIn()) return false;
			if (!player.canCompare(event.player)) return false;
			// 「其于此回合内使用的牌曾被牌响应」：全场本回合 respond/useCard 的 respondTo 集合
			let respondEvts = [];
			for (const current of game.filterPlayer2()) {
				respondEvts.addArray(current.getHistory("useCard"));
				respondEvts.addArray(current.getHistory("respond"));
			}
			respondEvts = respondEvts.filter((i) => i.respondTo).map((evt) => evt.respondTo);
			return event.player.hasHistory("useCard", (evt) => {
				if (!evt.card) return false;
				return respondEvts.some((list) => list[1] == evt.card);
			});
		},
		async cost(event, trigger, player) {
			// 「可」：可选发动，给可取消路径（chooseBool）
			event.result = await player
				.chooseBool(
					get.prompt("threed_fenlun", trigger.player),
					`与${get.translation(trigger.player)}（及至多一名其他角色）共同拼点`
				)
				.set("ai", () => {
					const { player: me, target } = get.event();
					if (!me?.isIn?.() || !target?.isIn?.()) return false;
					// 有胜算（手牌最大点数 >= 7）且对方为敌时发动
					const maxNum = Math.max(0, ...me.getCards("h").map((c) => get.number(c)));
					const att = get.attitude(me, target);
					return maxNum >= 7 && att < 0;
				})
				.set("player", player)
				.set("target", trigger.player)
				.forResult();
		},
		async content(event, trigger, player) {
			const main = trigger.player;
			if (!main?.isIn()) return;
			// 播报/记技能
			player.logSkill("threed_fenlun", main);
			// 选「额外」目标（0~1 名）：该角色已必选，另可再加入至多一名角色使总数达 2
			const extraResult = await player
				.chooseTarget(
					"忿论：可再选择至多一名角色一并与你共同拼点",
					[0, 1],
					(card, player2, target) => {
						if (target === main) return false;
						if (!target.isIn()) return false;
						return player2.canCompare(target);
					}
				)
				.set("ai", (target) => {
					const me = get.player();
					const att = get.attitude(me, target);
					if (att >= 0) return -1;
					return -att + (target.countCards("h") > 2 ? 1 : 0);
				})
				.forResult();
			if (!player.isIn()) return;
			const targets = [];
			if (player.canCompare(main)) targets.push(main);
			else return;
			const extra = extraResult?.targets?.[0];
			if (extra && extra.isIn() && extra !== main && player.canCompare(extra)) targets.push(extra);
			if (!targets.length) return;
			// 共同拼点（比点数最大）——chooseToCompare(数组) 默认是「逐对比点」（chooseToCompareMultiple），
			// 必须 setContent("chooseToCompareMeanwhile") 才是「所有参与者在同一场比最大」
			// （范本 twdanlie character/tw.js:11381；共同拼点结果 result.winner = 唯一最大者，平局 winner=null）。
			await player.chooseToCompare(targets).setContent("chooseToCompareMeanwhile").forResult();
			// 这里不再手动累加弃才 X：这场共同拼点结束时引擎会自动派发 chooseToCompareAfter，
			// 由弃才 compare 子技能统一判定「没赢（含平局/并列最大）⇒ X+1」，避免与那边重复计数。
		},
	},

	// === 弃才（3D12J003 廖立）===
	// 描述（原文）：你于回合外失去所有手牌后，你可从牌堆底摸（3-X）张牌（X为你此轮拼点输的次数）。你不以此法获得牌后，令X减至0。
	//
	// ---- 七问 ----
	//   谁   = 廖立（player）：你失去手牌、你摸牌。
	//   何时 = 「你于回合外失去所有手牌后」= loseAfter（+全局补齐事件）触发器：player:["loseAfter"] + global:[...]（dcshizhao sp2.js:7065-7071 完全同款）。
	//   条件 = ①「于回合外」⇒ _status.currentPhase != player；
	//          ②「失去所有手牌后」⇒ !player.hasCards("h") 且本次失去含手牌 event.getl(player).hs.length > 0（dcshizhao 同款）。
	//   代价 = 无（可选发动，从牌堆底摸牌是收益）。
	//   效果 = 从牌堆底摸（3-X）张牌，X = 本轮拼点输的次数（即 player.countMark("threed_qicai")）。
	//   持续 = X 的清理：①本轮结束（roundStart 重置）；②「你不以此法获得牌后」⇒ 获得非本技能摸的牌时 X 归 0。
	//   边界 = X>=3 时摸 0 张（无牌可摸，仍可选择但无效果）；X 为 mark 数值，intro.markcount 实时显示角标；
	//          X 的累加来自两处：忿论的共同拼点（content 读 result.winner 累加 1）、弃才 compare 子技能
	//          （单挑 chooseToCompareAfter，没赢算输 1，见 compare）；两者不重复。
	//          回合内失去手牌不触发；空手牌时本就不触发（已在 filter 保证失去含手牌）。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「于回合外失去所有手牌后」：dcshizhao sp2.js:7062-7072
	//       trigger: { player:["loseAfter"], global:["equipAfter","addJudgeAfter","gainAfter","loseAsyncAfter","addToExpansionAfter"] }
	//       filter: player !== _status.currentPhase && !player.hasCards("h") && event.getl(player).hs.length > 0
	//     （本技能照抄该入口与 filter，AGENTS §4.4 R13 的失去牌监听组合正是这一组。）
	//   · 「从牌堆底摸 X 张」：player.draw(n,"bottom")（player.js:7642-7643 解析 "bottom" 到 next.bottom；sp2.js:7076 draw(2) 同族）。
	//     古早范本 duchi/shiming 等用 draw(...,"bottom")。
	//   · 「每轮开始重置数值」：roundStart 挂在 phase 事件上 ⇒ 必须 global:"roundStart"（qunyou_zhenfeng qunsai.js:15343-15348；
	//     threed_11j_luotong.js:37 同款；chashui_kuitian qunsai 6177-6180 明确用 global 才能全员生效）。
	//   · 「不以此法获得牌后令 X 归 0」：监听 player:"gainAfter"，用 gaintag 区分是否本技能摸的牌
	//     （本技能摸的牌打 threed_qicai 标记；获得的牌若无一带标记 ⇒ 非本技能获得 ⇒ 归 0）。
	//     注意「摸牌」的 gain 子事件：event.getg(player) 拿到的牌即本次获得（draw 的 result.cards，R14）。
	//
	// ---- 呈现 ----
	//   X 是常驻可视状态 ⇒ mark:true + marktext "才" + intro（含 X 当前值）；数值走 addMark/removeMark 托管（R18）。
	//   同源：dynamicTranslate 读 player.countMark("threed_qicai")，content 的摸牌数也只读它（AGENTS §6）。
	//
	// ---- AI ----
	//   触发技：cost 里 chooseBool。AI 判断 (3-X) > 0 即愿意发动（白摸牌是正收益），且手牌已空、摸牌有用。
	threed_qicai: {
		audio: 2,
		mark: true,
		marktext: "才",
		intro: {
			name: "弃才",
			// markcount 角标实时显示 X（=本轮拼点输的次数 = player.countMark("threed_qicai")）。
			// 引擎：intro.markcount 为函数时取返回值渲染角标（player.js:4703-4726，字符串 "mark" 不被识别，必须写函数）。
			markcount(storage, player) {
				return player.countMark("threed_qicai");
			},
			content(storage, player) {
				const x = player.countMark("threed_qicai");
				return `本轮拼点输了 ${x} 次（从牌堆底摸牌数 = 3-X = ${Math.max(0, 3 - x)}）`;
			},
		},
		onremove(player) {
			delete player.storage.threed_qicai;
		},
		trigger: {
			player: ["loseAfter", "discardAfter"],
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		filter(event, player) {
			if (_status.currentPhase == player) return false;
			if (player.hasCards("h")) return false;
			const evt = event.getl && event.getl(player);
			return !!(evt && evt.hs && evt.hs.length);
		},
		async cost(event, trigger, player) {
			const x = player.countMark("threed_qicai");
			const num = Math.max(0, 3 - x);
			event.result = await player
				.chooseBool(get.prompt("threed_qicai"), `从牌堆底摸${get.cnNumber(num)}张牌（3-X，X=${x}）`)
				.set("ai", () => {
					const me = get.event().player;
					return num > 0 && me && me.isIn();
				})
				.set("player", player)
				.forResult();
		},
		async content(event, trigger, player) {
			const x = player.countMark("threed_qicai");
			const num = Math.max(0, 3 - x);
			player.logSkill("threed_qicai");
			if (num <= 0) return;
			// 从牌堆底摸牌，并给牌打标记，用于「不以此法获得牌后」的判定
			// 位置参数形式：draw(num, "bottom")（player.js:7630-7643 解析 num 与 "bottom"）；
			// 不能用对象 {n,...}（对象形式是 Object.assign，n 不会映射到 num）
			const next = player.draw(num, "bottom");
			next.gaintag.add("threed_qicai");
			await next.forResult();
		},
		group: ["threed_qicai_reset", "threed_qicai_round", "threed_qicai_compare"],
		subSkill: {
			// 「你此轮拼点输的次数」——监听 chooseToCompareAfter。
			// ⚠️ 引擎对**每个** chooseToCompare 事件（不论 content 是单挑 chooseToCompare 还是
			//   setContent("chooseToCompareMeanwhile") 共同拼点）都会在事件结束时自动派发
			//   `chooseToCompareAfter`（gameEvent.loop：finished 后 trigger("End"→"After")，gameEvent.js:243-249）。
			//   所以别人的技能（如 sm_xianxing）发起的共同拼点，这里也能收到——之前错误地只认单挑的
			//   number num1/num2，把 Meanwhile 的数组结果（result.num1=[]）排除了，导致共同拼点输了不计数。
			// 口径（用户定稿）：一场拼点「没赢（含平局/并列最大）」即算输 1 次。
			//   · 单挑 result.winner：赢家；平局时 tie 且 winner 不设（沿用 null）。
			//   · 共同拼点 result.winner：唯一最大者；并列最大/全场平 → null。
			//   两种都用「winner !== 廖立」统一判「没赢」，天然覆盖平局（null!==player）。
			compare: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "chooseToCompareAfter" },
				filter(event, player) {
					const res = event.result;
					if (!res || res.cancelled) return false;
					// 廖立必须是参与者：单挑看 player/target，共同拼点看 player/targets
					let joined = event.player === player || event.target === player;
					if (!joined && Array.isArray(event.targets)) joined = event.targets.includes(player);
					if (!joined) return false;
					// 没赢（含平局、并列最大）⇒ 算输
					return res.winner !== player;
				},
				async content(event, trigger, player) {
					player.addMark("threed_qicai", 1, false);
				},
			},
		},
	},

	// === 弃才·X归零（辅助技）===
	// 「你不以此法获得牌后，令X减至0」：本技能摸的牌带 threed_qicai gaintag；
	// 若获得的牌里一张都不带该 tag ⇒ 是「不以此法获得」⇒ X 归 0。
	threed_qicai_reset: {
		charlotte: true,
		forced: true,
		popup: false,
		trigger: { player: "gainAfter" },
		filter(event, player) {
			if (!player.countMark("threed_qicai")) return false;
			const gains = event.getg ? event.getg(player) : [];
			if (!gains || !gains.length) return false;
			// 全部带 threed_qicai tag ⇒ 是本技能摸的牌，不重置
			return !gains.every((card) => card.hasGaintag && card.hasGaintag("threed_qicai"));
		},
		async content(event, trigger, player) {
			const x = player.countMark("threed_qicai");
			if (x > 0) {
				player.removeMark("threed_qicai", x, false);
				game.log(player, "令【弃才】的 X 减至", "#y0");
			}
		},
	},

	// === 弃才·轮次重置（辅助技）===
	// 本轮结束（roundStart 派发，下轮开始）时清空 X。
	threed_qicai_round: {
		charlotte: true,
		forced: true,
		popup: false,
		trigger: { global: "roundStart" },
		filter(event, player) {
			return player.countMark("threed_qicai") > 0;
		},
		async content(event, trigger, player) {
			const x = player.countMark("threed_qicai");
			if (x > 0) player.removeMark("threed_qicai", x, false);
		},
	},
	// === 凝备（3D12J002 娄圭）===
	// 描述原文：结束阶段，你可将一张黑色非装备牌置入防具栏，令一名无“坔城”角色获得“坔城”；
	//   若其不为你，你摸两张牌。
	//
	// 七问：
	//   谁   = 娄圭（你）：你选牌、你把牌置入你自己的防具栏、你选获得“坔城”的角色、你摸牌。
	//   何时 = 结束阶段 = player:"phaseJieshu"（AGENTS R15：结束阶段是 phaseJieshu，不是 phaseEnd）。
	//   条件 = 可选（“可”）；须手牌里有黑色非装备牌；须场上存在无“坔城”的存活角色。
	//   代价 = 把一张黑色非装备手牌置入防具栏（该牌从手牌移到装备区，是可逆的正常装备操作）。
	//   效果 = 目标角色获得技能“坔城”；若目标≠你，你摸两张牌。
	//   持续 = 技能“坔城”立即获得；留在目标身上直到其因“坔城”自身“否则”分支被全体失去。
	//   边界 = 目标可以是自己（“若其不为你”暗示可为己）；防具栏已有防具 → equip() 自动替换（旧牌走 lose 链）；
	//          防具栏被废除（canEquip 失败）→ filter 里挡掉；没有黑色非装备手牌 / 无人缺“坔城” → 不可发动。
	threed_ningbei: {
		audio: 2,
		trigger: { player: "phaseJieshu" },
		filter(event, player) {
			if (!player.isIn()) return false;
			// 防具栏必须能装（未被废除、或已有防具可替换），否则 equip() 会把牌丢弃——挡在这里
			if (!player.hasEquipableSlot(2)) return false;
			// 手里要有黑色非装备牌（非装备 = type2 不是 equip）
			if (!player.hasCard((card) => get.color(card, player) == "black" && get.type2(card, player) != "equip", "h")) {
				return false;
			}
			// 场上要有“无坔城”的存活角色（可为己）
			if (!game.hasPlayer((current) => current.isIn() && !current.hasSkill("threed_dicheng"))) {
				return false;
			}
			return true;
		},
		// 可选发动：cost 是唯一“是否发动”入口；选牌/选目标都在这里问，任一步取消即整次取消。
		async cost(event, trigger, player) {
			// ① 选一张黑色非装备手牌
			const cardResult = await player
				.chooseCard("凝备：将一张黑色非装备牌置入你的防具栏", "h", (card) => {
					return get.color(card, player) == "black" && get.type2(card, player) != "equip";
				})
				.set("ai", (card) => {
					const me = get.player();
					const armor = me.getEquip(2);
					const armorLoss = armor ? get.equipValue(armor, me) : 0;
					const hasOtherAlly = game.hasPlayer(
						(p) => p !== me && p.isIn() && !p.hasSkill("threed_dicheng") && get.attitude(me, p) > 0
					);
					const gain = hasOtherAlly ? 6 : 1.5;
					if (armorLoss >= gain) return -1;
					return 6 - get.value(card, me);
				})
				.forResult();
			if (!cardResult?.bool || !cardResult.cards?.length) return;
			// ② 选一名无“坔城”的角色（可为己）
			const targetResult = await player
				.chooseTarget("凝备：令一名无“坔城”的角色获得“坔城”", (card, player2, target) => {
					return target.isIn() && !target.hasSkill("threed_dicheng");
				})
				.set("ai", (target) => {
					const me = get.player();
					const att = get.attitude(me, target);
					if (att <= 0) return -3;
					return target !== me ? 8 : 2;
				})
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) return;
			event.result = {
				bool: true,
				cost_data: {
					card: cardResult.cards[0],
					target: targetResult.targets[0],
				},
			};
		},
		async content(event, trigger, player) {
			const card = event.cost_data.card;
			const target = event.cost_data.target;
			if (!card || !target) return;
			player.logSkill("threed_ningbei", target);
			// 置入防具栏：底牌换成**无效果的衍生牌** threed_ningbei_card（同原生〖工巧〗：进装备区的是衍生牌，
			// 原牌不再当作原牌使用）。用 viewAs + subtypes=equip2 走正规 equip 链，底牌随虚拟装备进装备区。
			if (player.isIn() && player.getCards("he").includes(card)) {
				const vcard = get.autoViewAs({ name: "threed_ningbei_card" }, [card]);
				vcard.subtypes = ["equip2"];
				await player.equip(vcard);
			}
			// 授予“坔城”（目标可能已死亡/离场，判 isIn）
			if (target.isIn() && !target.hasSkill("threed_dicheng")) {
				target.addSkill("threed_dicheng");
				game.log(target, "获得了技能", "#g【坔城】");
			}
			// 若其不为你，你摸两张牌
			if (target != player && player.isIn()) {
				await player.draw(2);
			}
		},
	},

	// === 坔城（3D12J002 娄圭 · 授予技）===
	// 描述原文：锁定技，你受到黑色【杀】造成伤害时，若娄圭防具栏有“凝备”牌，此伤害-1；
	//   否则，所有角色失去“坔城”。
	//
	// 七问：
	//   谁   = 持有“坔城”的角色（被伤害者，player）；娄圭的防具栏是条件来源；失败时全体失去技能。
	//   何时 = 受到伤害时 = player:"damageBegin2"（伤害值可改的最晚窗口，原生 damage 减伤范本见
	//          clan.js:2381 huntianyi_skill、tw.js:25264 twzuhuo_effect 均挂 player:"damageBegin2"）。
	//   条件 = 伤害渠道为【杀】（event.card?.name=="sha"）且该【杀】为黑色（get.color==black）；
	//          且娄圭防具栏装备着衍生牌 threed_ningbei_card（由〖凝备〗置入，判虚拟牌名而非底牌）。
	//   代价 = 无（锁定技，被动）。
	//   效果 = 若娄圭存在且其防具栏有“凝备”牌 → 伤害-1；否则 → 所有角色失去“坔城”。
	//   持续 = 伤害-1 立即；全体失去技能为永久。
	//   边界 = 娄圭已阵亡/不在场 → 视同“防具栏无凝备牌” → 全体失去；
	//          伤害值已<=1 时 -1 后归 0（不再造成伤害，引擎按 num<=0 不计）；属性【杀】仍按颜色判黑。
	threed_dicheng: {
		locked: true,
		forced: true,
		trigger: { player: "damageBegin2" },
		filter(event, player) {
			if (!event.card || event.card.name != "sha") return false;
			return get.color(event.card) == "black";
		},
		async content(event, trigger, player) {
			const lougui = lib.threedLouguiPlayer();
			const has = lougui && lib.threedNingbeiInArmor(lougui);
			if (has) {
				// 有“凝备”牌：此伤害-1
				trigger.num = Math.max(0, trigger.num - 1);
				game.log(player, "的【坔城】：娄圭防具栏有“凝备”牌，此伤害-1");
			} else {
				// 否则：所有角色失去“坔城”
				game.log("#g【坔城】失效，所有角色失去了“坔城”");
				game.filterPlayer((current) => current.hasSkill("threed_dicheng")).forEach((current) => {
					current.removeSkill("threed_dicheng");
				});
			}
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (typeof card !== "object" || card.name !== "sha" || get.color(card) !== "black") return;
					const lougui = lib.threedLouguiPlayer();
					if (!lougui || !lib.threedNingbeiInArmor(lougui)) return;
					if (player.hasSkill("jiu")) return [1, 0.5];
					return "zeroplayertarget";
				},
			},
		},
	},

	// === 尽策（3D12J002 娄圭）===
	// 描述原文：锁定技，轮次结束时，体力值唯一最大的角色选择你区域里的至多两张牌，
	//   然后你均使用/收回/重铸这些牌。
	// FAQ：发动“尽策”时，单独选择是使用、收回还是重铸。
	//
	// 七问：
	//   谁   = 娄圭（你，技能拥有者）；“体力值唯一最大的角色”做选牌；随后娄圭逐张决定处理方式。
	//   何时 = 轮次结束时 = global:"roundEnd"（范本 offline.js:10655、clan.js:5321、tw.js:15423）。
	//   条件 = 锁定技（必发动，无需“可以”）；须存在“体力值唯一最大”的角色（平局/无人即无唯一最大 → 不结算）。
	//   代价 = 无（把娄圭区域里的牌交出去处理）。
	//   效果 = 唯一体力最大的角色从娄圭区域（手牌/装备/判定）选至多两张；
	//          娄圭对每张单独选择：使用 / 收回（获得）/ 重铸。
	//   持续 = 立即。
	//   边界 = 娄圭区域无牌 → 无法选择，跳过；唯一最大者就是娄圭自己 → 自己选、自己处理；
	//          装备区里因“凝备”置入的牌可被“使用”（FAQ 明确：通常不可如手牌使用，可在尽策里使用）；
	//          “使用”若无可合法目标 → 该张不提供“使用”选项，只能收回/重铸；
	//          只有装备区/判定区的牌能“收回”（手牌区的牌本就在手里，不提供收回，也不由尽策代管）；
	//          “重铸”同样只给装备区/判定区的牌；被 viewAs 包住的牌（如“凝备”牌）只能“收回”。
	threed_jince: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { global: "roundEnd" },
		filter(event, player) {
			if (!player.isIn()) return false;
			// 娄圭区域里要有牌可供选择
			if (!player.countCards("hej")) return false;
			// 须存在“体力值唯一最大”的角色
			return game.hasPlayer((current) => current.isIn() && current.isMaxHp(true));
		},
		async content(event, trigger, player) {
			// 找出“体力值唯一最大的角色”（至多一个）
			const maxPlayer = game.filterPlayer((current) => current.isIn() && current.isMaxHp(true))[0];
			if (!maxPlayer) return;
			const cards = player.getCards("hej");
			if (!cards.length) return;
			// 该角色从娄圭区域选至多两张牌
			const result = await maxPlayer
				.choosePlayerCard({
					target: player,
					position: "hej",
					selectButton: [0, Math.min(2, cards.length)],
					prompt: `尽策：选择${get.translation(player)}区域里的至多两张牌`,
				})
				.set("ai", (button) => {
					const me = get.player();
					const pos = get.position(button.link);
					if (pos === "h") return -10;
					const att = get.attitude(me, player);
					const wrap = player.getVCards("e").find((vc) => Array.isArray(vc.cards) && vc.cards.includes(button.link));
					if (att > 0) {
						if (pos === "j") return -get.effect(player, button.link, player, player);
						if (wrap) return -2;
						if (get.name(button.link, player) === "baiyin" && player.isDamaged()) return 8;
						const ev = get.equipValue(button.link, player);
						return ev < 5.5 ? 5.5 - ev : -1;
					}
					if (wrap && game.countPlayer((p) => p.hasSkill("threed_dicheng")) >= 2) return 4;
					return -1;
				})
				.forResult();
			if (!result?.bool || !result.cards?.length) return;
			// result.cards 可能是装备区的 viewAs 展示牌，统一解析成实体牌
			const picked = result.cards.filter(Boolean);
			// 先剔除手牌区的牌（它们不参与「收回/重铸」），再决定是否算作发动，
			// 避免只选到手牌时留下一条没有任何实际结算的“发动了【尽策】”日志。
			const targets = [];
			for (const original of picked) {
				const card = lib.threedResolveRealCard(original);
				if (!card || !player.getCards("hej").includes(card)) continue;
				// 区域以「玩家选中的那张」为准：装备区的 viewAs 展示牌其底牌已被 goto(ui.special)
				// （player.js:15302-15304），对底牌调 get.position 会得到 "s" 而不是 "e"。
				// 所以只在原始选牌判不出（null）时才回退到底牌。
				const rawPosition = get.position(original);
				const position = rawPosition ?? get.position(card);
				// 手牌区的牌本就在手里：既无「收回」可言，也不该由尽策代管使用/重铸。
				if (position == "h") continue;
				targets.push({ card, position });
			}
			if (!targets.length) return;
			player.logSkill("threed_jince", maxPlayer);
			// 逐张：娄圭单独选择 使用 / 收回 / 重铸
			for (const { card, position } of targets) {
				if (!player.isIn()) return;
				// 装备区里被 viewAs 包住的牌（如〖凝备〗置入的 threed_ningbei_card）拿到的是实体底牌，
				// 它已不再代表原牌：只能「收回」，不能当原牌使用或重铸（重铸会凭空换一张牌）。
				const wrap = player.getVCards("e").find((vcard) => Array.isArray(vcard.cards) && vcard.cards.includes(card));
				const choices = [];
				// 「使用」：装备区的牌才谈得上使用（判定区的牌不能使用）；被 viewAs 包住的只能收回。
				if (!wrap && position != "j" && player.hasUseTarget(card)) choices.push("使用");
				// 「收回」= 把不在手牌区的牌收回手牌（手牌区已在上方 continue 排除）。
				choices.push("收回");
				// 「重铸」：被 viewAs 包住的牌不提供（底牌已不代表原牌，重铸等于凭空换牌）。
				if (!wrap) choices.push("重铸");
				const ctrlResult = await player
					.chooseControl(choices)
					.set("prompt", `尽策：请选择处理${get.translation(wrap ? wrap.name : card)}的方式`)
					.set("ai", () => {
						const useVal = choices.includes("使用") ? player.getUseValue(card) : -Infinity;
						const keepVal = get.value(card, player);
						const recastVal = choices.includes("重铸") ? (position === "j" ? 6 : 5.5) : -Infinity;
						let best = "收回";
						let bestScore = keepVal;
						if (useVal > bestScore) {
							best = "使用";
							bestScore = useVal;
						}
						if (recastVal > bestScore) {
							best = "重铸";
						}
						return best;
					})
					.forResult();
				const choice = ctrlResult?.control;
				if (choice == "使用") {
					const useRes = await player.chooseUseTarget(card, true, false).forResult();
					if (!useRes?.bool && player.isIn() && player.getCards("hej").includes(card)) {
						// 取消目标 → 退回到“收回”，保证牌不丢（牌此时仍在原区域，gain 即收回手牌）
						await player.gain(card, "gain2");
					}
				} else if (choice == "重铸") {
					await player.recast(card);
				} else {
					// 收回：装备区/判定区的牌移回手牌
					await player.gain(card, "gain2");
				}
			}
		},
	},
	// === 命也（3D12J005 孙和）===
	// 描述（原文）：锁定技，回合内外每轮各限一次，你使用基本牌或普通锦囊牌时，你取消此牌，
	//   且令之不计限制次数，然后摸两张牌。若如此做，若你为孙和，则你可弃置一张红桃牌，回复1点体力；
	//   否则你可令孙和获得被取消的牌。
	//
	// ---- 七问 ----
	//   谁   = 命也的持有者（player，通常是孙和本人，也可能被「党乎」授予）。
	//          「若你为孙和」判 `player.name === "threed_sunhe"`（原生 player.name 即角色 id，
	//          见 character/mobile.js:17925、extra.js:665 等 `player.name == "xxx"` 同款）。
	//          「令孙和获得被取消的牌」= 场上名为 threed_sunhe 的角色获得。
	//   何时 = 「你使用基本牌或普通锦囊牌时」→ player:"useCard1"（牌已离手、进入结算前的时机；
	//          同款取消入口：character/collab.js:6377 renneyan `player:"useCard1"`、
	//          character/xianding.js:26540 dczhidui `player:"useCard"`）。
	//          「取消此牌」用的正是 useCard1 + `trigger.targets.length=0; trigger.all_excluded=true;`
	//          （renneyan collab.js:6415-6417、oltuishi sp.js:19478-19479、dcchibi sp2.js:1891-1892）。
	//   条件 = 锁定技无「可以」（发动本身强制）；「回合内外每轮各限一次」= 本轮内（自己回合）一次、
	//          本轮外（非自己回合）一次，两套计数各自独立，均在本轮开始时刷新。
	//          回合内判据 `_status.currentPhase === player`（原生同款：sp.js:9573、yijiang.js:9774 等）。
	//   代价 = 无牌面代价；「取消此牌」= 此牌不结算。
	//   效果 = ① 取消此牌（targets 清空、all_excluded）；
	//          ② 令之不计限制次数（trigger.addCount=false；并把已 +1 的 stat 计数 -1 抹平）；
	//          ③ 摸两张牌；
	//          ④ 若你为孙和：可弃一张红桃牌，回复1点体力（"可" → 有取消路径）；
	//             否则：可令孙和获得被取消的牌（"可" → 有取消路径）。
	//   持续 = ①②③ 立即；④ 立即；两套计数持续到本轮结束。
	//   边界 = 被取消的牌在 useCard1 时仍在「处理区(o)」，用 `trigger.cards.filterInD()` 取实体牌
	//          （dcchibi sp2.js:1893-1894、dcchongwang huicui.js:12469 `trigger.cards.filterInD()` 同款）；
	//          孙和不在场/已死 → "令孙和获得" 无对象，跳过该分支；
	//          孙和已满血 → 弃红桃回血可选，可取消；孙和手牌无红桃 → 该分支不可选。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「使用时取消此牌」：renneyan character/collab.js:6374（useCard1 + all_excluded）；
	//     oltuishi character/sp.js:19413（useCard + all_excluded）；dcchibi character/sp2.js:1870
	//     （令此牌无效并获得此牌，gain(filterInD)）；dcchongwang character/huicui.js:12448
	//     （令此牌无效 / 收回此牌，useCardAfter 里 gain）。
	//   · 「令之不计限制次数」：renneyan collab.js:6395-6401（addCount=false + stat[name]--）；
	//     dczhidui xianding.js:26585-26593 同款。
	//   · 「每轮限一次」两套计数：用 storage 记 round 号 + 两个布尔，见 luochong sp.js:28074
	//     `player.storage.luochong_round` 记轮、clanfangzhen clan.js:6745 用 `game.roundNumber` 比对，
	//     addTempSkill(skill,"roundStart") 清计数（全扩展普用，如 potshanxi bingshi.js:434）。
	//   · 「弃置一张红桃牌」：chooseToDiscard + filterCard `get.suit(card)=="heart"`
	//     （shenhua.js:7622、refresh.js:9612 同款）。
	//   · 「回复1点体力」：player.recover(1)（player.js:8734）。
	//
	// ---- 呈现 ----
	//   · 锁定技，无 mark；两套「每轮各限一次」计数对玩家不可见细节，靠描述说明，不额外上 mark。
	//   · 描述用 translate/threed.js 的 `threed_mingye_info`（完整原文），内容不随状态变，无 dynamicTranslate。
	//
	// ---- AI ----
	//   锁定技无 check/order（引擎强制发动）。两处「可」需要 ai：
	//   · 弃红桃回血：处于受伤时回血是收益，AI 在 `choice` 上判 `player.isDamaged()`；
	//   · 令孙和获得被取消的牌：基本牌/锦囊被取消后，若孙和是友方则收益为正（给她补一张），
	//     否则不发动。用 get.attitude(player, sunhe) > 0 判定。
	threed_mingye: {
		audio: 2,
		locked: true,
		trigger: { player: "useCard1" },
		filter(event, player) {
			// 只对基本牌 / 普通锦囊牌生效（延时锦囊、装备牌不算）
			if (!["basic", "trick"].includes(get.type2(event.card))) {
				return false;
			}
			// 已被其它技能取消的牌不再重复处理
			if (event.all_excluded) {
				return false;
			}
			// 「回合内外每轮各限一次」：取本轮当前状态；本轮未刷新则视为两套均未用
			const st = player.storage.threed_mingye;
			const inTurn = _status.currentPhase === player;
			if (!st || st.round !== game.roundNumber) {
				return true;
			}
			return inTurn ? !st.inTurn : !st.outTurn;
		},
		forced: true,
		onremove(player) {
			delete player.storage.threed_mingye;
		},
		async content(event, trigger, player) {
			// 计入本轮计数：回合内 / 回合外 两套各记一次
			const inTurn = _status.currentPhase === player;
			const st = player.storage.threed_mingye;
			if (!st || st.round !== game.roundNumber) {
				player.storage.threed_mingye = { round: game.roundNumber, inTurn: false, outTurn: false };
			}
			if (inTurn) {
				player.storage.threed_mingye.inTurn = true;
			} else {
				player.storage.threed_mingye.outTurn = true;
			}
			player.logSkill("threed_mingye");
			// ① 取消此牌：清空目标、标记全部排除（此牌不再结算）
			trigger.targets.length = 0;
			trigger.all_excluded = true;
			game.log(trigger.card, "被取消了");
			// ② 令之不计限制次数：addCount=false + 把已 +1 的 stat 计数抹平
			if (trigger.addCount !== false) {
				trigger.addCount = false;
				const stat = player.getStat().card;
				const name = trigger.card.name;
				if (typeof stat[name] === "number") {
					stat[name]--;
				}
			}
			// 记下被取消的实体牌（此刻仍在处理区，filterInD 可取）
			const cards = trigger.cards?.filterInD?.() ?? [];
			// ③ 摸两张牌
			await player.draw(2);
			await game.delayx();
			// ④ 分支：你为孙和 → 可弃红桃回血；否则 → 可令孙和获得被取消的牌
			if (player.name === "threed_sunhe") {
				// 「若你为孙和：你可弃置一张红桃牌，回复1点体力」——"可" ⇒ 未受伤/无红桃则不询问/可取消
				if (player.isDamaged() && player.countCards("he", { suit: "heart" }) > 0) {
					const result = await player
						.chooseToDiscard({
							position: "he",
							selectCard: 1,
							prompt: "命也：弃置一张红桃牌，回复1点体力？",
							filterCard: (card) => get.suit(card) == "heart",
						})
						.set("ai", (card) => {
							const player2 = get.player();
							return player2.isDamaged() ? 8 - get.value(card) : -1;
						})
						.forResult();
					if (result?.bool) {
						await player.recover(1);
					}
				}
			} else {
				// 「否则：你可令孙和获得被取消的牌」——"你"是此牌使用者（命也持有者），由他决定；
				// 孙和（场上 threed_sunhe）获得被取消的牌。
				const sunhe = game.findPlayer((current) => current.isIn() && current.name === "threed_sunhe");
				if (sunhe && sunhe !== player && cards.length) {
					const result = await player
						.chooseBool("命也：是否令孙和获得被取消的牌？")
						.set("ai", () => {
							const player2 = get.player();
							const target = get.event().mingyeSunhe;
							return target && get.attitude(player2, target) > 0 ? 1 : 0;
						})
						.set("mingyeSunhe", sunhe)
						.forResult();
					if (result?.bool) {
						await sunhe.gain(cards, "gain2");
					}
				}
			}
		},
	},

	// === 党乎（3D12J005 孙和）===
	// 描述（原文）：每轮限一次，你的体力值改变后，你可令一名其他角色于本轮中拥有“命也”。
	//
	// ---- 七问 ----
	//   谁   = 孙和（player）：你选一名其他角色；被选角色本轮中拥有命也。
	//   何时 = 「你的体力值改变后」→ player:"changeHpAfter"（原生同款：clan qingjue clan.js:1170、
	//          sp.js:37098 等都以 `changeHpAfter` + `event.changedHp` 判体力变化）。
	//   条件 = 「每轮限一次」→ storage 记 round 号（game.roundNumber）；「体力值改变后」→
	//          filter `event.changedHp != 0`；须有其他存活角色可授予。
	//   代价 = 无。
	//   效果 = 令一名其他角色于本轮中拥有「命也」= `target.addTempSkill("threed_mingye", "roundStart")`
	//          （本轮结束〔roundStart〕自动卸下；原生同款「本轮拥有」语法：tw.js:4290 addTempSkill(skill,"roundStart")、
	//          sp.js:21806、bingshi.js:434 等）。授给别人的技能自己用 addTempSkill，不走 group（R3）。
	//   持续 = 本轮（直到 roundStart）。
	//   边界 = 目标须为其他角色且存活；本轮内已发动过则不再询问；
	//          被授予者已有命也（如就是孙和本人不可能，但是重复授予同人）→ addTempSkill 幂等，仍记数。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「体力值改变后」：clanqingjue character/clan.js:1170、sp.js:37098、tw.js:1581
	//     （trigger player:"changeHpAfter" + filter event.changedHp）。
	//   · 「本轮中拥有技能」= addTempSkill(skill,"roundStart")：tw.js:15391 twxiongzheng、sp.js:21806
	//     olhongji、onlyOL.js:8560、xianding.js:21033 等大量同款。
	//   · 「每轮限一次」：storage 记 round 号比对 game.roundNumber（clan.js:6745 同款）。
	//   · 「令一名其他角色」：chooseTarget(lib.filter.notMe)。
	//
	// ---- 呈现 ----
	//   · 无 mark（一次性授技，无常驻可视状态；被授予者的命也会自己出现在其技能栏）。
	//   · 描述用 translate/threed.js 的 `threed_danghu_info`，不随状态变。
	//
	// ---- AI ----
	//   是否发动：优先给友方（get.attitude > 0）里体力高、能从中获益的角色（命也收益偏防守/补牌）。
	//   代价为零，友方存在时倾向发动。
	threed_danghu: {
		audio: 2,
		trigger: { player: "changeHpAfter" },
		filter(event, player) {
			if (event.changedHp == 0) {
				return false;
			}
			// 「每轮限一次」：本轮是否已发动
			if (player.storage.threed_danghu === game.roundNumber) {
				return false;
			}
			// 须有其他存活角色可授予
			return game.hasPlayer((current) => current !== player && current.isIn());
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseTarget(get.prompt2("threed_danghu"), (card, player2, target) => {
					return target !== player2 && target.isIn();
				})
				.set("ai", (target) => {
					const player2 = get.player();
					if (target.hasSkill("threed_mingye")) return 0;
					return get.attitude(player2, target) * (1 + target.getHp() + Math.min(4, target.countCards("h")) * 0.5);
				})
				.forResult();
			event.result = result;
		},
		async content(event, trigger, player) {
			player.storage.threed_danghu = game.roundNumber;
			const target = event.targets[0];
			if (!target?.isIn()) return;
			player.logSkill("threed_danghu", target);
			target.addTempSkill("threed_mingye", "roundStart");
			game.log(target, "于本轮中拥有了", "#g【命也】");
			await game.delayx();
		},
	},
	// === 劫行（3D12J008 张闿）===
	// 描述（原文）：“限定技，其他角色回复体力时，你可改为你回复等量体力；一张装备牌因使用而
	//   置入其他角色的装备区时，你可改为置入你的装备区。你不以此法回复体力后，或装备牌不以此法
	//   置入你的装备区后，重置技能次数。”
	//
	// ---- 七问 ----
	//   谁   = 张闿（player）做选择、是受益人：其他角色回复体力 → 改为张闿回复；其他角色用装备 →
	//          改为置入张闿装备区。触发方只是事件当事人（在场上）。
	//   何时 = ①「其他角色回复体力时」= global:"recoverBefore"（回复结算前，可取消；原生 rejiuyuan
	//          refresh.js:14832 同款入口）；②「一张装备牌因使用而置入其他角色的装备区时」=
	//          global:"equipBefore"（装备结算前可取消；原生 tenggu_noequip newjiang.js:1425 用 equipBefore+cancel）。
	//   条件 = ① 回复者是其他角色、且本次回复量>0；② 装备事件由“使用”产生（event.getParent("useCard")）、
	//          装备者是其他角色、且张闿能装备此牌（canEquip）。两处都要排除“张闿自己以劫行改出的装备/回复”。
	//   代价 = 无牌面代价；为“可以”，可取消。
	//   效果 = ① 取消原回复，改为张闿回复等量体力（player.recover(回复者, trigger.num)）；
	//          ② 取消原装备结算，改为把该装备牌置入张闿的装备区（player.equip(trigger.card)）。
	//   持续 = 立即。
	//   边界 = 张闿满血时仍可发动（回复会被引擎截断为 0）；装备牌须张闿能装备（canEquip）；
	//          原装备者/回复者可以是任何人（含张闿的队友，是否值得由使用者/AI 判断）。
	//
	// ---- 限定技的“次数”与重置（核心）----
	//   本技能 `limited:true`：一旦“以此法”生效（真正改写了回复/装备），调用 player.awakenSkill 把
	//   限定技置为已发动（player.js:11195：storage[skill]=true + awakenedSkills.add +
	//   disableSkill(skill+"_awake", skill)，此后该技能不再触发）。这就是“限定”。
	//   “重置技能次数” = player.restoreSkill（player.js:11218：storage[skill]=false +
	//   awakenedSkills.remove + enableSkill(skill+"_awake")，限定技重新可用）。原生范式：
	//   refresh.js:1485 rexingshuai、clan.js:2303 clanxumin（从 storage 布尔重置限定技）。
	//   重置时机：“你不以此法回复体力后，或装备牌不以此法置入你的装备区后” —— 即一次
	//   recover/equip 事件**没有被劫行改写**时，重置。为此用一个常驻旁挂技能
	//   `threed_jiexing_restore`（在 init 里 addSkill，脱离限定技 group，避免被 awakenSkill 级联禁用；
	//   R4），监听 recoverAfter/equipAfter，若该事件不是“被劫行改写”的（标记位
	//   `event.threed_jiexing_converted`），就 restoreSkill。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「改为令其回复体力」取消式：rejiuyuan refresh.js:14829（global:"recoverBefore" +
	//     trigger.cancel() + player.recover(...)）；pxzhuti sp.js:49630 同类语义。
	//   · 「equipBefore + cancel」：tenggu_noequip newjiang.js:1421-1449（equipBefore + trigger.cancel()）。
	//   · 「置入装备区」：threed_zhiyong qunsai.js:1073-1076（lose + to.equip(card)）、
	//     hefeixianjian mobile.js:6297-6298（target.equip(card2)）。
	//   · 限定技 + awakenSkill：olsbluanchao onlyOL.js:9950（limited + awakenSkill(event.name)）。
	//   · restoreSkill 重置限定技：rexingshuai refresh.js:1485、clanxumin clan.js:2303。
	//   · init 里 addSkill 常驻旁挂：jsrgzhubei jsrg.js:2890。
	threed_jiexing: {
		audio: 2,
		limited: true,
		skillAnimation: true,
		animationColor: "gray",
		trigger: { global: ["recoverBefore", "equipBefore"] },
		filter(event, player) {
			// 排除“由劫行自己改出来的”新回复/新装备事件（避免自触发/自重置）
			if (event.threed_jiexing_converted) return false;
			if (event.player == player) return false;
			if (event.name == "recover") {
				// 其他角色回复体力时（回复量>0 才有意义）
				return (event.num || 0) > 0;
			}
			if (event.name == "equip") {
				// 一张装备牌因使用而置入其他角色的装备区
				if (!event.card || get.type(event.card) != "equip") return false;
				const useCard = event.getParent("useCard");
				if (useCard?.name != "useCard") return false;
				return player.canEquip(event.card);
			}
			return false;
		},
		init(player) {
			// 常驻重置旁挂，脱离限定技 group，awakenSkill 不会级联禁用它（R4）
			player.addSkill("threed_jiexing_restore");
		},
		onremove(player) {
			player.removeSkill("threed_jiexing_restore");
		},
		async cost(event, trigger, player) {
			let prompt, ai;
			if (trigger.name == "recover") {
				prompt = `劫行：改为你回复${trigger.num}点体力（原为${get.translation(trigger.player)}回复）？`;
				ai = () => {
					const pe = get.player();
					const tr = get.event().getTrigger();
					if (pe.isHealthy()) return false;
					const att = get.attitude(pe, tr.player);
					if (att < 0) return true;
					if (tr.player.isDying() || tr.player.hp <= 1) return false;
					return pe.hp <= 0 || (pe.hp === 1 && tr.player.hp >= 3);
				};
			} else {
				prompt = `劫行：改为将${get.translation(trigger.card)}置入你的装备区（原为${get.translation(trigger.player)}置入）？`;
				ai = () => {
					const pe = get.player();
					const tr = get.event().getTrigger();
					if (get.attitude(pe, tr.player) >= 0) return false;
					const val = get.equipValue(tr.card, pe);
					const cur = pe.getEquip(get.subtype(tr.card));
					const curVal = cur ? get.equipValue(cur, pe) : 0;
					return val > curVal;
				};
			}
			const result = await player.chooseBool(prompt).set("ai", ai).forResult();
			event.result = { bool: !!result?.bool };
		},
		async content(event, trigger, player) {
			// ⚠️ 不要在这里再 player.logSkill("threed_jiexing")：触发技流程在 content 之前已由引擎自动
			//    logSkill（content.js:3732-3735，info.popup != false && !info.direct 时），它会播放限定技动画
			//    （skillAnimation）。再手动 logSkill 会播第二遍 ⇒ 用户看到的「两次限定技动画」。
			//    这里只做限定技置位 + 效果，不再 log（引擎已记录「发动了【劫行】」，无需再补文字日志）。
			player.awakenSkill("threed_jiexing");
			if (trigger.name == "recover") {
				const num = trigger.num || 1;
				const from = trigger.player;
				trigger.cancel();
				const evt = player.recover(from, num);
				evt.threed_jiexing_converted = true;
				await evt;
			} else {
				const card = trigger.card;
				trigger.cancel();
				// 改为置入张闿的装备区：取消原装备结算，直接让张闿装备此牌
				// （equip 内容自身会处理实体牌从原持有者移出，threed_zhiyong/hefeixianjian 同款 to.equip(card)）
				const evt = player.equip(card);
				evt.threed_jiexing_converted = true;
				await evt;
			}
		},
	},

	// 劫行·重置旁挂：常驻监听，凡一次 recover/equip 事件**未被劫行改写**即重置限定技。
	threed_jiexing_restore: {
		charlotte: true,
		popup: false,
		forced: true,
		trigger: { player: ["recoverAfter", "equipAfter"] },
		filter(event, player) {
			if (event.threed_jiexing_converted) return false;
			if (!player.hasSkill("threed_jiexing", null, null, false)) return false;
			return true;
		},
		async content(event, trigger, player) {
			if (player.awakenedSkills?.includes("threed_jiexing")) {
				player.restoreSkill("threed_jiexing");
				game.log(player, "重置了", "#g【劫行】");
			}
		},
	},

	// === 拜泪（3D12J008 张闿）===
	// 描述（原文）：“轮次开始时，你可杀死体力值唯一为1的角色，或对体力唯一最多的角色造成2点伤害。”
	//
	// ---- 七问 ----
	//   谁   = 张闿（player）选择并实施；被杀者 / 被伤害者是符合条件的唯一角色。
	//   何时 = 「轮次开始时」= global:"roundStart"（原生 olqieting onlyOL.js:9953、mbdingzhen mobile.js:4712 同款）。
	//   条件 = 二选一：①场上有“体力值唯一为1的角色”（恰好一名角色体力为 1）；②场上有“体力唯一最多的
	//          角色”（isMaxHp(true) 的唯一最大者）。至少满足其一才可发动。
	//   代价 = 无；为“可以”，可取消。
	//   效果 = ① 杀死体力值唯一为1的角色（target.die({source: player})，来源为张闿）；
	//          ② 对体力唯一最多的角色造成 2 点伤害（target.damage(player, 2)）。
	//   持续 = 立即。
	//   边界 = 两种目标都按“唯一”严格判定；若唯一 1 血者就是张闿自己亦计入（描述未排除自身）；
	//          若两个条件同时满足，由张闿任选其一（只执行一项）。
	//
	// ---- “杀死”的规范写法 ----
	//   引擎无 game.kill；“杀死某角色（来源为张闿）” = target.die({ source: player })
	//   （player.js:9089 die 仅接 reason.source；原生 sxrmhanguo sxrm.js:1951 trigger.player.die({ source: player })）。
	//
	// ---- “体力唯一为1 / 唯一最多”的严格判定 ----
	//   · 唯一为1：game.countPlayer(c => c.isIn() && c.getHp() == 1) === 1，取其一人。
	//   · 唯一最多：player.isMaxHp(true)（player.js:12725 only=true 即“其他人严格小于”，唯一最大）。
	//
	// ---- 呈现 ----
	//   限定/触发无 mark；描述固定不变，用 _info 即可。
	//
	// ---- 原生取证（同模式 3+）----
	//   · roundStart + 主动选择：olqieting onlyOL.js:9953、mbdingzhen mobile.js:4712（global:"roundStart"+cost）。
	//   · die({source}) 杀人：sxrmhanguo sxrm.js:1951。
	//   · isMaxHp(true) 唯一最多：diy.js:1606、bingshi.js:3903、sp2.js:14817。
	threed_bailei: {
		audio: 2,
		trigger: { global: "roundStart" },
		filter(event, player) {
			return !!lib.threed_bailei_uniqueHp1() || !!lib.threed_bailei_uniqueMaxHp();
		},
		async cost(event, trigger, player) {
			const t1 = lib.threed_bailei_uniqueHp1();
			const t2 = lib.threed_bailei_uniqueMaxHp();
			const modes = [];
			if (t1) modes.push({ key: "kill", label: `杀死体力值唯一为1的${get.translation(t1)}` });
			if (t2) modes.push({ key: "damage", label: `对体力唯一最多的${get.translation(t2)}造成2点伤害` });
			if (!modes.length) {
				event.result = { bool: false };
				return;
			}
			// AI：是否执行某个模式
			const aiPick = () => {
				const pe = get.player();
				const u1 = lib.threed_bailei_uniqueHp1();
				const u2 = lib.threed_bailei_uniqueMaxHp();
				// 优先「杀死」：敌方 1 血者几乎必杀；对队友 1 血者不杀
				if (u1 && get.attitude(pe, u1) < 0) return "kill";
				if (u2 && get.attitude(pe, u2) < 0 && get.damageEffect(u2, pe, pe) > 0) return "damage";
				return null;
			};
			let mode;
			if (modes.length === 1) {
				// 只有一个可选目标：不进入选择环节，直接询问是否对该角色执行（取消=不发动）
				const only = modes[0];
				const want = aiPick() === only.key;
				const res = await player
					.chooseBool(`拜泪：是否${only.label}？`)
					.set("ai", () => want)
					.forResult();
				if (!res?.bool) {
					event.result = { bool: false };
					return;
				}
				mode = only.key;
			} else {
				// 两个都可选：用 chooseControl，「取消」作为按钮（cancel2）而不是一个选项
				const labels = modes.map((m) => m.label);
				const want = aiPick();
				const res = await player
					.chooseControl(labels, "cancel2")
					// ⚠️ 不传 dialogcontrol：该模式把 "cancel2" 渲染成**选项文字**（content.js:7568-7587）；
					//    不传时走 ui.create.control（content.js:7614），cancel2 由引擎渲染成底部「取消」按钮。
					.set("prompt", "拜泪：请选择一项")
					.set("ai", () => (want ? labels.indexOf(modes.find((m) => m.key === want)?.label) : "cancel2"))
					.forResult();
				if (!res || res.control === "cancel2") {
					event.result = { bool: false };
					return;
				}
				const chosen = labels.includes(res.control) ? res.control : labels[res.index];
				mode = modes.find((m) => m.label === chosen)?.key;
				if (!mode) {
					event.result = { bool: false };
					return;
				}
			}
			event.result = { bool: true, cost_data: mode };
		},
		async content(event, trigger, player) {
			const mode = event.cost_data;
			if (mode == "kill") {
				const target = lib.threed_bailei_uniqueHp1();
				if (!target?.isIn()) return;
				player.logSkill("threed_bailei", target);
				player.line(target, "red");
				game.log(player, "以【拜泪】杀死了", target);
				await target.die({ source: player });
			} else {
				const target = lib.threed_bailei_uniqueMaxHp();
				if (!target?.isIn()) return;
				player.logSkill("threed_bailei", target);
				player.line(target);
				await target.damage(player, 2);
			}
		},
	},
	// === 侠横（3D12J006 周处）===
	// 描述（原文）：锁定技，出牌阶段开始时，你弃置一名角色两张牌（不足则全弃），再对一名角色造成1点伤害。
	//   【若两名角色，均不为你，你减1点体力上限；为同一名角色，你失去1点体力；】然后若以此法选择
	//   包括你在内三名不同的角色，你删除【】中的内容。
	//
	// ---- 七问 ----
	//   谁   = 周处（player）：你选两个角色、你弃牌、你造成伤害、你承受惩罚；
	//          被弃牌的角色 A 只「被弃置」（弃牌的 discarder 是你），被伤害的角色 B 只是受伤者。
	//   何时 = 「出牌阶段开始时」= player:"phaseUseBegin"（content.js 阶段循环里 phaseUse 事件派发；
	//          原生 rejiqiao character/refresh.js:1671、clanfangzhen character/clan.js:6632、
	//          gz_jiubian_shuangxiong mode/guozhan.js 同款入口）。
	//   条件 = 锁定技无「可以」，每回合出牌阶段必发动；没有额外守卫（描述没写「若有牌/若你有手牌」）。
	//   代价 = 无牌面代价；惩罚由 A/B 的关系决定（见下）。
	//   效果 = ① 弃置 A 的两张牌（A 可弃置的牌不足两张就全弃）；
	//          ② 对 B 造成 1 点伤害（普通伤害，伤害来源是你）；
	//          ③ 按 A/B 与你的关系施加惩罚；
	//          ④ 若 A、B、你 是三名互不相同的角色 → 永久删除【】内的惩罚条款。
	//   持续 = ①②③ 立即；④ 永久（player.storage.threed_xiaheng = true，onremove 清理）。
	//   边界 = A、B 可以是任何存活角色（含你自己，描述写「一名角色」）；
	//          A 没有任何可弃置的牌 → 「不足则全弃」= 弃 0 张，仍算「以此法选择了 A」；
	//          A 与 B 同一人 → 只失去体力、不减上限；A≠B 且都不是你 → 只减上限；
	//          B 在此次结算中死亡（如 A==B 时被自己耗死）→ 后续判定照常按「已选择的角色」算，
	//            减上限 / 删除描述都不依赖目标是否还在场。
	//
	// ---- 三种惩罚的判定（与描述逐 clique 对齐）----
	//   · A ≠ B 且 A ≠ you 且 B ≠ you →「若两名角色，均不为你」→ player.loseMaxHp(1)
	//     （player.js:8846 loseMaxHp 事件；content.js:11416-11436 扣 maxHp 并在 maxHp<=0 时 die）。
	//   · A == B（同一名角色，含 A==B==你）→「为同一名角色」→ player.loseHp(1)（体力流失，不是伤害）。
	//   · A ≠ B 且（A==你 或 B==你）→ 两句都不命中，不惩罚（「两名角色均不为你」不成立，
	//     「为同一名角色」也不成立——两名角色不同）。
	//   · 「选择包括你在内三名不同的角色」= A、B、你 三人互不相同（A≠B、A≠你、B≠你）——
	//     注意它与第一条惩罚的条件**完全重合**：满足删除的那一次发动，同时也满足减 1 点体力上限。
	//     这不是笔误：描述把惩罚写在【】里，删除后描述只剩「弃两张、造成1点伤害」，
	//     实现里也把「删除后不再惩罚」与「删除后不再判定」读同一个 storage（同源原则，AGENTS §6）。
	//
	// ---- 原生取证（同模式 3+）----
	//   · 「出牌阶段开始时」：character/refresh.js:1671 rejiqiao、character/clan.js:6632 clanfangzhen、
	//     character/extra.js:3478 nzry_cuike（phaseUseBegin + direct/chooseTarget + damage）。
	//   · 「弃置一名角色两张牌（不足则全弃）」：两张一起弃 → chooseToDiscard({selectCard:[1, min(2,可弃数)]})
	//     （player.js:5860；content.js:5280 该事件的强制分支在 selectCard 下限 >= 可弃数时直接全选，
	//      content.js:5318-5331，因此「不足则全弃」是引擎自带行为）。原生同款：
	//     character/standard.js:699 ganglie 的 `countDiscardableCards(source,"h") < 2 ? … : chooseToDiscard({selectCard:2})`、
	//     character/standard.js:276 shushen 的 `target.chooseToDiscard({…, position:"he"})`、
	//     character/sp.js:48496 tianming（「弃置两张牌（不足则全弃，无牌则不弃）」）。
	//     可弃置牌数用 target.countDiscardableCards(player, "he")（player.js:5357 → lib.filter.canBeDiscarded）。
	//   · 「对一名角色造成1点伤害」：target.damage(player, 1)（player.js:8620），source 显式给你。
	//   · 「减1点体力上限」：player.loseMaxHp(1)（player.js:8846）。
	//   · 「失去1点体力」：player.loseHp(1)（体力流失，不触发伤害类技能）。
	//   · 「删除描述中的内容」：storage 布尔 + `dynamicTranslate` 返回删减版描述，
	//     本扩范本 threed_xuanlun（threed_11j_xiahouxuan.js:272，storage.threed_xuanlun 为真 ⇒ 描述改为「须」）。
	//
	// ---- 呈现 ----
	//   · 规则文本随 storage 变 → `lib.dynamicTranslate.threed_xiaheng`（本文件 21024 行定义；引擎
	//     get.skillInfoTranslation 只要 player 存在就优先读 lib.dynamicTranslate[name](player,name)，
	//     get/index.js:3850-3853，无需在技能对象里再挂 dynamicTranslate 字段）。
	//     同源：该函数只读 `player.storage.threed_xiaheng`（经 lib.threed_xiahengDeleted），content 的判定也只读它（AGENTS §6）。
	//   · 不需要 mark：删掉【】后描述本身就变成「弃两张 + 造成1点伤害」，玩家看一眼技能面板就知道；
	//     加 mark 反而与「描述即状态」重复。
	//
	// ---- AI ----
	//   锁定技没有 check/order（引擎强制发动）。两处选择给 ai：
	//   · 选角色 A（弃牌）：对敌人取 get.effect(对方, 弃牌) 的负值（弃得越多越痛），队友取正值；
	//   · 选角色 B（伤害）：get.damageEffect。
	//   惩罚在 AI 侧通过「是否愿意自损」体现：只有玩家自己控的 AI 才会真的发动，故不再额外打折。
	threed_xiaheng: {
		audio: 2,
		locked: true,
		trigger: { player: "phaseUseBegin" },
		filter(event, player) {
			// 锁定技：无「可以」，只要场上还有角色就发动
			return player.isIn() && game.hasPlayer((current) => current.isIn());
		},
		forced: true,
		onremove(player, skill) {
			delete player.storage.threed_xiaheng;
		},
		async content(event, trigger, player) {
			// ① 选「弃牌目标」A：任意存活角色（含自己），锁定技故不可取消
			const discardResult = await player
				.chooseTarget("侠横：弃置一名角色两张牌", true, (card, player2, target) => {
					return target.isIn();
				})
				.set("ai", (target) => {
					const player2 = get.player();
					if (!lib.threed_xiahengDeleted(player2)) {
						if (player2.maxHp <= 1) {
							return target === player2 ? 10 : -get.effect(target, { name: "guohe" }, player2, player2);
						}
						if (player2.hp <= 1 && !player2.hasSkillTag("nodie")) {
							const enemies = game.filterPlayer((p) => p !== player2 && get.attitude(player2, p) < 0);
							if (enemies.length <= 1 && target === player2) {
								return player2.countCards("he") <= 1 ? 8 : 2;
							}
						}
					}
					// 弃敌人的牌是收益，弃队友（含自己）的牌是损失
					return -get.effect(target, { name: "guohe" }, player2, player2);
				})
				.forResult();
			const discarded = discardResult?.targets?.[0];
			if (!discarded?.isIn()) return;
			player.logSkill("threed_xiaheng", discarded);
			// 「弃置一名角色两张牌（不足则全弃）」：一次选择两张；可弃置数 < 2 时引擎强制全选
			const num = Math.min(2, discarded.countDiscardableCards(player, "he"));
			if (num > 0) {
				await player.discardPlayerCard(discarded, "he", [num, num], true);
			}
			if (!player.isIn()) return;
			// ② 选「伤害目标」B：任意存活角色（含自己），再造成 1 点伤害
			const damageResult = await player
				.chooseTarget("侠横：对一名角色造成1点伤害", true, (card, player2, target) => {
					return target.isIn();
				})
				.set("discardedTarget", discarded)
				.set("ai", (target) => {
					const player2 = get.player();
					const disc = get.event().discardedTarget;
					let eff = get.damageEffect(target, player2, player2);
					if (!lib.threed_xiahengDeleted(player2)) {
						if (target === disc) {
							eff -= player2.hp <= 1 && !player2.hasSkillTag("nodie") ? 100 : 4.5;
						} else if (target !== player2 && disc !== player2) {
							if (player2.maxHp <= 1) eff -= 100;
							else if (player2.isDamaged()) eff += 4;
							else eff += player2.maxHp >= 3 ? 2 : -2;
						}
					}
					return eff;
				})
				.forResult();
			const damaged = damageResult?.targets?.[0];
			if (!damaged?.isIn()) return;
			await damaged.damage(player, 1);
			if (!player.isIn()) return;
			// ③ 三种惩罚（删除后【】内的整体内容都不再生效）
			if (!lib.threed_xiahengDeleted(player)) {
				await lib.threedXiahengPunish(player, discarded, damaged);
			}
			// ④ 「选择包括你在内三名不同的角色」= A、B、你互不相同 ⇒ 永久删除【】内的内容
			const three = lib.threedXiahengThree(player, discarded, damaged);
			if (three && !lib.threed_xiahengDeleted(player)) {
				player.storage.threed_xiaheng = true;
				game.log(player, "令", "#g【侠横】", "删除了描述中被【】括起的内容");
				await game.delayx();
			}
		},
	},
	// ========================================================================
	// 妄野（转换技 + 印牌）
	// ========================================================================
	// 七问：
	//   谁   = 曹彪（发动、选素材、印牌）/ 印出牌的效果由牌自身结算；「你失去1点体力」由曹彪承担。
	//   何时 = 「将若干张牌当…即时牌使用」→ 使用窗 enable:"chooseToUse"（出牌阶段空闲用牌、杀→闪响应、
	//          濒死求桃、②抵消所需的无懈窗）。
	//   条件 = ①本回合未发动过；②当前转换项对应关键词的牌存在且本窗口可用。
	//   代价 = 消耗若干张牌（≥1 张）作素材；可选（「可以」→ 有取消路径）。
	//   效果 = 把素材印成一张「描述/效果含当前项关键词」的即时牌使用；此牌结算后若手牌数与体力值
	//          「各为奇偶」（一奇一偶，见交付说明）则失去1点体力；发动后转换到下一项。
	//   持续 = 立即；本回合已发动标记到下次 phaseBegin；发动过的项记入 done 集供荒途觉醒。
	//   边界 = 素材0张不能发动；候选集合为空弹说明对话框（不裸 return，R23）；牌被抵消/无目标也照记已发动并转换。
	threed_wangye: {
		audio: 2,
		// 四项循环：zhuanhuanji:"number" 累加 mark，取模 4 得当前项（同原生 clanjiexuan「转换技」number 型）
		zhuanhuanji: "number",
		// 转换项数=4（get.zhuanhuanItemNum 读它；默认 2，不写会让 ☯ 只按 2 项显示）
		zhuanhuanLimit: 4,
		mark: true,
		// 用「字 + markcount」表示 4 态切换（用户定稿：不要旋转）。
		// 引擎只在 marktext === "☯" 时才做旋转（player.js:10375-10391），故换成普通字「野」即不旋转；
		// 角标 markcount 显示当前第几态（1~4），一眼看出形态。悬停 intro 再看高亮全描述。
		marktext: "野",
		// 关掉转换技的旋转动画：changeZhuanhuanji 会调 $changeZhuanhuanji，后者若技能定义了 $zhuanhuanji
		// 就调它并 return（player.js:2325-2327），跳过默认的 rotate(mark.firstChild)（player.js:2333-2334）。
		// 用户定稿：不旋转，靠角标数字（markcount）表示当前第几态。这里只刷新一下 mark（addMark 已自动刷）。
		$zhuanhuanji(skill, player) {
			player.updateMarks?.();
		},
		intro: {
			markcount(storage, player) {
				return lib.threedWangyeState(player) + 1;
			},
			content(storage, player) {
				const fn = lib.dynamicTranslate?.threed_wangye;
				return typeof fn == "function" && player ? fn(player) : lib.translate?.threed_wangye_info || "妄野";
			},
		},
		dynamicTranslate(player, skill) {
			const fn = lib.dynamicTranslate?.threed_wangye;
			return typeof fn == "function" ? fn(player, skill) : lib.translate?.threed_wangye_info || "妄野";
		},
		init(player) {
			if (typeof player.storage.threed_wangye != "number") player.storage.threed_wangye = 0;
			player.storage.threed_wangye_used = false;
			if (!player.storage.threed_wangye_done || typeof player.storage.threed_wangye_done != "object") {
				player.storage.threed_wangye_done = {};
			}
		},
		onremove(player) {
			delete player.storage.threed_wangye;
			delete player.storage.threed_wangye_used;
			delete player.storage.threed_wangye_done;
			delete player.storage.threed_wangye_deleted;
		},
		// 自己用的子技能（reset 清回合标记 / settle 结算后奇偶判定）进 group
		group: ["threed_wangye_reset", "threed_wangye_settle"],
		enable: "chooseToUse",
		// 开窗预检通行证：会印【无懈】(②抵消) / 【闪】(杀响应) / 【桃】(濒死) 等，
		// 缺 hiddenCard 会「有素材却不弹按钮」。按牌名收窄到「当前转换项 + 即时牌」。
		hiddenCard(player, name) {
			if (player.countCards("he") <= 0) return false;
			if (lib.threedWangyeUsed(player)) return false;
			return lib.threedWangyeNameMatches(name, player, lib.threedWangyeState(player));
		},
		// 候选缓存到事件（onChooseToUse 在 check 之前跑；filter 与 dialog 共用）
		onChooseToUse(event) {
			if (event.threed_wangye || !event.player) return;
			const player = event.player;
			if (lib.threedWangyeUsed(player)) return;
			if (player.countCards("he") <= 0) return;
			const op = lib.threedWangyeState(player);
			const list = lib.threedWangyeCandidates(event, player, op);
			if (list.length) event.set("threed_wangye", list);
			// 记下本次选定的转换项（供 settle / backup 打标，同源）
			event.set("threed_wangye_op", op);
		},
		filter(event, player) {
			if (event.skill == "threed_wangye" || event._skill == "threed_wangye") return true;
			if (event._skill == "threed_wangye_backup") return true;
			if (lib.threedWangyeUsed(player)) return false;
			if (player.countCards("he") <= 0) return false;
			// hasUsableCard 预检里 event 可能没走过 onChooseToUse（threed_wangye 未设），此时就地重算
			if (Array.isArray(event.threed_wangye)) return event.threed_wangye.length > 0;
			if (typeof event.filterCard != "function") return true; // 非「要牌」窗口交给后续
			return lib.threedWangyeCandidates(event, player, lib.threedWangyeState(player)).length > 0;
		},
		chooseButton: {
			dialog(event, player) {
				const list = event.threed_wangye || [];
				if (!list.length) return ui.create.dialog("妄野：当前没有可视为使用的牌");
				return ui.create.dialog("妄野", [list, "vcard"]);
			},
			filter(button, player) {
				const evt = get.event().getParent();
				return evt.filterCard(new lib.element.VCard({ name: button.link[2], nature: button.link[3], isCard: true }), player, evt);
			},
			check(button) {
				const me = get.player();
				const evt = get.event().getParent();
				const name = button.link[2];
				const nature = button.link[3];
				const vcard = new lib.element.VCard({ name, nature, isCard: true });
				const hasHe = me.getCards("he");
				if (!hasHe.length) return 0;
				const minHeVal = Math.min(...hasHe.map((c) => get.value(c, me)));
				const hCount = me.countCards("h");
				const onlyHeInHand = hasHe.every((c) => get.position(c) === "h");
				const afterH = onlyHeInHand ? hCount - 1 : hCount;
				const parityMismatch = !me.storage.threed_wangye_deleted && afterH % 2 !== me.hp % 2;
				const canFixParity = parityMismatch && hCount >= (onlyHeInHand ? 2 : 1) && me.hasCard((c) => get.value(c, me) < 5, "h");
				const parityCost = parityMismatch ? (canFixParity ? 2.5 : me.hp <= 1 ? 10 : 3.8) : 0;
				if (evt.type != "phase") {
					if (name === "tao") return 2;
					if (me.hp <= 1 && parityCost >= 10) return 0;
					return 1;
				}
				const val = me.getUseValue(vcard);
				if (val <= 0) return 0;
				return val - minHeVal * 0.65 - parityCost;
			},
			backup(links, player) {
				const op = lib.threedWangyeState(player);
				return {
					audio: "threed_wangye",
					// 有素材印牌：素材 = 若干张牌（至少1张，最多手牌+装备数）
					filterCard: () => true,
					selectCard: [1, Math.max(1, player.countCards("he"))],
					position: "he",
					// 打上技能标记：settle 用 event.card.storage.threed_wangye 认出「这张是我印的」
					viewAs: { name: links[0][2], nature: links[0][3], isCard: true, storage: { threed_wangye: op } },
					check(card) {
						const me = get.player();
						const selected = ui.selected.cards || [];
						if (selected.length === 0) return 7.5 - get.value(card, me);
						if (!me.storage.threed_wangye_deleted && selected.length === 1 && get.position(card) === "h") {
							const usedH = selected.filter((c) => get.position(c) === "h").length;
							if ((me.countCards("h") - usedH) % 2 !== me.hp % 2 && get.value(card, me) < 5) {
								return 5.5 - get.value(card, me);
							}
						}
						return -1;
					},
					async precontent(event, trigger, player) {
						const curOp = lib.threedWangyeState(player);
						player.storage.threed_wangye_used = true;
						lib.threedWangyeMarkDone(player, curOp);
						player.changeZhuanhuanji("threed_wangye");
					},
				};
			},
			prompt(links) {
				return `###妄野###<div class="text center">将若干张牌当${get.translation(links[0][3]) || ""}【${get.translation(links[0][2])}】使用</div>`;
			},
		},
		ai: {
			order(item, player) {
				const evt = _status.event;
				if (evt?.name === "chooseToRespond") return 3.5;
				if (player) {
					const op = lib.threedWangyeState(player);
					if (op === 2) return 6;
					if (op === 3 && player.isDamaged()) return 4.5;
				}
				return 2.2;
			},
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, arg) {
				if (arg === "respond") return false;
				if (lib.threedWangyeUsed(player)) return false;
				const op = lib.threedWangyeState(player);
				if (tag == "save") return lib.threedWangyeNameMatches("tao", player, op);
				if (tag == "respondShan") return lib.threedWangyeNameMatches("shan", player, op);
				if (tag == "respondSha") return lib.threedWangyeNameMatches("sha", player, op);
				return false;
			},
			result: { player: 1 },
		},
		subSkill: {
			// 回合开始清空「本回合已发动」
			reset: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { global: "phaseBegin" },
				filter(event, player) {
					return lib.threedWangyeUsed(player);
				},
				content(event, trigger, player) {
					player.storage.threed_wangye_used = false;
				},
			},
			// 此牌结算后：记账（本回合已用 + done 集）+ 转换到下一项 + 奇偶判定失体力。
			// 通过 viewAs.storage.threed_wangye 认出本次印出的牌（VCard 会复制 storage，印牌类文档 §7.0.1）。
			settle: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.card?.storage?.threed_wangye != null && event.player == player && player.isIn();
				},
				async content(event, trigger, player) {
					if (player.storage.threed_wangye_deleted) return;
					// 奇偶：手牌数与体力值各为奇偶（一奇一偶）→ 失去1点体力
					const hand = player.countCards("h");
					const hp = player.hp;
					if ((hand % 2) !== (hp % 2)) {
						game.log(player, "因「妄野」手牌数与体力值奇偶不同，失去1点体力");
						await player.loseHp();
					}
				},
			},
		},
	},

	// ========================================================================
	// 荒途（觉醒技）
	// ========================================================================
	// 七问：
	//   谁   = 曹彪本人；觉醒后「进入濒死即死亡」由曹彪自身承担。
	//   何时 = 准备阶段（player:"phaseZhunbeiBegin"，同原生魂姿）。
	//   条件 = 已发动过「妄野」全部四个转换项（threed_wangye_done 含 0..3）；未觉醒过。
	//   代价 = 无（觉醒技惯例锁定/forced）。
	//   效果 = ①觉醒；②把「妄野」转换到任意一项（四选一，可含当前项）；③删去（）中内容
	//          （threed_wangye_deleted=true，dynamicTranslate 随之隐藏后半段）；④此后进入濒死状态时死亡（group 挂 dying→die）。
	//   持续 = 永久。
	//   边界 = 只觉醒一次（storage 防重）；「任意状态」允许选当前同一项（steps=0 不转）。
	threed_huangtu: {
		audio: 2,
		juexingji: true,
		skillAnimation: true,
		animationColor: "gray",
		trigger: { player: "phaseZhunbeiBegin" },
		forced: true,
		// 觉醒后濒死即死：自己在 group 里挂，正常随本体挂载（R3：自己用的进 group）
		group: ["threed_huangtu_die"],
		filter(event, player) {
			if (player.storage.threed_huangtu) return false;
			return lib.threedWangyeAllDone(player);
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name); // storage.threed_huangtu = true，防重复
			const cur = lib.threedWangyeState(player);
			const names = ["①造成伤害", "②弃或抵消", "③摸或获得", "④回复体力"];
			// ② 转换「妄野」至任意状态（四选一，可含当前项）
			//    ⚠️ textbutton 子项格式是 [link, str]（link 在前、显示文字在后，dialog.js:3363-3364
			//    textbuttons：str=item[1]、link=item[0]）。写成 [文字, 索引] 会让 str=数字 → index.js:3369
			//    str.startsWith 崩。故用 [i, 文字]。
			const result = await player
				.chooseButton([`荒途：将「妄野」转换至任意一项`, [names.map((t, i) => [i, t]), "textbutton"]], true)
				.set("ai", (button) => {
					const v = button.link;
					const me = get.player();
					if (me.isDamaged() && me.hp <= 2 && v == 3) return 4;
					return v == 2 ? 3 : v == 0 ? 2 : 1;
				})
				.forResult();
			let target = cur;
			if (result?.bool && result?.links?.length) target = Number(result.links[0]);
			let steps = ((target - cur) % 4 + 4) % 4;
			for (let i = 0; i < steps; i++) player.changeZhuanhuanji("threed_wangye");
			game.log(player, "将", "#y妄野", "转换至", names[target] || names[cur]);
			// ③ 删去（）中内容
			player.storage.threed_wangye_deleted = true;
			game.log(player, "删去了「妄野」（）中的内容");
			// 刷新妄野的技能栏描述（同源：dynamicTranslate 读 deleted）
			player.updateMarks?.();
			// ④ 「此后进入濒死即死亡」由 group 的 threed_huangtu_die 常驻承接
		},
		derivation: ["threed_wangye"],
		subSkill: {
			// 觉醒后：进入濒死状态即死亡（dying 时直接 die）。
			// 因 group 挂载，未觉醒时也注册，靠 filter 挡（storage.threed_huangtu）。
			die: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "dying" },
				filter(event, player) {
					return !!player.storage.threed_huangtu && player.isIn();
				},
				async content(event, trigger, player) {
					await player.die({ reason: "荒途" });
				},
			},
		},
	},
	// ==========================================================================
	// 丰政（3D13J005 刘巴）
	// 描述：每名角色的出牌阶段限一次，其可以将点数之和为K的若干张手牌当【无中生有】使用；
	//       轮次结束时，你可以将本轮以此法转化而进入弃牌堆的任意张牌交给等量名角色，
	//       若多于一张，你失去"丰政"。
	// --------------------------------------------------------------------------
	// 七问：
	//   ① 谁：前半段「每名角色」= 全场任意角色在各自出牌阶段（其）发动；后半段「你」= 刘巴（技能拥有者）。
	//   ② 何时：前半段 = 出牌阶段的主动用牌（enable:"phaseUse"）；后半段 = 轮次结束（roundEnd）。
	//   ③ 条件：前半段 = 手牌里有若干张点数之和恰为 K 的牌（K = 固定 13 点，用户确认）。
	//      后半段 = 本轮有以此法转化而进弃牌堆的牌（非空才可发动）。
	//   ④ 代价：前半段 = 「可以」，交出那些手牌当【无中生有】；后半段 = 「可以」，给出牌；多于一张则永久失去"丰政"。
	//   ⑤ 效果：前半段 = 视为使用【无中生有】（印牌，静态牌面）；后半段 = 将牌分给等量名角色。
	//   ⑥ 持续：前半段即时；后半段即时但「失去丰政」永久。
	//   ⑦ 边界：K 固定为 13 点；点数之和须「恰为」13（不是≥）；空弃牌堆/无登记则不发动；
	//      交出目标须为存活角色且数量等于给出牌数；少于等于一张不会失去技能。
	//
	// 原生取证（同模式 3+）：
	//   · 「每名角色的出牌阶段限一次 → 视为使用某牌」：potshanxi character/bingshi.js:447-508
	//     （enable:"phaseUse" + viewAs + filterCard + used 机制）；dragshiyao character/offline.js:12539-12608
	//     （global 子技 + enable:"phaseUse" + usable:1）；hm_xiongshi character/offline.js:14344-14425
	//     （global:"xxx_global" + subSkill.global enable:"phaseUse"）。本技能用「global 子技 + phaseUse + usable:1」。
	//   · 「点数之和恰为某值当某牌使用」：pslongyin character/offline.js:34065-34166
	//     （selectCard:[1,Inf] + filterCard 逐步限和 + filterOk 判和==13 + backup.viewAs）；
	//     stdzhitu character/sixiang.js:2536-2610（同 pattern）。
	//   · 「轮次结束清算本轮标记牌」：threed_moyan（本扩 threed.js:627+，roundEnd 清算）；threed_zhuanshe
	//     （本扩 qunsai.js:8962，storage 记本轮 record + 清理）。
	//
	// 呈现：前半段是给全场角色的 global 子技（技能栏无常驻 mark）；后半段规则文本不随状态变，不需 dynamicTranslate。
	// AI：前半段 ai.order + filterOk/check 让 AI 在能凑齐 K 且【无中生有】有价值时发动；后半段 ai 在 cost 的 chooseTarget。
	threed_fengzheng: {
		audio: 2,
		// 给全场角色挂一个出牌阶段可用的 global 子技
		global: "threed_fengzheng_global",
		// 刘巴本人：轮次结束时清算
		trigger: { global: "roundEnd" },
		filter(event, player) {
			// 本轮有以此法转化而进弃牌堆的牌才可发动
			return lib.threedFengzhengCollect().length > 0;
		},
		async cost(event, trigger, player) {
			const pool = lib.threedFengzhengCollect();
			if (!pool.length) {
				event.result = { bool: false };
				return;
			}
			const maxPick = Math.min(pool.length, game.countPlayer());
			if (maxPick <= 0) {
				event.result = { bool: false };
				return;
			}
			// 「任意张牌」：从弃牌堆中本轮以此法转化过的牌里选（上限不超过存活角色数）
			const result = await player
				.chooseButton(["丰政：选择本轮以此法转化而进入弃牌堆的任意张牌，交给等量名角色", pool], [1, maxPick])
				.set("complexSelect", true)
				.set("ai", (button) => {
					const me = get.player();
					const allies = game.countPlayer((p) => get.attitude(me, p) > 0);
					if (allies <= 0) return 0;
					const picked = ui.selected.buttons || [];
					const val = get.value(button.link, me);
					if (picked.length === 0) return val + 2;
					if (picked.length >= allies) return 0;
					const curSum = picked.reduce((s, b) => s + get.value(b.link, me), 0);
					// 交出多于一张会失去「丰政」，仅当总收益较高时才多拿给其他友方
					return curSum + val >= 12 && val >= 5 ? val : 0;
				})
				.forResult();
			const cards = (result?.links || []).filter((card) => card && get.position(card) == "d");
			if (!cards.length) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cost_data: { cards } };
		},
		async content(event, trigger, player) {
			const cards = (event.cost_data?.cards || []).filter((card) => card && get.position(card) == "d");
			if (!cards.length) return;
			// 选「等量名角色」：数量必须等于交出牌数
			const result = await player
				.chooseTarget(
					`丰政：将${get.cnNumber(cards.length)}张牌交给等量的角色`,
					cards.length,
					(card, player2, target) => target.isIn(),
				)
				.set("ai", (target) => get.attitude(get.player(), target))
				.forResult();
			const targets = (result?.targets || []).filter((t) => t?.isIn());
			if (!targets.length) return;
			player.logSkill("threed_fengzheng", targets);
			// 逐张对应交给每个目标
			for (let i = 0; i < cards.length; i++) {
				const target = targets[i];
				const card = cards[i];
				if (!target?.isIn() || !card) continue;
				await player.give([card], target, true);
			}
			// 清算完毕，清空登记簿（这些牌已离开弃牌堆）
			lib.threedFengzhengReset();
			// 「若多于一张，你失去丰政」
			if (cards.length > 1 && player.hasSkill("threed_fengzheng")) {
				await player.removeSkill("threed_fengzheng");
				game.log(player, "失去了技能", "#g【丰政】");
			}
		},
		subSkill: {
			// 全场角色的出牌阶段：将点数之和恰为 K 的若干张手牌当【无中生有】使用（每名角色限一次）
			global: {
				audio: "threed_fengzheng",
				enable: "phaseUse",
				usable: 1,
				locked: false,
				prompt() {
					const player = _status.event.player;
					const k = lib.threedFengzhengK();
					return `丰政：将点数之和为${get.cnNumber(k)}的若干张手牌当【无中生有】使用`;
				},
				viewAs: { name: "wuzhong", isCard: true },
				position: "h",
				selectCard: [1, Infinity],
				complexCard: true,
				filterCard(card, player) {
					if (get.position(card) != "h") return false;
					// 逐步限和：已选之和 + 本张 <= K
					const k = lib.threedFengzhengK();
					if (k <= 0) return false;
					let num = 0;
					for (const c of ui.selected.cards) num += get.number(c);
					return num + get.number(card) <= k;
				},
				filterOk() {
					const player = _status.event.player;
					const k = lib.threedFengzhengK();
					let num = 0;
					for (const c of ui.selected.cards) num += get.number(c);
					return num === k && ui.selected.cards.length > 0;
				},
				check(card) {
					const player = _status.event.player;
					const k = lib.threedFengzhengK();
					if (k <= 0) return -1;
					let num = 0;
					for (const c of ui.selected.cards) num += get.number(c, player);
					const cardNum = get.number(card, player);
					const val = get.value(card, player);
					if (num + cardNum === k) return 8 - val;
					const need = k - num - cardNum;
					if (need <= 0) return -1;
					const rest = player
						.getCards("h")
						.filter((c) => c !== card && !ui.selected.cards.includes(c));
					const dp = new Array(need + 1).fill(Infinity);
					dp[0] = 0;
					for (const c of rest) {
						const cn = get.number(c, player);
						if (cn <= 0 || cn > need) continue;
						const cv = get.value(c, player);
						for (let s = need; s >= cn; s--) {
							if (dp[s - cn] + cv < dp[s]) dp[s] = dp[s - cn] + cv;
						}
					}
					const pickedVal = ui.selected.cards.reduce((s, c) => s + get.value(c, player), 0);
					const maxTotalVal = player.needsToDiscard() > 0 ? 13 : 9.5;
					if (pickedVal + val + dp[need] <= maxTotalVal) return 8 - val;
					return -1;
				},
		async precontent(event, trigger, player) {
					// 仅当本次转化使用的牌实际进入弃牌堆时才登记标记，避免被他人半路截获后误入池
					const cards = (event.result?.cards || []).slice();
					if (cards.length) {
						const round = typeof game.roundNumber == "number" ? game.roundNumber : 0;
						player
							.when({ global: "cardsDiscardAfter" })
							.filter((evt2) => {
								const useEvt = evt2.getParent("useCard");
								return useEvt?.skill === "threed_fengzheng_global" && (evt2.cards || []).some((c) => cards.includes(c));
							})
							.step(async (evt2, trig2) => {
								const hit = (trig2.cards || []).filter((c) => cards.includes(c) && get.position(c) == "d");
								if (hit.length) {
									player.addGaintag(hit, lib.threedFengzhengTag);
									for (const c of hit) {
										if (c?.storage) {
											c.storage.threed_fengzheng_view = true;
											c.storage.threed_fengzheng_round = round;
										}
									}
								}
							});
					}
				},
				ai: {
					order: 8,
					result: { player: 1 },
				},
			},
		},
	},

	// ==========================================================================
	// 玉律（3D13J005 刘巴）
	// 描述：锁定技，游戏开始时，你声明一个点数，当一张该点数的牌进入弃牌堆后，
	//       你令当前回合角色摸或弃置一张牌；一名角色连续以此法摸牌或弃牌后，
	//       你为"玉律"重新声明一个点数，然后于结算后结束当前回合。
	// --------------------------------------------------------------------------
	// 七问：
	//   ① 谁：你（刘巴）声明点数 / 令当前回合角色摸或弃牌；受影响 = 当前回合角色。
	//   ② 何时：①游戏开始时（gameStart）声明点数；②一张该点数的牌进弃牌堆后（cardsDiscardAfter）。
	//   ③ 条件：锁定技（强制）；触发 = 进弃牌堆的牌里有点数 == 声明点数的牌。
	//   ④ 代价：无（锁定，强制）。
	//   ⑤ 效果：令当前回合角色「摸一张」或「弃置一张」；随后若「一名角色连续以此法摸/弃」→ 重新声明点数 + 于结算后结束当前回合。
	//   ⑥ 持续：点数声明常驻（storage.threed_yulv，可被重新声明覆盖）；结束回合是立即。
	//   ⑦ 边界：声明点数 1..13；弃牌堆可能为空；当前回合角色可能不存在（回合外触发）→ 不结算；
	//      「连续」= 同一名角色连续两次及以上以此法摸/弃（本实现），触发后重新声明并结束当前回合。
	//
	// 原生取证（同模式 3+）：
	//   · 「游戏开始时声明点数」：ns_xiandao character/diy.js:5487-5506（trigger:{global:"gameStart"}）；
	//     声明数值用 chooseNumbers（sxrm character/sxrm.js:1409 / xianding:14982）。
	//   · 「牌进入弃牌堆后」：olsbxinchuan character/onlyOL.js:4757-4760（trigger:{global:"cardsDiscardAfter"}）；
	//     xinfu_yanyu character/offline.js:42305（同族）。event.cards 为进弃牌堆的牌。
	//   · 「结束当前回合」：nsyunxing character/diy.js:7585-7593（phaseUse.skipped=true + phase.finish()，
	//     即结束整个回合）；R27 明确对 getParent("phase") finish() 会吞掉后续阶段 = 结束回合。
	//   · 「令其摸或弃置一张」：chooseControl + draw/chooseToDiscard（摸牌弃牌与给牌类技能写法.md §0.3）。
	//
	// 呈现：mark 显示当前声明点数（数字角标）；规则文本随点数变 → intro.content 读同一 storage（同源原则）。
	// AI：锁定技，触发即发动；选摸/弃由 processAI 判断（当前回合角色是队友优先摸，敌人优先弃）。
	threed_yulv: {
		audio: 2,
		locked: true,
		mark: true,
		marktext: "律",
		intro: {
			name: "玉律",
			markcount(storage) {
				return typeof storage == "number" ? storage : 0;
			},
			content(storage) {
				const n = typeof storage == "number" && storage >= 1 && storage <= 13 ? storage : 0;
				return `<li>当前声明点数：${n ? get.strNumber(n) : "未声明"}<li>当一张该点数的牌进入弃牌堆后，你令当前回合角色摸或弃置一张牌；一名角色连续以此法摸牌或弃牌后，你为"玉律"重新声明一个点数，然后于结算后结束当前回合。`;
			},
		},
		// 两个分支都拆进 subSkill：①游戏开始声明点数 ②弃牌堆触发。主技能对象本身只做挂载 + mark。
		group: ["threed_yulv_declare", "threed_yulv_watch"],
		subSkill: {
			// 游戏开始：声明一个点数
			declare: {
				audio: "threed_yulv",
				trigger: { global: "gameStart" },
				forced: true,
				popup: false,
				async content(event, trigger, player) {
					await player.chooseNumbers("玉律：请声明一个点数", [{ prompt: "声明点数（1~13）", min: 1, max: 13 }], true)
						.set("processAI", () => [7])
						.forResult()
						.then((result) => {
							const n = result?.numbers?.[0];
							player.storage.threed_yulv = typeof n == "number" && n >= 1 && n <= 13 ? n : 1;
							player.markSkill("threed_yulv");
							game.log(player, "发动【玉律】声明点数为", "#y" + get.strNumber(player.storage.threed_yulv));
						});
				},
			},
			// 一张该点数的牌进入弃牌堆后
			// ⚠️ 「进入弃牌堆」在引擎里是两条**互斥**路径，必须都监听（原来只写 cardsDiscardAfter，漏了 lose 那条）：
			//   ① cardsDiscardAfter：直接把牌推进弃牌堆（card.discard()），弃置手牌/牌堆顶进弃牌堆等走这条；
			//   ② loseAfter：从手牌/装备/判定区**失去并移入弃牌堆**（弃置、被弃置、拼点牌、技能直弃等），
			//      这条**不产生 cardsDiscard**。
			// 入口思路照本扩「沦佚」clanlunyi（src/skill/clan.js:296-300）；取牌统一走 lib.threedYulvDiscarded。
			watch: {
				audio: "threed_yulv",
				forced: true,
				popup: false,
				silent: true,
				trigger: {
					global: ["loseAfter", "cardsDiscardAfter"],
				},
				filter(event, player) {
					const point = lib.threedYulvPoint(player);
					if (!point) return false;
					return lib.threedYulvDiscarded(event, point).length > 0;
				},
				getIndex(event, player) {
					const point = lib.threedYulvPoint(player);
					if (!point) return 0;
					return lib.threedYulvDiscarded(event, point).length;
				},
				async content(event, trigger, player) {
					const current = _status.currentPhase;
					if (!current || !current.isIn()) return;
					player.logSkill("threed_yulv", current);
					// 由刘巴决定令当前回合角色「摸一张」或「弃置一张」
					const canDiscard = current.countDiscardableCards(current, "he") > 0;
					let choice = "draw";
					if (canDiscard) {
						const result = await player
							.chooseControl("摸一张牌", "弃置一张牌")
							.set("prompt", `玉律：令${get.translation(current)}摸一张牌或弃置一张牌`)
							.set("ai", () => (get.attitude(player, current) > 0 ? "摸一张牌" : "弃置一张牌"))
							.forResult();
						choice = result?.control === "弃置一张牌" ? "discard" : "draw";
					}
					if (choice === "draw") {
						await current.draw(1);
					} else {
						await current.chooseToDiscard("弃置一张牌", 1, "he", true).forResult();
					}
					// 记录本次「以此法摸/弃」的角色，判断连续
					if (!player.storage.threed_yulv_chain) player.storage.threed_yulv_chain = { pid: null, count: 0 };
					const chain = player.storage.threed_yulv_chain;
					const pid = current.playerid;
					if (chain.pid === pid) {
						chain.count++;
					} else {
						chain.pid = pid;
						chain.count = 1;
					}
					// 「一名角色连续以此法摸牌或弃牌后」→ 连续 >= 2 次触发：重新声明 + 结束当前回合
					if (chain.count >= 2) {
						chain.pid = null;
						chain.count = 0;
						await player
							.chooseNumbers("玉律：请重新声明一个点数", [{ prompt: "声明点数（1~13）", min: 1, max: 13 }], true)
							.set("processAI", () => {
								const counts = new Array(14).fill(0);
								for (const card of ui.discardPile.childNodes) {
									const num = get.number(card, false);
									if (num >= 1 && num <= 13) counts[num]++;
								}
								const order = [7, 6, 8, 5, 9, 10, 4, 11, 3, 12, 2, 13, 1];
								let best = 7;
								let minSeen = Infinity;
								for (const n of order) {
									if (counts[n] < minSeen) {
										minSeen = counts[n];
										best = n;
									}
								}
								return [best];
							})
							.forResult()
							.then((res2) => {
								const n = res2?.numbers?.[0];
								if (typeof n == "number" && n >= 1 && n <= 13) player.storage.threed_yulv = n;
								player.markSkill("threed_yulv");
								game.log(player, "为【玉律】重新声明点数为", "#y" + get.strNumber(player.storage.threed_yulv));
							});
						// 于结算后结束当前回合：出牌阶段置 skipped，外层 phase 事件 finish（R27 / nsyunxing 同款）
						const phaseUseEvt = trigger.getParent("phaseUse");
						if (phaseUseEvt && phaseUseEvt.name == "phaseUse") phaseUseEvt.skipped = true;
						const phaseEvt = trigger.getParent("phase");
						if (phaseEvt && phaseEvt.name == "phase") phaseEvt.finish();
					}
				},
			},
		},
	},
	// ===== 酾难（3D13J003 阮籍）=====
	threed_shinan: {
		audio: 2,
		prompt: "何时使用：其他角色使用仅指定自己为目标的即时牌时，你可以翻面并成为此牌的额外目标。",
		trigger: { global: "useCard2" },
		direct: true,
		filter(event, player) {
			if (!event.card || event.player == player || !player.isIn()) return false;
			// 即时牌：基本牌 / 普通锦囊（延时 type 为 "delay"、装备为 "equip"，天然排除）
			const info = get.info(event.card, false);
			if (!info) return false;
			const type = get.type(event.card);
			if (type != "basic" && type != "trick") return false;
			// 仅指定自己为目标
			const targets = event.targets;
			if (!targets || targets.length != 1 || targets[0] != event.player) return false;
			// 阮籍须能成为此牌的合法额外目标（牌自身规则：桃满血不能吃、酒仅自己等）
			return lib.filter.targetEnabled2(event.card, event.player, player);
		},
		async content(event, trigger, player) {
			const go = await player
				.chooseBool(`酾难：是否翻面并成为${get.translation(trigger.player)}使用的【${get.translation(trigger.card)}】的额外目标？`)
				.set("ai", () => {
					const flipBias = player.isTurnedOver() ? 4 : -4;
					return get.effect(player, trigger.card, trigger.player, player) + flipBias > 0;
				})
				.forResult();
			if (!go?.bool) return;
			player.logSkill("threed_shinan", trigger.player);
			await player.turnOver();
			trigger.targets.add(player);
			// useCard2 阶段 triggeredTargets2 仍可能未惰性初始化，两处都加（坑清单 #37）
			if (!Array.isArray(trigger.triggeredTargets2)) trigger.triggeredTargets2 = [];
			trigger.triggeredTargets2.add(player);
		},
	},

	// ===== 吟翎（3D13J003 阮籍）=====
	threed_yinling: {
		audio: 2,
		prompt: "何时使用：你仅成为过一张牌的目标的回合结束时，你可以视为使用一张与该牌牌名字数和为5的即时牌。",
		trigger: { global: ["useCardToTargeted", "phaseEnd"] },
		direct: true,
		filter(event, player, name) {
			if (name == "useCardToTargeted") {
				return event.target == player && !!event.card;
			}
			return player.isIn();
		},
		async content(event, trigger, player) {
			if (event.triggername == "useCardToTargeted") {
				const useEvt = trigger.getParent("useCard");
				if (!useEvt || useEvt.name !== "useCard") return;
				if (!player.storage.threed_yinling_cards) player.storage.threed_yinling_cards = [];
				if (!player.storage.threed_yinling_cards.includes(useEvt)) {
					player.storage.threed_yinling_cards.push(useEvt);
				}
				return;
			}
			// 回合结束：清点「不同牌的张数」，恰为一张才结算（结算完即清空记录）
			const records = player.storage.threed_yinling_cards || [];
			player.storage.threed_yinling_cards = [];
			const useEvents = records.filter((evt) => evt && evt.card);
			if (useEvents.length != 1) return;
			const thatCard = useEvents[0].card;
			const len = get.translation(get.name(thatCard)).length;
			const need = 5 - len;
			if (need <= 0) return;
			// 候选：牌名字数恰好为 need 的即时牌，且当前用得出（hasUseTarget 全链）。
			// 排除【闪】【无懈】：不能主动使用。
			const list = get.inpileVCardList((info) => {
				if (info[0] != "basic" && info[0] != "trick") return false;
				const nm = info[2];
				if (nm == "shan" || nm == "wuxie") return false;
				if (get.translation(nm).length != need) return false;
				return player.hasUseTarget(get.autoViewAs({ name: nm, nature: info[3] }, []), true, true);
			});
			if (!list.length) return;
			const drunk = player.hasSkill("jiu");
			const scoreYinlingVCard = (info) => {
				const vc = { name: info[2], nature: info[3], isCard: true };
				const cardInfo = get.info(vc, false);
				if (!drunk && cardInfo?.selectTarget === -1) {
					const effs = game
						.filterPlayer((p) => player.canUse(vc, p))
						.map((p) => get.effect(p, vc, player, player));
					return effs.length ? Math.max(...effs) : 0;
				}
				return player.getUseValue(vc);
			};
			const bestScore = Math.max(...list.map(scoreYinlingVCard));
			const go = await player
				.chooseBool(`吟翎：是否视为使用一张与【${get.translation(get.name(thatCard))}】牌名字数和为5的即时牌？`)
				.set("ai", () => bestScore > 0)
				.forResult();
			if (!go?.bool) return;
			const choose = await player
				.chooseButton(["吟翎：选择视为使用的牌", [list, "vcard"]], true)
				.set("ai", (button) => scoreYinlingVCard(button.link))
				.forResult();
			if (!choose?.links?.length) return;
			const name = choose.links[0][2];
			const nature = choose.links[0][3];
			const vcard = get.autoViewAs({ name, nature }, []);
			player.logSkill("threed_yinling");
			if (!drunk) {
				// 不处于【酒】状态：以此法使用的牌仅对一个目标生效（用 useCard2 截断保留 1 个目标，兼容借刀等）
				player
					.when("useCard2")
					.filter((evt2) => evt2.card === vcard || evt2.skill === "threed_yinling")
					.step(async (evt2, trig2) => {
						if (Array.isArray(trig2.targets) && trig2.targets.length > 1) {
							trig2.targets.length = 1;
						}
					});
			}
			await player.chooseUseTarget({ card: vcard, forced: true, logSkill: "threed_yinling" });
		},
		onremove(player) {
			delete player.storage.threed_yinling_cards;
		},
	},
	// =========================================================
	// 鼓锐（3D13J002 田豫）
	// =========================================================
	// 七问：
	//   谁   = 田豫（发动者）；「其他角色使用基本牌」= 使用者为他人；受益为「该基本牌」的伤害/回复
	//   何时 = 其他角色使用基本牌时 → global useCard（引擎在 content.js:9322 触发，早于 9414 的 useCardToPlayer，
	//          此处改 trigger.targets 会真正改变结算目标）
	//   条件 = 每回合限一次（usable:1）+ 本轮未因转移目标而失效（!hasSkill(threed_gurui_ban)）
	//          + 有可「使用」或「重铸」的装备牌
	//   代价 = 「你可以」→ cost 里给取消路径；使用或重铸一张装备牌
	//   效果 = ①令该基本牌的伤害值或回复值+1（挂 buff 监听 damageBegin1/recoverBegin，同 dczhanyi sp2.js:8405）
	//          ②可以转移其目标（改写 trigger.targets，同 twhengjiang tw.js:26364）
	//   持续 = ①+1 只作用于「该基本牌」本次结算（buff 技能在 useCardAfter 摘掉）
	//          ②若转移了目标 → 令鼓锐于此轮失效（ban 技能 expire = roundStart）
	//   边界 = 基本牌可能无目标（+1 仍有效）；装备牌可能在手牌或装备区？——「使用或重铸」取自手牌
	//          （重铸只能重铸自己的牌；使用装备牌从手牌）；转移目标必须选合法目标。
	threed_gurui: {
		audio: 2,
		trigger: { global: "useCard" },
		usable: 1,
		filter(event, player) {
			// 本轮已失效则不再触发
			if (player.hasSkill(lib.threedGuruiBan)) return false;
			// 其他角色使用基本牌
			if (!event.player || event.player === player) return false;
			if (event.player.isDead()) return false;
			if (!event.card || get.type(event.card, null, false) !== "basic") return false;
			// 需要有可「使用」或可「重铸」的装备牌
			return player.countCards("h", (card) => {
				if (get.type(card, player) !== "equip") return false;
				return lib.filter.cardEnabled(card, player) || player.canRecast(card);
			}) > 0;
		},
		async cost(event, trigger, player) {
			const cards = player.getCards("h", (card) => {
				if (get.type(card, player) !== "equip") return false;
				return lib.filter.cardEnabled(card, player) || player.canRecast(card);
			});
			if (!cards.length) {
				event.result = { bool: false };
				return;
			}
			const source = trigger.player;
			const card = trigger.card;
			const curEff = (trigger.targets || []).reduce(
				(sum, t) => sum + get.effect(t, card, source, player),
				0
			);
			const canShiftGood = game.hasPlayer(
				(p) =>
					!(trigger.targets || []).includes(p) &&
					source.canUse(card, p, false) &&
					get.effect(p, card, source, player) > 0
			);
			if (curEff < 0 && !canShiftGood) {
				event.result = { bool: false };
				return;
			}
			// 先选「使用」还是「重铸」
			const buttons = [];
			if (cards.some((c) => lib.filter.cardEnabled(c, player))) buttons.push(["use", "使用一张装备牌"]);
			if (cards.some((c) => player.canRecast(c))) buttons.push(["recast", "重铸一张装备牌"]);
			let mode = "use";
			if (!buttons.length) {
				event.result = { bool: false };
				return;
			} else if (buttons.length === 1) {
				mode = buttons[0][0];
			} else {
				const ctrl = await player
					.chooseButton([get.prompt(event.skill, source), [buttons, "textbutton"]], true)
					.set("ai", (button) => (button.link[0] === "use" ? 2 : 1))
					.forResult();
				if (!ctrl?.bool || !ctrl.links?.length) {
					event.result = { bool: false };
					return;
				}
				mode = ctrl.links[0];
			}
			// 选具体的装备牌
			const filter = (c) => {
				if (get.type(c, player) !== "equip") return false;
				if (mode === "use") return lib.filter.cardEnabled(c, player);
				return player.canRecast(c);
			};
			const result = await player
				.chooseCard({
					prompt: `鼓锐：${mode === "use" ? "使用" : "重铸"}一张装备牌，令${get.translation(card)}的伤害值或回复值+1`,
					position: "h",
					filterCard: filter,
					ai(cardx) {
						return 6 - get.value(cardx, get.player());
					},
				})
				.forResult();
			if (!result?.bool || !result.cards?.length) {
				event.result = { bool: false };
				return;
			}
			event.result = {
				bool: true,
				cards: result.cards,
				cost_data: { mode, source, card },
			};
		},
		async content(event, trigger, player) {
			const { mode } = event.cost_data || {};
			const equipCard = event.cards?.[0];
			if (!equipCard) return;
			player.logSkill(event.name, trigger.player);
			// 先给「该基本牌」挂上 +1 的标记（在 useCard 阶段，早于伤害/回复结算）
			trigger.threed_gurui_buff = true;
			// 用 phaseAfter 过期：不能挂在 useCardAfter 上，否则「使用装备牌」这次嵌套的 useCardAfter
			// 会在原基本牌伤害结算前就把 buff 摘掉；标记只在本 useCard 事件上，残留到本回合结束无副作用。
			player.addTempSkill("threed_gurui_buff", { global: "phaseAfter" });
			// 使用或重铸装备牌
			if (mode === "recast") {
				await player.recast(equipCard);
			} else {
				// 「使用一张装备牌」：chooseUseTarget 走正规使用流程（装进装备区、触发使用事件）
				await player.chooseUseTarget(equipCard, true, "nothrow", "nopopup");
			}
			// 「然后你可以转移其目标并令鼓锐于此轮失效」
			await lib.threedGuruiTransfer(trigger, player);
		},
		subSkill: {
			// 「令该基本牌的伤害值或回复值+1」：全局监听伤害/回复，命中本次 useCard 的标记才 +1
			// 参照 dczhanyi（sp2.js:8405-8422）与 csyizheng2（sp2.js:11370-11395）
			buff: {
				audio: "threed_gurui",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { global: ["damageBegin1", "recoverBegin"] },
				filter(event, player) {
					// damageBegin1 与 recoverBegin 的父 useCard 若带标记则生效
					const useEvt = event.getParent("useCard", true) || event.getParent("useCard");
					if (!useEvt || !useEvt.threed_gurui_buff) return false;
					// 该牌确实来自本次使用（牌对象一致，避免误伤）
					return !event.card || event.card === useEvt.card || (event.card && useEvt.card && get.name(event.card, useEvt.player) === get.name(useEvt.card, useEvt.player));
				},
				async content(event, trigger, player) {
					trigger.num++;
					game.log(player, "令", trigger.card || "该牌", "的伤害值或回复值+1");
				},
			},
			// 「于此轮失效」的载体技能（失效 = disableSkill 让主技能描述变灰，本载体只负责到期恢复）。
			// 按《坑-技能失效与标记显示.md》写法 A+：不写 mark（失效靠主技能变灰呈现，不需要额外的失效标记）；
			// 载体经 addTempSkill(..., "roundStart") 挂载，本轮结束自动移除 → onremove 里 enableSkill 恢复主技能。
			ban: {
				audio: "threed_gurui",
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				onremove(player) {
					player.enableSkill(lib.threedGuruiBan);
				},
			},
		},
		ai: {
			order: 1,
			result: { player: 1 },
			threaten: 1.2,
		},
	},

	// =========================================================
	// 钟歇（3D13J002 田豫 · 觉醒技）
	// =========================================================
	// 七问：
	//   谁   = 田豫（觉醒者）
	//   何时 = 两个条件任一（都在 filter 里）：
	//          a) 一名角色因受到至少2点的「单次伤害」而死亡 → global dieAfter，event.reason 为致死伤害事件
	//             （death 链：damage event → dying(damage) → die(reason=damage)，content.js:11292/11407/11435）
	//          b) 回合结束时，田豫场上的牌数为唯一最大 → global phaseAfter（「回合结束时」的标准入口，AGENTS R15）
	//   条件 = 未觉醒过（!player.storage.threed_zhongxie）
	//   代价 = 无（觉醒技，forced）
	//   效果 = 从弃牌堆或场上获得共计至多三张装备牌（chooseCardButton 混合来源；dcyixian xianding.js:34372 同源）
	//          令这些牌不计入手牌上限（gaintag + mod.ignoredHandcard，同 mbkoulve mobile.js:5240）
	//          然后废除装备区（disableEquip({all:true, slots:[全部]})）
	//   持续 = 「不计入手牌上限」永久（gaintag 常驻，mark 常驻）
	//   边界 = 空区域（无可获得装备牌）→ 只废除装备区；获得数量可为 0~3（「至多三张」）
	threed_zhongxie: {
		audio: 2,
		juexingji: true,
		skillAnimation: true,
		animationColor: "metal",
		forced: true,
		trigger: { global: ["dieAfter", "phaseAfter"] },
		// ⚠️ 判「哪个触发时机」必须用 filter 第 3 参 triggername（index.js:10837 info.filter(event, player, triggerName)），
		//    不能用 event.name —— 触发技 filter 的 event 是**原事件**（dieAfter 时是 "die"、phaseAfter 时是 "phase"），
		//    event.name 永远是 "die"/"phase" 而不是 "dieAfter"/"phaseAfter"，原来那样写两个分支都永不命中、觉醒技永不触发。
		filter(event, player, name) {
			// 防重复觉醒
			if (player.storage.threed_zhongxie) return false;
			if (!player.isIn()) return false;
			if (name === "dieAfter") {
				// 因受到至少2点的单次伤害而死亡：event 是 die 事件，reason 为致死的那次 damage 事件
				// （player.die(event) → next.reason = damage event，player.js:9087-9090；reason.num 为伤害值）
				const reason = event.reason;
				if (!reason || reason.name !== "damage") return false;
				return reason.num >= 2;
			}
			if (name === "phaseAfter") {
				// 回合结束时，场上牌数唯一最大
				return lib.threedZhongxieUniqueMaxField(player);
			}
			return false;
		},
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const cards = lib.threedZhongxieGainable();
			if (cards.length) {
				const select = Math.min(3, cards.length);
				// 「共计至多三张」= 可选 0~3 张，下限 0（可以不拿）
				const result = await player
					.chooseCardButton({
						cards,
						prompt: "钟歇：从弃牌堆或场上获得共计至多三张装备牌",
						select: [0, select],
						ai(button) {
							const me = get.player();
							const c = button.link;
							const owner = get.owner(c);
							if (owner === me && get.position(c) === "e") return get.value(c, me) + 1;
							if (owner && owner !== me) {
								const att = get.attitude(me, owner);
								if (att > 0) return -get.equipValue(c, owner);
								return get.value(c, me) + get.equipValue(c, owner) * 0.8 + 2;
							}
							return get.value(c, me) + 1;
						},
					})
					.set("filterButton", (button) => get.type(button.link, null, false) === "equip")
					.forResult();
				const chosen = result?.bool && result.links?.length ? result.links.slice(0, 3) : [];
				if (chosen.length) {
					await player.gain(chosen, "gain2");
					// 令这些牌不计入手牌上限（gaintag + 常驻 mark 的 mod.ignoredHandcard）
					player.addGaintag(chosen, "threed_zhongxie_tag");
					player.addSkill("threed_zhongxie_mark");
					game.log(player, "获得的", chosen, "不计入手牌上限");
				}
			}
			// 废除装备区（全部装备栏）
			const slots = ["equip1", "equip2", "equip3", "equip4", "equip5"].filter((slot) => player.hasEnabledSlot(slot));
			if (slots.length) await player.disableEquip({ all: true, slots });
			game.log(player, "废除了装备区");
		},
		// 常驻呈现：把「不计入手牌上限」做成 mark + mod
		subSkill: {
			mark: {
				name: "钟歇",
				charlotte: true,
				mark: true,
				marktext: "歇",
				onremove: true,
				intro: {
					name: "钟歇",
					content: "你以此法获得的装备牌不计入手牌上限",
				},
				mod: {
					// 「不计入手牌上限」：lib.filter.ignoredHandcard 是 needsToDiscard 计数手牌上限的判据
					// （noname/library/index.js:10379 / player.js 的 canIgnoreHandcard）
					ignoredHandcard(card, player) {
						if (card.hasGaintag("threed_zhongxie_tag")) return true;
					},
				},
			},
		},
		ai: {
			order: 1,
		},
	},
	threed_wanzhen: {
		audio: 2,
		// 轴⑤「使用或打出」⇒ 两个窗口都要（杀→闪是"使用"，chooseToUse；南蛮/决斗/万箭是"打出"，chooseToRespond）。
		enable: ["chooseToUse", "chooseToRespond"],
		// 开窗预检（响应与抵消.md §2.3）：运行时牌面必须按牌名收窄，只放行基本牌，
		// 绝不对锦囊（尤其无懈）返回 true，否则引擎会开出根本出不了的窗口。
		hiddenCard(player, name) {
			if (get.type(name) != "basic") return false;
			return !!lib.threedWanzhenMode(player);
		},
		// F4：chooseButton 引擎不校验牌名、也不查素材 ⇒ 必须自己挡「窗口需不需要基本牌」+「模式可不可行」。
		filter(event, player) {
			// 首行放行：技能点选后 filterCard 已被 backup 接管。
			if (event.skill == "threed_wanzhen" || event._skill == "threed_wanzhen") return true;
			// 无懈窗不是「需要基本牌」，直接排掉。
			if (event.type == "wuxie") return false;
			if (typeof event.filterCard != "function") return false;
			if (!lib.threedWanzhenMode(player)) return false;
			return lib.threedWanzhenNames(event, player).length > 0;
		},
		chooseButton: {
			dialog(event, player) {
				const names = lib.threedWanzhenNames(event, player);
				// 必须返回 Dialog（印牌标准 §7.10：引擎立刻读 dialog.direct）。
				if (!names.length) return ui.create.dialog("完阵：没有可视为使用或打出的基本牌");
				const dialog = ui.create.dialog("完阵", [names.map((name) => [get.type(name), "", name]), "vcard"]);
				// 只有一种可选牌面时无需再点一次。
				if (names.length == 1) dialog.direct = true;
				return dialog;
			},
			check(button) {
				const me = get.player();
				const evt = get.event();
				const parent = typeof evt?.getParent == "function" ? evt.getParent() : null;
				const mode = lib.threedWanzhenMode(me);
				if (!parent || parent.type != "phase") {
					if (mode === "reset") {
						const need = 3 - lib.threedWanzhenX(me);
						if (need >= 2 && button.link[2] !== "tao" && me.hp > 2) return 0;
					}
					return 1;
				}
				let val = me.getUseValue({ name: button.link[2], isCard: true });
				if (val <= 0) return 0;
				if (mode === "reset") {
					const need = 3 - lib.threedWanzhenX(me);
					const minCosts = me
						.getCards("he")
						.map((c) => get.value(c, me))
						.sort((a, b) => a - b)
						.slice(0, need)
						.reduce((s, v) => s + v, 0);
					const engineLoss = lib.threedWanzhenX(me) >= 3 ? 2 : 0;
					val = val - minCosts * 0.7 - engineLoss;
				}
				return val;
			},
			backup(links, player) {
				const name = links[0][2];
				return {
					audio: "threed_wanzhen",
					filterCard: () => false, // 无素材三件套
					selectCard: -1,
					viewAs: { name, isCard: true },
					popname: true,
					async precontent(event, trigger, player2) {
						player2.logSkill("threed_wanzhen");
						const res = event.result;
						// 结算前再核一次模式合法性（预检到确认之间状态可能变）。
						const mode = lib.threedWanzhenMode(player2);
						if (!mode) {
							// 不结算：保留 result.card 并 cancel（bool=false 会结束出牌阶段）。
							res.cancel = true;
							return;
						}
						if (mode == "reset") {
							// 模式②：「重置武将牌并弃置3-X张牌」。
							const need = 3 - lib.threedWanzhenX(player2);
							// 先重置武将牌（解除连环）。
							await player2.link();
							// 再弃置（强制，位置 he）。不足则取消（预检已拦，这里兜底）。
							if (need > 0) {
								if (player2.countCards("he") < need) {
									res.cancel = true;
									return;
								}
								const discard = await player2
									.chooseToDiscard("he", true, need, `完阵：请弃置${get.cnNumber(need)}张牌`)
									.forResult();
								if (!discard?.bool) {
									res.cancel = true;
									return;
								}
							}
						} else {
							// 模式①：「将竖置的武将牌横置」= 进入连环状态。
							await player2.link();
						}
					},
				};
			},
			prompt(links, player) {
				const name = links[0][2];
				const mode = lib.threedWanzhenMode(player);
				return `完阵：${mode == "reset" ? "重置武将牌并弃置" + get.cnNumber(3 - lib.threedWanzhenX(player)) + "张牌" : "横置武将牌"}，视为使用或打出一张【${get.translation(name)}】`;
			},
		},
		// mark 子技不放进 group：它只在「横置（连环）期间」存在，由 count_link 动态 addSkill/removeSkill 挂摘。
		group: ["threed_wanzhen_count_link", "threed_wanzhen_count_use", "threed_wanzhen_draw3"],
		init(player) {
			// 开局就处于横置状态的角色不会触发 linkAfter，这里补挂一次 mark
			if (player.isLinked()) player.addSkill("threed_wanzhen_mark");
		},
		subSkill: {
			// 连环状态切换：横置后 → 清零计数并挂上 mark；重置后 → 摘掉 mark 并清零。
			// linkAfter 的 filter 看到的是翻转后状态（refaen character/refresh.js:7695 同款）。
			count_link: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "linkAfter" },
				async content(event, trigger, player) {
					if (player.isLinked()) {
						// 进入连环：「此次连环状态期间」从此刻重新计，并显示 mark
						player.setStorage("threed_wanzhen_mark", 0);
						player.addSkill("threed_wanzhen_mark");
					} else {
						// 解除连环：mark 消失，计数清零
						player.removeSkill("threed_wanzhen_mark");
					}
				},
			},
			// 连环期间每使用一张牌，计数 +1（上限在读取时按 X=min(count,3) 截断）。
			count_use: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCard" },
				filter(event, player) {
					return player.isLinked();
				},
				async content(event, trigger, player) {
					const n = lib.threedWanzhenCount(player) + 1;
					// 第三参 mark=true ⇒ setStorage 内部 markAuto 刷新角标（player.js:10073-10077），
					// 否则 markcount 不会实时变。
					player.setStorage("threed_wanzhen_mark", n > 3 ? 3 : n, true);
				},
			},
			// 展示标记：只在横置期间存在，markcount 实时显示 X（连环期间已使用牌数，至多 3）。
			mark: {
				charlotte: true,
				mark: true,
				marktext: "阵",
				intro: {
					name: "完阵",
					markcount: (storage) => storage || 0,
					content: "连环期间已使用牌数（至多为3）。",
				},
				// 不需要写 init：addSkill 时引擎对 info.mark 为真的技能会自动 markSkill（player.js:10957-10963）。
				// 函数版 onremove 会覆盖 `onremove: true`，所以这里自己 unmark + 清 storage。
				onremove(player, skill) {
					player.unmarkSkill(skill);
					player.setStorage(skill, 0);
				},
			},
			// 新效果：「当你使用牌结算后且X为3，你摸一张牌。」（X = 此次连环期间使用的牌数，至多3）
			draw3: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return player.isLinked() && lib.threedWanzhenX(player) >= 3;
				},
				async content(event, trigger, player) {
					await player.draw();
					game.log(player, "因「完阵」的 X 为3，摸了一张牌");
				},
			},
		},
		onremove: true,
		ai: {
			// 「使用或打出」双用：两个标签都开，skillTagFilter 两类都不拒。
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, arg) {
				return !!lib.threedWanzhenMode(player);
			},
			order(item, player) {
				const evt = _status.event;
				// 打出窗的 _status.event.type 是 undefined（印牌标准 §4），用事件名兜底。
				if (evt?.name === "chooseToRespond" || (typeof evt?.type == "string" && evt.type.startsWith("respond"))) {
					return 3.5;
				}
				if (player && lib.threedWanzhenMode(player) === "reset") {
					const need = 3 - lib.threedWanzhenX(player);
					if (player.isDamaged() && player.hp <= 2 && need <= 1) return 4;
					return 0.5;
				}
				// 出牌阶段：按能不能产出高价值基本牌给分。
				const value = player?.getUseValue({ name: "sha", isCard: true }) || 0;
				return value > 0 ? 3.2 : 1.5;
			},
			result: { player: 1 },
		},
	},
	threed_yanchi,
	threed_zhaozhong,
	threed_zhaozhong_used,
	threed_zhaozhong_disabled,
	// ===== 来自 threed_14j_g1.js 的技能 =====
	// === 3D14J001 王忠：噉骨 ===
	threed_dangu: {
		trigger: { player: "dying" },
		mark: true,
		marktext: "噉",
		intro: {
			name: "噉骨",
			markcount(storage, player) {
				return Math.max(0, game.dead.length - player.getStorage("threed_dangu_count", 0));
			},
			content(storage, player) {
				const used = player.getStorage("threed_dangu_count", 0);
				const max = game.dead.length;
				const status = player.storage?.threed_zaowang_used ? "已发动“造王”，禁回复已解除" : "未发动“造王”";
				return `本局已发动 ${used} 次（当前限 ${max} 次，剩余 ${Math.max(0, max - used)} 次）；${status}`;
			},
		},
		filter(event, player) {
			const x = game.dead.length;
			if (x <= 0) return false;
			if (!player.isDying() && player.hp > 0) return false;
			return player.getStorage("threed_dangu_count", 0) < x;
		},
		check() {
			return true;
		},
		onremove(player) {
			delete player.storage.threed_dangu_count;
		},
		async content(event, trigger, player) {
			const x = game.dead.length;
			player.storage.threed_dangu_count = player.getStorage("threed_dangu_count", 0) + 1;
			player.markSkill("threed_dangu");
			if (x > player.hp) {
				await player.recoverTo(x).set("threed_dangu_allow", true);
			}
			if (!player.storage.threed_zaowang_used) {
				player.addSkill("threed_dangu_norecover");
				player.markSkill("threed_dangu_norecover");
			}
		},
		subSkill: {
			norecover: {
				charlotte: true,
				mark: true,
				marktext: "骨",
				intro: {
					name: "噉骨·禁回复",
					content: "不能以〖噉骨〗外的方式回复体力，直到你发动“造王”",
				},
				trigger: { player: "recoverBefore" },
				forced: true,
				firstDo: true,
				filter(event) {
					return !event.threed_dangu_allow;
				},
				async content(event, trigger) {
					trigger.cancel();
				},
				ai: {
					effect: {
						target(card) {
							if (get.tag(card, "recover")) return "zeroplayertarget";
						},
					},
				},
			},
		},
	},

	// === 3D14J001 王忠：谄徇 ===
	threed_chanxun: {
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("he") > 0 && game.hasPlayer((current) => current != player);
		},
		filterCard: true,
		position: "he",
		selectCard: 1,
		discard: false,
		lose: false,
		delay: false,
		filterTarget: lib.filter.notMe,
		selectTarget: 1,
		check(card) {
			const player = get.player();
			const hasAlly = game.hasPlayer((current) => current != player && get.attitude(player, current) > 0);
			const canZaowangAlly =
				hasAlly &&
				!(get.mode() == "identity" && _status.mode !== "purple" && player.identity === "fan");
			if (get.number(card, player) === 13) {
				if (canZaowangAlly) return 15 - get.value(card, player);
				if (get.mode() == "identity" && _status.mode !== "purple" && player.identity === "fan") return -5;
			}
			return 6 - get.value(card, player);
		},
		async content(event, trigger, player) {
			const { cards, target } = event;
			if (!cards?.length || !target?.isIn()) return;
			const initCard = cards[0];
			await player.showCards([initCard], `${get.translation(player)}发动了【${get.translation("threed_chanxun")}】`);
			let maxNum = get.number(initCard, player) || 0;
			const shown = [{ owner: player, card: initCard, num: maxNum }];
			const others = game.filterPlayer((current) => current != player && current != target).sortBySeat(player);
			for (const other of others) {
				if (!target.isIn()) break;
				if (!other.isIn()) continue;
				const canShow = other.hasCards("he", (card) => get.number(card, other) > maxNum);
				if (!canShow) {
					await target.draw();
					continue;
				}
				const choice = await other
					.chooseControl([`令${get.translation(target)}摸一张牌`, `展示一张点数大于${maxNum}的牌`])
					.set("dialogcontrol", true)
					.set("prompt", `谄徇：选择一项`)
					.set("targetPlayer", target)
					.set("maxNum", maxNum)
					.set("ai", () => {
						const me = get.player();
						const evt = get.event();
						const to = evt.targetPlayer;
						const curMax = evt.maxNum;
						if (get.attitude(me, to) > 0) return 0;
						const validCards = me.getCards("he", (c) => get.number(c, me) > curMax);
						if (!validCards.length) return 0;
						const minVal = Math.min(...validCards.map((c) => get.value(c, me)));
						return minVal <= (curMax >= 12 ? 4.5 : 2.8) ? 1 : 0;
					})
					.forResult();
				if (choice.index === 1) {
					const cardRes = await other
						.chooseCard("he", (card) => get.number(card, other) > maxNum, `谄徇：展示一张点数大于${maxNum}的牌`, true)
						.set("ai", (card) => 7 - get.value(card, get.player()))
						.forResult();
					if (cardRes?.bool && cardRes.cards?.length) {
						const shownCard = cardRes.cards[0];
						await other.showCards([shownCard], `${get.translation(other)}响应了【${get.translation("threed_chanxun")}】`);
						const num = get.number(shownCard, other) || 0;
						shown.push({ owner: other, card: shownCard, num });
						if (num > maxNum) maxNum = num;
						continue;
					}
				}
				await target.draw();
			}
			if (!target.isIn()) return;
			const maxEntries = shown.filter((entry) => entry.num === maxNum);
			if (!maxEntries.length) return;
			let chosenEntry = maxEntries[maxEntries.length - 1];
			if (maxEntries.length > 1) {
				const maxCards = maxEntries.map((entry) => entry.card);
				const pickRes = await target
					.chooseButton(["谄徇：选择获得点数最大的一张展示牌", maxCards], true)
					.set("ai", (button) => get.value(button.link, get.player()))
					.forResult();
				if (pickRes?.bool && pickRes.links?.length) {
					const found = maxEntries.find((entry) => entry.card === pickRes.links[0]);
					if (found) chosenEntry = found;
				}
			}
			const maxCard = chosenEntry.card;
			const owner = get.owner(maxCard);
			if (owner && owner != target && ["h", "e"].includes(get.position(maxCard))) {
				await target.gain(maxCard, owner, "give");
			} else if (["d", "o"].includes(get.position(maxCard))) {
				await target.gain(maxCard, "gain2");
			}
			if (chosenEntry.owner === player && chosenEntry.num === 13) {
				player.storage.threed_zaowang_used = true;
				player.removeSkill("threed_dangu_norecover");
				if (target.isIn()) {
					game.log(player, "对", target, "发动了", "#g【造王】");
					await target.gainMaxHp(1);
					await target.recover(1);
					await target.draw(3);
					if (get.mode() == "identity" && _status.mode !== "purple") {
						game.broadcastAll((t) => {
							if (typeof t.showIdentity == "function") t.showIdentity();
						}, target);
						game.log(player, "亮出了", target, "的身份牌");
						const zhu = game.zhu;
						if (["zhong", "mingzhong", "nei"].includes(target.identity) && zhu && zhu != target && zhu.identity != target.identity) {
							game.broadcastAll((a, b) => {
								const id = a.identity;
								a.identity = b.identity;
								b.identity = id;
								if (typeof a.showIdentity == "function") a.showIdentity();
								if (typeof b.showIdentity == "function") b.showIdentity();
								if (["zhu", "mingzhong"].includes(a.identity)) game.zhu = a;
								else if (["zhu", "mingzhong"].includes(b.identity)) game.zhu = b;
								if (a.identity == "mingzhong") game.zhong = a;
								else if (b.identity == "mingzhong") game.zhong = b;
							}, target, zhu);
							game.log(target, "与", zhu, "交换了身份牌");
							await event.trigger("zhuUpdate");
						} else if (target.identity == "fan") {
							target.addSkill("threed_chanxun_zaowang_kill");
							target.markSkill("threed_chanxun_zaowang_kill");
							game.log(player, "标记了反贼", target, "：当其死亡时，主公方获胜");
						}
					}
				}
				await player.removeSkills("threed_chanxun");
			}
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					const att = get.attitude(player, target);
					if (att <= 0) return 0;
					if (ui.selected.cards.length && get.number(ui.selected.cards[0], player) === 13) {
						if (get.mode() == "identity" && _status.mode !== "purple") {
							if (player.identity === "fan") return -1;
							if (target.identityShown || target.isZhu) {
								if (["zhong", "mingzhong", "nei"].includes(target.identity)) return Math.max(att, 10);
								if (target.identity == "zhu") return Math.max(att, 6);
							}
							return att >= 3 ? att : 0;
						}
						return att * 1.8;
					}
					return att;
				},
			},
		},
		subSkill: {
			zaowang: {
				charlotte: true,
				mark: true,
				marktext: "王",
				intro: {
					name: "造王",
					content: "若为忠臣或内奸，主公死亡时与主公交换身份牌；若为反贼，被主公或忠臣杀死时主公方获胜",
				},
				trigger: { global: "dieBegin" },
				forced: true,
				forceDie: true,
				skillAnimation: true,
				animationColor: "orange",
				filter(event, player) {
					return event.player.identity == "zhu" && event.player != player && player.isAlive() && ["zhong", "mingzhong", "nei"].includes(player.identity);
				},
				async content(event, trigger, player) {
					game.broadcastAll(
						(player2, target) => {
							target.identity = player2.identity;
							if (player2.identity == "mingzhong") {
								game.zhong = target;
							}
							delete target.isZhu;
							player2.identity = "zhu";
							game.zhu = player2;
							player2.showIdentity();
							target.showIdentity();
						},
						player,
						trigger.player
					);
					game.log(player, "与", trigger.player, "交换了身份牌");
					await event.trigger("zhuUpdate");
				},
				group: "threed_chanxun_zaowang_kill",
			},
			zaowang_kill: {
				charlotte: true,
				mark: true,
				marktext: "王",
				intro: {
					name: "造王",
					content: "若为反贼，当你死亡时主公方获胜",
				},
				trigger: { player: "die" },
				forced: true,
				forceDie: true,
				skillAnimation: true,
				animationColor: "wood",
				filter(event, player) {
					return player.identity == "fan";
				},
				async content(event, trigger, player) {
					game.log("反贼", player, "死亡，主公方获胜");
					game.over(["zhu", "zhong", "mingzhong"].includes(game.me.identity));
				},
			},
		},
	},

	// === 3D14J002 梁习：仝驭 ===
	threed_tongyu: {
		enable: "phaseUse",
		usable: 1,
		viewAs: { name: "wugu", isCard: true },
		position: "hes",
		selectCard: [1, Infinity],
		complexCard: true,
		filter(event, player) {
			return player.countCards("hes") > 0;
		},
		filterCard(card, player) {
			return !ui.selected.cards.some((c) => get.suit(c, player) == get.suit(card, player));
		},
		onuse(result) {
			result.card.storage ??= {};
			result.card.storage.extraCardsNum = result.cards?.length || 0;
			result.card.storage.threed_tongyu = true;
		},
		check(card) {
			if (ui.selected.cards.length >= 2) return -1;
			if (ui.selected.cards.length === 0) return 6 - get.value(card);
			return 4 - get.value(card);
		},
		group: "threed_tongyu_effect",
		subSkill: {
			effect: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: ["useCard", "useCardAfter"] },
				filter(event) {
					return event.skill === "threed_tongyu" && Boolean(event.card?.storage?.threed_tongyu);
				},
				async content(event, trigger, player) {
					if (event.triggername === "useCard") {
						trigger.threed_tongyu_option2 = [];
						const players = game.filterPlayer().sortBySeat(player);
						for (const current of players) {
							if (!current.isIn()) continue;
							const res = await current
								.chooseControl(["此回合不能使用或打出手牌", `令${get.translation(trigger.card)}对你无效`])
								.set("dialogcontrol", true)
								.set("prompt", "仝驭：选择一项")
								.set("sourcePlayer", player)
								.set("ai", () => {
									const me = get.player();
									const src = get.event().sourcePlayer;
									if (me === src) return 1;
									if (get.attitude(me, src) > 0) {
										return me.hp > 2 || me.countCards("h") >= 2 ? 1 : 0;
									}
									if (me.countCards("h") === 0) return 0;
									const hasSave = me.hasCard(
										(c) => ["tao", "shan", "wuxie", "jiu"].includes(get.name(c, me)),
										"h"
									);
									if (me.hp <= 2 || hasSave) return 1;
									return get.effect(me, get.event().getTrigger().card, src, me) >= 2 ? 0 : 1;
								})
								.forResult();
							if (res.index === 0) {
								current.addTempSkill("threed_tongyu_cantuse");
								game.log(current, "选择了此回合不能使用或打出手牌");
							} else {
								trigger.threed_tongyu_option2.add(current);
								if (trigger.targets?.includes(current)) {
									trigger.excluded.add(current);
								}
								game.log(current, "令", trigger.card, "对其无效");
							}
						}
						return;
					}
					const remained = (trigger.wuguShownCards || []).filterInD("d");
					const candidates = (trigger.threed_tongyu_option2 || []).filter((p) => p.isIn());
					if (!remained.length || !candidates.length) return;
					const result = await player
						.chooseTarget(
							"仝驭：令一名选择“令此牌对其无效”的角色获得其余置入弃牌堆的亮出牌",
							true,
							(card, player2, target) => get.event().candidates.includes(target)
						)
						.set("candidates", candidates)
						.set("remained", remained)
						.set("ai", (target) => {
							const me = get.player();
							const cards2 = get.event().remained;
							const val = cards2.reduce((sum, c) => sum + Math.max(0.5, get.value(c, target)), 0);
							return get.attitude(me, target) * val;
						})
						.forResult();
					const target = result?.targets?.[0];
					if (target?.isIn()) {
						player.line(target);
						await target.gain(remained, "gain2");
					}
				},
			},
			cantuse: {
				charlotte: true,
				mark: true,
				marktext: "驭",
				intro: {
					name: "仝驭",
					content: "此回合不能使用或打出手牌",
				},
				mod: {
					cardEnabled2(card) {
						if (get.position(card) == "h") return false;
					},
					cardEnabled(card) {
						if (card.cards?.some((c) => get.position(c) == "h")) return false;
					},
					cardRespondable(card) {
						if (card.cards?.some((c) => get.position(c) == "h")) return false;
					},
					cardSavable(card) {
						if (card.cards?.some((c) => get.position(c) == "h")) return false;
					},
				},
			},
		},
		ai: {
			order: 6,
			result: {
				player(player) {
					return player.countCards("hes", (c) => get.value(c) < 6) > 0 ? 3 : 0.5;
				},
				target(player, target) {
					if (target === player) return 1.5;
					return 0.4;
				},
			},
		},
	},

	// ===== 来自 threed_14j_g2.js 的技能 =====
	// ========================================================================
	// 【3D14J003】陈祗：异术 / 纵仇
	// ========================================================================
	threed_yishu: {
		audio: 2,
		trigger: { global: "useCard" },
		filter(event, player) {
			if (!event.player?.isIn() || event.player === player) return false;
			const phaseUse = event.getParent("phaseUse");
			if (!phaseUse || phaseUse.name !== "phaseUse" || phaseUse.player !== event.player) return false;
			const firstUse = event.player
				.getHistory("useCard", (evt) => evt.getParent("phaseUse") === phaseUse)
				.indexOf(event);
			if (firstUse !== 0) return false;
			const origTargets = (event._targets || event.targets || []).slice();
			return player.hasCard((card) => lib.threedYishuCanUse(card, event.player, origTargets, event), "he");
		},
		async cost(event, trigger, player) {
			const actor = trigger.player;
			const origTargets = (trigger._targets || trigger.targets || []).slice();
			const result = await player
				.chooseCard(
					get.prompt(event.skill, actor),
					"he",
					(card) => lib.threedYishuCanUse(card, get.event().actor, get.event().origTargets, get.event().origTrigger)
				)
				.set("actor", actor)
				.set("origTargets", origTargets)
				.set("origTrigger", trigger)
				.set(
					"prompt2",
					`展示一张${get.translation(actor)}可对${origTargets.length ? get.translation(origTargets) : "原目标"}使用的牌，取消并获得其使用的牌，然后令其使用之`
				)
				.set("ai", (card) => {
					const evt = get.event();
					const me = get.player();
					const trig = evt.origTrigger;
					const act = evt.actor;
					const ts = evt.origTargets;
					const gainVal = (trig.cards || []).reduce((sum, c) => sum + get.value(c, me), 0);
					const origEff = ts.reduce((sum, t) => sum + get.effect(t, trig.card, act, me), 0);
					const newEff = ts.reduce((sum, t) => sum + get.effect(t, card, act, me), 0);
					const cardName = get.name(card, act);
					const respBonus = ["sha", "juedou", "nanman", "wanjian"].includes(cardName) ? 1.5 : 0;
					return newEff - origEff + gainVal - get.value(card, me) + respBonus;
				})
				.forResult();
			event.result = {
				bool: !!result?.bool,
				cards: result?.cards || [],
				targets: [actor],
			};
		},
		async content(event, trigger, player) {
			const actor = trigger.player;
			const showCard = event.cards[0];
			if (!showCard) return;
			const phaseUse = trigger.getParent("phaseUse");
			const origTargets = (trigger._targets || trigger.targets || []).slice().filter((t) => t?.isIn());

			await player.showCards(showCard, `${get.translation(player)}发动了【异术】`);
			trigger.cancel();

			const gainCards = (trigger.cards || []).filter((c) => c && ["o", "d"].includes(get.position(c, true)));
			if (gainCards.length) {
				await player.gain(gainCards, "gain2");
			}

			if (
				actor.isIn() &&
				player.getCards("he").includes(showCard) &&
				lib.threedYishuCanUse(showCard, actor, origTargets, trigger)
			) {
				const useEvt = actor.useCard(showCard, origTargets);
				if (phaseUse && phaseUse.name === "phaseUse") {
					if (!Array.isArray(player.storage.threed_yishu_gain)) {
						player.storage.threed_yishu_gain = [];
					}
					player.storage.threed_yishu_gain.push({ phaseUse, card: useEvt.card });
					player.addTempSkill("threed_yishu_gain", "phaseUseAfter");
				}
				await useEvt;
			}
		},
		subSkill: {
			gain: {
				charlotte: true,
				forced: true,
				popup: false,
				onremove: true,
				trigger: {
					global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter"],
				},
				filter(event, player) {
					const track = player.storage.threed_yishu_gain;
					if (!Array.isArray(track) || !track.length) return false;
					const phaseUse = event.getParent("phaseUse");
					if (!phaseUse || phaseUse.name !== "phaseUse") return false;
					const trackedCards = track.filter((item) => item.phaseUse === phaseUse).map((item) => item.card);
					if (!trackedCards.length) return false;

					let src = null;
					if (event.name === "cardsDiscard") {
						const ord = event.getParent();
						if (ord?.name !== "orderingDiscard") return false;
						src = ord.relatedEvent || ord.getParent();
					} else {
						if (event.position !== ui.discardPile) return false;
						const useParent = event.getParent("useCard", true);
						const respParent = event.getParent("respond", true);
						src = useParent || respParent;
					}
					if (!src || !["useCard", "respond"].includes(src.name)) return false;
					if (!src.respondTo?.[1] || !trackedCards.includes(src.respondTo[1])) return false;
					return (event.cards || []).some((c) => c && get.position(c, true) === "d");
				},
				async content(event, trigger, player) {
					const cards = (trigger.cards || []).filter((c) => c && get.position(c, true) === "d");
					if (cards.length) {
						player.logSkill("threed_yishu");
						await player.gain(cards, "gain2");
					}
				},
			},
		},
	},

	threed_zongchou: {
		audio: 2,
		trigger: { global: "shaMiss" },
		filter(event, player) {
			if (!event.player?.isIn() || !event.card) return false;
			const color = get.color(event.card, false);
			return color === "red" || color === "black";
		},
		check(event, player) {
			const target = event.player;
			if (get.attitude(player, target) <= 0) return false;
			if (event.getParent("phaseUse", true)?.player !== target) return false;
			if (!target.hasValueTarget({ name: "sha", isCard: true })) return false;
			const color = get.color(event.card, false);
			const sameColorCards = target.getCards("h", (card) => get.color(card, false) === color);
			if (!sameColorCards.length) return false;
			if (target === player) {
				let score = 0;
				for (const c of sameColorCards) {
					const name = get.name(c, target);
					if (name === "tao" || name === "wuxie") score -= 2.5;
					else if (name === "shan" || name === "wuzhong") score -= 1.2;
					else if (name !== "sha") score += 1.5;
				}
				return score > 0;
			}
			return sameColorCards.length >= 2;
		},
		logTarget: "player",
		prompt2(event) {
			const color = get.color(event.card, false);
			return `令${get.translation(event.player)}的所有${get.translation(color)}手牌均视为无次数限制的【杀】直到当前回合结束`;
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const color = get.color(trigger.card, false);
			target.addTempSkill("threed_zongchou_effect", "phaseAfter");
			target.markAuto("threed_zongchou_effect", [color]);
		},
		subSkill: {
			effect: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "仇",
				intro: {
					name: "纵仇",
					content(storage) {
						const colors = Array.isArray(storage) ? storage.map((c) => get.translation(c)).join("、") : "";
						return `当前回合内你的${colors || "指定颜色"}手牌均视为无次数限制的【杀】`;
					},
				},
				mod: {
					cardname(card, player) {
						if (get.itemtype(card) !== "card" || get.position(card) !== "h") return;
						const colors = player.getStorage("threed_zongchou_effect");
						if (colors.includes(get.color(card, false))) return "sha";
					},
					cardnature(card, player) {
						if (get.itemtype(card) !== "card" || get.position(card) !== "h") return;
						const colors = player.getStorage("threed_zongchou_effect");
						if (colors.includes(get.color(card, false))) return false;
					},
					cardUsable(card, player) {
						if (card.name !== "sha" || !Array.isArray(card.cards) || card.cards.length !== 1) return;
						const c = card.cards[0];
						if (get.itemtype(c) !== "card") return;
						const colors = player.getStorage("threed_zongchou_effect");
						if (!colors.includes(get.color(c, false))) return;
						if (get.position(c) === "h" || card.storage?.threed_zongchou) return Infinity;
					},
				},
				trigger: { player: "useCard1" },
				forced: true,
				silent: true,
				popup: false,
				firstDo: true,
				filter(event) {
					return event.card?.name === "sha" && event.modSkill?.cardname === "threed_zongchou_effect";
				},
				async content(event, trigger) {
					trigger.card.storage ??= {};
					trigger.card.storage.threed_zongchou = true;
				},
				ai: {
					respondSha: true,
					skillTagFilter(player) {
						const colors = player.getStorage("threed_zongchou_effect");
						return player.hasCard((c) => colors.includes(get.color(c, false)), "h");
					},
				},
			},
		},
	},

	// ========================================================================
	// 【3D14J004】阎宇：励镇
	// ========================================================================
	threed_lizhen: {
		audio: 2,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (!event.card?.isCard || !Array.isArray(event.cards) || event.cards.length !== 1) return false;
			if (event.card.name !== event.cards[0].name) return false;
			if (lib.threedLizhenUsedNames(player).includes(event.card.name)) return false;
			const targets = (event.targets || []).filter((t) => t?.isIn());
			if (!targets.length) return false;
			return lib.threedLizhenPairs(player, targets).length > 0;
		},
		async cost(event, trigger, player) {
			const origTargets = (trigger.targets || []).filter((t) => t?.isIn());
			const origCard = trigger.cards[0];
			const suitStr = get.translation(get.suit(origCard, false));
			const typeStr = get.translation(get.type2(origCard, false));
			const numRaw = get.number(origCard, false);
			const numStr = get.strNumber(numRaw) || (numRaw != null ? String(numRaw) : "无");
			const result = await player
				.chooseButtonTarget({
					createDialog: [
						`###${get.prompt(event.skill)}###<div class="text center">视为对一名原目标使用（实体牌：${suitStr} / ${typeStr} / ${numStr}点）</div>`,
						[lib.threedLizhenChoices.map((item) => item.link), "vcard"],
					],
					filterButton(button) {
						const player2 = get.player();
						const vcard = lib.threedLizhenVCard(button.link);
						if (!vcard) return false;
						if (ui.selected.targets.length) {
							return lib.threedLizhenCanUse(player2, vcard, ui.selected.targets[0]);
						}
						return get.event().origTargets.some((t) => lib.threedLizhenCanUse(player2, vcard, t));
					},
					filterTarget(card, player2, target) {
						if (!get.event().origTargets.includes(target)) return false;
						if (ui.selected.buttons.length) {
							const vcard = lib.threedLizhenVCard(ui.selected.buttons[0].link);
							return lib.threedLizhenCanUse(player2, vcard, target);
						}
						return lib.threedLizhenChoices.some((item) =>
							lib.threedLizhenCanUse(player2, lib.threedLizhenVCard(item.link), target)
						);
					},
					complexTarget: true,
					filterOk() {
						if (ui.selected.buttons.length !== 1 || ui.selected.targets.length !== 1) return false;
						const vcard = lib.threedLizhenVCard(ui.selected.buttons[0].link);
						return lib.threedLizhenCanUse(get.player(), vcard, ui.selected.targets[0]);
					},
					ai1(button) {
						const player2 = get.player();
						const vcard = lib.threedLizhenVCard(button.link);
						if (vcard?.name === "huogong") {
							const hasDiscard = player2.hasCard(
								(c) => lib.filter.cardDiscardable(c, player2) && get.value(c, player2) < 7,
								"h"
							);
							if (!hasDiscard) return 0;
						}
						const ts = get.event().origTargets.filter((t) => lib.threedLizhenCanUse(player2, vcard, t));
						if (!ts.length) return 0;
						return Math.max(...ts.map((t) => get.effect(t, vcard, player2, player2)));
					},
					ai2(target) {
						const player2 = get.player();
						const vcard = lib.threedLizhenVCard(ui.selected.buttons[0].link);
						if (vcard?.name === "huogong") {
							const hasDiscard = player2.hasCard(
								(c) => lib.filter.cardDiscardable(c, player2) && get.value(c, player2) < 7,
								"h"
							);
							if (!hasDiscard) return 0;
						}
						return get.effect(target, vcard, player2, player2);
					},
				})
				.set("origTargets", origTargets)
				.forResult();
			event.result = {
				bool: !!result?.bool,
				targets: result?.targets || [],
				cost_data: { link: result?.links?.[0] },
			};
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const link = event.cost_data?.link;
			const origCard = trigger.cards?.[0];
			if (!target?.isIn() || !link || !origCard) return;

			lib.threedLizhenMarkUsed(player, trigger.card.name);

			const vcard = lib.threedLizhenVCard(link);
			vcard.storage = {
				threed_lizhen: {
					userId: player.playerid,
					kind: lib.threedLizhenKind(link),
					suit: get.suit(origCard, false),
					type: get.type2(origCard, false),
					number: get.number(origCard, false),
					origCard,
				},
			};
			if (lib.threedLizhenCanUse(player, vcard, target)) {
				await player.useCard(vcard, target, false);
			}
		},
		group: ["threed_lizhen_damage"],
		subSkill: {
			damage: {
				audio: "threed_lizhen",
				trigger: { global: "damageBegin4" },
				popup: false,
				filter(event, player) {
					if (!event.player?.isIn() || event.player.isLinked()) return false;
					if (!event.notLink()) return false;
					const meta = event.card?.storage?.threed_lizhen;
					if (!meta || meta.userId !== player.playerid) return false;
					const useEvt = event.getParent("useCard", true);
					if (!useEvt || useEvt.name !== "useCard" || !useEvt.targets?.includes(event.player)) return false;
					return true;
				},
				async cost(event, trigger, player) {
					const target = trigger.player;
					const meta = trigger.card.storage.threed_lizhen;
					const kindDesc =
						meta.kind === "suit"
							? `花色（${get.translation(meta.suit)}）`
							: meta.kind === "type"
								? `类别（${get.translation(meta.type)}）`
								: `点数（${get.strNumber(meta.number) || meta.number}）`;
					const result = await target
						.chooseBool(
							`${get.translation(player)}的【励镇】：是否横置武将牌并令其展示所有手牌？`,
							`若其手牌中包含${kindDesc}相同的牌，防止此伤害；否则其可重铸任意张牌`
						)
						.set("yanyu", player)
						.set("metaKind", meta.kind)
						.set("metaType", meta.type)
						.set("ai", () => {
							const evt = get.event();
							const trig = evt.getTrigger();
							const t = trig.player;
							const yanyu = evt.yanyu;
							const dmgEff = get.damageEffect(t, trig.source, t, trig.nature);
							if (dmgEff >= 0) return false;
							const handCount = yanyu.countCards("h");
							if (handCount === 0) return false;
							if (t.hp <= trig.num) return true;
							const isElem = trig.nature === "fire" || trig.nature === "thunder";
							if (isElem) {
								const allyLinks = game.countPlayer((p) => p !== t && p.isLinked() && get.attitude(t, p) > 0);
								const enemyLinks = game.countPlayer((p) => p !== t && p.isLinked() && get.attitude(t, p) < 0);
								if (allyLinks > enemyLinks && handCount <= (evt.metaKind === "number" ? 4 : 2)) {
									return false;
								}
							}
							if (evt.metaKind === "number") {
								return handCount >= 4 || (t.hp <= 2 && handCount >= 2);
							}
							if (evt.metaKind === "type") {
								return (evt.metaType === "basic" && handCount >= 1) || handCount >= 2 || (t.hp <= 2 && handCount >= 1);
							}
							return handCount >= 2 || (t.hp <= 2 && handCount >= 1);
						})
						.forResult();
					event.result = {
						bool: !!result?.bool,
						targets: [target],
					};
				},
				async content(event, trigger, player) {
					const target = trigger.player;
					const meta = trigger.card.storage.threed_lizhen;
					player.logSkill("threed_lizhen", target);
					await target.link(true);

					const hs = player.getCards("h");
					if (hs.length) {
						await player.showHandcards(`${get.translation(player)}的【励镇】手牌`);
					}

					const matched = hs.some((c) => {
						if (meta.kind === "suit") return get.suit(c, player) === meta.suit;
						if (meta.kind === "type") return get.type2(c, player) === meta.type;
						return get.number(c, player) === meta.number;
					});

					if (matched) {
						trigger.cancel();
					} else if (player.isIn()) {
						const maxRecast = player.countCards("he", (c) => player.canRecast(c));
						if (maxRecast > 0) {
							const res = await player
								.chooseCard("励镇：是否重铸任意张牌？", "he", [1, maxRecast], (card, player2) =>
									player2.canRecast(card)
								)
								.set("ai", (card) => {
									const me = get.player();
									if (get.name(card, me) === "du") return 10;
									if (get.position(card) === "e") {
										const ev = get.equipValue(card, me);
										return ev < 4.5 ? 5 - ev : 0;
									}
									return 5.5 - get.useful(card, me);
								})
								.forResult();
							if (res?.bool && res.cards?.length) {
								await player.recast(res.cards);
							}
						}
					}
				},
			},
		},
	},

	// ===== 来自 threed_14j_g3.js 的技能 =====
	// ============================================================================
	// 3D14J005 李娥（吴 3/3）
	// ============================================================================
	threed_yeshen: {
		audio: 2,
		trigger: { global: "phaseJieshuBegin" },
		mark: true,
		marktext: "冶",
		init(player) {
			if (typeof player.storage.threed_yeshen !== "number") {
				player.storage.threed_yeshen = 3;
			}
			player.markSkill("threed_yeshen");
		},
		onremove: true,
		intro: {
			name: "冶身",
			markcount(storage) {
				return typeof storage === "number" ? storage : 3;
			},
			content(storage) {
				const num = typeof storage === "number" ? storage : 3;
				return `下次发动“冶身”亮出牌堆底${get.cnNumber(num)}张牌`;
			},
		},
		filter(event, player) {
			if (!player.isIn() || !event.player?.isIn()) return false;
			const num = typeof player.storage.threed_yeshen === "number" ? player.storage.threed_yeshen : 3;
			return num > 0 && ui.cardPile.childNodes.length + ui.discardPile.childNodes.length > 0;
		},
		logTarget: "player",
		async cost(event, trigger, player) {
			const num = typeof player.storage.threed_yeshen === "number" ? player.storage.threed_yeshen : 3;
			event.result = await player
				.chooseBool(get.prompt(event.skill, trigger.player), `亮出牌堆底${get.cnNumber(num)}张牌`)
				.set("ai", () => {
					const { player: me } = get.event();
					const target = get.event().getTrigger().player;
					const att = get.attitude(me, target);
					if (att <= 0) return false;
					const curNum = typeof me.storage.threed_yeshen === "number" ? me.storage.threed_yeshen : 3;
					const dmgEff = get.damageEffect(me, me, me, "fire");
					if (dmgEff >= 0) return true;
					const effectiveHp = me.hp + me.hujia;
					const alliedLinks = me.isLinked()
						? game.countPlayer((p) => p !== me && p.isLinked() && get.attitude(me, p) > 0)
						: 0;
					if (curNum <= 1) {
						if (effectiveHp <= 1 && !me.hasSkillTag("nodie")) return false;
						if (alliedLinks > 0 && dmgEff < 0) return false;
						return effectiveHp >= 3 || (target === me && me.countCards("h") <= 1 && effectiveHp >= 2);
					}
					if (curNum === 2 && effectiveHp <= 1 && !me.hasSkillTag("nodie")) return false;
					return true;
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const num = typeof player.storage.threed_yeshen === "number" ? player.storage.threed_yeshen : 3;
			const target = trigger.player;
			const cards = get.bottomCards(num);
			if (!cards.length) return;
			await game.cardsGotoOrdering(cards);
			await player.showCards(cards, `${get.translation(player)}发动了【冶身】`, true);
			const blackCards = cards.filter((card) => get.color(card, false) === "black");
			if (blackCards.length && target.isIn()) {
				let chosen = blackCards[0];
				let done = false;
				while (!done) {
					if (blackCards.length > 1) {
						const pickRes = await target
							.chooseCardButton(true, "冶身：选择其中一张黑色牌当【铁索连环】使用或重铸", cards)
							.set("filterButton", (button) => get.event().blackCards.includes(button.link))
							.set("blackCards", blackCards)
							.set("nextTarget", target.next)
							.set("ai", (button) => {
								const me = get.player();
								const nextP = get.event().nextTarget;
								const c = button.link;
								const tiesuoC = get.autoViewAs({ name: "tiesuo" }, [c]);
								const useEffs = game
									.filterPlayer((p) => me.canUse(tiesuoC, p))
									.map((p) => get.effect(p, tiesuoC, me, me))
									.filter((e) => e > 0)
									.sort((a, b) => b - a)
									.slice(0, get.cardNameLength(c, me));
								const tiesuoScore = useEffs.reduce((a, b) => a + b, 0);
								const selfScore = Math.max(4, tiesuoScore + 2);
								let topBias = 0;
								if (nextP && nextP.isIn()) {
									const nAtt = get.attitude(me, nextP);
									const nVal = get.value(c, nextP);
									topBias = nAtt < 0 ? nVal * 0.8 : -nVal * 0.8;
								}
								return selfScore + topBias;
							})
							.forResult();
						if (pickRes?.links?.length) {
							chosen = pickRes.links[0];
						}
					}
					const tiesuoCard = get.autoViewAs({ name: "tiesuo" }, [chosen]);
					// 「转换底牌」= 被转化当【铁索连环】的那张黑色牌，额定目标数取**它**的牌名字数，
					// 而不是【铁索连环】自身的字数（铁索连环4字是旧实现，与正确描述不符）
					const nameLen = get.cardNameLength(chosen, target);
					const canUse =
						lib.filter.cardEnabled(tiesuoCard, target) &&
						game.hasPlayer((current) => target.canUse(tiesuoCard, current));
					let action = "重铸";
					if (canUse) {
						const ctrlRes = await target
							.chooseControl("使用【铁索连环】", "重铸")
							.set("prompt", `冶身：将${get.translation(chosen)}当额定目标数为${get.cnNumber(nameLen)}的【铁索连环】使用或重铸`)
							.set("tiesuoCard", tiesuoCard)
							.set("nameLen", nameLen)
							.set("ai", () => {
								const { player: me, tiesuoCard: card2 } = get.event();
								const bestEffects = game
									.filterPlayer((p) => me.canUse(card2, p))
									.map((p) => get.effect(p, card2, me, me))
									.filter((eff) => eff > 0)
									.sort((a, b) => b - a)
									.slice(0, get.event().nameLen);
								const sum = bestEffects.reduce((a, b) => a + b, 0);
								return sum > 1.5 ? "使用【铁索连环】" : "重铸";
							})
							.forResult();
						action = ctrlRes?.control || "重铸";
					}
					if (action === "使用【铁索连环】") {
						const maxTarget = nameLen;
						const useRes = await target
							.chooseUseTarget({
								card: tiesuoCard,
								cards: [chosen],
								selectTarget: [1, maxTarget],
								forced: false,
								addCount: false,
								prompt: `冶身：选择至多${get.cnNumber(maxTarget)}名目标，将${get.translation(chosen)}当【铁索连环】使用`,
							})
							.forResult();
						if (useRes?.bool) {
							done = true;
						} else if (!target.isMine() && !target.isOnline()) {
							await target.recast([chosen]);
							done = true;
						}
					} else {
						await target.recast([chosen]);
						done = true;
					}
				}
				const nextNum = num - 1;
				player.storage.threed_yeshen = nextNum;
				player.markSkill("threed_yeshen");
				game.log(player, "的", "#g【冶身】", `亮出牌数减至${nextNum}`);
				const rest = cards.filter((card) => card !== chosen && !["h", "e", "j", "d", "s"].includes(get.position(card, true)));
				if (rest.length) {
					await game.cardsGotoPile(rest.slice().reverse(), "insert");
					game.log(player, "将", rest, "置于牌堆顶");
				}
				if (nextNum <= 0) {
					player.storage.threed_yeshen = 3;
					player.markSkill("threed_yeshen");
					game.log(player, "复原了", "#g【冶身】");
					if (player.isIn()) {
						await player.damage(1, "fire", player);
					}
				}
			} else {
				player.storage.threed_yeshen = 3;
				player.markSkill("threed_yeshen");
				game.log(player, "复原了", "#g【冶身】");
				if (player.isIn()) {
					await player.damage(1, "fire", player);
				}
			}
		},
	},
	threed_qiaoduan: {
		audio: 2,
		trigger: { global: "linkAfter" },
		group: ["threed_qiaoduan_record"],
		filter(event, player) {
			if (!player.isIn() || !event.player) return false;
			const isLinked = event.player.isLinked();
			const hasBefore = game
				.getGlobalHistory("everything")
				.some((evt) => evt !== event && evt.name === "link" && evt._threed_qiaoduan_linkState === isLinked);
			if (hasBefore) return false;
			const x = game.countPlayer((current) => current.isLinked());
			if (isLinked) {
				return x > 0 && player.countCards("he") >= x && game.hasPlayer((current) => current.isDamaged());
			}
			return x > 0;
		},
		async cost(event, trigger, player) {
			const isLinked = trigger.player.isLinked();
			const x = game.countPlayer((current) => current.isLinked());
			if (x <= 0) return;
			if (isLinked) {
				const cardRes = await player
					.chooseCard("he", x, `巧锻：是否将${get.cnNumber(x)}张牌置于牌堆底，令一名角色回复1点体力？`)
					.set("recoverX", x)
					.set("ai", (card) => {
						const { player: me, recoverX } = get.event();
						const bestHeal = game
							.filterPlayer((p) => p.isDamaged() && get.recoverEffect(p, me, me) > 0)
							.sort((a, b) => get.recoverEffect(b, me, me) - get.recoverEffect(a, me, me))[0];
						if (!bestHeal) return 0;
						const urgency = bestHeal.hp <= 1 ? 8 : 5.5;
						if (recoverX > 2 && bestHeal.hp > 1) return 0;
						return urgency - get.value(card, me);
					})
					.forResult();
				if (!cardRes?.bool || cardRes.cards?.length !== x) return;
				const targetRes = await player
					.chooseTarget(
						"巧锻：令一名角色回复1点体力",
						(card, player2, target) => target.isIn() && target.isDamaged()
					)
					.set("ai", (target) => get.recoverEffect(target, get.player(), get.player()))
					.forResult();
				if (!targetRes?.bool || !targetRes.targets?.length) return;
				event.result = {
					bool: true,
					cards: cardRes.cards,
					targets: targetRes.targets,
					cost_data: { mode: "link" },
				};
			} else {
				const targetRes = await player
					.chooseTarget(
						get.prompt(event.skill),
						`令至多${get.cnNumber(x)}名角色各摸一张牌`,
						[1, x]
					)
					.set("ai", (target) => get.effect(target, { name: "draw" }, get.player(), get.player()))
					.forResult();
				if (!targetRes?.bool || !targetRes.targets?.length) return;
				event.result = {
					bool: true,
					targets: targetRes.targets,
					cost_data: { mode: "unlink" },
				};
			}
		},
		async content(event, trigger, player) {
			const mode = event.cost_data?.mode;
			if (mode === "link") {
				const cards = event.cards || [];
				const target = event.targets?.[0];
				if (cards.length) {
					player.$throw(cards.length);
					game.log(player, "将", get.cnNumber(cards.length) + "张牌置于牌堆底");
					await player.lose(cards, ui.cardPile);
					game.updateRoundNumber();
				}
				if (target?.isIn() && target.isDamaged()) {
					await target.recover(player);
				}
			} else if (mode === "unlink") {
				const targets = (event.targets || []).filter((t) => t.isIn()).sortBySeat();
				if (targets.length) {
					await game.doAsyncInOrder(targets, async (target) => {
						if (target.isIn()) await target.draw();
					});
				}
			}
		},
		subSkill: {
			record: {
				charlotte: true,
				forced: true,
				silent: true,
				popup: false,
				lastDo: true,
				trigger: { global: "linkAfter" },
				filter(event) {
					return event._threed_qiaoduan_linkState === undefined;
				},
				async content(event, trigger) {
					trigger._threed_qiaoduan_linkState = Boolean(trigger.player?.isLinked());
				},
			},
		},
	},

	// ============================================================================
	// 3D14J006 张承（吴 3/3）
	// ============================================================================
	threed_juxian: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			if (!player.countCards("he")) return false;
			const used = player.getStorage("threed_juxian_used");
			const can1 = !used.includes("1");
			const can2 = !used.includes("2") && game.hasPlayer((p) => p !== player && p.isIn());
			return can1 || can2;
		},
		async content(event, trigger, player) {
			// 选项 / 展示 / 置于 / 获得另一区域 / 颜色不同发动另一项——全部在 Execute 内
			// （选项与记账耦合：只有选定要发动的项才 markAuto，取消不记账）。
			await lib.threedJuxianExecute(player);
		},
		ai: {
			order: 7,
			result: { player: 1 },
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove: true,
				marktext: "贤",
				intro: {
					name: "聚贤",
					content: "本阶段已发动第$项",
				},
			},
		},
	},
	threed_jungui: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.isIn() && game.hasPlayer((current) => current.isIn());
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(
					get.prompt(event.skill),
					"令一名角色摸两张牌且展示所有手牌，其再弃置其中花色不同的牌各一张"
				)
				.set("ai", (target) => lib.threedJunguiScoreTarget(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			await target.draw(2);
			if (!target.isIn()) return;
			const hs = target.getCards("h");
			if (!hs.length) return;
			await target.showHandcards(`${get.translation(target)}展示了所有手牌`);
			if (!target.isIn()) return;
			const usedSuits = lib.threedJunguiUsedSuits(player);
			const discardableSuits = [];
			for (const card of target.getCards("h")) {
				if (!lib.filter.cardDiscardable(card, target)) continue;
				const suit = get.suit(card, target);
				if (lib.suit.includes(suit) && !discardableSuits.includes(suit)) {
					discardableSuits.push(suit);
				}
			}
			let discardedCards = [];
			if (discardableSuits.length) {
				const discardRes = await target
					.chooseToDiscard(
						"h",
						true,
						discardableSuits.length,
						(card, player2) => {
							if (!lib.filter.cardDiscardable(card, player2)) return false;
							const suit = get.suit(card, player2);
							if (!lib.suit.includes(suit)) return false;
							return !(ui.selected.cards || []).some((selected) => get.suit(selected, player2) === suit);
						},
						`隽轨：请弃置花色不同的手牌各一张（共${get.cnNumber(discardableSuits.length)}张）`
					)
					.set("complexCard", true)
					.set("usedSuits", usedSuits)
					.set("hostPlayer", player)
					.set("ai", (card) => {
						const ev = get.event();
						const me = ev.player;
						const host = ev.hostPlayer;
						const suits = ev.usedSuits || [];
						let val = 10 - get.value(card, me);
						if (host && get.attitude(me, host) > 0 && suits.includes(get.suit(card, me))) {
							val += 4;
						}
						return val;
					})
					.forResult();
				discardedCards = (discardRes?.cards || []).filter((card) => get.position(card, true) === "d");
			}
			const matchingCards = discardedCards.filter((card) => usedSuits.includes(get.suit(card, false)));
			if (player.isIn() && target.isIn() && matchingCards.length) {
				const reclaimRes = await player
					.chooseCardButton(
						`隽轨：是否令${get.translation(target)}收回其中与你此回合内使用过牌花色相同的任意张牌？`,
						matchingCards,
						[1, matchingCards.length]
					)
					.set("target", target)
					.set("ai", (button) => {
						const { player: me, target: t } = get.event();
						if (get.attitude(me, t) > 0) return get.value(button.link, t);
						return button.link?.name === "du" ? 5 : -1;
					})
					.forResult();
				if (reclaimRes?.bool && reclaimRes.links?.length && target.isIn()) {
					await target.gain(reclaimRes.links, "gain2");
				}
			}
		},
	},

	// ===== 来自 threed_14j_g4.js 的技能 =====
	// ==================== 3D14J007 鲍信：【先觉】 ====================
	// 七问拆解：
	//   谁   = 鲍信自己。
	//   何时 = ① 跳过除准备阶段外的所有额定阶段 → phaseJudgeBefore / phaseDrawBefore /
	//             phaseUseBefore / phaseDiscardBefore / phaseJieshuBefore；
	//          ② 准备阶段 → phaseZhunbeiBegin。
	//   条件 = ① 跳过分支仅限额定阶段（!event._extraPhaseReason && parent === phase），
	//             不得跳过自身或他人插入的额外阶段；
	//          ② 准备阶段分支为锁定技，无额外条件（若牌堆+弃牌堆为空则不执行）。
	//   代价 = 无（锁定技）。
	//   效果 = 观看牌堆顶 5+已损失体力值 张牌（移入处理区 ordering 以免期间摸牌抽走余牌），循环选择使用其中任意张
	//          （chooseUseTarget(true, card, false)，不计入次数）；剩下的牌**获得**（用户定稿，原放回牌堆顶）；
	//          统计这些牌中造成伤害的牌数 X（0~5）——按累加阈值结算：达到1执行判定、达到2再执行摸牌、
	//          达到3再执行出牌、达到4再执行弃牌、达到5再执行结束（即取额定次序的前 X 个），
	//          依次于准备阶段之后恢复执行（描述定稿：「按额定次序依次执行准备阶段之后X个被跳过的阶段」
	//          ——机制上以带 reason 的额外阶段插入实现，行为等价于恢复被跳过的额定阶段，且不会被
	//          skip 子技再次跳过）。
	//   持续 = 当回合依次执行插入的额外阶段。
	//   边界 = ① 观看期间用【无中生有】摸牌不会摸到其余正在观看的牌，未使用的牌结束后放回牌堆顶；
	//          ② 一张 AOE/酒杀造成多次/多点伤害仍只算 1 张造成伤害的牌；
	//          ③ 鲍信死亡后停止后续使用与阶段插入。
	threed_xianjue: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "phaseZhunbeiBegin" },
		group: ["threed_xianjue_skip"],
		async content(event, trigger, player) {
			// 观看牌数 = 5 + 已损失体力值（用户定稿）
			const cards = get.cards(5 + Math.max(0, player.getDamagedHp()));
			if (!cards.length) return;
			await game.cardsGotoOrdering(cards);
			game.log(player, "观看了牌堆顶的", get.cnNumber(cards.length), "张牌");
			const usedCards = [];
			while (player.isIn() && cards.some((c) => get.position(c, true) === "o" && player.hasUseTarget(c, null, false))) {
				const dmgUsed = usedCards.filter((c) => get.is.damageCard(c)).length;
				const otherDmgInPool = cards.filter((c) => get.position(c, true) === "o" && get.is.damageCard(c)).length;
				const result = await player
					.chooseButton(["先觉：是否使用其中的一张牌？", cards])
					.set("dmgUsed", dmgUsed)
					.set("otherDmgInPool", otherDmgInPool)
					.set("filterButton", (button) => {
						const me = _status.event.player;
						return get.position(button.link, true) === "o" && me.hasUseTarget(button.link, null, false);
					})
					.set("ai", (button) => {
						const me = _status.event.player;
						const evt = _status.event;
						const card = button.link;
						const val = me.getUseValue(card, null, false);
						if (val <= 0) return 0;
						let score = get.order(card, me) + val / 5;
						if (get.is.damageCard(card)) {
							if ((evt.dmgUsed || 0) < 3) score += 4;
							if ((evt.dmgUsed || 0) === 0 && me.countCards("j") > 0 && (evt.otherDmgInPool || 0) <= 1 && val <= 3) {
								score -= 3;
							}
						}
						return score;
					})
					.forResult();
				if (!result?.bool || !result.links?.length) {
					break;
				}
				const card = result.links[0];
				cards.remove(card);
				usedCards.push(card);
				player.$gain2(card, false);
				await game.delayx();
				await player.chooseUseTarget(true, card, false);
			}
			// 剩下的牌：获得（用户定稿；原来放回牌堆顶）
			const remain = cards.filter((c) => get.position(c, true) === "o");
			if (remain.length && player.isIn()) {
				await player.gain(remain, "gain2");
				game.log(player, "获得了", remain);
			}
			if (!player.isIn()) return;
			const dmgCount = lib.threedXianjueDamageCount(event, usedCards);
			if (dmgCount > 0) {
				const extraPhases = ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"].slice(0, dmgCount);
				lib.threedInsertExtraPhases(trigger, extraPhases, "threed_xianjue");
			}
		},
		subSkill: {
			skip: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: {
					player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore", "phaseJieshuBefore"],
				},
				filter(event) {
					return lib.threedIsRatedPhase(event);
				},
				async content(event, trigger) {
					trigger.cancel();
				},
			},
		},
	},

	// ==================== 3D14J008 袁熙：【纨纨】 ====================
	// 七问拆解：
	//   谁   = 袁熙自己。
	//   何时 = 额定摸牌阶段 → phaseDrawBefore。
	//   条件 = lib.threedIsRatedPhase(event)（非额外阶段）且至少有 1 张可重铸的牌。
	//   代价 = 跳过额定摸牌阶段，重铸 1 张牌，然后重铸 1 张牌（cost 中选第 1 张，可取消）。
	//   效果 = 若两张牌颜色相同（red/black 且非 none），视为使用【以逸待劳】（有合法目标时），
	//          然后于本阶段后插入 1 个额外的摸牌阶段（phaseDraw|threed_wanwan）。
	//   持续 = 即时 / 当回合额外阶段。
	//   边界 = ① 重铸第 1 张后摸的牌可用于第 2 次重铸；若第 2 次时已无可重铸牌则跳过第 2 次且不满足同色；
	//          ② 额外摸牌阶段带 _extraPhaseReason = "threed_wanwan"，不会被【纨纨】再次改写；
	//          ③ 在重铸前快照牌的颜色，避免进入弃牌堆后失去装备/技能改色信息。
	threed_wanwan: {
		audio: 2,
		trigger: { player: "phaseDrawBefore" },
		filter(event, player) {
			if (!lib.threedIsRatedPhase(event)) return false;
			return player.countCards("he", (card) => player.canRecast(card)) > 0;
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseCard("he", get.prompt("threed_wanwan"), "改为重铸一张牌，然后重铸一张牌", (card, player2) => player2.canRecast(card))
				.set("ai", (card) => {
					const me = get.player();
					const val = get.value(card, me);
					if (val >= 8) return -1;
					const color = get.color(card, me);
					const hasPair =
						color &&
						color !== "none" &&
						me.countCards("he", (c) => c !== card && me.canRecast(c) && get.color(c, me) === color && get.value(c, me) < 8) > 0;
					if (!hasPair) return -1;
					return 8 - val;
				})
				.forResult();
			if (!result?.bool || !result.cards?.length) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cards: result.cards.slice(0) };
		},
		async content(event, trigger, player) {
			const card1 = event.cards?.[0];
			if (!card1) return;
			trigger.cancel();
			const color1 = get.color(card1, player);
			await player.recast([card1]);
			if (!player.isIn()) return;
			let color2 = null;
			if (player.countCards("he", (card) => player.canRecast(card)) > 0) {
				const res2 = await player
					.chooseCard("he", true, "纨纨：请重铸第二张牌", (card, player2) => player2.canRecast(card))
					.set("color1", color1)
					.set("ai", (card) => {
						const me = get.player();
						const firstColor = get.event().color1;
						let score = 6 - get.value(card, me);
						if (firstColor && firstColor !== "none" && get.color(card, me) === firstColor) {
							score += 14;
						}
						return score;
					})
					.forResult();
				const card2 = res2?.cards?.[0];
				if (card2) {
					color2 = get.color(card2, player);
					await player.recast([card2]);
				}
			}
			if (player.isIn() && color1 && color1 !== "none" && color1 === color2) {
				const yiyi = { name: "yiyi", isCard: true };
				if (lib.card.yiyi && player.hasUseTarget(yiyi, null, false)) {
					await player.chooseUseTarget(yiyi, "纨纨：请选择【以逸待劳】的目标", true, false);
				}
				if (player.isIn()) {
					lib.threedInsertExtraPhases(trigger, ["phaseDraw"], "threed_wanwan");
				}
			}
		},
	},

	// ==================== 3D14J008 袁熙：【然然】 ====================
	// 七问拆解：
	//   谁   = 袁熙自己。
	//   何时 = 额定出牌阶段 → phaseUseBefore。
	//   条件 = lib.threedIsRatedPhase(event)（非额外阶段）且当前有可使用的牌（实体手牌/木牛或可用转化技）。
	//   代价 = 跳过额定出牌阶段，使用 1 张牌，然后使用 1 张牌（cost 中以 chooseToUse({ chooseonly: true }) 选第 1 张，可取消）。
	//   效果 = 若两张牌类别相同（get.type2：basic / trick / equip，含延时锦囊归入 trick），
	//          视为使用【逐近弃远】（有合法目标时），然后于本阶段后插入 1 个额外的出牌阶段（phaseUse|threed_ranran）。
	//   持续 = 即时 / 当回合额外阶段。
	//   边界 = ① 在 useResult 执行前快照 get.type2；
	//          ② 第 2 次使用前若存在可用实体牌则强制使用，否则仅保留非强制防宽口径转化技卡死；
	//          ③ 额外出牌阶段带 _extraPhaseReason = "threed_ranran"，不会被【然然】再次改写；
	//             phaseUse 第 0 步会照常重置 stat.card/skill 的 phaseUse 次数。
	threed_ranran: {
		audio: 2,
		trigger: { player: "phaseUseBefore" },
		filter(event, player) {
			if (!lib.threedIsRatedPhase(event)) return false;
			if (player.hasCard((card) => player.hasUseTarget(card), "hs")) return true;
			return lib.inpile.some((name) => player.hasUsableCard(name, "use"));
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseToUse({
					prompt: get.prompt("threed_ranran"),
					prompt2: "改为使用一张牌，然后使用一张牌",
					chooseonly: true,
					ai1(card) {
						const me = get.player();
						const baseOrder = get.cacheOrder(card);
						if (!card || baseOrder <= 0) return baseOrder;
						const type = get.type2(card, me);
						const isSha = get.name(card, me) === "sha";
						const shaLimitLeft = isSha ? me.getCardUsable("sha", true) : 1;
						const hasSameType = me.hasCard((c) => {
							if (c === card || get.type2(c, me) !== type) return false;
							if (!me.hasUseTarget(c) || get.cacheOrder(c) <= 0) return false;
							if (isSha && get.name(c, me) === "sha" && shaLimitLeft <= 1) return false;
							return true;
						}, "hs");
						if (hasSameType) return baseOrder + 6;
						const otherUsable = me.countCards(
							"hs",
							(c) => c !== card && me.hasUseTarget(c) && get.cacheOrder(c) > 0
						);
						return otherUsable <= 1 ? baseOrder : 0;
					},
				})
				.forResult();
			const picked = result?.cost_data?.result || result;
			if (!result?.bool || (!picked?.card && !picked?.cards?.length)) {
				event.result = { bool: false };
				return;
			}
			event.result = {
				bool: true,
				cost_data: {
					use1: {
						card: picked.card,
						cards: (picked.cards || []).slice(0),
						targets: (picked.targets || []).slice(0),
						skill: picked.skill,
						_sendskill: picked._sendskill,
					},
				},
			};
		},
		async content(event, trigger, player) {
			const use1 = event.cost_data?.use1;
			if (!use1) return;
			trigger.cancel();
			const cardObj1 = use1.card || use1.cards?.[0];
			const type1 = cardObj1 ? get.type2(cardObj1, player) : null;
			const useEvt1 = player.useResult(use1, event);
			if (useEvt1) await useEvt1;
			if (!player.isIn()) return;
			let type2 = null;
			const hasPhysical2 = player.hasCard((card) => player.hasUseTarget(card), "hs");
			const hasSkill2 = lib.inpile.some((name) => player.hasUsableCard(name, "use"));
			if (hasPhysical2 || hasSkill2) {
				const res2 = await player
					.chooseToUse({
						prompt: "然然：请使用第二张牌",
						chooseonly: true,
						forced: hasPhysical2,
						type1,
						ai1(card) {
							const me = get.player();
							const baseOrder = get.cacheOrder(card);
							if (!card) return 0;
							const t1 = get.event().type1;
							if (t1 && get.type2(card, me) === t1 && baseOrder > 0) {
								return baseOrder + 20;
							}
							return baseOrder;
						},
					})
					.forResult();
				const picked2 = res2?.cost_data?.result || res2;
				if (res2?.bool && (picked2?.card || picked2?.cards?.length)) {
					const use2 = {
						card: picked2.card,
						cards: (picked2.cards || []).slice(0),
						targets: (picked2.targets || []).slice(0),
						skill: picked2.skill,
						_sendskill: picked2._sendskill,
					};
					const cardObj2 = use2.card || use2.cards?.[0];
					type2 = cardObj2 ? get.type2(cardObj2, player) : null;
					const useEvt2 = player.useResult(use2, event);
					if (useEvt2) await useEvt2;
				}
			}
			if (player.isIn() && type1 && type1 === type2) {
				const zj = { name: "zhujinqiyuan", isCard: true };
				if (lib.card.zhujinqiyuan && player.hasUseTarget(zj, null, false)) {
					await player.chooseUseTarget(zj, "然然：请选择【逐近弃远】的目标", true, false);
				}
				if (player.isIn()) {
					lib.threedInsertExtraPhases(trigger, ["phaseUse"], "threed_ranran");
				}
			}
		},
	},

	// ==================== 3D14J008 袁熙：【凛凛】 ====================
	// 七问拆解：
	//   谁   = 袁熙自己。
	//   何时 = 额定弃牌阶段 → phaseDiscardBefore（先于 phaseDiscard 步 0 的 needsToDiscard 检查，
	//          故即使无需弃牌也能在额定弃牌阶段发动）。
	//   条件 = lib.threedIsRatedPhase(event)（非额外阶段）且有可弃置的牌（he）。
	//   代价 = 跳过额定弃牌阶段，弃置 1 张牌，然后弃置 1 张牌（cost 中选第 1 张，可取消）。
	//   效果 = 若两张牌花色相同，视为使用【万箭齐发】（有合法目标时），
	//          然后于本阶段后插入 1 个额外的弃牌阶段（phaseDiscard|threed_linlin）。
	//   持续 = 即时 / 当回合额外阶段。
	//   边界 = ① 两步均以 chooseonly 选牌并在 discard 前快照 get.suit(card, player)；
	//          ② 若第 1 张弃置后已无可弃置牌，则不进行第 2 次弃置且不触发同花色后续；
	//          ③ 额外弃牌阶段带 _extraPhaseReason = "threed_linlin"，不会被【凛凛】再次改写。
	threed_linlin: {
		audio: 2,
		trigger: { player: "phaseDiscardBefore" },
		filter(event, player) {
			if (!lib.threedIsRatedPhase(event)) return false;
			return player.countDiscardableCards(player, "he") > 0;
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseToDiscard("he", get.prompt("threed_linlin"), "改为弃置一张牌，然后弃置一张牌", "chooseonly")
				.set("ai", (card) => {
					const me = get.player();
					const suit = get.suit(card, me);
					const hasPair =
						suit &&
						suit !== "none" &&
						me.countCards("he", (c) => c !== card && lib.filter.cardDiscardable(c, me) && get.suit(c, me) === suit) > 0;
					const wanjianEff = lib.card.wanjian
						? game
								.filterPlayer((cur) => cur !== me)
								.reduce((sum, cur) => sum + get.effect(cur, { name: "wanjian", isCard: true }, me, me), 0)
						: 0;
					const netSave = Math.max(0, me.needsToDiscard() - 2) * 2.5;
					const val = get.value(card, me);
					if (hasPair && wanjianEff + netSave > 2.5) {
						return 9 - val;
					}
					if (!hasPair && me.needsToDiscard() > 2 && me.countDiscardableCards(me, "he") >= 2) {
						return 7 - val;
					}
					return -1;
				})
				.forResult();
			if (!result?.bool || !result.cards?.length) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, cards: result.cards.slice(0) };
		},
		async content(event, trigger, player) {
			const card1 = event.cards?.[0];
			if (!card1) return;
			trigger.cancel();
			const suit1 = get.suit(card1, player);
			await player.discard([card1]);
			if (!player.isIn()) return;
			let suit2 = null;
			if (player.countDiscardableCards(player, "he") > 0) {
				const res2 = await player
					.chooseToDiscard("he", true, "凛凛：请弃置第二张牌", "chooseonly")
					.set("suit1", suit1)
					.set("ai", (card) => {
						const me = get.player();
						const firstSuit = get.event().suit1;
						const suit = get.suit(card, me);
						const wanjianEff = lib.card.wanjian
							? game
									.filterPlayer((cur) => cur !== me)
									.reduce((sum, cur) => sum + get.effect(cur, { name: "wanjian", isCard: true }, me, me), 0)
							: 0;
						let score = 6 - get.value(card, me);
						if (firstSuit && firstSuit !== "none" && suit === firstSuit) {
							if (wanjianEff > 0) score += Math.min(18, wanjianEff * 1.5 + 3);
							else if (wanjianEff < -1) score -= Math.min(16, -wanjianEff * 1.5);
						}
						return score;
					})
					.forResult();
				const card2 = res2?.cards?.[0];
				if (card2) {
					suit2 = get.suit(card2, player);
					await player.discard([card2]);
				}
			}
			if (player.isIn() && suit1 && suit1 !== "none" && suit1 === suit2) {
				const wanjian = { name: "wanjian", isCard: true };
				if (lib.card.wanjian && player.hasUseTarget(wanjian, null, false)) {
					await player.chooseUseTarget(wanjian, "凛凛：请选择【万箭齐发】的目标", true, false);
				}
				if (player.isIn()) {
					lib.threedInsertExtraPhases(trigger, ["phaseDiscard"], "threed_linlin");
				}
			}
		},
	},

	// ===== 来自 threed_14j_g5.js 的技能 =====
	threed_jifa: {
		audio: 2,
		trigger: {
			global: ["phaseJudgeBegin", "phaseDrawBegin", "phaseUseBegin", "phaseDiscardBegin"],
		},
		logTarget: "player",
		filter(event, player, name) {
			const branch = lib.threedJifaBranch(name);
			if (!branch) return false;
			const target = event.player;
			if (!target || !target.isIn() || target.countCards("h") <= 0) return false;
			const used = player.getStorage("threed_jifa_used");
			if (used.includes(branch.key)) return false;
			return Boolean(branch.cond(target));
		},
		async cost(event, trigger, player) {
			const branch = lib.threedJifaBranch(event.triggername);
			const target = trigger.player;
			if (!branch || !target?.isIn()) {
				event.result = { bool: false };
				return;
			}
			const result = await player
				.chooseBool(
					get.prompt("threed_jifa", target),
					`观看${get.translation(target)}的手牌并选择其中一张牌，将之${branch.action}`
				)
				.set("ai", () => lib.threedJifaShouldActivate(get.player(), get.event().target, get.event().branchKey))
				.set("target", target)
				.set("branchKey", branch.key)
				.forResult();
			event.result = {
				bool: Boolean(result?.bool),
				targets: result?.bool ? [target] : [],
			};
		},
		async content(event, trigger, player) {
			const branch = lib.threedJifaBranch(event.triggername);
			const target = trigger.player;
			if (!branch) return;
			player.addTempSkill("threed_jifa_used", "roundStart");
			player.markAuto("threed_jifa_used", [branch.key]);
			if (!target?.isIn() || !target.countCards("h")) return;

			if (branch.key === "judge") {
				const pick = await player
					.choosePlayerCard(
						target,
						"h",
						"visible",
						true,
						`积阀：观看${get.translation(target)}的手牌，选择一张置于牌堆顶`
					)
					.set("ai", (button) => lib.threedJifaPickAi(get.player(), get.event().target, button.link, "judge"))
					.forResult();
				if (pick?.bool && pick.cards?.length) {
					const cards = pick.cards.slice(0);
					target.$throw(cards.length, 1000);
					await target.lose(cards, ui.cardPile, "insert");
					game.log(player, "将", target, "的一张手牌置于牌堆顶");
				}
				return;
			}

			if (branch.key === "draw") {
				const recastable = target.getCards("h", (card) => lib.filter.cardRecastable(card, target, target));
				if (!recastable.length) {
					await player.viewHandcards(target);
					return;
				}
				const pick = await player
					.choosePlayerCard(
						target,
						"h",
						"visible",
						true,
						`积阀：观看${get.translation(target)}的手牌，选择一张重铸`
					)
					.set("filterButton", (button) => lib.filter.cardRecastable(button.link, get.event().target, get.event().target))
					.set("ai", (button) => lib.threedJifaPickAi(get.player(), get.event().target, button.link, "draw"))
					.forResult();
				if (pick?.bool && pick.cards?.length) {
					await target.recast(pick.cards);
				}
				return;
			}

			if (branch.key === "use") {
				const usable = target.getCards("h", (card) => player.hasUseTarget(card, null, false));
				if (!usable.length) {
					await player.viewHandcards(target);
					return;
				}
				const pick = await player
					.choosePlayerCard(
						target,
						"h",
						"visible",
						false,
						`积阀：观看${get.translation(target)}的手牌，选择一张使用`
					)
					.set("filterButton", (button) => get.player().hasUseTarget(button.link, null, false))
					.set("ai", (button) => lib.threedJifaPickAi(get.player(), get.event().target, button.link, "use"))
					.forResult();
				if (pick?.bool && pick.cards?.length) {
					const card = pick.cards[0];
					if (player.hasUseTarget(card, null, false)) {
						await player.chooseUseTarget(card, false, false);
					}
				}
				return;
			}

			if (branch.key === "discard") {
				const discardable = target.getCards("h", (card) => lib.filter.cardDiscardable(card, target, "threed_jifa"));
				if (!discardable.length) {
					await player.viewHandcards(target);
					return;
				}
				const pick = await player
					.choosePlayerCard(
						target,
						"h",
						"visible",
						true,
						`积阀：观看${get.translation(target)}的手牌，选择一张弃置`
					)
					.set("filterButton", (button) => lib.filter.cardDiscardable(button.link, get.event().target, "threed_jifa"))
					.set("ai", (button) => lib.threedJifaPickAi(get.player(), get.event().target, button.link, "discard"))
					.forResult();
				if (pick?.bool && pick.cards?.length) {
					await target.discard(pick.cards, player);
				}
			}
		},
		subSkill: {
			used: {
				charlotte: true,
				marktext: "阀",
				onremove: true,
				intro: {
					name: "积阀（本轮已用）",
					markcount: (storage) => (Array.isArray(storage) ? storage.length : 0),
					content(storage) {
						const used = Array.isArray(storage) ? storage : [];
						if (!used.length) return "本轮尚未发动任何项";
						const labels = lib.threedJifaBranchList
							.filter((item) => used.includes(item.key))
							.map((item) => `${item.label}（${item.action}）`);
						return `本轮已发动：${labels.join("、")}`;
					},
				},
			},
		},
	},
	threed_leiye: {
		audio: 2,
		trigger: { player: "die" },
		forced: true,
		forceDie: true,
		filter(event, player) {
			return game.hasPlayer((current) => current !== player && current.isIn());
		},
		async content(event, trigger, player) {
			const result = await player
				.chooseTarget(
					"累业：令一名其他角色获得发动时机为其下个出牌阶段开始时的【乱武】",
					true,
					(card, player2, target) => target !== player2 && target.isIn()
				)
				.set("ai", (target) => lib.threedLeiyeTargetAi(get.player(), target))
				.forResult();
			if (!result?.bool || !result.targets?.length) return;
			const target = result.targets[0];
			if (!target?.isIn()) return;
			player.line(target, "green");
			target.addTempSkill("threed_leiye_luanwu", { player: ["phaseUseAfter", "phaseUseOmitted"] });
			game.log(target, "获得了", "#g【乱武】", "（于其下个出牌阶段开始时发动）");
		},
		subSkill: {
			luanwu: {
				name: "乱武",
				charlotte: true,
				mark: true,
				marktext: "乱",
				intro: {
					name: "乱武（累业）",
					content:
						"下个出牌阶段开始时，你可以令除你外的所有角色依次对距离最近的另一名角色使用一张【杀】或失去1点体力；若有除你外的角色于此结算中阵亡，你获得〖积阀〗。",
				},
				trigger: { player: "phaseUseBegin" },
				filter(event, player) {
					return game.hasPlayer((current) => current !== player && current.isIn());
				},
				async cost(event, trigger, player) {
					const result = await player
						.chooseBool(
							get.prompt(event.skill),
							"你可以令除你外的所有角色依次对距离最近的另一名角色使用一张【杀】，否则失去1点体力"
						)
						.set("ai", () => lib.threedLeiyeLuanwuShouldUse(get.player()))
						.forResult();
					event.result = { bool: Boolean(result?.bool) };
				},
				async content(event, trigger, player) {
					const targets = game.filterPlayer((current) => current !== player && current.isIn()).sortBySeat(player);
					player.line(targets, "green");
					for (const target of targets) {
						if (!target.isIn()) continue;
						const result = await target
							.chooseToUse(
								"乱武：使用一张【杀】或失去1点体力",
								function (card) {
									if (get.name(card) != "sha") return false;
									return lib.filter.filterCard.apply(this, arguments);
								},
								function (card, player2, target2) {
									if (player2 == target2) return false;
									const dist = get.distance(player2, target2);
									if (dist > 1) {
										if (game.hasPlayer((current) => current != player2 && get.distance(player2, current) < dist)) {
											return false;
										}
									}
									return lib.filter.filterTarget.apply(this, arguments);
								}
							)
							.set("ai2", function () {
								return get.effect_use.apply(this, arguments) - get.event().effect;
							})
							.set("effect", get.effect(target, { name: "losehp" }, target, target))
							.set("addCount", false)
							.forResult();
						if (!result?.bool && target.isIn()) {
							await target.loseHp();
						}
					}
					if (player.isIn() && lib.threedLeiyeHasOtherDeath(event, player) && !player.hasSkill("threed_jifa", null, false, false)) {
						await player.addSkills("threed_jifa");
					}
					player.removeSkill(event.skill);
				},
			},
		},
	},
	threed_diewang: {
		locked: true,
		init() {
			lib.threedDiewangSetup();
		},
	},

	// ===== 以下技能来自 threed_15j_g1.js =====
	// ========================================================================
	// 【畜突】（3D15J001 丁斐）
	// 描述：其他角色的出牌阶段开始时，你可以将至少一张牌置于牌堆顶，令其摸四张牌，
	//       弃置其四张手牌，然后其选择一项：你依次对其使用以此法弃置的【杀】或普通锦囊牌；
	//       你将以此法弃置的任意张牌置于牌堆顶且其本回合不能对其他角色使用牌。
	//
	// ---- 七问 ----
	//   谁   = player（丁斐，选牌置顶/弃对方手牌/使用牌或选牌回顶）；
	//          trigger.player（当前出牌阶段的其他角色，摸牌/被弃牌/二选一/受目标限制）。
	//   何时 = global: "phaseUseBegin"（其他角色的出牌阶段开始时）。
	//   条件 = event.player !== player && event.player.isIn() && player.countCards("he") > 0。
	//   代价 = cost 中「你可以」选择至少一张牌（区域 "he"，[1, Infinity]，不传 forced 可取消）。
	//   效果 = ① 将所选牌置于牌堆顶（player.lose(cards, ui.cardPile, "insert")）；
	//          ② 令其摸 4 张牌（target.draw(4)）；
	//          ③ 弃置其 4 张手牌（player.discardPlayerCard(target, "h", 4, true)）；
	//          ④ 其选一项：
	//             选项一：由丁斐**逐张选牌**对其使用（每轮从弃置的【杀】/普通锦囊里选一张，选牌强制
	//             无取消，可选牌用完即结束；**无距离限制**+addCount:false；toself 牌放行强制以目标为
	//             目标；已用牌记 set 防结算回弃牌堆后重复）；
	//             选项二：丁斐将以此法弃置且仍在弃牌堆的任意张牌置于牌堆顶，且其本回合不能对其他角色使用牌。
	//   持续 = 选项二的限制通过 addTempSkill(..., { global: "phaseAfter" }) 持续至本回合结束。
	//   边界 = 1. target 不足 4 张可弃手牌时，discardPlayerCard(target, "h", 4, true) 会全弃；无手牌则跳过；
	//          2. 弃置后牌可能被其他技能移离弃牌堆，使用/置顶前校验 get.position(card) === "d"；
	//          3. 依次使用时每张前再判 player.isIn() && target.isIn() && player.canUse(card, target, false)；
	//          4. 选牌置顶传给 game.cardsGotoPile(..., "insert") 需 .reverse() 以保持先选在顶，
	//             而 player.lose(..., ui.cardPile, "insert") 引擎内部已 reverse，直接传即可。
	//
	// ---- 原生取证（3+）----
	//   · global:"phaseUseBegin"：dcsbfuxi (character/xianding.js:32603)、twxianyuan_effect (character/tw.js:8888)
	//   · lose(..., ui.cardPile, "insert")：twxianyuan_effect (character/tw.js:8915)、xkfuzhu (character/offline.js:31461)
	//   · 依次对其使用且不计次：binglinchengxiax (character/shiji.js:474-478)、dcsbzhuanwen (character/xianding.js:30673-30680)
	//   · 本回合不能对其他角色使用牌：potwanglie_debuff (character/bingshi.js:5917-5928)、spsongshu_block (character/shiji.js:7880-7890)
	// ========================================================================
	threed_chutu: {
		audio: 2,
		trigger: { global: "phaseUseBegin" },
		logTarget: "player",
		filter(event, player) {
			return event.player !== player && event.player.isIn() && player.countCards("he") > 0;
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const result = await player
				.chooseCard(
					"he",
					[1, Infinity],
					get.prompt(event.skill, target),
					`将至少一张牌置于牌堆顶，令${get.translation(target)}摸四张牌并弃置其四张手牌`
				)
				.set("ai", (card) => {
					const player2 = get.player();
					const target2 = get.event().getTrigger().player;
					if (get.attitude(player2, target2) >= 0) return 0;
					// 放 1 张低价值牌成本最低（放更多牌不会增加对方摸/弃张数）
					if (ui.selected.cards.length >= 1) return -1;
					return 6.5 - get.value(card, player2);
				})
				.forResult();
			if (result?.bool && result.cards?.length) {
				event.result = {
					bool: true,
					cards: result.cards.slice(0),
					targets: [target],
				};
			}
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const putCards = (event.cards || []).filter((card) => player.getCards("he").includes(card));
			if (putCards.length) {
				player.$throw(putCards.length, 1000);
				game.log(player, "将", get.cnNumber(putCards.length), "张牌置于了牌堆顶");
				// lose(..., ui.cardPile, "insert") 引擎内部已 reverse（content.js:10874），无需再反转
				await player.lose(putCards, ui.cardPile, "insert");
			}
			if (!target.isIn()) return;
			await target.draw(4);
			if (!target.isIn() || !player.isIn()) return;

			let discarded = [];
			if (target.countDiscardableCards(player, "h") > 0) {
				const discardRes = await player.discardPlayerCard(target, "h", 4, true).forResult();
				if (discardRes?.bool && discardRes.cards?.length) {
					discarded = discardRes.cards.slice(0);
				}
			}
			if (!target.isIn() || !player.isIn()) return;

			// 可用性判定与选项一的选牌循环同一口径（toself 牌放行、无距离限制，见下方 isUsable 注释）
			const usablePreview = discarded.filter(
				(card) =>
					get.position(card) === "d" &&
					(get.name(card, false) === "sha" || get.type(card, null, false) === "trick") &&
					(get.info(card, false)?.toself || player.canUse(card, target, false))
			);
			const str = get.translation(player);
			const choiceList = [
				`${str}依次对你使用以此法弃置的【杀】或普通锦囊牌${usablePreview.length ? `（${get.translation(usablePreview)}）` : ""}`,
				`${str}将以此法弃置的任意张牌置于牌堆顶，且你本回合不能对其他角色使用牌`,
			];
			const ctrlRes = await target
				.chooseControl(choiceList)
				.set("dialogcontrol", true)
				.set("prompt", `畜突：选择一项`)
				.set("usableCards", usablePreview)
				.set("discardedCount", discarded.filter((c) => get.position(c) === "d").length)
				.set("sourcex", player)
				.set("ai", () => {
					// ⚠️ AI 回调抛异常会被引擎兜底吞掉（R11）——content 随之中断，表现为「两个选项都没
					// 执行」。这里整体 try/catch，异常时按态度兜底返回一项，保证流程必走。
					try {
						const evt = get.event();
						const me = get.player();
						const src = evt.sourcex;
						const cards = evt.usableCards || [];
						let eff1 = 0;
						for (const card of cards) {
							const eff = get.effect(me, card, src, me);
							if (typeof eff === "number" && Number.isFinite(eff)) eff1 += eff;
						}
						const hasOffense = me.countCards("hs", (c) => {
							const info = get.info(c);
							return info && !info.notarget && game.hasPlayer((cur) => cur !== me && me.canUse(c, cur));
						});
						const eff2 = (hasOffense ? -4 : -0.5) - 0.5 * (evt.discardedCount || 0);
						return eff1 >= eff2 ? 0 : 1;
					} catch (e) {
						// 兜底：倾向避开挨打（选项二）
						return 1;
					}
				})
				.forResult();

			if (ctrlRes?.index === 0) {
				game.log(target, "选择了", "#y第一项", "（依次对其使用以此法弃置的【杀】或普通锦囊牌）");
				// 依次由**丁斐**选牌对其使用（用户定稿）：每轮从「以此法弃置、仍是【杀】/普通锦囊、
				// 仍在其区域内且可用」的牌里选一张（**没有取消按钮**，选牌强制），用完后（可选的牌
				// 用完）结束。已使用的牌记入 usedNow——使用结算后牌会回到弃牌堆，必须排除以防重复使用。
				// ⚠️ toself 牌（洞烛先机/无中生有等 filterTarget 只许自己）在这里**放行**：
				//    「对其使用」= 强制以目标为目标使用（useCard 不校验 filterTarget），效果落于目标；
				//    否则这类牌被 canUse 排除，可能出现「弃置牌里有锦囊却全程无交互」。
				//    【杀】等牌**不受距离限制**（用户定稿）：canUse 第 3 参 false 跳过距离（player.js:10479）。
				const isUsable = (card) => {
					const info = get.info(card, false);
					if (info?.toself) return true;
					return player.canUse(card, target, false);
				};
				const usedNow = new Set();
				while (player.isIn() && target.isIn()) {
					const available = discarded.filter(
						(card) =>
							!usedNow.has(card) &&
							get.position(card) === "d" &&
							(get.name(card, false) === "sha" || get.type(card, null, false) === "trick") &&
							isUsable(card)
					);
					if (!available.length) break;
					const pick = await player
						.chooseButton(["畜突：选择一张牌对其使用", available], true)
						.set("ai", (button) => {
							const card = button.link;
							return get.effect(target, card, player, player) + get.order(card, player) * 0.1;
						})
						.forResult();
					if (!pick?.bool || !pick.links?.length) break;
					const card = pick.links[0];
					if (!card || usedNow.has(card) || get.position(card) !== "d") continue;
					usedNow.add(card);
					const info = get.info(card, false);
					if (info?.singleCard && info?.filterAddedTarget) {
						const addRes = await player
							.chooseTarget(`为${get.translation(card)}选择出【杀】的目标`, true, (c, p, t) =>
								Boolean(info.filterAddedTarget(card, p, t, target))
							)
							.set("ai", (t) => get.effect(t, { name: "sha", isCard: true }, target, player))
							.forResult();
						if (addRes?.bool && addRes.targets?.length) {
							await player.useCard({ card, targets: [target], addedTarget: addRes.targets[0], addCount: false });
						} else {
							await player.useCard({ card, targets: [target], addCount: false });
						}
					} else {
						await player.useCard({ card, targets: [target], addCount: false });
					}
				}
			} else {
				game.log(target, "选择了", "#y第二项", "（以此法弃置的牌置于牌堆顶，且其本回合不能对其他角色使用牌）");
				const inDiscard = discarded.filter((card) => get.position(card) === "d");
				if (inDiscard.length) {
					const btnRes = await player
						.chooseButton(["畜突：选择任意张以此法弃置的牌置于牌堆顶", inDiscard], [0, inDiscard.length], true)
						.set("target", target)
						.set("ai", (button) => {
							const me = get.player();
							const nextPlayer = get.event().target?.next;
							const picked = (ui.selected.buttons || []).length;
							const val = get.value(button.link, nextPlayer || me);
							if (nextPlayer && get.attitude(me, nextPlayer) > 0) {
								const cap = nextPlayer.next && get.attitude(me, nextPlayer.next) > 0 ? 4 : 2;
								if (picked >= cap) return 0;
								return val > 4 ? val - 4 : 0;
							}
							if (picked >= 2) return 0;
							return val < 5 ? 5 - val : 0;
						})
						.forResult();
					if (btnRes?.bool && btnRes.links?.length) {
						const topCards = btnRes.links.slice(0);
						await game.cardsGotoPile(topCards.slice().reverse(), "insert");
						game.log(player, "将", topCards, "置于了牌堆顶");
					}
				}
				if (target.isIn()) {
					target.addTempSkill("threed_chutu_debuff", { global: "phaseAfter" });
				}
			}
		},
		subSkill: {
			debuff: {
				mark: true,
				marktext: "突",
				charlotte: true,
				intro: {
					name: "畜突",
					content: "本回合不能对其他角色使用牌",
				},
				mod: {
					playerEnabled(card, player, target) {
						if (player !== target) {
							return false;
						}
					},
				},
			},
		},
	},

	// ========================================================================
	// 【坦婪】（3D15J001 丁斐）
	// 描述：结束阶段，你可以获得一名其他角色的一张手牌，
	//       然后其可以用至少X张手牌交换你的所有手牌（X为你的手牌数）。
	//
	// ---- 七问 ----
	//   谁   = player（丁斐，选目标并获得 1 张手牌）；target（该其他角色，可选用 >=X 张手牌交换）。
	//   何时 = player: "phaseJieshuBegin"（结束阶段）。
	//   条件 = 场上存在手牌可被丁斐获得的其他角色（current !== player && current.hasGainableCards(player, "h")）。
	//   代价 = 无（cost 中 chooseTarget 不传 forced，可取消）。
	//   效果 = ① 丁斐获得 target 的一张手牌（player.gainPlayerCard(target, "h", true)）；
	//          ② 计算 X = player.countCards("h")；若 target 手牌数 >= X（且双方不均为空手牌），
	//             target 可选择至少 X 张手牌（[x, Infinity]，可取消）与 player 的所有手牌交换
	//             （target.swapHandcards(player, res.cards, player.getCards("h"))）。
	//   持续 = 一次性。
	//   边界 = 1. target 手牌不足 X 张时无法满足「至少 X 张」，直接跳过；
	//          2. X === 0 时允许选择 >=0 张；若选 0 张（对换 0 张）则视为不交换，避免空操作；
	//             若选 >=1 张，swapHandcards(player, res.cards, []) 中 [] 为真值，仅单向移交给 player。
	//
	// ---- 原生取证（3+）----
	//   · phaseJieshuBegin + 获得一张手牌：stdleiruo (character/sixiang.js:2250)
	//   · gainPlayerCard(target, "h", true)：duliang (character/yijiang.js:5723)、rebuyi (character/refresh.js:5475)
	//   · swapHandcards 指定双方牌集合（部分交换所有）：twxiumu (character/tw.js:4558)、kousheng (character/newjiang.js:6223)
	// ========================================================================
	threed_tanlan: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return game.hasPlayer((current) => current !== player && current.hasGainableCards(player, "h"));
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(
					get.prompt2(event.skill),
					(card, player2, target) => target !== player2 && target.hasGainableCards(player2, "h")
				)
				.set("ai", (target) => {
					const player2 = get.player();
					const att = get.attitude(player2, target);
					if (att >= 0) return 0;
					return -att * (target.countCards("h") <= player2.countCards("h") + 1 ? 1.5 : 1);
				})
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target?.isIn()) return;
			if (target.hasGainableCards(player, "h")) {
				await player.gainPlayerCard(target, "h", true);
			}
			if (!player.isIn() || !target.isIn()) return;

			const x = player.countCards("h");
			if (target.countCards("h") < x) return;
			if (x === 0 && target.countCards("h") === 0) return;

			const prompt = `坦婪：是否用至少${get.cnNumber(x)}张手牌交换${get.translation(player)}的所有手牌？`;
			const res = await target
				.chooseCard("h", [x, Infinity], prompt)
				.set("sourcex", player)
				.set("needNum", x)
				.set("ai", (card) => {
					const me = get.player();
					const evt = get.event();
					const src = evt.sourcex;
					const need = evt.needNum;
					if (need === 0) {
						return get.attitude(me, src) <= 0 && card.name === "du" && ui.selected.cards.length === 0 ? 5 : 0;
					}
					if (ui.selected.cards.length >= need && (card.name !== "du" || get.attitude(me, src) > 0)) return 0;
					const mySorted = me
						.getCards("h")
						.slice()
						.sort((a, b) => get.value(a, me) - get.value(b, me));
					const myMinVal = mySorted.slice(0, need).reduce((sum, c) => sum + get.value(c, me), 0);
					const srcVal = src.getCards("h").reduce((sum, c) => sum + get.value(c, me), 0);
					const threshold = get.attitude(me, src) > 0 ? 2 : 0.5;
					if (srcVal <= myMinVal + threshold) return 0;
					return 100 - get.value(card, me);
				})
				.forResult();

			if (res?.bool && res.cards && res.cards.length >= x && (res.cards.length > 0 || x > 0)) {
				await target.swapHandcards(player, res.cards.slice(0), player.getCards("h"));
			}
		},
	},

	// ========================================================================
	// 【征云】（3D15J002 秦朗）
	// 描述：你可以将一张伤害类牌当【逐近弃远】使用；
	//       然后可以将以上牌获得的一张伤害类牌当【无中生有】使用；
	//       然后可以将以上牌获得的两张伤害类牌当【增兵减灶】使用；
	//       然后可以将以上牌获得的三张伤害类牌依次当你本回合使用的前三张普通锦囊牌使用。
	//
	// ---- 七问 ----
	//   谁   = player（秦朗自己）。
	//   何时 = ① 第一段：enable: "chooseToUse"（将一张伤害类牌当【逐近弃远】使用）；
	//          ② 后三段：group 子技 `threed_zhengyun_chain` 监听 `player: "useCardAfter"`，
	//             仅当 `event.skill === "threed_zhengyun" && event.card?.storage?.threed_zhengyun_stage1` 时触发。
	//   条件 = 第一段：`player.countCards("hes", c => get.is.damageCard(c)) > 0`（静态 viewAs 由引擎校验逐近弃远可用性）；
	//          第二段：上一步【逐近弃远】令秦朗获得的伤害类牌中仍有 >=1 张在手且可用作【无中生有】；
	//          第三段：上一步【无中生有】令秦朗获得的伤害类牌中仍有 >=2 张在手且【增兵减灶】有合法目标；
	//          第四段：上一步【增兵减灶】令秦朗获得的伤害类牌中仍有 >=3 张在手，且本回合已使用过至少 3 张普通锦囊牌。
	//   代价 = 每段转化使用均消耗对应的伤害类牌作为实体底牌（无 isCard:true 标记）。
	//   效果 = 按四段连锁依次结算；任一段放弃或无法满足则停止后续链条。
	//          第四段先经 chooseBool 确认发动后，按本回合前 3 张普通锦囊牌顺序依次选牌并 chooseUseTarget；
	//          若其中某张锦囊牌当前无合法目标（如【无懈可击】），跳过该张继续下一张。
	//   持续 = 一次性连锁。
	//   边界 = 1. 【逐近弃远】距离>1 时为弃牌而非获牌，被【无懈】抵消也不获牌，此时自动中断；
	//          2. 【增兵减灶】可指定其他角色，若未指定自己则自己不获牌，第四段不触发；
	//             若指定自己，摸 3 张后须弃 1 张非基本牌或 2 张牌，仅当最终仍有 3 张该法获得的伤害类牌在手时可触发第四段；
	//          3. 第 1 段通过 `viewAs.storage.threed_zhengyun_stage1` 区分，防止第 4 段再次使用【逐近弃远】时重入连锁。
	//
	// ---- 原生取证（3+）----
	//   · 伤害类牌口径 get.is.damageCard：dcjuxi (character/xianding.js:18508)、dcsbzhuanwen (character/xianding.js:30651)
	//   · 转化普通锦囊（enable:"chooseToUse" + static viewAs）：qixi (character/standard.js:1798)
	//   · 当【逐近弃远】使用：wanyi (character/yingbian.js:1522)
	//   · getHistory("useCard") 追踪本回合普通锦囊牌：clan.js:4120、clan.js:7827
	// ========================================================================
	threed_zhengyun: {
		audio: 2,
		enable: "chooseToUse",
		position: "hes",
		selectCard: 1,
		filterCard(card) {
			return get.is.damageCard(card);
		},
		viewAs: {
			name: "zhujinqiyuan",
			storage: { threed_zhengyun_stage1: true },
		},
		filter(event, player) {
			return player.countCards("hes", (card) => get.is.damageCard(card)) > 0;
		},
		prompt: "将一张伤害类牌当【逐近弃远】使用",
		check(card) {
			return 6.5 - get.value(card);
		},
		ai: {
			order: 7.5,
		},
		group: ["threed_zhengyun_chain"],
		subSkill: {
			chain: {
				audio: "threed_zhengyun",
				trigger: { player: "useCardAfter" },
				direct: true,
				popup: false,
				filter(event, player) {
					if (event.skill !== "threed_zhengyun") return false;
					if (!event.card?.storage?.threed_zhengyun_stage1) return false;
					const pool1 = lib.threedZhengyunDamageHandCards(player, event, "zhujinqiyuan");
					return pool1.some((card) => player.canUse(get.autoViewAs({ name: "wuzhong" }, [card]), player));
				},
				async content(event, trigger, player) {
					// 第二段：将【逐近弃远】获得的一张伤害类牌当【无中生有】使用
					const pool1 = lib.threedZhengyunDamageHandCards(player, trigger, "zhujinqiyuan");
					if (!pool1.length) return;
					const res1 = await player
						.chooseCard(
							"h",
							1,
							"征云：是否将一张因此获得的伤害类牌当【无中生有】使用？",
							(card) => pool1.includes(card) && player.canUse(get.autoViewAs({ name: "wuzhong" }, [card]), player)
						)
						.set("ai", (card) => {
							const me = get.player();
							const eff = get.effect(me, get.autoViewAs({ name: "wuzhong" }, [card]), me, me);
							return eff > 0 ? 9 - get.value(card, me) : 0;
						})
						.forResult();
					if (!res1?.bool || !res1.cards?.length) return;

					const card1 = res1.cards[0];
					const use1 = player.useCard(get.autoViewAs({ name: "wuzhong" }, [card1]), [card1], [player], "threed_zhengyun");
					await use1;
					if (!player.isIn()) return;

					// 第三段：将【无中生有】获得的两张伤害类牌当【增兵减灶】使用
					const pool2 = lib.threedZhengyunDamageHandCards(player, use1, "wuzhong");
					if (pool2.length < 2) return;
					if (!game.hasPlayer((current) => player.canUse({ name: "zengbin" }, current))) return;

					const res2 = await player
						.chooseCardTarget({
							prompt: "征云：是否将两张因此获得的伤害类牌当【增兵减灶】使用？",
							position: "h",
							selectCard: [2, 2],
							filterCard(card) {
								return pool2.includes(card);
							},
							selectTarget: [1, 1],
							filterTarget(card, player2, target) {
								return player2.canUse(get.autoViewAs({ name: "zengbin" }, ui.selected.cards.slice()), target);
							},
							complexTarget: true,
							ai1(card) {
								return 7 - get.value(card, get.player());
							},
							ai2(target) {
								const me = get.player();
								const eff = get.effect(target, { name: "zengbin" }, me, me);
								return target === me && eff > 0 ? eff + 1 : eff;
							},
						})
						.forResult();
					if (!res2?.bool || res2.cards?.length !== 2 || !res2.targets?.length) return;

					const cards2 = res2.cards.slice(0);
					const target2 = res2.targets[0];
					const use2 = player.useCard(get.autoViewAs({ name: "zengbin" }, cards2), cards2, [target2], "threed_zhengyun");
					await use2;
					if (!player.isIn()) return;

					// 第四段：将【增兵减灶】获得的三张伤害类牌依次当本回合使用的前三张普通锦囊牌使用
					const pool3 = lib.threedZhengyunDamageHandCards(player, use2, "zengbin");
					if (pool3.length < 3) return;
					const tricks = lib.threedZhengyunFirstThreeTricks(player);
					if (tricks.length < 3) return;
					const anyUsable = tricks.some((name) =>
						pool3.some((card) => player.hasUseTarget(get.autoViewAs({ name }, [card])))
					);
					if (!anyUsable) return;

					const trickNamesText = tricks.map((name) => `【${get.translation(name)}】`).join("、");
					const confirm4 = await player
						.chooseBool(`征云：是否将获得的${get.translation(pool3)}依次当${trickNamesText}使用？`)
						.set(
							"choice",
							(() => {
								let netGain = 0;
								const sortedCosts = pool3.map((c) => get.value(c, player)).sort((a, b) => a - b);
								let idx = 0;
								for (const name of tricks) {
									const usable = pool3.some((card) => player.hasUseTarget(get.autoViewAs({ name }, [card])));
									if (!usable) continue;
									const useVal = player.getUseValue({ name }) || 0;
									const cardCost = sortedCosts[idx++] ?? 5;
									netGain += useVal - cardCost * 0.55;
								}
								return netGain > 1;
							})()
						)
						.forResult();
					if (!confirm4?.bool) return;

					for (let i = 0; i < tricks.length; i++) {
						if (!player.isIn()) break;
						const hand = player.getCards("h");
						const livePool = pool3.filter((card) => hand.includes(card) && get.is.damageCard(card));
						if (!livePool.length) break;

						const trickName = tricks[i];
						const usableCards = livePool.filter((card) =>
							player.hasUseTarget(get.autoViewAs({ name: trickName }, [card]))
						);
						if (!usableCards.length) continue;

						let chosen;
						if (usableCards.length === 1) {
							chosen = usableCards[0];
						} else {
							const pick = await player
								.chooseCard(
									"h",
									1,
									true,
									`征云：选择一张牌当【${get.translation(trickName)}】使用（第${i + 1}/3张）`,
									(card) => usableCards.includes(card)
								)
								.set("ai", (card) => 7 - get.value(card, get.player()))
								.forResult();
							if (!pick?.bool || !pick.cards?.length) continue;
							chosen = pick.cards[0];
						}
						const vcard = get.autoViewAs({ name: trickName }, [chosen]);
						await player.chooseUseTarget(vcard, [chosen], true).set("logSkill", "threed_zhengyun");
					}
				},
			},
		},
	},

	// ===== 以下技能来自 threed_15j_g3.js =====
	// === 裨阙（3D15J005 郭攸之）===
	// 七问：
	//   谁   = 郭攸之发动；目标为一名存活的未响应此牌的角色（含郭攸之自身）。
	//   何时 = 你使用牌结算后 → player: "useCardAfter"。
	//   条件 = 每回合限一次（usable: 1）；牌为即时牌（type 为 basic 或 trick）；
	//          此牌未造成过伤害（damage 全局史中无以本牌或本 useCard 为因的记录）；
	//          场上存在未响应过此牌的存活角色。
	//   代价 = 「可」→ cost 内 chooseTarget 不传 forced，可直接取消。
	//   效果 = 目标展示手牌（有手牌时），然后从弃牌堆按【杀】【闪】【酒】【桃】优先级获得一张其手牌中没有的牌。
	//   持续 = 一次性。
	//   边界 = 弃牌堆无缺牌或目标手牌已齐四者时，仍可展示手牌但不获得牌；目标空手牌时无需展示窗口但可获得牌。
	threed_bique: {
		audio: 2,
		usable: 1,
		popup: false,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (!event?.card) return false;
			const type = get.type(event.card);
			if (type !== "basic" && type !== "trick") return false;
			const damaged = game.hasPlayer2((current) =>
				current.hasHistory("damage", (evt) => evt.card === event.card || evt.getParent("useCard") === event)
			);
			if (damaged) return false;
			return game.hasPlayer((current) => !lib.threedBiqueResponded(current, event.card));
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseTarget(
					get.prompt("threed_bique"),
					"令一名未响应此牌的角色展示手牌，然后从弃牌堆按【杀】【闪】【酒】【桃】优先级获得一张其没有的牌",
					(card, player2, target) => !lib.threedBiqueResponded(target, get.event().cardx)
				)
				.set("cardx", trigger.card)
				.set("ai", (target) => {
					const me = get.player();
					const att = get.attitude(me, target);
					const gainCard = lib.threedBiquePickCard(target);
					if (gainCard) {
						return att * get.value(gainCard, target);
					}
					if (att <= 0 && target.countCards("h") > 0) {
						return 0.2;
					}
					return 0;
				})
				.forResult();
			if (result?.bool && result.targets?.length) {
				event.result = {
					bool: true,
					targets: result.targets,
				};
			}
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target || !target.isIn()) return;
			player.logSkill("threed_bique", target);
			if (target.countCards("h") > 0) {
				await target.showHandcards(`${get.translation(target)}的手牌`);
			}
			const gainCard = lib.threedBiquePickCard(target);
			if (gainCard && target.isIn()) {
				await target.gain(gainCard, "gain2");
			}
		},
	},

	// === 广和（3D15J005 郭攸之）===
	// 七问：
	//   谁   = 郭攸之发起；所有存活有手牌的角色参与议事；多数派基本牌的提议者用牌；少数派依次选择重铸。
	//   何时 = 出牌阶段限一次 → enable: "phaseUse", usable: 1。
	//   条件 = 场上至少有一名角色有手牌（可展示意见牌）。
	//   代价 = 无强制；郭攸之选择多数派牌名各异的基本牌时可取消。
	//   效果 = 所有角色议事（chooseToDebate）；若存在多数派且其中有在提议者手牌中的基本牌，
	//          郭攸之可选择至少一张牌名各异的此类意见牌，按座位顺序令提议者将对应意见牌当【无中生有】使用；
	//          若未如此做（平局无多数派、无符合条件基本牌或郭攸之取消），且存在少数派，
	//          则少数派按座位顺序依次选择是否重铸其仍在手牌中的意见牌。
	//   持续 = 一次性。
	//   边界 = 意见牌若被议事期间其他技能移离手牌则跳过；多张来自同一提议者的选中牌合并为一次【无中生有】；
	//          平局时既无多数派也无少数派。
	threed_guanghe: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((current) => current.hasCards("h"));
		},
		async content(event, trigger, player) {
			await player
				.chooseToDebate(game.filterPlayer())
				.set("ai", (card) => {
					if (typeof card !== "object" || !card) return 0;
					const me = get.player();
					const src = get.event().source || me;
					const att = get.attitude(src, me);
					let redAllies = 0;
					let blackAllies = 0;
					for (const cur of game.filterPlayer((p) => get.attitude(src, p) > 0)) {
						if (cur.hasCard((c) => get.type(c) === "basic" && get.color(c, cur) === "red", "h")) redAllies++;
						if (cur.hasCard((c) => get.type(c) === "basic" && get.color(c, cur) === "black", "h")) blackAllies++;
					}
					const teamColor = redAllies >= blackAllies ? "red" : "black";
					const color = get.color(card, me);
					const isBasic = get.type(card) === "basic";
					const val = get.value(card, me);
					if (att > 0) {
						if (isBasic && color === teamColor) return 30 - val;
						if (isBasic && (color === "red" || color === "black")) return 20 - val;
						if (color !== teamColor) return 12 - val;
						return 5 - val;
					}
					// 敌方尽量不出己方主流色基本牌，优先用对立色非基本牌夺多数
					if (!isBasic && color !== teamColor) return 30 - val * 0.5;
					if (!isBasic) return 20 - val * 0.5;
					if (color !== teamColor) return 12 - val * 0.5;
					return -10 - val;
				})
				.set("aiCard", (target) => {
					const src = get.event().source || get.player();
					const att = get.attitude(src, target);
					let redAllies = 0;
					let blackAllies = 0;
					for (const cur of game.filterPlayer((p) => get.attitude(src, p) > 0)) {
						if (cur.hasCard((c) => get.type(c) === "basic" && get.color(c, cur) === "red", "h")) redAllies++;
						if (cur.hasCard((c) => get.type(c) === "basic" && get.color(c, cur) === "black", "h")) blackAllies++;
					}
					const teamColor = redAllies >= blackAllies ? "red" : "black";
					const scoreCard = (card) => {
						const color = get.color(card, target);
						const isBasic = get.type(card) === "basic";
						const val = get.value(card, target);
						if (att > 0) {
							if (isBasic && color === teamColor) return 30 - val;
							if (isBasic && (color === "red" || color === "black")) return 20 - val;
							if (color !== teamColor) return 12 - val;
							return 5 - val;
						}
						if (!isBasic && color !== teamColor) return 30 - val * 0.5;
						if (!isBasic) return 20 - val * 0.5;
						if (color !== teamColor) return 12 - val * 0.5;
						return -10 - val;
					};
					const hs = target.getCards("h").slice().sort((a, b) => scoreCard(b) - scoreCard(a));
					return { bool: true, cards: [hs[0]] };
				})
				.set("callback", async (event2, trigger2, player2) => {
				const result = event2.debateResult;
				if (!result?.bool) return;

				let done = false;
				if (result.opinion && Array.isArray(result[result.opinion])) {
					const majValid = [];
					const cardOwnerMap = new Map();
					for (const pair of result[result.opinion]) {
						const proposer = pair?.[0];
						const card = pair?.[1];
						if (!proposer || !proposer.isIn()) continue;
						if (get.itemtype(card) !== "card") continue;
						if (get.owner(card) !== proposer || get.position(card) !== "h") continue;
						if (get.type(card) !== "basic") continue;
						if (!majValid.includes(card)) {
							majValid.push(card);
							cardOwnerMap.set(card, proposer);
						}
					}
					if (majValid.length > 0 && player2.isIn()) {
						const btnRes = await player2
							.chooseButton({
								createDialog: [
									"广和：可选择至少一张牌名各异的基本牌意见牌，令提议者将其当【无中生有】使用",
									majValid,
									[
										(dialog) => {
											for (const button of dialog.buttons) {
												const owner = get.owner(button.link);
												if (owner) game.createButtonCardsetion(owner.getName(true), button);
											}
										},
										"handle",
									],
								],
								selectButton: [1, majValid.length],
								filterButton(button) {
									const chosenNames = (ui.selected.buttons || []).map((b) => get.name(b.link));
									return !chosenNames.includes(get.name(button.link));
								},
								ai(button) {
									const me = get.player();
									const card = button.link;
									const owner = get.owner(card);
									if (!owner) return 0;
									const att = get.attitude(me, owner);
									return att > 0 ? att * (2.5 - get.value(card, owner) * 0.15) : -1;
								},
							})
							.forResult();
						if (btnRes?.bool && btnRes.links?.length) {
							done = true;
							const byProposer = new Map();
							for (const card of btnRes.links) {
								const proposer = cardOwnerMap.get(card) || get.owner(card);
								if (!proposer) continue;
								if (!byProposer.has(proposer)) byProposer.set(proposer, []);
								byProposer.get(proposer).push(card);
							}
							const proposers = Array.from(byProposer.keys()).sortBySeat();
							for (const proposer of proposers) {
								if (!proposer.isIn()) continue;
								const useCards = (byProposer.get(proposer) || []).filter(
									(card) => get.owner(card) === proposer && get.position(card) === "h"
								);
								if (!useCards.length) continue;
								await proposer.useCard(get.autoViewAs({ name: "wuzhong" }, useCards), useCards, proposer, "threed_guanghe");
							}
						}
					}
				}

				if (!done && result.opinion && Array.isArray(result.opinions)) {
					const minorMap = new Map();
					for (const op of result.opinions) {
						if (op === result.opinion || !Array.isArray(result[op])) continue;
						for (const pair of result[op]) {
							const target = pair?.[0];
							const card = pair?.[1];
							if (!target || !target.isIn()) continue;
							if (get.itemtype(card) !== "card") continue;
							if (get.owner(card) !== target || get.position(card) !== "h") continue;
							if (!minorMap.has(target)) minorMap.set(target, []);
							minorMap.get(target).add(card);
						}
					}
					const minorTargets = Array.from(minorMap.keys()).sortBySeat();
					for (const target of minorTargets) {
						if (!target.isIn()) continue;
						const recastCards = (minorMap.get(target) || []).filter(
							(card) => get.owner(card) === target && get.position(card) === "h" && target.canRecast(card)
						);
						if (!recastCards.length) continue;
						const boolRes = await target
							.chooseBool(`广和：是否重铸你的意见牌${get.translation(recastCards)}？`)
							.set("cardsx", recastCards)
							.set("ai", () => {
								const me = get.player();
								const cs = get.event().cardsx || [];
								return cs.some((c) => get.value(c, me) < 6);
							})
							.forResult();
						if (boolRes?.bool && target.isIn()) {
							const finalCards = recastCards.filter(
								(card) => get.owner(card) === target && get.position(card) === "h" && target.canRecast(card)
							);
							if (finalCards.length) await target.recast(finalCards);
						}
					}
				}
			});
		},
		ai: {
			order: 6,
			result: {
				player(player) {
					return game.hasPlayer(
						(current) =>
							get.attitude(player, current) > 0 &&
							current.hasCard((c) => get.type(c) === "basic" || get.value(c, current) < 6, "h")
					)
						? 1
						: 0;
				},
			},
		},
	},

	// === 妙锦（3D15J006 杨戏）===
	// 七问：
	//   谁   = 杨戏（player）。
	//   何时 = 每使用两张实体即时牌后 → player: "useCardAfter"（direct: true 静默记录第 1 张，第 2 张时弹窗询问）。
	//   条件 = 所用牌须为实体牌且类别为 basic / trick（即时牌）；凑齐 2 张时检查两张牌交叉花色点数组合在 lib.card.list
	//          中是否存在且处于 lib.inpile 且当前 hasUseTarget 合法。
	//   代价 = 「可」→ chooseButton 与 chooseUseTarget 均不强制，可取消；无论是否使用，两张配对牌均已消耗。
	//   效果 = 视为使用所选花色点数组合的即时牌（虚拟牌 isCard:true，不传底牌）。
	//   持续 = 剩余 0~1 张记录存于 storage.threed_miaojin 并以 mark 显示；凑满 2 张即消费。
	//   边界 = 虚拟牌自身不计入“实体即时牌”；无可合法使用的组合时静默消耗本对不弹窗；
	//          取消 chooseUseTarget 时返回重选（AI 直接退出防空转）。
	threed_miaojin: {
		audio: 2,
		direct: true,
		trigger: { player: "useCardAfter" },
		marktext: "锦",
		intro: {
			name: "妙锦",
			markcount(storage) {
				return Array.isArray(storage) ? storage.length : 0;
			},
			content(storage) {
				if (!Array.isArray(storage) || !storage.length) return "尚未记录实体即时牌";
				const strs = storage.map((item) => {
					const suitStr = get.translation(item.suit || "");
					const numStr = get.strNumber(item.number) || String(item.number || "");
					return `${suitStr}${numStr}（${get.translation(item.name)}）`;
				});
				return `已记录实体即时牌：${strs.join("、")}`;
			},
		},
		onremove(player) {
			delete player.storage.threed_miaojin;
			player.unmarkSkill("threed_miaojin");
		},
		filter(event, player) {
			return lib.threedMiaojinIsPhysicalInstant(event);
		},
		async content(event, trigger, player) {
			if (!Array.isArray(player.storage.threed_miaojin)) {
				player.storage.threed_miaojin = [];
			}
			player.storage.threed_miaojin.push({
				suit: get.suit(trigger.card),
				number: get.number(trigger.card),
				name: get.name(trigger.card),
			});
			if (player.storage.threed_miaojin.length < 2) {
				player.markSkill("threed_miaojin");
				return;
			}
			const [rec1, rec2] = player.storage.threed_miaojin.splice(0, 2);
			if (player.storage.threed_miaojin.length) {
				player.markSkill("threed_miaojin");
			} else {
				player.unmarkSkill("threed_miaojin");
			}
			const candidates = lib.threedMiaojinCandidates(player, rec1, rec2);
			if (!candidates.length) return;

			const promptText = `妙锦：可视为使用一张由【${get.translation(rec1.name)}】(${get.translation(rec1.suit)}${
				get.strNumber(rec1.number) || rec1.number
			})与【${get.translation(rec2.name)}】(${get.translation(rec2.suit)}${
				get.strNumber(rec2.number) || rec2.number
			})交叉组合花色点数的即时牌`;

			let loopGuard = 0;
			while (player.isIn() && loopGuard++ < 10) {
				const liveCandidates = candidates.filter((info) => {
					const vcard = get.autoViewAs({ name: info[2], suit: info[0], number: info[1], nature: info[3], isCard: true }, []);
					return player.hasUseTarget(vcard, true, true);
				});
				if (!liveCandidates.length) break;

				const btnRes = await player
					.chooseButton([promptText, [liveCandidates, "vcard"]])
					.set("ai", (button) => {
						const me = get.player();
						const [suit, number, name, nature] = button.link;
						const vcard = get.autoViewAs({ name, suit, number, nature, isCard: true }, []);
						let val = me.getUseValue(vcard, null, true);
						const lossCount = lib.threedChihengLossCount(me, vcard);
						if (lossCount > 0) {
							const loseEff = get.effect(me, { name: "losehp" }, me, me);
							val += (loseEff < 0 ? loseEff : -3) * lossCount;
							if (me.hp <= lossCount) val -= 8;
						}
						return val;
					})
					.forResult();
				if (!btnRes?.bool || !btnRes.links?.length) break;

				const [suit, number, name, nature] = btnRes.links[0];
				const vcard = get.autoViewAs({ name, suit, number, nature, isCard: true }, []);
				// 跳过「是否对…使用」二次确认（用户定稿，同疑决）：选牌即使用。
				// toself/固定目标牌（selectTarget 解析 range[1] <= -1，如桃/无中生有只对自己）：
				//   预先算好合法目标传入 targets + forced:true ⇒ 引擎走「直接使用」分支，不再弹确认；
				// 需玩家选目标的牌（如杀）：仍弹 chooseTarget 选目标，选定即用（非 notarget 分支本无确认框）。
				// 取消路径在 chooseButton（选牌可取消）；此后流程强制走完。
				const info0 = get.info(vcard);
				const range0 = info0?.selectTarget != null ? get.select(get.copy(info0.selectTarget)) : null;
				const rangeArr = range0 == null ? null : typeof range0 == "number" ? [range0, range0] : range0;
				let useEvt;
				if (rangeArr && rangeArr[1] <= -1) {
					const preset = game.filterPlayer((c) => player.canUse(vcard, c, false, false));
					useEvt = player.chooseUseTarget({
						card: vcard,
						targets: preset,
						forced: true,
						logSkill: "threed_miaojin",
					});
				} else {
					useEvt = player.chooseUseTarget({
						card: vcard,
						forced: true,
						logSkill: "threed_miaojin",
					});
				}
				await useEvt.forResult();
				break;
			}
		},
	},

	// === 弛衡（3D15J006 杨戏）===
	// 七问：
	//   谁   = 杨戏（player）发动；目标为当前回合其他角色（trigger.player）。
	//   何时 = 一名其他角色的回合结束时 → global: "phaseEnd"。
	//   条件 = 每轮限一次（round: 1）；trigger.player != player 且存活；
	//          其本回合未造成过伤害（!trigger.player.hasHistory("sourceDamage")）；
	//          其本回合使用过【杀】（trigger.player.hasHistory("useCard", evt => evt.card?.name === "sha")）；
	//          其区域 "he" 中有可被杨戏获得的牌（hasGainableCards(player, "he")）。
	//   代价 = 「可」→ cost 内 choosePlayerCard 不传 forced，可取消。
	//   效果 = 获得其一张牌并展示之；记录其类别（get.type2），挂起 threed_chiheng 标记与惩罚监听器
	//          threed_chiheng_penalty，下次杨戏发动“妙锦”使用与此牌类别不同的牌时失去 1 点体力。
	//   持续 = 触发后持续至下次发动“妙锦”使用牌时消费（跨回合/轮次有效）；onremove 清理。
	//   边界 = 每次获得并展示后才挂载惩罚；若未发动过妙锦前再次发动弛衡，按数组记录并在下次妙锦时逐条核对一次结算；
	//          使用同类别牌时仍消费此“下次发动妙锦”记录但不失去体力。
	threed_chiheng: {
		audio: 2,
		round: 1,
		popup: false,
		marktext: "衡",
		intro: {
			name: "弛衡",
			content(storage) {
				if (!Array.isArray(storage) || !storage.length) return "暂无惩罚记录";
				const types = storage.map((rec) => `${get.translation(rec.type)}牌`);
				return `下次发动【妙锦】使用非${types.join("、")}时，失去1点体力`;
			},
		},
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			const target = event.player;
			if (!target || target === player || !target.isIn()) return false;
			if (target.hasHistory("sourceDamage")) return false;
			if (!target.hasHistory("useCard", (evt) => evt.card?.name === "sha")) return false;
			return target.hasGainableCards(player, "he");
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const result = await player
				.choosePlayerCard(target, "he", get.prompt("threed_chiheng", target), "获得其一张牌并展示之")
				.set("ai", (button) => {
					const me = get.player();
					const tar = get.event().target;
					if (get.attitude(me, tar) >= 0) return 0;
					return get.buttonValue(button);
				})
				.forResult();
			if (result?.bool && result.cards?.length) {
				event.result = {
					bool: true,
					cards: result.cards,
					targets: [target],
				};
			}
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const cards = event.cards;
			if (!target || !target.isIn() || !cards?.length) return;
			player.logSkill("threed_chiheng", target);
			const gainRes = await player.gain(cards, target, "giveAuto").forResult();
			const gained = gainRes?.cards?.length ? gainRes.cards : cards;
			if (!player.isIn() || !gained.length) return;
			await player.showCards(gained, `${get.translation(player)}发动了【${get.translation("threed_chiheng")}】`);
			if (!player.isIn()) return;
			const card = gained[0];
			const cardType = get.type2(card);
			if (!Array.isArray(player.storage.threed_chiheng)) {
				player.storage.threed_chiheng = [];
			}
			player.storage.threed_chiheng.push({ card, type: cardType });
			player.markSkill("threed_chiheng");
			player.addSkill("threed_chiheng_penalty");
		},
		onremove(player) {
			delete player.storage.threed_chiheng;
			player.unmarkSkill("threed_chiheng");
			player.removeSkill("threed_chiheng_penalty");
		},
		subSkill: {
			penalty: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCard" },
				filter(event, player) {
					return event.skill === "threed_miaojin" && Array.isArray(player.storage.threed_chiheng) && player.storage.threed_chiheng.length > 0;
				},
				async content(event, trigger, player) {
					const loss = lib.threedChihengLossCount(player, trigger.card);
					delete player.storage.threed_chiheng;
					player.unmarkSkill("threed_chiheng");
					player.removeSkill("threed_chiheng_penalty");
					if (loss > 0 && player.isIn()) {
						await player.loseHp(loss);
					}
				},
			},
		},
	},

	// ===== 以下技能来自 threed_15j_g5.js =====
	// === 3D15J009 潘濬 ===
	// 观微：锁定技，游戏开始时，你摸六张牌，然后将六张牌每两张为一有序组置于武将牌上，依次称为“毫”“末”。
	// 若你有花色/类别/点数奇偶性相同的“毫末”，你的额定摸牌数/使用【杀】的限制次数/手牌上限+1。
	threed_guanwei: {
		audio: 2,
		trigger: { global: "phaseBefore", player: "enterGame" },
		forced: true,
		mark: true,
		marktext: "微",
		intro: {
			name: "观微·毫末",
			markcount: "expansion",
			content(storage, player) {
				const pairs = lib.threedPanJunPairs(player);
				if (!pairs.length) return "当前没有“毫末”。";
				const gains = lib.threedPanJunGainsFromPairs(pairs);
				const lines = pairs.map((pair, i) => {
					const m = lib.threedPanJunPairMatch(pair);
					const tags = [m.suit ? "花色" : "", m.type ? "类别" : "", m.parity ? "奇偶" : ""].filter(Boolean);
					return `<li>第${get.cnNumber(i + 1, true)}组：毫【${get.translation(pair[0])}】 / 末【${get.translation(pair[1])}】${tags.length ? `（${tags.join("、")}）` : ""}`;
				});
				const gainList = [gains.draw ? "额定摸牌数+1" : "", gains.sha ? "使用【杀】次数+1" : "", gains.hand ? "手牌上限+1" : ""].filter(Boolean);
				lines.push(`<li>当前增益（${gains.total}/3）：${gainList.length ? gainList.join("、") : "无"}`);
				return lines.join("");
			},
			mark(dialog, storage, player) {
				const pairs = lib.threedPanJunPairs(player);
				if (!pairs.length) {
					dialog.addText("当前没有“毫末”。");
					return false;
				}
				const gains = lib.threedPanJunGainsFromPairs(pairs);
				const gainList = [gains.draw ? "额定摸牌数+1" : "", gains.sha ? "使用【杀】次数+1" : "", gains.hand ? "手牌上限+1" : ""].filter(Boolean);
				dialog.addText(`当前增益（${gains.total}/3）：${gainList.length ? gainList.join("、") : "无"}`);
				pairs.forEach((pair, i) => {
					const m = lib.threedPanJunPairMatch(pair);
					const tags = [m.suit ? "花色✓" : "花色✗", m.type ? "类别✓" : "类别✗", m.parity ? "奇偶✓" : "奇偶✗"].join(" ");
					dialog.addText(`第${get.cnNumber(i + 1, true)}组（左毫右末）｜${tags}`);
					dialog.addAuto(pair);
				});
				return false;
			},
		},
		filter(event, player) {
			return (event.name !== "phase" || game.phaseNumber === 0) && !player.storage.threed_guanwei_started;
		},
		async content(event, trigger, player) {
			player.storage.threed_guanwei_started = true;
			await player.draw(6);
			const hs = player.getCards("h");
			const pairCount = Math.min(3, Math.floor(hs.length / 2));
			if (pairCount <= 0) {
				lib.threedPanJunSyncMarks(player);
				return;
			}
			const list = [];
			for (let i = 0; i < pairCount; i++) {
				const initPair = [hs[i * 2], hs[i * 2 + 1]];
				const idx = i;
				list.push([
					`第${get.cnNumber(i + 1, true)}组“毫末”（左毫右末）`,
					initPair,
					(cards) => {
						const m = cards?.length === 2 ? lib.threedPanJunPairMatch(cards) : {};
						const flags = [m.suit ? "花色✓" : "花色✗", m.type ? "类别✓" : "类别✗", m.parity ? "奇偶✓" : "奇偶✗"].join(" ");
						return `第${get.cnNumber(idx + 1, true)}组“毫末”（左毫右末）｜${flags}`;
					},
				]);
			}
			list.push([
				"其余手牌",
				hs.slice(pairCount * 2),
				() => {
					const moved = get.event()?.moved;
					const curPairs = Array.isArray(moved) ? moved.slice(0, pairCount).filter((g) => g?.length === 2) : [];
					const g = lib.threedPanJunGainsFromPairs(curPairs);
					const parts = [g.draw ? "摸牌+1" : "", g.sha ? "杀+1" : "", g.hand ? "上限+1" : ""].filter(Boolean);
					return `其余手牌｜当前增益（${g.total}/3）：${parts.length ? parts.join("、") : "无"}`;
				},
			]);

			const result = await player
				.chooseToMove(`观微：将${get.cnNumber(pairCount * 2)}张牌分配至${get.cnNumber(pairCount)}组“毫末”（左毫右末）`, true)
				.set("list", list)
				.set("filterMove", (from, to) => typeof to !== "number")
				.set("filterOk", (moved) => {
					if (!Array.isArray(moved) || moved.length < pairCount) return false;
					for (let i = 0; i < pairCount; i++) {
						if (!Array.isArray(moved[i]) || moved[i].length !== 2) return false;
					}
					return true;
				})
				.set("processAI", () => lib.threedPanJunBestInitPairs(player, hs, pairCount))
				.forResult();

			const pairs = [];
			const placed = [];
			const moved = result?.bool && Array.isArray(result.moved) ? result.moved : lib.threedPanJunBestInitPairs(player, hs, pairCount);
			for (let i = 0; i < pairCount; i++) {
				const pair = (moved[i] || []).slice(0, 2);
				if (pair.length === 2) {
					pairs.push(pair);
					placed.push(pair[0], pair[1]);
				}
			}
			if (placed.length) {
				const addEvt = player.addToExpansion(placed, player, "giveAuto");
				addEvt.gaintag.add("threed_guanwei");
				await addEvt;
			}
			player.storage.threed_guanwei_pairs = pairs;
			lib.threedPanJunSyncMarks(player);
			if (placed.length) {
				game.log(player, "将", placed, "每两张为一组置于武将牌上，称为“毫末”");
			}
		},
		group: ["threed_guanwei_draw", "threed_guanwei_mod"],
		onremove(player) {
			const cards = player.getExpansions("threed_guanwei");
			if (cards.length) player.loseToDiscardpile(cards);
			delete player.storage.threed_guanwei_pairs;
			delete player.storage.threed_guanwei_started;
			delete player.storage.threed_guanwei_handcard;
			player.unmarkSkill("threed_guanwei");
			player.removeSkill("threed_guanwei_handcard");
		},
		subSkill: {
			draw: {
				charlotte: true,
				forced: true,
				trigger: { player: "phaseDrawBegin2" },
				filter(event, player) {
					return lib.threedPanJunGains(player).draw > 0;
				},
				async content(event, trigger, player) {
					trigger.num += 1;
				},
			},
			mod: {
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha" && lib.threedPanJunGains(player).sha > 0) {
							return num + 1;
						}
					},
					maxHandcard(player, num) {
						if (lib.threedPanJunGains(player).hand > 0) {
							return num + 1;
						}
					},
				},
			},
			handcard: {
				charlotte: true,
				markimage: "image/card/handcard.png",
				intro: {
					name: "观微·手牌上限",
					content(num, player) {
						return `<li>手牌上限+${num}<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
			},
		},
	},

	// 治乱：每回合每项限一次，当你需要使用或打出【杀】/【闪】时，
	// 你可用任意张手牌替换等量的“毫”/“末”，若“观微”中增益数因此变多/变少，你视为使用或打出之。
	threed_zhiluan: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		hiddenCard(player, name) {
			if (name === "sha") {
				return !player.hasSkill("threed_zhiluan_sha") && lib.threedPanJunCanShift(player, 0, 1);
			}
			if (name === "shan") {
				return !player.hasSkill("threed_zhiluan_shan") && lib.threedPanJunCanShift(player, 1, -1);
			}
			return false;
		},
		filter(event, player) {
			if (event.skill === "threed_zhiluan" || event._skill === "threed_zhiluan") return true;
			if (typeof event.filterCard !== "function" || event.type === "wuxie") return false;
			if (!player.countCards("h") || !lib.threedPanJunPairs(player).length) return false;
			const canSha =
				!player.hasSkill("threed_zhiluan_sha") &&
				event.filterCard({ name: "sha", isCard: true }, player, event) &&
				lib.threedPanJunCanShift(player, 0, 1);
			if (canSha) return true;
			const canShan =
				!player.hasSkill("threed_zhiluan_shan") &&
				event.filterCard({ name: "shan", isCard: true }, player, event) &&
				lib.threedPanJunCanShift(player, 1, -1);
			return canShan;
		},
		chooseButton: {
			dialog(event, player) {
				const names = [];
				if (
					!player.hasSkill("threed_zhiluan_sha") &&
					event.filterCard({ name: "sha", isCard: true }, player, event) &&
					lib.threedPanJunCanShift(player, 0, 1)
				) {
					names.push("sha");
				}
				if (
					!player.hasSkill("threed_zhiluan_shan") &&
					event.filterCard({ name: "shan", isCard: true }, player, event) &&
					lib.threedPanJunCanShift(player, 1, -1)
				) {
					names.push("shan");
				}
				if (!names.length) return ui.create.dialog("治乱：当前无可发动的转换项");
				const dialog = ui.create.dialog("治乱", [names.map((name) => [get.type(name), "", name]), "vcard"]);
				if (names.length === 1) dialog.direct = true;
				return dialog;
			},
			check(button) {
				const evt = get.event();
				const parent = typeof evt?.getParent === "function" ? evt.getParent() : null;
				if (!parent || parent.type !== "phase") return 1;
				return get.player().getUseValue({ name: button.link[2], isCard: true });
			},
			backup(links) {
				const name = links[0][2];
				const slotRole = name === "sha" ? 0 : 1;
				const deltaSign = name === "sha" ? 1 : -1;
				const slotLabel = slotRole === 0 ? "毫" : "末";
				const partnerLabel = slotRole === 0 ? "末" : "毫";
				return {
					audio: "threed_zhiluan",
					filterCard: () => false,
					selectCard: -1,
					viewAs: { name, isCard: true },
					async precontent(event, trigger, player) {
						const pairs = lib.threedPanJunPairs(player);
						const hand = player.getCards("h");
						if (!pairs.length || !hand.length) {
							event.result.cancel = true;
							return;
						}
						const before = lib.threedPanJunGainsFromPairs(pairs).total;
						const n = pairs.length;
						const list = [];
						for (let i = 0; i < n; i++) {
							const partner = pairs[i][1 - slotRole];
							const idx = i;
							list.push([
								`第${get.cnNumber(i + 1, true)}组“${slotLabel}”（${partnerLabel}：${get.translation(partner)}）`,
								[pairs[i][slotRole]],
								(cards) => {
									const c = cards?.[0];
									const pair = slotRole === 0 ? [c, partner] : [partner, c];
									const m = lib.threedPanJunPairMatch(pair);
									const flags = [m.suit ? "花色✓" : "花色✗", m.type ? "类别✓" : "类别✗", m.parity ? "奇偶✓" : "奇偶✗"].join(" ");
									const changed = c && c !== pairs[idx][slotRole] ? "【已替换】" : "";
									return `第${get.cnNumber(idx + 1, true)}组“${slotLabel}”${changed}（${partnerLabel}：${get.translation(partner)}）｜${flags}`;
								},
							]);
						}
						list.push([
							"手牌区",
							hand,
							() => {
								const moved = get.event()?.moved;
								let after = before;
								let changed = 0;
								if (Array.isArray(moved) && moved.length >= n) {
									const nextPairs = pairs.map((pair, i) => {
										const c = moved[i]?.[0];
										if (c && c !== pair[slotRole]) changed++;
										return slotRole === 0 ? [c || pair[0], pair[1]] : [pair[0], c || pair[1]];
									});
									after = lib.threedPanJunGainsFromPairs(nextPairs).total;
								}
								return `手牌区｜已替换${get.cnNumber(changed)}张｜增益数：${before} → ${after}（须${deltaSign > 0 ? "变多" : "变少"}）`;
							},
						]);

						const res = await player
							.chooseToMove(`治乱：用任意张手牌替换等量“${slotLabel}”，使增益数${deltaSign > 0 ? "变多" : "变少"}`)
							.set("list", list)
							.set("filterMove", (from, to) => {
								if (typeof to === "number") return false;
								const a = from?.parentNode?._link;
								const b = to?.parentNode?._link;
								if (typeof a !== "number" || typeof b !== "number") return false;
								return (a === n && b < n) || (b === n && a < n);
							})
							.set("filterOk", (moved) => {
								if (!Array.isArray(moved) || moved.length < n) return false;
								let changed = 0;
								const nextPairs = [];
								for (let i = 0; i < n; i++) {
									if (!Array.isArray(moved[i]) || moved[i].length !== 1) return false;
									const c = moved[i][0];
									if (c !== pairs[i][slotRole]) changed++;
									nextPairs.push(slotRole === 0 ? [c, pairs[i][1]] : [pairs[i][0], c]);
								}
								if (changed < 1) return false;
								const after = lib.threedPanJunGainsFromPairs(nextPairs).total;
								return deltaSign > 0 ? after > before : after < before;
							})
							.set("processAI", () => lib.threedPanJunBestShift(player, slotRole, deltaSign))
							.forResult();

						if (!res?.bool || !Array.isArray(res.moved)) {
							event.result.cancel = true;
							return;
						}
						const pushs = [];
						const gains = [];
						const newPairs = [];
						for (let i = 0; i < n; i++) {
							const chosen = res.moved[i]?.[0];
							const orig = pairs[i][slotRole];
							if (!chosen) {
								event.result.cancel = true;
								return;
							}
							if (chosen !== orig) {
								pushs.push(chosen);
								gains.push(orig);
							}
							newPairs.push(slotRole === 0 ? [chosen, pairs[i][1]] : [pairs[i][0], chosen]);
						}
						const after = lib.threedPanJunGainsFromPairs(newPairs).total;
						if (!pushs.length || pushs.length !== gains.length || !(deltaSign > 0 ? after > before : after < before)) {
							event.result.cancel = true;
							return;
						}
						const addEvt = player.addToExpansion(pushs, player, "giveAuto");
						addEvt.gaintag.add("threed_guanwei");
						await addEvt;
						await player.gain(gains, "gain2");
						player.storage.threed_guanwei_pairs = newPairs;
						player.addTempSkill(`threed_zhiluan_${name}`, "phaseAfter");
						lib.threedPanJunSyncMarks(player);
						game.log(player, "用", pushs, "替换了", gains, `，“观微”增益数${before}→${after}`);
					},
				};
			},
			prompt(links) {
				const name = links[0][2];
				return `治乱：替换“${name === "sha" ? "毫" : "末"}”并视为使用或打出【${get.translation(name)}】`;
			},
		},
		subSkill: {
			sha: { charlotte: true },
			shan: { charlotte: true },
		},
		ai: {
			respondSha: true,
			respondShan: true,
			skillTagFilter(player, tag) {
				if (tag === "respondSha") {
					return !player.hasSkill("threed_zhiluan_sha") && lib.threedPanJunCanShift(player, 0, 1);
				}
				if (tag === "respondShan") {
					return !player.hasSkill("threed_zhiluan_shan") && lib.threedPanJunCanShift(player, 1, -1);
				}
				return false;
			},
			order(item, player) {
				const evt = _status.event;
				if (evt?.name === "chooseToRespond") {
					if (
						player &&
						!player.hasSkill("threed_zhiluan_sha") &&
						evt.filterCard?.({ name: "sha", isCard: true }, player, evt)
					) {
						return 3.1;
					}
					return 1;
				}
				if (player && !player.hasSkill("threed_zhiluan_sha") && lib.threedPanJunCanShift(player, 0, 1)) {
					return get.order({ name: "sha" }, player) + 0.1;
				}
				return 1;
			},
		},
	},

	// 陈险：每轮限一次，你可将一组“毫末”交给一名角色，视为使用【无懈可击】，然后其将两张牌置为一组“毫末”。
	// 说明：目标选择两张牌后置于潘濬的武将牌上作为一组“毫末”（使其可继续参与观微与治乱）。
	threed_chenxian: {
		audio: 2,
		enable: "chooseToUse",
		round: 1,
		viewAs: { name: "wuxie", isCard: true },
		filterCard: () => false,
		selectCard: -1,
		hiddenCard(player, name) {
			if (name !== "wuxie") return false;
			if (lib.threedPanJunRoundUsed(player, "threed_chenxian")) return false;
			return lib.threedPanJunPairs(player).length > 0;
		},
		filter(event, player) {
			if (event.skill === "threed_chenxian" || event._skill === "threed_chenxian") return true;
			if (event.type !== "wuxie") return false;
			return lib.threedPanJunPairs(player).length > 0;
		},
		async precontent(event, trigger, player) {
			const pairs = lib.threedPanJunPairs(player);
			if (!pairs.length) {
				event.result.cancel = true;
				return;
			}
			let pairIdx = 0;
			if (pairs.length > 1) {
				const dialog = ["陈险：选择要交给一名角色的一组“毫末”"];
				const controls = [];
				pairs.forEach((pair, i) => {
					const label = `第${get.cnNumber(i + 1, true)}组`;
					controls.push(label);
					dialog.push(`<div class="text center">${label}（毫：${get.translation(pair[0])} / 末：${get.translation(pair[1])}）</div>`, pair);
				});
				controls.push("cancel2");
				const cur = lib.threedPanJunGainsFromPairs(pairs).total;
				const ctrlRes = await player
					.chooseControl(controls)
					.set("dialog", dialog)
					.set("ai", () => {
						let best = 0;
						let bestScore = -Infinity;
						pairs.forEach((pair, i) => {
							const rest = pairs.filter((_, j) => j !== i);
							const after = lib.threedPanJunGainsFromPairs(rest).total;
							const val = get.value(pair[0], player) + get.value(pair[1], player);
							const score = (after - cur) * 8 + val * 0.5;
							if (score > bestScore) {
								bestScore = score;
								best = i;
							}
						});
						return best;
					})
					.forResult();
				if (!ctrlRes?.control || ctrlRes.control === "cancel2") {
					event.result.cancel = true;
					return;
				}
				pairIdx = typeof ctrlRes.index === "number" ? ctrlRes.index : 0;
			}
			const chosenPair = pairs[pairIdx];
			if (!chosenPair || chosenPair.length !== 2) {
				event.result.cancel = true;
				return;
			}
			const targetRes = await player
				.chooseTarget("陈险：选择获得该组“毫末”的角色", (card, player2, target) => target.isIn())
				.set("ai", (target) => {
					const att = get.attitude(player, target);
					if (att <= 0) return -10 + att;
					return att * 2 + (target === player ? 1.5 : 0);
				})
				.forResult();
			if (!targetRes?.bool || !targetRes.targets?.length) {
				event.result.cancel = true;
				return;
			}
			const target = targetRes.targets[0];
			player.storage.threed_guanwei_pairs = pairs.filter((_, i) => i !== pairIdx);
			await player.give(chosenPair, target, true);
			lib.threedPanJunSyncMarks(player);
			event.result.card = {
				name: "wuxie",
				isCard: true,
				storage: { threed_chenxian: true, threed_chenxian_target: target },
			};
			event.result.cards = [];
		},
		group: ["threed_chenxian_after"],
		subSkill: {
			after: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					const target = event.card?.storage?.threed_chenxian_target;
					return event.skill === "threed_chenxian" && !!target && target.isIn() && target.countCards("he") >= 2;
				},
				async content(event, trigger, player) {
					const target = trigger.card?.storage?.threed_chenxian_target;
					if (!target?.isIn() || target.countCards("he") < 2) return;
					const res = await target
						.chooseCard("he", true, 2, `陈险：将两张牌置为${get.translation(player)}的一组“毫末”（先选为“毫”，后选为“末”）`)
						.set("processAI", () => lib.threedPanJunBestPairPut(target, player))
						.forResult();
					const chosen = res?.bool ? (res.cards || []).filter((c) => target.getCards("he").includes(c)) : [];
					if (chosen.length === 2) {
						const addEvt = player.addToExpansion({ cards: chosen, source: target, animate: "give", gaintag: ["threed_guanwei"] });
						await addEvt;
						if (!Array.isArray(player.storage.threed_guanwei_pairs)) {
							player.storage.threed_guanwei_pairs = [];
						}
						player.storage.threed_guanwei_pairs.push([chosen[0], chosen[1]]);
						lib.threedPanJunSyncMarks(player);
						game.log(target, "将", chosen, "置于", player, "的武将牌上，成为一组“毫末”");
					}
				},
			},
		},
		ai: {
			order: 4,
		},
	},

	// === 3D15J010 步度根 ===
	// 扰掠：出牌阶段限一次，你可视为对一名手牌数不小于你的角色使用【决斗】，
	// 然后于结算后令该角色选择是否与你交换手牌；若其选择否，你可以摸两张牌，然后若该角色手牌数仍不小于你，你可对其再次发动“扰掠”。
	threed_raolue: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((target) => lib.skill.threed_raolue.filterTarget(null, player, target));
		},
		filterTarget(card, player, target) {
			if (!target.isIn() || target.countCards("h") < player.countCards("h")) return false;
			return player.canUse(new lib.element.VCard({ name: "juedou", isCard: true }), target);
		},
		async content(event, trigger, player) {
			const target = event.target;
			while (player.isIn() && target.isIn()) {
				const juedou = new lib.element.VCard({ name: "juedou", isCard: true });
				if (!player.canUse(juedou, target)) break;
				await player.useCard({ card: juedou, targets: [target] });
				if (!player.isIn() || !target.isIn()) break;

				const swapRes = await target
					.chooseBool(`扰掠：是否与${get.translation(player)}交换手牌？`)
					.set("ai", () => {
						const att = get.attitude(target, player);
						const myVal = target.getCards("h").reduce((sum, c) => sum + get.value(c, target), 0);
						const oppEstVal = player.countCards("h") * 5;
						if (att > 0) return false;
						return myVal <= oppEstVal + 6;
					})
					.forResult();

				if (swapRes?.bool) {
					await player.swapHandcards(target);
					break;
				}

				const drawRes = await player
					.chooseBool("扰掠：是否摸两张牌？")
					.set("ai", () => !player.hasSkillTag("nodraw"))
					.forResult();
				if (drawRes?.bool) {
					await player.draw(2);
				}

				if (!player.isIn() || !target.isIn()) break;
				if (target.countCards("h") < player.countCards("h")) break;
				if (!player.canUse(new lib.element.VCard({ name: "juedou", isCard: true }), target)) break;

				const againRes = await player
					.chooseBool(`扰掠：是否对${get.translation(target)}再次发动〖扰掠〗？`)
					.set("ai", () => {
						const eff = get.effect(target, new lib.element.VCard({ name: "juedou", isCard: true }), player, player);
						const drawBonus = player.hp >= 2 && !player.hasSkillTag("nodraw") ? 2 : 0;
						return eff + drawBonus > 0;
					})
					.forResult();
				if (!againRes?.bool) break;
				player.logSkill("threed_raolue", target);
			}
		},
		ai: {
			order() {
				return get.order({ name: "juedou" }) + 0.3;
			},
			result: {
				target(player, target) {
					const juedou = new lib.element.VCard({ name: "juedou", isCard: true });
					const eff = get.effect(target, juedou, player, player);
					if (get.attitude(player, target) >= 0) return eff;
					const diff = Math.max(0, target.countCards("h") - player.countCards("h"));
					return eff + 2 + Math.min(4, diff) * 0.8;
				},
			},
		},
	},

	// ===== 以下技能来自 threed_15j_g6.js =====
	// ======================== 3D15J011 张举&张纯 ========================
	threed_jitian: {
		audio: 2,
		forced: true,
		trigger: {
			global: "phaseBefore",
			player: "enterGame",
		},
		init(player) {
			lib.threedZhangjuState(player);
		},
		onremove(player) {
			delete player.storage.threed_jitian;
		},
		filter(event, player) {
			if (event.name === "phase" && game.phaseNumber !== 0) return false;
			return !player.storage.threed_jitian?.settled;
		},
		async content(event, trigger, player) {
			const st = lib.threedZhangjuState(player);
			if (!st || st.settled) return;
			const result = await player
				.chooseControl("觊鼎3 / 弥天4", "觊鼎4 / 弥天3")
				.set("prompt", "觊天：选择两张3/4体力牌的摆放方式")
				.set("prompt2", "最靠近武将牌的为“觊鼎”，剩余的为“弥天”。")
				.set("ai", () => "觊鼎4 / 弥天3")
				.forResult();
			if (result?.control === "觊鼎4 / 弥天3") {
				st.jiding = 4;
				st.mitian = 3;
			} else {
				st.jiding = 3;
				st.mitian = 4;
			}
			st.settled = true;
			game.log(player, "的“觊鼎”为", `#y${st.jiding}勾玉`, "，“弥天”为", `#y${st.mitian}勾玉`);
			player.markSkill("threed_jitian");
		},
		mark: true,
		marktext: "鼎",
		intro: {
			name: "觊天",
			markcount(storage, player) {
				const st = player?.storage?.threed_jitian;
				if (!st) return 0;
				return st.jiding * 10 + st.mitian;
			},
			content(storage, player) {
				const st = player?.storage?.threed_jitian;
				if (!st) return "尚未设置体力牌";
				const jidingHp = Math.max(0, Math.min(player.hp, st.jiding));
				const mitianHp = st.mitianLost ? 0 : Math.max(0, player.hp - st.jiding);
				const parity = st.jiding % 2 === st.mitian % 2 ? `相同（${st.jiding % 2 ? "奇" : "偶"}）` : "不同";
				return `<li>觊鼎（内侧）：${jidingHp}/${st.jiding}（计入体力上限）<br><li>弥天（外侧）：${mitianHp}/${st.mitian}（${st.mitianLost ? "已归零，仅计入举乱" : "计入体力上限"}）<br><li>当前奇偶性：${parity}`;
			},
		},
	},

	threed_juluan: {
		audio: 2,
		forced: true,
		trigger: {
			global: "roundEnd",
			source: "damageSource",
		},
		filter(event, player, name) {
			if (!player.storage.threed_jitian) return false;
			if (name === "roundEnd") {
				return game.getRoundHistory("everything", (evt) => evt.name === "dying").length > 0;
			}
			return event.card?.name === "sha";
		},
		async content(event, trigger, player) {
			if (event.triggername === "roundEnd") {
				await lib.threedJuluanFlip(player, "jiding", trigger);
			} else {
				await lib.threedJuluanFlip(player, "mitian", trigger);
			}
		},
	},

	threed_lulve: {
		audio: 2,
		forced: true,
		mod: {
			cardname(card) {
				if (lib.threedLulveIsSingleTrick(card)) return "sha";
			},
			cardnature(card) {
				if (lib.threedLulveIsSingleTrick(card)) return false;
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				return player.hasCard((card) => lib.threedLulveIsSingleTrick(card), "hs");
			},
		},
		trigger: {
			player: ["changeHpAfter", "loseMaxHpAfter", "gainMaxHpAfter"],
		},
		filter(event, player) {
			const st = player.storage.threed_jitian;
			return Boolean(st && !st.mitianLost && player.hp <= st.jiding);
		},
		async content(event, trigger, player) {
			const st = lib.threedZhangjuState(player);
			if (!st || st.mitianLost) return;
			st.mitianLost = true;
			game.log(player, "的“弥天”体力值首次变为0，不再计入体力上限");
			await player.loseMaxHp(st.mitian);
			if (player.hasSkill("threed_jitian")) {
				player.markSkill("threed_jitian");
			}
			if (player.isIn() && player.maxHp > 0) {
				await player.draw(player.maxHp);
			}
			if (player.isIn()) {
				await player.turnOver();
			}
		},
	},

	// ======================== 3D15J012 赵娥 ========================
	threed_cuixue: {
		audio: 2,
		trigger: {
			player: "phaseBegin",
		},
		group: ["threed_cuixue_end"],
		async cost(event, trigger, player) {
			const result = await player
				.chooseControl("+1", "-1", "cancel2")
				.set("prompt", get.prompt("threed_cuixue"))
				.set("prompt2", "令本回合【杀】的伤害基数与手牌上限占用量+1或-1")
				.set("ai", () => {
					const me = get.player();
					const shaCount = me.countCards("hs", (card) => get.name(card, me) === "sha");
					const canAttack = shaCount > 0 && me.hasValueTarget({ name: "sha", isCard: true });
					const limit = me.getHandcardLimit();
					const handCount = me.countCards("h");
					if (canAttack && handCount - 1 <= limit) return "+1";
					if (canAttack && shaCount <= 1) return "+1";
					if (handCount > limit && shaCount > 0) return "-1";
					if (canAttack) return "+1";
					return "cancel2";
				})
				.forResult();
			if (result?.control && result.control !== "cancel2") {
				event.result = {
					bool: true,
					cost_data: result.control === "+1" ? 1 : -1,
				};
			}
		},
		async content(event, trigger, player) {
			const delta = event.cost_data === 1 ? 1 : -1;
			player.storage.threed_cuixue_buff = delta;
			game.log(player, "令本回合【杀】的伤害基数与手牌上限占用量", delta > 0 ? "#y+1" : "#g-1");
			player.addTempSkill("threed_cuixue_buff", "phaseAfter");
		},
		subSkill: {
			buff: {
				charlotte: true,
				forced: true,
				popup: false,
				onremove: true,
				mark: true,
				marktext: "淬",
				intro: {
					name: "淬血",
					markcount(storage, player) {
						const d = player?.storage?.threed_cuixue_buff;
						if (typeof d !== "number" || d === 0) return 0;
						return d > 0 ? "+1" : "-1";
					},
					content(storage, player) {
						const d = player?.storage?.threed_cuixue_buff || 0;
						const sign = d >= 0 ? `+${d}` : `${d}`;
						return `<li>本回合【杀】伤害基数${sign}<br><li>本回合【杀】手牌上限占用量${sign}<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
				trigger: {
					player: "useCard",
				},
				filter(event, player) {
					return event.card?.name === "sha" && typeof player.storage.threed_cuixue_buff === "number";
				},
				async content(event, trigger, player) {
					const d = player.storage.threed_cuixue_buff;
					const base = typeof trigger.baseDamage === "number" ? trigger.baseDamage : 1;
					trigger.baseDamage = Math.max(0, base + d);
				},
				mod: {
					maxHandcard(player, num) {
						if (player.storage.threed_cuixue_buff !== 1) return;
						const shaCount = player.countCards("h", (card) => get.name(card, player) === "sha");
						return num - shaCount;
					},
					ignoredHandcard(card, player) {
						if (player.storage.threed_cuixue_buff === -1 && get.name(card, player) === "sha") {
							return true;
						}
					},
				},
			},
			end: {
				audio: "threed_cuixue",
				forced: true,
				locked: false,
				trigger: {
					player: "phaseEnd",
				},
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				async content(event, trigger, player) {
					const hs = player.getCards("h");
					if (!hs.length) return;
					await player.showHandcards(`${get.translation(player)}发动了【淬血】`);
					if (!hs.every((card) => get.name(card, player) === "sha")) return;
					if (!game.hasPlayer((current) => current !== player && player.inRange(current))) return;
					const result = await player
						.chooseTarget("淬血：对攻击范围内的一名其他角色造成1点伤害", true, (card, player2, target) => {
							return target !== player2 && player2.inRange(target);
						})
						.set("ai", (target) => get.damageEffect(target, get.player(), get.player()))
						.forResult();
					if (result?.bool && result.targets?.length) {
						const target = result.targets[0];
						player.line(target);
						await target.damage(player);
					}
				},
			},
		},
	},

	threed_suchou: {
		audio: 2,
		mark: true,
		marktext: "☯",
		categories: () => ["转换技"],
		init(player) {
			if (!Number.isInteger(player.storage.threed_suchou_state)) {
				player.storage.threed_suchou_state = 0;
			}
		},
		onremove(player) {
			delete player.storage.threed_suchou_state;
			delete player.storage.threed_suchou_last;
			delete player.storage.threed_suchou_lastEvt;
		},
		// 标记呈现：同原生相谶（xianding.js:13963 `player.markSkillCharacter(event.name, target, "相谶", …)`）——
		//   用「上次造成伤害的其他角色」的头像当 mark 图；没有这个人（还没发生过/已不在场）时退回默认「☯」文字 mark。
		//   markcount（state+1）与悬浮文本仍走 intro，没变；角色头像 mark 没有 .image 子节点，
		//   player.updateMark 的角标条件（player.js:4703）照样成立。
		refreshMark(player) {
			if (!player || !player.hasSkill("threed_suchou")) return;
			const skill = lib.skill.threed_suchou;
			const last = player.storage.threed_suchou_last;
			const name = last && last.isIn && last.isIn() && last.name && get.character(last.name) ? last.name : null;
			// ☯ 文字 mark（有 .background.skillmark 子节点）与角色头像 mark 的 DOM 结构不同，
			// 换图不能原地改，必须删节点重建
			if (player.marks.threed_suchou) {
				player.marks.threed_suchou.delete();
				delete player.marks.threed_suchou;
			}
			if (name) {
				player.markSkillCharacter("threed_suchou", name, "夙雠", skill.intro.content);
			} else {
				player.markSkill("threed_suchou");
			}
			player.updateMarks();
		},
		intro: {
			name: "夙雠",
			markcount(storage, player) {
				return (player?.storage?.threed_suchou_state || 0) + 1;
			},
			content(storage, player) {
				const s = player?.storage?.threed_suchou_state || 0;
				const last = player?.storage?.threed_suchou_last;
				const lastStr = last?.isIn?.() ? get.translation(last) : "无";
				return `<li>当前状态：${lib.threedSuchouClauses[s] || ""}<br><li>上次造成伤害的其他角色：${lastStr}`;
			},
		},
		dynamicTranslate(player) {
			return lib.threedSuchouDesc(player);
		},
		group: ["threed_suchou_track", "threed_suchou_reset"],
		trigger: {
			source: "damageSource",
		},
		filter(event, player) {
			const s = player.storage.threed_suchou_state || 0;
			return lib.threedSuchouCanExecute(player, event.player, s);
		},
		async cost(event, trigger, player) {
			const s = player.storage.threed_suchou_state || 0;
			const target = trigger.player;
			const desc = lib.threedSuchouClauses[s];
			const prompt2 = s === 0 ? `弃置${get.translation(target)}的一张牌` : s === 1 ? "从弃牌堆中获得一张【杀】" : `杀死${get.translation(target)}并失去【夙雠】`;
			event.result = await player
				.chooseBool(get.prompt("threed_suchou", target), `${desc}（${prompt2}）`)
				.set("ai", () => {
					const me = get.player();
					const evt = get.event();
					const t = evt.getParent()._trigger.player;
					const state = me.storage.threed_suchou_state || 0;
					const att = get.attitude(me, t);
					if (state === 0) return att < 0;
					if (state === 1) return true;
					return att < 0;
				})
				.forResult();
		},
		logTarget: "player",
		async content(event, trigger, player) {
			const s = player.storage.threed_suchou_state || 0;
			const target = trigger.player;
			// 「对相同角色连续造成伤害」：首击视为连续序列的开启（last 无记录也算连续），
			// 之后每次对同一角色伤害都推进；中途伤害别的角色则本次不推进（last 更新为新目标）。
			// 修复前 `last === target` 导致首击永远不转 1 态（用户实锤：第二次伤害仍停在 0 态）。
			const isConsecutive = player.storage.threed_suchou_last == null || player.storage.threed_suchou_last === target;
			player.storage.threed_suchou_last = target;
			player.storage.threed_suchou_lastEvt = trigger;
			if (s === 0) {
				if (target.isIn() && target.countDiscardableCards(player, "he") > 0) {
					await player.discardPlayerCard(target, "he", true);
				}
			} else if (s === 1) {
				const sha = get.discardPile((card) => get.name(card, false) === "sha");
				if (sha) {
					await player.gain(sha, "gain2");
				}
			} else {
				if (target.isIn()) {
					await target.die({ source: player });
				}
				if (player.hasSkill("threed_suchou")) {
					await player.removeSkills("threed_suchou");
				}
				return;
			}
			if (isConsecutive && player.hasSkill("threed_suchou")) {
				player.storage.threed_suchou_state = s + 1;
				lib.skill.threed_suchou.refreshMark(player);
			}
		},
		subSkill: {
			track: {
				charlotte: true,
				forced: true,
				silent: true,
				popup: false,
				lastDo: true,
				trigger: {
					source: "damageSource",
				},
				filter(event, player) {
					return Boolean(event.player && event.player !== player);
				},
				async content(event, trigger, player) {
					if (player.storage.threed_suchou_lastEvt !== trigger) {
						player.storage.threed_suchou_lastEvt = trigger;
						player.storage.threed_suchou_last = trigger.player;
						if (player.hasSkill("threed_suchou")) {
							lib.skill.threed_suchou.refreshMark(player);
						}
					}
				},
			},
			reset: {
				charlotte: true,
				forced: true,
				locked: false,
				popup: false,
				trigger: {
					player: "damageEnd",
				},
				filter(event, player) {
					return (player.storage.threed_suchou_state || 0) !== 0 || player.storage.threed_suchou_last != null;
				},
				async content(event, trigger, player) {
					const s = player.storage.threed_suchou_state || 0;
					if (s !== 0) {
						player.logSkill("threed_suchou");
						if (player.hasCard((card) => get.name(card, player) === "sha" && player.canRecast(card), "hs")) {
							const res = await player
								.chooseCard(
									"hs",
									[1, Infinity],
									"夙雠：是否先重铸任意张【杀】？",
									(card, player2) => get.name(card, player2) === "sha" && player2.canRecast(card),
									"allowChooseAll"
								)
								.set("ai", (card) => 6 - get.value(card, get.player()))
								.forResult();
							if (res?.bool && res.cards?.length) {
								await player.recast(res.cards);
							}
						}
					}
					player.storage.threed_suchou_state = 0;
					delete player.storage.threed_suchou_last;
					delete player.storage.threed_suchou_lastEvt;
					if (player.hasSkill("threed_suchou")) {
						lib.skill.threed_suchou.refreshMark(player);
					}
					if (s !== 0) {
						game.log(player, "重置了", "#y夙雠");
					}
				},
			},
		},
	},
	threed_zhiqu: {
		audio: 2,
		forced: true,
		zhuanhuanji(player, skill) {
			player.storage[skill] = (lib.threedZhiquState(player) + 1) % 3;
		},
		init(player) {
			if (typeof player.storage.threed_zhiqu !== "number") player.storage.threed_zhiqu = 0;
		},
		mark: true,
		marktext: "驱",
		intro: {
			name: "直驱",
			markcount(storage, player) {
				return lib.threedZhiquState(player) + 1;
			},
			content(storage, player) {
				const state = lib.threedZhiquState(player);
				const ignore = lib.threedZhiquIgnores(player).map((index) => lib.threedZhiquLabels[index]).join("、");
				return `<li>当前转换项：${lib.threedZhiquLabels[state]}<br><li>本张即时牌无视：${ignore}`;
			},
		},
		trigger: { player: "useCard1" },
		// silent：本技能每张即时牌都会触发，不要每次都播技能动画/刷日志
		silent: true,
		filter(event, player) {
			return lib.threedZhiquIsInstant(event.card);
		},
		async content(event, trigger, player) {
			const state = lib.threedZhiquState(player);
			// 当前项本身常驻生效（mod 已在选牌/选目标阶段放行），这里只做 ①「无视次数」的结算期补偿。
			const ignores = new Set([state]);
			// ②「额外触发序号小于当前项的任意项效果」——在**使用牌时**（本 useCard1 时机）询问，
			// 且只列出对这张牌**真正有意义**的项；一项都没有就完全不弹（用户要求）。
			// 注意：能被额外触发的只有 ①②（③ 序号最大，不可能是"下位项"），见 threedZhiquMeaningful。
			const candidates = lib.threedZhiquExtraChoices(player, trigger.card);
			if (candidates.length) {
				const labels = candidates.map((index) => `选项${index + 1}：${lib.threedZhiquLabels[index]}`);
				const result = await player
					.chooseButton(
						[
							"直驱：是否额外触发序号小于当前项的任意项效果？（确认后，本张即时牌结算时每名目标依次弃置你与其各一张牌）",
							[labels, "textbutton"],
						],
						[0, labels.length]
					)
					.set("ai", (button) => {
						const me = get.player();
						const idx = candidates[labels.indexOf(button.link)];
						if (idx !== 0) return 0; // ②无视距离在 useCard1 已无法影响目标选择
						if (!me.isPhaseUsing()) return 0;
						const trig = get.event().getTrigger();
						const nm = trig?.card?.name;
						if (!nm) return 0;
						const moreSame = me.countCards("hs", (c) => c !== trig.card && !trig.cards?.includes(c) && get.name(c, me) === nm && me.hasUseTarget(c, null, false));
						if (!moreSame) return 0;
						const targets = (trig?.targets || []).filter((t) => t && t.isIn());
						const enemyCount = targets.filter((t) => get.attitude(me, t) < 0 && t.countCards("he") > 0).length;
						const allyCount = targets.filter((t) => get.attitude(me, t) > 0 && t.countCards("he") > 0).length;
						const myLoss = Math.min(targets.length, me.countCards("he")) * 4.5;
						const net = 5 + enemyCount * 5 - allyCount * 5.5 - myLoss;
						return net > 0 ? net : 0;
					})
					.forResult();
				if (result?.bool && result.links?.length) {
					for (const link of result.links) {
						const index = labels.indexOf(link);
						if (index >= 0 && candidates[index] != null) ignores.add(candidates[index]);
					}
				}
			}
			// ① 无视次数：把本张牌的使用次数退回去（addCount=false 让引擎不计次）
			if (ignores.has(0) && trigger.addCount !== false) {
				trigger.addCount = false;
				const stat = player.getStat().card;
				const name = trigger.card?.name;
				if (typeof stat[name] === "number") stat[name]--;
			}
			// ② 无视距离：无需在此处理——mod.targetInRange 已在选目标阶段放行。
			// ③ 无视目标数：序号最大，**只可能是当前项**（不可能是"下位项"，见 threedZhiquMeaningful 的说明），
			//    已在选目标阶段由 mod.selectTarget 放开，这里不需要也不能补。
			// 「然后每名目标依次弃置你与其各一张牌」——仅在实际额外触发了下位项时才执行
			if (ignores.size > 1) {
				const targets = (trigger.targets || []).filter((target) => target && target.isIn()).sortBySeat();
				for (const target of targets) {
					if (!player.isIn() || !target.isIn()) continue;
					if (player.countCards("he") > 0) await target.discardPlayerCard(player, "he", true);
					if (player.isIn() && target.isIn() && target.countCards("he") > 0) await target.chooseToDiscard("he", true);
				}
				game.log(player, "额外触发了“直驱”的下位效果");
			}
			player.changeZhuanhuanji("threed_zhiqu");
		},
		mod: {
			cardUsable(card, player, num) {
				if (!lib.threedZhiquIsInstant(card)) return;
				if (lib.threedZhiquIgnores(player).includes(0)) return Infinity;
			},
			targetInRange(card, player) {
				if (!lib.threedZhiquIsInstant(card)) return;
				if (lib.threedZhiquIgnores(player).includes(1)) return true;
			},
			selectTarget(card, player, range) {
				if (!lib.threedZhiquIsInstant(card)) return;
				if (lib.threedZhiquIgnores(player).includes(2)) range[1] = game.countPlayer();
			},
		},
	},
	threed_sisheng: {
		audio: 2,
		enable: "chooseToUse",
		getList(event, player) {
			return get.inpileVCardList((info) => {
				if (info[0] !== "basic") return false;
				return event.filterCard(get.autoViewAs({ name: info[2], nature: info[3] }, "unsure"), player, event);
			});
		},
		filter(event, player) {
			if (player.countCards("h") !== 1 && player.countCards("he") < 3) return false;
			return get.info("threed_sisheng").getList(event, player).length > 0;
		},
		hiddenCard(player, name) {
			return (player.countCards("h") === 1 || player.countCards("he") >= 3) && get.type(name) === "basic";
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("死生", [get.info("threed_sisheng").getList(event, player), "vcard"], "hidden");
			},
			check(button) {
				const me = get.player();
				const evt = get.event();
				const parent = evt && typeof evt.getParent === "function" ? evt.getParent() : null;
				if (!parent || parent.type !== "phase") return 1;
				const vcard = get.autoViewAs({ name: button.link[2], nature: button.link[3] }, "unsure");
				const useVal = me.getUseValue(vcard) || 0;
				if (useVal <= 0) return 0;
				if (me.countCards("h") === 1) {
					const roundBonus = me.storage.threed_sisheng_round !== game.roundNumber ? 6 : 0;
					const handLoss = get.value(me.getCards("h")[0], me);
					return useVal + roundBonus - handLoss * 0.6;
				}
				const worst3 = me
					.getCards("he")
					.slice()
					.sort((a, b) => get.value(a, me) - get.value(b, me))
					.slice(0, 3)
					.reduce((s, c) => s + get.value(c, me), 0);
				return useVal - worst3;
			},
			prompt(links) {
				return `###死生###<div class="text center">将三张牌或最后一张手牌当【${get.translation(links[0][2])}】使用</div>`;
			},
			backup(links) {
				return {
					audio: "threed_sisheng",
					filterCard: true,
					complexCard: true,
					selectCard() {
						const player = get.player();
						return player.countCards("h") === 1 ? [1, 3] : 3;
					},
					filterOk() {
						const player = get.player();
						const cards = ui.selected.cards || [];
						if (cards.length === 1) return player.countCards("h") === 1 && get.position(cards[0]) === "h";
						return cards.length === 3;
					},
					check(card) {
						const me = get.player();
						if (me.countCards("h") === 1 && get.position(card) === "h") {
							return ui.selected.cards.length ? -1 : 100 - get.value(card, me);
						}
						if (me.countCards("h") === 1 && ui.selected.cards.some((c) => get.position(c) === "h")) return -1;
						return 15 - get.value(card, me);
					},
					ai1(card) {
						const me = get.player();
						if (me.countCards("h") === 1 && get.position(card) === "h") {
							return ui.selected.cards.length ? -1 : 100 - get.value(card, me);
						}
						if (me.countCards("h") === 1 && ui.selected.cards.some((c) => get.position(c) === "h")) return -1;
						return 15 - get.value(card, me);
					},
					position: "he",
					log: false,
					viewAs: { name: links[0][2], nature: links[0][3] },
					async precontent(event, trigger, player) {
						player.logSkill("threed_sisheng");
						const cards = event.result?.cards || [];
						const handUsed = cards.filter((c) => get.position(c) === "h").length;
						player.storage.threed_sisheng_pending = handUsed > 0 && handUsed === player.countCards("h");
					},
				};
			},
		},
		group: ["threed_sisheng_draw"],
		ai: {
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, arg) {
				if (arg === "respond") return false;
				return player.countCards("h") === 1 || player.countCards("he") >= 3;
			},
			order(item, player) {
				const me = player || get.player();
				const evt = _status.event;
				if (!evt || evt.type !== "phase") return 1;
				const list = get.info("threed_sisheng").getList(evt, me);
				if (!list.length) return 0;
				let bestVal = 0, bestOrder = 0;
				for (const info of list) {
					const vcard = get.autoViewAs({ name: info[2], nature: info[3] }, "unsure");
					const v = me.getUseValue(vcard) || 0;
					if (v > bestVal) {
						bestVal = v;
						bestOrder = get.order(vcard, me) || 1;
					}
				}
				if (bestVal <= 0) return 0;
				if (me.countCards("h") === 1) {
					return me.storage.threed_sisheng_round !== game.roundNumber ? Math.max(8, bestOrder + 0.1) : Math.max(1, bestOrder - 0.1);
				}
				const worst3 = me
					.getCards("he")
					.slice()
					.sort((a, b) => get.value(a, me) - get.value(b, me))
					.slice(0, 3)
					.reduce((s, c) => s + get.value(c, me), 0);
				return bestVal > worst3 ? Math.max(1, bestOrder - 0.2) : 0;
			},
		},
		subSkill: {
			draw: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					const pending = Boolean(player.storage.threed_sisheng_pending);
					delete player.storage.threed_sisheng_pending;
					return event.skill === "threed_sisheng_backup" && pending && player.countCards("h") === 0 && player.storage.threed_sisheng_round !== game.roundNumber;
				},
				async content(event, trigger, player) {
					player.storage.threed_sisheng_round = game.roundNumber;
					const turn = _status.currentPhase;
					game.log(player, "本轮首次因“死生”失去所有手牌");
					if (!turn) {
						if (player.isIn()) await player.draw(3);
						return;
					}
					player.when({ global: "phaseEnd" }).filter((evt) => evt.player === turn).step(async (evt, trig, player2) => {
						if (player2.isIn()) await player2.draw(3);
					});
				},
			},
		},
	},
	threed_wuwang: {
		audio: 2,
		trigger: { global: "drawAfter" },
		filter(event, player) {
			if (player.storage.threed_wuwang_busy) return false;
			if (event.player === player || !event.player?.isIn()) return false;
			if (_status.currentPhase !== event.player) return false;
			if (!lib.threedWuwangCanUse(player)) return false;
			return Array.isArray(event.result?.cards) && event.result.cards.length > 0;
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const result = await player
				.chooseBool(get.prompt("threed_wuwang", target), "令其额外摸一张牌，然后你观看其此次获得的手牌并获得其中一张")
				.set("ai", () => {
					const me = get.player();
					const tar = get.event().getTrigger().player;
					return get.attitude(me, tar) < 0;
				})
				.forResult();
			if (result?.bool) {
				event.result = { bool: true, targets: [target] };
				lib.threedWuwangMark(player);
			}
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!target?.isIn() || !player.isIn()) return;
			const drawn = (trigger.result?.cards || []).slice();
			player.storage.threed_wuwang_busy = true;
			const extra = await target.draw(1);
			delete player.storage.threed_wuwang_busy;
			if (Array.isArray(extra?.result?.cards)) drawn.push(...extra.result.cards);
			if (!target.isIn() || !player.isIn()) return;
			const hand = drawn.filter((card) => get.position(card) === "h" && get.owner(card) === target && target.getCards("h").includes(card));
			if (!hand.length) return;
			player.logSkill("threed_wuwang", target);
			// 「观看其此次获得的手牌并获得其中一张」——观看与选牌一体：chooseCardButton 直接亮出牌面
			// 供点选（原生同款：白衣 diy.js:6001 / 养名 mobile.js:11601 / 虎翼 collab.js:8402）。
			// 原实现 viewCards + choosePlayerCard 两步有问题：choosePlayerCard 选他人手牌时牌面是背面，
			// 玩家根本看不到刚"观看"的内容。
			const pick = await player
				.chooseCardButton(hand, `诬罔：${get.translation(target)}此次获得的牌，获得其中一张`, true)
				.set("target", target)
				.set("ai", (button) => {
					const me = get.player();
					const tar = get.event().target;
					return get.value(button.link, me) + (tar && get.attitude(me, tar) < 0 ? get.value(button.link, tar) * 0.5 : 0);
				})
				.forResult();
			const gained = (pick?.links || []).filter((card) => get.position(card) === "h" && get.owner(card) === target);
			if (!gained.length || !player.isIn() || !target.isIn()) return;
			await player.gain(gained, target, "giveAuto");
			const rest = hand.filter((card) => !gained.includes(card) && get.position(card) === "h" && get.owner(card) === target);
			if (!rest.length || !target.isIn()) return;
			// 剩余的牌打「诬罔」tag：其于本回合内使用这些牌时，若诬罔拥有者可成为合法目标，可额外指定之。
			target.addGaintag(rest, lib.threedWuwangTag);
			target.storage.threed_wuwang_source = player;
			target.addTempSkill("threed_wuwang_extra", { global: "phaseEnd" });
		},
		subSkill: {
			extra: {
				charlotte: true,
				popup: false,
				trigger: { player: "useCard2" },
				filter(event, player) {
					const source = player.storage.threed_wuwang_source;
					if (!source?.isIn()) return false;
					// 「此次获得的牌」用牌上的「诬罔」tag 识别（eternal_ 跨区域保留，potwanglie 同款判定）
					if (!lib.threedWuwangHit(event)) return false;
					if (!event.targets || event.targets.includes(source)) return false;
					// 「诬罔拥有者可成为这些牌的合法目标」才能额外指定
					return lib.filter.targetEnabled2(event.card, player, source);
				},
				async cost(event, trigger, player) {
					const source = player.storage.threed_wuwang_source;
					const result = await player
						.chooseBool(`诬罔：是否额外指定${get.translation(source)}为目标？`)
						.set("ai", () => {
							const me = get.player();
							const src = me.storage.threed_wuwang_source;
							const trig = get.event().getTrigger();
							return Boolean(src?.isIn() && trig?.card && get.effect(src, trig.card, me, me) > 0);
						})
						.forResult();
					if (result?.bool) event.result = { bool: true };
				},
				async content(event, trigger, player) {
					const source = player.storage.threed_wuwang_source;
					if (!source?.isIn()) return;
					trigger.targets.add(source);
					if (Array.isArray(trigger.triggeredTargets2)) trigger.triggeredTargets2.add(source);
					game.log(player, "令", source, "成为了", trigger.card, "的额外目标");
				},
				onremove(player) {
					delete player.storage.threed_wuwang_source;
					// 清掉本回合牌上的「诬罔」tag（extra 到期 = 本回合结束；已离开该角色的牌不用清）
					player.removeGaintag(lib.threedWuwangTag);
				},
			},
		},
	},
	threed_dijie: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return lib.threedDijieCanUse(player) && player.countCards("h") > 0 && game.hasPlayer((target) => lib.skill.threed_dijie.filterTarget(null, player, target));
		},
		filterTarget(card, player, target) {
			return target !== player && player.canCompare(target);
		},
		async content(event, trigger, player) {
			const target = event.target;
			if (!target?.isIn() || !player.canCompare(target)) return;
			let useA = false;
			player
				.when("chooseToCompareBegin")
				.filter((evt2) => evt2.player === player && evt2.target === target)
				.step(async (evt2) => {
					const ask = await player
						.chooseBool("抵讦：是否令所有拼点牌的点数均视为A？")
						.set("ai", () => {
							const me = get.player();
							const alive = game.filterPlayer((p) => p.isIn());
							if (!alive.length) return false;
							const maxC = Math.max(...alive.map((p) => p.countCards("h")));
							const mxs = alive.filter((p) => p.countCards("h") === maxC);
							if (mxs.some((m) => get.attitude(me, m) < 0 && m.countCards("h", "sha") > 0)) return false;
							const shaCard = { name: "sha", isCard: true };
							return get.effect(target, shaCard, me, me) > 0 && mxs.some((m) => get.attitude(me, m) > 0 && m.countCards("h", (c) => get.name(c) === "sha" && m.canUse(c, target, false, false)) > 0);
						})
						.forResult();
					if (ask?.bool) {
						useA = true;
						evt2.threedDijieUseA = true;
					}
				});
			lib.threedDijieMark(player);
			const result = await player
				.chooseToCompare(target)
				.set("ai", (card) => {
					const me = get.player();
					const evt = get.event();
					const cmp = evt.name === "chooseToCompare" ? evt : evt.getParent("chooseToCompare");
					if (cmp?.threedDijieUseA && me === player) return 10 - get.value(card, me);
					return get.number(card, me) * 1.5 - get.value(card, me) * 0.3;
				})
				.forResult();
			if (!result || result.cancelled || (!result.player && !result.target)) return;
			const winner = useA ? null : result.winner;
			const participants = [player, target].filter((current) => current.isIn());
			const losers = participants.filter((current) => current !== winner);
			if (!losers.length) return;
			const allAlive = game.filterPlayer((current) => current.isIn());
			if (!allAlive.length) return;
			const maxCount = Math.max(...allAlive.map((p) => p.countCards("h")));
			const maxers = allAlive.filter((p) => p.countCards("h") === maxCount).sortBySeat();
			for (const maxer of maxers) {
				for (const loser of losers) {
					if (!maxer.isIn() || !loser.isIn()) break;
					if (!maxer.countCards("h", (card) => get.name(card) === "sha" && maxer.canUse(card, loser, false, false))) continue;
					const confirm = await maxer
						.chooseBool(`抵讦：是否对${get.translation(loser)}使用一张【杀】？（不计入次数、无距离限制）`)
						.set("ai", () => {
							const me = get.player();
							return me.getCards("h").some((c) => get.name(c) === "sha" && me.canUse(c, loser, false, false) && get.effect(loser, c, me, me) > 0);
						})
						.forResult();
					if (!confirm?.bool) continue;
					// 选一张实体【杀】
					const pick = await maxer
						.chooseCard("h", true, 1, `抵讦：选择一张【杀】对${get.translation(loser)}使用`, (card) => get.name(card) === "sha")
						.set("ai", (card) => {
							const me = get.player();
							return get.effect(loser, card, me, me) * 2 - get.value(card, me) * 0.2;
						})
						.forResult();
					const card = pick?.cards?.[0];
					if (!card || get.name(card) !== "sha") continue;
					await maxer.useCard(get.autoViewAs({ name: "sha", isCard: true }, [card]), [card], loser, false);
				}
			}
		},
		group: ["threed_dijie_reset"],
		ai: {
			order: 4,
			result: {
				target(player, target) {
					if (get.attitude(player, target) >= 0) return -2;
					const alive = game.filterPlayer((p) => p.isIn());
					const maxC = Math.max(...alive.map((p) => p.countCards("h")));
					const mxs = alive.filter((p) => p.countCards("h") === maxC);
					const enemyMax = mxs.some((m) => get.attitude(player, m) < 0 && m.countCards("h") > 0);
					if (enemyMax && !player.hasSkill("threed_zhuanyu")) return -1;
					const shaEff = get.effect(target, { name: "sha", isCard: true }, player, player);
					if (shaEff <= 0) return -1;
					const allyHasSha = mxs.some((m) => get.attitude(player, m) > 0 && m.countCards("h", (c) => get.name(c) === "sha" && m.canUse(c, target, false, false)) > 0);
					if (player.hasSkill("threed_zhuanyu") && !player.storage.threed_dijie_reached) return allyHasSha ? 2 : 0.8;
					return allyHasSha ? 1.5 : 0.2;
				},
			},
		},
		subSkill: {
			reset: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "phaseUseEnd" },
				content(event, trigger, player) {
					delete player.storage.threed_dijie_count;
				},
			},
		},
	},
	threed_zhuanyu: {
		audio: 2,
		forced: true,
		locked: true,
		init(player) {
			if (typeof player.storage.threed_wuwang_limit !== "number") player.storage.threed_wuwang_limit = 1;
			if (typeof player.storage.threed_dijie_limit !== "number") player.storage.threed_dijie_limit = 1;
		},
		trigger: { global: "roundEnd" },
		filter(event, player) {
			return player.isIn();
		},
		async content(event, trigger, player) {
			const wuwang = lib.threedWuwangUsed(player) >= lib.threedWuwangLimit(player);
			const dijie = Boolean(player.storage.threed_dijie_reached);
			if (wuwang && dijie) {
				player.storage.threed_wuwang_limit = lib.threedWuwangLimit(player) + 1;
				player.storage.threed_dijie_limit = lib.threedDijieLimit(player) + 1;
				game.log(player, "的“诬罔”“抵讦”发动次数上限均+1");
			} else if (player.isIn()) {
				player.logSkill("threed_zhuanyu");
				await player.loseHp();
			}
			delete player.storage.threed_wuwang_rec;
			delete player.storage.threed_dijie_count;
			delete player.storage.threed_dijie_reached;
		},
		onremove(player) {
			delete player.storage.threed_wuwang_limit;
			delete player.storage.threed_dijie_limit;
			delete player.storage.threed_wuwang_rec;
			delete player.storage.threed_dijie_count;
			delete player.storage.threed_dijie_reached;
		},
	},
	// ===== 以下技能来自 threed_15j_huoyi.js =====
	threed_yujing: {
		audio: 2,
		mark: true,
		marktext: "御",
		intro: {
			name: "御境",
			content(storage, player) {
				const round = lib.threedHuoyiRoundBanned(player) ? "已失效" : "可发动";
				const turn = lib.threedHuoyiTurnBanned(player) ? "不能发动" : "可发动";
				const swap = lib.threedHuoyiSwapped(player) ? "已交换：较长路径经过主公、较短路径经过你" : "未交换：较长路径经过你、较短路径经过主公";
				return `<li>本轮：${round}<br><li>本回合：${turn}<br><li>${swap}`;
			},
		},
		trigger: {
			global: "useCard",
		},
		logTarget: "player",
		filter(event, player) {
			// 失效门判载体（不能判 player.hasSkill("threed_yujing")：disableSkill 后主技能已被
			// game.filterSkills 从 getSkills() 摘除，hasSkill 恒 false —— 见 docs/坑-技能失效与标记显示.md）
			if (player.hasSkill("threed_yujing_offRound") || player.hasSkill("threed_yujing_offTurn")) {
				return false;
			}
			return Boolean(lib.threedHuoyiMatch(event, player));
		},
		async cost(event, trigger, player) {
			let effect = 0;
			for (const target of trigger.targets || []) {
				if (target && target.isIn()) {
					effect += get.effect(target, trigger.card, trigger.player, player);
				}
			}
			event.result = await player
				.chooseBool(get.prompt("threed_yujing", trigger.player), `令${get.translation(trigger.card)}于指定目标后无效；然后你可令你、主公与未受伤的目标角色依次各获得${get.translation(trigger.player)}一张牌`)
				.set("eff", effect)
				.set("ai", () => get.event().eff < 0)
				.forResult();
		},
		async content(event, trigger, player) {
			const context = lib.threedHuoyiMatch(trigger, player);
			if (!context) {
				return;
			}
			const source = trigger.player;
			const targets = (trigger.targets || []).slice();
			// ① 令此牌无效（同 dcchongwang huicui.js:12505-12508）
			if (Array.isArray(trigger.targets)) {
				trigger.targets.length = 0;
			}
			trigger.all_excluded = true;
			game.log(trigger.card, "被", player, "的", "#g【御境】", "无效了");
			// ② 上述角色 = 你、主公、未受伤的目标角色（去重、按座次）
			const receivers = [];
			for (const target of [player, context.lord, ...targets.filter((current) => current.hp >= current.maxHp)]) {
				if (target && target.isIn() && !receivers.includes(target)) {
					receivers.push(target);
				}
			}
			if (!receivers.length || !source || !source.isIn() || !source.countCards("he")) {
				return;
			}
			receivers.sortBySeat();
			const result = await player
				.chooseBool(`御境：是否令${get.translation(receivers)}依次各获得${get.translation(source)}一张牌？`, "若如此做，“御境”于本轮内失效")
				.set("src", source)
				.set("recs", receivers)
				.set("ai", () => {
					const me = get.player();
					const src = get.event().src;
					const recs = get.event().recs || [];
					const actual = recs.slice(0, src.countCards("he"));
					const gainNet = actual.reduce((s, r) => s + get.sgn(get.attitude(me, r)), 0) - get.sgn(get.attitude(me, src)) * actual.length;
					return gainNet > 0;
				})
				.forResult();
			if (!result || !result.bool) {
				return;
			}
			let gained = false;
			for (const receiver of receivers) {
				if (!receiver.isIn() || !source.isIn() || !source.countCards("he")) {
					continue;
				}
				const gainEvent = await receiver
					.gainPlayerCard(source, "he", true, `御境：${get.translation(receiver)}获得${get.translation(source)}一张牌`)
					.forResult();
				if (gainEvent && Array.isArray(gainEvent.cards) && gainEvent.cards.length) {
					gained = true;
				}
			}
			// ③ 若如此做，御境于本轮内失效
			if (!gained) {
				return;
			}
			// 失效呈现按 docs/坑-技能失效与标记显示.md 写法 A：
			// disableSkill 让「御境」描述变灰 + 功能真正失效；载体技能承载恢复（本轮结束自动摘除 → onremove 里 enableSkill）。
			// 载体不进 group（disableSkill 会沿 group 级联禁用，连恢复器一起砸掉）。
			player.disableSkill("threed_yujing_offRound", "threed_yujing");
			player.addTempSkill("threed_yujing_offRound", "roundEnd");
			player.storage.threed_yujing_offRound = lib.threedHuoyiRoundKey();
			game.log(player, "的", "#g【御境】", "于本轮内失效");
			// 刷新 mark 浮窗（此时主技能已被 filterSkills 摘除，hasSkill 恒 false，不能拿它当门）
			player.markSkill("threed_yujing");
		},
		onremove(player) {
			delete player.storage.threed_yujing_offRound;
			delete player.storage.threed_yujing_offTurn;
			delete player.storage.threed_yujing_swapTurn;
			// 技能被移除（如被换将/失去）时兜底恢复，避免禁用表残留导致重新获得后仍是灰的
			player.enableSkill("threed_yujing_offRound");
			player.enableSkill("threed_yujing_offTurn");
			player.removeSkill("threed_yujing_offRound");
			player.removeSkill("threed_yujing_offTurn");
		},
	},

	// === 御境 · 失效载体（写法 A：disableSkill 变灰，载体只承载恢复）===
	// 两个载体都**不能**放进 threed_yujing 的 group：disableSkill 会沿 group 级联禁用子技能
	// （player.js:11262-11265），恢复器会被一起禁掉，本轮/本回合永远不恢复。
	// 也不挂 mark：「失效」的呈现就是描述变灰本身，再挂标记属多余呈现（颂酒同款口径）。
	threed_yujing_offRound: {
		charlotte: true,
		// addTempSkill(..., "roundEnd") 到期自动 removeSkill → 这里统一恢复
		onremove(player) {
			player.enableSkill("threed_yujing_offRound");
		},
	},

	threed_yujing_offTurn: {
		charlotte: true,
		// addTempSkill(..., "phaseAfter") 到期自动 removeSkill → 这里统一恢复
		onremove(player) {
			player.enableSkill("threed_yujing_offTurn");
		},
	},

	threed_wangling2: {
		audio: 2,
		trigger: {
			global: "useCardToTarget",
		},
		logTarget: "target",
		filter(event, player) {
			if (!event.card || event.card.name !== "sha") {
				return false;
			}
			const lord = lib.threedHuoyiLord(player);
			if (!lord || event.target !== lord) {
				return false;
			}
			// 望陵只要「御境」还在武将牌上即可发动（御境失效≠失去御境），
			// 故判 skills 数组而不是 hasSkill（后者会被 disableSkill 的 filterSkills 摘掉而恒 false）
			if (!player.skills.includes("threed_yujing")) {
				return false;
			}
			// 同 threed_yujing：失效门判载体，不判主技能（主技能被禁用后 hasSkill 恒 false）
			return !player.hasSkill("threed_yujing_offRound") && !player.hasSkill("threed_yujing_offTurn");
		},
		async cost(event, trigger, player) {
			const lord = trigger.target;
			event.result = await player
				.chooseBool(get.prompt("threed_wangling2", lord), "于本回合内交换“御境”的两项宾语：较长路径经过主公、较短路径经过你")
				.set("att", get.attitude(player, lord))
				.set("ai", () => get.event().att > 0)
				.forResult();
		},
		async content(event, trigger, player) {
			const lord = trigger.target;
			player.storage.threed_yujing_swapTurn = lib.threedHuoyiTurnKey();
			game.log(player, "交换了", "#g【御境】", "的两项宾语：较长路径经过主公、较短路径经过你");
			player.markSkill("threed_yujing");
			if (!lord || !lord.isIn()) {
				return;
			}
			const result = await lord
				.chooseBool(`${get.translation(player)}发动了【望陵】`, `是否摸两张牌，并令${get.translation(player)}本回合内不能发动“御境”？`)
				.set("att", get.attitude(lord, player))
				.set("ai", () => {
					const me = get.player();
					if (get.event().att <= 0) return true;
					const hasShan = me.countCards("hs", (c) => get.name(c, me) === "shan") > 0;
					if (me.hp >= 3 && hasShan && me.needsToDiscard() > 2) return false;
					return true;
				})
				.forResult();
			if (!result || !result.bool) {
				return;
			}
			await lord.draw(2);
			// 同上：失效走 disableSkill（描述变灰 + 功能失效），载体承载到本回合结束的恢复
			player.disableSkill("threed_yujing_offTurn", "threed_yujing");
			player.addTempSkill("threed_yujing_offTurn", "phaseAfter");
			player.storage.threed_yujing_offTurn = lib.threedHuoyiTurnKey();
			game.log(lord, "令", player, "本回合内不能发动", "#g【御境】");
			player.markSkill("threed_yujing");
		},
	},
	threed_jizhu: {
		audio: 2,
		trigger: { player: ["useCardAfter", "respondAfter"] },
		filter(event, player) {
			if (!Array.isArray(event.cards) || event.cards.length !== 1) return false;
			const card = event.cards[0];
			if (!card || get.itemtype(card) !== "card") return false;
			return lib.threedJizhuNameLength(event.card || card) > 0;
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("threed_jizhu"), "亮出牌堆顶的一张牌，若其与你此次使用或打出的牌牌名字数相等，将这两张牌交给一名非当前回合角色")
				.set("ai", () => {
					const me = get.player();
					return game.hasPlayer((t) => t !== _status.currentPhase && t.isIn() && get.attitude(me, t) > 0);
				})
				.forResult();
			if (result?.bool) event.result = { bool: true };
		},
		async content(event, trigger, player) {
			const used = trigger.cards[0];
			const topCard = get.cards(1)[0];
			if (!used || !topCard || !player.isIn()) return;
			await game.cardsGotoOrdering([topCard]);
			player.logSkill("threed_jizhu");
			// 「亮出」而非「展示」：showCards 第 3 参 flashAnimation=true ⇒ 日志文案写「亮出了」
			// （content.js:8639 `isFlash ? "亮出了" : "展示了"`），与描述「亮出牌堆顶的牌」一致。
			await player.showCards([topCard], `${get.translation(player)}发动了【籍注】`, true);
			// ⚠️ 「亮出」= 牌**离开牌堆顶**（cardsGotoOrdering 已移入处理区）。不满足条件的去处是
			//    **弃牌堆**，绝不能放回牌堆顶——否则青龙刀连杀等连续发动时，每次 get.cards(1)
			//    取到的都是同一张牌（实测：三杀三亮同一张铁索、弃牌堆只有一张）。
			if (lib.threedJizhuNameLength(trigger.card || used) !== lib.threedJizhuNameLength(topCard)) {
				await game.cardsDiscard([topCard]);
				return;
			}
			if (!game.hasPlayer((target) => target !== _status.currentPhase && target.isIn())) {
				await game.cardsDiscard([topCard]);
				return;
			}
			const result = await player
				.chooseTarget(
					`籍注：将${get.translation(used)}与${get.translation(topCard)}交给一名非当前回合角色`,
					true,
					(card, player2, target) => target !== _status.currentPhase && target.isIn()
				)
				.set("ai", (target) => {
					const me = get.player();
					const att = get.attitude(me, target);
					if (att <= 0) return att;
					const nogainScale = target.hasSkillTag("nogain") ? 0.2 : 1;
					const overflowPenalty = target.needsToDiscard() > 0 ? -0.5 : 0.5;
					return att * nogainScale + (target === me ? 1 : 0) + overflowPenalty;
				})
				.forResult();
			if (!result?.targets?.length) {
				await game.cardsDiscard([topCard]);
				return;
			}
			const target = result.targets[0];
			if (!target.isIn()) {
				await game.cardsDiscard([topCard]);
				return;
			}
			player.line(target);
			await target.gain([used, topCard], "gain2");
			game.log(player, "将", [used, topCard], "交给了", target);
		},
	},
	threed_chunjiu: {
		audio: 2,
		forced: true,
		locked: true,
		mod: {
			cardname(card, player, name) {
				if (name !== "tao" && name !== "jiu") return;
				if (player.hp >= player.maxHp) return "wuzhong";
			},
		},
	},
	threed_jutu: {
		audio: 2,
		trigger: { player: "phaseDrawBegin2" },
		async cost(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("threed_jutu"), "改为摸四张牌，然后明置这些牌且令这些牌不计入手牌上限")
				.set("ai", () => (get.event().getTrigger()?.num || 0) < 4)
				.forResult();
			if (result?.bool) event.result = { bool: true };
		},
		async content(event, trigger, player) {
			trigger.num = 4;
			player.storage.threed_jutu_pending = true;
			player.logSkill("threed_jutu");
		},
		group: ["threed_jutu_reveal", "threed_jutu_clear"],
		mod: {
			maxHandcard(player, num) {
				return num + player.countCards("h", (card) => card.hasGaintag(lib.threedJutuTag));
			},
			cardname(card, player, name) {
				if (player.storage.threed_yixu_use === card) return;
				if (get.itemtype(card) !== "card" || get.position(card) !== "h" || !card.hasGaintag(lib.threedJutuTag)) return;
				const info = lib.card[name];
				if (!info) return;
				if (info.type === "basic") return "shan";
				if (info.type === "trick") return "wuxie";
			},
		},
		subSkill: {
			reveal: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "drawAfter" },
				filter(event, player) {
					return Boolean(player.storage.threed_jutu_pending) && Array.isArray(event.result?.cards) && event.result.cards.length > 0;
				},
				async content(event, trigger, player) {
					delete player.storage.threed_jutu_pending;
					const cards = (trigger.result?.cards || []).filter((card) => player.getCards("h").includes(card));
					if (!cards.length) return;
					// 明置（引擎标准）：牌留在手牌区、对所有人持续可见（visible_ tag；拾猎 addShownCards 同款）
					await player.addShownCards(cards, lib.threedJutuTag);
					game.log(player, "明置了", cards);
				},
			},
			clear: {
				charlotte: true,
				forced: true,
				popup: false,
				silent: true,
				trigger: { player: "phaseDrawAfter" },
				filter(event, player) {
					return Boolean(player.storage.threed_jutu_pending);
				},
				async content(event, trigger, player) {
					delete player.storage.threed_jutu_pending;
				},
			},
		},
	},
	threed_yixu: {
		audio: 2,
		enable: "phaseUse",
		usableCards(player, record) {
			return lib.threedLiuzhangRevealed(player, record).filter((card) => {
				const prev = player.storage.threed_yixu_use;
				player.storage.threed_yixu_use = card;
				try {
					return player.hasUseTarget(card);
				} finally {
					if (prev === undefined) delete player.storage.threed_yixu_use;
					else player.storage.threed_yixu_use = prev;
				}
			});
		},
		filter(event, player) {
			if ((!player.isUnderControl(true) || _status.auto) && player.storage.threed_yixu_ai_ban === game.phaseNumber) return false;
			const record = player.storage.threed_yixu_type;
			return lib.skill.threed_yixu.usableCards(player, record).length > 0;
		},
		async content(event, trigger, player) {
			const record = player.storage.threed_yixu_type;
			const cards = lib.skill.threed_yixu.usableCards(player, record);
			if (!cards.length) return;
			const evalCard = (me, c) => {
				const prev = me.storage.threed_yixu_use;
				me.storage.threed_yixu_use = c;
				try {
					return me.getUseValue(c) || 0;
				} finally {
					if (prev === undefined) delete me.storage.threed_yixu_use;
					else me.storage.threed_yixu_use = prev;
				}
			};
			const result = await player
				.chooseCard("h", false, 1, `疑絮：将一张明置${record ? get.translation(record) + "牌" : "牌"}当之原牌使用（目标上限+1）`, (card) => cards.includes(card))
				.set("ai", (card) => {
					const me = get.player();
					const val = evalCard(me, card);
					if (val <= 0) return -1;
					let typeBonus = 0;
					if (!me.storage.threed_yixu_type) {
						const t2 = get.type2(card, me);
						for (const other of cards) {
							if (other !== card && get.type2(other, me) === t2) {
								const ov = evalCard(me, other);
								if (ov > 0) typeBonus += ov * 0.4;
							}
						}
					}
					return val + typeBonus;
				})
				.forResult();
			if (!result?.bool || !result.cards?.length) {
				if (!player.isUnderControl(true) || _status.auto) player.storage.threed_yixu_ai_ban = game.phaseNumber;
				return;
			}
			const card = result.cards[0];
			if (!player.getCards("h").includes(card)) return;
			player.storage.threed_yixu_use = card;
			const useResult = await player.chooseUseTarget({ card, forced: false, logSkill: "threed_yixu" }).forResult();
			delete player.storage.threed_yixu_use;
			if (useResult?.bool && get.position(card) !== "h" && !player.getCards("h").includes(card)) {
				player.storage.threed_yixu_type = get.type2(card, player);
			} else if (!player.isUnderControl(true) || _status.auto) {
				player.storage.threed_yixu_ai_ban = game.phaseNumber;
			}
		},
		group: ["threed_yixu_reset"],
		mod: {
			selectTarget(card, player, range) {
				if (player.storage.threed_yixu_use !== card) return;
				if (range[1] === -1) return;
				range[1]++;
			},
		},
		ai: {
			order(item, player) {
				const me = player || get.player();
				const cards = lib.skill.threed_yixu.usableCards(me, me.storage.threed_yixu_type);
				let bestOrder = 0;
				const prev = me.storage.threed_yixu_use;
				try {
					for (const c of cards) {
						me.storage.threed_yixu_use = c;
						if ((me.getUseValue(c) || 0) > 0) {
							bestOrder = Math.max(bestOrder, get.order(c, me) || 5);
						}
					}
				} finally {
					if (prev === undefined) delete me.storage.threed_yixu_use;
					else me.storage.threed_yixu_use = prev;
				}
				return bestOrder;
			},
			result: {
				player(player) {
					const cards = lib.skill.threed_yixu.usableCards(player, player.storage.threed_yixu_type);
					const prev = player.storage.threed_yixu_use;
					try {
						return cards.some((c) => {
							player.storage.threed_yixu_use = c;
							return (player.getUseValue(c) || 0) > 0;
						})
							? 1
							: 0;
					} finally {
						if (prev === undefined) delete player.storage.threed_yixu_use;
						else player.storage.threed_yixu_use = prev;
					}
				},
			},
		},
		subSkill: {
			reset: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "phaseUseEnd" },
				content(event, trigger, player) {
					delete player.storage.threed_yixu_type;
					delete player.storage.threed_yixu_use;
					delete player.storage.threed_yixu_ai_ban;
					if (player.hasSkill("threed_yixu")) player.unmarkSkill("threed_yixu");
				},
			},
		},
	},
	threed_yinlang: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			const phase = lib.threedYinlangPhase(event);
			return Boolean(phase) && lib.threedYinlangPool(phase).length > 0 && lib.threedYinlangTargets(player).length > 0;
		},
		async cost(event, trigger, player) {
			const result = await player
				.chooseBool(get.prompt("threed_yinlang"), "令此回合未成为你使用牌目标的角色依次获得本回合进入弃牌堆的一张牌")
				.set("ai", () => {
					const me = get.player();
					const evt = get.event().getTrigger();
					const phase = lib.threedYinlangPhase(evt);
					const pool = lib.threedYinlangPool(phase);
					const targets = lib.threedYinlangTargets(me).slice(0, pool.length);
					const net = targets.reduce((s, t) => s + get.sgn(get.attitude(me, t)), 0);
					return net > 0 || (targets.length === 1 && targets[0] === me);
				})
				.forResult();
			if (result?.bool) event.result = { bool: true };
		},
		async content(event, trigger, player) {
			const phase = lib.threedYinlangPhase(trigger);
			const pool = lib.threedYinlangPool(phase);
			if (!phase || !pool.length) return;
			player.logSkill("threed_yinlang");
			const targets = lib.threedYinlangTargets(player);
			for (const target of targets) {
				if (!target.isIn() || !player.isIn() || !pool.length) continue;
				const result = await player
					.chooseButton([`引狼：选择交给${get.translation(target)}的一张牌`, [pool.slice(), "card"]], true)
					.set("ai", (button) => {
						const me = get.player();
						const tar = get.event().target;
						const val = get.value(button.link, tar);
						if (get.attitude(me, tar) > 0) return val + 10;
						const shaRisk = get.name(button.link, false) === "sha" && me.hp <= 2 ? 4 : 0;
						return 20 - val - shaRisk;
					})
					.set("target", target)
					.forResult();
				const card = result?.links?.[0];
				if (!card) continue;
				const index = pool.indexOf(card);
				if (index >= 0) pool.splice(index, 1);
				if (get.position(card, true) !== "d") continue;
				player.line(target, "green");
				await target.gain(card, "gain2");
				if (get.name(card, false) === "sha" && target.isIn()) {
					// 「以此法获得的【杀】需被明置」：引擎标准明置（addShownCards，visible_ tag，
					// 牌留在手牌区对所有人持续可见——旧 threedMingzhi 无明置呈现，已废弃）。
					await target.addShownCards([card], lib.threedYinlangFaceup);
					// 加「引狼」牌 tag：之被使用时，使用者可令引狼拥有者成为额外目标（extra 子技读它）
					target.addGaintag([card], lib.threedYinlangTag);
					target.storage.threed_yinlang_source = player;
					target.addSkill("threed_yinlang_extra");
				}
			}
		},
		subSkill: {
			extra: {
				charlotte: true,
				popup: false,
				trigger: { player: "useCard2" },
				filter(event, player) {
					const source = player.storage.threed_yinlang_source;
					if (!source?.isIn()) return false;
					// 「以此法获得的【杀】」用牌上的「引狼」tag 识别（eternal_ 跨区域保留，potwanglie 同款判定）
					if (!lib.threedYinlangHit(event)) return false;
					if (!event.targets || event.targets.includes(source)) return false;
					// 「使用者可以令你成为额外目标」的合法目标判定
					return lib.filter.targetEnabled2(event.card, player, source);
				},
				async cost(event, trigger, player) {
					const source = player.storage.threed_yinlang_source;
					const result = await player
						.chooseBool(`引狼：是否令${get.translation(source)}成为${get.translation(trigger.card)}的额外目标？`)
						.set("ai", () => {
							const me = get.player();
							const src = me.storage.threed_yinlang_source;
							const trig = get.event().getTrigger();
							return Boolean(src?.isIn() && trig?.card && get.effect(src, trig.card, me, me) > 0);
						})
						.forResult();
					if (result?.bool) event.result = { bool: true };
				},
				async content(event, trigger, player) {
					const source = player.storage.threed_yinlang_source;
					if (source?.isIn() && trigger.targets && !trigger.targets.includes(source)) {
						trigger.targets.add(source);
						if (Array.isArray(trigger.triggeredTargets2)) trigger.triggeredTargets2.add(source);
						game.log(player, "令", source, "成为了", trigger.card, "的额外目标");
					}
					// 「引狼」tag 用一次即移除：这张获得的【杀】只有第一次被使用时才触发（此后被任何人
					// 再获得再使用都不再命中，符合「以此法获得的【杀】…之被使用时」的一次性语义）。
					// removeGaintag 对任意位置的牌生效（弃牌堆里的也要清，防二次获得再触发）。
					const hitCards = new Set();
					if (trigger.card?.hasGaintag?.(lib.threedYinlangTag)) hitCards.add(trigger.card);
					for (const c of trigger.card?.cards || []) {
						if (c?.hasGaintag?.(lib.threedYinlangTag)) hitCards.add(c);
					}
					for (const c of Array.isArray(trigger.cards) ? trigger.cards : []) {
						if (c?.hasGaintag?.(lib.threedYinlangTag)) hitCards.add(c);
					}
					for (const card of hitCards) player.removeGaintag(lib.threedYinlangTag, card);
				},
				onremove(player) {
					delete player.storage.threed_yinlang_source;
					// 引狼 tag 跟牌走：清掉该角色手牌上的引狼 tag（已离开手牌的牌不用清）
					player.removeGaintag(lib.threedYinlangTag);
				},
			},
		},
	},
	threed_fenyie: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0 && game.hasPlayer((target) => lib.skill.threed_fenyie.filterTarget(null, player, target));
		},
		filterTarget(card, player, target) {
			return target !== player && target.isIn() && target.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const target = event.target;
			if (!target?.isIn()) return;
			// 分队拼点（自建机制，见 lib.threedFenyieCompare）：选队 → 选牌 → 比两队点数总值
			const outcome = await lib.threedFenyieCompare(player, target);
			if (!outcome || outcome.tie) return;
			// 「胜方角色依次可以视为对一名不同的败方角色使用【杀】」
			//  · 依次 = 按座次逐个询问，可取消；
			//  · 不同的败方角色 = 每名败方最多被选一次；
			//  · 视为使用 = 凭空印牌；无距离限制、不计入使用次数（lib.threedFenyieSha）。
			const winners = outcome.winners.filter((current) => current.isIn()).sortBySeat();
			const available = outcome.losers.filter((current) => current.isIn());
			for (const winner of winners) {
				if (!winner.isIn() || !available.length) continue;
				const result = await winner
					.chooseTarget(
						"分野：视为对一名不同的败方角色使用【杀】（无距离限制、不计入次数）",
						(card, player2, current) => available.includes(current) && current.isIn()
					)
					.set("ai", (current) => get.effect(current, { name: "sha", isCard: true }, get.player(), get.player()))
					.forResult();
				if (!result?.targets?.length) continue;
				const loser = result.targets[0];
				const index = available.indexOf(loser);
				if (index >= 0) available.splice(index, 1);
				if (!winner.isIn() || !loser.isIn()) continue;
				winner.line(loser);
				await lib.threedFenyieSha(winner, loser);
			}
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					if (get.attitude(player, target) >= 0) return -2;
					const blueTeam = game.countPlayer((c) => c.isIn() && c.countCards("h") > 0 && get.attitude(c, player) > 0);
					const redTeam = game.countPlayer((c) => c.isIn() && c.countCards("h") > 0 && get.attitude(c, target) > 0);
					if (blueTeam + 1 < redTeam) return -2;
					return get.effect(target, { name: "sha", isCard: true }, player, player) > 0 ? 1.5 : 0.3;
				},
			},
		},
	},
	threed_shichao: {
		audio: 2,
		forced: true,
		locked: true,
		trigger: { player: "phaseBegin" },
		init(player) {
			if (typeof player.storage.threed_shichao_rank !== "number") player.storage.threed_shichao_rank = 1;
		},
		// 拥有者身上不再挂 mark（用户定稿）：数字与状态改由 lib.dynamicTranslate 动态呈现；
		// mark 移到**被选择的角色**身上（threed_shichao_mark），文本写拥有者视角。
		async content(event, trigger, player) {
			player.storage.threed_shichao_window = false;
			// 移除上一轮挂在被选者身上的 mark（窗口已关闭，换人前先摘）
			const prevTarget = player.storage.threed_shichao_markTarget;
			if (prevTarget?.isIn()) prevTarget.removeSkill("threed_shichao_mark");
			delete player.storage.threed_shichao_markTarget;
			const rank = Math.max(1, player.storage.threed_shichao_rank || 1);
			const counts = game
				.filterPlayer((current) => current.isIn())
				.map((current) => current.countCards("h"))
				.sort((a, b) => b - a);
			const distinct = [...new Set(counts)];
			let candidates;
			if (rank <= distinct.length) {
				const count = distinct[rank - 1];
				candidates = game.filterPlayer((current) => current.countCards("h") === count);
			} else {
				const min = counts.length ? counts[counts.length - 1] : 0;
				candidates = game.filterPlayer((current) => current.countCards("h") === min);
			}
			candidates = candidates.sortBySeat();
			if (!candidates.length) return;
			const result = await player
				.chooseTarget(`逝潮：选择手牌数为全场第${rank}大的角色`, true, (card, player2, current) => candidates.includes(current))
				.set("ai", (current) => {
					const me = get.player();
					return get.attitude(me, current) + (current === me ? 2 : 0);
				})
				.forResult();
			const target = result?.targets?.[0];
			if (!target?.isIn()) return;
			player.storage.threed_shichao_target = target;
			player.storage.threed_shichao_window = true;
			player.storage.threed_shichao_markTarget = target;
			const lord = get.zhu(player);
			const cap = lord ? lord.maxHp : Infinity;
			const desired = Math.min(target.countCards("h"), cap);
			const own = player.countCards("h");
			player.logSkill("threed_shichao", target);
			if (desired > own) await player.draw(desired - own);
			else if (desired < own) await player.chooseToDiscard("h", own - desired, true);
			// mark 挂到被选者身上（addSkill 动态挂载；rank 存拥有者 storage，被选者记 owner 引用）
			target.storage.threed_shichao_owner = player;
			target.addSkill("threed_shichao_mark");
			game.log(player, "选择了", target, `，将手牌数调整为${desired}`);
		},
		group: ["threed_shichao_damage"],
		onremove(player) {
			delete player.storage.threed_shichao_rank;
			delete player.storage.threed_shichao_target;
			delete player.storage.threed_shichao_window;
			// 拥有者技能移除/死亡时，同步摘掉被选者身上的 mark
			const markTarget = player.storage.threed_shichao_markTarget;
			if (markTarget?.isIn()) markTarget.removeSkill("threed_shichao_mark");
			delete player.storage.threed_shichao_markTarget;
		},
		subSkill: {
			// 挂在**被选择的角色**身上的 mark（addSkill 动态挂载，不进 group——group 只作用于拥有者自己）。
			// 文本（用户定稿）：「（技能拥有者）的下回合开始前，你可以防止对（技能拥有者）造成的伤害，
			// 然后逝潮令（）内的数字+1。」markcount 实时显示当前数字（rank 存拥有者 storage）。
			mark: {
				charlotte: true,
				mark: true,
				marktext: "潮",
				intro: {
					name: "逝潮",
					markcount(storage, player) {
						const owner = player?.storage?.threed_shichao_owner;
						return owner?.storage?.threed_shichao_rank || 1;
					},
					content(storage, player) {
						const owner = player?.storage?.threed_shichao_owner;
						const rank = owner?.storage?.threed_shichao_rank || 1;
						const ownerStr = owner?.isIn?.() ? get.translation(owner) : "（已离场）";
						return `${ownerStr}的下回合开始前，你可以防止对${ownerStr}造成的伤害，然后逝潮令（）内的数字+1（当前第${rank}大）。`;
					},
				},
			},
			damage: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "damageBegin4" },
				filter(event, player) {
					if (!player.storage.threed_shichao_window) return false;
					const target = player.storage.threed_shichao_target;
					return Boolean(target && target.isIn() && event.source === target);
				},
				async cost(event, trigger, player) {
					const source = trigger.source;
					const result = await source
						.chooseBool(`逝潮：是否防止对${get.translation(player)}造成的伤害，并令“第（）大”的数字+1？`)
						.set("ai", () => {
							const src = get.player();
							const att = get.attitude(src, player);
							if (att > 0) return true;
							const trig = get.event().getTrigger();
							const rank = player.storage?.threed_shichao_rank || 1;
							return Boolean(att < 0 && trig?.num === 1 && player.hp >= 3 && rank <= 2 && get.damageEffect(player, src, src) <= 0);
						})
						.forResult();
					if (result?.bool) event.result = { bool: true };
				},
				async content(event, trigger, player) {
					const source = trigger.source;
					player.logSkill("threed_shichao", source);
					trigger.cancel();
					player.storage.threed_shichao_rank = (player.storage.threed_shichao_rank || 1) + 1;
					// 刷新被选者身上的 mark 角标（rank 存在拥有者 storage，addMark 不会自动刷）
					const markTarget = player.storage.threed_shichao_markTarget;
					if (markTarget?.isIn()) markTarget.markSkill("threed_shichao_mark");
					game.log(source, "防止了伤害，", "#y逝潮", "的数字+1");
				},
			},
		},
	},
	// 逝潮动态描述（拥有者技能面板）：「第（）大」的数字随 storage.threed_shichao_rank 变化并高亮；
	// 同源：dynamicTranslate 与 content / mark 读同一个 storage（AGENTS §6）。
	// 函数本体挂在 lib.dynamicTranslate.threed_shichao（skills 大对象外的 lib 辅助区，约 1810 行）。
	// ===== 以下技能来自 threed_15j_xumiao.js =====
	// ========================================================================
	// 【绘骨】threed_huigu
	//   七问：
	//     谁   = 徐邈自己。
	//     何时 = 使用窗（enable "chooseToUse"：出牌阶段空闲用牌、被杀要【闪】、濒死求【桃】/【酒】等
	//            一切「使用」窗口；描述没有限定出牌阶段，故不写成 phaseUse。印牌类技能标准 §0.2 F1）。
	//     条件 = 处于【酒】状态（player.hasSkill("jiu")），且本回合进入弃牌堆的牌里有一张当前窗口用得上的即时牌；
	//            「每回合限一次」由 usable:1 承担（引擎 useCard 用 sourceSkill 累加 stat，content.js:9185-9197）。
	//     代价 = 无（只是「可以」，取消 = 不点技能 / 对话框取消，对话框取消不消耗次数）。
	//     效果 = 视为使用该即时牌（凭空印牌，实体牌留在弃牌堆）。
	//     持续 = 一次性（本次使用）。
	//     边界 = 只认 basic/trick（排除延时锦囊、装备）；牌必须仍在弃牌堆（filterInD "d"）；
	//            【闪】【无懈】等主动窗不可用的牌由 lib.filter.cardEnabled 挡掉（闪无 enable）；
	//            **不计次数**（视为使用口径，用户实锤：杀次数满仍可印）——候选判定 =
	//            cardEnabled + hasUseTarget(vcard, null, false)，不能用 event.filterCard
	//            （它含 cardUsable，次数满会把杀滤出候选）。
	//   ── 原生同模式 3+ ──
	//     · pot_liezhi character/bingshi.js:3086-3155（enable chooseToUse + usable:1 + chooseButton，
	//       backup 走 filterCard:()=>false / selectCard:-1 / viewAs 的凭空印牌）
	//     · olleiluan character/sp.js:14265-14285（「本回合进入弃牌堆的牌」用 history 聚合 + filterInD("d")，
	//       再 chooseUseTarget 视为使用）
	//     · stdzhiyan character/sixiang.js:3236-3256（get.discarded() + filterInD("d") 取本回合进弃牌堆的牌）
	//     · threed_huilan（本扩 threed.js:2615-2664，chooseButton + hiddenCard 的运行时牌面骨架）
	//   AI：order 按候选牌的最高 getUseValue 给值；响应侧给 respondSha/respondShan/save 与 skillTagFilter
	//       （本技能只能「使用」，故 arg === "respond" 一律拒绝）。
	// ========================================================================
	threed_huigu: {
		audio: 2,
		enable: "chooseToUse",
		usable: 1,
		filter(event, player) {
			// 本技能自己的选择流程里直接放行（印牌类技能标准 §0.2 F4）
			if (event.skill === "threed_huigu" || event._skill === "threed_huigu") return true;
			if (!player.hasSkill("jiu")) return false;
			const cards = lib.threedHuiguCards();
			if (!cards.length) return false;
			// 候选判定**不含次数**（视为使用不计次口径；用户实锤：杀次数满时仍应可印）：
			// event.filterCard(vcard) = cardEnabled + cardUsable(查 stat.card[牌名] 次数) + 目标预检，
			// 次数满会把杀从候选滤掉 → 改为 cardEnabled（牌规则，挡【闪】等无 enable 的牌）
			// + hasUseTarget(vcard, null, false)（存在合法目标且不查次数，保留距离限制）。
			// 常规出牌窗走 cardEnabled + hasUseTarget(不查次数)；受限响应窗（dying/respondShan/wuxie）走 event.filterCard
			const restricted = typeof event.filterCard === "function" && event.filterCard !== lib.filter.filterCard;
			return cards.some((card) => {
				const vcard = lib.threedHuiguVCard(card);
				if (restricted) return event.filterCard(vcard, player, event);
				if (!lib.filter.cardEnabled(vcard, player, event)) return false;
				return player.hasUseTarget(vcard, null, false);
			});
		},
		hiddenCard(player, name) {
			if (!player.hasSkill("jiu")) return false;
			return lib.threedHuiguCards().some((card) => get.name(card, false) === name);
		},
		chooseButton: {
			dialog(event, player) {
				const restricted = typeof event.filterCard === "function" && event.filterCard !== lib.filter.filterCard;
				const cards = lib
					.threedHuiguCards()
					.filter((card) => {
						const vcard = lib.threedHuiguVCard(card);
						if (restricted) return event.filterCard(vcard, player, event);
						if (!lib.filter.cardEnabled(vcard, player, event)) return false;
						return player.hasUseTarget(vcard, null, false);
					});
				// ⚠️ 在**第一轮选牌窗**里就把 event.filterCard 换成自定义函数（引用不等于
				//    lib.filter.filterCard）。原因：点确定后 event.backup() 会把当前 filterCard
				//    快照进 _backup，而后续两处都以「引用相等」为门再查一次次数：
				//      ① targetEnabledx（lib/index.js:11357-11359）→ 目标不可选；
				//      ② backup 重写的 filterOk 第一步（gameEvent.js:776-779）→ ok=false
				//         → game/index.js:6975 `ok = ok && filterOk()` → **确定按钮不渲染**。
				//    换成自定义函数后两处都跳过，只保留 cardEnabled（不查次数）。
				//    dialog() 在 event.backup() 之前执行（content.js:4711 → 4768+），时机正确。
				if (event.filterCard === lib.filter.filterCard) {
					event.filterCard = function (card, p2, e2) {
						return lib.filter.cardEnabled(card, p2, e2);
					};
				}
				// dialog 必须返回 Dialog（印牌类技能标准 §7.10）
				if (!cards.length) return ui.create.dialog("绘骨：没有可视为使用的牌");
				// 对齐原生 rexiansi2：牌数组直接传入 + 第三参 "hidden"
				// （"hidden" 只是让 ui.create.dialog 不立即 open，由 chooseButton 自己 open；
				//  牌数组直接传走 dialog.js:280 的 get.itemtype=="cards" 分支，
				//  旧版 [cards, "cards"] 二元写法已废弃 → Button 构造 throw「button不合法」）
				// ⚠️ 不设 dialog.direct：direct 会让 chooseButton 自动直选，干扰「选目标 → 确定」流程
				return ui.create.dialog("绘骨：视为使用本回合进入弃牌堆的一张即时牌", cards, "hidden");
			},
			check(button) {
				const player = get.player();
				const evt = get.event();
				const parent = evt && typeof evt.getParent === "function" ? evt.getParent() : null;
				// 非出牌阶段（响应窗）里 getUseValue 常为 0 或负，一律给 1（照 threed_huilan / 原生 starchengfeng）
				if (!parent || parent.type !== "phase") return 1;
				return Math.max(0, player.getUseValue(lib.threedHuiguVCard(button.link)));
			},
			backup(links) {
				const info = { name: get.name(links[0], false), isCard: true };
				const nature = get.nature(links[0], false);
				if (nature) info.nature = nature;
				const cardInfo = lib.card[info.name] || {};
				// 目标固定（selectTarget 解析后 range[1] <= -1）的牌：桃/无中/装备等
				const range0 = cardInfo.selectTarget != null ? get.select(get.copy(cardInfo.selectTarget)) : null;
				const rangeArr = range0 == null ? null : typeof range0 === "number" ? [range0, range0] : range0;
				const isToself = Boolean(rangeArr && rangeArr[1] <= -1);
				return {
					audio: "threed_huigu",
					// 无素材三件套：实体牌留在弃牌堆，只印一张纯虚拟牌
					filterCard: () => false,
					selectCard: -1,
					manualConfirm: true,
					popname: true,
					viewAs: info,
					// toself 牌重开窗的目标处理：selectTarget/filterTarget **按印出的牌走**
					// （缺省时重开窗落到用牌窗默认 selectTarget=[1,1]，toself 牌会弹多余目标窗/确认框）
					selectTarget: cardInfo.selectTarget,
					...(cardInfo.filterTarget ? { filterTarget: cardInfo.filterTarget } : {}),
					// ⚠️ 必须 async（坑-清单 P79）：同步 content/precontent 会被 StepCompiler 反编译重建
					//    （StepCompiler.js:80 `new Function(...)`），backup 闭包里的 isToself 拿不到
					//    → ReferenceError: isToself is not defined。async 不进编译器、闭包保留。
					async precontent(event, trigger, player2) {
						// 只处理**重开窗**的目标阶段问题（此时第一轮选牌已完成）：
						// toself 牌（桃/无中，目标固定）设 forced，跳过 content.js:2273-2298 的
						// 「是否对自己使用 X」chooseBool；需要选目标的牌（杀）保持非 forced。
						// ⚠️ forced 会让引擎不渲染**取消**按钮（game/index.js:6979-6980），故只对目标固定的牌设。
						if (!isToself) return;
						const evt = event.getParent("chooseToUse");
						if (evt) evt.forced = true;
					},
				};
			},
			prompt(links) {
				return `绘骨：视为使用本回合进入弃牌堆的【${get.translation(get.name(links[0], false))}】`;
			},
		},
		ai: {
			order(item, player) {
				const me = player || get.player();
				if (!me || !me.hasSkill("jiu")) return 0;
				const evt = _status.event;
				const restricted = typeof evt?.filterCard === "function" && evt.filterCard !== lib.filter.filterCard;
				const cards = lib.threedHuiguCards().filter((card) => {
					const vcard = lib.threedHuiguVCard(card);
					if (restricted) return evt.filterCard(vcard, me, evt);
					if (!lib.filter.cardEnabled(vcard, me, evt)) return false;
					return me.hasUseTarget(vcard, null, false);
				});
				if (!cards.length) return 0;
				if (restricted) {
					return Math.max(1, ...cards.map((c) => get.order(lib.threedHuiguVCard(c), me) || 1));
				}
				let best = 0, order = 0;
				for (const card of cards) {
					const vcard = lib.threedHuiguVCard(card);
					const value = me.getUseValue(vcard);
					if (value > best) {
						best = value;
						order = get.order(vcard, me);
					}
				}
				if (best <= 0) return 0;
				return Math.max(1, order);
			},
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, arg) {
				// 本技能只「使用」不「打出」
				if (arg === "respond") return false;
				if (!player.hasSkill("jiu")) return false;
				const names = lib.threedHuiguCards().map((card) => get.name(card, false));
				if (tag === "respondSha") return names.includes("sha");
				if (tag === "respondShan") return names.includes("shan");
				if (tag === "save") return names.includes("tao") || names.includes("jiu");
				return names.length > 0;
			},
			result: {
				player: 1,
			},
		},
	},

	// ========================================================================
	// 【清贤】threed_qingxian
	//   七问：
	//     谁   = 徐邈自己（被动；四项都由他自己执行）。
	//     何时 = 执行下述任一项之后：①进入【酒】状态、②使用一张牌、③脱离【酒】状态、④摸一张牌。
	//            观测点 = player useCardAfter（②，以及①③的状态快照比对）、player gainAfter
	//            （④，且直接父事件是 draw）、global phaseAfter（③：回合结束时 jiu2 摘掉酒，card/extra.js:1080-1092）。
	//     条件 = 该项不是「因清贤」执行（player.storage.threed_qingxian_busy 关闭整段连锁）。
	//     代价 = 无；「可以」→ chooseControl 里带 cancel2，每一项都能拒绝。
	//     效果 = 执行该项的一个邻项（首尾项相连：1↔2、2↔3、3↔4、4↔1）。
	//     持续 = 一次性；邻项执行完不会反向触发本技能（busy 窗口）。
	//     边界 = ①只在未处于【酒】状态时可执行（酒不叠加；也避免引擎 storage.jiu 叠层）
	//            ③只在处于【酒】状态时可执行；④按「一次摸牌事件」计一次；
	//            同一事件里同时执行多项（例如处于【酒】状态时使用【杀】：既是②也是③）→ 每项各问一次，
	//            逐项独立结算（描述「任一项后…你可以执行其一邻项」的字面读法）。
	//   ── 原生同模式 3+ ──
	//     · 逐项询问 + cancel2 的 cost：potfentao character/bingshi.js:1440-1466，
	//       potxiongzi character/bingshi.js:1196-1210
	//     · 「不因此技能」的连锁开关：ol_sbnilan / twzhengjun character/tw.js:3407（同型"当你…后，你可以…"）
	//     · 【酒】状态的进入/脱离写法：card/extra.js:99-110 与 card/extra.js:1088；本扩 xiaobai.js:1134-1146
	//     · 「摸一张牌」判定：character/mobile.js:7752-7756（gainAfter + getParent().name == "draw"）
	//   AI：邻项估值在 lib.threedQingxianAIValues（摸牌 > 进酒 > 用牌 > 脱酒），全 0 时回 cancel2。
	// ========================================================================
	threed_qingxian: {
		audio: 2,
		trigger: {
			player: ["useCardAfter", "gainAfter"],
			global: ["phaseAfter"],
		},
		filter(event, player) {
			return lib.threedQingxianItems(event, player).length > 0;
		},
		async cost(event, trigger, player) {
			const items = lib.threedQingxianItems(trigger, player);
			// 对齐快照：本事件之后一律以「当前实际状态」为基准，避免同一变化被重复上报
			if (player.storage) player.storage.threed_qingxian_jiu = !!player.hasSkill("jiu");
			const chosen = [];
			for (const item of items) {
				if (typeof player.isIn === "function" && !player.isIn()) break;
				const options = lib.threedQingxianOptions(item, player);
				if (!options.length) continue;
				const controls = options.map((i) => lib.threedQingxianText[i]).concat("cancel2");
				const next = player.chooseControl(controls);
				next.set("prompt", `清贤：你${lib.threedQingxianText[item]}后，可以执行其一邻项`);
				next.set("prompt2", "执行一项的相邻项（首尾项相连）：1、进入【酒】状态｜2、使用一张牌｜3、脱离【酒】状态｜4、摸一张牌（1与2、2与3、3与4、4与1相邻）");
				next.set("ai", () => {
					const evt = get.event();
					const values = lib.threedQingxianAIValues(get.player());
					let best = "cancel2", score = 0;
					for (const control of (evt && evt.controls) || []) {
						if (control === "cancel2") continue;
						const value = values[control] || 0;
						if (value > score) {
							score = value;
							best = control;
						}
					}
					return best;
				});
				const result = await next.forResult();
				if (typeof result?.control !== "string" || result.control === "cancel2") continue;
				const picked = options.find((i) => lib.threedQingxianText[i] === result.control);
				if (typeof picked === "number") chosen.push(picked);
			}
			event.result = {
				bool: chosen.length > 0,
				cost_data: chosen,
			};
		},
		async content(event, trigger, player) {
			const items = Array.isArray(event.cost_data) ? event.cost_data : [];
			if (!items.length) return;
			if (player.storage) player.storage.threed_qingxian_busy = true;
			try {
				for (const item of items) {
					// 邻项执行本身不算「因清贤」之外的执行，不会反向触发；但下家可能因死亡中断
					if (typeof player.isIn === "function" && !player.isIn()) break;
					await lib.threedQingxianPerform(item, player);
				}
			} finally {
				if (player.storage) {
					player.storage.threed_qingxian_busy = false;
					player.storage.threed_qingxian_jiu = !!player.hasSkill("jiu");
				}
			}
		},
		onremove(player) {
			delete player.storage.threed_qingxian_jiu;
			delete player.storage.threed_qingxian_busy;
		},
		ai: {
			effect: {
				player_use(card, player, target) {
					if (!player.storage?.threed_qingxian_busy) return [1, 0.6];
				},
			},
		},
	},

	// ===== 以下技能来自 threed_15j_xukun.js =====
	// 凝澜：你可以分配1点冰冻伤害，视为使用无法被响应的【无懈可击】；
	//       若你本轮已受到过伤害，你须选择触发弃牌效果；
	//       若你本轮已使用过【无懈可击】，你须将伤害分配给自己。
	threed_ninglan: {
		audio: 2,
		// 无素材虚拟印（印牌类 §1 三件套）；窗口由 filter 收窄到无懈窗。
		enable: "chooseToUse",
		viewAs: { name: "wuxie", isCard: true, storage: { nowuxie: true, threed_ninglan: true } },
		filterCard: () => false,
		selectCard: -1,
		filter(event, player) {
			// 本技能自己的后续流程（重开窗口时）直接放行，防自递归
			if (event.skill === "threed_ninglan" || event._skill === "threed_ninglan") return true;
			// 只在无懈窗可用（含延时锦囊判定窗，两处引擎都设 type:"wuxie"）
			return event.type === "wuxie";
		},
		onChooseToUse(event) {
			if (event.type !== "wuxie" || !event.ai1 || event.ai1._threed_ninglan_wrapped) return;
			const origAi1 = event.ai1;
			const wrapped = function (card, player, evt) {
				let score = origAi1.apply(this, arguments);
				if (card === "threed_ninglan") {
					const me = player || get.player();
					const damaged = me.getRoundHistory("damage", (e) => (e.num || 0) > 0).length > 0;
					const usedWuxie = me.getRoundHistory("useCard", (e) => e?.card?.name === "wuxie").length > 0;
					const evalSelfOrTarget = (t) => {
						if (damaged && t.countCards("he") > 0) {
							return -get.sgn(get.attitude(me, t)) * Math.min(2, t.countCards("he")) * 2;
						}
						return get.damageEffect(t, me, me, "ice");
					};
					let bestPenalty = -Infinity;
					if (usedWuxie) {
						bestPenalty = evalSelfOrTarget(me);
						if (!damaged && me.hp <= 1 && !me.hasCard((c) => get.name(c, me) === "tao" || get.name(c, me) === "jiu", "hs")) {
							return -999;
						}
					} else {
						for (const t of game.filterPlayer((cur) => cur.isIn())) {
							const sc = evalSelfOrTarget(t);
							if (sc > bestPenalty) bestPenalty = sc;
						}
					}
					if (bestPenalty < -1 && score < 5) return -1;
					score += bestPenalty * 0.5;
				}
				return score;
			};
			wrapped._threed_ninglan_wrapped = true;
			event.ai1 = wrapped;
		},
		prompt: "凝澜：分配1点冰冻伤害，视为使用不可被响应的【无懈可击】",
		async precontent(event, trigger, player) {
			// 与描述同源：本轮历史（getHistory 只看本回合，本轮必须用 getRoundHistory）
			const damaged = player.getRoundHistory("damage", (evt) => (evt.num || 0) > 0).length > 0;
			const usedWuxie = player.getRoundHistory("useCard", (evt) => evt?.card?.name === "wuxie").length > 0;
			// ③ 本轮已使用过【无懈可击】：须把伤害分配给自己 —— 无取消
			let target = player;
			if (!usedWuxie) {
				// ① 分配对象：任意角色（可以给自己）—— 取消即放弃本次发动
				const choose = await player
					.chooseTarget("凝澜：分配1点冰冻伤害（选择受到此冰冻伤害的角色）")
					.set("ai", (target2) => {
						const me = get.player();
						if (damaged && target2.countCards("he") > 0) {
							return -get.sgn(get.attitude(me, target2)) * Math.min(2, target2.countCards("he")) * 2;
						}
						return get.damageEffect(target2, me, me, "ice");
					})
					.forResult();
				if (!choose?.bool || !choose.targets?.length) {
					event.result.cancel = true;
					return;
				}
				target = choose.targets[0];
			}
			// ② 本轮已受到过伤害：须选择触发弃牌效果（【冰冻】：防止此伤害，改为依次弃置其两张牌）—— 无取消
			if (damaged && target.isIn() && target.countCards("he") > 0) {
				game.log(player, "触发【冰冻】，防止对", target, "的冰冻伤害，改为依次弃置其两张牌");
				for (let i = 0; i < 2; i++) {
					if (!player.isIn() || !target.isIn() || !target.countCards("he")) break;
					await player.discardPlayerCard({ target, position: "he", forced: true });
				}
			} else {
				// 未受伤：正常分配 1 点冰冻伤害；【冰冻】规则技（全局）会自行询问是否改成弃牌
				await target.damage(player, 1, "ice");
			}
			// 视为使用不可被响应的【无懈可击】：storage.nowuxie 关掉“无懈的无懈”窗口（④）
			event.result.card = { name: "wuxie", isCard: true, storage: { nowuxie: true, threed_ninglan: true } };
			event.result.cards = [];
		},
		ai: {
			order: 4,
			threaten: 1.2,
		},
	},

	// 击湍：出牌阶段限一次，你可以依次：拼点、视为使用【决斗】、拼点，
	//       过程中每次没赢后，你可以摸一张牌，然后将一张手牌当【随机应变】使用。
	threed_jitun: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			// 至少要能完成第一段拼点（双方都有手牌且未被禁拼）
			return game.hasPlayer((current) => player.canCompare(current));
		},
		filterTarget(card, player, target) {
			// 依次三段都以该角色为对象：拼点 → 决斗 → 拼点
			return player.canCompare(target);
		},
		prompt: "击湍：依次拼点、视为使用【决斗】、拼点",
		async content(event, trigger, player) {
			const target = event.target;
			player.logSkill("threed_jitun", target);
			// 拼点骨架：双方有手牌才有效；cancelled 时 forResult 为 {cancelled:true,bool:false}
			const doCompare = async () => {
				if (!player.isIn() || !target.isIn() || !player.canCompare(target)) return null;
				const res = await player
					.chooseToCompare(target)
					.set("ai", (card) => {
						const me = get.player();
						return get.number(card, me) * 1.5 - get.value(card, me) * 0.3;
					})
					.forResult();
				return res && !res.cancelled ? res : null;
			};
			// 「每次没赢后」：可摸一张牌，然后将一张手牌当【随机应变】使用（平局算没赢）
			const afterNotWin = async () => {
				if (!player.isIn()) return;
				const ask = await player
					.chooseBool("击湍：是否摸一张牌，然后将一张手牌当【随机应变】使用？")
					.set("ai", () => true)
					.forResult();
				if (!ask?.bool) return;
				await player.draw(1);
				if (!player.isIn() || !player.countCards("h")) return;
				const suiji = lib.threedJitunSuijiName(player);
				// 无懈不能脱离无懈窗使用，复制到无懈时直接放弃（规则上也无从结算）
				if (!suiji || !suiji.name || suiji.name === "wuxie") return;
				const suijiCard = { name: suiji.name, nature: suiji.nature, isCard: true };
				if (!player.hasUseTarget(suijiCard)) return;
				const pick = await player
					.chooseCard({
						position: "h",
						prompt: `击湍：将一张手牌当【随机应变】（视为【${get.translation(suiji.name)}】）使用`,
						selectCard: 1,
						ai: (card) => {
							const me = get.player();
							const useVal = me.getUseValue(suijiCard) || 0;
							if (useVal <= 0) return -1;
							return useVal - get.value(card, me) * 0.8 + 4;
						},
					})
					.forResult();
				if (!pick?.bool || !pick.cards?.length) return;
				// chooseUseTarget 自带使用与目标选择（content.js:2351-2385），不重复 useCard
				await player
					.chooseUseTarget({
						card: suijiCard,
						cards: [pick.cards[0]],
						forced: true,
						prompt: `击湍：将一张手牌当【随机应变】使用`,
						logSkill: "threed_jitun",
						ai: (target2) => (get.itemtype(target2) === "player" ? get.effect(target2, suijiCard, get.player(), get.player()) : 1),
					})
					.forResult();
			};
			// ① 拼点
			const first = await doCompare();
			if (first && first.bool !== true) await afterNotWin();
			// ② 视为使用【决斗】（对象为拼点角色；不可用则跳过）
			if (player.isIn() && target.isIn()) {
				const juedou = { name: "juedou", isCard: true };
				if (player.canUse(juedou, target)) {
					await player.useCard(juedou, target, "threed_jitun");
				}
			}
			// ③ 拼点（对象手牌不足/离场则跳过）
			const second = await doCompare();
			if (second && second.bool !== true) await afterNotWin();
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					if (get.attitude(player, target) >= 0) return -2;
					const juedouEff = get.effect(target, { name: "juedou", isCard: true }, player, player);
					const shaDiff = player.countCards("h", "sha") - Math.ceil(target.countCards("h") * 0.35);
					return juedouEff + (shaDiff >= 0 ? 1 : -1);
				},
			},
		},
	},

	// ===== 以下技能来自 threed_15j_zhangbu.js =====
	// === 按权（3D15J008 张布）===
	threed_anquan: {
		audio: 2,
		mark: true,
		marktext: "柄",
		intro: {
			name: "柄",
			content(storage, player) {
				const num = lib.skill.threed_anquan.$cards(player).length;
				return num ? `暗置在你手牌下的“柄”：${num}张` : "没有“柄”";
			},
		},

		// ---- 共用辅助（挂在技能对象上，合并进 threed.js 后仍可 lib.skill.xxx.$yyy 取到）----
		// 映射：player.storage.threed_anquan = [{ owner: <playerid>, hand: <底牌 cardid>, cards: [<柄 cardid>…] }]
		// 一张底牌只压一张柄（描述“各一张手牌”），用数组是为了异常情况下不丢数据。
		$entries(player) {
			if (!Array.isArray(player.storage.threed_anquan)) {
				player.storage.threed_anquan = [];
			}
			return player.storage.threed_anquan;
		},
		// 当前所有“柄”实体牌（特殊区 + gaintag）
		$cards(player) {
			return player.getCards("s", (card) => card.hasGaintag("threed_anquan"));
		},
		// 由 playerid 取角色
		$owner(playerid) {
			if (playerid == null) {
				return null;
			}
			return (_status.connectMode ? lib.playerOL : game.playerMap)[playerid] || null;
		},
		// 标记同源刷新（有柄 ⇒ 亮标记；没柄 ⇒ 灭标记）
		$sync(player) {
			if (lib.skill.threed_anquan.$cards(player).length) {
				player.markSkill("threed_anquan");
			} else {
				player.unmarkSkill("threed_anquan");
			}
		},
		// 把所有“柄”交还原主（该角色已死则置入弃牌堆）
		async $returnAll(player) {
			const entries = lib.skill.threed_anquan.$entries(player);
			const cards = lib.skill.threed_anquan.$cards(player);
			if (!entries.length && !cards.length) {
				return;
			}
			const giveList = [];
			const discard = [];
			const used = [];
			for (const entry of entries) {
				const owner = lib.skill.threed_anquan.$owner(entry.owner);
				for (const id of entry.cards || []) {
					const card = cards.find((card2) => card2.cardid === id);
					if (!card) {
						continue;
					}
					used.push(card);
					if (owner && owner.isIn()) {
						let item = giveList.find((item2) => item2.player === owner);
						if (!item) {
							giveList.push((item = { player: owner, cards: [] }));
						}
						item.cards.push(card);
					} else {
						discard.push(card);
					}
				}
			}
			// 映射异常（有标记牌但不在映射里）兜底：直接置入弃牌堆
			for (const card of cards) {
				if (!used.includes(card)) {
					discard.push(card);
				}
			}
			player.storage.threed_anquan = [];
			player.removeGaintag("threed_anquan", cards);
			lib.skill.threed_anquan.$sync(player);
			for (const item of giveList) {
				if (!item.cards.length) {
					continue;
				}
				game.log(item.player, "收回了", "「柄」");
				await item.player.gain(item.cards, "gain2");
			}
			if (discard.length) {
				await player.loseToDiscardpile(discard);
			}
		},

		// ---- 时机：弃牌阶段开始时 ----
		trigger: { player: "phaseDiscardBegin" },
		filter(event, player) {
			if (!player.countCards("h")) {
				return false;
			}
			return game.hasPlayer((current) => current !== player && current.isIn() && current.countCards("h") > 0);
		},
		async cost(event, trigger, player) {
			// ① 选目标（取消 = 不发动）
			const targetResult = await player
				.chooseTarget({
					prompt: get.prompt("threed_anquan"),
					prompt2: "选择一名其他角色，将其至多三张手牌暗置于你的手牌下，称为“柄”",
					filterTarget(card, player2, target) {
						return target !== player2 && target.countCards("h") > 0;
					},
					selectTarget: 1,
					ai(target) {
						const me = _status.event.player;
						if (me.getHandcardLimit() <= 0) return 0;
						return -get.attitude(me, target) * target.countCards("h");
					},
				})
				.forResult();
			if (!targetResult.bool || !targetResult.targets || !targetResult.targets.length) {
				event.result = { bool: false };
				return;
			}
			const target = targetResult.targets[0];
			const max = Math.min(3, target.countCards("h"), player.countCards("h"));
			if (max <= 0) {
				event.result = { bool: false };
				return;
			}
			// ② 取目标至多 max 张手牌（暗置选择：看牌背）
			const cardResult = await player
				.choosePlayerCard(target, "h", [1, max], `按权：暗置${get.translation(target)}至多${get.cnNumber(max)}张手牌`)
				.set("ai", () => {
					const me = get.player();
					const want = Math.min(max, Math.max(1, me.getHandcardLimit()));
					return ui.selected.buttons.length < want ? 1 : -1;
				})
				.forResult();
			if (!cardResult.bool || !cardResult.cards || !cardResult.cards.length) {
				event.result = { bool: false };
				return;
			}
			const cards = cardResult.cards.slice(0, max);
			const num = cards.length;
			// ③ 选自己的底牌（“各一张手牌”，所以恰好 num 张；不够就让上手牌数封顶）
			let hosts;
			if (player.countCards("h") <= num) {
				hosts = player.getCards("h").slice(0, num);
			} else {
				const hostResult = await player
					.chooseCard("h", [num, num], `按权：选择${get.cnNumber(num)}张手牌，“柄”将暗置于其下`)
					.set("ai", (card) => {
						const me = _status.event.player;
						const bonus = ["shan", "wuxie", "sha", "tao"].includes(card.name) ? 3 : 0;
						return get.value(card, me) + bonus;
					})
					.forResult();
				if (!hostResult.bool || !hostResult.cards || hostResult.cards.length !== num) {
					event.result = { bool: false };
					return;
				}
				hosts = hostResult.cards;
			}
			if (!hosts || hosts.length !== num) {
				event.result = { bool: false };
				return;
			}
			event.result = { bool: true, targets: [target], cost_data: { cards, hosts } };
		},
		async content(event, trigger, player) {
			const target = event.targets && event.targets[0];
			const data = event.cost_data || {};
			if (!target || !target.isIn()) {
				return;
			}
			// ①「下次发动按权时」：先还清旧的全部“柄”
			await lib.skill.threed_anquan.$returnAll(player);
			const targetHand = target.getCards("h");
			const myHand = player.getCards("h");
			const cards = (data.cards || []).filter((card) => card && targetHand.includes(card));
			const hosts = (data.hosts || []).filter((card) => card && myHand.includes(card));
			const pairs = [];
			for (let i = 0; i < Math.min(cards.length, hosts.length); i++) {
				pairs.push([cards[i], hosts[i]]);
			}
			if (!pairs.length) {
				return;
			}
			player.logSkill("threed_anquan", target);
			// ② 依次暗置：搬进张布的特殊区并打 gaintag（暗置 = 不设 visible）
			//    $give 只是动画（asara_shelu key.js:5206 同款），真正的移动在 loseToSpecial。
			target.$give(
				pairs.map((pair) => pair[0]),
				player,
				false
			);
			const next = target.loseToSpecial(
				pairs.map((pair) => pair[0]),
				"threed_anquan",
				player
			);
			await next;
			const entries = lib.skill.threed_anquan.$entries(player);
			for (const pair of pairs) {
				if (!pair[0].cardid) {
					continue;
				}
				entries.push({ owner: target.playerid, hand: pair[1].cardid, cards: [pair[0].cardid] });
			}
			game.log(player, `将${get.cnNumber(pairs.length)}张牌暗置于`, pairs.map((pair) => pair[1]), "下，称为「柄」");
			lib.skill.threed_anquan.$sync(player);
		},

		// ---- 失去“柄之上的牌” / 下次发动 ⇒ 归还（辅助触发，挂在 group 上）----
		group: ["threed_anquan_return"],
		subSkill: {
			return: {
				charlotte: true,
				forced: true,
				popup: false,
				// R13 失去牌监听组合：player 的 loseAfter + 全局补齐（其它角色操作导致你的牌离场时也要管）
				trigger: {
					player: ["loseAfter"],
					global: ["loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
				},
				filter(event, player) {
					const entries = lib.skill.threed_anquan.$entries(player);
					if (!entries.length) {
						return false;
					}
					if (!lib.skill.threed_anquan.$cards(player).length) {
						return false;
					}
					// 底牌离手 ⇒ 触发（用 cardid 对账，不依赖 getl：getlx=false 的附属失去 getl() 是空 map）
					const hand = player.getCards("h");
					const lost = entries.filter((entry) => !hand.some((card) => card.cardid === entry.hand));
					if (!lost.length) {
						return false;
					}
					// 正在被〖刃变〗处理的使用/打出：交给刃变（否则刃变永远捡不到柄）
					if (player.hasSkill("threed_renbian")) {
						const use = event.getParent("useCard");
						const respond = event.getParent("respond");
						const used = [];
						if (use.name === "useCard" && Array.isArray(use.cards)) {
							used.addArray(use.cards);
						}
						if (respond.name === "respond" && Array.isArray(respond.cards)) {
							used.addArray(respond.cards);
						}
						if (used.length && lost.every((entry) => used.some((card) => card.cardid === entry.hand))) {
							return false;
						}
					}
					return true;
				},
				async content(event, trigger, player) {
					await lib.skill.threed_anquan.$returnAll(player);
				},
			},
		},

		// ---- 失去技能：暗置的牌没主可还，直接置入弃牌堆（gnjinfan intro.onunmark 同款兜底）----
		onremove(player) {
			const cards = player.getCards("s", (card) => card.hasGaintag("threed_anquan"));
			delete player.storage.threed_anquan;
			if (cards.length) {
				player.removeGaintag("threed_anquan", cards);
				player.lose({ cards, position: ui.discardPile });
			}
		},

		// 「如手牌般使用或打出“柄”」是〖刃变〗给的；刃变不在了就不能再当手牌用
		// （gnjinfan_nouse：newjiang.js:6849-6861 同款）
		mod: {
			cardEnabled2(card, player) {
				if (get.itemtype(card) !== "card" || !card.hasGaintag("threed_anquan")) {
					return;
				}
				if (!player.hasSkill("threed_renbian")) {
					return false;
				}
			},
		},
	},

	// === 刃变（3D15J008 张布）===
	threed_renbian: {
		audio: 2,
		// 两个分支的入口/条件都不同（R2：同一技能对象不能写两套 filter/content）⇒ 拆 subSkill 进 group
		// AI：避免无故在残血/低收益时使用“柄”（会掉 1 血），优先先出压着“柄”的底牌白嫖收获
		mod: {
			aiOrder(player, card, num) {
				if (get.itemtype(card) !== "card") return;
				const entries = lib.skill.threed_anquan?.$entries?.(player) || [];
				if (card.hasGaintag?.("threed_anquan")) {
					const hasHost = entries.some((e) => e.hand && (e.cards || []).includes(card.cardid) && player.getCards("h").some((h) => h.cardid === e.hand));
					if (hasHost) {
						const nm = get.name(card, player);
						if (player.hp <= 1 && nm !== "tao" && nm !== "jiu") return 0;
						return num - 6;
					}
				}
				if (entries.some((e) => e.hand === card.cardid && (e.cards || []).length > 0)) {
					return num + 2;
				}
			},
			aiUseful(player, card, num) {
				if (get.itemtype(card) !== "card" || !card.hasGaintag?.("threed_anquan")) return;
				const entries = lib.skill.threed_anquan?.$entries?.(player) || [];
				const hasHost = entries.some((e) => e.hand && (e.cards || []).includes(card.cardid) && player.getCards("h").some((h) => h.cardid === e.hand));
				if (hasHost) {
					const nm = get.name(card, player);
					if (player.hp <= 1 && nm !== "tao" && nm !== "jiu") return num + 8;
					return num + 4;
				}
			},
		},
		group: ["threed_renbian_host", "threed_renbian_use"],
		subSkill: {
			// ① 你使用或打出一张牌时，你可获得此牌下的“柄”
			host: {
				charlotte: true,
				direct: true,
				trigger: { player: ["useCard", "respond"] },
				filter(event, player) {
					const used = event.cards;
					if (!used || !used.length) {
						return false;
					}
					const entries = lib.skill.threed_anquan.$entries(player);
					const cards = lib.skill.threed_anquan.$cards(player);
					if (!entries.length || !cards.length) {
						return false;
					}
					return entries.some(
						(entry) =>
							used.some((card) => card.cardid === entry.hand) &&
							(entry.cards || []).some((id) => cards.some((card) => card.cardid === id))
					);
				},
				async content(event, trigger, player) {
					const entries = lib.skill.threed_anquan.$entries(player);
					const used = trigger.cards || [];
					const cards = lib.skill.threed_anquan.$cards(player).filter((card) =>
						entries.some(
							(entry) =>
								used.some((card2) => card2.cardid === entry.hand) && (entry.cards || []).includes(card.cardid)
						)
					);
					player.logSkill("threed_renbian");
					let bool = false;
					if (cards.length) {
						const result = await player
							.chooseBool(
								"刃变：是否获得此牌下的“柄”？",
								`获得${get.cnNumber(cards.length)}张“柄”，然后其余“柄”随此牌离手一并归还`
							)
							.set("ai", () => true)
							.forResult();
						bool = !!result.bool;
					}
					if (bool) {
						for (const entry of entries) {
							entry.cards = (entry.cards || []).filter((id) => !cards.some((card) => card.cardid === id));
						}
						player.removeGaintag("threed_anquan", cards);
						await player.gain(cards, "gain2");
						game.log(player, "获得了此牌下的「柄」");
					}
					// 无论拿不拿：这张底牌已经离手 ⇒ 剩余“柄”全部归还（描述：将所有“柄”交给该角色）
					await lib.skill.threed_anquan.$returnAll(player);
				},
			},
			// ② 你可如手牌般使用或打出一张“柄”，然后将对应的手牌当【毒】重铸
			//    “如手牌般”由特殊区（position "s"）天然提供，这里只处理“用掉之后的重铸”。
			use: {
				charlotte: true,
				forced: true,
				// 日志一律用父技能名（子技能 id 没有译名，自带 popup 会弹出 threed_renbian_use）
				popup: false,
				// “然后” ⇒ 牌用完之后（useCardAfter / respondAfter 由 gameEvent.js:249 的 trigger("After") 自动派发）
				trigger: { player: ["useCardAfter", "respondAfter"] },
				filter(event, player) {
					const used = event.cards;
					if (!used || !used.length) {
						return false;
					}
					const entries = lib.skill.threed_anquan.$entries(player);
					return entries.some((entry) => (entry.cards || []).some((id) => used.some((card) => card.cardid === id)));
				},
				async content(event, trigger, player) {
					const entries = lib.skill.threed_anquan.$entries(player);
					const used = trigger.cards || [];
					const hosts = [];
					const usedCards = [];
					for (const entry of entries) {
						const hit = (entry.cards || []).filter((id) => used.some((card) => card.cardid === id));
						if (!hit.length) {
							continue;
						}
						entry.cards = (entry.cards || []).filter((id) => !hit.includes(id));
						for (const card of used) {
							if (hit.includes(card.cardid) && !usedCards.includes(card)) {
								usedCards.push(card);
							}
						}
						const host = player.getCards("h").find((card) => card.cardid === entry.hand);
						if (host && !hosts.includes(host)) {
							hosts.push(host);
						}
					}
					// 用掉的“柄”已经不是“柄”了：摘掉 gaintag，避免进弃牌堆后残留标记
					if (usedCards.length) {
						player.removeGaintag("threed_anquan", usedCards);
					}
					player.logSkill("threed_renbian");
					game.log(player, "如手牌般使用了「柄」");
					if (hosts.length) {
						game.log(player, "将", hosts, "当【毒】重铸");
						await player.recast(hosts);
						if (player.isIn()) {
							const next = player.loseHp(hosts.length);
							next.type = "du";
							await next;
						}
					}
				},
			},
		},
	},

	threed_youxue: {
		audio: 2,
		forced: true,
		locked: true,
		mark: true,
		marktext: "虚",
		trigger: { global: "roundStart" },
		intro: {
			name: "游学",
			content(storage, player) {
				const seat = player?.storage?.threed_youxue_seat;
				const distance = player?.storage?.threed_youxue_distance;
				if (typeof seat !== "number") return "尚未选定虚位";
				return `<li>虚位：第${seat}座<br><li>本轮移动距离：${distance ?? 0}`;
			},
		},
		async content(event, trigger, player) {
			const total = game.players.length;
			if (total <= 1) return;
			const actual = player.seatNum || game.players.indexOf(player) + 1;
			const previous = typeof player.storage.threed_youxue_seat === "number" ? player.storage.threed_youxue_seat : actual;
			const options = Array.from({ length: total }, (_, index) => String(index + 1));
			const result = await player
				.chooseControl(options)
				.set("prompt", "游学：选定你的行动次序（虚位），摸牌数为虚位移动的距离")
				.set("prompt2", `当前距离计算基准：第${previous}座`)
				.set("ai", () => {
					const me = get.player();
					const upperScore = (candSeat) => {
						if (!me.hasSkill("threed_chengjing")) return 0;
						const upper = game.players.find((p) => (p.seatNum || game.players.indexOf(p) + 1) === (candSeat === 1 ? total : candSeat - 1));
						const lower = game.players.find((p) => (p.seatNum || game.players.indexOf(p) + 1) === (candSeat === total ? 1 : candSeat + 1));
						let bonus = 0;
						if (upper?.isIn?.()) {
							const lastCards = lib.threedChengjingLastCards?.(upper) || [];
							bonus += Math.min(2, lastCards.length * 0.5);
						}
						if (lower?.isIn?.() && get.attitude(me, lower) !== 0) bonus += 0.3;
						return bonus;
					};
					let best = String(actual);
					let bestScore = -1;
					for (const option of options) {
						const distance = lib.threedYouxueDistance(previous, Number(option), total);
						const sc = distance * 2 + upperScore(Number(option));
						if (sc > bestScore) {
							bestScore = sc;
							best = option;
						}
					}
					return best;
				})
				.forResult();
			const seat = Number(result?.control);
			if (!Number.isInteger(seat) || seat < 1 || seat > total) return;
			const distance = lib.threedYouxueDistance(previous, seat, total);
			player.storage.threed_youxue_seat = seat;
			player.storage.threed_youxue_distance = distance;
			player.logSkill("threed_youxue");
			player.markSkill("threed_youxue");
			game.log(player, "选定了第", seat, "座为虚位，移动距离为", distance);
			// 「执行额定的摸牌阶段」= 提前到轮开始执行的摸牌阶段（用户澄清）：此处立即执行，
			//   摸牌数 = 虚位移动的距离；随后 skip 掉正常回合的摸牌阶段（到了正常回合就没有摸牌阶段了）。
			// ⚠️ when 的 filter 必须用标记（threed_youxue_draw）区分：roundStart 本身在 phase 事件链内
			//    派发（content.js:4146），额摸 phaseDraw 的父链里同样有 phase，任何按父链判断的 filter
			//    都会把自己的额摸也过滤掉 ⇒ trig2.num 从未被改 ⇒ 摸牌数不生效（第一版实测 bug）。
			player
				.when("phaseDrawBegin2")
				.filter((evt2) => evt2.threed_youxue_draw === true)
				.step(async (evt2, trig2) => {
					trig2.num = distance;
					if (distance <= 0) trig2.changeToZero();
				});
			const drawEvt = player.phaseDraw();
			drawEvt.set("threed_youxue_draw", true);
			await drawEvt;
			if (player.isIn()) player.skip("phaseDraw");
		},
		onremove(player) {
			delete player.storage.threed_youxue_seat;
			delete player.storage.threed_youxue_distance;
			player.unmarkSkill("threed_youxue");
		},
	},
	threed_chengjing: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		$list(event, player) {
			const upper = lib.threedYouxueUpper(player);
			if (!upper) return [];
			const list = [];
			const seen = new Set();
			for (const card of lib.threedChengjingLastCards(upper)) {
				const name = get.name(card, false);
				const nature = get.nature(card);
				const vcard = get.autoViewAs({ name, nature }, "unsure");
				if (!event.filterCard(vcard, player, event)) continue;
				const key = `${name}|${nature || ""}`;
				if (seen.has(key)) continue;
				seen.add(key);
				list.push([get.type(name), "", name, nature]);
			}
			return list;
		},
		filter(event, player) {
			if (!lib.threedYouxueSeat(player)) return false;
			const upper = lib.threedYouxueUpper(player);
			if (!upper?.isIn()) return false;
			if (!player.countCards("hes")) return false;
			return get.info("threed_chengjing").$list(event, player).length > 0;
		},
		chooseButton: {
			dialog(event, player) {
				return ui.create.dialog("承经", [get.info("threed_chengjing").$list(event, player), "vcard"], "hidden");
			},
			check(button) {
				const me = get.player();
				const vcard = get.autoViewAs({ name: button.link[2], nature: button.link[3] }, "unsure");
				const useVal = me.getUseValue(vcard) || 0;
				if (useVal <= 0) return 0;
				const minCost = me.getCards("hes").reduce((m, c) => Math.min(m, get.value(c, me) + (c.hasGaintag?.("threed_anquan") ? 6 : 0)), Infinity);
				const lower = lib.threedYouxueLower(me);
				const lowerBonus = lower?.isIn?.() && get.attitude(me, lower) !== 0 ? 1.5 : 0;
				return useVal + lowerBonus - minCost * 0.6;
			},
			prompt(links) {
				const upper = lib.threedYouxueUpper(get.player());
				return `###承经###<div class="text center">将一张牌当${upper ? get.translation(upper) : ""}上回合使用过的【${get.translation(links[0][2])}】使用</div>`;
			},
			backup(links) {
				return {
					audio: "threed_chengjing",
					filterCard: true,
					position: "hes",
					selectCard: 1,
					log: false,
					viewAs: { name: links[0][2], nature: links[0][3] },
					check(card) {
						const me = get.player();
						return 15 - get.value(card, me) - (card.hasGaintag?.("threed_anquan") ? 10 : 0);
					},
					ai1(card) {
						const me = get.player();
						return 15 - get.value(card, me) - (card.hasGaintag?.("threed_anquan") ? 10 : 0);
					},
					async precontent(event, trigger, player) {
						player.logSkill("threed_chengjing");
						event._threed_chengjing = true;
					},
				};
			},
		},
		group: ["threed_chengjing_after"],
		ai: {
			order(item, player) {
				const me = player || get.player();
				const evt = _status.event;
				const list = get.info("threed_chengjing").$list(evt, me);
				if (!list.length) return 0;
				const upper = lib.threedYouxueUpper(me);
				const lower = lib.threedYouxueLower(me);
				const minCost = me.getCards("hes").reduce((m, c) => Math.min(m, get.value(c, me) + (c.hasGaintag?.("threed_anquan") ? 6 : 0)), Infinity);
				let best = 0;
				let bestOrder = 0;
				for (const entry of list) {
					const vcard = get.autoViewAs({ name: entry[2], nature: entry[3] }, "unsure");
					const val = me.getUseValue(vcard) || 0;
					const lowerBonus = lower?.isIn?.() ? (get.attitude(me, lower) !== 0 ? 1 : 0) : 0;
					if (val + lowerBonus - minCost * 0.5 > best) {
						best = val + lowerBonus - minCost * 0.5;
						bestOrder = get.order(vcard, me) || 5;
					}
				}
				return best > 0 ? bestOrder : 0;
			},
		},
		subSkill: {
			after: {
				charlotte: true,
				forced: true,
				popup: false,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.skill === "threed_chengjing_backup";
				},
				async content(event, trigger, player) {
					const lower = lib.threedYouxueLower(player);
					if (!lower?.isIn() || !player.isIn()) return;
					const caused = game.getGlobalHistory("everything", (evt) => evt.name === "damage" && evt.card === trigger.card && evt.source === player).length > 0;
					const kind = caused ? "draw" : "hand";
					const result = await player
						.chooseControl("+1", "-1", "cancel2")
						.set("prompt", `承经：是否令${get.translation(lower)}下回合的${kind === "draw" ? "摸牌数" : "手牌上限"}+1或-1？`)
						.set("ai", () => {
							const me = get.player();
							const att = get.attitude(me, lower);
							if (att > 0) return 0;
							if (att < 0) return 1;
							return 2;
						})
						.forResult();
					if (!result?.control || result.control === "cancel2") return;
					const delta = result.control === "+1" ? 1 : -1;
					if (!lower.isIn()) return;
					lower.addSkill("threed_chengjing_buff");
					lower.storage.threed_chengjing_buff = { kind, delta, applied: false, active: false };
					if (lower.hasSkill("threed_chengjing_buff")) lower.markSkill("threed_chengjing_buff");
					game.log(player, "令", lower, "下回合的", kind === "draw" ? "摸牌数" : "手牌上限", delta > 0 ? "+1" : "-1");
				},
			},
			buff: {
				charlotte: true,
				forced: true,
				popup: false,
				mark: true,
				marktext: "承",
				intro: {
					name: "承经",
					content(storage) {
						if (!storage) return "无效果";
						return `<li>下回合${storage.kind === "draw" ? "摸牌数" : "手牌上限"}${storage.delta > 0 ? "+1" : "-1"}`;
					},
				},
				trigger: { player: ["phaseBegin", "phaseDrawBegin2", "phaseAfter"] },
				filter(event, player, name) {
					const data = player.storage.threed_chengjing_buff;
					if (!data) return false;
					if (name === "phaseBegin" || name === "phaseAfter") return true;
					return data.kind === "draw" && data.active && !data.applied;
				},
				async content(event, trigger, player) {
					const data = player.storage.threed_chengjing_buff;
					if (!data) return;
					if (event.triggername === "phaseBegin") {
						data.active = true;
					} else if (event.triggername === "phaseDrawBegin2") {
						data.applied = true;
						trigger.num += data.delta;
					} else if (data.active) {
						delete player.storage.threed_chengjing_buff;
						player.unmarkSkill("threed_chengjing_buff");
						player.removeSkill("threed_chengjing_buff");
					}
				},
				onremove(player) {
					delete player.storage.threed_chengjing_buff;
				},
				mod: {
					maxHandcard(player, num) {
						const data = player.storage.threed_chengjing_buff;
						if (data && data.active && data.kind === "hand") return num + data.delta;
					},
				},
			},
		},
	},
};

// ============ 模块级辅助（后置）============
// ---- threed_11j_luotong.js 后置辅助 ----
// ——— 惠理（3D11J005 骆统）的共用工具：挂 lib ———
// 技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见（R26），所以一律挂 lib。
lib.threed_huili = {
	// “民”~基本牌，“政”~锦囊牌，“军”~装备牌
	types: ["basic", "trick", "equip"],
	typeName(type) {
		if (type == "basic") return "民";
		if (type == "trick") return "政";
		if (type == "equip") return "军";
		return "";
	},
	catName(type) {
		if (type == "basic") return "基本牌";
		if (type == "trick") return "锦囊牌";
		if (type == "equip") return "装备牌";
		return "牌";
	},
	markId(type) {
		if (type == "basic") return "threed_huili_min";
		if (type == "trick") return "threed_huili_zheng";
		if (type == "equip") return "threed_huili_jun";
	},
	typeOfMark(markName) {
		if (markName == "threed_huili_min") return "basic";
		if (markName == "threed_huili_zheng") return "trick";
		if (markName == "threed_huili_jun") return "equip";
		return null;
	},
	/** 牌面类别 → 标记类别；按 get.type(card,"trick") 归类（延时锦囊在无名杀里 type2 也是 trick，算「锦囊牌」→ 政），非三类返回 null */
	typeOfCard(card) {
		if (!card) return null;
		const type = get.type(card, "trick");
		return ["basic", "trick", "equip"].includes(type) ? type : null;
	},
	count(player, type) {
		const id = lib.threed_huili.markId(type);
		return id ? player.countMark(id) : 0;
	},
	/** 「补至1枚」：每轮开始时把三种标记各补到 1；返回是否发生过增减 */
	refill(player) {
		let changed = false;
		for (const type of lib.threed_huili.types) {
			const id = lib.threed_huili.markId(type);
			const before = player.countMark(id);
			if (before == 1) continue;
			changed = true;
			if (before < 1) player.addMark(id, 1 - before, false);
			// 多于 1 枚（例如获得技能的瞬间）同样「补至」，走统一入口弃掉多出的部分
			else lib.threed_huili.remove(player, type, { num: before - 1 });
		}
		return changed;
	},
	introText(player, type) {
		const num = lib.threed_huili.count(player, type);
		return (
			`<li>对应牌面：${lib.threed_huili.catName(type)}（当前 ${num} 枚）` +
			`<li>每轮开始时补至1枚；你成为此类别的牌的目标时弃置此标记。` +
			`<li>你弃置此标记时，可以令一名角色摸一张牌。`
		);
	},
	/**
	 * 弃置某种标记的唯一入口：改 storage（不写引擎日志），再派发一个与引擎同形的 `removeMark` 事件。
	 * 引擎 player.removeMark 的事件形状（player.js:4606-4613）：player / num / markName / log，
	 * 外加 forceDie、includeOut 与 emptyEvent 内容 —— 这里照抄同一形状，
	 * 于是 `trigger: { global: "removeMark" }` 的监听器对所有路径一视同仁。
	 */
	remove(player, type, opts) {
		const id = lib.threed_huili.markId(type);
		if (!id) return 0;
		const count = player.countMark(id);
		let num = typeof opts?.num == "number" ? Math.floor(opts.num) : 1;
		if (!num || num < 1) num = 1;
		if (num > count) num = count;
		if (num <= 0) return 0;
		player.storage[id] = count - num;
		player.syncStorage(id);
		if (count - num > 0) player.markSkill(id);
		else player.unmarkSkill(id);
		game.log(player, "移去了", get.cnNumber(num), "个", `#g【${get.translation(id)}】`);
		const next = game.createEvent("removeMark", false);
		next.player = player;
		next.num = num;
		next.markName = id;
		next.log = false;
		next.forceDie = true;
		next.includeOut = true;
		next.setContent("emptyEvent");
		return num;
	},
};

// ——— 直疏（3D11J005 骆统）的共用工具 ———
lib.threed_zhishu2 = {
	catName(type) {
		return lib.threed_huili.catName(type);
	},
	typeHint(type) {
		return `令一名其他角色使用一张${lib.threed_zhishu2.catName(type)}（对应「惠理·${lib.threed_huili.typeName(type)}」）`;
	},
	/** 有该类别标记、且场上有其他角色用得出该类别牌 的类别列表 */
	availableTypes(player) {
		const list = [];
		for (const type of lib.threed_huili.types) {
			if (lib.threed_huili.count(player, type) <= 0) continue;
			if (!lib.threed_zhishu2.targetsOf(player, type).length) continue;
			list.push(type);
		}
		return list;
	},
	/** 场上其他存活角色（均可被指定） */
	targetsOf(player, type) {
		return game.filterPlayer((target) => target != player && target.isIn());
	},
	hasCardOfType(who, type) {
		return (
			who.countCards("hs", (card) => {
				return get.itemtype(card) == "card" && lib.threed_huili.typeOfCard(card) == type;
			}) > 0
		);
	},
	canSelfUse(player, type) {
		return lib.threed_zhishu2.hasCardOfType(player, type);
	},
	/** AI：队友执行「使用一张牌」的价值 */
	targetValue(player, target) {
		const att = get.attitude(player, target);
		if (att <= 0) return -att;
		if (player.isDamaged()) return att + 2;
		return att + 1;
	},
	/** 「令本阶段直疏失效」 */
	disable(player) {
		if (player.hasSkill("threed_zhishu2_off")) return;
		player.disableSkill("threed_zhishu2_off", "threed_zhishu2");
		player.addTempSkill("threed_zhishu2_off", "phaseUseAfter");
		game.log(player, "的", "#g【直疏】", "于本阶段失效");
	},
};
// ---- threed_11j_wangling.js 后置辅助 ----
// ---- 王凌三个技能的共用判定 / 查询（挂 lib：技能回调会被 StepCompiler 重编译，R26）----

// ① 「场上一种颜色的牌多于其它颜色」
//    统计场上（角色区域 he + 判定区 j）红/黑牌张数。无色牌（get.color 返回 "none"）按「第三种颜色」
//    计入分母——「一种颜色多于其它颜色」要求它严格多于另外每一种，所以红黑并列最多、或无色牌更多
//    都不满足。原生同款统计口径：散断 potceduan（character/bingshi.js:3290-3308）按 get.color 归色计数。
lib.threedWanglingColorCount = function () {
	const count = { red: 0, black: 0, none: 0 };
	for (const current of game.filterPlayer()) {
		for (const card of current.getCards("ej")) {
			const color = get.color(card, false);
			if (color === "red") count.red++;
			else if (color === "black") count.black++;
			else count.none++;
		}
	}
	return count;
};
// 当前「多于其它颜色」的那种颜色："red" / "black" / false
lib.threedZhangchuanColor = function () {
	const { red, black, none } = lib.threedWanglingColorCount();
	if (red > black && red > none) return "red";
	if (black > red && black > none) return "black";
	return false;
};
// 「障川」能转化的素材：当前障川色
lib.threedZhangchuanFilterCard = function (card, player) {
	const color = lib.threedZhangchuanColor();
	if (!color) return false;
	return get.color(card, player) === color;
};
// 障川的虚拟牌（函数式 viewAs）：牌名由窗口决定（闪 / 无懈），花色点数透传素材。
lib.threedZhangchuanViewAs = function (cards, player) {
	const evt = _status.event;
	let name = "shan";
	if (evt?.type === "wuxie") {
		name = "wuxie";
	} else if (typeof evt?.filterCard === "function") {
		if (!evt.filterCard({ name: "shan", isCard: true }, player, evt) && evt.filterCard({ name: "wuxie", isCard: true }, player, evt)) {
			name = "wuxie";
		}
	}
	const vcard = { name, isCard: true };
	const list = Array.isArray(cards) ? cards.filter((card) => get.itemtype(card) === "card") : [];
	if (list.length) {
		vcard.suit = get.suit(list[0], player);
		vcard.number = get.number(list[0], player);
		vcard.nature = get.nature(list[0], player);
	}
	return get.autoViewAs(vcard, list);
};
lib.threedZhangchuanCan = function (player, name, event) {
	if (!lib.threedZhangchuanColor()) return false;
	if (!player.countCards("hes", (card) => lib.threedZhangchuanFilterCard(card, player))) return false;
	if (!event || typeof event.filterCard !== "function") return false;
	return Boolean(event.filterCard({ name, isCard: true }, player, event));
};
// 「手牌少于你的角色」（障川第二段）
lib.threedWanglingLessHandcard = function (player) {
	return game
		.filterPlayer()
		.filter((current) => current !== player && current.isIn() && current.countCards("h") < player.countCards("h"));
};
// 「手牌不多于“星变”牌的其他角色」（回澜第二段）
lib.threedHuilanTargets = function (player) {
	const num = player.getExpansions("threed_xingbian").length;
	return game.filterPlayer().filter((current) => current !== player && current.isIn() && current.countCards("h") <= num);
};
// ---- threed_11j_xiahouxuan.js 后置辅助 ----
// ——— 夏侯玄·朗怀/玄论的共用工具（挂 lib：技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见）———
const THREED_XIAHOUXUAN_SUITS = ["spade", "heart", "club", "diamond"];

// 手牌「包含的花色数」（不算无花色牌）：content 与 dynamicTranslate 共用，描述与实际永不漂移
lib.threedLanghuaiSuitCount = (player) => {
	const suits = new Set();
	// get.suit 走 checkMod（get/index.js:3290-3313），lib.suits 含 "none"（library/index.js:13105），故按四种真花色过滤
	const list = Array.isArray(_status?.suits) && _status.suits.length ? _status.suits : THREED_XIAHOUXUAN_SUITS;
	for (const card of player.getCards("h")) {
		const suit = get.suit(card, player);
		if (list.includes(suit)) suits.add(suit);
	}
	return suits.size;
};

// 朗怀当前态对应的摸牌数（①=包含，②=缺少=4-包含）
lib.threedLanghuaiNum = (player) => {
	const count = lib.threedLanghuaiSuitCount(player);
	return player.storage.threed_langhuai ? 4 - count : count;
};

// 玄论：「可以」是否已被删除（删除后朗怀/玄论成为锁定技）
lib.threedXuanlunLocked = (player) => !!player?.storage?.threed_xuanlun_locked;

// 玄论一次发动记下的四张牌中「还在手牌里」的部分
lib.threedXuanlunCards = (player) => {
	const cards = player?.storage?.threed_xuanlun_cards;
	if (!Array.isArray(cards)) return [];
	const hand = player.getCards("h");
	return cards.filter((card) => hand.includes(card));
};

// 「将四张牌以任意顺序置于牌堆底」：chooseToMove 单列 = 点击排序，数组顺序即进堆顺序
lib.threedXuanlunPutBottom = async (player, cards) => {
	if (!cards.length) return false;
	const result = await player
		.chooseToMove("玄论：点击调整顺序，将四张牌以任意顺序置于牌堆底", true)
		.set("list", [["置于牌堆底", cards]])
		.set("filterOk", (moved) => moved[0].length == cards.length)
		.set("processAI", (list) => {
			// 置底时低价值放后/高价值按需要排序；通常最废的先放或留最差
			const pool = list[0][1].slice(0).sort((a, b) => get.value(b, player) - get.value(a, player));
			return [pool];
		})
		.forResult();
	const bottom = result?.moved?.[0]?.length ? result.moved[0] : cards;
	await game.cardsGotoPile(bottom);
	player.popup(`${get.cnNumber(bottom.length)}下`);
	game.log(player, "将", bottom, "以任意顺序置于了牌堆底");
	return true;
};

// 玄论收尾：回合结束时的二选一（「须」选择一项，不可取消）
lib.threedXuanlunSettle = async (player) => {
	if (!player?.isIn()) return;
	delete player.storage.threed_xuanlun_cards;
	if (player.hasSkill("threed_xuanlun")) player.markSkill("threed_xuanlun");
	const canBottom = player.countCards("he") >= 4;
	const canLock = !lib.threedXuanlunLocked(player);
	if (!canBottom && !canLock) {
		game.log(player, "玄论：没有可执行的选项");
		return;
	}
	let locked = !canBottom;
	if (canBottom && canLock) {
		const result = await player
			.chooseControl([
				"将四张牌以任意顺序置于牌堆底",
				"令“朗怀”和“玄论”删除“可以”，并删除该选项（此后两者成为锁定技）",
			])
			.set("dialogcontrol", true)
			.set("prompt", "玄论：请选择一项")
			.set("ai", () => {
				const me = get.player();
				const sorted = me.getCards("he").slice().sort((a, b) => get.value(a, me) - get.value(b, me));
				const worst4 = sorted.slice(0, 4);
				const loss = worst4.reduce((s, c) => s + Math.max(0, get.value(c, me)), 0);
				const hasCriticalTao = me.hp <= 2 && worst4.some((c) => get.name(c, me) === "tao" || get.name(c, me) === "jiu");
				const lockThreshold = me.hasSkill("threed_langhuai") ? 28 : 24;
				// 失去 4 张总值过高或残血保命濒危时，选择删除「可以」保住这 4 张牌
				if (hasCriticalTao || (me.hp <= 2 && me.countCards("he") <= 5 && loss >= 18) || loss >= lockThreshold) return 1;
				return 0;
			})
			.forResult();
		locked = !!result?.control && result.control.includes("删除");
	}
	if (locked) {
		player.storage.threed_xuanlun_locked = true;
		player.addMark("threed_xuanlun", 1, false);
		player.markSkill("threed_xuanlun");
		game.log(player, "令", "#y朗怀", "和", "#y玄论", "删除了“可以”，并删除了该选项");
		return;
	}
	const pick = await player
		.chooseCard("he", 4, true, "玄论：选择四张牌以任意顺序置于牌堆底")
		.set("ai", (card) => 20 - get.value(card, get.player()))
		.forResult();
	if (pick?.cards?.length) {
		await lib.threedXuanlunPutBottom(player, pick.cards);
	}
};

// ——— 动态描述（转换技两态高亮 + 「删除可以」同源）———
// 同源：filter/cost 读 lib.threedXuanlunLocked，这里读同一函数 ⇒ 描述与实际判定永不漂移（AGENTS §6）。
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_langhuai = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const locked = lib.threedXuanlunLocked(player);
	const state = !!player?.storage?.threed_langhuai;
	let one = "①包含";
	let two = "②缺少";
	if (state) two = blue(two);
	else one = blue(one);
	return `转换技，摸牌阶段，你${locked ? "须" : "可以"}展示手牌（无牌则不展示）并改为摸其中${one}${two}花色数的牌。`;
};
lib.dynamicTranslate.threed_xuanlun = function (player) {
	if (!lib.threedXuanlunLocked(player)) return lib.translate?.threed_xuanlun_info || "玄论";
	return "当你受到伤害后，你摸四张牌；你发动此技能的回合结束时，你须将四张牌以任意顺序置于牌堆底。";
};
// ---- threed_12j_kebineng.js 后置辅助 ----
// ====================================================================================
// 附义工具（挂 lib：content 会被 StepCompiler 重编译，模块级函数不可见，统一走 lib）
// 这里静态计算「失去的枭行/狼志」，供 filter 之外的展示/日志复用（content 内已内联，无需此函数）。
// 保留一个对外可见的判定，便于将来其它技能联动查询轲比能是否已失去两技。
// ====================================================================================
lib.threedKebinengLostSkills = function (player) {
	const lost = [];
	if (!player.hasSkill("threed_xiaoxing")) lost.push("threed_xiaoxing");
	if (!player.hasSkill("threed_langzhi")) lost.push("threed_langzhi");
	return lost;
};
// ---- 覆江辅助（threed_10j_zhangti）----
// 判断某张牌在被获得前是否由 player 失去（用于交换手牌这类「本事件无 lose 记录」的路径）。
// 做法照原生查牌移动历史的通用写法：game.getGlobalHistory("cardMove")（jsrg.js:10279、xianding.js:27268）。
// 只认「最近一次」涉及该牌的 lose，避免同一张牌来回交换时误判。
lib.threedFujiangWasMine = function (card, player) {
	if (!card || !player) return false;
	let lastLose = null;
	for (const evt of game.getGlobalHistory("cardMove")) {
		if (evt.name != "lose" || evt.player !== player) continue;
		if (!Array.isArray(evt.cards) || !evt.cards.includes(card)) continue;
		lastLose = evt;
	}
	return !!lastLose;
};

// ---- threed_12j_lougui.js 后置辅助 ----
// ——— 共用工具（挂 lib：StepCompiler 重编后模块级局部名不可见，R26）———

// 找到场上的娄圭（主将或副将）
lib.threedLouguiPlayer = function () {
	return game.filterPlayer((current) => current.name == "threed_lougu" || current.name2 == "threed_lougu")[0];
};

// 娄圭防具栏是否有“凝备”牌。
// 〖凝备〗置入的是衍生牌 threed_ningbei_card（viewAs 虚拟装备，实体底牌存在 vcard.cards 里）。
// 判虚拟牌名而不是实体牌的 gaintag：装备区展示与判定都以虚拟装备为准，
// getVEquips("equip2") 直接给出防具栏的虚拟装备（player.js:1814）。
lib.threedNingbeiInArmor = function (lougui) {
	if (!lougui) return false;
	return lougui.getVEquips("equip2").some((vcard) => vcard.name == "threed_ningbei_card");
};

// 把“区域里选中的牌”解析成可操作的实体牌：viewAs 展示牌取 card.cards[0]。
lib.threedResolveRealCard = function (card) {
	if (!card) return null;
	if (Array.isArray(card.cards) && card.cards.length) return card.cards[0];
	return card;
};
// ---- threed_12j_zhangkai.js 后置辅助 ----
// ——— 拜泪的共用判定（挂 lib：技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见）———

// “体力值唯一为1的角色”：场上恰好一名角色体力为 1，返回该角色，否则 null
lib.threed_bailei_uniqueHp1 = function () {
	const list = game.filterPlayer((current) => current.isIn() && current.getHp() == 1);
	return list.length == 1 ? list[0] : null;
};

// “体力唯一最多的角色”：严格唯一的最高体力者，返回该角色，否则 null
lib.threed_bailei_uniqueMaxHp = function () {
	let found = null;
	let max = -1;
	let count = 0;
	for (const current of game.filterPlayer((c) => c.isIn())) {
		const hp = current.getHp();
		if (hp > max) {
			max = hp;
			found = current;
			count = 1;
		} else if (hp == max) {
			count++;
		}
	}
	return count == 1 ? found : null;
};
// ---- threed_12j_zhouchu.js 后置辅助 ----
// ——— 侠横的共用工具（挂 lib：技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见）———

// 「【】中的内容」是否已被删除：content 与 dynamicTranslate 读同一个字段（AGENTS §6 同源原则）
lib.threed_xiahengDeleted = (player) => !!player?.storage?.threed_xiaheng;

// 「以此法选择包括你在内三名不同的角色」：弃牌目标 A、伤害目标 B、你 三人互不相同
lib.threedXiahengThree = (player, chosen, damaged) => {
	if (!player || !chosen || !damaged) return false;
	if (chosen == damaged) return false;
	if (chosen == player) return false;
	if (damaged == player) return false;
	return true;
};

// 三种惩罚，按 A / B 的关系决定（描述：A≠B 且都不是你 ⇒ 减上限；A==B ⇒ 失去体力）
lib.threedXiahengPunish = (player, chosen, damaged) => {
	const same = chosen == damaged;
	const bothOther = !same && chosen != player && damaged != player;
	// 两段【】互斥，不会同时命中；「其中有一个是你」时两句都不命中
	if (same) {
		game.log(player, "因「侠横」失去了", "#y1点体力");
		// 体力流失（不是伤害），走 loseHp
		return player.loseHp(1);
	}
	if (bothOther) {
		game.log(player, "因「侠横」减少了", "#y1点体力上限");
		return player.loseMaxHp(1);
	}
	return void 0;
};

// ——— 动态描述：删除【】后只剩「弃两张 + 造成1点伤害」———
// 引擎取技能说明时优先读 lib.dynamicTranslate（get/index.js:3850-3860，skillInfoTranslation），
// 询问面板 prompt2 仍走 lib.translate[..._info]（get/index.js:1485-1490），所以 content 里的 prompt 自己写死短句。
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_xiaheng = function (player) {
	if (lib.threed_xiahengDeleted(player)) {
		return "锁定技，出牌阶段开始时，你弃置一名角色两张牌（不足则全弃），再对一名角色造成1点伤害。";
	}
	return lib.translate?.threed_xiaheng_info || "锁定技，出牌阶段开始时，你弃置一名角色两张牌（不足则全弃），再对一名角色造成1点伤害。";
};


// ===== 来自 threed_13j_caobiao.js 的模块级辅助 =====
// ============================================================================
// 3D13J001 曹彪（魏 · 4/4 · 莽原星散 · 设计：梦貘）
// 技能：threed_wangye（妄野，转换技 + 印牌）/ threed_huangtu（荒途，觉醒技）
//
// 一人一文件：只放本武将的技能对象与模块级辅助；由主代理统一合并进 threed.js。
// 约定：技能回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，
//       不读模块级局部名（R26）；模块级辅助一律挂到 lib 上。
// ============================================================================

// ============================================================================
// 妄野的模块级辅助（挂 lib，供重编译后的回调读取，R26）
// ============================================================================
// 四个转换项（顺序即序号 0..3）：
//   0 → ①「造成伤害」
//   1 → ②「弃」或「抵消」
//   2 → ③「摸」或「获得」
//   3 → ④「回复体力」
// 「即时牌」= 非延时、非装备的牌：get.type2(name) ∈ {basic, trick}
//   （延时锦囊 type=="delay"、装备牌 type=="equip"，都被 get.type2 排除）
lib.threedWangyeStates = [
	{ key: "damage", words: ["造成"] }, // ①造成伤害：收窄到「造成」避免误配
	{ key: "discard", words: ["弃置", "抵消"] }, // ②弃(弃置) / 抵消
	{ key: "draw", words: ["摸", "获得"] }, // ③摸 / 获得
	{ key: "recover", words: ["回复"] }, // ④回复体力
];

// 当前转换态序号：storage 由 changeZhuanhuanji("threed_wangye")（zhuanhuanji:"number"）累加，
// 取模 4 即当前项（0..3）。同源：filter / viewAs / dynamicTranslate 都读它。
lib.threedWangyeState = (player) => {
	const n = player?.storage?.threed_wangye;
	return ((typeof n == "number" ? n : 0) % 4 + 4) % 4;
};

// 该牌的牌面/效果文本，用来匹配「描述或效果中含有某关键词」。
// 用 get.cardDescription（原生牌面信息拼装：类型/子类型/攻击范围/info/append/应变），
// 与 dcxiaowu 用 get.cardDescription(card2, player).includes("【杀】") 同一口径（xianding.js:28757）。
lib.threedWangyeCardText = (node, player) => {
	try {
		return get.cardDescription(node, player) || "";
	} catch (e) {
		return "";
	}
};

// 该牌名是否属于当前某一转换项要匹配的「即时牌」。option：0..3；返回布尔。
lib.threedWangyeNameMatches = (name, player, option) => {
	if (!name || !lib.card?.[name]) return false;
	const type2 = get.type2(name);
	if (type2 != "basic" && type2 != "trick") return false; // 排除装备 / 延时锦囊
	const text = lib.threedWangyeCardText({ name }, player);
	if (!text) return false;
	const st = lib.threedWangyeStates[option];
	if (!st) return false;
	return st.words.some((w) => text.includes(w));
};

// 当前窗口下，某种转换项能印的全部牌名（VCard 列表）；交给 event.filterCard 判窗口合法性。
lib.threedWangyeCandidates = (event, player, option) => {
	return get.inpileVCardList((info) => {
		if (info[0] != "basic" && info[0] != "trick") return false;
		const name = info[2];
		if (!lib.threedWangyeNameMatches(name, player, option)) return false;
		try {
			return event.filterCard(new lib.element.VCard({ name, nature: info[3], isCard: true }), player, event);
		} catch (e) {
			return false;
		}
	});
};

// 「每回合限一次」：phaseBegin（任意角色回合开始）清 used；结算时置 true。
lib.threedWangyeUsed = (player) => !!player?.storage?.threed_wangye_used;

// 已发动过的转换项集合（荒途觉醒判据）：storage.threed_wangye_done = {0:true,...}
lib.threedWangyeMarkDone = (player, option) => {
	if (!player.storage.threed_wangye_done || typeof player.storage.threed_wangye_done != "object") {
		player.storage.threed_wangye_done = {};
	}
	player.storage.threed_wangye_done[option] = true;
};
lib.threedWangyeAllDone = (player) => {
	const done = player?.storage?.threed_wangye_done;
	if (!done || typeof done != "object") return false;
	return [0, 1, 2, 3].every((i) => !!done[i]);
};

// 妄野动态描述（转换技四项高亮；荒途删去（）内容后隐藏后半段）——同源原则：读 storage 与 used。
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_wangye = function (player) {
	const blue = (t) => `<span class="bluetext">${t}</span>`;
	const op = lib.threedWangyeState(player);
	const used = lib.threedWangyeUsed(player);
	const deleted = !!player?.storage?.threed_wangye_deleted;
	const items = ["①“造成伤害”", "②“弃”或“抵消”", "③“摸”或“获得”", "④“回复体力”"];
	const shown = items.map((t, i) => (i == op ? blue(t) : t));
	let str =
		`转换技，每回合限一次${used ? "（本回合已发动）" : ""}，你可以将若干张牌当描述或效果中含有` +
		shown.join("") +
		"的即时牌使用";
	if (!deleted) str += "；（此牌结算后，若你的手牌数与体力值各为奇偶，你失去1点体力）";
	str += "。";
	if (deleted) str += "（【荒途】觉醒后此处内容已删去：你进入濒死状态时死亡。）";
	return str;
};
// ===== 来自 threed_13j_liuba.js 的模块级辅助 =====
// ============================================================================
// 3D13J005 刘巴（蜀 3/3，称号：持筹治乱，设计：浅水）
//   技能：丰政 / 玉律
// 一人一文件：本文件只放这一个武将的两个技能与 lib 辅助。
// 约定：技能回调会被 StepCompiler 重编译，回调里只读参数 / storage / lib，
//   不读模块级局部变量（R26）——所有跨回调复用的辅助一律挂到 lib.* 上。
// ============================================================================

// ----------------------------------------------------------------------------
// 丰政 · 模块级辅助
// ----------------------------------------------------------------------------
// 「点数之和为 K」的 K = 固定 13 点（用户确认：不是体力值，是固定的 13）。
// 所有角色共用同一常量，与描述「点数之和为K」一致；K 与发动者无关。
lib.threedFengzhengK = () => 13;

// 丰政转化牌的标记 tag：标记那些作为【无中生有】底牌被转化使用的实体牌。
// 用 eternal_ 前缀，跨区域移动时引擎不剥除（card.js:216-237，content.js:10956/11013）。
lib.threedFengzhengTag = "eternal_threed_fengzheng";

// 判断一张牌是否是「本轮」丰政转化过的牌：实体牌看 gaintag + storage 轮号，虚拟牌看底牌 / storage（§9.5 三路）
lib.threedFengzhengCard = (card) => {
	if (!card) return false;
	const round = typeof game.roundNumber == "number" ? game.roundNumber : 0;
	const roundOk = (c) => !c?.storage || c.storage.threed_fengzheng_round == undefined || c.storage.threed_fengzheng_round === round;
	if (card.hasGaintag?.(lib.threedFengzhengTag) && roundOk(card)) return true;
	if (card.storage?.threed_fengzheng_view && roundOk(card)) return true;
	return (
		Array.isArray(card.cards) &&
		card.cards.some((sub) => sub.hasGaintag?.(lib.threedFengzhengTag) && roundOk(sub))
	);
};

// 废弃的登记簿保留占位（改用弃牌堆扫描 + storage 轮号筛选，无需单独登记）
if (!lib.threedFengzhengDiscarded) lib.threedFengzhengDiscarded = [];

// 从当前弃牌堆里捞出本轮被标记的实体牌（去重），返回卡片数组。
lib.threedFengzhengCollect = () => {
	const seen = new Set();
	const list = [];
	const scan = (card) => {
		if (!card || seen.has(card)) return;
		if (!lib.threedFengzhengCard(card)) return;
		// 只收"在弃牌堆"的牌（实体牌直接看位置；虚拟牌回落到底牌位置，§9.5）
		if (get.position(card) != "d") return;
		seen.add(card);
		list.push(card);
	};
	if (typeof ui?.discardPile?.children !== "undefined") {
		for (const card of Array.from(ui.discardPile.children || [])) scan(card);
	}
	return list;
};

// 清算后清空登记簿
lib.threedFengzhengReset = () => {
	lib.threedFengzhengDiscarded.length = 0;
};

// ----------------------------------------------------------------------------
// 玉律 · 模块级辅助
// ----------------------------------------------------------------------------
// 玉律当前声明的点数存 player.storage.threed_yulv（1..13）。点数读取统一走这个辅助。
lib.threedYulvPoint = (player) => {
	const n = player?.storage?.threed_yulv;
	return typeof n == "number" && n >= 1 && n <= 13 ? n : 0;
};

// 「本次事件里进入弃牌堆、且点数为 point 的牌」——玉律 watch 子技 filter/getIndex 的唯一真源。
// 引擎里牌进弃牌堆有两条路径，但**处理区的牌会先后走两条**，必须去重（否则玉律发动两次）：
//   ① cardsDiscard：card.discard() 直接推进弃牌堆（content.js:2564-2576）；
//      getd() 无 player 参数时直接返回 this.cards（game/index.js:1301-1304）。
//   ② lose：从手牌/装备/判定区失去并移入 position（未指定时默认 ui.discardPile，player.js:8571-8572）；
//      lose 自带 getl() 取本次失去的 cards（player.js:8589-8605）。
// ⚠️ 去重：lose 的 position 若是处理区（ui.ordering），引擎随后创建 orderingDiscard 事件
//    （content.js:11040-11049），其 content 就是 game.cardsDiscard(cards)（content.js:2595-2600），
//    于是同一张牌先派发 loseAfter、再派发 cardsDiscardAfter ⇒ 会发动两次。
//    因此 lose 只认 position === ui.discardPile（真正"失去进弃牌堆"），处理区一律交给 cardsDiscardAfter。
// ⚠️ 也不再监听 loseAsyncAfter / equipAfter / addJudgeAfter / addToExpansionAfter：这些是**父事件**，
//    其下都有独立 lose 子事件并各自派发 loseAfter，一并监听会重复计数。
// 最后要求牌此刻确实在弃牌堆（get.position == "d"），避免"曾经移入又被拿走"的误判。
lib.threedYulvDiscarded = (event, point) => {
	if (!event || !point) return [];
	// 去重：处理区的 lose 后续会再派发一次 cardsDiscardAfter，此处排除（见上方说明）。
	if (event.name == "lose" && event.position != ui.discardPile) return [];
	if (event.name == "lose" && event.position != ui.discardPile) return [];
	const out = [];
	const push = (card) => {
		if (!card || get.itemtype(card) != "card") return;
		if (out.includes(card)) return;
		if (get.number(card) !== point) return;
		if (get.position(card) != "d") return;
		out.push(card);
	};
	let pool = [];
	if (typeof event.getd == "function") {
		try {
			pool = event.getd() || [];
		} catch (e) {
			pool = [];
		}
	}
	if (!pool.length && event.name == "lose" && typeof event.getl == "function") {
		try {
			const got = event.getl(event.player);
			pool = got?.cards || [];
		} catch (e) {
			pool = [];
		}
	}
	if (!pool.length && Array.isArray(event.cards)) pool = event.cards;
	for (const card of pool) push(card);
	return out;
};
// ===== 来自 threed_13j_ruanji.js 的模块级辅助 =====
// ============================================================================
// 3D13J003 阮籍（魏 · 3体力 · 楚囚酲梦 · 设计：不能更改）
//
// 技能【酾难】：
//   其他角色使用仅指定自己为目标的即时牌时，你可以翻面并成为此牌的额外目标。
// 技能【吟翎】：
//   你仅成为过一张牌的目标的回合结束时，你可以视为使用一张与该牌牌名字数和为5的即时牌；
//   若你不处于【酒】状态，以此法使用的牌仅对一个目标生效。
//   FAQ：处于【酒】状态即受酒的效果①"目标角色于此回合内使用的下一张【杀】的伤害+1"的影响。
//
// 一人一文件：只放本武将的两个技能对象与模块级辅助；由主代理统一合并进 threed.js。
// 约定：技能回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，
//       不读模块级局部名（R26）；模块级辅助一律挂到 lib 上。
// ============================================================================

// ---------------------------------------------------------------------------
// 公共概念（原生取证）
// ---------------------------------------------------------------------------
// · 「即时牌」= 非延时锦囊、非装备的牌，即基本牌 + 普通锦囊：get.type(name) ∈ {"basic","trick"}
//   （延时锦囊 get.type 恒为 "delay"、装备为 "equip"，天然被排除；同 sanshe/caobiao「即时牌」口径）。
// · 「翻面」= player.turnOver()（player.js:9540）。
// · 「成为此牌的额外目标」= trigger.targets.add(player)，并在 useCard2 阶段同步
//   triggeredTargets2（惰性初始化，两处都加；坑清单 #37 / 本扩 xingyu_linan 实锤）。
// · 「牌名字数和」= 各牌 get.name(...) 取译名后的字数之和（本扩 chashui.js:11069 同口径：
//   get.translation(name).length）。
// · 「视为使用」= 凭空印牌（无素材三件套；印牌类技能标准 §0.6）。
// · 「处于【酒】状态」= 引擎「酒」状态即玩家身上挂着临时技能 "jiu" 且 storage.jiu 有值
//   （card/extra.js:99-108 使用【酒】时 addSkill("jiu") + storage.jiu += baseDamage；
//    card/extra.js:1058 onremove 时 delete player.storage.jiu；effects[] ①即
//    card/extra.js:1026 jiu.trigger 在 useCard1 给【杀】+baseDamage）。
//   故口令：「不处于【酒】状态」= !player.hasSkill("jiu")。

// ============================================================================
// 【酾难】threed_shinan
//   七问：
//     谁   = 阮籍自己（被动回应他人用牌）。
//     何时 = 其他角色使用牌时，且该牌为「仅指定自己为目标」的即时牌 → global "useCard2"
//            （content.js:9317，此阶段改 trigger.targets 会真正改变结算目标；useCard1 之后、
//             useCardToTargeted 之前；同 xingyu_linan / twhengjiang）。
//     条件 = ① 使用者是别人；② 牌为即时牌（basic/trick）；③ 当前唯一目标就是使用者自己；
//            ④ 阮籍可成为其合法目标（lib.filter.targetEnabled2 —— 覆盖【桃】满血不能吃、
//             【酒】modTarget:true 等牌自身规则）。
//     代价 = 「可以」→ 翻面（player.turnOver()）。取消路径 = 不发动（翻面是有代价的）。
//     效果 = 阮籍成为此牌的额外目标（trigger.targets.add）。
//     持续 = 一次性（本次结算）。
//     边界 = 已死亡/离场的阮籍不参与；无懈等无目标牌不会命中（targets 不为 1）；
//             翻面后不能再当额外目标时也不弹。
//   ── 原生同模式 3+ ──
//     · jsrg.js:715-738（useCardToPlayer + 成为额外目标 trigger.targets.add(player)）
//     · character/mobile.js:16935 / character/mobile.js:23335（追加目标 trigger.targets.addArray/push）
//     · 本扩 xingyu_linan（xingyu.js:1400-1429，useCard2 + 只指定自己 + turnOver + targets.add）
//   AI：翻面是有代价的（失去下回合行动）；仅当这张牌对阮籍明显有利（如【无中】摸牌、
//       友方【桃】/回血）才发动 → ai.check 里按 get.effect(player, card, source, player) 判正。
// ============================================================================

// ============================================================================
// 【吟翎】threed_yinling
//   七问：
//     谁   = 阮籍自己。
//     何时 = 「回合结束时」→ 自己的回合（player "phaseEnd"，整回合所有阶段跑完派发，
//            content.js:4307-4310）。此处的「牌」是「本回合内」阮籍成为过目标的牌。
//     条件 = 「你仅成为过一张牌的目标」——本回合内阮籍成为目标的不同「牌」恰为 1 张
//            （不是被指向的次数，是不同牌的张数）。用 useCardToTargeted 记录本回合
//            阮籍成为过目标的那些 useCard 事件，按牌去重；恰为 1 张才结算。
//     代价 = 「可以」→ 取消路径（不印牌）。
//     效果 = 视为使用一张与该牌牌名字数和为 5 的即时牌（basic/trick，且排除【闪】【无懈】
//            这类不能主动使用的牌），候选按「当前用得出」过滤（hasUseTarget 全链）。
//     持续 = 一次性。
//     边界 = 不处于【酒】状态 ⇒ 仅对一个目标生效：先算合法目标，0/1 个直接指定，
//             ≥2 个才让玩家选一个；处于【酒】状态 ⇒ 正常使用（可能多目标）。
//            本回合记录的牌须是即时牌才可能凑出「字数和 5」的即时牌（否则无候选，自然跳过）。
//   ── 原生同模式 3+ ──
//     · 本扩 xingyu_yinling（xingyu.js:1430-1505，几乎同款；本技能把结果存 storage 更稳）
//     · 视为使用 + hasUseTarget 过滤候选：xiaobai.js:3072-3144（博文）、sanshe 先略
//     · 使用窗「仅对一个目标生效」分流：zizi_yinggong（qunsai.js:8940-8951，hasUseTarget + addCount:false）
//   AI：本回合只被一张牌指向时，印一张即时牌通常是正收益 → 默认发动（chooseBool ai = 1）；
//       选牌用 getUseValue；选目标用 get.effect。
// ============================================================================
// ===== 来自 threed_13j_tianyu.js 的模块级辅助 =====
// 3D13J002 田豫（魏 4/4，称号：剑鸣朔疆，设计：拉普拉斯）
// 一人一文件：本文件只放这两名武将的技能对象；模块级辅助一律挂到 lib 上
// （技能回调会被 StepCompiler 重编译，模块级局部名在重编后不可见，AGENTS R26）。
//
// 技能：
// 【鼓锐】每回合限一次，当其他角色使用基本牌时，你可以使用或重铸一张装备牌，
//         令该基本牌的伤害值或回复值+1；然后你可以转移其目标并令"鼓锐"于此轮失效。
// 【钟歇】觉醒技，当一名角色因受到至少2点的单次伤害而死亡时，或回合结束时，你场上的牌数为
//         唯一最大，你从弃牌堆或场上获得共计至多三张装备牌，令这些牌不计入手牌上限，然后废除装备区。

// ============================================================================
// 模块级辅助（挂 lib，供 StepCompiler 重编译后的回调读取）
// ============================================================================

// —— 鼓锐：本回合次数记账。用 usable:1 引擎托管，无需额外 storage ——

// —— 鼓锐：「于此轮失效」的标记技能 id（转移目标后挂上，expire = roundStart）——
lib.threedGuruiBan = "threed_gurui_ban";

// —— 鼓锐：转移目标（改写 useCard 的 trigger.targets）——
// 在 useCard 事件（content.js:9322）改写 targets 会真正改变结算目标（早于 useCardToPlayer:9414）。
// 参照 twhengjiang（tw.js:26364-26370）trigger.targets.length=0 + addArray 改目标。
lib.threedGuruiTransfer = async function (trigger, player) {
	const card = trigger.card;
	if (!card || !trigger.targets || !trigger.targets.length) return;
	const actor = trigger.player;
	const valid = game.filterPlayer((current) => actor.canUse(card, current));
	if (!valid.length) return;
	const need = Math.min(trigger.targets.length, valid.length);
	const want = await player
		.chooseBool(
			`鼓锐：是否转移${get.translation(card)}的目标？（若转移，则“鼓锐”于此轮失效）`,
			`改为：${get.translation(valid.sortBySeat())}中的${get.cnNumber(need)}名角色。`
		)
		.set("ai", () => {
			const player2 = get.player();
			const oldEffect = (trigger.targets || []).reduce((s, t) => s + get.effect(t, card, actor, player2), 0);
			const sortedEffs = valid.map((t) => get.effect(t, card, actor, player2)).sort((a, b) => b - a);
			const best = sortedEffs.slice(0, need).reduce((s, v) => s + v, 0);
			return best > oldEffect + (oldEffect > 0 ? 2 : 0);
		})
		.forResult();
	if (!want?.bool) return;
	const res = await player
		.chooseTarget(
			`鼓锐：为${get.translation(card)}重新指定${get.cnNumber(need)}名目标`,
			need,
			(c, player2, target) => actor.canUse(card, target)
		)
		.set("ai", (target) => get.effect(target, card, actor, get.player()))
		.forResult();
	if (!res?.bool || !res.targets?.length) return;
	trigger.targets.length = 0;
	trigger.targets.addArray(res.targets);
	for (const key of ["triggeredTargets1", "triggeredTargets2", "triggeredTargets3", "triggeredTargets4"]) {
		if (Array.isArray(trigger[key])) trigger[key].length = 0;
	}
	game.log(player, "将", card, "的目标改为", res.targets);
	// 「令鼓锐于此轮失效」：按《坑-技能失效与标记显示.md》写法 A+：
	//   ① disableSkill(载体键, 主技能 id) ⇒ 主技能功能失效 + **描述变灰**（opacity:0.5，引擎自动渲染）；
	//   ② addTempSkill(载体键, "roundStart") ⇒ 本轮结束自动移除载体，其 onremove 里 enableSkill 恢复。
	//   载体键 = lib.threedGuruiBan，主技能 filter 用 hasSkill(载体键) 判失效（不能判主技能：被禁用后 hasSkill 恒 false）。
	player.disableSkill(lib.threedGuruiBan, "threed_gurui");
	player.addTempSkill(lib.threedGuruiBan, "roundStart");
};

// —— 钟歇：判定「场上的牌数」= 装备区 + 判定区的牌数之和（原生 twxingqi 同款 tw.js:15982）——
lib.threedZhongxieFieldNum = (target) => (target ? target.countCards("ej") : 0);
// 唯一最大：自己的场上牌数严格大于其余每一名存活角色
lib.threedZhongxieUniqueMaxField = (player) => {
	if (!player || !player.isIn()) return false;
	const mine = lib.threedZhongxieFieldNum(player);
	if (mine <= 0) return false;
	let strictlyGreater = true;
	game.countPlayer((current) => {
		if (current === player) return;
		if (lib.threedZhongxieFieldNum(current) >= mine) strictlyGreater = false;
	});
	return strictlyGreater;
};

// —— 钟歇：收集当前可获得的装备牌（弃牌堆 + 所有人的装备区）——
lib.threedZhongxieGainable = () => {
	const cards = [];
	// 场上：所有存活角色的装备区
	game.countPlayer((current) => {
		cards.addArray(current.getCards("e"));
	});
	// 弃牌堆：装备牌
	for (const card of ui.discardPile.childNodes) {
		if (get.type(card, null, false) === "equip") cards.push(card);
	}
	return cards;
};
// ===== 来自 threed_13j_xiangchong.js 的模块级辅助 =====
// ============================================================================
// 3D13J004 向宠（蜀 · 4体力 · 岂止岳能 · 设计：拉普拉斯）
//
// 技能【完阵】：
//   当你需要使用或打出基本牌时，你可以将竖置的武将牌横置，视为使用或打出之，
//   或重置武将牌并弃置3-X张牌（X为你此次连环状态期间使用的牌数且至多为3）。
//
// ---- 拆描述（七问）----
//   谁   = 向宠自己。
//   何时 = 「当你需要使用或打出基本牌时」⇒ 使用窗 chooseToUse（出牌阶段空闲用牌 /
//          被杀要【闪】(type:"respondShan"，仍是 chooseToUse) / 濒死求桃酒 / 借刀"使用杀"）
//          + 打出窗 chooseToRespond（南蛮/决斗打出杀、万箭打出闪）。故 enable 两者都要。
//   条件 = 分两种模式，由当前连环状态决定其一：
//          ① 武将牌竖置（未横置）⇒ 「将竖置的武将牌横置」= 进入连环状态（player.link()）；
//          ② 武将牌横置（已连环）⇒ 「重置武将牌」= 解除连环（player.link() 再次调用即反向）。
//          两种模式互斥：竖置时只有①可做，横置时只有②可做。
//   代价 = ① 免费（只是横置自己）；② 重置后须弃置 3-X 张牌（X 见下，可用于支付的牌不足则不能选②）。
//   效果 = 视为使用/打出「之」——即当前窗口正在请求的那张基本牌（由 event.filterCard 实测决定，
//          不硬编码牌名），凭空印牌（无素材三件套）。
//   持续 = 一次性。
//   边界 = 只印基本牌（get.type(name)=="basic"），绝不放行【无懈】等锦囊；
//          无懈窗（type=="wuxie"）直接排除；X = min(此次连环期间使用牌数, 3)；
//          模式① 横置后本次用出之牌本身也会计入一次 useCard（符合"连环期间使用的牌数"字面）。
//
// ---- 概念对照（原生取证，全部在 character/** 找到 >=3 同模式）----
//   · 「武将牌横置/重置」= 连环状态，用 player.link()/isLinked()，**不是** turnOver() 翻面：
//       xianwan(character/yingbian.js:1700，①"武将牌未横置则横置并视为使用【闪】"
//         ——filter 用 player.isLinked()、precontent 用 player.link())；
//       decadechunlao(character/refresh.js:9549，"武将牌未横置则横置并视为使用【酒】"，
//         viewAsFilter:!player.isLinked()、precontent:player.link())；
//       duansuo(character/mobile.js:33135 "重置任意名处于连环状态的角色")。
//     ⚠️ 任务提示里的 turnOver() 是干扰项：描述明言「重置武将牌」，而"重置"是连环状态的标准撤销词
//        （原生 duansuo/xianwan② 都这么用），且技能自身写"此次连环状态期间"，故按连环(link)实现。
//   · 「视为使用/打出基本牌」= 印牌。使用或打出双窗用 enable:["chooseToUse","chooseToRespond"]：
//       longdan(character/standard.js:1544)、longhun2(character/extra.js:2788)；
//       运行时牌面(按窗口定牌名) + chooseButton/backup 照本扩 threed_shilie(qunsai.js:11485)、
//       zizi_baisi(qunsai.js:8060，打出窗写回 result.card)。
//   · 「开窗预检 hiddenCard」：运行时牌面必须按牌名收窄（只放 basic），见响应与抵消.md §2.3。
//   · 「连环期间使用的牌数」：useCard 计数存 storage，进入连环（linkAfter 且已横置）时清零
//       —— linkAfter 的 filter 看到的是翻转后状态（refaen character/refresh.js:7695 用
//          event.player.isLinked() 判横置后）。
// ============================================================================

// 模块级辅助挂到 lib（StepCompiler 重编后模块级局部名不可见，R26）。
// 计数存于子技能 threed_wanzhen_mark 的 storage（同 player.storage 命名空间），
// 这样 mark 子技能的 intro.markcount 能直接读到并显示数量。
lib.threedWanzhenCount = function (player) {
	return player.getStorage("threed_wanzhen_mark", 0);
};
lib.threedWanzhenX = function (player) {
	return Math.min(3, lib.threedWanzhenCount(player));
};
// 当前窗口请求的基本牌名列表（穷举 lib.inpile 里的基本牌，用假牌实探窗口，别猜 event.name）。
lib.threedWanzhenNames = function (event, player) {
	if (!event || typeof event.filterCard != "function") return [];
	const names = [];
	for (const info of get.inpileVCardList((i) => i[0] == "basic")) {
		const name = info[2];
		if (names.includes(name)) continue;
		if (event.filterCard(get.autoViewAs({ name, isCard: true }, []), player, event)) names.push(name);
	}
	return names;
};
// 该模式此刻是否可发动：
//   模式①（横置）：未连环即可（免费）；
//   模式②（重置）：已连环，且能弃得起 3-X 张牌。
lib.threedWanzhenMode = function (player) {
	if (!player.isLinked()) return "link";
	const need = 3 - lib.threedWanzhenX(player);
	if (player.countCards("he") < need) return null;
	return "reset";
};
// 完整可用性（filter / hiddenCard / ai 共用同一口径）：模式可用 + 窗口确实请求基本牌。
lib.threedWanzhenCan = function (player, event) {
	if (!lib.threedWanzhenMode(player)) return false;
	return lib.threedWanzhenNames(event, player).length > 0;
};
// ===== 来自 threed_13j_xumu.js 的模块级辅助 =====
// ============================================================================
// 3D13J006 徐母（蜀 · 3/3 · 暮榆犹树 · 设计：zhengqunheng）
// 技能：threed_yanchi（砚斥，拼点 + 将拼点牌当【杀】对其使用）
//       threed_zhaozhong（召忠，global 给牌 + 视为使用【无中生有】+ 失效恢复）
//
// 一人一文件：只放本武将的技能对象与模块级辅助；由主代理统一合并进 threed.js。
// 约定：技能回调会被 StepCompiler 重编译，因此只读参数 / storage / lib，
//       不读模块级局部名（R26）；模块级辅助一律挂到 lib 上（本文件辅助挂到技能对象上也同样安全）。
// ============================================================================


// ===== 以下模块级辅助来自 threed_15j_g1.js =====
// ============================================================================
// 3D15J001 丁斐（魏 · 3/3 · 贪不殉利 · 设计：左小白）
//   技能：threed_chutu（畜突）、threed_tanlan（坦婪）
// 3D15J002 秦朗（魏 · 4/4 · 纛立朔土 · 设计：猪）
//   技能：threed_zhengyun（征云）
//
// 约定：独立临时文件；模块级辅助一律挂 lib.*；技能对象内联写进 export const skills。
// ============================================================================
// ----------------------------------------------------------------------------
// 秦朗【征云】模块级辅助（挂 lib，供 StepCompiler 重编译后回调与异步链读取）
// ----------------------------------------------------------------------------
/**
 * 收集某次【逐近弃远】/【无中生有】/【增兵减灶】结算期间由牌本身令角色获得的、
 * 且目前仍在手牌区的伤害类牌。
 *
 * 判定依据：
 *   1. `player.getHistory("gain", ...)` 中同时匹配 `getParent(cardName)?.name === cardName`
 *      与 `getParent("useCard") === useEvent`，确保只统计该张牌自身结算产生的获牌，
 *      不会误收【集智】等在 useCard 阶段触发的额外摸牌；
 *   2. "伤害类牌"采用引擎 `get.is.damageCard(card)`（noname/get/is.js:232，
 *      检查 `get.tag(card, "damage")` 并排除延时锦囊）。
 *
 * @param {Player} player
 * @param {GameEvent} useEvent
 * @param {string} cardName
 * @returns {Card[]}
 */
lib.threedZhengyunDamageHandCards = function (player, useEvent, cardName) {
	if (!player || !player.isIn() || !useEvent) return [];
	const hand = player.getCards("h");
	if (!hand.length) return [];
	const gained = [];
	const history = player.getHistory("gain", (evt) => {
		const cardEvt = evt.getParent(cardName);
		return cardEvt?.name === cardName && evt.getParent("useCard") === useEvent;
	});
	for (const evt of history) {
		for (const card of evt.cards || []) {
			if (!gained.includes(card) && hand.includes(card) && get.is.damageCard(card)) {
				gained.push(card);
			}
		}
	}
	return gained;
};
/**
 * 获取角色本回合使用的前 3 张普通锦囊牌的牌名（按使用顺序）。
 * 注意：普通锦囊牌用 `get.type(evt.card, null, false) === "trick"`，天然排除延时锦囊（"delay"）。
 *
 * @param {Player} player
 * @returns {string[]}
 */
lib.threedZhengyunFirstThreeTricks = function (player) {
	if (!player) return [];
	return player
		.getHistory("useCard", (evt) => evt.card && get.type(evt.card, null, false) === "trick")
		.slice(0, 3)
		.map((evt) => evt.card.name);
};

// ===== 以下模块级辅助来自 threed_15j_g3.js =====
// ============================================================================
// 3D15J 第 3 组：3D15J005 郭攸之 / 3D15J006 杨戏
//   仅写入本临时文件，由主代理统一合入 threed.js 与各字符/翻译表。
//   约定：模块级辅助一律挂到 lib 上（StepCompiler 重编译后不保留模块闭包，AGENTS R26）。
// ============================================================================
// ----------------------------------------------------------------------------
// 郭攸之 · 裨阙（threed_bique）模块级辅助
// ----------------------------------------------------------------------------
// 判断 target 是否曾使用或打出牌响应过 card（对齐原生 sm_chitu / olchenglie 口径）
lib.threedBiqueResponded = (target, card) => {
	if (!target || !card) return false;
	for (const key of ["useCard", "respond"]) {
		if (
			target.hasHistory(key, (evt) => {
				if (!evt.respondTo) return false;
				return evt.respondTo[1] === card;
			})
		) {
			return true;
		}
	}
	return false;
};
// 从弃牌堆按【杀】【闪】【酒】【桃】优先级找到第一张 target 手牌中没有的牌
lib.threedBiquePickCard = (target) => {
	if (!target || !target.isIn() || !ui?.discardPile?.childNodes) return null;
	const discardCards = Array.from(ui.discardPile.childNodes);
	for (const name of ["sha", "shan", "jiu", "tao"]) {
		if (target.countCards("h", (card) => get.name(card, target) === name) > 0) continue;
		const found = discardCards.find((card) => get.name(card, false) === name);
		if (found) return found;
	}
	return null;
};
// ----------------------------------------------------------------------------
// 杨戏 · 妙锦（threed_miaojin）& 弛衡（threed_chiheng）模块级辅助
// ----------------------------------------------------------------------------
// 判定一次 useCard 事件使用的牌是否为“实体即时牌”
lib.threedMiaojinIsPhysicalInstant = (event) => {
	if (!event?.card) return false;
	const type = get.type(event.card);
	if (type !== "basic" && type !== "trick") return false;
	if (!Array.isArray(event.cards) || event.cards.length !== 1) return false;
	return get.itemtype(event.card) === "card" || (!event.skill && !!event.card.isCard);
};
// 根据两张已使用实体即时牌的花色与点数交叉组合，从当前牌库定义 lib.card.list 中筛选
// 存在对应花色点数组合、处于启用牌名集 lib.inpile 且当前存在合法目标的即时牌按钮列表
lib.threedMiaojinCandidates = (player, rec1, rec2) => {
	if (!player || !player.isIn() || !rec1 || !rec2) return [];
	const pairs = [];
	const addPair = (suit, number) => {
		if (!suit || suit === "none" || typeof number !== "number" || number <= 0) return;
		if (!pairs.some((p) => p.suit === suit && p.number === number)) {
			pairs.push({ suit, number });
		}
	};
	addPair(rec1.suit, rec2.number);
	addPair(rec2.suit, rec1.number);
	if (!pairs.length) return [];
	const seen = new Set();
	const list = [];
	for (const { suit, number } of pairs) {
		for (const entry of lib.card.list || []) {
			if (!Array.isArray(entry)) continue;
			const [eSuit, eNum, name, nature] = entry;
			if (eSuit !== suit || eNum !== number) continue;
			if (!name || !lib.inpile?.includes(name)) continue;
			const type = get.type(name);
			if (type !== "basic" && type !== "trick") continue;
			const info = get.info({ name, nature }, false);
			if (!info || info.notarget) continue;
			const key = `${suit}|${number}|${name}|${nature || ""}`;
			if (seen.has(key)) continue;
			const vcard = get.autoViewAs({ name, suit, number, nature, isCard: true }, []);
			if (!player.hasUseTarget(vcard, true, true)) continue;
			seen.add(key);
			list.push([suit, number, name, nature]);
		}
	}
	return list;
};
// 计算杨戏因【弛衡】记录在发动【妙锦】使用某张虚拟牌时的预计失血量（用于 AI 与结算同源判定）
lib.threedChihengLossCount = (player, card) => {
	const list = player?.storage?.threed_chiheng;
	if (!Array.isArray(list) || !list.length || !card) return 0;
	const usedType = get.type2(card);
	let count = 0;
	for (const rec of list) {
		if (rec && rec.type && rec.type !== usedType) count++;
	}
	return count;
};

// ===== 以下模块级辅助来自 threed_15j_g5.js =====
// 3D15J 第5组（一人一文件，供后续合入 threed.js）：
// - 3D15J009 潘濬（threed_panjun）：观微（threed_guanwei）、治乱（threed_zhiluan）、陈险（threed_chenxian）
// - 3D15J010 步度根（threed_budugen）：扰掠（threed_raolue）
// 约定：所有模块级辅助函数挂在 lib 上，避免 StepCompiler 重编译后丢失作用域（AGENTS.md R26）。
lib.threedPanJunRoundUsed = (player, skill) => {
	const rc = player?.storage?.[`${skill}_roundcount`];
	return typeof rc === "number" && 1 - (game.roundNumber - rc) > 0;
};
lib.threedPanJunPairs = (player) => {
	const raw = player?.storage?.threed_guanwei_pairs;
	if (!Array.isArray(raw) || !raw.length) return [];
	const exps = player?.getExpansions?.("threed_guanwei") || [];
	if (!exps.length) return [];
	return raw.filter((pair) => Array.isArray(pair) && pair.length === 2 && exps.includes(pair[0]) && exps.includes(pair[1]));
};
lib.threedPanJunPairMatch = (pair) => {
	if (!Array.isArray(pair) || pair.length !== 2 || !pair[0] || !pair[1]) {
		return { suit: false, type: false, parity: false };
	}
	const [hao, mo] = pair;
	const s1 = get.suit(hao, false);
	const s2 = get.suit(mo, false);
	const t1 = get.type2(hao, false);
	const t2 = get.type2(mo, false);
	const n1 = get.number(hao, false);
	const n2 = get.number(mo, false);
	return {
		suit: !!s1 && s1 !== "none" && s1 === s2,
		type: !!t1 && t1 === t2,
		parity: typeof n1 === "number" && typeof n2 === "number" && n1 % 2 === n2 % 2,
	};
};
lib.threedPanJunGainsFromPairs = (pairs) => {
	let draw = 0;
	let sha = 0;
	let hand = 0;
	for (const pair of pairs || []) {
		const m = lib.threedPanJunPairMatch(pair);
		if (m.suit) draw = 1;
		if (m.type) sha = 1;
		if (m.parity) hand = 1;
		if (draw && sha && hand) break;
	}
	return { draw, sha, hand, total: draw + sha + hand };
};
lib.threedPanJunGains = (player) => lib.threedPanJunGainsFromPairs(lib.threedPanJunPairs(player));
lib.threedPanJunSyncMarks = (player) => {
	if (!player || !player.isIn()) return;
	player.markSkill("threed_guanwei");
	const hand = lib.threedPanJunGains(player).hand;
	if (hand > 0) {
		player.addSkill("threed_guanwei_handcard");
		player.storage.threed_guanwei_handcard = hand;
		player.markSkill("threed_guanwei_handcard");
	} else {
		delete player.storage.threed_guanwei_handcard;
		player.unmarkSkill("threed_guanwei_handcard");
	}
};
lib.threedPanJunBestInitPairs = (player, hand, pairCount = 3) => {
	const cards = (hand || []).slice().sort((a, b) => get.value(a, player) - get.value(b, player));
	const need = Math.min(pairCount, Math.floor(cards.length / 2));
	const picked = [];
	const used = new Set();
	let coverSuit = false;
	let coverType = false;
	let coverParity = false;
	for (let k = 0; k < need; k++) {
		let bestPair = null;
		let bestScore = -Infinity;
		const pool = cards.filter((c) => !used.has(c));
		for (let i = 0; i < pool.length; i++) {
			for (let j = i + 1; j < pool.length; j++) {
				const c1 = pool[i];
				const c2 = pool[j];
				const m = lib.threedPanJunPairMatch([c1, c2]);
				const newGain = (!coverSuit && m.suit ? 1 : 0) + (!coverType && m.type ? 1 : 0) + (!coverParity && m.parity ? 1 : 0);
				const valPenalty = get.value(c1, player) + get.value(c2, player);
				const score = newGain * 14 - valPenalty;
				if (score > bestScore) {
					bestScore = score;
					bestPair = [c1, c2];
				}
			}
		}
		if (!bestPair) break;
		picked.push(bestPair);
		used.add(bestPair[0]);
		used.add(bestPair[1]);
		const m = lib.threedPanJunPairMatch(bestPair);
		if (m.suit) coverSuit = true;
		if (m.type) coverType = true;
		if (m.parity) coverParity = true;
	}
	const rest = (hand || []).filter((c) => !used.has(c));
	return [...picked, rest];
};
lib.threedPanJunBestShift = (player, slotRole, deltaSign, findFirst = false) => {
	const pairs = lib.threedPanJunPairs(player);
	const hand = player?.getCards?.("h") || [];
	if (!pairs.length || !hand.length) return null;
	const before = lib.threedPanJunGainsFromPairs(pairs).total;
	if (deltaSign > 0 && before >= 3) return null;
	if (deltaSign < 0 && before <= 0) return null;
	// 按 (花色, 类别, 奇偶) 去重保留每类至多 pairs.length 张，降低搜索开销
	const sortedHand = hand.slice().sort((a, b) => get.value(a, player) - get.value(b, player));
	const buckets = new Map();
	const candidates = [];
	for (const card of sortedHand) {
		const key = `${get.suit(card, false)}|${get.type2(card, false)}|${Number(get.number(card, false)) % 2}`;
		const cnt = buckets.get(key) || 0;
		if (cnt < pairs.length) {
			buckets.set(key, cnt + 1);
			candidates.push(card);
		}
	}
	const n = pairs.length;
	const maxK = Math.min(n, candidates.length);
	let bestMoved = null;
	let bestScore = -Infinity;
	const chosenBySlot = new Array(n).fill(null);
	const usedHand = new Set();
	const tryAssign = (idx, left) => {
		if (findFirst && bestMoved) return;
		if (left === 0) {
			const nextPairs = pairs.map((pair, i) => {
				const rep = chosenBySlot[i];
				if (!rep) return pair;
				return slotRole === 0 ? [rep, pair[1]] : [pair[0], rep];
			});
			const after = lib.threedPanJunGainsFromPairs(nextPairs).total;
			const ok = deltaSign > 0 ? after > before : after < before;
			if (!ok) return;
			let valDelta = 0;
			for (let i = 0; i < n; i++) {
				if (chosenBySlot[i]) {
					valDelta += get.value(pairs[i][slotRole], player) - get.value(chosenBySlot[i], player);
				}
			}
			const score = (after - before) * 5 + valDelta;
			if (score > bestScore) {
				bestScore = score;
				const slotRows = pairs.map((pair, i) => [chosenBySlot[i] || pair[slotRole]]);
				const nextHand = hand.filter((c) => !usedHand.has(c));
				for (let i = 0; i < n; i++) {
					if (chosenBySlot[i]) nextHand.push(pairs[i][slotRole]);
				}
				bestMoved = [...slotRows, nextHand];
			}
			return;
		}
		if (idx >= n || n - idx < left) return;
		// 选当前槽位进行替换
		for (const cand of candidates) {
			if (usedHand.has(cand)) continue;
			chosenBySlot[idx] = cand;
			usedHand.add(cand);
			tryAssign(idx + 1, left - 1);
			usedHand.delete(cand);
			chosenBySlot[idx] = null;
			if (findFirst && bestMoved) return;
		}
		// 跳过当前槽位
		tryAssign(idx + 1, left);
	};
	for (let k = 1; k <= maxK; k++) {
		tryAssign(0, k);
		if (findFirst && bestMoved) return bestMoved;
	}
	return bestMoved;
};
lib.threedPanJunCanShift = (player, slotRole, deltaSign) => {
	return !!lib.threedPanJunBestShift(player, slotRole, deltaSign, true);
};
lib.threedPanJunBestPairPut = (chooser, panjun) => {
	const cards = chooser?.getCards?.("he") || [];
	if (cards.length < 2) return { bool: false };
	const att = get.attitude(chooser, panjun);
	const cur = lib.threedPanJunGains(panjun);
	let best = [cards[0], cards[1]];
	let bestScore = -Infinity;
	for (let i = 0; i < cards.length; i++) {
		for (let j = i + 1; j < cards.length; j++) {
			const c1 = cards[i];
			const c2 = cards[j];
			const m = lib.threedPanJunPairMatch([c1, c2]);
			const newGain = (!cur.draw && m.suit ? 1 : 0) + (!cur.sha && m.type ? 1 : 0) + (!cur.hand && m.parity ? 1 : 0);
			const loss = get.value(c1, chooser) + get.value(c2, chooser);
			const score = att > 0 ? newGain * 8 - loss : -newGain * 10 - loss;
			if (score > bestScore) {
				bestScore = score;
				best = [c1, c2];
			}
		}
	}
	return { bool: true, cards: best };
};

// ===== 以下模块级辅助来自 threed_15j_g6.js =====
// ============================================================================
// 3D15J011 张举&张纯（群 · 7/7 · 鹿走幽蓟 · 设计：一网）
//   技能：threed_jitian（觊天）、threed_juluan（举乱）、threed_lulve（虏略）
// 3D15J012 赵娥（群 · 4/4 · 罗袖赤血 · 设计：张让）
//   技能：threed_cuixue（淬血）、threed_suchou（夙雠）
//
// 独立临时文件（不修改 threed.js / character/* / translate/* / package.js）。
// 所有模块级辅助挂 lib，技能对象内联于 export const skills，兼容 StepCompiler 与合并。
// ============================================================================
// —— 张举&张纯（觊天 / 举乱 / 虏略）辅助 ——
// 读取或兜底初始化双体力牌状态：
//   jiding：内侧（最靠近武将牌）体力牌当前朝上的勾玉数（3 或 4）
//   mitian：外侧体力牌当前朝上的勾玉数（3 或 4）
//   mitianLost：弥天体力值是否已首次变为 0（不再计入体力上限而仅计入举乱）
lib.threedZhangjuState = function (player) {
	if (!player) return null;
	if (!player.storage.threed_jitian || typeof player.storage.threed_jitian !== "object") {
		player.storage.threed_jitian = { jiding: 3, mitian: 4, mitianLost: false, settled: false };
	}
	return player.storage.threed_jitian;
};
// 判断一张牌是否为「单目标锦囊牌」（用于 mod.cardname，禁止调用 get.type/get.info 防递归）
lib.threedLulveIsSingleTrick = function (card) {
	if (!card || !card.name) return false;
	if (get.itemtype(card) === "card" && get.position(card) === "j") return false;
	const info = lib.card[card.name];
	if (!info || info.type !== "trick" || info.notarget || info.multitarget) return false;
	if (info.selectTarget === -1) return false;
	if (Array.isArray(info.selectTarget)) return info.selectTarget[0] === 1 && info.selectTarget[1] === 1;
	return !info.selectTarget || info.selectTarget === 1;
};
// 翻面指定体力牌（"jiding" | "mitian"），同步体力上限并在同奇偶时按时机视为使用【南蛮入侵】
lib.threedJuluanFlip = async function (player, which, trigger) {
	const st = lib.threedZhangjuState(player);
	if (!st || (which !== "jiding" && which !== "mitian")) return;
	const oldVal = st[which];
	const nextVal = oldVal === 3 ? 4 : 3;
	const diff = nextVal - oldVal;
	st[which] = nextVal;
	const label = which === "jiding" ? "“觊鼎”" : "“弥天”";
	game.log(player, "将", label, "翻面为", `#y${nextVal}勾玉`);
	// 弥天未脱离体力上限时，或翻面的是觊鼎，均同步体力上限变化
	if (which === "jiding" || !st.mitianLost) {
		if (diff > 0) {
			await player.gainMaxHp(diff);
		} else if (diff < 0) {
			await player.loseMaxHp(-diff);
		}
	}
	if (player.hasSkill("threed_jitian")) {
		player.markSkill("threed_jitian");
	}
	// 所有体力牌勾玉数奇偶性相同 → 于当前结算后视为使用【南蛮入侵】
	if (st.jiding % 2 !== st.mitian % 2) return;
	const useEvt = trigger?.getParent?.("useCard");
	if (useEvt && useEvt.name === "useCard" && !useEvt.finished) {
		player
			.when({ global: ["useCardAfter", "useCardCancelled"] })
			.filter((evt) => evt === useEvt)
			.step(async (event2, trigger2, player2) => {
				const nanman = get.autoViewAs({ name: "nanman", isCard: true });
				if (player2.isIn() && player2.hasUseTarget(nanman)) {
					await player2.chooseUseTarget(nanman, true, false);
				}
			});
	} else {
		const nanman = get.autoViewAs({ name: "nanman", isCard: true });
		if (player.isIn() && player.hasUseTarget(nanman)) {
			await player.chooseUseTarget(nanman, true, false);
		}
	}
};
// —— 赵娥（淬血 / 夙雠）辅助 ——
lib.threedSuchouClauses = [
	"①弃置其一张牌",
	"②从弃牌堆中获得一张【杀】",
	"③杀死该角色并失去此技能",
];
lib.threedSuchouDesc = function (player) {
	const blue = (text) => `<span class="bluetext">${text}</span>`;
	const state = player?.storage?.threed_suchou_state || 0;
	const clauses = lib.threedSuchouClauses;
	const base = `转换技，当你对一名其他角色造成伤害后，你可${clauses.join("；")}。“夙雠”只能在你对相同角色连续造成伤害时转换，且于你受到伤害后重置。“夙雠”重置时若不处于初始状态，你可先重铸任意张【杀】。`;
	const targetClause = clauses[state];
	return targetClause ? base.replace(targetClause, blue(targetClause)) : base;
};
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_suchou = function (player) {
	return lib.threedSuchouDesc(player);
};
lib.threedSuchouCanExecute = function (player, target, state) {
	if (!target || !target.isIn() || target === player) return false;
	if (state === 0) return target.countDiscardableCards(player, "he") > 0;
	if (state === 1) return Boolean(get.discardPile((card) => get.name(card, false) === "sha"));
	return true;
};

// ===== 恪义动态描述（姜叙 · 锁定技）=====
// 描述定稿：「你的最后一张手牌仅能当【无中生有】或【桃】对任意角色使用；若目标为你，
//   前句对应牌名于你的出牌阶段内改为【决斗】。」
// 正确语义（用户澄清）：**记忆性状态** —— 某个牌名一旦被「对自己」用过一次，此后该牌名
//   在出牌阶段内就变成【决斗】。动态描述要把**正文里的牌名本身**改写掉：
//     【无中生有】→【决斗】 后，正文首句变为「仅能当【决斗】或【桃】…」。
//   同源原则：状态读 storage.threed_keyi_selfUsed（与 setSelfUsed/getSelfUsed 同一份），
//   是否出牌阶段读 lib.skill.threed_keyi.inPhaseUse（与 playerEnabled 同一判定）。
lib.threedKeyiDesc = function (player) {
	const blue = (text) => `<span class="bluetext">${text}</span>`;
	// 默认（未发生任何转换）：原描述
	const name1Default = "【无中生有】";
	const name2Default = "【桃】";
	if (!player || typeof player.countCards !== "function") {
		return `锁定技，你的最后一张手牌仅能当${name1Default}或${name2Default}对任意角色使用；若目标为你，前句对应牌名于你的出牌阶段内改为【决斗】。`;
	}
	const used = lib.skill.threed_keyi.getSelfUsed(player);
	const inPhase = lib.skill.threed_keyi.inPhaseUse(player);
	// 出牌阶段内且该牌名已被「对自己」用过 ⇒ 正文里把它直接写成【决斗】
	const conv1 = inPhase && used.wuzhong;
	const conv2 = inPhase && used.tao;
	const name1 = conv1 ? blue("【决斗】") : name1Default;
	const name2 = conv2 ? blue("【决斗】") : name2Default;
	return (
		`锁定技，你的最后一张手牌仅能当${name1}或${name2}对任意角色使用；` +
		`若目标为你，前句对应牌名于你的出牌阶段内改为${blue("【决斗】")}。`
	);
};
lib.dynamicTranslate.threed_keyi = function (player) {
	return lib.threedKeyiDesc(player);
};

// ===== 治书 / 寻录（3D10J004 陈寿）：阶段记录的唯一真源 =====
// 同源原则（AGENTS §6）：mod 的两个键、cost 的 AI、寻录的判定全部读这几个函数，
// 描述里写的「本阶段声明过的花色与势力」与实际拦截的对象不会漂移。
//
// 数据结构：player.storage.threed_zhishu = [{ key, suit, group }]
//   key   = 本次出牌阶段的 phaseUse 事件对象（引用相等即「同一阶段」，跨阶段自动失效，
//           不必依赖任何时机清理；phaseUseBegin/phaseBegin/phaseJieshuBegin 的触发只是兜底清空 storage）；
//   suit  = 声明的花色（club/spade/diamond/heart 之一，恒等于当时使用的那张牌的花色）；
//   group = 声明的势力（wei/shu/wu/qun/shen）。
const THREED_ZHISHU_GROUPS = ["wei", "shu", "wu", "qun", "shen"];

// 当前出牌阶段的 phaseUse 事件（不在出牌阶段返回 null）
const threedZhishuPhase = (player) => {
	if (!player || !player.isIn()) return null;
	const evt = _status.event?.name === "phaseUse" ? _status.event : _status.event?.getParent?.("phaseUse");
	if (!evt || evt.name !== "phaseUse") return null;
	if (evt.player !== player) return null;
	return evt;
};

// 与「当前出牌阶段」绑定的记录（其它阶段 / 其它角色的回合一律视为空）
const threedZhishuRecordOf = (player) => {
	const list = player?.storage?.threed_zhishu;
	if (!Array.isArray(list) || !list.length) return [];
	const phase = threedZhishuPhase(player);
	if (!phase) return [];
	return list.filter((one) => one && one.key === phase);
};

// 原始记录（跨阶段也返回，供寻录按「本回合」筛选；调用方自己核对 key）
const threedZhishuRec = (player) => {
	const list = player?.storage?.threed_zhishu;
	return Array.isArray(list) ? list.filter((one) => one && typeof one.suit == "string") : [];
};

const threedZhishuDeclaredSuits = (player) => threedZhishuRecordOf(player).map((one) => one.suit);

const threedZhishuDeclaredGroups = (player) => threedZhishuRecordOf(player).map((one) => one.group);

// 每次声明后同步 mark（mark 的 intro 由同源函数生成）
const threedZhishuSync = (player) => {
	if (!player) return;
	if (threedZhishuRec(player).length) player.markSkill("threed_zhishu");
	else player.unmarkSkill("threed_zhishu");
};

const threedZhishuAdd = (player, suit, group) => {
	const phaseUse = threedZhishuPhase(player);
	if (!phaseUse) return;
	const phase = phaseUse.getParent?.("phase");
	if (!Array.isArray(player.storage.threed_zhishu)) player.storage.threed_zhishu = [];
	const list = threedZhishuRec(player);
	list.push({ key: phaseUse, phase, suit, group });
	player.storage.threed_zhishu = list;
	threedZhishuSync(player);
};

const threedZhishuClear = (player) => {
	if (!player) return;
	player.storage.threed_zhishu = [];
	player.unmarkSkill("threed_zhishu");
};

// 「可以声明的一名目标角色的势力」：
//   ① 势力属于五势力之一（魏蜀吴群神，不含晋等扩展势力）
//   ② 与本阶段已声明的势力都不同
//   ③ 是该牌的目标角色
//   ④ 场上此刻仍有存活角色属于该势力（否则封闭一条基本无用的限制）
//   ⑤ 本阶段未声明的花色还剩至少一种（花色与势力必须「均不同」⇒ 没有空余花色就无法声明）
const threedZhishuPickable = (player, card, targets) => {
	if (!card || !targets?.length) return [];
	const suit = get.suit(card);
	if (!suit) return [];
	const usedSuits = threedZhishuDeclaredSuits(player);
	if (usedSuits.length >= lib.suit.length || usedSuits.includes(suit)) return [];
	const usedGroups = threedZhishuDeclaredGroups(player);
	const out = [];
	for (const target of targets) {
		const group = target?.group;
		if (!group || !THREED_ZHISHU_GROUPS.includes(group)) continue;
		if (usedGroups.includes(group)) continue;
		if (out.includes(group)) continue;
		if (!game.hasPlayer((current) => current.isIn() && current.group === group)) continue;
		out.push(group);
	}
	return out;
};

// AI：挑一条对自己最有利的限制（综合摸1收益 + 限制敌友 + 自身可用手牌受阻）。纯函数、无副作用。
const threedZhishuAiPick = (player, list, suit = null) => {
	if (!list?.length) return null;
	const drawBonus = player.hasSkillTag("nogain") ? 0 : 1.5;
	const score = (group) => {
		let num = drawBonus;
		for (const current of game.filterPlayer()) {
			if (current.group !== group) continue;
			const att = current === player ? 0 : get.attitude(player, current);
			num += att < 0 ? 1 : att > 0 ? -1 : -0.25;
		}
		if (suit) {
			for (const c of player.getCards("hs")) {
				if (!player.hasUseTarget(c, null, false)) continue;
				const cSuit = get.suit(c, player);
				if (cSuit === suit) {
					// 该花色本阶段仅能指定该势力：若对非该势力友方/自己有强需求（如桃/无中）且自己非该势力，扣分
					const info = get.info(c);
					if ((info?.selectTarget === -1 || get.name(c, player) === "wuzhong" || get.name(c, player) === "tao") && player.group !== group) {
						num -= 1.2;
					}
				} else {
					// 其他花色无法指定该势力：若为攻击牌且敌人都在该势力，略扣分
					if (get.tag(c, "damage") && game.hasPlayer((cur) => cur.group === group && get.attitude(player, cur) < 0 && player.canUse(c, cur))) {
						num -= 0.4;
					}
				}
			}
		}
		return num;
	};
	let best = null;
	let max = 0;
	for (const group of list) {
		const val = score(group);
		if (val > max) {
			max = val;
			best = group;
		}
	}
	return best;
};

// 弃牌堆里指定花色的牌（此刻仍在弃牌堆；坑-清单 R16：弃牌堆顶是最后一个 childNode）
const threedZhishuDiscardPile = (suits) => {
	if (!Array.isArray(suits) || !suits.length) return [];
	const pile = ui.discardPile;
	if (!pile?.childNodes?.length) return [];
	const out = [];
	for (const card of Array.from(pile.childNodes)) {
		if (!card) continue;
		if (!suits.includes(get.suit(card, false))) continue;
		if (get.position(card, true) != "d") continue;
		if (out.includes(card)) continue;
		out.push(card);
	}
	return out;
};

// 寻录：可展示的武将牌（本回合被治书声明过、且该角色仍在场；每名角色至多一条）
const threedXunluChoices = (player) => {
	const out = [];
	const seen = [];
	for (const one of threedZhishuRec(player)) {
		const target = one.key?.player;
		if (!target || !target.isIn()) continue;
		if (seen.includes(target)) continue;
		seen.push(target);
		out.push({ target, suit: one.suit, group: one.group });
	}
	return out;
};

// 寻录的 AI 估值：展示这张武将牌值不值（能拿回多大价值的弃牌堆牌）
const threedXunluScore = (player, target, trigger) => {
	const rec = threedZhishuRec(player).filter((one) => (one.phase === trigger || one.key === trigger) && one.group === target.group);
	if (!rec.length) return 0;
	const cards = threedZhishuDiscardPile(rec.map((one) => one.suit).unique());
	if (!cards.length) return 0;
	let max = 0;
	for (const card of cards) max = Math.max(max, get.value(card, player));
	return max;
};

// 额外出牌阶段的收益估计（纯函数）：手里可用牌的真实使用价值总和
const threedXunluPhaseValue = (player) => {
	if (!player || typeof player.getCards !== "function") return 0;
	let sum = 0;
	for (const card of player.getCards("hs")) {
		if (player.hasUseTarget(card, null, false)) {
			sum += Math.max(0.4, (player.getUseValue(card) || 0) * 0.65);
		}
	}
	return sum > 0 ? Math.min(8, sum) : 0.2;
};

// 展示一张武将牌：暗将 → 明置（原生 jdtaishi offline.js:18905）；非暗将 → 录像/回放留痕
const threedXunluReveal = (target, player) => {
	if (!target) return;
	if (target.isUnseen(2)) {
		target.showCharacter(2);
		return;
	}
	game.addVideo("showCharacter", target, 2);
	game.log(player, "展示了", get.translation(target), "的武将牌");
};

// 执行一个额外的出牌阶段（原生同款：jsrglipan jsrg.js:7130 / zj_dangxian offline.js:19130 /
// xindangxian yijiang.js:1739）：直接往当前回合的 phaseList 里插一个出牌阶段，
// 第二段写进 phaseUse 事件的 _extraPhaseReason（content.js:4271-4273），供其它技能识别。
const threedXunluExtraPhase = (player, trigger) => {
	const phase = trigger?.name === "phase" ? trigger : trigger?.getParent?.("phase");
	if (!phase || !Array.isArray(phase.phaseList)) return;
	phase.phaseList.splice(phase.num, 0, "phaseUse|threed_xunlu");
	game.log(player, "执行一个额外的出牌阶段");
};

// 治书的 mark 文本（技能面板与浮窗同源）
const threedZhishuIntro = (player) => {
	const rec = threedZhishuRecordOf(player);
	if (!rec.length) return "本阶段尚未声明（使用有花色的牌指定目标后：摸一张牌并声明势力）";
	return rec
		.map((one) => {
			const suit = get.translation(one.suit);
			const group = get.translation(one.group) || one.group;
			return `${suit}花色的牌仅能指定${group}势力角色，${group}势力角色仅能成为${suit}花色的牌的目标`;
		})
		.join("；");
};

// StepCompiler 可见性：编译后的回调（filter/cost/content/mod）里只能引用引擎注入的名字，
// 模块作用域的函数会丢失，所以统一挂到 lib 上，回调里写 lib.xxx。
lib.threedZhishuPhase = threedZhishuPhase;
lib.threedZhishuRecordOf = threedZhishuRecordOf;
lib.threedZhishuRec = threedZhishuRec;
lib.threedZhishuDeclaredSuits = threedZhishuDeclaredSuits;
lib.threedZhishuDeclaredGroups = threedZhishuDeclaredGroups;
lib.threedZhishuSync = threedZhishuSync;
lib.threedZhishuAdd = threedZhishuAdd;
lib.threedZhishuClear = threedZhishuClear;
lib.threedZhishuPickable = threedZhishuPickable;
lib.threedZhishuAiPick = threedZhishuAiPick;
lib.threedZhishuDiscardPile = threedZhishuDiscardPile;
lib.threedXunluChoices = threedXunluChoices;
lib.threedXunluScore = threedXunluScore;
lib.threedXunluPhaseValue = threedXunluPhaseValue;
lib.threedXunluReveal = threedXunluReveal;
lib.threedXunluExtraPhase = threedXunluExtraPhase;
lib.threedZhishuIntro = threedZhishuIntro;

// ===== 三思（3D10J006 诸葛靓）：三态辅助 =====
// 态号：storage.threed_sansi 由 changeZhuanhuanji 对 number 型累加（player.js:2287-2288，不取模），
// 故一律经 %3 还原到 0/1/2。dynamicTranslate 与 filter/content 读同一处（同源）。
const threedSansiIndex = (player) => {
	const n = player.storage?.threed_sansi;
	return typeof n === "number" ? ((n % 3) + 3) % 3 : 0;
};
lib.threedSansiIndex = threedSansiIndex;

// 三态各自的素材判据（filter 与 content 共用，避免两处口径漂移）
//   ①任意两张  ②基本/装备/锦囊各一  ③四种花色各一
const threedSansiPick = (player, index) => {
	const hand = player.getCards("he");
	if (index == 0) return hand.length >= 2 ? [hand.slice(0, 2)] : null;
	if (index == 1) {
		const picked = [];
		for (const type of ["basic", "trick", "equip"]) {
			const card = hand.find((c) => get.type2(c, player) == type && !picked.includes(c));
			if (!card) return null;
			picked.push(card);
		}
		return [picked];
	}
	const picked = [];
	for (const suit of ["heart", "diamond", "spade", "club"]) {
		const card = hand.find((c) => get.suit(c, player) == suit && !picked.includes(c));
		if (!card) return null;
		picked.push(card);
	}
	return [picked];
};
lib.threedSansiPick = threedSansiPick;

// ===== 示烈：X 与素材可行性（filter / hiddenCard / dialog / backup / AI 共用一份口径）=====
// X =「你与当前回合角色的体力值之和」。回合外 _status.currentPhase 会被 delete（content.js:4319），
// 此时只剩「你」这一项；体力为负（濒死）按 0 计，保证 X 不会变成负数。
function threedShilieX(player) {
	let num = Math.max(0, player?.hp ?? 0);
	const current = _status.currentPhase;
	if (current && current.isIn?.() !== false) num += Math.max(0, current.hp ?? 0);
	return Math.max(0, num);
}

// 素材可行性：手牌里存在一个非空子集，其点数之和 ≥ X。
// 只需「全部手牌之和 ≥ X 且至少 1 张」——点数都是非负整数，取全量即为最大和。
function threedShilieCan(player, x) {
	if (!player || player.countCards("h") < 1) return false;
	const num = typeof x === "number" ? x : threedShilieX(player);
	let sum = 0;
	for (const card of player.getCards("h")) {
		const value = get.number(card);
		sum += typeof value === "number" ? value : 0;
	}
	return sum >= num;
}

lib.threedShilieX = threedShilieX;
lib.threedShilieCan = threedShilieCan;

// ===== 等竞：视为装备的状态同步 =====
const THREED_DENGJING_SLOTS = ["equip1", "equip2", "equip3", "equip4", "equip5"];

// 「场上牌唯一最多的其他角色」：只在其他角色之间比，必须严格大于其余每一名，且至少 1 张。
function threedDengjingLeader(player) {
	const others = game.filterPlayer((current) => current !== player && current.isIn());
	if (!others.length) {
		return null;
	}
	const counts = others.map((current) => [current, current.countCards("ej")]);
	let max = 0;
	for (const item of counts) {
		if (item[1] > max) {
			max = item[1];
		}
	}
	if (max <= 0) {
		return null;
	}
	const tops = counts.filter((item) => item[1] === max);
	if (tops.length !== 1) {
		return null;
	}
	return tops[0][0];
}

// 逐栏算出「应该视为装备哪张牌名」
function threedDengjingPlan(player) {
	const leader = threedDengjingLeader(player);
	if (!leader) {
		return null;
	}
	const plan = {};
	for (const slot of THREED_DENGJING_SLOTS) {
		if (!player.hasEmptySlot(slot)) {
			continue;
		}
		const card = leader.getVEquips(slot)[0];
		if (!card) {
			continue;
		}
		const name = card.name;
		if (!name || !lib.card[name]) {
			continue;
		}
		plan[slot] = name;
	}
	return Object.keys(plan).length ? { leader, plan } : null;
}

// 逐栏算出「应该视为装备哪张牌名」+ 应获得的装备技能，并给出可比较的签名
function threedDengjingCompute(player) {
	const data = threedDengjingPlan(player);
	const names = [];
	const cardSkills = [];
	if (data) {
		for (const slot of THREED_DENGJING_SLOTS) {
			const name = data.plan[slot];
			if (!name) {
				continue;
			}
			names.push(name);
			const info = lib.card[name];
			if (info?.skills && Array.isArray(info.skills)) {
				cardSkills.addArray(info.skills);
			}
		}
	}
	const sig = `${names.slice().sort().join(",")}|${cardSkills.slice().sort().join(",")}`;
	return { leader: data?.leader ?? null, plan: data?.plan ?? {}, names, cardSkills, sig };
}

function threedDengjingSignature(player) {
	if (!player) {
		return "";
	}
	return threedDengjingCompute(player).sig;
}

function threedDengjingSync(player, skill) {
	if (!player || !skill) {
		return;
	}
	const { names, cardSkills, sig } = threedDengjingCompute(player);
	if ((player.storage.threed_dengjing_sig || "") === sig) {
		return;
	}
	player.storage.threed_dengjing_sig = sig;
	player.setStorage("threed_dengjing_names", names.slice(0));
	player.removeExtraEquip(skill);
	player.removeAdditionalSkill(skill);
	if (!names.length) {
		return;
	}
	// replace=false：上面已经 removeExtraEquip 清过一遍，这里逐张追加（replace=true 会把前一张顶掉）
	for (const name of names) {
		player.addExtraEquip(skill, name, false);
	}
	if (cardSkills.length) {
		player.addAdditionalSkill(skill, cardSkills);
	}
}

// mod 用：把视为装备牌自带的 distance 字段加起来
function threedDengjingDistance(player, key) {
	const names = player?.storage?.threed_dengjing_names;
	if (!Array.isArray(names) || !names.length) {
		return 0;
	}
	let num = 0;
	for (const name of names) {
		const info = lib.card[name]?.distance;
		if (info && typeof info[key] === "number") {
			num += info[key];
		}
	}
	return num;
}

lib.threedDengjingLeader = threedDengjingLeader;
lib.threedDengjingPlan = threedDengjingPlan;
lib.threedDengjingCompute = threedDengjingCompute;
lib.threedDengjingSignature = threedDengjingSignature;
lib.threedDengjingSync = threedDengjingSync;
lib.threedDengjingDistance = threedDengjingDistance;

// ===== 示俭的动态描述（转换技三态 + 类别可被整风改写）=====
// 同源：filter/getIndex 读 lib.threedShijianTypes/State，这里读同一对函数 ⇒ 描述与实际判定永不漂移。
// 引擎取技能描述优先读 lib.dynamicTranslate（get/index.js:3852-3853），询问面板 prompt2
// （content.js:3679-3680）与技能浮窗同源，改一处全链路生效。
lib.dynamicTranslate ??= {};
lib.dynamicTranslate.threed_shijian = function (player) {
	const types = lib.threedShijianTypes(player);
	const state = lib.threedShijianState(player);
	const marks = ["①", "②", "③"];
	const labels = types.map((type, index) => {
		const text = `${marks[index]}${get.translation(type)}牌`;
		return index === state ? `<span class="bluetext">${text}</span>` : text;
	});
	return `转换技，当一张${labels.join("")}不因使用而置入弃牌堆时，你可以令一名非当前回合角色获得此牌，或令当前回合角色交给你一张牌。`;
};

// ===== 拂局的动态描述（转换技十态）=====
// 同源：filter/cost/content/复炬 都读 lib.threedFujuIndex，这里读同一个函数 ⇒ 描述与实际判定永不漂移。
// 引擎取技能描述优先读 lib.dynamicTranslate（get/index.js:3852-3853），询问面板 prompt2
// （content.js:3679-3680）与技能浮窗同源，改一处全链路生效。
lib.dynamicTranslate.threed_fuju = function (player) {
	const state = lib.threedFujuIndex(player);
	const labels = lib.threedFujuLabels.map((label, index) => {
		const text = `${lib.threedFujuMarks[index]}${label}`;
		return index === state ? `<span class="bluetext">${text}</span>` : text;
	});
	return `转换技，你当前状态对应的数值增加或减少后，你可以令一名角色将下一状态对应的内容减1：${labels.join("")}。`;
};

lib.dynamicTranslate.threed_xiaxing = function (player) {
	const state = Boolean(player?.storage?.threed_xiaxing);
	const first = "①一名角色处于濒死状态时/其回合开始时，你可以将一张牌置于牌堆顶，视为其使用一张【桃】/【酒】";
	const second = "②当你需要使用一张【杀】（无次数限制）或【闪】时，你可以视为使用之，然后摸一张牌";
	return `转换技，${state ? first : `<span class="bluetext">${first}</span>`}；${state ? `<span class="bluetext">${second}</span>` : second}。`;
};

// 傀术：两名角色之间的所有角色（取座次最短路径，不包括这两名角色本身）
function zhuomingKuishuBetween(a, b) {
	if (!a || !b || a === b) {
		return [];
	}
	const clockwise = [];
	let current = a.getNext();
	for (let i = 0; i < game.players.length && current && current !== b; i++) {
		clockwise.push(current);
		current = current.getNext();
	}
	const counterclockwise = [];
	current = a.getPrevious();
	for (let i = 0; i < game.players.length && current && current !== b; i++) {
		counterclockwise.push(current);
		current = current.getPrevious();
	}
	return clockwise.length <= counterclockwise.length ? clockwise : counterclockwise;
}

// ===== 儡阵：阵法 / 队列 / 被围攻 =====
// 说明：`inline`（队列）、`sieged`（被围攻）在身份局里**不存在**——它们是国战模式的
// PlayerGuozhan 补丁方法（mode/guozhan/src/patch/player.js:878-948），而且判定用的是
// `isFriendOf`（国战比势力，身份局退化成 this == player，见 library/element/player.js:12627-12648）。
// 本技能把国战定义里的"同势力"换成"横置"：队列 = 连续座次的至少两名**横置**角色，
// 被围攻 = 上下家**都横置**且自己未横置。未横置角色既不入队，也会把队列断开。

// 座次环（存活角色）。死亡角色会被引擎从 next/previous 链表与 game.players 里摘掉
// （library/element/content.js:11604-11605），所以 getNext() 天然只走活人。
function zhuomingLeizhenRing() {
	const ring = [];
	if (!game.players.length) return ring;
	let current = game.players[0];
	for (let i = 0; i < game.players.length; i++) {
		ring.push(current);
		current = current.getNext();
		if (!current || current === ring[0]) break;
	}
	return ring;
}

// 被围攻：上家与下家**都处于横置**，且该角色自身未横置（国战 sieged 的"同势力"→"横置"：
// 国战原版要求上下家同势力、且都不是自己的队友 ⇒ 自己不在那条队列里）
lib.zhuomingLeizhenSieged = function (target) {
	if (!target || !target.isIn()) return false;
	const next = target.getNext();
	const previous = target.getPrevious();
	if (!next || !previous) return false;
	return next.isLinked() && previous.isLinked() && !target.isLinked();
};

// 队列：座次连续的**至少两名横置角色**（未横置角色不入队、并且会把队列断开），取"极大段"
// （needCards 为真时还要求每名成员 he 区都有牌，否则整条不可选）
lib.zhuomingLeizhenQueues = function (needCards) {
	const ring = zhuomingLeizhenRing();
	const n = ring.length;
	if (n < 2) return [];
	const linked = ring.map((p) => p.isLinked());
	const wrap = (array, start) => array.slice(start).concat(array.slice(0, start));
	// 找一个"状态变化点"作为线性扫描的起点，避免跨首尾的那条队列被劈成两半
	let start = -1;
	for (let k = 0; k < n; k++) {
		if (linked[k] !== linked[(k + n - 1) % n]) {
			start = k;
			break;
		}
	}
	// 全场横置状态一致：全横置 ⇒ 全员连成一条队列；全未横置 ⇒ 没有任何队列
	if (start < 0) {
		if (!linked[0]) return [];
		const all = ring.slice();
		return needCards && !all.every((m) => m.countCards("he") > 0) ? [] : [all];
	}
	const order = wrap(ring, start);
	const states = wrap(linked, start);
	const result = [];
	for (let i = 0; i < n; ) {
		// 未横置角色不入队
		if (!states[i]) {
			i++;
			continue;
		}
		let j = i;
		while (j + 1 < n && states[j + 1]) j++;
		const members = order.slice(i, j + 1);
		if (members.length >= 2 && (!needCards || members.every((m) => m.countCards("he") > 0))) {
			result.push(members);
		}
		i = j + 1;
	}
	return result;
};

// 本轮某条途径是否已经用过（"每轮各限一次"按 game.roundNumber 记账，
// 引擎的 round:1 是整技能一次，撑不住两条途径各一次）
lib.zhuomingLeizhenUsed = function (player, key) {
	const record = player.storage.zhuoming_leizhen_used;
	return !!record && record.round === game.roundNumber && !!record[key];
};

lib.zhuomingLeizhenMarkUsed = function (player, key) {
	const record = player.storage.zhuoming_leizhen_used;
	if (!record || record.round !== game.roundNumber) {
		player.storage.zhuoming_leizhen_used = { round: game.roundNumber, basic: false, trick: false };
	}
	player.storage.zhuoming_leizhen_used[key] = true;
};

// ② 是否有"只剩一张手牌的被围攻角色"
lib.zhuomingLeizhenCanBasic = function (player) {
	if (lib.zhuomingLeizhenUsed(player, "basic")) return false;
	return game.hasPlayer((current) => lib.zhuomingLeizhenSieged(current) && current.countCards("h") == 1);
};

// ① 是否有一条"每人都有牌"的队列
lib.zhuomingLeizhenCanTrick = function (player) {
	if (lib.zhuomingLeizhenUsed(player, "trick")) return false;
	return lib.zhuomingLeizhenQueues(true).length > 0;
};

// 把候选牌面缓存到 chooseToUse / chooseToRespond 事件上（两个窗是两套 content，各挂一次）
lib.zhuomingLeizhenPrepare = function (event) {
	if (event.zhuoming_leizhen || !event.player) return;
	const player = event.player;
	const list = [];
	const collect = (type, enabled) => {
		if (!enabled) return;
		for (const info of get.inpileVCardList((i) => i[0] == type)) {
			const vcard = new lib.element.VCard({ name: info[2], nature: info[3], isCard: true });
			// 当前窗口合不合法交给引擎判（打出窗只收【杀】/【闪】、濒死窗只收【桃】…）
			if (event.filterCard(vcard, player, event)) list.push(info);
		}
	};
	collect("basic", lib.zhuomingLeizhenCanBasic(player));
	collect("trick", lib.zhuomingLeizhenCanTrick(player));
	if (list.length) event.set("zhuoming_leizhen", list);
};

// ② 挑一名被围攻角色，拿走他最后一张手牌
lib.zhuomingLeizhenPickBasic = async function (player, name) {
	const available = game.filterPlayer((current) => lib.zhuomingLeizhenSieged(current) && current.countCards("h") == 1);
	if (!available.length) return [];
	let target;
	if (available.length == 1) {
		target = available[0];
	} else {
		const result = await player
			.chooseTarget(
				`儡阵：选择一名被围攻角色，将其最后一张手牌当【${get.translation(name)}】使用或打出`,
				(card, player2, target2) => lib.zhuomingLeizhenSieged(target2) && target2.countCards("h") == 1
			)
			// 拿敌人的最后一张手牌更疼
			.set("ai", (target2) => -get.attitude(player, target2))
			.forResult();
		if (!result || !result.bool || !result.targets || !result.targets.length) return [];
		target = result.targets[0];
	}
	if (!target || !target.isIn() || target.countCards("h") != 1) return [];
	return target.getCards("h").slice();
};

// ① 挑一条队列，从每名角色 he 区各取一张牌
lib.zhuomingLeizhenPickTrick = async function (player, name) {
	const queues = lib.zhuomingLeizhenQueues(true);
	if (!queues.length) return [];
	let queue;
	if (queues.length == 1) {
		queue = queues[0];
	} else {
		const labels = queues.map((members, index) => `${index + 1}. ${members.map((m) => get.translation(m)).join("、")}`);
		const result = await player
			.chooseControl(labels.concat(["cancel2"]))
			.set("prompt", `儡阵：选择一条队列，将其每名角色各一张牌当【${get.translation(name)}】使用`)
			// 优先挑"敌人多、人少"的队列
			.set("ai", () => {
				let best = 0;
				let bestScore = -Infinity;
				queues.forEach((members, index) => {
					const score = members.reduce((sum, m) => sum - get.attitude(player, m), 0) - members.length * 0.01;
					if (score > bestScore) {
						bestScore = score;
						best = index;
					}
				});
				return best;
			})
			.forResult();
		if (!result || result.control == "cancel2" || result.index < 0) return [];
		queue = queues[result.index];
	}
	const cards = [];
	for (const member of queue) {
		if (!member.isIn() || !member.countCards("he")) return [];
		const result = await player
			.choosePlayerCard(member, true, "he", `儡阵：选择${get.translation(member)}的一张牌当【${get.translation(name)}】使用`)
			// 敌人手里拿越贵越好，自己/队友手里拿越便宜越好
			.set("ai", (button) => (get.attitude(player, member) < 0 ? get.value(button.link, member) : -get.value(button.link, member)))
			.forResult();
		if (!result || !result.cards || !result.cards.length) return [];
		cards.push(result.cards[0]);
	}
	return cards;
};

// ===== StepCompiler 可见性：编译后的回调（content/cost/precontent/onuse）里只能用引擎注入的名字，
// 模块作用域的函数/import 全部丢失，所以这里统一挂到 lib 上，回调里写 lib.xxx。
lib.zhuomingKuishuBetween = zhuomingKuishuBetween;

// ===== 涟洏（3D10J002 薛灵芸）：点数上限与"能拿的实体牌"的唯一真源 =====
// 同源原则（AGENTS §6）：filter / cost 的 AI / content / 询问文案 / mod.cardEnabled2 的判定基准
// 全部读 lib.threedLianerValue ⇒ 描述里写的点数与实际封锁的点数不漂移。
//
// 涟洏获得的牌打这个 gaintag：① 令之不计入手牌上限（threed_lianer_ignore 的 mod.ignoredHandcard 读它）；
// ② filter 里据此排除「因此技能获得的红色牌」，防止「获得 → 本回合再用 → 再获得」无限循环。
// 用 eternal_ 前缀：跨区域移动时引擎不剥除（card.js:216-237）。
lib.threedLianerTag = "eternal_threed_lianer";
//
// 本次使用实际打出的**实体牌**：event.cards 中仍是实体卡、且（若是转化牌）属于 event.card 的材料。
// 虚拟牌/派生牌（如【杀】追加目标）的 event.cards 可能是空，因此还要回退到 card.cards。
lib.threedLianerEntities = function (event) {
	const out = [];
	if (!event) return out;
	const card = event.card;
	const cardCards = Array.isArray(card?.cards) ? card.cards : null;
	const pool = Array.isArray(event.cards) ? event.cards : cardCards || [];
	for (const one of pool) {
		if (get.itemtype(one) != "card") continue;
		if (cardCards && cardCards.length && !cardCards.includes(one)) continue;
		if (!out.includes(one)) out.push(one);
	}
	return out;
};

// 点数口径：
//   · 实体牌（本次使用真正打出的那张/那几张）→ get.number(实体牌, player)
//   · 转化牌（「将两张牌当【杀】使用」等）→ 取材料里**最小**的点数。
//     理由：「点数小于此牌」的"此牌"在转化牌上没有唯一值，材料每张都属于此牌；
//     取最小值 = 最宽松、最不容易把玩家锁死到无牌可用（实现约定，写进交付说明）。
//   · 装备技能/判定凭空印出的虚拟牌没有点数 → 返回 null，filter 不发动（避免"X = undefined"的未定义限制）。
lib.threedLianerValue = function (event) {
	if (!event) return null;
	const card = event.card;
	if (!card) return null;
	const ents = lib.threedLianerEntities(event);
	if (ents.length == 1) {
		const num = get.number(ents[0], event.player);
		if (typeof num == "number") return num;
	} else if (ents.length > 1) {
		const nums = ents.map((one) => get.number(one, false)).filter((n) => typeof n == "number");
		if (nums.length) return Math.min(...nums);
	}
	const num = get.number(card, false);
	if (typeof num == "number") return num;
	if (Array.isArray(card.cards) && card.cards.length) {
		const nums = card.cards.map((one) => get.number(one, false)).filter((n) => typeof n == "number");
		if (nums.length) return Math.min(...nums);
	}
	return null;
};

// "能拿的牌" = 实体牌里此刻仍在弃牌堆的那几张（filterInD 口径，polyfill.js:276：pos.includes(get.position(card, true))）。
// 牌使用结算后由 orderingDiscard 冲入弃牌堆；被【无懈】等直接销毁/移出时 get.position 不是 "o"，
// 此时技能仍可发动（描述只要求"使用红色牌后"），只是"获得之"拿不到东西。
lib.threedLianerCards = function (event) {
	return lib.threedLianerEntities(event).filter((card) => ["o", "d"].includes(get.position(card, true)));
};

// 询问/日志里的"此牌点数"文案（未知给"?"，不崩）
lib.threedLianerText = function (card) {
	if (get.itemtype(card) == "cards") return card.map((one) => lib.threedLianerText(one)).join("、");
	if (!card) return "?";
	const num = get.number(card, false);
	if (typeof num == "number") return get.strNumber(num);
	if (Array.isArray(card.cards) && card.cards.length) {
		const nums = card.cards.map((one) => get.number(one, false)).filter((n) => typeof n == "number");
		if (nums.length) return get.strNumber(Math.min(...nums));
	}
	return "?";
};

// 涟洏的 AI：值不值得自锁一手。纯函数、无副作用（AGENTS §7）。
//   收益 = 能拿回的红牌自身价值（扣掉 2 的通胀基线）；
//   代价 = 本回合剩余点数 > X 因而用不出去的牌数 × 0.4；只剩这几张时额外降权。
lib.threedLianerAiValue = function (player, event) {
	if (!player) return false;
	const limit = lib.threedLianerValue(event);
	if (typeof limit != "number") return false;
	const cards = lib.threedLianerCards(event);
	if (!cards.length) return false;
	const gain = cards.reduce((sum, one) => sum + Math.max(0.5, get.value(one, player)), 0);
	const oldLimit = player.storage?.threed_lianer_limit;
	if (typeof oldLimit === "number" && limit >= oldLimit) return true;
	const isMyTurn = _status.currentPhase === player;
	let lockLoss = 0;
	for (const hand of player.getCards("hs")) {
		if (cards.includes(hand)) continue;
		const num = get.number(hand, player);
		if (typeof num !== "number" || num <= limit) continue;
		if (isMyTurn) {
			if (player.hasUseTarget(hand, null, false)) {
				lockLoss += Math.min(6, Math.max(1, player.getUseValue(hand) || get.useful(hand))) * 0.6;
			}
		} else {
			if (["shan", "tao", "wuxie", "jiu"].includes(get.name(hand, player))) {
				lockLoss += get.useful(hand) * 0.4;
			}
		}
	}
	return gain > lockLoss;
};

// ===== 暗织（3D10J002 薛灵芸）：弃牌堆"最近进入的牌"口径 =====
// 坑-清单 R16：弃牌堆顶 = 最后一个 childNode（card.discard() 是 appendChild，card.js:926-930），
// get.discardPile(true) 反而拿到最旧的一张，不能用。
// 「最近进入并在弃牌堆的牌」= 最近一批被置入弃牌堆的牌：
//   ① 最近一次 cardsDiscard 全局史（结算区 flush / 直接置入弃牌堆都走它）；
//   ② 最近一次以弃牌堆为目的地的 lose 全局史（position 是 ui.discardPile）；
//   ③ 兜底：直接读堆顶最后一张。
// 取回的都是"此刻仍在弃牌堆"的牌（已被移走的不算，与描述"并在弃牌堆"一致）。
lib.threedAnzhiRecentCards = function () {
	const out = [];
	const push = (card) => {
		if (!card || out.includes(card)) return;
		if (get.itemtype(card) != "card") return;
		if (get.position(card, true) != "d") return;
		out.push(card);
	};
	const history = _status.globalHistory || [];
	for (let i = history.length - 1; i >= 0; i--) {
		const moves = history[i]?.cardMove || [];
		for (let j = moves.length - 1; j >= 0; j--) {
			const evt = moves[j];
			if (evt?.name === "cardsDiscard") {
				(evt.cards || []).forEach(push);
				if (out.length) return out;
			} else if (evt?.name === "lose" && evt.position === ui.discardPile) {
				(evt.cards2 || evt.cards || []).forEach(push);
				if (out.length) return out;
			}
		}
	}
	if (!out.length && ui.discardPile?.childNodes?.length) {
		push(ui.discardPile.childNodes[ui.discardPile.childNodes.length - 1]);
	}
	return out;
};

lib.threedAnzhiHasBlack = function () {
	return lib.threedAnzhiRecentCards().some((card) => get.color(card, false) == "black");
};

// 暗织的 AI 估值：该目标本回合"预计会吃到几张黑色牌"的粗略密度。纯函数、无副作用。
lib.threedAnzhiCountBlack = function (player, target) {
	if (!target) return 0;
	let total = 0;
	let black = 0;
	for (const current of game.filterPlayer()) {
		for (const card of current.getCards("h")) {
			total++;
			if (get.color(card, false) == "black") black++;
		}
	}
	const density = total ? black / total : 0;
	// 手牌越少越容易被黑杀/黑锦囊招呼
	const exposure = 1 + Math.max(0, 4 - target.countCards("h")) * 0.25;
	return density * exposure;
};

// ===== 屯守（3D10J008 黄祖）：模块级辅助（放在 skills 闭合之后，规范 §1⑥）=====
// 技能对象里的 content/cost 经 StepCompiler 重编译后拿不到模块作用域，所以一律经 lib.xxx 调用。
const THREED_TUNSHOU_UP = "threed_tunshou";
const THREED_TUNSHOU_DOWN = "threed_tunshou_down";

// 武将牌上的所有牌（正面 + 背面）。getExpansions 只按单个 tag 过滤，所以两段拼起来。
function threedTunshouCards(player) {
	if (!player?.isIn) return [];
	return player.getCards("x").filter((card) => card.hasGaintag(THREED_TUNSHOU_UP) || card.hasGaintag(THREED_TUNSHOU_DOWN));
}

// 别名：技能对象里统一读 lib.threedTunshouExpansion(player)（语义同上：武将牌上的全部牌）
const threedTunshouExpansion = threedTunshouCards;
// 别名：技能对象里统一读 lib.threedTunshouFlipCard —— 与 lib.threedTunshouFlip 同义（翻面 = tag 互换）
const threedTunshouFlipCard = threedTunshouFlip;

// 是否正面朝上：挂在正面 tag 上即朝上（新扣置的牌默认朝上，见 use 子技能）
function threedTunshouIsUp(card) {
	if (!card) return false;
	return card.hasGaintag(THREED_TUNSHOU_UP);
}

// 翻面：正面 ↔ 背面（tag 互换）
function threedTunshouFlip(player, card) {
	if (!card) return;
	if (card.hasGaintag(THREED_TUNSHOU_DOWN)) {
		card.removeGaintag(THREED_TUNSHOU_DOWN);
		card.addGaintag([THREED_TUNSHOU_UP]);
	} else {
		card.removeGaintag(THREED_TUNSHOU_UP);
		card.addGaintag([THREED_TUNSHOU_DOWN]);
	}
	player?.markSkill?.(THREED_TUNSHOU_UP);
}

// 摘掉两条归属 tag（gain / cardsDiscard 之前必须调用，否则牌离开武将牌后仍算"在武将牌上"）
function threedTunshouClearTag(card) {
	if (!card) return;
	card.removeGaintag(THREED_TUNSHOU_UP);
	card.removeGaintag(THREED_TUNSHOU_DOWN);
}

// 本回合是否生效：①技能还在；②记录过发动（回合号）；③回合号仍是发动时的那个
function threedTunshouActive(player) {
	if (!player || !player.hasSkill?.("threed_tunshou", null, null, false)) return false;
	const turn = player.storage?.threed_tunshou_turn;
	return typeof turn == "number" && turn === game.roundNumber;
}

// 是否处于"出牌阶段内"：当前事件链上还挂着 phaseUse 阶段事件。
// ⚠️ getParent 是 **GameEvent** 的方法（gameEvent.js:124），Player 对象没有这个方法——
//    早先写 `player.getParent("phaseUse")` 恒返回 undefined ⇒ 本函数恒 false ⇒ flip/lastnum 的 filter 全被挡掉，
//    表现就是"点数明明更大却不弹翻面、markcount 也不更新"。必须从 _status.event 往上找。
function threedTunshouInPhaseUse(player) {
	const evt = _status.event;
	if (!evt || typeof evt.getParent !== "function") return false;
	const phaseUse = evt.getParent("phaseUse");
	if (!phaseUse || phaseUse.name != "phaseUse") return false;
	return !phaseUse.finished;
}

lib.threedTunshouCards = threedTunshouCards;
lib.threedTunshouExpansion = threedTunshouExpansion;
lib.threedTunshouIsUp = threedTunshouIsUp;
lib.threedTunshouFlip = threedTunshouFlip;
lib.threedTunshouFlipCard = threedTunshouFlipCard;
lib.threedTunshouClearTag = threedTunshouClearTag;
lib.threedTunshouActive = threedTunshouActive;
lib.threedTunshouInPhaseUse = threedTunshouInPhaseUse;

// ===== 刘宏（3D10J007）：失兴 / 党锢 =====
// 模块级辅助放在 skills 闭合之后（规范 §1⑥）；技能对象里一律经 lib.xxx 调用，
// 因为 content/cost 经 StepCompiler 重编译后拿不到模块作用域。

// 「视为拥有」的挂账来源键（addAdditionalSkill 的第一参）：所有被授出的原生技能都记在它名下，
// 条件一变就整账重挂。刻意不复用技能对象 id：threed_ 前缀是 lib.skill 的命名空间，
// 用独立键可以和 addSkill 体系解耦，onremove 时 removeAdditionalSkill(键) 也能一次清干净。
const THREED_SHIXING_KEY = "threed_shixing_additional";
// 挂到 lib：技能回调经 StepCompiler 重编译后拿不到模块作用域（R26），必须经 lib 取。
lib.THREED_SHIXING_KEY = THREED_SHIXING_KEY;

// 失兴给的三个技能（原生已注册 id，直接授，不复制实现）：
//   享乐 xiangle —— character/shenhua.js:3940
//   酒诗 jiushi —— character/yijiang.js:15141
//   制衡 zhiheng—— character/standard.js:2706
// ⚠️ 曾误写成 xingle（不存在的 id），导致「享乐」被授出的是空技能。
const THREED_SHIXING_SKILLS = ["xiangle", "jiushi", "zhiheng"];

// 当前应该「视为拥有」的技能列表（纯函数：filter / content / intro / AI 共用同一口径，防漂移）。
// 三句按语序落成三个条件；第③句的"上述技能"读作"前两句给出的技能"：
//   ①②都不成立 → 一个技能都没有 → 补上制衡。
function threedShixingGet(player) {
	if (!player) return [];
	const result = [];
	// ① 有存活的女性角色 → 享乐。game.hasPlayer 只遍历存活角色（死亡角色从 game.players 摘除）
	if (game.hasPlayer((current) => current.sex == "female")) result.push("xiangle");
	// ② 当前回合没有锦囊牌被使用 → 酒诗
	if (!lib.threedShixingTrickUsedThisTurn()) result.push("jiushi");
	// ③ 若你没有上述技能 → 制衡
	if (!result.length) result.push("zhiheng");
	return result;
}
lib.threedShixingGet = threedShixingGet;

// 「本回合有没有锦囊牌被使用」：读**当前回合这一层**的全局 useCard 历史。
// game.getGlobalHistory 取的是 _status.globalHistory 的最后一层（game/index.js:1122-1125），
// 而每个 phase 开始时引擎会 push 一层新的空历史（content.js:4118-4124），
// 所以这个函数天然就是「本回合」口径，**不需要**判断 _status.currentPhase。
// ⚠️ 原来有 `if (!_status.currentPhase) return false;` 的守卫：但 phaseBefore 派发时
//    _status.currentPhase 还是上一个角色（content.js:4079 先派发、4192 才赋值），
//    这个守卫既没起到"回合外"作用，又让语义依赖于一个无关变量。已删除。
// get.type2 == "trick"：普通/延时锦囊都算，基本/装备不算；被抵消/无效的使用也算"被使用"
// （描述说的是"被使用"，不是"结算"）。
function threedShixingTrickUsedThisTurn() {
	return game.hasGlobalHistory("useCard", (evt) => {
		const cards = evt.cards && evt.cards.length ? evt.cards : evt.card ? [evt.card] : [];
		return cards.some((card) => get.type2(card) == "trick");
	});
}
lib.threedShixingTrickUsedThisTurn = threedShixingTrickUsedThisTurn;

// 把「视为拥有」同步进技能栏：与账目整对比，补漏的、删多余的。
// 用批量版 addAdditionalSkills / removeAdditionalSkills（player.js:10995-11038 / 11128-11136），
// 避免单数版反复 push 造成重复账目（单数版 player.js:11040-11068 不会去重）。
// 注意：这两个引擎方法都返回 changeSkills **事件**（player.js:10913 createEvent），必须 await，
// 否则 additionalSkills 账目还没写回就继续往下判，have 恒为空 → 每次都整批重加、且永远删不掉。
async function threedShixingRefresh(player, skill) {
	if (!player || !skill) return;
	if (!player.hasSkill(skill, null, null, false)) return;
	// changeSkills 依赖 _status.event（addSkill → _status.event.clearStepCache），
	// 极端情况下（如技能在非事件上下文里被加上）直接跳过，等下一次触发再对齐。
	if (!_status.event) return;
	const key = lib.THREED_SHIXING_KEY;
	const want = threedShixingGet(player);
	const own = player.additionalSkills?.[key];
	const have = Array.isArray(own) ? own.slice() : own ? [own] : [];
	const add = want.filter((name) => !have.includes(name));
	const remove = have.filter((name) => !want.includes(name));
	if (!add.length && !remove.length) return;
	if (add.length) await player.addAdditionalSkills(key, add, true);
	if (remove.length) await player.removeAdditionalSkills(key, remove);
}
lib.threedShixingRefresh = threedShixingRefresh;

// 党锢的 X = 群势力角色数（描述："X为群势力角色数"；势力走 group 字段）
function threedDangguX(player) {
	return game.countPlayer((current) => current.group == "qun");
}
lib.threedDangguX = threedDangguX;

// === 失兴（3D10J007 刘宏）===
// 描述：锁定技，若有存活的女性角色，你视为拥有“享乐”；若当前回合没有锦囊牌被使用，你视为拥有“酒诗”；
//   若你没有上述技能，你视为拥有“制衡”。
// 七问：
//   谁   = 刘宏自己（把技能挂在自己名下）；
//   何时 = 锁定技，无玩家侧时机——条件是「场上有无存活女性」「本回合有无锦囊被使用」，任一变化都要同步；
//   条件 = 三处引擎状态：①game.hasPlayer(sex=="female")；②当前回合 useCard 历史；
//          ③"你没有上述技能"＝前两条一个都没给到；
//   代价 = 无；
//   效果 = 「视为拥有」= addAdditionalSkill 挂账、removeAdditionalSkill 按账回收，不是 addSkill：
//          来历一消失就该失去，只有挂账才能精确摘掉（原生 xinfu_qianchong / baobian / olanle / relinglong 同款）；
//   持续 = 条件存续期间，随条件实时增删；
//   边界 = 回合切换（phaseBefore）与女性角色死亡（dieAfter）都要刷新；锁定技不给取消入口；
//          AI 不在本技能写，能力全部来自挂上的原生技能（享乐/酒诗/制衡各自带 AI）。
// 取证（3+ 同模式原生）：
//   · xinfu_qianchong（character/mobile.js:30565-30664）：init 挂一次 + subSkill.change 监听「条件源变化」→
//     重算 → 同步；onremove 里 removeAdditionalSkill 回收 —— 本技能结构完全照它；
//   · baobian（character/sp.js:44164-44206）：锁定技 + init 挂 + 触发时 removeAdditionalSkill 再重挂；
//   · olanle（character/collab.js:5636-5684）/ relinglong（character/refresh.js:18050 附近）：条件分支授不同技能；
//   · 挂账语义（多来源互不误伤）：getRemovableAdditionalSkills player.js:11092-11118。
// 注意（与原生不同的地方）：本技能的条件源里既没有体力也没有装备，所以只需监听
//   useCardAfter(锦囊) / phaseBefore(回合切换) / dieAfter(女性) 三处，不需要 loseAfter/equipAfter 那一整套。
// ===== 奋计（3D10J001 赵昂）：模块级辅助（挂在 lib 上）=====
// 技能对象里的 content/cost 经 StepCompiler 重编译后只认引擎注入的 lib/game/get，模块作用域丢失，
// 所以辅助函数统一挂到 lib 上，回调里写 lib.xxx（与 zhuomingKuishuBetween / threedSansiIndex 同一约定）。
// 「该牌造成伤害值」：lib.card[name].damage 是引擎给每张伤害牌写死的伤害值
// （决斗/南蛮/万箭/火攻… 有该字段；不造成伤害的锦囊没有 ⇒ 0）。数值要在「使用之前」定下来，
// 所以不去解析牌面文字、也不依赖运行时事件。
//
// 「目标数」口径（与引擎 get.select / lib.filter.filterCard 一致）：
//   · 有 selectTarget 且是数字 ⇒ 引擎语义即「正好选这么多名目标」（铁索连环=2、无中生有=1），直接取；
//   · 没写 selectTarget 但有 filterTarget ⇒ 引擎按 [1,1] 处理，即 1 名；
//   · 无目标牌（notarget，或既无 selectTarget 又无 filterTarget：桃园结义/五谷丰登/南蛮入侵…）⇒ 0。

// 账本：本局以此法使用过的普通锦囊牌名（storage.threed_fenji_used）
function threedFenjiUsed(player) {
	const list = player?.storage?.threed_fenji_used;
	return Array.isArray(list) ? list.filter((name) => typeof name == "string" && name) : [];
}
lib.threedFenjiUsed = threedFenjiUsed;

// 「普通锦囊牌」池：lib.inpile 里 type === "trick" 的牌。
// get.type 对延时锦囊返回 "delay"（乐/兵粮/闪电天然被排除）；锦囊没有【杀】那种火/雷变体，无需去重。
function threedFenjiNames() {
	const names = [];
	for (const name of lib.inpile) {
		if (get.type(name) != "trick") continue;
		if (!lib.card[name]) continue;
		names.push(name);
	}
	return names;
}
lib.threedFenjiNames = threedFenjiNames;

// 某张普通锦囊「造成伤害值」
function threedFenjiDamage(name) {
	const num = lib.card[name]?.damage;
	return typeof num == "number" ? num : 0;
}
lib.threedFenjiDamage = threedFenjiDamage;

// 某张普通锦囊「目标数」
function threedFenjiTargetCount(name) {
	const info = lib.card[name];
	if (!info) return 0;
	if (info.notarget) return 0;
	const select = info.selectTarget;
	if (typeof select == "number") return Math.max(0, select);
	if (select == null) return typeof info.filterTarget == "function" || info.filterTarget === true ? 1 : 0;
	const range = get.select(select);
	if (!range) return 0;
	// 区间型（如 [1,2]）取第一个确定可达值
	return Math.max(0, typeof range == "number" ? range : range[0]);
}
lib.threedFenjiTargetCount = threedFenjiTargetCount;

// 此刻能不能用：探测口径与引擎 hasUsableCard 一致（filterCard 查 cardEnabled / cardUsable / 牌自身 filterTarget）
function threedFenjiUsable(player, event, name) {
	if (!player || !name) return false;
	if (threedFenjiUsed(player).includes(name)) return false;
	const vcard = new lib.element.VCard({ name, isCard: true });
	if (typeof event?.filterCard == "function") return Boolean(event.filterCard(vcard, player, event));
	return Boolean(player.hasUseTarget(vcard, false));
}
lib.threedFenjiUsable = threedFenjiUsable;

// 该阶段可选的牌名（filter / content / AI 共用同一口径，防两处漂移）
function threedFenjiList(player, event, phase) {
	if (!player || !player.isIn()) return [];
	if (phase != "draw" && phase != "discard") return [];
	return threedFenjiNames().filter((name) => threedFenjiUsable(player, event, name));
}
lib.threedFenjiList = threedFenjiList;

function threedFenjiListText(list) {
	return (list || []).map((name) => `【${get.translation(name)}】`).join("、");
}
lib.threedFenjiListText = threedFenjiListText;

// 把数值改成 num 的「相对收益」（纯函数，AI 侧用）
//   draw   ：基准 2 张，多摸 1 张 ≈ +2；
//   discard：基准 = 原本要弃的张数（player.needsToDiscard()），多弃 1 张 ≈ -2。
function threedFenjiPhaseGain(player, phase, num, baseDrawNum = 2) {
	if (phase == "draw") return (num - baseDrawNum) * 2;
	return (player.needsToDiscard() - num) * 2;
}
lib.threedFenjiPhaseGain = threedFenjiPhaseGain;

// 某张普通锦囊「预期目标数」（AI 估分用：notarget / selectTarget === -1 按合法使用目标数估算，避免与结算 targets.length 冲突）
function threedFenjiExpectedTargets(player, name) {
	const info = lib.card[name];
	if (!info) return 0;
	if (info.notarget || info.selectTarget === -1) {
		const vcard = new lib.element.VCard({ name, isCard: true });
		return game.countPlayer((cur) => player.canUse(vcard, cur) && !(typeof info.ignoreTarget === "function" && info.ignoreTarget(vcard, player, cur)));
	}
	return threedFenjiTargetCount(name);
}

// 某张普通锦囊预期结算收益评分（统一供 cost 与 pick 使用）
function threedFenjiScore(player, name, phase, baseDrawNum = 2) {
	const info = lib.card[name];
	const vcard = new lib.element.VCard({ name, isCard: true });
	let value = 0;
	try {
		value = player.getUseValue(vcard) || 0;
	} catch (e) {
		value = 0;
	}
	let num;
	if (phase == "draw") {
		const dmgTag = get.tag(vcard, "damage") || threedFenjiDamage(name);
		if (dmgTag > 0) {
			if (info?.notarget || info?.selectTarget === -1) {
				const targets = game.filterPlayer((cur) => player.canUse(vcard, cur));
				let exp = 0;
				for (const cur of targets) {
					if (cur.hasSkillTag("notrick", null, { player, card: vcard })) continue;
					const hitRate = 1 - Math.min(0.7, cur.countCards("hs") * 0.16);
					exp += hitRate * dmgTag;
				}
				num = exp;
			} else if (name === "juedou") {
				num = player.countCards("h", "sha") > 0 ? 0.75 * dmgTag : 0.25 * dmgTag;
			} else if (name === "huogong") {
				num = player.countCards("h") >= 2 ? 0.6 * dmgTag : 0;
			} else {
				num = 0.7 * dmgTag;
			}
		} else {
			num = threedFenjiDamage(name);
		}
		return value + threedFenjiPhaseGain(player, phase, num, baseDrawNum);
	}
	const expTargets = threedFenjiExpectedTargets(player, name);
	const actualDiscards = Math.min(expTargets, player.countDiscardableCards(player, "h"));
	return value + threedFenjiPhaseGain(player, "discard", actualDiscards, baseDrawNum);
}

// AI：要不要发动（cost 里 chooseBool 的 choice）。收益 = 这张锦囊的使用价值 + 改写阶段的收益。
function threedFenjiAiWant(player, list, phase, baseDrawNum = 2) {
	let best = -Infinity;
	for (const name of list) {
		const score = threedFenjiScore(player, name, phase, baseDrawNum);
		if (score > best) best = score;
	}
	return best > 0;
}
lib.threedFenjiAiWant = threedFenjiAiWant;

// 选牌名：只有一个候选直接取，不打扰玩家
async function threedFenjiPick(player, list, phase = "draw", baseDrawNum = 2) {
	const names = (list || []).filter((name) => typeof name == "string" && name);
	if (!names.length) return null;
	if (names.length == 1) return names[0];
	const result = await player
		.chooseButton(["奋计：选择视为使用的普通锦囊牌", [names.map((name) => ["trick", "", name]), "vcard"]], true)
		.set("phase", phase)
		.set("baseDrawNum", baseDrawNum)
		.set("ai", (button) => {
			const me = get.player();
			const evt = get.event();
			const ph = evt.phase || "draw";
			const baseNum = evt.baseDrawNum ?? 2;
			const link = button.link;
			const name = Array.isArray(link) ? link[2] : link;
			return threedFenjiScore(me, name, ph, baseNum);
		})
		.forResult();
	const link = result?.links?.[0];
	if (!result?.bool || !link) return null;
	return Array.isArray(link) ? link[2] : link;
}
lib.threedFenjiPick = threedFenjiPick;

// 「视为使用」：交给引擎走完整 useCard 链（距离 / 次数 / 目标 / 结算全按该锦囊的正常规则）。
// chooseUseTarget 内部：addCount!==false 时查 cardUsable（content.js:2234），选目标走 targetEnabledx（:2319）。
// 返回 true = 真的用出去了；无合法目标 / 目标被排除后放弃 ⇒ false，调用方不记账、不改写数值。
async function threedFenjiUse(player, name) {
	if (!player || !player.isIn() || !name) return { ok: false, damage: 0, targetCount: 0 };
	const vcard = new lib.element.VCard({ name, isCard: true });
	const prevUseCount = player.getHistory("useCard").length;
	const result = await player.chooseUseTarget({ card: vcard, forced: true }).forResult();
	if (!result?.bool) return { ok: false, damage: 0, targetCount: 0 };
	const uses = player.getHistory("useCard").slice(prevUseCount);
	const useEvt = uses.find((evt) => evt.card?.name === name) || uses[uses.length - 1];
	const targetCount = useEvt?.targets?.length || result.targets?.length || 0;
	let damage = 0;
	if (useEvt) {
		const dmgList = game.getGlobalHistory("everything", (evt) => evt.name === "damage" && evt.getParent("useCard") === useEvt);
		damage = dmgList.reduce((sum, evt) => sum + (evt.num || 0), 0);
	}
	return { ok: true, damage, targetCount };
}
lib.threedFenjiUse = threedFenjiUse;

// 记账：「未以此法使用过」；同时刷新技能 mark 的悬浮说明（同源：intro.content 读同一份账本）
function threedFenjiRecord(player, name) {
	if (!player || !name) return;
	if (!Array.isArray(player.storage.threed_fenji_used)) player.storage.threed_fenji_used = [];
	if (!player.storage.threed_fenji_used.includes(name)) player.storage.threed_fenji_used.push(name);
	if (player.hasSkill("threed_fenji")) player.markSkill("threed_fenji");
	game.log(player, "以此法使用过", `#y【${get.translation(name)}】`);
}
lib.threedFenjiRecord = threedFenjiRecord;
