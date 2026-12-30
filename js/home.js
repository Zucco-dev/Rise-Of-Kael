/* =========================================================
   RISE OF KAEL — home.js
   A casa do Kael na vila: cama, baú próprio, parede de
   troféus e melhorias compradas com moedas
   ========================================================= */

ZONES.casa = {
  name: 'Casa do Kael', theme: 'casa', safe: true, w: 720, h: 540, music: 0, fixedDark: 0.42, sub: 'Seu canto em Aurin',
  start: { x: 360, y: 430 }, build: w => buildCasa(w), ground: '#3a2a1c', patch: '#3a2a1c', tuft: '#3a2a1c', flowers: ['#3a2a1c'],
  dark: 0.42, light: 250, ambient: 'dust',
};
const HOME_DOOR = { x: 495, y: 222 };      // porta na vila
const REST_TIME = 300;                     // segundos do bônus de descansado
const GARDEN_TIME = 600;                   // segundos por poção da horta
const HOME_UPS = [
  { id: 'telhado', name: 'Consertar o telhado', cost: 200,  desc: 'Fecha os buracos. Dormir em casa deixa você Descansado: +10% de XP por 5 minutos.' },
  { id: 'bau',     name: 'Baú maior',           cost: 450,  desc: 'O baú passa de 20 para 40 espaços.' },
  { id: 'lareira', name: 'Lareira de pedra',    cost: 900,  desc: 'O bônus de Descansado também dá +8% de vida máxima.' },
  { id: 'horta',   name: 'Horta na janela',     cost: 1500, desc: 'Rende 1 poção a cada 10 minutos jogados (guarda até 3).' },
  { id: 'treino',  name: 'Canto de treino',     cost: 3000, desc: '+3% de dano para sempre.' },
  { id: 'salao',   name: 'Salão do herói',      cost: 7000, desc: 'Tapeçarias e tapete nobre. +5% de moedas e de XP para sempre.' },
];
function homeHas(id) { return !!(S.house && S.house.ups[id]); }
function homeLevel() { return HOME_UPS.filter(u => homeHas(u.id)).length; }
function homeChestSize() { return homeHas('bau') ? 40 : 20; }
function isRested() { return (S.restedUntil || 0) > (S.playTime || 0); }

function buildCasa(w) {
  const wall = (x, y, ww, h) => w.obstacles.push({ shape: 'rect', type: 'invisible', x, y, w: ww, h });
  wall(0, 0, w.w, 118); wall(0, 0, 24, w.h); wall(w.w - 24, 0, 24, w.h); wall(0, w.h - 20, 300, 20); wall(420, w.h - 20, 300, 20);
  w.obstacles.push({ shape: 'rect', type: 'bed', x: 48, y: 196, w: 84, h: 96 });
  w.obstacles.push({ shape: 'rect', type: 'hearth', x: 304, y: 96, w: 112, h: 34 });
  w.obstacles.push({ type: 'planTable', x: 530, y: 330, r: 34 });
  if (homeHas('horta')) w.obstacles.push({ shape: 'rect', type: 'planter', x: 92, y: 120, w: 84, h: 24 });
  if (homeHas('treino')) w.obstacles.push({ type: 'dummy', x: 120, y: 400, r: 14 });
  w.portals.push({ x: 360, y: 512, r: 28, to: 0, kind: 'exit', label: 'Sair', arrive: { x: HOME_DOOR.x, y: HOME_DOOR.y + 72 } });
  const go = name => () => { Snd.play('ui'); openPanel(name); };
  w.spots = [
    { x: 150, y: 260, r: 66, label: () => 'Dormir', act: go('bed') },
    { x: 220, y: 160, r: 58, label: () => 'Abrir o baú', act: go('homeChest') },
    { x: 530, y: 330, r: 84, label: () => 'Melhorar a casa', act: go('home') },
  ];
  w.obstacles.push({ type: 'homeChest', x: 222, y: 140, r: 18 });
  if (S.house.deco.estatua) w.obstacles.push({ type: 'decoEstatua', x: 640, y: 210, r: 18 });
  if (S.house.deco.cristal) w.obstacles.push({ type: 'decoCristal', x: 640, y: 460, r: 15 });
  if (S.house.deco.estandarte) w.obstacles.push({ type: 'decoEstandarte', x: 210, y: 440, r: 8 });
  if (homeHas('horta')) w.spots.push({ x: 150, y: 165, r: 46, label: () => gardenReady() ? `Colher ${gardenReady()} ${gardenReady() > 1 ? 'poções' : 'poção'}` : 'Olhar a horta', act: harvest });
}
function paintCasa(g, w) {
  const nice = homeHas('salao'), fixed = homeHas('telhado');
  for (let y = 118, r = 0; y < w.h; y += 26, r++) for (let x = -(r % 3) * 50; x < w.w; x += 150) {
    g.fillStyle = shade(nice ? '#6a4628' : '#54391f', rand(-0.16, 0.05)); g.fillRect(x + 1, y + 1, 148, 24);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x + rand(10, 100), y + rand(6, 18), rand(20, 40), 1.5);
  }
  // Parede do fundo
  g.fillStyle = nice ? '#6e5a44' : '#5a4c3a'; g.fillRect(0, 0, w.w, 118);
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(rand(0, w.w), rand(0, 110), rand(10, 30), rand(4, 10)); }
  g.fillStyle = '#2a1c12'; g.fillRect(0, 0, w.w, 12); g.fillRect(0, 110, w.w, 9);
  for (const x of [0, 184, 290, 416, 640, 706]) g.fillRect(x, 0, 14, 118);
  g.fillRect(0, 0, 24, w.h); g.fillRect(w.w - 24, 0, 24, w.h); g.fillRect(0, w.h - 20, 300, 20); g.fillRect(420, w.h - 20, 300, 20);
  // Tapete
  const [c1, c2] = nice ? ['#6a1a24', '#d8a54a'] : ['#4a3a34', '#6a5444'];
  g.fillStyle = c1; g.fillRect(260, 250, 200, 130); g.strokeStyle = c2; g.lineWidth = 5; g.strokeRect(269, 259, 182, 112);
  if (nice) { g.fillStyle = c2; g.beginPath(); g.moveTo(360, 278); g.lineTo(395, 315); g.lineTo(360, 352); g.lineTo(325, 315); g.fill(); }
  if (!fixed) {
    // Goteiras e tábuas quebradas
    for (const [x, y] of [[300, 440], [600, 220], [200, 320]]) { g.fillStyle = 'rgba(20,30,44,0.55)'; g.beginPath(); g.ellipse(x, y, 34, 15, 0, 0, TAU); g.fill(); }
    g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const x = rand(40, 660), y = rand(140, 500); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(-20, 20), y + rand(-14, 14)); g.lineTo(x + rand(-34, 34), y + rand(-20, 20)); g.stroke(); }
  }
}

// ---------- Cama ----------
function viewBed() {
  const bonus = homeHas('telhado') ? `Você acorda <b>Descansado</b>: +10% de XP${homeHas('lareira') ? ' e +8% de vida máxima' : ''} por 5 minutos.` : 'Com o telhado furado, dormir só recupera a vida. Conserte a casa para acordar Descansado.';
  return `<h2>${ico('moon')} Cama</h2>
    <p>Agora: <b>${timeOfDayLabel()}</b></p><p class="muted">${bonus}</p>
    <div class="row"><button class="btn primary" data-action="sleepDay">${ico('sparkle')} Dormir até o amanhecer</button>
    <button class="btn" data-action="sleepNight">${ico('moon')} Dormir até a noite</button></div>
    <p class="muted small">De noite as terras abertas ficam mais perigosas: mais elites e inimigos mais fortes, com 40% a mais de recompensa.</p>`;
}
function sleep(target) {
  closePanel();
  fadeDo(() => {
    const now = ((S.playTime + S.clockShift) % DAY_LENGTH) / DAY_LENGTH;
    S.clockShift += ((target - now + 1) % 1) * DAY_LENGTH;
    if (homeHas('telhado')) S.restedUntil = S.playTime + REST_TIME;
    recalcPlayer(); P.hp = P.st.maxHp;
    showBanner(target > 0.5 ? 'Amanheceu' : 'A noite chegou', homeHas('telhado') ? 'Você está Descansado' : 'Vida recuperada');
    Snd.play('heal');
    saveGame();
  });
}

// ---------- Horta ----------
function gardenReady() { return Math.min(3, Math.floor((S.playTime - (S.house.garden || 0)) / GARDEN_TIME)); }
function harvest() {
  const n = gardenReady();
  if (!n) { toast(`As ervas ainda estão crescendo. Falta ${Math.ceil((GARDEN_TIME - (S.playTime - S.house.garden)) / 60)} min.`, '#9adf6a'); return; }
  S.house.garden = S.playTime; addPotions(n);
  addText(P.x, P.y - 46, `+${n} ${n > 1 ? 'poções' : 'poção'}`, '#6aff8a', 18);
  Snd.play('pickup'); saveGame();
}

// ---------- Baú ----------
function viewHomeChest() {
  const ch = S.house.chest, size = homeChestSize(), cells = [];
  for (let i = 0; i < size; i++) cells.push(itemCard(ch[i], '', 'data-hometake'));
  return `<h2>${ico('chest')} Baú do Kael <small class="muted">${ch.length}/${size}</small></h2>
    <div class="inv-grid">${cells.join('')}</div>
    <h3>${ico('bag')} Inventário <small class="muted">${S.inventory.length}/${INVENTORY_SIZE}</small></h3>
    <div class="inv-grid">${S.inventory.length ? S.inventory.map(it => itemCard(it, '', 'data-homeput')).join('') : '<p class="muted">Vazio</p>'}</div>
    <p class="muted small">${canHover ? 'Clique' : 'Toque'} num item para passar de um lado para o outro. Nada some daqui.</p>`;
}
function moveItem(from, to, max, id) {
  const i = from.findIndex(x => x.id === id);
  if (i < 0) return;
  if (to.length >= max) { toast('Não cabe mais nada.', '#ff8a8a'); return; }
  to.push(from.splice(i, 1)[0]);
  Snd.play('pickup'); hideTooltip(); saveGame(); renderPanel();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hometake],[data-homeput]');
  if (!t) return;
  if (t.dataset.hometake) moveItem(S.house.chest, S.inventory, INVENTORY_SIZE, +t.dataset.hometake);
  else moveItem(S.inventory, S.house.chest, homeChestSize(), +t.dataset.homeput);
});

// ---------- Melhorias ----------
function viewHome() {
  return `<h2>${ico('hammer')} Melhorar a casa <small class="muted">${homeLevel()}/${HOME_UPS.length}</small></h2>
    <p>Suas moedas: <b class="gold">${S.coins}</b></p>
    ${HOME_UPS.map(u => {
      const has = homeHas(u.id);
      return `<div class="shop-item"><div><b>${has ? ico('check') + ' ' : ''}${u.name}</b><div class="muted small">${u.desc}</div></div>
        ${has ? '<span class="muted small">Pronto</span>' : `<button class="btn ${S.coins >= u.cost ? 'primary' : ''}" data-action="homeUp" data-key="${u.id}" ${S.coins >= u.cost ? '' : 'disabled'}>${u.cost} moedas</button>`}</div>`;
    }).join('')}`;
}
function buyHomeUp(id) {
  const u = HOME_UPS.find(x => x.id === id);
  if (!u || homeHas(id) || S.coins < u.cost) return;
  S.coins -= u.cost; S.house.ups[id] = true;
  if (id === 'horta') S.house.garden = S.playTime;
  keepHpRatio(() => {});
  saveGame(); closePanel();
  Snd.play('anvil');
  // Reconstrói o quarto com a novidade, sem tirar o Kael do lugar
  fadeDo(() => { const x = P.x, y = P.y; changeZone('casa', null, { x, y }); showBanner(u.name, homeLevel() === HOME_UPS.length ? 'A casa está completa!' : 'A casa ficou melhor'); Snd.play('quest'); });
}

// ---------- Desenho ----------
Object.assign(PROPS, {
  bed(o) {
    const { x, y } = o, nice = homeHas('salao');
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 4, y + o.h - 2, o.w, 10);
    R(x, y - 30, o.w, 34, 4, '#4a2e1a', 2); R(x, y, o.w, o.h, 3, '#5a3a22', 2);
    R(x + 5, y + 2, o.w - 10, o.h - 8, 3, '#c8bca0', 1.5);
    R(x + 5, y + 34, o.w - 10, o.h - 40, 3, nice ? '#6a1a2a' : '#4a5a6a', 1.5);
    R(x + 18, y + 6, o.w - 36, 22, 6, '#e8e0cc', 1.5);
    if (nice) { ctx.fillStyle = '#d8a54a'; ctx.fillRect(x + 5, y + 36, o.w - 10, 4); }
  },
  homeChest(o) { drawChestSprite(o.x, o.y + 4, 0, false); },
  hearth(o) {
    const cx = o.x + o.w / 2, y = o.y + o.h;
    if (homeHas('lareira')) {
      R(o.x - 4, y - 104, o.w + 8, 106, 3, '#56505c', 2);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { ctx.fillStyle = (r + c) % 2 ? '#625c6a' : '#4a4450'; ctx.fillRect(o.x + c * 23 + (r % 2) * 4, y - 100 + r * 16, 19, 12); }
      shape('#120c0a', () => { ctx.moveTo(cx - 34, y); ctx.lineTo(cx - 34, y - 40); ctx.quadraticCurveTo(cx, y - 66, cx + 34, y - 40); ctx.lineTo(cx + 34, y); ctx.closePath(); }, 2);
      R(o.x - 12, y - 82, o.w + 24, 9, 2, '#4a2e1a', 1.5);
      line(cx - 20, y - 4, cx + 20, y - 8, '#4a2e1a', 7);
      flame(cx, y - 10, 2.2); flame(cx - 13, y - 6, 1.4); flame(cx + 13, y - 6, 1.4);
      addLight(cx, y - 10, 420, 1); addGlow(cx, y - 14, 150, '#ff9a3a', 0.4 + Math.sin(Game.time * 8) * 0.05);
    } else {
      R(o.x + 8, y - 26, o.w - 16, 28, 2, '#5a3a22', 1.5);
      R(cx - 4, y - 42, 8, 16, 1, '#e8e0c8', 1); flame(cx, y - 44, 0.8);
      addLight(cx, y - 40, 300, 0.95); addGlow(cx, y - 44, 60, '#ffb04a', 0.35);
    }
  },
  planTable(o) {
    const { x, y } = o;
    shadow(x, y + 16, 48, 14);
    for (const s of [-1, 1]) R(x + s * 34 - 4, y - 6, 8, 26, 1, '#3a2414', 1.5);
    E(x, y - 8, 46, 24, '#6a4426', 2);
    ctx.save(); ctx.translate(x - 6, y - 12); ctx.rotate(-0.12); R(-22, -11, 44, 22, 1, '#c8b890', 1.2);
    ctx.strokeStyle = '#4a5a8a'; ctx.lineWidth = 1.5; ctx.strokeRect(-14, -4, 18, 10); ctx.beginPath(); ctx.moveTo(-16, -4); ctx.lineTo(-5, -9); ctx.lineTo(6, -4); ctx.stroke(); ctx.restore();
    drawIco('hammer', x + 27, y - 14, 18, '#c8a878');
    addLight(x, y - 10, 170, 0.6);
  },
  planter(o) {
    const n = gardenReady();
    // Janela com a horta embaixo
    R(o.x + 14, 28, 56, 52, 2, '#2a1c12', 2); ctx.fillStyle = nightAmount() > 0.6 ? '#1a2a4a' : '#9ac8e0'; ctx.fillRect(o.x + 18, 32, 48, 44);
    ctx.fillStyle = '#2a1c12'; ctx.fillRect(o.x + 40, 32, 4, 44); ctx.fillRect(o.x + 18, 52, 48, 4);
    R(o.x, o.y, o.w, o.h, 2, '#6a4426', 2); ctx.fillStyle = '#2a1a10'; ctx.fillRect(o.x + 4, o.y + 2, o.w - 8, 7);
    for (let i = 0; i < 6; i++) { const px = o.x + 11 + i * 12; line(px, o.y + 6, px + Math.sin(Game.time * 1.5 + i) * 2, o.y - 12, '#4a8a3a', 3); ctx.fillStyle = i < n * 2 ? '#ff5a7a' : '#5aa04a'; circle(px + Math.sin(Game.time * 1.5 + i) * 2, o.y - 14, i < n * 2 ? 4.5 : 3.5); }
    if (n) addGlow(o.x + o.w / 2, o.y - 10, 50, '#ff7a8a', 0.3);
  },
  dummy(o) {
    const { x, y } = o;
    shadow(x, y + 5, 18, 6);
    R(x - 4, y - 14, 8, 20, 1, '#4a2e1a', 1.5); line(x - 24, y - 34, x + 24, y - 34, '#5a3a22', 6);
    R(x - 13, y - 46, 26, 34, 8, '#a8905a', 2); C(x, y - 56, 11, '#b89e66', 2);
    line(x - 5, y - 40, x + 6, y - 24, '#6a5430', 2); line(x - 7, y - 58, x - 2, y - 54, '#3a2a14', 2); line(x + 7, y - 58, x + 2, y - 54, '#3a2a14', 2);
    drawIco('shield', x + 34, y - 6, 22, '#8a8aa0');
  },
});

// Parede de troféus: a cabeça de cada chefe vencido
function drawHomeWall() {
  if (world.id !== 'casa') return;
  Object.keys(BOSSES).forEach((id, i) => {
    const x = 0, y = 0, D = BOSSES[id], won = S.bosses[id] || S.bestiary[id], wx = 434 + i * 51, wy = 28;
    ctx.save(); ctx.translate(wx, wy); ctx.scale(0.84, 0.84);
    R(x, y, 58, 70, 4, '#4a2e1a', 2); R(x + 4, y + 4, 50, 54, 3, '#2a1a10', 1);
    if (won) {
      ctx.save();
      ctx.beginPath(); ctx.rect(x + 4, y + 4, 50, 54); ctx.clip();
      ctx.translate(x + 29, y + 48); ctx.scale(1.15, 1.15);
      const nl = lights.length, ng = glows.length;
      try { LOOKS[D.look]({ D, t: 1.2, mode: 'idle', modeT: 0, r: 16, hitFlash: 0, z: 0, ang: 0, dx: 1, dy: 0, spawnT: 0, hp: 1, maxHp: 1, isBoss: true, phase: 0 }, D.pal, i > 1 ? -1 : 1); if (D.crown) drawCrown(-20); } catch (err) { /* sem retrato */ }
      lights.length = nl; glows.length = ng;
      ctx.restore();
      ctx.fillStyle = '#d8a54a'; ctx.fillRect(x + 12, y + 61, 34, 4);
      addLight(wx + 24, wy + 26, 80, 0.7);
    } else outlinedText('?', x + 29, y + 40, '#5a4634', 22);
    ctx.restore();
  });
  // Telhado furado: feixes de luz e pingos
  if (!homeHas('telhado')) for (const [x, y] of [[300, 440], [600, 220], [200, 320]]) {
    ctx.fillStyle = 'rgba(170,200,240,0.07)'; ctx.beginPath(); ctx.moveTo(x - 10, 0); ctx.lineTo(x + 14, 0); ctx.lineTo(x + 34, y); ctx.lineTo(x - 34, y); ctx.fill();
    const k = (Game.time * 0.9 + x * 0.01) % 1;
    ctx.fillStyle = '#9ac8e8'; ctx.fillRect(x, y - 130 * (1 - k), 1.5, 7);
    addLight(x, y, 90, 0.45);
  }
}
// Por fora: remendos no começo, casa caprichada no fim
function drawKaelHouse(o) {
  const lv = homeLevel(), { x, y, w } = o;
  if (!homeHas('telhado')) {
    for (const [dx, dy, r] of [[40, 12, 0.35], [92, 4, -0.3], [112, 26, 0.15]]) { ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(r); R(-16, -4, 32, 8, 1, '#7a5a34', 1.5); ctx.fillStyle = '#1a120a'; circle(-12, 0, 1.2); circle(12, 0, 1.2); ctx.restore(); }
    shape('#0c0806', () => ctx.ellipse(x + 66, y + 20, 11, 7, 0.4, 0, TAU), 1.5);
  }
  if (lv >= 3) for (const s of [6, w - 26]) { Poly([x + s, y + 46, x + s + 20, y + 46, x + s + 20, y + 78, x + s + 10, y + 70, x + s, y + 78], '#7a1e2a', 1.5); drawIco('sword', x + s + 10, y + 58, 13, '#e8c890'); }
  if (lv === HOME_UPS.length) { C(x + w / 2, y - 32, 6, '#d8a54a', 1.5); addGlow(x + w / 2, y - 32, 26, '#ffd84a', 0.4); }
}
