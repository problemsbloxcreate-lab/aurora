// MISTURA do som: a MESMA montagem toca na prévia e sai no vídeo (volume do trecho, entrada suave,
// música abaixando na fala, volume de cada faixa, sem som e só ela). O vídeo sai em -14 LUFS com pico até -1 dB.
import { FAIXAS, dbLin, ganhoFaixa, trechosDeVoz, lufs, limitar, META_VIDEO, TETO } from '../nucleo/som.js';
const ABAIXA = dbLin(-10); // quanto a música desce quando alguém fala

/**
 * Liga os trechos ao destino. t0 = de onde toca no projeto; ini = quando começa no relógio do contexto.
 * Devolve { fontes, faixas: { voz, musica, efeitos } (nós de cada faixa, para medir) }.
 */
export function montaMistura(ctx, proj, sons, destino, t0 = 0, ini = 0, vel = 1) { // vel: só a prévia (0,5x, 2x...); o vídeo sai em 1x
  const faixas = {}, fontes = [], fala = proj.opcoes.abaixaMusica ? trechosDeVoz(proj, sons) : [];
  for (const f of FAIXAS) { const g = ctx.createGain(); g.gain.value = ganhoFaixa(proj, f); g.connect(destino); faixas[f] = g; }
  const quando = v => ini + (v - t0) / vel; // tempo do projeto → relógio
  for (const a of proj.audios) {
    const pos = t0 - a.inicio, b = sons[a.arquivo]?.buffer; if (pos >= a.duracao || !b) continue;
    const n = ctx.createBufferSource(), g = ctx.createGain(), alvo = dbLin(a.db || 0), comeco = quando(a.inicio);
    n.buffer = b; n.playbackRate.value = vel; n.connect(g);
    if (a.entrada && pos < a.entrada) { g.gain.setValueAtTime(alvo * Math.max(0, pos) / a.entrada, Math.max(ini, comeco)); g.gain.linearRampToValueAtTime(alvo, quando(a.inicio + a.entrada)); } else g.gain.value = alvo;
    let saida = g;
    if (a.faixa === 'musica' && fala.length) { // abaixa 10 dB durante a fala, com rampas curtas
      const d = ctx.createGain(); g.connect(d); saida = d; let ult = ini;
      const poe = (v, t) => { if (t < ult) return; d.gain.linearRampToValueAtTime(v, t); ult = t; };
      d.gain.setValueAtTime(fala.some(([x, y]) => x - .15 <= t0 && t0 < y + .3) ? ABAIXA : 1, ini);
      for (const [x, y] of fala) { if (y + .3 <= t0) continue; if (x - .15 > t0) { d.gain.setValueAtTime(1, Math.max(ult, quando(x - .15))); poe(ABAIXA, quando(x)); } poe(ABAIXA, quando(y)); poe(1, quando(y + .3)); }
    }
    saida.connect(faixas[a.faixa || 'voz']);
    n.start(Math.max(ini, comeco), (a.corte || 0) + Math.max(0, pos), a.duracao - Math.max(0, pos));
    fontes.push(n);
  }
  return { fontes, faixas };
}

/** Só a mistura, do jeito que está no painel (para medir a mistura inteira). */
export async function misturaCrua(proj, sons, seg, taxa = 48000, t0 = 0) { // t0: começa deste segundo do projeto (exportar um trecho)
  const c = new OfflineAudioContext(2, Math.max(1, Math.ceil(seg * taxa)), taxa);
  for (const a of proj.audios) if (!sons[a.arquivo]?.buffer) throw Error('som que falta: ' + a.nome);
  montaMistura(c, proj, sons, c.destination, t0); return c.startRendering();
}

/** A mistura do vídeo: a mesma, levada a -14 LUFS (o volume do YouTube) e com o pico seguro em -1 dB. */
export async function misturaVideo(proj, sons, seg, taxa = 48000, t0 = 0, nivelar = true) {
  const b = await misturaCrua(proj, sons, seg, taxa, t0); if (!nivelar) { limitar([b.getChannelData(0), b.getChannelData(1)], taxa, TETO); return b; } const canais = [b.getChannelData(0), b.getChannelData(1)], l = lufs(canais, taxa);
  if (Number.isFinite(l)) { const g = dbLin(META_VIDEO - l); for (const c of canais) for (let i = 0; i < c.length; i++) c[i] *= g; limitar(canais, taxa, TETO); }
  return b;
}
