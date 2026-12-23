/* =========================================================
   RISE OF KAEL — titlescene.js
   Cenário pintado da tela inicial: céu, lua, montanhas,
   o Castelo Sombrio ao longe e Kael no penhasco
   ========================================================= */
const TS = { w: 0, h: 0, sky: null, far: null, mid: null, near: null, stars: [], embers: [], bats: [], flash: 0, nextFlash: 6, t: 0 };

// Camadas fixas são pintadas uma vez (e de novo quando a janela muda de tamanho)
function buildTitleLayers() {
  TS.w = W; TS.h = H;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const PAD = 80;
  // Céu
  TS.sky = mk(W, H);
  let g = TS.sky.getContext('2d');
  const sg = g.createLinearGradient(0, 0, 0, H);
  sg.addColorStop(0, '#05040c'); sg.addColorStop(0.45, '#141030'); sg.addColorStop(0.7, '#2a1430'); sg.addColorStop(0.85, '#4a1a24'); sg.addColorStop(1, '#1a0a10');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  // Brilho vermelho atrás do castelo
  const cx = W * 0.84, cy = H * 0.6;
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5);
  rg.addColorStop(0, 'rgba(200,50,40,0.35)'); rg.addColorStop(1, 'rgba(200,50,40,0)');
  g.fillStyle = rg; g.fillRect(0, 0, W, H);
  // Nuvens finas
  for (let i = 0; i < 9; i++) {
    const y = H * rand(0.12, 0.5), x = rand(-100, W), w = rand(200, 520);
    const cg = g.createLinearGradient(x, 0, x + w, 0);
    cg.addColorStop(0, 'rgba(60,40,80,0)'); cg.addColorStop(0.5, `rgba(70,50,90,${rand(0.15, 0.3)})`); cg.addColorStop(1, 'rgba(60,40,80,0)');
    g.fillStyle = cg; g.beginPath(); g.ellipse(x + w / 2, y, w / 2, rand(6, 16), 0, 0, TAU); g.fill();
  }
  TS.stars = [];
  for (let i = 0; i < 160; i++) TS.stars.push({ x: rand(0, W), y: rand(0, H * 0.55), r: rand(0.4, 1.6), p: rand(0, TAU), s: rand(1, 3) });

  // Montanhas distantes com o castelo
  TS.far = mk(W + PAD * 2, H);
  g = TS.far.getContext('2d');
  const ridge = (gc, base, amp, freq, color, seed) => {
    gc.fillStyle = color; gc.beginPath(); gc.moveTo(0, H);
    for (let x = 0; x <= gc.canvas.width; x += 8) {
      const y = base - Math.abs(Math.sin(x * freq + seed)) * amp - Math.sin(x * freq * 2.7 + seed * 2) * amp * 0.25 - Math.sin(x * freq * 7.1 + seed) * amp * 0.06;
      gc.lineTo(x, y);
    }
    gc.lineTo(gc.canvas.width, H); gc.closePath(); gc.fill();
  };
  ridge(g, H * 0.66, H * 0.16, 0.004, '#1c1430', 1.3);
  // Pico do castelo
  const px = W * (W < 700 ? 0.8 : 0.84) + PAD, py = H * 0.5;
  g.fillStyle = '#1c1430';
  g.beginPath(); g.moveTo(px - W * 0.2, H * 0.7); g.quadraticCurveTo(px - 60, py + 30, px - 30, py); g.lineTo(px + 50, py); g.quadraticCurveTo(px + 90, py + 40, px + W * 0.22, H * 0.7); g.fill();
  drawCastleSilhouette(g, px, py, Math.min(1.25, H / 600));
  TS.castle = { x: px - PAD, y: py, k: Math.min(1.25, H / 600) };

  // Montanhas do meio com pinheiros
  TS.mid = mk(W + PAD * 2, H);
  g = TS.mid.getContext('2d');
  ridge(g, H * 0.8, H * 0.12, 0.006, '#120c1c', 4.1);
  g.fillStyle = '#0d0915';
  for (let x = 0; x < TS.mid.width; x += rand(10, 22)) {
    const base = H * 0.8 - Math.abs(Math.sin(x * 0.006 + 4.1)) * H * 0.12 - Math.sin(x * 0.006 * 2.7 + 8.2) * H * 0.03 + 6;
    const h = rand(18, 40) * (H / 600);
    g.beginPath(); g.moveTo(x, base - h); g.lineTo(x - h * 0.28, base + 4); g.lineTo(x + h * 0.28, base + 4); g.fill();
  }
  g.fillRect(0, H * 0.86, TS.mid.width, H);

  // Penhasco da frente
  TS.near = mk(W + PAD * 2, H);
  g = TS.near.getContext('2d');
  const small = W < 700;
  const clX = (small ? W * 0.14 : W * 0.16) + PAD, clY = H * 0.84;
  g.fillStyle = '#07050b';
  g.beginPath(); g.moveTo(0, H);
  g.lineTo(0, H * 0.8);
  g.quadraticCurveTo(clX * 0.5, H * 0.79, clX - 90, clY + 4);
  g.lineTo(clX - 40, clY - 2); g.lineTo(clX + 30, clY); g.lineTo(clX + 70, clY + 6);
  g.quadraticCurveTo(clX + 140, clY + 30, clX + 170, H * 0.95);
  g.lineTo(TS.near.width, H * 0.97); g.lineTo(TS.near.width, H); g.closePath(); g.fill();
  // Luz da lua na borda do penhasco
  g.strokeStyle = 'rgba(150,160,220,0.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(clX - 40, clY - 2); g.lineTo(clX + 30, clY); g.lineTo(clX + 70, clY + 6); g.stroke();
  // Capim seco
  g.strokeStyle = '#0c0812'; g.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) { const x = rand(0, clX + 120), y = x < clX - 90 ? H * 0.8 + (clX - 90 - x) * -0.002 * H * 0 : clY; g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x + rand(-4, 4), y - rand(5, 12)); g.stroke(); }
  TS.kael = { x: clX - PAD - 5, y: clY - 1, k: Math.min(2.4, H / 330) * (small ? 0.7 : 1) };
  TS.embers = []; TS.bats = [];
}

function drawCastleSilhouette(g, x, y, k) {
  const C = '#120c1e';
  g.fillStyle = C;
  const tower = (tx, w, h, roof) => {
    g.fillRect(tx - w / 2, y - h, w, h);
    if (roof) { g.beginPath(); g.moveTo(tx - w / 2 - 3 * k, y - h); g.lineTo(tx, y - h - roof); g.lineTo(tx + w / 2 + 3 * k, y - h); g.fill(); }
    else for (let i = -w / 2; i < w / 2; i += 6 * k) g.fillRect(tx + i, y - h - 5 * k, 3.5 * k, 5 * k);
  };
  g.fillRect(x - 60 * k, y - 34 * k, 120 * k, 36 * k);
  for (let i = -60; i < 60; i += 8) g.fillRect(x + i * k, y - 40 * k, 4.5 * k, 6 * k);
  tower(x - 64 * k, 18 * k, 70 * k, 22 * k);
  tower(x + 64 * k, 18 * k, 62 * k, 20 * k);
  tower(x - 22 * k, 22 * k, 96 * k, 0);
  tower(x + 14 * k, 26 * k, 128 * k, 40 * k);
  tower(x + 38 * k, 12 * k, 82 * k, 18 * k);
  // Ponte e estandarte
  g.fillRect(x + 14 * k - 1, y - 128 * k - 40 * k - 16 * k, 2, 16 * k);
  g.beginPath(); g.moveTo(x + 15 * k, y - 184 * k); g.lineTo(x + 30 * k, y - 180 * k); g.lineTo(x + 15 * k, y - 176 * k); g.fill();
  TS.windows = [[-22, -80], [-22, -60], [14, -110], [14, -88], [14, -64], [-64, -50], [64, -44], [38, -60], [-40, -20], [0, -20], [40, -20]].map(([dx, dy]) => ({ dx, dy, p: rand(0, TAU) }));
}

function drawTitleScene(dt) {
  if (TS.w !== W || TS.h !== H || !TS.sky) buildTitleLayers();
  TS.t += dt;
  const t = TS.t, PAD = 80;
  // Paralaxe leve: segue o mouse no computador, balança devagar no celular
  const mx = Input.mouse ? (Input.mouse.x / W - 0.5) : Math.sin(t * 0.1) * 0.3;
  const my = Input.mouse ? (Input.mouse.y / H - 0.5) : 0;
  ctx.drawImage(TS.sky, 0, 0);
  // Estrelas piscando
  for (const s of TS.stars) {
    ctx.globalAlpha = 0.35 + Math.sin(t * s.s + s.p) * 0.3;
    ctx.fillStyle = '#e8e4ff'; circle(s.x - mx * 4, s.y - my * 3, s.r);
  }
  ctx.globalAlpha = 1;
  // Lua com halo
  const mX = W * 0.16 - mx * 6, mY = H * 0.2 - my * 4, mR = Math.min(W, H) * 0.075;
  const halo = ctx.createRadialGradient(mX, mY, mR * 0.8, mX, mY, mR * 4.5);
  halo.addColorStop(0, 'rgba(200,210,255,0.28)'); halo.addColorStop(1, 'rgba(200,210,255,0)');
  ctx.fillStyle = halo; ctx.fillRect(mX - mR * 5, mY - mR * 5, mR * 10, mR * 10);
  const mg = ctx.createRadialGradient(mX - mR * 0.3, mY - mR * 0.3, mR * 0.1, mX, mY, mR);
  mg.addColorStop(0, '#fbf6e8'); mg.addColorStop(1, '#c8c4d8');
  ctx.fillStyle = mg; circle(mX, mY, mR);
  ctx.fillStyle = 'rgba(120,110,140,0.25)';
  circle(mX - mR * 0.35, mY - mR * 0.15, mR * 0.22); circle(mX + mR * 0.25, mY + mR * 0.3, mR * 0.16); circle(mX + mR * 0.3, mY - mR * 0.35, mR * 0.1);
  // Relâmpago distante de vez em quando
  TS.nextFlash -= dt;
  if (TS.nextFlash <= 0) { TS.flash = 0.35; TS.nextFlash = rand(7, 14); if (Snd.play && S.settings.sfx > 0) Snd.play('thunder'); }
  if (TS.flash > 0) {
    TS.flash -= dt;
    const f = TS.flash > 0.25 || (TS.flash < 0.15 && TS.flash > 0.08) ? 1 : 0;
    if (f) { ctx.fillStyle = 'rgba(190,180,255,0.18)'; ctx.fillRect(0, 0, W, H * 0.75); }
  }
  // Camadas
  ctx.drawImage(TS.far, -PAD - mx * 10, -my * 4);
  // Janelas acesas do castelo
  const c = TS.castle;
  for (const w of TS.windows) {
    const fl = 0.6 + Math.sin(t * 3 + w.p) * 0.25 + Math.sin(t * 11 + w.p) * 0.1;
    const x = c.x + w.dx * c.k - mx * 10, y = c.y + w.dy * c.k - my * 4;
    ctx.fillStyle = `rgba(255,${120 + fl * 60 | 0},50,${fl})`; ctx.fillRect(x - 1.5 * c.k, y - 3 * c.k, 3 * c.k, 5 * c.k);
    const wg = ctx.createRadialGradient(x, y, 0, x, y, 12 * c.k);
    wg.addColorStop(0, `rgba(255,120,40,${0.35 * fl})`); wg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = wg; ctx.fillRect(x - 12 * c.k, y - 12 * c.k, 24 * c.k, 24 * c.k);
  }
  // Morcegos saindo do castelo
  if (Math.random() < dt * 0.4 && TS.bats.length < 6) TS.bats.push({ x: c.x + rand(-20, 20), y: c.y - 100 * c.k, vx: rand(-60, 60) || 30, vy: rand(-30, -10), t: rand(0, 5), life: 9 });
  ctx.fillStyle = '#0a0612';
  for (let i = TS.bats.length - 1; i >= 0; i--) {
    const b = TS.bats[i];
    b.t += dt; b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt + Math.sin(b.t * 3) * 0.4;
    if (b.life <= 0) { TS.bats.splice(i, 1); continue; }
    const fl = Math.sin(b.t * 18) * 4, s = 1 + (9 - b.life) * 0.08;
    ctx.beginPath(); ctx.moveTo(b.x - 7 * s, b.y + fl); ctx.lineTo(b.x - 2 * s, b.y); ctx.lineTo(b.x, b.y + 2 * s); ctx.lineTo(b.x + 2 * s, b.y); ctx.lineTo(b.x + 7 * s, b.y + fl); ctx.lineTo(b.x, b.y - 1); ctx.fill();
  }
  // Neblina entre as camadas
  drawTitleFog(t, H * 0.68, 0.22, mx * 14);
  ctx.drawImage(TS.mid, -PAD - mx * 20, -my * 6);
  drawTitleFog(t * 1.4 + 30, H * 0.85, 0.28, mx * 24);
  ctx.drawImage(TS.near, -PAD - mx * 34, -my * 8);
  drawTitleKael(t, TS.kael.x - mx * 34 + 0, TS.kael.y - my * 8, TS.kael.k);
  // Brasas subindo
  if (TS.embers.length < 70 && Math.random() < 0.7) TS.embers.push({ x: rand(0, W), y: H + 10, vx: rand(-15, 25), vy: rand(-70, -30), life: rand(4, 8), s: rand(1, 2.6), p: rand(0, TAU) });
  ctx.globalCompositeOperation = 'lighter';
  for (let i = TS.embers.length - 1; i >= 0; i--) {
    const e = TS.embers[i];
    e.life -= dt; e.x += (e.vx + Math.sin(t * 2 + e.p) * 20) * dt; e.y += e.vy * dt;
    if (e.life <= 0 || e.y < -10) { TS.embers.splice(i, 1); continue; }
    const a = Math.min(1, e.life / 2) * (0.6 + Math.sin(t * 8 + e.p) * 0.3);
    ctx.fillStyle = `rgba(255,${140 + (e.p * 20 | 0)},60,${a})`; circle(e.x, e.y, e.s);
    ctx.fillStyle = `rgba(255,120,40,${a * 0.25})`; circle(e.x, e.y, e.s * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
  // Vinheta
  const vg = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function drawTitleFog(t, y, a, off) {
  for (let i = 0; i < 4; i++) {
    const x = ((t * (8 + i * 3) + i * 400) % (W + 600)) - 300 - off;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 320);
    g.addColorStop(0, `rgba(120,110,150,${a})`); g.addColorStop(1, 'rgba(120,110,150,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.22); ctx.translate(-x, -y);
    ctx.fillStyle = g; ctx.fillRect(x - 320, y - 320, 640, 640);
    ctx.restore();
  }
}

// Kael de costas, olhando o castelo, com a capa ao vento
function drawTitleKael(t, x, y, k) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  const body = '#06040a', rim = 'rgba(170,180,240,0.55)';
  const wave = Math.sin(t * 1.8), wave2 = Math.sin(t * 2.6 + 1);
  // Capa
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-9, -44);
  ctx.quadraticCurveTo(-20 + wave * 3, -20, -34 + wave * 6, -4 + wave2 * 3);
  ctx.quadraticCurveTo(-46 + wave * 8, 2 + wave2 * 4, -56 + wave * 10, -2 + wave2 * 6);
  ctx.quadraticCurveTo(-36 + wave * 4, 6, -8, 2);
  ctx.lineTo(9, 2); ctx.lineTo(10, -44); ctx.closePath(); ctx.fill();
  // Pernas
  ctx.fillRect(-7, -6, 5.5, 8); ctx.fillRect(2, -6, 5.5, 8);
  // Tronco e ombros
  ctx.beginPath(); ctx.moveTo(-11, -44); ctx.lineTo(11, -44); ctx.lineTo(9, -6); ctx.lineTo(-9, -6); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(-11, -42, 5.5, 0, TAU); ctx.arc(11, -42, 5.5, 0, TAU); ctx.fill();
  // Capuz
  ctx.beginPath(); ctx.arc(0, -53, 10, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-6, -60); ctx.lineTo(-16 + wave * 2, -52); ctx.lineTo(-7, -47); ctx.fill();
  // Espada apoiada no chão, à direita
  ctx.save(); ctx.translate(16, -24); ctx.rotate(0.12);
  ctx.fillRect(-1.5, -10, 3, 10);
  ctx.fillRect(-7, 0, 14, 3);
  ctx.beginPath(); ctx.moveTo(-2.5, 3); ctx.lineTo(2.5, 3); ctx.lineTo(1.5, 28); ctx.lineTo(0, 32); ctx.lineTo(-1.5, 28); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(200,210,255,0.6)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.moveTo(1.8, 4); ctx.lineTo(1, 28); ctx.stroke();
  ctx.restore();
  // Contorno iluminado pela lua (lado direito)
  ctx.strokeStyle = rim; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, -53, 10, -1.3, 0.6); ctx.stroke();
  ctx.beginPath(); ctx.arc(11, -42, 5.5, -1.4, 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -40); ctx.lineTo(9.3, -8); ctx.stroke();
  // Olhos brilhando de leve (o único ponto de cor)
  ctx.fillStyle = 'rgba(160,220,255,0.9)'; ctx.fillRect(7, -55, 2, 1.5);
  const eg = ctx.createRadialGradient(8, -54, 0, 8, -54, 5);
  eg.addColorStop(0, 'rgba(140,215,255,0.35)'); eg.addColorStop(1, 'rgba(140,215,255,0)');
  ctx.fillStyle = eg; ctx.fillRect(3, -59, 10, 10);
  ctx.restore();
}
