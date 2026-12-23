/* ==================== VIDEO IMMERSION STUDIO (CARTOONS, STORIES & MOVIE RECAPS) ==================== */
let activeVideoId = 'vid1';
let videoCatFilter = 'all'; // all | cartoon | story | movie_recap | custom
let videoShowHanzi = true;
let videoShowPinyin = true;
let videoShowVi = true;
let videoShowZhMean = true;
let videoSpeed = 1;
let videoLoopLineIdx = -1;
let videoActiveLineIdx = -1;
let videoListScrollTop = 0;
let videoQuizAnswers = {}; // videoId -> { qIdx: optIdx }
let videoShowAddForm = false;

let _ytPlayer = null;
let _ytApiLoading = false;
let _ytReadyCbs = [];
let _videoSyncTimer = null;

function stopVideoSync() {
  if (_videoSyncTimer) { clearInterval(_videoSyncTimer); _videoSyncTimer = null; }
  try {
    if (_ytPlayer && typeof _ytPlayer.pauseVideo === 'function') _ytPlayer.pauseVideo();
  } catch (e) {}
}
window.stopVideoSync = stopVideoSync;

function extractYoutubeId(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /[?&]v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) return m[1];
  }
  return '';
}

function ensureYtApi(cb) {
  if (window.YT && window.YT.Player) { cb(); return; }
  _ytReadyCbs.push(cb);
  if (_ytApiLoading) return;
  _ytApiLoading = true;
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof prev === 'function') try { prev(); } catch (e) {}
    const list = _ytReadyCbs.slice();
    _ytReadyCbs = [];
    list.forEach(fn => { try { fn(); } catch (e) {} });
  };
  const sc = document.createElement('script');
  sc.src = 'https://www.youtube.com/iframe_api';
  sc.async = true;
  document.head.appendChild(sc);
}

function getAllVideos() {
  const base = window.DATA.videos || [];
  const custom = (state.customVideos || []).map(v => ({ ...v, _custom: true }));
  return [...custom, ...base];
}

function getFilteredVideos() {
  let list = getAllVideos();
  if (state.hskFilter !== 'all') list = list.filter(v => String(v.hsk) === state.hskFilter);
  if (videoCatFilter === 'custom') list = list.filter(v => v._custom);
  else if (videoCatFilter !== 'all') list = list.filter(v => v.category === videoCatFilter);
  return list;
}

function mountYoutubePlayer(youtubeId, lines) {
  stopVideoSync();
  const host = document.getElementById('yt-player-host');
  if (!host) return;
  try { if (_ytPlayer && typeof _ytPlayer.destroy === 'function') _ytPlayer.destroy(); } catch (e) {}
  _ytPlayer = null;

  // Immediate clean fallback iframe so video is visible right away even before YT API finishes
  const originParam = (location.protocol === 'http:' || location.protocol === 'https:')
    ? `&origin=${encodeURIComponent(location.origin)}`
    : '';
  host.innerHTML = `<iframe id="yt-iframe-el"
    src="https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?enablejsapi=1&rel=0&modestbranding=1&hl=zh-CN${originParam}"
    title="Chinese Immersion Video"
    referrerpolicy="strict-origin-when-cross-origin"
    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
    allowfullscreen></iframe>`;

  ensureYtApi(() => {
    const iframeEl = document.getElementById('yt-iframe-el');
    if (!iframeEl || window._activeView !== 'videos') return;
    try {
      _ytPlayer = new window.YT.Player('yt-iframe-el', {
        events: {
          onReady: (ev) => {
            try { ev.target.setPlaybackRate(videoSpeed || 1); } catch (e) {}
          }
        }
      });
      _videoSyncTimer = setInterval(() => {
        if (window._activeView !== 'videos' || !_ytPlayer || typeof _ytPlayer.getCurrentTime !== 'function') return;
        let cur = 0;
        try { cur = _ytPlayer.getCurrentTime() || 0; } catch (e) { return; }
        // A-B Line Loop
        if (videoLoopLineIdx >= 0 && lines[videoLoopLineIdx]) {
          const ln = lines[videoLoopLineIdx];
          if (cur >= (ln.end || ln.start + 10) || cur < Math.max(0, ln.start - 0.5)) {
            try { _ytPlayer.seekTo(ln.start, true); } catch (e) {}
          }
        }
        // Highlight active transcript line
        const idx = lines.findIndex(l => cur >= l.start && cur < (l.end || l.start + 12));
        if (idx !== videoActiveLineIdx) {
          videoActiveLineIdx = idx;
          document.querySelectorAll('#vid-transcript .sub-line').forEach((row, ri) => {
            row.classList.toggle('active', ri === idx);
          });
        }
      }, 250);
    } catch (e) {}
  });
}

function seekVideoTo(sec) {
  try {
    if (_ytPlayer && typeof _ytPlayer.seekTo === 'function') {
      _ytPlayer.seekTo(sec, true);
      if (typeof _ytPlayer.playVideo === 'function') _ytPlayer.playVideo();
      return;
    }
  } catch (e) {}
  showToast('Bấm nút Play trên video YouTube trước để đồng bộ tua theo câu.');
}

function renderVideoDetail(list) {
  const detailEl = document.getElementById('vid-detail-card');
  if (!detailEl || !list.length) return;
  const curr = list.find(v => v.id === activeVideoId) || list[0];
  activeVideoId = curr.id;
  videoLoopLineIdx = -1;
  videoActiveLineIdx = -1;

  // Sync sidebar active highlight without touching scrollTop
  const sb = document.getElementById('vid-sidebar-list');
  if (sb) {
    sb.querySelectorAll('[data-vid]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.vid === curr.id);
      const ck = btn.querySelector('.vid-done-mark');
      if (ck) ck.textContent = (state.videosDone || []).includes(btn.dataset.vid) ? '✅' : '';
    });
  }

  const catLabels = { cartoon: '🎬 Hoạt hình', story: '📖 Truyện chậm', movie_recap: '🍿 Review phim' };
  const isWatched = (state.videosDone || []).includes(curr.id);
  const qAnsMap = videoQuizAnswers[curr.id] || {};
  const lines = curr.lines || [];
  const keyVocab = curr.keyVocab || [];
  const quiz = curr.quiz || [];

  detailEl.innerHTML = `
    <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <span class="badge badge-red">HSK ${curr.hsk}</span>
        <span class="badge badge-gold">${catLabels[curr.category] || '🎬 Video'}</span>
        ${isWatched ? '<span class="badge badge-green">✅ Đã hoàn thành</span>' : ''}
      </div>
      <div class="row" style="gap:6px">
        <a class="btn btn-sm btn-ghost" href="https://www.youtube.com/watch?v=${encodeURIComponent(curr.youtubeId)}" target="_blank" rel="noopener">Mở YouTube ↗</a>
        ${curr._custom ? `<button id="vid-del-custom" class="btn btn-sm btn-ghost" style="color:var(--danger)">🗑 Xóa</button>` : ''}
      </div>
    </div>

    <h2 style="margin:0 0 4px;font-size:1.18rem">${escapeHtml(curr.title)}</h2>
    <div class="muted" style="font-size:0.78rem;margin-bottom:12px">📺 ${escapeHtml(curr.channel || 'YouTube')} · 🔊 Âm thanh tiếng Trung gốc</div>

    <!-- 16:9 YouTube Player Stage -->
    <div id="yt-player-host" class="video-stage"></div>

    <!-- Immersion Controls Bar -->
    <div class="mt-3" style="padding:12px 14px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
      <div class="row-between" style="flex-wrap:wrap;gap:8px">
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button id="vt-hz" class="chip-btn ${videoShowHanzi ? 'chip-active' : ''}">${videoShowHanzi ? '👁 ' : ''}Chữ Hán</button>
          <button id="vt-py" class="chip-btn ${videoShowPinyin ? 'chip-active' : ''}">${videoShowPinyin ? '👁 ' : ''}Pinyin</button>
          <button id="vt-vi" class="chip-btn ${videoShowVi ? 'chip-active' : ''}">${videoShowVi ? '👁 ' : ''}Nghĩa Việt</button>
          <button id="vt-zh" class="chip-btn ${videoShowZhMean ? 'chip-active' : ''}">${videoShowZhMean ? '👁 ' : ''}Giải thích tiếng Trung</button>
        </div>
        <div class="row" style="gap:4px">
          ${[0.75, 1, 1.25].map(r => `<button class="chip-btn vid-speed-btn ${videoSpeed === r ? 'chip-active' : ''}" data-rate="${r}">${r}x</button>`).join('')}
        </div>
      </div>
      ${curr.summaryVi || curr.summaryZh ? `
        <div class="mt-2 pt-2" style="border-top:1px dashed var(--border);font-size:0.8rem">
          ${curr.summaryVi ? `<div><strong>🇻🇳 Tóm tắt:</strong> <span class="muted">${escapeHtml(curr.summaryVi)}</span></div>` : ''}
          ${curr.summaryZh ? `<div class="font-hanzi mt-1"><strong>🇨🇳 内容简介：</strong><span class="muted">${escapeHtml(curr.summaryZh)}</span></div>` : ''}
        </div>` : ''}
    </div>

    <!-- 4-Layer Synchronized Interactive Transcript -->
    <div class="mt-3">
      <div class="row-between mb-2" style="flex-wrap:wrap;gap:6px">
        <div>
          <h3 style="margin:0;font-size:0.98rem">📝 Phụ đề 4 lớp (Hán tự · Pinyin · Nghĩa Việt · Giải thích tiếng Trung)</h3>
          <span class="muted" style="font-size:0.75rem">Bấm vào từng câu để tua video · Di chuột/chạm vào bất kỳ chữ Hán nào để tra từ Việt-Anh &amp; nghe phát âm</span>
        </div>
        <button id="vid-mark-done" class="btn btn-sm ${isWatched ? 'btn-accent' : 'btn-primary'}">${isWatched ? '✅ Đã học xong' : '✓ Đánh dấu đã xem (+20 XP)'}</button>
      </div>
      <div id="vid-transcript" class="stack" style="gap:8px">
        ${lines.length ? lines.map((ln, idx) => `
          <div class="sub-line ${idx === videoActiveLineIdx ? 'active' : ''}" data-lidx="${idx}">
            <div class="row-between" style="gap:8px;align-items:flex-start">
              <div class="sub-line-body" data-seek="${ln.start || 0}" style="flex:1;min-width:0;cursor:pointer">
                <div class="row" style="gap:6px;margin-bottom:3px">
                  <span class="badge" style="font-size:0.68rem">${String(Math.floor((ln.start || 0) / 60)).padStart(2, '0')}:${String((ln.start || 0) % 60).padStart(2, '0')}</span>
                  ${videoLoopLineIdx === idx ? '<span class="badge badge-gold">🔁 Đang lặp câu này</span>' : ''}
                </div>
                ${videoShowHanzi ? `<div class="font-hanzi" style="font-size:calc(1.12rem * var(--hanzi-scale));font-weight:700;line-height:1.55">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(ln.zh, ln.py || '') : escapeHtml(ln.zh)}</div>` : ''}
                ${videoShowPinyin && ln.py ? `<div style="color:var(--primary);font-size:0.84rem;font-weight:600;margin-top:2px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(ln.py) : escapeHtml(ln.py)}</div>` : ''}
                ${videoShowVi && ln.vi ? `<div style="font-size:0.84rem;color:var(--text-2);margin-top:3px">🇻🇳 ${escapeHtml(ln.vi)}</div>` : ''}
                ${videoShowZhMean && ln.zhMean ? `<div class="sub-zh-mean font-hanzi">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
              </div>
              <div class="row" style="gap:4px;flex-shrink:0">
                <button type="button" class="icon-btn-sm vid-line-speak" data-speak="${escapeHtml(ln.zh)}" title="Nghe đọc chậm từng câu">🔊</button>
                <button type="button" class="icon-btn-sm vid-line-loop ${videoLoopLineIdx === idx ? 'chip-active' : ''}" data-lidx="${idx}" title="Lặp lại đoạn câu này">🔁</button>
              </div>
            </div>
          </div>
        `).join('') : `<div class="muted" style="padding:14px;border-radius:10px;background:var(--surface-2)">Video tự thêm chưa có phụ đề — bạn có thể xem trực tiếp hoặc bấm nút <strong>✨ Hỏi AI</strong> ở góc phải để nhờ Gia sư AI dịch câu bất kỳ!</div>`}
      </div>
    </div>

    <!-- Key Vocabulary Strip -->
    ${keyVocab.length ? `
      <div class="mt-4 pt-3" style="border-top:1px solid var(--border)">
        <div class="row-between mb-2" style="flex-wrap:wrap;gap:6px">
          <h3 style="margin:0;font-size:0.96rem">⭐ Từ vựng trọng tâm trong video (${keyVocab.length} từ)</h3>
          <button id="vid-save-all-vocab" class="btn btn-sm btn-ghost">+ Lưu tất cả vào Sổ từ</button>
        </div>
        <div class="grid grid-2" style="gap:8px">
          ${keyVocab.map(w => `
            <div style="padding:10px 12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
              <div style="min-width:0">
                <div class="row" style="gap:6px">
                  <strong class="font-hanzi" style="font-size:1.05rem">${escapeHtml(w.hanzi)}</strong>
                  <span style="color:var(--primary);font-size:0.8rem;font-weight:600">${escapeHtml(w.pinyin)}</span>
                </div>
                <div style="font-size:0.8rem;color:var(--text-2)">🇻🇳 ${escapeHtml(w.vi)}</div>
                ${w.zhDef ? `<div class="font-hanzi muted" style="font-size:0.75rem">🇨🇳 ${escapeHtml(w.zhDef)}</div>` : ''}
              </div>
              <div class="row" style="gap:4px">
                <button type="button" class="icon-btn-sm vid-v-speak" data-speak="${escapeHtml(w.hanzi)}" title="Nghe">🔊</button>
                <button type="button" class="icon-btn-sm vid-v-save" data-hz="${escapeHtml(w.hanzi)}" data-py="${escapeHtml(w.pinyin)}" data-vi="${escapeHtml(w.vi)}" title="Lưu vào Từ lưu ngoài">+</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>` : ''}

    <!-- Mini Comprehension Check -->
    ${quiz.length ? `
      <div class="mt-4 pt-3" style="border-top:1px solid var(--border)">
        <h3 style="margin:0 0 10px;font-size:0.96rem">🎯 Kiểm tra nhanh sau khi xem (+25 XP)</h3>
        <div class="stack" style="gap:10px">
          ${quiz.map((q, qi) => {
            const picked = qAnsMap[qi];
            const answered = picked !== undefined;
            const ok = answered && picked === q.ans;
            return `
              <div style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)">
                <div style="font-weight:600;font-size:0.88rem;margin-bottom:8px">Câu ${qi + 1}: ${escapeHtml(q.q)}</div>
                <div class="grid grid-2" style="gap:6px">
                  ${q.options.map((o, oi) => {
                    let cls = 'opt-btn vid-q-opt';
                    if (answered) {
                      if (oi === q.ans) cls += ' correct';
                      else if (oi === picked && !ok) cls += ' wrong';
                    }
                    return `<button type="button" class="${cls}" data-qi="${qi}" data-oi="${oi}" ${answered ? 'disabled' : ''}>${escapeHtml(o)}</button>`;
                  }).join('')}
                </div>
                ${answered ? `<div class="feedback-box ${ok ? 'ok' : 'err'} mt-2" style="font-size:0.8rem">${ok ? '✓ Chính xác! ' : '✕ Chưa đúng. '}${escapeHtml(q.exp)}</div>` : ''}
              </div>
            `;
          }).join('')}
        </div>
      </div>` : ''}
  `;

  mountYoutubePlayer(curr.youtubeId, lines);

  // Bind controls (re-render transcript section cleanly without reloading YouTube iframe!)
  const refreshTranscriptDisplay = () => {
    const trEl = document.getElementById('vid-transcript');
    if (!trEl) return;
    trEl.innerHTML = lines.length ? lines.map((ln, idx) => `
      <div class="sub-line ${idx === videoActiveLineIdx ? 'active' : ''}" data-lidx="${idx}">
        <div class="row-between" style="gap:8px;align-items:flex-start">
          <div class="sub-line-body" data-seek="${ln.start || 0}" style="flex:1;min-width:0;cursor:pointer">
            <div class="row" style="gap:6px;margin-bottom:3px">
              <span class="badge" style="font-size:0.68rem">${String(Math.floor((ln.start || 0) / 60)).padStart(2, '0')}:${String((ln.start || 0) % 60).padStart(2, '0')}</span>
              ${videoLoopLineIdx === idx ? '<span class="badge badge-gold">🔁 Đang lặp câu này</span>' : ''}
            </div>
            ${videoShowHanzi ? `<div class="font-hanzi" style="font-size:calc(1.12rem * var(--hanzi-scale));font-weight:700;line-height:1.55">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(ln.zh, ln.py || '') : escapeHtml(ln.zh)}</div>` : ''}
            ${videoShowPinyin && ln.py ? `<div style="color:var(--primary);font-size:0.84rem;font-weight:600;margin-top:2px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(ln.py) : escapeHtml(ln.py)}</div>` : ''}
            ${videoShowVi && ln.vi ? `<div style="font-size:0.84rem;color:var(--text-2);margin-top:3px">🇻🇳 ${escapeHtml(ln.vi)}</div>` : ''}
            ${videoShowZhMean && ln.zhMean ? `<div class="sub-zh-mean font-hanzi">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
          </div>
          <div class="row" style="gap:4px;flex-shrink:0">
            <button type="button" class="icon-btn-sm vid-line-speak" data-speak="${escapeHtml(ln.zh)}" title="Nghe đọc chậm từng câu">🔊</button>
            <button type="button" class="icon-btn-sm vid-line-loop ${videoLoopLineIdx === idx ? 'chip-active' : ''}" data-lidx="${idx}" title="Lặp lại đoạn câu này">🔁</button>
          </div>
        </div>
      </div>
    `).join('') : '';
    bindTranscriptEvents();
  };

  const bindTranscriptEvents = () => {
    detailEl.querySelectorAll('.sub-line-body').forEach(b => b.onclick = () => seekVideoTo(parseFloat(b.dataset.seek) || 0));
    detailEl.querySelectorAll('.vid-line-speak').forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget });
    });
    detailEl.querySelectorAll('.vid-line-loop').forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      const idx = parseInt(b.dataset.lidx, 10);
      videoLoopLineIdx = videoLoopLineIdx === idx ? -1 : idx;
      if (videoLoopLineIdx >= 0 && lines[videoLoopLineIdx]) {
        seekVideoTo(lines[videoLoopLineIdx].start || 0);
        showToast('🔁 Đang lặp lại câu đã chọn');
      } else {
        showToast('Đã tắt lặp câu');
      }
      refreshTranscriptDisplay();
    });
  };
  bindTranscriptEvents();

  const toggleBtn = (id, getFn, setFn, label) => {
    const btn = detailEl.querySelector(id);
    if (!btn) return;
    btn.onclick = () => {
      setFn(!getFn());
      btn.classList.toggle('chip-active', getFn());
      btn.textContent = (getFn() ? '👁 ' : '') + label;
      refreshTranscriptDisplay();
    };
  };
  toggleBtn('#vt-hz', () => videoShowHanzi, v => { videoShowHanzi = v; }, 'Chữ Hán');
  toggleBtn('#vt-py', () => videoShowPinyin, v => { videoShowPinyin = v; }, 'Pinyin');
  toggleBtn('#vt-vi', () => videoShowVi, v => { videoShowVi = v; }, 'Nghĩa Việt');
  toggleBtn('#vt-zh', () => videoShowZhMean, v => { videoShowZhMean = v; }, 'Giải thích tiếng Trung');

  detailEl.querySelectorAll('.vid-speed-btn').forEach(b => b.onclick = () => {
    videoSpeed = parseFloat(b.dataset.rate) || 1;
    detailEl.querySelectorAll('.vid-speed-btn').forEach(x => x.classList.toggle('chip-active', parseFloat(x.dataset.rate) === videoSpeed));
    try { if (_ytPlayer && typeof _ytPlayer.setPlaybackRate === 'function') _ytPlayer.setPlaybackRate(videoSpeed); } catch (e) {}
    showToast(`Tốc độ phát: ${videoSpeed}x`);
  });

  detailEl.querySelector('#vid-mark-done')?.addEventListener('click', () => {
    if (!Array.isArray(state.videosDone)) state.videosDone = [];
    if (!state.videosDone.includes(curr.id)) {
      state.videosDone.push(curr.id);
      addXp(20);
      recordStudyActivity(2);
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      playFxTone(true);
      saveState();
      showToast('🎉 Đã hoàn thành video! +20 XP');
      const ck = document.querySelector(`#vid-sidebar-list [data-vid="${curr.id}"] .vid-done-mark`);
      if (ck) ck.textContent = '✅';
      const btn = detailEl.querySelector('#vid-mark-done');
      if (btn) { btn.className = 'btn btn-sm btn-accent'; btn.textContent = '✅ Đã học xong'; }
    }
  });

  detailEl.querySelectorAll('.vid-v-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget }));
  const saveWordToCustom = (hz, py, vi) => {
    if (!Array.isArray(state.customVocab)) state.customVocab = [];
    if (state.customVocab.some(w => w.hanzi === hz)) return false;
    state.customVocab.unshift({ id: 'cv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), hanzi: hz, pinyin: py, meaning: vi, pos: 'Video', savedAt: Date.now() });
    return true;
  };
  detailEl.querySelectorAll('.vid-v-save').forEach(b => b.onclick = () => {
    if (saveWordToCustom(b.dataset.hz, b.dataset.py, b.dataset.vi)) {
      saveState();
      showToast(`⭐ Đã lưu "${b.dataset.hz}" vào Từ lưu ngoài!`);
    } else showToast(`"${b.dataset.hz}" đã có trong Từ lưu ngoài.`);
  });
  detailEl.querySelector('#vid-save-all-vocab')?.addEventListener('click', () => {
    let added = 0;
    keyVocab.forEach(w => { if (saveWordToCustom(w.hanzi, w.pinyin, w.vi)) added++; });
    saveState();
    showToast(added ? `⭐ Đã lưu ${added} từ mới vào Sổ từ!` : 'Tất cả từ này đều đã có trong Sổ từ.');
  });

  detailEl.querySelectorAll('.vid-q-opt').forEach(b => b.onclick = () => {
    const qi = parseInt(b.dataset.qi, 10), oi = parseInt(b.dataset.oi, 10);
    if (!videoQuizAnswers[curr.id]) videoQuizAnswers[curr.id] = {};
    videoQuizAnswers[curr.id][qi] = oi;
    const ok = oi === quiz[qi].ans;
    playFxTone(ok);
    if (ok) {
      addXp(12);
      recordStudyActivity(1);
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      if (!Array.isArray(state.videosDone)) state.videosDone = [];
      if (!state.videosDone.includes(curr.id) && Object.keys(videoQuizAnswers[curr.id]).length >= quiz.length) {
        state.videosDone.push(curr.id);
      }
      saveState();
    }
    // Update just the quiz card state cleanly without destroying YouTube iframe
    const qBox = b.closest('div').parentElement;
    qBox.querySelectorAll('.vid-q-opt').forEach((ob, idx) => {
      ob.disabled = true;
      if (idx === quiz[qi].ans) ob.classList.add('correct');
      else if (idx === oi && !ok) ob.classList.add('wrong');
    });
    const fb = document.createElement('div');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
    fb.style.fontSize = '0.8rem';
    fb.textContent = `${ok ? '✓ Chính xác! ' : '✕ Chưa đúng. '}${quiz[qi].exp}`;
    qBox.appendChild(fb);
  });

  detailEl.querySelector('#vid-del-custom')?.addEventListener('click', () => {
    state.customVideos = (state.customVideos || []).filter(v => v.id !== curr.id);
    saveState();
    showToast('Đã xóa video tự thêm.');
    renderVideos();
  });
}

function renderVideos() {
  const el = document.getElementById('view-videos');
  if (!el) return;
  const prevScroll = el.querySelector('#vid-sidebar-list');
  if (prevScroll) videoListScrollTop = prevScroll.scrollTop;

  const list = getFilteredVideos();
  const curr = list.find(v => v.id === activeVideoId) || list[0] || null;
  if (curr) activeVideoId = curr.id;

  el.innerHTML = `
    <div class="row-between mb-3" style="flex-wrap:wrap;gap:8px">
      <div class="subtabs">
        <button class="subtab ${videoCatFilter === 'all' ? 'active' : ''}" data-vcat="all">Tất cả (${getAllVideos().length})</button>
        <button class="subtab ${videoCatFilter === 'cartoon' ? 'active' : ''}" data-vcat="cartoon">🎬 Hoạt hình</button>
        <button class="subtab ${videoCatFilter === 'story' ? 'active' : ''}" data-vcat="story">📖 Truyện chậm HSK</button>
        <button class="subtab ${videoCatFilter === 'movie_recap' ? 'active' : ''}" data-vcat="movie_recap">🍿 Review phim</button>
        <button class="subtab ${videoCatFilter === 'custom' ? 'active' : ''}" data-vcat="custom">⭐ Video của tôi (${(state.customVideos || []).length})</button>
      </div>
      <button id="vid-toggle-add" class="btn btn-sm btn-primary">+ Thêm video YouTube</button>
    </div>

    ${videoShowAddForm ? `
      <div class="card mb-3">
        <div class="row-between mb-2">
          <h3 style="margin:0;font-size:0.98rem">➕ Thêm video YouTube tiếng Trung của riêng bạn</h3>
          <button id="vid-close-add" class="btn btn-sm btn-ghost">Đóng</button>
        </div>
        <form id="vid-add-form" class="stack" style="gap:10px">
          <div class="grid grid-2" style="gap:10px">
            <input id="va-url" class="input" required placeholder="Dán link YouTube (vd: https://youtu.be/...)" />
            <input id="va-title" class="input" required placeholder="Tiêu đề video (vd: Hoạt hình / Review phim...)" />
          </div>
          <div class="grid grid-2" style="gap:10px">
            <select id="va-cat" class="select">
              <option value="cartoon">🎬 Hoạt hình</option>
              <option value="story">📖 Truyện chậm HSK</option>
              <option value="movie_recap">🍿 Review phim</option>
            </select>
            <select id="va-hsk" class="select">
              <option value="1">HSK 1</option>
              <option value="2">HSK 2</option>
              <option value="3">HSK 3</option>
            </select>
          </div>
          <textarea id="va-lines" class="input" rows="3" placeholder="(Tùy chọn) Dán các câu tiếng Trung trong video (mỗi câu 1 dòng) để tra từ nhanh & nghe chậm..."></textarea>
          <button type="submit" class="btn btn-primary">💾 Lưu vào thư viện của tôi</button>
        </form>
      </div>` : ''}

    ${!list.length ? `
      <div class="card" style="text-align:center;padding:42px">
        <h3>Chưa có video trong mục này</h3>
        <p class="muted">Hãy đổi bộ lọc cấp độ HSK hoặc bấm <strong>+ Thêm video YouTube</strong> để thêm video yêu thích.</p>
        <button id="vid-reset-cat" class="btn btn-primary mt-2">Xem tất cả video</button>
      </div>
    ` : `
      <div class="split-layout">
        <div class="card" style="padding:14px">
          <div class="row-between mb-2">
            <strong style="font-size:0.88rem">Thư viện Video (${list.length})</strong>
            <span class="badge badge-green">${(state.videosDone || []).length} đã xem</span>
          </div>
          <div id="vid-sidebar-list" class="list-scroll" style="max-height:600px">
            ${list.map(v => {
              const done = (state.videosDone || []).includes(v.id);
              return `
                <button type="button" class="list-item video-thumb-item ${v.id === curr.id ? 'active' : ''}" data-vid="${escapeHtml(v.id)}">
                  <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg" alt="" loading="lazy" class="video-mini-thumb" />
                  <div style="flex:1;min-width:0;text-align:left">
                    <div class="row" style="gap:4px">
                      <span class="badge" style="font-size:0.65rem">HSK ${v.hsk}</span>
                      ${v._custom ? '<span class="badge badge-gold" style="font-size:0.65rem">Tự thêm</span>' : ''}
                      <span class="vid-done-mark" style="font-size:0.75rem">${done ? '✅' : ''}</span>
                    </div>
                    <div style="font-size:0.8rem;font-weight:700;line-height:1.3;margin-top:3px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${escapeHtml(v.title)}</div>
                    <div class="muted" style="font-size:0.7rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(v.channel || 'YouTube')}</div>
                  </div>
                </button>
              `;
            }).join('')}
          </div>
          <div class="mt-3 pt-2" style="border-top:1px solid var(--border)">
            <div class="muted" style="font-size:0.72rem;font-weight:700;margin-bottom:6px">🔍 Khám phá thêm kênh tiếng Trung gốc trên YouTube:</div>
            <div class="row" style="gap:5px;flex-wrap:wrap">
              ${[
                ['小猪佩奇中文', '小猪佩奇 中文官方'],
                ['大耳朵图图', '大耳朵图图 官方'],
                ['熊出没', '熊出没 官方中文'],
                ['Little Fox', 'Little Fox Chinese'],
                ['Mandarin Click', 'Mandarin Click slow chinese'],
                ['电影解说', '一口气看完 电影解说 中文']
              ].map(([lbl, q]) => `<a class="chip-btn" style="font-size:0.72rem;text-decoration:none" href="https://www.youtube.com/results?search_query=${encodeURIComponent(q)}" target="_blank" rel="noopener">${lbl} ↗</a>`).join('')}
            </div>
          </div>
        </div>

        <div id="vid-detail-card" class="card"></div>
      </div>
    `}
  `;

  el.querySelectorAll('[data-vcat]').forEach(b => b.onclick = () => { videoCatFilter = b.dataset.vcat; videoListScrollTop = 0; renderVideos(); });
  el.querySelector('#vid-toggle-add')?.addEventListener('click', () => { videoShowAddForm = !videoShowAddForm; renderVideos(); });
  el.querySelector('#vid-close-add')?.addEventListener('click', () => { videoShowAddForm = false; renderVideos(); });
  el.querySelector('#vid-reset-cat')?.addEventListener('click', () => { videoCatFilter = 'all'; state.hskFilter = 'all'; renderVideos(); });

  el.querySelector('#vid-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ytId = extractYoutubeId(el.querySelector('#va-url').value);
    if (!ytId) return showToast('Link YouTube không hợp lệ! Hãy dán link youtube.com/watch?v=... hoặc youtu.be/...');
    const title = el.querySelector('#va-title').value.trim();
    const category = el.querySelector('#va-cat').value;
    const hsk = parseInt(el.querySelector('#va-hsk').value, 10) || 1;
    const rawLines = el.querySelector('#va-lines').value.split('\n').map(s => s.trim()).filter(Boolean);
    const parsedLines = rawLines.map((zh, i) => ({
      start: i * 10, end: (i + 1) * 10, zh, py: '', vi: 'Di chuột lên từng chữ Hán để tra nghĩa Việt-Anh', zhMean: ''
    }));
    const newVid = {
      id: 'cvid_' + Date.now(),
      youtubeId: ytId,
      title,
      channel: 'Video tự thêm',
      category,
      hsk,
      summaryVi: 'Video YouTube tiếng Trung do bạn thêm vào thư viện cá nhân.',
      summaryZh: '',
      keyVocab: [],
      lines: parsedLines,
      quiz: []
    };
    if (!Array.isArray(state.customVideos)) state.customVideos = [];
    state.customVideos.unshift(newVid);
    activeVideoId = newVid.id;
    videoShowAddForm = false;
    videoCatFilter = 'all';
    saveState();
    showToast('✅ Đã thêm video YouTube vào thư viện!');
    renderVideos();
  });

  const sb = el.querySelector('#vid-sidebar-list');
  if (sb) {
    sb.scrollTop = videoListScrollTop;
    sb.addEventListener('scroll', () => { videoListScrollTop = sb.scrollTop; }, { passive: true });
    sb.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vid]');
      if (!btn) return;
      activeVideoId = btn.dataset.vid;
      renderVideoDetail(list);
    });
  }

  if (curr) renderVideoDetail(list);
}
