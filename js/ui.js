// ===== UI: панели героя, навыки, инвентарь, лог, цифры урона =====
// ===== Рендер =====
function renderAll() {
  renderWeaponList();
  renderSkills();
  renderInventory();
  renderTree();
  updateUI();
}

function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }

function updateInventoryButtons() {
  document.querySelectorAll('.inv-item').forEach(el => {
    const id = parseInt(el.dataset.id);
    const item = state.inventory.find(i => i.id === id);
    if (!item) return;
    const upBtn = el.querySelector('[data-action="upgrade"]');
    const reBtn = el.querySelector('[data-action="reroll"]');
    if (upBtn) upBtn.disabled = state.gold < upgradeCost(item);
    if (reBtn) reBtn.disabled = state.gold < rerollCost(item);
  });
}

function updateUI() {
  const p = state.player, d = state.dummy;
  document.getElementById('level').textContent = p.level;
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
  document.getElementById('statStr').textContent = p.str;
  document.getElementById('statAgi').textContent = p.agi;
  document.getElementById('statInt').textContent = p.int;
  document.getElementById('clickBuff').textContent = '+' + Math.round(p.clickBuff * 100) + '%';
  document.getElementById('clickBuffFill').style.width = (p.clickBuff / TUNING.clickBuffMax * 100) + '%';
  document.getElementById('dummyLevel').textContent = d.level;
  const regenEl = document.getElementById('dummyRegen');
  if (regenEl) {
    const r = dummyRegen();
    regenEl.textContent = r > 0 ? `🩹 реген ${fmt(r)}/с` : '';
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

  const eqEl = document.getElementById('equippedInfo');
  if (eqEl) {
    if (state.equipped) {
      const it = state.inventory.find(i => i.id === state.equipped);
      if (it) {
        const r = RARITY_TIERS[it.rarity];
        eqEl.innerHTML = `Экипировано: <span style="color:${r.color};font-weight:600">${r.emoji} ${WEAPONS[it.type].name} Ур.${it.level}</span>`;
        return;
      }
    }
    eqEl.innerHTML = `<span style="color:var(--text-dim)">Экипировано: базовое</span>`;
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
        <div class="skill-meta"><span class="skill-damage">${dmg}⚔️</span><span class="skill-cost">${cost}💧</span></div>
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

function renderWeaponList() {
  const container = document.getElementById('weaponList');
  container.innerHTML = '';
  Object.entries(WEAPONS).forEach(([id, w]) => {
    const btn = document.createElement('button');
    btn.className = 'weapon-btn' + (id === state.weapon ? ' active' : '');
    btn.innerHTML = `${w.emoji} ${w.name}`;
    btn.addEventListener('click', () => switchWeapon(id));
    container.appendChild(btn);
  });
}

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
  };
  return map[key] || key;
}

function renderInventory() {
  const container = document.getElementById('inventory');
  if (state.inventory.length === 0) {
    container.innerHTML = '<em>Пусто</em>';
    return;
  }

  const sorted = [...state.inventory].sort((a, b) => {
    const aEq = state.equipped === a.id ? 1 : 0;
    const bEq = state.equipped === b.id ? 1 : 0;
    if (aEq !== bEq) return bEq - aEq;
    const tierDiff = RARITY_TIERS[b.rarity].tier - RARITY_TIERS[a.rarity].tier;
    if (tierDiff !== 0) return tierDiff;
    return b.level - a.level;
  });

  container.innerHTML = sorted.map(item => {
    const r = RARITY_TIERS[item.rarity];
    const w = WEAPONS[item.type];
    const isEq = state.equipped === item.id;
    const stats = itemStats(item);
    const statsHtml = Object.entries(stats).map(([k, v]) =>
      `<span title="${statTitle(k, v)}">${formatStatValue(k, v)}</span>`
    ).join(' ');
    const uc = upgradeCost(item);
    const rc = rerollCost(item);
    const sv = sellValue(item);
    return `
      <div class="inv-item ${isEq ? 'equipped' : ''}" style="--rarity-color:${r.color}" data-id="${item.id}">
        <div class="inv-header">
          <span class="inv-emoji">${r.emoji}${w.emoji}</span>
          <span class="inv-name">${w.name}</span>
          <span class="inv-level">Ур.${item.level}${isEq ? ' ✓' : ''}</span>
        </div>
        <div class="inv-stats">${statsHtml}</div>
        <div class="inv-actions">
          <button data-action="equip" class="${isEq ? 'active' : ''}">${isEq ? '✓' : 'Экип.'}</button>
          <button data-action="upgrade" ${state.gold < uc ? 'disabled' : ''}>⬆️${uc}</button>
          <button data-action="reroll" ${state.gold < rc ? 'disabled' : ''}>🎲${rc}</button>
          <button data-action="sell" class="sell">💰${sv}</button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.inv-item').forEach(el => {
    const id = parseInt(el.dataset.id);
    el.querySelectorAll('[data-action]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const action = btn.dataset.action;
        if (action === 'equip') equipItem(id);
        else if (action === 'upgrade') upgradeItem(id);
        else if (action === 'reroll') rerollItem(id);
        else if (action === 'sell') sellItem(id);
      });
    });
  });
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
      if (p.bonuses.dmgMult) rows.push(stRow('Бонус урона (дерево)', '+' + Math.round(p.bonuses.dmgMult * 100) + '%'));
      rows.push(stRow('Итого', fmtStat(getDamage()), 'st-total'));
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
