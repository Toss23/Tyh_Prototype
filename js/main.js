// ===== Старт: инициализация и запуск =====
// ===== Старт =====
function init() {
  layoutTree();
  if (!loadState()) {
    resetGame();
  } else {
    renderAll();
    log('💾 Прогресс загружен', 'info');
  }
  document.getElementById('clickBtn').addEventListener('click', clickAction);
  document.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  initStatTips();
  document.getElementById('prevDummy').addEventListener('click', () => switchDummy(-1));
  document.getElementById('nextDummy').addEventListener('click', () => switchDummy(1));
  document.getElementById('resetBtn').addEventListener('click', () => {
    if (confirm('Сбросить прогресс?')) { logs.length = 0; resetGame(); }
  });
  const asEnabled = document.getElementById('autosellEnabled');
  const asRarity = document.getElementById('autosellRarity');
  asEnabled.checked = state.autosell.enabled;
  asRarity.value = state.autosell.rarity;
  asEnabled.addEventListener('change', e => { state.autosell.enabled = e.target.checked; saveState(); });
  asRarity.addEventListener('change', e => { state.autosell.rarity = e.target.value; saveState(); });
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      clickAction();
    }
  });
  document.getElementById('treeZoomIn').addEventListener('click', () => setTreeZoom(state.treeZoom + 0.2));
  document.getElementById('treeZoomOut').addEventListener('click', () => setTreeZoom(state.treeZoom - 0.2));
  const respecBtn = document.getElementById('respecBtn');
  if (respecBtn) respecBtn.addEventListener('click', respecTree);
  const treeSvgEl = document.getElementById('treeSvg');
  treeSvgEl.addEventListener('wheel', (e) => {
    e.preventDefault();
    setTreeZoom(state.treeZoom + (e.deltaY > 0 ? -0.15 : 0.15));
  }, { passive: false });

  treeSvgEl.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    panState = { startX: e.clientX, startY: e.clientY, panX: state.treePanX, panY: state.treePanY };
    panMoved = false;
    treeSvgEl.style.cursor = 'grabbing';
    e.preventDefault();
  });
  window.addEventListener('mousemove', e => {
    if (!panState) return;
    const dx = e.clientX - panState.startX;
    const dy = e.clientY - panState.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) panMoved = true;
    const rect = treeSvgEl.getBoundingClientRect();
    const scale = (1900 / state.treeZoom) / rect.width;
    state.treePanX = panState.panX - dx * scale;
    state.treePanY = panState.panY - dy * scale;
    updateTreeViewBox();
  });
  window.addEventListener('mouseup', () => {
    if (!panState) return;
    panState = null;
    treeSvgEl.style.cursor = '';
    setTimeout(() => { panMoved = false; }, 0);
  });

  treeSvgEl.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    panState = { startX: e.touches[0].clientX, startY: e.touches[0].clientY, panX: state.treePanX, panY: state.treePanY };
    panMoved = false;
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    if (!panState || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - panState.startX;
    const dy = e.touches[0].clientY - panState.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) panMoved = true;
    const rect = treeSvgEl.getBoundingClientRect();
    const scale = (1900 / state.treeZoom) / rect.width;
    state.treePanX = panState.panX - dx * scale;
    state.treePanY = panState.panY - dy * scale;
    updateTreeViewBox();
    if (panMoved) e.preventDefault();
  }, { passive: false });
  window.addEventListener('touchend', () => {
    if (!panState) return;
    panState = null;
    setTimeout(() => { panMoved = false; }, 0);
  });

  updateTreeViewBox();
  window.addEventListener('beforeunload', saveState);
  requestAnimationFrame(tick);
}

init();