// ORGANIZA as camadas de um PSD (ou um conjunto de PNGs) num personagem com poses e expressões.
// Primeiro vale o ajuste que alguém fez; depois o nome; por último, o que está escondido ou à mostra.
import { compor, separarFolha } from './compor.js';
export const TIPOS = { fixa: 'Parte fixa', pose: 'Pose inteira', bracoD: 'Braço direito', bracoE: 'Braço esquerdo', olhos: 'Olhos', pupilas: 'Pupilas', sobrancelhas: 'Sobrancelhas', boca: 'Boca', rosto: 'Rosto inteiro', ignorar: 'Não usar' };
export const limpa = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\.(png|webp)$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const slug = s => limpa(s).replace(/ /g, '-') || 'normal';
const bonito = s => { const t = s.replace(/\.(png|webp)$/i, '').replace(/_+/g, ' ').trim(); return t ? t[0].toUpperCase() + t.slice(1) : 'Normal'; };
const NOMES = [ // a ordem importa
  ['ignorar', /^(guia|guias|rascunho|sketch|esboco|referencia|ref|paleta|background|bg|fundo|anotac\w*)\b/],
  ['fixa', /^(rosto|cara|face) (base|forma|shape)\b/],
  ['pupilas', /^(pupilas?|pupils?|iris)\b/], ['sobrancelhas', /^(sobrancelhas?|brows?|eyebrows?)\b/], ['olhos', /^(olhos?|eyes?|olhar)\b/], ['boca', /^(bocas?|mouths?|labios?)\b/],
  ['rosto', /^(rostos?|caras?|expressao|expressoes|faces?|expressions?)\b/],
  ['bracoD', /^(bracos?|arm|arms|maos?|hand) (direit[oa]s?|dir|d|right|r)\b/], ['bracoE', /^(bracos?|arm|arms|maos?|hand) (esquerd[oa]s?|esq|e|left|l)\b/],
  ['bracoD', /^(right|r) (arm|hand)\b/], ['bracoE', /^(left|l) (arm|hand)\b/],
  ['pose', /^(poses?|corpo inteiro)\b/],
];
const FIXAS = /^(corpo|cabeca|cabelo|pernas?|tronco|capa|roupa|camisa|calca|pescoco|cachecol|orelhas?|nariz|chapeu|bone|oculos|body|head|hair|legs?|base|acessorios?)\b/;
const EMOCAO = [
  ['neutra', /^(neutr[oa]|normal|padrao|abert[oa]s?|default|idle|fechada|parad[oa]|solt[oa])$/], ['feliz', /(feliz|alegre|sorris|happy|smile|rindo|risada)/], ['bravo', /(brav|raiva|irritad|angry|furios)/], ['triste', /(triste|bsadb|chateado)/],
  ['susto', /(sust|surpres|assustad|shock|surprise|medo|chocad)/], ['deboche', /(deboch|ironi|smug|malicios)/], ['cansado', /(cansad|sono|tired|tedio)/], ['chorando', /(chor|marejad|lagrima|cry)/], ['envergonhado', /(vergonh|shy|corad)/],
];
const NOME_EMOCAO = { neutra: 'Neutra', feliz: 'Feliz', bravo: 'Com raiva', triste: 'Triste', susto: 'Susto', deboche: 'Deboche', cansado: 'Cansaço', chorando: 'Choro', envergonhado: 'Vergonha' };
const emocao = s => EMOCAO.find(([, r]) => r.test(limpa(s)))?.[0];
const VARIANTE = /^(meio|fechad|abert|mbp|[aeiou]$|grande|pouco|redonda|dentes|esquerda|direita|cima|baixo|acen|aponta|explica|cintura|comemora|solt|parad|um|alto|\d+)/;
const PARTE = /\b(atras|tras|back|fundo)$/;
const tipoPeloNome = n => NOMES.find(([, r]) => r.test(limpa(n)))?.[0];
const semTipo = n => { const l = limpa(n); for (const [, r] of NOMES) if (r.test(l)) { const q = l.match(r)[0].split(' ').length; const resto = n.replace(/\.(png|webp)$/i, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(q).join(' '); return bonito(/^\d+$/.test(resto) ? n : resto); } return bonito(n); };
const MANUAL = /(acen|comemor|feliz|triste|brav|raiva|chor|sust|rindo|alegre|danc)/;
const ORDEM_PNG = ['capa', 'bracoD.tras', 'bracoE.tras', 'pernas', 'corpo', 'pose', 'cabeca', 'rosto', 'olhos', 'sobrancelhas', 'boca'];

/** arvore: {w,h,filhos}. modo 'psd' ou 'png'. ajustes: { caminho: { tipo?, nome? } }. */
export function organizar(arvore, { id, nome, modo = 'psd', ajustes = {}, cor = '#3fb7ff' } = {}) {
  const slots = { olhos: {}, boca: {}, sobrancelhas: {}, rosto: {}, bracoD: {}, bracoE: {}, pose: {} }, pupilas = [], vis = {}, fixas = {}, ordem = [], itens = [], avisos = [...(arvore.avisos || [])], limite = modo === 'psd' ? { w: arvore.w, h: arvore.h } : null;
  const filho = (c, x, i) => `${c}/${x.nome}#${i}`; // o número só desempata nomes iguais
  const marca = l => { const n = {}; return l.map(x => n[x.nome] = (n[x.nome] ?? -1) + 1); };
  const caminhos = (c, l) => { const m = marca(l); return l.map((x, i) => m[i] ? filho(c, x, m[i]) : `${c}/${x.nome}`); };
  const anota = (n, c, o) => itens.push({ caminho: c, nome: n.nome, nivel: c.split('/').length - 2, grupo: n.grupo, visivel: n.visivel, ...o });
  const entra = k => { if (!ordem.includes(k)) ordem.push(k); };
  function variante(tipo, rot, nos, visivel, parte, nome) { // a chave vem do nome do arquivo; mudar o nome mostrado não mexe na pose
    const braco = tipo.startsWith('braco'), im = compor(nos, { forcado: true, limite }); if (!im) { avisos.push(`"${rot}" está vazia e ficou de fora.`); return; }
    let ch = slug(rot); const S = slots[tipo];
    if (braco) { S[ch] ??= { rot }; if (nome) S[ch].rot = nome; if (S[ch][parte]) avisos.push(`"${rot}" aparece duas vezes em ${TIPOS[tipo]}.`); S[ch][parte] = im; entra(tipo + '.' + parte); }
    else { if (S[ch]) { let i = 2; while (S[`${ch}-${i}`]) i++; ch = `${ch}-${i}`; rot += ' ' + i; } S[ch] = { rot: nome || rot, im }; entra(tipo); }
    if (visivel) vis[tipo] ??= ch;
  }
  const temSlot = (n, c) => { if (!n.grupo) return false; const cs = caminhos(c, n.filhos); return n.filhos.some((f, i) => { const t = ajustes[cs[i]]?.tipo || tipoPeloNome(f.nome); return t && t !== 'ignorar' && t !== 'fixa' || temSlot(f, cs[i]); }); };
  function anda(n, c, paiVisivel) {
    const aj = ajustes[c] || {}, visivel = paiVisivel && n.visivel, folhaPng = modo === 'png' && !n.grupo;
    const tipo = aj.tipo || tipoPeloNome(n.nome) || (temSlot(n, c) ? 'dentro' : folhaPng && !FIXAS.test(limpa(n.nome)) ? 'pose' : modo === 'png' && n.grupo && !FIXAS.test(limpa(n.nome)) ? 'dentro' : 'fixa');
    const cs = caminhos(c, n.filhos);
    if (tipo === 'ignorar') return anota(n, c, { tipo });
    if (tipo === 'dentro') { anota(n, c, { tipo: '' }); if (n.mascara?.dados || n.opacidade < 1) avisos.push(`O grupo "${n.nome}" tem máscara ou transparência, que só vale se ele for uma parte inteira.`); n.filhos.forEach((f, i) => anda(f, cs[i], visivel)); return; }
    if (tipo === 'pupilas') { // cada camada é uma pupila solta; o Aurora as move dentro do branco do olho
      anota(n, c, { tipo });
      for (const x of n.grupo ? n.filhos : [n]) { const im = compor([x], { forcado: true, limite }); if (im) pupilas.push(im); }
      if (pupilas.length) entra('pupilas'); return;
    }
    if (tipo === 'fixa') {
      if (!visivel && !aj.tipo) return anota(n, c, { tipo: 'ignorar', escondida: true });
      anota(n, c, { tipo }); const im = compor([n], { forcado: true, limite }); if (!im) return;
      let k = slug(n.nome); while (fixas[k] || slots[k]) k += '-2'; fixas[k] = im; return entra(k);
    }
    const parteDe = x => PARTE.test(limpa(x)) ? 'tras' : 'frente', f = n.filhos;
    if (n.grupo) {
      const conhecidos = f.filter(x => emocao(x.nome) || VARIANTE.test(limpa(x.nome)) || tipoPeloNome(x.nome) === tipo && semTipo(x.nome) !== 'Normal').length;
      const opcoes = tipo === 'pose' || f.length > 0 && (f.some(x => !x.visivel) || conhecidos * 2 >= f.length) && !f.every(x => /^olho (esq|dir)/.test(limpa(x.nome)));
      if (opcoes) {
        anota(n, c, { tipo });
        return f.forEach((x, i) => {
          const a = ajustes[cs[i]] || {}; if (a.tipo && a.tipo !== tipo) return anda(x, cs[i], visivel);
          const rot = tipoPeloNome(x.nome) === tipo ? semTipo(x.nome) : bonito(x.nome); anota(x, cs[i], { tipo, variante: rot });
          const partes = tipo.startsWith('braco') && x.grupo ? x.filhos.filter(y => PARTE.test(limpa(y.nome))) : [];
          if (partes.length) { variante(tipo, rot, partes, visivel && x.visivel, 'tras', a.nome); const fr = x.filhos.filter(y => !partes.includes(y)); if (fr.length) variante(tipo, rot, fr, visivel && x.visivel, 'frente', a.nome); }
          else variante(tipo, rot, [x], visivel && x.visivel, parteDe(n.nome), a.nome);
        });
      }
    }
    const rot = semTipo(n.nome).replace(/\s*(atr[aá]s|tr[aá]s|frente)$/i, '') || 'Normal';
    anota(n, c, { tipo, variante: rot }); variante(tipo, rot, [n], visivel, parteDe(n.nome), aj.nome);
  }
  caminhos('', arvore.filhos).forEach((c, i) => anda(arvore.filhos[i], c, true));
  // a que está à mostra é a de descanso; senão a neutra; senão a primeira
  const base = {}; for (const [t, S] of Object.entries(slots)) { const k = Object.keys(S); if (k.length) base[t] = (modo === 'psd' && vis[t]) || k.find(x => emocao(x) === 'neutra') || k[0]; }
  if (modo === 'png') { // PNG solto não tem ordem: usa a comum, com os braços da frente por último
    const peso = k => { const i = ORDEM_PNG.indexOf(k); return i >= 0 ? i : k.endsWith('.frente') ? 90 : /cabelo|oculos|chapeu|bone/.test(k) ? 50 : /^(tronco|roupa|camisa|calca|base)/.test(k) ? 4 : 5; };
    ordem.sort((a, b) => peso(a) - peso(b));
  }
  // tamanho: a figura de descanso fica com 1337 de altura e os pés em y = 0
  const soltas = modo === 'png' && arvore.tamanhosDiferentes && Object.keys(slots.pose).length; // sem tela comum: cada pose fica centrada, com os pés no chão
  const todos = soltas ? [slots.pose[base.pose].im] : [...Object.values(fixas), ...pupilas]; if (!soltas) for (const [t, S] of Object.entries(slots)) { const x = S[base[t]]; if (x) todos.push(...[x.im, x.tras, x.frente].filter(Boolean)); }
  if (!todos.length) throw Error('Não achei nenhum desenho neste arquivo.');
  const x0 = Math.min(...todos.map(i => i.x)), x1 = Math.max(...todos.map(i => i.x + i.w)), y0 = Math.min(...todos.map(i => i.y)), y1 = Math.max(...todos.map(i => i.y + i.h));
  const k = 1337 / (y1 - y0), cx = fixas.corpo ? fixas.corpo.x + fixas.corpo.w / 2 : (x0 + x1) / 2, imagens = {}; let num = 0;
  const peca = (im, solta) => { const arq = `peca-${++num}.png`; imagens[arq] = { w: im.w, h: im.h, dados: im.dados }; const r = v => +v.toFixed(2); return solta ? { arq, x: r(-im.w * k / 2), y: r(-im.h * k), w: r(im.w * k), h: r(im.h * k) } : { arq, x: r((im.x - cx) * k), y: r((im.y - y1) * k), w: r(im.w * k), h: r(im.h * k) }; };
  if (soltas && Object.keys(fixas).length + Object.keys(slots.olhos).length + Object.keys(slots.boca).length) avisos.push('Os PNGs têm tamanhos diferentes: olhos, boca e partes soltas podem ficar fora do lugar. Exporte todos com a mesma tela.');
  const P = { formato: 'personagem', versao: 1, id, nome, cor, altura: 1337, pescoco: { x: 0, y: -900 }, padrao: '', ordem, giraComCabeca: [], base: {}, pecas: {}, bracoD: {}, bracoE: {}, olhos: {}, sobrancelhas: {}, boca: {}, rosto: {}, corpos: {}, poses: {}, expressoes: {}, nomes: {} };
  for (const [n, im] of Object.entries(fixas)) P.pecas[n] = peca(im);
  if (pupilas.length) P.pupilas = pupilas.map(im => peca(im));
  for (const t of ['olhos', 'boca', 'sobrancelhas', 'rosto']) for (const [n, x] of Object.entries(slots[t])) { P[t][n] = peca(x.im); (P.nomes[t] ??= {})[n] = x.rot; }
  for (const t of ['bracoD', 'bracoE']) for (const [n, x] of Object.entries(slots[t])) { P[t][n] = {}; for (const q of ['tras', 'frente']) if (x[q]) P[t][n][q] = peca(x[q]); (P.nomes[t] ??= {})[n] = x.rot; }
  for (const [n, x] of Object.entries(slots.pose)) P.corpos[n] = peca(x.im, soltas);
  for (const t of ['olhos', 'boca', 'sobrancelhas', 'rosto']) if (base[t]) P.base[t] = base[t];
  // poses
  const passa = p => [p.corpo && P.corpos[p.corpo], ...['bracoD', 'bracoE'].flatMap(b => p[b] ? Object.values(P[b][p[b]] || {}) : [])].filter(Boolean).some(q => q.x < -350 || q.x + q.w > 350);
  const pose = (ch, rot, o, calma) => { let c = ch; for (let i = 2; P.poses[c]; i++) c = ch + '-' + i; const p = { nome: rot, ...o, uso: calma ? 'calma' : MANUAL.test(limpa(rot)) ? 'manual' : 'fala' }; if (passa(p)) p.larga = true; P.poses[c] = p; P.padrao ||= c; };
  const bD = base.bracoD, bE = base.bracoE, d = { ...(bD ? { bracoD: bD } : {}), ...(bE ? { bracoE: bE } : {}) };
  if (base.pose) { const l = Object.keys(slots.pose); for (const n of [base.pose, ...l.filter(x => x !== base.pose)]) pose(n, slots.pose[n].rot, { corpo: n, ...d, lado: n }, n === base.pose); }
  else pose('neutra', 'Neutra', { ...d, lado: '' }, true);
  const c0 = base.pose ? { corpo: base.pose } : {};
  for (const n of Object.keys(slots.bracoD)) if (n !== bD) pose(n + '-direita', slots.bracoD[n].rot + ' (direita)', { ...c0, ...d, bracoD: n, lado: 'D' });
  for (const n of Object.keys(slots.bracoE)) if (n !== bE) pose(n + '-esquerda', slots.bracoE[n].rot + ' (esquerda)', { ...c0, ...d, bracoE: n, lado: 'E' });
  for (const n of Object.keys(slots.bracoD)) if (n !== bD && n !== bE && slots.bracoE[n]) pose(n, slots.bracoD[n].rot + ' (os dois)', { ...c0, bracoD: n, bracoE: n, lado: '2' });
  // expressões: junta olhos, sobrancelhas e boca da mesma emoção; o resto vira uma expressão própria
  if (Object.keys(P.base).length) P.expressoes.neutra = { nome: 'Neutra', ...P.base };
  const usado = new Set();
  for (const t of ['rosto', 'boca', 'olhos', 'sobrancelhas']) for (const [n, x] of Object.entries(slots[t])) {
    const e = emocao(n); if (n === base[t] || e === 'neutra') continue;
    if (!e && t !== 'rosto' && /^(meio|fechad|mbp|[aeiou]$|a-|pouco|grande|redonda|dentes|abert|esquerda|direita|cima|baixo)/.test(n)) continue; // formas de fala e de piscar
    const c = e || n, E = P.expressoes[c] ??= { nome: e ? NOME_EMOCAO[e] : x.rot, ...P.base }; if (!usado.has(c + t)) { E[t] = n; usado.add(c + t); }
  }
  // piscada: precisa de um olho fechado (e, se houver, um meio fechado)
  for (const [n, re] of [['fechado', /^fechad/], ['meio', /^meio/]]) { const c = Object.keys(P.olhos).find(x => re.test(x)); if (c && c !== base.olhos) (P.pisca ??= {})[n] = c; }
  return { personagem: P, imagens, itens, avisos: [...new Set(avisos)] };
}

/** PNGs soltos → a mesma árvore do PSD. lista: [{ caminho: 'pasta/nome.png', w, h, dados }]. Folha de poses é separada sozinha. */
export function arvoreDePngs(lista) {
  const avisos = [], l = lista.flatMap(i => {
    const s = /(folha|sheet|sprites?)/.test(limpa(i.caminho)) || lista.length === 1 ? separarFolha(i) : [];
    if (s.length < 2) return [i];
    avisos.push(`"${i.caminho}" foi separada em ${s.length} poses.`); return s.map((x, n) => ({ ...x, caminho: `Pose ${n + 1}.png` }));
  });
  const raiz = { w: Math.max(...l.map(i => i.w)), h: Math.max(...l.map(i => i.h)), filhos: [], avisos, tamanhosDiferentes: new Set(l.map(i => i.w + 'x' + i.h)).size > 1 };
  for (const i of l.sort((a, b) => a.caminho.localeCompare(b.caminho, 'pt', { numeric: true }))) {
    const ps = i.caminho.split('/'), nome = ps.pop(); let onde = raiz.filhos;
    for (const g of ps) { let n = onde.find(x => x.grupo && x.nome === g); if (!n) onde.push(n = { nome: g, grupo: true, filhos: [], clips: [], visivel: true, opacidade: 1, mistura: 'pass' }); onde = n.filhos; }
    onde.push({ nome, grupo: false, filhos: [], clips: [], visivel: true, opacidade: 1, mistura: 'norm', x: 0, y: 0, w: i.w, h: i.h, dados: i.dados });
  }
  return raiz;
}
