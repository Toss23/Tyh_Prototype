// ===== Дерево развития: прокачка, респек, рендер SVG, тултип, зум/панорама =====
// ===== Дерево =====
// Доступность симметрична: нода открыта, если взят ЛЮБОЙ сосед по линии связи —
// и родитель, и ребёнок (OR). Так кольцо проходимо в обе стороны, а нода с двумя
// связями открывается при любой из них. У корня связей нет.
let treeChildren = null;
function treeNeighbors(node) {
  if (!treeChildren) {
    treeChildren = {};
    TREE.forEach(n => n.requires.forEach(reqId => {
      (treeChildren[reqId] = treeChildren[reqId] || []).push(n.id);
    }));
  }
  return node.requires.concat(treeChildren[node.id] || []);
}

function canRankUp(node) {
  const rank = state.nodeRanks[node.id] || 0;
  if (rank >= node.maxRank) return false;
  if (state.player.statPoints < 1) return false;
  if (!node.requires.length) return true;
  return treeNeighbors(node).some(reqId => {
    const parent = TREE.find(n => n.id === reqId);
    if (!parent) return true;
    return (state.nodeRanks[parent.id] || 0) >= parent.maxRank;
  });
}


function rankUpNode(nodeId) {
  const node = TREE.find(n => n.id === nodeId);
  if (!node || !canRankUp(node)) return;
  state.player.statPoints--;
  state.nodeRanks[nodeId] = (state.nodeRanks[nodeId] || 0) + 1;
  applyEffect(node.effect || {});
  log(`🌟 ${node.name} → ${state.nodeRanks[nodeId]}/${node.maxRank}`, 'level');
  renderTree();
  renderSkills();
  updateUI();
}


// ===== Сброс дерева за золото =====
// Сколько нод (очков) вложено в дерево, кроме корня
function spentNodes() {
  let spent = 0;
  for (const id in state.nodeRanks) if (id !== 'start') spent += state.nodeRanks[id];
  return spent;
}

// Цена сброса зависит от количества вложенных нодов: 20 золота за каждый
function respecCost() {
  return spentNodes() > 0 ? Math.max(50, spentNodes() * 20) : 0;
}

function respecTree() {
  const spent = spentNodes();
  if (spent === 0) { log('🌿 Дерево уже пусто', 'info'); return; }
  const cost = respecCost();
  if (state.gold < cost) { log(`💰 Нужно ${cost} золота для сброса дерева`, 'warn'); return; }
  if (!confirm(`Сбросить дерево за ${cost} золота? Очки вернутся.`)) return;
  state.gold -= cost;
  state.player.statPoints += spent;
  state.nodeRanks = { start: 1 };
  recalcStats();
  log(`♻️ Дерево сброшено за ${cost} золота, возвращено ${spent} очков`, 'level');
  renderTree();
  updateUI();
  saveState();
}


function branchColor(branch) {
  return {
    warrior: '#ff8c42', rogue: '#4a8eff', mage: '#c084fc', center: '#ffb800',
    hybr_wr: '#ff5d8f', hybr_rm: '#38d9a9', hybr_mw: '#a78bfa',
  }[branch] || '#ffb800';
}

function nodeRadius(n) {
  if (n.type === 'keystone') return 30;
  if (n.type === 'notable') return 25;
  return n.id === 'start' ? 26 : 22;
}

function nodePos(n) {
  return { x: n.x || CX, y: n.y || CY };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

function renderTree() {
  const svg = document.getElementById('treeSvg');
  svg.innerHTML = '';
  document.getElementById('treePoints').textContent = `⭐ Очков: ${state.player.statPoints}`;

  TREE.forEach(n => {
    const pos = nodePos(n);
    n.requires.forEach(reqId => {
      const parent = TREE.find(t => t.id === reqId);
      if (!parent) return;
      const ppos = nodePos(parent);
      const parentMaxed = (state.nodeRanks[parent.id] || 0) >= parent.maxRank;
      // связь от края к краю — не заходит под круги нодов
      const dx = pos.x - ppos.x, dy = pos.y - ppos.y;
      const d = Math.hypot(dx, dy) || 1;
      const pad1 = nodeRadius(parent) + 5, pad2 = nodeRadius(n) + 5;
      const line = svgEl('line', {
        x1: ppos.x + dx / d * pad1, y1: ppos.y + dy / d * pad1,
        x2: pos.x - dx / d * pad2, y2: pos.y - dy / d * pad2,
        stroke: parentMaxed ? branchColor(n.branch) : '#2a2a45',
        'stroke-width': parentMaxed ? 3 : 1.5,
        opacity: parentMaxed ? 0.9 : 0.4,
      });
      svg.appendChild(line);
    });
  });

  // Ключевой нод, данный экипированным предметом, считается активным
  const itemKs = getEquippedKeystone();
  TREE.forEach(n => {
    const pos = nodePos(n);
    const rank = state.nodeRanks[n.id] || 0;
    const fromItem = !!itemKs && itemKs.id === n.id && rank < n.maxRank;
    const maxed = rank >= n.maxRank;
    const active = maxed || fromItem;
    const available = !maxed && canRankUp(n);
    const color = branchColor(n.branch);
    const g = svgEl('g', { class: `node ${active ? 'maxed' : available ? 'available' : 'locked'}`, transform: `translate(${pos.x}, ${pos.y})` });
    const big = n.id === 'start' || n.type === 'keystone' || n.type === 'notable';
    const r = nodeRadius(n);
    const circle = svgEl('circle', {
      r: r,
      fill: active ? color : (available ? '#1c1c35' : '#0a0a15'),
      stroke: color,
      'stroke-width': active ? 3 : 2,
      opacity: active ? 1 : (available ? 1 : 0.4),
    });
    g.appendChild(circle);
    // Декор типов: Notable — пунктирный обвод, Keystone — двойной толстый обод
    if (n.type === 'notable') {
      g.appendChild(svgEl('circle', { r: r + 5, fill: 'none', stroke: color, 'stroke-width': 1.5, 'stroke-dasharray': '4 3', opacity: active || available ? 0.8 : 0.35 }));
    }
    if (n.type === 'keystone') {
      g.appendChild(svgEl('circle', { r: r + 6, fill: 'none', stroke: color, 'stroke-width': 3, opacity: active || available ? 0.95 : 0.4 }));
      g.appendChild(svgEl('circle', { r: r + 12, fill: 'none', stroke: color, 'stroke-width': 1, opacity: active || available ? 0.6 : 0.25 }));
    }
    const text = svgEl('text', { 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': n.type === 'keystone' ? 26 : big ? 20 : 18, opacity: active || available ? 1 : 0.5 });
    text.textContent = n.emoji;
    g.appendChild(text);
    if (n.maxRank > 1) {
      const rankText = svgEl('text', { 'text-anchor': 'middle', y: r + 13, 'font-size': 12, fill: maxed ? '#10b981' : available ? '#ffb800' : '#9494a8' });
      rankText.textContent = `${rank}/${n.maxRank}`;
      g.appendChild(rankText);
    }
    if (fromItem) {
      const badge = svgEl('text', { 'text-anchor': 'middle', y: r + 14, 'font-size': 11, fill: '#ffd700' });
      badge.textContent = 'из предмета';
      g.appendChild(badge);
    }
    g.addEventListener('mouseenter', e => showNodeTip(n, e));
    g.addEventListener('mousemove', moveNodeTip);
    g.addEventListener('mouseleave', hideNodeTip);
    if (available) {
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => { if (panMoved) return; rankUpNode(n.id); });
    }
    svg.appendChild(g);
  });
}

// ===== Кастомный тултип нод (для компа) =====
function showNodeTip(n, evt) {
  const tip = document.getElementById('nodeTip');
  if (!tip) return;
  const owned = (state.nodeRanks[n.id] || 0) >= n.maxRank;
  const ksItem = getEquippedKeystone();
  const fromItem = !owned && !!ksItem && ksItem.id === n.id;
  const typeName = n.type === 'keystone' ? 'Ключевой' : n.type === 'notable' ? 'Значимый' : '';
  let html = `<div class="nt-head"><span class="nt-name" style="color:${branchColor(n.branch)}">${n.emoji} ${n.name}</span>`;
  if (typeName) html += `<span class="nt-type nt-${n.type}">${typeName}</span>`;
  html += `</div><div class="nt-desc">${n.desc.replace(/^Keystone:\s*/, '')}</div>`;
  if (n.type === 'keystone') {
    html += `<div class="nt-state${owned || fromItem ? ' on' : ''}">${owned ? '✓ Активен — эффект применён' : fromItem ? '✓ Активен — владение предмета (снимется при снятии)' : 'Не взят'}</div>`;
  }
  tip.innerHTML = html;
  tip.style.display = 'block';
  moveNodeTip(evt);
}

function moveNodeTip(evt) {
  const tip = document.getElementById('nodeTip');
  if (!tip || tip.style.display !== 'block') return;
  const pad = 16;
  const r = tip.getBoundingClientRect();
  let x = evt.clientX + pad, y = evt.clientY + pad;
  if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - pad;
  if (y + r.height > window.innerHeight - 8) y = evt.clientY - r.height - pad;
  tip.style.left = `${Math.max(4, x)}px`;
  tip.style.top = `${Math.max(4, y)}px`;
}

function hideNodeTip() {
  const tip = document.getElementById('nodeTip');
  if (tip) tip.style.display = 'none';
}

function updateTreeViewBox() {
  const svg = document.getElementById('treeSvg');
  if (!svg) return;
  const w = 1900 / state.treeZoom;
  const x = 950 - w / 2 + state.treePanX;
  const y = 950 - w / 2 + state.treePanY;
  svg.setAttribute('viewBox', `${x} ${y} ${w} ${w}`);
}

function setTreeZoom(z) {
  state.treeZoom = Math.max(0.4, Math.min(4, z));
  updateTreeViewBox();
  const lbl = document.getElementById('treeZoomLevel');
  if (lbl) lbl.textContent = Math.round(state.treeZoom * 100) + '%';
}

// ===== Панорамирование дерева =====
let panState = null;
let panMoved = false;
