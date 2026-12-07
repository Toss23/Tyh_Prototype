// ===== Предметы: генерация статов, дроп, экипировка, апгрейд, продажа =====
// ===== Предметы =====
function itemStats(item) {
  const mult = 1 + (item.level - 1) * 0.1;
  const out = {};
  for (const k in item.baseStats) out[k] = item.baseStats[k] * mult;
  return out;
}

// Оружие и экипировка — общий помощник названия/пула статов
function typeInfo(type) { return WEAPONS[type] || GEAR_TYPES[type]; }
function statPoolFor(type) { return WEAPON_STAT_POOL[type] || GEAR_TYPES[type].pool; }

// Все экипированные предметы: оружие + слоты (кольца, доспех, шлем, перчатки)
function equippedItems() {
  const out = [];
  const find = id => id ? state.inventory.find(i => i.id === id) : null;
  const w = find(state.equipped);
  if (w) out.push(w);
  for (const s of GEAR_SLOTS) { const it = find(state.slots[s]); if (it) out.push(it); }
  return out;
}

// Статы суммируются по всем экипированным предметам
function getItemStats() {
  const out = {};
  for (const item of equippedItems()) {
    const st = itemStats(item);
    for (const k in st) out[k] = (out[k] || 0) + st[k];
  }
  return out;
}
function getItemStat(key) { return getItemStats()[key] || 0; }

function rollStat(statKey, mult) {
  const [min, max] = STAT_RANGES[statKey];
  return (min + Math.random() * (max - min)) * mult;
}

// Тир стата: T1 (лучший) .. T10 (худший), веса зависят от редкости предмета
function rollTier(rarityKey) {
  const w = TIER_WEIGHTS[rarityKey];
  const total = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let t = 1; t <= 10; t++) {
    r -= w[t];
    if (r <= 0) return t;
  }
  return 10;
}

function rollStatWithTier(statKey, rarityKey) {
  const tier = rollTier(rarityKey);
  return { tier, value: rollStat(statKey, TIER_MULT[tier]) };
}

// Кестон-стат (Владение): при дропе 1% на легендарном и 5% на артефакте;
// на реролле артефакта — 1% шанс поймать. Пойманное фиксируется навсегда
// (какой именно кестон — детерминированно по id предмета).
const KEYSTONE_CHANCE_DROP = { legendary: 0.01, artifact: 0.05 };
const KEYSTONE_CHANCE_REROLL = 0.01;
const TREE_KEYSTONES = TREE.filter(n => n.type === 'keystone');

function getItemKeystone(item) {
  if (!item || !item.keystone || !TREE_KEYSTONES.length) return null;
  return TREE_KEYSTONES[((item.id % TREE_KEYSTONES.length) + TREE_KEYSTONES.length) % TREE_KEYSTONES.length];
}

function getEquippedKeystone() {
  if (!state.equipped) return null;
  return getItemKeystone(state.inventory.find(i => i.id === state.equipped));
}

// Уровень дропа: база = уровень манекена, бонусные уровни с резко убывающим
// шансом (+1 — 30%, +2 — 12%, +3 — ~5%); не выше капа уровня редкости.
function rollDropLevel() {
  let lvl = Math.min(TUNING.dummyMaxLevel, state.dummy.level);
  let chance = 0.3;
  while (chance > 0.02 && Math.random() < chance) { lvl++; chance *= 0.4; }
  return lvl;
}

function createWeaponItem(weaponType, rarityKey) {
  const rarity = RARITY_TIERS[rarityKey];
  const pool = [...statPoolFor(weaponType)];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, rarity.statCount);
  const stats = {};
  const statTiers = {};
  chosen.forEach(k => {
    const rolled = rollStatWithTier(k, rarityKey);
    stats[k] = rolled.value;
    statTiers[k] = rolled.tier;
  });
  const item = { id: state.nextItemId++, type: weaponType, rarity: rarityKey, level: Math.min(rollDropLevel(), rarity.levelCap), baseStats: stats, statTiers };
  // Владение — только на оружии; удача даёт +0.5% относительного шанса за очко
  const ksChance = WEAPONS[weaponType] ? (KEYSTONE_CHANCE_DROP[rarityKey] || 0) * (1 + getLuck() / 200) : 0;
  if (ksChance > 0 && Math.random() < ksChance) {
    item.keystone = true;
    const ks = getItemKeystone(item);
    log(`✨ Владение «${ks.emoji} ${ks.name}»!`, 'loot');
  }
  return item;
}

function upgradeCost(item) { return Math.round(50 * Math.pow(item.level, 1.5) * RARITY_TIERS[item.rarity].tier); }
// Реролл: база редкости × уровень^0.6 (обычный 1 ур = 50, 10 ур = 200), округление до 10/100
function rerollCost(item) {
  const raw = RARITY_TIERS[item.rarity].rerollBase * Math.pow(item.level, 0.6);
  const step = raw < 1000 ? 10 : 100;
  return Math.round(raw / step) * step;
}
// Цена продажи поднята на 50% для всех редкостей
function sellValue(item) { return 15 * item.level * RARITY_TIERS[item.rarity].tier; }
function itemLevelCap(item) { return RARITY_TIERS[item.rarity].levelCap; }

// Стоимость покупки N уровней подряд (с учётом лимита уровня)
function bulkUpgradeCost(item, times) {
  const cap = itemLevelCap(item);
  let cost = 0, bought = 0;
  for (let i = 0; i < times && item.level + bought < cap; i++) {
    cost += upgradeCost({ ...item, level: item.level + bought });
    bought++;
  }
  return { cost, bought };
}

// Пакетная прокачка: покупает максимум из N уровней в рамках золота и лимита
function upgradeItemBulk(id, times) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  const { cost, bought } = bulkUpgradeCost(item, times);
  if (bought === 0 || state.gold < cost) return;
  state.gold -= cost;
  item.level += bought;
  log(`⬆️ ${typeInfo(item.type).name} → Ур.${item.level} (+${bought})`, 'level');
  renderInventory();
  renderSkills();
  updateUI();
}

function equipItem(id) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  if (GEAR_TYPES[item.type]) {
    // Экипировка в слот: кольца — ring1/ring2, остальное — по типу
    if (GEAR_SLOTS.some(s => state.slots[s] === id)) {
      for (const s of GEAR_SLOTS) if (state.slots[s] === id) state.slots[s] = null;
      log(`⚙️ Снято: ${typeInfo(item.type).name}`, 'info');
    } else {
      let slot = item.type;
      if (item.type === 'ring') slot = !state.slots.ring1 ? 'ring1' : (!state.slots.ring2 ? 'ring2' : 'ring1');
      state.slots[slot] = id;
      log(`⚙️ Экипировано: ${typeInfo(item.type).name}${item.type === 'ring' ? ` (слот ${slot === 'ring1' ? 1 : 2})` : ''}`, 'info');
    }
  } else if (state.equipped === id) {
    state.equipped = null;
    log('⚙️ Снято', 'info');
  } else {
    state.equipped = id;
    if (state.weapon !== item.type) initWeapon(item.type);
    log(`⚙️ Экипировано: ${typeInfo(item.type).name}`, 'info');
  }
  // Кестон-эффекты предмета применяются через пересчёт статов
  recalcStats();
  clampHp();
  renderAll();
}

function upgradeItem(id) {
  upgradeItemBulk(id, 1);
}

function rerollItem(id) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  const cost = rerollCost(item);
  if (state.gold < cost) return;
  state.gold -= cost;
  const pool = [...statPoolFor(item.type)];
  const rarity = RARITY_TIERS[item.rarity];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, rarity.statCount);
  const newStats = {};
  const newTiers = {};
  chosen.forEach(k => {
    const rolled = rollStatWithTier(k, item.rarity);
    newStats[k] = rolled.value;
    newTiers[k] = rolled.tier;
  });
  item.baseStats = newStats;
  item.statTiers = newTiers;
  // Владение с реролла: только артефакт, шанс 1%; пойманное фиксируется
  if (WEAPONS[item.type] && item.rarity === 'artifact' && !item.keystone && Math.random() < KEYSTONE_CHANCE_REROLL) {
    item.keystone = true;
    const ks = getItemKeystone(item);
    log(`✨ Реролл поймал Владение «${ks.emoji} ${ks.name}»!`, 'loot');
  }
  log(`🎲 Перероллено: ${typeInfo(item.type).name} (−${fmt(cost)}💰)`, 'skill');
  renderInventory();
  renderSkills();
  updateUI();
}

function sellItem(id) {
  const idx = state.inventory.findIndex(i => i.id === id);
  if (idx < 0) return;
  const item = state.inventory[idx];
  const gold = sellValue(item);
  state.gold += gold;
  const wasEquipped = state.equipped === id || GEAR_SLOTS.some(s => state.slots[s] === id);
  if (state.equipped === id) state.equipped = null;
  for (const s of GEAR_SLOTS) if (state.slots[s] === id) state.slots[s] = null;
  if (wasEquipped) { recalcStats(); clampHp(); }
  state.inventory.splice(idx, 1);
  log(`💰 Продано: +${gold}💰`, 'loot');
  renderInventory();
  renderSkills();
  renderTree(); // дерево показывает владение предмета — после продажи надо обновить
  updateUI();
}

function clampHp() {
  const max = getMaxHp();
  if (state.player.hp > max) state.player.hp = max;
}
