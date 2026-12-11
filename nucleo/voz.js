// DA VOZ PARA A ANIMAÇÃO. Recebe amostras (mono, -1..1). Sem tela e sem internet.
// Números do estudo: pose nova na 1ª sílaba, 0,6 a 1,4 s entre poses; boca segue a ENERGIA; corte 0 a 0,05 s antes da palavra.
export const PASSO = 1 / 30;
const arred = v => +v.toFixed(4);

export function medir(amostras, taxa) {
  const n = Math.max(1, Math.ceil(amostras.length / taxa / PASSO)), rms = new Float32Array(n), agudo = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.round(i * PASSO * taxa), b = Math.min(amostras.length, Math.round((i + 1) * PASSO * taxa));
    let s = 0, z = 0;
    for (let k = a; k < b; k++) { s += amostras[k] ** 2; if (k > a && (amostras[k] >= 0) !== (amostras[k - 1] >= 0)) z++; }
    const m = Math.max(1, b - a); rms[i] = Math.sqrt(s / m); agudo[i] = z / m * taxa / 2; // agudo = Hz aproximado
  }
  const o = [...rms].sort((x, y) => x - y), piso = o[Math.floor(n * .1)], teto = o[Math.floor((n - 1) * .95)];
  const corte = Math.max(.004, teto * .08, Math.min(piso * 2.5, teto * .3));
  const voz = Array.from(rms, v => v > corte);
  for (let i = 1; i < n - 1; i++) { // tira estalo de 1 quadro e fecha buraco de 1 quadro
    if (voz[i] && !voz[i - 1] && !voz[i + 1]) voz[i] = false;
    else if (!voz[i] && voz[i - 1] && voz[i + 1]) voz[i] = true;
  }
  return { n, rms, agudo, voz, teto: teto || 1, corte };
}

/** Onde há fala, para CORTAR a voz (mais fino que a boca: pega o fim fraco das palavras e deixa os cliques de fora).
 *  Janela de 10 ms; fala = até 36 dB abaixo do forte da voz; pedaço com menos de 50 ms é clique; buraco de até 40 ms é a mesma fala. */
export function trechosDeFala(amostras, taxa) {
  const w = Math.max(1, Math.round(taxa / 100)), n = Math.floor(amostras.length / w), db = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * w; k < (i + 1) * w; k++) s += amostras[k] ** 2; db[i] = 10 * Math.log10(s / w + 1e-18); }
  const o = [...db].sort((x, y) => x - y), limite = o[Math.floor((n - 1) * .95)] - 36, f = Array.from(db, v => v > limite);
  const trechos = () => { const r = []; for (let i = 0, j; i < n; i = j) { for (j = i + 1; j < n && f[j] === f[i]; j++); r.push([f[i], i, j]); } return r; };
  for (const [v, i, j] of trechos()) if (v && j - i < 5) f.fill(false, i, j);
  for (const [v, i, j] of trechos()) if (!v && j - i <= 4 && i > 0 && j < n) f.fill(true, i, j);
  return trechos().filter(([v]) => v).map(([, i, j]) => [i / 100 * (w * 100 / taxa), j / 100 * (w * 100 / taxa)]);
}

/** Frases: trechos com voz, separados por pausa de pelo menos `pausa` segundos. */
export function frases(m, pausa = .2) {
  const r = []; let ini = -1, ult = -1;
  for (let i = 0; i < m.n; i++) if (m.voz[i]) {
    if (ini < 0) ini = i; else if ((i - ult) * PASSO > pausa) { r.push([ini, ult + 1]); ini = i; }
    ult = i;
  }
  if (ini >= 0) r.push([ini, ult + 1]);
  return r.map(([a, b]) => ({ t: a * PASSO, fim: b * PASSO })).filter(f => f.fim - f.t > .06);
}

/** Boca: lista de trocas. Cada forma dura 2 quadros ou mais e fecha no silêncio. */
export function bocas(m) {
  const f = [];
  for (let i = 0; i < m.n; i++) {
    if (!m.voz[i]) { f.push('fechada'); continue; }
    const v = m.rms[i] / m.teto;
    f.push(m.agudo[i] > 2600 ? 'dentes' : v > .85 ? 'grande' : v > .5 ? 'aberta' : m.agudo[i] < 420 && v > .22 ? 'redonda' : 'pouco');
  }
  for (let i = 0, k = 0; i < f.length; i++) { // vogal parada mais de 6 quadros alterna (senão a boca congela aberta)
    k = i && f[i] === f[i - 1] && f[i] !== 'fechada' ? k + 1 : 0;
    if (k >= 6) { const alt = f[i] === 'pouco' ? 'aberta' : 'pouco'; f[i] = alt; if (i + 1 < f.length && f[i + 1] !== 'fechada') f[i + 1] = alt; i++; k = 0; }
  }
  for (let i = 0, j; i < f.length; i = j) { // trecho de 1 quadro só: herda o vizinho
    for (j = i + 1; j < f.length && f[j] === f[i]; j++);
    if (j - i < 2 && i > 0) f[i] = f[i - 1];
  }
  for (let i = 0, k = 0; i < f.length; i++) { // por último: dentes (S, F) por mais de 3 quadros parecem sorriso parado
    k = f[i] === 'dentes' ? k + 1 : 0;
    if (k > 3) { for (; f[i] === 'dentes'; i++) f[i] = m.rms[i] / m.teto > .5 ? 'aberta' : 'pouco'; k = 0; }
  }
  const r = [];
  f.forEach((forma, i) => { if (!i || forma !== f[i - 1]) r.push({ t: arred(i * PASSO), forma }); });
  if (r.at(-1).forma !== 'fechada') r.push({ t: arred(m.n * PASSO), forma: 'fechada' });
  return r;
}

/** Momentos bons para trocar de pose: começo de frase e ataques fortes de sílaba. */
export function momentos(m, { min = .65, max = 1.4 } = {}) {
  const r = [];
  const forca = t => { const i = Math.round(t / PASSO); let s = 0; for (let k = i; k < Math.min(m.n, i + 9); k++) s = Math.max(s, m.rms[k]); return s / m.teto; };
  for (const fr of frases(m)) {
    if (!r.length || fr.t - r.at(-1).t >= .4) r.push({ t: fr.t, forca: forca(fr.t), frase: true });
    let u = r.at(-1).t;
    for (let i = Math.round(fr.t / PASSO) + 1; i * PASSO < fr.fim - .25; i++) {
      const t = i * PASSO, sobe = (m.rms[i] - m.rms[i - 1]) / m.teto;
      if (t - u >= min && sobe > .28 || t - u >= max && sobe > .05) { r.push({ t, forca: forca(t) }); u = t; }
    }
  }
  return r.map(x => ({ ...x, t: arred(x.t), forca: +x.forca.toFixed(3) }));
}

/** Escolhe as poses. Mesma voz e mesma semente = mesmo resultado. */
export function escolherPoses(mom, poses, fimDaVoz, { semente = 1, calma = 'neutra', camera = [] } = {}) {
  let s = semente * 2654435761 >>> 0;
  const sorte = () => { s = Math.imul(s ^ s >>> 15, 1664525) + 1013904223 >>> 0; return s / 4294967296; };
  const fala = poses.filter(p => p.uso === 'fala'), forte = poses.filter(p => p.uso === 'forte'), r = [];
  let ant = '', lado = '', nForte = -9;
  mom.forEach((m, i) => {
    let ops = m.forca > 1.25 && i - nForte > 4 && forte.length ? forte : fala; // pose forte: só no pico de verdade
    if (ops === forte) nForte = i;
    ops = ops.filter(p => p.id !== ant);
    const noClose = (camera.findLast(c => c.t <= m.t)?.zoom || 1) > 1, cabe = ops.filter(p => !noClose || !p.larga); if (cabe.length) ops = cabe; // braço aberto não cabe no close
    const outroLado = ops.filter(p => !lado || p.lado !== lado); if (outroLado.length) ops = outroLado;
    const p = ops[Math.floor(sorte() * ops.length)]; if (!p) return;
    r.push({ t: m.t, pose: p.id }); ant = p.id; lado = p.lado;
  });
  if (r.length) r.push({ t: arred(Math.max(fimDaVoz + .35, r.at(-1).t + .5)), pose: calma });
  if (r[0]?.t < .3) r[0].t = 0; else if (r[0]) r.unshift({ t: 0, pose: calma }); // nada de pose de 2 quadros no começo
  return r;
}

/** Câmera: alterna médio e close no começo das frases, corte seco 0,03 s antes, nunca menos de 0,8 s por plano. */
export function cortes(mom, { medio = 1, close = 1.45 } = {}) {
  const r = [{ t: 0, zoom: medio }];
  for (const m of mom) if (m.frase && m.t - r.at(-1).t >= .85) r.push({ t: arred(m.t - .03), zoom: r.at(-1).zoom === medio ? close : medio });
  return r;
}

/** Junta as palavras transcritas em legendas de até 3 palavras; quebra também na pontuação e em pausa de 0,35 s. */
export function legendarPalavras(ws) {
  const bl = []; let at = [];
  const fecha = () => { if (at.length) bl.push(at); at = []; };
  ws.forEach((w, i) => { if (at.length && w.t - at.at(-1).fim > .35) fecha(); at.push(w); if (at.length >= 3 || /[.!?,;:…]$/.test(w.texto) || i === ws.length - 1) fecha(); });
  return bl.map((b, i) => { const t = b[0].t, prox = bl[i + 1]?.[0].t ?? Infinity; return { t: arred(t), fim: arred(Math.max(t + .3, Math.min(prox, b.at(-1).fim + .25))), texto: b.map(w => w.texto).join(' ') }; });
}

/** Espalha o texto digitado pelos trechos com voz, em blocos de até 3 palavras (tempo aproximado). */
export function legendar(texto, m) {
  const fr = frases(m), pal = texto.trim().split(/\s+/).filter(Boolean);
  if (!fr.length || !pal.length) return [];
  const bl = []; let at = [];
  for (const p of pal) { at.push(p); if (at.length >= 3 || /[.!?,;:…]$/.test(p)) { bl.push(at.join(' ')); at = []; } }
  if (at.length) bl.push(at.join(' '));
  const total = fr.reduce((s, f) => s + f.fim - f.t, 0), peso = bl.map(b => b.length + 1), soma = peso.reduce((a, b) => a + b, 0);
  const real = (v, comeco) => { for (const f of fr) { const d = f.fim - f.t; if (comeco ? v < d - 1e-6 : v <= d + 1e-6) return f.t + v; v -= d; } return fr.at(-1).fim; };
  let ac = 0;
  return bl.map((texto, i) => {
    const t = real(ac / soma * total, true); ac += peso[i];
    return { t: arred(t), fim: arred(Math.max(t + .12, real(ac / soma * total, false))), texto };
  });
}
