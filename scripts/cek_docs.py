#!/usr/bin/env python3
"""Pemeriksa tautan dokumentasi (by: KangJiho). Hanya stdlib. Jalankan dari akar repo: python scripts/cek_docs.py [--strict]

Memeriksa README.md dan docs/*.md:
  1. tautan relatif ke berkas atau folder yang tidak ada,
  2. tautan ke judul bagian (#anchor), di berkas yang sama maupun berkas lain, yang tidak ada,
  3. gambar relatif (![..](..)) dan <img src="..."> yang berkasnya tidak ada.
Tautan http(s), mailto, dan tautan di dalam blok kode tidak diperiksa. Kode keluar 1 bila ada temuan (selalu 0 tanpa --strict bila hanya peringatan jangkar).
"""
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = [ROOT / "README.md"] + sorted((ROOT / "docs").glob("*.md"))
FENCE = re.compile(r"^(```|~~~)")
LINK = re.compile(r"(?<!\!)\[[^\]\n]*\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
IMG = re.compile(r"!\[[^\]\n]*\]\(([^)\s]+)")
HTML_SRC = re.compile(r"""<(?:img|source)[^>]*\ssrc=["']([^"']+)["']""", re.I)
HTML_HREF = re.compile(r"""<a[^>]*\shref=["']([^"']+)["']""", re.I)
HTML_ID = re.compile(r"""<[a-z0-9]+[^>]*\s(?:id|name)=["']([^"']+)["']""", re.I)
HEADING = re.compile(r"^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$")


def slug(text):
    """Jangkar ala GitHub: huruf kecil, buang tanda baca (huruf Unicode, angka, spasi, '-' dan '_' dipertahankan), spasi jadi '-'."""
    t = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", text)   # tautan: ambil teksnya
    t = re.sub(r"<[^>]+>", "", html.unescape(t))
    t = t.replace("`", "").replace("*", "").strip().lower()
    t = re.sub(r"[^\w\- ]", "", t, flags=re.UNICODE)
    return t.replace(" ", "-")


def scan(path):
    """-> (daftar tautan [(baris, target)], himpunan jangkar). Blok kode dilewati."""
    links, anchors, seen = [], set(), {}
    infence = incomment = False
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if FENCE.match(line.strip()):
            infence = not infence
            continue
        if infence:
            continue
        if incomment:   # komentar HTML (mis. tempat demo.gif yang belum aktif) tidak ditampilkan, jadi tidak diperiksa
            if "-->" in line:
                incomment, line = False, line.split("-->", 1)[1]
            else:
                continue
        line = re.sub(r"<!--.*?-->", "", line)
        if "<!--" in line:
            incomment, line = True, line.split("<!--", 1)[0]
        m = HEADING.match(line)
        if m:
            s = slug(m.group(2))
            k = seen.get(s, 0)
            seen[s] = k + 1
            anchors.add(s if k == 0 else f"{s}-{k}")
        anchors.update(HTML_ID.findall(line))
        body = re.sub(r"`[^`\n]*`", "", line)   # kode sebaris tidak berisi tautan sungguhan
        for rx in (LINK, IMG, HTML_SRC, HTML_HREF):
            for t in rx.findall(body):
                links.append((n, html.unescape(t)))
    return links, anchors


def main():
    strict = "--strict" in sys.argv
    info = {p: scan(p) for p in FILES}
    errors, warns = [], []
    for p, (links, _) in info.items():
        rel = p.relative_to(ROOT).as_posix()
        for n, target in links:
            if re.match(r"^[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("//"):
                continue   # http, https, mailto, data, dst.
            path_part, _, frag = target.partition("#")
            dest = p if not path_part else (p.parent / path_part).resolve()
            if path_part and not dest.exists():
                errors.append(f"{rel}:{n}: berkas tidak ada: {target}")
                continue
            if frag and dest.suffix.lower() == ".md":
                if dest not in info:
                    info[dest] = scan(dest)
                if frag.lower() not in {a.lower() for a in info[dest][1]}:
                    warns.append(f"{rel}:{n}: jangkar tidak ada: {target}")
    for e in errors:
        print("GALAT   ", e)
    for w in warns:
        print("PERINGATAN", w)
    print(f"{len(FILES)} berkas diperiksa: {len(errors)} galat, {len(warns)} peringatan jangkar")
    return 1 if errors or (strict and warns) else 0


if __name__ == "__main__":
    sys.exit(main())
