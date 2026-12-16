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
  <b>14 CCTV</b>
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
| `ffmpeg` | `ffmpeg.exe` di folder overlay atau di PATH. Jalur lain: `/cctv ffmpeg <jalur>` |
| Berkas | `cctv-main.js`, `cctv-core.js`, `cctv-preload.js`, `cctv.html` |
| Deteksi kendaraan | Opsional: `node cctv-alat.js siapkan [nano\|tiny\|s]` (bawaan `tiny`) |

## Perintah

| Perintah | Fungsi |
|---|---|
| `/cctv` | Buka kamera terakhir |
| `/cctv <nama>` | Buka satu kamera |
| `/cctv <kota>` | Daftar kamera katalog kota itu |
| `/cctv daftar` | Kamera tersimpan (maksimal 8) |
| `/cctv tambah depan rtsp://user:sandi@192.168.1.20:554/stream2` | Simpan kamera sendiri |
| `/cctv hapus <nama>` | Hapus kamera tersimpan |
| `/cctv wall [kota]` | Dinding: 12 kamera per halaman |
| `/cctv peta [kota]` | Peta semua kamera; klik titik untuk siaran langsung |
| `/cctv cek <tempat>` | Cek keramaian satu tempat dari chat |
| `/cctv isi [kota]` | Ambil kamera dari portal resmi, yang mati dibuang |
| `/cctv portal tambah <kota> <alamat>` | Tambah portal lain (`cek` dan `hapus` juga ada) |
| `/cctv kualitas hemat\|normal\|tajam\|mulus` | Atur kualitas gambar |
| `/cctv tutup` | Tutup jendela |

Portal bawaan: Semarang, Surakarta, Yogyakarta, DIY, Sleman, Bantul, Gunungkidul, Boyolali, dan Karanganyar. Portal bisa berubah atau mati sewaktu-waktu.

## Tombol di jendela

`Ctrl+Alt+X` membuka atau menutup jendela dari mana saja.

| Tombol | Fungsi |
|---|---|
| `1`-`9` | Pilih kamera |
| `R` | Sambung ulang |
| `S` | Simpan foto |
| `T` | Selalu di atas |
| `F` | Layar penuh |
| `M` | Peta |
| `G` | Kembali dari petak dinding |
| `O` | Hitung kendaraan (perlu berkas deteksi) |

Untuk kamera sendiri, pakai sub-stream supaya ringan: Hikvision biasanya `/Streaming/Channels/102`, Dahua `subtype=1`, Tapo `/stream2`. Karakter khusus di sandi ditulis dengan kode `%` (`@` menjadi `%40`).

## Diagnosis

Bila kamera satu kota tidak tampil, jalankan di folder overlay:

```powershell
node cctv-alat.js cek surakarta
```

Hasilnya ada di `cek-cctv-hasil.txt`.

## Privasi dan batas

- Alamat kamera disimpan terenkripsi bila enkripsi Windows tersedia; kalau tidak, tersimpan sebagai teks biasa di `cctv.json`. Jangan bagikan berkas itu.
- Jendela CCTV berjalan di sandbox dengan jembatan IPC sempit.
- Hitung kendaraan memakai model lokal. Pengenalan jenis, merek, dan warna **mengirim potongan foto kendaraan** ke model di 9Router, hanya bila tombol AI dinyalakan.
- Pakai hanya untuk kamera milik sendiri atau siaran yang memang publik.

> [!NOTE]
> Hitung kendaraan sejak penggabungan berkas 16 Desember 2026 belum diuji di Electron asli.
