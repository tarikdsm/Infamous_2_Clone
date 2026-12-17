@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 24 ou mais recente e tente novamente.
  echo https://nodejs.org/
  pause
  exit /b 1
)
if not exist "dist\index.html" (
  if not exist "node_modules\vite\package.json" (
    echo Instalando dependencias de Linha Viva...
    call npm.cmd ci
    if errorlevel 1 goto :erro
  )
  echo Preparando o jogo...
  call npm.cmd run build
  if errorlevel 1 goto :erro
)
node.exe tools\serve.mjs --open
if errorlevel 1 goto :erro
exit /b 0

:erro
echo Nao foi possivel iniciar Linha Viva. Confira as mensagens acima.
pause
exit /b 1
