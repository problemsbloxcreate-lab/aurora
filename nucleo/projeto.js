// FORMATO DO PROJETO (explicado em docs/FORMATO.md). Sem tela: roda no navegador e no Node.
export const VERSAO = 4;
const FAIXAS = ['voz', 'musica', 'efeitos'];
export const novoMixer = () => Object.fromEntries(FAIXAS.map(f => [f, { db: 0, mudo: false, solo: false }]));
export const id = (p = 'x') => p + Math.random().toString(36).slice(2, 9);
export const copia = o => JSON.parse(JSON.stringify(o));

export function novoProjeto({ nome = 'Sem nome', autor = 'Sem nome', largura = 1080, altura = 1920, fps = 30, personagem = 'problems' } = {}) {
  const agora = Date.now();
  return {
    formato: 'projeto-pngtuber', versao: VERSAO, id: id('p'), nome, largura, altura, fps,
    criadoPor: autor, criadoEm: agora, mudadoPor: autor, mudadoEm: agora, versaoBase: 0,
    opcoes: { quique: true, piscar: false, /* PNGTuber normalmente não pisca (dona, 07/12/2026); dá para ligar */ respirar: true, bocaFala: false, legendas: true, abaixaMusica: false },
    fundo: { cor1: '#f2b05e', cor2: '#d9713c' },
    elenco: [{ id: 'e1', personagem, vista: 'frente', x: 540, y: 2080, escala: 1.05 }],
    mixer: novoMixer(),
    audios: [], poses: [], expressoes: [], bocas: [], camera: [], legendas: [], palavras: [],
  };
}

const num = v => typeof v === 'number' && Number.isFinite(v);
const LISTAS = { audios: ['inicio', 'duracao', 'corte', 'tam'], poses: ['t'], expressoes: ['t'], bocas: ['t'], camera: ['t', 'zoom'], legendas: ['t', 'fim'], palavras: ['t', 'fim'] };

/** Traz um projeto antigo para a versão de hoje (numa cópia). */
export function converter(p) {
  if (p?.formato !== 'projeto-pngtuber' || !(p.versao < VERSAO)) return p;
  let n = copia(p);
  if (n.versao < 2) n = { ...n, versao: 2, expressoes: n.expressoes || [], opcoes: { ...n.opcoes, bocaFala: false } }; // v2: boca parada na expressão da cena
  if (n.versao < 3) n = { ...n, versao: 3, palavras: [], opcoes: { ...n.opcoes, legendas: true } }; // v3: transcrição palavra por palavra
  if (n.versao < 4) n = { ...n, versao: 4, mixer: novoMixer(), opcoes: { ...n.opcoes, abaixaMusica: false }, audios: n.audios.map(a => ({ ...a, faixa: 'voz', corte: 0, tam: a.duracao, db: 0 })) }; // v4: música, efeitos e o painel Áudio total
  return n;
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
  (p.audios || []).forEach((x, i) => { if (!FAIXAS.includes(x.faixa)) e.push(`audios[${i}]: faixa desconhecida`); if (!num(x.db)) e.push(`audios[${i}].db inválido`); if (x.corte + x.duracao > x.tam + 1e-3) e.push(`audios[${i}] passa do fim do arquivo`); });
  for (const f of FAIXAS) if (!p.mixer?.[f] || !num(p.mixer[f].db)) e.push(`falta o volume da faixa ${f}`);
  (p.camera || []).forEach((x, i) => { if (!(x.zoom > 0)) e.push(`camera[${i}].zoom inválido`); });
  (p.legendas || []).forEach((x, i) => { if (x.fim <= x.t) e.push(`legendas[${i}] termina antes de começar`); });
  (p.palavras || []).forEach((x, i) => { if (x.fim < x.t) e.push(`palavras[${i}] termina antes de começar`); if (typeof x.texto !== 'string') e.push(`palavras[${i}] sem texto`); });
  return e;
}

export function duracao(p) {
  let d = 0;
  // a música não alonga o vídeo (ela corta no fim da fala); só manda quando não há outro som
  const sons = p.audios.some(a => a.faixa !== 'musica') ? p.audios.filter(a => a.faixa !== 'musica') : p.audios;
  for (const a of sons) d = Math.max(d, a.inicio + a.duracao);
  for (const l of p.legendas) d = Math.max(d, l.fim);
  for (const x of [...p.poses, ...p.expressoes]) d = Math.max(d, x.t + .5);
  return d || 3;
}
