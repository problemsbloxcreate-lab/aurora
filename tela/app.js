// LIGA a tela ao miolo. Nenhuma regra de animação mora aqui: tudo passa por nucleo/comandos.js.
import { NOMES } from '../nomes.js';
import { Sessao } from '../nucleo/comandos.js';
import { novoProjeto, duracao, conferir, converter } from '../nucleo/projeto.js';
import { estado } from '../nucleo/estado.js';
import { carregarPersonagem, quadro } from './desenho.js';
import * as Poses from './poses.js';
import { montar as montarImportado } from './importar.js';
import { Guarda, nomePeloConteudo } from './guarda.js';
import { exportar } from './exportar.js';
import { ligarCenarios } from './cenarios.js';
import { transcrever } from './transcrever.js';
import { ligarPlayer } from './player.js';
import { montaMistura, misturaCrua } from './mistura.js';
import * as Som from '../nucleo/som.js';
import { ic, btIc, poeIcones } from './icones.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, at = {}, ...f) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.filter(x => x != null)); return e; };
const AUTOR = 'Neste computador'; // a etapa 3 (nuvem) põe a conta do Estúdio
const VOZ_COR = '#4fa36f', ABAS = ['inicio', 'poses', 'editor', 'cenarios', 'efeitos'], IC_ABA = { inicio: 'projetos', poses: 'camarim', editor: 'editor', cenarios: 'cenarios', efeitos: 'efeitos' };
const personagens = {}, sons = {}, ctxAudio = new AudioContext();
let S = null, aba = 'inicio', t = 0, sel = null, escala = 90, salvar = 0, ultimaMiniatura = null;

// ---------- avisos e janelas ----------
addEventListener('guarda-presa', () => aviso('Feche a outra aba deste programa para continuar.', true));
let fim; function aviso(m, erro) { const a = $('#aviso'); a.textContent = m; a.className = 'on' + (erro ? ' erro' : ''); clearTimeout(fim); fim = setTimeout(() => a.className = '', erro ? 6000 : 2600); }
const tenta = f => async (...a) => { try { return await f(...a); } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); aviso(e.message || String(e), true); } } };
function janela(titulo, corpo, botoes) { const d = $('#janela'); d.classList.remove('larga'); d.replaceChildren(el('h2', { textContent: titulo }), ...corpo, el('div', { className: 'pe' }, ...botoes)); d.showModal(); return d; }
const fecha = () => $('#janela').close();
const tc = v => { const f = S?.p.fps || 30, q = Math.round(v * f), s = Math.floor(q / f); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(q % f).padStart(2, '0')}`; }; // código de tempo mm:ss:quadro, como no Premiere
const vozA = () => S?.p.audios.find(a => a.faixa === 'voz');
const fmtNum = v => v.toFixed(1).replace('.', ',').replace('-', '−'), fmtDb = v => (v > 0 ? '+' : '') + fmtNum(v) + ' dB';
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;

const Cen = ligarCenarios({ $, el, aviso, tenta, janela, fecha });

// ---------- abas ----------
function ir(v) {
  if (['editor'].includes(v) && !S) { aviso('Abra ou crie um projeto primeiro.'); v = 'inicio'; }
  if (v !== 'editor') parar();
  aba = v; $$('main>section').forEach(s => s.classList.toggle('on', s.id === 's-' + v)); $$('#abas button').forEach(b => { b.classList.toggle('on', b.dataset.ir === v); b.setAttribute('aria-current', b.dataset.ir === v); });
  $('#proj').hidden = v === 'inicio' || !S; $('#exportar').hidden = v !== 'editor';
  if (v === 'inicio') pintaLista(); if (v === 'poses') pintaPoses(); if (v === 'cenarios') Cen.abre(); if (v === 'editor') Guarda.personagens().then(l => { listaPers = l.map(r => [r.id, r.nome]); pintaEditor(); });
  if (v === 'editor' && S) tenta(async () => { for (const a of S.p.audios) await carregaSom(a.arquivo); })();
}

// ---------- projetos ----------
async function pintaLista() {
  await salvaJa(); const q = $('#busca').value.trim().toLowerCase(), ord = $('#ordem').value, hora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const l = (await Guarda.projetos()).filter(x => x.p.nome.toLowerCase().includes(q)).sort((a, b) => ord === 'nome' ? a.p.nome.localeCompare(b.p.nome, 'pt') : ord === 'criado' ? a.p.criadoEm - b.p.criadoEm : b.p.mudadoEm - a.p.mudadoEm);
  const tam = async p => { let n = JSON.stringify(p).length; for (const a of p.audios) n += (await Guarda.arquivo(a.arquivo))?.size || 0; return n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' KB'; };
  const cartoes = await Promise.all(l.map(async ({ p, mini }) => {
    const th = el('span', { className: 'th' }, el('em', { textContent: p.largura > p.altura ? '16:9' : '9:16' }), el('span', {}, ic('relogio', 12), mmss(duracao(converter(p))).slice(0, 5))); if (mini) th.style.backgroundImage = `url(${mini})`;
    return el('div', { className: 'cd' }, el('button', { className: 'abre', onclick: tenta(() => abrir(p.id)) }, th, el('div', { className: 'in' }, el('b', { textContent: p.nome }), el('p', {}, el('span', { textContent: p.mudadoPor, title: 'Mudado por ' + p.mudadoPor }), el('em', { textContent: hora(p.mudadoEm) })), el('p', {}, el('span', { textContent: (p.audios.length ? p.audios.length + ' áudio(s)' : 'Sem voz ainda') }), el('em', { textContent: await tam(p) })))),
      el('button', { className: 'x', title: 'Apagar projeto', ariaLabel: 'Apagar ' + p.nome, onclick: () => janela('Apagar este projeto?', [el('p', { textContent: `"${p.nome}" só existe neste computador e não volta.` })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt perigo', textContent: 'Apagar', onclick: tenta(async () => { if (S?.p.id === p.id) S = null; await Guarda.apagar(p.id); fecha(); pintaLista(); }) })]) }, ic('lixo', 16)));
  }));
  $('#lista').replaceChildren(...(cartoes.length ? cartoes : [el('div', { className: 'nada', textContent: q ? 'Nenhum projeto com esse nome.' : 'Nenhum projeto ainda. Comece por um dos botões acima.' })]));
  // personagens à mão: um clique abre no Camarim
  const regs = await Guarda.personagens(), ls = [{ id: 'problems', nome: personagens.problems.nome }, ...regs];
  $('#lb-pers').replaceChildren(...await Promise.all(ls.map(async r => { const P = personagens[r.id] ??= await obtem(r.id), c = el('canvas', { width: 120, height: 120 }); Poses.recorte(c, P, Poses.daPose(P, P.padrao), Poses.caixaRosto(P)); return el('button', { className: 'lp', title: 'Abrir ' + r.nome + ' no Camarim', onclick: tenta(async () => { await Poses.escolher(r.id); ir('poses'); }) }, c, el('span', { textContent: r.nome })); })));
}
async function comeca(p) {
  p = converter(p);
  const ruim = conferir(p); if (ruim.length) throw Error('Projeto com problema: ' + ruim[0]);
  for (const e of p.elenco) personagens[e.personagem] ??= await obtem(e.personagem);
  for (const a of p.audios) await carregaSom(a.arquivo);
  { const k = 960 / Math.max(p.largura, p.altura); $('#palco').width = Math.round(p.largura * k); $('#palco').height = Math.round(p.altura * k); }
  S = new Sessao(p, { personagens, sons, autor: AUTOR }); t = 0; sel = null; S.ouvir.add(q => { if (toca && ['mixer', 'mudarAudio', 'audio', 'tirarAudio', 'opcao'].includes(q)) { const v = t; parar(); t = v; tocar(); } agendaSalvar(); if (sel && !item()) sel = null; pintaEditor(); }); $('#proj-nome').value = p.nome; $('#salvo').textContent = 'Salvo neste computador';
}
const abrir = async id => { await salvaJa(); const r = await Guarda.abrir(id); if (!r) throw Error('projeto não encontrado'); await comeca(r.p); ir('editor'); };
const novo = async (deitado, voz) => { await salvaJa(); const n = (await Guarda.projetos()).length + 1, p = novoProjeto({ nome: (deitado ? 'Vídeo ' : 'Short ') + n, autor: AUTOR, ...(deitado ? { largura: 1920, altura: 1080 } : {}) });
  if (deitado) p.elenco[0] = { ...p.elenco[0], x: 960, y: 1170, escala: .59 }; // o mesmo enquadramento do Short, no quadro deitado
  await comeca(p); await salvaJa(true); ir('editor'); if (voz) $('#arq-voz').click(); };
function agendaSalvar() { $('#salvo').textContent = 'Salvando…'; clearTimeout(salvar); salvar = setTimeout(tenta(() => salvaJa(true)), 500); }
async function salvaJa(forca) { if (!S || !forca && !salvar) return; clearTimeout(salvar); salvar = 0; const c = el('canvas', { width: S.p.largura > S.p.altura ? 320 : 180, height: S.p.largura > S.p.altura ? 180 : 320 }); quadro(c.getContext('2d'), S.p, personagens, estado(S.p, personagens, Math.min(1, duracao(S.p) / 3))); ultimaMiniatura = c.toDataURL('image/jpeg', .8); await Guarda.salvar(S.p, { mini: ultimaMiniatura }); $('#salvo').textContent = 'Salvo neste computador'; }

// ---------- transcrição (painel da esquerda) ----------
let transcrevendo = false, spans = [];
const fazTrans = tenta(async () => {
  if (transcrevendo || !vozA()) return; const a = vozA(), proj = S.p.id; await carregaSom(a.arquivo);
  const fr = el('p', { className: 'est', textContent: 'Começando…' }), barra = el('progress', { max: 1 }); transcrevendo = true;
  $('#e-trans').replaceChildren(fr, barra, el('p', { className: 'fraco', textContent: 'Dá para continuar mexendo no projeto enquanto isso.' }));
  try {
    const ws = await transcrever(sons[a.arquivo].buffer, (f, v) => { fr.textContent = f; if (v == null) barra.removeAttribute('value'); else barra.value = v; });
    if (!ws.length) throw Error('Não ouvi palavras neste áudio.'); if (S?.p.id !== proj) return;
    S.faz('transcrever', { palavras: ws.map(w => ({ ...w, t: w.t + a.inicio, fim: w.fim + a.inicio })), quem: a.quem });
    aviso(`Pronto: ${ws.length} palavras. Clique numa palavra para ir até ela; dois cliques para corrigir.`);
  } finally { transcrevendo = false; pintaEditor(); }
});
function pintaTrans() {
  const box = $('#e-trans'), p = S.p; if (transcrevendo) return; spans = [];
  if (!vozA()) return box.replaceChildren(el('p', { className: 'fraco', textContent: 'Escolha a voz primeiro. A fala aparece aqui, palavra por palavra.' }));
  if (!p.palavras.length) return box.replaceChildren(el('p', { className: 'fraco', textContent: 'O programa ouve a voz e escreve o que foi falado. As legendas saem disso.' }), el('button', { className: 'bt p largo', textContent: 'Transcrever a voz', onclick: fazTrans }));
  const grupos = []; p.palavras.forEach((w, i) => { if (!i || w.t - p.palavras[i - 1].fim > .7) grupos.push([]); grupos.at(-1).push(w); });
  const busca = el('input', { className: 'campo bus-fala', placeholder: 'Buscar na fala…', ariaLabel: 'Buscar na fala', onkeydown: e => { if (e.key !== 'Enter' || !busca.value.trim()) return; const q = busca.value.trim().toLowerCase(), l = p.palavras, i0 = l.findIndex(w => w.t > t + 1e-3), achou = [...l.slice(Math.max(0, i0)), ...l].find(w => w.texto.toLowerCase().includes(q)); if (achou) { parar(); t = achou.t; pintaTempo(); } else aviso('Não achei na fala.'); } });
  const span = w => { const s = el('span', { className: 'pal-w', textContent: w.texto, title: 'Clique: ir até aqui · dois cliques: corrigir' }); s.onclick = () => { parar(); t = w.t; pintaTempo(); }; s.ondblclick = () => corrige(s, w); spans.push([w, s]); return s; };
  box.replaceChildren(busca, ...grupos.map(g => el('div', { className: 'fala' }, el('small', { textContent: tc(g[0].t) }), el('p', {}, ...g.flatMap((w, i) => i ? [' ', span(w)] : [span(w)])))), el('button', { className: 'bt largo', textContent: 'Transcrever de novo', onclick: () => janela('Transcrever de novo?', [el('p', { textContent: 'As correções feitas no texto se perdem. Ctrl+Z volta.' })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Transcrever', onclick: () => { fecha(); fazTrans(); } })]) }));
  marcaPalavra();
}
function corrige(s, w) {
  const i = el('input', { className: 'campo pal-ed', value: w.texto, ariaLabel: 'Corrigir palavra' }); i.style.width = Math.max(4, w.texto.length + 2) + 'ch';
  let feito = false; const salva = tenta(async () => { if (feito) return; feito = true; if (i.value.trim() !== w.texto) S.faz('mudarPalavra', { id: w.id, texto: i.value }); else pintaTrans(); });
  i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); salva(); } else if (e.key === 'Escape') { feito = true; pintaTrans(); } }; i.onblur = salva; s.replaceWith(i); i.focus(); i.select();
}
function marcaPalavra() { let at = null; for (const [w, s] of spans) { const ja = w.t <= t + 1e-6; s.classList.toggle('ja', ja); if (ja) at = s; s.classList.remove('agora'); } if (at) { at.classList.add('agora'); if (toca) at.scrollIntoView({ block: 'nearest' }); } }

// ---------- som ----------
async function carregaSom(nome) {
  if (sons[nome]) return; const b = await Guarda.arquivo(nome); if (!b) throw Error('o áudio deste projeto não está neste computador');
  const buffer = await ctxAudio.decodeAudioData(await b.arrayBuffer()), am = new Float32Array(buffer.length);
  for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 0; i < d.length; i++) am[i] += d[i] / buffer.numberOfChannels; }
  sons[nome] = { buffer, amostras: am, taxa: buffer.sampleRate };
}
async function porVoz(f) {
  if (f.size > 200e6) throw Error('Áudio grande demais (mais de 200 MB).');
  const nome = await nomePeloConteudo(f, (f.name.match(/\.[a-z0-9]{2,4}$/i) || ['.wav'])[0].toLowerCase()); await Guarda.porArquivo(nome, f);
  try { await carregaSom(nome); } catch { throw Error('Não consegui ler este áudio.'); }
  parar(); for (const a of S.p.audios.filter(x => x.faixa === 'voz')) S.faz('tirarAudio', { id: a.id });
  S.faz('audio', { arquivo: nome, nome: f.name, duracao: +sons[nome].buffer.duration.toFixed(4) }); t = 0; S.faz('montarPelaVoz', { audio: vozA().id }); if (S.p.palavras.length) S.faz('transcrever', { palavras: [] }); aviso('Poses e cortes montados pela voz. Agora a transcrição.'); fazTrans();
}
let toca = null;
function tocar() {
  if (toca) return parar(); ctxAudio.resume(); if (t >= duracao(S.p) - .05) t = 0;
  const ini = ctxAudio.currentTime + .05, t0 = t, m = montaMistura(ctxAudio, S.p, sons, mestre, t0, ini);
  toca = { nos: m.fontes, med: Object.fromEntries(Som.FAIXAS.map(f => { const a = ctxAudio.createAnalyser(); a.fftSize = 2048; m.faixas[f].connect(a); return [f, a]; })), faixas: m.faixas }; poeTocar(true); const eu = toca, atraso = ctxAudio.outputLatency || 0;
  const passo = () => { if (toca !== eu) return; t = Math.max(t0, t0 + ctxAudio.currentTime - ini - atraso); if (t >= duracao(S.p)) { t = duracao(S.p); parar(); } pintaTempo(); if (toca === eu) requestAnimationFrame(passo); }; requestAnimationFrame(passo);
}
// ---------- player de tela cheia (só a prévia, como o do YouTube) ----------
const ganho = ctxAudio.createGain(); ganho.connect(ctxAudio.destination);
// a mistura passa por aqui antes do volume do player; os medidores do Áudio total leem deste ponto (o volume do player não muda a medida)
const mestre = ctxAudio.createGain(); mestre.connect(ganho);
const medePico = ctxAudio.createAnalyser(); medePico.fftSize = 2048; mestre.connect(medePico);
const medeK = ctxAudio.createAnalyser(); medeK.fftSize = 32768; { const a = ctxAudio.createBiquadFilter(), b = ctxAudio.createBiquadFilter(); a.type = 'highshelf'; a.frequency.value = 1682; a.gain.value = 4; b.type = 'highpass'; b.frequency.value = 38; b.Q.value = .5; mestre.connect(a).connect(b).connect(medeK); }
const vaiPara = (v, continuar) => { parar(); t = Math.min(duracao(S.p), Math.max(0, v)); pintaTempo(); if (continuar) tocar(); };
const Pl = ligarPlayer({ pal: $('.pal'), canvas: $('#palco'), el, ganho, tam: () => [S?.p.largura || 1080, S?.p.altura || 1920], tocar: () => tocar(), tocando: () => !!toca, tempo: () => t, vai: vaiPara, dur: () => duracao(S.p), fps: () => S.p.fps, repinta: () => pintaTempo() });
function parar() { if (!toca) return; for (const n of toca.nos) try { n.stop(); } catch { } toca = null; poeTocar(false); }
function poeTocar(on) { const b = $('#tocar'); b.replaceChildren(ic(on ? 'pausa' : 'tocar', 16)); b.ariaLabel = on ? 'Parar' : 'Tocar'; }

// ---------- poses ----------
const obtem = async id => { if (id === 'problems') return Poses.comMinhas(await carregarPersonagem(id)); const r = await Guarda.personagem(id); if (!r) throw Error('o personagem deste projeto não está neste computador'); return Poses.comMinhas(await montarImportado(r)); };
Poses.liga({ $, el, tenta, aviso, janela, fecha, personagens, obtem, aoMudar: () => { rapChave = ''; } });
const { cartaoPose, rotulo } = Poses, pintaPoses = tenta(Poses.pinta);

// ---------- música e efeitos (A2 e A3) ----------
const FX = { voz: ['A1', 'Voz', '#4fa36f', 'voz'], musica: ['A2', 'Música', '#4f9ed8', 'musica'], efeitos: ['A3', 'Efeitos', '#e8a54b', 'efeito'] };
const nivelVoz = () => { const v = vozA(), s = v && sons[v.arquivo]; return s ? Som.nivel(s.amostras, s.taxa) + (v.db || 0) : NaN; };
const autoDb = (faixa, arquivo) => Som.volumeAuto(faixa, sons[arquivo], nivelVoz());
async function porSom(f, faixa, inicio) {
  if (!/^audio\//.test(f.type) && !/\.(mp3|wav|ogg|m4a|aac|flac|opus|webm)$/i.test(f.name)) throw Error('Isto não é um áudio: ' + f.name);
  if (f.size > 200e6) throw Error('Áudio grande demais (mais de 200 MB).');
  const nome = await nomePeloConteudo(f, (f.name.match(/\.[a-z0-9]{2,4}$/i) || ['.wav'])[0].toLowerCase()); await Guarda.porArquivo(nome, f);
  try { await carregaSom(nome); } catch { throw Error('Não consegui ler este áudio.'); }
  parar(); const tam = +sons[nome].buffer.duration.toFixed(4), fimV = vozA() ? duracao(S.p) : 0; inicio = +Math.max(0, inicio).toFixed(4);
  S.faz('audio', { arquivo: nome, nome: f.name.replace(/\.[^.]+$/, ''), duracao: tam, faixa, inicio, db: autoDb(faixa, nome), ...(faixa === 'musica' ? { entrada: .5, ...(fimV > inicio + .5 ? { ate: fimV - inicio } : {}) } : {}) });
  sel = { lista: 'audios', id: S.p.audios.at(-1).id }; pintaEditor();
  aviso(faixa === 'musica' ? 'Música posta, 14 dB abaixo da voz. Puxe as pontas para aparar.' : 'Efeito posto na agulha, no volume certo.');
}
let somPara = 'musica'; const escolheSom = fx => { somPara = fx; $('#arq-som').click(); };
function ondaDe(a, w, cor) {
  const c = el('canvas', { width: Math.max(1, Math.min(8000, Math.ceil(w))), height: 36 }), x = c.getContext('2d'), s = sons[a.arquivo]; if (!s) return c;
  const am = s.amostras, de = Math.floor((a.corte || 0) * s.taxa), n = Math.max(1, Math.floor(a.duracao * s.taxa)), q = n / c.width;
  x.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 0; i < c.width; i++) { let m = 0; const o = de + Math.floor(i * q); for (let k = 0; k < q; k += 8) m = Math.max(m, Math.abs(am[o + k] || 0)); m = Math.min(1, m); x.fillRect(i, 20 - m * 14, 1, Math.max(1, m * 28)); }
  return c;
}
function arrastaSom(e, b, a) {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); parar(); const x0 = e.clientX, k = e.target.classList, modo = k.contains('pe-e') ? 'e' : k.contains('pe-d') ? 'd' : 'm'; let dt = 0, moveu = false;
  const lim = v => modo === 'm' ? Math.max(-a.inicio, v) : modo === 'e' ? Math.min(a.duracao - .05, Math.max(-a.corte, -a.inicio, v)) : Math.max(.05 - a.duracao, Math.min(a.tam - a.corte - a.duracao, v));
  const mexe = ev => { if (Math.abs(ev.clientX - x0) > 3) moveu = true; if (!moveu) return; dt = lim((ev.clientX - x0) / escala);
    if (modo !== 'd') b.style.left = px(a.inicio + dt) + 'px'; if (modo !== 'm') b.style.width = Math.max(4, px(a.duracao + (modo === 'e' ? -dt : dt)) - 2) + 'px'; };
  const solta = tenta(async () => { removeEventListener('pointermove', mexe); sel = { lista: 'audios', id: a.id }; $('[data-aba-d=props]').click(); if (!moveu) { t = Math.min(duracao(S.p), a.inicio); return pintaEditor(); }
    dt = lim(+(Math.round(dt * S.p.fps) / S.p.fps).toFixed(4));
    try { S.faz('mudarAudio', modo === 'm' ? { id: a.id, inicio: a.inicio + dt } : modo === 'e' ? { id: a.id, inicio: a.inicio + dt, corte: a.corte + dt, duracao: a.duracao - dt } : { id: a.id, duracao: a.duracao + dt }); } finally { pintaEditor(); } });
  addEventListener('pointermove', mexe); addEventListener('pointerup', solta, { once: true });
}

// ---------- Áudio total (painel da direita): volume de cada faixa, sem som, só ela e os medidores ----------
let mixMed = null, mixT = 0, picoAte = 0; const medidores = {}, buf = new Float32Array(32768);
function pintaAudio() {
  const box = $('#e-audio'); if (box.hidden || !S) return; const p = S.p, a = document.activeElement;
  if (a?.closest?.('#e-audio') && a.type === 'range') return;
  const linha = f => {
    const m = p.mixer[f], [cod, nome] = FX[f], val = el('span', { className: 'mx-db', textContent: fmtDb(m.db) });
    const r = el('input', { type: 'range', min: -30, max: 6, step: .5, value: m.db, ariaLabel: 'Volume da faixa ' + nome, title: 'Dois cliques: volta para 0 dB',
      oninput: e => { val.textContent = fmtDb(+e.target.value); if (toca) toca.faixas[f].gain.value = Som.ganhoFaixa({ mixer: { ...p.mixer, [f]: { ...m, db: +e.target.value } } }, f); },
      onchange: tenta(async e => S.faz('mixer', { faixa: f, db: +e.target.value })), ondblclick: tenta(async () => S.faz('mixer', { faixa: f, db: 0 })) });
    const bt = (k, txt, tit) => el('button', { className: `mx-b ${k}${m[k] ? ' on' : ''}`, textContent: txt, title: tit, ariaLabel: `${tit}: ${nome}`, ariaPressed: String(!!m[k]), onclick: tenta(async () => S.faz('mixer', { faixa: f, [k]: !m[k] })) });
    const nv = el('i', { className: 'mx-nv' }); medidores[f] = nv;
    return el('div', { className: 'mx' }, el('b', { textContent: cod }), el('span', { className: 'mx-n', textContent: nome + (p.audios.some(x => x.faixa === f) ? '' : ' (vazia)') }), bt('mudo', 'M', 'Sem som'), bt('solo', 'S', 'Só esta faixa'), el('div', { className: 'mx-r' }, r, val), el('div', { className: 'mx-m' }, nv));
  };
  box.replaceChildren(
    el('div', { className: 'lu' }, el('div', { className: 'lu-g' }, el('b', { id: 'lu-agora', textContent: '—' }), el('small', { textContent: 'LUFS agora' })), el('div', { className: 'lu-g' }, el('b', { id: 'lu-mix', textContent: '…' }), el('small', { textContent: `LUFS do todo · meta ${fmtNum(Som.META_MISTURA)}` })),
      el('div', { className: 'lu-barra', title: `A linha marca a meta (${fmtNum(Som.META_MISTURA)} LUFS)` }, el('i', { id: 'lu-v' }))),
    el('p', { id: 'lu-dica' }), el('div', { id: 'lu-pk', hidden: true, role: 'alert' }),
    ...Som.FAIXAS.map(linha),
    li('Música abaixa na fala', el('input', { type: 'checkbox', checked: !!p.opcoes.abaixaMusica, onchange: e => S.faz('opcao', { chave: 'abaixaMusica', valor: e.target.checked }) })),
    el('div', { className: 'duas-bt' }, el('button', { className: 'bt', textContent: 'Pôr música', onclick: () => escolheSom('musica') }), el('button', { className: 'bt', textContent: 'Pôr efeito', onclick: () => escolheSom('efeitos') })),
    el('p', { className: 'fraco', textContent: `O vídeo sai em ${fmtNum(Som.META_VIDEO)} LUFS (o volume do YouTube), com pico até ${fmtNum(Som.TETO)} dB. O volume do player da tela cheia é só para ouvir aqui.` }));
  mostraMix(); medeMix(); pintaMedidores();
}
function medeMix() { clearTimeout(mixT); mixT = setTimeout(tenta(async () => {
  if (!S || $('#e-audio').hidden) return; if (!S.p.audios.length) { mixMed = null; return mostraMix(); }
  const chave = JSON.stringify([S.p.audios, S.p.mixer, S.p.opcoes.abaixaMusica, duracao(S.p)]); if (mixMed?.chave === chave) return mostraMix();
  const b = await misturaCrua(S.p, sons, duracao(S.p)), c = [b.getChannelData(0), b.getChannelData(1)]; mixMed = { chave, l: Som.lufs(c, b.sampleRate), pk: Som.pico(c) }; mostraMix();
}), 300); }
function mostraMix() {
  const e = $('#lu-mix'), d = $('#lu-dica'); if (!e) return; const l = mixMed?.l, ok = Number.isFinite(l);
  e.textContent = !S.p.audios.length ? '—' : ok ? fmtNum(l) : '…'; const longe = ok ? l - Som.META_MISTURA : 0; e.className = !ok ? '' : Math.abs(longe) <= 1.5 ? 'ok' : 'longe';
  d.textContent = !S.p.audios.length ? 'Ponha a voz para medir.' : !ok ? '' : Math.abs(longe) <= 1.5 ? 'Dentro da meta.' : longe > 0 ? `${fmtNum(longe)} dB acima da meta: abaixe as faixas.` : `${fmtNum(-longe)} dB abaixo da meta: suba a voz.`;
  pintaMedidores();
}
function pintaMedidores() {
  const lu = $('#lu-agora'); if (!lu || $('#e-audio').hidden) return;
  const pk = an => { const d = buf.subarray(0, an.fftSize); an.getFloatTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i]); if (v > m) m = v; } return Som.linDb(m); };
  const pct = (db, de) => Math.max(0, Math.min(100, (db - de) / -de * 100)), agora = performance.now();
  let l = -Infinity;
  if (toca) {
    for (const f of Som.FAIXAS) if (medidores[f]) { const v = pk(toca.med[f]); medidores[f].style.width = pct(v, -60) + '%'; medidores[f].classList.toggle('alto', v > Som.TETO); }
    medeK.getFloatTimeDomainData(buf); const n = Math.round(.4 * ctxAudio.sampleRate); let s = 0; for (let i = buf.length - n; i < buf.length; i++) s += buf[i] * buf[i];
    l = -.691 + 10 * Math.log10(2 * s / n); if (pk(medePico) > Som.TETO) picoAte = agora + 2000;
  } else for (const f of Som.FAIXAS) if (medidores[f]) medidores[f].style.width = '0';
  lu.textContent = l > -70 ? fmtNum(l) : '—'; $('#lu-v').style.width = (l > -70 ? pct(l, -40) : 0) + '%';
  const alto = agora < picoAte, mix = mixMed?.pk > Som.TETO, z = $('#lu-pk'); z.hidden = !alto && !mix;
  z.textContent = alto ? `Pico acima de ${fmtNum(Som.TETO)} dB agora: abaixe a faixa que está vermelha.` : `A mistura passa de ${fmtNum(Som.TETO)} dB em algum ponto. O vídeo segura o pico, mas abaixar um pouco soa melhor.`;
}

// ---------- editor ----------
const item = () => sel && S.p[sel.lista].find(x => x.id === sel.id);
const px = s => s * escala, poseAgora = () => S.p.poses.findLast(x => x.t <= t + 1e-6);
function pintaEditor() {
  if (!S || aba !== 'editor') return; const p = S.p, P = personagens[p.elenco[0].personagem], tem = !!vozA();
  $('#vazio').hidden = !!tem; $('#montar').hidden = !tem; $$('[data-voz]').forEach(b => { if (b.closest('.tl')) b.textContent = tem ? 'Trocar voz' : 'Escolher áudio'; }); $('#desfaz').disabled = !S.atras.length; $('#refaz').disabled = !S.frente.length; if (document.activeElement !== $('#proj-nome')) $('#proj-nome').value = p.nome;
  $('#total').textContent = tc(duracao(p)); $('#tl-nome').textContent = p.nome; pintaRapidas(P); pintaFaixas(); pintaLado(P); pintaTrans(); pintaAudio(); pintaTempo();
}
let rapPose, rapChave = '', filtroE = 'todas';
function pintaRapidas(P) {
  rapPose = poseAtual(P); const g = $('#e-poses'), x = sel?.lista === 'expressoes' && item(), expAt = x ? x.expressao : S.p.expressoes.findLast(c => c.t <= t + 1e-6)?.expressao || Object.keys(P.expressoes || {})[0];
  const chave = [P.id, Object.keys(P.poses).length, filtroE, rapPose, expAt, sel?.id].join('|'); if (chave === rapChave) return; rapChave = chave;
  const todas = Object.keys(P.poses), lado = f => todas.filter(id => { const p = P.poses[id]; return f === 'todas' || (f === 'minhas' ? p.minha : f === 'dois' ? p.lado === '2' || !p.lado : p.lado === f); });
  const fil = el('div', { className: 'e-filtro ch mini' }, ...[['todas', 'Todas'], ['dois', 'Dois'], ['E', 'Esquerda'], ['D', 'Direita'], ['minhas', 'Minhas']].filter(([f]) => f === 'todas' || lado(f).length).map(([f, n]) => el('button', { className: filtroE === f ? 'on' : '', onclick: () => { filtroE = f; pintaRapidas(P); } }, n)));
  g.replaceChildren(el('p', { className: 'fraco', textContent: sel?.lista === 'poses' ? 'Clique numa pose para trocar o bloco escolhido.' : 'Clique numa pose para pôr na agulha (ou tecla 1 a 9).' }), fil, el('div', { className: 'ps duas' }, ...lado(filtroE).map(id => cartaoPose(P, id, todas.indexOf(id), id === rapPose, () => usaPose(id)))));
  const r = $('#e-rosto'), ex = Object.keys(P.expressoes || {}).length;
  r.replaceChildren(el('p', { className: 'fraco', textContent: x ? 'Clique para trocar a expressão do bloco escolhido.' : 'Clique para pôr a expressão na agulha. Ela manda no rosto até a próxima.' }), ex ? Poses.miniaturas(P, 'expressao', expAt, tenta(async k => { if (x) S.faz('mudarExpressao', { id: x.id, expressao: k }); else S.faz('expressao', { t: +t.toFixed(4), expressao: k }); })) : el('p', { className: 'fraco', textContent: 'Este personagem não tem expressões.' }),
    el('p', { className: 'fraco', style: 'margin-top:12px', textContent: 'Para misturar olhos e boca, monte no camarim de testes e salve como pose.' }), el('button', { className: 'bt largo', onclick: () => ir('poses') }, ic('camarim', 16), 'Abrir o Camarim'));
}
const poseAtual = P => poseAgora()?.pose || P.padrao;
const usaPose = tenta(async id => { const x = sel?.lista === 'poses' && item(); if (x) S.faz('mudarPose', { id: x.id, pose: id, olhos: '' }); else S.faz('pose', { t: +t.toFixed(4), pose: id }); });
const CORES = { legendas: '#e8c25a', camera: '#d58fdd', poses: '#a38ad8', expressoes: '#3fc7b5' }; // cores de rótulo do Premiere
function regua(W, T) {
  const r = el('div', { className: 'r', onpointerdown: e => { sel = null; busca(e); } }); r.style.width = W + 'px';
  const passo = escala >= 160 ? .5 : escala >= 70 ? 1 : escala >= 40 ? 2 : 5, f = S.p.fps;
  for (let s = 0; px(s) <= W; s += passo / 5) { const g = Math.abs(s / passo - Math.round(s / passo)) < 1e-6, i = el('i', { className: g ? 'g' : '' }); i.style.left = px(s) + 'px'; r.append(i); if (g) { const b = el('b', { textContent: tc(s).slice(0, 5) }); b.style.left = px(s) + 'px'; r.append(b); } }
  return el('div', { className: 'regua' }, el('div', { className: 'n', textContent: tc(T) + ' total' }), r);
}
function pintaFaixas() {
  const p = S.p, d = duracao(p) + 1, W = Math.max(px(d), 300), P = personagens[p.elenco[0].personagem], T = duracao(p);
  const bloco = (lista, x, fimT, cor, txt) => { const b = el('button', { className: 'cl' + (sel?.id === x.id ? ' sel' : ''), textContent: txt, title: txt }); b.style.cssText = `left:${px(x.t)}px;width:${Math.max(4, px(fimT - x.t) - 2)}px;background:${cor}`; b.addEventListener('pointerdown', e => arrasta(e, b, lista, x)); return b; };
  const cab = (cod, nome, icone, ...extra) => el('div', { className: 'n' }, el('b', { textContent: cod }), ic(icone, 14), el('span', { className: 'nm', textContent: nome }), ...extra);
  const faixa = (tipo, cabeca, ...f) => { const tr = el('div', { className: 'p', onpointerdown: e => { if (e.target.closest('.cl')) return; sel = null; busca(e); } }, ...f); tr.style.width = W + 'px'; return el('div', { className: 'fx ' + tipo }, cabeca, tr); };
  const seg = (lista, txt) => p[lista].map((x, i) => bloco(lista, x, p[lista][i + 1]?.t ?? T, CORES[lista], txt(x)));
  const ondas = p.audios.filter(a => a.faixa === 'voz').map(a => { const c = el('canvas', { width: Math.min(8000, Math.ceil(px(a.duracao))), height: 44 }), x = c.getContext('2d'), am = sons[a.arquivo].amostras, n = c.width; c.style.cssText = `left:${px(a.inicio)}px;width:${px(a.duracao)}px;background:${VOZ_COR};border-radius:4px;inset-block:3px;height:38px;border:1px solid rgba(0,0,0,.35)`; x.fillStyle = 'rgba(10,30,18,.55)'; for (let i = 0; i < n; i++) { let m = 0; const q = Math.floor(am.length / n), o = Math.floor(i * am.length / n); for (let k = 0; k < q; k += 8) m = Math.max(m, Math.abs(am[o + k])); x.fillRect(i, 22 - m * 20, 1, Math.max(1, m * 40)); } return c; });
  const clipe = a => { const w = px(a.duracao), b = el('div', { className: 'cl cs' + (sel?.id === a.id ? ' sel' : ''), title: `${a.nome} · ${fmtDb(a.db || 0)}` }, ondaDe(a, w), el('span', { textContent: a.nome }), el('i', { className: 'pe-e', title: 'Aparar o começo' }), el('i', { className: 'pe-d', title: 'Aparar o fim' })); b.style.cssText = `left:${px(a.inicio)}px;width:${Math.max(4, w - 2)}px;background:${FX[a.faixa][2]}`; b.addEventListener('pointerdown', e => arrastaSom(e, b, a)); return b; };
  const ms = fx => ['mudo', 'solo'].map(k => el('button', { className: `ms ${k[0]}${p.mixer[fx][k] ? ' on' : ''}`, textContent: k === 'mudo' ? 'M' : 'S', title: k === 'mudo' ? 'Sem som' : 'Só esta faixa', ariaPressed: String(!!p.mixer[fx][k]), onclick: tenta(async () => S.faz('mixer', { faixa: fx, [k]: !p.mixer[fx][k] })) }));
  const faixaSom = fx => { const [cod, nome, , icone] = FX[fx], r = faixa('aud fa', cab(cod, nome, icone, ...ms(fx), fx === 'voz' ? null : btIc(el, 'mais', fx === 'musica' ? 'Pôr música' : 'Pôr efeito na agulha', () => escolheSom(fx))), ...(fx === 'voz' ? ondas : p.audios.filter(a => a.faixa === fx).map(clipe))), tr = r.lastChild;
    r.classList.toggle('mudo', !Som.ganhoFaixa(p, fx)); if (fx === 'voz') return r;
    r.ondragover = e => { e.preventDefault(); r.classList.add('solta'); }; r.ondragleave = () => r.classList.remove('solta');
    r.ondrop = tenta(async e => { e.preventDefault(); e.stopPropagation(); r.classList.remove('solta'); const ini = (e.clientX - tr.getBoundingClientRect().left) / escala; for (const f of e.dataTransfer.files) await porSom(f, fx, ini); }); return r; };
  const leg = btIc(el, p.opcoes.legendas === false ? 'semSom' : 'olho', p.opcoes.legendas === false ? 'Legendas escondidas no vídeo' : 'Legendas à mostra no vídeo', tenta(async () => S.faz('opcao', { chave: 'legendas', valor: p.opcoes.legendas === false })));
  if (p.opcoes.legendas === false) leg.replaceChildren(ic('x', 14));
  const f = $('#faixas'), rx = f.scrollLeft, ry = f.scrollTop, ag = el('i', { className: 'ag' }); ag.style.height = 26 + 38 * 4 + 46 * 3 + 'px';
  f.replaceChildren(regua(W, T), faixa('leg', cab('L1', 'Legendas', 'legenda', leg), ...p.legendas.map(x => bloco('legendas', x, x.fim, CORES.legendas, x.texto))), faixa('vid', cab('V3', 'Câmera', 'camera'), ...seg('camera', x => nomeZoom(x.zoom))), faixa('vid', cab('V2', 'Poses', 'pose'), ...seg('poses', x => P.poses[x.pose]?.nome || x.pose)), faixa('vid', cab('V1', 'Expressão', 'rosto'), ...seg('expressoes', x => P.expressoes[x.expressao]?.nome || x.expressao)), faixaSom('voz'), faixaSom('musica'), faixaSom('efeitos'), ag); f.classList.toggle('sem-leg', p.opcoes.legendas === false); f.scrollLeft = rx; f.scrollTop = ry;
}
const ZOOMS = [['Aberto', .72], ['Médio', 1], ['Close', 1.45], ['Soco', 1.8]], nomeZoom = z => ZOOMS.find(x => x[1] === z)?.[0] || z.toFixed(2) + 'x';
function busca(e) { parar(); const r = e.currentTarget.getBoundingClientRect(), vai = ev => { t = Math.min(duracao(S.p), Math.max(0, (ev.clientX - r.left) / escala)); pintaTempo(); }; vai(e); const solta = () => { removeEventListener('pointermove', vai); pintaEditor(); }; addEventListener('pointermove', vai); addEventListener('pointerup', solta, { once: true }); }
function arrasta(e, b, lista, x) {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); parar(); const x0 = e.clientX; let dt = 0, moveu = false;
  const mexe = ev => { if (Math.abs(ev.clientX - x0) > 3) moveu = true; if (moveu) { dt = Math.max(-x.t, (ev.clientX - x0) / escala); b.style.left = px(x.t + dt) + 'px'; } };
  const solta = tenta(async () => { removeEventListener('pointermove', mexe); sel = { lista, id: x.id }; if (!moveu) { t = x.t; return pintaEditor(); }
    const nt = +(Math.round((x.t + dt) * S.p.fps) / S.p.fps).toFixed(4); try { if (lista === 'legendas') S.faz('mudarLegenda', { id: x.id, t: nt, fim: +(x.fim + nt - x.t).toFixed(4) }); else S.faz({ poses: 'mudarPose', camera: 'mudarCorte', expressoes: 'mudarExpressao' }[lista], { id: x.id, t: nt }); } finally { pintaEditor(); } });
  addEventListener('pointermove', mexe); addEventListener('pointerup', solta, { once: true });
}
const li = (txt, ...f) => el('label', { className: 'li' }, txt, ...f), chips = (l, atual, f) => el('div', { className: 'ch' }, ...l.map(([n, v]) => el('button', { textContent: n, className: v === atual ? 'on' : '', onclick: tenta(async () => f(v)) })));
const tirar = (cmd, txt) => el('button', { className: 'bt largo perigo', textContent: txt, onclick: tenta(async () => { const i = sel.id; sel = null; S.faz(cmd, { id: i }); }) });
// painel dobrável do Blender; lembra aberto/fechado
const abertos = JSON.parse(localStorage.getItem('aurora-paineis') || '{}');
const painel = (id, icone, tit, ...f) => { const d = el('details', { className: 'bl-p', open: abertos[id] !== false, ontoggle: () => { abertos[id] = d.open; localStorage.setItem('aurora-paineis', JSON.stringify(abertos)); } }, el('summary', {}, (() => { const i = ic('seta_dir', 12); i.classList.add('seta'); return i; })(), ic(icone, 15), tit), el('div', {}, ...f.filter(Boolean))); return d; };
function pintaLado(P) {
  const p = S.p, x = item(), L = $('#lado'), f = [], listaEx = Object.entries(P.expressoes || {}).map(([k, v]) => [v.nome, k]);
  if (document.activeElement?.closest?.('#lado') && /TEXTAREA/.test(document.activeElement.tagName)) return;
  const tit = (i, t) => $('#props-tit').replaceChildren(ic(i, 15), t);
  if (x && sel.lista === 'poses') { tit('pose', 'Pose'); f.push(painel('i-pose', 'pose', P.poses[x.pose]?.nome || 'Pose que saiu', li('Começa em', el('b', { textContent: mmss(x.t) })), el('p', { className: 'fraco', textContent: 'Clique numa pose na aba Poses (à esquerda) para trocar.' }), tirar('tirarPose', 'Tirar esta pose'))); }
  else if (x && sel.lista === 'expressoes') { tit('rosto', 'Expressão'); f.push(painel('i-exp', 'rosto', 'Expressão', li('Começa em', el('b', { textContent: mmss(x.t) })), Poses.miniaturas(P, 'expressao', x.expressao, tenta(async v => S.faz('mudarExpressao', { id: x.id, expressao: v }))), tirar('tirarExpressao', 'Tirar esta expressão'))); }
  else if (x && sel.lista === 'camera') { tit('camera', 'Câmera'); f.push(painel('i-cam', 'camera', 'Corte de câmera', li('Começa em', el('b', { textContent: mmss(x.t) })), chips(ZOOMS, x.zoom, v => S.faz('mudarCorte', { id: x.id, zoom: v })), x.t > 0 ? tirar('tirarCorte', 'Tirar este corte') : null)); }
  else if (x && sel.lista === 'audios') { tit(FX[x.faixa][3], FX[x.faixa][1]); const val = el('b', { textContent: fmtDb(x.db || 0) }); f.push(painel('i-som', FX[x.faixa][3], x.nome, li('Faixa', el('b', { textContent: FX[x.faixa].slice(0, 2).join(' ') })), li('Começa em', el('b', { textContent: mmss(x.inicio) })), li('Dura', el('b', { textContent: mmss(x.duracao) }))),
    painel('i-vol', 'som', 'Volume do trecho', el('div', { className: 'mx-r' }, el('input', { type: 'range', min: -40, max: 12, step: .5, value: x.db || 0, ariaLabel: 'Volume do trecho', oninput: e => val.textContent = fmtDb(+e.target.value), onchange: tenta(async e => S.faz('mudarAudio', { id: x.id, db: +e.target.value })) }), val),
    x.faixa !== 'voz' ? el('button', { className: 'bt largo', textContent: 'Volume automático', title: x.faixa === 'musica' ? '14 dB abaixo da voz' : 'Pico 8 dB acima da voz', onclick: tenta(async () => S.faz('mudarAudio', { id: x.id, db: autoDb(x.faixa, x.arquivo) })) }) : null,
    x.faixa === 'musica' ? li('Entrada suave', el('select', { className: 'campo', ariaLabel: 'Entrada suave', onchange: tenta(async e => S.faz('mudarAudio', { id: x.id, entrada: +e.target.value })) }, ...[[0, 'Sem'], [.5, '0,5 s'], [1, '1 s'], [2, '2 s']].map(([v, n]) => el('option', { value: v, textContent: n, selected: (x.entrada || 0) === v })))) : null,
    el('p', { className: 'fraco', textContent: 'Arraste para mover; puxe as pontas para aparar. O arquivo fica inteiro.' }), x.faixa !== 'voz' ? tirar('tirarAudio', x.faixa === 'musica' ? 'Tirar esta música' : 'Tirar este efeito') : null)); }
  else if (x && sel.lista === 'legendas') { tit('legenda', 'Legenda'); const ta = el('textarea', { className: 'campo', value: x.texto, ariaLabel: 'Texto da legenda', onchange: tenta(async () => S.faz('mudarLegenda', { id: x.id, texto: ta.value })) }); f.push(painel('i-leg', 'legenda', 'Legenda', ta, li('De', el('b', { textContent: `${mmss(x.t)} a ${mmss(x.fim)}` })), tirar('tirarLegenda', 'Tirar esta legenda'))); }
  else { tit('ajustes', 'Propriedades da cena'); f.push(
    listaEx.length > 1 ? painel('expr', 'rosto', 'Expressão na agulha', chips(listaEx, p.expressoes.findLast(c => c.t <= t + 1e-6)?.expressao || listaEx[0][1], v => S.faz('expressao', { t: +t.toFixed(4), expressao: v }))) : null,
    painel('cam', 'camera', 'Câmera na agulha', chips(ZOOMS, p.camera.findLast(c => c.t <= t + 1e-6)?.zoom || 1, v => S.faz('corte', { t: +t.toFixed(4), zoom: v }))),
    painel('mov', 'pose', 'Movimento', ...[['quique', 'Quique na troca'], ['piscar', 'Piscar'], ['respirar', 'Respirar'], ...(P.boca?.aberta ? [['bocaFala', 'Boca mexe com a voz']] : [])].map(([k, n]) => li(n, el('input', { type: 'checkbox', checked: p.opcoes[k], onchange: e => S.faz('opcao', { chave: k, valor: e.target.checked }) })))),
    painel('leg', 'legenda', 'Legendas', li('Mostrar legendas', el('input', { type: 'checkbox', checked: p.opcoes.legendas !== false, onchange: e => S.faz('opcao', { chave: 'legendas', valor: e.target.checked }) })), el('button', { className: 'bt largo', textContent: 'Escrever as legendas à mão', disabled: !vozA(), onclick: janelaLegenda })),
    painel('pers', 'pessoa', 'Personagem', seletorPers()),
    painel('fundo', 'imagem', 'Fundo', ...[['cor1', 'Em cima'], ['cor2', 'Embaixo']].map(([k, n]) => li(n, el('input', { type: 'color', value: p.fundo[k], onchange: e => S.faz('fundo', { [k]: e.target.value }) })))),
    painel('quadro', 'cena', 'Quadro', li('Tamanho', el('b', { textContent: `${p.largura} × ${p.altura}` })), li('Quadros por segundo', el('b', { textContent: p.fps })))); }
  L.replaceChildren(...f.filter(Boolean));
}
function pintaZoomMon() { const z = S.p.camera.findLast(c => c.t <= t + 1e-6)?.zoom || 1, b = $('#mon-zoom'); if (b.dataset.z === String(z)) return; b.dataset.z = z; b.replaceChildren(...ZOOMS.map(([n, v]) => el('button', { className: v === z ? 'on' : '', title: 'Câmera na agulha: ' + n, onclick: tenta(async () => { S.faz('corte', { t: +t.toFixed(4), zoom: v }); b.dataset.z = ''; }) }, n))); }
function seletorPers() {
  const s = el('select', { className: 'campo', ariaLabel: 'Personagem do projeto', onchange: tenta(async () => { personagens[s.value] ??= await obtem(s.value); S.faz('personagem', { personagem: s.value }); }) });
  for (const [id, nome] of [['problems', personagens.problems.nome], ...listaPers]) s.append(el('option', { value: id, textContent: nome, selected: id === S.p.elenco[0].personagem })); return s;
}
let listaPers = [];
function janelaLegenda() { const ta = el('textarea', { className: 'campo', value: S.p.legendas.map(x => x.texto).join(' '), placeholder: 'Escreva aqui o que foi falado' }); janela('Legendas', [el('p', { textContent: 'O texto entra em blocos curtos nos trechos com voz. O tempo é aproximado: dá para arrastar depois. Refaz as poses e os cortes também.' }), ta], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Pôr legendas', onclick: tenta(async () => { S.faz('montarPelaVoz', { audio: vozA().id, texto: ta.value }); fecha(); }) })]); }
function pintaTempo() {
  if (!S || aba !== 'editor') return; quadro($('#palco').getContext('2d'), S.p, personagens, estado(S.p, personagens, t)); Pl.pinta(); $('#tempo').textContent = $('#tempo-m').textContent = tc(t); marcaPalavra(); pintaMedidores(); const ag = $('.ag'), f = $('#faixas'); if (!ag) return; const x = 150 + px(t); ag.style.left = x + 'px'; if (toca && (x > f.scrollLeft + f.clientWidth - 60 || x < f.scrollLeft + 150)) f.scrollLeft = x - 210;
  const P = personagens[S.p.elenco[0].personagem]; pintaRapidas(P); pintaZoomMon();
}
let semente = 1;
const montar = tenta(async () => { parar(); const refaz = () => { semente++; S.faz('montarPelaVoz', { audio: vozA().id, semente }); fecha(); aviso('Montado de novo. Ctrl+Z volta.'); }; if (!S.p.poses.length) return refaz(); janela('Montar de novo pela voz?', [el('p', { textContent: 'As poses e os cortes serão trocados. As expressões e as legendas ficam. Ctrl+Z volta.' })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Montar', onclick: tenta(async () => refaz()) })]); });
const exporta = tenta(async () => {
  parar(); const c = new AbortController(), pr = el('progress', { max: 1, value: 0 }), d = janela('Exportando o vídeo', [pr], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: () => { c.abort(); fecha(); } })]); d.onclose = () => c.abort();
  let url; try { const b = await exportar(S.p, personagens, sons, { avisa: v => pr.value = v, sinal: c.signal }); if (c.signal.aborted) return; url = URL.createObjectURL(b); window.ULTIMO_VIDEO = b; d.onclose = null; fecha(); } catch (e) { d.onclose = null; fecha(); throw e; }
  const nome = S.p.nome.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.mp4', f = janela('Vídeo pronto', [el('video', { src: url, controls: true })], [el('button', { className: 'bt', textContent: 'Fechar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Baixar', onclick: () => el('a', { href: url, download: nome }).click() })]); f.onclose = () => { if (f.open) return; /* aviso atrasado da janela anterior */ f.onclose = null; f.replaceChildren(); setTimeout(() => URL.revokeObjectURL(url), 60e3); };
});

// ---------- começo ----------
document.title = `${NOMES.programa.toUpperCase()} · ${NOMES.estudio}`; $$('[data-nome]').forEach(e => { const s = NOMES[e.dataset.nome]; e.textContent = 'maiusculas' in e.dataset ? s.toUpperCase() : s; });
$('#abas').replaceChildren(...ABAS.map(v => el('button', { 'data-ir': v }, ic(IC_ABA[v], 16), NOMES[v]))); poeIcones(); poeTocar(false);
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) tenta(async () => ir(b.dataset.ir))(); if (e.target.closest('[data-voz]')) $('#arq-voz').click(); });
$('#arq-voz').onchange = tenta(async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await porVoz(f); });
const pal = $('.pal'); pal.ondragover = e => { e.preventDefault(); pal.classList.add('solta'); }; pal.ondragleave = () => pal.classList.remove('solta'); pal.ondrop = tenta(async e => { e.preventDefault(); pal.classList.remove('solta'); const f = e.dataTransfer.files[0]; if (f) await porVoz(f); });
const solta = $('#s-poses'); solta.ondrop = e => { e.preventDefault(); Poses.recebe([...e.dataTransfer.files]); };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
$$('[data-aba-e]').forEach(b => b.onclick = () => { $$('[data-aba-e]').forEach(x => x.classList.toggle('on', x === b)); for (const k of ['trans', 'poses', 'rosto']) $('#e-' + k).hidden = b.dataset.abaE !== k; });
$('#cheia').onclick = () => Pl.alterna();
$$('[data-aba-d]').forEach(b => b.onclick = () => { $$('[data-aba-d]').forEach(x => x.classList.toggle('on', x === b)); $('#lado').hidden = b.dataset.abaD !== 'props'; $('#e-audio').hidden = b.dataset.abaD !== 'audio'; pintaAudio(); });
$('#arq-som').onchange = tenta(async e => { const l = [...e.target.files]; e.target.value = ''; for (const f of l) await porSom(f, somPara, somPara === 'musica' ? 0 : t); });
$('#novo').onclick = tenta(() => novo(false)); $('#novo-video').onclick = tenta(() => novo(true)); $('#novo-voz').onclick = tenta(() => novo(false, true)); $('#ordem').onchange = tenta(pintaLista);
const zoomTl = v => { escala = Math.max(30, Math.min(300, v)); $('#tl-zoom').value = escala; if (S) { pintaFaixas(); pintaTempo(); } }; $('#tl-zoom').oninput = e => zoomTl(+e.target.value); $('#tl-menos').onclick = () => zoomTl(escala / 1.25); $('#tl-mais').onclick = () => zoomTl(escala * 1.25);
$('#faixas').addEventListener('wheel', e => { if (!e.ctrlKey && !e.altKey) return; e.preventDefault(); zoomTl(escala * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
const passo = d => { if (!S) return; parar(); t = Math.min(duracao(S.p), Math.max(0, (Math.round(t * S.p.fps) + d) / S.p.fps)); pintaTempo(); }; $('#q-ant').onclick = () => passo(-1); $('#q-prox').onclick = () => passo(1); $('#ir-ini').onclick = () => { if (S) vaiPara(0); }; $('#ir-fim').onclick = () => { if (S) vaiPara(duracao(S.p)); }; $('#busca').oninput = tenta(pintaLista); $('#tocar').onclick = tocar; $('#montar').onclick = montar; $('#exportar').onclick = exporta; $('#desfaz').onclick = () => S.desfaz(); $('#refaz').onclick = () => S.refaz();
$('#proj-nome').onchange = tenta(async e => S.faz('renomear', { nome: e.target.value })); $('#proj-nome').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
const poeTema = v => { document.documentElement.dataset.tema = v; $('#tema').replaceChildren(ic(v === 'claro' ? 'lua' : 'sol')); $('#tema').title = v === 'claro' ? 'Tema escuro' : 'Tema claro'; try { localStorage.setItem('ep-tema', v); } catch { } }; poeTema(document.documentElement.dataset.tema || 'escuro'); addEventListener('storage', e => { if (e.key === 'ep-tema') poeTema(e.newValue === 'claro' ? 'claro' : 'escuro'); }); $('#tema').onclick = () => poeTema(document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro');
addEventListener('keydown', e => {
  if (aba !== 'editor' || !S || $('#janela').open || /INPUT|TEXTAREA/.test(e.target.tagName) && !['checkbox', 'range'].includes(e.target.type)) return; if (Pl.tecla(e)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), P = personagens[S.p.elenco[0].personagem];
  if (c && k === 'z') { e.preventDefault(); parar(); e.shiftKey ? S.refaz() : S.desfaz(); } else if (c && k === 'y') { e.preventDefault(); parar(); S.refaz(); } else if (c || e.altKey) return;
  else if (k === ' ') { e.preventDefault(); tocar(); } else if (k === 'escape') { sel = null; pintaEditor(); } else if (/^[1-9]$/.test(k) && Object.keys(P.poses)[k - 1]) usaPose(Object.keys(P.poses)[k - 1]);
  else if (k === 'home' || k === 'end') { e.preventDefault(); vaiPara(k === 'home' ? 0 : duracao(S.p)); }
  else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); parar(); t = Math.min(duracao(S.p), Math.max(0, (Math.round(t * S.p.fps) + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 10 : 1)) / S.p.fps)); pintaTempo(); }
  else if ((k === 'delete' || k === 'backspace') && sel && !(sel.lista === 'camera' && item()?.t === 0) && !(sel.lista === 'audios' && item()?.faixa === 'voz')) { const a = sel; sel = null; S.faz({ poses: 'tirarPose', expressoes: 'tirarExpressao', camera: 'tirarCorte', legendas: 'tirarLegenda', audios: 'tirarAudio' }[a.lista], { id: a.id }); }
});
addEventListener('pagehide', () => { if (S && salvar) Guarda.salvar(S.p, { mini: ultimaMiniatura }); });
addEventListener('visibilitychange', () => { if (document.hidden) tenta(salvaJa)(); });
// para a IA, no console: PN.faz('pose', { t: 1, pose: 'aponta' })
window.PN = { get projeto() { return S?.p; }, sons, faz: (n, a) => S.faz(n, a), novo, abrir, porVoz, porSom, ir, importar: (files, troca) => Poses.recebe(files, troca), tempo: v => { parar(); t = v; pintaEditor(); }, estado: v => estado(S.p, personagens, v), exportar: () => exportar(S.p, personagens, sons) };
personagens.problems = await carregarPersonagem('problems'); ir('inicio');
