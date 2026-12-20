# by: KangJiho
"""Foto / gambar -> dokumen: PDF, Word (.docx), tambah ke .docx yang sudah ada, dan gabung PDF.

Dipakai server.py lewat pesan WebSocket `make_doc` (dan `ocr` untuk make_text_docx / prepare_page, v147); modul ini TIDAK mengimpor apa pun dari server.py dan tidak menyentuh jaringan.
Pemanggil (server.py) yang memvalidasi path (aturan lampiran yang sama dengan /rea dan lampiran file); modul ini hanya menerima BYTES.

Dependensi:
  - Pillow                  (wajib; sudah dipakai iris_translate_img.py)
  - python-docx             (opsional; hanya untuk \"tambah ke .docx yang sudah ada\")
  - pypdf                   (opsional; gabung PDF, v149: /pisah /rotasi /kompres /pdf2img)
  - reportlab               (opsional, v154; /surat ... pdf menggambar surat langsung jadi PDF. Tanpanya /surat tetap menghasilkan Word)
  - pypdfium2               (opsional, v149; /pdf2img merender halaman teks / vektor. Tanpanya hanya gambar tertanam yang diambil)
  - pillow-heif             (opsional; foto HEIC dari iPhone)
  - opencv-python-headless  (opsional; meluruskan foto kertas di mode scan, v148; v151: juga perataan cahaya dan deteksi putar). Tanpa ini mode scan tetap jalan, hanya tanpa langkah itu
  - pytesseract + Tesseract (opsional, v151; PDF yang bisa dicari dan deteksi orientasi OSD)

Pengaturan .env (semua opsional):
  IRIS_DOC_MAX_PAGES=60     jumlah gambar maksimum per dokumen
  IRIS_DOC_MAX_SIDE=2600    sisi terpanjang gambar (piksel) sebelum dikodekan ulang; foto 12 MP biasanya turun ke ukuran ini
  IRIS_DOC_QUALITY=85       kualitas JPEG 1-95
  IRIS_DOC_MAX_MB=40        batas ukuran hasil (MB)
  IRIS_DOC_DESKEW=1         0 = mode scan tidak meluruskan foto (sama dengan /pdf scan tanpa-lurus)

Mode gambar:
  asli : warna apa adanya
  scan : ala pemindai dokumen (abu-abu, kontras ditarik, latar putih dirapikan, ditajamkan); cocok untuk foto kertas / buku.
         v148: bila OpenCV terpasang, foto kertas diluruskan dulu (tepi kertas dicari, lalu dipotong dan diluruskan perspektifnya;
         bila tepinya tidak jelas, hanya kemiringan baris tulisan yang dikoreksi; bila tidak yakin, foto dibiarkan)

  v151: scan-gray / scan-bw / scan-color = cahaya diratakan dulu (bagi dengan perkiraan latar: gradasi dan bayangan jari hilang), lalu abu-abu / hitam-putih / warna.
         "scan" tetap tampilan lama. Di semua mode scan, foto yang terputar 90 / 180 derajat ditegakkan sebelum pelurusan (Tesseract OSD bila ada, kalau tidak
         heuristik garis untuk huruf Latin; bila arah tidak pasti, dibiarkan dan diberi catatan). corners = sudut manual per gambar menggantikan deteksi otomatis.
         build(..., searchable=True) memberi PDF lapisan teks tak terlihat (Tesseract, atau mesin OCR lain lewat ocr=fungsi(img, lang) -> [(teks, x0, y0, x1, y1)]).
  IRIS_DOC_ORIENT=1         0 = jangan putar halaman otomatis
  IRIS_DOC_OCR_MAX_PAGES=40 batas halaman yang diberi lapisan teks

Ukuran halaman (PDF dan DOCX):
  a4   : halaman A4, gambar dimuat utuh di tengah dengan margin; gambar yang lebih lebar dari tinggi memakai halaman mendatar (PDF)
  asli : (PDF saja) halaman seukuran gambar, tanpa margin
"""
from __future__ import annotations

import io
import os
import re
import zipfile
from dataclasses import dataclass, field
from datetime import datetime, timezone
from xml.sax.saxutils import escape as _xml_escape

from PIL import Image, ImageFilter, ImageOps

try:   # foto HEIC dari iPhone; tanpa ini HEIC ditolak dengan pesan jelas
    import pillow_heif  # type: ignore
    pillow_heif.register_heif_opener()
    HEIC_OK = True
except Exception:   # noqa: BLE001
    HEIC_OK = False

try:   # v148: pelurusan foto kertas; tanpa OpenCV mode scan tetap jalan tanpa langkah ini
    import cv2  # type: ignore
    import numpy as np  # type: ignore
    CV_OK = True
except Exception:   # noqa: BLE001
    cv2 = np = None
    CV_OK = False

AUTHOR = "KangJiho"
CREDIT = "by: KangJiho"


def _env_int(name: str, default: int, lo: int, hi: int) -> int:
    try:
        return max(lo, min(hi, int(float(os.getenv(name, "") or default))))
    except (TypeError, ValueError, OverflowError):
        return default


def _strip_jpeg_meta(blob: bytes) -> bytes:
    """Buang segmen APP1 (EXIF termasuk GPS, XMP) dan komentar dari JPEG TANPA kodekan ulang. Segmen warna (APP0, APP2 ICC, APP14 Adobe)
    dan data gambar tidak disentuh. Bila struktur berkas janggal, dikembalikan apa adanya."""
    if blob[:2] != b"\xff\xd8":
        return blob
    out, i, n = [b"\xff\xd8"], 2, len(blob)
    while i + 4 <= n:
        if blob[i] != 0xFF:
            return blob
        m = blob[i + 1]
        if m == 0xFF:
            i += 1
            continue
        if m in (0xDA, 0xD9):   # SOS / EOI: selebihnya data gambar
            out.append(blob[i:])
            return b"".join(out)
        if m == 0x01 or 0xD0 <= m <= 0xD8:   # marker tanpa panjang
            out.append(blob[i:i + 2])
            i += 2
            continue
        ln = int.from_bytes(blob[i + 2:i + 4], "big")
        if ln < 2 or i + 2 + ln > n:
            return blob
        if m not in (0xE1, 0xFE):
            out.append(blob[i:i + 2 + ln])
        i += 2 + ln
    return blob


MAX_PAGES = _env_int("IRIS_DOC_MAX_PAGES", 60, 1, 500)
MAX_SIDE = _env_int("IRIS_DOC_MAX_SIDE", 2600, 600, 6000)
QUALITY = _env_int("IRIS_DOC_QUALITY", 85, 30, 95)
MAX_BYTES = _env_int("IRIS_DOC_MAX_MB", 40, 1, 500) * 1024 * 1024
DESKEW = os.getenv("IRIS_DOC_DESKEW", "1").strip() != "0"
MAX_PIXELS = 60_000_000   # batas piksel per gambar masuk; dicek SEBELUM decode supaya gambar raksasa tidak menghabiskan RAM
ORIENT = os.getenv("IRIS_DOC_ORIENT", "1").strip() != "0"      # v151: deteksi putar 90/180 derajat di mode scan
OCR_MAX_PAGES = _env_int("IRIS_DOC_OCR_MAX_PAGES", 40, 1, 500)   # v151: batas halaman untuk PDF yang bisa dicari
SCAN_MODES = ("scan", "scan-gray", "scan-bw", "scan-color")   # v151: scan = abu-abu gaya lama; sisanya meratakan cahaya (bayangan hilang)
MODES = ("asli",) + SCAN_MODES
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".gif", ".tif", ".tiff"} | ({".heic", ".heif"} if HEIC_OK else set())


class DocError(Exception):
    """Galat yang pesannya boleh langsung ditampilkan ke pengguna."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code, self.message = code, message


@dataclass
class Page:
    jpeg: bytes          # data JPEG siap tanam
    w: int               # piksel
    h: int
    gray: bool = False
    label: str = ""      # nama sumber (untuk pesan)
    fix: str = ""        # v148: "persp" = tepi kertas diluruskan, "skew" = hanya kemiringan tulisan dikoreksi, "" = dibiarkan; v151: "manual" = sudut dari pengguna
    turn: int = 0        # v151: halaman diputar sekian derajat (berlawanan arah jarum jam) oleh deteksi orientasi; 0 = tidak
    how: str = ""        # v151: "osd" / "garis" = cara orientasi ditentukan; "ragu" = terlihat miring ke samping tapi arahnya tidak pasti (dibiarkan)
    words: list = field(default_factory=list)   # v151: [(teks, x0, y0, x1, y1)] dalam piksel gambar halaman, untuk lapisan teks PDF


@dataclass
class Result:
    data: bytes
    ext: str             # ".pdf" / ".docx" (v149: juga ".zip" / ".jpg" / ".png" dari /pdf2img)
    pages: int
    skipped: list = field(default_factory=list)   # [(nama, alasan)]
    info: list = field(default_factory=list)      # v148: catatan ramah untuk pengguna (hasil pelurusan, OpenCV belum ada)
    straight: dict = field(default_factory=dict)  # v148: {"persp": n, "skew": n, "none": n}; kosong bila pelurusan tidak dijalankan


# ----------------------------------------------------------------------------
# Gambar -> halaman JPEG
# ----------------------------------------------------------------------------
# ----------------------------------------------------------------------------
# v148: meluruskan foto kertas (butuh OpenCV; semua langkah aman-gagal: bila ragu, foto dibiarkan apa adanya)
# ----------------------------------------------------------------------------
DETECT_SIDE = 1000      # sisi terpanjang salinan kecil untuk mencari tepi kertas (cepat; hasilnya diskalakan balik ke gambar penuh)
SKEW_MAX_DEG = 12.0     # kemiringan tulisan terbesar yang dikoreksi (lebih dari ini dianggap foto yang memang sengaja miring)
SKEW_MIN_DEG = 0.4      # di bawah ini tidak diapa-apakan (menghindari pemutaran yang malah menimbulkan tepi putih)


def _order_quad(pts):
    """4 titik -> urutan kiri-atas, kanan-atas, kanan-bawah, kiri-bawah."""
    pts = np.asarray(pts, dtype="float32").reshape(4, 2)
    s = pts.sum(axis=1)
    d = pts[:, 1] - pts[:, 0]
    return np.array([pts[np.argmin(s)], pts[np.argmin(d)], pts[np.argmax(s)], pts[np.argmax(d)]], dtype="float32")


def _corner_angles_ok(q) -> bool:
    for i in range(4):
        a, b, c = q[i - 1], q[i], q[(i + 1) % 4]
        v1, v2 = a - b, c - b
        n = float(np.linalg.norm(v1) * np.linalg.norm(v2))
        if n < 1e-6:
            return False
        ang = float(np.degrees(np.arccos(max(-1.0, min(1.0, float(np.dot(v1, v2)) / n)))))
        if not (62.0 <= ang <= 118.0):   # kertas yang difoto miring tetap mendekati siku-siku; di luar ini hampir pasti salah deteksi
            return False
    return True


def _quad_ok(q, w: int, h: int) -> bool:
    """Empat titik layak jadi tepi kertas: cukup besar, bukan seluruh bingkai, tidak terpotong tepi foto, sudutnya wajar."""
    area = float(cv2.contourArea(q.reshape(-1, 1, 2)))
    frame = float(w * h)
    if area < 0.20 * frame or area > 0.97 * frame:
        return False
    m = max(2.0, 0.008 * min(w, h))
    if not all(m <= x <= w - 1 - m and m <= y <= h - 1 - m for x, y in q):
        return False   # kertas menyentuh tepi foto = sebagian terpotong; meluruskannya akan salah
    edges = [float(np.linalg.norm(q[i] - q[(i + 1) % 4])) for i in range(4)]
    if min(edges) < 0.15 * min(w, h):
        return False
    return _corner_angles_ok(q)


def _edges_contrast_ok(gray, q) -> bool:
    """Tepi kertas sungguhan = bagian dalam lebih terang daripada bagian luar di SETIAP sisi. Blok tulisan di dalam halaman (luar dan dalamnya sama putih)
    atau sisi yang cuma kebetulan lurus tidak lolos. Contoh titik disampel di sepanjang tiap sisi, sedikit ke dalam dan sedikit ke luar."""
    h, w = gray.shape[:2]
    sm = cv2.blur(gray, (7, 7)).astype("int16")
    c = q.mean(axis=0)
    d = max(6.0, 0.012 * min(h, w))
    for i in range(4):
        a, b = q[i], q[(i + 1) % 4]
        v = b - a
        n = float(np.linalg.norm(v))
        if n < 1.0:
            return False
        nrm = np.array([-v[1], v[0]], dtype="float32") / n
        if float(np.dot(nrm, c - (a + b) / 2.0)) < 0:
            nrm = -nrm   # nrm menunjuk ke dalam kertas
        good = tot = 0
        for t in np.linspace(0.1, 0.9, 25):
            p0 = a + v * float(t)
            xi, yi = p0 + nrm * d
            xo, yo = p0 - nrm * d
            if not (0 <= xi < w and 0 <= yi < h and 0 <= xo < w and 0 <= yo < h):
                continue
            tot += 1
            if int(sm[int(yi), int(xi)]) - int(sm[int(yo), int(xo)]) >= 18:
                good += 1
        if tot < 10 or good / float(tot) < 0.55:
            return False
    return True


def _quads_from_mask(mask, gray, w: int, h: int):
    cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    for c in sorted(cnts, key=cv2.contourArea, reverse=True)[:3]:
        if cv2.contourArea(c) < 0.20 * w * h:
            break
        hull = cv2.convexHull(c)
        peri = cv2.arcLength(hull, True)
        quad = None
        for eps in (0.015, 0.02, 0.03, 0.045, 0.06):
            ap = cv2.approxPolyDP(hull, eps * peri, True)
            if len(ap) == 4:
                quad = ap.reshape(4, 2).astype("float32")
                break
        if quad is None:   # bentuk membulat di sudut: pakai persegi panjang miring terkecil bila cukup penuh
            rect = cv2.minAreaRect(hull)
            ra = float(rect[1][0] * rect[1][1])
            if ra > 0 and float(cv2.contourArea(hull)) / ra >= 0.90:
                quad = cv2.boxPoints(rect).astype("float32")
        if quad is not None:
            q = _order_quad(quad)
            if _quad_ok(q, w, h) and _edges_contrast_ok(gray, q):
                yield q


def _find_paper_quad(gray):
    """gray = salinan kecil (uint8). Mengembalikan 4 titik tepi kertas (urut TL, TR, BR, BL) atau None."""
    h, w = gray.shape[:2]
    blur = cv2.GaussianBlur(gray, (7, 7), 0)
    # Cara A: kertas lebih terang dari alasnya -> ambang Otsu, lubang tulisan ditutup.
    _, m1 = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    m1 = cv2.morphologyEx(m1, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8), iterations=2)
    m1 = cv2.morphologyEx(m1, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8), iterations=1)
    # Cara B: garis tepi (Canny) ditebalkan dan ditutup; berguna saat kertas dan alas hampir sama terang.
    m2 = cv2.Canny(blur, 40, 120)
    m2 = cv2.dilate(m2, np.ones((3, 3), np.uint8), iterations=2)
    m2 = cv2.morphologyEx(m2, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8), iterations=3)
    best, best_area = None, 0.0
    for m in (m1, m2):
        for q in _quads_from_mask(m, blur, w, h):
            a = float(cv2.contourArea(q.reshape(-1, 1, 2)))
            if a > best_area:
                best, best_area = q, a
            break   # kandidat terbesar yang lolos dari tiap cara sudah cukup
    return best


def _warp_to_quad(arr, q_full, shrink: float = 0.992):
    """Potong dan luruskan perspektif: q_full = 4 titik di gambar penuh. Tepinya dipersempit sedikit supaya garis gelap tepi kertas tidak ikut."""
    c = q_full.mean(axis=0)
    q = c + (q_full - c) * shrink
    tl, tr, br, bl = q
    wd = int(round(max(np.linalg.norm(tr - tl), np.linalg.norm(br - bl))))
    ht = int(round(max(np.linalg.norm(bl - tl), np.linalg.norm(br - tr))))
    if wd < 200 or ht < 200 or not (0.35 <= wd / float(ht) <= 2.9):
        return None
    dst = np.array([[0, 0], [wd - 1, 0], [wd - 1, ht - 1], [0, ht - 1]], dtype="float32")
    M = cv2.getPerspectiveTransform(q.astype("float32"), dst)
    return cv2.warpPerspective(arr, M, (wd, ht), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


def _skew_angle(gray) -> float:
    """Kemiringan baris tulisan (derajat; putar gambar sebesar nilai ini untuk meluruskannya) atau 0.0 bila tidak yakin.
    Cara: biner 'tinta', putar beberapa sudut, pilih sudut yang membuat jumlah tinta per baris paling bergelombang (baris lurus = puncak tajam)."""
    h, w = gray.shape[:2]
    k = min(1.0, 900.0 / max(h, w))
    g = cv2.resize(gray, (max(1, int(w * k)), max(1, int(h * k))), interpolation=cv2.INTER_AREA) if k < 1.0 else gray
    g = cv2.GaussianBlur(g, (3, 3), 0)
    bw = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 31, 15)
    gh, gw = bw.shape
    ink = float(np.count_nonzero(bw)) / float(gh * gw)
    if not (0.004 <= ink <= 0.35):
        return 0.0   # hampir kosong atau terlalu penuh: bukan halaman bertulisan
    cx, cy = gw / 2.0, gh / 2.0
    inner = np.zeros_like(bw)
    inner[int(gh * 0.05):int(gh * 0.95), int(gw * 0.05):int(gw * 0.95)] = 255   # abaikan bingkai tepi yang bisa menipu skor

    def score(a: float) -> float:
        M = cv2.getRotationMatrix2D((cx, cy), a, 1.0)
        r = cv2.warpAffine(bw, M, (gw, gh), flags=cv2.INTER_NEAREST, borderValue=0)
        r = cv2.bitwise_and(r, cv2.warpAffine(inner, M, (gw, gh), flags=cv2.INTER_NEAREST, borderValue=0))
        prof = r.sum(axis=1, dtype=np.float64) / 255.0
        return float(np.var(prof))

    base = score(0.0)
    if base <= 0.0:
        return 0.0
    coarse = [a * 1.0 for a in range(-int(SKEW_MAX_DEG), int(SKEW_MAX_DEG) + 1)]
    sc = {a: score(a) for a in coarse}
    a0 = max(sc, key=sc.get)
    fine = [a0 + d / 5.0 for d in range(-5, 6)]
    sf = {a: score(a) for a in fine}
    a1 = max(sf, key=sf.get)
    if abs(a1) > SKEW_MAX_DEG - 0.01 and sf[a1] <= sc.get(float(round(a1)), 0.0):
        return 0.0   # puncak ada di ujung rentang: tidak meyakinkan
    if sf[a1] < base * 1.08:
        return 0.0   # perbaikan terlalu kecil untuk dipercaya
    return float(a1) if abs(a1) >= SKEW_MIN_DEG else 0.0


def straighten_page(im: Image.Image):
    """Foto kertas -> (gambar lurus, jenis). jenis: 'persp' = tepi kertas ketemu lalu dipotong dan diluruskan, 'skew' = hanya kemiringan
    baris tulisan dikoreksi, '' = dibiarkan (tidak ada OpenCV, tidak yakin, atau memang sudah lurus). Tidak pernah melempar galat."""
    if not (CV_OK and DESKEW):
        return im, ""
    try:
        arr = np.asarray(im)
        if arr.ndim == 3 and arr.shape[2] == 3:
            gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        elif arr.ndim == 2:
            gray = arr
        else:
            return im, ""
        h, w = gray.shape[:2]
        if min(h, w) < 300:
            return im, ""   # terlalu kecil untuk dideteksi dengan andal
        k = min(1.0, DETECT_SIDE / float(max(h, w)))
        small = cv2.resize(gray, (max(1, int(w * k)), max(1, int(h * k))), interpolation=cv2.INTER_AREA) if k < 1.0 else gray
        q = _find_paper_quad(small)
        if q is not None:
            out = _warp_to_quad(arr, q / k)
            if out is not None:
                return Image.fromarray(out), "persp"
        ang = _skew_angle(gray)
        if ang:
            M = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), ang, 1.0)
            white = 255 if arr.ndim == 2 else (255, 255, 255)
            out = cv2.warpAffine(arr, M, (w, h), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=white)
            return Image.fromarray(out), "skew"
    except Exception:   # noqa: BLE001, S110 - pelurusan miring opsional; lanjut dengan gambar apa adanya
        pass
    return im, ""


# ----------------------------------------------------------------------------
# v151: tampilan pemindai (bayangan diratakan), orientasi 90/180, sudut manual
# ----------------------------------------------------------------------------
def _bg_estimate(chan):
    """Perkiraan kecerahan latar kertas per piksel (uint8 2D). Goresan tulisan dihapus dengan dilasi (nilai maksimum), lalu diburamkan lebar,
    jadi bayangan jari / gradasi cahaya ikut terukur tapi huruf tidak. Dihitung di salinan kecil supaya cepat."""
    h, w = chan.shape[:2]
    k = min(1.0, 640.0 / max(h, w))
    s = cv2.resize(chan, (max(1, int(w * k)), max(1, int(h * k))), interpolation=cv2.INTER_AREA) if k < 1.0 else chan
    r = max(3, int(round(min(s.shape[:2]) / 25.0))) | 1
    s = cv2.dilate(s, np.ones((r, r), np.uint8))
    kb = max(5, (min(s.shape[:2]) // 6) | 1)
    s = cv2.GaussianBlur(s, (kb, kb), 0)
    return cv2.resize(s, (w, h), interpolation=cv2.INTER_LINEAR)


def _flatten_chan(chan):
    """Bagi dengan latar: kertas jadi rata ~putih, tinta tetap gelap. uint8 -> uint8."""
    bg = np.maximum(_bg_estimate(chan).astype("float32"), 40.0)   # lantai 40: kertas sangat gelap tidak meledak jadi putih
    return np.clip(chan.astype("float32") / bg * 255.0, 0, 255).astype("uint8")


def _scan_look(im: Image.Image) -> Image.Image:
    """Efek pemindai gaya lama (mode 'scan'): abu-abu, kontras ditarik, latar kertas dipaksa mendekati putih, lalu ditajamkan sedikit."""
    g = ImageOps.grayscale(im)
    g = ImageOps.autocontrast(g, cutoff=2)
    # Tarik titik putih: piksel di atas ~85% kecerahan dijadikan putih (bayangan tipis di kertas hilang), sisanya diregangkan.
    lut = [0 if i < 20 else 255 if i > 217 else int((i - 20) * 255 / (217 - 20)) for i in range(256)]
    g = g.point(lut)
    return g.filter(ImageFilter.UnsharpMask(radius=1.4, percent=90, threshold=3))


def _levels(chan, lo: int = 30, hi: int = 235):
    lut = np.array([0 if i < lo else 255 if i > hi else int((i - lo) * 255 / float(hi - lo)) for i in range(256)], dtype="uint8")
    return cv2.LUT(chan, lut)


def _scan_look_v2(im: Image.Image, mode: str) -> Image.Image:
    """scan-gray / scan-bw / scan-color: cahaya diratakan dulu (bayangan, gradasi, dan sebagian bayangan jari hilang). Tanpa OpenCV jatuh ke tampilan lama."""
    if not CV_OK:
        g = _scan_look(im)
        if mode == "scan-bw":
            g = g.point(lambda v: 255 if v > 150 else 0)
        elif mode == "scan-color":
            return ImageOps.autocontrast(im.convert("RGB"), cutoff=1)
        return g
    arr = np.asarray(im.convert("RGB"))
    if mode == "scan-color":
        lab = cv2.cvtColor(arr, cv2.COLOR_RGB2LAB)
        L = _levels(_flatten_chan(lab[:, :, 0]), 25, 232)
        w = np.clip((L.astype("float32") - 215.0) / 30.0, 0.0, 1.0) * 0.85   # makin terang makin dibuat netral: kertas jadi putih, tinta berwarna tetap
        for c in (1, 2):
            lab[:, :, c] = (lab[:, :, c].astype("float32") * (1.0 - w) + 128.0 * w).astype("uint8")
        lab[:, :, 0] = L
        return Image.fromarray(cv2.cvtColor(lab, cv2.COLOR_LAB2RGB))
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    flat = _flatten_chan(gray)
    if mode == "scan-bw":
        t, _ = cv2.threshold(cv2.GaussianBlur(flat, (3, 3), 0), 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        t = max(90.0, min(200.0, t))   # Otsu pada halaman hampir kosong bisa ekstrem; jepit ke rentang waras
        _, bw = cv2.threshold(flat, t, 255, cv2.THRESH_BINARY)
        return Image.fromarray(bw)
    g = Image.fromarray(_levels(flat, 25, 232))
    return g.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=3))


def _look(im: Image.Image, mode: str) -> Image.Image:
    return _scan_look(im) if mode == "scan" else _scan_look_v2(im, mode)


# ---- orientasi: tegak / ke samping / terbalik ----
_OSD = {"ok": None}   # None = belum dicek; True / False = pytesseract + data osd tersedia


def _osd_available() -> bool:
    if _OSD["ok"] is None:
        try:
            import pytesseract  # type: ignore
            _OSD["ok"] = "osd" in set(pytesseract.get_languages(config=""))
        except Exception:   # noqa: BLE001
            _OSD["ok"] = False
    return bool(_OSD["ok"])


def _osd_turn(im: Image.Image):
    """Tesseract OSD (paling andal, mengenali huruf Latin dan lainnya). Mengembalikan derajat putar BERLAWANAN arah jarum jam (0/90/180/270) atau None bila ragu."""
    if not _osd_available():
        return None
    try:
        import pytesseract  # type: ignore
        k = min(1.0, 1600.0 / max(im.size))
        small = im.convert("L").resize((max(1, int(im.width * k)), max(1, int(im.height * k))), Image.LANCZOS) if k < 1.0 else im.convert("L")
        d = pytesseract.image_to_osd(small, config="--psm 0", output_type=pytesseract.Output.DICT, timeout=25)
        if float(d.get("orientation_conf", 0) or 0) < 2.0:
            return None
        return (360 - int(d.get("rotate", 0) or 0)) % 360   # OSD melapor putar SEARAH jarum jam
    except Exception:   # noqa: BLE001
        return None


def _ink_bw(gray, side: int = 900):
    h, w = gray.shape[:2]
    k = min(1.0, float(side) / max(h, w))
    g = cv2.resize(gray, (max(1, int(w * k)), max(1, int(h * k))), interpolation=cv2.INTER_AREA) if k < 1.0 else gray
    g = cv2.GaussianBlur(g, (3, 3), 0)
    bw = cv2.adaptiveThreshold(g, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 31, 15)
    gh, gw = bw.shape
    ink = float(np.count_nonzero(bw)) / float(gh * gw)
    if not (0.004 <= ink <= 0.35):
        return None
    bw[:int(gh * 0.04)] = 0; bw[int(gh * 0.96):] = 0; bw[:, :int(gw * 0.04)] = 0; bw[:, int(gw * 0.96):] = 0
    return bw


def _cv(bw, axis: int) -> float:
    prof = bw.sum(axis=axis, dtype=np.float64) / 255.0
    m = float(prof.mean())
    return float(prof.std() / m) if m > 0 else 0.0


def _updown_ratio(bw) -> float:
    """Dugaan tegak atau terbalik untuk teks Latin bergaris mendatar (bw pada resolusi cukup tinggi, ~1600 px): tinta di ATAS inti baris (huruf naik dan
    huruf kapital) lebih banyak daripada di BAWAH inti (huruf turun g j p q y). Mengembalikan atas/bawah: > 1 = tegak, < 1 = terbalik, ~1 = tidak tahu.
    TIDAK berlaku untuk huruf Jepang / Mandarin (tidak ada ciri naik-turun yang konsisten); di sana kedua arah bernilai mirip dan hasilnya diabaikan."""
    prof = bw.sum(axis=1, dtype=np.float64) / 255.0
    prof = np.convolve(prof, np.array([1, 2, 1], dtype=np.float64) / 4.0, mode="same")
    if prof.size < 20 or float(prof.max()) <= 0:
        return 1.0
    on = prof > 0.12 * float(prof.max())
    above = below = 0.0
    i, n = 0, len(on)
    while i < n:
        if not on[i]:
            i += 1
            continue
        j = i
        while j < n and on[j]:
            j += 1
        if j - i >= 6:
            seg = prof[i:j]
            core = np.where(seg > 0.55 * seg.max())[0]
            if core.size:
                above += float(seg[:core[0]].sum()); below += float(seg[core[-1] + 1:].sum())
        i = j
    return (above + 1e-6) / (below + 1e-6)


def detect_turn(im: Image.Image):
    """Foto halaman -> (derajat putar berlawanan arah jarum jam: 0/90/180/270, cara). cara: 'osd' | 'garis' | 'ragu' | ''.
    'ragu' = terlihat miring ke samping tapi arahnya tidak bisa dipastikan (dibiarkan, turn 0). Tidak pernah melempar galat."""
    if not (ORIENT and CV_OK):
        return 0, ""
    try:
        t = _osd_turn(im)
        if t is not None:
            return t, "osd" if t else ""
        arr = np.asarray(im.convert("L"))
        if min(arr.shape[:2]) < 300:
            return 0, ""
        bw = _ink_bw(arr)
        if bw is None:
            return 0, ""
        ratio = _cv(bw, 1) / max(_cv(bw, 0), 1e-6)   # > 1: baris mendatar; < 1: baris tegak (halaman miring ke samping)
        if 0.8 <= ratio <= 1.25:
            return 0, ""   # tidak jelas: mungkin bukan halaman bertulisan
        hi = _ink_bw(arr, 1600)   # garis naik-turun butuh resolusi lebih tinggi daripada pengukuran arah baris
        if hi is None:
            return 0, ""
        cands = [hi, np.rot90(hi, 2)] if ratio > 1.25 else [np.rot90(hi, 1), np.rot90(hi, 3)]
        # np.rot90(k=1) memutar berlawanan arah jarum jam; k=3 searah. Skor tegak untuk tiap calon, lalu pilih yang jelas lebih tegak.
        u0 = _updown_ratio(np.ascontiguousarray(cands[0])); u1 = _updown_ratio(np.ascontiguousarray(cands[1]))
        if max(u0, u1) / max(min(u0, u1), 1e-6) < 1.12:
            return 0, ("ragu" if ratio < 0.8 else "")
        best = 0 if u0 > u1 else 1
        if ratio > 1.25:
            return (0, "") if best == 0 else (180, "garis")
        return (90 if best == 0 else 270), "garis"
    except Exception:   # noqa: BLE001
        return 0, ""


def _turn_img(im: Image.Image, deg: int) -> Image.Image:
    return {90: lambda: im.transpose(Image.ROTATE_90), 180: lambda: im.transpose(Image.ROTATE_180), 270: lambda: im.transpose(Image.ROTATE_270)}.get(deg, lambda: im)()


# ---- sudut manual ----
def _manual_quad(corners, w: int, h: int):
    """corners = 4 titik [x, y] dinormalkan 0..1 terhadap gambar (setelah orientasi EXIF) -> array piksel urut TL, TR, BR, BL, atau None bila tidak masuk akal."""
    try:
        pts = np.array([[float(p[0]), float(p[1])] for p in corners], dtype="float32").reshape(4, 2)
    except Exception:   # noqa: BLE001
        return None
    if not np.all(np.isfinite(pts)) or pts.min() < -0.02 or pts.max() > 1.02:
        return None
    pts = np.clip(pts, 0.0, 1.0) * np.array([w - 1, h - 1], dtype="float32")
    q = _order_quad(pts)
    if float(cv2.contourArea(q.reshape(-1, 1, 2))) < 0.05 * w * h or not cv2.isContourConvex(q.reshape(-1, 1, 2).astype("float32")):
        return None   # terlalu kecil atau bersilangan
    for i in range(4):
        v1, v2 = q[i - 1] - q[i], q[(i + 1) % 4] - q[i]
        n = float(np.linalg.norm(v1) * np.linalg.norm(v2))
        if n < 1e-6 or not (20.0 <= float(np.degrees(np.arccos(max(-1.0, min(1.0, float(np.dot(v1, v2)) / n))))) <= 160.0):
            return None   # tiga titik hampir segaris / bentuk gepeng: bukan kertas
    return q


def crop_manual(im: Image.Image, corners):
    """Potong + luruskan perspektif dari 4 sudut pilihan pengguna. Mengembalikan (gambar, True) atau (gambar asli, False) bila gagal / tidak ada OpenCV."""
    if not CV_OK or corners is None:
        return im, False
    try:
        arr = np.asarray(im.convert("RGB")) if im.mode not in ("RGB", "L") else np.asarray(im)
        q = _manual_quad(corners, im.width, im.height)
        if q is None:
            return im, False
        out = _warp_to_quad(arr, q, shrink=1.0)
        return (Image.fromarray(out), True) if out is not None else (im, False)
    except Exception:   # noqa: BLE001
        return im, False


def prepare_page(blob: bytes, label: str = "", mode: str = "asli", straighten: bool = True, corners=None) -> Page:
    """Satu gambar (bytes) -> Page. Orientasi EXIF dihormati, alfa dilebur ke latar putih, ukuran dibatasi MAX_SIDE.
    v148: mode scan + straighten + OpenCV = foto kertas diluruskan dulu (straighten_page), baru diberi tampilan pemindai.
    v151: mode scan-gray / scan-bw / scan-color meratakan cahaya; foto yang terputar 90/180 derajat ditegakkan dulu; corners (4 titik 0..1) = sudut pilihan pengguna
    menggantikan deteksi otomatis."""
    try:
        im = Image.open(io.BytesIO(blob))
        w0, h0 = im.size
        if w0 * h0 > MAX_PIXELS:
            raise DocError("too_big", "%s: gambar terlalu besar (%d x %d piksel)" % (label or "gambar", w0, h0))
        fmt = im.format
        orient = 1
        try:
            orient = int(im.getexif().get(0x0112, 1))
        except Exception:   # noqa: BLE001, S110 - EXIF rusak: pakai orientasi 1
            pass
        im.load()
        src_mode = im.mode   # mode ASLI berkas (sebelum dikonversi): JPEG CMYK tidak boleh ditanam mentah sebagai DeviceRGB
    except DocError:
        raise
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_image", "%s: bukan gambar yang bisa dibaca (%s)" % (label or "gambar", type(e).__name__)) from e
    im = ImageOps.exif_transpose(im)
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        rgba = im.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.getchannel("A"))
        im = bg
    elif im.mode not in ("RGB", "L"):
        im = im.convert("RGB")
    longest = max(im.size)
    resized = longest > MAX_SIDE
    if resized:
        k = MAX_SIDE / longest
        im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    fix, turn, how = "", 0, ""
    scan = mode in SCAN_MODES
    if scan:
        done = False
        if corners is not None:
            im, done = crop_manual(im, corners)
            fix = "manual" if done else ""
        if not done:
            turn, how = detect_turn(im)   # sebelum pelurusan: foto yang terputar ke samping / terbalik dibereskan dulu
            if turn:
                im = _turn_img(im, turn)
            if straighten:
                im, fix = straighten_page(im)
        else:
            turn, how = detect_turn(im)   # halaman hasil potong manual bisa saja terputar
            if turn:
                im = _turn_img(im, turn)
        im = _look(im, mode)
    # JPEG asli yang sudah baik ditanam apa adanya (tanpa kodekan ulang = tidak ada penurunan mutu, file lebih kecil)
    if fmt == "JPEG" and not scan and not resized and orient == 1 and src_mode in ("RGB", "L") and blob[:2] == b"\xff\xd8":
        return Page(_strip_jpeg_meta(blob), im.width, im.height, src_mode == "L", label)   # EXIF (lokasi GPS, kamera) tidak ikut tertanam di PDF / DOCX
    out = io.BytesIO()
    im.save(out, "JPEG", quality=QUALITY, optimize=True)
    return Page(out.getvalue(), im.width, im.height, im.mode == "L", label, fix, turn, how)


def prepare_pages(sources, mode: str = "asli", straighten: bool = True, corners=None):
    """sources = [(label, bytes)]. Mengembalikan (pages, skipped). Gambar yang gagal dilewati, bukan menggagalkan semuanya.
    corners = {label: [[x, y] x4]} (0..1) untuk sudut manual per gambar; label yang tidak ada di kamus memakai deteksi otomatis."""
    if mode not in MODES:
        mode = "asli"
    corners = corners if isinstance(corners, dict) else {}
    pages, skipped = [], []
    for label, blob in sources:
        if len(pages) >= MAX_PAGES:
            skipped.append((label, "melewati batas %d halaman" % MAX_PAGES))
            continue
        try:
            pages.append(prepare_page(blob, label, mode, straighten, corners.get(label)))
        except DocError as e:
            skipped.append((label, e.message))
    if not pages:
        raise DocError("no_images", "Tidak ada gambar yang bisa dipakai." + ((" " + skipped[0][1]) if skipped else ""))
    return pages, skipped


# ----------------------------------------------------------------------------
# PDF (penulis minimal: satu JPEG per halaman, tanpa dependensi)
# ----------------------------------------------------------------------------
A4_W, A4_H = 595.28, 841.89   # poin
MARGIN = 28.0


_TESS_LANG = {"id": "ind", "en": "eng", "ja": "jpn", "jp": "jpn"}


def _tess_langs(lang: str):
    """'id' / 'en' / 'ja' atau kode Tesseract ('ind+eng') -> (string bahasa yang terpasang, catatan atau '')."""
    try:
        import pytesseract  # type: ignore
        have = set(pytesseract.get_languages(config=""))
    except Exception:   # noqa: BLE001
        return "eng", ""
    want = [_TESS_LANG.get(p.strip().lower(), p.strip().lower()) for p in re.split(r"[+,\s]+", str(lang or "id")) if p.strip()] or ["ind"]
    use = [w for w in want if w in have]
    note = ""
    if len(use) < len(want):
        miss = [w for w in want if w not in have]
        note = "Paket bahasa Tesseract belum ada: %s%s." % (", ".join(miss), "; pakai " + "+".join(use) if use else "; pakai eng")
    return ("+".join(use) if use else ("eng" if "eng" in have else "+".join(sorted(have - {"osd"})[:1]) or "eng")), note


def tesseract_words(img: Image.Image, lang: str = "id", timeout: float = 60.0):
    """Gambar halaman -> [(teks, x0, y0, x1, y1)] (piksel gambar). Butuh pytesseract + Tesseract; melempar ImportError / RuntimeError bila tidak ada.
    Pemanggil boleh menyuntik mesin lain (mis. winocr) lewat build(..., ocr=fungsi) dengan tanda tangan yang sama."""
    import pytesseract  # type: ignore
    tl, _ = _tess_langs(lang)
    d = pytesseract.image_to_data(img.convert("L") if img.mode != "L" else img, lang=tl, config="--psm 3", output_type=pytesseract.Output.DICT, timeout=timeout)
    out = []
    for i, t in enumerate(d.get("text", [])):
        t = (t or "").strip()
        if not t:
            continue
        try:
            conf = float(d["conf"][i])
        except (TypeError, ValueError, KeyError):
            conf = -1.0
        if conf < 15:
            continue
        x, y, w, h = int(d["left"][i]), int(d["top"][i]), int(d["width"][i]), int(d["height"][i])
        if w > 0 and h > 0:
            out.append((t[:200], x, y, x + w, y + h))
    return out


def tesseract_ready() -> bool:
    try:
        import pytesseract  # type: ignore
        pytesseract.get_tesseract_version()
        return True
    except Exception:   # noqa: BLE001
        return False


def _text_layer(words, k: float, ox: float, oy: float, ph_img: float, codes: dict) -> bytes:
    """Perintah PDF untuk teks TAK TERLIHAT (render mode 3) tepat di atas tiap kata. k = skala piksel->poin, (ox, oy) = pojok kiri-bawah gambar di halaman.
    Font Type0 Identity-H tanpa glif tertanam + ToUnicode: tidak ada yang tergambar, tapi pencarian, pilih-salin, dan ekstraksi teks bekerja (juga huruf non-Latin)."""
    ops = [b"BT 3 Tr"]
    for text, x0, y0, x1, y1 in words:
        text = "".join(ch for ch in text if ch >= " " and ch not in "\x7f")
        if not text:
            continue
        bw, bh = (x1 - x0) * k, (y1 - y0) * k
        fs = max(1.0, bh * 0.9)
        tz = max(1.0, min(2000.0, 100.0 * bw / (fs * len(text))))   # lebar tiap glif = 1 em (DW 1000): Tz menyesuaikan jumlah huruf ke lebar kotak kata
        hexs = "".join("%04X" % codes.setdefault(ch, len(codes) + 1) for ch in text + " ")   # spasi di ujung: ekstraksi teks memisahkan antarkata
        ops.append(("/F0 %.2f Tf %.1f Tz 1 0 0 1 %.2f %.2f Tm <%s> Tj" % (fs, tz, ox + x0 * k, oy + (ph_img - y1) * k + bh * 0.2, hexs)).encode())
    ops.append(b"ET")
    return b"\n".join(ops)


def _tounicode(codes: dict) -> bytes:
    items = sorted(codes.items(), key=lambda kv: kv[1])
    parts = [b"/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n"
             b"/CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n"]
    for i in range(0, len(items), 100):
        chunk = items[i:i + 100]
        parts.append(b"%d beginbfchar\n" % len(chunk))
        for ch, c in chunk:
            parts.append(("<%04X> <%s>\n" % (c, ch.encode("utf-16-be").hex().upper())).encode())
        parts.append(b"endbfchar\n")
    parts.append(b"endcmap CMapName currentdict /CMap defineresource pop end end")
    return b"".join(parts)


def _pdf_str(s: str) -> bytes:
    """String PDF dalam UTF-16BE (aman untuk huruf non-Latin)."""
    return b"(" + (b"\xfe\xff" + s.encode("utf-16-be")).replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)") + b")"


def make_pdf(pages, size: str = "a4", title: str = "") -> bytes:
    objs: list[bytes] = []   # objs[i] = isi objek nomor i+1

    def add(b: bytes) -> int:
        objs.append(b)
        return len(objs)

    add(b"")   # 1 = Catalog (diisi belakangan)
    add(b"")   # 2 = Pages (diisi belakangan)
    kids = []
    has_text = any(getattr(p, "words", None) for p in pages)
    codes: dict = {}
    font_id = 0
    if has_text:   # v151: font untuk teks tak terlihat; isinya diisi setelah semua halaman (butuh daftar huruf lengkap)
        font_id = add(b"")
        add(b"")   # font_id + 1 = CIDFont
        add(b"")   # font_id + 2 = FontDescriptor
        add(b"")   # font_id + 3 = ToUnicode
    for p in pages:
        if size == "asli":
            pw, ph = p.w * 0.75, p.h * 0.75   # 96 dpi -> poin
            x, y, dw, dh = 0.0, 0.0, pw, ph
        else:
            pw, ph = (A4_H, A4_W) if p.w > p.h else (A4_W, A4_H)
            aw, ah = pw - 2 * MARGIN, ph - 2 * MARGIN
            k = min(aw / p.w, ah / p.h)
            dw, dh = p.w * k, p.h * k
            x, y = (pw - dw) / 2, (ph - dh) / 2
        img = add(("<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace /%s /BitsPerComponent 8 /Filter /DCTDecode /Length %d >>\nstream\n"
                   % (p.w, p.h, "DeviceGray" if p.gray else "DeviceRGB", len(p.jpeg))).encode() + p.jpeg + b"\nendstream")
        content = ("q %.2f 0 0 %.2f %.2f %.2f cm /Im0 Do Q" % (dw, dh, x, y)).encode()
        fonts = b""
        if getattr(p, "words", None):
            content += b"\n" + _text_layer(p.words, dw / p.w, x, y, p.h, codes)
            fonts = (" /Font << /F0 %d 0 R >>" % font_id).encode()
        cs = add(b"<< /Length %d >>\nstream\n" % len(content) + content + b"\nendstream")
        pg = add(("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2f %.2f] /Resources << /XObject << /Im0 %d 0 R >>%s >> /Contents %d 0 R >>"
                  % (pw, ph, img, fonts.decode(), cs)).encode())
        kids.append(pg)
    if has_text:
        tu = _tounicode(codes)
        objs[font_id - 1] = ("<< /Type /Font /Subtype /Type0 /BaseFont /IrisGlyphless /Encoding /Identity-H /DescendantFonts [%d 0 R] /ToUnicode %d 0 R >>" % (font_id + 1, font_id + 3)).encode()
        objs[font_id] = ("<< /Type /Font /Subtype /CIDFontType2 /BaseFont /IrisGlyphless /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> "
                         "/FontDescriptor %d 0 R /DW 1000 /CIDToGIDMap /Identity >>" % (font_id + 2)).encode()
        objs[font_id + 1] = b"<< /Type /FontDescriptor /FontName /IrisGlyphless /Flags 4 /FontBBox [0 0 1000 1000] /ItalicAngle 0 /Ascent 1000 /Descent 0 /CapHeight 1000 /StemV 80 >>"
        objs[font_id + 2] = b"<< /Length %d >>\nstream\n" % len(tu) + tu + b"\nendstream"
    objs[0] = b"<< /Type /Catalog /Pages 2 0 R >>"
    objs[1] = ("<< /Type /Pages /Kids [%s] /Count %d >>" % (" ".join("%d 0 R" % k for k in kids), len(kids))).encode()
    now = datetime.now(timezone.utc).strftime("D:%Y%m%d%H%M%SZ")
    info = add(b"<< /Title " + _pdf_str(title or "Dokumen Iris") + b" /Author " + _pdf_str(AUTHOR) + b" /Creator " + _pdf_str("Iris (" + CREDIT + ")")
               + b" /Producer " + _pdf_str("iris_docs.py") + b" /CreationDate (" + now.encode() + b") >>")
    out = io.BytesIO()
    out.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offs = []
    for i, body in enumerate(objs, 1):
        offs.append(out.tell())
        out.write(b"%d 0 obj\n" % i + body + b"\nendobj\n")
    xref = out.tell()
    out.write(b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1))
    for o in offs:
        out.write(b"%010d 00000 n \n" % o)
    out.write(b"trailer\n<< /Size %d /Root 1 0 R /Info %d 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, info, xref))
    return out.getvalue()


# ----------------------------------------------------------------------------
# DOCX baru (OOXML tulisan tangan; tanpa python-docx)
# ----------------------------------------------------------------------------
EMU_CM = 360000
CONTENT_W_CM, CONTENT_H_CM = 15.92, 24.2   # A4 dikurangi margin 2,54 cm; sisakan sedikit ruang bawah


def make_docx(pages, title: str = "", captions=None) -> bytes:
    """Satu gambar per halaman, A4 tegak. title = judul di halaman pertama (opsional). captions = teks pendek per halaman (opsional)."""
    caps = list(captions or [])
    body = []
    if title:
        body.append('<w:p><w:pPr><w:spacing w:after="240"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r></w:p>' % _xml_text(title))
    for i, p in enumerate(pages):
        ch = CONTENT_H_CM - (2.0 if (title and i == 0) else 0) - (1.2 if i < len(caps) and caps[i] else 0)
        k = min(CONTENT_W_CM / p.w, ch / p.h)
        cx, cy = int(p.w * k * EMU_CM), int(p.h * k * EMU_CM)
        n = i + 1
        body.append(
            '<w:p><w:pPr><w:jc w:val="center"/>%s</w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">'
            '<wp:extent cx="%d" cy="%d"/><wp:docPr id="%d" name="Gambar %d"/>'
            '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'
            '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="%d" name="gambar%d.jpg"/><pic:cNvPicPr/></pic:nvPicPr>'
            '<pic:blipFill><a:blip r:embed="rImg%d"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>'
            '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="%d" cy="%d"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>'
            '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
            % ("" if i == 0 and not title else '<w:pageBreakBefore/>' if i else "", cx, cy, n, n, n, n, n, cx, cy))
        if i < len(caps) and caps[i]:
            body.append('<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:i/><w:sz w:val="20"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r></w:p>' % _xml_text(caps[i]))
    sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'
    doc = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" '
           'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
           'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>%s%s</w:body></w:document>' % ("".join(body), sect))
    rels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">%s</Relationships>'
            % "".join('<Relationship Id="rImg%d" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/gambar%d.jpg"/>' % (i, i)
                      for i in range(1, len(pages) + 1)))
    ctypes = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
              '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
              '<Default Extension="jpg" ContentType="image/jpeg"/>'
              '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
              '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>')
    root = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>')
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    core = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
            '<dc:title>%s</dc:title><dc:creator>%s</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">%s</dcterms:created></cp:coreProperties>'
            % (_xml_text(title or "Dokumen Iris"), AUTHOR, now))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", ctypes)
        z.writestr("_rels/.rels", root)
        z.writestr("docProps/core.xml", core)
        z.writestr("word/document.xml", doc)
        z.writestr("word/_rels/document.xml.rels", rels)
        for i, p in enumerate(pages, 1):
            z.writestr("word/media/gambar%d.jpg" % i, p.jpeg, compress_type=zipfile.ZIP_STORED)   # JPEG sudah terkompres
    return out.getvalue()


def append_to_docx(docx_bytes: bytes, pages, page_break: bool = True) -> bytes:
    """Tambahkan gambar ke AKHIR .docx yang sudah ada (salinan baru; berkas asli tidak disentuh). Butuh python-docx."""
    try:
        import docx   # type: ignore
        from docx.shared import Cm
    except ImportError as err:
        raise DocError("need_docx", "Menambah ke .docx yang sudah ada butuh python-docx. Jalankan: pip install python-docx") from err
    try:
        if len(docx_bytes) > MAX_BYTES:
            raise DocError("too_big", "File .docx terlalu besar.")
        d = docx.Document(io.BytesIO(docx_bytes))
    except DocError:
        raise
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_docx", "File .docx tidak bisa dibuka (%s). Pastikan formatnya .docx, bukan .doc lama." % type(e).__name__) from e
    try:
        sec = d.sections[-1]
        avail_w = (sec.page_width - sec.left_margin - sec.right_margin) / 360000.0
        avail_h = (sec.page_height - sec.top_margin - sec.bottom_margin) / 360000.0 - 1.0
    except Exception:   # noqa: BLE001
        avail_w, avail_h = CONTENT_W_CM, CONTENT_H_CM
    avail_w, avail_h = max(avail_w, 3.0), max(avail_h, 3.0)
    for i, p in enumerate(pages):
        par = d.add_paragraph()
        par.alignment = 1
        if page_break and (i > 0 or len(d.paragraphs) > 1):
            par.paragraph_format.page_break_before = True
        k = min(avail_w / p.w, avail_h / p.h)
        par.add_run().add_picture(io.BytesIO(p.jpeg), width=Cm(p.w * k), height=Cm(p.h * k))
    out = io.BytesIO()
    d.save(out)
    return out.getvalue()


# ----------------------------------------------------------------------------
# DOCX dari TEKS (hasil /ocr, v147): paragraf yang bisa diedit, tanpa gambar. Juga OOXML tulisan tangan (tanpa python-docx).
# ----------------------------------------------------------------------------
_XML_BAD_RE = re.compile("[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]")   # karakter yang dilarang XML 1.0; OCR kadang menghasilkannya


def _xml_text(s: str) -> str:
    return _xml_escape(_XML_BAD_RE.sub("", s))


def _runs(line: str, rpr: str = "") -> str:
    """Satu baris teks -> run Word; tab jadi <w:tab/>."""
    out = []
    for i, seg in enumerate(line.split("\t")):
        if i:
            out.append("<w:r>%s<w:tab/></w:r>" % rpr)
        if seg:
            out.append('<w:r>%s<w:t xml:space="preserve">%s</w:t></w:r>' % (rpr, _xml_text(seg)))
    return "".join(out)


def _package_docx(body, title: str = "", fallback: str = "Hasil OCR Iris") -> bytes:
    """v151: kemasan .docx bersama (styles, rels, core). body = daftar potongan XML paragraf / tabel."""
    sect = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>'
    doc = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
           '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>%s%s</w:body></w:document>' % ("".join(body), sect))
    styles = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
              '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault>'
              '<w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>'
              '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>')
    ctypes = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
              '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
              '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
              '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
              '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>')
    root = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
            '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>')
    drels = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
             '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>')
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    core = ('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" '
            'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
            '<dc:title>%s</dc:title><dc:creator>%s</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">%s</dcterms:created></cp:coreProperties>'
            % (_xml_text(title or fallback), AUTHOR, now))
    out = io.BytesIO()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", ctypes)
        z.writestr("_rels/.rels", root)
        z.writestr("docProps/core.xml", core)
        z.writestr("word/document.xml", doc)
        z.writestr("word/styles.xml", styles)
        z.writestr("word/_rels/document.xml.rels", drels)
    return out.getvalue()


def make_text_docx(sections, title: str = "") -> bytes:
    """sections = [(judul_bagian atau None, teks)]. Teks dipisah paragraf di baris kosong; baris tunggal di dalam paragraf jadi
    pemenggalan baris (<w:br/>). Bagian ke-2 dan seterusnya mulai di halaman baru. title = judul di halaman pertama (opsional)."""
    body = []
    if title:
        body.append('<w:p><w:pPr><w:spacing w:after="240"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r></w:p>' % _xml_text(title))
    first = True
    for heading, text in sections:
        brk = "" if first else "<w:pageBreakBefore/>"
        first = False
        if heading:
            body.append('<w:p><w:pPr>%s<w:keepNext/><w:spacing w:after="120"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="26"/></w:rPr><w:t xml:space="preserve">%s</w:t></w:r></w:p>' % (brk, _xml_text(heading)))
            brk = ""
        paras = [p for p in re.split(r"\n\s*\n", str(text or "").replace("\r\n", "\n").replace("\r", "\n")) if p.strip()]
        if not paras:
            paras = [""]
        for p in paras:
            lines = p.split("\n")
            runs = []
            for j, ln in enumerate(lines):
                if j:
                    runs.append("<w:r><w:br/></w:r>")
                runs.append(_runs(ln))
            body.append("<w:p><w:pPr>%s</w:pPr>%s</w:p>" % (brk, "".join(runs)))
            brk = ""
    return _package_docx(body, title)


def build_text_docx(sections, title: str = "") -> Result:
    """Pintu masuk untuk /ocr word. sections = [(judul atau None, teks)]. Result.pages = jumlah bagian (satu per gambar)."""
    secs = [(h, t) for h, t in (sections or []) if str(t or "").strip()]
    if not secs:
        raise DocError("no_text", "Tidak ada teks untuk dimasukkan ke dokumen.")
    data = make_text_docx(secs, title)
    if len(data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (len(data) >> 20, MAX_BYTES >> 20))
    return Result(data, ".docx", len(secs))


# ----------------------------------------------------------------------------
# v151 (by: KangJiho): /notulen. Transkrip rapat -> notulen terstruktur -> .docx
# ----------------------------------------------------------------------------
MINUTES_LIMITS = {"ringkasan": 1500, "keputusan": 30, "tugas": 40, "pembahasan": 30, "terbuka": 20, "peserta": 30}


def _clip(v, n: int) -> str:
    return " ".join(_XML_BAD_RE.sub("", str(v or "")).split())[:n].strip()


def parse_llm_json(text: str):
    """Ambil objek JSON dari balasan model (boleh berpagar ```json atau berbasa-basi). Mengembalikan dict atau None."""
    import json
    t = str(text or "").strip()
    a, b = t.find("{"), t.rfind("}")
    if a < 0 or b <= a:
        return None
    try:
        obj = json.loads(t[a:b + 1])
    except ValueError:
        return None
    return obj if isinstance(obj, dict) else None


def _list_of(v, n: int, width: int) -> list:
    if isinstance(v, str):
        v = [v]
    if not isinstance(v, list):
        return []
    out = []
    for x in v:
        if isinstance(x, dict):   # model kadang mengirim {"poin": "..."}
            x = next((y for y in x.values() if isinstance(y, str)), "")
        t = _clip(x, width)
        if t and t not in out:
            out.append(t)
        if len(out) >= n:
            break
    return out


def normalize_minutes(raw) -> dict:
    """Bersihkan keluaran model jadi {ringkasan, pembahasan[], keputusan[], tugas[{apa,siapa,tenggat}], terbuka[], peserta[]}.
    Semua dipotong dan dibersihkan; tugas tanpa isi dibuang. Kosong total = DocError."""
    L = MINUTES_LIMITS
    raw = raw if isinstance(raw, dict) else {}
    tugas = []
    items = raw.get("tugas")
    for it in (items if isinstance(items, list) else []):
        if isinstance(it, str):
            it = {"apa": it}
        if not isinstance(it, dict):
            continue
        apa = _clip(it.get("apa") or it.get("tugas") or it.get("task"), 300)
        if not apa:
            continue
        tugas.append({"apa": apa, "siapa": _clip(it.get("siapa") or it.get("pj") or it.get("owner"), 80), "tenggat": _clip(it.get("tenggat") or it.get("deadline"), 60)})
        if len(tugas) >= L["tugas"]:
            break
    m = {"ringkasan": _clip(raw.get("ringkasan"), L["ringkasan"]), "pembahasan": _list_of(raw.get("pembahasan"), L["pembahasan"], 400),
         "keputusan": _list_of(raw.get("keputusan"), L["keputusan"], 400), "tugas": tugas,
         "terbuka": _list_of(raw.get("terbuka"), L["terbuka"], 300), "peserta": _list_of(raw.get("peserta"), L["peserta"], 80)}
    if not (m["ringkasan"] or m["pembahasan"] or m["keputusan"] or m["tugas"]):
        raise DocError("no_content", "Model tidak menghasilkan isi notulen. Coba lagi, atau cek apakah rekamannya berisi pembicaraan.")
    return m


def _p(text: str, rpr: str = "", ppr: str = "") -> str:
    return "<w:p><w:pPr>%s</w:pPr>%s</w:p>" % (ppr, _runs(text, rpr))


def _heading(text: str) -> str:
    return _p(text, '<w:rPr><w:b/><w:sz w:val="26"/></w:rPr>', '<w:keepNext/><w:spacing w:before="240" w:after="100"/>')


def _bullets(items) -> list:
    return [_p("\u2022\t" + t, "", '<w:tabs><w:tab w:val="left" w:pos="567"/></w:tabs><w:spacing w:after="60"/><w:ind w:left="567" w:hanging="283"/>') for t in items]


def _cell(text: str, w: int, head: bool = False) -> str:
    shd = '<w:shd w:val="clear" w:color="auto" w:fill="E7E6E6"/>' if head else ""
    rpr = "<w:rPr><w:b/></w:rPr>" if head else ""
    return '<w:tc><w:tcPr><w:tcW w:w="%d" w:type="dxa"/>%s</w:tcPr>%s</w:tc>' % (w, shd, _p(text, rpr, '<w:spacing w:after="40"/>'))


def _task_table(tugas) -> str:
    cols = [("No", 600), ("Tugas", 4826), ("Penanggung jawab", 2000), ("Tenggat", 1600)]
    bd = "".join('<w:%s w:val="single" w:sz="4" w:space="0" w:color="808080"/>' % e for e in ("top", "left", "bottom", "right", "insideH", "insideV"))
    rows = ['<w:tr><w:trPr><w:tblHeader/></w:trPr>%s</w:tr>' % "".join(_cell(n, w, True) for n, w in cols)]
    for i, t in enumerate(tugas, 1):
        cells = [str(i), t["apa"], t["siapa"] or "(belum ditentukan)", t["tenggat"] or "-"]
        rows.append('<w:tr><w:trPr><w:cantSplit/></w:trPr>%s</w:tr>' % "".join(_cell(c, w) for c, (_, w) in zip(cells, cols)))
    grid = "".join('<w:gridCol w:w="%d"/>' % w for _, w in cols)
    return ('<w:tbl><w:tblPr><w:tblW w:w="9026" w:type="dxa"/><w:tblBorders>%s</w:tblBorders><w:tblLayout w:type="fixed"/>'
            '<w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>%s</w:tblGrid>%s</w:tbl>' % (bd, grid, "".join(rows)))


def make_minutes_docx(m: dict, title: str = "", date: str = "", source: str = "", peserta=None, transcript: str = "") -> bytes:
    """m = hasil normalize_minutes. peserta (daftar dari pengguna) menggantikan tebakan model. transcript (opsional) jadi lampiran di halaman baru."""
    body = [_p(title or "Notulen Rapat", '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr>', '<w:spacing w:after="120"/>')]
    ps = _list_of(peserta, MINUTES_LIMITS["peserta"], 80) or m.get("peserta") or []
    for k, v in (("Tanggal", date), ("Sumber rekaman", source), ("Peserta", ", ".join(ps))):
        if v:
            body.append(_p("%s: %s" % (k, v), "", '<w:spacing w:after="40"/>'))
    if m["ringkasan"]:
        body += [_heading("Ringkasan"), _p(m["ringkasan"])]
    if m["pembahasan"]:
        body += [_heading("Pokok pembahasan")] + _bullets(m["pembahasan"])
    if m["keputusan"]:
        body += [_heading("Keputusan")] + _bullets(m["keputusan"])
    if m["tugas"]:
        body += [_heading("Tugas tindak lanjut"), _task_table(m["tugas"]), _p("")]
    if m["terbuka"]:
        body += [_heading("Belum terselesaikan")] + _bullets(m["terbuka"])
    body.append(_p("Draf otomatis dari transkrip suara; periksa kembali nama, angka, dan tenggat sebelum dibagikan.", '<w:rPr><w:i/><w:sz w:val="18"/></w:rPr>', '<w:spacing w:before="360"/>'))
    if transcript.strip():
        body.append(_p("Lampiran: transkrip", '<w:rPr><w:b/><w:sz w:val="26"/></w:rPr>', '<w:pageBreakBefore/><w:keepNext/><w:spacing w:after="120"/>'))
        body += [_p(ln, '<w:rPr><w:sz w:val="20"/></w:rPr>', '<w:spacing w:after="40"/>') for ln in transcript.replace("\r", "").split("\n") if ln.strip()]
    return _package_docx(body, title or "Notulen Rapat", "Notulen Rapat")


def build_minutes(raw, title: str = "", date: str = "", source: str = "", peserta=None, transcript: str = "") -> Result:
    """Pintu masuk /notulen. raw = dict dari model. Result.pages = jumlah tugas tindak lanjut (dipakai kartu hasil); Result.minutes = isi yang sudah dibersihkan."""
    m = normalize_minutes(raw)
    data = make_minutes_docx(m, title, date, source, peserta, transcript)
    if len(data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (len(data) >> 20, MAX_BYTES >> 20))
    r = Result(data, ".docx", len(m["tugas"]))
    r.minutes = m   # type: ignore[attr-defined]
    return r


# ----------------------------------------------------------------------------
# v153 (by: KangJiho): /surat. Surat resmi dari isian (tanpa model) -> .docx satu halaman A4; v154: atau .pdf (reportlab, tata letak sama)
# ----------------------------------------------------------------------------
LETTER_TYPES = {
    "permohonan": {"hal": "Permohonan", "tutup": "Demikian surat permohonan ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih."},
    "izin": {"hal": "Permohonan Izin", "tutup": "Demikian surat ini kami sampaikan. Besar harapan kami agar permohonan ini dapat dipertimbangkan. Atas perhatian Bapak/Ibu, kami ucapkan terima kasih."},
    "undangan": {"hal": "Undangan", "tutup": "Demikian undangan ini kami sampaikan. Atas kehadiran Bapak/Ibu, kami ucapkan terima kasih."},
    "pengantar": {"hal": "Pengantar", "tutup": "Demikian surat pengantar ini kami buat untuk dipergunakan sebagaimana mestinya."},
}
LETTER_LIMITS = {"nomor": 80, "tanggal": 60, "lampiran": 60, "perihal": 120, "kepada": 300, "tempat": 80, "instansi": 120, "alamat": 200, "kota": 60,
                 "ttd": 80, "jabatan": 120, "pembuka": 400, "isi": 3000, "rincian": 800, "tutup": 400, "tembusan": 300}
_BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]
_LF = '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>%s<w:sz w:val="%d"/>%s</w:rPr>'


def _lr(bold: bool = False, size: int = 24, extra: str = "") -> str:
    return _LF % ("<w:b/>" if bold else "", size, extra)   # extra (mis. garis bawah) harus setelah <w:sz> menurut skema OOXML


def _split_parts(v, n: int) -> list:
    """Teks isian -> daftar bagian; pemisah: baris baru atau ' | '."""
    return [_clip(x, 1200) for x in re.split(r"\n|\s\|\s", str(v or "").replace("\r", "")) if _clip(x, 1200)][:n]


def make_letter_docx(jenis: str, f: dict) -> bytes:
    """f = isian yang sudah dibersihkan (lihat build_letter). Teks disusun sebagai paragraf Word yang bisa diedit."""
    T = LETTER_TYPES[jenis]
    just = '<w:jc w:val="both"/>'
    body = []
    if f["instansi"]:
        body.append(_p(f["instansi"].upper(), _lr(True, 28), '<w:jc w:val="center"/><w:spacing w:after="0"/>'))
        if f["alamat"]:
            body.append(_p(f["alamat"], _lr(False, 20), '<w:jc w:val="center"/><w:spacing w:after="0"/>'))
        body.append('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="1" w:color="000000"/></w:pBdr><w:spacing w:after="160"/></w:pPr></w:p>')
    when = ", ".join(x for x in (f["kota"], f["tanggal"]) if x)
    body.append(_p(when, _lr(), '<w:jc w:val="right"/><w:spacing w:after="200"/>'))
    tab = '<w:tabs><w:tab w:val="left" w:pos="1417"/></w:tabs><w:spacing w:after="0"/><w:ind w:left="1417" w:hanging="1417"/>'
    for k, v in (("Nomor", f["nomor"]), ("Lampiran", f["lampiran"]), ("Hal", f["perihal"])):
        if v:
            body.append(_p("%s\t: %s" % (k, v), _lr(k == "Hal"), tab))
    body.append(_p("", _lr(), '<w:spacing w:after="120"/>'))
    kep = _split_parts(f["kepada"], 5)
    body.append(_p("Yth. " + (kep[0] if kep else "Bapak/Ibu"), _lr(), '<w:spacing w:after="0"/>'))
    for x in kep[1:]:
        body.append(_p(x, _lr(), '<w:spacing w:after="0"/>'))
    body.append(_p("di", _lr(), '<w:spacing w:after="0"/>'))
    body.append(_p("\t" + (f["tempat"] or "Tempat"), _lr(), '<w:tabs><w:tab w:val="left" w:pos="567"/></w:tabs><w:spacing w:after="200"/>'))
    body.append(_p("Dengan hormat,", _lr(), '<w:spacing w:after="120"/>'))
    para = '<w:spacing w:after="120" w:line="288" w:lineRule="auto"/>' + just + '<w:ind w:firstLine="709"/>'
    if f["pembuka"]:
        body.append(_p(f["pembuka"], _lr(), para))
    for x in _split_parts(f["isi"], 10):
        body.append(_p(x, _lr(), para))
    for x in _split_parts(f["rincian"], 12):   # "Label: nilai" -> baris bertab
        a, _s, b = x.partition(":")
        body.append(_p(("%s\t: %s" % (a.strip(), b.strip())) if _s else x, _lr(),
                       '<w:tabs><w:tab w:val="left" w:pos="2268"/></w:tabs><w:spacing w:after="0"/><w:ind w:left="2268" w:hanging="1559"/>'))
    body.append(_p(f["tutup"] or T["tutup"], _lr(), '<w:spacing w:before="160" w:after="240" w:line="288" w:lineRule="auto"/>' + just + '<w:ind w:firstLine="709"/>'))
    sig = '<w:keepNext/><w:spacing w:after="0"/><w:ind w:left="5103"/>'
    body.append(_p("Hormat kami,", _lr(), sig))
    if f["jabatan"]:
        body.append(_p(f["jabatan"], _lr(), sig))
    body.append(_p("", _lr(), '<w:keepNext/><w:spacing w:after="0" w:before="1100"/>'))
    if f["ttd"]:
        body.append(_p(f["ttd"], _lr(True, 24, "<w:u w:val=\"single\"/>"), '<w:spacing w:after="0"/><w:ind w:left="5103"/>'))
    else:
        body.append(_p("(............................)", _lr(), '<w:spacing w:after="0"/><w:ind w:left="5103"/>'))
    tem = _split_parts(f["tembusan"], 8)
    if tem:
        body.append(_p("Tembusan:", _lr(False, 20), '<w:keepNext/><w:spacing w:before="240" w:after="0"/>'))
        for i, x in enumerate(tem, 1):
            body.append(_p("%d. %s" % (i, x), _lr(False, 20), '<w:spacing w:after="0"/>'))
    return _package_docx(body, "Surat " + T["hal"], "Surat")


def _need_reportlab():
    try:
        import reportlab  # type: ignore  # noqa: F401
    except ImportError as err:
        raise DocError("need_reportlab", "Surat PDF butuh reportlab. Jalankan: pip install reportlab (atau pakai /surat tanpa kata pdf untuk Word).") from err


def _pdf_txt(v: str) -> str:
    """Teks untuk Paragraph reportlab: escape XML, baris baru jadi <br/>, dan karakter di luar WinAnsi (cp1252) diganti '?' (font standar Times tidak punya glyph-nya)."""
    v = str(v or "").encode("cp1252", "replace").decode("cp1252")
    return _xml_escape(v).replace("\n", "<br/>")


def make_letter_pdf(jenis: str, f: dict) -> bytes:
    """Tata letak sama dengan make_letter_docx (A4, margin 2,54 cm, Times 12 pt), digambar langsung dengan reportlab. f = isian yang sudah dibersihkan."""
    _need_reportlab()
    from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_RIGHT  # type: ignore
    from reportlab.lib.pagesizes import A4  # type: ignore
    from reportlab.lib.styles import ParagraphStyle  # type: ignore
    from reportlab.platypus import HRFlowable, Indenter, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle  # type: ignore

    T = LETTER_TYPES[jenis]
    base = dict(fontName="Times-Roman", fontSize=12, leading=15, spaceAfter=0)
    P = lambda name, **k: ParagraphStyle(name, **{**base, **k})
    s_n, s_r = P("n"), P("r", alignment=TA_RIGHT)
    s_j = P("j", alignment=TA_JUSTIFY, firstLineIndent=35.4, leading=17, spaceAfter=6)
    s_small = P("s", fontSize=10, leading=12)
    flow = []
    if f["instansi"]:
        flow.append(Paragraph("<b>%s</b>" % _pdf_txt(f["instansi"].upper()), P("k1", alignment=TA_CENTER, fontName="Times-Bold", fontSize=14, leading=17)))
        if f["alamat"]:
            flow.append(Paragraph(_pdf_txt(f["alamat"]), P("k2", alignment=TA_CENTER, fontSize=10, leading=12)))
        flow.append(HRFlowable(width="100%", thickness=1.5, color="black", spaceBefore=3, spaceAfter=8))
    when = ", ".join(x for x in (f["kota"], f["tanggal"]) if x)
    flow.append(Paragraph(_pdf_txt(when), s_r))
    flow.append(Spacer(1, 10))
    rows = [(k, v) for k, v in (("Nomor", f["nomor"]), ("Lampiran", f["lampiran"]), ("Hal", f["perihal"])) if v]
    if rows:
        t = Table([[Paragraph(k, s_n), Paragraph(": " + (("<b>%s</b>" % _pdf_txt(v)) if k == "Hal" else _pdf_txt(v)), s_n)] for k, v in rows], colWidths=[70.85, 380])
        t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        t.hAlign = "LEFT"
        flow.append(t)
    flow.append(Spacer(1, 6))
    kep = _split_parts(f["kepada"], 5)
    flow.append(Paragraph("Yth. " + _pdf_txt(kep[0] if kep else "Bapak/Ibu"), s_n))
    for x in kep[1:]:
        flow.append(Paragraph(_pdf_txt(x), s_n))
    flow.append(Paragraph("di", s_n))
    flow.append(Paragraph(_pdf_txt(f["tempat"] or "Tempat"), P("tm", leftIndent=28.35, spaceAfter=10)))
    flow.append(Paragraph("Dengan hormat,", P("dh", spaceAfter=6)))
    if f["pembuka"]:
        flow.append(Paragraph(_pdf_txt(f["pembuka"]), s_j))
    for x in _split_parts(f["isi"], 10):
        flow.append(Paragraph(_pdf_txt(x), s_j))
    rin = []
    for x in _split_parts(f["rincian"], 12):
        a, sep, b = x.partition(":")
        rin.append([Paragraph(_pdf_txt(a.strip()), s_n), Paragraph(": " + _pdf_txt(b.strip()), s_n)] if sep else [Paragraph(_pdf_txt(x), s_n), ""])
    if rin:
        flow.append(Indenter(left=35.4))
        t = Table(rin, colWidths=[78, 336])
        t.setStyle(TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        t.hAlign = "LEFT"
        flow.append(t)
        flow.append(Indenter(left=-35.4))
    flow.append(Paragraph(_pdf_txt(f["tutup"] or T["tutup"]), P("tp", alignment=TA_JUSTIFY, firstLineIndent=35.4, leading=17, spaceBefore=8, spaceAfter=12)))
    sig = [Paragraph("Hormat kami,", P("sg1", leftIndent=255))]
    if f["jabatan"]:
        sig.append(Paragraph(_pdf_txt(f["jabatan"]), P("sg2", leftIndent=255)))
    sig.append(Spacer(1, 55))
    if f["ttd"]:
        sig.append(Paragraph("<b><u>%s</u></b>" % _pdf_txt(f["ttd"]), P("sg3", leftIndent=255)))
    else:
        sig.append(Paragraph("(............................)", P("sg3", leftIndent=255)))
    flow.append(KeepTogether(sig))
    tem = _split_parts(f["tembusan"], 8)
    if tem:
        flow.append(Spacer(1, 12))
        flow.append(KeepTogether([Paragraph("Tembusan:", s_small)] + [Paragraph("%d. %s" % (i, _pdf_txt(x)), s_small) for i, x in enumerate(tem, 1)]))
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=72, rightMargin=72, topMargin=72, bottomMargin=72, title=_pdf_txt("Surat " + T["hal"]), author="Iris")
    doc.build(flow)
    return buf.getvalue()


def build_letter(jenis: str, raw: dict, out: str = "docx") -> Result:
    """Pintu masuk /surat. jenis = kunci LETTER_TYPES; raw = isian dari pengguna (teks apa adanya, dibersihkan di sini).
    Wajib: kepada dan isi (atau rincian untuk undangan). Tanggal bawaan = hari ini. Result.pages = 1 (kartu hasil). out = "docx" (bawaan) atau "pdf" (v154, butuh reportlab)."""
    jenis = str(jenis or "").strip().lower()
    if jenis not in LETTER_TYPES:
        raise DocError("bad_type", "Jenis surat tidak dikenal: %s. Pilih: %s." % (_clip(jenis, 30) or "(kosong)", ", ".join(LETTER_TYPES)))
    raw = raw if isinstance(raw, dict) else {}
    f = {}
    for k, n in LETTER_LIMITS.items():
        v = str(raw.get(k) or "")
        f[k] = (_XML_BAD_RE.sub("", v).replace("\r", "").strip()[:n]) if k in ("kepada", "isi", "rincian", "tembusan") else _clip(v, n)
    if not f["kepada"]:
        raise DocError("no_to", "Isi tujuan surat dulu: kepada \"Kepala BPDAS Serayu Opak Progo\".")
    if not (f["isi"] or (jenis == "undangan" and f["rincian"])):
        raise DocError("no_body", "Isi suratnya masih kosong: isi \"paragraf 1 | paragraf 2\" (undangan boleh hanya rincian).")
    if not f["perihal"]:
        f["perihal"] = LETTER_TYPES[jenis]["hal"]
    if not f["tanggal"]:
        d = datetime.now()
        f["tanggal"] = "%d %s %d" % (d.day, _BULAN[d.month - 1], d.year)
    pdf = str(out or "docx").strip().lower() == "pdf"   # v154: /surat ... pdf
    data = make_letter_pdf(jenis, f) if pdf else make_letter_docx(jenis, f)
    if len(data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (len(data) >> 20, MAX_BYTES >> 20))
    r = Result(data, ".pdf" if pdf else ".docx", 1)
    r.letter = f   # type: ignore[attr-defined]
    return r


# ----------------------------------------------------------------------------
# Gabung PDF
# ----------------------------------------------------------------------------
def merge_pdfs(blobs) -> tuple[bytes, int]:
    """blobs = [(label, bytes)]. Mengembalikan (pdf, jumlah halaman). Butuh pypdf. PDF berkata sandi ditolak (tidak ditebak / dibuka)."""
    try:
        from pypdf import PdfReader, PdfWriter   # type: ignore
    except ImportError as err:
        raise DocError("need_pypdf", "Gabung PDF butuh pypdf. Jalankan: pip install pypdf") from err
    if len(blobs) < 2:
        raise DocError("few", "Gabung PDF butuh minimal 2 berkas PDF.")
    w, n = PdfWriter(), 0
    for label, b in blobs:
        try:
            r = PdfReader(io.BytesIO(b))
            if r.is_encrypted:
                raise DocError("encrypted", "%s: PDF berkata sandi tidak bisa digabung." % label)
            for pg in r.pages:
                if n >= MAX_PAGES * 5:
                    raise DocError("too_many", "Halaman gabungan terlalu banyak (maks %d)." % (MAX_PAGES * 5))
                w.add_page(pg)
                n += 1
        except DocError:
            raise
        except Exception as e:   # noqa: BLE001
            raise DocError("bad_pdf", "%s: PDF tidak bisa dibaca (%s)." % (label, type(e).__name__)) from e
    try:
        w.add_metadata({"/Author": AUTHOR, "/Creator": "Iris (" + CREDIT + ")"})
    except Exception:   # noqa: BLE001, S110 - metadata hanya hiasan
        pass
    out = io.BytesIO()
    w.write(out)
    return out.getvalue(), n


# ----------------------------------------------------------------------------
# Pintu masuk tingkat atas
# ----------------------------------------------------------------------------
_WIN_RESERVED = {"CON", "PRN", "AUX", "NUL"} | {"COM%d" % i for i in range(1, 10)} | {"LPT%d" % i for i in range(1, 10)}


def safe_name(name: str, fallback: str) -> str:
    """Nama berkas dasar (tanpa ekstensi, tanpa path)."""
    b = os.path.basename(str(name or "").replace("\\", "/"))
    b = re.sub(r"\.(pdf|docx?|zip|jpe?g|png|webp)$", "", b, flags=re.I)
    b = re.sub(r"[\\/:*?\"<>|\x00-\x1f]", "_", b).strip(" .")[:80]
    if b.split(".")[0].upper() in _WIN_RESERVED:
        b = "_" + b   # CON / NUL / COM1 ... tidak bisa dibuat sebagai berkas di Windows
    return b or fallback


def _straight_report(res: Result, pages) -> None:
    """v148: isi res.straight dan res.info (catatan ramah) setelah halaman mode scan selesai."""
    if not CV_OK:
        res.info.append("Foto belum diluruskan karena OpenCV belum terpasang. Jalankan: pip install opencv-python-headless")
        return
    n = {"persp": 0, "skew": 0, "none": 0}
    left = []
    for p in pages:
        if p.fix == "manual":
            continue   # sudut dari pengguna: dilaporkan terpisah oleh _scan_notes
        if p.fix in ("persp", "skew"):
            n[p.fix] += 1
        else:
            n["none"] += 1
            if len(left) < 3 and p.label:
                left.append(p.label)
    res.straight = n
    bits = []
    if n["persp"]:
        bits.append("%d foto dipotong dan diluruskan mengikuti tepi kertas" % n["persp"])
    if n["skew"]:
        bits.append("%d foto hanya dikoreksi kemiringan tulisannya (tepi kertas tidak terlihat jelas)" % n["skew"])
    if n["none"]:
        bits.append("%d foto dibiarkan%s" % (n["none"], " (" + ", ".join(left) + ")" if left else ""))
    if bits:
        res.info.append("Pelurusan: " + "; ".join(bits) + ".")


def _add_words(pages, ocr, lang: str) -> list:
    """Jalankan OCR per halaman dan simpan kata + kotaknya di Page.words (untuk PDF yang bisa dicari). Mengembalikan catatan untuk pengguna.
    Gagal di satu halaman tidak menggagalkan yang lain; tanpa mesin OCR, PDF tetap dibuat (hanya gambar) dengan catatan."""
    engine = ocr
    if engine is None:
        if not tesseract_ready():
            return ["PDF belum bisa dicari: Tesseract belum terpasang (pip install pytesseract, lalu pasang programnya). PDF dibuat tanpa lapisan teks."]
        engine = tesseract_words
    notes, done, failed = [], 0, 0
    for i, p in enumerate(pages):
        if i >= OCR_MAX_PAGES:
            notes.append("Hanya %d halaman pertama yang diberi lapisan teks (IRIS_DOC_OCR_MAX_PAGES)." % OCR_MAX_PAGES)
            break
        try:
            with Image.open(io.BytesIO(p.jpeg)) as im:
                im.load()
                w = engine(im, lang)
            p.words = [(str(t), float(a), float(b), float(c), float(d)) for t, a, b, c, d in (w or [])][:20000]
            done += 1 if p.words else 0
            failed += 0 if p.words else 1
        except Exception:   # noqa: BLE001
            failed += 1
    if engine is tesseract_words:
        _, note = _tess_langs(lang)
        if note:
            notes.append(note)
    if done:
        notes.append("PDF bisa dicari: %d halaman diberi lapisan teks%s." % (done, " (%d halaman tanpa teks terbaca)" % failed if failed else ""))
    elif failed:
        notes.append("Tidak ada teks yang terbaca dari halaman, jadi PDF dibuat tanpa lapisan teks.")
    return notes


def _scan_notes(res: Result, pages) -> None:
    """v151: catatan ramah soal putar halaman dan sudut manual (digabung ke res.info)."""
    turned = [p for p in pages if p.turn]
    unsure = [p.label for p in pages if p.how == "ragu" and not p.turn]
    manual = sum(1 for p in pages if p.fix == "manual")
    if turned:
        res.info.append("Orientasi: %d halaman ditegakkan (diputar %s)." % (len(turned), ", ".join(sorted({"%d°" % p.turn for p in turned}))))
    if unsure:
        res.info.append("Orientasi: %s tampak miring ke samping tapi arahnya tidak pasti, dibiarkan. Putar sendiri dengan /rotasi atau pasang Tesseract (pytesseract) untuk deteksi yang lebih yakin." % ", ".join(unsure[:3]))
    if manual:
        res.info.append("%d foto dipotong dari sudut yang kamu pilih." % manual)


def build(fmt: str, sources, mode: str = "asli", size: str = "a4", title: str = "", base_docx: bytes | None = None, pdfs=None, straighten: bool = True,
          corners=None, searchable: bool = False, ocr_lang: str = "id", ocr=None) -> Result:
    """fmt: 'pdf' | 'docx' | 'gabung'. sources = [(label, bytes gambar)]. base_docx = isi .docx yang akan ditambah (opsional). pdfs = [(label, bytes)] untuk 'gabung'."""
    if fmt == "gabung":
        data, n = merge_pdfs(pdfs or [])
        res = Result(data, ".pdf", n)
    else:
        pages, skipped = prepare_pages(sources, mode, straighten, corners)
        extra: list = []
        if fmt == "pdf" and searchable:
            extra = _add_words(pages, ocr, ocr_lang)
        if fmt == "pdf":
            res = Result(make_pdf(pages, "asli" if size == "asli" else "a4", title), ".pdf", len(pages), skipped)
            res.info.extend(extra)
        elif fmt == "docx":
            data = append_to_docx(base_docx, pages) if base_docx is not None else make_docx(pages, title)
            res = Result(data, ".docx", len(pages), skipped)
        else:
            raise DocError("bad_fmt", "Format tidak dikenal: %s (pakai pdf, docx, atau gabung)" % fmt)
    if fmt != "gabung" and mode in SCAN_MODES:
        if straighten and DESKEW:
            _straight_report(res, pages)
        _scan_notes(res, pages)
    if len(res.data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB). Kurangi jumlah gambar atau pakai mode scan." % (len(res.data) >> 20, MAX_BYTES >> 20))
    return res


# ----------------------------------------------------------------------------
# v149 (by: KangJiho): alat PDF kecil: /pisah /rotasi /kompres /pdf2img
# Hanya pypdf + Pillow. pypdfium2 (opsional, ~3 MB) dipakai /pdf2img untuk merender halaman teks / vektor; tanpanya /pdf2img
# mengambil gambar yang tertanam di PDF (cocok untuk PDF hasil /pdf atau hasil pindai).
# ----------------------------------------------------------------------------
PDF_TOOLS = ("pisah", "rotasi", "kompres", "pdf2img")
COMPRESS_LEVELS = {   # (kualitas JPEG, sisi terpanjang gambar dalam piksel)
    "rendah": (80, 2400),
    "sedang": (65, 1700),
    "tinggi": (45, 1200),
}

try:   # opsional: render halaman PDF jadi gambar
    import pypdfium2 as _pdfium  # type: ignore
    PDFIUM_OK = True
except Exception:   # noqa: BLE001
    _pdfium = None
    PDFIUM_OK = False


def _need_pypdf():
    try:
        from pypdf import PdfReader, PdfWriter   # type: ignore
    except ImportError as err:
        raise DocError("need_pypdf", "Alat PDF butuh pypdf. Jalankan: pip install pypdf") from err
    return PdfReader, PdfWriter


def _open_pdf(blob: bytes, label: str = ""):
    PdfReader, _ = _need_pypdf()
    try:
        r = PdfReader(io.BytesIO(blob))
        if r.is_encrypted:
            raise DocError("encrypted", "%s: PDF berkata sandi tidak bisa diproses." % (label or "PDF"))
        n = len(r.pages)
    except DocError:
        raise
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_pdf", "%s: PDF tidak bisa dibaca (%s)." % (label or "PDF", type(e).__name__)) from e
    if n < 1:
        raise DocError("bad_pdf", "%s: PDF tidak punya halaman." % (label or "PDF"))
    return r, n


def parse_pages(spec, n: int, default_all: bool = False) -> list:
    """'1,3,5-7' / '2-' (sampai akhir) / '-3' (1 sampai 3) / 'terakhir' -> daftar indeks 0-based, urut sesuai ditulis, tanpa duplikat.
    Halaman di luar 1..n -> DocError (lebih baik menolak daripada diam-diam menghasilkan berkas lain dari yang dimaksud)."""
    s = re.sub(r"\s+", "", str(spec or "").lower())
    if not s:
        if default_all:
            return list(range(n))
        raise DocError("no_pages", "Sebutkan halamannya, contoh: 3, 1-4, 2,5,8-10, 3- (sampai akhir), atau terakhir. PDF ini %d halaman." % n)
    out, seen = [], set()

    def num(t: str) -> int:
        if t in ("terakhir", "akhir", "last"):
            return n
        if not (t.isascii() and t.isdigit()) or len(t) > 6:
            raise DocError("bad_pages", "Halaman \"%s\" tidak dimengerti. Contoh yang benar: 3, 1-4, 2,5,8-10, 3-, terakhir." % t[:20])
        v = int(t)
        if v < 1 or v > n:
            raise DocError("bad_pages", "Halaman %d tidak ada; PDF ini hanya %d halaman." % (v, n))
        return v

    for part in s.split(","):
        if not part:
            continue
        if "-" in part and part not in ("terakhir", "akhir", "last"):
            a, _, b = part.partition("-")
            lo, hi = (num(a) if a else 1), (num(b) if b else n)
            if lo > hi:
                raise DocError("bad_pages", "Rentang %s terbalik (kecil dulu, contoh 2-5)." % part[:20])
            rng = range(lo, hi + 1)
        else:
            rng = [num(part)]
        for v in rng:
            if v - 1 not in seen:
                seen.add(v - 1)
                out.append(v - 1)
    if not out:
        raise DocError("no_pages", "Tidak ada halaman yang dipilih.")
    return out


def _compact(idx: list) -> str:
    """[0,1,2,4] -> '1-3, 5' (untuk pesan)."""
    s = sorted(idx)
    parts, i = [], 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and s[j + 1] == s[j] + 1:
            j += 1
        parts.append(str(s[i] + 1) if i == j else "%d-%d" % (s[i] + 1, s[j] + 1))
        i = j + 1
    return ", ".join(parts)


def _fmt_size(b: int) -> str:
    return "%.1f MB" % (b / 1048576) if b >= 1048576 else "%d KB" % max(1, round(b / 1024))


def pdf_split(blob: bytes, spec, label: str = "") -> Result:
    """/pisah: ambil halaman tertentu jadi PDF baru (urutan mengikuti yang ditulis, jadi '3,1' membalik dua halaman)."""
    _, PdfWriter = _need_pypdf()
    r, n = _open_pdf(blob, label)
    idx = parse_pages(spec, n)
    w = PdfWriter()
    for i in idx:
        w.add_page(r.pages[i])
    out = io.BytesIO()
    w.write(out)
    res = Result(out.getvalue(), ".pdf", len(idx))
    res.info.append("Diambil halaman %s dari %d halaman." % (_compact(idx) if idx == sorted(idx) else ", ".join(str(i + 1) for i in idx), n))
    return res


def pdf_rotate(blob: bytes, deg, spec="", label: str = "") -> Result:
    """/rotasi: putar halaman (semua, atau yang disebut) searah jarum jam 90 / 180 / 270 derajat. Isi halaman tidak dikodekan ulang."""
    _, PdfWriter = _need_pypdf()
    try:
        d = int(deg) % 360
    except (TypeError, ValueError):
        d = -1
    if d not in (90, 180, 270):
        raise DocError("bad_deg", "Sudut putar hanya 90, 180, atau 270 (searah jarum jam; kiri = 270, kanan = 90, balik = 180).")
    r, n = _open_pdf(blob, label)
    idx = set(parse_pages(spec, n, default_all=True))
    w = PdfWriter()
    for i in range(n):
        pg = r.pages[i]
        if i in idx:
            pg.rotate(d)
        w.add_page(pg)
    out = io.BytesIO()
    w.write(out)
    res = Result(out.getvalue(), ".pdf", n)
    res.info.append("Diputar %d° searah jarum jam: %s." % (d, "semua %d halaman" % n if len(idx) == n else "halaman " + _compact(list(idx))))
    return res


def pdf_compress(blob: bytes, level: str = "sedang", label: str = "") -> Result:
    """/kompres: kodekan ulang gambar di dalam PDF sebagai JPEG yang lebih kecil, lalu buang objek kembar / kompres isi halaman.
    Teks dan vektor tidak disentuh. Bila hasilnya tidak lebih kecil, PDF asli dikembalikan apa adanya dengan catatan."""
    _, PdfWriter = _need_pypdf()
    q, side = COMPRESS_LEVELS.get(level, COMPRESS_LEVELS["sedang"])
    r, n = _open_pdf(blob, label)
    w = PdfWriter(clone_from=r)
    done = skipped = 0
    for pg in w.pages:
        try:
            imgs = list(pg.images)
        except Exception:   # noqa: BLE001
            continue
        for img in imgs:
            try:
                try:   # cek ukuran dari kamus gambar SEBELUM didekode (PDF jahat bisa mengumumkan gambar raksasa)
                    ref = getattr(img, "indirect_reference", None)
                    obj = ref.get_object() if ref is not None else None
                    if obj is not None and int(obj.get("/Width", 0)) * int(obj.get("/Height", 0)) > MAX_PIXELS:
                        skipped += 1
                        continue
                except Exception:   # noqa: BLE001, S110 - cek ukuran sebelum dekode gagal; ukuran dicek lagi setelah dekode di bawah
                    pass
                pil = img.image
                if pil is None or pil.width * pil.height > MAX_PIXELS:
                    skipped += 1
                    continue
                if pil.mode in ("RGBA", "LA", "P", "1") or "A" in pil.getbands():   # "1" = stensil / mask hitam-putih: dijadikan JPEG berwarna akan rusak
                    skipped += 1   # punya transparansi: dikodekan ulang bisa merusak tampilan
                    continue
                if pil.mode not in ("RGB", "L"):
                    pil = pil.convert("RGB")
                if max(pil.size) > side:
                    k = side / max(pil.size)
                    pil = pil.resize((max(1, round(pil.width * k)), max(1, round(pil.height * k))), Image.LANCZOS)
                img.replace(pil, quality=q)
                done += 1
            except Exception:   # noqa: BLE001
                skipped += 1
        try:
            pg.compress_content_streams()
        except Exception:   # noqa: BLE001, S110 - kompresi aliran opsional
            pass
    try:
        try:
            w.compress_identical_objects(remove_identicals=True, remove_unreferenced=True)   # pypdf baru
        except TypeError:
            w.compress_identical_objects(remove_identicals=True, remove_orphans=True)        # pypdf lama (< 6.x) belum punya remove_unreferenced
    except Exception:   # noqa: BLE001, S110 - optimasi opsional
        pass
    out = io.BytesIO()
    w.write(out)
    new = out.getvalue()
    res = Result(new if len(new) < len(blob) else blob, ".pdf", n)
    if len(new) < len(blob):
        res.info.append("Ukuran %s -> %s (hemat %d%%), tingkat %s, %d gambar dikodekan ulang%s." % (
            _fmt_size(len(blob)), _fmt_size(len(new)), round(100 * (1 - len(new) / len(blob))), level if level in COMPRESS_LEVELS else "sedang", done,
            ", %d dilewati" % skipped if skipped else ""))
    else:
        res.info.append("PDF ini tidak bisa dikecilkan lagi (%s; %s). Isinya kemungkinan teks / vektor, atau gambarnya sudah kecil. Berkas asli dikembalikan apa adanya." % (
            _fmt_size(len(blob)), "tidak ada gambar yang bisa dikodekan ulang" if not done else "hasil kodekan ulang malah lebih besar"))
        if level != "tinggi":
            res.info.append("Coba tingkat lebih kuat: /kompres tinggi.")
    return res


def pdf_to_images(blob: bytes, spec="", dpi: int = 150, fmt: str = "jpg", label: str = "") -> Result:
    """/pdf2img: halaman PDF -> gambar. Satu halaman = satu berkas .jpg / .png; lebih dari satu = satu .zip.
    Dengan pypdfium2 halaman dirender sungguhan; tanpanya hanya gambar tertanam (halaman tanpa gambar dilewati dan dilaporkan)."""
    r, n = _open_pdf(blob, label)
    idx = parse_pages(spec, n, default_all=True)
    if len(idx) > MAX_PAGES:
        raise DocError("too_many", "Terlalu banyak halaman sekaligus (%d, maks %d). Sebut rentangnya, contoh: /pdf2img 1-%d." % (len(idx), MAX_PAGES, MAX_PAGES))
    png = str(fmt).lower() == "png"
    ext = ".png" if png else ".jpg"
    try:
        dpi = max(72, min(300, int(dpi or 150)))
    except (TypeError, ValueError):
        dpi = 150
    pics, skipped, info = [], [], []

    def encode(im: Image.Image) -> bytes:
        b = io.BytesIO()
        if png:
            im.save(b, "PNG", optimize=True)
        else:
            im.convert("RGB").save(b, "JPEG", quality=QUALITY, optimize=True)
        return b.getvalue()

    if PDFIUM_OK:
        try:
            doc = _pdfium.PdfDocument(blob)
            try:
                for i in idx:
                    page = doc[i]
                    w_pt, h_pt = page.get_size()
                    scale = dpi / 72.0
                    px = (w_pt * scale) * (h_pt * scale)
                    if px > MAX_PIXELS:   # halaman poster pada dpi tinggi: turunkan skalanya, jangan habiskan RAM
                        scale *= (MAX_PIXELS / px) ** 0.5
                    pics.append((i, encode(page.render(scale=scale).to_pil())))
                    page.close()
            finally:
                doc.close()
        except DocError:
            raise
        except Exception as e:   # noqa: BLE001
            raise DocError("render_fail", "Gagal merender PDF (%s)." % type(e).__name__) from e
        info.append("Dirender pada %d dpi." % dpi)
    else:
        for i in idx:
            best = None
            try:
                for im in r.pages[i].images:
                    p = im.image
                    if p is not None and p.width * p.height <= MAX_PIXELS and (best is None or p.width * p.height > best.width * best.height):
                        best = p
            except Exception:   # noqa: BLE001
                best = None
            if best is None:
                skipped.append("halaman %d: tidak ada gambar tertanam" % (i + 1))
                continue
            pics.append((i, encode(best)))
        info.append("Memakai gambar yang tertanam di PDF (tanpa render).")
        if skipped:
            info.append("Halaman berisi teks / vektor butuh perender: pip install pypdfium2")
    if not pics:
        raise DocError("no_images", "Tidak ada gambar yang bisa diambil. " + ("PDF ini berisi teks / vektor; pasang perender dulu: pip install pypdfium2" if not PDFIUM_OK else ""))
    if len(pics) == 1:
        res = Result(pics[0][1], ext, 1, skipped)
    else:
        zb = io.BytesIO()
        with zipfile.ZipFile(zb, "w") as z:
            for i, data in pics:
                z.writestr("halaman-%03d%s" % (i + 1, ext), data, compress_type=zipfile.ZIP_STORED if not png else zipfile.ZIP_DEFLATED)
        res = Result(zb.getvalue(), ".zip", len(pics), skipped)
    res.info.extend(info)
    return res


def pdf_tool(tool: str, blob: bytes, label: str = "", pages="", deg=90, level: str = "sedang", dpi: int = 150, img: str = "jpg") -> Result:
    """Pintu masuk alat PDF. blob = PDF; tool = pisah | rotasi | kompres | pdf2img."""
    if len(blob) < 8 or blob[:1024].find(b"%PDF-") < 0:
        raise DocError("bad_pdf", "%s: bukan berkas PDF." % (label or "Berkas"))
    if tool == "pisah":
        res = pdf_split(blob, pages, label)
    elif tool == "rotasi":
        res = pdf_rotate(blob, deg, pages, label)
    elif tool == "kompres":
        res = pdf_compress(blob, level, label)
    elif tool == "pdf2img":
        res = pdf_to_images(blob, pages, dpi, img, label)
    else:
        raise DocError("bad_fmt", "Alat PDF tidak dikenal: %s" % tool)
    if len(res.data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB)." % (len(res.data) >> 20, MAX_BYTES >> 20))
    return res


# ----------------------------------------------------------------------------
# v150 (by: KangJiho): alat gambar: /kecilkan (kompres foto, bisa massal) dan /ubah (ganti format / ukuran). Pillow saja.
# HEIC dari iPhone ikut terbaca bila pillow-heif terpasang. EXIF (lokasi GPS, tipe kamera) tidak ikut ditulis ke hasil.
# ----------------------------------------------------------------------------
IMG_TOOLS = ("kecilkan", "ubah")
IMG_LEVELS = {"rendah": (85, 3000), "sedang": (75, 2000), "tinggi": (60, 1280)}   # (kualitas, sisi terpanjang)
IMG_TARGETS = {"jpg": (".jpg", "JPEG"), "png": (".png", "PNG"), "webp": (".webp", "WEBP")}
_FMT_EXT = {"JPEG": ".jpg", "PNG": ".png", "WEBP": ".webp"}


def _img_stem(label: str) -> str:
    b = os.path.basename(str(label or "").replace("\\", "/"))
    b = os.path.splitext(b)[0]
    b = re.sub(r"[\\/:*?\"<>|\x00-\x1f]", "_", b).strip(" .")[:70]
    return b or "gambar"


def _flatten_rgb(im: Image.Image) -> Image.Image:
    """Untuk JPEG: transparansi dilatari putih (bukan hitam), CMYK / palet dijadikan RGB."""
    if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
        rgba = im.convert("RGBA")
        bg = Image.new("RGB", rgba.size, (255, 255, 255))
        bg.paste(rgba, mask=rgba.getchannel("A"))
        return bg
    return im if im.mode in ("RGB", "L") else im.convert("RGB")


def img_convert(tool: str, sources, level: str = "sedang", side=None, quality=None, pct=None, to=None) -> Result:
    """sources = [(label, bytes)]. tool 'kecilkan': format tetap (JPEG / PNG / WEBP; selain itu jadi JPEG), sisi terpanjang dibatasi, kualitas diturunkan.
    tool 'ubah': ke format `to` (jpg | png | webp), ukuran bebas diganti lewat side (piksel sisi terpanjang) atau pct (persen).
    Hasil: satu gambar = satu berkas; lebih = satu .zip. Gambar yang gagal dibaca dilewati dan dilaporkan."""
    if tool not in IMG_TOOLS:
        raise DocError("bad_fmt", "Alat gambar tidak dikenal: %s" % tool)
    to = str(to or "").strip().lower().lstrip(".")
    to = "jpg" if to == "jpeg" else to
    if tool == "ubah" and to not in IMG_TARGETS:
        raise DocError("bad_to", "Mau diubah ke format apa? Pilih jpg, png, atau webp, contoh: /ubah jpg.")
    q_lvl, side_lvl = IMG_LEVELS.get(level, IMG_LEVELS["sedang"])
    try:
        q = int(quality) if quality else (q_lvl if tool == "kecilkan" else QUALITY)
    except (TypeError, ValueError):
        q = q_lvl
    q = max(20, min(95, q))
    try:
        side = int(side) if side else None
    except (TypeError, ValueError):
        side = None
    if side is not None and not (16 <= side <= 8000):
        raise DocError("bad_side", "Sisi terpanjang harus 16 sampai 8000 piksel.")
    try:
        pct = float(pct) if pct else None
    except (TypeError, ValueError):
        pct = None
    if pct is not None and not (5 <= pct <= 200):
        raise DocError("bad_pct", "Persen ukuran harus 5 sampai 200.")
    if tool == "kecilkan" and side is None:
        side = side_lvl

    outs, skipped, used = [], [], set()
    before = after = 0
    for label, blob in sources:
        try:
            im = Image.open(io.BytesIO(blob))
            src_fmt = (im.format or "").upper()
            try:
                ex = im.getexif()
                had_exif = bool(ex) or bool(im.info.get("xmp") or im.info.get("XML:com.adobe.xmp"))
                orient = int(ex.get(0x0112, 1) or 1)
            except Exception:   # noqa: BLE001
                had_exif, orient = True, 0   # tidak bisa memastikan: anggap ada metadata
            if im.width * im.height > MAX_PIXELS:
                skipped.append((label, "gambar terlalu besar (%d MP)" % (im.width * im.height // 1000000)))
                continue
            im = ImageOps.exif_transpose(im)   # putar sesuai EXIF dulu, baru metadata dibuang
            im.load()
        except Exception as e:   # noqa: BLE001
            heic = os.path.splitext(str(label))[1].lower() in (".heic", ".heif") and not HEIC_OK
            skipped.append((label, "HEIC butuh pillow-heif (pip install pillow-heif)" if heic else "bukan gambar yang bisa dibaca (%s)" % type(e).__name__))
            continue
        if tool == "ubah":
            fmt_out = IMG_TARGETS[to][1]
        else:
            fmt_out = src_fmt if src_fmt in _FMT_EXT else "JPEG"
        w, h = im.size
        scale = 1.0
        if pct:
            scale = pct / 100.0
        elif side and max(w, h) > side:
            scale = side / max(w, h)
        if scale != 1.0:
            nw, nh = max(1, round(w * scale)), max(1, round(h * scale))
            if nw * nh > MAX_PIXELS:
                k = (MAX_PIXELS / (nw * nh)) ** 0.5
                nw, nh = max(1, int(nw * k)), max(1, int(nh * k))
            im = im.resize((nw, nh), Image.LANCZOS)
        b = io.BytesIO()
        try:
            if fmt_out in ("PNG", "WEBP") and im.mode not in ("1", "L", "LA", "P", "RGB", "RGBA"):
                im = im.convert("RGBA" if "A" in im.getbands() else "RGB")   # CMYK / mode lain tidak bisa disimpan ke PNG
            if fmt_out == "JPEG":
                _flatten_rgb(im).save(b, "JPEG", quality=q, optimize=True)
            elif fmt_out == "PNG":
                im.save(b, "PNG", optimize=True)
            else:
                im.save(b, "WEBP", quality=q)
        except Exception as e:   # noqa: BLE001
            skipped.append((label, "gagal disimpan (%s)" % type(e).__name__))
            continue
        data = b.getvalue()
        ext = _FMT_EXT[fmt_out]
        keep = False
        if tool == "kecilkan" and scale == 1.0 and fmt_out == src_fmt and len(data) >= len(blob):
            # sudah sekecil ini: jangan diperbesar. Tapi berkas asli membawa EXIF / GPS, padahal hasilnya dijanjikan bersih:
            if not had_exif:
                data, keep = blob, True
            elif src_fmt == "JPEG" and orient == 1:
                data, keep = _strip_jpeg_meta(blob), True   # buang APP1 tanpa kodekan ulang (orientasi 1 = tidak ada yang hilang)
            # selain itu: pakai hasil kodekan ulang (bersih metadata, orientasi sudah diterapkan ke piksel)
        stem = _img_stem(label) + ("_kecil" if tool == "kecilkan" and not keep else "")
        name, n = stem + ext, 2
        while name.lower() in used:
            name = "%s_%d%s" % (stem, n, ext); n += 1
        used.add(name.lower())
        outs.append((name, data, ext))
        before += len(blob); after += len(data)
    if not outs:
        raise DocError("no_images", "Tidak ada gambar yang bisa diproses." + (" %s: %s." % skipped[0] if skipped else ""))
    if len(outs) == 1:
        res = Result(outs[0][1], outs[0][2], 1, skipped)
    else:
        zb = io.BytesIO()
        with zipfile.ZipFile(zb, "w") as z:
            for name, data, _ in outs:
                z.writestr(name, data, compress_type=zipfile.ZIP_STORED)
        res = Result(zb.getvalue(), ".zip", len(outs), skipped)
    if len(res.data) > MAX_BYTES:
        raise DocError("too_big", "Hasilnya %d MB, melewati batas %d MB (IRIS_DOC_MAX_MB). Proses lebih sedikit gambar sekali jalan." % (len(res.data) >> 20, MAX_BYTES >> 20))
    if tool == "kecilkan":
        res.info.append("%d gambar: %s -> %s (%s), tingkat %s." % (len(outs), _fmt_size(before), _fmt_size(after),
                        "hemat %d%%" % round(100 * (1 - after / before)) if after < before else "tidak ada yang bisa dikecilkan", level if level in IMG_LEVELS else "sedang"))
    else:
        res.info.append("%d gambar diubah ke %s%s." % (len(outs), to.upper(), (", ukuran %d%%" % round(pct)) if pct else (", sisi terpanjang maks %d px" % side) if side else ""))
    res.info.append("Data EXIF (lokasi, tipe kamera) tidak ikut ditulis ke hasil.")
    return res


# ===== Konversi Dokumen & Spreadsheet (dulu iris_convert.py) =====
# Konversi format Dokumen & Spreadsheet: DOCX / DOC / PDF / TXT dan XLSX / XLS / CSV.
#
# Dipakai server.py lewat pesan WebSocket `make_doc` dengan fmt "konversi" (/konversi). Modul ini hanya menerima BYTES (pemanggil yang memvalidasi path,
# aturan lampiran yang sama dengan /pdf) dan TIDAK menyentuh jaringan. Mengembalikan iris_docs.Result.
#
# Dependensi (semua opsional; tiap jalur memberi pesan jelas bila yang dibutuhkan belum ada):
#   - python-docx   : baca .docx (-> txt / pdf)
#   - pypdf         : baca teks PDF (-> txt / docx)
#   - reportlab     : tulis PDF (txt / docx / xlsx / csv -> pdf)
#   - openpyxl      : baca dan tulis .xlsx
#   - xlrd          : baca .xls lama (alternatif: LibreOffice)
#   - LibreOffice   : (soffice) membuka .doc / .xls / .rtf / .odt / .ods dan membuat PDF dengan tata letak asli. Bila ada, dipakai untuk
#                     docx/xlsx -> pdf dan semua sumber format lama. Lokasi: IRIS_SOFFICE=path\ke\soffice.exe, atau otomatis dari PATH / Program Files (server di WSL: pasang LibreOffice versi Linux).
#
# Peta konversi (sumber -> tujuan):
#   docx : txt, pdf              doc : docx, pdf, txt   (butuh LibreOffice)
#   pdf  : txt, docx             txt : docx, pdf
#   xlsx : csv, txt, pdf         xls : xlsx, csv, txt, pdf (xlrd atau LibreOffice)
#   csv  : xlsx, pdf, txt
#
# Pengaturan .env (semua opsional):
#   IRIS_CONV_MAX_ROWS=100000    baris maksimum per lembar yang dibaca
#   IRIS_CONV_MAX_CELLS=2000000  sel maksimum per berkas
#   IRIS_CONV_PDF_ROWS=3000      baris maksimum per lembar yang digambar ke PDF (PDF tabel raksasa tidak berguna dan lambat)
#   IRIS_CONV_LO_TIMEOUT=120     detik batas LibreOffice
#   IRIS_SOFFICE=                path soffice
#   IRIS_CONV_FONT=              path file .ttf untuk PDF (agar huruf non-Latin ikut tercetak)

import csv
import shutil
import subprocess
import sys
import tempfile
from xml.sax.saxutils import escape as _esc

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


LO_MAX_OUT = 300 * 1024 * 1024   # v249c: batas ukuran satu berkas keluaran LibreOffice (dokumen rekayasa bisa membengkak jadi PDF raksasa)


def _kill_tree(p) -> None:
    """v249c: soffice(.exe) hanyalah peluncur; prosesnya yang sebenarnya (soffice.bin) anak proses. subprocess.run(timeout=) hanya membunuh peluncurnya,
    jadi anak yang menggantung tetap hidup, memakan CPU, dan mengunci folder profil sementara (di Windows penghapusan folder gagal)."""
    try:
        if sys.platform == "win32":
            subprocess.run(["taskkill", "/PID", str(p.pid), "/T", "/F"], capture_output=True, timeout=15, creationflags=0x08000000)
        else:
            import signal
            os.killpg(os.getpgid(p.pid), signal.SIGKILL)
    except Exception:   # noqa: BLE001, S110 - pembersihan proses; dilanjutkan p.kill()
        pass
    try:
        p.kill()
    except Exception:   # noqa: BLE001, S110 - pembersihan proses
        pass


def _run_killtree(cmd: list, timeout: float):
    kw = {"creationflags": 0x08000000} if sys.platform == "win32" else {"start_new_session": True}
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **kw)
    try:
        out, err = p.communicate(timeout=timeout)
    except subprocess.TimeoutExpired:
        _kill_tree(p)
        try:
            p.communicate(timeout=10)
        except Exception:   # noqa: BLE001, S110 - pembersihan setelah timeout
            pass
        raise
    return subprocess.CompletedProcess(cmd, p.returncode, out, err)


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
            p = _run_killtree(cmd, LO_TIMEOUT)
        except subprocess.TimeoutExpired as err:
            raise DocError("lo_timeout", "%s: LibreOffice terlalu lama (lebih dari %d detik)." % (label or "Berkas", LO_TIMEOUT)) from err
        except OSError as e:
            raise DocError("lo_fail", "LibreOffice tidak bisa dijalankan (%s)." % type(e).__name__) from e
        outs = []
        for n in sorted(os.listdir(outd)):
            fp = os.path.join(outd, n)
            if os.path.isfile(fp) and os.path.getsize(fp) > 0:
                if os.path.getsize(fp) > LO_MAX_OUT:
                    raise DocError("too_big", "%s: hasil konversinya lebih dari %d MB, dibatalkan." % (label or "Berkas", LO_MAX_OUT >> 20))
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
    except zipfile.BadZipFile as err:
        raise DocError("bad_file", "%s: bukan berkas Office yang valid (rusak atau bukan jenis yang disebut ekstensinya)." % (label or "Berkas")) from err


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
    except ImportError as err:
        raise DocError("need_docx", "Membaca .docx butuh python-docx. Jalankan: pip install python-docx") from err
    try:
        d = docx.Document(io.BytesIO(blob))
    except Exception as e:   # noqa: BLE001
        raise DocError("bad_file", "%s: .docx tidak bisa dibaca (%s)." % (label or "Berkas", type(e).__name__)) from e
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
    except ImportError as err:
        raise DocError("need_pypdf", "Membaca PDF butuh pypdf. Jalankan: pip install pypdf") from err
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
        raise DocError("bad_pdf", "%s: PDF tidak bisa dibaca (%s)." % (label or "PDF", type(e).__name__)) from e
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
        except ImportError as err:
            raise DocError("need_openpyxl", "Membaca .xlsx butuh openpyxl. Jalankan: pip install openpyxl") from err
        try:
            wb = openpyxl.load_workbook(io.BytesIO(blob), read_only=True, data_only=True)
        except Exception as e:   # noqa: BLE001
            raise DocError("bad_file", "%s: .xlsx tidak bisa dibaca (%s)." % (label or "Berkas", type(e).__name__)) from e
        sheets, cells = [], 0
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
            except Exception:   # noqa: BLE001, S110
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
        raise DocError("bad_file", "CSV tidak bisa dibaca (%s)." % e) from e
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


def _need_reportlab_conv():
    try:
        import reportlab  # type: ignore  # noqa: F401
    except ImportError as err:
        raise DocError("need_reportlab", "Membuat PDF butuh reportlab. Jalankan: pip install reportlab (atau pasang LibreOffice).") from err


def _pt(s, unicode_ok: bool) -> str:
    s = _clean(s)
    if not unicode_ok:
        s = s.encode("cp1252", "replace").decode("cp1252")
    return _esc(s).replace("\n", "<br/>")


def make_pdf_from_blocks(blocks, title: str = "") -> bytes:
    _need_reportlab_conv()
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
    _need_reportlab_conv()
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
    if re.fullmatch(r"-?[1-9]\d{0,2}\.\d{3}", t):   # "25.000" bisa berarti 25 ribu (gaya Indonesia): biarkan sebagai teks
        return None
    if re.fullmatch(r"-?(0|[1-9]\d*)\.\d+", t):
        return float(t)
    return None


def make_xlsx(sheets, convert_numbers: bool = True) -> bytes:
    try:
        import openpyxl  # type: ignore
        from openpyxl.utils import get_column_letter  # type: ignore
    except ImportError as err:
        raise DocError("need_openpyxl", "Membuat .xlsx butuh openpyxl. Jalankan: pip install openpyxl") from err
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
