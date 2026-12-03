// UM RENDER: liga o Blender escondido, acompanha, pausa e continua. Tudo fica em disco (trabalho.json).
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const PY = path.join(path.dirname(fileURLToPath(import.meta.url)), 'render.py');
export const lerLinha = l => { if (!l.startsWith('@PN ')) return null; try { return JSON.parse(l.slice(4)); } catch { return null; } };
/** Segundos que faltam, pela média dos quadros desta rodada. */
export const falta = (tempos, restam) => tempos.length ? tempos.reduce((a, b) => a + b, 0) / tempos.length * restam : null;
/** Confere o que a tela pediu contra o que o cenário tem. */
export function opcoes(o = {}, info) {
  const r = {}, n = v => Number.isInteger(v) && Math.abs(v) <= 1048574;
  if (o.camera) { if (!info?.cameras.includes(o.camera)) throw Error('Essa câmera não existe mais neste cenário.'); r.camera = o.camera; }
  if (o.inicio != null || o.fim != null) { if (!n(o.inicio) || !n(o.fim) || o.inicio > o.fim) throw Error('Confira os quadros: o primeiro não pode passar do último.'); r.inicio = o.inicio; r.fim = o.fim; }
  return r;
}
export const ATIVOS = ['abrindo', 'rodando', 'pausando'];

export class Trabalho {
  constructor(pasta, dados, aoMudar = () => {}) { this.pasta = pasta; this.aoMudar = aoMudar; this.d = { estado: 'novo', total: 0, prontos: [], atual: null, erro: null, ...dados }; this.tempos = []; this.filho = null; }
  static ler(pasta, aoMudar) { return new Trabalho(pasta, JSON.parse(fs.readFileSync(path.join(pasta, 'trabalho.json'), 'utf8')), aoMudar); }
  muda(x) { Object.assign(this.d, x); const f = path.join(this.pasta, 'trabalho.json'); try { fs.writeFileSync(f + '.tmp', JSON.stringify(this.d)); fs.renameSync(f + '.tmp', f); } catch (e) { console.error(e.message); } this.aoMudar(); }
  visto() { return { ...this.d, prontos: this.d.prontos.length, ultimo: this.d.prontos.at(-1) ?? null, falta: this.d.estado === 'rodando' ? falta(this.tempos, this.d.total - this.d.prontos.length) : null }; }
  ligar(exe) {
    if (this.filho) return; this.tempos = []; this.saidaPedida = null; let visto = null, inicio = 0, resto = '', registro = '';
    this.muda({ estado: 'abrindo', erro: null, atual: null });
    const f = this.filho = spawn(exe, ['-b', '-Y', path.join(this.pasta, 'cena.blend'), '--python-exit-code', '4', '-P', PY, '--', this.pasta], { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    f.stdin.on('error', () => {});
    const anota = b => registro = (registro + b).slice(-200000);
    f.stderr.setEncoding('utf8').on('data', anota);
    f.stdout.setEncoding('utf8').on('data', b => {
      anota(b); resto += b; const ls = resto.split(/\r?\n/); resto = ls.pop();
      for (const l of ls) {
        const m = lerLinha(l); if (!m) continue;
        if (m.erro || m.fim || m.pausado) visto = m;
        if (m.pronto != null) { this.tempos.push((Date.now() - inicio) / 1000); this.muda({ prontos: [...this.d.prontos, m.pronto] }); }
        if (this.saidaPedida === 'cancelar') continue;
        if (m.total) this.muda({ total: m.total, prontos: m.prontos, estado: this.saidaPedida === 'pausa' ? 'pausando' : 'rodando' });
        if (m.quadro != null) { inicio = Date.now(); this.muda({ atual: m.quadro }); }
      }
    });
    let acabou = false; const acaba = e => {
      if (acabou) return; acabou = true; this.filho = null; try { fs.writeFileSync(path.join(this.pasta, 'registro.txt'), registro); } catch {}
      if (visto?.fim) this.muda({ estado: 'pronto', atual: null });
      else if (this.saidaPedida === 'cancelar') this.muda({ estado: 'cancelado', atual: null });
      else if (visto?.pausado) this.muda({ estado: 'pausado', atual: null });
      else this.muda({ estado: 'erro', atual: null, erro: visto?.erro || (e ? 'Não consegui abrir o Blender.' : /no space left|disk full/i.test(registro) ? 'O disco está cheio.' : 'O Blender fechou antes de terminar.') });
    };
    f.on('error', acaba); f.on('close', () => acaba());
  }
  pausar() { if (!this.filho || this.saidaPedida) return; this.saidaPedida = 'pausa'; this.filho.stdin.write('pausa\n'); this.muda({ estado: 'pausando' }); }
  cancelar() { if (this.filho) { this.saidaPedida = 'cancelar'; this.filho.kill(); } else if (this.d.estado !== 'pronto') this.muda({ estado: 'cancelado' }); }
}
