/* ==================== VOCABULARY & SRS STUDIO (6 MODES) ==================== */
let vocabSubMode = 'flashcard'; // flashcard | list | match | quiz | fill | reorder
let vocabStatusFilter = 'all';  // all | due | mastered | review | unseen | custom
let vocabTopicFilter = 'all';
let vocabCuratedOnly = false;
let vocabSearch = '';
let vocabListPage = 0;
let vocabExpandedId = null;
let fcQueue = [];
let fcIndex = 0;
let fcFlipped = false;
let fcShowPad = false;
let fcPadCharIdx = 0;
let fcShowNote = false;
let quizCurrent = null;
let quizAudioOnly = false;
let quizScore = { ok: 0, total: 0 };
let fillIndex = 0;
let reorderIndex = 0;
let reorderPicked = [];

// Matching pairs state
let matchRound = null; // { pairs, tiles, picked, matchedIds, moves, errors, startAt, timerId }

const REORDER_DRILLS = [
  { hsk: 1, vi: 'Sáng mai tôi học tiếng Hán ở thư viện.', words: ['我', '明天上午', '在图书馆', '学习', '汉语'], answer: '我明天上午在图书馆学习汉语', exp: 'Trật tự chuẩn: Chủ ngữ + Thời gian + Địa điểm (在...) + Động từ + Tân ngữ.' },
  { hsk: 1, vi: 'Nhà tôi có hai con mèo nhỏ.', words: ['我家', '有', '两只', '小猫'], answer: '我家有两只小猫', exp: 'Trước lượng từ 只 dùng 两, không dùng 二.' },
  { hsk: 1, vi: 'Tôi muốn mua ba quả táo.', words: ['我想', '买', '三个', '苹果'], answer: '我想买三个苹果', exp: 'Giữa số từ (三) và danh từ (苹果) bắt buộc có lượng từ (个).' },
  { hsk: 2, vi: 'Anh trai cao hơn tôi nhiều.', words: ['哥哥', '比', '我', '高多了'], answer: '哥哥比我高多了', exp: 'Câu so sánh 比: mức độ (多了 / 一点儿) đặt SAU tính từ.' },
  { hsk: 2, vi: 'Cô ấy nói tiếng Hán rất lưu loát.', words: ['她说汉语', '说得', '非常', '流利'], answer: '她说汉语说得非常流利', exp: 'Bổ ngữ trạng thái 得: lặp lại động từ 说 khi có tân ngữ 汉语.' },
  { hsk: 2, vi: 'Vì trời mưa nên tôi không đi công viên.', words: ['因为', '下雨', '所以', '我没去公园'], answer: '因为下雨所以我没去公园', exp: 'Cặp liên từ 因为...所以... giữ nguyên thứ tự nguyên nhân trước, kết quả sau.' },
  { hsk: 3, vi: 'Tôi chưa làm xong bài tập.', words: ['我', '没把', '作业', '做完'], answer: '我没把作业做完', exp: 'Trong câu chữ 把, từ phủ định 没 đặt TRƯỚC 把.' },
  { hsk: 3, vi: 'Cậu ấy chạy vào lớp học rồi.', words: ['他', '跑进', '教室', '来了'], answer: '他跑进教室来了', exp: 'Tân ngữ địa điểm (教室) đặt giữa bổ ngữ kép (进 ... 来).' },
  { hsk: 3, vi: 'Chín giờ anh ấy mới đến.', words: ['他', '九点', '才', '来'], answer: '他九点才来', exp: '才 nhấn mạnh hành động diễn ra muộn hơn dự kiến, đặt trước động từ.' },
  { hsk: 3, vi: 'Anh ấy không những biết nói mà còn biết viết.', words: ['他', '不但', '会说', '而且', '会写'], answer: '他不但会说而且会写', exp: 'Cùng chủ ngữ 他 → đặt 他 TRƯỚC 不但.' }
];

function getVocabTopicsList() {
  const set = new Set();
  for (const v of (window.DATA.vocab || [])) {
    if (v.topic) set.add(v.topic);
  }
  return Array.from(set).sort();
}

function getVocabSourcePool() {
  if (vocabStatusFilter === 'custom') return state.customVocab || [];
  let list = window.DATA.vocab || [];
  if (state.hskFilter !== 'all') list = list.filter(v => String(v.hsk) === state.hskFilter);
  if (vocabTopicFilter !== 'all') list = list.filter(v => v.topic === vocabTopicFilter);
  if (vocabCuratedOnly) list = list.filter(v => v.exampleQuality === 'curated');
  const dueSet = new Set(getSrsDueIds());
  if (vocabStatusFilter === 'due') list = list.filter(v => dueSet.has(v.id));
  else if (vocabStatusFilter === 'mastered') list = list.filter(v => state.masteredIds.includes(v.id));
  else if (vocabStatusFilter === 'review') list = list.filter(v => state.reviewIds.includes(v.id));
  else if (vocabStatusFilter === 'unseen') list = list.filter(v => !state.masteredIds.includes(v.id) && !state.reviewIds.includes(v.id));
  if (vocabSearch) {
    const q = vocabSearch.toLowerCase();
    list = list.filter(v => (v.hanzi || '').includes(q) || (v.pinyin || '').toLowerCase().includes(q) || (v.meaning || '').toLowerCase().includes(q));
  }
  return list;
}

function shuffleArray(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function rebuildFcQueue(shuffle = true) {
  const pool = getVocabSourcePool();
  fcQueue = shuffle ? shuffleArray(pool) : pool.slice();
  fcIndex = 0;
  fcFlipped = false;
  fcPadCharIdx = 0;
}

function stopMatchTimer() {
  if (matchRound && matchRound.timerId) {
    clearInterval(matchRound.timerId);
    matchRound.timerId = null;
  }
}

function startMatchRound() {
  stopMatchTimer();
  const pool = getVocabSourcePool().length >= 6 ? getVocabSourcePool() : (window.DATA.vocab || []);
  const pairs = shuffleArray(pool).slice(0, 6);
  const tiles = shuffleArray([
    ...pairs.map(p => ({ uid: `hz_${p.id}`, id: p.id, kind: 'hz', text: p.hanzi, sub: state.settings.autoPinyin ? p.pinyin : '', py: p.pinyin })),
    ...pairs.map(p => ({ uid: `vi_${p.id}`, id: p.id, kind: 'vi', text: p.meaning, sub: '' }))
  ]);
  matchRound = { pairs, tiles, picked: [], matchedIds: new Set(), moves: 0, errors: 0, startAt: Date.now(), elapsed: 0, timerId: null };
  matchRound.timerId = setInterval(() => {
    if (window._activeView !== 'vocab' || vocabSubMode !== 'match') {
      clearInterval(matchRound.timerId); matchRound.timerId = null; return;
    }
    matchRound.elapsed = Math.floor((Date.now() - matchRound.startAt) / 1000);
    const tEl = document.getElementById('mp-timer');
    if (tEl) tEl.textContent = `${matchRound.elapsed}s`;
  }, 500);
}

function renderVocab() {
  const el = document.getElementById('view-vocab');
  if (!el) return;

  const base = state.hskFilter === 'all' ? (window.DATA.vocab || []) : (window.DATA.vocab || []).filter(v => String(v.hsk) === state.hskFilter);
  const dueSet = new Set(getSrsDueIds());
  const counts = {
    all: base.length,
    due: base.filter(v => dueSet.has(v.id)).length,
    mastered: base.filter(v => state.masteredIds.includes(v.id)).length,
    review: base.filter(v => state.reviewIds.includes(v.id)).length,
    unseen: base.filter(v => !state.masteredIds.includes(v.id) && !state.reviewIds.includes(v.id)).length,
    custom: (state.customVocab || []).length
  };
  const curatedCount = base.filter(v => v.exampleQuality === 'curated').length;
  const topics = getVocabTopicsList();

  const headerBar = `
    <div class="row-between mb-2">
      <div class="subtabs">
        <button class="subtab ${vocabSubMode === 'flashcard' ? 'active' : ''}" data-vmode="flashcard">${escapeHtml(t('vocab.flashcard'))}</button>
        <button class="subtab ${vocabSubMode === 'list' ? 'active' : ''}" data-vmode="list">${escapeHtml(t('vocab.list'))} (${counts.all})</button>
        <button class="subtab ${vocabSubMode === 'match' ? 'active' : ''}" data-vmode="match">⚡ Ghép cặp</button>
        <button class="subtab ${vocabSubMode === 'quiz' ? 'active' : ''}" data-vmode="quiz">${escapeHtml(t('vocab.quiz'))}</button>
        <button class="subtab ${vocabSubMode === 'fill' ? 'active' : ''}" data-vmode="fill">${escapeHtml(t('vocab.fill'))}</button>
        <button class="subtab ${vocabSubMode === 'reorder' ? 'active' : ''}" data-vmode="reorder">${escapeHtml(t('vocab.reorder'))}</button>
      </div>
      <div class="row" style="gap:6px">
        <button id="vc-tone-btn" class="chip-btn ${state.settings.toneColors ? 'chip-active' : ''}" title="Tô màu chữ Hán & Pinyin theo 4 thanh điệu">🎨 Màu thanh điệu</button>
        <button id="vc-shuffle-btn" class="btn btn-sm btn-ghost ${vocabSubMode !== 'flashcard' ? 'hidden' : ''}">${escapeHtml(t('vocab.shuffle'))}</button>
      </div>
    </div>

    <div class="row-between mb-2" style="gap:8px">
      <div class="row" style="gap:6px">
        ${[
          ['all', `Tất cả (${counts.all})`],
          ['due', `⏰ Đến hạn (${counts.due})`],
          ['mastered', `✅ Thuộc (${counts.mastered})`],
          ['review', `🔁 Ôn (${counts.review})`],
          ['unseen', `🆕 Mới (${counts.unseen})`],
          ['custom', `⭐ Lưu ngoài (${counts.custom})`]
        ].map(([k, lbl]) => `<button class="chip-btn ${vocabStatusFilter === k ? 'chip-active' : ''}" data-vfilter="${k}">${lbl}</button>`).join('')}
      </div>
      <div class="row" style="gap:8px">
        <select id="vc-topic-sel" class="select" style="width:auto;min-width:170px;padding:6px 10px;font-size:0.8rem">
          <option value="all">📂 Tất cả chủ đề</option>
          ${topics.map(tp => `<option value="${escapeHtml(tp)}" ${vocabTopicFilter === tp ? 'selected' : ''}>${escapeHtml(tp)}</option>`).join('')}
        </select>
        <label class="chip-btn" style="cursor:pointer;gap:5px;${vocabCuratedOnly ? 'background:var(--accent-soft);color:var(--accent);border-color:transparent' : ''}">
          <input id="vc-curated-chk" type="checkbox" ${vocabCuratedOnly ? 'checked' : ''} style="margin:0" />
          <span>Chuẩn (${curatedCount})</span>
        </label>
      </div>
    </div>
    ${window.ToneHelper ? window.ToneHelper.renderToneLegend() : ''}
  `;

  let bodyHtml = '';

  /* ---- MODE 1: FLASHCARD 3D + WRITING PAD + NOTES ---- */
  if (vocabSubMode === 'flashcard') {
    const pool = getVocabSourcePool();
    if (!pool.length) {
      bodyHtml = `<div class="card" style="text-align:center;padding:48px 20px"><h3>Không có thẻ nào trong bộ lọc này</h3><button class="btn btn-primary mt-2" id="vc-reset-filters">Đặt lại bộ lọc</button></div>`;
    } else {
      if (!fcQueue.length || fcQueue.length !== pool.length || fcQueue.some(x => !pool.find(p => p.id === x.id))) rebuildFcQueue(true);
      if (fcIndex >= fcQueue.length) fcIndex = 0;
      const card = fcQueue[fcIndex];
      const iv = previewSrsIntervals(card.id);
      const isTpl = card.exampleQuality === 'template';
      const hzChars = Array.from(card.hanzi).filter(c => /[\u4e00-\u9fff]/.test(c));
      const padChar = hzChars[fcPadCharIdx % Math.max(1, hzChars.length)] || card.hanzi[0];
      const noteText = (state.vocabNotes && state.vocabNotes[card.id]) || '';
      const pctDone = counts.all ? Math.round((counts.mastered / counts.all) * 100) : 0;
      const hzHtml = window.ToneHelper ? window.ToneHelper.renderColoredHanzi(card.hanzi, card.pinyin) : escapeHtml(card.hanzi);
      const pyHtml = window.ToneHelper ? window.ToneHelper.renderColoredPinyin(card.pinyin) : escapeHtml(card.pinyin);

      bodyHtml = `
        <div class="fc-stage">
          <div class="row-between mb-1">
            <span class="muted" style="font-size:0.78rem">Thẻ <strong>${fcIndex + 1} / ${fcQueue.length}</strong> · <code>Space</code> lật · <code>R</code> nghe từ · <code>E</code> nghe ví dụ · <code>W</code> viết · <code>1–4</code> SRS</span>
            <span class="badge ${card.hsk === 1 ? 'badge-green' : card.hsk === 2 ? 'badge-gold' : 'badge-red'}">HSK ${card.hsk} · ${escapeHtml(card.topic || '')}</span>
          </div>
          <div class="progress-track mb-2" style="height:5px"><div class="progress-fill" style="width:${pctDone}%"></div></div>

          <div class="fc-perspective">
            <div id="fc-card-el" class="fc-card ${fcFlipped ? 'flipped' : ''}">
              <div class="fc-face fc-front">
                <div class="row-between">
                  <span class="badge">${escapeHtml(card.pos || 'Từ vựng')}</span>
                  <div class="row" style="gap:6px">
                    <button type="button" id="fc-toggle-pad" class="chip-btn ${fcShowPad ? 'chip-active' : ''}" title="Tập viết chữ Hán (W)">✍️ Viết</button>
                    <button type="button" id="fc-speak-front" class="icon-btn-sm" title="Nghe phát âm (R)">🔊</button>
                  </div>
                </div>
                <div style="margin:auto 0">
                  <div class="fc-hanzi">${hzHtml}</div>
                  ${state.settings.autoPinyin ? `<div class="fc-pinyin">${pyHtml}</div>` : ''}
                  ${(state.settings.showMeaning !== false && fcFlipped) ? '' : `<div class="muted" style="text-align:center;margin-top:10px;font-size:0.78rem">Chạm thẻ hoặc nhấn <code>Space</code> để xem nghĩa & ví dụ</div>`}
                </div>
                <div class="row-between" style="font-size:0.74rem;color:var(--text-muted)">
                  <span>${state.masteredIds.includes(card.id) ? '✅ Đã thuộc' : state.reviewIds.includes(card.id) ? '🔁 Cần ôn lại' : '🆕 Từ mới'}</span>
                  <span>${isTpl ? 'Ví dụ mẫu' : '✨ Ví dụ biên soạn chuẩn'}</span>
                </div>
              </div>

              <div class="fc-face fc-back">
                <div class="row-between">
                  <span class="badge badge-green">${hzHtml} · ${pyHtml}</span>
                  <div class="row" style="gap:6px">
                    <button type="button" id="fc-speak-word-back" class="btn btn-sm btn-ghost" title="Nghe từ đơn (R)">🔊 Từ</button>
                    <button type="button" id="fc-speak-ex" class="btn btn-sm btn-primary" title="Nghe câu ví dụ (E)">🔊 Nghe ví dụ</button>
                  </div>
                </div>
                <div style="margin:8px 0">
                  <div class="fc-meaning">${escapeHtml(card.meaning)}</div>
                </div>
                <div class="fc-example-box">
                  <div class="row-between mb-1">
                    <span class="muted" style="font-size:0.7rem;font-weight:700">VÍ DỤ (Rê chuột dịch VI/EN · Bấm từng chữ để nghe 🔊 & lưu ⭐)</span>
                    ${isTpl ? '<span class="badge badge-gold">mẫu</span>' : '<span class="badge badge-green">chuẩn</span>'}
                  </div>
                  <div id="fc-ex-hanzi" class="fc-ex-hanzi"></div>
                  ${state.settings.autoPinyin ? `<div style="font-size:0.84rem;color:var(--primary);margin-top:4px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(card.exPinyin || '') : escapeHtml(card.exPinyin || '')}</div>` : ''}
                  ${state.settings.showMeaning !== false ? `<div class="muted" style="margin-top:2px">${escapeHtml(card.exVi || '')}</div>` : ''}
                </div>
              </div>
            </div>
          </div>

          <div class="srs-row">
            <button class="srs-btn again" data-grade="0"><strong>${escapeHtml(t('vocab.again'))}</strong><small>${iv.again}</small></button>
            <button class="srs-btn hard" data-grade="1"><strong>${escapeHtml(t('vocab.hard'))}</strong><small>${iv.hard}</small></button>
            <button class="srs-btn good" data-grade="2"><strong>${escapeHtml(t('vocab.good'))}</strong><small>${iv.good}</small></button>
            <button class="srs-btn easy" data-grade="3"><strong>${escapeHtml(t('vocab.easy'))}</strong><small>${iv.easy}</small></button>
          </div>

          <div class="row-between mt-3">
            <button id="fc-prev" class="btn btn-ghost">${escapeHtml(t('vocab.prev'))}</button>
            <div class="row" style="gap:6px">
              <button id="fc-note-toggle" class="btn btn-sm btn-ghost ${fcShowNote || noteText ? 'chip-active' : ''}">📝 Ghi chú${noteText ? ' •' : ''}</button>
              <button id="fc-flip-btn" class="btn btn-ghost">${fcFlipped ? escapeHtml(t('vocab.front')) : escapeHtml(t('vocab.flip'))}</button>
            </div>
            <button id="fc-next" class="btn btn-ghost">${escapeHtml(t('vocab.next'))}</button>
          </div>

          ${fcShowPad ? `
            <div class="card mt-3" style="display:flex;flex-wrap:wrap;gap:18px;align-items:center;justify-content:center;background:var(--surface-2)">
              <canvas id="hanzi-write-canvas" class="write-canvas"></canvas>
              <div class="stack" style="min-width:180px">
                <strong style="font-size:0.9rem">✍️ Tập viết chữ Hán (田字格)</strong>
                <div class="row" style="gap:6px">
                  ${hzChars.map((ch, i) => `<button class="chip-btn fc-pad-char ${i === (fcPadCharIdx % hzChars.length) ? 'chip-active' : ''}" data-ci="${i}"><span class="font-hanzi" style="font-size:1.1rem">${escapeHtml(ch)}</span></button>`).join('')}
                </div>
                <div class="row" style="gap:6px">
                  <button id="pad-undo" class="btn btn-sm btn-ghost">↶ Hoàn tác</button>
                  <button id="pad-clear" class="btn btn-sm btn-ghost">🗑 Xóa</button>
                  <button id="pad-guide" class="btn btn-sm btn-ghost">👁 Mẫu</button>
                </div>
                <span class="muted" style="font-size:0.74rem">Dùng chuột hoặc ngón tay để tô theo nét chữ mẫu.</span>
              </div>
            </div>` : ''}

          ${fcShowNote ? `
            <div class="card mt-2" style="background:var(--surface-2)">
              <label class="muted" style="font-size:0.78rem;font-weight:700">📝 Ghi chú / Mẹo nhớ cá nhân cho "${escapeHtml(card.hanzi)}"</label>
              <textarea id="fc-note-input" class="textarea mt-1" rows="2" placeholder="Ví dụ: Liên tưởng âm Hán-Việt, bộ thủ, tình huống hay dùng...">${escapeHtml(noteText)}</textarea>
              <div class="row mt-1" style="justify-content:flex-end">
                <button id="fc-note-save" class="btn btn-sm btn-primary">Lưu ghi chú</button>
              </div>
            </div>` : ''}
        </div>
      `;
    }

  /* ---- MODE 2: EXPANDABLE WORD LIST ---- */
  } else if (vocabSubMode === 'list') {
    const pool = getVocabSourcePool();
    const pageSize = 35;
    const totalPages = Math.max(1, Math.ceil(pool.length / pageSize));
    if (vocabListPage >= totalPages) vocabListPage = 0;
    const slice = pool.slice(vocabListPage * pageSize, (vocabListPage + 1) * pageSize);

    bodyHtml = `
      <div class="card">
        <div class="row-between mb-2">
          <input id="vc-search-input" class="input" style="max-width:340px" placeholder="Tìm chữ Hán, Pinyin hoặc nghĩa Việt..." value="${escapeHtml(vocabSearch)}" />
          <div class="row">
            <span class="muted">Trang ${vocabListPage + 1}/${totalPages} (${pool.length} từ)</span>
            <button class="btn btn-sm btn-ghost" id="vc-page-prev" ${vocabListPage === 0 ? 'disabled' : ''}>←</button>
            <button class="btn btn-sm btn-ghost" id="vc-page-next" ${vocabListPage >= totalPages - 1 ? 'disabled' : ''}>→</button>
          </div>
        </div>
        <div style="overflow-x:auto">
          <table class="data-table">
            <thead><tr><th>Hán tự</th><th>Pinyin</th><th>Nghĩa tiếng Việt</th><th>Chủ đề</th><th>Trạng thái</th><th></th></tr></thead>
            <tbody>
              ${slice.map(v => {
                const st = state.masteredIds.includes(v.id) ? '<span class="badge badge-green">Thuộc</span>'
                  : state.reviewIds.includes(v.id) ? '<span class="badge badge-gold">Ôn</span>' : '<span class="badge">Mới</span>';
                const exp = vocabExpandedId === v.id;
                return `
                  <tr class="vc-row-toggle" data-vid="${escapeHtml(v.id)}" style="cursor:pointer">
                    <td><strong class="font-hanzi" style="font-size:1.22rem">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(v.hanzi, v.pinyin) : escapeHtml(v.hanzi)}</strong></td>
                    <td style="font-weight:600">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(v.pinyin) : escapeHtml(v.pinyin)}</td>
                    <td>${state.settings.showMeaning !== false ? escapeHtml(v.meaning) : '<span class="muted">•••</span>'} ${v.exampleQuality === 'template' ? '<span class="badge badge-gold">mẫu</span>' : ''}</td>
                    <td><span class="badge">HSK ${v.hsk}</span> <span class="muted" style="font-size:0.74rem">${escapeHtml(v.topic || '')}</span></td>
                    <td>${st}</td>
                    <td>
                      <div class="row" style="gap:4px;flex-wrap:nowrap">
                        <button class="icon-btn-sm vc-speak-row" data-speak="${escapeHtml(v.hanzi)}" title="Nghe từ đơn">🔊</button>
                        <button class="btn btn-sm btn-ghost vc-speak-row" data-speak="${escapeHtml(v.exHanzi || v.hanzi)}" title="Nghe câu ví dụ" style="padding:4px 8px;font-size:0.72rem">▶ Ví dụ</button>
                      </div>
                    </td>
                  </tr>
                  ${exp ? `
                    <tr style="background:var(--surface-2)">
                      <td colspan="6" style="padding:12px 16px">
                        <div class="row-between">
                          <div>
                            <div class="font-hanzi vc-list-ex-tokens" data-vid="${escapeHtml(v.id)}" style="font-size:1.12rem;font-weight:600"></div>
                            <div style="font-size:0.82rem;color:var(--primary);margin-top:3px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(v.exPinyin || '') : escapeHtml(v.exPinyin || '')}</div>
                            <div class="muted">${escapeHtml(v.exVi || '')}</div>
                          </div>
                          <button class="btn btn-sm btn-primary vc-speak-row" data-speak="${escapeHtml(v.exHanzi || v.hanzi)}">🔊 Nghe ví dụ</button>
                        </div>
                      </td>
                    </tr>` : ''}
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

  /* ---- MODE 3: MATCHING PAIRS SPEED DRILL ---- */
  } else if (vocabSubMode === 'match') {
    if (!matchRound) startMatchRound();
    const doneAll = matchRound.matchedIds.size === matchRound.pairs.length;
    bodyHtml = `
      <div class="card" style="max-width:780px;margin:0 auto">
        <div class="row-between mb-3">
          <div>
            <h3 style="margin:0;font-size:1.05rem">⚡ Ghép cặp tốc độ (Hanzi ↔ Nghĩa)</h3>
            <span class="muted">Đã ghép: <strong>${matchRound.matchedIds.size}/${matchRound.pairs.length}</strong> · Sai: ${matchRound.errors}</span>
          </div>
          <div class="row">
            <span class="stat-pill">⏱ <strong id="mp-timer">${matchRound.elapsed}s</strong></span>
            <button id="mp-restart" class="btn btn-sm btn-primary">↻ Ván mới</button>
          </div>
        </div>
        ${doneAll ? `
          <div class="feedback-box ok mb-3" style="text-align:center;font-size:0.95rem">
            🎉 Hoàn thành xuất sắc trong <strong>${matchRound.elapsed}s</strong> (${matchRound.errors} lần nhầm)! +20 XP
          </div>` : ''}
        <div class="match-grid">
          ${matchRound.tiles.map(tl => {
            const matched = matchRound.matchedIds.has(tl.id);
            const picked = matchRound.picked.some(p => p.uid === tl.uid);
            return `
              <button class="match-tile ${matched ? 'matched' : ''} ${picked ? 'picked' : ''} ${tl.kind === 'hz' ? 'font-hanzi match-hz' : ''}" data-uid="${escapeHtml(tl.uid)}" ${matched ? 'disabled' : ''}>
                <div>${tl.kind === 'hz' && window.ToneHelper ? window.ToneHelper.renderColoredHanzi(tl.text, tl.py) : escapeHtml(tl.text)}</div>
                ${tl.sub ? `<small>${escapeHtml(tl.sub)}</small>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;

  /* ---- MODE 4: QUIZ (WITH AUDIO-ONLY TOGGLE) ---- */
  } else if (vocabSubMode === 'quiz') {
    if (!quizCurrent) pickNextVocabQuiz();
    bodyHtml = quizCurrent ? `
      <div class="card" style="max-width:640px;margin:0 auto">
        <div class="row-between mb-2">
          <div class="row" style="gap:8px">
            <span class="badge badge-red">HSK ${quizCurrent.word.hsk}</span>
            <button id="vq-audio-only" class="chip-btn ${quizAudioOnly ? 'chip-active' : ''}">🙈 ${quizAudioOnly ? 'Đang ẩn chữ (Nghe thuần)' : 'Chế độ nghe thuần'}</button>
          </div>
          <span class="muted">Điểm: <strong>${quizScore.ok}/${quizScore.total}</strong></span>
        </div>
        <div style="text-align:center;padding:18px 0">
          ${quizAudioOnly
            ? `<div style="font-size:2.4rem">🎧</div><p class="muted">Nghe phát âm và chọn nghĩa đúng bên dưới</p>`
            : `<div class="fc-hanzi" style="font-size:3.5rem">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(quizCurrent.word.hanzi, quizCurrent.word.pinyin) : escapeHtml(quizCurrent.word.hanzi)}</div>`}
          <div class="row" style="justify-content:center;margin-top:8px">
            <button id="vq-speak-btn" class="btn btn-sm btn-primary">🔊 Nghe phát âm</button>
          </div>
        </div>
        <div class="stack">
          ${quizCurrent.options.map((o, i) => `<button class="opt-btn vq-opt" data-idx="${i}">${escapeHtml(o.meaning)}</button>`).join('')}
        </div>
        <div id="vq-fb" class="feedback-box hidden"></div>
        <div class="mt-3" style="text-align:right">
          <button id="vq-next" class="btn btn-primary hidden">Câu tiếp theo →</button>
        </div>
      </div>
    ` : `<div class="card">Không đủ từ vựng để tạo câu hỏi.</div>`;

  /* ---- MODE 5: FILL IN THE BLANK ---- */
  } else if (vocabSubMode === 'fill') {
    const fills = window.DATA.hskFill || [];
    const cur = fills[fillIndex % Math.max(1, fills.length)];
    bodyHtml = cur ? `
      <div class="card" style="max-width:660px;margin:0 auto">
        <div class="row-between mb-2">
          <span class="badge badge-red">HSK ${cur.hsk || 1} · Điền từ</span>
          <span class="muted">Câu ${(fillIndex % fills.length) + 1} / ${fills.length}</span>
        </div>
        <div class="font-hanzi" style="font-size:1.5rem;font-weight:700;padding:14px 0">${escapeHtml(cur.sentence)}</div>
        ${state.settings.autoPinyin && cur.pinyin ? `<div style="color:var(--primary);font-size:0.9rem;font-weight:600;margin-bottom:4px">${escapeHtml(cur.pinyin)}</div>` : ''}
        ${state.settings.showMeaning !== false ? `<p class="muted mb-2">${escapeHtml(cur.vi || cur.hint || '')}</p>` : ''}
        <div class="grid grid-2" style="gap:10px">
          ${cur.options.map((opt, i) => `<button class="opt-btn vf-opt" data-idx="${i}">${escapeHtml(opt)}</button>`).join('')}
        </div>
        <div id="vf-fb" class="feedback-box hidden"></div>
        <div class="mt-3 row-between">
          <button id="vf-prev" class="btn btn-ghost">← Câu trước</button>
          <button id="vf-next" class="btn btn-primary">Câu tiếp theo →</button>
        </div>
      </div>
    ` : `<div class="card">Chưa có bài tập điền từ.</div>`;

  /* ---- MODE 6: SENTENCE REORDERING ---- */
  } else if (vocabSubMode === 'reorder') {
    const list = state.hskFilter === 'all' ? REORDER_DRILLS : REORDER_DRILLS.filter(d => String(d.hsk) === state.hskFilter);
    const pool = list.length ? list : REORDER_DRILLS;
    const cur = pool[reorderIndex % pool.length];
    if (!cur._shuffled) cur._shuffled = shuffleArray(cur.words);
    const remaining = cur._shuffled.map((w, i) => ({ w, i })).filter(x => !reorderPicked.includes(x.i));

    bodyHtml = `
      <div class="card" style="max-width:680px;margin:0 auto">
        <div class="row-between mb-2">
          <span class="badge badge-red">HSK ${cur.hsk} · ${escapeHtml(t('vocab.reorder'))}</span>
          <span class="muted">Câu ${(reorderIndex % pool.length) + 1} / ${pool.length}</span>
        </div>
        <p style="font-weight:700;margin:4px 0 12px">${escapeHtml(cur.vi)}</p>
        <div class="muted" style="font-size:0.75rem;margin-bottom:6px">Bấm các mảnh từ bên dưới để ghép thành câu hoàn chỉnh:</div>
        <div class="reorder-zone">
          ${reorderPicked.length ? reorderPicked.map(idx => `<button class="word-chip in-zone ro-remove" data-i="${idx}">${escapeHtml(cur._shuffled[idx])}</button>`).join('') : `<span class="muted">Chưa chọn từ nào...</span>`}
        </div>
        <div class="reorder-bank">
          ${remaining.map(x => `<button class="word-chip ro-add" data-i="${x.i}">${escapeHtml(x.w)}</button>`).join('')}
        </div>
        <div id="ro-fb" class="feedback-box hidden"></div>
        <div class="row-between mt-3">
          <div class="row">
            <button id="ro-reset" class="btn btn-ghost">↻ Làm lại</button>
            <button id="ro-check" class="btn btn-accent">Kiểm tra</button>
          </div>
          <button id="ro-next" class="btn btn-primary">Câu tiếp theo →</button>
        </div>
      </div>
    `;
  }

  el.innerHTML = headerBar + bodyHtml;

  // Header & filter bindings
  el.querySelectorAll('[data-vmode]').forEach(b => b.onclick = () => {
    vocabSubMode = b.dataset.vmode;
    if (vocabSubMode === 'flashcard') rebuildFcQueue(true);
    if (vocabSubMode === 'quiz') pickNextVocabQuiz();
    if (vocabSubMode === 'match') startMatchRound();
    renderVocab();
  });
  el.querySelectorAll('[data-vfilter]').forEach(b => b.onclick = () => {
    vocabStatusFilter = b.dataset.vfilter; vocabListPage = 0; rebuildFcQueue(true); renderVocab();
  });
  el.querySelector('#vc-topic-sel').onchange = (e) => {
    vocabTopicFilter = e.target.value; vocabListPage = 0; rebuildFcQueue(true); renderVocab();
  };
  el.querySelector('#vc-curated-chk').onchange = (e) => {
    vocabCuratedOnly = e.target.checked; vocabListPage = 0; rebuildFcQueue(true); renderVocab();
  };
  el.querySelector('#vc-tone-btn').onclick = () => {
    state.settings.toneColors = !state.settings.toneColors; saveState(); renderVocab();
    showToast(state.settings.toneColors ? '🎨 Đã bật màu sắc 4 thanh điệu' : 'Đã tắt màu thanh điệu');
  };
  el.querySelector('#vc-shuffle-btn')?.addEventListener('click', () => { rebuildFcQueue(true); renderVocab(); showToast('🔀 Đã trộn ngẫu nhiên bộ thẻ!'); });
  el.querySelector('#vc-reset-filters')?.addEventListener('click', () => {
    vocabStatusFilter = 'all'; vocabTopicFilter = 'all'; vocabCuratedOnly = false; vocabSearch = ''; rebuildFcQueue(true); renderVocab();
  });

  // Flashcard handlers
  const fcEl = el.querySelector('#fc-card-el');
  if (fcEl) {
    const card = fcQueue[fcIndex];
    const exBox = el.querySelector('#fc-ex-hanzi');
    if (exBox && window.WordPopover) {
      window.WordPopover.renderTokenized(exBox, card.exHanzi || card.hanzi, {
        hsk: card.hsk, exHanzi: card.exHanzi, exPinyin: card.exPinyin, exVi: card.exVi,
        onToggle: () => window.WordPopover.renderTokenized(exBox, card.exHanzi || card.hanzi, { hsk: card.hsk, exHanzi: card.exHanzi, exPinyin: card.exPinyin, exVi: card.exVi })
      });
    }
    fcEl.onclick = (e) => {
      if (e.target.closest('button') || e.target.closest('.hanzi-token')) return;
      fcFlipped = !fcFlipped; fcEl.classList.toggle('flipped', fcFlipped);
    };
    el.querySelector('#fc-flip-btn').onclick = () => { fcFlipped = !fcFlipped; fcEl.classList.toggle('flipped', fcFlipped); };
    el.querySelector('#fc-speak-front').onclick = (e) => { e.stopPropagation(); window.AudioEngine.speak(card.hanzi, { btn: e.currentTarget }); };
    el.querySelector('#fc-speak-word-back')?.addEventListener('click', (e) => { e.stopPropagation(); window.AudioEngine.speak(card.hanzi, { btn: e.currentTarget }); });
    el.querySelector('#fc-speak-ex').onclick = (e) => { e.stopPropagation(); window.AudioEngine.speak(card.exHanzi || card.hanzi, { btn: e.currentTarget }); };
    el.querySelector('#fc-toggle-pad').onclick = (e) => { e.stopPropagation(); fcShowPad = !fcShowPad; renderVocab(); };
    el.querySelector('#fc-note-toggle').onclick = () => { fcShowNote = !fcShowNote; renderVocab(); };
    el.querySelector('#fc-prev').onclick = () => { fcIndex = (fcIndex - 1 + fcQueue.length) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0; renderVocab(); };
    el.querySelector('#fc-next').onclick = () => { fcIndex = (fcIndex + 1) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0; renderVocab(); };
    el.querySelectorAll('.srs-btn').forEach(btn => btn.onclick = () => {
      const grade = parseInt(btn.dataset.grade, 10);
      srsGradeWord(card.id, grade);
      playFxTone(grade >= 2);
      fcIndex = (fcIndex + 1) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0;
      renderVocab();
      if (state.settings.autoSpeakFc && fcQueue[fcIndex]) window.AudioEngine.speak(fcQueue[fcIndex].hanzi);
    });

    // Attach writing pad if open
    const padCanvas = el.querySelector('#hanzi-write-canvas');
    if (padCanvas && window.ToneHelper) {
      const hzChars = Array.from(card.hanzi).filter(c => /[\u4e00-\u9fff]/.test(c));
      const padCtrl = window.ToneHelper.attachWritingPad(padCanvas, hzChars[fcPadCharIdx % Math.max(1, hzChars.length)] || card.hanzi[0]);
      el.querySelector('#pad-clear')?.addEventListener('click', () => padCtrl.clear());
      el.querySelector('#pad-undo')?.addEventListener('click', () => padCtrl.undo());
      el.querySelector('#pad-guide')?.addEventListener('click', () => padCtrl.toggleGuide());
      el.querySelectorAll('.fc-pad-char').forEach(b => b.onclick = () => { fcPadCharIdx = parseInt(b.dataset.ci, 10); renderVocab(); });
    }
    // Note saving
    el.querySelector('#fc-note-save')?.addEventListener('click', () => {
      if (!state.vocabNotes) state.vocabNotes = {};
      state.vocabNotes[card.id] = el.querySelector('#fc-note-input').value.trim();
      saveState(); showToast('📝 Đã lưu ghi chú cá nhân!');
    });
  }

  // List handlers
  el.querySelector('#vc-search-input')?.addEventListener('input', (e) => { vocabSearch = e.target.value; vocabListPage = 0; renderVocab(); });
  el.querySelector('#vc-page-prev')?.addEventListener('click', () => { vocabListPage = Math.max(0, vocabListPage - 1); renderVocab(); });
  el.querySelector('#vc-page-next')?.addEventListener('click', () => { vocabListPage++; renderVocab(); });
  el.querySelectorAll('.vc-row-toggle').forEach(row => row.onclick = (e) => {
    if (e.target.closest('button')) return;
    vocabExpandedId = vocabExpandedId === row.dataset.vid ? null : row.dataset.vid;
    renderVocab();
  });
  el.querySelectorAll('.vc-speak-row').forEach(b => b.onclick = (e) => { e.stopPropagation(); window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }); });
  // Tokenize expanded Word List examples for bilingual hover + click-to-pronounce!
  el.querySelectorAll('.vc-list-ex-tokens').forEach(box => {
    const vObj = (window.DATA.vocab || []).find(x => x.id === box.dataset.vid) || (state.customVocab || []).find(x => x.id === box.dataset.vid);
    if (vObj && window.WordPopover) {
      window.WordPopover.renderTokenized(box, vObj.exHanzi || vObj.hanzi, { hsk: vObj.hsk, exHanzi: vObj.exHanzi, exPinyin: vObj.exPinyin, exVi: vObj.exVi });
    }
  });

  // Matching pairs handlers
  el.querySelector('#mp-restart')?.addEventListener('click', () => { startMatchRound(); renderVocab(); });
  el.querySelectorAll('.match-tile').forEach(tile => tile.onclick = () => {
    const tObj = matchRound.tiles.find(x => x.uid === tile.dataset.uid);
    if (!tObj || matchRound.matchedIds.has(tObj.id)) return;
    if (matchRound.picked.some(p => p.uid === tObj.uid)) {
      matchRound.picked = []; renderVocab(); return;
    }
    matchRound.picked.push(tObj);
    if (tObj.kind === 'hz') window.AudioEngine.speak(tObj.text);
    if (matchRound.picked.length === 2) {
      const [a, b] = matchRound.picked;
      matchRound.moves++;
      if (a.id === b.id && a.kind !== b.kind) {
        matchRound.matchedIds.add(a.id);
        playFxTone(true);
        recordStudyActivity(1);
        if (matchRound.matchedIds.size === matchRound.pairs.length) {
          if (matchRound.timerId) { clearInterval(matchRound.timerId); matchRound.timerId = null; }
          addXp(20); saveState();
        }
      } else {
        matchRound.errors++;
        playFxTone(false);
      }
      matchRound.picked = [];
    }
    renderVocab();
  });

  // Quiz handlers
  el.querySelector('#vq-audio-only')?.addEventListener('click', () => { quizAudioOnly = !quizAudioOnly; renderVocab(); });
  el.querySelector('#vq-speak-btn')?.addEventListener('click', (e) => window.AudioEngine.speak(quizCurrent.word.hanzi, { btn: e.currentTarget }));
  el.querySelectorAll('.vq-opt').forEach(b => b.onclick = () => {
    const idx = parseInt(b.dataset.idx, 10);
    const ok = idx === quizCurrent.ans;
    quizScore.total++;
    if (ok) { quizScore.ok++; addXp(10); srsGradeWord(quizCurrent.word.id, 2); }
    else { addMistake({ source: 'Từ vựng', hanzi: quizCurrent.word.hanzi, pinyin: quizCurrent.word.pinyin, note: quizCurrent.word.meaning }); saveState(); }
    recordStudyActivity(1); playFxTone(ok);
    el.querySelectorAll('.vq-opt').forEach((ob, i) => {
      ob.disabled = true;
      if (i === quizCurrent.ans) ob.classList.add('correct');
      else if (i === idx && !ok) ob.classList.add('wrong');
    });
    const fb = el.querySelector('#vq-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = `${ok ? 'Chính xác!' : 'Chưa đúng.'} ${quizCurrent.word.hanzi} (${quizCurrent.word.pinyin}) = ${quizCurrent.word.meaning}`;
    el.querySelector('#vq-next').classList.remove('hidden');
  });
  el.querySelector('#vq-next')?.addEventListener('click', () => {
    pickNextVocabQuiz(); renderVocab();
    if (quizAudioOnly && quizCurrent) window.AudioEngine.speak(quizCurrent.word.hanzi);
  });

  // Fill handlers
  el.querySelectorAll('.vf-opt').forEach(b => b.onclick = () => {
    const fills = window.DATA.hskFill || [];
    const cur = fills[fillIndex % fills.length];
    const idx = parseInt(b.dataset.idx, 10);
    const ansIdx = cur.answerIdx ?? cur.ans ?? 0;
    const ok = idx === ansIdx;
    el.querySelectorAll('.vf-opt').forEach((ob, i) => {
      ob.disabled = true;
      if (i === ansIdx) ob.classList.add('correct');
      else if (i === idx && !ok) ob.classList.add('wrong');
    });
    const fb = el.querySelector('#vf-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = (ok ? 'Chính xác! (+10 XP) — ' : 'Chưa đúng. ') + (cur.explanation || cur.exp || '');
    if (ok) { addXp(10); recordStudyActivity(1); saveState(); }
    playFxTone(ok);
  });
  el.querySelector('#vf-prev')?.addEventListener('click', () => { fillIndex = Math.max(0, fillIndex - 1); renderVocab(); });
  el.querySelector('#vf-next')?.addEventListener('click', () => { fillIndex++; renderVocab(); });

  // Reorder handlers
  el.querySelectorAll('.ro-add').forEach(b => b.onclick = () => { reorderPicked.push(parseInt(b.dataset.i, 10)); renderVocab(); });
  el.querySelectorAll('.ro-remove').forEach(b => b.onclick = () => { const rm = parseInt(b.dataset.i, 10); reorderPicked = reorderPicked.filter(x => x !== rm); renderVocab(); });
  el.querySelector('#ro-reset')?.addEventListener('click', () => { reorderPicked = []; renderVocab(); });
  el.querySelector('#ro-next')?.addEventListener('click', () => { reorderIndex++; reorderPicked = []; renderVocab(); });
  el.querySelector('#ro-check')?.addEventListener('click', () => {
    const list = state.hskFilter === 'all' ? REORDER_DRILLS : REORDER_DRILLS.filter(d => String(d.hsk) === state.hskFilter);
    const pool = list.length ? list : REORDER_DRILLS;
    const cur = pool[reorderIndex % pool.length];
    const got = reorderPicked.map(i => cur._shuffled[i]).join('');
    const ok = got === cur.answer;
    const fb = el.querySelector('#ro-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = ok
      ? `Chính xác! "${cur.answer}。" (+12 XP) — ${cur.exp}`
      : `Chưa đúng. Bạn ghép: "${got || '(trống)'}". Đáp án chuẩn: "${cur.answer}。" — ${cur.exp}`;
    if (ok) { addXp(12); window.AudioEngine.speak(cur.answer); }
    else addMistake({ source: 'Sắp xếp câu', hanzi: cur.answer, pinyin: '', note: cur.exp });
    recordStudyActivity(1); playFxTone(ok); saveState();
  });
}

function pickNextVocabQuiz() {
  const pool = getVocabSourcePool().length >= 4 ? getVocabSourcePool() : (window.DATA.vocab || []);
  if (pool.length < 4) { quizCurrent = null; return; }
  const word = pool[Math.floor(Math.random() * pool.length)];
  const distractors = shuffleArray(pool.filter(v => v.id !== word.id)).slice(0, 3);
  const options = shuffleArray([word, ...distractors]);
  quizCurrent = { word, options, ans: options.findIndex(x => x.id === word.id) };
}

/* Global keyboard shortcuts for flashcard view */
document.addEventListener('keydown', (e) => {
  if (window._activeView !== 'vocab' || vocabSubMode !== 'flashcard') return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
  const card = fcQueue[fcIndex];
  if (!card) return;
  if (e.code === 'Space') { e.preventDefault(); fcFlipped = !fcFlipped; document.getElementById('fc-card-el')?.classList.toggle('flipped', fcFlipped); }
  else if (e.key.toLowerCase() === 'r') { window.AudioEngine.speak(card.hanzi); }
  else if (e.key.toLowerCase() === 'e') { window.AudioEngine.speak(card.exHanzi || card.hanzi); }
  else if (e.key.toLowerCase() === 'w') { fcShowPad = !fcShowPad; renderVocab(); }
  else if (e.key === 'ArrowRight') { fcIndex = (fcIndex + 1) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0; renderVocab(); }
  else if (e.key === 'ArrowLeft') { fcIndex = (fcIndex - 1 + fcQueue.length) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0; renderVocab(); }
  else if (['1','2','3','4'].includes(e.key)) {
    const g = parseInt(e.key, 10) - 1;
    srsGradeWord(card.id, g); playFxTone(g >= 2);
    fcIndex = (fcIndex + 1) % fcQueue.length; fcFlipped = false; fcPadCharIdx = 0;
    renderVocab();
  }
});
