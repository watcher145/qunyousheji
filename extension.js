import { getPackage } from "./src/package.js";
import { precontent } from "./src/precontent.js";
import { runExtensionUpdate } from "./src/update.js";
import { setupCharacterReplace } from "./src/character/replace.js";
import { setupIdentityYe } from "./src/skill/identityYe.js";
import { setupVisiblePile } from "./src/skill/visiblePile.js";

export const type = "extension";

export default function () {
	return {
		name: "群友设计",
		editable: true,
		connect: false,
		arenaReady() {
			setupCharacterReplace();
			setupIdentityYe();
			setupVisiblePile();
		},
		content(config, pack) {},
		prepare() {},
		precontent,
		help: {},
		config: {
			qunyousheji_update: {
				clear: true,
				name: '<button type="button">检查扩展更新</button>',
				async onclick() {
					await runExtensionUpdate(this);
				},
			},
			xuandie_xunguan: {
				name: "荀灌",
				init: "1",
				item: {
					false: "加强",
					1: "普通",
				},
				onclick(item) {
					game.saveExtensionConfig("群友设计", "xuandie_xunguan", item);
				},
			},
		},
		package: getPackage(),
		intro: "群友投稿扩展：在 src/character、src/skill、src/card、src/translate 中按模块添加内容。",
		author: "欢愉与希望",
		diskURL: "",
		forumURL: "",
		version: "1.0",
		files: {
			character: [
				"image/character/qunyou_wenyang.jpg",
				"image/character/qunyou_shibao.jpg",
				"image/character/wending_clan_xiedaoyun.jpg",
				"image/character/wending_clan_xiean.jpg",
				"image/character/wending_clan_xiexuan.jpg",
				"image/character/wending_clan_xielingyun.jpg",
				"image/character/wending_clan_xieshi.jpg",
				"image/character/qunyou_zhaoyun.jpg",
				"image/character/qunyou_sunshao.jpg",
				"image/character/qunyou_sunxiu.jpg",
				"image/character/qunyou_caocao.jpg",
				"image/character/qunyou_liukun.jpg",
				"image/character/qunyou_sp_wenyang.jpg",
				"image/character/qunyou_simayi.jpg",
				"image/character/xuandie_xunguan.png",
			],
			card: [],
			skill: [],
			audio: [
				"audio/die/qunyou_wenyang.mp3",
				"audio/die/qunyou_shibao.mp3",
				"audio/die/wending_clan_xiedaoyun.mp3",
				"audio/die/wending_clan_xiean.mp3",
				"audio/die/wending_clan_xiexuan.mp3",
				"audio/die/wending_clan_xielingyun.mp3",
				"audio/die/wending_clan_xieshi.mp3",
				"audio/die/qunyou_zhaoyun.mp3",
				"audio/die/qunyou_sunshao.mp3",
				"audio/die/qunyou_sunxiu.mp3",
				"audio/die/qunyou_caocao.mp3",
				"audio/die/qunyou_sp_wenyang.mp3",
				"audio/die/qunyou_liukun.mp3",
				"audio/die/qunyou_simayi.mp3",
				"audio/skill/qunyou_sc1_guanyong1.mp3",
				"audio/skill/qunyou_sc1_guanyong2.mp3",
			],
		},
	};
}
