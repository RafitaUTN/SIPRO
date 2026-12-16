#!/usr/bin/env bash
set -euo pipefail
apk="${1:?Falta el APK}"
expected="${SIPRO_ANDROID_CERT_SHA256:?Falta la huella del certificado}"
expected="$(printf '%s' "$expected" | tr '[:upper:]' '[:lower:]' | tr -d ':[:space:]')"
[[ "$expected" =~ ^[0-9a-f]{64}$ ]] || { echo 'Huella esperada inválida.' >&2; exit 1; }
actual="$("$ANDROID_HOME/build-tools/36.1.0/apksigner" verify --print-certs "$apk" | awk -F': ' '/Signer #1 certificate SHA-256 digest/ {print tolower($2)}')"
[[ "$actual" == "$expected" ]] || { echo 'La firma del APK no coincide.' >&2; exit 1; }
echo 'Firma Android verificada.'
