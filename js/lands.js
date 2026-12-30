/* =========================================================
   RISE OF KAEL — lands.js
   Caverna, Deserto e Castelo abertos: lugares, masmorras,
   guardiões e as portas seladas que ligam uma zona à outra
   ========================================================= */

Object.assign(ZONES[2], { open: true, noSky: true, seed: 2207, w: 3600, h: 2500, maxEnemies: 11, bossKills: Infinity,
  sub: 'Nível recomendado 7 · atravesse a ponte e ache o covil do Golem Ancião' });
Object.assign(ZONES[3], { open: true, seed: 3313, w: 3600, h: 2500, maxEnemies: 12, bossKills: Infinity,
  sub: 'Nível recomendado 13 · siga as trilhas até o ninho do Escorpião Rei' });
Object.assign(ZONES[4], { open: true, seed: 4421, w: 3600, h: 2500, maxEnemies: 12, bossKills: Infinity,
  sub: 'Nível recomendado 19 · siga o tapete vermelho até o trono' });

// ---------- Guardiões das masmorras ----------
// trick: o truque de cada um fica em TRICKS (hunts.js)
Object.assign(ENEMIES, {
  guardiaoCristal: { name: 'Coração de Cristal', look: 'golem', hp: 2500, dmg: 34, speed: 58, r: 32, xp: 700, coins: [150, 210], ai: 'tank', trick: 'cristais',
    place: 'Mina Afundada', tip: 'Dispara estilhaços em volta. Passe pelos espaços entre eles.', pal: { body: '#2a4a6a', dark: '#14263a', eye: '#8af0ff', accent: '#4ad7ff' } },
  farao: { name: 'Faraó Sem Nome', look: 'mummy', hp: 5200, dmg: 46, speed: 62, r: 28, xp: 1400, coins: [280, 360], ai: 'tank', trick: 'corte',
    place: 'Tumba do Faraó', tip: 'Chama servos que o protegem: enquanto houver um servo vivo, ele não leva dano.', pal: { body: '#c8a050', dark: '#6a4a1a', eye: '#3affd0', accent: '#ffe08a' } },
  carcereiro: { name: 'Carcereiro Eterno', look: 'knight', hp: 9500, dmg: 60, speed: 88, r: 28, xp: 2800, coins: [500, 650], ai: 'tank', trick: 'correntes',
    place: 'Cela dos Esquecidos', tip: 'Risca o chão em cruz antes de atacar. Fique fora das linhas.', pal: { body: '#3a2a2a', dark: '#180e10', eye: '#ff7a2a', accent: '#8a5a3a' } },
});

// ---------- Masmorras ----------
const HALL = ['#####.........#####', '#####..#...#..#####', '#####.........#####', '#####.........#####', '#####..#...#..#####', '#####.........#####'];
const SIDE = {
  mina:  ['#....##.....##....#', '#..#.##.....##.#..#', '#.................#', '#.................#', '#..#.##.....##.#..#', '#....##.....##....#'],
  tumba: ['#....##.....##....#', '#....##..#..##....#', '#.................#', '#.................#', '#....##..#..##....#', '#....##.....##....#'],
  cela:  ['#.#..##.....##..#.#', '#....##..#..##....#', '#.................#', '#.................#', '#....##..#..##....#', '#.#..##.....##..#.#'],
};
function dungeonGrid(id) {
  const g = CRIPTA.slice();
  if (id !== 'mina') HALL.forEach((r, i) => { g[i + 1] = r; });
  SIDE[id].forEach((r, i) => { g[i + 9] = r; });
  return g;
}
const DUNGEONS = {
  mina: { zone: 2, name: 'Mina Afundada', level: 11, enemies: ['aranha', 'morcego', 'golem'], start: 'morcego', floor: '#26303c', wall: '#3a4a5c', moss: 'rgba(70,180,220,0.16)',
    rooms: ['Poço das Aranhas', 'Galeria dos Mineiros', 'Veio Profundo'], foes: [[['aranha', 6], ['espreitador', 1]], [['golem', 3], ['morcego', 4]], [['guardiaoCristal', 1]]],
    wake: 'O Coração de Cristal acendeu', out: 'Sair da mina', arrive: { x: 2950, y: 630 } },
  tumba: { zone: 3, name: 'Tumba do Faraó', level: 17, enemies: ['mumia', 'escorpiao', 'cultista'], start: 'mumia', floor: '#4a3c28', wall: '#7a6238', moss: 'rgba(20,12,4,0.3)',
    rooms: ['Câmara dos Escaravelhos', 'Câmara dos Sacerdotes', 'Sala do Sarcófago'], foes: [[['escorpiao', 5], ['devorador', 1]], [['mumia', 4], ['cultista', 2]], [['farao', 1]]],
    wake: 'O Faraó Sem Nome abriu os olhos', out: 'Sair da tumba', arrive: { x: 2880, y: 630 } },
  cela: { zone: 4, name: 'Cela dos Esquecidos', level: 23, enemies: ['esqueleto', 'espectro', 'cavaleiro'], start: 'esqueleto', floor: '#2a2028', wall: '#4a3a42', moss: 'rgba(120,20,30,0.2)',
    rooms: ['Ala dos Condenados', 'Sala das Correntes', 'Bloco do Carcereiro'], foes: [[['esqueleto', 5], ['espectro', 1]], [['cavaleiro', 2], ['sentinela', 1], ['cultista', 1]], [['carcereiro', 1]]],
    wake: 'O Carcereiro Eterno arrasta as correntes', out: 'Sair das celas', arrive: { x: 2620, y: 630 } },
};
for (const id in DUNGEONS) {
  const G = DUNGEONS[id], t = G.zone;
  G.grid = dungeonGrid(id);
  ZONES[id] = { name: G.name, theme: 'masmorra', dungeon: true, parent: t, tier: t, level: G.level, w: 1900, h: 2200, music: t, dg: G,
    start: { x: 950, y: 1930 }, build: w => buildCripta(w), sub: `Nível recomendado ${G.level} · limpe as duas câmaras para abrir o portão`,
    ground: '#0b0910', patch: '#0b0910', tuft: '#2a2632', flowers: ['#3a8aaa'], enemies: G.enemies, maxEnemies: 0, bossKills: Infinity, dark: 0.86, light: 250, ambient: 'dust' };
}

// ---------- Lugares ----------
// deco: [forma, objeto, quantos, distância, raio] · ring = roda em volta · mix = espalhado · at = posição exata
Object.assign(OPEN, {
  2: {
    lake: { x: 1500, y: 1250 }, count: 230, glow: '#4ad7ff', mud: ['rgba(20,24,34,0.9)', '#23212e', 'rgba(74,140,190,0.25)', 'rgba(150,220,255,0.18)'],
    road: ['rgba(12,10,16,0.6)', 'rgba(74,68,86,0.55)', 'rgba(96,90,110,0.3)'],
    roads: [
      [[60, 1250], [420, 1215], [850, 1280], [1200, 1250], [1500, 1250], [1800, 1250], [2100, 1290], [2600, 1230], [3000, 1420], [3230, 1600]],
      [[850, 1280], [760, 860], [820, 520]], [[850, 1280], [900, 1700], [780, 2060]], [[2100, 1290], [1990, 850], [2080, 500]],
      [[2100, 1290], [2150, 1750], [2020, 2080]], [[2600, 1230], [2760, 860], [2950, 620]], [[3000, 1420], [2820, 1800], [2880, 2100]],
    ],
    fires: [{ id: '2:entrada', name: 'Boca da Caverna', x: 420, y: 1110 }, { id: '2:ponte', name: 'Fim da Ponte', x: 1960, y: 1160 }, { id: '2:fundo', name: 'Galeria Funda', x: 2700, y: 1390 }],
    lair: { x: 3240, y: 1650, r: 290, name: 'Salão do Golem Ancião' },
    lines: ['"Dia 40. A pedra respira. Tobias jura que é o vento. Não tem vento aqui embaixo."', '"Não batam nos cristais azuis. Alguma coisa lá na mina responde."'],
    places: [
      { id: 'colonia', name: 'Colônia dos Morcegos', x: 820, y: 440, r: 200, icon: 'moon', chest: [0, -50], tint: 'rgba(52,34,60,0.7)', camp: [{ t: 'morcego', n: 6 }, { t: 'morcego', n: 1, elite: true }], deco: [['ring', 'stalagmite', 10, 175, 16], ['mix', 'bonepile', 6, 120, 10]] },
      { id: 'mineiros', name: 'Acampamento dos Mineiros', x: 780, y: 2120, r: 190, icon: 'hammer', chest: [130, 30], tint: 'rgba(70,58,44,0.65)', read: [0, 40], deco: [['at', 'tent', 1, -90, -50, 34], ['at', 'tent', 1, 60, -70, 34], ['at', 'minecart', 1, -130, 60, 22], ['at', 'barrel', 1, 120, -40, 11], ['at', 'woodpile', 1, -20, -110, 20]] },
      { id: 'ponte', name: 'Ponte Sobre o Abismo', x: 1500, y: 1250, r: 230, icon: 'eye', mark: true },
      { id: 'ninho', name: 'Ninho das Aranhas', x: 2100, y: 420, r: 200, icon: 'web', chest: [0, -50], tint: 'rgba(60,60,72,0.6)', camp: [{ t: 'aranha', n: 6 }, { t: 'aranha', n: 1, elite: true }], deco: [['ring', 'cocoon', 9, 165, 14], ['mix', 'bonepile', 5, 120, 10]] },
      { id: 'jardim', name: 'Jardim de Cristal', x: 2000, y: 2130, r: 205, icon: 'sparkle', chest: [0, -70], tint: 'rgba(30,62,84,0.6)', camp: [{ t: 'golem', n: 3 }, { t: 'espreitador', n: 2 }], deco: [['ring', 'crystals', 12, 175, 14]] },
      { id: 'mina', name: 'Mina Afundada', x: 2950, y: 500, r: 190, icon: 'abyss', dungeon: 'mina', tint: 'rgba(44,52,64,0.8)' },
      { id: 'altar', name: 'Lanterna de Pedra', x: 2880, y: 2150, r: 180, icon: 'shrine', seed: true, tint: 'rgba(60,54,84,0.65)', deco: [['ring', 'statue', 4, 150, 20]] },
      { id: 'covil', name: 'Salão do Golem Ancião', x: 3240, y: 1650, r: 320, icon: 'crown' },
    ],
  },
  3: {
    lake: { x: 1650, y: 1800 }, count: 170, glow: '#ff9a3a', mud: ['rgba(60,40,24,0.9)', '#4a3420', 'rgba(150,90,40,0.3)', 'rgba(230,170,90,0.16)'],
    road: ['rgba(40,30,20,0.5)', 'rgba(110,88,60,0.55)', 'rgba(136,110,76,0.32)'],
    roads: [
      [[60, 1250], [440, 1300], [900, 1210], [1400, 1290], [1950, 1220], [2500, 1300], [2950, 1200], [3230, 940]],
      [[900, 1210], [820, 850], [900, 500]], [[900, 1210], [760, 1650], [820, 2020]], [[1400, 1290], [1620, 1600]],
      [[1950, 1220], [1900, 820], [1960, 520]], [[2500, 1300], [2420, 1750], [2300, 2080]], [[2500, 1300], [2700, 900], [2880, 640]], [[2950, 1200], [3100, 1650], [3120, 2020]],
    ],
    fires: [{ id: '3:entrada', name: 'Beira das Cinzas', x: 440, y: 1180 }, { id: '3:trilha', name: 'Trilha das Caravanas', x: 1960, y: 1340 }, { id: '3:leste', name: 'Pedra do Leste', x: 2860, y: 1330 }],
    lair: { x: 3260, y: 760, r: 285, name: 'Ninho do Escorpião Rei' },
    lines: ['"Ordem da marcha: água, sal, coragem. Perdemos a água primeiro."', '"Quem achar isto: o oásis é de verdade. O resto que você viu, não."'],
    places: [
      { id: 'escorpioes', name: 'Vala dos Escorpiões', x: 900, y: 420, r: 200, icon: 'skull', chest: [0, -50], tint: 'rgba(66,40,24,0.65)', camp: [{ t: 'escorpiao', n: 5 }, { t: 'escorpiao', n: 1, elite: true }], deco: [['ring', 'boulders', 9, 170, 22], ['mix', 'bonepile', 6, 120, 10]] },
      { id: 'caravana', name: 'Caravana Perdida', x: 820, y: 2090, r: 195, icon: 'box', chest: [130, 30], tint: 'rgba(110,88,60,0.45)', read: [0, 50], deco: [['at', 'wagon', 1, -90, -60, 34], ['at', 'wagon', 1, 70, -80, 34], ['at', 'barrel', 1, 0, -40, 11], ['at', 'barrel', 1, 22, -30, 11], ['at', 'tent', 1, -130, 60, 30]] },
      { id: 'oasis', name: 'Oásis Escondido', x: 1650, y: 1800, r: 280, icon: 'eye', mark: true },
      { id: 'circulo', name: 'Círculo de Pedra', x: 1960, y: 430, r: 200, icon: 'spiral', chest: [0, 0], tint: 'rgba(80,66,50,0.6)', camp: [{ t: 'cultista', n: 3 }, { t: 'mumia', n: 3 }], deco: [['ring', 'ruin', 9, 165, 20]] },
      { id: 'soterrada', name: 'Vila Soterrada', x: 2260, y: 2130, r: 210, icon: 'grave', chest: [0, -70], tint: 'rgba(90,72,50,0.6)', camp: [{ t: 'mumia', n: 3 }, { t: 'devorador', n: 2 }, { t: 'mumia', n: 1, elite: true }], deco: [['ring', 'ruin', 7, 180, 20], ['mix', 'rubble', 7, 130, 10], ['at', 'tomb', 1, -80, 20, 11], ['at', 'tomb', 1, 80, 20, 11]] },
      { id: 'tumba', name: 'Tumba do Faraó', x: 2880, y: 500, r: 185, icon: 'abyss', dungeon: 'tumba', tint: 'rgba(84,68,40,0.8)' },
      { id: 'ossada', name: 'Lanterna do Colosso', x: 3120, y: 2090, r: 190, icon: 'shrine', seed: true, tint: 'rgba(96,82,64,0.6)', deco: [['ring', 'skullbig', 7, 160, 18]] },
      { id: 'covil', name: 'Ninho do Escorpião Rei', x: 3260, y: 760, r: 315, icon: 'crown' },
    ],
  },
  4: {
    lake: { x: 3230, y: 1080 }, count: 170, glow: '#ff3a5a', mud: ['rgba(34,16,24,0.9)', '#2c1a24', 'rgba(110,20,36,0.3)', 'rgba(200,60,80,0.12)'],
    road: ['rgba(20,8,12,0.7)', 'rgba(84,22,30,0.85)', 'rgba(110,32,40,0.5)'],
    roads: [
      [[60, 1250], [900, 1250], [1700, 1250], [2500, 1250], [3230, 1270]],
      [[800, 1250], [800, 560]], [[800, 1250], [800, 2020]], [[1700, 1250], [1700, 560]], [[1700, 1250], [1700, 2020]],
      [[2500, 1250], [2620, 900], [2620, 620]], [[2500, 1250], [2560, 1700], [2560, 2020]],
    ],
    fires: [{ id: '4:entrada', name: 'Portão Caído', x: 440, y: 1130 }, { id: '4:galeria', name: 'Galeria dos Reis', x: 1840, y: 1130 }, { id: '4:antessala', name: 'Antessala do Trono', x: 2640, y: 1380 }],
    lair: { x: 3230, y: 1290, r: 285, name: 'Sala do Trono' },
    lines: ['"Os livros que contavam como prender o Lorde foram os primeiros a queimar."', '"Quatro chaves, quatro portas. Nenhuma na terra onde a chave nasceu."'],
    places: [
      { id: 'capela', name: 'Capela Profanada', x: 800, y: 440, r: 200, icon: 'moon', chest: [0, -50], tint: 'rgba(50,28,62,0.7)', camp: [{ t: 'cultista', n: 3 }, { t: 'espectro', n: 2 }], deco: [['ring', 'brazier', 6, 165, 14], ['at', 'statue', 1, -60, -90, 20], ['at', 'statue', 1, 60, -90, 20]] },
      { id: 'biblioteca', name: 'Biblioteca Queimada', x: 800, y: 2090, r: 200, icon: 'book', chest: [140, 30], tint: 'rgba(54,40,34,0.75)', read: [0, 50], deco: [['at', 'shelf', 1, -110, -80, 24], ['at', 'shelf', 1, 0, 125, 24], ['at', 'shelf', 1, 110, -80, 24], ['at', 'shelf', 1, -130, 40, 24], ['mix', 'rubble', 6, 120, 10]] },
      { id: 'arsenal', name: 'Arsenal do Rei', x: 1700, y: 430, r: 205, icon: 'swords', chest: [0, -80], tint: 'rgba(58,56,68,0.7)', camp: [{ t: 'cavaleiro', n: 3 }, { t: 'sentinela', n: 1 }, { t: 'cavaleiro', n: 1, elite: true }], deco: [['ring', 'banner', 8, 175, 8], ['at', 'barrel', 1, -120, 0, 11], ['at', 'woodpile', 1, 120, 0, 20]] },
      { id: 'criptas', name: 'Criptas Reais', x: 1700, y: 2110, r: 205, icon: 'grave', chest: [0, -110], tint: 'rgba(40,38,52,0.75)', camp: [{ t: 'esqueleto', n: 6 }, { t: 'esqueleto', n: 1, elite: true }], deco: [['at', 'tomb', 1, -130, -40, 11], ['at', 'tomb', 1, -65, -50, 11], ['at', 'tomb', 1, 65, -50, 11], ['at', 'tomb', 1, 130, -40, 11], ['at', 'tomb', 1, -100, 50, 11], ['at', 'tomb', 1, 100, 50, 11]] },
      { id: 'cela', name: 'Cela dos Esquecidos', x: 2620, y: 500, r: 185, icon: 'abyss', dungeon: 'cela', tint: 'rgba(50,30,36,0.85)' },
      { id: 'sino', name: 'Lanterna do Sino', x: 2560, y: 2110, r: 190, icon: 'shrine', seed: true, tint: 'rgba(66,56,76,0.65)', deco: [['ring', 'lamp', 6, 150, 6]] },
      { id: 'covil', name: 'Sala do Trono', x: 3230, y: 1290, r: 320, icon: 'crown' },
    ],
  },
});
for (const z of [2, 3, 4]) for (const f of OPEN[z].fires) f.zone = z;
Object.assign(WEATHER_CHANCES, { deserto: [['areia', 0.25], ['limpo', 0.75]] });

// ---------- Chaves e portas seladas: a chave de uma zona abre a porta de outra ----------
const SEALS = {
  1: { key: { x: 2570, y: 560, name: 'Chave de Raiz', opens: 4, label: 'Vasculhar os escombros da torre' }, door: { x: 1665, y: 345 }, hint: 'nos escombros da Torre em Ruínas, na Floresta' },
  2: { key: { x: 860, y: 2160, name: 'Chave de Cristal', opens: 1, label: 'Mexer nas ferramentas dos mineiros' }, door: { x: 3075, y: 2050 }, hint: 'entre as ferramentas do Acampamento dos Mineiros, na Caverna' },
  3: { key: { x: 760, y: 2150, name: 'Chave de Cinza', opens: 2, label: 'Abrir o cofre da caravana' }, door: { x: 2170, y: 2060 }, hint: 'no cofre da Caravana Perdida, no Deserto' },
  4: { key: { x: 900, y: 2170, name: 'Chave Negra', opens: 3, label: 'Puxar o livro torto da estante' }, door: { x: 920, y: 400 }, hint: 'atrás de um livro na Biblioteca Queimada, no Castelo' },
};
const DOOR_PLACE = { 1: 'Cemitério Esquecido, na Floresta', 2: 'Lanterna de Pedra, na Caverna', 3: 'Vila Soterrada, no Deserto', 4: 'Capela Profanada, no Castelo' };
const keyFor = zone => Object.keys(SEALS).find(z => SEALS[z].key.opens === zone);
function sealsOpen() { return Object.keys(SEALS).filter(z => S.places[`${z}:porta`]).length; }
function placeSeal(w) {
  const s = SEALS[w.id];
  if (s) w.obstacles.push({ type: 'sealDoor', x: s.door.x, y: s.door.y, r: 26, size: 1, zone: w.id });
}
function setupSeal() {
  const s = SEALS[world.id];
  if (!s) return;
  if (!S.places[`${world.id}:chave`]) world.spots.push({ x: s.key.x, y: s.key.y, r: 55, sparkle: true, gone: () => S.places[`${world.id}:chave`], label: () => s.key.label, act: takeKey });
  world.spots.push({ x: s.door.x, y: s.door.y + 42, r: 55, label: () => S.places[`${world.id}:porta`] ? 'Olhar a porta aberta' : 'Examinar a porta selada', act: openSeal });
}
function takeKey() {
  const z = world.id, k = SEALS[z].key;
  if (S.places[`${z}:chave`]) return;
  S.places[`${z}:chave`] = true;
  Snd.play('relic'); burst(k.x, k.y, '#ffd84a', 26, 220, true);
  showBanner(k.name, `Abre uma porta selada em outra terra: ${ZONES[k.opens].name}`);
  world.spots = world.spots.filter(s => !(s.gone && s.gone()));
  saveGame();
}
function openSeal() {
  const z = world.id, from = keyFor(z), k = SEALS[from].key;
  if (S.places[`${z}:porta`]) { toast('A porta já está aberta. O que havia aqui já é seu.', '#aaa'); return; }
  if (!S.places[`${from}:chave`]) { Snd.play('warn'); toast(`${ico('lock')} A fechadura pede a <b>${k.name}</b>. Ela deve estar na <b>${ZONES[from].name}</b>.`, '#ffd84a'); return; }
  if (enemiesClose()) { toast('Há inimigos por perto. Derrote-os primeiro.', '#ff8a8a'); return; }
  S.places[`${z}:porta`] = true;
  Snd.play('rockFall'); shake(0.4, 8);
  const d = SEALS[z].door;
  openWorldChest(d.x, d.y + 50, 2, 4);
  addEssence(3, d.x, d.y);
  const n = sealsOpen();
  giveSeed(`Porta selada aberta · ${n}/4`);
  if (n === 4) { addEssence(10); unlockSkin('lanterna'); toast(`${ico('key')} As quatro portas estão abertas. A luz antiga de Aurin agora é sua.`, '#ffd84a'); }
  saveGame();
}

// ---------- Construção ----------
const OBST_R = { rock: 22, cactus: 12, pillar: 20 };
function buildLandWood(w, D, portal) {
  const Z = w.Z, groves = [];
  for (let i = 0; i < 34; i++) groves.push({ x: rand(80, w.w - 80), y: rand(90, w.h - 60), r: rand(120, 270) });
  const lairNear = (x, y) => Math.hypot(x - D.lair.x, y - D.lair.y) < D.lair.r + 40;
  let tries = 0;
  while (w.obstacles.length < D.count && tries++ < 8000) {
    let x, y;
    if (Math.random() < 0.7) { const g = pick(groves), a = rand(0, TAU), d = Math.sqrt(Math.random()) * g.r; x = g.x + Math.cos(a) * d; y = g.y + Math.sin(a) * d; }
    else { x = rand(60, w.w - 60); y = rand(90, w.h - 40); }
    if (x < 50 || y < 90 || x > w.w - 50 || y > w.h - 30 || Math.hypot(x - 90, y - portal.y) < 230 || w.reserved(x, y) || lairNear(x, y)) continue;
    if (w.obstacles.some(o => Math.hypot(o.x - x, o.y - y) < 92)) continue;
    const size = rand(0.85, 1.35);
    w.obstacles.push({ type: Z.obstacle, x, y, r: OBST_R[Z.obstacle] * (Z.obstacle === 'rock' ? size : 1), size, crystal: Math.random() < 0.45 });
  }
}
function buildLand(w, D, add) {
  const flat = { bonepile: 1, rubble: 1 };
  for (const p of D.places) {
    for (const [kind, type, n, a1, a2, a3] of p.deco || []) {
      const opt = flat[type] ? { noCollide: true, deco: true } : { color: '#5a1626', flip: false };
      if (kind === 'at') add(type, p.x + a1, p.y + a2, a3, opt);
      else for (let i = 0; i < n; i++) {
        // A roda fica aberta em baixo: é por ali que a trilha entra
        const ring = kind === 'ring', a = ring ? Math.PI * (0.85 + i / Math.max(1, n - 1) * 1.3) : rand(0, TAU), q = ring ? a1 : rand(20, a1);
        const south = p.y < w.h / 2 ? 1 : -1;
        add(type, p.x + Math.cos(a) * q, p.y + Math.sin(a) * q * 0.8 * south, a2, { ...opt, size: rand(0.9, 1.25) });
      }
    }
    if (p.dungeon) {
      w.obstacles.push({ shape: 'rect', type: 'invisible', x: p.x - 58, y: p.y - 64, w: 116, h: 44 });
      for (const s of [-1, 1]) { add('brazier', p.x + s * 80, p.y + 40, 14); add('statue', p.x + s * 120, p.y - 30, 20); }
      w.portals.push({ x: p.x, y: p.y + 10, r: 32, to: p.dungeon, kind: 'crypt', label: p.name });
    }
    if (p.seed) add('lanternStone', p.x, p.y - 20, 24);
  }
  // Entulho na borda do covil, menos do lado da entrada
  const L = D.lair, kind = { 2: ['boulders', 'crystals'], 3: ['boulders', 'skullbig'], 4: ['banner', 'statue'] }[w.id];
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * TAU, x = L.x + Math.cos(a) * (L.r + 15), y = L.y + Math.sin(a) * L.r * 0.85;
    if (x > w.w - 40 || roadDist(D, x, y) < 90 || w.obstacles.some(o => o.r && !o.noCollide && Math.hypot(o.x - x, o.y - y) < 50)) continue;
    add(kind[i % 2], x, y, 18, { size: 1.2, color: '#7a1e1e' });
  }
  for (const f of D.fires) w.obstacles.push({ type: 'campfire', x: f.x, y: f.y, r: 14, fire: f, lowBlock: true });
}
function setupLand(D) {
  for (const p of D.places) {
    if (p.read) world.spots.push({ x: p.x + p.read[0], y: p.y + p.read[1], r: 60, label: () => 'Ler as anotações', act: () => { LORE[`z${world.id}`] = D.lines; readLore(`z${world.id}`); } });
    if (p.seed) world.spots.push({ x: p.x, y: p.y + 24, r: 70, label: () => S.places[`${world.id}:semente`] ? 'Descansar na luz' : 'Acender a lanterna antiga', act: touchLantern });
  }
}
function touchLantern() {
  const k = `${world.id}:semente`;
  if (S.places[k]) { P.hp = P.st.maxHp; addText(P.x, P.y - 46, 'A luz te aquece', '#ffd88a', 15); Snd.play('heal'); return; }
  S.places[k] = true;
  Snd.play('fire');
  giveSeed('A lanterna antiga voltou a queimar');
}

// ---------- Desenho dos objetos novos ----------
Object.assign(PROPS, {
  sealDoor(o) {
    const { x, y } = o, open = S.places[`${o.zone}:porta`], col = { 1: '#8af0ff', 2: '#ffb06a', 3: '#c88aff', 4: '#b8ff5a' }[o.zone];
    shadow(x, y + 8, 46, 13);
    R(x - 38, y - 70, 76, 80, 4, '#3a3648', 2.5); Poly([x - 46, y - 68, x, y - 96, x + 46, y - 68], '#4a465a', 2.5);
    shape(open ? '#050408' : '#262232', () => { ctx.moveTo(x - 22, y + 10); ctx.lineTo(x - 22, y - 36); ctx.quadraticCurveTo(x, y - 60, x + 22, y - 36); ctx.lineTo(x + 22, y + 10); ctx.closePath(); }, 2);
    if (open) { addGlow(x, y - 16, 34, '#ffd88a', 0.3); return; }
    ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y - 22, 12, 0, TAU); ctx.stroke();
    drawIco('lock', x, y - 22, 14, col, false);
    addGlow(x, y - 22, 44, col, 0.35 + Math.sin(Game.time * 2) * 0.1); addLight(x, y - 20, 130, 0.7);
  },
  lanternStone(o) {
    const { x, y } = o, lit = S.places[`${world.id}:semente`];
    shadow(x, y + 8, 38, 11);
    R(x - 26, y - 6, 52, 16, 3, '#46424e', 2); R(x - 15, y - 52, 30, 48, 3, '#5a5664', 2);
    R(x - 21, y - 84, 42, 34, 5, '#3a3642', 2.5); Poly([x - 28, y - 82, x, y - 106, x + 28, y - 82], '#5a5664', 2);
    ctx.fillStyle = lit ? '#ffcf6a' : '#14121a'; ctx.fillRect(x - 13, y - 78, 26, 22);
    if (lit) { flame(x, y - 58, 1.2); addLight(x, y - 60, 340, 1); addGlow(x, y - 66, 110, '#ffb04a', 0.45); }
    else { addGlow(x, y - 66, 50, '#8ad7ff', 0.3 + Math.sin(Game.time * 2) * 0.12); addLight(x, y - 60, 120, 0.6); }
  },
  tent(o) {
    const { x, y } = o;
    shadow(x, y + 8, 46, 13);
    Poly([x - 44, y + 10, x - 6, y - 50, x + 10, y - 50, x + 46, y + 10], '#6a5a42', 2);
    Poly([x - 18, y + 10, x + 2, y - 50, x + 20, y + 10], '#1a130c', 1.5); line(x + 2, y - 58, x + 2, y - 48, '#3a2616', 3);
    ctx.fillStyle = 'rgba(0,0,0,0.2)'; ctx.beginPath(); ctx.moveTo(x - 44, y + 10); ctx.lineTo(x - 6, y - 50); ctx.lineTo(x - 22, y + 10); ctx.fill();
  },
  wagon(o) {
    const { x, y } = o;
    shadow(x, y + 10, 50, 13);
    R(x - 40, y - 24, 80, 24, 2, '#5a3e24', 2);
    shape('#a89a7c', () => { ctx.moveTo(x - 38, y - 24); ctx.quadraticCurveTo(x - 34, y - 66, x, y - 66); ctx.quadraticCurveTo(x + 34, y - 66, x + 38, y - 24); ctx.closePath(); }, 2);
    for (const k of [-18, 2, 20]) line(x + k, y - 62, x + k, y - 26, 'rgba(60,44,28,0.5)', 1.5);
    for (const s of [-1, 1]) { C(x + s * 24, y + 1, 12, '#3a2616', 2); C(x + s * 24, y + 1, 4, '#8a6a3a', 1); }
  },
  minecart(o) {
    const { x, y } = o;
    shadow(x, y + 8, 30, 9);
    line(x - 60, y + 8, x + 60, y + 8, '#4a4650', 3); line(x - 60, y + 14, x + 60, y + 14, '#4a4650', 3);
    Poly([x - 26, y - 26, x + 26, y - 26, x + 20, y + 4, x - 20, y + 4], '#5a5660', 2);
    for (const [dx, r] of [[-12, 9], [2, 11], [14, 8]]) C(x + dx, y - 28, r, '#3a6a8a', 1.5);
    C(x - 12, y + 6, 6, '#2a2630', 1.5); C(x + 12, y + 6, 6, '#2a2630', 1.5); addGlow(x, y - 28, 30, '#4ad7ff', 0.3);
  },
  cocoon(o) {
    const { x, y } = o, s = o.size;
    shadow(x, y + 4, 16 * s, 5 * s);
    E(x, y - 18 * s, 13 * s, 23 * s, '#c8c8d4', 1.8);
    ctx.strokeStyle = 'rgba(80,80,100,0.6)'; ctx.lineWidth = 1.4;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.ellipse(x, y - 18 * s + i * 8 * s, 12 * s, 4 * s, 0.25, 0, Math.PI); ctx.stroke(); }
  },
  shelf(o) {
    const { x, y } = o;
    shadow(x, y + 6, 36, 9);
    R(x - 32, y - 66, 64, 72, 2, '#3a2416', 2);
    for (let r = 0; r < 3; r++) {
      ctx.fillStyle = '#160e08'; ctx.fillRect(x - 28, y - 62 + r * 22, 56, 18);
      for (let i = 0; i < 8; i++) { if ((i * 7 + r * 3) % 5 === 0) continue; ctx.fillStyle = ['#6a2a2a', '#2a3a5a', '#5a4a2a', '#2a4a3a'][(i + r) % 4]; ctx.fillRect(x - 26 + i * 6.6, y - 59 + r * 22 + (i % 3), 5, 15 - (i % 3)); }
    }
  },
});
