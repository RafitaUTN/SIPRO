import { build } from 'vite';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';

const demo = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(demo, '..');
const destination = path.resolve(process.argv[2] || path.join(root, '../../../SIPRO-movil-demostracion.html'));
const temporary = await mkdtemp(path.join(os.tmpdir(), 'sipro-demo-'));
try {
  await build({ root, configFile: path.join(demo, 'vite.demo.config.mjs'), build: { outDir: temporary, emptyOutDir: true } });
  const htmlPath = path.join(temporary, 'demo', 'index.html');
  let html = await readFile(htmlPath, 'utf8');
  const dataImage = async name => 'data:image/png;base64,' + (await readFile(path.join(root, 'public', name))).toString('base64');
  const logo = await dataImage('logo-hotel.png');
  const background = await dataImage('fondo-login.png');
  const script = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/);
  const stylesheet = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"[^>]*>/);
  if (!script || !stylesheet) throw new Error('No se encontraron los recursos compilados.');
  const assetPath = ref => path.resolve(path.dirname(htmlPath), ref);
  let js = await readFile(assetPath(script[1]), 'utf8');
  let css = await readFile(assetPath(stylesheet[1]), 'utf8');
  js = js.replaceAll('/logo-hotel.png', logo).replace(/<\/script/gi, '<\\/script');
  css = css.replace(/url\([^)]*fondo-login\.png[^)]*\)/g, 'url("' + background + '")')
    .replace(/url\([^)]*logo-hotel\.png[^)]*\)/g, 'url("' + logo + '")');
  html = html.replace(script[0], () => '<script type="module">' + js + '</script>')
    .replace(stylesheet[0], () => '<style>' + css + '</style>');
  await writeFile(destination, html, 'utf8');
  process.stdout.write('Demostración creada en ' + destination + '\n');
} finally {
  await rm(temporary, { recursive: true, force: true });
}
