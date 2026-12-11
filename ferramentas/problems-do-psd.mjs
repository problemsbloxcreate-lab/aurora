// MONTA o Problems oficial (personagens/problems) a partir do PSD da equipe, sem mudar o desenho.
// Uso: node ferramentas/problems-do-psd.mjs "C:/caminho/problemsNANI.psd"
// O PSD tem esboços escondidos e camadas soltas: aqui só entra o que está pronto.
//  - "bra  pronto/<pose>/e" e "/d": um braço por lado. "e" = o braço da ESQUERDA DA TELA (decisão da dona: braços pelo lado da tela).
//  - "corpo": partes fixas; "b dir" e "b esq" do corpo são o braço solto (o "b dir" fica à esquerda da tela).
//  - "exp pronto/<expressão>": cada expressão vira OLHOS (com sobrancelhas e nariz) e BOCA separados, para misturar.
import fs from 'node:fs';
import { lerPsd } from '../nucleo/psd.js';
import { compor } from '../nucleo/compor.js';
import { png } from './png.mjs';

const arq = process.argv[2]; if (!arq) { console.log('Uso: node ferramentas/problems-do-psd.mjs <arquivo.psd>'); process.exit(1); }
const D = new URL('../personagens/problems/', import.meta.url), A = await lerPsd(fs.readFileSync(arq)), RES = .6; // as peças saem com 60% dos pixels do PSD (nítido no vídeo, leve no site)
const acha = c => { let n = { filhos: A.filhos }; for (const s of c.split('/')) { n = n.filhos.find(x => x.nome === s); if (!n) throw Error('não achei no PSD: ' + c); } return n; };
// só o que está pronto: camada à mostra e com opacidade de verdade (esboço fica com 10% a 47%)
const folhas = (n, forca) => n.grupo ? n.filhos.filter(f => forca || f.visivel && f.opacidade >= .5).flatMap(f => folhas(f)) : n.dados && (forca || n.visivel && n.opacidade >= .5) ? [n] : [];
const deGrupo = c => acha(c).filhos.filter(f => f.visivel && f.opacidade >= .5).flatMap(f => folhas(f));
const junta = l => compor(l.map(x => ({ ...x, visivel: true })), { forcado: true, limite: A });
const corta = (f, ate, desde) => { const d = f.dados.slice(); for (let y = 0; y < f.h; y++) { const Y = f.y + y; if (Y < desde || Y >= ate) for (let x = 0; x < f.w; x++) d[(y * f.w + x) * 4 + 3] = 0; } return { ...f, dados: d }; }; // só as linhas de desde até ate

// ---------- peças ----------
const fixas = { capa: deGrupo('corpo/capaa'), pernas: deGrupo('corpo/perna'), tronco: deGrupo('corpo/tronco'), cachecol: deGrupo('corpo/pescoco'), cabeca: deGrupo('cabeca/cranio') };
const tronco = junta(fixas.tronco), CX = tronco.x + tronco.w / 2; // o meio do corpo: o que passa dele é do outro braço
const BRACOS = [['explica', 'Explica', 'Pasta 5'], ['cintura', 'Mão na cintura', 'cintura'], ['fechados', 'Punhos fechados', 'fechados'], ['queixo', 'Mão no queixo', 'mao no q'], ['juntas', 'Mãos juntas', 'juntas[']];
const FUNDO = { 'cintura.d': true }; // a mão vai para trás do quadril: este braço fica atrás do corpo
const bracos = { E: { solto: { fundo: deGrupo('corpo/b dir') } }, D: { solto: { tras: deGrupo('corpo/b esq') } } };
for (const [k, , pasta] of BRACOS) {
  // as duas pastas na ordem do PSD (de trás para a frente): a camada que muda de braço continua na mesma altura
  const todas = acha(`bra  pronto/${pasta}`).filhos.filter(g => g.grupo && /^[de]$/.test(g.nome)).flatMap(g => folhas(g, false).map(f => [g.nome, f]));
  // camada que o desenho guardou no lado errado (inteira do outro lado do meio) vai para o braço certo
  const E = todas.filter(([g, f]) => g === 'e' ? f.x < CX : f.x + f.w < CX).map(x => x[1]), Dd = todas.filter(([g, f]) => g === 'd' ? f.x + f.w >= CX : f.x >= CX).map(x => x[1]);
  bracos.E[k] = { [FUNDO[k + '.e'] ? 'fundo' : 'frente']: E }; bracos.D[k] = { [FUNDO[k + '.d'] ? 'fundo' : 'frente']: Dd };
}
const NOMES_EXP = { neutro: 'Neutro', animado: 'Animado', bravo: 'Bravo', chocado: 'Chocado', preocupado: 'Preocupado', entediado: 'Entediado', oh: 'Olhos fechados' };
const nariz = f => Math.abs(f.x + f.w / 2 - 1095) < 25 && Math.abs(f.y + f.h / 2 - 606) < 16 && f.w < 90 && f.h < 50;
const rostos = { neutro: { olhos: [...folhas(acha('cabeca/face/olho dir'), true), ...folhas(acha('cabeca/face/oho esq'), true), ...folhas(acha('cabeca/face/nariz'), true)], boca: folhas(acha('cabeca/face/boca'), true) } };
for (const g of acha('exp pronto').filhos) {
  const k = g.nome === 'entendiadfo' ? 'entediado' : g.nome, l = g.filhos.filter(f => f.visivel && f.opacidade >= .5).flatMap(f => folhas(f));
  const ate = Math.max(...l.filter(f => !nariz(f) && f.w < 200 && f.y + f.h / 2 < 545).map(f => f.y + f.h)) + 2; // a linha entre olhos e boca
  rostos[k] = { olhos: l.map(f => nariz(f) ? f : corta(f, ate, -1e9)), boca: l.filter(f => !nariz(f)).map(f => corta(f, 1e9, ate)) };
}

// ---------- unidade do personagem: pés em y = 0, 1337 de altura ----------
const ims = {}; const poe = (n, l) => { const im = junta(l); if (im) ims[n] = im; return im ? n : null; };
for (const [n, l] of Object.entries(fixas)) poe('peca-' + n, l);
for (const L of ['E', 'D']) for (const [k, v] of Object.entries(bracos[L])) for (const [parte, l] of Object.entries(v)) poe(`braco-${L.toLowerCase()}-${k}-${parte}`, l);
for (const [k, v] of Object.entries(rostos)) { poe('olhos-' + k, v.olhos); poe('boca-' + k, v.boca); }
const tudo = Object.values(ims), Y0 = Math.min(...tudo.map(i => i.y)), Y1 = Math.max(...tudo.map(i => i.y + i.h)), K = 1337 / (Y1 - Y0);
function reduz(im) { // média da área (com alfa), para não serrilhar
  const w = Math.max(1, Math.round(im.w * RES)), h = Math.max(1, Math.round(im.h * RES)), d = new Uint8ClampedArray(w * h * 4), s = im.dados;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a0 = Math.floor(x / RES), a1 = Math.max(a0 + 1, Math.floor((x + 1) / RES)), b0 = Math.floor(y / RES), b1 = Math.max(b0 + 1, Math.floor((y + 1) / RES)); let r = 0, g = 0, b = 0, a = 0, n = 0;
    for (let j = b0; j < Math.min(b1, im.h); j++) for (let i = a0; i < Math.min(a1, im.w); i++) { const o = (j * im.w + i) * 4, al = s[o + 3]; r += s[o] * al; g += s[o + 1] * al; b += s[o + 2] * al; a += al; n++; }
    const o = (y * w + x) * 4; if (a) { d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; d[o + 3] = a / n; }
  }
  return { w, h, dados: d };
}
for (const f of fs.readdirSync(D)) if (/\.png$|^personagem\.json$/.test(f)) fs.unlinkSync(new URL(f, D));
const peca = n => { if (!n) return null; const im = ims[n], r = v => +v.toFixed(2); fs.writeFileSync(new URL(n + '.png', D), png(reduz(im))); return { arq: n + '.png', x: r((im.x - CX) * K), y: r((im.y - Y1) * K), w: r(im.w * K), h: r(im.h * K) }; };

const P = {
  formato: 'personagem', versao: 1, id: 'problems', nome: 'Problems', cor: '#3fb7ff', altura: 1337, ladoDaTela: true,
  pescoco: { x: +((1170 - CX) * K).toFixed(2), y: +((700 - Y1) * K).toFixed(2) }, padrao: 'neutra',
  ordem: ['capa', 'pernas', 'bracoE.fundo', 'bracoD.fundo', 'tronco', 'bracoE.tras', 'bracoD.tras', 'cachecol', 'cabeca', 'olhos', 'boca', 'bracoE.frente', 'bracoD.frente'],
  giraComCabeca: ['cabeca', 'olhos', 'boca'], base: { olhos: 'neutro', boca: 'neutro' }, pisca: { fechado: 'oh' },
  pecas: {}, bracoE: {}, bracoD: {}, olhos: {}, sobrancelhas: {}, boca: {}, expressoes: {}, poses: {}, nomes: { olhos: {}, boca: {}, bracoE: {}, bracoD: {} },
};
for (const n of Object.keys(fixas)) P.pecas[n] = peca('peca-' + n);
const NOME_B = Object.fromEntries([['solto', 'Solto'], ...BRACOS.map(([k, n]) => [k, n])]);
for (const L of ['E', 'D']) for (const [k, v] of Object.entries(bracos[L])) { const o = {}; for (const parte of Object.keys(v)) o[parte] = peca(`braco-${L.toLowerCase()}-${k}-${parte}`); P['braco' + L][k] = o; P.nomes['braco' + L][k] = NOME_B[k]; }
for (const k of Object.keys(rostos)) { P.olhos[k] = peca('olhos-' + k); P.boca[k] = peca('boca-' + k); P.nomes.olhos[k] = P.nomes.boca[k] = NOMES_EXP[k]; if (k !== 'oh') P.expressoes[k] = { nome: NOMES_EXP[k], olhos: k, boca: k }; }
P.expressoes.oh = { nome: 'Oh', olhos: 'oh', boca: 'oh' };
// "quase lip sync" (dona, 11/12/2026): o PSD não tem bocas de fala; a voz usa as que existem (som pequeno = a boca fechada da
// expressão, "oh" no som redondo, aberta = animado) e cada emoção forte abre com a boca dela
P.fala = {"pouco": "fechada", "redonda": "oh", "aberta": "animado", "grande": "animado", "dentes": "animado"};
for (const [k, v] of Object.entries({"animado": {"pouco": "oh"}, "entediado": {"aberta": "preocupado", "grande": "preocupado", "dentes": "entediado"}, "preocupado": {"pouco": "oh", "aberta": "preocupado", "grande": "preocupado", "dentes": "preocupado"}, "chocado": {"aberta": "oh", "grande": "oh", "dentes": "oh"}, "bravo": {"pouco": "fechada", "aberta": "preocupado", "grande": "preocupado", "dentes": "bravo"}})) P.expressoes[k].fala = v; // emoção de boca aberta: o som pequeno vira "oh" para a boca mexer
// poses: os dois braços juntos (como no PSD) e cada gesto num braço só, com o outro solto
const larga = p => ['bracoD', 'bracoE'].flatMap(b => Object.values(P[b][p[b]] || {})).some(q => q.x < -350 || q.x + q.w > 350);
const pose = (k, o) => { if (larga(o)) o.larga = true; P.poses[k] = o; };
pose('neutra', { nome: 'Solto', bracoE: 'solto', bracoD: 'solto', uso: 'calma', lado: '' });
for (const [k, n] of BRACOS) pose(k, { nome: n, bracoE: k, bracoD: k, uso: k === 'juntas' ? 'manual' : 'fala', lado: '2' });
const SO_DOIS = { juntas: 'ed', queixo: 'd' }; // mãos juntas com uma mão só perde o sentido; a mão do queixo vem do braço da esquerda (revisão walt-disney, 10/12/2026)
for (const [k, n] of BRACOS) { if (!SO_DOIS[k]?.includes('e')) pose(k + '-e', { nome: n + ' · esquerda', bracoE: k, bracoD: 'solto', uso: 'fala', lado: 'E' }); if (!SO_DOIS[k]?.includes('d')) pose(k + '-d', { nome: n + ' · direita', bracoE: 'solto', bracoD: k, uso: 'fala', lado: 'D' }); }
fs.writeFileSync(new URL('personagem.json', D), JSON.stringify(P, null, 1));
console.log(`peças ${Object.keys(ims).length}, poses ${Object.keys(P.poses).length}, expressões ${Object.keys(P.expressoes).length}, olhos ${Object.keys(P.olhos).length}, bocas ${Object.keys(P.boca).length}`);
