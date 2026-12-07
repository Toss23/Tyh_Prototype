// ===== Данные игры: оружие, дерево, редкости, настройки баланса =====
// ===== Данные =====
const WEAPONS = {
  sword: { name: 'Меч', emoji: '⚔️', attackCost: 3, manaRegen: 0, damage: 10, attackSpeed: 1.0, maxMana: 100,
    skills: [
      { id: 'basic', name: 'Обычная атака', emoji: '⚔️', manaCost: 3, cooldown: 0, multiplier: 1, isBasic: true },
      { id: 'slash', name: 'Раскол', emoji: '💥', manaCost: 15, cooldown: 3.5, multiplier: 3 },
      { id: 'counter', name: 'Контрудар', emoji: '🛡️', manaCost: 10, cooldown: 5, multiplier: 2 },
    ] },
  spear: { name: 'Копьё', emoji: '🗡️', attackCost: 5, manaRegen: 0, damage: 14, attackSpeed: 0.9, maxMana: 100,
    skills: [
      { id: 'basic', name: 'Укол', emoji: '🗡️', manaCost: 5, cooldown: 0, multiplier: 1, isBasic: true },
      { id: 'pierce', name: 'Пронзание', emoji: '⚡', manaCost: 18, cooldown: 3.5, multiplier: 3.5 },
    ] },
  bow: { name: 'Лук', emoji: '🏹', attackCost: 2, manaRegen: 0, damage: 6, attackSpeed: 1.5, maxMana: 100,
    skills: [
      { id: 'basic', name: 'Выстрел', emoji: '🏹', manaCost: 2, cooldown: 0, multiplier: 1, isBasic: true },
      { id: 'volley', name: 'Залп', emoji: '🎯', manaCost: 12, cooldown: 3, multiplier: 2.5 },
    ] },
  staff: { name: 'Посох', emoji: '🔮', attackCost: 10, manaRegen: 12, damage: 20, attackSpeed: 0.7, maxMana: 150,
    skills: [
      { id: 'basic', name: 'Маг. удар', emoji: '✨', manaCost: 10, cooldown: 0, multiplier: 1, isBasic: true },
      { id: 'fireball', name: 'Огн. шар', emoji: '🔥', manaCost: 25, cooldown: 4, multiplier: 3.5 },
      { id: 'frost', name: 'Лёд', emoji: '❄️', manaCost: 18, cooldown: 3, multiplier: 2.5 },
    ] },
};

// ===== Экипировка: слоты по аналогии с оружием =====
// Кольца — два слота; доспех/шлем/перчатки — по одному.
// Ролл статов, тиры, редкости, уровень, реролл и продажа — общая с оружием система.
const GEAR_TYPES = {
  ring:   { name: 'Кольцо',   emoji: '💍', pool: ['critChance', 'critDamage', 'damage', 'manaRegen', 'attackSpeed', 'luck', 'resPen'] },
  armor:  { name: 'Доспех',   emoji: '🛡️', pool: ['flatMaxHp', 'armor', 'hpRegen', 'hpLeech', 'str', 'resPen'] },
  helmet: { name: 'Шлем',     emoji: '⛑️', pool: ['int', 'manaRegen', 'flatMaxHp', 'attackCostReducePct', 'armor', 'luck'] },
  gloves: { name: 'Перчатки', emoji: '🧤', pool: ['attackSpeed', 'damage', 'critChance', 'str', 'agi', 'luck'] },
};
const GEAR_SLOTS = ['ring1', 'ring2', 'armor', 'helmet', 'gloves'];

// ===== Дерево (115 узлов, органическая раскладка в стиле PoE) =====
// Структура: центр + 3 сектора по 120° (Воин / Разбойник / Маг).
// От центра идут спицы к кольцам через базовые стат-ноды; между центром и кольцом 1 —
// 3 тематических кластера (по 3 нода + Notable в конце); кольцо 1 (5 нод на сектор +
// пограничный); между кольцами — 2 тематических кластера (2 нода + Notable);
// кольцо 2 (5 нод на сектор) + по краям секторов — Keystone-ноды, сильно меняющие геймплей.
// На сектор: 38 нодов (33 + ромб спицы из 5). Всего 115.
// Позиции (x, y) вычисляются в layoutTree() — ноды не пересекаются.
const CX = 950, CY = 950;
const TREE = [
  // ========== ЦЕНТР ==========
  { id: 'start', name: 'Начало', emoji: '🌟', desc: 'Точка входа в дерево', branch: 'center', effect: {}, maxRank: 1, requires: [] },

  // ========== ВОИН (СИЛ) ==========
  // Спица (граница 150°)
  { id: 'w_s1', name: 'Подготовка', emoji: '💪', desc: '+4 СИЛ', branch: 'warrior', effect: { str: 4 }, maxRank: 1, requires: ['start'] },
  { id: 'w_s2', name: 'Закалка', emoji: '⚔️', desc: '+8 урона', branch: 'warrior', effect: { flatDamage: 8 }, maxRank: 1, requires: ['w_s1'] },
  // Внутренний кластер «Мощь» (50°)
  { id: 'w_i1', name: 'Мощь I', emoji: '⚔️', desc: '+12 урона', branch: 'warrior', effect: { flatDamage: 12 }, maxRank: 1, requires: ['start'] },
  { id: 'w_i2', name: 'Мощь II', emoji: '⚔️', desc: '+14 урона', branch: 'warrior', effect: { flatDamage: 14 }, maxRank: 1, requires: ['w_i1'] },
  { id: 'w_i3', name: 'Мощь III', emoji: '⚔️', desc: '+16 урона', branch: 'warrior', effect: { flatDamage: 16 }, maxRank: 1, requires: ['w_i2'] },
  { id: 'w_i4', name: 'Мастер оружия', emoji: '💥', desc: '+24 урона, +30% крит урон', branch: 'warrior', type: 'notable', effect: { flatDamage: 24, critDamage: 0.3 }, maxRank: 1, requires: ['w_i3'] },
  // Внутренний кластер «Стойкость» (90°)
  { id: 'w_i5', name: 'Стойкость I', emoji: '❤️', desc: '+60 HP', branch: 'warrior', effect: { flatMaxHp: 60 }, maxRank: 1, requires: ['start'] },
  { id: 'w_i6', name: 'Стойкость II', emoji: '❤️', desc: '+70 HP', branch: 'warrior', effect: { flatMaxHp: 70 }, maxRank: 1, requires: ['w_i5'] },
  { id: 'w_i7', name: 'Возрождение', emoji: '🩹', desc: '+2 HP/с', branch: 'warrior', effect: { hpRegen: 2 }, maxRank: 1, requires: ['w_i6'] },
  { id: 'w_i8', name: 'Железная воля', emoji: '🛡️', desc: 'HP +20%, +100 HP', branch: 'warrior', type: 'notable', effect: { hpMult: 0.2, flatMaxHp: 100 }, maxRank: 1, requires: ['w_i7'] },
  // Внутренний кластер «Ярость» (130°)
  { id: 'w_i9', name: 'Прицел I', emoji: '🎯', desc: '+4% крит шанс', branch: 'warrior', effect: { critChance: 0.04 }, maxRank: 1, requires: ['start'] },
  { id: 'w_i10', name: 'Прицел II', emoji: '🎯', desc: '+4% крит шанс', branch: 'warrior', effect: { critChance: 0.04 }, maxRank: 1, requires: ['w_i9'] },
  { id: 'w_i11', name: 'Злоба', emoji: '💥', desc: '+20% крит урон', branch: 'warrior', effect: { critDamage: 0.2 }, maxRank: 1, requires: ['w_i10'] },
  { id: 'w_i12', name: 'Меткий боец', emoji: '🎯', desc: '+12% крит шанс, +40% крит урон', branch: 'warrior', type: 'notable', effect: { critChance: 0.12, critDamage: 0.4 }, maxRank: 1, requires: ['w_i11'] },
  // Кольцо 1
  { id: 'w_r1', name: 'Скорость', emoji: '⚡', desc: '+10% скорость атаки', branch: 'warrior', effect: { attackSpeed: 0.1 }, maxRank: 1, requires: ['w_i4', 'm_d1'] },
  { id: 'w_r2', name: 'Крепость', emoji: '❤️', desc: '+120 HP', branch: 'warrior', effect: { flatMaxHp: 120 }, maxRank: 1, requires: ['w_r1'] },
  { id: 'w_r3', name: 'Рубящий удар', emoji: '⚔️', desc: '+24 урона', branch: 'warrior', effect: { flatDamage: 24 }, maxRank: 1, requires: ['w_r2', 'w_i8'] },
  { id: 'w_x1', name: 'Кровавые весы', emoji: '⚖️', desc: 'Кровь течёт в обе стороны.\n• Выше 50% HP — регенерация вытягивает HP до 50%\n• Ниже 50% HP — регенерация ×2', branch: 'warrior', type: 'keystone', effect: {}, maxRank: 1, requires: ['w_r3'] },
  { id: 'w_r4', name: 'Живучесть', emoji: '🩹', desc: '+3 HP/с', branch: 'warrior', effect: { hpRegen: 3 }, maxRank: 1, requires: ['w_r3'] },
  { id: 'w_r5', name: 'Охотник', emoji: '🩸', desc: '+4% вампиризм', branch: 'warrior', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['w_r4', 'w_i12', 'w_d1'] },
  { id: 'w_rb', name: 'Дисциплина', emoji: '❄️', desc: '−10% стоимость атаки', branch: 'warrior', effect: { attackCostReducePct: 0.1 }, maxRank: 1, requires: ['w_s2'] },
  // Продолжение спицы: ромб из 5 нодов; внутренний кончик замыкает кольцо 1
  { id: 'w_d1', name: 'Стойка', emoji: '❤️', desc: '+40 HP', branch: 'warrior', effect: { flatMaxHp: 40 }, maxRank: 1, requires: ['w_rb'] },
  { id: 'w_d2', name: 'Шлем', emoji: '❤️', desc: '+30 HP', branch: 'warrior', effect: { flatMaxHp: 30 }, maxRank: 1, requires: ['w_d1'] },
  { id: 'w_d3', name: 'Бинт', emoji: '🩹', desc: '+1 HP/с', branch: 'warrior', effect: { hpRegen: 1 }, maxRank: 1, requires: ['w_d1'] },
  { id: 'w_d5', name: 'Оплот', emoji: '🛡️', desc: 'HP +6%', branch: 'warrior', effect: { hpMult: 0.06 }, maxRank: 1, requires: ['w_d2', 'w_d3'] },
  { id: 'w_d4', name: 'Твёрдыня', emoji: '❤️', desc: '+50 HP', branch: 'warrior', effect: { flatMaxHp: 50 }, maxRank: 1, requires: ['w_d2', 'w_d3'] },
  // Межкольцевой кластер «Кровавая жажда» (60–80°)
  { id: 'w_j1', name: 'Жажда крови', emoji: '🩸', desc: '+4% вампиризм', branch: 'warrior', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['w_r1'] },
  { id: 'w_j2', name: 'Пиявка', emoji: '🩸', desc: '+4% вампиризм', branch: 'warrior', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['w_j1'] },
  { id: 'w_j3', name: 'Кровавый лорд', emoji: '🩸', desc: '+10% вампиризм, +80 HP', branch: 'warrior', type: 'notable', effect: { hpLeech: 0.1, flatMaxHp: 80 }, maxRank: 1, requires: ['w_j2'] },
  // Межкольцевой кластер «Неуязвимость» (120–100°)
  { id: 'w_k1', name: 'Броня', emoji: '🛡️', desc: 'HP +8%', branch: 'warrior', effect: { hpMult: 0.08 }, maxRank: 1, requires: ['w_r5'] },
  { id: 'w_k2', name: 'Твёрдость', emoji: '🛡️', desc: 'HP +8%', branch: 'warrior', effect: { hpMult: 0.08 }, maxRank: 1, requires: ['w_k1'] },
  { id: 'w_k3', name: 'Непробиваемый', emoji: '🛡️', desc: 'HP +24%, +4 HP/с', branch: 'warrior', type: 'notable', effect: { hpMult: 0.24, hpRegen: 4 }, maxRank: 1, requires: ['w_k2'] },
  // Кольцо 2
  { id: 'w_R1', name: 'Мастерство', emoji: '⚔️', desc: '+40 урона', branch: 'warrior', effect: { flatDamage: 40 }, maxRank: 1, requires: ['w_j3'] },
  { id: 'w_R2', name: 'Сокрушение', emoji: '🔥', desc: 'Урон +16%', branch: 'warrior', effect: { dmgMult: 0.16 }, maxRank: 1, requires: ['w_R1'] },
  { id: 'w_R3', name: 'Несокрушимый', emoji: '🛡️', desc: 'HP +20%', branch: 'warrior', effect: { hpMult: 0.2 }, maxRank: 1, requires: ['w_R1', 'w_k3'] },
  { id: 'w_R4', name: 'Шквал', emoji: '⚡', desc: '+20% скорость атаки', branch: 'warrior', effect: { attackSpeed: 0.2 }, maxRank: 1, requires: ['w_k3'] },
  { id: 'w_R5', name: 'Исполин', emoji: '🩸', desc: '+8% вампиризм', branch: 'warrior', effect: { hpLeech: 0.08 }, maxRank: 1, requires: ['w_R4'] },
  // Keystone
  { id: 'w_K1', name: 'Кровавый контракт', emoji: '🩸', desc: 'Атака и заклинания оплачиваются здоровьем.\n• Макс. мана становится 0\n• Стоимость: 30% от цены маны в HP\n• Атака сработает, только если после оплаты останется хотя бы 1 HP\n• +5 HP/с регена', branch: 'warrior', type: 'keystone', effect: { hpRegen: 5 }, maxRank: 1, requires: ['w_R2'] },
  { id: 'w_K2', name: 'Ярость раненого', emoji: '🔥', desc: 'Чем меньше здоровья — тем больнее удары.\n• Урон растёт линейно по мере падения HP\n• На 1 HP — до +100% урона', branch: 'warrior', type: 'keystone', effect: {}, maxRank: 1, requires: ['w_R5'] },

  // ========== РАЗБОЙНИК (ЛОВ) ==========
  // Спица (граница 270°)
  { id: 'r_s1', name: 'Ловкость', emoji: '🏃', desc: '+4 ЛОВ', branch: 'rogue', effect: { agi: 4 }, maxRank: 1, requires: ['start'] },
  { id: 'r_s2', name: 'Разминка', emoji: '⚡', desc: '+6% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.06 }, maxRank: 1, requires: ['r_s1'] },
  // Внутренний кластер «Разгон» (170°)
  { id: 'r_i1', name: 'Разгон I', emoji: '⚡', desc: '+6% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.06 }, maxRank: 1, requires: ['start'] },
  { id: 'r_i2', name: 'Разгон II', emoji: '⚡', desc: '+6% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.06 }, maxRank: 1, requires: ['r_i1'] },
  { id: 'r_i3', name: 'Лёгкость', emoji: '⚡', desc: '+8% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.08 }, maxRank: 1, requires: ['r_i2'] },
  { id: 'r_i4', name: 'Неуловимый', emoji: '⚡', desc: '+20% скорость атаки, +6% крит шанс', branch: 'rogue', type: 'notable', effect: { attackSpeed: 0.2, critChance: 0.06 }, maxRank: 1, requires: ['r_i3'] },
  // Внутренний кластер «Точность» (210°)
  { id: 'r_i5', name: 'Точность I', emoji: '🎯', desc: '+4% крит шанс', branch: 'rogue', effect: { critChance: 0.04 }, maxRank: 1, requires: ['start'] },
  { id: 'r_i6', name: 'Точность II', emoji: '🎯', desc: '+4% крит шанс', branch: 'rogue', effect: { critChance: 0.04 }, maxRank: 1, requires: ['r_i5'] },
  { id: 'r_i7', name: 'Острота', emoji: '💥', desc: '+16% крит урон', branch: 'rogue', effect: { critDamage: 0.16 }, maxRank: 1, requires: ['r_i6'] },
  { id: 'r_i8', name: 'Снайпер', emoji: '🎯', desc: '+12% крит шанс, +30% крит урон', branch: 'rogue', type: 'notable', effect: { critChance: 0.12, critDamage: 0.3 }, maxRank: 1, requires: ['r_i7'] },
  // Внутренний кластер «Клинок» (250°)
  { id: 'r_i9', name: 'Клинок I', emoji: '⚔️', desc: '+10 урона', branch: 'rogue', effect: { flatDamage: 10 }, maxRank: 1, requires: ['start'] },
  { id: 'r_i10', name: 'Клинок II', emoji: '⚔️', desc: '+10 урона', branch: 'rogue', effect: { flatDamage: 10 }, maxRank: 1, requires: ['r_i9'] },
  { id: 'r_i11', name: 'Зуб тигра', emoji: '⚔️', desc: '+14 урона', branch: 'rogue', effect: { flatDamage: 14 }, maxRank: 1, requires: ['r_i10'] },
  { id: 'r_i12', name: 'Отравленный клинок', emoji: '⚔️', desc: '+16 урона, +6% вампиризм', branch: 'rogue', type: 'notable', effect: { flatDamage: 16, hpLeech: 0.06 }, maxRank: 1, requires: ['r_i11'] },
  // Кольцо 1
  { id: 'r_r1', name: 'Меткость', emoji: '🎯', desc: '+6% крит шанс', branch: 'rogue', effect: { critChance: 0.06 }, maxRank: 1, requires: ['r_i4', 'w_d1'] },
  { id: 'r_r2', name: 'Проворство', emoji: '🏃', desc: '+2 ЛОВ', branch: 'rogue', effect: { agi: 2 }, maxRank: 1, requires: ['r_r1'] },
  { id: 'r_r3', name: 'Серия ударов', emoji: '⚔️', desc: '+20 урона', branch: 'rogue', effect: { flatDamage: 20 }, maxRank: 1, requires: ['r_r2', 'r_i8'] },
  { id: 'r_x1', name: 'Эскалация', emoji: '📈', desc: 'Каждый удар загостряет следующий.\n• Каждый удар: +10% урона\n• Сбрасывается, когда сработает крит', branch: 'rogue', type: 'keystone', effect: {}, maxRank: 1, requires: ['r_r3'] },
  { id: 'r_r4', name: 'Экономность', emoji: '❄️', desc: '−8% стоимость атаки', branch: 'rogue', effect: { attackCostReducePct: 0.08 }, maxRank: 1, requires: ['r_r3'] },
  { id: 'r_r5', name: 'Тень', emoji: '🩸', desc: '+4% вампиризм', branch: 'rogue', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['r_r4', 'r_i12', 'r_d1'] },
  { id: 'r_rb', name: 'Ветер', emoji: '❤️', desc: '+80 HP', branch: 'rogue', effect: { flatMaxHp: 80 }, maxRank: 1, requires: ['r_s2'] },
  // Продолжение спицы: ромб из 5 нодов; внутренний кончик замыкает кольцо 1
  { id: 'r_d1', name: 'Темп', emoji: '⚡', desc: '+6% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.06 }, maxRank: 1, requires: ['r_rb'] },
  { id: 'r_d2', name: 'Лёгкий шаг', emoji: '🏃', desc: '+2 ЛОВ', branch: 'rogue', effect: { agi: 2 }, maxRank: 1, requires: ['r_d1'] },
  { id: 'r_d3', name: 'Разбег', emoji: '⚡', desc: '+8% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.08 }, maxRank: 1, requires: ['r_d1'] },
  { id: 'r_d5', name: 'Грация', emoji: '🏃', desc: '+2 ЛОВ', branch: 'rogue', effect: { agi: 2 }, maxRank: 1, requires: ['r_d2', 'r_d3'] },
  { id: 'r_d4', name: 'Серпантин', emoji: '⚡', desc: '+4% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.04 }, maxRank: 1, requires: ['r_d2', 'r_d3'] },
  // Межкольцевой кластер «Хищник» (180–200°)
  { id: 'r_j1', name: 'Пиявка I', emoji: '🩸', desc: '+4% вампиризм', branch: 'rogue', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['r_r1'] },
  { id: 'r_j2', name: 'Пиявка II', emoji: '🩸', desc: '+4% вампиризм', branch: 'rogue', effect: { hpLeech: 0.04 }, maxRank: 1, requires: ['r_j1'] },
  { id: 'r_j3', name: 'Хищник', emoji: '🩸', desc: '+10% вампиризм, +10% скорость атаки', branch: 'rogue', type: 'notable', effect: { hpLeech: 0.1, attackSpeed: 0.1 }, maxRank: 1, requires: ['r_j2'] },
  // Межкольцевой кластер «Призрак» (240–220°)
  { id: 'r_k1', name: 'Бодрость', emoji: '🩹', desc: '+2 HP/с', branch: 'rogue', effect: { hpRegen: 2 }, maxRank: 1, requires: ['r_r5'] },
  { id: 'r_k2', name: 'Выносливость', emoji: '🏃', desc: '+4 ЛОВ', branch: 'rogue', effect: { agi: 4 }, maxRank: 1, requires: ['r_k1'] },
  { id: 'r_k3', name: 'Призрак', emoji: '🩹', desc: '+5 HP/с, HP +16%', branch: 'rogue', type: 'notable', effect: { hpRegen: 5, hpMult: 0.16 }, maxRank: 1, requires: ['r_k2'] },
  // Кольцо 2
  { id: 'r_R1', name: 'Шквал ударов', emoji: '⚡', desc: '+24% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.24 }, maxRank: 1, requires: ['r_j3'] },
  { id: 'r_R2', name: 'Стремительность', emoji: '⚡', desc: '+16% скорость атаки', branch: 'rogue', effect: { attackSpeed: 0.16 }, maxRank: 1, requires: ['r_R1'] },
  { id: 'r_R3', name: 'Смертоносность', emoji: '💥', desc: '+60% крит урон', branch: 'rogue', effect: { critDamage: 0.6 }, maxRank: 1, requires: ['r_R1', 'r_k3'] },
  { id: 'r_R4', name: 'Ловкость тени', emoji: '🏃', desc: '+8 ЛОВ', branch: 'rogue', effect: { agi: 8 }, maxRank: 1, requires: ['r_k3'] },
  { id: 'r_R5', name: 'Танец клинков', emoji: '⚔️', desc: '+30 урона', branch: 'rogue', effect: { flatDamage: 30 }, maxRank: 1, requires: ['r_R4'] },
  // Keystone
  { id: 'r_K1', name: 'Двойной клык', emoji: '🗡️', desc: 'Второй клык кусает вместе с первым.\n• Каждый удар с шансом 50% бьёт ещё раз\n• Доп. удар наносит 50% урона', branch: 'rogue', type: 'keystone', effect: {}, maxRank: 1, requires: ['r_R2'] },
  { id: 'r_K2', name: 'Ритм ассасина', emoji: '💀', desc: 'Клинки бьют в ритм.\n• Каждый 3-й удар — гарантированный крит\n• Весь шанс крита конвертируется в крит. урон ×10', branch: 'rogue', type: 'keystone', effect: {}, maxRank: 1, requires: ['r_R5'] },

  // ========== МАГ (ИНТ) ==========
  // Спица (граница 30°)
  { id: 'm_s1', name: 'Интеллект', emoji: '🧠', desc: '+4 ИНТ', branch: 'mage', effect: { int: 4 }, maxRank: 1, requires: ['start'] },
  { id: 'm_s2', name: 'Мана I', emoji: '💧', desc: '+40 макс. маны', branch: 'mage', effect: { maxMana: 40 }, maxRank: 1, requires: ['m_s1'] },
  // Внутренний кластер «Мана» (290°)
  { id: 'm_i1', name: 'Родник I', emoji: '🌀', desc: '+1 маны/с', branch: 'mage', effect: { manaRegen: 1 }, maxRank: 1, requires: ['start'] },
  { id: 'm_i2', name: 'Родник II', emoji: '🌀', desc: '+1 маны/с', branch: 'mage', effect: { manaRegen: 1 }, maxRank: 1, requires: ['m_i1'] },
  { id: 'm_i3', name: 'Ручей', emoji: '💧', desc: '+50 макс. маны', branch: 'mage', effect: { maxMana: 50 }, maxRank: 1, requires: ['m_i2'] },
  { id: 'm_i4', name: 'Глубина маны', emoji: '🌀', desc: '+3 маны/с, +100 макс. маны', branch: 'mage', type: 'notable', effect: { manaRegen: 3, maxMana: 100 }, maxRank: 1, requires: ['m_i3'] },
  // Внутренний кластер «Магическая мощь» (330°)
  { id: 'm_i5', name: 'Книга заговоров', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['start'] },
  { id: 'm_i6', name: 'Концентрация', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['m_i5'] },
  { id: 'm_i7', name: 'Искра', emoji: '🔥', desc: 'Урон +8%', branch: 'mage', effect: { dmgMult: 0.08 }, maxRank: 1, requires: ['m_i6'] },
  { id: 'm_i8', name: 'Арканный разум', emoji: '🔥', desc: 'урон +24%, +4 ИНТ', branch: 'mage', type: 'notable', effect: { dmgMult: 0.24, int: 4 }, maxRank: 1, requires: ['m_i7'] },
  // Внутренний кластер «Аспект жизни» (10°)
  { id: 'm_i9', name: 'Древняя книга', emoji: '❤️', desc: '+50 HP', branch: 'mage', effect: { flatMaxHp: 50 }, maxRank: 1, requires: ['start'] },
  { id: 'm_i10', name: 'Медитация', emoji: '🩹', desc: '+1 HP/с', branch: 'mage', effect: { hpRegen: 1 }, maxRank: 1, requires: ['m_i9'] },
  { id: 'm_i11', name: 'Прозрение', emoji: '❤️', desc: '+50 HP', branch: 'mage', effect: { flatMaxHp: 50 }, maxRank: 1, requires: ['m_i10'] },
  { id: 'm_i12', name: 'Дух жизни', emoji: '❤️', desc: '+120 HP, +2 HP/с', branch: 'mage', type: 'notable', effect: { flatMaxHp: 120, hpRegen: 2 }, maxRank: 1, requires: ['m_i11'] },
  // Кольцо 1
  { id: 'm_r1', name: 'Мудрость', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['m_i4', 'r_d1'] },
  { id: 'm_r2', name: 'Река маны', emoji: '🌀', desc: '+1 маны/с', branch: 'mage', effect: { manaRegen: 1 }, maxRank: 1, requires: ['m_r1'] },
  { id: 'm_r3', name: 'Заклинание силы', emoji: '⚔️', desc: '+18 урона', branch: 'mage', effect: { flatDamage: 18 }, maxRank: 1, requires: ['m_r2', 'm_i8'] },
  { id: 'm_x1', name: 'Сердце чародея', emoji: '💜', desc: 'Кровь чародея пьёт ману.\n• Вампиризм восстанавливает и ману\n• Макс. мана −30%', branch: 'mage', type: 'keystone', effect: {}, maxRank: 1, requires: ['m_r3'] },
  { id: 'm_r4', name: 'Лёгкие чары', emoji: '❄️', desc: '−8% стоимость атаки', branch: 'mage', effect: { attackCostReducePct: 0.08 }, maxRank: 1, requires: ['m_r3'] },
  { id: 'm_r5', name: 'Щит ученика', emoji: '🛡️', desc: '+80 HP', branch: 'mage', effect: { flatMaxHp: 80 }, maxRank: 1, requires: ['m_r4', 'm_i12', 'm_d1'] },
  { id: 'm_rb', name: 'Сосредоточие', emoji: '🌀', desc: '+1 маны/с', branch: 'mage', effect: { manaRegen: 1 }, maxRank: 1, requires: ['m_s2'] },
  // Продолжение спицы: ромб из 5 нодов; внутренний кончик замыкает кольцо 1
  { id: 'm_d1', name: 'Каскад', emoji: '💧', desc: '+30 макс. маны', branch: 'mage', effect: { maxMana: 30 }, maxRank: 1, requires: ['m_rb'] },
  { id: 'm_d2', name: 'Озарение', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['m_d1'] },
  { id: 'm_d3', name: 'Вдохновение', emoji: '🌀', desc: '+1 маны/с', branch: 'mage', effect: { manaRegen: 1 }, maxRank: 1, requires: ['m_d1'] },
  { id: 'm_d5', name: 'Эрудиция', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['m_d2', 'm_d3'] },
  { id: 'm_d4', name: 'Талант', emoji: '💧', desc: '+40 макс. маны', branch: 'mage', effect: { maxMana: 40 }, maxRank: 1, requires: ['m_d2', 'm_d3'] },
  // Межкольцевой кластер «Мороз» (300–320°)
  { id: 'm_j1', name: 'Стужа', emoji: '❄️', desc: '−6% стоимость атаки', branch: 'mage', effect: { attackCostReducePct: 0.06 }, maxRank: 1, requires: ['m_r1'] },
  { id: 'm_j2', name: 'Иней', emoji: '❄️', desc: '−6% стоимость атаки', branch: 'mage', effect: { attackCostReducePct: 0.06 }, maxRank: 1, requires: ['m_j1'] },
  { id: 'm_j3', name: 'Абсолютный ноль', emoji: '❄️', desc: '−20% стоимость атаки, +2 маны/с', branch: 'mage', type: 'notable', effect: { attackCostReducePct: 0.2, manaRegen: 2 }, maxRank: 1, requires: ['m_j2'] },
  // Межкольцевой кластер «Ясность» (0–340°)
  { id: 'm_k1', name: 'Ментальный щит', emoji: '🛡️', desc: 'HP +6%', branch: 'mage', effect: { hpMult: 0.06 }, maxRank: 1, requires: ['m_r5'] },
  { id: 'm_k2', name: 'Ясность', emoji: '🧠', desc: '+2 ИНТ', branch: 'mage', effect: { int: 2 }, maxRank: 1, requires: ['m_k1'] },
  { id: 'm_k3', name: 'Архимаг', emoji: '🧠', desc: '+6 ИНТ, урон +16%', branch: 'mage', type: 'notable', effect: { int: 6, dmgMult: 0.16 }, maxRank: 1, requires: ['m_k2'] },
  // Кольцо 2
  { id: 'm_R1', name: 'Океан маны', emoji: '💧', desc: '+120 макс. маны, +2 маны/с', branch: 'mage', effect: { maxMana: 120, manaRegen: 2 }, maxRank: 1, requires: ['m_j3'] },
  { id: 'm_R2', name: 'Поток', emoji: '🌀', desc: '+2 маны/с', branch: 'mage', effect: { manaRegen: 2 }, maxRank: 1, requires: ['m_R1'] },
  { id: 'm_R3', name: 'Метеор', emoji: '🔥', desc: 'Урон +20%', branch: 'mage', effect: { dmgMult: 0.2 }, maxRank: 1, requires: ['m_R1', 'm_k3'] },
  { id: 'm_R4', name: 'Ментальный дар', emoji: '🧠', desc: '+6 ИНТ', branch: 'mage', effect: { int: 6 }, maxRank: 1, requires: ['m_k3'] },
  { id: 'm_R5', name: 'Повелитель бури', emoji: '⚡', desc: '+16% скорость атаки', branch: 'mage', effect: { attackSpeed: 0.16 }, maxRank: 1, requires: ['m_R4'] },
  // Keystone
  { id: 'm_K1', name: 'Арканиальный перепол', emoji: '🌀', desc: 'Переполненная мана взрывается при ударе.\n• Каждая атака тратит 20% текущей маны\n• Доп. урон = 500% макс. маны, включён в урон: масштабируется % уроном и множителем скиллов', branch: 'mage', type: 'keystone', effect: {}, maxRank: 1, requires: ['m_R2'] },
  { id: 'm_K2', name: 'Кристальный щит', emoji: '🔮', desc: 'Мана становится щитом для тела.\n• +100 макс. маны\n• Мана поглощает 50% входящего урона', branch: 'mage', type: 'keystone', effect: { maxMana: 100 }, maxRank: 1, requires: ['m_R5'] },
];

// Правило: один и тот же тип эффекта — один и тот же эмодзи (значение не важно).
// Обычные ноды и Notable подчиняются правилу; Keystone сохраняют уникальные иконки.
const EFFECT_ICONS = {
  flatDamage: '⚔️', flatMaxHp: '❤️', hpRegen: '🩹', hpLeech: '🩸', hpMult: '🛡️',
  maxMana: '💧', manaRegen: '🌀', critChance: '🎯', critDamage: '💥',
  attackSpeed: '⚡', attackCostReducePct: '❄️', dmgMult: '🔥',
  str: '💪', agi: '🏃', int: '🧠',
};
TREE.forEach(n => {
  const first = Object.keys(n.effect || {})[0];
  if (n.type !== 'keystone' && first && EFFECT_ICONS[first]) n.emoji = EFFECT_ICONS[first];
});


// ===== Редкости оружия =====
// levelCap — максимум уровня предмета (Infinity = бесконечность, только артефакт)
const RARITY_TIERS = {
  common:    { name: 'Обычный',     emoji: '⚪', color: '#b0b0b0', tier: 1, statCount: 1, mult: 1.0, weight: 60, levelCap: 10, rerollBase: 50 },
  magic:     { name: 'Магический',  emoji: '🔵', color: '#4a8eff', tier: 2, statCount: 2, mult: 1.6, weight: 25, levelCap: 25, rerollBase: 200 },
  mythic:    { name: 'Мифический',  emoji: '🟣', color: '#c084fc', tier: 3, statCount: 3, mult: 2.4, weight: 10, levelCap: 50, rerollBase: 800 },
  legendary: { name: 'Легендарный', emoji: '🟡', color: '#ffd700', tier: 4, statCount: 4, mult: 3.5, weight: 4, levelCap: 100, rerollBase: 3200 },
  artifact:  { name: 'Артефакт',    emoji: '🔴', color: '#ff4d4d', tier: 5, statCount: 5, mult: 5.0, weight: 1, levelCap: Infinity, rerollBase: 12800 },
};

// ===== Тиры статов: T1 — лучший, T10 — худший =====
// Множитель значения стата (базовый диапазон STAT_RANGES × TIER_MULT[тир])
const TIER_MULT = [0, 1.8, 1.5, 1.25, 1.05, 0.9, 0.75, 0.62, 0.52, 0.44, 0.38];
// Шансы выпадения тиров по редкости предмета (индексы 1..10, сумма не важна)
const TIER_WEIGHTS = {
  common:    [0, 0, 0, 0, 2, 6, 14, 24, 26, 20, 8],
  magic:     [0, 0, 0, 1, 5, 12, 20, 24, 20, 12, 6],
  mythic:    [0, 0, 2, 6, 12, 18, 22, 18, 12, 7, 3],
  legendary: [0, 3, 8, 14, 18, 20, 16, 10, 6, 3, 2],
  artifact:  [0, 8, 14, 18, 18, 16, 12, 7, 4, 2, 1],
};

// Оружие: физ. урон + своя стихия (меч — огонь, копьё — молния, лук — холод,
// поножи — все три %). Броня/шлем/перчатки/кольца несут броню, удачу и пробитие.
const WEAPON_STAT_POOL = {
  sword: ['damage', 'str', 'critChance', 'attackSpeed', 'hpLeech', 'physPct', 'fireDmg'],
  spear: ['damage', 'critChance', 'critDamage', 'agi', 'attackSpeed', 'physPct', 'lightningDmg'],
  bow:   ['damage', 'attackSpeed', 'critChance', 'agi', 'critDamage', 'hpRegen', 'coldDmg'],
  staff: ['damage', 'manaRegen', 'critDamage', 'int', 'firePct', 'coldPct', 'lightningPct'],
};

const STAT_RANGES = {
  damage: [5, 20],
  critChance: [0.02, 0.06],
  critDamage: [0.10, 0.40],
  attackSpeed: [0.05, 0.20],
  manaRegen: [1, 4],
  attackCostReducePct: [0.03, 0.10],
  flatMaxHp: [20, 100],
  str: [5, 25],
  agi: [5, 25],
  int: [5, 25],
  hpRegen: [0.5, 3],
  hpLeech: [0.01, 0.05],
  // Броня (плоское снижение урона манекенов), удача (редкость дропа),
  // стихийный флат/проценты и пробитие сопротивления манекенов
  armor: [20, 120],
  luck: [2, 12],
  fireDmg: [3, 14],
  coldDmg: [3, 14],
  lightningDmg: [3, 14],
  physPct: [0.05, 0.20],
  firePct: [0.05, 0.20],
  coldPct: [0.05, 0.20],
  lightningPct: [0.05, 0.20],
  resPen: [0.02, 0.10],
};

const TUNING = {
  clickBuffPerClick: 0.01, clickBuffMax: 0.20, clickBuffDecayPerHit: 0.02,
  xpBase: 500, xpExponent: 2.0,
  dummyHp: 100000, dummyHpGrowth: 3.0, dummyMaxLevel: 10,
  goldPerDamage: 0.3,
  dummyRegenFrom: 3, dummyRegenBase: 800, dummyRegenGrowth: 3.6,
  deathXpLoss: 0.05, deathXpLoss30: 0.10, deathXpLoss50: 0.20,
  maxInventory: 20,
  maxLevel: 50,
};
