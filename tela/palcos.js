// PALCOS: explorar cenários 2D e 3D, com ou sem a ponte do Blender.
// Sem ponte: um aviso no topo (e, na primeira vez, a janela para ligar, que dá para fechar); dá para ver e andar nos palcos da equipe.
// Da equipe: /animador/cenarios (biblioteca.json = 2D em camadas; 3d/lista.json = 3D em .glb), com o login do Estúdio.
// Do Blender: os cenários que a ponte trouxe (tela/cenarios.js mostra o render deles).
const CASA = '/animador/cenarios/';
const pega = async u => { const r = await fetch(u, { credentials: 'same-origin' }); if (!r.ok) throw Object.assign(Error('sem acesso'), { status: r.status }); return r; };

export function ligarPalcos({ $, el, ic, aviso, tenta, janela, fecha, Cen }) {
  let vista = { tipo: 'lista' }, filtro = 'todos', casa = null, erroCasa = '', parar3d = null;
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
  function aviso_() {
    if (Cen.ligada !== false) return null;
    return el('div', { className: 'pc-aviso', role: 'status' }, ic('alerta', 16), el('span', {}, el('b', { textContent: 'A ponte do Blender está desligada. ' }), 'Dá para explorar os palcos; para trazer cenários do Blender e renderizar, conecte a ponte.'), el('button', { className: 'bt p', textContent: 'Conectar', onclick: janelaPonte }));
  }
  // ---------- lista ----------
  const cartao = (x, abre, sub) => { const th = el('span', { className: 'th' }); if (x.mini) { th.style.setProperty('--mini', `url("${x.mini}")`); th.classList.add('tem'); }
    th.append(el('em', { className: 'pc-tipo', textContent: x.tipo === '3d' || x.tipo === 'blender' ? '3D' : '2D' }));
    return el('div', { className: 'cd' }, el('button', { className: 'abre', onclick: abre, title: 'Abrir ' + x.nome }, th, el('div', { className: 'in' }, el('b', { textContent: x.nome }), el('p', { className: 'meta', textContent: sub }))));
  };
  async function lista() {
    const r = raiz(), c = await carregaCasa(); if (vista.tipo !== 'lista') return;
    const bl = Cen.ligada ? (Cen.dados?.cenarios || []) : [];
    const blCards = await Promise.all(bl.map(async x => cartao({ nome: x.nome, tipo: 'blender', mini: await Cen.mini(x).catch(() => '') }, () => { vista = { tipo: 'blender' }; Cen.escolhe(x.id); pinta(); }, 'No seu Blender' + (x.render?.estado ? ' · ' + Cen.frase(x.render) : ''))));
    const sec = (t, n, ...f) => [el('h2', { className: 'sec' }, t, n != null ? el('span', { className: 'dica', textContent: '· ' + n }) : null, el('div', { className: 'esp' }), ...f)];
    const grade = l => el('div', { className: 'gr' }, ...l), fraco = t => el('p', { className: 'fraco', textContent: t });
    const ver = t => filtro === 'todos' || filtro === t;
    const corpo = [el('div', { className: 'lb-topo' }, el('h1', { textContent: 'Palcos' }), el('div', { className: 'esp' }), el('nav', { className: 'seg', ariaLabel: 'Tipo de palco' }, ...[['todos', 'Todos'], ['3d', '3D'], ['2d', '2D']].map(([v, t]) => el('button', { className: filtro === v ? 'on' : '', textContent: t, onclick: () => { filtro = v; pinta(); } }))))];
    if (ver('3d')) corpo.push(...sec('No seu Blender', Cen.ligada ? bl.length : null, Cen.ligada ? el('button', { className: 'lk', onclick: () => { vista = { tipo: 'blender' }; pinta(); } }, ic('mais', 13), 'Trazer do Blender') : null),
      Cen.ligada ? (bl.length ? grade(blCards) : fraco('Nenhum cenário do Blender ainda. Use "Trazer do Blender".')) : fraco('Conecte a ponte para ver e renderizar os seus cenários do Blender.'));
    if (ver('3d')) corpo.push(...sec('3D da equipe', c.d3.length), c.d3.length ? grade(c.d3.map(x => cartao(x, () => { vista = { tipo: '3d', x }; pinta(); }, 'Ande com W A S D'))) : fraco(erroCasa || 'Nenhum palco 3D ainda.'));
    if (ver('2d')) corpo.push(...sec('2D da equipe', c.d2.length), c.d2.length ? grade(c.d2.map(x => cartao(x, () => { vista = { tipo: '2d', x }; pinta(); }, (x.tags || []).slice(0, 3).join(' · ') || 'Em camadas'))) : fraco(erroCasa || 'Nenhum palco 2D ainda.'));
    r.querySelector('.pc-corpo').replaceChildren(el('div', { className: 'pc-lista' }, ...corpo));
  }
  // ---------- barra de cima de um palco aberto ----------
  const barra = (x, dica) => el('div', { className: 'pc-bar' }, el('button', { className: 'bt', onclick: () => { vista = { tipo: 'lista' }; pinta(); } }, ic('seta_dir', 14), 'Palcos'), el('b', { textContent: x.nome }), el('em', { className: 'pc-tipo', textContent: x.tipo === '3d' ? '3D' : '2D' }), el('div', { className: 'esp' }), el('span', { className: 'fraco', textContent: dica }));
  // ---------- 2D: as camadas na tela; arrastar anda, a roda aproxima ----------
  async function ver2d(x) {
    const cv = el('canvas', { className: 'pc-cv' }), caixa = el('div', { className: 'pc-palco' }, cv);
    raiz().querySelector('.pc-corpo').replaceChildren(barra(x, 'Arraste para andar · roda do mouse aproxima · 2 cliques volta'), caixa);
    const c = await (await pega(CASA + x.id + '/cenario.json')).json(), W = c.w || 1920, H = c.h || 1080;
    const imgs = await Promise.all((c.camadas || []).filter(k => !k.oculta && k.arq).map(k => new Promise(ok => { const i = new Image(); i.onload = () => ok([k, i]); i.onerror = () => ok(null); i.src = CASA + x.id + '/' + k.arq; })));
    const filtroDe = f => f ? `brightness(${(f.luz ?? 100) / 100}) contrast(${(f.con ?? 100) / 100}) saturate(${(f.sat ?? 100) / 100}) hue-rotate(${f.mat || 0}deg)` : 'none';
    let zoom = 1, ox = 0, oy = 0;
    const desenha = () => { const r = caixa.getBoundingClientRect(), dpr = devicePixelRatio || 1; cv.width = r.width * dpr; cv.height = r.height * dpr; const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, cv.width, cv.height);
      const k = Math.min(r.width / W, r.height / H) * zoom * dpr; g.translate(cv.width / 2 + ox * dpr, cv.height / 2 + oy * dpr); g.scale(k, k); g.translate(-W / 2, -H / 2); g.filter = filtroDe(c.cena);
      g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip();
      for (const p of imgs) { if (!p) continue; const [k2, i] = p; g.save(); g.translate(k2.cx ?? W / 2, k2.cy ?? H / 2); g.rotate((k2.r || 0) * Math.PI / 180); g.scale((k2.s ?? 1) * (k2.flip ? -1 : 1), k2.s ?? 1); g.filter = [filtroDe(c.cena), filtroDe(k2.fx)].filter(f => f !== 'none').join(' ') || 'none'; g.drawImage(i, -(k2.w || i.width) / 2, -(k2.h || i.height) / 2, k2.w || i.width, k2.h || i.height); g.restore(); }
      g.restore(); };
    let arr = null; cv.onpointerdown = e => { arr = [e.clientX - ox, e.clientY - oy]; cv.setPointerCapture(e.pointerId); }; cv.onpointermove = e => { if (!arr) return; ox = e.clientX - arr[0]; oy = e.clientY - arr[1]; desenha(); }; cv.onpointerup = () => { arr = null; };
    cv.onwheel = e => { e.preventDefault(); const z = Math.min(8, Math.max(.5, zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12))), r = cv.getBoundingClientRect(), mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2; ox = mx - (mx - ox) * z / zoom; oy = my - (my - oy) * z / zoom; zoom = z; desenha(); };
    cv.ondblclick = () => { zoom = 1; ox = oy = 0; desenha(); };
    const ro = new ResizeObserver(desenha); ro.observe(caixa); parar3d = () => ro.disconnect(); desenha();
  }
  // ---------- 3D: o .glb no navegador (three.js); arrastar olha em volta, W A S D anda, Q e E sobem e descem ----------
  let T = null;
  async function three() {
    if (T) return T; const B = new URL('./vendor/three/', import.meta.url).href;
    const [three, { GLTFLoader }, { DRACOLoader }] = await Promise.all([import(B + 'three.module.min.js'), import(B + 'GLTFLoader.js'), import(B + 'DRACOLoader.js')]);
    const dr = new DRACOLoader(); dr.setDecoderPath(B + 'draco/'); const gl = new GLTFLoader(); gl.setDRACOLoader(dr); return T = { three, gl };
  }
  async function ver3d(x) {
    const caixa = el('div', { className: 'pc-palco' }, el('div', { className: 'vem pc-carrega' }, el('b', { textContent: 'Abrindo o palco 3D…' }), el('progress')));
    raiz().querySelector('.pc-corpo').replaceChildren(barra(x, 'Arraste para olhar · W A S D anda · Q E sobe e desce · Shift corre'), caixa);
    const { three: Th, gl } = await three(); const pr = caixa.querySelector('progress');
    const g = await new Promise((ok, erro) => gl.load(CASA + '3d/' + x.arquivo + '?v=' + (x.v || 1), ok, e => { if (e.total) pr.value = e.loaded / e.total, pr.max = 1; }, erro));
    if (vista.x !== x) return;
    const cena = g.scene, cena0 = new Th.Scene(); cena0.background = new Th.Color(x.ceu || '#9fc7ef'); cena0.add(cena);
    let luzes = 0; cena.traverse(o => { if (o.isLight) { luzes++; if (o.isDirectionalLight) o.intensity = o.intensity / 683 * 2; else o.intensity = o.intensity / 683 * 2 / (4 * Math.PI) * 10; } }); // o Blender grava em unidades físicas (lux, watt)
    // "só emissão" do Blender (cor preta + emissão, com a cor assada nos vértices ou numa imagem): desenha a cor como está, sem luz
    cena.traverse(o => { if (!o.isMesh) return; const um = m => { if (!m?.isMeshStandardMaterial || m.map || m.color?.getHex() !== 0 || !(m.emissiveMap || m.emissive?.getHex())) return m;
      const b = new Th.MeshBasicMaterial({ color: m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1), map: m.emissiveMap || null, vertexColors: !!o.geometry?.attributes?.color, side: m.side, transparent: !!m.emissiveMap, alphaTest: m.emissiveMap ? .5 : 0, toneMapped: false }); m.dispose(); return b; };
      o.material = Array.isArray(o.material) ? o.material.map(um) : um(o.material); });
    cena0.add(new Th.HemisphereLight('#dfeeff', '#5a4a3a', luzes ? .6 : 1.4)); if (!luzes) { const s = new Th.DirectionalLight('#fff6e0', 2.2); s.position.set(20, 30, 10); cena0.add(s); }
    const r = new Th.WebGLRenderer({ antialias: true }); r.outputColorSpace = Th.SRGBColorSpace; r.toneMapping = Th.ACESFilmicToneMapping; r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    const m = x.cam || {}, cam = new Th.PerspectiveCamera(m.fov || 50, 1, .05, 2000);
    if (m.px != null) cam.position.set(m.px, m.py, m.pz); else { const bx = new Th.Box3().setFromObject(cena), c = bx.getCenter(new Th.Vector3()), t = bx.getSize(new Th.Vector3()).length(); cam.position.copy(c).add(new Th.Vector3(0, t * .2, t * .6)); m.tx = c.x; m.ty = c.y; m.tz = c.z; }
    cam.lookAt(m.tx ?? 0, m.ty ?? 0, m.tz ?? 0); const ang = new Th.Euler().setFromQuaternion(cam.quaternion, 'YXZ'); let yaw = ang.y, pitch = ang.x;
    caixa.replaceChildren(r.domElement); const cv = r.domElement; cv.className = 'pc-cv'; cv.tabIndex = 0;
    const tam = () => { const b = caixa.getBoundingClientRect(); r.setSize(b.width, b.height, false); cam.aspect = b.width / Math.max(1, b.height); cam.updateProjectionMatrix(); }; const ro = new ResizeObserver(tam); ro.observe(caixa); tam();
    const tecla = new Set(), dn = e => { if (document.activeElement?.closest?.('input,textarea')) return; const k = e.key.toLowerCase(); if ('wasdqe'.includes(k) || k.startsWith('arrow') || k === 'shift') { tecla.add(k); e.preventDefault(); } }, up = e => tecla.delete(e.key.toLowerCase());
    addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', () => tecla.clear());
    let arr = null; cv.onpointerdown = e => { arr = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); cv.focus(); }; cv.onpointerup = () => { arr = null; };
    cv.onpointermove = e => { if (!arr) return; yaw -= (e.clientX - arr[0]) * .004; pitch = Math.max(-1.5, Math.min(1.5, pitch - (e.clientY - arr[1]) * .004)); arr = [e.clientX, e.clientY]; };
    const tam3 = new Th.Box3().setFromObject(cena).getSize(new Th.Vector3()).length() || 20, frente = new Th.Vector3(), lado = new Th.Vector3();
    cv.onwheel = e => { e.preventDefault(); cam.getWorldDirection(frente); cam.position.addScaledVector(frente, (e.deltaY < 0 ? 1 : -1) * tam3 * .02); };
    let antes = performance.now(), vivo = true;
    const passo = agora => { if (!vivo) return; const dt = Math.min(.05, (agora - antes) / 1000); antes = agora; cam.rotation.set(pitch, yaw, 0, 'YXZ');
      const v = tam3 * .12 * dt * (tecla.has('shift') ? 3 : 1); cam.getWorldDirection(frente); frente.y = 0; frente.normalize(); lado.crossVectors(frente, cam.up).normalize();
      if (tecla.has('w') || tecla.has('arrowup')) cam.position.addScaledVector(frente, v); if (tecla.has('s') || tecla.has('arrowdown')) cam.position.addScaledVector(frente, -v);
      if (tecla.has('d') || tecla.has('arrowright')) cam.position.addScaledVector(lado, v); if (tecla.has('a') || tecla.has('arrowleft')) cam.position.addScaledVector(lado, -v);
      if (tecla.has('e')) cam.position.y += v; if (tecla.has('q')) cam.position.y -= v;
      r.render(cena0, cam); requestAnimationFrame(passo); };
    requestAnimationFrame(passo);
    parar3d = () => { vivo = false; ro.disconnect(); removeEventListener('keydown', dn); removeEventListener('keyup', up); r.dispose(); cena.traverse(o => { o.geometry?.dispose?.(); }); };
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
