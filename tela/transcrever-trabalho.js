// Trabalhador da transcrição (ver transcrever.js). A biblioteca e o modelo vêm de fora na primeira vez e o navegador guarda.
const BIBLIOTECA = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.1';
const MODELO = 'onnx-community/whisper-base_timestamped'; // versão do Whisper que dá o tempo de cada palavra
let ouvir = null;

onmessage = async ({ data }) => {
  try {
    if (!ouvir) {
      const { pipeline, env } = await import(BIBLIOTECA);
      env.allowLocalModels = false;
      const total = {}, feito = {}, soma = o => Object.values(o).reduce((a, b) => a + b, 0);
      ouvir = await pipeline('automatic-speech-recognition', MODELO, {
        dtype: 'q8',
        progress_callback: p => { if (p.status === 'progress' && p.total) { total[p.file] = p.total; feito[p.file] = p.loaded; postMessage({ baixando: true, feito: soma(feito), total: soma(total) }); } },
      });
    }
    postMessage({ ouvindo: true });
    const r = await ouvir(data.audio, { language: 'portuguese', task: 'transcribe', return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ palavras: (r.chunks || []).map(c => ({ t: c.timestamp[0] ?? 0, fim: c.timestamp[1] ?? (c.timestamp[0] ?? 0) + .3, texto: String(c.text || '').trim() })).filter(w => w.texto) });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
