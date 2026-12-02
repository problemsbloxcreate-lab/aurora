// GUARDA LOCAL (IndexedDB): projetos e sons só neste computador. A nuvem (etapa 3) troca este arquivo, sem mexer no resto.
const abre = () => new Promise((ok, no) => {
  const r = indexedDB.open('pngtuber-novo', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('projetos', { keyPath: 'id' }); r.result.createObjectStore('arquivos'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
let db;
const faz = async (loja, modo, f) => { db ??= await abre(); return new Promise((ok, no) => { const t = db.transaction(loja, modo), r = f(t.objectStore(loja)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); };

export const Guarda = {
  projetos: () => faz('projetos', 'readonly', s => s.getAll()),
  abrir: id => faz('projetos', 'readonly', s => s.get(id)),
  salvar: (p, extra = {}) => faz('projetos', 'readwrite', s => s.put({ id: p.id, p, ...extra })),
  apagar: id => faz('projetos', 'readwrite', s => s.delete(id)),
  porArquivo: (nome, blob) => faz('arquivos', 'readwrite', s => s.put(blob, nome)),
  arquivo: nome => faz('arquivos', 'readonly', s => s.get(nome)),
};

/** Nome pelo conteúdo: arquivo igual nunca é guardado duas vezes. */
export async function nomePeloConteudo(blob, fim) {
  const h = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('') + fim;
}
