/* =========================================================
   RISE OF KAEL — render.js
   Tudo que é desenhado no canvas: cenário, iluminação,
   personagens, inimigos, efeitos e o HUD
   ========================================================= */

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');   // let: o bestiário desenha retratos trocando o contexto
const lightCanvas = document.createElement('canvas');
const lctx = lightCanvas.getContext('2d');
let W = 0, H = 0;
let ZOOM = 1, VW = 0, VH = 0;   // zoom da câmera e tamanho da área visível do mundo
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  ZOOM = W < 700 ? 1.1 : 1.35;
  VW = W / ZOOM; VH = H / ZOOM;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  lightCanvas.width = canvas.width; lightCanvas.height = canvas.height;
  lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Luzes e brilhos coletados a cada quadro
let lights = [], glows = [];

// Sprites pré-renderizados: criar um gradiente por luz a cada quadro pesa muito no celular.
// Desenhar uma imagem pronta (drawImage) é bem mais barato.
const LIGHT_SPRITE = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d').createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,0.65)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  const x = c.getContext('2d'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  return c;
})();
const glowSprites = new Map();
function glowSprite(color) {
  let c = glowSprites.get(color);
  if (!c) {
    c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    glowSprites.set(color, c);
  }
  return c;
}
function addLight(x, y, r, a = 1) { lights.push({ x, y, r, a }); }
function addGlow(x, y, r, color, a = 0.5) { glows.push({ x, y, r, color, a }); }

// ---------- Primitivas ----------
const OL = '#07060b';
function ellipse(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU); ctx.fill(); }
function circle(x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.abs(r), 0, TAU); ctx.fill(); }
function rrect(x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  ctx.fill();
}
// Formas com contorno escuro (deixa os personagens mais "desenhados")
function shape(fill, path, lw = 1.5) {
  ctx.beginPath(); path();
  ctx.fillStyle = fill; ctx.fill();
  if (lw > 0) { ctx.strokeStyle = OL; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
}
function E(x, y, rx, ry, fill, lw) { shape(fill, () => ctx.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU), lw); }
function C(x, y, r, fill, lw) { E(x, y, r, r, fill, lw); }
function R(x, y, w, h, r, fill, lw) { shape(fill, () => { if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }, lw); }
function Poly(pts, fill, lw) {
  shape(fill, () => { ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); }, lw);
}
function line(x1, y1, x2, y2, color, w) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}
function shadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(x, y, rx, ry); }
// Fonte do jogo (serifada, com cara de livro antigo) e fonte dos números
const TITLE_FONT = "Cinzel, 'Palatino Linotype', Georgia, serif";
const HUD_FONT = "Alegreya, 'Palatino Linotype', 'Book Antiqua', Palatino, 'Noto Serif', Georgia, serif";
function outlinedText(text, x, y, color, size, align = 'center', font = HUD_FONT) {
  ctx.font = `bold ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
// Números de dano com estilo
function drawFancyText(t) {
  const age = (t.max || 1) - t.life;
  ctx.save();
  ctx.translate(t.x, t.y);
  if (t.kind === 'crit') {
    // Salta grande e assenta, com contorno escuro e dourado em degradê
    const pop = age < 0.12 ? 1.7 - age / 0.12 * 0.7 : 1;
    ctx.scale(pop, pop); ctx.rotate(-0.08);
    ctx.font = `900 ${t.size}px ${HUD_FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 7; ctx.strokeStyle = '#2a1204'; ctx.strokeText(t.text, 0, 0);
    const g = ctx.createLinearGradient(0, -t.size * 0.8, 0, 0);
    g.addColorStop(0, '#fff6c8'); g.addColorStop(0.5, '#ffd84a'); g.addColorStop(1, '#e07a1a');
    ctx.fillStyle = g; ctx.fillText(t.text, 0, 0);
    ctx.font = `bold ${t.size * 0.42}px ${HUD_FONT}`; ctx.lineWidth = 3; ctx.strokeText('CRÍTICO', 0, -t.size * 0.82);
    ctx.fillStyle = '#ffe9a0'; ctx.fillText('CRÍTICO', 0, -t.size * 0.82);
  } else if (t.kind === 'poison') {
    ctx.translate(Math.sin(age * 14) * 2, 0);
    ctx.font = `bold ${t.size}px ${HUD_FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 4; ctx.strokeStyle = '#0a2a06'; ctx.strokeText(t.text, 0, 0);
    ctx.fillStyle = t.color; ctx.fillText(t.text, 0, 0);
    ctx.fillStyle = 'rgba(138,255,90,0.6)'; circle(-t.size * 0.7, -t.size * 0.3 - age * 10, 2); circle(t.size * 0.6, -t.size * 0.5 - age * 16, 1.5);
  } else {
    // 'hurt': vermelho que treme no começo
    const sh = age < 0.2 ? (0.2 - age) * 20 : 0;
    ctx.translate(rand(-sh, sh), 0);
    ctx.font = `bold ${t.size}px ${HUD_FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    ctx.lineWidth = 4; ctx.strokeStyle = '#2a0006'; ctx.strokeText(t.text, 0, 0);
    ctx.fillStyle = t.color; ctx.fillText(t.text, 0, 0);
  }
  ctx.restore();
}
// Ícone + texto na mesma linha
function iconText(icon, text, x, y, color, size, align = 'center') {
  ctx.font = `bold ${size}px ${HUD_FONT}`;
  const tw = ctx.measureText(text).width, is = size * 1.25, gap = 5, total = is + gap + tw;
  const left = align === 'left' ? x : align === 'right' ? x - total : x - total / 2;
  drawIco(icon, left + is / 2, y - size * 0.35, is, color);
  outlinedText(text, left + is + gap, y, color, size, 'left');
}
function drawCoinIcon(x, y, r) {
  ctx.fillStyle = '#8a5a10'; circle(x, y + 1, r);
  ctx.fillStyle = '#e8b830'; circle(x, y, r);
  ctx.fillStyle = '#fff0a0'; circle(x - r * 0.3, y - r * 0.3, r * 0.3);
}
function drawPotionIcon(x, y, s) {
  ctx.fillStyle = '#b02040'; circle(x, y + 2 * s, 6 * s);
  ctx.fillStyle = '#999'; ctx.fillRect(x - 2.5 * s, y - 7 * s, 5 * s, 5 * s);
  ctx.fillStyle = '#5a3a20'; ctx.fillRect(x - 3 * s, y - 9 * s, 6 * s, 3 * s);
  ctx.fillStyle = 'rgba(255,255,255,0.45)'; circle(x - 2 * s, y, 1.8 * s);
}
function flame(x, y, s) {
  const f = Math.sin(Game.time * 18 + x) * 1.5;
  ctx.fillStyle = '#ff6a1a'; ellipse(x, y - 4 * s, 4 * s, (8 + f) * s);
  ctx.fillStyle = '#ffd84a'; ellipse(x, y - 2 * s, 2 * s, (4 + f * 0.5) * s);
  addLight(x, y, 170 * s, 0.9);
  addGlow(x, y - 4, 70 * s, '#ff7a2a', 0.35);
}

// ---------- Cenário ----------
function drawGroundDeco(o) {
  if (o.type !== 'bones') { drawFlatDeco(o); return; }
  ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
  ctx.strokeStyle = 'rgba(200,195,185,0.35)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.stroke();
  ctx.fillStyle = 'rgba(200,195,185,0.35)';
  circle(-9, -2, 2.5); circle(-9, 2, 2.5); circle(9, -2, 2.5); circle(9, 2, 2.5);
  ctx.restore();
}

function drawObstacle(o) {
  const s = o.size || 1;
  if (PROPS[o.type]) { PROPS[o.type](o); return; }
  switch (o.type) {
    case 'tree':
      shadow(o.x, o.y + 4, 28 * s, 9 * s);
      if (o.dead) {
        ctx.strokeStyle = '#1a1310'; ctx.lineCap = 'round';
        ctx.lineWidth = 9 * s; ctx.beginPath(); ctx.moveTo(o.x, o.y + 2); ctx.lineTo(o.x + 2 * s, o.y - 50 * s); ctx.stroke();
        ctx.lineWidth = 4 * s;
        ctx.beginPath();
        ctx.moveTo(o.x + 1, o.y - 30 * s); ctx.lineTo(o.x - 20 * s, o.y - 52 * s);
        ctx.moveTo(o.x + 2, o.y - 40 * s); ctx.lineTo(o.x + 22 * s, o.y - 60 * s);
        ctx.moveTo(o.x + 2, o.y - 48 * s); ctx.lineTo(o.x - 6 * s, o.y - 70 * s);
        ctx.stroke();
        ctx.strokeStyle = '#2e221c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x - 2, o.y - 4); ctx.lineTo(o.x, o.y - 44 * s); ctx.stroke();
      } else drawTree(o);
      break;
    case 'rock':
      shadow(o.x, o.y + 6, o.r * 1.15, o.r * 0.4);
      Poly([o.x - o.r * 1.1, o.y + 2, o.x - o.r * 0.8, o.y - o.r * 0.9, o.x - o.r * 0.1, o.y - o.r * 1.3, o.x + o.r * 0.9, o.y - o.r * 0.8, o.x + o.r * 1.1, o.y + 2], '#2a2632', 2);
      ctx.fillStyle = '#3a3544';
      ctx.beginPath(); ctx.moveTo(o.x - o.r * 0.7, o.y - o.r * 0.8); ctx.lineTo(o.x - o.r * 0.1, o.y - o.r * 1.2); ctx.lineTo(o.x, o.y - o.r * 0.5); ctx.fill();
      if (o.crystal) {
        const cx = o.x + o.r * 0.45, cy = o.y - o.r * 0.7;
        Poly([cx - 4, cy + 6, cx - 2, cy - 12, cx + 3, cy - 16, cx + 6, cy + 6], '#4ad7ff', 1.2);
        Poly([cx + 5, cy + 6, cx + 9, cy - 6, cx + 12, cy + 6], '#2a9acc', 1.2);
        addLight(cx, cy, 110, 0.7);
        addGlow(cx, cy - 4, 45, '#4ad7ff', 0.4);
      }
      break;
    case 'cactus':
      shadow(o.x, o.y + 4, 18, 6);
      R(o.x - 8 * s, o.y - 48 * s, 16 * s, 52 * s, 8 * s, '#22362a');
      R(o.x - 23 * s, o.y - 36 * s, 10 * s, 22 * s, 5 * s, '#22362a');
      R(o.x - 23 * s, o.y - 21 * s, 17 * s, 8 * s, 4 * s, '#22362a', 0);
      R(o.x + 13 * s, o.y - 42 * s, 10 * s, 20 * s, 5 * s, '#22362a');
      R(o.x + 6 * s, o.y - 29 * s, 17 * s, 8 * s, 4 * s, '#22362a', 0);
      ctx.fillStyle = '#2e4838'; ctx.fillRect(o.x - 3 * s, o.y - 44 * s, 3 * s, 42 * s);
      if (o.crystal) { // caveira aos pés
        C(o.x + 14, o.y + 2, 5, '#bdb5a5', 1);
        ctx.fillStyle = '#111'; circle(o.x + 12, o.y + 1, 1.3); circle(o.x + 16, o.y + 1, 1.3);
      }
      break;
    case 'pillar':
      shadow(o.x, o.y + 4, 26, 9);
      R(o.x - 19, o.y - 8, 38, 12, 2, '#2e2a38');
      R(o.x - 14, o.y - 72, 28, 66, 2, '#3a3646');
      ctx.fillStyle = '#4a4558'; ctx.fillRect(o.x - 12, o.y - 70, 6, 62);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1;
      for (let yy = o.y - 60; yy < o.y - 8; yy += 14) { ctx.beginPath(); ctx.moveTo(o.x - 14, yy); ctx.lineTo(o.x + 14, yy); ctx.stroke(); }
      R(o.x - 19, o.y - 82, 38, 12, 2, '#2e2a38');
      R(o.x - 6, o.y - 90, 12, 8, 2, '#1a1820');
      flame(o.x, o.y - 90, 1);
      break;
    case 'house': drawHouse(o); break;
    case 'fountain': drawFountain(o); break;
    case 'stall': drawStall(o); break;
    case 'board': drawBoard(o); break;
    case 'lamp':
      shadow(o.x, o.y + 3, 8, 3);
      R(o.x - 2.5, o.y - 54, 5, 56, 1, '#1a1820', 1);
      R(o.x - 7, o.y - 66, 14, 14, 3, '#2a2630', 1.5);
      ctx.fillStyle = '#ffcf6a'; ctx.fillRect(o.x - 4, o.y - 63, 8, 8);
      addLight(o.x, o.y - 58, 190, 0.95);
      addGlow(o.x, o.y - 58, 60, '#ffb04a', 0.4);
      break;
    default: drawProp(o);
  }
}

function drawPortal(p) {
  const locked = !zoneUnlocked(p.to);
  const col = locked ? '#555' : (p.to === 0 ? '#5aff9a' : ['#5aff9a', '#4ad7ff', '#ffb04a', '#ff3a7a', '#b46bff'][p.to - 1]);
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(p.x, p.y + 6, p.r + 8, 13);
  // Base de pedra
  E(p.x, p.y + 4, p.r + 6, 10, '#24222c', 2);
  ctx.save();
  ctx.translate(p.x, p.y - 18);
  ctx.globalAlpha = locked ? 0.35 : 0.9;
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = col; ctx.lineWidth = 4 - i * 0.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, p.r - i * 7, p.r * 1.3 - i * 9, 0, Game.time * (2 + i) * (i % 2 ? -1 : 1), Game.time * (2 + i) * (i % 2 ? -1 : 1) + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.globalAlpha = locked ? 0.15 : 0.3;
  ctx.fillStyle = col; ellipse(0, 0, p.r - 6, p.r * 1.3 - 8);
  ctx.restore();
  if (!locked) { addLight(p.x, p.y - 18, 170, 0.85); addGlow(p.x, p.y - 18, 70, col, 0.35); }
  if (world.portalDwell && world.portalDwell.p === p) {
    const k = Math.min(1, world.portalDwell.t / PORTAL_DWELL);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y - 18, p.r + 12, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  }
  const lvl = !p.to ? '' : ZONES[p.to].endless ? (S.abyssBest ? ` · recorde: andar ${S.abyssBest}` : '') : (S.nightmare ? ' · Pesadelo' : ` · Nv ${ZONES[p.to].level}`);
  outlinedText(p.label + lvl, p.x, p.y - p.r * 1.3 - 30, locked ? '#888' : '#e8e8f0', 13);
  if (locked) drawIco('lock', p.x, p.y - 16, 26, '#e8dcc0');
}

function drawNPC(n) {
  const bob = Math.sin(Game.time * 2 + n.x) * 1.2;
  shadow(n.x, n.y + 13, 14, 5);
  Poly([n.x - 13, n.y + 13, n.x - 9, n.y - 10 - bob, n.x + 9, n.y - 10 - bob, n.x + 13, n.y + 13], n.color, 1.5);
  C(n.x, n.y - 17 - bob, 10.5, n.hood);
  E(n.x, n.y - 15 - bob, 6.5, 6, '#c49a78', 1);
  if (n.beard) Poly([n.x - 5, n.y - 13 - bob, n.x + 5, n.y - 13 - bob, n.x, n.y - 2 - bob], '#d8d8e0', 1);
  if (n.apron) {
    // Avental de couro e barba ruiva do ferreiro
    R(n.x - 8, n.y - 6 - bob, 16, 18, 2, '#6a4a2a', 1.2);
    Poly([n.x - 6, n.y - 12 - bob, n.x + 6, n.y - 12 - bob, n.x + 3, n.y - 4 - bob, n.x - 3, n.y - 4 - bob], '#a0522a', 1);
  }
  ctx.fillStyle = '#111'; ctx.fillRect(n.x - 3.5, n.y - 17 - bob, 2, 2.5); ctx.fillRect(n.x + 1.5, n.y - 17 - bob, 2, 2.5);
  if (n.apron) {
    // Martelo na mão, batendo na bigorna de vez em quando
    const hit = Math.max(0, Math.sin(Game.time * 3)) ** 6;
    ctx.save(); ctx.translate(n.x - 11, n.y - 4 - bob); ctx.rotate(-0.4 - hit * 1.1);
    R(-1.5, -14, 3, 16, 1, '#5a3a22', 1); R(-5, -18, 10, 6, 1, '#6a6a76', 1);
    ctx.restore();
    if (hit > 0.95 && Math.random() < 0.5) particles.push({ x: n.x - 30, y: n.y - 18, vx: rand(-80, 40), vy: rand(-90, -30), life: 0.3, max: 0.3, color: '#ffd84a', size: 2, glow: true });
  } else if (!n.villager) {
    // Lanterna na mão
    line(n.x + 11, n.y - 4 - bob, n.x + 15, n.y + 4 - bob, '#2a2630', 2);
    R(n.x + 11, n.y + 3 - bob, 8, 9, 2, '#ffcf6a', 1.2);
    addLight(n.x + 15, n.y + 7, 150, 0.9);
    addGlow(n.x + 15, n.y + 7, 40, '#ffb04a', 0.4);
  }
  const iy = n.y - 46 + Math.sin(Game.time * 4) * 3;
  const news = !!NPC_LINES[n.id] && npcHasNews(n.id);
  if (news) outlinedText('!', n.x, iy, '#ffd84a', 26 + Math.sin(Game.time * 6) * 3);
  else if (ICONS[n.icon]) drawIco(n.icon, n.x, iy - 6, 16, '#bba070', true);
  else if (n.icon) outlinedText(n.icon, n.x, iy, '#bba070', 18);
  if (news) addGlow(n.x, iy - 6, 26, '#ffd84a', 0.4);
  outlinedText(n.name, n.x, n.y + 32, '#d8d8e0', 12);
}

// ---------- Inimigos (desenhados em escala r=16) ----------
const FLASH = { body: '#ffffff', dark: '#e8e8e8', eye: '#ffffff', accent: '#ffffff' };
// Posição aproximada dos olhos (para o brilho)
const EYES = { mushroom: [0, -6], spider: [6, -8], worm: [0, -30], ghost: [0, -22], slime: [0, -4], wolf: [13, -10], bat: [0, -21], golem: [0, -29], scorpion: [8, -4], mummy: [0, -23], skeleton: [0, -18], knight: [0, -25], cultist: [0, -22], thief: [3, -14] };

const LOOKS = {
  slime(e, C2) {
    const sq = 1 + Math.sin(e.t * 11) * 0.13;
    const w = 16 * sq, h = 15 / sq, lift = Math.max(0, Math.sin(e.t * 11)) * 4;
    shape(C2.body, () => {
      ctx.moveTo(-w, -lift + h * 0.4);
      ctx.bezierCurveTo(-w, -lift - h * 1.2, w, -lift - h * 1.2, w, -lift + h * 0.4);
      ctx.quadraticCurveTo(w * 0.5, -lift + h * 0.75, 0, -lift + h * 0.55);
      ctx.quadraticCurveTo(-w * 0.5, -lift + h * 0.75, -w, -lift + h * 0.4);
    });
    ctx.fillStyle = C2.dark; circle(-6, -lift - 1, 2.5); circle(5, -lift + 3, 1.8); circle(9, -lift - 6, 1.4);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ellipse(-w * 0.4, -lift - h * 0.55, w * 0.22, h * 0.15);
    ctx.fillStyle = C2.eye; ellipse(-5, -lift - 5, 3, 3.6); ellipse(5, -lift - 5, 3, 3.6);
    ctx.fillStyle = '#000'; ellipse(-5, -lift - 4.5, 1.2, 2.4); ellipse(5, -lift - 4.5, 1.2, 2.4);
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath(); ctx.moveTo(-5, -lift + 1); ctx.lineTo(-2, -lift + 3); ctx.lineTo(0, -lift + 1); ctx.lineTo(2, -lift + 3); ctx.lineTo(5, -lift + 1); ctx.lineTo(0, -lift + 5); ctx.fill();
    return -lift - h * 1.1;
  },
  wolf(e, C2, fx) {
    const run = Math.sin(e.t * 16) * 3.5;
    line(-8, 3, -8 + run, 12, C2.dark, 3.5); line(7, 3, 7 - run, 12, C2.dark, 3.5);
    Poly([-17 * fx, -2, -24 * fx, -8 + run * 0.4, -14 * fx, -5], C2.dark, 1.2);
    E(0, 0, 15, 9, C2.body);
    // Pelo eriçado
    const spikes = [];
    for (let i = -10; i <= 8; i += 4.5) spikes.push(i * fx, -7, (i + 2) * fx, -13 - Math.abs(Math.sin(i)) * 3, (i + 4.5) * fx, -7);
    for (let i = 0; i < spikes.length; i += 6) Poly(spikes.slice(i, i + 6), C2.dark, 1);
    line(-6, 3, -6 - run, 12, C2.body, 3.5); line(9, 3, 9 + run, 12, C2.body, 3.5);
    Poly([6 * fx, -13, 8 * fx, -22, 13 * fx, -14], C2.dark, 1.2);
    C(11 * fx, -8, 8, C2.body);
    Poly([14 * fx, -10, 23 * fx, -6, 22 * fx, -3, 14 * fx, -2], C2.accent, 1.2);
    ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.moveTo(17 * fx, -3); ctx.lineTo(18 * fx, 1); ctx.lineTo(19 * fx, -3); ctx.fill();
    ctx.fillStyle = C2.eye; ctx.beginPath(); ctx.moveTo(10 * fx, -11); ctx.lineTo(16 * fx, -10); ctx.lineTo(11 * fx, -8.5); ctx.fill();
    return -22;
  },
  bat(e, C2) {
    const flap = Math.sin(e.t * 22) * 9;
    const y = -21 + Math.sin(e.t * 5) * 3;
    for (const s of [-1, 1]) {
      Poly([s * 4, y - 2, s * 14, y - 10 + flap * 0.6, s * 26, y - 6 + flap, s * 22, y + 2 + flap * 0.5, s * 17, y + 0, s * 12, y + 5, s * 6, y + 3], C2.dark, 1.3);
      line(s * 5, y - 1, s * 25, y - 6 + flap, C2.accent, 1);
    }
    C(0, y, 8, C2.body);
    Poly([-6, y - 5, -5, y - 14, -1, y - 6], C2.body, 1.2);
    Poly([6, y - 5, 5, y - 14, 1, y - 6], C2.body, 1.2);
    ctx.fillStyle = C2.eye; circle(-3, y - 1, 2); circle(3, y - 1, 2);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-2.5, y + 3); ctx.lineTo(-1.5, y + 7); ctx.lineTo(-0.5, y + 3); ctx.moveTo(0.5, y + 3); ctx.lineTo(1.5, y + 7); ctx.lineTo(2.5, y + 3); ctx.fill();
    return y - 16;
  },
  golem(e, C2) {
    const sway = Math.sin(e.t * 4) * 2;
    R(-22, -16 + sway, 10, 22, 4, C2.dark); R(12, -16 - sway, 10, 22, 4, C2.dark);
    R(-8, 2, 7, 10, 2, C2.dark); R(1, 2, 7, 10, 2, C2.dark);
    R(-14, -24, 28, 30, 5, C2.body, 2);
    R(-10, -38, 20, 16, 4, C2.accent, 2);
    // Rachaduras com lava
    ctx.strokeStyle = C2.eye; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6, -20); ctx.lineTo(-2, -12); ctx.lineTo(-7, -4); ctx.moveTo(5, -18); ctx.lineTo(8, -8); ctx.lineTo(4, 0); ctx.stroke();
    ctx.fillStyle = C2.eye; ctx.fillRect(-7, -32, 5, 3); ctx.fillRect(2, -32, 5, 3);
    return -40;
  },
  scorpion(e, C2, fx) {
    const wag = Math.sin(e.t * 6) * 2.5;
    for (let i = -1; i <= 1; i++) { line(i * 5, 2, i * 7 - 5, 10, C2.dark, 2); line(i * 5, 2, i * 7 + 5, 10, C2.dark, 2); }
    // Cauda segmentada
    const seg = [[-11, -2], [-17, -9], [-18, -17], [-14, -24 + wag], [-8, -27 + wag]];
    for (let i = 0; i < seg.length; i++) C(seg[i][0] * fx, seg[i][1], 4.5 - i * 0.4, i % 2 ? C2.dark : C2.body, 1.2);
    Poly([-6 * fx, -27 + wag, -1 * fx, -24 + wag, -5 * fx, -21 + wag], C2.eye, 1.2);
    E(0, 0, 13, 8, C2.body);
    ctx.strokeStyle = C2.dark; ctx.lineWidth = 1;
    for (let i = -6; i <= 6; i += 4) { ctx.beginPath(); ctx.moveTo(i, -7); ctx.lineTo(i, 7); ctx.stroke(); }
    C(14 * fx, -1, 4.5, C2.dark); Poly([16 * fx, -5, 23 * fx, -4, 19 * fx, -1], C2.accent, 1); Poly([16 * fx, 3, 23 * fx, 3, 19 * fx, 0], C2.accent, 1);
    ctx.fillStyle = C2.eye; circle(7 * fx, -4, 1.7); circle(10 * fx, -4, 1.7);
    return -30;
  },
  mummy(e, C2) {
    const step = Math.sin(e.t * 6) * 1.5;
    R(-8, 4, 6, 9 + step, 2, C2.dark, 1.2); R(2, 4, 6, 9 - step, 2, C2.dark, 1.2);
    R(-10, -18, 20, 26, 5, C2.body);
    R(-17, -14 + step, 9, 5, 2, C2.body, 1.2); R(8, -14 - step, 9, 5, 2, C2.body, 1.2);
    C(0, -23, 8.5, C2.body);
    ctx.strokeStyle = C2.dark; ctx.lineWidth = 1.2;
    for (let y = -29; y < 8; y += 4.5) { ctx.beginPath(); ctx.moveTo(-9, y); ctx.lineTo(9, y + 2.5); ctx.stroke(); }
    // Faixa solta
    ctx.strokeStyle = C2.accent; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(6, -2); ctx.quadraticCurveTo(12, 6, 10 + Math.sin(e.t * 5) * 4, 14); ctx.stroke();
    ctx.fillStyle = '#0a0a0a'; ellipse(0, -23, 7, 3);
    ctx.fillStyle = C2.eye; circle(-3, -23, 1.9); circle(3, -23, 1.9);
    return -33;
  },
  skeleton(e, C2, fx) {
    const step = Math.sin(e.t * 7) * 2;
    line(-1, 4, -5 + step, 13, C2.body, 2.5); line(1, 4, 5 - step, 13, C2.body, 2.5);
    line(0, -10, 0, 4, C2.body, 3);
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = C2.body; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(0, -7 + i * 3.5, 6 - i, 1.8, 0, 0, Math.PI); ctx.stroke(); }
    line(-6, -9, -9, 0, C2.body, 2); line(6, -9, 10 * fx, -4, C2.body, 2);
    // Arco
    ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(10 * fx, -6, 11, fx > 0 ? -1.2 : Math.PI - 1.2, fx > 0 ? 1.2 : Math.PI + 1.2); ctx.stroke();
    line(10 * fx + Math.cos(-1.2) * 11 * fx, -6 + Math.sin(-1.2) * 11, 10 * fx + Math.cos(1.2) * 11 * fx, -6 + Math.sin(1.2) * 11, '#aaa', 0.8);
    C(0, -19, 8, C2.body);
    R(-4, -14, 8, 4, 1, C2.body, 1);
    ctx.fillStyle = '#0a0a10'; circle(-3, -19, 2.4); circle(3, -19, 2.4);
    ctx.fillStyle = C2.eye; circle(-3, -19, 1.2); circle(3, -19, 1.2);
    return -29;
  },
  knight(e, C2, fx) {
    const step = Math.sin(e.t * 7) * 2;
    // Capa rasgada
    Poly([-11, -14, 11, -14, 14, 10, 9, 7, 5, 12, 0, 8, -5, 12, -9, 7, -14, 10], '#3a0e18', 1.2);
    R(-8, 3, 6, 9 + step, 1, C2.dark, 1.2); R(2, 3, 6, 9 - step, 1, C2.dark, 1.2);
    Poly([-13, -15, 13, -15, 10, 6, -10, 6], C2.body);
    ctx.fillStyle = C2.accent; ctx.fillRect(-13, -16, 26, 3);
    C(-13, -13, 5, C2.dark, 1.2); C(13, -13, 5, C2.dark, 1.2);
    R(-9, -34, 18, 20, 4, C2.body);
    Poly([-2, -34, 0, -42, 2, -34], C2.accent, 1);
    ctx.fillStyle = '#000'; ctx.fillRect(-7, -27, 14, 4);
    ctx.fillStyle = C2.eye; ctx.fillRect(-6, -26.5, 12, 2.5);
    // Espada
    R(12 * fx - 2, -36, 4, 34, 1, '#8a8a98', 1.2);
    R(12 * fx - 6, -3, 12, 3, 1, C2.accent, 1);
    return -42;
  },
  mushroom(e, C2) {
    const wob = Math.sin(e.t * 5) * 1.5;
    R(-6, -6, 12, 16, 4, C2.accent);
    ctx.fillStyle = '#0a0a0a'; circle(-2.5, -1, 1.5); circle(2.5, -1, 1.5);
    ctx.fillStyle = C2.eye; circle(-2.5, -1.3, 0.8); circle(2.5, -1.3, 0.8);
    shape(C2.body, () => { ctx.ellipse(0, -8 + wob * 0.3, 17, 11 + wob * 0.3, 0, Math.PI, 0); ctx.closePath(); });
    ctx.fillStyle = C2.accent; circle(-8, -13, 2.6); circle(4, -16, 3); circle(10, -10, 2);
    return -22;
  },
  spider(e, C2, fx) {
    const leg = Math.sin(e.t * 18) * 3;
    for (let i = 0; i < 4; i++) {
      const lx = -6 + i * 4, l = i % 2 ? leg : -leg;
      line(lx, 0, lx - 10, -6 + l, C2.dark, 2); line(lx - 10, -6 + l, lx - 14, 6, C2.dark, 2);
      line(lx, 0, lx + 10, -6 - l, C2.dark, 2); line(lx + 10, -6 - l, lx + 14, 6, C2.dark, 2);
    }
    E(-5 * fx, -2, 10, 8, C2.body);
    ctx.fillStyle = C2.accent; ctx.fillRect(-7 * fx - 1, -6, 3, 8);
    C(6 * fx, -4, 6, C2.dark);
    ctx.fillStyle = C2.eye; circle(5 * fx, -7, 1.3); circle(8 * fx, -7, 1.3); circle(6.5 * fx, -4.5, 1);
    return -14;
  },
  worm(e, C2) {
    const sway = Math.sin(e.t * 4);
    for (let i = 4; i >= 0; i--) C(Math.sin(e.t * 4 + i) * 3 * (i / 4), -i * 8, 11 - i * 0.6, i % 2 ? C2.dark : C2.body);
    const hy = -38 + sway;
    C(sway * 3, hy, 10, C2.body);
    ctx.fillStyle = '#1a0a08'; ellipse(sway * 3, hy + 3, 6, 4);
    ctx.fillStyle = C2.accent;
    for (let i = 0; i < 5; i++) { const a = Math.PI * 0.2 + i * 0.15 * Math.PI; ctx.fillRect(sway * 3 + Math.cos(a) * 5 - 1, hy + 3 + Math.sin(a) * 3 - 3, 2, 3); }
    ctx.fillStyle = C2.eye; circle(sway * 3 - 4, hy - 4, 1.6); circle(sway * 3 + 4, hy - 4, 1.6);
    return -48;
  },
  ghost(e, C2) {
    const f = Math.sin(e.t * 3) * 3;
    ctx.globalAlpha *= 0.8;
    shape(C2.body, () => {
      ctx.moveTo(-12, 8 + f);
      ctx.bezierCurveTo(-14, -30 + f, 14, -30 + f, 12, 8 + f);
      for (let i = 0; i < 4; i++) ctx.lineTo(12 - (i + 0.5) * 6, (i % 2 ? 8 : 14) + f + Math.sin(e.t * 8 + i) * 2);
      ctx.closePath();
    });
    ctx.fillStyle = '#0a1420'; ellipse(-4, -14 + f, 3, 4.5); ellipse(4, -14 + f, 3, 4.5); ellipse(0, -4 + f, 3, 3.5);
    ctx.fillStyle = C2.eye; circle(-4, -15 + f, 1.4); circle(4, -15 + f, 1.4);
    return -32;
  },
  cultist(e, C2, fx) {
    const float = Math.sin(e.t * 3) * 2;
    // Manto
    Poly([-12, 12, -8, -14 + float, 8, -14 + float, 12, 12, 6, 9, 0, 13, -6, 9], C2.body);
    ctx.fillStyle = C2.accent; ctx.fillRect(-1.5, -12 + float, 3, 22);
    // Cajado com orbe
    line(13 * fx, 10, 13 * fx, -30 + float, '#3a2a1a', 2.5);
    C(13 * fx, -33 + float, 4.5, C2.eye, 1.2);
    // Capuz
    C(0, -20 + float, 9, C2.dark);
    Poly([-9, -18 + float, 0, -34 + float, 9, -18 + float], C2.dark, 1.2);
    ctx.fillStyle = '#05040a'; ellipse(0, -19 + float, 6, 5);
    ctx.fillStyle = C2.eye; circle(-2.5, -20 + float, 1.5); circle(2.5, -20 + float, 1.5);
    addGlow(e.x + 13 * fx * (e.r / 16), e.y - 33 * (e.r / 16), 16, C2.eye, 0.5);
    return -36;
  },
  thief(e, C2, fx) {
    const run = Math.sin(e.t * 20) * 3;
    // Saco de moedas nas costas
    C(-9 * fx, -10, 8, '#7a5a2a');
    ctx.fillStyle = '#e8b830'; circle(-9 * fx, -17, 2.5); circle(-6 * fx, -16, 2);
    line(-3, 4, -3 + run, 11, C2.dark, 3); line(3, 4, 3 - run, 11, C2.dark, 3);
    E(0, -2, 8, 8, C2.body);
    C(2 * fx, -13, 7, '#c89a74');
    // Gorro pontudo
    Poly([-6 + 2 * fx, -16, 2 * fx, -30, 8 + 2 * fx, -16], C2.accent, 1.2);
    ctx.fillStyle = '#111'; circle(4 * fx, -14, 1.3);
    ctx.fillStyle = '#c89a74'; ellipse(7 * fx, -12, 3, 2);
    return -30;
  },
};

function drawCrown(y) {
  Poly([-10, y + 2, -10, y - 7, -5, y - 2, 0, y - 10, 5, y - 2, 10, y - 7, 10, y + 2], '#c8961a', 1.2);
  ctx.fillStyle = '#ff2a4a'; circle(0, y - 1, 1.8);
}

// Morte: cada tipo cai de um jeito
function drawCorpse(c) {
  const e = c.e, max = c.max || 0.45, p = 1 - c.t / max, look = e.D.look, k = e.r / 16;
  const a = Math.min(1, c.t / (max * 0.45));
  if (look === 'slime' || look === 'mushroom' || look === 'twin') {
    // Derrete numa poça
    ctx.globalAlpha = a * 0.8; ctx.fillStyle = e.D.pal.dark;
    ellipse(e.x, e.y + e.r * 0.5, e.r * (1 + p * 0.9), e.r * (0.35 + p * 0.15));
    ctx.globalAlpha = 1;
    drawEnemy(e, a * (1 - p * 0.6), p * 26, { squash: p });
  } else if (look === 'ghost' || look === 'cultist' || look === 'stalker') {
    // Some subindo
    drawEnemy(e, a, 0, { lift: p * 40 });
  } else if (look === 'bat') {
    // Cai girando
    drawEnemy(e, a, 0, { spin: p * 8 * c.rot, lift: -p * 20 });
  } else if (look === 'golem' || look === 'skeleton' || look === 'knight' || look === 'sentinel') {
    // Desmorona: afunda e se desfaz
    drawEnemy(e, a, p * 22 * k, { crumble: p });
  } else {
    // Tomba de lado
    drawEnemy(e, a, 0, { tip: Math.min(1, p * 2.5) * 1.45 * c.rot });
  }
}

function drawEnemy(e, alpha = 1, sink = 0, death = null) {
  const k = e.r / 16, z = e.z || 0;
  const fx = P.x >= e.x ? 1 : -1;
  const C2 = e.hitFlash > 0 ? FLASH : e.D.pal;
  // Verme enterrado: só um monte de terra se mexendo
  if (e.mode === 'under' || e.mode === 'emerge') {
    const w = e.r * 1.3;
    ctx.fillStyle = e.D.pal.dark; ellipse(e.x, e.y + 4, w, w * 0.45);
    ctx.fillStyle = e.D.pal.body; ellipse(e.x + Math.sin(e.t * 20) * 2, e.y + 1, w * 0.7, w * 0.3);
    return;
  }
  let spawnA = e.spawnT > 0 ? 1 - e.spawnT / (e.isBoss ? 1 : 0.5) : 1;
  if (e.mode === 'fadeout') spawnA *= Math.max(0, e.modeT / 0.35);
  if (e.mode === 'fadein') spawnA *= 1 - Math.max(0, e.modeT / 0.35);
  if (e.vis !== undefined) spawnA *= e.vis;   // Espreitador invisível
  ctx.globalAlpha = alpha * spawnA;

  if (e.elite || e.isBoss) {
    const pulse = 0.5 + Math.sin(Game.time * 6) * 0.2;
    ctx.strokeStyle = e.isBoss ? `rgba(255,30,70,${pulse})` : `rgba(255,60,40,${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.7, e.r * 1.2, e.r * 0.42, 0, 0, TAU); ctx.stroke();
    addLight(e.x, e.y, e.r * 4, 0.35);
    addGlow(e.x, e.y - e.r, e.r * 2.2, e.isBoss ? e.D.pal.eye : '#ff3a2a', e.enraged ? 0.35 : 0.18);
  }
  shadow(e.x, e.y + e.r * 0.7, e.r * (z > 0 ? 0.6 : 1), e.r * 0.32);
  ctx.save();
  ctx.translate(e.x, e.y - z + sink - (death && death.lift || 0));
  // Respiração parada / passo andando e "amassado" ao levar golpe
  const breath = death ? 0 : Math.sin(e.t * (e.isBoss ? 3 : 6)) * 0.035;
  const hit = !death && e.hitFlash > 0 ? e.hitFlash / 0.1 : 0;
  let sxk = 1 + breath * 0.5 + hit * 0.16, syk = 1 - breath - hit * 0.14;
  if (death && death.squash) { sxk *= 1 + death.squash * 0.6; syk *= 1 - death.squash * 0.7; }
  if (death && death.crumble) { sxk *= 1 + death.crumble * 0.25; syk *= 1 - death.crumble * 0.55; }
  if (!death && e.bite > 0) { const pr = 1 - e.bite / 0.36; sxk *= 1 - pr * 0.14; syk *= 1 + pr * 0.2; }
  if (death && death.tip) ctx.rotate(death.tip);
  if (death && death.spin) ctx.rotate(death.spin);
  ctx.scale(k * sxk, k * syk);
  if (e.mode === 'windup') ctx.translate(rand(-1, 1), rand(-1, 1));
  const top = LOOKS[e.D.look](e, C2, fx);
  if (e.D.crown) drawCrown(top - 2);
  ctx.restore();
  ctx.globalAlpha = 1;

  if (alpha < 1 || e.vis < 0.5) return;
  if (e.bite > 0) {
    const blink = Math.floor(Game.time * 20) % 2;
    outlinedText('!', e.x, e.y - z - e.r * 1.9 - 4, blink ? '#ff5a3a' : '#ffd84a', 20 * Math.max(1, k * 0.8));
    addGlow(e.x, e.y - e.r * 0.6, e.r * 2.2, '#ff3a2a', 0.45);
    ctx.strokeStyle = `rgba(255,70,50,${0.5 + blink * 0.3})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * 0.7, e.r * (1.6 - e.bite), e.r * (0.55 - e.bite * 0.3), 0, 0, TAU); ctx.stroke();
  }
  if (e.stunT > 0) {
    for (let i = 0; i < 3; i++) {
      const a = Game.time * 5 + i * TAU / 3;
      outlinedText('★', e.x + Math.cos(a) * e.r * 0.9, e.y - e.r * 2.2 + Math.sin(a) * 4, '#ffd84a', 11);
    }
  }
  if (e.slowT > 0) addGlow(e.x, e.y - e.r * 0.6, e.r * 1.8, '#6ad7ff', 0.35);
  if (e.healBeam) {
    ctx.globalAlpha = e.healBeam.t / 0.35;
    line(e.x, e.y - 20, e.healBeam.x, e.healBeam.y - 10, '#6aff8a', 3);
    ctx.globalAlpha = 1;
    addGlow(e.healBeam.x, e.healBeam.y, 30, '#6aff8a', 0.4);
  }
  if (e.D.ai === 'thief') { addGlow(e.x, e.y - 10, 34, '#ffd84a', 0.35); addLight(e.x, e.y, 90, 0.6); }
  const ey = EYES[e.D.look];
  addGlow(e.x + ey[0] * fx * k, e.y - z + ey[1] * k, 10 * k, e.D.pal.eye, 0.55);
  if (e.D.ai === 'ranged' && e.cd < 0.45 && Math.hypot(P.x - e.x, P.y - e.y) < 440) {
    addGlow(e.x + 10 * fx * k, e.y - 8 * k, 18 * (1 - e.cd / 0.45) + 6, e.D.proj, 0.8);
  }
  if (!e.isBoss && (e.hp < e.maxHp || e.elite || e.D.ai === 'thief')) {
    const bw = Math.max(30, e.r * 2), bx = e.x - bw / 2, by = e.y - z + top * k - 12;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = e.elite ? '#ff6a2a' : '#c0283a'; ctx.fillRect(bx, by, bw * Math.max(0, e.hp) / e.maxHp, 4);
    if (e.shield > 0) { ctx.fillStyle = '#6aa8ff'; ctx.fillRect(bx, by - 3, bw * e.shield / e.maxShield, 3); }
    if (e.named) outlinedText(`${e.named.name}`, e.x, by - 6, '#ff9a5a', 13);
    else if (e.elite) {
      const M = ELITE_MODS[e.mod];
      outlinedText(`ELITE · ${M.name.toUpperCase()}`, e.x, by - 6, M.color, 10);
    }
    if (e.D.ai === 'thief') outlinedText(`Gnomo Ladrão · ${Math.ceil(e.life)}s`, e.x, by - 5, '#ffd84a', 10);
  }
  if (e.shield > 0) {
    ctx.strokeStyle = `rgba(106,168,255,${0.35 + Math.sin(Game.time * 5) * 0.15})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y - e.r * 0.6, e.r * 1.5, 0, TAU); ctx.stroke();
  }
}

// ---------- Kael ----------
const ARMOR_COLORS = ['#4a4e58', '#24406a', '#3e2468', '#6a3e14'];

function drawSword(angle, bob) {
  const w = S.equip.arma;
  const real = w && !w.wooden;
  const type = real ? (w.wtype || 'Espada') : 'Espada';
  const base = real ? 24 + Math.min(4, w.tier) * 3 : 22;
  const len = base * ({ 'Lâmina': 0.7, 'Montante': 1.35, 'Machado': 0.9 }[type] || 1);
  const hx = P.x + Math.cos(angle) * 10, hy = P.y - 4 - bob + Math.sin(angle) * 10;
  const blade = real ? (w.rarity >= 1 ? RARITIES[w.rarity].color : '#b8c0cc') : '#8a6a44';
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(angle);
  R(-8, -2, 8, 4, 1, '#2a1a10', 1);
  if (type === 'Machado') {
    // Cabo longo e lâmina em meia-lua na ponta
    R(-2, -2, len + 6, 4, 1, '#3a2614', 1);
    shape(blade, () => { ctx.moveTo(len - 4, -2); ctx.quadraticCurveTo(len + 4, -16, len + 14, -12); ctx.quadraticCurveTo(len + 8, 0, len + 14, 12); ctx.quadraticCurveTo(len + 4, 16, len - 4, 2); ctx.closePath(); }, 1.3);
  } else {
    const wd = type === 'Montante' ? 4 : type === 'Lâmina' ? 2 : 3;
    R(-1, -wd - 3, 4, (wd + 3) * 2, 1, real ? '#8a6a20' : '#4a3020', 1);
    Poly([3, -wd, 3 + len, -wd + 0.5, 10 + len, 0, 3 + len, wd - 0.5, 3, wd], blade, 1.3);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(4, -wd + 0.5, len, 1.6);
  }
  ctx.restore();
  if (real && w.rarity >= 1) {
    const tx = hx + Math.cos(angle) * (len * 0.6), ty = hy + Math.sin(angle) * (len * 0.6);
    addGlow(tx, ty, 22 + w.rarity * 8, blade, 0.35 + w.rarity * 0.08);
    if (w.power && Math.random() < 0.3) particles.push({ x: tx + rand(-6, 6), y: ty + rand(-6, 6), vx: rand(-20, 20), vy: rand(-50, -10), life: 0.5, max: 0.5, color: blade, size: 2.5, glow: true });
  }
}

// Visual do equipamento: quanto mais rara a armadura, mais imponente o Kael
const CAPE_COLORS = ['#1a1622', '#16243e', '#2a1640', '#4a1a10'];
const PAULDRON_COLORS = ['#5a5a64', '#5a6a84', '#5a4a72', '#3a3040'];
const TRIM_COLORS = [null, '#8ab0d8', '#b48ad8', '#d8a54a'];
function drawKaelBody(x, y, bob, fx, walk) {
  const a = S.equip.armadura, r = a ? a.rarity : -1;
  const sk = kaelSkin(), hood = sk ? sk.hood : '#221e2a';
  const torso = sk ? sk.torso : a ? ARMOR_COLORS[a.rarity] : '#3a2e28';
  const capeSway = (P.moving ? -P.face.x * 4 : 0) + Math.sin(Game.time * 3) * 1.5;
  // Capa (mais longa e colorida com armaduras melhores)
  const capeLen = r >= 2 ? 5 : 0;
  Poly([x - 9, y - 9 - bob, x + 9, y - 9 - bob, x + 12 + capeSway, y + 14 + capeLen, x + 4 + capeSway, y + 12 + capeLen, x - 2 + capeSway, y + 15 + capeLen, x - 12 + capeSway, y + 13 + capeLen], sk ? sk.cape : r >= 0 ? CAPE_COLORS[r] : '#1a1622', 1.5);
  if (r >= 2) { ctx.fillStyle = r === 3 ? '#d8a54a' : '#8a7a9a'; ctx.fillRect(x - 11 + capeSway, y + 11 + capeLen, 23, 2); }
  else if (S.level >= 10) { ctx.fillStyle = '#7a1428'; ctx.fillRect(x - 10 + capeSway, y + 10, 22, 3); }
  if (r === 3 && Math.random() < 0.2) particles.push({ x: x + capeSway + rand(-10, 10), y: y + 14, vx: rand(-10, 10), vy: rand(-40, -15), life: 0.6, max: 0.6, color: '#ff9a2e', size: 2, glow: true });
  // Pernas
  R(x - 7 + walk * 3, y + 2 - bob, 5.5, 11, 2, '#1e1a22', 1.3);
  R(x + 1.5 - walk * 3, y + 2 - bob, 5.5, 11, 2, '#1e1a22', 1.3);
  // Tronco
  R(x - 10, y - 11 - bob, 20, 16, 5, torso, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(x - 7, y - 9 - bob, 4, 11);
  ctx.fillStyle = '#120f14'; ctx.fillRect(x - 10, y + 1 - bob, 20, 3);
  ctx.fillStyle = '#c8961a'; ctx.fillRect(x - 1.5, y + 1 - bob, 3, 3);
  // Emblema no peito
  if (r >= 2) {
    Poly([x, y - 9 - bob, x + 3.5, y - 5 - bob, x, y - 1 - bob, x - 3.5, y - 5 - bob], RARITIES[r].color, 1);
    if (r === 3) addGlow(x, y - 5 - bob, 12, '#ff9a2e', 0.5);
  }
  // Ombreiras: de pano a placas de metal com espinhos
  const ps = a ? 4.5 + r * 0.55 : 4.5;
  const pc = a ? PAULDRON_COLORS[r] : '#2a2228';
  for (const sx of [-1, 1]) {
    const px = x + sx * 10.5, py = y - 8 - bob;
    if (r === 3) Poly([px - 1.5, py - ps + 1, px + sx * 2.5, py - ps - 4, px + 2, py - ps + 1], '#e8c070', 1);
    C(px, py, ps, pc, 1.3);
    if (a && r >= 1) {
      ctx.strokeStyle = TRIM_COLORS[r]; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(px, py, ps - 1.2, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; circle(px - 1.5, py - 1.5, ps * 0.3);
    }
  }
  // Brilho do anel na mão
  const ring = S.equip.anel;
  if (ring && ring.rarity >= 2) addGlow(x + fx * 11, y - 1 - bob, 10, RARITIES[ring.rarity].color, 0.5);
  // Capuz e rosto
  C(x, y - 19 - bob, 10.5, hood, 1.5);
  Poly([x - fx * 6, y - 26 - bob, x - fx * 15, y - 18 - bob, x - fx * 7, y - 14 - bob], hood, 1.2);
  if (P.face.y > -0.6) {
    const ox = P.face.x * 2.5;
    E(x + ox, y - 17 - bob, 6.5, 6, '#c89a74', 1);
    ctx.fillStyle = hood; ctx.beginPath(); ctx.ellipse(x + ox, y - 21 - bob, 7.5, 3.5, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = sk ? sk.eye : '#e8f8ff';
    ctx.fillRect(x - 3.5 + ox * 1.3, y - 18 - bob, 2, 2.5); ctx.fillRect(x + 1.5 + ox * 1.3, y - 18 - bob, 2, 2.5);
    addGlow(x + ox, y - 17 - bob, 9, '#8ad7ff', 0.25);
  }
  // Elmo de metal por cima do capuz (armadura épica ou lendária)
  if (sk) drawSkinFX(x, y, bob, sk);
  else if (r >= 2) {
    const hc = r === 3 ? '#4a4252' : '#6a6a7a', trim = TRIM_COLORS[r];
    shape(hc, () => ctx.arc(x, y - 21 - bob, 10.5, Math.PI * 1.02, Math.PI * 1.98), 1.4);
    ctx.fillStyle = trim; ctx.fillRect(x - 10.5, y - 22.5 - bob, 21, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x - 6, y - 29 - bob, 3, 5);
    if (P.face.y > -0.6) { ctx.fillStyle = hc; ctx.fillRect(x + P.face.x * 2.5 - 1, y - 22 - bob, 2, 5); }
    if (r === 3) {
      // Crista dourada
      Poly([x - 1.5, y - 31 - bob, x, y - 38 - bob, x + 1.5, y - 31 - bob], '#e8c070', 1);
      addGlow(x, y - 33 - bob, 8, '#ffb04a', 0.35);
    }
  }
}

function drawPlayer() {
  if (Game.state === 'dead') return;
  const bob = P.moving ? Math.abs(Math.sin(P.walkT * 12)) * 2 : 0;
  const walk = P.moving ? Math.sin(P.walkT * 12) : 0;
  const fx = P.face.x >= 0 ? 1 : -1;
  const faceAng = Math.atan2(P.face.y, P.face.x);

  // Rastros da esquiva
  for (const g of P.ghosts) {
    ctx.globalAlpha = g.t * 1.6;
    ctx.fillStyle = '#3a4a7a'; ellipse(g.x, g.y - 6, 11, 16);
  }
  ctx.globalAlpha = 1;

  if (P.slowT > 0) {
    ctx.strokeStyle = 'rgba(232,232,240,0.5)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) { const a = i * 0.8 + 0.3; ctx.beginPath(); ctx.moveTo(P.x - Math.cos(a) * 16, P.y - Math.sin(a) * 16); ctx.lineTo(P.x + Math.cos(a) * 16, P.y + Math.sin(a) * 16); ctx.stroke(); }
  }
  if (P.buff) addGlow(P.x, P.y - 6, 40, SHRINE_BUFFS[P.buff.type].color, 0.25 + Math.sin(Game.time * 5) * 0.08);
  // Fúria: aura de fogo
  if (P.furyT > 0) {
    addGlow(P.x, P.y - 8, 48, '#ff5a2a', 0.35 + Math.sin(Game.time * 12) * 0.1);
    addLight(P.x, P.y, 120, 0.6);
  }
  // Giro Sombrio
  if (P.spinT > 0) {
    const R0 = 100 * (1 + P.st.range / 100), a0 = Game.time * 30;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = '#b46bff'; ctx.globalAlpha = (P.spinT / 0.4) * (0.5 - i * 0.12); ctx.lineWidth = 12 - i * 3;
      ctx.beginPath(); ctx.arc(P.x, P.y - 4, R0 * (0.6 + i * 0.18), a0 + i, a0 + i + Math.PI * 1.3); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    addGlow(P.x, P.y, R0, '#b46bff', 0.25 * P.spinT / 0.4);
  }

  let swordAng = faceAng + (fx > 0 ? 0.9 : -0.9);
  if (P.spinT > 0) swordAng = Game.time * 30;
  if (P.atkTimer > 0) {
    const A = P.atk;
    const prog = 1 - P.atkTimer / A.dur;
    const from = P.combo ? P.atkAngle + A.arc / 2 : P.atkAngle - A.arc / 2;
    const dir = P.combo ? -1 : 1;
    swordAng = from + dir * A.arc * prog;
    const w = S.equip.arma;
    const col = A.counter ? '#8ad7ff' : A.fin ? '#ffd84a' : (w && !w.wooden && w.rarity >= 1 ? RARITIES[w.rarity].color : '#ffffff');
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = col; ctx.globalAlpha = (A.fin ? 0.5 : 0.35) - i * 0.1;
      ctx.lineWidth = (A.fin ? 18 : 14) - i * 4;
      ctx.beginPath();
      const r = A.range * (0.62 + i * 0.12);
      if (dir > 0) ctx.arc(P.x, P.y - 4, r, from, swordAng); else ctx.arc(P.x, P.y - 4, r, swordAng, from);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    addGlow(P.x + Math.cos(P.atkAngle) * 35, P.y + Math.sin(P.atkAngle) * 35, 40, col, 0.25);
  }

  shadow(P.x, P.y + 13, 14, 5);
  if (P.invuln > 0 && Math.floor(P.invuln * 20) % 2 === 0) ctx.globalAlpha = 0.4;
  if (P.dodgeT > 0 || P.dashT > 0) ctx.globalAlpha = 0.6;
  // Corpo inclina ao andar, avança no golpe e recua ao levar dano
  let ox = 0, oy = 0, lean = P.moving ? P.face.x * 0.07 : 0;
  if (P.atkTimer > 0) {
    const pr = 1 - P.atkTimer / P.atk.dur, push = Math.sin(pr * Math.PI) * (P.atk.fin ? 8 : 5);
    ox += Math.cos(P.atkAngle) * push; oy += Math.sin(P.atkAngle) * push;
    lean += Math.cos(P.atkAngle) * 0.12 * Math.sin(pr * Math.PI);
  }
  if (P.hurtT > 0) {
    const kd = Math.hypot(P.kbx, P.kby) || 1, h = P.hurtT / 0.3;
    ox += P.kbx / kd * 4 * h; oy += P.kby / kd * 4 * h;
    lean -= (P.kbx / kd) * 0.2 * h;
    addGlow(P.x, P.y - 8, 34, '#ff2a2a', 0.5 * h);
  }
  ctx.save();
  ctx.translate(P.x + ox, P.y + 13 + oy); ctx.rotate(lean); ctx.translate(-P.x, -(P.y + 13));
  const behind = Math.sin(swordAng) < -0.2;
  if (behind) drawSword(swordAng, bob);
  drawKaelBody(P.x, P.y, bob, fx, walk);
  if (!behind) drawSword(swordAng, bob);
  ctx.restore();
  ctx.globalAlpha = 1;
}

// ---------- Itens no chão e projéteis ----------
function drawPickup(p) {
  const bob = Math.sin(p.t * 5) * 2;
  if (p.kind === 'coin') { shadow(p.x, p.y + 6, 5, 2); drawCoinIcon(p.x, p.y - 3 + bob, 5); addGlow(p.x, p.y - 3, 12, '#ffcf4a', 0.25); }
  else if (p.kind === 'fragment') {
    shadow(p.x, p.y + 8, 7, 3);
    ctx.save(); ctx.translate(p.x, p.y - 6 + bob); ctx.rotate(Math.sin(p.t * 2) * 0.3);
    R(-6, -7, 12, 14, 2, '#e8d8b0', 1.2);
    ctx.fillStyle = '#b46bff'; ctx.fillRect(-4, -3, 8, 1.5); ctx.fillRect(-4, 1, 6, 1.5);
    R(-7, -9, 14, 3, 1.5, '#8a6a3a', 1); R(-7, 6, 14, 3, 1.5, '#8a6a3a', 1);
    ctx.restore();
    addGlow(p.x, p.y - 6, 26, '#b46bff', 0.5);
    addLight(p.x, p.y, 70, 0.6);
  }
  else if (p.kind === 'potion') { shadow(p.x, p.y + 8, 7, 3); drawPotionIcon(p.x, p.y - 4 + bob, 1.1); addGlow(p.x, p.y - 2, 18, '#ff4a6a', 0.35); }
  else {
    const R2 = RARITIES[p.item.rarity];
    if (p.item.rarity >= 1) {
      ctx.globalAlpha = 0.25 + Math.sin(p.t * 4) * 0.1;
      ctx.fillStyle = R2.color; ctx.fillRect(p.x - 3, p.y - 90, 6, 90);
      ctx.globalAlpha = 1;
      addGlow(p.x, p.y - 40, 40, R2.color, 0.3);
    }
    addLight(p.x, p.y, 60, 0.6);
    shadow(p.x, p.y + 8, 10, 4);
    R(p.x - 9, p.y - 12 + bob, 18, 16, 3, '#4a2e1a', 1.5);
    ctx.fillStyle = R2.color; ctx.fillRect(p.x - 9, p.y - 6 + bob, 18, 3);
  }
}

function drawTelegraph(t) {
  const prog = 1 - t.t / t.max;
  const a = 0.12 + 0.28 * prog + Math.sin(Game.time * 22) * 0.05;
  ctx.fillStyle = `rgba(220,20,40,${a})`;
  ctx.strokeStyle = `rgba(255,60,70,${Math.min(1, a + 0.35)})`; ctx.lineWidth = 2;
  if (t.kind === 'circle') {
    ellipse(t.x, t.y, t.r, t.r * 0.75);
    ctx.beginPath(); ctx.ellipse(t.x, t.y, t.r, t.r * 0.75, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(255,40,60,${0.25})`; ellipse(t.x, t.y, t.r * prog, t.r * 0.75 * prog);
  } else if (t.kind === 'ring') {
    ctx.beginPath(); ctx.ellipse(t.x, t.y, t.r * (1 + prog * 0.6), t.r * 0.75 * (1 + prog * 0.6), 0, 0, TAU); ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(t.x1, t.y1); ctx.rotate(Math.atan2(t.y2 - t.y1, t.x2 - t.x1));
    const len = Math.hypot(t.x2 - t.x1, t.y2 - t.y1);
    if (t.thin) ctx.fillStyle = `rgba(220,20,40,${a * 0.6})`;
    ctx.fillRect(0, -t.w / 2, len, t.w);
    if (!t.thin) { ctx.fillStyle = 'rgba(255,40,60,0.3)'; ctx.fillRect(0, -t.w / 2, len * prog, t.w); }
    ctx.restore();
  }
}

// ---------- Eventos de zona ----------
function drawEventObject(ev) {
  const bob = Math.sin(Game.time * 3) * 3;
  if (ev.type === 'santuario') {
    const B = SHRINE_BUFFS[ev.buff];
    shadow(ev.x, ev.y + 6, 26, 8);
    R(ev.x - 22, ev.y - 6, 44, 12, 3, '#3a3444', 1.5);
    R(ev.x - 16, ev.y - 50, 6, 46, 1, '#5a1a1a', 1.2); R(ev.x + 10, ev.y - 50, 6, 46, 1, '#5a1a1a', 1.2);
    R(ev.x - 24, ev.y - 58, 48, 8, 2, '#7a2222', 1.5);
    C(ev.x, ev.y - 26 + bob, 8, B.color, 1.5);
    addGlow(ev.x, ev.y - 26, 60, B.color, 0.5);
    addLight(ev.x, ev.y - 20, 180, 0.9);
    outlinedText(`Santuário da ${B.name}`, ev.x, ev.y - 70, B.color, 12);
    outlinedText(`${Math.ceil(ev.t)}s`, ev.x, ev.y + 24, '#ddd', 11);
  } else {
    const fighting = ev.opened && ev.unlock === undefined, unlocking = ev.unlock !== undefined;
    const sh = unlocking ? Math.sin(Game.time * 60) * 2.5 : 0;
    drawChestSprite(ev.x + sh, ev.y, 0, fighting);
    addGlow(ev.x, ev.y - 14, 55, '#b46bff', 0.45 + Math.sin(Game.time * 4) * 0.1 + (unlocking ? 0.3 : 0));
    addLight(ev.x, ev.y - 10, 170, 0.85);
    if (unlocking) {
      // Luz escapando pela fresta da tampa
      ctx.fillStyle = `rgba(255,220,140,${0.5 + Math.sin(Game.time * 30) * 0.3})`;
      ctx.fillRect(ev.x - 20 + sh, ev.y - 25, 40, 3);
      addGlow(ev.x, ev.y - 24, 70, '#ffd84a', 0.6);
    }
    outlinedText(fighting ? 'Derrote os guardiões!' : unlocking ? 'Abrindo...' : 'Baú Amaldiçoado', ev.x, ev.y - 50 + bob * 0.3, fighting ? '#ff8a7a' : '#d8a8ff', 12);
  }
}

// Baú desenhado no mundo. lid: 0 = fechado, 1 = aberto. chained: correntes do selo
function drawChestSprite(x, y, lid, chained) {
  shadow(x, y + 8, 26, 8);
  // Corpo
  R(x - 22, y - 22, 44, 28, 2, '#5a3a1e', 2);
  ctx.fillStyle = '#6e4a26'; ctx.fillRect(x - 20, y - 20, 40, 4);
  ctx.strokeStyle = '#3e2812'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 21, y - 10); ctx.lineTo(x + 21, y - 10); ctx.moveTo(x - 21, y - 1); ctx.lineTo(x + 21, y - 1); ctx.stroke();
  R(x - 17, y - 22, 5, 28, 1, '#9a7a3a', 1.2); R(x + 12, y - 22, 5, 28, 1, '#9a7a3a', 1.2);
  if (lid > 0) {
    // Interior brilhando
    ctx.fillStyle = '#1a0e06'; ctx.fillRect(x - 20, y - 24, 40, 5);
    ctx.fillStyle = `rgba(255,215,120,${0.9 * lid})`; ctx.fillRect(x - 18, y - 24, 36, 3);
    // Tampa aberta (vista de cima, inclinada para trás)
    const ly = y - 24 - 16 * lid;
    Poly([x - 23, y - 24, x + 23, y - 24, x + 21, ly, x - 21, ly], '#6e4a26', 2);
    R(x - 17, ly, 5, y - 24 - ly, 1, '#9a7a3a', 1); R(x + 12, ly, 5, y - 24 - ly, 1, '#9a7a3a', 1);
  } else {
    // Tampa fechada (arredondada)
    shape('#6e4a26', () => { ctx.moveTo(x - 23, y - 20); ctx.lineTo(x - 23, y - 28); ctx.quadraticCurveTo(x, y - 44, x + 23, y - 28); ctx.lineTo(x + 23, y - 20); ctx.closePath(); }, 2);
    R(x - 17, y - 36, 5, 16, 1, '#9a7a3a', 1.2); R(x + 12, y - 36, 5, 16, 1, '#9a7a3a', 1.2);
  }
  R(x - 5, y - 20, 10, 10, 1.5, '#d8a54a', 1.5);
  ctx.fillStyle = '#120a04'; circle(x, y - 16, 1.6);
  if (chained) {
    ctx.strokeStyle = '#8a8aa0'; ctx.lineWidth = 2.5;
    for (const k of [-1, 1]) {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const t = i / 6; ctx.lineTo(x + k * (-24 + 48 * t), y - 34 + 30 * t + Math.sin(i) * 1.5); }
      ctx.stroke();
    }
    ctx.fillStyle = '#b46bff'; circle(x, y - 19, 4 + Math.sin(Game.time * 6) * 1);
    addGlow(x, y - 19, 30, '#c86aff', 0.6);
  }
}
function drawOpenChest(c) {
  const lid = Math.min(1, c.t / 0.35), fade = Math.min(1, (8 - c.t) / 1.5);
  ctx.globalAlpha = fade;
  drawChestSprite(c.x, c.y, lid, false);
  // Feixe de luz subindo
  if (c.t < 3) {
    const a = (1 - c.t / 3) * 0.55;
    const g = ctx.createLinearGradient(0, c.y - 25, 0, c.y - 180);
    g.addColorStop(0, `rgba(255,220,140,${a})`); g.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(c.x - 18, c.y - 24); ctx.lineTo(c.x + 18, c.y - 24); ctx.lineTo(c.x + 34, c.y - 180); ctx.lineTo(c.x - 34, c.y - 180); ctx.fill();
    addGlow(c.x, c.y - 30, 90, '#ffd84a', a);
  }
  addLight(c.x, c.y - 20, 150, 0.7 * fade);
  ctx.globalAlpha = 1;
}

// ---------- Mundo ----------
function drawWorld() {
  const Z = world.Z;
  const x0 = cam.x - 60, x1 = cam.x + VW + 60, y0 = cam.y - 60, y1 = cam.y + VH + 120;
  // Chão pré-pintado (só a parte visível)
  const gx = Math.max(0, Math.floor(cam.x) - 2), gy = Math.max(0, Math.floor(cam.y) - 2);
  const gw = Math.min(world.w - gx, Math.ceil(VW) + 4), gh = Math.min(world.h - gy, Math.ceil(VH) + 4);
  ctx.fillStyle = '#050403'; ctx.fillRect(cam.x - 400, cam.y - 400, VW + 800, VH + 800);
  if (gw > 0 && gh > 0) ctx.drawImage(world.ground, gx, gy, gw, gh, gx, gy, gw, gh);
  drawLandmarkFX();
  drawHomeWall();
  drawOpenGround();
  for (const o of world.obstacles) if (o.noCollide && o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) drawGroundDeco(o);

  // Poças de veneno
  for (const h of world.hazards) {
    const a = Math.min(1, h.t, (h.max - h.t) * 4);
    ctx.globalAlpha = a * 0.55;
    ctx.fillStyle = '#3a8a2a'; ellipse(h.x, h.y, h.r, h.r * 0.7);
    ctx.globalAlpha = a * 0.6;
    ctx.fillStyle = '#7aff5a'; ellipse(h.x + Math.sin(h.t * 3) * 4, h.y - 2, h.r * 0.45, h.r * 0.3);
    ctx.globalAlpha = 1;
    addGlow(h.x, h.y, h.r * 1.2, '#5aff3a', 0.2 * a);
  }
  for (const t of world.telegraphs) drawTelegraph(t);
  drawMovesGround();
  // Onda de Choque
  if (P.wave) {
    const k = P.wave.r / P.wave.max;
    ctx.strokeStyle = `rgba(255,210,140,${0.8 * (1 - k)})`; ctx.lineWidth = 10 * (1 - k) + 2;
    ctx.beginPath(); ctx.ellipse(P.x, P.y, P.wave.r, P.wave.r * 0.75, 0, 0, TAU); ctx.stroke();
    addLight(P.x, P.y, P.wave.r + 60, 0.5 * (1 - k));
  }
  for (const p of world.portals) if (p.kind) drawDoorPortal(p); else drawPortal(p);
  for (const p of world.pickups) drawPickup(p);
  for (const c of world.corpses) drawCorpse(c);

  // Ordena por Y para dar profundidade
  const list = [];
  for (const o of world.obstacles) {
    if (o.noCollide) continue;
    const oy = o.shape === 'rect' ? o.y + o.h : o.y;
    const ox = o.shape === 'rect' ? o.x + o.w / 2 : o.x;
    if (ox > x0 - 120 && ox < x1 + 120 && oy > y0 && oy < y1 + 170) list.push({ y: oy, f: () => drawObstacle(o) });
  }
  for (const n of world.npcs) list.push({ y: n.y, f: () => drawNPC(n) });
  sideDrawables(list);
  drawSecret(list);
  drawOpenList(list);
  drawLifeList(list);
  const ev = world.event;
  if (ev && ev.x !== undefined) list.push({ y: ev.y, f: () => drawEventObject(ev) });
  for (const c of world.openChests) list.push({ y: c.y, f: () => drawOpenChest(c) });
  for (const e of world.enemies) {
    if (e.x < x0 - 80 || e.x > x1 + 80 || e.y < y0 - 80 || e.y > y1 + 80) continue;
    list.push({ y: e.y, f: () => drawEnemy(e) });
  }
  if (world.boss) list.push({ y: world.boss.y, f: () => drawEnemy(world.boss) });
  list.push({ y: P.y, f: drawPlayer });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) e.f();

  for (const p of particles) {
    if (p.glow) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // Luz do Kael (tremula um pouco, como tocha)
  const flick = 1 + Math.sin(Game.time * 9) * 0.02 + Math.sin(Game.time * 23) * 0.015;
  addLight(P.x, P.y - 10, Z.light * flick * (hasRule('breu') ? 0.6 : 1), 1);
  for (const p of world.projectiles) addLight(p.x, p.y, 70, 0.7);
}

// Depois da escuridão: brilhos, projéteis, partículas mágicas e textos
function drawOverlayWorld() {
  for (const o of world.obstacles) if (o.type === 'bunting') drawProp(o);   // bandeirinhas passam por cima de tudo
  ctx.globalCompositeOperation = 'lighter';
  for (const g of glows) {
    if (g.x < cam.x - g.r - 50 || g.x > cam.x + VW + g.r + 50 || g.y < cam.y - g.r - 50 || g.y > cam.y + VH + g.r + 50) continue;
    ctx.globalAlpha = Math.max(0, Math.min(1, g.a));
    ctx.drawImage(glowSprite(g.color), g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
  }
  ctx.globalAlpha = 1;
  for (const b of world.bolts) {
    ctx.globalAlpha = b.t / 0.22;
    ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    for (let i = 1; i < 6; i++) { const k = i / 6; ctx.lineTo(b.x1 + (b.x2 - b.x1) * k + rand(-8, 8), b.y1 + (b.y2 - b.y1) * k + rand(-8, 8)); }
    ctx.lineTo(b.x2, b.y2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const p of world.projectiles) {
    ctx.drawImage(glowSprite(p.color), p.x - p.r * 3, p.y - p.r * 3, p.r * 6, p.r * 6);
  }
  for (const p of particles) {
    if (!p.glow) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    if (p.streak) { ctx.strokeStyle = p.color; ctx.lineWidth = p.size * 0.7; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.stroke(); }
    else circle(p.x, p.y, p.size * 0.6);
  }
  for (const a of ambient) {
    const tw = a.type === 'firefly' ? 0.5 + Math.sin(a.t * 3) * 0.5 : 0.6;
    ctx.globalAlpha = Math.min(1, a.life) * tw * (a.type === 'ash' ? 0.35 : 0.8);
    if (a.type === 'ash') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = a.color; ctx.fillRect(a.x, a.y, 2, 2); ctx.globalCompositeOperation = 'lighter'; }
    else { ctx.fillStyle = a.color; circle(a.x, a.y, a.type === 'dust' ? 1.2 : 1.8); }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  for (const p of world.projectiles) { ctx.fillStyle = '#fff'; circle(p.x, p.y, p.r * 0.45); }

  // Névoa
  for (let i = 0; i < 6; i++) {
    const fx = ((i * 523 + Game.time * (8 + i * 2)) % (world.w + 600)) - 300;
    const fy = (i * 311 + Math.sin(Game.time * 0.1 + i) * 120 + 200) % world.h;
    if (fx < cam.x - 400 || fx > cam.x + VW + 400 || fy < cam.y - 400 || fy > cam.y + VH + 400) continue;
    const gr = ctx.createRadialGradient(fx, fy, 0, fx, fy, 320);
    gr.addColorStop(0, 'rgba(120,120,150,0.07)'); gr.addColorStop(1, 'rgba(120,120,150,0)');
    ctx.fillStyle = gr; ctx.fillRect(fx - 320, fy - 320, 640, 640);
  }

  for (const t of texts) {
    ctx.globalAlpha = Math.min(1, t.life * 2);
    if (t.kind) drawFancyText(t); else outlinedText(t.text, t.x, t.y, t.color, t.size);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ox, oy) {
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, W, H);
  lctx.fillStyle = `rgba(4,3,10,${worldDark()})`;
  lctx.fillRect(0, 0, W, H);
  lctx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const x = (l.x - ox) * ZOOM, y = (l.y - oy) * ZOOM, r = l.r * ZOOM;
    if (x < -r || y < -r || x > W + r || y > H + r) continue;
    lctx.globalAlpha = Math.max(0, Math.min(1, l.a));
    lctx.drawImage(LIGHT_SPRITE, x - r, y - r, r * 2, r * 2);
  }
  lctx.globalAlpha = 1;
  ctx.drawImage(lightCanvas, 0, 0, W, H);
}

function drawVignette() {
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const ratio = P.hp / P.st.maxHp;
  if (ratio < 0.35 && Game.state === 'playing') {
    const a = (0.35 - ratio) * 1.6 * (S.settings.flash ? 0.7 + Math.sin(Game.time * 6) * 0.3 : 0.6);
    const r = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
    r.addColorStop(0, 'rgba(120,0,10,0)'); r.addColorStop(1, `rgba(150,0,20,${a})`);
    ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);
  }
  if (flashT > 0) { ctx.fillStyle = flashColor; ctx.fillRect(0, 0, W, H); }
}

// ---------- HUD ----------
function bar(x, y, w, h, ratio, bg, fg, fg2, label) {
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  if (ratio > 0) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, fg); g.addColorStop(1, fg2 || fg);
    ctx.fillStyle = g; ctx.fillRect(x, y, w * clamp(ratio, 0, 1), h);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x, y, w * clamp(ratio, 0, 1), Math.max(1, h * 0.25));
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.85)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(107,83,50,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
  if (label) {
    ctx.fillStyle = '#fff'; ctx.font = `bold ${Math.round(h * 0.72)}px ${HUD_FONT}`; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h * 0.78);
  }
}
// Moldura de ferro escuro com filete de bronze e cantos rebitados
function hudPanel(x, y, w, h) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(30,24,18,0.88)'); g.addColorStop(1, 'rgba(14,11,9,0.9)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(0,0,0,0.9)'; ctx.lineWidth = 3; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = '#6b5332'; ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.strokeStyle = 'rgba(216,165,74,0.18)'; ctx.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
  ctx.fillStyle = '#a07c44';
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 4, y + 4], [x + 4, y + h - 4], [x + w - 4, y + h - 4]]) { ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3); }
}

// ---------- Minimapa ----------
function drawMinimap(x, y, mw) {
  const sc = mw / world.w, mh = world.h * sc;
  ctx.fillStyle = 'rgba(10,8,16,0.78)'; rrect(x - 4, y - 4, mw + 8, mh + 8, 8);
  Game.mm = { x, y, w: mw, h: mh };   // toque aqui abre o mapa grande
  ctx.drawImage(world.mini, x, y, mw, mh);
  drawFogMinimap(x, y, sc);
  // Área visível
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  ctx.strokeRect(x + Math.max(0, cam.x) * sc, y + Math.max(0, cam.y) * sc, Math.min(world.w, VW) * sc, Math.min(world.h, VH) * sc);
  drawOpenMinimap(x, y, sc);
  for (const p of world.portals) {
    if (p.kind === 'crypt') continue;
    ctx.fillStyle = zoneUnlocked(p.to) ? '#5aff9a' : '#666';
    ctx.beginPath(); ctx.arc(x + p.x * sc, y + p.y * sc, 3.5, 0, TAU); ctx.fill();
  }
  for (const n of world.npcs) { ctx.fillStyle = '#ffd84a'; ctx.fillRect(x + n.x * sc - 2, y + n.y * sc - 2, 4, 4); }
  for (const e of world.enemies) {
    const thief = e.D.ai === 'thief';
    if (!thief && !e.named && !fogSeen(e.x, e.y)) continue;
    ctx.fillStyle = thief ? '#ffd84a' : e.elite ? '#ff8a2a' : 'rgba(255,70,80,0.8)';
    const r = thief || e.elite ? 2.5 : 1.5;
    ctx.fillRect(x + e.x * sc - r, y + e.y * sc - r, r * 2, r * 2);
  }
  if (world.event && world.event.x !== undefined) {
    ctx.fillStyle = EVENT_INFO[world.event.type].color;
    ctx.fillRect(x + world.event.x * sc - 3, y + world.event.y * sc - 3, 6, 6);
  }
  if (world.boss) {
    ctx.fillStyle = `rgba(255,40,80,${0.6 + Math.sin(Game.time * 8) * 0.4})`;
    ctx.beginPath(); ctx.arc(x + world.boss.x * sc, y + world.boss.y * sc, 5, 0, TAU); ctx.fill();
  }
  // Kael (triângulo apontando para onde olha)
  const px = x + P.x * sc, py = y + P.y * sc, a = Math.atan2(P.face.y, P.face.x);
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(px + Math.cos(a) * 5, py + Math.sin(a) * 5);
  ctx.lineTo(px + Math.cos(a + 2.4) * 4, py + Math.sin(a + 2.4) * 4);
  ctx.lineTo(px + Math.cos(a - 2.4) * 4, py + Math.sin(a - 2.4) * 4);
  ctx.fill();
  // Relógio da vila / área explorada
  const lab = world.Z.dungeon || world.Z.fixedDark ? '' : world.Z.open ? `${world.Z.noSky ? '' : timeOfDayLabel() + ' · '}${Math.round(fogExplored() * 100)}% explorado` : world.Z.safe ? `${timeOfDayLabel()}${world.weather && world.weather.type === 'chuva' ? ' · chuva' : ''}` : world.Z.endless ? '' : `Explorado ${Math.round(fogExplored() * 100)}%`;
  if (lab) outlinedText(lab, x + mw / 2, y + mh + 16, '#b8a888', 11);
  return mh;
}

// Seta na borda da tela apontando para algo fora de vista
function drawEdgeArrow(wx, wy, color, label, icon) {
  const sx = (wx - cam.x) * ZOOM, sy = (wy - cam.y) * ZOOM, m = 46;
  if (sx > 0 && sx < W && sy > 0 && sy < H) return;
  const cx = W / 2, cy = H / 2, a = Math.atan2(sy - cy, sx - cx);
  const k = Math.min((W / 2 - m) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(a) || 1e-6));
  const x = cx + Math.cos(a) * k, y = cy + Math.sin(a) * k;
  const pulse = 1 + Math.sin(Game.time * 6) * 0.12;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(pulse, pulse);
  ctx.fillStyle = color; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -11); ctx.lineTo(-3, 0); ctx.lineTo(-8, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const lx = x - Math.cos(a) * 28, ly = y - Math.sin(a) * 28;
  if (icon) drawIco(icon, lx, ly - (label ? 6 : 0), 18, color);
  if (label) outlinedText(label, lx, ly + (icon ? 14 : 4), color, 12);
}

// Fala do chefe: placa com nome e texto, com as letras aparecendo aos poucos
function drawBossDialog() {
  const d = Game.dialog;
  if (!d || d.delay > 0) return;
  const shown = 4.5 - d.t, a = Math.min(1, shown * 4, d.t * 2);
  const small = W < 700, bw = Math.min(W - 24, 560), bx = (W - bw) / 2, by = small ? H - 300 : H - 190;
  const chars = Math.floor(shown * 45), text = d.text.slice(0, chars);
  ctx.globalAlpha = a;
  ctx.font = `italic ${small ? 14 : 16}px ${HUD_FONT}`;
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > bw - 40 && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const bh = 44 + Math.max(1, lines.length) * 20;
  hudPanel(bx, by, bw, bh);
  ctx.fillStyle = 'rgba(120,10,24,0.25)'; ctx.fillRect(bx + 3, by + 3, bw - 6, bh - 6);
  outlinedText(d.name, bx + 20, by + 24, '#ff7a6a', small ? 14 : 16, 'left', TITLE_FONT);
  ctx.font = `italic ${small ? 14 : 16}px ${HUD_FONT}`; ctx.fillStyle = '#f0e2c8'; ctx.textAlign = 'left';
  lines.forEach((l, i) => ctx.fillText(l, bx + 20, by + 48 + i * 20));
  ctx.globalAlpha = 1;
}

// Joystick do celular: sempre visível num canto; vai para onde o dedo tocar
function drawJoystick() {
  const j = Input.joy;
  const bx = j.active ? j.bx : 95, by = j.active ? j.by : H - 120;
  const a = j.active ? 1 : 0.55;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(20,14,10,0.45)'; circle(bx, by, 58);
  ctx.strokeStyle = 'rgba(216,165,74,0.7)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(bx, by, 58, 0, TAU); ctx.stroke();
  ctx.strokeStyle = 'rgba(216,165,74,0.3)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(bx, by, 38, 0, TAU); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const ang = i * Math.PI / 2;
    ctx.save(); ctx.translate(bx + Math.cos(ang) * 48, by + Math.sin(ang) * 48); ctx.rotate(ang);
    ctx.fillStyle = 'rgba(216,165,74,0.6)'; ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -5); ctx.lineTo(-3, 5); ctx.fill();
    ctx.restore();
  }
  const kx = bx + j.x * 50, ky = by + j.y * 50;
  const g = ctx.createRadialGradient(kx - 6, ky - 6, 2, kx, ky, 26);
  g.addColorStop(0, '#f0d08a'); g.addColorStop(1, '#8a6020');
  ctx.fillStyle = g; circle(kx, ky, 24);
  ctx.strokeStyle = '#2a1a0a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(kx, ky, 24, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
  // Marca o alvo da mira automática
  const t = autoAimTarget();
  if (t) {
    const sx = (t.x - cam.x) * ZOOM, sy = (t.y - cam.y) * ZOOM, r = (t.r + 10) * ZOOM, sp = Game.time * 2;
    ctx.strokeStyle = 'rgba(255,216,74,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(sx, sy, r, sp + i * Math.PI / 2, sp + i * Math.PI / 2 + 0.7); ctx.stroke(); }
  }
}

// Barra de habilidades (computador)
function drawSkillBar() {
  const list = equippedSkills().map((sk, i) => ({ sk, i }));
  const size = 44, gap = 8, x0 = 16, y0 = H - size - 16;
  list.forEach(({ sk, i }) => {
    const x = x0 + i * (size + gap), ok = true;
    if (!sk) {
      hudPanel(x, y0, size, size);
      ctx.globalAlpha = 0.4; drawIco(i < skillSlotsOpen() ? 'rune' : 'lock', x + size / 2, y0 + size / 2, 24, '#8a8070'); ctx.globalAlpha = 1;
      outlinedText(i + 1, x + 8, y0 + 13, '#8a8070', 11);
      return;
    }
    const left = P.skillCd[sk.id] || 0;
    hudPanel(x, y0, size, size);
    drawIco(sk.icon, x + size / 2, y0 + size / 2, 24, '#f0d8a0');
    const cdMax = skillCooldown(sk);
    if (ok) for (let r = 0; r < skillRank(sk.id); r++) { ctx.fillStyle = '#d8a54a'; ctx.fillRect(x + size - 8, y0 + size - 8 - r * 6, 4, 4); }
    if (ok && left > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.beginPath(); ctx.moveTo(x + size / 2, y0 + size / 2);
      ctx.arc(x + size / 2, y0 + size / 2, size * 0.7, -Math.PI / 2, -Math.PI / 2 + TAU * left / cdMax);
      ctx.save(); ctx.clip(); ctx.fillRect(x, y0, size, size); ctx.restore();
      outlinedText(Math.ceil(left), x + size / 2, y0 + size / 2 + 5, '#fff', 15);
    } else if (ok) {
      ctx.strokeStyle = 'rgba(216,165,74,0.9)'; ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y0 + 1, size - 2, size - 2);
    }
    outlinedText(i + 1, x + 8, y0 + 13, '#e8b830', 11);
  });
  let ty = y0 - 10;
  if (P.furyT > 0) { iconText('flame', `Fúria ${P.furyT.toFixed(1)}s`, x0, ty, '#ff8a4a', 13, 'left'); ty -= 20; }
  if (P.buff) { const B = SHRINE_BUFFS[P.buff.type]; iconText('shrine', `${B.name}: ${B.desc} · ${Math.ceil(P.buff.t)}s`, x0, ty, B.color, 13, 'left'); ty -= 20; }
  if (elixirOn()) { iconText('potion', `Elixir do Fundo (${S.elixirs})`, x0, ty, '#c88aff', 13, 'left'); ty -= 20; }
  if (teaActive()) { iconText('potion', `${TEAS[S.tea.id].name} · ${Math.ceil((S.tea.until - S.playTime) / 60)} min`, x0, ty, '#9adf6a', 13, 'left'); ty -= 20; }
  if (P.slowT > 0) iconText('web', 'Lento', x0, ty, '#e8e8f0', 13, 'left');
  if (SKILLS.some(canRaiseSkill)) iconText('rune', 'Habilidade disponível nos Talentos (T)', x0 + 4 * (size + gap) + 4, y0 + size / 2 + 5, '#ffd84a', 13, 'left');
}

function zoneTitle() {
  const Z = world.Z;
  if (Z.endless) return `${Z.name} — Andar ${world.floor}`;
  return (S.nightmare && !Z.safe ? 'Pesadelo · ' : '') + Z.name;
}

function drawHUD() {
  const small = W < 600;
  const pw = small ? 200 : 260;
  hudPanel(12, 12, pw, 104);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8e4f0'; ctx.font = `bold 16px ${HUD_FONT}`; ctx.fillText('Kael', 24, 35);
  ctx.fillStyle = '#e8b830'; ctx.font = `bold 13px ${HUD_FONT}`; ctx.fillText(`Nível ${S.level}`, 70, 35);
  bar(24, 44, pw - 24, 16, P.hp / P.st.maxHp, '#1e0a0e', '#e0303e', '#8a1020', `${Math.ceil(P.hp)} / ${P.st.maxHp}`);
  bar(24, 65, pw - 24, 8, S.xp / xpNext(S.level), '#14100a', '#e0b45a', '#8a6420', null);
  ctx.fillStyle = '#9a94aa'; ctx.font = `10px ${HUD_FONT}`; ctx.textAlign = 'right';
  ctx.fillText(`${S.xp} / ${xpNext(S.level)} XP`, pw, 86);
  ctx.textAlign = 'left';
  drawCoinIcon(31, 101, 6);
  ctx.fillStyle = '#e8b830'; ctx.font = `bold 14px ${HUD_FONT}`; ctx.fillText(`${S.coins}`, 43, 106);
  drawPotionIcon(110, 101, 0.9);
  ctx.fillStyle = '#ff8aa0'; ctx.fillText(P.potionCd > 0 ? `${Math.ceil(P.potionCd)}s` : `${S.potions}`, 122, 106);   // esfriando: mostra os segundos
  drawIco('scroll', small ? 152 : 160, 101, 15, '#e0c890');
  ctx.font = `bold 14px ${HUD_FONT}`; ctx.textAlign = 'left';
  ctx.fillStyle = '#e0c890'; ctx.fillText(`${S.fragments}`, small ? 162 : 170, 106);
  // Esquiva pronta?
  const dr = clamp(1 - P.dodgeCd / DODGE.cooldown, 0, 1);
  ctx.strokeStyle = dr >= 1 ? '#8ad7ff' : 'rgba(138,215,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(pw - 2, 101, 7, -Math.PI / 2, -Math.PI / 2 + TAU * dr); ctx.stroke();
  ctx.fillStyle = '#9a94aa'; ctx.font = `10px ${HUD_FONT}`; ctx.textAlign = 'right'; if (!small) ctx.fillText('Esquiva', pw - 13, 105);

  const cx = W / 2;
  // Minimapa: embaixo do painel no computador, canto superior direito no celular
  const mmW = small ? 100 : 170;
  Game.mm = null;
  if (world.Z.fixedDark) { /* dentro de casa não precisa de minimapa */ } else if (small) drawMinimap(W - mmW - 12, 12, mmW); else drawMinimap(12, 128, mmW);
  if (!Input.isTouch) drawSkillBar();
  if (world.boss) drawEdgeArrow(world.boss.x, world.boss.y, '#ff4a6a', 'Chefe', 'skull');
  const ev = world.event;
  if (ev && ev.x !== undefined) drawEdgeArrow(ev.x, ev.y, EVENT_INFO[ev.type].color, '', EVENT_INFO[ev.type].icon);
  if (ev && ev.type === 'emboscada' && ev.left !== undefined) {
    iconText('swords', `Emboscada: ${ev.left} inimigos · ${Math.ceil(ev.t)}s`, cx, small ? 186 : 92, '#ff8a7a', 15);
  }
  if (Input.isTouch && P.buff) iconText('shrine', `${SHRINE_BUFFS[P.buff.type].name} ${Math.ceil(P.buff.t)}s`, W - 70, small ? 132 : 300, SHRINE_BUFFS[P.buff.type].color, 12);
  // Tutorial
  if (tutorialActive() && Game.state === 'playing') {
    const T = TUTORIAL[S.tutorial];
    const msg = `Tutorial ${S.tutorial + 1}/${TUTORIAL.length}: ${T.text} (${Input.isTouch ? T.touch : T.key})`;
    ctx.font = `bold ${small ? 12 : 15}px ${HUD_FONT}`;
    const tw = Math.min(W - 24, ctx.measureText(msg).width + 30), ty = small ? H - 190 : H - 130;
    ctx.globalAlpha = 0.9 + Math.sin(Game.time * 4) * 0.1;
    hudPanel(cx - tw / 2, ty, tw, 36);
    ctx.fillStyle = '#ffe8a0'; ctx.textAlign = 'center'; ctx.fillText(msg, cx, ty + 23, tw - 16);
    ctx.globalAlpha = 1;
    const tg = tutorialTarget();
    if (tg) {
      const sx = (tg.x - cam.x) * ZOOM, sy = (tg.y - cam.y) * ZOOM - 90 * ZOOM + Math.sin(Game.time * 6) * 8;
      if (sx > 0 && sx < W && sy > 0 && sy < H) outlinedText('▼', sx, sy, '#ffd84a', 28);
      else drawEdgeArrow(tg.x, tg.y, '#ffd84a', '', 'cap');
    }
  }
  const thief = world.enemies.find(e => e.D.ai === 'thief' && e.hp > 0);
  if (thief) drawEdgeArrow(thief.x, thief.y, '#ffd84a', '', 'coin');
  drawSideHUD();
  drawBossDialog();

  // No celular, abates e missão aparecem embaixo do painel do Kael
  if (small && !world.Z.safe && !world.boss) {
    const need = world.Z.bossKills;
    if (need === Infinity) outlinedText(`${zoneTitle()} · ${openStatus()}`, 14, 134, '#ffc890', 11, 'left');
    else outlinedText(`${zoneTitle()} · chefe ${Math.min(world.kills, need)}/${need}`, 14, 134, '#ffc890', 11, 'left');
    if (need !== Infinity) bar(14, 140, pw - 2, 7, world.kills / need, 'rgba(0,0,0,0.6)', '#ff8a3a', '#a03a10', null);
  }

  if (world.boss) {
    const b = world.boss, bw = Math.min(480, W - 60), by = small ? 150 : 44;
    outlinedText(b.D.name + (b.enraged ? ' — ENFURECIDO' : ''), cx, by - 8, b.enraged ? '#ff5a6a' : '#e8e4f0', 16, 'center', TITLE_FONT);
    bar(cx - bw / 2, by, bw, 14, b.hp / b.maxHp, '#1e0a0e', '#d8203a', '#6a0a18', `${Math.max(0, Math.ceil(b.hp))} / ${b.maxHp}`);
  } else if (!world.Z.safe && !small) {
    outlinedText(zoneTitle(), cx, 30, S.nightmare || world.Z.endless ? '#ff9ab0' : '#e8e4f0', 15);
    const need = world.Z.bossKills;
    if (need !== Infinity) bar(cx - 120, 38, 240, 9, world.kills / need, 'rgba(0,0,0,0.6)', '#ff8a3a', '#a03a10', null);
    if (need === Infinity) outlinedText(openStatus(), cx, 50, '#ffc890', 12);
    else outlinedText(`Abates para o ${world.Z.endless ? 'guardião' : 'chefe'}: ${Math.min(world.kills, need)} / ${need}`, cx, 64, '#ffc890', 12);
  } else if (!small) {
    outlinedText(world.Z.name, cx, 30, '#e8e4f0', 15);
  }


  drawOpenHUD(cx, small);
  const npc = nearNPC();
  if (npc && Game.state === 'playing' && !Game.panel) {
    const msg = Input.isTouch ? `Toque em ${npc.name.split(',')[0]} para falar` : `[E] ou clique para falar com ${npc.name.split(',')[0]}`;
    ctx.font = `14px ${HUD_FONT}`;
    const tw = ctx.measureText(msg).width + 28;
    hudPanel(cx - tw / 2, H - 120, tw, 32);
    ctx.fillStyle = '#e8e4f0'; ctx.textAlign = 'center'; ctx.fillText(msg, cx, H - 99);
  }

  if (Game.hintT > 0 && Game.state === 'playing' && !tutorialActive()) {
    ctx.globalAlpha = Math.min(1, Game.hintT);
    const msg = Input.isTouch ? 'Arraste à esquerda para andar · Toque à direita para atacar · botão de esquiva'
                              : 'WASD andar · Clique atacar · Espaço esquivar · 1-4 habilidades · Q poção · E usar · M mapa · Esc pausa';
    ctx.font = `14px ${HUD_FONT}`;
    const tw = ctx.measureText(msg).width + 28;
    hudPanel(cx - tw / 2, H - 60, tw, 32);
    ctx.fillStyle = '#e8e4f0'; ctx.textAlign = 'center'; ctx.fillText(msg, cx, H - 39);
    ctx.globalAlpha = 1;
  }

  if (banner) {
    ctx.globalAlpha = Math.max(0, Math.min(1, banner.t, (3 - banner.t) * 3));
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(0, H * 0.3 - 46, W, banner.sub ? 90 : 64);
    outlinedText(banner.title, cx, H * 0.3, '#f0e8ff', small ? 24 : 34, 'center', TITLE_FONT);
    if (banner.sub) outlinedText(banner.sub, cx, H * 0.3 + 30, '#e8b830', small ? 13 : 16);
    ctx.globalAlpha = 1;
  }

  if (Input.isTouch && Game.state === 'playing' && !Game.panel) drawJoystick();

  if (Game.state === 'dead') {
    ctx.fillStyle = 'rgba(20,0,6,0.78)'; ctx.fillRect(0, 0, W, H);
    outlinedText('Kael caiu...', cx, H / 2 - 30, '#e0303e', 44);
    outlinedText(`Você perdeu ${Game.deathLost} moedas`, cx, H / 2 + 12, '#e8b830', 18);
    const f = respawnPoint(), where = f ? `acordar na fogueira: ${f.name}` : 'voltar à vila';
    outlinedText(`${Input.isTouch ? 'Toque' : 'Clique ou aperte Enter'} para ${where}`, cx, H / 2 + 52, '#bbb', 15);
  }
}

let lastDrawT = 0;
function draw() {
  lights = []; glows = [];
  if (Game.state === 'title') {
    const dt = Math.min(0.05, Math.max(0, Game.time - lastDrawT)); lastDrawT = Game.time;
    drawTitleScene(dt || 1 / 60);
    const fa = fadeAlpha();
    if (fa > 0) { ctx.fillStyle = `rgba(4,3,8,${fa})`; ctx.fillRect(0, 0, W, H); }
    return;
  }
  ctx.fillStyle = '#050408'; ctx.fillRect(0, 0, W, H);
  const sx = shakeT > 0 ? rand(-1, 1) * shakeMag : 0;
  const sy = shakeT > 0 ? rand(-1, 1) * shakeMag : 0;
  const ox = Math.round(cam.x) - sx, oy = Math.round(cam.y) - sy;
  ctx.save();
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-ox, -oy);
  drawWorld();
  ctx.restore();
  drawLighting(ox, oy);
  ctx.save();
  ctx.scale(ZOOM, ZOOM);
  ctx.translate(-ox, -oy);
  drawOverlayWorld();
  ctx.restore();
  drawWeatherOverlay();
  drawPhase2Overlay();
  if (Game.critFlash > 0) { ctx.fillStyle = `rgba(255,236,190,${Game.critFlash * 1.6})`; ctx.fillRect(0, 0, W, H); }
  drawVignette();
  drawSlowmo();
  if (Game.state !== 'title') drawHUD();
  const fa = fadeAlpha();
  if (fa > 0) { ctx.fillStyle = `rgba(4,3,8,${fa})`; ctx.fillRect(0, 0, W, H); }
}
