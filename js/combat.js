// ===== Бой: тик, урон, лут, смерть, действия игрока =====
// ===== Тик =====
function tick(now) {
  const dt = state.lastTickTime ? (now - state.lastTickTime) / 1000 : 0;
  state.lastTickTime = now;
  if (!state._lastSave || now - state._lastSave > 2000) {
    state._lastSave = now;
    if (state.player) saveState();
  }

  if (state.meditating) {
    const total = state.meditationEndTime - state.meditationStartTime;
    const ratio = Math.min(1, (now - state.meditationStartTime) / total);
    state.player.hp = Math.round(getMaxHp() * ratio);
    if (now >= state.meditationEndTime) {
      state.meditating = false;
      state.dead = false;
      state.player.hp = getMaxHp();
      state.dummy = newDummy(state.dummyLevel);
      state.attackTimer = 0;
      state.dummyAttackTimer = 0;
      log('✨ Герой очнулся после медитации', 'info');
    }
    updateUI();
    requestAnimationFrame(tick);
    return;
  }

  if (state.dead) { requestAnimationFrame(tick); return; }

  const p = state.player;
  const d = state.dummy;
  p.mana = Math.min(getMaxMana(), p.mana + getManaRegen() * dt);
  const hpRegen = getHpRegen();
  if (hasKeystone('w_x1')) {
    // Кровавые весы: выше 50% HP реген вытягивает здоровье до 50%, ниже — ×2
    const half = getMaxHp() * 0.5;
    if (p.hp > half) p.hp = Math.max(half, p.hp - hpRegen * dt);
    else p.hp = Math.min(getMaxHp(), p.hp + hpRegen * 2 * dt);
  } else if (hpRegen > 0) p.hp = Math.min(getMaxHp(), p.hp + hpRegen * dt);

  const dRegen = dummyRegen();
  if (dRegen > 0 && d.hp > 0) d.hp = Math.min(d.maxHp, d.hp + dRegen * dt);

  state.attackTimer -= dt;
  if (state.attackTimer <= 0) {
    state.attackTimer = 1 / getAttackSpeed();
    const basic = state.skills[0];
    if (basic) {
      if (hasKeystone('w_K1')) {
        // Кровавый контракт: атака стоит 30% стоимости HP; срабатывает, только если после оплаты останется ≥1 HP
        const hpCost = Math.max(1, Math.round(getSkillCost(basic) * 0.3));
        if (p.hp - hpCost >= 1) { p.hp -= hpCost; dealDamage(basic.multiplier, null); }
      } else {
        const cost = getSkillCost(basic);
        if (p.mana >= cost) { p.mana -= cost; dealDamage(basic.multiplier, null); }
      }
    }
  }

  for (let i = 1; i < state.skills.length; i++) {
    const s = state.skills[i];
    s.cooldownRemaining = Math.max(0, s.cooldownRemaining - dt);
    if (!s.enabled || s.cooldownRemaining > 0) continue;
    if (hasKeystone('w_K1')) {
      const hpCost = Math.max(1, Math.round(s.manaCost * 0.3));
      if (p.hp - hpCost >= 1) { p.hp -= hpCost; s.cooldownRemaining = s.cooldown; dealDamage(s.multiplier, s); }
    } else if (p.mana >= s.manaCost) {
      p.mana -= s.manaCost;
      s.cooldownRemaining = s.cooldown;
      dealDamage(s.multiplier, s);
    }
  }

  const dDmg = dummyDamage();
  if (dDmg > 0 && d.hp > 0) {
    state.dummyAttackTimer -= dt;
    if (state.dummyAttackTimer <= 0) {
      state.dummyAttackTimer = 1;
      let dmgTaken = dDmg;
      // Кристальный щит (m_K2): мана поглощает половину входящего урона
      if (hasKeystone('m_K2') && p.mana > 0) {
        const absorbed = Math.min(p.mana, Math.round(dDmg * 0.5));
        p.mana -= absorbed;
        dmgTaken -= absorbed;
        if (absorbed > 0) log(`🔮 Мана щита: поглощено ${absorbed} урона`, 'info');
      }
      // Броня: процентное снижение урона с затуханием (до 70%)
      const mit = getArmorMitigation();
      if (mit > 0) dmgTaken = Math.max(1, Math.round(dmgTaken * (1 - mit)));
      p.hp -= dmgTaken;
      log(`Манекен бьёт: -${dmgTaken} HP`, 'dmg-in');
      if (p.hp <= 0) { onDeath(); requestAnimationFrame(tick); return; }
    }
  }

  updateUI();
  requestAnimationFrame(tick);
}

// ===== Урон =====
function dealDamage(multiplier, skill, isEcho) {
  const p = state.player, d = state.dummy;
  let dmg = getDamage() * multiplier * (1 + p.clickBuff);
  // Ярость раненого (w_K2): чем меньше HP, тем сильнее удар — до +100% на 1 HP
  if (hasKeystone('w_K2')) dmg *= 1 + (1 - p.hp / Math.max(1, getMaxHp()));
  // Эскалация (r_x1): каждый удар +10% урона, сброс при крите
  if (hasKeystone('r_x1')) dmg *= 1 + (state.escStacks || 0) * 0.1;
  let isCrit;
  if (hasKeystone('r_K2')) {
    // Ритм ассасина: каждый 3-й удар — гарантированный крит (шанс уже ушёл в крит. урон)
    state.hitCounter = (state.hitCounter || 0) + 1;
    isCrit = state.hitCounter % 3 === 0;
  } else {
    isCrit = Math.random() < getCritChance();
  }
  if (hasKeystone('r_x1')) state.escStacks = isCrit ? 0 : (state.escStacks || 0) + 1;
  if (isCrit) dmg *= getCritDamage();
  // Арканический перепол (m_K1): сливаем 20% текущей маны; сам доп. урон
  // уже включён в getDamage() и масштабируется % уроном
  if (hasKeystone('m_K1') && p.mana > 0) {
    p.mana -= p.mana * 0.2;
  }
  d.hp = Math.max(0, d.hp - dmg);
  const leech = getHpLeech();
  if (leech > 0) p.hp = Math.min(getMaxHp(), p.hp + dmg * leech);
  // Сердце чародея (m_x1): вампиризм восстанавливает и ману
  if (leech > 0 && hasKeystone('m_x1')) p.mana = Math.min(getMaxMana(), p.mana + dmg * leech);
  p.clickBuff = Math.max(0, p.clickBuff - TUNING.clickBuffDecayPerHit);
  p.xp += dmg;
  state.gold += Math.max(1, Math.round(dmg * TUNING.goldPerDamage));
  showDamageNumber(dmg, isCrit);
  hitDummy();
  const prefix = skill ? `${skill.emoji} ${skill.name}` : '⚔️ Удар';
  log(`${prefix}: ${Math.round(dmg)}${isCrit ? ' КРИТ!' : ''}`, isCrit ? 'crit' : (skill ? 'skill' : 'hit'));
  rollLootByDamage(dmg);
  checkLevelUp();
  if (d.hp <= 0) {
    const oldLevel = d.level;
    if (oldLevel >= state.maxUnlockedDummyLevel && oldLevel < TUNING.dummyMaxLevel) {
      state.maxUnlockedDummyLevel = oldLevel + 1;
      log(`🔓 Открыт манекен ур. ${oldLevel + 1}`, 'level');
    }
    log(`💥 Манекен разрушен — новый ур. ${oldLevel}`, 'reward');
    state.dummy = newDummy(oldLevel);
  }
  // Двойной клык (r_K1): 50% шанс доп. удара на 50% урона (без цепочки эхо-эхо)
  if (!isEcho && hasKeystone('r_K1') && Math.random() < 0.5) dealDamage(multiplier * 0.5, skill, true);
}

function checkLevelUp() {
  const p = state.player;
  let leveled = false;
  while (p.xp >= p.xpNeeded && p.level < TUNING.maxLevel) {
    p.xp -= p.xpNeeded;
    p.level++;
    p.statPoints++;
    p.xpNeeded = Math.floor(TUNING.xpBase * Math.pow(p.level, TUNING.xpExponent));
    p.baseMaxHp += 10;
    p.hp = getMaxHp();
    log(`⭐ Уровень ${p.level}! +1 очко`, 'level');
    showToast(`⭐ Уровень ${p.level}! <span class="toast-dim">+1 очко</span>`, '#ffd700');
    leveled = true;
  }
  if (p.level >= TUNING.maxLevel) p.xp = Math.min(p.xp, p.xpNeeded);
  if (leveled) { renderTree(); renderSkills(); }
}

// Дроп: лут копится с суммарного урона, а не с каждого удара — скорость атаки
// и число мелких ударов не влияют на количество дропа, только общий урон.
// Квант = макс. HP манекена / 500 (на макс. манекене дроп вдвое чаще).
// Редкость выбирается весами, которые с ростом манекена смещаются к лучшим.
const DROP_WEIGHTS_L1  = { common: 70, magic: 25, mythic: 0,  legendary: 0,  artifact: 0 };
const DROP_WEIGHTS_L10 = { common: 10, magic: 25, mythic: 30, legendary: 25, artifact: 10 };
// Жёсткий Unlock по уровню манекена: мифический со 2-го, легендарный с 3-го, артефакт с 5-го.
const DROP_UNLOCK = { common: 1, magic: 1, mythic: 2, legendary: 3, artifact: 5 };

function rollRarityByDummyLevel(level) {
  const lvl = Math.min(TUNING.dummyMaxLevel, level);
  const t = (lvl - 1) / 9;
  // Удача: +1% к весам всех нерядовых редкостей за очко (обычный не растёт)
  const luckMult = 1 + getLuck() / 100;
  const keys = Object.keys(DROP_WEIGHTS_L1);
  const weights = keys.map(k => lvl < DROP_UNLOCK[k] ? 0 :
    (DROP_WEIGHTS_L1[k] + (DROP_WEIGHTS_L10[k] - DROP_WEIGHTS_L1[k]) * t) * (k === 'common' ? 1 : luckMult));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < keys.length; i++) { r -= weights[i]; if (r <= 0) return keys[i]; }
  return keys[keys.length - 1];
}

function rollLootByDamage(dmg) {
  const mult = 1 + (Math.min(TUNING.dummyMaxLevel, state.dummy.level) - 1) / 9;
  state.lootAccum = (state.lootAccum || 0) + dmg;
  const need = Math.max(1, state.dummy.maxHp / (500 * mult));
  let rolls = 0;
  while (state.lootAccum >= need && rolls < 1000) { state.lootAccum -= need; dropOneLoot(); rolls++; }
  if (rolls >= 1000) state.lootAccum = 0; // защита от ваншота с астрономическим уроном
}

function dropOneLoot() {
  const chosen = rollRarityByDummyLevel(state.dummy.level);

  // 70% оружия, 30% экипировки (кольца, доспех, шлем, перчатки)
  const weaponTypes = ['sword', 'spear', 'bow', 'staff'];
  const gearTypes = ['ring', 'armor', 'helmet', 'gloves'];
  const weaponType = Math.random() < 0.7
    ? weaponTypes[Math.floor(Math.random() * weaponTypes.length)]
    : gearTypes[Math.floor(Math.random() * gearTypes.length)];
  const item = createWeaponItem(weaponType, chosen);
  const lvlTag = `ур.${item.level}`;

  if (state.autosell.enabled) {
    const targetTier = RARITY_TIERS[state.autosell.rarity].tier;
    if (RARITY_TIERS[chosen].tier <= targetTier) {
      const goldGain = sellValue(item);
      state.gold += goldGain;
      log(`💰 Автопродажа: ${RARITY_TIERS[chosen].emoji} ${typeInfo(weaponType).name} ${lvlTag} +${goldGain}💰`, 'loot');
      return;
    }
  }

  // Инвентарь полон — новый предмет сразу продаётся
  if (state.inventory.length >= TUNING.maxInventory) {
    const goldGain = sellValue(item);
    state.gold += goldGain;
    log(`🎒 Инвентарь полон — ${RARITY_TIERS[chosen].emoji} ${typeInfo(weaponType).name} ${lvlTag} продан за ${goldGain}💰`, 'loot');
    return;
  }
  state.inventory.push(item);
  log(`${RARITY_TIERS[chosen].emoji} Дроп: ${typeInfo(weaponType).name} (${RARITY_TIERS[chosen].name}, ${lvlTag})`, 'loot');
  showToast(`${RARITY_TIERS[chosen].emoji} ${typeInfo(weaponType).name} · <span style="color:${RARITY_TIERS[chosen].color}">${RARITY_TIERS[chosen].name} · ${lvlTag}</span>`, RARITY_TIERS[chosen].color);
  renderInventory();
}

function onDeath() {
  const p = state.player;
  state.dead = true;
  let lossRatio = TUNING.deathXpLoss;
  if (p.level >= 50) lossRatio = TUNING.deathXpLoss50;
  else if (p.level >= 30) lossRatio = TUNING.deathXpLoss30;
  const xpLost = Math.floor(p.xpNeeded * lossRatio);
  p.xp = Math.max(0, p.xp - xpLost);
  p.hp = 0;
  const duration = 20 + 10 * p.level;
  state.meditating = true;
  state.meditationStartTime = performance.now();
  state.meditationEndTime = state.meditationStartTime + duration * 1000;
  log(`💀 Смерть! -${xpLost} XP. Медитация ${duration} сек`, 'death');
}

// ===== Действия =====
function clickAction() {
  if (state.dead || state.meditating) return;
  const p = state.player;
  p.mana = Math.min(getMaxMana(), p.mana + p.manaPerClick);
  p.clickBuff = Math.min(TUNING.clickBuffMax, p.clickBuff + TUNING.clickBuffPerClick);
  const btn = document.getElementById('clickBtn');
  btn.classList.add('active');
  setTimeout(() => btn.classList.remove('active'), 80);
  updateUI();
}

function manualCast(idx) {
  if (state.dead || state.meditating) return;
  const s = state.skills[idx];
  const p = state.player;
  const cost = getSkillCost(s);
  if (hasKeystone('w_K1')) {
    // Кровавый контракт: заклинание стоит 30% стоимости HP; нужно ≥1 HP после оплаты
    const hpCost = Math.max(1, Math.round(cost * 0.3));
    if (p.hp - hpCost < 1) return;
    p.hp -= hpCost;
  } else {
    if (p.mana < cost) return;
    p.mana -= cost;
  }
  if (s.cooldown > 0) s.cooldownRemaining = s.cooldown;
  dealDamage(s.multiplier, s);
}

function switchDummy(delta) {
  const next = state.dummyLevel + delta;
  if (next < 1 || next > state.maxUnlockedDummyLevel) return;
  state.dummyLevel = next;
  state.dummy = newDummy(next);
  state.attackTimer = 0;
  state.dummyAttackTimer = 0;
  updateUI();
}
