# Formato do projeto (versão 5)
JSON. Tempos em segundos; posições em pixels do vídeo (1080x1920). `conferir()` em `nucleo/projeto.js` valida.

| Campo | O que é |
|---|---|
| formato, versao, id, nome | `projeto-pngtuber`, 5, id, nome |
| largura, altura, fps | 1080 × 1920 (Short) ou 1920 × 1080 (Vídeo), 30 |
| criadoPor/criadoEm, mudadoPor/mudadoEm | pessoa e hora (ms) |
| versaoBase | versão da nuvem de onde este veio (etapa 3) |
| opcoes | quique, piscar (falso por padrão: PNGTuber normalmente não pisca), respirar, bocaFala (falso por padrão: a boca só troca com a expressão), legendas (verdadeiro: mostra a faixa de legendas no vídeo), abaixaMusica (falso: a música desce 10 dB quando alguém fala) |
| mixer | voz, musica, efeitos: { db, mudo, solo } — o painel Áudio total; vale na prévia e no vídeo |
| fundo | cor1 (em cima), cor2 (embaixo) |
| elenco[] | id, personagem, vista, x, y (chão, entre os pés), escala |
| audios[] | id, arquivo, nome, faixa (`voz` A1, `musica` A2, `efeitos` A3), inicio, corte (s pulados do começo do arquivo), duracao (o trecho que toca), tam (o arquivo inteiro), db (volume do trecho), entrada? (s de entrada suave), quem (só na voz) |
| midia[] | id, arquivo, nome, tipo (`imagem`, `video`, `audio`), duracao? (vídeo e áudio), w?, h? — a aba Mídia; o comando `audio` também põe o arquivo aqui |
| imagens[] | id, midia, inicio, duracao, corte (vídeo: s pulados do começo), x, y (centro, em px do quadro), escala (1 = cobre o quadro), frente (na frente do personagem) — faixa V4 |
| poses[] | id, t, pose, quem, olhos? — vale até a próxima |
| expressoes[] | id, t, expressao, quem — vale até a próxima; manda na pose |
| bocas[] | id, t, forma, quem — só aparecem com bocaFala |

Limpar a voz (`limparVoz`): o trecho da voz vira um pedaço por fala (janela de 10 ms, fala = até 36 dB abaixo do forte da voz, pedaço menor que 50 ms = clique, pausa menor que 0,25 s fica). O arquivo continua inteiro: só mudam `corte` e `duracao`.
| camera[] | id, t, zoom, x?, y? — corte seco; vale até o próximo; o primeiro é em 0 |
| legendas[] | id, t, fim, texto, quem — desenhadas em maiúsculas, brancas com contorno preto |
| palavras[] | id, t, fim, texto, quem — a transcrição, palavra por palavra. `transcrever` e `mudarPalavra` refazem as legendas de quem fala (até 3 palavras; quebra na pontuação e em pausa de 0,35 s) |

Os sons ficam fora do projeto, com nome tirado do conteúdo.

Versão 1 abre sozinha (`converter`): ganha `expressoes` vazia e boca parada. Versão 2: ganha `palavras` vazia e legendas ligadas. Versão 3: os áudios viram voz (A1) e o painel começa no zero. Versão 4 → 5: ganha `imagens` vazia e a `midia` nasce dos arquivos de áudio que já havia.

Comandos da mídia: `midia`, `mudarMidia`, `tirarMidia`, `imagem`, `mudarImagem`, `tirarImagem`. Em qualquer lista com tempo: `dividir` {lista, id, t} (corta o bloco na agulha) e `duplicar` {lista, id}. As pastas do lobby não são do projeto: ficam no navegador (`aurora-pastas` no localStorage).

O vídeo sai com a mistura levada a -14 LUFS e pico até -1 dB (`tela/mistura.js`). A música não alonga o vídeo: ele acaba no fim da fala. Volume automático: música 18 dB abaixo da voz; efeito com pico 8 dB acima dela (`nucleo/som.js`).

# Formato do personagem
Unidade própria: pés em y = 0, para cima é negativo. Cada peça: `arq, x, y, w, h`.
- `ordem`: camadas de trás para a frente. `bracoD.frente` = a parte da frente do braço da direita da pose. Partes do braço: `fundo` (atrás do tronco), `tras`, `frente`.
- Braços pelo LADO DA TELA (dona, 10/12/2026): `bracoE` = o que aparece à esquerda da tela, `bracoD` = à direita. Poses de um braço só têm `lado` `E` ou `D`; dos dois, `2`.
- `giraComCabeca` + `pescoco`: o que gira com a cabeça e em volta de onde.
- `bracoD`/`bracoE`: cada um com `doc` (número do documento oficial das poses), `tras`, `frente`.
- `olhos`, `sobrancelhas`, `boca` (fala: fechada, pouco, aberta, grande, redonda, dentes).
- `legenda?`: `{ cor, contorno }` da legenda de quem fala (padrão branco com contorno preto).
- Padrões do ADM (Camarim › Padrões): `{ nome?, legenda?, padrao? }` guardados no navegador (`Guarda.padroes`, chave `padroes:<id>`) e postos por cima do personagem ao abrir (`aplicaPadroes`; `P.original` guarda o de antes). Oficiais escondidos pelo ADM: `Guarda.escondidos`.
- `poses`: `nome, bracoD, bracoE, giro?, olhos?, boca?, uso, lado, larga?`. Poses salvas no camarim de testes ficam só no navegador (`Guarda.minhasPoses`, chave `poses:<id>`), com `minha: true` e uso `manual`. `uso`: calma (fim), fala (escolhida pela voz), forte (pico), manual. `larga`: braço aberto, não entra sozinha no close.

- `expressoes`: `nome` e quais `olhos`, `boca`, `sobrancelhas`, `rosto` usar. `base`: o rosto de descanso. `pisca`: olhos da piscada.
- `fala` (opcional): para personagem sem bocas de fala, diz qual boca vale para cada forma da voz (`pouco`, `aberta`, `grande`, `redonda`, `dentes`); `"fechada"` = a boca da expressão. Uma expressão pode ter a sua `fala`, que manda. Com `fala`, a boca anda quadro a quadro na frase: cada boca fica 2 quadros ou mais e, com voz, não para mais de 6.
- `pupilas` (opcional): lista de peças; andam dentro do branco do olho atual conforme `olhar {x, y}` (de -1 a 1) e nunca saem dele.
- `rosto`: rosto inteiro. `corpos` + `pose.corpo`: pose inteira num desenho só. `nomes`: nome mostrado de cada desenho.

# PSD e PNG
O original fica guardado e as peças são refeitas dele. `organizar()` decide o papel de cada camada: ajuste manual, depois nome, depois visível/escondida.
- Grupos `Olhos`, `Boca`, `Sobrancelhas`, `Rosto`, `Braço direito`, `Braço esquerdo`, `Poses`: cada camada dentro é uma opção; a visível é a de descanso.
- Grupo ou camada com nome terminado em `atrás`: parte de trás. O resto visível é parte fixa; solta e escondida fica fora. `Rascunho`, `Guia`, `Fundo`: fora.
- Grupo `Pupilas` (ou `Pupils`, `Iris`): cada camada é uma pupila, separada dos olhos.
- Peça movida no Camarim: fica em `mover` do registro (`{ grupo: {x, y} }`; grupo = `pecas.<nome>`, `bracoD`, `bracoE`, `olhos` (leva as pupilas), `boca`...) e vale de novo toda vez que o original é relido.
- "Baixar PSD" grava o personagem organizado: um grupo por parte, uma camada por opção, com as peças movidas.
- Emoção no nome (feliz, brava, triste, susto...) vira expressão, juntando olhos e boca iguais.
- PNG solto ou pasta: mesmas regras pelo nome; sem nome conhecido é pose inteira. Folha com fundo transparente é separada.
- A chave da pose vem do nome da camada: mudar o nome mostrado não mexe nos projetos.
- PSD de 8 bits RGB ou cinza. Efeitos de camada e texto vivo: só o que o PSD já guarda pintado.

# Problems oficial
`personagens/problems` sai do PSD da equipe com `node ferramentas/problems-do-psd.mjs <arquivo.psd>`: só entra camada à mostra e com opacidade de 50% ou mais (os esboços ficam de fora). Cada expressão de `exp pronto` vira olhos (com sobrancelha e nariz) e boca separados, cortados na linha entre o nariz e a boca. O boneco de teste antigo mora em `testes/boneco-teste` (só para os testes).
