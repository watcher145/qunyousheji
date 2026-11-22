import { lib, game, get, ui, _status } from "noname";
import { getTurnDiscardCards, jinluSwapUI, wending_beixuan_cancelEvent, wending_bingzhu_cardOptions, wending_bingzhu_counts, qunyou_damageCardInDiscardThisRound, wending_guiwu_targetKind, wending_guiwu_targets, wending_jidu_discardedShan, wending_jidu_isCard, wending_miaoyu_canUse, wending_miaoyu_controls, wending_miaoyu_modAiValue, qunyou_no1Player, wending_suijian_options, wending_suijian_prompt, wending_suijian_queueTargets, wending_yaliang_addDelayed, wending_yaliang_clearDelayed, wending_yaliang_damageCards, wending_yaliang_delayed, wending_yanghui_phaseDiscardCards, wending_yongxu_baseCards, wending_yongxu_isTrick, qunyou_shenshi_getTurnDiscardCards, zishu_yusan_getCards } from "./helpers.js";

// 群赛角色的技能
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
				player: ["useCardBegin", "respondBefore"],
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
					await game.cardsGotoOrdering(trigger.cards.filter(card => usedIds.includes(card.cardid) && get.position(card, true) === "c"));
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
				.set("ai", target => -get.attitude(player, target) * Math.max(0, target.countCards("he") - target.getHandcardLimit()))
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
					.chooseControl("baonue_hp", "baonue_maxHp", function(event2, player2) {
						if (player2.hp == player2.maxHp) {
							return "baonue_hp";
						}
						if (player2.hp < player2.maxHp - 1 || player2.hp <= 2) {
							return "baonue_maxHp";
						}
						return "baonue_hp";
					})
					.set("prompt", "崩坏：失去1点体力或减1点体力上限")
					.forResult();
				if (control == "baonue_hp") {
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
							.chooseControl("同意", "取消")
							.set("prompt", `恤遗：${get.translation(player)}请求与你各摸一张牌并视为使用【桃】`)
							.set("ai", () => get.attitude(target, player) > 0 ? "同意" : "取消")
							.forResult();
						if (choice.control === "取消") {
							// 被拒绝后本回合内不再发起：拒绝不产生任何状态变化，
							// 否则 AI 在出牌阶段的 chooseToUse 循环里会无限重复发起恤遗
							player.addTempSkill("threed_xuyi1_cool", "phaseAfter");
							return;
						}
					}
				player.logSkill("threed_xuyi1", target);
				const dying = player.hp <= 0;
				if (dying) {
					await game.asyncDraw([player, target]);
				} else {
					await player.draw();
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
					.set("ai", target => get.attitude(player, target))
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
			.chooseControl("选项一", "选项二")
			.set("prompt", "远振：请选择一项")
			.set("choiceList", [`令${get.translation(player)}弃置你的一张牌`, `令${get.translation(player)}摸一张牌`])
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
		if (result.control === "选项一") {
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
		return 5 - get.value(card);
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
					.set("ai", () => addedTarget && addedTarget.isIn() ? 1 : 0)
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

// === 复谣 ===
qiufeng_fuyao: {
	audio: 2,
	trigger: { global: "phaseAfter" },
	filter(event, player) {
		const target = event.player;
		if (target == player) return false;
		if (target.isLinked() === player.isLinked() && target.isTurnedOver() === player.isTurnedOver()) return false;
		const last = player.storage.qiufeng_fuyao_target;
		return !!last && last.isAlive() && last != player;
	},
	async cost(event, trigger, player) {
		event.result = await player
			.chooseBool(get.prompt2("qiufeng_fuyao"))
			.set("ai", () => {
				// 拼点+展示有风险：受伤且手牌有红桃（可回血并交换状态）才值得
				if (!player.isDamaged()) return false;
				const heart = player.countCards("h", (c) => get.suit(c) === "heart");
				return heart >= 1;
			})
			.forResult();
	},
	async content(event, trigger, player) {
		const last = player.storage.qiufeng_fuyao_target;
		const result = await player.chooseToCompare(last).forResult();
		const winner = result.winner;
		if (!winner) return;
		const showChoice = await winner
			.chooseBool(`复谣：令${get.translation(player)}展示手牌？`)
			.set("ai", () => true)
			.forResult();
		if (!showChoice?.bool) return;
		await player.showCards(player.getCards("h"), "复谣：展示手牌");
		if (player.countCards("h", card => get.suit(card) == "heart") > 0) {
			await player.recover();
			const pOver = player.isTurnedOver(), lOver = last.isTurnedOver();
			if (pOver !== lOver) {
				player.turnOver(lOver);
				last.turnOver(pOver);
			}
			const pLink = player.isLinked(), lLink = last.isLinked();
			if (pLink !== lLink) {
				player.link(lLink);
				last.link(pLink);
			}
		}
	},
},
// === 嫉肆 ===
qiufeng_jisi: {
	audio: 2,
	trigger: { target: "useCardToTarget" },
	filter(event, player) {
		if (event.player == player) return false;
		if (get.suit(event.card) != "heart") return false;
		return event.player.countCards("h") != player.countCards("h");
	},
	async cost(event, trigger, player) {
		const res = await player
			.chooseControl(["令自己摸一张牌", "令其摸一张牌"], "cancel2")
			.set("prompt", "嫉肆：")
			.set("ai", () => {
				const player = get.player();
				const source = get.event().getTrigger().player;
				// 默认令其摸：对敌铺垫复谣（可交换翻面/横置状态），对友送牌
				// 自己手牌少时优先自己摸
				if (player.countCards("h") <= 2) return 0;
				return 1;
			})
			.forResult();
		if (!res?.control || res.control == "cancel2") return;
		event.result = { bool: true, cost_data: res.control == "令自己摸一张牌" ? "self" : "other" };
	},
	async content(event, trigger, player) {
		const source = trigger.player;
		if (event.cost_data == "self") {
			await player.draw();
		} else {
			await source.draw();
			player.storage.qiufeng_fuyao_target = source;
		}
		if (source.countCards("h") == player.countCards("h")) return;
		if (player.countCards("h") < 2) return;
		const result = await player
			.chooseCard("嫉肆：重铸两张手牌", 2, "h", true)
			.set("ai", (card) => {
				const p = get.player();
				const chosen = _status.event.cards || [];
				let score = 6 - get.value(card, p);
				if (chosen.length && get.suit(chosen[0], p) === get.suit(card, p)) score += 3;
				return score;
			})
			.forResult();
		if (!result?.bool || result.cards?.length != 2) return;
		await player.recast(result.cards);
		if (get.suit(result.cards[0]) != get.suit(result.cards[1])) {
			if (player.isLinked()) {
				await player.turnOver();
			} else {
				await player.link();
			}
		}
	},
},
// === 六宫 ===
qiufeng_liugong: {
	audio: 2,
	trigger: {
		global: ["gameDrawBegin", "phaseBefore"],
		player: "enterGame"
	},
	forced: true,
	popup: false,
	filter(event, player) {
		if (event.name == "gameDraw") return true;
		return (event.name != "phase" || game.phaseNumber == 0) && !player.getCards("h").some(c => c.hasGaintag("qiufeng_liugong_wai"));
	},
	async content(event, trigger, player) {
		if (trigger.name == "gameDraw") {
			const numx = trigger.num;
			trigger.num = function (p) {
				const base = typeof numx == "function" ? numx(p) : numx;
				return p === player ? 6 : base;
			};
			return;
		}
		const hs = player.getCards("h").slice(0, 6);
		for (let i = 0; i < 3; i++) {
			const group = ["wai", "nei", "zhong"][i];
			player.addGaintag(hs.slice(i * 2, i * 2 + 2), "qiufeng_liugong_" + group);
		}
		player.addShownCards(hs, "visible_qiufeng_liugong");
	},
	group: ["qiufeng_liugong_trigger", "qiufeng_liugong_reset"],
},
qiufeng_liugong_reset: {
	trigger: { global: "phaseBeginStart" },
	forced: true,
	silent: true,
	content(event, trigger, player) {
		delete player.storage.qiufeng_liugong_triggered;
	},
},
qiufeng_liugong_trigger: {
	audio: "qiufeng_liugong",
	trigger: { player: "loseAfter" },
	forced: true,
	filter(event, player) {
		if (player.storage.qiufeng_liugong_triggered) {
			return false;
		}
		const remaining = player.getCards("h").filter(c =>
			["wai", "nei", "zhong"].some(g => c.hasGaintag("qiufeng_liugong_" + g))
		);
		if (!remaining.length) {
			return false;
		}
		const suits = remaining.map(c => get.suit(c));
		if (new Set(suits).size !== suits.length) {
			return false;
		}
		return true;
	},
	async content(event, trigger, player) {
		player.storage.qiufeng_liugong_triggered = true;

		const doFlow = async () => {
			if (!player.getCards("h").some(c =>
				["wai", "nei", "zhong"].some(g => c.hasGaintag("qiufeng_liugong_" + g))
			)) return;
			const liugongCards = player.getCards("h", c =>
				["wai", "nei", "zhong"].some(g => c.hasGaintag("qiufeng_liugong_" + g))
			);
			const btnEvt = player.chooseButton(
				["选择一张六宫牌", [liugongCards, "card"]], true
			).set("ai", (button) => -get.value(button.link, player));
			const cardRes = await btnEvt.forResult();
			if (!cardRes.bool) return;
			const chosen = cardRes.links[0];
			const list = get.inpileVCardList((info) => {
				if (info[0] !== "trick") return false;
				const name = info[2];
				const cardInfo = lib.card[name];
				return !cardInfo?.delay && !cardInfo?.notarget && !get.tag({ name }, "damage");
			});
			if (!list.length) return;
			await game.delayx();
			const trickEvt = player.chooseButton(
				["六宫：选择一张普通锦囊牌", [list, "vcard"]], true
			).set("ai", button => {
				return player.getUseValue({ name: button.link[2], isCard: true });
			});
			const trickRes = await trickEvt.forResult();
			if (!trickRes.bool) return;
			const trickName = trickRes.links[0][2];
			await player.chooseUseTarget({ name: trickName, isCard: true }, [chosen], true).forResult();
			for (const group of ["wai", "nei", "zhong"]) {
				const tag = "qiufeng_liugong_" + group;
				const existing = player.getCards("h").filter(c => c.hasGaintag(tag));
				const need = 2 - existing.length;
				if (need <= 0) continue;
				const drawn = [];
				for (let i = 0; i < need && ui.cardPile.childNodes.length; i++) {
					drawn.push(ui.cardPile.lastChild);
				}
				if (drawn.length) {
					await player.gain(drawn, "gain2");
					player.addGaintag(drawn, tag);
					player.addShownCards(drawn, "visible_qiufeng_liugong");
				}
			}
		};

		let parent = trigger.getParent();
		while (parent && ["lose", "loseAfter", "loseBefore"].includes(parent.name)) {
			parent = parent.getParent();
		}
		if (parent && parent.name && !parent.name.endsWith("After")) {
			const afterName = parent.name + "After";
			const whenObj = player.when({ global: afterName }).filter(evt => {
				const result = evt === parent;
				return result;
			}).step(async () => {
				await doFlow();
			});
		} else {
			await doFlow();
		}
	},
},
// === 袍虱 ===
qiufeng_paoshi: {
	audio: 2,
	enable: ["chooseToUse"],
	group: ["qiufeng_paoshi_record", "qiufeng_paoshi_reset"],
	zhuanhuanji: true,
	mark: true,
	marktext: "☯",
	init(player, skill) {
		if (!Array.isArray(player.storage.qiufeng_paoshi_discards)) {
			player.storage.qiufeng_paoshi_discards = [];
		}
	},
	intro: {
		markcount(storage, player) {
			return lib.skill.qiufeng_paoshi.getRoundBasics(player).length;
		},
		content(storage, player) {
			let str = "转换技。" + (storage
				? "②你可以将本轮弃牌堆两张与印牌名不同的基本牌置于牌堆两侧，视为使用一张名字与二者皆不同的基本牌。"
				: "①你可以将本轮弃牌堆两张同名基本牌置于牌堆两侧，视为使用一张对应牌名的基本牌。");
			const cards = lib.skill.qiufeng_paoshi.getRoundBasics(player);
			if (!cards.length) {
				return str + "<br>本轮弃牌堆暂无基本牌";
			}
			const map = {};
			for (const card of cards) {
				const name = get.name(card);
				map[name] = (map[name] || 0) + 1;
			}
			str += "<br>本轮弃牌堆基本牌：" + Object.keys(map).map((n) => get.translation(n) + "×" + map[n]).join("、");
			return str;
		},
	},
	getRoundBasics(player) {
		return (player.storage.qiufeng_paoshi_discards || []).filter((card) => {
			return get.itemtype(card) == "card" && get.position(card, true) == "d" && get.type(card) == "basic";
		});
	},
	getCandidates(player, isYin, event) {
		const basics = lib.skill.qiufeng_paoshi.getRoundBasics(player);
		return get.inpile("basic").filter((name) => {
			const info = lib.card[name];
			if (!info || !info.enable) return false;
			if (isYin) {
				if (basics.filter((card) => get.name(card) != name).length < 2) return false;
			} else if (basics.filter((card) => get.name(card) == name).length < 2) {
				return false;
			}
			const vcard = { name, isCard: true };
			return !event || event.filterCard(vcard, player, event);
		});
	},
	hiddenCard(player, name) {
		const isYin = !!player.storage.qiufeng_paoshi;
		return lib.skill.qiufeng_paoshi.getCandidates(player, isYin).includes(name);
	},
	filter(event, player) {
		if (event.type == "wuxie") return false;
		const isYin = !!player.storage.qiufeng_paoshi;
		return lib.skill.qiufeng_paoshi.getCandidates(player, isYin, event).length > 0;
	},
	chooseButton: {
		dialog(event, player) {
			const isYin = !!player.storage.qiufeng_paoshi;
			const candidates = lib.skill.qiufeng_paoshi.getCandidates(player, isYin, event);
			const list = candidates.map((name) => ["基本", "", name]);
			return ui.create.dialog("袍虱", [list, "vcard"], "hidden");
		},
		filter(button, player) {
			const evt = _status.event.getParent();
			return evt.filterCard({ name: button.link[2], isCard: true }, player, evt);
		},
		check(button) {
			const player = _status.event.player;
			const card = { name: button.link[2] };
			if (_status.event.getParent().type != "phase") return 1;
			return player.getUseValue(card, null, true);
		},
		backup(links, player) {
			const name = links[0][2];
			return {
				audio: "qiufeng_paoshi",
				filterCard() {
					return false;
				},
				popname: true,
				viewAs: { name, isCard: true },
				selectCard: -1,
				async precontent(event, trigger, player2) {
					const isYin = !!player2.storage.qiufeng_paoshi;
					let basics = lib.skill.qiufeng_paoshi.getRoundBasics(player2).filter((card) => {
						return isYin ? get.name(card) != name : get.name(card) == name;
					});
					if (basics.length < 2) {
						basics = basics.slice(0, 1);
					}
					const next = player2.chooseToMove_new("袍虱：将两张基本牌分别置于牌堆顶和牌堆底", true);
					next.set("list", [
						["置于牌堆", basics],
						[
							["牌堆顶", []],
							["牌堆底", []],
						],
					]);
					next.set("filterMove", (from, to, moved) => {
						if (typeof to != "number") return false;
						if (to == 1 && (moved[1]?.length || 0) >= 1) return false;
						if (to == 2 && (moved[2]?.length || 0) >= 1) return false;
						return true;
					});
					// processAI 的返回值必须和 `event.moved` 同形：[[仍在原容器的牌], [牌堆顶], [牌堆底]]。
					// ⚠️ list[0] 是 `["置于牌堆", basics]` 这一整行，取牌要用 list[0][1]；
					//    写成 list[0].map((i) => i[1]) 会把标题字符串「置于牌堆」按下标拆出「于」当成一张牌，
					//    tops[0] 变成字符串 → topCard.fix() 报 "topCard.fix is not a function"。
					next.set("processAI", (list) => {
						const cards = (list[0][1] || []).slice();
						return [[], cards.slice(0, 1), cards.slice(1)];
					});
					const moved = await next.forResult();
					// ⚠️ 这里必须把 event.result.cancel 置真：precontent 提前 return 不会撤销本次使用，
					//    引擎收尾只看 `event.result.cancel`（content.js:4812-4822）——不置真就等于「白嫖一次使用」。
					if (!moved?.bool) {
						event.result.cancel = true;
						return;
					}
					const [, tops, bottoms] = moved.moved;
					if (tops.length != 1 || bottoms.length != 1) {
						event.result.cancel = true;
						return;
					}
					player2.logSkill("qiufeng_paoshi");
					const topCard = tops[0];
					const bottomCard = bottoms[0];
					// 双保险：processAI / 异常路径下可能拿到非实体牌，直接放弃（否则 fix() 会抛）
					if (get.itemtype(topCard) != "card" || get.itemtype(bottomCard) != "card") {
						event.result.cancel = true;
						return;
					}
					topCard.fix();
					ui.cardPile.insertBefore(topCard, ui.cardPile.firstChild);
					game.log(player2, "将", topCard, "置于牌堆顶");
					bottomCard.fix();
					ui.cardPile.appendChild(bottomCard);
					game.log(player2, "将", bottomCard, "置于牌堆底");
					player2.changeZhuanhuanji("qiufeng_paoshi");
				},
			};
		},
		prompt(links, player) {
			return "将本轮弃牌堆两张基本牌置于牌堆两侧，视为使用一张【" + get.translation(links[0][2]) + "】";
		},
	},
	subSkill: {
		record: {
			charlotte: true,
			trigger: { global: ["cardsDiscardAfter", "loseAsyncAfter", "gainAfter"] },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				const discards = player.storage.qiufeng_paoshi_discards;
				let cards = typeof trigger.getd === "function" ? trigger.getd() : [];
				if (!Array.isArray(cards) || !cards.length) {
					cards = [];
					for (const key of ["cards2", "cards"]) {
						if (Array.isArray(trigger[key])) {
							cards = cards.concat(trigger[key]);
						}
					}
				}
				for (const card of cards) {
					if (get.itemtype(card) != "card" || get.type(card) != "basic") continue;
					if (get.position(card, true) != "d") continue;
					if (discards.includes(card)) continue;
					discards.push(card);
				}
				player.updateMarks("qiufeng_paoshi");
			},
		},
		reset: {
			charlotte: true,
			trigger: { global: "roundStart" },
			forced: true,
			popup: false,
			silent: true,
			content(event, trigger, player) {
				if (player.storage.qiufeng_paoshi_discards?.length) {
					player.storage.qiufeng_paoshi_discards = [];
					player.updateMarks("qiufeng_paoshi");
				}
			},
		},
	},
	ai: {
		order: 4,
		result: { player: 1 },
	},
},
// === 三清 ===
qiufeng_sanqing: {
	audio: 2,
	trigger: { player: "phaseZhunbeiBegin" },
	forced: true,
	async content(event, trigger, player) {
		const types = [];
		for (let i = 0; i < 3; i++) {
			const result = await player.judge(card => 0).forResult();
			if (result.card) {
				types.push(get.type2(result.card, player));
			}
		}
		player.storage.qiufeng_sanqing_cycle = types;
		player.storage.qiufeng_sanqing_pos = 0;
		player.storage.qiufeng_sanqing_broken = false;
	},
	mark: true,
	intro: {
		content: (storage, player) => {
			const cycle = player.storage.qiufeng_sanqing_cycle;
			if (!cycle?.length) return;
			const names = { basic: "基本", trick: "锦囊", equip: "装备" };
			const pos = player.storage.qiufeng_sanqing_pos || 0;
			const broken = player.storage.qiufeng_sanqing_broken;
			const str = cycle.map((t, i) => {
				const name = names[t] || t;
				return i === pos ? `<b>${name}</b>` : name;
			}).join("→");
			return "三清 [" + (broken ? "<s>" + str + "</s>" : str) + "]";
		},
	},
	group: ["qiufeng_sanqing_check", "qiufeng_sanqing_clear"],
},
qiufeng_sanqing_check: {
	trigger: { player: "useCardAfter" },
	forced: true,
	filter(event, player) {
		if (player.storage.qiufeng_sanqing_broken) return false;
		const cycle = player.storage.qiufeng_sanqing_cycle;
		if (!cycle?.length) return false;
		if (!event.cards?.length) return false;
		return event.cards[0].original === "h";
	},
	content(event, trigger, player) {
		const cycle = player.storage.qiufeng_sanqing_cycle;
		const pos = player.storage.qiufeng_sanqing_pos || 0;
		const card = trigger.cards[0];
		const type = get.type2(trigger.card, player);
		if (type !== cycle[pos]) {
			player.storage.qiufeng_sanqing_broken = true;
			return;
		}
		player.storage.qiufeng_sanqing_pos = (pos + 1) % 3;
		const curPos = get.position(card, true);
		if (curPos === "d") {
			ui.discardPile.removeChild(card);
		}
		card.fix();
		ui.cardPile.insertBefore(card, ui.cardPile.firstChild);
	},
},
qiufeng_sanqing_clear: {
	trigger: { player: "phaseAfter" },
	forced: true,
	silent: true,
	content(event, trigger, player) {
		delete player.storage.qiufeng_sanqing_cycle;
		delete player.storage.qiufeng_sanqing_pos;
		delete player.storage.qiufeng_sanqing_broken;
	},
},
// === 悉心 ===
qiufeng_xixin: {
	audio: 2,
	trigger: { global: "phaseZhunbeiBegin" },
	direct: true,
	filter(event, player) {
		return player.countCards("hes") >= 2;
	},
	async content(event, trigger, player) {
		const go = await player
			.chooseBool(get.prompt("qiufeng_xixin"), "你可以依次弃两张牌，声明第一张牌的类型和第二张牌的花色")
			.set("ai", () => player.countCards("hes") > 2)
			.forResult();
		if (!go?.bool) return;
		const typeNames = { basic: "基本牌", trick: "锦囊牌", equip: "装备牌" };
		const suitNames = { spade: "黑桃", heart: "红桃", club: "梅花", diamond: "方块" };
		const getCategory = (card) => {
			const t = get.type(card, "trick");
			return t == "delay" ? "trick" : t;
		};
		player.logSkill("qiufeng_xixin");
		const r1 = await player
			.chooseCard("hes", true, "悉心：弃置第一张牌，声明其类型")
			.set("ai", (card) => 6 - get.value(card))
			.forResult();
		if (!r1?.cards?.length) return;
		const typeKey = getCategory(r1.cards[0]);
		await player.discard(r1.cards);
		const r2 = await player
			.chooseCard("hes", true, "悉心：弃置第二张牌，声明其花色")
			.set("ai", (card) => 6 - get.value(card))
			.forResult();
		if (!r2?.cards?.length) return;
		const suitKey = get.suit(r2.cards[0]);
		await player.discard(r2.cards);
		player.storage.qiufeng_xixin_deal = { type: typeKey, suit: suitKey };
		game.log(player, "声明了", "#g" + typeNames[typeKey] + "和" + suitNames[suitKey]);
	},
	group: ["qiufeng_xixin_settle"],
	getDealCards(phase) {
		return qunyou_shenshi_getTurnDiscardCards(phase);
	},
	subSkill: {
		settle: {
			audio: "qiufeng_xixin",
			charlotte: true,
			trigger: { global: "phaseEnd" },
			direct: true,
			filter(event, player) {
				return !!player.storage.qiufeng_xixin_deal;
			},
			async content(event, trigger, player) {
				const deal = player.storage.qiufeng_xixin_deal;
				delete player.storage.qiufeng_xixin_deal;
				if (player.isDying()) return;
				const phase = trigger.name == "phase" ? trigger : trigger.getParent("phase");
				const cards = lib.skill.qiufeng_xixin.getDealCards(phase).filter((card) => {
					if (get.position(card, true) != "d") return false;
					const t = get.type(card, "trick");
					return (t == "delay" ? "trick" : t) == deal.type && get.suit(card) == deal.suit;
				});
				if (cards.length) {
					const result = await player
						.chooseButton(["悉心：获得一张相符的牌", cards], true)
						.set("ai", (button) => get.value(button.link))
						.forResult();
					if (!result?.bool || !result.links?.length) return;
					player.logSkill("qiufeng_xixin");
					await player.gain(result.links[0], "gain2");
					game.log(player, "获得了", result.links[0]);
				} else {
					player.logSkill("qiufeng_xixin");
					await player.draw(3);
				}
			},
		},
	},
},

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
	trigger: { global: "roundStart" },
	filter(event, player) {
		if (player.canMoveCard()) return true;
		return player.countCards("he") > 0 && game.hasPlayer((current) => current != player);
	},
	check(event, player) {
		return 1;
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
		const choice = await player
			.chooseControl("cancel2")
			.set("choiceList", choices)
			.set("prompt", get.prompt("zishu_henglan"))
			.set("ai", () => {
				const give = choices.indexOf("分配你的一张牌");
				const move = choices.indexOf("移动场上的一张牌");
				// 默认“分配”：pair=自己+队友，队内无损且自己必进 pair
				// 只在给不起牌或场上有敌方高价值装备（偷装备）时改为移动
				const enemyEquip =
					move >= 0 &&
					game.hasPlayer(
						(cur) => cur != player && cur.isIn() && get.attitude(player, cur) < 0 && cur.getCards("e").some((card) => get.value(card) >= 6)
					);
				if (move >= 0 && (give < 0 || player.countCards("he") <= 1 || enemyEquip)) return move;
				return give >= 0 ? give : 0;
			})
			.forResult();
		if (choice.control == "cancel2") return;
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
				filterCard(card, player) {
					return get.event().zishu_jifan?.[player.playerid]?.includes(card);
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
			.set("ai", (card) => get.value(card))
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

// === 飞戾 ===
zhuoming_feili: {
	audio: 2,
	enable: "phaseUse",
	filter(event, player) {
		const vcard = { name: "juedou", isCard: true, storage: { zhuoming_feili: true } };
		return event.filterCard(vcard, player, event);
	},
	mark: true,
	marktext: "戾",
	init(player) {
		if (!Number.isInteger(player.storage.zhuoming_feili)) {
			player.storage.zhuoming_feili = 0;
		}
	},
	intro: {
		markcount(storage, player) {
			return (player.storage.zhuoming_feili || 0) + 1;
		},
		content(storage, player) {
			const slots = player.storage.zhuoming_feili_slots || [];
			const len = slots.length || 4;
			const state = player.storage.zhuoming_feili || 0;
			let str = `当前：第${get.cnNumber(state + 1)}项（共${get.cnNumber(len)}项）。`;
			str += "序号：" + slots.map((s, i) => `${get.cnNumber(i + 1)}：${s.player === player ? "你" : get.translation(s.player)}`).join("、");
			return str;
		},
	},
	async content(event, trigger, player) {
		const slots = player.storage.zhuoming_feili_slots || (player.storage.zhuoming_feili_slots = []);
		if (!slots.length) {
			slots.push({ player }, { player }, { player }, { player });
			player.updateMarks("zhuoming_feili");
		}
		const state = player.storage.zhuoming_feili || 0;
		const subject = slots[state].player;
		const vcard = { name: "juedou", isCard: true, storage: { zhuoming_feili: true } };
		await subject.chooseUseTarget(vcard, true, false);
	},
	group: ["zhuoming_feili_cycle", "zhuoming_feili_record", "zhuoming_feili_remove"],
	subSkill: {
		cycle: {
			charlotte: true,
			trigger: { player: "useCard" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.card?.storage?.zhuoming_feili;
			},
			async content(event, trigger, player) {
				const slots = player.storage.zhuoming_feili_slots || [];
				const len = slots.length || 4;
				const state = player.storage.zhuoming_feili || 0;
				player.storage.zhuoming_feili = state === len - 1 ? 0 : state + 1;
				player.updateMarks("zhuoming_feili");
				if (state === len - 1) {
					for (const s of slots.slice()) {
						if (s.player?.isIn() && !s.player.isDead()) {
							await s.player.damage(1, null, player);
						}
					}
					await player.draw(2);
				}
			},
		},
		record: {
			charlotte: true,
			priority: 1,
			trigger: { global: "damageAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.card?.storage?.zhuoming_feili && !event.player?.isDead();
			},
			content(event, trigger, player) {
				const slots = player.storage.zhuoming_feili_slots || (player.storage.zhuoming_feili_slots = []);
				if (!slots.length) {
					slots.push({ player }, { player }, { player }, { player });
				}
				const state = player.storage.zhuoming_feili || 0;
				slots[state].player = trigger.player;
				player.updateMarks("zhuoming_feili");
			},
		},
		remove: {
			charlotte: true,
			trigger: { global: "dieAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				const slots = player.storage.zhuoming_feili_slots;
				return slots?.some((s) => s.player === event.player);
			},
			content(event, trigger, player) {
				const slots = player.storage.zhuoming_feili_slots;
				if (!slots) return;
				slots.removeArray(slots.filter((s) => s.player === trigger.player));
				const state = player.storage.zhuoming_feili || 0;
				if (state >= slots.length) {
					player.storage.zhuoming_feili = Math.max(0, slots.length - 1);
				}
				if (!slots.length) {
					slots.push({ player }, { player }, { player }, { player });
					player.storage.zhuoming_feili = 0;
				}
				player.updateMarks("zhuoming_feili");
			},
		},
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 封叛 ===
zhuoming_fengpan: {
	audio: 2,
	trigger: { source: "damageBegin1" },
	direct: true,
	filter(event, player) {
		const target = event.player;
		if (!target?.isIn()) return false;
		if (target.group == player.group) return true;
		const counts = {};
		game.players.forEach((p) => {
			counts[p.group] = (counts[p.group] || 0) + 1;
		});
		return counts[target.group] === Math.max(...Object.values(counts));
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		let num = 0;
		if (target.group == player.group) num++;
		const counts = {};
		game.players.forEach((p) => {
			counts[p.group] = (counts[p.group] || 0) + 1;
		});
		if (counts[target.group] === Math.max(...Object.values(counts))) num++;
		if (!num) return;
		const go = await player
			.chooseBool(get.prompt("zhuoming_fengpan"), `摸${get.cnNumber(num)}张牌并变更势力`)
			.set("ai", () => true)
			.forResult();
		if (!go?.bool) return;
		player.logSkill("zhuoming_fengpan", target);
		await player.draw(num);
		const groups = lib.group.filter((g) => !lib.selectGroup.includes(g) && g != player.group);
		const choice = await player
			.chooseButton(["封叛：选择要变更的势力", [groups.map((g) => ["", "", `group_${g}`]), "vcard"]], true)
			.set("direct", true)
			// 变更势力偏好(设计者指定):魏最优先,其次群;其余势力兜底
			.set("ai", (button) => {
				const g = button.link[2].slice(6);
				if (g === "wei") return 10;
				if (g === "qun") return 5;
				return 1;
			})
			.forResult();
		if (choice?.bool && choice.links?.length) {
			await player.changeGroup(choice.links[0][2].slice(6));
		}
	},
	ai: {
		order: 1,
		result: { source: 1 },
	},
},
// === 烽起 ===
zhuoming_fengqi: {
	audio: 2,
	mark: true,
	marktext: "烽",
	init(player) {
		if (!Number.isInteger(player.storage.zhuoming_fengqi)) {
			player.storage.zhuoming_fengqi = 0;
		}
		if (!Array.isArray(player.storage.zhuoming_fengqi_slots)) {
			player.storage.zhuoming_fengqi_slots = [{ player }];
		}
		if (!player.storage.zhuoming_fengqi_zhoushi) {
			player.storage.zhuoming_fengqi_zhoushi = player;
		}
	},
	intro: {
		markcount(storage, player) {
			const slots = player.storage.zhuoming_fengqi_slots;
			if (!Array.isArray(slots) || !slots.length) return 0;
			return (player.storage.zhuoming_fengqi || 0) + 1;
		},
		content(storage, player) {
			const slots = player.storage.zhuoming_fengqi_slots;
			if (!Array.isArray(slots) || !slots.length) return "当前：无序号。";
			const state = player.storage.zhuoming_fengqi || 0;
			const seqName = (i) => (i < 20 ? String.fromCodePoint(0x2460 + i) : `(${i + 1})`);
			let str = `当前：第${get.cnNumber(state + 1)}项（共${get.cnNumber(slots.length)}项）。`;
			str += "序号：" + slots.map((s, i) => `${seqName(i)}${s.player === player ? "你" : get.translation(s.player)}`).join("、");
			return str;
		},
	},
	trigger: { global: "useCardAfter" },
	direct: true,
	filter(event, player) {
		if (get.name(event.card) != "sha" || !event.player?.isIn()) return false;
		const slots = player.storage.zhuoming_fengqi_slots;
		if (!Array.isArray(slots) || !slots.length) return false;
		const state = player.storage.zhuoming_fengqi || 0;
		if (state >= slots.length || slots[state].player !== event.player) return false;
		return slots.some((s) => s.player?.isIn() && s.player.countCards("hes", (card) => s.player.canRecast(card)));
	},
	async content(event, trigger, player) {
		const chooser = trigger.player;
		const slots = player.storage.zhuoming_fengqi_slots;
		const seqName = (i) => (i < 20 ? String.fromCodePoint(0x2460 + i) : `(${i + 1})`);
		const names = slots.map((s, i) => seqName(i) + (s.player === chooser ? "你" : get.translation(s.player))).join("");
		const result = await chooser
			.chooseBool(`烽起：是否发动？${names}，使用【杀】后，可以令所有序号内角色各重铸一至二张牌，各类型的唯一失去者可以使用其失去的同类型牌`)
			.set("ai", () => {
				return slots.some((s) => s.player === chooser && s.player.countCards("hes", (card) => s.player.canRecast(card)));
			})
			.forResult();
		if (result.bool) {
			await chooser.logSkill("zhuoming_fengqi");
			// 锁定技：被连续发动两次后，周始发动者改为后者
			player.storage.zhuoming_fengqi_acts = (player.storage.zhuoming_fengqi_acts || 0) + 1;
			player.storage.zhuoming_fengqi_declines = { count: 0, player: null };
			if (player.storage.zhuoming_fengqi_acts >= 2 && player.storage.zhuoming_fengqi_zhoushi !== chooser) {
				player.storage.zhuoming_fengqi_zhoushi = chooser;
				game.log(chooser, "成为了", "#g【烽起】", "的周始发动者");
			}
			// 所有序号内角色各重铸一至二张牌
			// 同一角色可能在序号中出现多次（周始允许重复），按角色聚合其失去的牌；
			// 否则同一角色会被算成多个“失去者”，导致“唯一失去者”判定失效
			const lost = new Map();
			for (const s of slots) {
				const current = s.player;
				if (!current?.isIn()) continue;
				const max = Math.min(2, current.countCards("hes", (card) => current.canRecast(card)));
				if (!max) continue;
				const recast = await current
					.chooseCard("hes", [1, max], true, max > 1 ? "烽起：请重铸一至二张牌" : "烽起：请重铸一张牌")
					.set("filterCard", (card, p) => p.canRecast(card))
					.set("ai", (card) => 6 - get.value(card))
					.forResult();
				if (recast?.cards?.length) {
					await current.recast(recast.cards);
					if (!lost.has(current)) lost.set(current, []);
					lost.get(current).push(...recast.cards);
				}
			}
			// ⚠️ 执行顺序（由「周始」的定义决定）：
			//   ① 重铸（上）→ ② 周始（本轮序号走完，标志新一周开始）→ ③ 推进序号（转换状态）
			//   → ④ 唯一失去者用其失去的同类型牌。
			// 关键点：③ 必须在 ④ 之前。若推进放到最后，重铸出的【杀】被 ④ 使用时技能状态仍停在旧序号，
			// 该【杀】结算后会再次满足 filter（同一 chooser、同一序号）→ 二次发动 → 又重铸 → 插入结算/递归。
			const curState = player.storage.zhuoming_fengqi || 0;
			const wrapped = curState >= slots.length - 1;
			// ② 周始：本轮走完 → 周始发动者令一名角色弃置一种类型的所有牌，然后添加一个内容为其的序号
			if (wrapped && slots.length) {
				const initiator = player.storage.zhuoming_fengqi_zhoushi;
				if (initiator?.isIn() && game.hasPlayer((current) => current.countCards("he") > 0)) {
					const choose = await initiator
						// filterTarget 签名是 (card, player, target)，第二个参数是发起者，不能写成 (card, target)
						.chooseTarget(true, "周始：请选择一名角色，令其弃置一种类型的所有牌", (card, player, target) => target.isIn() && target.countCards("he") > 0)
						.set("ai", (target) => -get.attitude(get.player(), target) * target.countCards("he"))
						.forResult();
					const zsTarget = choose.targets?.[0];
					if (zsTarget?.isIn()) {
						const cats = [...new Set(zsTarget.getCards("he").map((card) => lib.skill.zhuoming_fengqi.getCat(card)))];
						const catMap = {};
						for (const cat of cats) {
							catMap[lib.skill.zhuoming_fengqi.catName(cat)] = cat;
						}
						const controls = Object.keys(catMap);
						let cat = catMap[controls[0]];
						if (controls.length > 1) {
							const ctrl = await initiator
								.chooseControl(controls)
								.set("prompt", `周始：请选择弃置${get.translation(zsTarget)}的一种类型`)
								.set("ai", () => {
									let best = controls[0];
									let bestVal = -1;
									for (const name of controls) {
										const val = zsTarget.getCards("he", (card) => lib.skill.zhuoming_fengqi.getCat(card) === catMap[name]).reduce((sum, card2) => sum + get.value(card2, zsTarget), 0);
										if (val > bestVal) {
											bestVal = val;
											best = name;
										}
									}
									return best;
								})
								.forResult();
							cat = catMap[ctrl.control] ?? cat;
						}
						const zsCards = zsTarget.getCards("he", (card) => lib.skill.zhuoming_fengqi.getCat(card) === cat);
						if (zsCards.length) {
							await zsTarget.discard(zsCards);
						}
						slots.push({ player: zsTarget });
						game.log("#g【烽起】", "添加了序号：", zsTarget);
					}
				}
			}
			// ③ 推进序号（转换状态）：在「唯一失去者用牌」之前完成，避免插入结算
			player.storage.zhuoming_fengqi = wrapped ? 0 : curState + 1;
			player.updateMarks("zhuoming_fengqi");
			// ④ 各类型的唯一失去者可以使用其失去的同类型牌
			for (const cat of ["basic", "trick", "equip"]) {
				const owners = [...lost].filter(([cur, cards]) => cards.some((card) => lib.skill.zhuoming_fengqi.getCat(card) === cat));
				if (owners.length !== 1) continue;
				const [loser, cards] = owners[0];
				if (!loser.isIn()) continue;
				for (const card of cards) {
					// 用牌途中 loser 可能死亡（如使用【决斗】/伤害牌），后续牌不再询问
					if (!loser.isIn()) break;
					if (lib.skill.zhuoming_fengqi.getCat(card) !== cat) continue;
					if (get.position(card, true) != "d") continue;
					if (!game.hasPlayer((target) => loser.canUse(card, target))) continue;
					const useBool = await loser
						.chooseBool(`烽起：是否使用你重铸失去的${lib.skill.zhuoming_fengqi.catName(cat)}（${get.translation(card)}）？`)
						.set("ai", () => loser.getUseValue(card) > 0)
						.forResult();
					if (!useBool.bool) continue;
					// addCount:false：与原生「使用弃置牌」写法一致（离论/柯笛），不计次数、不受次数限制
					await loser.chooseUseTarget(true, card, false);
				}
			}
		} else {
			// 锁定技：被连续拒绝发动两次后，删去前者的序号及内容
			const decl = player.storage.zhuoming_fengqi_declines || (player.storage.zhuoming_fengqi_declines = { count: 0, player: null });
			decl.count++;
			player.storage.zhuoming_fengqi_acts = 0;
			if (decl.count >= 2) {
				const former = decl.player;
				const idx = former ? slots.findIndex((s) => s.player === former) : -1;
				if (idx >= 0) {
					slots.splice(idx, 1);
					if (idx < (player.storage.zhuoming_fengqi || 0)) {
						player.storage.zhuoming_fengqi = Math.max(0, player.storage.zhuoming_fengqi - 1);
					}
					if ((player.storage.zhuoming_fengqi || 0) >= slots.length) {
						player.storage.zhuoming_fengqi = 0;
					}
					game.log("#g【烽起】", "删去了", former, "的序号");
				}
				decl.count = 1;
			}
			decl.player = chooser;
		}
		player.updateMarks("zhuoming_fengqi");
	},
	group: ["zhuoming_fengqi_remove"],
	subSkill: {
		remove: {
			charlotte: true,
			name: "烽起",
			trigger: { global: "dieAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				const slots = player.storage.zhuoming_fengqi_slots;
				return Array.isArray(slots) && slots.some((s) => s.player === event.player);
			},
			content(event, trigger, player) {
				const slots = player.storage.zhuoming_fengqi_slots;
				const dead = trigger.player;
				let pointer = player.storage.zhuoming_fengqi || 0;
				for (let i = slots.length - 1; i >= 0; i--) {
					if (slots[i].player === dead) {
						slots.splice(i, 1);
						if (i < pointer) pointer = Math.max(0, pointer - 1);
					}
				}
				if (pointer >= slots.length) {
					pointer = Math.max(0, slots.length - 1);
				}
				player.storage.zhuoming_fengqi = pointer;
				player.updateMarks("zhuoming_fengqi");
				game.log("#g【烽起】", "删去了", dead, "的序号");
			},
		},
	},
	getCat(card) {
		const type = get.type(card);
		if (type === "equip") return "equip";
		if (type === "basic") return "basic";
		return "trick";
	},
	catName(cat) {
		if (cat === "equip") return "装备牌";
		if (cat === "basic") return "基本牌";
		return "锦囊牌";
	},
},
// === 浮乱 ===
zhuoming_fuluan: {
	audio: 2,
	groupSkill: "qun",
	trigger: { player: "phaseZhunbeiBegin" },
	filter(event, player) {
		if (player.group != "qun") return false;
		return game.hasPlayer((current) => current != player);
	},
	async content(event, trigger, player) {
		const max = new Set(game.players.filter((p) => p != player).map((p) => p.group)).size;
		const result = await player
			.chooseTarget({
				filterTarget(card, player2, target) {
					// 所选角色势力互不相同（同晦默）；此处目标须为其他角色
					return target != player2 && target.group != "unknown" && !ui.selected.targets.some((current) => current.group == target.group);
				},
				selectTarget: [1, Math.max(1, max)],
				complexTarget: true,
				prompt: "浮乱：选择任意名势力各不相同的其他角色议事",
				ai(target) {
					const p = get.player();
					return get.attitude(p, target) < 0 ? 1 : 0.1;
				},
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) return;
		const targets = result.targets;
		const debate = await player.chooseToDebate(targets).forResult();
		if (!debate?.bool) return;
		if (debate.opinion == "black") {
			const blackTargets = (debate.black || []).map((arr) => arr[0]).filter((t) => t?.isIn());
			if (!blackTargets.length) return;
			const t2 = await player
				.chooseTarget("浮乱：对一名意见为黑色的角色造成1点伤害", (card, p, target) => blackTargets.includes(target))
				.set("ai", (target) => get.damageEffect(target, get.player(), get.player()))
				.forResult();
			if (t2?.bool && t2.targets?.length) {
				player.logSkill("zhuoming_fuluan", t2.targets[0]);
				await t2.targets[0].damage(1, null, player);
			}
		} else {
			const redCards = (debate.red || []).map((arr) => arr[1]);
			if (redCards.length) {
				player.logSkill("zhuoming_fuluan");
				await player.gain(redCards, "gain2");
			}
		}
	},
},
// === 功延 ===
zhuoming_gongyan: {
	audio: 2,
	locked: true,
	mark: true,
	marktext: "功",
	intro: {
		markcount(storage) {
			// 返回字符串：引擎 if (num) 判真，数字 0 会被隐藏，转字符串才能让 0 显示
			return String(typeof storage === "number" ? storage : 2);
		},
		content(storage) {
			return `本局游戏你的摸牌阶段摸牌数为${get.cnNumber(typeof storage === "number" ? storage : 2)}。`;
		},
	},
	init(player) {
		if (typeof player.storage.zhuoming_gongyan !== "number") {
			player.storage.zhuoming_gongyan = 2;
		}
	},
	onremove: true,
	shaAvailable(player) {
		let num = 0;
		for (const card of player.getCards("hs")) {
			if (get.name(card) != "sha") continue;
			if (game.hasPlayer((current) => lib.filter.targetEnabled2(card, player, current) && lib.filter.targetInRange(card, player, current))) num++;
		}
		return num;
	},
	// 致命伤害 +1、本轮对同一角色的第二次伤害 +1，两者同时满足则 +2（可叠加）
	gongyanGain(player, evt) {
		let delta = 0;
		if (evt.player.hp <= 0) delta++;
		// 本次伤害已先入 sourceDamage 表（content.js:11112）后才派发 damage 触发，故本轮该角色的记录数为 2 即"第二次"
		if (player.getRoundHistory("sourceDamage", (e) => e.player === evt.player).length === 2) delta++;
		return delta;
	},
	group: ["zhuoming_gongyan_draw", "zhuoming_gongyan_deadly", "zhuoming_gongyan_guard", "zhuoming_gongyan_empty"],
	subSkill: {
		draw: {
			charlotte: true,
			name: "功延",
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "phaseDrawBegin2" },
			filter(event, player) {
				return !event.numFixed;
			},
			content(event, trigger, player) {
				const num = player.storage.zhuoming_gongyan;
				trigger.num = typeof num === "number" ? num : 2;
			},
		},
		deadly: {
			charlotte: true,
			name: "功延",
			forced: true,
			trigger: { source: "damage" },
			filter(event, player) {
				return event.player !== player && get.info("zhuoming_gongyan").gongyanGain(player, event) > 0;
			},
			content(event, trigger, player) {
				const delta = get.info("zhuoming_gongyan").gongyanGain(player, trigger);
				if (!delta) return;
				const num = player.storage.zhuoming_gongyan;
				player.storage.zhuoming_gongyan = (typeof num === "number" ? num : 2) + delta;
				player.updateMarks("zhuoming_gongyan");
			},
		},
		guard: {
			charlotte: true,
			name: "功延",
			forced: true,
			trigger: { player: "damageBegin4" },
			filter(event, player) {
				return player.hp + player.hujia <= event.num;
			},
			content(event, trigger, player) {
				trigger.cancel();
				const num = player.storage.zhuoming_gongyan;
				const now = typeof num === "number" ? num : 2;
				if (now > 0) {
					player.storage.zhuoming_gongyan = now - 1;
					player.updateMarks("zhuoming_gongyan");
				}
			},
		},
		empty: {
			charlotte: true,
			name: "功延",
			forced: true,
			trigger: { player: "phaseDrawAfter" },
			filter(event, player) {
				// 摸牌阶段被跳过时引擎只派发 phaseDrawSkipped，不会走到这里
				const drew = player
					.getHistory("gain", (evt) => evt.getParent()?.name == "draw" && evt.getParent("phaseDraw") == event)
					.reduce((sum, evt) => sum + evt.cards.length, 0);
				return drew === 0;
			},
			async content(event, trigger, player) {
				const info = get.info("zhuoming_gongyan");
				if (info.shaAvailable(player) < 2) {
					await player.die();
					return;
				}
				const result = await player
					.chooseControl("使用两张【杀】", "死亡")
					.set("prompt", "功延：你本摸牌阶段未摸牌，使用两张【杀】或死亡")
					.set("ai", () => "使用两张【杀】")
					.forResult();
				if (result?.control != "使用两张【杀】") {
					await player.die();
					return;
				}
				for (let i = 0; i < 2; i++) {
					if (!player.isIn() || !info.shaAvailable(player)) break;
					const used = await player
						.chooseToUse({
							prompt: `功延：请使用第${get.cnNumber(i + 1)}张【杀】`,
							position: "hs",
							targetRequired: true,
							addCount: false,
							filterCard(card) {
								return get.name(card) == "sha" && lib.filter.cardEnabled(card, player, "forceEnable");
							},
							ai1(card) {
								return 10 + get.cacheOrder(card);
							},
						})
						.forResult();
					if (!used?.bool) break;
				}
			},
		},
	},
},
// === 横驰 ===
zhuoming_hengchi: {
	audio: 2,
	enable: "phaseUse",
	filter(event, player) {
		const used = player.storage.zhuoming_hengchi_used || [];
		if (used.includes(player.countCards("h"))) return false;
		// 若你的手牌数唯一（没有其他角色与你手牌数相同）
		if (!player.countCards("h")) return false;
		return !game.hasPlayer((current) => current !== player && current.countCards("h") === player.countCards("h"));
	},
	onuse(result, player) {
		if (!Array.isArray(player.storage.zhuoming_hengchi_used)) {
			player.storage.zhuoming_hengchi_used = [];
		}
		const n = player.countCards("h");
		if (!player.storage.zhuoming_hengchi_used.includes(n)) {
			player.storage.zhuoming_hengchi_used.push(n);
		}
		player.updateMarks("zhuoming_hengchi");
	},
	mark: true,
	marktext: "驰",
	intro: {
		content(storage, player) {
			const used = (player.storage.zhuoming_hengchi_used || []).slice().sort((a, b) => a - b);
			return `本阶段已使用的手牌数：${used.length ? used.map((n) => get.cnNumber(n)).join("、") : "无"}`;
		},
	},
	async content(event, trigger, player) {
		const cards = player.getCards("h");
		if (!cards.length) return;
		// 你可以重铸所有手牌
		const bool = await player
			.chooseBool("横驰：是否重铸所有手牌？")
			.set("ai", () => {
				const needs = lib.skill.zhuoming_hengchi.getComboNeeds(player);
				if (needs.some((check) => cards.some((card) => check(card, player)))) return true;
				return cards.some((card) => get.value(card) < 5);
			})
			.forResult();
		if (!bool.bool) return;
		await player.recast(cards);
		const recastCards = cards.filter((card) => get.position(card, true) == "d");
		if (!recastCards.length) return;
		// 使用其中一张符合拥有的连招技中当前连招进度的牌
		const needs = lib.skill.zhuoming_hengchi.getComboNeeds(player);
		const matched = needs.length ? recastCards.filter((card) => needs.some((check) => check(card, player))) : [];
		if (matched.length) {
			const choose = await player
				.chooseButton(["横驰：选择使用一张符合连招进度的牌", [matched, "card"]], true)
				.set("ai", (button) => player.getUseValue(button.link))
				.forResult();
			const card = choose.links?.[0];
			if (card && get.position(card, true) == "d") {
				await player.chooseUseTarget(card, true, "nopopup");
			}
			return;
		}
		// 否则你将其中一张牌当作-1马置入一名角色的任意装备栏（可替换原装备）
		const chooseCard = await player
			.chooseButton(["横驰：选择一张重铸的牌当作-1马", [recastCards, "card"]], true)
			.set("ai", (button) => 4 - get.value(button.link))
			.forResult();
		const card = chooseCard.links?.[0];
		if (!card || get.position(card, true) != "d") return;
		const canEquip = (current) => {
			for (let i = 0; i <= 5; i++) {
				if (current.hasEquipableSlot(i)) return true;
			}
			return false;
		};
		if (!game.hasPlayer((current) => canEquip(current))) return;
		const chooseTarget = await player
			.chooseTarget(true, "横驰：请选择一名角色，置入其任意装备栏", (cardx, target) => canEquip(target))
			.set("ai", (target) => {
				if (target === player) {
					return [4, 3, 5, 1, 2, 0].some((i) => player.hasEmptySlot(i)) ? 8 : 2;
				}
				if (get.attitude(player, target) < 0) return Math.min(8, target.countCards("e") * 2);
				return 0;
			})
			.forResult();
		const target = chooseTarget.targets[0];
		const slots = [];
		for (let i = 0; i <= 5; i++) {
			if (target.hasEquipableSlot(i)) slots.push(`equip${i}`);
		}
		const ctrl = await player
			.chooseControl(slots)
			.set("prompt", `横驰：请选择置入${get.translation(target)}的哪个装备栏`)
			.set("ai", () => {
				const empty = [4, 3, 5, 1, 2, 0].find((i) => target.hasEmptySlot(i));
				return empty != null ? `equip${empty}` : slots[0];
			})
			.forResult();
		const slot = ctrl.control;
		// 重铸牌在弃牌堆中无归属，equip不会搬运：先取回手中，让装备流程正常完成“弃牌堆→装备栏”的转移
		await player.gain(card, "gain2");
		const vcard = get.autoViewAs({ name: "zhuoming_hengchi_card" }, [card]);
		vcard.subtypes = [slot];
		game.log(player, "将", card, "当作", "#y【横驰】", "置入了", target, "的", "#g" + get.translation(slot) + "栏");
		await target.equip(vcard);
	},
	getComboNeeds(player) {
		const needs = [];
		for (const skill of player.getSkills()) {
			const info = lib.skill[skill];
			if (!info?.comboSkill) continue;
			if (typeof info.comboNeed === "function") {
				const check = info.comboNeed(player);
				if (check) needs.push(check);
			}
		}
		return needs;
	},
	group: ["zhuoming_hengchi_clear"],
	subSkill: {
		clear: {
			charlotte: true,
			name: "横驰",
			trigger: { player: "phaseUseBegin" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return player.storage.zhuoming_hengchi_used?.length;
			},
			content(event, trigger, player) {
				player.storage.zhuoming_hengchi_used = [];
				player.updateMarks("zhuoming_hengchi");
			},
		},
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 傀术 ===
zhuoming_kuishu: {
	audio: 2,
	direct: true,
	trigger: { player: "phaseDrawBegin1" },
	filter(event, player) {
		if (event.numFixed) {
			return false;
		}
		const card = get.autoViewAs({ name: "tiesuo", isCard: true });
		return game.hasPlayer(current => player.canUse(card, current));
	},
	async content(event, trigger, player) {
		const goon = await player
			.chooseBool("傀术：是否放弃摸牌，改为视为使用一张【铁索连环】？", "然后令两名目标之间的所有角色依次弃置若干牌，你可以摸牌，以令摸弃牌数之和为四")
			.set("ai", () => {
				const card = get.autoViewAs({ name: "tiesuo", isCard: true });
				return game.hasPlayer(current => current !== player && get.effect(current, card, player, player) > 0);
			})
			.forResult();
		if (!goon.bool) {
			return;
		}
		player.logSkill("zhuoming_kuishu");
		trigger.changeToZero();
		const use = await player
			.chooseUseTarget({
				card: get.autoViewAs({ name: "tiesuo", isCard: true }),
				forced: true,
				addCount: false,
				prompt: "傀术：视为使用一张【铁索连环】，选择目标",
			})
			.forResult();
		if (!use.bool) {
			return;
		}
		const targets = use.targets || [];
		// 只选择了一名目标：不执行后续
		if (targets.length < 2) {
			return;
		}
		const between = lib.zhuomingKuishuBetween(targets[0], targets[1]);
		let total = 0;
		for (const target of between) {
			if (!target.isIn()) {
				continue;
			}
			const max = target.countDiscardableCards(target, "he");
			if (max <= 0) {
				continue;
			}
			// 若干 = 大于0的正整数：只要还有牌，就必须至少弃置一张
			const discard = await target
				.chooseToDiscard("he", true, [1, max], `傀术：请弃置至少一张牌（至多${get.cnNumber(max)}张）`)
				.set("ai", card => -get.value(card))
				.forResult();
			if (discard.cards?.length) {
				total += discard.cards.length;
			}
		}
		// 弃牌数之和已达到四：不执行后续
		if (total >= 4) {
			return;
		}
		const num = 4 - total;
		const draw = await player
			.chooseBool(`傀术：是否摸${get.cnNumber(num)}张牌？`, `已弃置${get.cnNumber(total)}张牌，摸${get.cnNumber(num)}张牌后二者之和为四`)
			.set("ai", () => true)
			.forResult();
		if (draw.bool) {
			await player.draw(num);
		}
	},
	ai: {
		order: 1,
	},
},
// === 卷陇 ===
zhuoming_juanlong: {
	audio: 2,
	limited: true,
	skillAnimation: true,
	animationColor: "orange",
	trigger: { player: "phaseDiscardBefore" },
	// 限定技珍贵:仅当本阶段必然重弃手牌(手牌数>手牌上限)时才值得发动
	check(event, player) {
		return player.countCards("h") > player.getHandcardLimit();
	},
	async content(event, trigger, player) {
		player.awakenSkill(event.name);
		trigger.cancel();
		const deadBefore = game.dead.length;
		// 开启全流程"成为牌的目标"计数（不限杀——杀可能触发其他技能使用其他牌指定目标）
		player.storage.zhuoming_juanlong_counting = true;
		player.storage.zhuoming_juanlong_targetCount = {};
		player.storage.zhuoming_juanlong_hpLost = [];
		player.addSkill("zhuoming_juanlong_count");
		try {
			await player.draw(4);
			// 分配若干手牌（共创式单对话框：已分配的手牌变灰，剩余可继续分配；首轮强制保证"若干"至少一张）
			const give_map = new Map();
			const allAssigned = [];
			let first = true;
			while (player.hasCard((card) => !card.hasGaintag("zhuoming_juanlong_assigned"), "h")) {
				const rest = player.countCards("h", (card) => !card.hasGaintag("zhuoming_juanlong_assigned"));
				const result = await player
					.chooseCardTarget({
						prompt: "卷陇：请选择要分配的卡牌和目标" + (first ? "" : "（可点击取消结束分配）"),
						filterCard(card) {
							return !card.hasGaintag("zhuoming_juanlong_assigned");
						},
						selectCard: [1, rest],
						position: "h",
						filterTarget: true,
						forced: first,
						ai1(card) {
							if (!ui.selected.cards.length) return 1;
							return 0;
						},
						ai2(target) {
							const player2 = get.player(), card = ui.selected.cards[0];
							if (!card) return 0;
							const val = target.getUseValue(card);
							if (val > 0) return val * get.attitude(player2, target) * 2;
							return get.value(card, target) * get.attitude(player2, target);
						},
					})
					.forResult();
				if (!result?.bool || !result.cards?.length || !result.targets?.length) {
					if (!first) break;
					continue;
				}
				first = false;
				const { cards: assignedCards, targets: [target] } = result;
				player.addGaintag(assignedCards, "zhuoming_juanlong_assigned");
				allAssigned.addArray(assignedCards);
				give_map.set(target, (give_map.get(target) || []).concat(assignedCards));
			}
			if (!give_map.size) return;
			const gain_list = [];
			for (const [target, cards] of give_map) {
				if (!target.isIn()) continue;
				player.line(target, "green");
				gain_list.push([target, cards]);
			}
			const cards2 = Array.from(give_map.values()).flat();
			await game.loseAsync({ gain_list, giver: player, player, cards: cards2, animate: "giveAuto" }).setContent("gaincardMultiple");
			player.removeGaintag("zhuoming_juanlong_assigned", allAssigned);
			// 因此获得至少三张牌的角色可以使用若干【杀】
			for (const [target, cards] of give_map) {
				if (cards.length < 3 || !target.isIn()) continue;
				while (target.isIn()) {
					const next = target.chooseToUse("卷陇：你可以使用一张【杀】（或点击“取消”结束）", { name: "sha" });
					next.set("addCount", false);
					const res = await next.forResult();
					if (!res?.bool) break;
				}
			}
		} finally {
			player.removeSkill("zhuoming_juanlong_count");
			delete player.storage.zhuoming_juanlong_counting;
			delete player.storage.zhuoming_juanlong_targetCount;
			delete player.storage.zhuoming_juanlong_hpLost;
		}
		// 因此死亡至少一名角色后重置此技能
		if (game.dead.length > deadBefore && player.isIn()) {
			player.restoreSkill(event.name);
			game.log(player, "重置了", "#g【" + get.translation(event.name) + "】");
		}
	},
	subSkill: {
		count: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			// 流程内全局监听：任何角色成为使用牌的目标即计数
			trigger: { global: "useCardToTarget" },
			filter(event, player) {
				return player.storage.zhuoming_juanlong_counting && event.target?.isIn();
			},
			async content(event, trigger, player) {
				const target = trigger.target;
				const key = target.playerid;
				const map = player.storage.zhuoming_juanlong_targetCount;
				map[key] = (map[key] || 0) + 1;
				// 该流程中第二次成为牌的目标后，失去一点体力（每人至多一次）
				if (map[key] >= 2 && !player.storage.zhuoming_juanlong_hpLost.includes(key) && target.isIn()) {
					player.storage.zhuoming_juanlong_hpLost.push(key);
					await target.loseHp(1);
				}
			},
		},
	},
},
// === 儡阵 ===
zhuoming_leizhen: {
	audio: 2,
	// 印牌技（不是出牌阶段的主动技）：两条印牌途径每轮各限一次
	//   ① 队列：将某队列（连续座次的至少两名**横置**角色）中角色的各一张牌当一张普通锦囊牌**使用**
	//   ② 被围攻：将某被围攻角色（上下家都横置、自己未横置）的最后一张手牌当一张基本牌**使用或打出**
	// 素材都在其他角色的区域里，超出 viewAs 的 position 能力 ⇒ 只能走
	// chooseButton + backup.precontent 自己搬牌（先例：本扩〖火宴〗、〖败嗣〗）
	enable: ["chooseToUse", "chooseToRespond"],
	hiddenCard(player, name) {
		// 打出窗（南蛮/决斗要【杀】、万箭要【闪】）与濒死求桃窗的"开窗预检"通行证：
		// 缺了它，hasSha/hasShan/canSave 会在开窗前就把你当"没牌"跳过
		const type = get.type(name);
		if (type == "basic") return lib.zhuomingLeizhenCanBasic(player);
		// 无懈窗：无懈是普通锦囊，走①途径
		if (name == "wuxie") return lib.zhuomingLeizhenCanTrick(player);
		return false;
	},
	// 候选牌面缓存到事件上（同〖火宴〗xiaobai_huoyan）：本钩子在 game.check() 之前跑，
	// filter 与 dialog 共用同一份。使用窗与打出窗是两套 content，两个钩子都要挂。
	onChooseToUse(event) {
		lib.zhuomingLeizhenPrepare(event);
	},
	onChooseToRespond(event) {
		lib.zhuomingLeizhenPrepare(event);
	},
	filter(event, player) {
		// 技能已点选后 backup 会接管 event.filterCard，这里不能再用它判
		if (event.skill == "zhuoming_leizhen" || event._skill == "zhuoming_leizhen") return true;
		return (event.zhuoming_leizhen || []).length > 0;
	},
	chooseButton: {
		dialog(event, player) {
			return ui.create.dialog("儡阵", [event.zhuoming_leizhen || [], "vcard"]);
		},
		filter(button, player) {
			const evt = get.event().getParent();
			return evt.filterCard(new lib.element.VCard({ name: button.link[2], nature: button.link[3], isCard: true }), player, evt);
		},
		check(button) {
			const evt = get.event().getParent();
			const player = get.player();
			const vcard = new lib.element.VCard({ name: button.link[2], nature: button.link[3], isCard: true });
			// 打出窗里"能响应"本身就是满分，再按牌面价值微调
			if (evt.name == "chooseToRespond") return 10 + player.getUseValue(vcard);
			return player.getUseValue(vcard);
		},
		backup(links, player) {
			return {
				audio: "zhuoming_leizhen",
				// 无素材印牌三件套（filterCard + selectCard:-1 + viewAs）：底牌在 precontent 里自己搬
				filterCard: () => false,
				selectCard: -1,
				viewAs: {
					name: links[0][2],
					nature: links[0][3] || "",
					isCard: true,
				},
				popname: true,
				async precontent(event, trigger, player2) {
					const name = event.result.card.name;
					const nature = event.result.card.nature || "";
					const isBasic = get.type(name) == "basic";
					const cards = isBasic ? await lib.zhuomingLeizhenPickBasic(player2, name) : await lib.zhuomingLeizhenPickTrick(player2, name);
					if (!cards || !cards.length) {
						// 两条收尾都会看 cancel：chooseToUse 与 chooseToRespond 都 event.goto(0) 重开窗
						event.result.cancel = true;
						return;
					}
					event.result.card = get.autoViewAs({ name: name, nature: nature, isCard: true, storage: { zhuoming_leizhen: true } }, cards);
					event.result.cards = cards;
					lib.zhuomingLeizhenMarkUsed(player2, isBasic ? "basic" : "trick");
				},
			};
		},
		prompt(links) {
			if (get.type(links[0][2]) == "basic") {
				return `儡阵：将一名被围攻角色的最后一张手牌当【${get.translation(links[0][2])}】使用或打出`;
			}
			return `儡阵：将一条队列中角色的各一张牌当【${get.translation(links[0][2])}】使用`;
		},
	},
	ai: {
		order: 4,
		// 本技能只印基本牌；respondSha/respondShan/save 是"使用/打出"双用开关，
		// enable 两个窗都挂 ⇒ 哪个 arg 都不用拒
		respondSha: true,
		respondShan: true,
		save: true,
		skillTagFilter(player) {
			return lib.zhuomingLeizhenCanBasic(player);
		},
	},
	// 记账键是 zhuoming_leizhen_used，onremove:true 只会删 zhuoming_leizhen，所以自己清
	onremove(player) {
		delete player.storage.zhuoming_leizhen_used;
	},
},
// === 裂宗 ===
zhuoming_liezong: {
	audio: 2,
	enable: "phaseUse",
	seatRelated: true,
	trigger: {
		player: ["damageAfter", "recoverAfter"],
	},
	filter(event, player, name) {
		// 防重入：content 中用牌造成的伤害/回复会再次派发 damageAfter/recoverAfter，
		// 此时 _used 尚未落到行尾，“失效”未生效，AI 托管会无限嵌套发动
		if (player.storage.zhuoming_liezong_running) return false;
		if (player.hasSkill("zhuoming_liezong_used")) return false;
		if (player.countCards("he") === 0) return false;
		const no1 = qunyou_no1Player();
		if (!no1) return false;
		if (name === "damageAfter") {
			return player.countCards("e") >= no1.countCards("e");
		}
		if (name === "recoverAfter") {
			return no1.hp <= player.hp;
		}
		return true;
	},
	mark: true,
	marktext: "裂",
	intro: {
		content(storage, player) {
			return `本回合弃牌堆中伤害牌数：${lib.qunyou_damageCardInDiscardThisRound()}`;
		},
	},
	async content(event, trigger, player) {
		player.storage.zhuoming_liezong_running = true;
		try {
			const no1 = lib.qunyou_no1Player();
			const both = no1 && player.countCards("e") >= no1.countCards("e") && no1.hp <= player.hp;
			if (both) {
				const result = await player
					.chooseCard("h", "裂宗：使用一张手牌", true)
					.set("ai", (card) => {
						const p = get.player();
						return p.getUseValue(card);
					})
					.forResult();
				if (!result?.bool || !result.cards?.length) return;
				await player.chooseUseTarget(result.cards[0], true, false);
			} else {
				const result = await player
					.chooseToDiscard("裂宗：弃置一张牌", 1, "he", true)
					.set("ai", (card) => -get.value(card))
					.forResult();
				if (!result?.bool) return;
				// chooseToDiscard 默认已经弃置（content.js:5461-5477），不能再 discard 一次。
			}
			const X = lib.qunyou_damageCardInDiscardThisRound();
			const maxHand = Math.max(...game.players.map((p) => p.countCards("h")));
			if (X > 0 && maxHand - player.countCards("h") <= X) {
				player.logSkill("zhuoming_liezong");
				await player.draw(X);
				// 「此阶段此技能失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("zhuoming_liezong_used", "zhuoming_liezong");
				player.addTempSkill("zhuoming_liezong_used", "phaseAfter");
				player.addTempSkill("zhuoming_liezong_effect", "phaseAfter");
			}
		} finally {
			delete player.storage.zhuoming_liezong_running;
		}
	},
	subSkill: {
		used: {
			charlotte: true,
			sub: true,
			onremove(player) {
				player.enableSkill("zhuoming_liezong_used");
			},
		},
		effect: {
			charlotte: true,
			mod: {
				cardUsable(card, player, num) {
					return Infinity;
				},
				targetInRange(card, player, target, now) {
					return true;
				},
			},
		},
	},
	ai: {
		order: 5,
		result: {
			player(player) {
				// 摸 X 条件不可能达成时不主动发动（否则 AI 会反复发动白白弃牌）：
				// X=0 直接否定；按弃一张手牌后的手牌数模拟“成为最多”判定
				const X = qunyou_damageCardInDiscardThisRound();
				if (X <= 0) return -1;
				const maxHand = Math.max(...game.players.map((p) => p.countCards("h")));
				return maxHand - Math.max(0, player.countCards("h") - 1) <= X ? 1 : -1;
			},
		},
	},
},
// === 遣通 ===
zhuoming_quantong: {
	audio: 2,
	groupSkill: "wei",
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		if (player.group != "wei") return false;
		return game.hasPlayer((current) => current != player);
	},
	async content(event, trigger, player) {
		const result = await player
			.chooseTarget("遣通：令一名其他角色对你发动【驱虎】", (card, p, target) => target != p)
			.set("ai", (target) => {
				const p = get.player();
				return -get.attitude(p, target);
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) return;
		const target = result.targets[0];
		player.logSkill("zhuoming_quantong", target);
		const next = game.createEvent("quhu", false, event);
		next.player = target;
		next.target = player;
		next.setContent(lib.skill.quhu.content);
		await next;
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 朔骋 ===
zhuoming_shuocheng: {
	audio: 2,
	comboSkill: true,
	getLastUsed(player, event) {
		var history = player.getAllHistory("useCard");
		var index;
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
	isSelfOnly(evt, player) {
		return evt?.targets?.length === 1 && evt.targets[0] === player;
	},
	comboNeed(player) {
		const info = lib.skill.zhuoming_shuocheng;
		if (info.isSelfOnly(info.getLastUsed(player), player)) {
			// 连招进度：已达成“自己为唯一目标的牌”，下一张需要“其他角色为唯一目标的牌”
			return (card) => game.hasPlayer((target) => target !== player && player.canUse(card, target));
		}
		// 连招进度：需要“自己为唯一目标的牌”
		return (card) => player.canUse(card, player);
	},
	getX(player) {
		// 「场上的武器牌和-1马总数」：遍历所有存活角色的装备区，
		// equip1 = 武器栏，equip4 = -1马栏（非只统计自己或攻击范围内的角色）。
		let num = 0;
		for (const current of game.players) {
			if (!current.isIn()) continue;
			num += current.countCards("e", (card) => {
				const subtype = get.subtype(card);
				return subtype == "equip1" || subtype == "equip4";
			});
		}
		return Math.max(1, num);
	},
	trigger: { player: "useCard" },
	filter(event, player) {
		const info = lib.skill.zhuoming_shuocheng;
		if (event.targets?.length !== 1 || event.targets[0] === player) return false;
		if (!info.isSelfOnly(info.getLastUsed(player, event), player)) return false;
		return info.getX(player) > 0;
	},
	check(event, player) {
		const target = event.targets[0];
		if (get.attitude(player, target) >= 0) return 0;
		if (get.name(event.card) == "sha") return 2 + lib.skill.zhuoming_shuocheng.getX(player);
		return target.countCards("he") > 0 ? 1 + lib.skill.zhuoming_shuocheng.getX(player) : 0;
	},
	async content(event, trigger, player) {
		const X = lib.skill.zhuoming_shuocheng.getX(player);
		if (get.name(trigger.card) == "sha") {
			const bool = await player
				.chooseBool(`朔骋：是否令${get.translation(trigger.card)}多结算${get.cnNumber(X)}次？`)
				.set("ai", () => get.attitude(player, trigger.targets[0]) < 0)
				.forResult();
			if (bool.bool) {
				trigger.effectCount = (typeof trigger.effectCount == "number" ? trigger.effectCount : get.info(trigger.card, false).effectCount || 1) + X;
				game.log(trigger.card, "额外结算了", get.cnNumber(X), "次");
			}
		} else {
			const target = trigger.targets[0];
			const num = Math.min(X, target.countCards("he"));
			if (!num) return;
			const result = await player
				.choosePlayerCard(target, "he", num, true)
				.set("prompt", `朔骋：请弃置${get.translation(target)}${get.cnNumber(num)}张牌`)
				.set("ai", get.buttonValue)
				.forResult();
			// ⚠️ choosePlayerCard 是基于 chooseButton 的弹窗，结果在 .links（不是 .cards！）
			const cards = result.cards || result.links || [];
			if (!cards.length) return;
			await player.discard(cards);
			const shas = cards.filter((card) => get.name(card) == "sha");
			if (shas.length) {
				await player.gain(shas, "gain2");
				player.addGaintag(shas, "zhuoming_shuocheng_tag");
			}
		}
	},
	mod: {
		cardUsable(card, player, num) {
			if (card?.hasGaintag?.("zhuoming_shuocheng_tag")) return Infinity;
		},
	},
	ai: {
		order: 1,
	},
},
// === 射摄 ===
zhuoming_sheshe: {
	audio: 2,
	// ---- 状态读写（实现与描述共用同一份，保证同源）----
	// 本轮已声明的花色数组；未声明过返回 []
	getSuits(player) {
		const list = player.storage?.zhuoming_sheshe;
		return Array.isArray(list) ? list.slice() : [];
	},
	// 本轮次数池：两个模式合计四次，用引擎的「轮」历史切片，零存储零重置
	getUsed(player) {
		return player.countRoundHistory("useCard", (evt) => evt.skill == "zhuoming_sheshe_use");
	},
	getRemain(player) {
		return Math.max(0, 4 - lib.skill.zhuoming_sheshe.getUsed(player));
	},
	// 手里能当 name 用的牌数（花色条件按当前声明集合）
	countUsable(player, name) {
		const suits = lib.skill.zhuoming_sheshe.getSuits(player);
		const wantWuxie = name == "wuxie";
		return player.countCards("hs", (card) => {
			const inSet = suits.includes(get.suit(card, player));
			// 【无懈可击】只认已声明花色；【决斗】只认未声明花色
			return wantWuxie ? inSet : !inSet;
		});
	},
	// 当前窗口下，本技能有没有能用的牌（filter 的前置门）
	hasUsable(player, event) {
		const suits = lib.skill.zhuoming_sheshe.getSuits(player);
		const test = (name, inSet) => {
			for (const card of player.getCards("hs")) {
				if (suits.includes(get.suit(card, player)) !== inSet) continue;
				if (event.filterCard(get.autoViewAs({ name }, [card]), player, event)) return true;
			}
			return false;
		};
		return test("wuxie", true) || test("juedou", false);
	},
	// 两段式：
	//   声明段（轮次开始触发，引擎在 phase 事件里派发 roundStart，含半轮）：选三种花色进 storage
	//   转化段（静态 viewAs 印牌技，照原生 dclonghun / longhun3 / xinjiewei）：
	//     ① 未声明花色的手牌当【决斗】使用
	//     ② 已声明花色的手牌当【无懈可击】使用
	// 次数池是**两个模式合计**四次，用 countRoundHistory("useCard") 统计（引擎按轮切片，
	// 零重置、零存储；usable / round 都是每回合 / 每轮一次，撑不住四次）。
	trigger: { global: "roundStart" },
	filter(event, player) {
		return true;
	},
	async content(event, trigger, player) {
		// 每轮（含半轮）都重新声明，旧集合直接丢弃
		const list = ["heart", "diamond", "club", "spade"].map((suit) => [suit, get.translation(suit + 2)]);
		const result = await player
			.chooseButton(["射摄：请选择本轮需要声明的三种花色", [list, "tdnodes"]], true, 3)
			.set("ai", (button) => {
				// 声明得多 → 模式②能用的牌多、模式①能用的牌少；AI 按「手里该花色张数」优先
				return player.countCards("h", (card) => get.suit(card, player) == button.link) + 0.1;
			})
			.forResult();
		if (!result.bool) {
			delete player.storage.zhuoming_sheshe;
			player.unmarkSkill("zhuoming_sheshe");
			return;
		}
		const suits = result.links.map((link) => link[0]);
		player.storage.zhuoming_sheshe = suits;
		player.markSkill("zhuoming_sheshe");
		game.log(player, "射摄声明了", suits.map((suit) => "#g" + get.translation(suit + 2)).join("、"));
	},
	// 转化的主体部分用子技能承载（触发器与 viewAs 不能放同一个技能对象）
	group: ["zhuoming_sheshe_use", "zhuoming_sheshe_mark"],
	mark: true,
	intro: {
		name: "射摄",
		content(storage) {
			const player = get.player();
			const list = lib.skill.zhuoming_sheshe.getSuits(player);
			if (!list.length) return "本轮尚未声明花色。";
			return `本轮已声明：${list.map((suit) => get.translation(suit + 2)).join("、")}（剩余${lib.skill.zhuoming_sheshe.getRemain(player)}次）`;
		},
	},
	onremove(player) {
		delete player.storage.zhuoming_sheshe;
	},
	subSkill: {
		use: {
			audio: "zhuoming_sheshe",
			enable: ["chooseToUse", "chooseToRespond"],
			filter(event, player) {
				if (!lib.skill.zhuoming_sheshe.getRemain(player)) return false;
				return lib.skill.zhuoming_sheshe.hasUsable(player, event);
			},
			filterCard(card, player, event) {
				event = event || _status.event;
				const filter = event._backup?.filterCard || event.filterCard;
				const suit = get.suit(card, player);
				const suits = lib.skill.zhuoming_sheshe.getSuits(player);
				// ① 未声明花色的手牌 → 【决斗】
				if (!suits.includes(suit) && filter(get.autoViewAs({ name: "juedou" }, [card]), player, event)) return true;
				// ② 已声明花色的手牌 → 【无懈可击】
				if (suits.includes(suit) && filter(get.autoViewAs({ name: "wuxie" }, [card]), player, event)) return true;
				return false;
			},
			// 用哪张牌决定变成什么：优先【无懈可击】（响应窗本来就是无懈窗），否则【决斗】
			viewAs(cards, player) {
				if (!cards?.length) return null;
				const suit = get.suit(cards[0], player);
				const suits = lib.skill.zhuoming_sheshe.getSuits(player);
				return { name: suits.includes(suit) ? "wuxie" : "juedou" };
			},
			selectCard: [1, 1],
			position: "hs",
			hiddenCard(player, name) {
				if (!lib.skill.zhuoming_sheshe.getRemain(player)) return false;
				if (name == "wuxie") return lib.skill.zhuoming_sheshe.countUsable(player, "wuxie") > 0;
				if (get.type(name) == "trick") return lib.skill.zhuoming_sheshe.countUsable(player, name) > 0;
				return false;
			},
			check(card) {
				return 6 - get.value(card);
			},
		},
		mark: {
			audio: "zhuoming_sheshe",
			trigger: { player: "useCardAfter" },
			forced: true,
			locked: true,
			popup: false,
			filter(event, player) {
				return event.skill == "zhuoming_sheshe_use" && event.cards?.length;
			},
			async content(event, trigger, player) {
				const suit = get.suit(trigger.cards[0], false);
				if (!suit || !lib.suit.includes(suit)) return;
				const suits = lib.skill.zhuoming_sheshe.getSuits(player);
				// ① 当【决斗】用过 → 花色并入已声明
				if (get.name(trigger.card) == "juedou") {
					if (!suits.includes(suit)) suits.push(suit);
				}
				// ② 当【无懈可击】用过 → 花色从已声明移除
				else if (get.name(trigger.card) == "wuxie") {
					const index = suits.indexOf(suit);
					if (index >= 0) suits.splice(index, 1);
				} else {
					return;
				}
				player.storage.zhuoming_sheshe = suits;
				player.markSkill("zhuoming_sheshe");
			},
		},
	},
	ai: {
		order: 3,
	},
},
// === 踏塞 ===
zhuoming_tasai: {
	audio: 2,
	zhuanhuanji: true,
	mark: true,
	marktext: "☯",
	intro: {
		content(storage) {
			return "转换技。当前为" + (storage ? "阴：视为额外装备一张进攻马，可转换视为使用或打出【闪】" : "阳：视为额外装备一张防御马，可转换视为使用或打出【杀】") + "。";
		},
	},
	// 「视为额外装备一张防御马/进攻马」——即官方 addExtraEquip 机制：
	// 它只在装备区画一个**隐藏的空槽**（emptyequip + extraEquip）显示马名，
	// 既**不占真实装备栏**、也不影响 hasEmptySlot；距离效果完全由下面的 mod 提供
	// （getVCards("e") 只读真实装备牌，不读 player.extraEquip）。
	// 官方同款：sm_jueying（character/offline/skill.js:6712）、bazhen、bagua、tenggu、chijian。
	// ⚠️ 不要在这里扩 expandedSlots —— 那是「真的多一个装备栏」，与「视为装备」语义不符。
	init(player, skill) {
		player.addExtraEquip(skill, lib.skill.zhuoming_tasai.getHorseName(player), true, (p) => !p.isTempBanned(skill));
	},
	onremove(player, skill) {
		player.removeExtraEquip(skill);
	},
	getHorseName(player) {
		return player.storage.zhuoming_tasai ? "zhuoming_jinma" : "zhuoming_fangma";
	},
	group: ["zhuoming_tasai_sha", "zhuoming_tasai_shan"],
	// 转换印牌的后续：马所致的范围变化 → 弃"对方"两张牌
	trigger: { player: ["useCard", "respond"] },
	forced: true,
	logTarget(event, player) {
		// 「对方」解析：
		//   使用【杀】            → 目标（targets[0]）
		//   使用【闪】（正常不存在）→ 反正没有目标，走 respondTo
		//   响应（respond）：
		//     【闪】响应【杀】    → event.source（chooseToRespond 传的 source）
		//     【杀】打出（决斗/南蛮/万箭）→ event.source **为 undefined**，必须回退到
		//                                   event.respondTo[0]（= 引发响应的牌的使用者）
		//   ⚠️ 曾经 `if (respond) return event.source` 直接短路，导致「打出【杀】」分支拿不到
		//      对方 → filter 静默 false → 该弃牌时不弃。
		if (event.name == "respond") return event.source || event.respondTo?.[0] || null;
		if (event.card?.name == "sha") return event.targets?.[0] || null;
		return event.respondTo?.[0] || null;
	},
	filter(event, player) {
		if (!event.skill || !event.skill.startsWith("zhuoming_tasai")) return false;
		if (player.isTempBanned("zhuoming_tasai")) return false;
		const target = lib.skill.zhuoming_tasai.logTarget(event, player);
		if (!target || !target.isIn() || target == player) return false;
		if (!target.countDiscardableCards(player, "he")) return false;
		// 严格因果判定：临时「挂起」本技能的马，再比一次范围，看范围变化是否确实由马引起。
		// 挂起对两侧都生效（mod 的 globalTo 看 to、globalFrom 看 from，而这里是同一个 player）。
		const inMyRangeWith = player.inRange(target),
			inTheirRangeWith = target.inRange(player);
		player.storage.zhuoming_tasai_suspended = true;
		const inMyRangeWithout = player.inRange(target),
			inTheirRangeWithout = target.inRange(player);
		delete player.storage.zhuoming_tasai_suspended;
		if (event.card.name == "sha") {
			// 对方因此进入你的攻击范围
			return inMyRangeWith && !inMyRangeWithout;
		}
		// 你因此脱离对方的攻击范围
		return !inTheirRangeWith && inTheirRangeWithout;
	},
	async content(event, trigger, player) {
		const target = lib.skill.zhuoming_tasai.logTarget(trigger, player);
		if (!target?.isIn()) return;
		await player.discardPlayerCard(target, 2, "he", true);
	},
	// 虚拟马的距离修正（阳=防御马：他人计算与你的距离+1；阴=进攻马：你计算与其他角色的距离-1）
	//
	// 修正方向（get.distance:3575-3576）：
	//   n = checkMod(from, to, n, "globalFrom", from)  → globalFrom 只受 **from** 自己的技能影响
	//   n = checkMod(from, to, n, "globalTo",   to)    → globalTo   只受 **to**   自己的技能影响
	// 且 checkMod 只对该技能的拥有者调用 mod（game/index.js:8491），
	// 所以 `to.storage.zhuoming_tasai` 一定已被显式赋值（初始为 undefined = 阳）。
	//
	// ⚠️ 别把两个守卫合并成同一个 storage 判断 —— 会串味：globalTo 必须看 `to`，globalFrom 必须看 `from`。
	// suspended 是 filter 做因果对比时临时挂起的标记（挂起后本技能的马不再生效）。
	mod: {
		globalTo(from, to, distance) {
			if (to.storage.zhuoming_tasai_suspended || to.storage.zhuoming_tasai || to.isTempBanned("zhuoming_tasai")) return;
			return distance + 1;
		},
		globalFrom(from, to, distance) {
			if (from.storage.zhuoming_tasai_suspended || !from.storage.zhuoming_tasai || from.isTempBanned("zhuoming_tasai")) return;
			return distance - 1;
		},
		// 显示名间接层：虚拟坐骑不显示「防御马/进攻马」这种专名，直接显示引擎内置的
		// 坐骑栏名（`lib.translate.equip3` =「防御马」、`equip4` =「攻击马」）——
		// 也就是**没有专名的通用坐骑**。默认界面里装备区本来就把它读作「+1马/-1马」
		// （引擎把 +1马 记作 `equip3_bg`；见 card/standard.js 的 `jueying_bg: "+马"` 同类写法）。
		//
		// `get.name()` 会走 `game.checkMod(card, owner, card.name, "cardname", owner)`
		// （get/index.js:3421），`cardname` 正是官方提供的「改牌显示名」口子
		// （同款用法：yingbian.js:424 的 suijiyingbian_skill、extra/skill.js:1878）；返回 undefined 则不改名。
		cardname(card) {
			const name = card?.name;
			if (name == "zhuoming_fangma") return lib.translate.equip3 || "防御马";
			if (name == "zhuoming_jinma") return lib.translate.equip4 || "攻击马";
		},
	},
		subSkill: {
		sha: {
			audio: "zhuoming_tasai",
			name: "踏塞",
			enable: ["chooseToUse", "chooseToRespond"],
			viewAs: { name: "sha", isCard: true },
			viewAsFilter(player) {
				return !player.storage.zhuoming_tasai;
			},
			filter(event, player) {
				return event.filterCard(get.autoViewAs({ name: "sha", isCard: true }, "unsure"), player, event);
			},
			filterCard: () => false,
			selectCard: 0,
			async precontent(event, trigger, player) {
				player.changeZhuanhuanji("zhuoming_tasai");
				// 换状态：replace=true 先清该技能旧虚拟马再挂新马
				player.addExtraEquip("zhuoming_tasai", lib.skill.zhuoming_tasai.getHorseName(player), true, (p) => !p.isTempBanned("zhuoming_tasai"));
			},
			ai: {
				order: 4.5,
				respondSha: true,
				skillTagFilter(player, tag) {
					return tag == "respondSha" && !player.storage.zhuoming_tasai;
				},
			},
			hiddenCard(player, name) {
				return name == "sha" && !player.storage.zhuoming_tasai;
			},
		},
		shan: {
			audio: "zhuoming_tasai",
			name: "踏塞",
			enable: ["chooseToUse", "chooseToRespond"],
			viewAs: { name: "shan", isCard: true },
			viewAsFilter(player) {
				return player.storage.zhuoming_tasai;
			},
			filter(event, player) {
				return event.filterCard(get.autoViewAs({ name: "shan", isCard: true }, "unsure"), player, event);
			},
			filterCard: () => false,
			selectCard: 0,
			async precontent(event, trigger, player) {
				player.changeZhuanhuanji("zhuoming_tasai");
				// 换状态：replace=true 先清该技能旧虚拟马再挂新马
				player.addExtraEquip("zhuoming_tasai", lib.skill.zhuoming_tasai.getHorseName(player), true, (p) => !p.isTempBanned("zhuoming_tasai"));
			},
			ai: {
				order: 4.5,
				respondShan: true,
				skillTagFilter(player, tag) {
					return tag == "respondShan" && player.storage.zhuoming_tasai;
				},
			},
			hiddenCard(player, name) {
				return name == "shan" && player.storage.zhuoming_tasai;
			},
		},
	},
},
// === 挺锋 ===
zhuoming_tingfeng: {
	audio: 2,
	trigger: { global: "phaseBeginStart" },
	logTarget: "player",
	filter(event, player) {
		const current = event.player;
		if (!current || current === player || !current.isIn()) return false;
		// inRange 对同一角色恒为 false，已天然排除自己
		return current.inRange(player);
	},
		async content(event, trigger, player) {
			const target = trigger.player;
			const limit = player.hp;
			const myDamage = () => target.getHistory("damage", (evt) => evt.source === player).length;
			const before = myDamage();
			let used = false;
			for (let i = 0; i < limit; i++) {
				if (!player.isIn() || !target.isIn()) break;
				const result = await player
					.chooseToUse({
						prompt: `挺锋：你可对${get.translation(target)}使用第${get.cnNumber(i + 1)}张牌（至多${get.cnNumber(limit)}张，取消则结束）`,
						position: "he",
						targetRequired: true,
						addCount: false,
						filterCard(card) {
							// 完整可用性判定走 canUse：cardEnabled（桃满血不可用等 enable 函数判定）+
							// targetInRange（杀的距离）+ targetEnabled（牌自身 filterTarget，严格"允许"）。
							// 不要用 forceEnable（连 enable 一起绕过，满血桃/闪会漏进来），
							// 也不要用 targetEnabled2（那是"允许或 modTarget 涉及"：桃的 modTarget = isDamaged，
							// 不看 toself，场上任何受伤角色都会让它误报"可用"）
							return player.canUse(card, target);
						},
						filterTarget(card, current, x) {
							const cardx = card ?? get.card();
							// targetEnabled（严格 filterTarget），不用 targetEnabled2（modTarget 涉及会误放行）
							return x === target && lib.filter.targetEnabled(cardx, current, x) && lib.filter.targetInRange(cardx, current, x);
						},
						ai1(card) {
							if (get.tag(card, "damage")) return 10 + get.cacheOrder(card);
							return get.cacheOrder(card);
						},
					})
					.forResult();
				if (!result?.bool) break;
				used = true;
			}
			// 以此法使用过牌（哪怕 0 伤害）→ 记录目标，其回合结束时结算；不使用牌则不进入该逻辑
			if (used) {
				player.storage.zhuoming_tingfeng_target = target;
			}
			if (myDamage() > before && player.isIn()) {
				// addTempSkill 缺省 expire = { global: ["phaseAfter", "phaseBeforeStart"] }，本回合结束自动消失
				player.addTempSkill("zhuoming_tingfeng_protect");
			}
		},
	onremove(player) {
		delete player.storage.zhuoming_tingfeng_target;
	},
	group: ["zhuoming_tingfeng_check"],
	subSkill: {
		protect: {
			charlotte: true,
			name: "挺锋",
			forced: true,
			mark: true,
			intro: {
				content(storage, player) {
					return `本回合仅${get.translation(player)}可受到伤害`;
				},
			},
			trigger: { global: "damageBegin4" },
			filter(event, player) {
				return event.player !== player && event.player.isIn();
			},
			content(event, trigger, player) {
				trigger.cancel();
			},
		},
		check: {
			charlotte: true,
			name: "挺锋",
			forced: true,
			trigger: { global: "phaseEnd" },
			filter(event, player) {
				const target = player.storage.zhuoming_tingfeng_target;
				return !!target && event.player === target;
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				const sum = (current) => current.getHistory("sourceDamage", (evt) => evt.num > 0).reduce((total, evt) => total + evt.num, 0);
				delete player.storage.zhuoming_tingfeng_target;
				if (sum(target) < sum(player)) {
					await player.draw(2);
				} else if (target.isIn()) {
					// 否则对其造成1点伤害：damage 的调用者是受伤者，player 参数才是伤害来源
					await target.damage(player, 1);
				}
			},
		},
	},
},
// === 威危 ===
zhuoming_weiwei: {
	audio: 2,
	locked: true,
	forced: true,
	// "其他角色对你造成伤害时" = damageBegin3（content.js:11186 派发；再晚一步 damageBegin4 不 await，改不了值）
	// 同款原生：dcchizei（newjiang.js:2520）、potbihan（bingshi.js:1042）、rejinjiu2（refresh.js:11767）
	trigger: { player: "damageBegin3" },
	filter(event, player) {
		return event.source && event.source != player && event.source.isIn();
	},
	async content(event, trigger, player) {
		const source = trigger.source;
		// 必须自己判锦囊数：chooseToCompare 的"无牌早退"看的是手牌张数（content.js:6422），
		// 有手牌但没锦囊时它会进拼点、拿到空 cards，最后 content.js:6482 读 card2.number 直接崩
		const trickFilter = (card) => get.type2(card) === "trick";
		const myCards = player.getCards("h", trickFilter);
		const yourCards = source.getCards("h", trickFilter);
		await player.showHandcards("威危：展示你的手牌");
		await source.showHandcards(`威危：${get.translation(player)}展示了手牌，请展示你的手牌`);
		let winner = null;
		// "若一方无法拼点，另一方直接赢"
		if (!myCards.length && !yourCards.length) return;
		if (!yourCards.length) {
			winner = player;
		} else if (!myCards.length) {
			winner = source;
		} else {
			const result = await player.chooseToCompare(source).set("filterCard", trickFilter).forResult();
			// 平局（result.tie）或无人胜出：不执行后续
			if (!result?.winner) return;
			winner = result.winner;
		}
		if (!winner || !winner.isIn()) return;
		player.line(winner, "green");
		const choice = await winner
			.chooseBool(`威危：是否摸两张牌？`, `否则将此伤害值调整1（当前${get.cnNumber(trigger.num)}点，由你决定加或减）`)
			.set("ai", () => {
				// 对自己有利才摸牌；否则调伤：自己承伤就减、别人承伤就加
				if (get.attitude(winner, winner) >= 0 && winner === player) return true;
				const effect = get.damageEffect(player, trigger.source, winner, trigger.nature);
				return effect * get.attitude(winner, player) > 0;
			})
			.forResult();
		if (choice.bool) {
			winner.logSkill("zhuoming_weiwei");
			await winner.draw(2);
			return;
		}
		winner.logSkill("zhuoming_weiwei");
		const controls = trigger.num > 1 ? ["伤害值+1", "伤害值-1"] : ["伤害值+1"];
		const adjust = await winner
			.chooseControl(controls)
			.set("prompt", `威危：将此伤害值调整1（当前${get.cnNumber(trigger.num)}点）`)
			.set("ai", () => {
				// 承伤方是敌方 → 加；是己方 → 减
				if (get.attitude(winner, player) < 0) return 0;
				return controls.length > 1 ? 1 : 0;
			})
			.forResult();
		if (adjust.index === 0) {
			trigger.num++;
		} else {
			// num 归零由引擎兜底（player.js:8701-8720 的 filterStop 直接 damageZero+finish），不要自己 clamp
			trigger.num--;
		}
		game.log(winner, "令此伤害值", adjust.index === 0 ? "#g+1" : "#g-1");
	},
	ai: {
		// 锁定技不询问，AI 只用在内部两个自选里
		order: 1,
	},
},
// === 伪恭 ===
zhuoming_weigong: {
	audio: 2,
	locked: true,
	forced: true,
	priority: 2,
	trigger: {
		player: "damageAfter",
		source: "damageAfter",
	},
	filter(event, player) {
		return true;
	},
	mark: true,
	marktext: "恭",
	init(player) {
		if (!Number.isInteger(player.storage.zhuoming_weigong)) {
			player.storage.zhuoming_weigong = 0;
		}
	},
	intro: {
		markcount(storage, player) {
			return (player.storage.zhuoming_weigong || 0) + 1;
		},
		content(storage, player) {
			const state = player.storage.zhuoming_weigong || 0;
			const forward = player.storage.zhuoming_weigong_forward;
			let str = `当前：第${get.cnNumber(state + 1)}项。`;
			str += state === forward ? "当前项为推进。" : "当前项为回退。";
			if (forward !== undefined) {
				str += `推进项：第${get.cnNumber(forward + 1)}项。`;
			}
			return str;
		},
	},
	async content(event, trigger, player) {
		const num = trigger.num || 1;
		for (let i = 0; i < num; i++) {
			const state = player.storage.zhuoming_weigong || 0;
			const forward = player.storage.zhuoming_weigong_forward;
			const feiliSlots = player.storage.zhuoming_feili_slots || [];
			const feiliLen = feiliSlots.length || 4;
			const feiliState = player.storage.zhuoming_feili || 0;
			if (forward === state) {
				player.storage.zhuoming_feili = Math.min(feiliLen - 1, feiliState + 1);
			} else {
				player.storage.zhuoming_feili = Math.max(0, feiliState - 1);
			}
			player.updateMarks("zhuoming_feili");
			player.storage.zhuoming_weigong = (state + 1) % 4;
			if (state === 3) {
				const choice = await player
					.chooseControl("第①项", "第②项", "第③项", "第④项")
					.set("prompt", "伪恭：周始——将一项改为推进")
					.set("ai", () => {
						// 四位齐全时把推进压到末位（④），其余回退把序号压回 0/1；
						// 只有 1-2 位时末位不可达，改为让①推进，尽早摸牌
						return (player.storage.zhuoming_feili_slots?.length || 4) >= 4 ? 3 : 0;
					})
					.forResult();
				if (choice?.control) {
					player.storage.zhuoming_weigong_forward = ["第①项", "第②项", "第③项", "第④项"].indexOf(choice.control);
				}
			}
			player.updateMarks("zhuoming_weigong");
		}
	},
},

// === 悖玄 ===
	wending_beixuan: {
		audio: 2,
		cancelEvent(trigger) {
			wending_beixuan_cancelEvent(trigger);
		},
		enable: "phaseUse",
		filter(event, player) {
			// 已拒绝拼点的目标挂了 ban（本回合不能再"确定"），再选它必然被强制取消；
			// phaseUse 无次数限制，AI 会反复选中本技能并空结算 → 无限发动
			return game.hasPlayer((target) => target !== player && !target.hasSkill("wending_beixuan_ban") && player.canCompare(target));
		},
		filterTarget(card, player, target) {
			return target !== player && !target.hasSkill("wending_beixuan_ban") && player.canCompare(target);
		},
		async content(event, trigger, player) {
			const target = event.target;
			const go = await target
				.chooseBool(`悖玄：是否与${get.translation(player)}拼点？`)
				.set("ai", () => get.attitude(target, player) < 0)
				.forResult();
			if (!go?.bool) {
				// useSkill 结算已自动输出“对XX发动了【悖玄】”，这里不再重复 logSkill
				target.addTempSkill("wending_beixuan_ban", { global: "phaseAfter" });
				return;
			}
			const result = await player.chooseToCompare(target).forResult();
			if (result?.tie) {
				return;
			}
			const winner = result?.bool ? player : target;
			const loser = result?.bool ? target : player;
			if (!winner?.isIn() || !loser?.isIn() || !loser.countCards("he")) {
				return;
			}
			const gain = await winner
				.chooseBool(`悖玄：是否获得${get.translation(loser)}一张牌？`)
				.set("ai", () => get.attitude(winner, loser) <= 0)
				.forResult();
			if (gain?.bool) {
				await winner.gainPlayerCard(loser, "he", true);
			}
		},
		ai: {
			order: 7,
			result: {
				target(player, target) {
					return -get.attitude(player, target);
				},
			},
		},
		subSkill: {
			ban: {
				charlotte: true,
				mark: true,
				intro: { content: "本回合不能再选择确定" },
				trigger: {
					player: [
						"chooseBoolBegin",
						"chooseControlBegin",
						"chooseButtonBegin",
						"chooseTargetBegin",
						"chooseCardBegin",
						"chooseToUseBegin",
						"chooseToRespondBegin",
					],
				},
				forced: true,
				popup: false,
				firstDo: true,
				filter(event) {
					if (event.name === "chooseControl") {
						return !event.forced && event.controls?.includes("cancel2");
					}
					return !event.forced;
				},
				content(event, trigger) {
					lib.skill.wending_beixuan.cancelEvent(trigger);
				},
			},
		},
	},
// === 兵主 ===
	wending_bingzhu: {
		audio: 2,
		enable: "chooseToUse",
		trigger: { global: ["chooseToUseBegin", "chooseToRespondBegin"] },
		direct: true,
		filter(event, player, triggername) {
			if (player.hasSkill("wending_bingzhu_used")) {
				return false;
			}
			if (triggername) {
				if (event.responded || event.player.isLinked()) {
					return false;
				}
				const shan = { name: "shan", isCard: true };
				if (!event.filterCard?.(shan, event.player, event)) {
					return false;
				}
				return event.player.getCards("he", (card) => event.player.canRecast(card, event.player)).length > 0;
			}
			return wending_bingzhu_counts(event, player).length > 0;
		},
		hiddenCard(player, name) {
			if (!["sha", "tao"].includes(name) || player.hasSkill("wending_bingzhu_used")) {
				return false;
			}
			const linked = game.filterPlayer((target) => target.isLinked()).length;
			return linked >= 2 && game.hasPlayer((target) => target.countCards("h") >= 2 && target.countCards("h") <= linked);
		},
		async content(event, trigger, player) {
			const target = trigger.player;
			const go = await player
				.chooseBool(get.prompt("wending_bingzhu", target), `令${get.translation(target)}横置并重铸一张牌？`)
				.set("ai", () => {
					if (get.attitude(player, target) <= 0) {
						return true;
					}
					return target.isLinked() ? true : 0.2;
				})
				.forResult();
			if (!go?.bool) {
				return;
			}
			player.logSkill("wending_bingzhu", target);
			player.addTempSkill("wending_bingzhu_used", { global: "phaseAfter" });
			await target.link(true);
			const result = await target
				.chooseCard("兵主：重铸一张牌", "he", true, (card, p) => p.canRecast(card, p))
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			if (result?.bool && result.cards?.length) {
				await target.recast(result.cards);
			}
		},
		chooseButton: {
			dialog(event, player) {
				const buttons = [];
				for (const count of wending_bingzhu_counts(event, player)) {
					for (const info of wending_bingzhu_cardOptions(event, player, count)) {
						const name = info[2];
						buttons.push([`${count}:${name}`, `重置${get.cnNumber(count)}名角色，视为使用【${get.translation(name)}】`]);
					}
				}
				return ui.create.dialog("兵主：请选择重置数量和视为使用的牌", [buttons, "textbutton"], "hidden");
			},
			check(button) {
				const player = _status.event.player;
				const [countText, name] = button.link.split(":");
				const count = Number(countText);
				const card = { name, isCard: true };
				if (name === "tao") {
					return game.hasPlayer((target) => target.countCards("h") === count && get.recoverEffect(target, player, player) > 0) ? 5 : 0.5;
				}
				return Math.max(
					0.1,
					...game.filterPlayer((target) => {
						return target.countCards("h") === count;
					}).map((target) => get.effect(target, card, player, player))
				);
			},
			backup(links, player) {
				const [countText, name] = links[0].split(":");
				const count = Number(countText);
				player.storage.wending_bingzhu_pending = { count, name };
				return {
					audio: "wending_bingzhu",
					sourceSkill: "wending_bingzhu",
					viewAs: { name, isCard: true },
					filterCard: () => false,
					selectCard: -1,
					selectTarget: 1,
					filterTarget(card, player, target) {
						const data = player.storage.wending_bingzhu_pending;
						return data?.count === target.countCards("h") && lib.filter.targetEnabled2(card, player, target);
					},
					popname: true,
					async precontent(event, trigger, player) {
						const data = player.storage.wending_bingzhu_pending;
						delete player.storage.wending_bingzhu_pending;
						if (!data || typeof data.count !== "number") {
							return;
						}
						const result = await player
							.chooseTarget(`兵主：重置${get.cnNumber(data.count)}名角色`, data.count, true, (card, p, target) => target.isLinked())
							.set("ai", (target) => {
								const att = get.attitude(player, target);
								return att > 0 ? 2 : -1;
							})
							.forResult();
						if (!result?.bool || result.targets?.length !== data.count) {
							return;
						}
						player.logSkill("wending_bingzhu", result.targets);
						player.addTempSkill("wending_bingzhu_used", { global: "phaseAfter" });
						const targets = result.targets.sortBySeat?.(player) ?? result.targets;
						for (const target of targets) {
							if (target.isLinked()) {
								await target.link(false);
							}
						}
					},
				};
			},
			prompt(links) {
				const [countText, name] = links[0].split(":");
				return `兵主：重置${get.cnNumber(Number(countText))}名角色，视为使用【${get.translation(name)}】`;
			},
		},
		ai: {
			respondSha: true,
			save: true,
			skillTagFilter(player, tag) {
				if (player.hasSkill("wending_bingzhu_used")) {
					return false;
				}
				if (tag === "respondSha") {
					return lib.skill.wending_bingzhu.hiddenCard(player, "sha");
				}
				if (tag === "save") {
					return lib.skill.wending_bingzhu.hiddenCard(player, "tao");
				}
				return false;
			},
			order: 8,
			result: {
				player: 1,
			},
		},
		subSkill: {
			backup: {},
			used: {
				charlotte: true,
				mark: true,
				marktext: "兵",
				intro: { content: "本回合已发动过兵主" },
			},
		},
	},
// === 归物 ===
	wending_guiwu: {
		audio: 2,
		trigger: { player: "useCard1" },
		direct: true,
		filter(event, player) {
			const kind = wending_guiwu_targetKind(event);
			if (!kind) {
				return false;
			}
			if (player.getHistory("useCard", (evt) => wending_guiwu_targetKind(evt) === kind).indexOf(event) !== 0) {
				return false;
			}
			const targets = wending_guiwu_targets();
			return targets.length > 0 && targets.some((target) => lib.filter.targetEnabled2(event.card, player, target));
		},
		async content(event, trigger, player) {
			const targets = lib.wending_guiwu_targets().filter((target) => lib.filter.targetEnabled2(trigger.card, player, target));
			if (!targets.length) {
				return;
			}
			const go = await player
				.chooseBool(get.prompt("wending_guiwu"), `将${get.translation(trigger.card)}的目标改为${get.translation(targets)}？`)
				.set("ai", () => {
					let oldEffect = 0;
					for (const target of trigger.targets || []) {
						oldEffect += get.effect(target, trigger.card, player, player);
					}
					let newEffect = 0;
					for (const target of targets) {
						newEffect += get.effect(target, trigger.card, player, player);
					}
					return newEffect > oldEffect;
				})
				.forResult();
			if (!go?.bool) {
				return;
			}
			player.logSkill("wending_guiwu", targets);
			trigger.targets.length = 0;
			trigger.targets.addArray(targets);
			if (targets.includes(player) && !player.hasSkill("jiu")) {
				await player.useCard({ name: "jiu", isCard: true }, player, false);
			} else {
				await player.turnOver();
			}
		},
	},
// === 击渡 ===
	wending_jidu: {
		audio: 2,
		trigger: { player: "phaseZhunbeiBegin" },
		direct: true,
		ai: {
			order: 5,
			result: { player: 1 },
		},
		async content(event, trigger, player) {
			const card = { name: "wanjian", isCard: true, storage: { wending_jidu: true } };
			if (!player.hasUseTarget(card, true, false)) {
				return;
			}
			const go = await player
				.chooseBool(get.prompt("wending_jidu"), "视为使用一张伤害为0的【万箭齐发】？响应此牌的角色摸一张牌。")
				.set("ai", () => player.getUseValue(card, null, true) > 0)
				.forResult();
			if (!go?.bool) {
				return;
			}
			player.logSkill("wending_jidu");
			await player.chooseUseTarget(card, true, false).forResult();
		},
		group: ["wending_jidu_draw", "wending_jidu_zero", "wending_jidu_shan", "wending_jidu_clear"],
		subSkill: {
			draw: {
				audio: "wending_jidu",
				trigger: { global: "respond" },
				forced: true,
				filter(event) {
					return get.name(event.card) === "shan" && wending_jidu_isCard(event.respondTo?.[1]);
				},
				async content(event, trigger, player) {
					player.logSkill("wending_jidu", trigger.player);
					await trigger.player.draw();
				},
			},
			zero: {
				audio: "wending_jidu",
				trigger: { source: "damageBegin1" },
				forced: true,
				filter(event) {
					return wending_jidu_isCard(event.card);
				},
				content(event, trigger) {
					trigger.num = 0;
				},
			},
			shan: {
				audio: "wending_jidu",
				trigger: { global: ["loseAfter", "loseAsyncAfter"] },
				direct: true,
				filter(event, player) {
					if (_status.currentPhase !== player) return false;
					if (event.name === "lose" && event.getParent("loseAsync")?.name) return false;
					return wending_jidu_discardedShan(event).length > 0;
				},
				async content(event, trigger, player) {
					const num = lib.wending_jidu_discardedShan(trigger).length;
					let count = (player.storage.wending_jidu_shan || 0) + num;
					while (count >= 2) {
						const result = await player
							.chooseTarget(get.prompt("wending_jidu"), "令一名角色下次受到的伤害改为2点", (card, p, target) => target.isIn())
							.set("ai", (target) => {
								const att = get.attitude(player, target);
								if (att >= 0) {
									return target.hp > 2 ? 0.2 : -1;
								}
								return 2 - target.hp;
							})
							.forResult();
						if (!result?.bool || !result.targets?.length) {
							count -= 2;
							break;
						}
						count -= 2;
						const target = result.targets[0];
						player.logSkill("wending_jidu", target);
						target.addTempSkill("wending_jidu_effect", { player: ["damageAfter", "damageZero", "dieAfter"] });
					}
					if (count > 0) {
						player.storage.wending_jidu_shan = count;
					} else {
						delete player.storage.wending_jidu_shan;
					}
				},
			},
			effect: {
				charlotte: true,
				mark: true,
				intro: { content: "下次受到的伤害改为2点" },
				trigger: { player: "damageBegin4" },
				forced: true,
				content(event, trigger, player) {
					trigger.num = 2;
					player.removeSkill("wending_jidu_effect");
				},
			},
			clear: {
				charlotte: true,
				trigger: { player: "phaseAfter" },
				forced: true,
				popup: false,
				content(event, trigger, player) {
					delete player.storage.wending_jidu_shan;
				},
			},
		},
	},
// === 妙喻 ===
// 当你需要使用【无懈可击】时，你可以令当前回合角色本回合手牌上限+1或-1，
// 将若干张牌（至少一张）当【无懈可击】使用，
// 然后你本回合武将牌上第X个技能失效（X 为以此法使用的牌数；X 大于武将牌技能总数则没有技能因此失效）。
// ⚠️ 「与手牌上限没有关联」指的是 **X 不再等于手牌上限**，不是取消 ±1 那段。
	wending_miaoyu: {
		audio: 2,
		locked: false,
		enable: "chooseToUse",
		/** 无顶层 viewAs 时，须靠 hiddenCard 才能进入 hasWuxie / hasUsableCard 的无懈检测（见 player.js hasWuxie） */
		hiddenCard(player, name) {
			if (name !== "wuxie") {
				return false;
			}
			return wending_miaoyu_canUse(player, _status.currentPhase);
		},
		filter(event, player) {
			if (event.type !== "wuxie") {
				return false;
			}
			return wending_miaoyu_canUse(player, _status.currentPhase);
		},
		viewAsFilter(player) {
			return wending_miaoyu_canUse(player, _status.currentPhase);
		},
		mod: {
			aiValue: wending_miaoyu_modAiValue,
			aiUseful() {
				return wending_miaoyu_modAiValue.apply(this, arguments);
			},
		},
		threaten: 1.2,
		chooseButton: {
			dialog() {
				return ui.create.dialog("妙喻：请选择当前回合角色本回合手牌上限", "hidden");
			},
			chooseControl(event, player) {
				return wending_miaoyu_controls(player, _status.currentPhase);
			},
			check(event, player) {
				const opts = wending_miaoyu_controls(player, _status.currentPhase);
				if (opts.length === 1) {
					return opts[0];
				}
				/** 牌数不再受上限约束，所以按「帮不帮当前回合角色」选：友方留牌多 → +1；敌方留牌少 → -1 */
				const cur = _status.currentPhase;
				return get.attitude(player, cur) >= 0 ? "手牌上限+1" : "手牌上限-1";
			},
			prompt(result, player) {
				return `###妙喻###${get.skillInfoTranslation("wending_miaoyu", player)}`;
			},
			backup(result, player) {
				delete player.storage.wending_miaoyu_limit;
				const cur = _status.currentPhase;
				if (!cur?.isIn()) {
					return { filterCard: () => false, selectCard: [0, 0] };
				}
				const up = result.control === "手牌上限+1";
				const skName = up ? "wending_miaoyu_up" : "wending_miaoyu_down";
				/** precontent 会被 StepCompiler 单独抽出执行，不能引用 backup 闭包里的 skName */
				player.storage.wending_miaoyu_limit = skName;
				return {
					audio: "wending_miaoyu",
					sourceSkill: "wending_miaoyu",
					viewAs: { name: "wuxie", isCard: true },
					filterCard: true,
					position: "hes",
					/** 至少一张、上不封顶（不再与手牌上限挂钩；多张转化参考族吴班 clanzhanding） */
					selectCard: [1, Infinity],
					allowChooseAll: true,
					prompt: "妙喻：将至少一张牌当【无懈可击】使用",
					check(card) {
						const tri = _status.event.getTrigger?.();
						if (tri?.card?.name === "chiling") {
							return -1;
						}
						/** 底牌越多、失效的技能序号越大，故对已选张数加惩罚，引导 AI 尽量只用一张 */
						return 8 - ui.selected.cards.length - get.value(card);
					},
					precontent(event, trigger, player) {
						const skName = player.storage.wending_miaoyu_limit;
						delete player.storage.wending_miaoyu_limit;
						const cur = _status.currentPhase;
						if (cur?.isIn() && skName) {
							cur.addTempSkill(skName, { player: "phaseAfter" });
						}
						/** ⚠️ restore 必须**独立挂载**，绝不能进主技能 group：
						 *  当底牌数指到妙喻本身（武将牌上第 2 个技能）时，restore 里的 disableSkill 会禁用妙喻，
						 *  而 disableSkill 会沿 group 级联禁用子技能（player.js:11251-11254）→ restore 被一起禁掉 →
						 *  本回合后续的妙喻都不再结算「第X个技能失效」。独立挂载后不受级联影响。
						 *  （同款：噬契 reset 也不能进 group，见 AGENTS.md「技能失效」章节） */
						player.addTempSkill("wending_miaoyu_restore");
						player.logSkill("wending_miaoyu");
					},
				};
			},
		},
		ai: {
			// 无懈窗口的转化技：没有 order 时 get.order 返回 -1，AI 永远不会点
			order: 5,
			basic: {
				useful: [6, 4, 3],
				value: [6, 4, 3],
			},
			result: {
				player: 1,
			},
			expose: 0.2,
		},
		/** 不再把 restore 放进 group：禁用妙喻时 disableSkill 会沿 group 级联禁用子技能，
		 *  restore 会被一起禁掉 → 本回合后续的妙喻都不结算失效。改为在 backup.precontent 里动态挂载 */
		subSkill: {
			up: {
				charlotte: true,
				onremove: true,
				mark: true,
				/** 手牌上限 mark 的通用写法：图标统一用 handcard.png，标题写「是什么技能」，内容写变化量 + 当前上限，
				 *  并把变化量以**数字**存进 storage 让引擎自动渲染成 markcount 角标
				 *  （参照原生 chenliuwushi clan.js:7593 / 本文件 threed_xuyi2_handcard；
				 *    标题不写 intro.name 的话会退回 get.translation(技能id)，显示成 wending_miaoyu_up） */
				markimage: "image/card/handcard.png",
				intro: {
					name: "妙喻",
					content(storage, player) {
						return `<li>手牌上限+1<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
				mod: {
					maxHandcard(player, num) {
						return num + 1;
					},
				},
				/** storage 存成数字 = 给 updateMark 当 markcount 角标用（+1 → 角标「1」）；
				 *  mod 仍写死 +1，效果不依赖 storage，避免回放/存档里 storage 缺失时手牌上限静默不改 */
				init(player, skill) {
					player.storage[skill] = 1;
				},
			},
			down: {
				charlotte: true,
				onremove: true,
				mark: true,
				markimage: "image/card/handcard.png",
				intro: {
					name: "妙喻",
					content(storage, player) {
						return `<li>手牌上限-1<br><li>当前手牌上限：${player.getHandcardLimit()}`;
					},
				},
				mod: {
					maxHandcard(player, num) {
						return num - 1;
					},
				},
				/** storage = -1 → 角标显示「-1」 */
				init(player, skill) {
					player.storage[skill] = -1;
				},
			},
			restore: {
				trigger: {
					player: "useCardAfter",
				},
				forced: true,
				popup: false,
				silent: true,
				charlotte: true,
				filter(event, player) {
					return event.skill === "wending_miaoyu_backup" && event.card?.name === "wuxie";
				},
				async content(event, trigger, player) {
					/** X = 以此法使用的牌数（实体底牌数，复用咏絮的底牌提取）；与手牌上限无关 */
					const banX = lib.wending_yongxu_baseCards(trigger).length;
					/** 武将牌上的技能 = 武将初始携带的技能；unowned=true 保留已被禁用的，序号才稳定 */
					const order = player.getStockSkills(true, true);
					if (banX < 1 || !Array.isArray(order) || banX > order.length) {
						return;
					}
					const sid = order[banX - 1];
					if (sid && player.hasSkill(sid)) {
						const list = player.storage.wending_miaoyu_ban_skills || [];
						if (!list.includes(sid)) {
							list.push(sid);
						}
						player.storage.wending_miaoyu_ban_skills = list;
						player.disableSkill("wending_miaoyu_banmark", [sid]);
						player.addTempSkill("wending_miaoyu_banmark");
					}
				},
				"skill_id": "wending_miaoyu_restore",
				sub: true,
				sourceSkill: "wending_miaoyu",
				/** ⚠️ get.priority 优先读 `_priority`（写了它，`priority` 字段会被无视）。
				 *  排序是 `b.priority - a.priority`（降序，大的先跑）→ 给 -1 让本技能**最后**结算，
				 *  保证「用妙喻印无懈 → 先让其它技能（如咏絮）发动 → 全部结算完后 → 第X个技能失效生效」 */
				"_priority": -1,
			},
			banmark: {
				init(player2, skill) {
					player2.disableSkill(skill, player2.storage.wending_miaoyu_ban_skills || []);
				},
				onremove(player2, skill) {
					player2.enableSkill(skill);
					delete player2.storage.wending_miaoyu_ban_skills;
				},
				locked: true,
				mark: true,
				charlotte: true,
				intro: {
					content(storage, player2, skill) {
						const list = player2.storage.wending_miaoyu_ban_skills || [];
						return list.length ? "失效技能：" + list.map(i => get.translation(i)).join("、") : "无";
					},
				},
				"skill_id": "wending_miaoyu_banmark",
				sub: true,
				sourceSkill: "wending_miaoyu",
				"_priority": 0,
			},
		},
	},
// === 碎坚 ===
	wending_suijian: {
		audio: 2,
		enable: "phaseUse",
		usable: 1,
		names: ["tiesuo", "suijiyingbian", "jiu", "sha"],
		filter(event, player) {
			return wending_suijian_options(player, []).length > 0;
		},
		async content(event, trigger, player) {
			const used = [];
			let actor = player;
			let queue = [];
			while (used.length < lib.skill.wending_suijian.names.length) {
				if (!actor?.isIn()) {
					actor = null;
				}
				while (!actor && queue.length) {
					const next = queue.shift();
					if (next?.isIn() && lib.wending_suijian_options(next, used).length) {
						actor = next;
					}
				}
				if (!actor) {
					break;
				}
				const options = lib.wending_suijian_options(actor, used);
				if (!options.length) {
					actor = null;
					continue;
				}
				const result = await actor
					.chooseButton([lib.wending_suijian_prompt(actor, options), [options.map((option) => [option.key, option.label]), "textbutton"]], true)
					.set("options", options)
					.set("ai", (button) => {
						const option = get.event().options.find((item) => item.key === button.link);
						if (!option) {
							return 0;
						}
						return actor.getUseValue(option.card, true, false);
					})
					.forResult();
				if (!result?.bool || !result.links?.length) {
					break;
				}
				const option = options.find((item) => item.key === result.links[0]);
				if (!option) {
					actor = null;
					continue;
				}
				if (actor === player) {
					player.logSkill("wending_suijian");
				} else {
					player.logSkill("wending_suijian", actor);
				}
				const useResult = await actor
					.chooseUseTarget(option.card, true, false)
					.set("prompt", `碎坚：视为使用${option.label}`)
					.set("logSkill", "wending_suijian")
					.forResult();
				if (!useResult?.bool) {
					break;
				}
				used.add(option.usedKey);
				const newTargets = lib.wending_suijian_queueTargets(useResult.targets, actor);
				queue = newTargets.concat(queue);
				actor = null;
			}
		},
		ai: {
			order: 8,
			result: {
				player: 1,
			},
		},
	},
// === 雅量 ===
	wending_yaliang: {
		audio: 2,
		mark: true,
		onremove(player) {
			delete player.storage.wending_yaliang_draw;
			delete player.storage.wending_yaliang_discard;
		},
		intro: {
			content(storage, player) {
				const draw = lib.wending_yaliang_delayed(player, "draw");
				const discard = lib.wending_yaliang_delayed(player, "discard");
				const list = [];
				if (draw) {
					list.push(`延后摸牌：${draw}`);
				}
				if (discard) {
					list.push(`延后弃牌：${discard}`);
				}
				return list.length ? list.join("<br>") : "没有延后牌数";
			},
		},
		group: ["wending_yaliang_draw", "wending_yaliang_applyDraw", "wending_yaliang_discard", "wending_yaliang_damage"],
		subSkill: {
			draw: {
				audio: "wending_yaliang",
				trigger: { player: "drawBegin" },
				filter(event, player) {
					return player.isTurnedOver() && !event.wending_yaliang && event.num > 0;
				},
				async cost(event, trigger, player) {
					event.result = await player
						.chooseBool(`雅量：是否延后摸${get.cnNumber(trigger.num)}张牌？`)
						.set("ai", () => lib.wending_yaliang_delayed(player, "draw") === 0 ? 1 : 0)
						.forResult();
				},
				async content(event, trigger, player) {
					lib.wending_yaliang_addDelayed(player, "draw", trigger.num);
					trigger.num = 0;
				},
			},
			applyDraw: {
				audio: "wending_yaliang",
				trigger: { player: "chooseToDiscardBegin" },
				forced: true,
				priority: 10,
				filter(event, player) {
					return wending_yaliang_delayed(player, "draw") > 0;
				},
				async content(event, trigger, player) {
					const num = lib.wending_yaliang_delayed(player, "draw");
					await player.draw({ num, wending_yaliang: true });
					trigger.selectCard = [num, num];
					trigger.forced = true;
					trigger.prompt = `雅量：弃牌数改为${get.cnNumber(num)}张`;
					lib.wending_yaliang_clearDelayed(player, "draw");
				},
			},
			discard: {
				audio: "wending_yaliang",
				trigger: { player: "chooseToDiscardBegin" },
				priority: 1,
				filter(event, player) {
					return player.isTurnedOver() && !event.chooseonly && event.selectCard;
				},
				async cost(event, trigger, player) {
					const range = get.select(trigger.selectCard);
					let str;
					if (range[0] === range[1]) {
						str = get.cnNumber(range[0]);
					} else if (range[1] === Infinity) {
						str = `至少${get.cnNumber(range[0])}`;
					} else {
						str = `${get.cnNumber(range[0])}至${get.cnNumber(range[1])}`;
					}
					event.result = await player
						.chooseBool(`雅量：是否延后弃置${str}张牌？`)
						.set("ai", () => true)
						.forResult();
				},
				async content(event, trigger, player) {
					trigger.chooseonly = true;
					trigger.set("logSkill", "wending_yaliang");
					player
						.when("chooseToDiscardAfter")
						.filter((evt) => evt === trigger && evt.result?.bool && evt.result.cards?.length)
						.step(async (event, trigger, player) => {
							lib.wending_yaliang_addDelayed(player, "discard", trigger.result.cards.length);
						});
				},
			},
			damage: {
				audio: "wending_yaliang",
				trigger: { source: "damageBegin1" },
				forced: true,
				filter(event, player) {
					return wending_yaliang_delayed(player, "discard") > 0;
				},
				async content(event, trigger, player) {
					const cards = lib.wending_yaliang_damageCards(trigger);
					const num = lib.wending_yaliang_delayed(player, "discard");
					lib.wending_yaliang_clearDelayed(player, "discard");
					const discardNum = Math.min(num, player.countCards("he"));
					if (discardNum > 0) {
						await player.chooseToDiscard(`雅量：弃置${get.cnNumber(discardNum)}张牌`, "he", discardNum, true);
					}
					if (cards.length) {
						await player.gain(cards, "gain2");
					}
				},
			},
		},
	},
// === 养晦 ===
	wending_yanghui: {
		audio: 2,
		trigger: {
			player: ["damageEnd", "loseAfter"],
			global: "loseAsyncAfter",
		},
		filter(event, player) {
			if (event.name === "damage") {
				return true;
			}
			return wending_yanghui_phaseDiscardCards(event, player).length >= 2;
		},
		ai: {
			effect: {
				target(card, player, target) {
					// 受伤=翻面+摸3：对养晦拥有者动手前敌人会掂量（本引擎 maixie 无劝退消费，必须写 effect.target）
					if (player.hasSkillTag("jueqing", false, target)) return [1, -1];
					if (get.tag(card, "damage")) return [1, 0.55];
				},
			},
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseBool(get.prompt2(event.skill)).set("ai", () => true).forResult();
		},
		async content(event, trigger, player) {
			await player.turnOver();
			await player.draw(3);
		},
	},
// === 咏絮 ===
	wending_yongxu: {
		audio: 2,
		direct:true,
		trigger: { player: ["useCard", "respond"] },
filter(event, player) {
		// 响应牌（杀→闪/锦囊→无懈等）→ 有 respondTo；无懈响应闪电（phaseJudge）不设 respondTo → 额外检测 _wuxie 父链
		if (!Array.isArray(event.respondTo)) {
			if (event.card?.name != "wuxie" || event.getParent("_wuxie")?.name != "_wuxie") {
				return false;
			}
		}
		return wending_yongxu_baseCards(event).length > 0;
	},
		check() {
			return true;
		},
		async content(event, trigger, player) {
			const base = lib.wending_yongxu_baseCards(trigger);
			if (!base.length) {
				return;
			}
			const hasClub = base.some((c) => get.suit(c, player) === "club");
			const hasTrick = base.some((c) => lib.wending_yongxu_isTrick(c, player));
			player.logSkill("wending_yongxu");
			if (hasClub && hasTrick) {
				const go = await player
					.chooseBool("咏絮：是否翻面并摸三张牌？")
					.set("ai", () => (player.needsToDiscard() > 0 ? 0 : 1))
					.forResult();
				if (go?.bool) {
					await player.turnOver();
					await player.draw(3);
				}
				return;
			}
			const needClub = !hasClub;
			const needTrick = !hasTrick;
			const filterCard = (card) => {
				if (!["h", "s"].includes(get.position(card))) {
					return false;
				}
				return (needClub && get.suit(card, player) === "club") || (needTrick && lib.wending_yongxu_isTrick(card, player));
			};
			if (!player.countCards("hs", filterCard)) {
				return;
			}
			const pick = await player
				.chooseCard({
					prompt: "咏絮：选择一张符合条件的手牌",
					selectCard: 1,
					position: "hs",
					forced: true,
					filterCard,
				})
				.set("ai", (card) => 6 - get.value(card))
				.forResult();
			if (!pick?.bool || !pick.cards?.length) {
				return;
			}
			// 直接构建 chooseUseTarget 事件，传实体卡引用
			const evt = game.createEvent("chooseUseTarget");
			evt.player = player;
			evt.card = pick.cards[0];
			evt.cards = pick.cards.slice(0);
			evt.targets = game.players.slice(0);
			evt.addCount = false;
			evt.setContent("chooseUseTarget");
			const useResult = await evt.forResult();
			if (useResult?.bool) {
				await player.draw();
			}
		},
	},

// === 传道 ===
shanhe_chuandao: {
    audio: 2,
    enable: "phaseUse",
    filter(event, player) {
        return player.countCards("h") > 0;
    },
    async content(event, trigger, player) {
        const maxGive = Math.max(1, player.countCards("h"));
        const cardResult = await player.chooseCard({
            position: "h",
            selectCard: [1, maxGive],
            prompt: "传道：选择要分配的手牌",
        }).set("ai", (card) => {
            if (ui.selected.cards.length >= 1) return 0;
            if (player.hasSkill("shanhe_shifu")) return get.value(card);
            return Math.max(0.1, 6 - get.value(card));
        }).forResult();
        if (!cardResult.bool || !cardResult.cards?.length) return;
        const cards = cardResult.cards;
        const targetResult = await player.chooseTarget("传道：选择分配目标", true, (card, p, t) => t !== p).set("ai", (target) => {
            const turnTargets = player.storage.shanhe_chuandao_turnTargets || [];
            const alreadyGiven = turnTargets.includes(target.playerid);
            const att = get.attitude(player, target);
            if (att > 0) {
                if (alreadyGiven) return 0.5;
                const nh = target.countCards("h");
                const suitsLeft = 4 - (player.storage.shanhe_chuandao_suits || []).length;
                if (target.hasSkill("haoshi")) return 10;
                if (nh <= 1) return 8;
                if (nh <= target.hp) return 6;
                if (suitsLeft > 0) return 4;
                if (player.hasSkill("shanhe_shifu") && target.isDamaged()) return 3;
                return 2;
            }
            if (alreadyGiven) return 0.01;
            const hasQiyi = player.hasSkill("shanhe_qiyi");
            const hasShifu = player.hasSkill("shanhe_shifu");
            const noMuzhong = !player.storage.shanhe_muzhong;

            if (hasQiyi) return 0;
            if (hasShifu && target.isDamaged()) return 0;
            if (hasShifu) return 0.3;
            if (noMuzhong) return 1;
            return 0.05;
        }).forResult();
        if (!targetResult.bool || !targetResult.targets?.length) return;
        const target = targetResult.targets[0];
        await player.give(cards, target);
        player.storage.shanhe_chuandao_suits ??= [];
        player.storage.shanhe_chuandao_targets ??= [];
        player.storage.shanhe_chuandao_turnTargets ??= [];
        for (const card of cards) {
            const suit = get.suit(card, player);
            if (lib.suit.includes(suit) && !player.storage.shanhe_chuandao_suits.includes(suit)) {
                player.storage.shanhe_chuandao_suits.push(suit);
            }
        }
        if (!player.storage.shanhe_chuandao_targets.includes(target.playerid)) {
            player.storage.shanhe_chuandao_targets.push(target.playerid);
        }
        if (!player.storage.shanhe_chuandao_turnTargets.includes(target.playerid)) {
            player.storage.shanhe_chuandao_turnTargets.push(target.playerid);
        }
        player.markSkill("shanhe_chuandao");
        if (player.storage.shanhe_chuandao_suits.length >= 4 && !player.storage.shanhe_chuandao_drew) {
            const X = Math.min(player.storage.shanhe_chuandao_turnTargets.length, 3);
            await player.draw(X);
            player.storage.shanhe_chuandao_drew = true;
            player.storage.shanhe_chuandao_suits = [];
            player.markSkill("shanhe_chuandao");
        }
    },
    ai: {
        order: 6,
        result: {
            player: function(player) {
                var friends = game.filterPlayer(function(p) {
                    return p !== player && get.attitude(player, p) > 0;
                });
                if (friends.length > 0) return 1;
                if (!player.storage.shanhe_muzhong) return 0.5;
                return 0;
            }
        },
    },
    group: ["shanhe_chuandao_clear"],
    mark: true,
    marktext: "道",
    intro: {
        content(storage, player) {
            const suits = player.storage.shanhe_chuandao_suits || [];
            const turnTargets = player.storage.shanhe_chuandao_turnTargets || [];
            const targets = player.storage.shanhe_chuandao_targets || [];
            const getNames = ids => ids.map(id => {
                const p = game.findPlayer(pp => pp.playerid === id) || game.dead.find(pp => pp.playerid === id);
                return p ? get.translation(p) : "未知";
            }).join("、");
            const parts = [];
            if (suits.length) parts.push(`已集花色：${suits.map(s => get.translation(s)).join("、")}`);
            if (turnTargets.length) parts.push(`本回合已传道：${turnTargets.length}人`);
            if (targets.length) parts.push(`累计传道：${getNames(targets)}`);
            return parts.length ? parts.join("<br>") : "无记录";
        },
    },
    subSkill: {
        clear: {
            trigger: {
                player: "phaseAfter",
            },
            forced: true,
            popup: false,
            silent: true,
            charlotte: true,
            content(event, trigger, player) {
                delete player.storage.shanhe_chuandao_drew;
                player.storage.shanhe_chuandao_turnTargets = [];
                if ((player.storage.shanhe_chuandao_suits || []).length) {
                    player.markSkill("shanhe_chuandao");
                } else {
                    player.unmarkSkill("shanhe_chuandao");
                }
            },
            "skill_id": "shanhe_chuandao_clear",
            sub: true,
            sourceSkill: "shanhe_chuandao",
            "_priority": 0,
        },
    },
},
// === 扶主 ===
shanhe_fuzhu: {
	audio: 2,
	trigger: { source: "damageAfter" },
	usable: 1,
	filter(event, player) {
		return player.storage.shanhe_yongli_target?.isIn();
	},
	async content(event, trigger, player) {
		await player.draw(2);
		const target = player.storage.shanhe_yongli_target;
		const result = await player.chooseCard({
			position: "h",
			selectCard: [2, 2],
			forced: true,
			prompt: "选择两张牌交给" + get.translation(target),
		}).set("ai", card => 6 - get.value(card, target)).forResult();
		if (result.cards?.length) {
			await player.give(result.cards, target);
		}
		const current = _status.currentPhase;
		const allSkills = current.getSkills(null, false, false);
		const skills = allSkills.filter(id => {
			const info = lib.translate[id + "_info"];
			const count = get.skillCount(id, current);
			const triggerCount = current.getStat("triggerSkill")[id];
			return info && info.match(/"?出牌阶段限一次/g) &&
				(get.skillCount(id, current) > 0 || current.getStat("triggerSkill")[id] > 0);
		});
		if (skills.length) {
		const controlResult = await player.chooseControl(skills, "cancel2")
			.set("prompt", "为" + get.translation(current) + "选择一个技能重置为未发动")
			.set("ai", () => skills[0])
			.forResult();
			if (controlResult.control != "cancel2") {
				delete current.getStat("skill")[controlResult.control];
				delete current.getStat("triggerSkill")[controlResult.control];
			}
		}
	},
},
// === 和溪 ===
shanhe_hexi: {
	audio: 2,
	dutySkill: true,
	derivation: ["shanhe_zhusha", "shanhe_zhuguang"],
	group: ["shanhe_hexi_start", "shanhe_hexi_achieve", "shanhe_hexi_fail"],
	mark: true,
	marktext: "溪",
	intro: {
		content(storage, player) {
			const partner = player.storage.shanhe_hexi_partner;
			if (player.storage.shanhe_hexi_done) {
				return `使命已${player.storage.shanhe_hexi_success ? "成功" : "失败"}${partner ? `（“和溪”角色：${get.translation(partner)}）` : ""}`;
			}
			return partner ? `“和溪”角色：${get.translation(partner)}` : "使命尚未开始";
		},
	},
	subSkill: {
		start: {
			charlotte: true,
			forced: true,
			trigger: { player: "phaseZhunbeiBegin" },
			filter(event, player) {
				return !player.storage.shanhe_hexi_partner;
			},
			async content(event, trigger, player) {
				const result = await player
					.chooseTarget(1, true, "和溪：选择一名其他角色与之拼点", (card, player, target) => target !== player && player.canCompare(target))
					.set("ai", (target) => -get.attitude(player, target))
					.forResult();
				if (!result?.bool || !result.targets?.length) return;
				const partner = result.targets[0];
				player.storage.shanhe_hexi_partner = partner;
				player.markSkill("shanhe_hexi");
				const compare = await player.chooseToCompare(partner).forResult();
				if (compare.bool && partner.countGainableCards(player, "he") > 0) {
					await player.gainPlayerCard(partner, "he", true).set("prompt", "和溪：获得其一张牌").forResult();
				}
				// 你与其始终互相视为在其攻击范围内：双方各挂永久 mod（各自 storage 指向对方），使命结算后仍保留
				player.storage.shanhe_hexi_range = partner;
				partner.storage.shanhe_hexi_range = player;
				player.addSkill("shanhe_hexi_range");
				partner.addSkill("shanhe_hexi_range");
				// 给牌加成独立挂载（使命结算后仍保留）
				player.addSkill("shanhe_hexi_give");
			},
		},
		achieve: {
			charlotte: true,
			name: "和溪",
			forced: true,
			skillAnimation: true,
			animationColor: "water",
			trigger: { global: "dying" },
			filter(event, player) {
				if (player.storage.shanhe_hexi_done) return false;
				const partner = player.storage.shanhe_hexi_partner;
				return !!partner && event.player === partner && player.isIn();
			},
			async content(event, trigger, player) {
				player.storage.shanhe_hexi_done = true;
				player.storage.shanhe_hexi_success = true;
				player.awakenSkill("shanhe_hexi", true);
				player.updateMarks("shanhe_hexi");
				game.log(player, "使命成功");
				await player.addSkills("shanhe_zhusha");
				// “下回合出牌阶段”排除使命成功的当前回合：记录成功时的全局回合数
				player.storage.shanhe_hexi_successturn = game.phaseNumber;
				player.addSkill("shanhe_hexi_success_effect");
			},
		},
		fail: {
			charlotte: true,
			name: "和溪",
			forced: true,
			skillAnimation: true,
			animationColor: "fire",
			trigger: { global: "dying" },
			filter(event, player) {
				if (player.storage.shanhe_hexi_done) return false;
				const partner = player.storage.shanhe_hexi_partner;
				return !!partner && event.player === player && player.isIn();
			},
			async content(event, trigger, player) {
				player.storage.shanhe_hexi_done = true;
				player.storage.shanhe_hexi_success = false;
				player.awakenSkill("shanhe_hexi", true);
				player.updateMarks("shanhe_hexi");
				game.log(player, "使命失败");
				await player.recoverTo(1);
				await player.addSkills("shanhe_zhuguang");
				const partner = player.storage.shanhe_hexi_partner;
				if (partner && partner.isIn()) {
					partner.storage.shanhe_hexi_failturn = game.phaseNumber;
					partner.addSkill("shanhe_hexi_fail_effect");
				}
			},
		},
	},
},
// 接收“和溪”牌的角色获得的加成
shanhe_hexi_buff: {
	charlotte: true,
	name: "和溪",
	// 改手牌上限必须挂 handcard.png（R18）。这个技能没有 storage，靠 mark: true 让 addSkill 自动挂标记
	// （player.js:10954 `if (info.mark) … markSkill`），图标由 markimage 决定。
	mark: true,
	markimage: "image/card/handcard.png",
	intro: {
		name: "和溪",
		content(storage, player) {
			const num = player.countCards("h", (card) => card.hasGaintag("shanhe_hexi"));
			return `<li>手牌上限+${num}（手牌中“和溪”牌的数量）<br><li>当前手牌上限：${player.getHandcardLimit()}`;
		},
	},
	mod: {
		maxHandcard(player, num) {
			return num + player.countCards("h", (card) => card.hasGaintag("shanhe_hexi"));
		},
		cardUsable(card, player, num) {
			if (card.hasGaintag?.("shanhe_hexi")) return Infinity;
			return num;
		},
	},
	trigger: { player: "useCard1" },
	forced: true,
	popup: false,
	silent: true,
	filter(event, player) {
		return !!event.card.hasGaintag?.("shanhe_hexi");
	},
	async content(event, trigger, player) {
		if (!player.hasSkill("shanhe_hexi_rangeup")) player.addTempSkill("shanhe_hexi_rangeup");
		player.addMark("shanhe_hexi_rangeup", 1, false);
	},
},
// === 和溪·固国 ===
// 使命失败后“‘和溪’角色下回合的出牌阶段开始时”：同上
shanhe_hexi_fail_effect: {
	charlotte: true,
	forced: true,
	trigger: { player: "phaseUseBegin" },
	filter(event, player) {
		return game.phaseNumber > player.storage.shanhe_hexi_failturn;
	},
	async content(event, trigger, player) {
		player.logSkill("shanhe_hexi_fail_effect");
		player.removeSkill("shanhe_hexi_fail_effect");
		await player.chooseUseTarget({ name: "gz_guguoanbang", isCard: true });
	},
},
// “和溪”给牌加成：挂在和溪拥有者身上，监听其交给其他角色的牌
shanhe_hexi_give: {
	charlotte: true,
	forced: true,
	popup: false,
	silent: true,
	trigger: { global: "gainAfter" },
	filter(event, player) {
		if (event.giver !== player || event.player === player) return false;
		return !!event.cards?.length && event.player.isIn();
	},
	async content(event, trigger, player) {
		const target = trigger.player;
		target.addGaintag(trigger.cards, "shanhe_hexi");
		if (!target.hasSkill("shanhe_hexi_buff")) {
			target.addSkill("shanhe_hexi_buff");
			target.markSkill("shanhe_hexi_buff");
		}
	},
},
// “和溪”互相攻击范围 mod：双方各持一份，各自 storage.shanhe_hexi_range 指向对方
shanhe_hexi_range: {
	charlotte: true,
	mod: {
		inRange(player, target) {
			if (player.storage?.shanhe_hexi_range === target) return true;
			// 非拼点目标交给正常距离计算
			return "unchanged";
		},
	},
},
shanhe_hexi_rangeup: {
	charlotte: true,
	onremove: true,
	// 改攻击范围必须挂 attackRange.png（R18）。这个技能靠 addMark 自动挂标记（player.js:4640），
	// 所以不需要 mark: true；原来的 `intro.content: "攻击范围+#"` 没有 markimage 时会退化成字符标记。
	markimage: "image/card/attackRange.png",
	intro: {
		name: "和溪",
		content(storage, player) {
			return `<li>攻击范围+${storage || 0}<br><li>当前攻击范围：${player.getAttackRange(false)}`;
		},
	},
	mod: {
		attackRange(player, num) {
			return num + player.countMark("shanhe_hexi_rangeup");
		},
	},
},
// === 和溪·克复 ===
// 使命成功后“你的下回合出牌阶段开始时”：独立顶层技能动态挂载（不进 group，避免 awakenSkill 断链）
shanhe_hexi_success_effect: {
	charlotte: true,
	forced: true,
	trigger: { player: "phaseUseBegin" },
	filter(event, player) {
		return game.phaseNumber > player.storage.shanhe_hexi_successturn;
	},
	async content(event, trigger, player) {
		player.logSkill("shanhe_hexi_success_effect");
		player.removeSkill("shanhe_hexi_success_effect");
		await player.chooseUseTarget({ name: "gz_kefuzhongyuan", isCard: true }, true);
	},
},
// === 合纵 ===
shanhe_hezong: {
	audio: 2,
	enable: "phaseUse",
	zhuanhuanji: true,
	mark: true,
	marktext: "☯",
	intro: {
		content(storage) {
			return "转换技，出牌阶段，你可以" + (storage ? "弃置两张牌并令一名本回合未以此法使用过【树上开花】的角色视为使用一张【树上开花】" : "弃置一张牌并视为使用一张【声东击西】") + "。";
		},
	},
	filter(event, player) {
		if (!player.storage.shanhe_hezong) {
			return player.countCards("he") > 0 && game.countPlayer() > 2;
		}
		return player.countCards("he") > 1 && game.hasPlayer((current) => {
			return !current.hasSkill("shanhe_hezong_used") && current.hasUseTarget({ name: "kaihua", isCard: true }, null, false);
		});
	},
	async content(event, trigger, player) {
		if (!player.storage.shanhe_hezong) {
			const discard = await player
				.chooseToDiscard("合纵：弃置一张牌并视为使用一张【声东击西】", 1, "he", true)
				.set("ai", (card) => get.value({ name: "shengdong", isCard: true }, player) - get.value(card, player))
				.forResult();
			if (!discard.bool) return;
			await player.chooseUseTarget(get.autoViewAs({ name: "shengdong", isCard: true }), true, false);
		} else {
			const discard = await player
				.chooseToDiscard("合纵：弃置两张牌并令一名角色视为使用一张【树上开花】", 2, "he", true)
				.set("ai", (card) => get.value({ name: "kaihua", isCard: true }, player) - get.value(card, player))
				.forResult();
			if (!discard.bool) return;
			const result = await player
				.chooseTarget("合纵：选择一名本回合未以此法使用过【树上开花】的角色", (card, p, target) => {
					return !target.hasSkill("shanhe_hezong_used") && target.hasUseTarget({ name: "kaihua", isCard: true }, null, false);
				})
				.set("ai", (target) => get.attitude(player, target))
				.forResult();
			if (!result.bool || !result.targets?.length) return;
			const target = result.targets[0];
			target.addTempSkill("shanhe_hezong_used", { global: "phaseBeginStartAfter" });
			await target.chooseUseTarget({
				card: get.autoViewAs({ name: "kaihua", isCard: true }),
				forced: true,
				prompt: `${get.translation(player)}对你发动了【合纵】###视为使用一张【树上开花】`,
			});
		}
		player.changeZhuanhuanji("shanhe_hezong");
	},
	ai: {
		// 出牌阶段 AI 排序依赖 ai.order(此前缺失,AI 不会主动发动);
		// 弃牌/选目标的收益已由 content 内各选择自带 ai 评估
		order: 5,
		result: { player: 1 },
	},
	subSkill: {
		used: {
			charlotte: true,
			onremove: true,
		},
	},
},
// === 惑語 ===
shanhe_huoyu: {
	audio: 2,
	enable: "phaseUse",
	usable(skill, player) {
		return player.maxHp - player.hp;
	},
	filterTarget(card, player, target) {
		return target != player;
	},
	async content(event, trigger, player) {
		const { target } = event;
		await player.draw(1);
		await target.draw(1);
		await player.useCard(get.autoViewAs({ name: "tuixinzhifu", isCard: true }), target);
	},
	ai: {
		order: 1,
		result: {
			target(player, target) {
				return get.effect(target, { name: "tuixinzhifu" }, player, player);
			},
		},
	},
},
// === 脧粮 ===
shanhe_jueliang: {
	audio: 2,
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		return event.filterCard(get.autoViewAs({ name: "wugu", isCard: true, storage: { shanhe_jueliang: true } }, "unsure"), player, event);
	},
	group: ["shanhe_jueliang_reduce", "shanhe_jueliang_remain"],
	ai: {
		order: 5,
		result: { player: 1 },
	},
	async content(event, trigger, player) {
		const result = await player
			.chooseToDiscard("脧粮：弃置任意张牌（可不弃置）", [0, Infinity], "he")
			.set("ai", card => 6 - get.value(card))
			.forResult();
		if (!result?.bool) return;
		const cards = result.cards || [];
		await player.discard(cards);
		player.logSkill("shanhe_jueliang");
		const vcard = get.autoViewAs({ name: "wugu", isCard: true, storage: { extraCardsNum: cards.length, shanhe_jueliang: true } });
		await player.chooseUseTarget(vcard, true, false);
	},
	subSkill: {
		reduce: {
			charlotte: true,
			trigger: { player: "useCard" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.card?.storage?.shanhe_jueliang;
			},
			async content(event, trigger, player) {
				const X = player.hp;
				const result = await player
					.chooseTarget(`脧粮：选择要取消的目标（至多${X}个）`, [0, X], (card, p, target) => trigger.targets.includes(target))
					.set("ai", target => -get.attitude(player, target))
					.forResult();
				if (result?.targets?.length) {
					trigger.excluded.addArray(result.targets);
				}
			},
		},
		remain: {
			charlotte: true,
			trigger: { global: "wuguRemained" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return event.card?.storage?.shanhe_jueliang;
			},
			async content(event, trigger, player) {
				const cards = trigger.remained || [];
				if (!cards.length) return;
				const res = await player.chooseBool(get.prompt2("shanhe_jueliang"), "获得置入弃牌堆的剩余牌？").set("ai", () => true).forResult();
				if (res?.bool) {
					await player.gain(cards, "gain2");
				}
			},
		},
	},
},
// === 抗辩 ===
shanhe_kangbian: {
	audio: 2,
	trigger: { player: "useCardToPlayer", global: "useCardToPlayer" },
	usable: 1,
	filter(event, player) {
		if (event.targets.length !== 1) return false;
		if (event.player === player && event.target !== player) return true;
		if (event.target === player && event.player !== player && get.name(event.card) === "sha") return true;
		return false;
	},
	async content(event, trigger, player) {
		const target = trigger.player === player ? trigger.target : trigger.player;
		if (!target.countCards("h")) return;
		const handCards = player.getCards("h");
		const turnDiscards = lib.getTurnDiscardCards();
		const dialogSections = ["抗辩：选择拼点牌"];
		if (handCards.length) dialogSections.push("手牌", handCards);
		if (turnDiscards.length) dialogSections.push("本回合弃牌堆", turnDiscards);
		const chooseResult = await player.chooseButton(dialogSections, true).set("ai", (button) => {
			return 6 - get.value(button.link, player);
		}).forResult();
		if (!chooseResult.bool || !chooseResult.links.length) return;
		const selectedCard = chooseResult.links[0];
		const compare = player.chooseToCompare(target);
		compare.set("fixedResult", { [player.playerid]: selectedCard });
		const { bool: win } = await compare.forResult();
		if (win) {
			const gainTargets = await player.chooseTarget(
				"抗辩：选择至多三名其他角色，获得其各一张手牌",
				[1, 3],
				(card, p, t) => t !== player && t.countCards("h") > 0
			).set("ai", (target) => {
				const player = _status.event.player;
				if (get.attitude(player, target) < 0) return target.countCards("h");
				return 0;
			}).forResult();
			if (gainTargets.bool && gainTargets.targets.length) {
				const gainedCards = [];
				for (const t of gainTargets.targets) {
					const cardResult = await player.gainPlayerCard(t, "h", true).forResult();
					if (cardResult.bool && cardResult.cards.length) {
						gainedCards.push({ target: t, card: cardResult.cards[0] });
					}
				}
				for (const { target: t } of gainedCards) {
					if (player.countCards("h") > 0) {
						const giveResult = await player.chooseCard("h", true, `抗辩：交给${get.translation(t)}一张牌`).set("ai", (card) => {
							return -get.value(card);
						}).forResult();
						if (giveResult.bool && giveResult.cards.length) {
							await player.give(giveResult.cards, t);
						}
					}
				}
			}
		} else {
			await player.loseHp();
		}
	},
	group: "shanhe_kangbian_pindian",
	// check 必须位于技能顶层:触发技 AI 询问只读 info.check(content.js:3589),ai.check 不被消费
	check(event, player) {
		const target = event.player === player ? event.target : event.player;
		if (get.attitude(player, target) >= 0) return 0;
		const hasBig = player.getCards("h").some(c => get.number(c) >= 10);
		return hasBig ? 1 : 0;
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 抗辩·拼点 ===
shanhe_kangbian_pindian: {
	name: "抗辩·拼点",
	direct: true,
	trigger: { global: "chooseToCompareBegin" },
	filter(event, player) {
		if (event.player !== player && !event.targets?.includes(player) && event.target !== player) return false;
		if (event.fixedResult?.[player.playerid]) return false;
		return getTurnDiscardCards().length > 0;
	},
	async content(event, trigger, player) {
		const handCards = player.getCards("h");
		const turnDiscards = lib.getTurnDiscardCards();
		const dialogSections = ["抗辩·拼点：选择拼点牌"];
		if (handCards.length) dialogSections.push("手牌", handCards);
		if (turnDiscards.length) dialogSections.push("本回合弃牌堆", turnDiscards);
		const result = await player.chooseButton(dialogSections, true).set("ai", (button) => {
			return 6 - get.value(button.link, player);
		}).forResult();
		if (result.bool && result.links.length) {
			trigger.fixedResult = trigger.fixedResult || {};
			trigger.fixedResult[player.playerid] = result.links[0];
		}
	},
},
// === 募众 ===
shanhe_muzhong: {
    audio: 2,
    enable: "phaseUse",
    limited: true,
    filter(event, player) {
        const targets = player.storage.shanhe_chuandao_targets;
        if (!Array.isArray(targets) || !targets.length) return false;
        return targets.some(id => {
            const p = game.findPlayer(pp => pp.playerid === id);
            return p?.isIn() && p.countCards("h") > 0;
        });
    },
    async content(event, trigger, player) {
        player.awakenSkill(event.name);
        const targetIds = player.storage.shanhe_chuandao_targets || [];
        const available = targetIds.map(id => game.findPlayer(p => p.playerid === id)).filter(p => p?.isIn() && p.countCards("h") > 0);
        if (!available.length) return;
        const targetResult = await player.chooseTarget(
            "募众：选择要令其展示牌的角色（曾对其发动过传道）",
            [1, available.length],
            (card, p, t) => available.includes(t)
        ).set("ai", (target) => {
            return 1;
        }).forResult();
        const targets = targetResult.targets || [];
        if (!targets.length) return;
        const typeSet = new Set();
        for (const target of targets) {
            if (!target.isIn() || !target.countCards("h")) continue;
            const result = await target.chooseCard("h", true, `募众：展示并交给${get.translation(player)}一张牌`).set("ai", (card) => {
                const att = get.attitude(target, player);
                if (att > 0) {
                    const curTypes = new Set(typeSet);
                    player.getCards("he").forEach(c => curTypes.add(get.type2(c)));
                    const cardType = get.type2(card, target);
                    if (!curTypes.has(cardType)) return 20 + get.value(card, target);
                    return 10 - get.value(card, target);
                }
                return 6 - get.value(card, target);
            }).forResult();
            if (result.bool && result.cards?.length) {
                const card = result.cards[0];
                await target.give(card, player);
                typeSet.add(get.type2(card, player));
            }
        }
        if (typeSet.has("basic") && typeSet.has("trick") && typeSet.has("equip")) {
            await player.addSkill("shanhe_qiyi");
            player.popup("起义");
        } else {
            await player.addSkill("shanhe_shifu");
            player.popup("施符");
        }
    },
    ai: {
        order: 1,
        result: { player: 1 },
    },
},
// === 起义 ===
shanhe_qiyi: {
    audio: 2,
    group: ["shanhe_qiyi_gain", "shanhe_qiyi_loss"],
    ai: {
        order: 5,
        result: { player: 1 },
    },
    subSkill: {
        gain: {
            name: "起义",
            trigger: { player: "gainAfter" },
            usable: 1,
            filter(event, player) {
                return event.getParent("phaseDraw")?.player != player;
            },
            async content(event, trigger, player) {
                await player.draw(2);
                const targets = game.filterPlayer(p => p !== player && p.isIn());
                if (!targets.length) return;
                const result = await player.chooseTarget(
                    "起义：分配给至多两名其他角色各一张牌",
                    [1, Math.min(2, targets.length)],
                    (card, p, t) => t !== player
                ).set("ai", (target) => {
                    const player = _status.event.player;
                    const att = get.attitude(player, target);
                    if (att > 0) return att + 5;
                    return 0;
                }).forResult();
                if (result.targets?.length) {
                    for (const target of result.targets) {
                        if (player.countCards("h") > 0) {
                            const giveResult = await player.chooseCard("h", true, `起义：给${get.translation(target)}一张牌`).set("ai", (card) => {
                                const player = _status.event.player;
                                const att = get.attitude(player, target);
                                if (att > 0) return get.value(card, player);
                                return -get.value(card, player);
                            }).forResult();
                            if (giveResult.cards?.length) {
                                await player.give(giveResult.cards, target);
                            }
                        }
                    }
                }
            },
        },
        loss: {
            name: "起义",
            trigger: { player: "loseAfter" },
            usable: 1,
            filter(event, player) {
                const parent = event.getParent();
                return parent?.name !== "phaseDiscard" && parent?.name !== "useCard";
            },
            async content(event, trigger, player) {
                const targets = game.filterPlayer(p => p !== player && p.isIn());
                if (!targets.length) return;
                const result = await player.chooseTarget(
                    "起义：对至多两名其他角色各造成1点雷电伤害",
                    [1, Math.min(2, targets.length)],
                    (card, p, t) => t !== player
                ).set("ai", (target) => {
                    const player = _status.event.player;
                    const damage = get.damageEffect(target, player, player, "thunder");
                    if (damage > 0) return damage + 2;
                    return 0;
                }).forResult();
                if (result.targets?.length) {
                    for (const target of result.targets) {
                        await target.damage(1, "thunder");
                    }
                }
            },
        },
    },
},
// === 施符 ===
shanhe_shifu: {
    audio: 2,
    trigger: { global: "gainAfter" },
    forced: true,
    filter(event, player) {
        if (event.player === player) return false;
        if (_status.currentPhase === event.player) return false;
        if (event.giver !== player) return false;
        const cards = event.getg?.(event.player) || event.cards || [];
        if (cards.some(c => c.hasGaintag?.("shanhe_shifu_return"))) return false;
        return true;
    },
    async content(event, trigger, player) {
        const target = trigger.player;
        if (!target?.isIn()) return;
        const cards = trigger.getg?.(target) || trigger.cards || [];
        if (!cards.length) return;
        await target.addToExpansion(cards, player, "give").forResult();
        for (const card of cards) {
            card.addGaintag("shanhe_shifu_return");
        }
        await target.recover(1);
        if (!target.hasSkill("shanhe_shifu_return")) {
            target.storage.shanhe_shifu_owner = player;
            target.addTempSkill("shanhe_shifu_return", { player: "phaseBeginStartAfter" });
        }
    },
    subSkill: {
        "return": {
            trigger: { player: "phaseBeginStart" },
            forced: true,
            mark: true,
            intro: { content: "expansion", markcount: "expansion" },
            onremove(player, skill) {
                const cards = player.getExpansions(skill);
                if (cards.length) {
                    player.loseToDiscardpile({ cards });
                }
            },
            async content(event, trigger, player) {
                const skillOwner = player.storage.shanhe_shifu_owner;
                if (!skillOwner?.isIn()) {
                    player.removeSkill("shanhe_shifu_return");
                    return;
                }
                const fuCards = player.getExpansions("shanhe_shifu_return");
                if (!fuCards.length) {
                    player.removeSkill("shanhe_shifu_return");
                    return;
                }
                const num = fuCards.length;
                const handCount = player.countCards("h");
                const toGive = Math.min(num, handCount);
                if (toGive > 0) {
                    const result = await player.chooseCard("h", true, toGive, `施符：交给${get.translation(skillOwner)}${toGive}张牌`).forResult();
                    if (result.cards?.length) {
                        await player.give(result.cards, skillOwner);
                    }
                }
                await player.gain(fuCards, player, "give");
                await player.loseHp(1);
                for (const card of fuCards) {
                    card.removeGaintag("shanhe_shifu_return");
                }
                player.removeSkill("shanhe_shifu_return");
            },
        },
    },
},
// === 殊途 ===
shanhe_shutu: {
	audio: 2,
	locked: true,
	trigger: { player: "phaseAfter" },
	forced: true,
	filter(event, player) {
		const change = game.getGlobalHistory("changeHp", evt => evt.player == player);
		return change.some(evt => evt.num < 0) != change.some(evt => evt.num > 0);
	},
	async content(event, trigger, player) {
		const change = game.getGlobalHistory("changeHp", evt => evt.player == player);
		const decrease = change.some(evt => evt.num < 0);
		const increase = change.some(evt => evt.num > 0);
		if (decrease) {
			await player.recover();
		}
		else {
			await player.loseHp();
		}
		const result = await player
			.chooseTarget(get.prompt2("shanhe_shutu"), "选择一名其他角色，视为对其使用一张【决斗】", lib.filter.notMe)
			.set("ai", target => get.effect(target, { name: "juedou" }, player, player))
			.forResult();
		if (result?.bool && result.targets?.length) {
			await player.useCard(get.autoViewAs({ name: "juedou", isCard: true }), result.targets[0]);
		}
	},
},
// === 韬略 ===
shanhe_taolue: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { global: "useCardAfter" },
	filter(event, player) {
		if (event.player != player) return false;
		if (get.type2(event.card) != "trick") return false;
		if (event.targets.length == 1) return true;
		return event.targets.length == 2 && get.info(event.card, false)?.complexTarget;
	},
	async content(event, trigger, player) {
		const target = trigger.targets[0];
		const last = player.storage.shanhe_taolue_last;
		player.storage.shanhe_taolue_last = target;
		if (!last || last == target) return;
		if (last.isDead() || last.isOut() || target.isDead() || target.isOut()) return;
		const num1 = last.countCards("h");
		const num2 = target.countCards("h");
		if (num1 == num2) return;
		if (num1 > num2) {
			const X = Math.ceil((num1 - num2) / 2);
			await last.chooseToGive(target, X, "h", true);
		} else {
			const X = Math.ceil((num2 - num1) / 2);
			await target.chooseToGive(last, X, "h", true);
		}
	},
	group: ["shanhe_taolue_record", "shanhe_taolue_clear"],
	subSkill: {
		record: {
			charlotte: true,
			trigger: { global: "useCardAfter" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				if (event.player == player) return false;
				if (get.type2(event.card) != "trick") return false;
				if (event.targets.length == 1) return true;
				return event.targets.length == 2 && get.info(event.card, false)?.complexTarget;
			},
			content(event, trigger, player) {
				player.storage.shanhe_taolue_last = trigger.targets[0];
			},
		},
		clear: {
			charlotte: true,
			trigger: { global: "phaseBeginStart" },
			forced: true,
			popup: false,
			silent: true,
			filter(event, player) {
				return player.storage.shanhe_taolue_last;
			},
			async content(event, trigger, player) {
				delete player.storage.shanhe_taolue_last;
			},
		},
	},
},
// === 讨佞 ===
shanhe_taoning: {
	audio: 2,
	trigger: { player: "useCardToPlayer" },
	usable: 1,
	filter(event, player) {
		if (event.targets.length != 1) return false;
		if (event.player == player && get.type(event.card) == "basic") return true;
		return event.target == player && get.suit(event.card) == "none";
	},
	check(event, player) {
		if (event.player === player) return 1;
		const cur = _status.currentPhase;
		if (!cur) return 0;
		return get.damageEffect(cur, player, player) > 0 ? 1 : 0;
	},
	async content(event, trigger, player) {
		// ⚠️ 必须 .forResult()：`await 事件对象` 走 GameEvent.then（gameEvent.js:75-76），
		// 它 resolve 的是 `void 0`，拿不到 result；只有 forResult()（:115-118）才返回 event.result。
		const result = await player
			.chooseControl("摸两张牌", "造成1点伤害")
			.set("prompt", get.prompt("shanhe_taoning"))
			.set("ai", () => {
				const evt = _status.event.getParent("useCardToPlayer");
				if (evt && evt.player === _status.event.player) return "摸两张牌";
				if (_status.event.player.isDamaged() || _status.event.player.countCards("h") < 2) return "摸两张牌";
				return "造成1点伤害";
			})
			.forResult();
		if (!result?.control) return;
		if (result.control == "摸两张牌") await player.draw(2);
		else await _status.currentPhase.damage(1, player);
	},
},
// === 隐山 ===
shanhe_yinshan: {
	audio: 2,
	trigger: { player: "phaseJieshuBegin" },
	async content(event, trigger, player) {
		const handCards = player.getCards("h");
		if (handCards.length) {
			await player.discard(handCards);
		}
		const lostHp = player.maxHp - player.hp;
		if (lostHp > 0) {
			await player.draw(lostHp);
		}
	},
	// check 必须位于技能顶层:触发技 AI 询问只读 info.check(content.js:3589),ai.check 不被消费
	check(event, player) {
		const handCards = player.getCards("h");
		if (!handCards.length) return 0;
		const totalValue = handCards.reduce((sum, c) => sum + get.value(c, player), 0);
		const avgValue = totalValue / handCards.length;
		const lostHp = player.maxHp - player.hp;
		if (avgValue < 5 && lostHp > handCards.length) return 1;
		return 0;
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 拥立 ===
// 绮武
// === 拥立 ===
shanhe_yongli: {
	audio: 2,
	trigger: { global: "roundStart" },
	forced: true,
	init(player, skill) {
		player.addSkill(skill + "_die");
	},
	onremove(player, skill) {
		player.removeSkill(skill + "_die");
	},
	async content(event, trigger, player) {
		if (player.hasSkill("shanhe_yunmo")) player.removeSkill("shanhe_yunmo");
		if (!player.hasSkill("shanhe_fuzhu")) player.addSkill("shanhe_fuzhu");
		// ⚠️ 必须 .forResult()：`await 事件对象` 走 GameEvent.then（gameEvent.js:75-76），
		// resolve 的是 `void 0`；写成 `const { result } = await player.chooseTarget(...)`
		// 会抛 Cannot destructure property 'result' of ... as it is undefined。
		const result = await player
			.chooseTarget("拥立", "选择一名其他角色", (card, player, target) => target != player)
			.forResult();
		if (!result?.targets?.length) return;
		const target = result.targets[0];
		if (target.hasSkill("tianming")) {	
			target.addTempSkill("twzhuiting", "roundEnd");
		} else {
			target.addTempSkill("tianming", "roundEnd");
		}
		player.storage.shanhe_yongli_target = target;
		target.addTempSkill("shanhe_yongli_mark", "roundEnd");
	},
	subSkill: {
		die: {
			trigger: { global: "dieAfter" },
			forced: true,
			filter(event, player) {
				return player.storage.shanhe_yongli_target?.playerid == event.player.playerid;
			},
			async content(event, trigger, player) {
				delete player.storage.shanhe_yongli_target;
				player.addSkill("shanhe_yunmo");
				player.removeSkill("shanhe_fuzhu");
			},
		},
		mark: {
			mark: true,
			intro: { content: "被董相国拥立了" },
		},
	},
},
// === 渊峙 ===
shanhe_yuanzhi: {
	audio: 2,
	locked: true,
	init(player) {
		const weaponCount = game.filterPlayer().reduce((n, p) => n + p.countCards("e", card => get.subtype(card) == "equip1"), 0);
		const armorCount = game.filterPlayer().reduce((n, p) => n + p.countCards("e", card => get.subtype(card) == "equip2"), 0);
		const want = weaponCount > armorCount ? "xindangxian" : weaponCount < armorCount ? "kunfen" : null;
		if (want) {
			player.addAdditionalSkill("shanhe_yuanzhi", want, true);
		}
		player.storage.shanhe_yuanzhi_skill = want;
	},
	trigger: { global: ["equipAfter", "loseEnd", "loseAsyncEnd"] },
	forced: true,
	popup: false,
	silent: true,
	filter(event, player) {
		const cards = event.name == "equip" ? [event.card] : event.cards;
		return cards?.some(card => get.subtype(card)?.startsWith("equip"));
	},
	async content(event, trigger, player) {
		const weaponCount = game.filterPlayer().reduce((n, p) => n + p.countCards("e", card => get.subtype(card) == "equip1"), 0);
		const armorCount = game.filterPlayer().reduce((n, p) => n + p.countCards("e", card => get.subtype(card) == "equip2"), 0);
		const want = weaponCount > armorCount ? "xindangxian" : weaponCount < armorCount ? "kunfen" : null;
		const current = player.storage.shanhe_yuanzhi_skill;
		if (want == current) return;
		if (current) player.removeAdditionalSkill("shanhe_yuanzhi", current);
		if (want) player.addAdditionalSkill("shanhe_yuanzhi", want, true);
		player.storage.shanhe_yuanzhi_skill = want;
	},
	onremove(player) {
		const current = player.storage.shanhe_yuanzhi_skill;
		if (current) player.removeAdditionalSkill("shanhe_yuanzhi", current);
		delete player.storage.shanhe_yuanzhi_skill;
	},
},
// === 陨没 ===
shanhe_yunmo: {
	audio: 2,
	trigger: { player: "damageBegin2" },
	forced: true,
	filter(event, player) {
		return get.type(event.card) == "trick";
	},
	async content(event, trigger, player) {
		trigger.num++;
	},
},
// === 镇叛 ===
shanhe_zhenpan: {
	audio: 2,
	trigger: { player: "phaseZhunbeiBegin" },
	async content(event, trigger, player) {
		const Y = player.hp - 1;
		if (player.countCards("he") < 1 || player.countCards("he") < Y) return;
        await player.loseHp();
        const X = player.hp;
		const toDiscard = await player.chooseToDiscard("he", true, X).set("prompt", `镇叛：弃置${X}张牌`).forResult();
		if (!toDiscard.bool || !toDiscard.cards.length) return;
		const suits = [...new Set(toDiscard.cards.map(c => get.suit(c, player)).filter(s => lib.suit.includes(s)))];
		if (!suits.length) return;
		const targetResult = await player.chooseTarget("镇叛：选择一名其他角色观看其手牌", true, (card, p, t) => t !== p).set("ai", (target) => {
			const player = _status.event.player;
			if (get.attitude(player, target) > 0) return 0;
			return target.countCards("h");
		}).forResult();
		if (!targetResult.bool || !targetResult.targets.length) return;
		const target = targetResult.targets[0];
		await player.viewHandcards(target);
		target.addTempSkill("shanhe_zhenpan_ban", { global: "phaseJieshuAfter" });
		target.storage.shanhe_zhenpan_ban = suits;
	},
	// check 必须位于技能顶层:触发技 AI 询问只读 info.check(content.js:3589),ai.check 不被消费
	check(event, player) {
		if (player.hp < 1) return 0;
		if (player.hp === 1) {
			const hasPeach = player.getCards("h").some(c => get.name(c) === "tao");
			const hasJiu = player.getCards("h").some(c => get.name(c) === "jiu");
			if (!hasPeach && !hasJiu) return 0;
		}
		if (player.countCards("he") > player.hp - 1) return 1;
		return 0;
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
},
// === 镇叛·禁 ===
shanhe_zhenpan_ban: {
	charlotte: true,
	onremove: true,
	mod: {
		cardEnabled(card, player) {
			const suits = player.storage.shanhe_zhenpan_ban;
			if (suits?.length && suits.includes(get.suit(card))) return false;
		},
		cardRespondable(card, player) {
			const suits = player.storage.shanhe_zhenpan_ban;
			if (suits?.length && suits.includes(get.suit(card))) return false;
		},
		cardSavable(card, player) {
			const suits = player.storage.shanhe_zhenpan_ban;
			if (suits?.length && suits.includes(get.suit(card))) return false;
		},
	},
	mark: true,
	marktext: "镇",
	intro: { content: (storage) => "本回合不能使用或打出" + (storage || []).map(s => get.translation(s)).join("、") + "的牌" },
},
// === 执书 ===
	shanhe_zhishu: {
		audio: 2,
		locked: true,
		forced: true,
		trigger: { player: "gainAfter" },
	filter(event, player) {
		// 因执书自身的摸牌不重复结算（content 里用标记圈出）
		if (player.storage.shanhe_zhishu_draw) return false;
		return !!event.cards?.length;
	},
	async content(event, trigger, player) {
		const cards = trigger.cards.filter((card) => player.getCards("hejsx").includes(card));
		if (!cards.length) return;
		if (_status.currentPhase === player) {
			// 你的回合内：摸一张牌（此次获得不重复结算，标记圈出）
			player.storage.shanhe_zhishu_draw = true;
			try {
				await player.draw(1);
			} finally {
				player.storage.shanhe_zhishu_draw = false;
			}
		} else {
			// 你的回合外：获得的牌扣置于武将牌上，称为“执书”牌
			await player.addToExpansion({ cards, gaintag: ["shanhe_zhishu"] });
			player.updateMarks("shanhe_zhishu");
		}
	},
	onremove(player) {
		const cards = player.getExpansions("shanhe_zhishu");
		if (cards.length) player.loseToDiscardpile({ cards });
	},
	group: ["shanhe_zhishu_damage", "shanhe_zhishu_clear", "shanhe_zhishu_give"],
	mark: true,
	marktext: "书",
	intro: {
		markcount: "expansion",
		mark(dialog, storage, player) {
			const cards = player.getExpansions("shanhe_zhishu");
			if (cards.length) dialog.addSmall(cards);
			else dialog.addText('武将牌上没有“执书”牌');
		},
	},
	subSkill: {
		damage: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "damageBegin1" },
			filter(event, player) {
				// 武将牌上有牌（含“佞书”等任意置于武将牌上的牌）
				return event.num > 0 && player.countCards("x") > 0;
			},
			content(event, trigger, player) {
				trigger.num++;
			},
		},
		clear: {
			charlotte: true,
			forced: true,
			popup: false,
			silent: true,
			trigger: { player: "damageAfter" },
			filter(event, player) {
				return player.getExpansions("shanhe_zhishu").length > 0;
			},
			async content(event, trigger, player) {
				const cards = player.getExpansions("shanhe_zhishu");
				if (cards.length) await player.loseToDiscardpile({ cards });
			},
		},
		give: {
			charlotte: true,
			forced: true,
			trigger: { global: "phaseJieshuBegin" },
			filter(event, player) {
				return (
					player.getExpansions("shanhe_zhishu").length > 0 &&
					game.hasPlayer((current) => current !== player && current.isIn())
				);
			},
			async content(event, trigger, player) {
				const cards = player.getExpansions("shanhe_zhishu").slice();
				const others = game.filterPlayer((current) => current !== player && current.isIn());
				// 列 0 为“执书”牌池，其后每名其他角色一列，拖拽分配后一次交付
				const list = [["“执书”牌", cards]];
				others.forEach((target) => list.push([get.translation(target)]));
				const result = await player
					.chooseToMove("执书：将“执书”牌分配给其他角色", true)
					.set("list", list)
					.set("filterOk", (moved) => moved[0].length === 0)
					.set("processAI", (list2) => {
						const targets = game.filterPlayer((current) => current !== player && current.isIn());
						const moved = list2.map(() => []);
						const pool = list2[0][1].slice().sort((a, b) => get.value(b, player) - get.value(a, player));
						for (const card of pool) {
							let best = 0;
							let bestScore = -Infinity;
							for (let i = 0; i < targets.length; i++) {
								const score = get.attitude(player, targets[i]) * get.value(card, targets[i]);
								if (score > bestScore) {
									bestScore = score;
									best = i;
								}
							}
							moved[best + 1].push(card);
						}
						return moved;
					})
					.forResult();
				if (!result?.bool) return;
				for (let i = 0; i < others.length; i++) {
					const giveCards = result.moved[i + 1];
					if (giveCards?.length) await player.give(giveCards, others[i]);
				}
			},
		},
	},
},
// === 众谪 ===
shanhe_zhongzhe: {
	audio: 2,
	locked: true,
	forced: true,
	trigger: { player: "phaseAfter" },
	filter(event, player) {
		return player.getHistory("useCard", evt => evt.card?.name == "wugu").length > 0;
	},
	async content(event, trigger, player) {
		const shown = player.getHistory("useCard", evt => evt.card?.name == "wugu")
			.reduce((arr, evt) => arr.addArray(evt.wuguShownCards || []), []);
		if (!shown.length) return;
		const gained = game.filterPlayer(p => p.getHistory("gain", evt => evt.cards?.some(c => shown.includes(c))).length > 0);
		const targets = game.filterPlayer(p => !gained.includes(p));
		if (!targets.length) return;
		const result = await player.chooseToDebate(targets).forResult();
		if (!result?.bool) return;
		if (result.opinion == "black") {
			for (const [target] of result.black || []) {
				await target.discardPlayerCard(player, "h", true);
				await target.draw();
			}
		} else if (result.opinion == "red") {
			for (const [target] of result.red || []) {
				await player.chooseToGive(target, 1, "h");
			}
			await player.recover();
		}
	},
},
// === 烛光 ===
shanhe_zhuguang: {
	audio: 2,
	locked: true,
	enable: ["chooseToUse", "chooseToRespond"],
	mark: true,
	marktext: "烛",
	intro: {
		markcount: "expansion",
		mark(dialog, storage, player) {
			const cards = player.getExpansions("shanhe_zhuguang");
			if (cards.length) dialog.addSmall(cards);
			else dialog.addText('武将牌上没有“佞书”');
		},
	},
	filter(event, player) {
		const cards = player.getExpansions("shanhe_zhuguang");
		if (!cards.length) return false;
		return cards.some((card) => event.filterCard(card, player, event));
	},
	hiddenCard(player, name) {
		return player.getExpansions("shanhe_zhuguang").some((card) => card.name == name);
	},
	chooseButton: {
		dialog(event, player) {
			return ui.create.dialog("烛光：选择使用或打出的“佞书”", player.getExpansions("shanhe_zhuguang"));
		},
		filter(button, player) {
			const evt = get.event().getParent();
			return evt?.filterCard?.(button.link, player, evt) ?? false;
		},
		check(button) {
			return get.player().getUseValue(button.link) + 0.1;
		},
		backup(links, player) {
			const card = links[0];
			return {
				audio: "shanhe_zhuguang",
				viewAs: get.autoViewAs(card, [card]),
				selectCard: -1,
				filterCard() {
					return false;
				},
				async precontent(evt, _, player2) {
					const card2 = lib.skill.shanhe_zhuguang_backup.card;
					evt.result.cards = [card2];
					evt.result.card = get.autoViewAs(card2, [card2]);
				},
				popname: true,
			};
		},
		prompt(links, player) {
			return `使用或打出【${get.translation(links[0].name)}】`;
		},
	},
	ai: {
		// 响应/使用共用一个技能：没有 order 时 AI 不会在任何窗口点它
		order(item, player) {
			const evt = _status.event;
			if (evt?.name === "chooseToRespond" || (typeof evt?.type == "string" && evt.type.startsWith("respond"))) return 9;
			return 4;
		},
		respondSha: true,
		respondShan: true,
		save: true,
		skillTagFilter(player, tag, arg) {
			const cards = player.getExpansions("shanhe_zhuguang");
			switch (tag) {
				case "respondSha":
					return cards.some((card) => card.name == "sha");
				case "respondShan":
					return cards.some((card) => card.name == "shan");
				case "save":
					return cards.some((card) => card.name == "tao" || card.name == "jiu");
			}
			return false;
		},
	},
	group: ["shanhe_zhuguang_hoard", "shanhe_zhuguang_counter", "shanhe_zhuguang_damage"],
	subSkill: {
		hoard: {
			charlotte: true,
			forced: true,
			trigger: { player: "phaseJieshuBegin" },
			filter(event, player) {
				return player.countCards("h") > 0;
			},
			async content(event, trigger, player) {
				const cards = player.getCards("h");
				await player.addToExpansion({ cards, gaintag: ["shanhe_zhuguang"] });
				game.log(player, "将全部手牌扣置于武将牌上，称为“佞书”");
			},
		},
		counter: {
			charlotte: true,
			forced: true,
			trigger: { global: "useCard1" },
			filter(event, player) {
				if (event.player === player || !event.card) return false;
				return player.getExpansions("shanhe_zhuguang").some((card) => card.name == event.card.name);
			},
			async content(event, trigger, player) {
				const same = player.getExpansions("shanhe_zhuguang").filter((card) => card.name == trigger.card.name);
				const go = await player
					.chooseBool(`烛光：是否弃置一张同名“佞书”，令${get.translation(trigger.player)}使用的【${get.translation(trigger.card)}】无效？`)
					.set("ai", () => get.attitude(player, trigger.player) < 0)
					.forResult();
				if (!go?.bool) return;
				const discard = await player
					.chooseButton(["烛光：弃置一张同名“佞书”", [same, "card"]], true)
					.forResult();
				if (!discard?.bool || !discard.links?.length) return;
				await player.loseToDiscardpile({ cards: discard.links });
				game.log(trigger.card, "无效");
				// neutralize：untrigger + finish，本次使用整体无效，牌依常规进入弃牌堆
				await trigger.neutralize();
			},
		},
		damage: {
			charlotte: true,
			forced: true,
			trigger: { player: "damageBegin4" },
			async content(event, trigger, player) {
				// 整次伤害（无论几点）改为减1点体力上限
				trigger.cancel();
				await player.loseMaxHp(1);
			},
		},
	},
},
// === 逐杀 ===
shanhe_zhusha: {
	audio: 2,
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		return player.countCards("h") > 0 && game.hasPlayer((current) => current !== player && current.countCards("h") > 0);
	},
	ai: {
		order: 5,
		result: { player: 1 },
	},
	async content(event, trigger, player) {
		await player.draw(1);
		if (!player.countCards("h")) return;
		const giveResult = await player
			.chooseTarget(1, true, "逐杀：选择一名其他角色，交给其一张手牌", (card, player, target) => target !== player)
			.set("ai", (target) => get.attitude(player, target))
			.forResult();
		if (!giveResult?.bool || !giveResult.targets?.length) return;
		const giver = giveResult.targets[0];
		const cardResult = await player
			.chooseCard("h", 1, true, `逐杀：交给${get.translation(giver)}一张手牌`)
			.set("ai", (card) => 6 - get.value(card))
			.forResult();
		if (!cardResult?.bool || !cardResult.cards?.length) return;
		await player.give(cardResult.cards, giver);
		// 其无合法【杀】目标时只能拒绝（你获得其一张手牌）
		const vsha = { name: "sha", isCard: true };
		if (!game.hasPlayer((current) => current !== giver && giver.canUse(vsha, current))) {
			if (giver.countCards("h") > 0) await player.gainPlayerCard(giver, "h", true).set("prompt", "逐杀：获得其一张手牌").forResult();
			return;
		}
		const targetResult = await player
			.chooseTarget(1, true, "逐杀：指定【杀】的目标", (card, player, target) => target !== giver && giver.canUse(vsha, target))
			.set("ai", (target) => get.damageEffect(target, giver, player))
			.forResult();
		if (!targetResult?.bool || !targetResult.targets?.length) return;
		const designated = targetResult.targets[0];
		const refuse = await giver
			.chooseBool(`逐杀：是否对${get.translation(designated)}使用一张【杀】？（拒绝则${get.translation(player)}获得你一张手牌）`)
			.set("ai", () => {
				return get.attitude(giver, designated) < 0 && giver.countCards("hs", (card) => get.name(card) == "sha" && giver.canUse(card, designated)) > 0;
			})
			.forResult();
		if (!refuse?.bool) {
			if (giver.countCards("h") > 0) await player.gainPlayerCard(giver, "h", true).set("prompt", "逐杀：获得其一张手牌").forResult();
			return;
		}
		const before = designated.getHistory("damage").length;
		const shaResult = await giver
			.chooseCard("hs", 1, true, `逐杀：请对${get.translation(designated)}使用一张【杀】`)
			.set("filterCard", (card) => get.name(card) == "sha" && giver.canUse(card, designated))
			.set("ai", (card) => get.order(card, giver))
			.forResult();
		if (!shaResult?.bool || !shaResult.cards?.length) return;
		await giver.useCard(shaResult.cards[0], [designated]);
		// 若此【杀】造成伤害：你对该目标使用牌永久无距离限制（读法C）
		if (designated.getHistory("damage", (evt) => evt.source === giver).length > before) {
			(player.storage.shanhe_zhusha_targets ??= []).add(designated);
		}
	},
	group: ["shanhe_zhusha_lethal", "shanhe_zhusha_range"],
	subSkill: {
		lethal: {
			charlotte: true,
			forced: true,
			trigger: { source: "damageBegin4" },
			filter(event, player) {
				// 你使用牌造成致命伤害（有牌渠道；致命＝体力+护甲不大于伤害值）
				return event.source === player && !!event.card && event.player.hp + event.player.hujia <= event.num;
			},
			content(event, trigger, player) {
				trigger.num++;
			},
		},
		range: {
			charlotte: true,
			mod: {
				targetInRange(card, player, target) {
					if (player.storage?.shanhe_zhusha_targets?.includes(target)) return true;
					return "unchanged";
				},
			},
		},
	},
},
// === 自鸠 ===
shanhe_zijiu: {
	audio: 2,
	locked: true,
	forced: true,
	// 主人死亡后，鸠的掉血/弃标记逻辑仍需生效（标记与封技都留在其他角色身上）
	forceDie: true,
	init(player) {
		if (!game.filterPlayer(current => current.countMark("shanhe_zijiu_jiu") > 0).length) {
			player.addMark("shanhe_zijiu_jiu", 1, false);
		}
	},
	trigger: { global: ["gainAfter", "loseAfter", "loseAsyncAfter", "loseHpAfter"] },
	popup: false,
	silent: true,
	filter(event, player, name) {
		const target = event.player;
		if (name == "gainAfter") {
			// forceDie 下死者仍会派发，但死人不再发鸠
			if (player.isDead()) return false;
			if (event.giver != player && event.source != player) return false;
			if (!event.cards?.some(card => get.color(card) == "black")) return false;
			if (game.filterPlayer(current => current.countMark("shanhe_zijiu_jiu") > 0).length >= 3) return false;
			return true;
		}
		if (name == "loseAfter") {
			if (!event.visible) return false;
			return target.countMark("shanhe_zijiu_jiu") > 0 && event.hs?.some(card => get.color(card) == "black");
		}
		if (name == "loseAsyncAfter") {
			if (game.hasGlobalHistory("cardMove", evt => evt.name == "lose" && evt.getParent() == event && evt.type == "gain")) return false;
			return game.filterPlayer(current => current.countMark("shanhe_zijiu_jiu") > 0 && event.getl(current)?.hs?.some(card => get.color(card) == "black")).length > 0;
		}
		return target.countMark("shanhe_zijiu_jiu") > 0;
	},
	async content(event, trigger, player) {
		const name = event.triggername;
		const target = trigger.player;
		if (name == "gainAfter") {
			if (target.countMark("shanhe_zijiu_jiu") > 0) return;
			target.addMark("shanhe_zijiu_jiu", 1);
			if (target != player) {
				target.addSkillBlocker("shanhe_zijiu_jiu");
				target.addTip("shanhe_zijiu_jiu", "非锁定技失效");
			}
			return;
		}
		if (name == "loseAfter") {
			await target.loseHp();
			return;
		}
		if (name == "loseAsyncAfter") {
			for (const current of game.filterPlayer(cur => cur.countMark("shanhe_zijiu_jiu") > 0 && event.getl(cur)?.hs?.some(card => get.color(card) == "black"))) {
				await current.loseHp();
			}
			return;
		}
		target.removeMark("shanhe_zijiu_jiu", target.countMark("shanhe_zijiu_jiu"));
		if (target != player) {
			target.removeSkillBlocker("shanhe_zijiu_jiu");
			target.removeTip("shanhe_zijiu_jiu");
		}
		if (player.isIn() && !game.filterPlayer(current => current.countMark("shanhe_zijiu_jiu") > 0).length) {
			player.addMark("shanhe_zijiu_jiu", 1);
		}
	},
	subSkill: {
		// === 鸠（标记定义，非技能） ===
		jiu: {
			locked: true,
			marktext: "鸠",
			intro: {
				content(storage, player, skill) {
					return get.translation("shanhe_zijiu_jiu_info");
				},
				markcount: storage => storage || 0,
			},
			skillBlocker(skill, player) {
				if (player.skills.includes("shanhe_zijiu")) return false;
				return !lib.skill[skill].persevereSkill && !lib.skill[skill].charlotte && !get.is.locked(skill, player);
			},
		},
	},
},

// === 子子杯（zizi_，第二届子子杯S2·轮首，双头武将） ===

zizi_anshu: {
	audio: 2,
	usable: 1,
	trigger: {
		global: ["equipAfter", "addJudgeAfter", "loseAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
	},
	filter(event, player) {
		if (player.hasSkill("zizi_anshu_jin")) {
			return false;
		}
		if (!player.isIn()) {
			return false;
		}
		return game.hasPlayer(current => {
			if (!current.isIn()) {
				return false;
			}
			const evt = event.getl(current);
			return evt && evt.hs && evt.hs.length > 0 && current.countCards("h") == 0;
		});
	},
	async cost(event, trigger, player) {
		const targets = game.filterPlayer(current => {
			if (!current.isIn()) {
				return false;
			}
			const evt = trigger.getl(current);
			return evt && evt.hs && evt.hs.length > 0 && current.countCards("h") == 0;
		}).sortBySeat();
		const canSelf = targets.includes(player);
		const result = await player.chooseTarget(get.prompt("zizi_anshu"), `令${targets.length > 1 ? "其中一名角色" : get.translation(targets[0])}摸一张牌${canSelf ? "（若选择你，可改为摸三张牌）" : ""}`, (card, player2, target) => get.event().targets.includes(target))
			.set("targets", targets)
			.set("ai", target => {
				const me = get.event().player;
				return get.attitude(me, target) * (target == me ? 3 : 1);
			})
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, targets: [result.targets[0]] };
	},
	async content(event, trigger, player) {
		const target = event.targets[0];
		if (target == player) {
			const choiceResult = await player.chooseBool(`是否改为摸三张牌？若如此做，本轮〖安庶〗失效`).forResult();
			if (choiceResult?.bool) {
				// 「本轮此技能失效」用 disableSkill 才会让技能描述变灰
				player.disableSkill("zizi_anshu_jin", "zizi_anshu");
				player.addTempSkill("zizi_anshu_jin", "roundStart");
				game.log(player, "的本轮〖安庶〗失效");
				await player.draw(3);
				return;
			}
		}
		await target.draw();
	},
	subSkill: {
		jin: {
			charlotte: true,
			sub: true,
			onremove(player) {
				player.enableSkill("zizi_anshu_jin");
			},
		},
	},
},

zizi_baisi: {
	audio: 2,
	// 描述只写"当【杀】/【闪】**打出**" ⇒ 只挂 chooseToRespond（引擎里"打出"= chooseToRespond）。
	// ⚠️ 不要为"被杀时的闪响应窗"加 chooseToUse：那个窗是 chooseToUse(type:"respondShan")、
	//    提示语是"请**使用**一张闪响应杀" —— 属于**使用**，不是打出；借刀杀人的"对X使用一张杀"同理。
	//    两者都由 enable 天然排除。
	enable: ["chooseToRespond"],
	usable: 1,
	// hiddenCard：喂"打出"预检（缺了它打出窗根本不开）。
	// 门 = `next.autochoose = !hasSha/hasShan("respond")`（万箭 card/standard.js:1638；
	// 决斗 :2069；南蛮 :1289）。enable 只有 chooseToRespond ⇒ hasUsableCard 里只有
	// evtNames=["chooseToRespond"] 那一路能命中，使用窗天然不算数
	hiddenCard(player, name) {
		if (name != "sha" && name != "shan") return false;
		return game.hasPlayer((current) => current.countCards("h") > 0);
	},
	filter(event, player) {
		return game.hasPlayer(current => current.countCards("h") > 0);
	},
	chooseButton: {
		dialog(event, player) {
			const list = [];
			for (const name of ["sha", "shan"]) {
				list.push(["基本", "", name]);
			}
			const dialog = ui.create.dialog("败嗣", [list, "vcard"], "hidden");
			dialog.direct = true;
			return dialog;
		},
		check(button) {
			const evt = _status.event;
			const type = typeof evt.type == "string" ? evt.type : "";
			if (type.endsWith("Shan")) {
				return button.link[2] == "shan" ? 10 : 1;
			}
			if (type.endsWith("Sha")) {
				return button.link[2] == "sha" ? 10 : 1;
			}
			return button.link[2] == "sha" ? 2 : 1;
		},
		backup(links) {
			return {
				filterCard: () => false,
				selectCard: -1,
				viewAs: { name: links[0][2], isCard: true },
				popname: true,
				async precontent(event, trigger, player) {
					// enable 只挂 chooseToRespond ⇒ 本 precontent 只在"打出"窗里跑。
					// 直接把 vcard 写回 result.card/cards：chooseToRespond 收尾步会走
					// `player.respond(result.cards, result.card, …)`（content.js:5090 附近），
					// 由引擎的 respond 链按牌主归属移牌——这就是"打出"的正路。
					// ⚠️ 不要再写 `isRespond` 分支：precontent 的 event 是引擎新建的 `pre_<技能>_backup`
					//    事件（其 getParent() 才是 chooseToUse/chooseToRespond，见道转 potdaozhuan 的用法），
					//    它身上没有 name=="chooseToRespond"/type/respondTo，判定恒假、会掉进"手动 respond"的错路。
					const name = event.result.card.name;
					const targetResult = await player.chooseTarget(`败嗣：选择一名角色，将其一张手牌当【${get.translation(name)}】打出`, (card, player2, target) => target.countCards("h") > 0)
						.set("ai", target => -get.attitude(get.event().player, target))
						.forResult();
					if (!targetResult?.bool || !targetResult.targets?.length) {
						event.result.cancel = true;
						return;
					}
					const target = targetResult.targets[0];
					const cardResult = await player.choosePlayerCard(target, true, "h", `败嗣：选择其一张手牌当【${get.translation(name)}】打出`)
						.set("ai", button => get.value(button.link, target))
						.forResult();
					if (!cardResult?.cards?.length) {
						event.result.cancel = true;
						return;
					}
					const card = cardResult.cards[0];
					event.result.card = get.autoViewAs({ name: name, isCard: true, storage: { zizi_baisi: true } }, [card]);
					event.result.cards = [card];
					// 败嗣在响应窗内发动，触发它的那张牌的 useCard 事件尚未结束；其 useCardAfter
					// 晚于本技能结算，不能算作"下一次使用牌"，故记录该事件供 watch_use 跳过。
					const useEvt = event.getParent("useCard");
					if (useEvt?.name == "useCard") {
						player.storage.zizi_baisi_watch_use_skip = useEvt;
					}
					player.addTempSkill("zizi_baisi_watch_out", "phaseAfter");
					player.addTempSkill("zizi_baisi_watch_use", "phaseAfter");
				},
			};
		},
		prompt(links, player) {
			return `败嗣：将一名角色的一张手牌当【${get.translation(links[0][2])}】打出`;
		},
	},
	subSkill: {
		watch_out: {
			charlotte: true,
			mark: true,
			marktext: "嗣",
			intro: { name: "败嗣", content: "下次有角色打出牌后，其弃置两张牌" },
			forced: true,
			silent: true,
			popup: false,
			trigger: { global: "respondAfter" },
			filter(event, player) {
				return event.card?.storage?.zizi_baisi !== true;
			},
			async content(event, trigger, player) {
				const target = trigger.player;
				if (target.isIn()) {
					const num = Math.min(2, target.countCards("he"));
					if (num > 0) {
						await target.chooseToDiscard("he", true, num, `败嗣：请弃置${num > 1 ? "两张" : "一张"}牌`).forResult();
					}
				}
				player.removeSkill("zizi_baisi_watch_out");
			},
		},
		watch_use: {
			charlotte: true,
			mark: true,
			marktext: "嗣",
			intro: { name: "败嗣", content: "下次有角色使用牌后，其摸两张牌" },
			onremove(player) {
				delete player.storage.zizi_baisi_watch_use_skip;
			},
			forced: true,
			silent: true,
			popup: false,
			trigger: { global: "useCardAfter" },
			filter(event, player) {
				return player.storage.zizi_baisi_watch_use_skip !== event;
			},
			async content(event, trigger, player) {
				if (trigger.player.isIn()) {
					await trigger.player.draw(2);
				}
				player.removeSkill("zizi_baisi_watch_use");
			},
		},
	},
	ai: {
		order(item, player) {
			const evt = _status.event;
			// enable 只挂 chooseToRespond ⇒ 打出窗的 event.type 是 undefined，故同时认 event.name
			if (evt?.name === "chooseToRespond" || (typeof evt?.type == "string" && evt.type.startsWith("respond"))) {
				return 9;
			}
			return 3;
		},
		// 打出型技能：respond* 标签必须拒掉 arg==="use"（那是"使用"窗口，本技能不覆盖），
		// 否则 hasShan("use") 会为真、把"被杀时的闪响应窗（使用闪）"也打开。另补 usable:1 的次数门。
		respondSha: true,
		respondShan: true,
		skillTagFilter(player, tag, arg) {
			if (arg === "use") return false;
			return get.skillCount("zizi_baisi", player) < 1 && game.hasPlayer((current) => current.countCards("h") > 0);
		},
	},
},

zizi_bofeng: {
	audio: 2,
	enable: "phaseUse",
	usable: 1,
	filter(event, player) {
		return game.hasPlayer(current => current.canMoveCard()) || game.hasPlayer(current => current.countCards("ej") > 0);
	},
	async content(event, trigger, player) {
		const canMove = player.canMoveCard();
		const canRecast = game.hasPlayer(current => current.countCards("ej") > 0);
		const controls = [];
		if (canMove) {
			controls.push("移动场上的一张牌");
		}
		if (canRecast) {
			controls.push("重铸场上的一张牌");
		}
		const ctrl = await player.chooseControl(controls.concat("cancel2"))
			.set("prompt", "拨锋：移动或重铸场上的一张牌")
			.set("ai", () => get.event().controls[0])
			.forResult();
		if (!ctrl?.control || ctrl.control == "cancel2") {
			return;
		}
		let loser = null;
		let gainer = null;
		if (ctrl.control.startsWith("移动")) {
			const moveResult = await player.moveCard(true).forResult();
			if (!moveResult?.card || !moveResult.targets?.length) {
				return;
			}
			loser = moveResult.targets[0];
			gainer = moveResult.targets[1];
		} else {
			const targetResult = await player.chooseTarget("拨锋：选择重铸的牌所在的角色", (card, me, target) => target.countCards("ej") > 0)
				.set("ai", (target) => -get.attitude(player, target))
				.forResult();
			if (!targetResult?.bool || !targetResult.targets?.length) {
				return;
			}
			const target = targetResult.targets[0];
			const cardResult = await player.choosePlayerCard(target, true, "ej", "拨锋：选择重铸的牌")
				.set("ai", button => 6 - get.value(button.link, target))
				.forResult();
			if (!cardResult?.cards?.length) {
				return;
			}
			loser = target;
			await target.recast(cardResult.cards);
		}
		if (!loser || !loser.isIn() || !player.isIn()) {
			return;
		}
		// 令失去牌的角色视为使用目标由你指定的【决斗】
		const duel = new lib.element.VCard({ name: "juedou", isCard: true });
		const duelTargetResult = await player.chooseTarget(`拨锋：选择${get.translation(loser)}视为使用【决斗】的目标`, (card, me, target) => target != loser && target.isIn())
			.set("ai", target => {
				const me = get.event().player;
				return get.effect(target, duel, loser, me);
			})
			.forResult();
		if (!duelTargetResult?.bool || !duelTargetResult.targets?.length) {
			return;
		}
		const duelTarget = duelTargetResult.targets[0];
		game.log(loser, "视为对", duelTarget, "使用了", duel);
		// 先持有事件对象再 await：GameEvent 的 then 解析值不是事件本身
		const duelEvent = loser.useCard(duel, [], [duelTarget]);
		await duelEvent;
		// 决斗中受到伤害的一方即输者；无伤害（含被无懈）则无输者，不结算
		const duelDamages = game.getGlobalHistory("everything", evt => evt.name === "damage" && evt.getParent("useCard") === duelEvent);
		if (!duelDamages.length) {
			return;
		}
		// 若此牌对获得牌的角色造成了伤害（重铸场合无获得方，视为未造成），则不结算
		if (gainer && duelDamages.some(evt => evt.player == gainer)) {
			return;
		}
		const duelLoser = duelDamages[duelDamages.length - 1].player;
		if (!duelLoser || !duelLoser.isIn() || !player.isIn()) {
			return;
		}
		const duel2 = new lib.element.VCard({ name: "juedou", isCard: true });
		game.log(duelLoser, "视为对", player, "使用了", duel2);
		await duelLoser.useCard(duel2, [], [player]);
	},
	ai: {
		order: 6,
		result: { player: 1 },
	},
},

zizi_duhang: {
	audio: 2,
	trigger: { player: "phaseZhunbeiBegin" },
	filter(event, player) {
		return player.isIn();
	},
	async cost(event, trigger, player) {
		const controls = Array.from({ length: 13 }, (unused, i) => String(i + 1));
		const result = await player.chooseControl(controls.concat("cancel2"))
			.set("prompt", "度航：声明一个数")
			.set("ai", () => "5")
			.forResult();
		if (!result?.control || result.control == "cancel2") {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { num: parseInt(result.control) } };
	},
	async content(event, trigger, player) {
		const num = event.cost_data.num;
		player.storage.zizi_duhang_num = num;
		player.storage.zizi_duhang_points = [];
		const cards = get.cards(4);
		await player.showCards(cards, `${get.translation(player)}发动了〖度航〗`, true).set("clearArena", false);
		const gains = cards.filter(card => get.number(card) > num);
		if (gains.length) {
			await player.gain(gains, "gain2");
		}
		const rest = cards.filter(card => !gains.includes(card));
		if (rest.length) {
			await game.cardsDiscard(rest);
		}
		player.addTempSkill("zizi_duhang_effect", "phaseAfter");
	},
	subSkill: {
		effect: {
			charlotte: true,
			mark: true,
			marktext: "航",
			intro: {
				name: "度航",
				content(storage, player) {
					const num = player.storage?.zizi_duhang_num;
					if (typeof num != "number") {
						return "尚未声明数值";
					}
					const pts = player.storage?.zizi_duhang_points || [];
					const avg = pts.length ? (pts.reduce((sum, item) => sum + item, 0) / pts.length).toFixed(1) : "—";
					return `声明值：${num}；本回合已使用牌点数：${pts.length ? pts.join("、") : "无"}；均值：${avg}`;
				},
			},
			onremove(player, skill) {
				delete player.storage.zizi_duhang_num;
				delete player.storage.zizi_duhang_points;
			},
			trigger: { player: "useCardAfter" },
			forced: true,
			silent: true,
			popup: false,
			filter(event, player) {
				return typeof player.storage.zizi_duhang_num == "number";
			},
			async content(event, trigger, player) {
				const num = get.number(trigger.card);
				if (typeof num != "number") {
					return;
				}
				player.storage.zizi_duhang_points.push(num);
				const pts = player.storage.zizi_duhang_points;
				const avg = pts.reduce((sum, item) => sum + item, 0) / pts.length;
				if (avg <= player.storage.zizi_duhang_num) {
					return;
				}
				const ctrl = await player.chooseControl(["横置", "结束此回合"])
					.set("prompt", "度航：你本回合使用牌点数均值大于声明值，请选择一项")
					.set("ai", () => {
						const me = get.player();
						if (me.isLinked()) {
							return "横置";
						}
						if (me.hp <= 1) {
							return "结束此回合";
						}
						return "横置";
					})
					.forResult();
				if (ctrl?.control == "结束此回合") {
					const phase = event.getParent("phase");
					if (phase?.name == "phase") {
						game.log(player, "结束了回合");
						phase.finish();
					}
				} else {
					await player.link(true);
				}
			},
		},
	},
},

zizi_ezhen: {
	audio: 2,
	round: 1,
	trigger: { global: "phaseZhunbeiBegin" },
	filter(event, player) {
		return player.isIn() && event.player.isIn();
	},
	async cost(event, trigger, player) {
		const list = get.inpileVCardList(info => {
			if (info[2] == "sha") {
				return true;
			}
			if (info[0] !== "trick") {
				return false;
			}
			const cardInfo = lib.card[info[2]];
			return cardInfo && !cardInfo.notarget && !(cardInfo.selectTarget && cardInfo.selectTarget !== 1);
			// 描述：扼阵的印牌**无距离限制** ⇒ 探测候选也要跳过距离（hasValueTarget 第 2 参 false），
			// 否则"全场都在范围外"时连牌名都不列出来
		}).filter(info => player.hasValueTarget(new lib.element.VCard({ name: info[2] }), false));
		if (!list.length) {
			event.result = { bool: false };
			return;
		}
		const buttonResult = await player.chooseButton([get.prompt2("zizi_ezhen"), [list, "vcard"]])
			.set("ai", button => get.player().getUseValue(new lib.element.VCard({ name: button.link[2] })))
			.forResult();
		if (!buttonResult?.bool || !buttonResult.links?.length) {
			event.result = { bool: false };
			return;
		}
		const name = buttonResult.links[0][2];
		const card = new lib.element.VCard({ name: name, isCard: true });
		// ⚠️ 距离其实卡在**这一步**：canUse 的第 3 参传 false = 跳过距离（无距离限制）。
		// useCard 自身不查距离，所以漏了这里会表现为"牌用出去了但选不到远处的人"
		const targetResult = await player.chooseTarget(`选择${get.translation(card)}的目标`, (c, me, target) => me.canUse(card, target, false))
			.set("ai", target => {
				const me = get.event().player;
				return get.effect(target, card, me, me);
			})
			.forResult();
		if (!targetResult?.bool || !targetResult.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, cost_data: { name: name, target: targetResult.targets[0] } };
	},
	async content(event, trigger, player) {
		const { name, target } = event.cost_data;
		const card = new lib.element.VCard({ name: name, isCard: true });
		// 描述：扼阵的印牌**不计次数**（addCount:false ⇒ content.js:9179 不累加 stat.card）
		await player.useCard(card, [], [target]).set("addCount", false);
		const turnPlayer = trigger.player;
		if (!turnPlayer.isIn()) {
			return;
		}
		const ctrl = await turnPlayer.chooseControl(["本回合不能对其使用牌", "本回合只能对其使用牌，且无距离次数限制"])
			.set("prompt", `扼阵：请选择一项（${get.translation(card)}的目标为${get.translation(target)}）`)
			.set("ai", () => get.attitude(get.player(), target) < 0 ? 1 : 0)
			.forResult();
		if (!ctrl?.control) {
			return;
		}
		if (ctrl.index == 0) {
			turnPlayer.addTempSkill("zizi_ezhen_block", "phaseAfter");
			turnPlayer.storage.zizi_ezhen_block = [target];
		} else {
			turnPlayer.addTempSkill("zizi_ezhen_lock", "phaseAfter");
			turnPlayer.storage.zizi_ezhen_lock = [target];
		}
	},
	subSkill: {
		block: {
			charlotte: true,
			mark: true,
			marktext: "扼",
			onremove: true,
			intro: {
				name: "扼阵",
				nocount: true,
				content(storage) {
					return `本回合不能对${get.translation(storage || [])}使用牌`;
				},
			},
			mod: {
				playerEnabled(card, player, target) {
					const storage = player.storage.zizi_ezhen_block;
					if (!Array.isArray(storage) || !storage.length) {
						return;
					}
					if (storage.includes(target)) {
						return false;
					}
				},
			},
		},
		lock: {
			charlotte: true,
			mark: true,
			marktext: "扼",
			onremove: true,
			intro: {
				name: "扼阵",
				nocount: true,
				content(storage) {
					return `本回合只能对${get.translation(storage || [])}使用牌，且无距离次数限制`;
				},
			},
			mod: {
				playerEnabled(card, player, target) {
					const storage = player.storage.zizi_ezhen_lock;
					if (!Array.isArray(storage) || !storage.length) {
						return;
					}
					if (!storage.includes(target)) {
						return false;
					}
				},
				targetInRange(card, player, target) {
					const storage = player.storage.zizi_ezhen_lock;
					if (!Array.isArray(storage) || !storage.length) {
						return;
					}
					if (storage.includes(target)) {
						return true;
					}
				},
				cardUsable: () => Infinity,
			},
		},
	},
},

zizi_heye: {
	audio: 2,
	usable: 1,
	group: ["zizi_heye_pay"],
	// 装备区变化口径同原生清政（dcqingzheng）：自己失去装备区牌（getl().es），
	// 或本人触发的 equip 事件；手牌/判定区等其它区域的变化（hs/js/xs）不算装备区变化
	trigger: {
		player: ["loseAfter"],
		global: ["gainAfter", "equipAfter", "loseAsyncAfter", "addToExpansionAfter", "addJudgeAfter"],
	},
	filter(event, player) {
		if (!player.isIn()) {
			return false;
		}
		const evt = event.getl?.(player);
		return !!(evt?.es?.length || (event.name == "equip" && event.player == player));
	},
	async content(event, trigger, player) {
		const card = new lib.element.VCard({ name: "tiesuo", isCard: true });
		const result = await player.chooseUseTarget(card, false).forResult();
		if (!result?.bool || !result.targets?.length) {
			return;
		}
		const neighbors = [player, player.getPrevious(), player.getNext()];
		if (result.targets.every(target => neighbors.includes(target))) {
			if (!player.hasSkill("zizi_heye_free")) {
				player.addTempSkill("zizi_heye_free", "phaseAfter");
			}
			player.storage.zizi_heye_free = (player.storage.zizi_heye_free || 0) + 1;
			player.markSkill("zizi_heye_free");
			game.log(player, "获得了视为使用【杀】或【闪】的机会");
		}
	},
	subSkill: {
		// 实际用出才扣：选完技能后取消目标/取消使用都不扣次数
		pay: {
			charlotte: true,
			forced: true,
			silent: true,
			popup: false,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return event.card?.storage?.zizi_heye_free === true;
			},
			content(event, trigger, player) {
				const count = player.storage.zizi_heye_free || 0;
				if (count <= 1) {
					player.removeSkill("zizi_heye_free");
				} else {
					player.storage.zizi_heye_free = count - 1;
					player.markSkill("zizi_heye_free");
				}
			},
		},
		free: {
			charlotte: true,
			mark: true,
			marktext: "野",
			intro: {
				name: "合野",
				content(storage) {
					return `本回合可视为使用【杀】或【闪】的次数：${storage || 0}`;
				},
				markcount: storage => storage || 0,
			},
			onremove: true,
			// 描述是"需要使用【杀】或【闪】"（使用，不含打出）
			enable: "chooseToUse",
			hiddenCard(player2, name) {
				return (player2.storage.zizi_heye_free || 0) > 0 && (name == "sha" || name == "shan");
			},
			filter(event, player) {
				if (event.skill == "zizi_heye_free" || event._skill == "zizi_heye_free") {
					return true;
				}
				if (!(player.storage.zizi_heye_free > 0)) {
					return false;
				}
				if (event.type == "wuxie" || event.type == "dying") {
					return false;
				}
				for (const name of ["sha", "shan"]) {
					if (event.filterCard({ name: name, isCard: true }, player, event)) {
						return true;
					}
				}
				return false;
			},
			chooseButton: {
				dialog(event, player) {
					const list = [];
					for (const name of ["sha", "shan"]) {
						if (event.filterCard({ name: name, isCard: true }, player, event)) {
							list.push(["基本", "", name]);
						}
					}
					const dialog = ui.create.dialog("合野：视为使用一张牌", [list, "vcard"], "hidden");
					dialog.direct = true;
					return dialog;
				},
				check(button) {
					const evt = _status.event;
					const type = typeof evt.type == "string" ? evt.type : "";
					if (type.endsWith("Shan")) {
						return button.link[2] == "shan" ? 10 : 1;
					}
					if (type.endsWith("Sha")) {
						return button.link[2] == "sha" ? 10 : 1;
					}
					return button.link[2] == "sha" ? 3 : 2;
				},
				backup(links) {
					return {
						filterCard: () => false,
						selectCard: -1,
						viewAs: { name: links[0][2], isCard: true, storage: { zizi_heye_free: true } },
						popname: true,
					};
				},
				prompt(links, player) {
					return `合野：视为使用一张【${get.translation(links[0][2])}】`;
				},
			},
			ai: {
				respondSha: true,
				respondShan: true,
				skillTagFilter(player2, tag, arg) {
					if (arg === "respond") {
						return false;
					}
					return player2.hasSkill("zizi_heye_free") && (player2.storage.zizi_heye_free || 0) > 0;
				},
				order(item, player2) {
					const evt = _status.event;
					if (typeof evt.type == "string" && evt.type.startsWith("respond")) {
						return 8.5;
					}
					return 4;
				},
			},
		},
	},
},

zizi_lianju: {
	audio: 2,
	enable: "phaseUse",
	filter(event, player) {
		// 存在手牌数之和恰为4的角色组合（子集和判定）
		const counts = game.filterPlayer(current => current.countCards("h") > 0).map(current => current.countCards("h"));
		const reach = [true, false, false, false, false];
		for (const num of counts) {
			if (num > 4) {
				continue;
			}
			for (let sum = 4; sum >= num; sum--) {
				if (reach[sum - num]) {
					reach[sum] = true;
				}
			}
		}
		return reach[4];
	},
	filterTarget(card, player, target) {
		if (target.countCards("h") <= 0) {
			return false;
		}
		const selected = ui.selected.targets.reduce((sum, current) => sum + current.countCards("h"), 0);
		return selected + target.countCards("h") <= 4;
	},
	selectTarget: [1, Infinity],
	complexTarget: true,
	// 多目标主动技：不写 multitarget 时引擎会按目标各执行一次 content，
	// content 再遍历 targets 会把每个目标摸成 N 次；这里让 content 只执行一次。
	multitarget: true,
	multiline: true,
	filterOk() {
		return ui.selected.targets.reduce((sum, target) => sum + target.countCards("h"), 0) == 4;
	},
	async content(event, trigger, player) {
		const targets = event.targets.sortBySeat();
		for (const target of targets) {
			if (target.isIn()) {
				await target.draw(1);
			}
		}
		for (const target of targets) {
			if (!target.isIn()) {
				continue;
			}
			// 本回合非锁定技失效：原生 fengyin（自带 mark 与失效列表）
			target.addTempSkill("fengyin", "phaseAfter");
			target.addTempSkill("zizi_lianju_mark", "phaseAfter");
		}
	},
	// clear 不能只挂在 group 上：自己成为目标后主技能被 fengyin 封印，
	// getSkills() 不再包含 zizi_lianju，expandSkills 也就展开不出 clear，
	// createTrigger 会判定「没有该技能」而跳过。独立挂载才能在主技能失效时继续监听。
	init(player) {
		player.addSkill("zizi_lianju_clear");
	},
	onremove(player) {
		player.removeSkill("zizi_lianju_clear");
	},
	subSkill: {
		mark: {
			charlotte: true,
			sub: true,
		},
		clear: {
			charlotte: true,
			forced: true,
			silent: true,
			popup: false,
			trigger: {
				player: ["loseAfter", "discardAfter"],
				global: ["loseAsyncAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"],
			},
			filter(event, player) {
				const cards = [];
				if (event.name == "lose") {
					// 直读 lose 分类字段：尾部无条件挂载（content.js:11063），getlx=false 也存在；
					// getl() 在 getlx=false 时返回空 map（红线 13），不能用在 loseAfter 上
					// 基本牌只可能从手牌区（hs，含明置 ss）或武将牌上（xs）失去
					cards.push(...(event.hs || []), ...(event.ss || []), ...(event.xs || []));
				} else if (event.name == "discard") {
					cards.push(...(event.cards || []));
				} else {
					const l = event.getl?.(player);
					if (l) cards.push(...(l.hs || []), ...(l.ss || []), ...(l.xs || []));
				}
				return cards.some(card => get.type(card) == "basic") && game.hasPlayer(current => current.hasSkill("zizi_lianju_mark"));
			},
			async content(event, trigger, player) {
				game.filterPlayer(current => {
					if (current.hasSkill("zizi_lianju_mark")) {
						current.removeSkill("fengyin");
						current.removeSkill("zizi_lianju_mark");
					}
				});
				game.log(player, "失去了基本牌，", "#g【连裾】", "恢复有效");
			},
		},
	},
	ai: {
		order: 6,
		result: {
			player(player) {
				return game.hasPlayer(current => get.attitude(player, current) > 0 && current.countCards("h") > 0) ? 1 : 0;
			},
		},
	},
},

zizi_qianji: {
	audio: 2,
	mark: true,
	marktext: "牵",
	intro: {
		name: "牵击",
		content(storage, player) {
			const last = player.storage?.zizi_qianji_last;
			return last ? `上次使用伤害牌时的回合角色：${get.translation(last)}` : "尚未使用过伤害牌";
		},
	},
	trigger: { player: "useCardAfter" },
	filter(event, player) {
		// 伤害牌 = get.is.damageCard（= get.tag "damage" 且排除延时锦囊），
		// 否则使用【闪电】也会被算作"使用伤害牌"（shandian type:"delay" 但 ai.tag.damage=0.16）
		if (!get.is.damageCard(event.card)) {
			return false;
		}
		const last = player.storage.zizi_qianji_last;
		const current = _status.currentPhase;
		if (!last || !current || last == current) {
			return false;
		}
		if (!last.isIn() || !current.isIn() || !player.isIn()) {
			return false;
		}
		return game.hasPlayer(current2 => current2.isIn() && last.inRange(current2) && current.inRange(current2));
	},
	// 不写 check：带 cost 的触发技引擎不读 info.check（content.js:3619 走 cost 分支，
	// 只有无 cost 的 chooseBool 路径 3673 与 frequent=="check" 才读）。「没有正收益目标就不发动」
	// 由 cost 内 chooseTarget 的 ai 兜住（ai/basic.js:214 最优目标 effect<=0 且未 forced → 取消）。
	async cost(event, trigger, player) {
		const last = player.storage.zizi_qianji_last;
		const current = _status.currentPhase;
		const result = await player.chooseTarget(get.prompt("zizi_qianji"), "对一名被两者攻击范围均包含的角色造成1点伤害", (card, me, target) => target.isIn() && last.inRange(target) && current.inRange(target))
			.set("ai", target => get.damageEffect(target, get.event().player, get.event().player))
			.forResult();
		if (!result?.bool || !result.targets?.length) {
			event.result = { bool: false };
			return;
		}
		event.result = { bool: true, targets: [result.targets[0]] };
	},
	async content(event, trigger, player) {
		// 描述「你可以对……造成1点伤害」→ 伤害来源必须是技能持有者；damage(1) 不带 source
		// （引擎 damage content 全程 if (source) 守卫）会让战报不显示来源、且「你造成伤害后」类技能不触发
		await event.targets[0].damage(1, player);
	},
	group: ["zizi_qianji_record"],
	subSkill: {
		record: {
			charlotte: true,
			sub: true,
			forced: true,
			silent: true,
			popup: false,
			lastDo: true,
			trigger: { player: "useCardAfter" },
			filter(event, player) {
				return get.is.damageCard(event.card) && _status.currentPhase;
			},
			async content(event, trigger, player) {
				player.storage.zizi_qianji_last = _status.currentPhase;
			},
		},
	},
},

zizi_shuxin: {
	audio: 2,
	round: 1,
	trigger: {
		player: "useCardToPlayered",
		target: "useCardToTargeted",
	},
	filter(event, player, name) {
		// 幂等：整张牌仍是【杀】才可改（改过后父事件的牌已是推心置腹）
		return get.name(event.card) === "sha";
	},
	check(event, player, name) {
		if (name == "useCardToPlayered") {
			return get.attitude(player, event.target) < 0;
		}
		return get.attitude(event.player, player) < 0;
	},
	async content(event, trigger, player) {
		const useEvent = trigger.getParent("useCard");
		if (!useEvent || useEvent.name != "useCard") {
			return;
		}
		const cards = useEvent.cards || [];
		useEvent.card = get.autoViewAs({ name: "tuixinzhifu", isCard: true }, cards);
		game.log(player, "将", "#y【杀】", "改为了", "#y【推心置腹】");
		// 然后你可以展示手牌，若颜色均相同，重置此技能
		if (player.countCards("h") > 0) {
			const boolResult = await player.chooseBool(`是否展示所有手牌？若颜色均相同，则重置〖纾釁〗`)
				.set("ai", () => {
					const me = get.player();
					const hs = me.getCards("h");
					return hs.length > 0 && new Set(hs.map(card => get.color(card))).size <= 1;
				})
				.forResult();
			if (boolResult?.bool) {
				await player.showCards(player.getCards("h"), `${get.translation(player)}展示了手牌`);
				const colors = new Set(player.getCards("h").map(card => get.color(card)));
				if (colors.size <= 1) {
					delete player.storage.zizi_shuxin_roundcount;
					player.unmarkSkill("zizi_shuxin_roundcount");
					game.log(player, "重置了", "#g〖纾釁〗");
				}
			}
		}
	},
},

zizi_yinggong: {
	audio: 2,
	forced: true,
	mark: true,
	marktext: "宫",
	// 悬浮只渲染最新一张即时牌的牌面（intro "cards" → storageintro cards 分支 dialog.addAuto，get/index.js:4844）
	intro: { content: "cards" },
	trigger: { player: "phaseJieshuBegin" },
	filter(event, player) {
		return player.isIn();
	},
	async content(event, trigger, player) {
		// 即时牌 = 基本牌或普通锦囊牌（get.type：basic/trick；延时锦囊是 delay、装备是 equip，都不算）
		let discarded = null;
		if (player.countDiscardableCards(player, "he", card => get.name(card) == "sha") > 0) {
			const result = await player.chooseToDiscard("he", true, 1, card => get.name(card) == "sha", "萦宫：请弃置一张【杀】").forResult();
			discarded = result?.cards?.[0] || null;
		} else if (player.countDiscardableCards(player, "he", card => get.color(card) == "red") > 0) {
			const result = await player.chooseToDiscard("he", true, 1, card => get.color(card) == "red", "萦宫：请弃置一张红色牌").forResult();
			discarded = result?.cards?.[0] || null;
		} else {
			await player.loseHp(1);
			// 失去体力可能致死，死亡则后续全部跳过
			if (!player.isIn()) return;
			await player.draw();
		}
		if (discarded && (get.type(discarded) == "basic" || get.type(discarded) == "trick")) {
			// storage 只保留最新一张因此弃置的即时牌（悬浮展示用，无历史需求）
			player.storage.zizi_yinggong = discarded;
			player.markSkill("zizi_yinggong");
		}
		// 视为使用上一张因此弃置的即时牌（查距离不查次数，与 addCount:false 一致）；
		// 没有或无法使用（闪/无懈这类不能主动使用的即时牌）则为【桃】；不能使用【桃】则摸四张牌
		const last = player.storage.zizi_yinggong;
		const tao = new lib.element.VCard({ name: "tao", isCard: true });
		if (get.itemtype(last) == "card" && player.hasUseTarget(last, true)) {
			game.log(player, "视为使用了", last);
			await player.chooseUseTarget({ card: last, forced: true, addCount: false });
		} else if (player.hasUseTarget(tao, true)) {
			await player.chooseUseTarget({ card: tao, forced: true, addCount: false });
		} else {
			await player.draw(4);
		}
	},
},

}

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
