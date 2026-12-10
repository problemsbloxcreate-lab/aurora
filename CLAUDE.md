# Programa novo (animação PNGTuber do Estúdio Problems)
Feito do zero; não copie nada do Animador (LEGACY). Nome: Projeto Aurora (BETA). Publicado em https://estudio.problemsraiz.workers.dev/aurora/ (repositório público problemsbloxcreate-lab/aurora, GitHub Pages pelo pages.yml): nunca ponha segredo. A ponte do Blender continua só no computador da pessoa.

## Mapa
- `nomes.js`: todos os nomes, provisórios. Nenhum outro arquivo escreve o nome do programa.
- `nucleo/`: miolo sem tela (navegador e Node). `projeto` (formato e conferência), `comandos` (única porta de mudança), `voz` (som vira pose, boca e corte), `estado` (o que aparece no tempo t), `som` (LUFS, pico, volume automático, limitador), `psd` + `compor` + `organizar` (PSD ou PNG vira personagem), `zip`.
- `tela/`: `app` (liga tudo: lobby com pastas e abas, editor e linha do tempo no jeito do Final Cut), `midia` (aba Mídia: guarda imagem, vídeo e som e sincroniza os vídeos), `menu` (menu do botão direito), `icones` (ícones desenhados aqui), `desenho` (um quadro), `exportar` + `mp4` (vídeo), `mistura` (a mesma mistura de som na prévia e no vídeo), `poses` (aba Camarim: poses prontas e camarim de testes), `player` (tela cheia como o YouTube, só a prévia), `transcrever` + `transcrever-trabalho` (fala vira texto no navegador, com o Whisper gratuito baixado uma vez de fora), `importar` (PSD e PNG), `guarda` (salvar; a nuvem troca só este arquivo).
- `ponte/`: liga o navegador ao Blender do computador, porta 8936 (`npm run ponte`). `achar` (quais Blenders há), `trabalho` + `render.py` (render quadro a quadro, pausa e retomada), `cena.py` (traz uma cópia e lê câmeras e quadros; nunca salva o original), `ponte` (atende a tela). `tela/cenarios` mostra tudo.
- `personagens/<id>/personagem.json`: camadas, poses, olhos e bocas. `problems` = o oficial, feito do PSD da equipe por `ferramentas/problems-do-psd.mjs`. `testes/boneco-teste` = o antigo, só para os testes.
- `ferramentas/`: `servidor` (abrir), `ia` (comandos sem tela), `problems-do-psd` (refaz o Problems oficial a partir do PSD).
- `docs/FORMATO.md`: formato do projeto e do personagem. `saida/`: descartável, fora do git.

## Usar
`npm test` · `npm run abrir` (http://127.0.0.1:8935) · `node ferramentas/ia.mjs ajuda`. No navegador, o console tem `PN`.

## Regras
- Nenhuma dependência sem um motivo forte. Regra de animação mora em `nucleo/`, com teste.
- Mudança de projeto só por comando (vale desfazer e conferência). `estado()` depende só do projeto e do tempo: prévia e vídeo saem iguais.
- Mudou o formato: suba `VERSAO`, escreva a conversão e atualize o FORMATO.md.
- Blender: só nos cenários 3D, sempre o da própria pessoa. Render escondido, com tudo no navegador; visível só para editar. A página nunca manda caminho novo de arquivo para a ponte, só ids.
- A boca não mexe por padrão: fica numa pose e só troca com a expressão da cena.
- Desenho achado na internet: só teste local; nunca no repositório.
- Braços pelo lado da tela: `bracoE` aparece à esquerda da tela. Rosto sempre em olhos + boca separados quando o desenho deixar.
- Visual: jeito Apple / Final Cut: cinzas sóbrios, cantos redondos, ícones finos e o azul celeste só no que está escolhido. Nada de ícone colorido.
