import { lib, game, get, ui, _status } from "noname";

const STYLE_ID = "qunyou-cunsi-style";
const SUIT_SYMBOL = {
	spade: "♠",
	heart: "♥",
	club: "♣",
	diamond: "♦",
};

export function ensureCunsiStyle() {
	if (typeof document == "undefined") return;
	if (document.getElementById(STYLE_ID)) return;
	const style = document.createElement("style");
	style.id = STYLE_ID;
	style.textContent = `
.card > .maokuo-cunsi-back {
	position: absolute;
	left: 2px;
	right: 2px;
	bottom: 24px;
	height: 18px;
	line-height: 18px;
	padding: 0 4px 0 5px;
	box-sizing: border-box;
	border-radius: 3px;
	background: rgba(16, 20, 30, 0.84);
	border-left: 2.5px solid #ffd54f;
	box-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
	color: #f3f5f8;
	font-size: 11px;
	font-family: "SHST", "Microsoft YaHei", sans-serif;
	font-weight: 600;
	text-align: left;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	pointer-events: none;
	z-index: 3;
	text-shadow: 0 1px 1px rgba(0, 0, 0, 0.9);
}
.card > .maokuo-cunsi-back.is-diff {
	border-left-color: #64d2ff;
}
.card > .maokuo-cunsi-back .cunsi-suit {
	margin-right: 1px;
	font-family: "NonameSuits", sans-serif;
}
.card > .maokuo-cunsi-back .cunsi-suit.red,
.card > .maokuo-cunsi-back .cunsi-num.red {
	color: #ff6b6b;
}
.card > .maokuo-cunsi-back .cunsi-num {
	margin-right: 2px;
}
.card > .maokuo-cunsi-back .cunsi-name {
	color: #ffffff;
}
.card.thrown > .maokuo-cunsi-back {
	display: none;
}
.button.card > .maokuo-cunsi-back {
	bottom: 19px;
	height: 16px;
	line-height: 16px;
	font-size: 10px;
	padding: 0 3px 0 4px;
}
.handcards-container > .card.maokuo-cunsi-hide-tag > .gaintag {
	display: none !important;
}
.dialog .buttons.maokuo-cunsi-move-row {
	display: flex !important;
	flex-wrap: nowrap !important;
	justify-content: safe center !important;
	align-items: center !important;
	overflow-x: auto !important;
	overflow-y: hidden !important;
	white-space: nowrap !important;
	padding: 6px 12px !important;
	box-sizing: border-box !important;
	scrollbar-width: thin;
}
.dialog .buttons.maokuo-cunsi-move-row > .button.card {
	flex: 0 0 auto !important;
	position: relative !important;
	cursor: pointer !important;
}
.dialog .buttons.maokuo-cunsi-move-row.is-back > .button.card {
	opacity: 0.72;
}
`;
	document.head.appendChild(style);
}

function formatBackCardHtml(down) {
	if (!down) return "";
	const suit = get.suit(down, false) || down.suit || "";
	const suitChar = SUIT_SYMBOL[suit] || "";
	const isRed = suit == "heart" || suit == "diamond" || get.color(down, false) == "red";
	const numRaw = down.number;
	const numStr = (typeof get.strNumber == "function" ? get.strNumber(numRaw, true) : "") || (numRaw ? String(numRaw) : "");
	const nature = down.name == "sha" && down.nature ? get.translation(down.nature) : "";
	const nameStr = nature + get.translation(down.name);
	const redCls = isRed ? " red" : "";
	return `<span class="cunsi-suit${redCls}">${suitChar}</span><span class="cunsi-num${redCls}">${numStr}</span><span class="cunsi-name">${nameStr}</span>`;
}

function attachBackBar(node, up, down) {
	if (!node || !up || !down) return;
	ensureCunsiStyle();
	const isSame = get.color(up) == get.color(down);
	let bar = node.querySelector(":scope > .maokuo-cunsi-back");
	if (!bar) {
		bar = document.createElement("div");
		bar.className = "maokuo-cunsi-back";
		node.appendChild(bar);
	}
	bar.classList.toggle("is-diff", !isSame);
	bar.innerHTML = formatBackCardHtml(down);
}

export function clearCardCunsiUi(card) {
	if (!card) return;
	if (typeof card.querySelector == "function") {
		const bar = card.querySelector(":scope > .maokuo-cunsi-back");
		if (bar) bar.remove();
	}
	if (card._customintro && card._customintro._maokuoCunsiIntro) {
		delete card._customintro;
	}
	if (Array.isArray(card.gaintag)) {
		const tags = card.gaintag.filter(t => typeof t == "string" && (t == "maokuo_cunsi_same" || t == "maokuo_cunsi_diff" || t.startsWith("maokuo_cunsi_up_") || t.startsWith("maokuo_cunsi_down_")));
		for (const tag of tags) {
			card.removeGaintag(tag);
		}
	}
}

export function syncCardCunsiUi(player, up, down) {
	if (!up || !down) return;
	clearCardCunsiUi(down);
	clearCardCunsiUi(up);
	const isSame = get.color(up) == get.color(down);
	up.addGaintag(isSame ? "maokuo_cunsi_same" : "maokuo_cunsi_diff");
	attachBackBar(up, up, down);
	const customIntro = function (uiintro, evt) {
		const prev = up._customintro;
		delete up._customintro;
		let newUiintro;
		try {
			newUiintro = get.nodeintro(up, false, evt);
		} finally {
			if (up._customintro == null) {
				up._customintro = prev;
			}
		}
		if (!newUiintro) {
			return false;
		}
		const pair = lib.skill.maokuo_cunsi?.findPair?.(player, up);
		const mate = pair && pair.cards[pair.upIdx] == up ? pair.cards[1 - pair.upIdx] : null;
		const canSee = player && (player.isUnderControl(true) || (!game.observe && game.me && game.me.hasSkillTag("viewHandcard", null, player, true)));
		if (mate && canSee) {
			const sameText = get.color(up) == get.color(mate) ? "同色" : "异色";
			newUiintro.add(`<div class="text center">—— 背面贴附牌（${sameText}）——</div>`);
			newUiintro.addSmall([[mate], "card"]);
		}
		uiintro.contentContainer.insertBefore(newUiintro.content, uiintro.content);
		uiintro.contentContainer.removeChild(uiintro.content);
		uiintro.content = newUiintro.content;
		newUiintro.close();
	};
	customIntro._maokuoCunsiIntro = true;
	up._customintro = customIntro;
}

function getCunsiCountView(target) {
	const allShown = target.isUnderControl(true, game.me) || (!game.observe && game.me && game.me.hasSkillTag("viewHandcard", null, target, true));
	const pairs = target.storage?.maokuo_cunsi_pairs || [];
	if (allShown) {
		return {
			cards: target.getCards("h"),
			allShown: true,
			backSet: new Set(),
			hasBackOnly: false,
		};
	}
	const cards = [];
	const backSet = new Set();
	let hasFrontShown = false;
	for (const card of target.getCards("h")) {
		const pair = pairs.find(p => p.cards[p.upIdx] == card);
		if (pair) {
			const down = pair.cards[1 - pair.upIdx];
			if (down) {
				cards.push(down);
				backSet.add(down);
			}
			if (get.is.shownCard(card)) {
				cards.push(card);
				hasFrontShown = true;
			}
		} else if (get.is.shownCard(card)) {
			cards.push(card);
			hasFrontShown = true;
		}
	}
	return {
		cards,
		allShown: false,
		backSet,
		hasBackOnly: backSet.size > 0 && !hasFrontShown,
	};
}

function syncContainerCunsiButtons(container, target, view) {
	if (!container?.buttons?.length) return;
	const pairs = target.storage?.maokuo_cunsi_pairs || [];
	for (const button of container.buttons) {
		const card = button.link;
		if (view.allShown) {
			button.classList.remove("maokuo-cunsi-hide-tag");
			const pair = pairs.find(p => p.cards[p.upIdx] == card);
			if (pair && pair.cards[1 - pair.upIdx]) {
				attachBackBar(button, card, pair.cards[1 - pair.upIdx]);
			} else {
				const bar = button.querySelector(":scope > .maokuo-cunsi-back");
				if (bar) bar.remove();
			}
		} else {
			const bar = button.querySelector(":scope > .maokuo-cunsi-back");
			if (bar) bar.remove();
			button.classList.toggle("maokuo-cunsi-hide-tag", view.backSet.has(card));
		}
	}
}

function makeCunsiCountHandler(origCount) {
	const wrapped = function (e) {
		if (_status.dragged) return;
		const target = this.parentNode;
		if (!target || !(target.storage?.maokuo_cunsi_pairs?.length > 0)) {
			return origCount.call(this, e);
		}
		if (closeCountDialog(target)) {
			return;
		}
		if (game.me == target) {
			return false;
		}
		const view = getCunsiCountView(target);
		if (!view.cards.length && !view.allShown) {
			return;
		}
		ensureCunsiStyle();
		const title = view.hasBackOnly ? `${get.translation(target)}的手牌（背面）` : `${get.translation(target)}的手牌`;
		const dialog = ui.create.dialog("hidden", title);
		_status.countDialogs[target.playerid] = dialog;
		dialog.setAttribute("id", "count_handcards_" + target.playerid);
		dialog.classList.add("scroll1");
		dialog.classList.add("scroll2");
		dialog.classList.add("nobutton");
		dialog.classList.add("static");
		const container = ui.create.handcardsContainer();
		container.setAttribute("id", `count_handcards_container_${target.playerid}`);
		dialog.handcardsContainer = container;
		dialog.content.appendChild(container);
		const closeButton = ui.create.div(".close-btn");
		closeButton.textContent = "关闭";
		dialog.appendChild(closeButton);
		closeButton.onclick = function () {
			closeCountDialog(target);
		};
		const intervalId = setInterval(() => {
			const view2 = getCunsiCountView(target);
			if (!view2.cards.length && !view2.allShown) {
				closeCountDialog(target);
				return;
			}
			container.addCards(view2.cards);
			syncContainerCunsiButtons(container, target, view2);
		}, 200);
		dialog._intervalId = intervalId;
		dialog.style.transform = "scale(0.8)";
		dialog.style.transitionProperty = "opacity,transform";
		dialog.style.opacity = "0";
		ui.window.appendChild(dialog);
		ui.refresh(dialog);
		lib.placePoppedDialog(dialog, e);
		dialog.style.transform = "scale(1)";
		dialog.style.opacity = "1";
		setTimeout(() => {
			dialog.style.transitionProperty = "";
		}, 500);
		container.addCards(view.cards);
		syncContainerCunsiButtons(container, target, view);

		function closeCountDialog(target2) {
			if (_status.countDialogs[target2.playerid]) {
				const dialog2 = _status.countDialogs[target2.playerid];
				if (ui.window.querySelector(`#${dialog2.id}`)) {
					clearInterval(dialog2._intervalId);
					const container2 = dialog2.handcardsContainer;
					container2.destroyContainer();
					dialog2?.delete();
				}
				delete _status.countDialogs[target2.playerid];
				return true;
			}
			return false;
		}
	};
	wrapped._qunyouCunsiPatched = true;
	wrapped._origCount = origCount;
	return wrapped;
}

/**
 * 原版事件框架下的存思多对上下对照选面：
 * - 上排=正面手牌，下排=背面贴附，横向不换行滚动且上下排同步滚动；
 * - 点任意一对的任意一张牌即立刻上下交换；
 * - 底部提供原生「全部交换」与「确定」按钮；
 * - AI/托管走 aiChooseFace 自动选最优面。
 */
export function chooseCunsiMove(player, rawPairs) {
	const next = game.createEvent("chooseCunsiMove");
	next.player = player;
	next.rawPairs = rawPairs;
	next.forced = true;
	next.setContent(async (event, trigger, currentPlayer) => {
		const pairs = event.rawPairs || [];
		const hosts = pairs.map((p) => p.host);
		const mates = pairs.map((p) => p.mate);
		const computeAiMoved = () => {
			const upRow = [];
			const downRow = [];
			for (const { host, mate } of pairs) {
				const sHost = lib.skill.maokuo_cunsi.aiChooseFace(currentPlayer, host);
				const sMate = lib.skill.maokuo_cunsi.aiChooseFace(currentPlayer, mate);
				if (sHost >= sMate) {
					upRow.push(host);
					downRow.push(mate);
				} else {
					upRow.push(mate);
					downRow.push(host);
				}
			}
			return [upRow, downRow];
		};

		if (!event.isMine()) {
			event.result = { bool: true, moved: computeAiMoved() };
			return;
		}

		ensureCunsiStyle();
		const pairMap = new Map();
		const sameMap = new Map();
		for (let i = 0; i < pairs.length; i++) {
			const { host, mate } = pairs[i];
			pairMap.set(host, i);
			pairMap.set(mate, i);
			const isSame = get.color(host, currentPlayer) == get.color(mate, currentPlayer);
			sameMap.set(host, isSame);
			sameMap.set(mate, isSame);
		}

		event.result = await new Promise((resolve) => {
			const animDuration = lib.config.animation_choose_to_move ? 220 : 0;
			event.isPlayingAnimation = false;
			event.dialog = ui.create.dialog(
				`存思：点击任意牌立即上下交换（共${pairs.length}对，上排正面 / 下排背面）`,
				"hidden",
				"forcebutton",
				"notouchscroll"
			);
			event.dialog.classList.add("scroll1", "scroll2", "fullwidth", "static");

			const topTitle = event.dialog.add('<div class="text center">正面（将作为手牌）</div>');
			topTitle.classList.add("choosetomove");
			const rowTop = ui.create.div(".buttons.popup.guanxing.maokuo-cunsi-move-row", event.dialog.content);
			const topButtons = ui.create.buttons(hosts, "card", rowTop);

			const botTitle = event.dialog.add('<div class="text center">背面（将贴附于背面）</div>');
			botTitle.classList.add("choosetomove");
			const rowBot = ui.create.div(".buttons.popup.guanxing.maokuo-cunsi-move-row.is-back", event.dialog.content);
			const botButtons = ui.create.buttons(mates, "card", rowBot);

			for (const btn of [...topButtons, ...botButtons]) {
				const isSame = sameMap.get(btn.link);
				if (btn.node?.gaintag) {
					btn.node.gaintag.innerHTML = isSame ? "同色" : "异色";
				}
			}

			// 上下排横向滚动双向同步，支持鼠标滚轮与键盘 ←/→，并阻止拖动滚动条时带走外层窗口
			let syncingScroll = false;
			const bindSyncScroll = (src, dst) => {
				src.addEventListener("scroll", () => {
					if (syncingScroll) return;
					syncingScroll = true;
					dst.scrollLeft = src.scrollLeft;
					syncingScroll = false;
				});
				for (const evtName of ["mousedown", "pointerdown", "touchstart"]) {
					src.addEventListener(evtName, (e) => {
						if (e.target === src) {
							e.stopPropagation();
						}
					});
				}
				src.addEventListener(
					"wheel",
					(e) => {
						if (e.deltaY !== 0 && src.scrollWidth > src.clientWidth) {
							e.preventDefault();
							e.stopPropagation();
							src.scrollLeft += e.deltaY;
						}
					},
					{ passive: false }
				);
			};
			bindSyncScroll(rowTop, rowBot);
			bindSyncScroll(rowBot, rowTop);

			const onKeyDown = (e) => {
				if (e.key == "ArrowLeft") {
					e.preventDefault();
					rowTop.scrollLeft = Math.max(0, rowTop.scrollLeft - 116);
				} else if (e.key == "ArrowRight") {
					e.preventDefault();
					rowTop.scrollLeft += 116;
				}
			};
			window.addEventListener("keydown", onKeyDown);

			const syncMoved = () => {
				event.moved = [
					get.links(Array.from(rowTop.childNodes)),
					get.links(Array.from(rowBot.childNodes)),
				];
			};

			const swapColumn = (colIdx) => {
				if (event.isPlayingAnimation) return;
				const a = rowTop.children[colIdx];
				const b = rowBot.children[colIdx];
				if (!a || !b) return;
				event.isPlayingAnimation = true;
				game.$elementSwap(a, b, animDuration).then(() => {
					event.isPlayingAnimation = false;
					syncMoved();
				});
			};

			const swapAll = () => {
				if (event.isPlayingAnimation) return;
				const tasks = [];
				const len = Math.min(rowTop.children.length, rowBot.children.length);
				for (let i = 0; i < len; i++) {
					tasks.push(game.$elementSwap(rowTop.children[i], rowBot.children[i], animDuration));
				}
				if (!tasks.length) return;
				event.isPlayingAnimation = true;
				Promise.all(tasks).then(() => {
					event.isPlayingAnimation = false;
					syncMoved();
				});
			};

			const flipAllControl = ui.create.control("全部交换", () => {
				swapAll();
			});

			const finish = (useAi) => {
				window.removeEventListener("keydown", onKeyDown);
				if (flipAllControl) flipAllControl.close();
				if (event.dialog) event.dialog.close();
				if (ui.confirm) ui.confirm.close();
				game.resume();
				_status.imchoosing = false;
				syncMoved();
				resolve({
					bool: true,
					moved: useAi ? computeAiMoved() : event.moved,
				});
			};

			event.switchToAuto = () => {
				finish(true);
			};

			event.custom.replace.button = (button) => {
				const parent = button?.parentNode;
				if (parent !== rowTop && parent !== rowBot) return;
				const colIdx = Array.prototype.indexOf.call(parent.children, button);
				if (colIdx >= 0) {
					swapColumn(colIdx);
				}
			};

			event.custom.replace.confirm = () => {
				if (event.isPlayingAnimation) return;
				finish(false);
			};

			event.dialog.open();
			syncMoved();
			ui.create.confirm("o");
			game.pause();
			game.countChoose();
			event.choosing = true;
		});
	});
	return next;
}

export function setupCunsiUi() {
	ensureCunsiStyle();
	if (ui?.click && typeof ui.click.count == "function" && !ui.click.count._qunyouCunsiPatched) {
		const origCount = ui.click.count;
		const wrapped = makeCunsiCountHandler(origCount);
		ui.click.count = wrapped;
		// 若已有已创建的角色节点，把旧监听器替换为新包装函数
		if (Array.isArray(game.players)) {
			for (const p of game.players) {
				if (p?.node?.count) {
					p.node.count.removeEventListener("pointerdown", origCount);
					p.node.count.addEventListener("pointerdown", wrapped);
				}
			}
		}
	}
}
