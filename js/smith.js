/* =========================================================
   RISE OF KAEL — smith.js
   Brom, o Ferreiro: desmontar, reforjar, gemas e fundir itens
   ========================================================= */
let smithTab = 'aprimorar';
let fuseArmed = '';

function smithItems() {
  // Itens que o ferreiro pode mexer: inventário + equipados
  return [...Object.values(S.equip).filter(i => i && !i.wooden), ...S.inventory];
}
function canPay(c) { return S.coins >= (c.coins || 0) && S.ore >= (c.ore || 0); }
function pay(c) { S.coins -= c.coins || 0; S.ore -= c.ore || 0; }
function costText(c) {
  return [c.ore ? `<span class="${S.ore >= c.ore ? 'have' : 'lack'}">${ico('hammer')} ${c.ore} minério</span>` : '',
          c.coins ? `<span class="${S.coins >= c.coins ? 'have' : 'lack'}">${ico('coin')} ${c.coins}</span>` : ''].filter(Boolean).join(' · ');
}

// ---------- Ações ----------
function salvageItem(id) {
  const idx = S.inventory.findIndex(i => i.id === id);
  if (idx < 0 || S.inventory[idx].locked) return 0;
  const it = S.inventory[idx];
  S.inventory.splice(idx, 1);
  for (const g of it.gems || []) if (g) S.gems[g] = (S.gems[g] || 0) + 1;   // gemas voltam
  const n = SMITH.salvage(it);
  S.ore += n;
  return n;
}
function reforgeAffix(it, ai) {
  const c = SMITH.reforge(it);
  if (!canPay(c) || !it.affixes[ai]) return false;
  pay(c);
  const used = it.affixes.map(a => a.id);
  const options = Object.keys(AFFIXES).filter(id => !used.includes(id) || id === it.affixes[ai].id);
  const id = pick(options), A = AFFIXES[id];
  it.affixes[ai] = { id, v: Math.max(1, Math.round((A.min + A.per * it.tier) * rand(0.8, 1.25) * (1 + it.rarity * 0.15))) };
  keepHpRatio(() => {});
  return true;
}
function addSocket(it) {
  const c = SMITH.socket(it);
  if ((it.sockets || 0) >= MAX_SOCKETS || !canPay(c)) return false;
  pay(c);
  it.sockets = (it.sockets || 0) + 1; it.gems = it.gems || [];
  return true;
}
function insertGem(it, slot, gem) {
  if (!S.gems[gem] || slot >= (it.sockets || 0) || (it.gems || [])[slot]) return false;
  S.gems[gem]--;
  it.gems = it.gems || []; it.gems[slot] = gem;
  keepHpRatio(() => {});
  return true;
}
function removeGem(it, slot) {
  const g = (it.gems || [])[slot];
  if (!g || S.coins < SMITH.unsocket) return false;
  S.coins -= SMITH.unsocket;
  it.gems[slot] = null;
  S.gems[g] = (S.gems[g] || 0) + 1;
  keepHpRatio(() => {});
  return true;
}
// Grupos de 3+ itens iguais (espaço e raridade) que dá para fundir
function fuseGroups() {
  const groups = {};
  for (const it of S.inventory) {
    if (it.locked || it.rarity >= 3) continue;
    const k = `${it.slot}|${it.rarity}`;
    (groups[k] = groups[k] || []).push(it);
  }
  return Object.entries(groups).filter(([, l]) => l.length >= 3).map(([k, l]) => {
    const [slot, rarity] = k.split('|');
    l.sort((a, b) => itemScore(a) - itemScore(b));
    const pickd = l.slice(0, 3), tier = Math.max(...pickd.map(i => i.tier));
    return { key: k, slot, rarity: +rarity, items: pickd, tier, cost: SMITH.fuse(+rarity, tier) };
  });
}
function fuseGroup(g) {
  if (!canPay(g.cost)) return null;
  pay(g.cost);
  for (const it of g.items) {
    for (const gm of it.gems || []) if (gm) S.gems[gm] = (S.gems[gm] || 0) + 1;
    S.inventory.splice(S.inventory.indexOf(it), 1);
  }
  let it;
  do { it = makeItem(g.tier, g.rarity + 1); } while (it.slot !== g.slot);
  if (it.rarity > g.rarity + 1) { /* sorte: veio ainda melhor */ }
  if (it.rarity === 3) S.stats.legendaries++;
  S.inventory.push(it);
  return it;
}

// ---------- Janela ----------
function viewSmith() {
  const tabs = [['aprimorar', 'Aprimorar'], ['desmontar', 'Desmontar'], ['reforjar', 'Reforjar'], ['gemas', 'Gemas'], ['fundir', 'Fundir']];
  const head = `<h2>${ico('hammer')} Forja do Brom</h2>
    ${Game.talkLine ? `<p class="npc-talk">"${Game.talkLine}"</p>` : ''}
    <div class="purse"><div><span class="muted small">Minério</span><b class="frag">${ico('hammer')} ${S.ore}</b></div>
      <div><span class="muted small">Gemas</span><div class="gem-bag">${Object.keys(GEMS).map(g => `<span class="gem" style="--gc:${GEMS[g].color}" title="${GEMS[g].desc}">◆ ${S.gems[g] || 0}</span>`).join('')}</div></div></div>
    <div class="tabs">${tabs.map(([id, n]) => `<button class="tab ${smithTab === id ? 'on' : ''}" data-action="smithTab" data-key="${id}">${n}</button>`).join('')}</div>`;
  const sel = smithItems().find(i => i.id === selectedItemId);
  let body = '';
  if (smithTab === 'aprimorar') body = viewUpgrade();
  else if (smithTab === 'desmontar') {
    const cells = S.inventory.map(it => itemCard(it)).join('');
    body = `<p class="muted small">Desmonte itens que você não usa para ganhar <b>minério</b>. Gemas encaixadas voltam para você. Itens travados não são desmontados.</p>
      <div class="inv-grid">${cells || '<p class="muted">Inventário vazio.</p>'}</div>
      ${sel && S.inventory.includes(sel) ? `<div class="detail">${itemInfoHTML(sel)}
        <div class="row"><button class="btn primary" data-action="salvage" data-id="${sel.id}" ${sel.locked ? 'disabled' : ''}>${ico('hammer')} Desmontar (+${SMITH.salvage(sel)} minério)</button></div></div>` : ''}
      <div class="row"><button class="btn" data-action="salvageCommons">Desmontar todos os comuns</button></div>`;
  } else {
    const list = smithTab === 'fundir' ? [] : smithItems().filter(i => smithTab !== 'reforjar' || (i.affixes || []).length);
    const grid = list.length ? `<div class="inv-grid">${list.map(it => itemCard(it, Object.values(S.equip).includes(it) ? 'equipped' : '')).join('')}</div>` : '';
    if (smithTab === 'reforjar') {
      body = `<p class="muted small">Troque <b>um</b> afixo por outro aleatório. Os itens com borda dourada estão equipados.</p>${grid || '<p class="muted">Nenhum item com afixos.</p>'}`;
      if (sel && (sel.affixes || []).length) {
        const c = SMITH.reforge(sel);
        body += `<div class="detail">${itemInfoHTML(sel)}<div class="cost">${costText(c)}</div>
          <div class="row">${sel.affixes.map((a, i) => `<button class="btn" data-action="reforge" data-id="${sel.id}" data-key="${i}" ${canPay(c) ? '' : 'disabled'}>Reforjar ${AFFIXES[a.id].name}</button>`).join('')}</div></div>`;
      }
    } else if (smithTab === 'gemas') {
      body = `<p class="muted small">Encaixe gemas nos itens. Gemas caem de elites e chefes. Tirar uma gema custa ${SMITH.unsocket} moedas (ela volta).</p>${grid}`;
      if (sel) {
        const c = SMITH.socket(sel);
        let slots = '';
        for (let i = 0; i < (sel.sockets || 0); i++) {
          const g = (sel.gems || [])[i];
          slots += `<div class="socket-row"><b>Encaixe ${i + 1}:</b> ${g ? `<span class="gem" style="--gc:${GEMS[g].color}">◆ ${GEMS[g].name}</span> <button class="btn small-btn" data-action="ungem" data-id="${sel.id}" data-key="${i}" ${S.coins >= SMITH.unsocket ? '' : 'disabled'}>Tirar</button>`
            : Object.keys(GEMS).map(gm => `<button class="btn small-btn gem-btn" style="--gc:${GEMS[gm].color}" data-action="gem" data-id="${sel.id}" data-key="${i}:${gm}" ${S.gems[gm] ? '' : 'disabled'} title="${GEMS[gm].desc}">◆ ${GEMS[gm].name} (${S.gems[gm] || 0})</button>`).join('')}</div>`;
        }
        body += `<div class="detail">${itemInfoHTML(sel)}${slots}
          ${(sel.sockets || 0) < MAX_SOCKETS ? `<div class="row"><button class="btn" data-action="socket" data-id="${sel.id}" ${canPay(c) ? '' : 'disabled'}>Abrir encaixe</button><span class="cost">${costText(c)}</span></div>` : ''}</div>`;
      }
    } else {
      const groups = fuseGroups();
      body = `<p class="muted small">Junte <b>3 itens do mesmo tipo e da mesma raridade</b> para forjar um item da raridade seguinte. Os 3 mais fracos de cada grupo são usados (travados ficam de fora).</p>
        ${groups.length ? groups.map(g => `<div class="shop-item"><div>
            <b style="color:${RARITIES[g.rarity + 1].color}">3 × ${RARITIES[g.rarity].name} → ${RARITIES[g.rarity + 1].name}</b> · ${SLOT_NAMES[g.slot]} (tier ${g.tier})
            <div class="muted small">${g.items.map(i => itemDisplayName(i)).join(', ')}</div><div class="cost">${costText(g.cost)}</div></div>
            <button class="btn ${canPay(g.cost) ? 'learn' : ''}" data-action="fuse" data-key="${g.key}" ${canPay(g.cost) ? '' : 'disabled'}>${fuseArmed === g.key ? 'Confirmar' : 'Fundir'}</button></div>`).join('')
          : '<p class="muted">Você não tem 3 itens iguais (mesmo tipo e raridade) no inventário.</p>'}`;
    }
  }
  return head + body;
}

function smithAction(action, t) {
  const id = +t.dataset.id, key = t.dataset.key;
  const it = smithItems().find(i => i.id === id);
  switch (action) {
    case 'smithTab': smithTab = key; selectedItemId = null; fuseArmed = ''; break;
    case 'salvage': { const n = salvageItem(id); if (n) { Game.smithDid = true; Snd.play('anvil'); toast(`${ico('hammer')} +${n} minério`, '#c8b8a0'); selectedItemId = null; } break; }
    case 'salvageCommons': {
      let n = 0;
      for (const i of S.inventory.filter(x => x.rarity === 0 && !x.locked)) n += salvageItem(i.id);
      toast(n ? `${ico('hammer')} Comuns desmontados: +${n} minério` : 'Nenhum item comum para desmontar.', '#c8b8a0');
      if (n) Snd.play('anvil');
      break;
    }
    case 'reforge': if (it && reforgeAffix(it, +key)) { Game.smithDid = true; Snd.play('anvil'); burstUI(); toast(`${ico('hammer')} Afixo reforjado!`, '#ffd84a'); } break;
    case 'socket': if (it && addSocket(it)) { Game.smithDid = true; Snd.play('anvil'); toast(`${ico('hammer')} Encaixe aberto em <b>${itemDisplayName(it)}</b>`, '#ffd84a'); } break;
    case 'gem': { const [slot, gm] = key.split(':'); if (it && insertGem(it, +slot, gm)) { Game.smithDid = true; Snd.play('gem'); toast(`◆ ${GEMS[gm].name} encaixado: ${GEMS[gm].desc}`, GEMS[gm].color); } break; }
    case 'ungem': if (it && removeGem(it, +key)) Snd.play('pickup'); break;
    case 'fuse': {
      if (fuseArmed !== key) { fuseArmed = key; break; }
      fuseArmed = '';
      const g = fuseGroups().find(x => x.key === key);
      const made = g && fuseGroup(g);
      if (made) { challengeEvent('forge'); Snd.play('levelup'); saveGame(); openChest(made); return true; }
      break;
    }
    default: return false;
  }
  if (['salvage', 'reforge', 'socket', 'gem', 'fuse'].includes(action) && Game.smithDid) challengeEvent('forge');
  Game.smithDid = false;
  recalcPlayer();
  saveGame();
  renderPanel();
  return true;
}
function burstUI() { shake(0.1, 3); }
