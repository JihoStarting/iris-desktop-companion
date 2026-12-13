# by: KangJiho
"""Konversi format Dokumen & Spreadsheet: DOCX / DOC / PDF / TXT dan XLSX / XLS / CSV.

Dipakai server.py lewat pesan WebSocket `make_doc` dengan fmt "konversi" (/konversi). Modul ini hanya menerima BYTES (pemanggil yang memvalidasi path,
aturan lampiran yang sama dengan /pdf) dan TIDAK menyentuh jaringan. Mengembalikan iris_docs.Result.

Dependensi (semua opsional; tiap jalur memberi pesan jelas bila yang dibutuhkan belum ada):
  - python-docx   : baca .docx (-> txt / pdf)
  - pypdf         : baca teks PDF (-> txt / docx)
  - reportlab     : tulis PDF (txt / docx / xlsx / csv -> pdf)
  - openpyxl      : baca dan tulis .xlsx
  - xlrd          : baca .xls lama (alternatif: LibreOffice)
  - LibreOffice   : (soffice) membuka .doc / .xls / .rtf / .odt / .ods dan membuat PDF dengan tata letak asli. Bila ada, dipakai untuk
                    docx/xlsx -> pdf dan semua sumber format lama. Lokasi: IRIS_SOFFICE=path\\ke\\soffice.exe, atau otomatis dari PATH / Program Files (server di WSL: pasang LibreOffice versi Linux).

Peta konversi (sumber -> tujuan):
  docx : txt, pdf              doc : docx, pdf, txt   (butuh LibreOffice)
  pdf  : txt, docx             txt : docx, pdf
  xlsx : csv, txt, pdf         xls : xlsx, csv, txt, pdf (xlrd atau LibreOffice)
  csv  : xlsx, pdf, txt

Pengaturan .env (semua opsional):
  IRIS_CONV_MAX_ROWS=100000    baris maksimum per lembar yang dibaca
  IRIS_CONV_MAX_CELLS=2000000  sel maksimum per berkas
  IRIS_CONV_PDF_ROWS=3000      baris maksimum per lembar yang digambar ke PDF (PDF tabel raksasa tidak berguna dan lambat)
  IRIS_CONV_LO_TIMEOUT=120     detik batas LibreOffice
  IRIS_SOFFICE=                path soffice
  IRIS_CONV_FONT=              path file .ttf untuk PDF (agar huruf non-Latin ikut tercetak)
"""
from __future__ import annotations

import csv
import io
import os
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from xml.sax.saxutils import escape as _esc

from iris_docs import DocError, Result, MAX_BYTES, AUTHOR, _fmt_size, _package_docx, _runs, _xml_text, safe_name


def _env_int(name: str, default: int, lo: int, hi: int) -> int:
    try:
        return max(lo, min(hi, int(float(os.getenv(name, "") or default))))
    except (TypeError, ValueError, OverflowError):
        return default


MAX_ROWS = _env_int("IRIS_CONV_MAX_ROWS", 100000, 100, 1000000)
MAX_CELLS = _env_int("IRIS_CONV_MAX_CELLS", 2000000, 1000, 20000000)
PDF_ROWS = _env_int("IRIS_CONV_PDF_ROWS", 3000, 50, 50000)
LO_TIMEOUT = _env_int("IRIS_CONV_LO_TIMEOUT", 120, 10, 900)
MAX_UNZIPPED = 400 * 1024 * 1024   # batas isi zip .docx / .xlsx setelah dibuka (anti zip-bomb)
MAX_TEXT_CHARS = 20_000_000

DOC_EXTS = {".docx", ".doc", ".pdf", ".txt", ".xlsx", ".xls", ".csv", ".rtf", ".odt", ".ods"}
TARGETS = ("docx", "pdf", "txt", "xlsx", "csv")
_ALIASES = {"word": "docx", "excel": "xlsx", "text": "txt", "teks": "txt"}

# sumber -> tujuan yang tersedia (tanpa mempertimbangkan dependensi)
MATRIX = {
    ".docx": ("txt", "pdf"),
    ".doc": ("docx", "pdf", "txt"),
    ".rtf": ("docx", "pdf", "txt"),
    ".odt": ("docx", "pdf", "txt"),
    ".pdf": ("txt", "docx"),
    ".txt": ("docx", "pdf"),
    ".xlsx": ("csv", "txt", "pdf"),
    ".xls": ("xlsx", "csv", "txt", "pdf"),
    ".ods": ("xlsx", "csv", "txt", "pdf"),
    ".csv": ("xlsx", "pdf", "txt"),
}
LO_ONLY_SRC = {".doc", ".rtf", ".odt", ".ods"}   # tanpa LibreOffice tidak bisa dibuka


def norm_target(to) -> str:
    t = str(to or "").strip().lower().lstrip(".")
    t = _ALIASES.get(t, t)
    return t if t in TARGETS else ""


def supported_text() -> str:
    return "; ".join("%s -> %s" % (k.lstrip("."), ", ".join(v)) for k, v in MATRIX.items() if k in (".docx", ".doc", ".pdf", ".txt", ".xlsx", ".xls", ".csv"))


# ----------------------------------------------------------------------------
# LibreOffice (opsional)
# ----------------------------------------------------------------------------
_LO_CACHE: list = []


def find_soffice() -> str:
    if _LO_CACHE:
        return _LO_CACHE[0]
    found = ""
    envp = os.getenv("IRIS_SOFFICE", "").strip().strip('"')
    cands = [envp] if envp else []
    cands += [shutil.which("soffice") or "", shutil.which("libreoffice") or ""] + ([shutil.which("soffice.exe") or ""] if sys.platform == "win32" else [])
    # soffice.exe milik Windows tidak bisa membaca folder sementara Linux (server di WSL): hanya dicari bila server sendiri berjalan di Windows
    for base in ((os.environ.get("ProgramFiles", ""), os.environ.get("ProgramFiles(x86)", "")) if sys.platform == "win32" else ()):
        if base:
            cands.append(os.path.join(base, "LibreOffice", "program", "soffice.exe"))
    for c in cands:
        try:
            if c and os.path.isfile(c):
                found = c
                break
        except OSError:
            pass
    _LO_CACHE.append(found)
    return found


_LO_FILTER = {
    "pdf": "pdf",
    "docx": "docx:MS Word 2007 XML",
    "xlsx": "xlsx:Calc MS Excel 2007 XML",
    "txt": "txt:Text (encoded):UTF8",
    "csv": "csv:Text - txt - csv (StarCalc):44,34,76,1,,0,false,true,false,false,false,-1",   # UTF-8, semua lembar (-1) jadi berkas terpisah
}


def lo_convert(blob: bytes, src_ext: str, to: str, label: str = "") -> list:
    """Jalankan LibreOffice headless pada salinan sementara. Mengembalikan [(nama_keluaran, bytes)]. Profil terpisah, tanpa jaringan, ada batas waktu."""
    exe = find_soffice()
    if not exe:
        raise DocError("need_lo", "%s: format ini butuh LibreOffice (belum terpasang / tidak ditemukan). Pasang dari libreoffice.org, atau isi IRIS_SOFFICE=path\\soffice.exe di .env." % (label or "Berkas"))
    flt = _LO_FILTER.get(to)
    if not flt:
        raise DocError("bad_to", "Tujuan %s tidak didukung lewat LibreOffice." % to)
    with tempfile.TemporaryDirectory(prefix="iris_conv_") as td:
        src = os.path.join(td, "sumber" + src_ext)
        outd = os.path.join(td, "keluar")
        prof = os.path.join(td, "profil")
        os.makedirs(outd)
        with open(src, "wb") as f:
            f.write(blob)
        prof_url = "file:///" + prof.replace("\\", "/").lstrip("/")
        cmd = [exe, "--headless", "--norestore", "--nolockcheck", "--nodefault", "-env:UserInstallation=" + prof_url, "--convert-to", flt, "--outdir", outd, src]
        try:
            p = subprocess.run(cmd, capture_output=True, timeout=LO_TIMEOUT, creationflags=(0x08000000 if sys.platform == "win32" else 0))
        except subprocess.TimeoutExpired:
            raise DocError("lo_timeout", "%s: LibreOffice terlalu lama (lebih dari %d detik)." % (label or "Berkas", LO_TIMEOUT))
        except OSError as e:
            raise DocError("lo_fail", "LibreOffice tidak bisa dijalankan (%s)." % type(e).__name__)
        outs = []
        for n in sorted(os.listdir(outd)):
            fp = os.path.join(outd, n)
            if os.path.isfile(fp) and os.path.getsize(fp) > 0:
                with open(fp, "rb") as f:
                    outs.append((n, f.read()))
        if not outs:
            raise DocError("lo_fail", "%s: LibreOffice gagal mengubahnya%s." % (label or "Berkas", " (berkas rusak atau berkata sandi?)" if p.returncode == 0 else " (kode %d)" % p.returncode))
        return outs


# ----------------------------------------------------------------------------
# Pembantu umum
# ----------------------------------------------------------------------------
def _zip_guard(blob: bytes, label: str) -> None:
    """.docx / .xlsx = zip. Tolak bila ukuran setelah dibuka tidak masuk akal (zip-bomb) atau bukan zip."""
    try:
        with zipfile.ZipFile(io.BytesIO(blob)) as z:
            total = sum(i.file_size for i in z.infolist())
            if total > MAX_UNZIPPED:
                raise DocError("too_big", "%s: isinya setelah dibuka %d MB, terlalu besar." % (label or "Berkas", total >> 20))
    except zipfile.BadZipFile:
        raise DocError("bad_file", "%s: bukan berkas Office yang valid (rusak atau bukan jenis yang disebut ekstensinya)." % (label or "Berkas"))


_CTRL = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")


def _clean(s) -> str:
    return _CTRL.sub("", str(s))


def decode_text(blob: bytes) -> str:
    """Teks polos dari berkas: BOM UTF-8/16 dihormati; UTF-8 dulu, lalu cp1252 (berkas Windows lama)."""
    if blob[:3] == b"\xef\xbb\xbf":
        return blob[3:].decode("utf-8", "replace")
    if blob[:2] in (b"\xff\xfe", b"\xfe\xff"):
        return blob.decode("utf-16", "replace")
    try:
        return blob.decode("utf-8")
    except UnicodeDecodeError:
        return blob.decode("cp1252", "replace")


def _fmt_cell(v) -> str:
    if v is None:
        return ""
    if isinstance(v, bool):
        return "TRUE" if v else "FALSE"
    if isinstance(v, float):
        return ("%d" % v) if v == int(v) and abs(v) < 1e15 else format(v, ".15g")
    if hasattr(v, "isoformat"):
        try:
            if getattr(v, "hour", None) is not None and not (v.hour == v.minute == v.second == 0):
                return v.strftime("%Y-%m-%d %H:%M:%S")
            return v.strftime("%Y-%m-%d")
        except Exception:   # noqa: BLE001
            return str(v)
    return _clean(v)


# ----------------------------------------------------------------------------
# Baca: -> teks / tabel
# ----------------------------------------------------------------------------
def docx_blocks(blob: bytes, label: str = ""):
    """.docx -> [("p", teks, gaya) | ("t", [[sel,...],...])] urut seperti di dokumen."""
    _zip_guard(blob, label)
    try:
        import docx  # type: ignore
        from docx.table import Table  # type: ignore
        from docx.text.paragraph import Paragraph  # type: ignore
    except ImportError:
        raise DocError("need_docx", "Membaca .docx butuh python-docx. Jalankan: pip install python-docx")
    try:
        d = docx.Document(io.BytesIO(blob))
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_file", "%s: .docx tidak bisa dibaca (%s)." % (label or "Berkas", type(e).__name__))
    out, chars = [], 0
    for ch in d.element.body.iterchildren():
        tag = ch.tag.rsplit("}", 1)[-1]
        if tag == "p":
            p = Paragraph(ch, d)
            txt = _clean(p.text)
            sty = (p.style.name if p.style is not None else "") or ""
            out.append(("p", txt, sty))
            chars += len(txt)
        elif tag == "tbl":
            t = Table(ch, d)
            rows = []
            for r in t.rows:
                seen, cells = set(), []
                for c in r.cells:   # sel gabungan muncul berulang pada python-docx; ambil sekali
                    if id(c._tc) in seen:
                        continue
                    seen.add(id(c._tc))
                    cells.append(_clean(c.text).replace("\n", " ").strip())
                rows.append(cells)
            out.append(("t", rows))
            chars += sum(len(c) for r in rows for c in r)
        if chars > MAX_TEXT_CHARS:
            raise DocError("too_big", "%s: teksnya terlalu panjang." % (label or "Berkas"))
    return out


def blocks_to_text(blocks) -> str:
    lines = []
    for b in blocks:
        if b[0] == "p":
            lines.append(b[1])
        else:
            for r in b[1]:
                lines.append("\t".join(r))
            lines.append("")
    return "\n".join(lines).strip("\n") + "\n"


def pdf_text_pages(blob: bytes, label: str = ""):
    """PDF -> [teks per halaman]. PDF hasil pindai (tanpa lapisan teks) dilaporkan dengan petunjuk /ocr."""
    try:
        from pypdf import PdfReader  # type: ignore
    except ImportError:
        raise DocError("need_pypdf", "Membaca PDF butuh pypdf. Jalankan: pip install pypdf")
    try:
        r = PdfReader(io.BytesIO(blob))
        if r.is_encrypted:
            raise DocError("encrypted", "%s: PDF berkata sandi tidak bisa diproses." % (label or "PDF"))
        pages = []
        for pg in r.pages:
            try:
                pages.append(_clean(pg.extract_text() or "").strip())
            except Exception:   # noqa: BLE001
                pages.append("")
            if sum(len(x) for x in pages) > MAX_TEXT_CHARS:
                raise DocError("too_big", "%s: teksnya terlalu panjang." % (label or "PDF"))
    except DocError:
        raise
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_pdf", "%s: PDF tidak bisa dibaca (%s)." % (label or "PDF", type(e).__name__))
    if not pages:
        raise DocError("bad_pdf", "%s: PDF tidak punya halaman." % (label or "PDF"))
    if not any(pages):
        raise DocError("scanned", "%s: PDF ini tidak punya lapisan teks (hasil pindai / foto). Pakai /pdf2img lalu /ocr untuk membacanya." % (label or "PDF"))
    return pages


def read_sheets(blob: bytes, ext: str, label: str = "") -> list:
    """xlsx / xls / csv -> [(nama_lembar, [[nilai,...],...])]. Rumus dibaca sebagai NILAI TERSIMPAN (data_only), bukan rumusnya."""
    ext = ext.lower()
    if ext == ".csv":
        return [("Data", _read_csv(blob))]
    if ext == ".xlsx":
        _zip_guard(blob, label)
        try:
            import openpyxl  # type: ignore
        except ImportError:
            raise DocError("need_openpyxl", "Membaca .xlsx butuh openpyxl. Jalankan: pip install openpyxl")
        try:
            wb = openpyxl.load_workbook(io.BytesIO(blob), read_only=True, data_only=True)
        except Exception as e:   # noqa: BLE001
            raise DocError("bad_file", "%s: .xlsx tidak bisa dibaca (%s)." % (label or "Berkas", type(e).__name__))
        sheets, cells, empty_formula = [], 0, 0
        try:
            for ws in wb.worksheets:
                rows = []
                for row in ws.iter_rows(values_only=True):
                    if len(rows) >= MAX_ROWS:
                        break
                    vals = [_fmt_cell(v) for v in row]
                    cells += len(vals)
                    if cells > MAX_CELLS:
                        raise DocError("too_big", "%s: terlalu banyak sel (maks %d)." % (label or "Berkas", MAX_CELLS))
                    rows.append(vals)
                while rows and not any(rows[-1]):
                    rows.pop()
                width = 0
                for r in rows:   # buang kolom kosong di ujung kanan
                    for i in range(len(r) - 1, -1, -1):
                        if r[i]:
                            width = max(width, i + 1)
                            break
                sheets.append((_clean(ws.title) or "Lembar", [r[:width] + [""] * (width - len(r)) for r in rows]))
        finally:
            wb.close()
        return sheets
    if ext == ".xls":
        try:
            import xlrd  # type: ignore
        except ImportError:
            xlrd = None
        if xlrd is not None:
            try:
                wb = xlrd.open_workbook(file_contents=blob, on_demand=True)
                sheets = []
                for sh in wb.sheets():
                    rows = []
                    for ri in range(min(sh.nrows, MAX_ROWS)):
                        rows.append([_xls_cell(sh.cell(ri, ci), wb.datemode, xlrd) for ci in range(sh.ncols)])
                    sheets.append((_clean(sh.name) or "Lembar", rows))
                return sheets
            except Exception:   # noqa: BLE001
                pass   # jatuh ke LibreOffice
        if find_soffice():
            outs = lo_convert(blob, ".xls", "xlsx", label)
            return read_sheets(outs[0][1], ".xlsx", label)
        raise DocError("need_xlrd", "%s: membaca .xls lama butuh xlrd (pip install xlrd) atau LibreOffice." % (label or "Berkas"))
    raise DocError("bad_fmt", "Jenis spreadsheet tidak dikenal: %s" % ext)


def _xls_cell(c, datemode, xlrd):
    t = c.ctype
    if t in (xlrd.XL_CELL_EMPTY, xlrd.XL_CELL_BLANK):
        return ""
    if t == xlrd.XL_CELL_DATE:
        try:
            return _fmt_cell(xlrd.xldate.xldate_as_datetime(c.value, datemode))
        except Exception:   # noqa: BLE001
            return _fmt_cell(c.value)
    if t == xlrd.XL_CELL_BOOLEAN:
        return "TRUE" if c.value else "FALSE"
    if t == xlrd.XL_CELL_ERROR:
        return "#ERR"
    return _fmt_cell(c.value)


def _read_csv(blob: bytes) -> list:
    text = decode_text(blob)
    sample = text[:20000]
    try:
        dialect = csv.Sniffer().sniff(sample, delimiters=",;\t|")
    except csv.Error:
        first = sample.split("\n", 1)[0]
        delim = max(",;\t|", key=lambda d: first.count(d))
        dialect = csv.excel
        dialect.delimiter = delim if first.count(delim) else ","
    csv.field_size_limit(10_000_000)
    rows, cells = [], 0
    try:
        for r in csv.reader(io.StringIO(text), dialect):
            rows.append([_clean(c) for c in r])
            cells += len(r)
            if len(rows) > MAX_ROWS or cells > MAX_CELLS:
                raise DocError("too_big", "CSV terlalu besar (maks %d baris / %d sel)." % (MAX_ROWS, MAX_CELLS))
    except csv.Error as e:
        raise DocError("bad_file", "CSV tidak bisa dibaca (%s)." % e)
    while rows and not any(rows[-1]):
        rows.pop()
    return rows


# ----------------------------------------------------------------------------
# Tulis
# ----------------------------------------------------------------------------
_FONT_CACHE: dict = {}


def _font_names():
    """(reguler, tebal, unicode_penuh). Mencoba font TTF yang ada supaya huruf di luar Latin-1 ikut tercetak; cadangan = Helvetica (karakter lain jadi '?')."""
    if _FONT_CACHE:
        return _FONT_CACHE["v"]
    from reportlab.pdfbase import pdfmetrics  # type: ignore
    from reportlab.pdfbase.ttfonts import TTFont  # type: ignore
    reg = [os.getenv("IRIS_CONV_FONT", "").strip().strip('"')]
    bold = []
    for d in ("C:/Windows/Fonts", "/mnt/c/Windows/Fonts", "/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/truetype/noto", "/usr/share/fonts/TTF", "/Library/Fonts", "/System/Library/Fonts/Supplemental"):
        for r, b in (("arial.ttf", "arialbd.ttf"), ("calibri.ttf", "calibrib.ttf"), ("DejaVuSans.ttf", "DejaVuSans-Bold.ttf"), ("Arial.ttf", "Arial Bold.ttf"), ("NotoSans-Regular.ttf", "NotoSans-Bold.ttf")):
            reg.append(os.path.join(d, r))
            bold.append(os.path.join(d, b))
    out = ("Helvetica", "Helvetica-Bold", False)
    for i, p in enumerate(reg):
        if not p or not os.path.isfile(p):
            continue
        try:
            pdfmetrics.registerFont(TTFont("IrisConv", p))
            bp = ""
            if i >= 1:
                cand = bold[i - 1] if i - 1 < len(bold) else ""
                bp = cand if cand and os.path.isfile(cand) else ""
            try:
                pdfmetrics.registerFont(TTFont("IrisConv-B", bp or p))
            except Exception:   # noqa: BLE001
                pdfmetrics.registerFont(TTFont("IrisConv-B", p))
            out = ("IrisConv", "IrisConv-B", True)
            break
        except Exception:   # noqa: BLE001
            continue
    _FONT_CACHE["v"] = out
    return out


def _need_reportlab():
    try:
        import reportlab  # type: ignore  # noqa: F401
    except ImportError:
        raise DocError("need_reportlab", "Membuat PDF butuh reportlab. Jalankan: pip install reportlab (atau pasang LibreOffice).")


def _pt(s, unicode_ok: bool) -> str:
    s = _clean(s)
    if not unicode_ok:
        s = s.encode("cp1252", "replace").decode("cp1252")
    return _esc(s).replace("\n", "<br/>")


def make_pdf_from_blocks(blocks, title: str = "") -> bytes:
    _need_reportlab()
    from reportlab.lib import colors  # type: ignore
    from reportlab.lib.pagesizes import A4  # type: ignore
    from reportlab.lib.styles import ParagraphStyle  # type: ignore
    from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle  # type: ignore
    reg, bold, uni = _font_names()
    P = lambda n, **k: ParagraphStyle(n, **{**dict(fontName=reg, fontSize=11, leading=15, spaceAfter=6), **k})
    s_n = P("n")
    s_h = {1: P("h1", fontName=bold, fontSize=18, leading=22, spaceBefore=8, spaceAfter=8), 2: P("h2", fontName=bold, fontSize=14, leading=18, spaceBefore=6, spaceAfter=6),
           3: P("h3", fontName=bold, fontSize=12, leading=16, spaceBefore=4, spaceAfter=4)}
    s_c = P("c", fontSize=9, leading=11, spaceAfter=0)
    flow = []
    for b in blocks:
        if b[0] == "p":
            txt, sty = b[1], (b[2] if len(b) > 2 else "")
            m = re.match(r"(?i)(heading|judul)\s*(\d)", sty or "")
            if not txt.strip():
                flow.append(Spacer(1, 6))
            elif (sty or "").lower() == "title":
                flow.append(Paragraph("<b>%s</b>" % _pt(txt, uni), s_h[1]))
            elif m:
                flow.append(Paragraph(_pt(txt, uni), s_h[min(3, max(1, int(m.group(2))))]))
            else:
                flow.append(Paragraph(_pt(txt, uni), s_n))
        else:
            rows = [r for r in b[1] if r]
            if not rows:
                continue
            w = max(len(r) for r in rows)
            data = [[Paragraph(_pt(c, uni), s_c) for c in r + [""] * (w - len(r))] for r in rows]
            t = Table(data, repeatRows=0)
            t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.4, colors.grey), ("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3)]))
            flow.append(t)
            flow.append(Spacer(1, 8))
    if not flow:
        flow.append(Paragraph(" ", s_n))
    out = io.BytesIO()
    SimpleDocTemplate(out, pagesize=A4, leftMargin=72, rightMargin=72, topMargin=72, bottomMargin=72, title=title or "Dokumen", author=AUTHOR).build(flow)
    return out.getvalue()


def make_pdf_from_text(text: str, title: str = "") -> bytes:
    blocks = [("p", ln, "") for ln in text.replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    return make_pdf_from_blocks(blocks, title)


def make_pdf_from_sheets(sheets, title: str = "") -> tuple:
    """Satu lembar = satu bagian mendatar. Lebar kolom menurut isi (dibatasi); baris > PDF_ROWS dipotong dan dilaporkan. Mengembalikan (bytes, catatan)."""
    _need_reportlab()
    from reportlab.lib import colors  # type: ignore
    from reportlab.lib.pagesizes import A4, landscape  # type: ignore
    from reportlab.lib.styles import ParagraphStyle  # type: ignore
    from reportlab.platypus import PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle  # type: ignore
    reg, bold, uni = _font_names()
    page = landscape(A4)
    avail = page[0] - 48
    s_h = ParagraphStyle("sh", fontName=bold, fontSize=12, leading=15, spaceAfter=6)
    s_c = ParagraphStyle("sc", fontName=reg, fontSize=7.5, leading=9)
    s_hc = ParagraphStyle("shc", fontName=bold, fontSize=7.5, leading=9)
    notes, flow = [], []
    for si, (name, rows) in enumerate(sheets):
        if si:
            flow.append(PageBreak())
        flow.append(Paragraph(_pt(name, uni), s_h))
        if not rows:
            flow.append(Paragraph("(lembar kosong)", s_c))
            continue
        cut = rows[:PDF_ROWS]
        if len(rows) > PDF_ROWS:
            notes.append("Lembar \"%s\": hanya %d dari %d baris digambar ke PDF." % (name[:40], PDF_ROWS, len(rows)))
        w = max(len(r) for r in cut)
        if w > 40:
            notes.append("Lembar \"%s\": %d kolom; hanya 40 kolom pertama digambar ke PDF." % (name[:40], w))
            w = 40
        lens = [1] * w
        for r in cut[:200]:
            for i in range(min(w, len(r))):
                lens[i] = max(lens[i], min(len(r[i]), 40))
        tot = float(sum(lens)) or 1.0
        widths = [max(28.0, avail * l / tot) for l in lens]
        k = avail / sum(widths) if sum(widths) > avail else 1.0
        widths = [x * k for x in widths]
        data = [[Paragraph(_pt(c, uni), s_hc if ri == 0 else s_c) for c in (r[:w] + [""] * (w - len(r)))] for ri, r in enumerate(cut)]
        t = Table(data, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([("GRID", (0, 0), (-1, -1), 0.3, colors.grey), ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#eeeeee")), ("VALIGN", (0, 0), (-1, -1), "TOP"),
                               ("LEFTPADDING", (0, 0), (-1, -1), 2), ("RIGHTPADDING", (0, 0), (-1, -1), 2), ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)]))
        flow.append(t)
        flow.append(Spacer(1, 6))
    out = io.BytesIO()
    SimpleDocTemplate(out, pagesize=page, leftMargin=24, rightMargin=24, topMargin=24, bottomMargin=24, title=title or "Spreadsheet", author=AUTHOR).build(flow)
    if not uni:
        notes.append("Tidak ada font Unicode di komputer ini; huruf di luar Latin ditulis '?'. Isi IRIS_CONV_FONT=path\\ke\\font.ttf untuk memperbaikinya.")
    return out.getvalue(), notes


def make_docx_from_text(text: str, title: str = "") -> bytes:
    """Teks polos -> .docx. Baris kosong memisah paragraf; baris tunggal tetap satu paragraf sendiri (struktur TXT dipertahankan)."""
    body = []
    for ln in text.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        body.append("<w:p>%s</w:p>" % _runs(_clean(ln)))
    return _package_docx(body, title, "Dokumen Iris")


def make_docx_from_pages(pages, title: str = "") -> bytes:
    """Teks per halaman PDF -> .docx; halaman PDF = halaman Word (pemisah halaman). Baris kosong = paragraf baru; baris sambung digabung per paragraf."""
    body = []
    for pi, txt in enumerate(pages):
        first = True
        for para in re.split(r"\n\s*\n", txt):
            lines = [x.strip() for x in para.split("\n") if x.strip()]
            if not lines:
                continue
            brk = "<w:pageBreakBefore/>" if (pi and first) else ""
            first = False
            runs = []
            for j, ln in enumerate(lines):
                if j:
                    runs.append("<w:r><w:br/></w:r>")
                runs.append(_runs(ln))
            body.append("<w:p><w:pPr>%s</w:pPr>%s</w:p>" % (brk, "".join(runs)))
        if first and pi:   # halaman tanpa teks tetap menjaga nomor halaman
            body.append('<w:p><w:pPr><w:pageBreakBefore/></w:pPr></w:p>')
    return _package_docx(body, title, "Dokumen Iris")


def _numeric(s: str):
    """Teks -> angka hanya bila AMAN: tanpa nol di depan (kode / telepon), tanpa pemisah ribuan ambigu, dan bukan terlalu panjang (NIK, rekening)."""
    t = s.strip()
    if not t or len(t) > 15 or t != s:
        return None
    if re.fullmatch(r"-?(0|[1-9]\d*)", t):
        return int(t)
    if re.fullmatch(r"-?(0|[1-9]\d*)\.\d+", t):
        return float(t)
    return None


def make_xlsx(sheets, convert_numbers: bool = True) -> bytes:
    try:
        import openpyxl  # type: ignore
        from openpyxl.utils import get_column_letter  # type: ignore
    except ImportError:
        raise DocError("need_openpyxl", "Membuat .xlsx butuh openpyxl. Jalankan: pip install openpyxl")
    wb = openpyxl.Workbook(write_only=False)
    wb.remove(wb.active)
    used = set()
    for name, rows in sheets or [("Data", [])]:
        nm = re.sub(r"[\\/*?:\[\]]", "_", name or "Lembar")[:31] or "Lembar"
        base, n = nm, 2
        while nm.lower() in used:
            suf = "_%d" % n
            nm = base[:31 - len(suf)] + suf
            n += 1
        used.add(nm.lower())
        ws = wb.create_sheet(nm)
        widths = {}
        for r in rows:
            vals = []
            for c in r:
                num = _numeric(c) if convert_numbers else None
                vals.append(num if num is not None else c)
            ws.append(vals)
        for ri, r in enumerate(ws.iter_rows(), 1):
            for c in r:
                if isinstance(c.value, str):
                    c.data_type = "s"   # JANGAN pernah jadi rumus: teks "=..." / "+..." dari CSV tidak tepercaya
                    widths[c.column] = max(widths.get(c.column, 8), min(len(c.value) + 2, 60))
        for col, w in widths.items():
            ws.column_dimensions[get_column_letter(col)].width = w
        ws.freeze_panes = "A2" if len(rows) > 1 else None
    wb.properties.creator = AUTHOR
    out = io.BytesIO()
    wb.save(out)
    return out.getvalue()


def sheet_to_csv(rows) -> bytes:
    out = io.StringIO()
    w = csv.writer(out, lineterminator="\r\n")
    for r in rows:
        w.writerow(r)
    return b"\xef\xbb\xbf" + out.getvalue().encode("utf-8")   # BOM supaya Excel Windows membaca UTF-8 dengan benar


def sheets_to_text(sheets) -> str:
    parts = []
    for name, rows in sheets:
        if len(sheets) > 1:
            parts.append("== %s ==" % name)
        for r in rows:
            parts.append("\t".join(c.replace("\t", " ").replace("\n", " ") for c in r))
        parts.append("")
    return "\n".join(parts).strip("\n") + "\n"


# ----------------------------------------------------------------------------
# Pintu masuk
# ----------------------------------------------------------------------------
def _stem(label: str) -> str:
    b = os.path.basename(str(label or "").replace("\\", "/"))
    return safe_name(os.path.splitext(b)[0], "dokumen")


def convert_one(label: str, blob: bytes, to: str):
    """Satu berkas -> ([(nama_berkas, bytes)], catatan). Lempar DocError berpesan ramah."""
    ext = os.path.splitext(str(label))[1].lower()
    if ext not in DOC_EXTS:
        raise DocError("bad_ext", "%s: jenis berkas ini belum didukung. Yang bisa: %s." % (label, supported_text()))
    if to not in MATRIX.get(ext, ()):
        raise DocError("bad_pair", "%s: %s tidak bisa dijadikan %s. Pilihan untuk %s: %s." % (label, ext.lstrip("."), to, ext.lstrip("."), ", ".join(MATRIX[ext])))
    if not blob:
        raise DocError("empty", "%s: berkasnya kosong." % label)
    stem, notes = _stem(label), []
    lo = bool(find_soffice())

    if ext in LO_ONLY_SRC and not lo:
        raise DocError("need_lo", "%s: format %s butuh LibreOffice (tidak ditemukan). Pasang dari libreoffice.org, atau simpan dulu sebagai .docx / .xlsx dari Word / Excel." % (label, ext))

    # --- dokumen ---
    if ext in (".docx", ".doc", ".rtf", ".odt"):
        if to == "pdf":
            if lo:
                return [(stem + ".pdf", lo_convert(blob, ext, "pdf", label)[0][1])], notes
            if ext != ".docx":
                raise DocError("need_lo", "%s: membuat PDF dari %s butuh LibreOffice." % (label, ext))
            notes.append("Tanpa LibreOffice: PDF berisi teks dan tabel saja (gambar, kolom, dan tata letak asli tidak ikut).")
            return [(stem + ".pdf", make_pdf_from_blocks(docx_blocks(blob, label), stem))], notes
        if to == "docx":   # .doc / .rtf / .odt -> .docx
            return [(stem + ".docx", lo_convert(blob, ext, "docx", label)[0][1])], notes
        if to == "txt":
            if ext == ".docx":
                return [(stem + ".txt", ("\ufeff" + blocks_to_text(docx_blocks(blob, label))).encode("utf-8"))], notes
            return [(stem + ".txt", lo_convert(blob, ext, "txt", label)[0][1])], notes

    # --- PDF ---
    if ext == ".pdf":
        if len(blob) < 8 or blob[:1024].find(b"%PDF-") < 0:
            raise DocError("bad_pdf", "%s: bukan berkas PDF." % label)
        pages = pdf_text_pages(blob, label)
        blank = sum(1 for p in pages if not p)
        if blank:
            notes.append("%d halaman tanpa teks (gambar / hasil pindai) tidak ikut terbaca." % blank)
        notes.append("PDF tidak menyimpan struktur dokumen: yang dipindahkan hanya teksnya; tabel, kolom, dan gambar tidak dipertahankan.")
        if to == "txt":
            txt = "\n\n".join(("\f" if i else "") + p for i, p in enumerate(pages)).replace("\f", "")
            return [(stem + ".txt", ("\ufeff" + txt + "\n").encode("utf-8"))], notes
        return [(stem + ".docx", make_docx_from_pages(pages, stem))], notes

    # --- teks polos ---
    if ext == ".txt":
        text = decode_text(blob)
        if len(text) > MAX_TEXT_CHARS:
            raise DocError("too_big", "%s: teksnya terlalu panjang." % label)
        if to == "docx":
            return [(stem + ".docx", make_docx_from_text(text, stem))], notes
        return [(stem + ".pdf", make_pdf_from_text(text, stem))], notes

    # --- spreadsheet ---
    if ext in (".xlsx", ".xls", ".ods", ".csv"):
        if to == "pdf" and ext != ".csv" and lo:
            return [(stem + ".pdf", lo_convert(blob, ext, "pdf", label)[0][1])], notes
        if ext == ".xlsx" and to == "xlsx":
            raise DocError("same", "%s sudah .xlsx." % label)
        if ext == ".ods":
            if to == "xlsx":
                return [(stem + ".xlsx", lo_convert(blob, ext, "xlsx", label)[0][1])], notes
            blob, ext = lo_convert(blob, ext, "xlsx", label)[0][1], ".xlsx"
        if ext == ".xls" and to == "xlsx":
            try:
                import xlrd  # type: ignore  # noqa: F401
                have_xlrd = True
            except ImportError:
                have_xlrd = False
            if lo:
                return [(stem + ".xlsx", lo_convert(blob, ".xls", "xlsx", label)[0][1])], notes   # LibreOffice menjaga format dan rumus
            if have_xlrd:
                notes.append("Tanpa LibreOffice: hanya nilai yang dipindahkan; rumus, warna, dan format sel tidak ikut.")
        sheets = read_sheets(blob, ext, label)
        if not any(rows for _n, rows in sheets):
            raise DocError("empty", "%s: tidak ada data di dalamnya." % label)
        if ext in (".xlsx", ".xls"):
            notes.append("Rumus dipindahkan sebagai nilai terakhir yang tersimpan; format sel (warna, lebar) tidak ikut." if to != "xlsx" else "")
        if to == "csv":
            if len(sheets) == 1:
                return [(stem + ".csv", sheet_to_csv(sheets[0][1]))], notes
            used, outs = set(), []
            for nm, rows in sheets:
                s = safe_name(nm, "lembar")
                k, n = s, 2
                while k.lower() in used:
                    k = "%s_%d" % (s, n)
                    n += 1
                used.add(k.lower())
                outs.append(("%s_%s.csv" % (stem, k), sheet_to_csv(rows)))
            notes.append("%d lembar: tiap lembar jadi satu berkas .csv." % len(outs))
            return outs, notes
        if to == "txt":
            return [(stem + ".txt", ("\ufeff" + sheets_to_text(sheets)).encode("utf-8"))], notes
        if to == "xlsx":   # dari .csv
            return [(stem + ".xlsx", make_xlsx(sheets))], notes + ["Angka tanpa nol di depan dijadikan angka; kode / nomor telepon dibiarkan sebagai teks."]
        data, pn = make_pdf_from_sheets(sheets, stem)
        return [(stem + ".pdf", data)], notes + pn
    raise DocError("bad_pair", "%s: konversi ini belum tersedia." % label)


def convert(sources, to: str) -> Result:
    """sources = [(label, bytes)]; to = docx | pdf | txt | xlsx | csv. Satu hasil = satu berkas; lebih dari satu = satu .zip. Berkas yang gagal dilewati dan dilaporkan."""
    to = norm_target(to)
    if not to:
        raise DocError("bad_to", "Mau dijadikan format apa? Pilih: docx, pdf, txt, xlsx, atau csv. Contoh: /konversi pdf")
    if not sources:
        raise DocError("no_files", "Tidak ada berkas yang bisa dikonversi.")
    outs, skipped, info = [], [], []
    for label, blob in sources:
        try:
            files, notes = convert_one(label, blob, to)
        except DocError as e:
            skipped.append((label, e.message))
            continue
        except Exception as e:   # noqa: BLE001
            skipped.append((label, "gagal dikonversi (%s)" % type(e).__name__))
            continue
        outs.extend(files)
        for n in notes:
            if n and n not in info:
                info.append(n if len(sources) == 1 else "%s: %s" % (label[:40], n))
    if not outs:
        msg = skipped[0][1] if len(skipped) == 1 else "Tidak ada berkas yang berhasil dikonversi." + (" %s: %s" % skipped[0] if skipped else "")
        raise DocError("convert_fail", msg)
    for _n, d in outs:
        if len(d) > MAX_BYTES:
            raise DocError("too_big", "Hasilnya %s, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (_fmt_size(len(d)), MAX_BYTES >> 20))
    if len(outs) == 1:
        name, data = outs[0]
        res = Result(data, os.path.splitext(name)[1], len(sources) - len(skipped), skipped)
        res.suggest_name = os.path.splitext(name)[0]   # type: ignore[attr-defined]
    else:
        zb, used = io.BytesIO(), set()
        with zipfile.ZipFile(zb, "w", zipfile.ZIP_DEFLATED) as z:
            for name, data in outs:
                k, n = name, 2
                while k.lower() in used:
                    k = "%s_%d%s" % (os.path.splitext(name)[0], n, os.path.splitext(name)[1])
                    n += 1
                used.add(k.lower())
                z.writestr(k, data)
        res = Result(zb.getvalue(), ".zip", len(sources) - len(skipped), skipped)
        res.suggest_name = ""   # type: ignore[attr-defined]
    if len(res.data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %s, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (_fmt_size(len(res.data)), MAX_BYTES >> 20))
    res.info.extend(info[:5])
    return res
