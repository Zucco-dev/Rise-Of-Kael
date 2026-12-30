/* =========================================================
   RISE OF KAEL — endgame.js
   Fim de jogo: aprimorar até +20 no Brom, regras do Abismo,
   a mercadora Véspera, conjuntos, visuais, golpes novos dos
   chefes e o Renascer
   ========================================================= */

// ---------- Aprimorar (Brom) ----------
const PLUS_MAX = 20, PLUS_SOFT = 10;          // do +11 em diante pede minério e Essência do Abismo
const AWAKEN = [15, 20];                       // níveis em que o item desperta
const AWAKEN_TEXT = { arma: '+6% de dano', armadura: '+6% de vida máxima', anel: 'habilidades 6% mais rápidas' };
function upgradePrice(it) {
  const over = it.plus - PLUS_SOFT;
  return { coins: upgradeCost(it), ore: over >= 0 ? 3 * it.tier * (over + 1) : it.tier, essence: over >= 0 ? 1 + (over >> 1) : 0 };
}
function awakenLevel(it) { return it ? AWAKEN.filter(n => it.plus >= n).length : 0; }
function canUpgrade(it) {
  if (!it || it.wooden || it.plus >= PLUS_MAX) return false;
  const c = upgradePrice(it);
  return canPay(c) && S.essence >= c.essence;
}
function upgradeItem(slot) {
  const it = S.equip[slot];
  if (!canUpgrade(it)) return false;
  const c = upgradePrice(it);
  keepHpRatio(() => { pay(c); S.essence -= c.essence; it.plus++; });
  S.stats.maxPlus = Math.max(S.stats.maxPlus, it.plus);
  challengeEvent('forge');
  Snd.play('anvil'); shake(0.1, 3);
  if (AWAKEN.includes(it.plus)) { Snd.play('levelup'); toast(`${ico('sparkle')} <b>${itemDisplayName(it)}</b> despertou: ${AWAKEN_TEXT[slot]}!`, '#c88aff'); }
  else toast(`${ico('hammer')} ${itemDisplayName(it)}!`, '#ffd84a');
  saveGame();
  return true;
}
function essenceText(n) { return `<span class="${S.essence >= n ? 'have' : 'lack'}">${ico('abyss')} ${n} essência</span>`; }
function viewUpgrade() {
  const gain = {
    arma: it => `+${2 + it.tier * 2} de dano`, armadura: it => `+${8 * it.tier} vida, +${it.tier} defesa`, anel: it => `+${+(0.5 + it.tier * 0.3).toFixed(1)}% crítico e velocidade`,
  };
  const rows = [['arma', 'Afiar arma', 'hammer'], ['armadura', 'Reforçar armadura', 'shield'], ['anel', 'Lapidar anel', 'ring']].map(([slot, name, icon]) => {
    const it = S.equip[slot];
    if (!it || it.wooden) return `<div class="shop-item"><div><b>${ico(icon)} ${name}</b><div class="muted small">${it ? 'A espada de madeira não aguenta a forja. Equipe outra arma.' : 'Nada equipado aqui.'}</div></div></div>`;
    if (it.plus >= PLUS_MAX) return `<div class="shop-item"><div><b>${ico(icon)} ${itemDisplayName(it)}</b><div class="muted small">No máximo. Nem o avô do Brom chegou tão longe.</div></div><span class="muted small">+${PLUS_MAX}</span></div>`;
    const c = upgradePrice(it), next = AWAKEN.find(n => n > it.plus);
    return `<div class="shop-item"><div><b>${ico(icon)} ${name} (+${it.plus + 1})</b>
      <div class="muted small">${itemDisplayName(it)}: ${gain[slot](it)}</div>
      ${it.plus >= 9 && next ? `<div class="small" style="color:#c88aff">Desperta no +${next}: ${AWAKEN_TEXT[slot]}</div>` : ''}
      <div class="cost">${costText(c)}${c.essence ? ' · ' + essenceText(c.essence) : ''}</div></div>
      <button class="btn ${canUpgrade(it) ? 'primary' : ''}" data-action="upgrade" data-key="${slot}" ${canUpgrade(it) ? '' : 'disabled'}>Aprimorar</button></div>`;
  }).join('');
  return `<p class="muted small">Aprimore o que está <b>equipado</b>, até +${PLUS_MAX}. Do +11 em diante a forja pede <b>Essência do Abismo</b>, que os guardiões do Abismo soltam.</p>
    <p>Moedas: <b class="gold">${S.coins}</b> · Essência: <b style="color:#c88aff">${S.essence}</b></p>${rows}`;
}

// ---------- Essência ----------
function addEssence(n, x, y) {
  S.essence += n;
  if (x !== undefined) { addText(x, y - 78, `+${n} Essência do Abismo`, '#c88aff', 16); burst(x, y, '#b46bff', 16, 200, true); }
}

// ---------- Regras do Abismo: uma nova a cada 5 andares ----------
const ABYSS_RULES = [
  { id: 'veloz',    name: 'Pressa',            desc: 'os inimigos andam 35% mais rápido' },
  { id: 'breu',     name: 'Breu',              desc: 'sua luz quase não alcança' },
  { id: 'duplo',    name: 'Guardião duplo',    desc: 'quando o guardião cai, outro se levanta' },
  { id: 'pedras',   name: 'Teto rachado',      desc: 'pedras despencam o tempo todo' },
  { id: 'elites',   name: 'Corte de elites',   desc: 'três vezes mais elites, e eles podem soltar essência' },
  { id: 'volateis', name: 'Sangue volátil',    desc: 'os inimigos explodem ao morrer' },
];
function abyssRules(floor) {
  const b = Math.floor((floor - 1) / 5), n = ABYSS_RULES.length;
  if (b < 1) return [];
  const out = [ABYSS_RULES[(b - 1) % n]];
  if (b > n) out.push(ABYSS_RULES[(b + 1) % n]);   // depois do andar 35, duas regras juntas
  return out;
}
function hasRule(id) { return !!(world && world.Z && world.Z.endless && abyssRules(world.floor).some(r => r.id === id)); }
function rulesText(floor) { return abyssRules(floor).map(r => `${r.name}: ${r.desc}`).join(' · '); }
function abyssStartFloor() { return clamp(Game.abyssStart || S.abyssCheckpoint, 1, S.abyssCheckpoint); }
function updateAbyss(dt) {
  if (!world.Z.endless || !hasRule('pedras')) return;
  world.rockT = (world.rockT === undefined ? 3 : world.rockT) - dt;
  if (world.rockT > 0) return;
  world.rockT = rand(1.6, 2.6);
  for (let i = 0; i < 3; i++) dropBomb(i ? P.x + rand(-240, 240) : P.x, i ? P.y + rand(-190, 190) : P.y, 55, 1.1, 34 * world.mult.dmg, '#7a3aaa');
}
function dropBomb(x, y, r, t, dmg, color) {
  x = clamp(x, 30, world.w - 30); y = clamp(y, 30, world.h - 30);
  world.telegraphs.push({ kind: 'circle', x, y, r, t, max: t });
  world.bombs.push({ x, y, r, t, dmg, color });
}
// O segundo guardião se levanta. Devolve true se a luta continua.
function secondGuardian(b) {
  if (!hasRule('duplo') || b.second) return false;
  world.corpses.push({ e: b, t: 1.6, max: 1.6, rot: 1 });
  deathBurst(b);
  world.projectiles.length = world.telegraphs.length = world.bombs.length = world.strikes.length = 0;
  world.boss = null; world.phase2 = null;
  spawnBoss();
  const n = world.boss;
  n.second = true; n.hp = n.maxHp = n.maxHp * 0.7;
  showBanner('Outro guardião se levanta!', `${n.D.name} tomou o lugar do primeiro`);
  return true;
}
// Fim de um andar: guarda o progresso, paga a essência e abre a saída
function abyssFloorDone(b) {
  const done = world.floor - 1;
  if (S.elixirs > 0) { S.elixirs--; toast(S.elixirs ? `${ico('potion')} O elixir acabou. Restam ${S.elixirs}.` : `${ico('potion')} Seu último Elixir do Fundo acabou.`, '#c88aff'); }
  S.abyssCheckpoint = Math.max(S.abyssCheckpoint, world.floor);
  Game.abyssStart = null;
  addEssence(1 + Math.floor(done / 10), b.x, b.y);
  if (done >= 10 && Math.random() < 0.12) dropItem(b.x, b.y, makeSetItem(pick(Object.keys(SETS))));
  world.portals = world.portals.filter(p => !p.floorExit);
  let x = b.x, y = b.y;
  for (let i = 0; i < 40; i++) { const a = rand(0, TAU), q = rand(170, 300); x = clamp(b.x + Math.cos(a) * q, 90, world.w - 90); y = clamp(b.y + Math.sin(a) * q, 120, world.h - 90); if (!blockedAt(x, y, 40) && Math.hypot(P.x - x, P.y - y) > 120) break; }
  world.portals.push({ x, y, r: 30, to: 0, floorExit: true, label: `Voltar à Vila (andar ${world.floor} guardado)` });
  claimAbyssPrizes();
}
// Prêmio exclusivo a cada 10 andares (vale também para quem já passou por eles antes)
const ABYSS_SKINS = { 10: 'abissal', 20: 'estelar', 30: 'coroado', 40: 'cinzento' };
function claimAbyssPrizes() {
  for (let f = 10; f <= S.abyssBest; f += 10) {
    if (S.abyssClaims[f]) continue;
    S.abyssClaims[f] = true;
    addEssence(5);
    const it = makeSetItem(pick(Object.keys(SETS)));
    if (!addToInventory(it)) stashItems([it]);
    S.stats.legendaries++;
    toast(`${ico('trophy')} <b>Prêmio do andar ${f}</b>: ${it.name}, +5 de Essência${ABYSS_SKINS[f] ? ' e um visual novo' : ''}.`, '#c88aff');
    if (ABYSS_SKINS[f]) unlockSkin(ABYSS_SKINS[f]);
  }
}
function viewAbyss() {
  const top = S.abyssCheckpoint, next = Math.floor(S.abyssBest / 10) * 10 + 10, rules = f => rulesText(f) || 'sem regra especial';
  const opts = [...new Set([top, top - 5, top - 10, top - 20, 1])].filter(f => f >= 1);
  return `<h2>${ico('abyss')} Abismo Infinito</h2>
    <p>Recorde: <b>andar ${S.abyssBest}</b> · Essência: <b style="color:#c88aff">${S.essence}</b></p>
    <p class="muted">Cada andar vencido fica guardado. Você pode subir para a vila entre um andar e outro sem perder nada; só os abates do andar atual recomeçam.</p>
    ${opts.map((f, i) => `<div class="shop-item"><div><b>${i ? '' : 'Continuar do '}${i ? 'Andar' : 'andar'} ${f}</b><div class="muted small">${rules(f)}</div></div>
      <button class="btn ${i ? '' : 'primary'}" data-action="abyssGo" data-key="${f}">Descer</button></div>`).join('')}
    <p class="muted small">A cada 5 andares o Abismo ganha uma regra nova. A cada 10, um prêmio que não existe em outro lugar. Próximo prêmio: andar ${next}.</p>`;
}

// ---------- Conjuntos (3 peças: arma, armadura e anel) ----------
const SETS = {
  tempestade: { name: 'Tempestade', color: '#8ad7ff', suffix: 'da Tempestade', b2: '+15% de velocidade de ataque', b3: 'o Golpe Final solta um raio que pula entre os inimigos' },
  sangue:     { name: 'Juramento de Sangue', color: '#ff6a7a', suffix: 'do Juramento', b2: '+6% de roubo de vida', b3: '+35% de dano com menos de 40% da vida' },
  muralha:    { name: 'Muralha de Aurin', color: '#ffd88a', suffix: 'da Muralha', b2: '+20% de vida máxima', b3: 'bloqueia um golpe inteiro a cada 8 segundos' },
};
function makeSetItem(set, slot) {
  const s = slot || pick(['arma', 'armadura', 'anel']);
  let it;
  do { it = makeItem(5, 3); } while (it.slot !== s);
  it.set = set;
  it.name = `${it.name.split(' ')[0]} ${SETS[set].suffix} «${LEGENDARY_POWERS[it.power].name}»`;
  return it;
}
function setCount(id) { let n = 0; for (const it of Object.values(S.equip)) if (it && it.set === id) n++; return n; }
function setInfoHTML(it) {
  if (!it.set) return '';
  const T = SETS[it.set], n = setCount(it.set);
  return `<div class="small" style="color:${T.color}">Conjunto ${T.name} (${n}/3)<br><span class="${n >= 2 ? '' : 'muted'}">2 peças: ${T.b2}</span><br><span class="${n >= 3 ? '' : 'muted'}">3 peças: ${T.b3}</span></div>`;
}

// ---------- Tudo que mexe nos atributos por fora dos itens ----------
function extraStats(st) {
  const r = S.rebirths || 0, aw = s => awakenLevel(S.equip[s]), tea = teaActive();
  st.dmg = Math.round(st.dmg * (1 + 0.08 * r) * (1 + 0.06 * aw('arma')) * (tea === 'forca' ? 1.12 : 1));
  st.maxHp = Math.round(st.maxHp * (1 + 0.08 * r) * (1 + 0.06 * aw('armadura')) * (setCount('muralha') >= 2 ? 1.2 : 1));
  if (setCount('tempestade') >= 2) st.cooldown /= 1.15;
  if (setCount('sangue') >= 2) st.lifesteal += 6;
  st.xpBonus += 10 * r + (tea === 'sorte' ? 25 : 0);
  st.gold += tea === 'sorte' ? 25 : 0;
  if (tea === 'folego') st.regen += Math.max(2, st.maxHp * 0.01);
  if (S.vq.rosa === 3) st.potionHeal += 0.1;
  st.skillCd = 1 - 0.06 * aw('anel');
  return st;
}
const wieldType = () => (S.equip.arma && S.equip.arma.wtype) || 'Espada';
// Chamado a cada golpe do Kael: devolve o multiplicador extra
function hitBonus(e) {
  if (wieldType() === 'Machado' && e.shield > 1) e.shield = Math.max(1, e.shield - P.st.dmg * 1.5);   // machado racha escudos
  return (setCount('sangue') >= 3 && P.hp < P.st.maxHp * 0.4 ? 1.35 : 1) * (elixirOn() ? ELIXIR.dmg : 1);
}
// Chamado uma vez por Golpe Final que acerta alguém
function onFinisherHit(e) {
  if (P.finHit) return;
  P.finHit = true;
  if (wieldType() === 'Espada') for (const id in P.skillCd) P.skillCd[id] = Math.max(0, P.skillCd[id] - 1);
  if (setCount('tempestade') >= 3) chainLightning(e, Math.round(P.st.dmg * 0.9));
}
function wallBlocks() {
  if (setCount('muralha') < 3 || P.wallCd > 0) return false;
  P.wallCd = 8; P.invuln = 0.5;
  addText(P.x, P.y - 34, 'Muralha!', '#ffd88a', 18); burst(P.x, P.y, '#ffd88a', 18, 220, true); Snd.play('shield');
  return true;
}

// ---------- Visuais ----------
const SKINS = {
  abissal:  { name: 'Manto Abissal',      how: 'Andar 10 do Abismo', cape: '#3a1466', torso: '#34205a', hood: '#1e1036', eye: '#e0b0ff', glow: '#b46bff' },
  estelar:  { name: 'Caminhante Estelar', how: 'Andar 20 do Abismo', cape: '#14306a', torso: '#1e3a6a', hood: '#0e1e40', eye: '#bfe8ff', glow: '#6ab8ff', stars: true },
  coroado:  { name: 'Rei do Fundo',       how: 'Andar 30 do Abismo', cape: '#5a1020', torso: '#2a2030', hood: '#1a1420', eye: '#ffd84a', glow: '#ffb04a', crown: true },
  cinzento: { name: 'Senhor das Cinzas',  how: 'Andar 40 do Abismo', cape: '#6a6a72', torso: '#46464e', hood: '#2c2c32', eye: '#ffffff', glow: '#d8d8e8' },
  lanterna: { name: 'Portador da Luz',    how: 'Abrir as 4 portas seladas', cape: '#c89a3a', torso: '#7a5a24', hood: '#5a4018', eye: '#fff4c8', glow: '#ffd84a' },
  dunas:    { name: 'Andarilho das Dunas', how: 'Caçada: Devoradora de Dunas', cape: '#a8834a', torso: '#6a4e2c', hood: '#8a6a3c', eye: '#8af0d0', glow: '#e8c890' },
  sombra:   { name: 'Sombra de Kael',     how: 'Caçada: Sombra de Kael', cape: '#08060c', torso: '#121018', hood: '#050408', eye: '#ff3a5a', glow: '#ff3a5a' },
  carmesim: { name: 'Capa Carmesim',      price: 30000, cape: '#8a1424', torso: '#4a1a22', hood: '#3a0e16', eye: '#ffe0d0', glow: '#ff5a5a' },
  geada:    { name: 'Vento de Geada',     price: 45000, cape: '#a8d0e8', torso: '#4a6a80', hood: '#6a90a8', eye: '#ffffff', glow: '#bfeaff' },
  dourado:  { name: 'Herói de Ouro',      price: 80000, cape: '#d8a52a', torso: '#a87a1a', hood: '#7a5610', eye: '#ffffff', glow: '#ffd84a', crown: true },
};
function unlockSkin(id) {
  if (S.skins[id]) return;
  S.skins[id] = true;
  toast(`${ico('sparkle')} Visual novo: <b>${SKINS[id].name}</b>. Troque em Inventário → Visual.`, SKINS[id].glow);
}
function kaelSkin() { return SKINS[S.skin] || null; }
function drawSkinFX(x, y, bob, sk) {
  if (sk.crown) Poly([x - 8, y - 28 - bob, x - 9, y - 37 - bob, x - 4, y - 32 - bob, x, y - 40 - bob, x + 4, y - 32 - bob, x + 9, y - 37 - bob, x + 8, y - 28 - bob], '#e8b830', 1.2);
  addGlow(x, y - 6, 30, sk.glow, 0.22);
  if (Math.random() < (sk.stars ? 0.3 : 0.1)) particles.push({ x: x + rand(-14, 14), y: y + rand(-10, 14), vx: rand(-8, 8), vy: rand(-40, -14), life: 0.7, max: 0.7, color: sk.glow, size: 2, glow: true });
}
// Retrato do Kael com um visual, para as janelas
const skinPics = {};
function skinPic(id) {
  if (skinPics[id]) return skinPics[id];
  const cv = document.createElement('canvas'); cv.width = 76; cv.height = 84;
  const main = ctx, old = S.skin, nl = lights.length, ng = glows.length, np = particles.length;
  try { ctx = cv.getContext('2d'); ctx.translate(38, 56); ctx.scale(1.5, 1.5); S.skin = id; drawKaelBody(0, 0, 0, 1, 0); } catch (err) { /* sem retrato */ }
  ctx = main; S.skin = old; lights.length = nl; glows.length = ng; particles.length = np;
  return skinPics[id] = cv.toDataURL();
}
function viewSkins() {
  const card = (id, sk) => {
    const has = !id || S.skins[id], on = (S.skin || '') === id;
    return `<div class="beast ${has ? '' : 'unknown'}"><img src="${skinPic(id)}" width="76" height="84" alt="" style="${has ? '' : 'filter:brightness(0.25)'}"><b>${sk.name}</b>
      ${has ? `<button class="btn small-btn ${on ? 'learn' : ''}" data-action="skin" data-key="${id}">${on ? 'Usando' : 'Usar'}</button>` : `<span class="muted small">${sk.how || 'À venda com a Véspera'}</span>`}</div>`;
  };
  return `<h2>${ico('crown')} Visual e companheiro</h2>${petsHTML()}
    <h3>Visual do Kael</h3><p class="muted small">Muda só a aparência.</p>
    <div class="bestiary">${card('', { name: 'Pelo equipamento' })}${Object.keys(SKINS).map(id => card(id, SKINS[id])).join('')}</div>`;
}

// ---------- Véspera, a Mercadora do Abismo ----------
NPC_LINES.vespera = Array(6).fill('Subi do fundo com tudo que os outros perderam. Eu não faço preço para principiantes.');
const VESPERA = { id: 'vespera', name: 'Véspera, a Mercadora do Abismo', x: 470, y: 890, color: '#3a1e5a', hood: '#1a0e2c', action: 'vespera', icon: 'abyss' };
const SET_PRICE = { coins: 20000, essence: 6 }, ESSENCE_PRICE = 12000, FRAG_PRICE = 8000;
const HOME_DECOS = [
  { id: 'estatua',    name: 'Estátua do Herói',    price: 25000 },
  { id: 'cristal',    name: 'Cristal do Fundo',    price: 40000 },
  { id: 'estandarte', name: 'Estandarte de Aurin', price: 15000 },
];
let vesperaTab = 'conjuntos';
function viewVespera() {
  const buy = (label, desc, cost, key, ok, ess = 0) => `<div class="shop-item"><div><b>${label}</b><div class="muted small">${desc}</div></div>
    <button class="btn ${ok ? 'primary' : ''}" data-action="vesperaBuy" data-key="${key}" ${ok ? '' : 'disabled'}>${cost} moedas${ess ? ` + ${ess} ess.` : ''}</button></div>`;
  const room = S.inventory.length < INVENTORY_SIZE;
  let body = '';
  if (vesperaTab === 'conjuntos') {
    const ok = room && S.coins >= SET_PRICE.coins && S.essence >= SET_PRICE.essence;
    body = `<p class="muted small">Cada peça é lendária, tier 5, e custa ${SET_PRICE.coins} moedas e ${SET_PRICE.essence} de essência.${room ? '' : ' <b>Inventário cheio.</b>'}</p>` +
      Object.keys(SETS).map(id => `<div class="shop-item" style="flex-wrap:wrap"><div><b style="color:${SETS[id].color}">${SETS[id].name}</b><div class="muted small">2 peças: ${SETS[id].b2}<br>3 peças: ${SETS[id].b3}</div></div>
        <div class="row" style="margin:0">${['arma', 'armadura', 'anel'].map(s => `<button class="btn small-btn ${ok ? 'learn' : ''}" data-action="vesperaBuy" data-key="set:${id}:${s}" ${ok ? '' : 'disabled'}>${SLOT_NAMES[s]}</button>`).join('')}</div></div>`).join('');
  } else if (vesperaTab === 'visuais') {
    body = Object.keys(SKINS).filter(id => SKINS[id].price).map(id => S.skins[id] ? `<div class="shop-item"><b>${ico('check')} ${SKINS[id].name}</b><span class="muted small">Já é seu</span></div>`
      : buy(`<img src="${skinPic(id)}" width="38" height="42" alt="" style="vertical-align:middle"> ${SKINS[id].name}`, 'Visual do Kael', SKINS[id].price, `skin:${id}`, S.coins >= SKINS[id].price)).join('');
  } else if (vesperaTab === 'casa') {
    body = '<p class="muted small">Enfeites para a casa do Kael.</p>' + HOME_DECOS.map(d => S.house.deco[d.id] ? `<div class="shop-item"><b>${ico('check')} ${d.name}</b><span class="muted small">Está na sua casa</span></div>`
      : buy(d.name, 'Aparece dentro da sua casa', d.price, `deco:${d.id}`, S.coins >= d.price)).join('');
  } else {
    body = buy(`${ico('abyss')} 1 Essência do Abismo`, 'Para o Brom e para as peças de conjunto', ESSENCE_PRICE, 'ess', S.coins >= ESSENCE_PRICE)
      + buy(`${ico('scroll')} 5 Fragmentos de Técnica`, 'Para aprender e melhorar habilidades', FRAG_PRICE, 'frag', S.coins >= FRAG_PRICE);
  }
  const tabs = [['conjuntos', 'Conjuntos'], ['visuais', 'Visuais'], ['casa', 'Casa'], ['trocas', 'Trocas']];
  return `<h2>${ico('abyss')} Véspera</h2>${Game.talkLine ? `<p class="npc-talk">“${Game.talkLine}”</p>` : ''}
    <p>Moedas: <b class="gold">${S.coins}</b> · Essência: <b style="color:#c88aff">${S.essence}</b></p>
    <div class="tabs">${tabs.map(([id, n]) => `<button class="tab ${vesperaTab === id ? 'on' : ''}" data-action="vesperaTab" data-key="${id}">${n}</button>`).join('')}</div>${body}`;
}
function vesperaBuy(key) {
  const [kind, id, slot] = key.split(':');
  const take = (coins, ess = 0) => { if (S.coins < coins || S.essence < ess) return false; S.coins -= coins; S.essence -= ess; return true; };
  if (kind === 'set') {
    if (S.inventory.length >= INVENTORY_SIZE || !take(SET_PRICE.coins, SET_PRICE.essence)) return;
    const it = makeSetItem(id, slot);
    addToInventory(it); S.stats.legendaries++;
    saveGame(); Snd.play('buy'); Game.chestFrom = 'vespera'; openChest(it);
    return;
  }
  if (kind === 'skin' && !S.skins[id] && take(SKINS[id].price)) unlockSkin(id);
  else if (kind === 'deco' && !S.house.deco[id] && take(HOME_DECOS.find(d => d.id === id).price)) { S.house.deco[id] = true; toast('Vai estar te esperando em casa.', '#ffd84a'); }
  else if (kind === 'ess' && take(ESSENCE_PRICE)) addEssence(1);
  else if (kind === 'frag' && take(FRAG_PRICE)) S.fragments += 5;
  else return;
  Snd.play('buy'); saveGame(); renderPanel();
}
Object.assign(PROPS, {
  decoEstatua(o) {
    const { x, y } = o;
    shadow(x, y + 6, 24, 7); R(x - 20, y - 12, 40, 18, 2, '#5a5262', 2);
    ctx.save(); ctx.translate(x, y - 26); ctx.scale(1.15, 1.15);
    Poly([-10, 12, -7, -12, 7, -12, 10, 12], '#c89a3a', 1.6); C(0, -19, 8, '#d8aa4a', 1.6); line(9, -8, 17, -34, '#e8c870', 4); ctx.restore();
    addGlow(x, y - 34, 40, '#ffd84a', 0.25);
  },
  decoCristal(o) {
    const { x, y } = o, b = Math.sin(Game.time * 1.6) * 4;
    shadow(x, y + 6, 20, 6); R(x - 16, y - 6, 32, 12, 2, '#2a2238', 2);
    Poly([x - 11, y - 34 + b, x, y - 66 + b, x + 11, y - 34 + b, x, y - 14 + b], '#7a3ac8', 1.8); Poly([x - 4, y - 36 + b, x, y - 58 + b, x + 3, y - 36 + b, x, y - 22 + b], '#d8a8ff', 0.5);
    addGlow(x, y - 38 + b, 60, '#b46bff', 0.45); addLight(x, y - 36, 170, 0.8);
  },
  decoEstandarte(o) {
    const { x, y } = o, sw = Math.sin(Game.time * 1.4) * 2;
    shadow(x, y + 4, 12, 4); line(x, y + 4, x, y - 92, '#5a3a22', 5); line(x - 22, y - 86, x + 22, y - 86, '#5a3a22', 4);
    Poly([x - 19, y - 84, x + 19, y - 84, x + 19 + sw, y - 30, x + sw, y - 18, x - 19 + sw, y - 30], '#7a1626', 1.8); drawIco('flame', x + sw * 0.5, y - 56, 24, '#ffd84a');
  },
});

// ---------- Golpes novos dos chefes (Pesadelo e Abismo a partir do andar 20) ----------
const BOSS_EXTRA = { reiSlime: 'pocas', golemAnciao: 'chuva', escorpiaoRei: 'parede', lordeSombrio: 'cruz' };
function extraAttacks(b) { return S.nightmare && !world.Z.endless || world.Z.endless && world.floor >= 20 ? [BOSS_EXTRA[b.type], BOSS_EXTRA[b.type]] : []; }
// Um risco no chão que fere quem estiver em cima quando o aviso acaba
function lineStrike(x1, y1, x2, y2, w, t, dmg, color) {
  world.telegraphs.push({ kind: 'line', x1, y1, x2, y2, w, t, max: t });
  world.strikes.push({ x1, y1, x2, y2, w, t, dmg, color });
}
function starStrike(x, y, n, off, len, w, t, dmg, color) {
  for (let i = 0; i < n; i++) { const a = off + i / n * Math.PI; lineStrike(x - Math.cos(a) * len, y - Math.sin(a) * len, x + Math.cos(a) * len, y + Math.sin(a) * len, w, t, dmg, color); }
}
function updateStrikes(dt) {
  for (let i = world.strikes.length - 1; i >= 0; i--) {
    const s = world.strikes[i];
    s.t -= dt;
    if (s.t > 0) continue;
    world.strikes.splice(i, 1);
    if (segDist(P.x, P.y, s.x1, s.y1, s.x2, s.y2) < s.w / 2 + P.r * 0.6) hurtPlayer(s.dmg, { x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2 });
    for (let k = 0; k <= 14; k++) burst(s.x1 + (s.x2 - s.x1) * k / 14, s.y1 + (s.y2 - s.y1) * k / 14, s.color, 3, 130, true);
    shake(0.15, 5); Snd.play('slam');
  }
}
const EXTRA_ATK = {
  // Rei Slime: poças de ácido que ficam no chão
  pocas: { windup: 0.6, go(b) { for (let i = 0; i < 7; i++) { const x = clamp(i ? P.x + rand(-260, 260) : P.x, 40, world.w - 40), y = clamp(i ? P.y + rand(-200, 200) : P.y, 40, world.h - 40); dropBomb(x, y, 60, 0.9, b.dmg * 0.6, '#7adf3a'); world.hazards.push({ x, y, r: 62, t: 7, max: 7, dmg: b.dmg * 0.3 }); } } },
  // Golem: chuva de pedras, uma onda depois da outra
  chuva: { windup: 0.7, go(b) { for (let i = 0; i < 14; i++) dropBomb(i % 4 ? P.x + rand(-280, 280) : P.x + rand(-40, 40), i % 4 ? P.y + rand(-220, 220) : P.y + rand(-40, 40), 58, 0.8 + i * 0.13, b.dmg * 0.7, '#6a6070'); } },
  // Escorpião: paredão de areia com uma brecha
  parede: { windup: 0.5, go(b) {
    const s = P.x > b.x ? -1 : 1, x = clamp(P.x + s * 430, 20, world.w - 20), gap = randi(3, 11);
    for (let w = 0; w < 2; w++) for (let i = 0; i < 15; i++) { const g = w ? (gap + 5) % 15 : gap; if (Math.abs(i - g) <= 1) continue; world.projectiles.push({ x: x + s * w * 190, y: P.y - 350 + i * 50, vx: -s * 250, vy: 0, r: 9, dmg: b.dmg * 0.7, color: '#ffb04a', life: 5 }); }
  } },
  // Lorde: cruzes de luz negra que giram
  cruz: { windup: 0.4, go(b) { for (let k = 0; k < 3; k++) starStrike(P.x, P.y, 3, k * 0.35, 520, 44, 0.85 + k * 0.6, b.dmg * 0.8, '#c83aff'); } },
};

// ---------- Renascer ----------
const REBIRTH_LEVEL = 30;
const rebirthMult = () => { const r = S.rebirths || 0; return { hp: 1 + 0.4 * r, dmg: 1 + 0.2 * r, reward: 1 + 0.25 * r }; };
let rebirthArmed = false;
function vaultCount() { return S.vault ? S.vault.items.length : 0; }
function rebirthHTML() {
  if (S.vault) {
    if (!S.finished) return `<div class="shop-item"><div><b>${ico('chest')} Cofre do Gael</b><div class="muted small">${vaultCount()} itens e ${S.vault.coins} moedas da vida passada. Voltam para você quando o Lorde Sombrio cair de novo.</div></div></div>`;
    return `<div class="shop-item"><div><b>${ico('chest')} Cofre do Gael</b><div class="muted small">${vaultCount()} itens, ${S.vault.coins} moedas e ${S.vault.ore} de minério da vida passada.</div></div>
      <button class="btn primary" data-action="vaultTake">Pegar o que couber</button></div>`;
  }
  if (!S.finished) return '';
  const ok = S.level >= REBIRTH_LEVEL;
  return `<div class="shop-item nightmare"><div><b>${ico('sparkle')} Renascer${S.rebirths ? ` (já renasceu ${S.rebirths}x)` : ''}</b>
      <div class="muted small">Você volta ao nível 1 e a jornada recomeça, com inimigos 40% mais resistentes. Em troca, ganha para sempre <b>+8% de dano, +8% de vida e +10% de XP</b>.<br>
      Itens, moedas e minério ficam no cofre do Gael até você zerar de novo. Casa, visuais, companheiros, conquistas, sementes e o andar do Abismo continuam com você.</div></div>
      <button class="btn ${rebirthArmed ? 'danger' : ''}" data-action="rebirth" ${ok && world.id === 0 ? '' : 'disabled'}>${!ok ? `Nível ${REBIRTH_LEVEL}` : rebirthArmed ? 'Clique de novo: não dá para desfazer' : 'Renascer'}</button></div>`;
}
function doRebirth() {
  if (!S.finished || S.level < REBIRTH_LEVEL || S.vault || world.id !== 0) return;
  rescueLeftovers();
  const items = [...Object.values(S.equip).filter(i => i && !i.wooden), ...S.inventory, ...S.stash, ...S.house.chest];
  S.vault = { items, coins: S.coins, ore: S.ore, gems: S.gems };
  respecTalents();
  const fresh = newSave();
  for (const k of ['level', 'xp', 'points', 'str', 'vit', 'agi', 'coins', 'ore', 'gems', 'inventory', 'stash', 'equip', 'unlocked', 'bosses', 'quests', 'questsDone', 'zoneKills', 'finished', 'nightmare', 'fires', 'lastFire', 'lairs', 'hunt', 'tea', 'restedUntil']) S[k] = fresh[k];
  S.house.chest = [];
  S.potions = 3;
  S.rebirths = (S.rebirths || 0) + 1;
  S.talentPoints = Object.keys(S.achievements).length + S.rebirths;
  // Os baús das zonas voltam; sementes, chaves e portas continuam achadas
  for (const k in S.places) if (/^\d:.*:bau$/.test(k)) delete S.places[k];
  Game.abyssStart = null; P.skillCd = {}; P.buff = null; P.furyT = 0; P.clone = null; P.lantern = null;
  closePanel();
  world = null;
  recalcPlayer(); P.hp = P.st.maxHp;
  changeZone(0);
  showBanner('Kael renasceu', `${S.rebirths}ª vida · +${8 * S.rebirths}% de dano e vida, +${10 * S.rebirths}% de XP`);
  Snd.play('levelup'); burst(P.x, P.y, '#ffd84a', 60, 360, true);
  saveGame();
}
function takeVault() {
  const v = S.vault;
  if (!v || !S.finished) return;
  S.coins += v.coins; S.ore += v.ore; v.coins = v.ore = 0;
  for (const g in v.gems) S.gems[g] = (S.gems[g] || 0) + v.gems[g];
  v.gems = {};
  while (v.items.length && S.inventory.length < INVENTORY_SIZE) S.inventory.push(v.items.shift());
  if (v.items.length) toast(`Inventário cheio. Ainda há ${v.items.length} itens no cofre.`, '#ffd84a'); else S.vault = null;
  Snd.play('chestOpen'); saveGame();
}

// ---------- Botões das janelas novas ----------
function extraAction(action, t) {
  const key = t.dataset.key;
  switch (action) {
    case 'upgrade': upgradeItem(key); break;
    case 'abyssGo': Game.abyssStart = +key; closePanel(); Snd.play('portal'); goToZone(5, 0); return true;
    case 'vesperaTab': vesperaTab = key; Snd.play('ui'); break;
    case 'vesperaBuy': vesperaBuy(key); return true;
    case 'skin': S.skin = key; saveGame(); Snd.play('pickup'); break;
    case 'pet': S.pet = key; resetPet(); saveGame(); Snd.play('pickup'); break;
    case 'rebirth': if (!rebirthArmed) { rebirthArmed = true; break; } rebirthArmed = false; doRebirth(); return true;
    case 'vaultTake': takeVault(); break;
    case 'slotSkill': toggleSkillSlot(key); break;
    case 'huntTake': takeHunt(key); break;
    case 'huntDrop': S.hunt = null; saveGame(); break;
    case 'villager': villagerAction(key); break;
    default: return false;
  }
  renderPanel();
  return true;
}
