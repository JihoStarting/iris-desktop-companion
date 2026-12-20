<#
iris-stop.ps1 - kebalikan iris-start.ps1. Hanya karakter ASCII.

Urutan mati (terbalik dari start):
  1. Overlay Electron (dari folder proyek ini)
  2. server.py (yang mendengar di :8765)
  3. Hermes, 9Router, VOICEVOX (unit systemd user di WSL, dihentikan sekaligus)
  4. Sesi penjaga WSL (sleep infinity)
  5. WSL itu sendiri (wsl --shutdown) -> RAM VmmemWSL lepas. HANYA kalau tidak ada distro lain yang jalan
     (mis. docker-desktop); kalau ada, hanya distro Iris yang dihentikan (wsl --terminate)

v1.4.2: perintah henti layanan WSL dikirim paralel dengan mematikan overlay/server.py/VOICEVOX Windows.

PERINGATAN: jangan jalankan saat Hermes sedang mengerjakan tugas /agen.

Pakai (dari folder proyek):
  powershell -ExecutionPolicy Bypass -File .\iris-stop.ps1
Opsi:
  -TanpaWSL   hanya overlay + server.py yang dimatikan; WSL, Hermes, 9Router, VOICEVOX dibiarkan (perilaku lama)
  -HentikanPenjaga   (bersama -TanpaWSL) sesi penjaga WSL ikut dihentikan, WSL tetap hidup; untuk tes penjaga Q10.6
  -Distro Ubuntu   -Proyek <jalur>
#>
param(
  [string]$Proyek = $PSScriptRoot,
  [ValidatePattern('^[A-Za-z0-9._-]+$')][string]$Distro = 'Ubuntu',
  [switch]$TanpaWSL,
  [switch]$HentikanPenjaga
)

# Tier A: samakan penyandian keluaran konsol dengan yang dibaca launcher (UTF-8, tanpa BOM). Dibungkus try: tanpa konsol
# (proses tersembunyi / dialihkan) PowerShell 5.1 bisa melempar "handle tidak valid".
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

# Jalur penuh program sistem (bukan nama telanjang): nama telanjang dicari lewat PATH / folder lain sehingga bisa dibelokkan berkas tiruan.
function Resolve-Sys([string]$Exe) {
  foreach ($p in @((Join-Path ([Environment]::SystemDirectory) $Exe), (Join-Path ([Environment]::GetFolderPath('Windows')) ('Sysnative\' + $Exe)))) {
    if ($p -and (Test-Path -LiteralPath $p)) { return $p }
  }
  return $Exe
}
$IrisWsl = Resolve-Sys 'wsl.exe'
$IrisTaskkill = Resolve-Sys 'taskkill.exe'
$IrisPs = Join-Path $PSHOME 'powershell.exe'
if (-not (Test-Path -LiteralPath $IrisPs)) { $IrisPs = 'powershell.exe' }

# True bila proses ($ProcId) memang server.py milik proyek ini: python.exe dari .venv proyek (atau anak dari python.exe itu, karena
# venv Windows memakai peluncur yang memanggil python dasar) dengan "server.py" di baris perintahnya.
function Test-IrisServer([int]$ProcId) {
  try {
    if (-not $Proyek) { return $false }
    $py = Join-Path $Proyek '.venv\Scripts\python.exe'
    $p = Get-CimInstance Win32_Process -Filter ('ProcessId=' + $ProcId) -ErrorAction Stop
    if (-not $p -or -not $p.CommandLine -or ($p.CommandLine -notlike '*server.py*')) { return $false }
    if ($p.ExecutablePath -and ($p.ExecutablePath -ieq $py)) { return $true }
    $pp = Get-CimInstance Win32_Process -Filter ('ProcessId=' + [int]$p.ParentProcessId) -ErrorAction SilentlyContinue
    if ($pp -and $pp.ExecutablePath -and ($pp.ExecutablePath -ieq $py)) { return $true }
  } catch { }
  return $false
}

# Dipakai sebelum mematikan proses di :8765: hanya server.py proyek ini (venv proyek, atau jalur server.py proyek di baris perintah).
function Test-IrisServerKill($Proc) {
  if (-not $Proc -or -not $Proc.CommandLine) { return $false }
  if ($Proc.CommandLine -notlike '*server.py*') { return $false }
  if (Test-IrisServer ([int]$Proc.ProcessId)) { return $true }
  if ($Proyek -and (($Proc.CommandLine.IndexOf(($Proyek + '\backend\server.py'), [StringComparison]::OrdinalIgnoreCase) -ge 0) -or ($Proc.CommandLine.IndexOf(($Proyek + '\server.py'), [StringComparison]::OrdinalIgnoreCase) -ge 0))) { return $true }
  Write-Host ('PERINGATAN: proses di :8765 (PID ' + $Proc.ProcessId + ') bukan server.py proyek ini; tidak dimatikan.')
  return $false
}


# v1.4.2: Get-Process jauh lebih cepat daripada Get-CimInstance Win32_Process. Bila ada proses yang jalurnya tak terbaca
# (hak akses), jatuh kembali ke CIM supaya tidak ada yang terlewat. Mengembalikan daftar PID.
function Get-PidDariFolder([string]$NamaProses, [string]$Folder) {
  $hasil = @(); $buta = $false
  foreach ($pr in @(Get-Process -Name $NamaProses -ErrorAction SilentlyContinue)) {
    $jalur = $null
    try { $jalur = $pr.Path } catch { }
    if (-not $jalur) { $buta = $true; continue }
    if ($jalur.StartsWith($Folder, [System.StringComparison]::OrdinalIgnoreCase)) { $hasil += [int]$pr.Id }
  }
  if ($buta) {
    $hasil = @(Get-CimInstance Win32_Process -Filter ("Name='" + $NamaProses + ".exe'") -ErrorAction SilentlyContinue |
      Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($Folder, [System.StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { [int]$_.ProcessId })
  }
  return $hasil
}

function Test-PortDengar([int]$Port) {
  try {
    foreach ($e in [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()) { if ($e.Port -eq $Port) { return $true } }
    return $false
  } catch { return $true }
}

if (-not $Proyek) { $Proyek = (Get-Location).Path }
$Proyek = $Proyek.TrimEnd('\')
$prefix = $Proyek + '\'

# Tier S: `wsl --shutdown` mematikan SEMUA distro WSL (Docker Desktop, proyek lain) dan membuang data yang belum tersimpan di sana.
# Dipakai hanya kalau tidak ada distro lain yang jalan. Kalau ada, hanya distro Iris yang dihentikan (--terminate).
# Mengembalikan $true bila seluruh WSL dimatikan, $false bila hanya distro Iris.
function Stop-WslAman([string]$RawAda = '') {
  $raw = $RawAda
  if (-not $raw) { try { $raw = ((& $IrisWsl -l -v 2>&1) | Out-String) -replace "`0", '' } catch { $raw = '' } }
  $lain = @()
  foreach ($m in [regex]::Matches($raw, '(?m)^\s*\*?\s*(\S+)\s+Running\b')) {
    if ($m.Groups[1].Value -ne $Distro) { $lain += $m.Groups[1].Value }
  }
  if ($lain.Count -gt 0) {
    Write-Host ('Distro lain masih jalan (' + ($lain -join ', ') + '): WSL tidak di-shutdown, hanya ' + $Distro + ' yang dihentikan.')
    & $IrisWsl --terminate $Distro 2>$null | Out-Null
    return $false
  }
  & $IrisWsl --shutdown 2>$null | Out-Null
  return $true
}

# 0. v1.4.2: layanan WSL (Hermes, 9Router, VOICEVOX) paling lama berhenti (Hermes berhenti pelan-pelan), jadi perintah henti dikirim
# LEBIH DULU di proses terpisah dan dibiarkan berjalan paralel selagi overlay, server.py dan VOICEVOX Windows dimatikan di bawah.
$raw = ''
$wslJalan = $false
$wslStop = $null
if (-not $TanpaWSL) {
  try { $raw = ((& $IrisWsl -l -v 2>&1) | Out-String) -replace "`0", '' } catch { $raw = '' }
  $wslJalan = [regex]::IsMatch($raw, '(?m)^\s*\*?\s*' + [regex]::Escape($Distro) + '\s+Running')
  if ($wslJalan) {
    Write-Host 'Menghentikan Hermes, 9Router, VOICEVOX (maks 75 detik, berjalan paralel)...'
    try {
      $wslStop = Start-Process -FilePath $IrisWsl -ArgumentList @('-d', $Distro, '--', 'timeout', '75', 'systemctl', '--user', 'stop', 'hermes-gateway', '9router', 'voicevox') -WindowStyle Hidden -PassThru
    } catch { $wslStop = $null }
  }
}

# 1. Overlay: electron.exe yang berasal dari folder proyek ini
$elPid = @(Get-PidDariFolder 'electron' $prefix)
if ($elPid.Count -gt 0) {
  Stop-Process -Id $elPid -Force -ErrorAction SilentlyContinue
  Write-Host 'Overlay dihentikan'
} else {
  Write-Host 'Overlay tidak jalan'
}

# 2. server.py: proses yang mendengar di :8765, dipastikan berasal dari server.py
$ada = $false
if (Test-PortDengar 8765) {
  $dengar = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $dengar) {
    $proc = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $c.OwningProcess)
    if ($proc -and (Test-IrisServerKill $proc)) {
      & $IrisTaskkill /PID $c.OwningProcess /T /F | Out-Null
      $ada = $true
    }
  }
}
if ($ada) { Write-Host 'server.py dihentikan' } else { Write-Host 'server.py tidak jalan di :8765' }

if ($TanpaWSL) {
  if ($HentikanPenjaga) {
    $pj0 = Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" | Where-Object { $_.CommandLine -like '*sleep infinity*' }
    foreach ($p in $pj0) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
    Write-Host 'Sesi penjaga WSL dihentikan'
  }
  Write-Host 'WSL, Hermes, 9Router, VOICEVOX dibiarkan hidup (-TanpaWSL)'
  exit 0
}

# 2b. VOICEVOX Windows: hanya run.exe dari folder vv-engine proyek ini
$vvDir = Join-Path $Proyek 'vv-engine'
$vvPid = @(Get-PidDariFolder 'run' ($vvDir + '\'))
if ($vvPid.Count -gt 0) {
  Stop-Process -Id $vvPid -Force -ErrorAction SilentlyContinue
  Write-Host 'VOICEVOX (Windows) dihentikan'
}

# 3. Tunggu perintah henti layanan WSL yang tadi dikirim (biasanya sudah selesai selagi langkah 1-2b berjalan)
if ($wslStop) {
  $selesai = $false
  try { $selesai = $wslStop.WaitForExit(80000) } catch { $selesai = $true }
  if (-not $selesai) {
    Write-Host 'PERINGATAN: layanan WSL belum berhenti dalam 80 detik; dilanjutkan.'
    try { Stop-Process -Id $wslStop.Id -Force -ErrorAction SilentlyContinue } catch { }
  }
  Write-Host 'Layanan WSL dihentikan'
} else {
  Write-Host 'WSL memang sudah mati'
}

# 4. Sesi penjaga (sleep infinity) tidak perlu dimatikan satu per satu: ia berakhir sendiri begitu distro dihentikan di langkah 5.

# 5. WSL
if ($wslJalan) {
  Write-Host 'Mematikan WSL...'
  $semuaMati = Stop-WslAman $raw
  if (-not $semuaMati) {
    Write-Host ('Distro ' + $Distro + ' dihentikan; WSL tetap hidup untuk distro lain.')
  } else {
    # v1.4.2: tanpa tidur tetap 3 detik; periksa tiap 0,25 detik, maks 4 detik
    $t0 = Get-Date
    while ((Get-Process -Name vmmemWSL, vmmem -ErrorAction SilentlyContinue) -and (((Get-Date) - $t0).TotalSeconds -lt 4)) { Start-Sleep -Milliseconds 250 }
    if (Get-Process -Name vmmemWSL, vmmem -ErrorAction SilentlyContinue) {
      Write-Host 'WSL dimatikan. VmmemWSL mungkin butuh beberapa detik lagi untuk hilang.'
    } else {
      Write-Host 'WSL dimatikan. RAM sudah lepas.'
    }
  }
}
Write-Host 'Selesai.'
