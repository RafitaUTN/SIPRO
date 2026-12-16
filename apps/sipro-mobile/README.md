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
