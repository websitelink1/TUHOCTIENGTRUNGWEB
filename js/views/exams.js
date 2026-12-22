/* ==================== HSK 1–3 MOCK EXAMS (50 SETS / LEVEL) ==================== */
const EXAMS_PER_LEVEL = 50;
let examSelectedLevel = 1;
let examStatusFilter = 'all'; // all | todo | done
let activeExam = null;
let activeExamNo = 1;
let activeExamQuestions = [];
let examAnswers = {};
let examSubmitted = false;
let examSection = 'all';
let examTimer = null;
let examSecondsLeft = 0;

function seededRng(seed) {
  return function () {
    let t = (seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle(arr, rng) {
  const c = arr.slice();
  for (let i = c.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [c[i], c[j]] = [c[j], c[i]];
  }
  return c;
}

function buildExamQuestions(levelObj, examNo) {
  const rng = seededRng(levelObj.level * 10000 + examNo * 97);
  const baseQ = (levelObj.questions || []).map(q => ({ ...q }));
  const targetCount = baseQ.length;
  // Build diverse extra questions from vocab + listening of the same level
  const lvlVocab = (window.DATA.vocab || []).filter(v => v.hsk <= levelObj.level);
  const pool = seededShuffle(lvlVocab, rng);
  const generated = [];
  for (let i = 0; i < Math.min(pool.length, Math.floor(targetCount / 2)); i++) {
    const w = pool[i];
    const dist = seededShuffle(lvlVocab.filter(x => x.id !== w.id), rng).slice(0, 3);
    const opts = seededShuffle([w, ...dist], rng);
    const mode = i % 3;
    if (mode === 0) {
      generated.push({
        section: 'Nghe', audio: w.exHanzi || w.hanzi,
        prompt: `Nghe và chọn nghĩa đúng của từ "${w.hanzi}":`,
        options: opts.map(o => o.meaning),
        ans: opts.findIndex(o => o.id === w.id),
        exp: `${w.hanzi} (${w.pinyin}) = ${w.meaning}.`
      });
    } else if (mode === 1) {
      generated.push({
        section: 'Đọc',
        prompt: `Chọn chữ Hán đúng cho phiên âm "${w.pinyin}" (${w.meaning}):`,
        options: opts.map(o => o.hanzi),
        ans: opts.findIndex(o => o.id === w.id),
        exp: `${w.hanzi} (${w.pinyin}) = ${w.meaning}.`
      });
    } else {
      generated.push({
        section: levelObj.level >= 3 ? 'Viết' : 'Đọc',
        prompt: `Chọn Pinyin đúng của chữ "${w.hanzi}":`,
        options: opts.map(o => o.pinyin),
        ans: opts.findIndex(o => o.id === w.id),
        exp: `${w.hanzi} đọc là "${w.pinyin}" (${w.meaning}).`
      });
    }
  }
  const merged = seededShuffle([...baseQ.slice(examNo % baseQ.length), ...generated, ...baseQ], rng);
  // Strictly deduplicate questions within the same test session
  const seen = new Set();
  const unique = [];
  for (const q of merged) {
    const sig = `${(q.prompt || '').trim()}::${(q.audio || '').trim()}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    unique.push(q);
    if (unique.length >= targetCount) break;
  }
  return unique;
}

function stopExamTimer() {
  if (examTimer) { clearInterval(examTimer); examTimer = null; }
}

function renderExams() {
  const el = document.getElementById('view-exams');
  if (!el) return;
  const levels = window.DATA.exams || [];

  if (activeExam) {
    const filteredIdx = activeExamQuestions
      .map((q, i) => ({ q, i }))
      .filter(({ q }) => examSection === 'all' || q.section === examSection);

    const mins = Math.floor(examSecondsLeft / 60);
    const secs = String(examSecondsLeft % 60).padStart(2, '0');
    const answered = Object.keys(examAnswers).length;
    const score = examSubmitted ? activeExamQuestions.filter((q, i) => examAnswers[i] === (q.ans ?? q.answerIdx ?? 0)).length : 0;
    const pct = examSubmitted ? Math.round((score / Math.max(1, activeExamQuestions.length)) * 100) : 0;
    const scaled = examSubmitted ? Math.round((score / Math.max(1, activeExamQuestions.length)) * activeExam.maxScore) : 0;

    el.innerHTML = `
      <div class="card mb-3">
        <div class="row-between">
          <div>
            <button id="ex-back-btn" class="btn btn-sm btn-ghost mb-1">${escapeHtml(t('exams.back'))}</button>
            <h2 style="margin:0;font-size:1.25rem">${escapeHtml(activeExam.name)} · #${activeExamNo}</h2>
            <span class="muted">${activeExamQuestions.length} Q · ${answered}/${activeExamQuestions.length} · Pass ${activeExam.passScore}/${activeExam.maxScore}</span>
          </div>
          <div class="row">
            <span class="stat-pill" id="ex-timer">⏱ ${mins}:${secs}</span>
            ${!examSubmitted ? `<button id="ex-submit-btn" class="btn btn-primary">${escapeHtml(t('exams.submit'))}</button>` : `<button id="ex-retry-btn" class="btn btn-accent">${escapeHtml(t('exams.retry'))}</button>`}
          </div>
        </div>
        ${examSubmitted ? `
          <div class="feedback-box ${scaled >= activeExam.passScore ? 'ok' : 'err'} mt-2">
            <strong>${scaled >= activeExam.passScore ? `🎉 ${escapeHtml(t('exams.pass'))}!` : `💪 ${escapeHtml(t('exams.fail'))}!`}</strong>
            ${score}/${activeExamQuestions.length} (<strong>${pct}%</strong>) → <strong>${scaled} / ${activeExam.maxScore}</strong> (pass: ${activeExam.passScore}).
          </div>` : ''}
        <div class="row mt-2" style="gap:6px">
          ${['all', 'Nghe', 'Đọc', 'Viết'].map(s => `<button class="chip-btn ex-sec-btn" data-sec="${s}" style="${examSection === s ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}">${s === 'all' ? 'Tất cả phần' : s}</button>`).join('')}
        </div>
      </div>

      <div class="stack">
        ${filteredIdx.map(({ q, i }) => {
          const picked = examAnswers[i];
          const ansIdx = q.ans ?? q.answerIdx ?? 0;
          return `
            <div class="card" style="padding:16px">
              <div class="row-between mb-1">
                <span class="badge">${escapeHtml(q.section || 'Đọc')} · Câu ${i + 1}</span>
                ${q.audio ? `<button class="btn btn-sm btn-ghost ex-audio-btn" data-speak="${escapeHtml(q.audio)}">🔊 Nghe câu</button>` : ''}
              </div>
              <p style="margin:6px 0 10px;font-weight:600">${escapeHtml(q.prompt)}</p>
              <div class="grid grid-2" style="gap:8px">
                ${(q.options || []).map((opt, oi) => {
                  let cls = 'opt-btn ex-opt-btn';
                  if (examSubmitted) {
                    if (oi === ansIdx) cls += ' correct';
                    else if (picked === oi && picked !== ansIdx) cls += ' wrong';
                  } else if (picked === oi) cls += ' selected';
                  return `<button class="${cls}" data-q="${i}" data-o="${oi}" ${examSubmitted ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
                }).join('')}
              </div>
              ${examSubmitted && q.exp ? `<div class="muted mt-2" style="font-size:0.8rem">💡 ${escapeHtml(q.exp)}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;

    el.querySelector('#ex-back-btn').onclick = () => { stopExamTimer(); activeExam = null; renderExams(); };
    el.querySelectorAll('.ex-sec-btn').forEach(b => b.onclick = () => { examSection = b.dataset.sec; renderExams(); });
    el.querySelectorAll('.ex-audio-btn').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }));
    el.querySelectorAll('.ex-opt-btn').forEach(b => b.onclick = () => {
      examAnswers[parseInt(b.dataset.q, 10)] = parseInt(b.dataset.o, 10);
      renderExams();
    });
    el.querySelector('#ex-submit-btn')?.addEventListener('click', submitActiveExam);
    el.querySelector('#ex-retry-btn')?.addEventListener('click', () => startExam(activeExam, activeExamNo));
    return;
  }

  const lvlObj = levels.find(l => l.level === examSelectedLevel) || levels[0];
  const sets = Array.from({ length: EXAMS_PER_LEVEL }, (_, i) => i + 1).filter(no => {
    const has = !!state.examBestScores[`${examSelectedLevel}_${no}`];
    if (examStatusFilter === 'done') return has;
    if (examStatusFilter === 'todo') return !has;
    return true;
  });

  el.innerHTML = `
    <div class="grid grid-3 mb-3">
      ${levels.map(l => {
        const doneCnt = Object.keys(state.examBestScores).filter(k => k.startsWith(`${l.level}_`)).length;
        return `
          <button class="card card-hover" style="text-align:left;border-color:${l.level === examSelectedLevel ? 'var(--primary)' : 'var(--border)'};cursor:pointer" data-exlvl="${l.level}">
            <div class="row-between">
              <strong style="font-size:1.15rem">${escapeHtml(l.name)}</strong>
              <span class="badge ${l.level === examSelectedLevel ? 'badge-red' : ''}">${doneCnt}/${EXAMS_PER_LEVEL} đề</span>
            </div>
            <p class="muted" style="margin:6px 0 4px">${escapeHtml(l.subtitle)}</p>
            <div style="font-size:0.78rem;color:var(--text-2)">${l.questions.length} câu · ${l.durationMin} phút · Đạt ${l.passScore}/${l.maxScore}</div>
          </button>
        `;
      }).join('')}
    </div>

    <div class="card">
      <div class="row-between mb-3">
        <div>
          <h2 style="margin:0;font-size:1.15rem">50 Bộ đề ${escapeHtml(lvlObj?.name || '')} (Đa dạng câu hỏi)</h2>
          <span class="muted">${escapeHtml(lvlObj?.blueprint || '')}</span>
        </div>
        <div class="subtabs">
          <button class="subtab ${examStatusFilter === 'all' ? 'active' : ''}" data-ef="all">Tất cả</button>
          <button class="subtab ${examStatusFilter === 'todo' ? 'active' : ''}" data-ef="todo">Chưa làm</button>
          <button class="subtab ${examStatusFilter === 'done' ? 'active' : ''}" data-ef="done">Đã làm</button>
        </div>
      </div>
      <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px">
        ${sets.map(no => {
          const rec = state.examBestScores[`${examSelectedLevel}_${no}`];
          return `
            <button class="card card-hover" style="padding:12px;text-align:center;cursor:pointer;${rec ? 'border-color:var(--accent)' : ''}" data-start-no="${no}">
              <strong style="font-size:0.9rem">Đề ${no}</strong>
              <div class="muted" style="font-size:0.74rem;margin-top:3px">${rec ? `✅ ${rec.score}/${rec.max}` : escapeHtml(t('exams.todo'))}</div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    <div class="card mt-3">
      <h3 style="margin:0 0 10px;font-size:0.98rem">${escapeHtml(t('exams.historyTitle'))}</h3>
      ${(state.examHistory && state.examHistory.length) ? `
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>Ngày</th><th>Đề</th><th>Điểm</th><th>Kết quả</th></tr></thead>
            <tbody>
              ${state.examHistory.slice(0, 12).map(h => `
                <tr>
                  <td class="muted">${new Date(h.ts).toLocaleDateString()}</td>
                  <td><strong>HSK ${h.level} · #${h.examNo}</strong></td>
                  <td>${h.score} / ${h.max}${typeof h.pct === 'number' ? ` (${h.pct}%)` : ''}</td>
                  <td><span class="badge ${h.passed ? 'badge-green' : 'badge-gold'}">${h.passed ? escapeHtml(t('exams.pass')) : escapeHtml(t('exams.fail'))}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : `<p class="muted" style="margin:0">${escapeHtml(t('exams.noHistory'))}</p>`}
    </div>
  `;

  el.querySelectorAll('[data-exlvl]').forEach(b => b.onclick = () => { examSelectedLevel = parseInt(b.dataset.exlvl, 10); renderExams(); });
  el.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { examStatusFilter = b.dataset.ef; renderExams(); });
  el.querySelectorAll('[data-start-no]').forEach(b => b.onclick = () => startExam(lvlObj, parseInt(b.dataset.startNo, 10)));
}

function startExam(lvlObj, no) {
  stopExamTimer();
  activeExam = lvlObj;
  activeExamNo = no;
  activeExamQuestions = buildExamQuestions(lvlObj, no);
  examAnswers = {};
  examSubmitted = false;
  examSection = 'all';
  examSecondsLeft = (lvlObj.durationMin || 40) * 60;
  examTimer = setInterval(() => {
    examSecondsLeft--;
    const tEl = document.getElementById('ex-timer');
    if (tEl) tEl.textContent = `⏱ ${Math.floor(examSecondsLeft / 60)}:${String(examSecondsLeft % 60).padStart(2, '0')}`;
    if (examSecondsLeft <= 0) submitActiveExam();
  }, 1000);
  renderExams();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function submitActiveExam() {
  if (examSubmitted) return;
  stopExamTimer();
  examSubmitted = true;
  let correct = 0;
  activeExamQuestions.forEach((q, i) => {
    const ansIdx = q.ans ?? q.answerIdx ?? 0;
    if (examAnswers[i] === ansIdx) correct++;
    else addMistake({ source: `${activeExam.name} Đề ${activeExamNo}`, hanzi: q.audio || q.prompt.slice(0, 28), pinyin: '', note: q.exp || '' });
  });
  const pct = Math.round((correct / Math.max(1, activeExamQuestions.length)) * 100);
  const scaled = Math.round((correct / Math.max(1, activeExamQuestions.length)) * activeExam.maxScore);
  const key = `${activeExam.level}_${activeExamNo}`;
  const prev = state.examBestScores[key];
  if (!prev || scaled >= prev.score) {
    state.examBestScores[key] = { score: scaled, max: activeExam.maxScore, pct, ts: Date.now() };
  }
  if (!Array.isArray(state.examHistory)) state.examHistory = [];
  state.examHistory.unshift({
    ts: Date.now(),
    level: activeExam.level,
    examNo: activeExamNo,
    score: scaled,
    max: activeExam.maxScore,
    pct,
    passed: scaled >= activeExam.passScore
  });
  if (state.examHistory.length > 50) state.examHistory.length = 50;
  addXp(30);
  recordStudyActivity(3);
  playFxTone(scaled >= activeExam.passScore);
  saveState();
  renderExams();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
