// A PONTE entre o programa (navegador) e o Blender deste computador: node ponte/ponte.mjs
// Só atende 127.0.0.1 e só páginas da lista ORIGENS. A página nunca manda caminho novo de arquivo: só ids.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn, execFile } from 'node:child_process'; import { fileURLToPath } from 'node:url';
import * as B from './achar.mjs'; import { Trabalho, ATIVOS, opcoes } from './trabalho.mjs';
const AQUI = path.dirname(fileURLToPath(import.meta.url)), PORTA = +process.env.PONTE_PORTA || 8936;
const PASTA = path.resolve(process.env.PONTE_PASTA || path.join(AQUI, '../saida/ponte')), CEN = path.join(PASTA, 'cenarios'), REN = path.join(PASTA, 'renders'), AJ = path.join(PASTA, 'ajustes.json'), LEI = path.join(PASTA, 'leituras.json');
const ORIGENS = (process.env.PONTE_ORIGENS || 'http://127.0.0.1:8935,http://localhost:8935,https://estudio.problemsraiz.workers.dev').split(',');
fs.mkdirSync(CEN, { recursive: true }); fs.mkdirSync(REN, { recursive: true });
// VERSÃO da ponte: a página compara com a dela e pede para baixar de novo quando esta for mais velha
const VERSAO = 3;
// ligada escondida (sem janela), os erros vão para um arquivo que a pessoa pode mandar
const LOG = path.join(PASTA, 'ponte.log'); { const erro = console.error; console.error = (...a) => { erro(...a); try { fs.appendFileSync(LOG, `[${new Date().toLocaleString('pt-BR')}] ${a.map(x => x?.stack || x).join(' ')}\n`); } catch {} }; }
// ligar junto com o Windows: um atalho na pasta Inicializar que chama o "Ligar a ponte.bat" escondido
const BAT = path.join(AQUI, '..', 'Ligar a ponte.bat'), ATALHO = path.join(process.env.APPDATA || '', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'Ponte do Aurora.lnk');
const podeIniciar = () => process.platform === 'win32' && !!process.env.APPDATA && fs.existsSync(BAT);
const ps = cmd => new Promise((ok, ruim) => execFile('powershell', ['-NoProfile', '-Command', cmd], { windowsHide: true, timeout: 20000 }, e => e ? ruim(e) : ok()));
const le = (f, p) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return p; } };
const aj = { blender: null, extras: [], abertos: {}, ...le(AJ, {}) }, guarda = () => fs.writeFileSync(AJ, JSON.stringify(aj));
let blenders = [], criando = false, trazendo = false, lendo = '', janela = false; const leituras = le(LEI, {}), clientes = new Set(), trabalhos = new Map();
const vivo = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
const falha = (m, c = 400, x = {}) => Object.assign(Error(m), { codigo: c, x });

function cenarios() {
  return fs.readdirSync(CEN).filter(f => /^[a-z0-9-]+\.blend$/.test(f)).map(f => {
    const id = f.slice(0, -6), s = fs.statSync(path.join(CEN, f), { throwIfNoEntry: false }) || { mtimeMs: 0 }, t = [...trabalhos.values()].filter(t => t.d.cenario === id).sort((a, b) => b.d.em - a.d.em)[0];
    return { id, nome: le(path.join(CEN, id + '.json'), {}).nome || id, salvoEm: s.mtimeMs, aberto: !!(aj.abertos[id] && vivo(aj.abertos[id])), mini: fs.existsSync(path.join(CEN, id + '.png')), render: t?.visto() || null, info: le(path.join(CEN, id + '.info.json'), null), infoEm: leituras[id] || 0 };
  });
}
const tudo = () => ({ versao: VERSAO, comWindows: fs.existsSync(ATALHO), podeIniciar: podeIniciar(), blenders, usando: B.qual(blenders, aj.blender)?.exe || null, criando, trazendo, lendo, janela, cenarios: cenarios() });
let marcado = 0; const avisa = () => { marcado ||= setTimeout(() => { marcado = 0; const m = `data: ${JSON.stringify(tudo())}\n\n`; for (const c of clientes) c.write(m); }, 60); };
const procura = async () => { blenders = await B.achar(aj.extras); avisa(); };
const cena = id => { if (!/^[a-z0-9-]+$/.test(id || '') || !fs.existsSync(path.join(CEN, id + '.blend'))) throw falha('Não achei este cenário.', 404); return id; };
const trab = id => { const t = trabalhos.get(id); if (!t) throw falha('Não achei este render.', 404); return t; };
const livre = () => { if ([...trabalhos.values()].some(t => t.filho)) throw falha('Já existe um render em andamento.'); };
async function usar() {
  let b = B.qual(blenders, aj.blender); if (!b || !fs.existsSync(b.exe)) { await procura(); b = B.qual(blenders, aj.blender); }
  if (!b) throw falha(blenders.length ? 'Escolha qual Blender usar.' : 'Não achei o Blender.', 409, { escolher: true }); return b.exe;
}
/** Roda cena.py escondido; devolve true se o Blender conseguiu abrir o arquivo. */
const cenaPy = (exe, origem, destino, base) => new Promise(ok => {
  const f = spawn(exe, ['-b', '-Y', origem, '--python-exit-code', '4', '-P', path.join(AQUI, 'cena.py'), '--', origem, destino, base + '.info.json', base + '.png'], { windowsHide: true, stdio: 'ignore' });
  const r = setTimeout(() => f.kill(), 180000); f.on('error', () => { clearTimeout(r); ok(false); }); f.on('close', c => { clearTimeout(r); ok(c === 0); });
});
const marcaLido = (id, em) => { leituras[id] = em; fs.writeFileSync(LEI, JSON.stringify(leituras)); };
/** Mudou o arquivo: relê câmeras e quadros. Um por vez e nunca junto de um render. */
async function reler() {
  if (lendo || trazendo || criando || [...trabalhos.values()].some(t => t.filho)) return; const exe = B.qual(blenders, aj.blender)?.exe; if (!exe) return;
  const c = cenarios().find(c => c.salvoEm !== c.infoEm); if (!c) return; lendo = c.id; avisa();
  try { const b = path.join(CEN, c.id); await cenaPy(exe, b + '.blend', '-', b); marcaLido(c.id, c.salvoEm); } finally { lendo = ''; avisa(); }
}
const acoes = {
  async trazer() {
    const exe = await usar(); if (trazendo) throw falha('Já estou trazendo um cenário.'); if (janela) throw falha('A janela já está aberta.');
    let f; janela = true; avisa(); try { f = process.env.PONTE_TESTE_CENA ? fs.readFileSync(process.env.PONTE_TESTE_CENA, 'utf8').trim() : await B.janelaCena(); /* a variável é só para testes */ } finally { janela = false; avisa(); } if (!f) return { cancelado: true };
    if (!/\.blend$/i.test(f) || !fs.existsSync(f)) throw falha('Escolha um arquivo do Blender (.blend).');
    const nome = path.basename(f).slice(0, -6), raiz = nome.normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'cenario';
    const repete = cenarios().filter(c => c.nome === nome || c.nome.startsWith(nome + ' (')).length; let id = raiz, n = 2; while (fs.existsSync(path.join(CEN, id + '.blend'))) id = raiz + '-' + n++;
    const base = path.join(CEN, id), prov = path.join(CEN, id + '.parcial.blend'); trazendo = true; avisa();
    try {
      const ok = await cenaPy(exe, f, prov, base);
      if (!fs.existsSync(prov) || !ok && !fs.existsSync(base + '.info.json')) throw falha('Este Blender não conseguiu abrir o arquivo. Ele pode estar com defeito ou ser de uma versão mais nova.');
      fs.writeFileSync(base + '.json', JSON.stringify({ nome: repete ? `${nome} (${repete + 1})` : nome })); fs.renameSync(prov, base + '.blend'); marcaLido(id, fs.statSync(base + '.blend').mtimeMs);
    } catch (e) { for (const x of [prov, base + '.info.json', base + '.png']) fs.rmSync(x, { force: true }); throw e; } finally { trazendo = false; avisa(); }
    return { id };
  },
  async procurar() { await procura(); },
  async escolher({ exe }) { const b = blenders.find(x => x.exe === exe); if (!b) throw falha('Este Blender não está na lista.'); aj.blender = b.exe; guarda(); },
  async local() {
    if (janela) throw falha('A janela já está aberta.'); janela = true; avisa();
    try { const f = await B.janelaLocal(); if (!f) return { cancelado: true }; const b = await B.conferir(f); if (!b) throw falha('Esse arquivo não é o Blender.'); if (!aj.extras.includes(b.exe)) aj.extras.push(b.exe); aj.blender = b.exe; guarda(); await procura(); } finally { janela = false; avisa(); }
  },
  async cubo() {
    const exe = await usar(); if (criando) return; criando = true; avisa();
    let n = 1; while (fs.existsSync(path.join(CEN, `cubo-${n}.blend`))) n++; const base = path.join(CEN, 'cubo-' + n);
    try {
      fs.writeFileSync(base + '.json', JSON.stringify({ nome: 'Cubo de teste ' + n }));
      await new Promise((ok, ruim) => spawn(exe, ['-b', '--factory-startup', '--python-exit-code', '4', '-P', path.join(AQUI, 'cubo.py'), '--', base + '.blend', base + '.png'], { windowsHide: true, stdio: 'ignore' }).on('error', () => ruim(falha('Não consegui abrir o Blender.'))).on('close', c => c ? ruim(falha('O Blender não conseguiu criar o cubo.')) : ok()));
    } finally { criando = false; avisa(); }
  },
  async abrir({ id }) {
    cena(id); const exe = await usar(); if (aj.abertos[id] && vivo(aj.abertos[id])) throw falha('Este cenário já está aberto no Blender.');
    const f = spawn(exe, ['-Y', path.join(CEN, id + '.blend')], { detached: true, stdio: 'ignore' }); await new Promise((ok, ruim) => { f.once('spawn', ok); f.once('error', () => ruim(falha('Não consegui abrir o Blender.'))); });
    aj.abertos[id] = f.pid; guarda(); f.on('close', () => { delete aj.abertos[id]; guarda(); avisa(); }); f.unref();
  },
  async renderizar({ id, opcoes: o }) {
    cena(id); let op; try { op = opcoes(o, le(path.join(CEN, id + '.info.json'), null)); } catch (e) { throw falha(e.message); } const exe = await usar(); livre(); const r = `${id}-${Date.now()}`, p = path.join(REN, r); fs.mkdirSync(p);
    fs.copyFileSync(path.join(CEN, id + '.blend'), path.join(p, 'cena.blend')); // cópia: editar durante o render não mistura quadros
    fs.writeFileSync(path.join(p, 'opcoes.json'), JSON.stringify(op));
    const t = new Trabalho(p, { id: r, cenario: id, em: Date.now() }, avisa); trabalhos.set(r, t); t.ligar(exe);
  },
  async pausar({ render }) { trab(render).pausar(); },
  async continuar({ render }) { const t = trab(render), exe = await usar(); if (!['pausado', 'erro'].includes(t.d.estado)) return; livre(); t.ligar(exe); },
  async cancelar({ render }) { trab(render).cancelar(); },
  async comWindows({ ligar }) {
    if (!podeIniciar()) throw falha('Esta ponte não foi baixada pelo site: ligue pelo comando de sempre.');
    if (!ligar) return fs.rmSync(ATALHO, { force: true }); const q = t => "'" + t.replace(/'/g, "''") + "'";
    await ps(`$s=(New-Object -ComObject WScript.Shell).CreateShortcut(${q(ATALHO)});$s.TargetPath=${q(BAT)};$s.Arguments='-Escondido';$s.WorkingDirectory=${q(path.dirname(BAT))};$s.WindowStyle=7;$s.Save()`).catch(() => { throw falha('Não consegui pôr a ponte no início do Windows.'); });
  },
  async desligar() { setTimeout(() => process.exit(0), 300); },
  async pasta({ render }) { spawn('explorer', [trab(render).pasta], { detached: true, stdio: 'ignore' }).unref(); },
};

http.createServer(async (q, r) => {
  const o = q.headers.origin;
  if (![`127.0.0.1:${PORTA}`, `localhost:${PORTA}`].includes(q.headers.host) || !ORIGENS.includes(o)) { r.statusCode = 403; return r.end(); }
  r.setHeader('access-control-allow-origin', o); r.setHeader('vary', 'origin'); r.setHeader('cache-control', 'no-store');
  if (q.method === 'OPTIONS') { r.setHeader('access-control-allow-headers', 'content-type'); r.setHeader('access-control-allow-methods', 'GET, POST'); if (q.headers['access-control-request-private-network']) r.setHeader('access-control-allow-private-network', 'true'); r.statusCode = 204; return r.end(); }
  const json = (c, x) => { r.statusCode = c; r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)); };
  try {
    const u = new URL(q.url, 'http://x').pathname.split('/').filter(Boolean);
    if (q.method === 'GET' && u[0] === 'eventos') { r.setHeader('content-type', 'text/event-stream'); r.write(`data: ${JSON.stringify(tudo())}\n\n`); clientes.add(r); r.on('error', () => {}); return r.on('close', () => clientes.delete(r)); }
    if (q.method === 'GET' && (u[0] === 'mini' || u[0] === 'quadro')) {
      const f = u[0] === 'mini' ? path.join(CEN, cena(u[1]) + '.png') : path.join(trab(u[1]).pasta, (+u[2] < 0 ? '-' + String(-u[2]).padStart(3, '0') : String(+u[2]).padStart(4, '0')) + '.png');
      return fs.readFile(f, (e, b) => e ? json(404, {}) : (r.setHeader('content-type', 'image/png'), r.end(b)));
    }
    if (q.method === 'POST' && u[0] === 'fazer' && Object.hasOwn(acoes, u[1])) {
      if (!/^application\/json/.test(q.headers['content-type'] || '')) throw falha('Pedido inválido.');
      let b = ''; for await (const x of q) { b += x; if (b.length > 10000) throw falha('Pedido grande demais.'); }
      const x = await acoes[u[1]](JSON.parse(b || '{}')); avisa(); return json(200, x || {});
    }
    json(404, {});
  } catch (e) { if (!e.codigo) console.error(e); json(e.codigo || 500, { erro: e.codigo ? e.message : 'Algo deu errado na ponte.', ...e.x }); }
}).on('error', e => { console.error(e.code === 'EADDRINUSE' ? 'A ponte já está ligada.' : e); process.exit(1); }).listen(PORTA, '127.0.0.1', async () => {
  for (const d of fs.readdirSync(REN)) try { const t = Trabalho.ler(path.join(REN, d), avisa); trabalhos.set(t.d.id, t); } catch {}
  for (const id in aj.abertos) if (!vivo(aj.abertos[id])) delete aj.abertos[id];
  await procura(); console.log(`Ponte em 127.0.0.1:${PORTA}:`, blenders.map(b => `Blender ${b.versao} ${b.origem}`).join(', ') || 'nenhum Blender');
  // O computador desligou no meio: continua depois do último quadro salvo (um render por vez).
  const b = B.qual(blenders, aj.blender);
  for (const t of trabalhos.values()) if (!t.filho && ATIVOS.includes(t.d.estado)) { if (b && t.d.estado !== 'pausando' && ![...trabalhos.values()].some(x => x.filho)) t.ligar(b.exe); else t.muda({ estado: 'pausado' }); }
});
let vez = ''; setInterval(() => { const a = JSON.stringify(cenarios().map(c => [c.id, c.salvoEm, c.aberto])); if (a !== vez) { vez = a; avisa(); } reler(); }, 2000); // salvou no Blender: a tela percebe
