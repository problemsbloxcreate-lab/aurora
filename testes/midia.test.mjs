// MÍDIA e faixa V4 (imagens e vídeos), dividir e duplicar
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novoProjeto, converter, conferir, duracao } from '../nucleo/projeto.js';
import { aplicar } from '../nucleo/comandos.js';
import { estado } from '../nucleo/estado.js';
import fs from 'node:fs';

const P = JSON.parse(fs.readFileSync(new URL('./boneco-teste/personagem.json', import.meta.url)));
const pers = { problems: P }, ctx = { personagens: pers };
const faz = (p, n, a) => aplicar(p, n, a, ctx);

test('mídia entra uma vez só e vira trecho na V4', () => {
  let p = faz(novoProjeto(), 'midia', { arquivo: 'f.png', nome: 'Fundo', tipo: 'imagem', w: 800, h: 600 });
  p = faz(p, 'midia', { arquivo: 'f.png', nome: 'De novo', tipo: 'imagem' }); assert.equal(p.midia.length, 1);
  p = faz(p, 'imagem', { midia: p.midia[0].id, inicio: 1 });
  assert.equal(p.imagens[0].duracao, 4); assert.equal(p.imagens[0].escala, 1); assert.equal(duracao(p), 5);
  const s = estado(p, pers, 2); assert.equal(s.imagens.length, 1); assert.equal(s.imagens[0].arquivo, 'f.png');
  assert.equal(estado(p, pers, .5).imagens.length, 0); assert.equal(estado(p, pers, 5).imagens.length, 0);
});

test('vídeo: o tempo dentro do arquivo segue o corte, e não passa do fim', () => {
  let p = faz(novoProjeto(), 'midia', { arquivo: 'v.mp4', tipo: 'video', duracao: 10 }); const m = p.midia[0].id;
  p = faz(p, 'imagem', { midia: m, inicio: 2 }); assert.equal(p.imagens[0].duracao, 10);
  p = faz(p, 'mudarImagem', { id: p.imagens[0].id, corte: 3, duracao: 20 }); assert.equal(p.imagens[0].duracao, 7);
  assert.ok(Math.abs(estado(p, pers, 4).imagens[0].tl - 5) < 1e-9);
});

test('dividir na agulha e duplicar', () => {
  let p = faz(novoProjeto(), 'midia', { arquivo: 'v.mp4', tipo: 'video', duracao: 10 }); p = faz(p, 'imagem', { midia: p.midia[0].id });
  p = faz(p, 'dividir', { lista: 'imagens', id: p.imagens[0].id, t: 4 });
  assert.deepEqual(p.imagens.map(x => [x.inicio, x.corte, x.duracao]), [[0, 0, 4], [4, 4, 6]]);
  p = faz(p, 'duplicar', { lista: 'imagens', id: p.imagens[0].id }); assert.equal(p.imagens.length, 3);
  assert.throws(() => faz(p, 'dividir', { lista: 'imagens', id: p.imagens[0].id, t: 9 }));
  p = faz(p, 'pose', { t: 0, pose: Object.keys(P.poses)[0] }); p = faz(p, 'dividir', { lista: 'poses', id: p.poses[0].id, t: 2 }); assert.equal(p.poses.length, 2);
});

test('tirar a mídia tira os trechos dela; áudio também aparece na Mídia', () => {
  let p = faz(novoProjeto(), 'audio', { arquivo: 'm.mp3', nome: 'Música', duracao: 30, faixa: 'musica' });
  assert.equal(p.midia[0].tipo, 'audio');
  p = faz(p, 'tirarMidia', { id: p.midia[0].id }); assert.equal(p.audios.length, 0); assert.deepEqual(conferir(p), []);
  assert.throws(() => faz(p, 'imagem', { midia: 'nada' }));
});

test('projeto da versão 4 abre na 5 com os áudios na Mídia', () => {
  const p = novoProjeto(); p.versao = 4; delete p.midia; delete p.imagens; p.audios = [{ id: 'a1', arquivo: 'v', nome: 'Voz', faixa: 'voz', inicio: 0, corte: 0, duracao: 4, tam: 4, db: 0, quem: 'e1' }];
  const n = converter(p); assert.deepEqual(conferir(n), []); assert.equal(n.midia.length, 1); assert.deepEqual(n.imagens, []);
});
