// ESCREVE um PSD (RGB, 8 bits, compressão RLE) com grupos, para abrir no Photoshop, no Krita ou no Photopea.
// Entrada: { w, h, filhos } com os nós de trás para a frente, igual ao que lerPsd devolve:
//   camada: { nome, x, y, w, h, dados (RGBA), visivel?, opacidade? } · grupo: { nome, grupo: true, filhos, visivel? }
// Sem dependências. A compressão é a mesma do Photoshop (PackBits por linha): desenho de cor chapada fica pequeno.

/** PackBits de uma linha. */
function packbits(l) {
  const o = []; let i = 0;
  while (i < l.length) {
    let j = i; while (j + 1 < l.length && l[j + 1] === l[i] && j - i < 127) j++;
    if (j > i) { o.push(257 - (j - i + 1), l[i]); i = j + 1; continue; } // repetição: (1 - n) e o valor
    j = i; while (j + 1 < l.length && j - i < 127 && !(j + 2 < l.length && l[j + 1] === l[j + 2])) j++;
    o.push(j - i, ...l.subarray(i, j + 1)); i = j + 1;
  }
  return o;
}
/** Um canal (w × h) em RLE: tipo 1, tamanhos das linhas e os dados. */
function rle(px, w, h) {
  const linhas = []; for (let y = 0; y < h; y++) linhas.push(packbits(px.subarray(y * w, y * w + w)));
  const out = new Uint8Array(2 + h * 2 + linhas.reduce((a, l) => a + l.length, 0)), v = new DataView(out.buffer); v.setUint16(0, 1);
  let p = 2 + h * 2; linhas.forEach((l, y) => { v.setUint16(2 + y * 2, l.length); out.set(l, p); p += l.length; }); return out;
}

const enc = new TextEncoder();

export function escreverPsd({ w, h, filhos }) {
  const partes = []; let tam = 0;
  const poe = u8 => { partes.push(u8); tam += u8.length; };
  const num = (n, b) => { const a = new Uint8Array(b), v = new DataView(a.buffer); if (b === 1) v.setUint8(0, n); else if (b === 2) v.setInt16(0, n); else v.setInt32(0, n); return a; };
  const s4 = s => enc.encode(s);

  // camadas na ordem do arquivo (de trás para a frente); o grupo é: marca de fim (tipo 3), os filhos e o próprio grupo (tipo 1)
  const L = [];
  const anda = l => l.forEach(n => {
    if (n.grupo) { L.push({ nome: '</Layer group>', sec: 3, x: 0, y: 0, w: 0, h: 0, visivel: true }); anda(n.filhos || []); L.push({ nome: n.nome, visivel: n.visivel, sec: 1, x: 0, y: 0, w: 0, h: 0, dados: null }); }
    else L.push({ ...n });
  });
  anda(filhos);

  const registro = l => {
    const b = []; let n = 0; const p = u => { b.push(u); n += u.length; };
    p(num(l.y, 4)); p(num(l.x, 4)); p(num(l.y + l.h, 4)); p(num(l.x + l.w, 4));
    p(num(4, 2)); [-1, 0, 1, 2].forEach((c, k) => { p(num(c, 2)); p(num(l.canais[k].length, 4)); });
    p(s4('8BIM')); p(s4('norm')); p(num(Math.round((l.opacidade ?? 1) * 255), 1)); p(num(0, 1));
    p(num((l.visivel === false ? 2 : 0) | 8, 1)); p(num(0, 1)); // 8 = o bit 4 vale
    // dados extras: máscara (0), faixas de mistura (0), nome Pascal (múltiplo de 4), luni e lsct
    const nome = l.nome || 'Camada', latin = Uint8Array.from([...nome].slice(0, 255).map(c => c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63));
    const pas = new Uint8Array(Math.ceil((latin.length + 1) / 4) * 4); pas[0] = latin.length; pas.set(latin, 1);
    const luni = (() => { const cs = [...nome].map(c => c.charCodeAt(0)); const a = new Uint8Array(4 + cs.length * 2 + (cs.length % 2 ? 2 : 0)); const v = new DataView(a.buffer); v.setUint32(0, cs.length); cs.forEach((c, i) => v.setUint16(4 + i * 2, c)); return a; })();
    const bloco = (k, d) => { const a = new Uint8Array(12 + d.length); a.set(s4('8BIM')); a.set(s4(k), 4); new DataView(a.buffer).setUint32(8, d.length); a.set(d, 12); return a; };
    const extras = [num(0, 4), num(0, 4), pas, bloco('luni', luni)];
    if (l.sec) extras.push(bloco('lsct', num(l.sec, 4)));
    const ext = extras.reduce((a, x) => a + x.length, 0); p(num(ext, 4)); extras.forEach(p);
    return { b, n };
  };
  // ordem dos canais: alfa, R, G, B
  for (const l of L) { const px = l.w * l.h; l.canais = [3, 0, 1, 2].map(k => { const c = new Uint8Array(px); if (l.dados) for (let i = 0; i < px; i++) c[i] = l.dados[i * 4 + k]; return px ? rle(c, l.w, l.h) : new Uint8Array(2); }); }
  const regs = L.map(registro), dados = L.map(l => { const o = new Uint8Array(l.canais.reduce((a, c) => a + c.length, 0)); let p = 0; for (const c of l.canais) { o.set(c, p); p += c.length; } return o; });
  let info = 2 + regs.reduce((a, r) => a + r.n, 0) + dados.reduce((a, d) => a + d.length, 0); if (info % 2) info++;

  // cabeçalho
  poe(s4('8BPS')); poe(num(1, 2)); poe(new Uint8Array(6)); poe(num(3, 2)); poe(num(h, 4)); poe(num(w, 4)); poe(num(8, 2)); poe(num(3, 2));
  poe(num(0, 4)); poe(num(0, 4)); // paleta e recursos: nada
  poe(num(info + 4 + 4, 4)); poe(num(info, 4)); poe(num(-L.length, 2)); // negativo: a primeira transparência é a do arquivo
  regs.forEach(r => r.b.forEach(poe)); dados.forEach(poe); if ((2 + regs.reduce((a, r) => a + r.n, 0) + dados.reduce((a, d) => a + d.length, 0)) % 2) poe(new Uint8Array(1));
  poe(num(0, 4)); // máscara global: nada

  // imagem final (o que está visível), para quem só olha o arquivo
  const final = new Float32Array(w * h * 4);
  const pinta = (l, vis) => l.forEach(n => {
    const v = vis && n.visivel !== false; if (n.grupo) return pinta(n.filhos || [], v); if (!v || !n.dados) return;
    for (let j = 0; j < n.h; j++) for (let i = 0; i < n.w; i++) {
      const X = n.x + i, Y = n.y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const s = (j * n.w + i) * 4, d = (Y * w + X) * 4, a = n.dados[s + 3] / 255 * (n.opacidade ?? 1); if (!a) continue;
      for (let k = 0; k < 3; k++) final[d + k] = n.dados[s + k] * a + final[d + k] * (1 - a);
      final[d + 3] = a + final[d + 3] * (1 - a);
    }
  });
  pinta(filhos, true);
  const pl = [0, 1, 2].map(k => { const c = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) c[i] = Math.round(final[i * 4 + k] + 255 * (1 - final[i * 4 + 3])); return c; }); // fundo branco
  const lin = pl.flatMap(c => Array.from({ length: h }, (_, y) => packbits(c.subarray(y * w, y * w + w))));
  const cab = new Uint8Array(2 + lin.length * 2), cv = new DataView(cab.buffer); cv.setUint16(0, 1); lin.forEach((l, i) => cv.setUint16(2 + i * 2, l.length));
  poe(cab); lin.forEach(l => poe(Uint8Array.from(l)));

  const out = new Uint8Array(tam); let o = 0; for (const p of partes) { out.set(p, o); o += p.length; }
  return out;
}
