/* ==================== ENGAGEMENT ENGINE: RANKS, DAILY QUESTS, BADGES, STREAK SHIELD & 5-MIN SPRINT ==================== */
(function () {
  const RANKS = [
    { level: 1, minXp: 0,    name: 'Nhập Môn',   zh: '入门', icon: '🌱' },
    { level: 2, minXp: 150,  name: 'Khởi Hành',  zh: '启程', icon: '🌿' },
    { level: 3, minXp: 400,  name: 'Chuyên Cần', zh: '勤学', icon: '📘' },
    { level: 4, minXp: 800,  name: 'Giao Tiếp',  zh: '会话', icon: '💬' },
    { level: 5, minXp: 1500, name: 'Thông Thạo', zh: '流利', icon: '🏮' },
    { level: 6, minXp: 2600, name: 'Học Giả',    zh: '学者', icon: '🎓' },
    { level: 7, minXp: 4200, name: 'Đại Sư HSK3',zh: '大师', icon: '👑' }
  ];

  const BADGES = [
    { id: 'b_first10',  icon: '🌱', title: 'Bước đầu tiên',    desc: 'Thuộc 10 từ vựng',             check: () => (state.masteredIds || []).length >= 10 },
    { id: 'b_vocab100', icon: '📚', title: 'Kho từ 100',       desc: 'Thuộc 100 từ vựng HSK',        check: () => (state.masteredIds || []).length >= 100 },
    { id: 'b_streak7',  icon: '🔥', title: 'Ngọn lửa 7 ngày',  desc: 'Đạt chuỗi 7 ngày liên tiếp',   check: () => computeStudyStreak().best >= 7 },
    { id: 'b_listen10', icon: '🎧', title: 'Đôi tai tinh',     desc: 'Hoàn thành 10 bài nghe',       check: () => (state.listeningDone || []).length >= 10 },
    { id: 'b_hsk1grad', icon: '🎓', title: 'Hoàn thành HSK 1', desc: 'Học xong Bài 1–6 giáo trình',  check: () => ['u1','u2','u3','u4','u5','u6'].every(id => (state.completedLessons || []).includes(id)) },
    { id: 'b_examPass', icon: '🏆', title: 'Chinh phục đề',    desc: 'Thi đạt ít nhất 1 đề HSK',     check: () => (state.examHistory || []).some(h => h.passed) },
    { id: 'b_collector',icon: '⭐', title: 'Nhà sưu tầm',      desc: 'Lưu 5 từ ngoài qua tra nhanh', check: () => (state.customVocab || []).length >= 5 },
    { id: 'b_sprint',   icon: '⚡', title: 'Tốc độ 5 phút',    desc: 'Hoàn thành 1 phiên Học nhanh', check: () => (state.sprintCount || 0) >= 1 }
  ];

  function getRankInfo(xp = state.xp || 0) {
    let cur = RANKS[0], next = RANKS[1];
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].minXp) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const pct = next ? Math.min(100, Math.round(((xp - cur.minXp) / (next.minXp - cur.minXp)) * 100)) : 100;
    const toNext = next ? Math.max(0, next.minXp - xp) : 0;
    return { cur, next, pct, toNext };
  }

  function ensureDailyQuests() {
    const tk = todayKey();
    if (!state.dailyQuests || state.dailyQuests.date !== tk) {
      state.dailyQuests = { date: tk, vocab: 0, listen: 0, practice: 0, claimed: [] };
    }
    return state.dailyQuests;
  }

  function trackQuest(kind, delta = 1) {
    const q = ensureDailyQuests();
    if (kind === 'vocab') q.vocab = (q.vocab || 0) + delta;
    else if (kind === 'listen') q.listen = (q.listen || 0) + delta;
    else if (kind === 'practice') q.practice = (q.practice || 0) + delta;
    checkNewBadges();
  }

  function getDailyQuestsStatus() {
    const q = ensureDailyQuests();
    const xpToday = state.dailyXp || 0;
    const list = [
      { id: 'q_xp',     icon: '✨', title: 'Tích lũy 40 XP hôm nay',   cur: Math.min(40, xpToday), target: 40, reward: 20 },
      { id: 'q_vocab',  icon: '📚', title: 'Học / ôn 5 thẻ từ vựng',   cur: Math.min(5, q.vocab || 0), target: 5, reward: 25 },
      { id: 'q_listen', icon: '🎧', title: 'Hoàn thành 2 bài nghe/nói', cur: Math.min(2, q.listen || 0), target: 2, reward: 25 }
    ];
    return list.map(item => ({
      ...item,
      done: item.cur >= item.target,
      claimed: (q.claimed || []).includes(item.id)
    }));
  }

  function claimQuestReward(questId) {
    const q = ensureDailyQuests();
    const list = getDailyQuestsStatus();
    const target = list.find(x => x.id === questId);
    if (!target || !target.done || target.claimed) return false;
    q.claimed.push(questId);
    addXp(target.reward);
    playFxTone(true);
    saveState();
    showToast(`🎁 Hoàn thành nhiệm vụ! +${target.reward} XP`);
    return true;
  }

  function checkNewBadges() {
    if (!Array.isArray(state.unlockedBadges)) state.unlockedBadges = [];
    for (const b of BADGES) {
      if (!state.unlockedBadges.includes(b.id) && b.check()) {
        state.unlockedBadges.push(b.id);
        showToast(`🏅 Mở khóa huy hiệu mới: ${b.icon} ${b.title}!`, 4000);
      }
    }
  }

  function getBadgesStatus() {
    checkNewBadges();
    return BADGES.map(b => ({ ...b, unlocked: (state.unlockedBadges || []).includes(b.id) }));
  }

  /* ---- 5-MINUTE DAILY SPRINT MODAL (Protects Streak & Builds Daily Habit) ---- */
  let sprintSteps = [];
  let sprintIdx = 0;
  let sprintCorrect = 0;

  function openDailySprint() {
    const vocab = window.DATA.vocab || [];
    const listen = window.DATA.listening || [];
    if (vocab.length < 6) return showToast('Đang tải dữ liệu...');

    const lvlPool = state.hskFilter === 'all' ? vocab : vocab.filter(v => String(v.hsk) === state.hskFilter);
    const pool = lvlPool.length >= 6 ? lvlPool : vocab;
    const dueIds = new Set(getSrsDueIds());
    const dueWords = pool.filter(w => dueIds.has(w.id));
    const pickedWords = [...dueWords.slice(0, 2), ...pool.sort(() => Math.random() - 0.5).slice(0, 3)].slice(0, 3);

    sprintSteps = [];
    for (const w of pickedWords) {
      const dist = pool.filter(x => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
      const opts = [w, ...dist].sort(() => Math.random() - 0.5);
      sprintSteps.push({
        type: 'vocab',
        badge: `Từ vựng HSK ${w.hsk}`,
        prompt: 'Nghe & chọn nghĩa tiếng Việt đúng:',
        hanzi: w.hanzi,
        pinyin: w.pinyin,
        audio: w.hanzi,
        options: opts.map(o => o.meaning),
        ans: opts.findIndex(o => o.id === w.id),
        exp: `${w.hanzi} (${w.pinyin}) = ${w.meaning}. Ví dụ: ${w.exHanzi}`
      });
    }
    const lPool = listen.filter(l => l.type === 'mc' && (state.hskFilter === 'all' || String(l.hsk) === state.hskFilter));
    if (lPool.length) {
      const l = lPool[Math.floor(Math.random() * lPool.length)];
      sprintSteps.push({
        type: 'listen',
        badge: `Luyện nghe HSK ${l.hsk}`,
        prompt: l.question || 'Nghe câu và chọn nghĩa đúng:',
        hanzi: '',
        pinyin: '',
        audio: l.hanzi,
        audioPath: l.audioPath || null,
        options: l.options,
        ans: l.answerIdx ?? 0,
        exp: `${l.hanzi} (${l.pinyin}) — ${l.vi}`
      });
    }
    const errs = window.DATA.errorCorrection || [];
    if (errs.length) {
      const ec = errs[Math.floor(Math.random() * errs.length)];
      sprintSteps.push({
        type: 'error',
        badge: `Sửa lỗi HSK ${ec.hsk}`,
        prompt: `Câu sai: "${ec.wrongHanzi}" (${ec.intendedVi}). Chọn câu đúng:`,
        hanzi: '',
        pinyin: '',
        audio: ec.options[ec.answerIdx],
        options: ec.options,
        ans: ec.answerIdx,
        exp: ec.explanation
      });
    }

    sprintIdx = 0;
    sprintCorrect = 0;
    renderSprintModal();
    document.getElementById('sprint-modal')?.classList.remove('hidden');
  }

  function renderSprintModal() {
    const body = document.getElementById('sprint-modal-body');
    if (!body) return;

    if (sprintIdx >= sprintSteps.length) {
      state.sprintCount = (state.sprintCount || 0) + 1;
      addXp(40);
      recordStudyActivity(3);
      trackQuest('vocab', 3);
      trackQuest('listen', 1);
      checkNewBadges();
      playFxTone(true);
      saveState();
      body.innerHTML = `
        <div style="text-align:center;padding:18px 8px">
          <div style="font-size:3rem">🎉</div>
          <h3 style="margin:8px 0 4px;font-size:1.3rem">Hoàn thành Phiên Học Nhanh!</h3>
          <p class="muted">Bạn đúng <strong>${sprintCorrect}/${sprintSteps.length}</strong> câu · Nhận thưởng <strong>+40 XP</strong> và đã điểm danh chuỗi ngày hôm nay 🔥</p>
          <button id="sp-done-close" class="btn btn-primary btn-lg mt-3">Tuyệt vời, quay lại học tiếp</button>
        </div>
      `;
      body.querySelector('#sp-done-close').onclick = () => {
        document.getElementById('sprint-modal')?.classList.add('hidden');
        if (typeof renderActiveView === 'function') renderActiveView();
      };
      return;
    }

    const st = sprintSteps[sprintIdx];
    const pct = Math.round((sprintIdx / sprintSteps.length) * 100);
    body.innerHTML = `
      <div class="row-between mb-2">
        <span class="badge badge-red">${escapeHtml(st.badge)}</span>
        <span class="muted">Câu ${sprintIdx + 1} / ${sprintSteps.length}</span>
      </div>
      <div class="progress-track mb-3"><div class="progress-fill" style="width:${pct}%"></div></div>
      <div style="text-align:center;padding:14px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border);margin-bottom:14px">
        ${st.hanzi ? `<div class="font-hanzi" style="font-size:2.4rem;font-weight:700">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(st.hanzi, st.pinyin) : escapeHtml(st.hanzi)}</div>` : '<div style="font-size:2rem">🎧</div>'}
        ${st.pinyin && state.settings.autoPinyin ? `<div style="color:var(--primary);font-weight:600;margin-top:2px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(st.pinyin) : escapeHtml(st.pinyin)}</div>` : ''}
        <p class="muted" style="margin:8px 0 10px">${escapeHtml(st.prompt)}</p>
        ${st.audio ? `<button id="sp-speak" class="btn btn-sm btn-primary">🔊 Nghe phát âm</button>` : ''}
      </div>
      <div class="stack">
        ${st.options.map((o, i) => `<button class="opt-btn sp-opt" data-idx="${i}">${escapeHtml(o)}</button>`).join('')}
      </div>
      <div id="sp-fb" class="feedback-box hidden"></div>
      <div class="mt-3" style="text-align:right">
        <button id="sp-next" class="btn btn-primary hidden">${sprintIdx + 1 === sprintSteps.length ? 'Hoàn thành & Nhận +40 XP →' : 'Tiếp theo →'}</button>
      </div>
    `;

    body.querySelector('#sp-speak')?.addEventListener('click', (e) => {
      window.AudioEngine.speak(st.audio, { audioPath: st.audioPath, btn: e.currentTarget });
    });
    body.querySelectorAll('.sp-opt').forEach(b => b.onclick = () => {
      const idx = parseInt(b.dataset.idx, 10);
      const ok = idx === st.ans;
      if (ok) sprintCorrect++;
      playFxTone(ok);
      body.querySelectorAll('.sp-opt').forEach((ob, i) => {
        ob.disabled = true;
        if (i === st.ans) ob.classList.add('correct');
        else if (i === idx && !ok) ob.classList.add('wrong');
      });
      const fb = body.querySelector('#sp-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
      fb.textContent = (ok ? 'Chính xác! ' : 'Chưa đúng. ') + st.exp;
      body.querySelector('#sp-next').classList.remove('hidden');
    });
    body.querySelector('#sp-next').onclick = () => { sprintIdx++; renderSprintModal(); };
  }

  window.Engagement = {
    getRankInfo,
    trackQuest,
    getDailyQuestsStatus,
    claimQuestReward,
    getBadgesStatus,
    openDailySprint
  };
})();
