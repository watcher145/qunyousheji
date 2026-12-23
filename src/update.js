/**
 * 群友设计扩展在线更新模块（宣纸青黛手札风独立弹窗 UI）
 *
 * 架构：
 *  - 仓库端：tools/gen-manifest.mjs 由 GitHub Actions 在推送 main 后生成 file.json（path + size）与 info.json.lastEditTime
 *  - 客户端：自动/手动选源 → 清单比对（支持分类预览差异与强制全量重装）→ 4 并发下载到 update_temp →
 *            校验 info.json/extension.js → 备份旧文件到 update_backup → 写入并清理旧文件 → 失败自动回滚
 */
import { lib, game, ui } from "noname";

const EXT_NAME = "群友设计";
const EXT_DIR = `extension/${EXT_NAME}`;
const GITHUB_RAW = "https://raw.githubusercontent.com/watcher145/qunyousheji/main";
const GITCODE_REPO = "watcher145/qunyousheji";

const encodePath = (path) => path.split("/").filter(Boolean).map(encodeURIComponent).join("/");

const SOURCES = [
	{
		name: "GitCode API",
		label: "GitCode 国内",
		buildUrl: (path, ts) => `https://api.gitcode.com/api/v5/repos/${GITCODE_REPO}/raw/${encodePath(path)}?ref=main&t=${ts}`,
	},
	{
		name: "GitCode Raw",
		label: "GitCode Raw",
		buildUrl: (path, ts) => `https://raw.gitcode.com/${GITCODE_REPO}/raw/main/${encodePath(path)}?t=${ts}`,
	},
	{
		name: "gh-proxy.com",
		label: "gh-proxy 加速",
		buildUrl: (path, ts) => `https://gh-proxy.com/${GITHUB_RAW}/${encodePath(path)}?t=${ts}`,
	},
	{
		name: "GitHub 直连",
		label: "GitHub 直连",
		buildUrl: (path, ts) => `${GITHUB_RAW}/${encodePath(path)}?t=${ts}`,
	},
];

const INFO_JSON = "info.json";
const FILE_JSON = "file.json";
const TEMP_DIR = `${EXT_DIR}/update_temp`;
const BACKUP_DIR = `${EXT_DIR}/update_backup`;
const SOURCE_KEY = `extension_${EXT_NAME}_update_source`;
const IGNORED_KEY = `extension_${EXT_NAME}_ignoredUpdate`;
const AUTO_UPDATE_CFG = "auto_update";
const OVERLAY_ID = "qunyou-updater-overlay";

const SKIP_PREFIXES = ["tools/", ".git/", ".github/", ".ai-fix-backup/", ".vscode/", "node_modules/", "update_temp/", "update_backup/"];
const SKIP_FILES = new Set(["README.md", ".gitignore", ".gitattributes"]);

const THEME = {
	paperBg: "linear-gradient(165deg, #f8f5ed 0%, #eee7d8 100%)",
	cardBg: "rgba(255, 253, 248, 0.82)",
	cardBorder: "rgba(35, 107, 94, 0.22)",
	ink: "#1c2d2d",
	muted: "#5b6d6d",
	teal: "#1f6f61",
	tealSoft: "rgba(31, 111, 97, 0.11)",
	seal: "#b63b2e",
	sealSoft: "rgba(182, 59, 46, 0.10)",
	amber: "#9c6514",
	line: "rgba(28, 45, 45, 0.12)",
	font: "KaiTi, '楷体', yuanli, sans-serif",
	sans: "yuanli, 'Microsoft YaHei', sans-serif",
};

let autoCheckedOnce = false;

const esc = (str) =>
	String(str ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");

const isSkipPath = (path) => SKIP_FILES.has(path) || SKIP_PREFIXES.some((prefix) => path.startsWith(prefix));
const parseEditTime = (str) => {
	if (typeof str !== "string" || !str.trim()) return 0;
	const ts = Date.parse(str.trim().replace(/-/g, "/"));
	return Number.isFinite(ts) ? ts : 0;
};
async function isLocalGitRepo() {
	try {
		const head = await game.promises.readFileAsText(`${EXT_DIR}/.git/HEAD`);
		return typeof head === "string" && head.trim().length > 0;
	} catch {
		return false;
	}
}
const fmtSize = (bytes) => {
	const n = Number(bytes) || 0;
	if (n < 1024) return `${n} B`;
	if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1048576).toFixed(2)} MB`;
};
const remoteURL = (source, path) => source.buildUrl(path, Date.now());

function getSavedSource() {
	const saved = lib.config?.[SOURCE_KEY];
	return SOURCES.find((s) => s.name === saved) || SOURCES[0];
}

function saveSource(source) {
	if (source && typeof game.saveConfig === "function") {
		game.saveConfig(SOURCE_KEY, source.name);
	}
}

export function getUpdateRowHtml(localTime = "") {
	const timeChip = localTime
		? `<span style="position:static;color:${THEME.muted};font-size:11px;font-family:${THEME.sans};margin-left:4px;">(${esc(localTime.slice(0, 10))})</span>`
		: "";
	return (
		`<div style="position:static;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:3px 0;box-sizing:border-box;font-family:${THEME.sans};flex-wrap:nowrap;">` +
		`<span style="position:static;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex-shrink:0;">` +
		`<span style="position:static;display:inline-block;padding:1px 5px;border-radius:3px;background:${THEME.seal};color:#fff8f0;font-size:11px;font-weight:bold;line-height:1.35;">手札</span>` +
		`<span style="position:static;">在线更新${timeChip}</span>` +
		`</span>` +
		`<span style="position:static;display:inline-block;padding:2px 10px;border-radius:4px;background:${THEME.teal};border:1px solid rgba(255,255,255,0.22);color:#f7f4ec;font-size:12px;line-height:1.4;white-space:nowrap;flex-shrink:0;box-shadow:0 1px 4px rgba(0,0,0,0.22);">检查更新</span>` +
		`</div>`
	);
}

async function fetchStream(url, { connectTimeout = 12000, idleTimeout = 20000, onChunk } = {}) {
	let phase = "连接";
	const controller = typeof AbortController === "function" ? new AbortController() : null;
	let timer = controller ? setTimeout(() => controller.abort(), connectTimeout) : null;
	const clearTimer = () => {
		if (timer) {
			clearTimeout(timer);
			timer = null;
		}
	};
	const reason = (err) => {
		if (controller?.signal?.aborted) {
			return phase === "连接" ? "连接超时（服务器无响应）" : "下载中断（超过 20 秒未收到数据）";
		}
		if (err instanceof TypeError) return "网络连接失败（域名无法解析或被拦截）";
		return err?.message || String(err);
	};
	try {
		const res = await fetch(url, {
			signal: controller ? controller.signal : undefined,
			cache: "no-store",
		});
		phase = "读取";
		if (!res.ok) {
			throw new Error(`HTTP ${res.status}（${res.status === 404 ? "文件不存在" : res.status === 403 ? "被下载源拒绝" : "下载源返回错误"}）`);
		}
		if (!res.body) {
			const buf = new Uint8Array(await res.arrayBuffer());
			if (onChunk) onChunk(buf.length);
			return buf;
		}
		const reader = res.body.getReader();
		const chunks = [];
		let received = 0;
		for (;;) {
			let chunk;
			try {
				chunk = await reader.read();
			} catch (err) {
				throw new Error(reason(err));
			}
			clearTimer();
			timer = controller ? setTimeout(() => controller.abort(), idleTimeout) : null;
			if (chunk.done) break;
			received += chunk.value.byteLength;
			chunks.push(chunk.value);
			if (onChunk) onChunk(received);
		}
		const result = new Uint8Array(received);
		let offset = 0;
		for (const piece of chunks) {
			result.set(piece, offset);
			offset += piece.byteLength;
		}
		return result;
	} catch (err) {
		throw new Error(reason(err));
	} finally {
		clearTimer();
	}
}

function assertNotHtmlPayload(path, bytes) {
	if (/\.(js|mjs|json|txt|md|yml|yaml|css)$/i.test(path) && bytes.length > 0) {
		const head = new TextDecoder("utf-8").decode(bytes.slice(0, 96)).trimStart().toLowerCase();
		if (head.startsWith("<!doctype") || head.startsWith("<html")) {
			throw new Error("返回内容为 HTML 错误页，而非目标文件");
		}
	}
}

async function readLocalJson(relPath) {
	try {
		const text = await game.promises.readFileAsText(`${EXT_DIR}/${relPath}`);
		const parsed = JSON.parse(text);
		return parsed && typeof parsed === "object" ? parsed : null;
	} catch {
		return null;
	}
}

async function readLocalBaseline() {
	const [manifest, info] = await Promise.all([readLocalJson(FILE_JSON), readLocalJson(INFO_JSON)]);
	const validManifest =
		manifest && typeof manifest.lastEditTime === "string" && Array.isArray(manifest.files) ? manifest : null;
	return { manifest: validManifest, info };
}

async function probeSource(source) {
	const data = await fetchStream(remoteURL(source, INFO_JSON), { connectTimeout: 10000 });
	assertNotHtmlPayload(INFO_JSON, data);
	let info;
	try {
		info = JSON.parse(new TextDecoder().decode(data));
	} catch {
		throw new Error("info.json 不是有效 JSON（可能被拦截页替换）");
	}
	if (!info || typeof info !== "object") throw new Error("info.json 内容无效");
	return info;
}

async function fetchRemoteManifest(source) {
	let data;
	try {
		data = await fetchStream(remoteURL(source, FILE_JSON), { connectTimeout: 15000 });
	} catch (err) {
		if (/404/.test(err.message)) {
			throw new Error(`远端清单 ${FILE_JSON} 不存在：请确认已推送到 GitHub 且 Actions 已运行生成清单。（${err.message}）`);
		}
		throw err;
	}
	assertNotHtmlPayload(FILE_JSON, data);
	let manifest;
	try {
		manifest = JSON.parse(new TextDecoder().decode(data));
	} catch {
		throw new Error("更新清单不是有效 JSON");
	}
	if (!manifest || typeof manifest.lastEditTime !== "string" || !Array.isArray(manifest.files)) {
		throw new Error("更新清单格式无效（缺少 lastEditTime 或 files）");
	}
	return manifest;
}

async function downloadFile(path, onProgress, state) {
	const order = [state.source, ...SOURCES.filter((item) => item !== state.source)];
	const errors = [];
	for (const candidate of order) {
		try {
			const data = await fetchStream(remoteURL(candidate, path), { onChunk: onProgress });
			if (!data.length) throw new Error("下载内容为空");
			assertNotHtmlPayload(path, data);
			if (candidate !== state.source) {
				state.source = candidate;
				saveSource(candidate);
			}
			return data;
		} catch (err) {
			errors.push(`${candidate.name}：${err.message}`);
		}
	}
	throw new Error(`「${path}」所有下载源均失败：\n${errors.join("\n")}`);
}

async function walkFiles(baseDir) {
	const result = [];
	const walk = async (current) => {
		let folders;
		let files;
		try {
			[folders, files] = await game.promises.getFileList(current);
		} catch {
			return;
		}
		for (const file of files) result.push(`${current}/${file}`.slice(baseDir.length + 1));
		for (const folder of folders) {
			const relative = `${current}/${folder}`.slice(baseDir.length + 1);
			if (isSkipPath(`${relative}/`)) continue;
			await walk(`${current}/${folder}`);
		}
	};
	await walk(baseDir);
	return result;
}

async function writeSafeFile(baseDir, relPath, arrayBufferOrUint8) {
	const norm = relPath.replace(/\\/g, "/").replace(/^\/+/, "");
	const lastSlash = norm.lastIndexOf("/");
	const subDir = lastSlash >= 0 ? norm.slice(0, lastSlash) : "";
	const fileName = lastSlash >= 0 ? norm.slice(lastSlash + 1) : norm;
	const targetDir = subDir ? `${baseDir}/${subDir}` : baseDir;
	const fullPath = `${baseDir}/${norm}`;
	if (typeof game.promises?.ensureDirectory === "function") {
		await game.promises.ensureDirectory(targetDir);
	}
	if (lib.device && typeof game.promises?.removeFile === "function") {
		try {
			await game.promises.removeFile(fullPath);
		} catch {}
	}
	const buf = arrayBufferOrUint8 instanceof Uint8Array ? arrayBufferOrUint8.buffer.slice(arrayBufferOrUint8.byteOffset, arrayBufferOrUint8.byteOffset + arrayBufferOrUint8.byteLength) : arrayBufferOrUint8;
	await game.promises.writeFile(buf, targetDir, fileName);
}

const copyFile = async (fromDir, toDir, relPath) => {
	const data = await game.promises.readFile(`${fromDir}/${relPath}`);
	await writeSafeFile(toDir, relPath, data);
};

export function computeDiffPlan(localManifest, remoteManifest, forceFull = false) {
	const remoteTime = String(remoteManifest?.lastEditTime || "");
	const remoteFiles = (remoteManifest?.files || []).filter((item) => item && !isSkipPath(item.path));
	const manifestMap = new Map((remoteManifest?.files || []).map((item) => [item.path, item.size]));
	const localFiles = localManifest?.files || [];
	const localMap = new Map(localFiles.map((item) => [item.path, item.size]));

	const localTs = parseEditTime(localManifest?.lastEditTime);
	const remoteTs = parseEditTime(remoteTime);
	const isLocalNewer = Boolean(localManifest && localTs && remoteTs && localTs > remoteTs);
	const isUpToDateByTime = Boolean(
		localManifest && (localManifest.lastEditTime === remoteTime || (localTs && remoteTs && localTs >= remoteTs))
	);

	let mode = forceFull ? "full" : !localManifest ? "full" : isUpToDateByTime ? "same" : "diff";
	const changedItems =
		mode === "same"
			? []
			: mode === "diff"
				? remoteFiles.filter((item) => localMap.get(item.path) !== item.size)
				: remoteFiles;

	const deleteList =
		mode === "same"
			? []
			: localFiles
					.map((item) => item.path)
					.filter((path) => !manifestMap.has(path) && !isSkipPath(path));

	if (mode === "diff" && !changedItems.length && !deleteList.length) {
		mode = "same";
	}

	const needDownload = changedItems.map((item) => item.path);
	if (mode !== "same" && !needDownload.includes(INFO_JSON)) {
		needDownload.push(INFO_JSON);
	}

	const added = [];
	const modified = [];
	for (const item of changedItems) {
		if (!localManifest || !localMap.has(item.path)) added.push(item.path);
		else modified.push(item.path);
	}

	const totalBytes = needDownload.reduce((sum, path) => sum + (manifestMap.get(path) || 0), 0);
	return { mode, isLocalNewer, remoteTime, manifestMap, needDownload, deleteList, added, modified, totalBytes };
}

function summarizeCategories(paths) {
	const groups = {
		"脚本与技能 (src/)": [],
		"武将与卡牌图 (image/)": [],
		"语音资源 (audio/)": [],
		"其它配置与资源": [],
	};
	for (const p of paths) {
		if (p.startsWith("src/")) groups["脚本与技能 (src/)"].push(p);
		else if (p.startsWith("image/")) groups["武将与卡牌图 (image/)"].push(p);
		else if (p.startsWith("audio/")) groups["语音资源 (audio/)"].push(p);
		else groups["其它配置与资源"].push(p);
	}
	return Object.entries(groups).filter(([, arr]) => arr.length > 0);
}

function makeActionBtn(text, kind = "secondary") {
	const btn = document.createElement("button");
	btn.type = "button";
	btn.textContent = text;
	const kinds = {
		primary: `background:${THEME.teal};border:1px solid #175247;color:#fbf8f1;font-weight:bold;box-shadow:0 2px 6px rgba(31,111,97,0.28);`,
		seal: `background:${THEME.seal};border:1px solid #8c2c22;color:#fff8f0;font-weight:bold;box-shadow:0 2px 6px rgba(182,59,46,0.26);`,
		secondary: `background:rgba(28,45,45,0.06);border:1px solid rgba(28,45,45,0.18);color:${THEME.ink};`,
	};
	btn.style.cssText = [
		"position:static",
		"padding:7px 15px",
		"border-radius:5px",
		"font-size:13px",
		"line-height:1.2",
		"cursor:pointer",
		`font-family:${THEME.sans}`,
		"box-sizing:border-box",
		kinds[kind] || kinds.secondary,
	].join(";");
	return btn;
}

const STEP_LABELS = ["选源探测", "清单比对", "增量下载", "备份安装"];

function createHandscrollModal({ subtitle = "在线增量更新" } = {}) {
	const old = document.getElementById(OVERLAY_ID);
	if (old) old.remove();

	const overlay = document.createElement("div");
	overlay.id = OVERLAY_ID;
	overlay.style.cssText = [
		"position:fixed",
		"inset:0",
		"z-index:999999",
		"display:flex",
		"align-items:center",
		"justify-content:center",
		"padding:16px",
		"background:rgba(14, 22, 22, 0.62)",
		"backdrop-filter:blur(5px)",
		"box-sizing:border-box",
		`font-family:${THEME.sans}`,
	].join(";");

	const card = document.createElement("div");
	card.style.cssText = [
		"position:static",
		"display:flex",
		"flex-direction:column",
		"width:min(490px, 94vw)",
		"max-height:84vh",
		"border-radius:10px",
		`background:${THEME.paperBg}`,
		`border:2px solid ${THEME.teal}`,
		"box-shadow:0 16px 42px rgba(0, 0, 0, 0.48), inset 0 0 0 1px rgba(255,255,255,0.65)",
		`color:${THEME.ink}`,
		"overflow:hidden",
		"box-sizing:border-box",
	].join(";");
	card.addEventListener("click", (e) => e.stopPropagation());

	const topBar = document.createElement("div");
	topBar.style.cssText =
		`position:static;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;background:rgba(31,111,97,0.08);border-bottom:1px solid ${THEME.line};flex-shrink:0;box-sizing:border-box;`;
	topBar.innerHTML =
		`<div style="position:static;display:flex;align-items:center;gap:10px;">` +
		`<span style="position:static;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:5px;background:${THEME.seal};color:#fff8f0;font-family:${THEME.font};font-size:13px;font-weight:bold;letter-spacing:1px;box-shadow:0 2px 4px rgba(182,59,46,0.3);">群友</span>` +
		`<div style="position:static;">` +
		`<div style="position:static;font-family:${THEME.font};font-size:17px;font-weight:bold;color:${THEME.ink};line-height:1.2;">群友设计 · ${esc(subtitle)}</div>` +
		`<div id="qunyou-upd-sub" style="position:static;font-size:11px;color:${THEME.muted};margin-top:2px;">GitCode 国内直连 · GitHub 镜像同步 · 增量回滚</div>` +
		`</div>` +
		`</div>` +
		`<span id="qunyou-upd-close" style="position:static;cursor:pointer;font-size:20px;line-height:1;padding:2px 7px;border-radius:4px;color:${THEME.muted};user-select:none;">×</span>`;

	const stepper = document.createElement("div");
	stepper.style.cssText =
		`position:static;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:9px 16px;border-bottom:1px solid ${THEME.line};background:rgba(255,255,255,0.36);flex-shrink:0;box-sizing:border-box;`;

	const sourceBar = document.createElement("div");
	sourceBar.style.cssText =
		`position:static;display:flex;align-items:center;gap:6px;padding:8px 16px;border-bottom:1px solid ${THEME.line};flex-wrap:wrap;flex-shrink:0;box-sizing:border-box;`;

	const body = document.createElement("div");
	body.style.cssText =
		"position:static;flex:1;min-height:0;overflow-y:auto;padding:14px 16px;font-size:13px;line-height:1.6;box-sizing:border-box;";

	const footer = document.createElement("div");
	footer.style.cssText =
		`position:static;display:flex;align-items:center;justify-content:flex-end;gap:8px;padding:10px 16px;background:rgba(28,45,45,0.04);border-top:1px solid ${THEME.line};flex-shrink:0;box-sizing:border-box;`;

	card.appendChild(topBar);
	card.appendChild(stepper);
	card.appendChild(sourceBar);
	card.appendChild(body);
	card.appendChild(footer);
	overlay.appendChild(card);
	(ui?.window || document.body).appendChild(overlay);

	let busy = false;
	const closeBtn = topBar.querySelector("#qunyou-upd-close");
	const close = () => {
		if (busy) return;
		overlay.remove();
	};
	overlay.addEventListener("click", close);
	if (closeBtn) closeBtn.addEventListener("click", close);

	const setStep = (activeIdx, state = "active") => {
		stepper.innerHTML = STEP_LABELS.map((label, idx) => {
			let bg = "rgba(28,45,45,0.06)";
			let color = THEME.muted;
			let border = "transparent";
			let prefix = `${idx + 1}.`;
			if (idx < activeIdx || (idx === activeIdx && state === "done")) {
				bg = THEME.tealSoft;
				color = THEME.teal;
				border = "rgba(31,111,97,0.32)";
				prefix = "✓";
			} else if (idx === activeIdx && state === "error") {
				bg = THEME.sealSoft;
				color = THEME.seal;
				border = "rgba(182,59,46,0.38)";
				prefix = "!";
			} else if (idx === activeIdx) {
				bg = THEME.teal;
				color = "#fbf8f1";
				border = THEME.teal;
			}
			return `<div style="position:static;text-align:center;padding:4px 4px;border-radius:4px;font-size:11px;font-weight:bold;background:${bg};color:${color};border:1px solid ${border};white-space:nowrap;">${prefix} ${label}</div>`;
		}).join("");
	};

	const setBusy = (v) => {
		busy = Boolean(v);
		if (closeBtn) closeBtn.style.opacity = busy ? "0.28" : "1";
		sourceBar.style.pointerEvents = busy ? "none" : "auto";
		sourceBar.style.opacity = busy ? "0.55" : "1";
	};

	setStep(0);
	return { overlay, stepper, sourceBar, body, footer, close, setStep, setBusy, isBusy: () => busy };
}

function buildFilesPreviewHtml(plan) {
	const list = [...plan.added.map((p) => ({ path: p, kind: "新增" })), ...plan.modified.map((p) => ({ path: p, kind: "更新" })), ...plan.deleteList.map((p) => ({ path: p, kind: "清理" }))];
	if (!list.length) return "";
	const cats = summarizeCategories(list.map((i) => i.path));
	const kindMap = new Map(list.map((i) => [i.path, i.kind]));
	const catHtml = cats
		.map(([label, paths]) => {
			const lines = paths
				.slice(0, 40)
				.map((p) => {
					const k = kindMap.get(p);
					const badgeColor = k === "清理" ? THEME.seal : k === "新增" ? THEME.teal : THEME.amber;
					return `<div style="position:static;display:flex;gap:6px;font-size:11px;padding:1px 0;word-break:break-all;"><span style="position:static;color:${badgeColor};font-weight:bold;flex-shrink:0;">[${k}]</span><span style="position:static;color:${THEME.ink};">${esc(p)}</span></div>`;
				})
				.join("");
			const more = paths.length > 40 ? `<div style="position:static;font-size:11px;color:${THEME.muted};">……其余 ${paths.length - 40} 个文件</div>` : "";
			return `<div style="position:static;margin-top:6px;"><div style="position:static;font-size:11px;font-weight:bold;color:${THEME.teal};">${esc(label)} · ${paths.length} 项</div>${lines}${more}</div>`;
		})
		.join("");
	return (
		`<details style="position:static;margin-top:10px;padding:8px 10px;border-radius:6px;background:${THEME.cardBg};border:1px solid ${THEME.cardBorder};">` +
		`<summary style="position:static;cursor:pointer;font-size:12px;font-weight:bold;color:${THEME.ink};user-select:none;">查看本次文件变更明细（共 ${list.length} 项）</summary>` +
		`<div style="position:static;max-height:160px;overflow-y:auto;margin-top:6px;padding-top:4px;border-top:1px dashed ${THEME.line};">${catHtml}</div>` +
		`</details>`
	);
}

/**
 * 打开「群友设计」宣纸青黛手札风在线热更新面板
 */
export async function openExtensionUpdater() {
	const modal = createHandscrollModal({ subtitle: "在线更新" });
	let activeSource = getSavedSource();
	let checkSeq = 0;

	const renderSources = () => {
		modal.sourceBar.innerHTML = `<span style="position:static;font-size:11px;color:${THEME.muted};margin-right:2px;">镜像源：</span>`;
		for (const src of SOURCES) {
			const selected = src.name === activeSource.name;
			const pill = document.createElement("button");
			pill.type = "button";
			pill.textContent = src.label;
			pill.style.cssText = [
				"position:static",
				"padding:3px 9px",
				"border-radius:4px",
				"font-size:11px",
				"cursor:pointer",
				`font-family:${THEME.sans}`,
				selected
					? `background:${THEME.teal};border:1px solid ${THEME.teal};color:#fbf8f1;font-weight:bold;`
					: `background:rgba(255,255,255,0.58);border:1px solid rgba(28,45,45,0.16);color:${THEME.muted};`,
			].join(";");
			pill.addEventListener("click", () => {
				if (modal.isBusy() || src.name === activeSource.name) return;
				activeSource = src;
				saveSource(src);
				renderSources();
				runCheck(false);
			});
			modal.sourceBar.appendChild(pill);
		}
	};

	const executeInstall = async (plan, remoteManifest, state) => {
		modal.setBusy(true);
		modal.setStep(2, "active");
		modal.footer.innerHTML = "";
		modal.body.innerHTML =
			`<div id="qunyou-upd-stage" style="position:static;font-weight:bold;color:${THEME.teal};margin-bottom:8px;">准备增量下载…</div>` +
			`<div style="position:static;width:100%;height:10px;border-radius:5px;background:rgba(28,45,45,0.10);overflow:hidden;border:1px solid rgba(28,45,45,0.12);">` +
			`<div id="qunyou-upd-bar" style="position:static;width:0%;height:100%;background:linear-gradient(90deg,${THEME.teal},#3fa38e);transition:width 0.14s ease;"></div>` +
			`</div>` +
			`<div id="qunyou-upd-meta" style="position:static;display:flex;justify-content:space-between;font-size:11px;color:${THEME.muted};margin-top:6px;"><span>0 / ${plan.needDownload.length} 个文件</span><span>0%</span></div>` +
			`<div id="qunyou-upd-file" style="position:static;margin-top:6px;padding:6px 8px;border-radius:4px;background:${THEME.cardBg};border:1px solid ${THEME.line};font-size:11px;color:${THEME.ink};word-break:break-all;">等待开始…</div>`;

		const stageEl = modal.body.querySelector("#qunyou-upd-stage");
		const barEl = modal.body.querySelector("#qunyou-upd-bar");
		const metaEl = modal.body.querySelector("#qunyou-upd-meta");
		const fileEl = modal.body.querySelector("#qunyou-upd-file");

		let stage = "下载文件";
		let existedSet = new Set();
		let backupCreated = false;
		let touched = false;
		const { needDownload, deleteList, totalBytes, remoteTime } = plan;

		try {
			await game.promises.removeDir(TEMP_DIR).catch(() => {});
			await game.promises.createDir(TEMP_DIR);

			let completedFiles = 0;
			let completedBytes = 0;
			const inflightBytes = new Map();
			const updateProgressUI = (currentPath) => {
				let curTotal = completedBytes;
				for (const b of inflightBytes.values()) curTotal += b;
				const pct = totalBytes > 0 ? Math.min(99, Math.floor((curTotal / totalBytes) * 100)) : Math.round((completedFiles / Math.max(1, needDownload.length)) * 100);
				if (stageEl) stageEl.textContent = `正在同步远端文件（${state.source.label}）…`;
				if (barEl) barEl.style.width = `${pct}%`;
				if (metaEl) {
					metaEl.innerHTML = `<span>${completedFiles} / ${needDownload.length} 个文件 · ${fmtSize(curTotal)}</span><span>${pct}%</span>`;
				}
				if (fileEl && currentPath) fileEl.textContent = `正在下载：${currentPath}`;
			};

			const queue = needDownload.slice();
			const worker = async () => {
				while (queue.length) {
					const relPath = queue.shift();
					if (!relPath) break;
					inflightBytes.set(relPath, 0);
					const data = await downloadFile(
						relPath,
						(received) => {
							inflightBytes.set(relPath, received);
							updateProgressUI(relPath);
						},
						state
					);
					inflightBytes.delete(relPath);
					completedBytes += data.length;
					completedFiles++;
					await writeSafeFile(TEMP_DIR, relPath, data);
					updateProgressUI(relPath);
				}
			};
			const concurrency = Math.min(4, Math.max(1, needDownload.length));
			await Promise.all(Array.from({ length: concurrency }, () => worker()));

			// 校验
			stage = "校验下载内容";
			modal.setStep(3, "active");
			if (stageEl) stageEl.textContent = "正在校验下载文件完整性…";
			if (fileEl) fileEl.textContent = `校验 ${INFO_JSON} 与入口 extension.js`;
			const tempInfo = JSON.parse(await game.promises.readFileAsText(`${TEMP_DIR}/${INFO_JSON}`));
			if (String(tempInfo.lastEditTime || "") !== remoteTime) {
				throw new Error("info.json 版本时间不一致，下载内容与清单不匹配");
			}
			await game.promises.readFile(`${TEMP_DIR}/extension.js`);

			// 备份
			stage = "备份旧文件";
			if (stageEl) stageEl.textContent = "正在备份待替换文件…";
			await game.promises.removeDir(BACKUP_DIR).catch(() => {});
			await game.promises.createDir(BACKUP_DIR);
			backupCreated = true;
			existedSet = new Set(await walkFiles(EXT_DIR));
			const toBackup = [...new Set([...needDownload, FILE_JSON, INFO_JSON, ...deleteList])].filter((p) => existedSet.has(p));
			for (const relPath of toBackup) {
				await copyFile(EXT_DIR, BACKUP_DIR, relPath);
			}

			// 安装 + 清理废弃文件
			stage = "安装新文件";
			for (let i = 0; i < needDownload.length; i++) {
				const relPath = needDownload[i];
				const pct = Math.floor(((i + 1) / needDownload.length) * 100);
				if (stageEl) stageEl.textContent = `正在写入扩展目录 (${i + 1}/${needDownload.length})…`;
				if (barEl) barEl.style.width = `${pct}%`;
				if (fileEl) fileEl.textContent = `安装：${relPath}`;
				await copyFile(TEMP_DIR, EXT_DIR, relPath);
				touched = true;
			}
			await writeSafeFile(EXT_DIR, FILE_JSON, new TextEncoder().encode(JSON.stringify(remoteManifest, null, "\t") + "\n"));
			for (const relPath of deleteList) {
				if (!existedSet.has(relPath)) continue;
				await game.promises.removeFile(`${EXT_DIR}/${relPath}`).catch(() => {});
				touched = true;
			}

			stage = "清理临时目录";
			await game.promises.removeDir(TEMP_DIR).catch(() => {});
			await game.promises.removeDir(BACKUP_DIR).catch(() => {});

			modal.setStep(3, "done");
			modal.setBusy(false);
			renderSources();
			if (stageEl) stageEl.textContent = `✓ 更新安装完成（${remoteTime}）`;
			if (barEl) barEl.style.width = "100%";
			if (metaEl) metaEl.innerHTML = `<span>已同步 ${needDownload.length} 项${deleteList.length ? ` · 清理 ${deleteList.length} 项` : ""}</span><span>100%</span>`;
			if (fileEl) fileEl.textContent = `所用下载源：${state.source.label}。点击下方「立即重载生效」即可启用新版。`;

			const laterBtn = makeActionBtn("稍后重启", "secondary");
			laterBtn.addEventListener("click", modal.close);
			const reloadBtn = makeActionBtn("立即重载生效", "primary");
			reloadBtn.addEventListener("click", () => {
				modal.close();
				game.reload();
			});
			modal.footer.appendChild(laterBtn);
			modal.footer.appendChild(reloadBtn);
		} catch (err) {
			console.error(`[${EXT_NAME} 更新] 阶段：${stage}`, err);
			let rollbackMsg = "";
			if (touched && backupCreated) {
				try {
					if (stageEl) stageEl.textContent = "更新失败，正在自动回滚…";
					const backupFiles = await walkFiles(BACKUP_DIR);
					for (const relPath of backupFiles) {
						await copyFile(BACKUP_DIR, EXT_DIR, relPath);
					}
					for (const relPath of [...needDownload, FILE_JSON]) {
						if (!existedSet.has(relPath)) {
							await game.promises.removeFile(`${EXT_DIR}/${relPath}`).catch(() => {});
						}
					}
					rollbackMsg = "已自动回滚到更新前状态。";
				} catch (rbErr) {
					console.error(`[${EXT_NAME} 更新] 回滚失败`, rbErr);
					rollbackMsg = `自动回滚失败（${rbErr.message}），备份仍保留于 ${BACKUP_DIR}。`;
				}
			}
			await game.promises.removeDir(TEMP_DIR).catch(() => {});
			if (!rollbackMsg.includes("保留")) {
				await game.promises.removeDir(BACKUP_DIR).catch(() => {});
			}
			modal.setStep(stage === "下载文件" ? 2 : 3, "error");
			modal.setBusy(false);
			if (stageEl) {
				stageEl.style.color = THEME.seal;
				stageEl.textContent = `✕ 更新失败（阶段：${stage}）`;
			}
			if (fileEl) {
				fileEl.style.borderColor = "rgba(182,59,46,0.35)";
				fileEl.style.background = THEME.sealSoft;
				fileEl.innerHTML = `<div style="position:static;color:${THEME.seal};white-space:pre-wrap;">${esc(err.message)}</div>` + (rollbackMsg ? `<div style="position:static;margin-top:6px;color:${THEME.ink};font-weight:bold;">${esc(rollbackMsg)}</div>` : "");
			}
			const closeBtn = makeActionBtn("关闭", "secondary");
			closeBtn.addEventListener("click", modal.close);
			const retryBtn = makeActionBtn("重检更新", "seal");
			retryBtn.addEventListener("click", runCheck);
			modal.footer.appendChild(closeBtn);
			modal.footer.appendChild(retryBtn);
		}
	};

	const runCheck = async (autoFallback = false) => {
		const mySeq = ++checkSeq;
		modal.setStep(0, "active");
		modal.footer.innerHTML = "";
		const cancelBtn = makeActionBtn("关闭", "secondary");
		cancelBtn.addEventListener("click", modal.close);
		modal.footer.appendChild(cancelBtn);
		modal.body.innerHTML =
			`<div style="position:static;padding:24px 10px;text-align:center;">` +
			`<div style="position:static;font-size:14px;font-weight:bold;color:${THEME.teal};">正在通过「${esc(activeSource.label)}」探测更新…</div>` +
			`<div style="position:static;font-size:12px;color:${THEME.muted};margin-top:6px;">若当前源较慢，可直接在上方切换其余镜像源</div>` +
			`</div>`;

		try {
			const order = autoFallback ? [activeSource, ...SOURCES.filter((s) => s !== activeSource)] : [activeSource];
			let usedSource = null;
			let remoteManifest = null;
			let lastErr = null;
			for (const candidate of order) {
				try {
					await probeSource(candidate);
					if (mySeq !== checkSeq || !document.getElementById(OVERLAY_ID)) return;
					if (candidate !== activeSource) {
						activeSource = candidate;
						saveSource(candidate);
						renderSources();
					}
					modal.setStep(1, "active");
					remoteManifest = await fetchRemoteManifest(candidate);
					usedSource = candidate;
					break;
				} catch (err) {
					lastErr = err;
				}
			}
			if (!usedSource || !remoteManifest) {
				throw lastErr || new Error("无法连接更新源");
			}
			if (mySeq !== checkSeq || !document.getElementById(OVERLAY_ID)) return;

			const [{ manifest: localManifest, info: localInfo }, devRepo] = await Promise.all([readLocalBaseline(), isLocalGitRepo()]);
			if (mySeq !== checkSeq || !document.getElementById(OVERLAY_ID)) return;

			const state = { source: usedSource };
			const plan = computeDiffPlan(localManifest, remoteManifest, false);
			const localTime = localManifest?.lastEditTime || localInfo?.lastEditTime || "暂无本地清单";
			const devBannerHtml = devRepo
				? `<div style="position:static;margin-bottom:10px;padding:8px 10px;border-radius:6px;background:rgba(156,101,20,0.12);border:1px solid rgba(156,101,20,0.38);color:${THEME.amber};font-size:12px;">⚠ 当前为本地 Git 开发目录，执行更新会覆盖本地未提交/未推送的修改。</div>`
				: "";

			if (plan.mode === "same" || (!plan.needDownload.length && !plan.deleteList.length)) {
				modal.setStep(1, "done");
				const statusTitle = plan.isLocalNewer ? "✓ 本地版本新于远端" : "✓ 当前已是最新版本";
				const timeDetail = plan.isLocalNewer
					? `本地时间：${esc(localTime)} · 远端时间：${esc(plan.remoteTime)}`
					: `版本时间：${esc(plan.remoteTime)}`;
				modal.body.innerHTML =
					devBannerHtml +
					`<div style="position:static;padding:14px;border-radius:8px;background:${THEME.cardBg};border:1px solid ${THEME.cardBorder};text-align:center;">` +
					`<div style="position:static;font-size:15px;font-weight:bold;color:${THEME.teal};">${statusTitle}</div>` +
					`<div style="position:static;font-size:12px;color:${THEME.muted};margin-top:6px;">${timeDetail}</div>` +
					`<div style="position:static;font-size:11px;color:${THEME.muted};margin-top:2px;">下载源：${esc(activeSource.label)}</div>` +
					`</div>`;

				modal.footer.innerHTML = "";
				const forceBtn = makeActionBtn("强制完整重装", "secondary");
				forceBtn.addEventListener("click", () => {
					const fullPlan = computeDiffPlan(localManifest, remoteManifest, true);
					executeInstall(fullPlan, remoteManifest, state);
				});
				const okBtn = makeActionBtn("关闭", "primary");
				okBtn.addEventListener("click", modal.close);
				modal.footer.appendChild(forceBtn);
				modal.footer.appendChild(okBtn);
				return;
			}

			const modeBadge =
				plan.mode === "full"
					? `<span style="position:static;padding:2px 7px;border-radius:3px;background:${THEME.seal};color:#fff8f0;font-size:11px;font-weight:bold;">首次完整同步</span>`
					: `<span style="position:static;padding:2px 7px;border-radius:3px;background:${THEME.teal};color:#fbf8f1;font-size:11px;font-weight:bold;">增量差异更新</span>`;

			modal.body.innerHTML =
				devBannerHtml +
				`<div style="position:static;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:10px 12px;border-radius:7px;background:${THEME.cardBg};border:1px solid ${THEME.cardBorder};">` +
				`<div style="position:static;"><div style="position:static;font-size:11px;color:${THEME.muted};">本地版本</div><div style="position:static;font-size:12px;font-weight:bold;color:${THEME.ink};margin-top:2px;">${esc(localTime)}</div></div>` +
				`<span style="position:static;font-size:16px;color:${THEME.teal};font-weight:bold;">→</span>` +
				`<div style="position:static;text-align:right;"><div style="position:static;font-size:11px;color:${THEME.muted};">远端最新</div><div style="position:static;font-size:12px;font-weight:bold;color:${THEME.teal};margin-top:2px;">${esc(plan.remoteTime)}</div></div>` +
				`</div>` +
				`<div style="position:static;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-top:10px;padding:8px 10px;border-radius:6px;background:rgba(28,45,45,0.04);font-size:12px;">` +
				`<span style="position:static;">${modeBadge}</span>` +
				`<span style="position:static;color:${THEME.ink};">同步 <b style="position:static;color:${THEME.seal};">${plan.needDownload.length}</b> 项（约 <b>${fmtSize(plan.totalBytes)}</b>）${plan.deleteList.length ? ` · 清理 <b>${plan.deleteList.length}</b> 项` : ""}</span>` +
				`</div>` +
				buildFilesPreviewHtml(plan);

			modal.footer.innerHTML = "";
			const laterBtn = makeActionBtn("暂不更新", "secondary");
			laterBtn.addEventListener("click", modal.close);
			const startBtn = makeActionBtn("立即开始更新", "primary");
			startBtn.addEventListener("click", () => executeInstall(plan, remoteManifest, state));
			modal.footer.appendChild(laterBtn);
			modal.footer.appendChild(startBtn);
		} catch (err) {
			if (mySeq !== checkSeq || !document.getElementById(OVERLAY_ID)) return;
			modal.setStep(1, "error");
			modal.body.innerHTML =
				`<div style="position:static;padding:12px;border-radius:7px;background:${THEME.sealSoft};border:1px solid rgba(182,59,46,0.34);">` +
				`<div style="position:static;font-weight:bold;color:${THEME.seal};margin-bottom:4px;">连接「${esc(activeSource.label)}」失败</div>` +
				`<div style="position:static;font-size:12px;color:${THEME.ink};white-space:pre-wrap;">${esc(err.message)}</div>` +
				`</div>` +
				`<div style="position:static;margin-top:8px;font-size:11px;color:${THEME.muted};">请点击上方其它镜像源直接切换重检。</div>`;

			modal.footer.innerHTML = "";
			const closeBtn = makeActionBtn("关闭", "secondary");
			closeBtn.addEventListener("click", modal.close);
			const nextIdx = (SOURCES.findIndex((s) => s.name === activeSource.name) + 1) % SOURCES.length;
			const nextSrc = SOURCES[nextIdx];
			const switchBtn = makeActionBtn(`改用 ${nextSrc.label}`, "seal");
			switchBtn.addEventListener("click", () => {
				activeSource = nextSrc;
				saveSource(nextSrc);
				renderSources();
				runCheck();
			});
			modal.footer.appendChild(closeBtn);
			modal.footer.appendChild(switchBtn);
		}
	};

	renderSources();
	await runCheck(true);
}

/**
 * 兼容旧入口调用
 */
export async function runExtensionUpdate() {
	return openExtensionUpdater();
}

/**
 * 进游戏后台静默检测更新：仅当存在有效远端新版且未被忽略时，弹出宣纸青黛风提醒卡片
 */
export async function autoCheckExtensionUpdate() {
	if (typeof window === "undefined" || autoCheckedOnce) return;
	autoCheckedOnce = true;
	if (lib.config?.[`extension_${EXT_NAME}_${AUTO_UPDATE_CFG}`] === false) return;
	if (document.getElementById(OVERLAY_ID)) return;

	try {
		// 本地 Git 开发仓库默认静默跳过进游戏自动弹窗，避免误覆盖未提交修改
		if (await isLocalGitRepo()) return;
		const { manifest: localManifest, info: localInfo } = await readLocalBaseline();
		const localTime = localManifest?.lastEditTime || localInfo?.lastEditTime;
		if (!localTime) return;

		const preferred = getSavedSource();
		const order = [preferred, ...SOURCES.filter((s) => s !== preferred)];
		let usedSource = null;
		let remoteManifest = null;
		for (const candidate of order) {
			try {
				await probeSource(candidate);
				remoteManifest = await fetchRemoteManifest(candidate);
				usedSource = candidate;
				break;
			} catch {}
		}
		if (!usedSource || !remoteManifest) return;

		const plan = computeDiffPlan(localManifest, remoteManifest, false);
		if (plan.mode === "same" || (!plan.needDownload.length && !plan.deleteList.length)) return;
		if (lib.config?.[IGNORED_KEY] === plan.remoteTime) return;
		if (document.getElementById(OVERLAY_ID)) return;

		const modal = createHandscrollModal({ subtitle: "发现新版本" });
		modal.sourceBar.style.display = "none";
		modal.setStep(1, "done");
		modal.body.innerHTML =
			`<div style="position:static;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:10px 12px;border-radius:7px;background:${THEME.cardBg};border:1px solid ${THEME.cardBorder};">` +
			`<div style="position:static;"><div style="position:static;font-size:11px;color:${THEME.muted};">本地版本</div><div style="position:static;font-size:12px;font-weight:bold;margin-top:2px;">${esc(localTime)}</div></div>` +
			`<span style="position:static;font-size:16px;color:${THEME.teal};font-weight:bold;">→</span>` +
			`<div style="position:static;text-align:right;"><div style="position:static;font-size:11px;color:${THEME.muted};">远端最新</div><div style="position:static;font-size:12px;font-weight:bold;color:${THEME.teal};margin-top:2px;">${esc(plan.remoteTime)}</div></div>` +
			`</div>` +
			`<div style="position:static;margin-top:10px;font-size:12px;color:${THEME.ink};">检测到可同步变更 <b style="position:static;color:${THEME.seal};">${plan.needDownload.length}</b> 项（约 <b>${fmtSize(plan.totalBytes)}</b>） · 源：${esc(usedSource.label)}</div>` +
			buildFilesPreviewHtml(plan);

		const ignoreBtn = makeActionBtn("忽略此版", "secondary");
		ignoreBtn.addEventListener("click", () => {
			if (typeof game.saveConfig === "function") {
				game.saveConfig(IGNORED_KEY, plan.remoteTime);
			}
			modal.close();
		});
		const laterBtn = makeActionBtn("稍后再说", "secondary");
		laterBtn.addEventListener("click", modal.close);
		const goBtn = makeActionBtn("前往更新", "primary");
		goBtn.addEventListener("click", () => {
			saveSource(usedSource);
			modal.close();
			openExtensionUpdater();
		});

		modal.footer.appendChild(ignoreBtn);
		modal.footer.appendChild(laterBtn);
		modal.footer.appendChild(goBtn);
	} catch {}
}
