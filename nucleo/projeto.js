// FORMATO DO PROJETO (explicado em docs/FORMATO.md). Sem tela: roda no navegador e no Node.
export const VERSAO = 2;
export const id = (p = 'x') => p + Math.random().toString(36).slice(2, 9);
export const copia = o => JSON.parse(JSON.stringify(o));

export function novoProjeto({ nome = 'Sem nome', autor = 'Sem nome', largura = 1080, altura = 1920, fps = 30, personagem = 'problems' } = {}) {
  const agora = Date.now();
  return {
    formato: 'projeto-pngtuber', versao: VERSAO, id: id('p'), nome, largura, altura, fps,
    criadoPor: autor, criadoEm: agora, mudadoPor: autor, mudadoEm: agora, versaoBase: 0,
    opcoes: { quique: true, piscar: false, /* PNGTuber normalmente não pisca (dona, 07/12/2026); dá para ligar */ respirar: true, bocaFala: false },
    fundo: { cor1: '#f2b05e', cor2: '#d9713c' },
    elenco: [{ id: 'e1', personagem, vista: 'frente', x: 540, y: 2080, escala: 1.05 }],
    audios: [], poses: [], expressoes: [], bocas: [], camera: [], legendas: [],
  };
}

const num = v => typeof v === 'number' && Number.isFinite(v);
const LISTAS = { audios: ['inicio', 'duracao'], poses: ['t'], expressoes: ['t'], bocas: ['t'], camera: ['t', 'zoom'], legendas: ['t', 'fim'] };

/** Traz um projeto antigo para a versão de hoje (numa cópia). */
export function converter(p) {
  if (p?.formato !== 'projeto-pngtuber' || !(p.versao < 2)) return p;
  return { ...copia(p), versao: 2, expressoes: p.expressoes || [], opcoes: { ...p.opcoes, bocaFala: false } }; // v2: boca parada na expressão da cena
}

/** Devolve a lista de problemas (vazia = projeto bom). Nunca muda o projeto. */
export function conferir(p) {
  const e = [];
  if (p?.formato !== 'projeto-pngtuber') return ['não é um projeto deste programa'];
  if (!(p.versao <= VERSAO)) e.push(`versão ${p.versao} é mais nova que este programa (${VERSAO})`);
  for (const k of ['largura', 'altura', 'fps']) if (!num(p[k]) || p[k] <= 0) e.push(`${k} inválido`);
  if (!p.opcoes || !p.fundo) e.push('faltam opções ou fundo');
  if (!Array.isArray(p.elenco) || !p.elenco.length) e.push('elenco vazio');
  for (const x of p.elenco || []) for (const k of ['x', 'y', 'escala']) if (!num(x[k])) e.push(`elenco ${x.id}: ${k} inválido`);
  const quem = new Set((p.elenco || []).map(x => x.id)), ids = new Set();
  for (const [l, campos] of Object.entries(LISTAS)) {
    if (!Array.isArray(p[l])) { e.push(`falta a lista ${l}`); continue; }
    p[l].forEach((it, i) => {
      for (const c of campos) if (!num(it[c]) || it[c] < 0) e.push(`${l}[${i}].${c} inválido`);
      if (it.quem != null && !quem.has(it.quem)) e.push(`${l}[${i}]: personagem "${it.quem}" não está no elenco`);
      if (it.id) { if (ids.has(it.id)) e.push(`id repetido: ${it.id}`); ids.add(it.id); }
    });
  }
  (p.camera || []).forEach((x, i) => { if (!(x.zoom > 0)) e.push(`camera[${i}].zoom inválido`); });
  (p.legendas || []).forEach((x, i) => { if (x.fim <= x.t) e.push(`legendas[${i}] termina antes de começar`); });
  return e;
}

export function duracao(p) {
  let d = 0;
  for (const a of p.audios) d = Math.max(d, a.inicio + a.duracao);
  for (const l of p.legendas) d = Math.max(d, l.fim);
  for (const x of [...p.poses, ...p.expressoes]) d = Math.max(d, x.t + .5);
  return d || 3;
}
