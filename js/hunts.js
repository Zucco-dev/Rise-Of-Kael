/* =========================================================
   RISE OF KAEL — hunts.js
   Truques dos guardiões e dos monstros únicos, e as caçadas
   que o Ancião Gael oferece
   ========================================================= */

// Protetores: a cada parte da vida perdida chama ajudantes e fica protegido enquanto eles vivem
function shieldTrick(e, type, n, power) {
  e.calls = e.calls || [0.75, 0.45, 0.2];
  if (e.calls.length && e.hp < e.maxHp * e.calls[0]) {
    e.calls.shift();
    e.wards = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, x = clamp(e.x + Math.cos(a) * 95, 60, world.w - 60), y = clamp(e.y + Math.sin(a) * 85, 60, world.h - 60);
      const k = power * e.maxHp / ENEMIES[type].hp, s = makeEnemy(type, x, y, false, { hp: k, dmg: 0.55 * e.dmg / ENEMIES[type].dmg, reward: world.mult.reward * 0.4 });
      s.room = e.room; s.ward = true; e.wards.push(s); world.enemies.push(s);
      burst(x, y, e.D.pal.eye, 12, 160, true);
    }
    addText(e.x, e.y - e.r - 40, 'Protegido!', '#8ad7ff', 18); Snd.play('summon');
  }
  if (e.wards && e.wards.some(s => s.hp > 0)) {
    e.immuneT = 0.12;
    addGlow(e.x, e.y - 8, e.r * 2.4, '#8ad7ff', 0.5);
  }
}
const TRICKS = {
  cristais(e, dt, d) {
    e.tk = (e.tk === undefined ? 2 : e.tk) - dt;
    if (e.tk <= 0.6 && !e.tkWarn && d < 700) { e.tkWarn = true; world.telegraphs.push({ kind: 'ring', x: e.x, y: e.y, r: e.r + 26, t: 0.6, max: 0.6, follow: e }); }
    if (e.tk > 0 || d > 700) return;
    e.tkWarn = false;
    const angry = e.hp < e.maxHp * 0.5, n = angry ? 20 : 14, off = rand(0, TAU);
    e.tk = angry ? 2 : 2.8;
    for (let i = 0; i < n; i++) if (i % 7 < 5) shoot(e, off + i / n * TAU, 230, e.dmg * 0.6, '#4ad7ff', 8);
    Snd.play('bossShot');
  },
  corte(e) { shieldTrick(e, 'mumia', 3, 0.05); },
  ninhada(e) { shieldTrick(e, 'aranha', 5, 0.035); },
  correntes(e, dt, d) {
    e.tk = (e.tk === undefined ? 2.2 : e.tk) - dt;
    if (e.tk > 0 || d > 760) return;
    const angry = e.hp < e.maxHp * 0.5;
    e.tk = angry ? 2.5 : 3.4; e.alt = !e.alt;
    starStrike(P.x, P.y, 2, e.alt ? 0 : Math.PI / 4, 420, 46, 0.9, e.dmg * 0.9, '#ff7a2a');
    if (angry) starStrike(P.x, P.y, 2, e.alt ? Math.PI / 4 : 0, 420, 46, 1.6, e.dmg * 0.9, '#ff7a2a');
    Snd.play('warn');
  },
  // Lobo Fantasma: some e deixa cópias; só um é de verdade
  miragem(e, dt, d) {
    e.tk = (e.tk === undefined ? 3 : e.tk) - dt;
    if (e.tk > 0 || d > 600) return;
    e.tk = 7;
    const spots = [0, 1, 2, 3].map(i => ({ x: clamp(P.x + Math.cos(i * TAU / 4 + 0.6) * 210, 60, world.w - 60), y: clamp(P.y + Math.sin(i * TAU / 4 + 0.6) * 190, 60, world.h - 60) })).sort(() => Math.random() - 0.5);
    burst(e.x, e.y, '#bfe8ff', 24, 240, true);
    for (const o of world.enemies) if (o.mirage && o.hp > 0) { o.hp = 0; }
    e.x = spots[0].x; e.y = spots[0].y; e.mode = 'idle'; e.cd = 0.9;
    for (const s of spots.slice(1)) {
      const c = makeEnemy(e.type, s.x, s.y, false, { hp: 0.01, dmg: 0.4 * e.dmg / e.D.dmg, reward: 0 });
      c.mirage = true; c.mini = true; c.r = e.r; c.maxHp = c.hp = 1; c.cd = 1.1; world.enemies.push(c); burst(s.x, s.y, '#bfe8ff', 14, 160, true);
    }
    addText(P.x, P.y - 60, 'Qual é o verdadeiro?', '#bfe8ff', 17); Snd.play('phase');
  },
  // Devoradora: abalos em anel, com o centro atingido por último
  tremor(e, dt, d) {
    e.tk = (e.tk === undefined ? 2.5 : e.tk) - dt;
    if (e.tk > 0 || d > 700) return;
    e.tk = e.hp < e.maxHp * 0.5 ? 2.6 : 3.8;
    const x = P.x, y = P.y;
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; dropBomb(x + Math.cos(a) * 140, y + Math.sin(a) * 125, 52, 0.8, e.dmg * 0.8, '#c8a060'); }
    dropBomb(x, y, 80, 1.5, e.dmg, '#c8a060');
    Snd.play('rumble');
  },
  // Carrasco: quanto mais ferido, mais rápido; no fim deixa o chão em chamas
  furor(e, dt) {
    if (!e.baseSpeed) e.baseSpeed = e.speed;
    const lost = 1 - e.hp / e.maxHp;
    e.speed = e.baseSpeed * (1 + lost * 1.1);
    if (lost > 0.3) addGlow(e.x, e.y - 8, e.r * 2, '#ff3a2a', lost * 0.6);
    e.tk = (e.tk || 0) - dt;
    if (lost > 0.5 && e.tk <= 0) { e.tk = 0.55; dropBomb(e.x, e.y, 46, 0.75, e.dmg * 0.7, '#ff5a2a'); }
  },
  // Sombra de Kael: esquiva dos golpes e devolve
  reflexo(e, dt, d) {
    e.tk = (e.tk || 0) - dt;
    if (!(P.atkTimer > 0) || d > 150 || e.tk > 0 || e.stunT > 0) return;
    e.tk = 1.7; e.immuneT = 0.4;
    const s = Math.random() < 0.5 ? 1 : -1, nx = (P.x - e.x) / (d || 1), ny = (P.y - e.y) / (d || 1);
    e.kbx = -ny * s * 900; e.kby = nx * s * 900;
    addText(e.x, e.y - 40, 'Esquivou', '#ff8aa0', 14); Snd.play('dodge');
    lineStrike(e.x - ny * s * 90, e.y + nx * s * 90, P.x + nx * 120, P.y + ny * 120, 40, 0.65, e.dmg, '#ff3a5a');
  },
};

// ---------- Caçadas ----------
const HUNTS = [
  { id: 'fantasma', zone: 1, base: 'lobo',      name: 'Lobo Fantasma',        x: 2130, y: 880,  hp: 13, dmg: 1.4, trick: 'miragem', about: 'Some no ar e deixa cópias. Só um deles é de verdade.', prize: 'O filhote dele vira seu companheiro' },
  { id: 'milolhos', zone: 2, base: 'aranha',    name: 'Mãe de Mil Olhos',     x: 1180, y: 1560, hp: 24, dmg: 1.6, trick: 'ninhada', about: 'Enquanto a ninhada viver, nada a machuca.', prize: 'Anel lendário Olho da Tecelã' },
  { id: 'dunas',    zone: 3, base: 'verme',     name: 'Devoradora de Dunas',  x: 1330, y: 800,  hp: 13, dmg: 1.2, trick: 'tremor',  about: 'O chão treme em volta de você antes de tremer embaixo.', prize: 'Visual Andarilho das Dunas' },
  { id: 'carrasco', zone: 4, base: 'cavaleiro', name: 'O Carrasco',           x: 2140, y: 1640, hp: 9.5, dmg: 1.15, trick: 'furor',  about: 'Quanto mais sangra, mais rápido fica.', prize: 'Machado lendário Cutelo do Carrasco' },
  { id: 'sombra',   zone: 1, base: 'espreitador', name: 'Sombra de Kael',     x: 2900, y: 1820, hp: 11, dmg: 0.8, trick: 'reflexo', nightmare: true, about: 'Luta como você: esquiva e contra-ataca. Só aparece no Modo Pesadelo.', prize: 'Visual Sombra de Kael' },
];
const huntOf = id => HUNTS.find(h => h.id === id);
function huntHere() { const h = huntOf(S.hunt); return h && world.id === h.zone && (!h.nightmare || S.nightmare) ? h : null; }
function takeHunt(id) {
  const h = huntOf(id);
  if (!h || !zoneUnlocked(h.zone)) return;
  S.hunt = id; saveGame(); Snd.play('quest');
  toast(`${ico('skull')} Contrato aceito: <b>${h.name}</b>, na ${ZONES[h.zone].name}. Siga a marca laranja.`, '#ff9a5a');
}
function updateHunt() {
  const h = huntHere();
  if (!h || world.boss || world.huntOut || Math.hypot(P.x - h.x, P.y - h.y) > 480) return;
  world.huntOut = true;
  let x = h.x, y = h.y;
  for (let i = 0; i < 60 && blockedAt(x, y, 34); i++) { x = h.x + rand(-160, 160); y = h.y + rand(-160, 160); }
  const e = makeEnemy(h.base, x, y, false);
  Object.assign(e, { named: { name: h.name }, hunt: h, trick: h.trick, elite: true, mod: 'blindado', r: e.D.r * 1.6 });
  e.hp = e.maxHp = e.hp * h.hp; e.dmg *= h.dmg; e.reward *= 5;
  world.enemies.push(e);
  burst(x, y, '#ff9a5a', 40, 300, true); shake(0.4, 8); Snd.play('roar');
  showBanner(h.name, h.about);
}
function huntKilled(e) {
  const h = e.hunt, first = !S.huntsDone[h.id];
  S.huntsDone[h.id] = (S.huntsDone[h.id] || 0) + 1;
  if (S.hunt === h.id) S.hunt = null;
  dropFragments(e.x, e.y, 3); addOre(10 * world.itemTier, e.x, e.y);
  dropItem(e.x, e.y, makeItem(world.itemTier, 2));
  if (S.finished) addEssence(1, e.x, e.y);
  for (const o of world.enemies) if (o.mirage || o.ward) o.hp = 0;
  if (first) huntPrize(h, e);
  showBanner(`${h.name} caiu!`, first ? h.prize : 'Contrato cumprido de novo');
  Snd.play('levelup'); saveGame();
}
function huntPrize(h, e) {
  const special = (slot, wtype, name, power, extra) => {
    let it;
    do { it = makeItem(Math.max(2, world.itemTier), 3); } while (it.slot !== slot);
    it.power = power; it.name = `${name} «${LEGENDARY_POWERS[power].name}»`;
    if (wtype) it.wtype = wtype;
    extra(it); dropItem(e.x, e.y, it);
  };
  if (h.id === 'fantasma') givePet('lobo');
  if (h.id === 'milolhos') special('anel', null, 'Olho da Tecelã', 'gelo', it => { it.crit = Math.round(it.crit * 1.3); });
  if (h.id === 'dunas') unlockSkin('dunas');
  if (h.id === 'carrasco') special('arma', 'Machado', 'Cutelo do Carrasco', 'vampiro', it => { it.dmg = Math.round(it.dmg * 1.2); });
  if (h.id === 'sombra') unlockSkin('sombra');
}
function huntsHTML() {
  const at = world.id === 0, cur = huntOf(S.hunt);
  return `<h3>${ico('bow')} Caçadas <small class="muted">${HUNTS.filter(h => S.huntsDone[h.id]).length}/${HUNTS.length} · um contrato por vez</small></h3>` +
    HUNTS.map(h => {
      const open = zoneUnlocked(h.zone) && (!h.nightmare || S.finished), n = S.huntsDone[h.id] || 0, on = cur === h;
      if (!open) return `<div class="quest"><b class="muted">${ico('lock')} Contrato selado</b> <span class="muted small">(${h.nightmare ? 'zere o jogo' : ZONES[h.zone].name})</span></div>`;
      return `<div class="shop-item"><div><b>${n ? ico('check') + ' ' : ''}${h.name}</b> <span class="muted small">(${ZONES[h.zone].name}${h.nightmare ? ', no Pesadelo' : ''})</span>
        <div class="muted small">${h.about}<br>${n ? `Vencido ${n}x. De novo: 3 fragmentos, minério e um item épico.` : `Prêmio: ${h.prize}`}</div></div>
        ${on ? '<button class="btn small-btn" data-action="huntDrop">Desistir</button>' : `<button class="btn small-btn ${n ? '' : 'learn'}" data-action="huntTake" data-key="${h.id}" ${at ? '' : 'disabled'}>${at ? 'Aceitar' : 'Só na vila'}</button>`}</div>`;
    }).join('');
}
function drawHuntHUD() {
  const h = huntHere();
  if (h && !world.huntOut) drawEdgeArrow(h.x, h.y, '#ff9a5a', h.name, 'skull');
}
