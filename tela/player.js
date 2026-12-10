// PLAYER DE TELA CHEIA, no jeito do YouTube: mostra só a prévia (nada do editor), com barra de tempo, volume e atalhos iguais.
// Atalhos na tela cheia: K ou espaço (tocar/parar), J/L (10 s), ←/→ (5 s), , e . (um quadro, parado), 0–9 (pula para 0–90%),
// Home/End, M (sem som), ↑/↓ (volume), F (sai). Fora da tela cheia, F ou Shift+F entra.
// O volume vale para o que toca na prévia; não muda o projeto nem o vídeo exportado.

const fmt = s => { s = Math.max(0, Math.floor(s + 1e-6)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export function ligarPlayer({ pal, canvas, el, ganho, tocar, tocando, tempo, vai, dur, fps, repinta, tam = () => [1080, 1920] }) {
  const feito = el('i', { className: 'pl-feito' }), bola = el('b', { className: 'pl-bola' }), barra = el('div', { className: 'pl-barra', role: 'slider', ariaLabel: 'Tempo do vídeo' }, feito, bola);
  const bTocar = el('button', { className: 'pl-b', ariaLabel: 'Tocar (K)', title: 'Tocar (K)', onclick: () => tocar() });
  const bSom = el('button', { className: 'pl-b', title: 'Sem som (M)', onclick: () => mudo(!sem) });
  const vol = el('input', { type: 'range', className: 'pl-vol', min: 0, max: 1, step: .01, ariaLabel: 'Volume', oninput: () => poeVol(+vol.value) });
  const hora = el('span', { className: 'pl-hora' });
  const sai = el('button', { className: 'pl-b pl-sai', title: 'Sair da tela cheia (F)', textContent: '⛶', onclick: () => alterna() });
  const caixa = el('div', { className: 'pl' }, barra, el('div', { className: 'pl-bts' }, bTocar, bSom, vol, hora, el('span', { className: 'esp' }), sai));
  pal.append(caixa);

  // volume guardado neste navegador
  let volume = 1, sem = false; try { volume = Math.min(1, Math.max(0, +(localStorage.getItem('au-volume') ?? 1))); sem = localStorage.getItem('au-mudo') === '1'; } catch { }
  const aplica = () => { ganho.gain.value = sem ? 0 : volume; vol.value = sem ? 0 : volume; bSom.textContent = sem || !volume ? '🔇' : volume < .5 ? '🔉' : '🔊'; bSom.ariaLabel = sem ? 'Com som (M)' : 'Sem som (M)'; try { localStorage.setItem('au-volume', volume); localStorage.setItem('au-mudo', sem ? '1' : '0'); } catch { } };
  const poeVol = v => { volume = v; sem = v === 0; aplica(); };
  const mudo = v => { sem = v; if (!sem && !volume) volume = .5; aplica(); };
  aplica();

  // controles somem enquanto toca e o mouse fica parado
  let some = 0; const mostra = () => { caixa.classList.add('on'); pal.classList.remove('sem-cursor'); clearTimeout(some); some = setTimeout(() => { if (tocando() && !caixa.matches(':hover')) { caixa.classList.remove('on'); pal.classList.add('sem-cursor'); } }, 2500); };
  pal.addEventListener('pointermove', mostra);
  canvas.addEventListener('click', () => { if (cheia()) tocar(); });

  // arrastar na barra (como no YouTube: segue o dedo e volta a tocar se estava tocando)
  barra.addEventListener('pointerdown', e => {
    const r = barra.getBoundingClientRect(), ia = tocando(), pos = ev => Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)) * dur();
    barra.setPointerCapture(e.pointerId); vai(pos(e), false);
    barra.onpointermove = ev => vai(pos(ev), false);
    barra.onpointerup = ev => { barra.onpointermove = barra.onpointerup = null; vai(pos(ev), ia); };
  });

  // tela cheia de verdade ou, se o navegador não deixar, a prévia ocupando a janela inteira (Esc sai)
  const cheia = () => document.fullscreenElement === pal || pal.classList.contains('cheia-janela');
  function pinta() {
    if (!cheia()) return; const d = dur(), p = d ? Math.min(1, tempo() / d) : 0;
    feito.style.width = bola.style.left = p * 100 + '%'; hora.textContent = `${fmt(tempo())} / ${fmt(d)}`;
    bTocar.textContent = tocando() ? '❚❚' : '▶'; bTocar.ariaLabel = bTocar.title = tocando() ? 'Parar (K)' : 'Tocar (K)';
    if (!tocando()) caixa.classList.add('on');
  }
  const muda = () => { const c = cheia(), [W, H] = tam(), k = c ? 1 : 960 / Math.max(W, H); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); if (c) mostra(); repinta(); pinta(); };
  async function alterna() {
    if (pal.classList.contains('cheia-janela')) { pal.classList.remove('cheia-janela'); return muda(); }
    if (document.fullscreenElement) return document.exitFullscreen();
    try { await pal.requestFullscreen(); } catch { pal.classList.add('cheia-janela'); muda(); }
  }
  // na tela cheia o quadro é desenhado em 1080 x 1920 (o tamanho do vídeo); fora dela, na metade, para o editor ficar leve
  document.addEventListener('fullscreenchange', muda);

  /** Atalhos. Devolve true quando a tecla foi usada aqui. */
  function tecla(e) {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (k === 'f') { e.preventDefault(); alterna(); return true; }
    if (!cheia()) return false;
    if (k === 'escape' && pal.classList.contains('cheia-janela')) { alterna(); return true; }
    const pula = s => { e.preventDefault(); vai(tempo() + s, tocando()); mostra(); return true; };
    if (k === 'k' || k === ' ') { e.preventDefault(); tocar(); mostra(); return true; }
    if (k === 'j') return pula(-10); if (k === 'l') return pula(10);
    if (k === 'arrowleft') return pula(-5); if (k === 'arrowright') return pula(5);
    if ((k === ',' || k === '.') && !tocando()) return pula((k === ',' ? -1 : 1) / fps());
    if (/^[0-9]$/.test(k)) { e.preventDefault(); vai(dur() * +k / 10, tocando()); mostra(); return true; }
    if (k === 'home' || k === 'end') { e.preventDefault(); vai(k === 'home' ? 0 : dur(), false); mostra(); return true; }
    if (k === 'm') { mudo(!sem); mostra(); return true; }
    if (k === 'arrowup' || k === 'arrowdown') { e.preventDefault(); poeVol(Math.min(1, Math.max(0, Math.round((sem ? 0 : volume) * 20 + (k === 'arrowup' ? 1 : -1)) / 20))); mostra(); return true; }
    return false;
  }
  return { pinta, tecla, alterna };
}
