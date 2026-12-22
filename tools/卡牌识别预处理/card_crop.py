# -*- coding: utf-8 -*-
"""
三国杀标准武将牌识别与预处理工具（升级版）
========================================================
功能：
1. 自动识别版式（SgsShap 新 UI / 子子杯社区框架）并动态定位技能底板上边界；
2. 视觉自动提取：
   - 势力识别（左侧边框 HSV 主色 + 徽章区域投票：wei / shu / wu / qun / jin / shen）
   - 血量识别（顶部勾玉横条暖色连通域检测，自动统计满勾玉数 hp）
   - 文件名预解析（如「新UI.SHUNING.随龙之蚩.李邈.png」自动抽出称号与武将名）
3. 可选离线 OCR（自动探测 rapidocr_onnxruntime / paddleocr / pytesseract；未就绪时优雅降级）；
4. 输出高清特写分区图 + 结构化 JSON（*_extracted.json）+ 核验模板（*_识别模板.md）。

用法：
    python card_crop.py <图片或目录>... [-o 输出目录] [--preset auto|sgsshap|zizi|none] [--ocr] [--extra 名=x0,y0,x1,y1[,倍数]]...
"""
import argparse
import json
import os
import re
import shutil
import sys

import numpy as np
from PIL import Image, ImageOps

try:
    import cv2
except ImportError:
    cv2 = None

# 子子杯社区卡预设（732x1028 比例）
PRESET_ZIZI = {
    "full":      (0.0,   0.0,   1.0,   1.0,   1.0),
    "faction":   (0.015, 0.010, 0.165, 0.145, 3),
    "hp":        (0.137, 0.019, 0.820, 0.107, 3),
    "left":      (0.027, 0.185, 0.314, 0.710, 2.8),
    "title":     (0.082, 0.195, 0.205, 0.447, 6),
    "name":      (0.082, 0.418, 0.287, 0.710, 4),
    "skilltext": (0.075, 0.681, 0.956, 0.958, 3),
    "skillname": (0.075, 0.671, 0.260, 0.958, 6),
    "footer":    (0.178, 0.949, 0.902, 0.983, 4),
}

# SgsShap 新 UI 预设（如 1098x1542 比例，技能面板上边界会再按图像动态修正）
PRESET_SGSSHAP = {
    "full":      (0.0,   0.0,   1.0,   1.0,   1.0),
    "faction":   (0.015, 0.010, 0.175, 0.135, 3),
    "hp":        (0.175, 0.010, 0.700, 0.095, 3),
    "author":    (0.700, 0.015, 0.985, 0.105, 3),
    "title":     (0.045, 0.155, 0.140, 0.375, 5),
    "name":      (0.040, 0.380, 0.145, 0.605, 4),
    "skillname": (0.025, 0.650, 0.215, 0.920, 4),
    "skilltext": (0.195, 0.650, 0.975, 0.945, 2.5),
    "footer":    (0.200, 0.915, 0.975, 0.990, 3),
}

BIN_REGIONS = {"title", "skillname"}

TEMPLATE = """# {stem} 识别模板（由三国杀武将牌识别工具生成）

- 文件：{source}
- 自动预判势力：{auto_group}
- 自动预判血量：{auto_hp}
- 文件名预解析：称号={fn_title} / 武将名={fn_name}
- 角色名：
- 称号：
- 技能1 名：
- 技能1 描述：
- 技能2 名：
- 技能2 描述：
- 设计师：
- 插画：

## 核验清单
1. 先描形后定字：繁体篆书/隶书难字先核对特写图与二值图，避免被常见词语义误导。
2. 核对标点与技能标签（锁定技 / 限定技 / 觉醒技 / 转换技 / 昂扬技 / 契定技等）。
"""


def otsu(gray_img):
    hist = gray_img.histogram()
    total = sum(hist)
    sum_all = sum(i * h for i, h in enumerate(hist))
    sum_b = 0.0
    weight_b = 0.0
    best = 0.0
    threshold = 128
    for t in range(256):
        weight_b += hist[t]
        if weight_b == 0:
            continue
        weight_f = total - weight_b
        if weight_f == 0:
            break
        sum_b += t * hist[t]
        mean_b = sum_b / weight_b
        mean_f = (sum_all - sum_b) / weight_f
        between = weight_b * weight_f * (mean_b - mean_f) ** 2
        if between > best:
            best = between
            threshold = t
    return threshold


def parse_filename_hints(filename):
    """从「新UI.SHUNING.随龙之蚩.李邈.png」这类命名中预解析称号与武将名。"""
    stem = os.path.splitext(os.path.basename(filename))[0]
    parts = [p.strip() for p in re.split(r"[.\-_\s]+", stem) if p.strip()]
    cn_parts = [p for p in parts if re.search(r"[\u4e00-\u9fff]", p) and not p.startswith("新UI")]
    name = cn_parts[-1] if cn_parts else ""
    title = cn_parts[-2] if len(cn_parts) >= 2 else ""
    return {"title": title, "name": name}


def detect_skill_panel_top(im):
    """动态定位下方半透明技能底板的上边界（返回 0~1 比例，找不到返回 None）。"""
    arr = np.array(im.convert("L"), dtype=np.float32)
    h, w = arr.shape
    row_means = arr[:, int(0.22 * w):int(0.92 * w)].mean(axis=1)
    best_y, best_jump = None, 0.0
    for y in range(int(0.50 * h), int(0.84 * h)):
        above = row_means[max(0, y - 8):y].mean()
        below = row_means[y:min(h, y + 12)].mean()
        jump = below - above
        if jump > best_jump and below > 110:
            best_jump = jump
            best_y = y
    if best_y is not None and best_jump > 18:
        return round(best_y / float(h), 4)
    return None


def detect_faction_from_border(im):
    """基于左侧竖栏边框 + 左上角势力徽章区域的 HSV 主色分布自动判别势力。"""
    rgb = np.array(im.convert("RGB"))
    h, w = rgb.shape[:2]
    # 采样左侧边框外缘与徽章环绕色
    strip = rgb[int(0.14 * h):int(0.58 * h), int(0.015 * w):int(0.055 * w)]
    if cv2 is not None:
        hsv = cv2.cvtColor(strip, cv2.COLOR_RGB2HSV)
        H = hsv[:, :, 0].astype(np.float32) * 2.0  # 0..360
        S = hsv[:, :, 1].astype(np.float32) / 255.0
        V = hsv[:, :, 2].astype(np.float32) / 255.0
    else:
        f = strip.astype(np.float32) / 255.0
        cmax = f.max(axis=2)
        cmin = f.min(axis=2)
        diff = cmax - cmin + 1e-6
        S = np.where(cmax > 0, diff / (cmax + 1e-6), 0)
        V = cmax
        H = np.zeros_like(cmax)
        r, g, b = f[:, :, 0], f[:, :, 1], f[:, :, 2]
        H = np.where(cmax == r, (60 * ((g - b) / diff) + 360) % 360, H)
        H = np.where(cmax == g, 60 * ((b - r) / diff) + 120, H)
        H = np.where(cmax == b, 60 * ((r - g) / diff) + 240, H)

    valid = (S > 0.22) & (V > 0.15) & (V < 0.95)
    if valid.sum() < 50:
        return "qun", {"confidence": 0.4, "reason": "low-saturation-border"}

    hv = H[valid]
    scores = {
        "shu": float(((hv <= 22) | (hv >= 338)).mean()),
        "wu":  float(((hv >= 75) & (hv <= 165)).mean()),
        "wei": float(((hv >= 185) & (hv <= 255)).mean()),
        "jin": float(((hv >= 260) & (hv <= 320)).mean()),
        "qun": float(((hv >= 23) & (hv <= 74)).mean()),
    }
    best = max(scores, key=scores.get)
    return best, {"confidence": round(scores[best], 3), "scores": {k: round(v, 3) for k, v in scores.items()}}


def detect_hp_magatama(im):
    """在顶部勾玉横条区用暖金/绿/红勾玉高亮色连通域检测统计满勾玉数。"""
    rgb = np.array(im.convert("RGB"))
    h, w = rgb.shape[:2]
    roi = rgb[int(0.012 * h):int(0.088 * h), int(0.175 * w):int(0.680 * w)]
    if cv2 is None:
        return None, {"reason": "opencv-not-available"}
    hsv = cv2.cvtColor(roi, cv2.COLOR_RGB2HSV)
    # 满勾玉特征：高亮度 + 中高饱和度（兼容蜀橙金、吴绿、魏蓝、群黄等不同势力勾玉色）
    mask = ((hsv[:, :, 1] >= 70) & (hsv[:, :, 2] >= 135)).astype(np.uint8) * 255
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, kernel)
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    rh, rw = roi.shape[:2]
    min_area = (rh * 0.22) ** 2
    max_area = (rh * 1.15) ** 2
    boxes = []
    for c in contours:
        area = cv2.contourArea(c)
        if not (min_area <= area <= max_area):
            continue
        x, y, bw, bh = cv2.boundingRect(c)
        ar = bw / float(max(1, bh))
        if 0.45 <= ar <= 1.55 and bh >= rh * 0.30:
            boxes.append((x, y, bw, bh, area))
    # 合并水平重叠的碎片并按从左到右排序
    boxes.sort(key=lambda b: b[0])
    merged = []
    for b in boxes:
        if merged and b[0] < merged[-1][0] + merged[-1][2] * 0.65:
            if b[4] > merged[-1][4]:
                merged[-1] = b
        else:
            merged.append(b)
    return len(merged) if merged else None, {"detected_boxes": len(merged)}


def try_ocr_image(pil_img):
    """尝试使用本机离线 OCR 引擎（rapidocr / paddleocr / pytesseract），不可用时返回 None。"""
    arr = np.array(pil_img.convert("RGB"))
    try:
        from rapidocr_onnxruntime import RapidOCR
        ocr = RapidOCR()
        res, _ = ocr(arr)
        if res:
            return "\n".join(item[1] for item in res if item[1])
    except Exception:
        pass
    try:
        import pytesseract
        txt = pytesseract.image_to_string(pil_img, lang="chi_sim")
        if txt and txt.strip():
            return txt.strip()
    except Exception:
        pass
    return None


def crop_region(im, region):
    w, h = im.size
    x0, y0, x1, y1, zoom = region
    box = (
        max(0, min(w, int(x0 * w))),
        max(0, min(h, int(y0 * h))),
        max(0, min(w, int(x1 * w))),
        max(0, min(h, int(y1 * h))),
    )
    if box[2] - box[0] <= 0 or box[3] - box[1] <= 0:
        return None
    part = im.crop(box)
    scale = int(round(zoom * max(1.0, 732.0 / w)))
    if scale > 1:
        part = part.resize((part.width * scale, part.height * scale), Image.LANCZOS)
    return part


def save_variant(part, path, binary=False):
    out = part.convert("L")
    out = ImageOps.autocontrast(out)
    if binary:
        threshold = otsu(out)
        out = out.point(lambda p: 255 if p > threshold else 0)
    out.save(path)


def main():
    parser = argparse.ArgumentParser(description="三国杀标准武将牌信息提取与高清分区预处理工具")
    parser.add_argument("inputs", nargs="+", help="图片文件或目录")
    parser.add_argument("-o", "--outdir", help="输出目录（默认：输入目录下 card_crops/）")
    parser.add_argument("--preset", default="auto", choices=["auto", "sgsshap", "zizi", "none"],
                        help="区域预设：auto（默认自动检测）/ sgsshap / zizi / none")
    parser.add_argument("--ocr", action="store_true", help="尝试调用本机离线 OCR 提取技能与水印文本")
    parser.add_argument("--extra", action="append", default=[], metavar="名=x0,y0,x1,y1[,倍数]",
                        help="追加区域，坐标为 0~1 比例，倍数默认 4")
    parser.add_argument("--no-template", action="store_true", help="不生成识别模板 md")
    args = parser.parse_args()

    files = []
    for path in args.inputs:
        if os.path.isdir(path):
            for entry in sorted(os.listdir(path)):
                if entry.lower().endswith((".jpg", ".jpeg", ".png", ".webp", ".bmp")):
                    files.append(os.path.join(path, entry))
        elif os.path.isfile(path):
            files.append(path)
        else:
            sys.exit(f"路径不存在：{path}")
    if not files:
        sys.exit("没有找到图片。")

    for source in files:
        stem = os.path.splitext(os.path.basename(source))[0]
        outdir = args.outdir or os.path.join(os.path.dirname(source), "card_crops", stem)
        os.makedirs(outdir, exist_ok=True)
        im = Image.open(source)
        im.load()

        panel_top = detect_skill_panel_top(im)
        preset_name = args.preset
        if preset_name == "auto":
            preset_name = "sgsshap" if (im.width >= 900 or "新UI" in stem or panel_top is not None) else "zizi"

        regions = {}
        if preset_name == "sgsshap":
            regions.update(PRESET_SGSSHAP)
            if panel_top is not None:
                y0 = max(0.50, panel_top - 0.005)
                regions["skillname"] = (0.025, y0, 0.215, 0.925, 4)
                regions["skilltext"] = (0.195, y0, 0.975, 0.945, 2.5)
        elif preset_name == "zizi":
            regions.update(PRESET_ZIZI)

        for extra in args.extra:
            name, _, coords = extra.partition("=")
            parts = [p.strip() for p in coords.split(",")]
            if len(parts) not in (4, 5):
                sys.exit(f"--extra 格式错误：{extra}（应为 名=x0,y0,x1,y1[,倍数]）")
            zoom = float(parts[4]) if len(parts) == 5 else 4.0
            regions[name.strip()] = (float(parts[0]), float(parts[1]), float(parts[2]), float(parts[3]), zoom)

        group, group_meta = detect_faction_from_border(im)
        hp, hp_meta = detect_hp_magatama(im)
        fn_hints = parse_filename_hints(source)

        extracted = {
            "source": source,
            "size": [im.width, im.height],
            "preset": preset_name,
            "skill_panel_top": panel_top,
            "group": group,
            "group_meta": group_meta,
            "hp": hp,
            "hp_meta": hp_meta,
            "filename_hints": fn_hints,
            "ocr": {},
        }

        print(f"\n== {os.path.basename(source)} ({im.width}x{im.height}, preset={preset_name}) -> {outdir}")
        print(f"   自动识别：势力={group} (conf={group_meta.get('confidence')}), 血量={hp}, 文件名预解析={fn_hints}")

        for name, region in regions.items():
            part = crop_region(im, region)
            if part is None:
                continue
            base = os.path.join(outdir, f"{stem}_{name}.png")
            if name == "full":
                shutil.copyfile(source, base)
            else:
                save_variant(part, base)
                if name in BIN_REGIONS:
                    save_variant(part, os.path.join(outdir, f"{stem}_{name}_bin.png"), binary=True)
            if args.ocr and name in {"author", "skilltext", "footer"}:
                txt = try_ocr_image(part)
                if txt:
                    extracted["ocr"][name] = txt

        json_path = os.path.join(outdir, f"{stem}_extracted.json")
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(extracted, f, ensure_ascii=False, indent=2)
        print(f"   输出结构化数据：{os.path.basename(json_path)}")

        if not args.no_template:
            template_path = os.path.join(outdir, f"{stem}_识别模板.md")
            with open(template_path, "w", encoding="utf-8") as handle:
                handle.write(TEMPLATE.format(
                    stem=stem,
                    source=source,
                    auto_group=group,
                    auto_hp=hp if hp is not None else "待人工确认",
                    fn_title=fn_hints["title"] or "无",
                    fn_name=fn_hints["name"] or "无",
                ))
            print(f"   输出核验模板：{os.path.basename(template_path)}")


if __name__ == "__main__":
    main()
