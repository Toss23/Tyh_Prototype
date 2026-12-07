// ===== Статы: геттеры производных значений, эффекты нод, пересчёт =====
// ===== Статы =====
function getTotalStr() { return state.player.str + getItemStat('str'); }
function getTotalAgi() { return state.player.agi + getItemStat('agi'); }
function getTotalInt() { return state.player.int + getItemStat('int'); }

// Урон по элементам (до множителей скиллов и clickBuff).
// Физический: база оружия + флат + основная характеристика + дерево + m_K1;
// стихии: флат × (1 + % элемента) × резист манекена (с учётом пробития).
function getElementDamage() {
  const p = state.player;
  let phys = p.baseDamage + p.bonuses.flatDamage + getItemStat('damage');
  if (state.weapon === 'sword' || state.weapon === 'spear') phys += getTotalStr();
  if (state.weapon === 'spear' || state.weapon === 'bow') phys += getTotalAgi();
  if (state.weapon === 'staff') phys += getTotalInt();
  // Арканический перепол (m_K1): 500% макс. маны включены в сам урон,
  // поэтому их масштабируют процентный урон и множители скиллов
  if (hasKeystone('m_K1') && p.mana > 0) phys += getMaxMana() * 5;
  phys *= 1 + getItemStat('physPct');
  const res = dummyResistances();
  const eff = r => Math.max(0, 1 - Math.max(0, r - getItemStat('resPen')));
  return {
    phys,
    fire: getItemStat('fireDmg') * (1 + getItemStat('firePct')) * eff(res),
    cold: getItemStat('coldDmg') * (1 + getItemStat('coldPct')) * eff(res),
    lightning: getItemStat('lightningDmg') * (1 + getItemStat('lightningPct')) * eff(res),
  };
}

function getDamage() {
  const p = state.player;
  const e = getElementDamage();
  return (e.phys + e.fire + e.cold + e.lightning) * (1 + p.bonuses.dmgMult);
}

// Броня: плоское значение с предметов; снижение урона манекена с затуханием
// armor/(armor+K), K растёт с уровнем манекена (его урон тоже растёт); кап 70%
function getArmor() { return getItemStat('armor'); }
function getArmorMitigation() {
  const a = getArmor();
  if (a <= 0) return 0;
  const k = 150 + 75 * ((state.dummy ? state.dummy.level : 1) - 1);
  return Math.min(0.7, a / (a + k));
}

// Удача: повышает веса редких редкостей дропа и чуть-чуть шанс Владения
function getLuck() { return getItemStat('luck'); }
function getAttackSpeed() {
  const p = state.player;
  const base = p.baseAttackSpeed + getTotalAgi() * 0.02 + p.bonuses.attackSpeed + getItemStat('attackSpeed');
  return base * (1 + p.bonuses.speedMult);
}
function getRawCritChance() { return state.player.baseCritChance + state.player.bonuses.critChance + getItemStat('critChance'); }
function getCritChance() { return hasKeystone('r_K2') ? 0 : getRawCritChance(); }
function getCritDamage() {
  let d = state.player.baseCritDamage + getTotalInt() * 0.02 + state.player.bonuses.critDamage + getItemStat('critDamage');
  // Ритм ассасина: весь шанс крита уходит в крит. урон ×10 (0.05 → +0.5)
  if (hasKeystone('r_K2')) d += getRawCritChance() * 10;
  return d;
}
function getMaxHp() {
  const p = state.player;
  const base = p.baseMaxHp + getTotalStr() * 10 + p.bonuses.flatMaxHp + getItemStat('flatMaxHp');
  return Math.round(base * (1 + p.bonuses.hpMult));
}
function hasKeystone(id) {
  if ((state.nodeRanks[id] || 0) >= 1) return true;
  const ks = getEquippedKeystone();
  return !!ks && ks.id === id;
}
function getMaxMana() {
  if (hasKeystone('w_K1')) return 0; // Кровавый контракт: мана мертва, всё платим здоровьем
  let m = state.player.baseMaxMana + state.player.bonuses.maxMana;
  // Сердце чародея: макс. мана −30%
  if (hasKeystone('m_x1')) m = Math.round(m * 0.7);
  return m;
}
function getManaRegen() { return state.player.baseManaRegen + state.player.bonuses.manaRegen + getItemStat('manaRegen'); }
function getHpRegen() { return state.player.bonuses.hpRegen + getItemStat('hpRegen'); }
function getHpLeech() { return state.player.bonuses.hpLeech + getItemStat('hpLeech'); }
function getSkillCost(skill) {
  if (skill.isBasic) {
    const reduce = Math.min(0.9, (state.player.bonuses.attackCostReducePct || 0) + getItemStat('attackCostReducePct'));
    return Math.max(1, skill.manaCost * (1 - reduce));
  }
  return skill.manaCost;
}


function applyEffect(eff) {
  const p = state.player;
  if (eff.str) p.str += eff.str;
  if (eff.agi) p.agi += eff.agi;
  if (eff.int) p.int += eff.int;
  if (eff.flatDamage) p.bonuses.flatDamage += eff.flatDamage;
  if (eff.flatMaxHp) p.bonuses.flatMaxHp += eff.flatMaxHp;
  if (eff.critChance) p.bonuses.critChance += eff.critChance;
  if (eff.critDamage) p.bonuses.critDamage += eff.critDamage;
  if (eff.attackSpeed) p.bonuses.attackSpeed += eff.attackSpeed;
  if (eff.manaRegen) p.bonuses.manaRegen += eff.manaRegen;
  if (eff.maxMana) p.bonuses.maxMana += eff.maxMana;
  if (eff.attackCostReducePct) p.bonuses.attackCostReducePct += eff.attackCostReducePct;
  if (eff.hpRegen) p.bonuses.hpRegen += eff.hpRegen;
  if (eff.hpLeech) p.bonuses.hpLeech += eff.hpLeech;
  if (eff.dmgMult) p.bonuses.dmgMult += eff.dmgMult;
  if (eff.speedMult) p.bonuses.speedMult += eff.speedMult;
  if (eff.hpMult) p.bonuses.hpMult += eff.hpMult;
}


// ===== Пересчёт статов из прокачанных нодов =====
function recalcStats() {
  const p = state.player;
  const def = newPlayer();
  p.str = def.str; p.agi = def.agi; p.int = def.int;
  p.bonuses = { ...def.bonuses };
  for (const id in state.nodeRanks) {
    const node = TREE.find(n => n.id === id);
    if (!node) continue;
    for (let r = 0; r < state.nodeRanks[id]; r++) applyEffect(node.effect || {});
  }
  // Кестон-стат с экипированного предмета (статические эффекты кестона)
  const ks = getEquippedKeystone();
  if (ks) applyEffect(ks.effect || {});
}
