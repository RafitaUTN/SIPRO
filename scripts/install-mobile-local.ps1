param([switch]$BuildOnly)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$mobileRoot = Join-Path $projectRoot 'apps/sipro-mobile'
$sdkRoot = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
$adb = Join-Path $sdkRoot 'platform-tools/adb.exe'
if (-not (Test-Path -LiteralPath $adb)) { throw 'No se encontró ADB en Android SDK.' }

Push-Location $projectRoot
try {
  $status = & npx supabase status -o env 2>$null
  $anon = ($status | Where-Object { $_ -match '^ANON_KEY=' }) -replace '^ANON_KEY=', ''
  if (-not $anon) { throw 'Supabase local no está disponible.' }
  $env:VITE_SUPABASE_URL = 'http://127.0.0.1:54321'
  $env:VITE_SUPABASE_PUBLISHABLE_KEY = $anon.Trim('"')
  $env:SIPRO_LOCAL_DEBUG = '1'
  $env:ANDROID_HOME = $sdkRoot
  Push-Location $mobileRoot
  try {
    & npx vite build --mode localdebug
    if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación web.' }
    & npx cap sync android
    if ($LASTEXITCODE -ne 0) { throw 'Falló la sincronización Android.' }
    Push-Location (Join-Path $mobileRoot 'android')
    try {
      & .\gradlew.bat assembleDebug --quiet
      if ($LASTEXITCODE -ne 0) { throw 'Falló la compilación Android.' }
    } finally { Pop-Location }
    if ($BuildOnly) { Write-Output 'APK local compilado.'; return }
    & $adb reverse tcp:54321 tcp:54321
    if ($LASTEXITCODE -ne 0) { throw 'Falló la conexión USB a Supabase local.' }
    & $adb reverse tcp:4179 tcp:4179
    & $adb install -r 'android/app/build/outputs/apk/debug/app-debug.apk'
    if ($LASTEXITCODE -ne 0) { throw 'Falló la instalación Android.' }
    & $adb shell am start -n 'com.hotelsilenciodelcampo.sipro/.MainActivity'
  } finally { Pop-Location }
} finally {
  Remove-Item Env:VITE_SUPABASE_URL,Env:VITE_SUPABASE_PUBLISHABLE_KEY,Env:SIPRO_LOCAL_DEBUG -ErrorAction SilentlyContinue
  Pop-Location
}
