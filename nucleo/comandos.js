// COMANDOS: a única forma de mudar um projeto. A tela, a IA (ferramentas/ia.mjs) e os testes usam estes mesmos comandos.
import { conferir, copia, id } from './projeto.js';
import * as Voz from './voz.js';
const ordena = l => l.sort((a, b) => a.t - b.t);
const acha = (p, lista, i) => { const x = p[lista].find(y => y.id === i); if (!x) throw Error(`não achei ${i} em ${lista}`); return x; };
const tira = (p, lista, i) => { acha(p, lista, i); p[lista] = p[lista].filter(x => x.id !== i); };
const dono = (p, x) => x.quem ?? p.elenco[0].id;
const primeiro = p => p.elenco[0].id;
const confereRosto = (p, quem, a, ctx) => {
  const P = ctx?.personagens?.[acha(p, 'elenco', quem).personagem]; if (!P) return;
  if (a.pose && !Object.hasOwn(P.poses, a.pose)) throw Error(`pose desconhecida: ${a.pose}`);
  if (a.expressao && !Object.hasOwn(P.expressoes || {}, a.expressao)) throw Error(`expressão desconhecida: ${a.expressao}`);
  if (a.olhos && !Object.hasOwn(P.olhos, a.olhos)) throw Error(`olhos desconhecidos: ${a.olhos}`);
};

export const COMANDOS = {
  renomear: { ajuda: 'nome', faz(p, { nome }) { p.nome = String(nome ?? '').trim().slice(0, 120) || 'Sem nome'; } },
  opcao: { ajuda: 'chave (quique, piscar, respirar, bocaFala = boca mexe com a voz, legendas, abaixaMusica = música abaixa na fala), valor', faz(p, { chave, valor }) { if (!Object.hasOwn(p.opcoes, chave)) throw Error('opção desconhecida'); p.opcoes[chave] = !!valor; } },
  fundo: { ajuda: 'cor1, cor2', faz(p, a) { for (const k of ['cor1', 'cor2']) if (a[k]) { if (!/^#[0-9a-f]{6}$/i.test(a[k])) throw Error('cor inválida'); p.fundo[k] = a[k]; } } },
  personagem: { ajuda: 'quem?, personagem?, x?, y?, escala?', faz(p, { quem = primeiro(p), ...a }, ctx) { const e = acha(p, 'elenco', quem); for (const k of ['x', 'y', 'escala']) if (a[k] != null) e[k] = +a[k]; if (a.personagem) { if (ctx?.personagens && !Object.hasOwn(ctx.personagens, a.personagem)) throw Error('personagem desconhecido'); e.personagem = a.personagem; } } },

  audio: { ajuda: 'arquivo, nome?, duracao (do arquivo), inicio?, faixa? (voz, musica, efeitos), db?, entrada? (s), ate? (corta o trecho), quem?', faz(p, a) {
    const faixa = a.faixa || 'voz', tam = +a.duracao;
    if (!p.midia.some(m => m.arquivo === a.arquivo)) p.midia.push({ id: id('m'), arquivo: a.arquivo, nome: a.nome || 'Áudio', tipo: 'audio', duracao: +tam });
    p.audios.push({ id: id('a'), arquivo: a.arquivo, nome: a.nome || { voz: 'Voz', musica: 'Música', efeitos: 'Efeito' }[faixa], faixa, inicio: Math.max(0, +(a.inicio || 0)), corte: 0, duracao: a.ate > 0 ? Math.min(tam, +a.ate) : tam, tam, db: +(a.db || 0), ...(a.entrada ? { entrada: +a.entrada } : {}), ...(faixa === 'voz' ? { quem: a.quem || primeiro(p) } : {}) });
  } },
  // aparar mexe só no trecho tocado, nunca no arquivo
  mudarAudio: { ajuda: 'id, inicio?, corte? (s pulados do começo do arquivo), duracao?, db?, entrada?, nome?', faz(p, { id: i, ...a }) {
    const x = acha(p, 'audios', i);
    if (a.inicio != null) x.inicio = Math.max(0, +a.inicio);
    if (a.corte != null) x.corte = Math.min(Math.max(0, +a.corte), x.tam - .05);
    if (a.duracao != null) x.duracao = +a.duracao;
    x.duracao = +Math.max(.05, Math.min(x.duracao, x.tam - x.corte)).toFixed(4);
    if (a.db != null) x.db = Math.max(-60, Math.min(24, +a.db));
    if (a.entrada != null) { if (+a.entrada > 0) x.entrada = Math.min(+a.entrada, 10); else delete x.entrada; }
    if (a.nome) x.nome = String(a.nome).slice(0, 120);
  } },
  mixer: { ajuda: 'faixa (voz, musica, efeitos), db?, mudo?, solo?', faz(p, { faixa, ...a }) {
    const m = p.mixer[faixa]; if (!m) throw Error('faixa desconhecida');
    if (a.db != null) m.db = Math.max(-60, Math.min(12, +a.db)); for (const k of ['mudo', 'solo']) if (a[k] != null) m[k] = !!a[k];
  } },
  tirarAudio: { ajuda: 'id', faz(p, a) { tira(p, 'audios', a.id); } },

  // MÍDIA: a biblioteca do projeto (aba Mídia). O arquivo fica guardado pelo conteúdo; aqui só o nome e o tipo.
  midia: { ajuda: 'arquivo, nome?, tipo (imagem, video, audio), duracao? (vídeo e áudio), w?, h?', faz(p, a) {
    if (p.midia.some(m => m.arquivo === a.arquivo)) return; // o mesmo arquivo não entra duas vezes
    p.midia.push({ id: id('m'), arquivo: String(a.arquivo), nome: String(a.nome || 'Sem nome').slice(0, 120), tipo: a.tipo, ...(a.duracao > 0 ? { duracao: +(+a.duracao).toFixed(4) } : {}), ...(a.w > 0 ? { w: +a.w, h: +a.h } : {}) });
  } },
  mudarMidia: { ajuda: 'id, nome', faz(p, { id: i, nome }) { acha(p, 'midia', i).nome = String(nome ?? '').trim().slice(0, 120) || 'Sem nome'; } },
  tirarMidia: { ajuda: 'id (tira também os trechos da linha do tempo que usam)', faz(p, { id: i }) { const m = acha(p, 'midia', i); tira(p, 'midia', i); p.imagens = p.imagens.filter(x => x.midia !== i); if (m.tipo === 'audio') p.audios = p.audios.filter(a => a.arquivo !== m.arquivo || a.faixa === 'voz'); } },
  // V4 IMAGENS: imagem ou vídeo da Mídia. escala 1 = cobre o quadro inteiro; frente = na frente do personagem
  imagem: { ajuda: 'midia (id), inicio?, duracao?, x?, y? (centro), escala?, frente?', faz(p, a) {
    const m = acha(p, 'midia', a.midia); if (m.tipo === 'audio') throw Error('áudio vai nas faixas de som');
    const dur = +(a.duracao || (m.tipo === 'video' ? m.duracao : 4) || 4);
    p.imagens.push({ id: id('i'), midia: m.id, inicio: +Math.max(0, +(a.inicio || 0)).toFixed(4), duracao: +dur.toFixed(4), corte: 0, x: +(a.x ?? p.largura / 2), y: +(a.y ?? p.altura / 2), escala: +(a.escala ?? (a.frente ? .5 : 1)), frente: !!a.frente });
    p.imagens.sort((x, y) => x.inicio - y.inicio);
  } },
  mudarImagem: { ajuda: 'id, inicio?, duracao?, corte? (vídeo: s pulados do começo), x?, y?, escala?, frente?', faz(p, { id: i, ...a }) {
    const x = acha(p, 'imagens', i), m = acha(p, 'midia', x.midia);
    for (const k of ['inicio', 'x', 'y']) if (a[k] != null) x[k] = +(+a[k]).toFixed(4);
    if (a.corte != null) x.corte = Math.max(0, +a.corte); if (a.duracao != null) x.duracao = +a.duracao;
    if (m.tipo === 'video' && m.duracao) { x.corte = Math.min(x.corte, m.duracao - .05); x.duracao = Math.min(x.duracao, m.duracao - x.corte); }
    x.inicio = Math.max(0, x.inicio); x.duracao = +Math.max(.05, x.duracao).toFixed(4); x.corte = +x.corte.toFixed(4);
    if (a.escala != null) x.escala = Math.max(.05, Math.min(5, +a.escala)); if (a.frente != null) x.frente = !!a.frente;
    p.imagens.sort((u, v) => u.inicio - v.inicio);
  } },
  tirarImagem: { ajuda: 'id', faz(p, a) { tira(p, 'imagens', a.id); } },
  // DIVIDIR na agulha (botão direito na linha do tempo): o trecho vira dois. Em pose, expressão e câmera, repete o bloco na agulha.
  dividir: { ajuda: 'lista (imagens, audios, legendas, poses, expressoes, camera), id, t', faz(p, { lista, id: i, t }) {
    const x = acha(p, lista, i), n = { ...x, id: id(x.id[0]) };
    if (lista === 'imagens' || lista === 'audios') { const d = t - x.inicio; if (d < .05 || d > x.duracao - .05) throw Error('a agulha precisa estar dentro do trecho'); n.inicio = +t.toFixed(4); n.corte = +(x.corte + d).toFixed(4); n.duracao = +(x.duracao - d).toFixed(4); x.duracao = +d.toFixed(4); if (n.entrada) delete n.entrada; }
    else if (lista === 'legendas') { if (t <= x.t + .05 || t >= x.fim - .05) throw Error('a agulha precisa estar dentro da legenda'); n.t = +t.toFixed(4); x.fim = n.t; }
    else { if (Math.abs(t - x.t) < .02) throw Error('a agulha está no começo do bloco'); n.t = +t.toFixed(4); }
    p[lista].push(n); p[lista].sort((u, v) => (u.t ?? u.inicio) - (v.t ?? v.inicio));
  } },
  duplicar: { ajuda: 'lista (imagens, audios, legendas), id (a cópia entra logo depois)', faz(p, { lista, id: i }) {
    const x = acha(p, lista, i), n = { ...x, id: id(x.id[0]) };
    if (lista === 'legendas') { const d = x.fim - x.t; n.t = x.fim; n.fim = +(x.fim + d).toFixed(4); } else n.inicio = +(x.inicio + x.duracao).toFixed(4);
    if (n.faixa === 'voz') throw Error('a voz não se duplica'); p[lista].push(n); p[lista].sort((u, v) => (u.t ?? u.inicio) - (v.t ?? v.inicio));
  } },

  pose: { ajuda: 't, pose, quem?, olhos?', faz(p, { t, pose, olhos, quem = primeiro(p) }, ctx) {
    confereRosto(p, quem, { pose, olhos }, ctx);
    p.poses = p.poses.filter(x => dono(p, x) !== quem || Math.abs(x.t - t) >= .02); // no mesmo instante, a nova troca a antiga
    p.poses.push({ id: id('s'), quem, t, pose, ...(olhos ? { olhos } : {}) }); ordena(p.poses);
  } },
  mudarPose: { ajuda: 'id, pose?, t?, olhos? (vazio = o da pose)', faz(p, { id: i, ...a }, ctx) {
    const x = acha(p, 'poses', i); confereRosto(p, dono(p, x), a, ctx);
    for (const k of ['pose', 't', 'olhos']) if (a[k] !== undefined) x[k] = a[k];
    if (!x.olhos) delete x.olhos; ordena(p.poses);
  } },
  expressao: { ajuda: 't, expressao, quem? (vale até a próxima)', faz(p, { t, expressao, quem = primeiro(p) }, ctx) {
    confereRosto(p, quem, { expressao }, ctx); p.expressoes = p.expressoes.filter(x => dono(p, x) !== quem || Math.abs(x.t - t) >= .02);
    p.expressoes.push({ id: id('x'), quem, t, expressao }); ordena(p.expressoes);
  } },
  mudarExpressao: { ajuda: 'id, expressao?, t?', faz(p, { id: i, ...a }, ctx) { const x = acha(p, 'expressoes', i); confereRosto(p, dono(p, x), a, ctx); for (const k of ['expressao', 't']) if (a[k] !== undefined) x[k] = a[k]; ordena(p.expressoes); } },
  tirarExpressao: { ajuda: 'id', faz(p, a) { tira(p, 'expressoes', a.id); } },
  tirarPose: { ajuda: 'id', faz(p, a) { tira(p, 'poses', a.id); } },

  corte: { ajuda: 't, zoom, x?, y?', faz(p, { t, zoom, x, y }) {
    p.camera = p.camera.filter(c => Math.abs(c.t - t) > .02);
    p.camera.push({ id: id('c'), t, zoom, ...(x != null ? { x } : {}), ...(y != null ? { y } : {}) }); ordena(p.camera);
  } },
  mudarCorte: { ajuda: 'id, t?, zoom?', faz(p, { id: i, ...a }) { const x = acha(p, 'camera', i); for (const k of ['t', 'zoom']) if (a[k] !== undefined) x[k] = a[k]; ordena(p.camera); } },
  tirarCorte: { ajuda: 'id', faz(p, a) { tira(p, 'camera', a.id); } },

  legenda: { ajuda: 't, fim, texto, quem?', faz(p, { t, fim, texto, quem }) { p.legendas.push({ id: id('l'), t, fim, texto: String(texto), ...(quem ? { quem } : {}) }); ordena(p.legendas); } },
  mudarLegenda: { ajuda: 'id, texto?, t?, fim?', faz(p, { id: i, ...a }) { const x = acha(p, 'legendas', i); for (const k of ['texto', 't', 'fim']) if (a[k] !== undefined) x[k] = a[k]; ordena(p.legendas); } },
  tirarLegenda: { ajuda: 'id', faz(p, a) { tira(p, 'legendas', a.id); } },
  // TRANSCRIÇÃO: as palavras com o tempo de cada uma; a faixa de legendas nasce delas (e é refeita quando o texto muda)
  transcrever: { ajuda: 'palavras [{t, fim, texto}], quem?', faz(p, { palavras, quem = primeiro(p) }) {
    if (!Array.isArray(palavras)) throw Error('faltam as palavras');
    p.palavras = [...p.palavras.filter(w => dono(p, w) !== quem), ...palavras.map(w => ({ id: id('w'), quem, t: +(+w.t).toFixed(4), fim: +Math.max(+w.t, +w.fim).toFixed(4), texto: String(w.texto ?? '').trim() })).filter(w => w.texto)]; ordena(p.palavras);
    refazLegendas(p, quem);
  } },
  mudarPalavra: { ajuda: 'id, texto (vazio = tira a palavra; várias = divide o tempo)', faz(p, { id: i, texto }) {
    const w = acha(p, 'palavras', i), n = String(texto ?? '').trim().split(/\s+/).filter(Boolean);
    if (!n.length) p.palavras = p.palavras.filter(x => x !== w);
    else if (n.length === 1) w.texto = n[0];
    else { const d = (w.fim - w.t) / n.length; p.palavras.splice(p.palavras.indexOf(w), 1, ...n.map((x, k) => ({ ...w, id: k ? id('w') : w.id, texto: x, t: +(w.t + d * k).toFixed(4), fim: +(w.t + d * (k + 1)).toFixed(4) }))); }
    refazLegendas(p, dono(p, w));
  } },

  // LIMPAR A VOZ (dona, 11/12/2026: "dá para ouvir os cliques do mouse"): o trecho da voz vira um pedaço por frase; o que fica entre as
  // frases (clique, respiro, barulho) sai. O arquivo continua inteiro: só muda o que toca (corte e duração).
  limparVoz: { ajuda: 'audio (id), antes? (s de folga antes da fala, 0,03), depois? (s depois, 0,02), junta? (pausa menor que isso fica, 0,25)', faz(p, { audio, antes = .03, depois = .02, junta = .25 }, ctx) {
    const a = acha(p, 'audios', audio), som = ctx?.sons?.[a.arquivo]; if (!som) throw Error('som não carregado');
    const fr = Voz.trechosDeFala(som.amostras, som.taxa), ini = a.corte, fim = a.corte + a.duracao, r4 = v => +v.toFixed(4);
    const juntos = []; for (const [x0, y0] of fr) { const x = Math.max(ini, x0 - antes), y = Math.min(fim, y0 + depois); if (y - x < .05) continue; const u = juntos.at(-1); if (u && x - u[1] < junta) u[1] = y; else juntos.push([x, y]); }
    if (!juntos.length) throw Error('não ouvi voz neste trecho');
    p.audios.splice(p.audios.indexOf(a), 1, ...juntos.map(([x, y], k) => ({ ...a, id: k ? id('a') : a.id, inicio: r4(a.inicio + x - ini), corte: r4(x), duracao: r4(y - x), entrada: .02 })));
  } },
  montarPelaVoz: { ajuda: 'audio (id), semente?, texto? (refaz poses, bocas e cortes, nunca as expressões; precisa do som)', faz(p, { audio, semente = 1, texto }, ctx) {
    const a = acha(p, 'audios', audio), som = ctx?.sons?.[a.arquivo]; if (!som) throw Error('som não carregado');
    const m = Voz.medir(som.amostras, som.taxa), q = a.quem, P = ctx.personagens[acha(p, 'elenco', q).personagem];
    const mom = Voz.momentos(m); if (!mom.length) throw Error('não ouvi voz neste áudio');
    const fim = Voz.frases(m).at(-1).fim, poses = Object.entries(P.poses).map(([id, x]) => ({ id, ...x }));
    const anda = t => +(t + a.inicio).toFixed(4), outros = l => l.filter(x => dono(p, x) !== q), poe = l => l.map(x => ({ id: id('v'), quem: q, ...x, t: anda(x.t) }));
    const cam = Voz.cortes(mom);
    p.poses = ordena([...outros(p.poses), ...poe(Voz.escolherPoses(mom, poses, fim, { semente, calma: P.padrao, camera: cam }))]);
    p.bocas = ordena([...outros(p.bocas), ...poe(Voz.bocas(m))]);
    p.camera = cam.map(x => ({ id: id('c'), ...x, t: x.t ? anda(x.t) : 0 }));
    if (texto) p.legendas = Voz.legendar(texto, m).map(x => ({ id: id('l'), quem: q, texto: x.texto, t: anda(x.t), fim: anda(x.fim) }));
  } },
};

/** Aplica um comando numa CÓPIA e devolve o projeto novo. Se ficar inválido, dá erro e nada muda. */
function refazLegendas(p, quem) { p.legendas = [...p.legendas.filter(x => dono(p, x) !== quem), ...Voz.legendarPalavras(p.palavras.filter(w => dono(p, w) === quem)).map(x => ({ id: id('l'), quem, ...x }))]; ordena(p.legendas); }

export function aplicar(projeto, nome, args = {}, ctx = {}) {
  if (!Object.hasOwn(COMANDOS, nome)) throw Error(`comando desconhecido: ${nome}`);
  const p = copia(projeto); COMANDOS[nome].faz(p, args, ctx);
  p.mudadoEm = Date.now(); if (ctx.autor) p.mudadoPor = ctx.autor;
  const e = conferir(p); if (e.length) throw Error(e.join('; '));
  return p;
}

/** Projeto aberto, com desfazer e refazer. */
export class Sessao {
  constructor(p, ctx = {}) { this.p = p; this.ctx = ctx; this.atras = []; this.frente = []; this.ouvir = new Set(); }
  faz(nome, args) { const n = aplicar(this.p, nome, args, this.ctx); this.atras.push(this.p); if (this.atras.length > 100) this.atras.shift(); this.frente = []; this.p = n; this.avisa(nome); return n; }
  desfaz() { if (!this.atras.length) return false; this.frente.push(this.p); this.p = this.atras.pop(); this.avisa('desfazer'); return true; }
  refaz() { if (!this.frente.length) return false; this.atras.push(this.p); this.p = this.frente.pop(); this.avisa('refazer'); return true; }
  avisa(q) { for (const f of this.ouvir) f(q); }
}
