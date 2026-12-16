$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$mobile = Join-Path $root 'apps/sipro-mobile'
$output = Join-Path $root '.sipro-local/mobile-updates'
$signing = Join-Path $env:USERPROFILE '.sipro/android-signing'
$credential = Import-Clixml -LiteralPath (Join-Path $signing 'signing-credential.xml')
$status = (& npx supabase status -o env 2>$null)
$anon = (($status | Where-Object { $_ -match '^ANON_KEY=' }) -replace '^ANON_KEY=', '').Trim().Trim('"')
if (-not $anon) { throw 'Supabase local no está disponible.' }
New-Item -ItemType Directory -Force -Path $output | Out-Null
try {
  $env:VITE_SUPABASE_URL = 'http://127.0.0.1:54321'
  $env:VITE_SUPABASE_PUBLISHABLE_KEY = $anon
  $env:SIPRO_LOCAL_DEBUG = '1'
  $env:SIPRO_ANDROID_VERSION_CODE = '3'
  $env:SIPRO_ANDROID_VERSION_NAME = '1.0.2'
  $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android/Sdk'
  Push-Location $mobile
  try {
    & npx vite build --mode localdebug
    if ($LASTEXITCODE) { throw 'Falló la compilación web.' }
    & npx cap sync android
    if ($LASTEXITCODE) { throw 'Falló la sincronización.' }
    Push-Location android
    try {
      & .\gradlew.bat assembleDebug --quiet
      if ($LASTEXITCODE) { throw 'Falló la compilación de actualización local.' }
      Copy-Item -LiteralPath 'app/build/outputs/apk/debug/app-debug.apk' -Destination (Join-Path $output 'SIPRO-Android.apk')
      $env:SIPRO_ANDROID_STORE_FILE = Join-Path $signing 'sipro-mobile.p12'
      $env:SIPRO_ANDROID_STORE_PASSWORD = $credential.GetNetworkCredential().Password
      $env:SIPRO_ANDROID_KEY_PASSWORD = $env:SIPRO_ANDROID_STORE_PASSWORD
      $env:SIPRO_ANDROID_KEY_ALIAS = 'sipro-mobile'
      & .\gradlew.bat assembleRelease --quiet
      if ($LASTEXITCODE) { throw 'Falló la compilación firmada.' }
      Copy-Item -LiteralPath 'app/build/outputs/apk/release/app-release.apk' -Destination (Join-Path $output 'SIPRO-firma-local.apk')
    } finally { Pop-Location }
  } finally { Pop-Location }
  '{"version":"1.0.2","versionCode":3}' | Set-Content -LiteralPath (Join-Path $output 'mobile-version.json') -Encoding ASCII
} finally {
  Remove-Item Env:VITE_SUPABASE_URL,Env:VITE_SUPABASE_PUBLISHABLE_KEY,Env:SIPRO_LOCAL_DEBUG,Env:SIPRO_ANDROID_VERSION_CODE,Env:SIPRO_ANDROID_VERSION_NAME,Env:SIPRO_ANDROID_STORE_FILE,Env:SIPRO_ANDROID_STORE_PASSWORD,Env:SIPRO_ANDROID_KEY_ALIAS,Env:SIPRO_ANDROID_KEY_PASSWORD -ErrorAction SilentlyContinue
}
