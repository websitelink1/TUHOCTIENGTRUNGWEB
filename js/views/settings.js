/* ==================== SETTINGS, AUDIO DIAGNOSTICS & FESTIVE THEMES ==================== */
function renderSettings() {
  const el = document.getElementById('view-settings');
  if (!el) return;
  const fests = window.DATA.festivals || {};
  const festEntries = Object.entries(fests);
  if (!fests.auto) festEntries.unshift(['auto', { icon: '🔄', name: 'Tự động theo ngày lễ' }]);
  const currentFest = state.settings.festivalTheme || 'auto';
  const zhVoice = window.AudioEngine.findChineseVoice();
  const mp3Count = (window.DATA.listening || []).filter(x => x.audioPath).length;

  el.innerHTML = `
    <div class="grid grid-2" style="align-items:start">
      <div class="stack">
        <div class="card">
          <h3 style="margin:0 0 12px;font-size:1rem">⚙️ Tùy chọn học tập & Giao diện</h3>
          <div class="stack">
            <div class="row-between">
              <label for="st-theme" style="font-size:0.86rem">Chế độ màu</label>
              <select id="st-theme" class="select" style="width:160px">
                <option value="light" ${state.settings.theme === 'light' ? 'selected' : ''}>Sáng (Paper)</option>
                <option value="dark" ${state.settings.theme === 'dark' ? 'selected' : ''}>Tối (Obsidian)</option>
              </select>
            </div>
            <div class="row-between">
              <label for="st-goal" style="font-size:0.86rem">Mục tiêu XP mỗi ngày</label>
              <input id="st-goal" type="number" class="input" style="width:120px" min="20" max="1000" step="10" value="${state.settings.dailyGoal || 100}" />
            </div>
            <div class="row-between">
              <label for="st-scale" style="font-size:0.86rem">Cỡ chữ Hán</label>
              <select id="st-scale" class="select" style="width:160px">
                <option value="0.9" ${Number(state.settings.hanziScale) === 0.9 ? 'selected' : ''}>Nhỏ gọn</option>
                <option value="1" ${Number(state.settings.hanziScale) === 1 ? 'selected' : ''}>Tiêu chuẩn</option>
                <option value="1.15" ${Number(state.settings.hanziScale) === 1.15 ? 'selected' : ''}>Lớn rõ nét</option>
              </select>
            </div>
            <label class="row-between" style="cursor:pointer;font-size:0.86rem">
              <span>Ngôn ngữ giao diện (VI / EN)</span>
              <select id="st-lang" class="select" style="width:160px">
                <option value="vi" ${state.settings.uiLang !== 'en' ? 'selected' : ''}>Tiếng Việt</option>
                <option value="en" ${state.settings.uiLang === 'en' ? 'selected' : ''}>English</option>
              </select>
            </label>
            <label class="row-between" style="cursor:pointer;font-size:0.86rem">
              <span>Luôn hiển thị Pinyin mặt trước thẻ</span>
              <input id="st-pinyin" type="checkbox" ${state.settings.autoPinyin ? 'checked' : ''} />
            </label>
            <label class="row-between" style="cursor:pointer;font-size:0.86rem">
              <span>Hiển thị nghĩa tiếng Việt</span>
              <input id="st-meaning" type="checkbox" ${state.settings.showMeaning !== false ? 'checked' : ''} />
            </label>
            <label class="row-between" style="cursor:pointer;font-size:0.86rem">
              <span>Tự động đọc khi chuyển Flashcard</span>
              <input id="st-autospeak" type="checkbox" ${state.settings.autoSpeakFc ? 'checked' : ''} />
            </label>
            <label class="row-between" style="cursor:pointer;font-size:0.86rem">
              <span>Âm thanh phản hồi đúng / sai</span>
              <input id="st-sfx" type="checkbox" ${state.settings.sfx ? 'checked' : ''} />
            </label>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px;font-size:1rem">🔊 Chẩn đoán & Nguồn phát âm tiếng Trung</h3>
          <div id="audio-diag-box" style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);font-size:0.82rem;margin-bottom:10px">
            ${zhVoice
              ? `✅ Đã nhận giọng tiếng Trung trên máy: <strong>${escapeHtml(zhVoice.name)}</strong> (${escapeHtml(zhVoice.lang)}) · ${mp3Count} file MP3 Offline sẵn sàng.`
              : `⚠️ Trình duyệt chưa có giọng <code>zh-CN</code> cài sẵn. Hệ thống sẽ ưu tiên ${mp3Count} file MP3 Offline, sau đó Gemini TTS (nếu bật) hoặc dự phòng trực tuyến (chậm hơn). Khuyên dùng Microsoft Edge hoặc chạy script tạo MP3.`}
          </div>
          <div class="row-between mb-2">
            <label for="st-audio-mode" style="font-size:0.86rem">Chế độ phát âm</label>
            <select id="st-audio-mode" class="select" style="width:190px">
              <option value="auto" ${state.settings.audioMode === 'auto' ? 'selected' : ''}>Tự động (Ưu tiên MP3)</option>
              <option value="gemini" ${state.settings.audioMode === 'gemini' ? 'selected' : ''}>Gemini TTS (Cần cấu hình)</option>
              <option value="native" ${state.settings.audioMode === 'native' ? 'selected' : ''}>Chỉ giọng trình duyệt</option>
              <option value="online" ${state.settings.audioMode === 'online' ? 'selected' : ''}>Dự phòng trực tuyến</option>
            </select>
          </div>
          <div class="row">
            <button id="st-test-tts" class="btn btn-sm btn-primary">🔊 Nghe thử 你好</button>
            <button id="st-test-mp3" class="btn btn-sm btn-accent">🎵 Nghe thử MP3 (l1.mp3)</button>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px;font-size:1rem">✨ Cấu hình Gemini AI Tutor & TTS (Tùy chọn)</h3>
          <p class="muted" style="margin:0 0 10px">Khóa API không được gắn cứng vào mã nguồn GitHub Pages. Dùng Supabase Edge Function URL (bảo mật tuyệt đối — xem <code>supabase/functions/gemini-tutor/index.ts</code>) hoặc khóa cá nhân lưu cục bộ trên trình duyệt này.</p>
          <div class="stack">
            <div>
              <label class="muted">Edge Function Proxy URL (Khuyên dùng)</label>
              <input id="st-gemini-proxy" class="input mt-1" placeholder="https://xxxx.supabase.co/functions/v1/gemini-tutor" value="${escapeHtml(state.settings.geminiProxyUrl || '')}" />
            </div>
            <div>
              <label class="muted">Hoặc Gemini API Key cá nhân (chỉ lưu localStorage máy bạn)</label>
              <input id="st-gemini-key" type="password" class="input mt-1" placeholder="AIza..." value="${escapeHtml(state.settings.geminiApiKey || '')}" />
            </div>
            <button id="st-save-gemini" class="btn btn-sm btn-primary">Lưu cấu hình Gemini</button>
          </div>
        </div>
      </div>

      <div class="stack">
        <div class="card">
          <h3 style="margin:0 0 10px;font-size:1rem">🏮 Xưởng giao diện Lễ hội</h3>
          <div class="grid grid-2" style="gap:8px">
            ${festEntries.map(([id, f]) => `
              <button class="list-item ${currentFest === id ? 'active' : ''}" data-fest="${escapeHtml(id)}">
                <span>${escapeHtml(f.icon || '✨')} ${escapeHtml(f.name || id)}</span>
                ${currentFest === id ? '<span class="badge badge-red">Đang dùng</span>' : ''}
              </button>
            `).join('')}
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 8px;font-size:1rem">💾 Sao lưu & Khôi phục tiến trình</h3>
          <p class="muted" style="margin:0 0 12px">Dữ liệu tự động lưu song song trong <code>localStorage</code> và <code>IndexedDB</code>, đồng bộ ngầm với Supabase khi bạn đăng nhập.</p>
          <div class="grid grid-2" style="gap:10px">
            <button id="st-export-btn" class="btn btn-ghost">⬇ Xuất file .JSON</button>
            <label class="btn btn-ghost" style="cursor:pointer">
              ⬆ Nhập file .JSON
              <input id="st-import-file" type="file" accept=".json" class="hidden" />
            </label>
            <button id="st-copy-code" class="btn btn-ghost">📋 Sao chép mã đồng bộ</button>
            <button id="st-paste-code" class="btn btn-ghost">📥 Dán mã đồng bộ</button>
          </div>
          <button id="st-account-open" class="btn btn-primary w-full mt-2">Quản lý tài khoản & Đồng bộ</button>
        </div>
      </div>
    </div>
  `;

  el.querySelector('#st-theme').onchange = (e) => { state.settings.theme = e.target.value; applyPreferences(); saveState(); };
  el.querySelector('#st-goal').onchange = (e) => { state.settings.dailyGoal = parseInt(e.target.value, 10) || 100; saveState(); };
  el.querySelector('#st-scale').onchange = (e) => { state.settings.hanziScale = parseFloat(e.target.value) || 1; applyPreferences(); saveState(); };
  el.querySelector('#st-lang').onchange = (e) => { state.settings.uiLang = e.target.value; applyPreferences(); saveState(); renderSettings(); };
  el.querySelector('#st-pinyin').onchange = (e) => { state.settings.autoPinyin = e.target.checked; applyPreferences(); saveState(); };
  el.querySelector('#st-meaning').onchange = (e) => { state.settings.showMeaning = e.target.checked; applyPreferences(); saveState(); };
  el.querySelector('#st-autospeak').onchange = (e) => { state.settings.autoSpeakFc = e.target.checked; saveState(); };
  el.querySelector('#st-sfx').onchange = (e) => { state.settings.sfx = e.target.checked; saveState(); };
  el.querySelector('#st-audio-mode').onchange = (e) => { state.settings.audioMode = e.target.value; saveState(); showToast('Đã cập nhật chế độ phát âm.'); };
  el.querySelector('#st-test-tts').onclick = (e) => window.AudioEngine.speak('你好，欢迎来到汉语音工作室！', { btn: e.currentTarget });
  el.querySelector('#st-test-mp3').onclick = (e) => window.AudioEngine.speak('你好，我叫大卫，我是学生。', { audioPath: 'audio/l1.mp3', btn: e.currentTarget });
  el.querySelector('#st-save-gemini').onclick = () => {
    state.settings.geminiProxyUrl = el.querySelector('#st-gemini-proxy').value.trim();
    state.settings.geminiApiKey = el.querySelector('#st-gemini-key').value.trim();
    saveState();
    showToast('Đã lưu cấu hình Gemini AI!');
  };
  el.querySelectorAll('[data-fest]').forEach(b => b.onclick = () => {
    state.settings.festivalTheme = b.dataset.fest;
    applyPreferences();
    saveState();
    renderSettings();
    showToast('Đã đổi giao diện lễ hội!');
  });
  el.querySelector('#st-export-btn').onclick = () => {
    const blob = new Blob([JSON.stringify(buildBackupPayload(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `han-ngu-backup-${todayKey()}.json`;
    a.click();
    showToast('Đã tải file sao lưu .json!');
  };
  el.querySelector('#st-import-file').onchange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { restoreBackupPayload(JSON.parse(reader.result)); showToast('✅ Đã khôi phục tiến trình!'); renderSettings(); }
      catch (err) { showToast('Lỗi file sao lưu: ' + err.message); }
    };
    reader.readAsText(file);
  };
  const utf8ToB64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin);
  };
  const b64ToUtf8 = (b64) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  };
  el.querySelector('#st-copy-code').onclick = async () => {
    try {
      const code = utf8ToB64(JSON.stringify(buildBackupPayload()));
      await navigator.clipboard.writeText(code);
      showToast('📋 Đã chép mã đồng bộ!');
    } catch (e) { showToast('Không thể chép clipboard, hãy dùng Xuất file .JSON.'); }
  };
  el.querySelector('#st-paste-code').onclick = () => {
    const code = prompt('Dán mã đồng bộ đã sao chép từ máy cũ:');
    if (!code) return;
    try {
      const parsed = JSON.parse(b64ToUtf8(code.trim()));
      restoreBackupPayload(parsed);
      showToast('✅ Đã khôi phục toàn bộ tài khoản & tiến trình!');
      renderSettings();
    } catch (e) { showToast('Mã đồng bộ không hợp lệ hoặc bị hỏng.'); }
  };
  el.querySelector('#st-account-open').onclick = () => openAuthModal();
}

window.renderAudioDiagnostics = () => {
  if (window._activeView === 'settings') renderSettings();
};
