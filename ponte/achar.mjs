// ACHA os Blenders deste computador (Steam, instalação comum, registro, PATH) e decide qual usar.
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const roda = (c, a, ms = 20000) => new Promise(r => execFile(c, a, { windowsHide: true, timeout: ms, maxBuffer: 8e6 }, (e, o) => r(e ? '' : String(o))));
export const pastasSteam = vdf => [...vdf.matchAll(/"path"\s+"([^"]+)"/g)].map(m => m[1].replace(/\\\\/g, '\\'));
export const versaoDe = texto => texto.match(/^Blender (\d+\.\d+(?:\.\d+)?)/m)?.[1] || null;
export const origemDe = exe => /[\\/]steamapps[\\/]/i.test(exe) ? 'Steam' : /[\\/]Blender Foundation[\\/]/i.test(exe) ? 'Instalação comum' : 'Outra pasta';
export const chaveDe = exe => path.normalize(exe).toLowerCase();

const vistos = new Map(); // conferir a versão abre o Blender; só de novo se o arquivo mudar
export async function conferir(exe) {
  try {
    const s = fs.statSync(exe); if (!s.isFile() || !/^blender(\.exe)?$/i.test(path.basename(exe))) return null;
    const k = chaveDe(exe) + s.mtimeMs; if (!vistos.has(k)) { const v = versaoDe(await roda(exe, ['--version'])); if (!v) return null; vistos.set(k, v); }
    return { exe: path.normalize(exe), versao: vistos.get(k), origem: origemDe(exe) };
  } catch { return null; }
}
async function lugares() {
  const l = [], sub = async (chave, valor) => [...(await roda('reg', ['query', chave, '/s', '/v', valor])).matchAll(/InstallLocation\s+REG_\w+\s+(.+)/g)].map(m => m[1].trim());
  const steam = (await roda('reg', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'])).match(/REG_SZ\s+(.+)/)?.[1]?.trim();
  if (steam) { const b = [steam]; try { b.push(...pastasSteam(fs.readFileSync(path.join(steam, 'steamapps/libraryfolders.vdf'), 'utf8'))); } catch {} l.push(...b.map(p => path.join(p, 'steamapps/common/Blender/blender.exe'))); }
  for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)']]) try { const d = path.join(base, 'Blender Foundation'); l.push(...fs.readdirSync(d).map(x => path.join(d, x, 'blender.exe'))); } catch {}
  for (const r of ['HKLM', 'HKCU']) l.push(...(await sub(r + '\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall', 'InstallLocation')).filter(p => /blender/i.test(p)).map(p => path.join(p, 'blender.exe')));
  for (const p of (process.env.PATH || '').split(path.delimiter)) if (/blender/i.test(p)) l.push(path.join(p, 'blender.exe'));
  return l;
}
export async function achar(extra = []) {
  const m = new Map(); for (const e of [...await lugares(), ...extra]) if (e && !m.has(chaveDe(e))) m.set(chaveDe(e), e);
  return (await Promise.all([...m.values()].map(conferir))).filter(Boolean);
}
/** O escolhido, se ainda existe; o único, se só há um; senão null (a tela pergunta). */
export const qual = (lista, escolhido) => lista.find(b => escolhido && chaveDe(b.exe) === chaveDe(escolhido)) || (lista.length === 1 ? lista[0] : null);

/** Janela do Windows para apontar um arquivo: o navegador não pode ler o caminho dele. */
const janela = async (titulo, filtro) => {
  const ps = "Add-Type -AssemblyName System.Windows.Forms;[Console]::OutputEncoding=[Text.Encoding]::UTF8;$f=New-Object Windows.Forms.Form -Property @{TopMost=$true;ShowInTaskbar=$true;Opacity=0;StartPosition='CenterScreen';Text='" + titulo + "'};$f.Show();$f.Activate();$d=New-Object Windows.Forms.OpenFileDialog -Property @{Title='" + titulo + "';Filter='" + filtro + "'};if($d.ShowDialog($f) -eq 'OK'){$d.FileName}";
  return (await roda('powershell', ['-NoProfile', '-STA', '-Command', ps], 300000)).trim() || null;
};
export const janelaLocal = () => janela('Onde fica o Blender?', 'Blender|blender.exe');
export const janelaCena = () => janela('Escolha o arquivo do Blender', 'Arquivo do Blender|*.blend');
