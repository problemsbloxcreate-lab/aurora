// LÊ PSD e PSB (RGB ou cinza, 8 bits) sem biblioteca. Devolve a árvore de camadas, de trás para a frente.
// nó: { nome, grupo, filhos[], visivel, opacidade 0..1, mistura, x, y, w, h, dados (RGBA), clips[] (camadas recortadas nele) }
const LONGOS = new Set(['LMsk', 'Lr16', 'Lr32', 'Layr', 'Mt16', 'Mt32', 'Mtrn', 'Alph', 'FMsk', 'lnk2', 'FEid', 'FXid', 'PxSD']);
const AJUSTES = new Set(['levl', 'curv', 'hue2', 'brit', 'CgEd', 'blnc', 'selc', 'expA', 'vibA', 'phfl', 'mixr', 'grdm', 'post', 'thrs', 'nvrt']);

async function abreZip(b) { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); }
function abreRle(b, w, h, largo) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), o = new Uint8Array(w * h), passo = largo ? 4 : 2; let p = h * passo;
  for (let y = 0; y < h; y++) {
    const fim = Math.min(b.length, p + (largo ? v.getUint32(y * 4) : v.getUint16(y * 2))), ate = (y + 1) * w; let q = y * w;
    while (p < fim && q < ate) {
      const n = v.getInt8(p++);
      if (n >= 0) { for (let i = 0; i <= n && p < fim && q < ate; i++) o[q++] = b[p++]; }
      else if (n !== -128) { const c = b[p++]; for (let i = 0; i < 1 - n && q < ate; i++) o[q++] = c; }
    }
    p = fim;
  }
  return o;
}
async function canal(b, w, h, largo) {
  if (b.length < 2 || !w || !h) return null;
  const tipo = b[0] << 8 | b[1], c = b.subarray(2);
  if (tipo === 0) return c.subarray(0, w * h);
  if (tipo === 1) return abreRle(c, w, h, largo);
  const o = await abreZip(c);
  if (tipo === 3) for (let y = 0; y < h; y++) for (let x = 1; x < w; x++) o[y * w + x] += o[y * w + x - 1];
  return o;
}

export async function lerPsd(buffer) {
  const b = new Uint8Array(buffer), v = new DataView(b.buffer, b.byteOffset, b.byteLength), avisos = []; let p = 0;
  const u8 = () => v.getUint8(p++), u16 = () => (p += 2, v.getUint16(p - 2)), i16 = () => (p += 2, v.getInt16(p - 2)), u32 = () => (p += 4, v.getUint32(p - 4)), i32 = () => (p += 4, v.getInt32(p - 4));
  const s4 = () => (p += 4, String.fromCharCode(...b.subarray(p - 4, p)));
  if (b.length < 26 || s4() !== '8BPS') throw Error('Este arquivo não é um PSD.');
  const ver = u16(); if (ver !== 1 && ver !== 2) throw Error('PSD de um tipo desconhecido.');
  const largo = ver === 2, tam = () => largo ? (p += 8, Number(v.getBigUint64(p - 8))) : u32();
  p += 6; u16(); const h = u32(), w = u32(), prof = u16(), modo = u16();
  if (prof !== 8) throw Error(`Este PSD está em ${prof} bits. Salve em 8 bits por canal.`);
  if (modo !== 3 && modo !== 1) throw Error('Este PSD não está em RGB. Salve em RGB.');
  let pulo = u32(); p += pulo; pulo = u32(); p += pulo; // paleta e recursos
  if (!tam()) throw Error('Este PSD não tem camadas.');
  const li = tam(), n = li ? Math.abs(i16()) : 0; if (!n) throw Error('Este PSD não tem camadas.');
  const L = [];
  for (let k = 0; k < n; k++) {
    const y = i32(), x = i32(), y2 = i32(), x2 = i32(), can = Array.from({ length: u16() }, () => ({ id: i16(), len: tam() }));
    const l = { nome: '', x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y), can, filhos: [], clips: [], grupo: false, sec: 0 };
    p += 4; l.mistura = s4().trim(); l.opacidade = u8() / 255; l.clip = u8() === 1; l.visivel = !(u8() & 2); p++;
    const extra = u32(), fim = p + extra, m = u32(), mFim = p + m;
    if (m >= 18) { const my = i32(), mx = i32(), my2 = i32(), mx2 = i32(); l.mascara = { x: mx, y: my, w: Math.max(0, mx2 - mx), h: Math.max(0, my2 - my), fora: u8() }; if (u8() & 2) l.mascara.desligada = true; }
    p = mFim; pulo = u32(); p += pulo;
    const nl = u8(); l.nome = new TextDecoder('latin1').decode(b.subarray(p, p + nl)); p += nl + (3 - nl % 4);
    while (p + 12 <= fim) {
      const sig = s4(), key = s4(); if (sig !== '8BIM' && sig !== '8B64') break;
      const len = largo && LONGOS.has(key) ? tam() : u32(), ini = p;
      if (key === 'luni') { const c = u32(); let s = ''; for (let i = 0; i < c; i++) s += String.fromCharCode(u16()); l.nome = s.replace(/\0+$/, ''); }
      else if (key === 'lsct' || key === 'lsdk') { l.sec = u32(); if (len >= 12) { p += 4; l.mistura = s4().trim(); } }
      else if (key === 'iOpa') l.opacidade *= u8() / 255;
      else if (key === 'lfx2' || key === 'lrFX') l.efeito = true;
      else if (AJUSTES.has(key)) l.ajuste = true;
      p = ini + len + len % 2;
    }
    p = fim; L.push(l);
  }
  for (const l of L) {
    const por = {};
    for (const c of l.can) { const d = b.subarray(p, p + c.len), ms = l.mascara; p += c.len; if (c.id === -2) { if (ms) por[-2] = await canal(d, ms.w, ms.h, largo); } else if (c.id >= -1) por[c.id] = await canal(d, l.w, l.h, largo); }
    delete l.can; if (l.mascara && !l.mascara.desligada && por[-2]) l.mascara.dados = por[-2];
    if (l.ajuste && l.visivel) avisos.push(`"${l.nome}" é uma camada de ajuste e foi pulada.`);
    if (l.sec || l.ajuste || !por[0]) continue;
    const px = l.w * l.h, o = l.dados = new Uint8ClampedArray(px * 4), R = por[0], G = modo === 1 ? R : por[1], B = modo === 1 ? R : por[2], A = por[-1];
    for (let i = 0; i < px; i++) { o[i * 4] = R[i]; o[i * 4 + 1] = G[i]; o[i * 4 + 2] = B[i]; o[i * 4 + 3] = A ? A[i] : 255; }
    mascara(l, o, l.x, l.y, l.w, l.h);
    if (l.efeito && l.visivel) avisos.push(`"${l.nome}" tem efeito de camada, que não aparece. Rasterize o efeito no PSD.`);
  }
  // no arquivo, as camadas vêm de trás para a frente; o fim do grupo (tipo 3) vem antes dos filhos
  const raiz = [], pilha = [raiz];
  for (const l of L) {
    if (l.sec === 3) pilha.push([]);
    else if (l.sec) { const f = pilha.length > 1 ? pilha.pop() : []; l.grupo = true; l.filhos = f; pilha.at(-1).push(l); }
    else { const irm = pilha.at(-1); if (l.clip && irm.length) irm.at(-1).clips.push(l); else irm.push(l); }
  }
  return { w, h, filhos: raiz, avisos };
}

/** Aplica a máscara do nó em cima de pixels que começam em (x, y). */
export function mascara(no, dados, x, y, w, h) {
  const m = no.mascara; if (!m?.dados) return;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const mx = x + i - m.x, my = y + j - m.y, a = mx >= 0 && my >= 0 && mx < m.w && my < m.h ? m.dados[my * m.w + mx] : m.fora;
    if (a < 255) dados[(j * w + i) * 4 + 3] *= a / 255;
  }
}
