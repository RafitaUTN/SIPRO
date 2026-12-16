param([string]$SigningDirectory = (Join-Path $env:USERPROFILE '.sipro/android-signing'))
$ErrorActionPreference = 'Stop'
$keytool = (Get-Command keytool -ErrorAction Stop).Source
$keyFile = Join-Path $SigningDirectory 'sipro-mobile.p12'
$credentialFile = Join-Path $SigningDirectory 'signing-credential.xml'
if ((Test-Path -LiteralPath $keyFile) -or (Test-Path -LiteralPath $credentialFile)) {
  throw 'Ya existe material de firma. Se conserva sin cambios.'
}
New-Item -ItemType Directory -Force -Path $SigningDirectory | Out-Null
$bytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$password = [Convert]::ToBase64String($bytes)
$secure = ConvertTo-SecureString $password -AsPlainText -Force
$credential = New-Object System.Management.Automation.PSCredential('sipro-mobile', $secure)
try {
  $env:SIPRO_ANDROID_STORE_PASSWORD = $password
  $env:SIPRO_ANDROID_KEY_PASSWORD = $password
  & $keytool -genkeypair -storetype PKCS12 -keystore $keyFile -alias sipro-mobile -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=SIPRO Mobile, OU=Software, O=Hotel El Silencio del Campo, C=CR' -storepass:env SIPRO_ANDROID_STORE_PASSWORD -keypass:env SIPRO_ANDROID_KEY_PASSWORD -noprompt
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la clave.' }
  $credential | Export-Clixml -LiteralPath $credentialFile
  Write-Output "Firma creada en $SigningDirectory. Guarde una copia segura de la clave y su contraseña."
} finally {
  Remove-Item Env:SIPRO_ANDROID_STORE_PASSWORD,Env:SIPRO_ANDROID_KEY_PASSWORD -ErrorAction SilentlyContinue
  $password = $null
  [Array]::Clear($bytes, 0, $bytes.Length)
}
