import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { novoProjeto, conferir } from '../nucleo/projeto.js';
import { aplicar, Sessao } from '../nucleo/comandos.js';
import * as Voz from '../nucleo/voz.js';
import { estado, piscada } from '../nucleo/estado.js';
const D = new URL('./boneco-teste/', import.meta.url), P = JSON.parse(fs.readFileSync(new URL('personagem.json', D))), personagens = { problems: P };
// fala de mentira: 2 frases (0,5 a 2,5 s e 3,1 a 5,4 s), sílabas a 5 por segundo
const taxa = 16000, som = new Float32Array(taxa * 6);
for (let i = 0; i < som.length; i++) { const t = i / taxa, voz = t > .5 && t < 2.5 || t > 3.1 && t < 5.4; som[i] = voz ? .4 * Math.sin(t * 2 * Math.PI * 600) * Math.max(.15, Math.abs(Math.sin((t - .5) * Math.PI * 5))) : .0005 * Math.sin(i); }
const ctx = { personagens, sons: { v: { amostras: som, taxa } } };
const montado = () => { const p = aplicar(novoProjeto(), 'audio', { arquivo: 'v', duracao: 6 }, ctx); return aplicar(p, 'montarPelaVoz', { audio: p.audios[0].id, texto: 'Oi pessoal, hoje eu vou contar uma coisa muito estranha que aconteceu.' }, ctx); };

test('projeto novo é válido e sobrevive a salvar e abrir', () => { const p = novoProjeto(); assert.deepEqual(conferir(p), []); assert.deepEqual(JSON.parse(JSON.stringify(p)), p); });
test('projeto estragado é apontado', () => {
  const p = novoProjeto(); p.poses = [{ t: -1, quem: 'zzz' }]; assert.ok(conferir(p).length >= 2);
  assert.ok(conferir({}).length); assert.ok(conferir(null).length); assert.ok(conferir({ ...novoProjeto(), versao: 99 }).length);
});
test('comando errado não muda nada', () => {
  const p = novoProjeto(), a = JSON.stringify(p);
  assert.throws(() => aplicar(p, 'pose', { t: 0, pose: 'nao-existe' }, ctx)); assert.throws(() => aplicar(p, 'pose', { t: 0, pose: 'constructor' }, ctx));
  assert.throws(() => aplicar(p, 'constructor')); assert.throws(() => aplicar(p, 'legenda', { t: 2, fim: 1, texto: 'x' })); assert.throws(() => aplicar(p, 'corte', { t: 0, zoom: 0 }));
  assert.equal(JSON.stringify(p), a);
});
test('desfazer e refazer', () => { const s = new Sessao(novoProjeto(), ctx); s.faz('renomear', { nome: 'A' }); s.desfaz(); assert.equal(s.p.nome, 'Sem nome'); s.refaz(); assert.equal(s.p.nome, 'A'); });
test('voz vira poses, bocas, cortes e legendas', () => { const p = montado(); assert.deepEqual(conferir(p), []); assert.ok(p.poses.length >= 5, 'poses ' + p.poses.length); assert.ok(p.bocas.length > 10, 'bocas ' + p.bocas.length); assert.equal(p.camera.length, 2); assert.ok(p.legendas.length >= 4); });
test('boca fecha no silêncio e cada forma dura 2 quadros', () => {
  const b = montado().bocas;
  for (const t of [.2, 2.8, 5.8]) assert.equal(b.findLast(x => x.t <= t).forma, 'fechada', 't=' + t);
  for (let i = 1; i < b.length; i++) assert.ok(b[i].t - b[i - 1].t >= 2 / 30 - .001, `${b[i - 1].t} a ${b[i].t}`);
});
test('pose não repete seguida, dura 0,4 s ou mais e a primeira cai na 1ª sílaba', () => {
  const p = montado().poses; assert.ok(Math.abs(p[1].t - .5) < .07, 't=' + p[1].t);
  for (let i = 1; i < p.length; i++) { assert.notEqual(p[i].pose, p[i - 1].pose); assert.ok(p[i].t - p[i - 1].t >= .39); }
});
test('corte entra até 0,05 s antes da frase', () => { const p = montado(), c = p.camera[1].t; assert.ok(c <= 3.1 + .04 && c >= 3.03, 't=' + c); });
test('mesma voz = mesmo resultado', () => { const l = p => p.poses.map(x => x.t + x.pose).join(); assert.equal(l(montado()), l(montado())); });
test('silêncio avisa em vez de inventar', () => { const p = aplicar(novoProjeto(), 'audio', { arquivo: 'q', duracao: 1 }); assert.throws(() => aplicar(p, 'montarPelaVoz', { audio: p.audios[0].id }, { personagens, sons: { q: { amostras: new Float32Array(16000), taxa } } }), /não ouvi voz/); });
test('mesmo instante = mesma imagem, e o quique desliga', () => {
  let p = montado(); const t = p.poses[2].t + .01; assert.deepEqual(estado(p, personagens, t), estado(p, personagens, t));
  assert.ok(estado(p, personagens, t).elenco[0].sx > 1.01); p = aplicar(p, 'opcao', { chave: 'quique', valor: false }); assert.equal(estado(p, personagens, t).elenco[0].sx, 1);
});
test('pisca a cada 3 a 5 s e nunca com olho especial', () => {
  const ini = []; let a = 0; for (let t = 0; t < 60; t += 1 / 60) { const z = piscada(t, 1); if (z && !a) ini.push(t); a = z; }
  assert.ok(ini.length > 10); for (let i = 1; i < ini.length; i++) assert.ok(ini[i] - ini[i - 1] > 2.9 && ini[i] - ini[i - 1] < 5.1);
  const p = aplicar(novoProjeto(), 'pose', { t: 0, pose: 'comemora' }, ctx); for (let t = 0; t < 20; t += .05) assert.equal(estado(p, personagens, t).elenco[0].olhos, 'feliz');
});
test('todas as imagens e peças das poses existem', () => {
  const l = []; (function ver(o) { if (o && typeof o === 'object') { if (o.arq) l.push(o.arq); Object.values(o).forEach(ver); } })(P);
  assert.ok(l.length > 40); for (const a of l) assert.ok(fs.existsSync(new URL(a, D)), a);
  for (const [n, x] of Object.entries(P.poses)) { assert.ok(P.bracoD[x.bracoD], n); assert.ok(P.bracoE[x.bracoE], n); if (x.olhos) assert.ok(P.olhos[x.olhos], n); if (x.boca) assert.ok(P.boca[x.boca], n); }
  for (const f of ['fechada', 'pouco', 'aberta', 'grande', 'redonda', 'dentes']) assert.ok(P.boca[f], f); for (const f of ['aberto', 'meio', 'fechado']) assert.ok(P.olhos[f], f);
});
test('o nome do programa só existe em nomes.js', () => {
  const R = new URL('../', import.meta.url), l = ['index.html', ...fs.readdirSync(new URL('tela/', R)).map(x => 'tela/' + x), ...fs.readdirSync(new URL('nucleo/', R)).map(x => 'nucleo/' + x)];
  for (const f of l) if (fs.existsSync(new URL(f, R)) && fs.statSync(new URL(f, R)).isFile()) assert.ok(!fs.readFileSync(new URL(f, R), 'utf8').includes('Programa novo'), f);
});

test('dentes nunca ficam mais de 3 quadros seguidos e pose alegre não entra sozinha', () => {
  const n = 40, r = Voz.bocas({ n, voz: Array(n).fill(true), rms: Array(n).fill(.6), teto: 1, agudo: Array(n).fill(4000) });
  r.forEach((x, i) => { if (x.forma === 'dentes') assert.ok((r[i + 1].t - x.t) * 30 <= 3.01); });
  const P = JSON.parse(fs.readFileSync(new URL('./boneco-teste/personagem.json', import.meta.url)));
  for (const p of Object.values(P.poses)) if (p.boca || p.olhos) assert.equal(p.uso, 'manual');
});

test('Problems oficial: peças existem, braços separados por lado e rosto em olhos + boca', () => {
  const D = new URL('../personagens/problems/', import.meta.url), P = JSON.parse(fs.readFileSync(new URL('personagem.json', D)));
  const l = []; (function ver(o) { if (o && typeof o === 'object') { if (o.arq) l.push(o.arq); Object.values(o).forEach(ver); } })(P);
  for (const a of l) assert.ok(fs.existsSync(new URL(a, D)), a);
  for (const [n, x] of Object.entries(P.poses)) { assert.ok(P.bracoD[x.bracoD], n); assert.ok(P.bracoE[x.bracoE], n); }
  for (const [n, x] of Object.entries(P.expressoes)) { assert.ok(P.olhos[x.olhos], n); assert.ok(P.boca[x.boca], n); }
  assert.ok(Object.keys(P.bracoE).length >= 6 && Object.keys(P.bracoD).length >= 6);
  // cada gesto num braço só, com o outro solto
  for (const [k, x] of Object.entries(P.poses)) if (x.lado === 'E') assert.equal(x.bracoD, 'solto', k); else if (x.lado === 'D') assert.equal(x.bracoE, 'solto', k);
  const p = aplicar(novoProjeto(), 'pose', { t: 0, pose: 'queixo-e' }, { personagens: { problems: P } }); assert.equal(estado(p, { problems: P }, 0).elenco[0].olhos, 'neutro');
});
test('limpar a voz: clique entre as frases sai, a fala fica e o arquivo continua inteiro', () => {
  const s = Float32Array.from(som); for (const t of [.2, 2.8, 5.7]) for (let k = 0; k < 40; k++) s[Math.round(t * taxa) + k] = k % 2 ? .5 : -.5; // cliques no silêncio
  const c = { ...ctx, sons: { v: { amostras: s, taxa } } }, p0 = aplicar(novoProjeto(), 'audio', { arquivo: 'v', duracao: 6 }, c), p = aplicar(p0, 'limparVoz', { audio: p0.audios[0].id }, c);
  const toca = t => p.audios.some(a => t >= a.inicio && t < a.inicio + a.duracao);
  assert.equal(p.audios.length, 2); for (const t of [.2, 2.8, 5.7]) assert.ok(!toca(t), 'clique em ' + t); for (const t of [1, 2, 3.5, 5]) assert.ok(toca(t), 'fala em ' + t);
  for (const a of p.audios) { assert.equal(a.inicio, a.corte); assert.equal(a.tam, 6); } assert.deepEqual(conferir(p), []);
});
test('quase lip sync: sem bocas de fala, a voz usa as bocas da tabela fala (e a da expressão manda)', () => {
  const D = new URL('../personagens/problems/', import.meta.url), Pr = JSON.parse(fs.readFileSync(new URL('personagem.json', D))), pers = { problems: Pr };
  let p = novoProjeto(); p.opcoes.bocaFala = true; p.bocas = [{ id: 'b1', t: 0, forma: 'aberta' }, { id: 'b2', t: 1, forma: 'redonda' }, { id: 'b3', t: 2, forma: 'fechada' }];
  const boca = t => estado(p, pers, t).elenco[0].boca;
  const quadros = (a, b) => Array.from({ length: Math.round((b - a) * 30) }, (_, k) => boca(a + k / 30)), corridas = l => { const r = []; for (const x of l) if (r.at(-1)?.[0] === x) r.at(-1)[1]++; else r.push([x, 1]); return r; };
  assert.equal(boca(.1), 'animado'); assert.equal(boca(2.5), 'neutro'); assert.ok(quadros(1, 2).includes('oh'));
  const fala = corridas(quadros(0, 2)); assert.ok(fala.every(([, n]) => n >= 2 && n <= 6), JSON.stringify(fala)); // 2 quadros ou mais; parada no máximo 6
  assert.deepEqual(new Set(quadros(0, 1)), new Set(['animado', 'neutro'])); // fecha com frequência
  p = aplicar(p, 'expressao', { t: 0, expressao: 'bravo' }, { personagens: pers }); assert.equal(boca(.1), 'preocupado'); assert.equal(boca(2.5), 'bravo');
  for (const [n, x] of Object.entries({ geral: Pr.fala, ...Object.fromEntries(Object.entries(Pr.expressoes).map(([k, e]) => [k, e.fala || {}])) })) for (const b of Object.values(x)) assert.ok(b === 'fechada' || Pr.boca[b], n + ': ' + b);
});
