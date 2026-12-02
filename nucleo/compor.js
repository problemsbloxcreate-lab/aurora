// JUNTA camadas numa imagem só (RGBA). Puro: mesmo resultado no navegador e no Node.
import { mascara } from './psd.js';
const M = {
  mul: (a, b) => a * b, scrn: (a, b) => a + b - a * b, over: (a, b) => a < .5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b), dark: Math.min, lite: Math.max,
  lddg: (a, b) => Math.min(1, a + b), hLit: (a, b) => b < .5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b), sLit: (a, b) => (1 - 2 * b) * a * a + 2 * b * a,
  div: (a, b) => b >= 1 ? 1 : Math.min(1, a / (1 - b)), idiv: (a, b) => b <= 0 ? 0 : 1 - Math.min(1, (1 - a) / b), lbrn: (a, b) => Math.max(0, a + b - 1),
};
function poe(base, f, op, mistura, soDentro) {
  const misto = M[mistura];
  const x0 = Math.max(base.x, f.x), x1 = Math.min(base.x + base.w, f.x + f.w), y0 = Math.max(base.y, f.y), y1 = Math.min(base.y + base.h, f.y + f.h), D = base.dados, F = f.dados;
  for (let y = y0; y < y1; y++) for (let x = x0, i = ((y - base.y) * base.w + x0 - base.x) * 4, j = ((y - f.y) * f.w + x0 - f.x) * 4; x < x1; x++, i += 4, j += 4) {
    const ab = D[i + 3] / 255, af = F[j + 3] / 255 * op; if (!af || soDentro && !ab) continue;
    const ar = soDentro ? ab : af + ab * (1 - af);
    for (let c = 0; c < 3; c++) {
      const cb = D[i + c] / 255, cf = F[j + c] / 255, cm = misto ? (1 - ab) * cf + ab * misto(cb, cf) : cf;
      D[i + c] = 255 * (soDentro ? cm * af + cb * (1 - af) : (cm * af + cb * ab * (1 - af)) / ar);
    }
    D[i + 3] = ar * 255;
  }
}
function caixa(nos, forcado) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const n of nos) {
    if (!forcado && !n.visivel) continue;
    const r = n.grupo ? caixa(n.filhos) : n.dados ? n : null; if (!r) continue;
    a = Math.min(a, r.x); b = Math.min(b, r.y); c = Math.max(c, r.x + r.w); d = Math.max(d, r.y + r.h);
  }
  return c > a && d > b ? { x: a, y: b, w: c - a, h: d - b } : null;
}
/** nós de trás para a frente → {x,y,w,h,dados} ou null. forcado: desenha os de cima mesmo escondidos. */
export function compor(nos, { forcado = false, limite } = {}) {
  let r = caixa(nos, forcado); if (!r) return null;
  if (limite) { const x = Math.max(0, r.x), y = Math.max(0, r.y); r = { x, y, w: Math.min(limite.w, r.x + r.w) - x, h: Math.min(limite.h, r.y + r.h) - y }; if (r.w <= 0 || r.h <= 0) return null; }
  const base = { ...r, dados: new Uint8ClampedArray(r.w * r.h * 4) };
  for (const n of nos) {
    if (!forcado && !n.visivel) continue;
    let im = n.grupo ? compor(n.filhos, { limite }) : n.dados && { x: n.x, y: n.y, w: n.w, h: n.h, dados: n.dados }; if (!im) continue;
    if (n.grupo) mascara(n, im.dados, im.x, im.y, im.w, im.h);
    const clips = n.clips.filter(c => c.visivel && c.dados);
    if (clips.length) { im = { ...im, dados: im.dados.slice() }; for (const c of clips) poe(im, c, c.opacidade, c.mistura, true); }
    poe(base, im, n.opacidade, n.mistura);
  }
  return apara(base);
}
/** Corta a sobra transparente. */
export function apara(im) {
  let a = im.w, b = im.h, c = -1, d = -1;
  for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) if (im.dados[(y * im.w + x) * 4 + 3] > 2) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  if (c < 0) return null; const w = c - a + 1, h = d - b + 1, o = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) o.set(im.dados.subarray(((b + y) * im.w + a) * 4, ((b + y) * im.w + a + w) * 4), y * w * 4);
  return { x: im.x + a, y: im.y + b, w, h, dados: o };
}
/** Folha de poses (spritesheet) com fundo transparente → cada boneco separado, na ordem de leitura. */
export function separarFolha(im) {
  const W = im.w, H = im.h, g = new Int32Array(W * H), pilha = new Int32Array(W * H), ilhas = [], cheio = i => im.dados[i * 4 + 3] > 110;
  for (let s = 0; s < g.length; s++) if (!g[s] && cheio(s)) { // ilha = pontos opacos que se tocam (pela borda fraca não conta)
    const z = { id: ilhas.length + 1, a: W, b: H, c: 0, d: 0, n: 0 }; let p = 0; pilha[p++] = s; g[s] = z.id;
    while (p) { const i = pilha[--p], x = i % W, y = i / W | 0; z.n++; if (x < z.a) z.a = x; if (x > z.c) z.c = x; if (y < z.b) z.b = y; if (y > z.d) z.d = y; for (const j of [x && i - 1, x < W - 1 && i + 1, y && i - W, y < H - 1 && i + W]) if (j !== false && j !== 0 && !g[j] && cheio(j)) { g[j] = z.id; pilha[p++] = j; } }
    ilhas.push(z);
  }
  const maior = Math.max(...ilhas.map(i => i.n), 0); if (ilhas.filter(i => i.n > maior * .2).length < 2) return [];
  // dois bonecos encostados viram uma ilha só, bem mais alta ou larga: afina até soltar e depois cresce cada um de volta
  const mediana = f => { const l = ilhas.filter(i => i.n > maior * .2).map(f).sort((p, r) => p - r); return l[l.length >> 1]; }, medH = mediana(i => i.d - i.b), medL = mediana(i => i.c - i.a);
  for (const z of [...ilhas]) if (z.n > maior * .2 && (z.d - z.b > medH * 1.6 || z.c - z.a > medL * 2.2)) {
    const w = z.c - z.a + 1, h = z.d - z.b + 1, D = new Uint8Array(w * h), em = (x, y) => g[(y + z.b) * W + x + z.a] === z.id; // D = distância até a beirada
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (em(x, y)) D[y * w + x] = x && y && x < w - 1 && y < h - 1 ? Math.min(250, D[y * w + x - 1], D[(y - 1) * w + x]) + 1 : 1;
    for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) if (D[y * w + x]) D[y * w + x] = Math.min(D[y * w + x], D[y * w + x + 1] + 1, D[(y + 1) * w + x] + 1);
    for (let r = 2; r <= 16; r++) {
      const L = new Uint8Array(w * h), grupos = []; let viz = [];
      for (let k = 0; k < L.length && grupos.length < 255; k++) if (!L[k] && D[k] > r) { const q = { c: grupos.length + 1, l: [k] }; L[k] = q.c; for (let m = 0; m < q.l.length; m++) { const u = q.l[m]; for (const v of [u - 1, u + 1, u - w, u + w]) if (D[v] > r && !L[v]) { L[v] = q.c; q.l.push(v); } } grupos.push(q); }
      const total = grupos.reduce((n, q) => n + q.l.length, 0), fortes = grupos.filter(q => q.l.length > total * .25); if (fortes.length < 2) continue;
      for (const q of grupos) if (fortes.includes(q)) viz.push(...q.l); else for (const u of q.l) L[u] = 0;
      while (viz.length) { const prox = []; for (const u of viz) for (const v of [u - 1, u + 1, u - w, u + w]) if (D[v] && !L[v]) { L[v] = L[u]; prox.push(v); } viz = prox; }
      const novas = fortes.map((q, n) => ({ c: q.c, id: n ? ilhas.length + n : z.id, a: W, b: H, c1: 0, d: 0, n: 0 }));
      for (let k = 0; k < L.length; k++) if (L[k]) { const q = novas.find(o => o.c === L[k]), x = k % w + z.a, y = (k / w | 0) + z.b; g[y * W + x] = q.id; q.n++; q.a = Math.min(q.a, x); q.c1 = Math.max(q.c1, x); q.b = Math.min(q.b, y); q.d = Math.max(q.d, y); }
      novas.forEach((q, n) => { const o = { id: q.id, a: q.a, b: q.b, c: q.c1, d: q.d, n: q.n }; n ? ilhas.push(o) : Object.assign(z, o); }); break;
    }
  }
  const bons = ilhas.filter(i => i.n > maior * .15);
  const de = new Int32Array(ilhas.length + 1), o0 = o => bons.findIndex(q => q.id === o);
  for (const i of bons) de[i.id] = i.id;
  for (const i of ilhas) if (!de[i.id] && i.n > 8) { // pedaço solto (gota, lágrima) fica com o boneco mais perto
    let z = null; const mx = (i.a + i.c) / 2, my = (i.b + i.d) / 2, R = Math.max(i.c - i.a, i.d - i.b) / 2 + W * .04;
    for (let r = 1; r < R && !z; r += 1) for (let k = 0; k < 48 && !z; k++) { const x = Math.round(mx + r * Math.cos(k * Math.PI / 24)), y = Math.round(my + r * Math.sin(k * Math.PI / 24)); if (x >= 0 && y >= 0 && x < W && y < H) { const o = g[y * W + x]; if (o && bons[o0(o)]) z = bons[o0(o)]; } }
    if (!z) continue;
    de[i.id] = z.id; z.a = Math.min(z.a, i.a); z.b = Math.min(z.b, i.b); z.c = Math.max(z.c, i.c); z.d = Math.max(z.d, i.d);
  }
  bons.sort((p, r) => p.b + p.d - r.b - r.d); const linhas = []; // mesma linha = os meios ficam perto
  for (const i of bons) { const m = (i.b + i.d) / 2, l = linhas.at(-1); if (l && m - l.m < (i.d - i.b) * .45) l.l.push(i); else linhas.push({ m, l: [i] }); }
  return linhas.flatMap(l => l.l.sort((p, r) => p.a - r.a)).map(i => {
    const x0 = Math.max(0, i.a - 2), y0 = Math.max(0, i.b - 2), w = Math.min(W - 1, i.c + 2) - x0 + 1, h = Math.min(H - 1, i.d + 2) - y0 + 1, o = new Uint8ClampedArray(w * h * 4);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const k = y * W + x; let dono = de[g[k]]; // a borda suave (meio transparente) fica com o vizinho opaco
      if (!g[k] && im.dados[k * 4 + 3]) busca: for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && de[g[Y * W + X]] === i.id) { dono = i.id; break busca; } }
      if (dono === i.id) o.set(im.dados.subarray(k * 4, k * 4 + 4), ((y - y0) * w + x - x0) * 4);
    }
    return { w, h, dados: o };
  });
}
