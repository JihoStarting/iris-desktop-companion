<#
iris-backup.ps1 (peluncur v1.3.x) - cadangan folder proyek Iris + .env. ASCII saja (aman di Windows PowerShell 5.1).

Pakai:
  powershell -ExecutionPolicy Bypass -File .\iris-backup.ps1 -Aksi cadangkan -Proyek <jalur> [-Label manual] [-Simpan 5]
  powershell -ExecutionPolicy Bypass -File .\iris-backup.ps1 -Aksi daftar    -Proyek <jalur>
  powershell -ExecutionPolicy Bypass -File .\iris-backup.ps1 -Aksi pulihkan  -Proyek <jalur> [-Cadangan 20261205-233900-manual]
Opsi : -Distro Ubuntu  -TungguDetik 90  -TanpaGPU  (dipakai hanya saat pulihkan: untuk menyalakan lagi layanan yang tadi hidup)

Tata letak:
  <Proyek>\_cadangan\<yyyyMMdd-HHmmss>[-label]\proyek\   salinan folder proyek (termasuk .env proyek)
  <Proyek>\_cadangan\<...>\profil\.env                    salinan .env di profil pengguna (bila ada)
Yang TIDAK disalin: .venv, node_modules, vv-engine, _cadangan, berkas *.log.
Hanya -Simpan (bawaan 5) cadangan terbaru yang disimpan; 0 = jangan hapus apa pun.

Pulihkan:
  1. cadangan pengaman dari keadaan sekarang (label sebelum-pulih)
  2. server.py dan overlay dimatikan (hanya yang tadi hidup yang dinyalakan lagi sesudahnya)
  3. berkas dari cadangan ditimpa ke proyek; berkas yang dibuat sesudah cadangan itu TIDAK dihapus
Kode keluar: 0 = berhasil, 1 = gagal.
#>
param(
  [Parameter(Mandatory = $true)][ValidateSet('cadangkan', 'pulihkan', 'daftar')][string]$Aksi,
  [string]$Proyek = $PSScriptRoot,
  [ValidatePattern('^[A-Za-z0-9._-]+$')][string]$Distro = 'Ubuntu',
  [int]$TungguDetik = 90,
  [switch]$TanpaGPU,
  [ValidatePattern('^[A-Za-z0-9_-]{0,40}$')][string]$Label = '',
  [ValidatePattern('^([0-9]{8}-[0-9]{6}(-[A-Za-z0-9_-]{1,40})?)?$')][string]$Cadangan = '',
  [ValidateRange(0, 100)][int]$Simpan = 5
)

# Penyandian keluaran konsol = yang dibaca launcher (UTF-8 tanpa BOM). Dibungkus try: tanpa konsol PS 5.1 bisa melempar.
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }
$ErrorActionPreference = 'Stop'

# Jalur penuh program sistem, bukan nama telanjang (nama telanjang bisa dibelokkan lewat PATH / folder lain).
function Resolve-Sys([string]$Exe) {
  foreach ($p in @((Join-Path ([Environment]::SystemDirectory) $Exe), (Join-Path ([Environment]::GetFolderPath('Windows')) ('Sysnative\' + $Exe)))) {
    if ($p -and (Test-Path -LiteralPath $p)) { return $p }
  }
  return $Exe
}
$IrisRobocopy = Resolve-Sys 'robocopy.exe'
$IrisPs = Join-Path $PSHOME 'powershell.exe'
if (-not (Test-Path -LiteralPath $IrisPs)) { $IrisPs = 'powershell.exe' }

if (-not $Proyek) { $Proyek = (Get-Location).Path }
$Proyek = $Proyek.TrimEnd('\')
if (-not (Test-Path -LiteralPath $Proyek -PathType Container)) {
  Write-Host ('GAGAL: folder proyek tidak ditemukan: ' + $Proyek); exit 1
}
$Root = Join-Path $Proyek '_cadangan'
$HomeEnv = Join-Path ([Environment]::GetFolderPath('UserProfile')) '.env'
$NamaPola = '^[0-9]{8}-[0-9]{6}(-[A-Za-z0-9_-]+)?$'
$SkipDir = @('.venv', 'node_modules', 'vv-engine', '_cadangan')

function Get-Daftar {
  # Urut dari yang terbaru; hanya folder yang bernama benar dan berisi \proyek
  if (-not (Test-Path -LiteralPath $Root)) { return @() }
  return @(Get-ChildItem -LiteralPath $Root -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -match $NamaPola -and (Test-Path -LiteralPath (Join-Path $_.FullName 'proyek')) } |
    Sort-Object Name -Descending)
}

function Get-UkuranMB([string]$Jalur) {
  try {
    $b = (Get-ChildItem -LiteralPath $Jalur -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
    if (-not $b) { $b = 0 }
    return [math]::Round($b / 1MB, 1)
  } catch { return 0 }
}

# Salin folder (tanpa folder besar dan *.log). Tidak menghapus apa pun di tujuan. robocopy: kode < 8 = berhasil.
function Copy-Proyek([string]$Dari, [string]$Ke) {
  New-Item -ItemType Directory -Force -Path $Ke | Out-Null
  $a = @($Dari, $Ke, '/E', '/XJ', '/R:1', '/W:1', '/NFL', '/NDL', '/NJH', '/NJS', '/NP', '/XF', '*.log', '/XD')
  foreach ($d in $SkipDir) { $a += $d }
  & $IrisRobocopy @a | Out-Null
  if ($LASTEXITCODE -ge 8) { throw ('robocopy gagal (kode ' + $LASTEXITCODE + ')') }
}

function Prune-Lama([int]$Maks, [string]$Lindungi) {
  if ($Maks -le 0) { return }
  $semua = @(Get-Daftar)
  if ($semua.Count -le $Maks) { return }
  $n = 0
  foreach ($d in $semua) {
    $n++
    if ($n -le $Maks -or $d.Name -eq $Lindungi) { continue }
    # Pastikan benar-benar di dalam _cadangan sebelum dihapus
    if ($d.FullName.StartsWith($Root + '\', [StringComparison]::OrdinalIgnoreCase)) {
      Remove-Item -LiteralPath $d.FullName -Recurse -Force -ErrorAction SilentlyContinue
      Write-Host ('Cadangan lama dihapus: ' + $d.Name)
    }
  }
}

# Membuat satu cadangan baru; mengembalikan namanya.
function New-Cadangan([string]$Lbl) {
  $nama = Get-Date -Format 'yyyyMMdd-HHmmss'
  if ($Lbl) { $nama += '-' + $Lbl }
  $tujuan = Join-Path $Root $nama
  $n = 1
  while (Test-Path -LiteralPath $tujuan) { $n++; $tujuan = Join-Path $Root ($nama + '-' + $n); }
  $nama = Split-Path -Leaf $tujuan
  Write-Host ('Mencadangkan ' + $Proyek + ' ...')
  try {
    Copy-Proyek $Proyek (Join-Path $tujuan 'proyek')
    if (Test-Path -LiteralPath $HomeEnv -PathType Leaf) {
      New-Item -ItemType Directory -Force -Path (Join-Path $tujuan 'profil') | Out-Null
      Copy-Item -LiteralPath $HomeEnv -Destination (Join-Path $tujuan 'profil\.env') -Force
    }
  } catch {
    # Cadangan setengah jadi dibuang supaya tidak dikira utuh
    if (Test-Path -LiteralPath $tujuan) { Remove-Item -LiteralPath $tujuan -Recurse -Force -ErrorAction SilentlyContinue }
    throw
  }
  Write-Host ('Cadangan dibuat: ' + $nama + ' (' + (Get-UkuranMB $tujuan) + ' MB)')
  return $nama
}

try {
  switch ($Aksi) {

    'cadangkan' {
      $nama = New-Cadangan $Label
      Prune-Lama $Simpan $nama
      Write-Host 'Selesai.'
    }

    'daftar' {
      $ls = @(Get-Daftar)
      if ($ls.Count -eq 0) { Write-Host 'Belum ada cadangan.'; break }
      Write-Host ('Cadangan di ' + $Root + ' (terbaru dulu):')
      foreach ($d in $ls) {
        Write-Host ('  ' + $d.Name + '   ' + (Get-UkuranMB $d.FullName) + ' MB')
      }
    }

    'pulihkan' {
      $ls = @(Get-Daftar)
      if ($ls.Count -eq 0) { Write-Host 'GAGAL: belum ada cadangan.'; exit 1 }
      $pilih = $null
      if ($Cadangan) { $pilih = $ls | Where-Object { $_.Name -eq $Cadangan } | Select-Object -First 1 } else { $pilih = $ls[0] }
      if (-not $pilih) { Write-Host ('GAGAL: cadangan tidak ditemukan: ' + $Cadangan); exit 1 }
      Write-Host ('Memulihkan dari: ' + $pilih.Name)

      # Catat layanan yang sedang hidup supaya hanya itu yang dinyalakan lagi
      $prefix = $Proyek + '\'
      $overlayJalan = [bool](Get-CimInstance Win32_Process -Filter "Name='electron.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($prefix, [StringComparison]::OrdinalIgnoreCase) })
      $serverJalan = [bool](Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue)

      # 1. Cadangan pengaman dari keadaan sekarang (tanpa memangkas, supaya sumber pemulihan tidak ikut terhapus)
      $pengaman = New-Cadangan 'sebelum-pulih'

      # 2. Matikan server.py + overlay (WSL dan layanan lain dibiarkan)
      $stop = Join-Path $PSScriptRoot 'iris-stop.ps1'
      if (($overlayJalan -or $serverJalan) -and (Test-Path -LiteralPath $stop)) {
        Write-Host 'Mematikan server.py dan overlay sebentar ...'
        & $IrisPs -NoProfile -ExecutionPolicy Bypass -File $stop -Proyek $Proyek -Distro $Distro -TanpaWSL
        Start-Sleep -Seconds 2
      }

      # 3. Timpa berkas dari cadangan
      Write-Host 'Mengembalikan berkas ...'
      Copy-Proyek (Join-Path $pilih.FullName 'proyek') $Proyek
      $envCad = Join-Path $pilih.FullName 'profil\.env'
      if (Test-Path -LiteralPath $envCad -PathType Leaf) {
        Copy-Item -LiteralPath $envCad -Destination $HomeEnv -Force
        Write-Host '.env profil pengguna dikembalikan.'
      }
      Prune-Lama $Simpan $pilih.Name

      # 4. Nyalakan lagi yang tadi hidup (iris-start.ps1 idempoten)
      $start = Join-Path $PSScriptRoot 'iris-start.ps1'
      if (($overlayJalan -or $serverJalan) -and (Test-Path -LiteralPath $start)) {
        Write-Host 'Menyalakan lagi layanan yang tadi hidup ...'
        $sa = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $start, '-Proyek', $Proyek, '-Distro', $Distro, '-TungguDetik', $TungguDetik)
        if (-not $overlayJalan) { $sa += '-TanpaOverlay' }
        if ($TanpaGPU) { $sa += '-TanpaGPU' }
        & $IrisPs @sa
      }
      Write-Host ('Selesai. Untuk membatalkan pemulihan ini, pulihkan cadangan ' + $pengaman + '.')
    }
  }
  exit 0
} catch {
  Write-Host ('GAGAL: ' + $_.Exception.Message)
  exit 1
}
