/* ==================== VIDEO IMMERSION STUDIO (4 STUDY MODES · REAL-TIME SUBTITLES · SRT/VTT) ==================== */
let activeVideoId = 'vid13';
let videoCatFilter = 'all';   // all | cartoon | story | vlog | movie_recap | fav | custom
let videoSearchQuery = '';
let videoStudyTab = 'watch';  // watch | shadow | dictation | study
let videoShowHanzi = true;
let videoShowPinyin = true;
let videoShowVi = true;
let videoShowZhMean = true;
let videoSpeed = 1;
let videoAutoScroll = true;
let videoPauseAfterLine = false;
let videoFocusMode = false;
let videoSyncOffset = 0;
let videoLoopLineIdx = -1;
let videoActiveLineIdx = -1;
let videoIsPlaying = false;
let videoListScrollTop = 0;
let videoTranscriptQuery = '';
let videoQuizAnswers = {};    // videoId -> { qIdx: optIdx }
let videoShowAddForm = false;
let videoShowSrtBox = false;
let _lastAutoPausedLine = -1;

// Shadowing & Dictation per-line indices
let videoShadowIdx = 0;
let _vidShadowRec = null;
let _vidShadowChunks = [];
let _vidShadowRecording = false;
let _vidShadowUrl = null;
let videoDictIdx = 0;
let videoDictSubMode = 'cloze'; // cloze (Easy) | type (Advanced)
let videoDictSolved = {};       // "vid_idx" -> true

let _ytPlayer = null;
let _ytApiLoading = false;
let _ytReadyCbs = [];
let _videoSyncTimer = null;
let _ytFallbackTimer = null;
let _activeLinesRef = [];
let _videoKeyHandlerBound = false;

function stopVideoSync() {
  if (_videoSyncTimer) { clearInterval(_videoSyncTimer); _videoSyncTimer = null; }
  if (_ytFallbackTimer) { clearTimeout(_ytFallbackTimer); _ytFallbackTimer = null; }
  videoIsPlaying = false;
  try {
    if (_ytPlayer && typeof _ytPlayer.pauseVideo === 'function') _ytPlayer.pauseVideo();
  } catch (e) {}
}
window.stopVideoSync = stopVideoSync;

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function normVideoPinyin(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fff]/g, '').trim();
}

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

function parseTimecodeToSec(tc) {
  const clean = String(tc || '').trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function parseSrtOrVtt(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) return [];
  const blocks = text.split(/\n{2,}/);
  const out = [];
  const tcRe = /(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/;

  for (const blk of blocks) {
    const rows = blk.split('\n').map(r => r.trim()).filter(Boolean);
    const tcIdx = rows.findIndex(r => tcRe.test(r));
    if (tcIdx !== -1) {
      const m = rows[tcIdx].match(tcRe);
      const start = parseTimecodeToSec(m[1]);
      const end = Math.max(start + 1, parseTimecodeToSec(m[2]));
      const body = rows.slice(tcIdx + 1).map(r => r.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
      if (!body.length) continue;
      out.push({
        start: Math.round(start * 10) / 10,
        end: Math.round(end * 10) / 10,
        zh: body[0],
        py: body[1] && /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(body[1]) ? body[1] : '',
        vi: body[2] || (body[1] && !/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(body[1]) ? body[1] : ''),
        zhMean: body[3] || ''
      });
    }
  }
  if (out.length) return out;

  const simpleRe = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.+)$/;
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(simpleRe);
    if (!m) continue;
    const start = parseTimecodeToSec(m[1]);
    const parts = m[2].split('|').map(p => p.trim());
    out.push({ start, end: start + 6, zh: parts[0] || '', py: parts[1] || '', vi: parts[2] || '', zhMean: parts[3] || '' });
  }
  for (let i = 0; i < out.length - 1; i++) {
    if (out[i + 1].start > out[i].start) out[i].end = out[i + 1].start;
  }
  return out;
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
  else if (videoCatFilter === 'fav') list = list.filter(v => (state.favoriteVideos || []).includes(v.id));
  else if (videoCatFilter !== 'all') list = list.filter(v => v.category === videoCatFilter);
  if (videoSearchQuery.trim()) {
    const q = videoSearchQuery.trim().toLowerCase();
    list = list.filter(v =>
      (v.title || '').toLowerCase().includes(q) ||
      (v.channel || '').toLowerCase().includes(q) ||
      (v.summaryVi || '').toLowerCase().includes(q) ||
      (v.summaryZh || '').toLowerCase().includes(q)
    );
  }
  return list;
}

function getEffectiveLines(video) {
  const customSubs = (state.customSubtitles && state.customSubtitles[video.id]) || null;
  return (Array.isArray(customSubs) && customSubs.length) ? customSubs : (video.lines || []);
}

function bindVideoKeyboardShortcuts() {
  if (_videoKeyHandlerBound) return;
  _videoKeyHandlerBound = true;
  document.addEventListener('keydown', (e) => {
    if (window._activeView !== 'videos') return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const lines = _activeLinesRef || [];
    if (e.code === 'Space') {
      e.preventDefault();
      try {
        if (_ytPlayer) {
          if (videoIsPlaying) _ytPlayer.pauseVideo();
          else _ytPlayer.playVideo();
        }
      } catch (err) {}
    } else if (e.key === '[' && lines.length) {
      seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0);
    } else if (e.key === ']' && lines.length) {
      seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0);
    } else if ((e.key === 'r' || e.key === 'R') && lines.length) {
      const idx = videoActiveLineIdx >= 0 ? videoActiveLineIdx : 0;
      seekVideoTo(lines[idx].start || 0);
    }
  });
}

function updateLiveCaptionDock(curTime, totalDur) {
  const dock = document.getElementById('vid-live-caption');
  if (!dock) return;
  const lines = _activeLinesRef || [];
  const adjTime = Math.max(0, (curTime || 0) + (videoSyncOffset || 0));

  let idx = lines.findIndex(l => adjTime >= l.start && adjTime < (l.end || l.start + 10));
  if (idx === -1 && lines.length && adjTime < lines[0].start) idx = -1;

  const clockEl = document.getElementById('vid-live-clock');
  if (clockEl) clockEl.textContent = `${formatClock(curTime)} / ${formatClock(totalDur || (lines.length ? lines[lines.length - 1].end : 0))}`;

  const statusEl = document.getElementById('vid-live-status');
  if (statusEl) {
    statusEl.innerHTML = videoIsPlaying
      ? '<span class="live-dot"></span> ĐANG CHẠY ĐỒNG BỘ'
      : '⏸ Tạm dừng · Space để phát / dừng';
  }

  const progEl = document.getElementById('vid-live-prog');
  if (progEl) {
    if (idx >= 0 && lines[idx]) {
      const ln = lines[idx];
      const dur = Math.max(0.5, (ln.end || ln.start + 8) - ln.start);
      const pct = Math.min(100, Math.max(0, Math.round(((adjTime - ln.start) / dur) * 100)));
      progEl.style.width = `${pct}%`;
    } else progEl.style.width = '0%';
  }

  // Corodomo-style "Pause After Each Line"
  if (videoPauseAfterLine && videoIsPlaying && videoActiveLineIdx >= 0 && lines[videoActiveLineIdx]) {
    const curEnd = lines[videoActiveLineIdx].end || (lines[videoActiveLineIdx].start + 10);
    if (adjTime >= curEnd - 0.15 && _lastAutoPausedLine !== videoActiveLineIdx) {
      _lastAutoPausedLine = videoActiveLineIdx;
      try { if (_ytPlayer) _ytPlayer.pauseVideo(); } catch (e) {}
      showToast('⏸ Đã dừng cuối câu để bạn nhại lại — bấm Space để tiếp tục!');
    }
  }

  if (idx !== videoActiveLineIdx) {
    videoActiveLineIdx = idx;
    if (idx !== _lastAutoPausedLine) _lastAutoPausedLine = -1;
    renderLiveCaptionContent();

    const trBox = document.getElementById('vid-transcript');
    if (trBox) {
      const rows = trBox.querySelectorAll('.sub-line');
      rows.forEach((row) => {
        const ri = parseInt(row.dataset.lidx, 10);
        row.classList.toggle('active', ri === idx);
      });
      if (videoAutoScroll && idx >= 0) {
        const target = trBox.querySelector(`.sub-line[data-lidx="${idx}"]`);
        if (target) {
          const desired = Math.max(0, (target.offsetTop - trBox.offsetTop) - Math.floor(trBox.clientHeight / 3));
          if (Math.abs(desired - trBox.scrollTop) > 12) trBox.scrollTo({ top: desired, behavior: 'smooth' });
        }
      }
    }
  }
}

function renderLiveCaptionContent() {
  const body = document.getElementById('vid-live-body');
  if (!body) return;
  const lines = _activeLinesRef || [];
  if (!lines.length) {
    body.innerHTML = `<div class="muted" style="text-align:center;padding:8px">Chưa có phụ đề theo mốc thời gian. Bấm <strong>📄 Nạp .SRT / .VTT</strong> để phụ đề chạy theo lời thoại!</div>`;
    return;
  }
  const ln = videoActiveLineIdx >= 0 ? lines[videoActiveLineIdx] : lines[0];
  const nextLn = videoActiveLineIdx >= 0 ? lines[videoActiveLineIdx + 1] : lines[1];
  const waiting = videoActiveLineIdx === -1;

  body.innerHTML = `
    ${waiting ? `<div class="muted" style="font-size:0.72rem;margin-bottom:4px;text-align:center">▶ Câu mở đầu (${formatClock(ln.start)}) · Di chuột/chạm bất kỳ chữ Hán nào để tra từ &amp; tự dừng:</div>` : ''}
    ${videoShowHanzi ? `<div class="font-hanzi live-cap-zh" data-pause-on-click="1">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(ln.zh, ln.py || '') : escapeHtml(ln.zh)}</div>` : ''}
    ${videoShowPinyin && ln.py ? `<div class="live-cap-py">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(ln.py) : escapeHtml(ln.py)}</div>` : ''}
    ${videoShowVi && ln.vi ? `<div class="live-cap-vi">🇻🇳 ${escapeHtml(ln.vi)}</div>` : ''}
    ${videoShowZhMean && ln.zhMean ? `<div class="live-cap-zhmean font-hanzi">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
    ${nextLn ? `<div class="live-cap-next font-hanzi">⏭ Tiếp theo (${formatClock(nextLn.start)}): ${escapeHtml(nextLn.zh)}</div>` : ''}
  `;
  // Auto-pause video when user clicks a Chinese word in the live subtitle bar to look it up
  body.querySelector('[data-pause-on-click]')?.addEventListener('click', () => {
    try { if (_ytPlayer && videoIsPlaying) _ytPlayer.pauseVideo(); } catch (e) {}
  });
}

function mountYoutubePlayer(youtubeId, lines) {
  stopVideoSync();
  _activeLinesRef = lines || [];
  videoActiveLineIdx = -1;
  _lastAutoPausedLine = -1;
  const host = document.getElementById('yt-player-host');
  if (!host) return;
  try { if (_ytPlayer && typeof _ytPlayer.destroy === 'function') _ytPlayer.destroy(); } catch (e) {}
  _ytPlayer = null;
  host.innerHTML = `<div id="yt-player-inner"></div>`;

  _ytFallbackTimer = setTimeout(() => {
    if (_ytPlayer || !document.getElementById('yt-player-inner')) return;
    const originParam = (location.protocol === 'http:' || location.protocol === 'https:')
      ? `&origin=${encodeURIComponent(location.origin)}` : '';
    host.innerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(youtubeId)}?enablejsapi=1&rel=0&modestbranding=1&hl=zh-CN&cc_load_policy=1&cc_lang_pref=zh-Hans${originParam}"
      title="Chinese Immersion Video"
      referrerpolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      allowfullscreen></iframe>`;
  }, 3500);

  ensureYtApi(() => {
    const inner = document.getElementById('yt-player-inner');
    if (!inner || window._activeView !== 'videos') return;
    if (_ytFallbackTimer) { clearTimeout(_ytFallbackTimer); _ytFallbackTimer = null; }
    try {
      const playerVars = {
        enablejsapi: 1, rel: 0, modestbranding: 1,
        hl: 'zh-CN', cc_load_policy: 1, cc_lang_pref: 'zh-Hans', playsinline: 1
      };
      if (location.protocol === 'http:' || location.protocol === 'https:') playerVars.origin = location.origin;
      _ytPlayer = new window.YT.Player('yt-player-inner', {
        videoId: youtubeId, width: '100%', height: '100%', playerVars,
        events: {
          onReady: (ev) => {
            try {
              const ifr = ev.target.getIframe();
              if (ifr) ifr.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
              ev.target.setPlaybackRate(videoSpeed || 1);
            } catch (e) {}
            startRealtimeSyncLoop();
          },
          onStateChange: (ev) => {
            videoIsPlaying = ev.data === window.YT.PlayerState.PLAYING;
            const playBtn = document.getElementById('vid-live-play');
            if (playBtn) playBtn.textContent = videoIsPlaying ? '⏸' : '▶';
            try { updateLiveCaptionDock(ev.target.getCurrentTime(), ev.target.getDuration()); } catch (e) {}
          }
        }
      });
    } catch (e) {}
  });
}

function startRealtimeSyncLoop() {
  if (_videoSyncTimer) clearInterval(_videoSyncTimer);
  _videoSyncTimer = setInterval(() => {
    if (window._activeView !== 'videos' || !_ytPlayer || typeof _ytPlayer.getCurrentTime !== 'function') return;
    let cur = 0, dur = 0;
    try { cur = _ytPlayer.getCurrentTime() || 0; dur = _ytPlayer.getDuration() || 0; } catch (e) { return; }

    if (videoLoopLineIdx >= 0 && _activeLinesRef[videoLoopLineIdx]) {
      const ln = _activeLinesRef[videoLoopLineIdx];
      const endT = (ln.end || ln.start + 10) - (videoSyncOffset || 0);
      const startT = Math.max(0, ln.start - (videoSyncOffset || 0));
      if (cur >= endT || cur < Math.max(0, startT - 0.6)) {
        try { _ytPlayer.seekTo(startT, true); } catch (e) {}
      }
    }
    updateLiveCaptionDock(cur, dur);
  }, 120);
}

function seekVideoTo(sec) {
  const target = Math.max(0, (sec || 0) - (videoSyncOffset || 0));
  _lastAutoPausedLine = -1;
  try {
    if (_ytPlayer && typeof _ytPlayer.seekTo === 'function') {
      _ytPlayer.seekTo(target, true);
      if (typeof _ytPlayer.playVideo === 'function') _ytPlayer.playVideo();
      return;
    }
  } catch (e) {}
  showToast('Đang kết nối trình phát YouTube — hãy bấm Play trên video trước.');
}

async function toggleVideoShadowMic(onUpdate) {
  if (_vidShadowRecording && _vidShadowRec) {
    try { _vidShadowRec.stop(); } catch (e) {}
    _vidShadowRecording = false;
    onUpdate();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Trình duyệt chưa hỗ trợ ghi âm micro (cần HTTPS hoặc Chrome/Edge mới).');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    _vidShadowChunks = [];
    _vidShadowRec = new MediaRecorder(stream);
    _vidShadowRec.ondataavailable = (e) => { if (e.data.size > 0) _vidShadowChunks.push(e.data); };
    _vidShadowRec.onstop = () => {
      stream.getTracks().forEach(tr => tr.stop());
      if (_vidShadowUrl) URL.revokeObjectURL(_vidShadowUrl);
      const blob = new Blob(_vidShadowChunks, { type: _vidShadowRec.mimeType || 'audio/webm' });
      _vidShadowUrl = URL.createObjectURL(blob);
      _vidShadowRecording = false;
      recordStudyActivity(1); addXp(8);
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      saveState();
      onUpdate();
    };
    _vidShadowRec.start();
    _vidShadowRecording = true;
    onUpdate();
  } catch (err) {
    showToast('Không truy cập được micro — hãy cấp quyền micro trên trình duyệt.');
  }
}

/* Pick a clean Cloze target word from a line + distractors from video keyVocab or global HSK vocab */
function buildClozeForLine(video, ln) {
  const kv = (video.keyVocab || []).find(w => ln.zh.includes(w.hanzi));
  let target = kv ? kv.hanzi : '';
  if (!target) {
    const cands = (ln.zh.match(/[\u4e00-\u9fff]{2}/g) || []);
    target = cands[Math.floor(cands.length / 2)] || ln.zh.slice(0, 2);
  }
  const masked = ln.zh.replace(target, ' ( _____ ) ');
  const pool = [...(video.keyVocab || []).map(w => w.hanzi), ...(window.DATA.vocab || []).filter(v => v.hsk <= video.hsk && v.hanzi.length === target.length).slice(0, 30).map(v => v.hanzi)]
    .filter(w => w && w !== target);
  const uniq = [...new Set(pool)];
  const dist = uniq.sort(() => 0.5 - Math.random()).slice(0, 3);
  const options = [target, ...dist].sort(() => 0.5 - Math.random());
  return { target, masked, options, ans: options.indexOf(target) };
}

function renderVideoStudyPanel(curr, lines) {
  const panel = document.getElementById('vid-study-panel');
  if (!panel) return;
  const isWatched = (state.videosDone || []).includes(curr.id);

  if (videoStudyTab === 'watch') {
    const q = videoTranscriptQuery.trim().toLowerCase();
    const shownLines = lines.map((ln, idx) => ({ ln, idx })).filter(({ ln }) =>
      !q || (ln.zh || '').toLowerCase().includes(q) || (ln.py || '').toLowerCase().includes(q) || (ln.vi || '').toLowerCase().includes(q)
    );

    panel.innerHTML = `
      <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
        <input id="vid-tr-search" class="input" style="max-width:260px;padding:7px 11px;font-size:0.82rem" placeholder="🔍 Tìm trong lời thoại..." value="${escapeHtml(videoTranscriptQuery)}" />
        <div class="row" style="gap:6px">
          <button id="vid-mark-done" class="btn btn-sm ${isWatched ? 'btn-accent' : 'btn-primary'}">${isWatched ? '✅ Đã học xong' : '✓ Đánh dấu đã xem (+20 XP)'}</button>
        </div>
      </div>
      <div id="vid-transcript" class="stack vid-transcript-scroll" style="gap:8px">
        ${shownLines.length ? shownLines.map(({ ln, idx }) => `
          <div class="sub-line ${idx === videoActiveLineIdx ? 'active' : ''}" data-lidx="${idx}">
            <div class="row-between" style="gap:8px;align-items:flex-start">
              <div class="sub-line-body" data-seek="${ln.start || 0}" style="flex:1;min-width:0;cursor:pointer">
                <div class="row" style="gap:6px;margin-bottom:3px">
                  <span class="badge" style="font-size:0.68rem">${formatClock(ln.start)}</span>
                  ${videoLoopLineIdx === idx ? '<span class="badge badge-gold">🔁 Đang lặp</span>' : ''}
                </div>
                ${videoShowHanzi ? `<div class="font-hanzi" style="font-size:calc(1.08rem * var(--hanzi-scale));font-weight:700;line-height:1.5">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(ln.zh, ln.py || '') : escapeHtml(ln.zh)}</div>` : ''}
                ${videoShowPinyin && ln.py ? `<div style="color:var(--primary);font-size:0.82rem;font-weight:600;margin-top:2px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(ln.py) : escapeHtml(ln.py)}</div>` : ''}
                ${videoShowVi && ln.vi ? `<div style="font-size:0.82rem;color:var(--text-2);margin-top:2px">🇻🇳 ${escapeHtml(ln.vi)}</div>` : ''}
                ${videoShowZhMean && ln.zhMean ? `<div class="sub-zh-mean font-hanzi">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
              </div>
              <div class="row" style="gap:4px;flex-shrink:0">
                <button type="button" class="icon-btn-sm vid-line-speak" data-speak="${escapeHtml(ln.zh)}" title="Nghe đọc chậm">🔊</button>
                <button type="button" class="icon-btn-sm vid-line-loop ${videoLoopLineIdx === idx ? 'chip-active' : ''}" data-lidx="${idx}" title="Lặp đoạn này">🔁</button>
              </div>
            </div>
          </div>
        `).join('') : `<div class="muted" style="padding:14px;border-radius:10px;background:var(--surface-2)">Không có dòng phụ đề nào khớp.</div>`}
      </div>
    `;
    panel.querySelector('#vid-tr-search')?.addEventListener('input', (e) => {
      videoTranscriptQuery = e.target.value;
      renderVideoStudyPanel(curr, lines);
    });
    panel.querySelectorAll('.sub-line-body').forEach(b => b.onclick = () => seekVideoTo(parseFloat(b.dataset.seek) || 0));
    panel.querySelectorAll('.vid-line-speak').forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget });
    });
    panel.querySelectorAll('.vid-line-loop').forEach(b => b.onclick = (e) => {
      e.stopPropagation();
      const idx = parseInt(b.dataset.lidx, 10);
      videoLoopLineIdx = videoLoopLineIdx === idx ? -1 : idx;
      document.getElementById('vid-live-loop')?.classList.toggle('chip-active', videoLoopLineIdx >= 0);
      if (videoLoopLineIdx >= 0 && lines[videoLoopLineIdx]) {
        seekVideoTo(lines[videoLoopLineIdx].start || 0);
        showToast('🔁 Đang lặp lại câu đã chọn');
      } else showToast('Đã tắt lặp câu');
      renderVideoStudyPanel(curr, lines);
    });
    panel.querySelector('#vid-mark-done')?.addEventListener('click', () => {
      if (!Array.isArray(state.videosDone)) state.videosDone = [];
      if (!state.videosDone.includes(curr.id)) {
        state.videosDone.push(curr.id);
        addXp(20); recordStudyActivity(2);
        if (window.Engagement) window.Engagement.trackQuest('listen', 1);
        playFxTone(true); saveState();
        showToast('🎉 Đã hoàn thành video! +20 XP');
        const ck = document.querySelector(`#vid-sidebar-list [data-vid="${curr.id}"] .vid-done-mark`);
        if (ck) ck.textContent = '✅';
        renderVideoStudyPanel(curr, lines);
      }
    });
  } else if (videoStudyTab === 'shadow') {
    if (!lines.length) {
      panel.innerHTML = `<div class="muted" style="padding:16px">Chưa có phụ đề cho chế độ Shadowing.</div>`;
      return;
    }
    videoShadowIdx = Math.max(0, Math.min(lines.length - 1, videoShadowIdx));
    const ln = lines[videoShadowIdx];
    panel.innerHTML = `
      <div style="padding:16px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
        <div class="row-between mb-2">
          <span class="badge badge-red">🎤 Luyện nói Shadowing · Câu ${videoShadowIdx + 1} / ${lines.length}</span>
          <span class="muted" style="font-size:0.75rem">Mốc ${formatClock(ln.start)} → ${formatClock(ln.end || ln.start + 10)}</span>
        </div>
        <div style="text-align:center;padding:14px 8px">
          <div class="font-hanzi" style="font-size:calc(1.38rem * var(--hanzi-scale));font-weight:800;line-height:1.55">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(ln.zh, ln.py || '') : escapeHtml(ln.zh)}</div>
          ${ln.py ? `<div style="color:var(--primary);font-size:0.92rem;font-weight:600;margin-top:4px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(ln.py) : escapeHtml(ln.py)}</div>` : ''}
          ${ln.vi ? `<div class="muted" style="margin-top:4px">🇻🇳 ${escapeHtml(ln.vi)}</div>` : ''}
          ${ln.zhMean ? `<div class="sub-zh-mean font-hanzi mt-2">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
        </div>
        <div class="row" style="justify-content:center;gap:8px;flex-wrap:wrap;margin-top:8px">
          <button id="vsh-play-vid" class="btn btn-sm btn-primary">▶ Nghe trong video</button>
          <button id="vsh-speak-slow" class="btn btn-sm btn-ghost">🔊 Nghe mẫu chậm (0.85x)</button>
          <button id="vsh-rec-btn" class="btn btn-sm ${_vidShadowRecording ? 'btn-danger' : 'btn-accent'}">${_vidShadowRecording ? '⏹ Dừng ghi âm' : '🎙️ Ghi âm nhại giọng (+8 XP)'}</button>
        </div>
        ${_vidShadowUrl ? `<div class="mt-3" style="text-align:center"><audio controls src="${_vidShadowUrl}" style="height:34px;max-width:320px"></audio></div>` : ''}
        <div class="row-between mt-3 pt-2" style="border-top:1px solid var(--border)">
          <button id="vsh-prev" class="btn btn-sm btn-ghost" ${videoShadowIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
          <button id="vsh-next" class="btn btn-sm btn-primary" ${videoShadowIdx >= lines.length - 1 ? 'disabled' : ''}>Câu tiếp theo →</button>
        </div>
      </div>
    `;
    panel.querySelector('#vsh-play-vid').onclick = () => {
      videoLoopLineIdx = videoShadowIdx;
      seekVideoTo(ln.start || 0);
    };
    panel.querySelector('#vsh-speak-slow').onclick = (e) => window.AudioEngine.speak(ln.zh, { rate: 0.85, btn: e.currentTarget });
    panel.querySelector('#vsh-rec-btn').onclick = () => toggleVideoShadowMic(() => renderVideoStudyPanel(curr, lines));
    panel.querySelector('#vsh-prev').onclick = () => { videoShadowIdx--; renderVideoStudyPanel(curr, lines); };
    panel.querySelector('#vsh-next').onclick = () => { videoShadowIdx++; renderVideoStudyPanel(curr, lines); };
  } else if (videoStudyTab === 'dictation') {
    if (!lines.length) {
      panel.innerHTML = `<div class="muted" style="padding:16px">Chưa có phụ đề cho chế độ Chép chính tả.</div>`;
      return;
    }
    videoDictIdx = Math.max(0, Math.min(lines.length - 1, videoDictIdx));
    const ln = lines[videoDictIdx];
    const cloze = buildClozeForLine(curr, ln);
    const solvedKey = `${curr.id}_${videoDictIdx}`;
    const isSolved = !!videoDictSolved[solvedKey];

    panel.innerHTML = `
      <div style="padding:16px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
        <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
          <span class="badge badge-gold">🎧 Chép chính tả &amp; Cloze · Câu ${videoDictIdx + 1} / ${lines.length}</span>
          <div class="subtabs">
            <button class="subtab ${videoDictSubMode === 'cloze' ? 'active' : ''}" data-dsub="cloze">Điền khuyết (Dễ)</button>
            <button class="subtab ${videoDictSubMode === 'type' ? 'active' : ''}" data-dsub="type">Gõ Pinyin / Hán tự</button>
          </div>
        </div>

        <div class="row mb-3" style="justify-content:center;gap:8px">
          <button id="vd-play-vid" class="btn btn-sm btn-primary">▶ Nghe đoạn video</button>
          <button id="vd-speak-slow" class="btn btn-sm btn-ghost">🔊 Đọc chậm 0.8x</button>
          <button id="vd-hint-btn" class="btn btn-sm btn-ghost">💡 Hiện nghĩa Việt</button>
        </div>
        <div id="vd-hint-box" class="muted hidden mb-2" style="text-align:center;font-size:0.84rem">🇻🇳 ${escapeHtml(ln.vi || '')}</div>

        ${videoDictSubMode === 'cloze' ? `
          <div class="font-hanzi" style="font-size:1.25rem;font-weight:700;text-align:center;padding:12px;border-radius:12px;background:var(--surface);border:1px solid var(--border);margin-bottom:12px">
            ${escapeHtml(cloze.masked)}
          </div>
          <div class="grid grid-2" style="gap:8px">
            ${cloze.options.map((opt, oi) => `<button type="button" class="opt-btn font-hanzi vd-cloze-opt" data-oi="${oi}" style="font-size:1.1rem">${escapeHtml(opt)}</button>`).join('')}
          </div>
        ` : `
          <div class="row" style="gap:8px">
            <input id="vd-type-inp" class="input" style="flex:1" placeholder="Nghe rồi gõ Pinyin không dấu hoặc Chữ Hán..." />
            <button id="vd-type-check" class="btn btn-accent">Kiểm tra</button>
          </div>
        `}
        <div id="vd-fb" class="feedback-box ${isSolved ? 'ok' : 'hidden'} mt-2">${isSolved ? `✓ Đã hoàn thành: ${escapeHtml(ln.zh)} (${escapeHtml(ln.py)})` : ''}</div>

        <div class="row-between mt-3 pt-2" style="border-top:1px solid var(--border)">
          <button id="vd-prev" class="btn btn-sm btn-ghost" ${videoDictIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
          <button id="vd-next" class="btn btn-sm btn-primary" ${videoDictIdx >= lines.length - 1 ? 'disabled' : ''}>Câu tiếp theo →</button>
        </div>
      </div>
    `;
    panel.querySelectorAll('[data-dsub]').forEach(b => b.onclick = () => { videoDictSubMode = b.dataset.dsub; renderVideoStudyPanel(curr, lines); });
    panel.querySelector('#vd-play-vid').onclick = () => seekVideoTo(ln.start || 0);
    panel.querySelector('#vd-speak-slow').onclick = (e) => window.AudioEngine.speak(ln.zh, { rate: 0.8, btn: e.currentTarget });
    panel.querySelector('#vd-hint-btn').onclick = () => panel.querySelector('#vd-hint-box')?.classList.toggle('hidden');

    panel.querySelectorAll('.vd-cloze-opt').forEach(b => b.onclick = () => {
      const oi = parseInt(b.dataset.oi, 10);
      const ok = oi === cloze.ans;
      playFxTone(ok);
      panel.querySelectorAll('.vd-cloze-opt').forEach((ob, idx) => {
        ob.disabled = true;
        if (idx === cloze.ans) ob.classList.add('correct');
        else if (idx === oi && !ok) ob.classList.add('wrong');
      });
      const fb = panel.querySelector('#vd-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
      fb.textContent = `${ok ? '✓ Chính xác (+10 XP)! ' : '✕ Chưa đúng. '}Câu đầy đủ: ${ln.zh} (${ln.py}) — ${ln.vi}`;
      if (ok && !videoDictSolved[solvedKey]) {
        videoDictSolved[solvedKey] = true;
        addXp(10); recordStudyActivity(1); saveState();
      }
    });
    panel.querySelector('#vd-type-check')?.addEventListener('click', () => {
      const val = normVideoPinyin(panel.querySelector('#vd-type-inp').value);
      if (!val) return;
      const targetPy = normVideoPinyin(ln.py);
      const targetZh = normVideoPinyin(ln.zh);
      const ok = val === targetPy || val === targetZh || (targetPy && targetPy.includes(val) && val.length >= Math.floor(targetPy.length * 0.75));
      playFxTone(ok);
      const fb = panel.querySelector('#vd-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
      fb.textContent = `${ok ? '✓ Chuẩn xác (+10 XP)! ' : 'Gần đúng rồi! '}Đáp án: ${ln.zh} (${ln.py}) — ${ln.vi}`;
      if (ok && !videoDictSolved[solvedKey]) {
        videoDictSolved[solvedKey] = true;
        addXp(10); recordStudyActivity(1); saveState();
      }
    });
    panel.querySelector('#vd-prev').onclick = () => { videoDictIdx--; renderVideoStudyPanel(curr, lines); };
    panel.querySelector('#vd-next').onclick = () => { videoDictIdx++; renderVideoStudyPanel(curr, lines); };
  } else {
    /* ---- STUDY GUIDE: SUMMARY, GRAMMAR SPOTLIGHT, KEY VOCAB, PERSONAL NOTES & MINI QUIZ ---- */
    const keyVocab = curr.keyVocab || [];
    const quiz = curr.quiz || [];
    const qAnsMap = videoQuizAnswers[curr.id] || {};
    const grammarList = (curr.grammar && curr.grammar.length)
      ? curr.grammar
      : lines.slice(0, 3).filter(l => l.zhMean).map(l => ({ pattern: l.zh.slice(0, 18) + (l.zh.length > 18 ? '…' : ''), meaning: l.zhMean, example: l.zh }));
    const savedNote = (state.videoNotes && state.videoNotes[curr.id]) || '';

    panel.innerHTML = `
      <div class="stack" style="gap:14px">
        ${curr.summaryVi || curr.summaryZh ? `
          <div style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);font-size:0.84rem">
            ${curr.summaryVi ? `<div><strong>🇻🇳 Tóm tắt nội dung:</strong> <span class="muted">${escapeHtml(curr.summaryVi)}</span></div>` : ''}
            ${curr.summaryZh ? `<div class="font-hanzi mt-1"><strong>🇨🇳 内容简介：</strong><span class="muted">${escapeHtml(curr.summaryZh)}</span></div>` : ''}
          </div>` : ''}

        ${grammarList.length ? `
          <div>
            <h3 style="margin:0 0 8px;font-size:0.95rem">📐 Điểm ngữ pháp trọng tâm</h3>
            <div class="stack" style="gap:8px">
              ${grammarList.map(g => `
                <div style="padding:10px 13px;border-radius:12px;background:var(--surface-2);border-left:3px solid var(--primary)">
                  <div class="font-hanzi" style="font-weight:700;font-size:0.92rem;color:var(--primary)">${escapeHtml(g.pattern)}</div>
                  <div class="muted" style="font-size:0.8rem;margin-top:2px">${escapeHtml(g.meaning)}</div>
                  ${g.example ? `<div class="font-hanzi" style="font-size:0.84rem;margin-top:4px">Ví dụ: <strong>${escapeHtml(g.example)}</strong></div>` : ''}
                </div>
              `).join('')}
            </div>
          </div>` : ''}

        ${keyVocab.length ? `
          <div>
            <div class="row-between mb-2" style="flex-wrap:wrap;gap:6px">
              <h3 style="margin:0;font-size:0.95rem">⭐ Từ vựng trọng tâm (${keyVocab.length} từ)</h3>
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

        <div>
          <div class="row-between mb-1">
            <h3 style="margin:0;font-size:0.95rem">📝 Ghi chú cá nhân của bạn</h3>
            <button id="vid-save-note" class="btn btn-sm btn-primary">💾 Lưu ghi chú</button>
          </div>
          <textarea id="vid-note-area" class="input" rows="3" placeholder="Ghi lại từ mới, cấu trúc hay hoặc câu thoại tâm đắc trong video này...">${escapeHtml(savedNote)}</textarea>
        </div>

        ${quiz.length ? `
          <div>
            <h3 style="margin:0 0 8px;font-size:0.95rem">🎯 Kiểm tra nhanh sau khi xem (+25 XP)</h3>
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
      </div>
    `;

    panel.querySelectorAll('.vid-v-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget }));
    const saveWordToCustom = (hz, py, vi) => {
      if (!Array.isArray(state.customVocab)) state.customVocab = [];
      if (state.customVocab.some(w => w.hanzi === hz)) return false;
      state.customVocab.unshift({ id: 'cv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), hanzi: hz, pinyin: py, meaning: vi, pos: 'Video', savedAt: Date.now() });
      return true;
    };
    panel.querySelectorAll('.vid-v-save').forEach(b => b.onclick = () => {
      if (saveWordToCustom(b.dataset.hz, b.dataset.py, b.dataset.vi)) {
        saveState(); showToast(`⭐ Đã lưu "${b.dataset.hz}" vào Từ lưu ngoài!`);
      } else showToast(`"${b.dataset.hz}" đã có trong Từ lưu ngoài.`);
    });
    panel.querySelector('#vid-save-all-vocab')?.addEventListener('click', () => {
      let added = 0;
      keyVocab.forEach(w => { if (saveWordToCustom(w.hanzi, w.pinyin, w.vi)) added++; });
      saveState();
      showToast(added ? `⭐ Đã lưu ${added} từ mới vào Sổ từ!` : 'Tất cả từ này đều đã có trong Sổ từ.');
    });
    panel.querySelector('#vid-save-note')?.addEventListener('click', () => {
      if (!state.videoNotes) state.videoNotes = {};
      state.videoNotes[curr.id] = panel.querySelector('#vid-note-area').value;
      saveState();
      showToast('💾 Đã lưu ghi chú cho video này!');
    });
    panel.querySelectorAll('.vid-q-opt').forEach(b => b.onclick = () => {
      const qi = parseInt(b.dataset.qi, 10), oi = parseInt(b.dataset.oi, 10);
      if (!videoQuizAnswers[curr.id]) videoQuizAnswers[curr.id] = {};
      videoQuizAnswers[curr.id][qi] = oi;
      const ok = oi === quiz[qi].ans;
      playFxTone(ok);
      if (ok) {
        addXp(12); recordStudyActivity(1);
        if (window.Engagement) window.Engagement.trackQuest('listen', 1);
        if (!Array.isArray(state.videosDone)) state.videosDone = [];
        if (!state.videosDone.includes(curr.id) && Object.keys(videoQuizAnswers[curr.id]).length >= quiz.length) {
          state.videosDone.push(curr.id);
        }
        saveState();
      }
      renderVideoStudyPanel(curr, lines);
    });
  }
}

function renderVideoDetail(list) {
  const detailEl = document.getElementById('vid-detail-card');
  if (!detailEl || !list.length) return;
  const curr = list.find(v => v.id === activeVideoId) || list[0];
  activeVideoId = curr.id;
  videoLoopLineIdx = -1;
  videoActiveLineIdx = -1;
  videoSyncOffset = 0;
  videoShowSrtBox = false;
  videoShadowIdx = 0;
  videoDictIdx = 0;
  videoTranscriptQuery = '';

  const sb = document.getElementById('vid-sidebar-list');
  if (sb) {
    sb.querySelectorAll('[data-vid]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.vid === curr.id);
      const ck = btn.querySelector('.vid-done-mark');
      if (ck) ck.textContent = (state.videosDone || []).includes(btn.dataset.vid) ? '✅' : '';
    });
  }

  const catLabels = { cartoon: '🎬 Hoạt hình', story: '📖 Truyện chậm', vlog: '☕ Vlog & Shadowing', movie_recap: '🍿 Review phim' };
  const isWatched = (state.videosDone || []).includes(curr.id);
  const isFav = (state.favoriteVideos || []).includes(curr.id);
  const lines = getEffectiveLines(curr);
  const hasCustomSubs = !!(state.customSubtitles && state.customSubtitles[curr.id]?.length);

  detailEl.innerHTML = `
    <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
      <div class="row" style="gap:6px;flex-wrap:wrap">
        <span class="badge badge-red">HSK ${curr.hsk}</span>
        <span class="badge badge-gold">${catLabels[curr.category] || '🎬 Video'}</span>
        ${isWatched ? '<span class="badge badge-green">✅ Đã học</span>' : ''}
        ${hasCustomSubs ? '<span class="badge badge-green">📄 SRT</span>' : ''}
      </div>
      <div class="row" style="gap:5px;flex-wrap:wrap">
        <button id="vid-fav-btn" class="chip-btn ${isFav ? 'chip-active' : ''}" title="Lưu vào Yêu thích">${isFav ? '❤️ Đã thích' : '🤍 Yêu thích'}</button>
        <button id="vid-focus-btn" class="chip-btn ${videoFocusMode ? 'chip-active' : ''}" title="Chế độ rạp tập trung">⛶ Tập trung</button>
        <button id="vid-srt-toggle" class="btn btn-sm btn-ghost" title="Nạp file .SRT / .VTT">📄 .SRT</button>
        <a class="btn btn-sm btn-ghost" href="https://www.youtube.com/watch?v=${encodeURIComponent(curr.youtubeId)}" target="_blank" rel="noopener">YouTube ↗</a>
        ${curr._custom ? `<button id="vid-del-custom" class="btn btn-sm btn-ghost" style="color:var(--danger)">🗑</button>` : ''}
      </div>
    </div>

    <h2 style="margin:0 0 4px;font-size:1.18rem">${escapeHtml(curr.title)}</h2>
    <div class="muted" style="font-size:0.78rem;margin-bottom:10px">📺 ${escapeHtml(curr.channel || 'YouTube')} · 🔊 Tiếng Trung gốc · ⌨️ Space (Phát/Dừng) · [ / ] (Đổi câu) · R (Nghe lại)</div>

    <div id="vid-srt-panel" class="hidden mb-3" style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)">
      <div class="row-between mb-2">
        <strong style="font-size:0.86rem">📄 Nạp phụ đề .SRT / .VTT chạy theo lời thoại thực tế</strong>
        <label class="btn btn-sm btn-primary" style="cursor:pointer">
          ⬆ Chọn file .SRT / .VTT
          <input id="vid-srt-file" type="file" accept=".srt,.vtt,.txt" class="hidden" />
        </label>
      </div>
      <textarea id="vid-srt-text" class="input" rows="4" placeholder="Hoặc dán trực tiếp nội dung .SRT / .VTT hoặc dạng:&#10;00:05 你好，欢迎来到这里 | Nǐ hǎo... | Xin chào..."></textarea>
      <div class="row mt-2" style="gap:8px">
        <button id="vid-srt-apply" class="btn btn-sm btn-primary">✓ Áp dụng phụ đề này</button>
        ${hasCustomSubs ? `<button id="vid-srt-reset" class="btn btn-sm btn-ghost">↺ Phụ đề mặc định</button>` : ''}
      </div>
    </div>

    <!-- 16:9 YouTube Player Stage -->
    <div id="yt-player-host" class="video-stage"></div>

    <!-- LIVE REAL-TIME CINEMA SUBTITLE DOCK -->
    <div id="vid-live-caption" class="live-caption-dock mt-2">
      <div class="live-cap-head">
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <span id="vid-live-status" class="live-status-pill">⏸ Tạm dừng · Space để phát / dừng</span>
          <span id="vid-live-clock" class="muted" style="font-size:0.74rem;font-weight:700">00:00 / 00:00</span>
        </div>
        <div class="row" style="gap:4px;flex-wrap:wrap">
          <button type="button" id="vid-live-prev" class="icon-btn-sm" title="Câu trước ([)">⏮</button>
          <button type="button" id="vid-live-play" class="icon-btn-sm" title="Phát / Tạm dừng (Space)">▶</button>
          <button type="button" id="vid-live-next" class="icon-btn-sm" title="Câu tiếp (])">⏭</button>
          <button type="button" id="vid-live-loop" class="chip-btn" style="padding:3px 8px;font-size:0.72rem" title="Lặp lại câu đang chạy">🔁 Lặp câu</button>
          <button type="button" id="vid-live-pause-each" class="chip-btn ${videoPauseAfterLine ? 'chip-active' : ''}" style="padding:3px 8px;font-size:0.72rem" title="Tự dừng sau mỗi câu để bạn nhại lại">⏸ Dừng mỗi câu</button>
          <button type="button" id="vid-live-autoscroll" class="chip-btn ${videoAutoScroll ? 'chip-active' : ''}" style="padding:3px 8px;font-size:0.72rem">🧲 Tự cuộn</button>
          <button type="button" id="vid-off-minus" class="chip-btn" style="padding:3px 7px;font-size:0.7rem">-0.5s</button>
          <span id="vid-off-val" class="muted" style="font-size:0.7rem;min-width:34px;text-align:center">0.0s</span>
          <button type="button" id="vid-off-plus" class="chip-btn" style="padding:3px 7px;font-size:0.7rem">+0.5s</button>
        </div>
      </div>
      <div class="progress-track" style="height:3px;margin:6px 0 10px"><div id="vid-live-prog" class="progress-fill" style="width:0%"></div></div>
      <div id="vid-live-body"></div>
    </div>

    <!-- 4-Layer Toggles + 5 Playback Speeds -->
    <div class="mt-2" style="padding:10px 13px;border-radius:14px;background:var(--surface-2);border:1px solid var(--border)">
      <div class="row-between" style="flex-wrap:wrap;gap:8px">
        <div class="row" style="gap:5px;flex-wrap:wrap">
          <button id="vt-hz" class="chip-btn ${videoShowHanzi ? 'chip-active' : ''}">${videoShowHanzi ? '👁 ' : ''}Chữ Hán</button>
          <button id="vt-py" class="chip-btn ${videoShowPinyin ? 'chip-active' : ''}">${videoShowPinyin ? '👁 ' : ''}Pinyin</button>
          <button id="vt-vi" class="chip-btn ${videoShowVi ? 'chip-active' : ''}">${videoShowVi ? '👁 ' : ''}Nghĩa Việt</button>
          <button id="vt-zh" class="chip-btn ${videoShowZhMean ? 'chip-active' : ''}">${videoShowZhMean ? '👁 ' : ''}Giải thích tiếng Trung</button>
        </div>
        <div class="row" style="gap:4px">
          ${[0.5, 0.75, 1, 1.25, 1.5].map(r => `<button class="chip-btn vid-speed-btn ${videoSpeed === r ? 'chip-active' : ''}" data-rate="${r}">${r}x</button>`).join('')}
        </div>
      </div>
    </div>

    <!-- 4 Interactive Study Mode Tabs (Corodomo-inspired, Hán Ngữ Studio style) -->
    <div class="subtabs mt-3 mb-3" id="vid-mode-tabs">
      <button class="subtab ${videoStudyTab === 'watch' ? 'active' : ''}" data-vtab="watch">🎬 Lời thoại (${lines.length})</button>
      <button class="subtab ${videoStudyTab === 'shadow' ? 'active' : ''}" data-vtab="shadow">🎤 Luyện Shadowing</button>
      <button class="subtab ${videoStudyTab === 'dictation' ? 'active' : ''}" data-vtab="dictation">🎧 Chép chính tả &amp; Cloze</button>
      <button class="subtab ${videoStudyTab === 'study' ? 'active' : ''}" data-vtab="study">📘 Ngữ pháp, Ghi chú &amp; Quiz</button>
    </div>

    <div id="vid-study-panel"></div>
  `;

  mountYoutubePlayer(curr.youtubeId, lines);
  renderLiveCaptionContent();
  renderVideoStudyPanel(curr, lines);
  bindVideoKeyboardShortcuts();

  // Mode tab switching (NEVER reloads YouTube player!)
  detailEl.querySelectorAll('[data-vtab]').forEach(b => b.onclick = () => {
    videoStudyTab = b.dataset.vtab;
    detailEl.querySelectorAll('[data-vtab]').forEach(x => x.classList.toggle('active', x.dataset.vtab === videoStudyTab));
    renderVideoStudyPanel(curr, lines);
  });

  // Top utility controls
  detailEl.querySelector('#vid-fav-btn').onclick = (e) => {
    if (!Array.isArray(state.favoriteVideos)) state.favoriteVideos = [];
    const idx = state.favoriteVideos.indexOf(curr.id);
    if (idx >= 0) { state.favoriteVideos.splice(idx, 1); e.currentTarget.textContent = '🤍 Yêu thích'; e.currentTarget.classList.remove('chip-active'); }
    else { state.favoriteVideos.push(curr.id); e.currentTarget.textContent = '❤️ Đã thích'; e.currentTarget.classList.add('chip-active'); showToast('❤️ Đã thêm vào Video yêu thích!'); }
    saveState();
  };
  detailEl.querySelector('#vid-focus-btn').onclick = (e) => {
    videoFocusMode = !videoFocusMode;
    e.currentTarget.classList.toggle('chip-active', videoFocusMode);
    document.getElementById('vid-split-wrap')?.classList.toggle('video-focus-mode', videoFocusMode);
  };

  // Live Dock Transport
  detailEl.querySelector('#vid-live-play').onclick = () => {
    try {
      if (!_ytPlayer) return showToast('Bấm Play trực tiếp trên video YouTube.');
      if (videoIsPlaying) _ytPlayer.pauseVideo();
      else _ytPlayer.playVideo();
    } catch (e) {}
  };
  detailEl.querySelector('#vid-live-prev').onclick = () => {
    if (!lines.length) return;
    seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0);
  };
  detailEl.querySelector('#vid-live-next').onclick = () => {
    if (!lines.length) return;
    seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0);
  };
  detailEl.querySelector('#vid-live-loop').onclick = (e) => {
    if (!lines.length) return;
    const cur = videoActiveLineIdx >= 0 ? videoActiveLineIdx : 0;
    videoLoopLineIdx = videoLoopLineIdx >= 0 ? -1 : cur;
    e.currentTarget.classList.toggle('chip-active', videoLoopLineIdx >= 0);
    if (videoLoopLineIdx >= 0) { seekVideoTo(lines[videoLoopLineIdx].start || 0); showToast(`🔁 Đang lặp câu #${videoLoopLineIdx + 1}`); }
    else showToast('Đã tắt lặp câu');
    if (videoStudyTab === 'watch') renderVideoStudyPanel(curr, lines);
  };
  detailEl.querySelector('#vid-live-pause-each').onclick = (e) => {
    videoPauseAfterLine = !videoPauseAfterLine;
    _lastAutoPausedLine = -1;
    e.currentTarget.classList.toggle('chip-active', videoPauseAfterLine);
    showToast(videoPauseAfterLine ? '⏸ Đã bật tự dừng sau mỗi câu để bạn nhại lại' : 'Đã tắt tự dừng sau mỗi câu');
  };
  detailEl.querySelector('#vid-live-autoscroll').onclick = (e) => {
    videoAutoScroll = !videoAutoScroll;
    e.currentTarget.classList.toggle('chip-active', videoAutoScroll);
  };
  const updateOffset = (delta) => {
    videoSyncOffset = Math.round((videoSyncOffset + delta) * 10) / 10;
    const ov = document.getElementById('vid-off-val');
    if (ov) ov.textContent = `${videoSyncOffset > 0 ? '+' : ''}${videoSyncOffset.toFixed(1)}s`;
  };
  detailEl.querySelector('#vid-off-minus').onclick = () => updateOffset(-0.5);
  detailEl.querySelector('#vid-off-plus').onclick = () => updateOffset(0.5);

  // Layer toggles
  const bindLayerToggle = (id, getFn, setFn, label) => {
    const btn = detailEl.querySelector(id);
    if (!btn) return;
    btn.onclick = () => {
      setFn(!getFn());
      btn.classList.toggle('chip-active', getFn());
      btn.textContent = (getFn() ? '👁 ' : '') + label;
      renderLiveCaptionContent();
      if (videoStudyTab === 'watch') renderVideoStudyPanel(curr, lines);
    };
  };
  bindLayerToggle('#vt-hz', () => videoShowHanzi, v => { videoShowHanzi = v; }, 'Chữ Hán');
  bindLayerToggle('#vt-py', () => videoShowPinyin, v => { videoShowPinyin = v; }, 'Pinyin');
  bindLayerToggle('#vt-vi', () => videoShowVi, v => { videoShowVi = v; }, 'Nghĩa Việt');
  bindLayerToggle('#vt-zh', () => videoShowZhMean, v => { videoShowZhMean = v; }, 'Giải thích tiếng Trung');

  detailEl.querySelectorAll('.vid-speed-btn').forEach(b => b.onclick = () => {
    videoSpeed = parseFloat(b.dataset.rate) || 1;
    detailEl.querySelectorAll('.vid-speed-btn').forEach(x => x.classList.toggle('chip-active', parseFloat(x.dataset.rate) === videoSpeed));
    try { if (_ytPlayer && typeof _ytPlayer.setPlaybackRate === 'function') _ytPlayer.setPlaybackRate(videoSpeed); } catch (e) {}
    showToast(`Tốc độ phát: ${videoSpeed}x`);
  });

  // SRT/VTT Loader
  detailEl.querySelector('#vid-srt-toggle')?.addEventListener('click', () => {
    videoShowSrtBox = !videoShowSrtBox;
    detailEl.querySelector('#vid-srt-panel')?.classList.toggle('hidden', !videoShowSrtBox);
  });
  detailEl.querySelector('#vid-srt-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      detailEl.querySelector('#vid-srt-text').value = reader.result || '';
      showToast(`Đã đọc file ${file.name} — bấm "Áp dụng phụ đề này"!`);
    };
    reader.readAsText(file, 'UTF-8');
  });
  detailEl.querySelector('#vid-srt-apply')?.addEventListener('click', () => {
    const parsed = parseSrtOrVtt(detailEl.querySelector('#vid-srt-text').value);
    if (!parsed.length) return showToast('Không đọc được mốc thời gian! Hãy dùng định dạng .SRT, .VTT hoặc "00:05 Câu tiếng Trung".');
    if (!state.customSubtitles) state.customSubtitles = {};
    state.customSubtitles[curr.id] = parsed;
    saveState();
    showToast(`✅ Đã nạp ${parsed.length} dòng phụ đề chạy theo thời gian thực!`);
    renderVideoDetail(list);
  });
  detailEl.querySelector('#vid-srt-reset')?.addEventListener('click', () => {
    if (state.customSubtitles) delete state.customSubtitles[curr.id];
    saveState();
    showToast('Đã khôi phục phụ đề mặc định.');
    renderVideoDetail(list);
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

  const allVids = getAllVideos();
  const list = getFilteredVideos();
  const curr = list.find(v => v.id === activeVideoId) || list[0] || null;
  if (curr) activeVideoId = curr.id;

  el.innerHTML = `
    <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
      <div class="subtabs">
        <button class="subtab ${videoCatFilter === 'all' ? 'active' : ''}" data-vcat="all">Tất cả (${allVids.length})</button>
        <button class="subtab ${videoCatFilter === 'cartoon' ? 'active' : ''}" data-vcat="cartoon">🎬 Hoạt hình</button>
        <button class="subtab ${videoCatFilter === 'story' ? 'active' : ''}" data-vcat="story">📖 Truyện chậm HSK</button>
        <button class="subtab ${videoCatFilter === 'vlog' ? 'active' : ''}" data-vcat="vlog">☕ Vlog &amp; Shadowing</button>
        <button class="subtab ${videoCatFilter === 'movie_recap' ? 'active' : ''}" data-vcat="movie_recap">🍿 Review phim</button>
        <button class="subtab ${videoCatFilter === 'fav' ? 'active' : ''}" data-vcat="fav">❤️ Yêu thích (${(state.favoriteVideos || []).length})</button>
        <button class="subtab ${videoCatFilter === 'custom' ? 'active' : ''}" data-vcat="custom">📂 Của tôi (${(state.customVideos || []).length})</button>
      </div>
      <button id="vid-toggle-add" class="btn btn-sm btn-primary">+ Thêm video YouTube</button>
    </div>

    ${videoShowAddForm ? `
      <div class="card mb-3">
        <div class="row-between mb-2">
          <h3 style="margin:0;font-size:0.98rem">➕ Biến mọi video YouTube tiếng Trung thành bài học</h3>
          <button id="vid-close-add" class="btn btn-sm btn-ghost">Đóng</button>
        </div>
        <form id="vid-add-form" class="stack" style="gap:10px">
          <div class="grid grid-2" style="gap:10px">
            <input id="va-url" class="input" required placeholder="Dán link YouTube (vd: https://youtu.be/...)" />
            <input id="va-title" class="input" required placeholder="Tiêu đề video (vd: Hoạt hình / Vlog / Review phim...)" />
          </div>
          <div class="grid grid-2" style="gap:10px">
            <select id="va-cat" class="select">
              <option value="cartoon">🎬 Hoạt hình</option>
              <option value="story">📖 Truyện chậm HSK</option>
              <option value="vlog">☕ Vlog &amp; Shadowing</option>
              <option value="movie_recap">🍿 Review phim</option>
            </select>
            <select id="va-hsk" class="select">
              <option value="1">HSK 1</option>
              <option value="2">HSK 2</option>
              <option value="3">HSK 3</option>
            </select>
          </div>
          <textarea id="va-lines" class="input" rows="3" placeholder="(Tùy chọn) Dán phụ đề .SRT / .VTT hoặc dạng '00:05 你好 | Nǐ hǎo | Xin chào'..."></textarea>
          <button type="submit" class="btn btn-primary">💾 Lưu &amp; Tạo bài học ngay</button>
        </form>
      </div>` : ''}

    ${!list.length ? `
      <div class="card" style="text-align:center;padding:42px">
        <h3>Chưa tìm thấy video phù hợp</h3>
        <p class="muted">Hãy thử từ khóa khác, đổi bộ lọc HSK hoặc bấm <strong>+ Thêm video YouTube</strong>.</p>
        <button id="vid-reset-cat" class="btn btn-primary mt-2">Xem tất cả 20 video</button>
      </div>
    ` : `
      <div id="vid-split-wrap" class="split-layout ${videoFocusMode ? 'video-focus-mode' : ''}">
        <div class="card vid-sidebar-card" style="padding:14px">
          <div class="row-between mb-2">
            <strong style="font-size:0.88rem">Thư viện Video (${list.length})</strong>
            <span class="badge badge-green">${(state.videosDone || []).length} đã học</span>
          </div>
          <input id="vid-lib-search" class="input mb-2" style="padding:7px 10px;font-size:0.82rem" placeholder="🔍 Tìm tiêu đề, kênh, chủ đề..." value="${escapeHtml(videoSearchQuery)}" />
          <div id="vid-sidebar-list" class="list-scroll" style="max-height:600px">
            ${list.map(v => {
              const done = (state.videosDone || []).includes(v.id);
              const fav = (state.favoriteVideos || []).includes(v.id);
              return `
                <button type="button" class="list-item video-thumb-item ${v.id === curr.id ? 'active' : ''}" data-vid="${escapeHtml(v.id)}">
                  <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg" alt="" loading="lazy" class="video-mini-thumb" />
                  <div style="flex:1;min-width:0;text-align:left">
                    <div class="row" style="gap:4px">
                      <span class="badge" style="font-size:0.65rem">HSK ${v.hsk}</span>
                      ${v.duration ? `<span class="muted" style="font-size:0.65rem">${escapeHtml(v.duration)}</span>` : ''}
                      ${fav ? '<span style="font-size:0.7rem">❤️</span>' : ''}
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
            <div class="muted" style="font-size:0.72rem;font-weight:700;margin-bottom:6px">🔍 Kênh học tiếng Trung nổi tiếng trên YouTube:</div>
            <div class="row" style="gap:5px;flex-wrap:wrap">
              ${[
                ['Mandarin Click', 'Mandarin Click slow chinese'],
                ['Little Fox', 'Little Fox Chinese'],
                ['小猪佩奇中文', '小猪佩奇 中文官方'],
                ['大头儿子', '新大头儿子和小头爸爸 中文'],
                ['熊出没', '熊出没 官方中文'],
                ['Slow Vlog', 'Slow Chinese Vlog comprehensible input'],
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
  el.querySelector('#vid-lib-search')?.addEventListener('input', (e) => { videoSearchQuery = e.target.value; renderVideos(); });
  el.querySelector('#vid-toggle-add')?.addEventListener('click', () => { videoShowAddForm = !videoShowAddForm; renderVideos(); });
  el.querySelector('#vid-close-add')?.addEventListener('click', () => { videoShowAddForm = false; renderVideos(); });
  el.querySelector('#vid-reset-cat')?.addEventListener('click', () => { videoCatFilter = 'all'; videoSearchQuery = ''; state.hskFilter = 'all'; renderVideos(); });

  el.querySelector('#vid-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ytId = extractYoutubeId(el.querySelector('#va-url').value);
    if (!ytId) return showToast('Link YouTube không hợp lệ! Hãy dán link youtube.com/watch?v=... hoặc youtu.be/...');
    const title = el.querySelector('#va-title').value.trim();
    const category = el.querySelector('#va-cat').value;
    const hsk = parseInt(el.querySelector('#va-hsk').value, 10) || 1;
    const rawText = el.querySelector('#va-lines').value.trim();
    let parsedLines = parseSrtOrVtt(rawText);
    if (!parsedLines.length && rawText) {
      parsedLines = rawText.split('\n').map(s => s.trim()).filter(Boolean).map((zh, i) => ({
        start: i * 8, end: (i + 1) * 8, zh, py: '', vi: 'Di chuột lên từng chữ Hán để tra nghĩa Việt–Anh', zhMean: ''
      }));
    }
    const newVid = {
      id: 'cvid_' + Date.now(), youtubeId: ytId, title, channel: 'Video tự thêm',
      category, hsk, summaryVi: 'Video YouTube tiếng Trung do bạn thêm vào thư viện cá nhân.',
      summaryZh: '', keyVocab: [], lines: parsedLines, quiz: []
    };
    if (!Array.isArray(state.customVideos)) state.customVideos = [];
    state.customVideos.unshift(newVid);
    activeVideoId = newVid.id;
    videoShowAddForm = false;
    videoCatFilter = 'all';
    saveState();
    showToast('✅ Đã tạo bài học từ video YouTube!');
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
