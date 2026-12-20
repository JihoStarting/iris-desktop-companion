<#
iris-start.ps1 (peluncur v1.3.x) - peluncur Iris. ASCII saja (aman di Windows PowerShell 5.1).
Urutan: WSL + penjaga (sleep infinity) -> VOICEVOX, 9Router, Hermes (systemd user) -> server.py -> overlay.
Idempoten, tanpa token di log, tidak me-restart Hermes.
Pakai: powershell -ExecutionPolicy Bypass -File .\iris-start.ps1
Opsi: -Distro Ubuntu  -TungguDetik 90  -TanpaPenjaga  -TanpaOverlay  -Proyek <jalur>  -TanpaGPU
VOICEVOX: bila ada <Proyek>\vv-engine\run.exe, mesin dijalankan di Windows (tersembunyi, DirectML/GPU,
  gagal GPU -> diulang tanpa GPU) dan unit voicevox di WSL TIDAK dipakai. Bila tidak ada, perilaku lama (unit WSL).
  Log mesin: iris-voicevox.out.log / iris-voicevox.err.log
Log: iris-start.log, iris-server.*.log, iris-overlay.*.log (log server memuat teks chat)
v1.4.2: server.py dan VOICEVOX Windows dinyalakan sebelum WSL (paralel), polling lebih rapat.
Perbaikan 1.0: cek WSL tidak lagi gagal palsu karena stderr wsl.exe; dicoba ulang 3x. by: KangJiho
#>
param(
  [string]$Proyek = $PSScriptRoot,
  [ValidatePattern('^[A-Za-z0-9._-]+$')][string]$Distro = 'Ubuntu',
  [int]$TungguDetik = 90,
  [switch]$TanpaPenjaga,
  [switch]$TanpaOverlay,
  [switch]$TanpaGPU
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

# Semua pendengar di :8765 harus server.py proyek ini; kalau tidak, token TIDAK dikirim (proses lain bisa saja memegang port itu).
function Test-PortDengar([int]$Port) {
  try {
    foreach ($e in [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()) { if ($e.Port -eq $Port) { return $true } }
    return $false
  } catch { return $true }
}
function Test-IrisServerListening {
  if (-not (Test-PortDengar 8765)) { return $false }   # v1.4.2: tak ada yang mendengar -> tidak perlu query CIM yang lambat
  $l = @(Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue)
  if ($l.Count -eq 0) { return $false }
  foreach ($c in $l) { if (-not (Test-IrisServer ([int]$c.OwningProcess))) { return $false } }
  return $true
}

if (-not $Proyek) { $Proyek = (Get-Location).Path }
$Proyek = $Proyek.TrimEnd('\')
$LogDir = Join-Path $Proyek 'storage\logs'; try { New-Item -ItemType Directory -Force -Path $LogDir | Out-Null } catch { }
$LogStart = Join-Path $LogDir 'iris-start.log'
$ErrorActionPreference = 'Stop'

function Log([string]$Pesan, [string]$Tingkat = 'INFO') {
  $baris = '[{0}] {1,-5} {2}' -f (Get-Date -Format 'HH:mm:ss'), $Tingkat, $Pesan
  Write-Host $baris
  try { Add-Content -Path $LogStart -Value $baris -Encoding ASCII } catch { }
}

# Kode HTTP; 0 = tidak menjawab. Kode apa pun (200, 307, 401, 404) berarti layanan hidup.
function Get-HttpCode([string]$Url, [int]$TimeoutMs = 3000) {
  try {
    $req = [System.Net.HttpWebRequest]::Create($Url)
    $req.Method = 'GET'
    $req.Timeout = $TimeoutMs
    $req.AllowAutoRedirect = $false
    $req.Proxy = $null
    $res = $req.GetResponse()
    $kode = [int]$res.StatusCode
    $res.Close()
    return $kode
  } catch [System.Net.WebException] {
    if ($_.Exception.Response) {
      $kode = [int]$_.Exception.Response.StatusCode
      $_.Exception.Response.Close()
      return $kode
    }
    return 0
  } catch {
    return 0
  }
}

function Wait-Http([string]$Url, [int]$BatasDetik) {
  $t0 = Get-Date
  while (((Get-Date) - $t0).TotalSeconds -lt $BatasDetik) {
    if ((Get-HttpCode $Url) -gt 0) { return $true }
    Start-Sleep -Milliseconds 250
  }
  return $false
}

# Start-Process -RedirectStandard* menimpa berkas lama. Pindahkan dulu log proses sebelumnya (mis. traceback
# sebelum crash, penting untuk Auto-pulih) ke *.log.old; hanya bila berisi, supaya .old tidak ditimpa berkas kosong.
function Arsip-Log([string]$Path) {
  try {
    if ((Test-Path -LiteralPath $Path) -and ((Get-Item -LiteralPath $Path).Length -gt 0)) {
      Move-Item -LiteralPath $Path -Destination ($Path + '.old') -Force -ErrorAction Stop
    }
  } catch { }
}

# --- VOICEVOX di Windows (vv-engine\run.exe) ---
$VvDir = Join-Path $Proyek 'vv-engine'
$VvExe = Join-Path $VvDir 'run.exe'
$VvUrl = 'http://127.0.0.1:50021/version'

# Hanya run.exe yang berasal dari folder vv-engine proyek ini (bukan sembarang run.exe)
function Get-VvProses {
  return @(Get-CimInstance Win32_Process -Filter "Name='run.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($VvDir + '\', [System.StringComparison]::OrdinalIgnoreCase) })
}

function Start-VvWin([bool]$Gpu) {
  $vvArgs = @('--host', '127.0.0.1', '--port', '50021')
  if ($Gpu) { $vvArgs += '--use_gpu' }
  $vvArgs += @('--cpu_num_threads', '4')
  Arsip-Log (Join-Path $LogDir 'iris-voicevox.out.log'); Arsip-Log (Join-Path $LogDir 'iris-voicevox.err.log')
  Start-Process -FilePath $VvExe -ArgumentList $vvArgs -WorkingDirectory $VvDir -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $LogDir 'iris-voicevox.out.log') `
    -RedirectStandardError (Join-Path $LogDir 'iris-voicevox.err.log') | Out-Null
}

Log "Mulai. Proyek: $Proyek"

# 0. v1.4.2: yang tidak butuh WSL (VOICEVOX Windows dan server.py) dinyalakan LEBIH DULU, supaya waktu bangun WSL (bisa 5-10 detik)
# dan waktu naik server.py saling tumpang tindih, bukan berurutan. Hanya menyalakan; menunggunya nanti.
$tStartAll = Get-Date
$vvWin = Test-Path -LiteralPath $VvExe
$vvTunggu = $false
$vvGpu = -not $TanpaGPU
$tVv = Get-Date
$tVvMulai = Get-Date
if ($vvWin) {
  if ((Get-HttpCode $VvUrl) -gt 0) {
    Log 'VOICEVOX sudah menjawab di :50021 (tidak membuat mesin kedua)'
    if ((Get-VvProses).Count -eq 0) {
      Log 'Port 50021 dipegang proses lain (kemungkinan unit voicevox di WSL, tanpa GPU). Matikan: wsl -d Ubuntu -- systemctl --user disable --now voicevox' 'WARN'
    }
  } else {
    Start-VvWin $vvGpu
    $tVv = Get-Date
    $tVvMulai = Get-Date
    $vvTunggu = $true
    Log ('VOICEVOX Windows dijalankan (tersembunyi, GPU=' + $vvGpu + ')')
  }
}

$srvBaru = $false
$tSrv = Get-Date
if ((Get-HttpCode 'http://127.0.0.1:8765/ping') -gt 0) {
  Log 'server.py sudah menjawab di :8765 (tidak membuat server kedua)'
} else {
  $py = Join-Path $Proyek '.venv\Scripts\python.exe'
  if (-not (Test-Path $py)) {
    Log "Tidak ada $py (venv Windows belum dibuat?)" 'GAGAL'
    exit 1
  }
  Arsip-Log (Join-Path $LogDir 'iris-server.out.log'); Arsip-Log (Join-Path $LogDir 'iris-server.err.log')
  Start-Process -FilePath $py -ArgumentList @('-u', $(if (Test-Path -LiteralPath (Join-Path $Proyek 'backend\server.py')) { 'backend\server.py' } else { 'server.py' })) -WorkingDirectory $Proyek -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $LogDir 'iris-server.out.log') `
    -RedirectStandardError (Join-Path $LogDir 'iris-server.err.log') | Out-Null
  $srvBaru = $true
  $tSrv = Get-Date
  Log 'server.py dijalankan (tersembunyi); ditunggu nanti (maks 120 detik)'
}

# 1. WSL
# wsl.exe menulis peringatan ke stderr (UTF-16); di PS 5.1 dengan 'Stop' itu dianggap galat. Jalankan dengan 'Continue'.
$wslOk = $false; $wslKet = ''
for ($i = 1; $i -le 3 -and -not $wslOk; $i++) {
  $ErrorActionPreference = 'Continue'
  $wslKet = (& $IrisWsl -d $Distro -- true 2>&1 | Out-String) -replace "`0", ''
  $kode = $LASTEXITCODE
  $ErrorActionPreference = 'Stop'
  if ($kode -eq 0) { $wslOk = $true } else { $wslKet = "kode keluar $kode " + $wslKet.Trim(); Start-Sleep -Seconds 3 }
}
if ($wslOk) { Log "WSL $Distro hidup" } else {
  Log "WSL $Distro tidak bisa dijalankan: $wslKet" 'GAGAL'
  exit 1
}

if (-not $TanpaPenjaga) {
  $penjaga = Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" |
    Where-Object { $_.CommandLine -like '*sleep infinity*' }
  if ($penjaga) {
    Log 'Sesi penjaga WSL sudah ada'
  } else {
    Start-Process -FilePath $IrisWsl -ArgumentList @('-d', $Distro, '--', 'sleep', 'infinity') -WindowStyle Hidden | Out-Null
    Log 'Sesi penjaga WSL dibuka (tersembunyi)'
  }
}

# 2. Layanan WSL: yang belum menjawab di-start SEKALIGUS (tanpa menunggu satu per satu); tidak pernah restart
$layanan = @()
if (-not $vvWin) { $layanan += @{ Nama = 'VOICEVOX'; Unit = 'voicevox'; Url = $VvUrl } }
$layanan += @{ Nama = '9Router'; Unit = '9router';        Url = 'http://127.0.0.1:20128/' }
$layanan += @{ Nama = 'Hermes';  Unit = 'hermes-gateway'; Url = 'http://127.0.0.1:8642/health' }
$tLayanan = Get-Date

$tertunda = @()
foreach ($l in $layanan) {
  if ((Get-HttpCode $l.Url) -gt 0) {
    Log "$($l.Nama) sudah menjawab"
  } else {
    $tertunda += $l
  }
}
if ($tertunda.Count -gt 0) {
  # Tier S: tepat setelah WSL bangun, systemd --user belum tentu siap. Tanpa menunggu, `systemctl --user start` gagal diam-diam dan
  # layanan baru ketahuan "belum menjawab" setelah $TungguDetik. Tunggu systemd dulu (maks 40 detik; langsung kembali kalau sudah siap),
  # lalu ulangi start (3x) bila gagal, dan catat alasannya di log.
  $ErrorActionPreference = 'Continue'
  & $IrisWsl -d $Distro -- timeout 40 systemctl --user is-system-running --wait 2>&1 | Out-Null
  $ErrorActionPreference = 'Stop'
  $unitArgs = @('-d', $Distro, '--', 'systemctl', '--user', 'start', '--no-block') + @($tertunda | ForEach-Object { $_.Unit })
  Log ('Start sekaligus: ' + (@($tertunda | ForEach-Object { $_.Nama }) -join ', '))
  $startOk = $false; $startKet = ''; $kode = 0
  for ($i = 1; $i -le 3 -and -not $startOk; $i++) {
    $ErrorActionPreference = 'Continue'
    $startKet = (& $IrisWsl @unitArgs 2>&1 | Out-String) -replace "`0", ''
    $kode = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($kode -eq 0) { $startOk = $true } else { Start-Sleep -Seconds 3 }
  }
  if (-not $startOk) { Log ('systemctl --user start gagal (kode ' + $kode + '): ' + $startKet.Trim()) 'WARN' }
}

# v115: bukti kepemilikan token. Server menghitung HMAC-SHA256(token, "iris-identity:" + nonce); proses lain di port yang sama tidak tahu token.
function Test-IrisServerProof([string]$Tok) {
  try {
    $rnd = New-Object byte[] 24
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($rnd) } finally { $rng.Dispose() }
    $nonce = (($rnd | ForEach-Object { $_.ToString('x2') }) -join '')
    $req = [System.Net.HttpWebRequest]::Create('http://127.0.0.1:8765/internal/identity?nonce=' + $nonce)
    $req.Method = 'GET'; $req.Timeout = 2000; $req.ReadWriteTimeout = 2000; $req.Proxy = $null; $req.AllowAutoRedirect = $false
    $res = $req.GetResponse()
    try {
      $sr = New-Object System.IO.StreamReader($res.GetResponseStream(), [System.Text.Encoding]::UTF8)
      $txt = $sr.ReadToEnd()
    } finally { $res.Close() }
    if ($txt.Length -gt 4096) { return $false }
    $m = [regex]::Match($txt, '"proof"\s*:\s*"([0-9a-f]{64})"')
    if (-not $m.Success) { return $false }
    $h = New-Object System.Security.Cryptography.HMACSHA256(,[System.Text.Encoding]::UTF8.GetBytes($Tok))
    try { $want = (($h.ComputeHash([System.Text.Encoding]::ASCII.GetBytes('iris-identity:' + $nonce)) | ForEach-Object { $_.ToString('x2') }) -join '') } finally { $h.Dispose() }
    return ($want -ceq $m.Groups[1].Value)
  } catch { return $false }
}

# Tier A: beri tahu server.py (POST /internal/service-state) sebelum layanan dimatikan / sesudah dinyalakan, supaya health_probe dan
# overlay tidak menunggu timeout ke layanan yang sengaja dimatikan. Token dibaca dari <Proyek>\.env dan tidak pernah dicetak.
# Gagal = diam: server.py boleh sedang mati, dan sinyal ini hanya optimasi (status "off" kedaluwarsa sendiri di server.py).
function Send-SvcState([string]$Svc, [string]$State) {
  try {
    if (-not $Proyek) { return }
    if (-not (Test-IrisServerListening)) { return }   # jangan kirim token ke proses yang bukan server.py proyek ini
    $envFile = Join-Path $Proyek '.env'
    if (-not (Test-Path -LiteralPath $envFile)) { return }
    $tok = ''
    foreach ($l in (Get-Content -LiteralPath $envFile -ErrorAction Stop)) {
      $m = [regex]::Match($l, '^\s*COMPANION_TOKEN\s*=\s*(.*?)\s*$')
      if ($m.Success) { $tok = $m.Groups[1].Value.Trim([char]34, [char]39); break }
    }
    if (-not $tok) { return }
    # v115: pemeriksaan command line di atas bisa dipalsukan; minta bukti HMAC dari server sebelum token dikirim
    if (-not (Test-IrisServerProof $tok)) { return }
    $body = [System.Text.Encoding]::UTF8.GetBytes('{"service":"' + $Svc + '","state":"' + $State + '"}')
    $req = [System.Net.HttpWebRequest]::Create('http://127.0.0.1:8765/internal/service-state')
    $req.Method = 'POST'; $req.ContentType = 'application/json'
    $req.Timeout = 2000; $req.ReadWriteTimeout = 2000; $req.Proxy = $null
    $req.Headers['x-iris-token'] = $tok
    $req.ContentLength = $body.Length
    $st = $req.GetRequestStream()
    try { $st.Write($body, 0, $body.Length) } finally { $st.Close() }
    $res = $req.GetResponse(); $res.Close()
  } catch { }
}

# Layanan baru saja dinyalakan: hapus status "off" lama di server.py (kalau server.py sudah jalan dari sesi sebelumnya)
Send-SvcState 'all' 'on'

# 3. server.py: sudah dinyalakan di langkah 0; di sini hanya ditunggu (biasanya sudah siap karena berjalan paralel dengan WSL)
if ($srvBaru) {
  if (Wait-Http 'http://127.0.0.1:8765/ping' 120) {
    Log ('server.py siap setelah {0:N0} detik' -f ((Get-Date) - $tSrv).TotalSeconds)
  } else {
    Log 'server.py belum menjawab dalam 120 detik; overlay tetap dijalankan. Lihat iris-server.err.log' 'WARN'
  }
}

# 4. Overlay
if ($TanpaOverlay) {
  Log 'Overlay dilewati (-TanpaOverlay)'
} else {
  $prefix = $Proyek + '\'
  $jalan = Get-CimInstance Win32_Process -Filter "Name='electron.exe'" |
    Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($prefix, [System.StringComparison]::OrdinalIgnoreCase) }
  if ($jalan) {
    Log 'Overlay sudah jalan'
  } else {
    $electron = Join-Path $Proyek 'node_modules\electron\dist\electron.exe'
    if (-not (Test-Path $electron)) {
      Log "Tidak ada $electron (jalankan npm.cmd install di folder proyek)" 'GAGAL'
      exit 1
    }
    # Tanpa -WindowStyle Hidden: Electron bukan program konsol, dan Hidden bisa ikut menyembunyikan jendela overlay-nya
    Arsip-Log (Join-Path $LogDir 'iris-overlay.out.log'); Arsip-Log (Join-Path $LogDir 'iris-overlay.err.log')
    Start-Process -FilePath $electron -ArgumentList @('.') -WorkingDirectory $Proyek `
      -RedirectStandardOutput (Join-Path $LogDir 'iris-overlay.out.log') `
      -RedirectStandardError (Join-Path $LogDir 'iris-overlay.err.log') | Out-Null
    Log 'Overlay dijalankan'
  }
}

# 5. Tunggu layanan WSL yang tadi di-start (berjalan paralel dengan server.py dan overlay di atas)
$semuaHidup = $true
if ($vvTunggu) {
  $vvOk = $false
  $sudahCpu = $TanpaGPU.IsPresent
  $vvTick = 0
  while (((Get-Date) - $tVvMulai).TotalSeconds -lt $TungguDetik) {
    if ((Get-HttpCode $VvUrl) -gt 0) { $vvOk = $true; break }
    $vvTick++
    # Mesin sudah mati sebelum siap (setelah masa tenggang 5 detik): ulang tanpa GPU sekali, lalu menyerah
    if ((((Get-Date) - $tVv).TotalSeconds -gt 5) -and (($vvTick % 4) -eq 0) -and ((Get-VvProses).Count -eq 0)) {
      if (-not $sudahCpu) {
        Log 'VOICEVOX dengan GPU gagal naik; mencoba tanpa GPU' 'WARN'
        $sudahCpu = $true
        Start-VvWin $false
        $tVv = Get-Date
      } else {
        break
      }
    }
    Start-Sleep -Milliseconds 500
  }
  if ($vvOk) {
    Log 'VOICEVOX naik'
  } else {
    Log 'VOICEVOX belum menjawab. Lihat iris-voicevox.err.log (port 50021 bentrok? unit voicevox di WSL masih aktif?)' 'WARN'
    $semuaHidup = $false
  }
}
foreach ($l in $tertunda) {
  $sisa = [int]($TungguDetik - ((Get-Date) - $tLayanan).TotalSeconds)
  if ($sisa -lt 5) { $sisa = 5 }
  if (Wait-Http $l.Url $sisa) {
    Log "$($l.Nama) naik"
  } else {
    Log "$($l.Nama) belum menjawab setelah $TungguDetik detik" 'WARN'
    $semuaHidup = $false
  }
}
if (-not $semuaHidup) { Log 'Ada layanan yang belum hidup' 'WARN' }

Log 'Selesai.'
