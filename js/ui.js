// ===== UI: панели героя, навыки, инвентарь, лог, цифры урона =====
// ===== Рендер =====
function renderAll() {
  renderSkills();
  renderInventory();
  renderTree();
  updateUI();
}

function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

// ===== Тосты: всплывающие уведомления справа снизу =====
function showToast(html, color) {
  const box = document.getElementById('toasts');
  if (!box) return;
  while (box.children.length >= 5) box.removeChild(box.firstChild);
  const el = document.createElement('div');
  el.className = 'toast';
  if (color) el.style.borderLeftColor = color;
  el.innerHTML = html;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3300);
}

// ===== Инвентарь: сетка 4x3 + панель предмета =====
let invSelectedId = null;

const STAT_ICONS = {
  damage: '⚔️', flatMaxHp: '❤️', str: '💪', agi: '🏃', int: '🧠',
  critChance: '💥', critDamage: '💢', attackSpeed: '⚡', manaRegen: '💧',
  attackCostReducePct: '🔽', hpRegen: '🩹', hpLeech: '🩸',
  armor: '🛡️', luck: '🍀', resPen: '🗡️', physPct: '⚔️',
  fireDmg: '🔥', coldDmg: '❄️', lightningDmg: '⚡',
  firePct: '🔥', coldPct: '❄️', lightningPct: '⚡',
};

const STAT_SHORT = {
  damage: 'Урон', flatMaxHp: 'Макс. HP', str: 'СИЛ', agi: 'ЛОВ', int: 'ИНТ',
  critChance: 'Крит шанс', critDamage: 'Крит урон', attackSpeed: 'Скор. атаки',
  manaRegen: 'Реген маны', attackCostReducePct: 'Стоимость атаки', hpRegen: 'Реген HP', hpLeech: 'Вампиризм',
  armor: 'Броня', luck: 'Удача', resPen: 'Пробитие резистов', physPct: 'Физ. урон %',
  fireDmg: 'Урон огнём', coldDmg: 'Урон холодом', lightningDmg: 'Урон молнией',
  firePct: 'Урон огнём %', coldPct: 'Урон холодом %', lightningPct: 'Урон молнией %',
};

function renderInventory() {
  const container = document.getElementById('inventory');
  if (!container) return;
  let html = '';
  for (let i = 0; i < TUNING.maxInventory; i++) {
    const item = state.inventory[i];
    if (!item) { html += '<div class="inv-cell empty"></div>'; continue; }
    const r = RARITY_TIERS[item.rarity];
    const w = typeInfo(item.type);
    const isEq = state.equipped === item.id || GEAR_SLOTS.some(s => state.slots[s] === item.id);
    const icons = Object.keys(item.baseStats).map(k =>
      `<span title="${STAT_SHORT[k] || k} · T${(item.statTiers && item.statTiers[k]) || 7}">${STAT_ICONS[k] || '❔'}</span>`).join('');
    html += `
      <div class="inv-cell ${invSelectedId === item.id ? 'selected' : ''} ${isEq ? 'equipped' : ''}"
           style="--rarity-color:${r.color}" data-id="${item.id}" title="${r.name} ${w.name}">
        ${isEq ? '<span class="inv-eq-mark">✓</span>' : ''}
        <div class="inv-cell-emoji">${r.emoji}${w.emoji}</div>
        <div class="inv-cell-name">${w.name} <span class="inv-cell-lvl">Ур.${item.level}</span></div>
        <div class="inv-cell-stats">${icons}</div>
      </div>`;
  }
  container.innerHTML = html;
  container.querySelectorAll('.inv-cell[data-id]').forEach(el => {
    el.addEventListener('click', () => {
      invSelectedId = parseInt(el.dataset.id);
      renderInventory();
    });
  });
  renderDetail();
  renderSlots();
}

// Панель слотов в герое: оружие + 2 кольца + доспех + шлем + перчатки
function renderSlots() {
  const box = document.getElementById('equipSlots');
  if (!box) return;
  const find = id => id ? state.inventory.find(i => i.id === id) : null;
  const defs = [{ key: 'weapon', label: typeInfo(state.weapon).name, emptyEmoji: typeInfo(state.weapon).emoji, item: find(state.equipped) }];
  for (const s of GEAR_SLOTS) {
    const t = typeInfo(s.indexOf('ring') === 0 ? 'ring' : s);
    defs.push({ key: s, label: t.name, emptyEmoji: t.emoji, item: find(state.slots[s]) });
  }
  box.innerHTML = defs.map(d => {
    const r = d.item ? RARITY_TIERS[d.item.rarity] : null;
    const t = d.item ? typeInfo(d.item.type) : null;
    const title = d.item ? `${r.name} ${t.name} · Ур.${d.item.level} — нажмите, чтобы снять` : `${d.label}: пусто`;
    return `<div class="slot-cell${d.item ? ' filled' : ''}" data-slot="${d.key}" style="--rarity-color:${r ? r.color : 'var(--border)'}" title="${title}">
      <span class="slot-emoji">${d.item ? r.emoji + t.emoji : d.emptyEmoji}</span>
      <span class="slot-label">${d.label}</span>
    </div>`;
  }).join('');
  box.querySelectorAll('.slot-cell.filled').forEach(el => {
    el.addEventListener('click', () => {
      const key = el.dataset.slot;
      const id = key === 'weapon' ? state.equipped : state.slots[key];
      if (id) equipItem(id);
    });
  });
}

function renderDetail() {
  const box = document.getElementById('itemDetail');
  if (!box) return;
  const item = state.inventory.find(i => i.id === invSelectedId);
  if (!item) {
    box.innerHTML = '<div class="inv-detail-empty">Выберите предмет в инвентаре</div>';
    return;
  }
  const r = RARITY_TIERS[item.rarity];
  const w = typeInfo(item.type);
  const isEq = state.equipped === item.id || GEAR_SLOTS.some(s => state.slots[s] === item.id);
  const stats = itemStats(item);
  const tierOf = k => (item.statTiers && item.statTiers[k]) || 7;
  // Сортировка ячеек по тирам: T1 — лучшие, сверху вниз до T10
  const rows = Object.entries(stats)
    .sort((a, b) => tierOf(a[0]) - tierOf(b[0]))
    .map(([k, v]) => {
      const tier = tierOf(k);
      return `<div class="st-cell tier-bg-${tier <= 3 ? 'high' : tier <= 6 ? 'mid' : 'low'}">
      <span class="st-cell-name">${STAT_ICONS[k] || '❔'} ${STAT_SHORT[k] || k}</span>
      <span class="st-cell-val"><b>${formatStatValue(k, v)}</b><i class="st-tier">T${tier}</i></span>
    </div>`;
    }).join('');
  const ks = getItemKeystone(item);
  const ksRow = ks
    ? `<div class="inv-detail-keystone" title="${ks.desc}">
        <span class="ks-tag">Владение</span>
        <span class="ks-name">${ks.emoji} «${ks.name}»</span>
      </div>`
    : '';
  const cap = itemLevelCap(item);
  const atCap = item.level >= cap;
  const uc = upgradeCost(item);
  const rc = rerollCost(item);
  const sv = sellValue(item);
  const b1 = bulkUpgradeCost(item, 1);
  const b10 = bulkUpgradeCost(item, 10);
  const b100 = bulkUpgradeCost(item, 100);
  const isArtifact = cap === Infinity;
  const upHtml = atCap
    ? `<button data-act="upgrade" disabled>⬆️ MAX ур.</button>`
    : `<div class="upg-row${isArtifact ? ' upg-col' : ''}">
        <button data-act="upgrade" data-times="1" ${state.gold < b1.cost ? 'disabled' : ''}>⬆️ ×1 · ${fmt(b1.cost)}💰</button>
        ${isArtifact ? `
        <button data-act="upgrade" data-times="10" ${state.gold < b10.cost ? 'disabled' : ''}>×10 · ${fmt(b10.cost)}💰</button>
        <button data-act="upgrade" data-times="100" ${state.gold < b100.cost ? 'disabled' : ''}>×100 · ${fmt(b100.cost)}💰</button>` : ''}
      </div>`;
  box.innerHTML = `
    <div class="inv-detail-title"><span class="inv-cell-emoji">${r.emoji}${w.emoji}</span>
      <span>${w.name} · Ур.${item.level}${isCapNote(cap, item)}</span></div>
    ${ksRow}
    <div class="inv-detail-stats">${rows}</div>
    <div class="inv-detail-actions">
      <button data-act="equip" class="${isEq ? 'active' : ''}">${isEq ? '✓ Снаряжено' : '⚔️ Экипировать'}</button>
      ${upHtml}
      <button data-act="reroll" ${state.gold < rc ? 'disabled' : ''}${WEAPONS[item.type] && item.rarity === 'artifact' && !item.keystone ? ' title="Шанс 1% поймать Владение"' : ''}>🎲 Реролл · ${fmt(rc)}💰</button>
      <button data-act="sell" class="sell">💰 Продать · ${fmt(sv)}💰</button>
    </div>`;
  box.querySelectorAll('[data-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.act;
      if (act === 'equip') equipItem(item.id);
      else if (act === 'upgrade') upgradeItemBulk(item.id, parseInt(btn.dataset.times) || 1);
      else if (act === 'reroll') rerollItem(item.id);
      else if (act === 'sell') { invSelectedId = null; sellItem(item.id); }
    });
  });
}

function isCapNote(cap, item) {
  if (cap === Infinity) return '';
  return item.level >= cap ? ' (макс)' : ` / макс ${cap}`;
}

function updateInventoryButtons() {
  const item = state.inventory.find(i => i.id === invSelectedId);
  if (!item) return;
  const box = document.getElementById('itemDetail');
  if (!box) return;
  const cap = itemLevelCap(item);
  if (item.level < cap) {
    box.querySelectorAll('[data-act="upgrade"]').forEach(btn => {
      const { cost, bought } = bulkUpgradeCost(item, parseInt(btn.dataset.times) || 1);
      btn.disabled = bought === 0 || state.gold < cost;
    });
  }
  const reBtn = box.querySelector('[data-act="reroll"]');
  if (reBtn) reBtn.disabled = state.gold < rerollCost(item);
}

function updateUI() {
  const p = state.player, d = state.dummy;
  document.getElementById('level').textContent = p.level;
  const heroEmojiEl = document.getElementById('heroEmoji');
  if (heroEmojiEl) heroEmojiEl.textContent = (WEAPONS[state.weapon] || WEAPONS.sword).emoji;
  document.getElementById('hpFill').style.width = Math.max(0, p.hp / getMaxHp() * 100) + '%';
  document.getElementById('hpText').textContent = `${Math.max(0, Math.round(p.hp))} / ${getMaxHp()}`;
  document.getElementById('manaFill').style.width = (getMaxMana() > 0 ? p.mana / getMaxMana() * 100 : 0) + '%';
  document.getElementById('manaText').textContent = `${Math.round(p.mana)} / ${getMaxMana()}`;
  document.getElementById('xpFill').style.width = (p.xp / p.xpNeeded * 100) + '%';
  document.getElementById('xpText').textContent = `${fmt(p.xp)} / ${fmt(p.xpNeeded)}`;
  document.getElementById('damage').textContent = Math.round(getDamage());
  document.getElementById('attackSpeed').textContent = getAttackSpeed().toFixed(2);
  document.getElementById('critChance').textContent = Math.round(getCritChance() * 100) + '%';
  document.getElementById('critDamage').textContent = Math.round(getCritDamage() * 100) + '%';
  document.getElementById('manaRegen').textContent = fmtStat(getManaRegen());
  document.getElementById('manaPerClick').textContent = p.manaPerClick;
  document.getElementById('hpRegen').textContent = fmtStat(getHpRegen());
  document.getElementById('hpLeech').textContent = fmtStat(getHpLeech() * 100) + '%';
  const armorEl = document.getElementById('armorVal');
  if (armorEl) armorEl.textContent = fmtStat(getArmor());
  const luckEl = document.getElementById('luckVal');
  if (luckEl) luckEl.textContent = fmtStat(getLuck());
  document.getElementById('statStr').textContent = p.str;
  document.getElementById('statAgi').textContent = p.agi;
  document.getElementById('statInt').textContent = p.int;
  document.getElementById('clickBuff').textContent = '+' + Math.round(p.clickBuff * 100) + '%';
  document.getElementById('clickBuffFill').style.width = (p.clickBuff / TUNING.clickBuffMax * 100) + '%';
  document.getElementById('dummyLevel').textContent = d.level;
  const regenEl = document.getElementById('dummyRegen');
  if (regenEl) {
    const r = dummyRegen();
    regenEl.textContent = r > 0 ? `Регенерация HP ${fmt(r)}/с` : '';
  }
  const resEl = document.getElementById('dummyRes');
  if (resEl) {
    const res = dummyResistances();
    const pen = getItemStat('resPen');
    resEl.textContent = res > 0
      ? `Резист стихий: 🔥❄️⚡ ${Math.round(res * 100)}%${pen > 0 ? ` (пробито ${Math.round(Math.min(res, pen) * 100)}%)` : ''}`
      : '';
    resEl.title = res > 0
      ? 'Манекен сопротивляется огню, холоду и молнии. Пробитие режет это сопротивление; физический урон не страдает.'
      : '';
  }
  document.getElementById('prevDummy').disabled = state.dummyLevel <= 1;
  document.getElementById('nextDummy').disabled = state.dummyLevel >= state.maxUnlockedDummyLevel;
  document.getElementById('dummyHpFill').style.width = Math.max(0, d.hp / d.maxHp * 100) + '%';
  document.getElementById('dummyHpText').textContent = `${fmt(Math.max(0, d.hp))} / ${fmt(d.maxHp)}`;
  if (state._lastGold !== state.gold) {
    state._lastGold = state.gold;
    document.getElementById('gold').textContent = state.gold;
    document.getElementById('goldSide').textContent = state.gold;
    updateInventoryButtons();
  }

  const respecBtn = document.getElementById('respecBtn');
  if (respecBtn) {
    const cost = respecCost();
    respecBtn.textContent = cost > 0 ? `♻ Сброс · ${fmt(cost)}💰` : '♻ Сброс';
    respecBtn.title = cost > 0
      ? `Сбросить ${spentNodes()} нод(ов) за ${fmt(cost)} золота`
      : 'Дерево пусто — сброс бесплатный';
    respecBtn.style.opacity = cost > 0 ? '' : '0.5';
  }
}

function renderSkills() {
  const container = document.getElementById('skillList');
  container.innerHTML = '';
  state.skills.forEach((s, i) => {
    const dmg = Math.round(getDamage() * s.multiplier);
    const cost = getSkillCost(s);
    const div = document.createElement('div');
    div.className = 'skill-item' + (s.isBasic ? ' basic' : '');
    div.innerHTML = `
      <input type="checkbox" ${s.enabled ? 'checked' : ''} ${s.isBasic ? 'disabled' : ''} data-idx="${i}">
      <span class="skill-emoji">${s.emoji}</span>
      <div class="skill-info">
        <div class="skill-name">${s.name}</div>
        <div class="skill-meta"><span class="skill-damage">${dmg}⚔️</span><span class="skill-cost">${fmtCost(cost)}💧</span></div>
      </div>
      <button class="skill-cast" data-idx="${i}">▶</button>
    `;
    container.appendChild(div);
  });
  container.querySelectorAll('input[type=checkbox]').forEach(cb => {
    cb.addEventListener('change', e => { state.skills[parseInt(e.target.dataset.idx)].enabled = e.target.checked; });
  });
  container.querySelectorAll('.skill-cast').forEach(btn => {
    btn.addEventListener('click', e => manualCast(parseInt(e.target.dataset.idx)));
  });
}

// Стоимость маны: дробная часть показывается с двумя знаками (например 2,40)
function fmtCost(n) { return Number.isInteger(n) ? String(n) : n.toFixed(2); }

function fmtStat(n) {
  const r = Math.round(n * 100) / 100;
  if (Number.isInteger(r)) return String(r);
  return r.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
}

function formatStatValue(key, value) {
  switch (key) {
    case 'damage': return '+' + fmtStat(value) + '⚔️';
    case 'flatMaxHp': return '+' + fmtStat(value) + '❤️';
    case 'str': return '+' + fmtStat(value) + '💪';
    case 'agi': return '+' + fmtStat(value) + '🏃';
    case 'int': return '+' + fmtStat(value) + '🧠';
    case 'critChance': return '+' + fmtStat(value * 100) + '%💥';
    case 'critDamage': return '+' + fmtStat(value * 100) + '%💥';
    case 'attackSpeed': return '+' + fmtStat(value * 100) + '%⚡';
    case 'manaRegen': return '+' + fmtStat(value) + '💧';
    case 'attackCostReducePct': return '−' + fmtStat(value * 100) + '%🔽';
    case 'hpRegen': return '+' + fmtStat(value) + '🩹';
    case 'hpLeech': return '+' + fmtStat(value * 100) + '%🩸';
    case 'armor': return '+' + fmtStat(value) + '🛡️';
    case 'luck': return '+' + fmtStat(value) + '🍀';
    case 'resPen': return '+' + fmtStat(value * 100) + '%🗡️';
    case 'physPct': return '+' + fmtStat(value * 100) + '%⚔️';
    case 'fireDmg': return '+' + fmtStat(value) + '🔥';
    case 'coldDmg': return '+' + fmtStat(value) + '❄️';
    case 'lightningDmg': return '+' + fmtStat(value) + '⚡';
    case 'firePct': return '+' + fmtStat(value * 100) + '%🔥';
    case 'coldPct': return '+' + fmtStat(value * 100) + '%❄️';
    case 'lightningPct': return '+' + fmtStat(value * 100) + '%⚡';
    default: return '+' + fmtStat(value);
  }
}

function statTitle(key, value) {
  const map = {
    damage: `Урон: ${fmtStat(value)}`,
    flatMaxHp: `HP: +${fmtStat(value)}`,
    str: `Сила: +${fmtStat(value)} (каждая = +1 урон оружием и +10 HP)`,
    agi: `Ловкость: +${fmtStat(value)} (каждая = +0.02 атак/с и +1 урон оружием)`,
    int: `Интеллект: +${fmtStat(value)} (каждый = +2% крит. урона и +1 урон оружием)`,
    critChance: `Крит шанс: +${fmtStat(value * 100)}%`,
    critDamage: `Крит урон: +${fmtStat(value * 100)}%`,
    attackSpeed: `Скорость атаки: +${fmtStat(value * 100)}%`,
    manaRegen: `Мана реген: +${fmtStat(value)}/с`,
    attackCostReducePct: `Стоимость обычной атаки: −${fmtStat(value * 100)}%`,
    hpRegen: `Реген HP: +${fmtStat(value)}/с`,
    hpLeech: `Вампиризм: +${fmtStat(value * 100)}% от урона`,
    armor: `Броня: +${fmtStat(value)} (снижает урон манекенов, с затуханием)`,
    luck: `Удача: +${fmtStat(value)} (шанс редкого дропа и чуть-чуть шанс Владения)`,
    resPen: `Пробитие сопротивления: +${fmtStat(value * 100)}% (режет стихийный резист манекенов)`,
    physPct: `Физический урон: +${fmtStat(value * 100)}%`,
    fireDmg: `Урон огнём: +${fmtStat(value)}`,
    coldDmg: `Урон холодом: +${fmtStat(value)}`,
    lightningDmg: `Урон молнией: +${fmtStat(value)}`,
    firePct: `Урон огнём: +${fmtStat(value * 100)}%`,
    coldPct: `Урон холодом: +${fmtStat(value * 100)}%`,
    lightningPct: `Урон молнией: +${fmtStat(value * 100)}%`,
  };
  return map[key] || key;
}

// ===== Лог =====
const logs = [];
function log(msg, type = 'info') {
  logs.push({ msg, type });
  if (logs.length > 8) logs.shift();
  const container = document.getElementById('combatLog');
  container.innerHTML = logs.map(l => `<div class="log-${l.type}">${l.msg}</div>`).join('');
  container.scrollTop = container.scrollHeight;
}

function showDamageNumber(dmg, isCrit) {
  const area = document.getElementById('dummyArea');
  const el = document.createElement('div');
  el.className = 'damage-float' + (isCrit ? ' crit' : '');
  el.textContent = Math.round(dmg) + (isCrit ? '!' : '');
  el.style.left = (25 + Math.random() * 50) + '%';
  area.appendChild(el);
  setTimeout(() => el.remove(), 1000);
}

function hitDummy() {
  const el = document.getElementById('dummyEmoji');
  el.style.transform = 'scale(1.1) rotate(-6deg)';
  setTimeout(() => el.style.transform = '', 100);
}

// ===== Вкладки =====
function switchTab(name) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('.tab-page').forEach(p => p.classList.toggle('active', p.id === 'page-' + name));
}

// ===== Тултипы статов =====
function treeSum(key) {
  let sum = 0;
  for (const id in state.nodeRanks) {
    const node = TREE.find(n => n.id === id);
    if (node && node.effect && node.effect[key]) sum += node.effect[key] * state.nodeRanks[id];
  }
  return sum;
}

function stRow(label, value, cls = '') {
  return `<div class="st-row ${cls}"><span>${label}</span><b>${value}</b></div>`;
}

function buildStatTip(key) {
  const p = state.player, w = WEAPONS[state.weapon];
  let desc = '', rows = [];
  switch (key) {
    case 'damage': {
      desc = 'Урон одного удара. Складывается из базы оружия, основной характеристики, дерева и предмета, затем умножается на бонус урона.';
      rows.push(stRow(`Оружие «${w.name}»`, fmtStat(w.damage)));
      if (state.weapon === 'sword') rows.push(stRow('СИЛ (+1 за очко)', '+' + fmtStat(getTotalStr())));
      if (state.weapon === 'spear') rows.push(stRow('СИЛ + ЛОВ (+1 за очко)', '+' + fmtStat(getTotalStr() + getTotalAgi())));
      if (state.weapon === 'bow') rows.push(stRow('ЛОВ (+1 за очко)', '+' + fmtStat(getTotalAgi())));
      if (state.weapon === 'staff') rows.push(stRow('ИНТ (+1 за очко)', '+' + fmtStat(getTotalInt())));
      const treeFlat = treeSum('flatDamage');
      if (treeFlat) rows.push(stRow('Дерево', '+' + fmtStat(treeFlat)));
      const itemFlat = getItemStat('damage');
      if (itemFlat) rows.push(stRow('Предмет', '+' + fmtStat(itemFlat)));
      const itemPhysPct = getItemStat('physPct');
      if (itemPhysPct) rows.push(stRow('Физ. урон % (предмет)', '+' + Math.round(itemPhysPct * 100) + '%'));
      const ed = getElementDamage();
      if (ed.fire > 0) rows.push(stRow('🔥 Огонь (после резиста)', fmtStat(ed.fire)));
      if (ed.cold > 0) rows.push(stRow('❄️ Холод (после резиста)', fmtStat(ed.cold)));
      if (ed.lightning > 0) rows.push(stRow('⚡ Молния (после резиста)', fmtStat(ed.lightning)));
      const res = dummyResistances();
      if (res > 0) rows.push(stRow(`Резист манекена (ур. ${state.dummy.level})`, Math.round(res * 100) + '%'));
      if (p.bonuses.dmgMult) rows.push(stRow('Бонус урона (дерево)', '+' + Math.round(p.bonuses.dmgMult * 100) + '%'));
      rows.push(stRow('Итого', fmtStat(getDamage()), 'st-total'));
      break;
    }
    case 'armor': {
      desc = 'Броня снижает урон манекенов по формуле броня/(броня+K) — каждое следующее очко даёт всё меньше (затухание). Кап: 70%.';
      const itemArmor = getItemStat('armor');
      if (itemArmor) rows.push(stRow('Предметы', '+' + fmtStat(itemArmor)));
      rows.push(stRow('Снижение урона', Math.round(getArmorMitigation() * 100) + '%', 'st-total'));
      break;
    }
    case 'luck': {
      desc = 'Удача повышает веса нетривиальных редкостей дропа манекенов (+1% за очко) и чуть-чуть (+0.5%) шанс Владения на оружии.';
      const itemLuck = getItemStat('luck');
      if (itemLuck) rows.push(stRow('Предметы', '+' + fmtStat(itemLuck)));
      rows.push(stRow('Шанс редких редкостей', '+' + Math.round(itemLuck) + '%', 'st-total'));
      break;
    }
    case 'attackSpeed': {
      desc = 'Сколько атак происходит в секунду.';
      rows.push(stRow(`Оружие «${w.name}»`, fmtStat(w.attackSpeed)));
      rows.push(stRow('ЛОВ (+2% за очко)', '+' + Math.round(getTotalAgi() * 2) + '%'));
      const treeAS = treeSum('attackSpeed');
      if (treeAS) rows.push(stRow('Дерево', '+' + Math.round(treeAS * 100) + '%'));
      const itemAS = getItemStat('attackSpeed');
      if (itemAS) rows.push(stRow('Предмет', '+' + Math.round(itemAS * 100) + '%'));
      if (p.bonuses.speedMult) rows.push(stRow('Общий множитель', '+' + Math.round(p.bonuses.speedMult * 100) + '%'));
      rows.push(stRow('Итого', getAttackSpeed().toFixed(2) + '/с', 'st-total'));
      break;
    }
    case 'critChance': {
      desc = 'Шанс нанести критический удар. Крит бьёт умноженными на крит. урон.';
      rows.push(stRow('База', Math.round(p.baseCritChance * 100) + '%'));
      const treeCC = treeSum('critChance');
      if (treeCC) rows.push(stRow('Дерево', '+' + Math.round(treeCC * 100) + '%'));
      const itemCC = getItemStat('critChance');
      if (itemCC) rows.push(stRow('Предмет', '+' + Math.round(itemCC * 100) + '%'));
      rows.push(stRow('Итого', Math.round(getCritChance() * 100) + '%', 'st-total'));
      break;
    }
    case 'critDamage': {
      desc = 'Множитель критического удара. Базово крит бьёт вдвое сильнее.';
      rows.push(stRow('База', Math.round(p.baseCritDamage * 100) + '%'));
      rows.push(stRow('ИНТ (+2% за очко)', '+' + Math.round(getTotalInt() * 2) + '%'));
      const treeCD = treeSum('critDamage');
      if (treeCD) rows.push(stRow('Дерево', '+' + Math.round(treeCD * 100) + '%'));
      const itemCD = getItemStat('critDamage');
      if (itemCD) rows.push(stRow('Предмет', '+' + Math.round(itemCD * 100) + '%'));
      rows.push(stRow('Итого', Math.round(getCritDamage() * 100) + '%', 'st-total'));
      break;
    }
    case 'manaRegen': {
      desc = 'Сколько маны восстанавливается каждую секунду.';
      if (w.manaRegen) rows.push(stRow(`Оружие «${w.name}»`, '+' + fmtStat(w.manaRegen) + '/с'));
      const treeMR = treeSum('manaRegen');
      if (treeMR) rows.push(stRow('Дерево', '+' + fmtStat(treeMR) + '/с'));
      const itemMR = getItemStat('manaRegen');
      if (itemMR) rows.push(stRow('Предмет', '+' + fmtStat(itemMR) + '/с'));
      rows.push(stRow('Итого', fmtStat(getManaRegen()) + '/с', 'st-total'));
      break;
    }
    case 'manaPerClick': {
      desc = 'Столько маны возвращает каждый клик. Клик — основной способ набирать ману для умений.';
      rows.push(stRow('База героя', '+' + p.manaPerClick));
      break;
    }
    case 'hpRegen': {
      desc = 'Сколько HP восстанавливается каждую секунду.';
      const treeHR = treeSum('hpRegen');
      if (treeHR) rows.push(stRow('Дерево', '+' + fmtStat(treeHR) + '/с'));
      const itemHR = getItemStat('hpRegen');
      if (itemHR) rows.push(stRow('Предмет', '+' + fmtStat(itemHR) + '/с'));
      rows.push(stRow('Итого', fmtStat(getHpRegen()) + '/с', 'st-total'));
      break;
    }
    case 'hpLeech': {
      desc = 'Вампиризм: какой процент нанесённого урона возвращается вам здоровьем.';
      const treeHL = treeSum('hpLeech');
      if (treeHL) rows.push(stRow('Дерево', '+' + Math.round(treeHL * 100) + '%'));
      const itemHL = getItemStat('hpLeech');
      if (itemHL) rows.push(stRow('Предмет', '+' + Math.round(itemHL * 100) + '%'));
      rows.push(stRow('Итого', Math.round(getHpLeech() * 100) + '%', 'st-total'));
      break;
    }
    case 'str': {
      desc = 'Сила. Каждое очко: +1 урон мечом и копьём, +10 к макс. HP.';
      rows.push(stRow('Дерево', '+' + fmtStat(treeSum('str'))));
      const itemStr = getItemStat('str');
      if (itemStr) rows.push(stRow('Предмет', '+' + fmtStat(itemStr)));
      rows.push(stRow('Итого', fmtStat(getTotalStr()), 'st-total'));
      break;
    }
    case 'agi': {
      desc = 'Ловкость. Каждое очко: +2% к скорости атаки, +1 урон копьём и луком.';
      rows.push(stRow('Дерево', '+' + fmtStat(treeSum('agi'))));
      const itemAgi = getItemStat('agi');
      if (itemAgi) rows.push(stRow('Предмет', '+' + fmtStat(itemAgi)));
      rows.push(stRow('Итого', fmtStat(getTotalAgi()), 'st-total'));
      break;
    }
    case 'int': {
      desc = 'Интеллект. Каждое очко: +2% к крит. урону, +1 урон посохом.';
      rows.push(stRow('Дерево', '+' + fmtStat(treeSum('int'))));
      const itemInt = getItemStat('int');
      if (itemInt) rows.push(stRow('Предмет', '+' + fmtStat(itemInt)));
      rows.push(stRow('Итого', fmtStat(getTotalInt()), 'st-total'));
      break;
    }
  }
  return `<div class="st-desc">${desc}</div>` + rows.join('');
}

const STAT_TITLES = {
  damage: '⚔️ Урон', attackSpeed: '⚡ Скорость атаки', critChance: '💥 Крит. шанс',
  critDamage: '💥 Крит. урон', manaRegen: '💧 Реген маны', manaPerClick: '👆 Мана за клик',
  hpRegen: '🩹 Реген HP', hpLeech: '🩸 Вампиризм',
  str: '💪 Сила', agi: '🏃 Ловкость', int: '🧠 Интеллект',
};

function initStatTips() {
  const tip = document.getElementById('statTip');
  if (!tip) return;
  document.querySelectorAll('.stat-row').forEach(row => {
    const key = row.dataset.stat;
    row.addEventListener('mouseenter', evt => {
      tip.innerHTML = buildStatTip(key);
      tip.style.display = 'block';
      moveStatTip(evt);
    });
    row.addEventListener('mousemove', moveStatTip);
    row.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
  });
}

function moveStatTip(evt) {
  const tip = document.getElementById('statTip');
  if (!tip || tip.style.display !== 'block') return;
  const pad = 16;
  const r = tip.getBoundingClientRect();
  let x = evt.clientX + pad, y = evt.clientY + pad;
  if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - pad;
  if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - pad;
  tip.style.left = `${Math.max(4, x)}px`;
  tip.style.top = `${Math.max(4, y)}px`;
}
