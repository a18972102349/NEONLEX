/* Color follows the active palette, including high contrast system colors. */
const practiceArt={
 listen:'<path d="M8 43V35l9-15 14-9h18l14 9 9 15v8"/><path d="M18 36c4-24 40-24 44 0" stroke-width="3"/>'+
  '<path d="M9 43l7-5h9v29H15l-6-7zm62 0-7-5h-9v29h10l6-7z" fill="currentColor" fill-opacity=".22"/><path d="M34 49v6m6-12v18m6-12v6" stroke-width="4" stroke="var(--ink)"/>',
 gap:'<path d="M57 13H19l-8 8v47h41l8-8v-9"/><path d="M22 28h16m-16 12h9m-9 14h5" stroke="var(--ink)" stroke-width="4"/>'+
  '<path d="M36 55l4-13 24-24 9 9-24 24-13 4zm20-29 9 9" fill="currentColor" fill-opacity=".22"/>',
 build:'<path d="M8 26l32-16 32 16-32 16z" fill="currentColor" fill-opacity=".22"/><path d="M9 41l31 16 31-16" stroke="var(--ink)"/><path d="M9 55l31 16 31-16"/><path d="M32 26l8-4 8 4-8 4z" fill="currentColor" stroke-width="2"/>',
 speak:'<path d="M27 22a13 13 0 0 1 26 0v13a13 13 0 0 1-26 0z" fill="currentColor" fill-opacity=".22"/><path d="M16 36c0 31 48 31 48 0M40 59v12m-12 0h24"/>'+
  '<path d="M8 25v8m9-14v9m46-9v9m9-3v8" stroke="var(--ink)" stroke-width="4"/>'
};
function art(k){return '<svg class="illustration" viewBox="0 0 80 80" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">'+practiceArt[k]+'</svg>'}
