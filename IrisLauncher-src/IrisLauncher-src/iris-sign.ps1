<#
iris-sign.ps1 - alat PENULIS rilis (BUKAN bagian IrisLauncher.exe; tidak ikut di-embed oleh build.bat). Hanya karakter ASCII.
Menandatangani IrisLauncher.exe dengan kunci RSA 3072 supaya update launcher bisa diverifikasi oleh iris-update.ps1.

Sekali saja (membuat pasangan kunci):
  powershell -ExecutionPolicy Bypass -File .\iris-sign.ps1 -Init
  -> membuat iris-signing-key.xml (KUNCI PRIBADI: jangan masuk repo, jangan dibagikan, simpan cadangan offline)
  -> mencetak kunci PUBLIK; tempel ke $LauncherPubKeyXml di iris-update.ps1 (di dalam tanda kutip tunggal), lalu jalankan build.bat

Tiap rilis (sesudah build.bat):
  powershell -ExecutionPolicy Bypass -File .\iris-sign.ps1 -Exe .\IrisLauncher.exe
  -> membuat IrisLauncher.exe.sig; unggah BERSAMA IrisLauncher.exe ke rilis GitHub (tag v<versi>)

Catatan: AssemblyVersion exe harus lebih tinggi dari versi yang terpasang (pencegah downgrade). Bila kunci pribadi hilang atau bocor,
semua pengguna harus memasang exe baru secara manual (kunci publik tertanam di exe).
#>
param(
  [switch]$Init,
  [string]$Exe = '',
  [string]$KeyFile = (Join-Path $PSScriptRoot 'iris-signing-key.xml')
)
$ErrorActionPreference = 'Stop'

if ($Init) {
  if (Test-Path -LiteralPath $KeyFile) { throw ('Sudah ada: ' + $KeyFile + ' (hapus dulu bila benar-benar mau membuat kunci baru).') }
  $rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider(3072)
  try {
    [System.IO.File]::WriteAllText($KeyFile, $rsa.ToXmlString($true), [System.Text.Encoding]::ASCII)
    $pub = $rsa.ToXmlString($false)
  } finally { $rsa.Dispose() }
  Write-Host ('Kunci pribadi disimpan: ' + $KeyFile)
  Write-Host ''
  Write-Host 'Kunci PUBLIK (tempel ke $LauncherPubKeyXml di iris-update.ps1):'
  Write-Host $pub
  exit 0
}

if (-not $Exe -or -not (Test-Path -LiteralPath $Exe)) { throw 'Beri -Exe <jalur IrisLauncher.exe> atau -Init.' }
if (-not (Test-Path -LiteralPath $KeyFile)) { throw ('Kunci pribadi tidak ada: ' + $KeyFile + ' (jalankan -Init dulu).') }
$bytes = [System.IO.File]::ReadAllBytes($Exe)
$rsa = New-Object System.Security.Cryptography.RSACryptoServiceProvider
try {
  $rsa.FromXmlString([System.IO.File]::ReadAllText($KeyFile))
  $sig = $rsa.SignData($bytes, 'SHA256')
  $ok = $rsa.VerifyData($bytes, 'SHA256', $sig)
} finally { $rsa.Dispose() }
if (-not $ok) { throw 'Verifikasi mandiri gagal.' }
$out = $Exe + '.sig'
[System.IO.File]::WriteAllText($out, [Convert]::ToBase64String($sig), [System.Text.Encoding]::ASCII)
Write-Host ('Tanda tangan dibuat: ' + $out + ' (unggah bersama exe)')
