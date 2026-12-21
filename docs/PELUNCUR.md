<p align="center"><img src="img/hdr/peluncur.svg" width="100%" alt="IRIS dokumentasi, Peluncur"></p>

# Peluncur, cek kesehatan, dan layanan

<!-- iris-docs-nav:start -->
<p align="center"><sub>
  <a href="../README.md">⌂ Beranda</a> &nbsp;·&nbsp;
  <a href="QUICKSTART.md">01 Quickstart</a> &nbsp;·&nbsp;
  <a href="FITUR.md">02 Fitur</a> &nbsp;·&nbsp;
  <a href="PERINTAH.md">03 Perintah</a> &nbsp;·&nbsp;
  <a href="PANDUAN.md">04 Panduan</a> &nbsp;·&nbsp;
  <a href="KONFIGURASI.md">05 Konfigurasi</a> &nbsp;·&nbsp;
  <b>06 Peluncur</b> &nbsp;·&nbsp;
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

## Peluncur, cek kesehatan, dan layanan

| Berkas | Fungsi |
|---|---|
| `IrisLauncher.exe` | Antarmuka Start, Stop, dan Doctor dengan indikator hijau per layanan (WSL, VOICEVOX, 9Router, Hermes, server, overlay) |
| `iris-start.ps1` | Menyalakan `server.py` dan VOICEVOX Windows lebih dulu, bersamaan dengan WSL, lalu hanya layanan WSL yang belum menjawab (9Router, Hermes) secara paralel, lalu overlay setelah `server.py` siap. Idempoten dan tidak membuat server atau overlay kedua. VOICEVOX dijalankan dari `vv-engine\run.exe` di Windows (GPU; diulang tanpa GPU bila gagal, atau kembali ke unit WSL bila folder tidak ada). Log mesin: `iris-voicevox.out.log` dan `iris-voicevox.err.log` |
| `iris-stop.ps1` | Menghentikan overlay dan server, dengan perintah henti layanan WSL dikirim paralel supaya lebih cepat (opsi untuk menghentikan layanan lain dan sesi penjaga WSL). Mesin VOICEVOX Windows hanya dimatikan bila `run.exe` berasal dari folder `vv-engine` proyek ini |
| `iris-doctor.ps1` | Memeriksa folder proyek, `.venv`, Electron, `.env`, port, status WSL dan Hermes, `.wslconfig`, ruang disk, dan RAM. Tiap baris `OK`, `WARN`, atau `GAGAL` disertai cara memperbaiki; `WARN` juga muncul bila unit `voicevox` di WSL masih aktif (bisa merebut port 50021). Nilai token tidak pernah dicetak |
| `iris-hermes.ps1` | Saklar Hermes dan WSL: bila Hermes (`:8642`) menjawab, dimatikan (hentikan `hermes-gateway`, sesi penjaga WSL, lalu `wsl --shutdown` hanya bila tidak ada distro lain yang jalan, selain itu hanya distro Iris); bila tidak menjawab, WSL dibangunkan dan `hermes-gateway` dinyalakan. Opsi `-Nyalakan`, `-Matikan`, `-TanpaPenjaga`. Jangan dimatikan saat `/agen` sedang bekerja |
| `iris-service.ps1` | Pembungkus layanan WSL |
| `iris-backup.ps1` | Cadangan folder proyek dan `.env`: `-Aksi cadangkan`, `daftar`, atau `pulihkan` (opsi `-Label`, `-Simpan` bawaan 5, `-Cadangan`). Tidak menyalin `.venv`, `node_modules`, `vv-engine`, `_cadangan`, dan `*.log`. Pulihkan lebih dulu membuat cadangan pengaman berlabel `sebelum-pulih`, mematikan server dan overlay, lalu menimpa berkas; berkas yang dibuat sesudah cadangan tidak dihapus |
| `iris-sign.ps1` | Alat penulis rilis, bukan bagian exe dan tidak di-embed `build.bat`: menandatangani `IrisLauncher.exe` dengan kunci RSA 3072 (`-Init` membuat pasangan kunci, kunci pribadi tidak boleh masuk repositori) dan menghasilkan `IrisLauncher.exe.sig` yang diverifikasi `iris-update.ps1` |
| `9router.service` | Layanan systemd pengguna di WSL untuk 9Router |

**Cara peluncur menilai server hidup**

- Peluncur, `iris-start.ps1`, dan `iris-service.ps1` memakai `GET /ping`, bukan `/health`. `/health` ikut memeriksa VOICEVOX, 9Router, dan Hermes, jadi melambat saat salah satunya mati dan bisa membuat server yang masih hidup tampak mati. Server lama tanpa `/ping` tetap dikenali (balasan 404 dihitung hidup).
- `/health` tetap dipakai pil status di overlay, `/status`, dan `iris-doctor.ps1`. Batas sambung per layanan di `/health` 1,5 detik (ubah lewat `IRIS_HEALTH_CONNECT`).

**Mesin suara VOICEVOX (GPU)**

- Di Pengaturan peluncur ada kotak **Mesin suara VOICEVOX** untuk memilih GPU atau CPU (disimpan sebagai `vvgpu` di `settings.ini`). Chip VOICEVOX menyalakan atau mematikan mesin Windows tanpa membangunkan WSL.
- Letakkan folder `vv-engine` (engine VOICEVOX build DirectML) di folder proyek. Folder ini dan `iris-voicevox.*.log` tidak ikut repositori.
- Matikan unit lama di WSL supaya tidak merebut port: `wsl -d Ubuntu -- systemctl --user disable --now voicevox`.
- Setelah Start, pemilik port harus `run` (mesin Windows), bukan `wslrelay`: `Get-Process -Id (Get-NetTCPConnection -LocalPort 50021 -State Listen).OwningProcess`.

**Menutup peluncur dan menu Keluar**

- Saat jendela peluncur ditutup dan masih ada layanan yang hidup, muncul pilihan: **Ya** (matikan semua lalu tutup), **Tidak** (tutup peluncur saja, layanan tetap hidup), atau **Batal**. Yang dimatikan mengikuti pilihan Stop di Pengaturan (semuanya termasuk WSL, atau hanya overlay dan `server.py`).
- Di Pengaturan ada kotak centang untuk mematikan perilaku ini, dan satu lagi untuk melewati pertanyaan konfirmasi.
- Menu **Keluar** (tray dan klik kanan karakter) bertanya apakah semua layanan ikut dimatikan. Pilihan "Matikan semua" memanggil `IrisLauncher.exe --stop-all`, baik peluncurnya sedang terbuka maupun tidak. Pilihan ini hanya muncul bila overlay dijalankan lewat peluncur; kalau overlay dijalankan dengan `npm start`, Keluar hanya menutup overlay.
- `Ctrl+Alt+Q` tetap keluar darurat yang hanya menutup overlay.

**Cek update dan Update komponen** *(percepatan 22 November 2026, belum dites di PC)*

- Tombol **Update** dan cek otomatis saat peluncur dibuka (bisa dimatikan di Pengaturan) memanggil `iris-update.ps1` untuk WSL, VOICEVOX, 9Router, Hermes, paket `server.py`, overlay, paket Ubuntu, dan peluncur sendiri.
- Cek otomatis ditunda sekitar 20 detik sesudah peluncur dibuka dan menunggu bila peluncur sedang sibuk, supaya tidak berebut CPU dan jaringan dengan Auto-start.
- Sesudah **Update** atau **Pulihkan**, hanya komponen yang diubah yang dicek ulang. Tombol **Cek ulang** di dialog Update tetap memeriksa semuanya.
- Cek paket Ubuntu melewati `apt-get update` bila daftar paket disegarkan kurang dari 4 jam lalu, jadi update keamanan terbaru bisa baru muncul di dialog sampai 4 jam kemudian. Update-nya sendiri tetap menjalankan `apt-get update`.
- Varian mesin VOICEVOX (DirectML, NVIDIA, atau CPU) dicatat di `vv-engine\iris-variant.txt`. Hapus berkas itu bila kamu mengganti build mesin tanpa lewat Update.
- Skrip tertanam di exe, jadi semua ini baru aktif setelah `IrisLauncher.exe` dibangun ulang dengan `build.bat`.
- **Update `server.py` (30 November 2026, belum dites di PC):** pip kini dijalankan dengan `--timeout 60 --retries 5`, supaya unduhan paket besar (mis. `av`, sekitar 29 MB) di koneksi lambat tidak langsung gagal dengan *Read timed out*. Bila pip tetap gagal, paket dikembalikan dari snapshot seperti sebelumnya. Fungsi `Svc` di `iris-update.ps1` tidak lagi membaca keluaran layanan lewat pipa: `server.py` yang dinyalakan ulang mewarisi ujung pipa itu, sehingga pembacaan tidak pernah selesai dan Update macet (tombol Batalkan tetap tampil) sampai dibatalkan. Sekarang keluarannya lewat berkas sementara dan yang ditunggu hanya proses `iris-service.ps1`.
- Menu **Alat** (di bawah log peluncur) membuka: folder proyek, folder Downloads Windows, `.env` (profil pengguna dan folder proyek), `.wslconfig`, dan `config.yaml` Hermes di WSL (`~/.hermes/config.yaml`, dicari lewat `wsl.exe` dan dibuka di Notepad lewat `\\wsl.localhost\<distro>`; menyalakan WSL bila sedang mati). Juga: **Log layanan**, **Salin laporan Doctor**, **Rapikan log lama sekarang**, dan **Pulihkan paket Python**. Item yang tidak bisa dipakai tampil redup dengan alasannya di teks (mis. "tidak ada", "belum ada cadangan", "tunggu tugas selesai"), dan arahkan kursor ke item untuk melihat path-nya. Berkas `.env` berisi kunci rahasia; jangan dibagikan. Ubah `config.yaml` Hermes hanya setelah membuat cadangan, lalu restart Hermes.

Contoh menjalankan tanpa peluncur:

```powershell
powershell -ExecutionPolicy Bypass -File .\iris-start.ps1
powershell -ExecutionPolicy Bypass -File .\iris-stop.ps1
```

Skrip peluncur menulis log ke `iris-start.log` dan `iris-*.out/err.log`. Log tidak memuat token, tetapi **log server memuat teks chat**, jadi jangan dibagikan sembarangan.

Kode sumber peluncur ada di [`IrisLauncher-src/`](../IrisLauncher-src/). Skrip `.ps1` tertanam di dalam exe, jadi mengubah berkas di folder proyek tidak mengubah perilaku tombol di peluncur sampai exe dibangun ulang.

---

<!-- iris-docs-nav:start -->
<p align="center"><img src="img/divider.svg" width="100%" alt=""></p>

<table width="100%"><tr>
<td align="left" width="33%"><a href="KONFIGURASI.md">← Konfigurasi</a></td>
<td align="center" width="34%"><a href="../README.md">Kembali ke README</a></td>
<td align="right" width="33%"><a href="ARSITEKTUR.md">Arsitektur →</a></td>
</tr></table>
<!-- iris-docs-nav:end -->
