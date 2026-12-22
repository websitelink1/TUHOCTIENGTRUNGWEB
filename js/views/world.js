/* ==================== FIVE ELEMENTS SANDBOX WORLD (NGŨ HÀNH GIA VIÊN) ==================== */
let worldTab = 'build';      // build | shop | cart | inventory
let worldShopCat = 'all';
let worldZoom = 1;
let worldSelectedInvId = null;
let worldSelectedUid = null;
let worldNpcPopup = null;    // { item, lineIdx }

const WORLD_COLS = 14;
const WORLD_ROWS = 9;

function getWorldItem(id) {
  return ((window.DATA.worldShop && window.DATA.worldShop.items) || []).find(x => x.id === id) || null;
}

function getWorldBiome(id) {
  const list = (window.DATA.worldShop && window.DATA.worldShop.biomes) || [];
  return list.find(b => b.id === id) || list[0] || { id: 'wood', name: 'Mộc', icon: '🌿', bg: '#d1fae5', bgNight: '#064e3b', tile: 'rgba(255,255,255,0.4)', tileNight: 'rgba(16,185,129,0.12)', border: 'rgba(5,150,105,0.2)' };
}

function ensureWorldState() {
  if (!state.world || typeof state.world !== 'object') {
    state.world = defaultState().world;
  }
  if (!Array.isArray(state.world.cart)) state.world.cart = [];
  if (!Array.isArray(state.world.placed)) state.world.placed = [];
  if (!state.world.inventory || typeof state.world.inventory !== 'object') state.world.inventory = {};
  return state.world;
}

function getUnplacedCount(itemId) {
  const w = ensureWorldState();
  const owned = Number(w.inventory[itemId] || 0);
  const used = w.placed.filter(p => p.id === itemId).length;
  return Math.max(0, owned - used);
}

function getCartTotals() {
  const w = ensureWorldState();
  let count = 0, total = 0;
  for (const row of w.cart) {
    const it = getWorldItem(row.id);
    if (!it) continue;
    count += row.qty;
    total += it.price * row.qty;
  }
  return { count, total };
}

function addToWorldCart(itemId) {
  const w = ensureWorldState();
  const cur = w.cart.find(c => c.id === itemId);
  if (cur) cur.qty += 1;
  else w.cart.push({ id: itemId, qty: 1 });
  playFxTone(true);
  saveState();
  showToast(`🛒 Đã thêm "${getWorldItem(itemId)?.name || itemId}" vào giỏ hàng!`);
  renderWorld();
}

function checkoutWorldCart() {
  const w = ensureWorldState();
  const { count, total } = getCartTotals();
  if (!count) return showToast('Giỏ hàng đang trống.');
  if ((w.coins || 0) < total) {
    playFxTone(false);
    return showToast(`Chưa đủ Xu! Cần ${total} Xu, bạn có ${w.coins || 0} Xu. Hãy học thêm bài hoặc ôn SRS để nhận Xu!`);
  }
  w.coins -= total;
  for (const row of w.cart) {
    w.inventory[row.id] = (w.inventory[row.id] || 0) + row.qty;
  }
  w.cart = [];
  playFxTone(true);
  saveState();
  showToast(`🎉 Thanh toán thành công ${count} vật phẩm! Đã chuyển vào Kho đồ.`);
  worldTab = 'inventory';
  renderWorld();
}

function renderWorld() {
  const el = document.getElementById('view-world');
  if (!el) return;
  const shop = window.DATA.worldShop;
  if (!shop) { el.innerHTML = `<div class="card">Chưa tải được dữ liệu Thế giới Ngũ Hành.</div>`; return; }

  const w = ensureWorldState();
  const biome = getWorldBiome(w.biome);
  const { count: cartCount, total: cartTotal } = getCartTotals();
  const mult = getStreakMultiplier();
  const canClaimDaily = w.lastDailyClaim !== todayKey();
  const placedSelected = worldSelectedUid ? w.placed.find(p => p.uid === worldSelectedUid) : null;
  const invKeys = Object.keys(w.inventory).filter(k => (w.inventory[k] || 0) > 0);
  const totalOwned = Object.values(w.inventory).reduce((s, n) => s + (Number(n) || 0), 0);

  // Build world header HUD
  const hud = `
    <div class="world-hud card mb-3">
      <div class="row" style="gap:10px">
        <span class="stat-pill" style="background:var(--gold-soft);color:var(--gold);border-color:transparent">
          🪙 <strong>${w.coins || 0} Xu</strong>
        </span>
        <span class="badge badge-red">Hệ số chuỗi: ${mult}x</span>
        <span class="badge badge-green">${w.placed.length} đang đặt · ${totalOwned} sở hữu</span>
      </div>
      <div class="row" style="gap:8px">
        <button id="w-daily-btn" class="btn btn-sm ${canClaimDaily ? 'btn-accent' : 'btn-ghost'}" ${canClaimDaily ? '' : 'disabled'}>
          ${canClaimDaily ? `🎁 Nhận +${Math.round(25 * mult)} Xu hôm nay` : '✓ Đã nhận thưởng ngày'}
        </button>
        <button id="w-daynight-btn" class="chip-btn">${w.nightMode ? '🌙 Đêm' : '☀️ Ngày'}</button>
        <button id="w-veh-btn" class="chip-btn">${w.vehiclesActive ? '🚗 Xe: Chạy' : '⏸ Xe: Dừng'}</button>
      </div>
    </div>

    <div class="row-between mb-3">
      <div class="subtabs">
        <button class="subtab ${worldTab === 'build' ? 'active' : ''}" data-wtab="build">🏗️ Xây dựng</button>
        <button class="subtab ${worldTab === 'shop' ? 'active' : ''}" data-wtab="shop">🏪 Cửa hàng</button>
        <button class="subtab ${worldTab === 'cart' ? 'active' : ''}" data-wtab="cart">🛒 Giỏ hàng (${cartCount})</button>
        <button class="subtab ${worldTab === 'inventory' ? 'active' : ''}" data-wtab="inventory">🎒 Kho đồ (${totalOwned})</button>
      </div>
      <div class="row" style="gap:6px">
        ${shop.biomes.map(b => `
          <button class="chip-btn w-biome-btn ${w.biome === b.id ? 'chip-active' : ''}" data-biome="${escapeHtml(b.id)}" title="${escapeHtml(b.desc)}">
            ${escapeHtml(b.icon)} ${escapeHtml(b.element)}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  // World open canvas (always visible in build & inventory modes)
  let stageHtml = '';
  if (worldTab === 'build' || worldTab === 'inventory') {
    const gridCells = [];
    for (let y = 0; y < WORLD_ROWS; y++) {
      for (let x = 0; x < WORLD_COLS; x++) {
        const itemPlaced = w.placed.find(p => p.x === x && p.y === y);
        const itemDef = itemPlaced ? getWorldItem(itemPlaced.id) : null;
        const isSel = itemPlaced && itemPlaced.uid === worldSelectedUid;
        const animCls = itemDef?.animated ? 'w-pet-anim' : (itemDef?.vehicle && w.vehiclesActive ? 'w-veh-anim' : '');
        gridCells.push(`
          <div class="w-tile ${isSel ? 'selected' : ''}" data-x="${x}" data-y="${y}" title="${itemDef ? `${escapeHtml(itemDef.name)} (${escapeHtml(itemDef.zh)})` : `Ô (${x + 1},${y + 1})`}">
            ${itemDef ? `
              <span class="w-sprite ${animCls} ${itemPlaced.flip ? 'flipped' : ''}" data-uid="${escapeHtml(itemPlaced.uid)}">
                ${escapeHtml(itemDef.icon)}
              </span>
              ${itemDef.npc ? `<span class="w-npc-dot" title="Bấm để trò chuyện">💬</span>` : ''}
            ` : ''}
          </div>
        `);
      }
    }

    const activeInvItem = worldSelectedInvId ? getWorldItem(worldSelectedInvId) : null;
    const placedDef = placedSelected ? getWorldItem(placedSelected.id) : null;

    stageHtml = `
      <div class="card mb-3" style="padding:14px">
        <div class="row-between mb-2">
          <div>
            <strong style="font-size:0.92rem">${escapeHtml(biome.icon)} ${escapeHtml(biome.name)}</strong>
            <span class="muted" style="margin-left:8px">${escapeHtml(biome.desc)}</span>
          </div>
          <div class="row" style="gap:6px">
            <button class="chip-btn w-zoom-btn" data-z="0.8">80%</button>
            <button class="chip-btn w-zoom-btn ${worldZoom === 1 ? 'chip-active' : ''}" data-z="1">100%</button>
            <button class="chip-btn w-zoom-btn" data-z="1.15">115%</button>
            <button id="w-visit-preset" class="chip-btn" title="Tải mẫu Biệt Viện">✨ Mẫu đẹp</button>
          </div>
        </div>

        ${activeInvItem ? `
          <div class="feedback-box ok mb-2" style="margin-top:0">
            Đang chọn đặt: <strong>${escapeHtml(activeInvItem.icon)} ${escapeHtml(activeInvItem.name)}</strong> (${getUnplacedCount(activeInvItem.id)} chưa đặt) — Bấm vào ô trống trên bản đồ để đặt!
            <button id="w-cancel-place" class="btn btn-sm btn-ghost" style="margin-left:8px">Hủy chọn</button>
          </div>` : ''}

        ${placedDef ? `
          <div class="row-between mb-2" style="padding:9px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
            <span style="font-size:0.85rem">Đang chọn: <strong>${escapeHtml(placedDef.icon)} ${escapeHtml(placedDef.name)}</strong> · <span class="font-hanzi">${escapeHtml(placedDef.zh)}</span> (${escapeHtml(placedDef.py)})</span>
            <div class="row" style="gap:6px">
              <button id="w-speak-item" class="btn btn-sm btn-ghost">🔊 Nghe</button>
              <button id="w-flip-item" class="btn btn-sm btn-ghost">↔ Lật</button>
              ${placedDef.npc ? `<button id="w-talk-npc" class="btn btn-sm btn-accent">💬 Trò chuyện</button>` : ''}
              <button id="w-remove-item" class="btn btn-sm btn-danger">Cất vào kho</button>
            </div>
          </div>` : ''}

        ${worldNpcPopup ? `
          <div class="card mb-2" style="background:var(--primary-soft);border-color:color-mix(in srgb,var(--primary) 30%,transparent);padding:12px 14px">
            <div class="row-between">
              <strong>${escapeHtml(worldNpcPopup.item.icon)} ${escapeHtml(worldNpcPopup.item.name)} nói:</strong>
              <button id="w-npc-close" class="icon-btn-sm">✕</button>
            </div>
            <div class="font-hanzi mt-1" style="font-size:1.15rem;font-weight:700">${escapeHtml(worldNpcPopup.line.zh)}</div>
            <div style="font-size:0.84rem;color:var(--primary);font-weight:600">${escapeHtml(worldNpcPopup.line.py)}</div>
            <div class="muted">${escapeHtml(worldNpcPopup.line.vi)}</div>
            <div class="row mt-2" style="gap:6px">
              <button id="w-npc-speak" class="btn btn-sm btn-primary">🔊 Nghe phát âm</button>
              <button id="w-npc-next" class="btn btn-sm btn-ghost">Câu khác →</button>
            </div>
          </div>` : ''}

        <div class="world-viewport">
          <div class="world-board ${w.gridSnap ? 'show-grid' : ''}" style="background:${w.nightMode ? biome.bgNight : biome.bg};--w-tile-bg:${w.nightMode ? biome.tileNight : biome.tile};--w-tile-bd:${biome.border};transform:scale(${worldZoom});transform-origin:top left">
            ${gridCells.join('')}
          </div>
        </div>
        <div class="muted mt-2" style="font-size:0.75rem">💡 Mẹo: Học 1 bài giảng hoặc ôn SRS để nhận Xu (tự nhân theo chuỗi ngày học liên tiếp). Bấm vào nhân vật để luyện giao tiếp tiếng Trung!</div>
      </div>
    `;
  }

  // Lower panel depending on tab
  let panelHtml = '';
  if (worldTab === 'build' || worldTab === 'inventory') {
    panelHtml = `
      <div class="card">
        <div class="row-between mb-2">
          <strong style="font-size:0.94rem">🎒 Kho đồ của bạn (bấm chọn để đặt lên thế giới)</strong>
          <button class="btn btn-sm btn-primary" data-wtab="shop">+ Mua thêm vật phẩm</button>
        </div>
        ${invKeys.length ? `
          <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(135px,1fr));gap:10px">
            ${invKeys.map(id => {
              const it = getWorldItem(id);
              if (!it) return '';
              const avail = getUnplacedCount(id);
              const sel = worldSelectedInvId === id;
              return `
                <button class="card card-hover w-inv-btn ${sel ? 'selected-card' : ''}" data-invid="${escapeHtml(id)}" style="padding:10px;text-align:center;cursor:pointer;${sel ? 'border-color:var(--primary);background:var(--primary-soft)' : ''}">
                  <div style="font-size:1.75rem">${escapeHtml(it.icon)}</div>
                  <div style="font-size:0.8rem;font-weight:700;margin-top:3px">${escapeHtml(it.name)}</div>
                  <div class="muted" style="font-size:0.72rem">${escapeHtml(it.zh)} · Còn ${avail}/${w.inventory[id]}</div>
                </button>
              `;
            }).join('')}
          </div>
        ` : `<p class="muted">Kho đồ đang trống. Hãy ghé Cửa hàng để mua sắm bằng Xu học tập!</p>`}
      </div>
    `;
  } else if (worldTab === 'shop') {
    const items = shop.items.filter(it => worldShopCat === 'all' || it.cat === worldShopCat);
    panelHtml = `
      <div class="card">
        <div class="row mb-3" style="gap:6px">
          ${shop.categories.map(c => `<button class="chip-btn w-cat-btn ${worldShopCat === c.id ? 'chip-active' : ''}" data-cat="${escapeHtml(c.id)}">${escapeHtml(c.icon)} ${escapeHtml(c.name)}</button>`).join('')}
        </div>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:12px">
          ${items.map(it => {
            const owned = w.inventory[it.id] || 0;
            return `
              <div class="card" style="padding:14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;background:var(--surface-2)">
                <div style="text-align:center">
                  <div style="font-size:2.3rem">${escapeHtml(it.icon)}</div>
                  <div style="font-weight:700;font-size:0.88rem;margin-top:4px">${escapeHtml(it.name)}</div>
                  <div class="font-hanzi" style="font-size:0.84rem;color:var(--primary)">${escapeHtml(it.zh)} · ${escapeHtml(it.py)}</div>
                  ${owned ? `<span class="badge badge-green mt-1">Đang có: ${owned}</span>` : ''}
                </div>
                <div class="row-between" style="padding-top:8px;border-top:1px solid var(--border)">
                  <strong style="color:var(--gold);font-size:0.86rem">🪙 ${it.price}</strong>
                  <button class="btn btn-sm btn-primary w-add-cart" data-id="${escapeHtml(it.id)}">+ Giỏ</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (worldTab === 'cart') {
    panelHtml = `
      <div class="card" style="max-width:680px;margin:0 auto">
        <div class="row-between mb-3">
          <h3 style="margin:0">🛒 Giỏ hàng (${cartCount} vật phẩm)</h3>
          <span class="stat-pill" style="background:var(--gold-soft);color:var(--gold)">Số dư: ${w.coins || 0} Xu</span>
        </div>
        ${w.cart.length ? `
          <div class="stack">
            ${w.cart.map(row => {
              const it = getWorldItem(row.id);
              if (!it) return '';
              return `
                <div class="dialogue-line" style="justify-content:space-between;align-items:center">
                  <div class="row" style="gap:10px">
                    <span style="font-size:1.7rem">${escapeHtml(it.icon)}</span>
                    <div>
                      <strong>${escapeHtml(it.name)}</strong>
                      <div class="muted">${escapeHtml(it.zh)} · 🪙 ${it.price} / cái</div>
                    </div>
                  </div>
                  <div class="row" style="gap:6px">
                    <button class="icon-btn-sm w-cart-dec" data-id="${escapeHtml(it.id)}">−</button>
                    <strong>${row.qty}</strong>
                    <button class="icon-btn-sm w-cart-inc" data-id="${escapeHtml(it.id)}">+</button>
                    <strong style="min-width:56px;text-align:right;color:var(--gold)">🪙 ${it.price * row.qty}</strong>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <div class="row-between mt-3" style="padding-top:14px;border-top:1px solid var(--border)">
            <div>
              <div class="muted">Tổng thanh toán</div>
              <strong style="font-size:1.3rem;color:var(--gold)">🪙 ${cartTotal} Xu</strong>
            </div>
            <button id="w-checkout-btn" class="btn btn-accent btn-lg">Thanh toán ngay</button>
          </div>
        ` : `<div style="text-align:center;padding:34px"><p class="muted">Giỏ hàng đang trống.</p><button class="btn btn-primary mt-2" data-wtab="shop">Vào cửa hàng mua sắm</button></div>`}
      </div>
    `;
  }

  el.innerHTML = hud + stageHtml + panelHtml;

  // Bind HUD & tabs
  el.querySelectorAll('[data-wtab]').forEach(b => b.onclick = () => { worldTab = b.dataset.wtab; renderWorld(); });
  el.querySelectorAll('.w-biome-btn').forEach(b => b.onclick = () => { w.biome = b.dataset.biome; saveState(); renderWorld(); });
  el.querySelector('#w-daynight-btn').onclick = () => { w.nightMode = !w.nightMode; saveState(); renderWorld(); };
  el.querySelector('#w-veh-btn').onclick = () => { w.vehiclesActive = !w.vehiclesActive; saveState(); renderWorld(); };
  el.querySelector('#w-daily-btn')?.addEventListener('click', () => {
    if (w.lastDailyClaim === todayKey()) return;
    const reward = Math.round(25 * getStreakMultiplier());
    w.coins = (w.coins || 0) + reward;
    w.totalEarned = (w.totalEarned || 0) + reward;
    w.lastDailyClaim = todayKey();
    recordStudyActivity(1);
    playFxTone(true);
    saveState();
    showToast(`🎁 Nhận thành công +${reward} Xu thưởng hằng ngày!`);
    renderWorld();
  });

  // Grid & zoom handlers
  el.querySelectorAll('.w-zoom-btn').forEach(b => b.onclick = () => { worldZoom = parseFloat(b.dataset.z) || 1; renderWorld(); });
  el.querySelector('#w-cancel-place')?.addEventListener('click', () => { worldSelectedInvId = null; renderWorld(); });
  el.querySelector('#w-visit-preset')?.addEventListener('click', () => {
    if (confirm('Áp dụng bố cục mẫu "Biệt Viện Ngũ Hành" (chỉ đặt các vật phẩm bạn đang có sẵn trong kho)?')) {
      w.biome = 'fire';
      renderWorld();
      showToast('Đã chuyển sang cảnh quan Biệt Viện Xích Dương! Hãy mua thêm vật phẩm để lấp đầy sân.');
    }
  });

  el.querySelectorAll('.w-tile').forEach(tile => tile.onclick = () => {
    const x = parseInt(tile.dataset.x, 10);
    const y = parseInt(tile.dataset.y, 10);
    const existing = w.placed.find(p => p.x === x && p.y === y);

    if (worldSelectedInvId) {
      if (existing) {
        worldSelectedUid = existing.uid;
        showToast('Ô này đã có vật phẩm. Hãy chọn ô trống khác hoặc cất vật phẩm cũ.');
        renderWorld();
        return;
      }
      if (getUnplacedCount(worldSelectedInvId) <= 0) {
        worldSelectedInvId = null;
        return showToast('Bạn đã đặt hết vật phẩm này. Hãy mua thêm ở Cửa hàng!');
      }
      w.placed.push({ uid: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, id: worldSelectedInvId, x, y, flip: false });
      playFxTone(true);
      if (getUnplacedCount(worldSelectedInvId) <= 0) worldSelectedInvId = null;
      saveState();
      renderWorld();
      return;
    }

    if (existing) {
      worldSelectedUid = existing.uid;
      const def = getWorldItem(existing.id);
      if (def?.npc && def.lines?.length) {
        worldNpcPopup = { item: def, lineIdx: 0, line: def.lines[0] };
      } else {
        worldNpcPopup = null;
      }
    } else {
      worldSelectedUid = null;
      worldNpcPopup = null;
    }
    renderWorld();
  });

  // Selected placed item actions
  el.querySelector('#w-speak-item')?.addEventListener('click', (e) => {
    if (placedDef) window.AudioEngine.speak(placedDef.zh, { btn: e.currentTarget });
  });
  el.querySelector('#w-flip-item')?.addEventListener('click', () => {
    if (placedSelected) { placedSelected.flip = !placedSelected.flip; saveState(); renderWorld(); }
  });
  el.querySelector('#w-remove-item')?.addEventListener('click', () => {
    if (!placedSelected) return;
    w.placed = w.placed.filter(p => p.uid !== placedSelected.uid);
    worldSelectedUid = null;
    worldNpcPopup = null;
    saveState();
    renderWorld();
  });
  el.querySelector('#w-talk-npc')?.addEventListener('click', () => {
    if (placedDef?.npc && placedDef.lines?.length) {
      worldNpcPopup = { item: placedDef, lineIdx: 0, line: placedDef.lines[0] };
      renderWorld();
    }
  });
  el.querySelector('#w-npc-close')?.addEventListener('click', () => { worldNpcPopup = null; renderWorld(); });
  el.querySelector('#w-npc-speak')?.addEventListener('click', (e) => {
    if (worldNpcPopup) window.AudioEngine.speak(worldNpcPopup.line.zh, { btn: e.currentTarget });
  });
  el.querySelector('#w-npc-next')?.addEventListener('click', () => {
    if (!worldNpcPopup) return;
    const nxt = (worldNpcPopup.lineIdx + 1) % worldNpcPopup.item.lines.length;
    worldNpcPopup.lineIdx = nxt;
    worldNpcPopup.line = worldNpcPopup.item.lines[nxt];
    renderWorld();
  });

  // Inventory, shop & cart actions
  el.querySelectorAll('.w-inv-btn').forEach(b => b.onclick = () => {
    const id = b.dataset.invid;
    if (getUnplacedCount(id) <= 0) return showToast('Bạn đã đặt hết số lượng hiện có.');
    worldSelectedInvId = worldSelectedInvId === id ? null : id;
    worldSelectedUid = null;
    renderWorld();
  });
  el.querySelectorAll('.w-cat-btn').forEach(b => b.onclick = () => { worldShopCat = b.dataset.cat; renderWorld(); });
  el.querySelectorAll('.w-add-cart').forEach(b => b.onclick = () => addToWorldCart(b.dataset.id));
  el.querySelectorAll('.w-cart-inc').forEach(b => b.onclick = () => {
    const row = w.cart.find(c => c.id === b.dataset.id);
    if (row) row.qty++;
    saveState(); renderWorld();
  });
  el.querySelectorAll('.w-cart-dec').forEach(b => b.onclick = () => {
    const row = w.cart.find(c => c.id === b.dataset.id);
    if (row) { row.qty--; if (row.qty <= 0) w.cart = w.cart.filter(c => c.id !== b.dataset.id); }
    saveState(); renderWorld();
  });
  el.querySelector('#w-checkout-btn')?.addEventListener('click', checkoutWorldCart);
}
