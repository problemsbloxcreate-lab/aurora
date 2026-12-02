// LIGA a tela ao miolo. Nenhuma regra de animação mora aqui: tudo passa por nucleo/comandos.js.
import { NOMES } from '../nomes.js';
import { Sessao } from '../nucleo/comandos.js';
import { novoProjeto, duracao, conferir } from '../nucleo/projeto.js';
import { estado } from '../nucleo/estado.js';
import { carregarPersonagem, personagem, quadro } from './desenho.js';
import { Guarda, nomePeloConteudo } from './guarda.js';
import { exportar } from './exportar.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, at = {}, ...f) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.filter(x => x != null)); return e; };
const AUTOR = 'Neste computador'; // a etapa 3 (nuvem) põe a conta do Estúdio
const VOZ_COR = '#2a6f74', ABAS = ['inicio', 'poses', 'editor', 'cenarios', 'efeitos'];
const personagens = {}, sons = {}, ctxAudio = new AudioContext();
let S = null, aba = 'inicio', t = 0, sel = null, escala = 90, salvar = 0, ultimaMiniatura = null;

// ---------- avisos e janelas ----------
let fim; function aviso(m, erro) { const a = $('#aviso'); a.textContent = m; a.className = 'on' + (erro ? ' erro' : ''); clearTimeout(fim); fim = setTimeout(() => a.className = '', erro ? 6000 : 2600); }
const tenta = f => async (...a) => { try { return await f(...a); } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); aviso(e.message || String(e), true); } } };
function janela(titulo, corpo, botoes) { const d = $('#janela'); d.replaceChildren(el('h2', { textContent: titulo }), ...corpo, el('div', { className: 'pe' }, ...botoes)); d.showModal(); return d; }
const fecha = () => $('#janela').close();
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;

// ---------- abas ----------
function ir(v) {
  if (['editor'].includes(v) && !S) { aviso('Abra ou crie um projeto primeiro.'); v = 'inicio'; }
  if (v !== 'editor') parar();
  aba = v; $$('main>section').forEach(s => s.classList.toggle('on', s.id === 's-' + v)); $$('#abas button').forEach(b => { b.classList.toggle('on', b.dataset.ir === v); b.setAttribute('aria-current', b.dataset.ir === v); });
  $('#proj').hidden = v === 'inicio' || !S; $('#exportar').hidden = v !== 'editor';
  if (v === 'inicio') pintaLista(); if (v === 'poses') pintaPoses(); if (v === 'editor') pintaEditor();
}

// ---------- projetos ----------
async function pintaLista() {
  await salvaJa(); const q = $('#busca').value.trim().toLowerCase(), l = (await Guarda.projetos()).filter(x => x.p.nome.toLowerCase().includes(q)).sort((a, b) => b.p.mudadoEm - a.p.mudadoEm), hora = d => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const tam = async p => { let n = JSON.stringify(p).length; for (const a of p.audios) n += (await Guarda.arquivo(a.arquivo))?.size || 0; return n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' KB'; };
  const cartoes = await Promise.all(l.map(async ({ p, mini }) => {
    const th = el('span', { className: 'th' }, el('span', { textContent: mmss(duracao(p)).slice(0, 5) })); if (mini) th.style.backgroundImage = `url(${mini})`;
    return el('div', { className: 'cd' }, el('button', { className: 'abre', onclick: tenta(() => abrir(p.id)) }, th, el('div', { className: 'in' }, el('b', { textContent: p.nome }), el('p', {}, el('span', { textContent: 'Criado: ' + p.criadoPor }), el('em', { textContent: await tam(p) })), el('p', {}, el('span', { textContent: 'Mudado: ' + p.mudadoPor, title: p.mudadoPor }), el('em', { textContent: hora(p.mudadoEm) })))),
      el('button', { className: 'x', title: 'Apagar projeto', ariaLabel: 'Apagar ' + p.nome, textContent: '✕', onclick: () => janela('Apagar este projeto?', [el('p', { textContent: `"${p.nome}" só existe neste computador e não volta.` })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt perigo', textContent: 'Apagar', onclick: tenta(async () => { if (S?.p.id === p.id) S = null; await Guarda.apagar(p.id); fecha(); pintaLista(); }) })]) }));
  }));
  $('#lista').replaceChildren(...(cartoes.length ? cartoes : [el('div', { className: 'nada', textContent: q ? 'Nenhum projeto com esse nome.' : 'Nenhum projeto ainda. Clique em "Novo projeto".' })]));
}
async function comeca(p) {
  const ruim = conferir(p); if (ruim.length) throw Error('Projeto com problema: ' + ruim[0]);
  for (const e of p.elenco) personagens[e.personagem] ??= await carregarPersonagem(e.personagem);
  for (const a of p.audios) await carregaSom(a.arquivo);
  S = new Sessao(p, { personagens, sons, autor: AUTOR }); t = 0; sel = null; S.ouvir.add(() => { agendaSalvar(); if (sel && !item()) sel = null; pintaEditor(); }); $('#proj-nome').value = p.nome; $('#salvo').textContent = 'Salvo neste computador';
}
const abrir = async id => { await salvaJa(); const r = await Guarda.abrir(id); if (!r) throw Error('projeto não encontrado'); await comeca(r.p); ir('editor'); };
const novo = async () => { await salvaJa(); const n = (await Guarda.projetos()).length + 1; await comeca(novoProjeto({ nome: 'Projeto ' + n, autor: AUTOR })); await salvaJa(true); ir('editor'); };
function agendaSalvar() { $('#salvo').textContent = 'Salvando…'; clearTimeout(salvar); salvar = setTimeout(tenta(() => salvaJa(true)), 500); }
async function salvaJa(forca) { if (!S || !forca && !salvar) return; clearTimeout(salvar); salvar = 0; const c = el('canvas', { width: 180, height: 320 }); quadro(c.getContext('2d'), S.p, personagens, estado(S.p, personagens, Math.min(1, duracao(S.p) / 3))); ultimaMiniatura = c.toDataURL('image/jpeg', .8); await Guarda.salvar(S.p, { mini: ultimaMiniatura }); $('#salvo').textContent = 'Salvo neste computador'; }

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
  parar(); for (const a of [...S.p.audios]) S.faz('tirarAudio', { id: a.id });
  S.faz('audio', { arquivo: nome, nome: f.name, duracao: +sons[nome].buffer.duration.toFixed(4) }); t = 0; S.faz('montarPelaVoz', { audio: S.p.audios[0].id }); aviso('Poses, boca e cortes montados pela voz.');
}
let toca = null;
function tocar() {
  if (toca) return parar(); ctxAudio.resume(); if (t >= duracao(S.p) - .05) t = 0;
  const ini = ctxAudio.currentTime + .05, t0 = t, nos = S.p.audios.flatMap(a => { const pos = t0 - a.inicio; if (pos >= a.duracao || !sons[a.arquivo]) return []; const n = ctxAudio.createBufferSource(); n.buffer = sons[a.arquivo].buffer; n.connect(ctxAudio.destination); n.start(ini + Math.max(0, -pos), Math.max(0, pos)); return [n]; });
  toca = { nos }; $('#tocar').textContent = 'Parar'; const eu = toca, atraso = ctxAudio.outputLatency || 0;
  const passo = () => { if (toca !== eu) return; t = Math.max(t0, t0 + ctxAudio.currentTime - ini - atraso); if (t >= duracao(S.p)) { t = duracao(S.p); parar(); } pintaTempo(); if (toca === eu) requestAnimationFrame(passo); }; requestAnimationFrame(passo);
}
function parar() { if (!toca) return; for (const n of toca.nos) try { n.stop(); } catch { } toca = null; $('#tocar').textContent = 'Tocar'; }

// ---------- poses ----------
let pvPose = 'neutra', pv = {}, fala = 0;
const semMov = { x: 0, y: 0, escala: 1, sx: 1, sy: 1 };
function boneco(c, P, e, perto) { const x = c.getContext('2d'), k = perto ? c.height / 1200 : c.height / 1440; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, 1390 * k); personagem(x, P, { ...semMov, ...e }); }
const daPose = (P, id) => ({ pose: id, olhos: P.poses[id].olhos || 'aberto', boca: P.poses[id].boca || 'fechada', giro: P.poses[id].giro || 0, sobrancelhas: P.poses[id].sobrancelhas });
const cartaoPose = (P, id, i, on, clica) => { const c = el('canvas', { width: 280, height: 300 }); boneco(c, P, daPose(P, id)); return el('button', { className: 'po' + (on ? ' on' : ''), onclick: clica, title: P.poses[id].nome }, c, P.poses[id].nome, i < 9 ? el('small', { textContent: 'Tecla ' + (i + 1) }) : null); };
function pintaPoses() {
  const P = personagens.problems, n = Object.keys(P.poses); $('#pers').replaceChildren(el('button', { className: 'it on' }, P.nome, el('small', { textContent: n.length }))); $('#aviso-teste').textContent = P.teste ? 'Desenhos só para teste' : '';
  $('#grade').replaceChildren(...n.map((id, i) => cartaoPose(P, id, i, id === pvPose, () => { pvPose = id; pv = {}; pintaPoses(); }))); pintaPv();
  const p = P.poses[pvPose], atual = { bracoD: p.bracoD, bracoE: p.bracoE, ...daPose(P, pvPose), ...pv };
  for (const c of $$('[data-ch]')) c.replaceChildren(...Object.keys(P[c.dataset.ch]).map(k => el('button', { className: atual[c.dataset.ch] === k ? 'on' : '', textContent: rotulo(k), title: P[c.dataset.ch][k].doc ? 'Número ' + P[c.dataset.ch][k].doc + ' do documento de poses' : '', onclick: () => { pv[c.dataset.ch] = k; pintaPoses(); } })));
}
const ROT = { um: 'Conta um', mbp: 'M, B, P', explica: 'Explica', alto: 'Para cima', pouco: 'Pouco aberta', dentes: 'Dentes', sorrisao: 'Sorrisão', canto: 'Sorriso de canto', meio: 'Meio fechado' };
const rotulo = k => ROT[k] || k[0].toUpperCase() + k.slice(1);
function pintaPv(boca) { const P = personagens.problems; boneco($('#pv'), P, { ...daPose(P, pvPose), ...pv, ...(boca ? { boca } : {}) }, true); }
function falar() { clearInterval(fala); let i = 0; const f = ['pouco', 'aberta', 'grande', 'redonda', 'pouco', 'dentes', 'aberta', 'fechada']; fala = setInterval(() => { if (i >= 24) { clearInterval(fala); return pintaPv(); } pintaPv(f[i++ % f.length]); }, 100); }

// ---------- editor ----------
const item = () => sel && S.p[sel.lista].find(x => x.id === sel.id);
const px = s => s * escala, poseAgora = () => S.p.poses.findLast(x => x.t <= t + 1e-6);
function pintaEditor() {
  if (!S || aba !== 'editor') return; const p = S.p, P = personagens[p.elenco[0].personagem], tem = p.audios.length;
  $('#vazio').hidden = !!tem; $('#montar').hidden = !tem; $$('[data-voz]').forEach(b => { if (b.closest('.tl')) b.textContent = tem ? 'Trocar voz' : 'Escolher áudio'; }); $('#desfaz').disabled = !S.atras.length; $('#refaz').disabled = !S.frente.length; if (document.activeElement !== $('#proj-nome')) $('#proj-nome').value = p.nome;
  pintaRapidas(P); pintaFaixas(); pintaLado(P); pintaTempo();
}
let rapPose; function pintaRapidas(P) { rapPose = poseAgora()?.pose || P.padrao; const g = $('#rapidas'), n = Object.keys(P.poses); if (g.children.length === n.length) return n.forEach((id, i) => g.children[i].classList.toggle('on', id === rapPose)); g.replaceChildren(...n.map((id, i) => cartaoPose(P, id, i, id === rapPose, () => usaPose(id)))); }
const usaPose = tenta(async id => { const x = sel?.lista === 'poses' && item(); if (x) S.faz('mudarPose', { id: x.id, pose: id, olhos: '' }); else S.faz('pose', { t: +t.toFixed(4), pose: id }); });
function pintaFaixas() {
  const p = S.p, d = duracao(p) + 1, W = Math.max(px(d), 300), P = personagens[p.elenco[0].personagem], T = duracao(p);
  const bloco = (lista, x, fimT, cor, txt) => { const b = el('button', { className: 'cl' + (sel?.id === x.id ? ' sel' : ''), textContent: txt, title: txt }); b.style.cssText = `left:${px(x.t)}px;width:${Math.max(4, px(fimT - x.t) - 2)}px;background:${cor}`; b.addEventListener('pointerdown', e => arrasta(e, b, lista, x)); return b; };
  const faixa = (nome, ...f) => { const tr = el('div', { className: 'p', onpointerdown: e => { if (e.target.closest('.cl')) return; sel = null; busca(e); } }, ...f); tr.style.width = W + 'px'; return el('div', { className: 'fx' }, el('div', { className: 'n', textContent: nome }), tr); };
  const seg = (lista, cor, txt) => p[lista].map((x, i) => bloco(lista, x, p[lista][i + 1]?.t ?? T, cor, txt(x)));
  const ondas = p.audios.map(a => { const c = el('canvas', { width: Math.min(8000, Math.ceil(px(a.duracao))), height: 44 }), x = c.getContext('2d'), am = sons[a.arquivo].amostras, n = c.width; c.style.cssText = `left:${px(a.inicio)}px;width:${px(a.duracao)}px;background:${VOZ_COR};border-radius:6px;inset-block:4px;height:36px`; x.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < n; i++) { let m = 0; const q = Math.floor(am.length / n), o = Math.floor(i * am.length / n); for (let k = 0; k < q; k += 8) m = Math.max(m, Math.abs(am[o + k])); x.fillRect(i, 22 - m * 20, 1, Math.max(1, m * 40)); } return c; });
  const f = $('#faixas'), rx = f.scrollLeft, ry = f.scrollTop, ag = el('i', { className: 'ag' }); ag.style.height = 44 * 4 + 'px';
  f.replaceChildren(faixa('Legendas', ...p.legendas.map(x => bloco('legendas', x, x.fim, '#8a5a12', x.texto))), faixa('Câmera', ...seg('camera', '#5b4a9c', x => nomeZoom(x.zoom))), faixa('Poses', ...seg('poses', '#1f6ea8', x => P.poses[x.pose]?.nome || x.pose)), faixa('Voz', ...ondas), ag); f.scrollLeft = rx; f.scrollTop = ry;
}
const ZOOMS = [['Aberto', .72], ['Médio', 1], ['Close', 1.45], ['Soco', 1.8]], nomeZoom = z => ZOOMS.find(x => x[1] === z)?.[0] || z.toFixed(2) + 'x';
function busca(e) { parar(); const r = e.currentTarget.getBoundingClientRect(), vai = ev => { t = Math.min(duracao(S.p), Math.max(0, (ev.clientX - r.left) / escala)); pintaTempo(); }; vai(e); const solta = () => { removeEventListener('pointermove', vai); pintaEditor(); }; addEventListener('pointermove', vai); addEventListener('pointerup', solta, { once: true }); }
function arrasta(e, b, lista, x) {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); parar(); const x0 = e.clientX; let dt = 0, moveu = false;
  const mexe = ev => { if (Math.abs(ev.clientX - x0) > 3) moveu = true; if (moveu) { dt = Math.max(-x.t, (ev.clientX - x0) / escala); b.style.left = px(x.t + dt) + 'px'; } };
  const solta = tenta(async () => { removeEventListener('pointermove', mexe); sel = { lista, id: x.id }; if (!moveu) { t = x.t; return pintaEditor(); }
    const nt = +(Math.round((x.t + dt) * S.p.fps) / S.p.fps).toFixed(4); try { if (lista === 'legendas') S.faz('mudarLegenda', { id: x.id, t: nt, fim: +(x.fim + nt - x.t).toFixed(4) }); else S.faz(lista === 'poses' ? 'mudarPose' : 'mudarCorte', { id: x.id, t: nt }); } finally { pintaEditor(); } });
  addEventListener('pointermove', mexe); addEventListener('pointerup', solta, { once: true });
}
const li = (txt, ...f) => el('label', { className: 'li' }, txt, ...f), chips = (l, atual, f) => el('div', { className: 'ch' }, ...l.map(([n, v]) => el('button', { textContent: n, className: v === atual ? 'on' : '', onclick: tenta(async () => f(v)) })));
const tirar = (cmd, txt) => el('button', { className: 'bt largo perigo', textContent: txt, onclick: tenta(async () => { const i = sel.id; sel = null; S.faz(cmd, { id: i }); }) });
function pintaLado(P) {
  const p = S.p, x = item(), L = $('#lado'), f = [];
  if (document.activeElement?.closest?.('#lado') && /TEXTAREA/.test(document.activeElement.tagName)) return;
  if (x && sel.lista === 'poses') f.push(el('h3', { textContent: P.poses[x.pose].nome }), li('Começa em', el('b', { textContent: mmss(x.t) })), el('p', { className: 'fraco', textContent: 'Clique numa pose à esquerda para trocar.' }), el('h3', { textContent: 'Olhos' }), chips([['Da pose', ''], ...Object.keys(P.olhos).filter(k => !['meio', 'fechado'].includes(k)).map(k => [rotulo(k), k])], x.olhos || '', v => S.faz('mudarPose', { id: x.id, olhos: v })), tirar('tirarPose', 'Tirar esta pose'));
  else if (x && sel.lista === 'camera') f.push(el('h3', { textContent: 'Câmera' }), li('Começa em', el('b', { textContent: mmss(x.t) })), chips(ZOOMS, x.zoom, v => S.faz('mudarCorte', { id: x.id, zoom: v })), x.t > 0 ? tirar('tirarCorte', 'Tirar este corte') : null);
  else if (x && sel.lista === 'legendas') { const ta = el('textarea', { className: 'campo', value: x.texto, ariaLabel: 'Texto da legenda', onchange: tenta(async () => S.faz('mudarLegenda', { id: x.id, texto: ta.value })) }); f.push(el('h3', { textContent: 'Legenda' }), ta, li('De', el('b', { textContent: `${mmss(x.t)} a ${mmss(x.fim)}` })), tirar('tirarLegenda', 'Tirar esta legenda')); }
  else f.push(el('h3', { textContent: 'Câmera agora' }), chips(ZOOMS, p.camera.findLast(c => c.t <= t + 1e-6)?.zoom || 1, v => S.faz('corte', { t: +t.toFixed(4), zoom: v })), el('h3', { textContent: 'Movimento' }), ...[['quique', 'Quique na troca'], ['piscar', 'Piscar'], ['respirar', 'Respirar']].map(([k, n]) => li(n, el('input', { type: 'checkbox', checked: p.opcoes[k], onchange: e => S.faz('opcao', { chave: k, valor: e.target.checked }) }))),
    el('h3', { textContent: 'Fundo' }), ...[['cor1', 'Em cima'], ['cor2', 'Embaixo']].map(([k, n]) => li(n, el('input', { type: 'color', value: p.fundo[k], onchange: e => S.faz('fundo', { [k]: e.target.value }) }))), el('button', { className: 'bt largo', textContent: p.legendas.length ? 'Refazer as legendas' : 'Pôr legendas', disabled: !p.audios.length, onclick: janelaLegenda }), el('h3', { textContent: 'Zoom da linha do tempo' }), el('div', { className: 'li' }, el('input', { type: 'range', min: 30, max: 300, value: escala, ariaLabel: 'Zoom da linha do tempo', oninput: e => { escala = +e.target.value; pintaFaixas(); pintaTempo(); } })));
  L.replaceChildren(...f.filter(Boolean));
}
function janelaLegenda() { const ta = el('textarea', { className: 'campo', value: S.p.legendas.map(x => x.texto).join(' '), placeholder: 'Escreva aqui o que foi falado' }); janela('Legendas', [el('p', { textContent: 'O texto entra em blocos curtos nos trechos com voz. O tempo é aproximado: dá para arrastar depois. Refaz as poses e os cortes também.' }), ta], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Pôr legendas', onclick: tenta(async () => { S.faz('montarPelaVoz', { audio: S.p.audios[0].id, texto: ta.value }); fecha(); }) })]); }
function pintaTempo() {
  if (!S || aba !== 'editor') return; quadro($('#palco').getContext('2d'), S.p, personagens, estado(S.p, personagens, t)); $('#tempo').textContent = mmss(t); const ag = $('.ag'), f = $('#faixas'); if (!ag) return; const x = 96 + px(t); ag.style.left = x + 'px'; if (toca && (x > f.scrollLeft + f.clientWidth - 60 || x < f.scrollLeft + 96)) f.scrollLeft = x - 160;
  const P = personagens[S.p.elenco[0].personagem]; if ((poseAgora()?.pose || P.padrao) !== rapPose) pintaRapidas(P);
}
let semente = 1;
const montar = tenta(async () => { parar(); const refaz = () => { semente++; S.faz('montarPelaVoz', { audio: S.p.audios[0].id, semente }); fecha(); aviso('Montado de novo. Ctrl+Z volta.'); }; if (!S.p.poses.length) return refaz(); janela('Montar de novo pela voz?', [el('p', { textContent: 'As poses, a boca e os cortes serão trocados. As legendas ficam. Ctrl+Z volta.' })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Montar', onclick: tenta(async () => refaz()) })]); });
const exporta = tenta(async () => {
  parar(); const c = new AbortController(), pr = el('progress', { max: 1, value: 0 }), d = janela('Exportando o vídeo', [pr], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: () => { c.abort(); fecha(); } })]); d.onclose = () => c.abort();
  let url; try { const b = await exportar(S.p, personagens, sons, { avisa: v => pr.value = v, sinal: c.signal }); if (c.signal.aborted) return; url = URL.createObjectURL(b); window.ULTIMO_VIDEO = b; d.onclose = null; fecha(); } catch (e) { d.onclose = null; fecha(); throw e; }
  const nome = S.p.nome.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.mp4', f = janela('Vídeo pronto', [el('video', { src: url, controls: true })], [el('button', { className: 'bt', textContent: 'Fechar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Baixar', onclick: () => el('a', { href: url, download: nome }).click() })]); f.onclose = () => { if (f.open) return; /* aviso atrasado da janela anterior */ f.onclose = null; f.replaceChildren(); setTimeout(() => URL.revokeObjectURL(url), 60e3); };
});

// ---------- começo ----------
document.title = `${NOMES.programa} · ${NOMES.estudio}`; $$('[data-nome]').forEach(e => { const s = NOMES[e.dataset.nome]; e.textContent = 'maiusculas' in e.dataset ? s.toUpperCase() : s; });
$('#abas').replaceChildren(...ABAS.map(v => el('button', { 'data-ir': v, textContent: NOMES[v] })));
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) tenta(async () => ir(b.dataset.ir))(); if (e.target.closest('[data-voz]')) $('#arq-voz').click(); });
$('#arq-voz').onchange = tenta(async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await porVoz(f); });
const pal = $('.pal'); pal.ondragover = e => { e.preventDefault(); pal.classList.add('solta'); }; pal.ondragleave = () => pal.classList.remove('solta'); pal.ondrop = tenta(async e => { e.preventDefault(); pal.classList.remove('solta'); const f = e.dataTransfer.files[0]; if (f) await porVoz(f); });
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
$('#novo').onclick = tenta(novo); $('#busca').oninput = tenta(pintaLista); $('#tocar').onclick = tocar; $('#montar').onclick = montar; $('#exportar').onclick = exporta; $('#falar').onclick = falar; $('#desfaz').onclick = () => S.desfaz(); $('#refaz').onclick = () => S.refaz();
$('#proj-nome').onchange = tenta(async e => S.faz('renomear', { nome: e.target.value })); $('#proj-nome').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
const poeTema = v => { document.documentElement.dataset.tema = v; $('#tema').textContent = v === 'claro' ? 'Tema escuro' : 'Tema claro'; try { localStorage.setItem('pn-tema', v); } catch { } }; poeTema(localStorage.getItem('pn-tema') || 'escuro'); $('#tema').onclick = () => poeTema(document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro');
addEventListener('keydown', e => {
  if (aba !== 'editor' || !S || $('#janela').open || /INPUT|TEXTAREA/.test(e.target.tagName) && !['checkbox', 'range'].includes(e.target.type)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), P = personagens[S.p.elenco[0].personagem];
  if (c && k === 'z') { e.preventDefault(); parar(); e.shiftKey ? S.refaz() : S.desfaz(); } else if (c && k === 'y') { e.preventDefault(); parar(); S.refaz(); } else if (c || e.altKey) return;
  else if (k === ' ') { e.preventDefault(); tocar(); } else if (k === 'escape') { sel = null; pintaEditor(); } else if (/^[1-9]$/.test(k) && Object.keys(P.poses)[k - 1]) usaPose(Object.keys(P.poses)[k - 1]);
  else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); parar(); t = Math.min(duracao(S.p), Math.max(0, (Math.round(t * S.p.fps) + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 10 : 1)) / S.p.fps)); pintaTempo(); }
  else if ((k === 'delete' || k === 'backspace') && sel && !(sel.lista === 'camera' && item()?.t === 0)) { const a = sel; sel = null; S.faz({ poses: 'tirarPose', camera: 'tirarCorte', legendas: 'tirarLegenda' }[a.lista], { id: a.id }); }
});
addEventListener('pagehide', () => { if (S && salvar) Guarda.salvar(S.p, { mini: ultimaMiniatura }); });
addEventListener('visibilitychange', () => { if (document.hidden) tenta(salvaJa)(); });
// para a IA, no console: PN.faz('pose', { t: 1, pose: 'aponta' })
window.PN = { get projeto() { return S?.p; }, faz: (n, a) => S.faz(n, a), novo, abrir, porVoz, ir, tempo: v => { parar(); t = v; pintaEditor(); }, estado: v => estado(S.p, personagens, v), exportar: () => exportar(S.p, personagens, sons) };
personagens.problems = await carregarPersonagem('problems'); ir('inicio');
