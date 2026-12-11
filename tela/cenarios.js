// ABA CENÁRIOS: conversa com a ponte (ponte/ponte.mjs) e mostra o que o Blender está fazendo.
// Sem ponte, guia a pessoa: copiar um comando, colar no Win+R, voltar. Sem Blender, mostra onde baixar.
// Por que um comando e não um .zip: o Controle de Aplicativo Inteligente do Windows bloqueia .bat baixado pelo navegador (sem "executar assim mesmo").
import { ic, BLENDER } from './icones.js';
import { menu } from './menu.js';
const PONTE = 'http://127.0.0.1:8936', ATIVOS = ['abrindo', 'rodando', 'pausando'], VERSAO_PONTE = 3;
export const COMANDO = 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://problemsbloxcreate-lab.github.io/aurora/ponte/instalar.ps1 | iex"';
export const nomeBlender = b => `Blender ${b.versao} · ${b.origem}`;
export const tempo = s => { if (s == null) return ''; s = Math.max(1, Math.ceil(s)); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min`; };
export function frase(r) {
  if (!r) return '';
  return { abrindo: 'Abrindo o cenário no Blender', rodando: r.atual == null ? 'Preparando' : `Renderizando o quadro ${Math.min(r.prontos + 1, r.total)} de ${r.total}`, pausando: 'Terminando este quadro para pausar', pausado: `Pausado · ${r.prontos} de ${r.total} quadros`, pronto: `Pronto · ${r.total} quadros`, cancelado: `Cancelado · ${r.prontos} de ${r.total} quadros`, erro: r.erro }[r.estado] || '';
}
/** Quantos quadros saem com estas escolhas; null = escolha impossível. */
export const quantos = (a, b, passo = 1) => Number.isInteger(a) && Number.isInteger(b) && a <= b ? Math.floor((b - a) / passo) + 1 : null;
export function ligarCenarios({ $, el, aviso, tenta, janela, fecha }) {
  let religa = 0, d = null, sel = null, quer = null, fonte = null, ligada = null, imgDe = '', ultimo = ''; const escolhas = {}, imagens = new Map();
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
  /** Copia o comando que instala (ou atualiza) e liga a ponte. */
  async function copiaComando() { try { await navigator.clipboard.writeText(COMANDO); aviso('Comando copiado. Agora: tecla Windows + R, Ctrl+V e Enter.'); } catch { aviso('Não consegui copiar: selecione o comando e copie com Ctrl+C.', true); } }
  const caixaComando = () => el('div', { className: 'pg-cmd' }, el('code', { textContent: COMANDO }), bt('Copiar', copiaComando, 'p'));
  const logo = () => { const s = el('span', { className: 'pg-ic' }); s.innerHTML = BLENDER; return s; };
  const passo = (n, tit, txt, ...x) => el('li', {}, el('span', { className: 'pg-n', textContent: n }), el('div', {}, el('b', { textContent: tit }), el('p', { textContent: txt }), ...x));
  const ajuda = itens => el('details', { className: 'pg-ajuda' }, el('summary', { textContent: 'Não funcionou?' }), el('ul', {}, ...itens.map(t => el('li', { textContent: t }))));
  /** Sem ponte: o passo a passo para baixar, ligar e voltar. Quando a ponte responder, a tela muda sozinha. */
  function guia(raiz) {
    raiz.replaceChildren(el('div', { className: 'pg' }, logo(), el('h1', { textContent: 'Ligue a ponte do Blender' }), el('p', { className: 'fraco', textContent: 'A ponte deixa este site usar o Blender do seu computador. Ela só atende este computador.' }),
      el('ol', { className: 'pg-passos' }, passo(1, 'Copie o comando', 'Ele instala a ponte e já liga. Serve também para atualizar ou consertar.', caixaComando()),
        passo(2, 'Aperte a tecla Windows + R, cole (Ctrl+V) e aperte Enter', 'Abre uma janela azul por alguns segundos. Na primeira vez ela baixa o Node oficial sozinha (uns 30 MB, uma vez só) e avisa quando terminar.'),
        passo(3, 'Volte aqui', 'A tela muda sozinha quando a ponte responder. Se o navegador pedir acesso à rede local, clique em Permitir.', bt('Já liguei: procurar de novo', () => abre(true)))),
      ajuda(['Já instalou antes e só desligou: dê 2 cliques em "Ligar a ponte", na pasta %LOCALAPPDATA%\\Ponte do Aurora (ou cole o comando de novo).', 'Cole o comando de novo: ele troca os arquivos, conserta e atualiza; os cenários continuam lá.',
        'Ligou e a tela não mudou: veja se o navegador não bloqueou o acesso à rede local (no cadeado, ao lado do endereço).', 'Deu erro ao ligar: o motivo fica em saida\\ponte\\ponte.log, dentro da pasta da ponte.'])));
  }
  /** Ponte ligada, mas sem Blender neste computador. */
  function semBlender(raiz) {
    raiz.replaceChildren(el('div', { className: 'pg' }, logo(), el('h1', { textContent: 'Não achei o Blender' }), el('p', { className: 'fraco', textContent: 'A ponte está ligada, mas não encontrei o Blender neste computador.' }),
      ...[velha()].filter(Boolean), el('ol', { className: 'pg-passos' }, passo(1, 'Instale o Blender', 'É grátis: pelo site oficial ou pela Steam.', el('a', { className: 'bt p', href: 'https://www.blender.org/download/', target: '_blank', rel: 'noopener', textContent: 'Baixar o Blender' })),
        passo(2, 'Procure de novo', 'Depois de instalar, a ponte acha sozinha.', bt('Procurar de novo', () => pede('procurar'))),
        passo(3, 'Está em outra pasta?', 'Aponte onde fica o blender.exe.', bt('Escolher o local', () => pede('local')))), el('div', { className: 'lin' }, botaoPonte())));
  }
  const velha = () => (d.versao || 1) < VERSAO_PONTE ? el('div', { className: 'pg-velha', role: 'status' }, ic('baixar', 16), el('span', { textContent: 'Há uma ponte nova. Copie o comando e cole no Win+R (tecla Windows + R) para atualizar.' }), bt('Copiar o comando', copiaComando, 'p')) : null;
  const botaoPonte = () => el('button', { className: 'bt', onclick: e => { const r = e.currentTarget.getBoundingClientRect(); menu({ preventDefault() {}, stopPropagation() {}, clientX: r.left, clientY: r.bottom + 4 }, [
    { t: 'Ligar junto com o Windows', ic: d.comWindows ? 'check' : null, off: !d.podeIniciar, f: tenta(async () => { await pede('comWindows', { ligar: !d.comWindows }); aviso(d.comWindows ? 'A ponte não liga mais sozinha.' : 'A ponte vai ligar junto com o Windows.'); }) },
    { t: 'Copiar o comando de atualizar', ic: 'copiar', f: tenta(copiaComando) }, '-', { t: 'Desligar a ponte', ic: 'sair', perigo: true, f: tenta(() => pede('desligar')) }]); } }, ic('ajustes', 15), 'Ponte');
  function pinta() {
    api.aoMudar(); const raiz = $('#cen-ponte'); if (!raiz) return; // a parte da ponte mora dentro dos Palcos (tela/palcos.js)
    if (!ligada) { imgDe = ''; if (ligada === false) return guia(raiz); raiz.replaceChildren(el('div', { className: 'vem' }, el('b', { textContent: 'Procurando a ponte do Blender…' }))); return; }
    if (!d.blenders.length) { imgDe = ''; return semBlender(raiz); }
    if (!$('#cen-img')) raiz.replaceChildren(el('aside', { className: 'pn', id: 'cen-l', style: 'width:220px' }), el('div', { className: 'cp' }, el('div', { className: 'bar', id: 'cen-b' }), el('div', { className: 'pal' }, el('img', { id: 'cen-img', alt: 'Última imagem do cenário', hidden: true }), el('div', { className: 'vem', id: 'cen-vazio' }, el('b', { textContent: 'Nenhum cenário ainda' }), el('span', { textContent: 'Traga um arquivo do Blender (.blend) ou crie um cubo de teste.' })))), el('aside', { className: 'pn d', id: 'cen-d', style: 'width:290px' }));
    if (d.cenarios.some(x => x.id === quer)) { sel = quer; quer = null; }
    const c = d.cenarios.find(x => x.id === sel) || d.cenarios[0]; sel = c?.id; const usa = d.blenders.find(b => b.exe === d.usando), r = c?.render;
    const porc = r => r?.total ? Math.floor(100 * r.prontos / r.total) : 0, anda = x => ATIVOS.includes(x.render?.estado) ? porc(x.render) + '%' : x.aberto ? 'Aberto' : d.lendo === x.id ? 'Lendo' : '';
    let pendente; const foco = document.activeElement?.closest?.('#s-cenarios') ? document.activeElement.textContent : null;
    const ativoEl = document.activeElement, campo = ativoEl?.closest?.('#cen-d') && ativoEl.id ? ativoEl.id : null;
    if (campo && d.cenarios.length) { pendente = true; } else pendente = false;
    $('#cen-l').replaceChildren(el('h3', { textContent: 'Cenários' }), ...d.cenarios.map(x => el('button', { className: 'it' + (x === c ? ' on' : ''), onclick: () => { sel = x.id; pinta(); } }, el('span', { textContent: x.nome }), el('small', { textContent: anda(x) }))), bt(d.trazendo ? 'Trazendo o cenário…' : 'Trazer cenário', () => comBlender('trazer', {}, r => { if (r.id) { quer = r.id; pinta(); } }), 'p largo', d.trazendo), bt(d.criando ? 'Criando o cubo…' : 'Criar cubo de teste', () => comBlender('cubo'), 'largo', d.criando));
    $('#cen-b').replaceChildren(...[el('b', { textContent: c?.nome || '' }), el('div', { className: 'esp' }), velha(), bt(usa ? nomeBlender(usa) : 'Escolher o Blender', async () => escolhe()), botaoPonte()].filter(Boolean));
    $('#cen-vazio').hidden = !!c;
    const ocupado = d.janela ? 'A janela do Windows para escolher o arquivo está aberta. Se não aparecer, clique nela na barra de tarefas.' : d.criando ? 'Criando o cubo de teste no Blender…' : '';
    let oc = $('#cen-ocupado'); if (!oc) { oc = el('div', { className: 'pg-velha', id: 'cen-ocupado', role: 'status' }); $('#cen-b').after(oc); } oc.hidden = !ocupado; oc.textContent = ocupado;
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
    if (denovo) { fonte?.close(); fonte = null; ligada = null; } if (fonte) return pinta(); pinta(); fonte = new EventSource(PONTE + '/eventos'); setTimeout(() => { if (ligada == null) { ligada = false; pinta(); } }, 5000);
    fonte.onmessage = e => { if (ligada && e.data === ultimo) return; ultimo = e.data; d = JSON.parse(e.data); ligada = true; pinta(); };
    // Quando a ponte cai ou ainda não ligou, o Chrome FECHA o EventSource de vez (não religa sozinho): tenta de novo a cada 2 s
    fonte.onerror = () => { if (ligada !== false) { ligada = false; pinta(); } if (fonte?.readyState === 2) { fonte = null; clearTimeout(religa); religa = setTimeout(() => { if (!fonte) abre(); }, 2000); } };
  }
  const api = { abre, pinta, guia, frase, aoMudar: () => {}, get ligada() { return ligada; }, get dados() { return d; }, escolhe(id) { quer = id; },
    mini: async c => c.mini ? imagem(`/mini/${c.id}?${c.infoEm}`) : c.render?.ultimo != null ? imagem(`/quadro/${c.render.id}/${c.render.ultimo}`) : '' };
  return api;
}
