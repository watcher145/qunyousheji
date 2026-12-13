import { lib, get, game, ui, _status } from "noname";
/**
 * 扩展卡牌定义（锦囊/装备等）
 * 插画：extension/群友设计/image/card/{卡牌键名}.jpg（由 patchCardPackImages 写入）
 */
export const cardData = {
	zishu_yiyi: {
		fullskin: true,
		audio: true,
		type: "trick",
		enable: true,
		filterTarget(card, player, target) {
			return target === player;
		},
		selectTarget: -1,
		async content(event, trigger, player) {
			const target = event.targets?.[0] || player;
			await target.draw(2);
			const result = await target.chooseToDiscard(2, "he", true).forResult();
			const discards = (result?.cards || []).filter((c) => get.position(c, true) == "d");
			if (!player.hasSkill("zishu_jifan")) return;
			// 使用一张因此弃置的牌
			const usable = discards.filter((c) => player.hasUseTarget(c, true, false));
			if (usable.length) {
				const res = await player
					.chooseCardButton("击藩：选择一张因此弃置的牌并使用", usable, true)
					.set("filterButton", (b) => get.player().hasUseTarget(b.link, true, false))
					.set("ai", (button) => get.player().getUseValue(button.link, true, false))
					.forResult();
				if (res?.bool && res.links?.length) {
					const card = res.links[0];
					player.logSkill("zishu_jifan");
					await player.chooseUseTarget(card, true, false).forResult();
				}
			}
			// 若均不为即时牌，获得强袭
			const notAllImmediate = discards.length && discards.every((c) => {
				const type = get.type(c);
				return type != "basic" && type != "trick";
			});
			if (notAllImmediate) {
				player.addTempSkill("qiangxix", { player: "phaseAfter" });
				player.popup("获得【强袭】");
			}
		},
		ai: {
			order: 7,
			value: 5,
			useful: 3,
			tag: {
				draw: 2,
				loseCard: 2,
				discard: 2,
			},
		},
	},
	zishu_dujiu: {
		fullskin: true,
		audio: true,
		type: "basic",
		toself: true,
		enable(event, player) {
			return true;
		},
		lianheng: true,
		logv: false,
		savable(card, player, dying) {
			return dying === player || player.hasSkillTag("jiuOther", null, dying, true);
		},
		usable: 1,
		selectTarget: -1,
		modTarget: true,
		filterTarget(card, player, target) {
			return target === player;
		},
		global: ["zishu_dujiu_poison"],
		async content(event, trigger, player) {
			const target = event.target;
			const targets = event.targets;
			const cards = event.cards;
			let card = event.card;
			if (typeof event.baseDamage !== "number") {
				event.baseDamage = 1;
			}
			if (target.isDying() || event.getParent(2).type === "dying") {
				await target.recover();
				if (_status.currentPhase === target && typeof target.getStat().card.jiu === "number") {
					target.getStat().card.jiu--;
				}
			} else {
				game.addVideo("jiuNode", target, true);
				if (cards && cards.length) {
					card = cards[0];
				}
				if (!target.storage.jiu) {
					target.storage.jiu = 0;
				}
				target.storage.jiu += event.baseDamage;
				game.broadcastAll(
					(target2, card2, gain2) => {
						target2.addSkill("jiu");
						if (!target2.node.jiu && lib.config.jiu_effect) {
							target2.node.jiu = ui.create.div(".playerjiu", target2.node.avatar);
							target2.node.jiu2 = ui.create.div(".playerjiu", target2.node.avatar2);
						}
						if (gain2 && card2.clone && (card2.clone.parentNode === target2.parentNode || card2.clone.parentNode === ui.arena)) {
							card2.clone.moveDelete(target2);
						}
					},
					target,
					card,
					target === targets[0] && cards.length === 1
				);
				if (target === targets[0] && cards.length === 1) {
					if (card.clone && (card.clone.parentNode === target.parentNode || card.clone.parentNode === ui.arena)) {
						game.addVideo("gain2", target, get.cardsInfo([card]));
					}
				}
			}
		},
		ai: {
			order: 6,
			value: 3,
			useful: 4,
			result: {
				player(player, target) {
					if (player.hasSkillTag("usedu")) {
						return 4;
					}
					return -1;
				},
			},
			tag: {
				recover: 1,
			},
		},
		subSkill: {
			poison: {
				cardSkill: true,
				trigger: {
					player: ["loseAfter", "compare"],
					global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
					target: "compare",
				},
				filter(event, player, name) {
					if (name === "compare") {
						if (player === event.player) {
							if (event.iwhile > 0) return false;
							return event.card1.name === "zishu_dujiu";
						}
						return event.card2.name === "zishu_dujiu";
					}
					if (event.name !== "equip" && !event.visible) {
						return false;
					}
					const evt = event.getl(player);
					if (!evt || !evt.hs || !evt.hs.filter((i) => get.name(i, player) === "zishu_dujiu").length) {
						return false;
					}
					return true;
				},
				forced: true,
				popup: false,
				async content(event, trigger, player) {
					if (trigger.delay === false) {
						await game.delayx();
					}
					game.log(player, "触发了", "#g【毒酒】", "的效果");
					let num = 1;
					if (typeof trigger.getl === "function") {
						num = trigger.getl(player).hs.filter((i) => get.name(i, player) === "zishu_dujiu").length;
					}
					const next = player.loseHp(num);
					next.type = "du";
					await next;
				},
			},
		},
	},
	// 长河：洗入牌堆的「白」牌，可当作某名小白杯武将技能描述中的一张基本牌/普通锦囊牌使用
	// fullimage + image 函数：牌面即对应武将图（character: 前缀走 setBackground(…,"character")，
	// 读 lib.character[武将].img，无图时引擎自动回退性别剪影图）；悬浮描述用 cardPrompt 显示武将名与可当牌名
	xiaobai_dabai: {
		fullimage: true,
		image(card) {
			const general = card?.storage?.xiaobai_changhe?.general;
			return general ? "character:" + general : null;
		},
		cardPrompt(card) {
			const info = card?.storage?.xiaobai_changhe;
			// xiaobai_dabai_info 已删除（有无 _info 是“武将牌上的技能”判定标准，大白不是真技能）
			if (!info) return "「白」牌。";
			const name =
				typeof lib.xiaobaiChangheGeneralName == "function"
					? lib.xiaobaiChangheGeneralName(info.general)
					: get.translation(info.general);
			const names = (info.names || []).map((n) => "【" + get.translation(n) + "】");
			return (
				`此牌对应“小白杯”武将：${name}。` +
				(names.length ? `可当作${names.join("、")}使用。` : "该武将技能描述中没有牌名，此牌没有使用效果。")
			);
		},
		type: "trick",
		destroy: "discardPile",
	},
	// 踏塞用的「无名虚拟坐骑」——纯显示载体，不是实体牌。
	// 它们**不进牌堆**（故无 list 条目）、**不可被获取/使用**，永远不会真正装备，
	// 所以这里的 `distance` 是文档性质：真正的距离效果由 lib.skill.zhuoming_tasai.mod
	// 提供（get.distance 只读真实装备牌，不读 player.extraEquip）。
	//
	// 显示名由技能的 `mod.cardname` 改写成引擎内置的坐骑栏名（防御马 / 攻击马），
	// 所以这里叫什么名字**无所谓**，只为内部区分两张载体牌。subtype 必须都是 equip3
	// （坐骑栏栏位号），否则引擎会把牌画到别的槽位去。
	zhuoming_fangma: {
		type: "equip",
		subtype: "equip3",
		distance: { globalTo: 1 },
	},
	zhuoming_jinma: {
		type: "equip",
		subtype: "equip3",
		distance: { globalFrom: -1 },
	},
	// 横驰：〖横驰〗把重铸牌当作此牌置入装备栏的 -1 马指示物。
	// 不进牌堆、不可被获取，只在技能结算时作为虚拟装备牌出现。
	zhuoming_hengchi_card: {
		type: "equip",
		subtype: "equip4",
		distance: { globalFrom: -1 },
		vanish: true,
		hidden: true,
		ai: {
			equipValue: 4,
		},
	},
	// 悬鱼的宝物（置入宝物栏的实体化载体）
	xiaobai_xuanyubao: {
		fullskin: true,
		type: "equip",
		subtype: "equip5",
		skills: ["xiaobai_xuanyubao_skill"],
		cardPrompt(card) {
			return "当你失去牌后，你可以选择从牌堆顶或底进行一次判定，若判定牌颜色与此牌的颜色相同，你获得此判定牌。";
		},
	},
	// 「遗祸」牌（郭槐）：本质是一张特殊的【闪电】。用独立 id maokuo_yihuo_card 避免与技能 id 撞名，
	// type:special_delay + noEffect 跳过 phaseJudge 自动结算（不自动判定/不下移/不进弃牌堆 → 一直留判定区）；
	// judgeSlots:["shandian"] 占闪电槽（与真闪电互斥）；cardimage:"shandian" 让判定区显示闪电图标（"闪"）。
	// 真正判定由 maokuo_yihuo_judge 全局技在判定阶段手动执行（黑桃2-9 → 3 点雷电伤害）。
	maokuo_yihuo_card: {
		type: "special_delay",
		fullskin: true,
		fullimage: true,
		cardimage: "shandian",
		noEffect: true,
		wuxieable: false,
		judgeSlots: ["shandian"],
		judge(card) {
			if (get.suit(card) === "spade" && get.number(card) > 1 && get.number(card) < 10) {
				return -5;
			}
			return 1;
		},
	},
	// 「凝备」牌（娄圭）：〖凝备〗把一张黑色非装备手牌置入防具栏后，原牌被换成这张**无任何实际效果**的衍生牌
	// （同原生〖工巧〗 gongqiao_basic/trick/equip 的思路：进装备区的是衍生牌，底牌不再当作原牌使用）。
	// 用独立 id threed_ningbei_card 避免与技能 id threed_ningbei 撞名（工巧也把牌叫 gongqiao_xxx 而非 gongqiao）。
	// vanish：洗牌时从弃牌堆销毁，不进牌堆循环；hidden：不出现在图鉴/牌堆列表里。
	threed_ningbei_card: {
		fullskin: true,
		type: "equip",
		subtype: "equip2",
		vanish: true,
		hidden: true,
		ai: {
			// 装备价值压到最低：AI 不应为了这张空牌去替换真防具
			equipValue: 0.5,
			basic: {
				equipValue: 0.5,
			},
		},
		cardPrompt() {
			return "由【凝备】置入防具栏的衍生牌，本身没有效果。";
		},
	},
};
