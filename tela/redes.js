// ÁREAS DOS APPS (pedido da dona, 11/12/2026): por cima da prévia, um modelo simples do que o YouTube Shorts, o TikTok e o Instagram Reels
// põem em cima do vídeo (botões da direita, nome, título, som, barra de cima) e a área segura tracejada. O vídeo não é cortado: é só para ver
// se algo importante fica embaixo dos botões. Nunca entra no vídeo exportado (é um desenho à parte, por cima do quadro).
// Medidas numa tela de 1080 × 1920, tiradas dos guias de "safe zone" dos apps (eles mudam de vez em quando).
const APPS = {
  shorts: { nome: 'YouTube Shorts', seg: { topo: 250, dir: 190, baixo: 420, esq: 50 } },
  tiktok: { nome: 'TikTok', seg: { topo: 200, dir: 160, baixo: 520, esq: 50 } },
  reels: { nome: 'Instagram Reels', seg: { topo: 220, dir: 160, baixo: 470, esq: 50 } },
};
const K = 'aurora-areas';
export const nomesApps = Object.entries(APPS).map(([id, a]) => [id, a.nome]);
export const appAtivo = () => { const v = localStorage.getItem(K); return APPS[v] ? v : ''; };
export const escolheApp = v => { if (APPS[v]) localStorage.setItem(K, v); else localStorage.removeItem(K); };

// desenhos simples (traço branco), não os logos dos apps
const ICO = {
  gosto: 'M7 21h-3v-10h3zM7 11l4-8c1.5 0 2.5 1 2.2 2.6l-.7 3.4h5.6a2 2 0 0 1 2 2.3l-1.2 7a2 2 0 0 1-2 1.7h-9.9',
  naoGosto: 'M7 3h-3v10h3zM7 13l4 8c1.5 0 2.5-1 2.2-2.6l-.7-3.4h5.6a2 2 0 0 0 2-2.3l-1.2-7a2 2 0 0 0-2-1.7h-9.9',
  coracao: 'M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8 4.5 4.5 0 0 1 8 2.8c0 6-8 11-8 11z',
  balao: 'M4 5h16v11h-9l-5 4v-4h-2z',
  seta: 'M14 4l7 7-7 7v-4c-6 0-9 2-11 6 1-7 4-11 11-12z',
  aviao: 'M21 3l-18 8 7 2 2 7z M10 13l11-10',
  salvar: 'M6 3h12v18l-6-5-6 5z',
  remix: 'M4 8h11l-3-3M20 16h-11l3 3',
  mais3: 'M12 5h.01M12 12h.01M12 19h.01',
  casa: 'M4 11l8-7 8 7v9h-5v-6h-6v6h-5z',
  lupa: 'M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13zM15.5 15.5l5 5',
  camera: 'M3 8h4l2-3h6l2 3h4v12h-18zM12 17a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z',
  nota: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
};
const icone = (n, x, y, t = 64) => `<g transform="translate(${x - t / 2} ${y - t / 2}) scale(${t / 24})"><path d="${ICO[n]}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
const texto = (s, x, y, tam, peso = 600, ancora = 'start', op = 1) => `<text x="${x}" y="${y}" font-size="${tam}" font-weight="${peso}" text-anchor="${ancora}" fill="#fff" fill-opacity="${op}" font-family="Segoe UI,system-ui,sans-serif">${s}</text>`;

/** O SVG do app por cima de um vídeo W × H (só para vídeo em pé). */
export function svgApp(id, W, H) {
  const a = APPS[id]; if (!a) return '';
  const k = W / 1080, h = H / k, s = a.seg, base = h; // tudo em 1080 de largura; h = altura nessa escala
  const col = 1080 - 78; let o = '';
  // sombra embaixo (os apps escurecem o pé do vídeo) e a área segura tracejada
  o += `<defs><linearGradient id="pe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></linearGradient></defs>`;
  o += `<rect x="0" y="${base - 620}" width="1080" height="620" fill="url(#pe)"/>`;
  o += `<rect x="${s.esq}" y="${s.topo}" width="${1080 - s.esq - s.dir}" height="${h - s.topo - s.baixo}" fill="none" stroke="#5ac8fa" stroke-width="4" stroke-dasharray="18 12" rx="10"/>`;
  o += texto('área segura', s.esq + 16, s.topo + 40, 28, 700, 'start', .9).replace('fill="#fff"', 'fill="#5ac8fa"');
  if (id === 'shorts') {
    o += icone('lupa', 1080 - 170, 110, 56) + icone('mais3', 1080 - 70, 110, 56);
    const it = [['gosto', 'Gostei'], ['naoGosto', 'Não gostei'], ['balao', '128'], ['seta', 'Compartilhar'], ['remix', 'Remix']];
    it.forEach(([n, t], i) => { const y = base - 820 + i * 150; o += `<circle cx="${col}" cy="${y}" r="46" fill="#000" fill-opacity=".35"/>` + icone(n, col, y, 52) + texto(t, col, y + 82, 24, 600, 'middle'); });
    o += `<rect x="${col - 36}" y="${base - 120}" width="72" height="72" rx="12" fill="#888"/>`;
    o += `<circle cx="80" cy="${base - 230}" r="36" fill="#bbb"/>` + texto('@problems', 132, base - 218, 32, 700) + `<rect x="340" y="${base - 256}" width="170" height="56" rx="28" fill="#fff"/>` + texto('Inscrever-se', 425, base - 219, 26, 700, 'middle').replace('fill="#fff"', 'fill="#000"');
    o += texto('Título do Short aparece aqui embaixo…', 50, base - 140, 34, 600) + icone('nota', 70, base - 75, 32) + texto('Som original', 100, base - 64, 28, 500, 'start', .9);
  }
  if (id === 'tiktok') {
    o += texto('Seguindo', 420, 130, 34, 600, 'middle', .7) + texto('Para você', 640, 130, 36, 700, 'middle') + `<rect x="600" y="150" width="80" height="5" rx="3" fill="#fff"/>` + icone('lupa', 1080 - 80, 118, 56);
    const y0 = base - 980;
    o += `<circle cx="${col}" cy="${y0}" r="48" fill="#bbb" stroke="#fff" stroke-width="4"/><circle cx="${col}" cy="${y0 + 50}" r="18" fill="#fe2c55"/>` + texto('+', col, y0 + 60, 30, 800, 'middle');
    [['coracao', '12,3 mil'], ['balao', '345'], ['salvar', '1.024'], ['seta', '678']].forEach(([n, t], i) => { const y = y0 + 170 + i * 150; o += icone(n, col, y, 66) + texto(t, col, y + 64, 26, 700, 'middle'); });
    o += `<circle cx="${col}" cy="${base - 210}" r="46" fill="#222" stroke="#555" stroke-width="12"/>`;
    o += texto('Problems', 50, base - 300, 36, 700) + texto('Descrição do vídeo com #hashtags…', 50, base - 250, 32, 500, 'start', .95) + icone('nota', 66, base - 192, 30) + texto('som original - Problems', 96, base - 182, 28, 500, 'start', .9);
    o += `<rect x="0" y="${base - 130}" width="1080" height="130" fill="#000" fill-opacity=".85"/>` + ['Início', 'Amigos', '', 'Caixa', 'Perfil'].map((t, i) => t ? texto(t, 108 + i * 216, base - 52, 26, 600, 'middle', .9) : `<rect x="${108 + i * 216 - 52}" y="${base - 100}" width="104" height="62" rx="16" fill="#fff"/>` + texto('+', 108 + i * 216, base - 52, 44, 800, 'middle').replace('fill="#fff"', 'fill="#000"')).join('');
  }
  if (id === 'reels') {
    o += texto('Reels', 50, 120, 46, 700) + icone('camera', 1080 - 80, 110, 56);
    [['coracao', '9.876'], ['balao', '210'], ['aviao', '88'], ['mais3', '']].forEach(([n, t], i) => { const y = base - 860 + i * 150; o += icone(n, col, y, 60) + (t ? texto(t, col, y + 62, 26, 600, 'middle') : ''); });
    o += `<rect x="${col - 32}" y="${base - 200}" width="64" height="64" rx="12" fill="none" stroke="#fff" stroke-width="4"/>`;
    o += `<circle cx="80" cy="${base - 300}" r="34" fill="#bbb"/>` + texto('problems', 130, base - 288, 32, 700) + `<rect x="300" y="${base - 322}" width="120" height="52" rx="12" fill="none" stroke="#fff" stroke-width="3"/>` + texto('Seguir', 360, base - 287, 26, 700, 'middle');
    o += texto('Legenda do Reels aparece aqui…', 50, base - 220, 32, 500) + icone('nota', 66, base - 160, 30) + texto('Áudio original', 96, base - 150, 28, 500, 'start', .9);
    o += `<rect x="0" y="${base - 110}" width="1080" height="110" fill="#000" fill-opacity=".85"/>` + ['casa', 'lupa', 'remix', 'coracao', 'camera'].map((n, i) => icone(n, 108 + i * 216, base - 55, 48)).join('');
  }
  return `<svg viewBox="0 0 1080 ${h.toFixed(1)}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${o}</svg>`;
}
