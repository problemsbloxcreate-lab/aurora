// EXPORTA o vídeo com som, tudo no navegador (WebCodecs). avisa(0..1) mostra o andamento; sinal (AbortSignal) cancela.
import { estado } from '../nucleo/estado.js';
import { duracao } from '../nucleo/projeto.js';
import { quadro } from './desenho.js';
import { mp4 } from './mp4.js';
import { misturaVideo } from './mistura.js';
const TAXA = 48000;

async function codificaSom(buf) {
  const cfg = { codec: 'mp4a.40.2', sampleRate: TAXA, numberOfChannels: 2, bitrate: 192000 };
  if (typeof AudioEncoder === 'undefined' || !(await AudioEncoder.isConfigSupported(cfg)).supported) throw Error('este navegador não grava som AAC');
  const pedacos = []; let config, erro;
  const e = new AudioEncoder({ output: (p, m) => { if (m?.decoderConfig?.description) config = new Uint8Array(m.decoderConfig.description); const d = new Uint8Array(p.byteLength); p.copyTo(d); pedacos.push({ dados: d, chave: true }); }, error: x => erro = x });
  e.configure(cfg); const n = 4800, E = buf.getChannelData(0), D = buf.getChannelData(1);
  for (let i = 0; i < buf.length; i += n) {
    const k = Math.min(n, buf.length - i), d = new Float32Array(k * 2); d.set(E.subarray(i, i + k)); d.set(D.subarray(i, i + k), k);
    const a = new AudioData({ format: 'f32-planar', sampleRate: TAXA, numberOfFrames: k, numberOfChannels: 2, timestamp: Math.round(i / TAXA * 1e6), data: d }); e.encode(a); a.close();
  }
  await e.flush(); e.close(); if (erro) throw erro;
  // 'pular': pedaços a mais no começo são preparo do codificador (no Windows, medido: nenhum)
  return { tipo: 'som', escala: TAXA, passo: 1024, pedacos, config: config || new Uint8Array([0x11, 0x90]), canais: 2, taxa: TAXA, pular: Math.max(0, pedacos.length - Math.ceil(buf.length / 1024)) * 1024, dura: buf.length };
}

// vídeo da V4: pula o <video> até o quadro certo e espera ele chegar (no máximo 1 s)
const ir = (v, tl) => Math.abs(v.currentTime - tl) < 1e-3 && v.readyState >= 2 ? null : new Promise(ok => { const fim = () => { clearTimeout(z); v.removeEventListener('seeked', fim); ok(); }, z = setTimeout(fim, 1000); v.addEventListener('seeked', fim); v.currentTime = tl; });
export async function sincronizaVideos(s, recursos) { for (const im of s.imagens || []) { const v = recursos?.[im.arquivo]; if (im.tipo === 'video' && v) { if (!v.paused) v.pause(); await ir(v, Math.min(im.tl, (v.duration || 1e9) - .01)); } } }

/**
 * Opções (a exportação avançada; a rápida usa o padrão): escala (1 = tamanho do projeto), mbps (qualidade), de/ate (trecho, em segundos),
 * som (com o som), nivelar (leva a -14 LUFS) e legendas (false esconde as legendas só neste vídeo).
 */
export async function exportar(proj, personagens, sons, { avisa = () => {}, sinal, recursos, escala = 1, mbps = 14, de = 0, ate, som = true, nivelar = true, legendas } = {}) {
  if (typeof VideoEncoder === 'undefined') throw Error('este navegador não grava vídeo');
  if (legendas === false) proj = { ...proj, opcoes: { ...proj.opcoes, legendas: false } };
  const W = proj.largura, H = proj.altura, w = Math.max(2, Math.round(W * escala / 2) * 2), h = Math.max(2, Math.round(H * escala / 2) * 2), fim = Math.min(duracao(proj), ate ?? Infinity);
  const q0 = Math.max(0, Math.round(de * proj.fps)), total = Math.max(1, Math.ceil(fim * proj.fps - 1e-6) - q0);
  const cfg = { codec: 'avc1.640028', width: w, height: h, bitrate: Math.round(mbps * 1e6), framerate: proj.fps, latencyMode: 'quality', avc: { format: 'avc' } };
  if (!(await VideoEncoder.isConfigSupported(cfg)).supported) throw Error('este navegador não grava H.264 neste tamanho');
  const cv = new OffscreenCanvas(W, H), x = cv.getContext('2d', { alpha: false }), out = escala === 1 ? cv : new OffscreenCanvas(w, h), xo = out.getContext('2d', { alpha: false }), pedacos = []; let config, erro, ant = -1;
  const e = new VideoEncoder({ output: (p, m) => {
    if (m?.decoderConfig?.description) config = new Uint8Array(m.decoderConfig.description);
    if (p.timestamp < ant) erro = Error('quadros fora de ordem'); ant = p.timestamp;
    const d = new Uint8Array(p.byteLength); p.copyTo(d); pedacos.push({ dados: d, chave: p.type === 'key' });
  }, error: y => erro = y });
  e.configure(cfg);
  try {
    for (let i = 0; i < total; i++) {
      if (erro) throw erro; sinal?.throwIfAborted();
      const s = estado(proj, personagens, (q0 + i) / proj.fps); await sincronizaVideos(s, recursos); quadro(x, proj, personagens, s, recursos);
      if (out !== cv) { xo.imageSmoothingQuality = 'high'; xo.drawImage(cv, 0, 0, w, h); }
      const f = new VideoFrame(out, { timestamp: Math.round(i / proj.fps * 1e6), duration: Math.round(1e6 / proj.fps) }); e.encode(f, { keyFrame: i % (proj.fps * 2) === 0 }); f.close();
      while (e.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 2));
      if (i % 5 === 0) { avisa(i / total * .95); await new Promise(r => setTimeout(r)); }
    }
    await e.flush(); if (erro) throw erro;
  } finally { if (e.state !== 'closed') e.close(); }
  if (pedacos.length !== total) throw Error(`saíram ${pedacos.length} de ${total} quadros`);
  const faixas = [{ tipo: 'video', escala: proj.fps * 1000, passo: 1000, pedacos, config, largura: w, altura: h }];
  if (som && proj.audios.length) faixas.push(await codificaSom(await misturaVideo(proj, sons, total / proj.fps, TAXA, q0 / proj.fps, nivelar)));
  avisa(1); return mp4(faixas);
}

/** Só o som: a mistura em WAV 16 bits (o mesmo trecho e o mesmo volume do vídeo). */
export async function exportarSom(proj, sons, { de = 0, ate, nivelar = true } = {}) {
  const fim = Math.min(duracao(proj), ate ?? Infinity), b = await misturaVideo(proj, sons, Math.max(.05, fim - de), TAXA, de, nivelar), n = b.length, dv = new DataView(new ArrayBuffer(44 + n * 4));
  const txt = (o, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); };
  txt(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); txt(8, 'WAVE'); txt(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, TAXA, true); dv.setUint32(28, TAXA * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); txt(36, 'data'); dv.setUint32(40, n * 4, true);
  const E = b.getChannelData(0), D = b.getChannelData(1); for (let i = 0, o = 44; i < n; i++, o += 4) { dv.setInt16(o, Math.max(-1, Math.min(1, E[i])) * 32767, true); dv.setInt16(o + 2, Math.max(-1, Math.min(1, D[i])) * 32767, true); }
  return new Blob([dv.buffer], { type: 'audio/wav' });
}

/** Legendas em .srt (para o YouTube), contando o tempo a partir do começo do trecho. */
export function exportarSrt(proj, { de = 0, ate } = {}) {
  const fim = Math.min(duracao(proj), ate ?? Infinity), z = (v, n = 2) => String(v).padStart(n, '0');
  const tempo = v => { const ms = Math.round(Math.max(0, v) * 1000); return `${z(Math.floor(ms / 3600000))}:${z(Math.floor(ms / 60000) % 60)}:${z(Math.floor(ms / 1000) % 60)},${z(ms % 1000, 3)}`; };
  const l = proj.legendas.filter(x => x.fim > de && x.t < fim);
  return new Blob([l.map((x, i) => `${i + 1}\n${tempo(Math.max(x.t, de) - de)} --> ${tempo(Math.min(x.fim, fim) - de)}\n${x.texto}\n`).join('\n')], { type: 'text/plain' });
}
