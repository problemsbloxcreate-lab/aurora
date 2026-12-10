// PLAYER DE TELA CHEIA, no jeito do YouTube: só a prévia, faixa escura em cima (nome) e embaixo (controles), barra de tempo que engrossa
// com o mouse e mostra o quadro daquele ponto, ícone grande no meio ao tocar, parar e pular, volume que abre com o mouse.
// Atalhos na tela cheia: K ou espaço (tocar/parar), J/L (10 s), ←/→ (5 s), , e . (um quadro, parado), 0–9 (pula para 0–90%),
// Home/End, M (sem som), ↑/↓ (volume), F ou dois cliques (sai), Esc. Fora da tela cheia, F entra.
// O volume vale para o que toca na prévia; não muda o projeto nem o vídeo exportado.
import { ic } from './icones.js';

const fmt = s => { s = Math.max(0, Math.floor(s + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function ligarPlayer({ pal, canvas, el, ganho, tocar, tocando, tempo, vai, dur, fps, repinta, tam = () => [1080, 1920], titulo = () => '', previa }) {
  const bt = (nome, tit, f, extra = '') => { const b = el('button', { className: 'pl-b ' + extra, title: tit, ariaLabel: tit, onclick: e => { e.stopPropagation(); f(); } }, ic(nome, 22)); return b; };
  const troca = (b, nome, tit) => { b.replaceChildren(ic(nome, 22)); b.title = b.ariaLabel = tit; };
  // barra de tempo: carregado, tocado, bolinha e a dica com o quadro daquele ponto
  const feito = el('i', { className: 'pl-feito' }), bola = el('b', { className: 'pl-bola' }), sob = el('i', { className: 'pl-sob' });
  const dicaC = el('canvas', { className: 'pl-dc' }), dicaT = el('span'), dica = el('div', { className: 'pl-dica' }, dicaC, dicaT);
  const barra = el('div', { className: 'pl-barra', role: 'slider', ariaLabel: 'Tempo do vídeo', tabIndex: -1 }, el('i', { className: 'pl-trilho' }), sob, feito, bola, dica);
  const bTocar = bt('tocar', 'Tocar (K)', () => { tocar(); flash(tocando() ? 'tocar' : 'pausa'); });
  const bVolta = bt('pular10', 'Voltar 10 s (J)', () => pula(-10)), bVai = bt('pular10f', 'Avançar 10 s (L)', () => pula(10));
  const bSom = bt('som', 'Sem som (M)', () => mudo(!sem));
  const vol = el('input', { type: 'range', className: 'pl-vol', min: 0, max: 1, step: .01, ariaLabel: 'Volume', oninput: () => poeVol(+vol.value), onclick: e => e.stopPropagation() });
  const hora = el('span', { className: 'pl-hora' }), nome = el('div', { className: 'pl-tit' });
  const bSai = bt('sair', 'Sair da tela cheia (F)', () => alterna());
  const meio = el('div', { className: 'pl-meio' });
  const caixa = el('div', { className: 'pl' }, el('div', { className: 'pl-cima' }, nome), meio, el('div', { className: 'pl-baixo' }, barra, el('div', { className: 'pl-bts' }, bTocar, bVolta, bVai, el('span', { className: 'pl-v' }, bSom, vol), hora, el('span', { className: 'esp' }), bSai)));
  pal.append(caixa);

  // volume guardado neste navegador
  let volume = 1, sem = false; try { volume = Math.min(1, Math.max(0, +(localStorage.getItem('au-volume') ?? 1))); sem = localStorage.getItem('au-mudo') === '1'; } catch { }
  const aplica = () => { ganho.gain.value = sem ? 0 : volume; vol.value = sem ? 0 : volume; vol.style.setProperty('--v', (sem ? 0 : volume) * 100 + '%'); troca(bSom, sem || !volume ? 'semSom' : volume < .5 ? 'somBaixo' : 'som', sem ? 'Com som (M)' : 'Sem som (M)'); try { localStorage.setItem('au-volume', volume); localStorage.setItem('au-mudo', sem ? '1' : '0'); } catch { } };
  const poeVol = v => { volume = v; sem = v === 0; aplica(); };
  const mudo = v => { sem = v; if (!sem && !volume) volume = .5; aplica(); };
  aplica();

  // ícone grande no meio, que some sozinho (tocar, parar, pular, volume)
  let fl = 0; function flash(nome, texto) { meio.replaceChildren(el('div', { className: 'pl-fl' }, ic(nome, 36), texto ? el('b', { textContent: texto }) : null)); meio.classList.remove('on'); void meio.offsetWidth; meio.classList.add('on'); clearTimeout(fl); fl = setTimeout(() => meio.classList.remove('on'), 650); }
  const pula = s => { vai(tempo() + s, tocando()); flash(s < 0 ? 'pular10' : 'pular10f', (s > 0 ? '+' : '−') + Math.abs(s) + ' s'); mostra(); };

  // controles somem enquanto toca e o mouse fica parado
  let some = 0; const mostra = () => { caixa.classList.add('on'); pal.classList.remove('sem-cursor'); clearTimeout(some); some = setTimeout(() => { if (tocando() && !caixa.querySelector('.pl-baixo').matches(':hover')) { caixa.classList.remove('on'); pal.classList.add('sem-cursor'); } }, 2500); };
  pal.addEventListener('pointermove', () => { if (cheia()) mostra(); });
  let clq = 0; caixa.addEventListener('click', e => { if (!cheia() || e.target.closest('.pl-baixo')) return; clearTimeout(clq); clq = setTimeout(() => { tocar(); flash(tocando() ? 'tocar' : 'pausa'); mostra(); }, 220); });
  caixa.addEventListener('dblclick', e => { if (e.target.closest('.pl-baixo')) return; clearTimeout(clq); alterna(); });

  // barra: arrastar segue o dedo e volta a tocar se estava tocando; passar o mouse mostra o quadro e a hora
  const pos = (ev, r = barra.getBoundingClientRect()) => Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width));
  barra.addEventListener('pointermove', ev => { const p = pos(ev), d = dur(); dica.style.left = p * 100 + '%'; sob.style.width = p * 100 + '%'; dicaT.textContent = fmt(p * d);
    if (previa) { const [W, H] = tam(), k = 160 / Math.max(W, H); dicaC.width = Math.round(W * k); dicaC.height = Math.round(H * k); previa(dicaC, p * d); } });
  barra.addEventListener('pointerdown', e => {
    e.stopPropagation(); const ia = tocando(); barra.setPointerCapture(e.pointerId); vai(pos(e) * dur(), false); barra.classList.add('arrasta');
    barra.onpointermove = null; const mexe = ev => vai(pos(ev) * dur(), false); barra.addEventListener('pointermove', mexe);
    barra.onpointerup = ev => { barra.removeEventListener('pointermove', mexe); barra.onpointerup = null; barra.classList.remove('arrasta'); vai(pos(ev) * dur(), ia); };
  });

  // tela cheia de verdade ou, se o navegador não deixar, a prévia ocupando a janela inteira (Esc sai)
  const cheia = () => document.fullscreenElement === pal || pal.classList.contains('cheia-janela');
  function pinta() {
    if (!cheia()) return; const d = dur(), p = d ? Math.min(1, tempo() / d) : 0;
    feito.style.width = p * 100 + '%'; bola.style.left = p * 100 + '%'; hora.textContent = `${fmt(tempo())} / ${fmt(d)}`; nome.textContent = titulo();
    const t = tocando(); if (bTocar.dataset.t !== String(t)) { bTocar.dataset.t = t; troca(bTocar, t ? 'pausa' : 'tocar', t ? 'Parar (K)' : 'Tocar (K)'); }
    if (!t) caixa.classList.add('on');
  }
  const muda = () => { const c = cheia(), [W, H] = tam(), k = c ? Math.min(1, Math.max(screen.width * devicePixelRatio / W, screen.height * devicePixelRatio / H)) : 960 / Math.max(W, H); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); pal.classList.toggle('em-cheia', c); if (c) mostra(); repinta(); pinta(); };
  async function alterna() {
    if (pal.classList.contains('cheia-janela')) { pal.classList.remove('cheia-janela'); return muda(); }
    if (document.fullscreenElement) return document.exitFullscreen();
    // se o navegador não deixar (ou não responder, como em janela embutida), a prévia ocupa a janela inteira
    try { await Promise.race([pal.requestFullscreen(), new Promise((_, no) => setTimeout(no, 600))]); } catch { if (!document.fullscreenElement) { pal.classList.add('cheia-janela'); muda(); } }
  }
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) pal.classList.remove('cheia-janela'); muda(); });

  /** Atalhos. Devolve true quando a tecla foi usada aqui. */
  function tecla(e) {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (k === 'f') { e.preventDefault(); alterna(); return true; }
    if (!cheia()) return false;
    if (k === 'escape' && pal.classList.contains('cheia-janela')) { alterna(); return true; }
    if (k === 'k' || k === ' ') { e.preventDefault(); tocar(); flash(tocando() ? 'tocar' : 'pausa'); mostra(); return true; }
    if (k === 'j' || k === 'l') { e.preventDefault(); pula(k === 'j' ? -10 : 10); return true; }
    if (k === 'arrowleft' || k === 'arrowright') { e.preventDefault(); pula(k === 'arrowleft' ? -5 : 5); return true; }
    if ((k === ',' || k === '.') && !tocando()) { e.preventDefault(); vai(tempo() + (k === ',' ? -1 : 1) / fps(), false); mostra(); return true; }
    if (/^[0-9]$/.test(k)) { e.preventDefault(); vai(dur() * +k / 10, tocando()); mostra(); return true; }
    if (k === 'home' || k === 'end') { e.preventDefault(); vai(k === 'home' ? 0 : dur(), false); mostra(); return true; }
    if (k === 'm') { mudo(!sem); flash(sem ? 'semSom' : 'som'); mostra(); return true; }
    if (k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); poeVol(Math.min(1, Math.max(0, Math.round((sem ? 0 : volume) * 20 + (k === 'arrowup' ? 1 : -1)) / 20))); flash(volume ? 'som' : 'semSom', Math.round(volume * 100) + '%'); mostra(); return true; }
    return false;
  }
  return { pinta, tecla, alterna };
}
