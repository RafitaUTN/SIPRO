# Distribución y actualizaciones de SIPRO

## Escritorio y Android

El menú lateral «SIPRO móvil» muestra el QR de descarga directa y una demostración interactiva con datos ficticios. El QR de producción apunta a:

    https://github.com/RafitaUTN/SIPRO/releases/download/mobile-latest/SIPRO-Android.apk

El flujo mobile-vX.Y.Z compila y firma Android, publica una versión preliminar y actualiza el archivo de mobile-latest junto con sus metadatos. GitHub Pages no es necesario. Las versiones de escritorio siguen el flujo vX.Y.Z y el actualizador Squirrel existente.

Android consulta la versión al abrir la app, al volver al primer plano y periódicamente. Descarga y verifica la versión y la firma antes de abrir el instalador. Android exige autorización para instalar desde SIPRO y confirmación del usuario. Si falta el permiso, el botón Instalar abre la configuración correspondiente. La actualización silenciosa requiere administración empresarial del dispositivo.

## Firma

La clave se encuentra en %USERPROFILE%\.sipro\android-signing\sipro-mobile.p12. La contraseña está protegida mediante Windows en signing-credential.xml. Conserva una copia segura de ambos y de la contraseña recuperada con esa misma cuenta Windows. Nunca los incluyas en Git.

Cuando se autorice publicar, configura en GitHub Actions los secretos SIPRO_ANDROID_KEYSTORE_BASE64, SIPRO_ANDROID_STORE_PASSWORD, SIPRO_ANDROID_KEY_ALIAS y SIPRO_ANDROID_KEY_PASSWORD. El alias local es sipro-mobile. El almacén PKCS12 y su contraseña deben mantenerse entre versiones.

## Pruebas locales

Con Supabase local activo, ejecuta scripts/install-mobile-local.ps1 para instalar la versión de depuración. scripts/start-desktop-local.ps1 abre el escritorio con el perfil local. scripts/prepare-mobile-updates-local.ps1 genera un APK de actualización de depuración y una compilación firmada con la clave persistente. Ejecuta node scripts/serve-mobile-local.mjs para servir los archivos locales.

El teléfono necesita adb reverse tcp:54321 tcp:54321 y adb reverse tcp:4179 tcp:4179. El APK de prueba de depuración usa la firma de depuración. Una instalación firmada con la clave de producción debe actualizarse con esa misma clave.

Para simular el aviso de escritorio en desarrollo, define SIPRO_LOCAL_UPDATE_DEMO=1 antes de ejecutar scripts/start-desktop-local.ps1. La instalación automática de escritorio requiere una aplicación empaquetada con Squirrel.

No se publican versiones ni se modifica la base de datos de producción al ejecutar estos pasos locales.
