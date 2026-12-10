# INSTALA (ou atualiza) A PONTE do Projeto Aurora. A pessoa cola no Win+R:
#   powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://problemsbloxcreate-lab.github.io/aurora/ponte/instalar.ps1 | iex"
# Por que assim: o Controle de Aplicativo Inteligente do Windows bloqueia .bat e .ps1 baixados pelo navegador (marcados "da internet")
# e não deixa executar. Baixados por aqui, os arquivos não levam essa marca. Ficam em %LOCALAPPDATA%\Ponte do Aurora.
# Sem acento neste arquivo: o irm pode ler o texto em outra codificação. AURORA_BASE, AURORA_PASTA e AURORA_SILENCIO servem só para testes.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$base = if ($env:AURORA_BASE) { $env:AURORA_BASE } else { 'https://problemsbloxcreate-lab.github.io/aurora/' }
$pasta = if ($env:AURORA_PASTA) { $env:AURORA_PASTA } else { Join-Path $env:LOCALAPPDATA 'Ponte do Aurora' }
$arqs = 'Ligar a ponte.bat', 'ponte/ligar.ps1', 'ponte/ponte.mjs', 'ponte/achar.mjs', 'ponte/trabalho.mjs', 'ponte/cena.py', 'ponte/render.py', 'ponte/cubo.py'
Write-Host ''
Write-Host '  Projeto Aurora: instalando a ponte do Blender...' -ForegroundColor Cyan
Write-Host "  Pasta: $pasta"
try {
  # ponte antiga ligada: desliga para trocar os arquivos (ela atende so este computador)
  $c = New-Object Net.Sockets.TcpClient; $ligada = $false; try { $ligada = $c.ConnectAsync('127.0.0.1', 8936).Wait(800) } catch { } finally { $c.Dispose() }
  if ($ligada) { try { Invoke-WebRequest -UseBasicParsing -Method Post -Uri 'http://127.0.0.1:8936/fazer/desligar' -Headers @{ Origin = 'http://127.0.0.1:8935' } -ContentType 'application/json' -Body '{}' | Out-Null } catch { }; Start-Sleep -Seconds 1 }
  New-Item -ItemType Directory -Force (Join-Path $pasta 'ponte') | Out-Null
  $utf8 = New-Object Text.UTF8Encoding $true
  foreach ($a in $arqs) {
    $r = Invoke-WebRequest -UseBasicParsing -Uri ($base + ($a -replace ' ', '%20') + '?v=' + [DateTime]::Now.Ticks)
    $bytes = if ($r.Content -is [byte[]]) { $r.Content } else { [Text.Encoding]::UTF8.GetBytes($r.Content) }
    $texto = [Text.Encoding]::UTF8.GetString($bytes).TrimStart([char]0xFEFF)
    if ($a -match '\.(bat|ps1)$') { $texto = $texto -replace "`r?`n", "`r`n" } # quebra de linha do Windows
    $destino = Join-Path $pasta ($a -replace '/', '\')
    if ($a -match '\.ps1$') { [IO.File]::WriteAllText($destino, $texto, $utf8) } else { [IO.File]::WriteAllText($destino, $texto, (New-Object Text.UTF8Encoding $false)) }
  }
  Write-Host '  Arquivos prontos. Ligando a ponte...' -ForegroundColor Cyan
  $args2 = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $pasta 'ponte\ligar.ps1'))
  if ($env:AURORA_SILENCIO) { $args2 += '-Escondido' }
  & (Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe') $args2
  exit $LASTEXITCODE
} catch {
  Write-Host ''
  Write-Host "  Nao consegui instalar a ponte: $($_.Exception.Message)" -ForegroundColor Red
  Write-Host '  Confira a internet e cole o comando de novo.'
  if (-not $env:AURORA_SILENCIO) { Read-Host '  Aperte Enter para fechar' | Out-Null }
  exit 1
}
