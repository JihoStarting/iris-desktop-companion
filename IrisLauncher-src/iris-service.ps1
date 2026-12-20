<#
iris-service.ps1 - nyalakan atau matikan SATU layanan saja. Hanya karakter ASCII.
Dipakai oleh chip status di Iris Launcher (klik chip = toggle layanan itu).

Pakai:
  powershell -ExecutionPolicy Bypass -File .\iris-service.ps1 -Nama hermes -Aksi nyala
Nama : wsl | voicevox | router | hermes | server | overlay
Aksi : nyala | mati
Opsi : -Proyek <jalur>  -Distro Ubuntu  -TungguDetik 90  -TanpaPenjaga  -TanpaGPU (VOICEVOX Windows pakai CPU)  -Simulasi (hanya cetak rencana, tidak mengubah apa pun)

Aturan: hanya layanan yang dipilih yang hidup.
  - voicevox/router/hermes butuh WSL berjalan. Kalau WSL sedang mati, WSL dibangunkan seperlunya,
    lalu layanan lain di dalam WSL yang ikut naik otomatis (unit systemd enabled) dihentikan lagi.
  - Mematikan WSL ikut mematikan semua layanan di dalamnya.
  - server.py dan overlay berdiri sendiri; tidak saling menyalakan.
Kode keluar: 0 = berhasil, 1 = gagal.
#>
param(
  [Parameter(Mandatory = $true)][ValidateSet('wsl', 'voicevox', 'router', 'hermes', 'server', 'overlay')][string]$Nama,
  [Parameter(Mandatory = $true)][ValidateSet('nyala', 'mati')][string]$Aksi,
  [string]$Proyek = '',
  [ValidatePattern('^[A-Za-z0-9._-]+$')][string]$Distro = 'Ubuntu',
  [int]$TungguDetik = 90,
  [switch]$TanpaPenjaga,
  [switch]$TanpaGPU,
  [switch]$Simulasi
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

# v1.4.2: Get-Process jauh lebih cepat daripada Get-CimInstance Win32_Process; jatuh ke CIM bila jalur proses tak terbaca. Mengembalikan daftar PID.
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

# v1.4.2: hasil pemeriksaan "server.py proyek ini yang mendengar di :8765" disimpan 10 detik (dipanggil berkali-kali saat mematikan WSL)
$script:SrvDengarTs = [datetime]::MinValue
$script:SrvDengarOk = $false
function Test-IrisServerListening {
  if (-not (Test-PortDengar 8765)) { return $false }   # tak ada pendengar -> tak perlu query CIM yang lambat
  if ($script:SrvDengarOk -and (((Get-Date) - $script:SrvDengarTs).TotalSeconds -lt 10)) { return $true }
  $r = Test-IrisServerListeningLambat
  if ($r) { $script:SrvDengarOk = $true; $script:SrvDengarTs = Get-Date } else { $script:SrvDengarOk = $false }
  return $r
}
function Test-IrisServerListeningLambat {
  $l = @(Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue)
  if ($l.Count -eq 0) { return $false }
  foreach ($c in $l) { if (-not (Test-IrisServer ([int]$c.OwningProcess))) { return $false } }
  return $true
}

if ($Proyek) { $Proyek = $Proyek.TrimEnd('\') }
$LogDir = $null; if ($Proyek) { $LogDir = Join-Path $Proyek 'storage\logs'; try { New-Item -ItemType Directory -Force -Path $LogDir | Out-Null } catch { } }

if ($Simulasi) {
  Write-Host ('SIMULASI: layanan=' + $Nama + ' aksi=' + $Aksi + ' distro=' + $Distro + ' proyek=' + $Proyek + ' tunggu=' + $TungguDetik + 'dtk')
  Write-Host ('SIMULASI: penjaga WSL=' + (-not $TanpaPenjaga) + ' GPU=' + (-not $TanpaGPU))
  Write-Host 'SIMULASI: tidak ada yang dijalankan atau dihentikan.'
  exit 0
}

$UnitWsl = @{
  voicevox = @{ Unit = 'voicevox';       Label = 'VOICEVOX'; Url = 'http://127.0.0.1:50021/version' }
  router   = @{ Unit = '9router';        Label = '9Router';  Url = 'http://127.0.0.1:20128/' }
  hermes   = @{ Unit = 'hermes-gateway'; Label = 'Hermes';   Url = 'http://127.0.0.1:8642/health' }
}
$SemuaUnit = @('voicevox', '9router', 'hermes-gateway')
$UrlServer = 'http://127.0.0.1:8765/ping'   # bukan /health: /health ikut memeriksa Hermes dll. dan lambat saat Hermes mati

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

# Tier S: Stop-Process / taskkill kembali sebelum prosesnya benar-benar hilang dan handle berkasnya dilepas. Pemanggil seperti
# iris-update.ps1 langsung menimpa berkas (pip, npm update, tukar folder) sehingga bisa kena file-lock. Tunggu sampai prosesnya sungguh hilang.
function Wait-ProsesHilang([scriptblock]$Cari, [int]$BatasDetik = 10) {
  $t0 = Get-Date
  while (((Get-Date) - $t0).TotalSeconds -lt $BatasDetik) {
    if (@(& $Cari).Count -eq 0) { Start-Sleep -Milliseconds 300; return $true }   # jeda singkat: handle dilepas sesudah proses hilang
    Start-Sleep -Milliseconds 150
  }
  return (@(& $Cari).Count -eq 0)
}

function Wait-Mati([string]$Url, [int]$BatasDetik) {
  $t0 = Get-Date
  while (((Get-Date) - $t0).TotalSeconds -lt $BatasDetik) {
    if ((Get-HttpCode $Url 1500) -eq 0) { return $true }
    Start-Sleep -Milliseconds 300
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

# Tier S: `wsl --shutdown` mematikan SEMUA distro WSL (Docker Desktop, proyek lain) dan membuang data yang belum tersimpan di sana.
# Dipakai hanya kalau tidak ada distro lain yang jalan. Kalau ada, hanya distro Iris yang dihentikan (--terminate).
# Mengembalikan $true bila seluruh WSL dimatikan, $false bila hanya distro Iris.
function Stop-WslAman {
  $raw = ''
  try { $raw = ((& $IrisWsl -l -v 2>&1) | Out-String) -replace "`0", '' } catch { $raw = '' }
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

function Get-Penjaga {
  return @(Get-CimInstance Win32_Process -Filter "Name='wsl.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*sleep infinity*' })
}

function Test-WslJalan {
  $raw = ''
  try { $raw = ((& $IrisWsl -l -v 2>&1) | Out-String) -replace "`0", '' } catch { $raw = '' }
  return [regex]::IsMatch($raw, '(?m)^\s*\*?\s*' + [regex]::Escape($Distro) + '\s+Running')
}

function Stop-Penjaga {
  $pj = Get-Penjaga
  foreach ($p in $pj) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  if ($pj.Count -gt 0) { Write-Host 'Sesi penjaga WSL dihentikan' }
}

# Membangunkan WSL + sesi penjaga. Bila WSL tadinya mati, unit systemd yang ikut naik otomatis
# dihentikan lagi, kecuali yang diminta ($Pertahankan), supaya hanya layanan yang diklik yang hidup.
function Start-Wsl([string[]]$Pertahankan) {
  $tadiMati = -not (Test-WslJalan)

  $ok = $false
  for ($i = 1; $i -le 3 -and -not $ok; $i++) {
    & $IrisWsl -d $Distro -- true 2>$null
    if ($LASTEXITCODE -eq 0) { $ok = $true } else { Start-Sleep -Seconds 3 }
  }
  if (-not $ok) {
    Write-Host "WSL $Distro tidak bisa dijalankan." 
    return $false
  }
  Write-Host "WSL $Distro hidup"

  if (-not $TanpaPenjaga) {
    if ((Get-Penjaga).Count -eq 0) {
      Start-Process -FilePath $IrisWsl -ArgumentList @('-d', $Distro, '--', 'sleep', 'infinity') -WindowStyle Hidden | Out-Null
      Write-Host 'Sesi penjaga WSL dibuka (tersembunyi)'
    }
  }

  if ($tadiMati) {
    Write-Host 'WSL baru bangun; menunggu systemd selesai naik...'
    & $IrisWsl -d $Distro -- timeout 40 systemctl --user is-system-running --wait 2>$null | Out-Null
    $stop = @($SemuaUnit | Where-Object { $Pertahankan -notcontains $_ })
    if ($stop.Count -gt 0) {
      Write-Host ('Menghentikan layanan yang ikut naik otomatis: ' + ($stop -join ', '))
      & $IrisWsl -d $Distro -- timeout 15 systemctl --user stop @stop 2>$null | Out-Null
    }
  }
  return $true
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

Write-Host "Layanan: $Nama  Aksi: $Aksi"

# ============================================================ WSL
if ($Nama -eq 'wsl') {
  if ($Aksi -eq 'nyala') {
    if (Test-WslJalan) { Write-Host 'WSL sudah hidup.'; exit 0 }
    if (Start-Wsl @()) {
      Write-Host 'WSL hidup. Layanan di dalamnya (VOICEVOX, 9Router, Hermes) tidak dinyalakan.'
      exit 0
    }
    exit 1
  }
  # mati
  if (-not (Test-WslJalan)) { Write-Host 'WSL memang sudah mati.'; Stop-Penjaga; exit 0 }
  Send-SvcState 'hermes' 'off'; Send-SvcState '9router' 'off'
  if (-not ($Proyek -and (Test-Path -LiteralPath (Join-Path $Proyek 'vv-engine\run.exe')))) { Send-SvcState 'voicevox' 'off' }
  Write-Host 'Menghentikan Hermes, 9Router, VOICEVOX (maks 75 detik)...'
  & $IrisWsl -d $Distro -- timeout 75 systemctl --user stop hermes-gateway 9router voicevox 2>$null
  Stop-Penjaga
  Write-Host 'Mematikan WSL...'
  $semuaMati = Stop-WslAman
  Start-Sleep -Seconds 3
  if (-not $semuaMati) {
    Write-Host ('Distro ' + $Distro + ' dihentikan; WSL tetap hidup untuk distro lain.')
  } elseif (Get-Process -Name vmmemWSL, vmmem -ErrorAction SilentlyContinue) {
    Write-Host 'WSL dimatikan. VmmemWSL mungkin butuh beberapa detik lagi untuk hilang.'
  } else {
    Write-Host 'WSL dimatikan. RAM sudah lepas.'
  }
  exit 0
}

# ============================================================ VOICEVOX di Windows (vv-engine\run.exe)
# Dipakai bila <Proyek>\vv-engine\run.exe ada; tidak membangunkan WSL. Bila tidak ada, jatuh ke unit WSL di bawah.
if ($Nama -eq 'voicevox' -and $Proyek -and (Test-Path -LiteralPath (Join-Path $Proyek 'vv-engine\run.exe'))) {
  $VvDir = Join-Path $Proyek 'vv-engine'
  $VvExe = Join-Path $VvDir 'run.exe'
  $VvUrl = 'http://127.0.0.1:50021/version'
  $vvProses = @(Get-PidDariFolder 'run' ($VvDir + '\'))

  if ($Aksi -eq 'nyala') {
    if ((Get-HttpCode $VvUrl) -gt 0) { Send-SvcState 'voicevox' 'on'; Write-Host 'VOICEVOX sudah menjawab.'; exit 0 }
    $gpu = -not $TanpaGPU
    $t0 = Get-Date
    $tVv = Get-Date
    function Start-VvWin([bool]$Gpu) {
      $vvArgs = @('--host', '127.0.0.1', '--port', '50021')
      if ($Gpu) { $vvArgs += '--use_gpu' }
      $vvArgs += @('--cpu_num_threads', '4')
      Arsip-Log (Join-Path $LogDir 'iris-voicevox.out.log'); Arsip-Log (Join-Path $LogDir 'iris-voicevox.err.log')
      Start-Process -FilePath $VvExe -ArgumentList $vvArgs -WorkingDirectory $VvDir -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'iris-voicevox.out.log') `
        -RedirectStandardError (Join-Path $LogDir 'iris-voicevox.err.log') | Out-Null
    }
    Start-VvWin $gpu
    Write-Host ('Menyalakan VOICEVOX (Windows, GPU=' + $gpu + ')...')
    Send-SvcState 'voicevox' 'on'   # v1.4.2: dikirim sesudah mesin dinyalakan, bukan sebelumnya (tidak menunda start)
    while (((Get-Date) - $t0).TotalSeconds -lt $TungguDetik) {
      if ((Get-HttpCode $VvUrl) -gt 0) { Write-Host 'VOICEVOX naik.'; exit 0 }
      if ((((Get-Date) - $tVv).TotalSeconds -gt 5) -and (@(Get-PidDariFolder 'run' ($VvDir + '\')).Count -eq 0)) {
        if ($gpu) {
          Write-Host 'GPU gagal naik; mencoba tanpa GPU...'
          $gpu = $false
          Start-VvWin $false
          $tVv = Get-Date
        } else {
          break
        }
      }
      Start-Sleep -Milliseconds 700
    }
    Write-Host 'VOICEVOX belum menjawab. Lihat iris-voicevox.err.log (port 50021 bentrok dengan unit voicevox di WSL?)'
    exit 1
  }

  # mati
  Send-SvcState 'voicevox' 'off'
  if ($vvProses.Count -gt 0) {
    Stop-Process -Id $vvProses -Force -ErrorAction SilentlyContinue
    $vvCari = { @(Get-PidDariFolder 'run' ($VvDir + '\')) }
    if (-not (Wait-ProsesHilang $vvCari 10)) { Write-Host 'PERINGATAN: proses VOICEVOX belum hilang setelah 10 detik (berkas bisa masih terkunci).' }
    Write-Host 'VOICEVOX (Windows) dihentikan'
  }
  if (((Get-HttpCode $VvUrl 1500) -gt 0) -and (Test-WslJalan)) {
    Write-Host 'Port 50021 masih menjawab; menghentikan unit voicevox di WSL juga...'
    & $IrisWsl -d $Distro -- timeout 12 systemctl --user stop voicevox 2>$null | Out-Null
  }
  if (Wait-Mati $VvUrl 8) { Write-Host 'VOICEVOX dihentikan.'; exit 0 }
  Send-SvcState 'voicevox' 'on'
  Write-Host 'VOICEVOX masih menjawab setelah dihentikan.'
  exit 1
}

# ============================================================ VOICEVOX / 9Router / Hermes
if ($UnitWsl.ContainsKey($Nama)) {
  $u = $UnitWsl[$Nama]
  $svcKey = if ($Nama -eq 'router') { '9router' } else { $Nama }
  if ($Aksi -eq 'nyala') {
    if ((Get-HttpCode $u.Url) -gt 0) { Send-SvcState $svcKey 'on'; Write-Host "$($u.Label) sudah menjawab."; exit 0 }
    if (-not (Start-Wsl @($u.Unit))) { exit 1 }
    Write-Host "Menyalakan $($u.Label)..."
    & $IrisWsl -d $Distro -- systemctl --user start --no-block $u.Unit 2>$null | Out-Null
    Send-SvcState $svcKey 'on'   # v1.4.2: dikirim sesudah perintah start, bukan sebelumnya (tidak menunda start)
    if (Wait-Http $u.Url $TungguDetik) { Write-Host "$($u.Label) naik."; exit 0 }
    Write-Host "$($u.Label) belum menjawab setelah $TungguDetik detik."
    exit 1
  }
  # Sinyal dulu: kalau WSL sudah mati pun, server.py tidak perlu menunggu timeout ke layanan ini
  Send-SvcState $svcKey 'off'
  # mati: jangan membangunkan WSL hanya untuk mematikan layanan
  if (-not (Test-WslJalan)) { Write-Host "WSL mati, jadi $($u.Label) memang sudah mati."; exit 0 }
  $batasStop = if ($Nama -eq 'hermes') { 75 } else { 12 }   # systemd memberi Hermes sampai 70 detik (TimeoutStopSec)
  Write-Host "Mematikan $($u.Label) (maks $batasStop detik)..."
  & $IrisWsl -d $Distro -- timeout $batasStop systemctl --user stop $u.Unit 2>$null | Out-Null
  if (Wait-Mati $u.Url 8) { Write-Host "$($u.Label) dihentikan."; exit 0 }
  Send-SvcState $svcKey 'on'   # gagal berhenti: server.py jangan menganggapnya mati
  Write-Host "$($u.Label) masih menjawab setelah dihentikan."
  exit 1
}

# ============================================================ server.py
if ($Nama -eq 'server') {
  if ($Aksi -eq 'nyala') {
    if ((Get-HttpCode $UrlServer) -gt 0) { Write-Host 'server.py sudah menjawab di :8765.'; exit 0 }
    if (-not $Proyek) { Write-Host 'Folder proyek belum diatur.'; exit 1 }
    $py = Join-Path $Proyek '.venv\Scripts\python.exe'
    if (-not (Test-Path $py)) { Write-Host "Tidak ada $py (venv Windows belum dibuat?)"; exit 1 }
    Arsip-Log (Join-Path $LogDir 'iris-server.out.log'); Arsip-Log (Join-Path $LogDir 'iris-server.err.log')
    Start-Process -FilePath $py -ArgumentList @('-u', $(if (Test-Path -LiteralPath (Join-Path $Proyek 'backend\server.py')) { 'backend\server.py' } else { 'server.py' })) -WorkingDirectory $Proyek -WindowStyle Hidden `
      -RedirectStandardOutput (Join-Path $LogDir 'iris-server.out.log') `
      -RedirectStandardError (Join-Path $LogDir 'iris-server.err.log') | Out-Null
    Write-Host 'server.py dijalankan (tersembunyi); menunggu /ping (maks 120 detik)'
    $t0 = Get-Date
    if (Wait-Http $UrlServer 120) {
      Write-Host ('server.py siap setelah {0:N0} detik' -f ((Get-Date) - $t0).TotalSeconds)
      exit 0
    }
    Write-Host 'server.py belum menjawab dalam 120 detik. Lihat iris-server.err.log'
    exit 1
  }
  $ada = $false
  $pidMati = @()
  $dengar = Get-NetTCPConnection -LocalPort 8765 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $dengar) {
    $proc = Get-CimInstance Win32_Process -Filter ("ProcessId=" + $c.OwningProcess)
    if ($proc -and (Test-IrisServerKill $proc)) {
      & $IrisTaskkill /PID $c.OwningProcess /T /F | Out-Null
      $pidMati += [int]$c.OwningProcess
      $ada = $true
    }
  }
  if ($ada) {
    if (-not (Wait-ProsesHilang { @(Get-Process -Id $pidMati -ErrorAction SilentlyContinue) } 10)) { Write-Host 'PERINGATAN: proses server.py belum hilang setelah 10 detik (berkas bisa masih terkunci).' }
    Write-Host 'server.py dihentikan'
  } else { Write-Host 'server.py tidak jalan di :8765' }
  exit 0
}

# ============================================================ Overlay
if ($Nama -eq 'overlay') {
  if (-not $Proyek) { Write-Host 'Folder proyek belum diatur.'; exit 1 }
  $prefix = $Proyek + '\'
  $jalan = @(Get-PidDariFolder 'electron' $prefix)
  if ($Aksi -eq 'nyala') {
    if ($jalan.Count -gt 0) { Write-Host 'Overlay sudah jalan.'; exit 0 }
    $electron = Join-Path $Proyek 'node_modules\electron\dist\electron.exe'
    if (-not (Test-Path $electron)) { Write-Host "Tidak ada $electron (jalankan npm.cmd install di folder proyek)"; exit 1 }
    # Tanpa -WindowStyle Hidden: Electron bukan program konsol, dan Hidden bisa ikut menyembunyikan jendela overlay-nya
    Arsip-Log (Join-Path $LogDir 'iris-overlay.out.log'); Arsip-Log (Join-Path $LogDir 'iris-overlay.err.log')
    Start-Process -FilePath $electron -ArgumentList @('.') -WorkingDirectory $Proyek `
      -RedirectStandardOutput (Join-Path $LogDir 'iris-overlay.out.log') `
      -RedirectStandardError (Join-Path $LogDir 'iris-overlay.err.log') | Out-Null
    Write-Host 'Overlay dijalankan'
    exit 0
  }
  if ($jalan.Count -gt 0) {
    Stop-Process -Id $jalan -Force -ErrorAction SilentlyContinue
    $elCari = { @(Get-PidDariFolder 'electron' $prefix) }
    if (-not (Wait-ProsesHilang $elCari 10)) { Write-Host 'PERINGATAN: proses overlay belum hilang setelah 10 detik (berkas bisa masih terkunci).' }
    Write-Host 'Overlay dihentikan'
  } else {
    Write-Host 'Overlay tidak jalan'
  }
  exit 0
}
