import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { lerPsd } from '../nucleo/psd.js';
import { compor } from '../nucleo/compor.js';
import { organizar, arvoreDePngs } from '../nucleo/organizar.js';
import { novoProjeto, converter, conferir, VERSAO } from '../nucleo/projeto.js';
import { aplicar } from '../nucleo/comandos.js';
import { estado } from '../nucleo/estado.js';

// ---- escreve um PSD de mentira: camadas = [{ nome, x, y, w, h, cor:[r,g,b,a], oculta, clip, mistura, op, comp }] ou { nome, filhos } (de trás para a frente)
const u = (n, v) => { const b = Buffer.alloc(n); n === 1 ? b.writeUInt8(v) : n === 2 ? b.writeInt16BE(v) : b.writeInt32BE(v); return b; }, com = b => Buffer.concat([u(4, b.length), b]);
const empacota = (linha) => { const o = []; for (let i = 0; i < linha.length;) { let j = i; while (j < linha.length && linha[j] === linha[i] && j - i < 128) j++; if (j - i > 1) o.push(257 - (j - i), linha[i]); else o.push(0, linha[i]); i = j; } return Buffer.from(o); };
function canal(w, h, v, comp) {
  const cru = Buffer.alloc(w * h, v); if (!w) return u(2, 0);
  if (comp === 1) { const ls = Array.from({ length: h }, (_, y) => empacota(cru.subarray(y * w, y * w + w))); return Buffer.concat([u(2, 1), ...ls.map(l => u(2, l.length)), ...ls]); }
  if (comp === 2) return Buffer.concat([u(2, 2), zlib.deflateSync(cru)]);
  if (comp === 3) { for (let y = 0; y < h; y++) for (let x = w - 1; x; x--) cru[y * w + x] -= cru[y * w + x - 1]; return Buffer.concat([u(2, 3), zlib.deflateSync(cru)]); }
  return Buffer.concat([u(2, 0), cru]);
}
function psd(W, H, camadas, { prof = 8, modo = 3 } = {}) {
  const regs = [], dados = [];
  const poe = (l, sec) => {
    const w = l.w || 0, h = l.h || 0, cs = [-1, 0, 1, 2].map(id => canal(w, h, id < 0 ? (l.cor?.[3] ?? 255) : l.cor?.[id] || 0, l.comp || 0));
    const nome = Buffer.from('x'), uni = Buffer.concat([u(4, l.nome.length), Buffer.from(l.nome, 'utf16le').swap16()]);
    const bloco = (k, b) => Buffer.concat([Buffer.from('8BIM' + k), u(4, b.length), b, Buffer.alloc(b.length % 2)]);
    const extra = Buffer.concat([u(4, 0), u(4, 0), u(1, 1), nome, Buffer.alloc(2), bloco('luni', uni), sec ? bloco('lsct', u(4, sec)) : Buffer.alloc(0)]);
    regs.push(Buffer.concat([u(4, l.y || 0), u(4, l.x || 0), u(4, (l.y || 0) + h), u(4, (l.x || 0) + w), u(2, 4), ...[-1, 0, 1, 2].flatMap((id, i) => [u(2, id), u(4, cs[i].length)]), Buffer.from('8BIM' + (l.mistura || 'norm')), u(1, Math.round((l.op ?? 1) * 255)), u(1, l.clip ? 1 : 0), u(1, l.oculta ? 2 : 0), u(1, 0), com(extra)])); dados.push(...cs);
  };
  (function anda(ls) { for (const l of ls) if (l.filhos) { poe({ nome: '</Layer group>' }, 3); anda(l.filhos); poe(l, 1); } else poe(l); })(camadas);
  const info = Buffer.concat([u(2, regs.length), ...regs, ...dados]), b = Buffer.concat([Buffer.from('8BPS'), u(2, 1), Buffer.alloc(6), u(2, 3), u(4, H), u(4, W), u(2, prof), u(2, modo), u(4, 0), u(4, 0), com(com(info))]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const q = (nome, x, y, w, h, o = {}) => ({ nome, x, y, w, h, cor: [200, 100, 50, 255], ...o });
const BONECO = [
  { nome: 'Braço esquerdo', filhos: [q('solto', 60, 40, 10, 40), q('acena', 60, 10, 20, 30, { oculta: true })] },
  q('Corpo', 30, 40, 40, 60),
  { nome: 'Cabeça', filhos: [q('rosto base', 25, 5, 50, 40), { nome: 'Olhos', filhos: [q('aberto', 35, 15, 30, 8), q('fechado', 35, 18, 30, 3, { oculta: true }), q('bravo', 35, 14, 30, 8, { oculta: true })] }, { nome: 'Boca', filhos: [q('neutra', 45, 30, 10, 3), q('brava', 45, 30, 10, 6, { oculta: true }), q('feliz', 45, 28, 12, 6, { oculta: true })] }] },
  { nome: 'Braço direito', filhos: [q('solto', 20, 40, 10, 40), q('aponta', 0, 40, 30, 10, { oculta: true })] },
  q('rascunho', 0, 0, 100, 100), q('teste', 0, 0, 5, 5, { oculta: true }),
];

test('lê as 4 formas de compressão, nome com acento, grupo e escondida', async () => {
  for (const comp of [0, 1, 2, 3]) {
    const a = await lerPsd(psd(20, 10, [{ nome: 'Braço é', filhos: [q('olá ção', 2, 3, 7, 4, { comp, oculta: true, cor: [10, 20, 30, 128] })] }]));
    const g = a.filhos[0], l = g.filhos[0]; assert.equal(g.nome, 'Braço é'); assert.equal(l.nome, 'olá ção'); assert.equal(l.visivel, false); assert.deepEqual([l.x, l.y, l.w, l.h], [2, 3, 7, 4]); assert.deepEqual([...l.dados.subarray(0, 4)], [10, 20, 30, 128]); assert.deepEqual([...l.dados.slice(-4)], [10, 20, 30, 128]);
  }
});
test('arquivo ruim dá aviso claro', async () => {
  await assert.rejects(lerPsd(new ArrayBuffer(10)), /não é um PSD/); await assert.rejects(lerPsd(psd(5, 5, [q('a', 0, 0, 2, 2)], { prof: 16 })), /16 bits/); await assert.rejects(lerPsd(psd(5, 5, [q('a', 0, 0, 2, 2)], { modo: 4 })), /RGB/);
  await assert.rejects(lerPsd(psd(5, 5, [q('a', 0, 0, 2, 2)]).slice(0, 90)));
});
test('multiplicar, opacidade e recorte dão a cor certa', async () => {
  const a = await lerPsd(psd(10, 10, [q('base', 2, 2, 4, 4, { cor: [200, 200, 200, 255] }), q('sombra', 0, 0, 10, 10, { clip: true, mistura: 'mul ', op: .5, cor: [100, 100, 100, 255] })])), c = compor(a.filhos);
  assert.deepEqual([c.x, c.y, c.w, c.h], [2, 2, 4, 4]); assert.ok(Math.abs(c.dados[0] - 139) <= 2, c.dados[0]); assert.equal(c.dados[3], 255);
});
test('PSD vira personagem com poses, expressões e piscada', async () => {
  const o = organizar(await lerPsd(psd(100, 100, BONECO)), { id: 'b', nome: 'B' }), P = o.personagem;
  assert.deepEqual(Object.keys(P.poses), ['neutra', 'aponta-direita', 'acena-esquerda']); assert.equal(P.poses['acena-esquerda'].uso, 'manual'); assert.deepEqual(P.base, { olhos: 'aberto', boca: 'neutra' });
  assert.deepEqual(P.expressoes.bravo, { nome: 'Com raiva', olhos: 'bravo', boca: 'brava' }); assert.deepEqual(P.expressoes.feliz, { nome: 'Feliz', olhos: 'aberto', boca: 'feliz' }); assert.equal(P.pisca.fechado, 'fechado');
  assert.deepEqual(P.ordem, ['bracoE.frente', 'corpo', 'rosto-base', 'olhos', 'boca', 'bracoD.frente']); assert.ok(!P.pecas.rascunho && !P.pecas.teste);
  const c = P.pecas.corpo; assert.ok(Math.abs(c.y + c.h) < .1, 'pés no chão'); for (const x of JSON.stringify(P).match(/peca-\d+\.png/g)) assert.ok(o.imagens[x]);
});
test('ajuste de quem organizou vale e sobrevive a um PSD novo', async () => {
  const aj = { '/teste': { tipo: 'fixa' }, '/Corpo': { tipo: 'ignorar' }, '/Braço direito/aponta': { nome: 'Dedo' } }, novo = structuredClone(BONECO); novo[3].filhos.push(q('explica', 0, 40, 30, 10, { oculta: true }));
  for (const c of [BONECO, novo]) { const P = organizar(await lerPsd(psd(100, 100, c)), { id: 'b', nome: 'B', ajustes: aj }).personagem; assert.ok(P.pecas.teste && !P.pecas.corpo && P.poses['aponta-direita'].nome === 'Dedo (direita)'); assert.equal(!!P.poses['explica-direita'], c === novo); }
});
const png = (caminho, w, h, caixas) => { const dados = new Uint8ClampedArray(w * h * 4); for (const [x, y, l, a] of caixas) for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) dados.set([9, 99, 9, 255], (j * w + i) * 4); return { caminho, w, h, dados }; };
test('PNGs: poses soltas, e olhos e boca por nome', () => {
  const P = organizar(arvoreDePngs([png('corpo.png', 50, 90, [[10, 30, 30, 60]]), png('olhos/aberto.png', 50, 90, [[15, 10, 20, 5]]), png('olhos/feliz.png', 50, 90, [[15, 10, 20, 4]]), png('Boca feliz.png', 50, 90, [[20, 20, 10, 4]]), png('Boca neutra.png', 50, 90, [[20, 20, 10, 2]])]), { id: 'x', nome: 'X', modo: 'png' }).personagem;
  assert.deepEqual(P.ordem, ['corpo', 'olhos', 'boca']); assert.deepEqual(P.expressoes.feliz, { nome: 'Feliz', olhos: 'feliz', boca: 'feliz' }); assert.equal(P.base.boca, 'neutra');
  const Q = organizar(arvoreDePngs([png('neutro.png', 40, 80, [[5, 0, 30, 80]]), png('apontando.png', 70, 85, [[0, 5, 60, 80]])]), { id: 'x', nome: 'X', modo: 'png' }).personagem;
  assert.deepEqual(Object.keys(Q.poses), ['neutro', 'apontando']); for (const c of Object.values(Q.corpos)) assert.ok(Math.abs(c.y + c.h) < .1 && Math.abs(c.x + c.w / 2) < .1);
});
test('folha de poses é separada, mesmo com dois encostados', () => {
  const b = [], bon = (x, y) => b.push([x, y, 40, 40], [x + 5, y + 40, 30, 60]); bon(10, 10); bon(80, 10); bon(150, 10); bon(10, 110); bon(80, 120); bon(150, 120); // (10,10) e (10,110) se tocam pela base
  b[1] = [15, 50, 30, 58]; b.push([28, 108, 3, 2]); // ligados só por um fio
  const t = arvoreDePngs([png('folha.png', 220, 240, b)]); assert.equal(t.filhos.length, 6); assert.match(t.avisos[0], /6 poses/);
});
test('boca fica na expressão da cena; só mexe com a voz se ligar', async () => {
  const o = organizar(await lerPsd(psd(100, 100, BONECO)), { id: 'b', nome: 'B' }), ctx = { personagens: { problems: { poses: {}, olhos: {} }, b: o.personagem } };
  let p = aplicar(novoProjeto(), 'personagem', { personagem: 'b' }, ctx); p.bocas = [{ id: 'v', t: 0, forma: 'feliz', quem: 'e1' }]; p = aplicar(p, 'expressao', { t: 2, expressao: 'bravo' }, ctx);
  const e = t => estado(p, ctx.personagens, t).elenco[0]; assert.equal(e(1).boca, 'neutra'); assert.equal(e(3).boca, 'brava'); assert.equal(e(3).olhos, 'bravo');
  p = aplicar(p, 'opcao', { chave: 'bocaFala', valor: true }, ctx); assert.equal(e(1).boca, 'feliz'); assert.throws(() => aplicar(p, 'expressao', { t: 0, expressao: 'xis' }, ctx)); assert.throws(() => aplicar(p, 'personagem', { personagem: 'zzz' }, ctx));
});
test('projeto da versão 1 abre na 2 com a boca parada', () => { const p = novoProjeto(); p.versao = 1; delete p.expressoes; delete p.opcoes.bocaFala; const n = converter(p); assert.deepEqual(conferir(n), []); assert.equal(n.opcoes.bocaFala, false); assert.equal(p.versao, 1); });
test('PSD escrito pelo programa volta igual: nomes, grupos, escondidas e pixels', async () => {
  const { escreverPsd } = await import('../nucleo/psd-escrever.js');
  const px = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) d.set(f(i % w, Math.floor(i / w)), i * 4); return d; };
  const listra = px(9, 5, (x) => x < 4 ? [255, 0, 0, 255] : [0, 0, 255, 128]);
  const b = escreverPsd({ w: 30, h: 20, filhos: [{ nome: 'corpo', x: 1, y: 2, w: 9, h: 5, dados: listra }, { nome: 'Boca ção', grupo: true, filhos: [{ nome: 'fechada', x: 5, y: 6, w: 3, h: 2, dados: px(3, 2, () => [1, 2, 3, 255]) }, { nome: 'aberta', x: 5, y: 6, w: 3, h: 3, visivel: false, dados: px(3, 3, () => [9, 9, 9, 255]) }] }] });
  const a = await lerPsd(b), [c, g] = a.filhos;
  assert.deepEqual([a.w, a.h], [30, 20]); assert.equal(c.nome, 'corpo'); assert.deepEqual([c.x, c.y, c.w, c.h], [1, 2, 9, 5]); assert.deepEqual([...c.dados], [...listra]);
  assert.equal(g.nome, 'Boca ção'); assert.deepEqual(g.filhos.map(f => [f.nome, f.visivel]), [['fechada', true], ['aberta', false]]);
});
test('pupilas viram peça própria, separadas dos olhos', async () => {
  const P = organizar(await lerPsd(psd(100, 100, [...BONECO, { nome: 'Pupilas', filhos: [q('pupila 1', 40, 20, 4, 4, { cor: [0, 0, 0, 255] }), q('pupila 2', 55, 20, 4, 4, { cor: [0, 0, 0, 255] })] }])), { id: 'b', nome: 'B' }).personagem;
  assert.equal(P.pupilas.length, 2); assert.ok(P.ordem.includes('pupilas')); assert.ok(!Object.keys(P.olhos).some(k => /pupila/.test(k)));
});
test('voz usa a boca mais parecida quando o desenho não tem a forma', async () => {
  const { parecida } = await import('../nucleo/estado.js'), b = { fechada: 1, 'meio-aberta': 1, aberta: 1, o: 1, sorriso: 1 };
  assert.equal(parecida(b, 'pouco'), 'meio-aberta'); assert.equal(parecida(b, 'redonda'), 'o'); assert.equal(parecida(b, 'grande'), 'aberta'); assert.equal(parecida({ fechada: 1 }, 'aberta'), null);
});
test('transcrição vira legendas de até 3 palavras e corrigir o texto corrige a legenda', () => {
  let p = novoProjeto(); const W = (t, texto) => ({ t, fim: t + .3, texto });
  p = aplicar(p, 'transcrever', { palavras: [W(0, 'E'), W(.3, 'aí,'), W(.6, 'pessoal!'), W(1, 'Olha'), W(1.3, 'só'), W(1.6, 'isso'), W(1.9, 'aqui'), W(3, 'tchau')] });
  assert.deepEqual(conferir(p), []); assert.deepEqual(p.legendas.map(l => l.texto), ['E aí,', 'pessoal!', 'Olha só isso', 'aqui', 'tchau']);
  const w = p.palavras.find(x => x.texto === 'isso'); p = aplicar(p, 'mudarPalavra', { id: w.id, texto: 'isto' }); assert.ok(p.legendas.some(l => l.texto === 'Olha só isto'));
  p = aplicar(p, 'mudarPalavra', { id: p.palavras.find(x => x.texto === 'tchau').id, texto: '' }); assert.equal(p.palavras.length, 7); assert.ok(!p.legendas.some(l => /tchau/.test(l.texto)));
  p = aplicar(p, 'opcao', { chave: 'legendas', valor: false }); assert.equal(estado(p, { problems: { poses: { a: {} }, padrao: 'a', boca: {}, olhos: {} } }, 1.4).legenda, null);
});
test('projeto da versão 2 abre com transcrição vazia e legendas ligadas', () => { const p = novoProjeto(); p.versao = 2; delete p.palavras; delete p.opcoes.legendas; const n = converter(p); assert.equal(n.versao, VERSAO); assert.deepEqual(n.palavras, []); assert.equal(n.opcoes.legendas, true); assert.deepEqual(conferir(n), []); });
