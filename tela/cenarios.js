// ABA CENÁRIOS: conversa com a ponte (ponte/ponte.mjs) e mostra o que o Blender está fazendo.
const PONTE = 'http://127.0.0.1:8936', ATIVOS = ['abrindo', 'rodando', 'pausando'];
export const nomeBlender = b => `Blender ${b.versao} · ${b.origem}`;
export const tempo = s => { if (s == null) return ''; s = Math.max(1, Math.ceil(s)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`; };
export function frase(r) {
  if (!r) return '';
  return { abrindo: 'Abrindo o cenário no Blender', rodando: r.atual == null ? 'Preparando' : `Renderizando o quadro ${Math.min(r.prontos + 1, r.total)} de ${r.total}`, pausando: 'Terminando este quadro para pausar', pausado: `Pausado · ${r.prontos} de ${r.total} quadros`, pronto: `Pronto · ${r.total} quadros`, cancelado: `Cancelado · ${r.prontos} de ${r.total} quadros`, erro: r.erro }[r.estado] || '';
}
/** Quantos quadros saem com estas escolhas; null = escolha impossível. */
export const quantos = (a, b, passo = 1) => Number.isInteger(a) && Number.isInteger(b) && a <= b ? Math.floor((b - a) / passo) + 1 : null;
export function ligarCenarios({ $, el, aviso, tenta, janela, fecha }) {
  let d = null, sel = null, quer = null, fonte = null, ligada = null, imgDe = '', ultimo = ''; const escolhas = {}, imagens = new Map();
  async function pede(acao, corpo = {}) {
    let r; try { r = await fetch(`${PONTE}/fazer/${acao}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) }); } catch { throw Error('A ponte do Blender está desligada.'); }
    const x = await r.json(); if (!r.ok) throw Object.assign(Error(x.erro || 'Algo deu errado.'), x); return x;
  }
  const bt = (texto, f, cl = '', off = false) => el('button', { className: 'bt ' + cl, textContent: texto, disabled: off, onclick: async e => { const b = e.currentTarget; b.disabled = true; try { await tenta(f)(); } finally { b.disabled = false; } } });
  /** Faz a ação; se faltar escolher o Blender, pergunta e depois continua sozinho. */
  async function comBlender(acao, corpo, depois = () => {}) { const vai = async () => depois(await pede(acao, corpo)); try { await vai(); } catch (e) { if (!e.escolher) throw e; escolhe(vai); } }
  function escolhe(depois) {
    const usa = async f => { const r = await f(); if (r?.cancelado) return; fecha(); if (depois) await depois(); };
    const lista = d.blenders.map(b => el('button', { className: 'it bl' + (b.exe === d.usando ? ' on' : ''), title: b.exe, onclick: tenta(() => usa(() => pede('escolher', { exe: b.exe }))) }, el('span', { textContent: nomeBlender(b) }), el('small', { textContent: b.exe === d.usando ? 'Em uso' : '' })));
    const corpo = lista.length ? [el('div', { className: 'pilha' }, ...lista)] : [el('p', { textContent: 'Não achei o Blender neste computador.' }), el('a', { href: 'https://www.blender.org/download/', target: '_blank', rel: 'noopener', textContent: 'Baixar no site oficial do Blender' })];
    const botoes = [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), bt('Escolher o local', () => usa(() => pede('local')), lista.length ? '' : 'p')];
    if (!lista.length) botoes.splice(1, 0, bt('Procurar de novo', async () => { await pede('procurar'); await new Promise(r => setTimeout(r, 200)); fecha(); escolhe(depois); }));
    janela(lista.length ? 'Qual Blender usar?' : 'Onde fica o Blender?', corpo, botoes);
  }
  async function imagem(url) {
    if (!imagens.has(url)) { if (imagens.size > 30) { const k = imagens.keys().next().value; URL.revokeObjectURL(imagens.get(k)); imagens.delete(k); } const r = await fetch(PONTE + url); if (!r.ok) return null; imagens.set(url, URL.createObjectURL(await r.blob())); }
    return imagens.get(url);
  }
  async function mostra(c) {
    const r = c?.render, nova = c?.mini && (r?.ultimo == null || c.infoEm > r.em && !ATIVOS.includes(r.estado)), url = !c ? '' : nova ? `/mini/${c.id}?${c.infoEm}` : r?.ultimo != null ? `/quadro/${r.id}/${r.ultimo}` : ''; if (url === imgDe) return; imgDe = url; const i = $('#cen-img');
    if (!url) { i.hidden = true; return; } try { const s = await imagem(url); if (imgDe === url) { i.hidden = !s; if (s) i.src = s; } } catch {}
  }
  function pinta() {
    const raiz = $('#s-cenarios');
    if (!ligada) { imgDe = ''; raiz.replaceChildren(el('div', { className: 'vem' }, el('b', { textContent: ligada === null ? 'Procurando o Blender' : 'A ponte do Blender está desligada' }), ...(ligada === null ? [] : [bt('Tentar de novo', () => abre(true), 'p')]))); return; }
    if (!$('#cen-img')) raiz.replaceChildren(el('aside', { className: 'pn', id: 'cen-l', style: 'width:220px' }), el('div', { className: 'cp' }, el('div', { className: 'bar', id: 'cen-b' }), el('div', { className: 'pal' }, el('img', { id: 'cen-img', alt: 'Última imagem do cenário', hidden: true }))), el('aside', { className: 'pn d', id: 'cen-d', style: 'width:290px' }));
    if (d.cenarios.some(x => x.id === quer)) { sel = quer; quer = null; }
    const c = d.cenarios.find(x => x.id === sel) || d.cenarios[0]; sel = c?.id; const usa = d.blenders.find(b => b.exe === d.usando), r = c?.render;
    const porc = r => r?.total ? Math.floor(100 * r.prontos / r.total) : 0, anda = x => ATIVOS.includes(x.render?.estado) ? porc(x.render) + '%' : x.aberto ? 'Aberto' : d.lendo === x.id ? 'Lendo' : '';
    let pendente; const foco = document.activeElement?.closest?.('#s-cenarios') ? document.activeElement.textContent : null;
    const ativoEl = document.activeElement, campo = ativoEl?.closest?.('#cen-d') && ativoEl.id ? ativoEl.id : null;
    if (campo && d.cenarios.length) { pendente = true; } else pendente = false;
    $('#cen-l').replaceChildren(el('h3', { textContent: 'Cenários' }), ...d.cenarios.map(x => el('button', { className: 'it' + (x === c ? ' on' : ''), onclick: () => { sel = x.id; pinta(); } }, el('span', { textContent: x.nome }), el('small', { textContent: anda(x) }))), bt(d.trazendo ? 'Trazendo o cenário…' : 'Trazer cenário', () => comBlender('trazer', {}, r => { if (r.id) { quer = r.id; pinta(); } }), 'p largo', d.trazendo), bt(d.criando ? 'Criando o cubo…' : 'Criar cubo de teste', () => comBlender('cubo'), 'largo', d.criando));
    $('#cen-b').replaceChildren(el('b', { textContent: c?.nome || '' }), el('div', { className: 'esp' }), bt(usa ? nomeBlender(usa) : 'Escolher o Blender', async () => escolhe()));
    mostra(c); if (!c) return $('#cen-d').replaceChildren(); if (pendente) return; // não troca o campo enquanto a pessoa escreve
    const ativo = ATIVOS.includes(r?.estado), outro = d.cenarios.some(x => x !== c && ATIVOS.includes(x.render?.estado)), p = [el('h3', { textContent: 'Render' })], bs = [];
    const inf = c.info, e = escolhas[c.id] ??= {}, ini = e.inicio ?? inf?.inicio, ult = e.fim ?? inf?.fim, n = inf ? quantos(ini, ult, inf.passo) : 1;
    if (r) p.push(el('div', { className: 'est' + (r.estado === 'erro' ? ' erro' : ''), role: 'status', textContent: frase(r) }), r.estado === 'abrindo' && !r.total ? el('progress') : el('progress', { max: 100, value: porc(r) }), el('div', { className: 'li' }, porc(r) + '%', el('b', { textContent: r.falta != null ? `Faltam cerca de ${tempo(r.falta)}` : '' })));
    if (ativo) bs.push(bt('Pausar', () => pede('pausar', { render: r.id }), '', r.estado === 'pausando'));
    if (r?.estado === 'pausado' || r?.estado === 'erro') bs.push(bt(r.estado === 'erro' ? 'Tentar de novo' : 'Continuar', () => comBlender('continuar', { render: r.id }), 'p', outro));
    if (ativo || bs.length) bs.push(bt('Cancelar', async () => janela('Cancelar este render?', [el('p', { textContent: 'Os quadros prontos ficam na pasta.' })], [el('button', { className: 'bt', textContent: 'Voltar', onclick: fecha }), bt('Cancelar o render', async () => { fecha(); await pede('cancelar', { render: r.id }); }, 'perigo')]), 'perigo'));
    else bs.push(bt(r ? 'Renderizar de novo' : 'Renderizar', () => comBlender('renderizar', { id: c.id, opcoes: inf ? { camera: e.camera || null, inicio: e.inicio ?? inf.inicio, fim: e.fim ?? inf.fim } : {} }), 'p', outro || !inf || !n || !inf.cameras.length));
    const total = el('div', { className: 'fraco', id: 'cen-n' }), conta = () => { const a = escolhas[c.id], q = quantos(a.inicio ?? inf.inicio, a.fim ?? inf.fim, inf.passo); total.textContent = q ? `${q} ${q === 1 ? 'quadro' : 'quadros'} · ${inf.largura}×${inf.altura}` : 'Confira os quadros'; for (const b of $('#cen-d').querySelectorAll('button')) if (b.textContent.startsWith('Renderizar')) b.disabled = !q || outro; };
    if (!ativo && !['pausado', 'erro'].includes(r?.estado)) {
      if (!inf) p.push(el('div', { className: 'fraco', textContent: c.infoEm === c.salvoEm && c.infoEm ? 'Este Blender não conseguiu ler o cenário.' : d.usando ? 'Lendo o cenário…' : 'Escolha o Blender para ler este cenário.' }));
      else {
        const num = (id, v, k) => el('input', { id, type: 'number', step: 1, className: 'campo', value: v, ariaLabel: k === 'inicio' ? 'Primeiro quadro' : 'Último quadro', oninput: x => { escolhas[c.id][k] = x.target.value === '' ? NaN : Number(x.target.value); conta(); }, onblur: x => { if (!x.relatedTarget?.closest?.('#cen-d')) setTimeout(pinta, 150); } });
        if (!inf.cameras.length) p.push(el('div', { className: 'est erro', textContent: 'Este cenário não tem câmera.' }));
        else {
          if (e.camera && !inf.cameras.includes(e.camera)) e.camera = '';
          const s = el('select', { id: 'cen-cam', className: 'campo', onchange: x => { escolhas[c.id].camera = x.target.value; } }, el('option', { value: '', textContent: inf.marcadores ? 'Trocas do arquivo' : `${inf.camera || inf.cameras[0]} (do arquivo)` }), ...inf.cameras.filter(x => inf.marcadores || x !== inf.camera).map(x => el('option', { value: x, textContent: x }))); s.value = e.camera || '';
          p.push(el('label', { className: 'cen-op' }, 'Câmera', s), el('div', { className: 'cen-op' }, 'Quadros', num('cen-a', ini, 'inicio'), 'até', num('cen-z', ult, 'fim')), total);
        }
        if (inf.faltam.length) p.push(el('div', { className: 'fraco', title: inf.faltam.join('\n'), textContent: inf.faltam.length === 1 ? `Falta 1 arquivo: ${inf.faltam[0]}` : `Faltam ${inf.faltam.length} arquivos usados neste cenário` }));
        queueMicrotask(() => inf.cameras.length && conta());
      }
    }
    p.push(el('div', { className: 'bts' }, ...bs)); if (outro) p.push(el('p', { className: 'fraco', textContent: 'Outro cenário está renderizando.' }));
    if (r?.prontos) p.push(bt('Abrir a pasta dos quadros', () => pede('pasta', { render: r.id }), 'largo'));
    p.push(el('h3', { textContent: 'Editar' }), el('div', { className: 'li' }, 'Salvo', el('b', { textContent: new Date(c.salvoEm).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) })));
    if (r && c.salvoEm > r.em) p.push(el('div', { className: 'fraco', textContent: 'Mudou depois do último render.' }));
    p.push(bt(c.aberto ? 'Aberto no Blender' : 'Abrir no Blender', () => comBlender('abrir', { id: c.id }), 'largo', c.aberto));
    $('#cen-d').replaceChildren(...p); if (foco && !campo) [...raiz.querySelectorAll('button')].find(b => b.textContent === foco)?.focus();
  }
  function abre(denovo) {
    if (denovo) { fonte?.close(); fonte = null; ligada = null; } if (fonte) return pinta(); pinta(); fonte = new EventSource(PONTE + '/eventos');
    fonte.onmessage = e => { if (ligada && e.data === ultimo) return; ultimo = e.data; d = JSON.parse(e.data); ligada = true; pinta(); };
    fonte.onerror = () => { if (ligada !== false) { ligada = false; pinta(); } }; // o navegador religa sozinho quando a ponte volta
  }
  return { abre };
}
