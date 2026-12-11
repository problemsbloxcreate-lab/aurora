// Abre o programa neste computador (só 127.0.0.1): node ferramentas/servidor.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
// Palcos: no site, os cenários da equipe vêm de /animador/cenarios (com o login). Aqui, para testar, vêm da pasta do Animador ao lado, se houver.
const CEN = path.resolve(R, '..', 'animador', 'cenarios');
http.createServer((q, r) => {
  let p, raiz = R; try { const u = decodeURIComponent(q.url.split('?')[0]); if (u.startsWith('/animador/cenarios/')) { raiz = CEN; p = path.normalize(path.join(CEN, u.slice(19))); } else p = path.normalize(path.join(R, u)); } catch { r.statusCode = 400; return r.end(); }
  if (p !== raiz && !p.startsWith(raiz + path.sep) || p.includes(path.sep + '.git')) { r.statusCode = 403; return r.end(); }
  if (p === R || p.endsWith(path.sep)) p = path.join(R, 'index.html');
  fs.readFile(p, (e, b) => { if (e) { r.statusCode = 404; return r.end('não achei'); } r.setHeader('content-type', T[path.extname(p)] || 'application/octet-stream'); r.setHeader('cache-control', 'no-store'); r.end(b); });
}).listen(+process.env.PORT || 8935, '127.0.0.1');
