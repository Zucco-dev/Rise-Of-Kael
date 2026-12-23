/* =========================================================
   RISE OF KAEL — story.js
   Introdução e final, falas dos NPCs por etapa da história,
   tutorial da primeira partida e verificação das conquistas
   ========================================================= */

// ---------- Cenas de história ----------
function openStory(key) {
  Game.story = { key, page: 0 };
  openPanel('story');
}
function finishStory() {
  const key = Game.story && Game.story.key;
  if (key === 'intro') S.introSeen = true;
  if (key === 'ending') S.endingSeen = true;
  Game.story = null;
  saveGame();
  closePanel();
}

// ---------- Falas dos NPCs ----------
// 0 = nenhum chefe derrotado ... 4 = todos, 5 = jogo zerado
function npcStage() { return S.finished ? 5 : Math.min(4, Object.keys(S.bosses).length); }
function npcLine(id) { return NPC_LINES[id][npcStage()]; }
function npcHasNews(id) { return (S.talkSeen[id] ?? -1) < npcStage(); }
function markTalked(id) {
  S.talkSeen[id] = npcStage();
  if (id === 'gael') Game.tutTalked = true;
}

// ---------- Tutorial ----------
function tutorialActive() { return S.tutorial !== TUTORIAL_DONE && S.tutorial < TUTORIAL.length; }

function advanceTutorial() {
  S.tutorial++;
  P.tutDist = 0; P.tutAttacks = 0; Game.tutDodged = false; Game.tutTalked = false;
  Snd.play('ui');
  if (S.tutorial >= TUTORIAL.length) {
    S.tutorial = TUTORIAL_DONE;
    toast('Tutorial concluído! Derrote inimigos, suba de nível e aprenda habilidades nos Talentos (T).', '#7fe07f');
    Snd.play('quest');
  }
  saveGame();
}

function updateTutorial() {
  if (!tutorialActive()) return;
  const step = S.tutorial;
  const done = [
    () => P.tutDist > 250,
    () => P.tutAttacks >= 3,
    () => Game.tutDodged,
    () => Game.tutTalked,
    () => world.id === 1,
  ][step];
  if (done && done()) advanceTutorial();
}

// Para onde o tutorial aponta (NPC ou portal), se houver
function tutorialTarget() {
  if (!tutorialActive() || !world) return null;
  if (S.tutorial === 3 && world.id === 0) return world.npcs.find(n => n.id === 'gael');
  if (S.tutorial === 4 && world.id === 0) return world.portals.find(p => p.to === 1);
  return null;
}

// ---------- Conquistas (verificadas uma vez por segundo) ----------
let achTimer = 0;
function updateAchievements(dt) {
  achTimer -= dt;
  if (achTimer > 0) return;
  achTimer = 1;
  checkAchievements();
}
