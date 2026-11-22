/**
 * 群友设计扩展在线更新模块
 *
 * 架构：
 *  - 仓库端：tools/gen-manifest.mjs 由 GitHub Actions 在每次推送 main 后生成 file.json（文件路径+大小清单）
 *  - 客户端：镜像源探测 → 取清单比对差异 → 增量下载到 update_temp → 校验 → 备份旧文件 → 安装 → 失败回滚
 *
 * 下载源是 raw.githubusercontent.com 的加速镜像前缀，按国内可用性排序（2026-11 实测 ghfast.top 可用），
 * 运行时会自动逐个探测并记住上次成功的源；所有源都失败时，错误信息里列出每个源的具体失败原因。
 */
import { lib, game } from "noname";

const EXT_NAME = "群友设计";
const EXT_DIR = `extension/${EXT_NAME}`;
const REPO_RAW = "https://raw.githubusercontent.com/watcher145/qunyousheji/main";

const SOURCES = [
	{ name: "ghfast.top 加速", prefix: "https://ghfast.top/" },
	{ name: "gh-proxy.com 加速", prefix: "https://gh-proxy.com/" },
	{ name: "ghproxy.link 加速", prefix: "https://ghproxy.link/" },
	{ name: "GitHub 直连", prefix: "" },
];

const INFO_JSON = "info.json";
const FILE_JSON = "file.json";
const TEMP_DIR = `${EXT_DIR}/update_temp`;
const BACKUP_DIR = `${EXT_DIR}/update_backup`;
const SOURCE_KEY = `extension_${EXT_NAME}_update_source`;
const BTN_HTML = '<button type="button">检查扩展更新</button>';

// 本机/开发用文件：不从仓库下载，也不会被更新删除（更新程序自己的目录也不能动）
const SKIP_PREFIXES = ["tools/", ".git/", ".github/", ".ai-fix-backup/", ".vscode/", "node_modules/", "update_temp/", "update_backup/"];
const SKIP_FILES = new Set(["README.md", ".gitignore", ".gitattributes"]);

let running = false;

const esc = str => String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const isSkipPath = path => SKIP_FILES.has(path) || SKIP_PREFIXES.some(prefix => path.startsWith(prefix));
const fmtMB = bytes => `${(bytes / 1048576).toFixed(1)}MB`;
const encodePath = path => path.split("/").map(encodeURIComponent).join("/");

// 把按钮所在配置项渲染成「按钮 + 旁边百分比/状态文字」
function setBusy(root, text, pctText) {
	root.innerHTML = `<button type="button" disabled>${esc(text)}</button>` + (pctText == null ? "" : `<span style="margin-left:8px;font-weight:bold;">${esc(pctText)}</span>`);
}

// 带超时的 fetch + 流式读取；connectTimeout 限制建立连接，idleTimeout 限制两次数据之间的最大间隔
async function fetchStream(url, { connectTimeout = 12000, idleTimeout = 20000, onChunk } = {}) {
	// phase 用于区分超时发生在建连阶段还是传输阶段，失败原因要具体到这一步
	let phase = "连接";
	const controller = new AbortController();
	let timer = setTimeout(() => controller.abort(), connectTimeout);
	const clearTimer = () => clearTimeout(timer);
	const reason = err => {
		if (controller.signal.aborted) return phase === "连接" ? "连接超时（服务器无响应）" : "下载中断（超过 20 秒没有收到新数据）";
		if (err instanceof TypeError) return "网络连接失败（域名无法解析或被拦截）";
		return err.message || String(err);
	};
	try {
		const res = await fetch(url, { signal: controller.signal, cache: "no-store" });
		phase = "读取";
		if (!res.ok) throw new Error(`HTTP ${res.status}（${res.status === 404 ? "文件不存在" : res.status === 403 ? "被下载源拒绝" : "下载源返回错误"}）`);
		if (!res.body) {
			const buffer = await res.arrayBuffer();
			return new Uint8Array(buffer);
		}
		const reader = res.body.getReader();
		const chunks = [];
		let received = 0;
		for (; ; ) {
			let chunk;
			try {
				chunk = await reader.read();
			} catch (err) {
				throw new Error(reason(err));
			}
			clearTimer();
			timer = setTimeout(() => controller.abort(), idleTimeout);
			if (chunk.done) break;
			received += chunk.value.byteLength;
			chunks.push(chunk.value);
			if (onChunk) onChunk(received);
		}
		let total = 0;
		for (const piece of chunks) total += piece.byteLength;
		const result = new Uint8Array(total);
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

// 远程文件 URL（镜像前缀 + raw 地址，带时间戳防缓存）
const remoteURL = (source, path) => `${source.prefix}${REPO_RAW}/${encodePath(path)}?t=${Date.now()}`;

// 下载单个文件；主源失败自动换下一个源重试，全部失败则汇总每个源的具体原因
async function downloadFile(path, onProgress, state) {
	const order = [state.source, ...SOURCES.filter(item => item !== state.source)];
	const errors = [];
	for (const candidate of order) {
		try {
			const data = await fetchStream(remoteURL(candidate, path), { onChunk: onProgress });
			if (!data.length) throw new Error("下载内容为空");
			if (candidate !== state.source) {
				state.source = candidate;
				game.saveConfig(SOURCE_KEY, candidate.name);
			}
			return data;
		} catch (err) {
			errors.push(`${candidate.name}：${err.message}`);
		}
	}
	throw new Error(`「${path}」在所有下载源均失败：\n${errors.join("\n")}`);
}

// 探测可用下载源（用 info.json 当探针），全部失败时抛出带明细的错误
async function pickSource() {
	const preferred = lib.config[SOURCE_KEY];
	const order = preferred ? [...SOURCES.filter(item => item.name === preferred), ...SOURCES.filter(item => item.name !== preferred)] : SOURCES;
	const errors = [];
	for (const candidate of order) {
		try {
			const data = await fetchStream(remoteURL(candidate, INFO_JSON), { connectTimeout: 10000 });
			const info = JSON.parse(new TextDecoder().decode(data));
			if (!info || typeof info !== "object") throw new Error("info.json 内容无效");
			return { source: candidate, info };
		} catch (err) {
			if (err instanceof SyntaxError) err.message = "响应不是有效的 JSON（可能被拦截页替换）";
			errors.push(`${candidate.name}：${err.message}`);
		}
	}
	throw new Error(`所有下载源均无法访问：\n${errors.join("\n")}`);
}

async function readLocalManifest() {
	try {
		const text = await game.promises.readFileAsText(`${EXT_DIR}/${FILE_JSON}`);
		const manifest = JSON.parse(text);
		if (manifest && typeof manifest.lastEditTime === "string" && Array.isArray(manifest.files)) return manifest;
	} catch (err) { }
	return null;
}

// 递归列出 baseDir 下的相对路径（跳过 update_temp 等目录）；目录不存在时视为空
async function walkFiles(baseDir) {
	const result = [];
	const walk = async current => {
		let folders;
		let files;
		try {
			[folders, files] = await game.promises.getFileList(current);
		} catch (err) {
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

// readFile 返回经过 toExactArrayBuffer 的完整 ArrayBuffer，可直接交给 writeFile
const copyFile = async (fromPath, toPath) => {
	const data = await game.promises.readFile(fromPath);
	await game.promises.writeFile(data, "./", toPath);
};

/**
 * 在扩展设置页执行在线更新。
 * @param { HTMLElement } root 配置项渲染容器（onclick 里的 this），进度百分比会显示在按钮旁边
 */
export async function runExtensionUpdate(root) {
	if (running) return;
	running = true;
	// 阶段标记 + 回滚所需记录
	let stage = "准备";
	let state = { source: null };
	let needDownload = [];
	let existedSet = new Set();
	let backupCreated = false;
	let touched = false;
	try {
		// 一、选源（同时取到 info.json 用于展示）
		stage = "选择下载源";
		setBusy(root, "正在选择下载源…");
		const picked = await pickSource();
		state.source = picked.source;
		game.saveConfig(SOURCE_KEY, picked.source.name);

		// 二、取远程清单
		stage = "获取更新清单";
		setBusy(root, "获取更新清单…");
		let manifestData;
		try {
			manifestData = await fetchStream(remoteURL(state.source, FILE_JSON), { connectTimeout: 15000 });
		} catch (err) {
			if (/404/.test(err.message)) {
				throw new Error(`更新清单 ${FILE_JSON} 不存在：请确认改动已推送到 GitHub，且仓库的 GitHub Actions 已成功运行过一次（自动生成 file.json）。\n原始错误：${err.message}`);
			}
			throw err;
		}
		let manifest;
		try {
			manifest = JSON.parse(new TextDecoder().decode(manifestData));
		} catch (err) {
			throw new Error("更新清单不是有效 JSON（下载源可能返回了错误页）");
		}
		if (!manifest || typeof manifest.lastEditTime !== "string" || !Array.isArray(manifest.files)) {
			throw new Error("更新清单格式不正确（缺少 lastEditTime 或 files）");
		}
		const remoteTime = manifest.lastEditTime;
		const manifestFiles = manifest.files.filter(item => !isSkipPath(item.path));
		const manifestMap = new Map(manifest.files.map(item => [item.path, item.size]));

		// 三、与本地清单比对，确定下载模式
		stage = "比对版本";
		const localManifest = await readLocalManifest();
		const localMap = new Map((localManifest ? localManifest.files : []).map(item => [item.path, item.size]));
		let mode;
		if (!localManifest) {
			mode = "full";
		} else if (localManifest.lastEditTime === remoteTime) {
			if (!confirm(`当前扩展已是最新版本（更新时间：${remoteTime}）。\n\n是否强制重新下载安装？`)) {
				root.innerHTML = BTN_HTML;
				return;
			}
			mode = "full";
		} else {
			mode = "diff";
		}
		needDownload = mode === "diff" ? manifestFiles.filter(item => localMap.get(item.path) !== item.size).map(item => item.path) : manifestFiles.map(item => item.path);
		if (!needDownload.includes(INFO_JSON)) needDownload.push(INFO_JSON);
		if (!needDownload.length) {
			root.innerHTML = BTN_HTML;
			alert("没有需要更新的文件。");
			return;
		}
		const totalBytes = needDownload.reduce((sum, path) => sum + (manifestMap.get(path) || 0), 0);
		const modeText = !localManifest
			? `首次使用在线更新，将完整下载扩展文件（${needDownload.length} 个，约 ${fmtMB(totalBytes)}）。`
			: mode === "diff"
				? `检测到仓库更新（${remoteTime}，本地：${localManifest.lastEditTime}）。\n将下载 ${needDownload.length} 个有变化的文件（约 ${fmtMB(totalBytes)}）。`
				: `将重新下载全部扩展文件（${needDownload.length} 个，约 ${fmtMB(totalBytes)}）。`;
		if (!confirm(`${modeText}\n\n更新完成后会自动重启游戏。\n当前使用的下载源：${state.source.name}。\n\n是否继续？`)) {
			root.innerHTML = BTN_HTML;
			return;
		}

		// 四、逐文件下载到 update_temp，按字节显示总进度百分比
		stage = "下载文件";
		await game.promises.removeDir(TEMP_DIR).catch(() => { });
		await game.promises.createDir(TEMP_DIR);
		let doneBytes = 0;
		for (let i = 0; i < needDownload.length; i++) {
			const path = needDownload[i];
			const data = await downloadFile(path, received => {
				const bytes = doneBytes + received;
				const pct = totalBytes ? Math.min(99, Math.floor(bytes / totalBytes * 100)) : null;
				setBusy(root, `下载更新 ${i + 1}/${needDownload.length}（${state.source.name}）`, pct == null ? fmtMB(bytes) : `${pct}%`);
			}, state);
			doneBytes += data.length;
			await game.promises.writeFile(data.buffer, "./", `${TEMP_DIR}/${path}`);
		}

		// 五、校验临时目录
		stage = "校验下载内容";
		setBusy(root, "校验下载内容…");
		const tempInfo = JSON.parse(await game.promises.readFileAsText(`${TEMP_DIR}/${INFO_JSON}`));
		if (String(tempInfo.lastEditTime || "") !== remoteTime) throw new Error("info.json 校验不一致，下载内容与清单不匹配");
		await game.promises.readFile(`${TEMP_DIR}/extension.js`);

		// 六、备份将被覆盖/删除的现有文件
		stage = "备份旧文件";
		setBusy(root, "备份旧文件…");
		await game.promises.removeDir(BACKUP_DIR).catch(() => { });
		await game.promises.createDir(BACKUP_DIR);
		backupCreated = true;
		existedSet = new Set(await walkFiles(EXT_DIR));
		const deleteSet = new Set((localManifest ? localManifest.files : []).map(item => item.path).filter(path => !manifestMap.has(path) && !isSkipPath(path)));
		// info.json / file.json 也要备份，回滚后版本基线才不会错乱
		const toBackup = [...new Set([...needDownload, FILE_JSON, INFO_JSON, ...deleteSet])].filter(path => existedSet.has(path));
		for (const path of toBackup) {
			await copyFile(`${EXT_DIR}/${path}`, `${BACKUP_DIR}/${path}`);
		}

		// 七、安装：从临时目录复制到扩展目录，删除仓库已移除的文件
		stage = "安装新文件";
		for (let i = 0; i < needDownload.length; i++) {
			const path = needDownload[i];
			setBusy(root, `安装新文件 ${i + 1}/${needDownload.length}`, `${Math.floor((i + 1) / needDownload.length * 100)}%`);
			await copyFile(`${TEMP_DIR}/${path}`, `${EXT_DIR}/${path}`);
			touched = true;
		}
		// file.json 用清单原文写入，保证与远程清单完全一致
		await game.promises.writeFile(new TextEncoder().encode(JSON.stringify(manifest, null, "\t") + "\n").buffer, "./", `${EXT_DIR}/${FILE_JSON}`);
		for (const path of deleteSet) {
			if (!existedSet.has(path)) continue;
			await game.promises.removeFile(`${EXT_DIR}/${path}`).catch(() => { });
			touched = true;
		}

		// 八、清理并重启
		stage = "清理临时文件";
		setBusy(root, "清理临时文件…");
		await game.promises.removeDir(TEMP_DIR).catch(() => { });
		await game.promises.removeDir(BACKUP_DIR).catch(() => { });
		setBusy(root, "更新完成，正在重启…", "100%");
		await game.promises.alert(`扩展更新完成！\n\n当前版本更新时间：${remoteTime}\n使用的下载源：${state.source.name}\n\n即将重启游戏。`);
		game.reload();
	} catch (err) {
		console.error(`[${EXT_NAME} 更新] 阶段：${stage}`, err);
		// 已动过本地文件则尝试回滚：恢复备份 + 删除新装文件
		let rollbackMessage = "";
		if (touched && backupCreated) {
			stage = "回滚";
			try {
				setBusy(root, "更新失败，正在回滚…");
				const backupFiles = await walkFiles(BACKUP_DIR);
				for (const path of backupFiles) {
					await copyFile(`${BACKUP_DIR}/${path}`, `${EXT_DIR}/${path}`);
				}
				for (const path of [...needDownload, FILE_JSON]) {
					if (existedSet.has(path)) continue;
					await game.promises.removeFile(`${EXT_DIR}/${path}`).catch(() => { });
				}
				rollbackMessage = "已回滚到更新前的状态。";
			} catch (rollbackErr) {
				console.error(`[${EXT_NAME} 更新] 回滚失败`, rollbackErr);
				rollbackMessage = `回滚失败：${rollbackErr.message}\n备份目录 ${BACKUP_DIR} 已保留，可手动恢复。`;
			}
		}
		await game.promises.removeDir(TEMP_DIR).catch(() => { });
		if (!rollbackMessage.includes("保留")) await game.promises.removeDir(BACKUP_DIR).catch(() => { });
		root.innerHTML = BTN_HTML;
		const sourceText = state.source ? `\n\n使用的下载源：${state.source.name}` : "";
		alert(`【${EXT_NAME}】更新失败（阶段：${stage}）\n\n${err.message}${sourceText}\n\n${rollbackMessage}`);
	} finally {
		running = false;
	}
}
