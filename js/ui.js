/* =========================================================
   RISE OF KAEL — ui.js
   Janelas em HTML: inventário, atributos, missões, loja,
   pausa, tooltip dos itens e as notificações (toasts)
   ========================================================= */

const $ = sel => document.querySelector(sel);
let selectedItemId = null;
let resetArmed = false;
let importArmed = false;
let exportText = '';
// Troca os <i data-ico="..."> do HTML pelos ícones desenhados
document.querySelectorAll('[data-ico]').forEach(el => { el.outerHTML = ico(el.dataset.ico); });

function toast(html, color = '#fff') {
  const el = document.createElement('div');
  el.className = 'toast';
  el.style.borderLeftColor = color;
  el.innerHTML = html;
  const box = $('#toasts');
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();   // no máximo 4 na tela
  setTimeout(() => el.classList.add('out'), 3600);
  setTimeout(() => el.remove(), 4100);
}

function openPanel(name) {
  Game.panel = name;
  selectedItemId = null;
  resetArmed = false;
  importArmed = false;
  exportText = '';
  $('#overlay').classList.remove('hidden');
  renderPanel();
}
function closePanel() {
  if (Game.panel === 'story' && Game.story) { finishStory(); return; }
  if (Game.chest) { Game.chest.timers.forEach(clearTimeout); Game.chest = null; }
  Game.panel = null;
  Game.talkLine = null;
  hideTooltip();
  $('#overlay').classList.add('hidden');
}
function togglePanel(name) { if (Game.panel === name) closePanel(); else openPanel(name); }

function renderPanel() {
  if (!Game.panel) return;
  const el = $('#panel');
  const views = { inventory: viewInventory, stats: viewStats, quests: viewQuests, shop: viewShop, pause: viewPause,
    talents: viewTalents, achievements: viewAchievements, story: viewStory, chest: viewChest, smith: viewSmith,
    bestiary: viewBestiary, challenges: viewChallenges, map: viewMap, fire: viewFire,
    bed: viewBed, homeChest: viewHomeChest, home: viewHome };
  const scroll = el.scrollTop;
  el.classList.toggle('story-panel', Game.panel === 'story');
  el.classList.toggle('chest-panel', Game.panel === 'chest');
  el.classList.toggle('map-panel', Game.panel === 'map');
  el.innerHTML = (Game.panel === 'story' || Game.panel === 'chest' ? '' : `<button class="close" data-action="close">${ico('close')}</button>`) + views[Game.panel]();
  el.scrollTop = scroll;
  if (Game.panel === 'map') { world.mapOpen = false; drawBigMap(); }
}

// ---------- Componentes ----------
function itemCard(it, extraClass = '', attr = 'data-item') {
  if (!it) return `<div class="slot empty ${extraClass}"></div>`;
  const R = RARITIES[it.rarity];
  return `<div class="slot ${extraClass} ${it.id === selectedItemId ? 'selected' : ''}" ${attr}="${it.id}" style="border-color:${R.color}">
    <span class="icon" style="color:${R.color}">${ico(itemIcon(it))}</span>${it.plus ? `<span class="plus">+${it.plus}</span>` : ''}${it.locked ? `<span class="lock">${ico('lock')}</span>` : ''}${it.tier === 5 ? `<span class="t5">${ico('skull')}</span>` : ''}
  </div>`;
}

// Comparação em números com o item equipado no mesmo espaço
function compareHTML(it) {
  const cur = S.equip[it.slot];
  const a = itemStatMap(it), b = itemStatMap(cur);
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const rows = keys.map(k => {
    const av = a[k] || 0, bv = b[k] || 0, diff = +(av - bv).toFixed(1);
    const cls = diff > 0 ? 'up' : diff < 0 ? 'down' : 'muted';
    return `<div class="cmp-row"><span>${k}</span><span>${bv} → <b>${av}</b> <span class="${cls}">${diff > 0 ? '+' : ''}${diff !== 0 ? diff : '='}</span></span></div>`;
  }).join('');
  const sa = itemScore(it), sb = itemScore(cur);
  const verdict = sa > sb ? `<span class="up">▲ Melhor no geral</span>` : sa < sb ? `<span class="down">▼ Pior no geral</span>` : `<span class="muted">= Equivalente</span>`;
  return `<div class="cmp"><div class="muted small">Comparado ao equipado${cur ? ` (${itemDisplayName(cur)})` : ' (vazio)'}:</div>${rows}<div>${verdict}</div></div>`;
}

function itemInfoHTML(it) {
  const R = RARITIES[it.rarity];
  const aff = itemAffixLines(it);
  return `<div class="detail-name" style="color:${R.color}">${ico(itemIcon(it))} ${itemDisplayName(it)}</div>
    <div class="muted small">${R.name} · ${SLOT_NAMES[it.slot]} · Tier ${it.tier}${it.tier === 5 ? ' (Pesadelo)' : ''}</div>
    ${it.slot === 'arma' ? `<div class="wtype">${it.wtype || 'Espada'}: ${weaponType(it).desc}</div>` : ''}
    <div class="detail-stats">${itemStatLines(it).join('<br>')}</div>
    ${aff.length ? `<div class="affixes">${aff.join('<br>')}</div>` : ''}
    ${it.power ? `<div class="power">★ ${LEGENDARY_POWERS[it.power].name}: ${LEGENDARY_POWERS[it.power].desc}</div>` : ''}
    ${socketsHTML(it)}`;
}
function socketsHTML(it) {
  if (!it.sockets) return '';
  let h = '<div class="sockets">';
  for (let i = 0; i < it.sockets; i++) {
    const g = (it.gems || [])[i];
    h += g ? `<span class="gem" style="--gc:${GEMS[g].color}" title="${GEMS[g].desc}">◆ ${GEMS[g].name}</span>` : `<span class="gem empty">◇ vazio</span>`;
  }
  return h + '</div>';
}

// ---------- Tooltip (passar o mouse nos itens) ----------
const canHover = matchMedia('(hover: hover)').matches;
function findItemById(id) {
  return S.inventory.find(i => i.id === id) || S.stash.find(i => i.id === id) || S.house.chest.find(i => i.id === id) || Object.values(S.equip).find(i => i && i.id === id);
}
function hideTooltip() { $('#tooltip').classList.add('hidden'); }
document.addEventListener('mouseover', e => {
  if (!canHover) return;
  const slot = e.target.closest('[data-item],[data-stash],[data-hometake],[data-homeput]');
  if (!slot) { hideTooltip(); return; }
  const it = findItemById(+(slot.dataset.item || slot.dataset.stash || slot.dataset.hometake || slot.dataset.homeput));
  if (!it) return;
  const tip = $('#tooltip');
  tip.innerHTML = itemInfoHTML(it) + (S.inventory.includes(it) ? compareHTML(it) : '') + `<div class="muted small">Vende por ${itemSellValue(it)} moedas</div>`;
  tip.classList.remove('hidden');
  const r = slot.getBoundingClientRect();
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let x = r.right + 10, y = r.top;
  if (x + tw > innerWidth - 8) x = r.left - tw - 10;
  if (y + th > innerHeight - 8) y = innerHeight - th - 8;
  tip.style.left = `${Math.max(8, x)}px`; tip.style.top = `${Math.max(8, y)}px`;
});

// ---------- Inventário ----------
function viewInventory() {
  const eq = ['arma', 'armadura', 'anel'].map(s => {
    const it = S.equip[s];
    const R = it ? RARITIES[it.rarity] : null;
    return `<div class="equip">
      <div class="equip-label">${SLOT_NAMES[s]}</div>
      ${it ? `<div class="equip-name" style="color:${R.color}">${ico(itemIcon(it))} ${itemDisplayName(it)}</div>
              <div class="equip-stats">${itemStatLines(it).join(' · ')}</div>
              ${it.affixes && it.affixes.length ? `<div class="equip-stats affixes">${itemAffixLines(it).join('<br>')}</div>` : ''}
              ${it.power ? `<div class="equip-stats power">★ ${LEGENDARY_POWERS[it.power].name}</div>` : ''}`
           : `<div class="equip-name muted">Vazio</div>`}
    </div>`;
  }).join('');

  const cells = [];
  for (let i = 0; i < INVENTORY_SIZE; i++) cells.push(itemCard(S.inventory[i]));

  let detail = `<p class="muted">${canHover ? 'Passe o mouse para comparar, clique para equipar ou vender.' : 'Toque em um item para ver os detalhes.'}</p>`;
  const sel = S.inventory.find(i => i.id === selectedItemId);
  if (sel) {
    detail = `<div class="detail">
      ${itemInfoHTML(sel)}
      ${compareHTML(sel)}
      <div class="row">
        <button class="btn primary" data-action="equip" data-id="${sel.id}">Equipar</button>
        <button class="btn" data-action="sell" data-id="${sel.id}" ${sel.locked ? 'disabled' : ''}>Vender (${itemSellValue(sel)} moedas)</button>
        <button class="btn" data-action="lock" data-id="${sel.id}">${sel.locked ? ico('unlock') + ' Destravar' : ico('lock') + ' Travar'}</button>
      </div>
    </div>`;
  }
  const worse = worseItems();
  const commons = S.inventory.filter(i => i.rarity === 0 && !i.locked);

  return `<h2>${ico('bag')} Inventário <small>${S.inventory.length}/${INVENTORY_SIZE}</small></h2>
    <div class="equips">${eq}</div>
    <div class="row" style="margin:0 0 10px"><button class="btn primary" data-action="equipBest" ${bestUpgrades().length ? '' : 'disabled'}>${ico('bolt')} Equipar o melhor${bestUpgrades().length ? ` (${bestUpgrades().length})` : ''}</button></div>
    <div class="inv-grid">${cells.join('')}</div>
    ${detail}
    <div class="row">
      <button class="btn" data-action="sellCommons" ${commons.length ? '' : 'disabled'}>Vender comuns (${commons.length})</button>
      <button class="btn" data-action="sellWorse" ${worse.length ? '' : 'disabled'}>Vender piores que o equipado (${worse.length})</button>
    </div>
    <p class="muted small">Itens travados (${ico('lock')}) nunca são vendidos.</p>`;
}

// ---------- Atributos ----------
function viewStats() {
  const st = P.st;
  const row = (key, name, desc) => `<div class="attr">
    <div><b>${name}</b> <span class="val">${S[key]}</span><div class="muted small">${desc}</div></div>
    <button class="btn plus-btn" data-action="addPoint" data-key="${key}" ${S.points <= 0 ? 'disabled' : ''}>+</button>
  </div>`;
  const capped = (raw, cap) => raw >= cap;
  const agiFull = capped(st.critRaw, st.critCap) && capped(st.spdRaw, STAT_CAPS.speed) && capped(st.atkRaw, STAT_CAPS.atk);
  const agiWarn = agiFull
    ? `<div class="warn">${ico('warning')} Agilidade já está no máximo em tudo: pontos extras nela não fazem efeito.</div>`
    : [capped(st.critRaw, STAT_CAPS.crit) && 'crítico', capped(st.spdRaw, STAT_CAPS.speed) && 'velocidade', capped(st.atkRaw, STAT_CAPS.atk) && 'velocidade de ataque'].filter(Boolean).length
      ? `<div class="warn">${ico('warning')} Já no máximo: ${[capped(st.critRaw, STAT_CAPS.crit) && 'crítico', capped(st.spdRaw, STAT_CAPS.speed) && 'velocidade', capped(st.atkRaw, STAT_CAPS.atk) && 'velocidade de ataque'].filter(Boolean).join(', ')}.</div>` : '';
  const cap = (v, c, unit = '%') => `<small class="${v >= c ? 'gold' : 'muted'}">máx ${c}${unit}</small>`;

  const af = affixTotals();
  const afLines = Object.keys(AFFIXES).filter(id => af[id] > 0).map(id => `<div>${AFFIXES[id].name}<br><b>+${af[id]}${AFFIXES[id].unit}</b></div>`).join('');


  const times = Object.keys(BOSSES).map(type => {
    const t = S.bossTimes[type], tn = S.bossTimes[type + '_pesadelo'];
    if (!t && !tn) return '';
    return `<div>${BOSSES[type].name}: <b>${t ? formatTime(t) : '—'}</b>${tn ? ` · Pesadelo <b>${formatTime(tn)}</b>` : ''}</div>`;
  }).join('');

  return `<h2>${ico('star')} Atributos</h2>
    <p>Nível <b>${S.level}</b> · XP ${S.xp}/${xpNext(S.level)} · Pontos livres: <b class="gold">${S.points}</b></p>
    ${row('str', 'Força', '+2 de dano por ponto (sem limite)')}
    ${row('vit', 'Vitalidade', '+12 de vida máxima por ponto (sem limite)')}
    ${row('agi', 'Agilidade', `+0.5% crítico, +1.5% velocidade e +2% vel. de ataque por ponto`)}
    ${agiWarn}
    <div class="stat-grid">
      <div>Dano<br><b>${st.dmg}</b>${P.furyT > 0 ? '<br><small class="gold">Fúria!</small>' : ''}</div>
      <div>Vida<br><b>${st.maxHp}</b></div>
      <div>Defesa<br><b>${st.def}</b></div>
      <div>Crítico<br><b>${st.crit.toFixed(1)}%</b><br>${cap(st.critRaw, st.critCap)}</div>
      <div>Velocidade<br><b>+${Math.min(STAT_CAPS.speed, st.spdRaw).toFixed(0)}%</b><br>${cap(st.spdRaw, STAT_CAPS.speed)}</div>
      <div>Ataques/s<br><b>${(1 / st.cooldown).toFixed(1)}</b><br>${cap(st.atkRaw, STAT_CAPS.atk)}</div>
    </div>
    ${afLines ? `<h3>Afixos equipados</h3><div class="stat-grid">${afLines}</div>` : ''}
    <div class="row"><button class="btn primary" data-panel="talents">${ico('rune')} Talentos e habilidades${S.talentPoints ? ` (${S.talentPoints} pontos)` : ''}</button>
      <button class="btn" data-panel="achievements">${ico('trophy')} Conquistas (${Object.keys(S.achievements).length}/${ACHIEVEMENTS.length})</button></div>
    <h3>Recordes</h3>
    <div class="muted small records">
      <div>Inimigos derrotados: <b>${S.totalKills}</b> · Chefes: <b>${Object.keys(S.bosses).length}/4</b></div>
      ${times || '<div>Derrote um chefe para marcar seu tempo.</div>'}
      ${S.finished ? `<div>Abismo Infinito: andar mais fundo concluído <b>${S.abyssBest}</b></div>` : ''}
    </div>
    <div class="row"><button class="btn danger" data-action="reset">${resetArmed ? 'Clique de novo para APAGAR tudo' : 'Apagar progresso'}</button></div>`;
}

// ---------- Missões ----------
function viewQuests() {
  const active = activeQuests();
  const done = QUESTS.filter(q => S.questsDone[q.id]);
  const locked = QUESTS.filter(q => q.zone > S.unlocked).length;
  const line = q => {
    const prog = S.quests[q.id] || 0;
    return `<div class="quest">
      <div><b>${q.text}</b> <span class="muted small">(${ZONES[q.zone].name})</span></div>
      <div class="qbar"><div style="width:${prog / q.count * 100}%"></div></div>
      <div class="muted small">${prog}/${q.count} · Recompensa: ${[q.reward.coins && `${q.reward.coins} moedas`, q.reward.xp && `${q.reward.xp} XP`, q.reward.potions && `${q.reward.potions} poções`].filter(Boolean).join(', ')}</div>
    </div>`;
  };
  const atGael = world.id === 0 && nearNPC() && nearNPC().id === 'gael';
  const gael = atGael ? `<p class="npc-talk"><b>Ancião Gael:</b> “${npcLine('gael')}”</p>` : '';
  const nextZone = S.unlocked + 1;
  const unlockInfo = S.unlocked < 4
    ? `<p class="unlock-info">${ico('lock')} Para liberar <b>${ZONES[nextZone].name}</b>: derrote o chefe <b>e</b> conclua todas as missões da ${ZONES[S.unlocked].name} (faltam ${zoneQuestsLeft(S.unlocked)}).</p>` : '';
  const nightmare = S.finished ? `<div class="shop-item nightmare">
      <div><b>${ico('skull')} Modo Pesadelo: ${S.nightmare ? 'LIGADO' : 'desligado'}</b>
        <div class="muted small">Todas as zonas ficam muito mais fortes, mas dão muito mais XP, moedas e itens do Pesadelo (tier 5). ${world.id === 0 ? '' : 'Só dá para mudar na vila.'}</div></div>
      <button class="btn ${S.nightmare ? '' : 'primary'}" data-action="nightmare" ${world.id === 0 ? '' : 'disabled'}>${S.nightmare ? 'Desligar' : 'Ligar'}</button>
    </div>` : '';
  return `<h2>${ico('quill')} Missões</h2>${gael}${nightmare}${unlockInfo}
    ${active.length ? active.map(line).join('') : `<p class="muted">${S.finished ? 'Todas as missões foram concluídas. Desça o Abismo Infinito ou enfrente o Pesadelo!' : 'Nenhuma missão ativa. Derrote o próximo chefe para liberar mais.'}</p>`}
    ${sideQuestsHTML()}
    ${challengesHTML()}
    ${locked ? `<p class="muted small">${ico('lock')} ${locked} missões em áreas ainda bloqueadas.</p>` : ''}
    ${done.length ? `<h3>Concluídas</h3>` + done.map(q => `<div class="muted small">${ico('check')} ${q.text}</div>`).join('') : ''}`;
}

// ---------- Loja ----------
function viewShop() {
  const w = S.equip.arma, a = S.equip.armadura, r = S.equip.anel;
  const item = (title, desc, cost, action, enabled) => `<div class="shop-item">
    <div><b>${title}</b><div class="muted small">${desc}</div></div>
    <button class="btn primary" data-action="${action}" ${enabled && S.coins >= cost ? '' : 'disabled'}>${cost} moedas</button>
  </div>`;
  const maxed = it => it.plus >= 10 ? ' (máximo)' : '';
  const stash = S.stash.length ? `<h3>${ico('box')} Baú do Otto <small class="muted">${S.stash.length}/${STASH_SIZE}</small></h3>
    <p class="muted small">Itens que ficaram no chão quando você saiu de uma zona. Clique para pegar.</p>
    <div class="inv-grid">${S.stash.map(it => itemCard(it, '', 'data-stash')).join('')}</div>
    <div class="row"><button class="btn" data-action="takeAll" ${S.inventory.length < INVENTORY_SIZE ? '' : 'disabled'}>Pegar tudo que couber</button></div>` : '';
  return `<h2>${ico('coin')} Loja do Otto</h2>
    <p class="npc-talk"><b>Otto:</b> “${npcLine('otto')}”</p>
    <p>Suas moedas: <b class="gold">${S.coins}</b> · Poções: <b>${S.potions}</b></p>
    ${item(`${ico('potion')} Poção de vida`, `Cura ${POTION_HEAL * 100}% da vida (tecla Q)`, POTION_PRICE, 'buyPotion', true)}
    ${item(`${ico('chest')} Baú misterioso`, S.finished ? 'Item aleatório do Pesadelo (tier 5)' : `Item aleatório da ${ZONES[Math.min(S.unlocked, 4)].name}`, chestCost(), 'buyChest', S.inventory.length < INVENTORY_SIZE)}
    ${w && !w.wooden
      ? item(`${ico('hammer')} Afiar arma (+${Math.min(10, w.plus + 1)})${maxed(w)}`, `${itemDisplayName(w)}: +${2 + w.tier * 2} de dano`, upgradeCost(w), 'upWeapon', w.plus < 10)
      : `<div class="shop-item"><div><b>${ico('hammer')} Afiar arma</b><div class="muted small">Equipe uma arma de verdade para afiar (a de madeira não aguenta).</div></div></div>`}
    ${a
      ? item(`${ico('shield')} Reforçar armadura (+${Math.min(10, a.plus + 1)})${maxed(a)}`, `${itemDisplayName(a)}: +${8 * a.tier} vida, +${a.tier} defesa`, upgradeCost(a), 'upArmor', a.plus < 10)
      : `<div class="shop-item"><div><b>${ico('shield')} Reforçar armadura</b><div class="muted small">Equipe uma armadura para reforçar.</div></div></div>`}
    ${r
      ? item(`${ico('ring')} Lapidar anel (+${Math.min(10, r.plus + 1)})${maxed(r)}`, `${itemDisplayName(r)}: +${+(0.5 + r.tier * 0.3).toFixed(1)}% crítico e velocidade`, upgradeCost(r), 'upRing', r.plus < 10)
      : `<div class="shop-item"><div><b>${ico('ring')} Lapidar anel</b><div class="muted small">Equipe um anel para lapidar.</div></div></div>`}
    ${stash}`;
}

// ---------- Talentos e habilidades ----------
function pips(r, max, color) {
  let h = '';
  for (let i = 0; i < max; i++) h += `<span class="pip" style="${i < r ? `background:${color}` : ''}"></span>`;
  return h;
}
function viewTalents() {
  const open = skillSlotsOpen(), learned = skillsLearned(), next = nextSlotLevel();
  const skills = SKILLS.map(sk => {
    const r = skillRank(sk.id), can = canRaiseSkill(sk);
    let btn;
    if (r >= SKILL_MAX_RANK) btn = `<span class="muted small">Máximo</span>`;
    else {
      const why = skillBlockReason(sk);
      const cost = skillFragmentCost(sk);
      btn = `<div class="skill-buy"><button class="btn ${can ? 'learn' : ''}" data-action="raiseSkill" data-key="${sk.id}" ${can ? '' : 'disabled'}>${r === 0 ? 'Aprender' : `Rank ${r + 1}`}</button>
        <div class="cost"><span class="${S.talentPoints > 0 ? 'have' : 'lack'}">1 ponto</span> · <span class="${S.fragments >= cost ? 'have' : 'lack'}">${ico('scroll')} ${cost}</span></div>
        ${why ? `<div class="small warn-text">${why}</div>` : `<div class="small ok-text">${r === 0 ? 'Pronto para aprender!' : 'Pronto para melhorar!'}</div>`}</div>`;
    }
    const state = can ? 'ready' : r ? 'learned' : 'unlearned';
    return `<div class="skill ${state}">
      <span class="skill-icon">${ico(sk.icon)}</span>
      <div class="grow"><b>${sk.name}</b> <span class="key">${sk.key}</span> ${pips(r, SKILL_MAX_RANK, '#d8a54a')}
        <span class="muted small">· recarga ${+(sk.cd * (1 - (Math.max(1, r) - 1) * SKILL_CD_PER_RANK)).toFixed(1)}s</span>
        <div class="small">${sk.desc(Math.max(1, r))}</div>
        <div class="muted small ${r >= 3 ? 'gold' : ''}">${sk.r3}</div></div>
      ${btn}
    </div>`;
  }).join('');
  const branches = TALENT_BRANCHES.map(b => `<div class="branch" style="border-color:${b.color}55">
      <div class="branch-name" style="color:${b.color}">${ico(b.icon)} ${b.name}</div>
      ${b.nodes.map((n, i) => {
        const r = talentRank(n.id), req = talentRequirementMet(n.id);
        return `<div class="tnode ${!req ? 'locked' : canRaiseTalent(n.id) ? 'ready' : ''}">
          <div><b>${n.name}</b>${n.need ? ` <span class="gold" title="Talento especial">${ico('star')}</span>` : ''} ${pips(r, n.max, b.color)}</div>
          <div class="muted small">${n.desc(Math.max(1, r))}${r ? '' : ' (no rank 1)'}</div>
          ${req ? '' : `<div class="muted small">${ico('lock')} ${n.need && branchPoints(b) < n.need ? `Gaste ${n.need} pontos neste ramo (${branchPoints(b)}/${n.need})` : `Precisa de ${b.nodes[i - 1].name}`}</div>`}
          <button class="btn small-btn ${canRaiseTalent(n.id) ? 'learn' : ''}" data-action="raiseTalent" data-key="${n.id}" ${canRaiseTalent(n.id) ? '' : 'disabled'}>${r >= n.max ? 'Máximo' : '+1'}</button>
        </div>`;
      }).join('')}
    </div>`).join('');
  return `<h2>${ico('rune')} Talentos</h2>
    <div class="purse"><div><span class="muted small">Pontos de talento</span><b class="gold">${S.talentPoints}</b></div>
      <div><span class="muted small">Fragmentos de Técnica</span><b class="frag">${ico('scroll')} ${S.fragments}</b></div></div>
    <p class="muted small">Pontos de talento: 1 a cada ${TALENT_EVERY} níveis e 1 por conquista. Fragmentos: elites (às vezes), chefes, Gnomo Ladrão, eventos de zona e guardiões do Abismo.</p>
    <h3>Habilidades <small class="muted">${learned}/${open} espaços usados${next ? ` · próximo espaço no nível ${next}` : ''}</small></h3>
    <p class="muted small">Espaços abrem nos níveis ${SKILL_SLOTS.join(', ')}. Você escolhe qual habilidade aprender em cada um.</p>
    ${skills}
    <h3>Talentos passivos</h3>
    <div class="branches">${branches}</div>
    <div class="row"><button class="btn danger" data-action="respec" ${S.coins >= respecCost() ? '' : 'disabled'}>${resetArmed ? 'Clique de novo para redistribuir' : `Redistribuir todos os pontos (${respecCost()} moedas)`}</button></div>`;
}

// ---------- Abertura do baú (loja) ----------
// Fases: tremendo (o brilho já mostra a cor da raridade) → tampa abre → item aparece
function openChest(it) {
  Game.chest = { item: it, phase: 'shake', timers: [] };
  openPanel('chest');
  const c = Game.chest, R = it.rarity;
  // Tremidas: mais raras tremem mais vezes (suspense)
  const shakes = 3 + R;
  for (let i = 0; i < shakes; i++) c.timers.push(setTimeout(() => Snd.play('chestRattle'), 120 + i * 260));
  c.timers.push(setTimeout(() => revealChest(), 220 + shakes * 260));
}
function revealChest() {
  const c = Game.chest;
  if (!c || c.phase !== 'shake' || Game.panel !== 'chest') return;
  c.timers.forEach(clearTimeout);
  c.phase = 'open';
  Snd.play('chestOpen');
  setTimeout(() => { if (Game.chest === c) Snd.play(c.item.rarity >= 3 ? 'levelup' : c.item.rarity >= 2 ? 'rare' : 'pickup'); }, 280);
  if (c.item.rarity >= 3) shake(0.2, 4);
  renderPanel();
}
function viewChest() {
  const c = Game.chest;
  if (!c) return '';
  const it = c.item, R = RARITIES[it.rarity], open = c.phase === 'open';
  const better = itemScore(it) > itemScore(S.equip[it.slot]);
  const chestSvg = `<svg class="chest-svg" viewBox="0 0 120 100" aria-hidden="true">
      <ellipse cx="60" cy="92" rx="46" ry="6" fill="rgba(0,0,0,0.5)"/>
      <g class="chest-lid-open">
        <path d="M14 46 9 8q51-9 102 0l-5 38z" fill="#3a2410" stroke="#120a04" stroke-width="3"/>
        <path d="M20 42 16 14q44-7 88 0l-4 28z" fill="#24160a"/>
        <rect x="23" y="9" width="8" height="37" fill="#7a5e2a" stroke="#120a04" stroke-width="2"/>
        <rect x="89" y="9" width="8" height="37" fill="#7a5e2a" stroke="#120a04" stroke-width="2"/>
      </g>
      <g class="chest-body">
        <rect x="14" y="44" width="92" height="46" rx="3" fill="#5a3a1e" stroke="#120a04" stroke-width="3"/>
        <rect x="14" y="44" width="92" height="8" fill="#6e4a26"/>
        <path d="M14 60h92M14 76h92" stroke="#3e2812" stroke-width="2"/>
        <rect x="24" y="44" width="8" height="46" fill="#9a7a3a" stroke="#120a04" stroke-width="2"/>
        <rect x="88" y="44" width="8" height="46" fill="#9a7a3a" stroke="#120a04" stroke-width="2"/>
        <rect x="52" y="50" width="16" height="18" rx="2" fill="#d8a54a" stroke="#120a04" stroke-width="2"/>
        <circle cx="60" cy="58" r="2.5" fill="#120a04"/><rect x="59" y="58" width="2" height="6" fill="#120a04"/>
        <rect class="chest-inner" x="17" y="42" width="86" height="5" fill="var(--rc)"/>
      </g>
      <g class="chest-lid">
        <path d="M14 46V34c0-14 14-22 46-22s46 8 46 22v12z" fill="#6e4a26" stroke="#120a04" stroke-width="3"/>
        <path d="M14 34c0-14 14-22 46-22" fill="none" stroke="#8a5e32" stroke-width="3"/>
        <rect x="24" y="16" width="8" height="30" fill="#9a7a3a" stroke="#120a04" stroke-width="2"/>
        <rect x="88" y="16" width="8" height="30" fill="#9a7a3a" stroke="#120a04" stroke-width="2"/>
        <rect x="52" y="38" width="16" height="9" rx="2" fill="#d8a54a" stroke="#120a04" stroke-width="2"/>
      </g>
    </svg>`;
  return `<div class="chest-stage ${open ? 'open' : 'shaking'} rar-${it.rarity}" style="--rc:${R.color}">
      <div class="chest-rays"></div>
      <div class="chest-glow"></div>
      ${chestSvg}
      <div class="chest-spark s1"></div><div class="chest-spark s2"></div><div class="chest-spark s3"></div><div class="chest-spark s4"></div>
      ${open ? `<div class="chest-item"><span style="color:${R.color}">${ico(itemIcon(it))}</span></div>` : ''}
    </div>
    ${open ? `<div class="chest-result">
        <div class="chest-rarity" style="color:${R.color}">${R.name}</div>
        <div class="detail">${itemInfoHTML(it)}</div>
        <div class="row" style="justify-content:center">
          ${better ? `<button class="btn learn" data-action="chestEquip">${ico('bolt')} Equipar agora</button>` : ''}
          <button class="btn ${better ? '' : 'primary'}" data-action="chestBack">Voltar à loja</button>
        </div>
        <p class="muted small" style="text-align:center;margin-top:8px">O item já está no seu inventário.</p>
      </div>`
      : `<p class="chest-hint">O baú está tremendo... <button class="btn small-btn" data-action="chestSkip">Abrir já</button></p>`}`;
}

// ---------- Conquistas ----------
function viewAchievements() {
  const got = Object.keys(S.achievements).length;
  return `<h2>${ico('trophy')} Conquistas <small>${got}/${ACHIEVEMENTS.length}</small></h2>
    <p class="muted small">Cada conquista dá 1 ponto de talento.</p>
    <div class="ach-grid">${ACHIEVEMENTS.map(a => {
      const ok = S.achievements[a.id];
      return `<div class="ach ${ok ? 'got' : ''}"><span class="ach-icon">${ico(ok ? a.icon : 'lock')}</span><div><b>${a.name}</b><div class="muted small">${a.desc}</div></div></div>`;
    }).join('')}</div>`;
}

// ---------- História ----------
function viewStory() {
  const st = Game.story;
  const pages = STORY[st.key];
  const pg = pages[st.page];
  const last = st.page >= pages.length - 1;
  return `<div class="story">
    <div class="story-step muted small">${st.page + 1} / ${pages.length}</div>
    <h2>${pg.title}</h2>
    <p class="story-text">${pg.text}</p>
    <div class="row story-row">
      <button class="btn" data-action="storySkip">Pular</button>
      <button class="btn primary" data-action="storyNext">${last ? (st.key === 'intro' ? 'Começar' : 'Continuar') : 'Próximo ›'}</button>
    </div>
  </div>`;
}

// ---------- Pausa ----------
function viewPause() {
  const vol = (key, label) => `<label class="vol">${label}
    <input type="range" min="0" max="100" value="${Math.round(S.settings[key] * 100)}" data-setting="${key}">
    <span>${Math.round(S.settings[key] * 100)}%</span></label>`;
  const onTitle = Game.state === 'title';
  const controls = `<h3>Controles</h3>
    <div class="controls small">
      <div><b>WASD / setas</b> andar</div><div><b>Clique</b> atacar (3º golpe seguido é mais forte)</div>
      <div><b>Espaço / Shift / botão direito</b> esquivar (na hora exata: câmera lenta e contra-ataque)</div><div><b>1 2 3 4</b> habilidades (miram no mouse)</div>
      <div><b>Q</b> poção · <b>E</b> falar, usar e descansar</div><div><b>I</b> inventário · <b>C</b> atributos · <b>J</b> missões · <b>M</b> mapa</div>
      <div><b>T</b> talentos · <b>K</b> conquistas · <b>B</b> bestiário</div><div><b>Esc / P</b> pausa · <b>N</b> som</div>
    </div>`;
  if (onTitle) return `<h2>${ico('music')} Opções</h2>
    <h3>Som</h3>${vol('music', ico('music') + ' Música')}${vol('sfx', ico('volume') + ' Efeitos')}
    <h3>Acessibilidade</h3>${vol('shake', ico('shake') + ' Tremor de tela')}
    <label class="check"><input type="checkbox" data-toggle="flash" ${S.settings.flash ? 'checked' : ''}> ${ico('bolt')} Flashes na tela</label>
    <label class="check"><input type="checkbox" data-toggle="vibrate" ${S.settings.vibrate !== false ? 'checked' : ''}> ${ico('shake')} Vibração no celular</label>
    ${controls}`;
  return `<h2>${ico('pause')} Pausado</h2>
    <div class="row" style="margin-top:0"><button class="btn primary" data-action="close">▶ Continuar</button>
      <button class="btn" data-action="toTitle">${ico('book')} Menu inicial</button></div>
    <h3>Som</h3>
    ${vol('music', ico('music') + ' Música')}
    ${vol('sfx', ico('volume') + ' Efeitos')}
    <p class="muted small">Tecla N liga/desliga todo o som.</p>
    <h3>Acessibilidade</h3>
    ${vol('shake', ico('shake') + ' Tremor de tela')}
    <label class="check"><input type="checkbox" data-toggle="flash" ${S.settings.flash ? 'checked' : ''}> ${ico('bolt')} Flashes na tela (dano, chefe, vida baixa)</label>
    <label class="check"><input type="checkbox" data-toggle="vibrate" ${S.settings.vibrate !== false ? 'checked' : ''}> ${ico('shake')} Vibração no celular</label>
    <h3>Mais</h3>
    <div class="row" style="margin-top:0">
      <button class="btn" data-panel="talents">${ico('rune')} Talentos (T)</button>
      <button class="btn" data-panel="achievements">${ico('trophy')} Conquistas (K)</button>
      <button class="btn" data-action="replayIntro">${ico('book')} Ver a história de novo</button>
      <button class="btn" data-panel="map">${ico('map')} Mapa (M)</button>
      <button class="btn" data-panel="bestiary">${ico('skull')} Bestiário (B)</button>
    </div>
    ${controls}
    <h3>Backup do progresso</h3>
    <p class="muted small">O jogo salva sozinho no navegador. Se limpar os dados do navegador, o save some: guarde este código para recuperar depois.</p>
    <div class="row"><button class="btn" data-action="export">${ico('upload')} Gerar código do save</button></div>
    ${exportText ? `<textarea id="export-box" readonly>${exportText}</textarea>
      <div class="row"><button class="btn" data-action="copyExport">${ico('copy')} Copiar</button></div>` : ''}
    <textarea id="import-box" placeholder="Cole aqui um código de save para carregar..."></textarea>
    <div class="row"><button class="btn danger" data-action="import">${importArmed ? 'Clique de novo: isso SUBSTITUI o progresso atual' : ico('download') + ' Carregar código'}</button></div>`;
}

// ---------- Ações dos botões ----------
document.addEventListener('click', e => {
  const t = e.target.closest('[data-action],[data-item],[data-stash],[data-panel]');
  if (!t) return;
  if (t.dataset.panel) { Snd.play('ui'); togglePanel(t.dataset.panel); return; }
  if (t.dataset.item) { selectedItemId = +t.dataset.item; Snd.play('ui'); renderPanel(); return; }
  if (t.dataset.stash) {
    if (!takeFromStash(+t.dataset.stash)) toast('Inventário cheio!', '#ff8a8a'); else Snd.play('pickup');
    hideTooltip(); renderPanel(); return;
  }
  const id = +t.dataset.id;
  switch (t.dataset.action) {
    case 'toTitle': backToTitle(); return;
    case 'fireRest': fireRest(); return;
    case 'fireGo': fireGo(t.dataset.fire); return;
    case 'sleepDay': sleep(0.8); return;
    case 'sleepNight': sleep(0.36); return;
    case 'homeUp': buyHomeUp(t.dataset.key); return;
    case 'smithTab': case 'salvage': case 'salvageCommons': case 'reforge': case 'socket': case 'gem': case 'ungem': case 'fuse':
      smithAction(t.dataset.action, t); return;
    case 'close': closePanel(); return;
    case 'storyNext':
      if (Game.story.page >= STORY[Game.story.key].length - 1) { finishStory(); return; }
      Game.story.page++; Snd.play('ui');
      break;
    case 'storySkip': finishStory(); return;
    case 'replayIntro': openStory('intro'); return;
    case 'raiseSkill': {
      const sk = SKILLS.find(k => k.id === t.dataset.key);
      if (raiseSkill(sk)) { Snd.play(skillRank(sk.id) === 1 ? 'rare' : 'levelup'); if (skillRank(sk.id) === 1) toast(`${ico(sk.icon)} Você aprendeu <b>${sk.name}</b>! Use com a tecla ${sk.key}.`, '#b46bff'); }
      break;
    }
    case 'raiseTalent':
      if (raiseTalent(t.dataset.key)) { keepHpRatio(() => {}); Snd.play('levelup'); }
      break;
    case 'respec':
      if (!resetArmed) { resetArmed = true; break; }
      resetArmed = false;
      if (S.coins >= respecCost()) { S.coins -= respecCost(); const n = respecTalents(); keepHpRatio(() => {}); P.skillCd = {}; toast(`↺ ${n} pontos devolvidos.`, '#b46bff'); }
      break;
    case 'equip': equipItem(id); selectedItemId = null; Snd.play('pickup'); break;
    case 'equipBest': {
      const list = equipBest();
      if (list.length) {
        Snd.play('rare');
        toast(`${ico('bolt')} Equipado: ${list.map(it => `<b style="color:${RARITIES[it.rarity].color}">${itemDisplayName(it)}</b>`).join(', ')}`, '#ffd84a');
      } else toast('Você já está com o melhor equipamento.', '#aaa');
      selectedItemId = null;
      break;
    }
    case 'sell': { const v = sellItem(id); if (v) { toast(`Vendido por ${v} moedas`, '#ffd84a'); Snd.play('buy'); } selectedItemId = null; break; }
    case 'lock': { const it = S.inventory.find(i => i.id === id); if (it) { it.locked = !it.locked; saveGame(); Snd.play('ui'); } break; }
    case 'sellCommons': case 'sellWorse': {
      const list = t.dataset.action === 'sellCommons' ? S.inventory.filter(i => i.rarity === 0 && !i.locked) : worseItems();
      let total = 0;
      for (const it of list) total += sellItem(it.id);
      if (list.length) Snd.play('buy');
      toast(list.length ? `${list.length} itens vendidos por ${total} moedas` : 'Nenhum item para vender', '#ffd84a');
      selectedItemId = null;
      break;
    }
    case 'addPoint':
      if (S.points > 0) { keepHpRatio(() => { S.points--; S[t.dataset.key]++; }); Snd.play('ui'); saveGame(); }
      break;
    case 'reset':
      if (!resetArmed) { resetArmed = true; break; }
      resetSave(); recalcPlayer(); P.hp = P.st.maxHp; P.skillCd = {}; closePanel(); world = null; changeZone(0);
      toast('Progresso apagado. Uma nova jornada começa!', '#ff8a8a');
      return;
    case 'nightmare':
      S.nightmare = !S.nightmare;
      saveGame();
      toast(S.nightmare ? ico('skull') + ' <b>Modo Pesadelo ligado.</b> Boa sorte, Kael.' : 'Modo Pesadelo desligado.', S.nightmare ? '#ff4a6a' : '#aaa');
      Snd.play(S.nightmare ? 'roar' : 'ui');
      break;
    case 'buyPotion':
      if (S.coins >= POTION_PRICE) { S.coins -= POTION_PRICE; S.potions++; Snd.play('buy'); saveGame(); }
      break;
    case 'buyChest': {
      const cost = chestCost();
      if (S.coins >= cost && S.inventory.length < INVENTORY_SIZE) {
        S.coins -= cost;
        const it = makeItem(chestTier());
        addToInventory(it);
        saveGame();
        Snd.play('buy');
        openChest(it);
        return;
      }
      break;
    }
    case 'chestEquip': { const it = Game.chest && Game.chest.item; if (it) { equipItem(it.id); Snd.play('pickup'); toast(`${ico(itemIcon(it))} Equipado: <b style="color:${RARITIES[it.rarity].color}">${itemDisplayName(it)}</b>`, RARITIES[it.rarity].color); } Game.chest = null; openPanel('shop'); return; }
    case 'chestBack': Game.chest = null; openPanel('shop'); return;
    case 'chestSkip': revealChest(); return;
    case 'upWeapon': case 'upArmor': case 'upRing': {
      const slot = { upWeapon: 'arma', upArmor: 'armadura', upRing: 'anel' }[t.dataset.action];
      const it = S.equip[slot];
      if (it && S.coins >= upgradeCost(it) && it.plus < 10) {
        const cost = upgradeCost(it);
        keepHpRatio(() => { S.coins -= cost; it.plus++; });
        S.stats.maxPlus = Math.max(S.stats.maxPlus, it.plus);
        Snd.play('buy');
        toast(`${ico('hammer')} ${itemDisplayName(it)}!`, '#ffd84a');
        saveGame();
      }
      break;
    }
    case 'takeAll': {
      let n = 0;
      while (S.stash.length && S.inventory.length < INVENTORY_SIZE) { S.inventory.push(S.stash.shift()); n++; }
      if (n) { Snd.play('pickup'); saveGame(); }
      break;
    }
    case 'export':
      saveGame();
      exportText = exportSave();
      break;
    case 'copyExport': {
      const box = $('#export-box');
      box.select();
      (navigator.clipboard ? navigator.clipboard.writeText(exportText) : Promise.reject()).then(
        () => toast('Código copiado!', '#7fe07f'),
        () => { document.execCommand('copy'); toast('Código copiado!', '#7fe07f'); });
      return;
    }
    case 'import': {
      const code = $('#import-box').value;
      if (!code.trim()) { toast('Cole um código de save primeiro.', '#ff8a8a'); return; }
      if (!importArmed) { importArmed = true; const keep = code; renderPanel(); $('#import-box').value = keep; return; }
      if (importSave(code)) { toast('Save carregado! Reiniciando...', '#7fe07f'); setTimeout(() => location.reload(), 600); }
      else { importArmed = false; toast('Código inválido.', '#ff8a8a'); }
      return;
    }
  }
  renderPanel();
});

// Volume
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.setting;
  if (!k) return;
  S.settings[k] = +e.target.value / 100;
  e.target.nextElementSibling.textContent = `${e.target.value}%`;
  Snd.setVolumes();
});
document.addEventListener('change', e => {
  if (e.target.dataset && e.target.dataset.toggle) { S.settings[e.target.dataset.toggle] = e.target.checked; saveGame(); return; } if (e.target.dataset && e.target.dataset.setting) { saveGame(); if (e.target.dataset.setting === 'sfx') Snd.play('coin'); } });

$('#overlay').addEventListener('pointerdown', e => { if (e.target.id === 'overlay') closePanel(); });

// Atualiza os botões fixos (badge de pontos, poções e habilidades no toque)
let skillBtnKey = '';
let questKey = '';
// Lista de missões no canto: é um botão — clicar abre a janela completa
function updateQuestTracker() {
  const el = $('#quest-tracker');
  const small = innerWidth < 600;
  const qs = activeQuests().slice(0, small ? 1 : 4);
  const key = small + '|' + qs.map(q => q.id + ':' + (S.quests[q.id] || 0)).join(',');
  if (key === questKey) return;
  questKey = key;
  el.classList.toggle('hidden', !qs.length);
  el.innerHTML = `<div class="qt-head">${ico('quill')} Missões <span class="qt-more">${small ? 'tocar para abrir' : 'abrir · J'}</span></div>` +
    qs.map(q => {
      const prog = Math.min(S.quests[q.id] || 0, q.count);
      return `<div class="qt-row"><div class="qt-text"><span>${q.text}</span><span class="qt-n">${prog}/${q.count}</span></div>
        <div class="qbar"><div style="width:${prog / q.count * 100}%"></div></div></div>`;
    }).join('');
}
function updateDomHud() {
  updateQuestTracker();
  const b = $('#badge-points');
  const txt = S.points > 0 ? S.points : '';
  if (b.textContent !== String(txt)) { b.textContent = txt; b.style.display = txt ? 'inline-block' : 'none'; }
  const tb = $('#badge-talents');
  const tt = S.talentPoints > 0 ? S.talentPoints : '';
  if (tb.textContent !== String(tt)) { tb.textContent = tt; tb.style.display = tt ? 'inline-block' : 'none'; }
  const pc = $('#potion-count');
  if (pc.textContent !== String(S.potions)) pc.textContent = S.potions;

  if (!Input.isTouch) return;
  const box = $('#skill-buttons');
  const unlocked = SKILLS.map((sk, i) => ({ sk, i })).filter(o => skillUnlocked(o.sk));
  const key = unlocked.map(o => o.i).join(',');
  if (key !== skillBtnKey) {
    skillBtnKey = key;
    box.innerHTML = unlocked.map(o => `<button data-skill="${o.i}" title="${o.sk.name}"><span class="cd"></span>${ico(o.sk.icon)}</button>`).join('');
  }
  for (const btn of box.children) {
    const sk = SKILLS[+btn.dataset.skill];
    const left = P.skillCd[sk.id] || 0;
    const pct = Math.round(left / skillCooldown(sk) * 100);
    if (btn.dataset.pct !== String(pct)) {
      btn.dataset.pct = pct;
      btn.firstElementChild.style.background = pct > 0 ? `conic-gradient(rgba(0,0,0,0.65) ${pct}%, transparent 0)` : 'none';
      btn.classList.toggle('ready', pct === 0);
    }
  }
}

// =========================================================
//   Menu inicial e espaços de save
// =========================================================
const LOGO_SVG = `<svg class="logo" viewBox="0 0 600 300" aria-label="Rise of Kael">
  <defs>
    <linearGradient id="lg-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff4cf"/><stop offset="0.38" stop-color="#f0c060"/><stop offset="0.5" stop-color="#a86a1c"/>
      <stop offset="0.62" stop-color="#d89a3a"/><stop offset="1" stop-color="#ffe2a0"/>
    </linearGradient>
    <linearGradient id="lg-goldflat" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f6d48a"/><stop offset="1" stop-color="#9a6420"/>
    </linearGradient>
    <linearGradient id="lg-bladeL" x1="0" x2="1"><stop offset="0" stop-color="#4a5060"/><stop offset="1" stop-color="#c8d0e0"/></linearGradient>
    <linearGradient id="lg-bladeR" x1="0" x2="1"><stop offset="0" stop-color="#f4f7ff"/><stop offset="1" stop-color="#7a8294"/></linearGradient>
    <linearGradient id="lg-shine" x1="0" x2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="lg-gem" cx="0.35" cy="0.35"><stop offset="0" stop-color="#ffb0b8"/><stop offset="0.4" stop-color="#e02838"/><stop offset="1" stop-color="#5a0610"/></radialGradient>
    <filter id="lg-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="lg-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
    <filter id="lg-drop" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="4" flood-color="#000" flood-opacity="0.85"/></filter>
    <mask id="lg-textmask"><text x="300" y="196" text-anchor="middle" class="logo-big" fill="#fff">KAEL</text></mask>
  </defs>
  <ellipse cx="300" cy="170" rx="250" ry="70" fill="#c0501a" opacity="0.28" filter="url(#lg-soft)"/>

  <!-- Espada atrás do nome -->
  <g transform="rotate(-6 300 150)" filter="url(#lg-drop)">
    <!-- Lâmina em dois tons (bisel) com sulco central -->
    <path d="M300 8 L313 34 L311 206 L300 214 Z" fill="url(#lg-bladeR)"/>
    <path d="M300 8 L287 34 L289 206 L300 214 Z" fill="url(#lg-bladeL)"/>
    <path d="M300 8 L313 34 L311 206 L300 214 L289 206 L287 34 Z" fill="none" stroke="#0c0a10" stroke-width="3" stroke-linejoin="round"/>
    <path d="M300 40 L300 200" stroke="#3a4050" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M301.5 40 L301.5 200" stroke="#e8eeff" stroke-width="1" stroke-opacity="0.7"/>
    <!-- Runas no sulco -->
    <g class="logo-runes" stroke="#7fd8ff" stroke-width="1.6" fill="none" stroke-linecap="round">
      <path d="M296 52 l4 6 l4 -6 M300 58 v6"/><path d="M296 76 h8 M300 72 v10"/><path d="M297 96 l6 6 M303 96 l-6 6"/>
      <path d="M296 118 l4 -4 l4 4 l-4 4 z"/><path d="M300 136 v10 M296 140 l4 -4 l4 4"/>
    </g>
    <g class="logo-runes" stroke="#7fd8ff" stroke-width="5" fill="none" opacity="0.5" filter="url(#lg-glow)">
      <path d="M300 52 v94"/>
    </g>
    <!-- Guarda com volutas e gema -->
    <path d="M232 214 C 244 202, 262 206, 276 210 L324 210 C 338 206, 356 202, 368 214 C 360 214, 352 220, 350 228
             C 340 222, 330 222, 322 224 L278 224 C 270 222, 260 222, 250 228 C 248 220, 240 214, 232 214 Z"
          fill="url(#lg-goldflat)" stroke="#2a1606" stroke-width="3" stroke-linejoin="round"/>
    <circle cx="236" cy="216" r="6" fill="url(#lg-goldflat)" stroke="#2a1606" stroke-width="2.5"/>
    <circle cx="364" cy="216" r="6" fill="url(#lg-goldflat)" stroke="#2a1606" stroke-width="2.5"/>
    <path d="M300 204 l12 13 l-12 13 l-12 -13 z" fill="url(#lg-goldflat)" stroke="#2a1606" stroke-width="2.5"/>
    <circle cx="300" cy="217" r="6.5" fill="url(#lg-gem)" stroke="#2a0406" stroke-width="1.5"/>
    <circle cx="298" cy="215" r="2" fill="#fff" opacity="0.8"/>
    <!-- Cabo com tiras de couro -->
    <rect x="293" y="230" width="14" height="38" rx="3" fill="#3a2214" stroke="#120804" stroke-width="2.5"/>
    <path d="M293 236 l14 6 M293 245 l14 6 M293 254 l14 6 M293 263 l14 4" stroke="#6a4226" stroke-width="2.2"/>
    <!-- Pomo -->
    <path d="M300 266 l11 8 l-11 14 l-11 -14 z" fill="url(#lg-goldflat)" stroke="#2a1606" stroke-width="2.5"/>
    <circle cx="300" cy="276" r="3.5" fill="url(#lg-gem)"/>
  </g>
  <circle class="logo-gemglow" cx="303" cy="210" r="14" fill="#ff3040" opacity="0.35" filter="url(#lg-glow)"/>

  <!-- RISE OF com ornamentos -->
  <g filter="url(#lg-drop)">
    <path d="M118 74 H232 M368 74 H482" stroke="#c89a4a" stroke-width="1.5"/>
    <path d="M106 74 l10 -5 l10 5 l-10 5 z M474 74 l10 -5 l10 5 l-10 5 z" fill="#d8a54a"/>
    <text x="300" y="84" text-anchor="middle" class="logo-small" fill="#e6d2a0" stroke="#1a0e04" stroke-width="5" paint-order="stroke">RISE OF</text>
  </g>

  <!-- KAEL: sombra, contorno, ouro e brilho passando -->
  <text x="300" y="202" text-anchor="middle" class="logo-big" fill="#000" opacity="0.7" filter="url(#lg-glow)">KAEL</text>
  <text x="300" y="196" text-anchor="middle" class="logo-big" fill="none" stroke="#140a02" stroke-width="14" stroke-linejoin="round">KAEL</text>
  <text x="300" y="196" text-anchor="middle" class="logo-big" fill="none" stroke="#6a3c10" stroke-width="6" stroke-linejoin="round">KAEL</text>
  <text x="300" y="196" text-anchor="middle" class="logo-big" fill="url(#lg-gold)">KAEL</text>
  <g mask="url(#lg-textmask)">
    <rect x="-200" y="90" width="140" height="130" fill="url(#lg-shine)" transform="skewX(-20)">
      <animate attributeName="x" values="-200;760;760" keyTimes="0;0.35;1" dur="5s" repeatCount="indefinite"/>
    </rect>
  </g>

  <!-- Arremate de baixo -->
  <g fill="none" stroke="#c89a4a" stroke-width="1.5" filter="url(#lg-drop)">
    <path d="M150 234 H260 M340 234 H450"/>
    <path d="M260 234 c 10 0, 14 -8, 22 -8 M340 234 c -10 0, -14 -8, -22 -8"/>
    <path d="M150 234 c -8 0, -12 6, -18 6 M450 234 c 8 0, 12 6, 18 6"/>
  </g>
</svg>`;

let titleView = 'main', titleDelete = 0;
function showTitle() {
  document.body.classList.add('on-title');
  titleView = 'main'; titleDelete = 0;
  renderTitle();
  $('#title').classList.remove('hidden');
  Snd.setBoss(false);
  Snd.setZone('title');
}
function hideTitle() {
  document.body.classList.remove('on-title');
  $('#title').classList.add('hidden');
}
function slotSummary(n) {
  const s = readSlot(n);
  if (!s) return null;
  const zone = ZONES[Math.min(s.unlocked, 4)].name;
  const h = Math.floor((s.playTime || 0) / 3600), m = Math.floor((s.playTime || 0) % 3600 / 60);
  return { s, zone, time: s.playTime ? `${h ? h + 'h ' : ''}${m}min` : '—' };
}
function renderTitle() {
  const el = $('#title');
  const cur = slotSummary(saveSlot);
  let body;
  if (titleView === 'main') {
    body = `<div class="title-menu">
      ${cur ? `<button class="btn title-btn learn" data-action="titlePlay" data-slot="${saveSlot}">${ico('sword')} Continuar <small>Espaço ${saveSlot} · Nível ${cur.s.level}</small></button>` : ''}
      <button class="btn title-btn ${cur ? '' : 'learn'}" data-action="titleSlots">${ico('book')} ${cur ? 'Escolher save' : 'Novo jogo'}</button>
      <button class="btn title-btn" data-action="titleOptions">${ico('music')} Opções</button>
    </div>`;
  } else {
    body = `<div class="slots">${[1, 2, 3].map(n => {
      const sm = slotSummary(n);
      if (!sm) return `<div class="slot-card empty"><div class="slot-n">Espaço ${n}</div><div class="muted">Vazio</div>
        <button class="btn learn" data-action="titleNew" data-slot="${n}">${ico('sparkle')} Começar aqui</button></div>`;
      const arm = titleDelete === n;
      return `<div class="slot-card ${n === saveSlot ? 'current' : ''}">
        <div class="slot-n">Espaço ${n}</div>
        <div class="slot-lv">Kael · Nível ${sm.s.level}</div>
        <div class="muted small">${sm.zone}${sm.s.finished ? ' · zerado' : ''}</div>
        <div class="muted small">${ico('skull')} ${sm.s.totalKills} abates · ${ico('clock')} ${sm.time}</div>
        <div class="row" style="justify-content:center">
          <button class="btn learn" data-action="titlePlay" data-slot="${n}">Jogar</button>
          <button class="btn danger" data-action="titleDelete" data-slot="${n}">${arm ? 'Clique de novo: apagar para sempre' : ico('close') + ' Apagar'}</button>
        </div></div>`;
    }).join('')}</div>
    <div class="row" style="justify-content:center"><button class="btn" data-action="titleBack">Voltar</button></div>`;
  }
  el.innerHTML = `<div class="title-box">${LOGO_SVG}<div class="title-sub">A última lanterna de Aurin ainda queima.</div>${body}
    <div class="title-foot muted small">v${SAVE_VERSION} · ${Input.isTouch ? 'toque para jogar' : 'WASD · mouse · 1-4'}</div></div>`;
}
document.addEventListener('click', e => {
  const t = e.target.closest('#title [data-action]');
  if (!t) return;
  Snd.init(); Snd.play('ui');
  const n = +t.dataset.slot;
  switch (t.dataset.action) {
    case 'titlePlay': startGame(n); break;
    case 'titleSlots': titleView = 'slots'; titleDelete = 0; renderTitle(); break;
    case 'titleBack': titleView = 'main'; titleDelete = 0; renderTitle(); break;
    case 'titleNew': deleteSlot(n); startGame(n); break;
    case 'titleDelete':
      if (titleDelete === n) { deleteSlot(n); titleDelete = 0; toast(`Espaço ${n} apagado.`, '#aaa'); }
      else titleDelete = n;
      renderTitle(); break;
    case 'titleOptions': openPanel('pause'); break;
  }
});
// Câmera passeando pela vila atrás do menu
let titleT = 0;
function updateTitle(dt) {
  titleT += dt;
  const cx = world.w / 2, a = titleT * 0.12;
  const nx = cx + Math.cos(a) * 250, ny = 450 + Math.sin(a) * 190;
  P.face = { x: nx - P.x || 1, y: ny - P.y };
  const l = Math.hypot(P.face.x, P.face.y) || 1; P.face.x /= l; P.face.y /= l;
  P.x = nx; P.y = ny; P.moving = true; P.walkT += dt;
}
