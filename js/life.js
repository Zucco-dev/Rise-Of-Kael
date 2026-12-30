/* =========================================================
   RISE OF KAEL — life.js
   Companheiros (lobo e coruja) e as histórias dos moradores:
   cada pessoa resgatada abre alguma coisa na vila
   ========================================================= */

// ---------- Companheiros ----------
const PETS = {
  lobo:   { name: 'Cinzento, o lobo', desc: 'Morde o inimigo mais perto (35% do seu dano) e traz as moedas próximas.', how: 'Vença o Lobo Fantasma nas caçadas do Gael', dmg: 0.35, cd: 1.1, reach: 330, fetch: 190 },
  coruja: { name: 'Lume, a coruja',   desc: 'Busca moedas de muito longe e bica os inimigos (15% do seu dano).', how: 'Ajude a Mira, na vila', dmg: 0.15, cd: 0.9, reach: 300, fetch: 480 },
};
const Pet = { x: 0, y: 0, cd: 0, fx: 1, t: 0, bite: 0, moving: false };
function givePet(id) {
  if (S.pets[id]) return;
  S.pets[id] = true;
  if (!S.pet) S.pet = id;
  resetPet();
  toast(`${ico('sparkle')} Novo companheiro: <b>${PETS[id].name}</b>! Troque em Inventário → Visual.`, '#8ad7ff');
}
function resetPet() { Pet.x = P.x - 34; Pet.y = P.y + 12; Pet.cd = 0.5; }
function updatePet(dt) {
  const D = PETS[S.pet];
  if (!D || !S.pets[S.pet]) return;
  Pet.t += dt; Pet.cd -= dt; Pet.bite = Math.max(0, Pet.bite - dt);
  if (Math.hypot(P.x - Pet.x, P.y - Pet.y) > 620) resetPet();
  let tx = P.x - P.face.x * 42, ty = P.y - P.face.y * 24 + 14, foe = null, bd = D.reach;
  if (!world.Z.safe) for (const e of allTargets()) {
    const d = Math.hypot(e.x - P.x, e.y - P.y);
    if (e.hp > 0 && d < bd && (e.z || 0) < 30 && e.mode !== 'under' && !(e.vis < 0.5)) { bd = d; foe = e; }
  }
  if (foe && Pet.cd < 0.5) { tx = foe.x; ty = foe.y; }
  const dx = tx - Pet.x, dy = ty - Pet.y, d = Math.hypot(dx, dy) || 1, stop = foe && Pet.cd < 0.5 ? foe.r + 14 : 8;
  Pet.moving = d > stop + 2;
  if (Pet.moving) { const sp = Math.min(d * 5, foe ? 420 : 330) * dt; Pet.x += dx / d * sp; Pet.y += dy / d * sp; if (Math.abs(dx) > 4) Pet.fx = dx > 0 ? 1 : -1; }
  if (foe && Pet.cd <= 0 && Math.hypot(foe.x - Pet.x, foe.y - Pet.y) < foe.r + 26) {
    Pet.cd = D.cd; Pet.bite = 0.18;
    dealDamage(foe, Math.max(1, Math.round(P.st.dmg * D.dmg * rand(0.9, 1.1))), false, '#bfe8ff');
    burst(foe.x, foe.y, '#bfe8ff', 4, 120, true);
  }
  // Traz as moedas até o Kael
  for (const p of world.pickups) {
    if (p.kind !== 'coin' || p.delay > 0) continue;
    const q = Math.hypot(P.x - p.x, P.y - p.y);
    if (q < D.fetch && q > 1) { p.x += (P.x - p.x) / q * 420 * dt; p.y += (P.y - p.y) / q * 420 * dt; }
  }
}
function drawPet() {
  const x = Pet.x, y = Pet.y;
  if (S.pet === 'lobo') {
    shadow(x, y + 10, 14, 4);
    ctx.save(); ctx.translate(x, y); ctx.scale(0.72, 0.72);
    const nl = lights.length, ng = glows.length;
    LOOKS.wolf({ D: ENEMIES.lobo, x, y, t: Pet.moving ? Pet.t : 0.5, mode: Pet.bite > 0 ? 'dash' : 'idle', modeT: 0, r: 16, dx: Pet.fx, dy: 0, hitFlash: 0, z: 0, spawnT: 0, hp: 1, maxHp: 1 }, { body: '#a8b4c4', dark: '#5a6678', eye: '#8af0ff', accent: '#e0e8f0' }, Pet.fx);
    lights.length = nl; glows.length = ng;
    ctx.restore();
    addGlow(x, y - 4, 24, '#8ad7ff', 0.2);
    return;
  }
  const h = 26 + Math.sin(Pet.t * 3) * 4, f = Math.sin(Pet.t * (Pet.moving ? 16 : 8)) * 9, yy = y - h;
  shadow(x, y + 8, 9, 3);
  for (const s of [-1, 1]) Poly([x + s * 5, yy - 4, x + s * 20, yy - 6 - f, x + s * 15, yy + 3 - f * 0.4, x + s * 5, yy + 5], '#6a4e36', 1.3);
  E(x, yy, 8, 10, '#8a6a4a', 1.4); E(x, yy + 2, 5, 6, '#d8c8a8', 0.6);
  Poly([x - 7, yy - 8, x - 6, yy - 16, x - 1, yy - 10], '#6a4e36', 1); Poly([x + 7, yy - 8, x + 6, yy - 16, x + 1, yy - 10], '#6a4e36', 1);
  C(x - 3.5, yy - 6, 3.2, '#ffd84a', 0.9); C(x + 3.5, yy - 6, 3.2, '#ffd84a', 0.9);
  ctx.fillStyle = '#111'; circle(x - 3.5, yy - 6, 1.4); circle(x + 3.5, yy - 6, 1.4);
  Poly([x - 1.5, yy - 3, x + 1.5, yy - 3, x, yy + 1], '#e8a03a', 0.6);
  addGlow(x, yy, 26, '#ffd84a', 0.22); addLight(x, yy, 90, 0.6);
}
function petsHTML() {
  return `<h3>Companheiro</h3>` + Object.keys(PETS).map(id => {
    const D = PETS[id], has = S.pets[id], on = S.pet === id;
    return `<div class="shop-item"><div><b>${has ? D.name : '???'}</b><div class="muted small">${has ? D.desc : D.how}</div></div>
      ${has ? `<button class="btn small-btn ${on ? 'learn' : ''}" data-action="pet" data-key="${on ? '' : id}">${on ? 'Deixar em casa' : 'Chamar'}</button>` : ico('lock')}</div>`;
  }).join('');
}

// ---------- Dano, cura e poções ----------
const deepHeal = () => world.Z.endless && world.floor >= DEEP_FLOOR ? 0.5 : 1;
const elixirOn = () => !!(world && world.Z.endless && S.elixirs > 0);
const potionPrice = () => POTION_PRICE * Math.max(1, S.unlocked);
// Quanto um golpe tira do Kael. A armadura ajuda, mas nunca zera o perigo.
function damageToKael(raw, src) {
  const Z = world.Z, guard = P.st.dmgTaken * lanternGuard() * (elixirOn() ? ELIXIR.taken : 1);
  let d = raw * THREAT[Z.endless ? 5 : Z.tier || 0] * 100 / (100 + P.st.def * DEF_K);
  const min = Z.endless ? MIN_HIT.abyss : S.nightmare ? MIN_HIT.nightmare * (Z.tier === 1 ? 0.7 : 1) : 0;   // o Pesadelo começa pela Floresta: um degrau mais leve
  if (min && !(src && src.poison)) {   // veneno no chão pega várias vezes seguidas: sem mínimo
    // Compara com o golpe médio da zona: quem bate mais forte também tira mais no mínimo
    if (!world.avgDmg) { const l = Z.enemies || []; world.avgDmg = l.reduce((a, t) => a + ENEMIES[t].dmg, 0) / (l.length || 1) || 1; }
    d = Math.max(d, P.st.maxHp * min * clamp(raw / (world.avgDmg * world.mult.dmg), 0.4, 1.8));
  }
  return Math.max(1, Math.round(Math.min(d * guard * rand(0.9, 1.1), P.st.maxHp * MAX_HIT)));
}
// Roubo de vida e cura por abate dividem a mesma reserva, que enche aos poucos
function leechHeal(n) {
  const max = P.st.maxHp * STEAL_CAP * deepHeal(), got = Math.min(n, (P.leech === undefined ? 1 : P.leech) * max);
  P.leech = Math.max(0, (P.leech === undefined ? 1 : P.leech) - got / max);
  P.hp = Math.min(P.st.maxHp, P.hp + got);
}
function addPotions(n) {
  S.potions += n;
  if (S.potions > BELT) { S.potionStash += S.potions - BELT; S.potions = BELT; }
}
function refillBelt() { const n = Math.min(BELT - S.potions, S.potionStash); if (n > 0) { S.potions += n; S.potionStash -= n; } }

// ---------- Moradores ----------
const TEAS = {
  forca:  { name: 'Chá de raiz-brava',  desc: '+12% de dano por 8 minutos' },
  folego: { name: 'Chá de musgo-lento', desc: 'Recupera 1% da vida por segundo por 8 minutos' },
  sorte:  { name: 'Chá de trevo-de-lua', desc: '+25% de moedas e de XP por 8 minutos' },
};
const TEA_TIME = 480, MINE_TIME = 25, OWL_BATS = 25;
function teaActive() { return S.tea && S.tea.until > (S.playTime || 0) ? S.tea.id : null; }
const teaPrice = () => 250 * S.unlocked;
const mapPrice = z => 700 * z;
const mineMax = () => 25 * S.unlocked;
function mineReady() { return Math.min(mineMax(), Math.floor(((S.playTime || 0) - S.vq.mine) / MINE_TIME)); }
const VSTORY = {
  lia: () => `<div class="shop-item"><div><b>${ico('potion')} Elixir do Fundo</b> <span class="muted small">(você tem ${S.elixirs})</span>
      <div class="muted small">Troque ${ELIXIR.potions} poções. No Abismo: +25% de dano e 20% menos dano recebido por um andar inteiro. É usado sozinho.</div></div>
      <button class="btn primary" data-action="villager" data-key="elixir" ${S.potions + S.potionStash >= ELIXIR.potions && S.elixirs < ELIXIR.max ? '' : 'disabled'}>${ELIXIR.potions} poções</button></div>
    <p class="muted">Lia abriu uma banca de chás com as ervas da floresta. Só um chá faz efeito por vez.</p>
    ${teaActive() ? `<p class="small ok-text">Fazendo efeito: ${TEAS[S.tea.id].name}, por mais ${Math.ceil((S.tea.until - S.playTime) / 60)} min.</p>` : ''}
    ${Object.keys(TEAS).map(id => `<div class="shop-item"><div><b>${TEAS[id].name}</b><div class="muted small">${TEAS[id].desc}</div></div>
      <button class="btn primary" data-action="villager" data-key="tea:${id}" ${S.coins >= teaPrice() ? '' : 'disabled'}>${teaPrice()} moedas</button></div>`).join('')}`,
  tobias: () => `<p class="muted">Tobias reabriu a mina velha atrás da vila. Ela rende minério enquanto você joga, até ${mineMax()} guardados. Cada região liberada aumenta o limite.</p>
    <div class="shop-item"><div><b>${ico('hammer')} ${mineReady()} de minério pronto</b><div class="muted small">1 a cada ${MINE_TIME} segundos</div></div>
      <button class="btn primary" data-action="villager" data-key="mine" ${mineReady() ? '' : 'disabled'}>Recolher</button></div>`,
  nara: () => `<p class="muted">Nara vende os mapas que desenhou. Um mapa mostra toda a região, com um <b>?</b> em cada lugar que você ainda não visitou.</p>
    ${[1, 2, 3, 4].map(z => `<div class="shop-item"><div><b>${ico('map')} ${ZONES[z].name}</b></div>${S.vq.maps[z] ? '<span class="muted small">Você já tem</span>'
      : `<button class="btn primary" data-action="villager" data-key="map:${z}" ${S.coins >= mapPrice(z) && zoneUnlocked(z) ? '' : 'disabled'}>${zoneUnlocked(z) ? mapPrice(z) + ' moedas' : 'Região fechada'}</button>`}</div>`).join('')}`,
  celso: () => `<p class="muted">"Os guardiões selaram quatro portas. A chave de cada uma foi escondida em outra terra, para ninguém abrir por acaso." <b>${sealsOpen()}/4 abertas</b></p>
    ${Object.keys(SEALS).map(z => { const k = SEALS[z].key, got = S.places[`${z}:chave`], open = S.places[`${k.opens}:porta`];
      return `<div class="quest"><b>${open ? ico('check') : got ? ico('key') : ico('lock')} ${k.name}</b><div class="muted small">${open ? 'Porta aberta' : got ? `Você tem a chave. A porta fica em: ${DOOR_PLACE[k.opens]}` : `Está ${SEALS[z].hint}`}</div></div>`; }).join('')}
    <p class="muted small">Cada porta: +15 de vida para sempre, essência e um baú. As quatro: um visual que só existe aqui.</p>`,
  mira: () => {
    const n = Math.min(OWL_BATS, (S.bestiary.morcego || 0));
    if (S.pets.coruja) return '<p class="muted">"A Lume gostou de você! Ela só gosta de gente legal. E de mim."</p>';
    return `<p class="muted">Mira achou um filhote de coruja caído do ninho. Os morcegos da Caverna não deixam ele dormir.</p>
      <div class="quest"><b>Derrote ${OWL_BATS} Morcegos Vampiros</b><div class="qbar"><div style="width:${n / OWL_BATS * 100}%"></div></div><div class="muted small">${n}/${OWL_BATS} · Recompensa: a coruja vira sua companheira</div></div>
      ${n >= OWL_BATS ? '<div class="row"><button class="btn primary" data-action="villager" data-key="owl">Conhecer a coruja</button></div>' : ''}`;
  },
  rosa: () => {
    const st = S.vq.rosa;
    if (st === 3) return '<p class="muted">"Agora ele descansa em casa. Leve pão, sempre." Suas poções curam 10% a mais da vida.</p>';
    if (st === 2) return '<p class="muted">Você mostra o medalhão. Ela segura firme e fica um tempo sem falar.</p><div class="row"><button class="btn primary" data-action="villager" data-key="rosa:3">Entregar o medalhão</button></div>';
    return `<p class="muted">O marido dela foi para o deserto anos atrás, com um medalhão de cobre no pescoço. Disseram que ele parou perto dos ossos de um colosso.</p>
      ${st === 1 ? '<p class="small">Procure na <b>Lanterna do Colosso</b>, no Deserto das Cinzas.</p>' : '<div class="row"><button class="btn primary" data-action="villager" data-key="rosa:1">Prometer que vai procurar</button></div>'}`;
  },
};
function viewVillager() {
  const v = VILLAGERS.find(x => x.id === Game.villager);
  return `<h2>${v.name}</h2><p class="npc-talk">“${Game.villagerLine}”</p>
    <p>Suas moedas: <b class="gold">${S.coins}</b></p>${VSTORY[v.id]()}`;
}
function openVillager(v) {
  Game.villager = v.id; Game.villagerLine = v.lines[v.line % v.lines.length]; v.line++;
  Snd.play('ui'); openPanel('villager');
}
function villagerAction(key) {
  const [kind, id] = key.split(':');
  if (kind === 'tea' && S.coins >= teaPrice()) {
    S.coins -= teaPrice(); S.tea = { id, until: S.playTime + TEA_TIME };
    keepHpRatio(() => {}); Snd.play('potion'); toast(`${TEAS[id].name}: ${TEAS[id].desc}.`, '#9adf6a');
  } else if (kind === 'elixir' && S.potions + S.potionStash >= ELIXIR.potions && S.elixirs < ELIXIR.max) {
    const st = Math.min(S.potionStash, ELIXIR.potions);   // gasta primeiro as guardadas
    S.potionStash -= st; S.potions -= ELIXIR.potions - st; S.elixirs++;
    Snd.play('potion'); toast(`${ico('potion')} Elixir do Fundo pronto. Você tem ${S.elixirs}.`, '#c88aff');
  } else if (kind === 'mine') {
    const n = mineReady();
    if (n) { S.ore += n; S.vq.mine = S.playTime; Snd.play('anvil'); toast(`${ico('hammer')} +${n} minério`, '#c8b8a0'); }
  } else if (kind === 'map' && !S.vq.maps[id] && zoneUnlocked(+id) && S.coins >= mapPrice(+id)) {
    S.coins -= mapPrice(+id); S.vq.maps[id] = true;
    const Z = ZONES[id];
    S.map[id] = 'f'.repeat(Math.ceil(Math.ceil(Z.w / FOG_CELL) * Math.ceil(Z.h / FOG_CELL) / 4));
    Snd.play('relic'); toast(`${ico('map')} Mapa da <b>${Z.name}</b> comprado.`, '#ffd84a');
  } else if (kind === 'owl' && (S.bestiary.morcego || 0) >= OWL_BATS) { givePet('coruja'); Snd.play('rescue'); }
  else if (kind === 'rosa' && +id === S.vq.rosa + 1) {
    S.vq.rosa = +id; Snd.play('quest');
    if (+id === 3) { keepHpRatio(() => {}); toast('Dona Rosa te ensinou o pão de viagem: suas poções curam 10% a mais.', '#ffd84a'); }
  }
  saveGame();
}
// O medalhão, no deserto
function setupLife() {
  resetPet();
  if (world.id === 0) {
    claimAbyssPrizes();
    if (S.finished && !world.npcs.some(n => n.id === 'vespera')) world.npcs.push({ ...VESPERA });
  }
  if (world.id === 3 && S.vq.rosa === 1) world.spots.push({ x: 3200, y: 2150, r: 55, sparkle: true, gone: () => S.vq.rosa !== 1, label: () => 'Cavar perto dos ossos', act() {
    if (S.vq.rosa !== 1) return;
    S.vq.rosa = 2; world.spots = world.spots.filter(s => !(s.gone && s.gone()));
    Snd.play('relic'); showBanner('Medalhão de cobre', 'Leve para a Dona Rosa, na vila'); saveGame();
  } });
}

// ---------- Rotina: tudo que as novidades precisam a cada quadro ----------
function updateLife(dt, wdt) {
  if (P.wallCd > 0) P.wallCd -= dt;
  if (P.potionCd > 0) P.potionCd -= dt;
  P.leech = Math.min(1, (P.leech === undefined ? 1 : P.leech) + dt);
  if (S.potions > BELT) addPotions(0);        // saves antigos: o excesso vai para o guardado
  if (world.Z.safe) refillBelt();
  if (S.tea && !teaActive()) { S.tea = null; keepHpRatio(() => {}); toast('O efeito do chá passou.', '#aaa'); }
  updateNewSkills(dt);
  updatePet(dt);
  if (world.Z.safe) return;
  updateStrikes(wdt);
  updateAbyss(wdt);
  updateHunt();
}
function drawLifeList(list) {
  if (PETS[S.pet] && S.pets[S.pet]) list.push({ y: Pet.y, f: drawPet });
  drawSkillsList(list);
}
