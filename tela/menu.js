// MENU DO BOTÃO DIREITO, um só para o programa inteiro (projetos, poses, blocos da linha do tempo, mídia, peças do camarim).
// menu(evento, [{ t: 'Apagar', ic: 'lixo', f: () => {}, perigo: true }, '-', ...])
import { ic } from './icones.js';

let aberto = null;
const fecha = () => { aberto?.remove(); aberto = null; };
if (typeof window !== 'undefined') { // no Node (testes) o módulo só é lido
  addEventListener('pointerdown', e => { if (aberto && !aberto.contains(e.target)) fecha(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape' && aberto) { e.stopPropagation(); fecha(); } }, true);
  addEventListener('blur', fecha); addEventListener('resize', fecha); addEventListener('wheel', fecha, { passive: true });
}

export function menu(e, itens) {
  e.preventDefault(); e.stopPropagation(); fecha();
  const m = document.createElement('div'); m.className = 'cmenu'; m.setAttribute('role', 'menu');
  for (const it of itens.filter(Boolean)) {
    if (it === '-') { m.append(Object.assign(document.createElement('hr'), {})); continue; }
    const b = document.createElement('button'); b.setAttribute('role', 'menuitem'); b.className = it.perigo ? 'perigo' : ''; b.disabled = !!it.off;
    if (it.ic) b.append(ic(it.ic, 15)); else b.append(Object.assign(document.createElement('i'), { className: 'vz' }));
    b.append(Object.assign(document.createElement('span'), { textContent: it.t }));
    if (it.tecla) b.append(Object.assign(document.createElement('kbd'), { textContent: it.tecla }));
    b.onclick = () => { fecha(); it.f(); }; m.append(b);
  }
  document.body.append(m); aberto = m;
  const r = m.getBoundingClientRect(), x = Math.min(e.clientX, innerWidth - r.width - 8), y = Math.min(e.clientY, innerHeight - r.height - 8);
  m.style.left = Math.max(8, x) + 'px'; m.style.top = Math.max(8, y) + 'px'; m.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  m.onkeydown = ev => { const l = [...m.querySelectorAll('button:not(:disabled)')], i = l.indexOf(document.activeElement); if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); l[(i + (ev.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length]?.focus(); } };
}
