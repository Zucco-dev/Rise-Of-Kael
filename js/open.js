/* =========================================================
   RISE OF KAEL — open.js
   Zonas abertas (hoje: a Floresta Maldita): lugares fixos para
   descobrir, acampamentos, fogueiras, covil do chefe, mapa
   grande e a masmorra Cripta das Raízes
   ========================================================= */

// Uma zona vira "aberta" quando ganha open: true aqui. O resto do jogo só consulta esses campos.
Object.assign(ZONES[1], {
  open: true, seed: 7331, w: 4000, h: 2800, maxEnemies: 10, bossKills: Infinity,
  sub: 'Nível recomendado 1 · explore, ache as fogueiras e o covil do Rei Slime',
});
ZONES.cripta = {
  name: 'Cripta das Raízes', theme: 'masmorra', dungeon: true, parent: 1, tier: 1, level: 5, w: 1900, h: 2200, music: 2,
  start: { x: 950, y: 1930 }, build: w => buildCripta(w), sub: 'Nível recomendado 5 · limpe as duas câmaras para abrir o portão',
  ground: '#0b0910', patch: '#0b0910', tuft: '#2a2632', flowers: ['#3a8aaa'], enemies: ['slime', 'cogumelo', 'gemeo'], maxEnemies: 0, bossKills: Infinity,
  dark: 0.86, light: 250, ambient: 'dust',
};
WEATHER_CHANCES.masmorra = [['limpo', 1]];
WEATHER_CHANCES.casa = [['limpo', 1]];

// ---------- Dados da Floresta ----------
const NIGHT_BONUS = { dmg: 1.15, reward: 1.4, elite: 2 };   // de noite: mais perigo, mais recompensa
const LAIR_COOLDOWN = 480;     // segundos jogados até o chefe voltar ao covil
const DISCOVER_XP = 15;
const WEAK = { hp: 0.15, dmg: 0.32, reward: 0.22 };         // esqueletos do cemitério: versão fraca

const OPEN = {
  1: {
    lake: { x: 1650, y: 1960 },
    roads: [
      [[60, 1400], [430, 1345], [900, 1420], [1400, 1300], [1900, 1405], [2500, 1360], [3060, 1575], [3560, 1710]],
      [[900, 1420], [960, 1050], [880, 640]], [[1400, 1300], [1330, 900], [1520, 600]], [[900, 1420], [820, 1800], [960, 2250]],
      [[1900, 1405], [2120, 1850], [2400, 2220]], [[2500, 1360], [2420, 980], [2480, 640]], [[3060, 1575], [3160, 2000], [3300, 2330]],
      [[2500, 1360], [2950, 1080], [3300, 700]],
    ],
    fires: [
      { id: '1:entrada', name: 'Entrada da Floresta', x: 430, y: 1255 },
      { id: '1:encruzilhada', name: 'Encruzilhada', x: 1900, y: 1310 },
      { id: '1:pantano', name: 'Beira do Pântano', x: 3040, y: 1470 },
    ],
    lair: { x: 3620, y: 1720, r: 300, name: 'Covil do Rei Slime' },
    places: [
      { id: 'lobos', name: 'Toca dos Lobos', x: 880, y: 520, r: 200, icon: 'skull', chest: [0, -90],
        camp: [{ t: 'lobo', n: 5 }, { t: 'lobo', n: 1, elite: true }] },
      { id: 'cemiterio', name: 'Cemitério Esquecido', x: 1520, y: 470, r: 210, icon: 'grave', chest: [0, -110],
        camp: [{ t: 'esqueleto', n: 5, mult: WEAK }] },
      { id: 'cabana', name: 'Cabana Abandonada', x: 960, y: 2330, r: 190, icon: 'book', chest: [130, 40] },
      { id: 'lago', mark: true, name: 'Lago Espelhado', x: 1650, y: 1960, r: 330, icon: 'eye' },
      { id: 'cogumelos', name: 'Clareira dos Cogumelos', x: 2400, y: 2320, r: 210, icon: 'burst', chest: [0, -60],
        camp: [{ t: 'cogumelo', n: 6 }, { t: 'gemeo', n: 2 }] },
      { id: 'torre', name: 'Torre em Ruínas', x: 2480, y: 500, r: 210, icon: 'flag', chest: [0, -70],
        camp: [{ t: 'gemeo', n: 3 }, { t: 'lobo', n: 3 }, { t: 'gemeo', n: 1, elite: true }] },
      { id: 'arvore', name: 'Árvore Anciã', x: 3300, y: 2420, r: 200, icon: 'sparkle' },
      { id: 'cripta', name: 'Cripta das Raízes', x: 3300, y: 560, r: 190, icon: 'abyss' },
      { id: 'covil', name: 'Covil do Rei Slime', x: 3620, y: 1720, r: 330, icon: 'crown' },
    ],
  },
};
const VILA_FIRE = { id: '0:vila', name: 'Vila de Aurin', x: 880, y: 612, zone: 0 };
for (const z in OPEN) for (const f of OPEN[z].fires) f.zone = +z;
function allFires() { return [VILA_FIRE, ...Object.values(OPEN).flatMap(o => o.fires)]; }
function fireLit(f) { return f === VILA_FIRE || !!S.fires[f.id]; }
function openData() { return world && world.Z.open ? OPEN[world.id] : null; }

// Uma fera nova: chefe da masmorra (não aparece solto pelo mundo)
ENEMIES.guardiaoRaiz = {
  name: 'Guardião das Raízes', look: 'golem', hp: 900, dmg: 19, speed: 62, r: 30, xp: 260, coins: [60, 90], ai: 'tank', roots: true,
  place: 'Cripta das Raízes', tip: 'Faz raízes brotarem do chão embaixo de você. Não fique parado.',
  pal: { body: '#4a4a2c', dark: '#26280f', eye: '#b8ff5a', accent: '#7a6a3a' },
};

// ---------- Sorteio com semente: o mapa é igual em toda visita ----------
function withSeed(seed, fn) {
  const old = Math.random;
  let a = seed >>> 0;
  Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { return fn(); } finally { Math.random = old; }
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
function roadDist(D, x, y) {
  let m = 1e9;
  for (const r of D.roads) for (let i = 1; i < r.length; i++) m = Math.min(m, segDist(x, y, r[i - 1][0], r[i - 1][1], r[i][0], r[i][1]));
  return m;
}

// ---------- Construção da zona aberta ----------
function buildOpen(w) {
  const D = OPEN[w.id], Z = w.Z;
  const portal = { x: 90, y: w.h / 2, r: 34, to: 0, label: 'Voltar à Vila' };
  w.portals.push(portal);
  w.reserved = (x, y) => roadDist(D, x, y) < 62 || D.fires.some(f => Math.hypot(f.x - x, f.y - y) < 130) || Math.hypot(SEALS[w.id].door.x - x, SEALS[w.id].door.y + 15 - y) < 95 ||
    D.places.some(p => !p.mark && Math.hypot(p.x - x, p.y - y) < p.r + 20);
  if (w.id !== 1) buildLandWood(w, D, portal);
  // Bosques: as árvores se juntam em grupos, deixando clareiras entre eles
  const groves = [];
  for (let i = 0; w.id === 1 && i < 46; i++) groves.push({ x: rand(80, w.w - 80), y: rand(90, w.h - 60), r: rand(130, 300) });
  let tries = 0;
  while (w.id === 1 && w.obstacles.length < 340 && tries++ < 9000) {
    let x, y;
    if (Math.random() < 0.78) { const g = pick(groves), a = rand(0, TAU), d = Math.sqrt(Math.random()) * g.r; x = g.x + Math.cos(a) * d; y = g.y + Math.sin(a) * d; }
    else { x = rand(60, w.w - 60); y = rand(90, w.h - 40); }
    if (x < 50 || y < 80 || x > w.w - 50 || y > w.h - 30 || Math.hypot(x - 90, y - portal.y) < 230 || w.reserved(x, y)) continue;
    if (w.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < 78)) continue;
    w.obstacles.push({ type: Z.obstacle, x, y, r: 16, size: rand(0.85, 1.35), dead: Math.random() < 0.2 + 0.5 * (x / w.w) });
  }
  w.landmarkAt = D.lake;
  decorateZone(w, portal);
  for (let i = 0; i < 70; i++) w.obstacles.push({ type: 'bones', x: rand(40, w.w - 40), y: rand(40, w.h - 40), noCollide: true, rot: rand(0, TAU) });
  addGround(w, w.id === 1 ? 1500 : 500);
  // Objetos de cada lugar
  const add = (type, x, y, r, extra) => w.obstacles.push({ type, x, y, r, size: 1, rot: rand(0, TAU), ...extra });
  const P0 = id => D.places.find(p => p.id === id);
  if (w.id !== 1) { buildLand(w, D, add); placeSeal(w); return; }
  let p = P0('lobos');
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.95 + i / 8 * 1.1); add('boulders', p.x + Math.cos(a) * 170, p.y + Math.sin(a) * 135, 22, { size: rand(1, 1.5) }); }
  for (let i = 0; i < 5; i++) add('bonepile', p.x + rand(-110, 110), p.y + rand(-40, 90), 10, { noCollide: true, deco: true });
  p = P0('cemiterio');
  for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) add('tomb', p.x - 140 + c * 70 + rand(-8, 8), p.y - 50 + r * 62, 11, { v: randi(0, 2) });
  for (const s of [-1, 1]) add('lamp', p.x + s * 60, p.y + 165, 6);
  p = P0('cabana');
  w.obstacles.push({ shape: 'rect', type: 'house', x: p.x - 75, y: p.y - 100, w: 150, h: 110, variant: 3, ruined: true });
  add('woodpile', p.x - 130, p.y + 10, 22); add('barrel', p.x - 100, p.y + 40, 11); add('stump', p.x + 60, p.y + 110, 14);
  p = P0('cogumelos');
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add('bigshroom', p.x + Math.cos(a) * 175, p.y + Math.sin(a) * 135, 14, { size: rand(0.7, 1.3), hue: i % 3 }); }
  p = P0('torre');
  w.obstacles.push({ type: 'tower', x: p.x, y: p.y - 110, r: 46 });
  for (const [dx, dy] of [[-150, -40], [150, -30], [-120, 90], [130, 95]]) add('ruin', p.x + dx, p.y + dy, 20);
  for (let i = 0; i < 5; i++) add('rubble', p.x + rand(-120, 120), p.y + rand(-30, 100), 10, { noCollide: true, deco: true });
  p = P0('arvore');
  w.obstacles.push({ type: 'elder', x: p.x, y: p.y - 20, r: 40 });
  p = P0('cripta');
  w.obstacles.push({ shape: 'rect', type: 'invisible', x: p.x - 58, y: p.y - 64, w: 116, h: 44 });   // corpo da entrada
  for (const s of [-1, 1]) { add('brazier', p.x + s * 80, p.y + 40, 14); add('statue', p.x + s * 120, p.y - 30, 20); }
  w.portals.push({ x: p.x, y: p.y + 10, r: 32, to: 'cripta', kind: 'crypt', label: p.name });
  // Entulho na borda do covil
  const L = D.lair;
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.45) continue; const x = L.x + Math.cos(a) * (L.r + 15), y = L.y + Math.sin(a) * (L.r * 0.85); if (x < w.w - 40) add(i % 2 ? 'stump' : 'boulders', x, y, 18, { size: 1.3 }); }
  for (const f of D.fires) w.obstacles.push({ type: 'campfire', x: f.x, y: f.y, r: 14, fire: f, lowBlock: true });
  placeSeal(w);
}

// Estradas de terra, chão de cada lugar e o pântano do covil
function paintOpen(g, w) {
  const D = OPEN[w.id];
  g.lineCap = 'round'; g.lineJoin = 'round';
  const RC = D.road || ['rgba(50,38,26,0.55)', 'rgba(84,64,42,0.6)', 'rgba(104,80,54,0.35)'], MC = D.mud || ['rgba(30,44,20,0.9)', '#26381c', 'rgba(80,150,50,0.4)', 'rgba(170,230,90,0.25)'];
  for (const [color, wd] of [[RC[0], 84], [RC[1], 62], [RC[2], 34]]) {
    g.strokeStyle = color; g.lineWidth = wd;
    for (const r of D.roads) { g.beginPath(); r.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }
  }
  const blob = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); for (let k = 0; k <= 18; k++) { const a = k / 18 * TAU, q = r * (0.9 + 0.12 * Math.sin(k * 2.3 + x)); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8); } g.fill(); };
  for (const p of D.places) {
    if (p.mark || p.id === 'covil') continue;
    const c = p.tint || { lobos: 'rgba(48,40,32,0.7)', cemiterio: 'rgba(38,40,44,0.75)', cabana: 'rgba(70,54,36,0.6)', cogumelos: 'rgba(60,34,58,0.5)', torre: 'rgba(58,56,60,0.65)', arvore: 'rgba(60,96,44,0.55)', cripta: 'rgba(44,42,54,0.8)' }[p.id];
    blob(p.x, p.y, p.r, c); blob(p.x, p.y, p.r * 0.75, c);
  }
  const L = D.lair;
  blob(L.x, L.y, L.r + 30, MC[0]); blob(L.x, L.y, L.r, MC[1]);
  for (let i = 0; i < 26; i++) {
    const a = rand(0, TAU), d = Math.sqrt(Math.random()) * L.r * 0.9, x = L.x + Math.cos(a) * d, y = L.y + Math.sin(a) * d * 0.8, r = rand(14, 46);
    g.fillStyle = MC[2]; g.beginPath(); g.ellipse(x, y, r, r * 0.5, 0, 0, TAU); g.fill();
    g.fillStyle = MC[3]; g.beginPath(); g.ellipse(x - r * 0.2, y - r * 0.12, r * 0.45, r * 0.18, 0, 0, TAU); g.fill();
  }
}

// ---------- Miniatura usada no minimapa e no mapa grande ----------
function makeMini(w) {
  const cv = document.createElement('canvas'), k = Math.min(1, 900 / w.w);
  cv.width = Math.round(w.w * k); cv.height = Math.round(w.h * k);
  const g = cv.getContext('2d');
  g.drawImage(w.ground, 0, 0, cv.width, cv.height);
  if (!w.Z.dungeon) for (const o of w.obstacles) {
    if (o.noCollide || o.type === 'lamp' || o.type === 'invisible') continue;
    if (o.type === 'tree') { g.fillStyle = 'rgba(8,16,8,0.85)'; g.beginPath(); g.arc(o.x * k, (o.y - 20) * k, 20 * k + 1, 0, TAU); g.fill(); continue; }
    g.fillStyle = 'rgba(0,0,0,0.6)';
    if (o.shape === 'rect') g.fillRect(o.x * k, o.y * k, Math.max(2, o.w * k), Math.max(2, o.h * k));
    else g.fillRect(o.x * k - 2, o.y * k - 2, 4, 4);
  }
  return cv;
}

// ---------- Ao entrar em qualquer zona ----------
function setupOpen() {
  const D = openData();
  world.camps = {}; world.marker = null; world.spots = world.spots || []; world.roamT = 1; world.fogSaveT = 4;
  world.wasNight = nightHere();
  if (!D) return;
  loadFog();
  for (const p of D.places) if (p.camp) world.camps[p.id] = { p, spawned: false, cleared: false, list: [] };
  for (const f of D.fires) world.spots.push(fireSpot(f));
  setupSeal();
  if (world.id !== 1) { setupLand(D); return; }
  const pl = id => D.places.find(p => p.id === id);
  const a = pl('arvore');
  world.spots.push({ x: a.x, y: a.y + 40, r: 80, label: () => S.places['1:semente'] ? 'Descansar a mão no tronco' : 'Tocar a Árvore Anciã', act: touchElder });
  const c = pl('cabana');
  world.spots.push({ x: c.x, y: c.y + 25, r: 55, label: () => 'Ler o diário na porta', act: () => readLore('diario') });
  const t = pl('cemiterio');
  world.spots.push({ x: t.x, y: t.y + 40, r: 70, label: () => 'Ler as lápides', act: () => readLore('lapides') });
  world.spots.push({ x: 560, y: 1290, r: 45, sign: true, label: () => 'Ler a placa', act: () => readLore('placa') });
}

const LORE = {
  diario: ['"Dia 12. As árvores estão mudando de lugar. Marquei três com faca e nenhuma está onde deixei."', '"Dia 19. O caçador não voltou do pântano. O slime de lá usa a coroa do velho rei."', '"Dia 23. Ouço raízes cavando embaixo da cripta. Vou embora amanhã."'],
  lapides: ['"Aqui jaz Orla. Acendia as fogueiras para que ninguém se perdesse."', '"Bento, o corajoso. Correu para o lado errado."', '"Sem nome. Sem corpo. Só a espada."', '"Se você está lendo isto, olhe para trás."'],
  placa: ['Norte: Toca dos Lobos e Cemitério. Sul: Cabana. Leste: Encruzilhada. Alguém riscou: "não vá ao pântano".'],
};
function readLore(id) {
  const n = world.loreN = world.loreN || {}, list = LORE[id], i = (n[id] || 0) % list.length;
  n[id] = i + 1;
  Snd.play('ui');
  toast(`${ico('book')} <i>${list[i]}</i>`, '#c8b48a');
}
function touchElder() {
  if (S.places['1:semente']) { P.hp = P.st.maxHp; addText(P.x, P.y - 46, 'Você se sente em paz', '#8aff9a', 15); Snd.play('heal'); return; }
  S.places['1:semente'] = true;
  giveSeed('A Árvore Anciã te reconhece');
}
function giveSeed(title) {
  S.seeds = (S.seeds || 0) + 1;
  recalcPlayer(); P.hp = P.st.maxHp;
  burst(P.x, P.y - 10, '#8aff9a', 50, 300, true);
  Snd.play('secret');
  showBanner(title, 'Semente de Vida: +15 de vida máxima para sempre');
  saveGame();
}

// ---------- Coisas para usar com E (fogueiras, cama, placas...) ----------
function nearSpot() {
  let best = null, bd = 1e9;
  for (const s of (world && world.spots) || []) {
    const d = Math.hypot(P.x - s.x, P.y - s.y);
    if (d < (s.r || 60) && d < bd) { best = s; bd = d; }
  }
  return best;
}
function useSpot(s) { s.act(); }

// ---------- Fogueiras ----------
function fireSpot(f) {
  return { x: f.x, y: f.y, r: 75, fire: f, label: () => fireLit(f) ? 'Usar a fogueira' : 'Acender a fogueira', act: () => useFire(f) };
}
function fireArrive(f) { return { x: f.x, y: f.y + 48 }; }
function useFire(f) {
  if (world.boss) { toast('O chefe não vai te deixar descansar.', '#ff8a8a'); return; }
  if (!fireLit(f)) {
    S.fires[f.id] = true;
    burst(f.x, f.y - 10, '#ffb04a', 40, 260, true);
    Snd.play('fire'); Snd.play('quest');
    showBanner('Fogueira acesa', f.name);
  }
  S.lastFire = { zone: f.zone, id: f.id };
  Game.fire = f;
  saveGame();
  openPanel('fire');
}
function viewFire() {
  const f = Game.fire || VILA_FIRE;
  const list = allFires().filter(x => fireLit(x) && x !== f);
  const left = allFires().filter(x => !fireLit(x)).length;
  return `<h2>${ico('flame')} ${f.name}</h2>
    <p class="muted">Enquanto o fogo queimar, você volta para cá se cair nesta região.</p>
    <div class="row"><button class="btn primary" data-action="fireRest">${ico('moon')} Descansar</button></div>
    <p class="muted small">Recupera toda a vida e completa suas poções até 2. Os inimigos comuns da região também voltam.</p>
    <h3>${ico('map')} Viajar para</h3>
    ${list.length ? `<div class="fire-list">${list.map(x => `<button class="btn" data-action="fireGo" data-fire="${x.id}">${ico('flame')} ${x.name}</button>`).join('')}</div>` : '<p class="muted">Acenda outras fogueiras para viajar entre elas.</p>'}
    ${left ? `<p class="muted small">Ainda há ${left} fogueira${left > 1 ? 's' : ''} apagada${left > 1 ? 's' : ''} por aí.</p>` : ''}`;
}
function fadeDo(fn) { if (!Game.fade) Game.fade = { phase: 'out', t: 0, fn }; }
function enemiesClose() { return world.enemies.some(e => e.hp > 0 && Math.hypot(e.x - P.x, e.y - P.y) < 280); }
function fireBusy() {
  const sh = world.side && world.side.shrine;
  const msg = world.boss ? 'O chefe não vai te deixar em paz.' : sh && sh.state === 'active' ? 'O santuário precisa de você agora!' : enemiesClose() ? 'Há inimigos por perto. Derrote-os primeiro.' : '';
  if (msg) toast(msg, '#ff8a8a');
  return !!msg;
}
function fireRest() {
  if (fireBusy()) return;
  closePanel();
  fadeDo(() => {
    P.hp = P.st.maxHp; P.skillCd = {}; S.potions = Math.max(2, S.potions); refillBelt(); P.potionCd = 0;
    refillZone();
    addText(P.x, P.y - 46, 'Descansado', '#ffd88a', 18);
    Snd.play('heal');
    saveGame();
  });
}
function fireGo(id) {
  const f = allFires().find(x => x.id === id);
  if (!f || !fireLit(f)) return;
  if (fireBusy()) return;
  closePanel();
  Snd.play('portal');
  S.lastFire = { zone: f.zone, id: f.id };
  const a = fireArrive(f);
  if (f.zone === world.id) fadeDo(() => { P.x = a.x; P.y = a.y; P.kbx = P.kby = 0; refillZone(); updateCamera(0, true); saveGame(); });
  else goToZone(f.zone, null, a);
}
// Os acampamentos e inimigos soltos voltam (a caçada com nome continua onde está)
function refillZone() {
  if (!world.Z.open) return;
  world.enemies = world.enemies.filter(e => e.named);
  if (world.event && (world.event.type === 'emboscada' || world.event.opened)) { world.event = null; world.eventT = 30; }
  for (const id in world.camps) Object.assign(world.camps[id], { spawned: false, cleared: false, list: [] });
}
// Onde o Kael acorda depois de cair: na última fogueira, se ela for desta região
function respawnPoint() {
  const zone = world.Z.parent || world.id, lf = S.lastFire;
  const f = lf && zone !== 0 && lf.zone === zone && allFires().find(x => x.id === lf.id);
  return f || null;
}

// ---------- Rotina da zona aberta ----------
function nightHere() { return !world.Z.noSky && nightAmount() > 0.6; }   // na caverna não há noite
function openMult(x) {
  const k = 1 + 0.7 * clamp(x / world.w, 0, 1), n = nightHere(), m = world.mult;
  return { hp: m.hp * k, dmg: m.dmg * (1 + (k - 1) * 0.5) * (n ? NIGHT_BONUS.dmg : 1), reward: m.reward * k * (n ? NIGHT_BONUS.reward : 1) };
}
function eliteChance() { return ELITE_CHANCE * (world.Z.open && nightHere() ? NIGHT_BONUS.elite : 1) * (hasRule('elites') ? 3 : 1); }
// Lugares onde inimigos soltos não nascem: perto do fogo, dos acampamentos e do covil
function openBlocked(x, y) {
  const D = openData();
  if (!D) return false;
  return D.fires.some(f => fireLit(f) && Math.hypot(f.x - x, f.y - y) < 420) || D.places.some(p => Math.hypot(p.x - x, p.y - y) < p.r + 90);
}

function updateOpen(dt, wdt) {
  if (world.Z.dungeon) { updateDungeon(dt, wdt); return; }
  if (S.restedUntil && S.playTime > S.restedUntil) { S.restedUntil = 0; recalcPlayer(); toast('Você não está mais descansado.', '#aaa'); }
  const D = openData();
  if (!D) return;
  // Descobertas
  for (const p of D.places) {
    const key = `${world.id}:${p.id}`;
    if (S.places[key] || Math.hypot(P.x - p.x, P.y - p.y) > p.r) continue;
    S.places[key] = true;
    const found = D.places.filter(q => S.places[`${world.id}:${q.id}`]).length;
    showBanner(p.name, `Lugar descoberto · ${found}/${D.places.length}`);
    Snd.play('relic');
    gainXP(DISCOVER_XP);
    if (found === D.places.length) {
      S.fragments += 5; S.ore += 20;
      toast(`${ico('map')} Você descobriu toda a <b>${world.Z.name}</b>!<br><small>+5 fragmentos, +20 minério</small>`, '#ffd84a');
    }
    saveGame();
  }
  // Noite
  const night = nightHere();
  if (night !== world.wasNight) {
    world.wasNight = night;
    if (night) { showBanner('A noite caiu', 'Inimigos mais fortes, recompensas melhores'); Snd.play('roar'); }
    else toast(`${ico('sparkle')} O sol voltou.`, '#ffd88a');
  }
  updateCamps(wdt, D);
  updateLair(D);
  // A luz do fogo afasta os inimigos
  for (const f of D.fires) if (fireLit(f)) for (const e of world.enemies) {
    const dx = e.x - f.x, dy = e.y - f.y, d = Math.hypot(dx, dy) || 1;
    if (d < 150) { e.x += dx / d * 260 * wdt; e.y += dy / d * 260 * wdt; }
  }
  // Inimigos soltos: poucos, nascem fora da tela e somem quando ficam para trás
  let loose = 0;
  for (let i = world.enemies.length - 1; i >= 0; i--) {
    const e = world.enemies[i];
    if (e.camp || e.named || e.toShrine) continue;
    if (Math.hypot(e.x - P.x, e.y - P.y) > 1300 && !(world.event && world.event.enemies && world.event.enemies.includes(e))) { world.enemies.splice(i, 1); continue; }
    loose++;
  }
  world.roamT -= wdt;
  if (world.roamT <= 0 && !world.boss) {
    world.roamT = loose < 5 ? 0.6 : 1.6;
    if (loose < world.Z.maxEnemies + (night ? 3 : 0) && !D.fires.some(f => fireLit(f) && Math.hypot(P.x - f.x, P.y - f.y) < 200)) spawnEnemy();
  }
  world.fogSaveT -= dt;
  if (world.fogSaveT <= 0) { world.fogSaveT = 5; storeFog(); }
}

function updateCamps(dt, D) {
  for (const id in world.camps) {
    const c = world.camps[id], p = c.p, d = Math.hypot(P.x - p.x, P.y - p.y);
    if (!c.spawned && !c.cleared && d < 820) {
      c.spawned = true;
      for (const g of p.camp) for (let i = 0; i < g.n; i++) {
        let x = p.x, y = p.y;
        for (let k = 0; k < 20; k++) { const a = rand(0, TAU), q = rand(30, p.r * 0.7); x = p.x + Math.cos(a) * q; y = p.y + Math.sin(a) * q * 0.8; if (!blockedAt(x, y, 14)) break; }
        const m = openMult(p.x), k = g.mult || { hp: 1, dmg: 1, reward: 1 };
        const e = makeEnemy(g.t, x, y, !!g.elite, { hp: m.hp * k.hp, dmg: m.dmg * k.dmg, reward: m.reward * k.reward });
        e.camp = id; c.list.push(e); world.enemies.push(e);
      }
    }
    if (!c.spawned || c.cleared) continue;
    for (const e of world.enemies) {
      if (e.camp !== id || e.hp <= 0) continue;
      const dx = p.x - e.x, dy = p.y - e.y, q = Math.hypot(dx, dy) || 1;
      if (q > p.r && Math.hypot(P.x - e.x, P.y - e.y) > 460) { e.x += dx / q * e.speed * 0.6 * dt; e.y += dy / q * e.speed * 0.6 * dt; if (q > p.r + 250) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.2 * dt); }
    }
    if (!world.enemies.some(e => e.camp === id && e.hp > 0)) {
      c.cleared = true;
      dropCoins(p.x, p.y, 25 * world.mult.reward * goldMult());
      if (p.chest && !S.places[`${world.id}:${id}:bau`]) showBanner(`${p.name}: livre!`, 'O baú está destrancado');
      else toast(`${p.name} está livre por enquanto.`, '#7fe07f');
      Snd.play('quest');
    }
  }
  // Baús dos lugares (um por save)
  for (const p of D.places) {
    if (!p.chest || S.places[`${world.id}:${p.id}:bau`]) continue;
    const x = p.x + p.chest[0], y = p.y + p.chest[1], c = world.camps[p.id];
    if ((c && !c.cleared) || Math.hypot(P.x - x, P.y - y) > 46) continue;
    S.places[`${world.id}:${p.id}:bau`] = true;
    openWorldChest(x, y, p.camp ? 2 : 1);
  }
}
function openWorldChest(x, y, minRarity, frags = 2) {
  Snd.play('chestOpen'); shake(0.2, 5);
  world.openChests.push({ x, y, t: 0 });
  dropItem(x, y + 20, makeItem(world.itemTier, minRarity));
  dropCoins(x, y + 20, 50 * world.itemTier * world.mult.reward * goldMult());
  dropFragments(x, y + 20, frags);
  if (Math.random() < 0.6) addGem(pick(Object.keys(GEMS)), x, y);
  burst(x, y - 10, '#ffd84a', 30, 260, true);
  saveGame();
}

// ---------- Covil ----------
function lairWait() { return Math.max(0, ((S.lairs || {})[world.id] || 0) - (S.playTime || 0)); }
function updateLair(D) {
  const L = D.lair, d = Math.hypot(P.x - L.x, P.y - L.y);
  if (world.boss) {
    if (d > 860) {
      // Fugiu: o chefe volta a dormir com a vida cheia
      world.boss = null; world.bossSpawned = false; world.phase2 = null;
      world.projectiles.length = 0; world.telegraphs.length = 0; world.bombs.length = 0; world.strikes.length = 0;
      Snd.setBoss(false);
      toast(`${ico('crown')} O chefe voltou para o covil.`, '#aaa');
    }
    return;
  }
  if (d > 210 || world.bossSpawned) { if (d > 420) world.lairMsg = false; return; }
  const wait = lairWait();
  if (wait <= 0) { world.enemies = world.enemies.filter(e => e.camp || e.named); spawnBoss({ x: L.x + 60, y: L.y - 60 }); return; }
  if (!world.lairMsg) { world.lairMsg = true; toast(`O covil está vazio. Algo volta a se mexer em ${Math.ceil(wait / 60)} min.`, '#9adf6a'); }
}
function lairBossKilled() {
  if (world.Z.open) (S.lairs = S.lairs || {})[world.id] = (S.playTime || 0) + LAIR_COOLDOWN;
}

// ---------- Névoa guardada no save ----------
function storeFog() {
  if (!world || !world.Z.open || !world.fog) return;
  let s = '';
  for (let i = 0; i < world.fog.length; i += 4) s += ((world.fog[i] || 0) | (world.fog[i + 1] || 0) << 1 | (world.fog[i + 2] || 0) << 2 | (world.fog[i + 3] || 0) << 3).toString(16);
  S.map[world.id] = s;
}
function loadFog() {
  const s = S.map[world.id];
  if (!s || s.length !== Math.ceil(world.fog.length / 4)) return;
  for (let i = 0; i < world.fog.length; i++) if (parseInt(s[i >> 2], 16) >> (i & 3) & 1) world.fog[i] = 1;
  paintFog();
}

// ---------- Mapa grande ----------
function viewMap() {
  const D = openData(), mw = innerWidth < 700 ? 760 : 1000;
  const found = D ? D.places.filter(p => S.places[`${world.id}:${p.id}`]).length : 0;
  return `<h2>${ico('map')} ${world.Z.name}${D ? ` <small class="muted">${found}/${D.places.length} lugares · ${Math.round(fogExplored() * 100)}% explorado</small>` : ''}</h2>
    <div class="map-scroll"><canvas id="bigmap" width="${mw}" height="${Math.round(mw * world.h / world.w)}"></canvas></div>
    <p class="muted small">${canHover ? 'Clique' : 'Toque'} no mapa para marcar um destino. ${D ? 'O símbolo <b>?</b> é um lugar que você ainda não descobriu. Para viajar, use uma fogueira.' : ''}</p>`;
}
function drawBigMap() {
  const cv = $('#bigmap');
  if (!cv) return;
  const main = ctx, k = cv.width / world.w, D = openData();
  try {
    ctx = cv.getContext('2d');
    ctx.drawImage(world.mini, 0, 0, cv.width, cv.height);
    ctx.fillStyle = 'rgba(60,40,16,0.18)'; ctx.fillRect(0, 0, cv.width, cv.height);
    drawFogMinimap(0, 0, k);
    const mark = (x, y, icon, color, label) => {
      ctx.fillStyle = 'rgba(14,11,8,0.85)'; circle(x * k, y * k, 15);
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x * k, y * k, 15, 0, TAU); ctx.stroke();
      if (icon === '?') outlinedText('?', x * k, y * k + 6, color, 18); else drawIco(icon, x * k, y * k, 17, color);
      if (label) outlinedText(label, x * k, y * k + 31, '#f0e4c8', 14);
    };
    for (const p of world.portals) if (!p.kind || p.kind === 'exit') mark(p.x, p.y, 'spiral', '#5aff9a', p.to === 0 ? 'Vila' : world.id === 0 ? p.label : 'Saída');
    for (const n of world.npcs) mark(n.x, n.y, 'cap', '#ffd84a', n.name.split(',')[0]);
    if (world.id === 0) { const h = world.portals.find(p => p.kind === 'home'); if (h) mark(h.x, h.y, 'key', '#ffd84a', 'Sua casa'); }
    if (D) {
      for (const p of D.places) {
        const known = S.places[`${world.id}:${p.id}`];
        if (known || p.id === 'covil') mark(p.x, p.y, p.icon, p.id === 'covil' ? '#ff6a6a' : '#e8c890', known || p.id === 'covil' ? p.name : '');
        else if (fogSeen(p.x, p.y)) mark(p.x, p.y, '?', '#e8c890', '');
      }
      for (const f of D.fires) if (fireLit(f) || fogSeen(f.x, f.y)) mark(f.x, f.y, 'flame', fireLit(f) ? '#ffb04a' : '#8a8078', fireLit(f) ? f.name : 'Apagada');
    }
    if (world.marker) mark(world.marker.x, world.marker.y, 'flag', '#8ad7ff', '');
    ctx.save(); ctx.translate(P.x * k, P.y * k); ctx.rotate(Math.atan2(P.face.y, P.face.x));
    Poly([14, 0, -9, -9, -4, 0, -9, 9], '#ffffff', 2);
    ctx.restore();
  } finally { ctx = main; }
  // No celular o mapa rola: começa mostrando onde o Kael está
  const box = cv.parentElement;
  if (!world.mapOpen) box.scrollLeft = P.x / world.w * cv.clientWidth - box.clientWidth / 2;
  world.mapOpen = true;
}
document.addEventListener('click', e => {
  if (e.target.id !== 'bigmap') return;
  const r = e.target.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * world.w, y = (e.clientY - r.top) / r.height * world.h;
  world.marker = world.marker && Math.hypot(world.marker.x - x, world.marker.y - y) < world.w * 0.03 ? null : { x, y };
  Snd.play('ui');
  drawBigMap();
});
// Toque ou clique no minimapa abre o mapa grande
function hudTap(x, y) {
  if (minimapHit(x, y)) { Snd.play('ui'); openPanel('map'); return true; }
  const r = Game.spotRect, s = r && nearSpot();
  if (!s || Game.fade || x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return false;
  useSpot(s);
  return true;
}
// Marcas do minimapa: lugares achados, fogueiras, covil e destino marcado
function drawOpenMinimap(x, y, sc) {
  const D = openData(), dot = (o, c, r) => { ctx.fillStyle = c; circle(x + o.x * sc, y + o.y * sc, r); };
  if (D) {
    for (const p of D.places) if (S.places[`${world.id}:${p.id}`] && p.id !== 'covil') dot(p, '#e8c890', 2);
    dot(D.lair, '#ff5a5a', 3);
    for (const f of D.fires) if (fireLit(f)) dot(f, '#ffb04a', 3); else if (fogSeen(f.x, f.y)) dot(f, '#8a8078', 2.5);
  }
  if (world.marker) dot(world.marker, '#8ad7ff', 3);
}
function minimapHit(x, y) { const m = Game.mm; return !!m && Game.state === 'playing' && !Game.panel && x > m.x && x < m.x + m.w && y > m.y && y < m.y + m.h; }

// ---------- HUD ----------
function drawOpenHUD(cx, small) {
  const m = world.marker;
  if (m) { if (Math.hypot(P.x - m.x, P.y - m.y) < 90) world.marker = null; else drawEdgeArrow(m.x, m.y, '#8ad7ff', '', 'flag'); }
  const s = !nearNPC() && !villagerNear() && nearSpot();
  if (s && Game.state === 'playing' && !Game.panel) {
    const msg = `${Input.isTouch ? 'Toque aqui:' : '[E]'} ${s.label()}`;
    ctx.font = `14px ${HUD_FONT}`;
    const tw = ctx.measureText(msg).width + 28, y = small ? H - 236 : H - 120;
    hudPanel(cx - tw / 2, y, tw, 32);
    ctx.fillStyle = '#e8e4f0'; ctx.textAlign = 'center'; ctx.fillText(msg, cx, y + 21);
    Game.spotRect = { x: cx - tw / 2, y, w: tw, h: 32 };
  } else Game.spotRect = null;
  if (!world.Z.dungeon) return;
  const left = world.enemies.filter(e => e.hp > 0 && e.room).length;
  if (world.rooms.some(r => r.state === 'active') && left) iconText('swords', `${left} inimigo${left > 1 ? 's' : ''} na câmara`, cx, small ? 186 : 70, '#ff8a7a', 15);
}
function openStatus() {
  const D = openData();
  if (!D) return world.Z.dungeon ? `Câmaras limpas: ${world.rooms.filter(r => r.state === 'done').length}/3` : '';
  return `Lugares: ${D.places.filter(p => S.places[`${world.id}:${p.id}`]).length}/${D.places.length}`;
}

// ---------- Masmorra: Cripta das Raízes ----------
const CRIPTA = [
  '###################', '#####.........#####', '#####.........#####', '#####.........#####', '#####.........#####', '#####.........#####', '#####.........#####',
  '########...########', '########...########', '#....##.....##....#', '#....##.....##....#', '#.................#', '#.................#', '#....##.....##....#', '#....##.....##....#',
  '########...########', '########...########', '######.......######', '######.......######', '######.......######', '######.......######', '###################',
];
const CELL = 100;
const CRIPTA_DG = {
  grid: CRIPTA, name: 'Cripta das Raízes', start: 'slime', floor: '#2e2a3a', wall: '#46405a', moss: 'rgba(70,110,50,0.22)',
  rooms: ['Câmara do Limo', 'Câmara dos Ossos', 'Coração das Raízes'],
  foes: [[['slime', 4], ['gemeo', 2], ['cogumelo', 2]], [['lobo', 3], ['esqueleto', 4, WEAK]], [['guardiaoRaiz', 1]]],
  wake: 'O Guardião das Raízes despertou', out: 'Sair da cripta', arrive: { x: 3300, y: 690 },
};
function buildCripta(w) {
  const G = w.dg = w.Z.dg || CRIPTA_DG;
  w.grid = G.grid;
  // Paredes: cada sequência de # numa linha vira um bloco só
  w.grid.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (row[x] !== '#') continue;
      let n = 1; while (row[x + n] === '#') n++;
      w.obstacles.push({ shape: 'rect', type: 'invisible', x: x * CELL, y: y * CELL, w: n * CELL, h: CELL });
      x += n;
    }
  });
  const add = (type, x, y, r, extra) => w.obstacles.push({ type, x, y, r, size: 1, rot: rand(0, TAU), ...extra });
  for (const [x, y] of [[640, 1730], [1260, 1730], [540, 130], [1360, 130], [130, 930], [1770, 930], [740, 930], [1160, 930]]) add('brazier', x, y, 14);
  for (const [x, y] of [[160, 1440], [440, 940], [1460, 1440], [1740, 1440]]) add('tomb', x, y, 11, { v: 1 });
  for (let i = 0; i < 14; i++) { const x = rand(100, 1800), y = rand(120, 2050); if (w.grid[y / CELL | 0][x / CELL | 0] === '.') add(pick(['rubble', 'bonepile']), x, y, 10, { noCollide: true, deco: true }); }
  const gate = (x, y, ww, h) => ({ shape: 'rect', type: 'gate', x, y, w: ww, h });
  w.gate = gate(800, 800, 300, 34);
  w.obstacles.push(w.gate);
  w.rooms = [
    { id: 1, name: G.rooms[0], in: p => p.x < 430 && p.y > 900 && p.y < 1500, door: gate(520, 1100, 34, 200), cx: 280, cy: 1200, rx: 130, ry: 230, foes: G.foes[0] },
    { id: 2, name: G.rooms[1], in: p => p.x > 1470 && p.y > 900 && p.y < 1500, door: gate(1346, 1100, 34, 200), cx: 1620, cy: 1200, rx: 130, ry: 230, foes: G.foes[1] },
    { id: 3, name: G.rooms[2], in: p => p.y < 590, door: gate(800, 706, 300, 34), cx: 950, cy: 330, rx: 40, ry: 20, foes: G.foes[2], boss: true },
  ];
  for (const r of w.rooms) r.state = 'idle';
  // Espinhos no corredor e no salão do meio, cada um no seu ritmo
  w.traps = [
    { x: 800, y: 1520, w: 300, h: 70, o: 0 }, { x: 800, y: 1610, w: 300, h: 70, o: 1.2 },
    { x: 720, y: 1370, w: 160, h: 90, o: 0.6 }, { x: 1020, y: 1370, w: 160, h: 90, o: 1.8 },
    { x: 720, y: 960, w: 160, h: 90, o: 1.8 }, { x: 1020, y: 960, w: 160, h: 90, o: 0.6 },
  ];
  w.portals.push({ x: 950, y: 2050, r: 30, to: w.Z.parent, kind: 'exit', label: G.out, arrive: G.arrive });
}
function paintDungeon(g, w) {
  for (let y = 0; y < w.grid.length; y++) for (let x = 0; x < w.grid[y].length; x++) {
    const px = x * CELL, py = y * CELL;
    if (w.grid[y][x] === '.') {
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        g.fillStyle = shade(w.dg.floor, rand(-0.22, 0.08)); g.fillRect(px + i * 50 + 1, py + j * 50 + 1, 48, 48);
        g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(px + i * 50 + 1, py + j * 50 + 1, 48, 3);
      }
      if (Math.random() < 0.35) { g.fillStyle = w.dg.moss; g.beginPath(); g.ellipse(px + rand(10, 90), py + rand(10, 90), rand(12, 34), rand(8, 20), 0, 0, TAU); g.fill(); }
    } else if (w.grid[y + 1] && w.grid[y + 1][x] === '.') {
      // Face da parede virada para a sala
      g.fillStyle = '#1c1826'; g.fillRect(px, py + 34, CELL, 66);
      for (let r = 0; r < 4; r++) for (let c = -1; c < 4; c++) { g.fillStyle = shade(w.dg.wall, rand(-0.2, 0.06)); const bx = Math.max(px, px + c * 34 + (r % 2) * 17), bw = Math.min(px + CELL, px + c * 34 + (r % 2) * 17 + 32) - bx; if (bw > 0) g.fillRect(bx, py + 36 + r * 16, bw, 14); }
      g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(px, py + 92, CELL, 8);
      g.strokeStyle = '#3a2c1a'; g.lineWidth = 5; g.lineCap = 'round';
      if (Math.random() < 0.6) { const rx = px + rand(15, 85); g.beginPath(); g.moveTo(rx, py + 34); g.bezierCurveTo(rx + 14, py + 60, rx - 16, py + 80, rx + rand(-20, 20), py + rand(100, 150)); g.stroke(); }
    }
  }
}
function spikePhase(t) { const k = (Game.trapT + t.o) % 2.4; return k > 1.6 ? 'up' : k > 1.05 ? 'warn' : 'down'; }
function updateDungeon(dt, wdt) {
  const w = world;
  Game.trapT = (Game.trapT || 0) + wdt;
  for (const t of w.traps) if (spikePhase(t) === 'up' && P.x > t.x - 4 && P.x < t.x + t.w + 4 && P.y + 8 > t.y && P.y + 8 < t.y + t.h) hurtPlayer([0, 14, 28, 42, 56][w.Z.tier] * w.mult.dmg, { x: P.x - P.face.x * 10, y: P.y - P.face.y * 10 });
  if (!w.started) { w.started = true; for (let i = 0; i < 3; i++) w.enemies.push(makeEnemy(w.dg.start, 780 + i * 170, 1770, false)); }
  for (const r of w.rooms) {
    if (r.state === 'idle' && r.in(P)) {
      r.state = 'active';
      w.obstacles.push(r.door); Snd.play('rockFall'); shake(0.25, 6);
      for (const [t, n, m] of r.foes) for (let i = 0; i < n; i++) {
        const e = makeEnemy(t, r.cx + rand(-r.rx, r.rx), r.cy + rand(-r.ry, r.ry), false, m ? { hp: m.hp * w.mult.hp, dmg: m.dmg * w.mult.dmg, reward: m.reward * w.mult.reward } : w.mult);
        e.room = r.id; e.spawnT = 0.7;
        if (r.boss) { e.guardian = true; e.rootT = 2.5; }
        w.enemies.push(e); burst(e.x, e.y, '#b8ff5a', 10, 140, true);
      }
      showBanner(r.name, r.boss ? w.dg.wake : 'A porta se fechou atrás de você');
      if (r.boss) { Snd.play('roar'); Snd.setBoss(true); }
    }
    if (r.state !== 'active') continue;
    if (w.enemies.some(e => e.room === r.id && e.hp > 0)) continue;
    r.state = 'done';
    w.obstacles = w.obstacles.filter(o => o !== r.door);
    Snd.play('quest');
    if (r.boss) {
      Snd.setBoss(false);
      const first = !S.places[`${w.id}:bau`];
      S.places[`${w.id}:bau`] = true;
      openWorldChest(950, 330, first ? 2 : 1, first ? 5 : 1);
      if (first) giveSeed(`${w.dg.name}: vencida!`); else showBanner(`${w.dg.name}: vencida!`, 'O silêncio volta por um tempo');
      w.portals.push({ x: 950, y: 180, r: 30, to: w.Z.parent, kind: 'exit', label: `Voltar: ${ZONES[w.Z.parent].name}`, arrive: w.dg.arrive });
    } else if (w.rooms[0].state === 'done' && w.rooms[1].state === 'done') {
      w.obstacles = w.obstacles.filter(o => o !== w.gate);
      showBanner('O portão se abriu', 'Algo se mexe ao norte');
      Snd.play('rockFall');
    } else showBanner(`${r.name}: limpa!`, 'Falta a outra câmara');
  }
}
// Raízes do Guardião: círculos marcados embaixo do Kael
function updateRoots(e, dt, d) {
  e.rootT = (e.rootT === undefined ? 2.5 : e.rootT) - dt;
  if (e.rootT > 0 || d > 700) return;
  const angry = e.hp < e.maxHp * 0.5;
  e.rootT = angry ? 2.4 : 3.4;
  for (let i = 0; i < (angry ? 6 : 4); i++) {
    const x = i ? P.x + rand(-170, 170) : P.x, y = i ? P.y + rand(-140, 140) : P.y;
    world.telegraphs.push({ kind: 'circle', x, y, r: 48, t: 0.95, max: 0.95 });
    world.bombs.push({ x, y, r: 48, t: 0.95, dmg: e.dmg * 0.9, color: '#6a5a2a' });
  }
  Snd.play('summon');
}

// ---------- Desenho ----------
function drawOpenGround() {
  for (const t of world.traps || []) {
    const ph = spikePhase(t);
    R(t.x, t.y, t.w, t.h, 2, ph === 'warn' ? '#3a2228' : '#1c1924', 2);
    for (let x = t.x + 14; x < t.x + t.w - 6; x += 24) for (let y = t.y + 18; y < t.y + t.h - 2; y += 24) {
      if (ph === 'up') Poly([x - 5, y + 4, x, y - 16, x + 5, y + 4], '#b8b4c8', 1);
      else { ctx.fillStyle = ph === 'warn' ? '#c85a4a' : '#08070c'; circle(x, y, ph === 'warn' ? 3.5 : 3); }
    }
  }
  const D = openData();
  if (D && !world.boss) {
    // Bolhas no pântano do covil
    const L = D.lair;
    for (let i = 0; i < 7; i++) { const k = (Game.time * 0.4 + i / 7) % 1; ctx.globalAlpha = 1 - k; ctx.fillStyle = D.glow || '#9adf5a'; circle(L.x + Math.sin(i * 4.1) * L.r * 0.7, L.y + Math.cos(i * 2.7) * L.r * 0.5, 3 + k * 8); }
    ctx.globalAlpha = 1;
    addGlow(L.x, L.y, 260, D.glow || '#7adf3a', lairWait() > 0 ? 0.08 : 0.22);
  }
}
function drawOpenList(list) {
  const D = openData();
  if (D) {
    for (const p of D.places) {
      if (!p.chest || S.places[`${world.id}:${p.id}:bau`]) continue;
      const x = p.x + p.chest[0], y = p.y + p.chest[1], c = world.camps[p.id], shut = c && !c.cleared;
      if (Math.abs(x - P.x) > VW || Math.abs(y - P.y) > VH) continue;
      list.push({ y, f: () => { drawChestSprite(x, y, 0, shut); if (!shut) addGlow(x, y - 14, 40, '#ffd84a', 0.4 + Math.sin(Game.time * 4) * 0.12); } });
    }
  }
  for (const s of world.spots || []) if (s.sparkle) list.push({ y: s.y, f: () => { addGlow(s.x, s.y - 8, 26, '#ffd84a', 0.35 + Math.sin(Game.time * 4) * 0.2); drawIco('sparkle', s.x, s.y - 10, 14, '#ffe8a0'); } });
  for (const s of world.spots || []) if (s.sign) list.push({ y: s.y, f: () => {
    shadow(s.x, s.y + 3, 14, 4); R(s.x - 3, s.y - 34, 6, 38, 1, '#3a2616', 1.2);
    Poly([s.x - 24, s.y - 44, s.x + 18, s.y - 44, s.x + 28, s.y - 35, s.x + 18, s.y - 26, s.x - 24, s.y - 26], '#6a4a2a', 1.5);
    line(s.x - 16, s.y - 38, s.x + 12, s.y - 38, '#2a1a0e', 1.5); line(s.x - 16, s.y - 32, s.x + 8, s.y - 32, '#2a1a0e', 1.5);
  } });
}
function drawDoorPortal(p) {
  if (p.kind === 'crypt') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ellipse(p.x, p.y + 10, 70, 18);
    R(p.x - 58, p.y - 74, 116, 82, 4, '#3a3648', 2.5);
    Poly([p.x - 68, p.y - 72, p.x, p.y - 112, p.x + 68, p.y - 72], '#4a465a', 2.5);
    shape('#050408', () => { ctx.moveTo(p.x - 26, p.y + 8); ctx.lineTo(p.x - 26, p.y - 34); ctx.quadraticCurveTo(p.x, p.y - 66, p.x + 26, p.y - 34); ctx.lineTo(p.x + 26, p.y + 8); ctx.closePath(); }, 2.5);
    ctx.strokeStyle = '#4a3a20'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(p.x + s * 60, p.y + 10); ctx.bezierCurveTo(p.x + s * 30, p.y - 30, p.x + s * 62, p.y - 60, p.x + s * 24, p.y - 88); ctx.stroke(); }
    addGlow(p.x, p.y - 20, 44, '#b8ff5a', 0.3 + Math.sin(Game.time * 2) * 0.08);
    addLight(p.x, p.y - 10, 170, 0.8);
  } else {
    E(p.x, p.y + 4, p.r, 11, '#3a2a1a', 2);
    addGlow(p.x, p.y, 46, '#ffd88a', 0.35); addLight(p.x, p.y, 130, 0.8);
  }
  if (world.portalDwell && world.portalDwell.p === p) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(p.x, p.y - 8, p.r + 8, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, world.portalDwell.t / PORTAL_DWELL)); ctx.stroke();
  }
  outlinedText(p.label, p.x, p.y + (p.kind === 'crypt' ? -122 : 32), '#f0e4c8', 13);
}

// Objetos novos (drawObstacle procura aqui antes)
const PROPS = {
  campfire(o) {
    const lit = !o.fire || fireLit(o.fire);
    shadow(o.x, o.y + 6, 26, 9);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; E(o.x + Math.cos(a) * 20, o.y + 3 + Math.sin(a) * 10, 5, 4, i % 2 ? '#5a5664' : '#46424e', 1.2); }
    line(o.x - 13, o.y + 4, o.x + 11, o.y - 6, '#4a2e1a', 6); line(o.x + 13, o.y + 4, o.x - 11, o.y - 6, '#3a2414', 6);
    if (!lit) { outlinedText('apagada', o.x, o.y + 30, '#9a9088', 11); return; }
    flame(o.x, o.y - 6, 1.9); flame(o.x - 7, o.y - 2, 1.2); flame(o.x + 7, o.y - 2, 1.2);
    addLight(o.x, o.y - 8, 330, 1); addGlow(o.x, o.y - 10, 110, '#ff9a3a', 0.4 + Math.sin(Game.time * 9) * 0.05);
    if (Math.random() < 0.15) particles.push({ x: o.x + rand(-6, 6), y: o.y - 18, vx: rand(-12, 12), vy: rand(-80, -40), life: 1, max: 1, color: '#ffb04a', size: 2, glow: true });
  },
  tomb(o) {
    shadow(o.x, o.y + 4, 15, 5);
    if (o.v === 2) { R(o.x - 3, o.y - 30, 6, 34, 1, '#5a5664', 1.5); R(o.x - 11, o.y - 22, 22, 6, 1, '#5a5664', 1.5); return; }
    shape(o.v ? '#5a5664' : '#4c4858', () => { ctx.moveTo(o.x - 11, o.y + 4); ctx.lineTo(o.x - 11, o.y - 18); ctx.quadraticCurveTo(o.x, o.y - 32, o.x + 11, o.y - 18); ctx.lineTo(o.x + 11, o.y + 4); ctx.closePath(); }, 1.5);
    line(o.x - 5, o.y - 14, o.x + 5, o.y - 14, '#2a2632', 1.5); line(o.x - 5, o.y - 9, o.x + 3, o.y - 9, '#2a2632', 1.5);
    ctx.fillStyle = 'rgba(90,130,60,0.5)'; ctx.fillRect(o.x - 11, o.y, 9, 4);
  },
  bigshroom(o) {
    const s = o.size, c = ['#b83a4a', '#7a4ac8', '#c88a2a'][o.hue], gl = ['#ff6a7a', '#b48aff', '#ffc85a'][o.hue];
    shadow(o.x, o.y + 4, 22 * s, 7 * s);
    R(o.x - 7 * s, o.y - 34 * s, 14 * s, 38 * s, 5 * s, '#d8ccb0', 1.5);
    shape(c, () => { ctx.ellipse(o.x, o.y - 34 * s, 28 * s, 22 * s, 0, Math.PI, 0); ctx.closePath(); }, 2);
    ctx.fillStyle = '#f0e4d0'; circle(o.x - 12 * s, o.y - 42 * s, 4 * s); circle(o.x + 5 * s, o.y - 48 * s, 5 * s); circle(o.x + 17 * s, o.y - 39 * s, 3 * s);
    addGlow(o.x, o.y - 34 * s, 50 * s, gl, 0.28 + Math.sin(Game.time * 2 + o.x) * 0.06); addLight(o.x, o.y - 30, 110, 0.5);
  },
  tower(o) {
    const { x, y } = o;
    shadow(x, y + 14, 66, 20);
    Poly([x - 48, y + 14, x - 44, y - 120, x - 30, y - 104, x - 18, y - 138, x + 4, y - 98, x + 22, y - 76, x + 44, y - 60, x + 48, y + 14], '#4a4656', 2.5);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) { const bx = x - 42 + c * 18 + (r % 2) * 8, by = y - 2 - r * 15; if (by > y - 130 + (bx - x + 44) * 0.8 && bx < x + 38) ctx.fillRect(bx, by, 14, 2); }
    shape('#0a080e', () => { ctx.moveTo(x - 15, y + 14); ctx.lineTo(x - 15, y - 16); ctx.quadraticCurveTo(x, y - 34, x + 15, y - 16); ctx.lineTo(x + 15, y + 14); ctx.closePath(); }, 2);
    R(x - 26, y - 78, 9, 20, 3, '#0a080e', 1.5);
    ctx.fillStyle = 'rgba(80,120,50,0.45)'; ctx.fillRect(x - 48, y + 4, 26, 10); ctx.fillRect(x + 20, y - 4, 26, 18);
  },
  elder(o) {
    const { x, y } = o, sway = Math.sin(Game.time * 0.8) * 3;
    shadow(x, y + 14, 120, 34);
    shape('#3e2c1c', () => { ctx.moveTo(x - 62, y + 18); ctx.quadraticCurveTo(x - 26, y - 6, x - 28, y - 84); ctx.lineTo(x + 28, y - 84); ctx.quadraticCurveTo(x + 26, y - 6, x + 64, y + 18); ctx.quadraticCurveTo(x + 20, y + 6, x, y + 20); ctx.quadraticCurveTo(x - 20, y + 6, x - 62, y + 18); ctx.closePath(); }, 2.5);
    // Rosto adormecido no tronco
    ctx.strokeStyle = '#1a100a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + s * 11, y - 46, 5, 0.2, Math.PI - 0.2); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(x, y - 30, 7, 0.3, Math.PI - 0.3); ctx.stroke();
    for (const [dx, dy, r, c] of [[-70, -100, 48, '#22401f'], [68, -104, 50, '#22401f'], [-30, -146, 56, '#2a4e26'], [36, -150, 54, '#2a4e26'], [0, -188, 46, '#33602e']]) C(x + dx + sway * (dy / -150), y + dy, r, c, 2);
    const done = S.places['1:semente'];
    for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 30 + i * 6; ctx.fillStyle = done ? '#6a9a4a' : '#d8ffb0'; circle(x + Math.cos(a) * r + sway, y - 135 + Math.sin(a) * r * 0.6, 3); }
    addGlow(x, y - 100, 170, '#8aff7a', done ? 0.12 : 0.3 + Math.sin(Game.time * 1.5) * 0.06); addLight(x, y - 40, 260, 0.85);
  },
  gate(o) {
    if (o.w > o.h) {
      ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(o.x, o.y + o.h - 4, o.w, 10);
      for (let x = o.x + 10; x < o.x + o.w; x += 20) R(x - 4, o.y - 46, 8, 46 + o.h, 2, '#5a4a2a', 1.5);
      R(o.x, o.y - 34, o.w, 7, 1, '#3a3010', 1.5); R(o.x, o.y + 6, o.w, 7, 1, '#3a3010', 1.5);
    } else {
      for (let y = o.y; y < o.y + o.h; y += 20) R(o.x + 4, y - 34, o.w - 8, 50, 3, (y / 20 | 0) % 2 ? '#5a4a2a' : '#4a3c20', 1.5);
    }
    addGlow(o.x + o.w / 2, o.y + o.h / 2, 60, '#b8ff5a', 0.18);
  },
};
