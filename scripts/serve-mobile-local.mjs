import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, '.sipro-local', 'mobile-updates');
const routes = {
  '/SIPRO-Android.apk': [path.join(output, 'SIPRO-Android.apk'), 'application/vnd.android.package-archive'],
  '/mobile-version.json': [path.join(output, 'mobile-version.json'), 'application/json']
};
http.createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const pathname = new URL(request.url, 'http://127.0.0.1').pathname;
  try {
    if (pathname === '/desktop-version.json') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end('{"version":"1.2.5"}');
    } else if (routes[pathname]) {
      const [file, type] = routes[pathname];
      const data = await readFile(file);
      response.writeHead(200, { 'Content-Type': type });
      response.end(data);
    } else { response.writeHead(404); response.end(); }
  } catch { response.writeHead(503); response.end('Prepare la actualización local.'); }
}).listen(4179, '127.0.0.1', () => console.log('SIPRO local: http://127.0.0.1:4179/'));
