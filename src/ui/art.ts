// Original vector lettering. The breaks on the diagonals echo the warning marks on the roofs.
export const titleMark = `<svg class="title-mark" viewBox="0 0 372 232" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Linha Viva">
  <defs>
    <mask id="split-mark">
      <path d="M0 0H372V232H0Z" fill="white"/>
      <path d="M-2 123 147 98l19-19-6 17 225-22-225 30-17 17 5-13Z" fill="black"/>
    </mask>
  </defs>
  <g mask="url(#split-mark)">
    <g transform="translate(43 6) skewX(-11)" fill="#fff9e9" fill-rule="evenodd">
      <path d="M0 0H26V79H58V101H0Z"/>
      <path d="M64 0H90V101H64Z"/>
      <path d="M98 0H121L146 51V0H170V101H147L122 50V101H98Z"/>
      <path d="M178 0H204V38H224V0H250V101H224V60H204V101H178Z"/>
      <path d="M275 0H309L329 101H302L299 82H283L280 101H254ZM285 62H297L291 18Z"/>
    </g>
    <g transform="translate(21 113) skewX(-11)" fill="#ffbd26" fill-rule="evenodd">
      <path d="M1 0H35L48 81L61 0H95L69 111H26Z"/>
      <path d="M100 0H132V111H100Z"/>
      <path d="M138 0H172L185 80L198 0H232L207 111H163Z"/>
      <path d="M254 0H297L325 111H290L287 92H263L260 111H226ZM267 69H283L275 21Z"/>
    </g>
  </g>
</svg>`

const paths = {
  mark: '<path d="M11.5 3A9 9 0 0 0 5 18M12.5 21A9 9 0 0 0 19 6" stroke-width="2.3"/><path d="M18 .3 4.5 13.5h7L6.2 23.7 20 10.2h-7Z" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M15 1 3 14h8l-2 9 12-14h-8Z" fill="currentColor" stroke="none"/>',
  pulse: '<circle cx="12" cy="12" r="3"/><path d="M7 6a8 8 0 0 0 0 12m10 0a8 8 0 0 0 0-12M4 3a12 12 0 0 0 0 18m16 0a12 12 0 0 0 0-18"/>',
  run: '<path d="m12 6 4 1.5-2 5 4 2.5 1 6M5 11l3-5 4-.1m1.5 7.1L10 17H4m11-9 3 3h4M2 5h4M1 8h3"/><circle cx="17" cy="3" r="1.7" fill="currentColor"/>',
  cell: '<path d="m12 1 8 11-8 11-8-11Zm0 0v22M4 12h16"/>',
  map: '<path d="m2 5 7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6 3V5"/>',
  arena: '<path d="M12 2 3 5v6c0 6 6 10 9 11 3-1 9-5 9-11V5Z"/><path d="m8 8 8 8m0-8-8 8"/>',
  crosshair: '<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  play: '<path d="m6 3 14 9-14 9Z" fill="currentColor" stroke="none"/>',
  next: '<path d="M4 12h15M13 5l7 7-7 7" stroke-width="2.5"/>',
  back: '<path d="M21 12H5m6-7-7 7 7 7" stroke-width="2.4"/>',
  down: '<path d="m5 9 7 7 7-7" stroke-width="2.4"/>',
  hero: '<path d="M6 6 10 2h4l4 4 3 10-5 5H8l-5-5Zm1 6 5-4 5 4-1 6-4 3-4-3ZM9 14h6"/>',
  audio: '<path d="M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  muted: '<path d="M3 9h4l5-5v16l-5-5H3Zm13 0 6 6m0-6-6 6"/>',
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6" stroke-width="2.3"/>',
  pad: '<path d="M9 6H7C2 6 2 13 2 17c0 3 2 3 4 1l2-3h8l2 3c2 2 4 2 4-1 0-4 0-11-5-11h-2l-2 1h-2ZM5 11h5m-2.5-2.5v5m8-2.5h.2m2.1-1.7h.2"/>',
  keys: '<path d="M1 5H23V19H1ZM5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 15h10"/>',
  controls: '<path d="M3 7h8m4 0h6M3 17h4m4 0h10"/><circle cx="13" cy="7" r="2.3"/><circle cx="9" cy="17" r="2.3"/>',
  options: '<path d="M9 2h6l1 3 3 1 2 5-2 2 1 3-3 4-3-1-2 3-4-2-1-2-3-1-2-5 2-2V7l3-2Z"/><circle cx="12" cy="12" r="3.4"/>',
  time: '<circle cx="12" cy="14" r="8"/><path d="M9 2h6m-3 0v4m0 4v5l4 2M19 6l2-2"/>',
  pin: '<path d="M12 22c-3-4-8-9-8-13a8 8 0 0 1 16 0c0 4-5 9-8 13Z"/><circle cx="12" cy="9" r="2.7"/>',
  refresh: '<path d="M4 10a8 8 0 1 1 1 7m-4-7h6V4"/>',
  eye: '<path d="M1 12Q12-4 23 12 12 28 1 12Z"/><circle cx="12" cy="12" r="4"/>',
  camera: '<path d="M2 7H7L9 4H15L17 7H22V20H2Z"/><circle cx="12" cy="13" r="4.4"/><path d="M19 10h.2"/>',
  sun: '<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
  mascara: '<path d="M5 10q7-5 14 0l-1 8-6 3-6-3ZM5 11 2 8v6l3 2m14-5 3-3v6l-3 2M9 14h6M9 17h6"/>',
  livre: '<path d="M4 10q0-8 8-8t8 8l-1 5q-4 7-7 7t-7-7ZM8 10h1m6 0h1m-7 6q3 2 6 0"/>',
  filtro: '<path d="m6 12 6-6 6 6M6 18l6 3 6-3M4 12V7m16 5V7M10 14h4m-4 3h4"/><circle cx="5" cy="15" r="3"/><circle cx="19" cy="15" r="3"/>',
  capuz: '<path d="M4 18 5 9a7 7 0 0 1 14 0l1 9-5 4H9Z"/><path d="M8 12q4-5 8 0l-1 5H9Z"/>',
  trancas: '<path d="M4 15c0-6 2-10 7-10s7 4 7 8M5 11l5-5m-3 8 7-7m-4 8 6-6M6 17q4 8 9 2l1-5"/><path d="M14 5q3-5 6-1t-1 6l2 4-2 4 2 3"/>',
  lenco: '<path d="M4 13Q4 4 12 4t8 9q-8-5-16 0ZM6 13q0 8 6 8t6-8M4 13l-3 2 1 5 3-4M5 9l10-4"/>',
  visor: '<path d="M2 8q10-3 20 0l-1 8-6 1-3-3-3 3-6-1ZM5 13l3-3m1 3 3-3"/>',
  check: '<path d="M3 12l6 6L21 5" stroke-width="3"/>',
  locked: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
  zoom: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>',
  home: '<path d="M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10"/>',
  dash: '<path d="m5 6 6 6-6 6m7-12 6 6-6 6" stroke-width="2.6"/>',
}
export type Icon = keyof typeof paths
export function icon(name: Icon) {
  return '<svg class="ico '+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>'
}
