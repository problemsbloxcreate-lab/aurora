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

export async function exportar(proj, personagens, sons, { avisa = () => {}, sinal, recursos } = {}) {
  if (typeof VideoEncoder === 'undefined') throw Error('este navegador não grava vídeo');
  const W = proj.largura, H = proj.altura, seg = duracao(proj), total = Math.ceil(seg * proj.fps - 1e-6);
  const cfg = { codec: 'avc1.640028', width: W, height: H, bitrate: 14e6, framerate: proj.fps, latencyMode: 'quality', avc: { format: 'avc' } };
  if (!(await VideoEncoder.isConfigSupported(cfg)).supported) throw Error('este navegador não grava H.264 neste tamanho');
  const cv = new OffscreenCanvas(W, H), x = cv.getContext('2d', { alpha: false }), pedacos = []; let config, erro, ant = -1;
  const e = new VideoEncoder({ output: (p, m) => {
    if (m?.decoderConfig?.description) config = new Uint8Array(m.decoderConfig.description);
    if (p.timestamp < ant) erro = Error('quadros fora de ordem'); ant = p.timestamp;
    const d = new Uint8Array(p.byteLength); p.copyTo(d); pedacos.push({ dados: d, chave: p.type === 'key' });
  }, error: y => erro = y });
  e.configure(cfg);
  try {
    for (let i = 0; i < total; i++) {
      if (erro) throw erro; sinal?.throwIfAborted();
      const s = estado(proj, personagens, i / proj.fps); await sincronizaVideos(s, recursos); quadro(x, proj, personagens, s, recursos);
      const f = new VideoFrame(cv, { timestamp: Math.round(i / proj.fps * 1e6), duration: Math.round(1e6 / proj.fps) }); e.encode(f, { keyFrame: i % (proj.fps * 2) === 0 }); f.close();
      while (e.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 2));
      if (i % 5 === 0) { avisa(i / total * .95); await new Promise(r => setTimeout(r)); }
    }
    await e.flush(); if (erro) throw erro;
  } finally { if (e.state !== 'closed') e.close(); }
  if (pedacos.length !== total) throw Error(`saíram ${pedacos.length} de ${total} quadros`);
  const faixas = [{ tipo: 'video', escala: proj.fps * 1000, passo: 1000, pedacos, config, largura: W, altura: H }];
  if (proj.audios.length) faixas.push(await codificaSom(await misturaVideo(proj, sons, total / proj.fps, TAXA)));
  avisa(1); return mp4(faixas);
}
