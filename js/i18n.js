/* ==================== VI / EN INTERNATIONALIZATION ==================== */
const I18N = {
  vi: {
    brandSub: 'HSK 0 → 3 · Giáo trình tự học',
    levelLabel: 'Cấp độ trọng tâm',
    allLevels: 'Tất cả',
    grpStudy: 'Học tập',
    grpTest: 'Kiểm tra & Tra cứu',
    navDashboard: 'Tổng quan',
    navSyllabus: 'Lộ trình & Bài giảng',
    navVocab: 'Từ vựng & SRS',
    navListening: 'Luyện nghe',
    navVideos: 'Xem Video & Phim',
    navSpeaking: 'Giao tiếp & Chat',
    navExams: 'Luyện đề HSK',
    navErrors: 'Sửa lỗi & Ngữ pháp',
    navSettings: 'Cài đặt & Lễ hội',
    todayGoal: 'Mục tiêu hôm nay',
    notLoggedIn: 'Đăng nhập / Đăng ký',
    syncLocal: 'Lưu cục bộ trên trình duyệt',
    syncCloud: '☁️ Đồng bộ Đám mây',
    festBtn: 'Lễ hội',
    pinyinToggle: 'Pinyin',
    meaningToggle: 'Nghĩa',
    langToggle: 'VI',
    loadingText: 'Đang tải giáo trình HSK 0–3, từ vựng & bài nghe...',
    viewMeta: {
      dashboard: { title: 'Tổng quan', sub: 'Lộ trình học tập, chuỗi ngày & tiến độ HSK 1–3' },
      syllabus:  { title: 'Lộ trình & Bài giảng', sub: 'Pinyin Lab + 18 bài giảng HSK 1–3 có cấu trúc & hội thoại' },
      vocab:     { title: 'Từ vựng & SRS', sub: '2.195 từ HSK 1–3 chuẩn 3.0 (SHZ) với thuật toán lặp lại ngắt quãng SM-2' },
      listening: { title: 'Luyện nghe', sub: '450 bài nghe theo chủ đề, luyện thanh điệu & ghi âm Shadowing' },
      videos:    { title: 'Xem Video & Phim', sub: 'Hoạt hình, truyện chậm & review phim tiếng Trung gốc kèm phụ đề 4 lớp' },
      speaking:  { title: 'Giao tiếp & Chat', sub: '1.300 mẫu câu thực tiễn, Chat Pinyin & AI Gia sư Gemini' },
      exams:     { title: 'Luyện đề HSK', sub: '150 bộ đề HSK 1–3 không trùng câu, sắp xếp câu & lịch sử điểm' },
      errors:    { title: 'Sửa lỗi & Ngữ pháp', sub: '24 bài sửa lỗi người Việt, sổ tay cá nhân & 18 cấu trúc ngữ pháp' },
      settings:  { title: 'Cài đặt & Lễ hội', sub: 'Tài khoản, nguồn phát âm, giao diện lễ hội & sao lưu' }
    },
    dash: {
      heroTitle: 'Học bài bản từ con số 0 đến giao tiếp HSK 3',
      heroDesc: 'Giáo trình 18 bài giảng có cấu trúc, 2.195 từ vựng HSK 3.0 chuẩn (SHZ) với SRS thông minh, 300 bài nghe, 1.300 mẫu câu giao tiếp và 150 đề thi HSK.',
      nextLessonBtn: 'Học bài tiếp theo',
      srsBtn: 'Ôn từ SRS',
      kpiMastered: 'Từ đã thuộc',
      kpiLessons: 'Tiến độ bài giảng',
      kpiStreak: 'Chuỗi & Kỷ lục',
      kpiTime: 'Thời gian học',
      hskProgressTitle: 'Tiến độ hoàn thành theo cấp độ HSK 3.0',
      quickPlanTitle: 'Lộ trình học nhanh hôm nay',
      quickPlanSub: 'Phân bổ 25–30 phút/ngày để tiến bộ đều cả Nghe, Nói, Đọc, Viết',
      qualityTitle: 'Báo cáo chất lượng học liệu (Tự động kiểm tra)',
      qualityBadge: 'Đã kiểm duyệt',
      calendarTitle: 'Lịch điểm danh Tháng',
      wishTitle: '✨ LỘC CHỮ HÁN HÔM NAY',
      days: 'ngày'
    },
    listen: {
      listTitle: 'Danh sách bài nghe',
      allTopics: 'Tất cả chủ đề',
      allItems: 'Tất cả bài',
      mp3Only: 'MP3 Offline chuẩn',
      todoOnly: 'Chưa hoàn thành',
      playPause: 'Phát / Tạm dừng',
      rewind: 'Lùi 5s',
      subHanzi: 'Hán tự',
      subPinyin: 'Pinyin',
      subVi: 'Nghĩa Việt',
      check: 'Kiểm tra',
      prev: '← Bài trước',
      next: 'Bài tiếp theo →',
      dictPrompt: 'Nghe và gõ lại phiên âm Pinyin (có dấu hoặc không dấu đều được):',
      noVoiceWarn: 'Trình duyệt hiện chưa hỗ trợ giọng tiếng Trung (zh-CN). Hãy mở bằng Microsoft Edge để nghe trực tiếp mượt mà hoặc dùng các bài có nhãn MP3 Offline.'
    },
    vocab: {
      flashcard: 'Flashcard SRS',
      list: 'Danh sách',
      quiz: 'Trắc nghiệm',
      fill: 'Điền từ HSK',
      reorder: 'Sắp xếp câu',
      shuffle: '🔀 Trộn thẻ',
      flip: 'Lật thẻ',
      front: 'Xem mặt trước',
      prev: '← Trước',
      next: 'Sau →',
      again: '1 · Quên',
      hard: '2 · Khó',
      good: '3 · Nhớ tốt',
      easy: '4 · Quá dễ'
    },
    exams: {
      setsTitle: '50 Bộ đề',
      all: 'Tất cả',
      todo: 'Chưa làm',
      done: 'Đã làm',
      submit: 'Nộp bài & Chấm điểm',
      retry: 'Làm lại đề này',
      back: '← Chọn đề khác',
      historyTitle: 'Lịch sử làm bài gần đây',
      noHistory: 'Chưa có lịch sử làm bài. Hãy thử làm 1 đề đầu tiên!',
      pass: 'ĐẠT',
      fail: 'Cần luyện thêm'
    },
    footer: {
      sourcesLabel: 'Nguồn dữ liệu & chuẩn đối chiếu:',
      sourcesText: 'Trọn bộ từ vựng HSK 1–3 chuẩn 3.0 từ SHZ (shz.edu.vn: HSK 1 = 497, HSK 2 = 746, HSK 3 = 952 · tổng 2.195 từ), đối chiếu Pinyin/nghĩa theo Xinhua, Pleco & CC-CEDICT (CC BY-SA 4.0).',
      disclaimerLabel: 'Ghi chú minh bạch:',
      disclaimerText: '100% (2.195/2.195) từ vựng đều có Pinyin chuẩn thanh điệu, từ loại, nghĩa Việt và câu ví dụ biên soạn đầy đủ (0 câu mẫu tự động).',
      version: 'Phiên bản v2.6.0 · Hoạt động 100% phía trình duyệt (LocalStorage / IndexedDB) · Hỗ trợ Offline & GitHub Pages.'
    }
  },
  en: {
    brandSub: 'HSK 0 → 3 · Self-Study Curriculum',
    levelLabel: 'Focus level',
    allLevels: 'All',
    grpStudy: 'Study',
    grpTest: 'Practice & Reference',
    navDashboard: 'Overview',
    navSyllabus: 'Syllabus & Lessons',
    navVocab: 'Vocabulary & SRS',
    navListening: 'Listening Lab',
    navVideos: 'Video & Movies',
    navSpeaking: 'Speaking & Chat',
    navExams: 'HSK Mock Exams',
    navErrors: 'Errors & Grammar',
    navSettings: 'Settings & Themes',
    todayGoal: 'Daily goal',
    notLoggedIn: 'Sign in / Register',
    syncLocal: 'Saved locally in browser',
    syncCloud: '☁️ Cloud Synced',
    festBtn: 'Themes',
    pinyinToggle: 'Pinyin',
    meaningToggle: 'Meaning',
    langToggle: 'EN',
    loadingText: 'Loading HSK 0–3 curriculum, vocabulary & listening lab...',
    viewMeta: {
      dashboard: { title: 'Overview', sub: 'Daily goals, streak & HSK 1–3 progress' },
      syllabus:  { title: 'Syllabus & Lessons', sub: 'Pinyin Lab + 18 structured HSK 1–3 lectures & dialogues' },
      vocab:     { title: 'Vocabulary & SRS', sub: '2,195 official HSK 1–3 (3.0) words from SHZ with SM-2 spaced repetition' },
      listening: { title: 'Listening Lab', sub: '450 topic-based drills, Tone Ear Trainer & Shadowing Recorder' },
      videos:    { title: 'Video & Movies', sub: 'Original Chinese-audio cartoons, slow stories & movie recaps with 4-layer subtitles' },
      speaking:  { title: 'Speaking & Chat', sub: '1,300 practical phrases, Pinyin Chat & Gemini AI Tutor' },
      exams:     { title: 'HSK Mock Exams', sub: '150 deduplicated HSK 1–3 exams, reordering & score history' },
      errors:    { title: 'Errors & Grammar', sub: '24 error drills, personal notebook & 18 grammar cards' },
      settings:  { title: 'Settings & Themes', sub: 'Account, audio diagnostics, festive themes & JSON backup' }
    },
    dash: {
      heroTitle: 'Learn systematically from scratch to HSK 3 conversation',
      heroDesc: '18 structured lectures, 2,195 official HSK 3.0 words (SHZ) with smart SRS, 300 listening items, 1,300 everyday phrases, and 150 HSK mock exams.',
      nextLessonBtn: 'Continue lesson',
      srsBtn: 'Review SRS',
      kpiMastered: 'Mastered words',
      kpiLessons: 'Lessons completed',
      kpiStreak: 'Streak & Record',
      kpiTime: 'Study time',
      hskProgressTitle: 'Completion progress by HSK 3.0 level',
      quickPlanTitle: 'Today’s quick study plan',
      quickPlanSub: '25–30 min/day for balanced listening, speaking, reading & writing',
      qualityTitle: 'Content quality report (Auto-audited)',
      qualityBadge: 'Audited',
      calendarTitle: 'Attendance Calendar · Month',
      wishTitle: '✨ DAILY CHINESE PROVERB',
      days: 'days'
    },
    listen: {
      listTitle: 'Listening lessons',
      allTopics: 'All topics',
      allItems: 'All items',
      mp3Only: 'Offline MP3',
      todoOnly: 'Not completed',
      playPause: 'Play / Pause',
      rewind: 'Back 5s',
      subHanzi: 'Hanzi',
      subPinyin: 'Pinyin',
      subVi: 'Meaning',
      check: 'Check',
      prev: '← Previous',
      next: 'Next →',
      dictPrompt: 'Listen and type the Pinyin (with or without tone marks):',
      noVoiceWarn: 'Your browser does not have a built-in zh-CN voice. Open in Microsoft Edge for natural speech or practice with Offline MP3 lessons.'
    },
    vocab: {
      flashcard: 'Flashcard SRS',
      list: 'Word list',
      quiz: 'Quiz',
      fill: 'Fill-in-blank',
      reorder: 'Reorder',
      shuffle: '🔀 Shuffle',
      flip: 'Flip card',
      front: 'Show front',
      prev: '← Prev',
      next: 'Next →',
      again: '1 · Again',
      hard: '2 · Hard',
      good: '3 · Good',
      easy: '4 · Easy'
    },
    exams: {
      setsTitle: '50 Mock Tests',
      all: 'All',
      todo: 'Unattempted',
      done: 'Completed',
      submit: 'Submit & Grade',
      retry: 'Retake test',
      back: '← Choose another test',
      historyTitle: 'Recent score history',
      noHistory: 'No exam history yet. Try your first mock test!',
      pass: 'PASSED',
      fail: 'Needs practice'
    },
    footer: {
      sourcesLabel: 'Data sources & standards:',
      sourcesText: 'Complete HSK 1–3 (3.0) vocabulary lists from SHZ (shz.edu.vn: HSK 1 = 497, HSK 2 = 746, HSK 3 = 952 · total 2,195 words). Pinyin & glosses checked against Xinhua, Pleco & CC-CEDICT (CC BY-SA 4.0).',
      disclaimerLabel: 'Transparency note:',
      disclaimerText: '100% (2,195/2,195) vocabulary entries include tone-marked Pinyin, POS, Vietnamese meaning, and authentic curated example sentences (0 placeholder templates).',
      version: 'Version v2.6.0 · 100% client-side (LocalStorage / IndexedDB) · Offline & GitHub Pages ready.'
    }
  }
};

function getLang() {
  return (typeof state !== 'undefined' && state && state.settings && state.settings.uiLang === 'en') ? 'en' : 'vi';
}

function t(path) {
  const lang = getLang();
  const parts = path.split('.');
  let cur = I18N[lang];
  for (const p of parts) {
    if (cur && Object.prototype.hasOwnProperty.call(cur, p)) cur = cur[p];
    else return path;
  }
  return cur;
}

function applyShellI18n() {
  const lang = getLang();
  document.documentElement.lang = lang;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('brand-sub-text', t('brandSub'));
  setTxt('sidebar-level-label', t('levelLabel'));
  setTxt('sidebar-grp-study', t('grpStudy'));
  setTxt('sidebar-grp-test', t('grpTest'));
  setTxt('sidebar-goal-label', t('todayGoal'));
  setTxt('topbar-fest-label', t('festBtn'));
  setTxt('app-loading-text', t('loadingText'));
  setTxt('lang-toggle-btn', t('langToggle'));

  const navMap = {
    dashboard: 'navDashboard',
    syllabus: 'navSyllabus',
    vocab: 'navVocab',
    listening: 'navListening',
    videos: 'navVideos',
    speaking: 'navSpeaking',
    exams: 'navExams',
    errors: 'navErrors',
    settings: 'navSettings'
  };
  document.querySelectorAll('.nav-item[data-view]').forEach(btn => {
    const k = navMap[btn.dataset.view];
    const sp = btn.querySelector('span');
    if (k && sp) sp.textContent = t(k);
  });
  document.querySelectorAll('.mb-nav-item[data-view]').forEach(btn => {
    const k = navMap[btn.dataset.view];
    const sp = btn.querySelector('span');
    if (k && sp) sp.textContent = t(k).split(' ')[0];
  });
  const allPill = document.querySelector('#global-hsk-pills .pill[data-hsk="all"]');
  if (allPill) allPill.textContent = t('allLevels');

  // Toggle buttons active state
  const pyBtn = document.getElementById('toggle-pinyin-btn');
  if (pyBtn) {
    pyBtn.textContent = t('pinyinToggle');
    pyBtn.classList.toggle('chip-active', !!state.settings.autoPinyin);
  }
  const viBtn = document.getElementById('toggle-meaning-btn');
  if (viBtn) {
    viBtn.textContent = t('meaningToggle');
    viBtn.classList.toggle('chip-active', state.settings.showMeaning !== false);
  }

  // Footer
  setTxt('ft-sources-label', t('footer.sourcesLabel'));
  setTxt('ft-sources-text', t('footer.sourcesText'));
  setTxt('ft-disclaimer-label', t('footer.disclaimerLabel'));
  setTxt('ft-disclaimer-text', t('footer.disclaimerText'));
  setTxt('ft-version', t('footer.version'));
}
