/* =========================================================
   RISE OF KAEL — audio.js
   Efeitos sonoros e música gerados por código (WebAudio),
   sem nenhum arquivo de áudio. O som só liga depois do
   primeiro clique/tecla (regra dos navegadores).
   ========================================================= */

const Snd = (() => {
  let ac = null, master, sfxBus, musicBus, noiseBuf, musicFilter;
  const lastPlay = {};

  // Temas por zona: nota base (MIDI), escala, andamento e timbre
  const THEMES = [
    { root: 57, scale: [0, 2, 3, 5, 7, 9, 10], bpm: 66, wave: 'triangle', prog: [0, 3, 4, 0] },  // Vila (dórico, calmo)
    { root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 78, wave: 'triangle', prog: [0, 5, 3, 4] },  // Floresta
    { root: 50, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 64, wave: 'sine',     prog: [0, 1, 0, 6] },  // Caverna (frígio)
    { root: 53, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 84, wave: 'triangle', prog: [0, 3, 4, 4] },  // Deserto (menor harmônica)
    { root: 48, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 74, wave: 'sawtooth', prog: [0, 5, 6, 4] },  // Castelo
    { root: 46, scale: [0, 1, 3, 5, 6, 8, 10], bpm: 90, wave: 'sawtooth', prog: [0, 1, 5, 4] },  // Abismo (lócrio)
  ];
  // Tela inicial: tema próprio com melodia fixa (graus da escala por colcheia; null = pausa)
  const _ = null;
  THEMES.title = { root: 50, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 60, wave: 'triangle', prog: [0, 5, 2, 6, 3, 0, 4, 4], melody: [
    4, _, _, 3, 4, _, 7, _,   5, _, _, 4, 5, _, _, _,   4, _, _, 2, 4, _, 9, _,   8, _, _, 7, 6, _, _, _,
    7, _, _, 5, 3, _, 5, _,   4, _, _, 2, 0, _, _, _,   1, _, 2, _, 3, _, 4, _,   6, _, _, _, 4, _, _, _] };
  // Tema de chefe de cada zona: escala própria, progressão e um riff fixo que repete (null = pausa)
  const BOSS_THEMES = [
    null,
    { root: 52, scale: [0, 2, 3, 5, 7, 8, 10], bpm: 128, wave: 'square',   prog: [0, 0, 5, 4], riff: [0, null, 0, 2, 3, null, 2, 0, 4, null, 3, 2, 0, null, -1, null] },      // Rei Slime
    { root: 45, scale: [0, 1, 3, 5, 7, 8, 10], bpm: 104, wave: 'sawtooth', prog: [0, 1, 0, 6], riff: [0, null, null, 0, 1, null, 0, null, 6, null, null, 5, 4, null, 1, null] }, // Golem
    { root: 50, scale: [0, 1, 4, 5, 7, 8, 10], bpm: 136, wave: 'square',   prog: [0, 1, 0, 4], riff: [0, 1, 2, 1, 0, null, 4, 3, 2, 1, 2, null, 0, 1, -1, null] },            // Escorpião (frígio dominante)
    { root: 43, scale: [0, 2, 3, 5, 7, 8, 11], bpm: 118, wave: 'sawtooth', prog: [0, 5, 3, 4], riff: [7, null, 6, 5, 4, null, 5, 4, 3, null, 2, null, 4, null, 7, null] },     // Lorde Sombrio
    { root: 41, scale: [0, 1, 3, 5, 6, 8, 10], bpm: 140, wave: 'sawtooth', prog: [0, 1, 4, 1], riff: [0, 4, null, 0, 1, null, 4, 6, 0, 4, null, 1, 0, null, 6, 5] },           // Abismo
  ];
  const music = { zone: 0, boss: false, step: 0, nextTime: 0, timer: null, arpIdx: 0 };

  const midi = n => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ac) { resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.connect(master);
    musicFilter = ac.createBiquadFilter(); musicFilter.type = 'lowpass'; musicFilter.frequency.value = 1800;
    musicBus = ac.createGain(); musicBus.connect(musicFilter); musicFilter.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setVolumes();
    music.nextTime = ac.currentTime + 0.1;
    music.timer = setInterval(scheduleMusic, 50);
  }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }
  function suspend() { if (ac && ac.state === 'running') ac.suspend(); }

  function setVolumes() {
    if (!ac) return;
    sfxBus.gain.value = S.settings.sfx;
    musicBus.gain.value = S.settings.music * 0.35;
  }

  // ---------- Peças básicas ----------
  function tone({ type = 'sine', f = 440, f2, dur = 0.1, vol = 0.2, delay = 0, attack = 0.005, bus = sfxBus }) {
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise({ dur = 0.1, vol = 0.2, f = 1000, f2, type = 'lowpass', delay = 0, q = 1, bus = sfxBus }) {
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(f, t);
    if (f2) flt.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(bus);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }
  const arp = (notes, step, opts) => notes.forEach((n, i) => tone({ f: n, delay: i * step, ...opts }));

  // ---------- Efeitos ----------
  const FX = {
    // Sons novos
    perfect:  () => { tone({ type: 'sine', f: 1400, f2: 350, dur: 0.6, vol: 0.12 }); tone({ type: 'triangle', f: 1760, dur: 0.3, vol: 0.07 }); noise({ dur: 0.5, vol: 0.1, f: 3000, f2: 300, type: 'bandpass', q: 2 }); },
    counter:  () => { tone({ type: 'sawtooth', f: 240, f2: 900, dur: 0.16, vol: 0.1 }); noise({ dur: 0.25, vol: 0.28, f: 4500, f2: 900, type: 'bandpass', q: 1.5 }); },
    fire:     () => noise({ dur: 0.5, vol: 0.14, f: 500, f2: 1600, type: 'bandpass' }),
    thunder:  () => { noise({ dur: 2.2, vol: 0.18, f: 260, f2: 60, attack: 0.02 }); noise({ dur: 0.25, vol: 0.12, f: 1800, f2: 300, delay: 0.05 }); },
    relic:    () => { [0, 4, 7, 12].forEach((n, i) => tone({ type: 'sine', f: 660 * Math.pow(2, n / 12), dur: 0.5, vol: 0.09, delay: i * 0.07 })); },
    rescue:   () => { [0, 4, 7, 9, 12].forEach((n, i) => tone({ type: 'triangle', f: 440 * Math.pow(2, n / 12), dur: 0.35, vol: 0.1, delay: i * 0.09 })); },
    rumble:   () => { noise({ dur: 0.9, vol: 0.22, f: 300, f2: 60 }); tone({ f: 60, f2: 35, dur: 0.8, vol: 0.2 }); },
    rockFall: () => { noise({ dur: 0.18, vol: 0.3, f: 900, f2: 200 }); tone({ f: 90, f2: 40, dur: 0.25, vol: 0.25 }); },
    anvil:    () => { tone({ type: 'square', f: 1250, f2: 1180, dur: 0.5, vol: 0.06 }); tone({ type: 'sine', f: 2480, dur: 0.7, vol: 0.05 }); noise({ dur: 0.05, vol: 0.25, f: 4000, type: 'highpass' }); },
    secret:   () => { [0, 7, 12, 16, 19, 24].forEach((n, i) => tone({ type: 'triangle', f: 523 * Math.pow(2, n / 12), dur: 0.6, vol: 0.08, delay: i * 0.06 })); },
    gem:      () => { tone({ type: 'sine', f: 1760, f2: 2640, dur: 0.25, vol: 0.08 }); tone({ type: 'sine', f: 2640, dur: 0.4, vol: 0.05, delay: 0.08 }); },
    warn:     () => { tone({ type: 'sawtooth', f: 160, f2: 240, dur: 0.18, vol: 0.06 }); },
    dodgeCancel: () => noise({ dur: 0.1, vol: 0.15, f: 3000, f2: 1200, type: 'bandpass', q: 2 }),
    swing:    () => noise({ dur: 0.12, vol: 0.22, f: 2200, f2: 600, type: 'bandpass', q: 1.5 }),
    swingBig: () => { noise({ dur: 0.22, vol: 0.32, f: 1600, f2: 300, type: 'bandpass', q: 1.2 }); tone({ type: 'sawtooth', f: 180, f2: 80, dur: 0.18, vol: 0.08 }); },
    hit:      () => { tone({ type: 'square', f: 220, f2: 70, dur: 0.08, vol: 0.12 }); noise({ dur: 0.06, vol: 0.18, f: 1200 }); },
    crit:     () => { FX.hit(); tone({ type: 'triangle', f: 880, f2: 1500, dur: 0.12, vol: 0.12, delay: 0.01 }); },
    kill:     () => { noise({ dur: 0.25, vol: 0.2, f: 700, f2: 100 }); tone({ f: 300, f2: 60, dur: 0.2, vol: 0.15 }); },
    coin:     () => { tone({ type: 'square', f: 988, dur: 0.05, vol: 0.05 }); tone({ type: 'square', f: 1319, dur: 0.12, vol: 0.05, delay: 0.05 }); },
    pickup:   () => arp([523, 659, 784], 0.06, { type: 'triangle', dur: 0.1, vol: 0.12 }),
    rare:     () => arp([523, 784, 1047, 1568], 0.07, { type: 'triangle', dur: 0.2, vol: 0.13 }),
    levelup:  () => arp([523, 659, 784, 1047, 1319], 0.08, { type: 'triangle', dur: 0.25, vol: 0.14 }),
    quest:    () => arp([659, 784, 988, 1319], 0.09, { type: 'triangle', dur: 0.3, vol: 0.13 }),
    hurt:     () => { tone({ type: 'sawtooth', f: 170, f2: 60, dur: 0.2, vol: 0.18 }); noise({ dur: 0.14, vol: 0.18, f: 600 }); },
    potion:   () => { for (let i = 0; i < 4; i++) tone({ f: 400 + i * 120, f2: 900 + i * 150, dur: 0.08, vol: 0.08, delay: i * 0.06 }); },
    dodge:    () => noise({ dur: 0.15, vol: 0.14, f: 3000, f2: 700, type: 'highpass' }),
    roar:     () => { tone({ type: 'sawtooth', f: 95, f2: 45, dur: 1.1, vol: 0.28, attack: 0.08 }); noise({ dur: 1.0, vol: 0.25, f: 500, f2: 120 }); },
    bossDie:  () => { noise({ dur: 1.6, vol: 0.35, f: 900, f2: 50 }); tone({ f: 130, f2: 30, dur: 1.5, vol: 0.3 }); arp([392, 523, 659, 784], 0.15, { type: 'triangle', dur: 0.4, vol: 0.1 }); },
    explode:  () => { noise({ dur: 0.5, vol: 0.45, f: 1200, f2: 70 }); tone({ f: 110, f2: 30, dur: 0.45, vol: 0.35 }); },
    shoot:    () => tone({ type: 'square', f: 660, f2: 300, dur: 0.08, vol: 0.04 }),
    bossShot: () => { tone({ type: 'sawtooth', f: 320, f2: 120, dur: 0.25, vol: 0.12 }); noise({ dur: 0.2, vol: 0.12, f: 2000, f2: 400, type: 'bandpass' }); },
    slam:     () => { tone({ f: 130, f2: 30, dur: 0.45, vol: 0.45 }); noise({ dur: 0.35, vol: 0.3, f: 500, f2: 80 }); },
    charge:   () => noise({ dur: 0.5, vol: 0.2, f: 300, f2: 1400, type: 'bandpass', q: 2 }),
    summon:   () => arp([220, 233, 262], 0.08, { type: 'sawtooth', dur: 0.25, vol: 0.07 }),
    spin:     () => noise({ dur: 0.35, vol: 0.28, f: 400, f2: 2600, type: 'bandpass', q: 2 }),
    dash:     () => { noise({ dur: 0.25, vol: 0.25, f: 3200, f2: 500, type: 'bandpass' }); tone({ type: 'sawtooth', f: 200, f2: 700, dur: 0.2, vol: 0.07 }); },
    wave:     () => { tone({ f: 220, f2: 40, dur: 0.6, vol: 0.4 }); noise({ dur: 0.5, vol: 0.3, f: 1600, f2: 90 }); },
    fury:     () => { tone({ type: 'sawtooth', f: 110, f2: 240, dur: 0.6, vol: 0.15, attack: 0.05 }); noise({ dur: 0.6, vol: 0.2, f: 600, f2: 3000, type: 'bandpass' }); },
    death:    () => { tone({ type: 'triangle', f: 440, f2: 90, dur: 1.4, vol: 0.2 }); noise({ dur: 0.8, vol: 0.15, f: 400 }); },
    ui:       () => tone({ f: 720, dur: 0.05, vol: 0.05 }),
    buy:      () => { FX.coin(); tone({ type: 'triangle', f: 1568, dur: 0.15, vol: 0.06, delay: 0.1 }); },
    portal:   () => tone({ f: 300, f2: 1300, dur: 0.45, vol: 0.12, attack: 0.05 }),
    thief:    () => arp([1319, 1175, 1319, 1568], 0.07, { type: 'square', dur: 0.08, vol: 0.05 }),
    shield:   () => { tone({ type: 'triangle', f: 1600, f2: 400, dur: 0.25, vol: 0.14 }); noise({ dur: 0.2, vol: 0.15, f: 4000, type: 'highpass' }); },
    heal:     () => tone({ f: 600, f2: 1200, dur: 0.3, vol: 0.05 }),
    zap:      () => { noise({ dur: 0.18, vol: 0.25, f: 4000, f2: 1500, type: 'bandpass', q: 3 }); tone({ type: 'square', f: 1800, f2: 400, dur: 0.12, vol: 0.05 }); },
    puff:     () => noise({ dur: 0.4, vol: 0.18, f: 900, f2: 200 }),
    phase:    () => tone({ type: 'sine', f: 900, f2: 200, dur: 0.35, vol: 0.07 }),
    chestRattle: () => { noise({ dur: 0.09, vol: 0.22, f: 900, f2: 300, type: 'bandpass', q: 2 }); tone({ type: 'square', f: 140, f2: 90, dur: 0.06, vol: 0.06 }); },
    chestOpen:   () => { noise({ dur: 0.35, vol: 0.22, f: 400, f2: 1800, type: 'bandpass', q: 1.5 }); tone({ type: 'sawtooth', f: 90, f2: 180, dur: 0.3, vol: 0.08 }); tone({ type: 'triangle', f: 1200, f2: 2400, dur: 0.5, vol: 0.06, delay: 0.15 }); },
  };
  // Intervalo mínimo entre repetições do mesmo som (evita barulho em massa)
  const GAP = { zap: 0.1, puff: 0.2, coin: 0.035, hit: 0.03, crit: 0.03, kill: 0.04, shoot: 0.06, heal: 0.2, bossShot: 0.15 };

  function play(name) {
    if (!ac || ac.state !== 'running' || S.settings.sfx <= 0 || !FX[name]) return;
    const now = ac.currentTime;
    if (now - (lastPlay[name] || -1) < (GAP[name] || 0.025)) return;
    lastPlay[name] = now;
    FX[name]();
  }

  // ---------- Música ----------
  function scheduleMusic() {
    if (!ac || ac.state !== 'running') return;
    const th = (music.boss && BOSS_THEMES[music.zone]) || THEMES[music.zone] || THEMES[0];
    const bpm = th.bpm + (music.boss && !BOSS_THEMES[music.zone] ? 40 : 0);
    const stepDur = 60 / bpm / 2;   // colcheias
    while (music.nextTime < ac.currentTime + 0.25) {
      playStep(th, music.step, music.nextTime, stepDur);
      music.nextTime += stepDur;
      music.step = (music.step + 1) % 64;
    }
  }

  function note(th, degree, octave = 0) {
    const n = th.scale.length;
    const oct = Math.floor(degree / n);
    return th.root + th.scale[((degree % n) + n) % n] + 12 * (oct + octave);
  }

  function playStep(th, step, t, sd) {
    if (S.settings.music <= 0) return;
    const delay = Math.max(0, t - ac.currentTime);
    const bar = Math.floor(step / 8) % th.prog.length;
    const chord = th.prog[bar];
    const inBar = step % 8;
    // Acorde de fundo (pad) no começo de cada compasso
    if (inBar === 0) {
      for (const deg of [0, 2, 4]) tone({ type: 'sine', f: midi(note(th, chord + deg, -1)), dur: sd * 8.5, vol: 0.09, attack: 0.6, delay, bus: musicBus });
      tone({ type: th.wave, f: midi(note(th, chord, -2)), dur: sd * 8, vol: 0.05, attack: 0.3, delay, bus: musicBus });
    }
    // Arpejo suave em passos aleatórios
    const play = music.zone === 'title' ? false : music.boss ? inBar % 2 === 0 || Math.random() < 0.3 : Math.random() < (music.zone === 0 ? 0.35 : 0.45);
    if (play) {
      const degs = [0, 2, 4, 7];
      music.arpIdx = (music.arpIdx + (Math.random() < 0.7 ? 1 : 2)) % degs.length;
      const f = midi(note(th, chord + degs[music.arpIdx], music.boss ? 0 : 1));
      tone({ type: 'triangle', f, dur: sd * 1.8, vol: 0.06, delay, bus: musicBus });
      tone({ type: 'triangle', f, dur: sd * 1.5, vol: 0.02, delay: delay + sd * 1.5, bus: musicBus });  // eco
    }
    // Riff do chefe (melodia que gruda)
    if (music.boss && th.riff) {
      const r = th.riff[step % 16];
      if (r !== null) {
        const f = midi(note(th, r, 0));
        tone({ type: th.wave, f, dur: sd * 0.9, vol: 0.035, delay, bus: musicBus });
        tone({ type: 'triangle', f: f * 2, dur: sd * 0.6, vol: 0.02, delay, bus: musicBus });
      }
    }
    // Sabor de cada zona
    if (!music.boss) zoneFlavor(th, step, inBar, chord, delay, sd);
    // Chefe: baixo pulsando e batida
    if (music.boss) {
      if (inBar % 2 === 0) tone({ type: 'sawtooth', f: midi(note(th, chord, -2)), dur: sd * 0.9, vol: 0.08, delay, bus: musicBus });
      if (inBar === 0 || inBar === 4) tone({ f: 120, f2: 40, dur: 0.25, vol: 0.4, delay, bus: musicBus });
      if (inBar === 2 || inBar === 6) noise({ dur: 0.08, vol: 0.12, f: 5000, type: 'highpass', delay, bus: musicBus });
    }
  }

  function zoneFlavor(th, step, inBar, chord, delay, sd) {
    const z = music.zone;
    if (z === 'title') {
      // Tela inicial: melodia de flauta com eco, harpa subindo no acorde e um sino distante
      const m = th.melody[step];
      if (m !== null) {
        const f = midi(note(th, m, 1));
        tone({ type: 'sine', f, dur: sd * 3.2, vol: 0.085, attack: 0.08, delay, bus: musicBus });
        tone({ type: 'triangle', f, dur: sd * 2.4, vol: 0.03, attack: 0.05, delay, bus: musicBus });
        tone({ type: 'sine', f, dur: sd * 2.5, vol: 0.025, attack: 0.08, delay: delay + sd * 1.5, bus: musicBus });
      }
      tone({ type: 'triangle', f: midi(note(th, chord + [0, 2, 4, 7, 9, 7, 4, 2][inBar], 0)), dur: sd * 1.6, vol: 0.032, delay, bus: musicBus });
      if (step === 0 || step === 32) { tone({ type: 'sine', f: midi(note(th, 0, 2)), dur: 4, vol: 0.03, delay, bus: musicBus }); tone({ f: 55, f2: 40, dur: 1.4, vol: 0.2, delay, bus: musicBus }); }
    } else if (z === 0) {
      // Vila: alaúde dedilhado e, de dia, passarinhos
      if (inBar === 0 || inBar === 3 || inBar === 6) tone({ type: 'triangle', f: midi(note(th, chord + [0, 4, 2][inBar / 3 | 0], 0)), dur: 0.35, vol: 0.04, delay, bus: musicBus });
      if (Math.random() < 0.04 && typeof nightAmount === 'function' && nightAmount() < 0.4) { const b = rand(2600, 3600); tone({ type: 'sine', f: b, f2: b * 1.3, dur: 0.08, vol: 0.015, delay, bus: musicBus }); tone({ type: 'sine', f: b * 1.1, f2: b * 1.4, dur: 0.07, vol: 0.012, delay: delay + 0.1, bus: musicBus }); }
    } else if (z === 1) {
      // Floresta: flauta lenta
      if (step % 16 === 4 || step % 16 === 12) tone({ type: 'sine', f: midi(note(th, chord + (step % 32 < 16 ? 4 : 2), 1)), dur: sd * 3, vol: 0.035, attack: 0.15, delay, bus: musicBus });
    } else if (z === 2) {
      // Caverna: gotas pingando
      if (Math.random() < 0.12) { const f = rand(1400, 2400); tone({ type: 'sine', f, f2: f * 0.5, dur: 0.12, vol: 0.03, delay, bus: musicBus }); }
    } else if (z === 3) {
      // Deserto: percussão de mão
      if (inBar === 0 || inBar === 3 || inBar === 6) tone({ f: inBar ? 220 : 140, f2: 80, dur: 0.15, vol: 0.12, delay, bus: musicBus });
      if (inBar === 5) noise({ dur: 0.05, vol: 0.05, f: 3000, type: 'bandpass', delay, bus: musicBus });
    } else if (z === 4) {
      // Castelo: órgão grave e sino
      if (inBar === 0) tone({ type: 'square', f: midi(note(th, chord, -1)), dur: sd * 8, vol: 0.018, attack: 0.4, delay, bus: musicBus });
      if (step % 32 === 0) tone({ type: 'sine', f: midi(note(th, 0, 1)), dur: 2.5, vol: 0.04, delay, bus: musicBus });
    } else {
      // Abismo: zumbido dissonante
      if (step % 16 === 0) tone({ type: 'sawtooth', f: midi(note(th, 1, -2)), dur: sd * 16, vol: 0.02, attack: 1, delay, bus: musicBus });
    }
  }
  function setZone(id) {
    if (id === 'title' && music.zone !== 'title') music.step = 0;   // a melodia começa do início
    music.zone = id; music.arpIdx = 0;
  }
  function setBoss(on) {
    music.boss = on;
    if (musicFilter) musicFilter.frequency.setTargetAtTime(on ? 3200 : 1800, ac.currentTime, 0.5);
  }
  function toggleMute() {
    const muted = S.settings.sfx <= 0 && S.settings.music <= 0;
    if (muted) { S.settings.sfx = S.settings.prevSfx || 0.8; S.settings.music = S.settings.prevMusic || 0.5; }
    else { S.settings.prevSfx = S.settings.sfx; S.settings.prevMusic = S.settings.music; S.settings.sfx = 0; S.settings.music = 0; }
    setVolumes();
    saveGame();
    return !muted;
  }

  return { init, play, resume, suspend, setVolumes, setZone, setBoss, toggleMute };
})();
