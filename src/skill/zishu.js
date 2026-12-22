import { lib, game, ui, get, ai, _status } from "noname";
import { jinluSwapUI, zishu_yusan_getCards } from "./helpers.js";

// 自书杯角色的技能（含原 qunsai.js 迁入的既有 14 将与新增 30 将）
export const skills = {
// === 不孤 ===
zishu_bugu: {
	audio: 2,
	group: ["zishu_bugu_ask", "zishu_bugu_die"],
	subSkill: {
		ask: {
			audio: "zishu_bugu",
			charlotte: true,
			trigger: { player: "phaseZhunbeiBegin" },
			direct: true,
			filter(event, player) {
				return game.hasPlayer((current) => current != player);
			},
			async content(event, trigger, player) {
				const handValue = (p) => p.getCards("h").reduce((sum, card) => sum + get.value(card), 0);
				const order = [];
				let current = player.next;
				while (current && current != player) {
					order.push(current);
					current = current.next;
				}
				let swapped = false;
				for (const target of order) {
					if (swapped || target.isDead()) continue;
					const req = await target
						.chooseBool("不孤：是否向" + get.translation(player) + "请求交换手牌？")
						.set("ai", () => handValue(player) > handValue(target))
						.forResult();
					if (!req?.bool) continue;
					const agree = await player
						.chooseBool(get.prompt("zishu_bugu"), "若同意，你与" + get.translation(target) + "交换手牌")
						.set("ai", () => handValue(target) > handValue(player))
						.forResult();
					if (!agree?.bool) continue;
					player.logSkill("zishu_bugu", target);
					await player.swapHandcards(target);
					swapped = true;
				}
			},
		},
		die: {
			audio: "zishu_bugu",
			charlotte: true,
			trigger: { player: "dieBegin" },
			direct: true,
			firstDo: true,
			filter(event, player) {
				return game.hasPlayer((current) => current != player);
			},
			async content(event, trigger, player) {
				const handValue = (p) => p.getCards("h").reduce((sum, card) => sum + get.value(card), 0);
				const next = player.chooseTarget("不孤：选择一名其他角色，若其同意，你与其交换手牌", (card, player2, target) => {
					return target != player2;
				});
				next.set("ai", (target) => get.attitude(get.player(), target) * (handValue(target) - handValue(get.player())));
				const result = await next.forResult();
				if (!result?.bool || !result.targets?.length) return;
				const target = result.targets[0];
				const agree = await target
					.chooseBool(get.prompt("zishu_bugu"), get.translation(player) + "请求与你交换手牌，是否同意？")
					.set("ai", () => handValue(get.player()) > handValue(target))
					.forResult();
				if (!agree?.bool) return;
					player.logSkill("zishu_bugu", target);
					await player.swapHandcards(target);
				},
			},
		},
	},
// === 不群 ===
zishu_buqun: {
	audio: 2,
	group: ["zishu_buqun_draw", "zishu_buqun_remove"],
	subSkill: {
		draw: {
			audio: "zishu_buqun",
			charlotte: true,
			trigger: { player: "phaseJieshuBegin" },
			filter(event, player) {
				const num = player.countCards("h");
				return game.hasPlayer((current) => current != player && current.countCards("h") == num);
			},
			async content(event, trigger, player) {
				let count = 0;
				while (
					count < 20 &&
					game.hasPlayer((current) => current != player && current.countCards("h") == player.countCards("h"))
				) {
					const before = player.countCards("h");
					await player.draw();
					if (player.countCards("h") == before) {
						break;
					}
					count++;
				}
			},
		},
		remove: {
			audio: "zishu_buqun",
			charlotte: true,
			trigger: { player: "useCard" },
			forced: true,
			filter(event, player) {
				if (!event.card) return false;
				const num = player.countCards("h");
				return game.hasPlayer((current) => current.countCards("h") == num && current.countCards("he") > 0);
			},
			async content(event, trigger, player) {
				const num = player.countCards("h");
				const next = player.chooseTarget(
					true,
					"不群：选择一名手牌数为" + get.cnNumber(num) + "的角色，将其一张牌移出游戏至回合结束",
					(card, player2, target) => target.countCards("h") == num && target.countCards("he") > 0
				);
				next.set("ai", (target) => -get.attitude(get.player(), target));
				const result = await next.forResult();
				if (!result?.bool || !result.targets?.length) return;
				const target = result.targets[0];
				player.logSkill("zishu_buqun", target);
				const next2 = player.choosePlayerCard(target, "he", true);
				next2.set("ai", (button) => get.value(button.link));
				const result2 = await next2.forResult();
				if (!result2?.bool || !result2.cards?.length) return;
				target.addSkill("zishu_buqun_back");
				const next3 = target.addToExpansion("giveAuto", result2.cards, target);
				next3.gaintag.add("zishu_buqun_back");
				await next3;
				game.log(target, "的一张牌被移出游戏至回合结束");
			},
		},
		back: {
			audio: "zishu_buqun",
			charlotte: true,
			mark: true,
			trigger: { global: "phaseEnd" },
			forced: true,
			popup: false,
			silent: true,
			intro: {
				content: "expansion",
				markcount: "expansion",
			},
			filter(event, player) {
				return player.getExpansions("zishu_buqun_back").length > 0;
			},
			async content(event, trigger, player) {
				const cards = player.getExpansions("zishu_buqun_back");
				if (cards.length) {
					await player.gain(cards, "draw");
				}
				game.log(player, "收回了被移出游戏的牌");
				player.removeSkill("zishu_buqun_back");
			},
		},
	},
},
// === 愁訴 ===
zishu_chousu: {
	trigger: {
		global: [
			"phaseZhunbeiEnd", "phaseJudgeEnd", "phaseDrawEnd",
			"phaseUseEnd", "phaseDiscardEnd", "phaseJieshuEnd",
		],
	},
	filter(event, player) {
		const colors = player.getStorage("zishu_chousu_colors");
		return colors.length > 0 && new Set(colors).size === 1;
	},
	async content(event, trigger, player) {
		const colors = player.getStorage("zishu_chousu_colors");
		const otherColor = colors[0] === "red" ? "black" : "red";
		player.removeStorage("zishu_chousu_colors");
		while (true) {
			await player.draw(1);
			const result = await player
				.chooseToUse({
					prompt: "愁訴：使用一张" + (otherColor === "red" ? "红色" : "黑色") + "牌以继续流程",
					filterCard: function (card, player, event) {
						return lib.filter.filterCard.apply(this, arguments);
					},
				})
				.forResult();
			if (!result.bool) break;
			const color = get.color(result.card);
			if (color !== otherColor) break;
		}
	},
	group: ["zishu_chousu_record", "zishu_chousu_clear"],
	subSkill: {
		record: {
			trigger: { target: "useCardToTargeted" },
			forced: true,
			popup: false,
			content(event, trigger, player) {
				const color = get.color(trigger.card);
				if (color === "red" || color === "black") {
					player.markAuto("zishu_chousu_colors", [color]);
				}
			},
		},
		clear: {
			trigger: {
				global: [
					"phaseBeginStart",
					"phaseChange",
				],
			},
			forced: true,
			popup: false,
			content(event, trigger, player) {
				player.removeStorage("zishu_chousu_colors");
			},
		},
	},
},
// === 觸顏 ===
zishu_chuyan: {
	audio: 2,
	trigger: { target: "useCardToTargeted" },
	filter(event, player) {
		if (event.player == player) return false;
		if (!player.countCards("he") || !event.player.countCards("he")) return false;
		const useCardEvt = event.getParent("useCard");
		// 每回合首次成为其目标：扫使用者的 useCard 历史（useCardToTargeted 子事件不进历史）
		return !game.hasPlayer2((current) =>
			current.hasHistory("useCard", (evt) => {
				if (evt == useCardEvt || !evt.targets?.includes(player)) return false;
				const excluded = evt.excluded;
				if (excluded && (excluded.has ? excluded.has(player) : excluded.includes?.(player))) return false;
				return true;
			})
		);
	},
	async content(event, trigger, player) {
		const source = trigger.player;
		const targets = [player, source];
		const optionMap = new Map();
		const map = await game.chooseAnyOL(targets, lib.skill.zishu_chuyan.chooseOption, [targets, optionMap]).forResult();
		for (const current of targets) {
			const control = map.get(current)?.control;
			optionMap.set(current, control == "重铸" || control == "弃置" ? control : null);
		}
		// 任一方取消（目标可取消）则整体取消
		if (targets.some((current) => !optionMap.get(current))) return;
		const map2 = await game.chooseAnyOL(targets, lib.skill.zishu_chuyan.chooseCardFunc, [optionMap]).forResult();
		for (const current of targets) {
			const cards = map2.get(current)?.cards;
			if (!cards?.length) continue;
			if (optionMap.get(current) == "重铸") {
				await current.recast(cards);
			} else {
				await current.discard(cards);
			}
		}
	},
	chooseOption(current, targets) {
		const isInitiator = current == targets[0];
		const list = isInitiator ? ["重铸", "弃置"] : ["重铸", "弃置", "cancel2"];
		return current
			.chooseControl(list)
			.set("prompt", "觸顏：请选择“重铸”或“弃置”")
			.set("ai", () => {
				const worst = current.getCards("he").sort((a, b) => get.value(a) - get.value(b))[0];
				// 重铸恒 ≥ 弃置（弃置纯亏）；只有被代管且手牌很少/最差牌也不差时才取消
				if (!isInitiator && (!worst || get.value(worst) >= 7 || current.countCards("he") <= 1)) return "cancel2";
				return "重铸";
			});
	},
	chooseCardFunc(current, optionMap) {
		const option = optionMap.get(current);
		return current
			.chooseCard("he", true, 1)
			.set("prompt", "觸顏：请选择要" + (option == "重铸" ? "重铸" : "弃置") + "的一张牌")
				.set("ai", (card) => 5.5 - get.value(card));
		},
	},
// === 督粮 ===
zishu_duliang: {
	audio: 2,
	trigger: { global: "phaseBeginStart" },
	group: ["zishu_duliang_roundClear"],
	filter(event, player) {
		if (event.player === player) return false;
		const used = player.storage.zishu_duliang_used;
		if (used?.[0] && used?.[1]) return false;
		return true;
	},
	check(event, player) {
		return get.attitude(player, event.player);
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		const X = target.maxHp;
		let cards = get.cards(X);
		if (!cards.length) return;
		await game.cardsGotoOrdering(cards);

		await target.viewCards(`${get.translation(player)}的【督粮】`, cards);

		cards = cards.filterInD("od");
		if (!cards.length) return;

		const can1 = (player.storage.zishu_duliang_used?.[0] || 0) < 1;
		const can2 = (player.storage.zishu_duliang_used?.[1] || 0) < 1;
		if (!can1 && !can2) return;

		const choices = [];
		if (can1) choices.push("使用其中一张牌并跳过摸牌阶段");
		if (can2) choices.push("摸牌阶段多摸一张，改为弃牌阶段后执行");
		const choice = await player.chooseControl(choices).set("ai", function() {
			const evt = _status.event.getParent("zishu_duliang");
			const target = evt?.trigger?.player;
			if (!target) return 0;
			if (get.attitude(get.player(), target) < 0) return 0;
			if (target.hp <= 2 || target.countCards("h") <= 1) return 1;
			return 0;
		}).forResult();

		if (choice.control.includes("使用")) {
			if (!player.storage.zishu_duliang_used) player.storage.zishu_duliang_used = [0, 0];
			player.storage.zishu_duliang_used[0]++;

			const result = await target
				.chooseButton(["【督粮】选择一张使用", cards])
				.set("filterButton", btn => target.hasUseTarget(btn.link))
				.set("ai", button => get.value(button.link, target, "raw"))
				.forResult();
			if (result.bool) {
				const card = result.links[0];
				cards.remove(card);
				target.$gain2(card, false);
				await game.delayx();
				await target.chooseUseTarget(true, card, false);
			}
			target.skip("phaseDraw");
		} else {
			if (!player.storage.zishu_duliang_used) player.storage.zishu_duliang_used = [0, 0];
			player.storage.zishu_duliang_used[1]++;

			const phaseList = trigger.phaseList;
			phaseList.splice(phaseList.indexOf("phaseDraw"), 1);
			phaseList.splice(phaseList.indexOf("phaseDiscard") + 1, 0, "phaseDraw");
			target.addTempSkill("zishu_duliang_bonus", "phaseAfter");
		}

		if (cards.length) {
			cards.reverse();
			game.cardsGotoPile(cards, "insert");
		}
	},
	reset(player) {
		player.storage.zishu_duliang_used = [0, 0];
	},
	subSkill: {
		roundClear: {
			trigger: { global: "roundStart" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				player.storage.zishu_duliang_used = [0, 0];
			},
		},
		bonus: {
			trigger: { player: "phaseDrawBegin1" },
			forced: true,
			popup: false,
			silent: true,
			charlotte: true,
			content(event, trigger, player) {
				trigger.num++;
			},
		},
	},
},
// === 宫殇 ===
zishu_gongshang: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { global: "useCard" },
	filter(event, player) {
		if (get.name(event.card, false) != "sha") return false;
		const last = player.storage.zishu_gongshang_last;
		if (!last) return false;
		if (event.player != player && !event.targets.includes(player)) return false;
		if (last.targets.includes(event.player)) return true;
		if (event.targets.includes(last.player)) return true;
		return false;
	},
	content(event, trigger, player) {
		trigger.effectCount++;
	},
	group: ["zishu_gongshang_record"],
	subSkill: {
		record: {
			charlotte: true,
			trigger: { global: "useCardAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return get.name(event.card, false) == "sha";
			},
			content(event, trigger, player) {
				player.storage.zishu_gongshang_last = {
					player: trigger.player,
					targets: trigger.targets.slice(),
				};
			},
		},
	},
},
// === 馘灭 ===
zishu_guomie: {
	audio: 2,
	trigger: { player: "phaseZhunbeiBegin" },
	// 决斗风险自评:手中留有【杀】应对交替打出、体力不致被反伤打危,才值得发动;目标优劣交由 chooseUseTarget 的 AI
	check(event, player) {
		if (player.hp <= 1) return 0;
		return player.countCards("h", "sha") > 0;
	},
	group: ["zishu_guomie_record", "zishu_guomie_boost", "zishu_guomie_juedou", "zishu_guomie_extra"],
	async content(event, trigger, player) {
		const vcard = get.autoViewAs({ name: "juedou", isCard: true, storage: { zishu_guomie: true } }, "unsure");
		await player.chooseUseTarget("馘灭：视为使用一张【决斗】", vcard, true, false).forResult();
	},
	subSkill: {
		record: {
			charlotte: true,
			trigger: { player: "damageEnd" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				const num = trigger.num || 1;
				player.storage.zishu_guomie_maxHurt = Math.max(player.storage.zishu_guomie_maxHurt || 0, num);
			},
		},
		boost: {
			charlotte: true,
			trigger: { source: "damageBefore" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				const maxHurt = player.storage.zishu_guomie_maxHurt || 0;
				return maxHurt > 0 && event.num < maxHurt && player.getRoundHistory("sourceDamage").length === 0;
			},
			content(event, trigger, player) {
				trigger.num = player.storage.zishu_guomie_maxHurt;
				game.log(player, "因【馘灭】将伤害值改为", trigger.num);
			},
		},
		juedou: {
			charlotte: true,
			trigger: { global: "chooseToRespondAfter" },
			forced: true,
			popup: false,
			filter(event, player) {
				const card = event.respondTo?.[1];
				if (!card || get.name(card, event.player) != "juedou") return false;
				if (!card.storage?.zishu_guomie) return false;
				if (event.result?.bool) return false;
				if (card.storage.zishu_guomie_handled) return false;
				return true;
			},
			async content(event, trigger, player) {
				const card = trigger.respondTo[1];
				card.storage.zishu_guomie_handled = true;
				const useEvt = trigger.getParent("useCard");
				const responder = trigger.player;
				const source = useEvt?.player;
				const target = useEvt?.targets?.[0];
				const opposite = responder === source ? target : source;
				if (!opposite?.isIn()) {
					trigger.result.bool = true;
					return;
				}
				const choice = await opposite
					.chooseControl("弃置其一张牌", "令此牌伤害+1", "cancel2")
					.set("prompt", "馘灭：一方首次放弃打出【杀】，请选择一项")
					.set("ai", () => {
						const att = get.attitude(opposite, responder);
						if (att <= 0) return "令此牌伤害+1";
						return "弃置其一张牌";
					})
					.forResult();
				if (!choice?.control || choice.control === "cancel2") {
					return;
				}
				if (choice.control === "弃置其一张牌") {
					if (responder.countDiscardableCards(opposite, "he")) {
						await opposite.discardPlayerCard(responder, "he", [1, 1], true).forResult();
					}
				} else {
					useEvt.extraDamage = (useEvt.extraDamage || 0) + 1;
				}
				trigger.result.bool = true;
			},
		},
		extra: {
			charlotte: true,
			trigger: { global: "damageBegin" },
			forced: true,
			popup: false,
			filter(event, player) {
				const useEvt = event.getParent("useCard");
				if (!useEvt?.card?.storage?.zishu_guomie) return false;
				return (useEvt.extraDamage || 0) > 0;
			},
			content(event, trigger, player) {
				const useEvt = trigger.getParent("useCard");
				trigger.num += useEvt.extraDamage || 0;
			},
		},
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 骸饗 ===
zishu_haixiang: {
	audio: 2,
	direct: true,
	trigger: { global: "damageBegin" },
	group: ["zishu_haixiang_after", "zishu_haixiang_dujiu"],
	filter(event, player) {
		return event.num > event.player.hp && event.player.isIn();
	},
	async content(event, trigger, player) {
		const diff = trigger.num - trigger.player.hp;
		const bool = await player
			.chooseBool(get.prompt2("zishu_haixiang"), `是否将此伤害值改为${get.translation(trigger.player)}的体力值（${trigger.player.hp}），摸${get.cnNumber(diff)}张牌？`)
			.set("ai", () => {
				const t = trigger.player;
				if (t === player) return true;
				return get.attitude(player, t) > 0;
			})
			.forResult();
		if (!bool?.bool) return;
		player.logSkill("zishu_haixiang", trigger.player);
		trigger.num = trigger.player.hp;
		if (diff > 0) {
			player.storage.zishu_haixiang_pending = { damage: trigger, diff };
		}
	},
	subSkill: {
		after: {
			charlotte: true,
			trigger: { global: "damageAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				const pending = player.storage.zishu_haixiang_pending;
				return !!pending && event === pending.damage;
			},
			async content(event, trigger, player) {
				const pending = player.storage.zishu_haixiang_pending;
				delete player.storage.zishu_haixiang_pending;
				if (pending.diff > 0) {
					const before = player.getHistory("gain").length;
					await player.draw(pending.diff);
					const gained = player.getHistory("gain").slice(before).flatMap((evt) => evt.cards || []);
					player.markAuto("zishu_haixiang_cards", gained);
					player.addSkill("zishu_haixiang_dujiu");
				}
			},
		},
		dujiu: {
			charlotte: true,
			mod: {
				cardname(card, player) {
					if (get.owner(card) === player && (player.getStorage("zishu_haixiang_cards") || []).includes(card) && !game.hasPlayer((p) => p.isDying())) {
						return "zishu_dujiu";
					}
				},
			},
			trigger: { source: "damage" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				player.unmarkAuto("zishu_haixiang_cards", player.getStorage("zishu_haixiang_cards").slice());
				player.removeSkill("zishu_haixiang_dujiu");
				//player.popup("失去【毒酒】");
			},
		},
	},
	ai: {
		order: 6,
		result: { player: 1 },
	},
},
// === 衡澜 ===
zishu_henglan: {
	audio: 2,
	direct: true,
	trigger: { global: "roundStart" },
	filter(event, player) {
		if (player.canMoveCard()) return true;
		return player.countCards("he") > 0 && game.hasPlayer((current) => current != player);
	},
	async content(event, trigger, player) {
		// 重置本轮记录：当事人、已摸角色、受伤次数
		player.storage.zishu_henglan_pair = null;
		player.storage.zishu_henglan_used = [];
		player.storage.zishu_henglan_dmg = {};
		const choices = [];
		if (player.canMoveCard()) choices.push("移动场上的一张牌");
		if (player.countCards("he")) choices.push("分配你的一张牌");
		if (!choices.length) return;
		const give = choices.indexOf("分配你的一张牌");
		const move = choices.indexOf("移动场上的一张牌");
		// 默认“分配”：pair=自己+队友，队内无损且自己必进 pair
		// 只在给不起牌或场上有敌方高价值装备（偷装备）时改为移动
		const enemyEquip =
			move >= 0 &&
			game.hasPlayer(
				(cur) => cur != player && cur.isIn() && get.attitude(player, cur) < 0 && cur.getCards("e").some((card) => get.value(card) >= 6)
			);
		const aiIndex = move >= 0 && (give < 0 || player.countCards("he") <= 1 || enemyEquip) ? move : give >= 0 ? give : 0;
		let choice;
		if (choices.length === 1) {
			const go = await player.chooseBool(`衡澜：是否${choices[0]}？`).set("ai", () => aiIndex === 0).forResult();
			if (!go?.bool) return;
			choice = { index: 0, control: choices[0] };
		} else {
			choice = await player
				.chooseControl(choices.concat("cancel2"))
				.set("prompt", get.prompt("zishu_henglan"))
				.set("ai", () => aiIndex)
				.forResult();
			if (choice.control == "cancel2") return;
		}
		player.logSkill("zishu_henglan");
		if (choices[choice.index] == "移动场上的一张牌") {
			const result = await player.moveCard(true).forResult();
			if (!result?.bool || !result.targets || result.targets.length < 2) return;
			player.storage.zishu_henglan_pair = [result.targets[0], result.targets[1]];
		} else {
			const give = await player.chooseCard("he", true, "衡澜：选择分配的一张牌").forResult();
			const card = give?.cards?.[0];
			if (!card) return;
			const targetResult = await player
				.chooseTarget(true, "衡澜：选择一名角色获得这张牌", (cardx, player2, target) => target != player)
				.forResult();
			const target = targetResult?.targets?.[0];
			if (!target) return;
			await player.give([card], target);
			player.storage.zishu_henglan_pair = [player, target];
		}
	},
	group: ["zishu_henglan_effect"],
	subSkill: {
		effect: {
			charlotte: true,
			trigger: { global: "damageEnd" },
			direct: true,
			filter(event, player) {
				return player.storage.zishu_henglan_pair != null;
			},
			async content(event, trigger, player) {
				const pair = player.storage.zishu_henglan_pair;
				const damaged = trigger.player;
				// 本轮受伤次数计数（含本次）
				const map = (player.storage.zishu_henglan_dmg ||= {});
				map[damaged.playerid] = (map[damaged.playerid] || 0) + 1;
				if (!pair.includes(damaged)) return;
				if (player.storage.zishu_henglan_used.includes(damaged.playerid)) return;
				const X = (map[pair[0].playerid] || 0) + (map[pair[1].playerid] || 0);
				if (X <= 0) return;
				const result = await damaged
					.chooseBool("衡澜：是否摸" + get.cnNumber(X) + "张牌？")
					.set("ai", () => true)
					.forResult();
				if (result?.bool) {
					player.storage.zishu_henglan_used.push(damaged.playerid);
					damaged.logSkill("zishu_henglan");
					await damaged.draw(X);
				}
			},
		},
	},
},
// === 回纷 ===
zishu_huifen: {
	audio: 2,
	enable: "chooseToUse",
	filterCard(card) {
		return get.name(card) == "sha";
	},
	position: "h",
	viewAsFilter(player) {
		return !player.hasSkill("zishu_huifen_disabled") && player.countCards("h", "sha") > 0;
	},
	viewAs: { name: "kaihua", isCard: true },
	prompt: "将一张【杀】当【树上开花】使用",
	check(card) {
		const p = get.player();
		return p.getUseValue({ name: "kaihua", isCard: true }) - get.value(card);
	},
	precontent(event, trigger, player) {
		// 「然后此技能失效」用 disableSkill 才会让技能描述变灰
		player.disableSkill("zishu_huifen_disabled", "zishu_huifen");
		player.addSkill("zishu_huifen_disabled");
	},
	// ⚠️ record 不能放 group：disableSkill 会沿 group 级联禁用，恢复触发器会被一起禁死。
	// 改为 init 动态独立挂载（同 xiaobai_xunlu 的写法）。
	init(player) {
		player.addSkill("zishu_huifen_record");
	},
	onremove(player) {
		player.removeSkill("zishu_huifen_record");
		player.removeSkill("zishu_huifen_disabled");
	},
	subSkill: {
		record: {
			charlotte: true,
			trigger: { global: ["gainAfter", "loseAsyncAfter"] },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return player.hasSkill("zishu_huifen_disabled") && (event.getg?.(player) || []).length >= 3;
			},
			content(event, trigger, player) {
				player.removeSkill("zishu_huifen_disabled");
			},
		},
		disabled: {
			charlotte: true,
			onremove(player) {
				player.enableSkill("zishu_huifen_disabled");
			},
		},
	},
	ai: {
		order: 4,
		result: { player: 1 },
	},
},
// === 交阋 ===
zishu_jiaoxi: {
	audio: 2,
	group: ["zishu_jiaoxi_dieclear"],
	zhuanhuanji(player, skill) {
		player.storage[skill] = !player.storage[skill];
		if (player.storage[skill]) {
			game.players.forEach((p) => p.removeSkill("zishu_jiaoxi_wuzhong"));
			player.addSkill("zishu_jiaoxi_respond");
		} else {
			game.players.forEach((p) => p.addSkill("zishu_jiaoxi_wuzhong"));
			player.removeSkill("zishu_jiaoxi_respond");
		}
	},
	mark: true,
	marktext: "☯",
	intro: {
		content(storage) {
			return "转换技。" + (storage
				? "②你可以将颜色与上次因此转化牌相同的牌当【无懈可击】或【闪】使用。你抵消牌后，可以转换此技能或摸一张牌。"
				: "①所有角色均可以将一张锦囊牌当一张【无中生有】使用。");
		},
	},
	init(player) {
		game.players.forEach((p) => p.addSkill("zishu_jiaoxi_wuzhong"));
	},
	onremove(player) {
		game.players.forEach((p) => p.removeSkill("zishu_jiaoxi_wuzhong"));
		player.removeSkill("zishu_jiaoxi_respond");
	},
	trigger: { global: ["eventNeutralized", "shaMiss"] },
	filter(event, player) {
		if (event.type !== "card") return false;
		const evt = event._neutralize_event;
		let responder;
		if (event.name === "sha") {
			responder = event.target;
		} else {
			if (evt?.type !== "card") return false;
			responder = evt.player;
		}
		return responder === player;
	},
	check(event, player) {
		return true;
	},
	async content(event, trigger, player) {
		const choice = await player
			.chooseControl("转换交阋", "摸一张牌")
			.set("prompt", get.prompt("zishu_jiaoxi"))
			.set("ai", () => {
				const p = get.player();
				// ②（个人防御：同色当闪/无懈）已转换时继续摸牌；
				// ①（全场锦囊当无中）不稳定但能自用，满血手牌多且还有锦囊时留①，否则转回②
				if (p.storage.zishu_jiaoxi) return 1;
				const trick = p.countCards("h", (card) => get.type2(card) == "trick") > 0;
				if (p.hp >= p.maxHp && p.countCards("h") >= 3 && trick) return 1;
				return 0;
			})
			.forResult();
		if (choice?.control === "转换交阋") {
			player.changeZhuanhuanji("zishu_jiaoxi");
		} else if (choice?.control === "摸一张牌") {
			player.logSkill("zishu_jiaoxi");
			await player.draw();
		}
	},
	subSkill: {
		dieclear: {
			trigger: { player: "dieAfter" },
			silent: true,
			forceDie: true,
			filter(event, player) {
				return !game.hasPlayer((current) => current.hasSkill("zishu_jiaoxi"));
			},
			content(event, trigger, player) {
				lib.skill.zishu_jiaoxi.onremove(player);
			},
		},
		wuzhong: {
			charlotte: true,
			enable: "chooseToUse",
			filterCard(card) {
				return get.type2(card) == "trick";
			},
			position: "hes",
			viewAsFilter(player) {
				return player.countCards("hes", (card) => get.type2(card) == "trick") > 0;
			},
			viewAs: { name: "wuzhong", isCard: true },
			prompt: "将一张锦囊牌当【无中生有】使用",
			check(card) {
				return get.value({ name: "wuzhong" }, get.player()) - get.value(card);
			},
			ai: {
				order: 6,
				result: {
					player: 1,
				},
			},
			precontent(event, trigger, player) {
				const card = event.result?.cards?.[0] || event.result?.card;
				const color = card ? get.color(card, false) : null;
				if (color) {
					game.players.forEach((p) => {
						if (p.hasSkill("zishu_jiaoxi")) {
							p.storage.zishu_jiaoxi_lastColor = color;
						}
					});
				}
				game.players.forEach((p) => {
					if (p.hasSkill("zishu_jiaoxi")) {
						p.changeZhuanhuanji("zishu_jiaoxi");
					}
				});
			},
		},
		respond: {
			charlotte: true,
			audio: "zishu_jiaoxi",
			enable: ["chooseToUse", "chooseToRespond"],
			position: "hes",
			filter(event, player) {
				const color = player.storage.zishu_jiaoxi_lastColor;
				if (!color || player.countCards("hes", (card) => get.color(card, false) == color) === 0) {
					return false;
				}
				if (event.name == "chooseToUse" && event.type == "wuxie") {
					return event.filterCard(get.autoViewAs({ name: "wuxie" }, "unsure"), player, event);
				}
				return event.filterCard(get.autoViewAs({ name: "shan" }, "unsure"), player, event);
			},
			filterCard(card, player, event) {
				if (get.color(card, false) != player.storage.zishu_jiaoxi_lastColor) {
					return false;
				}
				event = event || _status.event;
				const filter = event._backup?.filterCard || event.filterCard;
				if (event.name == "chooseToUse" && event.type == "wuxie") {
					return filter({ name: "wuxie", cards: [card] }, player, event);
				}
				return filter({ name: "shan", cards: [card] }, player, event);
			},
			viewAs(cards, player) {
				const evt = _status.event;
				if (evt.name == "chooseToUse" && evt.type == "wuxie") {
					return { name: "wuxie" };
				}
				return { name: "shan" };
			},
			check(card) {
				if (_status.event.type == "phase") {
					return 0;
				}
				return 1;
			},
			hiddenCard(player, name) {
				if (!["shan", "wuxie"].includes(name)) {
					return false;
				}
				const color = player.storage.zishu_jiaoxi_lastColor;
				return !!color && player.countCards("hes", (card) => get.color(card, false) == color) > 0;
			},
			precontent(event, trigger, player) {
				player.changeZhuanhuanji("zishu_jiaoxi");
			},
			prompt: "将一张同色牌当【无懈可击】或【闪】使用",
			ai: {
				// 响应型转化：没有 order 时 AI 不会在闪/无懈窗口里点这个技能
				order: 8,
				respondShan: true,
				skillTagFilter(player, tag) {
					if (tag != "respondShan") return false;
					const color = player.storage.zishu_jiaoxi_lastColor;
					return !!color && player.countCards("hes", (card) => get.color(card, false) == color) > 0;
				},
			},
		},
	},
},
// === 骄黠 ===
zishu_jiaoxia: {
	audio: 2,
	mark: true,
	marktext: "黠",
	init(player) {
		player.storage.zishu_jiaoxia = 4;
	},
	intro: {
		content(storage, player) {
			const left = player.storage.zishu_jiaoxia || 0;
			return `每轮限四次，剩余${left}次。<br>你可以视为使用或打出一张【杀】（消耗1次），或消耗所有剩余次数以视为使用一张【兵临城下】。`;
		},
	},
	enable: ["chooseToUse", "chooseToRespond"],
	filter(event, player) {
		const rem = player.storage.zishu_jiaoxia || 0;
		if (rem <= 0) return false;
		if (event.type == "wuxie") return false;
		if (event.skill == "zishu_jiaoxia" || event._skill == "zishu_jiaoxia") {
			return true;
		}
		if (event.filterCard({ name: "sha", isCard: true }, player, event)) {
			return true;
		}
		if (event.name == "chooseToUse") {
			const bing = { name: "binglinchengxiax", isCard: true };
			return event.filterCard(bing, player, event) && game.hasPlayer((t) => t != player && player.canUse(bing, t, false));
		}
		return false;
	},
	// hiddenCard 必须位于技能顶层：引擎 hasUsableCard/hasWuxie 预检只读 info.hiddenCard（player.js:2988）
	hiddenCard(player, name) {
		return name == "sha" && (player.storage.zishu_jiaoxia || 0) > 0;
	},
	chooseButton: {
		filter(button, player) {
			const evt = _status.event.getParent();
			const name = button.link[2];
			if (name == "sha") {
				return evt.filterCard({ name: "sha", isCard: true }, player, evt);
			}
			if (name == "binglinchengxiax") {
				return (
					evt.name == "chooseToUse" &&
					evt.filterCard({ name: "binglinchengxiax", isCard: true }, player, evt) &&
					game.hasPlayer((t) => t != player && player.canUse({ name: "binglinchengxiax", isCard: true }, t, false))
				);
			}
			return false;
		},
		dialog(event, player) {
			const evt = _status.event;
			const list = [];
			if (evt.filterCard(get.autoViewAs({ name: "sha", isCard: true }, "unsure"), player, evt)) {
				list.push(["basic", "", "sha", ""]);
			}
			if (
				evt.name == "chooseToUse" &&
				evt.filterCard(get.autoViewAs({ name: "binglinchengxiax", isCard: true }, "unsure"), player, evt) &&
				(player.storage.zishu_jiaoxia || 0) > 0 &&
				game.hasPlayer((t) => t != player && player.canUse(get.autoViewAs({ name: "binglinchengxiax", isCard: true }, "unsure"), t, false))
			) {
				list.push(["trick", "", "binglinchengxiax", ""]);
			}
			return ui.create.dialog("骄黠：视为使用一张牌", [list, "vcard"]);
		},
		check(button) {
			if (button.link[2] == "binglinchengxiax") return 5;
			return 4;
		},
		backup(links, player) {
			const name = links[0][2];
			const all = name == "binglinchengxiax";
			return {
				audio: "zishu_jiaoxia",
				filterCard: () => false,
				selectCard: -1,
				popname: true,
				viewAs: { name, isCard: true },
				log: false,
				async precontent(event, trigger, player) {
					player.logSkill("zishu_jiaoxia");
					if (all) {
						player.storage.zishu_jiaoxia = 0;
					} else {
						player.storage.zishu_jiaoxia = Math.max(0, (player.storage.zishu_jiaoxia || 0) - 1);
					}
					player.updateMarks("zishu_jiaoxia");
				},
			};
		},
		prompt(links) {
			const name = links[0][2];
			return "骄黠：视为使用" + (name == "binglinchengxiax" ? "一张【兵临城下】（消耗所有剩余次数）" : "一张【杀】（消耗1次）");
		},
	},
	ai: {
		order: 4.5,
		respondSha: true,
		skillTagFilter(player, tag, arg) {
			if ((player.storage.zishu_jiaoxia || 0) <= 0) return false;
			if (arg === "respond") return false;
			return tag == "respondSha";
		},
		// hiddenCard 已移至技能顶层（引擎预检只读 info.hiddenCard）
	},
	group: ["zishu_jiaoxia_reset"],
	subSkill: {
		reset: {
			name: "骄黠",
			charlotte: true,
			// roundStart 的宿主是 phase 事件，player 角色只有当轮首个行动角色能匹配 → 必须用 global（filterTrigger 只对 global 跳过 event[role]===player 检查，noname/library/index.js:10812）
			trigger: { global: "roundStart" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				player.storage.zishu_jiaoxia = 4;
				player.updateMarks("zishu_jiaoxia");
			},
		},
	},
},
// === 急鞭 ===
zishu_jibi: {
	audio: 2,
	enable: "phaseUse",
	usable: 1,
	filterCard: () => false,
	selectCard: 0,
	viewAs: { name: "sha", isCard: true, storage: { zishu_jibi: true } },
	filter(event, player) {
		return game.hasPlayer((current) => current != player && player.canUse(get.autoViewAs({ name: "sha" }, "unsure"), current, false));
	},
	prompt: "急鞭：视为使用一张【杀】，其目标可以将坐骑牌当【闪】使用",
	check() {
		return 1;
	},
	ai: {
		// 出牌阶段 AI 排序依赖 ai.order;无素材虚拟技,order 取低值(带"目标可当闪/回复"的温和效果)
		order: 4,
		result: { player: 1 },
	},
	mod: {
		cardUsable(card, player, num) {
			if (card?.storage?.zishu_jibi) return Infinity;
		},
	},
	group: ["zishu_jibi_target", "zishu_jibi_recover"],
	subSkill: {
		target: {
			charlotte: true,
			trigger: { global: "useCardToTarget" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.card?.storage?.zishu_jibi;
			},
			async content(event, trigger, player) {
				trigger.target.addTempSkill("zishu_jibi_shan", { global: "useCardAfter" });
			},
		},
		shan: {
			charlotte: true,
			enable: "chooseToRespond",
			filter(event, player) {
				const rt = event.respondTo;
				return rt && rt[1]?.storage?.zishu_jibi;
			},
			filterCard(card) {
				const sub = get.subtype(card);
				return sub == "equip3" || sub == "equip4";
			},
			position: "e",
			viewAs: { name: "shan" },
			prompt: "急鞭：将一张坐骑牌当【闪】使用",
			check() {
				return 1;
			},
			hiddenCard(player, name) {
				return name == "shan" && player.countCards("e", (card) => ["equip3", "equip4"].includes(get.subtype(card))) > 0;
			},
			ai: { order: 6 },
		},
		recover: {
			charlotte: true,
			trigger: { player: "useCardAfter" },
			forced: true,
			filter(event, player) {
				if (!event.card?.storage?.zishu_jibi) return false;
				const history = player.getHistory("useCard");
				return history.length > 0 && history[0] === event;
			},
			async content(event, trigger, player) {
				for (const target of trigger.targets || []) {
					if (target.isIn() && target.hp < target.maxHp) {
						await target.recover(1);
					}
				}
			},
		},
	},
},
// === 桀朔 ===
zishu_jieshuo: {
	audio: 2,
	onremove(player) {
		game.players.forEach((current) => {
			if (current != player && current.hasSkill("zishu_jieshuo_mark")) {
				current.removeSkill("zishu_jieshuo_mark");
			}
		});
	},
	group: ["zishu_jieshuo_grant", "zishu_jieshuo_juedou", "zishu_jieshuo_transfer"],
	subSkill: {
		// 游戏开始时，给每名其他角色挂上「朔」mark（4次）
		grant: {
			name: "桀朔",
			audio: "zishu_jieshuo",
			trigger: {
				global: "phaseBefore",
				player: "enterGame",
			},
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.name != "phase" || game.phaseNumber == 0;
			},
			content(event, trigger, player) {
				const list = game.filterPlayer((current) => current != player && !current.hasMark("zishu_jieshuo_mark"));
				for (const current of list) {
					if (!current.hasSkill("zishu_jieshuo_mark")) current.addSkill("zishu_jieshuo_mark");
					current.addMark("zishu_jieshuo_mark", 4, true);
				}
			},
		},
		// 挂在其他角色身上的「朔」mark：角标剩余次数，悬停显示"桀朔还有X次"
		mark: {
			name: "桀朔",
			mark: true,
			marktext: "朔",
			charlotte: true,
			intro: {
				content(storage) {
					return `桀朔还有${storage || 0}次`;
				},
				markcount(storage) {
					return storage || 0;
				},
			},
			onremove: true,
		},
		// 出牌阶段开始时，其他角色可视为对拥有者使用【决斗】（消耗1次）
		juedou: {
			name: "桀朔",
			audio: "zishu_jieshuo",
			trigger: { global: "phaseUseBegin" },
			filter(event, player) {
				const current = event.player;
				if (!current || current === player) return false;
				if (!current.hasMark("zishu_jieshuo_mark")) return false;
				return current.canUse({ name: "juedou", isCard: true }, player, false);
			},
			async cost(event, trigger, player) {
				const current = trigger.player;
				event.result = await current
					.chooseBool("桀朔：是否视为对" + get.translation(player) + "使用一张【决斗】（消耗1次）？")
					.set("ai", () => get.attitude(current, player) < 0)
					.forResult();
			},
			async content(event, trigger, player) {
				const current = trigger.player;
				current.removeMark("zishu_jieshuo_mark", 1, false);
				if (current.hasSkill("zishu_jieshuo_mark") && !current.hasMark("zishu_jieshuo_mark")) {
					current.removeSkill("zishu_jieshuo_mark");
				}
				await current.useCard({ name: "juedou", isCard: true }, player, "zishu_jieshuo");
			},
		},
		// 其他角色成为拥有者【杀】的目标时，可消耗所有剩余次数以转移之（流离式，不弃牌）
		transfer: {
			name: "桀朔",
			audio: "zishu_jieshuo",
			trigger: { global: "useCardToTarget" },
			filter(event, player) {
				if (event.card?.name != "sha" || event.player !== player) return false;
				const target = event.target;
				if (!target || target === player) return false;
				if (!target.hasMark("zishu_jieshuo_mark")) return false;
				return game.hasPlayer(
					(current) =>
						current != target &&
						current != player &&
						lib.filter.targetEnabled(event.card, player, current) &&
						target.inRange(current)
				);
			},
			async cost(event, trigger, player) {
				const target = trigger.target;
				event.result = await target
					.chooseBool("桀朔：是否消耗所有剩余次数以转移此【杀】？")
					.set("ai", () => 1)
					.forResult();
			},
			async content(event, trigger, player) {
				const target = trigger.target;
				target.removeMark("zishu_jieshuo_mark", target.countMark("zishu_jieshuo_mark"), false);
				if (target.hasSkill("zishu_jieshuo_mark") && !target.hasMark("zishu_jieshuo_mark")) {
					target.removeSkill("zishu_jieshuo_mark");
				}
				const evt = trigger.getParent();
				const result = await target
					.chooseTarget(true, "桀朔：转移此【杀】", (card, p, t) => {
						return p.inRange(t) && t !== target && t !== player && lib.filter.targetEnabled(trigger.card, player, t);
					})
					.set("ai", (t) => -get.attitude(target, t))
					.forResult();
				const chosen = result?.targets?.[0];
				if (!chosen) return;
				evt.triggeredTargets2.remove(target);
				evt.targets.remove(target);
				evt.targets.push(chosen);
			},
		},
	},
},
// === 击藩 ===
zishu_jifan: {
	audio: 2,
	onChooseToUse(event) {
		const player = event.player;
		event.set("zishu_jifan", (() => {
			event.zishu_jifan ??= {};
			event.zishu_jifan[player.playerid] = player.getHistory("gain").reduce((cards, evt) => cards.addArray(evt.cards), []);
			return event.zishu_jifan;
		})());
	},
	enable: "chooseToUse",
	filter(event, player) {
		const cards = player.getCards("he", card => event.zishu_jifan?.[player.playerid]?.includes(card));
		return cards.length > 0 && cards.some(i => event.filterCard(get.autoViewAs({ name: "zishu_yiyi" }, [i]), player, event));
	},
	chooseButton: {
		dialog(event, player) {
			const cards = player.getCards("he", card => event.zishu_jifan?.[player.playerid]?.includes(card));
			const vcards = [];
			if (cards.some(i => event.filterCard(get.autoViewAs({ name: "zishu_yiyi" }, [i]), player, event))) {
				vcards.push(["锦囊", "", "zishu_yiyi"]);
			}
			const dialog = ui.create.dialog("击藩", [vcards, "vcard"], "hidden");
			dialog.direct = true;
			return dialog;
		},
		ai: () => 1,
		prompt(links) {
			return `###击藩###<div class="text center">将一张本回合获得的牌当作【以逸待劳】使用</div>`;
		},
		backup(links, player) {
			return {
				audio: "zishu_jifan",
				// ⚠️ P103：filterCard 会被引擎的可用性预检用**别的事件**调用（hasUsableCard / Check.card /
				//    各 filterTrigger），此时 get.event().zishu_jifan 是 undefined。优先用引擎传入的 event 形参，
				//    父链兜底，判空后安全返回 false（返回 undefined 虽被当假值，但语义不清且易被后续改动破坏）。
				filterCard(card, player, event) {
					const evt = event || get.event();
					const map = evt?.zishu_jifan || (typeof evt?.getParent === "function" ? evt.getParent()?.zishu_jifan : null);
					const list = map?.[player.playerid];
					return Array.isArray(list) ? list.includes(card) : false;
				},
				position: "he",
				check(card) {
					return 8 - get.value(card);
				},
				viewAs: { name: "zishu_yiyi" },
			};
		},
	},
	ai: {
		order: 7,
		result: { player: 1 },
	},
},
// === 燼路 ===
zishu_jinlu: {
	// 两段效果拆成独立子技（同一技能对象不能写两套 filter/content，见 AGENTS §4.5 R2）：
	//   recover —— 使用牌后，你回复1点体力（强制）
	//   swap    —— 每回合首次造成伤害后，你可对调「迷途」的两条规则（可选）
	group: ["zishu_jinlu_recover", "zishu_jinlu_swap", "zishu_jinlu_turn", "zishu_jinlu_check"],
	subSkill: {
		recover: {
			trigger: { player: "useCardAfter" },
			forced: true,
			popup: false,
			filter(event, player) {
				// 满血回复无效果，避免无意义触发/日志
				return player.isDamaged();
			},
			content(event, trigger, player) {
				player.logSkill("zishu_jinlu");
				player.recover(1);
			},
		},
		swap: {
			// 「每回合首次造成或受到伤害后」——照原生 jsrgfengxiang（jsrg.js:4117-4133）/
			// mbxuehen（mobile.js:10181-10198）的写法：
			//   · 时机用 damageEnd / damageSource（不是 damageAfter）；
			//   · filter 第 3 参 name 区分「受到」/「造成」；
			//   · 「首次」用 getHistory(key).indexOf(event) === 0 —— getHistory 按回合分页，自动每回合重置，
			//     且玩家取消时该事件已在 history 里 ⇒ 天然只算一次，无需手写 storage 标记与重置。
			trigger: { player: "damageEnd", source: "damageSource" },
			filter(event, player, name) {
				if (!player.storage.zishu_mitu_left) return false;
				if (name == "damageSource") return player.getHistory("sourceDamage", (evt) => evt.num > 0).indexOf(event) == 0;
				if (name == "damageEnd") return player.getHistory("damage", (evt) => evt.num > 0).indexOf(event) == 0;
				return false;
			},
			async cost(event, trigger, player) {
				const res = await player
					.chooseBool("燼路：是否对调「迷途」的两条规则？")
					.set("ai", () => true)
					.forResult();
				event.result = { bool: !!res?.bool };
			},
			async content(event, trigger, player) {
				player.logSkill("zishu_jinlu");
				const result = await lib.jinluSwapUI(player);
				if (!result?.bool || !result.swapped) return;
				game.log(player, "对调了「迷途」的阶段规则");
			},
		},
		turn: {
			trigger: { player: "phaseBeginStart" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				player.storage.zishu_jinlu_turnCount = (player.storage.zishu_jinlu_turnCount || 0) + 1;
			},
		},
		check: {
			trigger: { player: "phaseAfter" },
			forced: true,
			popup: false,
			filter(event, player) {
				if (!player.hasSkill("zishu_mitu")) return false;
				const list = event.phaseList;
				if (!list || list.length !== 6) return false;
				const def = ["phaseZhunbei", "phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"];
				for (let i = 0; i < 6; i++) {
					const base = (list[i] || "").split("|")[0].split("-")[0];
					if (base.startsWith("skip")) return false;
					if (base !== def[i]) return false;
				}
				const X = player.storage.zishu_jinlu_turnCount || 0;
				return X > 0;
			},
			async content(event, trigger, player) {
				const X = player.storage.zishu_jinlu_turnCount || 0;
				await player.damage(player, X, "fire");
				if (!player.isIn()) return;
				const result = await player.chooseTarget(true, lib.filter.notMe,
					"燼路：选择一名角色受到" + X + "点火焰伤害"
				).set("ai", (target) => get.damageEffect(target, player, player, "fire")).forResult();
				if (result?.bool && result.targets?.length) {
					// ⚠️ player.damage(source, num, nature)：this 是**受伤者**、第 1 参是**伤害来源**。
					// 描述是「选择另一名角色受到X点火焰伤害」⇒ 受伤者=目标、来源=你。
					await result.targets[0].damage(player, X, "fire");
				}
			},
			backup: {},
		},
	},
},
// === 空馨 ===
zishu_kongxin: {
	trigger: { target: "useCardToTarget" },
	forced: true,
	filter(event, player) {
		return event.directHit?.includes(player) || event.player === player;
	},
	async content(event, trigger, player) {
		if (player.isDamaged()) {
			await player.recover(1);
		} else {
			await player.draw(2);
			await player.loseHp(2);
		}
	},
},
// === 迷途 ===
zishu_mitu: {
	trigger: { player: "phaseBegin" },
	forced: true,
	init(player) {
		if (!Array.isArray(player.storage.zishu_mitu_left)) {
			player.storage.zishu_mitu_left = ["phaseZhunbei", "phaseDiscard", "phaseUse"];
			player.storage.zishu_mitu_right = ["phaseJieshu", "phaseDraw", "phaseJudge"];
		}
	},
	content(event, trigger, player) {
		const left = player.storage.zishu_mitu_left;
		const right = player.storage.zishu_mitu_right;
		const list = [];
		for (let i = 0; i < 3; i++) {
			list.push(left[i]);
			list.push(right[i] + "|zishu_mitu");
		}
		trigger.phaseList = list;
	},
},
// === 逆浪 ===
zishu_nilang: {
	trigger: { global: "useCardAfter" },
	filter(event, player) {
		if (event.player !== _status.currentPhase) return false;
		const name = get.name(event.card, false);
		return name === "sha" || get.type(name) === "equip";
	},
	check(event, player) {
		if (player.hp <= 1 && !player.countCards("h", card => get.name(card) === "sha" || get.type(card) === "equip")) return 0;
		return 1;
	},
	async content(event, trigger, player) {
		await player.draw();
		const name = get.name(trigger.card, false);
		if (name === "sha") {
			const cardResult = await player.chooseCard("h", card => get.type(card) === "equip" && player.hasUseTarget(card), "逆浪：选择一张装备牌使用")
				.set("ai", card => 4 + player.getUseValue(card))
				.forResult();
			if (cardResult.bool && cardResult.cards?.length) {
				await player.chooseUseTarget(cardResult.cards[0], true,"nopopup");
			} else {
				await player.loseHp(1);
			}
		} else {
			const shaCards = player.getCards("h", card => get.name(card) === "sha");
			if (!shaCards.length) {
				await player.loseHp(1);
			} else {
				const cardResult = await player.chooseCard("h", card => get.name(card) === "sha", "逆浪：选择一张【杀】使用")
					.set("ai", card => player.getUseValue({ name: "sha" }))
					.forResult();
				if (cardResult.bool && cardResult.cards?.length) {
					await player.chooseUseTarget(cardResult.cards[0], "逆浪：选择【杀】的目标", false, "nodistance");
				} else {
					await player.loseHp(1);
				}
			}
		}
	},
},
// === 畔君 ===
zishu_panjun: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "damageBegin2" },
	filter(event, player) {
		if (!event.source || event.source == player) return false;
		const diff = Math.abs(event.source.countCards("h") - player.countCards("h"));
		return diff >= player.hp || event.source.countCards("h") == player.countCards("h");
	},
	async content(event, trigger, player) {
		if (trigger.source.countCards("h") == player.countCards("h")) {
			trigger.num++;
		} else {
			trigger.num--;
		}
	},
	ai: {
		effect: {
			target(card, player, target) {
				if (!get.tag(card, "damage")) return;
				const n1 = player.countCards("h"), n2 = target.countCards("h");
				if (n1 == n2) return 1.25;
				if (Math.abs(n1 - n2) >= target.hp) return 0.75;
			},
		},
	},
},
// === 上照 ===
zishu_shangzhao: {
	trigger: { global: "loseAfter" },
	forced: true,
	filter(event, player) {
		const loser = event.player;
		const seat1 = game.players.find(p => p.getSeatNum() === 1);
		if (loser !== player && loser !== seat1) return false;
		const evt = event.getl(loser);
		if (!evt?.es?.length) return false;
		if (player.hasSkill("zishu_shangzhao_used")) return false;
		return true;
	},
	async content(event, trigger, player) {
		player.addTempSkill("zishu_shangzhao_used", "roundStart");
		const loser = trigger.player;
		const seat1 = game.players.find(p => p.getSeatNum() === 1);
		const currentTurn = _status.currentPhase;
		const otherParty = loser === player ? seat1 : player;
		if (!otherParty?.isIn() || !currentTurn?.isIn()) return;
		if (!otherParty.countCards("h")) return;
		otherParty.when({ global: "phaseJieshuBegin" })
			.filter(evt => evt.player === currentTurn)
			.step(async (event, trigger, player) => {
				if (!player.countCards("h") || !loser.isIn()) return;
				const { bool, cards } = await player.chooseCard("h", true, "将一张手牌当【无中生有】对" + get.translation(loser) + "使用")
					.set("ai", card => {
						const player2 = _status.event.player;
						return get.attitude(player2, loser) > 0 ? -get.value(card) : get.value(card);
					})
					.forResult();
				if (!bool || !cards?.length) return;
				player.storage.zishu_shangzhao_noRespond = player.countCards("h") > loser.countCards("h");
				await player.useCard({ name: "wuzhong" }, cards, loser, "zishu_shangzhao");
				delete player.storage.zishu_shangzhao_noRespond;
			});
	},
	subSkill: {
		used: { charlotte: true },
		norespond: {
			charlotte: true,
			trigger: { global: "useCard1" },
			filter(event, player) {
				return event.skill == "zishu_shangzhao" && event.player.storage.zishu_shangzhao_noRespond;
			},
			forced: true,
			popup: false,
			content(event, trigger, player) {
				// useCard1 时 content.useCard 第 0 步已初始化 directHit（content.js:9161-9163），可直接 add；
				// 若把本子技能的时机改到 useCard0/useCardBegin/useCardBefore，要改成先判 Array.isArray。
				for (const target of trigger.targets || []) {
					trigger.directHit.add(target);
				}
				game.log(trigger.card, "不可被响应");
			},
		},
	},
},
// === 时宠 ===
zishu_shichong: {
	audio: 2,
	locked: true,
	forced: true,
	zhuanhuanji: true,
	mark: true,
	marktext: "☯",
	intro: {
		content(storage) {
			return (storage ? "阴：你摸牌时改为摸一张牌" : "阳：你摸牌时改为摸三张牌") + "。";
		},
	},
	trigger: { player: "drawBegin" },
	filter(event, player) {
		return event.num > 0;
	},
	async content(event, trigger, player) {
		trigger.num = player.storage.zishu_shichong ? 1 : 3;
		player.changeZhuanhuanji(event.name);
	},
},
// === 肃齐 ===
zishu_suqi: {
	audio: 2,
	trigger: { player: "damage", source: "damage" },
	filter(event, player) {
		const source = event.source, victim = event.player;
		// 无来源伤害/自伤不发动；任一方没有手牌则拼点不成立（无事发生），不询问
		if (!source || !victim || source == victim || !source.isIn() || !victim.isIn()) return false;
		return source.canCompare(victim);
	},
	check(event, player) {
		// 对另一方怀有敌意时才发动
		const other = event.player == player ? event.source : event.player;
		return get.attitude(player, other) < 0;
	},
	async content(event, trigger, player) {
		const source = trigger.source, victim = trigger.player;
		const go = await source
			.chooseBool("肃齐：是否与" + get.translation(victim) + "拼点？")
			.set("ai", () => get.attitude(get.player(), get.event().sqvictim) < 0)
			.set("sqvictim", victim)
			.forResult();
		if (!go?.bool) {
			// 来源放弃拼点 → 拿来源的一张牌置于牌堆顶或牌堆底
			await lib.skill.zishu_suqi.takeToPile(player, source);
			return;
		}
		const result = await source.chooseToCompare(victim).forResult();
		if (!result.winner) {
			// 平局：双方都没赢，依次拿双方的牌
			await lib.skill.zishu_suqi.takeToPile(player, source);
			if (player.isIn() && victim.isIn()) {
				await lib.skill.zishu_suqi.takeToPile(player, victim);
			}
		} else {
			await lib.skill.zishu_suqi.takeToPile(player, result.winner == source ? victim : source);
		}
	},
	takeToPile: async function (taker, target) {
		if (!taker.isIn() || !target.isIn() || !target.countCards("he")) return;
		const result = await taker
			.choosePlayerCard(target, "he", true)
			.set("prompt", "肃齐：选择" + get.translation(target) + "区域里的一张牌置于牌堆顶或牌堆底")
			// ⚠️ choosePlayerCard 的 ai 由 ai.basic.chooseButton(event.ai) 消费（content.js:7959），
			//    回调参数是 **button 对象**，不是牌本身——要取牌必须 button.link
			//    （直接 get.value(card) 会让 get.info(button) 为 undefined，崩在 get/index.js 的 `get.info(card).ai`）。
			.set("ai", (button) => get.value(button.link))
			.forResult();
		const card = result?.cards?.[0] || result?.links?.[0];
		if (!card) return;
		taker.showCards([card], "肃齐：置于牌堆的牌");
		const pos = await taker
			.chooseControl(["置于牌堆顶", "置于牌堆底"])
			.set("prompt", "肃齐：将此牌置于牌堆顶还是牌堆底？")
			.set("ai", () => "置于牌堆底")
			.forResult();
		// 牌堆两端（$cardsGotoPile game/index.js:1436）：无参=appendChild=底（lastChild），"insert"=插到 firstChild=顶；
		// 摸牌端 get.cards 取 firstChild（get/index.js:3498），get.bottomCards 取 lastChild
		if (pos?.control == "置于牌堆顶") {
			game.cardsGotoPile([card], "insert");
		} else {
			game.cardsGotoPile(card);
		}
		game.log(taker, "将", target, "区域里的一张牌置于了牌堆" + (pos?.control == "置于牌堆顶" ? "顶" : "底"));
	},
},
// === 狭情 ===
zishu_xiaqing: {
	audio: 2,
	trigger: { global: "viewCardsBegin" },
	filter(event, player) {
		if (event.player === player) return false;
		return event.cards?.length > 0;
	},
	check(event, player) {
		if (!event.cards?.length || !player.countCards("h")) return 0;
		const maxV = Math.max(...event.cards.map(c => get.value(c, player)));
		const minH = Math.min(...player.getCards("h").map(c => get.value(c, player)));
		return maxV > minH ? maxV - minH : 0;
	},
	direct: true,
	async content(event, trigger, player) {
		const cards = trigger.cards.slice();
		if (!cards.length) return;
		const handCards = player.getCards("h");
		if (!handCards.length) return;

		const go = await player
			.chooseBool(get.prompt("zishu_xiaqing"), "交换观看的牌")
			.forResult();
		if (!go?.bool) return;

		await player.viewCards("狭情：观看的牌", cards);

		const result = await player
			.chooseToMove("狭情：选择要交换的牌（两侧等量）")
			.set("list", [
				["观看的牌", cards],
				["我的手牌", handCards],
			])
			.set("filterMove", (from, to, moved) => {
				if (typeof to == "number") return false;
				const in0 = c => moved[0].includes(c);
				const in1 = c => moved[1].includes(c);
				if ((in0(from.link) && in0(to.link)) || (in1(from.link) && in1(to.link))) return false;
				return true;
			})
			.set("processAI", function (list) {
				const viewed = list[0][1].slice();
				const hand = list[1][1].slice();
				if (!viewed.length || !hand.length) return [viewed, hand];
				viewed.sort((a, b) => get.value(b) - get.value(a));
				hand.sort((a, b) => get.value(a) - get.value(b));
				const num = Math.min(viewed.length, hand.length);
				const toTake = viewed.slice(0, num);
				const toGive = hand.slice(0, num);
				return [
					viewed.filter(c => !toTake.includes(c)).concat(toGive),
					hand.filter(c => !toGive.includes(c)).concat(toTake),
				];
			})
			.forResult();

		const moved = result?.moved;
		if (!moved?.[0]?.length || !moved?.[1]?.length) return;

		const myTake = moved[1].filter(c => cards.includes(c));
		const myGive = moved[0].filter(c => handCards.includes(c));
		if (!myTake.length || !myGive.length) return;

		await player.gain(myTake, "gain2");
		if (myGive.length) {
			await player.lose(myGive, ui.special).set("getlx", false);
			await game.cardsGotoPile(myGive.slice().reverse(), "insert");
		}

		const cur = _status.currentPhase;
		if (!cur?.isIn()) return;

		const penalty = await cur.chooseControl(
			"弃置一张牌，令" + get.translation(player) + "失去1点体力",
			"交给" + get.translation(player) + "一张牌，令其重置【督粮】"
		).set("ai", function() {
			return get.attitude(cur, player) < 0 ? 0 : 1;
		}).forResult();

		if (penalty.control.includes("弃置")) {
			await cur.chooseToDiscard("he", true);
			await player.loseHp(1);
		} else {
			const giveResult = await cur.chooseCard("he", true, "交给" + get.translation(player) + "一张牌")
				.set("ai", function(card) {
					return -get.value(card, get.player());
				})
				.forResult();
			if (giveResult.bool) {
				await cur.give(giveResult.cards, player);
			}
			lib.skill.zishu_duliang.reset(player);
		}
	},
},
// === 远疆 ===
zishu_yuanjiang: {
	audio: 2,
	trigger: {
		global: ["phaseZhunbeiAfter", "phaseJudgeAfter", "phaseDrawAfter", "phaseUseAfter", "phaseDiscardAfter", "phaseJieshuAfter"],
	},
	filter(event, player) {
		return player.isIn() && !!ui.cardPile?.childNodes?.length && player.storage.zishu_yuanjiang_flag === event;
	},
	check(event, player) {
		// 当前回合角色为敌方时不发动：避免亮出的攻击牌白送其结算机会
		return get.attitude(player, event.player) >= 0;
	},
	async content(event, trigger, player) {
		// 亮出牌堆顶的一张牌（米券/心往同款：进处理区+展示）
		const card = get.cards()[0];
		if (!card) return;
		game.cardsGotoOrdering(card);
		player.showCards([card], "远疆：亮出牌堆顶的一张牌");
		const current = trigger.player;
		let used = false;
		// 亮出的牌须能合法对拥有者使用：闪/无懈等无 enable 定义的响应牌、无法指定拥有者的牌（如装备牌）直接跳过询问
		if (current && current.isIn() && lib.filter.cardEnabled(card, current, "forceEnable") && current.canUse(card, player)) {
			const go = await current
				.chooseBool("远疆：是否将亮出的牌对" + get.translation(player) + "使用？")
				.set("ai", () => {
					// 队友：仅当此牌对拥有者有正收益才使用，否则放弃让其获得；敌方：能造成负收益则使用
					const evt = get.event();
					const eff = get.effect(evt.yxowner, evt.yxcard, get.player(), get.player());
					return get.attitude(get.player(), evt.yxowner) > 0 ? eff > 0 : eff < 0;
				})
				.set("yxowner", player)
				.set("yxcard", card)
				.forResult();
			if (go?.bool) {
				await current.useCard(card, player);
				used = true;
			}
		}
		if (!used) {
			await player.gain(card, "gain2");
		}
	},
	group: ["zishu_yuanjiang_record"],
	onremove(player) {
		delete player.storage.zishu_yuanjiang_flag;
	},
	subSkill: {
		record: {
			// 口径：本阶段内失去过手牌即记录（摸回不影响）；flag 记录所属阶段事件，供该阶段结束时比对
			name: "远疆",
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "loseAfter", global: "loseAsyncAfter" },
			filter(event, player) {
				if (event.name == "loseAsync") {
					const evt = event.getl ? event.getl(player) : null;
					return !!(evt && evt.hs && evt.hs.length);
				}
				return !!event.getl?.(player)?.hs?.length;
			},
			content(event, trigger, player) {
				const names = ["phaseZhunbei", "phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"];
				for (let cur = trigger.parent; cur; cur = cur.parent) {
					if (names.includes(cur.name)) {
						player.storage.zishu_yuanjiang_flag = cur;
						return;
					}
				}
			},
		},
	},
},
// === 玉伞 ===
zishu_yusan: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "useCardAfter" },
	filter(event, player) {
		return get.type2(event.card) == "trick";
	},
	mark: true,
	marktext: "伞",
	init(player) {
		setTimeout(() => {
			if (player.marks?.zishu_yusan) {
				player.unmarkSkill("zishu_yusan");
			}
		}, 0);
	},
	intro: {
		mark(dialog, storage, player) {
			const cards = zishu_yusan_getCards(player);
			dialog.addText("你使用下张锦囊牌后可获得的牌");
			if (cards.length) {
				dialog.addSmall(cards);
			} else {
				dialog.addText("（暂无）");
			}
		},
	},
	async content(event, trigger, player) {
		const count = player.countAllHistory("useCard", (evt) => get.type2(evt.card) == "trick");
		if (count % 2 === 1) {
			player.storage.zishu_yusan_last = trigger;
			player.markSkill("zishu_yusan");
			return;
		}
		const gains = lib.zishu_yusan_getCards(player);
		player.storage.zishu_yusan_last = trigger;
		player.unmarkSkill("zishu_yusan");
		if (gains.length) {
			player.logSkill("zishu_yusan");
			await player.gain(gains, "gain2");
		}
	},
},
// === 织连 ===
zishu_zhilian: {
	audio: 2,
	comboSkill: true,
	mark: true,
	marktext: "织",
	intro: {
		content: (storage, player) => {
			const data = player.storage.zishu_zhilian_data;
			if (!data) return "连招未开始";
			const suits = data.suits.map(s => get.translation(s)).join("、");
			return `进度 ${data.suits.length}/4${suits.length ? " · " + suits : ""}`;
		},
	},
	trigger: { player: "useCardAfter" },
	forced: true,
	popup: false,
	priority: 20,
	filter(event, player) {
		const data = player.storage.zishu_zhilian_data;
		if (data && data.suits.length >= 4) return false;
		return true;
	},
	async content(event, trigger, player) {
		if (!player.storage.zishu_zhilian_data)
			player.storage.zishu_zhilian_data = { suits: [] };
		const data = player.storage.zishu_zhilian_data;
		const suit = get.suit(trigger.card);
		if (suit === "none" || suit === "unsure") return;
		if (!data.suits.includes(suit)) {
			data.suits.push(suit);
			if (data.suits.length >= 4)
				trigger.zishu_zhilian_complete = true;
		} else {
			data.suits = data.suits.filter(s => s !== suit);
			const result = await player
				.chooseCard(
					"织连：连招中断，是否重铸两张牌以继续？",
					2, "he",
					(card) => {
						if (!player.canRecast(card)) return false;
						if (ui.selected.cards.length && get.type(card) !== get.type(ui.selected.cards[0]))
							return false;
						return true;
					}
				)
				// 过滤依赖已选牌，关缓存（否则按首次检查结果缓存，同类/异类判断失效）
				.set("complexCard", true)
				.set("ai", card => 6 - get.value(card))
				.forResult();
			if (result.bool) {
				await player.recast(result.cards);
				for (const card of result.cards) {
					const s = get.suit(card);
					if (s !== "none" && s !== "unsure" && !data.suits.includes(s))
						data.suits.push(s);
				}
				if (data.suits.length >= 4)
					trigger.zishu_zhilian_complete = true;
			} else {
				delete player.storage.zishu_zhilian_data;
			}
		}
	},
	group: ["zishu_zhilian_resolve", "zishu_zhilian_clear"],
},
zishu_zhilian_clear: {
	charlotte: true,
	trigger: { player: "phaseUseAfter" },
	forced: true,
	popup: false,
	filter(event, player) {
		return !!player.storage.zishu_zhilian_data;
	},
	content(event, trigger, player) {
		delete player.storage.zishu_zhilian_data;
	},
},
zishu_zhilian_resolve: {
	charlotte: true,
	trigger: { player: "useCardAfter" },
	forced: true,
	popup: false,
	priority: 10,
	filter(event) {
		return !!event.zishu_zhilian_complete;
	},
	async content(event, trigger, player) {
		const result = await player
			.chooseTarget("织连：连招完成！令一名角色回复1点体力")
			.set("ai", target => get.recoverEffect(target, player, player))
			.forResult();
		if (result.bool) {
			await result.targets[0].recover();
		}
		delete player.storage.zishu_zhilian_data;
	},
},


	// ==================== 1. 胡奋（zishu_hufen）====================
	zishu_cuipan: {
		audio: 2,
		xushiSkill: true,
		mark: true,
		marktext: "蓄",
		intro: {
			name: "蓄势·摧叛",
			content(storage, player) {
				if (!player?.storage?.zishu_cuipan_used) return "未发动（可发动）";
				if (player.storage.zishu_cuipan_used_turn === game.phaseNumber) {
					return "已发动（本回合已发动过，不可主动重置）";
				}
				return "已发动（出牌阶段可弃置三张牌重置）";
			},
		},
		enable: "phaseUse",
		filter(event, player) {
			if (player.storage.zishu_cuipan_used) return false;
			return game.hasPlayer((c) => c != player && c.isIn() && c.countCards("h") > 0);
		},
		async content(event, trigger, player) {
			player.storage.zishu_cuipan_used = true;
			player.storage.zishu_cuipan_used_turn = game.phaseNumber;
			player.markSkill("zishu_cuipan");
			const maxTargets = Math.min(3, game.countPlayer((c) => c != player && c.isIn() && c.countCards("h") > 0));
			if (!maxTargets) return;
			const res = await player
				.chooseTarget([1, maxTargets], "摧叛：选择1至3名有手牌的其他角色（目标数+每目标展示数=4）", (card, me, t) => t != me && t.isIn() && t.countCards("h") > 0)
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			if (!res?.bool || !res.targets?.length) return;
			const targets = res.targets.sortBySeat(player);
			const showNum = Math.max(1, 4 - targets.length);
			const shaCandidates = [];
			for (const target of targets) {
				if (!player.isIn() || !target.isIn() || !target.countCards("h")) continue;
				const cnt = Math.min(showNum, target.countCards("h"));
				const pick = await player
					.choosePlayerCard(target, "h", cnt, true, `摧叛：展示${get.translation(target)}${cnt}张手牌`)
					.set("ai", (button) => get.value(button.link, target))
					.forResult();
				const shown = pick?.cards || [];
				if (!shown.length) continue;
				await player.showCards(shown, `${get.translation(player)}【摧叛】：展示了${get.translation(target)}的手牌`);
				for (const c of shown) {
					if (get.name(c) == "sha") shaCandidates.push(c);
				}
				const suits = new Set(shown.map((c) => get.suit(c)));
				const suitText = [...suits].map((s) => get.translation(s)).join("/");
				const disc = await player
					.chooseToDiscard({
						position: "h",
						filterCard: (c) => suits.has(get.suit(c)),
						prompt: `摧叛：弃置一张${suitText}手牌，对${get.translation(target)}造成1点火焰伤害`,
					})
					.set("ai", (c) => (get.attitude(player, target) < 0 ? 7 - get.value(c) : 0))
					.forResult();
				if (disc?.bool) {
					if (disc.cards?.length) {
						for (const c of disc.cards) {
							if (get.name(c) == "sha") shaCandidates.push(c);
						}
					}
					await target.damage(player, "fire", 1);
				}
			}
			for (const card of shaCandidates.unique()) {
				if (!player.isIn()) break;
				const pos = get.position(card, true);
				if (pos != "h" && pos != "d" && pos != "o") continue;
				if (!player.hasUseTarget(card, null, false)) continue;
				await player.chooseUseTarget({
					card,
					cards: [card],
					addCount: false,
					prompt: `摧叛：是否使用【${get.translation(card)}】？`,
				});
			}
		},
		group: ["zishu_cuipan_wash", "zishu_cuipan_xushi"],
		subSkill: {
			wash: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { global: "washCard" },
				filter(event, player) {
					return !!player.storage.zishu_cuipan_used;
				},
				async content(event, trigger, player) {
					player.storage.zishu_cuipan_used = false;
					delete player.storage.zishu_cuipan_used_turn;
					player.markSkill("zishu_cuipan");
					game.log(player, "因牌堆切洗重置了【摧叛】");
				},
			},
			xushi: {
				enable: "phaseUse",
				filter(event, player) {
					return (
						!!player.storage.zishu_cuipan_used &&
						player.storage.zishu_cuipan_used_turn !== game.phaseNumber &&
						player.countCards("he") >= 3
					);
				},
				filterCard: true,
				selectCard: 3,
				position: "he",
				discard: true,
				prompt: "蓄势：弃置三张牌，重置【摧叛】的已发动次数",
				async content(event, trigger, player) {
					player.storage.zishu_cuipan_used = false;
					player.markSkill("zishu_cuipan");
					game.log(player, "弃置三张牌，重置了【摧叛】");
				},
				ai: {
					order: 3,
					result: { player: 0 },
				},
			},
		},
		onremove(player) {
			delete player.storage.zishu_cuipan_used;
			delete player.storage.zishu_cuipan_used_turn;
		},
		ai: {
			order: 4,
			result: { player: 1 },
		},
	},
	zishu_guixing: {
		audio: 2,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			return player.countCards("he", (c) => get.type(c) == "equip") > 0 && game.hasPlayer((c) => c != player && c.isIn());
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseCardTarget({
					prompt: get.prompt2("zishu_guixing"),
					position: "he",
					filterCard: (card) => get.type(card) == "equip",
					filterTarget: (card, me, target) => target != me && target.isIn() && target.hasEmptySlot(get.subtype(card)),
					ai1: (card) => 6 - get.value(card),
					ai2: (target) => get.attitude(player, target),
				})
				.forResult();
			event.result = res?.bool ? { bool: true, cards: res.cards, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const card = event.cards?.[0];
			const target = event.targets?.[0];
			if (!card || !target?.isIn()) return;
			await player.lose(card, ui.special);
			await target.equip(card);
			await player.draw(2);
			target.storage.zishu_guixing_watch = { owner: player, card };
			target.addTempSkill("zishu_guixing_watch", "roundEnd");
			game.log(player, "将", card, "置入了", target, "的装备区，本轮其触发装备效果后视为为", player, "蓄势");
		},
		subSkill: {
			watch: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { global: "useSkillAfter" },
				filter(event, player) {
					const w = player.storage.zishu_guixing_watch;
					if (!w?.owner?.isIn() || !w.card) return false;
					if (event.player != player) return false;
					const info = get.info(w.card);
					const eqSkills = Array.isArray(info?.skills) ? info.skills : [];
					return event.skill == w.card.name || event.skill == `${w.card.name}_skill` || eqSkills.includes(event.skill);
				},
				async content(event, trigger, player) {
					const w = player.storage.zishu_guixing_watch;
					const owner = w?.owner;
					if (!owner?.isIn()) return;
					// 通用蓄势动作：扫描拥有者全部可重置的蓄势技（已发动次数>0且本回合未发动过）
					const resettable = owner
						.getSkills(null, false, false)
						.filter((sid) => {
							const info = get.info(sid);
							return info?.xushiSkill && owner.storage[sid + "_used"] && owner.storage[sid + "_used_turn"] !== game.phaseNumber;
						})
						.unique();
					if (!resettable.length) return;
					let picked = resettable[0];
					if (resettable.length > 1) {
						const controls = resettable.map((sid) => get.translation(sid));
						const res = await owner
							.chooseControl(controls)
							.set("prompt", "贵幸：选择一个蓄势技重置其已发动次数")
							.set("ai", () => controls[0])
							.forResult();
						const idx = controls.indexOf(res?.control);
						picked = idx >= 0 ? resettable[idx] : resettable[0];
					}
					owner.storage[picked + "_used"] = false;
					delete owner.storage[picked + "_used_turn"];
					owner.markSkill(picked);
					game.log(player, "触发了装备效果，为", owner, "蓄势，重置了", `【${get.translation(picked)}】`);
				},
				onremove(player) {
					delete player.storage.zishu_guixing_watch;
				},
			},
		},
	},

	// ==================== 2. 曹奂（zishu_caohuan）====================
	zishu_luoquan: {
		audio: 2,
		forced: true,
		trigger: { player: "phaseZhunbeiBegin" },
		async content(event, trigger, player) {
			const phaseEvt = trigger.getParent("phase", true);
			if (!phaseEvt?.phaseList?.length) return;
			const mainPhases = ["phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard"];
			const mainSlots = [];
			const baseOrder = [];
			for (let i = 0; i < phaseEvt.phaseList.length; i++) {
				const phName = phaseEvt.phaseList[i].split("|")[0];
				if (mainPhases.includes(phName)) {
					mainSlots.push(i);
					baseOrder.push(phName);
				}
			}
			if (mainSlots.length < 2) return;
			const others = game.filterPlayer((c) => c != player && c.isIn()).sortBySeat(player);
			for (const other of others) {
				if (!other.isIn()) continue;
				const choice = await other
					.chooseControl(["前移", "后移", "不调整"])
					.set("prompt", `落权：是否将${get.translation(player)}的一个主要阶段前移或后移一位？（仅限判定至弃牌阶段内）`)
					.set("ai", () => (get.attitude(other, player) < 0 ? "后移" : "不调整"))
					.forResult();
				if (!choice?.control || choice.control == "不调整") continue;
				const dir = choice.control == "前移" ? -1 : 1;
				const movable = [];
				for (let k = 0; k < mainSlots.length; k++) {
					const nk = k + dir;
					if (nk >= 0 && nk < mainSlots.length) {
						movable.push({ k, nk, name: phaseEvt.phaseList[mainSlots[k]].split("|")[0] });
					}
				}
				if (!movable.length) continue;
				const labels = movable.map((m) => get.translation(m.name));
				const pickPhase = await other
					.chooseControl(labels)
					.set("prompt", `落权：选择要${choice.control}的主要阶段`)
					.set("ai", () => (labels.includes(get.translation("phaseUse")) ? get.translation("phaseUse") : labels[0]))
					.forResult();
				const picked = movable[labels.indexOf(pickPhase?.control)];
				if (!picked) continue;
				const iA = mainSlots[picked.k];
				const iB = mainSlots[picked.nk];
				const tmp = phaseEvt.phaseList[iA];
				phaseEvt.phaseList[iA] = phaseEvt.phaseList[iB];
				phaseEvt.phaseList[iB] = tmp;
			}
			const blocked = [];
			for (let k = 0; k < mainSlots.length; k++) {
				const curName = phaseEvt.phaseList[mainSlots[k]].split("|")[0];
				if (curName != baseOrder[k]) blocked.push(curName);
			}
			player.storage.zishu_shisheng_blocked = blocked;
			player.storage.zishu_shisheng_skipped = false;
			for (let i = 0; i < blocked.length; i++) {
				if (!player.isIn() || player.countCards("he") <= 0) break;
				const recast = await player
					.chooseCard("he", 1, true, `落权：重铸一张牌（${i + 1}/${blocked.length}）`)
					.set("ai", (c) => 5 - get.value(c))
					.forResult();
				if (recast?.cards?.length) {
					await player.recast(recast.cards);
				}
			}
		},
	},
	zishu_shisheng: {
		audio: 2,
		forced: true,
		trigger: { player: "phaseBegin" },
		filter(event, player) {
			return !!player.storage.zishu_shisheng_has_tianming;
		},
		async content(event, trigger, player) {
			player.storage.zishu_shisheng_has_tianming = false;
			if (player.hasSkill("tianming")) {
				await player.removeSkill("tianming");
				game.log(player, "失去了", "【天命】");
			}
		},
		group: ["zishu_shisheng_block", "zishu_shisheng_gain"],
		subSkill: {
			block: {
				forced: true,
				trigger: { player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"] },
				filter(event, player) {
					const blocked = player.storage.zishu_shisheng_blocked;
					return Array.isArray(blocked) && blocked.includes(event.name);
				},
				async content(event, trigger, player) {
					trigger.cancel();
					player.storage.zishu_shisheng_skipped = true;
					game.log(player, "因【失声】不能执行非额定顺序的", `#y${get.translation(trigger.name)}`);
				},
			},
			gain: {
				forced: true,
				trigger: { player: "phaseEnd" },
				filter(event, player) {
					return !!player.storage.zishu_shisheng_skipped;
				},
				async content(event, trigger, player) {
					player.storage.zishu_shisheng_blocked = [];
					player.storage.zishu_shisheng_skipped = false;
					player.storage.zishu_shisheng_has_tianming = true;
					await player.addSkillLog("tianming");
				},
			},
		},
		onremove(player) {
			delete player.storage.zishu_shisheng_has_tianming;
			delete player.storage.zishu_shisheng_blocked;
			delete player.storage.zishu_shisheng_skipped;
		},
	},

	// ==================== 3. 李儒（zishu_liru）====================
	zishu_lirong: {
		audio: 2,
		forced: true,
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			if (!player.isIn()) return false;
			const lost = player.getHistory("lose", (evt) => evt.cards2?.length > 0).length > 0;
			return lost && get.discarded().filterInD("d").length > 0;
		},
		async content(event, trigger, player) {
			const cards = get.discarded().filterInD("d");
			if (!cards.length) return;
			await game.cardsGotoSpecial(cards);
			game.log(cards, "被移出了游戏");
		},
	},
	zishu_juece: {
		audio: 2,
		round: 1,
		trigger: { player: "phaseJieshuBegin" },
		filter(event, player) {
			if (ui.cardPile.childNodes.length <= 0) return false;
			const turnDisc = new Set(get.discarded().filterInD("d"));
			return Array.from(ui.discardPile.childNodes).some((c) => !turnDisc.has(c));
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_juece"))
				.set("ai", () => player.hp > 1)
				.forResult();
		},
		async content(event, trigger, player) {
			const pile = Array.from(ui.cardPile.childNodes);
			const turnDisc = new Set(get.discarded().filterInD("d"));
			const oldDisc = Array.from(ui.discardPile.childNodes).filter((c) => !turnDisc.has(c));
			if (!pile.length || !oldDisc.length) return;
			for (const c of pile) ui.discardPile.appendChild(c);
			for (const c of oldDisc) ui.cardPile.appendChild(c);
			game.updateRoundNumber();
			game.log(player, "交换了牌堆与除本回合弃牌堆外的弃牌堆，将在本回合结束后执行一个额外回合");
			player.insertPhase();
		},
	},
	zishu_piguo: {
		audio: 2,
		enable: "phaseUse",
		round: 1,
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn());
		},
		async content(event, trigger, player) {
			const startRes = await player
				.chooseTarget("圮国：选择一名其他角色作为【焚城】的起始目标", (card, me, t) => t != me && t.isIn())
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			const startTarget = startRes?.targets?.[0];
			if (!startTarget?.isIn()) return;
			// 预演开始：记录所有存活角色的体力值
			const hpSnap = new Map(game.filterPlayer((c) => c.isIn()).map((c) => [c, c.hp]));
			const targets = game.filterPlayer((c) => c != player && c.isIn()).sortBySeat(startTarget);
			const discarders = [];
			let num = 1;
			for (const target of targets) {
				if (!target.isIn()) continue;
				player.line(target, "fire");
				const res = await target
					.chooseToDiscard("he", `焚城：弃置至少${get.cnNumber(num)}张牌，或受到2点火焰伤害`, [num, Infinity], "allowChooseAll")
					.set("num", num)
					.set("res", get.damageEffect(target, player, target, "fire"))
					.set("ai", (card) => {
						if (ui.selected.cards.length >= get.event().num) return -1;
						if (get.player().hasSkillTag("nofire")) return -1;
						if (get.event().res >= 0) return 6 - get.value(card);
						if (get.type(card) != "basic") return 10 - get.value(card);
						return 8 - get.value(card);
					})
					.forResult();
				if (!res?.bool) {
					await target.damage(player, 2, "fire");
					num = 1;
				} else {
					discarders.push({ target, count: res.cards.length });
					num = res.cards.length + 1;
				}
			}
			// 预演结束：将所有存活角色的体力值调整至各自记录值
			for (const [p, oldHp] of hpSnap.entries()) {
				if (!p.isIn()) continue;
				const diff = oldHp - p.hp;
				if (diff > 0) {
					await p.recover(diff);
				} else if (diff < 0) {
					await p.loseHp(-diff);
				}
			}
			// 结算后：弃牌角色获得等量张临时【趁火打劫】（无花色、无点数，进入弃牌堆即销毁）
			for (const { target, count } of discarders) {
				if (!target.isIn() || count <= 0) continue;
				const gained = [];
				for (let i = 0; i < count; i++) {
					const card = game.createCard2("chenghuodajie", "", 0);
					card.destroyed = "discardPile";
					gained.push(card);
				}
				await target.gain(gained, "gain2");
			}
		},
		mod: {
			targetEnabled(card, player, target) {
				if (card?.name == "chenghuodajie") return false;
				return "unchanged";
			},
		},
		ai: {
			order: 3,
			result: { player: 1 },
		},
	},

	// ==================== 4. 陈震（zishu_chenzhen）====================
	zishu_xiemeng: {
		audio: 2,
		round: 1,
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			return event.player != player && event.player.isIn() && player.canCompare(event.player);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt("zishu_xiemeng", trigger.player), "与其拼点：赢者获得【歇盟】或视为对所有拥有【歇盟】的角色使用【五谷丰登】，输者获得拼点牌")
				.set("ai", () => get.attitude(player, trigger.player) >= 0)
				.forResult();
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const comp = await player.chooseToCompare(target).forResult();
			if (!comp) return;
			const pCards = [comp.player, comp.target].filter((c) => c && get.position(c, true) == "d");
			const winner = comp.winner;
			const loser = winner == player ? target : winner == target ? player : null;
			if (winner?.isIn()) {
				const owners = game.filterPlayer((c) => c.isIn() && c.hasSkill("zishu_xiemeng"));
				const choices = [];
				if (!winner.hasSkill("zishu_xiemeng")) choices.push("获得【歇盟】");
				if (owners.length) choices.push("对所有拥有【歇盟】的角色使用【五谷丰登】");
				if (choices.length) {
					let pick = { control: choices[0] };
					if (choices.length > 1) {
						pick = await winner
							.chooseControl(choices)
							.set("prompt", "歇盟：选择一项")
							.set("ai", () => choices[0])
							.forResult();
					}
					if (pick?.control == "获得【歇盟】") {
						await winner.addSkillLog("zishu_xiemeng");
					} else if (owners.length) {
						await winner.useCard({ name: "wugu", isCard: true }, [], owners, false);
					}
				}
			}
			if (loser?.isIn() && pCards.length) {
				await loser.gain(pCards, "gain2");
			}
		},
	},

	// ==================== 5. 张杨（zishu_zhangyang）====================
	zishu_huiji: {
		audio: 2,
		trigger: { global: "roundStart" },
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn());
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_huiji"), (card, me, t) => t != me && t.isIn())
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			const p1 = await player
				.chooseControl(["自己", "对方"])
				.set("prompt", `互忌：选择令谁本轮使用【杀】次数上限+1`)
				.set("ai", () => "自己")
				.forResult();
			const p2 = await target
				.chooseControl(["自己", "对方"])
				.set("prompt", `互忌：选择令谁本轮使用【杀】次数上限+1`)
				.set("ai", () => "自己")
				.forResult();
			let addMe = 0, addOther = 0;
			if (p1?.control == "自己") addMe++; else addOther++;
			if (p2?.control == "自己") addOther++; else addMe++;
			if (addMe) {
				player.storage.zishu_huiji_add = (player.storage.zishu_huiji_add || 0) + addMe;
				player.addTempSkill("zishu_huiji_sha", "roundEnd");
				player.markSkill("zishu_huiji_sha");
			}
			if (addOther) {
				target.storage.zishu_huiji_add = (target.storage.zishu_huiji_add || 0) + addOther;
				target.addTempSkill("zishu_huiji_sha", "roundEnd");
				target.markSkill("zishu_huiji_sha");
			}
			if (addMe > addOther) {
				player.storage.zishu_huiji_ban = target;
				player.addTempSkill("zishu_huiji_noresp", "roundEnd");
				player.markSkill("zishu_huiji_noresp");
			} else if (addOther > addMe) {
				target.storage.zishu_huiji_ban = player;
				target.addTempSkill("zishu_huiji_noresp", "roundEnd");
				target.markSkill("zishu_huiji_noresp");
			}
		},
		subSkill: {
			sha: {
				charlotte: true,
				mark: true,
				marktext: "杀",
				intro: {
					name: "互忌",
					markcount(storage, player) {
						return player.storage.zishu_huiji_add || 0;
					},
					content(storage, player) {
						return `本轮使用【杀】次数上限+${player.storage.zishu_huiji_add || 0}`;
					},
				},
				mod: {
					cardUsable(card, player, num) {
						if (get.name(card, player) == "sha") return num + (player.storage.zishu_huiji_add || 0);
					},
				},
				onremove(player) {
					delete player.storage.zishu_huiji_add;
				},
			},
			noresp: {
				charlotte: true,
				mark: true,
				marktext: "忌",
				intro: {
					name: "互忌",
					content(storage, player) {
						const ban = player.storage.zishu_huiji_ban;
						return ban ? `本轮不能响应${get.translation(ban)}使用的牌` : "本轮不能响应对方使用的牌";
					},
				},
				forced: true,
				trigger: { global: "useCardToTargeted" },
				filter(event, player) {
					return event.player == player.storage.zishu_huiji_ban && event.target == player;
				},
				async content(event, trigger) {
					trigger.getParent().directHit.add(trigger.target);
				},
				onremove(player) {
					delete player.storage.zishu_huiji_ban;
				},
			},
		},
	},
	zishu_yangan: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		async content(event, trigger, player) {
			const players = game.filterPlayer((c) => c.isIn()).sortBySeat(player);
			const cards = get.cards(players.length);
			await game.cardsGotoOrdering(cards);
			const picks = new Map();
			for (const p of players) {
				const res = await p
					.chooseCardButton(cards, true, "佯安【五谷丰登】：选择一张牌（多人选同一张则归使用者）")
					.set("ai", (b) => get.value(b.link, p))
					.forResult();
				const c = res?.links?.[0] || cards[0];
				picks.set(p, c);
			}
			const countMap = new Map();
			for (const c of picks.values()) countMap.set(c, (countMap.get(c) || 0) + 1);
			const toMe = [];
			for (const [c, cnt] of countMap.entries()) {
				if (cnt > 1) toMe.push(c);
			}
			if (toMe.length && player.isIn()) {
				await player.gain(toMe, "gain2");
			}
			for (const [p, c] of picks.entries()) {
				if (!p.isIn()) continue;
				if (countMap.get(c) == 1) {
					await p.gain([c], "gain2");
				}
			}
			const leftovers = cards.filter((c) => get.position(c, true) == "o");
			if (leftovers.length) await game.cardsDiscard(leftovers);
			for (const [p, c] of picks.entries()) {
				if (!p.isIn()) continue;
				const x = countMap.get(c) || 0;
				if (x > 0 && p.countCards("he") > 0) {
					await p.chooseToDiscard("he", Math.min(x, p.countCards("he")), true, `佯安：弃置${Math.min(x, p.countCards("he"))}张牌`);
				}
			}
		},
		ai: {
			order: 3,
			result: { player: 1 },
		},
	},

	// ==================== 6. 高堂隆（zishu_gaotanglong）====================
	zishu_feigong: {
		audio: 2,
		mark: true,
		marktext: "匪",
		intro: {
			name: "匪躬",
			markcount(s, p) {
				return p.storage.zishu_feigong_num ?? 2;
			},
			content(s, p) {
				return `当前剩余${get.cnNumber(p.storage.zishu_feigong_num ?? 2)}次`;
			},
		},
		init(player) {
			if (player.storage.zishu_feigong_num == null) player.storage.zishu_feigong_num = 2;
		},
		trigger: { global: "damageEnd" },
		filter(event, player) {
			return event.player != player && player.isIn() && (player.storage.zishu_feigong_num ?? 2) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_feigong"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			// 发动时减少1次并转移至【睹邪】
			player.storage.zishu_feigong_num = Math.max(0, (player.storage.zishu_feigong_num ?? 2) - 1);
			player.storage.zishu_duxie_num = (player.storage.zishu_duxie_num ?? 2) + 1;
			player.markSkill("zishu_feigong");
			player.markSkill("zishu_duxie");
			await player.draw(2);
			if (!player.isIn()) return;
			const canLoseMore = (player.storage.zishu_feigong_num ?? 0) > 0;
			const choices = [];
			if (player.countCards("he") > 0) choices.push("将一张牌置于牌堆一端");
			if (canLoseMore) choices.push("失去1点“匪躬”次数与1点体力");
			if (!choices.length) return;
			let pick = choices[0];
			if (choices.length > 1) {
				const res = await player
					.chooseControl(choices)
					.set("prompt", "匪躬：选择一项")
					.set("ai", () => choices[0])
					.forResult();
				pick = res?.control || choices[0];
			}
			if (pick == "将一张牌置于牌堆一端") {
				const c = await player
					.chooseCard("he", 1, true, "匪躬：选择一张牌置于牌堆顶或牌堆底")
					.set("ai", (card) => 5 - get.value(card))
					.forResult();
				if (c?.cards?.length) {
					const pos = await player
						.chooseControl(["牌堆顶", "牌堆底"])
						.set("prompt", "匪躬：置于牌堆哪一端？")
						.set("ai", () => "牌堆顶")
						.forResult();
					await player.lose(c.cards, ui.cardPile, pos?.control == "牌堆顶" ? "insert" : undefined);
				}
			} else {
				player.storage.zishu_feigong_num = Math.max(0, (player.storage.zishu_feigong_num ?? 0) - 1);
				player.storage.zishu_duxie_num = (player.storage.zishu_duxie_num ?? 2) + 1;
				player.markSkill("zishu_feigong");
				player.markSkill("zishu_duxie");
				await player.loseHp(1);
			}
		},
	},
	zishu_duxie: {
		audio: 2,
		mark: true,
		marktext: "邪",
		intro: {
			name: "睹邪",
			markcount(s, p) {
				return p.storage.zishu_duxie_num ?? 2;
			},
			content(s, p) {
				return `当前剩余${get.cnNumber(p.storage.zishu_duxie_num ?? 2)}次`;
			},
		},
		init(player) {
			if (player.storage.zishu_duxie_num == null) player.storage.zishu_duxie_num = 2;
		},
		enable: "chooseToUse",
		filter(event, player) {
			if (!player.isIn() || (player.storage.zishu_duxie_num ?? 2) <= 0) return false;
			if (event.type == "wuxie") return false;
			if (ui.cardPile.childNodes.length <= 0) return false;
			return lib.inpile.some((n) => {
				const t = get.type(n);
				return t != "trick" && t != "delay" && event.filterCard?.(get.autoViewAs({ name: n, isCard: true }, "unsure"), player, event);
			});
		},
		hiddenCard(player, name) {
			if ((player.storage.zishu_duxie_num ?? 2) <= 0) return false;
			const t = get.type(name);
			return t == "basic" || t == "equip";
		},
		filterCard: () => false,
		selectCard: -1,
		filterOk: () => true,
		viewAs(cards, player) {
			const evt = get.event();
			const f = evt._backup?.filterCard || evt.filterCard;
			for (const n of ["shan", "tao", "jiu", "sha"]) {
				if (f?.(get.autoViewAs({ name: n, isCard: true }, "unsure"), player, evt)) {
					return { name: n, isCard: true };
				}
			}
			for (const n of lib.inpile) {
				const t = get.type(n);
				if (t != "trick" && t != "delay" && f?.(get.autoViewAs({ name: n, isCard: true }, "unsure"), player, evt)) {
					return { name: n, isCard: true };
				}
			}
			return null;
		},
		prompt: "睹邪：观看牌堆底的四张牌（发动后减少1次并转移至【匪躬】）",
		log: false,
		async precontent(event, trigger, player) {
			player.logSkill("zishu_duxie");
			const chooseEvt = event.getParent("chooseToUse");
			// 发动时减少1次并转移至【匪躬】
			player.storage.zishu_duxie_num = Math.max(0, (player.storage.zishu_duxie_num ?? 2) - 1);
			player.storage.zishu_feigong_num = (player.storage.zishu_feigong_num ?? 2) + 1;
			player.markSkill("zishu_duxie");
			player.markSkill("zishu_feigong");
			player.syncStorage("zishu_duxie_num");
			player.syncStorage("zishu_feigong_num");
			const cards = get.bottomCards(4);
			if (!cards.length) {
				event.result.cancel = true;
				return;
			}
			await player.viewCards("睹邪：牌堆底四张牌", cards);
			const f = chooseEvt?._backup?.filterCard || chooseEvt?.filterCard;
			const usable = cards.filter((c) => {
				const t = get.type(c);
				return t != "trick" && t != "delay" && (!f || f(c, player, chooseEvt));
			});
			let pick = "翻面并失去所有“睹邪”次数";
			if (usable.length > 0) {
				const res = await player
					.chooseControl(["翻面并失去所有“睹邪”次数", "使用其中所需牌"])
					.set("prompt", "睹邪：请选择一项")
					.set("ai", () => "使用其中所需牌")
					.forResult();
				pick = res?.control || "使用其中所需牌";
			}
			if (pick == "翻面并失去所有“睹邪”次数") {
				const lost = player.storage.zishu_duxie_num ?? 0;
				player.storage.zishu_duxie_num = 0;
				player.storage.zishu_feigong_num = (player.storage.zishu_feigong_num ?? 2) + lost;
				player.markSkill("zishu_duxie");
				player.markSkill("zishu_feigong");
				player.syncStorage("zishu_duxie_num");
				player.syncStorage("zishu_feigong_num");
				await game.cardsGotoPile(cards);
				await player.turnOver();
				event.result.cancel = true;
				return;
			}
			let chosen = usable[0];
			if (usable.length > 1) {
				const bRes = await player
					.chooseCardButton(usable, true, "睹邪：选择一张所需牌使用")
					.set("ai", (b) => player.getUseValue(b.link, null, false))
					.forResult();
				if (bRes?.links?.[0]) chosen = bRes.links[0];
			}
			const rest = cards.filter((c) => c != chosen);
			if (rest.length) await game.cardsGotoPile(rest);
			if (chooseEvt?.type == "phase") {
				await player.chooseUseTarget({ card: chosen, cards: [chosen], forced: true });
				event.result.cancel = true;
			} else {
				event.result.card = get.autoViewAs(chosen, [chosen]);
				event.result.cards = [chosen];
			}
		},
		ai: {
			respondShan: true,
			save: true,
			skillTagFilter(player, tag) {
				return (player.storage.zishu_duxie_num ?? 2) > 0;
			},
		},
	},

	// ==================== 7. 辛评（zishu_xinping）====================
	zishu_gouxin: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn() && c.countCards("h") > 0);
		},
		async content(event, trigger, player) {
			const dmgNames = lib.inpile.filter((n) => get.tag({ name: n }, "damage") > 0);
			const list = dmgNames.map((n) => ["", "", n]);
			const resName = await player
				.chooseButton(["构衅：声明一个伤害牌名", [list, "vcard"]], true)
				.set("ai", (b) => (b.link[2] == "sha" ? 3 : 1))
				.forResult();
			const name = resName?.links?.[0]?.[2];
			if (!name) return;
			const resT = await player
				.chooseTarget(`构衅：展示一名角色至多两张手牌（声明：${get.translation(name)}）`, (card, me, t) => t != me && t.isIn() && t.countCards("h") > 0)
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			const target = resT?.targets?.[0];
			if (!target?.isIn()) return;
			const cnt = Math.min(2, target.countCards("h"));
			const resC = await player
				.choosePlayerCard(target, "h", [1, cnt], true, `构衅：展示${get.translation(target)}至多两张手牌`)
				.set("ai", (b) => get.value(b.link))
				.forResult();
			const shown = resC?.cards || [];
			if (!shown.length) return;
			await target.showCards(shown, `${get.translation(player)}发动了【构衅】（声明：${get.translation(name)}）`);
			if (shown.some((c) => c.name == name)) {
				await target.damage(player, 1);
				for (const c of shown) {
					if (!player.isIn()) break;
					if (player.hasUseTarget(c, null, false)) {
						await player.chooseUseTarget({ card: c, cards: [c], addCount: false });
					}
				}
			} else {
				for (const c of shown) {
					if (!target.isIn() || !player.isIn()) break;
					const vcard = { name, isCard: true };
					if (!target.canUse(vcard, player, false, false)) continue;
					const go = await target
						.chooseBool(`构衅：是否将【${get.translation(c)}】当【${get.translation(name)}】对${get.translation(player)}使用？`)
						.set("ai", () => get.attitude(target, player) < 0)
						.forResult();
					if (go?.bool) {
						await target.useCard(vcard, [c], [player], false);
					}
				}
			}
		},
		ai: {
			order: 4,
			result: { player: 1 },
		},
	},
	zishu_zhongjiu: {
		audio: 2,
		trigger: { player: "damageEnd" },
		filter(event, player) {
			return player.getHistory("damage").length == 1 && (event.cards?.length || 0) > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_zhongjiu"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			const cards = (trigger.cards || []).filter((c) => get.position(c, true) == "d" || get.position(c, true) == "o");
			if (!cards.length) return;
			let allToSource = true;
			for (const card of cards) {
				const res = await player
					.chooseTarget(`忠究：将【${get.translation(card)}】交给一名角色`, true, (c, me, t) => t.isIn())
					.set("ai", (t) => (t == trigger.source && get.attitude(player, t) > 0 ? 5 : get.attitude(player, t)))
					.forResult();
				const to = res?.targets?.[0];
				if (to?.isIn()) {
					await to.gain([card], "gain2");
					if (to != trigger.source) allToSource = false;
				} else {
					allToSource = false;
				}
			}
			if (allToSource && trigger.source && player.isIn()) {
				await player.draw(2);
			}
		},
	},

	// ==================== 8. 诸葛靓（zishu_zhugejing）====================
	zishu_jiejian: {
		audio: 2,
		usable: 1,
		enable: "chooseToUse",
		filter(event, player) {
			if (event.type != "wuxie") return false;
			const targetCard = event.info_map?.card || event.respondTo?.[1];
			return !!targetCard && get.tag(targetCard, "damage") > 0;
		},
		hiddenWuxie(player, info) {
			if ((player.getStat("skill").zishu_jiejian || 0) >= 1) return false;
			const targetCard = info?.card || info?._info_map?.card;
			return !!targetCard && get.tag(targetCard, "damage") > 0;
		},
		viewAsFilter(player) {
			if ((player.getStat("skill").zishu_jiejian || 0) >= 1) return false;
			const evt = get.event();
			const targetCard = evt?.info_map?.card || evt?.respondTo?.[1] || evt?.getParent?.()?._info_map?.card;
			return !!targetCard && get.tag(targetCard, "damage") > 0;
		},
		viewAs: { name: "wuxie", isCard: true, storage: { zishu_jiejian: true } },
		filterCard: () => false,
		filterOk: () => true,
		selectCard: -1,
		prompt: "诫渐：视为使用一张抵消伤害牌的【无懈可击】",
		ai: {
			wuxie(target, card, player, viewer) {
				return get.attitude(viewer, target) > 0 && get.tag(card, "damage") > 0 ? 1 : 0;
			},
		},
		group: ["zishu_jiejian_check"],
		subSkill: {
			check: {
				forced: true,
				silent: true,
				trigger: { player: "useCardAfter" },
				filter(event, player) {
					return event.skill == "zishu_jiejian" || event.card?.storage?.zishu_jiejian;
				},
				async content(event, trigger, player) {
					if (trigger._neutralized) {
						player.disableSkill("zishu_jiejian_ban", "zishu_jiejian");
						player.addSkill("zishu_jiejian_unlock");
						game.log(player, "的【诫渐】未生效，失效至弃置【闪】");
					}
				},
			},
		},
	},
	// 独立载体技能（不进 zishu_jiejian.group，避免被 disableSkill 级联禁用；无 mark，失效呈现靠描述自动变灰）
	zishu_jiejian_unlock: {
		charlotte: true,
		forced: true,
		silent: true,
		popup: false,
		trigger: {
			player: ["discardAfter"],
			global: ["loseAsyncAfter"],
		},
		filter(event, player) {
			const cards = event.type == "discard" ? (event.getl?.(player)?.cards2 || event.cards || []) : [];
			return cards.some((c) => get.name(c) == "shan");
		},
		async content(event, trigger, player) {
			player.enableSkill("zishu_jiejian_ban");
			player.removeSkill("zishu_jiejian_unlock");
			game.log(player, "弃置了【闪】，恢复了【诫渐】");
		},
		onremove(player) {
			player.enableSkill("zishu_jiejian_ban");
		},
	},
	zishu_shougeng: {
		audio: 2,
		forced: true,
		trigger: { player: ["phaseDrawBefore", "phaseDiscardBefore"] },
		async content(event, trigger, player) {
			trigger.cancel();
			const limit = player.getHandcardLimit();
			const cur = player.countCards("h");
			if (cur < limit) {
				const need = limit - cur;
				const shanQuota = player.storage.zishu_shougeng_shan || 0;
				if (shanQuota > 0) {
					player.storage.zishu_shougeng_shan = 0;
					const pile = get.discardPile((c) => c.name == "shan");
					const shans = (Array.isArray(pile) ? pile : pile ? [pile] : []).slice(0, Math.min(need, shanQuota));
					if (shans.length) {
						await player.gain(shans, "gain2");
					}
					if (shans.length < shanQuota && shans.length < need) {
						// 弃牌堆【闪】不足时不再补摸（严格按描述“改为获得弃牌堆中等量【闪】”）
					} else if (need > shanQuota) {
						await player.draw(need - shanQuota);
					}
				} else {
					await player.draw(need);
				}
			} else if (cur > limit) {
				const res = await player.chooseToDiscard("h", cur - limit, true, `守梗：将手牌弃置至手牌上限（${limit}张）`).forResult();
				if (res?.bool && res.cards?.length) {
					player.storage.zishu_shougeng_shan = res.cards.length;
				}
			}
		},
	},

	// ==================== 9. 孙霸（zishu_sunba）====================
	zishu_sijian: {
		audio: 2,
		trigger: { global: "phaseBegin" },
		filter(event, player) {
			if (!player.isIn() || !event.player?.isIn()) return false;
			const lord = event.player;
			if (!(lord.isZhu2?.() || lord.identity == "zhu")) return false;
			return game.hasPlayer((c) => c != lord && c.isIn() && Math.abs(c.hp - lord.hp) <= 1);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_sijian"))
				.set("ai", () => false)
				.forResult();
		},
		async content(event, trigger, player) {
			const lord = trigger.player;
			const origLordHp = lord.hp;
			const hasMinus1 = game.hasPlayer((c) => c != lord && c.isIn() && c.hp == origLordHp - 1);
			const plus1 = game.filterPlayer((c) => c != lord && c.isIn() && c.hp == origLordHp + 1);
			const hasPlus1 = plus1.length > 0;
			let boosted = [];
			let boostMode = 0; // 0=未加血, 1=选了少1血角色, 2=选了主公及同血量角色
			if (hasMinus1 || hasPlus1) {
				const boostRes = await player
					.chooseTarget({
						prompt: "伺僭：可先令任意名角色加1点体力上限并回复1点体力（少1血 / 主公与同血量 二选一）",
						selectTarget: [0, game.countPlayer()],
						filterTarget(card, me, target) {
							if (!target.isIn()) return false;
							const sel = ui.selected.targets;
							if (!sel.length) {
								if (hasMinus1 && target != lord && target.hp == origLordHp - 1) return true;
								if (hasPlus1 && target.hp == origLordHp) return true;
								return false;
							}
							const first = sel[0];
							if (first.hp == origLordHp - 1) {
								return target != lord && target.hp == origLordHp - 1;
							}
							return target.hp == origLordHp;
						},
						filterOk() {
							const sel = ui.selected.targets;
							if (!sel.length) return true;
							if (sel[0].hp == origLordHp) return sel.includes(lord);
							return true;
						},
						ai(t) {
							return get.attitude(player, t) > 0 && t.hp == origLordHp - 1 ? 1 : -1;
						},
					})
					.forResult();
				if (boostRes?.bool && boostRes.targets?.length) {
					boosted = boostRes.targets.slice();
					boostMode = boosted[0].hp == origLordHp - 1 ? 1 : 2;
					for (const t of boosted) {
						if (!t.isIn()) continue;
						await t.gainMaxHp(1);
						await t.recover(1);
					}
				}
			}
			const valid = game.filterPlayer((c) => c != lord && c.isIn() && c.hp == lord.hp);
			if (!valid.length) return;
			const mustSet = boostMode == 1 ? boosted : boostMode == 2 ? plus1 : null;
			const dmgRes = await player
				.chooseTarget({
					prompt:
						boostMode == 1
							? "伺僭：选择与主公体力相等的角色（至少包含一名加过血的角色）各造成1点伤害"
							: boostMode == 2
								? "伺僭：选择与主公体力相等的角色（至少包含一名原比主公多1血的角色）各造成1点伤害"
								: "伺僭：可选择任意名与主公体力相等的角色（含自己）各造成1点伤害",
					selectTarget: boostMode ? [1, valid.length] : [0, valid.length],
					forced: Boolean(boostMode),
					filterTarget(card, me, target) {
						return valid.includes(target);
					},
					filterOk() {
						if (!mustSet) return true;
						return ui.selected.targets.some((t) => mustSet.includes(t));
					},
					ai(t) {
						return -get.attitude(player, t);
					},
				})
				.forResult();
			if (!dmgRes?.bool || !dmgRes.targets?.length) return;
			for (const t of dmgRes.targets) {
				if (!t.isIn()) continue;
				await t.damage(player, 1);
				t.storage.zishu_sijian_src = player;
				t.addTempSkill("zishu_sijian_recast", "phaseAfter");
			}
		},
		subSkill: {
			recast: {
				charlotte: true,
				forced: true,
				trigger: {
					player: ["loseAfter", "discardAfter"],
					global: ["loseAsyncAfter"],
				},
				filter(event, player) {
					return event.getl?.(player)?.cards2?.length > 0;
				},
				async content(event, trigger, player) {
					const src = player.storage.zishu_sijian_src;
					player.removeSkill("zishu_sijian_recast");
					if (player.countCards("he") > 0) {
						const r1 = await player.chooseCard("he", 1, true, "伺僭：重铸一张牌").forResult();
						if (r1?.cards?.length) await player.recast(r1.cards);
					}
					if (src?.isIn() && src.countCards("he") > 0) {
						const r2 = await src.chooseCard("he", 1, true, "伺僭：重铸一张牌").forResult();
						if (r2?.cards?.length) await src.recast(r2.cards);
					}
				},
				onremove(player) {
					delete player.storage.zishu_sijian_src;
				},
			},
		},
	},

	// ==================== 10. 刘焉（zishu_liuyan）====================
	zishu_limu: {
		audio: 2,
		global: "zishu_limu_give",
		subSkill: {
			give: {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					return game.hasPlayer((c) => c != player && c.hasSkill("zishu_limu")) && player.countCards("he") > 0;
				},
				async content(event, trigger, player) {
					const owners = game.filterPlayer((c) => c != player && c.hasSkill("zishu_limu"));
					const owner = owners.length == 1
						? owners[0]
						: (await player.chooseTarget("立牧：选择拥有【立牧】的角色", true, (c, me, t) => owners.includes(t)).forResult())?.targets?.[0];
					if (!owner?.isIn()) return;
					const choices = ["将一张牌置于其场上并摸一张牌"];
					if (player.countCards("he", { suit: "heart" }) > 0) {
						choices.unshift("交给其至少一张♥牌并弃置其场上一张牌");
					}
					const pick = await player
						.chooseControl(choices)
						.set("prompt", `立牧：对${get.translation(owner)}选择一项`)
						.set("ai", () => choices[0])
						.forResult();
					if (pick?.control == "交给其至少一张♥牌并弃置其场上一张牌") {
						const r = await player.chooseCard("he", [1, Infinity], true, { suit: "heart" }, "立牧：交给其至少一张♥牌").forResult();
						if (r?.cards?.length) {
							await player.give(r.cards, owner);
							if (owner.countCards("ej") > 0) {
								const d = await player.choosePlayerCard(owner, "ej", 1, true, "立牧：弃置其场上一张牌").forResult();
								if (d?.cards?.length) await owner.discard(d.cards, player);
							}
						}
					} else {
						const r = await player.chooseCard("he", 1, true, "立牧：将一张牌置于其场上").forResult();
						const card = r?.cards?.[0];
						if (card) {
							if (get.type(card) == "equip" && owner.hasEmptySlot(get.subtype(card))) {
								await player.lose(card, ui.special);
								await owner.equip(card);
							} else {
								const judgeNames = ["lebu", "bingliang"].filter((n) => lib.card[n] && !owner.hasJudge(n));
								let jName = judgeNames[0] || "lebu";
								if (judgeNames.length > 1) {
									const jPick = await player
										.chooseButton(["立牧：选择置于其判定区的牌名", [judgeNames.map((n) => ["", "", n]), "vcard"]], true)
										.set("ai", () => 1)
										.forResult();
									if (jPick?.links?.[0]?.[2]) jName = jPick.links[0][2];
								}
								await owner.addJudge({ name: jName }, [card]);
							}
							await player.draw(1);
						}
					}
				},
				ai: { order: 3, result: { player: 1 } },
			},
		},
	},
	zishu_tushe: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const hands = player.getCards("h");
			await player.showCards(hands, `${get.translation(player)}发动了【图射】`);
			const shanTao = hands.filter((c) => c.name == "shan" || c.name == "tao");
			const tricks = hands.filter((c) => get.type2(c) == "trick");
			if (shanTao.length * 2 >= hands.length) {
				await player.recover(1);
				const phaseUse = trigger.getParent("phaseUse", true);
				if (phaseUse?.name == "phaseUse") phaseUse.skipped = true;
			}
			if (shanTao.length <= tricks.length && shanTao.length > 0) {
				await player.recast(shanTao);
				player.storage.zishu_tushe_add = (player.storage.zishu_tushe_add || 0) + shanTao.length;
				player.addTempSkill("zishu_tushe_sha");
			}
		},
		subSkill: {
			sha: {
				charlotte: true,
				mod: {
					cardUsable(card, player, num) {
						if (get.name(card, player) == "sha") return num + (player.storage.zishu_tushe_add || 0);
					},
				},
				onremove(player) {
					delete player.storage.zishu_tushe_add;
				},
			},
		},
		ai: { order: 7, result: { player: 1 } },
	},
	zishu_tongjue: {
		audio: 2,
		zhuSkill: true,
		forced: true,
		trigger: { global: "gameStart" },
		async content(event, trigger, player) {
			const others = game.filterPlayer((c) => c != player && c.isIn()).sortBySeat(player);
			// 先秘密收集所有人的选择，再统一结算弃置，避免后位玩家提前得知前位选择
			const choosers = [];
			for (const other of others) {
				if (!player.isIn()) break;
				const go = await other
					.chooseBool(`通绝：秘密选择是否弃置${get.translation(player)}一张手牌？`)
					.set("ai", () => get.attitude(other, player) < 0)
					.forResult();
				if (go?.bool) {
					choosers.push(other);
				}
			}
			for (const other of choosers) {
				if (!player.isIn() || !player.countCards("h")) break;
				const card = player.getCards("h").randomGet();
				await player.discard([card], other);
			}
			if (player.isIn() && player.countCards("h") == 0) {
				const instant = lib.inpile.filter((n) => (get.type(n) == "basic" || get.type(n) == "trick") && n != "shan" && n != "wuxie" && player.hasUseTarget({ name: n, isCard: true }, null, false));
				if (instant.length) {
					const res = await player
						.chooseButton(["通绝：视为使用一张即时牌", [instant.map((n) => ["", "", n]), "vcard"]], true)
						.set("ai", (b) => player.getUseValue({ name: b.link[2], isCard: true }))
						.forResult();
					const name = res?.links?.[0]?.[2];
					if (name) {
						const vcard = { name, isCard: true };
						const useRes = await player.chooseUseTarget({ card: vcard, forced: true, addCount: false }).forResult();
						const tnum = useRes?.targets?.length || 1;
						if (player.isIn()) await player.draw(tnum);
					}
				}
			}
		},
	},

	// ==================== 11. 张翼（zishu_zhangyi）====================
	zishu_kangrui: {
		audio: 2,
		trigger: { global: "chooseToUseBegin" },
		filter(event, player) {
			if (!event.player?.isIn() || event.player.storage.zishu_kangrui_ban) return false;
			return event.filterCard?.({ name: "shan", isCard: true }, event.player, event) && !event.type?.includes("wuxie");
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt("zishu_kangrui", trigger.player), "令其视为使用【闪】，然后其不能使用【闪】直到弃置了一名角色的【闪】")
				.set("ai", () => get.attitude(player, trigger.player) > 0)
				.forResult();
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			target.storage.zishu_kangrui_ban = true;
			target.addSkill("zishu_kangrui_ban");
			trigger.result = { bool: true, card: { name: "shan", isCard: true }, cards: [] };
			trigger.finish();
		},
		subSkill: {
			ban: {
				charlotte: true,
				mod: {
					cardEnabled(card) {
						if (card?.name == "shan") return false;
					},
				},
				trigger: {
					player: ["discardAfter"],
					global: ["loseAsyncAfter"],
				},
				filter(event, player) {
					if (event.type != "discard" || event.getlx === false) return false;
					if (event.discarder != player && event.source != player && event.player != player) return false;
					const lost = event.cards || [];
					return lost.some((c) => get.name(c) == "shan");
				},
				async content(event, trigger, player) {
					player.removeSkill("zishu_kangrui_ban");
				},
				onremove(player) {
					delete player.storage.zishu_kangrui_ban;
				},
			},
		},
	},

	// ==================== 12. SP谷利（zishu_sp_guli）====================
	zishu_aofan: {
		audio: 2,
		forced: true,
		trigger: { global: "phaseZhunbeiBegin" },
		filter(event, player) {
			const target = player.storage.zishu_aofan_target || player;
			return event.player == target;
		},
		async content(event, trigger, player) {
			if (player.countCards("he", { color: "red" }) > 0) {
				const r = await player
					.chooseCard("he", [1, player.countCards("he", { color: "red" })], { color: "red" }, "骜帆：重铸任意张红色牌（取消则展示手牌令当前回合角色摸三张并复原）")
					.set("ai", (c) => (get.attitude(player, trigger.player) > 0 && player.countCards("h") <= 2 ? -1 : 6 - get.value(c, player)))
					.forResult();
				if (r?.bool && r.cards?.length) {
					await player.recast(r.cards);
					player.storage.zishu_aofan_target = trigger.player.next;
					game.log(player, "将【骜帆】时机改为", trigger.player.next, "的准备阶段");
					return;
				}
			}
			if (player.countCards("h") > 0) {
				await player.showCards(player.getCards("h"), `${get.translation(player)}发动了【骜帆】`);
			}
			if (trigger.player?.isIn()) await trigger.player.draw(3);
			delete player.storage.zishu_aofan_target;
			game.log(player, "复原了【骜帆】");
		},
	},

	// ==================== 13. SP边让（zishu_sp_bianrang）====================
	zishu_quanyong: {
		audio: 2,
		trigger: { player: ["phaseUseBegin", "damageEnd"] },
		filter(event, player) {
			const min = player.storage.zishu_quanyong_min;
			const cur = player.countCards("h");
			if (min != null && cur >= min) return false;
			const inTurn = _status.currentPhase == player;
			if (inTurn) return !player.getStorage("zishu_quanyong_in_round").includes("kaihua");
			return !player.getStorage("zishu_quanyong_out_round").includes("wuzhong");
		},
		async cost(event, trigger, player) {
			const inTurn = _status.currentPhase == player;
			const cardName = inTurn ? "kaihua" : "wuzhong";
			event.result = await player
				.chooseBool(get.prompt("zishu_quanyong"), `视为使用一张【${get.translation(cardName)}】`)
				.set("ai", () => true)
				.forResult();
			if (event.result.bool) event.result.cost_data = { cardName, inTurn };
		},
		async content(event, trigger, player) {
			player.storage.zishu_quanyong_min = player.countCards("h");
			const { cardName, inTurn } = event.cost_data;
			if (inTurn) {
				player.addTempSkill("zishu_quanyong_in_round", "roundEnd");
				player.storage.zishu_quanyong_in_round = ["kaihua"];
			} else {
				player.addTempSkill("zishu_quanyong_out_round", "roundEnd");
				player.storage.zishu_quanyong_out_round = ["wuzhong"];
			}
			const vcard = { name: cardName, isCard: true };
			if (player.hasUseTarget(vcard, null, false)) {
				await player.chooseUseTarget({ card: vcard, forced: true, addCount: false });
			}
		},
		group: ["zishu_quanyong_reset"],
		subSkill: {
			in_round: { charlotte: true, onremove: true },
			out_round: { charlotte: true, onremove: true },
			reset: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { global: "phaseEnd" },
				async content(event, trigger, player) {
					delete player.storage.zishu_quanyong_min;
				},
			},
		},
	},

	// ==================== 14. 李密（zishu_limi）====================
	zishu_mili: {
		audio: 2,
		trigger: { player: "phaseDrawBefore" },
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn() && player.canCompare(c));
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_mili"), (c, me, t) => t != me && t.isIn() && me.canCompare(t))
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			trigger.cancel();
			const target = event.targets?.[0];
			const j = await player.judge().forResult();
			if (!target?.isIn() || !player.canCompare(target)) return;
			const comp = await player.chooseToCompare(target).forResult();
			const suits = [j?.suit, comp?.player && get.suit(comp.player), comp?.target && get.suit(comp.target)].filter(Boolean);
			let draws = 0;
			if (suits.length == 3 && new Set(suits).size == 3) draws++;
			if (j?.suit == "club") draws++;
			if (comp?.winner == player) draws++;
			if (draws > 0 && player.isIn()) await player.draw(draws);
		},
	},
	zishu_lunqing: {
		audio: 2,
		enable: "chooseToUse",
		filter(event, player) {
			return player.countCards("he") >= 4 && event.filterCard?.({ name: "tao", isCard: true }, player, event);
		},
		filterCard: true,
		filterOk: () => true,
		selectCard: 4,
		position: "he",
		viewAs: { name: "tao" },
		prompt: "论情：将四张牌当【桃】使用（空巢：摸转化花色数张牌）",
		async precontent(event, trigger, player) {
			const cards = event.result?.cards || [];
			const suitCnt = new Set(cards.map((c) => get.suit(c))).size;
			const handUsed = cards.filter((c) => get.position(c) == "h").length;
			if (handUsed >= player.countCards("h") && suitCnt > 0) {
				await player.draw(suitCnt);
			}
		},
	},

	// ==================== 15. 边让（zishu_bianrang）====================
	zishu_yanfeng: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn() && c.countDiscardableCards(player, "he") > 0);
		},
		async content(event, trigger, player) {
			const res = await player
				.chooseTarget("言锋：弃置一名其他角色一张牌", (c, me, t) => t != me && t.isIn() && t.countDiscardableCards(me, "he") > 0)
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			const target = res?.targets?.[0];
			if (!target?.isIn()) return;
			const d = await player.choosePlayerCard(target, "he", 1, true, "言锋：弃置其一张牌").forResult();
			const discCard = d?.cards?.[0];
			if (!discCard) return;
			await target.discard([discCard], player);
			const shaInDisc = get.discardPile((c) => c.name == "sha");
			const pool = Array.isArray(shaInDisc) ? shaInDisc : shaInDisc ? [shaInDisc] : [];
			if (target.isIn() && pool.length) {
				const p = await target
					.chooseCardButton(pool, true, "言锋：获得弃牌堆中一张【杀】")
					.set("ai", (b) => get.value(b.link))
					.forResult();
				const got = p?.links?.[0];
				if (got) {
					await target.gain([got], "gain2");
					if (discCard.name == "sha" && target.isIn() && player.isIn()) {
						if (get.position(discCard, true) == "d") {
							await target.useCard({ name: "sha", isCard: true }, [discCard], [player], false);
						}
						if (target.isIn() && player.isIn() && get.position(got) == "h") {
							await target.useCard({ name: "sha", isCard: true }, [got], [player], false);
						}
					}
				}
			}
		},
		ai: { order: 4, result: { player: 1 } },
	},
	zishu_furen: {
		audio: 2,
		trigger: { player: "phaseDiscardBefore" },
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_furen"))
				.set("ai", () => player.countCards("h") <= player.getHandcardLimit() + 1)
				.forResult();
		},
		async content(event, trigger, player) {
			trigger.cancel();
			await player.phaseDraw();
			player.addSkill("zishu_furen_ban");
		},
		subSkill: {
			ban: {
				charlotte: true,
				mark: true,
				marktext: "衽",
				intro: { name: "敷衽", content: "不能使用【闪】以外的牌" },
				mod: {
					cardEnabled(card) {
						if (card?.name != "shan") return false;
					},
				},
				trigger: {
					player: ["damageEnd", "loseAfter", "discardAfter"],
					global: ["loseAsyncAfter"],
				},
				filter(event, player, name) {
					if (name == "damageEnd") return true;
					return event.getl?.(player)?.cards2?.length > 0;
				},
				async content(event, trigger, player) {
					player.removeSkill("zishu_furen_ban");
				},
			},
		},
	},

	// ==================== 16. 陈到（zishu_chendao）====================
	zishu_shangbing: {
		audio: 2,
		enable: ["chooseToUse", "chooseToRespond"],
		filter(event, player) {
			if (player.countCards("h") < 2) return false;
			return lib.inpile.some((n) => (get.type(n) == "basic" || n == "wuxie") && event.filterCard?.({ name: n, isCard: true }, player, event));
		},
		chooseButton: {
			dialog(event, player) {
				const names = lib.inpile.filter((n) => (get.type(n) == "basic" || n == "wuxie") && event.filterCard?.({ name: n, isCard: true }, player, event));
				return ui.create.dialog("上兵：选择要转化的牌名", [names.map((n) => ["", "", n]), "vcard"]);
			},
			check(button) {
				return get.order({ name: button.link[2] });
			},
			backup(links, player) {
				return {
					filterCard: true,
					filterOk: () => true,
					selectCard: Math.max(1, player.countCards("h") - 1),
					position: "h",
					viewAs: { name: links[0][2] },
					async precontent(event, trigger, player2) {
						player2.storage.zishu_shangbing_last = {
							name: links[0][2],
							count: event.result?.cards?.length || 1,
						};
					},
				};
			},
			prompt(links) {
				return `上兵：选择除一张外的所有手牌当【${get.translation(links[0][2])}】使用或打出`;
			},
		},
		group: ["zishu_shangbing_lose"],
		subSkill: {
			lose: {
				forced: true,
				trigger: {
					player: ["loseAfter", "discardAfter"],
					global: ["loseAsyncAfter"],
				},
				filter(event, player) {
					if (player.countCards("h") > 0) return false;
					const last = player.storage.zishu_shangbing_last;
					const cards = event.getl?.(player)?.hs || [];
					return !!last && cards.length == 1;
				},
				async content(event, trigger, player) {
					const cards = trigger.getl(player).hs;
					const last = player.storage.zishu_shangbing_last;
					await player.showCards(cards, `${get.translation(player)}【上兵】：展示失去的唯一手牌`);
					if (cards[0]?.name == last.name && last.count > 0) {
						await player.draw(last.count);
					}
				},
			},
		},
	},

	// ==================== 17. SP毛皇后（zishu_sp_maohuanghou）====================
	zishu_zhaoxi: {
		audio: 2,
		trigger: { player: "damageEnd" },
		filter(event, player) {
			const prev = _status.zishu_zhaoxi_lastDmg;
			return prev && prev != player && prev.isIn() && prev.isDamaged();
		},
		async cost(event, trigger, player) {
			const prev = _status.zishu_zhaoxi_lastDmg;
			event.result = await player
				.chooseBool(get.prompt("zishu_zhaoxi", prev), "令其回复1点体力")
				.set("ai", () => get.attitude(player, prev) > 0)
				.forResult();
		},
		async content(event, trigger, player) {
			const prev = _status.zishu_zhaoxi_lastDmg;
			if (prev?.isIn() && prev.isDamaged()) await prev.recover(1);
		},
		group: ["zishu_zhaoxi_track", "zishu_zhaoxi_rec"],
		subSkill: {
			track: {
				forced: true,
				silent: true,
				trigger: { global: ["damageEnd", "recoverEnd"] },
				async content(event, trigger, player) {
					if (event.triggername == "damageEnd") {
						_status.zishu_zhaoxi_lastDmg = trigger.player;
					} else {
						_status.zishu_zhaoxi_lastRec = trigger.player;
					}
				},
			},
			rec: {
				trigger: { global: "recoverEnd" },
				filter(event, player) {
					return event.player != player && event.player.isIn() && _status.zishu_zhaoxi_lastRec == player;
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseBool(get.prompt("zishu_zhaoxi", trigger.player), "与其各摸一张牌")
						.set("ai", () => get.attitude(player, trigger.player) >= 0)
						.forResult();
				},
				async content(event, trigger, player) {
					await player.draw(1);
					if (trigger.player?.isIn()) await trigger.player.draw(1);
				},
			},
		},
	},
	zishu_lengluo: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn());
		},
		async content(event, trigger, player) {
			const res = await player
				.chooseTarget("冷落：选择一名其他角色交换手牌至你受到伤害后", (c, me, t) => t != me && t.isIn())
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			const target = res?.targets?.[0];
			if (!target?.isIn()) return;
			await player.swapHandcards(target);
			player.storage.zishu_lengluo_pair = target;
			player.addSkill("zishu_lengluo_back");
			if (target.isIn() && player.isIn()) {
				const ok = await target
					.chooseBool(`冷落：是否视为对${get.translation(player)}使用一张冰【杀】？`)
					.set("ai", () => get.attitude(target, player) < 0)
					.forResult();
				if (ok?.bool) {
					await target.useCard({ name: "sha", nature: "ice", isCard: true }, [], [player], false);
				}
			}
		},
		subSkill: {
			back: {
				charlotte: true,
				forced: true,
				trigger: { player: "damageEnd" },
				async content(event, trigger, player) {
					const target = player.storage.zishu_lengluo_pair;
					player.removeSkill("zishu_lengluo_back");
					if (target?.isIn() && player.isIn()) {
						await player.swapHandcards(target);
					}
				},
				onremove(player) {
					delete player.storage.zishu_lengluo_pair;
				},
			},
		},
		ai: { order: 4, result: { player: 1 } },
	},

	// ==================== 18. 董卓（zishu_dongzhuo）====================
	zishu_zhubian: {
		audio: 2,
		forced: true,
		mod: {
			globalFrom(from, to, distance) {
				if (from?.hasSkill?.("zishu_zhubian")) return distance + 1;
				return distance;
			},
			globalTo(from, to, distance) {
				if (to?.hasSkill?.("zishu_zhubian")) return distance + 1;
				return distance;
			},
		},
		trigger: { player: "useCard" },
		filter(event, player) {
			return player.getHistory("useCard").length == 1 && (event.targets || []).some((t) => t != player && get.distance(player, t) != 1);
		},
		async content(event, trigger, player) {
			const removed = trigger.targets.filter((t) => t != player && get.distance(player, t) != 1);
			for (const t of removed) trigger.targets.remove(t);
			game.log(player, "【驻边】取消了距离不为1的目标：", removed);
		},
	},
	zishu_chaobian: {
		audio: 2,
		limited: true,
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			return game.getGlobalHistory("everything", (evt) => evt.name == "dying").length > 0 && player.hasSkill("zishu_zhubian");
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_chaobian"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			player.awakenSkill("zishu_chaobian");
			player.removeSkill("zishu_zhubian");
			player.addSkill("zishu_baohuo");
			player.addSkill("zishu_quanqing");
			player.insertPhase();
		},
	},
	zishu_baohuo: {
		audio: 2,
		forced: true,
		mod: {
			globalFrom(from, to, distance) {
				if (from?.hasSkill?.("zishu_baohuo")) return distance - 1;
				return distance;
			},
			globalTo(from, to, distance) {
				if (to?.hasSkill?.("zishu_baohuo")) return distance - 1;
				return distance;
			},
		},
		trigger: { global: "useCardToTargeted" },
		filter(event, player) {
			return event.target == player && event.player != player && event.player.getHistory("useCard", (evt) => (evt.targets || []).includes(player)).length == 1;
		},
		async content(event, trigger) {
			trigger.getParent().addCount = false;
			if (trigger.player?.isIn()) await trigger.player.draw(1);
		},
	},
	zishu_quanqing: {
		audio: 2,
		round: 1,
		trigger: { global: "phaseEnd" },
		filter(event, player) {
			return event.player != player && player.isIn();
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_quanqing"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			player.insertPhase();
		},
	},

	// ==================== 19. 张飞（zishu_zhangfei）====================
	zishu_paoxiao: {
		audio: 2,
		forced: true,
		mod: {
			cardUsable(card) {
				if (get.name(card) == "sha") return Infinity;
			},
		},
		trigger: { player: "phaseUseBegin" },
		async content(event, trigger, player) {
			const shaCnt = player.countCards("h", { name: "sha" });
			const choices = [];
			if (player.countCards("he") > 0) choices.push("将一张牌当【酒】使用");
			if (shaCnt > 0 && player.hasUseTarget({ name: "sha", isCard: true }, null, false)) {
				choices.push(`视为使用一张伤害值为${shaCnt}的【杀】`);
			}
			if (!choices.length) return;
			const pick = choices.length == 1
				? { control: choices[0] }
				: await player.chooseControl(choices).set("prompt", "咆哮：选择一项").set("ai", () => (shaCnt >= 2 && choices.length > 1 ? choices[1] : choices[0])).forResult();
			if (pick?.control == "将一张牌当【酒】使用") {
				const c = await player.chooseCard("he", 1, true, "咆哮：选择一张牌当【酒】使用").forResult();
				if (c?.cards?.length) {
					await player.useCard({ name: "jiu", isCard: true }, c.cards, [player], false);
				}
			} else if (shaCnt > 0) {
				const vcard = { name: "sha", isCard: true, storage: { zishu_paoxiao_dmg: shaCnt } };
				player.addTempSkill("zishu_paoxiao_dmg");
				await player.chooseUseTarget({ card: vcard, forced: true, addCount: false, prompt: `咆哮：视为使用伤害值为${shaCnt}的【杀】` });
			}
		},
		subSkill: {
			dmg: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { player: "useCard1" },
				filter(event) {
					return !!event.card?.storage?.zishu_paoxiao_dmg;
				},
				async content(event, trigger) {
					trigger.baseDamage = trigger.card.storage.zishu_paoxiao_dmg;
				},
			},
		},
	},
	zishu_tishen: {
		audio: 2,
		round: 1,
		trigger: { player: "phaseEnd" },
		filter(event, player) {
			const start = player.storage.zishu_tishen_start;
			if (start == null || player.countCards("h") == start) return false;
			const lostSha = player.getHistory("lose", (evt) => (evt.cards2 || []).some((c) => c.name == "sha")).length > 0;
			return !lostSha;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_tishen"))
				.set("ai", () => player.countCards("h") < (player.storage.zishu_tishen_start || 0))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = player.storage.zishu_tishen_start || 0;
			const cur = player.countCards("h");
			if (cur < target) {
				await player.draw(target - cur);
			} else if (cur > target) {
				await player.chooseToDiscard("h", cur - target, true);
			}
		},
		group: ["zishu_tishen_rec"],
		subSkill: {
			rec: {
				forced: true,
				silent: true,
				trigger: { player: "phaseBegin" },
				async content(event, trigger, player) {
					player.storage.zishu_tishen_start = player.countCards("h");
				},
			},
		},
	},

	// ==================== 20. 袁绍（zishu_yuanshao）====================
	zishu_dangjue: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		async content(event, trigger, player) {
			const counts = new Array(10).fill(0);
			const stack = [2];
			while (stack.length > 0 && counts.reduce((a, b) => a + b, 0) < 20) {
				const rem = stack.pop();
				for (let step = 0; step < rem; step++) {
					const opts = ["1.选两项", "2.选两项", "3.选两项", "4.选两项", "5.选两项", "6.选两项", "7.弃一张牌", "8.用装备牌", "9.摸一张牌"];
					const res = await player
						.chooseControl(opts)
						.set("prompt", `当决：请选择一项（当前待选：${rem - step + stack.reduce((a, b) => a + b, 0)}项）`)
						.set("ai", () => "9.摸一张牌")
						.forResult();
					const idx = opts.indexOf(res?.control) + 1;
					if (idx < 1) return;
					counts[idx]++;
					if (idx <= 6) {
						stack.push(2);
					} else if (idx == 7) {
						if (player.countCards("he") > 0) await player.chooseToDiscard("he", 1, true, "当决：弃置一张牌");
					} else if (idx == 8) {
						const eq = player.getCards("h", (c) => get.type(c) == "equip" && player.hasUseTarget(c, null, false));
						if (eq.length) {
							const ePick = eq.length == 1
								? { cards: [eq[0]] }
								: await player.chooseCard("h", 1, true, (c) => eq.includes(c), "当决：选择要使用的装备牌").forResult();
							if (ePick?.cards?.[0]) {
								await player.chooseUseTarget({ card: ePick.cards[0], cards: [ePick.cards[0]], forced: false });
							}
						}
					} else if (idx == 9) {
						await player.draw(1);
					}
				}
			}
			let evenOpt = 0, oddOpt = 0;
			for (let i = 1; i <= 9; i++) {
				if (counts[i] > 0) {
					if (counts[i] % 2 == 0) evenOpt++;
					else oddOpt++;
				}
			}
			if (evenOpt > 0 && player.isIn()) await player.draw(evenOpt);
			if (oddOpt > 0 && player.isIn()) await player.loseHp(oddOpt);
		},
		ai: { order: 2, result: { player: 1 } },
	},

	// ==================== 21. 陆抗（zishu_lukang）====================
	zishu_anzao: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			return !player.storage.zishu_anzao_ban && player.countCards("h") >= 2;
		},
		async content(event, trigger, player) {
			const pick = await player.chooseCard("h", 2, true, "安造：选择两张手牌分别置于牌堆顶和牌堆底").forResult();
			if (!pick?.cards || pick.cards.length < 2) return;
			await player.lose([pick.cards[0]], ui.cardPile, "insert");
			await player.lose([pick.cards[1]], ui.cardPile);
			if (player.countCards("h") > 0 && game.hasPlayer((c) => c != player && c.isIn())) {
				const res = await player
					.chooseTarget("安造：是否展示手牌并令一名其他角色摸缺少类别数张牌？（本阶段失效）", (c, me, t) => t != me && t.isIn())
					.set("ai", (t) => (get.attitude(player, t) > 0 ? 1 : -1))
					.forResult();
				if (res?.bool && res.targets?.[0]?.isIn()) {
					const hands = player.getCards("h");
					await player.showCards(hands, `${get.translation(player)}发动了【安造】`);
					const types = new Set(hands.map((c) => get.type2(c)));
					const miss = Math.max(0, 3 - types.size);
					if (miss > 0) await res.targets[0].draw(miss);
					player.storage.zishu_anzao_ban = true;
					player.addTempSkill("zishu_anzao_ban", "phaseUseEnd");
				}
			}
		},
		subSkill: {
			ban: {
				charlotte: true,
				onremove(player) {
					delete player.storage.zishu_anzao_ban;
				},
			},
		},
		ai: { order: 4, result: { player: 1 } },
	},
	zishu_guiyuan: {
		audio: 2,
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			return (event.card?.name == "sha" || event.card?.name == "juedou") && ui.cardPile.childNodes.length > 0;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_guiyuan"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			const seen = new Set();
			while (player.isIn() && ui.cardPile.childNodes.length > 0) {
				const cards = get.bottomCards(1);
				if (!cards.length) break;
				const card = cards[0];
				await game.cardsGotoOrdering([card]);
				await player.showCards([card], `${get.translation(player)}发动了【归援】`);
				if (get.type(card) == "basic" && !seen.has(card.name)) {
					seen.add(card.name);
					await player.gain([card], "gain2");
					const again = await player.chooseBool("归援：是否继续亮出牌堆底的牌？").set("ai", () => true).forResult();
					if (!again?.bool) break;
				} else {
					await game.cardsDiscard([card]);
					break;
				}
			}
		},
	},

	// ==================== 22. 刘馥（zishu_liufu）====================
	zishu_zhiyan: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			const minNum = player.storage.zishu_zhiyan_last || 0;
			return player.countCards("h", (c) => get.number(c) > minNum) > 0;
		},
		async content(event, trigger, player) {
			const minNum = player.storage.zishu_zhiyan_last || 0;
			const r = await player
				.chooseCard("h", 1, true, (c) => get.number(c) > minNum, `治堰：重铸一张点数大于${minNum}的手牌`)
				.set("ai", (c) => 13 - get.number(c))
				.forResult();
			const card = r?.cards?.[0];
			if (!card) return;
			player.storage.zishu_zhiyan_last = get.number(card);
			player.addTempSkill("zishu_zhiyan_reset", "phaseUseEnd");
			const before = new Set(player.getCards("h"));
			await player.recast([card]);
			const gained = player.getCards("h").filter((c) => !before.has(c));
			if (gained.length) {
				await player.addShownCards(gained, "visible_zishu_zhiyan");
			}
		},
		mod: {
			ignoredHandcard(card, player) {
				const hs = player.getCards("h");
				if (!hs.length) return;
				const shown = hs.filter((c) => get.is.shownCard(c));
				const hidden = hs.filter((c) => !get.is.shownCard(c));
				if (get.is.shownCard(card) && shown.length * 2 <= hs.length) return true;
				if (!get.is.shownCard(card) && hidden.length * 2 <= hs.length) return true;
			},
		},
		subSkill: {
			reset: {
				charlotte: true,
				onremove(player) {
					delete player.storage.zishu_zhiyan_last;
				},
			},
		},
		ai: { order: 5, result: { player: 1 } },
	},
	zishu_gaozhu: {
		audio: 2,
		trigger: { player: "phaseDiscardEnd" },
		filter(event, player) {
			const discarded = player.getHistory("lose", (evt) => evt.type == "discard" && evt.getParent("phaseDiscard") === event).length > 0;
			return !discarded && game.hasPlayer((c) => c.isIn() && c.countCards("h") <= player.countCards("h"));
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_gaozhu"), (c, me, t) => t.isIn() && t.countCards("h") <= me.countCards("h"))
				.set("ai", (t) => get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			const x = Math.max(1, player.countCards("h") - target.countCards("h"));
			const discardedThisTurn = new Set();
			game.getGlobalHistory("cardMove", (evt) => {
				if ((evt.name == "lose" || evt.name == "loseAsync") && evt.type == "discard") {
					(evt.cards || []).forEach((c) => discardedThisTurn.add(c));
				}
			});
			const pool = get.discarded().filterInD("d").filter((c) => !discardedThisTurn.has(c));
			if (!pool.length) return;
			const pick = pool.slice(0, Math.min(x, pool.length));
			await target.gain(pick, "gain2");
		},
	},
	zishu_yigong: {
		audio: 2,
		forceDie: true,
		trigger: { player: "die" },
		filter(event, player) {
			return player.countCards("h") > 0 && game.hasPlayer((c) => c != player && c.isIn());
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_yigong"), (c, me, t) => t != me && t.isIn())
				.set("ai", (t) => get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			const hands = player.getCards("h");
			if (!target?.isIn() || !hands.length) return;
			await target.gain(hands, "gain2");
			await target.addShownCards(hands, "visible_zishu_yigong");
			target.addSkill("zishu_yigong_hold");
		},
		subSkill: {
			hold: {
				charlotte: true,
				mod: {
					ignoredHandcard(card) {
						if (card?.hasGaintag?.("visible_zishu_yigong")) return true;
					},
				},
			},
		},
	},

	// ==================== 23. 辛宪英（zishu_xinxianying）====================
	zishu_touxi: {
		audio: 2,
		hiddenSkill: true,
		trigger: { player: "showCharacterAfter" },
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn());
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_touxi"), (c, me, t) => t != me && t.isIn())
				.set("ai", () => 1)
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			game.log(player, "观看了", target, "的身份牌");
			const idText = get.translation(target.identity) || target.identity || "未知";
			await player.chooseControl(["知道了"]).set("prompt", `透晰：${get.translation(target)}的身份是【${idText}】`).set("ai", () => "知道了");
		},
	},
	zishu_qingshi: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.countCards("h") > 0;
		},
		async content(event, trigger, player) {
			const cardRes = await player.chooseCard("h", 1, true, "清识：选择一张手牌当作【洞烛先机】或【知己知彼】使用").forResult();
			const card = cardRes?.cards?.[0];
			if (!card) return;
			const pick = await player
				.chooseButton(["清识：选择牌名", [[["", "", "dongzhuxianji"], ["", "", "zhibi"]], "vcard"]], true)
				.set("ai", () => 1)
				.forResult();
			const name = pick?.links?.[0]?.[2] || "dongzhuxianji";
			const vcard = { name, isCard: true };
			const useRes = await player.chooseUseTarget({ card: vcard, cards: [card], forced: true, addCount: false }).forResult();
			const target = useRes?.targets?.[0];
			if (target?.isIn() && target.countCards("h") > 0) {
				const d = await player.choosePlayerCard(target, "h", 1, true, "清识：弃置目标一张手牌").forResult();
				const dc = d?.cards?.[0];
				if (dc) {
					await target.discard([dc], player);
					if (get.color(dc) == get.color(card) && game.hasPlayer((c) => c != player && c.isIn())) {
						const oRes = await player
							.chooseTarget(`清识：是否令一名其他角色视为使用【${get.translation(name)}】？`, (c, me, t) => t != me && t.isIn())
							.set("ai", (t) => get.attitude(player, t))
							.forResult();
						const other = oRes?.targets?.[0];
						if (other?.isIn() && other.hasUseTarget(vcard, null, false)) {
							await other.chooseUseTarget({ card: vcard, forced: true, addCount: false });
						}
					}
				}
			}
		},
		ai: { order: 6, result: { player: 1 } },
	},
	zishu_minhui: {
		audio: 2,
		trigger: { global: "useCardAfter" },
		filter(event, player) {
			if (event.player == player) return false;
			const last = player.storage.zishu_minhui_last;
			if (!last) return false;
			const sameName = event.card?.name == last.name;
			const sameTarget = (event.targets || []).some((t) => last.targets.includes(t));
			return sameName || sameTarget;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_minhui"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			const last = player.storage.zishu_minhui_last;
			let num = 0;
			if (trigger.card?.name == last.name) num++;
			if ((trigger.targets || []).some((t) => last.targets.includes(t))) num++;
			if (num > 0) await player.draw(num);
		},
		group: ["zishu_minhui_rec"],
		subSkill: {
			rec: {
				forced: true,
				silent: true,
				trigger: { player: "useCard" },
				filter(event) {
					return get.type2(event.card) == "trick";
				},
				async content(event, trigger, player) {
					player.storage.zishu_minhui_last = {
						name: trigger.card.name,
						targets: (trigger.targets || []).slice(),
					};
				},
			},
		},
	},

	// ==================== 24. 朵思大王（zishu_duosi）====================
	zishu_zhiwang: {
		audio: 2,
		trigger: { player: "phaseBegin" },
		filter(event, player) {
			return player.hp > 0;
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget([1, player.hp], get.prompt2("zishu_zhiwang"), (c, me, t) => t.isIn())
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const gained = [];
			for (const t of event.targets || []) {
				if (!t.isIn()) continue;
				const ying = game.createCard2("sha", "spade", 1);
				ying.storage.zishu_ying = true;
				await t.gain([ying], "gain2");
				gained.push({ target: t, card: ying });
			}
			if (gained.length) {
				const showRes = await player
					.chooseCardButton([0, gained.length], gained.map((x) => x.card), "智望：选择要明置的【影】（唯一明置【影】视为【南蛮入侵】）")
					.set("ai", () => 0)
					.forResult();
				const picked = showRes?.links || [];
				for (const item of gained) {
					if (picked.includes(item.card) && item.target.isIn()) {
						await item.target.addShownCards([item.card], "visible_zishu_ying");
					}
				}
			}
			if (!lib.skill.global.includes("zishu_zhiwang_mod")) {
				game.addGlobalSkill("zishu_zhiwang_mod");
			}
		},
		subSkill: {
			mod: {
				charlotte: true,
				mod: {
					cardname(card) {
						if (!card?.storage?.zishu_ying || !card.hasGaintag?.("visible_zishu_ying")) return;
						let cnt = 0;
						for (const p of game.players) {
							cnt += p.countCards("h", (c) => c.storage?.zishu_ying && c.hasGaintag?.("visible_zishu_ying"));
							if (cnt > 1) return;
						}
						if (cnt == 1) return "nanman";
					},
				},
			},
		},
	},
	zishu_duquan: {
		audio: 2,
		trigger: { player: "useCardToTargeted", source: "useCardToTarget" },
		filter(event, player) {
			return get.tag(event.card, "damage") > 0 && event.player?.isIn() && event.target?.isIn();
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_duquan"))
				.set("ai", () => get.attitude(player, trigger.target) < 0)
				.forResult();
		},
		async content(event, trigger, player) {
			let hasSpade = false;
			for (const t of [trigger.player, trigger.target].unique()) {
				if (!t?.isIn() || !t.countCards("h")) continue;
				const r = await player.choosePlayerCard(t, "h", 1, true, `毒泉：弃置${get.translation(t)}一张手牌`).forResult();
				const c = r?.cards?.[0];
				if (c) {
					if (get.suit(c) == "spade") hasSpade = true;
					await t.discard([c], player);
				}
			}
			if (hasSpade) {
				const parent = trigger.getParent();
				if (parent) parent.baseDamage = (parent.baseDamage || 1) + 1;
			}
		},
	},

	// ==================== 25. 杨洪（zishu_yanghong）====================
	zishu_eyao: {
		audio: 2,
		trigger: { player: "damageEnd" },
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_eyao"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			const shanPool = get.discardPile((c) => c.name == "shan");
			const trickPool = get.discardPile((c) => get.type2(c) == "trick");
			const shan = Array.isArray(shanPool) ? shanPool[0] : shanPool;
			const trick = Array.isArray(trickPool) ? trickPool[0] : trickPool;
			for (const c of [shan, trick].filter(Boolean)) {
				const r = await player.chooseTarget(`扼要：将【${get.translation(c)}】交给一名角色`, true, (card, me, t) => t.isIn()).forResult();
				const to = r?.targets?.[0];
				if (to?.isIn()) await to.gain([c], "gain2");
			}
			if (trick) {
				player.storage.zishu_eyao_ban = trick.name;
				player.addSkill("zishu_eyao_ban");
				for (const p of game.players) {
					if (p != player && p.isIn()) {
						p.storage.zishu_eyao_ban_list ??= [];
						p.storage.zishu_eyao_ban_list.add(trick.name);
						p.addSkill("zishu_eyao_lock");
					}
				}
			}
		},
		subSkill: {
			ban: {
				charlotte: true,
				mod: {
					cardEnabled(card, player) {
						if (card?.name == player.storage.zishu_eyao_ban) return false;
					},
				},
				trigger: {
					player: ["loseAfter", "discardAfter"],
					global: ["loseAsyncAfter"],
				},
				filter(event, player) {
					return (event.getl?.(player)?.cards2 || []).some((c) => c.name == "shan");
				},
				async content(event, trigger, player) {
					player.removeSkill("zishu_eyao_ban");
				},
				onremove(player) {
					const banName = player.storage.zishu_eyao_ban;
					delete player.storage.zishu_eyao_ban;
					if (banName) {
						for (const p of game.players.concat(game.dead)) {
							if (Array.isArray(p.storage.zishu_eyao_ban_list)) {
								p.storage.zishu_eyao_ban_list.remove(banName);
								if (!p.storage.zishu_eyao_ban_list.length) {
									p.removeSkill("zishu_eyao_lock");
								}
							}
						}
					}
				},
			},
			lock: {
				charlotte: true,
				mod: {
					cardEnabled(card, player) {
						if (player.storage.zishu_eyao_ban_list?.includes(card?.name)) return false;
					},
				},
				onremove(player) {
					delete player.storage.zishu_eyao_ban_list;
				},
			},
		},
	},
	zishu_qinduan: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn());
		},
		async content(event, trigger, player) {
			const res = await player
				.chooseTarget("擒断：选择一名其他角色依次视为使用牌", (c, me, t) => t != me && t.isIn())
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			const target = res?.targets?.[0];
			if (!target?.isIn()) return;
			const list = [
				["", "", "sha", "thunder"],
				["", "", "tiesuo"],
				["", "", "diaohulishan"],
			];
			const pickCard = async (actor) => {
				const r = await actor.chooseButton(["擒断：选择视为使用的牌", [list, "vcard"]], true).set("ai", () => 1).forResult();
				const link = r?.links?.[0];
				if (!link) return null;
				const vcard = { name: link[2], nature: link[3], isCard: true };
				if (!actor.hasUseTarget(vcard, null, false)) return { name: link[2], targets: [] };
				const ur = await actor.chooseUseTarget({ card: vcard, forced: true, addCount: false }).forResult();
				return { name: link[2], targets: ur?.targets || [] };
			};
			const a = await pickCard(player);
			const b = target.isIn() ? await pickCard(target) : null;
			if (a && b) {
				if (a.name == b.name && target.isIn()) await target.turnOver();
				if (a.targets.some((t) => b.targets.includes(t)) && player.isIn()) await player.turnOver();
			}
		},
		ai: { order: 4, result: { player: 1 } },
	},

	// ==================== 26. 审配（zishu_shenpei）====================
	zishu_duce: {
		audio: 2,
		trigger: { player: "phaseZhunbeiBegin" },
		filter(event, player) {
			return game.hasPlayer((c) => c != player && c.isIn() && player.canCompare(c));
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseTarget(get.prompt2("zishu_duce"), (c, me, t) => t != me && t.isIn() && me.canCompare(t))
				.set("ai", (t) => -get.attitude(player, t))
				.forResult();
			event.result = res?.bool ? { bool: true, targets: res.targets } : { bool: false };
		},
		async content(event, trigger, player) {
			const target = event.targets?.[0];
			if (!target?.isIn()) return;
			const comp = await player.chooseToCompare(target).forResult();
			const winner = comp?.winner;
			const loser = winner == player ? target : winner == target ? player : null;
			if (loser?.isIn()) {
				const dhl = { name: "diaohulishan", isCard: true };
				const others = game.filterPlayer((c) => c.isIn() && c != player && c != target && loser.canUse(dhl, c, false, false));
				if (others.length) {
					const tRes = await loser.chooseTarget("度策：视为使用【调虎离山】（不能指定拼点角色）", true, (c, me, t) => others.includes(t)).forResult();
					if (tRes?.targets?.length) {
						await loser.useCard(dhl, [], tRes.targets, false);
					}
				}
			}
			if (winner?.isIn()) {
				const wj = { name: "wanjian", isCard: true };
				const wTargets = game.filterPlayer((c) => c != winner && c.isIn() && winner.canUse(wj, c, false, false));
				if (wTargets.length) {
					await winner.useCard(wj, [], wTargets, false);
				}
			}
		},
	},
	zishu_shuairen: {
		audio: 2,
		trigger: { player: "dying" },
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt2("zishu_shuairen"))
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			await player.recover(3);
			player.addSkill("zishu_shuairen_lose");
		},
		subSkill: {
			lose: {
				charlotte: true,
				forced: true,
				trigger: { global: "roundEnd" },
				async content(event, trigger, player) {
					await player.loseHp(1);
				},
			},
		},
	},

	// ==================== 27. 潘璋（zishu_panzhang）====================
	zishu_qianshang: {
		audio: 2,
		enable: "phaseUse",
		filter(event, player) {
			const prev = player.previous;
			const next = player.next;
			return player.countCards("he") > 0 && prev?.countCards("he") > 0 && next?.countCards("he") > 0;
		},
		async content(event, trigger, player) {
			const triple = [player, player.previous, player.next].unique();
			const baseCards = [];
			for (const p of triple) {
				if (!p?.isIn() || !p.countCards("he")) continue;
				const r = await player.choosePlayerCard(p, "he", 1, true, `千觞：选择${get.translation(p)}一张牌`).forResult();
				if (r?.cards?.[0]) baseCards.push(r.cards[0]);
			}
			if (!baseCards.length) return;
			const tRes = await player
				.chooseTarget("千觞：选择目标使用【酒】", true, (c, me, t) => triple.includes(t))
				.set("ai", (t) => get.attitude(player, t))
				.forResult();
			const target = tRes?.targets?.[0];
			if (!target?.isIn()) return;
			await player.useCard({ name: "jiu", isCard: true }, baseCards, [target], false);
			player.storage.zishu_qianshang_target = target;
			player.storage.zishu_qianshang_cards = baseCards;
			player.addTempSkill("zishu_qianshang_gain");
		},
		subSkill: {
			gain: {
				charlotte: true,
				forced: true,
				trigger: { global: "damageAfter" },
				async content(event, trigger, player) {
					const target = player.storage.zishu_qianshang_target;
					const cards = (player.storage.zishu_qianshang_cards || []).filter((c) => get.position(c, true) == "d");
					player.removeSkill("zishu_qianshang_gain");
					if (target?.isIn() && cards.length) {
						await target.gain(cards, "gain2");
					}
				},
				onremove(player) {
					delete player.storage.zishu_qianshang_target;
					delete player.storage.zishu_qianshang_cards;
				},
			},
		},
		ai: { order: 4, result: { player: 1 } },
	},
	zishu_ruwo: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return player.hasUseTarget({ name: "jiedao", isCard: true }, null, false);
		},
		async content(event, trigger, player) {
			const gainedBefore = new Set(player.getCards("e").concat(player.getCards("h")));
			await player.chooseUseTarget({ card: { name: "jiedao", isCard: true }, forced: true, addCount: false });
			const weapon = player.getCards("h").find((c) => !gainedBefore.has(c) && get.subtype(c) == "equip1");
			if (weapon) {
				const toRes = await player
					.chooseTarget("入握：将获得的武器置入一名角色的装备区", (c, me, t) => t.isIn() && t.canEquip(weapon, true))
					.set("ai", (t) => get.attitude(player, t))
					.forResult();
				if (toRes?.targets?.[0]?.isIn()) {
					await toRes.targets[0].equip(weapon);
				}
			}
		},
		ai: { order: 5, result: { player: 1 } },
	},

	// ==================== 28. 马日磾（zishu_maridi）====================
	zishu_chongtian: {
		audio: 2,
		trigger: { global: "compare" },
		filter(event, player) {
			return player.isIn() && player.countCards("he") > 0 && event.num1 != null && event.num2 != null;
		},
		async cost(event, trigger, player) {
			const res = await player
				.chooseCard("he", 1, false, get.prompt2("zishu_chongtian"))
				.set("ai", (c) => 5 - get.value(c))
				.forResult();
			event.result = res?.bool ? { bool: true, cards: res.cards } : { bool: false };
		},
		async content(event, trigger, player) {
			const card = event.cards?.[0];
			if (!card) return;
			const n = get.number(card, player);
			await player.recast([card]);
			const d1 = Math.abs(trigger.num1 - n);
			const d2 = Math.abs(trigger.num2 - n);
			if (d1 < d2) {
				trigger.forceWinner = trigger.player;
			} else if (d2 < d1) {
				trigger.forceWinner = trigger.target;
			} else {
				trigger.num1 = n;
				trigger.num2 = n;
			}
			game.log(player, "【崇天】将本次拼点改为点数靠近", n, "者赢");
		},
	},
	zishu_shibian: {
		audio: 2,
		group: ["zishu_shibian_track"],
		trigger: { global: "chooseToUseBegin" },
		filter(event, player) {
			if (!event.player?.isIn()) return false;
			for (const name of ["sha", "shan"]) {
				if (!event.filterCard?.({ name, isCard: true }, event.player, event)) continue;
				const prev = _status.zishu_shibian_last?.[name];
				if (prev && prev != event.player && prev.isIn() && event.player.canCompare(prev)) {
					return true;
				}
			}
			return false;
		},
		async cost(event, trigger, player) {
			const name = ["sha", "shan"].find((n) => {
				const prev = _status.zishu_shibian_last?.[n];
				return trigger.filterCard?.({ name: n, isCard: true }, trigger.player, trigger) && prev && prev != trigger.player && prev.isIn() && trigger.player.canCompare(prev);
			});
			if (!name) {
				event.result = { bool: false };
				return;
			}
			const prev = _status.zishu_shibian_last[name];
			event.result = await player
				.chooseBool(get.prompt("zishu_shibian", trigger.player), `令其与上名使用【${get.translation(name)}】的${get.translation(prev)}拼点，赢则视为使用之`)
				.set("ai", () => false)
				.forResult();
			if (event.result?.bool) {
				event.result.cost_data = { name, prev };
			}
		},
		async content(event, trigger, player) {
			const { name, prev } = event.cost_data || {};
			const actor = trigger.player;
			if (!name || !prev?.isIn() || !actor?.isIn() || !actor.canCompare(prev)) return;
			const comp = await actor.chooseToCompare(prev).forResult();
			const winner = comp?.winner;
			if (winner == actor) {
				const vcard = { name, isCard: true };
				if (trigger.type == "phase") {
					await actor.chooseUseTarget({ card: vcard, forced: true, addCount: false });
				} else {
					trigger.result = { bool: true, card: vcard, cards: [] };
					trigger.finish();
				}
			}
			const seat1 = _status.zishu_shibian_seat1 || game.findPlayer((c) => c.seatNum == 1);
			if (winner && winner.isIn() && winner != player && winner != seat1) {
				_status.zishu_shibian_seat1 = winner;
				await winner.loseHp(1);
				game.log(winner, "失去了1点体力，并成为【势辩】中“一号位”所指代的角色");
			}
		},
		subSkill: {
			track: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { global: "useCard" },
				filter(event) {
					return event.card?.name == "sha" || event.card?.name == "shan";
				},
				async content(event, trigger) {
					_status.zishu_shibian_last ??= {};
					_status.zishu_shibian_last[trigger.card.name] = trigger.player;
				},
			},
		},
	},

	// ==================== 29. 王基（zishu_wangji）====================
	zishu_shanglue: {
		audio: 2,
		mod: {
			targetInRange(card, player, target) {
				const last = player.storage.zishu_shanglue_last;
				if (last && (target == last.previous || target == last.next)) return true;
			},
			cardUsable(card, player, num) {
				const last = player.storage.zishu_shanglue_last;
				if (last && ui.selected?.targets?.length && ui.selected.targets.every((t) => t == last.previous || t == last.next)) {
					return Infinity;
				}
				return num;
			},
		},
		group: ["zishu_shanglue_reset"],
		trigger: { player: "useCard" },
		filter(event) {
			return (event.targets || []).length > 0;
		},
		async content(event, trigger, player) {
			const last = player.storage.zishu_shanglue_last;
			const curTargets = trigger.targets || [];
			const inAdj = last && curTargets.every((t) => t == last.previous || t == last.next);
			if (!player.storage.zishu_shanglue_started) {
				player.storage.zishu_shanglue_started = true;
				player.storage.zishu_shanglue_streak = true;
			} else if (inAdj && player.storage.zishu_shanglue_streak) {
				await player.draw(1);
			} else {
				player.storage.zishu_shanglue_streak = false;
			}
			player.storage.zishu_shanglue_last = curTargets[0];
		},
		subSkill: {
			reset: {
				charlotte: true,
				forced: true,
				silent: true,
				trigger: { player: ["phaseUseEnd", "phaseEnd"] },
				async content(event, trigger, player) {
					delete player.storage.zishu_shanglue_started;
					delete player.storage.zishu_shanglue_streak;
				},
			},
		},
	},

	// ==================== 30. SP雍闿（zishu_sp_yongkai）====================
	zishu_qifu: {
		audio: 2,
		mark: true,
		marktext: "趋",
		intro: {
			name: "趋赴",
			markcount(storage) {
				return ((storage || 0) % 3) + 1;
			},
			content(storage) {
				const idx = (storage || 0) % 3;
				return ["①阶段摸牌后获得一张", "②锦囊摸牌后获得一张", "③技能摸牌后获得一张"][idx];
			},
		},
		trigger: { global: "drawAfter" },
		filter(event, player) {
			if (!event.result?.cards?.length) return false;
			const idx = (player.storage.zishu_qifu || 0) % 3;
			const parent = event.getParent();
			const parentName = parent?.name || "";
			const isPhaseDraw = parentName == "phaseDraw" || event.getParent("phaseDraw")?.name == "phaseDraw";
			const isTrickDraw = get.type2(parent?.card) == "trick";
			if (idx == 0) return isPhaseDraw;
			if (idx == 1) return !isPhaseDraw && isTrickDraw;
			return !isPhaseDraw && !isTrickDraw;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseBool(get.prompt("zishu_qifu", trigger.player), "获得其中一张牌")
				.set("ai", () => true)
				.forResult();
		},
		async content(event, trigger, player) {
			const cards = trigger.result.cards.filter((c) => get.position(c, true) == "h");
			if (!cards.length) return;
			const card = cards.length == 1
				? cards[0]
				: (await player.chooseCardButton(cards, true, "趋赴：选择获得其中一张牌").set("ai", (b) => get.value(b.link)).forResult())?.links?.[0];
			if (card) await player.gain([card], "gain2");
		},
		group: ["zishu_qifu_flip"],
		subSkill: {
			flip: {
				trigger: { global: "phaseJieshuBegin" },
				filter(event, player) {
					const idx = ((player.storage.zishu_qifu || 0) % 3) + 1;
					return event.player?.hp == idx;
				},
				async cost(event, trigger, player) {
					event.result = await player.chooseBool("趋赴：是否转换此技能状态？").set("ai", () => true).forResult();
				},
				async content(event, trigger, player) {
					player.storage.zishu_qifu = ((player.storage.zishu_qifu || 0) + 1) % 3;
					player.markSkill("zishu_qifu");
				},
			},
		},
	},
	zishu_xinxin: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			const pile = get.discardPile((c) => c.name == "wuzhong");
			return (Array.isArray(pile) ? pile.length > 0 : !!pile) && game.hasPlayer((c) => c.isIn());
		},
		async content(event, trigger, player) {
			const res = await player
				.chooseTarget("信信：令一名角色获得弃牌堆中的一张【无中生有】", (c, me, t) => t.isIn())
				.set("ai", (t) => get.attitude(player, t))
				.forResult();
			const target = res?.targets?.[0];
			if (!target?.isIn()) return;
			const pile = get.discardPile((c) => c.name == "wuzhong");
			const wz = Array.isArray(pile) ? pile[0] : pile;
			if (wz) await target.gain([wz], "gain2");
			target.skip("phaseDraw");
			game.log(target, "跳过下个摸牌与出牌阶段，且现在可以使用任意张牌");
			while (target.isIn()) {
				const useRes = await target.chooseToUse("信信：你可以继续使用一张牌（取消结束）").forResult();
				if (!useRes?.bool) break;
			}
			if (target.isIn()) target.skip("phaseUse");
		},
		ai: { order: 4, result: { player: 1 } },
	},
};
