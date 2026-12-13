"""Ghép 100 người làm mẫu thành một ảnh cho màn Hồ sơ (10 cột, theo đúng thứ tự public/labels.json).
Chạy lại khi thêm, bớt hoặc đổi thứ tự từ: python -X utf8 scripts/make_faces.py"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
COLS, CELL = 10, 96
words = json.loads((ROOT / "public/labels.json").read_text(encoding="utf-8"))
rows = -(-len(words) // COLS)
out = Image.new("RGB", (COLS * CELL, rows * CELL), "#e9eefa")
for i, w in enumerate(words):
    im = Image.open(ROOT / f"public/samples/thumbs/{w}.jpg").convert("RGB")
    s = im.width
    im = im.crop((int(s * .14), int(s * .04), int(s * .86), int(s * .76)))  # bỏ rìa tường, giữ mặt và tay
    out.paste(im.resize((CELL, CELL), Image.LANCZOS), (i % COLS * CELL, i // COLS * CELL))
out.save(ROOT / "public/img/faces.webp", quality=72, method=6)
print(len(words), "người", out.size)
