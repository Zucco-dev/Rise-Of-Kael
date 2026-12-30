/* =========================================================
   RISE OF KAEL — scenery.js
   Cenário: o chão de cada zona é pintado UMA vez numa imagem
   (calçamento, folhas, rachaduras, lajotas...) e os objetos
   (casas, poço, barris, tocos, estátuas...) são desenhados aqui.
   ========================================================= */

function zoneTheme(Z) {
  if (Z.theme) return Z.theme;
  if (Z.safe) return 'vila';
  if (Z.endless) return 'abismo';
  return { tree: 'floresta', rock: 'caverna', cactus: 'deserto', pillar: 'castelo' }[Z.obstacle];
}

// Mistura uma cor hex com preto (k<0) ou branco (k>0)
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  r = Math.round(r + (t - r) * a); g = Math.round(g + (t - g) * a); b = Math.round(b + (t - b) * a);
  return `rgb(${r},${g},${b})`;
}

// ---------- Chão pintado ----------
function makeGround(w) {
  const cv = document.createElement('canvas');
  cv.width = w.w; cv.height = w.h;
  const g = cv.getContext('2d');
  const Z = w.Z, theme = zoneTheme(Z);
  const ell = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fill(); };

  g.fillStyle = Z.ground; g.fillRect(0, 0, w.w, w.h);
  // Textura: manchas suaves claras e escuras
  for (let i = 0; i < w.w * w.h / 1800; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    ell(rand(0, w.w), rand(0, w.h), rand(8, 40), rand(5, 24), rand(0, TAU));
  }
  g.fillStyle = Z.patch;
  for (const p of w.patches) ell(p.x, p.y, p.rx, p.ry);

  if (theme === 'vila') groundVila(g, w);
  else if (theme === 'floresta') groundFloresta(g, w);
  else if (theme === 'casa') { paintCasa(g, w); return cv; }
  else if (theme === 'masmorra') { paintDungeon(g, w); return cv; }
  else if (theme === 'caverna') groundCaverna(g, w);
  else if (theme === 'deserto') groundDeserto(g, w);
  else if (theme === 'castelo') groundCastelo(g, w);
  else groundAbismo(g, w);
  if (Z.open && theme !== 'floresta') paintOpen(g, w);
  if (w.landmark) paintLandmark(g, w.landmark);

  // Tufos de capim e flores
  g.lineCap = 'round';
  for (const t of w.tufts) {
    if (t.flower) {
      g.fillStyle = t.flower;
      for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ell(t.x + Math.cos(a) * 2.2, t.y + Math.sin(a) * 2.2, 1.8, 1.8); }
      g.fillStyle = '#e8d070'; ell(t.x, t.y, 1.2, 1.2);
    } else {
      g.strokeStyle = shade(Z.tuft, rand(-0.25, 0.2)); g.lineWidth = rand(1.4, 2.2);
      g.beginPath();
      const n = 3 + (Math.random() * 3 | 0);
      for (let k = 0; k < n; k++) { const dx = (k - n / 2) * 2.2; g.moveTo(t.x + dx, t.y); g.quadraticCurveTo(t.x + dx * 1.4, t.y - 5, t.x + dx * 2 + rand(-2, 2), t.y - rand(6, 11)); }
      g.stroke();
    }
  }
  // Borda escura do mapa
  const edge = 40;
  for (const [x, y, ww, hh, gx0, gy0, gx1, gy1] of [[0, 0, w.w, edge, 0, 0, 0, edge], [0, w.h - edge, w.w, edge, 0, w.h, 0, w.h - edge], [0, 0, edge, w.h, 0, 0, edge, 0], [w.w - edge, 0, edge, w.h, w.w, 0, w.w - edge, 0]]) {
    const gr = g.createLinearGradient(gx0, gy0, gx1, gy1);
    gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x, y, ww, hh);
  }
  return cv;
}

// Pedras de calçamento dentro de um retângulo (ou círculo)
function cobbles(g, x0, y0, x1, y1, inside) {
  const pal = ['#4c463e', '#564d43', '#423d36', '#5e5548', '#4a4038'];
  for (let y = y0; y < y1; y += 15) {
    const off = ((y - y0) / 15 % 2) * 9;
    for (let x = x0 - off; x < x1; x += 18) {
      const cx = x + rand(-1.5, 1.5) + 9, cy = y + rand(-1, 1) + 7;
      if (inside && !inside(cx, cy)) continue;
      if (cx < x0 || cx > x1) continue;
      const ww = rand(14, 17), hh = rand(11, 13);
      g.fillStyle = '#1c1915'; g.beginPath(); g.roundRect ? g.roundRect(cx - ww / 2 - 1, cy - hh / 2 - 1, ww + 2, hh + 2, 4) : g.rect(cx - ww / 2, cy - hh / 2, ww, hh); g.fill();
      g.fillStyle = pal[Math.random() * pal.length | 0]; g.beginPath(); g.roundRect ? g.roundRect(cx - ww / 2, cy - hh / 2, ww, hh, 4) : g.rect(cx - ww / 2, cy - hh / 2, ww, hh); g.fill();
      g.fillStyle = 'rgba(255,240,210,0.07)'; g.fillRect(cx - ww / 2 + 2, cy - hh / 2 + 1, ww - 4, 2.5);
      if (Math.random() < 0.15) { g.fillStyle = 'rgba(60,80,40,0.5)'; g.fillRect(cx - ww / 2, cy + hh / 2 - 2, ww * 0.6, 2.5); }
    }
  }
}

function groundVila(g, w) {
  const cx = w.w / 2;
  // Base de terra batida das ruas
  g.fillStyle = '#2e2922';
  const roads = [[cx - 56, 170, 112, w.h - 170], [140, 690, w.w - 280, 110], [190, 550, w.w - 380, 80]];
  for (const [x, y, ww, hh] of roads) g.fillRect(x - 6, y - 6, ww + 12, hh + 12);
  g.beginPath(); g.arc(cx, 420, 168, 0, TAU); g.fill();
  for (const [x, y, ww, hh] of roads) cobbles(g, x, y, x + ww, y + hh);
  cobbles(g, cx - 160, 260, cx + 160, 580, (x, y) => Math.hypot(x - cx, (y - 420)) < 158);
  // Caminhos de terra até as portas das casas
  g.strokeStyle = '#3a3128'; g.lineWidth = 26; g.lineCap = 'round';
  for (const h of w.obstacles.filter(o => o.type === 'house')) {
    g.beginPath(); g.moveTo(h.x + h.w / 2, h.y + h.h + 4);
    g.quadraticCurveTo(h.x + h.w / 2, h.y + h.h + 80, h.x + h.w / 2 < cx ? cx - 70 : cx + 70, 330); g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2;
  // Canteiros de flores na frente das casas
  for (const h of w.obstacles.filter(o => o.type === 'house')) {
    for (const side of [h.x + 6, h.x + h.w - 46]) {
      g.fillStyle = '#2a1e16'; g.fillRect(side, h.y + h.h + 6, 40, 12);
      for (let i = 0; i < 7; i++) {
        g.fillStyle = pick(['#c0485a', '#d8b048', '#9a6ac8', '#e8e0d0']);
        g.beginPath(); g.arc(side + 4 + i * 5.3, h.y + h.h + 10 + rand(-2, 2), 2.2, 0, TAU); g.fill();
      }
    }
  }
}

function groundFloresta(g, w) {
  paintOpen(g, w);   // estradas e o chão de cada lugar
  // Folhas secas, musgo e pedrinhas
  for (let i = 0; i < w.w * w.h / 900; i++) {
    const x = rand(0, w.w), y = rand(0, w.h);
    g.fillStyle = pick(['rgba(120,70,30,0.5)', 'rgba(150,100,40,0.45)', 'rgba(90,40,30,0.45)', 'rgba(60,90,40,0.4)']);
    g.beginPath(); g.ellipse(x, y, rand(2, 4), rand(1, 2), rand(0, TAU), 0, TAU); g.fill();
  }
  // Musgo: vários pontinhos agrupados em vez de manchas chapadas
  for (let i = 0; i < 70; i++) {
    const mx = rand(0, w.w), my = rand(0, w.h), r = rand(25, 70);
    for (let k = 0; k < 40; k++) {
      const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r;
      g.fillStyle = `rgba(${60 + rand(0, 30) | 0},${100 + rand(0, 40) | 0},50,${rand(0.08, 0.2)})`;
      g.beginPath(); g.ellipse(mx + Math.cos(a) * d, my + Math.sin(a) * d * 0.6, rand(3, 9), rand(2, 5), rand(0, TAU), 0, TAU); g.fill();
    }
  }
  pebbles(g, w, 300, ['#4a4a40', '#5a5848', '#3a3a32']);
  // Anéis de cogumelos
  for (let i = 0; i < 14; i++) {
    const x = rand(100, w.w - 100), y = rand(100, w.h - 100), r = rand(18, 34);
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU, mx = x + Math.cos(a) * r, my = y + Math.sin(a) * r * 0.6;
      g.fillStyle = '#d8ccb0'; g.fillRect(mx - 1, my - 3, 2, 4);
      g.fillStyle = pick(['#a83a2a', '#c8a050', '#8a5aa0']); g.beginPath(); g.ellipse(mx, my - 3, 3.5, 2.2, 0, Math.PI, 0); g.fill();
    }
  }
}

function pebbles(g, w, n, pal) {
  for (let i = 0; i < n; i++) {
    const x = rand(0, w.w), y = rand(0, w.h), r = rand(2, 5);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + 1, y + 1.5, r, r * 0.7, 0, 0, TAU); g.fill();
    g.fillStyle = pick(pal); g.beginPath(); g.ellipse(x, y, r, r * 0.7, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.25, 0, 0, TAU); g.fill();
  }
}
function cracks(g, w, n, color, width) {
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    let x = rand(0, w.w), y = rand(0, w.h), a = rand(0, TAU);
    g.beginPath(); g.moveTo(x, y);
    const steps = 3 + (Math.random() * 6 | 0);
    for (let k = 0; k < steps; k++) {
      a += rand(-0.8, 0.8); x += Math.cos(a) * rand(10, 30); y += Math.sin(a) * rand(10, 30); g.lineTo(x, y);
      if (Math.random() < 0.3) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.2) * 14, y + Math.sin(a + 1.2) * 14); g.moveTo(x, y); }
    }
    g.stroke();
  }
}

function groundCaverna(g, w) {
  // Placas de rocha e rachaduras
  for (let i = 0; i < 120; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(60,56,72,0.35)' : 'rgba(10,8,14,0.35)';
    const x = rand(0, w.w), y = rand(0, w.h), r = rand(30, 90);
    g.beginPath();
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; g.lineTo(x + Math.cos(a) * r * rand(0.7, 1.1), y + Math.sin(a) * r * 0.6 * rand(0.7, 1.1)); }
    g.fill();
  }
  cracks(g, w, 160, 'rgba(0,0,0,0.55)', 2);
  pebbles(g, w, 400, ['#3a3644', '#46415a', '#2e2a38']);
  // Poças d'água
  for (let i = 0; i < 26; i++) {
    const x = rand(80, w.w - 80), y = rand(80, w.h - 80), rx = rand(20, 50);
    g.fillStyle = '#0c141e'; g.beginPath(); g.ellipse(x, y, rx, rx * 0.45, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(120,180,220,0.25)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, rx, rx * 0.45, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
  }
  // Musgo brilhante
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(90,220,255,${rand(0.15, 0.45)})`; g.beginPath(); g.arc(rand(0, w.w), rand(0, w.h), rand(0.8, 1.8), 0, TAU); g.fill(); }
}

function groundDeserto(g, w) {
  // Ondulações de areia
  g.lineCap = 'round';
  for (let i = 0; i < w.w * w.h / 4000; i++) {
    const x = rand(0, w.w), y = rand(0, w.h), len = rand(30, 90);
    g.strokeStyle = Math.random() < 0.6 ? 'rgba(120,96,70,0.35)' : 'rgba(30,22,14,0.3)'; g.lineWidth = rand(1, 2.5);
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + len * 0.3, y - 6, x + len * 0.6, y + 6, x + len, y); g.stroke();
  }
  // Terra rachada
  for (let i = 0; i < 18; i++) {
    const x = rand(100, w.w - 100), y = rand(100, w.h - 100), r = rand(60, 120);
    g.fillStyle = 'rgba(70,52,38,0.45)'; g.beginPath(); g.ellipse(x, y, r, r * 0.6, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(20,14,8,0.6)'; g.lineWidth = 1.5;
    for (let k = 0; k < 10; k++) {
      let px = x + rand(-r, r) * 0.7, py = y + rand(-r, r) * 0.4;
      g.beginPath(); g.moveTo(px, py);
      for (let s = 0; s < 4; s++) { px += rand(-18, 18); py += rand(-12, 12); g.lineTo(px, py); }
      g.stroke();
    }
  }
  pebbles(g, w, 260, ['#5a4a38', '#4a3c2c', '#6a5640']);
  // Ossinhos
  for (let i = 0; i < 60; i++) {
    const x = rand(0, w.w), y = rand(0, w.h), a = rand(0, TAU);
    g.save(); g.translate(x, y); g.rotate(a);
    g.strokeStyle = 'rgba(210,200,180,0.5)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.stroke();
    g.restore();
  }
}

function groundCastelo(g, w) {
  // Lajotas de pedra
  const tw = 64, th = 46;
  for (let y = 0; y < w.h; y += th) {
    const off = (y / th % 2) * tw / 2;
    for (let x = -off; x < w.w; x += tw) {
      if (Math.random() < 0.04) continue;   // lajota faltando
      const c = shade('#2c2836', rand(-0.25, 0.12));
      g.fillStyle = c; g.fillRect(x + 2, y + 2, tw - 4, th - 4);
      g.fillStyle = 'rgba(255,255,255,0.04)'; g.fillRect(x + 2, y + 2, tw - 4, 3);
      g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 2, y + th - 6, tw - 4, 4);
      if (Math.random() < 0.2) {
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 1.2; g.beginPath();
        g.moveTo(x + rand(5, tw - 5), y + 3); g.lineTo(x + rand(10, tw - 10), y + th / 2); g.lineTo(x + rand(5, tw - 5), y + th - 3); g.stroke();
      }
    }
  }
  // Tapete vermelho gasto do portal até o fundo
  const cy = w.h / 2;
  g.fillStyle = '#4a1418'; g.fillRect(40, cy - 46, w.w - 80, 92);
  g.fillStyle = '#5e1a20'; g.fillRect(40, cy - 38, w.w - 80, 76);
  g.strokeStyle = '#8a6a2a'; g.lineWidth = 3; g.strokeRect(40, cy - 42, w.w - 80, 84);
  for (let x = 80; x < w.w - 80; x += 120) { g.fillStyle = 'rgba(138,106,42,0.5)'; g.beginPath(); g.moveTo(x, cy); g.lineTo(x + 14, cy - 14); g.lineTo(x + 28, cy); g.lineTo(x + 14, cy + 14); g.fill(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(rand(40, w.w - 40), cy + rand(-40, 40), rand(10, 40), rand(6, 14), 0, 0, TAU); g.fill(); }
  // Manchas escuras
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(70,10,14,0.35)'; g.beginPath(); g.ellipse(rand(0, w.w), rand(0, w.h), rand(8, 26), rand(5, 14), rand(0, TAU), 0, TAU); g.fill(); }
  pebbles(g, w, 200, ['#3a3646', '#2a2632', '#46425a']);
}

function groundAbismo(g, w) {
  groundCaverna(g, w);
  // Veias roxas brilhantes
  cracks(g, w, 70, 'rgba(160,80,255,0.25)', 6);
  cracks(g, w, 70, 'rgba(200,140,255,0.55)', 1.5);
}

// ---------- Vila: objetos ----------
function decorateVila(w) {
  const cx = w.w / 2;
  const add = o => w.obstacles.push(o);
  w.obstacles.forEach((o, i) => { if (o.type === 'house') o.variant = i % 4; });
  // Muralha no fundo
  add({ shape: 'rect', type: 'wall', x: 0, y: 0, w: w.w, h: 44 });
  add({ type: 'well', x: cx + 240, y: 330, r: 26 });
  add({ type: 'cart', x: 560, y: 320, r: 30 });
  for (const [x, y] of [[392, 478], [410, 500], [180, 500]]) add({ type: 'barrel', x, y, r: 11 });
  for (const [x, y] of [[214, 470], [1120, 500], [1140, 478]]) add({ type: 'crate', x, y, r: 12 });
  add({ type: 'hay', x: 100, y: 330, r: 22 });
  add({ type: 'woodpile', x: 1330, y: 300, r: 22 });
  add({ type: 'forge', x: 1280, y: 345, r: 26 });
  add({ type: 'anvil', x: 1185, y: 375, r: 12 });
  for (const [x, y] of [[cx - 150, 330], [cx + 150, 330]]) add({ type: 'bench', x, y, r: 14 });
  for (const h of w.obstacles.filter(o => o.type === 'house')) {
    add({ type: 'bush', x: h.x - 8, y: h.y + h.h + 6, r: 14, size: rand(0.8, 1.1) });
    add({ type: 'bush', x: h.x + h.w + 8, y: h.y + h.h + 6, r: 14, size: rand(0.8, 1.1) });
  }
  for (const x of [130, 1270]) add({ type: 'banner', x, y: 660, r: 6, color: x < 700 ? '#7a1e1e' : '#1e3a6a' });
  villageProgress(w, add);
}

// A vila muda conforme os chefes caem
function villageProgress(w, add) {
  const cx = w.w / 2, B = S.bosses || {};
  const free = (x, y, r) => !w.obstacles.some(o => o.shape === 'rect' ? (x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r) : Math.hypot(o.x - x, o.y - y) < (o.r || 10) + r + 6);
  if (!B.reiSlime) {
    // Antes do primeiro chefe: entulho e madeira quebrada pela vila
    for (const [x, y] of [[300, 300], [980, 300], [560, 640], [880, 700], [1200, 260]]) add({ type: 'rubble', x, y, r: 10, size: 1.1, noCollide: true, deco: true, rot: rand(0, TAU) });
    w.boarded = true;
  } else {
    // Rei Slime caiu: canteiros floridos em volta da fonte
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add({ type: 'flowerpot', x: cx + Math.cos(a) * 92, y: 420 + Math.sin(a) * 70 + 6, r: 8, noCollide: true, color: ['#e05a7a', '#f0c040', '#9a6af0', '#f08040'][i % 4] }); }
  }
  if (B.golemAnciao) {
    // Golem caiu: mais lampiões acesos na estrada
    for (const [x, y] of [[cx - 260, 700], [cx + 260, 700], [cx - 400, 470], [cx + 400, 470]]) if (free(x, y, 8)) add({ type: 'lamp', x, y, r: 6 });
  }
  if (B.escorpiaoRei) {
    // Escorpião caiu: varal de bandeirinhas sobre a praça
    add({ type: 'bunting', x: cx, y: 250, r: 1, noCollide: true, ax: cx - 330, ay: 230, bx: cx + 330, by: 230 });
    add({ type: 'bunting', x: cx, y: 520, r: 1, noCollide: true, ax: cx - 250, ay: 500, bx: cx + 250, by: 500 });
  }
  if (B.lordeSombrio) {
    // Lorde caiu: estátua do Kael e fogos à noite
    for (const [x, y] of [[cx - 220, 580], [cx + 220, 580], [cx - 320, 600], [cx + 330, 600]]) if (free(x, y, 24)) { add({ type: 'kaelStatue', x, y, r: 20 }); break; }
    w.festival = true;
  }
}

// ---------- Zonas: objetos extras ----------
function decorateZone(w, portal) {
  const theme = zoneTheme(w.Z);
  const kinds = {
    floresta: ['stump', 'stump', 'bush', 'bush', 'log', 'fern', 'fern', 'shroom'],
    caverna: ['stalagmite', 'stalagmite', 'crystals', 'boulders'],
    deserto: ['deadbush', 'deadbush', 'ruin', 'skullbig', 'boulders'],
    castelo: ['statue', 'brazier', 'rubble', 'rubble', 'banner', 'bonepile'],
    abismo: ['shard', 'shard', 'crystals', 'rubble'],
  }[theme];
  addLandmark(w, portal, theme);
  const n = Math.round(w.w * w.h / 70000);
  let tries = 0, made = 0;
  while (made < n && tries < 3000) {
    tries++;
    const x = rand(60, w.w - 60), y = rand(90, w.h - 40);
    if (Math.hypot(x - portal.x, y - portal.y) < 220 || (w.reserved && w.reserved(x, y))) continue;
    if (w.obstacles.some(o => !o.noCollide && Math.hypot((o.shape === 'rect' ? o.x + o.w / 2 : o.x) - x, (o.shape === 'rect' ? o.y + o.h / 2 : o.y) - y) < 80)) continue;
    const type = pick(kinds);
    const flat = type === 'fern' || type === 'shroom' || type === 'rubble' || type === 'bonepile';
    w.obstacles.push({ type, x, y, r: { stump: 14, bush: 16, log: 18, stalagmite: 16, crystals: 14, boulders: 20, deadbush: 10, ruin: 20, skullbig: 18, statue: 20, brazier: 14, banner: 8, shard: 14 }[type] || 10,
      size: rand(0.85, 1.2), flip: Math.random() < 0.5, noCollide: flat || undefined, deco: flat || undefined, rot: rand(0, TAU),
      color: pick(['#7a1e1e', '#3a1e5a', '#1e3a2a']) });
    made++;
  }
  // Árvores da floresta: metade vira pinheiro
  if (theme === 'floresta') for (const o of w.obstacles) if (o.type === 'tree' && !o.dead && Math.random() < 0.45) o.pine = true;
}

// Objetos rasteiros (sem colisão), desenhados com o chão
function drawFlatDeco(o) {
  const s = o.size || 1;
  switch (o.type) {
    default:
      if (o.type !== 'bunting') drawProp(o);
      break;
    case 'fern':
      ctx.strokeStyle = '#2a4a2a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.38;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.quadraticCurveTo(o.x + Math.cos(a) * 10 * s, o.y + Math.sin(a) * 14 * s, o.x + Math.cos(a) * 18 * s, o.y + Math.sin(a) * 12 * s + 4); ctx.stroke();
      }
      break;
    case 'shroom':
      for (const [dx, dy, k] of [[0, 0, 1], [7, 3, 0.7], [-6, 4, 0.6]]) {
        R(o.x + dx - 1.5 * k, o.y + dy - 7 * k, 3 * k, 7 * k, 1, '#d8ccb0', 0.8);
        shape('#b8382a', () => ctx.ellipse(o.x + dx, o.y + dy - 7 * k, 6 * k, 4 * k, 0, Math.PI, 0), 1);
        ctx.fillStyle = '#f0e0d0'; circle(o.x + dx - 2 * k, o.y + dy - 9 * k, 1);
      }
      addGlow(o.x, o.y - 6, 22, '#ff6a4a', 0.12);
      break;
    case 'rubble':
      for (let k = 0; k < 6; k++) {
        const a = o.rot + k, d = 6 + k * 2;
        const px = o.x + Math.cos(a) * d, py = o.y + Math.sin(a) * d * 0.5;
        Poly([px - 5, py + 2, px - 3, py - 4, px + 4, py - 3, px + 5, py + 2], shade('#4a4658', (k % 3) * 0.08 - 0.05), 1);
      }
      break;
    case 'bonepile':
      for (let k = 0; k < 5; k++) {
        ctx.save(); ctx.translate(o.x + Math.cos(o.rot + k * 1.3) * 7, o.y + Math.sin(o.rot + k * 1.3) * 4); ctx.rotate(o.rot + k);
        ctx.strokeStyle = '#bdb5a5'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-7, 0); ctx.lineTo(7, 0); ctx.stroke();
        ctx.restore();
      }
      C(o.x, o.y - 4, 5, '#cdc5b5', 1);
      ctx.fillStyle = '#111'; circle(o.x - 2, o.y - 5, 1.3); circle(o.x + 2, o.y - 5, 1.3);
      break;
  }
}

// ---------- Árvores ----------
function drawTree(o) {
  const s = o.size || 1;
  if (o.pine) {
    shadow(o.x, o.y + 4, 24 * s, 8 * s);
    R(o.x - 4 * s, o.y - 18 * s, 8 * s, 22 * s, 2, '#2a1c12');
    const tiers = [[0, 30, '#132218'], [-22, 25, '#182a1c'], [-42, 19, '#1c3222'], [-60, 12, '#22382a']];
    for (const [dy, hw, c] of tiers) Poly([o.x - hw * s, o.y + (dy - 8) * s, o.x, o.y + (dy - 40) * s, o.x + hw * s, o.y + (dy - 8) * s], c, 1.5);
    ctx.fillStyle = 'rgba(160,200,140,0.12)';
    for (const [dy, hw] of tiers) { ctx.beginPath(); ctx.moveTo(o.x - 2, o.y + (dy - 38) * s); ctx.lineTo(o.x - hw * 0.6 * s, o.y + (dy - 10) * s); ctx.lineTo(o.x - hw * 0.2 * s, o.y + (dy - 10) * s); ctx.fill(); }
    return;
  }
  shadow(o.x, o.y + 4, 30 * s, 10 * s);
  // Tronco com raízes
  shape('#2a1c14', () => { ctx.moveTo(o.x - 12 * s, o.y + 3); ctx.quadraticCurveTo(o.x - 6 * s, o.y - 6, o.x - 6 * s, o.y - 32 * s); ctx.lineTo(o.x + 6 * s, o.y - 32 * s); ctx.quadraticCurveTo(o.x + 6 * s, o.y - 6, o.x + 13 * s, o.y + 3); ctx.closePath(); }, 1.5);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(o.x - 2 * s, o.y - 4); ctx.lineTo(o.x - 1 * s, o.y - 28 * s); ctx.moveTo(o.x + 3 * s, o.y - 2); ctx.lineTo(o.x + 3 * s, o.y - 20 * s); ctx.stroke();
  // Copa em camadas (escuro embaixo, claro em cima)
  const base = o.x * 7 % 3 < 1 ? '#16241a' : o.x * 7 % 3 < 2 ? '#1a2618' : '#18221e';
  C(o.x - 20 * s, o.y - 36 * s, 18 * s, base, 1.5);
  C(o.x + 20 * s, o.y - 38 * s, 17 * s, base, 1.5);
  C(o.x - 8 * s, o.y - 58 * s, 22 * s, shade(base, 0.06), 1.5);
  C(o.x + 12 * s, o.y - 54 * s, 20 * s, shade(base, 0.08), 1.5);
  C(o.x + 2 * s, o.y - 70 * s, 16 * s, shade(base, 0.12), 1.5);
  ctx.fillStyle = 'rgba(180,220,150,0.09)';
  circle(o.x - 10 * s, o.y - 66 * s, 9 * s); circle(o.x + 8 * s, o.y - 74 * s, 6 * s); circle(o.x - 24 * s, o.y - 42 * s, 6 * s);
}

// ---------- Casas ----------
const ROOFS = ['#5a2a24', '#2a3a52', '#4a2e4e', '#5a4428'];
function drawHouse(o) {
  const v = o.variant || 0, roof = o.ruined ? '#3a3228' : ROOFS[v], x = o.x, y = o.y, w = o.w, h = o.h;
  const wallTop = y + 34, wallH = h - 34;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x + 8, y + h - 2, w, 14);
  // Base de pedra
  R(x - 2, y + h - 16, w + 4, 18, 1, '#3e3a36', 1.5);
  for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#4a4540' : '#35312d'; ctx.fillRect(x + i * (w / 9) + 1, y + h - 14 + (i % 2) * 7, w / 9 - 2, 6); }
  // Parede de reboco
  R(x, wallTop, w, wallH - 14, 0, '#6a5e4c', 2);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let i = 0; i < 8; i++) ctx.fillRect(x + (i * 37) % (w - 14) + 4, wallTop + (i * 23) % (wallH - 24) + 4, 10, 6);
  // Enxaimel (vigas de madeira)
  const beam = (x1, y1, x2, y2) => line(x1, y1, x2, y2, '#2a1c12', 5);
  beam(x + 2, wallTop, x + 2, y + h - 14); beam(x + w - 2, wallTop, x + w - 2, y + h - 14);
  beam(x, wallTop + 2, x + w, wallTop + 2); beam(x, y + h - 16, x + w, y + h - 16);
  beam(x + w * 0.33, wallTop, x + w * 0.33, y + h - 14); beam(x + w * 0.67, wallTop, x + w * 0.67, y + h - 14);
  beam(x + 4, y + h - 16, x + w * 0.33 - 2, wallTop + 26); beam(x + w - 4, y + h - 16, x + w * 0.67 + 2, wallTop + 26);
  // Chaminé (atrás do telhado)
  const chx = v % 2 ? x + w * 0.22 : x + w * 0.72;
  R(chx, y - 14, 18, 36, 1, '#46403a', 1.5);
  ctx.fillStyle = '#2e2a26'; ctx.fillRect(chx - 2, y - 18, 22, 6);
  if (!o.ruined) for (let i = 0; i < 4; i++) {
    const t = (Game.time * 0.35 + i / 4) % 1;
    ctx.fillStyle = `rgba(140,135,130,${0.28 * (1 - t)})`;
    circle(chx + 9 + Math.sin(t * 6 + i) * 6 + t * 14, y - 22 - t * 60, 5 + t * 9);
  }
  // Telhado de telhas
  const ry0 = y + 42, peak = y - 26;
  Poly([x - 16, ry0, x + w / 2, peak, x + w + 16, ry0], roof, 2);
  ctx.save();
  ctx.beginPath(); ctx.moveTo(x - 16, ry0); ctx.lineTo(x + w / 2, peak); ctx.lineTo(x + w + 16, ry0); ctx.closePath(); ctx.clip();
  for (let yy = peak + 8, row = 0; yy < ry0 + 6; yy += 9, row++) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x - 20, yy, w + 40, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let xx = x - 20 + (row % 2) * 8; xx < x + w + 20; xx += 16) ctx.fillRect(xx, yy - 7, 2, 7);
  }
  const lg = ctx.createLinearGradient(x, peak, x + w, ry0);
  lg.addColorStop(0, 'rgba(255,230,200,0.10)'); lg.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = lg; ctx.fillRect(x - 20, peak, w + 40, ry0 - peak);
  ctx.restore();
  line(x - 16, ry0, x + w / 2, peak, '#1a100a', 4); line(x + w / 2, peak, x + w + 16, ry0, '#1a100a', 4);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x - 12, ry0, w + 24, 5);
  // Janelas com floreira
  for (const wx of [x + 14, x + w - 42]) {
    const wy = wallTop + 22;
    if (o.ruined) {
      // Abandonada: janela escura com tábuas pregadas
      R(wx - 3, wy - 3, 34, 30, 1, '#2a1c12', 1); ctx.fillStyle = '#0a0806'; ctx.fillRect(wx, wy, 28, 24);
      line(wx - 4, wy + 3, wx + 32, wy + 18, '#5a4630', 6); line(wx - 4, wy + 20, wx + 32, wy + 8, '#4a3826', 6);
      continue;
    }
    R(wx - 3, wy - 3, 34, 30, 1, '#2a1c12', 1);
    const gl = ctx.createLinearGradient(0, wy, 0, wy + 24);
    gl.addColorStop(0, '#ffd27a'); gl.addColorStop(1, '#e08a2a');
    ctx.fillStyle = gl; ctx.fillRect(wx, wy, 28, 24);
    ctx.fillStyle = '#2a1c12'; ctx.fillRect(wx + 13, wy, 2, 24); ctx.fillRect(wx, wy + 11, 28, 2);
    R(wx - 9, wy - 3, 6, 30, 1, shade(roof, -0.1), 1); R(wx + 31, wy - 3, 6, 30, 1, shade(roof, -0.1), 1);
    R(wx - 4, wy + 26, 36, 6, 1, '#4a3020', 1);
    for (let k = 0; k < 6; k++) { ctx.fillStyle = ['#c0485a', '#d8b048', '#e8e0d0'][k % 3]; circle(wx + 1 + k * 5.5, wy + 25, 2.2); }
    addLight(wx + 14, wy + 12, 120, 0.8);
    addGlow(wx + 14, wy + 12, 42, '#ffaa3a', 0.35);
  }
  // Porta em arco
  const dx = x + w / 2 - 15, dy = y + h - 50;
  shape('#3a2416', () => { ctx.moveTo(dx, dy + 50); ctx.lineTo(dx, dy + 12); ctx.quadraticCurveTo(dx + 15, dy - 6, dx + 30, dy + 12); ctx.lineTo(dx + 30, dy + 50); ctx.closePath(); }, 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(dx + k * 7.5, dy + 6); ctx.lineTo(dx + k * 7.5, dy + 50); ctx.stroke(); }
  ctx.fillStyle = '#8a7a5a'; ctx.fillRect(dx + 2, dy + 18, 10, 2); ctx.fillRect(dx + 2, dy + 38, 10, 2);
  ctx.fillStyle = '#d8a54a'; circle(dx + 24, dy + 30, 1.8);
  if (o.ruined) { shape('#0a0806', () => ctx.ellipse(x + w * 0.66, y + 14, 17, 11, 0.5, 0, TAU), 2); return; }
  if (o.kael) drawKaelHouse(o);
  // Lanterna ao lado da porta
  R(dx + 34, dy + 4, 8, 10, 1, '#1a1612', 1); ctx.fillStyle = '#ffcf6a'; ctx.fillRect(dx + 36, dy + 6, 4, 6);
  addLight(dx + 38, dy + 9, 110, 0.7); addGlow(dx + 38, dy + 9, 26, '#ffb04a', 0.4);
  // Placa pendurada (casas 0 e 2)
  if (v === 0 || v === 2) {
    const sx = x + (v === 0 ? w + 2 : -30);
    line(sx, wallTop + 6, sx + 28, wallTop + 6, '#1a1612', 3);
    R(sx + 2, wallTop + 10, 26, 18, 2, '#5a3a22', 1.5);
    drawIco(v === 0 ? 'hammer' : 'potion', sx + 15, wallTop + 19, 13, '#e8c890', false);
  }
}

// ---------- Fonte, banca, quadro ----------
function drawFountain(o) {
  shadow(o.x, o.y + 12, o.r + 16, 16);
  // Bacia octogonal
  const pts = [], pts2 = [];
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + Math.PI / 8; pts.push(o.x + Math.cos(a) * (o.r + 12), o.y + Math.sin(a) * (o.r * 0.72 + 8)); pts2.push(o.x + Math.cos(a) * (o.r + 2), o.y - 3 + Math.sin(a) * (o.r * 0.72 - 2)); }
  Poly(pts.map((v, i) => i % 2 ? v + 8 : v), '#35323c', 2);
  Poly(pts, '#5a5664', 2);
  Poly(pts2, '#123048', 1.5);
  // Ondas
  for (let k = 0; k < 3; k++) {
    const t = (Game.time * 0.5 + k / 3) % 1;
    ctx.strokeStyle = `rgba(140,200,255,${0.35 * (1 - t)})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(o.x, o.y - 3, 10 + t * (o.r - 8), (10 + t * (o.r - 8)) * 0.7, 0, 0, TAU); ctx.stroke();
  }
  // Pedestal e estátua do guardião com espada erguida
  R(o.x - 9, o.y - 30, 18, 28, 2, '#4a4654', 1.5);
  R(o.x - 12, o.y - 34, 24, 6, 1, '#5a5664', 1.5);
  shape('#6a6674', () => { ctx.moveTo(o.x - 7, o.y - 34); ctx.lineTo(o.x - 5, o.y - 58); ctx.lineTo(o.x + 5, o.y - 58); ctx.lineTo(o.x + 7, o.y - 34); ctx.closePath(); }, 1.5);
  C(o.x, o.y - 63, 5.5, '#6a6674', 1.5);
  line(o.x + 4, o.y - 56, o.x + 9, o.y - 66, '#6a6674', 3);
  line(o.x + 9, o.y - 66, o.x + 9, o.y - 92, '#8a8894', 3);
  line(o.x + 4, o.y - 69, o.x + 14, o.y - 69, '#6a6674', 2.5);
  // Jatos d'água
  ctx.strokeStyle = 'rgba(130,200,255,0.55)'; ctx.lineWidth = 2;
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(o.x + k * 8, o.y - 30); ctx.quadraticCurveTo(o.x + k * 24, o.y - 40, o.x + k * 30, o.y - 4); ctx.stroke(); }
  ctx.fillStyle = 'rgba(110,190,255,0.7)';
  for (let i = 0; i < 4; i++) circle(o.x + (i % 2 ? 1 : -1) * (22 + Math.sin(Game.time * 4 + i) * 4), o.y - 20 + ((Game.time * 40 + i * 9) % 18), 1.8);
  addGlow(o.x, o.y - 4, 70, '#3a8acc', 0.3);
  addLight(o.x, o.y, 130, 0.55);
}

function drawStall(o) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(o.x + 4, o.y + o.h - 2, o.w, 10);
  // Postes
  R(o.x + 4, o.y - 54, 7, 56, 1, '#2a1c12', 1.2); R(o.x + o.w - 11, o.y - 54, 7, 56, 1, '#2a1c12', 1.2);
  // Balcão de tábuas
  R(o.x, o.y, o.w, o.h, 1, '#5a3a22', 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
  for (let yy = o.y + 10; yy < o.y + o.h; yy += 10) { ctx.beginPath(); ctx.moveTo(o.x, yy); ctx.lineTo(o.x + o.w, yy); ctx.stroke(); }
  R(o.x - 4, o.y - 4, o.w + 8, 8, 1, '#6e4a2a', 1.5);
  // Mercadorias
  drawPotionIcon(o.x + 22, o.y - 12, 1); drawPotionIcon(o.x + 34, o.y - 10, 0.85);
  R(o.x + 48, o.y - 16, 18, 12, 1, '#7a5a30', 1); drawCoinIcon(o.x + 82, o.y - 9, 5); drawCoinIcon(o.x + 90, o.y - 10, 5);
  shape('#8a7a5a', () => ctx.ellipse(o.x + 104, o.y - 10, 9, 8, 0, 0, TAU), 1.2);
  // Toldo listrado com babado
  const ax = o.x - 10, aw = o.w + 20, ay = o.y - 70;
  for (let i = 0; i < 6; i++) {
    const sx = ax + i * aw / 6;
    Poly([sx, ay, sx + aw / 6, ay, sx + aw / 6 + 2, ay + 18, sx - 2, ay + 18], i % 2 ? '#d8cbb0' : '#8a1e24', 1.2);
    shape(i % 2 ? '#d8cbb0' : '#8a1e24', () => ctx.arc(sx + aw / 12, ay + 18, aw / 12, 0, Math.PI), 1.2);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(ax, ay + 14, aw, 4);
  // Lampião pendurado
  line(o.x + o.w / 2, ay + 22, o.x + o.w / 2, ay + 32, '#1a1612', 2);
  flame(o.x + o.w / 2, ay + 40, 0.7);
}

function drawBoard(o) {
  R(o.x + 6, o.y - 46, 6, 66, 1, '#2a1c12', 1.2); R(o.x + o.w - 12, o.y - 46, 6, 66, 1, '#2a1c12', 1.2);
  Poly([o.x - 8, o.y - 62, o.x + o.w / 2, o.y - 76, o.x + o.w + 8, o.y - 62], '#4a2e22', 1.5);
  R(o.x - 2, o.y - 62, o.w + 4, 44, 1, '#5a3c26', 1.5);
  const notes = [[6, -56, 20, 24, -0.06], [30, -54, 22, 18, 0.05], [52, -58, 14, 20, 0.1], [28, -34, 16, 13, -0.08]];
  for (const [nx, ny, nw, nh, rot] of notes) {
    ctx.save(); ctx.translate(o.x + nx + nw / 2, o.y + ny + nh / 2); ctx.rotate(rot);
    ctx.fillStyle = '#c8b890'; ctx.fillRect(-nw / 2, -nh / 2, nw, nh);
    ctx.fillStyle = 'rgba(60,40,20,0.6)'; for (let k = 0; k < 3; k++) ctx.fillRect(-nw / 2 + 3, -nh / 2 + 4 + k * 4, nw - 6, 1.2);
    ctx.fillStyle = '#8a1e24'; circle(0, -nh / 2 + 1.5, 1.6);
    ctx.restore();
  }
}

// ---------- Objetos variados ----------
function drawProp(o) {
  const s = o.size || 1, x = o.x, y = o.y;
  switch (o.type) {
    case 'invisible': break;
    case 'flowerpot':
      R(x - 7, y - 8, 14, 9, 2, '#6a3a22', 1.2);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? o.color : '#3a6a2a'; circle(x - 5 + i * 2.5, y - 10 - (i % 2) * 2, 2.6); }
      break;
    case 'bunting': {
      // Corda caída com bandeirinhas balançando
      const n = 14, sag = 26;
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 1.5; ctx.beginPath();
      for (let i = 0; i <= n; i++) { const k = i / n, px = o.ax + (o.bx - o.ax) * k, py = o.ay + (o.by - o.ay) * k + Math.sin(k * Math.PI) * sag; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
      ctx.stroke();
      const cols = ['#c83a3a', '#e8b830', '#3a7ac8', '#3aa860', '#a84ac8'];
      for (let i = 1; i < n; i++) {
        const k = i / n, px = o.ax + (o.bx - o.ax) * k, py = o.ay + (o.by - o.ay) * k + Math.sin(k * Math.PI) * sag, sw = Math.sin(Game.time * 3 + i) * 2;
        Poly([px - 6, py, px + 6, py, px + sw, py + 13], cols[i % cols.length], 1);
      }
      break;
    }
    case 'kaelStatue': {
      shadow(x, y + 6, 30, 8);
      R(x - 22, y - 16, 44, 20, 2, '#4a4652', 2);
      R(x - 17, y - 24, 34, 9, 2, '#5a5664', 1.5);
      ctx.fillStyle = '#c8a050'; ctx.fillRect(x - 12, y - 10, 24, 6);
      const st = '#8a8696';
      Poly([x - 11, y - 24, x - 9, y - 64, x + 9, y - 64, x + 12, y - 24], '#6e6a7a', 1.5);    // capa
      R(x - 9, y - 62, 18, 24, 4, st, 1.5);
      C(x, y - 70, 8, st, 1.5);
      Poly([x - 5, y - 77, x - 12, y - 70, x - 5, y - 66], st, 1);
      // Braço erguendo a espada
      line(x + 8, y - 58, x + 16, y - 78, st, 4);
      Poly([x + 13, y - 80, x + 19, y - 80, x + 17, y - 112, x + 16, y - 116, x + 15, y - 112], '#a8a4b4', 1.2);
      R(x + 10, y - 82, 12, 3, 1, st, 1);
      addGlow(x + 16, y - 108, 18, '#ffd84a', 0.25 + Math.sin(Game.time * 2) * 0.1);
      addLight(x, y - 40, 120, 0.5);
      break;
    }
    case 'palm': {
      shadow(x + 10, y + 4, 30 * s, 8 * s);
      ctx.strokeStyle = '#6a4a2a'; ctx.lineWidth = 7 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 10 * s * (o.flip ? -1 : 1), y - 40 * s, x + 4 * s * (o.flip ? -1 : 1), y - 78 * s); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5;
      for (let i = 1; i < 8; i++) { const yy = y - i * 10 * s; ctx.beginPath(); ctx.moveTo(x - 3, yy); ctx.lineTo(x + 5, yy - 2); ctx.stroke(); }
      const tx = x + 4 * s * (o.flip ? -1 : 1), ty = y - 78 * s, sw = Math.sin(Game.time * 1.5 + x) * 0.06;
      for (let k = 0; k < 7; k++) {
        const a = k / 7 * TAU + sw + 0.3;
        ctx.save(); ctx.translate(tx, ty); ctx.rotate(a);
        shape(k % 2 ? '#3a7a3a' : '#2e6a30', () => { ctx.moveTo(0, 0); ctx.quadraticCurveTo(22 * s, -10 * s, 44 * s, 6 * s); ctx.quadraticCurveTo(22 * s, 2 * s, 0, 0); }, 1.2);
        ctx.restore();
      }
      ctx.fillStyle = '#5a3a1a'; circle(tx - 3, ty + 4, 3.5); circle(tx + 3, ty + 5, 3.5);
      break;
    }
    case 'throne': {
      shadow(x, y + 6, 40, 10);
      R(x - 30, y - 70, 60, 74, 6, '#3a2a3a', 2);
      Poly([x - 30, y - 70, x - 20, y - 92, x - 8, y - 76, x, y - 98, x + 8, y - 76, x + 20, y - 92, x + 30, y - 70], '#c8a050', 1.5);
      R(x - 20, y - 56, 40, 44, 4, '#7a1428', 1.5);
      R(x - 36, y - 26, 12, 30, 3, '#4a3a4a', 1.5); R(x + 24, y - 26, 12, 30, 3, '#4a3a4a', 1.5);
      C(x, y - 82, 5, '#ff3a5a', 1); addGlow(x, y - 82, 30, '#ff3a5a', 0.5);
      break;
    }
    case 'reeds':
      ctx.strokeStyle = '#4a6a2a'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {
        const sw = Math.sin(Game.time * 2 + x * 0.1 + k) * 2, dx = (k - 2.5) * 4;
        ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx + sw, y - 14, x + dx + sw * 1.6, y - 24 - (k % 3) * 4); ctx.stroke();
        if (k % 2) { ctx.fillStyle = '#5a3a1a'; ellipse(x + dx + sw * 1.6, y - 26 - (k % 3) * 4, 2, 5); }
      }
      break;
    case 'wall': {
      R(x, y, o.w, o.h, 0, '#34302e', 2);
      for (let yy = y + 4, r = 0; yy < y + o.h; yy += 12, r++) for (let xx = x - (r % 2) * 14; xx < x + o.w; xx += 28) {
        ctx.fillStyle = shade('#46403a', ((xx * 13 + yy * 7) % 10) / 60 - 0.08); ctx.fillRect(xx + 1, yy, 26, 10);
      }
      for (let xx = x; xx < x + o.w; xx += 40) R(xx + 4, y - 14, 24, 16, 1, '#3e3a36', 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x, y + o.h - 4, o.w, 4);
      break;
    }
    case 'well':
      shadow(x, y + 10, 34, 10);
      E(x, y, 26, 14, '#4a4654', 2); E(x, y - 2, 19, 9, '#081420', 1.5);
      for (let k = 0; k < 10; k++) { const a = Math.PI + k / 9 * Math.PI; ctx.fillStyle = k % 2 ? '#5a5664' : '#3e3a48'; ctx.fillRect(x + Math.cos(a) * 24 - 4, y + 4 + Math.sin(-a) * 0 - 2, 8, 12); }
      R(x - 26, y, 52, 14, 2, '#4a4654', 2);
      R(x - 22, y - 46, 5, 48, 1, '#2a1c12', 1.2); R(x + 17, y - 46, 5, 48, 1, '#2a1c12', 1.2);
      Poly([x - 32, y - 40, x, y - 62, x + 32, y - 40], '#4a2a22', 1.5);
      line(x - 20, y - 36, x + 20, y - 36, '#3a2a1a', 3);
      line(x + 2, y - 36, x + 2, y - 14, '#8a7a5a', 1.5);
      R(x - 3, y - 16, 10, 9, 1, '#5a3a22', 1);
      break;
    case 'cart':
      shadow(x, y + 10, 38, 9);
      R(x - 36, y - 26, 62, 24, 2, '#5a3a22', 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x - 36 + k * 15.5, y - 26); ctx.lineTo(x - 36 + k * 15.5, y - 2); ctx.stroke(); }
      line(x + 24, y - 10, x + 48, y - 2, '#3a2416', 4);
      for (const [hx, hy] of [[-26, -34], [-10, -36], [6, -34]]) shape('#b89a50', () => ctx.ellipse(x + hx, y + hy, 10, 7, 0, 0, TAU), 1.2);
      for (const wx of [x - 24, x + 12]) { C(wx, y, 11, '#3a2416', 2); C(wx, y, 3, '#8a7a5a', 1); ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1.5; for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI; ctx.beginPath(); ctx.moveTo(wx + Math.cos(a) * 10, y + Math.sin(a) * 10); ctx.lineTo(wx - Math.cos(a) * 10, y - Math.sin(a) * 10); ctx.stroke(); } }
      break;
    case 'barrel':
      shadow(x, y + 4, 12, 4);
      R(x - 10, y - 24, 20, 26, 5, '#5a3a22', 1.8);
      ctx.fillStyle = 'rgba(255,220,170,0.1)'; ctx.fillRect(x - 6, y - 22, 4, 22);
      ctx.fillStyle = '#2e2a28'; ctx.fillRect(x - 10, y - 19, 20, 2.5); ctx.fillRect(x - 10, y - 5, 20, 2.5);
      E(x, y - 24, 10, 3.5, '#4a2e1a', 1.2);
      break;
    case 'crate':
      shadow(x, y + 4, 14, 4);
      R(x - 12, y - 22, 24, 24, 1, '#6e4e2c', 1.8);
      ctx.strokeStyle = '#3e2812'; ctx.lineWidth = 2.5; ctx.strokeRect(x - 10, y - 20, 20, 20);
      ctx.beginPath(); ctx.moveTo(x - 10, y - 20); ctx.lineTo(x + 10, y); ctx.stroke();
      break;
    case 'hay':
      shadow(x, y + 6, 26, 7);
      shape('#a8893a', () => { ctx.moveTo(x - 24, y + 2); ctx.quadraticCurveTo(x - 26, y - 26, x, y - 30); ctx.quadraticCurveTo(x + 26, y - 26, x + 24, y + 2); ctx.closePath(); }, 1.8);
      ctx.strokeStyle = 'rgba(80,60,20,0.6)'; ctx.lineWidth = 1;
      for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.moveTo(x - 18 + k * 4.5, y - 2); ctx.lineTo(x - 14 + k * 3.5, y - 22 + Math.abs(k - 4) * 2); ctx.stroke(); }
      line(x - 23, y - 10, x + 23, y - 10, '#6a4a1a', 2);
      break;
    case 'forge': {
      // Forja de pedra com brasas
      shadow(x, y + 6, 30, 8);
      R(x - 26, y - 30, 52, 36, 4, '#4a423c', 2);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x - 24, y - 22 + i * 8, 48, 1.5); }
      R(x - 14, y - 20, 28, 16, 6, '#1a0e08', 1.5);
      const fl = 0.7 + Math.sin(Game.time * 9) * 0.15 + Math.sin(Game.time * 23) * 0.08;
      ctx.fillStyle = `rgba(255,${120 + fl * 60 | 0},40,${fl})`; ellipse(x, y - 8, 11, 5);
      ctx.fillStyle = '#ffd84a'; ellipse(x, y - 9, 5, 2.5);
      R(x - 8, y - 58, 16, 30, 1, '#3a3430', 1.5);
      addLight(x, y - 10, 180, 1);
      addGlow(x, y - 10, 46, '#ff6a2a', 0.5 * fl);
      if (Math.random() < 0.15) particles.push({ x: x + rand(-8, 8), y: y - 14, vx: rand(-15, 15), vy: rand(-70, -30), life: 0.8, max: 0.8, color: '#ffb04a', size: 2, glow: true });
      if (Math.random() < 0.05) particles.push({ x: x + rand(-4, 4), y: y - 60, vx: rand(-6, 6), vy: -20, life: 2, max: 2, color: 'rgba(90,90,90,0.4)', size: 6 });
      break;
    }
    case 'anvil':
      shadow(x, y + 4, 16, 4);
      R(x - 6, y - 8, 12, 12, 1, '#3a2614', 1.5);
      Poly([x - 16, y - 16, x + 10, y - 16, x + 18, y - 13, x + 10, y - 9, x - 12, y - 9], '#5a5a66', 1.5);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x - 14, y - 16, 22, 2);
      break;
    case 'woodpile':
      shadow(x, y + 5, 26, 6);
      for (const [dx, dy] of [[-14, 0], [0, 0], [14, 0], [-7, -10], [7, -10], [0, -20]]) { C(x + dx, y + dy - 6, 7, '#5a3a22', 1.5); ctx.fillStyle = '#a07850'; circle(x + dx, y + dy - 6, 4); ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x + dx, y + dy - 6, 2, 0, TAU); ctx.stroke(); }
      R(x + 18, y - 22, 4, 24, 1, '#6a5a4a', 1); Poly([x + 14, y - 26, x + 26, y - 24, x + 22, y - 18], '#8a8a96', 1);
      break;
    case 'bench':
      shadow(x, y + 4, 22, 5);
      R(x - 22, y - 14, 44, 7, 1, '#6e4a2a', 1.5); R(x - 22, y - 26, 44, 6, 1, '#5a3a22', 1.5);
      R(x - 19, y - 8, 4, 10, 1, '#2a1c12', 1); R(x + 15, y - 8, 4, 10, 1, '#2a1c12', 1);
      break;
    case 'bush':
      shadow(x, y + 4, 18 * s, 6 * s);
      C(x - 9 * s, y - 8 * s, 10 * s, '#1a2c1c', 1.5); C(x + 9 * s, y - 8 * s, 10 * s, '#1a2c1c', 1.5); C(x, y - 15 * s, 12 * s, '#203624', 1.5);
      ctx.fillStyle = 'rgba(180,220,150,0.1)'; circle(x - 3 * s, y - 20 * s, 5 * s);
      if (x % 3 < 1) { ctx.fillStyle = '#b83a4a'; circle(x - 6, y - 12, 1.8); circle(x + 5, y - 16, 1.8); circle(x + 9, y - 8, 1.8); }
      break;
    case 'banner':
      shadow(x, y + 3, 8, 3);
      R(x - 2.5, y - 86, 5, 88, 1, '#2a1c12', 1.2);
      C(x, y - 88, 4, '#d8a54a', 1);
      {
        const wave = Math.sin(Game.time * 2 + x) * 3;
        shape(o.color || '#7a1e1e', () => { ctx.moveTo(x + 2, y - 80); ctx.lineTo(x + 30, y - 80 + wave * 0.3); ctx.lineTo(x + 30 + wave, y - 40); ctx.lineTo(x + 16 + wave * 0.5, y - 48); ctx.lineTo(x + 2, y - 40); ctx.closePath(); }, 1.5);
        drawIco('sword', x + 16 + wave * 0.3, y - 62, 14, '#d8a54a', false);
      }
      break;
    case 'stump':
      shadow(x, y + 4, 18 * s, 6 * s);
      shape('#3a2618', () => { ctx.moveTo(x - 15 * s, y + 2); ctx.lineTo(x - 12 * s, y - 14 * s); ctx.lineTo(x + 12 * s, y - 14 * s); ctx.lineTo(x + 15 * s, y + 2); ctx.closePath(); }, 1.5);
      E(x, y - 14 * s, 12 * s, 5 * s, '#8a6a44', 1.5);
      ctx.strokeStyle = 'rgba(60,30,10,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y - 14 * s, 7 * s, 3 * s, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(x, y - 14 * s, 3 * s, 1.3 * s, 0, 0, TAU); ctx.stroke();
      if (o.flip) { ctx.fillStyle = '#c8a050'; ctx.beginPath(); ctx.ellipse(x + 13 * s, y - 6 * s, 5, 3, 0, Math.PI, 0); ctx.fill(); }
      break;
    case 'log':
      shadow(x, y + 5, 36 * s, 7);
      ctx.save(); ctx.translate(x, y); if (o.flip) ctx.scale(-1, 1);
      R(-34 * s, -16 * s, 64 * s, 16 * s, 7 * s, '#3a2618', 1.5);
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(-28 * s, -12 * s + k * 4 * s); ctx.lineTo(24 * s, -12 * s + k * 4 * s); ctx.stroke(); }
      E(30 * s, -8 * s, 5 * s, 8 * s, '#8a6a44', 1.5);
      ctx.fillStyle = 'rgba(70,120,50,0.7)'; ctx.fillRect(-20 * s, -17 * s, 18 * s, 3);
      ctx.restore();
      break;
    case 'stalagmite':
      shadow(x, y + 4, 18 * s, 6 * s);
      Poly([x - 16 * s, y + 2, x - 6 * s, y - 40 * s, x - 2 * s, y - 56 * s, x + 4 * s, y - 38 * s, x + 16 * s, y + 2], '#2e2a38', 1.8);
      Poly([x - 6 * s, y - 40 * s, x - 2 * s, y - 56 * s, x, y - 20 * s, x - 9 * s, y], '#3e3a4c', 0);
      Poly([x + 10 * s, y + 2, x + 16 * s, y - 22 * s, x + 22 * s, y + 2], '#2a2634', 1.5);
      break;
    case 'crystals': {
      shadow(x, y + 4, 16, 5);
      const col = zoneTheme(world.Z) === 'abismo' ? ['#c86aff', '#8a3acc'] : ['#4ad7ff', '#2a9acc'];
      Poly([x - 12, y + 2, x - 9, y - 20, x - 4, y + 2], col[1], 1.2);
      Poly([x - 5, y + 2, x, y - 34 * s, x + 6, y + 2], col[0], 1.2);
      Poly([x + 4, y + 2, x + 10, y - 18, x + 14, y + 2], col[1], 1.2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x - 1, y - 26 * s, 2, 20);
      addLight(x, y - 12, 120, 0.7); addGlow(x, y - 14, 46, col[0], 0.45);
      break;
    }
    case 'boulders':
      shadow(x, y + 5, 26 * s, 7 * s);
      for (const [dx, dy, r] of [[-10, -4, 13], [10, -2, 11], [0, -16, 10]]) {
        const c = zoneTheme(world.Z) === 'deserto' ? '#5a4a38' : '#34303e';
        Poly([x + (dx - r) * s, y + dy * s, x + (dx - r * 0.6) * s, y + (dy - r) * s, x + (dx + r * 0.5) * s, y + (dy - r * 1.1) * s, x + (dx + r) * s, y + dy * s], c, 1.5);
        ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(x + (dx - r * 0.6) * s, y + (dy - r) * s); ctx.lineTo(x + (dx + r * 0.5) * s, y + (dy - r * 1.1) * s); ctx.lineTo(x + dx * s, y + (dy - r * 0.4) * s); ctx.fill();
      }
      break;
    case 'deadbush':
      shadow(x, y + 3, 14, 4);
      ctx.strokeStyle = '#4a3420'; ctx.lineCap = 'round';
      for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + (k - 3) * 0.35; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 18 * s, y + Math.sin(a) * 22 * s);
        ctx.lineTo(x + Math.cos(a + 0.4) * 24 * s, y + Math.sin(a + 0.4) * 26 * s); ctx.stroke();
      }
      break;
    case 'ruin':
      shadow(x, y + 5, 28, 8);
      R(x - 22, y - 8, 44, 12, 1, '#6a5a44', 1.5);
      R(x - 14, y - 44 * s, 28, 38 * s, 1, '#7a6850', 1.5);
      Poly([x - 14, y - 44 * s, x - 6, y - 52 * s, x + 4, y - 46 * s, x + 14, y - 58 * s, x + 14, y - 44 * s], '#7a6850', 1.5);
      ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let k = 0; k < 3; k++) ctx.fillRect(x - 8 + k * 8, y - 42 * s, 2, 34 * s);
      Poly([x + 20, y + 4, x + 24, y - 8, x + 36, y - 6, x + 34, y + 4], '#6a5a44', 1.2);
      break;
    case 'skullbig':
      shadow(x, y + 4, 24, 6);
      shape('#cdc3ad', () => { ctx.ellipse(x, y - 12, 18 * s, 13 * s, 0, 0, TAU); }, 1.8);
      R(x - 10 * s, y - 4, 20 * s, 8, 2, '#bdb39d', 1.5);
      ctx.fillStyle = '#1a1410'; E(x - 7 * s, y - 13, 4.5 * s, 4 * s, '#1a1410', 0); E(x + 7 * s, y - 13, 4.5 * s, 4 * s, '#1a1410', 0);
      ctx.strokeStyle = '#cdc3ad'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 16 * s, y - 20); ctx.quadraticCurveTo(x - 30 * s, y - 30, x - 26 * s, y - 44); ctx.moveTo(x + 16 * s, y - 20); ctx.quadraticCurveTo(x + 30 * s, y - 30, x + 26 * s, y - 44); ctx.stroke();
      break;
    case 'statue':
      shadow(x, y + 5, 24, 7);
      R(x - 18, y - 14, 36, 16, 1, '#3a3646', 1.8);
      R(x - 14, y - 20, 28, 8, 1, '#46425a', 1.5);
      shape('#55516a', () => { ctx.moveTo(x - 10, y - 20); ctx.lineTo(x - 7, y - 58); ctx.lineTo(x + 7, y - 58); ctx.lineTo(x + 10, y - 20); ctx.closePath(); }, 1.5);
      C(x, y - 65, 7, '#55516a', 1.5);
      if (!o.flip) { line(x - 7, y - 52, x - 16, y - 30, '#55516a', 4); } // braço quebrado do outro lado
      line(x + 9, y - 50, x + 4, y - 20, '#6a6680', 3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x - 3, y - 46, 2, 20);
      break;
    case 'brazier':
      shadow(x, y + 4, 16, 5);
      line(x - 10, y + 2, x - 4, y - 18, '#2a2630', 3); line(x + 10, y + 2, x + 4, y - 18, '#2a2630', 3); line(x, y + 2, x, y - 18, '#2a2630', 3);
      shape('#3a3640', () => { ctx.moveTo(x - 16, y - 26); ctx.lineTo(x + 16, y - 26); ctx.lineTo(x + 10, y - 16); ctx.lineTo(x - 10, y - 16); ctx.closePath(); }, 1.5);
      flame(x - 5, y - 26, 0.9); flame(x + 5, y - 26, 0.8); flame(x, y - 28, 1.1);
      break;
    case 'shard': {
      const bob = Math.sin(Game.time * 2 + x) * 4;
      shadow(x, y + 4, 12, 4);
      Poly([x - 8 * s, y - 20 + bob, x, y - 50 * s + bob, x + 8 * s, y - 20 + bob, x, y - 10 + bob], '#3a1e5a', 1.5);
      ctx.fillStyle = 'rgba(200,140,255,0.5)'; ctx.fillRect(x - 1, y - 42 * s + bob, 2, 22);
      addGlow(x, y - 28 + bob, 40, '#a050ff', 0.4); addLight(x, y - 28, 90, 0.5);
      break;
    }
    case 'fern': case 'shroom': case 'rubble': case 'bonepile':
      drawFlatDeco(o);
      break;
  }
}

// =========================================================
//   Marcos feitos à mão: lago, ponte sobre o abismo, oásis, sala do trono
//   (cada um guarda um baú secreto por perto)
// =========================================================
function addLandmark(w, portal, theme) {
  if (theme === 'abismo') return;
  const at = w.landmarkAt;
  const lx = at ? at.x : Math.round(w.w * rand(0.5, 0.68)), ly = at ? at.y : Math.round(w.h * (Math.random() < 0.5 ? 0.3 : 0.68));
  const L = { type: theme, x: lx, y: ly };
  // Abre espaço: tira o que estiver em cima do marco
  const clear = (rx, ry) => { w.obstacles = w.obstacles.filter(o => o.shape === 'rect' || ((o.x - lx) / rx) ** 2 + ((o.y - ly) / ry) ** 2 > 1); };
  const block = (x, y, r) => w.obstacles.push({ type: 'invisible', x, y, r, lowBlock: true });
  const fillEllipse = (rx, ry) => {
    for (let dx = -rx; dx <= rx; dx += 34) for (let dy = -ry; dy <= ry; dy += 30) {
      if ((dx / (rx - 18)) ** 2 + (dy / (ry - 14)) ** 2 < 1) block(lx + dx, ly + dy, 24);
    }
  };
  if (theme === 'floresta') {
    L.rx = 175; L.ry = 105;
    clear(L.rx + 70, L.ry + 60); fillEllipse(L.rx, L.ry);
    for (let i = 0; i < 9; i++) { const a = rand(0, TAU); w.obstacles.push({ type: 'reeds', x: lx + Math.cos(a) * (L.rx + 4), y: ly + Math.sin(a) * (L.ry + 4), r: 6, noCollide: true }); }
    L.secret = { x: lx + L.rx + 50, y: ly - 20 };
    for (const [dx, dy] of [[30, -40], [40, 20], [80, -10]]) w.obstacles.push({ type: 'bush', x: L.secret.x + dx, y: L.secret.y + dy, r: 16, size: 1.1 });
  } else if (theme === 'caverna') {
    L.w = 90; L.h = 560; L.gap = 70;
    clear(140, L.h / 2 + 60);
    for (let y = ly - L.h / 2; y <= ly + L.h / 2; y += 32) if (Math.abs(y - ly) > L.gap / 2 + 18) { block(lx - 22, y, 26); block(lx + 22, y, 26); }
    L.secret = { x: lx + 90, y: ly - L.h / 2 + 40 };
    w.obstacles.push({ type: 'boulders', x: L.secret.x + 40, y: L.secret.y + 10, r: 20, size: 1.2 });
    w.obstacles.push({ type: 'crystals', x: L.secret.x - 10, y: L.secret.y - 36, r: 14, size: 1 });
  } else if (theme === 'deserto') {
    L.rx = 115; L.ry = 70; L.grass = 210;
    clear(L.grass + 20, L.grass * 0.7 + 20); fillEllipse(L.rx, L.ry);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU + rand(-0.2, 0.2);
      w.obstacles.push({ type: 'palm', x: lx + Math.cos(a) * (L.rx + 50), y: ly + Math.sin(a) * (L.ry + 40), r: 10, size: rand(0.9, 1.15), flip: Math.random() < 0.5 });
    }
    L.secret = { x: lx - L.rx - 70, y: ly + 50 };
  } else if (theme === 'castelo') {
    L.w = 300; L.h = 180;
    clear(L.w * 0.75, L.h);
    w.obstacles.push({ type: 'throne', x: lx, y: ly - 40, r: 30 });
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) w.obstacles.push({ type: 'pillar', x: lx + sx * (L.w / 2 + 30), y: ly - 60 + i * 80, r: 20, size: 1 });
    w.obstacles.push({ type: 'brazier', x: lx - 70, y: ly - 50, r: 14, size: 1 });
    w.obstacles.push({ type: 'brazier', x: lx + 70, y: ly - 50, r: 14, size: 1 });
    L.secret = { x: lx, y: ly - 105 };
  }
  w.landmark = L;
}

function paintLandmark(g, L) {
  const ell = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); };
  if (L.type === 'floresta') {
    g.fillStyle = 'rgba(60,50,30,0.6)'; ell(L.x, L.y + 4, L.rx + 22, L.ry + 18);
    g.fillStyle = '#2a3a28'; ell(L.x, L.y, L.rx + 8, L.ry + 8);
    const gr = g.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.rx);
    gr.addColorStop(0, '#0e2a34'); gr.addColorStop(1, '#1e4a4a');
    g.fillStyle = gr; ell(L.x, L.y, L.rx, L.ry);
    // Vitórias-régias
    for (let i = 0; i < 10; i++) {
      const a = rand(0, TAU), d = rand(0.3, 0.85);
      g.fillStyle = '#3a6a32'; ell(L.x + Math.cos(a) * L.rx * d, L.y + Math.sin(a) * L.ry * d, 9, 6);
      if (i % 3 === 0) { g.fillStyle = '#e8b8d0'; ell(L.x + Math.cos(a) * L.rx * d + 2, L.y + Math.sin(a) * L.ry * d - 1, 3, 2); }
    }
  } else if (L.type === 'caverna') {
    const top = L.y - L.h / 2;
    g.fillStyle = '#050408';
    g.beginPath(); g.moveTo(L.x - L.w / 2, top);
    for (let y = top; y <= top + L.h; y += 20) g.lineTo(L.x - L.w / 2 + Math.sin(y * 0.07) * 10, y);
    for (let y = top + L.h; y >= top; y -= 20) g.lineTo(L.x + L.w / 2 + Math.cos(y * 0.05) * 10, y);
    g.closePath(); g.fill();
    // Cristais brilhando lá no fundo
    for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(106,168,255,${rand(0.15, 0.4)})`; ell(L.x + rand(-25, 25), top + rand(10, L.h - 10), rand(2, 5), rand(2, 5)); }
    g.strokeStyle = '#3a3440'; g.lineWidth = 4; g.strokeRect(L.x - L.w / 2 - 4, top, L.w + 8, L.h);
    // Ponte de madeira
    const by = L.y - L.gap / 2;
    g.fillStyle = '#1a120a'; g.fillRect(L.x - L.w / 2 - 20, by - 4, L.w + 40, L.gap + 8);
    for (let x = L.x - L.w / 2 - 18; x < L.x + L.w / 2 + 18; x += 13) {
      g.fillStyle = (x | 0) % 2 ? '#6a4a2a' : '#5a3e22'; g.fillRect(x, by, 11, L.gap);
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, by + L.gap - 4, 11, 4);
    }
    g.strokeStyle = '#8a7050'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(L.x - L.w / 2 - 20, by - 2); g.lineTo(L.x + L.w / 2 + 20, by - 2); g.moveTo(L.x - L.w / 2 - 20, by + L.gap + 2); g.lineTo(L.x + L.w / 2 + 20, by + L.gap + 2); g.stroke();
  } else if (L.type === 'deserto') {
    g.fillStyle = 'rgba(90,120,50,0.55)'; ell(L.x, L.y, L.grass, L.grass * 0.65);
    g.fillStyle = 'rgba(70,110,40,0.6)'; ell(L.x, L.y, L.grass * 0.75, L.grass * 0.5);
    g.fillStyle = '#c8b07a'; ell(L.x, L.y + 3, L.rx + 14, L.ry + 12);
    const gr = g.createRadialGradient(L.x, L.y, 5, L.x, L.y, L.rx);
    gr.addColorStop(0, '#1a5a6a'); gr.addColorStop(1, '#3a9aa0');
    g.fillStyle = gr; ell(L.x, L.y, L.rx, L.ry);
  } else if (L.type === 'castelo') {
    // Estrado de pedra com degraus e tapete até o trono
    for (let i = 0; i < 3; i++) {
      g.fillStyle = ['#3a3440', '#45404c', '#504a58'][i];
      g.fillRect(L.x - L.w / 2 + i * 14, L.y - L.h / 2 - 30 + i * 10, L.w - i * 28, L.h - i * 20);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(L.x - L.w / 2 + i * 14, L.y + L.h / 2 - 30 - i * 10 - 4, L.w - i * 28, 4);
    }
    g.fillStyle = '#6a1020'; g.fillRect(L.x - 36, L.y - 50, 72, L.h + 140);
    g.fillStyle = '#c8a050'; g.fillRect(L.x - 36, L.y - 50, 4, L.h + 140); g.fillRect(L.x + 32, L.y - 50, 4, L.h + 140);
  }
}

// Brilho animado da água (por cima do chão pintado)
function drawLandmarkFX() {
  const L = world.landmark;
  if (!L) return;
  if (L.type === 'floresta' || L.type === 'deserto') {
    ctx.strokeStyle = 'rgba(180,230,255,0.18)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 6; i++) {
      const k = ((Game.time * 0.25 + i / 6) % 1), a = i * 1.7;
      ctx.globalAlpha = 1 - k;
      ctx.beginPath(); ctx.ellipse(L.x + Math.cos(a) * L.rx * 0.45, L.y + Math.sin(a) * L.ry * 0.45, 6 + k * 26, (6 + k * 26) * 0.45, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    addLight(L.x, L.y, L.rx * 1.3, 0.25);
  } else if (L.type === 'caverna') {
    addGlow(L.x, L.y - L.h / 4, 60, '#6aa8ff', 0.2 + Math.sin(Game.time * 2) * 0.05);
    addGlow(L.x, L.y + L.h / 4, 60, '#6aa8ff', 0.2 + Math.cos(Game.time * 2) * 0.05);
  }
}
