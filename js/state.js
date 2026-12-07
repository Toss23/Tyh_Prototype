// ===== Состояние игры: игрок, создание, сброс, сохранение/загрузка =====
// ===== Состояние =====
const state = {
  player: null, weapon: 'sword', equipped: null, skills: [], dummy: null, dummyLevel: 1,
  dead: false, meditating: false, meditationStartTime: 0, meditationEndTime: 0,
  attackTimer: 0, dummyAttackTimer: 0, lastTickTime: 0,
  inventory: [], gold: 0, nodeRanks: {},
  slots: { ring1: null, ring2: null, armor: null, helmet: null, gloves: null },
  nextItemId: 1, maxUnlockedDummyLevel: 1,
  autosell: { enabled: false, rarity: 'common' },
  treeZoom: 1,
  treePanX: 0,
  treePanY: 0,
};

function newPlayer() {
  return {
    level: 1, xp: 0, xpNeeded: TUNING.xpBase,
    hp: 100, baseMaxHp: 100,
    mana: 0, baseMaxMana: 100,
    baseManaRegen: 0, manaPerClick: 5,
    baseDamage: 0, baseAttackSpeed: 1,
    baseCritChance: 0.05, baseCritDamage: 1.5,
    clickBuff: 0, str: 0, agi: 0, int: 0, statPoints: 0,
    bonuses: { flatDamage: 0, flatMaxHp: 0, critChance: 0, critDamage: 0, attackSpeed: 0, manaRegen: 0, maxMana: 0, attackCostReducePct: 0, dmgMult: 0, speedMult: 0, hpMult: 0, hpRegen: 0, hpLeech: 0 },
  };
}

function newDummy(level) {
  // Первый манекен — 1 000 000 HP; дальше HP растёт экспоненциально (×3 за уровень)
  const hp = TUNING.dummyHp * Math.pow(TUNING.dummyHpGrowth, level - 1);
  return { level, hp, maxHp: hp, damage: 0 };
}

// Угроза манекена: % от макс. HP игрока в секунду.
// Манекен 1 — безопасный старт; дальше растёт с уровнем (защита/вампир/щит решают, выжишь ли).
function dummyDamage() {
  const lvl = state.dummy.level;
  if (lvl <= 1) return 0;
  return Math.round(getMaxHp() * (0.005 + 0.005 * (lvl - 1)));
}

// Сопротивление стихий (огонь/холод/молния) манекена: растёт с уровнем,
// кап 60%. Физический урон игнорируется. Пробитие с предметов режет резист.
function dummyResistances(level) {
  const lvl = level !== undefined ? level : (state.dummy ? state.dummy.level : 1);
  return Math.min(0.6, 0.06 * (lvl - 1));
}

// Реген манекена: с 3-го уровня — стена игрока. Чуть выше его DPS на момент
// открытия манекена, поэтому «сразу» не пробивается; после прокачки — ломается.
function dummyRegen() {
  const lvl = state.dummy.level;
  if (lvl < TUNING.dummyRegenFrom) return 0;
  return Math.round(TUNING.dummyRegenBase * Math.pow(TUNING.dummyRegenGrowth, lvl - TUNING.dummyRegenFrom));
}

function initWeapon(weaponId) {
  state.weapon = weaponId;
  const w = WEAPONS[weaponId];
  const p = state.player;
  p.baseManaRegen = w.manaRegen;
  p.baseDamage = w.damage;
  p.baseAttackSpeed = w.attackSpeed;
  p.baseMaxMana = w.maxMana;
  p.mana = Math.min(p.mana, getMaxMana());
  state.skills = w.skills.map(s => ({ ...s, enabled: true, cooldownRemaining: 0 }));
}

function resetGame() {
  state.player = newPlayer();
  state.dummyLevel = 1;
  state.dummy = newDummy(1);
  state.dead = false;
  state.meditating = false;
  state.attackTimer = 0;
  state.dummyAttackTimer = 0;
  state.gold = 0;
  state.inventory = [];
  state.equipped = null;
  state.slots = { ring1: null, ring2: null, armor: null, helmet: null, gloves: null };
  state.nodeRanks = { start: 1 };
  state.nextItemId = 1;
  state.maxUnlockedDummyLevel = 1;
  initWeapon('sword');
  renderAll();
  saveState();
}


// ===== Сохранение =====
const STORAGE_KEY = 'tyh_save_v1';

function saveState() {
  try {
    const data = {
      player: state.player,
      weapon: state.weapon,
      equipped: state.equipped,
      slots: state.slots,
      skills: state.skills.map(s => ({ id: s.id, enabled: s.enabled })),
      dummyLevel: state.dummyLevel,
      dummy: { level: state.dummy.level, hp: state.dummy.hp, maxHp: state.dummy.maxHp, damage: state.dummy.damage },
      dead: state.dead,
      inventory: state.inventory,
      gold: state.gold,
      nodeRanks: state.nodeRanks,
      nextItemId: state.nextItemId,
      maxUnlockedDummyLevel: state.maxUnlockedDummyLevel,
      autosell: state.autosell,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) { console.warn('saveState failed', e); }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.player) return false;
    const def = newPlayer();
    state.player = { ...def, ...data.player, bonuses: { ...def.bonuses, ...(data.player.bonuses || {}) } };
    state.weapon = data.weapon || 'sword';
    const w = WEAPONS[state.weapon];
    const savedEnabled = (data.skills || []).reduce((m, s) => { m[s.id] = s.enabled; return m; }, {});
    state.skills = w.skills.map(s => ({ ...s, enabled: savedEnabled[s.id] !== undefined ? savedEnabled[s.id] : true, cooldownRemaining: 0 }));
    state.dummyLevel = data.dummyLevel || 1;
    state.dummy = data.dummy || newDummy(state.dummyLevel);
    state.dead = !!data.dead;
    state.inventory = data.inventory || [];
    // Слоты экипировки (кольца/доспех/шлем/перчатки); старых сейвы их не имели
    state.slots = { ring1: null, ring2: null, armor: null, helmet: null, gloves: null, ...(data.slots || {}) };
    // Инвентарь ограничен сеткой 4x5 — лишнее продаётся
    if (state.inventory.length > TUNING.maxInventory) {
      const extra = state.inventory.slice(TUNING.maxInventory);
      state.inventory = state.inventory.slice(0, TUNING.maxInventory);
      let refund = 0;
      for (const it of extra) {
        refund += 10 * it.level * RARITY_TIERS[it.rarity].tier;
        if (state.equipped === it.id) state.equipped = null;
        for (const s of GEAR_SLOTS) if (state.slots[s] === it.id) state.slots[s] = null;
      }
      if (refund) state.gold = (state.gold || 0) + refund;
    }
    state.equipped = data.equipped || null;
    if (state.equipped && !state.inventory.find(i => i.id === state.equipped)) state.equipped = null;
    for (const s of GEAR_SLOTS) {
      if (state.slots[s] && !state.inventory.find(i => i.id === state.slots[s])) state.slots[s] = null;
    }
    // Миграция: старые предметы без тиров получают случайные тиры (значения не меняются)
    for (const it of state.inventory) {
      if (!it.statTiers) {
        it.statTiers = {};
        for (const k in it.baseStats) it.statTiers[k] = rollTier(it.rarity);
      }
    }
    state.gold = data.gold || 0;
    const savedRanks = data.nodeRanks || { start: 1 };
    state.nodeRanks = { start: 1 };
    for (const id in savedRanks) {
      const node = TREE.find(n => n.id === id);
      if (node && savedRanks[id] > 0) state.nodeRanks[id] = Math.min(savedRanks[id], node.maxRank);
    }
    recalcStats();
    state.nextItemId = data.nextItemId || 1;
    state.maxUnlockedDummyLevel = data.maxUnlockedDummyLevel || 1;
    state.autosell = data.autosell || { enabled: false, rarity: 'common' };
    state.meditating = false;
    state.attackTimer = 0;
    state.dummyAttackTimer = 0;
    state.lastTickTime = 0;
    if (state.dead || state.player.hp <= 0) {
      state.dead = false;
      state.player.hp = getMaxHp();
    }
    return true;
  } catch (e) { console.warn('loadState failed', e); return false; }
}
