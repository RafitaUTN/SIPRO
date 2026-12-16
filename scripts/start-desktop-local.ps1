$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$status = (& npx supabase status -o env 2>$null)
$url = (($status | Where-Object { $_ -match '^API_URL=' }) -replace '^API_URL=', '').Trim().Trim('"')
$anon = (($status | Where-Object { $_ -match '^ANON_KEY=' }) -replace '^ANON_KEY=', '').Trim().Trim('"')
if ($url -ne 'http://127.0.0.1:54321' -or -not $anon) { throw 'Supabase local no está disponible.' }
$line = Get-Content -LiteralPath (Join-Path $root 'CREDENCIALES_ACCESO.md') | Where-Object { $_ -match 'Administración local' } | Select-Object -First 1
if (-not $line) { throw 'No se encontraron las credenciales locales.' }
$fields = $line -split '\|'
$env:SUPABASE_URL = $url
$env:SUPABASE_ANON_KEY = $anon
$env:SIPRO_LOCAL_AUTO_LOGIN = '1'
$env:SIPRO_LOCAL_EMAIL = $fields[2].Trim().Trim([char]96)
$env:SIPRO_LOCAL_PASSWORD = $fields[3].Trim().Trim([char]96)
try {
  $electron = Join-Path $root 'node_modules/electron/dist/electron.exe'
  Start-Process -FilePath $electron -ArgumentList '.' -WorkingDirectory $root
} finally {
  Remove-Item Env:SIPRO_LOCAL_PASSWORD,Env:SIPRO_LOCAL_EMAIL,Env:SIPRO_LOCAL_AUTO_LOGIN -ErrorAction SilentlyContinue
}
