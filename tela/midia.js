// MÍDIA: imagens e vídeos do projeto na tela (arquivo guardado pelo conteúdo, como os sons).
// recursos[arquivo] = ImageBitmap (imagem) ou <video> mudo (vídeo); minis[arquivo] = miniatura (dataURL) para a aba Mídia e a linha do tempo.
import { Guarda, nomePeloConteudo } from './guarda.js';

export const recursos = {}, minis = {};
const EXT = { imagem: /\.(png|jpe?g|webp|gif|bmp|avif)$/i, video: /\.(mp4|webm|mov|m4v|mkv)$/i, audio: /\.(mp3|wav|ogg|m4a|aac|flac|opus)$/i };
export const tipoDe = f => (f.type || '').startsWith('image/') || EXT.imagem.test(f.name) ? 'imagem' : (f.type || '').startsWith('video/') || EXT.video.test(f.name) ? 'video' : (f.type || '').startsWith('audio/') || EXT.audio.test(f.name) ? 'audio' : null;

const mini = (fonte, w, h) => { const k = Math.min(1, 240 / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(fonte, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .75); };
const videoDe = blob => new Promise((ok, no) => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.onloadeddata = () => ok(v); v.onerror = () => no(Error('Não consegui ler este vídeo.')); v.src = URL.createObjectURL(blob); });
const espera = (v, tl) => new Promise(ok => { const f = () => { v.removeEventListener('seeked', f); ok(); }; v.addEventListener('seeked', f); setTimeout(f, 1500); v.currentTime = tl; });

/** Carrega a imagem ou o vídeo de uma mídia do projeto (uma vez só). */
export async function carrega(m) {
  if (m.tipo === 'audio' || recursos[m.arquivo]) return recursos[m.arquivo];
  const b = await Guarda.arquivo(m.arquivo); if (!b) throw Error(`"${m.nome}" não está neste computador`);
  if (m.tipo === 'imagem') { const im = await createImageBitmap(b); recursos[m.arquivo] = im; minis[m.arquivo] ??= mini(im, im.width, im.height); return im; }
  const v = await videoDe(b); await espera(v, Math.min(1, (v.duration || 2) / 2)); minis[m.arquivo] ??= mini(v, v.videoWidth, v.videoHeight); await espera(v, 0); recursos[m.arquivo] = v; return v;
}

/** Arquivo novo: guarda e devolve o que o comando 'midia' precisa. */
export async function guarda(f) {
  const tipo = tipoDe(f); if (!tipo) throw Error('Este arquivo não é imagem, vídeo nem áudio: ' + f.name);
  if (f.size > 500e6) throw Error('Arquivo grande demais (mais de 500 MB).');
  const arquivo = await nomePeloConteudo(f, (f.name.match(/\.[a-z0-9]{2,4}$/i) || [''])[0].toLowerCase()); await Guarda.porArquivo(arquivo, f);
  const m = { arquivo, nome: f.name.replace(/\.[^.]+$/, ''), tipo };
  if (tipo !== 'audio') { const r = await carrega(m); if (tipo === 'imagem') Object.assign(m, { w: r.width, h: r.height }); else Object.assign(m, { w: r.videoWidth, h: r.videoHeight, duracao: r.duration }); }
  return m;
}

// PRÉVIA: os vídeos tocam mudos junto da agulha; parados, pulam para o quadro certo e pedem para redesenhar
export function sincroniza(s, tocando, repinta) {
  const ativos = new Set();
  for (const im of s.imagens || []) {
    const v = recursos[im.arquivo]; if (im.tipo !== 'video' || !v) continue; ativos.add(v); const tl = Math.min(im.tl, (v.duration || 1e9) - .02);
    if (tocando) { if (v.paused) { v.currentTime = tl; v.play().catch(() => { }); } else if (Math.abs(v.currentTime - tl) > .25) v.currentTime = tl; }
    else { if (!v.paused) v.pause(); if (Math.abs(v.currentTime - tl) > .02 && !v.seeking) { v.onseeked = () => { v.onseeked = null; repinta(); }; v.currentTime = tl; } }
  }
  for (const r of Object.values(recursos)) if (r instanceof HTMLVideoElement && !ativos.has(r) && !r.paused) r.pause();
}
export const pausa = () => { for (const r of Object.values(recursos)) if (r instanceof HTMLVideoElement) r.pause(); };
