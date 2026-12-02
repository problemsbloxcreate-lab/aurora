// ZIP simples (sem comprimir; PNG já vem comprimido). arquivos: [{ nome, dados: Uint8Array }]
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
const crc = d => { let c = 0xffffffff; for (const b of d) c = T[(c ^ b) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0; };
export function zip(arquivos) {
  const partes = [], fim = []; let pos = 0;
  const bloco = (...c) => { const b = new Uint8Array(c.reduce((s, [n]) => s + n, 0)), v = new DataView(b.buffer); let p = 0; for (const [n, x] of c) { n === 2 ? v.setUint16(p, x, true) : v.setUint32(p, x, true); p += n; } return b; };
  for (const a of arquivos) {
    const n = new TextEncoder().encode(a.nome), c = crc(a.dados), t = a.dados.length, comum = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 33], [4, c], [4, t], [4, t], [2, n.length], [2, 0]];
    const cab = bloco([4, 0x04034b50], ...comum); partes.push(cab, n, a.dados); fim.push(bloco([4, 0x02014b50], [2, 20], ...comum, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]), n); pos += cab.length + n.length + t;
  }
  const tam = fim.reduce((s, x) => s + x.length, 0);
  return new Blob([...partes, ...fim, bloco([4, 0x06054b50], [2, 0], [2, 0], [2, arquivos.length], [2, arquivos.length], [4, tam], [4, pos], [2, 0])], { type: 'application/zip' });
}
