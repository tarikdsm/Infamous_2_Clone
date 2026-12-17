import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

/** Reuse the same browser selection and GPU arguments for the public
 * build. The online shortcut works by itself, even if it is renamed. */
export function windowsLaunchers() {
  const offline=readFileSync(new URL('../Jogar.cmd',import.meta.url),'utf8').replace(/\r?\n/g,'\r\n')
  const start=offline.indexOf('\r\n:abrir\r\n')
  const local=offline.indexOf('\r\n:local\r\n')
  const launch=offline.indexOf('\r\n:jogo\r\n')
  assert(start>0 && local>start && launch>local)
  const online=[
    '@echo off',
    'setlocal DisableDelayedExpansion',
    'set "GAME_URL=https://tarikdsm.github.io/Infamous_2_Clone/"',
    offline.slice(start,local).trim(),
    'if not defined GAME_BROWSER (',
    '  start "" "%GAME_URL%"',
    '  exit /b 0',
    ')',
    offline.slice(launch).trim(),
    '',
  ].join('\r\n')
  assert(!/npm\.cmd|node\.exe|powershell|\.html/i.test(online))
  assert(online.includes('--force-high-performance-gpu') && online.includes('--app="!GAME_URL!"'))
  return {offline,online}
}
