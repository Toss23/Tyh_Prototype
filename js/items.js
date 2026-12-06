// ===== Предметы: генерация статов, дроп, экипировка, апгрейд, продажа =====
// ===== Предметы =====
function itemStats(item) {
  const mult = 1 + (item.level - 1) * 0.1;
  const out = {};
  for (const k in item.baseStats) out[k] = item.baseStats[k] * mult;
  return out;
}

function getItemStats() {
  if (!state.equipped) return {};
  const item = state.inventory.find(i => i.id === state.equipped);
  if (!item) return {};
  return itemStats(item);
}
function getItemStat(key) { return getItemStats()[key] || 0; }

function rollStat(statKey, mult) {
  const [min, max] = STAT_RANGES[statKey];
  return (min + Math.random() * (max - min)) * mult;
}

function createWeaponItem(weaponType, rarityKey) {
  const rarity = RARITY_TIERS[rarityKey];
  const pool = [...WEAPON_STAT_POOL[weaponType]];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, rarity.statCount);
  const stats = {};
  chosen.forEach(k => stats[k] = rollStat(k, rarity.mult));
  return { id: state.nextItemId++, type: weaponType, rarity: rarityKey, level: 1, baseStats: stats };
}

function upgradeCost(item) { return Math.round(50 * Math.pow(item.level, 1.5) * RARITY_TIERS[item.rarity].tier); }
// Реролл дорожает с каждым использованием: 30 × уровень × тир × (1 + число рероллов)
function rerollCost(item) { return 30 * item.level * RARITY_TIERS[item.rarity].tier * (1 + (item.rerolls || 0)); }
function sellValue(item) { return 10 * item.level * RARITY_TIERS[item.rarity].tier; }

function equipItem(id) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  if (state.equipped === id) {
    state.equipped = null;
    log('⚙️ Снято', 'info');
  } else {
    state.equipped = id;
    if (state.weapon !== item.type) initWeapon(item.type);
    log(`⚙️ Экипировано: ${WEAPONS[item.type].name}`, 'info');
  }
  clampHp();
  renderAll();
}

function upgradeItem(id) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  const cost = upgradeCost(item);
  if (state.gold < cost) return;
  state.gold -= cost;
  item.level++;
  log(`⬆️ ${WEAPONS[item.type].name} → Ур.${item.level}`, 'level');
  renderInventory();
  renderSkills();
  updateUI();
}

function rerollItem(id) {
  const item = state.inventory.find(i => i.id === id);
  if (!item) return;
  const cost = rerollCost(item);
  if (state.gold < cost) return;
  state.gold -= cost;
  const pool = [...WEAPON_STAT_POOL[item.type]];
  const rarity = RARITY_TIERS[item.rarity];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const chosen = pool.slice(0, rarity.statCount);
  const newStats = {};
  chosen.forEach(k => newStats[k] = rollStat(k, rarity.mult));
  item.baseStats = newStats;
  item.rerolls = (item.rerolls || 0) + 1;
  log(`🎲 Перероллено: ${WEAPONS[item.type].name} (след. реролл: ${fmt(rerollCost(item))}💰)`, 'skill');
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
  if (state.equipped === id) { state.equipped = null; clampHp(); }
  state.inventory.splice(idx, 1);
  log(`💰 Продано: +${gold}💰`, 'loot');
  renderInventory();
  renderSkills();
  updateUI();
}

function clampHp() {
  const max = getMaxHp();
  if (state.player.hp > max) state.player.hp = max;
}
