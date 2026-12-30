/* =========================================================
   RISE OF KAEL — atmos.js
   Dia e noite na vila, clima por zona, névoa do minimapa,
   baús secretos e bestiário
   ========================================================= */

// ---------- Dia e noite (na vila e nas zonas abertas; um dia dura 6 minutos) ----------
const DAY_LENGTH = 360;
function dayClock() { return (((S.playTime || 0) + (S.clockShift || 0)) % DAY_LENGTH) / DAY_LENGTH; }   // 0 = meio-dia
function nightAmount() {
  const t = dayClock();
  return (1 - Math.cos(t * TAU)) / 2;                            // 0 dia ... 1 meia-noite
}
function isNight() { return world && world.Z.safe && nightAmount() > 0.6; }
function worldDark() {
  let d = world.Z.dark;
  if (world.Z.fixedDark) return world.Z.fixedDark;
  if (hasRule('breu')) return 0.97;
  if (world.Z.noSky) d -= 0.12;
  else if (world.Z.open) d = d - 0.38 + 0.47 * nightAmount();
  if (world.Z.safe) d = 0.12 + (d - 0.12 + 0.1) * nightAmount();
  const wt = world.weather;
  if (wt && (wt.type === 'chuva' || wt.type === 'neblina')) d = Math.min(0.92, d + 0.06);
  return d;
}

// ---------- Clima ----------
const WEATHER_CHANCES = {
  vila: [['limpo', 0.65], ['chuva', 0.35]],
  floresta: [['neblina', 0.4], ['chuva', 0.3], ['limpo', 0.3]],
  caverna: [['poeira', 0.7], ['limpo', 0.3]],
  deserto: [['areia', 0.4], ['limpo', 0.6]],
  castelo: [['cinzas', 0.8], ['limpo', 0.2]],
  abismo: [['cinzas', 1]],
};
const screenDrops = [];
function setupWeather() {
  const theme = zoneTheme(world.Z);
  let r = Math.random(), type = 'limpo';
  for (const [t, p] of WEATHER_CHANCES[theme]) { if (r < p) { type = t; break; } r -= p; }
  world.weather = { type, t: 0, fog: [] };
  screenDrops.length = 0;
  if (type === 'neblina') for (let i = 0; i < 8; i++) world.weather.fog.push({ x: rand(0, 1), y: rand(0, 1), r: rand(0.25, 0.5), v: rand(0.005, 0.015) });
  if (type !== 'limpo' && world.id !== 0) toast(`${ico('wind')} ${{ chuva: 'Está chovendo.', neblina: 'Uma neblina cobre a floresta.', poeira: 'Poeira cai do teto da caverna.', areia: 'Tempestade de areia! A visão fica curta.', cinzas: 'Cinzas caem do céu.' }[type]}`, '#aab');
}
function updateWeather(dt) {
  const wt = world.weather;
  if (!wt) return;
  wt.t += dt;
  // Chuva e areia em coordenadas de tela
  if (wt.type === 'chuva') {
    for (let i = 0; i < 6; i++) if (screenDrops.length < 220) screenDrops.push({ x: rand(-50, W + 50), y: rand(-40, -10), v: rand(700, 900), l: rand(10, 18) });
  } else if (wt.type === 'areia') {
    for (let i = 0; i < 5; i++) if (screenDrops.length < 160) screenDrops.push({ x: rand(-40, -10), y: rand(0, H), v: rand(500, 800), l: rand(14, 30), side: true });
  }
  for (let i = screenDrops.length - 1; i >= 0; i--) {
    const d = screenDrops[i];
    if (d.side) d.x += d.v * dt; else { d.y += d.v * dt; d.x -= d.v * 0.15 * dt; }
    if (d.y > H + 20 || d.x > W + 40) {
      if (!d.side && Math.random() < 0.3) particles.push({ x: cam.x + d.x / ZOOM, y: cam.y + d.y / ZOOM - rand(0, 200), vx: 0, vy: 0, life: 0.25, max: 0.25, color: 'rgba(170,200,230,0.5)', size: 2 });
      screenDrops.splice(i, 1);
    }
  }
  // Poeira e cinzas em coordenadas do mundo (usam as partículas normais)
  if ((wt.type === 'poeira' && Math.random() < 0.35) || (wt.type === 'cinzas' && Math.random() < 0.5)) {
    const ash = wt.type === 'cinzas';
    particles.push({ x: cam.x + rand(0, W / ZOOM), y: cam.y + rand(-20, H / ZOOM * 0.6), vx: rand(-15, 15), vy: rand(15, 40), life: rand(2, 3.5), max: 3.5,
      color: ash ? (Math.random() < 0.25 ? '#ff7a3a' : '#5a5458') : '#8a8090', size: rand(1.2, 2.6), glow: ash && Math.random() < 0.25 });
  }
  for (const f of wt.fog) { f.x += f.v * dt; if (f.x - f.r > 1.2) f.x = -f.r; }
}
function drawWeatherOverlay() {
  const wt = world.weather;
  if (!wt) return;
  if (wt.type === 'chuva' || wt.type === 'areia') {
    ctx.strokeStyle = wt.type === 'chuva' ? 'rgba(170,200,240,0.35)' : 'rgba(220,180,120,0.35)';
    ctx.lineWidth = wt.type === 'chuva' ? 1.2 : 2;
    ctx.beginPath();
    for (const d of screenDrops) {
      if (d.side) { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.l, d.y + 2); }
      else { ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + d.l * 0.15, d.y - d.l); }
    }
    ctx.stroke();
  }
  if (wt.type === 'areia') { ctx.fillStyle = 'rgba(160,110,50,0.22)'; ctx.fillRect(0, 0, W, H); }
  if (wt.type === 'neblina') {
    for (const f of wt.fog) {
      const x = f.x * W, y = f.y * H, r = f.r * Math.max(W, H);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(180,200,190,0.16)'); g.addColorStop(1, 'rgba(180,200,190,0)');
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // Céu dourado ao entardecer
  if ((world.Z.safe && !world.Z.fixedDark) || world.Z.open) {
    const n = nightAmount();
    const dusk = Math.max(0, 1 - Math.abs(n - 0.45) * 4);
    if (dusk > 0) { ctx.fillStyle = `rgba(255,140,60,${dusk * 0.1})`; ctx.fillRect(0, 0, W, H); }
  }
}
function timeOfDayLabel() {
  const n = nightAmount(), rising = dayClock() > 0.5;
  if (n < 0.3) return 'Dia';
  if (n > 0.7) return 'Noite';
  return rising ? 'Amanhecer' : 'Entardecer';
}

// ---------- Névoa do minimapa ----------
const FOG_CELL = 60;
function setupFog() {
  world.fogW = Math.ceil(world.w / FOG_CELL); world.fogH = Math.ceil(world.h / FOG_CELL);
  world.fog = new Uint8Array(world.fogW * world.fogH);
  if (world.Z.safe) world.fog.fill(1);
  world.fogCv = document.createElement('canvas');
  world.fogCv.width = world.fogW; world.fogCv.height = world.fogH;
  paintFog();
}
// A névoa vira uma imagem pequena (1 ponto por quadradinho), esticada na hora de desenhar
function paintFog() {
  const g = world.fogCv.getContext('2d');
  g.clearRect(0, 0, world.fogW, world.fogH);
  g.fillStyle = 'rgba(6,5,10,0.95)';
  world.fogN = 0;
  for (let i = 0; i < world.fog.length; i++) if (world.fog[i]) world.fogN++; else g.fillRect(i % world.fogW, i / world.fogW | 0, 1, 1);
}
function revealFog() {
  if (!world.fog) return;
  const R = 340, cx = P.x / FOG_CELL | 0, cy = P.y / FOG_CELL | 0, cr = Math.ceil(R / FOG_CELL);
  for (let y = Math.max(0, cy - cr); y <= Math.min(world.fogH - 1, cy + cr); y++) {
    for (let x = Math.max(0, cx - cr); x <= Math.min(world.fogW - 1, cx + cr); x++) {
      if (Math.hypot((x + 0.5) * FOG_CELL - P.x, (y + 0.5) * FOG_CELL - P.y) < R && !world.fog[y * world.fogW + x]) {
        world.fog[y * world.fogW + x] = 1; world.fogN++;
        world.fogCv.getContext('2d').clearRect(x, y, 1, 1);
      }
    }
  }
}
function fogSeen(x, y) {
  if (!world.fog) return true;
  const fx = clamp(x / FOG_CELL | 0, 0, world.fogW - 1), fy = clamp(y / FOG_CELL | 0, 0, world.fogH - 1);
  return world.fog[fy * world.fogW + fx] === 1;
}
function drawFogMinimap(x, y, sc) {
  if (!world.fog || world.Z.safe) return;
  ctx.drawImage(world.fogCv, 0, 0, world.w / FOG_CELL, world.h / FOG_CELL, x, y, world.w * sc, world.h * sc);
}
function fogExplored() {
  if (!world.fog) return 1;
  return world.fogN / world.fog.length;
}

// ---------- Baú secreto (um por zona, perto do marco) ----------
function setupSecret() {
  const L = world.landmark;
  world.secret = null;
  if (!L || !L.secret || world.Z.endless || (S.secrets || {})[world.id]) return;
  world.secret = { x: L.secret.x, y: L.secret.y, t: 0 };
}
function updateSecret(dt) {
  const s = world.secret;
  if (!s) return;
  s.t += dt;
  const d = Math.hypot(P.x - s.x, P.y - s.y);
  if (d < 170 && !s.hinted) { s.hinted = true; Snd.play('rare'); addText(s.x, s.y - 40, '?', '#ffd84a', 26); }
  if (d < 40) {
    S.secrets[world.id] = true;
    Snd.play('chestOpen'); Snd.play('secret');
    world.openChests.push({ x: s.x, y: s.y, t: 0 });
    shake(0.25, 6);
    dropItem(s.x, s.y, makeItem(world.itemTier, 2));
    dropFragments(s.x, s.y, 2);
    addGem(pick(Object.keys(GEMS)), s.x, s.y);
    addOre(10 * world.itemTier, s.x, s.y);
    showBanner('Baú secreto!', `${Object.keys(S.secrets).length}/4 segredos encontrados`);
    world.secret = null;
    saveGame();
  }
}
function drawSecret(list) {
  const s = world.secret;
  if (!s) return;
  const d = Math.hypot(P.x - s.x, P.y - s.y);
  if (d > 170) {
    // De longe, só um brilho fraquinho de vez em quando
    if (Math.sin(s.t * 2) > 0.9) addGlow(s.x, s.y - 10, 14, '#ffd84a', 0.35);
    return;
  }
  list.push({ y: s.y, f: () => {
    ctx.globalAlpha = Math.min(1, (170 - d) / 80);
    drawChestSprite(s.x, s.y, 0, false);
    ctx.globalAlpha = 1;
    addGlow(s.x, s.y - 12, 30, '#ffd84a', 0.4 + Math.sin(s.t * 4) * 0.15);
  } });
}

// ---------- Bestiário ----------
function bestiaryEntries() {
  const list = [];
  for (const id in ENEMIES) {
    const D = ENEMIES[id];
    const zone = ZONES.findIndex(Z => Z.enemies && Z.enemies.includes(id));
    list.push({ id, D, boss: false, zone: id === 'ladrao' ? -1 : zone });
  }
  for (const id in BOSSES) list.push({ id, D: BOSSES[id], boss: true, zone: ZONES.findIndex(Z => Z.boss === id) });
  return list;
}
function portraitURL(D, boss) {
  // Desenha o inimigo num canvas pequeno usando o mesmo código do jogo
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const main = ctx;
  try {
    ctx = cv.getContext('2d');
    ctx.translate(48, 66);
    const k = 1.9;
    ctx.scale(k, k);
    const e = { D, t: 1.2, mode: 'idle', modeT: 0, r: 16, hitFlash: 0, z: 0, ang: 0, dx: 1, dy: 0, spawnT: 0, hp: 1, maxHp: 1, isBoss: boss, phase: 0 };
    LOOKS[D.look](e, D.pal, 1);
    if (D.crown) drawCrown(-26);
  } catch (err) { /* desenho incompleto: fica o que deu */ }
  ctx = main;
  lights.length = 0; glows.length = 0;
  return cv.toDataURL();
}
const portraitCache = {};
function viewBestiary() {
  const entries = bestiaryEntries();
  const known = entries.filter(x => (S.bestiary[x.id] || 0) > 0 || (x.boss && S.bosses[x.id])).length;
  return `<h2>${ico('skull')} Bestiário <small class="muted">${known}/${entries.length}</small></h2>
    <p class="muted small">Derrote um inimigo para registrá-lo. Os números mostram quantos você já derrotou.</p>
    <div class="bestiary">${entries.map(x => {
      const n = (S.bestiary[x.id] || 0) || (x.boss && S.bosses[x.id] ? 1 : 0);
      if (!n) return `<div class="beast unknown"><div style="height:72px;display:flex;align-items:center;justify-content:center;font-size:40px;color:#4a4038">?</div><b>???</b><span class="muted small">${x.zone > 0 ? ZONES[x.zone].name : x.D.place || 'lugar desconhecido'}</span></div>`;
      const key = x.id;
      if (!portraitCache[key]) portraitCache[key] = portraitURL(x.D, x.boss);
      const D = x.D;
      return `<div class="beast"><img src="${portraitCache[key]}" width="72" height="72" alt="">
        <b>${D.name}${x.boss ? ` ${ico('crown')}` : ''}</b>
        <span class="muted small">${x.zone > 0 ? ZONES[x.zone].name : x.D.place || 'aparece em qualquer zona'}</span>
        <div class="small">Vida ${Math.round(D.hp)} · Dano ${Math.round(D.dmg)}</div>
        ${D.tip ? `<div class="muted small">${D.tip}</div>` : ''}
        <div class="small" style="color:var(--gold)">${n} derrotado${n > 1 ? 's' : ''}</div></div>`;
    }).join('')}</div>`;
}
