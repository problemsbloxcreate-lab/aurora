// ABA DE POSES: personagens, importação, camadas, PNGs. Recebe as peças da tela por liga().
import { TIPOS } from '../nucleo/organizar.js';
import { compor } from '../nucleo/compor.js';
import { personagem } from './desenho.js';
import { Guarda } from './guarda.js';
import * as Imp from './importar.js';

let $, el, tenta, aviso, janela, fecha, personagens, obtem, aoMudar;
export const liga = o => ({ $, el, tenta, aviso, janela, fecha, personagens, obtem, aoMudar } = o);
let quem = 'problems', poseAtual = '', pv = {}, regs = [], reg = null, arrasto = null;
const semMov = { x: 0, y: 0, escala: 1, sx: 1, sy: 1 };
export function boneco(c, P, e, perto) { const x = c.getContext('2d'), k = c.height / (perto ? 1200 : 1440); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(k, 0, 0, k, c.width / 2, 1390 * k); personagem(x, P, { ...semMov, ...e }); }
export function daPose(P, id, expr) { const p = P.poses[id], X = P.expressoes?.[expr] || {}, B = { olhos: 'aberto', boca: 'fechada', ...P.base }, a = k => X[k] || p[k] || B[k] || null; return { pose: id, olhos: a('olhos'), boca: a('boca'), sobrancelhas: a('sobrancelhas'), rosto: a('rosto'), giro: p.giro || 0 }; }
export const cartaoPose = (P, id, i, on, clica) => { const c = el('canvas', { width: 280, height: 300 }); boneco(c, P, daPose(P, id)); return el('button', { className: 'po' + (on ? ' on' : ''), onclick: clica, title: P.poses[id].nome }, c, P.poses[id].nome, i < 9 ? el('small', { textContent: 'Tecla ' + (i + 1) }) : null); };
const ROT = { um: 'Conta um', mbp: 'M, B, P', explica: 'Explica', alto: 'Para cima', pouco: 'Pouco aberta', dentes: 'Dentes', sorrisao: 'Sorrisão', canto: 'Sorriso de canto', meio: 'Meio fechado' };
export const rotulo = (P, t, k) => P.nomes?.[t]?.[k] || ROT[k] || k[0].toUpperCase() + k.slice(1);
const baixar = (blob, nome) => { const u = URL.createObjectURL(blob); el('a', { href: u, download: nome }).click(); setTimeout(() => URL.revokeObjectURL(u), 60e3); };

export async function pinta() {
  regs = await Guarda.personagens(); if (quem !== 'problems' && !regs.some(r => r.id === quem)) quem = 'problems';
  reg = regs.find(r => r.id === quem) || null; const P = personagens[quem] ??= await obtem(quem); if (!P.poses[poseAtual]) { poseAtual = P.padrao; pv = {}; }
  const n = Object.keys(P.poses), vai = id => tenta(async () => { quem = id; poseAtual = ''; pv = {}; await pinta(); });
  $('#pers').replaceChildren(...[{ id: 'problems', nome: personagens.problems.nome, P: personagens.problems }, ...regs].map(r => el('button', { className: 'it' + (r.id === quem ? ' on' : ''), onclick: vai(r.id), title: r.nome }, el('span', { textContent: r.nome }), el('small', { textContent: Object.keys(r.P.poses).length }))), el('button', { className: 'bt p largo', textContent: 'Adicionar personagem', onclick: () => escolhe(false) }), el('p', { className: 'fraco', textContent: 'PSD, PNGs soltos, pasta de PNGs ou folha de poses.' }), el('button', { className: 'bt largo', textContent: 'Escolher pasta de PNGs', onclick: () => escolhe(false, true) }), el('button', { className: 'bt largo', textContent: 'Boneco de exemplo', title: 'Abre o PSD do boneco de exemplo, já organizado', onclick: exemplo }));
  $('#barra-poses').replaceChildren(...[el('b', { textContent: P.nome }), el('span', { className: 'fraco', textContent: P.teste ? 'Desenhos só para teste' : reg ? (reg.modo === 'psd' ? 'Feito do PSD' : 'Feito de PNGs') : '' }), el('div', { className: 'esp' }),
    reg && el('button', { className: 'bt', textContent: 'Abrir camadas', onclick: tenta(camadas) }), reg && el('button', { className: 'bt p', textContent: reg.modo === 'psd' ? 'Atualizar PSD' : 'Atualizar PNGs', onclick: () => escolhe(true) }), el('button', { className: 'bt', textContent: 'Baixar PSD', title: 'PSD organizado: um grupo por parte, uma camada por opção', onclick: tenta(async () => { aviso('Montando o PSD…'); baixar(await Imp.psdDoPersonagem(P), P.nome + '.psd'); }) }), el('button', { className: 'bt', textContent: 'Baixar PNGs', onclick: tenta(async () => { aviso('Preparando os PNGs…'); baixar(await Imp.pngsDasPoses(P, daPose), P.nome + ' - poses.zip'); }) }), reg && el('button', { className: 'bt', textContent: 'Mais', onclick: mais })].filter(Boolean));
  $('#grade').replaceChildren(...n.map((id, i) => cartaoPose(P, id, i, id === poseAtual, () => { poseAtual = id; pv = {}; pinta(); })));
  const p = P.poses[poseAtual], atual = { bracoD: p.bracoD, bracoE: p.bracoE, ...daPose(P, poseAtual, pv.expressao), ...pv }; boneco($('#pv'), P, atual, true); arrastar(P, atual);
  const grupo = (t, tit, ks, nome) => ks.length < 2 ? [] : [el('h3', { textContent: tit }), el('div', { className: 'ch' }, ...ks.map(k => el('button', { className: atual[t] === k ? 'on' : '', textContent: nome(k), title: P[t]?.[k]?.doc ? 'Número ' + P[t][k].doc + ' do documento de poses' : '', onclick: () => { if (t === 'expressao') pv = { bracoD: pv.bracoD, bracoE: pv.bracoE, expressao: k }; else pv[t] = k; for (const x in pv) if (pv[x] === undefined) delete pv[x]; pinta(); } })))];
  const olhar = !P.pupilas?.length ? [] : [el('h3', { textContent: 'Olhar' }), el('div', { className: 'olhar' }, ...[-1, 0, 1].flatMap(y => [-1, 0, 1].map(x => el('button', { className: (atual.olhar?.x || 0) === x && (atual.olhar?.y || 0) === y ? 'on' : '', ariaLabel: ['Cima', '', 'Baixo'][y + 1] + ' ' + ['esquerda', 'centro', 'direita'][x + 1], textContent: ['↖', '↑', '↗', '←', '•', '→', '↙', '↓', '↘'][(y + 1) * 3 + x + 1], onclick: () => { pv.olhar = { x, y }; pinta(); } }))))];
  $('#pv-op').replaceChildren(el('p', { className: 'fraco dica', textContent: reg ? 'Arraste uma peça na prévia para mudar de lugar.' : 'Para mover peças, abra o boneco de exemplo ou um PSD seu.' }), ...olhar, ...grupo('expressao', 'Expressão', Object.keys(P.expressoes), k => P.expressoes[k].nome), ...[['bracoD', 'Braço direito'], ['bracoE', 'Braço esquerdo'], ['rosto', 'Rosto'], ['olhos', 'Olhos'], ['sobrancelhas', 'Sobrancelhas'], ['boca', 'Boca']].flatMap(([t, tit]) => grupo(t, tit, Object.keys(P[t] || {}), k => rotulo(P, t, k))));
}
// ARRASTAR PEÇA na prévia: pega a peça de cima no ponto (pela caixa) e move o grupo inteiro dela (ex.: todas as bocas)
function arrastar(P, atual) {
  const c = $('#pv'); if (!reg) { c.onpointerdown = null; c.style.cursor = ''; return; } c.style.cursor = 'grab';
  const un = ev => { const r = c.getBoundingClientRect(), k = c.height / 1200, px = (ev.clientX - r.left) * c.width / r.width, py = (ev.clientY - r.top) * c.height / r.height; return { x: (px - c.width / 2) / k, y: (py - 1390 * k) / k }; };
  const pecaDe = (nome) => nome === 'pupilas' ? P.pupilas?.[0] : nome === 'olhos' ? P.olhos[atual.olhos] : nome === 'boca' ? P.boca[atual.boca] : nome === 'sobrancelhas' ? P.sobrancelhas?.[atual.sobrancelhas] : nome === 'rosto' ? P.rosto?.[atual.rosto] : nome.startsWith('braco') ? P[nome.split('.')[0]][atual[nome.split('.')[0]]]?.[nome.split('.')[1]] : P.pecas[nome];
  c.onpointerdown = ev => {
    const u = un(ev), nome = [...P.ordem].reverse().find(n => { const p = pecaDe(n); return p && u.x >= p.x && u.x <= p.x + p.w && u.y >= p.y && u.y <= p.y + p.h; }); if (!nome) return;
    const g = Imp.grupoDe(nome), l = Imp.pecasDoGrupo(P, g), ini = l.map(p => [p.x, p.y]); arrasto = { g, u, d: { x: 0, y: 0 } }; c.setPointerCapture(ev.pointerId); c.style.cursor = 'grabbing';
    c.onpointermove = e => { const v = un(e); arrasto.d = { x: v.x - u.x, y: v.y - u.y }; l.forEach((p, i) => { p.x = ini[i][0] + arrasto.d.x; p.y = ini[i][1] + arrasto.d.y; }); boneco(c, P, atual, true); };
    c.onpointerup = tenta(async () => { c.onpointermove = c.onpointerup = null; c.style.cursor = 'grab'; const { d } = arrasto; arrasto = null; l.forEach((p, i) => { p.x = ini[i][0]; p.y = ini[i][1]; }); if (Math.hypot(d.x, d.y) < 2) return boneco(c, P, atual, true);
      const novo = await Imp.mover(reg, g, d.x, d.y); personagens[reg.id] = await Imp.montar(novo); await pinta(); aoMudar(reg.id); aviso('Peça movida. Vale nos projetos que usam este personagem.'); });
  };
}
const exemplo = () => tenta(async () => { const ja = regs.find(r => r.nome === 'Boneco de exemplo'); if (ja) { quem = ja.id; poseAtual = ''; pv = {}; return pinta(); } aviso('Abrindo o boneco de exemplo…'); const b = await (await fetch(new URL('../personagens/exemplos/boneco.psd', import.meta.url))).blob(); await recebe([new File([b], 'Boneco de exemplo.psd')]); })();
function escolhe(troca, pasta) {
  const i = el('input', { type: 'file', multiple: true, accept: '.psd,.psb,.png,.webp' }); if (pasta) i.webkitdirectory = true;
  i.onchange = () => recebe([...i.files], troca); i.click();
}
export const recebe = (files, troca) => tenta(async () => {
  if (!files.length) return; aviso('Lendo o arquivo…');
  await new Promise(r => setTimeout(r, 30));
  if (troca && reg) {
    const r = await Imp.atualizar(reg, files); personagens[reg.id] = await Imp.montar(r.novo); await pinta(); aoMudar(reg.id); relato(r.novo, `Atualizado.${r.entraram ? ` ${r.entraram} pose(s) nova(s).` : ''}${r.sairam.length ? ` Saíram: ${r.sairam.join(', ')}.` : ''}`);
  } else { const r = await Imp.criar(files); personagens[r.id] = await Imp.montar(r); quem = r.id; poseAtual = ''; pv = {}; await pinta(); relato(r, 'Personagem pronto.'); }
})();
function relato(r, txt) {
  const P = r.P, n = o => Object.keys(o).length, partes = [[n(P.poses), 'pose(s)'], [n(P.expressoes), 'expressão(ões)'], [n(P.pecas), 'parte(s) fixa(s)'], [n(P.olhos), 'olho(s)'], [n(P.boca), 'boca(s)']].filter(x => x[0]).map(x => x.join(' ')).join(', ');
  if (!r.avisos.length) return aviso(`${txt} ${partes}.`);
  janela(txt, [el('p', { textContent: partes + '.' }), el('p', { textContent: 'Para conferir:' }), el('ul', { className: 'avisos' }, ...r.avisos.slice(0, 8).map(a => el('li', { textContent: a })), ...(r.avisos.length > 8 ? [el('li', { textContent: `e mais ${r.avisos.length - 8}` })] : []))], [el('button', { className: 'bt', textContent: 'Abrir camadas', onclick: tenta(async () => { fecha(); await camadas(); }) }), el('button', { className: 'bt p', textContent: 'Entendi', onclick: fecha })]);
}
function mais() {
  const nome = el('input', { className: 'campo', value: reg.nome, ariaLabel: 'Nome do personagem', maxLength: 60 });
  const aplica = async r => { personagens[r.id] = await Imp.montar(r); await pinta(); aoMudar(r.id); };
  janela('Personagem', [nome, el('div', { className: 'pilha' },
    el('button', { className: 'bt', textContent: reg.modo === 'psd' ? 'Baixar o PSD original' : 'Baixar os PNGs originais', onclick: tenta(async () => { for (const a of reg.arquivos) baixar(await Guarda.arquivo(a.arq), a.caminho.split('/').pop()); }) }),
    el('button', { className: 'bt', textContent: 'Voltar à versão anterior', disabled: !reg.versoes.length, onclick: tenta(async () => { await aplica(await Imp.voltar(reg)); fecha(); aviso('Voltou à versão anterior.'); }) }),
    el('button', { className: 'bt perigo', textContent: 'Apagar personagem', onclick: () => { fecha(); janela('Apagar este personagem?', [el('p', { textContent: `"${reg.nome}" só existe neste computador e não volta.` })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt perigo', textContent: 'Apagar', onclick: tenta(async () => { const usam = (await Guarda.projetos()).filter(x => x.p.elenco.some(e => e.personagem === reg.id)); if (usam.length) throw Error(`Está em uso no projeto "${usam[0].p.nome}".`); await Guarda.apagarPersonagem(reg.id); delete personagens[reg.id]; fecha(); await pinta(); }) })]); } }))],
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
  desenha(); const d = janela('Camadas de ' + reg.nome, [el('div', { className: 'abre-psd' }, c, el('div', { className: 'lista-cam' }, ...linhas))], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt p', textContent: 'Aplicar', onclick: tenta(async () => { const r = await Imp.refaz({ ...reg, ajustes: JSON.parse(JSON.stringify(aj)) }); personagens[r.id] = await Imp.montar(r); fecha(); await pinta(); aoMudar(r.id); aviso('Camadas reorganizadas.'); }) })]);
  d.classList.add('larga');
}
