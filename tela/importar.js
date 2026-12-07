// PERSONAGENS IMPORTADOS (PSD ou PNGs). O arquivo original fica guardado; as peças são refeitas a partir dele.
import { lerPsd } from '../nucleo/psd.js';
import { escreverPsd } from '../nucleo/psd-escrever.js';
import { organizar, arvoreDePngs } from '../nucleo/organizar.js';
import { zip } from '../nucleo/zip.js';
import { Guarda, nomePeloConteudo } from './guarda.js';
import { personagem } from './desenho.js';
const ehPsd = n => /\.(psd|psb)$/i.test(n), ehPng = n => /\.(png|webp)$/i.test(n);

async function pixels(blob) {
  const b = await createImageBitmap(blob), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0);
  return { w: b.width, h: b.height, dados: x.getImageData(0, 0, b.width, b.height).data };
}
async function paraPng(im) { const c = new OffscreenCanvas(im.w, im.h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(im.dados), im.w, im.h), 0, 0); return c.convertToBlob({ type: 'image/png' }); }

/** Arquivos escolhidos → guarda os originais e diz o modo. */
export async function guardaOriginais(files) {
  const l = [...files].filter(f => ehPsd(f.name) || ehPng(f.name)); if (!l.length) throw Error('Escolha um PSD ou imagens PNG.');
  const psd = l.filter(f => ehPsd(f.name)); if (psd.length && l.length > 1) throw Error('Escolha um PSD só, ou apenas PNGs.');
  if (l.reduce((s, f) => s + f.size, 0) > 500e6) throw Error('Arquivos grandes demais (mais de 500 MB).');
  const arquivos = []; // a pasta escolhida em cima de tudo não conta no caminho
  for (const f of l) { const arq = await nomePeloConteudo(f, f.name.match(/\.\w+$/)[0].toLowerCase()); await Guarda.porArquivo(arq, f); arquivos.push({ caminho: (f.webkitRelativePath?.split('/').slice(1).join('/') || f.name), arq }); }
  return { modo: psd.length ? 'psd' : 'png', arquivos };
}
export async function arvoreDe(reg) {
  const bl = async a => { const b = await Guarda.arquivo(a.arq); if (!b) throw Error('O arquivo original não está neste computador.'); return b; };
  if (reg.modo === 'psd') return lerPsd(await (await bl(reg.arquivos[0])).arrayBuffer());
  return arvoreDePngs(await Promise.all(reg.arquivos.map(async a => ({ caminho: a.caminho, ...await pixels(await bl(a)) }))));
}
/** Refaz as peças a partir do original. Só guarda se deu tudo certo: erro no meio não estraga o personagem. */
export async function refaz(reg, arvore) {
  const o = organizar(arvore || await arvoreDe(reg), { id: reg.id, nome: reg.nome, modo: reg.modo, ajustes: reg.ajustes }), imagens = {};
  await Promise.all(Object.entries(o.imagens).map(async ([a, im]) => { imagens[a] = await paraPng(im); }));
  aplicaMover(o.personagem, reg.mover);
  const novo = { ...reg, P: o.personagem, imagens, itens: o.itens, avisos: o.avisos, mudadoEm: Date.now() }; await Guarda.salvarPersonagem(novo); return novo;
}
export async function criar(files) {
  const g = await guardaOriginais(files), nome = (g.modo === 'psd' || g.arquivos.length === 1 ? files[0].name.replace(/\.\w+$/, '') : files[0].webkitRelativePath?.split('/')[0] || 'Personagem').replace(/[_-]+/g, ' ').trim().slice(0, 60) || 'Personagem', ja = new Set(['Problems', ...(await Guarda.personagens()).map(r => r.nome)]);
  let unico = nome; for (let i = 2; ja.has(unico); i++) unico = `${nome} ${i}`;
  return refaz({ id: 'u' + Math.random().toString(36).slice(2, 9), nome: unico, ajustes: {}, versoes: [], ...g });
}
/** Arquivo novo no lugar do antigo: os ajustes continuam valendo e a versão antiga fica guardada. */
export async function atualizar(reg, files) {
  const g = await guardaOriginais(files); if (g.modo !== reg.modo) throw Error(reg.modo === 'psd' ? 'Este personagem veio de um PSD. Escolha um PSD.' : 'Este personagem veio de PNGs. Escolha PNGs.');
  const arquivos = g.modo === 'png' ? [...reg.arquivos.filter(a => !g.arquivos.some(n => n.caminho === a.caminho)), ...g.arquivos] : g.arquivos; // PNG: troca os de mesmo nome e soma os novos
  if (JSON.stringify(arquivos) === JSON.stringify(reg.arquivos)) throw Error('Este arquivo é igual ao que já está aqui.');
  const antes = Object.keys(reg.P.poses), novo = await refaz({ ...reg, arquivos, versoes: [{ em: reg.mudadoEm, arquivos: reg.arquivos, ajustes: reg.ajustes }, ...reg.versoes].slice(0, 20) }), dep = Object.keys(novo.P.poses);
  return { novo, entraram: dep.filter(x => !antes.includes(x)).length, sairam: antes.filter(x => !dep.includes(x)).map(x => reg.P.poses[x].nome) };
}
export const voltar = async reg => { const [v, ...resto] = reg.versoes; if (!v) throw Error('Não há versão anterior.'); return refaz({ ...reg, arquivos: v.arquivos, ajustes: v.ajustes, versoes: resto }); };

// MOVER PEÇAS (Camarim): o deslocamento fica guardado por grupo e vale de novo toda vez que o original é relido.
// Grupo: 'pecas.<nome>', 'bracoD', 'bracoE', 'olhos' (leva as pupilas junto), 'pupilas', 'sobrancelhas', 'boca', 'rosto', 'corpos'.
export const grupoDe = nome => nome.startsWith('braco') ? nome.split('.')[0] : ['olhos', 'pupilas', 'sobrancelhas', 'boca', 'rosto'].includes(nome) ? nome : nome === 'pose' ? 'corpos' : 'pecas.' + nome;
export function pecasDoGrupo(P, g) {
  const l = g.startsWith('pecas.') ? [P.pecas[g.slice(6)]] : g === 'pupilas' ? P.pupilas || [] : g.startsWith('braco') ? Object.values(P[g] || {}).flatMap(v => Object.values(v)) : Object.values(P[g] || {});
  return [...l, ...(g === 'olhos' ? P.pupilas || [] : [])].filter(Boolean);
}
export function aplicaMover(P, mover = {}) { for (const [g, d] of Object.entries(mover)) for (const p of pecasDoGrupo(P, g)) { p.x = +(p.x + d.x).toFixed(2); p.y = +(p.y + d.y).toFixed(2); } }
/** Guarda um deslocamento novo e refaz as peças. */
export const mover = (reg, g, dx, dy) => { const m = structuredClone(reg.mover || {}), d = m[g] ??= { x: 0, y: 0 }; d.x = +(d.x + dx).toFixed(2); d.y = +(d.y + dy).toFixed(2); return refaz({ ...reg, mover: m }); };

/** PSD ORGANIZADO do personagem (como está agora, com as peças movidas): um grupo por parte, uma camada por opção. */
export async function psdDoPersonagem(P) {
  const k = Math.max(...Object.values(P.imgs).map(b => b.width)) / Math.max(...[...Object.values(P.pecas), ...(P.pupilas || [])].map(p => p.w), 1) || 1; // pixels por unidade, como no original
  const todas = []; (function ver(o) { if (o && typeof o === 'object') { if (o.arq) todas.push(o); else Object.values(o).forEach(ver); } })({ p: P.pecas, b: [P.bracoD, P.bracoE], o: [P.olhos, P.pupilas, P.sobrancelhas, P.boca, P.rosto, P.corpos] });
  const x0 = Math.min(...todas.map(p => p.x)), y0 = Math.min(...todas.map(p => p.y)), x1 = Math.max(...todas.map(p => p.x + p.w)), y1 = Math.max(...todas.map(p => p.y + p.h)), M = 20;
  const camada = (nome, p, visivel = true) => { const w = Math.max(1, Math.round(p.w * k)), h = Math.max(1, Math.round(p.h * k)), c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(P.imgs[p.arq], 0, 0, w, h); return { nome, x: Math.round((p.x - x0) * k) + M, y: Math.round((p.y - y0) * k) + M, w, h, visivel, dados: x.getImageData(0, 0, w, h).data }; };
  const nomeDe = (t, n) => P.nomes?.[t]?.[n] || n, filhos = [], base = P.poses[P.padrao] || {};
  const TIT = { bracoD: 'Braço direito', bracoE: 'Braço esquerdo', olhos: 'Olhos', pupilas: 'Pupilas', sobrancelhas: 'Sobrancelhas', boca: 'Boca', rosto: 'Rosto', pose: 'Poses' };
  for (const ch of P.ordem) {
    const [t, parte] = ch.split('.');
    if (t === 'pupilas') filhos.push({ nome: 'Pupilas', grupo: true, filhos: (P.pupilas || []).map((p, i) => camada('pupila ' + (i + 1), p)) });
    else if (parte) filhos.push({ nome: TIT[t] + (parte === 'tras' ? ' atrás' : ''), grupo: true, filhos: Object.entries(P[t]).filter(([, v]) => v[parte]).map(([n, v]) => camada(nomeDe(t, n), v[parte], n === base[t])) });
    else if (['olhos', 'sobrancelhas', 'boca', 'rosto'].includes(t)) filhos.push({ nome: TIT[t], grupo: true, filhos: Object.entries(P[t]).map(([n, p]) => camada(nomeDe(t, n), p, n === P.base?.[t])) });
    else if (t === 'pose') filhos.push({ nome: 'Poses', grupo: true, filhos: Object.entries(P.corpos).map(([n, p]) => camada(n, p, n === base.corpo)) });
    else if (P.pecas[t]) filhos.push(camada(t, P.pecas[t]));
  }
  return new Blob([escreverPsd({ w: Math.round((x1 - x0) * k) + 2 * M, h: Math.round((y1 - y0) * k) + 2 * M, filhos })], { type: 'image/vnd.adobe.photoshop' });
}

export async function montar(reg) {
  const P = JSON.parse(JSON.stringify(reg.P)), imgs = {}; await Promise.all(Object.entries(reg.imagens).map(async ([a, b]) => { imgs[a] = await createImageBitmap(b); }));
  Object.defineProperty(P, 'imgs', { value: imgs }); return P;
}
/** Todas as poses e expressões em PNG, na mesma tela (dá para importar de volta). */
export async function pngsDasPoses(P, estadoDaPose) {
  const l = [], limpo = s => s.replace(/[\\/:*?"<>|]+/g, ' ').trim(), usados = new Set();
  const um = async (pasta, nome, e) => { let n = limpo(nome), i = 2; while (usados.has(pasta + n)) n = limpo(nome) + ' ' + i++; usados.add(pasta + n); const c = new OffscreenCanvas(2100, 2340), x = c.getContext('2d'); x.setTransform(1.5, 0, 0, 1.5, 1050, 2250); personagem(x, P, { x: 0, y: 0, escala: 1, sx: 1, sy: 1, ...e }); l.push({ nome: `${pasta}/${n}.png`, dados: new Uint8Array(await (await c.convertToBlob()).arrayBuffer()) }); };
  for (const id of Object.keys(P.poses)) await um('Poses', P.poses[id].nome, estadoDaPose(P, id));
  for (const [k, X] of Object.entries(P.expressoes)) if (k !== 'neutra') await um('Poses com expressão', `${P.poses[P.padrao].nome} ${X.nome}`, estadoDaPose(P, P.padrao, k));
  return zip(l);
}
