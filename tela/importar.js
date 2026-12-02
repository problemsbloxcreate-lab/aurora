// PERSONAGENS IMPORTADOS (PSD ou PNGs). O arquivo original fica guardado; as peças são refeitas a partir dele.
import { lerPsd } from '../nucleo/psd.js';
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
