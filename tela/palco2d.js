// PALCO 2D (camadas) com o mesmo jeito do Blender do palco 3D: navegar, escolher e mexer nas camadas, guardado neste computador.
// Navegar: botão do meio (ou Alt + esquerdo) arrasta · Ctrl + meio ou a roda aproximam · Home mostra tudo · . foca no escolhido
// Mexer: clique escolhe (camada travada só pela lista) · G move · R gira · S tamanho · X Y travam o eixo do G · clique ou Enter confirma, botão direito ou Esc cancela
//   H esconde · Alt + H mostra tudo · Ctrl + M espelha · Ctrl + Z desfaz · Ctrl + Shift + Z refaz · Ctrl + S salva
import { ic } from './icones.js';
const GRAU = Math.PI / 180, COR = { x: '#ff3352', y: '#8bdc00' };

export async function abrePalco2d({ el, aviso, tenta, Guarda, caixa, x, base, aoSujar, nuvem }) {
  const c = await (await fetch(base + 'cenario.json', { credentials: 'same-origin' })).json(), W = c.w || 1920, H = c.h || 1080;
  const cams = (c.camadas || []).filter(k => k.arq); cams.forEach((k, n) => { k.id = k.id || 'camada' + n; });
  const imgs = new Map(await Promise.all(cams.map(k => new Promise(ok => { const i = new Image(); i.onload = () => ok([k.id, i]); i.onerror = () => ok([k.id, null]); i.src = base + k.arq; }))));
  cams.forEach(k => { k.orig = { cx: k.cx ?? W / 2, cy: k.cy ?? H / 2, s: k.s ?? 1, r: k.r || 0, flip: !!k.flip, oculta: !!k.oculta }; Object.assign(k, k.orig); });
  const chave = 'palco2d:' + x.id; let mudou = false;
  try { let sal = await Guarda.arquivo(chave); try { const n = await nuvem?.baixa(); if (n) { sal = n; await Guarda.porArquivo(chave, n); } } catch { } if (sal?.camadas) for (const k of cams) if (sal.camadas[k.id]) Object.assign(k, sal.camadas[k.id]); } catch { }
  const estado = k => ({ cx: k.cx, cy: k.cy, s: k.s, r: k.r, flip: k.flip, oculta: k.oculta }), poe = (k, e) => Object.assign(k, e);
  const atras = [], frente = [];
  const marca = (l, antes) => { atras.push({ l, antes, depois: l.map(estado) }); if (atras.length > 100) atras.shift(); frente.length = 0; suja(); };
  const desfaz = () => { const a = atras.pop(); if (!a) return; a.l.forEach((k, i) => poe(k, a.antes[i])); frente.push(a); suja(); };
  const refaz = () => { const a = frente.pop(); if (!a) return; a.l.forEach((k, i) => poe(k, a.depois[i])); atras.push(a); suja(); };
  function suja() { mudou = true; aoSujar?.(true); pintaLado(); desenha(); }
  // nuvem: se o palco já foi para a nuvem da equipe, cada salvar vai junto; senão, o botão da nuvem manda
  const erroN = e => aviso(e.tipo === 'conflito' ? 'Alguém salvou este palco na nuvem antes de você. Feche e abra de novo para ver a versão de lá.' : e.tipo === 'login' || e.status === 401 ? 'Entre com a sua conta do Estúdio para usar a nuvem.' : 'Nuvem: ' + e.message, true);
  async function mandaNuvem(d) { try { await nuvem.manda(d); aviso('Palco salvo na nuvem.'); } catch (e) { erroN(e); } pintaLado(); }
  async function salva(calado) { const o = {}; for (const k of cams) if (JSON.stringify(estado(k)) !== JSON.stringify(k.orig)) o[k.id] = estado(k); const d = { camadas: o, em: Date.now() }; await Guarda.porArquivo(chave, d); mudou = false; aoSujar?.(false); pintaLado();
    if (calado) return d; if (nuvem?.esta()) await mandaNuvem(d); else aviso('Palco salvo neste computador.'); return d; }
  async function original() { const antes = cams.map(estado); cams.forEach(k => poe(k, k.orig)); marca(cams, antes); }
  // ---------- tela ----------
  const cv = el('canvas', { className: 'pc-cv', tabIndex: 0 }), info = el('div', { className: 'b3-info' }), status = el('div', { className: 'b3-status' }), lado = el('aside', { className: 'b3-lado' });
  const navBt = (icone, dica, f) => el('button', { className: 'b3-nb', title: dica, ariaLabel: dica, onpointerdown: f }, ic(icone, 16));
  const caixaF = el('div', { className: 'b3-ferr' }, ...[['sel', 'cursor', 'Escolher (clique)'], ['g', 'mover', 'Mover (G)'], ['r', 'girar', 'Girar (R)'], ['s', 'escala', 'Tamanho (S)']].map(([k, i, d]) => el('button', { title: d, ariaLabel: d, onclick: () => { if (k !== 'sel') comeca(k); cv.focus(); } }, ic(i, 17))));
  const area = el('div', { className: 'b3-area' }, cv, info, el('div', { className: 'b3-nav', style: 'top:12px' }, navBt('zoom', 'Arraste para aproximar', e => arrastaNav(e, 'zoom')), navBt('mao', 'Arraste para mover a vista', e => arrastaNav(e, 'pan')), navBt('enquadrar', 'Mostrar tudo (Home)', e => { e.preventDefault(); zoom = 1; ox = oy = 0; desenha(); })), caixaF, status);
  caixa.replaceChildren(area, lado);
  // ---------- vista: zoom e deslocamento; k = pixels da tela por pixel do palco ----------
  let zoom = 1, ox = 0, oy = 0, sel = null, modal = null, mouse = [0, 0];
  const escala = () => { const b = area.getBoundingClientRect(); return Math.min(b.width / W, (b.height - 26) / H) * .96 * zoom; };
  const paraTela = (px, py) => { const b = area.getBoundingClientRect(), k = escala(); return [b.left + b.width / 2 + ox + (px - W / 2) * k, b.top + (b.height - 26) / 2 + oy + (py - H / 2) * k]; };
  const doPalco = (sx, sy) => { const b = area.getBoundingClientRect(), k = escala(); return [(sx - b.left - b.width / 2 - ox) / k + W / 2, (sy - b.top - (b.height - 26) / 2 - oy) / k + H / 2]; };
  const filtroDe = f => f ? `brightness(${(f.luz ?? 100) / 100}) contrast(${(f.con ?? 100) / 100}) saturate(${(f.sat ?? 100) / 100}) hue-rotate(${f.mat || 0}deg)` : '';
  function desenha() {
    const b = area.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = b.width * dpr; cv.height = b.height * dpr; const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#393939'; g.fillRect(0, 0, b.width, b.height);
    const k = escala(), [x0, y0] = paraTela(0, 0).map((v, i) => v - [b.left, b.top][i]); g.translate(x0, y0); g.scale(k, k);
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    for (const l of cams) { const i = imgs.get(l.id); if (!i || l.oculta) continue; g.save(); g.translate(l.cx, l.cy); g.rotate(l.r * GRAU); g.scale(l.s * (l.flip ? -1 : 1), l.s); g.filter = [filtroDe(c.cena), filtroDe(l.fx)].filter(Boolean).join(' ') || 'none'; g.drawImage(i, -(l.w || i.width) / 2, -(l.h || i.height) / 2, l.w || i.width, l.h || i.height); g.restore(); }
    g.restore(); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1 / k; g.strokeRect(0, 0, W, H);
    if (sel && !sel.oculta) { const i = imgs.get(sel.id), w = sel.w || i?.width || 100, h = sel.h || i?.height || 100; g.save(); g.translate(sel.cx, sel.cy); g.rotate(sel.r * GRAU); g.scale(sel.s, sel.s); g.strokeStyle = '#ffa033'; g.lineWidth = 2 / k / sel.s; g.strokeRect(-w / 2, -h / 2, w, h); g.restore(); }
    if (modal?.eixo) { g.strokeStyle = COR[modal.eixo]; g.lineWidth = 1.5 / k; g.beginPath(); if (modal.eixo === 'x') { g.moveTo(-W, modal.p0[1]); g.lineTo(2 * W, modal.p0[1]); } else { g.moveTo(modal.p0[0], -H); g.lineTo(modal.p0[0], 2 * H); } g.stroke(); }
    info.replaceChildren(el('b', { textContent: `${Math.round(k * 100)}%` }), el('span', { textContent: sel ? sel.nome || sel.id : x.nome }));
  }
  // ---------- escolher: a camada mais da frente que tem desenho no ponto (olha a transparência numa cópia pequena) ----------
  const mascaras = new Map();
  function temDesenho(l, lx, ly) { const i = imgs.get(l.id); if (!i) return false; let m = mascaras.get(l.id);
    if (!m) { const t = Math.min(1, 256 / Math.max(i.width, i.height)), cc = document.createElement('canvas'); cc.width = Math.max(1, Math.round(i.width * t)); cc.height = Math.max(1, Math.round(i.height * t)); const gg = cc.getContext('2d', { willReadFrequently: true }); gg.drawImage(i, 0, 0, cc.width, cc.height); try { m = { d: gg.getImageData(0, 0, cc.width, cc.height).data, w: cc.width, h: cc.height }; } catch { m = { d: null }; } mascaras.set(l.id, m); }
    const w = l.w || i.width, h = l.h || i.height; if (!m.d) return true; const px = Math.floor((lx / w + .5) * m.w), py = Math.floor((ly / h + .5) * m.h); return px >= 0 && py >= 0 && px < m.w && py < m.h && m.d[(py * m.w + px) * 4 + 3] > 20; }
  function pega(sx, sy) { const [px, py] = doPalco(sx, sy);
    for (let n = cams.length - 1; n >= 0; n--) { const l = cams[n], i = imgs.get(l.id); if (l.oculta || l.trava || !i) continue; const dx = px - l.cx, dy = py - l.cy, a = -l.r * GRAU, lx = (dx * Math.cos(a) - dy * Math.sin(a)) / l.s * (l.flip ? -1 : 1), ly = (dx * Math.sin(a) + dy * Math.cos(a)) / l.s;
      if (Math.abs(lx) <= (l.w || i.width) / 2 && Math.abs(ly) <= (l.h || i.height) / 2 && temDesenho(l, lx, ly)) return l; } return null; }
  function escolhe(l) { sel = l; pintaLado(); desenha(); }
  // ---------- G R S ----------
  function comeca(tipo) { if (!sel) { aviso('Escolha uma camada primeiro (clique nela).'); return; } if (modal) return; modal = { tipo, eixo: null, antes: [estado(sel)], m0: [...mouse], p0: [sel.cx, sel.cy], centro: paraTela(sel.cx, sel.cy), r0: sel.r, s0: sel.s }; pintaStatus(); }
  function aplica() { const M = modal, l = sel, [mx, my] = mouse, k = escala();
    if (M.tipo === 'g') { const dx = (mx - M.m0[0]) / k, dy = (my - M.m0[1]) / k; l.cx = M.p0[0] + (M.eixo === 'y' ? 0 : dx); l.cy = M.p0[1] + (M.eixo === 'x' ? 0 : dy); }
    if (M.tipo === 'r') { const a0 = Math.atan2(M.m0[1] - M.centro[1], M.m0[0] - M.centro[0]), a1 = Math.atan2(my - M.centro[1], mx - M.centro[0]); l.r = M.r0 + (a1 - a0) / GRAU; }
    if (M.tipo === 's') { const d0 = Math.hypot(M.m0[0] - M.centro[0], M.m0[1] - M.centro[1]) || 1; l.s = Math.max(.01, M.s0 * Math.hypot(mx - M.centro[0], my - M.centro[1]) / d0); }
    pintaStatus(); pintaItem(); desenha(); }
  function fim(ok) { const M = modal; modal = null; if (!ok) poe(sel, M.antes[0]); else marca([sel], M.antes); pintaStatus(); pintaLado(); desenha(); }
  function pintaStatus() { if (modal) { const M = modal, l = sel, v = M.tipo === 'g' ? `D: ${Math.round(l.cx - M.p0[0])} px  ${Math.round(l.cy - M.p0[1])} px` : M.tipo === 'r' ? `Giro: ${(l.r - M.r0).toFixed(1)}°` : `Tamanho: ${(l.s / M.s0).toFixed(3)}`;
      status.replaceChildren(el('b', { textContent: v + (M.eixo ? `  ·  só no ${M.eixo.toUpperCase()}` : '') }), el('span', { textContent: (M.tipo === 'g' ? 'X Y travam o eixo · ' : '') + 'clique ou Enter confirma · botão direito ou Esc cancela' })); return; }
    status.replaceChildren(el('span', { textContent: 'Clique escolhe · G move · R gira · S tamanho · H esconde · Ctrl+M espelha · botão do meio (ou Alt + esquerdo) arrasta a vista · roda aproxima · Home mostra tudo' })); }
  // ---------- painel: camadas (a da frente em cima) e Item ----------
  function pintaItem() { const box = lado.querySelector('.b3-item'); if (!box) return; if (!sel) { box.replaceChildren(el('p', { className: 'fraco', textContent: 'Clique numa camada para ver e mudar a posição, o giro e o tamanho.' })); return; }
    const l = sel, num = (rot, v, f, un, passo = 1) => el('label', {}, el('span', { textContent: rot }), el('input', { className: 'campo', type: 'number', step: passo, value: Math.round(v * 1000) / 1000, onchange: e => { const antes = [estado(l)]; f(+e.target.value); marca([l], antes); } }), el('em', { textContent: un }));
    box.replaceChildren(el('h4', { textContent: l.nome || l.id }), el('span', { className: 'b3-l', textContent: 'Posição' }), el('div', { className: 'b3-trio' }, num('X', l.cx, v => l.cx = v, 'px'), num('Y', l.cy, v => l.cy = v, 'px')),
      el('span', { className: 'b3-l', textContent: 'Giro e tamanho' }), el('div', { className: 'b3-trio' }, num('°', l.r, v => l.r = v, '', 1), num('×', l.s, v => l.s = Math.max(.01, v), '', .05)),
      el('label', { className: 'chk' }, el('input', { type: 'checkbox', checked: l.flip, onchange: () => { const antes = [estado(l)]; l.flip = !l.flip; marca([l], antes); } }), 'Espelhar (Ctrl+M)'));
    box.querySelectorAll('.b3-trio label span').forEach((s, i) => { if (i < 2) s.style.color = [COR.x, COR.y][i]; }); }
  function pintaLado() {
    const lista = el('div', { className: 'b3-lista' }, ...[...cams].reverse().map(l => el('div', { className: 'b3-ob' + (l === sel ? ' on' : '') + (l.oculta ? ' esc' : ''), onclick: () => escolhe(l) }, ic(l.trava ? 'cadeado' : 'imagem', 13), el('span', { textContent: l.nome || l.id }),
      el('button', { className: 'b3-olho', title: l.oculta ? 'Mostrar' : 'Esconder (H)', onclick: e => { e.stopPropagation(); const antes = [estado(l)]; l.oculta = !l.oculta; marca([l], antes); } }, ic(l.oculta ? 'olhoF' : 'olho', 13)))));
    lado.replaceChildren(el('div', { className: 'b3-cab' }, el('b', { textContent: 'Camadas' }), el('span', { className: 'fraco', textContent: String(cams.length) })), lista, el('div', { className: 'b3-cab' }, el('b', { textContent: 'Item' })), el('div', { className: 'b3-item' }),
      el('div', { className: 'b3-pe' }, el('button', { className: 'bt' + (mudou ? ' p' : ''), disabled: !mudou, onclick: tenta(salva) }, ic(nuvem?.esta() ? 'nuvem' : 'salvar', 14), mudou ? 'Salvar (Ctrl+S)' : nuvem?.esta() ? 'Salvo na nuvem' : 'Salvo neste computador'), nuvem && !nuvem.esta() ? el('button', { className: 'bt', title: 'Salvar na nuvem', ariaLabel: 'Salvar na nuvem', onclick: tenta(async () => { await mandaNuvem(await salva(true)); }) }, ic('nuvem', 14)) : null, el('button', { className: 'bt', title: 'Voltar tudo ao original', onclick: tenta(original) }, ic('desfazer', 14))));
    pintaItem(); lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' }); }
  // ---------- mouse e teclado ----------
  function arrastaNav(e, tipo) { e.preventDefault(); let ult = [e.clientX, e.clientY]; const b = e.currentTarget; b.setPointerCapture(e.pointerId);
    b.onpointermove = ev => { const dx = ev.clientX - ult[0], dy = ev.clientY - ult[1]; ult = [ev.clientX, ev.clientY]; if (tipo === 'zoom') zoom = Math.min(12, Math.max(.2, zoom * Math.exp(-dy * .01))); else { ox += dx; oy += dy; } desenha(); }; b.onpointerup = () => { b.onpointermove = b.onpointerup = null; }; }
  let arr = null; cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.onpointerdown = e => { cv.focus(); mouse = [e.clientX, e.clientY]; if (modal) { e.preventDefault(); return fim(e.button === 0); }
    if (e.button === 1 || e.button === 0 && e.altKey) { e.preventDefault(); arr = { tipo: e.ctrlKey ? 'zoom' : 'pan', ult: [e.clientX, e.clientY] }; cv.setPointerCapture(e.pointerId); return; } if (e.button === 0) arr = { tipo: 'clique', ini: [e.clientX, e.clientY] }; };
  cv.onpointermove = e => { mouse = [e.clientX, e.clientY]; if (modal) return aplica(); if (!arr || arr.tipo === 'clique') return; const dx = e.clientX - arr.ult[0], dy = e.clientY - arr.ult[1]; arr.ult = [e.clientX, e.clientY]; if (arr.tipo === 'pan') { ox += dx; oy += dy; } else zoom = Math.min(12, Math.max(.2, zoom * Math.exp(-dy * .01))); desenha(); };
  cv.onpointerup = e => { if (arr?.tipo === 'clique' && Math.hypot(e.clientX - arr.ini[0], e.clientY - arr.ini[1]) < 5) escolhe(pega(e.clientX, e.clientY)); arr = null; };
  cv.onwheel = e => { e.preventDefault(); if (modal) return; const b = area.getBoundingClientRect(), z = Math.min(12, Math.max(.2, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))), mx = e.clientX - b.left - b.width / 2, my = e.clientY - b.top - (b.height - 26) / 2; ox = mx - (mx - ox) * z / zoom; oy = my - (my - oy) * z / zoom; zoom = z; desenha(); };
  const ativo = () => caixa.isConnected && !document.activeElement?.closest?.('input,textarea,select') && !document.querySelector('dialog[open]');
  function tecla(e) { if (!ativo()) return; const k = e.key.toLowerCase();
    if (modal) { if (modal.tipo === 'g' && (k === 'x' || k === 'y')) { modal.eixo = modal.eixo === k ? null : k; aplica(); } else if (k === 'escape') fim(false); else if (k === 'enter') fim(true); e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); return tenta(salva)(); }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return e.shiftKey ? refaz() : desfaz(); }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return refaz(); }
    if ((e.ctrlKey || e.metaKey) && k === 'm' && sel) { e.preventDefault(); const antes = [estado(sel)]; sel.flip = !sel.flip; return marca([sel], antes); }
    if (e.ctrlKey || e.metaKey) return;
    if (k === 'home') { e.preventDefault(); zoom = 1; ox = oy = 0; return desenha(); }
    if ((k === '.' || e.code === 'NumpadDecimal') && sel) { e.preventDefault(); const kk = escala() / zoom; zoom = 2.5; ox = -(sel.cx - W / 2) * kk * zoom; oy = -(sel.cy - H / 2) * kk * zoom; return desenha(); }
    if (['g', 'r', 's'].includes(k)) { e.preventDefault(); return comeca(k); }
    if (k === 'h' && e.altKey) { e.preventDefault(); const l = cams.filter(c2 => c2.oculta), antes = l.map(estado); l.forEach(c2 => c2.oculta = false); if (l.length) marca(l, antes); return; }
    if (k === 'h' && sel) { e.preventDefault(); const antes = [estado(sel)]; sel.oculta = true; marca([sel], antes); return; }
    if (k === 'escape' && sel) escolhe(null); }
  addEventListener('keydown', tecla);
  const ro = new ResizeObserver(desenha); ro.observe(area); pintaLado(); pintaStatus(); desenha(); cv.focus();
  return { parar() { ro.disconnect(); removeEventListener('keydown', tecla); }, get mudou() { return mudou; }, salva };
}
