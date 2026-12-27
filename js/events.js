/* =========================================================
   RISE OF KAEL — events.js
   Eventos de zona: emboscada, santuário e baú amaldiçoado.
   Acontecem de tempos em tempos (nunca durante o chefe).
   ========================================================= */

const EVENT_INFO = {
  emboscada: { name: 'Emboscada', icon: 'swords', color: '#ff6a5a' },
  santuario: { name: 'Santuário', icon: 'shrine', color: '#ffd84a' },
  bau:       { name: 'Baú Amaldiçoado', icon: 'chest', color: '#b46bff' },
};

// Um ponto livre a uma certa distância do Kael
function freePointNear(minD, maxD) {
  for (let i = 0; i < 50; i++) {
    const a = rand(0, TAU), d = rand(minD, maxD);
    const x = P.x + Math.cos(a) * d, y = P.y + Math.sin(a) * d;
    if (x > 80 && y > 80 && x < world.w - 80 && y < world.h - 80 && !blockedAt(x, y, 30) && Math.hypot(x - 90, y - world.h / 2) > 200 && !openBlocked(x, y)) return { x, y };
  }
  return null;
}

function zoneFighters() { return world.Z.enemies.filter(t => ENEMIES[t].ai !== 'thief'); }

function startZoneEvent(type) {
  const Z = world.Z;
  if (type === 'emboscada') {
    const n = 8 + (Z.tier || 1);
    const list = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, x = clamp(P.x + Math.cos(a) * 330, 50, world.w - 50), y = clamp(P.y + Math.sin(a) * 330, 50, world.h - 50);
      const e = makeEnemy(pick(zoneFighters()), x, y, i === 0);
      e.spawnT = 0.8;
      world.enemies.push(e); list.push(e);
      world.telegraphs.push({ kind: 'circle', x, y, r: 30, t: 0.8, max: 0.8 });
    }
    world.event = { type, t: 45, enemies: list };
    showBanner('Emboscada!', `Derrote os ${n} inimigos em 45 segundos`);
    Snd.play('roar');
    return;
  }
  const pt = freePointNear(380, 700);
  if (!pt) { world.eventT = 10; return; }
  if (type === 'santuario') {
    const buff = pick(Object.keys(SHRINE_BUFFS));
    world.event = { type, t: 45, x: pt.x, y: pt.y, buff };
    toast(`${ico('shrine')} Um <b>Santuário da ${SHRINE_BUFFS[buff].name}</b> apareceu por perto! Toque nele: ${SHRINE_BUFFS[buff].desc} por ${SHRINE_BUFF_TIME}s.`, SHRINE_BUFFS[buff].color);
  } else {
    world.event = { type, t: 60, x: pt.x, y: pt.y, opened: false, guards: [] };
    toast(`${ico('chest')} Um <b>Baú Amaldiçoado</b> apareceu! Ele guarda tesouros... e guardiões.`, '#b46bff');
  }
  Snd.play('thief');
}

function finishZoneEvent(success) {
  if (success) {
    S.stats.events++;
    Snd.play('quest');
  }
  world.event = null;
  world.eventT = rand(ZONE_EVENTS.every[0], ZONE_EVENTS.every[1]);
}

function updateZoneEvent(dt) {
  for (const c of world.openChests) c.t += dt;
  world.openChests = world.openChests.filter(c => c.t < 8);
  if (world.Z.safe || world.Z.dungeon) return;
  const ev = world.event;
  if (!ev) {
    if (world.boss || Game.state !== 'playing') return;
    world.eventT -= dt;
    if (world.eventT <= 0 && openBlocked(P.x, P.y)) world.eventT = 8;   // nada de emboscada em cima de um acampamento
    if (world.eventT <= 0) startZoneEvent(pick(['emboscada', 'santuario', 'bau']));
    return;
  }
  ev.t -= dt;
  if (ev.type === 'emboscada') {
    const alive = ev.enemies.filter(e => e.hp > 0).length;
    ev.left = alive;
    if (alive === 0) {
      dropItem(P.x, P.y, makeItem(world.itemTier, 1));
      dropCoins(P.x, P.y, 40 * (world.Z.tier || 1) * world.mult.reward * goldMult());
      dropFragments(P.x, P.y, FRAGMENT_DROPS.eventBig);
      showBanner('Emboscada vencida!', 'Pegue a recompensa');
      finishZoneEvent(true);
    } else if (ev.t <= 0) {
      toast('A emboscada acabou... os inimigos continuam por aí.', '#aaa');
      finishZoneEvent(false);
    }
  } else if (ev.type === 'santuario') {
    if (Math.hypot(P.x - ev.x, P.y - ev.y) < 40) {
      const B = SHRINE_BUFFS[ev.buff];
      P.buff = { type: ev.buff, t: SHRINE_BUFF_TIME };
      recalcPlayer();
      burst(ev.x, ev.y, B.color, 40, 300, true);
      addText(P.x, P.y - 50, `Bênção da ${B.name}!`, B.color, 18);
      toast(`${ico('shrine')} Bênção da <b>${B.name}</b>: ${B.desc} por ${SHRINE_BUFF_TIME}s.`, B.color);
      dropFragments(ev.x, ev.y, FRAGMENT_DROPS.event);
      finishZoneEvent(true);
    } else if (ev.t <= 0) finishZoneEvent(false);
  } else if (ev.type === 'bau') {
    if (!ev.opened) {
      if (Math.hypot(P.x - ev.x, P.y - ev.y) < 40) {
        ev.opened = true;
        for (let i = 0; i < 3; i++) {
          const a = i / 3 * TAU;
          const e = makeEnemy(pick(zoneFighters()), clamp(ev.x + Math.cos(a) * 110, 50, world.w - 50), clamp(ev.y + Math.sin(a) * 110, 50, world.h - 50), true);
          e.spawnT = 0.8;
          world.enemies.push(e); ev.guards.push(e);
          burst(e.x, e.y, '#b46bff', 16, 200, true);
        }
        shake(0.3, 8);
        Snd.play('summon');
        showBanner('É uma armadilha!', 'Derrote os 3 guardiões para abrir o baú');
      } else if (ev.t <= 0) finishZoneEvent(false);
    } else if (ev.guards.every(e => e.hp <= 0)) {
      // Guardiões caíram: o baú treme, a tampa abre e os tesouros pulam para fora
      if (ev.unlock === undefined) { ev.unlock = 1.4; ev.rattle = 0; showBanner('O selo se rompeu!', 'O baú está abrindo...'); }
      ev.unlock -= dt; ev.rattle -= dt;
      if (ev.rattle <= 0 && ev.unlock > 0.2) { ev.rattle = 0.28; Snd.play('chestRattle'); burst(ev.x, ev.y - 14, '#b46bff', 4, 80, true); }
      if (ev.unlock > 0) return;
      Snd.play('chestOpen');
      world.openChests.push({ x: ev.x, y: ev.y, t: 0 });
      shake(0.25, 6);
      dropItem(ev.x, ev.y, makeItem(world.itemTier, 2));
      dropItem(ev.x, ev.y, makeItem(world.itemTier, 1));
      dropCoins(ev.x, ev.y, 60 * (world.Z.tier || 1) * world.mult.reward * goldMult());
      dropFragments(ev.x, ev.y, FRAGMENT_DROPS.eventBig);
      burst(ev.x, ev.y, '#ffd84a', 40, 300, true);
      showBanner('Baú aberto!', 'Tesouros amaldiçoados... mas tesouros');
      finishZoneEvent(true);
    }
  }
}
