// Lê WAV (16, 24 ou 32 bits) e devolve mono. Só para uso sem tela.
export function lerWav(b) {
  if (b.toString('latin1', 0, 4) !== 'RIFF') throw Error('não é WAV');
  let f, d;
  for (let i = 12; i + 8 <= b.length;) {
    const n = b.toString('latin1', i, i + 4), t = b.readUInt32LE(i + 4);
    if (n === 'fmt ') f = { tipo: b.readUInt16LE(i + 8), canais: b.readUInt16LE(i + 10), taxa: b.readUInt32LE(i + 12), bytes: b.readUInt16LE(i + 22) / 8 };
    if (n === 'data') d = b.subarray(i + 8, Math.min(b.length, i + 8 + t));
    i += 8 + t + (t & 1);
  }
  if (!f || !d) throw Error('WAV incompleto');
  const { canais, bytes, tipo } = f, n = Math.floor(d.length / bytes / canais), o = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < canais; c++) { const k = (i * canais + c) * bytes; s += tipo === 3 ? d.readFloatLE(k) : d.readIntLE(k, bytes) / 2 ** (bytes * 8 - 1); } o[i] = s / canais; }
  return { amostras: o, taxa: f.taxa };
}
