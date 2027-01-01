# by: KangJiho (perbaikan hasil tinjauan: varian jawaban yang membocor di pertanyaan dibuang di parse_teka)
"""iris_games.py: game teka-teki (なぞなぞ) untuk Iris.

Modul ini hanya berisi logika permainan dan tidak tahu apa pun soal
WebSocket, bubble, atau VOICEVOX. server.py memanggil `GameTekaTeki.tangani(teks)`
lebih dulu; kalau hasilnya `None`, pesan diteruskan ke alur chat biasa.
Hanya memakai pustaka standar Python 3.11+. Penghubung LLM (bagian paling bawah,
`buat_pembuat` / `buat_pemeriksa`) memakai httpx, yang baru diimpor saat dipanggil.

Contoh di server.py:

    import iris_games as ig
    game = ig.GameTekaTeki(
        BASE / "data" / "tekateki.json", BASE / "data" / "tekateki_state.json",
        dinamis_path=BASE / "data" / "tekateki_dinamis.json",
        pembuat=ig.buat_pembuat(NINEROUTER_URL, NINEROUTER_KEY, GAME_MODEL),
        pemeriksa=ig.buat_pemeriksa(NINEROUTER_URL, NINEROUTER_KEY, GAME_MODEL),
    )

PENTING: `game.tangani(...)` itu sinkron dan menyentuh disk. Di handler async
panggil lewat `await asyncio.to_thread(game.tangani, teks)`.

Setiap `Balasan` membawa teks bubble, saran emosi, nama klip VRMA, dan teks
yang sebaiknya disuarakan. Penghubungnya (server.py) yang memetakan itu ke
overlay.
"""
from __future__ import annotations

import atexit
import hashlib
import json
import logging
import os
import random
import re
import tempfile
import threading
import time
import unicodedata
import uuid
from dataclasses import asdict, dataclass, replace
from datetime import date, timedelta
from pathlib import Path
from typing import Callable, Optional

_log = logging.getLogger("iris.games")

POIN_DASAR = 3            # poin bila benar tanpa petunjuk
MAKS_PETUNJUK = 3         # petunjuk maksimal per teka-teki
RIWAYAT_MAKS = 30         # id teka-teki terakhir yang dihindari
KEDALUWARSA_DETIK = 600   # ronde dibatalkan bila diam selama ini
SALAH_SEBELUM_TAWAR = 3   # setelah sekian tebakan salah, Iris menawarkan petunjuk
DINAMIS_MAKS = 200        # teka-teki buatan LLM yang disimpan (yang lama dibuang)
ISI_ULANG_SISA = 2        # bila yang belum pernah muncul tinggal sekian, mulai membuat baru di latar
HINDARI_MAKS = 20         # pertanyaan terbaru yang dikirim ke LLM supaya tidak dibuat ulang
HARIAN_BONUS = 2          # poin tambahan bila tantangan harian dijawab benar
PERCOBAAN_BUAT = 2        # berapa kali LLM dicoba per permintaan sebelum menyerah

PERINTAH_UTAMA = {"/tekateki", "/riddle", "/nazonazo"}
PERINTAH_PINTAS = {
    "/petunjuk": "petunjuk", "/hint": "petunjuk", "/clue": "petunjuk",
    "/menyerah": "menyerah", "/nyerah": "menyerah", "/giveup": "menyerah",
    "/skip": "lewati",
}
# Kata biasa (tanpa garis miring) saat ronde berjalan. Tebakan yang benar selalu dicek lebih dulu.
_KATA_NYERAH = {"nyerah", "menyerah", "giveup", "nyerahh", "nyerahlah"}
_KATA_PETUNJUK = {"petunjuk", "hint", "clue", "bantuan", "petunjuknya"}
_KATA_LEWATI = {"skip", "lewati", "lewat"}

_SUB = {
    "petunjuk": "petunjuk", "hint": "petunjuk", "clue": "petunjuk",
    "menyerah": "menyerah", "nyerah": "menyerah", "giveup": "menyerah",
    "lewati": "lewati", "skip": "lewati",
    "stop": "stop", "selesai": "stop", "keluar": "stop",
    "skor": "skor", "statistik": "skor", "stat": "skor",
    "harian": "harian", "daily": "harian", "hariini": "harian",
}
_MODE = {
    "": "campur", "campur": "campur", "acak": "campur",
    "id": "id", "indo": "id", "indonesia": "id",
    "ja": "ja", "jp": "ja", "jepang": "ja", "nihongo": "ja",
}

# Kata pengisi di awal/akhir tebakan yang diabaikan saat mencocokkan.
_FILLER = {
    "jawabannya", "jawaban", "mungkin", "itu", "adalah", "ya", "yaa",
    "kayaknya", "sepertinya", "deh", "kah",
}
_PUNCT = re.compile(r"[^\w\s\u30fc]", re.UNICODE)

# Suara: VOICEVOX hanya bisa bahasa Jepang, jadi reaksi berbahasa Indonesia disuarakan lewat kalimat Jepang pendek
# (teks bubble tetap Indonesia). Dipilih acak supaya tidak monoton.
_SUARA_JP = {
    "teka_id": ["なぞなぞだよ。わかるかな？", "なぞなぞいくよ。答えてみてね。"],
    "salah": ["うーん、ちがうよ。", "おしい、かな？もういっかい。", "ざんねん、ちがうなあ。", "ふふ、まだまだだね。"],
    "benar": ["せいかい！すごいね！", "あたり！やるじゃん。", "正解だよ！おめでとう。"],
    "petunjuk": ["ヒントをあげるね。", "しかたないなあ、ヒントだよ。"],
    "menyerah": ["ざんねん、こたえはこれだよ。", "あらら、ギブアップだね。"],
    "stop": ["うん、またあそぼうね。"],
    "skor": ["スコアだよ。がんばってるね。"],
}


def _jp(kunci: str) -> str:
    return random.choice(_SUARA_JP[kunci])


_KOMENTAR_SALAH = [
    "Hmm, bukan itu~",
    "Belum tepat, coba lagi!",
    "Dekat... atau mungkin jauh. Hehe.",
    "Bukan, tapi aku suka semangatmu.",
]


# ----------------------------------------------------------------------
# Data
# ----------------------------------------------------------------------
@dataclass
class Balasan:
    teks: str                      # teks untuk bubble
    emosi: str = "netral"          # saran emosi; petakan ke tag emosi overlay
    klip: Optional[str] = None     # nama klip VRMA (angguk, geleng, tari_ceria, ...)
    ucapkan: Optional[str] = None  # teks untuk VOICEVOX; None = tidak disuarakan
    bahasa: str = "id"             # "id" atau "ja" (untuk label 日本語 dan pilihan suara)


@dataclass(frozen=True)
class Teka:
    id: str
    bahasa: str
    pertanyaan: str
    jawaban: tuple
    varian: tuple
    petunjuk: tuple
    penjelasan: str
    baca: str = ""       # bacaan untuk TTS (mis. kanji dijadikan hiragana)
    terjemah: str = ""   # terjemahan Indonesia untuk teka-teki Jepang

    @property
    def semua_jawaban(self) -> tuple:
        return self.jawaban + self.varian


@dataclass
class Ronde:
    teka: Teka
    mode: str = "campur"
    petunjuk_dipakai: int = 0
    salah: int = 0
    aktivitas: float = 0.0
    harian: bool = False   # v240: ronde ini tantangan harian
    hari: str = ""         # tanggal (YYYY-MM-DD) saat tantangan harian dimulai


# ----------------------------------------------------------------------
# Bank teka-teki
# ----------------------------------------------------------------------
def muat_bank(path) -> tuple[list[Teka], list[str]]:
    """Baca bank JSON. Entri rusak dilewati dan dicatat di daftar peringatan."""
    peringatan: list[str] = []
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        return [], [f"Bank tidak bisa dibaca: {e}"]

    mentah = data.get("teka_teki") if isinstance(data, dict) else None
    if not isinstance(mentah, list):
        return [], ["Bank tidak punya daftar 'teka_teki'"]

    hasil: list[Teka] = []
    id_terpakai: set[str] = set()
    for i, e in enumerate(mentah):
        teka, masalah = _validasi(e, f"entri #{i + 1}", id_terpakai)
        if teka is None:
            peringatan.append(masalah)
            continue
        id_terpakai.add(teka.id)
        hasil.append(teka)
    return hasil, peringatan


def _validasi(e, label: str, id_terpakai: set) -> tuple[Optional[Teka], str]:
    """Ubah satu entri mentah jadi Teka. Mengembalikan (Teka, '') atau (None, alasan)."""
    if not isinstance(e, dict):
        return None, f"{label}: bukan objek"
    tid = e.get("id")
    label = f"{tid or label}"
    if not isinstance(tid, str) or not tid:
        return None, f"{label}: id kosong"
    if tid in id_terpakai:
        return None, f"{label}: id ganda"
    if e.get("bahasa") not in ("id", "ja"):
        return None, f"{label}: bahasa harus 'id' atau 'ja'"
    if not isinstance(e.get("pertanyaan"), str) or not e["pertanyaan"].strip():
        return None, f"{label}: pertanyaan kosong"
    jawaban = _daftar_str(e.get("jawaban"))
    if not jawaban:
        return None, f"{label}: jawaban kosong"
    return Teka(
        id=tid,
        bahasa=e["bahasa"],
        pertanyaan=e["pertanyaan"].strip(),
        jawaban=jawaban,
        varian=_daftar_str(e.get("varian")),
        petunjuk=_daftar_str(e.get("petunjuk")),
        penjelasan=str(e.get("penjelasan") or "").strip(),
        baca=str(e.get("baca") or "").strip(),
        terjemah=str(e.get("terjemah") or "").strip(),
    ), ""


def _daftar_str(v) -> tuple:
    if not isinstance(v, list):
        return ()
    return tuple(x.strip() for x in v if isinstance(x, str) and x.strip())


# ----------------------------------------------------------------------
# Pencocokan jawaban
# ----------------------------------------------------------------------
def _ke_hiragana(s: str) -> str:
    return "".join(
        chr(ord(c) - 0x60) if "\u30a1" <= c <= "\u30f6" else c for c in s
    )


def normalisasi(s: str) -> str:
    """Samakan bentuk teks: NFKC, huruf kecil, katakana jadi hiragana,
    tanda baca dan kata pengisi dibuang, spasi dihapus."""
    s = unicodedata.normalize("NFKC", s or "").casefold()
    s = _ke_hiragana(s)
    s = _PUNCT.sub(" ", s)
    kata = [k for k in s.split() if k not in _FILLER]
    return "".join(kata)


def _kata(s: str) -> list:
    """Pecah jadi kata-kata ternormalisasi (spasi dipertahankan), kata pengisi dibuang."""
    s = unicodedata.normalize("NFKC", s or "").casefold()
    s = _ke_hiragana(s)
    s = _PUNCT.sub(" ", s)
    return [k for k in s.split() if k not in _FILLER]


def _selisih_maks1(a: str, b: str) -> bool:
    """True kalau a dan b sama atau hanya beda satu huruf (ganti / sisip / hapus / tukar dua huruf berdekatan)."""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        beda = [i for i in range(len(a)) if a[i] != b[i]]
        if len(beda) == 1:
            return True
        return (len(beda) == 2 and beda[1] == beda[0] + 1
                and a[beda[0]] == b[beda[1]] and a[beda[1]] == b[beda[0]])
    if len(a) > len(b):
        a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]:
        i += 1
    return a[i:] == b[i + 1:]


# Kata jawaban yang lebih pendek dari ini TIDAK boleh lolos lewat salah-ganti satu huruf (hanya sisip / hapus / tukar dua huruf).
# Alasannya: pada kata 4 huruf, satu huruf beda sering sudah kata lain ("sapi" / "sapu", "ikan" / "akan", "hari" / "hati").
TYPO_GANTI_MIN = 5


def _typo_ok(tebak: str, jawab: str) -> bool:
    """Salah ketik satu huruf yang masih wajar dianggap benar; salah-ganti satu huruf pada kata pendek ditolak (lihat TYPO_GANTI_MIN)."""
    if not _selisih_maks1(tebak, jawab):
        return False
    if len(jawab) < TYPO_GANTI_MIN and len(tebak) == len(jawab):
        beda = sum(1 for x, y in zip(tebak, jawab) if x != y)
        if beda == 1:   # tepat satu huruf diganti, bukan tukar posisi
            return False
    return True


def _latin(s: str) -> bool:
    return bool(s) and all(ord(c) < 0x250 for c in s)


# v101: kata negasi / pilihan ganda tidak boleh meloloskan tebakan ("bukan api", "api atau air" salah untuk jawaban "api")
_NEGASI = {"bukan", "bkn", "tidak", "tak", "nggak", "ngga", "gak", "gk", "ga", "ndak", "enggak", "engga", "jangan", "jgn", "no", "not", "non"}   # v103: + jangan / jgn / ndak / gk
_AMBIGU = {"atau", "or"}


def _bocor(jawaban: str, teks: str) -> bool:
    """v101: jawaban muncul di teks? Aksara Latin: per kata utuh (jawaban satu kata >= 4 huruf juga awalan kata, mis. "sapunya");
    aksara lain (Jepang, tanpa spasi kata): substring. Dulu substring untuk semua, sehingga "api" di "tapi" dianggap bocor."""
    ka = _kata(jawaban)
    if not ka:
        return False
    if all(_latin(k) for k in ka):
        kt = _kata(teks)
        n = len(ka)
        if n == 1 and len(ka[0]) >= 4:
            return any(t.startswith(ka[0]) for t in kt)
        return any(kt[i:i + n] == ka for i in range(len(kt) - n + 1))
    return normalisasi(jawaban) in normalisasi(teks)


# v103: akhiran kopula / partikel penutup Jepang ("めがねです", "めがねだよ"); urut dari yang terpanjang
_AKHIRAN_JA = ("ですよね", "だよね", "ですよ", "ですね", "です", "だよ", "だね", "だ")


def _tanpa_kopula(t: str) -> str:
    for s in _AKHIRAN_JA:
        if t.endswith(s) and len(t) > len(s):
            return t[:-len(s)]
    return t


def cocok(tebakan: str, teka: Teka) -> bool:
    """Cocok bila (1) sama persis setelah dinormalisasi, atau untuk jawaban beraksara Latin: (2) semua kata jawaban
    ada berurutan di dalam tebakan pendek (mis. "koin logam" untuk "koin"), atau (3) salah ketik satu huruf pada
    jawaban satu kata sepanjang 4 huruf lebih: sisip / hapus / tukar dua huruf (mis. "kmputer"), dan salah-ganti satu huruf
    hanya untuk jawaban 5 huruf lebih (mis. "kuncj" untuk "kunci"). Tidak butuh LLM."""
    t = normalisasi(tebakan)
    if not t:
        return False
    jaw = [normalisasi(a) for a in teka.semua_jawaban]
    if t in jaw:
        return True
    if teka.bahasa == "ja":   # v103: dicoba SETELAH pencocokan persis, supaya jawaban yang memang berakhiran だ tetap utuh
        s = _tanpa_kopula(t)
        if s != t and s in jaw:
            return True
    kt = _kata(tebakan)
    if not kt or len(kt) > 6:
        return False
    for a in teka.semua_jawaban:
        ka = _kata(a)
        if not ka or not all(_latin(k) for k in ka) or not all(_latin(k) for k in kt):
            continue
        if any((k in _NEGASI or k in _AMBIGU) and k not in ka for k in kt):   # v101: "bukan api", "api atau air"
            continue
        n = len(ka)
        # (2) kata jawaban muncul berurutan di tebakan
        if len(kt) <= n + 3 and any(kt[i:i + n] == ka for i in range(len(kt) - n + 1)):
            return True
        # (3) salah ketik satu huruf (hanya jawaban satu kata, minimal 4 huruf)
        if n == 1 and len(ka[0]) >= 4 and len(kt) <= 3 and any(len(k) >= 4 and _typo_ok(k, ka[0]) for k in kt):
            return True
    return False


# ----------------------------------------------------------------------
# Pembuatan teka-teki oleh LLM
# ----------------------------------------------------------------------
_PROMPT_ID = (
    "Buat SATU teka-teki bahasa Indonesia yang orisinal, jawabannya pasti dan tidak ambigu, "
    "cocok untuk ngobrol santai. Jawaban berupa satu benda atau konsep umum (1-2 kata). "
    "Jangan membuat teka-teki yang jawabannya bergantung pada selera atau pendapat."
)
_PROMPT_JA = (
    "Buat SATU なぞなぞ bahasa Jepang yang orisinal dan umum dikenal (level SD-SMP), jawabannya "
    "pasti dan tidak ambigu. Pertanyaan hanya tulisan Jepang. Kalau jawabannya permainan kata, "
    "pastikan permainan kata itu benar-benar berlaku pada tulisan / bunyi jawabannya. "
    "Kalau tidak yakin, pilih teka-teki yang lebih sederhana."
)
_FORMAT = (
    '\nBalas HANYA satu objek JSON (tanpa teks lain, tanpa ```) dengan kunci: '
    '"pertanyaan", "jawaban" (daftar, jawaban utama pertama), "varian" (daftar ejaan / sinonim lain yang '
    'harus diterima), "petunjuk" (tepat 3, dari samar ke jelas; dua petunjuk pertama TIDAK boleh '
    'menyebut jawabannya), "penjelasan" (satu kalimat Indonesia kenapa itu jawabannya)'
)
_FORMAT_JA = (
    ', "baca" (pertanyaan ditulis hiragana / katakana saja untuk TTS), '
    '"terjemah" (terjemahan Indonesia)'
)


def prompt_buat(bahasa: str, hindari: list) -> str:
    """Prompt untuk meminta satu teka-teki baru. `hindari` = pertanyaan yang sudah ada."""
    dasar = _PROMPT_JA if bahasa == "ja" else _PROMPT_ID
    prompt = dasar + _FORMAT + (_FORMAT_JA if bahasa == "ja" else "") + "."
    if hindari:
        daftar = "\n".join(f"- {q}" for q in hindari[-HINDARI_MAKS:])
        prompt += f"\nJangan mengulang atau mirip dengan teka-teki ini:\n{daftar}"
    return prompt


_JP_RE = re.compile(r"[\u3040-\u30ff\u4e00-\u9fff]")
_THINK = re.compile(r"<think>.*?</think>", re.S | re.I)


def _ekstrak_json(teks: str):
    """Ambil objek JSON pertama yang valid dari teks (abaikan blok <think>, pagar
    markdown, dan basa-basi yang mungkin memuat kurung kurawal)."""
    teks = _THINK.sub("", teks)
    dec = json.JSONDecoder()
    i = teks.find("{")
    while i >= 0:
        try:
            obj, _ = dec.raw_decode(teks, i)
            if isinstance(obj, dict):
                return obj
        except ValueError:
            pass
        i = teks.find("{", i + 1)
    return None


def parse_teka(raw, bahasa: str, id_baru: str) -> tuple[Optional[Teka], str]:
    """Ubah keluaran mentah LLM (str JSON atau dict) jadi Teka yang lolos
    pemeriksaan ketat. Mengembalikan (Teka, '') atau (None, alasan)."""
    if isinstance(raw, str):
        raw = _ekstrak_json(raw)
        if raw is None:
            return None, "tidak ada objek JSON"
    if not isinstance(raw, dict):
        return None, "bukan objek"

    e = dict(raw)
    for k in ("jawaban", "varian", "petunjuk"):   # LLM sering memberi string, bukan daftar
        if isinstance(e.get(k), str):
            e[k] = [e[k]]
    e["id"], e["bahasa"] = id_baru, bahasa
    teka, masalah = _validasi(e, id_baru, set())
    if teka is None:
        return None, masalah

    if len(teka.pertanyaan) > 200 or len(teka.jawaban[0]) > 40:
        return None, "terlalu panjang"
    if len(teka.petunjuk) < 2:
        return None, "petunjuk kurang dari 2"
    if not teka.penjelasan:
        return None, "penjelasan kosong"
    if bahasa == "ja":
        if not _JP_RE.search(teka.pertanyaan):
            return None, "pertanyaan bukan tulisan Jepang"
        if not teka.baca or not teka.terjemah:
            return None, "baca / terjemah kosong"
    jaw = normalisasi(teka.jawaban[0])
    if not jaw:
        return None, "jawaban kosong setelah normalisasi"
    if _bocor(teka.jawaban[0], teka.pertanyaan):
        return None, "jawaban muncul di pertanyaan"
    if any(_bocor(teka.jawaban[0], h) for h in teka.petunjuk[:2]):
        return None, "petunjuk membocorkan jawaban"
    # cocok() menerima SEMUA varian, jadi varian yang kata-katanya sudah ada di pertanyaan sama saja membocorkan jawaban:
    # pemain menang hanya dengan menyalin kata dari soal. Varian seperti itu dibuang (teka-teki tetap dipakai).
    aman = tuple(v for v in teka.varian if not _bocor(v, teka.pertanyaan))
    if aman != teka.varian:
        teka = replace(teka, varian=aman)
    return teka, ""


def _tulis_json(path: Path, data) -> None:
    """Tulis JSON secara atomik. Gagal tulis tidak boleh menjatuhkan server."""
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".iris_games_", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as f:
                json.dump(data, f, ensure_ascii=False, indent=2)
            os.replace(tmp, path)
        except BaseException:
            try:
                os.unlink(tmp)
            except OSError:
                pass
            raise
    except OSError:
        pass


def _thread_latar(fn: Callable[[], None]) -> None:
    threading.Thread(target=fn, daemon=True, name="iris-isi-ulang").start()


# ----------------------------------------------------------------------
# Game
# ----------------------------------------------------------------------
_BAHASA_STAT = ("id", "ja")
_KUNCI_PB = ("benar", "menyerah", "lewati", "salah", "poin")
_NAMA_BAHASA = {"id": "Indonesia", "ja": "Jepang"}


def _pb_awal() -> dict:
    """Statistik per bahasa teka-teki: {"id": {"benar": 0, ...}, "ja": {...}}."""
    return {b: {k: 0 for k in _KUNCI_PB} for b in _BAHASA_STAT}


_TGL_RE = re.compile(r"\d{4}-\d{2}-\d{2}")


def _harian_awal() -> dict:
    """tanggal/id = tantangan terakhir yang dimulai; hasil = '' (belum selesai) | 'benar' | 'menyerah';
    streak/terbaik = hari berturut-turut dijawab benar; terakhir = tanggal terakhir dijawab benar; total = jumlah hari benar; petunjuk = yang terpakai hari itu."""
    return {"tanggal": "", "id": "", "hasil": "", "streak": 0, "terbaik": 0, "terakhir": "", "total": 0, "petunjuk": 0}


def _stat_awal() -> dict:
    return {
        "benar": 0, "menyerah": 0, "lewati": 0, "poin": 0,
        "streak": 0, "streak_terbaik": 0, "riwayat": [],
        "dimainkan": [],   # v102: SEMUA id yang pernah muncul (riwayat hanya jendela anti-ulang 30 id)
        "harian": _harian_awal(),   # v240: tantangan harian
        "per_bahasa": _pb_awal(),   # rincian per bahasa; dihitung sejak pencatatan ini ada, jadi bisa lebih kecil dari total lama
    }


class GameTekaTeki:
    """Satu sesi game. `hakim(pertanyaan, jawaban, tebakan) -> bool` opsional:
    dipanggil hanya bila tebakan tidak cocok, untuk menilai apakah artinya
    setara (mis. lewat LLM). Panggilannya harus sinkron dan tanpa riwayat chat.

    `pembuat(bahasa, hindari) -> str | dict` opsional: meminta LLM membuat satu
    teka-teki baru (lihat `prompt_buat`). Dipanggil di thread latar saat stok
    yang belum pernah muncul menipis, jadi `mulai()` tidak pernah menunggu LLM.
    Hasil divalidasi `parse_teka`, dibuang bila mirip yang sudah ada, lalu
    disimpan ke `dinamis_path`. `pemeriksa(teka) -> bool` opsional untuk
    verifikasi kedua oleh LLM; teka-teki Jepang HANYA dibuat bila pemeriksa ada.
    Callback harus aman dipanggil dari thread lain."""

    def __init__(
        self,
        bank_path,
        state_path=None,
        *,
        rng: Optional[random.Random] = None,
        hakim: Optional[Callable[[str, list, str], bool]] = None,
        sekarang: Callable[[], float] = time.time,
        dinamis_path=None,
        pembuat: Optional[Callable[[str, list], object]] = None,
        pemeriksa: Optional[Callable[[Teka], bool]] = None,
        latar: Callable[[Callable[[], None]], None] = _thread_latar,
    ):
        self.bank, self.peringatan = muat_bank(bank_path)
        self.dinamis_path = Path(dinamis_path) if dinamis_path else None
        self.pembuat = pembuat
        self.pemeriksa = pemeriksa
        self.latar = latar
        self._kunci = threading.RLock()
        self._sedang_isi: set[str] = set()
        if self.dinamis_path and self.dinamis_path.exists():
            tambahan, warn = muat_bank(self.dinamis_path)
            ada = {t.id for t in self.bank}
            self.bank += [t for t in tambahan if t.id not in ada]
            self.peringatan += warn
        self.state_path = Path(state_path) if state_path else None
        self.rng = rng or random.Random()
        self.hakim = hakim
        self.sekarang = sekarang
        self.aktif: Optional[Ronde] = None
        self.stat = self._muat_stat()

    # --- status -------------------------------------------------------
    def sedang_main(self) -> bool:
        with self._kunci:
            self._cek_kedaluwarsa()
            return self.aktif is not None

    def _cek_kedaluwarsa(self) -> None:
        if self.aktif and self.sekarang() - self.aktif.aktivitas > KEDALUWARSA_DETIK:
            self.aktif = None

    # --- pintu masuk dari server.py -----------------------------------
    def tangani(self, teks: str) -> Optional[list[Balasan]]:
        """Kembalikan daftar Balasan bila pesan ini urusan game, selain itu None.
        v103: seluruh penanganan di bawah kunci (RLock): dua pesan yang masuk bersamaan tidak lagi bisa membuat
        self.aktif berubah jadi None di antara pemeriksaan dan pemakaiannya (AttributeError)."""
        with self._kunci:
            return self._tangani(teks)

    def _tangani(self, teks: str) -> Optional[list[Balasan]]:
        t = (teks or "").strip()
        if not t:
            return None
        self._cek_kedaluwarsa()

        if t.startswith("/"):
            bagian = t.split()
            cmd = bagian[0].casefold()
            if cmd in PERINTAH_UTAMA:
                arg = bagian[1].casefold() if len(bagian) > 1 else ""
                if arg in _SUB:
                    return self._sub(_SUB[arg])
                if arg in _MODE:
                    return self.mulai(_MODE[arg])
                return [Balasan(
                    "Pakai: /tekateki [id|jp|campur], /tekateki petunjuk, "
                    "/tekateki menyerah (atau /nyerah), /tekateki lewati, /tekateki stop, "
                    "/tekateki skor, /tekateki harian",
                    emosi="bingung", klip="miring")]
            if cmd in PERINTAH_PINTAS and self.aktif:
                return self._sub(PERINTAH_PINTAS[cmd])
            return None  # perintah lain lewat, ronde tetap hidup

        if self.aktif:
            if not cocok(t, self.aktif.teka):
                kt = set(_kata(t))
                n = len(_kata(t))
                negasi = bool(kt & _NEGASI)   # v103: "aku tidak menyerah" / "jangan skip" bukan perintah menyerah / lewati
                if not negasi and kt & _KATA_NYERAH and n <= 5:
                    return self.menyerah()
                if kt & _KATA_PETUNJUK and n <= 3:
                    return self.petunjuk()
                if not negasi and kt & _KATA_LEWATI and n <= 2:
                    return self.lewati()
            return self.jawab(t)
        return None

    def _sub(self, nama: str) -> list[Balasan]:
        return {
            "petunjuk": self.petunjuk,
            "menyerah": self.menyerah,
            "lewati": self.lewati,
            "stop": self.stop,
            "skor": self.skor,
            "harian": self.harian,
        }[nama]()

    # --- aksi ----------------------------------------------------------
    def mulai(self, mode: str = "campur", awalan: str = "") -> list[Balasan]:
        if not self.bank:
            return [Balasan("Bank teka-teki kosong atau gagal dibaca, "
                            "jadi aku belum bisa main.", emosi="sedih")]
        with self._kunci:
            pool = [t for t in self.bank if mode == "campur" or t.bahasa == mode]
            if not pool:
                return [Balasan("Belum ada teka-teki untuk mode itu.", emosi="sedih")]

            if self.aktif:
                awalan = awalan or "Oke, ganti teka-teki! "
            dimainkan = set(self.stat["dimainkan"])
            baru = [t for t in pool if t.id not in dimainkan]
            if not baru:  # semua sudah pernah muncul: kosongkan catatan pool ini
                ids = {t.id for t in pool}
                self.stat["dimainkan"] = [i for i in self.stat["dimainkan"] if i not in ids]
                baru = pool
            # v102: utamakan yang tidak ada di jendela anti-ulang; bila habis, pakai semua yang tersedia
            # jendela paling lebar setengah bank: kalau bank kecil, soal yang baru muncul tidak keluar lagi di putaran berikutnya
            baru_saja = set(self.stat["riwayat"][-max(1, min(RIWAYAT_MAKS, len(pool) // 2)):])
            jauh = [t for t in baru if t.id not in baru_saja]

            teka = self.rng.choice(jauh or baru)
            self.stat["riwayat"].append(teka.id)
            self.stat["riwayat"] = self.stat["riwayat"][-RIWAYAT_MAKS:]
            if teka.id not in self.stat["dimainkan"]:
                self.stat["dimainkan"].append(teka.id)
            ada = {t.id for t in self.bank}   # buang id yang sudah hilang dari bank (teka-teki buatan yang terpangkas)
            self.stat["dimainkan"] = [i for i in self.stat["dimainkan"] if i in ada]
            self.aktif = Ronde(teka=teka, mode=mode, aktivitas=self.sekarang())
            self._simpan()
        self._picu_isi_ulang(mode)
        return [self._tampilkan(teka, awalan)]

    # --- pembuatan teka-teki baru ---------------------------------------
    def _bahasa_boleh(self) -> list[str]:
        return ["id", "ja"] if self.pemeriksa else ["id"]

    def _picu_isi_ulang(self, mode: str) -> None:
        """Mulai pembuatan di latar untuk bahasa yang stok barunya menipis."""
        if not self.pembuat:
            return
        with self._kunci:
            riwayat = set(self.stat["dimainkan"])   # v102: bukan jendela 30 id, supaya stok sungguhan yang dihitung
            for b in self._bahasa_boleh():
                if mode not in ("campur", b) or b in self._sedang_isi:
                    continue
                sisa = sum(1 for t in self.bank if t.bahasa == b and t.id not in riwayat)
                if sisa <= ISI_ULANG_SISA:
                    self._sedang_isi.add(b)
                    try:
                        self.latar(lambda b=b: self.isi_ulang(b))
                    except Exception as e:
                        _log.warning("gagal menjadwalkan isi ulang teka-teki (%s): %s", b, e)
                        self._sedang_isi.discard(b)

    def isi_ulang(self, bahasa: str) -> Optional[Teka]:
        """Minta LLM membuat satu teka-teki, validasi, simpan. Sinkron (bisa lama);
        biasanya dipanggil lewat `latar`. Mengembalikan Teka baru atau None."""
        try:
            if not self.pembuat or bahasa not in self._bahasa_boleh():
                return None
            for _ in range(PERCOBAAN_BUAT):
                with self._kunci:
                    hindari = [t.pertanyaan for t in self.bank if t.bahasa == bahasa][-HINDARI_MAKS:]
                try:
                    raw = self.pembuat(bahasa, hindari)
                except Exception as e:
                    _log.warning("LLM gagal membuat teka-teki (%s): %s: %s", bahasa, type(e).__name__, str(e)[:120])
                    continue
                teka, _alasan = parse_teka(raw, bahasa, f"gen-{bahasa}-{uuid.uuid4().hex[:8]}")
                if teka is None or self._duplikat(teka):
                    continue
                if bahasa == "ja" or self.pemeriksa:
                    try:
                        if not (self.pemeriksa and self.pemeriksa(teka)):
                            continue
                    except Exception as e:
                        _log.warning("pemeriksa teka-teki gagal (%s): %s: %s", bahasa, type(e).__name__, str(e)[:120])
                        continue
                with self._kunci:
                    if self._duplikat(teka):
                        continue
                    self.bank.append(teka)
                    self._simpan_dinamis()
                return teka
            return None
        finally:
            with self._kunci:
                self._sedang_isi.discard(bahasa)

    def _duplikat(self, teka: Teka) -> bool:
        """Pertanyaan atau jawaban utama sudah ada di bank (bahasa yang sama)."""
        with self._kunci:
            q, j = normalisasi(teka.pertanyaan), normalisasi(teka.jawaban[0])
            for t in self.bank:
                if t.bahasa != teka.bahasa:
                    continue
                if normalisasi(t.pertanyaan) == q:
                    return True
                if j and j in {normalisasi(a) for a in t.semua_jawaban}:
                    return True
        return False

    def _simpan_dinamis(self) -> None:
        if not self.dinamis_path:
            return
        gen = [t for t in self.bank if t.id.startswith("gen-")][-DINAMIS_MAKS:]
        _tulis_json(self.dinamis_path, {"versi": 1, "teka_teki": [asdict(t) for t in gen]})

    def _tampilkan(self, teka: Teka, awalan: str = "") -> Balasan:
        if teka.bahasa == "ja":
            teks = f"{awalan}なぞなぞ: {teka.pertanyaan}"
            if teka.terjemah:
                teks += f"\n({teka.terjemah})"
        else:
            teks = f"{awalan}Teka-teki: {teka.pertanyaan}"
        teks += "\n(/petunjuk kalau buntu, /menyerah kalau nyerah)"
        return Balasan(
            teks, emosi="penasaran", klip="miring",
            ucapkan=(teka.baca or teka.pertanyaan) if teka.bahasa == "ja" else _jp("teka_id"),
            bahasa=teka.bahasa,
        )

    def jawab(self, tebakan: str) -> list[Balasan]:
        r = self.aktif
        if r is None:
            return [Balasan("Belum ada teka-teki. Ketik /tekateki untuk mulai!",
                            emosi="senang")]
        r.aktivitas = self.sekarang()

        benar = cocok(tebakan, r.teka)
        if not benar and self.hakim and 2 <= len(tebakan.strip()) <= 60:
            try:
                benar = bool(self.hakim(
                    r.teka.pertanyaan, list(r.teka.semua_jawaban), tebakan))
            except Exception:
                benar = False
        if benar:
            return self._benar()

        r.salah += 1
        self._hitung(r.teka.bahasa, "salah")
        teks = _KOMENTAR_SALAH[(r.salah - 1) % len(_KOMENTAR_SALAH)]
        sisa = min(len(r.teka.petunjuk), MAKS_PETUNJUK) - r.petunjuk_dipakai
        if r.salah % SALAH_SEBELUM_TAWAR == 0 and sisa > 0:
            teks += " Mau petunjuk? Ketik /petunjuk."
        return [Balasan(teks, emosi="menggoda",
                        klip="geleng" if r.salah == 1 else "miring",
                        ucapkan=_jp("salah"), bahasa="ja")]

    def _benar(self) -> list[Balasan]:
        r = self.aktif
        poin = max(1, POIN_DASAR - r.petunjuk_dipakai)
        bonus = HARIAN_BONUS if r.harian else 0
        poin += bonus
        s = self.stat
        s["benar"] += 1
        s["poin"] += poin
        self._hitung(r.teka.bahasa, "benar")
        self._hitung(r.teka.bahasa, "poin", poin)
        s["streak"] += 1
        s["streak_terbaik"] = max(s["streak_terbaik"], s["streak"])
        teka = r.teka
        tanpa_petunjuk = r.petunjuk_dipakai == 0
        self.aktif = None
        info_harian = self._selesai_harian(r, "benar") if r.harian else ""
        self._simpan()

        teks = (f"Benar! Jawabannya {teka.jawaban[0]}. "
                f"+{poin} poin (beruntun: {s['streak']})")
        if info_harian:
            teks += f"\n{info_harian} (bonus harian +{bonus})"
        if teka.penjelasan:
            teks += f"\n{teka.penjelasan}"
        return [Balasan(teks, emosi="senang",
                        klip="tari_ceria" if tanpa_petunjuk else "angguk",
                        ucapkan=_jp("benar"), bahasa="ja")]

    def petunjuk(self) -> list[Balasan]:
        r = self.aktif
        if r is None:
            return [Balasan("Belum ada teka-teki. Ketik /tekateki untuk mulai!",
                            emosi="senang")]
        r.aktivitas = self.sekarang()
        total = min(len(r.teka.petunjuk), MAKS_PETUNJUK)
        if total == 0:
            return [Balasan("Teka-teki ini tidak punya petunjuk. Coba tebak dulu!",
                            emosi="menggoda", klip="miring")]
        if r.petunjuk_dipakai >= total:
            return [Balasan("Petunjuknya sudah habis. Tebak atau /menyerah ya.",
                            emosi="menggoda", klip="miring")]
        teks = f"Petunjuk {r.petunjuk_dipakai + 1}/{total}: {r.teka.petunjuk[r.petunjuk_dipakai]}"
        r.petunjuk_dipakai += 1
        if r.harian and self.stat["harian"]["tanggal"] == r.hari:
            self.stat["harian"]["petunjuk"] = r.petunjuk_dipakai
            self._simpan()
        poin = max(1, POIN_DASAR - r.petunjuk_dipakai)
        teks += f"\n(Kalau benar sekarang: {poin} poin)"
        return [Balasan(teks, emosi="berpikir", klip="dagu",
                        ucapkan=_jp("petunjuk"), bahasa="ja")]

    def menyerah(self) -> list[Balasan]:
        r = self.aktif
        if r is None:
            return [Balasan("Tidak ada teka-teki yang sedang jalan.", emosi="netral")]
        teka = r.teka
        self.aktif = None
        self.stat["streak"] = 0
        self.stat["menyerah"] += 1
        self._hitung(teka.bahasa, "menyerah")
        info_harian = self._selesai_harian(r, "menyerah") if r.harian else ""
        self._simpan()
        teks = f"Yah, menyerah ya~ Jawabannya: {teka.jawaban[0]}."
        if teka.penjelasan:
            teks += f"\n{teka.penjelasan}"
        if info_harian:
            teks += f"\n{info_harian}"
        return [Balasan(teks, emosi="menggoda", klip="dagu",
                        ucapkan=_jp("menyerah"), bahasa="ja")]

    def lewati(self) -> list[Balasan]:
        r = self.aktif
        if r is None:
            return [Balasan("Tidak ada teka-teki yang sedang jalan.", emosi="netral")]
        if r.harian:
            return [Balasan("Tantangan harian tidak bisa dilewati. Jawab, minta /petunjuk, /menyerah, "
                            "atau /tekateki stop (lanjutkan nanti dengan /tekateki harian).",
                            emosi="menggoda", klip="miring")]
        lama, mode = r.teka, r.mode
        self.aktif = None
        self.stat["lewati"] += 1
        self._hitung(lama.bahasa, "lewati")
        return self.mulai(mode, awalan=f"Dilewati, jawabannya tadi {lama.jawaban[0]}. ")

    def stop(self) -> list[Balasan]:
        r = self.aktif
        if r is None:
            return [Balasan("Tidak ada teka-teki yang sedang jalan.", emosi="netral")]
        if r.harian:   # bisa dilanjutkan hari ini, jadi jawabannya jangan dibuka
            self.aktif = None
            return [Balasan("Oke, istirahat dulu. Tantangan harianmu belum selesai; lanjutkan kapan saja hari ini "
                            "dengan /tekateki harian.", emosi="senang", klip="angguk",
                            ucapkan=_jp("stop"), bahasa="ja")]
        jawaban = r.teka.jawaban[0]
        self.aktif = None
        return [Balasan(f"Oke, selesai dulu. Jawaban yang tadi: {jawaban}.",
                        emosi="senang", klip="angguk",
                        ucapkan=_jp("stop"), bahasa="ja")]

    # --- tantangan harian (v240) ------------------------------------------
    def _hari(self) -> str:
        return date.fromtimestamp(self.sekarang()).isoformat()

    def _streak_harian(self) -> int:
        """Beruntun hari yang masih hidup: terakhir dijawab benar hari ini atau kemarin, dan hari ini tidak menyerah."""
        h = self.stat["harian"]
        hari = self._hari()
        if h["tanggal"] == hari and h["hasil"] == "menyerah":
            return 0
        kemarin = (date.fromisoformat(hari) - timedelta(days=1)).isoformat()
        return h["streak"] if h["terakhir"] in (hari, kemarin) else 0

    def _pilih_harian(self, hari: str) -> Teka:
        """Satu teka-teki per tanggal, sama sepanjang hari. Sekali dipilih, id-nya disimpan, jadi bank yang bertambah
        di tengah hari tidak mengganti tantangan."""
        h = self.stat["harian"]
        if h["tanggal"] == hari:
            ada = next((t for t in self.bank if t.id == h["id"]), None)
            if ada is not None:
                return ada
        pool = sorted(self.bank, key=lambda t: t.id)
        return pool[int(hashlib.sha256(hari.encode("utf-8")).hexdigest(), 16) % len(pool)]

    def _selesai_harian(self, r: Ronde, hasil: str) -> str:
        """Catat hasil tantangan harian (sekali per hari). Mengembalikan kalimat untuk bubble, atau '' bila tidak dihitung."""
        h = self.stat["harian"]
        if h["tanggal"] != r.hari or h["hasil"]:
            return ""   # tidak cocok atau sudah tercatat: jangan dihitung dua kali
        sebelum = self._streak_harian()
        h["hasil"] = hasil
        h["petunjuk"] = r.petunjuk_dipakai
        if hasil == "benar":
            kemarin = (date.fromisoformat(r.hari) - timedelta(days=1)).isoformat()
            h["streak"] = h["streak"] + 1 if h["terakhir"] == kemarin else 1
            h["terbaik"] = max(h["terbaik"], h["streak"])
            h["terakhir"] = r.hari
            h["total"] += 1
            return f"Tantangan harian selesai! Beruntun harian: {h['streak']} hari (terbaik {h['terbaik']})."
        return ("Tantangan harian selesai tanpa jawaban benar"
                + (f"; beruntun {sebelum} hari berhenti" if sebelum else "") + ". Besok ada yang baru!")

    def harian(self) -> list[Balasan]:
        """/tekateki harian: satu teka-teki per hari (sama sepanjang hari), satu kali selesai, beruntun hari, bonus poin."""
        if not self.bank:
            return [Balasan("Bank teka-teki kosong atau gagal dibaca, jadi aku belum bisa main.", emosi="sedih")]
        with self._kunci:
            hari = self._hari()
            h = self.stat["harian"]
            if h["tanggal"] == hari and h["hasil"]:
                teks = "Tantangan harian hari ini sudah selesai (%s)." % ("dijawab benar" if h["hasil"] == "benar" else "menyerah")
                hidup = self._streak_harian()
                if hidup:
                    teks += f" Beruntun harian: {hidup} hari."
                teks += " Besok ada tantangan baru!"
                return [Balasan(teks, emosi="senang", klip="angguk", ucapkan=_jp("skor"), bahasa="ja")]
            teka = self._pilih_harian(hari)
            if h["tanggal"] != hari or h["id"] != teka.id:
                h.update(tanggal=hari, id=teka.id, hasil="", petunjuk=0)
            r = self.aktif
            awalan = ""
            if r is not None and r.harian and r.hari == hari:
                r.aktivitas = self.sekarang()   # sudah berjalan: tampilkan lagi tanpa mengulang petunjuk
            else:
                if r is not None:
                    awalan = "Oke, ganti teka-teki! "
                self.aktif = Ronde(teka=teka, mode="harian", aktivitas=self.sekarang(), harian=True, hari=hari,
                                   petunjuk_dipakai=min(h["petunjuk"], MAKS_PETUNJUK))
            self._simpan()
            hidup = self._streak_harian()
            awalan += "Tantangan harian! " + (f"(beruntun {hidup} hari) " if hidup else "")
            return [self._tampilkan(teka, awalan)]

    def skor(self) -> list[Balasan]:
        s = self.stat
        teks = (f"Benar: {s['benar']} | Menyerah: {s['menyerah']} | "
                f"Dilewati: {s['lewati']}\n"
                f"Poin: {s['poin']} | Beruntun: {s['streak']} "
                f"(terbaik {s['streak_terbaik']})")
        h = s.get("harian") or {}
        if h.get("tanggal"):
            if h["tanggal"] != self._hari():
                status = "belum dimulai"
            else:
                status = {"benar": "sudah benar", "menyerah": "menyerah"}.get(h["hasil"], "sedang berjalan")
            teks += (f"\nHarian: beruntun {self._streak_harian()} hari (terbaik {h['terbaik']}), "
                     f"{h['total']} hari benar, hari ini {status}")
        pb = s.get("per_bahasa", {})
        baris = []
        for b in _BAHASA_STAT:
            d = pb.get(b) or {}
            selesai = d.get("benar", 0) + d.get("menyerah", 0) + d.get("lewati", 0)
            if selesai == 0 and not d.get("salah", 0):
                continue
            akurasi = round(100 * d["benar"] / selesai) if selesai else 0
            baris.append(f"{_NAMA_BAHASA[b]}: benar {d['benar']} dari {selesai} ({akurasi}%), "
                         f"salah tebak {d['salah']}, {d['poin']} poin")
        if baris:
            teks += "\n" + "\n".join(baris)
            if sum((pb.get(b) or {}).get("benar", 0) for b in _BAHASA_STAT) < s["benar"]:
                teks += "\n(Rincian per bahasa dihitung sejak pembaruan ini, jadi bisa lebih kecil dari total.)"
        return [Balasan(teks, emosi="senang", ucapkan=_jp("skor"), bahasa="ja")]

    # --- penyimpanan ---------------------------------------------------
    def _muat_stat(self) -> dict:
        stat = _stat_awal()
        if not self.state_path or not self.state_path.exists():
            return stat
        try:
            data = json.loads(self.state_path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return stat
        if not isinstance(data, dict):
            return stat
        for k, v in stat.items():
            if k in ("riwayat", "dimainkan"):
                lama = data.get(k)
                if isinstance(lama, list):
                    bersih = [x for x in lama if isinstance(x, str)]
                    stat[k] = bersih[-RIWAYAT_MAKS:] if k == "riwayat" else list(dict.fromkeys(bersih))[-5000:]
            elif k == "harian":
                lama = data.get(k)
                if isinstance(lama, dict):
                    for kk in ("tanggal", "terakhir"):
                        if isinstance(lama.get(kk), str) and _TGL_RE.fullmatch(lama[kk]):
                            stat[k][kk] = lama[kk]
                    if isinstance(lama.get("id"), str):
                        stat[k]["id"] = lama["id"][:100]
                    if lama.get("hasil") in ("", "benar", "menyerah"):
                        stat[k]["hasil"] = lama["hasil"]
                    for kk in ("streak", "terbaik", "total", "petunjuk"):
                        n = lama.get(kk)
                        if isinstance(n, int) and not isinstance(n, bool):
                            stat[k][kk] = max(0, min(n, 100000))
                    if not stat[k]["tanggal"]:   # tanpa tanggal sah, tantangan itu dianggap belum pernah dimulai
                        stat[k]["id"], stat[k]["hasil"], stat[k]["petunjuk"] = "", "", 0
            elif k == "per_bahasa":
                lama = data.get(k)
                if isinstance(lama, dict):
                    for b in _BAHASA_STAT:
                        isi = lama.get(b)
                        if not isinstance(isi, dict):
                            continue
                        for kk in _KUNCI_PB:
                            n = isi.get(kk)
                            if isinstance(n, int) and not isinstance(n, bool):
                                stat[k][b][kk] = max(0, n)
            elif isinstance(data.get(k), int) and not isinstance(data.get(k), bool):
                stat[k] = max(0, data[k])
        if not isinstance(data.get("dimainkan"), list):   # berkas simpanan lama: mulai dari jendela riwayat
            stat["dimainkan"] = list(dict.fromkeys(stat["riwayat"]))
        return stat

    def _hitung(self, bahasa: str, kunci: str, n: int = 1) -> None:
        pb = self.stat.get("per_bahasa", {}).get(bahasa)
        if pb is not None and kunci in pb:
            pb[kunci] += n

    def _simpan(self) -> None:
        if self.state_path:
            _tulis_json(self.state_path, self.stat)


# ----------------------------------------------------------------------
# Penghubung LLM (9Router / OpenAI-compatible)
# ----------------------------------------------------------------------
# Semua fungsi sinkron dan tanpa riwayat chat, jadi aman dipanggil dari thread
# latar GameTekaTeki.
_SISTEM_BUAT = ("Kamu penulis teka-teki yang teliti. Jawaban teka-tekimu selalu pasti dan "
                "tidak ambigu, dan kamu tidak pernah membocorkan jawaban di pertanyaan.")
_SISTEM_CEK = ("Kamu juri teka-teki yang ketat dan jujur. Kamu lebih suka menolak "
               "teka-teki yang diragukan.")
_PROMPT_CEK = (
    "Periksa teka-teki berikut dengan teliti.\n"
    "Pertanyaan: {q}\nJawaban utama: {a}\nVarian diterima: {v}\n"
    "Balas HANYA satu baris. Tulis OK kalau (1) jawaban utamanya memang jawaban yang "
    "benar dan satu-satunya yang masuk akal, (2) permainan kata / logika teka-teki "
    "benar-benar berlaku (untuk bahasa Jepang periksa bunyi dan tulisannya), dan "
    "(3) bahasanya wajar. Kalau tidak, tulis: SALAH: <alasan singkat>. Ragu = SALAH."
)
_RE_CEK = re.compile(r"^\W*(?:(OK)\W*|(SALAH)\b.*)$", re.I)


_RETRY_STATUS = {429, 500, 502, 503, 504}
_klien = None
_kunci_klien = threading.Lock()


def _http_klien():
    """Satu httpx.Client dipakai bersama (koneksi dipakai ulang). Dibuat malas dan aman antar-thread."""
    global _klien
    import httpx  # impor malas: modul ini tetap bisa dipakai tanpa httpx
    with _kunci_klien:
        if _klien is None:
            _klien = httpx.Client(
                timeout=httpx.Timeout(30.0),   # bawaan; _chat tetap memberi timeout sendiri per permintaan
                limits=httpx.Limits(max_keepalive_connections=5, max_connections=10),
            )
        return _klien


def tutup_klien() -> None:
    """Tutup klien HTTP bersama (dipanggil otomatis saat proses selesai; aman dipanggil berkali-kali)."""
    global _klien
    with _kunci_klien:
        k, _klien = _klien, None
    if k is not None:
        try:
            k.close()
        except Exception:   # penutupan tidak boleh menjatuhkan proses yang sedang berhenti   # noqa: S110
            pass


atexit.register(tutup_klien)


def _jeda_retry(r) -> float:
    """Jeda sebelum mengulang: ikuti Retry-After (detik) bila ada, dibatasi 1..5 detik."""
    try:
        return max(1.0, min(5.0, float(r.headers.get("retry-after", ""))))
    except (TypeError, ValueError):
        return 1.5


def _chat(url: str, key: str, model: str, system: str, user: str, timeout: float) -> str:
    import httpx

    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    klien = _http_klien()
    endpoint = f"{url.rstrip('/')}/chat/completions"
    body = {"model": model, "stream": False,
            "messages": [{"role": "system", "content": system},
                         {"role": "user", "content": user}]}
    r = None
    for percobaan in range(2):   # satu kali ulang untuk 429/5xx dan galat koneksi; timeout tidak diulang (sudah lama)
        try:
            r = klien.post(endpoint, headers=headers, timeout=timeout, json=body)
        except httpx.TimeoutException:
            raise
        except httpx.TransportError as e:
            if percobaan == 0:
                _log.debug("LLM tidak terjangkau, mengulang sekali: %s", e)
                time.sleep(1.5)
                continue
            raise
        if r.status_code in _RETRY_STATUS and percobaan == 0:
            _log.debug("LLM membalas %s, mengulang sekali", r.status_code)
            time.sleep(_jeda_retry(r))
            continue
        break
    r.raise_for_status()
    try:
        return r.json()["choices"][0]["message"]["content"] or ""
    except (ValueError, KeyError, IndexError, TypeError) as e:
        raise RuntimeError(f"balasan LLM tidak sesuai format ({type(e).__name__})") from e


def buat_pembuat(url: str, key: str, model: str, timeout: float = 60.0) -> Callable[[str, list], str]:
    def pembuat(bahasa: str, hindari: list) -> str:
        return _chat(url, key, model, _SISTEM_BUAT, prompt_buat(bahasa, hindari), timeout)
    return pembuat


def buat_pemeriksa(url: str, key: str, model: str, timeout: float = 45.0) -> Callable[[Teka], bool]:
    def pemeriksa(teka: Teka) -> bool:
        out = _chat(url, key, model, _SISTEM_CEK, _PROMPT_CEK.format(
            q=teka.pertanyaan, a=teka.jawaban[0], v=", ".join(teka.varian) or "-"), timeout)
        # Ambil baris putusan TERAKHIR (model penalar bisa menulis "OK, ..." di tengah
        # pikirannya). "OK" harus berdiri sendiri; "SALAH: alasan" boleh panjang.
        putusan = None
        for baris in _THINK.sub("", out).splitlines():
            m = _RE_CEK.match(baris.strip())
            if m:
                putusan = bool(m.group(1))
        if putusan is not None:
            return putusan
        return False   # format aneh = tolak
    return pemeriksa
