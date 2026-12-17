@echo off
setlocal DisableDelayedExpansion
cd /d "%~dp0"
if exist "Linha-Viva.html" goto :abrir
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Para compilar o jogo, instale o Node.js 24 ou use a edicao portatil.
  echo https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules\vite\package.json" (
  echo Instalando dependencias de Linha Viva...
  call npm.cmd ci
  if errorlevel 1 goto :erro
)
echo Preparando Linha Viva...
node.exe tools\portable.mjs
if errorlevel 1 goto :erro
cd /d "%~dp0output"

:abrir
rem A separate profile keeps the GPU request independent of other browser windows.
set "GAME_BROWSER="
set "GAME_PROFILE=Chrome"
for %%B in ("%ProgramFiles%\Google\Chrome\Application\chrome.exe" "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe" "%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe") do (
  if not defined GAME_BROWSER if exist "%%~B" set "GAME_BROWSER=%%~B"
)
if not defined GAME_BROWSER (
  set "GAME_PROFILE=Edge"
  for %%B in ("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe") do (
    if not defined GAME_BROWSER if exist "%%~B" set "GAME_BROWSER=%%~B"
  )
)
:local
if not defined GAME_BROWSER (
  start "" "%CD%\Linha-Viva.html"
  exit /b 0
)
set "GAME_URL="
rem Chromium's --app switch expects an ASCII URL. Encode the actual path,
rem including accents, spaces and URL delimiters, without interpolating it into code.
for /f "usebackq delims=" %%U in (`%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe -NoLogo -NoProfile -NonInteractive -Command "[Uri]::new((Get-Item -LiteralPath 'Linha-Viva.html').FullName).AbsoluteUri"`) do set "GAME_URL=%%U"
if not defined GAME_URL (
  start "" "%GAME_BROWSER%" --user-data-dir="%LOCALAPPDATA%\Linha Viva\%GAME_PROFILE%" --no-first-run --no-default-browser-check --enable-gpu --force-high-performance-gpu --start-maximized "%CD%\Linha-Viva.html"
  exit /b 0
)
:jogo
setlocal EnableDelayedExpansion
start "" "!GAME_BROWSER!" --user-data-dir="!LOCALAPPDATA!\Linha Viva\!GAME_PROFILE!" --no-first-run --no-default-browser-check --enable-gpu --force-high-performance-gpu --start-maximized --app="!GAME_URL!"
if errorlevel 1 goto :erro
exit /b 0

:erro
echo Nao foi possivel iniciar Linha Viva. Confira as mensagens acima.
pause
exit /b 1
