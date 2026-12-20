# Iris Launcher v1.4.2 - percepat nyala/mati

by: KangJiho

## Start (iris-start.ps1)
- server.py + VOICEVOX Windows dinyalakan SEBELUM WSL, jadi bangun WSL (5-10 dtk) dan naiknya server.py berjalan paralel.
- Polling (Wait-Http, loop VOICEVOX) dirapatkan: 2 dtk -> 0,5 dtk.

## Stop (iris-stop.ps1)
- Perintah stop Hermes/9Router/VOICEVOX di WSL dikirim paralel dengan mematikan overlay, server.py, VOICEVOX Windows.
- Deteksi proses pakai Get-Process (cepat), CIM hanya sebagai cadangan.
- Tidur tetap 3 dtk setelah wsl --shutdown diganti polling 0,25 dtk (maks 4 dtk).
- Tidak lagi query CIM untuk sesi penjaga (berakhir sendiri saat WSL mati) dan tidak memanggil wsl -l -v dua kali.

## Klik chip (iris-service.ps1)
- Cek port 8765 cepat; hasil pemeriksaan server.py disimpan 10 dtk.
- Send-SvcState 'on' dikirim sesudah start, tidak menunda start.
- Polling Wait-Mati 1 dtk -> 0,3 dtk, Wait-Http 0,5 -> 0,25 dtk.

## Launcher (IrisLauncher.cs)
- Deteksi selesai proses 500 ms -> 100 ms, jeda akhir 400 -> 250 ms.
- Versi 1.4.1 -> 1.4.2.

Catatan: waktu Hermes berhenti/naik sendiri tidak berubah (itu waktu Hermes, bukan launcher).
