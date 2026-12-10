# LIGA A PONTE do Projeto Aurora (o site usa o Blender deste computador). Quem chama é o "Ligar a ponte.bat" (dois cliques).
# Sem o Node no computador, baixa uma vez a versão LTS oficial (nodejs.org), confere o SHA-256 e guarda na pasta "node" ao lado.
# -Escondido: veio do início do Windows; não mostra janela nenhuma quando dá certo.
param([switch]$Escondido)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$ponte = Join-Path $PSScriptRoot 'ponte.mjs'
Add-Type -AssemblyName System.Windows.Forms
function Avisa($texto, $erro) { [void][Windows.Forms.MessageBox]::Show($texto, 'Ponte do Aurora', 'OK', $(if ($erro) { 'Error' } else { 'Information' })) }
function Ligada { $c = New-Object Net.Sockets.TcpClient; try { return $c.ConnectAsync('127.0.0.1', 8936).Wait(800) } catch { return $false } finally { $c.Dispose() } }

try {
  if (Ligada) { if (-not $Escondido) { Avisa 'A ponte já está ligada. Pode voltar ao site.' $false }; exit 0 }

  # 1) o Node: o do computador (18 ou mais novo) ou o da pasta "node"
  $node = $null
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { try { if ([int]((& $cmd.Source -v).TrimStart('v').Split('.')[0]) -ge 18) { $node = $cmd.Source } } catch { } }
  $local = Join-Path $raiz 'node\node.exe'
  if (-not $node -and (Test-Path $local)) { $node = $local }
  if (-not $node) {
    if ($Escondido) { exit 1 }
    Avisa 'Primeira vez: vou baixar o Node oficial (uns 30 MB, só uma vez). Pode demorar um pouquinho; aviso quando terminar.' $false
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    $ProgressPreference = 'SilentlyContinue'
    $v = (Invoke-RestMethod 'https://nodejs.org/dist/index.json' | Where-Object { $_.lts -and $_.files -contains 'win-x64-zip' } | Select-Object -First 1).version
    $nome = "node-$v-win-x64"; $zip = Join-Path $env:TEMP "$nome.zip"; $tmp = Join-Path $env:TEMP 'aurora-node'
    Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$v/$nome.zip" -OutFile $zip
    $somas = (Invoke-WebRequest -UseBasicParsing "https://nodejs.org/dist/$v/SHASUMS256.txt").Content -split "`n"
    $certa = (($somas | Where-Object { $_ -match "\s$([regex]::Escape($nome)).zip$" }) -split '\s+')[0]
    if (-not $certa -or (Get-FileHash $zip -Algorithm SHA256).Hash -ne $certa.ToUpper()) { Remove-Item $zip -Force; throw 'O Node baixado veio diferente do oficial. Tente de novo.' }
    if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
    Expand-Archive $zip $tmp -Force
    if (Test-Path (Join-Path $raiz 'node')) { Remove-Item (Join-Path $raiz 'node') -Recurse -Force }
    Move-Item (Join-Path $tmp $nome) (Join-Path $raiz 'node')
    Remove-Item $zip, $tmp -Recurse -Force
    $node = $local
  }

  # 2) liga escondida (sem janela preta) e espera ela atender
  Start-Process -FilePath $node -ArgumentList "`"$ponte`"" -WorkingDirectory $raiz -WindowStyle Hidden
  for ($i = 0; $i -lt 40 -and -not (Ligada); $i++) { Start-Sleep -Milliseconds 250 }
  if (-not (Ligada)) { throw "A ponte não ligou. O motivo fica em:`n$(Join-Path $raiz 'saida\ponte\ponte.log')" }
  if (-not $Escondido) { Avisa 'Ponte ligada! Pode voltar ao site: a aba Cenários já encontra o Blender.' $false }
} catch {
  if (-not $Escondido) { Avisa "Não consegui ligar a ponte.`n`n$($_.Exception.Message)" $true }
  exit 1
}
