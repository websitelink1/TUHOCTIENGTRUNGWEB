/* ==================== HSK 1–3 MOCK EXAMS (OFFICIAL HSK 3.0 / CTI FORMAT) ==================== */
const EXAMS_PER_LEVEL = 50;
const OFFICIAL_SPEC = {
  1: {
    name: 'HSK 1', subtitle: 'Sơ cấp 1 · 497 từ (HSK 3.0)',
    blueprint: 'Chuẩn CTI HSK 3.0: 40 câu (20 Nghe + 20 Đọc · có Pinyin) · 35 phút · Đạt ≥ 120/200',
    durationMin: 35, maxScore: 200, passScore: 120,
    counts: { Nghe: 20, 'Đọc': 20, 'Viết': 0 },
    hidePinyinInReal: false
  },
  2: {
    name: 'HSK 2', subtitle: 'Sơ cấp 2 · 746 từ (HSK 3.0)',
    blueprint: 'Chuẩn CTI HSK 3.0: 60 câu (25 Nghe + 25 Đọc + 10 Viết) · 55 phút · Đạt ≥ 180/300',
    durationMin: 55, maxScore: 300, passScore: 180,
    counts: { Nghe: 25, 'Đọc': 25, 'Viết': 10 },
    hidePinyinInReal: false
  },
  3: {
    name: 'HSK 3', subtitle: 'Sơ cấp 3 · 952 từ (HSK 3.0)',
    blueprint: 'Chuẩn CTI HSK 3.0: 70 câu (30 Nghe + 30 Đọc + 10 Viết · không Pinyin khi thi thật) · 78 phút · Đạt ≥ 180/300',
    durationMin: 78, maxScore: 300, passScore: 180,
    counts: { Nghe: 30, 'Đọc': 30, 'Viết': 10 },
    hidePinyinInReal: true
  }
};

let examSelectedLevel = 1;
let examStatusFilter = 'all'; // all | todo | done
let examRunMode = 'exam';     // exam (CTI Real: timer + 2 audio plays) | practice (unlimited + instant check)
let activeExam = null;
let activeExamNo = 1;
let activeExamQuestions = [];
let examAnswers = {};         // idx -> number (mc/tf) | string (hanzi_fill) | number[] (reorder token indices)
let examFlags = new Set();    // flagged question indices for review
let examAudioPlays = {};      // idx -> count played
let examPracticeChecked = new Set(); // checked indices in practice mode
let examSubmitted = false;
let examSection = 'all';      // all | Nghe | Đọc | Viết | wrong
let examTimer = null;
let examSecondsLeft = 0;
let examElapsedSeconds = 0;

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

function normZh(s) {
  return String(s || '').replace(/[\s，。！？、；：,.!?;:"'“”‘’（）()]/g, '').trim();
}

function isQuestionAnswered(q, val) {
  if (q.qtype === 'reorder') return Array.isArray(val) && val.length === (q.tokens || []).length;
  if (q.qtype === 'hanzi_fill') return typeof val === 'string' && val.trim().length > 0;
  return val !== undefined && val !== null;
}

function isQuestionCorrect(q, val) {
  if (!isQuestionAnswered(q, val)) return false;
  if (q.qtype === 'reorder') {
    const built = val.map(ti => q.tokens[ti]).join('');
    return normZh(built) === normZh(q.answer);
  }
  if (q.qtype === 'hanzi_fill') {
    return normZh(val) === normZh(q.answer);
  }
  const ansIdx = q.ans ?? q.answerIdx ?? 0;
  return val === ansIdx;
}

function buildExamQuestions(levelObj, examNo) {
  const lvl = levelObj.level;
  const spec = OFFICIAL_SPEC[lvl] || OFFICIAL_SPEC[1];
  const rng = seededRng(lvl * 10007 + examNo * 131);
  const bank = window.DATA.examBank || {};
  const allListening = (window.DATA.listening || []).filter(x => x.hsk <= lvl);
  const lvlListening = allListening.filter(x => x.hsk === lvl);
  const lPool = lvlListening.length >= 20 ? lvlListening : allListening;
  const fillPool = (window.DATA.hskFill || []).filter(x => x.hsk <= lvl);
  const lvlFill = fillPool.filter(x => x.hsk === lvl);
  const baseQ = (levelObj.questions || []).map(q => ({ ...q }));

  const seen = new Set();
  const pushUnique = (targetArr, q, limit) => {
    if (targetArr.length >= limit) return false;
    const sig = `${q.section}::${q.qtype}::${(q.prompt || '').slice(0, 60)}::${(q.audio || q.passage || q.sentence || '').slice(0, 40)}`;
    if (seen.has(sig)) return false;
    seen.add(sig);
    targetArr.push(q);
    return true;
  };

  /* ---- 1. LISTENING SECTION (听力) ---- */
  const listenQ = [];
  const targetL = spec.counts.Nghe;

  // Part 1: True / False listening (判断对错) — ~35% of Listening
  const tfCount = Math.round(targetL * 0.35);
  const shufL = seededShuffle(lPool, rng);
  for (let i = 0; i < shufL.length && listenQ.length < tfCount; i++) {
    const item = shufL[i];
    const isTrue = rng() >= 0.5;
    const wrongItem = shufL[(i + 5) % shufL.length];
    const shownVi = isTrue ? item.vi : (wrongItem && wrongItem.id !== item.id ? wrongItem.vi : item.vi);
    const actualTrue = shownVi === item.vi;
    pushUnique(listenQ, {
      section: 'Nghe', part: 'Phần 1 · Đúng / Sai (判断对错)', qtype: 'tf',
      audio: item.hanzi, audioPath: item.audioPath || null,
      prompt: `Nghe câu và xác định câu giải thích sau là Đúng hay Sai:\n「${shownVi}」`,
      options: ['✓ Đúng (对)', '✕ Sai (错)'],
      ans: actualTrue ? 0 : 1,
      exp: `Âm thanh: "${item.hanzi}" (${item.pinyin}) — ${item.vi}.`
    }, tfCount);
  }

  // Part 2: Curated Dialogue Comprehension (对话理解 — 男/女)
  const dlgPool = seededShuffle((bank.listeningDialogues || []).filter(d => d.hsk <= lvl), rng);
  const dlgPreferred = [...dlgPool.filter(d => d.hsk === lvl), ...dlgPool.filter(d => d.hsk < lvl)];
  for (const d of dlgPreferred) {
    if (listenQ.length >= Math.min(targetL, tfCount + 10)) break;
    pushUnique(listenQ, {
      section: 'Nghe', part: 'Phần 2 · Hội thoại ngắn (对话理解)', qtype: 'dialogue_mc',
      audio: d.audio, prompt: d.prompt, options: d.options, ans: d.ans, exp: d.exp
    }, targetL);
  }

  // Part 3: Remaining Listening Comprehension from listening.json MC + baseQ
  const mcListen = seededShuffle(lPool.filter(x => x.type === 'mc' && Array.isArray(x.options) && x.options.length >= 2), rng);
  for (const it of mcListen) {
    if (listenQ.length >= targetL) break;
    pushUnique(listenQ, {
      section: 'Nghe', part: 'Phần 3 · Nghe hiểu câu (听力理解)', qtype: 'mc',
      audio: it.hanzi, audioPath: it.audioPath || null,
      prompt: it.question || 'Nghe và chọn đáp án đúng nhất:',
      options: it.options, ans: it.answerIdx ?? 0,
      exp: `Câu đọc: "${it.hanzi}" (${it.pinyin}) — ${it.vi}`
    }, targetL);
  }
  for (const bq of seededShuffle(baseQ.filter(x => x.section === 'Nghe'), rng)) {
    if (listenQ.length >= targetL) break;
    pushUnique(listenQ, { ...bq, section: 'Nghe', part: 'Phần 3 · Nghe hiểu câu', qtype: 'mc' }, targetL);
  }

  /* ---- 2. READING SECTION (阅读) ---- */
  const readQ = [];
  const targetR = spec.counts['Đọc'];

  // Part 1: Dialogue / Sentence Matching (对话配对)
  const matchPool = seededShuffle((bank.readingMatching || []).filter(m => m.hsk <= lvl), rng);
  const matchPref = [...matchPool.filter(m => m.hsk === lvl), ...matchPool.filter(m => m.hsk < lvl)];
  const matchLimit = Math.min(8, Math.round(targetR * 0.3));
  for (const m of matchPref) {
    if (readQ.length >= matchLimit) break;
    const idxs = seededShuffle(m.options.map((_, i) => i), rng);
    pushUnique(readQ, {
      section: 'Đọc', part: 'Phần 1 · Ghép câu đáp lại (对话配对)', qtype: 'match_mc',
      prompt: m.prompt,
      options: idxs.map(i => m.options[i]),
      ans: idxs.indexOf(m.ans),
      exp: m.exp
    }, matchLimit);
  }

  // Part 2: Fill-in-the-blank (选词填空) from hsk_fill.json (90 curated drills)
  const fillPref = seededShuffle(lvlFill.length >= 10 ? lvlFill : fillPool, rng);
  const fillLimit = Math.min(targetR - 4, readQ.length + Math.round(targetR * 0.4));
  for (const f of fillPref) {
    if (readQ.length >= fillLimit) break;
    const idxs = seededShuffle(f.options.map((_, i) => i), rng);
    pushUnique(readQ, {
      section: 'Đọc', part: 'Phần 2 · Điền từ vào chỗ trống (选词填空)', qtype: 'fill_mc',
      sentence: f.sentence, pinyin: f.pinyin, hint: f.hint,
      prompt: 'Chọn từ thích hợp nhất điền vào chỗ trống:',
      options: idxs.map(i => f.options[i]),
      ans: idxs.indexOf(f.ans),
      exp: f.exp
    }, fillLimit);
  }

  // Part 3: Short Reading Comprehension Passages (阅读理解)
  const passPool = seededShuffle((bank.readingPassages || []).filter(p => p.hsk <= lvl), rng);
  const passPref = [...passPool.filter(p => p.hsk === lvl), ...passPool.filter(p => p.hsk < lvl)];
  for (const p of passPref) {
    if (readQ.length >= targetR) break;
    const idxs = seededShuffle(p.options.map((_, i) => i), rng);
    pushUnique(readQ, {
      section: 'Đọc', part: 'Phần 3 · Đọc hiểu đoạn văn (阅读理解)', qtype: 'passage_mc',
      passage: p.passage, prompt: p.prompt,
      options: idxs.map(i => p.options[i]),
      ans: idxs.indexOf(p.ans),
      exp: p.exp
    }, targetR);
  }

  // Backfill remaining Reading slots from baseQ & vocab if needed
  for (const bq of seededShuffle(baseQ.filter(x => x.section === 'Đọc'), rng)) {
    if (readQ.length >= targetR) break;
    pushUnique(readQ, { ...bq, section: 'Đọc', part: 'Phần 2 · Từ vựng & Đọc hiểu', qtype: 'mc' }, targetR);
  }

  /* ---- 3. WRITING SECTION (书写 — HSK 2 & HSK 3 ONLY) ---- */
  const writeQ = [];
  const targetW = spec.counts['Viết'];
  if (targetW > 0) {
    const reorderTarget = Math.ceil(targetW / 2);
    const rePool = seededShuffle((bank.writingReorder || []).filter(r => r.hsk <= lvl), rng);
    const rePref = [...rePool.filter(r => r.hsk === lvl), ...rePool.filter(r => r.hsk < lvl)];
    for (const r of rePref) {
      if (writeQ.length >= reorderTarget) break;
      const shufTokens = seededShuffle(r.tokens, rng);
      pushUnique(writeQ, {
        section: 'Viết', part: 'Phần 1 · Sắp xếp từ thành câu (连词成句)', qtype: 'reorder',
        tokens: shufTokens, answer: r.answer, pinyin: r.pinyin, vi: r.vi,
        prompt: 'Bấm lần lượt các từ bên dưới để sắp xếp thành câu tiếng Trung đúng ngữ pháp:',
        exp: `Đáp án: ${r.answer} (${r.pinyin}) — ${r.vi}. ${r.exp}`
      }, reorderTarget);
    }

    const hzPool = seededShuffle((bank.writingHanzi || []).filter(h => h.hsk <= lvl), rng);
    const hzPref = [...hzPool.filter(h => h.hsk === lvl), ...hzPool.filter(h => h.hsk < lvl)];
    for (const h of hzPref) {
      if (writeQ.length >= targetW) break;
      pushUnique(writeQ, {
        section: 'Viết', part: 'Phần 2 · Điền chữ Hán theo Pinyin (看拼音写汉字)', qtype: 'hanzi_fill',
        sentence: h.sentence, pinyin: h.pinyin, vi: h.vi,
        answer: h.answer, choices: seededShuffle(h.choices || [h.answer], rng),
        prompt: 'Gõ chữ Hán đúng (hoặc bấm chọn từ khay chữ bên dưới) để hoàn thành câu:',
        exp: `Đáp án: ${h.answer} · ${h.exp}`
      }, targetW);
    }
  }

  return [...listenQ, ...readQ, ...writeQ];
}

function stopExamTimer() {
  if (examTimer) { clearInterval(examTimer); examTimer = null; }
}

function computeSectionScores(questions, answers, spec) {
  const secs = ['Nghe', 'Đọc', 'Viết'].filter(s => (spec.counts[s] || 0) > 0);
  const perSecMax = Math.round(spec.maxScore / secs.length);
  const report = {};
  let totalScaled = 0;
  let totalCorrect = 0;
  for (const s of secs) {
    const qs = questions.map((q, i) => ({ q, i })).filter(x => x.q.section === s);
    const ok = qs.filter(x => isQuestionCorrect(x.q, answers[x.i])).length;
    const sc = qs.length ? Math.round((ok / qs.length) * perSecMax) : 0;
    report[s] = { ok, total: qs.length, score: sc, max: perSecMax };
    totalScaled += sc;
    totalCorrect += ok;
  }
  return { report, totalScaled, totalCorrect, secs };
}

function renderExams(preserveScroll = false) {
  const el = document.getElementById('view-exams');
  if (!el) return;
  const savedY = preserveScroll ? window.scrollY : null;
  const levels = window.DATA.exams || [];

  if (activeExam) {
    const spec = OFFICIAL_SPEC[activeExam.level] || OFFICIAL_SPEC[1];
    const isReal = examRunMode === 'exam';
    const hidePinyin = isReal && spec.hidePinyinInReal;

    const filteredIdx = activeExamQuestions
      .map((q, i) => ({ q, i }))
      .filter(({ q, i }) => {
        if (examSection === 'wrong') return examSubmitted && !isQuestionCorrect(q, examAnswers[i]);
        return examSection === 'all' || q.section === examSection;
      });

    const mins = Math.floor(examSecondsLeft / 60);
    const secsStr = String(examSecondsLeft % 60).padStart(2, '0');
    const answeredCount = activeExamQuestions.filter((q, i) => isQuestionAnswered(q, examAnswers[i])).length;
    const scoreData = examSubmitted ? computeSectionScores(activeExamQuestions, examAnswers, spec) : null;
    const pct = examSubmitted ? Math.round((scoreData.totalCorrect / Math.max(1, activeExamQuestions.length)) * 100) : 0;
    const passed = examSubmitted && scoreData.totalScaled >= spec.passScore;
    const availableSecs = ['all', 'Nghe', 'Đọc', ...(spec.counts['Viết'] > 0 ? ['Viết'] : []), ...(examSubmitted ? ['wrong'] : [])];

    el.innerHTML = `
      <div class="card mb-3">
        <div class="row-between" style="flex-wrap:wrap;gap:10px">
          <div>
            <div class="row" style="gap:6px;margin-bottom:4px">
              <button id="ex-back-btn" class="btn btn-sm btn-ghost">${escapeHtml(t('exams.back'))}</button>
              <span class="badge ${isReal ? 'badge-red' : 'badge-green'}">${isReal ? '🎯 Thi thật CTI (Nghe tối đa 2 lần)' : '📖 Chế độ Luyện tập'}</span>
            </div>
            <h2 style="margin:0;font-size:1.22rem">${escapeHtml(spec.name)} · Đề #${activeExamNo}</h2>
            <span class="muted">${activeExamQuestions.length} câu · Đã làm ${answeredCount}/${activeExamQuestions.length} · Đạt ≥ ${spec.passScore}/${spec.maxScore}</span>
          </div>
          <div class="row" style="gap:8px">
            <span class="stat-pill" id="ex-timer">⏱ ${mins}:${secsStr}</span>
            ${!examSubmitted
              ? `<button id="ex-submit-btn" class="btn btn-primary">${escapeHtml(t('exams.submit'))}</button>`
              : `<button id="ex-retry-btn" class="btn btn-accent">${escapeHtml(t('exams.retry'))}</button>`}
          </div>
        </div>

        ${examSubmitted ? `
          <div class="mt-3" style="padding:16px;border-radius:14px;background:${passed ? 'var(--accent-soft)' : 'var(--primary-soft)'};border:1px solid ${passed ? 'color-mix(in srgb,var(--accent) 35%,transparent)' : 'color-mix(in srgb,var(--primary) 35%,transparent)'}">
            <div class="row-between" style="flex-wrap:wrap;gap:8px">
              <div>
                <div style="font-size:1.1rem;font-weight:800;color:${passed ? 'var(--accent)' : 'var(--primary)'}">
                  ${passed ? '🎉 ĐẠT CHUẨN HSK (PASSED)!' : '💪 CHƯA ĐẠT — CỐ GẮNG LẦN SAU!'}
                </div>
                <div class="muted" style="font-size:0.82rem;margin-top:2px">
                  Đúng <strong>${scoreData.totalCorrect}/${activeExamQuestions.length}</strong> câu (<strong>${pct}%</strong>) · Thời gian làm bài: <strong>${formatDuration(examElapsedSeconds)}</strong>
                </div>
              </div>
              <div style="text-align:right">
                <div style="font-size:1.75rem;font-weight:800;line-height:1">${scoreData.totalScaled}<span style="font-size:0.9rem;color:var(--text-muted)"> / ${spec.maxScore}</span></div>
                <small class="muted">Điểm chuẩn đạt: ${spec.passScore}</small>
              </div>
            </div>
            <div class="grid grid-${scoreData.secs.length} mt-3" style="gap:10px">
              ${scoreData.secs.map(s => {
                const r = scoreData.report[s];
                const spct = Math.round((r.score / Math.max(1, r.max)) * 100);
                return `
                  <div style="padding:10px 12px;border-radius:10px;background:var(--surface);border:1px solid var(--border)">
                    <div class="row-between" style="font-size:0.82rem;font-weight:700">
                      <span>${s}</span>
                      <span>${r.score}/${r.max}</span>
                    </div>
                    <div class="progress-track mt-1"><div class="progress-fill" style="width:${spct}%"></div></div>
                    <div class="muted mt-1" style="font-size:0.72rem">Đúng ${r.ok}/${r.total} câu</div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>` : ''}

        <!-- Interactive OMR / Question Navigator -->
        <details class="mt-3" ${examSubmitted ? 'open' : ''}>
          <summary style="cursor:pointer;font-size:0.82rem;font-weight:700;color:var(--text-2);user-select:none">
            📋 Phiếu trả lời nhanh (${answeredCount}/${activeExamQuestions.length} đã làm · ${examFlags.size} 🚩 đánh dấu)
          </summary>
          <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:10px">
            ${activeExamQuestions.map((q, i) => {
              const ans = isQuestionAnswered(q, examAnswers[i]);
              const ok = examSubmitted && isQuestionCorrect(q, examAnswers[i]);
              const flg = examFlags.has(i);
              let bg = 'var(--surface-2)', col = 'var(--text-2)', br = 'var(--border)';
              if (examSubmitted) {
                bg = ok ? 'var(--accent)' : 'var(--danger)'; col = '#fff'; br = bg;
              } else if (flg) {
                bg = 'var(--gold)'; col = '#fff'; br = bg;
              } else if (ans) {
                bg = 'var(--primary)'; col = '#fff'; br = bg;
              }
              return `<button type="button" class="ex-nav-dot" data-jump="${i}" title="Câu ${i + 1} (${q.section})" style="width:30px;height:28px;border-radius:7px;border:1px solid ${br};background:${bg};color:${col};font-size:0.72rem;font-weight:700;cursor:pointer">${i + 1}</button>`;
            }).join('')}
          </div>
        </details>

        <div class="row mt-3" style="gap:6px;flex-wrap:wrap">
          ${availableSecs.map(s => {
            const label = s === 'all' ? 'Tất cả phần' : s === 'wrong' ? `❌ Câu sai (${activeExamQuestions.length - (scoreData?.totalCorrect || 0)})` : s;
            return `<button class="chip-btn ex-sec-btn ${examSection === s ? 'chip-active' : ''}" data-sec="${s}">${label}</button>`;
          }).join('')}
        </div>
      </div>

      <div class="stack">
        ${filteredIdx.length === 0 ? `<div class="card" style="text-align:center;padding:36px"><h3>🎉 Không có câu sai nào trong mục này!</h3></div>` : ''}
        ${filteredIdx.map(({ q, i }) => {
          const picked = examAnswers[i];
          const checked = examSubmitted || (!isReal && examPracticeChecked.has(i));
          const correct = checked && isQuestionCorrect(q, picked);
          const playsUsed = examAudioPlays[i] || 0;
          const playsLeft = Math.max(0, 2 - playsUsed);
          const audioLocked = isReal && !examSubmitted && playsLeft <= 0;
          const flagged = examFlags.has(i);

          let bodyHtml = '';
          if (q.qtype === 'reorder') {
            const order = Array.isArray(picked) ? picked : [];
            bodyHtml = `
              <p style="margin:6px 0 10px;font-weight:600">${escapeHtml(q.prompt)}</p>
              <div style="min-height:48px;padding:10px 12px;border-radius:12px;background:var(--surface-2);border:1.5px dashed ${checked ? (correct ? 'var(--accent)' : 'var(--danger)') : 'var(--border)'};display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:10px">
                ${order.length
                  ? order.map((ti, pos) => `<button type="button" class="chip-btn chip-active font-hanzi ex-re-rm" data-q="${i}" data-pos="${pos}" ${checked ? 'disabled' : ''} style="font-size:1rem">${escapeHtml(q.tokens[ti])}</button>`).join('')
                  : `<span class="muted" style="font-size:0.8rem">Bấm vào các thẻ từ bên dưới theo đúng thứ tự...</span>`}
              </div>
              <div class="row" style="gap:6px;flex-wrap:wrap">
                ${q.tokens.map((tok, ti) => {
                  const used = order.includes(ti);
                  return `<button type="button" class="chip-btn font-hanzi ex-re-add" data-q="${i}" data-ti="${ti}" ${used || checked ? 'disabled' : ''} style="font-size:1.05rem;${used ? 'opacity:0.35' : ''}">${escapeHtml(tok)}</button>`;
                }).join('')}
                ${!checked && order.length ? `<button type="button" class="btn btn-sm btn-ghost ex-re-clear" data-q="${i}">↻ Xếp lại</button>` : ''}
              </div>
            `;
          } else if (q.qtype === 'hanzi_fill') {
            const val = typeof picked === 'string' ? picked : '';
            bodyHtml = `
              <div style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);margin:6px 0 10px">
                <div class="font-hanzi" style="font-size:1.2rem;font-weight:700">${escapeHtml(q.sentence)}</div>
                ${!hidePinyin && q.pinyin ? `<div style="color:var(--primary);font-size:0.84rem;margin-top:2px">${escapeHtml(q.pinyin)}</div>` : ''}
                ${q.vi ? `<div class="muted" style="font-size:0.8rem;margin-top:2px">Nghĩa: ${escapeHtml(q.vi)}</div>` : ''}
              </div>
              <p style="margin:4px 0 8px;font-size:0.84rem;font-weight:600">${escapeHtml(q.prompt)}</p>
              <div class="row" style="gap:8px;flex-wrap:wrap">
                <input type="text" class="input font-hanzi ex-hz-input" data-q="${i}" value="${escapeHtml(val)}" placeholder="Gõ chữ Hán..." style="width:140px;font-size:1.15rem;text-align:center;${checked ? (correct ? 'border-color:var(--accent)' : 'border-color:var(--danger)') : ''}" ${checked ? 'disabled' : ''} />
                <div class="row" style="gap:6px;flex-wrap:wrap">
                  ${(q.choices || []).map(ch => `<button type="button" class="chip-btn font-hanzi ex-hz-pick ${val === ch ? 'chip-active' : ''}" data-q="${i}" data-ch="${escapeHtml(ch)}" ${checked ? 'disabled' : ''} style="font-size:1.1rem;min-width:40px">${escapeHtml(ch)}</button>`).join('')}
                </div>
              </div>
            `;
          } else {
            const ansIdx = q.ans ?? q.answerIdx ?? 0;
            bodyHtml = `
              ${q.passage ? `<div class="font-hanzi" style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border-left:3px solid var(--primary);font-size:1.05rem;line-height:1.8;margin:6px 0 10px">${escapeHtml(q.passage)}</div>` : ''}
              ${q.sentence ? `<div style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);margin:6px 0 10px">
                <div class="font-hanzi" style="font-size:1.15rem;font-weight:700">${escapeHtml(q.sentence)}</div>
                ${!hidePinyin && state.settings.autoPinyin && q.pinyin ? `<div style="color:var(--primary);font-size:0.82rem;margin-top:2px">${escapeHtml(q.pinyin)}</div>` : ''}
              </div>` : ''}
              <p style="margin:6px 0 10px;font-weight:600;white-space:pre-line">${escapeHtml(q.prompt)}</p>
              <div class="grid grid-2" style="gap:8px">
                ${(q.options || []).map((opt, oi) => {
                  let cls = 'opt-btn ex-opt-btn';
                  if (checked) {
                    if (oi === ansIdx) cls += ' correct';
                    else if (picked === oi && picked !== ansIdx) cls += ' wrong';
                  } else if (picked === oi) cls += ' selected';
                  return `<button type="button" class="${cls}" data-q="${i}" data-o="${oi}" ${checked ? 'disabled' : ''}>${escapeHtml(opt)}</button>`;
                }).join('')}
              </div>
            `;
          }

          return `
            <div id="ex-q-${i}" class="card" style="padding:16px">
              <div class="row-between mb-1" style="flex-wrap:wrap;gap:6px">
                <div class="row" style="gap:6px">
                  <span class="badge">${escapeHtml(q.section || 'Đọc')} · Câu ${i + 1}</span>
                  ${q.part ? `<span class="muted" style="font-size:0.75rem">${escapeHtml(q.part)}</span>` : ''}
                </div>
                <div class="row" style="gap:6px">
                  ${q.audio ? `<button type="button" class="btn btn-sm ${audioLocked ? 'btn-ghost' : 'btn-primary'} ex-audio-btn" data-q="${i}" data-speak="${escapeHtml(q.audio)}" data-apath="${escapeHtml(q.audioPath || '')}" ${audioLocked ? 'disabled' : ''}>
                    ${audioLocked ? '🔇 Đã hết 2 lượt' : (isReal && !examSubmitted ? `🔊 Nghe (còn ${playsLeft}/2)` : '🔊 Nghe câu')}
                  </button>` : ''}
                  ${!examSubmitted ? `<button type="button" class="chip-btn ex-flag-btn ${flagged ? 'chip-active' : ''}" data-q="${i}" title="Đánh dấu xem lại">🚩</button>` : ''}
                  ${!isReal && !examSubmitted && !checked && isQuestionAnswered(q, picked) ? `<button type="button" class="btn btn-sm btn-accent ex-check-one" data-q="${i}">Kiểm tra</button>` : ''}
                </div>
              </div>
              ${bodyHtml}
              ${checked && q.exp ? `<div class="feedback-box ${correct ? 'ok' : 'err'} mt-2" style="font-size:0.82rem">${correct ? '✓ Chính xác! ' : '✕ Chưa đúng. '}💡 ${escapeHtml(q.exp)}</div>` : ''}
            </div>
          `;
        }).join('')}
      </div>
    `;

    el.querySelector('#ex-back-btn').onclick = () => { stopExamTimer(); activeExam = null; renderExams(); };
    el.querySelectorAll('.ex-sec-btn').forEach(b => b.onclick = () => { examSection = b.dataset.sec; renderExams(); });
    el.querySelectorAll('.ex-nav-dot').forEach(b => b.onclick = () => {
      const idx = parseInt(b.dataset.jump, 10);
      if (examSection !== 'all') { examSection = 'all'; renderExams(); }
      setTimeout(() => document.getElementById(`ex-q-${idx}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30);
    });
    el.querySelectorAll('.ex-flag-btn').forEach(b => b.onclick = () => {
      const qi = parseInt(b.dataset.q, 10);
      if (examFlags.has(qi)) examFlags.delete(qi); else examFlags.add(qi);
      renderExams(true);
    });
    el.querySelectorAll('.ex-audio-btn').forEach(b => b.onclick = (e) => {
      const qi = parseInt(b.dataset.q, 10);
      if (isReal && !examSubmitted) {
        const used = examAudioPlays[qi] || 0;
        if (used >= 2) return;
        examAudioPlays[qi] = used + 1;
        const left = Math.max(0, 2 - examAudioPlays[qi]);
        b.textContent = left > 0 ? `🔊 Nghe (còn ${left}/2)` : '🔇 Đã hết 2 lượt';
        if (left <= 0) b.disabled = true;
      }
      window.AudioEngine.speak(b.dataset.speak, { audioPath: b.dataset.apath || null, btn: e.currentTarget });
    });
    el.querySelectorAll('.ex-opt-btn').forEach(b => b.onclick = () => {
      examAnswers[parseInt(b.dataset.q, 10)] = parseInt(b.dataset.o, 10);
      renderExams(true);
    });
    el.querySelectorAll('.ex-re-add').forEach(b => b.onclick = () => {
      const qi = parseInt(b.dataset.q, 10), ti = parseInt(b.dataset.ti, 10);
      const cur = Array.isArray(examAnswers[qi]) ? examAnswers[qi].slice() : [];
      if (!cur.includes(ti)) cur.push(ti);
      examAnswers[qi] = cur;
      renderExams(true);
    });
    el.querySelectorAll('.ex-re-rm').forEach(b => b.onclick = () => {
      const qi = parseInt(b.dataset.q, 10), pos = parseInt(b.dataset.pos, 10);
      const cur = Array.isArray(examAnswers[qi]) ? examAnswers[qi].slice() : [];
      cur.splice(pos, 1);
      examAnswers[qi] = cur;
      renderExams(true);
    });
    el.querySelectorAll('.ex-re-clear').forEach(b => b.onclick = () => {
      examAnswers[parseInt(b.dataset.q, 10)] = [];
      renderExams(true);
    });
    el.querySelectorAll('.ex-hz-pick').forEach(b => b.onclick = () => {
      examAnswers[parseInt(b.dataset.q, 10)] = b.dataset.ch;
      renderExams(true);
    });
    el.querySelectorAll('.ex-hz-input').forEach(inp => inp.oninput = () => {
      examAnswers[parseInt(inp.dataset.q, 10)] = inp.value;
    });
    el.querySelectorAll('.ex-check-one').forEach(b => b.onclick = () => {
      const qi = parseInt(b.dataset.q, 10);
      examPracticeChecked.add(qi);
      playFxTone(isQuestionCorrect(activeExamQuestions[qi], examAnswers[qi]));
      renderExams(true);
    });
    el.querySelector('#ex-submit-btn')?.addEventListener('click', submitActiveExam);
    el.querySelector('#ex-retry-btn')?.addEventListener('click', () => startExam(activeExam, activeExamNo));
    if (savedY !== null) window.scrollTo(0, savedY);
    return;
  }

  /* ---- EXAM HUB VIEW ---- */
  const lvlObj = levels.find(l => l.level === examSelectedLevel) || levels[0];
  const spec = OFFICIAL_SPEC[examSelectedLevel] || OFFICIAL_SPEC[1];
  const sets = Array.from({ length: EXAMS_PER_LEVEL }, (_, i) => i + 1).filter(no => {
    const has = !!state.examBestScores[`${examSelectedLevel}_${no}`];
    if (examStatusFilter === 'done') return has;
    if (examStatusFilter === 'todo') return !has;
    return true;
  });

  el.innerHTML = `
    <div class="grid grid-3 mb-3">
      ${levels.map(l => {
        const sp = OFFICIAL_SPEC[l.level] || l;
        const doneCnt = Object.keys(state.examBestScores).filter(k => k.startsWith(`${l.level}_`)).length;
        return `
          <button class="card card-hover" style="text-align:left;border-color:${l.level === examSelectedLevel ? 'var(--primary)' : 'var(--border)'};cursor:pointer" data-exlvl="${l.level}">
            <div class="row-between">
              <strong style="font-size:1.15rem">${escapeHtml(sp.name)}</strong>
              <span class="badge ${l.level === examSelectedLevel ? 'badge-red' : ''}">${doneCnt}/${EXAMS_PER_LEVEL} đề</span>
            </div>
            <p class="muted" style="margin:6px 0 4px">${escapeHtml(sp.subtitle)}</p>
            <div style="font-size:0.78rem;color:var(--text-2)">${sp.counts.Nghe + sp.counts['Đọc'] + sp.counts['Viết']} câu · ${sp.durationMin} phút · Đạt ≥ ${sp.passScore}/${sp.maxScore}</div>
          </button>
        `;
      }).join('')}
    </div>

    <!-- Mode Switcher & Official CTI Spec Banner -->
    <div class="card mb-3" style="padding:14px 16px">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div>
          <strong style="font-size:0.94rem">Chế độ làm bài chuẩn CTI (chinesetest.cn)</strong>
          <div class="muted" style="font-size:0.78rem">${escapeHtml(spec.blueprint)}</div>
        </div>
        <div class="subtabs">
          <button class="subtab ${examRunMode === 'exam' ? 'active' : ''}" data-emode="exam">🎯 Thi thật (Giới hạn 2 lượt nghe)</button>
          <button class="subtab ${examRunMode === 'practice' ? 'active' : ''}" data-emode="practice">📖 Luyện tập (Kiểm tra từng câu)</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="row-between mb-3" style="flex-wrap:wrap;gap:8px">
        <div>
          <h2 style="margin:0;font-size:1.15rem">50 Bộ đề ${escapeHtml(spec.name)} chuẩn HSK 3.0</h2>
          <span class="muted">Đủ 6 dạng bài: Nghe Đúng/Sai · Hội thoại 男/女 · Ghép câu · Điền từ · Đọc đoạn văn ${spec.counts['Viết'] > 0 ? '· Sắp xếp câu (连词成句) · Điền chữ Hán (看拼音写汉字)' : ''}</span>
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
  el.querySelectorAll('[data-emode]').forEach(b => b.onclick = () => { examRunMode = b.dataset.emode; renderExams(); });
  el.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { examStatusFilter = b.dataset.ef; renderExams(); });
  el.querySelectorAll('[data-start-no]').forEach(b => b.onclick = () => startExam(lvlObj, parseInt(b.dataset.startNo, 10)));
}

function startExam(lvlObj, no) {
  stopExamTimer();
  const spec = OFFICIAL_SPEC[lvlObj.level] || OFFICIAL_SPEC[1];
  activeExam = lvlObj;
  activeExamNo = no;
  activeExamQuestions = buildExamQuestions(lvlObj, no);
  examAnswers = {};
  examFlags = new Set();
  examAudioPlays = {};
  examPracticeChecked = new Set();
  examSubmitted = false;
  examSection = 'all';
  examSecondsLeft = spec.durationMin * 60;
  examElapsedSeconds = 0;
  examTimer = setInterval(() => {
    examSecondsLeft--;
    examElapsedSeconds++;
    const tEl = document.getElementById('ex-timer');
    if (tEl) tEl.textContent = `⏱ ${Math.floor(Math.max(0, examSecondsLeft) / 60)}:${String(Math.max(0, examSecondsLeft) % 60).padStart(2, '0')}`;
    if (examSecondsLeft <= 0) submitActiveExam();
  }, 1000);
  renderExams();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function submitActiveExam() {
  if (examSubmitted) return;
  stopExamTimer();
  examSubmitted = true;
  const spec = OFFICIAL_SPEC[activeExam.level] || OFFICIAL_SPEC[1];
  activeExamQuestions.forEach((q, i) => {
    if (!isQuestionCorrect(q, examAnswers[i])) {
      addMistake({
        source: `${spec.name} Đề ${activeExamNo} (${q.section})`,
        hanzi: q.audio || q.answer || q.sentence || q.prompt.slice(0, 32),
        pinyin: q.pinyin || '',
        note: q.exp || ''
      });
    }
  });
  const scoreData = computeSectionScores(activeExamQuestions, examAnswers, spec);
  const pct = Math.round((scoreData.totalCorrect / Math.max(1, activeExamQuestions.length)) * 100);
  const scaled = scoreData.totalScaled;
  const passed = scaled >= spec.passScore;

  const key = `${activeExam.level}_${activeExamNo}`;
  const prev = state.examBestScores[key];
  if (!prev || scaled >= prev.score) {
    state.examBestScores[key] = { score: scaled, max: spec.maxScore, pct, ts: Date.now() };
  }
  if (!Array.isArray(state.examHistory)) state.examHistory = [];
  state.examHistory.unshift({
    ts: Date.now(),
    level: activeExam.level,
    examNo: activeExamNo,
    score: scaled,
    max: spec.maxScore,
    pct,
    passed
  });
  if (state.examHistory.length > 50) state.examHistory.length = 50;
  addXp(passed ? 50 : 30);
  recordStudyActivity(3);
  if (window.Engagement) window.Engagement.trackQuest('listen', 1);
  playFxTone(passed);
  saveState();
  renderExams();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
