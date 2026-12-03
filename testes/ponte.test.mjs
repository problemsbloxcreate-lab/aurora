import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import http from 'node:http';
import { pastasSteam, versaoDe, origemDe, qual, conferir } from '../ponte/achar.mjs'; import { lerLinha, falta, opcoes, Trabalho } from '../ponte/trabalho.mjs'; import { frase, tempo, quantos } from '../tela/cenarios.js';
test('acha as pastas da Steam, a versão e a origem', () => {
  assert.deepEqual(pastasSteam('"0" { "path"  "C:\\\\Steam" } "1" { "path" "D:\\\\Jogos" }'), ['C:\\Steam', 'D:\\Jogos']);
  assert.equal(versaoDe('Blender 5.3.0\n\tbuild'), '5.3.0'); assert.equal(versaoDe('outro'), null); assert.equal(origemDe('C:\\x\\steamapps\\common\\Blender\\blender.exe'), 'Steam');
});
test('um Blender usa direto; dois pede escolha; o escolhido que sumiu volta a perguntar', () => {
  const a = { exe: 'C:\\a\\blender.exe' }, b = { exe: 'C:\\b\\blender.exe' };
  assert.equal(qual([a], null), a); assert.equal(qual([a, b], null), null); assert.equal(qual([a, b], 'c:\\B\\blender.exe'), b); assert.equal(qual([a, b], 'C:\\z\\blender.exe'), null); assert.equal(qual([], null), null);
});
test('arquivo que não é o Blender é recusado', async () => { assert.equal(await conferir(process.execPath), null); assert.equal(await conferir('C:\\nada\\blender.exe'), null); });
test('andamento, tempo e frases', () => {
  assert.deepEqual(lerLinha('@PN {"pronto":3}'), { pronto: 3 }); assert.equal(lerLinha('Saved'), null); assert.equal(lerLinha('@PN {quebrado'), null);
  assert.equal(falta([2, 4], 10), 30); assert.equal(falta([], 10), null); assert.equal(tempo(75), '1 min 15 s'); assert.equal(tempo(59.5), '1 min 0 s'); assert.equal(frase({ estado: 'rodando', prontos: 11, total: 80, atual: 12 }), 'Renderizando o quadro 12 de 80');
});
test('Blender que não abre vira erro simples', async () => {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'pn-')); const t = new Trabalho(p, { id: 'x' }); t.ligar(path.join(p, 'nada.exe')); await new Promise(r => setTimeout(r, 300));
  assert.equal(t.d.estado, 'erro'); assert.match(t.d.erro, /abrir o Blender/); assert.equal(Trabalho.ler(p).d.estado, 'erro'); fs.rmSync(p, { recursive: true });
});
test('a ponte recusa outra página, outro endereço e pedido sem id válido', async () => {
  const p = fs.mkdtempSync(path.join(os.tmpdir(), 'pn-')), f = spawn(process.execPath, ['ponte/ponte.mjs'], { env: { ...process.env, PONTE_PORTA: '8947', PONTE_PASTA: p } }); await new Promise(r => f.stdout.once('data', r));
  const vai = (headers, metodo = 'GET', url = '/eventos', corpo) => new Promise((ok, no) => { const q = http.request({ port: 8947, host: '127.0.0.1', path: url, method: metodo, headers }, r => { ok(r.statusCode); r.destroy(); }); q.on('error', no); q.end(corpo); });
  const o = { origin: 'http://127.0.0.1:8935' };
  try {
    assert.equal(await vai(o), 200); assert.equal(await vai({}), 403); assert.equal(await vai({ origin: 'https://mal.example' }), 403); assert.equal(await vai({ ...o, host: 'mal.example:8947' }), 403);
    assert.equal(await vai({ ...o, 'content-type': 'text/plain' }, 'POST', '/fazer/procurar', '{}'), 400);
    const j = { ...o, 'content-type': 'application/json' }; assert.equal(await vai(j, 'POST', '/fazer/abrir', '{"id":"..\\\\x"}'), 404); assert.equal(await vai(j, 'POST', '/fazer/constructor', '{}'), 404);
    assert.equal(await vai(j, 'POST', '/fazer/escolher', '{"exe":"C:\\\\Windows\\\\notepad.exe"}'), 400);
  } finally { f.kill(); await new Promise(r => f.once('close', r)); fs.rmSync(p, { recursive: true }); }
});
test('câmera e quadros pedidos são conferidos', () => {
  const i = { cameras: ['A', 'B'] }; assert.deepEqual(opcoes({ camera: 'B', inicio: -2, fim: 5 }, i), { camera: 'B', inicio: -2, fim: 5 }); assert.deepEqual(opcoes({}, i), {});
  for (const r of [{ camera: 'C' }, { inicio: 5, fim: 1 }, { inicio: 1.5, fim: 3 }, { inicio: 1 }, { inicio: '1', fim: 2 }]) assert.throws(() => opcoes(r, i));
  assert.equal(quantos(1, 10, 3), 4); assert.equal(quantos(3, 1), null); assert.equal(quantos(NaN, 3), null);
});
