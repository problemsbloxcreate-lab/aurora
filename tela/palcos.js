// PALCOS: explorar cenários 2D e 3D, com ou sem a ponte do Blender.
// Sem ponte: um aviso no topo (e, na primeira vez, a janela para ligar, que dá para fechar); dá para ver e andar nos palcos da equipe.
// Da equipe: /animador/cenarios (biblioteca.json = 2D em camadas; 3d/lista.json = 3D em .glb), com o login do Estúdio.
// Do Blender: os cenários que a ponte trouxe (tela/cenarios.js mostra o render deles).
const CASA = '/animador/cenarios/';
const pega = async u => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw Object.assign(Error('sem acesso'), { status: r.status }); return r; };

import { Nuvem } from './nuvem.js';
import { menu } from './menu.js';
export function ligarPalcos({ $, el, ic, aviso, tenta, janela, fecha, Cen, Guarda }) {
  let editor = null, vista = { tipo: 'lista' }, filtro = 'todos', casa = null, erroCasa = '', parar3d = null;
  const raiz = () => $('#s-cenarios');
  async function carregaCasa() {
    if (casa) return casa; erroCasa = '';
    const [a, b] = await Promise.allSettled([pega(CASA + 'biblioteca.json').then(r => r.json()), pega(CASA + '3d/lista.json').then(r => r.json())]);
    if (a.status === 'rejected' && b.status === 'rejected') { erroCasa = 'Entre com a conta do Estúdio para ver os palcos da equipe.'; return casa = { d2: [], d3: [] }; }
    return casa = { d2: (a.value?.cenarios || []).map(x => ({ ...x, tipo: '2d', mini: CASA + x.id + '/' + (x.miniatura || 'miniatura.jpg') })), d3: (b.value?.cenarios || []).map(x => ({ ...x, tipo: '3d', mini: CASA + '3d/' + x.id + '.jpg?v=' + (x.v || 1) })) };
  }
  // ---------- a janela da ponte (na primeira vez sozinha; depois pelo aviso) ----------
  function janelaPonte() {
    const corpo = el('div', { className: 'pc-guia' }); Cen.guia(corpo);
    const d = janela('', [corpo], []); d.classList.add('larga', 'ponte'); d.querySelector('h2')?.remove(); d.querySelector('.pe')?.remove();
    d.prepend(el('button', { className: 'x', title: 'Fechar', ariaLabel: 'Fechar', onclick: fecha }, ic('x', 14)));
    d.onclick = e => { if (e.target === d) fecha(); }; // clicar fora fecha
    localStorage.setItem('aurora-palcos-ponte', '1');
  }
  // ---------- topo: o aviso enquanto a ponte estiver desligada ----------
  function aviso_() { // o aviso grande saiu do topo (dona, 11/12/2026): a ponte aparece só na seção "No seu Blender"
    return null;
    return el('div', { className: 'pc-aviso', role: 'status' }, ic('alerta', 16), el('span', {}, el('b', { textContent: 'A ponte do Blender está desligada. ' }), 'Dá para explorar os palcos; para trazer cenários do Blender e renderizar, conecte a ponte.'), el('button', { className: 'bt p', textContent: 'Conectar', onclick: janelaPonte }));
  }
  // NUVEM dos palcos: só as mudanças (posição, giro, tamanho, escondido) vão para palcos/<2d|3d>-<id>/ na nuvem da equipe
  const idNuvem = x => (x.tipo === '3d' ? '3d-' : '2d-') + x.id;
  const nuvemDe = x => { const id = idNuvem(x); return { esta: () => Nuvem.esta('palcos', id), baixa: async () => (await Nuvem.baixaPalco(id))?.d || null, manda: d => Nuvem.mandaPalco(id, { ...d, nome: x.nome }) }; };
  // ---------- lista ----------
  const cartao = (x, abre, sub) => { const th = el('span', { className: 'th' }); if (x.mini) { th.style.setProperty('--mini', `url("${x.mini}")`); th.classList.add('tem'); }
    th.append(el('em', { className: 'pc-tipo', textContent: x.tipo === '3d' || x.tipo === 'blender' ? '3D' : '2D' }));
    const cd = el('div', { className: 'cd' }, el('button', { className: 'abre', onclick: abre, title: 'Abrir ' + x.nome }, th, el('div', { className: 'in' }, el('b', { textContent: x.nome }), el('p', { className: 'meta', textContent: sub }))));
    if (x.tipo === '2d' || x.tipo === '3d') { // mudanças deste palco: na nuvem (selo azul) ou só aqui (o botão da nuvem manda; o botão direito também)
      const id = idNuvem(x), chave = (x.tipo === '3d' ? 'palco3d:' : 'palco2d:') + x.id;
      const manda = tenta(async () => { const d = await Guarda.arquivo(chave); if (!d) return; try { await Nuvem.mandaPalco(id, { ...d, nome: x.nome }); aviso('As mudanças de "' + x.nome + '" estão na nuvem.'); lista(); } catch (e) { aviso(e.tipo === 'login' || e.status === 401 ? 'Entre com a sua conta do Estúdio para usar a nuvem.' : 'Nuvem: ' + e.message, true); } });
      if (Nuvem.esta('palcos', id)) { th.append(el('span', { className: 'onde nuvem', title: 'As mudanças deste palco estão na nuvem da equipe' }, ic('nuvem', 13))); cd.oncontextmenu = e => menu(e, [{ t: 'Abrir', ic: 'abrir', f: abre }]); }
      else Guarda.arquivo(chave).then(d => { if (!d || !Object.keys(d.camadas || d.objs || {}).length || !cd.isConnected) return; th.append(el('span', { className: 'onde local', title: 'Mudado só neste computador' }, ic('pc', 13)));
        cd.append(el('button', { className: 'sobe', title: 'Salvar na nuvem', ariaLabel: 'Salvar ' + x.nome + ' na nuvem', onclick: e => { e.stopPropagation(); manda(); } }, ic('nuvem', 15)));
        cd.oncontextmenu = e => menu(e, [{ t: 'Abrir', ic: 'abrir', f: abre }, { t: 'Salvar na nuvem', ic: 'nuvem', f: manda }]); }).catch(() => { });
    }
    return cd;
  };
  async function lista() {
    const r = raiz(), c = await carregaCasa(); if (vista.tipo !== 'lista') return;
    const bl = Cen.ligada ? (Cen.dados?.cenarios || []) : [];
    const blCards = await Promise.all(bl.map(async x => cartao({ nome: x.nome, tipo: 'blender', mini: await Cen.mini(x).catch(() => '') }, () => { vista = { tipo: 'blender' }; Cen.escolhe(x.id); pinta(); }, 'No seu Blender' + (x.render?.estado ? ' · ' + Cen.frase(x.render) : ''))));
    const sec = (t, n, ...f) => [el('h2', { className: 'sec' }, t, n != null ? el('span', { className: 'dica', textContent: '· ' + n }) : null, el('div', { className: 'esp' }), ...f)];
    const grade = l => el('div', { className: 'gr' }, ...l), fraco = t => el('p', { className: 'fraco', textContent: t });
    const ver = t => filtro === 'todos' || filtro === t;
    const corpo = [el('div', { className: 'lb-topo' }, el('h1', { textContent: 'Palcos' }), el('div', { className: 'esp' }), el('nav', { className: 'seg', ariaLabel: 'Tipo de palco' }, ...[['todos', 'Todos'], ['3d', '3D'], ['2d', '2D']].map(([v, t]) => el('button', { className: filtro === v ? 'on' : '', textContent: t, onclick: () => { filtro = v; pinta(); } }))))];
    if (ver('3d')) corpo.push(...sec('No seu Blender', Cen.ligada ? bl.length : null, Cen.ligada ? el('button', { className: 'lk', onclick: () => { vista = { tipo: 'blender' }; pinta(); } }, ic('mais', 13), 'Trazer do Blender') : el('button', { className: 'lk', onclick: janelaPonte }, ic('pc', 13), 'Conectar a ponte')),
      Cen.ligada ? (bl.length ? grade(blCards) : fraco('Nenhum cenário do Blender ainda. Use "Trazer do Blender".')) : fraco('A ponte do Blender está desligada. Conecte para ver e renderizar os seus cenários do Blender; os palcos da equipe funcionam sem ela.'));
    if (ver('3d')) corpo.push(...sec('3D da equipe', c.d3.length), c.d3.length ? grade(c.d3.map(x => cartao(x, () => { vista = { tipo: '3d', x }; pinta(); }, 'Andar e mexer'))) : fraco(erroCasa || 'Nenhum palco 3D ainda.'));
    if (ver('2d')) corpo.push(...sec('2D da equipe', c.d2.length), c.d2.length ? grade(c.d2.map(x => cartao(x, () => { vista = { tipo: '2d', x }; pinta(); }, (x.tags || []).slice(0, 3).join(' · ') || 'Em camadas'))) : fraco(erroCasa || 'Nenhum palco 2D ainda.'));
    r.querySelector('.pc-corpo').replaceChildren(el('div', { className: 'pc-lista' }, ...corpo));
  }
  // ---------- barra de cima de um palco aberto ----------
  const volta = () => { if (!editor?.mudou) { vista = { tipo: 'lista' }; return pinta(); } janela('Salvar as mudanças deste palco?', [el('p', { textContent: 'Elas ficam guardadas neste computador.' })], [el('button', { className: 'bt', textContent: 'Cancelar', onclick: fecha }), el('button', { className: 'bt', textContent: 'Não salvar', onclick: () => { fecha(); vista = { tipo: 'lista' }; pinta(); } }), el('button', { className: 'bt p', textContent: 'Salvar', onclick: tenta(async () => { await editor.salva(); fecha(); vista = { tipo: 'lista' }; pinta(); }) })]); };
  const barra = (x, dica) => el('div', { className: 'pc-bar' }, el('button', { className: 'bt', onclick: volta }, ic('seta_dir', 14), 'Palcos'), el('b', { textContent: x.nome }), el('em', { className: 'pc-tipo', textContent: x.tipo === '3d' ? '3D' : '2D' }), el('div', { className: 'esp' }), el('span', { className: 'fraco', textContent: dica }));
  // ---------- 2D: o editor de camadas (tela/palco2d.js) só carrega quando alguém abre um palco 2D ----------
  async function ver2d(x) {
    const caixa = el('div', { className: 'pc-palco b3' }, el('div', { className: 'vem pc-carrega' }, el('b', { textContent: 'Abrindo o palco 2D…' })));
    raiz().querySelector('.pc-corpo').replaceChildren(barra(x, ''), caixa);
    const { abrePalco2d } = await import('./palco2d.js');
    const ed = await abrePalco2d({ el, aviso, tenta, Guarda, caixa, x, nuvem: nuvemDe(x), base: CASA + x.id + '/', aoSujar: m => raiz().querySelector('.pc-bar')?.classList.toggle('sujo', m) });
    if (vista.x !== x) return ed.parar(); editor = ed; parar3d = () => { ed.parar(); editor = null; };
  }
  // ---------- 3D: o .glb no navegador (three.js); arrastar olha em volta, W A S D anda, Q e E sobem e descem ----------
  let T = null;
  async function three() {
    if (T) return T; const B = new URL('./vendor/three/', import.meta.url).href;
    const [three, { GLTFLoader }, { DRACOLoader }] = await Promise.all([import(B + 'three.module.min.js'), import(B + 'GLTFLoader.js'), import(B + 'DRACOLoader.js')]);
    const dr = new DRACOLoader(); dr.setDecoderPath(B + 'draco/'); const gl = new GLTFLoader(); gl.setDRACOLoader(dr); return T = { three, gl };
  }
  // o editor 3D (tela/palco3d.js) e a three.js só carregam quando alguém abre um palco 3D: o resto do Aurora fica leve
  async function ver3d(x) {
    const caixa = el('div', { className: 'pc-palco b3' }, el('div', { className: 'vem pc-carrega' }, el('b', { textContent: 'Abrindo o palco 3D…' }), el('progress')));
    raiz().querySelector('.pc-corpo').replaceChildren(barra(x, ''), caixa);
    const { abrePalco3d } = await import('./palco3d.js');
    const ed = await abrePalco3d({ el, aviso, tenta, Guarda, caixa, x, nuvem: nuvemDe(x), url: CASA + '3d/' + x.arquivo + '?v=' + (x.v || 1), carrega: three, aoSujar: m => raiz().querySelector('.pc-bar')?.classList.toggle('sujo', m) });
    if (vista.x !== x) return ed.parar(); editor = ed; parar3d = () => { ed.parar(); editor = null; };
  }
  // ---------- pintar ----------
  function pinta() {
    const r = raiz(); parar3d?.(); parar3d = null;
    if (!r.querySelector('.pc')) r.replaceChildren(el('div', { className: 'pc' }, el('div', { className: 'pc-topo' }), el('div', { className: 'pc-corpo' })));
    r.querySelector('.pc-topo').replaceChildren(...[aviso_()].filter(Boolean));
    if (vista.tipo === 'blender') { r.querySelector('.pc-corpo').replaceChildren(el('div', { className: 'pc-bar' }, el('button', { className: 'bt', onclick: () => { vista = { tipo: 'lista' }; pinta(); } }, ic('seta_dir', 14), 'Palcos'), el('b', { textContent: 'No seu Blender' })), el('div', { className: 'pc-ponte', id: 'cen-ponte' })); return Cen.pinta(); }
    if (vista.tipo === '2d') return tenta(() => ver2d(vista.x))();
    if (vista.tipo === '3d') return tenta(() => ver3d(vista.x))();
    tenta(lista)();
  }
  // a ponte mudou (ligou, desligou, cenário novo): o aviso e a lista se ajustam; o palco aberto continua
  let antes = null; Cen.aoMudar = () => { const l = Cen.ligada; if (l === antes && vista.tipo !== 'lista') return; const mudou = l !== antes; antes = l;
    if (l && mudou && $('#janela').open && $('#janela').classList.contains('ponte')) { fecha(); aviso('Ponte do Blender ligada.'); }
    if (vista.tipo === 'blender' && !l) { vista = { tipo: 'lista' }; }
    if (vista.tipo === 'lista') { raiz().querySelector('.pc-topo')?.replaceChildren(...[aviso_()].filter(Boolean)); if (mudou || l) tenta(lista)(); } else raiz().querySelector('.pc-topo')?.replaceChildren(...[aviso_()].filter(Boolean)); };
  function abre() {
    pinta(); Cen.abre();
    if (!localStorage.getItem('aurora-palcos-ponte')) { const espera = n => { if (Cen.ligada) return localStorage.setItem('aurora-palcos-ponte', '1'); if (Cen.ligada === false) return janelaPonte(); if (n < 30) setTimeout(() => espera(n + 1), 200); }; espera(0); }
  }
  function sai() { parar3d?.(); parar3d = null; if (vista.tipo !== 'blender') vista = { tipo: 'lista' }; }
  return { abre, sai };
}
