param([string]$ApkPath = '')
$ErrorActionPreference = 'Continue'
$adb = Join-Path $env:LOCALAPPDATA 'Android/Sdk/platform-tools/adb.exe'
if (-not (Test-Path -LiteralPath $adb)) { throw 'No se encontró ADB.' }
if ($ApkPath -and -not (Test-Path -LiteralPath $ApkPath)) { throw 'No se encontró el APK local.' }
$installed = @{}
$connected = ''
while ($true) {
  $devices = @(& $adb devices | Where-Object { $_ -match '^\S+\s+device$' } | ForEach-Object { ($_ -split '\s+')[0] })
  if ($devices.Count -eq 1) {
    $serial = $devices[0]
    $mapping = & $adb -s $serial reverse --list
    if ($mapping -notmatch 'tcp:54321\s+tcp:54321') {
      & $adb -s $serial reverse tcp:54321 tcp:54321 | Out-Null
      if ($LASTEXITCODE -eq 0) { Write-Output 'Conexión USB a Supabase local activa.' }
    }
    if ($mapping -notmatch 'tcp:4179\s+tcp:4179') {
      & $adb -s $serial reverse tcp:4179 tcp:4179 | Out-Null
    }
    if ($ApkPath -and -not $installed.ContainsKey($serial)) {
      & $adb -s $serial install -r $ApkPath
      if ($LASTEXITCODE -eq 0) {
        $installed[$serial] = $true
        & $adb -s $serial shell am start -n 'com.hotelsilenciodelcampo.sipro/.MainActivity'
      }
    }
    $connected = $serial
  } else { $connected = '' }
  Start-Sleep -Seconds 3
}
