/* ==================== APP BOOTSTRAP & ROUTING ==================== */
window._activeView = 'dashboard';

const VIEW_META = {
  dashboard: { title: 'Tổng quan', sub: 'Lộ trình học tập, chuỗi ngày & báo cáo chất lượng học liệu', render: renderDashboard },
  syllabus:  { title: 'Lộ trình & Bài giảng', sub: 'Pinyin Lab + 18 bài giảng HSK 1–3 có cấu trúc & hội thoại', render: renderSyllabus },
  vocab:     { title: 'Từ vựng & SRS', sub: '1.000 từ HSK 3.0 với thuật toán lặp lại ngắt quãng SM-2', render: renderVocab },
  listening: { title: 'Luyện nghe', sub: '450 bài nghe hiểu, luyện thanh điệu & ghi âm Shadowing', render: renderListening },
  videos:    { title: 'Xem Video & Phim', sub: 'Học qua hoạt hình, truyện chậm & review phim tiếng Trung gốc kèm phụ đề 4 lớp', render: renderVideos },
  speaking:  { title: 'Giao tiếp & Chat', sub: '1.300 mẫu câu thực tiễn, Chat Pinyin & AI Gia sư Gemini', render: renderSpeaking },
  exams:     { title: 'Luyện đề HSK', sub: '150 bộ đề HSK 1–3 không trùng câu, sắp xếp câu & lịch sử điểm', render: renderExams },
  errors:    { title: 'Sửa lỗi & Ngữ pháp', sub: '24 bài sửa lỗi người Việt, sổ tay cá nhân & 18 cấu trúc ngữ pháp', render: renderErrors },
  settings:  { title: 'Cài đặt & Lễ hội', sub: 'Tài khoản, nguồn phát âm, giao diện lễ hội & sao lưu', render: renderSettings }
};

function renderActiveView() {
  const meta = VIEW_META[window._activeView];
  if (!meta) return;
  const i18nMeta = (typeof t === 'function') ? t(`viewMeta.${window._activeView}`) : null;
  document.getElementById('topbar-title').textContent = (i18nMeta && i18nMeta.title) ? i18nMeta.title : meta.title;
  document.getElementById('topbar-sub').textContent = (i18nMeta && i18nMeta.sub) ? i18nMeta.sub : meta.sub;
  meta.render();
  if (typeof applyShellI18n === 'function') applyShellI18n();
  if (window.lucide) lucide.createIcons();
}

function navigateTo(view) {
  if (!VIEW_META[view]) return;
  if (window._activeView === 'exams' && view !== 'exams' && typeof stopExamTimer === 'function') {
    stopExamTimer();
  }
  if (window._activeView === 'vocab' && view !== 'vocab' && typeof stopMatchTimer === 'function') {
    stopMatchTimer();
  }
  if (window._activeView === 'videos' && view !== 'videos' && typeof stopVideoSync === 'function') {
    stopVideoSync();
  }
  if (window._activeView !== view && window.AudioEngine && typeof window.AudioEngine.stop === 'function') {
    window.AudioEngine.stop();
  }
  window._activeView = view;
  document.querySelectorAll('.view-section').forEach(s => s.classList.toggle('active', s.id === `view-${view}`));
  document.querySelectorAll('.nav-item, .mb-nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  closeSidebarDrawer();
  renderActiveView();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function closeSidebarDrawer() {
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-backdrop')?.classList.remove('open');
}

async function loadAllData() {
  const files = {
    vocab: 'data/vocab.json',
    listening: 'data/listening.json',
    topics: 'data/topics.json',
    exams: 'data/exams.json',
    errorCorrection: 'data/error_correction.json',
    hskFill: 'data/hsk_fill.json',
    resources: 'data/resources.json',
    grammar: 'data/grammar.json',
    pinyinChat: 'data/pinyin_chat.json',
    extraDict: 'data/extra_dict.json',
    extraBank: 'data/extra_bank.json',
    festivals: 'data/festivals.json',
    syllabus: 'data/syllabus.json',
    examBank: 'data/exam_bank.json',
    videos: 'data/videos.json',
    videoLessons: 'data/video_lessons.json'
  };
  const entries = await Promise.all(
    Object.entries(files).map(async ([key, url]) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
      return [key, await res.json()];
    })
  );
  for (const [k, v] of entries) window.DATA[k] = v;

  // Optional audio manifest (generated if user runs scripts/generate_audio_gemini.py)
  try {
    const mRes = await fetch('audio/manifest.json');
    if (mRes.ok) window.DATA.audioManifest = await mRes.json();
  } catch (e) {}
}

function bindShellEvents() {
  document.querySelectorAll('.nav-item, .mb-nav-item').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.view));
  });
  document.getElementById('sidebar-open-btn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.add('open');
  });
  document.getElementById('sidebar-close-btn')?.addEventListener('click', closeSidebarDrawer);
  document.getElementById('sidebar-backdrop')?.addEventListener('click', closeSidebarDrawer);

  document.getElementById('global-hsk-pills')?.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-hsk]');
    if (!pill) return;
    state.hskFilter = pill.dataset.hsk;
    document.querySelectorAll('#global-hsk-pills .pill').forEach(p => p.classList.toggle('active', p === pill));
    if (typeof rebuildFcQueue === 'function') rebuildFcQueue(true);
    saveState();
    renderActiveView();
  });

  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    const order = ['light', 'sepia', 'jade', 'dark'];
    const names = { light: 'Paper Studio', sepia: 'Warm Parchment', jade: 'Jade Tea House', dark: 'Obsidian Night' };
    const idx = order.indexOf(state.settings.theme || 'light');
    const next = order[(idx + 1) % order.length];
    state.settings.theme = next;
    applyPreferences();
    saveState();
    showToast(`🎨 Giao diện: ${names[next]}`);
    if (window._activeView === 'settings' && typeof renderSettings === 'function') renderSettings();
  });
  document.getElementById('toggle-pinyin-btn')?.addEventListener('click', () => {
    state.settings.autoPinyin = !state.settings.autoPinyin;
    applyPreferences();
    saveState();
    renderActiveView();
    showToast(state.settings.autoPinyin ? 'Đã bật Pinyin' : 'Đã ẩn Pinyin');
  });
  document.getElementById('toggle-meaning-btn')?.addEventListener('click', () => {
    state.settings.showMeaning = state.settings.showMeaning === false ? true : false;
    applyPreferences();
    saveState();
    renderActiveView();
    showToast(state.settings.showMeaning ? 'Đã bật nghĩa tiếng Việt' : 'Đã ẩn nghĩa tiếng Việt');
  });
  document.getElementById('lang-toggle-btn')?.addEventListener('click', () => {
    state.settings.uiLang = state.settings.uiLang === 'en' ? 'vi' : 'en';
    applyPreferences();
    saveState();
    renderActiveView();
    showToast(state.settings.uiLang === 'en' ? 'Switched UI to English' : 'Đã chuyển giao diện Tiếng Việt');
  });
  document.getElementById('topbar-festival-btn')?.addEventListener('click', () => navigateTo('settings'));
  document.getElementById('sidebar-account-btn')?.addEventListener('click', () => openAuthModal());

  document.querySelectorAll('[data-close-modal]').forEach(el => {
    el.addEventListener('click', () => document.getElementById(el.dataset.closeModal)?.classList.add('hidden'));
  });
}

(async function bootstrap() {
  loadAccounts();
  loadState();
  applyPreferences();
  bindShellEvents();
  updateShellMetrics();
  // Sync global HSK pill UI
  document.querySelectorAll('#global-hsk-pills .pill').forEach(p => p.classList.toggle('active', p.dataset.hsk === state.hskFilter));

  try {
    await loadAllData();
    document.getElementById('app-loading').classList.add('hidden');
    document.getElementById('app-main').classList.remove('hidden');
    startStudyTimer();
    renderActiveView();
    // Safe optional cloud pull: never throw 401/CORS errors if offline or unauthenticated
    if (currentUser && navigator.onLine && isCloudEnabled()) {
      cloudPullCurrentUser(true).catch(() => {});
    }
  } catch (err) {
    document.getElementById('app-loading').innerHTML = `
      <div class="card" style="max-width:520px;text-align:left">
        <h3 style="margin:0 0 8px;color:var(--danger)">Không tải được tệp dữ liệu</h3>
        <p class="muted" style="margin:0 0 10px">${escapeHtml(err.message)}</p>
        <p style="font-size:0.85rem;margin:0">Ứng dụng đã được tách thành nhiều tệp JSON để tải nhanh và dễ bảo trì. Trình duyệt chặn <code>fetch()</code> khi mở trực tiếp qua <code>file://</code> — hãy mở qua <strong>GitHub Pages</strong> hoặc máy chủ cục bộ (VD: <code>python -m http.server</code>).</p>
      </div>
    `;
  }
})();
