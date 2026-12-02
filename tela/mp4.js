// Junta vídeo H.264 e som AAC já codificados num MP4 simples (sem biblioteca).
// faixa: { tipo:'video'|'som', escala (unidades por segundo), passo (duração de cada pedaço), pedacos:[{dados,chave}], config, largura, altura, canais, taxa, pular }
const u8 = (...a) => new Uint8Array(a), u16 = v => u8(v >> 8 & 255, v & 255), u32 = v => u8(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255), z = n => new Uint8Array(n);
const txt = s => new TextEncoder().encode(s);
const junta = l => { const t = l.reduce((s, x) => s + x.length, 0), o = new Uint8Array(t); let p = 0; for (const x of l) { o.set(x, p); p += x.length; } return o; };
const cx = (n, ...l) => { const c = junta(l); return junta([u32(c.length + 8), txt(n), c]); };
const cheia = (n, v, f, ...l) => cx(n, u8(v, f >> 16 & 255, f >> 8 & 255, f & 255), ...l);
const MATRIZ = junta([u32(65536), z(12), u32(65536), z(12), u32(0x40000000)]);
const ESC = 1000;

function esds(cfg) {
  const d = (tag, ...l) => { const c = junta(l); return junta([u8(tag, 0x80, 0x80, 0x80, c.length), c]); };
  return cheia('esds', 0, 0, d(3, u16(1), u8(0), d(4, u8(0x40, 0x15), z(3), u32(192000), u32(192000), d(5, cfg)), d(6, u8(2))));
}

export function mp4(faixas) {
  const ftyp = cx('ftyp', txt('isom'), u32(512), txt('isomiso2avc1mp41'));
  let pos = ftyp.length + 8; const corpo = [];
  for (const f of faixas) f.lugar = [];
  // intercala por tempo (1 s de cada vez), para tocar sem baixar tudo
  for (let seg = 0, resta = true; resta; seg++) { resta = false; for (const f of faixas) { f.i ??= 0; while (f.i < f.pedacos.length && f.i * f.passo / f.escala < seg + 1) { f.lugar.push(pos); const d = f.pedacos[f.i++].dados; corpo.push(d); pos += d.length; } if (f.i < f.pedacos.length) resta = true; } }
  const trak = faixas.map((f, n) => {
    const bruto = f.pedacos.length * f.passo, util = Math.min(f.dura ?? Infinity, bruto - (f.pular || 0)), dur = Math.round(util / f.escala * ESC), v = f.tipo === 'video';
    f.ms = dur;
    const desc = v
      ? cx('avc1', z(6), u16(1), z(16), u16(f.largura), u16(f.altura), u32(0x480000), u32(0x480000), z(4), u16(1), z(32), u16(24), u16(0xffff), cx('avcC', f.config), cx('colr', txt('nclx'), u16(1), u16(1), u16(1), u8(0)))
      : cx('mp4a', z(6), u16(1), z(8), u16(f.canais), u16(16), z(4), u32(f.taxa << 16 >>> 0), esds(f.config));
    const chaves = f.pedacos.map((p, i) => p.chave ? i + 1 : 0).filter(Boolean);
    const stbl = cx('stbl', cheia('stsd', 0, 0, u32(1), desc), cheia('stts', 0, 0, u32(1), u32(f.pedacos.length), u32(f.passo)), ...(v ? [cheia('stss', 0, 0, u32(chaves.length), ...chaves.map(u32))] : []),
      cheia('stsc', 0, 0, u32(1), u32(1), u32(1), u32(1)), cheia('stsz', 0, 0, u32(0), u32(f.pedacos.length), ...f.pedacos.map(p => u32(p.dados.length))), cheia('stco', 0, 0, u32(f.lugar.length), ...f.lugar.map(u32)));
    return cx('trak', cheia('tkhd', 0, 3, z(8), u32(n + 1), z(4), u32(dur), z(8), z(4), u16(v ? 0 : 256), z(2), MATRIZ, u32((f.largura || 0) << 16 >>> 0), u32((f.altura || 0) << 16 >>> 0)),
      cx('edts', cheia('elst', 0, 0, u32(1), u32(dur), u32(f.pular || 0), u32(65536))),
      cx('mdia', cheia('mdhd', 0, 0, z(8), u32(f.escala), u32(bruto), u16(0x55c4), z(2)), cheia('hdlr', 0, 0, z(4), txt(v ? 'vide' : 'soun'), z(12), txt(v ? 'Video\0' : 'Som\0')),
        cx('minf', v ? cheia('vmhd', 0, 1, z(8)) : cheia('smhd', 0, 0, z(4)), cx('dinf', cheia('dref', 0, 0, u32(1), cheia('url ', 0, 1))), stbl)));
  });
  const moov = cx('moov', cheia('mvhd', 0, 0, z(8), u32(ESC), u32(Math.max(...faixas.map(f => f.ms))), u32(65536), u16(256), z(10), MATRIZ, z(24), u32(faixas.length + 1)), ...trak);
  return new Blob([ftyp, u32(pos - ftyp.length), txt('mdat'), ...corpo, moov], { type: 'video/mp4' });
}
