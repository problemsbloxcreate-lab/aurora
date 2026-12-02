// COMANDO DA IA (sem tela). Uso:
//   node ferramentas/ia.mjs ajuda
//   node ferramentas/ia.mjs novo projeto.json '{"nome":"Teste"}'
//   node ferramentas/ia.mjs conferir projeto.json
//   node ferramentas/ia.mjs estado projeto.json 1.5
//   node ferramentas/ia.mjs fazer projeto.json <comando> '{...}'   (o áudio é um WAV ao lado do projeto)
import fs from 'node:fs';
import path from 'node:path';
import { COMANDOS, aplicar } from '../nucleo/comandos.js';
import { conferir, novoProjeto } from '../nucleo/projeto.js';
import { estado } from '../nucleo/estado.js';
import { lerWav } from './wav.mjs';

const [op, arq, a, b] = process.argv.slice(2), raiz = new URL('../personagens/', import.meta.url);
const le = () => JSON.parse(fs.readFileSync(arq, 'utf8')), grava = p => fs.writeFileSync(arq, JSON.stringify(p, null, 1));
const personagens = Object.fromEntries(fs.readdirSync(raiz).map(n => [n, JSON.parse(fs.readFileSync(new URL(n + '/personagem.json', raiz)))]));
try {
  if (op === 'novo') {
    if (fs.existsSync(arq)) throw Error('já existe: ' + arq);
    grava(novoProjeto({ autor: 'IA', ...JSON.parse(a || '{}') })); console.log('criado');
  } else if (op === 'conferir') {
    const e = conferir(le()); console.log(e.length ? e.join('\n') : 'tudo certo'); process.exitCode = e.length ? 1 : 0;
  } else if (op === 'estado') console.log(JSON.stringify(estado(le(), personagens, +a || 0), null, 1));
  else if (op === 'fazer') {
    const p = le(), sons = {};
    for (const x of p.audios) { const f = path.join(path.dirname(arq), path.basename(x.arquivo)); if (/\.wav$/i.test(f) && fs.existsSync(f)) sons[x.arquivo] = lerWav(fs.readFileSync(f)); }
    const n = aplicar(p, a, JSON.parse(b || '{}'), { personagens, sons, autor: 'IA' }); grava(n);
    console.log(`ok: ${n.audios.length} áudios, ${n.poses.length} poses, ${n.bocas.length} bocas, ${n.camera.length} cortes, ${n.legendas.length} legendas`);
  } else {
    console.log('novo | conferir | estado | fazer\n\nComandos:\n' + Object.entries(COMANDOS).map(([n, c]) => `  ${n}: ${c.ajuda}`).join('\n'));
    for (const [n, p] of Object.entries(personagens)) console.log(`\n${n}\n  poses: ${Object.keys(p.poses).join(', ')}\n  olhos: ${Object.keys(p.olhos).join(', ')}`);
  }
} catch (e) { console.error('erro:', e.message); process.exitCode = 1; }
