# Formato do projeto (versão 1)
JSON. Tempos em segundos; posições em pixels do vídeo (1080x1920). `conferir()` em `nucleo/projeto.js` valida.

| Campo | O que é |
|---|---|
| formato, versao, id, nome | `projeto-pngtuber`, 1, id, nome |
| largura, altura, fps | 1080, 1920, 30 |
| criadoPor/criadoEm, mudadoPor/mudadoEm | pessoa e hora (ms) |
| versaoBase | versão da nuvem de onde este veio (etapa 3) |
| opcoes | quique, piscar, respirar |
| fundo | cor1 (em cima), cor2 (embaixo) |
| elenco[] | id, personagem, vista, x, y (chão, entre os pés), escala |
| audios[] | id, arquivo, nome, inicio, duracao, quem (id do elenco) |
| poses[] | id, t, pose, quem, olhos? — vale até a próxima |
| bocas[] | id, t, forma, quem — vale até a próxima |
| camera[] | id, t, zoom, x?, y? — corte seco; vale até o próximo; o primeiro é em 0 |
| legendas[] | id, t, fim, texto, quem |

Os sons ficam fora do projeto, com nome tirado do conteúdo.

# Formato do personagem
Unidade própria: pés em y = 0, para cima é negativo. Cada peça: `arq, x, y, w, h`.
- `ordem`: camadas de trás para a frente. `bracoD.frente` = a parte da frente do braço direito da pose.
- `giraComCabeca` + `pescoco`: o que gira com a cabeça e em volta de onde.
- `bracoD`/`bracoE`: cada um com `doc` (número do documento oficial das poses), `tras`, `frente`.
- `olhos`, `sobrancelhas`, `boca` (fala: fechada, pouco, aberta, grande, redonda, dentes).
- `poses`: `nome, bracoD, bracoE, giro?, olhos?, boca?, uso, lado, larga?`. `uso`: calma (fim), fala (escolhida pela voz), forte (pico), manual. `larga`: braço aberto, não entra sozinha no close.
