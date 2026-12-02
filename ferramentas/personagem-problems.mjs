// Monta personagem.json a partir de extraido.json (peças tiradas do rig aprovado, sem mudar o desenho).
import fs from 'node:fs';
const D = new URL('../personagens/problems/', import.meta.url), J = JSON.parse(fs.readFileSync(new URL('extraido.json', D)));
const OLHOS = { aberto: 'Aberto', meio: 'Meio fechado', fechado: 'Fechado', feliz: 'Feliz', susto: 'Surpreso', bravo: 'Bravo', triste: 'Triste', deboche: 'Deboche', cansado: 'Cansado', marejado: 'Marejado', esquerda: 'Olhando p/ esquerda', direita: 'Olhando p/ direita', cima: 'Olhando p/ cima' };
const BOCA = { fechada: 'Neutra', mbp: 'M/B/P', pouco: 'A média', aberta: 'A', grande: 'A grande', redonda: 'O', dentes: 'I/S dentes', sorriso: 'Sorriso', canto: 'Sorriso de canto', sorrisao: 'Sorrisão', triste: 'Triste', brava: 'Brava', surpresa: 'Surpresa' };
const BRACO = { solto: ['Parado', 13], cintura: ['Mão na cintura', 14], explica: ['Explicando', 15], um: ['Contar um', 16], aponta: ['Apontar', 17], acena: ['Acenar', 19], alto: ['Comemorar', 29] }; // número = o do documento oficial das poses
const pega = (mapa, fonte) => Object.fromEntries(Object.entries(mapa).filter(([, v]) => fonte[v]).map(([k, v]) => [k, fonte[v]]));
const braco = l => Object.fromEntries(Object.entries(BRACO).filter(([, v]) => J['Braço ' + l][v[0]]).map(([k, v]) => [k, { doc: v[1], ...J['Braço ' + l][v[0]] }]));
const p = {
  formato: 'personagem', versao: 1, id: 'problems', nome: 'Problems', cor: '#3fb7ff', teste: true, altura: 1337, pescoco: J.pescoco, padrao: 'neutra',
  ordem: ['capa', 'pernas', 'bracoE.tras', 'bracoD.tras', 'cachecolTras', 'cabeca', 'olhos', 'sobrancelhas', 'boca', 'corpo', 'bracoD.frente', 'bracoE.frente', 'cachecol'],
  giraComCabeca: ['cabeca', 'olhos', 'sobrancelhas', 'boca'],
  pecas: J.base, bracoD: braco('direito'), bracoE: braco('esquerdo'), olhos: pega(OLHOS, J.olhos), sobrancelhas: {}, boca: pega(BOCA, J.boca),
  // uso: calma (parado), fala (escolhida sozinha pela voz), forte (só no pico da voz), manual (só quando alguém escolhe)
  expressoes: {
    neutra: { nome: 'Neutra', olhos: 'aberto', boca: 'fechada' }, sorriso: { nome: 'Sorriso', olhos: 'aberto', boca: 'sorriso' }, feliz: { nome: 'Feliz', olhos: 'feliz', boca: 'sorrisao' },
    deboche: { nome: 'Deboche', olhos: 'deboche', boca: 'canto' }, susto: { nome: 'Susto', olhos: 'susto', boca: 'surpresa' }, bravo: { nome: 'Com raiva', olhos: 'bravo', boca: 'brava' },
    triste: { nome: 'Triste', olhos: 'triste', boca: 'triste' }, chorando: { nome: 'Choro', olhos: 'marejado', boca: 'triste' }, cansado: { nome: 'Cansaço', olhos: 'cansado', boca: 'fechada' }, falando: { nome: 'Falando', olhos: 'aberto', boca: 'pouco' }, gritando: { nome: 'Grito', olhos: 'bravo', boca: 'grande' },
  },
  poses: {
    neutra: { nome: 'Neutra', bracoD: 'solto', bracoE: 'solto', uso: 'calma', lado: '' },
    explicaD: { larga: true, nome: 'Explica (direita)', bracoD: 'explica', bracoE: 'solto', giro: 4, uso: 'fala', lado: 'D' },
    explicaE: { larga: true, nome: 'Explica (esquerda)', bracoD: 'solto', bracoE: 'explica', giro: -4, uso: 'fala', lado: 'E' },
    um: { nome: 'Conta um', bracoD: 'um', bracoE: 'solto', uso: 'fala', lado: 'D' },
    cintura: { nome: 'Mãos na cintura', bracoD: 'cintura', bracoE: 'cintura', uso: 'fala', lado: '2' },
    acena: { nome: 'Acena', bracoD: 'acena', bracoE: 'solto', giro: -4, olhos: 'feliz', boca: 'sorrisao', uso: 'manual', lado: 'D' },
    comemora: { nome: 'Comemora', bracoD: 'alto', bracoE: 'alto', olhos: 'feliz', boca: 'sorrisao', uso: 'manual', lado: '2' },
    aponta: { larga: true, nome: 'Aponta', bracoD: 'aponta', bracoE: 'solto', uso: 'fala', lado: 'D' },
  },
};
fs.writeFileSync(new URL('personagem.json', D), JSON.stringify(p, null, 1));
console.log(`olhos ${Object.keys(p.olhos).length}, bocas ${Object.keys(p.boca).length}, braço D ${Object.keys(p.bracoD).length}, braço E ${Object.keys(p.bracoE).length}`);
