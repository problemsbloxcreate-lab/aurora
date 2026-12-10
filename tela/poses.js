// CAMARIM: lista de personagens e a página de cada um (Poses, Provador, Padrões), importação, camadas, PNGs. Recebe as peças da tela por liga().
import { TIPOS } from '../nucleo/organizar.js';
import { compor } from '../nucleo/compor.js';
import { personagem } from './desenho.js';
import { Guarda } from './guarda.js';
import * as Imp from './importar.js';
import { ic, btIc } from './icones.js';
import { menu } from './menu.js';

let $, el, tenta, aviso, janela, fecha, personagens, obtem, aoMudar, adm = () => false;
export const liga = o => ({ $, el, tenta, aviso, janela, fecha, personagens, obtem, aoMudar, adm } = o);
let aberto = null, escondidos = [], quem = 'problems', poseAtual = '', pv = {}, regs = [], reg = null, vista = 'poses', filtro = 'todas', exPv = '', alvo = null, cam = { z: 1, x: 0, y: 0 };
const semMov = { x: 0, y: 0, escala: 1, sx: 1, sy: 1 };
export function boneco(c, P, e, perto) { const x = c.getContext('2d'), k = c.height / (perto ? 1460 : 1440); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, (perto ? 1420 : 1390) * k); personagem(x, P, { ...semMov, ...e }); }
/** Desenha o personagem com a caixa (em unidades do personagem) ocupando o canvas inteiro. */
export function recorte(c, P, e, cx) { const x = c.getContext('2d'), k = Math.min(c.width / cx.w, c.height / cx.h); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2 - (cx.x + cx.w / 2) * k, c.height / 2 - (cx.y + cx.h / 2) * k); personagem(x, P, { ...semMov, ...e }); }
const uniao = l => { l = l.filter(Boolean); if (!l.length) return null; const x0 = Math.min(...l.map(p => p.x)), y0 = Math.min(...l.map(p => p.y)); return { x: x0, y: y0, w: Math.max(...l.map(p => p.x + p.w)) - x0, h: Math.max(...l.map(p => p.y + p.h)) - y0 }; };
const quadrado = (b, folga = 1.25) => { const m = Math.max(b.w, b.h) * folga; return { x: b.x + b.w / 2 - m / 2, y: b.y + b.h / 2 - m / 2, w: m, h: m }; };
/** Caixa do rosto (olhos e boca de descanso) e caixa dos braços. Servem para as miniaturas. */
export const caixaRosto = P => { const B = { olhos: 'aberto', boca: 'fechada', ...P.base }, r = uniao([P.olhos?.[B.olhos], P.boca?.[B.boca], P.rosto?.[B.rosto]]); return r ? quadrado(r, 1.9) : { x: -250, y: -P.altura, w: 500, h: 500 }; };
const caixaBraco = (P, b) => { const r = uniao(Object.values(P[b] || {}).flatMap(o => Object.values(o))); return r ? quadrado(r, 1.08) : { x: -500, y: -1300, w: 1000, h: 1000 }; };
export function daPose(P, id, expr) { const p = P.poses[id], X = P.expressoes?.[expr] || {}, B = { olhos: 'aberto', boca: 'fechada', ...P.base }, a = k => X[k] || p[k] || B[k] || null; return { pose: id, olhos: a('olhos'), boca: a('boca'), sobrancelhas: a('sobrancelhas'), rosto: a('rosto'), giro: p.giro || 0 }; }
const LADO = { E: ['bracoE', 'Gesto no braço da esquerda'], D: ['bracoD', 'Gesto no braço da direita'], 2: ['dois', 'Os dois braços'] };
export const cartaoPose = (P, id, i, on, clica, noMenu) => {
  const c = el('canvas', { width: 280, height: 320 }), p = P.poses[id]; boneco(c, P, daPose(P, id));
  const lado = LADO[p.lado]; const ld = lado ? el('span', { className: 'lado', title: lado[1] }, ic(lado[0])) : null;
  return el('button', { className: 'po' + (on ? ' on' : ''), onclick: clica, oncontextmenu: noMenu, title: p.nome + (i < 9 ? ` (tecla ${i + 1})` : '') }, c, el('span', { textContent: p.nome }), i < 9 ? el('i', { className: 'tec', textContent: i + 1 }) : null, ld, p.minha ? el('i', { className: 'meu', title: 'Pose salva por você' }, ic('estrela', 14)) : null);
};
/** Miniaturas clicáveis de um tipo (olhos, boca, bracoE, bracoD, expressao). */
export function miniaturas(P, tipo, atual, clica, base = {}) {
  const ks = tipo === 'expressao' ? Object.keys(P.expressoes || {}) : Object.keys(P[tipo] || {}); if (!ks.length) return null;
  const braco = tipo.startsWith('braco'), cx = braco ? caixaBraco(P, tipo) : caixaRosto(P), B = { olhos: 'aberto', boca: 'fechada', ...P.base };
  const pose = Object.keys(P.poses).find(k => !P.poses[k].lado) || P.padrao;
  return el('div', { className: 'faces' }, ...ks.map(k => {
    const c = el('canvas', { width: braco ? 150 : 120, height: braco ? 150 : 120 }), e = { pose, olhos: B.olhos, boca: B.boca, sobrancelhas: B.sobrancelhas, rosto: B.rosto, ...base };
    if (tipo === 'expressao') Object.assign(e, { olhos: B.olhos, boca: B.boca }, Object.fromEntries(Object.entries(P.expressoes[k]).filter(([q]) => q !== 'nome'))); else e[tipo] = k;
    if (braco) { const o = tipo === 'bracoE' ? 'bracoD' : 'bracoE'; e[o] = base[o] && P[o][base[o]] ? base[o] : P.poses[pose]?.[o]; }
    recorte(c, P, e, cx); const nome = tipo === 'expressao' ? P.expressoes[k].nome : rotulo(P, tipo, k);
    return el('button', { className: 'fc' + (k === atual ? ' on' : ''), title: nome, onclick: () => clica(k) }, c, el('span', { textContent: nome }));
  }));
}
const ROT = { um: 'Conta um', mbp: 'M, B, P', explica: 'Explica', alto: 'Para cima', pouco: 'Pouco aberta', dentes: 'Dentes', sorrisao: 'Sorrisão', canto: 'Sorriso de canto', meio: 'Meio fechado' };
export const rotulo = (P, t, k) => P.nomes?.[t]?.[k] || ROT[k] || k[0].toUpperCase() + k.slice(1);
const baixar = (blob, nome) => { const u = URL.createObjectURL(blob); el('a', { href: u, download: nome }).click(); setTimeout(() => URL.revokeObjectURL(u), 60e3); };
/** Junta as poses salvas pela pessoa (camarim de testes) às poses do personagem. */
export async function comMinhas(P) { const m = await Guarda.minhasPoses(P.id); for (const [k, p] of Object.entries(m)) P.poses[k] = { ...p, minha: true }; aplicaPadroes(P, await Guarda.padroes(P.id) || {}); return P; }
/** Os padrões que o ADM escolheu no Camarim (nome, cor da legenda, pose de descanso) por cima do desenho. P.original guarda o de antes. */
export function aplicaPadroes(P, pd) { if (!P.original) Object.defineProperty(P, 'original', { value: { nome: P.nome, legenda: P.legenda, padrao: P.padrao } }); const o = P.original;
  P.nome = pd.nome || o.nome; P.legenda = pd.legenda || o.legenda; P.padrao = pd.padrao && P.poses[pd.padrao] ? pd.padrao : o.padrao; }
const TIT_G = (icone, txt) => el('div', { className: 'tit-g' }, ic(icone), txt);
const filtrar = (P, f) => Object.keys(P.poses).filter(id => { const p = P.poses[id]; return f === 'todas' || (f === 'minhas' ? p.minha : f === 'dois' ? p.lado === '2' || !p.lado : p.lado === f); });

/** Abre o Camarim já neste personagem. */
export const escolher = async id => { quem = aberto = id; poseAtual = ''; pv = {}; exPv = ''; vista = 'poses'; };
/** Abre a pose no Provador (botão direito no editor). */
export const testar = async (id, pose) => { const P = personagens[id]; quem = aberto = id; poseAtual = pose; exPv = ''; vista = 'provador'; const p = P.poses[pose]; pv = { bracoE: p.bracoE, bracoD: p.bracoD, ...daPose(P, pose) }; };
const apagaMinha = (P, id) => tenta(async () => { const m = await Guarda.minhasPoses(P.id); delete m[id]; await Guarda.salvarMinhas(P.id, m); delete P.poses[id]; if (poseAtual === id) poseAtual = P.padrao; aoMudar(P.id); await pinta(); aviso('Pose apagada.'); })();
const origem = (P, r) => P.teste ? 'Desenhos só para teste' : r ? (r.modo === 'psd' ? 'Feito do PSD' : 'Feito de PNGs') : 'Oficial da equipe';
const abre = id => tenta(async () => { await escolher(id); await pinta(); });
export async function pinta() {
  regs = await Guarda.personagens(); escondidos = await Guarda.escondidos();
  if (aberto && aberto !== 'problems' && !regs.some(r => r.id === aberto)) aberto = null;
  return aberto ? pintaPagina() : pintaLista();
}
/** A LISTA de personagens (como a lista do Ateliê): só depois de clicar num é que aparecem as poses dele. */
async function pintaLista() {
  const ls = [{ id: 'problems' }, ...regs].filter(r => !escondidos.includes(r.id)), sou = adm();
  const cards = await Promise.all(ls.map(async r => { const Q = personagens[r.id] ??= await obtem(r.id), g = regs.find(x => x.id === r.id), c = el('canvas', { width: 300, height: 300 }); recorte(c, Q, daPose(Q, Q.padrao), caixaRosto(Q));
    return el('button', { className: 'pc-c', onclick: abre(r.id), oncontextmenu: e => menuPers(e, Q, g), title: 'Abrir ' + Q.nome }, el('span', { className: 'pc-th' }, c), el('span', { className: 'pc-in' }, el('b', { textContent: Q.nome }), el('small', { textContent: `${Object.keys(Q.poses).length} poses · ${origem(Q, g)}` }))); }));
  const add = el('button', { className: 'pc-c novo', onclick: e => menuAdd(e) }, el('span', { className: 'pc-th' }, ic('mais', 30)), el('span', { className: 'pc-in' }, el('b', { textContent: 'Adicionar personagem' }), el('small', { textContent: 'PSD, PNGs ou uma pasta' })));
  $('#s-poses').replaceChildren(el('div', { className: 'pc-lista' }, el('div', { className: 'lb-topo' }, el('h1', { textContent: 'Personagens' }), el('div', { className: 'esp' }),
    sou && escondidos.length ? el('button', { className: 'bt', onclick: tenta(async () => { await Guarda.salvarEscondidos([]); await pinta(); aoMudar(); }) }, ic('olho', 16), `Mostrar escondidos (${escondidos.length})`) : null,
    el('button', { className: 'bt p', onclick: e => menuAdd(e) }, ic('mais', 16), 'Adicionar')), el('div', { className: 'pc-gr' }, ...cards, add), el('p', { className: 'fraco', textContent: 'Solte um PSD ou PNGs aqui para adicionar. Botão direito num personagem: mais opções.' })));
}
const menuAdd = e => { const r = e.currentTarget.getBoundingClientRect(); menu({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 }, [{ t: 'PSD ou PNGs…', ic: 'enviar', f: () => escolhe(false) }, { t: 'Uma pasta de PNGs…', ic: 'pasta', f: () => escolhe(false, true) }, '-', { t: 'Boneco de exemplo', ic: 'boneco', f: exemplo }]); };
function menuPers(e, P, g) {
  const sou = adm();
  menu(e, [{ t: 'Abrir', ic: 'abrir', f: abre(P.id) }, { t: 'Abrir no Provador', ic: 'desenho', f: tenta(async () => { await escolher(P.id); vista = 'provador'; await pinta(); }) },
    { t: sou ? 'Padrões…' : 'Padrões (só ADM)', ic: 'ajustes', off: !sou, f: tenta(async () => { await escolher(P.id); vista = 'padroes'; await pinta(); }) }, '-',
    { t: sou ? (g ? 'Apagar' : 'Esconder da lista') : 'Apagar (só ADM)', ic: 'lixo', perigo: true, off: !sou, f: () => apagaPers(P, g) }]);
}
function apagaPers(P, g) {
  if (!adm()) return aviso('Só ADM apaga personagem.', true);
  const nao = el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha });
  if (!g) return janela(`Esconder ${P.nome}?`, [el('p', { textContent: 'O desenho oficial vem com o site, então ele não some de verdade: sai da lista neste computador. "Mostrar escondidos" traz de volta.' })], [nao, el('button', { className: 'bt perigo', textContent: 'Esconder', onclick: tenta(async () => { await Guarda.salvarEscondidos([...escondidos, P.id]); if (aberto === P.id) aberto = null; fecha(); await pinta(); aoMudar(); }) })]);
  janela(`Apagar ${P.nome}?`, [el('p', { textContent: `"${P.nome}" só existe neste computador e não volta.` })], [nao, el('button', { className: 'bt perigo', textContent: 'Apagar', onclick: tenta(async () => {
    const usam = (await Guarda.projetos()).filter(x => x.p.elenco.some(e => e.personagem === g.id)); if (usam.length) throw Error(`Está em uso no projeto "${usam[0].p.nome}".`);
    await Guarda.apagarPersonagem(g.id); await Guarda.salvarPadroes(g.id, null); delete personagens[g.id]; if (aberto === g.id) aberto = null; fecha(); await pinta(); aoMudar(); aviso('Personagem apagado.'); }) })]);
}
/** A PÁGINA do personagem: lateral com Poses, Provador e (ADM) Padrões. */
async function pintaPagina() {
  quem = aberto; reg = regs.find(r => r.id === quem) || null; const P = personagens[quem] ??= await obtem(quem); if (!P.poses[poseAtual]) { poseAtual = P.padrao; pv = {}; }
  if (vista === 'padroes' && !adm()) vista = 'poses';
  const foto = el('canvas', { width: 120, height: 120 }); recorte(foto, P, daPose(P, P.padrao), caixaRosto(P));
  const item = (v, i, t, n) => el('button', { className: 'it' + (vista === v ? ' on' : ''), onclick: () => { vista = v; pinta(); } }, ic(i, 16), el('span', { textContent: t }), n != null ? el('small', { textContent: n }) : null);
  const ferr = [reg && ['camadas', 'Abrir camadas', tenta(camadas)], reg && ['enviar', reg.modo === 'psd' ? 'Atualizar com um PSD novo' : 'Atualizar os PNGs', () => escolhe(true)],
    ['psd', 'Baixar PSD organizado', tenta(async () => { aviso('Montando o PSD…'); baixar(await Imp.psdDoPersonagem(P), P.nome + '.psd'); })],
    ['baixar', 'Baixar as poses em PNG', tenta(async () => { aviso('Preparando os PNGs…'); baixar(await Imp.pngsDasPoses(P, daPose), P.nome + ' - poses.zip'); })], reg && ['mais3', 'Arquivo original e versões', mais]].filter(Boolean);
  $('#s-poses').replaceChildren(el('aside', { className: 'pn cam-l' },
    el('button', { className: 'cam-volta', onclick: () => { aberto = null; pinta(); } }, ic('quadroAnt', 16), 'Personagens'),
    el('div', { className: 'cam-quem', oncontextmenu: e => menuPers(e, P, reg) }, foto, el('b', { textContent: P.nome }), el('small', { textContent: origem(P, reg) })),
    el('nav', { className: 'cam-nav' }, item('poses', 'grade', 'Poses', Object.keys(P.poses).length), item('provador', 'desenho', 'Provador'), adm() ? item('padroes', 'ajustes', 'Padrões') : null),
    el('div', { className: 'esp' }), el('div', { className: 'cam-ferr' }, ...ferr.map(([i, t, f]) => el('button', { className: 'it', onclick: f }, ic(i, 16), el('span', { textContent: t }))))),
  el('div', { className: 'cp cam-corpo', id: 'cam-corpo' }));
  return vista === 'provador' ? pintaTestes(P) : vista === 'padroes' ? pintaPadroes(P) : pintaGrade(P);
}
/** PADRÕES do personagem (só ADM): nome, cor da legenda e pose de descanso. Ficam neste computador até a nuvem do Aurora chegar. */
async function pintaPadroes(P) {
  const o = P.original, nome = el('input', { className: 'campo', value: P.nome, maxLength: 60, ariaLabel: 'Nome do personagem' });
  const cor = el('input', { type: 'color', value: P.legenda?.cor || '#ffffff', ariaLabel: 'Cor da legenda' }), borda = el('input', { type: 'color', value: P.legenda?.contorno || '#000000', ariaLabel: 'Contorno da legenda' });
  const pose = el('select', { className: 'campo', ariaLabel: 'Pose de descanso' }, ...Object.entries(P.poses).map(([k, p]) => el('option', { value: k, textContent: p.nome }))); pose.value = P.padrao;
  const c = el('canvas', { width: 540, height: 640, className: 'cam-pv' }), desenha = () => { boneco(c, P, daPose(P, pose.value), true); const x = c.getContext('2d'), tam = 46; x.setTransform(1, 0, 0, 1, 0, 0); x.font = `800 ${tam}px "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = tam * .24; x.strokeStyle = borda.value; x.strokeText('OI, PESSOAL!', 270, 70); x.fillStyle = cor.value; x.fillText('OI, PESSOAL!', 270, 70); };
  for (const i of [cor, borda, pose]) i.oninput = desenha;
  const linha = (t, x) => el('label', { className: 'li' }, t, x);
  const salva = tenta(async () => { const n = nome.value.trim() || o.nome, pd = {};
    if (n !== o.nome) pd.nome = n; if (cor.value !== '#ffffff' || borda.value !== '#000000') pd.legenda = { cor: cor.value, contorno: borda.value }; if (pose.value !== o.padrao) pd.padrao = pose.value;
    await Guarda.salvarPadroes(P.id, Object.keys(pd).length ? pd : null); aplicaPadroes(P, pd); aoMudar(P.id); await pinta(); aviso('Padrões salvos.'); });
  const volta = tenta(async () => { await Guarda.salvarPadroes(P.id, null); aplicaPadroes(P, {}); aoMudar(P.id); await pinta(); aviso('Voltou ao original.'); });
  $('#cam-corpo').replaceChildren(el('div', { className: 'pd' }, el('div', { className: 'pd-f' }, el('h2', { textContent: 'Padrões' }), el('p', { className: 'fraco', textContent: 'Valem em todos os projetos deste personagem. Ficam neste computador até a nuvem do Aurora chegar.' }),
    el('h3', { textContent: 'Nome' }), nome, el('h3', { textContent: 'Legenda' }), linha('Cor das letras', cor), linha('Contorno', borda), el('h3', { textContent: 'Pose de descanso' }), pose,
    el('div', { className: 'pe' }, el('button', { className: 'bt', textContent: 'Voltar ao original', onclick: volta }), el('button', { className: 'bt p', textContent: 'Salvar', onclick: salva }))), c));
  desenha();
}
function pintaGrade(P) {
  const todas = Object.keys(P.poses), n = filtrar(P, filtro), conta = f => filtrar(P, f).length;
  const filtros = el('div', { className: 'cam-filtro ch' }, ...[['todas', 'Todas', 'grade'], ['dois', 'Dois braços', 'dois'], ['E', 'Braço da esquerda', 'bracoE'], ['D', 'Braço da direita', 'bracoD'], ['minhas', 'Minhas', 'estrela']].filter(([f]) => f === 'todas' || conta(f)).map(([f, t, i]) => el('button', { className: filtro === f ? 'on' : '', onclick: () => { filtro = f; pinta(); } }, ic(i, 14), `${t} · ${conta(f)}`)));
  const grade = el('div', { className: 'ps' }, ...(n.length ? n : todas).map(id => cartaoPose(P, id, todas.indexOf(id), id === poseAtual, () => { poseAtual = id; pinta(); }, e => menu(e, [{ t: 'Ver esta pose', ic: 'olho', f: () => { poseAtual = id; pinta(); } }, { t: 'Abrir no Provador', ic: 'desenho', f: () => { testar(P.id, id); pinta(); } }, P.poses[id].minha ? '-' : null, P.poses[id].minha ? { t: 'Apagar pose', ic: 'lixo', perigo: true, f: () => apagaMinha(P, id) } : null]))));
  const c = el('canvas', { width: 540, height: 640, className: 'cam-pv' }), p = P.poses[poseAtual]; boneco(c, P, { bracoD: p.bracoD, bracoE: p.bracoE, ...daPose(P, poseAtual, exPv) }, true);
  const lado = el('aside', { className: 'pn d cam-d' }, c, el('b', { textContent: p.nome }),
    el('div', { className: 'ch' }, el('button', { onclick: () => { vista = 'provador'; pv = { bracoE: p.bracoE, bracoD: p.bracoD, ...daPose(P, poseAtual, exPv) }; pinta(); } }, ic('desenho', 15), 'Abrir no Provador'), p.minha ? el('button', { onclick: () => apagaMinha(P, poseAtual) }, ic('lixo', 15), 'Apagar') : null),
    Object.keys(P.expressoes || {}).length > 1 ? TIT_G('rosto', 'Ver com a expressão') : null, miniaturas(P, 'expressao', exPv || (p.olhos || p.boca ? '' : Object.keys(P.expressoes)[0]), k => { exPv = k; pinta(); }, { bracoE: p.bracoE, bracoD: p.bracoD }));
  $('#cam-corpo').replaceChildren(el('div', { className: 'cam-meio' }, el('div', { className: 'ps-cx' }, filtros, grade), lado));
}
function pintaTestes(P) {
  const p0 = P.poses[poseAtual] || P.poses[P.padrao], B = { olhos: 'aberto', boca: 'fechada', ...P.base }, a = { bracoE: p0.bracoE, bracoD: p0.bracoD, olhos: p0.olhos || B.olhos, boca: p0.boca || B.boca, sobrancelhas: B.sobrancelhas, rosto: B.rosto, ...pv };
  const atual = { ...a, pose: poseAtual || P.padrao, giro: 0 }, muda = o => { Object.assign(pv, a, o); pinta(); };
  const col = (b, tit, icone) => el('div', { className: 't-col' + (alvo === b ? ' alvo' : ''), 'data-parte': b }, TIT_G(icone, tit), miniaturas(P, b, a[b], k => muda({ [b]: k }), a) || el('p', { className: 'fraco', textContent: 'Este personagem não tem braço separado.' }));
  const salva = () => { const nome = el('input', { className: 'campo', placeholder: 'Ex.: Pensando', maxLength: 40, ariaLabel: 'Nome da pose' });
    janela('Salvar como pose', [el('p', { textContent: 'A pose fica na lista "Minhas" e no editor. Com olhos e boca diferentes do normal, ela só entra quando alguém escolhe.' }), nome], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Salvar', onclick: tenta(async () => {
      const n = nome.value.trim() || 'Minha pose', m = await Guarda.minhasPoses(P.id), id = 'minha-' + Date.now().toString(36), solto = Object.keys(P.bracoE || {})[0];
      const ladoE = a.bracoE !== (P.poses[P.padrao].bracoE ?? solto), ladoD = a.bracoD !== (P.poses[P.padrao].bracoD ?? solto);
      const pose = { nome: n, bracoE: a.bracoE, bracoD: a.bracoD, uso: 'manual', lado: ladoE && ladoD ? '2' : ladoE ? 'E' : ladoD ? 'D' : '' };
      if (a.olhos !== B.olhos) pose.olhos = a.olhos; if (a.boca !== B.boca) pose.boca = a.boca;
      m[id] = pose; await Guarda.salvarMinhas(P.id, m); P.poses[id] = { ...pose, minha: true }; poseAtual = id; pv = {}; filtro = 'minhas'; vista = 'poses'; fecha(); aoMudar(P.id); await pinta(); aviso(`Pose "${n}" salva.`); }) })]); setTimeout(() => nome.focus(), 50); };
  const exps = Object.entries(P.expressoes || {}), expAt = exps.find(([, x]) => (x.olhos || B.olhos) === a.olhos && (x.boca || B.boca) === a.boca)?.[0];
  $('#cam-corpo').replaceChildren(el('div', { className: 'teste' },
    col('bracoE', 'Braço da esquerda', 'bracoE'),
    el('div', { className: 't-meio' }, viewport(P, atual, a, muda), el('div', { className: 't-acoes' }, el('button', { className: 'bt', onclick: () => { pv = {}; alvo = null; pinta(); } }, ic('desfazer', 16), 'Voltar ao normal'), el('button', { className: 'bt p', onclick: salva }, ic('salvar', 16), 'Salvar como pose'))),
    col('bracoD', 'Braço da direita', 'bracoD'),
    el('div', { className: 't-rosto' },
      el('div', { className: 't-exp' }, TIT_G('rosto', 'Expressão pronta'), el('div', { className: 'ch' }, ...exps.map(([k, x]) => el('button', { className: k === expAt ? 'on' : '', onclick: () => muda({ olhos: x.olhos || B.olhos, boca: x.boca || B.boca, ...(x.sobrancelhas ? { sobrancelhas: x.sobrancelhas } : {}), ...(x.rosto ? { rosto: x.rosto } : {}) }) }, x.nome)))),
      el('div', { className: alvo === 'olhos' ? 'alvo' : '', 'data-parte': 'olhos' }, TIT_G('olhos', 'Olhos'), miniaturas(P, 'olhos', a.olhos, k => muda({ olhos: k }), a) || el('p', { className: 'fraco', textContent: 'Sem olhos separados.' })),
      el('div', { className: alvo === 'boca' ? 'alvo' : '', 'data-parte': 'boca' }, TIT_G('boca', 'Boca'), miniaturas(P, 'boca', a.boca, k => muda({ boca: k }), a) || el('p', { className: 'fraco', textContent: 'Sem boca separada.' })),
      ...(Object.keys(P.sobrancelhas || {}).length > 1 ? [el('div', {}, TIT_G('rosto', 'Sobrancelhas'), miniaturas(P, 'sobrancelhas', a.sobrancelhas, k => muda({ sobrancelhas: k }), a))] : []))));
  document.querySelector('.alvo .fc.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// VIEWPORT do camarim de testes (no jeito de uma game engine): fundo quadriculado, rodinha = zoom no ponto, arrastar o fundo = andar,
// clique numa peça = quadrado de seleção (e a coluna dela acende), botão direito = trocar a peça. Com PSD importado, arrastar a peça escolhida muda o lugar dela.
const PARTES = { bracoE: 'Braço da esquerda', bracoD: 'Braço da direita', olhos: 'Olhos', boca: 'Boca' };
function viewport(P, atual, a, muda) {
  const c = el('canvas', { id: 'pv', ariaLabel: 'Prévia do personagem' }), info = el('span', { className: 'vp-z' }), nome = el('span', { className: 'vp-sel' });
  const caixa = el('div', { className: 'vp', tabIndex: 0 }, c, el('div', { className: 'vp-bar' }, btIc(el, 'menos', 'Afastar', () => zoom(1 / 1.25)), info, btIc(el, 'mais', 'Aproximar', () => zoom(1.25)), btIc(el, 'enquadrar', 'Enquadrar (tecla F)', () => { cam = { z: 1, x: 0, y: 0 }; desenha(); })), nome, el('span', { className: 'vp-dica', textContent: 'Rodinha: zoom · arraste o fundo: andar · clique numa peça: escolher' }));
  let hover = null, mov = null; const dpr = () => devicePixelRatio || 1;
  const base = () => c.clientHeight / (P.altura * 1.18), k = () => base() * cam.z;
  const org = () => [c.clientWidth / 2 + cam.x, c.clientHeight / 2 + cam.y + P.altura * .5 * k()]; // pés do personagem
  const deTela = ev => { const r = c.getBoundingClientRect(), [ox, oy] = org(); return { x: (ev.clientX - r.left - ox) / k(), y: (ev.clientY - r.top - oy) / k() }; };
  const pecasDe = g => g === 'olhos' ? [P.olhos[a.olhos]] : g === 'boca' ? [P.boca[a.boca]] : Object.values(P[g]?.[a[g]] || {});
  const caixaDe = g => uniao(pecasDe(g));
  const grupoNo = u => { for (const n of [...P.ordem].reverse()) { const g = n.split('.')[0]; if (!PARTES[g]) continue; if (pecasDe(g).some(p => p && u.x >= p.x && u.x <= p.x + p.w && u.y >= p.y && u.y <= p.y + p.h)) return g; } return null; };
  function desenha() {
    const d = dpr(), W = c.clientWidth, H = c.clientHeight; if (!W) return; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const x = c.getContext('2d'), K = k(), [ox, oy] = org(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
    x.setTransform(d, 0, 0, d, 0, 0); x.strokeStyle = 'rgba(127,127,127,.35)'; x.lineWidth = 1; x.setLineDash([]); x.beginPath(); x.moveTo(0, oy + .5); x.lineTo(W, oy + .5); x.stroke(); // chão
    x.setTransform(d * K, 0, 0, d * K, d * ox, d * oy); personagem(x, P, { ...semMov, ...atual });
    x.setTransform(d, 0, 0, d, 0, 0);
    const quadro = (g, forte) => { const b = caixaDe(g); if (!b) return; const X = ox + b.x * K, Y = oy + b.y * K, w = b.w * K, h = b.h * K, cor = getComputedStyle(caixa).getPropertyValue('--ac').trim() || '#5cc4ff';
      x.strokeStyle = cor; x.lineWidth = forte ? 1.5 : 1; x.setLineDash(forte ? [6, 4] : [3, 3]); x.globalAlpha = forte ? 1 : .6; x.strokeRect(Math.round(X) + .5, Math.round(Y) + .5, Math.round(w), Math.round(h)); x.globalAlpha = 1; x.setLineDash([]);
      if (forte) { x.fillStyle = cor; for (const [u, v] of [[X, Y], [X + w, Y], [X, Y + h], [X + w, Y + h]]) x.fillRect(Math.round(u) - 3, Math.round(v) - 3, 6, 6);
        x.font = '600 11px system-ui,sans-serif'; const t = PARTES[g], tw = x.measureText(t).width + 12; x.fillRect(Math.round(X), Math.round(Y) - 20, tw, 18); x.fillStyle = '#04223a'; x.fillText(t, Math.round(X) + 6, Math.round(Y) - 7); } };
    if (hover && hover !== alvo) quadro(hover, false); if (alvo) quadro(alvo, true);
    info.textContent = Math.round(cam.z * 100) + '%'; nome.textContent = alvo ? PARTES[alvo] : ''; nome.hidden = !alvo;
  }
  const zoom = (f, cx = c.clientWidth / 2, cy = c.clientHeight / 2) => { const z = Math.max(.25, Math.min(8, cam.z * f)), r = z / cam.z, [ox, oy] = org(); cam.x += (cx - ox) * (1 - r); cam.y += (cy - oy) * (1 - r); cam.z = z; desenha(); };
  c.addEventListener('wheel', e => { e.preventDefault(); const r = c.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  c.onpointermove = e => { if (mov) return; const g = grupoNo(deTela(e)); if (g !== hover) { hover = g; c.style.cursor = g ? (reg && g === alvo ? 'move' : 'pointer') : 'grab'; desenha(); } };
  c.onpointerleave = () => { if (!mov && hover) { hover = null; desenha(); } };
  c.onpointerdown = e => {
    if (e.button === 2) return; const u = deTela(e), g = e.button === 1 ? null : grupoNo(u), x0 = e.clientX, y0 = e.clientY; c.setPointerCapture(e.pointerId);
    if (g && reg && g === alvo) { // mover a peça (só personagem importado)
      const nomes = P.ordem.filter(n => n.split('.')[0] === g), gr = Imp.grupoDe(nomes[0]), l = Imp.pecasDoGrupo(P, gr), ini = l.map(p => [p.x, p.y]); mov = { d: { x: 0, y: 0 } }; c.style.cursor = 'grabbing';
      c.onpointermove = ev => { const v = deTela(ev); mov.d = { x: v.x - u.x, y: v.y - u.y }; l.forEach((p, i) => { p.x = ini[i][0] + mov.d.x; p.y = ini[i][1] + mov.d.y; }); desenha(); };
      c.onpointerup = tenta(async () => { c.onpointermove = c.onpointerup = null; const { d } = mov; mov = null; l.forEach((p, i) => { p.x = ini[i][0]; p.y = ini[i][1]; }); if (Math.hypot(d.x, d.y) < 2) return desenha();
        const novo = await Imp.mover(reg, gr, d.x, d.y); personagens[reg.id] = await Imp.montar(novo); await pinta(); aoMudar(reg.id); aviso('Peça movida. Vale nos projetos que usam este personagem.'); });
      return;
    }
    const cx = cam.x, cy = cam.y; let andou = false; mov = {}; c.style.cursor = 'grabbing';
    c.onpointermove = ev => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 3) andou = true; if (andou) { cam.x = cx + ev.clientX - x0; cam.y = cy + ev.clientY - y0; desenha(); } };
    c.onpointerup = () => { c.onpointermove = null; c.onpointerup = null; mov = null; c.style.cursor = 'grab'; if (andou) return; const v = g || null; if (v !== alvo) { alvo = v; pinta(); } };
  };
  c.oncontextmenu = e => { const g = grupoNo(deTela(e)); if (!g) return menu(e, [{ t: 'Enquadrar', ic: 'enquadrar', tecla: 'F', f: () => { cam = { z: 1, x: 0, y: 0 }; desenha(); } }, { t: 'Voltar ao normal', ic: 'desfazer', f: () => { pv = {}; alvo = null; pinta(); } }]);
    alvo = g; const ks = Object.keys(g === 'olhos' || g === 'boca' ? P[g] : P[g] || {}), p0 = P.poses[atual.pose] || {}, B = { olhos: 'aberto', boca: 'fechada', ...P.base }, normal = g.startsWith('braco') ? p0[g] : p0[g] || B[g];
    menu(e, [...ks.slice(0, 14).map(k => ({ t: rotulo(P, g, k), ic: k === a[g] ? 'check' : null, f: () => muda({ [g]: k }) })), '-', { t: 'Voltar ao normal', ic: 'desfazer', off: a[g] === normal, f: () => muda({ [g]: normal }) }, { t: 'Tirar a seleção', ic: 'x', f: () => { alvo = null; pinta(); } }]); desenha(); };
  caixa.onkeydown = e => { if (e.key === 'f' || e.key === 'F') { e.preventDefault(); e.stopPropagation(); cam = { z: 1, x: 0, y: 0 }; desenha(); } else if (e.key === 'Escape' && alvo) { alvo = null; pinta(); } else if (e.key === '+' || e.key === '=') zoom(1.25); else if (e.key === '-') zoom(1 / 1.25); };
  const ro = new ResizeObserver(() => c.isConnected ? desenha() : ro.disconnect()); ro.observe(c); requestAnimationFrame(desenha);
  return caixa;
}
const exemplo = () => tenta(async () => { const ja = regs.find(r => r.nome === 'Boneco de exemplo'); if (ja) { quem = aberto = ja.id; vista = 'poses'; poseAtual = ''; pv = {}; return pinta(); } aviso('Abrindo o boneco de exemplo…'); const b = await (await fetch(new URL('../personagens/exemplos/boneco.psd', import.meta.url))).blob(); await recebe([new File([b], 'Boneco de exemplo.psd')]); })();
function escolhe(troca, pasta) {
  const i = el('input', { type: 'file', multiple: true, accept: '.psd,.psb,.png,.webp' }); if (pasta) i.webkitdirectory = true;
  i.onchange = () => recebe([...i.files], troca); i.click();
}
export const recebe = (files, troca) => tenta(async () => {
  if (!files.length) return; aviso('Lendo o arquivo…');
  await new Promise(r => setTimeout(r, 30));
  if (troca && reg) {
    const r = await Imp.atualizar(reg, files); personagens[reg.id] = await comMinhas(await Imp.montar(r.novo)); await pinta(); aoMudar(reg.id); relato(r.novo, `Atualizado.${r.entraram ? ` ${r.entraram} pose(s) nova(s).` : ''}${r.sairam.length ? ` Saíram: ${r.sairam.join(', ')}.` : ''}`);
  } else { const r = await Imp.criar(files); personagens[r.id] = await comMinhas(await Imp.montar(r)); quem = aberto = r.id; vista = 'poses'; poseAtual = ''; pv = {}; await pinta(); relato(r, 'Personagem pronto.'); }
})();
function relato(r, txt) {
  const P = r.P, n = o => Object.keys(o).length, partes = [[n(P.poses), 'pose(s)'], [n(P.expressoes), 'expressão(ões)'], [n(P.pecas), 'parte(s) fixa(s)'], [n(P.olhos), 'olho(s)'], [n(P.boca), 'boca(s)']].filter(x => x[0]).map(x => x.join(' ')).join(', ');
  if (!r.avisos.length) return aviso(`${txt} ${partes}.`);
  janela(txt, [el('p', { textContent: partes + '.' }), el('p', { textContent: 'Para conferir:' }), el('ul', { className: 'avisos' }, ...r.avisos.slice(0, 8).map(a => el('li', { textContent: a })), ...(r.avisos.length > 8 ? [el('li', { textContent: `e mais ${r.avisos.length - 8}` })] : []))], [el('button', { className: 'bt', textContent: 'Abrir camadas', onclick: tenta(async () => { fecha(); await camadas(); }) }), el('button', { className: 'bt p', textContent: 'Entendi', onclick: fecha })]);
}
function mais() {
  const nome = el('input', { className: 'campo', value: reg.nome, ariaLabel: 'Nome do personagem', maxLength: 60 });
  const aplica = async r => { personagens[r.id] = await comMinhas(await Imp.montar(r)); await pinta(); aoMudar(r.id); };
  janela('Personagem', [nome, el('div', { className: 'pilha' },
    el('button', { className: 'bt', textContent: reg.modo === 'psd' ? 'Baixar o PSD original' : 'Baixar os PNGs originais', onclick: tenta(async () => { for (const a of reg.arquivos) baixar(await Guarda.arquivo(a.arq), a.caminho.split('/').pop()); }) }),
    el('button', { className: 'bt', textContent: 'Voltar à versão anterior', disabled: !reg.versoes.length, onclick: tenta(async () => { await aplica(await Imp.voltar(reg)); fecha(); aviso('Voltou à versão anterior.'); }) }),
    adm() ? el('button', { className: 'bt perigo', textContent: 'Apagar personagem', onclick: () => { fecha(); apagaPers(personagens[reg.id], reg); } }) : null)],
    [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Salvar nome', onclick: tenta(async () => { const n = nome.value.trim(); if (n) await aplica(await Imp.refaz({ ...reg, nome: n })); fecha(); }) })]);
}
/** O arquivo aberto: camadas, olho de mostrar/esconder e o papel de cada uma. */
async function camadas() {
  const arvore = await Imp.arvoreDe(reg), aj = structuredClone(reg.ajustes), k = Math.min(1, 420 / arvore.w, 560 / arvore.h), c = el('canvas', { width: Math.round(arvore.w * k), height: Math.round(arvore.h * k), className: 'folha' });
  const no = {}; { const cam = (p, l) => { const n = {}; for (const x of l) { const q = n[x.nome] = (n[x.nome] ?? -1) + 1, ch = q ? `${p}/${x.nome}#${q}` : `${p}/${x.nome}`; no[ch] = x; cam(ch, x.filhos); } }; cam('', arvore.filhos); }
  const desenha = () => { const im = compor(arvore.filhos, { limite: arvore }), x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); if (!im) return; const o = new OffscreenCanvas(im.w, im.h); o.getContext('2d').putImageData(new ImageData(im.dados, im.w, im.h), 0, 0); x.drawImage(o, im.x * k, im.y * k, im.w * k, im.h * k); };
  // no PNG todas começam à mostra e se cobririam: mostra só a primeira pose
  if (reg.modo === 'png') { let uma = false; for (const i of reg.itens) if (i.tipo === 'pose' && !i.grupo && no[i.caminho]) { no[i.caminho].visivel = !uma; uma = true; } }
  for (const i of reg.itens) if (i.tipo === 'ignorar' && no[i.caminho]) no[i.caminho].visivel = false; // o que não entra no personagem começa escondido aqui
  const vira = l => { const b = []; for (const i of l) b.length && i.nivel > b[0][0].nivel ? b.at(-1).push(i) : b.push([i]); return b.reverse().flatMap(([a, ...f]) => [a, ...(f.length ? vira(f) : [])]); }; // a da frente em cima, o grupo antes dos filhos
  const linhas = vira(reg.itens).map(i => {
    const n = no[i.caminho], olho = el('input', { type: 'checkbox', checked: n?.visivel, ariaLabel: 'Mostrar ' + i.nome, title: 'Mostrar ou esconder aqui', onchange: e => { n.visivel = e.target.checked; desenha(); } });
    const tipo = el('select', { className: 'campo', ariaLabel: 'Papel de ' + i.nome, onchange: e => { (aj[i.caminho] ??= {}).tipo = e.target.value || undefined; } }, el('option', { value: '', textContent: 'Automático' + (i.tipo ? ` (${TIPOS[i.tipo]})` : '') }), ...Object.entries(TIPOS).map(([v, t]) => el('option', { value: v, textContent: t }))); tipo.value = aj[i.caminho]?.tipo || '';
    const nome = el('input', { className: 'campo', value: aj[i.caminho]?.nome || '', placeholder: i.variante || '', ariaLabel: 'Nome de ' + i.nome, onchange: e => { (aj[i.caminho] ??= {}).nome = e.target.value.trim() || undefined; } }); nome.style.visibility = i.variante ? '' : 'hidden';
    const r = el('div', { className: 'cam' + (i.grupo ? ' gr' : '') }, olho, el('span', { textContent: i.nome, title: i.nome }), tipo, nome); r.style.paddingLeft = i.nivel * 16 + 'px'; return r;
  });
  desenha(); const d = janela('Camadas de ' + reg.nome, [el('div', { className: 'abre-psd' }, c, el('div', { className: 'lista-cam' }, ...linhas))], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Aplicar', onclick: tenta(async () => { const r = await Imp.refaz({ ...reg, ajustes: JSON.parse(JSON.stringify(aj)) }); personagens[r.id] = await comMinhas(await Imp.montar(r)); fecha(); await pinta(); aoMudar(r.id); aviso('Camadas reorganizadas.'); }) })]);
  d.classList.add('larga');
}
