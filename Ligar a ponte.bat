@echo off
rem Liga a ponte do Projeto Aurora: o site passa a usar o Blender deste computador. Dois cliques bastam.
powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "%~dp0ponte\ligar.ps1" %*
