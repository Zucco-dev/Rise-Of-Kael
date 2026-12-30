/* =========================================================
   RISE OF KAEL — skills.js
   As quatro habilidades novas e a escolha de quais usar:
   são 8 no total, mas só 4 espaços
   ========================================================= */

SKILLS.push(
  { id: 'leque', name: 'Leque de Adagas', icon: 'dagger', cd: 7, power: [1.3, 1.7, 2.1],
    desc: r => `Lança um leque de adagas que atravessam os inimigos (${[130, 170, 210][r - 1]}% de dano).`, r3: 'Rank 3: as adagas saem para todos os lados.' },
  { id: 'clone', name: 'Clone de Sombra', icon: 'moon', cd: 18, power: [0.7, 0.9, 1.1],
    desc: r => `Deixa uma sombra que luta sozinha por ${[5, 6, 7][r - 1]} segundos (${[70, 90, 110][r - 1]}% de dano por golpe).`, r3: 'Rank 3: a sombra explode ao sumir.' },
  { id: 'prisao', name: 'Prisão de Gelo', icon: 'sparkle', cd: 14, power: [1.2, 1.5, 1.9],
    desc: r => `Congela uma área por ${[2, 2.5, 3][r - 1]} segundos e causa ${[120, 150, 190][r - 1]}% de dano.`, r3: 'Rank 3: o gelo estoura no fim e fere de novo.' },
  { id: 'luz', name: 'Luz da Lanterna', icon: 'flame', cd: 24, power: [0.2, 0.28, 0.36],
    desc: r => `Finca a lanterna no chão por 5 segundos. Perto dela você recupera ${[20, 28, 36][r - 1]}% da vida.`, r3: 'Rank 3: dentro da luz você leva 30% menos dano.' },
);

// ---------- Espaços ----------
function equippedSkills() {
  const open = skillSlotsOpen(), out = [];
  const list = (S.loadout || []).filter((id, i, a) => skillRank(id) > 0 && a.indexOf(id) === i);
  for (const sk of SKILLS) if (list.length < Math.min(open, skillsLearned()) && skillRank(sk.id) > 0 && !list.includes(sk.id) && !S.loadoutSet) list.push(sk.id);
  for (let i = 0; i < SKILL_SLOTS.length; i++) out.push(SKILLS.find(s => s.id === list[i] && i < open) || null);
  return out;
}
function skillKeyOf(id) { const i = equippedSkills().findIndex(s => s && s.id === id); return i < 0 ? '' : String(i + 1); }
function toggleSkillSlot(id) {
  if (world.boss) { toast('Não dá para trocar habilidades no meio da luta com um chefe.', '#ff8a8a'); return; }
  const cur = equippedSkills().filter(Boolean).map(s => s.id);
  if (cur.includes(id)) S.loadout = cur.filter(x => x !== id);
  else if (cur.length >= skillSlotsOpen()) { toast(`Os ${skillSlotsOpen()} espaços estão cheios. Tire uma habilidade primeiro.`, '#ffd84a'); return; }
  else S.loadout = [...cur, id];
  S.loadoutSet = true;
  Snd.play('ui'); saveGame();
}
// Ao aprender: entra sozinha se houver espaço livre
function onSkillLearned(id) {
  const cur = equippedSkills().filter(Boolean).map(s => s.id);
  if (!cur.includes(id) && cur.length < skillSlotsOpen()) S.loadout = [...cur, id]; else S.loadout = cur;
}
function slotButtonHTML(sk) {
  if (!skillRank(sk.id)) return '';
  const k = skillKeyOf(sk.id);
  return `<button class="btn small-btn ${k ? 'learn' : ''}" data-action="slotSkill" data-key="${sk.id}">${k ? 'Tirar do espaço' : 'Usar'}</button>`;
}

// ---------- Efeitos ----------
Object.assign(SKILL_FX, {
  leque() {
    const a = aimPoint(), base = Math.atan2(a.y - P.y, a.x - P.x), all = skillRank('leque') >= 3, n = all ? 16 : 7, hit = new Set();
    P.face = { x: Math.cos(base), y: Math.sin(base) };
    for (let i = 0; i < n; i++) {
      const ang = all ? base + i / n * TAU : base + (i - 3) * 0.17;
      world.blades.push({ x: P.x, y: P.y, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, ang, t: 0.55, hit, dmg: P.st.dmg * skillPower('leque'), dagger: true });
    }
    Snd.play('dash');
  },
  clone() {
    const r = skillRank('clone');
    P.clone = { x: P.x, y: P.y, t: [5, 6, 7][r - 1], cd: 0.2, fx: P.face.x >= 0 ? 1 : -1, hitT: 0 };
    burst(P.x, P.y, '#8a4aff', 24, 220, true); Snd.play('phase');
  },
  prisao() {
    const a = aimPoint(), d = Math.hypot(a.x - P.x, a.y - P.y), k = Math.min(1, 340 / (d || 1)), r = skillRank('prisao');
    const x = P.x + (a.x - P.x) * k, y = P.y + (a.y - P.y) * k, R0 = 120 * (1 + P.st.range / 200), hold = [2, 2.5, 3][r - 1];
    for (const e of [...allTargets()]) {
      if (e.hp <= 0 || Math.hypot(e.x - x, e.y - y) > R0 + e.r) continue;
      damageEnemy(e, skillPower('prisao') * (e.isBoss ? 1.4 : 1), 0.1);
      if (!e.isBoss) { e.stunT = Math.max(e.stunT || 0, hold); }
    }
    world.rings.push({ x, y, r: R0, t: 0.45, max: 0.45, color: '#8ad7ff' });
    world.ice.push({ x, y, r: R0, t: hold, max: hold });
    if (r >= 3) world.echoes.push({ x, y, t: hold, fx: 1, dmg: P.st.dmg * 1.2, r: R0, ice: true });
    burst(x, y, '#bfeaff', 40, 320, true); Snd.play('perfect');
  },
  luz() {
    P.lantern = { x: P.x, y: P.y, t: 5, r: 130 };
    burst(P.x, P.y, '#ffd84a', 26, 200, true); Snd.play('fire');
  },
});
function inLantern() { const l = P.lantern; return !!l && Math.hypot(P.x - l.x, P.y - l.y) < l.r; }
function lanternGuard() { return inLantern() && skillRank('luz') >= 3 ? 0.7 : 1; }
function updateNewSkills(dt) {
  const l = P.lantern;
  if (l) {
    l.t -= dt;
    if (inLantern() && P.hp > 0) P.hp = Math.min(P.st.maxHp, P.hp + P.st.maxHp * skillPower('luz') / 5 * dt);
    if (l.t <= 0) P.lantern = null;
  }
  const c = P.clone;
  if (c) {
    c.t -= dt; c.cd -= dt; c.hitT = Math.max(0, c.hitT - dt);
    let best = null, bd = 330;
    for (const e of allTargets()) { const d = Math.hypot(e.x - c.x, e.y - c.y); if (e.hp > 0 && (e.z || 0) < 30 && d < bd) { bd = d; best = e; } }
    if (best) {
      const dx = best.x - c.x, dy = best.y - c.y, d = Math.hypot(dx, dy) || 1;
      c.fx = dx >= 0 ? 1 : -1;
      if (d > best.r + 34) { c.x += dx / d * 260 * dt; c.y += dy / d * 260 * dt; }
      else if (c.cd <= 0) { c.cd = 0.5; c.hitT = 0.18; c.ang = Math.atan2(dy, dx); areaHit(best.x, best.y, 40, P.st.dmg * skillPower('clone'), '#c89bff'); Snd.play('swing'); }
    }
    if (c.t <= 0) {
      if (skillRank('clone') >= 3) { areaHit(c.x, c.y, 110, P.st.dmg * 2, '#c89bff', 260); world.rings.push({ x: c.x, y: c.y, r: 110, t: 0.3, max: 0.3, color: '#b46bff' }); }
      burst(c.x, c.y, '#8a4aff', 24, 240, true); Snd.play('puff');
      P.clone = null;
    }
  }
  for (let i = world.ice.length - 1; i >= 0; i--) { world.ice[i].t -= dt; if (world.ice[i].t <= 0) world.ice.splice(i, 1); }
}
function drawSkillsGround() {
  for (const f of world.ice) {
    const a = Math.min(1, f.t * 3, (f.max - f.t) * 8);
    ctx.globalAlpha = a * 0.35; ctx.fillStyle = '#7ac8f0'; ellipse(f.x, f.y, f.r, f.r * 0.75);
    ctx.globalAlpha = a;
    for (let i = 0; i < 11; i++) { const g = i * 2.4, q = f.r * (0.25 + (i * 0.37 % 0.65)), x = f.x + Math.cos(g) * q, y = f.y + Math.sin(g) * q * 0.75, h = 14 + i % 4 * 6; Poly([x - 5, y + 3, x - 1, y - h, x + 5, y + 3], i % 2 ? '#bfeaff' : '#8accf0', 1.2); }
    ctx.globalAlpha = 1;
    addGlow(f.x, f.y, f.r, '#8ad7ff', 0.25 * a);
  }
  const l = P.lantern;
  if (l) {
    const a = Math.min(1, l.t * 2);
    ctx.globalAlpha = 0.16 * a; ctx.fillStyle = '#ffd84a'; ellipse(l.x, l.y, l.r, l.r * 0.75);
    ctx.globalAlpha = 0.7 * a; ctx.strokeStyle = '#ffd88a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(l.x, l.y, l.r, l.r * 0.75, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    addLight(l.x, l.y - 14, 320, a); addGlow(l.x, l.y - 14, 100, '#ffcf6a', 0.4 * a);
  }
}
function drawSkillsList(list) {
  const l = P.lantern, c = P.clone;
  if (l) list.push({ y: l.y, f: () => { line(l.x, l.y + 4, l.x, l.y - 30, '#3a2616', 4); R(l.x - 7, l.y - 44, 14, 16, 3, '#ffcf6a', 1.5); flame(l.x, l.y - 34, 0.7); } });
  if (c) list.push({ y: c.y, f: () => {
    ctx.save(); ctx.globalAlpha = 0.55; drawKaelBody(c.x, c.y, 0, c.fx, 0);
    if (c.hitT > 0) { ctx.strokeStyle = '#c89bff'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(c.x, c.y - 4, 44, c.ang - 1.2, c.ang + 1.2); ctx.stroke(); }
    ctx.restore(); addGlow(c.x, c.y - 8, 44, '#8a4aff', 0.6);
  } });
}

// ---------- Cada arma luta do seu jeito ----------
WEAPON_TYPES.Espada.desc = 'Equilibrada. O Golpe Final adianta suas habilidades em 1s';
WEAPON_TYPES.Machado.desc = 'Lento e forte. Racha escudos e quebra a guarda em qualquer golpe';
WEAPON_TYPES['Lâmina'].desc = 'Muito rápida e curta. Ataca no meio da esquiva, com +30% de dano';
WEAPON_TYPES.Montante.desc = 'Lento e longo. O Golpe Final gira e acerta tudo em volta';
