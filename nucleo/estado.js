// O QUE APARECE num instante t. Função pura: prévia, exportação e testes usam a MESMA conta.
const ultimo = (l, t) => { let r = null; for (const x of l) if (x.t <= t + 1e-6 && (!r || x.t >= r.t)) r = x; return r; };
const desacelera = u => 1 - (1 - u) ** 3;
const acaso = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const RAJADA = 5 / 30; // a pose nova assenta em 5 quadros

/** Piscada irregular, a cada 3 a 5 s. 0 = aberto, 1 = meio, 2 = fechado. */
export function piscada(t, semente = 0) {
  for (let ini = 0, k = 0; ;) {
    const prox = ini + 3 + 2 * acaso(k++ + semente * 17);
    if (prox > t) return 0;
    const d = t - prox;
    if (d < 4 / 24) return d < 1 / 24 || d >= 3 / 24 ? 1 : 2;
    ini = prox;
  }
}

// a voz pede uma forma; se o desenho não tem, vale a mais parecida (ex.: PSD com 'meio-aberta' e 'o')
const PARECIDA = { pouco: ['pouco', 'meio-aberta', 'meio', 'aberta'], aberta: ['aberta', 'meio-aberta'], grande: ['grande', 'aberta'], redonda: ['redonda', 'o', 'u', 'aberta'], dentes: ['dentes', 'e', 'pouco', 'meio-aberta', 'aberta'] };
export const parecida = (bocas, f) => (PARECIDA[f] || [f]).find(n => bocas?.[n]) || null;
export function estado(proj, personagens, t) {
  const dono = x => x.quem ?? proj.elenco[0].id, cam = ultimo(proj.camera, t), leg = proj.opcoes.legendas === false ? null : proj.legendas.findLast(l => l.t <= t + 1e-6 && t < l.fim);
  const elenco = proj.elenco.map((e, i) => {
    const P = personagens[e.personagem], ev = ultimo(proj.poses.filter(x => dono(x) === e.id), t), bocaEv = ultimo(proj.bocas.filter(x => dono(x) === e.id), t);
    const poseId = ev && P.poses[ev.pose] ? ev.pose : P.padrao, pose = P.poses[poseId];
    const ex = ultimo((proj.expressoes || []).filter(x => dono(x) === e.id), t), X = P.expressoes?.[ex?.expressao] || {}, B = { olhos: 'aberto', boca: 'fechada', ...P.base };
    const acha = k => X[k] || pose[k] || B[k] || null; // a expressão da cena manda; sem ela, a da pose
    let olhos = ev?.olhos || acha('olhos');
    const fe = P.pisca?.fechado || (P.olhos.fechado && 'fechado'), me = P.pisca?.meio || (P.olhos.meio && 'meio') || fe;
    if (proj.opcoes.piscar && fe && olhos === B.olhos) { const z = piscada(t, i + 1); if (z) olhos = z === 1 ? me : fe; }
    const forma = bocaEv?.forma || 'fechada', u = ev && ev.t > 0 ? desacelera(Math.min(1, (t - ev.t) / RAJADA)) : 1;
    let sx = 1, sy = 1;
    if (proj.opcoes.quique) { sy = 1 - .045 * (1 - u); sx = 1 + .03 * (1 - u); }
    if (proj.opcoes.respirar) sy *= 1 + .003 * Math.sin(t * Math.PI * 2 / 3);
    return {
      id: e.id, personagem: e.personagem, x: e.x, y: e.y, escala: e.escala, pose: poseId, olhos,
      sobrancelhas: ev?.sobrancelhas || acha('sobrancelhas'), rosto: acha('rosto'),
      boca: proj.opcoes.bocaFala && forma !== 'fechada' && parecida(P.boca, forma) || acha('boca'), sx, sy, giro: (pose.giro || 0) * u,
    };
  });
  // imagens e vídeos da V4: tl = o tempo dentro do arquivo (vídeo)
  const mid = new Map((proj.midia || []).map(m => [m.id, m]));
  const imagens = (proj.imagens || []).filter(x => x.inicio <= t + 1e-6 && t < x.inicio + x.duracao).map(x => { const m = mid.get(x.midia); return { id: x.id, arquivo: m.arquivo, tipo: m.tipo, w: m.w, h: m.h, tl: x.corte + t - x.inicio, x: x.x, y: x.y, escala: x.escala, frente: !!x.frente }; });
  return {
    t, imagens, fundo: proj.fundo, zoom: cam?.zoom || 1, camX: cam?.x ?? null, camY: cam?.y ?? null, elenco,
    legenda: leg ? { texto: leg.texto, dt: t - leg.t, quem: dono(leg) } : null,
  };
}
