// MEDIDAS DE SOM, sem tela (navegador e Node): volume percebido (LUFS, a régua do YouTube), pico,
// volume automático da música e dos efeitos e o limitador que segura o pico na exportação.
export const FAIXAS = ['voz', 'musica', 'efeitos'];
export const META_MISTURA = -17.5, META_VIDEO = -14, TETO = -1; // LUFS da mistura, LUFS do vídeo, pico máximo (dB)
export const dbLin = db => 10 ** (db / 20);
export const linDb = v => v > 0 ? 20 * Math.log10(v) : -Infinity;

// filtro K da norma de volume (BS.1770), para qualquer taxa
function kFiltro(taxa) {
  let K = Math.tan(Math.PI * 1681.974450955533 / taxa), Q = .7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** .4996667741545416, a0 = 1 + K / Q + K * K;
  const s1 = { b: [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], a: [2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0] };
  K = Math.tan(Math.PI * 38.13547087602444 / taxa); Q = .5003270373238773; const d = 1 + K / Q + K * K;
  return [s1, { b: [1, -2, 1], a: [2 * (K * K - 1) / d, (1 - K / Q + K * K) / d] }];
}
function filtra(x, taxa) {
  let y = x;
  for (const { b, a } of kFiltro(taxa)) {
    const o = new Float32Array(y.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i++) { const v = y[i], r = b[0] * v + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2; x2 = x1; x1 = v; y2 = y1; y1 = r; o[i] = r; }
    y = o;
  }
  return y;
}

/** Volume percebido da peça inteira (LUFS integrado, com as portas de -70 e -10 da norma). canais = [Float32Array, ...] */
export function lufs(canais, taxa) {
  const f = canais.map(c => filtra(c, taxa)), bloco = Math.round(.4 * taxa), passo = Math.round(.1 * taxa), z = [];
  for (let i = 0; i + bloco <= f[0].length; i += passo) { let s = 0; for (const c of f) { let m = 0; for (let k = i; k < i + bloco; k++) m += c[k] * c[k]; s += m / bloco; } z.push(s); }
  const L = s => -.691 + 10 * Math.log10(s), media = l => l.reduce((a, b) => a + b, 0) / l.length;
  const abs = z.filter(s => L(s) > -70); if (!abs.length) return -Infinity;
  const rel = L(media(abs)) - 10, fica = abs.filter(s => L(s) > rel);
  return L(media(fica.length ? fica : abs));
}
export const pico = canais => { let m = 0; for (const c of canais) for (let i = 0; i < c.length; i++) { const v = Math.abs(c[i]); if (v > m) m = v; } return linDb(m); };

/** Nível de quem fala: média (RMS) só dos pedaços de 50 ms com som, em dB. */
export function nivel(am, taxa, porta = -45) {
  const n = Math.max(1, Math.round(.05 * taxa)); let s = 0, q = 0;
  for (let i = 0; i + n <= am.length; i += n) { let m = 0; for (let k = i; k < i + n; k++) m += am[k] * am[k]; if (linDb(Math.sqrt(m / n)) > porta) { s += m; q += n; } }
  return q ? linDb(Math.sqrt(s / q)) : -Infinity;
}

/**
 * Volume automático (dona, 07/12/2026): música 18 dB abaixo da voz (pela média; dona, 11/12/2026: era 14, o Livro pede de 16 a 23); efeito com pico 8 dB acima da média da voz.
 * Sem voz, a voz de referência vale -20 dB. Nunca deixa o trecho passar do pico de -1 dB. Devolve o ajuste em dB.
 */
export function volumeAuto(faixa, som, vozNivel) {
  const voz = Number.isFinite(vozNivel) ? vozNivel : -20, pk = pico([som.amostras]);
  if (!Number.isFinite(pk)) return 0;
  const alvo = faixa === 'musica' ? voz - 18 - nivel(som.amostras, som.taxa, -60) : faixa === 'efeitos' ? voz + 8 - pk : 0;
  return +Math.max(-40, Math.min(TETO - pk, 12, Number.isFinite(alvo) ? alvo : 0)).toFixed(1);
}

/** Trechos com voz no tempo do projeto (para a música abaixar na fala): [[início, fim], ...] */
export function trechosDeVoz(proj, sons) {
  const r = [];
  for (const a of proj.audios.filter(x => (x.faixa || 'voz') === 'voz')) {
    const s = sons[a.arquivo]; if (!s) continue; const n = Math.round(.05 * s.taxa), porta = nivel(s.amostras, s.taxa) - 18;
    for (let i = 0; i + n <= s.amostras.length; i += n) {
      let m = 0; for (let k = i; k < i + n; k++) m += s.amostras[k] ** 2;
      if (linDb(Math.sqrt(m / n)) < porta) continue; const t = a.inicio + i / s.taxa - (a.corte || 0), u = r.at(-1);
      if (u && t - u[1] < .4) u[1] = t + n / s.taxa; else r.push([t, t + n / s.taxa]);
    }
  }
  return r.sort((a, b) => a[0] - b[0]);
}

/** Ganho final de cada faixa pelo painel (volume, sem som, só ela). */
export function ganhoFaixa(proj, faixa) {
  const m = proj.mixer || {}, solo = FAIXAS.some(f => m[f]?.solo), x = m[faixa] || {};
  if (x.mudo || solo && !x.solo) return 0; return dbLin(x.db || 0);
}

/** Limitador com antecipação: nenhuma amostra passa do teto (em dB). Muda os canais no lugar. */
export function limitar(canais, taxa, teto = TETO) {
  const n = canais[0].length, T = dbLin(teto), L = Math.max(1, Math.round(.005 * taxa)), rel = 1 / Math.round(.08 * taxa), q = new Float32Array(n), g = new Float32Array(n);
  for (let i = 0; i < n; i++) { let m = 0; for (const c of canais) { const v = Math.abs(c[i]); if (v > m) m = v; } q[i] = m > T ? T / m : 1; }
  // mínimo numa janela à frente (fila crescente), depois rampa de ataque para trás e soltura para a frente
  const fila = []; let h = 0;
  for (let i = n - 1; i >= 0; i--) { while (fila.length > h && q[fila.at(-1)] >= q[i]) fila.pop(); fila.push(i); while (fila[h] > i + L) h++; g[i] = q[fila[h]]; }
  for (let i = n - 2; i >= 0; i--) g[i] = Math.min(g[i], g[i + 1] + 1 / L);
  for (let i = 1; i < n; i++) g[i] = Math.min(g[i], g[i - 1] + rel);
  for (const c of canais) for (let i = 0; i < n; i++) c[i] *= g[i];
  return canais;
}
