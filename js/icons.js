/* =========================================================
   RISE OF KAEL — icons.js
   Ícones próprios do jogo, desenhados em traço (24x24).
   O mesmo desenho é usado nas janelas (SVG) e no canvas (Path2D).
   ========================================================= */
const ICONS = {
  // Equipamentos
  sword:      'M19 3h2v2L10 16l-2-2z M6 12l6 6 M4.5 19.5l3-3 M3 21l1.5-1.5',
  axe:        'M4 21 16 9 M12.5 5.5 16 2c2.8.6 5.4 3.2 6 6l-3.5 3.5z M14.5 7.5l2 2',
  dagger:     'M20 4 12 12l-1 3 3-1 8-8z M8 12l4 4 M9 15l-5 5',
  greatsword: 'M20 2h2v2L11 15l-2-2z M5 10l9 9 M7 17l-3 3 M3 19l2 2',
  shield:     'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M12 7v10 M8 11h8',
  ring:       'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M9.5 6 11 3h2l1.5 3L12 8.5z',
  // Interface
  bag:        'M5 9h14l-1 11H6z M9 9V7a3 3 0 0 1 6 0v2 M9 13h6',
  quill:      'M20 3C13 3 8 8 6 15l-2 6 6-2c7-2 10-7 10-16z M8 16 15 9',
  scroll:     'M8 4h10a2 2 0 0 1 2 2v1h-3 M17 7v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-1h10 M8 4a2 2 0 0 0-2 2v12 M9 9h5 M9 13h5',
  star:       'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6-4.5-4.1 6-.7z',
  rune:       'M12 2l7 10-7 10-7-10z M12 7v10 M9 10l3 2 3-2',
  potion:     'M10 3h4 M10.5 3v5L6 15a4 4 0 0 0 3.5 6h5a4 4 0 0 0 3.5-6l-4.5-7V3 M7.5 14h9',
  pause:      'M9 5v14 M15 5v14',
  lock:       'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3 M12 14.5v2',
  key:        'M8 8.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M12 12.5h9 M18 12.5v3.5 M21 12.5v3',
  unlock:     'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2 M12 14.5v2',
  coin:       'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7l3 5-3 5-3-5z',
  skull:      'M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4.2 3 5.2V19h8v-3.8c1.7-1 3-2.6 3-5.2a7 7 0 0 0-7-7z M8.5 10.5h2.5v2H8.5z M13 10.5h2.5v2H13z M10.5 19v2 M13.5 19v2',
  wind:       'M3 8h10a3 3 0 1 0-3-3 M3 12h15a3 3 0 1 1-3 3 M3 16h6',
  close:      'M6 6l12 12 M18 6 6 18',
  check:      'M4 12.5l5 5L20 6.5',
  warning:    'M12 3 2 20h20z M12 10v4 M12 17v.5',
  music:      'M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  volume:     'M4 9h4l5-4v14l-5-4H4z M16.5 8.5a5 5 0 0 1 0 7 M19 6a8.5 8.5 0 0 1 0 12',
  shake:      'M8 3h8v18H8z M11 18h2 M4 8v8 M20 8v8',
  upload:     'M12 15V4 M7 9l5-5 5 5 M4 15v5h16v-5',
  download:   'M12 4v11 M7 10l5 5 5-5 M4 15v5h16v-5',
  copy:       'M8 8h12v12H8z M16 8V4H4v12h4',
  book:       'M4 5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2z M4 20a2 2 0 0 0 2 2h14v-4 M9 7h7',
  map:        'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14',
  cap:        'M2 9l10-5 10 5-10 5z M6 11v5c3 2.5 9 2.5 12 0v-5 M22 9v5',
  flag:       'M5 21V4 M5 4h12l-2.5 4 2.5 4H5',
  // Habilidades e talentos
  spiral:     'M12 12.5a.5.5 0 1 1 .5-.5c0 1.5-1.2 2.5-2.5 2.5S7.5 13 7.5 11.5C7.5 9 9.5 7 12 7s5 2.5 5 5.5-3 6-6.5 6S3 15 3 11 6.5 3 11.5 3',
  bolt:       'M13 2 4 14h7l-1 8 9-12h-7z',
  burst:      'M12 2v4 M12 18v4 M2 12h4 M18 12h4 M5 5l3 3 M16 16l3 3 M5 19l3-3 M16 8l3-3 M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  flame:      'M12 22c4 0 7-3 7-7 0-4.5-3.5-6.5-4.5-11-2 2-3 4-3 6.5C10.5 9.5 9.5 8.5 9 6.5 6.5 8.5 5 11.5 5 15c0 4 3 7 7 7z M12 22c-1.7 0-3-1.3-3-3 0-2 1.5-3 3-5 1.5 2 3 3 3 5 0 1.7-1.3 3-3 3z',
  swords:     'M4 3l11 11 M4 3h3l11 11 M14 15l-2 3 M17 12l3-2 M16 17l4 4 M20 3 13 10 M20 3h-3l-5 5 M7 18l-3 3 M9 14l1 1',
  moon:       'M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  sparkle:    'M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8z M19 3v3 M17.5 4.5h3',
  trophy:     'M7 4h10v5a5 5 0 0 1-10 0z M7 6H4a3 3 0 0 0 3.5 4 M17 6h3a3 3 0 0 1-3.5 4 M12 14v4 M8 21h8 M9 18h6',
  chest:      'M3 10h18v10H3z M3 10a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4 M3 13h18 M11 12h2v3h-2z',
  shrine:     'M3 5.5c4 1.5 14 1.5 18 0 M5 9.5h14 M7 6.5V21 M17 6.5V21 M12 9.5v3',
  hammer:     'M13 4h5l3 3-3 2-2-2 M15 7 4 18l2 2L17 9',
  crown:      'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z M5 16h14',
  bow:        'M6 3c7 2 13 8 15 15 M6 3l15 15 M3 21 15 9 M3 21h4 M3 21v-4 M15 9l1-3 M15 9l3-1',
  dice:       'M4 4h16v16H4z M8.5 8.5h.5 M15 8.5h.5 M12 12h.5 M8.5 15.5h.5 M15 15.5h.5',
  abyss:      'M12 8c5 0 9 2 9 4.5S17 17 12 17s-9-2-9-4.5S7 8 12 8z M12 11c2.5 0 4.5.7 4.5 1.5S14.5 14 12 14s-4.5-.7-4.5-1.5S9.5 11 12 11z',
  grave:      'M6 21V10a6 6 0 0 1 12 0v11 M4 21h16 M12 9v6 M9.5 11.5h5',
  web:        'M12 3v18 M3 12h18 M5.6 5.6l12.8 12.8 M18.4 5.6 5.6 18.4 M12 7l3.5 1.5L17 12l-1.5 3.5L12 17l-3.5-1.5L7 12l1.5-3.5z',
  gift:       'M3 9h18v4H3z M5 13h14v8H5z M12 9v12 M12 9c-2-3-6-3-6-1s4 1 6 1c2 0 6 1 6-1s-4-2-6 1',
  box:        'M3 7l9-4 9 4v10l-9 4-9-4z M3 7l9 4 9-4 M12 11v10',
  clock:      'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2',
  eye:        'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
};
const WEAPON_ICONS = { Espada: 'sword', Machado: 'axe', 'Lâmina': 'dagger', Montante: 'greatsword' };

// Ícone em SVG para as janelas (herda a cor do texto)
function ico(name, cls = '') {
  const d = ICONS[name];
  if (!d) return '';
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
}
// Ícone de um item (armas mudam de desenho conforme o tipo)
function itemIcon(it) {
  if (it.slot === 'arma') return WEAPON_ICONS[it.wtype] || 'sword';
  return it.slot === 'armadura' ? 'shield' : 'ring';
}

// Ícone no canvas, centralizado em (x, y)
const ICON_PATHS = {};
function drawIco(name, x, y, size, color, outline = true) {
  const d = ICONS[name];
  if (!d || typeof Path2D === 'undefined') return;
  const p = ICON_PATHS[name] || (ICON_PATHS[name] = new Path2D(d));
  const k = size / 24;
  ctx.save();
  ctx.translate(x - size / 2, y - size / 2); ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (outline) { ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 5; ctx.stroke(p); }
  ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke(p);
  ctx.restore();
}
