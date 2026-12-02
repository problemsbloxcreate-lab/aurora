// Escreve PNG (RGBA) sem dependência.
import zlib from 'node:zlib';
export function png({ w, h, dados }) {
  const cru = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) cru.set(dados.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1);
  const bloco = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4); cab.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco('IHDR', cab), bloco('IDAT', zlib.deflateSync(cru)), bloco('IEND', Buffer.alloc(0))]);
}
