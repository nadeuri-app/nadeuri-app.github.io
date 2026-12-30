// 개발용 서버. 화면 파일과 /api/fuel, /api/public 을 함께 제공합니다. 실행: node server.js
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* .env 없이도 동작 */ }
const pub = await import('./api/public.js');
const API = { 'GET /api/fuel': (await import('./api/fuel.js')).GET, 'GET /api/public': pub.GET, 'POST /api/hot': (await import('./api/hot.js')).POST };
pub.warm();
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const PUBLIC = /^\/(index\.html|icon\.svg|manifest\.webmanifest|(js|css|data|open|vendor)\/[\w./-]+)$/; // .env, 서버 코드는 내보내지 않음
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const route = `${req.method} ${url.pathname}`;
    if (Object.hasOwn(API, route)) {
      const r = await API[route](new Request(url, { method: req.method })); res.writeHead(r.status, Object.fromEntries(r.headers)); return res.end(await r.text());
    }
    const p = url.pathname === '/' ? '/index.html' : url.pathname;
    if (!PUBLIC.test(p) || p.includes('..')) { res.writeHead(404); return res.end('not found'); }
    const body = await readFile(path.join(root, p));
    res.writeHead(200, { 'Content-Type': `${TYPES[path.extname(p)] || 'application/octet-stream'}; charset=utf-8`, 'Cache-Control': 'no-cache' }); res.end(body);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end('error'); }
}).listen(8124, '127.0.0.1', () => console.log('http://localhost:8124'));
