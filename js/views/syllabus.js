/* ==================== SYLLABUS & LECTURES VIEW (HSK 0 -> 3) ==================== */
window._activeSyllabusId = window._activeSyllabusId || 'pinyin-lab';

function renderSyllabus() {
  const el = document.getElementById('view-syllabus');
  if (!el) return;
  const prevListScroll = el.querySelector('.list-scroll')?.scrollTop || 0;
  const syl = window.DATA.syllabus;
  if (!syl) { el.innerHTML = `<div class="card">Chưa tải được giáo trình.</div>`; return; }

  const units = syl.units || [];
  const filteredUnits = state.hskFilter === 'all' ? units : units.filter(u => String(u.hsk) === state.hskFilter);
  const activeId = window._activeSyllabusId;

  const sidebarItems = `
    <button class="list-item ${activeId === 'pinyin-lab' ? 'active' : ''}" data-unit-id="pinyin-lab">
      <div>
        <strong style="font-size:0.84rem">Nền tảng 0 · Pinyin & Thanh điệu</strong>
        <div class="muted">4 thanh · Biến điệu · Âm khó</div>
      </div>
      <span class="badge badge-red">Gốc</span>
    </button>
    ${filteredUnits.map(u => {
      const done = state.completedLessons.includes(u.id);
      return `
        <button class="list-item ${activeId === u.id ? 'active' : ''}" data-unit-id="${escapeHtml(u.id)}">
          <div style="min-width:0">
            <div class="row" style="gap:6px;margin-bottom:2px">
              <span class="badge ${u.hsk === 1 ? 'badge-green' : u.hsk === 2 ? 'badge-gold' : 'badge-red'}">HSK ${u.hsk}</span>
              <span class="muted" style="font-size:0.72rem">Bài ${u.unitNo} · ${u.durationMin}p</span>
            </div>
            <strong style="font-size:0.84rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(u.title)}</strong>
          </div>
          <span style="font-size:1rem">${done ? '✅' : '○'}</span>
        </button>
      `;
    }).join('')}
  `;

  let mainHtml = '';
  if (activeId === 'pinyin-lab') {
    const lab = syl.pinyinLab;
    mainHtml = `
      <div class="card">
        <span class="badge badge-red mb-1">Nền tảng bắt buộc</span>
        <h2 style="margin:4px 0 6px;font-size:1.35rem">${escapeHtml(lab.title)}</h2>
        <p style="color:var(--text-2);margin:0 0 18px">${escapeHtml(lab.intro)}</p>

        <h3 style="margin:0 0 10px;font-size:1rem">1. Hệ thống 4 Thanh điệu + Thanh nhẹ</h3>
        <div class="grid grid-3">
          ${lab.tones.map(t => `
            <div style="padding:14px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
              <div class="row-between">
                <strong style="color:var(--primary);font-size:1.05rem">${escapeHtml(t.mark)} · <span class="font-hanzi">${escapeHtml(t.sample)}</span></strong>
                <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(t.sample)}" title="Nghe">🔊</button>
              </div>
              <div style="font-weight:700;font-size:0.86rem;margin-top:6px">${escapeHtml(t.name)}</div>
              <div class="muted">${escapeHtml(t.pinyin)} — ${escapeHtml(t.meaning)} (${escapeHtml(t.contour)})</div>
              <p style="font-size:0.8rem;color:var(--text-2);margin:6px 0 0">${escapeHtml(t.tip)}</p>
            </div>
          `).join('')}
        </div>

        <h3 style="margin:22px 0 10px;font-size:1rem">2. Quy tắc Biến điệu cực quan trọng</h3>
        <div class="stack">
          ${lab.sandhiRules.map(r => `
            <div class="dialogue-line" style="justify-content:space-between;align-items:center">
              <div>
                <strong style="font-size:0.9rem">${escapeHtml(r.rule)}</strong>
                <div class="mt-1" style="font-size:0.85rem">
                  <span class="font-hanzi" style="font-weight:700;font-size:1.05rem">${escapeHtml(r.example)}</span>
                  <span class="muted"> · Viết: <code>${escapeHtml(r.written)}</code> → Đọc thật: <strong style="color:var(--primary)">${escapeHtml(r.spoken)}</strong></span>
                </div>
                <p class="muted" style="margin:4px 0 0">${escapeHtml(r.explain)}</p>
              </div>
              <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(r.example)}" title="Nghe">🔊</button>
            </div>
          `).join('')}
        </div>

        <h3 style="margin:22px 0 10px;font-size:1rem">3. Cặp âm người Việt dễ nhầm nhất</h3>
        <div class="grid grid-3">
          ${lab.trickyInitials.map(i => `
            <div style="padding:14px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
              <div class="row-between">
                <strong style="font-size:0.86rem">${escapeHtml(i.group)}</strong>
                <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(i.sample)}" title="Nghe">🔊</button>
              </div>
              <div style="color:var(--primary);font-weight:700;font-size:0.92rem;margin:6px 0">${escapeHtml(i.pairs)}</div>
              <p class="muted" style="margin:0">${escapeHtml(i.tip)}</p>
            </div>
          `).join('')}
        </div>

        <div class="mt-4 row" style="justify-content:flex-end">
          <button class="btn btn-primary" data-unit-id="u1">Bắt đầu Bài 1: Chào hỏi & Giới thiệu →</button>
        </div>
      </div>
    `;
  } else {
    const unit = units.find(u => u.id === activeId) || units[0];
    const done = state.completedLessons.includes(unit.id);
    const vocabList = (unit.vocabIds || []).map(id => (window.DATA.vocab || []).find(v => v.id === id)).filter(Boolean);
    const nextIdx = units.findIndex(u => u.id === unit.id) + 1;
    const nextUnit = units[nextIdx] || null;

    mainHtml = `
      <div class="card">
        <div class="row-between mb-2">
          <div class="row" style="gap:8px">
            <span class="badge ${unit.hsk === 1 ? 'badge-green' : unit.hsk === 2 ? 'badge-gold' : 'badge-red'}">HSK ${unit.hsk} · Bài ${unit.unitNo}</span>
            <span class="badge">⏱ ${unit.durationMin} phút</span>
            ${done ? '<span class="badge badge-green">✅ Đã hoàn thành</span>' : ''}
          </div>
          <button id="syl-toggle-done" class="btn btn-sm ${done ? 'btn-ghost' : 'btn-accent'}">
            ${done ? 'Đánh dấu chưa học' : '✓ Hoàn thành bài (+25 XP)'}
          </button>
        </div>

        <h2 style="margin:4px 0 2px;font-size:1.45rem">${escapeHtml(unit.title)}</h2>
        <div class="font-hanzi" style="font-size:1.15rem;color:var(--primary);font-weight:600;margin-bottom:14px">${escapeHtml(unit.zhTitle)}</div>

        <div style="padding:14px 16px;border-radius:14px;background:var(--primary-soft);border:1px solid color-mix(in srgb,var(--primary) 20%,transparent)">
          <strong style="font-size:0.84rem;color:var(--primary)">🎯 Mục tiêu bài học</strong>
          <ul style="margin:6px 0 0;padding-left:20px;font-size:0.86rem">
            ${unit.objectives.map(o => `<li>${escapeHtml(o)}</li>`).join('')}
          </ul>
        </div>

        <div class="mt-3">
          <h3 style="margin:0 0 6px;font-size:1rem">📖 Bài giảng trọng tâm</h3>
          <p style="margin:0;color:var(--text-2);font-size:0.92rem;line-height:1.7">${escapeHtml(unit.lecture)}</p>
        </div>

        <div class="mt-3">
          <h3 style="margin:0 0 10px;font-size:1rem">🧩 Cấu trúc ngữ pháp</h3>
          <div class="stack">
            ${unit.grammar.map(g => `
              <div style="padding:14px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
                <div class="row-between">
                  <strong style="color:var(--primary);font-size:0.92rem">${escapeHtml(g.formula)}</strong>
                  <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(g.example)}" title="Nghe ví dụ">🔊</button>
                </div>
                <p class="muted" style="margin:4px 0 8px">${escapeHtml(g.explain)}</p>
                <div class="font-hanzi" style="font-size:1.08rem;font-weight:600">${escapeHtml(g.example)}</div>
                <div style="font-size:0.82rem;color:var(--primary)">${escapeHtml(g.pinyin)}</div>
                <div class="muted">${escapeHtml(g.vi)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div class="mt-3">
          <div class="row-between mb-2">
            <h3 style="margin:0;font-size:1rem">💬 Hội thoại thực tế</h3>
            <button id="syl-play-dialogue" class="btn btn-sm btn-ghost">▶ Nghe toàn bộ hội thoại</button>
          </div>
          <div class="stack">
            ${unit.dialogue.map(d => `
              <div class="dialogue-line">
                <span class="speaker-tag ${d.speaker === 'B' ? 'b' : ''}">${escapeHtml(d.speaker)}</span>
                <div style="flex:1">
                  <div class="font-hanzi" style="font-size:1.1rem;font-weight:600">${escapeHtml(d.zh)}</div>
                  <div style="font-size:0.82rem;color:var(--primary);font-weight:500">${escapeHtml(d.py)}</div>
                  <div class="muted">${escapeHtml(d.vi)}</div>
                </div>
                <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(d.zh)}" title="Nghe câu này">🔊</button>
              </div>
            `).join('')}
          </div>
        </div>

        ${vocabList.length ? `
          <div class="mt-3">
            <h3 style="margin:0 0 10px;font-size:1rem">📚 Từ mới trọng tâm trong bài (${vocabList.length})</h3>
            <div class="grid grid-3" style="gap:10px">
              ${vocabList.map(v => `
                <div style="padding:11px 13px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;gap:8px">
                  <div>
                    <div class="font-hanzi" style="font-size:1.2rem;font-weight:700">${escapeHtml(v.hanzi)}</div>
                    <div style="font-size:0.76rem;color:var(--primary);font-weight:600">${escapeHtml(v.pinyin)}</div>
                    <div class="muted" style="font-size:0.76rem">${escapeHtml(v.meaning)}</div>
                  </div>
                  <button class="icon-btn-sm syl-speak-btn" data-speak="${escapeHtml(v.hanzi)}" title="Nghe">🔊</button>
                </div>
              `).join('')}
            </div>
          </div>` : ''}

        <div class="mt-3" style="padding:13px 15px;border-radius:12px;background:var(--gold-soft);border:1px solid color-mix(in srgb,var(--gold) 28%,transparent)">
          <strong style="font-size:0.84rem;color:var(--gold)">💡 Mẹo giao tiếp & văn hóa</strong>
          <p style="margin:4px 0 0;font-size:0.86rem;color:var(--text)">${escapeHtml(unit.culturalTip)}</p>
        </div>

        <div class="mt-3 card" style="background:var(--surface-2)">
          <strong style="font-size:0.9rem">⚡ Kiểm tra nhanh cuối bài</strong>
          <p style="margin:6px 0 10px;font-size:0.9rem;font-weight:600">${escapeHtml(unit.miniQuiz.q)}</p>
          <div class="stack" id="syl-quiz-opts">
            ${unit.miniQuiz.options.map((opt, idx) => `<button class="opt-btn syl-q-opt" data-idx="${idx}">${escapeHtml(opt)}</button>`).join('')}
          </div>
          <div id="syl-quiz-fb" class="feedback-box hidden"></div>
        </div>

        <div class="mt-3 row-between">
          <button class="btn btn-ghost" data-unit-id="pinyin-lab">← Về Pinyin Lab</button>
          ${nextUnit ? `<button class="btn btn-primary" data-unit-id="${escapeHtml(nextUnit.id)}">Bài tiếp theo: ${escapeHtml(nextUnit.title)} →</button>` : ''}
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="split-layout">
      <div class="card" style="padding:14px">
        <div class="row-between mb-2">
          <strong style="font-size:0.88rem">Giáo trình (${state.completedLessons.length}/${units.length})</strong>
          <span class="badge badge-green">${Math.round((state.completedLessons.length / Math.max(1, units.length)) * 100)}%</span>
        </div>
        <div class="progress-track mb-2"><div class="progress-fill" style="width:${Math.round((state.completedLessons.length / Math.max(1, units.length)) * 100)}%"></div></div>
        <div class="list-scroll">${sidebarItems}</div>
      </div>
      <div>${mainHtml}</div>
    </div>
  `;

  el.querySelectorAll('[data-unit-id]').forEach(b => b.addEventListener('click', () => {
    window._activeSyllabusId = b.dataset.unitId;
    renderSyllabus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  el.querySelectorAll('.syl-speak-btn').forEach(b => b.addEventListener('click', (e) => {
    recordStudyActivity(1);
    window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget });
  }));
  el.querySelector('#syl-play-dialogue')?.addEventListener('click', () => {
    const unit = units.find(u => u.id === activeId);
    if (unit) { recordStudyActivity(1); window.AudioEngine.speakQueue(unit.dialogue); }
  });
  el.querySelector('#syl-toggle-done')?.addEventListener('click', () => {
    const unit = units.find(u => u.id === activeId);
    if (!unit) return;
    if (state.completedLessons.includes(unit.id)) {
      state.completedLessons = state.completedLessons.filter(id => id !== unit.id);
      showToast('Đã bỏ đánh dấu bài học.');
    } else {
      state.completedLessons.push(unit.id);
      addXp(25);
      recordStudyActivity(2);
      playFxTone(true);
      showToast(`🎉 Hoàn thành Bài ${unit.unitNo}! +25 XP`);
    }
    saveState();
    renderSyllabus();
  });
  el.querySelectorAll('.syl-q-opt').forEach(btn => btn.addEventListener('click', () => {
    const unit = units.find(u => u.id === activeId);
    if (!unit) return;
    const idx = parseInt(btn.dataset.idx, 10);
    const ok = idx === unit.miniQuiz.ans;
    el.querySelectorAll('.syl-q-opt').forEach((b, i) => {
      b.disabled = true;
      if (i === unit.miniQuiz.ans) b.classList.add('correct');
      else if (i === idx && !ok) b.classList.add('wrong');
    });
    const fb = el.querySelector('#syl-quiz-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = (ok ? 'Chính xác! (+10 XP) — ' : 'Chưa đúng. ') + unit.miniQuiz.exp;
    if (ok) { addXp(10); recordStudyActivity(1); saveState(); }
    playFxTone(ok);
  }));
  const sylScroll = el.querySelector('.list-scroll');
  if (sylScroll) sylScroll.scrollTop = prevListScroll;
  if (window.lucide) lucide.createIcons();
}
