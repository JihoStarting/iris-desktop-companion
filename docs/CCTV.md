<p align="center"><img src="img/hdr/cctv.svg" width="100%" alt="IRIS dokumentasi, CCTV God Eye"></p>

# CCTV (God Eye)

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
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
  <b>14 CCTV</b> &nbsp;·&nbsp;
  <a href="TESTING.md">15 Tes dan CI</a>
</sub></p>
<!-- iris-docs-nav:end -->

---

`/cctv` menampilkan kamera IP sendiri (RTSP) atau CCTV lalu lintas yang disiarkan resmi oleh pemerintah daerah, di jendela terpisah. Tidak perlu server, port, atau kunci API.

```mermaid
flowchart LR
  K["Kamera IP / RTSP<br>atau portal CCTV publik"] --> F["ffmpeg"]
  F -->|bingkai JPEG| M["cctv-main.js"]
  M --> W["Jendela CCTV<br>(sandbox)"]
  M -->|hitung kendaraan| D["Model lokal YOLOX<br>folder models/"]
  W -.->|hanya bila tombol AI nyala| R["9Router<br>jenis, merek, warna"]
```

`ffmpeg` hanya berjalan selama jendela CCTV terbuka dan tidak diminimalkan.

## Yang dibutuhkan

| Kebutuhan | Keterangan |
|---|---|
| `ffmpeg` | `ffmpeg.exe` di folder overlay atau di PATH. Jalur lain: `/cctv ffmpeg <jalur>` atau variabel `IRIS_FFMPEG` |
| Berkas | `electron/cctv/cctv-main.js`, `cctv-core.js`, `cctv-preload.js`, `cctv.html`, dan `cctv-alat.js` |
| Deteksi kendaraan | Opsional: `node electron/cctv/cctv-alat.js siapkan [nano\|tiny\|s]` (bawaan `tiny`). Unduhan diperiksa SHA-256 dan tidak disimpan bila tidak cocok |
| Pengenalan jenis, merek, warna | Opsional: model yang bisa membaca gambar di 9Router; hanya jalan bila tombol AI dinyalakan |

## Perintah

| Perintah | Fungsi |
|---|---|
| `/cctv` | Buka kamera terakhir |
| `/cctv <nama>` | Buka satu kamera |
| `/cctv <kota>` | Daftar kamera katalog kota itu (kota yang belum ada diisi otomatis dari portal) |
| `/cctv kota <kota>` | Buka semua kamera satu kota (maksimal 120 sementara), angka 1-9 berpindah |
| `/cctv daftar` | Kamera tersimpan (maksimal 8) |
| `/cctv tambah depan rtsp://user:sandi@192.168.1.20:554/stream2` | Simpan kamera sendiri |
| `/cctv hapus <nama>` | Hapus kamera tersimpan |
| `/cctv wall [kota]` | Dinding: 12 kamera per halaman |
| `/cctv peta [kota]` | Peta God Eye; klik titik untuk siaran langsung |
| `/cctv lokasi <nama> <lintang> <bujur>` | Tepatkan lokasi kamera (`... hapus` membatalkan) |
| `/cctv nama <nama lama> <nama baru>` | Ganti nama kamera katalog |
| `/cctv cari <kata>` | Cari di katalog |
| `/cctv cek <tempat>` | Ambil beberapa bingkai satu tempat dan nilai keramaiannya dari chat |
| `/cctv isi [kota]` | Ambil kamera dari portal resmi, yang mati dibuang |
| `/cctv ambil <kota> <alamat halaman>` | Impor dari portal pemda lain |
| `/cctv katalog` | Lihat katalog; `katalog hapus <kota atau nama>` dan `katalog bersih` membuang hasil impor |
| `/cctv sumber tambah <https://...json>` | Tambah sumber daftar kamera (maksimal 5, harus HTTPS) |
| `/cctv portal tambah <kota> <alamat>` | Tambah portal (`portal cek` dan `portal hapus <kota>` juga ada) |
| `/cctv kualitas hemat\|normal\|tajam\|mulus` | Atur kualitas gambar |
| `/cctv tutup` | Tutup jendela |

Portal bawaan: Semarang, Surakarta, Yogyakarta, DIY, Sleman, Bantul, Gunungkidul, Boyolali, dan Karanganyar. Portal bisa berubah atau mati sewaktu-waktu.

## Jendela CCTV

`Ctrl+Alt+X` membuka atau menutup jendela dari mana saja. Bilah alat dibagi empat kelompok.

| Kelompok | Tombol (pintasan) | Fungsi |
|---|---|---|
| **Navigasi** | Wilayah (`B`), Dinding (`G`), Peta (`M`), Favorit, Semua (`A`) | Panel kota, 12 petak, peta, dinding dari kamera berbintang (maksimal 12), campuran semua kota; `,` dan `.` ganti halaman |
| **Analisis** | Kesehatan, Klip (`J`), Foto gerak, Rekam gerak, Notifikasi (`N`), Kendaraan (`O`), Statistik (`Y`), Foto (`S`), Unduh 5 mnt | Uptime dan putus per kamera, linimasa klip, foto dan rekaman otomatis saat gerakan, bunyi dan pemberitahuan sistem, hitung kendaraan, arus per menit, simpan foto, simpan 5 menit terakhir sebagai MP4 |
| **Tampilan** | Malam (`E`), Hitam-putih (`K`), Preset, Tata letak (`L`), Sembunyikan mati (`H`), Putar (`P`) | Mode malam (klik kanan: otomatis 18:00 sampai 06:00), preset kelompok kamera, putar otomatis tiap 20 detik |
| **Sistem** | Sambung (`R`), Di atas (`T`), Layar besar (`B`), Penuh (`F`), God Eye (`Z`), Bantuan (`?`) | Sambung ulang, selalu di atas, mode kiosk tanpa bilah dengan jam besar (`Esc` keluar), HUD radar |

`1`-`9` memilih kamera, dan `G` kembali dari petak dinding.

## Peta God Eye

Semua kamera tampil sebagai titik. Titik berongga berarti lokasinya perkiraan; tepatkan lewat tombol **Atur lokasi** atau `/cctv lokasi`.

| Alat | Fungsi |
|---|---|
| Gaya (`V`) | Gelap, jalan, satelit, satelit dengan label, topo |
| Tandai (`X`) | Penanda dengan nama, catatan, dan warna; klik kanan untuk menu |
| Daftar (`D`) | Penanda dan favorit |
| Cincin (`C`) | Lingkaran radius di sekitar kamera atau penanda |
| Ukur | Jarak antar beberapa titik (`Esc` selesai) |
| Panas (`H`) | Peta panas kepadatan per jam, dari data yang sudah terkumpul |
| Dinding sekitar | Kamera terdekat sekaligus di dinding |
| Hemat | Tile lebih sedikit, tanpa animasi, memori kecil |

Untuk kamera sendiri, pakai sub-stream supaya ringan: Hikvision biasanya `/Streaming/Channels/102`, Dahua `subtype=1`, Tapo `/stream2`. Karakter khusus di sandi ditulis dengan kode `%` (`@` menjadi `%40`).

## Diagnosis

Bila kamera satu kota tidak tampil, jalankan di folder overlay:

```powershell
node electron/cctv/cctv-alat.js cek surakarta
```

Hasilnya ada di `storage/logs/cek-cctv-hasil.txt` (alamat dengan sandi disamarkan). Tanpa nama kota, semua portal dicek satu per satu.

## Privasi dan batas

- Alamat kamera disimpan terenkripsi bila enkripsi Windows tersedia; kalau tidak, tersimpan sebagai teks biasa di `cctv.json`. Jangan bagikan berkas itu. Berkas ditulis lewat berkas sementara, dan berkas rusak disalin ke `.rusak` sebelum bisa tertimpa.
- Jendela CCTV berjalan di sandbox dengan jembatan IPC sempit; panjang tiap masukan dibatasi di `cctv-preload.js`.
- Portal publik yang mengalihkan ke alamat jaringan lokal ditolak.
- Hitung kendaraan memakai model lokal. Pengenalan jenis, merek, dan warna **mengirim potongan foto kendaraan** ke model di 9Router, hanya bila tombol AI dinyalakan.
- Foto dan klip gerakan disimpan lokal di folder klip gerakan; tombol klik kanan membuka folder itu.
- Tile peta diambil dari penyedia peta lewat jaringan.
- Pakai hanya untuk kamera milik sendiri atau siaran yang memang publik.

> [!NOTE]
> Peta, penanda, favorit, rekam gerakan, dan mode kiosk dicatat dari kode yang diunggah 18 Desember 2026. Belum ada uji di Electron asli; hitung kendaraan sejak penggabungan berkas 16 Desember juga belum diuji.
