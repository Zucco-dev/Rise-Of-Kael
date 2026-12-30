/* =========================================================
   RISE OF KAEL — moves.js
   Esquiva perfeita (câmera lenta + contra-ataque), talentos
   que mudam o jeito de jogar e os inimigos especiais de zona
   ========================================================= */

// ---------- Esquiva perfeita ----------
const PERFECT = { slow: 1, slowReflexo: 2, scale: 0.28, counter: 1.8, cd: 2.5, window: 0.24, mult: 1.6 };

// Velocidade do mundo: o Kael continua normal enquanto o resto fica lento
function worldTimeScale() { return P.slowmoT > 0 ? PERFECT.scale : 1; }

// Existe um golpe prestes a acertar o Kael neste instante?
function threatNear() {
  for (const e of world.enemies) {
    if (e.hp <= 0 || e.stunT > 0) continue;
    const dx = P.x - e.x, dy = P.y - e.y, d = Math.hypot(dx, dy) || 1, touch = e.r + P.r;
    if (d < touch + 34 && ((e.bite > 0 && e.bite < PERFECT.window) || e.biteHit > 0)) return true;
    const aimed = (e.dx * dx + e.dy * dy) / d > 0.6;
    if (aimed && e.mode === 'dash' && d < touch + 90) return true;
    if (aimed && e.mode === 'windup' && e.modeT < 0.15 && d < touch + 60) return true;
    if (e.mode === 'emerge' && e.modeT < PERFECT.window && Math.hypot(P.x - e.ex, P.y - e.ey) < 70 + P.r) return true;
  }
  for (const p of world.projectiles) {
    const dx = P.x - p.x, dy = P.y - p.y, d = Math.hypot(dx, dy) || 1, sp = Math.hypot(p.vx, p.vy) || 1;
    if (d < p.r + P.r + sp * 0.2 && (p.vx * dx + p.vy * dy) / (d * sp) > 0.85) return true;
  }
  for (const b of world.bombs) if (b.t < PERFECT.window && Math.hypot(P.x - b.x, P.y - b.y) < b.r + P.r) return true;
  for (const s of world.strikes) if (s.t < PERFECT.window && segDist(P.x, P.y, s.x1, s.y1, s.x2, s.y2) < s.w / 2 + P.r) return true;
  const b = world.boss;
  if (b && b.hp > 0) {
    const dx = P.x - b.x, dy = P.y - b.y, d = Math.hypot(dx, dy) || 1;
    if (b.mode === 'charge' && (b.dx * dx + b.dy * dy) / d > 0.6 && d < b.r + P.r + 130) return true;
    if (b.mode === 'jump') for (const t of world.telegraphs) if (t.kind === 'circle' && t.r === 130 && t.t < PERFECT.window && Math.hypot(P.x - t.x, P.y - t.y) < t.r + P.r) return true;
  }
  return false;
}

function perfectDodge() {
  if (P.perfectCd > 0) return;
  const reflexo = talentRank('reflexo') > 0;
  P.perfectCd = PERFECT.cd;
  P.slowmoT = reflexo ? PERFECT.slowReflexo : PERFECT.slow;
  P.counterT = P.slowmoT + PERFECT.counter - PERFECT.slow;
  P.invuln = Math.max(P.invuln, 0.35);
  if (reflexo) for (const id in P.skillCd) P.skillCd[id] = Math.max(0, P.skillCd[id] - 3);
  addText(P.x, P.y - 52, 'Esquiva perfeita!', '#8ad7ff', 22);
  burst(P.x, P.y, '#8ad7ff', 22, 260, true);
  screenFlash('rgba(120,200,255,0.18)', 0.12);
  vibrate(25);
  Snd.play('perfect');
  if (!S.perfectSeen) {
    S.perfectSeen = true;
    toast(`${ico('bolt')} <b>Esquiva perfeita!</b> Você desviou na hora exata: tudo fica lento. Ataque agora para um <b>contra-ataque</b> crítico.`, '#8ad7ff');
  }
}

// ---------- Talentos especiais ----------
const REVIDE_CD = 4, FOLEGO_CD = 90;

// Chamado quando sai um Golpe Final
function onFinisher(ang) {
  const fire = talentRank('brasas');
  if (fire) {
    for (let i = 0; i < 3; i++) {
      const d = 34 + i * 34;
      world.fires.push({ x: P.x + Math.cos(ang) * d, y: P.y + Math.sin(ang) * d, r: 30, t: 3, max: 3, tick: 0.15 * i, dmg: P.st.dmg * 0.12 * fire });
    }
    Snd.play('fire');
  }
  if (talentRank('vendaval')) {
    world.blades.push({ x: P.x, y: P.y, vx: Math.cos(ang) * 560, vy: Math.sin(ang) * 560, ang, t: 0.6, hit: new Set(), dmg: P.st.dmg * 0.8 });
  }
}
// Chamado no começo de cada esquiva
function onDodge() {
  const r = talentRank('eco');
  if (r) world.echoes.push({ x: P.x, y: P.y, t: 0.5, fx: P.face.x >= 0 ? 1 : -1, dmg: P.st.dmg * [0.4, 0.7, 1][r - 1] });
}
// Chamado quando o Kael leva dano. Devolve true se ele escapou da morte.
function onHurt() {
  const r = talentRank('revide');
  if (r && !(P.revideCd > 0) && P.hp > 0) {
    P.revideCd = REVIDE_CD;
    areaHit(P.x, P.y, 115, P.st.dmg * 0.5 * r, '#6aa8ff', 420);
    world.rings.push({ x: P.x, y: P.y, r: 115, t: 0.3, max: 0.3, color: '#6aa8ff' });
    Snd.play('wave');
  }
  if (P.hp <= 0 && talentRank('folego') && !(P.folegoCd > 0)) {
    P.folegoCd = FOLEGO_CD;
    P.hp = P.st.maxHp * 0.25;
    P.invuln = 2;
    addText(P.x, P.y - 54, 'Último Fôlego!', '#ffd84a', 24);
    burst(P.x, P.y, '#ffd84a', 40, 320, true);
    world.rings.push({ x: P.x, y: P.y, r: 150, t: 0.5, max: 0.5, color: '#ffd84a' });
    Snd.play('rescue');
    return true;
  }
  return false;
}
function areaHit(x, y, r, dmg, color, push = 0, burn = false) {
  for (const e of [...allTargets()]) {
    if (e.hp <= 0 || (e.z || 0) > 30) continue;
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    if (d > r + e.r) continue;
    // Fogos sobrepostos não somam: cada inimigo queima uma vez por meio segundo
    if (burn) { if (world.t < (e.burnAt || 0)) continue; e.burnAt = world.t + 0.48; }
    if (push && !e.isBoss) { e.kbx = dx / d * push; e.kby = dy / d * push; }
    dealDamage(e, Math.max(1, Math.round(dmg * rand(0.9, 1.1))), false, color);
  }
}

function updateMoves(dt) {
  const tick = k => { if (P[k] > 0) P[k] -= dt; };
  ['slowmoT', 'counterT', 'perfectCd', 'revideCd', 'folegoCd'].forEach(tick);
  for (let i = world.fires.length - 1; i >= 0; i--) {
    const f = world.fires[i];
    f.t -= dt; f.tick -= dt;
    if (f.t <= 0) { world.fires.splice(i, 1); continue; }
    if (f.tick <= 0) { f.tick = 0.1; areaHit(f.x, f.y, f.r, f.dmg, '#ff9a2e', 0, true); }
    if (Math.random() < 0.25) particles.push({ x: f.x + rand(-f.r, f.r) * 0.7, y: f.y + rand(-6, 6), vx: rand(-10, 10), vy: rand(-70, -30), life: 0.45, max: 0.45, color: '#ffb04a', size: 3, glow: true });
  }
  for (let i = world.blades.length - 1; i >= 0; i--) {
    const b = world.blades[i];
    b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const e of [...allTargets()]) {
      if (b.hit.has(e) || e.hp <= 0 || (e.z || 0) > 30 || Math.hypot(e.x - b.x, e.y - b.y) > 30 + e.r) continue;
      b.hit.add(e);
      dealDamage(e, Math.max(1, Math.round(b.dmg * rand(0.9, 1.1))), false, '#bfe8ff');
    }
    if (b.t <= 0) world.blades.splice(i, 1);
  }
  for (let i = world.echoes.length - 1; i >= 0; i--) {
    const c = world.echoes[i];
    c.t -= dt;
    if (c.t > 0) continue;
    const cr = c.r || 80, cc = c.ice ? '#8ad7ff' : '#b46bff';
    areaHit(c.x, c.y, cr, c.dmg, c.ice ? '#bfeaff' : '#c89bff', 200);
    burst(c.x, c.y, cc, 20, 260, true);
    world.rings.push({ x: c.x, y: c.y, r: cr, t: 0.25, max: 0.25, color: cc });
    Snd.play('puff');
    world.echoes.splice(i, 1);
  }
  for (let i = world.rings.length - 1; i >= 0; i--) { world.rings[i].t -= dt; if (world.rings[i].t <= 0) world.rings.splice(i, 1); }
}

// Desenhado no chão, por baixo dos personagens
function drawMovesGround() {
  for (const f of world.fires) {
    const a = Math.min(1, f.t, (f.max - f.t) * 6);
    ctx.globalAlpha = a * 0.55;
    ctx.fillStyle = '#5a1a08'; ellipse(f.x, f.y, f.r, f.r * 0.6);
    ctx.globalAlpha = a * 0.9;
    for (let i = 0; i < 4; i++) flame(f.x + Math.sin(i * 2.1 + f.x) * f.r * 0.55, f.y + Math.cos(i * 1.7) * f.r * 0.25, 0.8);
    ctx.globalAlpha = 1;
    addGlow(f.x, f.y - 6, f.r * 1.5, '#ff7a2a', 0.35 * a);
    addLight(f.x, f.y, 90, 0.5 * a);
  }
  for (const r of world.rings) {
    const k = 1 - r.t / r.max;
    ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.color; ctx.lineWidth = 8 * (1 - k) + 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * k, r.r * k * 0.75, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    addGlow(r.x, r.y, r.r * k, r.color, 0.3 * (1 - k));
  }
  drawSkillsGround();
  for (const c of world.echoes) {
    if (c.ice) continue;
    ctx.save(); ctx.globalAlpha = 0.55 + Math.sin(c.t * 40) * 0.2;
    ctx.fillStyle = '#3a1e6a'; ellipse(c.x, c.y - 2, 9, 14); circle(c.x, c.y - 20, 7);
    ctx.restore();
    addGlow(c.x, c.y - 8, 34, '#b46bff', 0.5);
  }
  for (const b of world.blades) {
    ctx.save(); ctx.translate(b.x, b.y - 4); ctx.rotate(b.ang);
    ctx.globalAlpha = Math.min(1, b.t * 4); ctx.lineCap = 'round';
    if (b.dagger) { Poly([14, 0, 0, -4, -12, -1.5, -12, 1.5, 0, 4], '#d8e0f0', 1.2); ctx.restore(); addGlow(b.x, b.y, 20, '#bfe8ff', 0.4); continue; }
    ctx.strokeStyle = '#bfe8ff'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(-22, 0, 34, -0.9, 0.9); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(-22, 0, 36, -0.7, 0.7); ctx.stroke();
    ctx.restore();
    addGlow(b.x, b.y, 44, '#8ad7ff', 0.45);
  }
  if (P.counterT > 0) {
    addGlow(P.x, P.y - 6, 46, '#8ad7ff', 0.45 + Math.sin(Game.time * 14) * 0.15);
    addLight(P.x, P.y, 130, 0.6);
  }
}
// Borda azulada na tela enquanto o tempo está lento
function drawSlowmo() {
  if (!(P.slowmoT > 0) || Game.state !== 'playing') return;
  const a = Math.min(1, P.slowmoT * 3) * 0.4;
  const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.65);
  g.addColorStop(0, 'rgba(60,130,220,0)'); g.addColorStop(1, `rgba(40,100,200,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---------- Inimigos especiais ----------
const GUARD_ARC = 1.05;       // metade do ângulo coberto pelo escudo
const REGEN_WAIT = 2.5;       // segundos sem apanhar para o Devorador começar a se curar
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Roda a cada quadro para todos os inimigos, antes da IA de movimento
function updateSpecial(e, dt, d, dx, dy) {
  const D = e.D;
  if (e.immuneT > 0) e.immuneT -= dt;
  e.sinceHit = (e.sinceHit === undefined ? 99 : e.sinceHit) + dt;
  // Dica na primeira vez que o jogador encontra um inimigo com truque
  if (D.tip && d < 300 && !(S.tipsSeen = S.tipsSeen || {})[e.type]) {
    S.tipsSeen[e.type] = true;
    toast(`${ico('skull')} <b>${D.name}</b><br><small>${D.tip}</small>`, '#ffb04a');
  }
  if (D.regen && e.hp < e.maxHp && e.sinceHit > REGEN_WAIT) {
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * D.regen * dt);
    e.regenShow = 0.2;
    if (Math.random() < 0.3) particles.push({ x: e.x + rand(-e.r, e.r), y: e.y + rand(-e.r, 4), vx: 0, vy: rand(-60, -30), life: 0.6, max: 0.6, color: '#6aff8a', size: 3, glow: true });
  } else if (e.regenShow > 0) e.regenShow -= dt;
  if (D.ai === 'guard') {
    if (e.gAng === undefined) e.gAng = Math.atan2(dy, dx);
    e.guardBroken = Math.max(0, (e.guardBroken || 0) - dt);
    if (!(e.stunT > 0) && !(e.guardBroken > 0)) e.gAng += clamp(angDiff(Math.atan2(dy, dx), e.gAng), -1.7 * dt, 1.7 * dt);
  }
  if (D.ai === 'stalk') {
    const seen = e.sinceHit < 1.5 || e.mode !== 'idle' || e.stunT > 0;
    const goal = seen ? 1 : 0.07;
    e.vis = e.vis === undefined ? goal : e.vis + clamp(goal - e.vis, -1.6 * dt, 7 * dt);
  }
}

// Espreitador: ronda invisível, aparece para dar o bote e fica exposto depois
function stalkAI(e, dt, d, nx, ny) {
  if (e.mode === 'windup') {
    e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'dash'; e.modeT = 0.3; Snd.play('dash'); }
    return [0, 0];
  }
  if (e.mode === 'dash') {
    e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'exposed'; e.modeT = 1.3; }
    return [e.dx * e.speed * 4, e.dy * e.speed * 4];
  }
  if (e.mode === 'exposed') {
    e.modeT -= dt;
    if (e.modeT <= 0) { e.mode = 'idle'; e.cd = rand(1.6, 2.6); }
    return [-nx * e.speed * 0.25, -ny * e.speed * 0.25];
  }
  if (e.cd <= 0 && d < 165) {
    e.mode = 'windup'; e.modeT = 0.5; e.dx = nx; e.dy = ny;
    world.telegraphs.push({ kind: 'line', x1: e.x, y1: e.y, x2: e.x + nx * 170, y2: e.y + ny * 170, w: e.r * 1.2, t: 0.5, max: 0.5, thin: true });
    Snd.play('phase');
    return [0, 0];
  }
  // Rodeia o Kael a uma certa distância até a hora do bote
  const want = e.cd <= 0 ? 0 : 150, pull = clamp((d - want) / 80, -1, 1);
  return [(nx * pull - ny * e.strafe * 0.7) * e.speed, (ny * pull + nx * e.strafe * 0.7) * e.speed];
}

// Sentinela: o escudo segura golpes normais pela frente. Devolve true se bloqueou.
function guardBlocks(e) {
  if (e.D.ai !== 'guard' || e.guardBroken > 0 || e.stunT > 0) return false;
  if (Math.abs(angDiff(Math.atan2(P.y - e.y, P.x - e.x), e.gAng || 0)) > GUARD_ARC) return false;
  if (P.swing !== 'normal' || wieldType() === 'Machado') {
    // Golpe Final, contra-ataque e habilidades quebram a guarda
    e.guardBroken = 2.5;
    addText(e.x, e.y - e.r - 30, 'Guarda quebrada!', '#ffd84a', 16);
    burst(e.x, e.y, '#ffd84a', 16, 240, true);
    Snd.play('shield');
    return false;
  }
  addText(e.x, e.y - e.r - 20, 'Bloqueado', '#b8c4d8', 13);
  burst(e.x + Math.cos(e.gAng) * e.r, e.y + Math.sin(e.gAng) * e.r, '#ffe8a0', 6, 160, true);
  P.kbx -= Math.cos(e.gAng + Math.PI) * 160; P.kby -= Math.sin(e.gAng + Math.PI) * 160;
  Snd.play('anvil');
  return true;
}

// Slime Gêmeo: ao morrer vira dois menores
function splitEnemy(e) {
  if (!e.D.split || e.mini) return;
  for (const s of [-1, 1]) {
    const m = makeEnemy(e.type, clamp(e.x + s * e.r * 0.7, 40, world.w - 40), e.y, false, { hp: 0.4 * e.maxHp / e.D.hp, dmg: 0.7 * e.dmg / e.D.dmg, reward: (e.reward || 1) * 0.3 });
    m.mini = true; m.r = e.r * 0.62; m.speed *= 1.35; m.spawnT = 0; m.immuneT = 0.35; m.kbx = s * 420;
    P.hitSet.add(m);
    world.enemies.push(m);
  }
  addText(e.x, e.y - e.r - 26, 'Dividiu!', '#6ae0d0', 16);
  Snd.play('puff');
}

LOOKS.twin = (e, C2, fx) => {
  if (e.mini) return LOOKS.slime(e, C2, fx);
  const sq = 1 + Math.sin(e.t * 9) * 0.1, lift = Math.max(0, Math.sin(e.t * 9)) * 3;
  // Dois corpos grudados, cada um com seu núcleo
  shape(C2.body, () => {
    ctx.moveTo(-18 * sq, 6 - lift);
    ctx.bezierCurveTo(-20 * sq, -20 - lift, -4, -20 - lift, 0, -9 - lift);
    ctx.bezierCurveTo(4, -20 - lift, 20 * sq, -20 - lift, 18 * sq, 6 - lift);
    ctx.quadraticCurveTo(9, 13 - lift, 0, 8 - lift);
    ctx.quadraticCurveTo(-9, 13 - lift, -18 * sq, 6 - lift);
  });
  line(0, -8 - lift, 0, 7 - lift, C2.dark, 1.6);
  for (const s of [-1, 1]) {
    ctx.fillStyle = C2.accent; circle(s * 9, 2 - lift, 3.4);
    ctx.fillStyle = C2.eye; ellipse(s * 9 - 2.5, -7 - lift, 2, 2.6); ellipse(s * 9 + 2.5, -7 - lift, 2, 2.6);
    ctx.fillStyle = '#000'; circle(s * 9 - 2.5, -6.5 - lift, 1); circle(s * 9 + 2.5, -6.5 - lift, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ellipse(s * 11, -12 - lift, 3, 1.6);
  }
  return -20 - lift;
};
LOOKS.stalker = (e, C2, fx) => {
  const step = Math.sin(e.t * 12) * 3, crouch = e.mode === 'windup' ? 4 : 0;
  line(-5, 2, -8 + step, 12, C2.dark, 3); line(4, 2, 8 - step, 12, C2.dark, 3);
  // Manto rasgado
  Poly([-10, 7, -7, -12 + crouch, 0, -19 + crouch, 8, -12 + crouch, 11, 7, 6, 3, 2, 9, -3, 3], C2.body, 1.4);
  // Garras
  const reach = e.mode === 'dash' ? 9 : 0;
  for (const s of [-1, 1]) {
    const hx = s * 9 + (9 + reach) * fx * (s === fx ? 1 : 0.4), hy = -2 + crouch;
    line(s * 6, -9 + crouch, hx, hy, C2.dark, 3);
    for (let i = -1; i <= 1; i++) line(hx, hy, hx + 7 * fx, hy + i * 3.5 + 1, C2.accent, 1.5);
  }
  C(2 * fx, -20 + crouch, 7, C2.dark, 1.3);
  ctx.fillStyle = C2.eye;
  for (const q of [[1, -22], [5, -21], [3, -18]]) circle(q[0] * fx + 1 * fx, q[1] + crouch, 1.4);
  return -30 + crouch;
};
LOOKS.ghoul = (e, C2, fx) => {
  const chew = Math.abs(Math.sin(e.t * 5)) * 3, step = Math.sin(e.t * 7) * 2;
  line(-8, 6, -9 + step, 14, C2.dark, 6); line(8, 6, 9 - step, 14, C2.dark, 6);
  line(-13, -10, -19, 4 + step, C2.dark, 6); line(13, -10, 19, 4 - step, C2.dark, 6);
  E(0, -6, 17, 16, C2.body);
  // Bocarra na barriga
  ctx.fillStyle = '#1a0606'; ellipse(0, -1, 11, 4 + chew);
  ctx.fillStyle = '#e8dcc0';
  for (let i = -4; i <= 4; i += 2) {
    ctx.beginPath(); ctx.moveTo(i * 2.2 - 2, -4 - chew); ctx.lineTo(i * 2.2, 0 - chew * 0.4); ctx.lineTo(i * 2.2 + 2, -4 - chew); ctx.fill();
    ctx.beginPath(); ctx.moveTo(i * 2.2 - 2, 2 + chew); ctx.lineTo(i * 2.2, -1 + chew * 0.6); ctx.lineTo(i * 2.2 + 2, 2 + chew); ctx.fill();
  }
  C(3 * fx, -21, 6.5, C2.dark, 1.3);
  ctx.fillStyle = C2.eye; circle(1 * fx, -22, 1.6); circle(6 * fx, -22, 1.6);
  ctx.fillStyle = C2.accent; circle(-9, -13, 2.4); circle(10, -10, 1.9); circle(-11, -4, 1.7);
  if (e.regenShow > 0) addGlow(e.x, e.y - 6, e.r * 2.2, '#6aff8a', 0.5);
  return -30;
};
LOOKS.sentinel = (e, C2, fx) => {
  const a = e.gAng === undefined ? 0.5 : e.gAng, broken = e.guardBroken > 0;
  const shield = () => {
    const sx = Math.cos(a) * (broken ? 8 : 15), sy = -6 + Math.sin(a) * 8 + (broken ? 9 : 0);
    const w = 4 + Math.abs(Math.sin(a)) * 7;
    ctx.save(); ctx.translate(sx, sy); if (broken) ctx.rotate(0.7 * fx);
    R(-w, -15, w * 2, 28, 3, C2.accent, 1.8);
    ctx.fillStyle = C2.dark; ctx.fillRect(-w * 0.18, -12, w * 0.36, 22); ctx.fillRect(-w * 0.75, -4, w * 1.5, 3);
    ctx.fillStyle = C2.eye; circle(0, -2.5, 2);
    ctx.restore();
  };
  const back = Math.sin(a) < 0;
  if (back) shield();
  const top = LOOKS.knight(e, C2, fx);
  if (!back) shield();
  return top;
};
Object.assign(EYES, { twin: [0, -7], stalker: [4, -20], ghoul: [4, -22], sentinel: [0, -25] });
