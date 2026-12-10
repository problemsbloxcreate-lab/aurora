import test from 'node:test';
import assert from 'node:assert/strict';
import { lufs, pico, limitar, volumeAuto, nivel, ganhoFaixa, trechosDeVoz } from '../nucleo/som.js';
import { novoProjeto, converter, conferir, duracao, VERSAO } from '../nucleo/projeto.js';
import { aplicar } from '../nucleo/comandos.js';

const T = 48000, seno = (amp, seg, f = 997) => Float32Array.from({ length: Math.round(seg * T) }, (_, i) => amp * Math.sin(2 * Math.PI * f * i / T));

test('LUFS: seno de 1 kHz a -20 dB nos dois canais dá cerca de -20 LUFS; silêncio não mede', () => {
  const s = seno(.1, 3); assert.ok(Math.abs(lufs([s, s], T) + 20) < .3, String(lufs([s, s], T)));
  assert.ok(Math.abs(lufs([s], T) + 23) < .3); assert.equal(lufs([new Float32Array(T * 2)], T), -Infinity);
});
test('limitador segura o pico em -1 dB sem mexer no que já está baixo', () => {
  const a = seno(1.6, 1), b = seno(.2, 1); limitar([a], T); assert.ok(pico([a]) <= -1 + 1e-3); limitar([b], T); assert.ok(Math.abs(pico([b]) - pico([seno(.2, 1)])) < 1e-6);
});
test('volume automático: música 14 dB abaixo da voz, efeito com pico 8 dB acima dela', () => {
  const voz = nivel(seno(.1, 2), T), mus = { amostras: seno(.5, 2), taxa: T }, ef = { amostras: seno(.05, .5), taxa: T };
  const dm = volumeAuto('musica', mus, voz); assert.ok(Math.abs(nivel(mus.amostras, T) + dm - (voz - 14)) < .1);
  const de = volumeAuto('efeitos', ef, voz); assert.ok(Math.abs(pico([ef.amostras]) + de - (voz + 8)) < .1);
  assert.ok(pico([ef.amostras]) + volumeAuto('efeitos', ef, -2) <= -1 + 1e-6); // nunca passa do teto
});
test('faixas de música e efeitos: aparar, mover, painel de volume e duração do vídeo', () => {
  let p = aplicar(novoProjeto(), 'audio', { arquivo: 'v', duracao: 6 });
  p = aplicar(p, 'audio', { arquivo: 'm', duracao: 120, faixa: 'musica', db: -12, entrada: .5, ate: 6 });
  p = aplicar(p, 'audio', { arquivo: 'e', duracao: 1, faixa: 'efeitos', inicio: 2 });
  assert.deepEqual(conferir(p), []); assert.equal(duracao(p), 6); // a música não alonga o vídeo
  const m = p.audios[1]; assert.equal(m.duracao, 6); assert.equal(m.entrada, .5); assert.equal(m.quem, undefined);
  p = aplicar(p, 'mudarAudio', { id: m.id, corte: 10, duracao: 500 }); assert.equal(p.audios[1].duracao, 110); // nunca passa do fim do arquivo
  p = aplicar(p, 'mudarAudio', { id: m.id, inicio: -3 }); assert.equal(p.audios[1].inicio, 0);
  p = aplicar(p, 'mixer', { faixa: 'musica', db: -6 }); assert.ok(Math.abs(ganhoFaixa(p, 'musica') - .501) < .001);
  p = aplicar(p, 'mixer', { faixa: 'voz', solo: true }); assert.equal(ganhoFaixa(p, 'musica'), 0); assert.equal(ganhoFaixa(p, 'voz'), 1);
  p = aplicar(p, 'mixer', { faixa: 'voz', solo: false, mudo: true }); assert.equal(ganhoFaixa(p, 'voz'), 0);
  assert.throws(() => aplicar(p, 'mixer', { faixa: 'nada', db: 1 }));
});
test('trechos de voz para a música abaixar na fala', () => {
  const am = new Float32Array(T * 3); am.set(seno(.2, .5), T); const p = aplicar(novoProjeto(), 'audio', { arquivo: 'v', duracao: 3, inicio: 1 });
  const r = trechosDeVoz(p, { v: { amostras: am, taxa: T } }); assert.equal(r.length, 1); assert.ok(Math.abs(r[0][0] - 2) < .06 && Math.abs(r[0][1] - 2.5) < .06);
});
test('projeto da versão 3 abre na 4 com a voz na faixa A1 e o painel no zero', () => {
  const p = novoProjeto(); p.versao = 3; delete p.mixer; delete p.opcoes.abaixaMusica; p.audios = [{ id: 'a1', arquivo: 'v', nome: 'Voz', inicio: 0, duracao: 4, quem: 'e1' }];
  const n = converter(p); assert.equal(n.versao, VERSAO); assert.equal(n.audios[0].faixa, 'voz'); assert.equal(n.audios[0].tam, 4); assert.equal(n.mixer.musica.db, 0); assert.equal(n.opcoes.abaixaMusica, false); assert.deepEqual(conferir(n), []);
});
