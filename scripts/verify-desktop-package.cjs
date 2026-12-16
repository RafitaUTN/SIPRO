const assert = require('node:assert/strict');
const path = require('node:path');
const { listPackage, extractFile } = require('@electron/asar');

const archive = path.resolve('out/SIPRO-win32-x64/resources/app.asar');
const files = listPackage(archive).map(file => file.replace(/\\/g, '/'));
const forbidden = files.filter(file =>
  /^\/(?:\.env(?:\.|$)|CREDENCIALES_|BD_SUPABASE_PRODUCCION(?:\/|$)|\.sipro-local(?:\/|$)|apps(?:\/|$)|IMPLEMENTACION_PRO(?:\/|$))/.test(file)
  || /(?:^|\/)(?:serviceAccountKey\.json|[^/]+\.(?:p12|jks|pem|key))$/i.test(file)
  || file === '/SRC/assets/sipro-mobile-qr-local.svg'
);
assert.deepEqual(forbidden, [], 'El paquete contiene archivos privados o locales');
for (const required of ['/SRC/views/movil.html', '/SRC/css/mobileShowcase.css',
  '/SRC/demo/SIPRO-movil-demostracion.html', '/SRC/assets/sipro-mobile-qr.svg']) {
  assert(files.includes(required), `Falta ${required}`);
}
const config = extractFile(archive, path.join('SRC', 'helpers', 'loadEnv.js')).toString('utf8');
assert(config.includes('https://ndrcwqcqtymcjhkcscdp.supabase.co'), 'Falta el proyecto esperado');
assert(!config.includes('sb_secret_'), 'La configuración contiene una clave privada');
console.log('Paquete de escritorio verificado.');
