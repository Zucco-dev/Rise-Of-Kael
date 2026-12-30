/* =========================================================
   RISE OF KAEL — world.js
   Criação das zonas (vila, floresta, caverna...), colisões,
   portais, efeitos visuais, ambiente e câmera
   ========================================================= */

let world = null;
const cam = { x: 0, y: 0 };
const particles = [], texts = [], ambient = [];
let shakeT = 0, shakeMag = 0;
let banner = null;    // { title, sub, t }
let flashT = 0, flashColor = '#fff';

// ---------- Efeitos ----------
function burst(x, y, color, n, spd, glow = false) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), v = rand(spd * 0.3, spd);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.3, 0.7), max: 0.7, color, size: rand(2, 5), glow });
  }
}
function slash(x, y, ang, color) {
  for (let i = 0; i < 6; i++) {
    const a = ang + rand(-0.5, 0.5), v = rand(150, 380);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.15, 0.3), max: 0.3, color, size: rand(2, 4), glow: true, streak: true });
  }
}
// kind: 'crit' (dourado, grande, salta), 'hurt' (dano no Kael), 'poison' (verde), 'heal'
function addText(x, y, text, color, size, kind) {
  texts.push({ x, y, text, color, size, life: kind === 'crit' ? 1.2 : 1, max: kind === 'crit' ? 1.2 : 1, vx: rand(-20, 20), kind });
}
function shake(t, mag) {
  const k = S.settings.shake;   // acessibilidade: intensidade do tremor (0 = desligado)
  if (k <= 0) return;
  shakeT = Math.max(shakeT, t); shakeMag = Math.max(shakeMag, mag * k);
}
function showBanner(title, sub) { banner = { title, sub, t: 3 }; }
function screenFlash(color, t = 0.15) { if (!S.settings.flash) return; flashColor = color; flashT = t; }

function updateEffects(dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    const f = 1 - Math.min(1, 5 * dt);
    p.vx *= f; p.vy *= f;
    if (p.grav) p.vy += p.grav * dt;
    p.life -= dt;
  }
  if (P.hurtT > 0) P.hurtT -= dt;
  if (Game.critFlash > 0) Game.critFlash -= dt;
  if (Game.dialog) { Game.dialog.t -= dt; Game.dialog.delay -= dt; if (Game.dialog.t <= 0) Game.dialog = null; }
  for (const t of texts) { t.y -= 45 * dt; t.x += t.vx * dt; t.life -= dt; }
  for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
  for (let i = texts.length - 1; i >= 0; i--) if (texts[i].life <= 0) texts.splice(i, 1);
  shakeT -= dt;
  if (shakeT <= 0) shakeMag = 0;
  flashT -= dt;
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  if (world) updateAmbient(dt);
}

// ---------- Ambiente (vagalumes, poeira, cinzas, brasas) ----------
function newAmbient(anywhere) {
  const type = world.Z.ambient;
  const x = cam.x + rand(-50, VW + 50);
  const y = anywhere ? cam.y + rand(-50, VH + 50) : (type === 'ember' ? cam.y + VH + 30 : cam.y + rand(-50, VH + 50));
  const a = { type, x, y, t: rand(0, 10), life: rand(4, 9) };
  if (type === 'firefly') { a.vx = rand(-15, 15); a.vy = rand(-15, 15); a.color = '#d8ff6a'; }
  if (type === 'dust') { a.vx = rand(-6, 6); a.vy = rand(-10, -2); a.color = '#8ad7ff'; }
  if (type === 'ash') { a.vx = rand(30, 70); a.vy = rand(10, 30); a.color = '#9a8a7a'; }
  if (type === 'ember') { a.vx = rand(-15, 15); a.vy = rand(-60, -25); a.color = '#ff6a2a'; }
  return a;
}
function updateAmbient(dt) {
  const target = world.Z.ambient === 'ash' ? 70 : 40;
  while (ambient.length < target) ambient.push(newAmbient(true));
  for (let i = ambient.length - 1; i >= 0; i--) {
    const a = ambient[i];
    a.t += dt; a.life -= dt;
    a.x += (a.vx + Math.sin(a.t * 1.3) * 10) * dt;
    a.y += (a.vy + Math.cos(a.t * 1.1) * 6) * dt;
    if (a.life <= 0 || a.x < cam.x - 80 || a.x > cam.x + VW + 80 || a.y < cam.y - 80 || a.y > cam.y + VH + 80) ambient[i] = newAmbient(false);
  }
}

// ---------- Colisões ----------
function clampWorld(e) {
  e.x = clamp(e.x, e.r, world.w - e.r);
  e.y = clamp(e.y, e.r, world.h - e.r);
}

function resolveObstacles(e) {
  for (const o of world.obstacles) {
    if (o.noCollide) continue;
    if (o.shape === 'rect') {
      const cx = clamp(e.x, o.x, o.x + o.w), cy = clamp(e.y, o.y, o.y + o.h);
      const dx = e.x - cx, dy = e.y - cy, d = Math.hypot(dx, dy);
      if (d < e.r) {
        if (d > 0) { e.x = cx + dx / d * e.r; e.y = cy + dy / d * e.r; }
        else e.y = o.y + o.h + e.r;
      }
    } else {
      const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), min = e.r + o.r;
      if (d < min && d > 0) { e.x = o.x + dx / d * min; e.y = o.y + dy / d * min; }
    }
  }
}

// Ponto dentro de um obstáculo sólido? (usado para bloquear tiros)
function pointInObstacle(x, y) {
  for (const o of world.obstacles) {
    if (o.noCollide || o.lowBlock || o.type === 'lamp') continue;
    if (o.shape === 'rect') { if (x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h) return true; }
    else if ((x - o.x) * (x - o.x) + (y - o.y) * (y - o.y) < o.r * o.r) return true;
  }
  return false;
}

function blockedAt(x, y, r) {
  return world.obstacles.some(o => o.shape === 'rect'
    ? (x > o.x - r && x < o.x + o.w + r && y > o.y - r && y < o.y + o.h + r)
    : Math.hypot(o.x - x, o.y - y) < (o.r || 10) + r + 10);
}

// ---------- Construção das zonas ----------
// Multiplicadores de força: normal, Pesadelo ou andar do Abismo
function zoneMult(id, floor = 1) {
  const Z = ZONES[id];
  if (Z.endless) {
    const f = floor - 1;
    return { hp: ABYSS.hp * Math.pow(ABYSS.hpGrowth, f), dmg: ABYSS.dmg * Math.pow(ABYSS.dmgGrowth, f), reward: ABYSS.reward * Math.pow(ABYSS.rewardGrowth, f) };
  }
  const r = Z.safe ? { hp: 1, dmg: 1, reward: 1 } : rebirthMult();   // cada Renascer deixa o mundo mais duro
  if (S.nightmare && !Z.safe) return { hp: NIGHTMARE.hp[Z.tier] * r.hp, dmg: NIGHTMARE.dmg[Z.tier] * r.dmg, reward: NIGHTMARE.reward[Z.tier] * r.reward };
  return r;
}

function baseWorld(id) {
  const Z = ZONES[id];
  return {
    id, Z, w: Z.w, h: Z.h,
    obstacles: [], tufts: [], patches: [], portals: [], npcs: [],
    enemies: [], corpses: [], pickups: [], projectiles: [], strikes: [], ice: [], telegraphs: [], fires: [], blades: [], echoes: [], rings: [], hazards: [], bombs: [],
    boss: null, bossSpawned: false, kills: Z.endless ? 0 : (S.zoneKills[id] || 0), spawnTimer: 0,
    portalCooldown: 0.8, lockMsgT: 0, t: 0, floor: Z.endless ? abyssStartFloor() : 1,
    mult: zoneMult(id, Z.endless ? abyssStartFloor() : 1),
    bolts: [], openChests: [], event: null, eventT: ZONE_EVENTS.first, portalDwell: null,
    itemTier: Z.endless || (S.nightmare && !Z.safe) ? 5 : (Z.tier || 1),
  };
}

function addGround(w, tufts) {
  for (let i = 0; i < tufts; i++) {
    const roll = Math.random();
    w.tufts.push({ x: rand(0, w.w), y: rand(0, w.h), flower: roll < 0.08 ? pick(w.Z.flowers) : null });
  }
  for (let i = 0; i < w.w * w.h / 30000; i++) {
    w.patches.push({ x: rand(0, w.w), y: rand(0, w.h), rx: rand(40, 140), ry: rand(25, 80) });
  }
}

function buildVila(w) {
  const cx = w.w / 2;
  w.spots = [fireSpot(VILA_FIRE)];
  const houses = [
    { x: 140, y: 110, roof: '#4a2a2a' }, { x: 420, y: 90, roof: '#2a3448' },
    { x: 840, y: 90, roof: '#3a2a48' }, { x: 1120, y: 110, roof: '#48382a' },
  ];
  for (const h of houses) w.obstacles.push({ shape: 'rect', type: 'house', x: h.x, y: h.y, w: 150, h: 110, roof: h.roof, kael: h.x === 420 });
  w.obstacles.push({ type: 'campfire', x: VILA_FIRE.x, y: VILA_FIRE.y, r: 14, fire: VILA_FIRE, lowBlock: true });
  w.portals.push({ x: HOME_DOOR.x, y: HOME_DOOR.y, r: 20, to: 'casa', kind: 'home', label: 'Sua casa' });
  w.obstacles.push({ type: 'fountain', x: cx, y: 420, r: 46 });
  w.obstacles.push({ shape: 'rect', type: 'stall', x: 250, y: 470, w: 120, h: 50 });
  w.obstacles.push({ shape: 'rect', type: 'board', x: 1030, y: 480, w: 70, h: 20 });
  // Postes de lampião
  for (const [x, y] of [[cx - 90, 300], [cx + 90, 300], [cx - 90, 640], [cx + 90, 640], [200, 640], [1200, 640], [cx - 90, 860], [cx + 90, 860]]) {
    w.obstacles.push({ type: 'lamp', x, y, r: 6 });
  }
  for (let x = 40; x < w.w; x += 110) {
    if (Math.abs(x - cx) > 120) w.obstacles.push({ type: 'tree', x, y: w.h - 20, r: 16, size: rand(0.9, 1.15), dead: Math.random() < 0.3 });
  }
  for (let y = 300; y < w.h - 100; y += 120) {
    w.obstacles.push({ type: 'tree', x: 30, y, r: 16, size: rand(0.9, 1.15), dead: Math.random() < 0.3 });
    w.obstacles.push({ type: 'tree', x: w.w - 30, y, r: 16, size: rand(0.9, 1.15), dead: Math.random() < 0.3 });
  }

  w.npcs.push({ id: 'otto', name: 'Otto, o Mercador', x: 310, y: 545, color: '#6a2a2a', hood: '#3a1a1a', action: 'shop', icon: '$' });
  w.npcs.push({ id: 'brom', name: 'Brom, o Ferreiro', x: 1225, y: 395, color: '#4a3424', hood: '#2a1e16', action: 'smith', icon: 'hammer', apron: true, bald: true });
  w.npcs.push({ id: 'gael', name: 'Ancião Gael', x: 1065, y: 545, color: '#3a3258', hood: '#22203a', action: 'quests', icon: '!', beard: true });

  const px = [260, 560, 860, 1160];
  for (let i = 1; i <= 4; i++) w.portals.push({ x: px[i - 1], y: 780, r: 34, to: i, label: ZONES[i].name });
  w.portals.push({ x: cx, y: 905, r: 34, to: 5, label: ZONES[5].name });
  addGround(w, 260);
  decorateVila(w);
}

function buildZone(w) {
  const Z = w.Z;
  const portal = { x: 90, y: w.h / 2, r: 34, to: 0, label: 'Voltar à Vila' };
  w.portals.push(portal);
  let tries = 0;
  while (w.obstacles.length < Z.obstacleCount && tries < 5000) {
    tries++;
    const x = rand(60, w.w - 60), y = rand(90, w.h - 40);
    if (Math.hypot(x - portal.x, y - portal.y) < 260) continue;
    if (w.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < 95)) continue;
    const size = rand(0.85, 1.3);
    const r = { tree: 16, rock: 22 * size, cactus: 12, pillar: 20 }[Z.obstacle];
    w.obstacles.push({ type: Z.obstacle, x, y, r, size, dead: Math.random() < 0.35, crystal: Math.random() < 0.45 });
  }
  // Ossos e pedrinhas decorativas (sem colisão)
  decorateZone(w, portal);
  for (let i = 0; i < 40; i++) w.obstacles.push({ type: 'bones', x: rand(40, w.w - 40), y: rand(40, w.h - 40), noCollide: true, rot: rand(0, TAU) });
  addGround(w, 650);
}

function createWorld(id) {
  const w = baseWorld(id);
  const make = () => {
    if (w.Z.build) w.Z.build(w); else if (w.Z.open) buildOpen(w); else if (id === 0) buildVila(w); else buildZone(w);
    w.ground = makeGround(w);
    w.mini = makeMini(w);
  };
  if (w.Z.seed) withSeed(w.Z.seed, make); else make();   // zona aberta: o mapa é sempre o mesmo
  return w;
}

// Itens, moedas e poções que ficaram no chão não se perdem ao sair da zona
function rescueLeftovers() {
  if (!world) return;
  const items = [];
  for (const p of world.pickups) {
    if (p.kind === 'item') items.push(p.item);
    else collectPickup(p);
  }
  if (items.length) {
    stashItems(items);
    toast(`${ico('box')} ${items.length} item(ns) que ficaram no chão foram guardados no <b>baú do Otto</b>.`, '#ffd84a');
  }
}

function changeZone(id, fromId, at) {
  rescueLeftovers();
  storeFog();
  const old = world;
  world = createWorld(id);
  if (old) for (const cv of [old.ground, old.mini]) if (cv) cv.width = cv.height = 0;   // devolve a memória do mapa anterior
  particles.length = 0; texts.length = 0; ambient.length = 0;
  if (at) { P.x = at.x; P.y = at.y; }
  else if (world.Z.start) { P.x = world.Z.start.x; P.y = world.Z.start.y; }
  else if (id === 0) {
    const back = fromId ? world.portals.find(p => p.to === fromId) : null;
    if (back) { P.x = back.x; P.y = back.y - 75; }
    else { P.x = world.w / 2; P.y = 560; }
  } else {
    P.x = 170; P.y = world.h / 2;
    if (!world.Z.open) for (let i = 0; i < 8; i++) spawnEnemy(true);
  }
  setupWeather();
  setupFog();
  setupOpen();
  setupSecret();
  setupSide();
  P.clone = null; P.lantern = null;
  setupLife();
  P.kbx = P.kby = 0;
  P.dashT = 0; P.wave = null;
  updateCamera(0, true);
  const Z = world.Z;
  let sub = 'Área segura';
  if (Z.sub) sub = (S.nightmare && !Z.safe ? 'Pesadelo · ' : '') + Z.sub;
  else if (Z.endless) sub = `Andar ${world.floor} · ${rulesText(world.floor) || `${Z.bossKills} abates por andar · recorde: andar ${S.abyssBest}`}`;
  else if (!Z.safe) sub = `${S.nightmare ? 'Pesadelo · ' : ''}Nível recomendado ${S.nightmare ? 30 : Z.level} · ${Math.min(world.kills, Z.bossKills)}/${Z.bossKills} abates para chamar o chefe`;
  showBanner(Z.name, sub);
  Snd.setZone(Z.music ?? id);
  Snd.setBoss(false);
  saveGame();
}

// ---------- Portais ----------
// Precisa ficar um instante em cima do portal: assim um empurrão ou o avanço do golpe
// não te joga para fora da zona sem querer
function updatePortals(dt) {
  world.portalCooldown -= dt;
  world.lockMsgT -= dt;
  if (world.portalCooldown > 0 || Game.fade) return;
  const p = world.portals.find(p => Math.hypot(P.x - p.x, P.y - p.y) <= p.r);
  if (!p) { world.portalDwell = null; world.portalHeld = null; return; }
  if (!zoneUnlocked(p.to)) {
    if (world.lockMsgT <= 0) {
      addText(p.x, p.y - 60, lockReason(p.to), '#ffb4b4', 15);
      world.lockMsgT = 1.8;
    }
    return;
  }
  if (!world.portalDwell || world.portalDwell.p !== p) world.portalDwell = { p, t: 0 };
  // Só conta enquanto não estiver sendo empurrado
  if (Math.hypot(P.kbx, P.kby) < 60 && P.dodgeT <= 0 && P.dashT <= 0) world.portalDwell.t += dt;
  if (world.portalDwell.t >= PORTAL_DWELL) {
    world.portalDwell = null;
    // O Abismo pergunta de qual andar você quer descer
    if (p.to === 5) { if (world.portalHeld !== p) { world.portalHeld = p; Snd.play('ui'); openPanel('abyss'); } return; }
    Snd.play('portal');
    goToZone(p.to, world.id, p.arrive);
  }
}

// Troca de zona com escurecimento (fade)
function goToZone(to, from, at) {
  if (Game.fade) return;
  Game.fade = { phase: 'out', t: 0, to, from, at };
}
function updateFade(dt) {
  const f = Game.fade;
  if (!f) return;
  f.t += dt;
  if (f.phase === 'out' && f.t >= FADE_TIME) {
    if (f.fn) f.fn(); else changeZone(f.to, f.from, f.at);
    f.phase = 'in'; f.t = 0;
  } else if (f.phase === 'in' && f.t >= FADE_TIME) Game.fade = null;
}
function fadeAlpha() {
  const f = Game.fade;
  if (!f) return 0;
  const k = Math.min(1, f.t / FADE_TIME);
  return f.phase === 'out' ? k : 1 - k;
}

// ---------- Câmera (olha um pouco para onde o Kael anda) ----------
function updateCamera(dt, instant) {
  const lead = instant ? 0 : 60;
  const lx = P.moving ? P.face.x * lead : 0, ly = P.moving ? P.face.y * lead : 0;
  const tx = world.w <= VW ? (world.w - VW) / 2 : clamp(P.x + lx - VW / 2, 0, world.w - VW);
  const ty = world.h <= VH ? (world.h - VH) / 2 : clamp(P.y + ly - VH / 2, 0, world.h - VH);
  const k = instant ? 1 : Math.min(1, 5 * dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}
