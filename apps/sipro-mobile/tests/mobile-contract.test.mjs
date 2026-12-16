import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('la aplicación Android usa Capacitor y el identificador oficial', () => {
  const config = read('capacitor.config.ts');
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  const nativeTest = read('android/app/src/test/java/com/hotelsilenciodelcampo/sipro/SiproUnitTest.java');
  assert.match(config, /appId: 'com\.hotelsilenciodelcampo\.sipro'/);
  assert.match(config, /webDir: 'dist'/);
  assert.match(manifest, /android\.permission\.INTERNET/);
  assert.match(nativeTest, /com\.hotelsilenciodelcampo\.sipro/);
});

test('el cliente móvil solo expone la clave publicable y persiste tokens en almacenamiento seguro nativo', () => {
  const source = read('src/lib/supabase.ts');
  const secureStorage = read('src/lib/secureSession.ts');
  assert.match(source, /persistSession: true/);
  assert.match(source, /storage: secureStorage/);
  assert.match(secureStorage, /registerPlugin<SecureSessionPlugin>\('SecureSession'\)/);
  assert.match(secureStorage, /idleLimitMs = 20 \* 60 \* 1000/);
  assert.match(source, /startAutoRefresh/);
  assert.match(source, /stopAutoRefresh/);
  assert.doesNotMatch(source, /SERVICE_ROLE|sb_secret_/i);
});

test('la pantalla principal consulta datos y delega las operaciones de productos', () => {
  const source = read('src/App.tsx');
  assert.match(source, /sipro_productos/);
  assert.match(source, /sipro_movimientos_stock/);
  assert.match(source, /sipro_usuarios/);
  assert.doesNotMatch(source, /\.insert\(|\.update\(|\.delete\(|\.rpc\(/);
});
