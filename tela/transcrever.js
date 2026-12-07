// TRANSCRIÇÃO no próprio navegador: modelo de fala gratuito (Whisper), baixado uma vez e guardado pelo navegador.
// Nada é instalado e nenhum áudio sai do computador. Roda num trabalhador à parte para a tela não travar.
// Devolve as palavras com o tempo de cada uma: [{ t, fim, texto }] (segundos, a partir do começo do áudio).

let trabalhador = null;

/** Áudio do navegador (AudioBuffer) → 16 kHz mono, que é o que o modelo ouve. */
async function para16k(buffer) {
  const off = new OfflineAudioContext(1, Math.ceil(buffer.duration * 16000), 16000), s = off.createBufferSource();
  s.buffer = buffer; s.connect(off.destination); s.start(); return (await off.startRendering()).getChannelData(0);
}

/**
 * @param {AudioBuffer} buffer
 * @param {(frase: string, parte: number|null) => void} anda  frase do que está fazendo e a parte feita (0 a 1), quando dá para saber
 */
export async function transcrever(buffer, anda = () => { }) {
  anda('Preparando o áudio…', null);
  const audio = await para16k(buffer);
  // no site, o trabalhador aberto pelo endereço não conseguia baixar o modelo ("Failed to fetch"); aberto a partir de uma cópia (blob) funciona
  if (!trabalhador) { const txt = await (await fetch(new URL('./transcrever-trabalho.js', import.meta.url))).text(); trabalhador = new Worker(URL.createObjectURL(new Blob([txt], { type: 'text/javascript' })), { type: 'module' }); }
  return new Promise((ok, erro) => {
    trabalhador.onmessage = ({ data: d }) => {
      if (d.baixando) anda(`Baixando o modelo de fala (${Math.round(d.feito / 1e6)} de ${Math.round(d.total / 1e6)} MB) · só na primeira vez`, d.feito / d.total);
      else if (d.ouvindo) anda(`Ouvindo a voz (${Math.round(buffer.duration)} s de áudio)…`, null);
      else if (d.palavras) ok(d.palavras);
      else if (d.erro) erro(Error('Não consegui transcrever: ' + d.erro));
    };
    trabalhador.onerror = e => erro(Error('Não consegui abrir o transcritor: ' + (e.message || 'erro desconhecido')));
    trabalhador.postMessage({ audio }, [audio.buffer]);
  });
}
