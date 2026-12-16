# SIPRO móvil para Android

Primera fase de la aplicación Android de SIPRO. Usa Capacitor y React para compartir el mismo proyecto Supabase de producción sin duplicar datos ni incluir claves administrativas.

## Alcance inicial

- Autenticación con Supabase Auth.
- Sesión únicamente en memoria durante esta fase; no se guardan tokens en almacenamiento no cifrado.
- Panel de inventario y consulta de productos bajo las políticas RLS existentes.
- Sin escrituras a Supabase desde esta base inicial.

## Desarrollo

```powershell
npm ci
npm test
npm run build
npx cap add android
npm run android:sync
```

Para compilar o abrir el proyecto Android se requiere Android Studio y Android SDK. No se debe incluir `SUPABASE_SERVICE_ROLE_KEY` en ningún archivo móvil.

## Depuración Android con Supabase local

Con Supabase local iniciado y un teléfono autorizado por USB, ejecuta desde la raíz del repositorio

```powershell
.\scripts\install-mobile-local.ps1
```

El script compila e instala una versión de depuración que usa la conexión USB de ADB al puerto local 54321. Para preparar los recursos Android con la configuración habitual, ejecuta `npm run android:sync` desde `apps/sipro-mobile`.

Para recuperar automáticamente la conexión USB después de desconectar y volver a conectar el teléfono, ejecuta desde la raíz

```powershell
.\scripts\keep-mobile-local-connection.ps1
```

## Ejecutar SIPRO móvil en una consola independiente

Desde la raíz del repositorio, abre una ventana separada de PowerShell para la app móvil:

```powershell
Start-Process powershell -ArgumentList '-NoExit','-Command',"Set-Location '$PWD\apps\sipro-mobile'; npm run dev -- --host 127.0.0.1 --port 4173 --bypass-lock"
```

Abre `http://127.0.0.1:4173` en el navegador. Este servidor ejecuta únicamente React/Vite desde `apps/sipro-mobile`; Electron continúa usando sus comandos habituales en otra consola. La app móvil usa el endpoint Supabase público configurado en `src/lib/supabase.ts` y requiere conexión a internet y una cuenta con permisos de escritura para crear productos.
