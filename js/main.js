/* =========================================================
   RISE OF KAEL — main.js
   Estado geral e loop principal do jogo
   ========================================================= */

const Game = {
  state: 'playing',   // 'playing' | 'dead'
  panel: null,        // janela aberta (pausa o jogo)
  time: 0,
  hintT: 8,
  attackBuffer: 0,
  hitStop: 0,
  bufferAim: null,
  deathLost: 0,
  saveT: 0,
};

function update(dt) {
  world.t += dt;
  updatePlayer(dt);
  updateMoves(dt);
  const wdt = dt * worldTimeScale();   // esquiva perfeita deixa os inimigos em câmera lenta
  updatePortals(dt);
  if (!world.Z.safe) {
    for (const e of world.enemies) updateEnemy(e, wdt);
    for (let i = world.enemies.length - 1; i >= 0; i--) if (world.enemies[i].hp <= 0) world.enemies.splice(i, 1);
    // Inimigos não ficam um em cima do outro
    const en = world.enemies;
    for (let i = 0; i < en.length; i++) for (let j = i + 1; j < en.length; j++) {
      const a = en[i], b = en[j];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d < min && d > 0) {
        const push = (min - d) / 2, nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
    if (world.boss) updateBoss(world.boss, wdt);
    updateProjectiles(wdt);
    updateHazards(wdt);

    // Spawn rápido: quanto menos inimigos na tela, mais rápido nascem
    world.spawnTimer -= dt;
    const max = world.boss ? Math.floor(world.Z.maxEnemies * 0.6) : world.Z.maxEnemies;
    if (!world.Z.open && world.enemies.length < max && world.spawnTimer <= 0) {
      spawnEnemy();
      world.spawnTimer = world.enemies.length < max / 2 ? 0.35 : 0.8;
    }
    if (!world.bossSpawned && world.kills >= world.Z.bossKills && world.t > ZONE_GRACE) spawnBoss();
    updateZoneEvent(wdt);
    updatePhase2(wdt);
  }
  updateOpen(dt, wdt);
  updateSide(dt);
  updateLife(dt, wdt);
  revealFog();
  updateSecret(dt);
  updateWeather(dt);
  updateTutorial();
  updateAchievements(dt);
  updateCorpses(dt);
  updatePickups(dt);
  if (!tutorialActive()) Game.hintT -= dt;

  S.playTime = (S.playTime || 0) + dt;
  Game.saveT -= dt;
  if (Game.saveT <= 0) { saveGame(); Game.saveT = 8; }
}

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);   // agenda o próximo quadro primeiro: um erro aqui não trava o jogo
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  Game.time += dt;
  try {
    updateFade(dt);
    if (Game.state === 'title') updateTitle(dt);
    else if (Game.hitStop > 0) Game.hitStop -= dt;            // congelada rápida no impacto
    else if (Game.state === 'playing' && !Game.panel && !(Game.fade && Game.fade.phase === 'out')) update(dt);
    updateEffects(dt);
    updateCamera(dt, false);
  } catch (e) { reportError(e); }
  try { draw(); } catch (e) { resetCanvasState(); reportError(e); }
  try { updateDomHud(); } catch (e) { reportError(e); }
}
// Se um desenho falhar no meio, o canvas pode ficar com transformações/recortes presos: zera tudo
function resetCanvasState() {
  if (ctx.reset) ctx.reset();
  else { for (let i = 0; i < 64; i++) ctx.restore(); ctx.setTransform(1, 0, 0, 1, 0, 0); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
let lastErrorAt = 0;
function reportError(e) {
  console.error(e);
  if (Game.time - lastErrorAt > 10) { lastErrorAt = Game.time; }
}

// ---------- Início ----------
// Começa no menu inicial; a vila aparece ao fundo, com a câmera passeando
function startGame(slot) {
  useSlot(slot);
  loadGame();
  ensureChallenges();
  Game.state = 'playing';
  hideTitle();
  recalcPlayer();
  P.hp = P.st.maxHp;
  P.skillCd = {};
  world = null;   // o mundo do menu (ou do outro save) não passa nada para este
  changeZone(0);
  showBanner('Rise of Kael', S.totalKills ? `Bem-vindo de volta, Kael · Nível ${S.level}` : 'A escuridão tomou Aurin. Todo herói começa fraco...');
  Snd.setZone && Snd.setZone(0);
  if (!S.introSeen) openStory('intro');
  saveGame();
}
function backToTitle() {
  rescueLeftovers();
  storeFog();
  saveGame();
  closePanel();
  Game.state = 'title';
  showTitle();
}
loadGame();
recalcPlayer();
P.hp = P.st.maxHp;
changeZone(0);
Game.state = 'title';
showTitle();
// Instalar como app (PWA): só funciona quando o jogo é servido por http(s), não abrindo o arquivo direto
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('beforeunload', saveGame);
addEventListener('pagehide', saveGame);
// No celular o 'beforeunload' quase nunca dispara: salva (e pausa) ao trocar de aba ou app
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    saveGame();
    if (Game.state === 'playing' && !Game.panel) openPanel('pause');
    Snd.suspend();
  } else Snd.resume();
});
requestAnimationFrame(loop);
