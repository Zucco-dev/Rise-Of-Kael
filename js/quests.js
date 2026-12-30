/* =========================================================
   RISE OF KAEL — quests.js
   Missões extras (relíquias, caçada, escolta, defesa),
   desafios diário e semanal, e a 2ª fase dos chefes
   ========================================================= */

// ---------- Missões extras (não travam o avanço) ----------
const NAMED = {
  1: { id: 'garraNegra', base: 'lobo',      name: 'Garra-Negra',      title: 'o Lobo Alfa' },
  2: { id: 'velhaAsa',   base: 'morcego',   name: 'Velha Asa',        title: 'a Rainha da Colônia' },
  3: { id: 'ferraoCinza', base: 'escorpiao', name: 'Ferrão de Cinza', title: 'o Caçador de Dunas' },
  4: { id: 'sirVazio',   base: 'cavaleiro', name: 'Sir Vazio',        title: 'o Juramento Quebrado' },
};
const ESCORTS = {
  1: { id: 'lia',    name: 'Lia, a coletora',   color: '#5a7a3a', hood: '#2e4220' },
  2: { id: 'tobias', name: 'Tobias, o mineiro', color: '#5a5048', hood: '#33302c' },
  3: { id: 'nara',   name: 'Nara, a viajante',  color: '#8a6a3a', hood: '#5a3a1a' },
  4: { id: 'celso',  name: 'Irmão Celso',       color: '#4a4a6a', hood: '#2a2a40' },
};
const SIDE_QUESTS = [];
for (let z = 1; z <= 4; z++) {
  const zn = ZONES[z].name, k = z;
  SIDE_QUESTS.push(
    { id: `sr${z}`, zone: z, type: 'relic',  count: 3, text: `Ache 3 relíquias perdidas`, reward: { fragments: 1 + (k >> 1), ore: 6 * k, xp: 120 * k * k } },
    { id: `sh${z}`, zone: z, type: 'hunt',   count: 1, text: `Cace ${NAMED[z].name}, ${NAMED[z].title}`, reward: { fragments: 2, ore: 10 * k, xp: 200 * k * k } },
    { id: `se${z}`, zone: z, type: 'escort', count: 1, text: `Leve ${ESCORTS[z].name} de volta ao portal`, reward: { fragments: 2, coins: 120 * k, xp: 150 * k * k } },
    { id: `sd${z}`, zone: z, type: 'defend', count: 1, text: `Proteja o santuário por 40s`, reward: { fragments: 2, ore: 8 * k, xp: 180 * k * k } },
  );
}
const DEFEND_TIME = 40;

function activeSideQuests() { return SIDE_QUESTS.filter(q => q.zone <= S.unlocked && !S.questsDone[q.id]); }
function sideQuestHere(type) {
  if (!world || world.Z.safe || world.Z.endless) return null;
  return activeSideQuests().find(q => q.zone === world.id && q.type === type) || null;
}
function sideRewardText(r) {
  return [r.fragments && `${r.fragments} fragmentos`, r.ore && `${r.ore} minério`, r.coins && `${r.coins} moedas`, r.xp && `${r.xp} XP`].filter(Boolean).join(', ');
}
function progressSide(q, n = 1) {
  S.quests[q.id] = Math.min(q.count, (S.quests[q.id] || 0) + n);
  if (S.quests[q.id] < q.count) return;
  S.questsDone[q.id] = true;
  const r = q.reward;
  if (r.fragments) S.fragments += r.fragments;
  if (r.ore) S.ore += r.ore;
  if (r.coins) S.coins += r.coins;
  Snd.play('quest');
  toast(`${ico('quill')} Missão extra concluída: ${q.text}<br><small>Recompensa: ${sideRewardText(r)}</small>`, '#7fe07f');
  if (r.xp) gainXP(r.xp);
  challengeEvent('side');
  saveGame();
}

// Monta os objetos das missões extras quando se entra numa zona
function freeSpot(minFromPortal = 400, r = 24) {
  for (let i = 0; i < 200; i++) {
    const x = rand(120, world.w - 120), y = rand(140, world.h - 100);
    if (Math.hypot(x - 90, y - world.h / 2) < minFromPortal || blockedAt(x, y, r) || openBlocked(x, y)) continue;
    return { x, y };
  }
  return { x: world.w / 2, y: world.h / 2 };
}
function setupSide() {
  world.side = { relics: [], escort: null, shrine: null, huntT: rand(15, 30), huntDone: false };
  if (world.id === 0) { setupVillagers(); return; }
  const rq = sideQuestHere('relic');
  if (rq) {
    const left = rq.count - (S.quests[rq.id] || 0);
    for (let i = 0; i < left; i++) {
      let p, tries = 0;
      do { p = freeSpot(500); tries++; } while (tries < 30 && world.side.relics.some(o => Math.hypot(o.x - p.x, o.y - p.y) < 500));
      world.side.relics.push({ ...p, t: rand(0, 6) });
    }
  }
  const eq = sideQuestHere('escort');
  if (eq) {
    const E = ESCORTS[world.id];
    let p; for (let i = 0; i < 40; i++) { p = freeSpot(1200); if (p.x > world.w * 0.6) break; }
    world.side.escort = { ...E, x: p.x, y: p.y, sx: p.x, sy: p.y, hp: 100, following: false, hurtT: 0, villager: true, icon: '' };
  }
  const dq = sideQuestHere('defend');
  if (dq) { const p = freeSpot(700, 40); world.side.shrine = { x: p.x, y: p.y, hp: 100, state: 'idle', t: 0, spawnT: 0, cool: 0 }; }
}

function updateSide(dt) {
  const sd = world.side;
  if (!sd) return;
  if (world.id === 0) { updateVillagers(dt); return; }
  if (world.Z.safe) return;
  // Relíquias: basta encostar
  const rq = sideQuestHere('relic');
  for (let i = sd.relics.length - 1; i >= 0; i--) {
    const r = sd.relics[i]; r.t += dt;
    if (rq && Math.hypot(P.x - r.x, P.y - r.y) < 34) {
      sd.relics.splice(i, 1);
      burst(r.x, r.y, '#8ad7ff', 24, 200, true);
      Snd.play('relic');
      addText(r.x, r.y - 30, 'Relíquia!', '#8ad7ff', 18);
      progressSide(rq);
    }
  }
  // Caçada: o inimigo com nome aparece uma vez por visita
  const hq = sideQuestHere('hunt');
  if (hq && !sd.huntDone && !world.boss) {
    sd.huntT -= dt;
    if (sd.huntT <= 0) {
      const pt = findSpawnPoint(false);
      if (pt) {
        const N = NAMED[world.id];
        const e = makeEnemy(N.base, pt.x, pt.y, true);
        e.named = N; e.hp = e.maxHp = e.maxHp * 2.4; e.dmg *= 1.15; e.reward *= 4; e.r *= 1.15;
        world.enemies.push(e);
        sd.huntDone = true;
        toast(`${ico('skull')} <b>${N.name}, ${N.title}</b> está rondando a área!`, '#ff9a5a');
        Snd.play('roar');
      } else sd.huntT = 3;
    }
  }
  // Escolta
  const es = sd.escort;
  if (es) {
    es.hurtT -= dt;
    const dP = Math.hypot(P.x - es.x, P.y - es.y);
    if (!es.following && dP < 90) {
      es.following = true;
      toast(`${ico('flag')} <b>${es.name}</b>: "Graças aos guardiões! Me leve até o portal, por favor."`, '#ffd84a');
      Snd.play('ui');
    }
    if (es.following) {
      if (dP > 55) {
        const sp = Math.min(P.st.speed * 0.95, 190) * dt, nx = es.x + (P.x - es.x) / dP * sp, ny = es.y + (P.y - es.y) / dP * sp;
        if (!blockedAt(nx, ny, 10)) { es.x = nx; es.y = ny; }
        else if (!blockedAt(nx, es.y, 10)) es.x = nx;
        else if (!blockedAt(es.x, ny, 10)) es.y = ny;
        else if (dP > 260) { es.x = P.x - (P.x - es.x) / dP * 50; es.y = P.y - (P.y - es.y) / dP * 50; }
        es.walkT = (es.walkT || 0) + dt;
      }
      for (const e of world.enemies) {
        if (e.hp > 0 && e.D.ai !== 'thief' && Math.hypot(e.x - es.x, e.y - es.y) < e.r + 16) {
          es.hp -= e.dmg * 0.05 * dt * 10 / (1 + world.id * 0.6);
          if (es.hurtT <= 0) { es.hurtT = 0.5; burst(es.x, es.y - 10, '#a01a2a', 6, 120); Snd.play('hurt'); }
        }
      }
      if (es.hp <= 0) {
        toast(`${es.name} desmaiou e voltou para onde estava. Vá buscar de novo.`, '#ff8a8a');
        es.hp = 100; es.following = false; es.x = es.sx; es.y = es.sy;
      }
      if (Math.hypot(es.x - 90, es.y - world.h / 2) < 110) {
        burst(es.x, es.y, '#ffd84a', 30, 220, true);
        Snd.play('rescue');
        S.rescued = S.rescued || {}; S.rescued[es.id] = true;
        toast(`${es.name} chegou em segurança e vai esperar por você na vila.`, '#7fe07f');
        sd.escort = null;
        const eq = sideQuestHere('escort');
        if (eq) progressSide(eq);
      }
    }
  }
  // Defesa do santuário
  const sh = sd.shrine, dq = sideQuestHere('defend');
  if (sh && dq) {
    sh.cool -= dt;
    if (sh.state === 'idle' && sh.cool <= 0 && Math.hypot(P.x - sh.x, P.y - sh.y) < 90) {
      sh.state = 'active'; sh.t = DEFEND_TIME; sh.hp = 100; sh.spawnT = 0;
      showBanner('Proteja o santuário!', `Aguente ${DEFEND_TIME} segundos · não deixe os inimigos encostarem nele`);
      Snd.play('roar');
    }
    if (sh.state === 'active') {
      sh.t -= dt; sh.spawnT -= dt;
      if (sh.spawnT <= 0 && (world.Z.open ? world.enemies.filter(e => e.toShrine).length : world.enemies.length) < world.Z.maxEnemies + 8) {
        sh.spawnT = 1.4;
        const a = rand(0, TAU), x = clamp(sh.x + Math.cos(a) * 380, 60, world.w - 60), y = clamp(sh.y + Math.sin(a) * 300, 60, world.h - 60);
        if (!blockedAt(x, y, 18)) { const e = makeEnemy(pick(world.Z.enemies), x, y, Math.random() < 0.08); e.toShrine = sh; world.enemies.push(e); }
      }
      for (const e of world.enemies) {
        if (e.hp <= 0) continue;
        // Os inimigos da onda vão para o santuário enquanto o Kael está longe
        if (e.toShrine && Math.hypot(P.x - e.x, P.y - e.y) > 160) {
          const d = Math.hypot(sh.x - e.x, sh.y - e.y);
          if (d > 30) { e.x += (sh.x - e.x) / d * e.speed * 0.5 * dt; e.y += (sh.y - e.y) / d * e.speed * 0.5 * dt; }
        }
        if (Math.hypot(e.x - sh.x, e.y - sh.y) < e.r + 26) sh.hp -= (e.elite ? 7 : 3.5) * dt;
      }
      if (sh.hp <= 0) {
        sh.state = 'idle'; sh.cool = 6;
        for (const e of world.enemies) e.toShrine = null;
        showBanner('O santuário apagou...', 'Volte até ele para tentar de novo');
        Snd.play('hurt');
      } else if (sh.t <= 0) {
        sh.state = 'done';
        for (const e of world.enemies) e.toShrine = null;
        burst(sh.x, sh.y - 20, '#8ad7ff', 50, 300, true);
        showBanner('Santuário protegido!', 'A luz voltou a queimar');
        sd.shrine = null;
        progressSide(dq);
      }
    }
  }
}

function onKillExtra(e) {
  if (e.hunt) { huntKilled(e); return; }
  if (e.named) {
    const q = SIDE_QUESTS.find(x => x.type === 'hunt' && x.zone === world.id);
    dropItem(e.x, e.y, makeItem(world.itemTier, 2));
    dropFragments(e.x, e.y, 1);
    showBanner(`${e.named.name} caiu!`, 'A caçada terminou');
    if (q && !S.questsDone[q.id]) progressSide(q);
  }
}

// Desenho dos objetos das missões extras (entram na ordenação por Y)
function sideDrawables(list) {
  const sd = world.side;
  if (!sd) return;
  for (const r of sd.relics) list.push({ y: r.y, f: () => drawRelic(r) });
  if (sd.escort) list.push({ y: sd.escort.y, f: () => drawEscort(sd.escort) });
  if (sd.shrine) list.push({ y: sd.shrine.y, f: () => drawSideShrine(sd.shrine) });
  if (sd.villagers) for (const v of sd.villagers) list.push({ y: v.y, f: () => drawVillager(v) });
}
function drawRelic(r) {
  const fl = Math.sin(r.t * 3) * 4;
  shadow(r.x, r.y + 8, 12, 4);
  ctx.save(); ctx.translate(r.x, r.y - 14 + fl);
  Poly([0, -14, 9, -2, 5, 12, -5, 12, -9, -2], '#3a5a7a', 1.5);
  Poly([0, -10, 5, -2, 2, 8, -2, 8, -5, -2], '#8ad7ff', 1);
  ctx.restore();
  addGlow(r.x, r.y - 14 + fl, 36, '#8ad7ff', 0.55);
  addLight(r.x, r.y, 140, 0.8);
  if (Math.random() < 0.08) particles.push({ x: r.x + rand(-8, 8), y: r.y - 10, vx: 0, vy: -30, life: 0.8, max: 0.8, color: '#bfeaff', size: 2, glow: true });
}
function drawEscort(es) {
  const moving = es.following && Math.hypot(P.x - es.x, P.y - es.y) > 55;
  drawNPC({ ...es, y: es.y + (moving ? -Math.abs(Math.sin((es.walkT || 0) * 12)) * 2 : 0) });
  // Vida da escoltada
  const bw = 40, bx = es.x - bw / 2, by = es.y - 44;
  ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
  ctx.fillStyle = es.hp > 40 ? '#5ad07a' : '#e0a040'; ctx.fillRect(bx, by, bw * es.hp / 100, 4);
  if (!es.following) outlinedText('Socorro!', es.x, by - 8 + Math.sin(Game.time * 5) * 2, '#ffd84a', 13);
}
function drawSideShrine(sh) {
  const on = sh.state === 'active';
  shadow(sh.x, sh.y + 8, 30, 8);
  R(sh.x - 22, sh.y - 6, 44, 14, 3, '#4a4458', 1.5);
  R(sh.x - 12, sh.y - 46, 24, 42, 4, '#5a546a', 1.5);
  Poly([sh.x - 16, sh.y - 46, sh.x, sh.y - 62, sh.x + 16, sh.y - 46], '#6a6480', 1.5);
  const k = on ? sh.hp / 100 : 0.35;
  C(sh.x, sh.y - 30, 7, on ? '#bfeaff' : '#4a6a8a', 1);
  addGlow(sh.x, sh.y - 30, 30 + k * 40, '#8ad7ff', 0.3 + k * 0.4);
  addLight(sh.x, sh.y - 20, 120 + k * 160, 0.9);
  if (on) {
    const bw = 60, bx = sh.x - bw / 2, by = sh.y - 78;
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = '#8ad7ff'; ctx.fillRect(bx, by, bw * Math.max(0, sh.hp) / 100, 5);
    outlinedText(`${Math.ceil(sh.t)}s`, sh.x, by - 6, '#bfeaff', 14);
  } else outlinedText('Santuário', sh.x, sh.y + 26, '#8ad7ff', 12);
}
function drawSideHUD() {
  const sd = world.side;
  if (!sd || world.Z.safe) return;
  if (sd.escort) drawEdgeArrow(sd.escort.following ? 90 : sd.escort.x, sd.escort.following ? world.h / 2 : sd.escort.y, '#ffd84a', '', 'flag');
  if (sd.shrine) drawEdgeArrow(sd.shrine.x, sd.shrine.y, '#8ad7ff', '', 'shrine');
  if (sd.relics.length) {
    const r = sd.relics.reduce((a, b) => Math.hypot(P.x - a.x, P.y - a.y) < Math.hypot(P.x - b.x, P.y - b.y) ? a : b);
    drawEdgeArrow(r.x, r.y, '#8ad7ff', '', 'sparkle');
  }
  drawHuntHUD();
  const named = world.enemies.find(e => e.named && e.hp > 0);
  if (named) drawEdgeArrow(named.x, named.y, '#ff9a5a', named.named.name, 'skull');
}

// ---------- Desafios diário e semanal ----------
const CHALLENGE_TYPES = {
  kill:  { text: n => `Derrote ${n} inimigos`,           daily: 80,  weekly: 600 },
  elite: { text: n => `Derrote ${n} inimigos Elite`,     daily: 5,   weekly: 30 },
  coins: { text: n => `Junte ${n} moedas`,               daily: 250, weekly: 2500, scale: true },
  boss:  { text: n => n > 1 ? `Derrote ${n} chefes` : 'Derrote um chefe', daily: 1, weekly: 6 },
  forge: { text: n => `Use a forja do Brom ${n} vezes`,  daily: 2,   weekly: 10 },
  side:  { text: n => `Conclua ${n} missões extras`,      daily: 1,   weekly: 4 },
};
function dayKey(d = new Date()) { return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function weekKey(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));   // segunda-feira
  return 'w' + dayKey(m);
}
// Sorteio com semente (o mesmo dia sempre dá os mesmos desafios)
function seededPick(seed, list, n) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const arr = list.slice();
  for (let i = arr.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 13), 1274126177); const j = Math.abs(h) % (i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; }
  return arr.slice(0, n);
}
function ensureChallenges() {
  const c = S.challenges || (S.challenges = {});
  const tierMult = Math.max(1, S.unlocked);
  const make = (kind, key) => seededPick(key, Object.keys(CHALLENGE_TYPES).filter(id => id !== 'side' || S.unlocked >= 1), 3).map(id => {
    const T = CHALLENGE_TYPES[id];
    const need = Math.round(T[kind] * (T.scale ? tierMult : 1));
    return { id, need, prog: 0, done: false };
  });
  if (c.day !== dayKey()) { c.day = dayKey(); c.daily = make('daily', c.day); }
  if (c.week !== weekKey()) { c.week = weekKey(); c.weekly = make('weekly', c.week); }
}
function challengeEvent(type, amount = 1) {
  if (!S.challenges) return;
  ensureChallenges();
  for (const [list, weekly] of [[S.challenges.daily, false], [S.challenges.weekly, true]]) {
    for (const ch of list) {
      if (ch.done || ch.id !== type) continue;
      ch.prog = Math.min(ch.need, ch.prog + amount);
      if (ch.prog >= ch.need) {
        ch.done = true;
        const tier = Math.max(1, S.unlocked);
        const frag = weekly ? 6 : 2, ore = (weekly ? 20 : 5) * tier;
        S.fragments += frag; S.ore += ore;
        let extra = '';
        if (weekly) { const g = pick(Object.keys(GEMS)); addGem(g); extra = `, 1 ${GEMS[g].name}`; }
        Snd.play('quest');
        toast(`${ico('trophy')} Desafio ${weekly ? 'semanal' : 'do dia'} concluído: ${CHALLENGE_TYPES[ch.id].text(ch.need)}<br><small>+${frag} fragmentos, +${ore} minério${extra}</small>`, '#ffd84a');
      }
    }
  }
}
function challengesHTML() {
  ensureChallenges();
  const msLeft = () => { const d = new Date(); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); return Math.ceil((t - d) / 3600000); };
  const row = ch => `<div class="challenge ${ch.done ? 'done' : ''}"><div><b>${ch.done ? ico('check') + ' ' : ''}${CHALLENGE_TYPES[ch.id].text(ch.need)}</b>
      <div class="qbar"><div style="width:${ch.prog / ch.need * 100}%"></div></div></div><span class="muted small">${ch.prog}/${ch.need}</span></div>`;
  return `<h3>${ico('clock')} Desafios do dia <small class="muted">renova em ${msLeft()}h · 2 fragmentos cada</small></h3>${S.challenges.daily.map(row).join('')}
    <h3>${ico('trophy')} Desafios da semana <small class="muted">renova na segunda · 6 fragmentos + gema cada</small></h3>${S.challenges.weekly.map(row).join('')}`;
}
function viewChallenges() { return `<h2>${ico('trophy')} Desafios</h2>${challengesHTML()}`; }
function sideQuestsHTML() {
  const list = activeSideQuests();
  const done = SIDE_QUESTS.filter(q => S.questsDone[q.id]).length;
  if (!list.length && !done) return '';
  return `<h3>${ico('map')} Missões extras <small class="muted">${done}/${SIDE_QUESTS.length} · não travam o avanço</small></h3>
    ${list.map(q => `<div class="quest"><div><b>${q.text}</b> <span class="muted small">(${ZONES[q.zone].name})</span></div>
      ${q.count > 1 ? `<div class="qbar"><div style="width:${(S.quests[q.id] || 0) / q.count * 100}%"></div></div>` : ''}
      <div class="muted small">${q.count > 1 ? `${S.quests[q.id] || 0}/${q.count} · ` : ''}Recompensa: ${sideRewardText(q.reward)}</div></div>`).join('')}`;
}

// ---------- 2ª fase dos chefes: o cenário reage ----------
const PHASE_FX = {
  floresta: { tint: 'rgba(40,70,20,0.16)', debris: '#3a5a22', text: 'As árvores apodrecem e galhos despencam!', part: '#5a7a2a' },
  caverna:  { tint: 'rgba(60,50,40,0.18)', debris: '#6a6070', text: 'O teto da caverna está desabando!', part: '#8a8090' },
  deserto:  { tint: 'rgba(120,60,10,0.18)', debris: '#c08a4a', text: 'Uma tempestade de cinzas se levanta!', part: '#d8a860' },
  castelo:  { tint: 'rgba(90,0,20,0.2)',   debris: '#5a5060', text: 'O castelo treme e as pedras caem!', part: '#ff5a3a' },
  abismo:   { tint: 'rgba(60,0,90,0.2)',   debris: '#7a3aaa', text: 'O Abismo se contorce!', part: '#b46bff' },
};
function bossPhase2(b) {
  const fx = PHASE_FX[zoneTheme(world.Z)] || PHASE_FX.castelo;
  world.phase2 = { t: 0, debrisT: 2, fx };
  showBanner(`${b.D.name}: segunda fase!`, fx.text);
  if (BOSS_LINES[b.type] && !world.Z.endless) bossSay(b.D.name, BOSS_LINES[b.type].phase, 1);
  Snd.play('rumble');
  // Chama reforços
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4, x = clamp(b.x + Math.cos(a) * 140, 60, world.w - 60), y = clamp(b.y + Math.sin(a) * 120, 60, world.h - 60);
    if (!blockedAt(x, y, 18)) world.enemies.push(makeEnemy(pick(world.Z.enemies), x, y, false));
  }
  shake(0.8, 12);
}
function updatePhase2(dt) {
  const ph = world.phase2;
  if (!ph) return;
  if (!world.boss) { world.phase2 = null; return; }
  ph.t += dt; ph.debrisT -= dt;
  if (ph.debrisT <= 0) {
    ph.debrisT = rand(1.3, 2.2);
    const n = randi(2, 3);
    for (let i = 0; i < n; i++) {
      const x = clamp(P.x + rand(-220, 220), 40, world.w - 40), y = clamp(P.y + rand(-170, 170), 40, world.h - 40), r = 55;
      world.telegraphs.push({ kind: 'circle', x, y, r, t: 1.1, max: 1.1 });
      world.bombs.push({ x, y, r, t: 1.1, dmg: world.boss.dmg * 0.55, color: ph.fx.debris });
    }
  }
  // Partículas no ar (folhas, poeira, cinza, brasas)
  if (Math.random() < 0.6) {
    particles.push({ x: cam.x + rand(0, W / ZOOM), y: cam.y - 10, vx: rand(-40, 40), vy: rand(60, 140), life: 3, max: 3, color: ph.fx.part, size: rand(1.5, 3.5), glow: zoneTheme(world.Z) === 'castelo' || zoneTheme(world.Z) === 'abismo' });
  }
}
function drawPhase2Overlay() {
  const ph = world.phase2;
  if (!ph) return;
  ctx.fillStyle = ph.fx.tint;
  ctx.globalAlpha = Math.min(1, ph.t / 1.5) * (0.8 + Math.sin(Game.time * 2) * 0.2);
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
}
function onBossKillExtra() {
  world.phase2 = null;
  challengeEvent('boss');
}

// ---------- Moradores da vila ----------
// Aparecem depois de resgatados (escolta) ou depois de chefes derrotados; andam pela vila de dia
const VILLAGERS = [
  { id: 'lia',    need: () => S.rescued && S.rescued.lia,    name: 'Lia',    color: '#5a7a3a', hood: '#2e4220', lines: ['Obrigada por me trazer de volta, Kael. As ervas da floresta estão voltando a crescer.', 'Achei cogumelos que brilham perto do lago. Não comi. Ainda.'] },
  { id: 'tobias', need: () => S.rescued && S.rescued.tobias, name: 'Tobias', color: '#5a5048', hood: '#33302c', lines: ['Se não fosse você, eu ainda estaria preso naquela mina. Leve minério ao Brom!', 'Tem uma ponte velha na caverna. Do outro lado, ninguém voltou para contar.'] },
  { id: 'nara',   need: () => S.rescued && S.rescued.nara,   name: 'Nara',   color: '#8a6a3a', hood: '#5a3a1a', lines: ['O oásis do deserto guarda segredos. Procure entre as palmeiras.', 'Viajei por muitas terras. Nenhuma tem um herói tão teimoso.'] },
  { id: 'celso',  need: () => S.rescued && S.rescued.celso,  name: 'Irmão Celso', color: '#4a4a6a', hood: '#2a2a40', lines: ['Rezo pelos guardiões todas as noites. E por você também.', 'O trono do castelo esconde uma passagem. Os antigos sabiam.'] },
  { id: 'mira',   need: () => S.bosses.reiSlime,    name: 'Mira, a criança', color: '#8a3a5a', hood: '#5a2040', small: true, lines: ['Você matou o slime gigante? Era MUITO grande?', 'Quando eu crescer vou ter uma espada igual à sua!'] },
  { id: 'hugo',   need: () => S.bosses.golemAnciao, name: 'Hugo, o guarda', color: '#4a5a6a', hood: '#2a3440', lines: ['A vila está mais calma desde que o Golem caiu. Quase entediante.', 'Fico de guarda no portão. Se algo passar, eu grito. Bem alto.'] },
  { id: 'rosa',   need: () => S.bosses.escorpiaoRei, name: 'Dona Rosa', color: '#7a4a2a', hood: '#4a2a1a', lines: ['Fiz pão para comemorar! Pena que você só come poção.', 'Meu marido foi para o deserto anos atrás. Obrigada por limpar o caminho.'] },
  { id: 'bardo',  need: () => S.bosses.lordeSombrio, name: 'Fino, o bardo', color: '#2a5a5a', hood: '#1a3a3a', lines: ['Estou compondo uma balada sobre você. Rima com "Kael"... "papel"? "anel"?', 'Toda taverna do reino vai cantar a queda do Lorde Sombrio!'] },
];
function setupVillagers() {
  const sd = world.side;
  sd.villagers = VILLAGERS.filter(v => v.need()).map((v, i) => {
    const p = { x: 400 + (i * 137) % 600, y: 560 + (i * 71) % 260 };
    return { ...v, x: p.x, y: p.y, tx: p.x, ty: p.y, waitT: rand(0, 3), walkT: 0, line: 0, talkT: 0, villager: true, icon: '' };
  });
}
function updateVillagers(dt) {
  // Festa depois da queda do Lorde: fogos de artifício à noite
  if (world.festival && nightAmount() > 0.55 && Math.random() < dt * 0.7) {
    const fx = cam.x + rand(0.15, 0.85) * W / ZOOM, fy = cam.y + rand(0.08, 0.3) * H / ZOOM, col = pick(['#ff5a5a', '#ffd84a', '#6ad7ff', '#b46bff', '#7aff8a']);
    for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, v = rand(120, 180); particles.push({ x: fx, y: fy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.2, max: 1.2, color: col, size: 2.5, glow: true, grav: 60 }); }
    addLight(fx, fy, 260, 1);
    Snd.play('explode');
  }
  for (const v of world.side.villagers || []) {
    v.talkT -= dt;
    const near = Math.hypot(P.x - v.x, P.y - v.y) < 70;
    if (near) { v.moving = false; continue; }
    v.waitT -= dt;
    const d = Math.hypot(v.tx - v.x, v.ty - v.y);
    if (d < 4) {
      v.moving = false;
      if (v.waitT <= 0) {
        // Escolhe um lugar livre perto (de dia andam mais)
        for (let i = 0; i < 10; i++) {
          const tx = clamp(v.x + rand(-220, 220), 120, world.w - 120), ty = clamp(v.y + rand(-160, 160), 240, world.h - 140);
          if (!blockedAt(tx, ty, 14)) { v.tx = tx; v.ty = ty; break; }
        }
        v.waitT = rand(2, 6) * (isNight() ? 2 : 1);
      }
    } else {
      const sp = (v.small ? 70 : 50) * dt, nx = v.x + (v.tx - v.x) / d * sp, ny = v.y + (v.ty - v.y) / d * sp;
      if (blockedAt(nx, ny, 12)) { v.tx = v.x; v.ty = v.y; } else { v.x = nx; v.y = ny; v.moving = true; v.walkT += dt; }
    }
  }
}
function villagerNear() {
  const vs = world.side && world.side.villagers;
  return vs ? vs.find(v => Math.hypot(P.x - v.x, P.y - v.y) < 70) : null;
}
function talkVillager(v) {
  if (VSTORY[v.id]) { openVillager(v); return; }
  v.say = v.lines[v.line % v.lines.length]; v.line++; v.talkT = 5;
  Snd.play('ui');
}
function drawVillager(v) {
  const bob = v.moving ? Math.abs(Math.sin(v.walkT * 10)) * 2 : 0;
  ctx.save();
  if (v.small) { ctx.translate(v.x, v.y + 13); ctx.scale(0.75, 0.75); ctx.translate(-v.x, -(v.y + 13)); }
  drawNPC({ ...v, y: v.y - bob, name: '' });
  ctx.restore();
  outlinedText(v.name, v.x, v.y + 30, '#b8b0a0', 11);
  if (v.talkT > 0 && v.say) drawSpeech(v.x, v.y - 50, v.say);
  else if (Math.hypot(P.x - v.x, P.y - v.y) < 70) outlinedText(Input.isTouch ? 'toque' : 'E', v.x, v.y - 42, '#ffd84a', 13);
}
function drawSpeech(x, y, text) {
  ctx.font = `13px ${HUD_FONT}`;
  const words = text.split(' '), lines = [];
  let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > 200 && cur) { lines.push(cur); cur = w; } else cur = t; }
  lines.push(cur);
  const wd = Math.max(...lines.map(l => ctx.measureText(l).width)) + 16, ht = lines.length * 16 + 10;
  const bx = x - wd / 2, by = y - ht;
  ctx.fillStyle = 'rgba(20,16,12,0.92)'; ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(bx, by, wd, ht, 5); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 6, by + ht); ctx.lineTo(x, by + ht + 7); ctx.lineTo(x + 6, by + ht); ctx.fill();
  ctx.fillStyle = '#e8dcc0'; ctx.textAlign = 'center';
  lines.forEach((l, i) => ctx.fillText(l, x, by + 18 + i * 16));
}
