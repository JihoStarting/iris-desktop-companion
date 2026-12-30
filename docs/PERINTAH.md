<p align="center"><img src="img/hdr/perintah.svg" width="100%" alt="IRIS dokumentasi, Perintah"></p>

# Perintah chat dan pintasan keyboard

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <b>03 Perintah</b> &nbsp;·&nbsp;
  <a href="PANDUAN.md">04 Panduan</a> &nbsp;·&nbsp;
  <a href="KONFIGURASI.md">05 Konfigurasi</a> &nbsp;·&nbsp;
  <a href="PELUNCUR.md">06 Peluncur</a> &nbsp;·&nbsp;
  <a href="ARSITEKTUR.md">07 Arsitektur</a> &nbsp;·&nbsp;
  <a href="STRUKTUR.md">08 Struktur</a> &nbsp;·&nbsp;
  <a href="KEAMANAN.md">09 Keamanan</a> &nbsp;·&nbsp;
  <a href="STATUS.md">10 Status</a> &nbsp;·&nbsp;
  <a href="PEMECAHAN-MASALAH.md">11 Pemecahan masalah</a> &nbsp;·&nbsp;
  <a href="CHANGELOG.md">12 Changelog</a> &nbsp;·&nbsp;
  <a href="API.md">13 API</a> &nbsp;·&nbsp;
  <a href="CCTV.md">14 CCTV</a> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

## Perintah chat

Ketik di kotak input overlay. Ketik `/help` untuk daftar lengkap di aplikasi. Perintah yang tidak dikenal diteruskan ke server.

### Agen dan sistem

| Perintah | Fungsi |
|---|---|
| `/agen <tugas>` (alias `/agent`, `/h`) | Beri tugas ke Hermes Agent, misalnya `/agen sebutkan isi folder Download` |
| `/rea [cepat\|dalam] <path> [fokus]` (alias `/reverse`) | Bedah file atau folder secara statis lewat Hermes; `cepat` hanya triase lokal tanpa Hermes. Lihat [Membedah file dengan `/rea`](PANDUAN.md#membedah-file-dengan-rea) |
| `/rea xref <path> <API, string, atau alamat>` dan `/rea disasm <path> [entry\|0xAlamat] [baris]` | Alat RE Lab lokal untuk PE x86 / x64, tanpa Hermes (v99). Seret file apa pun (bukan gambar) ke overlay = `/rea cepat` |
| `/chrome`, `/akun` | Mini-browser multi-akun, lihat [bagiannya](PANDUAN.md#mini-browser-chrome) |
| `/lokal daftar` | Daftar aplikasi yang boleh dibuka; ketik nomor atau nama untuk membukanya |
| `/ringkas <link video> [fokus]` (alias `/summarize`) | Hermes mengambil transkrip video lalu merangkumnya; tanpa link memakai link di clipboard |
| `/vagen [nyala\|mati]` | Ucapan berbentuk perintah (timer, tema, layar, dan sebagainya) atau tugas (buka, cari, cek, dan sebagainya) otomatis dijalankan; tanpa argumen menampilkan daftar contoh. Kalimat tanya tetap jadi obrolan biasa |
| `/suara [nomor\|nama\|acak\|reset]` | Pilih suara Iris: Shikoku Metan, Kasukabe Tsumugi, atau Meimei Himari; tanpa argumen menampilkan daftarnya (v265) |
| `/niat [nyala\|mati\|agen nyala\|mati\|luas nyala\|mati\|uji <kalimat>]` (alias `/pahami`) | **AI perintah (v246).** Ketik bebas seperti ngobrol tanpa `/`, mis. `ingatkan aku 10 menit lagi buat angkat jemuran`, `bangunin aku jam setengah 6 pagi besok`, `tolong ganti tema jadi gelap dan kecilin suaramu`, atau `carikan file proposal KKNT di folder Download`. Pola lokal v245 dicoba dulu (cepat, tanpa model); bila tidak cocok dan kalimatnya berbau perintah, model memilih: perintah `/` dari daftar, tugas agen, atau obrolan biasa. Chat menampilkan `dijalankan sebagai: ...` supaya kelihatan apa yang terjadi. Perintah yang menghapus atau mengosongkan data, menjadwalkan agen, atau membuka alat RE **tidak pernah** dijalankan otomatis (ditampilkan, ketik sendiri). Tugas agen memakai kalimatmu apa adanya lewat jalur `/agen` biasa, jadi kartu konfirmasi dan izin Hermes tetap berlaku. Ragu, galat, atau waktu habis = obrolan biasa. `uji <kalimat>` menampilkan usul model tanpa menjalankannya; `luas` menanyakan hampir semua kalimat pendek ke model (lebih lambat dan boros kuota); awali `\` untuk memaksa obrolan biasa. Bawaan nyala |
| `/status` | Tampilkan hasil `/health` (VOICEVOX, 9Router, Hermes, token) |
| `/kualitas [auto\|tinggi\|normal\|hemat]` | Atur kualitas gambar; tanpa argumen melaporkan tingkat sekarang. Perintah ini juga mengosongkan batas bawah otomatis yang dinaikkan setelah WebGL hilang |

### Waktu dan fokus

| Perintah | Fungsi |
|---|---|
| `/timer N [nama]` | Timer N menit |
| `/pomodoro` | Sesi pomodoro 25/5 |
| `/batal` | Batalkan timer |
| `/alarm HH:MM [nama]` | Pasang alarm (`/alarm` untuk daftar, `/alarm batal <no\|semua>` untuk menghapus) |
| `/pagi` (alias `/ringkasan`) | Ringkasan pagi lokal (v130, belum dites di overlay): tanggal, kartu yang jatuh tempo, jadwal dan alarm yang masih tersisa hari ini, fokus kemarin dan 7 hari terakhir |
| `/uji [reaksi\|pc]` | Pemeriksaan mandiri (v129, belum dites di overlay): apakah `index.html`, `server.py`, `preload.js`, klip animasi, dan penyimpanan lokal cocok dengan `app.js`; `/uji reaksi` memutar semua reaksi sistem satu per satu. `/uji pc` menampilkan daftar cek uji manual di PC (18 butir, dari fitur yang masih "Belum diuji"); `/uji pc centang <nomor ...>` menandai lulus (centang lagi = batal), `/uji pc reset` mengosongkan. Hanya menyimpan nomor di localStorage `iris.ujipc` (v161, belum dites di overlay) |
| `/jadwal [harian\|kerja] HH:MM <tugas>` | Jadwalkan tugas agen (v128, belum dites di overlay): sekali (bawaan), harian, atau hari kerja Sen sampai Jum. `/jadwal` = daftar, `/jadwal batal <no\|semua>`, `/jadwal jalan <no>` (jalankan sekarang, jadwal tidak berubah), `/jadwal mati\|nyala` (saklar semua jadwal) |
| `/jam` | Iris mengucapkan jam (`/jam nyala` untuk tiap jam) |
| `/istirahat N` | Pengingat istirahat tiap N menit aktif (15 sampai 240; `/istirahat mati` untuk mematikan) |
| `/statistik [minggu\|reset\|llm]` (alias `/stat`, `/stats`) | Statistik sesi Pomodoro 7 hari terakhir, ditambah baris `/timer` biasa yang selesai penuh (v158; tidak masuk total fokus dan rantai); `minggu` = rekap 4 minggu Senin sampai Minggu dengan selisih minggu ini dan minggu lalu (v158); `reset` menghapus catatan; `llm [hari\|minggu\|bulan]` (bawaan 7 hari) menampilkan pemakaian model bahasa per fitur dan per model: panggilan, galat, rata-rata detik, karakter kirim dan terima (v240; hanya angka, lihat [Konfigurasi](KONFIGURASI.md#pemakaian-llm-dan-model-cadangan)) |
| `/catat [<teks>\|tambah <teks>\|cari <kata>\|hapus <nomor...>\|hapus semua ya]` (alias `/note`, `/notes`) | Catatan singkat (v160): `/catat <teks>` menambah, `/catat` saja menampilkan 30 terbaru, `cari` mencari kata, `hapus 2 4` menghapus menurut nomor, `hapus semua ya` mengosongkan. `tambah` memaksa menambah walau teksnya diawali kata perintah (`/catat tambah hapus sampah`). Maksimal 200 catatan @ 500 karakter; penuh = ditolak, tidak ada yang dibuang diam-diam. Disimpan di localStorage overlay (`iris.catat`); **tidak dikirim ke server atau model** dan tidak dibaca Iris |
| `/todo [<teks>\|selesai <nomor...>\|buka <nomor...>\|hapus <nomor...>\|bersih]` (alias `/tugasku`) | Daftar tugas dengan centang ☐ / ☑ (v160): `/todo <teks>` menambah, `/todo` saja menampilkan daftar, `selesai 1 3` mencentang (alias `done`), `buka 3` membatalkan centang, `hapus 2` menghapus, `bersih` membuang yang selesai. Maksimal 100 tugas, lokal (`iris.todo`), tanpa server atau model. Nomor bergeser setelah penghapusan, jadi cek daftar dulu. Tidak bentrok dengan `/agen` (tugas Hermes) maupun `/cari` (Google di panel `/chrome`) |
| `/sapa [nyala\|mati\|sekarang]` | Sapaan sesuai waktu (bawaan mati); `sekarang` memaksa satu sapaan untuk slot saat ini tanpa mencatatnya |
| `/funfact [sekarang\|10-30\|20\|mati\|nyala]` (alias `/ff`, `/tahukah`) | Atur fun fact acak; `/funfact topik <topik>`, `/funfact bawaan`, `/funfact model` |
| `/fokus` | Mode fokus (karakter dan bubble hilang) |
| `/bisu` | Matikan suara |
| `/tidur` | Iris tidur (bangun: klik dia). `/tidur [5-20\|10\|mati\|nyala]` mengatur tidur otomatis di waktu acak antara dua angka itu (menit diam) |

### Layar dan belajar

| Perintah | Fungsi |
|---|---|
| `/layar [tanya]` | Ambil screenshot lalu bertanya |
| `/terjemah [auto\|ja\|en\|teks]` (alias `/tl`, `/translate`) | Pilih area layar dengan menyeret, lalu terjemahkan teks di area itu; tanpa argumen memakai pilihan bahasa di menu. Tambahan: `ulang` (pakai lagi area terakhir), `penuh` (seluruh layar), `teks` (balasan teks saja), `tutup` (lepas terjemahan yang menempel), `tempel nyala\|mati`. Lihat [Terjemah layar](PANDUAN.md#terjemah-layar-ocr) |
| `/rangkum [halaman] [fokus]` | Rangkum halaman yang terbuka di `/chrome` |
| `/rangkum <link> [fokus]` | Rangkum sebuah link lewat Hermes (link lokal dan jaringan pribadi ditolak) |
| `/rangkum <path penuh> [fokus]` | Rangkum sebuah file lewat Hermes (path berspasi diapit tanda kutip; di sandbox praktis hanya folder kerja agen) |
| `/tawar [nyala\|mati]` | Tawaran aksi saat menyalin teks (bawaan mati) |
| `/clip` | Tanya isi clipboard |
| `/ocr [word] [id\|en\|ja] [baris] [nama "x"] ["folder\|file" ...]` | Baca teks dari foto atau tangkapan layar (lampiran gambar, path dalam tanda kutip, atau gambar di clipboard). Hasilnya tampil di chat dengan tombol Salin; `word` menyimpannya sebagai berkas Word yang bisa diedit di Downloads. Lihat [Foto jadi teks atau Word](PANDUAN.md#foto-jadi-teks-atau-word-ocr) |
| `/pantau` | Komentar layar otomatis (ditandai 👁) |
| `/belajar [topik]` | Mode belajar bahasa Jepang, mis. `/belajar makanan` |
| `/kana [hira\|kata\|campur] [lengkap] [kombinasi]` | Kuis kana lokal; `stop` atau `/kana stop` mengakhiri |
| `/tekateki [id\|jp\|campur]` (alias `/riddle`, `/nazonazo`) | Mulai game teka-teki; `/tekateki harian` (satu teka-teki per hari, bonus poin, hitungan hari beruntun; v240), `/tekateki petunjuk`, `/tekateki menyerah`, `/tekateki lewati`, `/tekateki skor`, `/tekateki stop` |
| `/petunjuk` (alias `/hint`, `/clue`) | Minta petunjuk pada ronde berjalan |
| `/menyerah` (alias `/nyerah`, `/giveup`) | Menyerah dan lihat jawabannya |
| `/skip` | Lewati teka-teki ini (sama dengan `/tekateki lewati`) dan mulai yang baru |

### Dokumen dan berkas

Belum dites di overlay (lihat [Status pengujian](STATUS.md#status-pengujian)). Hasil berkas disimpan ke Downloads dan ditampilkan di kartu hasil. Alat PDF memakai `pypdf` + Pillow; yang lain opsional (tabel dependensi di bawah).

| Perintah | Fungsi |
|---|---|
| `/ocr [word] [id\|en\|ja] [baris] [nama "x"] ["folder\|file" ...]` | Foto atau tangkapan layar jadi teks atau Word (v147). Lihat [Foto jadi teks atau Word](PANDUAN.md#foto-jadi-teks-atau-word-ocr) |
| `/pdf [scan\|abu\|bw\|warna] [dicari] [bahasa id\|en\|ja] [tanpa-lurus] [pas] [nama "x"] ["folder\|file" ...]` | Foto jadi PDF, satu gambar per halaman. `scan` = ala pemindai; bila OpenCV terpasang tepi kertas dicari lalu foto diluruskan dan cahaya diratakan (v148, v151); `abu`, `bw`, `warna` = mode scan dengan hasil abu-abu, hitam-putih, atau warna; `dicari` = PDF dengan lapisan teks tak terlihat (butuh Tesseract) |
| `/docx [scan] [tanpa-lurus] [nama "x"] [ke "tujuan.docx"] ["folder\|file" ...]` | Foto jadi dokumen Word; `ke "file.docx"` menambahkan ke akhir salinan file Word itu (aslinya tidak diubah; butuh `python-docx`) |
| `/gabung ["a.pdf" "b.pdf" ...]` | Gabung beberapa PDF jadi satu (PDF yang dilampirkan ikut; butuh `pypdf`) |
| `/pisah <halaman> [nama "x"]` | Ambil halaman tertentu dari satu PDF: `3-5`, `1,4,7`, `3-` (sampai akhir), `terakhir` (v149) |
| `/rotasi [kiri\|kanan\|balik\|90\|180\|270] [halaman]` | Putar halaman PDF (bawaan semua halaman, 90 searah jarum jam). Bukan `/putar`, karena itu sudah dipakai YouTube di panel `/chrome` (v149) |
| `/kompres [rendah\|sedang\|tinggi]` | Kecilkan ukuran PDF untuk WA atau email: gambar di dalamnya dikodekan ulang, teks tidak disentuh (v149) |
| `/pdf2img [halaman] [dpi 150] [png]` | Halaman PDF jadi gambar; satu halaman = satu gambar, lebih = satu `.zip`. Tanpa `pypdfium2` hanya gambar tertanam yang diambil (v149) |
| `/kecilkan [rendah\|sedang\|tinggi] [sisi 1600] [kualitas 70]` | Kompres foto (satu atau banyak): format tetap, HEIC jadi JPG, data EXIF dibuang; banyak gambar = satu `.zip` (v150) |
| `/ubah jpg\|png\|webp [sisi 1200 \| 50%] [kualitas 80]` | Ganti format dan atau ukuran gambar (v150) |
| `/konversi <docx\|pdf\|txt\|xlsx\|csv> [nama "x"] ["path" ...]` (alias `/format`) | Ubah format Dokumen dan Spreadsheet. Sumber: lampiran file (`pdf`, `docx`, `xlsx`, `csv`, `txt`) atau path dalam tanda kutip (`.doc` dan `.xls` lama hanya lewat path). Banyak berkas sekali jalan boleh; hasilnya satu `.zip`, dan berkas yang gagal dilewati lalu dilaporkan. Peta: `docx` jadi txt, pdf; `doc` jadi docx, pdf, txt; `pdf` jadi txt, docx; `txt` jadi docx, pdf; `xlsx` jadi csv, txt, pdf; `xls` jadi xlsx, csv, txt, pdf; `csv` jadi xlsx, pdf, txt. Lihat [Ubah format dokumen](#ubah-format-dokumen-konversi) |
| `/notulen [judul "x"] [peserta "A, B"] [tanggal "x"] [transkrip] [nama "x"] ["rekaman" ...]` | Rekaman rapat (audio atau video, lampiran atau path; atau transkrip `.txt` `.srt` `.vtt` `.md` `.log`) jadi notulen Word: ringkasan, keputusan, tabel tugas (siapa, tenggat). `transkrip` menyertakan transkrip lengkap sebagai lampiran. Butuh faster-whisper untuk audio; paling banyak 3 file sekali jalan; rapat panjang diproses lama dan tombol berhenti membatalkannya (v151) |
| `/surat <permohonan\|izin\|undangan\|pengantar> kepada "x" isi "paragraf 1 \| paragraf 2" [perihal "x"] [nomor "x"] [tanggal "x"] [kota "x"] [instansi "x"] [alamat "x"] [rincian "Hari: Senin \| Tempat: Aula"] [lampiran "x"] [tempat "x"] [jabatan "x"] [ttd "x"] [tembusan "a \| b"] [berkas "x"]` | Surat resmi jadi Word satu halaman A4 dari isian, **tanpa model** dan tanpa jaringan; tanggal bawaan hari ini; `/surat` saja menampilkan contoh (v153) **v154:** tambah kata `pdf` (tanpa tanda kutip, mis. `/surat izin pdf kepada "x" isi "y"`) untuk keluaran PDF; tata letaknya sama dengan Word. Butuh `pip install reportlab` di server; tanpanya muncul pesan yang menyebut paketnya, dan Word tetap bisa dibuat. Karakter di luar WinAnsi (cp1252) diganti `?` di PDF. **v155, template:** `/surat simpan <nama> <jenis> ...isian` menyimpan isian (kop, kota, jabatan, ttd, tembusan, isi, dst.; nilai boleh berisi penampung `{kunci}`); `/surat pakai <nama> [isian baru] [set kunci "nilai" ...] [pdf\|word]` membuat surat (isian baru menimpa isian template, `set` mengisi penampung, penampung yang belum diisi ditolak); `/surat template` (alias `daftar`) dan `/surat hapus <nama>`. Maksimal 20 template, disimpan di localStorage overlay (`iris.suratTpl`) seperti macro, jadi tidak ikut terbawa bila data overlay dihapus. |
| `/berkas <nama> [.pdf] [di "folder"] [maks 20] [urut nama]` (alias `/file`, `/files`) | Cari file lokal menurut **nama** (isi tidak dibaca). Bawaan: Documents, Downloads, Desktop, Pictures, Videos, Music; lokasi terlarang dilewati; `maks` 1 sampai 50. Hasil bisa ditampilkan, dilampirkan (lalu `/rangkum`, `/notulen`, `/gabung`), atau path-nya disalin untuk `/pdf "path"`. Bukan `/cari`: itu pencarian Google di panel `/chrome` (v152) **v154:** tiap hasil punya tombol langsung menurut jenis file: **Rangkum** (dokumen / teks), **Notulen** (audio / video), **Kompres** dan **Ke gambar** (PDF), **Ke PDF** dan **Kecilkan** (gambar), tanpa Lampirkan atau Salin path. Tombol memanggil perintah yang sama dengan mengetiknya (perhatikan: alat PDF dan gambar mengosongkan lampiran yang sedang terpasang). |

Alias bahasa Inggris: `/split`, `/rotate`, `/compress`, `/resize`, `/convert`, `/merge`, `/word`, `/minutes`, `/letter`. `/convert` mengubah format **gambar** (`/ubah`); untuk Word, PDF, dan Excel pakai `/konversi` (alias `/format`).

**Foto HEIC (iPhone).** Butuh paket opsional `pillow-heif` (`.\.venv\Scripts\python.exe -m pip install pillow-heif`), lalu server di-restart. Menyeret file `.heic` / `.heif` ke Iris langsung menjadikannya PDF; tahan **Shift** saat menyeret untuk triase `/rea`.

**Dependensi.** Wajib: `pillow` (dan `pypdf` untuk `/gabung` dan alat PDF). `/konversi` memakai `python-docx` (baca `.docx`), `pypdf` (baca PDF), `reportlab` (tulis PDF), dan `openpyxl` (baca dan tulis `.xlsx`); tiap jalur hanya butuh paketnya sendiri dan memberi pesan yang menyebut paket yang kurang. `xlrd` (baca `.xls` lama) dan LibreOffice (`.doc`, `.xls`, PDF dengan tata letak asli) opsional. Opsional lain, masing-masing hanya membuka satu kemampuan: `reportlab` (`/surat ... pdf`, v154), `python-docx` (`/docx ke`), `pypdfium2` (`/pdf2img` halaman teks atau vektor), `pillow-heif` (foto HEIC), `opencv-python-headless` (pelurusan foto kertas, perataan cahaya, deteksi putar), `pytesseract` + Tesseract (`/pdf dicari`, deteksi orientasi OSD), `faster-whisper` (`/notulen` dari audio). Tanpa yang opsional, fitur terkait memberi pesan jelas atau dilewati; mode scan tetap jalan tanpa OpenCV.

Variabel lingkungan untuk fitur ini ada di tabel [Opsional (`IRIS_*`)](KONFIGURASI.md#opsional-iris_).

### Ubah format dokumen (`/konversi`)


<p align="center"><img src="img/konversi.svg" width="100%" alt="Peta konversi: DOCX, DOC, PDF, TXT, XLSX, XLS, dan CSV ke format tujuan"></p>

Perintah `/konversi` (modul konversi di `iris_docs.py`) mengubah format Dokumen dan Spreadsheet tanpa model dan tanpa jaringan. Contoh: lampirkan `laporan.docx` lalu ketik `/konversi pdf`; atau `/konversi csv "D:\data\penjualan.xlsx"`. Hasil disimpan ke Downloads dan kartunya punya tombol **Tampilkan**.

| Dari | Ke | Catatan |
|---|---|---|
| `.docx` | txt, pdf | Teks dan tabel dipindahkan. Tanpa LibreOffice, PDF hanya berisi teks dan tabel (gambar dan tata letak asli tidak ikut), dan Iris memberi tahu |
| `.doc` | docx, pdf, txt | Butuh LibreOffice |
| `.pdf` | txt, docx | Hanya teks: tabel, kolom, dan gambar tidak dipertahankan; satu halaman PDF jadi satu halaman Word. PDF hasil pindai (tanpa lapisan teks) ditolak dengan petunjuk `/pdf2img` lalu `/ocr` |
| `.txt` | docx, pdf | Pengodean UTF-8 atau Windows-1252 dikenali otomatis |
| `.xlsx` | csv, txt, pdf | Rumus dipindahkan sebagai **nilai terakhir yang tersimpan**, bukan rumusnya; format sel tidak ikut. Banyak lembar: satu `.csv` per lembar dalam satu `.zip`. CSV ditulis UTF-8 dengan BOM supaya Excel Windows membacanya benar |
| `.xls` | xlsx, csv, txt, pdf | Butuh `xlrd` atau LibreOffice (LibreOffice menjaga rumus dan format saat ke `.xlsx`) |
| `.csv` | xlsx, pdf, txt | Pemisah (koma, titik koma, tab, atau garis tegak) dikenali otomatis. Angka tanpa nol di depan jadi angka; kode dan nomor telepon tetap teks. Sel yang diawali `=` **tidak pernah** jadi rumus |

Batas: baris, sel, dan ukuran hasil dibatasi (lihat `IRIS_CONV_*` di [Konfigurasi](KONFIGURASI.md#opsional-iris_)); berkas `.docx` dan `.xlsx` yang isinya setelah dibuka sangat besar ditolak (perlindungan zip-bomb). Server di WSL tidak memakai `soffice.exe` milik Windows (tidak bisa membaca folder sementara Linux); pasang LibreOffice versi Linux di WSL, atau jalankan server di Windows dan isi `IRIS_SOFFICE`. Huruf non-Latin di PDF hanya tercetak bila ada font TTF di komputer (atau isi `IRIS_CONV_FONT`).

### Memori dan penampilan

| Perintah | Fungsi |
|---|---|
| `/ingat <hal>` | Simpan sesuatu ke memori |
| `/memori` | Lihat isi memori |
| `/lupa <no\|semua>` | Hapus satu memori atau semuanya |
| `/mood [reset\|mati\|nyala]` | Lihat suasana hati Iris (bertahan antarhari) |
| `/mode [santai\|guru\|serius]` (alias `/gaya`) | Gaya bicara Iris (v127, belum dites di overlay): `santai` bawaan, `guru` sabar dan menjelaskan langkah demi langkah (koreksi lembut, balasan boleh sampai 6 baris), `serius` tanpa godaan, gosip, atau candaan dan singkat (1 sampai 2 baris, Jepang boleh bentuk sopan). Tanpa argumen menampilkan gaya aktif; bisa juga dipilih di Pengaturan, "Gaya". Berlaku mulai pesan berikutnya dan tersimpan |
| `/baju [nomor\|nama]` | Ganti baju |
| `/tema [nomor\|nama]` | Ganti tema warna (Otomatis, Semi, Panas, Gugur, Dingin, Layar Biru `bsod`, Layar Biru Gelap `bsodgelap`) |
| `/badan [penuh\|setengah]` | Tampilan tubuh penuh atau setengah badan |
| `/2d` / `/3d` | Ganti karakter ke gambar 2D atau model 3D |
| `/live2d [nomor\|nama]` | Daftar atau pilih model Live2D |
| `/bayangan [nyala\|mati]` | Bayangan karakter |
| `/angkat [nyala\|mati]` | Izinkan atau cegah mengangkat Iris dari badan |
| `/nari [1-10\|stop]` (v156) | Iris menari memutar klip `tari_ceria` sekali atau beberapa kali berturut-turut; berhenti sendiri saat tidur, duduk, mengintip, atau mode fokus. `/nari musik [nyala\|mati]` (v157, bawaan mati): menari sekali saat lagu baru mulai (butuh pembaca lagu `/lagu nyala`), jeda minimal 5 menit |
| `/duduk klip [mati\|nyala]` (v156) | Pakai klip duduk saat Iris duduk di jendela (bawaan nyala) dan tampilkan statusnya |
| `/duduk [nyala\|mati\|sini]` | Iris duduk di tepi atas jendela terdekat (bawaan mati); `/duduk cek` melaporkan kenapa dia mau atau tidak mau duduk (hanya angka posisi) |
| `/sembunyi [nyala\|mati\|detik]` (alias `/intip`, `/peek`) | Iris mengintip dari tepi layar; angka = berapa detik sebelum balik ke tepi (bawaan 3) |
| `/muncul` | Keluar dari tepi layar dan matikan mode mengintip |
| `/atas [nyala\|mati]` | Selalu di atas jendela lain |
| `/ekspor` | Ekspor percakapan ke HTML |
| `/palet` (alias `/palette`) | Buka Command Palette (sama dengan `Ctrl+K`) |
| `/sistem [nyala\|mati]` | Monitor CPU / RAM langsung di pojok kiri atas |
| `/fps [nyala\|mati]` | Angka FPS di dalam pil status layanan (tanpa CPU / RAM) |
| `/animasi [nama\|daftar\|stop]` | Cek klip `.vrma`: panel daftar (klik untuk memutar, ulang, kecepatan, putar semua); `/animasi nama` memutar langsung |
| `/gerakan [nama\|daftar\|semua\|stop\|lengan 0-1]` | Cek gerakan prosedural (kepala, mata, bahu, napas; belum dites di overlay): `daftar` menampilkan tiap gerakan dengan durasi dan emosi pemicunya, `nama` memutar satu (klip yang sedang jalan dihentikan), `semua` memutar berurutan, `stop` memudarkan, `lengan 0.4` menaikkan kekuatan gerak lengan (bawaan 0, hanya sampai overlay dimuat ulang). Alias `/gesture`, `/gest` |
| `/aura [nyala\|mati]` | Partikel dan cahaya tepi di sekitar karakter |
| `/cadangan` dan `/pulihkan` (v216; tes otomatis ujung ke ujung lulus, belum dites di overlay sungguhan) | Simpan semua data lokal overlay (kunci `iris.*` di localStorage: tugas, agenda, catatan, kartu belajar, pengaturan) ke satu berkas JSON di Downloads, dan pulihkan dari berkas itu. Murni lokal; pulihkan menimpa kunci yang ada di berkas, meminta konfirmasi dulu, lalu memuat ulang overlay. Berkas hanya diterima bila berupa objek JSON, maksimal 20 MB |
| `/catatcari [catatan\|tugas\|agenda\|kartu] <kata>` (v217, belum dites di overlay) | Cari di semua data lokal: catatan `/catat`, tugas dan agenda widget, kartu belajar `/kartu`. Beberapa kata = semuanya harus ada; huruf besar-kecil dan aksen diabaikan; `"frasa utuh"` dalam tanda kutip. Bukan `/cari` karena nama itu dipakai Google di panel `/chrome` |
| `/widget`, `/cuaca`, `/agenda`, `/tugas`, `/lagu` (v134, v168) | Widget Konteks HUD (lihat [Konteks dan widget HUD](PANDUAN.md#konteks-dan-widget-hud)); `/widget nyala` atau `semua` menyalakan semuanya lagi; **v254 dan v255:** `/widget timer` (atau `pomodoro`) dan `/widget iris` (atau `layanan`) menyalakan atau mematikan chip Timer dan chip Iris Kartu Lagu menampilkan lirik (v247, LRCLIB): `/lagu atur lirik [nyala\|mati]`; judul dan artis dikirim ke lrclib.net hanya saat kartu dibuka. **v248:** `/lagu atur lirikchip [nyala\|mati]` (lirik di chip lagu, bawaan mati; judul dan artis dikirim selama lagu diputar, juga saat kartu tertutup), `/lagu lirik geser +0,5\|-1\|0` (geseran lirik **per lagu**, `+` = lebih cepat; tanpa tanda = nilai pasti), `/lagu lirik reset` (hapus semua geseran), `/lagu info` (judul lagu sekarang), `/lagu ulang` (mulai dari awal lewat tombol sebelumnya), **v248d:** `/lagu lirik cari Artis - Judul` (cari manual), `/lagu lirik lain` (versi lirik berikutnya; juga "lirik salah"), `/lagu lirik otomatis [semua]` (lupakan pilihan manual); geseran maksimal 30 dtk. Bahasa ngobrol: "geser lirik lebih cepat", "lirik telat", "lirik kecepetan", "reset geseran lirik", "tampilkan lirik di chip", "lagu apa ini?", "putar ulang dari awal". **v249:** perintah `/lagu` bertambah banyak, lihat [Perintah `/lagu` lengkap](#perintah-lagu-lengkap-v249) di bawah. |
| `/ulang`, `/salin`, `/bersih`, `/volume [nilai\|+n\|-n]`, `/pengaturan`, `/muatulang` (v168) | Kirim ulang pesan chat terakhir, salin balasan Iris terakhir, kosongkan panel chat (riwayat server dan memori tidak tersentuh), atur volume, buka Pengaturan, dan muat ulang tampilan overlay (server tidak ikut). Alias `/suara` untuk `/vagen` dipindah ke `/volume`, dan `/rekap` digabung ke `/pagi` |
| `/help` | Daftar perintah di aplikasi |

### Perintah `/lagu` lengkap (v249)

Semua murni lokal di overlay (`ctx.js`). Satu-satunya yang menghubungi jaringan tetap pencarian lirik ke lrclib.net (judul dan artis). Ketik `/lagu bantuan` untuk daftar ini di aplikasi.

| Kelompok | Perintah | Fungsi |
|---|---|---|
| Kartu dan pembaca | `/lagu`, `/lagu nyala\|mati` | Buka kartu Lagu; nyalakan atau matikan pembaca lagu |
| | `/lagu status` | Ringkasan satu layar: pembaca, lagu, sumber lirik, geseran, jumlah favorit dan riwayat |
| | `/lagu info` | Judul, artis, status putar, dan pemutar |
| | `/lagu salin` | Salin `Judul — Artis` ke clipboard |
| | `/lagu bantuan` (alias `help`, `?`) | Daftar semua perintah lagu |
| Tombol media | `/lagu play\|jeda\|pause\|putar\|main\|resume\|lanjutkan\|toggle` | Putar atau jeda |
| | `/lagu next\|lanjut\|berikut\|berikutnya\|selanjutnya\|skip\|lewati` | Lagu berikutnya |
| | `/lagu prev\|balik\|sebelumnya\|kembali` | Lagu sebelumnya |
| | `/lagu ulang` | Mulai lagu dari awal (v248) |
| | `/lagu volume naik\|turun [1-10]`, `/lagu bisu` | Volume sistem (bawaan 2 langkah) dan mute, lewat tombol media yang sama dengan ucapan "volume naik" |
| Riwayat | `/lagu riwayat [hapus]` | Lihat atau hapus riwayat |
| | `/lagu riwayat cari <kata>` | Cari di riwayat (judul dan artis) |
| | `/lagu riwayat salin` | Salin seluruh riwayat |
| Favorit | `/lagu simpan` | Simpan lagu yang sedang diputar (maks 30, lokal di `iris.ctx`) |
| | `/lagu favorit` | Lihat daftar favorit bernomor |
| | `/lagu favorit hapus <nomor ...\|semua>` | Hapus menurut nomor atau semuanya |
| | `/lagu favorit salin` | Salin daftar favorit |
| Lirik | `/lagu lirik baris` | Baris yang sedang dinyanyikan dan baris berikutnya (butuh lirik berwaktu) |
| | `/lagu lirik salin` | Salin seluruh lirik (tanpa waktu) ke clipboard; tidak ditampilkan di chat |
| | `/lagu lirik info` | Lirik LRCLIB yang dipakai, berwaktu atau tidak, versi ke-i dari n, geseran, pilihan manual |
| | `/lagu lirik romaji\|indo\|asli` | Lirik berhuruf Jepang / Korea / Tionghoa tampil sebagai romaji atau terjemah Indonesia (`asli` = kembali). Tombol **Aa** di kartu Lagu berganti Asli, Romaji, Indonesia; arahkan kursor ke baris untuk melihat teks asli. Dibuat model lewat 9Router **lokal**: yang dikirim hanya teks lirik (bukan judul atau artis), butuh `IRIS_LYRIC_MODEL` (atau `IRIS_INTENT_MODEL`) di `.env`, bawaan mati |
| | `/lagu lirik nyala\|mati` | Pintasan `/lagu atur lirik` |
| | `/lagu lirik cepat [dtk]`, `/lagu lirik lambat [dtk]` | Geser lirik lagu ini + atau − (bawaan 0,5 dtk; ditambahkan ke geseran yang ada) |
| | `/lagu lirik normal` | Hapus geseran lagu ini saja (sama dengan `geser 0`) |
| | `/lagu lirik saran` | Terapkan saran geseran dari kartu (video lebih panjang dari rilisan lirik) |
| | `/lagu lirik segarkan` | Cari ulang lirik lagu ini (melewati cache) |
| | `/lagu lirik daftar` | Lagu yang punya geseran atau pilihan lirik manual |
| | `/lagu lirik geser`, `reset`, `lain`, `cari`, `otomatis` | Seperti v248 |
| Pengaturan | `/lagu atur reset` | Kembalikan opsi tampilan ke bawaan (geseran, pilihan lirik, dan favorit tidak disentuh) |
| | `/lagu atur ...` | Seperti sebelumnya |

Bahasa ngobrol (tanpa `/`) yang baru: "simpan lagu ini ke favorit", "tampilkan lagu favorit", "salin judul lagu", "salin lirik", "baris lirik sekarang", "lirik dari mana", "segarkan lirik", "pakai saran geseran", "status lagu", "bantuan lagu", "lirik romaji", "terjemahkan lirik", "lirik jepang nggak bisa dibaca", "lirik asli". Perintah `baris`, `salin`, dan `info` memicu pencarian lirik bila belum dimuat (judul dan artis dikirim ke lrclib.net saat itu).

---

## Alias perintah

Beberapa perintah punya nama lain (kebanyakan bahasa Inggris atau singkatan). Mengetik alias di kotak chat menjalankan perintah aslinya, dan menu `/` menampilkan perintah aslinya. Daftar ini diambil dari tabel `SLASH_ALIAS` di `app.js`.

| Perintah | Alias |
|---|---|
| `/agen` | `/agent`, `/h` |
| `/pomodoro` | `/pomo` |
| `/bisu` | `/mute` |
| `/help` | `/bantuan` |
| `/chrome` | `/web` |
| `/baju` | `/outfit` |
| `/tema` | `/theme` |
| `/lokal` | `/local` |
| `/clip` | `/clipboard` |
| `/layar` | `/screen` |
| `/terjemah` | `/tl`, `/translate` |
| `/ringkas` | `/summarize` |
| `/rea` | `/reverse` |
| `/istirahat` | `/break` |
| `/pantau` | `/watch` |
| `/badan` | `/body` |
| `/kualitas` | `/quality`, `/gpu` |
| `/funfact` | `/ff`, `/tahukah` |
| `/sembunyi` | `/intip`, `/peek` |
| `/jam` | `/time` |
| `/ekspor` | `/export` |
| `/tawar` | `/offer` |
| `/statistik` | `/stat`, `/stats` |
| `/catat` | `/note`, `/notes` |
| `/todo` | `/tugasku`, `/tugas` |
| `/pagi` | `/rekap`, `/recap` |
| `/rangkum` | `/ringkas` |
| `/volume` | `/vol` |
| `/bersih` | `/clear` |
| `/pengaturan` | `/set`, `/settings` |
| `/muatulang` | `/reload` |
| `/animasi` | `/anim`, `/klip` |
| `/fps` | `/framerate` |
| `/gerakan` | `/gesture`, `/gest` |
| `/nari` | `/dance`, `/tari` |
| `/docx` | `/word` |
| `/gabung` | `/merge` |
| `/pisah` | `/split` |
| `/rotasi` | `/rotate` |
| `/kompres` | `/compress` |
| `/kecilkan` | `/resize` |
| `/ubah` | `/convert` |

Catatan: di menu `/`, ketikan `/ringkas` diarahkan ke `/rangkum` (rangkuman video dipusatkan di `/rangkum <link video>`), sedangkan `/summarize` menuju `/ringkas`. Kalau ragu, pakai `/rangkum`.

---

## Pintasan keyboard

| Pintasan | Fungsi |
|---|---|
| `Ctrl+Alt+C` | Buka chat |
| `Ctrl+Alt+S` | Screenshot layar |
| `Ctrl+Alt+T` | Terjemahkan layar (pilih area dengan menyeret) |
| `Ctrl+Alt+Y` | Ulangi terjemah di area terakhir yang dipilih, tanpa menyeret lagi (v99) |
| `Ctrl+Alt+V` | Tanya isi clipboard |
| `Ctrl+Alt+G` | Bicara lewat mikrofon (tekan lagi untuk berhenti, otomatis berhenti setelah 30 detik) |
| `Ctrl+Alt+H` | Tampilkan atau sembunyikan Iris |
| `Ctrl+Alt+B` | Bisukan suara dari sisi overlay (cadangan: `Ctrl+Alt+M`, `Ctrl+Shift+Alt+M`, atau `IRIS_MUTE_KEY`) |
| `Ctrl+Alt+W` | Buka atau sembunyikan mini-browser (tab tetap hidup; untuk menutup semua tab pakai tombol – / ✕ atau `/chrome tutup`) |
| `Ctrl+Alt+Q` | Keluar darurat (hanya overlay; layanan lain tidak ikut dimatikan) |
| `Ctrl+Alt+D` | Buka DevTools overlay (hanya saat pengembangan, tidak ada di versi rilis) |
| `Ctrl+K` | Buka atau tutup Command Palette (hanya saat overlay menerima keyboard, bukan pintasan global) |
| `Ctrl+V` | Tempel gambar dari clipboard sebagai lampiran |

Klik kanan pada karakter untuk menu aksi cepat, dan gunakan ikon tray untuk pengaturan. Menu **Keluar** di tray dan di klik kanan menutup overlay, dan bila overlay dijalankan lewat peluncur bisa sekaligus mematikan semua layanan.

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="FITUR.md">← Fitur</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="PANDUAN.md">Panduan →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
