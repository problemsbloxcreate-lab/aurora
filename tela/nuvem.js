// NUVEM do Estúdio para o Aurora (decisão da dona, 11/12/2026): a mesma nuvem do Animador, com o login do Google do Estúdio.
//   Projetos em aurora/<id>/ (projeto.json, thumb.jpg e arq/<arquivo> com os sons, imagens e vídeos); palcos mudados em palcos/<id>/projeto.json.
//   Toda a equipe vê. Depois de ir uma vez, cada salvar vai sozinho (e fica a cópia neste computador). Tira da nuvem quem mandou ou um ADM.
//   Se outra pessoa salvou uma versão mais nova, não grava por cima: avisa e deixa a pessoa escolher.
const SRV = 'https://turma-ia.problemsraiz.workers.dev', MARCA = 'aurora-nuvem';
const marcas = () => { try { return JSON.parse(localStorage.getItem(MARCA)) || {}; } catch { return {}; } };
const grava = o => { try { localStorage.setItem(MARCA, JSON.stringify(o)); } catch { } dispatchEvent(new Event('aurora-nuvem')); };

async function token() {
  const t = await (window.EstudioLogin?.token?.() ?? window.EstudioPausa?.token?.());
  if (!t) throw Object.assign(Error('Entre com a sua conta do Estúdio para usar a nuvem.'), { tipo: 'login' });
  return /^Bearer /.test(t) ? t : 'Bearer ' + t;
}
async function pede(caminho, o = {}) {
  const r = await fetch(SRV + caminho, { ...o, headers: { authorization: await token(), ...(o.headers || {}) } });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw Object.assign(Error(j.error?.message || 'A nuvem respondeu ' + r.status), { status: r.status, tipo: j.error?.type }); }
  return r;
}
const arquivo = (ba, k, corpo, extra = '') => pede(`/${ba}/arquivo?k=${encodeURIComponent(k)}${extra}`, corpo ? { method: 'POST', body: corpo, ...(typeof corpo === 'string' ? { headers: { 'content-type': 'application/json' } } : {}) } : {});
const chaves = async (ba, id) => (await (await pede(`/${ba}?id=${encodeURIComponent(id)}`)).json()).itens || [];
// quem mandou: o servidor guarda sozinho pelo login (e a lista devolve só um código, nunca o e-mail)
const dataUrlBlob = async u => (await fetch(u)).blob();
const hashDe = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');

export const Nuvem = {
  // o que este computador sabe que está na nuvem: { aurora: { id: mod }, palcos: { id: mod } }
  esta: (ba, id) => !!marcas()[ba]?.[id],
  marca(ba, id, mod) { const o = marcas(); (o[ba] ||= {}); if (mod == null) delete o[ba][id]; else o[ba][id] = mod; grava(o); },
  async lista(ba) { return (await (await pede('/' + ba + '?novo=1')).json()).itens || []; },
  // versão da nuvem agora (0 = não está lá)
  async versao(ba, id) { return (await chaves(ba, id)).find(x => x.k === `${ba}/${id}/projeto.json`)?.mod || 0; },
  /** Manda um projeto: os arquivos que faltam, a miniatura e o projeto. forca = grava mesmo se alguém salvou uma mais nova. */
  //   pegaPers(id) = o personagem importado deste computador (null para os oficiais): vai junto, para a equipe abrir o projeto com ele
  async mandaProjeto(p, mini, pegaArquivo, { forca, andou, pegaPers } = {}) {
    const id = p.id, ks = await chaves('aurora', id), naNuvem = new Set(ks.map(x => x.k)), mod = ks.find(x => x.k === `aurora/${id}/projeto.json`)?.mod || 0, sei = marcas().aurora?.[id];
    if (!forca && mod && sei && mod > sei) throw Object.assign(Error('Alguém salvou uma versão mais nova deste projeto na nuvem.'), { tipo: 'conflito' });
    const usa = [...new Set([...(p.audios || []), ...(p.midia || [])].map(a => a.arquivo).filter(Boolean))], falta = usa.filter(n => !naNuvem.has(`aurora/${id}/arq/${n}`));
    let n = 0; for (const nome of falta) { const b = await pegaArquivo(nome); if (!b) continue; andou?.(`Enviando os arquivos… ${++n}/${falta.length}`); await arquivo('aurora', `aurora/${id}/arq/${nome}`, b); }
    // personagens importados: o desenho (pers-<id>.json) e as peças (pimg-<hash>.png); o PSD ou os PNGs originais ficam só em quem importou
    const extras = [];
    for (const pid of new Set((p.elenco || []).map(e => e.personagem))) { const reg = await pegaPers?.(pid); if (!reg?.imagens) continue;
      const mapa = {}; for (const [a, b] of Object.entries(reg.imagens)) { const nome = 'pimg-' + await hashDe(b) + '.png'; mapa[a] = nome; extras.push(nome); if (!naNuvem.has(`aurora/${id}/arq/${nome}`)) { andou?.('Enviando o personagem ' + (reg.nome || '') + '…'); await arquivo('aurora', `aurora/${id}/arq/${nome}`, b); } }
      const { imagens, arquivos, ...resto } = reg, nomeJ = 'pers-' + encodeURIComponent(pid) + '.json'; extras.push(nomeJ);
      await arquivo('aurora', `aurora/${id}/arq/${nomeJ}`, new Blob([JSON.stringify({ ...resto, imagens: mapa, daNuvem: true })], { type: 'application/json' })); }
    if (mini) await arquivo('aurora', `aurora/${id}/thumb.jpg`, await dataUrlBlob(mini)).catch(() => { });
    await arquivo('aurora', `aurora/${id}/projeto.json`, JSON.stringify(p), `&nome=${encodeURIComponent(p.nome || '')}`);
    // arquivos que o projeto não usa mais saem da nuvem
    const usaK = new Set([...usa, ...extras].map(x => `aurora/${id}/arq/${x}`)); for (const x of ks) if (/\/arq\//.test(x.k) && !usaK.has(x.k)) pede(`/aurora/arquivo?k=${encodeURIComponent(x.k)}`, { method: 'DELETE' }).catch(() => { });
    const novo = await this.versao('aurora', id); this.marca('aurora', id, novo || Date.now()); return novo;
  },
  /** Traz um projeto da nuvem: { p, mini } e grava os arquivos que faltam neste computador. */
  //   temPers/poePers: o personagem importado que veio junto entra neste computador (se ainda não tem)
  async baixaProjeto(id, temArquivo, poeArquivo, { temPers, poePers } = {}) {
    const ks = await chaves('aurora', id), mod = ks.find(x => x.k === `aurora/${id}/projeto.json`)?.mod || 0;
    const p = await (await arquivo('aurora', `aurora/${id}/projeto.json`)).json();
    for (const x of ks) { const nome = x.k.split('/arq/')[1]; if (!nome?.startsWith('pers-')) continue; const pid = decodeURIComponent(nome.slice(5, -5)); if (!poePers || await temPers(pid)) continue;
      const reg = await (await arquivo('aurora', x.k)).json(), imagens = {}; for (const [a, n] of Object.entries(reg.imagens || {})) imagens[a] = await (await arquivo('aurora', `aurora/${id}/arq/${n}`)).blob();
      await poePers({ ...reg, imagens, arquivos: [] }); }
    for (const x of ks) { if (!/\/arq\//.test(x.k)) continue; const nome = x.k.split('/arq/')[1]; if (/^(pers-|pimg-)/.test(nome) || await temArquivo(nome)) continue; await poeArquivo(nome, await (await arquivo('aurora', x.k)).blob()); }
    let mini = null; if (ks.some(x => x.k.endsWith('/thumb.jpg'))) { try { const b = await (await arquivo('aurora', `aurora/${id}/thumb.jpg`)).blob(); mini = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); } catch { } }
    this.marca('aurora', id, mod || Date.now()); return { p, mini };
  },
  // miniatura de um projeto da lista da nuvem (com o login, por isso vira um endereço blob:)
  async mini(id) { try { return URL.createObjectURL(await (await arquivo('aurora', `aurora/${id}/thumb.jpg`)).blob()); } catch { return null; } },
  /** Palco: só as mudanças (pequenas). */
  async mandaPalco(id, dados, { forca } = {}) { const mod = await this.versao('palcos', id), sei = marcas().palcos?.[id];
    if (!forca && mod && sei && mod > sei) throw Object.assign(Error('Alguém salvou uma versão mais nova deste palco na nuvem.'), { tipo: 'conflito' });
    await arquivo('palcos', `palcos/${id}/projeto.json`, JSON.stringify(dados), `&nome=${encodeURIComponent(dados.nome || id)}`);
    this.marca('palcos', id, await this.versao('palcos', id) || Date.now()); },
  async baixaPalco(id) { const mod = await this.versao('palcos', id); if (!mod) return null; const d = await (await arquivo('palcos', `palcos/${id}/projeto.json`)).json(); this.marca('palcos', id, mod); return { d, mod }; },
  async tira(ba, id) { await pede(`/${ba}/arquivo?k=${encodeURIComponent(`${ba}/${id}/`)}`, { method: 'DELETE' }); this.marca(ba, id, null); },
  ehLogin: e => e?.tipo === 'login' || e?.status === 401,
};
