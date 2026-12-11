// LIGA a tela ao miolo. Nenhuma regra de animação mora aqui: tudo passa por nucleo/comandos.js.
import { NOMES } from '../nomes.js';
import { Sessao } from '../nucleo/comandos.js';
import { novoProjeto, duracao, conferir, converter } from '../nucleo/projeto.js';
import { estado } from '../nucleo/estado.js';
import { carregarPersonagem, quadro } from './desenho.js';
import * as Poses from './poses.js';
import { montar as montarImportado } from './importar.js';
import { Guarda, nomePeloConteudo } from './guarda.js';
import { exportar, exportarSom, exportarSrt } from './exportar.js';
import { ligarCenarios } from './cenarios.js';
import { ligarPalcos } from './palcos.js';
import { transcrever } from './transcrever.js';
import { ligarPlayer } from './player.js';
import { montaMistura, misturaCrua } from './mistura.js';
import * as Som from '../nucleo/som.js';
import { ic, btIc, poeIcones, iconeApp, ESTRELAS } from './icones.js';
import * as Midia from './midia.js';
import { menu } from './menu.js';
import { Nuvem } from './nuvem.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const el = (tag, at = {}, ...f) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e ? e[k] = v : e.setAttribute(k, v); e.append(...f.filter(x => x != null)); return e; };
let FOTO = ''; // foto da conta de quem está logado
let AUTOR = 'Neste computador'; // com o login do Estúdio vira o nome da pessoa (quem mexeu por último)
let ADM = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const usaPerfil = p => { if (!p) return; if (p.foto) FOTO = p.foto; if (p.nome) { AUTOR = p.nome; if (S) S.ctx.autor = AUTOR; } if (aba === 'inicio' && (p.foto || p.nome)) pintaLista(); ADM = !!p.adm; if (aba === 'poses') pintaPoses(); };
document.addEventListener('estudio-perfil', e => usaPerfil(e.detail));
{ let n = 0; const pega = () => window.EstudioConta?.perfil ? window.EstudioConta.perfil().then(usaPerfil, () => {}) : ++n < 40 && setTimeout(pega, 250); setTimeout(pega, 0); }
const VOZ_COR = '#358a5a';
const personagens = {}, sons = {}, ctxAudio = new AudioContext();
let S = null, aba = 'inicio', t = 0, sel = null, escala = 90, salvar = 0, ultimaMiniatura = null;

// ---------- avisos e janelas ----------
addEventListener('guarda-presa', () => aviso('Feche a outra aba deste programa para continuar.', true));
let fim; function aviso(m, erro) { const a = $('#aviso'); a.textContent = m; a.className = 'on' + (erro ? ' erro' : ''); clearTimeout(fim); fim = setTimeout(() => a.className = '', erro ? 6000 : 2600); }
const tenta = f => async (...a) => { try { return await f(...a); } catch (e) { if (e?.name !== 'AbortError') { console.warn(e); aviso(e.message || String(e), true); } } };
function janela(titulo, corpo, botoes, modal = true) { const d = $('#janela'); d.className = ''; d.replaceChildren(el('h2', { textContent: titulo }), ...corpo, el('div', { className: 'pe' }, ...botoes)); if (modal) d.showModal(); else d.show(); return d; }
const fecha = () => $('#janela').close();
const tc = v => { const f = S?.p.fps || 30, q = Math.round(v * f), s = Math.floor(q / f); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}:${String(q % f).padStart(2, '0')}`; }; // código de tempo mm:ss:quadro, como no Premiere
const tcL = v => { const f = S?.p.fps || 30, q = Math.round(v * f), s = Math.floor(q / f), d = n => String(n).padStart(2, '0'); return `${d(Math.floor(s / 3600))}:${d(Math.floor(s / 60) % 60)}:${d(s % 60)}:${d(q % f)}`; };
const contaQ = v => { const f = S.p.fps, q = Math.round(v * f), Q = Math.max(1, Math.round(duracao(S.p) * f)), s = Math.floor(q / f); return `${Math.min(q + 1, Q)} / ${Q} · ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
// prévia: velocidade, repetir e volume (só neste computador; o vídeo exportado sai em 1x)
let vel = +(localStorage.getItem('aurora-vel') || 1) || 1, repete = localStorage.getItem('aurora-loop') === '1', ferr = 'sel';
const travas = new Set(JSON.parse(localStorage.getItem('aurora-travas') || '[]')); // faixas travadas da linha do tempo
const vozA = () => S?.p.audios.find(a => a.faixa === 'voz');
const fmtNum = v => v.toFixed(1).replace('.', ',').replace('-', '−'), fmtDb = v => (v > 0 ? '+' : '') + fmtNum(v) + ' dB';
const mmss = s => `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(2).padStart(5, '0')}`;

const Cen = ligarCenarios({ $, el, aviso, tenta, janela, fecha }), Palcos = ligarPalcos({ $, el, ic, aviso, tenta, janela, fecha, Cen, Guarda });

// ---------- coluna dos programas ----------
// cores do Estúdio (estudio-icones.js): fundo escuro, borda fina e letras na cor; Ca e Ef pela regra de ícone novo (a cor sai do nome)
let recente = null; // o último projeto mexido: o Editor da coluna mostra a miniatura dele mesmo sem projeto aberto
const achaRecente = async () => { recente = (await Guarda.projetos()).sort((a, b) => b.p.mudadoEm - a.p.mudadoEm)[0] || null; pintaTrilho(); };

const CORES_APP = { ca: { letras: 'Ca', fg: '#ffb3b3', bg: '#330a0a', bg2: '#c41e1e' }, pa: { letras: 'Pa', fg: '#b3ffd9', bg: '#06291a', bg2: '#0a9c5a' }, ef: { desenho: ESTRELAS, fg: '#fff2a8', bg: '#332700', bg2: '#c49a00' } };
{ const b = $('#atalhos'); b.onclick = () => atalhos(); b.replaceChildren(el('span', { className: 'tr-ic at' }, ic('teclado', 20)), el('span', { textContent: 'Atalhos' })); }
function pintaTrilho() {
  const item = (v, icone, nome, dica = nome, f) => el('button', { className: 'tr' + (aba === v ? ' on' : ''), ...(f ? { onclick: f } : { 'data-ir': v }), title: dica, 'aria-current': aba === v ? 'page' : 'false' }, icone, el('span', { textContent: nome }));
  const au = el('span', { className: 'tr-au' }, el('span', { className: 'tr-ic ic', 'data-estudio-icone': 'au' }, el('span', { textContent: NOMES.sigla })), el('i', { className: 'selo', textContent: NOMES.selo })); const app = (o, selo, cl = '') => { const s = el('span', { className: 'tr-ic app' }); s.innerHTML = iconeApp(o); return selo ? el('span', { className: 'tr-au' }, s, el('i', { className: 'selo ' + cl, textContent: selo })) : s; };
  const mini = S ? ultimaMiniatura : null, ed = mini ? el('span', { className: 'tr-ic ed', style: `background-image:url("${mini}")` }) : el('span', { className: 'tr-ic ed sem' }, ic('editor', 18));
  const dicaEd = S ? `${NOMES.editor} · ${S.p.nome}` : 'Nova animação';
  $('#trilho').replaceChildren(item('inicio', au, NOMES.curto, `${NOMES.programa} (${NOMES.selo}) · ${NOMES.inicio}`), item('poses', app(CORES_APP.ca, 'BETA'), NOMES.poses),
    Object.assign(item('editor', ed, NOMES.editor, dicaEd, S ? null : tenta(editorNovo)), { className: 'tr' + (aba === 'editor' ? ' on' : '') + (S ? '' : ' apagado') }), item('cenarios', app(CORES_APP.pa, 'BETA'), NOMES.cenarios), item('efeitos', app(CORES_APP.ef, 'EM BREVE', 'breve'), NOMES.efeitos));
}
// painel pela direita (Sistema Celeste): título, X vermelho redondo no topo, entra da direita
function painelD(titulo, ...corpo) {
  const p = $('#painel'); p.replaceChildren(el('div', { className: 'pa-topo' }, el('h2', { textContent: titulo }), el('button', { className: 'x', title: 'Fechar', ariaLabel: 'Fechar', onclick: fechaPainel }, ic('x', 14))), el('div', { className: 'pa-corpo' }, ...corpo));
  p.hidden = false; p.classList.remove('sai'); requestAnimationFrame(() => p.classList.add('on'));
}
function fechaPainel() { const p = $('#painel'); if (p.hidden) return; p.classList.remove('on'); p.classList.add('sai'); setTimeout(() => { if (p.classList.contains('sai')) p.hidden = true; }, 200); }
const ATALHOS = [['Tocar', [[['Espaço'], 'Tocar e parar'], [['←', '→'], 'Um quadro · com Shift, dez'], [['Home', 'End'], 'Início e fim'], [['F'], 'Tela cheia']]],
  ['Editar', [[['1', '9'], 'Pose na agulha'], [['S'], 'Dividir na agulha'], [['Del'], 'Apagar o bloco'], [['Ctrl', 'Z'], 'Desfazer · Ctrl Y refaz'], [['Esc'], 'Tirar a seleção']]],
  ['Provador', [[['F'], 'Enquadrar'], [['+', '−'], 'Aproximar e afastar'], [['Esc'], 'Tirar a seleção']]], ['Geral', [[['?'], 'Abrir os atalhos']]]];
function atalhos() {
  painelD('Atalhos', ...ATALHOS.map(([g, l]) => el('div', { className: 'at-g' }, el('h4', { textContent: g }), el('dl', { className: 'atalhos' }, ...l.flatMap(([ks, t]) => [el('dt', {}, ...ks.flatMap((k, i) => [i ? (ks.length === 2 && /^\d$/.test(k) ? '–' : ' ') : null, el('kbd', { textContent: k })]).filter(Boolean)), el('dd', { textContent: t })])))),
    el('p', { className: 'fraco', textContent: 'Botão direito em projetos, personagens, poses e blocos abre mais opções.' }));
}

// ---------- abas ----------
function ir(v) {
  if (['editor'].includes(v) && !S) { aviso('Abra ou crie um projeto primeiro.'); v = 'inicio'; }
  sairNovo?.(); if (aba === 'cenarios' && v !== 'cenarios') Palcos.sai(); if (v !== 'editor') parar();
  if (aba === 'editor' && v !== 'editor' && S) { clearTimeout(salvar); salvar = 0; fazMini(); Guarda.salvar(S.p, { mini: ultimaMiniatura }); }
  aba = v; $$('main>section').forEach(s => s.classList.toggle('on', s.id === 's-' + v)); pintaTrilho();
  $('#proj').hidden = v === 'inicio' || !S; $('#exportar').hidden = v !== 'editor'; $('header').hidden = v !== 'editor';
  if (v === 'inicio') pintaLista(); if (v === 'poses') pintaPoses(); if (v === 'cenarios') Palcos.abre(); if (v === 'editor') Guarda.personagens().then(l => { listaPers = l.map(r => [r.id, r.nome]); pintaEditor(); });
  if (v === 'editor' && S) tenta(async () => { for (const a of S.p.audios) await carregaSom(a.arquivo); })();
}

// ---------- projetos ----------
// pastas de projetos: só neste navegador { pastas: [{ id, nome }], de: { idDoProjeto: idDaPasta } }
const Pastas = { ler() { try { return { pastas: [], de: {}, ...JSON.parse(localStorage.getItem('aurora-pastas') || '{}') }; } catch { return { pastas: [], de: {} }; } }, gravar(o) { localStorage.setItem('aurora-pastas', JSON.stringify(o)); } };
let pastaAt = '', ondeAt = 'nuvem'; // ao abrir, o Aurora mostra Na nuvem (pedido da dona, 11/12/2026)
async function nomeUnico(base, menos) { base = String(base ?? '').trim().slice(0, 120) || 'Sem título'; const usados = new Set((await Guarda.projetos()).filter(r => r.p.id !== menos).map(r => r.p.nome.toLowerCase())); if (!usados.has(base.toLowerCase())) return base;
  const raiz = base.replace(/\s*\(\d+\)$/, ''); for (let n = 1; ; n++) { const v = `${raiz} (${n})`; if (!usados.has(v.toLowerCase())) return v; } }
const quando = d => { const m = (Date.now() - d) / 6e4, dt = new Date(d), hh = dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); if (m < 1) return 'agora'; if (m < 60) return `há ${Math.floor(m)} min`; const ontem = new Date(); ontem.setDate(ontem.getDate() - 1); if (dt.toDateString() === new Date().toDateString()) return `hoje, ${hh}`; if (dt.toDateString() === ontem.toDateString()) return `ontem, ${hh}`; return dt.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '') + ', ' + hh; };
const inicial = n => el('i', { className: 'av', textContent: (n || '?').trim()[0]?.toUpperCase() || '?', title: n });
function moverPara(id, pasta) { const o = Pastas.ler(); if (pasta) o.de[id] = pasta; else delete o.de[id]; Pastas.gravar(o); pintaLista(); }
function novaPasta(depois) { const i = el('input', { className: 'campo', placeholder: 'Ex.: Episódio 5', maxLength: 60, ariaLabel: 'Nome da pasta' }); janela('Nova pasta', [i], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Criar', onclick: () => { const o = Pastas.ler(), id = 'pa' + Date.now().toString(36); o.pastas.push({ id, nome: i.value.trim() || 'Pasta nova' }); Pastas.gravar(o); fecha(); depois ? depois(id) : pintaLista(); } })]); setTimeout(() => i.focus(), 50); }
function renomeia(titulo, atual, f) { const i = el('input', { className: 'campo', value: atual, maxLength: 120, ariaLabel: titulo }); const ok = tenta(async () => { await f(i.value.trim() || atual); fecha(); }); i.onkeydown = e => { if (e.key === 'Enter') ok(); }; janela(titulo, [i], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Salvar', onclick: ok })]); setTimeout(() => { i.focus(); i.select(); }, 50); }
const apagaProjeto = r => janela('Apagar este projeto?', [el('p', { textContent: Nuvem.esta('aurora', r.p.id) ? `"${r.p.nome}" sai deste computador, mas continua na nuvem.` : `"${r.p.nome}" só existe neste computador e não volta.` })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt perigo', textContent: 'Apagar', onclick: tenta(async () => { if (S?.p.id === r.p.id) S = null; await Guarda.apagar(r.p.id); fecha(); pintaLista(); }) })]);
function menuProjeto(e, r) {
  const o = Pastas.ler();
  menu(e, [{ t: 'Abrir', ic: 'abrir', f: tenta(() => abrir(r.p.id)) }, { t: 'Renomear', ic: 'lapis', f: () => renomeia('Renomear projeto', r.p.nome, async n => { n = await nomeUnico(n, r.p.id); await Guarda.salvar({ ...r.p, nome: n }, { mini: r.mini }); if (S?.p.id === r.p.id) S.faz('renomear', { nome: n }); pintaLista(); }) },
    { t: 'Duplicar', ic: 'copiar', f: tenta(async () => { await salvaJa(); const n = { ...structuredClone(r.p), id: 'p' + Math.random().toString(36).slice(2, 9), nome: await nomeUnico(r.p.nome), criadoEm: Date.now(), mudadoEm: Date.now(), criadoPor: AUTOR, mudadoPor: AUTOR }; await Guarda.salvar(n, { mini: r.mini }); if (o.de[r.p.id]) moverPara(n.id, o.de[r.p.id]); else pintaLista(); aviso('Projeto duplicado.'); }) }, '-',
    ...o.pastas.filter(x => x.id !== o.de[r.p.id]).map(x => ({ t: 'Mover para ' + x.nome, ic: 'pastaF', f: () => moverPara(r.p.id, x.id) })),
    o.de[r.p.id] ? { t: 'Tirar da pasta', ic: 'pastaF', f: () => moverPara(r.p.id, '') } : null, { t: 'Mover para pasta nova…', ic: 'pasta', f: () => novaPasta(id => moverPara(r.p.id, id)) }, '-',
    Nuvem.esta('aurora', r.p.id) ? { t: 'Tirar da nuvem', ic: 'nuvem', f: () => tiraDaNuvem(r) } : { t: 'Salvar na nuvem', ic: 'nuvem', f: () => sobeProjeto(r) }, '-',
    { t: 'Apagar', ic: 'lixo', perigo: true, f: () => apagaProjeto(r) }]);
}
// ---------- NUVEM (mesma do Animador): o botão de nuvem manda; depois, cada salvar vai sozinho ----------
const pegaArq = n => Guarda.arquivo(n), pegaPers = id => id === 'problems' ? null : Guarda.personagem(id);
const erroNuvem = e => { aviso(Nuvem.ehLogin(e) ? 'Entre com a sua conta do Estúdio para usar a nuvem.' : 'Nuvem: ' + (e.message || e), true); };
async function sobeProjeto(r, forca) {
  if (S?.p.id === r.p.id) { await salvaJa(true); r = await Guarda.abrir(r.p.id); }
  aviso('Mandando "' + r.p.nome + '" para a nuvem…');
  try { await Nuvem.mandaProjeto(r.p, r.mini, pegaArq, { forca, andou: m => aviso(m), pegaPers }); aviso('"' + r.p.nome + '" está na nuvem. Daqui para frente, cada salvar vai sozinho.'); if (S?.p.id === r.p.id) poeSalvo('Salvo na nuvem', 'nuvem'); if (aba === 'inicio') pintaLista(); }
  catch (e) { if (e.tipo === 'conflito') return conflito(r); erroNuvem(e); }
}
function conflito(r) { janela('Tem uma versão mais nova na nuvem', [el('p', { textContent: `Alguém salvou "${r.p.nome}" na nuvem depois de você. Escolha qual fica.` })],
  [el('button', { className: 'bt', textContent: 'Trazer a da nuvem', onclick: tenta(async () => { fecha(); await abreDaNuvem({ id: r.p.id }, true); }) }), el('button', { className: 'bt p', textContent: 'Salvar a minha por cima', onclick: () => { fecha(); sobeProjeto(r, true); } })]); }
const tiraDaNuvem = r => janela('Tirar da nuvem?', [el('p', { textContent: `"${r.p.nome}" sai da nuvem da equipe e continua neste computador.` })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }),
  el('button', { className: 'bt perigo', textContent: 'Tirar da nuvem', onclick: tenta(async () => { fecha(); try { await Nuvem.tira('aurora', r.p.id); aviso('Saiu da nuvem. Ficou neste computador.'); if (S?.p.id === r.p.id) poeSalvo('Salvo neste computador'); pintaLista(); } catch (e) { erroNuvem(e); } }) })]);
// abrir um projeto da nuvem: se este computador já tem a mesma versão, abre a daqui; senão, traz da nuvem
async function abreDaNuvem(it, forca) {
  const local = await Guarda.abrir(it.id);
  if (!forca && local && Nuvem.esta('aurora', it.id) && (!it.mod || (JSON.parse(localStorage.getItem('aurora-nuvem') || '{}').aurora?.[it.id] || 0) >= it.mod)) return abrir(it.id);
  aviso('Trazendo da nuvem…'); if (S?.p.id === it.id) { S = null; }
  try { const { p, mini } = await Nuvem.baixaProjeto(it.id, async n => !!(await Guarda.arquivo(n)), (n, b) => Guarda.porArquivo(n, b), { temPers: async i => i === 'problems' || !!(await Guarda.personagem(i)), poePers: reg => Guarda.salvarPersonagem(reg) }); await Guarda.salvar(p, { mini }); await abrir(p.id); }
  catch (e) { erroNuvem(e); }
}
let listaNuvem = null, subindo = 0;
// cada salvar de projeto que já está na nuvem também vai para lá (alguns segundos depois, para não mandar a cada mexida)
function sobeSozinho() { if (!S || !Nuvem.esta('aurora', S.p.id)) return; clearTimeout(subindo); const id = S.p.id;
  subindo = setTimeout(async () => { const r = await Guarda.abrir(id); if (!r) return; if (S?.p.id === id) poeSalvo('Salvando na nuvem…', 'nuvem');
    try { await Nuvem.mandaProjeto(r.p, r.mini, pegaArq, { pegaPers }); if (S?.p.id === id) poeSalvo('Salvo na nuvem', 'nuvem'); } catch (e) { if (S?.p.id === id) poeSalvo('Só neste computador (a nuvem não salvou)'); if (e.tipo === 'conflito') conflito(r); else erroNuvem(e); } }, 4000); }
// tamanho do projeto: o próprio projeto, a miniatura e os arquivos que ele usa (som, imagem, vídeo); guardado por versão do projeto
const tamanhos = new Map();
async function tamanhoDe(r) {
  const ch = r.p.id + '|' + r.p.mudadoEm; if (tamanhos.has(ch)) return tamanhos.get(ch);
  let n = JSON.stringify(r.p).length + (r.mini?.length || 0); const nomes = new Set([...(r.p.audios || []), ...(r.p.midia || [])].map(a => a.arquivo).filter(Boolean));
  for (const k of nomes) { try { n += (await Guarda.arquivo(k))?.size || 0; } catch { } }
  tamanhos.set(ch, n); return n;
}
const fmtTam = n => n >= 1e9 ? (n / 1e9).toFixed(1).replace('.', ',') + ' GB' : n >= 1e6 ? (n / 1e6 >= 10 ? Math.round(n / 1e6) : (n / 1e6).toFixed(1).replace('.', ',')) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
const CORES_PASTA = ['#8e8e93', '#ff5f57', '#ffbd2e', '#28c840', '#3d8bf0', '#bf5af2'];
// avatar: a foto de quem está logado; dos outros, a letra numa cor que sai do nome
const quemE = n => !n || n === 'Neste computador' || n === 'Sem nome' ? (AUTOR !== 'Neste computador' ? AUTOR : 'Você') : n;
const avatar = n => { const nome = quemE(n).trim(); if (FOTO && (nome === AUTOR || nome === 'Você')) return el('img', { className: 'av', src: FOTO, alt: '', referrerPolicy: 'no-referrer', title: nome, onerror: e => e.target.replaceWith(el('i', { className: 'av', style: '--h:210', textContent: nome[0]?.toUpperCase() || '?' })) }); let h = 0; for (const c of nome) h = (h * 31 + c.charCodeAt(0)) >>> 0; return el('i', { className: 'av', style: `--h:${h % 360}`, textContent: nome[0]?.toUpperCase() || '?', title: nome }); };
// ABA NA NUVEM: os projetos da equipe, com a foto e o nome de quem mandou
async function pintaNuvem(q) {
  const caixa = $('#lista'); if (!listaNuvem) caixa.replaceChildren(el('div', { className: 'nada grande' }, ic('nuvem', 34), el('b', { textContent: 'Olhando a nuvem…' })));
  let l; try { l = listaNuvem = (await Nuvem.lista('aurora')).sort((a, b) => (b.mod || 0) - (a.mod || 0)); } catch (e) { if (ondeAt === 'nuvem') caixa.replaceChildren(el('div', { className: 'nada grande' }, ic('nuvem', 34), el('b', { textContent: 'A nuvem não abriu' }), el('span', { textContent: Nuvem.ehLogin(e) ? 'Entre com a sua conta do Estúdio para ver os projetos da equipe.' : e.message }))); return; }
  if (ondeAt !== 'nuvem') return; $('#onde .nuvem em')?.replaceChildren(String(l.length));
  if (q) l = l.filter(it => (it.nome || '').toLowerCase().includes(q));
  if (!l.length) return caixa.replaceChildren(el('div', { className: 'nada grande' }, ic('nuvem', 34), el('b', { textContent: q ? 'Nenhum projeto com esse nome' : 'Nenhum projeto na nuvem ainda' }), el('span', { textContent: q ? 'Tente outra palavra.' : 'Clique na nuvem de um projeto (ou botão direito › Salvar na nuvem) para mandar.' })));
  const cartao = it => { const th = el('span', { className: 'th' }), quem = el('span', { className: 'quem' }, el('i', { className: 'av', style: '--h:210', textContent: '…' }), el('span', { textContent: '' }));
    Nuvem.mini(it.id).then(u => { if (u) { th.style.setProperty('--mini', `url(${u})`); th.classList.add('tem'); } });
    if (it.por) window.EstudioConta?.quem?.(it.por).then(x => { if (!x) return; const nome = x.nome || 'Alguém'; quem.title = 'Mandado por ' + nome; quem.replaceChildren(x.foto ? el('img', { className: 'av', src: x.foto, alt: '', referrerPolicy: 'no-referrer' }) : el('i', { className: 'av', style: '--h:210', textContent: nome[0].toUpperCase() }), el('span', { textContent: nome })); });
    th.append(quem, el('span', { className: 'onde nuvem', title: 'Na nuvem da equipe' }, ic('nuvem', 13)));
    const r = { p: { id: it.id, nome: it.nome || 'Sem título' } };
    return el('div', { className: 'cd', oncontextmenu: e => menu(e, [{ t: 'Abrir', ic: 'abrir', f: () => abreDaNuvem(it) }, '-', { t: 'Tirar da nuvem', ic: 'nuvem', perigo: true, f: () => tiraDaNuvem(r) }]) },
      el('button', { className: 'abre', onclick: () => abreDaNuvem(it), title: 'Abrir ' + r.p.nome }, th, el('div', { className: 'in' }, el('b', { textContent: r.p.nome }), el('p', { className: 'meta', textContent: it.mod ? quando(it.mod) : '' }), el('em', { className: 'tam', textContent: it.tam ? fmtTam(it.tam) : '' }))),
      el('button', { className: 'mais', title: 'Mais opções', onclick: e => menu(e, [{ t: 'Abrir', ic: 'abrir', f: () => abreDaNuvem(it) }, '-', { t: 'Tirar da nuvem', ic: 'nuvem', perigo: true, f: () => tiraDaNuvem(r) }]) }, ic('mais3', 16))); };
  caixa.replaceChildren(el('h2', { className: 'sec' }, 'Na nuvem da equipe', el('span', { className: 'dica', textContent: `· ${l.length} ${l.length === 1 ? 'projeto' : 'projetos'}` })), el('div', { className: 'gr' }, ...l.map(cartao)));
}
async function pintaLista() {
  achaRecente();
  await salvaJa(); const q = $('#busca').value.trim().toLowerCase(), ord = $('#ordem').value, o = Pastas.ler();
  if (pastaAt && !o.pastas.some(x => x.id === pastaAt)) pastaAt = '';
  const todos = (await Guarda.projetos()).sort((a, b) => ord === 'nome' ? a.p.nome.localeCompare(b.p.nome, 'pt') : ord === 'criado' ? a.p.criadoEm - b.p.criadoEm : b.p.mudadoEm - a.p.mudadoEm);
  $('#onde').replaceChildren(...[['local', 'pc', 'Neste computador', todos.length], ['nuvem', 'nuvem', 'Na nuvem', listaNuvem ? listaNuvem.length : '–']].map(([v, i, t, n]) => el('button', { className: v + (ondeAt === v ? ' on' : ''), onclick: () => { ondeAt = v; pintaLista(); } }, ic(i, 15), t, el('em', { textContent: n }))));
  $('#pastas').hidden = true;
  if (ondeAt === 'nuvem') { pintaNuvem(q); return pintaPersonagens(); }
  const dentro = id => todos.filter(r => o.de[r.p.id] === id), soltos = todos.filter(r => !o.pastas.some(x => x.id === o.de[r.p.id]));
  // CARTÃO no jeito do Animador: miniatura com quem fez (em cima à esquerda) e onde está (à direita); nome; quando · quadros · tamanho do quadro; o peso do projeto no canto
  const cartao = r => { const p = r.p, th = el('span', { className: 'th' }); if (r.mini) { th.style.setProperty('--mini', `url(${r.mini})`); th.classList.add('tem'); }
    const cri = quemE(p.criadoPor || p.mudadoPor), mud = quemE(p.mudadoPor), outro = cri !== mud;
    th.append(el('span', { className: 'quem', title: outro ? `Criado por ${cri} · editado por último por ${mud}` : `Criado por ${cri}` }, ...(outro ? [avatar(cri), avatar(mud)] : [avatar(cri)]), el('span', { textContent: cri })),
      Nuvem.esta('aurora', p.id) ? el('span', { className: 'onde nuvem', title: 'Na nuvem da equipe (e neste computador)' }, ic('nuvem', 13)) : el('span', { className: 'onde local', title: 'Só neste computador' }, ic('pc', 13)));
    const pv = converter(p), Q = Math.round(duracao(pv) * pv.fps), tam = el('em', { className: 'tam' });
    tamanhoDe(r).then(n => { tam.textContent = fmtTam(n); tam.title = 'Tamanho do projeto com os sons, imagens e vídeos'; });
    return el('div', { className: 'cd', draggable: true, ondragstart: e => { e.dataTransfer.setData('aurora/projeto', p.id); e.dataTransfer.effectAllowed = 'move'; }, oncontextmenu: e => menuProjeto(e, r) },
      el('button', { className: 'abre', onclick: tenta(() => abrir(p.id)), title: 'Abrir ' + p.nome }, th, el('div', { className: 'in' }, el('b', { textContent: p.nome }), el('p', { className: 'meta', title: new Date(p.mudadoEm).toLocaleString('pt-BR') }, `${quando(p.mudadoEm)} · ${Q} quadros · ${p.largura}×${p.altura}`), tam)),
      Nuvem.esta('aurora', p.id) ? null : el('button', { className: 'sobe', title: 'Salvar na nuvem', ariaLabel: 'Salvar ' + p.nome + ' na nuvem', onclick: e => { e.stopPropagation(); sobeProjeto(r); } }, ic('nuvem', 15)),
      el('button', { className: 'mais', title: 'Mais opções', ariaLabel: 'Mais opções de ' + p.nome, onclick: e => menuProjeto(e, r) }, ic('mais3', 16))); };
  // PASTA: mosaico com até 3 miniaturas, bolinha de cor, nome, quantas animações, ⋮ e quando mudou; arrastar um projeto em cima move
  const menuPasta = (e, x) => menu(e, [{ t: 'Abrir', ic: 'abrir', f: () => { pastaAt = x.id; pintaLista(); } }, { t: 'Renomear', ic: 'lapis', f: () => renomeia('Renomear pasta', x.nome, async v => { const z = Pastas.ler(); z.pastas.find(y => y.id === x.id).nome = v; Pastas.gravar(z); pintaLista(); }) },
    ...CORES_PASTA.map((c, k) => ({ t: ['Cinza', 'Vermelho', 'Amarelo', 'Verde', 'Azul', 'Roxo'][k], ic: 'pastaF', f: () => { const z = Pastas.ler(); z.pastas.find(y => y.id === x.id).cor = c; Pastas.gravar(z); pintaLista(); } })), '-',
    { t: 'Apagar pasta', ic: 'lixo', perigo: true, f: () => { const z = Pastas.ler(); z.pastas = z.pastas.filter(y => y.id !== x.id); for (const k in z.de) if (z.de[k] === x.id) delete z.de[k]; Pastas.gravar(z); if (pastaAt === x.id) pastaAt = ''; pintaLista(); aviso('Pasta apagada. As animações voltaram para fora dela.'); } }]);
  const cartaoPasta = x => { const l = dentro(x.id), minis = l.filter(r => r.mini).slice(0, 3), m = el('span', { className: 'mos' + (minis.length < 2 ? ' um' : '') }, ...(minis.length ? minis : [null]).map(r => { const c = el('i'); if (r) c.style.backgroundImage = `url(${r.mini})`; else c.append(ic('pastaF', 30)); return c; }));
    const b = el('div', { className: 'cd cp-pasta', oncontextmenu: e => menuPasta(e, x) }, el('button', { className: 'abre', onclick: () => { pastaAt = x.id; pintaLista(); }, title: 'Abrir a pasta ' + x.nome }, m, el('div', { className: 'in' }, el('b', {}, el('i', { className: 'bol', style: `background:${x.cor || CORES_PASTA[0]}` }), el('span', { textContent: x.nome })), el('em', { className: 'qt', textContent: `${l.length} ${l.length === 1 ? 'animação' : 'animações'}` }), el('p', { className: 'meta', textContent: l.length ? 'mudou ' + quando(Math.max(...l.map(r => r.p.mudadoEm))) : 'vazia' }))),
      el('button', { className: 'mais', title: 'Mais opções', ariaLabel: 'Mais opções da pasta ' + x.nome, onclick: e => menuPasta(e, x) }, ic('mais3', 16)));
    b.ondragover = e => { if (e.dataTransfer.types.includes('aurora/projeto')) { e.preventDefault(); b.classList.add('solta'); } }; b.ondragleave = () => b.classList.remove('solta'); b.ondrop = e => { e.preventDefault(); e.stopPropagation(); b.classList.remove('solta'); moverPara(e.dataTransfer.getData('aurora/projeto'), x.id); }; return b; };
  const sec = (tit, dica, ...f) => [el('h2', { className: 'sec' }, tit, dica ? el('span', { className: 'dica', textContent: '· ' + dica }) : null, ...f)];
  const grade = (l, cl = '') => el('div', { className: 'gr ' + cl }, ...l);
  const nada = (icone, t1, t2) => el('div', { className: 'nada grande' }, ic(icone, 34), el('b', { textContent: t1 }), el('span', { textContent: t2 }));
  let corpo;
  if (q) { const l = todos.filter(r => r.p.nome.toLowerCase().includes(q)); corpo = l.length ? [...sec('Resultados', `${l.length} ${l.length === 1 ? 'animação' : 'animações'}`), grade(l.map(cartao))] : [nada('busca', 'Nenhuma animação com esse nome', 'Tente outra palavra.')]; }
  else if (pastaAt) { const x = o.pastas.find(y => y.id === pastaAt), l = dentro(pastaAt);
    corpo = [el('div', { className: 'volta-pasta' }, el('button', { className: 'bt', onclick: () => { pastaAt = ''; pintaLista(); } }, ic('seta_dir', 14), 'Todas'), el('i', { className: 'bol', style: `background:${x.cor || CORES_PASTA[0]}` }), el('h2', { textContent: x.nome }), el('span', { className: 'dica', textContent: `${l.length} ${l.length === 1 ? 'animação' : 'animações'}` })),
      l.length ? grade(l.map(cartao)) : nada('pastaF', 'Pasta vazia', 'Arraste animações para cá ou use o botão direito › Mover para.')]; }
  else if (!todos.length) corpo = [nada('projetos', 'Nenhuma animação ainda', 'Comece pelo Criar animação ou solte aqui um áudio, imagem ou vídeo.')];
  else corpo = [...sec('Continuar de onde parou'), grade([...todos].sort((a, b) => b.p.mudadoEm - a.p.mudadoEm).slice(0, 4).map(cartao)),
    ...sec('Pastas', 'clique para abrir', el('div', { className: 'esp' }), el('button', { className: 'lk', onclick: () => novaPasta() }, ic('mais', 13), 'Nova pasta')),
    o.pastas.length ? grade(o.pastas.map(cartaoPasta), 'pas') : el('p', { className: 'fraco', textContent: 'Nenhuma pasta ainda. Crie uma para separar episódios, Shorts e testes.' }),
    ...sec('Fora de pastas', `${soltos.length} ${soltos.length === 1 ? 'animação' : 'animações'}`), soltos.length ? grade(soltos.map(cartao)) : el('p', { className: 'fraco', textContent: 'Todas as animações estão em pastas.' })];
  $('#lista').replaceChildren(...corpo);
  pintaPersonagens();
}
async function pintaPersonagens() {
  const esc = await Guarda.escondidos(), ls = [{ id: 'problems' }, ...await Guarda.personagens()].filter(r => !esc.includes(r.id));
  $('#lb-pers').replaceChildren(...await Promise.all(ls.map(async r => { const P = personagens[r.id] ??= await obtem(r.id), c = el('canvas', { width: 120, height: 120 }); Poses.recorte(c, P, Poses.daPose(P, P.padrao), Poses.caixaRosto(P)); return el('button', { className: 'lp', title: 'Abrir ' + P.nome + ' no Camarim', onclick: tenta(async () => { await Poses.escolher(r.id); ir('poses'); }) }, c, el('span', { textContent: P.nome })); })));
}
async function comeca(p) {
  p = converter(p);
  const ruim = conferir(p); if (ruim.length) throw Error('Projeto com problema: ' + ruim[0]);
  for (const e of p.elenco) personagens[e.personagem] ??= await obtem(e.personagem);
  for (const a of p.audios) await carregaSom(a.arquivo);
  for (const m of p.midia || []) if (m.tipo !== 'audio') await Midia.carrega(m).catch(e => aviso(e.message, true));
  { const k = 960 / Math.max(p.largura, p.altura); $('#palco').width = Math.round(p.largura * k); $('#palco').height = Math.round(p.altura * k); }
  S = new Sessao(p, { personagens, sons, autor: AUTOR }); t = 0; sel = null; S.ouvir.add(q => { if (toca && ['mixer', 'mudarAudio', 'audio', 'tirarAudio', 'opcao'].includes(q)) { const v = t; parar(); t = v; tocar(); } agendaSalvar(); if (sel && !item()) sel = null; pintaEditor(); }); $('#proj-nome').value = p.nome; if (Nuvem.esta('aurora', p.id)) poeSalvo('Salvo na nuvem', 'nuvem'); else poeSalvo('Salvo neste computador'); ultimaMiniatura = null; setTimeout(poeAreas, 50);
}
const abrir = async id => { await salvaJa(); const r = await Guarda.abrir(id); if (!r) throw Error('projeto não encontrado'); await comeca(r.p); ultimaMiniatura = r.mini || fazMini(); ir('editor'); };
/** Projeto novo. deitado = Vídeo 16:9; o = { largura, altura, fps, nome, personagem } para o personalizado. */
const novo = async (deitado, voz, o = {}) => { await salvaJa(); const W = o.largura || (deitado ? 1920 : 1080), H = o.altura || (deitado ? 1080 : 1920);
  const p = novoProjeto({ nome: await nomeUnico(o.nome || (W > H ? 'Vídeo' : 'Short')), autor: AUTOR, largura: W, altura: H, fps: o.fps || 30, personagem: o.personagem || 'problems' });
  p.elenco[0] = { ...p.elenco[0], x: W / 2, y: Math.round(H * 1.0833), escala: +(1.05 * H / 1920).toFixed(3) }; // o mesmo enquadramento do Short em qualquer tamanho
  await comeca(p); await salvaJa(true); ir('editor'); if (voz) $('#arq-voz').click(); };
const FORMATOS = [['short', 'Vertical 9:16', 1080, 1920], ['video', 'Deitado 16:9', 1920, 1080], ['quad', 'Quadrado 1:1', 1080, 1080], ['retrato', 'Retrato 4:5', 1080, 1350], ['proprio', 'Tamanho próprio', 0, 0]];
async function criar() {
  const pronta = (icone, tit, sub, f) => el('button', { className: 'cr-p', onclick: tenta(async () => { fecha(); await f(); }) }, el('span', { className: 'cm-f' }, ic(icone, 22)), el('b', { textContent: tit }), el('small', { textContent: sub }));
  const regs = await Guarda.personagens(), nome = el('input', { className: 'campo', placeholder: 'Sem nome', maxLength: 120, ariaLabel: 'Nome' });
  const fmt = el('select', { className: 'campo', ariaLabel: 'Formato' }, ...FORMATOS.map(([v, t, w, h]) => el('option', { value: v, textContent: w ? `${t} · ${w} × ${h}` : t })));
  const num = (v, r) => el('input', { className: 'campo', type: 'number', min: 240, max: 3840, step: 2, value: v, ariaLabel: r }), lw = num(1080, 'Largura'), lh = num(1920, 'Altura'), proprio = el('div', { className: 'cr-wh', hidden: true }, lw, el('span', { textContent: '×' }), lh);
  fmt.onchange = () => { proprio.hidden = fmt.value !== 'proprio'; };
  const fps = el('select', { className: 'campo', ariaLabel: 'Quadros por segundo' }, ...[24, 30, 60].map(v => el('option', { value: v, textContent: v + ' quadros por segundo', selected: v === 30 })));
  const pers = el('select', { className: 'campo', ariaLabel: 'Personagem' }, el('option', { value: 'problems', textContent: personagens.problems.nome }), ...regs.map(r => el('option', { value: r.id, textContent: r.nome })));
  const campo = (t, x) => el('label', { className: 'cr-c' }, el('span', { textContent: t }), x);
  const cria = tenta(async () => { const f = FORMATOS.find(x => x[0] === fmt.value), W = f[2] || Math.round(+lw.value / 2) * 2, H = f[3] || Math.round(+lh.value / 2) * 2;
    if (!(W >= 240 && H >= 240 && W <= 3840 && H <= 3840)) throw Error('O tamanho vai de 240 a 3840.'); if (pers.value !== 'problems') personagens[pers.value] ??= await obtem(pers.value);
    fecha(); await novo(false, false, { nome: nome.value.trim(), largura: W, altura: H, fps: +fps.value, personagem: pers.value }); });
  const d = janela('Criar animação', [el('h3', { className: 'cr-t', textContent: 'Prontas' }), el('div', { className: 'cr-ps' }, pronta('short', 'Short', '9:16 · 1080 × 1920', () => novo(false)), pronta('video', 'Vídeo', '16:9 · 1920 × 1080', () => novo(true)), pronta('voz', 'Pela voz', 'Short montado pelo áudio', () => novo(false, true))),
    el('h3', { className: 'cr-t', textContent: 'Personalizada' }), el('div', { className: 'cr-f' }, campo('Nome', nome), campo('Formato', fmt), proprio, campo('Ritmo', fps), campo('Personagem', pers))],
    [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Criar', onclick: cria })]);
  d.classList.add('larga', 'criar'); }
// Nova animação: clicar fora, no X ou Esc fecha e começa no padrão; a coluna da esquerda fica livre para sair sem criar nada
let sairNovo = null;
async function editorNovo() {
  if (sairNovo) return;
  aba = 'editor'; $$('main>section').forEach(x => x.classList.toggle('on', x.id === 's-editor')); pintaTrilho(); $('#proj').hidden = true; $('#exportar').hidden = true; $('header').hidden = true;
  const ICF = { short: 'short', video: 'video', quad: 'tela', retrato: 'imagem' }, base = await nomeUnico('Sem título'); let fmt = 'short', foi = false;
  const nome = el('input', { className: 'campo', placeholder: base, maxLength: 120, ariaLabel: 'Nome da animação', onkeydown: e => { if (e.key === 'Enter') fecha(); } });
  const ops = FORMATOS.filter(f => f[2]).map(([v, tt, w, h]) => el('button', { className: 'cr-p' + (v === fmt ? ' on' : ''), onclick: e => { fmt = v; ops.forEach(b => b.classList.toggle('on', b === e.currentTarget)); } }, el('span', { className: 'cm-f' }, ic(ICF[v], 20)), el('b', { textContent: tt }), el('small', { textContent: `${w} × ${h}` })));
  const vai = tenta(async () => { if (foi) return; foi = true; sairNovo = null; const f = FORMATOS.find(x => x[0] === fmt); await novo(false, false, { nome: nome.value.trim() || base, largura: f[2], altura: f[3] }); });
  const d = janela('Nova animação', [el('label', { className: 'cr-c' }, el('span', { textContent: 'Nome' }), nome), el('h3', { className: 'cr-t', textContent: 'Formato' }), el('div', { className: 'cr-ps fmt4' }, ...ops), el('p', { className: 'fraco', textContent: 'Fechar começa como Short, com este nome.' })], [el('button', { className: 'bt p', textContent: 'Começar', onclick: fecha })], false);
  const veu = el('div', { className: 'veu-novo', onclick: fecha }), esc = e => { if (e.key === 'Escape') { e.preventDefault(); fecha(); } }, limpa = () => { veu.remove(); removeEventListener('keydown', esc, true); };
  veu.style.left = $('#trilho').getBoundingClientRect().right + 'px'; document.body.append(veu); addEventListener('keydown', esc, true);
  d.prepend(el('button', { className: 'x', title: 'Fechar', ariaLabel: 'Fechar', onclick: fecha }, ic('x', 14)));
  sairNovo = () => { foi = true; sairNovo = null; d.onclose = null; limpa(); fecha(); };
  d.classList.add('criar', 'novo'); d.onclose = () => { d.onclose = null; limpa(); vai(); }; setTimeout(() => nome.focus());
}
function agendaSalvar() { poeSalvo('Salvando…'); clearTimeout(salvar); salvar = setTimeout(tenta(() => salvaJa(true)), 500); }
// miniatura = o quadro onde a agulha está (o que a pessoa está vendo); no começo do projeto, o de 1 s
function fazMini() { if (!S) return null; const k = 320 / Math.max(S.p.largura, S.p.altura), c = el('canvas', { width: Math.round(S.p.largura * k), height: Math.round(S.p.altura * k) }), d = duracao(S.p);
  quadro(c.getContext('2d'), S.p, personagens, estado(S.p, personagens, t > 0 ? Math.min(t, d) : Math.min(1, d / 3)), Midia.recursos); return ultimaMiniatura = c.toDataURL('image/jpeg', .8); }
async function salvaJa(forca) { if (!S || !forca && !salvar) return; clearTimeout(salvar); salvar = 0; fazMini(); await Guarda.salvar(S.p, { mini: ultimaMiniatura }); pintaTrilho(); if (Nuvem.esta('aurora', S.p.id)) sobeSozinho(); else poeSalvo('Salvo neste computador'); }
// onde o projeto está: neste computador (laranja, com o computador) ou na nuvem (azul leve, com a nuvem)
const poeSalvo = (txt, onde = 'local') => { const e = $('#salvo'); e.className = 'salvo ' + onde; e.title = onde === 'local' ? 'Este projeto fica só neste computador' : 'Este projeto fica na nuvem da equipe'; e.replaceChildren(ic(onde === 'local' ? 'pc' : 'nuvem', 13), el('span', { textContent: txt })); };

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
  const ini = ctxAudio.currentTime + .05, t0 = t, m = montaMistura(ctxAudio, S.p, sons, mestre, t0, ini, vel);
  toca = { nos: m.fontes, med: Object.fromEntries(Som.FAIXAS.map(f => { const a = ctxAudio.createAnalyser(); a.fftSize = 2048; m.faixas[f].connect(a); return [f, a]; })), faixas: m.faixas }; poeTocar(true); const eu = toca, atraso = ctxAudio.outputLatency || 0;
  const passo = () => { if (toca !== eu) return; t = Math.max(t0, t0 + (ctxAudio.currentTime - ini - atraso) * vel); if (t >= duracao(S.p)) { t = duracao(S.p); parar(); if (repete) { t = 0; tocar(); return; } } pintaTempo(); if (toca === eu) requestAnimationFrame(passo); }; requestAnimationFrame(passo);
}
// ---------- player de tela cheia (só a prévia, como o do YouTube) ----------
const ganho = ctxAudio.createGain(); ganho.connect(ctxAudio.destination);
// a mistura passa por aqui antes do volume do player; os medidores do Áudio total leem deste ponto (o volume do player não muda a medida)
const mestre = ctxAudio.createGain(); mestre.connect(ganho);
const medePico = ctxAudio.createAnalyser(); medePico.fftSize = 2048; mestre.connect(medePico);
const medeK = ctxAudio.createAnalyser(); medeK.fftSize = 32768; { const a = ctxAudio.createBiquadFilter(), b = ctxAudio.createBiquadFilter(); a.type = 'highshelf'; a.frequency.value = 1682; a.gain.value = 4; b.type = 'highpass'; b.frequency.value = 38; b.Q.value = .5; mestre.connect(a).connect(b).connect(medeK); }
const vaiPara = (v, continuar) => { parar(); t = Math.min(duracao(S.p), Math.max(0, v)); pintaTempo(); if (continuar) tocar(); };
const Pl = ligarPlayer({ pal: $('.pal'), canvas: $('#palco'), el, ganho, tam: () => [S?.p.largura || 1080, S?.p.altura || 1920], tocar: () => tocar(), tocando: () => !!toca, tempo: () => t, vai: vaiPara, dur: () => duracao(S.p), fps: () => S.p.fps, repinta: () => pintaTempo(), titulo: () => S?.p.nome || '', previa: (c, v) => { if (S) quadro(c.getContext('2d'), S.p, personagens, estado(S.p, personagens, v), Midia.recursos); } });
function parar() { Midia.pausa(); if (!toca) return; for (const n of toca.nos) try { n.stop(); } catch { } toca = null; poeTocar(false); }
function poeTocar(on) { for (const b of [$('#tocar'), $('#tl-tocar')]) { b.replaceChildren(ic(on ? 'pausa' : 'tocar', 16)); b.ariaLabel = on ? 'Parar' : 'Tocar'; } }

// ---------- poses ----------
const obtem = async id => { if (id === 'problems') return Poses.comMinhas(await carregarPersonagem(id)); const r = await Guarda.personagem(id); if (!r) throw Error('o personagem deste projeto não está neste computador'); return Poses.comMinhas(await montarImportado(r)); };
Poses.liga({ $, el, tenta, aviso, janela, fecha, personagens, obtem, adm: () => ADM, aoMudar: () => { rapChave = ''; if (aba === 'inicio') pintaPersonagens(); } });
const { cartaoPose, rotulo } = Poses, pintaPoses = tenta(Poses.pinta);

// ---------- música e efeitos (A2 e A3) ----------
const FX = { voz: ['A1', 'Voz', '#25a184', 'voz'], musica: ['A2', 'Música', '#22948a', 'musica'], efeitos: ['A3', 'Efeitos', '#2b9c7a', 'efeito'] };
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
  aviso(faixa === 'musica' ? 'Música posta, 18 dB abaixo da voz. Puxe as pontas para aparar.' : 'Efeito posto na agulha, no volume certo.');
}
let somPara = 'musica'; const escolheSom = fx => { somPara = fx; $('#arq-som').click(); };
function ondaDe(a, w, cor) {
  const c = el('canvas', { width: Math.max(1, Math.min(8000, Math.ceil(w))), height: 36 }), x = c.getContext('2d'), s = sons[a.arquivo]; if (!s) return c;
  const am = s.amostras, de = Math.floor((a.corte || 0) * s.taxa), n = Math.max(1, Math.floor(a.duracao * s.taxa)), q = n / c.width;
  x.fillStyle = 'rgba(214,255,240,.85)'; for (let i = 0; i < c.width; i++) { let m = 0; const o = de + Math.floor(i * q); for (let k = 0; k < q; k += 8) m = Math.max(m, Math.abs(am[o + k] || 0)); m = Math.min(1, m); x.fillRect(i, 24 - m * 11, 1, Math.max(1, m * 22)); }
  return c;
}
function arrastaSom(e, b, a, lista = 'audios') {
  if (e.button) return; e.preventDefault(); e.stopPropagation(); parar(); const x0 = e.clientX, k = e.target.classList, modo = k.contains('pe-e') ? 'e' : k.contains('pe-d') ? 'd' : 'm'; let dt = 0, moveu = false;
  const m = lista === 'imagens' && midiaDe(a.midia), comCorte = lista === 'audios' || m?.tipo === 'video', tam = lista === 'audios' ? a.tam : m?.tipo === 'video' ? m.duracao : 1e9, corte = a.corte || 0, cmd = lista === 'audios' ? 'mudarAudio' : 'mudarImagem';
  const lim = v => modo === 'm' ? Math.max(-a.inicio, v) : modo === 'e' ? Math.min(a.duracao - .05, Math.max(comCorte ? -corte : -1e9, -a.inicio, v)) : Math.max(.05 - a.duracao, Math.min(tam - corte - a.duracao, v));
  const mexe = ev => { if (Math.abs(ev.clientX - x0) > 3) moveu = true; if (!moveu) return; dt = lim((ev.clientX - x0) / escala);
    if (modo !== 'd') b.style.left = px(a.inicio + dt) + 'px'; if (modo !== 'm') b.style.width = Math.max(4, px(a.duracao + (modo === 'e' ? -dt : dt)) - 2) + 'px'; };
  const solta = tenta(async () => { removeEventListener('pointermove', mexe); sel = { lista, id: a.id }; $('[data-aba-d=props]').click(); if (!moveu) { t = Math.min(duracao(S.p), a.inicio); return pintaEditor(); }
    dt = lim(+(Math.round(dt * S.p.fps) / S.p.fps).toFixed(4));
    try { S.faz(cmd, modo === 'm' ? { id: a.id, inicio: a.inicio + dt } : modo === 'e' ? { id: a.id, inicio: a.inicio + dt, ...(comCorte ? { corte: corte + dt } : {}), duracao: a.duracao - dt } : { id: a.id, duracao: a.duracao + dt }); } finally { pintaEditor(); } });
  addEventListener('pointermove', mexe); addEventListener('pointerup', solta, { once: true });
}

// ---------- MÍDIA (aba da esquerda): tudo o que entrou no projeto; arrastar para a linha do tempo, dois cliques põem na agulha ----------
const midiaDe = id => S.p.midia.find(m => m.id === id);
async function porMidia(f, onde) {
  const m = await Midia.guarda(f);
  if (m.tipo === 'audio') { if (onde) return porSom(f, onde.faixa || 'efeitos', onde.t); await carregaSom(m.arquivo); S.faz('midia', { ...m, duracao: sons[m.arquivo].buffer.duration }); return aviso('Áudio na Mídia. Arraste para a faixa de música ou de efeitos.'); }
  S.faz('midia', m); const mm = S.p.midia.find(x => x.arquivo === m.arquivo);
  if (onde) { parar(); S.faz('imagem', { midia: mm.id, inicio: +Math.max(0, onde.t).toFixed(4) }); sel = { lista: 'imagens', id: S.p.imagens.findLast(x => x.midia === mm.id).id }; pintaEditor(); aviso(m.tipo === 'video' ? 'Vídeo na linha do tempo (sem o som dele).' : 'Imagem na linha do tempo, cobrindo o quadro.'); }
  else aviso(`"${m.nome}" está na Mídia. Arraste para a linha do tempo.`);
}
const recebeArquivos = tenta(async (files, onde) => { for (const f of files) await porMidia(f, onde); });
const poeNaAgulha = tenta(async (m, t0 = t) => {
  parar(); if (m.tipo !== 'audio') { S.faz('imagem', { midia: m.id, inicio: +t0.toFixed(4) }); sel = { lista: 'imagens', id: S.p.imagens.findLast(x => x.midia === m.id).id }; return pintaEditor(); }
  await carregaSom(m.arquivo); S.faz('audio', { arquivo: m.arquivo, nome: m.nome, duracao: +sons[m.arquivo].buffer.duration.toFixed(4), faixa: 'efeitos', inicio: +t0.toFixed(4), db: autoDb('efeitos', m.arquivo) }); sel = { lista: 'audios', id: S.p.audios.at(-1).id }; pintaEditor();
});
const IC_MIDIA = { imagem: 'imagem', video: 'video', audio: 'musica' };
function pintaMidia() {
  const box = $('#e-midia'); if (!box || box.hidden) return; const p = S.p;
  const usos = m => m.tipo === 'audio' ? p.audios.filter(a => a.arquivo === m.arquivo).length : p.imagens.filter(x => x.midia === m.id).length;
  const item = m => { const th = el('span', { className: 'md-th' + (m.tipo === 'audio' ? ' som' : '') }, m.tipo === 'audio' ? ic('musica', 22) : null, el('em', {}, ic(IC_MIDIA[m.tipo], 11), m.duracao ? mmss(m.duracao).slice(0, 5) : 'Imagem')); if (Midia.minis[m.arquivo]) th.style.backgroundImage = `url(${Midia.minis[m.arquivo]})`;
    const u = usos(m);
    return el('button', { className: 'md', draggable: true, title: `${m.nome}\nDois cliques: pôr na agulha · arraste para a linha do tempo`, ondragstart: e => { e.dataTransfer.setData('aurora/midia', m.id); e.dataTransfer.effectAllowed = 'copy'; }, ondblclick: () => poeNaAgulha(m),
      oncontextmenu: e => menu(e, [{ t: 'Pôr na agulha', ic: 'mais', f: () => poeNaAgulha(m) }, { t: 'Renomear', ic: 'lapis', f: () => renomeia('Renomear mídia', m.nome, async n => S.faz('mudarMidia', { id: m.id, nome: n })) }, '-', { t: 'Tirar do projeto', ic: 'lixo', perigo: true, off: m.tipo === 'audio' && p.audios.some(a => a.arquivo === m.arquivo && a.faixa === 'voz'), f: tenta(async () => S.faz('tirarMidia', { id: m.id })) }]) },
      th, el('span', { className: 'md-n', textContent: m.nome }), u ? el('i', { className: 'md-u', title: `Usada ${u} vez(es) na linha do tempo`, textContent: u }) : null); };
  const imp = el('button', { className: 'bt largo', onclick: () => $('#arq-midia').click() }, ic('enviar', 16), 'Importar arquivos');
  box.replaceChildren(imp, p.midia.length ? el('div', { className: 'md-g' }, ...p.midia.map(item)) : el('div', { className: 'md-vazio' }, ic('imagem', 28), el('b', { textContent: 'Solte arquivos aqui' }), el('span', { textContent: 'Imagens, vídeos e áudios. Soltos em cima da linha do tempo, já entram no ponto onde caírem.' })));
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
  $('#vazio').hidden = !!tem; $('#montar').disabled = !tem; $('#tl-leg').disabled = !tem; $('#desfaz').disabled = !S.atras.length; $('#refaz').disabled = !S.frente.length; if (document.activeElement !== $('#proj-nome')) $('#proj-nome').value = p.nome;
  $('#total').textContent = tc(duracao(p)); $('#tl-nome').textContent = p.nome; pintaRapidas(P); pintaFaixas(); pintaLado(P); pintaTrans(); pintaMidia(); pintaAudio(); pintaTempo();
}
let rapPose, rapChave = '', filtroE = 'todas';
function pintaRapidas(P) {
  rapPose = poseAtual(P); const g = $('#e-poses'), x = sel?.lista === 'expressoes' && item(), expAt = x ? x.expressao : S.p.expressoes.findLast(c => c.t <= t + 1e-6)?.expressao || Object.keys(P.expressoes || {})[0];
  const chave = [P.id, Object.keys(P.poses).length, filtroE, rapPose, expAt, sel?.id].join('|'); if (chave === rapChave) return; rapChave = chave;
  const todas = Object.keys(P.poses), lado = f => todas.filter(id => { const p = P.poses[id]; return f === 'todas' || (f === 'minhas' ? p.minha : f === 'dois' ? p.lado === '2' || !p.lado : p.lado === f); });
  const fil = el('div', { className: 'e-filtro ch mini' }, ...[['todas', 'Todas'], ['dois', 'Dois'], ['E', 'Esquerda'], ['D', 'Direita'], ['minhas', 'Minhas']].filter(([f]) => f === 'todas' || lado(f).length).map(([f, n]) => el('button', { className: filtroE === f ? 'on' : '', onclick: () => { filtroE = f; pintaRapidas(P); } }, n)));
  g.replaceChildren(el('p', { className: 'fraco', textContent: sel?.lista === 'poses' ? 'Clique numa pose para trocar o bloco escolhido.' : 'Clique numa pose para pôr na agulha (ou tecla 1 a 9).' }), fil, el('div', { className: 'ps duas' }, ...lado(filtroE).map(id => cartaoPose(P, id, todas.indexOf(id), id === rapPose, () => usaPose(id), e => menu(e, [{ t: 'Pôr na agulha', ic: 'mais', tecla: todas.indexOf(id) < 9 ? String(todas.indexOf(id) + 1) : '', f: () => usaPose(id) }, { t: 'Mexer no camarim de testes', ic: 'desenho', f: tenta(async () => { await Poses.testar(P.id, id); ir('poses'); }) }])))));
  const r = $('#e-rosto'), ex = Object.keys(P.expressoes || {}).length;
  r.replaceChildren(el('p', { className: 'fraco', textContent: x ? 'Clique para trocar a expressão do bloco escolhido.' : 'Clique para pôr a expressão na agulha. Ela manda no rosto até a próxima.' }), ex ? Poses.miniaturas(P, 'expressao', expAt, tenta(async k => { if (x) S.faz('mudarExpressao', { id: x.id, expressao: k }); else S.faz('expressao', { t: +t.toFixed(4), expressao: k }); })) : el('p', { className: 'fraco', textContent: 'Este personagem não tem expressões.' }),
    el('p', { className: 'fraco', style: 'margin-top:12px', textContent: 'Para misturar olhos e boca, monte no camarim de testes e salve como pose.' }), el('button', { className: 'bt largo', onclick: () => ir('poses') }, ic('camarim', 16), 'Abrir o Camarim'));
}
const poseAtual = P => poseAgora()?.pose || P.padrao;
const usaPose = tenta(async id => { const x = sel?.lista === 'poses' && item(); if (x) S.faz('mudarPose', { id: x.id, pose: id, olhos: '' }); else S.faz('pose', { t: +t.toFixed(4), pose: id }); });
const CORES = { legendas: '#b9a8f2', camera: '#8b93c9', poses: '#9aa3ea', expressoes: '#a49bd8', imagens: '#9aa3ea' }; // cores dos blocos, no jeito do Final Cut
const minisPose = new Map();
function miniPose(P, tipo, k) { const ch = [P.id, tipo, k].join('|'); if (minisPose.has(ch)) return minisPose.get(ch); const c = el('canvas', { width: 64, height: 64 });
  try { if (tipo === 'poses') Poses.recorte(c, P, Poses.daPose(P, k), { x: -700, y: -P.altura * 1.02, w: 1400, h: P.altura * 1.04 }); else Poses.recorte(c, P, Poses.daPose(P, P.padrao, k), Poses.caixaRosto(P)); } catch { }
  const u = c.toDataURL(); minisPose.set(ch, u); return u; }
function menuBloco(e, lista, x) {
  const ini = x.t ?? x.inicio, voz = lista === 'audios' && x.faixa === 'voz', base = lista === 'camera' && x.t === 0;
  const dentro = lista === 'imagens' || lista === 'audios' ? t > x.inicio + .05 && t < x.inicio + x.duracao - .05 : lista === 'legendas' ? t > x.t + .05 && t < x.fim - .05 : Math.abs(t - x.t) >= .02;
  sel = { lista, id: x.id }; pintaEditor();
  menu(e, [{ t: 'Ir até o começo', ic: 'inicio', f: () => vaiPara(ini) }, { t: 'Dividir na agulha', ic: 'tesoura', tecla: 'S', off: voz || !dentro, f: tenta(async () => S.faz('dividir', { lista, id: x.id, t: +t.toFixed(4) })) },
    ['imagens', 'audios', 'legendas'].includes(lista) ? { t: 'Duplicar', ic: 'copiar', off: voz, f: tenta(async () => S.faz('duplicar', { lista, id: x.id })) } : null, '-',
    { t: 'Apagar', ic: 'lixo', tecla: 'Del', perigo: true, off: voz || base, f: tenta(async () => { sel = null; S.faz({ poses: 'tirarPose', expressoes: 'tirarExpressao', camera: 'tirarCorte', legendas: 'tirarLegenda', audios: 'tirarAudio', imagens: 'tirarImagem' }[lista], { id: x.id }); }) }]);
}
function regua(W, T) {
  const r = el('div', { className: 'r', onpointerdown: e => { sel = null; busca(e); } }); r.style.width = W + 'px';
  // PEGADOR da agulha (pedido da dona, 11/12/2026): um quadradinho vermelho no topo, fácil de clicar e arrastar
  const mao = el('i', { className: 'ag-m', title: 'Arraste para mover a agulha' }); mao.style.left = px(t) + 'px'; r.append(mao);
  const passo = escala >= 160 ? 1 : escala >= 70 ? 2 : escala >= 40 ? 5 : 10, fim = el('i', { className: 'trab' }); fim.style.width = px(T) + 'px'; r.append(fim);
  for (let s = 0; px(s) <= W; s += passo / 5) { const g = Math.abs(s / passo - Math.round(s / passo)) < 1e-6, i = el('i', { className: g ? 'g' : '' }); i.style.left = px(s) + 'px'; r.append(i); if (g) { const b = el('b', { textContent: tcL(s) }); b.style.left = px(s) + 'px'; r.append(b); } }
  return el('div', { className: 'regua' }, el('div', { className: 'n' }, el('b', { className: 'tc', id: 'tempo', textContent: tcL(t) }), el('span', { className: 'fraco', textContent: tcL(T) + ' total' })), r);
}
function pintaFaixas() {
  const p = S.p, d = duracao(p) + 1, W = Math.max(px(d), 300), P = personagens[p.elenco[0].personagem], T = duracao(p);
  const bloco = (lista, x, fimT, cor, txt) => { const b = el('button', { className: 'cl' + (sel?.id === x.id ? ' sel' : ''), textContent: txt, title: txt }); b.style.cssText = `left:${px(x.t)}px;width:${Math.max(4, px(fimT - x.t) - 2)}px;--cor:${cor}`; b.addEventListener('pointerdown', e => lamina(e, lista, x) || arrasta(e, b, lista, x)); b.addEventListener('contextmenu', e => menuBloco(e, lista, x)); if (lista === 'poses' || lista === 'expressoes') b.prepend(el('img', { className: 'mi', src: miniPose(P, lista, lista === 'poses' ? x.pose : x.expressao), alt: '' })); return b; };
  const cab = (cod, nome, icone, ...extra) => el('div', { className: 'n' }, el('b', { textContent: cod }), trava(cod), ...extra.filter(x => x?.classList?.contains('ms') || x?.dataset?.olho), el('span', { className: 'nm', textContent: nome }), ...extra.filter(x => x && !x.classList?.contains('ms') && !x.dataset?.olho));
  const faixa = (tipo, cabeca, ...f) => { const cod = cabeca.firstChild.textContent, tr = el('div', { className: 'p', onpointerdown: e => { if (e.target.closest('.cl')) return; sel = null; busca(e); } }, ...f); tr.style.width = W + 'px'; return el('div', { className: 'fx ' + tipo + (travas.has(cod) ? ' trava' : '') }, cabeca, tr); };
  const seg = (lista, txt) => p[lista].map((x, i) => bloco(lista, x, p[lista][i + 1]?.t ?? T, CORES[lista], txt(x)));
  const clipe = a => { const w = px(a.duracao), b = el('div', { className: 'cl cs' + (a.faixa === 'voz' ? ' fixo' : '') + (sel?.id === a.id ? ' sel' : ''), title: `${FX[a.faixa][1]} · ${a.nome} · ${fmtDb(a.db || 0)}` }, ondaDe(a, w), el('span', { textContent: `${FX[a.faixa][1]} · ${a.nome}` }), el('i', { className: 'pe-e', title: 'Aparar o começo' }), el('i', { className: 'pe-d', title: 'Aparar o fim' })); b.style.cssText = `left:${px(a.inicio)}px;width:${Math.max(4, w - 2)}px;background:${FX[a.faixa][2]}`; b.addEventListener('pointerdown', e => { if (lamina(e, 'audios', a)) return; if (a.faixa === 'voz') { if (e.button) return; e.stopPropagation(); sel = { lista: 'audios', id: a.id }; busca({ ...e, currentTarget: b.parentNode, clientX: e.clientX }); return; } arrastaSom(e, b, a); }); b.addEventListener('contextmenu', e => menuBloco(e, 'audios', a)); return b; };
  const clipeIm = x => { const m = midiaDe(x.midia), w = px(x.duracao), b = el('div', { className: 'cl ci' + (sel?.id === x.id ? ' sel' : ''), title: `${m.nome}${x.frente ? ' · na frente do personagem' : ''}` }, el('span', {}, ic(IC_MIDIA[m.tipo], 12), m.nome), el('i', { className: 'pe-e', title: 'Aparar o começo' }), el('i', { className: 'pe-d', title: 'Aparar o fim' }));
    b.style.cssText = `left:${px(x.inicio)}px;width:${Math.max(4, w - 2)}px;--mini:url(${Midia.minis[m.arquivo] || ''})`; b.addEventListener('pointerdown', e => lamina(e, 'imagens', x) || arrastaSom(e, b, x, 'imagens')); b.addEventListener('contextmenu', e => menuBloco(e, 'imagens', x)); return b; };
  const ms = fx => ['mudo', 'solo'].map(k => el('button', { className: `ms ${k[0]}${p.mixer[fx][k] ? ' on' : ''}`, textContent: k === 'mudo' ? 'M' : 'S', title: k === 'mudo' ? 'Sem som' : 'Só esta faixa', ariaPressed: String(!!p.mixer[fx][k]), onclick: tenta(async () => S.faz('mixer', { faixa: fx, [k]: !p.mixer[fx][k] })) }));
  const faixaSom = fx => { const [cod, nome, , icone] = FX[fx], r = faixa('aud fa', cab(cod, nome, icone, ...ms(fx), fx === 'voz' ? null : btIc(el, 'mais', fx === 'musica' ? 'Pôr música' : 'Pôr efeito na agulha', () => escolheSom(fx))), ...p.audios.filter(a => a.faixa === fx).map(clipe)), tr = r.lastChild;
    r.classList.toggle('mudo', !Som.ganhoFaixa(p, fx)); if (fx === 'voz') return r;
    r.ondragover = e => { e.preventDefault(); r.classList.add('solta'); }; r.ondragleave = () => r.classList.remove('solta');
    r.ondrop = tenta(async e => { e.preventDefault(); e.stopPropagation(); r.classList.remove('solta'); const ini = (e.clientX - tr.getBoundingClientRect().left) / escala; for (const f of e.dataTransfer.files) await porSom(f, fx, ini); }); return r; };
  const leg = btIc(el, p.opcoes.legendas === false ? 'semSom' : 'olho', p.opcoes.legendas === false ? 'Legendas escondidas no vídeo' : 'Legendas à mostra no vídeo', tenta(async () => S.faz('opcao', { chave: 'legendas', valor: p.opcoes.legendas === false })));
  if (p.opcoes.legendas === false) leg.replaceChildren(ic('x', 14)); leg.dataset.olho = '1';
  const f = $('#faixas'), rx = f.scrollLeft, ry = f.scrollTop, ag = el('i', { className: 'ag' }); 
  f.replaceChildren(regua(W, T), faixa('leg', cab('V5', 'Legendas', 'legenda', leg), ...p.legendas.map(x => bloco('legendas', x, x.fim, CORES.legendas, x.texto))), faixa('vid im', cab('V4', 'Imagens', 'imagem', btIc(el, 'mais', 'Importar imagem ou vídeo', () => $('#arq-midia').click())), ...p.imagens.map(clipeIm)), faixa('vid', cab('V3', 'Câmera', 'camera'), ...seg('camera', x => nomeZoom(x.zoom))), faixa('vid', cab('V2', 'Poses', 'pose'), ...seg('poses', x => P.poses[x.pose]?.nome || x.pose)), faixa('vid', cab('V1', 'Expressão', 'rosto'), ...seg('expressoes', x => P.expressoes[x.expressao]?.nome || x.expressao)), faixaSom('voz'), faixaSom('musica'), faixaSom('efeitos'), ag); f.classList.toggle('sem-leg', p.opcoes.legendas === false); ag.style.height = f.scrollHeight + 'px'; f.scrollLeft = rx; f.scrollTop = ry;
}
/** Ferramenta lâmina: divide o bloco onde o clique caiu. Devolve true quando cuidou do clique. */
function lamina(e, lista, x) {
  if (ferr !== 'lamina' || e.button) return false; e.preventDefault(); e.stopPropagation(); if (lista === 'audios' && x.faixa === 'voz') { aviso('A voz não se divide.'); return true; }
  const v = +((e.clientX - e.currentTarget.parentNode.getBoundingClientRect().left) / escala).toFixed(4); tenta(async () => S.faz('dividir', { lista, id: x.id, t: Math.round(v * S.p.fps) / S.p.fps }))(); return true;
}
const trava = cod => { const on = travas.has(cod); return el('button', { className: 'bi tv' + (on ? ' on' : ''), title: on ? 'Destravar a faixa' : 'Travar a faixa (nada mexe nela)', ariaPressed: String(on), onclick: () => { on ? travas.delete(cod) : travas.add(cod); localStorage.setItem('aurora-travas', JSON.stringify([...travas])); pintaFaixas(); pintaTempo(); } }, ic(on ? 'cadeado' : 'cadeadoAb', 14)); };
const poeFerr = f => { ferr = f; $$('[data-ferr]').forEach(b => b.classList.toggle('on', b.dataset.ferr === f)); $('#faixas').dataset.ferr = f; };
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
    x.faixa !== 'voz' ? el('button', { className: 'bt largo', textContent: 'Volume automático', title: x.faixa === 'musica' ? '18 dB abaixo da voz' : 'Pico 8 dB acima da voz', onclick: tenta(async () => S.faz('mudarAudio', { id: x.id, db: autoDb(x.faixa, x.arquivo) })) }) : el('button', { className: 'bt largo', textContent: 'Limpar a voz', title: 'Corta o que fica entre as frases (cliques, respiros, barulho). O arquivo continua inteiro.', onclick: tenta(async () => { await carregaSom(x.arquivo); const n = S.p.audios.length; S.faz('limparVoz', { audio: x.id }); aviso(`Voz limpa: ${S.p.audios.length - n + 1} trechos de fala, sem o que havia entre eles.`); }) }),
    x.faixa === 'musica' ? li('Entrada suave', el('select', { className: 'campo', ariaLabel: 'Entrada suave', onchange: tenta(async e => S.faz('mudarAudio', { id: x.id, entrada: +e.target.value })) }, ...[[0, 'Sem'], [.5, '0,5 s'], [1, '1 s'], [2, '2 s']].map(([v, n]) => el('option', { value: v, textContent: n, selected: (x.entrada || 0) === v })))) : null,
    el('p', { className: 'fraco', textContent: 'Arraste para mover; puxe as pontas para aparar. O arquivo fica inteiro.' }), x.faixa !== 'voz' ? tirar('tirarAudio', x.faixa === 'musica' ? 'Tirar esta música' : 'Tirar este efeito') : null)); }
  else if (x && sel.lista === 'imagens') { const m = midiaDe(x.midia), vd = m.tipo === 'video'; tit(vd ? 'video' : 'imagem', vd ? 'Vídeo' : 'Imagem');
    const faixaR = (rot, k, min, max, passo, mostra, conv = v => v, volta = v => v) => { const val = el('b', { textContent: mostra(x[k]) }); return li(rot, el('input', { type: 'range', min, max, step: passo, value: volta(x[k]), ariaLabel: rot, oninput: e => val.textContent = mostra(conv(+e.target.value)), onchange: tenta(async e => S.faz('mudarImagem', { id: x.id, [k]: conv(+e.target.value) })) }), val); };
    f.push(painel('i-im', vd ? 'video' : 'imagem', m.nome, li('Começa em', el('b', { textContent: mmss(x.inicio) })), li('Dura', el('b', { textContent: mmss(x.duracao) })), vd ? el('p', { className: 'fraco', textContent: 'O vídeo entra sem o som dele.' }) : null),
      painel('i-lug', 'cena', 'Lugar e tamanho', faixaR('Tamanho', 'escala', 5, 300, 1, v => Math.round(v * 100) + '%', v => v / 100, v => v * 100), faixaR('Horizontal', 'x', 0, p.largura, 1, v => Math.round(v) + ' px'), faixaR('Vertical', 'y', 0, p.altura, 1, v => Math.round(v) + ' px'),
        li('Na frente do personagem', el('input', { type: 'checkbox', checked: x.frente, onchange: e => S.faz('mudarImagem', { id: x.id, frente: e.target.checked }) })),
        el('div', { className: 'duas-bt' }, el('button', { className: 'bt', textContent: 'Cobrir o quadro', onclick: tenta(async () => S.faz('mudarImagem', { id: x.id, x: p.largura / 2, y: p.altura / 2, escala: 1, frente: false })) }), el('button', { className: 'bt', textContent: 'Canto de cima', onclick: tenta(async () => S.faz('mudarImagem', { id: x.id, x: p.largura * .74, y: p.altura * .22, escala: .35, frente: true })) }))),
      tirar('tirarImagem', vd ? 'Tirar este vídeo' : 'Tirar esta imagem')); }
  else if (x && sel.lista === 'legendas') { tit('legenda', 'Legenda'); const ta = el('textarea', { className: 'campo', value: x.texto, ariaLabel: 'Texto da legenda', onchange: tenta(async () => S.faz('mudarLegenda', { id: x.id, texto: ta.value })) }); f.push(painel('i-leg', 'legenda', 'Legenda', ta, li('De', el('b', { textContent: `${mmss(x.t)} a ${mmss(x.fim)}` })), tirar('tirarLegenda', 'Tirar esta legenda'))); }
  else { tit('ajustes', 'Propriedades da cena'); f.push(
    listaEx.length > 1 ? painel('expr', 'rosto', 'Expressão na agulha', chips(listaEx, p.expressoes.findLast(c => c.t <= t + 1e-6)?.expressao || listaEx[0][1], v => S.faz('expressao', { t: +t.toFixed(4), expressao: v }))) : null,
    painel('cam', 'camera', 'Câmera na agulha', chips(ZOOMS, p.camera.findLast(c => c.t <= t + 1e-6)?.zoom || 1, v => S.faz('corte', { t: +t.toFixed(4), zoom: v }))),
    painel('mov', 'pose', 'Movimento', ...[['quique', 'Quique na troca'], ['piscar', 'Piscar'], ['respirar', 'Respirar'], ...(P.boca?.aberta || P.fala ? [['bocaFala', 'Boca mexe com a voz']] : [])].map(([k, n]) => li(n, el('input', { type: 'checkbox', checked: p.opcoes[k], onchange: e => S.faz('opcao', { chave: k, valor: e.target.checked }) })))),
    painel('leg', 'legenda', 'Legendas', li('Mostrar legendas', el('input', { type: 'checkbox', checked: p.opcoes.legendas !== false, onchange: e => S.faz('opcao', { chave: 'legendas', valor: e.target.checked }) })), el('button', { className: 'bt largo', textContent: 'Escrever as legendas à mão', disabled: !vozA(), onclick: janelaLegenda })),
    painel('pers', 'pessoa', 'Personagem', seletorPers()),
    painel('fundo', 'imagem', 'Fundo', ...[['cor1', 'Em cima'], ['cor2', 'Embaixo']].map(([k, n]) => li(n, el('input', { type: 'color', value: p.fundo[k], onchange: e => S.faz('fundo', { [k]: e.target.value }) })))),
    painel('quadro', 'cena', 'Quadro', li('Tamanho', el('b', { textContent: `${p.largura} × ${p.altura}` })), li('Quadros por segundo', el('b', { textContent: p.fps })))); }
  L.replaceChildren(...f.filter(Boolean));
}
// ÁREAS DOS APPS por cima da prévia (tela/redes.js, só carrega quando alguém liga): nunca vai para o vídeo
async function poeAreas() {
  const d = $('#areas'), id = localStorage.getItem('aurora-areas') || '', c = $('#palco'); $('#mon-areas').classList.toggle('on', !!id);
  if (!S || !id || S.p.largura / S.p.altura > .6) { d.hidden = true; return; }
  const R = await import('./redes.js'), b = c.getBoundingClientRect(), pb = c.parentElement.getBoundingClientRect(), k = Math.min(b.width / c.width, b.height / c.height), w = c.width * k, h = c.height * k;
  Object.assign(d.style, { left: (b.left - pb.left + (b.width - w) / 2) + 'px', top: (b.top - pb.top + (b.height - h) / 2) + 'px', width: w + 'px', height: h + 'px' }); d.innerHTML = R.svgApp(id, S.p.largura, S.p.altura); d.hidden = false;
}
$('#mon-areas').onclick = e => { const at = localStorage.getItem('aurora-areas') || '', l = [['', 'Nenhuma'], ['shorts', 'YouTube Shorts'], ['tiktok', 'TikTok'], ['reels', 'Instagram Reels']];
  if (S && S.p.largura / S.p.altura > .6) return aviso('As áreas dos apps são para vídeo em pé (9:16).');
  menu(e, l.map(([v, t]) => ({ t: (v === at ? '✓ ' : '') + t, ic: v ? 'celular' : 'olhoF', f: () => { if (v) localStorage.setItem('aurora-areas', v); else localStorage.removeItem('aurora-areas'); poeAreas(); } }))); };
new ResizeObserver(() => poeAreas()).observe($('#s-editor .pal'));
function pintaZoomMon() { const z = S.p.camera.findLast(c => c.t <= t + 1e-6)?.zoom || 1, b = $('#mon-zoom'); if (b.dataset.z === String(z)) return; b.dataset.z = z; b.replaceChildren(...ZOOMS.map(([n, v]) => el('button', { className: v === z ? 'on' : '', title: 'Câmera na agulha: ' + n, onclick: tenta(async () => { S.faz('corte', { t: +t.toFixed(4), zoom: v }); b.dataset.z = ''; }) }, n))); }
function seletorPers() {
  const s = el('select', { className: 'campo', ariaLabel: 'Personagem do projeto', onchange: tenta(async () => { personagens[s.value] ??= await obtem(s.value); S.faz('personagem', { personagem: s.value }); }) });
  for (const [id, nome] of [['problems', personagens.problems.nome], ...listaPers]) s.append(el('option', { value: id, textContent: nome, selected: id === S.p.elenco[0].personagem })); return s;
}
let listaPers = [];
function janelaLegenda() { const ta = el('textarea', { className: 'campo', value: S.p.legendas.map(x => x.texto).join(' '), placeholder: 'Escreva aqui o que foi falado' }); janela('Legendas', [el('p', { textContent: 'O texto entra em blocos curtos nos trechos com voz. O tempo é aproximado: dá para arrastar depois. Refaz as poses e os cortes também.' }), ta], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Pôr legendas', onclick: tenta(async () => { S.faz('montarPelaVoz', { audio: vozA().id, texto: ta.value }); fecha(); }) })]); }
function pintaTempo() {
  if (!S || aba !== 'editor') return; { const s = estado(S.p, personagens, t); Midia.sincroniza(s, !!toca, () => { if (!toca) pintaTempo(); }); quadro($('#palco').getContext('2d'), S.p, personagens, s, Midia.recursos); } Pl.pinta(); $('#tempo-m').textContent = tc(t); if ($('#tempo')) $('#tempo').textContent = tcL(t); $('#tl-q').textContent = contaQ(t); marcaPalavra(); pintaMedidores(); const ag = $('.ag'), f = $('#faixas'); if (!ag) return; const x = 200 + px(t); ag.style.left = x + 'px'; const mao = $('.ag-m'); if (mao) mao.style.left = px(t) + 'px'; if (toca && (x > f.scrollLeft + f.clientWidth - 60 || x < f.scrollLeft + 200)) f.scrollLeft = x - 260;
  const P = personagens[S.p.elenco[0].personagem]; pintaRapidas(P); pintaZoomMon();
}
let semente = 1;
const montar = tenta(async () => { parar(); const refaz = () => { semente++; S.faz('montarPelaVoz', { audio: vozA().id, semente }); fecha(); aviso('Montado de novo. Ctrl+Z volta.'); }; if (!S.p.poses.length) return refaz(); janela('Montar de novo pela voz?', [el('p', { textContent: 'As poses e os cortes serão trocados. As expressões e as legendas ficam. Ctrl+Z volta.' })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Montar', onclick: tenta(async () => refaz()) })]); });
const limpaNome = v => String(v).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'animação';
const baixa = (b, nome) => { const u = URL.createObjectURL(b); el('a', { href: u, download: nome }).click(); setTimeout(() => URL.revokeObjectURL(u), 60e3); };
async function rodaVideo(op = {}, nomeArq = S.p.nome) {
  parar(); const c = new AbortController(), pr = el('progress', { max: 1, value: 0 }), d = janela('Exportando o vídeo', [pr], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: () => { c.abort(); fecha(); } })]); d.onclose = () => c.abort();
  let url; try { const b = await exportar(S.p, personagens, sons, { avisa: v => pr.value = v, sinal: c.signal, recursos: Midia.recursos, ...op }); if (c.signal.aborted) return; url = URL.createObjectURL(b); window.ULTIMO_VIDEO = b; d.onclose = null; fecha(); } catch (e) { d.onclose = null; fecha(); throw e; }
  const nome = limpaNome(nomeArq) + '.mp4', f = janela('Vídeo pronto', [el('video', { src: url, controls: true })], [el('button', { className: 'bt', textContent: 'Fechar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Baixar', onclick: () => el('a', { href: url, download: nome }).click() })]); f.onclose = () => { if (f.open) return; /* aviso atrasado da janela anterior */ f.onclose = null; f.replaceChildren(); setTimeout(() => URL.revokeObjectURL(url), 60e3); };
}
// EXPORTAÇÃO: a rápida sai como sempre (MP4 do projeto inteiro); a avançada tem as opções da do Animador
const exporta = tenta(() => rodaVideo());
const QUAL = { normal: ['Normal', .16], alta: ['Alta', .24], max: ['Máxima', .4] }, MBPS = [1, 60];
function exportaAvancada() {
  parar(); const P = S.p, seg = duracao(P), Q = Math.max(1, Math.round(seg * P.fps)), temSom = P.audios.length > 0, temLeg = P.legendas.length > 0;
  const o = { tipo: 'mp4', escala: 1, qual: 'max', mbps: 0, trecho: 'tudo' };
  const nome = el('input', { className: 'campo', value: P.nome, maxLength: 80, ariaLabel: 'Nome do arquivo' }), ext = el('span', { className: 'ex-ext' }), usa = el('input', { type: 'checkbox', checked: true });
  usa.onchange = () => { if (usa.checked) nome.value = P.nome; }; nome.oninput = () => { usa.checked = nome.value === P.nome; };
  const TIPOS = [['mp4', 'video', 'Vídeo MP4', 'com imagem e som'], ['png', 'imagem', 'Imagem', 'o quadro da agulha (PNG)'], ['wav', 'som', 'Só o som', temSom ? 'a mistura em WAV' : 'este projeto não tem som', !temSom], ['srt', 'legenda', 'Legendas', temLeg ? 'arquivo .srt para o YouTube' : 'este projeto não tem legendas', !temLeg]];
  const tipos = TIPOS.map(([v, i, tt, sub, off]) => el('button', { className: 'cr-p', disabled: !!off, onclick: () => { o.tipo = v; pinta(); } }, el('span', { className: 'cm-f' }, ic(i, 18)), el('b', { textContent: tt }), el('small', { textContent: sub })));
  const tam = el('select', { className: 'campo', ariaLabel: 'Tamanho', onchange: () => { o.escala = +tam.value; pinta(); } }, ...[[1, 'Original'], [.75, '75%'], [.5, 'Metade (mais rápido)'], [.25, 'Um quarto (rascunho)']].map(([v, n]) => el('option', { value: v, textContent: `${n} · ${Math.round(P.largura * v / 2) * 2}×${Math.round(P.altura * v / 2) * 2}` })));
  const qual = el('select', { className: 'campo', ariaLabel: 'Qualidade', onchange: () => { o.qual = qual.value; pinta(); } }, ...Object.entries(QUAL).map(([v, [n]]) => el('option', { value: v, textContent: n, selected: v === 'max' })), el('option', { value: 'custom', textContent: 'Personalizada' }));
  const mbps = el('input', { className: 'campo', type: 'number', min: MBPS[0], max: MBPS[1], step: .5, title: 'Quanto maior, melhor a imagem e maior o arquivo', ariaLabel: 'Bitrate em Mbps', oninput: () => { o.qual = 'custom'; qual.value = 'custom'; o.mbps = +mbps.value; pinta(true); } });
  const segs = [['tudo', 'Tudo'], ['quadros', 'Escolher os quadros']].map(([v, tt]) => el('button', { textContent: tt, onclick: () => { o.trecho = v; pinta(); } }));
  const num = (v, r) => el('input', { className: 'campo', type: 'number', min: 1, max: Q, value: v, ariaLabel: r, oninput: () => pinta() }), de = num(1, 'Do quadro'), ate = num(Q, 'Até o quadro');
  const qd = el('div', { className: 'ex-qd' }, el('span', { textContent: 'do quadro' }), de, el('span', { textContent: 'até' }), ate);
  const chk = (tt, off, dica) => { const c = el('input', { type: 'checkbox', checked: !off, disabled: !!off, onchange: () => pinta() }); return [c, el('label', { className: 'chk', title: dica || '' }, c, tt + (off ? ' (não tem)' : ''))]; };
  const [cSom, lSom] = chk('Com som', !temSom), [cLeg, lLeg] = chk('Com legendas', !temLeg), [cNiv, lNiv] = chk('Nivelar o volume (−14 LUFS)', !temSom, 'Leva o volume a −14 LUFS, o dos Shorts e do YouTube. Desligado, fica o volume da mistura. O pico fica sempre em −1 dB.');
  const res = el('p', { className: 'ex-res' });
  const sec = (tt, ...f) => el('div', { className: 'ex-sec' }, tt ? el('span', { className: 'ex-l', textContent: tt }) : null, ...f);
  const sMp4 = sec(null, el('div', { className: 'ex-grade' }, el('label', { className: 'cr-c' }, el('span', { textContent: 'Tamanho' }), tam), el('label', { className: 'cr-c' }, el('span', { textContent: 'Qualidade' }), qual), el('label', { className: 'cr-c' }, el('span', { textContent: 'Bitrate (Mbps)' }), mbps)));
  const sTr = sec('Trecho', el('nav', { className: 'seg ex-seg' }, ...segs), qd), sOps = sec(null, el('div', { className: 'ex-ops' }, lSom, lLeg)), sNiv = sec(null, el('div', { className: 'ex-ops' }, lNiv));
  const trecho = () => { const a = o.trecho === 'tudo' ? 1 : Math.max(1, Math.min(Q, Math.round(+de.value || 1))), b = o.trecho === 'tudo' ? Q : Math.max(a, Math.min(Q, Math.round(+ate.value || Q))); return [a, b]; };
  const taxa = () => { const w = Math.round(P.largura * o.escala / 2) * 2, h = Math.round(P.altura * o.escala / 2) * 2, v = o.qual === 'custom' && o.mbps ? o.mbps : w * h * P.fps * QUAL[o.qual === 'custom' ? 'max' : o.qual][1] / 1e6; return Math.min(MBPS[1], Math.max(MBPS[0], v)); };
  const pinta = digitando => {
    tipos.forEach((b, k) => b.classList.toggle('on', TIPOS[k][0] === o.tipo)); segs.forEach((b, k) => b.classList.toggle('on', ['tudo', 'quadros'][k] === o.trecho)); qd.hidden = o.trecho !== 'quadros';
    ext.textContent = '.' + o.tipo; sMp4.hidden = sOps.hidden = o.tipo !== 'mp4'; sTr.hidden = o.tipo === 'png'; sNiv.hidden = !['mp4', 'wav'].includes(o.tipo);
    if (!digitando) mbps.value = (Math.round(taxa() * 10) / 10).toString();
    const [a, b] = trecho(), dur = (b - a + 1) / P.fps, w = Math.round(P.largura * o.escala / 2) * 2, h = Math.round(P.altura * o.escala / 2) * 2, mb = taxa() * dur / 8 + (cSom.checked && temSom ? .024 * dur : 0);
    res.textContent = o.tipo === 'mp4' ? `${w}×${h} · ${P.fps} quadros/s · ${b - a + 1} quadros (${mmss(dur)}) · cerca de ${Math.max(1, Math.round(mb))} MB`
      : o.tipo === 'png' ? `${P.largura}×${P.altura} · o quadro ${Math.round(t * P.fps) + 1}, onde a agulha está` : o.tipo === 'wav' ? `${b - a + 1} quadros (${mmss(dur)}) · 48 kHz, estéreo · cerca de ${Math.max(1, Math.round(dur * .192))} MB` : `${P.legendas.filter(x => x.fim > (a - 1) / P.fps && x.t < b / P.fps).length} legendas`;
  };
  const vai = tenta(async () => {
    const [a, b] = trecho(), arq = limpaNome(nome.value || P.nome), t0 = (a - 1) / P.fps, t1 = b / P.fps; fecha();
    if (o.tipo === 'mp4') return rodaVideo({ escala: o.escala, mbps: taxa(), de: t0, ate: t1, som: cSom.checked, nivelar: cNiv.checked, legendas: cLeg.checked ? undefined : false }, arq);
    if (o.tipo === 'png') { const c = el('canvas', { width: P.largura, height: P.altura }); quadro(c.getContext('2d'), P, personagens, estado(P, personagens, t), Midia.recursos); return baixa(await new Promise(r => c.toBlob(r, 'image/png')), arq + '.png'); }
    if (o.tipo === 'wav') { for (const x of P.audios) await carregaSom(x.arquivo); aviso('Preparando o som…'); return baixa(await exportarSom(P, sons, { de: t0, ate: t1, nivelar: cNiv.checked }), arq + '.wav'); }
    baixa(exportarSrt(P, { de: t0, ate: t1 }), arq + '.srt');
  });
  const d = janela('Exportação avançada', [sec('Nome do arquivo', el('div', { className: 'ex-nome' }, nome, ext), el('label', { className: 'chk' }, usa, 'Usar o nome do projeto')), sec('O que exportar', el('div', { className: 'ex-tipos' }, ...tipos)), sMp4, sTr, sOps, sNiv, res],
    [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Exportar', onclick: vai })]);
  d.classList.add('criar', 'exportar'); pinta();
}
const menuExportar = e => { const r = e.currentTarget.getBoundingClientRect(); menu({ preventDefault() {}, stopPropagation() {}, clientX: r.right - 220, clientY: r.bottom + 6 }, [{ t: 'Exportação rápida', ic: 'video', f: exporta }, { t: 'Exportação avançada', ic: 'ajustes', f: () => exportaAvancada() }]); };

// ---------- começo ----------
document.title = `${NOMES.programa} · ${NOMES.estudio}`; $$('[data-nome]').forEach(e => { e.textContent = NOMES[e.dataset.nome]; });
poeIcones(); poeTocar(false); $('#lb-ca').innerHTML = iconeApp(CORES_APP.ca);
document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) tenta(async () => ir(b.dataset.ir))(); if (e.target.closest('[data-voz]')) $('#arq-voz').click(); });
$('#arq-voz').onchange = tenta(async e => { const f = e.target.files[0]; e.target.value = ''; if (f) await porVoz(f); });
const pal = $('.pal'); pal.ondragover = e => { e.preventDefault(); pal.classList.add('solta'); }; pal.ondragleave = () => pal.classList.remove('solta');
pal.ondrop = tenta(async e => { e.preventDefault(); e.stopPropagation(); pal.classList.remove('solta'); const l = [...e.dataTransfer.files], id = e.dataTransfer.getData('aurora/midia'); if (id) return poeNaAgulha(midiaDe(id));
  for (const f of l) { if (Midia.tipoDe(f) === 'audio' && !vozA()) await porVoz(f); else await porMidia(f, { t }); } });
// arquivo solto na linha do tempo entra no ponto onde caiu (imagem e vídeo na V4, áudio nos efeitos); solto no resto do editor, vai para a Mídia
const fxs = $('#faixas'); fxs.addEventListener('dragover', e => { e.preventDefault(); fxs.classList.add('solta'); }); fxs.addEventListener('dragleave', e => { if (!fxs.contains(e.relatedTarget)) fxs.classList.remove('solta'); });
fxs.addEventListener('drop', tenta(async e => { e.preventDefault(); fxs.classList.remove('solta'); if (!S) return; const r = fxs.getBoundingClientRect(), t0 = Math.max(0, (e.clientX - r.left + fxs.scrollLeft - 150) / escala), linha = e.target.closest('.fx'), faixa = linha?.classList.contains('aud') ? [...linha.parentNode.querySelectorAll('.fx.aud')].indexOf(linha) === 1 ? 'musica' : 'efeitos' : 'efeitos';
  const id = e.dataTransfer.getData('aurora/midia'); if (id) { const m = midiaDe(id); if (m.tipo === 'audio' && faixa === 'musica') { await carregaSom(m.arquivo); S.faz('audio', { arquivo: m.arquivo, nome: m.nome, duracao: +sons[m.arquivo].buffer.duration.toFixed(4), faixa, inicio: +t0.toFixed(4), db: autoDb(faixa, m.arquivo) }); return; } return poeNaAgulha(m, t0); }
  for (const f of e.dataTransfer.files) await porMidia(f, { t: t0, faixa }); }));
$('#s-editor').addEventListener('drop', e => { if (S && e.dataTransfer.files.length && !e.defaultPrevented) { e.preventDefault(); $('[data-aba-e=midia]').click(); recebeArquivos([...e.dataTransfer.files]); } });
$('#arq-midia').onchange = e => { const l = [...e.target.files]; e.target.value = ''; recebeArquivos(l); };
// no lobby: áudio começa um Short pela voz; imagem ou vídeo deitado começa um Vídeo 16:9 já com ele
$('#s-inicio').addEventListener('drop', tenta(async e => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); const tp = Midia.tipoDe(f); if (!tp) throw Error('Solte um áudio, uma imagem ou um vídeo.');
  if (tp === 'audio') { await novo(false); return porVoz(f); } const m = await Midia.guarda(f); await novo(m.w > m.h); await porMidia(f, { t: 0 }); }));
const solta = $('#s-poses'); solta.ondrop = e => { e.preventDefault(); Poses.recebe([...e.dataTransfer.files]); };
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => e.preventDefault());
$$('[data-aba-e]').forEach(b => b.onclick = () => { $$('[data-aba-e]').forEach(x => x.classList.toggle('on', x === b)); for (const k of ['midia', 'trans', 'poses', 'rosto']) $('#e-' + k).hidden = b.dataset.abaE !== k; if (S) pintaMidia(); });
$('#cheia').onclick = $('#tl-cheia').onclick = () => Pl.alterna();
$('#tl-tocar').onclick = () => { if (S) tocar(); }; $('#tl-ant').onclick = () => $('#q-ant').click(); $('#tl-prox').onclick = () => $('#q-prox').click(); $('#tl-ini').onclick = () => $('#ir-ini').click(); $('#tl-fim').onclick = () => $('#ir-fim').click();
$('#tl-vel').value = String(vel); if ($('#tl-vel').value !== String(vel)) { vel = 1; $('#tl-vel').value = '1'; }
$('#tl-vel').onchange = e => { const vai = !!toca; parar(); vel = +e.target.value; localStorage.setItem('aurora-vel', vel); if (vai) tocar(); };
const poeLoop = () => { $('#tl-loop').classList.toggle('on', repete); $('#tl-loop').ariaPressed = String(repete); }; poeLoop(); $('#tl-loop').onclick = () => { repete = !repete; localStorage.setItem('aurora-loop', repete ? '1' : '0'); poeLoop(); };
const poeVol = v => { ganho.gain.value = v / 100; $('#tl-volume').value = v; $('#tl-vol-n').textContent = v + '%'; }; poeVol(+(localStorage.getItem('aurora-volume') ?? 100)); $('#tl-volume').oninput = e => { poeVol(+e.target.value); localStorage.setItem('aurora-volume', e.target.value); };
$('#tl-leg').onclick = () => { if (S && vozA()) janelaLegenda(); };
$('#tl-sons').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); menu({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 }, [{ t: 'Pôr música', ic: 'musica', f: () => escolheSom('musica') }, { t: 'Pôr efeito na agulha', ic: 'efeito', f: () => escolheSom('efeitos') }]); };
$$('[data-ferr]').forEach(b => b.onclick = () => poeFerr(b.dataset.ferr));
// mão: arrasta a linha do tempo
$('#faixas').addEventListener('pointerdown', e => { if (ferr !== 'mao' || e.button) return; e.preventDefault(); e.stopPropagation(); const f = $('#faixas'), x0 = e.clientX, y0 = e.clientY, sx = f.scrollLeft, sy = f.scrollTop; f.classList.add('puxa');
  const mexe = ev => { f.scrollLeft = sx - (ev.clientX - x0); f.scrollTop = sy - (ev.clientY - y0); }; addEventListener('pointermove', mexe); addEventListener('pointerup', () => { removeEventListener('pointermove', mexe); f.classList.remove('puxa'); }, { once: true }); }, true);
$$('[data-aba-d]').forEach(b => b.onclick = () => { $$('[data-aba-d]').forEach(x => x.classList.toggle('on', x === b)); $('#lado').hidden = b.dataset.abaD !== 'props'; $('#e-audio').hidden = b.dataset.abaD !== 'audio'; pintaAudio(); });
$('#arq-som').onchange = tenta(async e => { const l = [...e.target.files]; e.target.value = ''; for (const f of l) await porSom(f, somPara, somPara === 'musica' ? 0 : t); });
$('#criar').onclick = tenta(criar); $('#ordem').onchange = tenta(pintaLista);
const zoomTl = v => { escala = Math.max(30, Math.min(300, v)); $('#tl-zoom').value = escala; if (S) { pintaFaixas(); pintaTempo(); } }; $('#tl-zoom').oninput = e => zoomTl(+e.target.value); $('#tl-menos').onclick = () => zoomTl(escala / 1.25); $('#tl-mais').onclick = () => zoomTl(escala * 1.25);
$('#faixas').addEventListener('wheel', e => { if (!e.ctrlKey && !e.altKey) return; e.preventDefault(); zoomTl(escala * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
const passo = d => { if (!S) return; parar(); t = Math.min(duracao(S.p), Math.max(0, (Math.round(t * S.p.fps) + d) / S.p.fps)); pintaTempo(); }; $('#q-ant').onclick = () => passo(-1); $('#q-prox').onclick = () => passo(1); $('#ir-ini').onclick = () => { if (S) vaiPara(0); }; $('#ir-fim').onclick = () => { if (S) vaiPara(duracao(S.p)); }; $('#busca').oninput = tenta(pintaLista); $('#tocar').onclick = tocar; $('#montar').onclick = montar; $('#exportar').onclick = menuExportar; $('#desfaz').onclick = () => S.desfaz(); $('#refaz').onclick = () => S.refaz();
$('#proj-nome').onchange = tenta(async e => { const n = await nomeUnico(e.target.value, S.p.id); S.faz('renomear', { nome: n }); e.target.value = n; }); $('#proj-nome').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
const poeTema = v => { document.documentElement.dataset.tema = v; $('#tema').replaceChildren(ic(v === 'claro' ? 'lua' : 'sol')); $('#tema').title = v === 'claro' ? 'Tema escuro' : 'Tema claro'; try { localStorage.setItem('ep-tema', v); } catch { } }; poeTema(document.documentElement.dataset.tema || 'escuro'); addEventListener('storage', e => { if (e.key === 'ep-tema') poeTema(e.newValue === 'claro' ? 'claro' : 'escuro'); }); $('#tema').onclick = () => poeTema(document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro');
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('#janela').open) return; if (e.key === '?') { e.preventDefault(); atalhos(); } else if (e.key === 'Escape' && !$('#painel').hidden) { e.stopImmediatePropagation(); fechaPainel(); } }, true);
addEventListener('keydown', e => {
  if (aba !== 'editor' || !S || $('#janela').open || /INPUT|TEXTAREA/.test(e.target.tagName) && !['checkbox', 'range'].includes(e.target.type)) return; if (Pl.tecla(e)) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), P = personagens[S.p.elenco[0].personagem];
  if (c && k === 'z') { e.preventDefault(); parar(); e.shiftKey ? S.refaz() : S.desfaz(); } else if (c && k === 'y') { e.preventDefault(); parar(); S.refaz(); } else if (c || e.altKey) return;
  else if (k === 'v' || k === 'c' || k === 'h') poeFerr({ v: 'sel', c: 'lamina', h: 'mao' }[k]); else if (k === ' ') { e.preventDefault(); tocar(); } else if (k === 'escape') { sel = null; pintaEditor(); } else if (/^[1-9]$/.test(k) && Object.keys(P.poses)[k - 1]) usaPose(Object.keys(P.poses)[k - 1]);
  else if (k === 'home' || k === 'end') { e.preventDefault(); vaiPara(k === 'home' ? 0 : duracao(S.p)); }
  else if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); parar(); t = Math.min(duracao(S.p), Math.max(0, (Math.round(t * S.p.fps) + (k === 'arrowleft' ? -1 : 1) * (e.shiftKey ? 10 : 1)) / S.p.fps)); pintaTempo(); }
  else if (k === 's' && sel && ['imagens', 'audios', 'legendas', 'poses', 'expressoes', 'camera'].includes(sel.lista)) tenta(async () => S.faz('dividir', { lista: sel.lista, id: sel.id, t: +t.toFixed(4) }))();
  else if ((k === 'delete' || k === 'backspace') && sel && !(sel.lista === 'camera' && item()?.t === 0) && !(sel.lista === 'audios' && item()?.faixa === 'voz')) { const a = sel; sel = null; S.faz({ poses: 'tirarPose', expressoes: 'tirarExpressao', camera: 'tirarCorte', legendas: 'tirarLegenda', audios: 'tirarAudio', imagens: 'tirarImagem' }[a.lista], { id: a.id }); }
});
addEventListener('pagehide', () => { if (S && salvar) Guarda.salvar(S.p, { mini: ultimaMiniatura }); });
addEventListener('visibilitychange', () => { if (document.hidden) tenta(salvaJa)(); });
// para a IA, no console: PN.faz('pose', { t: 1, pose: 'aponta' })
window.PN = { get projeto() { return S?.p; }, sons, faz: (n, a) => S.faz(n, a), novo, abrir, porVoz, porSom, porMidia, ir, importar: (files, troca) => Poses.recebe(files, troca), tempo: v => { parar(); t = v; pintaEditor(); }, estado: v => estado(S.p, personagens, v), exportar: () => exportar(S.p, personagens, sons) };
personagens.problems = await obtem('problems'); ir('inicio'); achaRecente();
