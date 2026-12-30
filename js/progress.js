/* =========================================================
   RISE OF KAEL — progress.js
   Save (localStorage), atributos, XP/nível, itens e missões
   ========================================================= */

function startingWeapon() {
  return { id: 0, slot: 'arma', tier: 1, rarity: 0, plus: 0, name: 'Espada de Madeira', dmg: 2, value: 1, wooden: true, affixes: [], wtype: 'Espada' };
}

function newSave() {
  return {
    version: SAVE_VERSION,
    level: 1, xp: 0, points: 0,
    str: 0, vit: 0, agi: 0,
    coins: 0, potions: 2, potionStash: 0, elixirs: 0,
    inventory: [],
    stash: [],            // baú do Otto (itens que ficaram no chão)
    equip: { arma: startingWeapon(), armadura: null, anel: null },
    unlocked: 1,          // maior zona liberada
    bosses: {},           // chefes já derrotados
    quests: {},           // progresso das missões
    questsDone: {},
    zoneKills: {},        // abates guardados por zona (não zeram ao morrer)
    totalKills: 0,
    nextItemId: 1,
    finished: false,
    nightmare: false,     // modo Pesadelo ligado?
    abyssBest: 0,         // andar mais fundo concluído no Abismo
    bossTimes: {},        // recorde de tempo por chefe (segundos)
    abyssCheckpoint: 1,   // andar onde o Abismo recomeça (a cada 5 andares)
    talentPoints: 0,      // ganha 1 a cada 2 níveis e 1 por conquista
    fragments: 0,         // Fragmentos de Técnica (para aprender e melhorar habilidades)
    skillRanks: {},       // rank de cada habilidade aprendida (1 a 3)
    talents: {},          // rank de cada talento passivo
    achievements: {},
    stats: { elites: 0, thieves: 0, flawless: 0, legendaries: 0, maxPlus: 0, events: 0, deaths: 0 },
    introSeen: false, endingSeen: false,
    tutorial: 0,          // passo do tutorial (TUTORIAL_DONE = concluído)
    talkSeen: { gael: -1, otto: -1 },
    settings: { music: 0.5, sfx: 0.8, shake: 1, flash: true },
    playTime: 0,          // segundos jogados
    ore: 0,               // minério (Ferreiro)
    gems: {},             // gemas soltas por tipo
    bestiary: {},         // abates por tipo de inimigo
    challenges: null,     // desafios diário e semanal
    secrets: {},          // baús secretos já abertos (por zona)
    relics: {},           // relíquias achadas
    rescued: {},          // moradores resgatados (escolta)
    fires: {},            // fogueiras acesas
    lastFire: null,       // última fogueira usada { zone, id }: onde o Kael acorda
    places: {},           // lugares descobertos e baús abertos nas zonas abertas
    map: {},              // névoa já revelada, por zona
    lairs: {},            // quando o chefe volta ao covil (em playTime)
    seeds: 0,             // Sementes de Vida (+15 de vida cada)
    clockShift: 0,        // ajuste do relógio ao dormir
    restedUntil: 0,       // bônus de Descansado (em playTime)
    house: { ups: {}, chest: [], garden: 0, deco: {} },   // casa do Kael
    essence: 0,           // Essência do Abismo
    abyssClaims: {},      // prêmios dos andares 10, 20, 30... já entregues
    skins: {}, skin: '',  // visuais
    pets: {}, pet: '',    // companheiros
    loadout: [], loadoutSet: false,   // habilidades escolhidas para os 4 espaços
    hunt: null, huntsDone: {},        // caçadas do Gael
    rebirths: 0, vault: null,         // Renascer e o cofre com o que ficou da vida passada
    tea: null,            // chá da Lia { id, until }
    vq: { mine: 0, maps: {}, rosa: 0 },   // histórias dos moradores
  };
}

let S = newSave();

// ---------- Migração de saves antigos ----------
// Cada versão nova do formato ganha um bloco aqui. Saves antigos são atualizados ao carregar.
function migrateSave(data) {
  const from = data.version || 2;
  const s = Object.assign(newSave(), data);
  s.settings = Object.assign(newSave().settings, data.settings || {});
  s.house = Object.assign(newSave().house, data.house || {});
  s.vq = Object.assign(newSave().vq, data.vq || {});
  s.equip = Object.assign({ arma: startingWeapon(), armadura: null, anel: null }, data.equip || {});
  if (from < 3) {
    // v3: itens ganharam afixos e travas; baú do Otto; abates por zona
    const fix = it => { if (it) { it.affixes = it.affixes || []; it.plus = it.plus || 0; } };
    s.inventory.forEach(fix); s.stash.forEach(fix); Object.values(s.equip).forEach(fix);
  }
  if (from < 4) {
    // v4: talentos substituem as habilidades por chefe; tipos de arma; poderes lendários; conquistas; tutorial
    s.talentPoints = Math.max(0, s.level - 1);
    s.stats = Object.assign(newSave().stats, data.stats || {});
    const veteran = s.totalKills > 0;
    s.introSeen = veteran; s.endingSeen = s.finished;
    s.tutorial = veteran ? TUTORIAL_DONE : 0;
    s.abyssCheckpoint = 1;
    const all = [...s.inventory, ...s.stash, ...Object.values(s.equip)].filter(Boolean);
    for (const it of all) {
      if (it.slot === 'arma') it.wtype = it.wooden ? 'Espada' : (Object.keys(WEAPON_TYPES).find(k => it.name.startsWith(k)) || 'Espada');
      if (it.rarity === 3 && !it.power) { it.power = pick(Object.keys(LEGENDARY_POWERS)); it.name += ` «${LEGENDARY_POWERS[it.power].name}»`; s.stats.legendaries++; }
      s.stats.maxPlus = Math.max(s.stats.maxPlus, it.plus || 0);
    }
  }
  if (from < 5) {
    // v5: talentos a cada 2 níveis e habilidades custam fragmentos. Devolve tudo para redistribuir.
    s.fragments = s.fragments || 0;
    s.talents = {}; s.skillRanks = {};
    s.talentPoints = Math.floor(s.level / TALENT_EVERY) + Object.keys(s.achievements || {}).length;
  }
  if (from < 6) {
    // v6: Ferreiro (minério, gemas e encaixes), bestiário, desafios, segredos
    const all = [...s.inventory, ...s.stash, ...Object.values(s.equip)].filter(Boolean);
    for (const it of all) { it.sockets = it.sockets ?? defaultSockets(it.rarity); it.gems = it.gems || []; }
    s.ore = s.ore || 0; s.gems = s.gems || {}; s.bestiary = s.bestiary || {}; s.secrets = s.secrets || {}; s.relics = s.relics || {}; s.rescued = s.rescued || {};

  }
  // Bestiário vazio: começa com o que as missões já contaram
  s.bestiary = s.bestiary || {};
  if (!Object.keys(s.bestiary).length) for (const q of QUESTS) if (q.type === 'kill' && (s.quests[q.id] || s.questsDone[q.id])) s.bestiary[q.target] = s.questsDone[q.id] ? q.count : s.quests[q.id];
  s.stats = Object.assign(newSave().stats, s.stats);
  s.version = SAVE_VERSION;
  return s;
}

// ---------- Espaços de save (3) ----------
// O espaço 1 usa a chave antiga, então saves de antes continuam lá.
const SLOT_COUNT = 3;
let saveSlot = 1;
try { saveSlot = Math.min(SLOT_COUNT, Math.max(1, +localStorage.getItem('riseOfKael_slot') || 1)); } catch (e) {}
function slotKey(n) { return n === 1 ? SAVE_KEY : `${SAVE_KEY}_s${n}`; }
function readSlot(n) {
  try { const raw = localStorage.getItem(slotKey(n)); return raw ? migrateSave(JSON.parse(raw)) : null; } catch (e) { return null; }
}
function deleteSlot(n) { try { localStorage.removeItem(slotKey(n)); } catch (e) {} }
function useSlot(n) {
  saveSlot = n;
  try { localStorage.setItem('riseOfKael_slot', String(n)); } catch (e) {}
}

function loadGame() {
  S = readSlot(saveSlot) || newSave();
}
function saveGame() {
  if (Game.state === 'title') return;   // no menu inicial não há partida para salvar
  try { localStorage.setItem(slotKey(saveSlot), JSON.stringify(S)); } catch (e) { /* navegador sem storage */ }
}
function resetSave() {
  const settings = S.settings;
  S = newSave();
  S.settings = settings;
  saveGame();
}

// Exportar / importar o save como texto (backup manual)
function exportSave() {
  return btoa(unescape(encodeURIComponent(JSON.stringify(S))));
}
function importSave(code) {
  try {
    const data = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
    if (typeof data !== 'object' || typeof data.level !== 'number' || !data.equip) return false;
    S = migrateSave(data);
    saveGame();
    return true;
  } catch (e) { return false; }
}

// ---------- Atributos ----------
// XP para o próximo nível. Mais íngreme: cada zona pede um bom tempo de luta antes do chefe.
// Ex.: nível 3 → 240, nível 10 → 2.400, nível 20 → 9.000 (antes: 115 / 800 / 2.400)
const xpNext = lvl => Math.floor(30 * Math.pow(lvl, 1.9));

function weaponUpgradeBonus(w) { return w ? w.plus * (2 + w.tier * 2) : 0; }
function armorUpgradeBonus(a) { return a ? { hp: a.plus * 8 * a.tier, def: a.plus * a.tier } : { hp: 0, def: 0 }; }
function ringUpgradeBonus(r) { return r ? Math.round(r.plus * (0.5 + r.tier * 0.3) * 10) / 10 : 0; }

// Soma dos afixos dos itens equipados (com limite por afixo)
function defaultSockets(rarity) { return rarity >= 3 ? 2 : rarity === 2 ? 1 : rarity === 1 && Math.random() < 0.5 ? 1 : 0; }
// Soma das gemas nos itens equipados
function gemTotals() {
  const t = { rubi: 0, safira: 0, esmeralda: 0, ametista: 0, topazio: 0 };
  for (const it of Object.values(S.equip)) if (it) for (const g of it.gems || []) if (g) t[g]++;
  return t;
}
function addOre(n, x, y) {
  if (n <= 0) return;
  S.ore += n;
  if (x !== undefined) addText(x, y - 50, `+${n} minério`, '#c8b8a0', 14);
}
function addGem(id, x, y) {
  S.gems[id] = (S.gems[id] || 0) + 1;
  if (x !== undefined) { addText(x, y - 64, `+1 ${GEMS[id].name}`, GEMS[id].color, 16); burst(x, y, GEMS[id].color, 12, 160, true); }
}
function affixTotals() {
  const t = {};
  for (const id in AFFIXES) t[id] = 0;
  for (const it of Object.values(S.equip)) if (it) for (const a of it.affixes || []) t[a.id] += a.v;
  for (const id in AFFIXES) t[id] = Math.min(AFFIXES[id].cap, t[id]);
  return t;
}

function weaponType(w) { return WEAPON_TYPES[(w && w.wtype) || 'Espada'] || WEAPON_TYPES.Espada; }
function equippedPowers() {
  const set = new Set();
  for (const it of Object.values(S.equip)) if (it && it.power) set.add(it.power);
  return set;
}

function calcStats() {
  const w = S.equip.arma, a = S.equip.armadura, r = S.equip.anel;
  const ab = armorUpgradeBonus(a), rb = ringUpgradeBonus(r);
  const af = affixTotals();
  const gm = gemTotals();
  const wt = weaponType(w);
  const T = id => talentRank(id);
  const hasP = typeof P !== 'undefined';
  const fury = hasP && P.furyT > 0;
  const buff = hasP && P.buff ? P.buff.type : null;
  const critCap = STAT_CAPS.crit + T('sorte') * 3;
  // Valores "crus" (antes do limite), para a tela de atributos avisar quando passou do máximo
  const critRaw = 10 + S.agi * 0.5 + (r ? r.crit + rb : 0) + T('sorte') * 3 + gm.ametista * 2;
  const spdRaw = S.agi * 1.5 + (r ? r.spd + rb : 0);
  const atkRaw = S.agi * 2;
  const furyRank = skillRank('furia');
  let dmgMult = (1 + T('lamina') * 0.06 + gm.rubi * 0.04) * wt.dmg * (homeHas('treino') ? 1.03 : 1) * (fury ? 1.5 : 1) * (buff === 'forca' ? 1.4 : 1);
  let spdMult = (fury && furyRank >= 3 ? 1.25 : 1) * (buff === 'vento' ? 1.3 : 1);
  let cdMult = wt.cd / (fury ? 1.4 : 1) / (buff === 'vento' ? 1.3 : 1);
  return {
    dmg: Math.round((10 + S.str * 2 + (w ? w.dmg + weaponUpgradeBonus(w) : 0)) * dmgMult),
    maxHp: Math.round((100 + S.vit * 12 + (a ? a.hp + ab.hp : 0)) * (1 + T('pele') * 0.08 + gm.safira * 0.05) * (isRested() && homeHas('lareira') ? 1.08 : 1)) + (S.seeds || 0) * 15,
    def: a ? a.def + ab.def : 0,
    dmgTaken: (1 - T('couraca') * 0.05) * (buff === 'protecao' ? 0.6 : 1),
    crit: Math.min(critCap, critRaw), critRaw, critCap,
    speed: 200 * (1 + Math.min(STAT_CAPS.speed, spdRaw) / 100) * spdMult, spdRaw,
    cooldown: 0.36 / (1 + Math.min(STAT_CAPS.atk, atkRaw) / 100) * cdMult, atkRaw,
    wt,
    dodgeCd: DODGE.cooldown * (1 - T('passos') * 0.1),
    potionHeal: POTION_HEAL + T('alquimia') * 0.1,
    execute: T('execucao') * 0.15,
    finisher: T('final') * 0.2,
    powers: equippedPowers(),
    lifesteal: af.roubo + gm.esmeralda, range: af.alcance, gold: af.ouro + T('ganancia') * 10 + gm.topazio * 8 + (homeHas('salao') ? 5 : 0), thorns: af.espinhos, xpBonus: af.sabedoria + T('ganancia') * 10 + (homeHas('salao') ? 5 : 0) + (isRested() ? 10 : 0), regen: af.regen,
  };
}

// ---------- XP e nível ----------
function gainXP(amount, x, y) {
  S.xp += amount;
  if (x !== undefined) addText(x, y - 40, `+${amount} XP`, '#c89bff', 13);
  while (S.xp >= xpNext(S.level)) {
    S.xp -= xpNext(S.level);
    S.level++;
    S.points += 3;
    const talent = S.level % TALENT_EVERY === 0;
    if (talent) S.talentPoints++;
    recalcPlayer();
    P.hp = P.st.maxHp;
    burst(P.x, P.y, '#ffd84a', 30, 260);
    burst(P.x, P.y, '#ffffff', 12, 160);
    addText(P.x, P.y - 55, 'SUBIU DE NÍVEL!', '#ffd84a', 22);
    shake(0.25, 5);
    Snd.play('levelup');
    toast(`${ico('star')} Nível ${S.level}! +3 pontos de atributo${talent ? ' e +1 ponto de talento' : ''}.`, '#ffd84a');
    const slot = SKILL_SLOTS.indexOf(S.level);
    if (slot >= 0) toast(`${ico('rune')} <b>Novo espaço de habilidade!</b> Junte ${SKILL_FRAGMENT_COST[0]} Fragmentos de Técnica (elites, chefes, eventos) e aprenda nos Talentos (T).`, '#b46bff');
    saveGame();
  }
}

// ---------- Itens ----------
function rollRarity(minIdx = 0) {
  const pool = RARITIES.slice(minIdx);
  const total = pool.reduce((s, r) => s + r.weight, 0);
  let x = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    x -= pool[i].weight;
    if (x <= 0) return minIdx + i;
  }
  return RARITIES.length - 1;
}

function rollAffixes(tier, rarity) {
  const ids = Object.keys(AFFIXES).sort(() => Math.random() - 0.5).slice(0, rarity);
  return ids.map(id => {
    const A = AFFIXES[id];
    return { id, v: Math.max(1, Math.round((A.min + A.per * tier) * rand(0.7, 1.2) * (1 + rarity * 0.15))) };
  });
}

function makeItem(tier, minRarity = 0) {
  tier = clamp(tier, 1, 5);
  const slot = pick(['arma', 'arma', 'armadura', 'anel']);
  const rarity = rollRarity(minRarity);
  const m = RARITIES[rarity].mult;
  const v = () => rand(0.85, 1.15);
  const base = pick(ITEM_BASES[slot]);
  const it = { id: S.nextItemId++, slot, tier, rarity, plus: 0, name: `${base} ${MATERIALS[tier - 1]}` };
  if (slot === 'arma') { it.wtype = base; it.dmg = Math.round((4 + tier * 7) * m * v()); }
  if (slot === 'armadura') { it.def = Math.round((2 + tier * 3) * m * v()); it.hp = Math.round((10 + tier * 18) * m * v()); }
  if (slot === 'anel') { it.crit = Math.round((2 + tier * 1.5) * m * v()); it.spd = Math.round((2 + tier * 1.5) * m * v()); }
  it.affixes = rollAffixes(tier, rarity);
  it.sockets = defaultSockets(rarity); it.gems = [];
  if (rarity === 3) {
    it.power = pick(Object.keys(LEGENDARY_POWERS));
    it.name += ` «${LEGENDARY_POWERS[it.power].name}»`;
  }
  it.value = Math.round((6 + tier * 10) * m * m * (1 + it.affixes.length * 0.2));
  return it;
}

function itemSellValue(it) { return it.value + it.plus * 5; }

// Números do item, por nome (usado na comparação)
function itemStatMap(it) {
  const m = {};
  if (!it) return m;
  if (it.slot === 'arma') m['Dano'] = it.dmg + weaponUpgradeBonus(it);
  if (it.slot === 'armadura') {
    const b = armorUpgradeBonus(it);
    m['Defesa'] = it.def + b.def; m['Vida'] = it.hp + b.hp;
  }
  if (it.slot === 'anel') {
    const b = ringUpgradeBonus(it);
    m['Crítico %'] = +(it.crit + b).toFixed(1); m['Velocidade %'] = +(it.spd + b).toFixed(1);
  }
  for (const a of it.affixes || []) {
    const A = AFFIXES[a.id];
    m[`${A.name}${A.unit.trim() === '%' ? ' %' : ''}`] = a.v;
  }
  return m;
}

// Nota geral do item (para "melhor / pior" e "vender piores")
const AFFIX_WEIGHT = { roubo: 3, alcance: 0.8, ouro: 0.3, espinhos: 0.25, sabedoria: 0.3, regen: 1.5 };
function itemScore(it) {
  if (!it) return 0;
  let s = 0;
  if (it.slot === 'arma') { const wt = weaponType(it); s = (10 + it.dmg + weaponUpgradeBonus(it)) * wt.dmg / wt.cd - 10; }
  if (it.slot === 'armadura') { const b = armorUpgradeBonus(it); s = (it.def + b.def) * 3 + (it.hp + b.hp) / 2; }
  if (it.power) s += 8 * it.tier;
  if (it.set) s += 12 * it.tier * (1 + Math.max(0, setCount(it.set) - (S.equip[it.slot] === it ? 1 : 0)));   // vale mais perto de fechar o conjunto
  s += (it.gems || []).filter(Boolean).length * 6 * it.tier;
  if (it.slot === 'anel') { const b = ringUpgradeBonus(it); s = it.crit + it.spd + b * 2; }
  for (const a of it.affixes || []) s += a.v * AFFIX_WEIGHT[a.id] * it.tier * 0.5;
  return s;
}

function itemStatLines(it) {
  const lines = [];
  if (it.slot === 'arma') lines.push(`Dano +${it.dmg + weaponUpgradeBonus(it)}`);
  if (it.slot === 'armadura') {
    const b = armorUpgradeBonus(it);
    lines.push(`Defesa +${it.def + b.def}`, `Vida +${it.hp + b.hp}`);
  }
  if (it.slot === 'anel') {
    const b = ringUpgradeBonus(it);
    lines.push(`Crítico +${+(it.crit + b).toFixed(1)}%`, `Velocidade +${+(it.spd + b).toFixed(1)}%`);
  }
  return lines;
}
function itemAffixLines(it) {
  return (it.affixes || []).map(a => `✦ ${AFFIXES[a.id].name} +${a.v}${AFFIXES[a.id].unit}`);
}
function itemDisplayName(it) { return it.name + (it.plus ? ` +${it.plus}` : ''); }

function addToInventory(it) {
  if (S.inventory.length >= INVENTORY_SIZE) return false;
  S.inventory.push(it);
  return true;
}

function keepHpRatio(fn) {
  const r = P.hp / P.st.maxHp;
  fn();
  recalcPlayer();
  P.hp = Math.min(P.st.maxHp, Math.max(1, Math.round(P.st.maxHp * r)));
}

function equipItem(id) {
  const idx = S.inventory.findIndex(i => i.id === id);
  if (idx < 0) return;
  const it = S.inventory[idx];
  keepHpRatio(() => {
    const old = S.equip[it.slot];
    S.inventory.splice(idx, 1);
    if (old && !old.wooden) S.inventory.push(old);
    S.equip[it.slot] = it;
  });
  saveGame();
}

function sellItem(id) {
  const idx = S.inventory.findIndex(i => i.id === id);
  if (idx < 0 || S.inventory[idx].locked) return 0;
  const it = S.inventory[idx];
  S.inventory.splice(idx, 1);
  const value = itemSellValue(it);
  S.coins += value;
  saveGame();
  return value;
}

// "Equipar o melhor": para cada espaço, o item do inventário com nota maior que o equipado
function bestUpgrades() {
  const out = [];
  for (const slot of ['arma', 'armadura', 'anel']) {
    let best = null;
    for (const it of S.inventory) if (it.slot === slot && (!best || itemScore(it) > itemScore(best))) best = it;
    if (best && itemScore(best) > itemScore(S.equip[slot])) out.push(best);
  }
  return out;
}
function equipBest() {
  const list = bestUpgrades();
  for (const it of list) equipItem(it.id);
  return list;
}

// Itens destravados que são piores que o equipado no mesmo espaço
function worseItems() {
  return S.inventory.filter(it => !it.locked && itemScore(it) < itemScore(S.equip[it.slot]));
}

// ---------- Baú do Otto ----------
function stashItems(items) {
  let n = 0;
  for (const it of items) {
    if (S.stash.length >= STASH_SIZE) S.stash.shift();   // baú cheio: o mais antigo sai
    S.stash.push(it); n++;
  }
  return n;
}
function takeFromStash(id) {
  const idx = S.stash.findIndex(i => i.id === id);
  if (idx < 0 || S.inventory.length >= INVENTORY_SIZE) return false;
  S.inventory.push(S.stash.splice(idx, 1)[0]);
  saveGame();
  return true;
}

// ---------- Ferreiro / loja ----------
function upgradeCost(it) { return Math.round(40 * it.tier * Math.pow(it.plus + 1, 1.5)); }
function chestTier() { return S.finished ? 5 : Math.min(S.unlocked, 4); }
function chestCost() { return 120 * chestTier(); }

// ---------- Habilidades e talentos ----------
function skillRank(id) { return S.skillRanks[id] || 0; }
function skillUnlocked(sk) { return skillRank(sk.id) > 0; }
function skillSlotsOpen() { return SKILL_SLOTS.filter(l => S.level >= l).length; }
// (a lista das que estão em uso fica em equippedSkills, em skills.js)
function skillsLearned() { return SKILLS.filter(skillUnlocked).length; }
function nextSlotLevel() { return SKILL_SLOTS.find(l => S.level < l); }
function skillCooldown(sk) {
  const r = Math.max(1, skillRank(sk.id));
  return sk.cd * (1 - (r - 1) * SKILL_CD_PER_RANK) * (P.st && P.st.powers.has('eco') ? 0.75 : 1) * ((P.st && P.st.skillCd) || 1);
}
// Pode aprender (rank 0 → 1) ou melhorar (rank 1 → 3)?
function skillFragmentCost(sk) { return SKILL_FRAGMENT_COST[Math.min(SKILL_MAX_RANK - 1, skillRank(sk.id))]; }
// Por que não dá para aprender/melhorar agora? (null = dá)
function skillBlockReason(sk) {
  const r = skillRank(sk.id);
  if (r >= SKILL_MAX_RANK) return 'Máximo';
  if (r === 0 && nextSlotLevel() && skillsLearned() >= skillSlotsOpen()) return `Próximo espaço no nível ${nextSlotLevel()}`;
  if (S.talentPoints <= 0) return 'Falta ponto de talento';
  if (S.fragments < skillFragmentCost(sk)) return `Faltam ${skillFragmentCost(sk) - S.fragments} fragmentos`;
  return null;
}
function canRaiseSkill(sk) { return !skillBlockReason(sk); }
function raiseSkill(sk) {
  if (!canRaiseSkill(sk)) return false;
  S.talentPoints--;
  S.fragments -= skillFragmentCost(sk);
  S.skillRanks[sk.id] = skillRank(sk.id) + 1;
  if (S.skillRanks[sk.id] === 1) onSkillLearned(sk.id);
  saveGame();
  return true;
}

function talentRank(id) { return S.talents[id] || 0; }
function talentNode(id) {
  for (const b of TALENT_BRANCHES) { const i = b.nodes.findIndex(n => n.id === id); if (i >= 0) return { b, i, n: b.nodes[i] }; }
  return null;
}
// Pontos gastos num ramo (os talentos especiais exigem um mínimo)
function branchPoints(b) { return b.nodes.reduce((a, n) => a + talentRank(n.id), 0); }
function talentRequirementMet(id) {
  const { b, i, n } = talentNode(id);
  if (n.need && branchPoints(b) < n.need) return false;
  return i === 0 || talentRank(b.nodes[i - 1].id) > 0;
}
function canRaiseTalent(id) {
  const { n } = talentNode(id);
  return S.talentPoints > 0 && talentRank(id) < n.max && talentRequirementMet(id);
}
function raiseTalent(id) {
  if (!canRaiseTalent(id)) return false;
  S.talentPoints--;
  S.talents[id] = talentRank(id) + 1;
  saveGame();
  return true;
}
// Devolve todos os pontos de talento (custa moedas)
function respecCost() { return 100 * S.level; }
function respecTalents() {
  const spent = Object.values(S.talents).reduce((a, b) => a + b, 0) + Object.values(S.skillRanks).reduce((a, b) => a + b, 0);
  // Fragmentos gastos também voltam
  for (const r of Object.values(S.skillRanks)) for (let i = 0; i < r; i++) S.fragments += SKILL_FRAGMENT_COST[i];
  S.talentPoints += spent;
  S.talents = {}; S.skillRanks = {}; S.loadout = []; S.loadoutSet = false;
  saveGame();
  return spent;
}

// ---------- Conquistas ----------
function checkAchievements() {
  for (const a of ACHIEVEMENTS) {
    if (S.achievements[a.id] || !a.check(S)) continue;
    S.achievements[a.id] = true;
    S.talentPoints++;
    Snd.play('rare');
    toast(`${ico(a.icon)} Conquista: <b>${a.name}</b><br><small>${a.desc} · +1 ponto de talento</small>`, '#ffd84a');
    saveGame();
  }
}

// ---------- Missões ----------
function activeQuests() {
  return QUESTS.filter(q => q.zone <= S.unlocked && !S.questsDone[q.id]);
}

function questEvent(type, target, amount = 1) {
  if (type === 'kill' || type === 'elite' || type === 'coins') challengeEvent(type, amount);
  for (const q of activeQuests()) {
    if (q.type !== type) continue;
    if (q.target && q.target !== target) continue;
    S.quests[q.id] = Math.min(q.count, (S.quests[q.id] || 0) + amount);
    if (S.quests[q.id] >= q.count) completeQuest(q);
  }
}

function completeQuest(q) {
  S.questsDone[q.id] = true;
  const r = q.reward;
  const parts = [];
  if (r.coins) { S.coins += r.coins; parts.push(`${r.coins} moedas`); }
  if (r.potions) { addPotions(r.potions); parts.push(`${r.potions} poções`); }
  if (r.xp) parts.push(`${r.xp} XP`);
  Snd.play('quest');
  toast(`${ico('quill')} Missão concluída: ${q.text}<br><small>Recompensa: ${parts.join(', ')}</small>`, '#7fe07f');
  if (r.xp) gainXP(r.xp);
  checkUnlock(q.zone);
  saveGame();
}

// ---------- Liberar a próxima área ----------
function zoneQuests(zone) { return QUESTS.filter(q => q.zone === zone); }
function zoneQuestsLeft(zone) { return zoneQuests(zone).filter(q => !S.questsDone[q.id]).length; }
function zoneUnlocked(id) { return id === 0 || typeof id === 'string' || (ZONES[id].endless ? S.finished : id <= S.unlocked); }

// A próxima área só abre com o chefe derrotado E todas as missões da zona feitas
function checkUnlock(zone) {
  if (zone >= 4 || S.unlocked > zone) return;
  if (!S.bosses[ZONES[zone].boss] || zoneQuestsLeft(zone) > 0) return;
  S.unlocked = zone + 1;
  const next = ZONES[S.unlocked];
  showBanner('Nova área liberada', next.name);
  toast(`${ico('map')} <b>${next.name}</b> liberada! Volte à vila e entre no portal. (Nível recomendado: ${next.level})`, '#4aa3ff');
  saveGame();
}

function lockReason(zone) {
  if (ZONES[zone].endless) return 'Derrote o Lorde Sombrio para abrir o Abismo';
  const prev = zone - 1;
  if (!S.bosses[ZONES[prev].boss]) return `Derrote o chefe da ${ZONES[prev].name}`;
  return `Conclua as missões da ${ZONES[prev].name} (faltam ${zoneQuestsLeft(prev)})`;
}

function formatTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
