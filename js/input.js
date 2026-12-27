/* =========================================================
   RISE OF KAEL — input.js
   Teclado (WASD), clique para atacar, habilidades
   e controles de toque
   ========================================================= */

const Input = {
  keys: {},
  isTouch: false,
  mouse: null,   // posição do mouse na tela (mira das habilidades)
  joy: { active: false, id: null, bx: 0, by: 0, x: 0, y: 0 },
};

function screenToWorld(sx, sy) { return { x: sx / ZOOM + cam.x, y: sy / ZOOM + cam.y }; }

function nearNPC() {
  if (!world) return null;
  return world.npcs.find(n => Math.hypot(P.x - n.x, P.y - n.y) < 70) || null;
}
function npcAt(wx, wy) {
  return world.npcs.find(n => Math.hypot(wx - n.x, wy - (n.y - 8)) < 28) || null;
}
function autoAimTarget() {
  if (!world || world.Z.safe) return null;
  let best = null, bd = 170 * (1 + (P.st ? P.st.range : 0) / 100);
  for (const e of allTargets()) {
    if (e.hp <= 0 || e.mode === 'under') continue;
    const d = Math.hypot(e.x - P.x, e.y - P.y) - e.r;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function talkTo(n) { Snd.play('ui'); Game.talkLine = npcLine(n.id); markTalked(n.id); openPanel(n.action); }

// Clique / toque na tela (fora do joystick): fala com NPC ou ataca na direção do clique
function handleTap(sx, sy) {
  if (Game.state === 'title') return;
  if (Game.state === 'dead') { respawn(); return; }
  if (Game.panel || hudTap(sx, sy)) return;
  const w = screenToWorld(sx, sy);
  const n = npcAt(w.x, w.y);
  if (n && Math.hypot(P.x - n.x, P.y - n.y) < 160) { talkTo(n); return; }
  const v = world.side && (world.side.villagers || []).find(v => Math.hypot(w.x - v.x, w.y - (v.y - 8)) < 26 && Math.hypot(P.x - v.x, P.y - v.y) < 160);
  if (v) { talkVillager(v); return; }
  const sp = nearSpot();
  if (sp && Math.hypot(w.x - sp.x, w.y - sp.y) < 40 && !enemiesClose()) { useSpot(sp); return; }
  // Toque: mira automática no inimigo mais próximo ao alcance
  const t = Input.isTouch ? autoAimTarget() : null;
  if (t) tryAttack(t.x, t.y); else tryAttack(w.x, w.y);
}

// O navegador só deixa tocar som depois de uma interação
addEventListener('pointerdown', () => Snd.init(), true);

// ---------- Teclado ----------
const SKILL_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };

addEventListener('keydown', e => {
  Snd.init();
  if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT')) {
    if (e.code === 'Escape') closePanel();
    return;
  }
  if (Game.state === 'title') { if (e.code === 'Escape' && Game.panel) closePanel(); return; }
  Input.keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (Game.state === 'dead') { if (e.code === 'Enter' || e.code === 'Space') respawn(); return; }
  if (Game.panel === 'story') { if (e.code === 'Enter' || e.code === 'Space') { const b = document.querySelector('[data-action="storyNext"]'); if (b) b.click(); } else if (e.code === 'Escape') closePanel(); return; }
  if (e.code === 'Escape') { if (Game.panel) closePanel(); else openPanel('pause'); return; }
  if (e.code === 'KeyP') { togglePanel('pause'); return; }
  if (e.code === 'KeyI') { togglePanel('inventory'); return; }
  if (e.code === 'KeyC') { togglePanel('stats'); return; }
  if (e.code === 'KeyM') { togglePanel('map'); return; }
  if (e.code === 'KeyJ') { togglePanel('quests'); return; }
  if (e.code === 'KeyT') { togglePanel('talents'); return; }
  if (e.code === 'KeyK') { togglePanel('achievements'); return; }
  if (e.code === 'KeyN') { toast(Snd.toggleMute() ? ico('volume') + ' Som desligado (N)' : ico('volume') + ' Som ligado (N)', '#aaa'); if (Game.panel === 'pause') renderPanel(); return; }
  if (Game.panel) return;
  if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') tryDodge();
  if (e.code in SKILL_KEYS) useSkill(SKILL_KEYS[e.code]);
  if (e.code === 'KeyQ') usePotion();
  if (e.code === 'KeyE') { const n = nearNPC(); if (n) talkTo(n); else { const v = villagerNear(); const s = nearSpot(); if (v) talkVillager(v); else if (s && !Game.fade) useSpot(s); } }
  if (e.code === 'KeyB' && !Game.panel) togglePanel('bestiary');
});
addEventListener('keyup', e => { Input.keys[e.code] = false; });
addEventListener('blur', () => { Input.keys = {}; });

// ---------- Mouse e toque (pointer events funcionam nos dois) ----------
canvas.addEventListener('pointerdown', e => {
  canvas.focus();
  if (e.pointerType === 'mouse') {
    Input.mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 2) { if (Game.state === 'playing') tryDodge(); return; }
    if (e.button !== 0) return;
    handleTap(e.clientX, e.clientY);
    return;
  }
  // Toque: metade esquerda = joystick, metade direita = ataque
  Input.isTouch = true;
  e.preventDefault();
  if (Game.state === 'playing' && !Game.panel && hudTap(e.clientX, e.clientY)) return;
  const j = Input.joy;
  if (Game.state === 'playing' && !Game.panel && e.clientX < W * 0.45 && !j.active) {
    Object.assign(j, { active: true, id: e.pointerId, bx: e.clientX, by: e.clientY, x: 0, y: 0 });
    return;
  }
  handleTap(e.clientX, e.clientY);
});

canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { Input.mouse = { x: e.clientX, y: e.clientY }; return; }
  const j = Input.joy;
  if (!j.active || e.pointerId !== j.id) return;
  let dx = e.clientX - j.bx, dy = e.clientY - j.by;
  const d = Math.hypot(dx, dy), max = 50;
  if (d > max) { dx = dx / d * max; dy = dy / d * max; }
  j.x = dx / max; j.y = dy / max;
});

function endPointer(e) {
  const j = Input.joy;
  if (j.active && e.pointerId === j.id) Object.assign(j, { active: false, id: null, x: 0, y: 0 });
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('contextmenu', e => e.preventDefault());

$('#btn-potion').addEventListener('click', () => usePotion());
$('#btn-dodge').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); tryDodge(); });
$('#skill-buttons').addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-skill]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  useSkill(+b.dataset.skill);
});
// Mostra os botões de esquiva e habilidades só em telas de toque
addEventListener('touchstart', () => {
  Input.isTouch = true;
  $('#btn-dodge').classList.remove('hidden');
  $('#skill-buttons').classList.remove('hidden');
}, { once: true, passive: true });
