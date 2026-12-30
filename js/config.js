/* =========================================================
   RISE OF KAEL — config.js
   Utilidades e todos os dados do jogo (inimigos, chefes,
   zonas, itens e missões). Para balancear, mexa aqui.
   ========================================================= */

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];

const SAVE_KEY = 'riseOfKael_save_v2';   // a chave fica igual para não perder saves antigos
const SAVE_VERSION = 6;                   // aumente ao mudar o formato do save (veja migrateSave)
const INVENTORY_SIZE = 30;
const STASH_SIZE = 30;      // baú do Otto: itens que ficaram no chão ao sair da zona
const ZONE_GRACE = 2.5;     // segundos após entrar na zona antes do chefe poder aparecer
const PORTAL_DWELL = 0.4;   // segundos parado no portal para ativar (evita entrar sem querer)
const FADE_TIME = 0.28;     // duração do escurecimento ao trocar de zona
const POTION_PRICE = 30;
const POTION_HEAL = 0.35;   // cura 35% da vida máxima
const BELT = 8;             // poções que cabem no cinto; o resto fica guardado e volta na vila ou na fogueira
const POTION_CD = 12;       // segundos entre uma poção e outra
const ELIXIR = { potions: 20, dmg: 1.25, taken: 0.8, max: 9 };   // Elixir do Fundo (Lia): dura um andar do Abismo

// ---------- Dano que o Kael leva e cura de graça ----------
const DEF_K = 2;                                  // redução = 100 / (100 + defesa * DEF_K)
const THREAT = [1, 0.86, 1.1, 1.45, 1.65, 1.1];       // peso do dano por tier da zona (Floresta fica como era; Abismo cresce sozinho)
const MIN_HIT = { nightmare: 0.055, abyss: 0.05 }; // um golpe comum tira pelo menos isso da vida, por melhor que seja a armadura
const MAX_HIT = 0.65;                             // e nenhum golpe tira mais que isso
const STEAL_CAP = 0.03;                           // roubo de vida e cura por abate: até 3% da vida por segundo
const DEEP_FLOOR = 20;                            // deste andar em diante a cura de graça cai pela metade
const DEATH_PENALTY = 0.15; // perde 15% das moedas ao morrer
const ELITE_CHANCE = 0.07;  // chance de um inimigo nascer elite

// Esquiva (Espaço / Shift / botão direito)
const DODGE = { duration: 0.2, speed: 3.2, cooldown: 0.85 };

// Combo: o 3º golpe seguido é um golpe finalizador mais forte
const ATK = { duration: 0.18, range: 60, arc: Math.PI * 0.95 };
const FINISHER = { duration: 0.26, range: 1.35, arc: Math.PI * 1.4, mult: 1.8, kb: 1.8, cd: 1.5 };

// Limites dos atributos (mostrados na tela de Atributos)
const STAT_CAPS = { crit: 60, speed: 60, atk: 80 };

// ---------- Raridades ----------
const RARITIES = [
  { name: 'Comum',    color: '#b8b8c0', mult: 1,   weight: 64 },
  { name: 'Raro',     color: '#4aa3ff', mult: 1.5, weight: 26 },
  { name: 'Épico',    color: '#b46bff', mult: 2.2, weight: 8.5 },
  { name: 'Lendário', color: '#ff9a2e', mult: 3.2, weight: 1.5 },
];

// ---------- Inimigos ----------
// ai: hop (pula atrás), dash (avança de repente), fly (voa em zigue-zague),
//     tank (lento e pesado), ranged (atira de longe)
const ENEMIES = {
  slime:     { name: 'Slime Pútrido',    look: 'slime',    hp: 42,   dmg: 10, speed: 90,  r: 16, xp: 7,   coins: [1, 3],   ai: 'hop',
               pal: { body: '#4f8a3a', dark: '#2a4a22', eye: '#d4ff4a', accent: '#9fd36a' } },
  lobo:      { name: 'Lobo Sombrio',     look: 'wolf',     hp: 75,   dmg: 15, speed: 130, r: 15, xp: 13,  coins: [2, 4],   ai: 'dash',
               pal: { body: '#3e3f4a', dark: '#24252d', eye: '#ff4a3a', accent: '#6a6c7a' } },
  morcego:   { name: 'Morcego Vampiro',  look: 'bat',      hp: 85,   dmg: 19, speed: 175, r: 12, xp: 18,  coins: [2, 5],   ai: 'fly',
               pal: { body: '#4a2e5e', dark: '#2a1838', eye: '#ff3a5a', accent: '#7a5a9a' } },
  golem:     { name: 'Golem de Pedra',   look: 'golem',    hp: 340,  dmg: 32, speed: 58,  r: 22, xp: 40,  coins: [5, 10],  ai: 'tank',
               pal: { body: '#5d5866', dark: '#3a3642', eye: '#ff9a2e', accent: '#7a7584' } },
  escorpiao: { name: 'Escorpião',        look: 'scorpion', hp: 330,  dmg: 36, speed: 115, r: 17, xp: 52,  coins: [6, 12],  ai: 'dash',
               pal: { body: '#8a4a20', dark: '#4a2410', eye: '#ffd84a', accent: '#c8783a' } },
  mumia:     { name: 'Múmia',            look: 'mummy',    hp: 370,  dmg: 32, speed: 72,  r: 16, xp: 58,  coins: [6, 12],  ai: 'ranged', proj: '#7aff9a',
               pal: { body: '#a89e7c', dark: '#5e5640', eye: '#3aff8a', accent: '#cfc6a0' } },
  esqueleto: { name: 'Esqueleto',        look: 'skeleton', hp: 580,  dmg: 44, speed: 88,  r: 16, xp: 90,  coins: [10, 18], ai: 'ranged', proj: '#6ad7ff',
               pal: { body: '#cfcfd6', dark: '#6a6a74', eye: '#4ad7ff', accent: '#ffffff' } },
  cavaleiro: { name: 'Cavaleiro Sombrio', look: 'knight',  hp: 1050, dmg: 56, speed: 100, r: 19, xp: 135, coins: [14, 26], ai: 'tank',
               pal: { body: '#2e2a3e', dark: '#15121e', eye: '#ff2a3a', accent: '#5a4a80' } },
  // bomber: solta nuvens de veneno · webber: atira teia que deixa lento
  // burrow: se enterra e surge embaixo do Kael · phase: se teleporta para perto
  cogumelo:  { name: 'Cogumelo Venenoso', look: 'mushroom', hp: 60,  dmg: 9,  speed: 55,  r: 15, xp: 10,  coins: [1, 4],   ai: 'bomber',
               pal: { body: '#8a2a4a', dark: '#4a1428', eye: '#ffe86a', accent: '#e8d8c0' } },
  aranha:    { name: 'Aranha da Caverna', look: 'spider',   hp: 120, dmg: 17, speed: 120, r: 15, xp: 22,  coins: [2, 5],   ai: 'webber', proj: '#e8e8f0',
               pal: { body: '#2a2a3a', dark: '#14141e', eye: '#7aff5a', accent: '#5a4a6a' } },
  verme:     { name: 'Verme da Areia',    look: 'worm',     hp: 420, dmg: 42, speed: 90,  r: 18, xp: 60,  coins: [6, 12],  ai: 'burrow',
               pal: { body: '#a07a4a', dark: '#5a3e20', eye: '#ff5a3a', accent: '#e8c890' } },
  espectro:  { name: 'Espectro',          look: 'ghost',    hp: 700, dmg: 48, speed: 110, r: 16, xp: 110, coins: [12, 22], ai: 'phase',
               pal: { body: '#8ab8d8', dark: '#3a5a7a', eye: '#e8ffff', accent: '#c8e8ff' } },
  // healer: fica longe e cura os aliados feridos · thief: foge e some depois de um tempo
  cultista:  { name: 'Cultista Sombrio',  look: 'cultist', hp: 420,  dmg: 30, speed: 95,  r: 15, xp: 70,  coins: [7, 13],  ai: 'healer', proj: '#c86aff',
               pal: { body: '#3a1e4a', dark: '#1e0e28', eye: '#e08aff', accent: '#8a3ab0' } },
  ladrao:    { name: 'Gnomo Ladrão',      look: 'thief',   hp: 90,   dmg: 0,  speed: 170, r: 13, xp: 40,  coins: [50, 70], ai: 'thief',
               pal: { body: '#4a6a2a', dark: '#2a3a18', eye: '#ffd84a', accent: '#c8961a' } },
};
// Um inimigo especial por zona, cada um com um truque (a lógica fica em moves.js)
// split: vira dois ao morrer · stalk: invisível até atacar · regen: cura por segundo · guard: escudo na frente
Object.assign(ENEMIES, {
  gemeo:       { name: 'Slime Gêmeo',        look: 'twin',     hp: 70,  dmg: 11, speed: 78,  r: 18, xp: 10,  coins: [2, 4],   ai: 'hop', split: true,
                 tip: 'Ao morrer, se divide em dois menores e mais rápidos.',
                 pal: { body: '#2a8a86', dark: '#154a4a', eye: '#e8ffd0', accent: '#6ae0d0' } },
  espreitador: { name: 'Espreitador',        look: 'stalker',  hp: 115, dmg: 23, speed: 118, r: 14, xp: 26,  coins: [3, 6],   ai: 'stalk',
                 tip: 'Fica invisível até dar o bote. Depois do ataque, fica exposto por um instante.',
                 pal: { body: '#2c2440', dark: '#151020', eye: '#ff5ad0', accent: '#a890c8' } },
  devorador:   { name: 'Devorador de Cinzas', look: 'ghoul',   hp: 440, dmg: 38, speed: 82,  r: 20, xp: 66,  coins: [7, 13],  ai: 'tank', regen: 0.08,
                 tip: 'Se cura sozinho quando para de apanhar. Não dê descanso a ele.',
                 pal: { body: '#8a4038', dark: '#4a1e1c', eye: '#8aff7a', accent: '#c87a5a' } },
  sentinela:   { name: 'Sentinela do Trono', look: 'sentinel', hp: 760, dmg: 50, speed: 84,  r: 19, xp: 125, coins: [13, 24], ai: 'guard',
                 tip: 'O escudo segura golpes de frente. Ataque pelas costas ou quebre a guarda com o Golpe Final ou uma habilidade.',
                 pal: { body: '#38405a', dark: '#1a1e2e', eye: '#ffb03a', accent: '#7a88a8' } },
});
const THIEF_CHANCE = 0.025;            // chance por spawn de aparecer um Gnomo Ladrão
const THIEF_HP = [1, 1, 3, 6, 12, 20]; // vida do ladrão por tier de zona
const THIEF_LIFE = 20;                 // segundos antes de fugir

// ---------- Modificadores de elite ----------
const ELITE_MODS = {
  veloz:     { name: 'Veloz',     color: '#8ad7ff' },  // 45% mais rápido
  blindado:  { name: 'Blindado',  color: '#6aa8ff' },  // escudo que absorve dano até quebrar
  venenoso:  { name: 'Venenoso',  color: '#7aff5a' },  // deixa poças de veneno
  explosivo: { name: 'Explosivo', color: '#ff7a2a' },  // explode ao morrer
};

// ---------- Habilidades ----------
// Espaços de habilidade abrem nestes níveis. Em cada um você escolhe QUAL habilidade aprender.
// Aprender ou subir de rank custa 1 ponto de talento + Fragmentos de Técnica (raros).
const SKILL_SLOTS = [3, 8, 14, 20];
const SKILL_MAX_RANK = 3;
const SKILL_CD_PER_RANK = 0.1;   // -10% de recarga por rank acima do 1
const SKILL_FRAGMENT_COST = [6, 12, 20];   // fragmentos para aprender / rank 2 / rank 3
const TALENT_EVERY = 2;                    // 1 ponto de talento a cada 2 níveis (níveis pares)
// De onde vêm os Fragmentos de Técnica
const FRAGMENT_DROPS = {
  eliteChance: 0.2,   // elite: 20% de chance de soltar 1
  thief: 2,           // Gnomo Ladrão
  bossFirst: 5,       // chefe na primeira vitória
  boss: 3,            // chefe nas vitórias seguintes
  abyss: 2,           // guardião do Abismo
  event: 1,           // santuário
  eventBig: 2,        // emboscada e baú amaldiçoado
};
const SKILLS = [
  { id: 'giro', name: 'Giro Sombrio', icon: 'spiral', key: '1', cd: 6, power: [1.6, 2.0, 2.4],
    desc: r => `Golpe em círculo que acerta todos ao redor (${[160, 200, 240][r - 1]}% de dano).`, r3: 'Rank 3: gira duas vezes.' },
  { id: 'investida', name: 'Investida', icon: 'bolt', key: '2', cd: 7, power: [2.2, 2.7, 3.2],
    desc: r => `Avança na direção da mira sem levar dano, ferindo quem estiver no caminho (${[220, 270, 320][r - 1]}%).`, r3: 'Rank 3: zera a recarga da esquiva.' },
  { id: 'onda', name: 'Onda de Choque', icon: 'burst', key: '3', cd: 11, power: [1.4, 1.8, 2.2],
    desc: r => `Onda que empurra inimigos, destrói projéteis e causa ${[140, 180, 220][r - 1]}% de dano.`, r3: 'Rank 3: atordoa os inimigos por 1,5s.' },
  { id: 'furia', name: 'Fúria de Kael', icon: 'flame', key: '4', cd: 25, power: [6, 8, 10],
    desc: r => `Por ${[6, 8, 10][r - 1]} segundos: +50% de dano e ataques 40% mais rápidos.`, r3: 'Rank 3: também +25% de velocidade de movimento.' },
];

// ---------- Talentos passivos (3 ramos; cada nó precisa do anterior do mesmo ramo) ----------
// need: talento especial, só abre com esse tanto de pontos já gastos no ramo (efeitos em moves.js)
const TALENT_BRANCHES = [
  { id: 'guerreiro', name: 'Guerreiro', icon: 'swords', color: '#ff7a5a', nodes: [
    { id: 'lamina',   name: 'Lâmina Afiada',  max: 3, desc: r => `+${6 * r}% de dano` },
    { id: 'execucao', name: 'Execução',       max: 3, desc: r => `+${15 * r}% de dano em inimigos com menos de 30% de vida` },
    { id: 'final',    name: 'Golpe Final',    max: 3, desc: r => `O 3º golpe do combo causa +${20 * r}% de dano` },
    { id: 'brasas',   name: 'Rastro de Brasas', max: 3, need: 5, desc: r => `O Golpe Final deixa fogo no chão, que queima ${24 * r}% do seu dano por segundo` },
    { id: 'vendaval', name: 'Lâmina de Vento',  max: 1, need: 8, desc: () => 'O Golpe Final lança um corte de vento que atravessa os inimigos (80% de dano)' },
  ] },
  { id: 'guardiao', name: 'Guardião', icon: 'shield', color: '#6aa8ff', nodes: [
    { id: 'pele',     name: 'Pele de Ferro',  max: 3, desc: r => `+${8 * r}% de vida máxima` },
    { id: 'couraca',  name: 'Couraça',        max: 3, desc: r => `-${5 * r}% de dano recebido` },
    { id: 'alquimia', name: 'Alquimia',       max: 3, desc: r => `Poções curam +${10 * r}% da vida` },
    { id: 'revide',   name: 'Revide',           max: 3, need: 5, desc: r => `Ao levar dano, solta uma onda que empurra e causa ${50 * r}% de dano (a cada 4s)` },
    { id: 'folego',   name: 'Último Fôlego',    max: 1, need: 8, desc: () => 'Um golpe mortal te deixa com 25% da vida em vez de te matar (a cada 90s)' },
  ] },
  { id: 'sombra', name: 'Sombra', icon: 'moon', color: '#b46bff', nodes: [
    { id: 'passos',   name: 'Passos Leves',   max: 3, desc: r => `Esquiva recarrega ${10 * r}% mais rápido` },
    { id: 'sorte',    name: 'Olho Certeiro',  max: 3, desc: r => `+${3 * r}% de crítico (e limite de crítico +${3 * r}%)` },
    { id: 'ganancia', name: 'Ganância',       max: 3, desc: r => `+${10 * r}% de moedas e XP` },
    { id: 'eco',      name: 'Eco Sombrio',      max: 3, need: 5, desc: r => `A esquiva deixa uma sombra que explode (${[40, 70, 100][r - 1]}% de dano)` },
    { id: 'reflexo',  name: 'Reflexo Mortal',   max: 1, need: 8, desc: () => 'A esquiva perfeita dura o dobro e adianta suas habilidades em 3s' },
  ] },
];

// ---------- Tipos de arma (o nome base da arma define como ela luta) ----------
const WEAPON_TYPES = {
  'Espada':   { desc: 'Equilibrada',                          dmg: 1,    cd: 1,    range: 1,   arc: 1,    kb: 1 },
  'Machado':  { desc: 'Lento, arco largo e muito dano',        dmg: 1.3,  cd: 1.3,  range: 1,   arc: 1.3,  kb: 1.2 },
  'Lâmina':   { desc: 'Muito rápida, mas de alcance curto',    dmg: 0.75, cd: 0.65, range: 0.8, arc: 0.85, kb: 0.7 },
  'Montante': { desc: 'Lento, alcance longo e empurra muito',  dmg: 1.2,  cd: 1.35, range: 1.4, arc: 1.1,  kb: 1.6 },
};

// ---------- Poderes lendários (todo item Lendário tem um) ----------
const LEGENDARY_POWERS = {
  raio:     { name: 'Trovão',         desc: '15% de chance ao acertar de soltar um raio em até 3 inimigos próximos (60% do dano).' },
  gelo:     { name: 'Geada',          desc: 'Golpes críticos congelam o inimigo: 50% mais lento por 2s.' },
  vampiro:  { name: 'Sede de Sangue', desc: 'Cada abate cura 4% da vida máxima.' },
  explosao: { name: 'Cataclismo',     desc: 'Abates têm 25% de chance de explodir, ferindo quem estiver perto (80% do dano).' },
  eco:      { name: 'Eco Arcano',     desc: 'Habilidades recarregam 25% mais rápido.' },
  egide:    { name: 'Égide',          desc: '15% de chance de ignorar completamente um golpe.' },
};

// ---------- Afixos dos itens (Raro: 1, Épico: 2, Lendário: 3) ----------
const AFFIXES = {
  roubo:     { name: 'Roubo de vida',    unit: '%',       min: 1,  per: 0.8, cap: 15 },
  alcance:   { name: 'Alcance do golpe', unit: '%',       min: 4,  per: 3,   cap: 40 },
  ouro:      { name: 'Moedas extras',    unit: '%',       min: 5,  per: 5,   cap: 150 },
  espinhos:  { name: 'Espinhos',         unit: '%',       min: 10, per: 8,   cap: 200 },
  sabedoria: { name: 'XP extra',         unit: '%',       min: 4,  per: 4,   cap: 100 },
  regen:     { name: 'Regeneração',      unit: ' vida/s', min: 1,  per: 1.5, cap: 999 },
};

// ---------- Fim de jogo ----------
// Pesadelo: as zonas 1–4 ficam muito mais fortes (por tier) e dão itens do Pesadelo (tier 5)
const NIGHTMARE = { hp: [1, 14, 5, 3, 2], dmg: [1, 5, 2.8, 2, 1.6], reward: [1, 6, 3, 2, 1.6] };
// Abismo Infinito: cada andar fica mais forte; derrote o guardião para descer
// Testado com um personagem recém-zerado (nível 22, épicos tier 4 +5): andares 1–10 tranquilos, ~20 começa a apertar
const ABYSS = { hp: 1.6, dmg: 1.5, reward: 1.6, hpGrowth: 1.13, dmgGrowth: 1.09, rewardGrowth: 1.1 };   // regras especiais por andar em endgame.js

// ---------- Eventos de zona ----------
// Acontecem de tempos em tempos nas zonas de combate (nunca durante o chefe)
const ZONE_EVENTS = { first: 40, every: [70, 100] };
const SHRINE_BUFFS = {
  forca:     { name: 'Força',      color: '#ff7a5a', desc: '+40% de dano' },
  vento:     { name: 'Vento',      color: '#8ad7ff', desc: '+30% de velocidade e de ataque' },
  protecao:  { name: 'Proteção',   color: '#ffd84a', desc: '-40% de dano recebido' },
};
const SHRINE_BUFF_TIME = 30;

// ---------- Chefões ----------
// attacks: radial (anel de projéteis), spiral (espiral de tiros), charge (investida),
//          jump (pulo com impacto), summon (invoca lacaios)
const BOSSES = {
  reiSlime:     { name: 'Rei Slime Pútrido', look: 'slime', crown: true, hp: 1900, dmg: 26, speed: 80, r: 46, xp: 300, coins: [80, 110],
                  attacks: ['jump', 'summon', 'radial', 'jump'], summon: 'slime',
                  pal: { body: '#3a7a2a', dark: '#1a3a12', eye: '#e8ff3a', accent: '#a8e05a' } },
  golemAnciao:  { name: 'Golem Ancião', look: 'golem', crown: false, hp: 5200, dmg: 42, speed: 60, r: 52, xp: 800, coins: [200, 260],
                  attacks: ['radial', 'charge', 'jump', 'radial'],
                  pal: { body: '#3a3648', dark: '#1e1b28', eye: '#4ad7ff', accent: '#5a5570' } },
  escorpiaoRei: { name: 'Escorpião Rei', look: 'scorpion', crown: true, hp: 9500, dmg: 56, speed: 95, r: 48, xp: 1600, coins: [350, 450],
                  attacks: ['charge', 'spiral', 'summon', 'charge'], summon: 'escorpiao',
                  pal: { body: '#7a1a14', dark: '#3a0a06', eye: '#ffd84a', accent: '#d8483a' } },
  lordeSombrio: { name: 'Lorde Sombrio', look: 'knight', crown: true, hp: 17000, dmg: 70, speed: 105, r: 46, xp: 4000, coins: [900, 1100],
                  attacks: ['radial', 'spiral', 'charge', 'summon', 'jump'], summon: 'esqueleto',
                  pal: { body: '#1e1628', dark: '#0a0610', eye: '#ff2a6a', accent: '#6a2a90' } },
};

// ---------- Zonas ----------
// dark: o quão escuro é (0 a 1) · light: raio da luz em volta do Kael
const ZONES = [
  { name: 'Vila de Aurin', safe: true, w: 1400, h: 1000, ground: '#2b362c', patch: '#25302a', tuft: '#3c4a3a',
    flowers: ['#8a7a3a', '#6a4a5a'], dark: 0.62, light: 260, ambient: 'firefly' },
  { name: 'Floresta Maldita', tier: 1, level: 1, w: 2400, h: 1700, ground: '#1f2e22', patch: '#1a271c', tuft: '#2d4230', flowers: ['#7a6a2a', '#4a5a6a'],
    obstacle: 'tree', obstacleCount: 70, enemies: ['slime', 'slime', 'lobo', 'cogumelo', 'gemeo'], maxEnemies: 20, boss: 'reiSlime', bossKills: 60,
    dark: 0.72, light: 250, ambient: 'firefly' },
  { name: 'Caverna Sombria', tier: 2, level: 7, w: 2400, h: 1700, ground: '#1e1b24', patch: '#18161e', tuft: '#2a2632', flowers: ['#3a8aaa'],
    obstacle: 'rock', obstacleCount: 60, enemies: ['morcego', 'morcego', 'golem', 'aranha', 'espreitador'], maxEnemies: 20, boss: 'golemAnciao', bossKills: 80,
    dark: 0.86, light: 220, ambient: 'dust' },
  { name: 'Deserto das Cinzas', tier: 3, level: 13, w: 2600, h: 1800, ground: '#3e3428', patch: '#352c22', tuft: '#4e4230', flowers: ['#6a2a1a'],
    obstacle: 'cactus', obstacleCount: 50, enemies: ['escorpiao', 'escorpiao', 'mumia', 'cultista', 'verme', 'devorador'], maxEnemies: 22, boss: 'escorpiaoRei', bossKills: 90,
    dark: 0.66, light: 260, ambient: 'ash' },
  { name: 'Castelo Sombrio', tier: 4, level: 19, w: 2600, h: 1800, ground: '#201d28', patch: '#1a1822', tuft: '#2a2634', flowers: ['#6a1a2a'],
    obstacle: 'pillar', obstacleCount: 50, enemies: ['esqueleto', 'cavaleiro', 'esqueleto', 'cultista', 'espectro', 'sentinela'], maxEnemies: 22, boss: 'lordeSombrio', bossKills: 100,
    dark: 0.84, light: 230, ambient: 'ember' },
  { name: 'Abismo Infinito', tier: 5, level: 25, endless: true, w: 2200, h: 1600, ground: '#16121e', patch: '#120e18', tuft: '#241c30', flowers: ['#6a2a9a'],
    obstacle: 'rock', obstacleCount: 45, enemies: ['escorpiao', 'mumia', 'esqueleto', 'cavaleiro', 'cultista', 'golem', 'verme', 'espectro', 'espreitador', 'devorador', 'sentinela'], maxEnemies: 24, bossKills: 25,
    dark: 0.88, light: 240, ambient: 'dust' },
];

// ---------- Itens ----------
const SLOT_NAMES = { arma: 'Arma', armadura: 'Armadura', anel: 'Anel' };
const ITEM_ICONS = { arma: 'sword', armadura: 'shield', anel: 'ring' };
const ITEM_BASES = {
  arma: ['Espada', 'Machado', 'Lâmina', 'Montante'],
  armadura: ['Túnica', 'Cota', 'Peitoral', 'Couraça'],
  anel: ['Anel', 'Amuleto', 'Sinete'],
};
const MATERIALS = ['de Ferro', 'de Pedra Lunar', 'de Cinzas', 'do Abismo', 'do Pesadelo'];

// ---------- Ferreiro: gemas e custos ----------
const GEMS = {
  rubi:      { name: 'Rubi',      color: '#e0404a', desc: '+4% de dano' },
  safira:    { name: 'Safira',    color: '#4a8aff', desc: '+5% de vida máxima' },
  esmeralda: { name: 'Esmeralda', color: '#3ad07a', desc: '+1% de roubo de vida' },
  ametista:  { name: 'Ametista',  color: '#b46bff', desc: '+2% de crítico' },
  topazio:   { name: 'Topázio',   color: '#ffc83a', desc: '+8% de moedas' },
};
const MAX_SOCKETS = 2;
const SMITH = {
  salvage: (it) => it.tier * (1 + it.rarity * 2),                         // minério ao desmontar
  reforge: (it) => ({ ore: 4 * it.tier, coins: 40 * it.tier * (it.rarity + 1) }),
  socket:  (it) => ({ ore: 12 * it.tier, coins: 80 * it.tier }),
  unsocket: 50,                                                            // moedas para tirar uma gema (ela volta)
  fuse:    (rarity, tier) => ({ ore: 6 * tier * (rarity + 1), coins: 100 * tier * (rarity + 1) }),
  eliteOre: [1, 3], bossOre: 8, gemChanceElite: 0.08,
};

// ---------- Missões ----------
// type: kill (inimigo), elite (elites de uma zona), boss (chefe), coins (juntar moedas)
// A próxima área só abre quando o chefe morre E todas as missões da zona estão concluídas.
const QUESTS = [
  { id: 'f1', zone: 1, text: 'Derrote 30 Slimes Pútridos', type: 'kill',  target: 'slime', count: 30, reward: { coins: 60, xp: 80 } },
  { id: 'f2', zone: 1, text: 'Derrote 15 Lobos Sombrios',  type: 'kill',  target: 'lobo',  count: 15, reward: { coins: 90, xp: 120 } },
  { id: 'f3', zone: 1, text: 'Derrote 3 inimigos Elite',   type: 'elite', target: 1,       count: 3,  reward: { coins: 80, xp: 100, potions: 2 } },
  { id: 'f4', zone: 1, text: 'Junte 300 moedas',           type: 'coins',                  count: 300, reward: { xp: 120, potions: 2 } },
  { id: 'f5', zone: 1, text: 'Derrote o Rei Slime Pútrido', type: 'boss', target: 'reiSlime', count: 1, reward: { coins: 200, xp: 250, potions: 3 } },

  { id: 'c1', zone: 2, text: 'Derrote 35 Morcegos Vampiros', type: 'kill', target: 'morcego', count: 35, reward: { coins: 160, xp: 350 } },
  { id: 'c2', zone: 2, text: 'Derrote 15 Golems de Pedra',   type: 'kill', target: 'golem',   count: 15, reward: { coins: 220, xp: 450 } },
  { id: 'c3', zone: 2, text: 'Derrote 4 inimigos Elite',     type: 'elite', target: 2,        count: 4,  reward: { coins: 200, xp: 400, potions: 3 } },
  { id: 'c4', zone: 2, text: 'Derrote o Golem Ancião',       type: 'boss', target: 'golemAnciao', count: 1, reward: { coins: 450, xp: 700, potions: 3 } },

  { id: 'd1', zone: 3, text: 'Derrote 30 Escorpiões',      type: 'kill',  target: 'escorpiao', count: 30, reward: { coins: 350, xp: 900 } },
  { id: 'd2', zone: 3, text: 'Derrote 20 Múmias',          type: 'kill',  target: 'mumia',     count: 20, reward: { coins: 380, xp: 950 } },
  { id: 'd3', zone: 3, text: 'Derrote 5 inimigos Elite',   type: 'elite', target: 3,           count: 5,  reward: { coins: 400, xp: 900, potions: 4 } },
  { id: 'd4', zone: 3, text: 'Derrote o Escorpião Rei',    type: 'boss',  target: 'escorpiaoRei', count: 1, reward: { coins: 800, xp: 1500, potions: 4 } },

  { id: 'k1', zone: 4, text: 'Derrote 35 Esqueletos',          type: 'kill',  target: 'esqueleto', count: 35, reward: { coins: 600, xp: 1800 } },
  { id: 'k2', zone: 4, text: 'Derrote 15 Cavaleiros Sombrios', type: 'kill',  target: 'cavaleiro', count: 15, reward: { coins: 700, xp: 2200 } },
  { id: 'k3', zone: 4, text: 'Derrote 5 inimigos Elite',       type: 'elite', target: 4,           count: 5,  reward: { coins: 700, xp: 2000, potions: 5 } },
  { id: 'k4', zone: 4, text: 'Derrote o Lorde Sombrio',        type: 'boss',  target: 'lordeSombrio', count: 1, reward: { coins: 3000, xp: 5000 } },
];

// ---------- Conquistas (cada uma dá 1 ponto de talento) ----------
// check recebe o save S e devolve true quando a conquista foi obtida
const ACHIEVEMENTS = [
  { id: 'primeiro',   icon: 'sword', name: 'Primeiro Sangue',      desc: 'Derrote o primeiro inimigo.',                 check: s => s.totalKills >= 1 },
  { id: 'cacador',    icon: 'bow', name: 'Caçador',              desc: 'Derrote 500 inimigos.',                       check: s => s.totalKills >= 500 },
  { id: 'exterminio', icon: 'skull', name: 'Exterminador',         desc: 'Derrote 5.000 inimigos.',                     check: s => s.totalKills >= 5000 },
  { id: 'elites',     icon: 'flame', name: 'Caçador de Elites',    desc: 'Derrote 50 inimigos elite.',                  check: s => s.stats.elites >= 50 },
  { id: 'ladrao',     icon: 'coin', name: 'Pega Ladrão',          desc: 'Pegue um Gnomo Ladrão.',                      check: s => s.stats.thieves >= 1 },
  { id: 'libertador', icon: 'crown', name: 'Libertador',           desc: 'Derrote os 4 chefes.',                        check: s => Object.keys(s.bosses).length >= 4 },
  { id: 'intocavel',  icon: 'shield', name: 'Intocável',            desc: 'Derrote um chefe sem levar nenhum dano.',     check: s => s.stats.flawless >= 1 },
  { id: 'relampago',  icon: 'clock', name: 'Relâmpago',            desc: 'Derrote um chefe em menos de 60 segundos.',   check: s => Object.values(s.bossTimes).some(t => t < 60) },
  { id: 'lendario',   icon: 'sparkle', name: 'Lendário',             desc: 'Encontre um item lendário.',                  check: s => s.stats.legendaries >= 1 },
  { id: 'ferreiro',   icon: 'hammer', name: 'Obra-Prima',           desc: 'Aprimore um item até +10.',                   check: s => s.stats.maxPlus >= 10 },
  { id: 'rico',       icon: 'coin', name: 'Rico',                 desc: 'Tenha 10.000 moedas de uma vez.',             check: s => s.coins >= 10000 },
  { id: 'eventos',    icon: 'dice', name: 'Aventureiro',          desc: 'Complete 10 eventos de zona.',                check: s => s.stats.events >= 10 },
  { id: 'mestre',     icon: 'book', name: 'Mestre das Técnicas',  desc: 'Aprenda 4 habilidades.',                      check: s => SKILLS.filter(k => s.skillRanks[k.id] > 0).length >= 4 },
  { id: 'todas',      icon: 'book', name: 'Oito Caminhos',         desc: 'Aprenda as 8 habilidades.',                   check: s => SKILLS.every(k => s.skillRanks[k.id] > 0) },
  { id: 'mais20',     icon: 'hammer', name: 'Forja do Fundo',      desc: 'Aprimore um item até +20.',                   check: s => s.stats.maxPlus >= 20 },
  { id: 'cacadas',    icon: 'bow', name: 'Terror dos Monstros',    desc: 'Vença as 5 caçadas do Gael.',                 check: s => Object.keys(s.huntsDone).length >= 5 },
  { id: 'portas',     icon: 'key', name: 'Quatro Portas',          desc: 'Abra as 4 portas seladas.',                   check: s => [1, 2, 3, 4].every(z => s.places[`${z}:porta`]) },
  { id: 'renasceu',   icon: 'sparkle', name: 'De Novo, Kael',      desc: 'Renasça pela primeira vez.',                  check: s => s.rebirths >= 1 },
  { id: 'nivel30',    icon: 'star', name: 'Veterano',             desc: 'Chegue ao nível 30.',                         check: s => s.level >= 30 },
  { id: 'abismo5',    icon: 'abyss', name: 'Mergulhador',          desc: 'Conclua o andar 5 do Abismo.',                check: s => s.abyssBest >= 5 },
  { id: 'abismo15',   icon: 'spiral', name: 'Filho do Abismo',      desc: 'Conclua o andar 15 do Abismo.',               check: s => s.abyssBest >= 15 },
  { id: 'pesadelo',   icon: 'skull', name: 'Pesadelo Vencido',     desc: 'Derrote o Lorde Sombrio no Modo Pesadelo.',   check: s => !!s.bossTimes.lordeSombrio_pesadelo },
  { id: 'teimoso',    icon: 'grave', name: 'Teimoso',              desc: 'Caia 10 vezes e continue lutando.',           check: s => s.stats.deaths >= 10 },
];

// ---------- Tutorial (primeira partida) ----------
const TUTORIAL = [
  { text: 'Ande pela vila',                      key: 'WASD ou setas',          touch: 'arraste no lado esquerdo da tela' },
  { text: 'Ataque 3 vezes',                      key: 'clique do mouse',        touch: 'toque no lado direito da tela' },
  { text: 'Esquive uma vez',                     key: 'Espaço ou Shift',        touch: 'botão de esquiva' },
  { text: 'Fale com o Ancião Gael',              key: 'tecla E perto dele',     touch: 'toque nele' },
  { text: 'Entre no portal da Floresta Maldita', key: 'fique parado em cima',   touch: 'fique parado em cima' },
];
const TUTORIAL_DONE = 99;

// ---------- História ----------
const STORY = {
  intro: [
    { title: 'Aurin, a vila das lanternas', text: 'Por séculos, as lanternas de Aurin mantiveram a escuridão longe. Quatro guardiões protegiam as terras ao redor: a floresta, a caverna, o deserto e o castelo.' },
    { title: 'A noite que não acabou', text: 'Até que o Lorde Sombrio voltou. Um por um, os guardiões foram corrompidos e viraram monstros. A noite caiu sobre Aurin... e nunca mais terminou.' },
    { title: 'Kael', text: 'Você é Kael, o último guarda da vila. Só tem uma espada de madeira e muita teimosia. O Ancião Gael diz que isso é o suficiente para começar.' },
  ],
  ending: [
    { title: 'O Lorde Sombrio caiu', text: 'Com o último golpe, a armadura do Lorde Sombrio se desfez em cinzas. Pela primeira vez em anos, o céu sobre Aurin clareou um pouco.' },
    { title: 'Os guardiões descansam', text: 'Livres da corrupção, os espíritos dos quatro guardiões agradeceram a Kael antes de sumir na luz das lanternas.' },
    { title: 'Mas algo ainda respira lá embaixo...', text: 'Sob o castelo, uma fenda se abriu: o Abismo Infinito. E Gael sussurra que as terras ainda guardam pesadelos piores. A lenda de Kael está só começando.' },
  ],
};
// Falas dos chefes: ao aparecer, na 2ª fase e ao cair
const BOSS_LINES = {
  reiSlime: {
    intro: ['Kael... o garoto da lanterna. A floresta era minha antes de ser podre. Agora é podre e MINHA.', 'De novo você? Eu me refaço. Sempre me refaço.'],
    phase: 'Você corta, eu me divido. Quantos de mim você aguenta?',
    death: 'As árvores... estão respirando de novo... que nojo.',
  },
  golemAnciao: {
    intro: ['Mil anos guardei esta caverna. Mil anos não deixei ninguém passar.', 'A pedra não esquece. Nem perdoa.'],
    phase: 'O TETO VAI CAIR SOBRE NÓS DOIS.',
    death: 'Enfim... posso dormir. Guarde o caminho por mim, pequeno.',
  },
  escorpiaoRei: {
    intro: ['Sinto o calor do seu medo, humano. Brilha como uma fogueira no deserto.', 'Voltou para virar areia?'],
    phase: 'A tempestade é minha casa. Tente me achar nela.',
    death: 'O deserto... fica com o resto...',
  },
  lordeSombrio: {
    intro: ['Então este é o herói de Aurin. Esperava alguém mais alto.', 'Eu já caí antes. A escuridão sempre me levanta.'],
    phase: 'Chega de brincar. Veja o que os guardiões viram antes de cair.',
    death: 'A lanterna... ainda queima... impossível...',
  },
};
// Falas dos NPCs por etapa (0 = nenhum chefe derrotado ... 4 = todos, 5 = jogo zerado)
const NPC_LINES = {
  gael: [
    'A escuridão cresce a cada noite, Kael. Comece pela Floresta Maldita. O Rei Slime já foi o guardião das árvores... hoje só sobrou a podridão.',
    'O Rei Slime caiu! Sinto as árvores respirarem de novo. Mas na caverna, o Golem Ancião ainda guarda o caminho com pedra e ódio.',
    'O Golem dorme outra vez. Cuidado no deserto: o Escorpião Rei enxerga até o calor do seu corpo.',
    'Três guardiões libertos. Só resta o castelo... e quem mora nele. O Lorde Sombrio sabe que você está indo, Kael.',
    'Você enfrentou os quatro guardiões. Se o Lorde Sombrio ainda respira, é questão de tempo. Termine as tarefas e acabe com isso.',
    'Você venceu, Kael. Mas a escuridão nunca morre de verdade. Se quiser, posso deixar as terras como num pesadelo... ou você pode descer o Abismo.',
  ],
  brom: [
    'Hm. Mais um aventureiro. Traga minério e eu transformo esse ferro velho em algo que corta.',
    'O Rei Slime deixou as estradas livres. Minério da floresta é mole, mas serve. Quer forjar?',
    'Pedra Lunar! Agora sim. Com isso eu abro encaixes até em capacete de soldado.',
    'Cinza do deserto entra em tudo, até na minha barba. Traga as gemas que achar: eu encaixo.',
    'Se for ao castelo, deixe a lâmina no ponto. Três itens fracos viram um bom na minha forja.',
    'O herói de Aurin usando ferro que eu forjei. Meu avô ia chorar. Eu não. Talvez um pouco.',
  ],
  otto: [
    'Poucos voltam vivos daquelas terras... mas quem volta, volta com ouro. O que vai levar?',
    'Ha! Ouvi dizer que o Rei Slime virou geleia. Meus fregueses voltaram a sair de casa. Vai comprar alguma coisa?',
    'Pedra Lunar da caverna! Isso vale ouro, garoto. Literalmente. Se quer afiar alguma coisa, fale com o Brom.',
    'Areia nas botas, cinza no cabelo... você está ficando com cara de herói. Compre algo antes de ir ao castelo.',
    'Se você entrar naquele castelo, leve poções. Muitas poções. Eu não aceito devolução de cliente morto.',
    'O herói de Aurin na minha barraca! Para você, os mesmos preços de sempre. Negócios são negócios.',
  ],
};
