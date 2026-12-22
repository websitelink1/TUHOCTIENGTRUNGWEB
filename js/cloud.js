/* ==================== SUPABASE CLOUD SYNC & AUTH ====================
 * Keeps backward compatibility with your existing `han_ngu_accounts` table
 * so existing accounts/progress never disappear, while cleanly supporting
 * hardened Supabase Auth (see supabase/schema_v2_auth.sql).
 */
const DEFAULT_CLOUD_CONFIG = {
  url: 'https://owfxtdmikhvebevadkoo.supabase.co',
  anonKey: 'sb_publishable_YX7CgXYlmcpBeYB7vw5Chg_pIZk-UQQ'
};
let _cloudSyncTimer = null;

function normalizeSupabaseUrl(u) {
  return String(u || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '');
}

function getCloudConfig() {
  if (DEFAULT_CLOUD_CONFIG.url && DEFAULT_CLOUD_CONFIG.anonKey) {
    return { url: normalizeSupabaseUrl(DEFAULT_CLOUD_CONFIG.url), anonKey: DEFAULT_CLOUD_CONFIG.anonKey.trim() };
  }
  return null;
}

function isCloudEnabled() {
  return !!getCloudConfig();
}

async function sha256Hex(str) {
  try {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(str);
      const hash = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch (e) {}
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'fb_' + (h >>> 0).toString(16);
}

async function cloudFetch(path, options = {}) {
  const cfg = getCloudConfig();
  if (!cfg) throw new Error('Chưa cấu hình Đám mây');
  const headers = {
    apikey: cfg.anonKey,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (cfg.anonKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + cfg.anonKey;
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, { ...options, headers });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}: ${txt.slice(0, 120)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function cloudPushCurrentUser(silent = true) {
  if (!currentUser || !isCloudEnabled()) return false;
  const acc = accounts[currentUser];
  if (!acc) return false;
  try {
    const pwdHash = acc.passwordHash || await sha256Hex(acc.password || '');
    acc.passwordHash = pwdHash;
    // Strip plaintext password if present in older local records
    if (acc.password) { delete acc.password; saveAccounts(); }
    await cloudFetch('han_ngu_accounts?on_conflict=username', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        username: currentUser,
        display_name: acc.displayName || currentUser,
        password_hash: pwdHash,
        state,
        updated_at: new Date().toISOString()
      })
    });
    if (!silent) showToast('☁️ Đã đồng bộ tiến trình lên Đám mây!');
    return true;
  } catch (err) {
    if (!silent) showToast('Không thể đồng bộ: ' + err.message);
    return false;
  }
}

async function cloudPullCurrentUser(silent = true) {
  if (!currentUser || !isCloudEnabled()) return false;
  try {
    const rows = await cloudFetch(`han_ngu_accounts?username=eq.${encodeURIComponent(currentUser)}&select=*`);
    if (rows && rows.length && rows[0].state) {
      state = mergeState(rows[0].state);
      localStorage.setItem(progressKeyFor(currentUser), JSON.stringify(state));
      applyPreferences();
      updateShellMetrics();
      if (typeof renderActiveView === 'function') renderActiveView();
      if (!silent) showToast('☁️ Đã tải dữ liệu mới nhất!');
      return true;
    }
    return false;
  } catch (e) {
    if (!silent) showToast('Lỗi tải dữ liệu Đám mây.');
    return false;
  }
}

function scheduleCloudSync() {
  if (!currentUser || !isCloudEnabled()) return;
  clearTimeout(_cloudSyncTimer);
  _cloudSyncTimer = setTimeout(() => cloudPushCurrentUser(true), 1400);
}

/* ---- Auth Modal UI ---- */
let _authTab = 'login';
function openAuthModal(tab = 'login') {
  _authTab = tab;
  renderAuthModalBody();
  document.getElementById('auth-modal').classList.remove('hidden');
  if (window.lucide) lucide.createIcons();
}

function renderAuthModalBody() {
  const body = document.getElementById('auth-modal-body');
  if (!body) return;
  if (currentUser && accounts[currentUser]) {
    const acc = accounts[currentUser];
    body.innerHTML = `
      <div class="card" style="background:var(--surface-2);text-align:center">
        <div class="avatar-dot" style="width:54px;height:54px;font-size:1.3rem;margin:0 auto 10px">${escapeHtml((acc.displayName || currentUser).charAt(0).toUpperCase())}</div>
        <h3 style="margin:0">${escapeHtml(acc.displayName || currentUser)}</h3>
        <p class="muted" style="margin:2px 0 10px">@${escapeHtml(currentUser)}</p>
        <span class="badge badge-green">${isCloudEnabled() ? '☁️ Đã kết nối Supabase' : '💾 Lưu cục bộ'}</span>
      </div>
      <div class="grid grid-2 mt-2">
        <button id="auth-sync-now" class="btn btn-primary">Đẩy lên Đám mây</button>
        <button id="auth-pull-now" class="btn btn-ghost">Tải về máy này</button>
      </div>
      <button id="auth-logout-btn" class="btn btn-danger w-full mt-2">Đăng xuất</button>
      <p class="muted mt-2" style="font-size:0.74rem">Lưu ý bảo mật: Bảng <code>han_ngu_accounts</code> hiện tại phục vụ tương thích tài khoản cũ. Bạn có thể nâng cấp sang Supabase Auth theo tệp <code>supabase/schema_v2_auth.sql</code> để bảo vệ dữ liệu từng người dùng.</p>
    `;
    document.getElementById('auth-sync-now').onclick = () => cloudPushCurrentUser(false);
    document.getElementById('auth-pull-now').onclick = () => cloudPullCurrentUser(false);
    document.getElementById('auth-logout-btn').onclick = () => {
      currentUser = null;
      saveAccounts();
      loadState();
      applyPreferences();
      updateShellMetrics();
      document.getElementById('auth-modal').classList.add('hidden');
      if (typeof renderActiveView === 'function') renderActiveView();
      showToast('Đã đăng xuất.');
    };
    return;
  }

  const savedUsers = Object.keys(accounts);
  body.innerHTML = `
    <div class="subtabs w-full mb-3" style="display:grid;grid-template-columns:1fr 1fr">
      <button class="subtab ${_authTab === 'login' ? 'active' : ''}" id="auth-tab-login">Đăng nhập</button>
      <button class="subtab ${_authTab === 'register' ? 'active' : ''}" id="auth-tab-register">Đăng ký mới</button>
    </div>
    <form id="auth-form" class="stack">
      ${_authTab === 'register' ? `<div><label class="muted">Tên hiển thị</label><input id="auth-display" class="input mt-1" placeholder="Ví dụ: Minh Anh" required /></div>` : ''}
      <div><label class="muted">Tên đăng nhập (không dấu, không khoảng trắng)</label><input id="auth-username" class="input mt-1" placeholder="minhanh" required /></div>
      <div><label class="muted">Mật khẩu</label><input id="auth-password" type="password" class="input mt-1" placeholder="Tối thiểu 4 ký tự" minlength="4" required /></div>
      <div id="auth-err" class="feedback-box err hidden"></div>
      <button type="submit" class="btn btn-primary w-full">${_authTab === 'login' ? 'Đăng nhập' : 'Tạo tài khoản'}</button>
    </form>
    ${savedUsers.length ? `
      <div class="mt-3">
        <span class="muted">Tài khoản trên máy này:</span>
        <div class="row mt-1">${savedUsers.map(u => `<button type="button" class="chip-btn quick-user-btn" data-user="${escapeHtml(u)}">@${escapeHtml(u)}</button>`).join('')}</div>
      </div>` : ''}
  `;
  document.getElementById('auth-tab-login').onclick = () => { _authTab = 'login'; renderAuthModalBody(); };
  document.getElementById('auth-tab-register').onclick = () => { _authTab = 'register'; renderAuthModalBody(); };
  body.querySelectorAll('.quick-user-btn').forEach(b => b.onclick = () => {
    document.getElementById('auth-username').value = b.dataset.user;
    document.getElementById('auth-password').focus();
  });

  document.getElementById('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('auth-err');
    errEl.classList.add('hidden');
    const uname = document.getElementById('auth-username').value.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const pwd = document.getElementById('auth-password').value;
    if (!uname) { errEl.textContent = 'Tên đăng nhập không hợp lệ.'; errEl.classList.remove('hidden'); return; }
    const pwdHash = await sha256Hex(pwd);

    try {
      if (_authTab === 'register') {
        const displayName = (document.getElementById('auth-display')?.value || uname).trim();
        if (isCloudEnabled()) {
          const exists = await cloudFetch(`han_ngu_accounts?username=eq.${encodeURIComponent(uname)}&select=username`);
          if (exists && exists.length) throw new Error('Tên đăng nhập đã tồn tại trên Đám mây.');
          await cloudFetch('han_ngu_accounts', {
            method: 'POST',
            headers: { Prefer: 'return=minimal' },
            body: JSON.stringify({ username: uname, display_name: displayName, password_hash: pwdHash, state: defaultState(), updated_at: new Date().toISOString() })
          });
        } else if (accounts[uname]) {
          throw new Error('Tên đăng nhập đã tồn tại.');
        }
        accounts[uname] = { displayName, passwordHash: pwdHash };
        currentUser = uname;
        state = mergeState(state);
        saveAccounts();
        saveState();
        showToast(`🎉 Chào mừng ${displayName}!`);
      } else {
        if (isCloudEnabled()) {
          const rows = await cloudFetch(`han_ngu_accounts?username=eq.${encodeURIComponent(uname)}&select=*`);
          if (rows && rows.length) {
            if (rows[0].password_hash !== pwdHash) throw new Error('Sai mật khẩu.');
            accounts[uname] = { displayName: rows[0].display_name || uname, passwordHash: pwdHash };
            currentUser = uname;
            state = mergeState(rows[0].state);
            saveAccounts();
            localStorage.setItem(progressKeyFor(uname), JSON.stringify(state));
          } else if (accounts[uname] && (accounts[uname].passwordHash === pwdHash || accounts[uname].password === pwd)) {
            currentUser = uname;
            loadState();
            saveAccounts();
            await cloudPushCurrentUser(true);
          } else {
            throw new Error('Không tìm thấy tài khoản.');
          }
        } else {
          const acc = accounts[uname];
          if (!acc || (acc.passwordHash !== pwdHash && acc.password !== pwd)) throw new Error('Sai tài khoản hoặc mật khẩu.');
          currentUser = uname;
          loadState();
          saveAccounts();
        }
        showToast(`👋 Xin chào ${accounts[currentUser].displayName || currentUser}!`);
      }
      applyPreferences();
      updateShellMetrics();
      document.getElementById('auth-modal').classList.add('hidden');
      if (typeof renderActiveView === 'function') renderActiveView();
    } catch (err) {
      errEl.textContent = err.message || 'Lỗi xác thực.';
      errEl.classList.remove('hidden');
    }
  };
}
