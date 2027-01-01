"""Perintah /carifile, /proses, /buka, /jenis. Kerja beratnya di modul Rust iris_rs.

by: KangJiho
"""
import os
import re
import subprocess
from pathlib import Path

try:
    import iris_rs
    if not hasattr(iris_rs, "find_files"):  # belum di-build ulang, atau folder iris_rs/ terbaca sebagai paket kosong
        iris_rs = None
except ImportError:
    iris_rs = None

CMD_RE = re.compile(r"^/(carifile|proses|buka|jenis)(?:\s+(.*))?$", re.I | re.S)


_store: dict[str, str] = {}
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


def run(cmd: str, arg: str) -> str:
    cmd, arg = cmd.lower(), arg.strip().strip('"')
    if cmd == "buka":
        apps = _apps()
        hit = [n for n in apps if n.casefold() == arg.casefold()] or [n for n in apps if arg and arg.casefold() in n.casefold()]
        if len(hit) != 1:
            return ("Pilih salah satu: " + ", ".join(sorted(hit)[:10])) if hit else "Aplikasi tidak ketemu. Pakai: /buka <nama aplikasi>"
        os.startfile(apps[hit[0]])  # noqa: S606 - hanya isi Start Menu
        return f"Membuka {hit[0]}."
    if iris_rs is None:
        return "Modul Rust belum di-build ulang (iris_rs)."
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
