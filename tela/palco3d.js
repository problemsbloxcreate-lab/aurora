// PALCO 3D no jeito do Blender: navegar, escolher e mexer nos objetos de um .glb, com as mudanças guardadas neste computador.
// Navegar: botão do meio gira em volta do ponto · Shift + meio arrasta · Ctrl + meio ou a roda aproximam · Alt + esquerdo gira (mouse sem botão do meio)
// Teclas (como no Blender): 1 3 7 frente, direita e cima (Ctrl = o lado oposto) · 5 perspectiva/ortográfica · 0 câmera do palco
//   Home mostra tudo · . (ou , do teclado numérico) foca no escolhido · Shift + ` anda (W A S D, Q E, Shift corre)
// Mexer: clique escolhe · G move · R gira · S muda o tamanho · X Y Z travam o eixo · clique ou Enter confirma, botão direito ou Esc cancela
//   H esconde · Alt + H mostra tudo · X ou Delete apaga · Ctrl + Z desfaz · Ctrl + Shift + Z refaz · Ctrl + S salva
// Eixos: o Blender tem Z para cima; o three, Y. Na tela tudo aparece no jeito do Blender: (x, y, z) do Blender = (x, −z, y) do three.
import { ic } from './icones.js';
const GRAU = Math.PI / 180, COR = { x: '#ff3352', y: '#8bdc00', z: '#2890ff' }, LARANJA = '#ffa033';
const NOMES_VISTA = { frente: 'Frente', tras: 'Trás', direita: 'Direita', esquerda: 'Esquerda', cima: 'Cima', baixo: 'Baixo' };

export async function abrePalco3d({ el, aviso, tenta, Guarda, caixa, x, url, carrega, aoSujar, nuvem }) {
  const { three: T, gl } = await carrega(), pr = caixa.querySelector('progress');
  const g = await new Promise((ok, erro) => gl.load(url, ok, e => { if (e.total && pr) { pr.max = 1; pr.value = e.loaded / e.total; } }, erro));
  // ---------- a cena: luzes do Blender na escala do three, "só emissão" desenhado sem luz ----------
  const raizObj = g.scene, cena = new T.Scene(); cena.background = new T.Color('#393939'); cena.add(raizObj);
  let luzes = 0; raizObj.traverse(o => { if (o.isLight) { luzes++; o.intensity = o.intensity / 683 * 2 * (o.isDirectionalLight ? 1 : 10 / (4 * Math.PI)); } });
  raizObj.traverse(o => { if (!o.isMesh) return; const um = m => { if (!m?.isMeshStandardMaterial || m.map || m.color?.getHex() !== 0 || !(m.emissiveMap || m.emissive?.getHex())) return m;
    const b = new T.MeshBasicMaterial({ color: m.emissive.clone().multiplyScalar(m.emissiveIntensity ?? 1), map: m.emissiveMap || null, vertexColors: !!o.geometry?.attributes?.color, side: m.side, transparent: !!m.emissiveMap, alphaTest: m.emissiveMap ? .5 : 0, toneMapped: false }); m.dispose(); return b; };
    o.material = Array.isArray(o.material) ? o.material.map(um) : um(o.material); });
  cena.add(new T.HemisphereLight('#dfeeff', '#5a4a3a', luzes ? .6 : 1.4)); if (!luzes) { const s = new T.DirectionalLight('#fff6e0', 2.2); s.position.set(20, 30, 10); cena.add(s); }
  const caixaTudo = new T.Box3().setFromObject(raizObj), tamTudo = caixaTudo.getSize(new T.Vector3()).length() || 20;
  // chão quadriculado com as linhas vermelha (X) e verde (Y), como o do Blender
  { const n = Math.ceil(tamTudo / 2) * 2, grade = new T.GridHelper(n * 2, n * 2, '#4a4a4a', '#4a4a4a'), y0 = Math.min(0, caixaTudo.min.y) + .002; grade.position.y = y0; grade.material.transparent = true; grade.material.opacity = .5; cena.add(grade); // no chão do palco
    const linha = (a, b, cor) => { const geo = new T.BufferGeometry().setFromPoints([a, b]); cena.add(new T.Line(geo, new T.LineBasicMaterial({ color: cor }))); };
    linha(new T.Vector3(-n, y0, 0), new T.Vector3(n, y0, 0), COR.x); linha(new T.Vector3(0, y0, -n), new T.Vector3(0, y0, n), COR.y); }
  // ---------- os objetos (os filhos de cima do .glb) e o que foi mudado ----------
  const objs = raizObj.children.filter(o => o.isObject3D && !o.isLight && !o.isCamera), nomeDe = new Map();
  objs.forEach((o, i) => { const n = (o.name || 'Objeto').replace(/_/g, ' '); nomeDe.set(o, n); o.userData.orig = { p: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), v: o.visible }; o.userData.id = o.name || 'obj' + i; });
  const chave = 'palco3d:' + x.id; let mudou = false;
  try { let sal = await Guarda.arquivo(chave); try { const n = await nuvem?.baixa(); if (n) { sal = n; await Guarda.porArquivo(chave, n); } } catch { } if (sal?.objs) for (const o of objs) { const m = sal.objs[o.userData.id]; if (!m) continue; o.position.fromArray(m.p); o.quaternion.fromArray(m.q); o.scale.fromArray(m.s); o.visible = m.v; o.userData.apagado = !!m.apagado; if (m.apagado) o.visible = false; } } catch { }
  const estado = o => ({ p: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), v: o.visible, apagado: !!o.userData.apagado });
  const poe = (o, e) => { o.position.fromArray(e.p); o.quaternion.fromArray(e.q); o.scale.fromArray(e.s); o.visible = e.v; o.userData.apagado = e.apagado; };
  // ---------- desfazer ----------
  const atras = [], frente = [];
  const marca = (lista, antes) => { atras.push({ lista, antes, depois: lista.map(estado) }); if (atras.length > 100) atras.shift(); frente.length = 0; suja(); };
  const desfaz = () => { const a = atras.pop(); if (!a) return; a.lista.forEach((o, i) => poe(o, a.antes[i])); frente.push(a); suja(); };
  const refaz = () => { const a = frente.pop(); if (!a) return; a.lista.forEach((o, i) => poe(o, a.depois[i])); atras.push(a); suja(); };
  function suja() { mudou = true; aoSujar?.(true); pintaLado(); pede(); }
  // nuvem: se o palco já foi para a nuvem da equipe, cada salvar vai junto; senão, o botão da nuvem manda
  const erroN = e => aviso(e.tipo === 'conflito' ? 'Alguém salvou este palco na nuvem antes de você. Feche e abra de novo para ver a versão de lá.' : e.tipo === 'login' || e.status === 401 ? 'Entre com a sua conta do Estúdio para usar a nuvem.' : 'Nuvem: ' + e.message, true);
  async function mandaNuvem(d) { try { await nuvem.manda(d); aviso('Palco salvo na nuvem.'); } catch (e) { erroN(e); } pintaLado(); }
  async function salva(calado) { const objsS = {}; for (const o of objs) { const e = estado(o), or = o.userData.orig; if (JSON.stringify([e.p, e.q, e.s, e.v]) !== JSON.stringify([or.p, or.q, or.s, or.v]) || e.apagado) objsS[o.userData.id] = e; }
    const d = { objs: objsS, em: Date.now() }; await Guarda.porArquivo(chave, d); mudou = false; aoSujar?.(false); pintaLado();
    if (calado) return d; if (nuvem?.esta()) await mandaNuvem(d); else aviso('Palco salvo neste computador.'); return d; }
  async function original() { const antes = objs.map(estado); for (const o of objs) { poe(o, { ...o.userData.orig, apagado: false }); } marca(objs, antes); }
  // ---------- a tela: palco, gizmo, botões de navegar, caixa de ferramentas, painel N e barra de status ----------
  const r = new T.WebGLRenderer({ antialias: true }); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const cv = r.domElement; cv.className = 'pc-cv'; cv.tabIndex = 0;
  const info = el('div', { className: 'b3-info' }), giz = el('div', { className: 'b3-giz', title: 'Clique num eixo para olhar dele · arraste para girar' }), status = el('div', { className: 'b3-status' });
  const navBt = (icone, dica, f) => el('button', { className: 'b3-nb', title: dica, ariaLabel: dica, onpointerdown: f }, ic(icone, 16));
  const ferr = [['sel', 'cursor', 'Escolher (clique)'], ['g', 'mover', 'Mover (G)'], ['r', 'girar', 'Girar (R)'], ['s', 'escala', 'Tamanho (S)']];
  const caixaF = el('div', { className: 'b3-ferr' }, ...ferr.map(([k, i, d]) => el('button', { title: d, ariaLabel: d, onclick: () => { if (k !== 'sel') comeca(k); cv.focus(); } }, ic(i, 17))));
  const lado = el('aside', { className: 'b3-lado' }), area = el('div', { className: 'b3-area' }, cv, info, giz,
    el('div', { className: 'b3-nav' }, navBt('zoom', 'Arraste para aproximar', e => arrastaNav(e, 'zoom')), navBt('mao', 'Arraste para mover a vista', e => arrastaNav(e, 'pan')), navBt('camera', 'Câmera do palco (0)', e => { e.preventDefault(); vistaCamera(); }), navBt('cubo', 'Perspectiva / ortográfica (5)', e => { e.preventDefault(); troca5(); }), navBt('pessoa', 'Andar (Shift + `)', e => { e.preventDefault(); andar(); })),
    caixaF, status);
  caixa.replaceChildren(area, lado);
  // ---------- câmera do Blender: gira em volta de um ponto (pivô), com perspectiva ou ortográfica ----------
  const persp = new T.PerspectiveCamera(50, 1, .02, 5000), orto = new T.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  let cam = persp, ehOrto = false, nomeVista = 'Perspectiva do usuário', pivo = caixaTudo.getCenter(new T.Vector3()), dist = tamTudo * .8, yaw = .6, pitch = -.35;
  const posicao = () => { const c = Math.cos(pitch); return new T.Vector3(Math.sin(yaw) * c, -Math.sin(pitch), Math.cos(yaw) * c).multiplyScalar(dist).add(pivo); };
  function atualizaCam() {
    const b = area.getBoundingClientRect(), asp = b.width / Math.max(1, b.height), p = posicao();
    for (const c of [persp, orto]) { c.position.copy(p); c.up.set(0, 1, 0); if (Math.abs(Math.cos(pitch)) < 1e-4) c.up.set(-Math.sin(yaw) * Math.sign(-pitch), 0, -Math.cos(yaw) * Math.sign(-pitch)); c.lookAt(pivo); }
    persp.aspect = asp; persp.updateProjectionMatrix(); const h = dist * Math.tan(persp.fov * GRAU / 2); Object.assign(orto, { left: -h * asp, right: h * asp, top: h, bottom: -h }); orto.updateProjectionMatrix();
    cam = ehOrto ? orto : persp; pintaInfo(); pintaGiz();
  }
  const pintaInfo = () => { info.replaceChildren(el('b', { textContent: nomeVista }), el('span', { textContent: sel ? nomeDe.get(sel) : x.nome })); };
  function gira(dx, dy) { yaw -= dx * .008; pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, pitch - dy * .008)); if (!/do usuário/.test(nomeVista)) { nomeVista = ehOrto ? 'Ortográfica do usuário' : 'Perspectiva do usuário'; } atualizaCam(); pede(); }
  function arrasta(dx, dy) { const b = area.getBoundingClientRect(), u = 2 * dist * Math.tan(persp.fov * GRAU / 2) / b.height, d = new T.Vector3(), up = new T.Vector3(); cam.matrixWorld.extractBasis(d, up, new T.Vector3()); pivo.addScaledVector(d, -dx * u).addScaledVector(up, dy * u); atualizaCam(); pede(); }
  const aproxima = f => { dist = Math.max(.05, Math.min(tamTudo * 20, dist * f)); atualizaCam(); pede(); };
  function olhaDe(lado_, oposto) { // 1 3 7 do Blender
    const v = { frente: [0, 0], tras: [Math.PI, 0], direita: [Math.PI / 2, 0], esquerda: [-Math.PI / 2, 0], cima: [0, -Math.PI / 2], baixo: [0, Math.PI / 2] }, k = oposto ? { frente: 'tras', direita: 'esquerda', cima: 'baixo' }[lado_] : lado_;
    [yaw, pitch] = v[k]; ehOrto = true; nomeVista = NOMES_VISTA[k] + ' ortográfica'; atualizaCam(); pede(); }
  function troca5() { ehOrto = !ehOrto; nomeVista = nomeVista.replace(/ortográfica|Perspectiva/i, m => m.toLowerCase().startsWith('o') ? 'perspectiva' : 'Ortográfica'); if (/do usuário/.test(nomeVista)) nomeVista = ehOrto ? 'Ortográfica do usuário' : 'Perspectiva do usuário'; atualizaCam(); pede(); }
  function vistaCamera() { const m = x.cam; if (!m || m.px == null) { aviso('Este palco não tem câmera.'); return; } const p = new T.Vector3(m.px, m.py, m.pz), t = new T.Vector3(m.tx, m.ty, m.tz), d = p.clone().sub(t);
    pivo.copy(t); dist = d.length(); yaw = Math.atan2(d.x, d.z); pitch = -Math.asin(d.y / dist); if (m.fov) persp.fov = m.fov; ehOrto = false; nomeVista = 'Câmera do palco'; atualizaCam(); pede(); }
  function enquadra(o) { const b = new T.Box3().setFromObject(o || raizObj); if (b.isEmpty()) return; pivo.copy(b.getCenter(new T.Vector3())); dist = Math.max(.3, b.getSize(new T.Vector3()).length() / (2 * Math.tan(persp.fov * GRAU / 2)) * 1.05); atualizaCam(); pede(); }
  // ---------- gizmo de eixos (canto de cima): clique olha do eixo, arrastar gira ----------
  function pintaGiz() {
    const m = new T.Matrix4().extractRotation(cam.matrixWorldInverse), eixos = [['x', new T.Vector3(1, 0, 0)], ['y', new T.Vector3(0, 0, -1)], ['z', new T.Vector3(0, 1, 0)]];
    const pts = eixos.flatMap(([k, v]) => [[k, v.clone().applyMatrix4(m), true], [k, v.clone().negate().applyMatrix4(m), false]]).sort((a, b) => a[1].z - b[1].z);
    const R = 34, c = 44; giz.innerHTML = `<svg viewBox="0 0 88 88" width="88" height="88"><circle cx="44" cy="44" r="43" class="b3-giz-f"/>` + pts.map(([k, v, pos]) => { const px = c + v.x * R, py = c - v.y * R;
      return (pos ? `<line x1="${c}" y1="${c}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${COR[k]}" stroke-width="2"/>` : '') + `<circle data-e="${k}${pos ? '+' : '-'}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${pos ? 8 : 6.5}" fill="${pos ? COR[k] : 'none'}" stroke="${COR[k]}" stroke-width="${pos ? 0 : 2}" ${pos ? '' : 'fill-opacity=".3"'}/>` + (pos ? `<text x="${px.toFixed(1)}" y="${(py + 3.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="#141414" pointer-events="none">${k.toUpperCase()}</text>` : ''); }).join('') + '</svg>';
  }
  giz.onpointerdown = e => { e.preventDefault(); const alvo = e.target.dataset?.e; let andou = false, ult = [e.clientX, e.clientY]; giz.setPointerCapture(e.pointerId);
    giz.onpointermove = ev => { const dx = ev.clientX - ult[0], dy = ev.clientY - ult[1]; if (Math.abs(dx) + Math.abs(dy) > 1) andou = true; ult = [ev.clientX, ev.clientY]; if (andou) gira(dx, dy); };
    giz.onpointerup = () => { giz.onpointermove = giz.onpointerup = null; if (!andou && alvo) olhaDe({ 'x+': 'direita', 'x-': 'esquerda', 'y+': 'tras', 'y-': 'frente', 'z+': 'cima', 'z-': 'baixo' }[alvo]); }; };
  function arrastaNav(e, tipo) { e.preventDefault(); let ult = [e.clientX, e.clientY]; const b = e.currentTarget; b.setPointerCapture(e.pointerId);
    b.onpointermove = ev => { const dx = ev.clientX - ult[0], dy = ev.clientY - ult[1]; ult = [ev.clientX, ev.clientY]; if (tipo === 'zoom') aproxima(Math.exp(dy * .01)); else arrasta(dx, dy); }; b.onpointerup = () => { b.onpointermove = b.onpointerup = null; }; }
  // ---------- escolher ----------
  let sel = null; const caixaSel = new T.BoxHelper(undefined, LARANJA); caixaSel.visible = false; cena.add(caixaSel);
  const raio = new T.Raycaster();
  function escolhe(o) { sel = o; if (o) { caixaSel.setFromObject(o); caixaSel.visible = true; } else caixaSel.visible = false; pintaInfo(); pintaLado(); pede(); }
  function pegaNoPonto(cx, cy) { const b = cv.getBoundingClientRect(); raio.setFromCamera(new T.Vector2((cx - b.left) / b.width * 2 - 1, -(cy - b.top) / b.height * 2 + 1), cam);
    const h = raio.intersectObjects(objs.filter(o => o.visible), true).find(i => i.object.visible && i.object.isMesh); if (!h) return null; let o = h.object; while (o.parent && o.parent !== raizObj) o = o.parent; return objs.includes(o) ? o : null; }
  // ---------- mexer (G, R, S) como no Blender ----------
  let modal = null; // { tipo, eixo, antes, m0, centro, p0, q0, s0 }
  const eixoT = k => ({ x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 0, -1), z: new T.Vector3(0, 1, 0) })[k];
  const telaDe = v => { const b = cv.getBoundingClientRect(), p = v.clone().project(cam); return [b.left + (p.x + 1) / 2 * b.width, b.top + (1 - p.y) / 2 * b.height]; };
  let mouse = [0, 0];
  function comeca(tipo) { if (!sel) { aviso('Escolha um objeto primeiro (clique nele).'); return; } if (modal) return; const p0 = sel.getWorldPosition(new T.Vector3());
    modal = { tipo, eixo: null, antes: [estado(sel)], m0: [...mouse], centro: telaDe(p0), p0, q0: sel.quaternion.clone(), s0: sel.scale.clone(), pos0: sel.position.clone() }; pintaStatus(); }
  function aplica() { if (!modal) return; const o = sel, M = modal, [mx, my] = mouse;
    o.position.copy(M.pos0); o.quaternion.copy(M.q0); o.scale.copy(M.s0);
    if (M.tipo === 'g') { const b = cv.getBoundingClientRect(), dCam = cam.position.distanceTo(M.p0), u = ehOrto ? (orto.top - orto.bottom) / b.height : 2 * dCam * Math.tan(persp.fov * GRAU / 2) / b.height;
      const dir = new T.Vector3(), up = new T.Vector3(); cam.matrixWorld.extractBasis(dir, up, new T.Vector3()); let d = dir.multiplyScalar((mx - M.m0[0]) * u).addScaledVector(up, -(my - M.m0[1]) * u);
      if (M.eixo) { const a = eixoT(M.eixo); d = a.multiplyScalar(d.dot(a) * 1.4); } const novo = M.p0.clone().add(d); o.position.copy(o.parent.worldToLocal(novo)); }
    if (M.tipo === 'r') { const a0 = Math.atan2(M.m0[1] - M.centro[1], M.m0[0] - M.centro[0]), a1 = Math.atan2(my - M.centro[1], mx - M.centro[0]), ang = -(a1 - a0);
      const eixo = M.eixo ? eixoT(M.eixo) : cam.getWorldDirection(new T.Vector3()).negate(); const pi = new T.Quaternion(); o.parent.getWorldQuaternion(pi);
      const local = eixo.clone().applyQuaternion(pi.clone().invert()), dq = new T.Quaternion().setFromAxisAngle(local, ang * (M.eixo ? 1 : 1)); o.quaternion.premultiply(dq); M.ang = ang; }
    if (M.tipo === 's') { const d0 = Math.hypot(M.m0[0] - M.centro[0], M.m0[1] - M.centro[1]) || 1, f = Math.max(.01, Math.hypot(mx - M.centro[0], my - M.centro[1]) / d0); M.f = f;
      if (!M.eixo) o.scale.multiplyScalar(f); else o.scale[{ x: 'x', y: 'z', z: 'y' }[M.eixo]] *= f; }
    caixaSel.setFromObject(o); pintaStatus(); pintaItem(); pede(); }
  function fim(ok) { if (!modal) return; const M = modal; modal = null; if (!ok) { poe(sel, M.antes[0]); caixaSel.setFromObject(sel); pede(); } else marca([sel], M.antes); pintaStatus(); pintaLado(); }
  function pintaStatus() {
    if (modal) { const M = modal, o = sel; const val = M.tipo === 'g' ? (() => { const p = o.getWorldPosition(new T.Vector3()).sub(M.p0); return `D: ${(+p.x).toFixed(3)} m  ${(-p.z).toFixed(3)} m  ${(+p.y).toFixed(3)} m`; })() : M.tipo === 'r' ? `Giro: ${((M.ang || 0) / GRAU).toFixed(1)}°` : `Tamanho: ${(M.f || 1).toFixed(3)}`;
      status.replaceChildren(el('b', { textContent: val + (M.eixo ? `  ·  ao longo do ${M.eixo.toUpperCase()}` : '') }), el('span', { textContent: 'X Y Z travam o eixo · clique ou Enter confirma · botão direito ou Esc cancela' })); return; }
    status.replaceChildren(el('span', { textContent: 'Clique escolhe · G move · R gira · S tamanho · botão do meio gira a vista (Shift arrasta, roda aproxima) · Alt + esquerdo gira · Home mostra tudo · 1 3 7 vistas · 5 orto · 0 câmera' })); }
  // ---------- painel da direita: lista dos objetos (como o Outliner) e Item (como o painel N) ----------
  const fmt = v => (Math.round(v * 1000) / 1000).toString();
  function pintaItem() { const c = lado.querySelector('.b3-item'); if (!c) return; if (!sel) { c.replaceChildren(el('p', { className: 'fraco', textContent: 'Clique num objeto para ver e mudar a posição, o giro e o tamanho.' })); return; }
    const o = sel, pb = [o.position.x, -o.position.z, o.position.y];
    const C = new T.Matrix4().makeBasis(new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)), Mt = new T.Matrix4().makeRotationFromQuaternion(o.quaternion), Mb = C.clone().invert().multiply(Mt).multiply(C), eb = new T.Euler().setFromRotationMatrix(Mb, 'XYZ'), rb = [eb.x, eb.y, eb.z].map(v => v / GRAU), sb = [o.scale.x, o.scale.z, o.scale.y];
    const campo = (vals, aplicaV, un = '') => el('div', { className: 'b3-trio' }, ...['X', 'Y', 'Z'].map((k, i) => el('label', {}, el('span', { textContent: k, style: `color:${COR[k.toLowerCase()]}` }), el('input', { className: 'campo', type: 'number', step: un === '°' ? 1 : .1, value: fmt(vals[i]), onchange: e => { const v = [...vals]; v[i] = +e.target.value; const antes = [estado(o)]; aplicaV(v); caixaSel.setFromObject(o); marca([o], antes); } }), un ? el('em', { textContent: un }) : null)));
    c.replaceChildren(el('h4', { textContent: nomeDe.get(o) }), el('span', { className: 'b3-l', textContent: 'Posição' }), campo(pb, v => o.position.set(v[0], v[2], -v[1]), 'm'),
      el('span', { className: 'b3-l', textContent: 'Giro' }), campo(rb, v => { const M2 = C.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(v[0] * GRAU, v[1] * GRAU, v[2] * GRAU, 'XYZ'))).multiply(C.clone().invert()); o.quaternion.setFromRotationMatrix(M2); }, '°'),
      el('span', { className: 'b3-l', textContent: 'Tamanho' }), campo(sb, v => o.scale.set(v[0], v[2], v[1]))); }
  function pintaLado() {
    const lista = el('div', { className: 'b3-lista' }, ...objs.filter(o => !o.userData.apagado).map(o => el('div', { className: 'b3-ob' + (o === sel ? ' on' : '') + (o.visible ? '' : ' esc'), onclick: () => escolhe(o), ondblclick: () => enquadra(o) },
      ic('cubo', 13), el('span', { textContent: nomeDe.get(o) }), el('button', { className: 'b3-olho', title: o.visible ? 'Esconder (H)' : 'Mostrar', onclick: e => { e.stopPropagation(); const antes = [estado(o)]; o.visible = !o.visible; marca([o], antes); } }, ic(o.visible ? 'olho' : 'olhoF', 13)))));
    lado.replaceChildren(el('div', { className: 'b3-cab' }, el('b', { textContent: 'Objetos' }), el('span', { className: 'fraco', textContent: String(objs.filter(o => !o.userData.apagado).length) })), lista,
      el('div', { className: 'b3-cab' }, el('b', { textContent: 'Item' })), el('div', { className: 'b3-item' }),
      el('div', { className: 'b3-pe' }, el('button', { className: 'bt' + (mudou ? ' p' : ''), disabled: !mudou, onclick: tenta(salva) }, ic(nuvem?.esta() ? 'nuvem' : 'salvar', 14), mudou ? 'Salvar (Ctrl+S)' : nuvem?.esta() ? 'Salvo na nuvem' : 'Salvo neste computador'), nuvem && !nuvem.esta() ? el('button', { className: 'bt', title: 'Salvar na nuvem', ariaLabel: 'Salvar na nuvem', onclick: tenta(async () => { await mandaNuvem(await salva(true)); }) }, ic('nuvem', 14)) : null, el('button', { className: 'bt', title: 'Voltar tudo ao original', onclick: tenta(original) }, ic('desfazer', 14))));
    pintaItem(); lista.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  // ---------- mouse ----------
  let arr = null;
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.onpointerdown = e => { cv.focus(); mouse = [e.clientX, e.clientY];
    if (modal) { e.preventDefault(); fim(e.button === 0); return; }
    if (e.button === 1 || e.button === 0 && e.altKey) { e.preventDefault(); arr = { tipo: e.shiftKey ? 'pan' : e.ctrlKey ? 'zoom' : 'gira', ult: [e.clientX, e.clientY] }; cv.setPointerCapture(e.pointerId); return; }
    if (e.button === 0) arr = { tipo: 'clique', ini: [e.clientX, e.clientY] }; };
  cv.onpointermove = e => { mouse = [e.clientX, e.clientY]; if (modal) return aplica(); if (!arr || arr.tipo === 'clique') return; const dx = e.clientX - arr.ult[0], dy = e.clientY - arr.ult[1]; arr.ult = [e.clientX, e.clientY];
    if (arr.tipo === 'gira') gira(dx, dy); else if (arr.tipo === 'pan') arrasta(dx, dy); else aproxima(Math.exp(dy * .01)); };
  cv.onpointerup = e => { if (arr?.tipo === 'clique' && Math.hypot(e.clientX - arr.ini[0], e.clientY - arr.ini[1]) < 5) escolhe(pegaNoPonto(e.clientX, e.clientY)); arr = null; };
  cv.onwheel = e => { e.preventDefault(); if (modal) return; aproxima(e.deltaY > 0 ? 1.12 : 1 / 1.12); };
  // ---------- andar (Shift + `): olhar com o mouse, W A S D, Q E; clique confirma, Esc volta ----------
  let andando = null;
  function andar() { if (andando) return; const p = posicao(); andando = { antes: { pivo: pivo.clone(), dist, yaw, pitch }, pos: p, teclas: new Set(), vel: 1 }; nomeVista = 'Andando'; cv.requestPointerLock?.(); pintaInfo();
    status.replaceChildren(el('b', { textContent: 'Andando' }), el('span', { textContent: 'W A S D anda · Q E desce e sobe · Shift corre · roda muda a velocidade · clique confirma · Esc volta' })); }
  function paraAndar(ok) { const A = andando; if (!A) return; andando = null; document.exitPointerLock?.();
    if (ok) { const f = new T.Vector3(); cam.getWorldDirection(f); dist = Math.max(1, tamTudo * .05); pivo.copy(A.pos).addScaledVector(f, dist); nomeVista = 'Perspectiva do usuário'; } else { pivo.copy(A.antes.pivo); ({ dist, yaw, pitch } = A.antes); nomeVista = 'Perspectiva do usuário'; }
    ehOrto = false; atualizaCam(); pintaStatus(); pede(); }
  document.addEventListener('pointerlockchange', () => { if (andando && document.pointerLockElement !== cv) paraAndar(true); });
  cv.addEventListener('mousemove', e => { if (!andando || document.pointerLockElement !== cv) return; yaw -= e.movementX * .0025; pitch = Math.max(-1.5, Math.min(1.5, pitch + e.movementY * .0025)); });
  cv.addEventListener('mousedown', e => { if (andando) { e.preventDefault(); paraAndar(e.button === 0); } }, true);
  // ---------- teclado ----------
  const ativo = () => caixa.isConnected && !document.activeElement?.closest?.('input,textarea,select') && !document.querySelector('dialog[open]');
  function tecla(e) { if (!ativo()) return; const k = e.key.toLowerCase(), c = e.code;
    if (andando) { if (k === 'escape') { e.preventDefault(); paraAndar(false); } else if (k === 'enter') paraAndar(true); else { andando.teclas.add(k); e.preventDefault(); } return; }
    if (modal) { if (['x', 'y', 'z'].includes(k)) { modal.eixo = modal.eixo === k ? null : k; aplica(); } else if (k === 'escape') fim(false); else if (k === 'enter') fim(true); e.preventDefault(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); return tenta(salva)(); }
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); return e.shiftKey ? refaz() : desfaz(); }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); return refaz(); }
    if (e.ctrlKey || e.metaKey) return;
    const num = c.replace(/^(Numpad|Digit)/, '');
    if (e.shiftKey && (c === 'Backquote' || k === '`' || k === '"' || k === "'")) { e.preventDefault(); return andar(); }
    if (/^(Numpad|Digit)[0-9]$/.test(c)) { e.preventDefault(); if (num === '1') olhaDe('frente', e.ctrlKey); else if (num === '3') olhaDe('direita', e.ctrlKey); else if (num === '7') olhaDe('cima', e.ctrlKey); else if (num === '5') troca5(); else if (num === '0') vistaCamera(); return; }
    if (k === 'home') { e.preventDefault(); return enquadra(); }
    if (c === 'NumpadDecimal' || k === '.') { e.preventDefault(); return sel && enquadra(sel); }
    if (['g', 'r', 's'].includes(k)) { e.preventDefault(); return comeca(k); }
    if (k === 'h' && e.altKey) { e.preventDefault(); const l = objs.filter(o => !o.visible && !o.userData.apagado), antes = l.map(estado); l.forEach(o => o.visible = true); if (l.length) marca(l, antes); return; }
    if (k === 'h' && sel) { e.preventDefault(); const antes = [estado(sel)]; sel.visible = false; marca([sel], antes); escolhe(null); return; }
    if ((k === 'x' || k === 'delete') && sel) { e.preventDefault(); const o = sel, antes = [estado(o)]; o.userData.apagado = true; o.visible = false; marca([o], antes); escolhe(null); aviso('Objeto apagado. Ctrl+Z volta.'); return; }
    if (k === 'escape' && sel) escolhe(null); }
  const solta = e => andando?.teclas.delete(e.key.toLowerCase());
  addEventListener('keydown', tecla); addEventListener('keyup', solta);
  // ---------- desenhar só quando precisa (andando, a cada quadro) ----------
  let precisa = true, vivo = true, antesT = performance.now();
  function pede() { precisa = true; }
  function quadro(agora) { if (!vivo) return; const dt = Math.min(.05, (agora - antesT) / 1000); antesT = agora;
    if (andando) { const A = andando, v = tamTudo * .1 * dt * A.vel * (A.teclas.has('shift') ? 3 : 1), f = new T.Vector3(Math.sin(yaw) * -1, 0, -Math.cos(yaw)), l = new T.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      if (A.teclas.has('w')) A.pos.addScaledVector(f, v); if (A.teclas.has('s')) A.pos.addScaledVector(f, -v); if (A.teclas.has('d')) A.pos.addScaledVector(l, v); if (A.teclas.has('a')) A.pos.addScaledVector(l, -v); if (A.teclas.has('e')) A.pos.y += v; if (A.teclas.has('q')) A.pos.y -= v;
      // a câmera fica em A.pos e olha para onde yaw/pitch apontam: o pivô vai na frente dela
      const c = Math.cos(pitch); pivo.copy(A.pos).sub(new T.Vector3(Math.sin(yaw) * c, -Math.sin(pitch), Math.cos(yaw) * c).multiplyScalar(dist)); atualizaCam(); precisa = true; }
    if (precisa) { precisa = false; r.render(cena, cam); }
    requestAnimationFrame(quadro); }
  cv.addEventListener('wheel', e => { if (andando) andando.vel = Math.max(.1, Math.min(10, andando.vel * (e.deltaY > 0 ? .8 : 1.25))); });
  const ro = new ResizeObserver(() => { const b = area.getBoundingClientRect(); r.setSize(b.width, b.height, false); atualizaCam(); pede(); }); ro.observe(area);
  if (x.cam?.px != null) vistaCamera(); else enquadra(); pintaLado(); pintaStatus(); requestAnimationFrame(quadro); cv.focus();
  return { parar() { vivo = false; ro.disconnect(); removeEventListener('keydown', tecla); removeEventListener('keyup', solta); if (andando) document.exitPointerLock?.(); r.dispose(); raizObj.traverse(o => o.geometry?.dispose?.()); }, get mudou() { return mudou; }, salva };
}
