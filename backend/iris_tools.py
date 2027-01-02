"""Perintah /carifile, /proses, /buka, /jenis. Kerja beratnya di modul Rust iris_rs.

by: KangJiho
"""
import hashlib
import os
import re
import subprocess
import time
from pathlib import Path

try:
    import iris_rs
    if not hasattr(iris_rs, "find_files"):  # belum di-build ulang, atau folder iris_rs/ terbaca sebagai paket kosong
        iris_rs = None
except ImportError:
    iris_rs = None

CMD_RE = re.compile(r"^/(carifile|proses|buka|jenis|besar|duplikat|port|hash|cariteks)(?:\s+(.*))?$", re.I | re.S)


_store: dict[str, str] = {}
# aplikasi bawaan Windows: tetap bisa dibuka walau daftar Start Menu gagal dibaca (daftar tetap, bukan path dari pengguna)
BUILTIN = {"notepad": "notepad.exe", "calculator": "calc.exe", "kalkulator": "calc.exe", "paint": "mspaint.exe", "explorer": "explorer.exe"}
NOISE = {"site-packages", ".platformio", ".venv", "venv", "dist-packages", "hermes-backup"}


def _store_apps() -> dict[str, str]:
    """Daftar Start Menu dari Windows, termasuk aplikasi Store (mis. Notepad). Disimpan setelah sekali baca."""
    if not _store:
        ps = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-StartApps | ForEach-Object { $_.Name + [char]9 + $_.AppID }"
        try:
            r = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, encoding="utf-8",
                               errors="replace", timeout=15, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            for line in r.stdout.splitlines():
                name, _, app_id = line.partition("\t")
                if name and app_id:
                    _store[name] = "shell:AppsFolder\\" + app_id
        except (OSError, subprocess.TimeoutExpired):
            pass
    return _store


def _apps() -> dict[str, str]:
    """Hanya isi Start Menu, jadi /buka tidak bisa menjalankan path sembarang."""
    out = dict(_store_apps())
    for env in ("APPDATA", "PROGRAMDATA"):
        root = Path(os.getenv(env) or "-") / "Microsoft/Windows/Start Menu/Programs"
        for p in root.rglob("*.lnk"):
            out[p.stem] = str(p)
    return out


def _size(n: float) -> str:
    return f"{n / 2**30:.1f} GB" if n >= 2**30 else f"{n / 2**20:.1f} MB"


def _files(root: str, end: float):
    """(path, ukuran) semua file di bawah root; tautan dan junction tidak diikuti."""
    stack = [root]
    while stack and time.monotonic() < end:
        try:
            with os.scandir(stack.pop()) as entries:
                for e in entries:
                    try:
                        st = e.stat(follow_symlinks=False)
                        if e.is_symlink() or getattr(st, "st_file_attributes", 0) & 0x400:
                            continue
                        if e.is_dir(follow_symlinks=False):
                            stack.append(e.path)
                        else:
                            yield e.path, st.st_size
                    except OSError:
                        continue
        except OSError:
            continue


def _sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while block := f.read(2**20):
            h.update(block)
    return h.hexdigest()


def _duplikat(root: str) -> str:
    end = time.monotonic() + 30
    by_size: dict[int, list[str]] = {}
    for path, size in _files(root, end):
        if size >= 2**20:
            by_size.setdefault(size, []).append(path)
    groups = []
    for size, paths in sorted(by_size.items(), key=lambda x: -x[0] * (len(x[1]) - 1)):
        if len(paths) < 2 or time.monotonic() >= end or len(groups) >= 5:
            continue
        seen: dict[str, list[str]] = {}
        for p in paths:
            try:
                seen.setdefault(_sha256(p), []).append(p)
            except OSError:
                continue
        groups += [(size, same) for same in seen.values() if len(same) > 1]
    rows = [f"{len(same)} salinan, {_size(size)} per file:\n    " + "\n    ".join(same[:4]) for size, same in groups]
    note = "\n(waktu habis, hasil belum lengkap)" if time.monotonic() >= end else ""
    return ("\n".join(rows) or "Tidak ada file kembar (di atas 1 MB).") + note


def _port(arg: str) -> str:
    if not (arg.isdigit() and 0 < int(arg) < 65536):
        return "Pakai: /port <nomor>, misalnya /port 8765"
    ps = (f"Get-NetTCPConnection -LocalPort {int(arg)} -State Listen -ErrorAction SilentlyContinue | "
          "ForEach-Object { $p = Get-Process -Id $_.OwningProcess; \"$($p.ProcessName) (PID $($p.Id)) di $($_.LocalAddress)\" }")
    r = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, encoding="utf-8",
                       errors="replace", timeout=15, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if r.stdout.strip():
        return f"Port {arg} dipakai:\n{r.stdout.strip()}"
    return f"Tidak ada proses yang mendengarkan di port {arg}."


def ringkas(cmd: str, out: str) -> tuple[str, str]:
    """(kalimat Jepang untuk VOICEVOX, padanan Indonesia) dari teks hasil run(); pola tak dikenal = kalimat umum."""
    cmd, lines = cmd.lower(), out.split("\n")

    def find(rx: str):
        return re.search(rx, out, re.M)

    if cmd == "proses" and (r := find(r"^RAM ([\d.]+) / ([\d.]+) GB")) and (t := find(r"^(.+?): ([\d,]+) MB \(")):
        pct = round(float(r[1]) / max(float(r[2]), 0.1) * 100)
        name, mb = t[1].removesuffix(".exe")[:40], t[2].replace(",", "")
        return (f"メモリは{pct}パーセント使用中。一番多いのは{name}で、{mb}メガバイトだよ。",
                f"RAM terpakai {pct}%. Paling besar {name}, {mb} MB.")
    if cmd == "carifile":
        if out.startswith("Tidak ketemu"):
            return "ファイルは見つからなかったよ。", "Filenya tidak ketemu."
        if t := find(r"^1\. (.+)$"):
            n = sum(1 for x in lines if re.match(r"\d+\. ", x))
            name = t[1][:60]
            return f"{n}件表示したよ。一番上は{name}だよ。", f"Kutampilkan {n} hasil. Teratas {name}."
    if cmd == "besar" and len(lines) > 1 and (t := re.match(r"([\d.]+) (GB|MB)  (.+)", lines[1])):
        unit = "ギガバイト" if t[2] == "GB" else "メガバイト"
        return (f"一番大きいのは{t[3][:40]}で、{t[1]}{unit}だよ。",
                f"Paling besar {t[3][:40]}, {t[1]} {t[2]}.")
    if cmd == "cariteks":
        if out.startswith("Tidak ketemu"):
            return "その言葉は見つからなかったよ。", "Teksnya tidak ketemu."
        if n := sum(1 for x in lines if re.search(r":\d+$", x) and not x.startswith(" ")):
            return f"{n}か所見つかったよ。", f"Ketemu di {n} tempat."
    if cmd == "jenis" and (t := find(r"^0x[0-9A-F]{8}  (.+)$")):
        return f"最初に見つかった形式は{t[1][:40]}だよ。", f"Format pertama yang dikenali: {t[1][:40]}."
    if cmd == "duplikat":
        if out.startswith("Tidak ada file kembar"):
            return "重複ファイルはなかったよ。", "Tidak ada file kembar."
        if n := sum(1 for x in lines if " salinan, " in x):
            return f"重複が{n}組見つかったよ。", f"Ketemu {n} kelompok file kembar."
    if cmd == "port":
        if t := find(r"^Port (\d+) dipakai:\n(.+?) \(PID"):
            return f"ポート{t[1]}は{t[2][:40]}が使ってるよ。", f"Port {t[1]} dipakai {t[2][:40]}."
        if t := find(r"^Tidak ada proses yang mendengarkan di port (\d+)"):
            return f"ポート{t[1]}は使われていないよ。", f"Port {t[1]} tidak dipakai."
    if cmd == "hash" and out.startswith("SHA256 "):
        if "TIDAK cocok" in out:
            return "ハッシュは一致しないよ。", "Hash-nya TIDAK cocok."
        if "Cocok." in out:
            return "ハッシュは一致したよ。", "Hash-nya cocok."
        return "ハッシュを計算したよ。", "Hash sudah dihitung."
    if cmd == "buka" and (t := find(r"^Membuka (.+)\.$")):
        return f"{t[1][:40]}を開くね。", f"Membuka {t[1][:40]}."
    return "詳しくはチャットを見てね。", "Detailnya ada di chat ya."


def bacakan(cmd: str, out: str) -> list[tuple[str, str]]:
    """Seluruh daftar hasil sebagai (Jepang, Indonesia), tiga item per potongan; selain daftar = satu kalimat dari ringkas()."""
    cmd = cmd.lower()
    head, items = ("", ""), []
    if cmd == "proses" and (r := re.search(r"^RAM ([\d.]+) / ([\d.]+) GB", out)):
        pct = round(float(r[1]) / max(float(r[2]), 0.1) * 100)
        head = (f"メモリは{pct}パーセント使用中。", f"RAM terpakai {pct}%.")
        for name, mb in re.findall(r"^(.+?): ([\d,]+) MB \(", out, re.M):
            name, mb = name.removesuffix(".exe")[:40], mb.replace(",", "")
            items.append((f"{name}、{mb}メガバイト。", f"{name} {mb} MB"))
    elif cmd == "carifile":
        items = [(f"{name[:60]}。", name[:60]) for name in re.findall(r"^\d+\. (.+)$", out, re.M)]
        head = (f"{len(items)}件表示するね。", f"Ada {len(items)} hasil.")
    elif cmd == "besar":
        units = {"GB": "ギガバイト", "MB": "メガバイト"}
        items = [(f"{name[:40]}、{n}{units[u]}。", f"{name[:40]} {n} {u}")
                 for n, u, name in re.findall(r"^([\d.]+) (GB|MB)  (.+)$", out, re.M)]
        head = ("大きい順に言うね。", "Dari yang paling besar.")
    if not items:
        return [ringkas(cmd, out)]
    parts = []
    for i in range(0, len(items), 3):
        jp, idn = "".join(x[0] for x in items[i:i + 3]), ", ".join(x[1] for x in items[i:i + 3]) + "."
        parts.append((head[0] + jp, f"{head[1]} {idn}") if i == 0 else (jp, idn))
    return parts


def run(cmd: str, arg: str) -> str:
    cmd, arg = cmd.lower(), arg.strip().strip('"')
    if cmd == "buka":
        if arg.casefold() in BUILTIN:
            os.startfile(BUILTIN[arg.casefold()])  # noqa: S606 - daftar tetap
            return f"Membuka {arg}."
        apps = _apps()
        hit = [n for n in apps if n.casefold() == arg.casefold()] or [n for n in apps if arg and arg.casefold() in n.casefold()]
        if len(hit) != 1:
            return ("Pilih salah satu: " + ", ".join(sorted(hit)[:10])) if hit else "Aplikasi tidak ketemu. Pakai: /buka <nama aplikasi>"
        os.startfile(apps[hit[0]])  # noqa: S606 - hanya isi Start Menu
        return f"Membuka {hit[0]}."
    if cmd == "port":
        return _port(arg)
    if cmd == "duplikat":
        root = arg or os.getenv("IRIS_SEARCH_ROOT", "").strip() or str(Path.home())
        if not os.path.isdir(root):
            return "Folder tidak ditemukan."
        return _duplikat(root)
    if cmd == "hash":
        m = re.match(r'^(.*?)"?(?:\s+([0-9a-fA-F]{64}))?$', arg)
        path, want = m.group(1).strip(), m.group(2)
        if not os.path.isfile(path):
            return "Pakai: /hash <path file> [sha256 pembanding]"
        got = _sha256(path)
        verdict = "" if not want else ("\nCocok." if got == want.lower() else "\nTIDAK cocok.")
        return f"SHA256 {got}{verdict}"
    if iris_rs is None:
        return "Modul Rust belum di-build ulang (iris_rs)."
    if cmd in ("besar", "cariteks") and not hasattr(iris_rs, "grep_files"):
        return "Modul Rust belum di-build ulang (iris_rs)."
    if cmd == "besar":
        root = arg or os.getenv("IRIS_SEARCH_ROOT", "").strip() or str(Path.home())
        if not os.path.isdir(root):
            return "Folder tidak ditemukan."
        items, cut = iris_rs.dir_sizes(root, 20.0)
        rows = [f"{_size(v)}  {k}" for k, v in items] or ["Folder kosong atau tidak bisa dibaca."]
        if cut:
            rows.append("(belum selesai dihitung dalam 20 detik, angkanya sebagian)")
        return "\n".join([f"Paling besar di {root}:", *rows])
    if cmd == "cariteks":
        text, _, folder = arg.partition(" di ")
        root = folder.strip().strip('"') or os.getenv("IRIS_SEARCH_ROOT", "").strip() or str(Path.home())
        if not text or not os.path.isdir(root):
            return "Pakai: /cariteks <teks> [di <folder>]"
        found, cut = iris_rs.grep_files(root, text.strip(), 10, 10.0)
        rows = [f"{p}:{n}\n    {line}" for p, n, line in found] or ["Tidak ketemu."]
        if cut:
            rows.append("(hasil dipotong, persempit folder atau kata kuncinya)")
        return "\n".join(rows)
    if cmd == "proses":
        used, total, top = iris_rs.top_processes(8)
        rows = [f"{name}: {mem / 2**20:,.0f} MB ({count} proses)" for name, mem, count in top]
        return "\n".join([f"RAM {used / 2**30:.1f} / {total / 2**30:.1f} GB", *rows])
    if not arg:
        return f"Pakai: /{cmd} " + ("<nama file>" if cmd == "carifile" else "<path file>")
    if cmd == "carifile":
        root = os.getenv("IRIS_SEARCH_ROOT", "").strip() or str(Path.home())
        found, cut = iris_rs.find_files(root, arg, 500, 4.0)
        if not found:
            return "Tidak ketemu." + (" (waktu habis, pencarian belum selesai)" if cut else "")
        q = arg.casefold()

        def rank(p: str):
            path = Path(p)
            return (bool(NOISE.intersection(path.parts)), path.name.casefold() != q, len(path.parts), p.casefold())

        top = sorted(found, key=rank)[:8]
        rows = [f"{n}. {Path(p).name}\n    {Path(p).parent}" for n, p in enumerate(top, 1)]
        if cut or len(found) > len(top):
            rows.append("Masih ada hasil lain, perjelas kata kuncinya.")
        return "\n".join(rows)
    path = Path(arg)
    if not path.is_file():
        return "File tidak ditemukan."
    with path.open("rb") as f:
        data = f.read(64 * 2**20)
    hits = iris_rs.signatures(data, 20)
    return "\n".join(f"0x{off:08X}  {name}" for off, name in hits) or "Tidak ada format yang dikenali."
