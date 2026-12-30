/* =========================================================
   RISE OF KAEL — entities.js
   Kael, habilidades, inimigos, elites, chefões, projéteis,
   perigos no chão e itens no chão
   ========================================================= */

// ---------- Kael ----------
const P = {
  x: 0, y: 0, r: 14, hp: 100, st: null,
  face: { x: 1, y: 0 }, moving: false, walkT: 0,
  atkTimer: 0, atkCd: 0, atkAngle: 0, hitSet: new Set(), combo: 0, comboStep: 0, comboT: 0,
  atk: { dur: ATK.duration, range: ATK.range, arc: ATK.arc, mult: 1, kb: 1, fin: false },
  dodgeT: 0, dodgeCd: 0, dodgeX: 0, dodgeY: 0, ghosts: [],
  invuln: 0, kbx: 0, kby: 0, sinceHurt: 99, fullMsgT: 0,
  // Habilidades
  skillCd: {}, furyT: 0, spinT: 0, spinAgain: 0, dashT: 0, dashX: 0, dashY: 0, dashHit: new Set(), wave: null,
  slowT: 0,       // teia de aranha: fica mais lento
  buff: null,     // bênção do santuário { type, t }
  tutAttacks: 0, tutDist: 0,
};

function recalcPlayer() {
  P.st = extraStats(calcStats());
  P.hp = Math.min(P.hp, P.st.maxHp);
}

function allTargets() { return world.boss ? [...world.enemies, world.boss] : world.enemies; }

function tryAttack(aimX, aimY) {
  if (Game.state !== 'playing' || Game.panel || P.dashT > 0) return;
  const ghost = P.dodgeT > 0 && wieldType() === 'Lâmina' && P.atkCd <= 0;   // a Lâmina corta no meio da esquiva
  if (P.dodgeT > 0 && !ghost) { Game.attackBuffer = 0.25; Game.bufferAim = aimX !== undefined ? { x: aimX, y: aimY } : null; return; }   // sai logo depois da esquiva
  if (P.atkCd > 0) { Game.attackBuffer = 0.15; Game.bufferAim = aimX !== undefined ? { x: aimX, y: aimY } : null; return; }
  let ang;
  if (aimX !== undefined) {
    ang = Math.atan2(aimY - P.y, aimX - P.x);
    P.face = { x: Math.cos(ang), y: Math.sin(ang) };
  } else ang = Math.atan2(P.face.y, P.face.x);
  // Combo: golpe 1, golpe 2, finalizador
  let step = P.comboT > 0 ? (P.comboStep + 1) % 3 : 0;
  if (P.cancelBonus > 0) { step = 2; P.cancelBonus = 0; }
  // Contra-ataque depois de uma esquiva perfeita: finalizador crítico e mais forte
  const counter = P.counterT > 0;
  if (counter) { step = 2; P.counterT = 0; }
  const fin = step === 2;
  const wt = P.st.wt;
  const rangeMul = (1 + P.st.range / 100) * wt.range;
  P.comboStep = step;
  P.atk = {
    dur: (fin ? FINISHER.duration : ATK.duration) * Math.sqrt(wt.cd),
    range: ATK.range * rangeMul * (fin ? FINISHER.range : 1),
    arc: fin && wieldType() === 'Montante' ? TAU : (fin ? FINISHER.arc : ATK.arc) * wt.arc,
    mult: (fin ? FINISHER.mult * (1 + P.st.finisher) : 1) * (counter ? PERFECT.mult : 1) * (ghost ? 1.3 : 1), kb: (fin ? FINISHER.kb : 1) * wt.kb, fin, counter,
  };
  P.tutAttacks++;
  P.atkAngle = ang;
  P.atkTimer = P.atk.dur;
  P.atkCd = P.st.cooldown * (fin ? FINISHER.cd : 1);
  P.comboT = P.atkCd + 0.5;
  P.combo = step % 2;
  P.hitSet = new Set(); P.finHit = false;
  // Pequeno avanço no golpe
  const lunge = counter ? 420 : fin ? 160 : 90;
  P.kbx += Math.cos(ang) * lunge; P.kby += Math.sin(ang) * lunge;
  Snd.play(fin ? 'swingBig' : 'swing');
  if (counter) { addText(P.x, P.y - 50, 'Contra-ataque!', '#8ad7ff', 20); Snd.play('counter'); }
  if (fin) onFinisher(ang);
}

const BITE_AIS = new Set(['hop', 'tank', 'fly', 'phase', 'healer', 'guard']);
function tryDodge() {
  if (Game.state !== 'playing' || Game.panel || P.dodgeCd > 0 || P.dashT > 0) return;
  let dx = 0, dy = 0;
  const k = Input.keys;
  if (k.KeyW || k.ArrowUp) dy -= 1;
  if (k.KeyS || k.ArrowDown) dy += 1;
  if (k.KeyA || k.ArrowLeft) dx -= 1;
  if (k.KeyD || k.ArrowRight) dx += 1;
  if (Input.joy.active) { dx += Input.joy.x; dy += Input.joy.y; }
  const len = Math.hypot(dx, dy);
  if (len < 0.1) { dx = P.face.x; dy = P.face.y; } else { dx /= len; dy /= len; }
  // Cancelar o golpe com a esquiva: o próximo ataque sai como finalizador
  if (P.atkTimer > 0) {
    P.cancelBonus = 0.8;
    addText(P.x, P.y - 40, 'Cancelou!', '#8ad7ff', 14);
    Snd.play('dodgeCancel');
  }
  const perfect = P.invuln <= 0 && threatNear();   // olha antes de sair do lugar
  P.dodgeX = dx; P.dodgeY = dy;
  P.dodgeT = DODGE.duration;
  P.dodgeCd = P.st.dodgeCd;
  P.atkTimer = 0;
  Game.tutDodged = true;
  burst(P.x, P.y + 10, '#6a6a7a', 6, 90);
  Snd.play('dodge');
  onDodge();
  if (perfect) perfectDodge();
}

// ---------- Habilidades ----------
// Para onde mirar: mouse no computador, inimigo mais próximo no toque
function aimPoint() {
  if (!Input.isTouch && Input.mouse) return screenToWorld(Input.mouse.x, Input.mouse.y);
  let best = null, bd = 420;
  for (const e of allTargets()) {
    const d = Math.hypot(e.x - P.x, e.y - P.y);
    if (e.hp > 0 && d < bd) { bd = d; best = e; }
  }
  return best ? { x: best.x, y: best.y } : { x: P.x + P.face.x * 100, y: P.y + P.face.y * 100 };
}

const skillPower = id => SKILLS.find(s => s.id === id).power[Math.max(1, skillRank(id)) - 1];

function spinHit() {
  P.spinT = 0.4;
  const R = 100 * (1 + P.st.range / 100);
  for (const e of allTargets()) {
    if (e.hp > 0 && (e.z || 0) < 30 && Math.hypot(e.x - P.x, e.y - P.y) < R + e.r) damageEnemy(e, skillPower('giro'), 1.4);
  }
  burst(P.x, P.y, '#b46bff', 22, 280, true);
  shake(0.2, 6);
  Snd.play('spin');
}

const SKILL_FX = {
  giro() {
    spinHit();
    if (skillRank('giro') >= 3) P.spinAgain = 0.3;
  },
  investida() {
    const a = aimPoint();
    let dx = a.x - P.x, dy = a.y - P.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    P.face = { x: dx, y: dy };
    P.dashX = dx; P.dashY = dy; P.dashT = 0.24; P.dashHit = new Set();
    P.invuln = Math.max(P.invuln, 0.35);
    P.atkTimer = 0;
    if (skillRank('investida') >= 3) P.dodgeCd = 0;
    Snd.play('dash');
  },
  onda() {
    P.wave = { r: 0, max: 230 * (1 + P.st.range / 100), hit: new Set(), stun: skillRank('onda') >= 3 };
    shake(0.3, 8);
    screenFlash('rgba(255,200,120,0.15)', 0.1);
    Snd.play('wave');
  },
  furia() {
    P.furyT = skillPower('furia');
    recalcPlayer();
    burst(P.x, P.y, '#ff5a2a', 34, 320, true);
    addText(P.x, P.y - 50, 'FÚRIA!', '#ff7a3a', 24);
    Snd.play('fury');
  },
};

function useSkill(i) {
  const sk = equippedSkills()[i];
  if (Game.state !== 'playing' || Game.panel) return;
  if (!sk) {
    toast(i < skillSlotsOpen()
      ? `${ico('rune')} Espaço ${i + 1} vazio. ${skillsLearned() > i ? 'Escolha uma habilidade' : `Junte ${SKILL_FRAGMENT_COST[0]} Fragmentos de Técnica e aprenda uma`} nos Talentos (T).`
      : `${ico('lock')} Este espaço de habilidade abre no nível ${SKILL_SLOTS[i]}.`, '#b46bff');
    return;
  }
  if ((P.skillCd[sk.id] || 0) > 0 || P.dodgeT > 0 || P.dashT > 0) return;
  P.skillCd[sk.id] = skillCooldown(sk);
  SKILL_FX[sk.id]();
}

function updateSkills(dt) {
  for (const id in P.skillCd) P.skillCd[id] = Math.max(0, P.skillCd[id] - dt);
  P.spinT = Math.max(0, P.spinT - dt);
  if (P.spinAgain > 0) { P.spinAgain -= dt; if (P.spinAgain <= 0) spinHit(); }
  P.slowT = Math.max(0, P.slowT - dt);
  if (P.buff) { P.buff.t -= dt; if (P.buff.t <= 0) { P.buff = null; recalcPlayer(); toast('A bênção do santuário acabou.', '#aaa'); } }
  if (P.furyT > 0) {
    P.furyT -= dt;
    if (Math.random() < 0.4) particles.push({ x: P.x + rand(-10, 10), y: P.y + rand(-20, 10), vx: rand(-20, 20), vy: rand(-90, -40), life: 0.5, max: 0.5, color: '#ff6a2a', size: 3, glow: true });
    if (P.furyT <= 0) recalcPlayer();
  }
  if (P.wave) {
    const w = P.wave;
    w.r += w.max / 0.35 * dt;
    for (const e of allTargets()) {
      if (w.hit.has(e) || e.hp <= 0 || (e.z || 0) > 30) continue;
      if (Math.hypot(e.x - P.x, e.y - P.y) < w.r + e.r) {
        w.hit.add(e); damageEnemy(e, skillPower('onda'), 2.6);
        if (w.stun && !e.isBoss) e.stunT = 1.5;
      }
    }
    const list = world.projectiles;
    for (let i = list.length - 1; i >= 0; i--) {
      if (Math.hypot(list[i].x - P.x, list[i].y - P.y) < w.r) { burst(list[i].x, list[i].y, list[i].color, 3, 80, true); list.splice(i, 1); }
    }
    if (w.r >= w.max) P.wave = null;
  }
}

// ---------- Movimento e ataque do Kael ----------
function updatePlayer(dt) {
  let mx = 0, my = 0;
  const k = Input.keys;
  if (k.KeyW || k.ArrowUp) my -= 1;
  if (k.KeyS || k.ArrowDown) my += 1;
  if (k.KeyA || k.ArrowLeft) mx -= 1;
  if (k.KeyD || k.ArrowRight) mx += 1;
  if (Input.joy.active) { mx += Input.joy.x; my += Input.joy.y; }

  const len = Math.hypot(mx, my);
  P.moving = len > 0.15;
  if (P.moving) {
    if (P.atkTimer <= 0 && P.dashT <= 0) P.face = { x: mx / len, y: my / len };
    if (len > 1) { mx /= len; my /= len; }
    P.walkT += dt;
  }

  P.dodgeCd -= dt;
  if (P.cancelBonus > 0) P.cancelBonus -= dt;
  P.comboT -= dt;
  if (P.dashT > 0) {
    // Investida: rápida, atravessa inimigos e fere quem tocar
    P.dashT -= dt;
    P.x += P.dashX * 1150 * dt; P.y += P.dashY * 1150 * dt;
    P.ghosts.push({ x: P.x, y: P.y, t: 0.3 });
    for (const e of allTargets()) {
      if (P.dashHit.has(e) || e.hp <= 0 || (e.z || 0) > 30) continue;
      if (Math.hypot(e.x - P.x, e.y - P.y) < P.r + e.r + 16) { P.dashHit.add(e); damageEnemy(e, 2.2, 1.6); }
    }
  } else if (P.dodgeT > 0) {
    P.dodgeT -= dt;
    const sp = P.st.speed * DODGE.speed;
    P.x += P.dodgeX * sp * dt; P.y += P.dodgeY * sp * dt;
    P.ghosts.push({ x: P.x, y: P.y, t: 0.25 });
  } else {
    const speed = P.st.speed * (P.atkTimer > 0 ? 0.5 : 1) * (P.slowT > 0 ? 0.55 : 1);
    P.x += mx * speed * dt; P.y += my * speed * dt;
    P.tutDist += Math.hypot(mx, my) * speed * dt;
  }
  for (let i = P.ghosts.length - 1; i >= 0; i--) { P.ghosts[i].t -= dt; if (P.ghosts[i].t <= 0) P.ghosts.splice(i, 1); }

  P.x += P.kbx * dt; P.y += P.kby * dt;
  const decay = Math.min(1, 10 * dt);
  P.kbx -= P.kbx * decay; P.kby -= P.kby * decay;
  clampWorld(P); resolveObstacles(P);

  P.invuln = Math.max(0, P.invuln - dt);
  P.sinceHurt += dt;
  P.fullMsgT -= dt;
  if (world.Z.safe) P.hp = Math.min(P.st.maxHp, P.hp + P.st.maxHp * 0.25 * dt);
  else {
    // Fora da Floresta a vida volta mais devagar, e nunca no meio da luta com um chefe
    if (P.sinceHurt > 5 && (world.Z.tier <= 1 || !world.boss)) P.hp += P.st.maxHp * (world.Z.tier <= 1 ? 0.025 : 0.012) * deepHeal() * dt;
    P.hp = Math.min(P.st.maxHp, P.hp + P.st.regen * deepHeal() * dt);
  }

  updateSkills(dt);

  // Ataque
  P.atkCd -= dt;
  Game.attackBuffer -= dt;
  if (Game.attackBuffer > 0 && P.atkCd <= 0 && P.dodgeT <= 0 && P.dashT <= 0) {
    Game.attackBuffer = 0;
    const a = Game.bufferAim;
    tryAttack(a ? a.x : undefined, a ? a.y : undefined);
  }
  if (P.atkTimer > 0) {
    P.atkTimer -= dt;
    for (const e of allTargets()) {
      if (P.hitSet.has(e) || e.hp <= 0 || (e.z || 0) > 30) continue;
      const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy);
      if (d > P.atk.range + e.r) continue;
      let diff = Math.atan2(dy, dx) - P.atkAngle;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) <= P.atk.arc / 2 || d < P.r + e.r) {
        P.hitSet.add(e);
        P.swing = P.atk.fin ? 'fin' : 'normal'; P.sureCrit = P.atk.counter;
        damageEnemy(e, P.atk.mult, P.atk.kb);
        P.swing = null; P.sureCrit = false;
        if (P.atk.fin) onFinisherHit(e);
        if (P.atk.fin) shake(0.12, 6);
      }
    }
  }
}

function hurtPlayer(raw, src) {
  if (P.dodgeT > 0 && P.invuln <= 0 && src && (src.biteHit > 0 || src.mode === 'dash' || src.mode === 'charge')) perfectDodge();
  if (P.invuln > 0 || P.dodgeT > 0 || P.dashT > 0 || Game.state !== 'playing') return;
  if (wallBlocks()) return;
  if (P.st.powers.has('egide') && Math.random() < 0.15) {
    P.invuln = 0.4;
    addText(P.x, P.y - 34, 'Bloqueado!', '#ffd84a', 16);
    burst(P.x, P.y, '#ffd84a', 10, 160, true);
    Snd.play('shield');
    return;
  }
  const dmg = damageToKael(raw, src);
  if (world.boss) world.boss.touchedKael = true;
  P.hp -= dmg;
  P.invuln = 0.6;
  P.sinceHurt = 0;
  P.hurtT = 0.3;
  vibrate(dmg > P.st.maxHp * 0.15 ? 90 : 40);
  if (src && !src.poison) {
    const dx = P.x - src.x, dy = P.y - src.y, d = Math.hypot(dx, dy) || 1;
    P.kbx = dx / d * 340; P.kby = dy / d * 340;
  }
  // Espinhos: devolve parte do dano para quem encostou
  if (src && src.D && src.hp > 0 && P.st.thorns > 0) dealDamage(src, Math.max(1, Math.round(raw * P.st.thorns / 100)), false, '#9adf6a');
  const poison = src && src.poison;
  addText(P.x, P.y - 34, `-${dmg}`, poison ? '#8aff5a' : '#ff4a4a', 19, poison ? 'poison' : 'hurt');
  burst(P.x, P.y, '#a01a2a', 10, 170);
  shake(0.22, 8);
  screenFlash('rgba(160,0,20,0.25)', 0.12);
  Game.hitStop = 0.05;
  Snd.play('hurt');
  if (!onHurt() && P.hp <= 0) die();
}

function usePotion() {
  if (Game.state !== 'playing') return;
  if (S.potions <= 0) { toast(S.potionStash ? `O cinto está vazio. Há ${S.potionStash} poções guardadas: elas voltam na vila ou numa fogueira.` : 'Você não tem poções. Compre com o Otto na vila.', '#ff8a8a'); return; }
  if (P.hp >= P.st.maxHp) { addText(P.x, P.y - 40, 'Vida cheia', '#fff', 14); return; }
  if (P.potionCd > 0) { addText(P.x, P.y - 40, `Poção em ${Math.ceil(P.potionCd)}s`, '#ffb0b0', 14); return; }
  S.potions--; P.potionCd = POTION_CD;
  const heal = Math.round(P.st.maxHp * P.st.potionHeal);
  P.hp = Math.min(P.st.maxHp, P.hp + heal);
  addText(P.x, P.y - 40, `+${heal}`, '#6aff8a', 18);
  burst(P.x, P.y, '#6aff8a', 16, 140, true);
  Snd.play('potion');
  saveGame();
}

function die() {
  P.hp = 0;
  Game.state = 'dead';
  Game.deathLost = Math.floor(S.coins * DEATH_PENALTY);
  S.coins -= Game.deathLost;
  S.stats.deaths++;
  burst(P.x, P.y, '#8a1a2a', 30, 280);
  shake(0.5, 10);
  Snd.play('death');
  Snd.setBoss(false);
  saveGame();
}

function respawn() {
  P.hp = P.st.maxHp;
  P.invuln = 1;
  refillBelt(); P.potionCd = 0; P.leech = 1;
  P.slowmoT = 0; P.counterT = 0;
  P.clone = null; P.lantern = null;
  P.furyT = 0; P.wave = null; P.dashT = 0; P.spinT = 0; P.spinAgain = 0; P.slowT = 0; P.buff = null;
  recalcPlayer();
  Game.state = 'playing';
  const f = respawnPoint();
  if (f) goToZone(f.zone, null, fireArrive(f)); else goToZone(0);
}

// ---------- Inimigos ----------
const NO_MULT = { hp: 1, dmg: 1, reward: 1 };

function makeEnemy(type, x, y, elite = false, mult = world.mult || NO_MULT) {
  const D = ENEMIES[type];
  const hp = D.hp * (elite ? 3.2 : 1) * mult.hp;
  const e = {
    type, D, x, y, elite, r: D.r * (elite ? 1.35 : 1), hp, maxHp: hp, dmg: D.dmg * (elite ? 1.4 : 1) * mult.dmg, reward: mult.reward,
    speed: D.speed * rand(0.9, 1.1) * (elite ? 1.08 : 1),
    kbx: 0, kby: 0, hitFlash: 0, t: rand(0, 10), cd: rand(0.8, 2), spawnT: 0.5,
    wanderT: 0, wvx: 0, wvy: 0, mode: 'idle', modeT: 0, dx: 0, dy: 0, strafe: Math.random() < 0.5 ? 1 : -1,
  };
  if (elite) {
    e.mod = pick(Object.keys(ELITE_MODS));
    if (e.mod === 'veloz') e.speed *= 1.45;
    if (e.mod === 'blindado') e.shield = e.maxShield = hp * 0.5;
    if (e.mod === 'venenoso') e.poisonCd = 1;
  }
  if (D.ai === 'thief') e.life = THIEF_LIFE;
  if (hasRule('veloz')) e.speed *= 1.35;
  return e;
}

function findSpawnPoint(anywhere) {
  let x, y;
  for (let tries = 0; tries < 60; tries++) {
    if (anywhere || tries > 40) {
      x = rand(60, world.w - 60); y = rand(60, world.h - 60);
    } else {
      const a = rand(0, TAU), d = rand(480, 760);
      x = P.x + Math.cos(a) * d; y = P.y + Math.sin(a) * d;
    }
    if (x > 40 && y > 40 && x < world.w - 40 && y < world.h - 40 &&
        Math.hypot(x - P.x, y - P.y) > 440 && Math.hypot(x - 90, y - world.h / 2) > 280 && !blockedAt(x, y, 20) && !openBlocked(x, y)) return { x, y };
  }
  return null;
}

// Inimigos nascem perto (fora da tela) para manter a pressão
function spawnEnemy(anywhere = false) {
  const Z = world.Z;
  const pt = findSpawnPoint(anywhere);
  if (!pt) return;
  const { x, y } = pt;
  // De vez em quando aparece um Gnomo Ladrão
  if (!anywhere && Math.random() < THIEF_CHANCE && !world.enemies.some(e => e.D.ai === 'thief')) {
    const t = Z.tier, m = Z.open ? openMult(x) : world.mult;
    world.enemies.push(makeEnemy('ladrao', x, y, false, { hp: THIEF_HP[t] * m.hp, dmg: 0, reward: t * m.reward }));
    toast(`${ico('coin')} Um <b>Gnomo Ladrão</b> apareceu! Pegue-o antes que fuja.`, '#ffd84a');
    Snd.play('thief');
    return;
  }
  const type = pick(Z.enemies);
  const elite = Math.random() < eliteChance();
  const pack = !elite && ENEMIES[type].ai === 'dash' && Math.random() < 0.4 ? randi(2, 3) : 1;
  for (let i = 0; i < pack; i++) {
    world.enemies.push(makeEnemy(type, clamp(x + rand(-40, 40), 40, world.w - 40), clamp(y + rand(-40, 40), 40, world.h - 40), elite, Z.open ? openMult(x) : world.mult));
  }
}

function spawnBoss(at) {
  const Z = world.Z, m = world.mult;
  const type = Z.endless ? pick(Object.keys(BOSSES)) : Z.boss;
  const D = BOSSES[type];
  let hp = D.hp * m.hp, dmg = D.dmg * m.dmg, reward = m.reward;
  if (Z.endless) {
    // No Abismo todos os guardiões têm a força do Lorde Sombrio, escalada pelo andar
    const L = BOSSES.lordeSombrio;
    hp = L.hp * 0.55 * m.hp; dmg = L.dmg * 0.85 * m.dmg; reward = (L.xp / D.xp) * 0.3 * m.reward;
  }
  const a = rand(0, TAU);
  const x = at ? at.x : clamp(P.x + Math.cos(a) * 380, 120, world.w - 120);
  const y = at ? at.y : clamp(P.y + Math.sin(a) * 380, 120, world.h - 120);
  world.boss = {
    isBoss: true, type, D, x, y, r: D.r, hp, maxHp: hp, dmg, speed: D.speed, reward,
    hitFlash: 0, t: 0, z: 0, mode: 'recover', modeT: 1.4, cd: 2, dx: 0, dy: 0, kbx: 0, kby: 0, enraged: false, spawnT: 1,
    fightT: 0, lastAttack: null,
  };
  world.bossSpawned = true;
  burst(x, y, D.pal.accent, 60, 360, true);
  shake(0.7, 12);
  screenFlash('rgba(120,0,30,0.35)', 0.4);
  Snd.play('roar');
  Snd.setBoss(true);
  showBanner(`${D.name} despertou!`, Z.endless ? `Guardião do andar ${world.floor}` : 'Esquive dos ataques marcados em vermelho');
  const L = BOSS_LINES[type];
  if (L && !Z.endless) bossSay(D.name, S.bosses[type] ? L.intro[1] : L.intro[0], 1.4);
}
// Caixa de fala do chefe (aparece embaixo, some sozinha)
function bossSay(name, text, delay = 0) { Game.dialog = { name, text, t: 4.5 + delay, delay }; }

function shoot(from, ang, speed, dmg, color, r = 6) {
  world.projectiles.push({
    x: from.x + Math.cos(ang) * from.r, y: from.y + Math.sin(ang) * from.r,
    vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r, dmg, color, life: 4,
  });
}

// Aplica dano a um inimigo (escudo, número na tela, fúria do chefe, morte)
function dealDamage(e, dmg, crit, color) {
  if (e.hp <= 0 || e.immuneT > 0) return;
  e.sinceHit = 0;
  if (e.shield > 0) {
    const absorbed = Math.min(e.shield, dmg);
    e.shield -= absorbed; dmg -= absorbed;
    addText(e.x, e.y - e.r - 12, `${Math.round(absorbed)}`, '#8ab8ff', crit ? 22 : 16);
    burst(e.x, e.y, '#6aa8ff', 4, 120, true);
    if (e.shield <= 0) {
      burst(e.x, e.y, '#6aa8ff', 22, 240, true);
      addText(e.x, e.y - e.r - 30, 'Escudo quebrado!', '#8ab8ff', 15);
      Snd.play('shield');
    }
    if (dmg <= 0) { e.hitFlash = 0.1; return; }
  }
  e.hp -= dmg;
  e.hitFlash = 0.1;
  addText(e.x, e.y - e.r - 12, crit ? `${dmg}` : `${dmg}`, color || (crit ? '#ffd84a' : '#ffffff'), crit ? 28 : 17,
    crit ? 'crit' : color === '#9adf6a' || color === '#7aff5a' ? 'poison' : undefined);
  if (e.isBoss && !e.enraged && e.hp < e.maxHp * 0.5 && e.hp > 0) {
    e.enraged = true;
    showBanner(`${e.D.name} está enfurecido!`, 'Os ataques ficaram mais rápidos');
    screenFlash('rgba(200,0,40,0.3)', 0.3);
    shake(0.4, 10);
    Snd.play('roar');
    bossPhase2(e);
  }
  if (e.hp <= 0) {
    if (e.isBoss) killBoss(e); else killEnemy(e);
  }
}

// Golpe do Kael (normal, finalizador ou habilidade)
function damageEnemy(e, mult = 1, kbMult = 1) {
  if (e.immuneT > 0 || guardBlocks(e)) return;
  const crit = P.sureCrit || Math.random() * 100 < P.st.crit;
  if (P.st.execute && e.hp < e.maxHp * 0.3) mult *= 1 + P.st.execute;
  mult *= hitBonus(e);
  let dmg = Math.max(1, Math.round(P.st.dmg * rand(0.85, 1.15) * mult));
  if (crit) dmg = Math.round(dmg * 2);
  const dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy) || 1;
  const kb = (e.isBoss ? 50 : (e.elite ? 200 : 380)) * kbMult;
  e.kbx = dx / d * kb; e.kby = dy / d * kb;
  slash(e.x, e.y, Math.atan2(dy, dx), crit ? '#ffd84a' : '#ffffff');
  hitSparks(e.x, e.y - e.r * 0.5, Math.atan2(dy, dx), crit);
  if (e.bite > 0 && !e.isBoss) { e.bite = 0; e.biteCd = 0.6; addText(e.x, e.y - e.r - 26, 'Interrompido', '#8ad7ff', 12); }
  burst(e.x, e.y, e.D.pal.dark, 5, 140);
  shake(0.08, crit ? 6 : 3);
  Game.hitStop = Math.max(Game.hitStop, crit ? 0.06 : 0.03);
  Snd.play(crit ? 'crit' : 'hit');
  if (P.st.lifesteal > 0) leechHeal(dmg * P.st.lifesteal / 100);
  if (crit && P.st.powers.has('gelo') && !e.isBoss) { e.slowT = 2; burst(e.x, e.y, '#8ad7ff', 8, 120, true); }
  dealDamage(e, dmg, crit);
  if (P.st.powers.has('raio') && Math.random() < 0.15) chainLightning(e, Math.round(dmg * 0.6));
}

// Poder lendário Trovão: raio que pula para até 3 inimigos próximos
function chainLightning(from, dmg) {
  let src = from;
  const hit = new Set([from]);
  for (let i = 0; i < 3; i++) {
    let best = null, bd = 190;
    for (const e of allTargets()) {
      if (hit.has(e) || e.hp <= 0) continue;
      const d = Math.hypot(e.x - src.x, e.y - src.y);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) break;
    hit.add(best);
    world.bolts.push({ x1: src.x, y1: src.y - 10, x2: best.x, y2: best.y - 10, t: 0.22 });
    dealDamage(best, dmg, false, '#8ad7ff');
    src = best;
  }
  if (hit.size > 1) Snd.play('zap');
}

function dropCoins(x, y, total) {
  total = Math.max(1, Math.round(total));
  const n = Math.min(14, Math.max(1, Math.ceil(total / 5)));
  let left = total;
  for (let i = 0; i < n; i++) {
    const v = i === n - 1 ? left : Math.max(1, Math.floor(total / n));
    left -= v;
    const a = rand(0, TAU), s = rand(80, 240);
    world.pickups.push({ kind: 'coin', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, value: v, t: rand(0, 6), delay: 0.35 });
  }
}
function dropItem(x, y, item) {
  const a = rand(0, TAU);
  world.pickups.push({ kind: 'item', x, y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, item, t: 0, delay: 0.5 });
}
function dropFragments(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU);
    world.pickups.push({ kind: 'fragment', x, y, vx: Math.cos(a) * 110, vy: Math.sin(a) * 110, t: rand(0, 6), delay: 0.5 });
  }
}
function dropPotion(x, y) {
  world.pickups.push({ kind: 'potion', x, y, vx: rand(-80, 80), vy: rand(-80, 80), t: 0, delay: 0.4 });
}

const goldMult = () => 1 + P.st.gold / 100;
const xpMult = () => 1 + P.st.xpBonus / 100;

function killEnemy(e) {
  const D = e.D, m = (e.elite ? 3 : 1) * (e.reward || 1);
  e.vis = 1; e.guardBroken = 0;
  splitEnemy(e);
  world.corpses.push({ e, t: CORPSE_TIME, max: CORPSE_TIME, rot: (Math.random() < 0.5 ? -1 : 1) });
  deathBurst(e);
  burst(e.x, e.y, D.pal.body, 14, 220);
  burst(e.x, e.y, D.pal.eye, 6, 140, true);
  gainXP(Math.round(D.xp * m * xpMult()), e.x, e.y);
  dropCoins(e.x, e.y, randi(D.coins[0], D.coins[1]) * m * goldMult());
  if (P.st.powers.has('vampiro')) leechHeal(P.st.maxHp * 0.04);
  if (P.st.powers.has('explosao') && Math.random() < 0.25) {
    burst(e.x, e.y, '#ff9a2e', 24, 280, true);
    Snd.play('explode');
    const dmg = Math.round(P.st.dmg * 0.8);
    for (const o of allTargets()) if (o !== e && o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) < 95 + o.r) dealDamage(o, dmg, false, '#ff9a2e');
  }
  if (D.ai === 'bomber') world.hazards.push({ x: e.x, y: e.y, r: 40, t: 2.5, max: 2.5, dmg: e.dmg * 0.5 });
  if (e.elite) {
    S.stats.elites++;
    if (Math.random() < FRAGMENT_DROPS.eliteChance) dropFragments(e.x, e.y, 1);
    addOre(randi(SMITH.eliteOre[0], SMITH.eliteOre[1]) * world.itemTier, e.x, e.y);
    if (Math.random() < SMITH.gemChanceElite) addGem(pick(Object.keys(GEMS)), e.x, e.y);
  } else if (Math.random() < 0.04) addOre(1, e.x, e.y);
  S.bestiary[e.type] = (S.bestiary[e.type] || 0) + 1;
  if (typeof onKillExtra === 'function') onKillExtra(e);
  if (D.ai === 'thief') {
    S.stats.thieves++;
    dropFragments(e.x, e.y, FRAGMENT_DROPS.thief);
    dropItem(e.x, e.y, makeItem(world.itemTier, 1));
    toast(`${ico('coin')} Você pegou o Gnomo Ladrão!`, '#ffd84a');
    Snd.play('levelup');
  } else if (Math.random() < (e.elite ? 0.5 : 0.06)) dropItem(e.x, e.y, makeItem(world.itemTier, e.elite ? 1 : 0));
  if (Math.random() < (e.elite ? 0.25 : 0.025)) dropPotion(e.x, e.y);
  if (hasRule('volateis') && !e.mini) dropBomb(e.x, e.y, 70, 0.9, e.dmg * 0.8, '#b46bff');
  if (e.elite && hasRule('elites') && Math.random() < 0.08) addEssence(1, e.x, e.y);
  if (e.mod === 'explosivo' && !e.hunt) {
    const r = 95;
    world.telegraphs.push({ kind: 'circle', x: e.x, y: e.y, r, t: 0.9, max: 0.9 });
    world.bombs.push({ x: e.x, y: e.y, r, t: 0.9, dmg: e.dmg * 1.3 });
  }
  if (!e.mini) world.kills++;
  if (!world.Z.endless && !world.Z.open && !world.Z.dungeon) S.zoneKills[world.id] = world.kills;
  S.totalKills++;
  Snd.play('kill');
  questEvent('kill', e.type);
  if (e.elite) {
    questEvent('elite', world.Z.parent || world.id);
    shake(0.2, 6);
  }
}

function killBoss(b) {
  if (secondGuardian(b)) return;
  const D = b.D, Z = world.Z;
  const first = !S.bosses[b.type] && !Z.endless;
  world.corpses.push({ e: b, t: 1.6, max: 1.6, rot: 1 });
  deathBurst(b);
  burst(b.x, b.y, D.pal.body, 70, 400);
  burst(b.x, b.y, D.pal.eye, 40, 320, true);
  shake(0.9, 14);
  screenFlash('rgba(255,255,255,0.4)', 0.3);
  Game.hitStop = 0.25;
  Snd.play('bossDie');
  if (BOSS_LINES[b.type] && !Z.endless) bossSay(D.name, BOSS_LINES[b.type].death, 1.2);
  Snd.setBoss(false);
  gainXP(Math.round(D.xp * b.reward * xpMult()), b.x, b.y);
  dropCoins(b.x, b.y, randi(D.coins[0], D.coins[1]) * b.reward * goldMult());
  dropItem(b.x, b.y, makeItem(world.itemTier, first ? 2 : 1));
  dropItem(b.x, b.y, makeItem(world.itemTier, 1));
  dropPotion(b.x, b.y); dropPotion(b.x, b.y);
  dropFragments(b.x, b.y, Z.endless ? FRAGMENT_DROPS.abyss : first ? FRAGMENT_DROPS.bossFirst : FRAGMENT_DROPS.boss);
  addOre(SMITH.bossOre * world.itemTier, b.x, b.y);
  addGem(pick(Object.keys(GEMS)), b.x, b.y);
  S.bestiary[b.type] = (S.bestiary[b.type] || 0) + 1;
  if (typeof onBossKillExtra === 'function') onBossKillExtra(b);
  world.boss = null;
  world.projectiles.length = 0;
  world.telegraphs.length = 0;
  world.bombs.length = 0;
  world.strikes.length = 0;
  // Depois de um tempo o chefe pode ser chamado de novo (para farmar)
  world.kills = 0;
  world.bossSpawned = false;

  if (Z.endless) {
    S.abyssBest = Math.max(S.abyssBest, world.floor);
    world.floor++;
    world.mult = zoneMult(world.id, world.floor);
    P.hp = Math.min(P.st.maxHp, P.hp + P.st.maxHp * 0.15);
    showBanner(`Andar ${world.floor}`, rulesText(world.floor) || 'Andar guardado · os inimigos ficaram mais fortes');
    abyssFloorDone(b);
    saveGame();
    return;
  }

  if (!b.touchedKael) { S.stats.flawless++; toast(`${ico('shield')} Chefe derrotado sem levar dano!`, '#ffd84a'); }
  // Recorde de tempo
  const key = b.type + (S.nightmare ? '_pesadelo' : '');
  const prev = S.bossTimes[key];
  if (!prev || b.fightT < prev) {
    S.bossTimes[key] = Math.round(b.fightT * 10) / 10;
    if (prev) toast(`${ico('clock')} Novo recorde contra ${D.name}: ${formatTime(b.fightT)}`, '#8ad7ff');
  }

  S.zoneKills[world.id] = 0;
  S.bosses[b.type] = true;
  lairBossKilled();
  questEvent('boss', b.type);
  checkUnlock(world.id);

  if (world.id === 4 && !S.finished && S.questsDone.k4) {
    S.finished = true;
    showBanner('Kael se tornou uma lenda!', 'Você derrotou o Lorde Sombrio');
    toast(`${ico('crown')} Você zerou Rise of Kael! O <b>Abismo Infinito</b> abriu na vila e o Ancião Gael pode ativar o <b>Modo Pesadelo</b>.`, '#ff9a2e');
    setTimeout(() => { if (!S.endingSeen && Game.state === 'playing') openStory('ending'); }, 3500);
  } else if (S.unlocked <= world.id && world.id < 4) {
    showBanner(`${D.name} foi derrotado!`, `Conclua as missões da zona para liberar a próxima área (faltam ${zoneQuestsLeft(world.id)})`);
  } else if (!banner) showBanner(`${D.name} foi derrotado!`, 'Pegue o loot!');
  saveGame();
}

function updateEnemy(e, dt) {
  const D = e.D;
  e.t += dt;
  e.cd -= dt;
  e.spawnT = Math.max(0, e.spawnT - dt);
  e.hitFlash = Math.max(0, e.hitFlash - dt);
  if (e.healBeam) { e.healBeam.t -= dt; if (e.healBeam.t <= 0) e.healBeam = null; }
  const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1;
  const nx = dx / d, ny = dy / d;
  const aggro = d < 440 || e.hp < e.maxHp;
  let vx = 0, vy = 0;
  if (e.slowT > 0) e.slowT -= dt;
  updateSpecial(e, dt, d, dx, dy);
  if (D.roots && !(e.stunT > 0)) updateRoots(e, dt, d);
  const trick = e.trick || D.trick;
  if (trick) TRICKS[trick](e, dt, d);

  if (e.stunT > 0) {
    // Atordoado: não anda nem ataca
    e.stunT -= dt;
    e.mode = 'idle';
  } else if (D.ai === 'thief') {
    // Foge do Kael e some depois de um tempo
    e.life -= dt;
    if (d < 400) {
      const side = Math.sin(e.t * 2.5) * 0.6;
      vx = (-nx - ny * side) * e.speed; vy = (-ny + nx * side) * e.speed;
    } else {
      vx = Math.cos(e.t * 0.7) * e.speed * 0.4; vy = Math.sin(e.t * 0.9) * e.speed * 0.4;
    }
    if (Math.random() < 0.2) particles.push({ x: e.x + rand(-6, 6), y: e.y - 10, vx: 0, vy: -30, life: 0.5, max: 0.5, color: '#ffd84a', size: 2, glow: true });
    if (e.life <= 0) {
      e.hp = 0;
      burst(e.x, e.y, '#c8c8c8', 20, 160);
      addText(e.x, e.y - 30, 'Escapou!', '#ffd84a', 16);
      toast('O Gnomo Ladrão escapou...', '#aaa');
    }
  } else if (!aggro) {
    e.wanderT -= dt;
    if (e.wanderT <= 0) {
      e.wanderT = rand(1.5, 3.5);
      const a = rand(0, TAU), still = Math.random() < 0.3;
      e.wvx = still ? 0 : Math.cos(a) * e.speed * 0.35;
      e.wvy = still ? 0 : Math.sin(a) * e.speed * 0.35;
    }
    vx = e.wvx; vy = e.wvy;
    e.mode = 'idle';
  } else if (BITE_AIS.has(D.ai) && (e.bite > 0 || (d < e.r + P.r + 26 && (e.biteCd || 0) <= 0))) {
    // Aviso antes da mordida: para, pisca e só então dá o bote
    if (!(e.bite > 0)) {
      e.bite = e.elite ? 0.28 : 0.36; e.biteCd = rand(0.9, 1.4);
      if (Game.time - (Game.lastWarn || 0) > 0.25) { Game.lastWarn = Game.time; Snd.play('warn'); }
    }
    e.bite -= dt;
    if (e.bite <= 0) { e.bite = 0; e.biteHit = 0.18; e.kbx += nx * 300; e.kby += ny * 300; }
  } else {
    switch (D.ai) {
      case 'hop': {
        const f = 0.3 + 0.7 * Math.max(0, Math.sin(e.t * 11));
        vx = nx * e.speed * f; vy = ny * e.speed * f;
        break;
      }
      case 'stalk':
        [vx, vy] = stalkAI(e, dt, d, nx, ny);
        break;
      case 'tank':
      case 'guard':
        vx = nx * e.speed; vy = ny * e.speed;
        break;
      case 'fly': {
        const side = Math.sin(e.t * 4) * 0.7;
        vx = (nx - ny * side) * e.speed; vy = (ny + nx * side) * e.speed;
        break;
      }
      case 'dash':
        if (e.mode === 'windup') {
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'dash'; e.modeT = 0.32; }
        } else if (e.mode === 'dash') {
          vx = e.dx * e.speed * 3.8; vy = e.dy * e.speed * 3.8;
          e.modeT -= dt;
          if (e.modeT <= 0) { e.mode = 'idle'; e.cd = rand(1.4, 2.2); }
        } else {
          vx = nx * e.speed * 0.75; vy = ny * e.speed * 0.75;
          if (d < 240 && e.cd <= 0) {
            e.mode = 'windup'; e.modeT = 0.45; e.dx = nx; e.dy = ny;
            world.telegraphs.push({ kind: 'line', x1: e.x, y1: e.y, x2: e.x + nx * 160, y2: e.y + ny * 160, w: e.r * 1.2, t: 0.45, max: 0.45, thin: true });
          }
        }
        break;
      case 'ranged':
        if (d < 170) { vx = -nx * e.speed; vy = -ny * e.speed; }
        else if (d > 300) { vx = nx * e.speed; vy = ny * e.speed; }
        else { vx = -ny * e.speed * 0.5 * e.strafe; vy = nx * e.speed * 0.5 * e.strafe; }
        if (e.cd <= 0 && d < 440) {
          const base = Math.atan2(dy, dx);
          const shots = e.elite ? 3 : 1;
          for (let i = 0; i < shots; i++) shoot(e, base + (i - (shots - 1) / 2) * 0.25, 290, e.dmg * 0.8, D.proj);
          Snd.play('shoot');
          e.cd = rand(1.4, 2.1);
        }
        break;
      case 'bomber':
        // Cogumelo: anda devagar e solta uma nuvem de veneno quando chega perto
        vx = nx * e.speed; vy = ny * e.speed;
        if (d < 95 && e.cd <= 0) {
          world.hazards.push({ x: e.x, y: e.y + 6, r: 55, t: 3, max: 3, dmg: e.dmg * 0.6 });
          burst(e.x, e.y - 10, '#b46bff', 16, 140, true);
          Snd.play('puff');
          e.cd = rand(3.2, 4.2);
        }
        break;
      case 'webber':
        // Aranha: corre de lado e atira teia que deixa o Kael lento
        if (d < 190) { vx = -nx * e.speed; vy = -ny * e.speed; }
        else if (d > 320) { vx = nx * e.speed; vy = ny * e.speed; }
        else { vx = -ny * e.speed * e.strafe; vy = nx * e.speed * e.strafe; if (Math.random() < dt * 0.6) e.strafe *= -1; }
        if (e.cd <= 0 && d < 420) {
          shoot(e, Math.atan2(dy, dx), 260, e.dmg * 0.6, D.proj, 7);
          world.projectiles[world.projectiles.length - 1].slow = true;
          Snd.play('shoot');
          e.cd = rand(2, 2.8);
        }
        break;
      case 'burrow':
        // Verme: se enterra, vai por baixo da terra e surge embaixo do Kael
        if (e.mode === 'under') {
          vx = nx * e.speed * 2.2; vy = ny * e.speed * 2.2;
          e.modeT -= dt;
          if (Math.random() < 0.5) particles.push({ x: e.x + rand(-10, 10), y: e.y + rand(-4, 6), vx: rand(-30, 30), vy: rand(-60, -20), life: 0.4, max: 0.4, color: D.pal.dark, size: 3 });
          if (e.modeT <= 0 || d < 30) {
            e.mode = 'emerge'; e.modeT = 0.7;
            e.ex = P.x; e.ey = P.y;
            world.telegraphs.push({ kind: 'circle', x: P.x, y: P.y, r: 70, t: 0.7, max: 0.7 });
          }
        } else if (e.mode === 'emerge') {
          e.modeT -= dt;
          e.x += (e.ex - e.x) * Math.min(1, 8 * dt); e.y += (e.ey - e.y) * Math.min(1, 8 * dt);
          if (e.modeT <= 0) {
            e.mode = 'idle'; e.z = 0; e.cd = rand(3, 4.5);
            burst(e.x, e.y, D.pal.body, 26, 260);
            burst(e.x, e.y, D.pal.dark, 16, 180);
            shake(0.25, 7);
            Snd.play('slam');
            if (Math.hypot(P.x - e.x, P.y - e.y) < 70 + P.r) hurtPlayer(e.dmg * 1.3, e);
          }
        } else {
          vx = nx * e.speed * 0.6; vy = ny * e.speed * 0.6;
          if (e.cd <= 0 && d < 380) {
            e.mode = 'under'; e.modeT = 1.4; e.z = 100;
            burst(e.x, e.y, D.pal.dark, 14, 160);
          }
        }
        break;
      case 'phase':
        // Espectro: atravessa paredes e se teleporta para perto do Kael
        if (e.mode === 'fadeout') {
          e.modeT -= dt;
          if (e.modeT <= 0) {
            const a = rand(0, TAU), r = rand(90, 140);
            e.x = clamp(P.x + Math.cos(a) * r, 40, world.w - 40); e.y = clamp(P.y + Math.sin(a) * r, 40, world.h - 40);
            e.mode = 'fadein'; e.modeT = 0.35;
            burst(e.x, e.y, D.pal.accent, 14, 160, true);
          }
        } else if (e.mode === 'fadein') {
          e.modeT -= dt;
          if (e.modeT <= 0) e.mode = 'idle';
        } else {
          const side = Math.sin(e.t * 2) * 0.4;
          vx = (nx - ny * side) * e.speed; vy = (ny + nx * side) * e.speed;
          if (e.cd <= 0 && d > 160) {
            e.mode = 'fadeout'; e.modeT = 0.35; e.cd = rand(3, 4.5);
            Snd.play('phase');
          }
        }
        break;
      case 'healer': {
        // Fica longe do Kael e cura o aliado mais ferido por perto
        if (d < 240) { vx = -nx * e.speed; vy = -ny * e.speed; }
        else if (d > 360) { vx = nx * e.speed; vy = ny * e.speed; }
        else { vx = -ny * e.speed * 0.6 * e.strafe; vy = nx * e.speed * 0.6 * e.strafe; }
        if (e.cd <= 0) {
          let ally = null, worst = 1;
          for (const o of world.enemies) {
            if (o === e || o.hp <= 0 || o.D.ai === 'thief') continue;
            const ratio = o.hp / o.maxHp;
            if (ratio < worst && Math.hypot(o.x - e.x, o.y - e.y) < 280) { worst = ratio; ally = o; }
          }
          if (ally) {
            const h = Math.round(ally.maxHp * 0.18);
            ally.hp = Math.min(ally.maxHp, ally.hp + h);
            addText(ally.x, ally.y - ally.r - 14, `+${h}`, '#6aff8a', 14);
            burst(ally.x, ally.y, '#6aff8a', 10, 120, true);
            e.healBeam = { x: ally.x, y: ally.y, t: 0.35 };
            Snd.play('heal');
            e.cd = rand(2.5, 3.5);
          } else if (d < 440) {
            shoot(e, Math.atan2(dy, dx), 230, e.dmg * 0.8, D.proj, 7);
            Snd.play('shoot');
            e.cd = rand(1.8, 2.6);
          }
        }
        break;
      }
    }
  }

  // Elite venenoso deixa poças pelo caminho
  if (e.mod === 'venenoso' && aggro) {
    e.poisonCd -= dt;
    if (e.poisonCd <= 0) {
      world.hazards.push({ x: e.x, y: e.y + e.r * 0.4, r: 26 + e.r * 0.5, t: 4.5, max: 4.5, dmg: e.dmg * 0.35 });
      e.poisonCd = 0.9;
    }
  }

  if (e.slowT > 0) { vx *= 0.5; vy *= 0.5; }
  const kbRes = D.ai === 'tank' || D.ai === 'guard' ? 0.35 : 1;
  e.x += (vx + e.kbx * kbRes) * dt;
  e.y += (vy + e.kby * kbRes) * dt;
  const decay = Math.min(1, 9 * dt);
  e.kbx -= e.kbx * decay; e.kby -= e.kby * decay;
  clampWorld(e);
  if (D.ai !== 'fly' && D.ai !== 'phase') resolveObstacles(e);

  e.biteCd = (e.biteCd || 0) - dt;
  if (e.biteHit > 0) e.biteHit -= dt;
  const touching = (D.ai !== 'stalk' || e.mode === 'dash') && e.mode !== 'under' && e.mode !== 'emerge' && e.mode !== 'fadeout' && !(e.stunT > 0);
  if (BITE_AIS.has(D.ai)) {
    // Mordedores só ferem no bote (depois do aviso)
    if (D.dmg > 0 && e.hp > 0 && touching && e.biteHit > 0 && d < e.r + P.r + 8) { hurtPlayer(e.dmg * 1.15, e); e.biteHit = 0; }
  } else if (D.dmg > 0 && e.hp > 0 && touching && d < e.r + P.r - 2) hurtPlayer(e.dmg, e);
}

// ---------- Chefões ----------
function bossStartAttack(b) {
  // Nunca repete o mesmo ataque duas vezes seguidas
  const options = b.D.attacks.concat(extraAttacks(b)).filter(a => a !== b.lastAttack);
  const atk = pick(options.length ? options : b.D.attacks);
  b.attack = atk;
  b.lastAttack = atk;
  b.mode = 'windup';
  const fast = b.enraged ? 0.75 : 1;
  const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy) || 1;
  if (EXTRA_ATK[atk]) { b.modeT = EXTRA_ATK[atk].windup * fast; Snd.play('warn'); }
  if (atk === 'radial') { b.modeT = 0.7 * fast; world.telegraphs.push({ kind: 'ring', x: b.x, y: b.y, r: b.r + 30, t: b.modeT, max: b.modeT, follow: b }); }
  if (atk === 'spiral') { b.modeT = 0.5 * fast; }
  if (atk === 'summon') { b.modeT = 0.6 * fast; }
  if (atk === 'charge') {
    b.modeT = 0.75 * fast; b.dx = dx / d; b.dy = dy / d;
    world.telegraphs.push({ kind: 'line', x1: b.x, y1: b.y, x2: b.x + b.dx * 560, y2: b.y + b.dy * 560, w: b.r * 1.6, t: b.modeT, max: b.modeT });
  }
  if (atk === 'jump') {
    b.modeT = 0.35 * fast;
    b.jx0 = b.x; b.jy0 = b.y;
    b.jx1 = clamp(P.x, b.r, world.w - b.r); b.jy1 = clamp(P.y, b.r, world.h - b.r);
    world.telegraphs.push({ kind: 'circle', x: b.jx1, y: b.jy1, r: 130, t: b.modeT + 0.9, max: b.modeT + 0.9 });
  }
}

function bossExecute(b) {
  const ph = b.enraged;
  if (EXTRA_ATK[b.attack]) { EXTRA_ATK[b.attack].go(b); b.mode = 'recover'; b.modeT = 0.8; return; }
  switch (b.attack) {
    case 'radial': {
      const n = ph ? 24 : 16, off = rand(0, TAU);
      for (let i = 0; i < n; i++) shoot(b, off + i / n * TAU, 240, b.dmg * 0.7, b.D.pal.accent, 8);
      if (ph) for (let i = 0; i < n; i++) shoot(b, off + (i + 0.5) / n * TAU, 170, b.dmg * 0.7, b.D.pal.eye, 7);
      shake(0.25, 6);
      Snd.play('bossShot');
      b.mode = 'recover'; b.modeT = 0.55;
      break;
    }
    case 'spiral':
      b.mode = 'spiral'; b.modeT = 2.4; b.acc = 0; b.ang = rand(0, TAU);
      Snd.play('bossShot');
      break;
    case 'summon': {
      const n = ph ? 6 : 4;
      const type = b.D.summon || world.Z.enemies[0];
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU;
        const e = makeEnemy(type, clamp(b.x + Math.cos(a) * (b.r + 45), 40, world.w - 40), clamp(b.y + Math.sin(a) * (b.r + 45), 40, world.h - 40), ph && i === 0);
        world.enemies.push(e);
        burst(e.x, e.y, b.D.pal.eye, 12, 160, true);
      }
      Snd.play('summon');
      b.mode = 'recover'; b.modeT = 0.5;
      break;
    }
    case 'charge':
      b.mode = 'charge'; b.modeT = 0.6; b.charges = ph ? 2 : 1;
      Snd.play('charge');
      break;
    case 'jump':
      b.mode = 'jump'; b.modeT = 0; b.jumpDur = ph ? 0.75 : 0.9;
      break;
  }
}

function updateBoss(b, dt) {
  b.t += dt;
  b.fightT += dt;
  b.spawnT = Math.max(0, b.spawnT - dt);
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy) || 1;

  switch (b.mode) {
    case 'chase': {
      const sp = b.speed * (b.enraged ? 1.3 : 1);
      b.x += dx / d * sp * dt; b.y += dy / d * sp * dt;
      b.cd -= dt;
      if (b.cd <= 0) bossStartAttack(b);
      break;
    }
    case 'windup':
      b.modeT -= dt;
      if (b.modeT <= 0) bossExecute(b);
      break;
    case 'charge':
      b.x += b.dx * b.speed * 6.2 * dt; b.y += b.dy * b.speed * 6.2 * dt;
      if (Math.random() < 0.7) burst(b.x, b.y + b.r * 0.5, b.D.pal.dark, 2, 60);
      b.modeT -= dt;
      if (b.modeT <= 0) {
        b.charges--;
        if (b.charges > 0) {
          const dd = Math.hypot(P.x - b.x, P.y - b.y) || 1;
          b.dx = (P.x - b.x) / dd; b.dy = (P.y - b.y) / dd;
          world.telegraphs.push({ kind: 'line', x1: b.x, y1: b.y, x2: b.x + b.dx * 560, y2: b.y + b.dy * 560, w: b.r * 1.6, t: 0.45, max: 0.45 });
          b.mode = 'pause'; b.modeT = 0.45;
        } else { b.mode = 'recover'; b.modeT = 0.7; }
      }
      break;
    case 'pause':
      b.modeT -= dt;
      if (b.modeT <= 0) { b.mode = 'charge'; b.modeT = 0.55; Snd.play('charge'); }
      break;
    case 'jump': {
      b.modeT += dt;
      const p = Math.min(1, b.modeT / b.jumpDur);
      b.x = b.jx0 + (b.jx1 - b.jx0) * p;
      b.y = b.jy0 + (b.jy1 - b.jy0) * p;
      b.z = Math.sin(p * Math.PI) * 150;
      if (p >= 1) {
        b.z = 0;
        shake(0.45, 12);
        burst(b.x, b.y, b.D.pal.body, 34, 320);
        burst(b.x, b.y, b.D.pal.dark, 20, 200);
        Snd.play('slam');
        if (Math.hypot(P.x - b.x, P.y - b.y) < 130 + P.r) hurtPlayer(b.dmg * 1.4, b);
        const n = b.enraged ? 14 : 8;
        for (let i = 0; i < n; i++) shoot(b, i / n * TAU, 210, b.dmg * 0.6, b.D.pal.accent, 7);
        b.mode = 'recover'; b.modeT = 0.7;
      }
      break;
    }
    case 'spiral':
      b.modeT -= dt; b.acc += dt;
      while (b.acc > 0.065) {
        b.acc -= 0.065;
        shoot(b, b.ang, 220, b.dmg * 0.6, b.D.pal.accent, 7);
        shoot(b, b.ang + Math.PI, 220, b.dmg * 0.6, b.D.pal.accent, 7);
        if (b.enraged) shoot(b, b.ang + Math.PI / 2, 220, b.dmg * 0.6, b.D.pal.eye, 7);
        b.ang += 0.31;
      }
      if (b.modeT <= 0) { b.mode = 'recover'; b.modeT = 0.6; }
      break;
    case 'recover':
      b.modeT -= dt;
      if (b.modeT <= 0) { b.mode = 'chase'; b.cd = b.enraged ? rand(0.8, 1.3) : rand(1.5, 2.2); }
      break;
  }
  b.x += b.kbx * dt; b.y += b.kby * dt;
  const decay = Math.min(1, 12 * dt);   // independente da taxa de quadros
  b.kbx -= b.kbx * decay; b.kby -= b.kby * decay;
  clampWorld(b);
  if (b.z < 20 && Math.hypot(P.x - b.x, P.y - b.y) < b.r + P.r - 4) hurtPlayer(b.dmg, b);
}

// ---------- Projéteis, avisos, perigos, corpos e itens no chão ----------
function updateProjectiles(dt) {
  const list = world.projectiles;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (Math.hypot(P.x - p.x, P.y - p.y) < p.r + P.r - 3) {
      if (P.dodgeT > 0 && P.invuln <= 0) perfectDodge();
      if (P.dodgeT > 0 || P.dashT > 0) continue;
      hurtPlayer(p.dmg, p);
      if (p.slow) { P.slowT = 1.6; addText(P.x, P.y - 50, 'Lento!', '#e8e8f0', 14); }
      burst(p.x, p.y, p.color, 6, 100, true);
      list.splice(i, 1);
      continue;
    }
    // Obstáculos bloqueiam tiros: dá para usar o cenário como cobertura
    if (pointInObstacle(p.x, p.y)) {
      burst(p.x, p.y, p.color, 4, 80, true);
      list.splice(i, 1);
      continue;
    }
    if (p.life <= 0 || p.x < -20 || p.y < -20 || p.x > world.w + 20 || p.y > world.h + 20) list.splice(i, 1);
  }
  for (let i = world.telegraphs.length - 1; i >= 0; i--) {
    const t = world.telegraphs[i];
    t.t -= dt;
    if (t.follow) { t.x = t.follow.x; t.y = t.follow.y; }
    if (t.t <= 0) world.telegraphs.splice(i, 1);
  }
}

function updateHazards(dt) {
  for (let i = world.bolts.length - 1; i >= 0; i--) { world.bolts[i].t -= dt; if (world.bolts[i].t <= 0) world.bolts.splice(i, 1); }
  const hz = world.hazards;
  for (let i = hz.length - 1; i >= 0; i--) {
    const h = hz[i];
    h.t -= dt;
    if (h.t <= 0) { hz.splice(i, 1); continue; }
    if (Math.hypot((P.x - h.x) / 1, (P.y + 8 - h.y) / 0.7) < h.r) hurtPlayer(h.dmg, { x: h.x, y: h.y, poison: true });
  }
  const bombs = world.bombs;
  for (let i = bombs.length - 1; i >= 0; i--) {
    const b = bombs[i];
    b.t -= dt;
    if (b.t > 0) continue;
    burst(b.x, b.y, b.color || '#ff7a2a', 34, 340, true);
    burst(b.x, b.y, b.color ? '#d8d0c0' : '#ffd84a', 16, 200, true);
    shake(0.35, 10);
    Snd.play(b.color ? 'rockFall' : 'explode');
    if (Math.hypot(P.x - b.x, P.y - b.y) < b.r + P.r) hurtPlayer(b.dmg, b);
    bombs.splice(i, 1);
  }
}

// Partículas da morte, uma por tipo de inimigo
const CORPSE_TIME = 0.8;
function deathBurst(e) {
  const look = e.D.look, n = e.isBoss ? 3 : 1;
  const piece = (color, count, speed, size, grav, glow) => {
    for (let i = 0; i < count * n; i++) {
      const a = rand(0, TAU), v = rand(speed * 0.4, speed);
      particles.push({ x: e.x + rand(-e.r, e.r) * 0.5, y: e.y - e.r * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.6, life: rand(0.5, 0.9), max: 0.9, color, size: size * rand(0.7, 1.3), grav, glow });
    }
  };
  if (look === 'slime' || look === 'mushroom' || look === 'twin') piece(e.D.pal.body, 18, 200, 5, 500);          // respingos
  else if (look === 'skeleton' || look === 'mummy') piece('#d8d0c0', 14, 240, 4, 700);       // ossos e faixas
  else if (look === 'golem' || look === 'knight' || look === 'sentinel') piece('#6a6478', 16, 220, 6, 800);           // pedras / pedaços de armadura
  else if (look === 'ghost' || look === 'cultist' || look === 'stalker') piece(e.D.pal.eye, 20, 120, 4, -120, true); // alma subindo
  else piece(e.D.pal.dark || '#3a1a1a', 10, 180, 4, 600);
}
function vibrate(ms) {
  if (Input.isTouch && S.settings.vibrate !== false && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) {} }
}

function updateCorpses(dt) {
  for (let i = world.corpses.length - 1; i >= 0; i--) {
    world.corpses[i].t -= dt;
    if (world.corpses[i].t <= 0) world.corpses.splice(i, 1);
  }
}

function collectPickup(p) {
  if (p.kind === 'coin') {
    S.coins += p.value;
    questEvent('coins', null, p.value);
    return true;
  }
  if (p.kind === 'potion') { addPotions(1); return true; }
  if (p.kind === 'fragment') { S.fragments++; return true; }
  return addToInventory(p.item);
}

function updatePickups(dt) {
  const list = world.pickups;
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.t += dt;
    p.delay -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    const f = 1 - Math.min(1, 6 * dt);
    p.vx *= f; p.vy *= f;
    p.x = clamp(p.x, 10, world.w - 10); p.y = clamp(p.y, 10, world.h - 10);
    if (p.delay > 0) continue;
    const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (p.kind === 'coin' && d < 150) {
      const s = 560 * (1 - d / 190) + 120;
      p.x += dx / d * s * dt; p.y += dy / d * s * dt;
    }
    if (d < P.r + 12) {
      if (!collectPickup(p)) {
        if (P.fullMsgT <= 0) { addText(P.x, P.y - 40, 'Inventário cheio!', '#ff8a8a', 15); P.fullMsgT = 1.5; }
        continue;
      }
      if (p.kind === 'coin') {
        addText(P.x + rand(-10, 10), P.y - 30, `+${p.value}`, '#ffd84a', 13);
        Snd.play('coin');
      } else if (p.kind === 'fragment') {
        addText(P.x, P.y - 40, `+1 Fragmento (${S.fragments})`, '#d8a8ff', 15);
        Snd.play('rare');
      } else if (p.kind === 'potion') {
        addText(P.x, P.y - 36, S.potionStash && S.potions >= BELT ? '+1 Poção (guardada)' : '+1 Poção', '#6aff8a', 15);
        Snd.play('pickup');
      } else {
        const R = RARITIES[p.item.rarity];
        addText(P.x, P.y - 44, itemDisplayName(p.item), R.color, 15);
        Snd.play(p.item.rarity >= 2 ? 'rare' : 'pickup');
        if (p.item.rarity === 3) S.stats.legendaries++;
        if (p.item.rarity >= 2) toast(`${ico(itemIcon(p.item))} Item ${R.name.toLowerCase()}: <b style="color:${R.color}">${p.item.name}</b>`, R.color);
        saveGame();
      }
      list.splice(i, 1);
    }
  }
}

// Faíscas saindo na direção do golpe (impacto)
function hitSparks(x, y, ang, crit) {
  const n = crit ? 14 : 7;
  for (let i = 0; i < n; i++) {
    const a = ang + rand(-0.6, 0.6), v = rand(220, crit ? 520 : 380);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.12, 0.25), max: 0.25, color: crit ? '#ffd84a' : '#fff4d8', size: rand(1.5, 2.8), glow: true, streak: true });
  }
  if (crit) { Game.critFlash = 0.08; vibrate(25); }
}
