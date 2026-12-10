// GUARDA LOCAL (IndexedDB): projetos e sons só neste computador. A nuvem (etapa 3) troca este arquivo, sem mexer no resto.
const abre = () => new Promise((ok, no) => {
  const r = indexedDB.open('pngtuber-novo', 2);
  r.onupgradeneeded = () => { const d = r.result, tem = d.objectStoreNames; if (!tem.contains('projetos')) d.createObjectStore('projetos', { keyPath: 'id' }); if (!tem.contains('arquivos')) d.createObjectStore('arquivos'); if (!tem.contains('personagens')) d.createObjectStore('personagens', { keyPath: 'id' }); };
  r.onblocked = () => dispatchEvent(new CustomEvent('guarda-presa')); // outra aba com a versão antiga: abre sozinho quando ela fechar
  r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); db = null; }; ok(r.result); }; r.onerror = () => no(r.error);
});
let db;
const faz = async (loja, modo, f) => { const d = await (db ??= abre().catch(e => { db = null; throw e; })); return new Promise((ok, no) => { const t = d.transaction(loja, modo), r = f(t.objectStore(loja)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

export const Guarda = {
  projetos: () => faz('projetos', 'readonly', s => s.getAll()),
  abrir: id => faz('projetos', 'readonly', s => s.get(id)),
  salvar: (p, extra = {}) => faz('projetos', 'readwrite', s => s.put({ id: p.id, p, ...extra })),
  apagar: id => faz('projetos', 'readwrite', s => s.delete(id)),
  personagens: () => faz('personagens', 'readonly', s => s.getAll()),
  personagem: id => faz('personagens', 'readonly', s => s.get(id)),
  salvarPersonagem: r => faz('personagens', 'readwrite', s => s.put(r)),
  apagarPersonagem: id => faz('personagens', 'readwrite', s => s.delete(id)),
  porArquivo: (nome, blob) => faz('arquivos', 'readwrite', s => s.put(blob, nome)),
  arquivo: nome => faz('arquivos', 'readonly', s => s.get(nome)),
  // poses montadas no camarim de testes e salvas pela pessoa: { idDaPose: pose }
  minhasPoses: async id => (await faz('arquivos', 'readonly', s => s.get('poses:' + id))) || {},
  salvarMinhas: (id, o) => faz('arquivos', 'readwrite', s => s.put(o, 'poses:' + id)),
  // padrões do personagem escolhidos pelo ADM no Camarim (nome, cor da legenda, pose de descanso); null apaga
  padroes: id => faz('arquivos', 'readonly', s => s.get('padroes:' + id)),
  salvarPadroes: (id, o) => faz('arquivos', 'readwrite', s => o ? s.put(o, 'padroes:' + id) : s.delete('padroes:' + id)),
  // personagens oficiais que o ADM tirou da lista do Camarim neste computador
  escondidos: async () => (await faz('arquivos', 'readonly', s => s.get('escondidos'))) || [],
  salvarEscondidos: l => faz('arquivos', 'readwrite', s => s.put(l, 'escondidos')),
};

/** Nome pelo conteúdo: arquivo igual nunca é guardado duas vezes. */
export async function nomePeloConteudo(blob, fim) {
  const h = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('') + fim;
}
