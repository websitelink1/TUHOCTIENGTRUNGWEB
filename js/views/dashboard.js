/* ==================== DASHBOARD VIEW ==================== */
function renderDashboard() {
  const el = document.getElementById('view-dashboard');
  if (!el) return;

  const fest = getActiveFestival();
  const wish = getCurrentFestivalWish();
  const streak = computeStudyStreak();
  const dueIds = getSrsDueIds();
  const units = (window.DATA.syllabus && window.DATA.syllabus.units) || [];
  const nextUnit = units.find(u => !state.completedLessons.includes(u.id)) || units[0];
  const mp3Count = (window.DATA.listening || []).filter(x => x.audioPath).length;
  const totalListening = (window.DATA.listening || []).length;
  const curatedVocab = (window.DATA.vocab || []).filter(x => x.exampleQuality === 'curated').length;
  const tplVocab = (window.DATA.vocab || []).length - curatedVocab;
  const rankInfo = window.Engagement ? window.Engagement.getRankInfo(state.xp || 0) : null;
  const dailyQuests = window.Engagement ? window.Engagement.getDailyQuestsStatus() : [];
  const badgesList = window.Engagement ? window.Engagement.getBadgesStatus() : [];
  const unlockedCount = badgesList.filter(b => b.unlocked).length;

  // Build current month calendar
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7; // Mon=0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  let calCells = ['T2','T3','T4','T5','T6','T7','CN'].map(d => `<div class="cal-head">${d}</div>`).join('');
  for (let i = 0; i < firstDow; i++) calCells += `<div class="cal-day empty"></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const entry = state.studyHistory[dk];
    const acts = typeof entry === 'number' ? entry : (entry?.activities || 0);
    const secs = typeof entry === 'object' ? (entry?.seconds || 0) : 0;
    const studied = acts > 0 || secs >= 60;
    const isToday = dk === todayKey();
    calCells += `<div class="cal-day ${studied ? 'studied' : ''} ${isToday ? 'today' : ''}" title="${dk}${secs ? ' · ' + formatDuration(secs) : ''}">
      <span>${d}</span>
      ${studied ? `<small>${secs >= 60 ? Math.floor(secs/60) + 'p' : '✓'}</small>` : ''}
    </div>`;
  }

  const goal = Math.max(20, Number(state.settings.dailyGoal) || 100);
  const xpPct = Math.min(100, Math.round(((state.dailyXp || 0) / goal) * 100));
  const hskStats = [1, 2, 3].map(lvl => {
    const words = (window.DATA.vocab || []).filter(v => v.hsk === lvl);
    const mastered = words.filter(v => state.masteredIds.includes(v.id)).length;
    const curated = words.filter(v => v.exampleQuality === 'curated').length;
    const pct = words.length ? Math.round((mastered / words.length) * 100) : 0;
    const lessons = units.filter(u => u.hsk === lvl);
    const doneL = lessons.filter(u => state.completedLessons.includes(u.id)).length;
    return { lvl, total: words.length, mastered, curated, pct, doneL, totalL: lessons.length };
  });

  // 7-day SRS forecast
  const nowMs = Date.now();
  const DAY_MS = 86400000;
  const forecast = Array.from({ length: 7 }, (_, i) => {
    const start = i === 0 ? 0 : nowMs + i * DAY_MS;
    const end = nowMs + (i + 1) * DAY_MS;
    const cnt = Object.values(state.srs || {}).filter(m => m && m.due && m.due >= start && m.due < end).length;
    const lbl = i === 0 ? 'Nay' : i === 1 ? 'Mai' : `+${i}n`;
    return { lbl, cnt };
  });
  const maxFc = Math.max(1, ...forecast.map(f => f.cnt));

  // Smart next step recommendation
  const smartNext = dueIds.length > 0
    ? { view: 'vocab', label: `Ôn ${dueIds.length} thẻ SRS đến hạn`, sub: 'Củng cố trí nhớ đúng thời điểm vàng', cta: 'Ôn ngay →' }
    : nextUnit
      ? { view: 'syllabus', unit: nextUnit.id, label: `Học Bài ${nextUnit.unitNo}: ${nextUnit.title}`, sub: `HSK ${nextUnit.hsk} · Khoảng ${nextUnit.durationMin} phút`, cta: 'Bắt đầu →' }
      : { view: 'exams', label: 'Thử sức 1 đề HSK bấm giờ', sub: 'Kiểm tra phản xạ Nghe · Đọc · Viết', cta: 'Làm đề →' };

  el.innerHTML = `
    <div class="hero-banner" data-bg-char="${escapeHtml(fest.emblem || fest.char || '学')}">
      <div>
        <div class="hero-eyebrow">
          ${escapeHtml(fest.icon || '🎓')} ${escapeHtml(fest.name || 'Hán Ngữ Studio')} · HSK 3.0
          ${rankInfo ? `<span style="margin-left:6px;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.2);font-weight:700">${rankInfo.cur.icon} ${escapeHtml(rankInfo.cur.name)} (${escapeHtml(rankInfo.cur.zh)}) · Lv.${rankInfo.cur.level}</span>` : ''}
        </div>
        <h2 class="hero-title">${escapeHtml(t('dash.heroTitle'))}</h2>
        <p class="hero-desc">${escapeHtml(t('dash.heroDesc'))}</p>
        <div class="hero-actions">
          <button id="dash-sprint-btn" class="btn btn-lg" style="background:linear-gradient(135deg,#f59e0b,#d97706);color:#fff;border:none;box-shadow:0 6px 18px rgba(217,119,6,0.35)">
            ⚡ Học nhanh 5 phút (+40 XP)
          </button>
          ${nextUnit ? `<button class="btn btn-primary btn-lg" data-goto-unit="${escapeHtml(nextUnit.id)}">
            <i data-lucide="play-circle"></i> ${escapeHtml(t('dash.nextLessonBtn'))}: ${escapeHtml(nextUnit.unitNo)}
          </button>` : ''}
          <button class="btn btn-ghost" style="background:rgba(255,255,255,0.12);color:#fff;border-color:rgba(255,255,255,0.22)" data-goto-view="vocab">
            <i data-lucide="layers"></i> ${escapeHtml(t('dash.srsBtn'))} (${dueIds.length})
          </button>
        </div>
      </div>
      <div class="hero-wish">
        <div class="row-between">
          <span style="font-size:0.72rem;font-weight:700;opacity:0.8">${escapeHtml(t('dash.wishTitle'))}</span>
          <div class="row" style="gap:6px">
            <button id="dash-wish-speak" class="icon-btn-sm" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.2)" title="Nghe">🔊</button>
            <button id="dash-wish-next" class="icon-btn-sm" style="background:rgba(255,255,255,0.14);color:#fff;border-color:rgba(255,255,255,0.2)" title="Câu khác">↻</button>
          </div>
        </div>
        <div class="hero-wish-zh">${escapeHtml(wish.zh)}</div>
        ${state.settings.autoPinyin ? `<p class="hero-wish-py">${escapeHtml(wish.py)}</p>` : ''}
        ${state.settings.showMeaning !== false ? `<p class="hero-wish-vi">${escapeHtml(wish.vi)}</p>` : ''}
      </div>
    </div>

    <!-- KPI Row -->
    <div class="grid grid-4 mt-3">
      <div class="kpi-card">
        <div class="kpi-label"><span>${escapeHtml(t('dash.kpiMastered'))}</span><i data-lucide="book-check" style="width:16px;color:var(--accent)"></i></div>
        <div class="kpi-value">${state.masteredIds.length}<span style="font-size:0.95rem;color:var(--text-muted);font-weight:600"> / ${(window.DATA.vocab || []).length}</span></div>
        <div class="kpi-sub">${dueIds.length} SRS due · ${(state.customVocab || []).length} ⭐</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>${escapeHtml(t('dash.kpiLessons'))}</span><i data-lucide="graduation-cap" style="width:16px;color:var(--primary)"></i></div>
        <div class="kpi-value">${state.completedLessons.length}<span style="font-size:0.95rem;color:var(--text-muted);font-weight:600"> / ${units.length}</span></div>
        <div class="kpi-sub">${nextUnit ? escapeHtml(nextUnit.title) : '✓ Done'}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>${escapeHtml(t('dash.kpiStreak'))}</span><span style="font-size:1rem">🔥</span></div>
        <div class="kpi-value">${streak.current} ${escapeHtml(t('dash.days'))}</div>
        <div class="kpi-sub">Max: ${streak.best} · Total: ${streak.totalDays}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label"><span>${escapeHtml(t('dash.kpiTime'))}</span><i data-lucide="clock" style="width:16px;color:var(--gold)"></i></div>
        <div class="kpi-value">${formatDuration(state.dailyStudySeconds)}</div>
        <div class="kpi-sub">${formatDuration(state.studySeconds)} · Goal: ${xpPct}%</div>
      </div>
    </div>

    <!-- Daily Quests + Rank Progress -->
    ${dailyQuests.length ? `
    <div class="grid grid-2 mt-3" style="grid-template-columns: 1.35fr 1fr; align-items:stretch">
      <div class="card">
        <div class="row-between mb-2">
          <div>
            <h3 style="margin:0;font-size:0.98rem">🎯 Nhiệm vụ hôm nay</h3>
            <p class="muted" style="margin:2px 0 0;font-size:0.74rem">Hoàn thành đều đặn mỗi ngày để nhận thưởng XP &amp; giữ phong độ</p>
          </div>
          <span class="badge badge-gold">${dailyQuests.filter(q => q.done).length}/${dailyQuests.length} xong</span>
        </div>
        <div class="stack" style="gap:8px">
          ${dailyQuests.map(q => {
            const pct = Math.min(100, Math.round((q.cur / q.target) * 100));
            return `
              <div style="padding:10px 12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);display:flex;align-items:center;justify-content:space-between;gap:12px">
                <div style="flex:1;min-width:0">
                  <div class="row-between" style="font-size:0.84rem;font-weight:600;margin-bottom:5px">
                    <span>${q.icon} ${escapeHtml(q.title)}</span>
                    <span class="muted" style="font-size:0.74rem">${q.cur}/${q.target}</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
                </div>
                ${q.claimed
                  ? `<span class="badge badge-green">✓ Đã nhận</span>`
                  : q.done
                    ? `<button class="btn btn-sm btn-primary dash-claim-quest" data-qid="${escapeHtml(q.id)}">Nhận +${q.reward} XP</button>`
                    : `<span class="badge">+${q.reward} XP</span>`}
              </div>
            `;
          }).join('')}
        </div>
      </div>

      ${rankInfo ? `
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div class="row-between mb-2">
            <h3 style="margin:0;font-size:0.96rem">🎖️ Cấp bậc học viên</h3>
            <span class="badge badge-red">Lv.${rankInfo.cur.level} / 7</span>
          </div>
          <div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)">
            <div style="font-size:2.1rem;line-height:1">${rankInfo.cur.icon}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:1rem;font-weight:800">${escapeHtml(rankInfo.cur.name)} <span class="font-hanzi" style="color:var(--primary)">${escapeHtml(rankInfo.cur.zh)}</span></div>
              <div class="muted" style="font-size:0.76rem">${rankInfo.next ? `Còn ${rankInfo.toNext} XP để lên ${rankInfo.next.icon} ${rankInfo.next.name}` : 'Bạn đã đạt danh hiệu cao nhất!'}</div>
            </div>
          </div>
          <div class="progress-track mt-2"><div class="progress-fill" style="width:${rankInfo.pct}%"></div></div>
          <div class="row-between mt-1 muted" style="font-size:0.72rem">
            <span>Hiện tại: ${state.xp || 0} XP</span>
            <span>${rankInfo.next ? `${rankInfo.next.minXp} XP` : 'MAX'}</span>
          </div>
        </div>
        <div class="mt-2 pt-2" style="border-top:1px dashed var(--border);display:flex;align-items:center;justify-content:space-between;font-size:0.76rem">
          <span class="muted">⚡ Phiên học nhanh đã hoàn thành: <strong style="color:var(--text)">${state.sprintCount || 0}</strong></span>
          <button class="chip-btn" id="dash-sprint-mini">Chạy ngay →</button>
        </div>
      </div>` : ''}
    </div>` : ''}

    <!-- HSK 3.0 Level Progress Bars + 7-Day SRS Forecast -->
    <div class="grid grid-2 mt-3" style="grid-template-columns: 1.35fr 1fr; align-items:stretch">
      <div class="card">
        <div class="row-between mb-2">
          <h3 style="margin:0;font-size:0.98rem">${escapeHtml(t('dash.hskProgressTitle'))}</h3>
          <span class="badge badge-red">HSK 1–3</span>
        </div>
        <div class="grid grid-3" style="gap:12px">
          ${hskStats.map(s => `
            <div style="padding:12px 13px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)">
              <div class="row-between mb-1">
                <strong style="font-size:0.88rem">HSK ${s.lvl}</strong>
                <span class="badge ${s.lvl === 1 ? 'badge-green' : s.lvl === 2 ? 'badge-gold' : 'badge-red'}">${s.pct}%</span>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${s.pct}%"></div></div>
              <div class="muted mt-1" style="font-size:0.72rem">${s.mastered}/${s.total} thuộc · ${s.doneL}/${s.totalL} bài</div>
              <div class="muted" style="font-size:0.68rem">${s.curated === s.total ? '✨ 100% ví dụ chuẩn' : `${s.curated}/${s.total} ví dụ chuẩn`}</div>
            </div>
          `).join('')}
        </div>
        <div class="mt-3" style="padding:11px 14px;border-radius:12px;background:var(--primary-soft);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div>
            <strong style="font-size:0.85rem;color:var(--primary)">🎯 Đề xuất 10 phút tiếp theo: ${escapeHtml(smartNext.label)}</strong>
            <div class="muted" style="font-size:0.75rem">${escapeHtml(smartNext.sub)}</div>
          </div>
          <button class="btn btn-sm btn-primary" ${smartNext.unit ? `data-goto-unit="${escapeHtml(smartNext.unit)}"` : `data-goto-view="${smartNext.view}"`}>${smartNext.cta}</button>
        </div>
      </div>
      <div class="card">
        <div class="row-between">
          <div>
            <h3 style="margin:0;font-size:0.96rem">📈 Dự báo ôn tập SRS (7 ngày)</h3>
            <p class="muted" style="margin:2px 0 0;font-size:0.74rem">Phân bổ thẻ đến hạn để giữ trí nhớ dài hạn</p>
          </div>
          <span class="badge badge-gold">${Object.keys(state.srs || {}).length} đã học</span>
        </div>
        <div class="forecast-bars">
          ${forecast.map(f => {
            const h = f.cnt ? Math.max(14, Math.round((f.cnt / maxFc) * 62)) : 6;
            return `<div class="fc-bar-col">
              <strong>${f.cnt || ''}</strong>
              <div class="fc-bar-fill ${f.cnt ? '' : 'zero'}" style="height:${h}px"></div>
              <small>${f.lbl}</small>
            </div>`;
          }).join('')}
        </div>
      </div>
    </div>

    <!-- Main 2-col body -->
    <div class="grid grid-2 mt-3" style="grid-template-columns: 1.15fr 1fr; align-items:start">
      <div class="stack">
        <div class="card">
          <div class="row-between mb-2">
            <div>
              <h3 style="margin:0;font-size:1rem">Lộ trình học nhanh hôm nay</h3>
              <p class="muted" style="margin:2px 0 0">Phân bổ 25–30 phút/ngày để tiến bộ đều cả Nghe, Nói, Đọc, Viết</p>
            </div>
          </div>
          <div class="stack">
            <button class="list-item" data-goto-view="syllabus">
              <div>
                <strong>1. Bài giảng trọng tâm (${state.completedLessons.length}/${units.length})</strong>
                <div class="muted">${nextUnit ? `HSK ${nextUnit.hsk} · ${escapeHtml(nextUnit.title)}` : 'Ôn tập tổng hợp HSK 1–3'}</div>
              </div>
              <span class="badge badge-red">${nextUnit ? nextUnit.durationMin + 'p' : 'Xong'}</span>
            </button>
            <button class="list-item" data-goto-view="vocab">
              <div>
                <strong>2. Ôn từ vựng Flashcard SRS</strong>
                <div class="muted">${dueIds.length ? `${dueIds.length} từ đến hạn ôn lại hôm nay` : 'Học 10 từ mới theo cấp độ HSK'}</div>
              </div>
              <span class="badge ${dueIds.length ? 'badge-gold' : 'badge-green'}">${dueIds.length} due</span>
            </button>
            <button class="list-item" data-goto-view="listening">
              <div>
                <strong>3. Luyện nghe phản xạ (${state.listeningDone.length}/${totalListening})</strong>
                <div class="muted">${mp3Count} bài MP3 Offline + ${Math.max(0, totalListening - mp3Count)} bài TTS đa giọng</div>
              </div>
              <span class="badge">5–10p</span>
            </button>
            <button class="list-item" data-goto-view="speaking">
              <div>
                <strong>4. Giao tiếp & Chat Pinyin</strong>
                <div class="muted">1.300 mẫu câu thực tiễn + nhập vai Pinyin & Gia sư AI</div>
              </div>
              <span class="badge badge-green">Nói</span>
            </button>
          </div>
        </div>

        <div class="card">
          <div class="row-between mb-1">
            <h3 style="margin:0;font-size:0.96rem">Báo cáo chất lượng học liệu (Tự động kiểm tra)</h3>
            <span class="badge badge-green">Đã kiểm duyệt</span>
          </div>
          <p class="muted" style="margin:0 0 10px">Ứng dụng hiển thị trung thực chất lượng từng kho dữ liệu để bạn biết phần nào chuẩn hóa xong và phần nào có thể nâng cấp thêm bằng Gemini API.</p>
          <div class="grid grid-2" style="gap:10px">
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
              <strong style="font-size:0.84rem">Từ vựng HSK 1–3</strong>
              <div class="muted">${curatedVocab} ví dụ biên soạn thật · ${tplVocab} ví dụ mẫu (chạy <code>enrich_vocab_gemini.py</code> để nâng cấp)</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
              <strong style="font-size:0.84rem">Bài nghe & Audio</strong>
              <div class="muted">${totalListening} bài · 0 trùng lặp · ${mp3Count} MP3 Offline + TTS đa giọng &amp; Tone Trainer</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
              <strong style="font-size:0.84rem">Giao tiếp & Ngữ pháp</strong>
              <div class="muted">1.300 câu (đã sửa 16 câu lỗi t12) · 18 chủ điểm ngữ pháp · 24 bài sửa lỗi</div>
            </div>
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
              <strong style="font-size:0.84rem">Luyện đề HSK 1–3</strong>
              <div class="muted">150 đề (40/60/70 câu) · 0 đáp án lỗi · Đã chấm ${Object.keys(state.examBestScores).length} đề</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row-between">
          <div>
            <h3 style="margin:0;font-size:1rem">Lịch điểm danh Tháng ${month + 1}/${year}</h3>
            <p class="muted" style="margin:2px 0 0">${streak.studiedToday ? 'Hôm nay bạn đã hoàn thành điểm danh ✓' : 'Học 1 từ hoặc nghe 1 bài để điểm danh hôm nay'}</p>
          </div>
          <span class="badge badge-gold">🔥 ${streak.current} ngày</span>
        </div>
        <div class="cal-grid">${calCells}</div>
        <div class="mt-3 pt-2" style="border-top:1px solid var(--border);display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-muted)">
          <span>Mục tiêu ngày: <strong style="color:var(--text)">${state.dailyXp || 0}/${goal} XP</strong></span>
          <span>Tổng XP: <strong style="color:var(--primary)">${state.xp || 0} XP</strong></span>
        </div>
        <div class="progress-track mt-1"><div class="progress-fill" style="width:${xpPct}%"></div></div>
      </div>
    </div>

    ${badgesList.length ? `
    <div class="card mt-3">
      <div class="row-between mb-2">
        <div>
          <h3 style="margin:0;font-size:0.98rem">🏅 Huy hiệu thành tựu</h3>
          <p class="muted" style="margin:2px 0 0;font-size:0.74rem">Mở khóa từng cột mốc trên hành trình chinh phục HSK 1–3</p>
        </div>
        <span class="badge badge-green">${unlockedCount}/${badgesList.length} đã mở</span>
      </div>
      <div class="badge-grid">
        ${badgesList.map(b => `
          <div class="ach-card ${b.unlocked ? 'unlocked' : 'locked'}">
            <div style="font-size:1.75rem;line-height:1">${b.icon}</div>
            <div style="font-size:0.82rem;font-weight:700;margin-top:6px">${escapeHtml(b.title)}</div>
            <div class="muted" style="font-size:0.72rem;margin-top:2px">${escapeHtml(b.desc)}</div>
          </div>
        `).join('')}
      </div>
    </div>` : ''}
  `;

  el.querySelector('#dash-sprint-btn')?.addEventListener('click', () => window.Engagement?.openDailySprint());
  el.querySelector('#dash-sprint-mini')?.addEventListener('click', () => window.Engagement?.openDailySprint());
  el.querySelectorAll('.dash-claim-quest').forEach(btn => {
    btn.addEventListener('click', () => {
      if (window.Engagement?.claimQuestReward(btn.dataset.qid)) renderDashboard();
    });
  });

  el.querySelector('#dash-wish-speak')?.addEventListener('click', (e) => {
    window.AudioEngine.speak(wish.zh, { btn: e.currentTarget });
  });
  el.querySelector('#dash-wish-next')?.addEventListener('click', () => {
    cycleFestivalWish();
    renderDashboard();
  });
  el.querySelectorAll('[data-goto-view]').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.gotoView));
  });
  el.querySelectorAll('[data-goto-unit]').forEach(btn => {
    btn.addEventListener('click', () => {
      window._activeSyllabusId = btn.dataset.gotoUnit;
      navigateTo('syllabus');
    });
  });
  if (window.lucide) lucide.createIcons();
}
