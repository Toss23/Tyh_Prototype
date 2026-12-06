// ===== Полярная раскладка дерева: позиции нодов =====
// ===== Раскладка дерева =====
// Каждый элемент стоит в фиксированной полярной точке (r, a): радиусы разных
// колец различаются на 70–90 px, углы внутри кольца — на 10–20°. Секторы
// разделены спицами (границы секторов), связи — короткие хорды между
// соседними радиусами внутри сектора или вдоль кольца, поэтому по построению
// связи не пересекаются и не проходят через ноды.
const SECTORS = { warrior: 90, rogue: 210, mage: 330 }; // центры секторов; спица = центр + 60°
const RAD = {
  inner: [140, 225, 310], notable1: 385, ring1: 460,
  inter: [580, 660, 745], ring2: 830,
};

function polarPt(r, a) {
  const rad = a * Math.PI / 180;
  return { x: CX + r * Math.cos(rad), y: CY - r * Math.sin(rad) };
}

function layoutTree() {
  const byId = {};
  TREE.forEach(n => { byId[n.id] = n; });
  const place = (id, r, a) => { const p = polarPt(r, a); const n = byId[id]; n.x = p.x; n.y = p.y; };
  byId.start.x = CX; byId.start.y = CY;

  for (const [arch, A] of Object.entries(SECTORS)) {
    const pfx = arch[0]; // warrior→w, rogue→r, mage→m (префиксы id нодов)
    const B = A + 60; // спица-граница этого сектора
    // Спица: базовый стат + входная нода
    place(pfx + '_s1', 180, B);
    place(pfx + '_s2', 320, B);
    // Внутренние кластеры: ноды 1–4 — слева (−40°), 5–8 — по центру (0°),
    // 9–12 — справа (+40°); 4-я нода кластера (i%4===0) — Notable на внешнем радиусе
    for (let i = 1; i <= 12; i++) {
      const off = -40 + 40 * Math.floor((i - 1) / 4);
      const r = (i % 4 === 0) ? RAD.notable1 : RAD.inner[i % 4 - 1];
      place(`${pfx}_i${i}`, r, A + off);
    }
    // Кольцо 1: 5 нод сектора (−40°..+40° шаг 20°) + пограничный нод на спице
    for (let i = 1; i <= 5; i++) place(`${pfx}_r${i}`, RAD.ring1, A - 40 + 20 * (i - 1));
    // Ключевое ответвление: за третьей нодой кольца (r3 = середина сектора), отступ ~90px
    place(pfx + '_x1', 550, A);
    place(pfx + '_rb', RAD.ring1, B);
    // Ромб спицы: кончик у кольца, борта слева/справа, центр, кончик наружу
    place(pfx + '_d1', 530, B);
    place(pfx + '_d2', 600, B - 17);
    place(pfx + '_d3', 600, B + 17);
    place(pfx + '_d5', 600, B);
    place(pfx + '_d4', 670, B);
    // Межкольцевые кластеры: j — левая половина сектора, k — правая; 3-я нода — Notable
    for (let i = 1; i <= 3; i++) {
      place(`${pfx}_j${i}`, RAD.inter[i - 1], A - 40 + 10 * i);
      place(`${pfx}_k${i}`, RAD.inter[i - 1], A + 40 - 10 * i);
    }
    // Кольцо 2 + Keystone по краям сектора
    const r2off = { 1: -16, 2: -32, 3: 0, 4: 16, 5: 32 };
    for (let i = 1; i <= 5; i++) place(`${pfx}_R${i}`, RAD.ring2, A + r2off[i]);
    place(`${pfx}_K1`, RAD.ring2, A - 50);
    place(`${pfx}_K2`, RAD.ring2, A + 50);
  }

  // Страхующее разведение: при корректной раскладке не срабатывает
  for (let iter = 0; iter < 80; iter++) {
    let moved = false;
    for (let i = 0; i < TREE.length; i++) {
      for (let j = i + 1; j < TREE.length; j++) {
        const a = TREE[i], b = TREE[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d < 0.01) { dx = 1; dy = 0; d = 1; }
        const minD = 56;
        if (d < minD) {
          const push = (minD - d) / 2;
          a.x -= dx / d * push; a.y -= dy / d * push;
          b.x += dx / d * push; b.y += dy / d * push;
          moved = true;
        }
      }
    }
    TREE.forEach(n => {
      n.x = Math.max(40, Math.min(1860, n.x));
      n.y = Math.max(40, Math.min(1860, n.y));
    });
    if (!moved) break;
  }
}
