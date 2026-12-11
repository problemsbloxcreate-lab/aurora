// DESENHA um estado (nucleo/estado.js) num canvas. Prévia e vídeo final usam esta mesma função.
const RAIZ = new URL('../personagens/', import.meta.url);

export async function carregarPersonagem(id) {
  const P = await (await fetch(new URL(`${id}/personagem.json`, RAIZ))).json(), arqs = new Set();
  (function ver(o) { if (o && typeof o === 'object') { if (o.arq) arqs.add(o.arq); Object.values(o).forEach(ver); } })(P);
  const imgs = {};
  await Promise.all([...arqs].map(async a => {
    const r = await fetch(new URL(`${id}/${a}`, RAIZ)); if (!r.ok) throw Error('imagem que falta: ' + a);
    imgs[a] = await createImageBitmap(await r.blob());
  }));
  Object.defineProperty(P, 'imgs', { value: imgs }); // fora do JSON
  return P;
}

const peca = (P, e, nome) => {
  const pose = P.poses[e.pose];
  if (nome === 'olhos') return P.olhos[e.olhos];
  if (nome === 'boca') return P.boca[e.boca];
  if (nome === 'sobrancelhas') return e.sobrancelhas && P.sobrancelhas[e.sobrancelhas];
  if (nome === 'rosto') return P.rosto?.[e.rosto];
  if (nome === 'pose') return P.corpos?.[pose.corpo];
  const [b, parte] = nome.split('.');
  return parte ? P[b][e[b] || pose[b]]?.[parte] : P.pecas[nome];
};

// PUPILAS (Camarim): desenhadas só dentro do branco do olho que está à mostra. Olho fechado não tem branco, então a pupila some;
// meio fechado mostra só a metade de baixo. e.olhar = { x, y } de -1 a 1 (para onde olha).
const brancos = new WeakMap();
function brancoDe(img) {
  let m = brancos.get(img); if (m) return m;
  const c = new OffscreenCanvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) p[i + 3] = p[i] > 200 && p[i + 1] > 200 && p[i + 2] > 200 && p[i + 3] > 200 ? 255 : 0;
  x.putImageData(d, 0, 0); brancos.set(img, c); return c;
}
function pupilas(x, P, e) {
  const o = P.olhos[e.olhos], im = o && P.imgs[o.arq]; if (!im || !P.pupilas?.length) return;
  const k = im.width / o.w, c = new OffscreenCanvas(im.width, im.height), cx = c.getContext('2d'), al = P.pupilas[0].w * .55;
  const dx = (e.olhar?.x || 0) * al, dy = (e.olhar?.y || 0) * al * .7;
  for (const p of P.pupilas) cx.drawImage(P.imgs[p.arq], (p.x - o.x + dx) * k, (p.y - o.y + dy) * k, p.w * k, p.h * k);
  cx.globalCompositeOperation = 'destination-in'; cx.drawImage(brancoDe(im), 0, 0);
  x.drawImage(c, o.x, o.y, o.w, o.h);
}

/** Personagem com o ponto do chão em (0, 0). */
export function personagem(x, P, e) {
  x.save(); x.scale(e.escala * e.sx, e.escala * e.sy);
  for (const nome of P.ordem) {
    const p = nome === 'pupilas' ? P.pupilas?.[0] : peca(P, e, nome); if (!p) continue;
    const gira = e.giro && P.giraComCabeca.includes(nome);
    if (gira) { x.save(); x.translate(P.pescoco.x, P.pescoco.y); x.rotate(e.giro * Math.PI / 180); x.translate(-P.pescoco.x, -P.pescoco.y); }
    if (nome === 'pupilas') pupilas(x, P, e); else x.drawImage(P.imgs[p.arq], p.x, p.y, p.w, p.h);
    if (gira) x.restore();
  }
  x.restore();
}

function legenda(x, proj, P, l) {
  // MEDIDA DA LEGENDA do Estúdio (a mesma do Animador, Shorts e Editor; pedido da dona, 11/12/2026): tamanho 4,5% da altura,
  // caixa de 86% da largura, o MEIO do texto a 82% da altura (embaixo, acima da faixa dos apps)
  const W = proj.largura, H = proj.altura, tam = Math.round(H * .045), larg = W * .86, linhas = []; let at = '';
  x.save(); x.font = `800 ${tam}px "Segoe UI Variable Display","Segoe UI",system-ui,sans-serif`;
  for (const p of l.texto.toLocaleUpperCase('pt-BR').split(' ')) { const n = at ? at + ' ' + p : p; if (at && x.measureText(n).width > larg) { linhas.push(at); at = p; } else at = n; }
  linhas.push(at);
  const pop = l.dt < .1 ? .86 + 1.4 * l.dt : 1; // entra com um pulinho de 3 quadros
  x.translate(W / 2, H * .82); x.scale(pop, pop); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  linhas.forEach((t, i) => { const y = (i - (linhas.length - 1) / 2) * tam * 1.12; x.lineWidth = tam * .24; x.strokeStyle = P?.legenda?.contorno || '#000'; x.strokeText(t, 0, y); x.fillStyle = P?.legenda?.cor || '#fff'; x.fillText(t, 0, y); });
  x.restore();
}

/** Imagem ou vídeo da V4: escala 1 cobre o quadro; centro em (x, y). recursos[arquivo] = ImageBitmap ou <video>. */
function imagem(x, proj, im, recursos) {
  const r = recursos?.[im.arquivo]; if (!r) return; const w = r.videoWidth || r.width, h = r.videoHeight || r.height; if (!w || !h) return;
  const k = Math.max(proj.largura / w, proj.altura / h) * im.escala; x.drawImage(r, im.x - w * k / 2, im.y - h * k / 2, w * k, h * k);
}

/** Quadro inteiro. O canvas pode ter qualquer tamanho com a mesma proporção. */
export function quadro(x, proj, personagens, s, recursos) {
  const W = proj.largura, H = proj.altura, k = x.canvas.width / W;
  x.setTransform(k, 0, 0, k, 0, 0); x.globalAlpha = 1; x.imageSmoothingQuality = 'high';
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, s.fundo.cor1); g.addColorStop(1, s.fundo.cor2); x.fillStyle = g; x.fillRect(0, 0, W, H);
  for (const im of s.imagens || []) if (!im.frente) imagem(x, proj, im, recursos);
  x.save();
  if (s.zoom !== 1 || s.camX != null) { // a mesma câmera aproxima no rosto de quem fala
    const e = s.elenco[0], P = personagens[e.personagem], fx = s.camX ?? e.x, fy = s.camY ?? e.y - P.altura * .74 * e.escala;
    x.translate(fx, fy + (s.zoom - 1) * H * .13); x.scale(s.zoom, s.zoom); x.translate(-fx, -fy);
  }
  for (const e of s.elenco) { x.save(); x.translate(e.x, e.y); personagem(x, personagens[e.personagem], e); x.restore(); }
  x.restore();
  for (const im of s.imagens || []) if (im.frente) imagem(x, proj, im, recursos);
  if (s.legenda) legenda(x, proj, personagens[s.elenco.find(e => e.id === s.legenda.quem)?.personagem], s.legenda);
}
