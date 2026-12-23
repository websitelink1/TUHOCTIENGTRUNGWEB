/* ==================== VIDEO IMMERSION THEATER (LIBRARY GRID + CORODOMO-STYLE SPLIT PLAYER) ==================== */
let videoPageMode = 'library'; // library | player
let activeVideoId = 'vid6';
let videoCatFilter = 'all';    // all | cartoon | story | vlog | movie_recap | fav | custom
let videoSearchQuery = '';
let videoStudyTab = 'watch';   // watch (Shadowing) | shadow (Pronunciation) | dictation (Listening) | study (Exercises)
let videoBottomTab = 'notes';  // notes | vocab | grammar | quiz
let videoShowHanzi = true;
let videoShowPinyin = true;
let videoShowVi = true;
let videoShowZhMean = true;
let videoSpeed = 1;
let videoAutoScroll = true;
let videoPauseAfterLine = false;
let videoFocusMode = false;
let videoSyncOffset = 0;
let videoLoopA = -1;
let videoLoopB = -1;
let videoAbMode = false;
let videoActiveLineIdx = -1;
let videoIsPlaying = false;
let videoTranscriptQuery = '';
let videoShowTrSearch = false;
let videoShowSrtBox = false;
let videoShowAddForm = false;
let videoQuizAnswers = {};
let _lastAutoPausedLine = -1;

// Shadowing & Dictation state
let videoShadowIdx = 0;
let _vidShadowRec = null;
let _vidShadowChunks = [];
let _vidShadowRecording = false;
let _vidShadowUrl = null;
let videoDictIdx = 0;
let videoDictSubMode = 'cloze';
let videoDictSolved = {};

let _ytPlayer = null;
let _ytApiLoading = false;
let _ytReadyCbs = [];
let _videoSyncTimer = null;
let _ytFallbackTimer = null;
let _activeLinesRef = [];
let _videoKeyHandlerBound = false;
let _vocabSetCache = null;

function stopVideoSync() {
  if (_videoSyncTimer) { clearInterval(_videoSyncTimer); _videoSyncTimer = null; }
  if (_ytFallbackTimer) { clearTimeout(_ytFallbackTimer); _ytFallbackTimer = null; }
  videoIsPlaying = false;
  try { if (_ytPlayer && typeof _ytPlayer.pauseVideo === 'function') _ytPlayer.pauseVideo(); } catch (e) {}
}
window.stopVideoSync = stopVideoSync;

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
  for (const re of [/[?&]v=([a-zA-Z0-9_-]{11})/, /youtu\.be\/([a-zA-Z0-9_-]{11})/, /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/, /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/]) {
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
        start: Math.round(start * 10) / 10, end: Math.round(end * 10) / 10,
        zh: body[0],
        py: body[1] && /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(body[1]) ? body[1] : '',
        vi: body[2] || (body[1] && !/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(body[1]) ? body[1] : ''),
        zhMean: body[3] || ''
      });
    }
  }
  if (out.length) return out;
  const simpleRe = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.+)$/;
  for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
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

function exportLinesAsSrt(video, lines) {
  const fmt = (s) => {
    const ms = Math.round((s % 1) * 1000);
    const total = Math.floor(s);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const sec = total % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };
  const body = (lines || []).map((l, i) =>
    `${i + 1}\n${fmt(l.start || 0)} --> ${fmt(l.end || (l.start || 0) + 8)}\n${l.zh}${l.py ? '\n' + l.py : ''}${l.vi ? '\n' + l.vi : ''}`
  ).join('\n\n');
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${video.id}-subtitles.srt`;
  a.click();
  showToast('⬇ Đã tải xuống file phụ đề .SRT!');
}

/* Segment Chinese sentence into clickable <ruby> word chips matching Pinyin syllables cleanly */
function getVocabWordSet() {
  if (_vocabSetCache && _vocabSetCache.size > 0) return _vocabSetCache;
  _vocabSetCache = new Set();
  (window.DATA.vocab || []).forEach(v => { if (v.hanzi && v.hanzi.length >= 2) _vocabSetCache.add(v.hanzi); });
  return _vocabSetCache;
}

function splitPinyinSyllables(py) {
  if (!py) return [];
  // Match individual Chinese pinyin syllables including tone marks & apostrophe splits
  const cleaned = py.replace(/[.,!?;:"'“”‘’()（）—–…，。！？、；：]/g, ' ');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const sylRe = /(?:zh|ch|sh|[bpmfdtnlgkhjqxzcsrwy])?(?:iang|iong|uang|ueng|ang|eng|ing|ong|iao|iou|uai|uei|ian|uan|üan|van|ai|ei|ao|ou|an|en|in|un|ün|vn|ia|ie|ua|uo|üe|ve|er|[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+n?g?)/gi;
  const result = [];
  for (const tok of tokens) {
    // Keep syllables cleanly; split compound pinyin words (e.g. "xuéxí" -> ["xué", "xí"])
    const subParts = tok.split("'");
    for (const sp of subParts) {
      const m = sp.match(/[bcdfghjklmnpqrstwxyz]*[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+(?:ng(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|n(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|r(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]))?/gi);
      if (m && m.length) m.forEach(s => result.push(s));
      else if (sp) result.push(sp);
    }
  }
  return result;
}

function renderRubySegmentedLine(zh, py) {
  const dict = getVocabWordSet();
  const syls = splitPinyinSyllables(py);
  const hanziCount = (zh.match(/[\u4e00-\u9fff]/g) || []).length;
  const canMapSyls = videoShowPinyin && syls.length === hanziCount && hanziCount > 0;
  let sylCursor = 0;
  const parts = [];

  for (let i = 0; i < zh.length; ) {
    const ch = zh[i];
    if (/[\u4e00-\u9fff]/.test(ch)) {
      // Longest-match segmentation (3 -> 2 -> 1 chars)
      let word = ch;
      if (i + 3 <= zh.length && dict.has(zh.slice(i, i + 3))) word = zh.slice(i, i + 3);
      else if (i + 2 <= zh.length && dict.has(zh.slice(i, i + 2))) word = zh.slice(i, i + 2);
      const wordPy = canMapSyls ? syls.slice(sylCursor, sylCursor + word.length).join(' ') : '';
      sylCursor += word.length;
      const coloredWord = (window.ToneHelper && wordPy)
        ? window.ToneHelper.renderColoredHanzi(word, wordPy)
        : escapeHtml(word);
      parts.push(`<button type="button" class="vt-word-chip" data-word="${escapeHtml(word)}" title="Bấm để nghe & tra nghĩa từ '${escapeHtml(word)}'">
        <ruby><span class="vt-word-hanzi font-hanzi">${coloredWord}</span>${wordPy ? `<rt>${escapeHtml(wordPy)}</rt>` : ''}</ruby>
      </button>`);
      i += word.length;
    } else {
      parts.push(`<span class="vt-punct font-hanzi">${escapeHtml(ch)}</span>`);
      i++;
    }
  }
  // If syllable count didn't match 1:1 (e.g. numbers/Latin inside sentence), still show clean Pinyin bar above if enabled
  const fallbackPy = (videoShowPinyin && !canMapSyls && py)
    ? `<div style="width:100%;font-size:0.8rem;color:rgba(255,255,255,0.82);margin-bottom:3px;font-weight:500">${escapeHtml(py)}</div>`
    : '';
  return `<div class="vt-ruby-pill">${fallbackPy}${parts.join('')}</div>`;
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
    if (window._activeView !== 'videos' || videoPageMode !== 'player') return;
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    const lines = _activeLinesRef || [];
    if (e.code === 'Space') {
      e.preventDefault();
      try { if (_ytPlayer) { if (videoIsPlaying) _ytPlayer.pauseVideo(); else _ytPlayer.playVideo(); } } catch (err) {}
    } else if (e.key === '[' && lines.length) {
      seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0);
    } else if (e.key === ']' && lines.length) {
      seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0);
    } else if ((e.key === 'r' || e.key === 'R') && lines.length) {
      seekVideoTo(lines[videoActiveLineIdx >= 0 ? videoActiveLineIdx : 0].start || 0);
    }
  });
}

function updateLiveSubtitleStage(curTime, totalDur) {
  const lines = _activeLinesRef || [];
  const adjTime = Math.max(0, (curTime || 0) + (videoSyncOffset || 0));
  let idx = lines.findIndex(l => adjTime >= l.start && adjTime < (l.end || l.start + 10));
  if (idx === -1 && lines.length && adjTime < lines[0].start) idx = -1;

  const clockEl = document.getElementById('vt-clock');
  if (clockEl) clockEl.textContent = `${formatClock(curTime)} / ${formatClock(totalDur || (lines.length ? lines[lines.length - 1].end : 0))}`;
  const statusEl = document.getElementById('vt-live-status');
  if (statusEl) {
    statusEl.innerHTML = videoIsPlaying
      ? '<span class="live-dot"></span> Đang đồng bộ theo thoại'
      : '⏸ Tạm dừng · Space để phát';
  }

  // Pause after each line (Corodomo feature)
  if (videoPauseAfterLine && videoIsPlaying && videoActiveLineIdx >= 0 && lines[videoActiveLineIdx]) {
    const curEnd = lines[videoActiveLineIdx].end || (lines[videoActiveLineIdx].start + 10);
    if (adjTime >= curEnd - 0.15 && _lastAutoPausedLine !== videoActiveLineIdx) {
      _lastAutoPausedLine = videoActiveLineIdx;
      try { if (_ytPlayer) _ytPlayer.pauseVideo(); } catch (e) {}
      showToast('⏸ Tự dừng cuối câu — bấm Space để tiếp tục!');
    }
  }

  if (idx !== videoActiveLineIdx) {
    videoActiveLineIdx = idx;
    if (idx !== _lastAutoPausedLine) _lastAutoPausedLine = -1;
    renderRubyStageContent();

    const listEl = document.getElementById('vt-sub-list');
    if (listEl) {
      listEl.querySelectorAll('.vt-sub-row').forEach(row => {
        row.classList.toggle('active', parseInt(row.dataset.lidx, 10) === idx);
      });
      if (videoAutoScroll && idx >= 0) {
        const target = listEl.querySelector(`.vt-sub-row[data-lidx="${idx}"]`);
        if (target) {
          const desired = Math.max(0, (target.offsetTop - listEl.offsetTop) - Math.floor(listEl.clientHeight / 3));
          if (Math.abs(desired - listEl.scrollTop) > 10) listEl.scrollTo({ top: desired, behavior: 'smooth' });
        }
      }
    }
  }
}

function renderRubyStageContent() {
  const stage = document.getElementById('vt-sub-stage-body');
  if (!stage) return;
  const lines = _activeLinesRef || [];
  if (!lines.length) {
    stage.innerHTML = `<div class="muted" style="font-size:0.86rem">Chưa có phụ đề theo mốc thời gian. Bấm nút <strong>📄</strong> để nạp file .SRT / .VTT!</div>`;
    return;
  }
  const ln = videoActiveLineIdx >= 0 ? lines[videoActiveLineIdx] : lines[0];
  stage.innerHTML = `
    ${videoShowHanzi ? renderRubySegmentedLine(ln.zh, ln.py || '') : ''}
    ${videoShowVi && ln.vi ? `<div class="vt-trans-vi">${escapeHtml(ln.vi)}</div>` : ''}
    ${videoShowZhMean && ln.zhMean ? `<div class="vt-trans-zh font-hanzi">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
  `;
  stage.querySelectorAll('.vt-word-chip').forEach(btn => {
    const word = btn.dataset.word;
    const ctx = { exHanzi: ln.zh, exPinyin: ln.py || '', exVi: ln.vi || '' };
    btn.addEventListener('mouseenter', () => {
      if (window.WordPopover && typeof window.WordPopover.showForWord === 'function') {
        window.WordPopover.showForWord(btn, word, ctx, false);
      }
    });
    btn.addEventListener('mouseleave', () => {
      if (window.WordPopover && typeof window.WordPopover.scheduleHide === 'function') {
        window.WordPopover.scheduleHide();
      }
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      try { if (_ytPlayer && videoIsPlaying) _ytPlayer.pauseVideo(); } catch (err) {}
      if (window.WordPopover && typeof window.WordPopover.showForWord === 'function') {
        window.WordPopover.showForWord(btn, word, ctx, true);
      } else {
        window.AudioEngine.speak(word, { rate: 0.85 });
      }
    });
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
      title="Chinese Immersion Video" referrerpolicy="strict-origin-when-cross-origin"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  }, 3500);

  ensureYtApi(() => {
    const inner = document.getElementById('yt-player-inner');
    if (!inner || window._activeView !== 'videos' || videoPageMode !== 'player') return;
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
            const pBtn = document.getElementById('vt-play-btn');
            if (pBtn) pBtn.textContent = videoIsPlaying ? '⏸' : '▶';
            try { updateLiveSubtitleStage(ev.target.getCurrentTime(), ev.target.getDuration()); } catch (e) {}
          }
        }
      });
    } catch (e) {}
  });
}

function startRealtimeSyncLoop() {
  if (_videoSyncTimer) clearInterval(_videoSyncTimer);
  _videoSyncTimer = setInterval(() => {
    if (window._activeView !== 'videos' || videoPageMode !== 'player' || !_ytPlayer || typeof _ytPlayer.getCurrentTime !== 'function') return;
    let cur = 0, dur = 0;
    try { cur = _ytPlayer.getCurrentTime() || 0; dur = _ytPlayer.getDuration() || 0; } catch (e) { return; }

    // A-B Segment Loop
    if (videoLoopA >= 0 && _activeLinesRef[videoLoopA]) {
      const bIdx = videoLoopB >= videoLoopA ? videoLoopB : videoLoopA;
      const startT = Math.max(0, (_activeLinesRef[videoLoopA].start || 0) - videoSyncOffset);
      const endT = ((_activeLinesRef[bIdx]?.end || (_activeLinesRef[bIdx]?.start || 0) + 10) - videoSyncOffset);
      if (cur >= endT || cur < Math.max(0, startT - 0.6)) {
        try { _ytPlayer.seekTo(startT, true); } catch (e) {}
      }
    }
    updateLiveSubtitleStage(cur, dur);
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
  showToast('Bấm Play trên video YouTube trước để tua theo câu.');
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
  const dist = [...new Set(pool)].sort(() => 0.5 - Math.random()).slice(0, 3);
  const options = [target, ...dist].sort(() => 0.5 - Math.random());
  return { target, masked, options, ans: options.indexOf(target) };
}

/* Render Right-Hand Transcript Rows (never reloads YouTube iframe!) */
function renderRightTranscriptPanel(curr, lines) {
  const listEl = document.getElementById('vt-sub-list');
  if (!listEl) return;
  const q = videoTranscriptQuery.trim().toLowerCase();
  const shown = lines.map((ln, idx) => ({ ln, idx })).filter(({ ln }) =>
    !q || (ln.zh || '').toLowerCase().includes(q) || (ln.py || '').toLowerCase().includes(q) || (ln.vi || '').toLowerCase().includes(q)
  );

  listEl.innerHTML = shown.length ? shown.map(({ ln, idx }) => {
    const inAb = videoLoopA >= 0 && idx >= videoLoopA && idx <= (videoLoopB >= videoLoopA ? videoLoopB : videoLoopA);
    return `
      <div class="vt-sub-row ${idx === videoActiveLineIdx ? 'active' : ''}" data-lidx="${idx}" data-seek="${ln.start || 0}" style="${inAb ? 'outline:1.5px dashed var(--gold);' : ''}">
        <div class="vt-sub-time">${formatClock(ln.start)}</div>
        <div style="flex:1;min-width:0;padding-right:48px">
          ${videoShowHanzi ? `<div class="vt-sub-zh font-hanzi">${escapeHtml(ln.zh)}</div>` : ''}
          ${videoShowPinyin && ln.py ? `<div class="vt-sub-py">${escapeHtml(ln.py)}</div>` : ''}
          ${videoShowVi && ln.vi ? `<div class="vt-sub-vi">${escapeHtml(ln.vi)}</div>` : ''}
          ${videoShowZhMean && ln.zhMean ? `<div class="muted font-hanzi" style="font-size:0.72rem;margin-top:2px">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
        </div>
        <div class="vt-row-actions">
          <button type="button" class="vt-row-dot vt-r-loop ${inAb ? 'active' : ''}" data-lidx="${idx}" title="Lặp câu này">🔁</button>
          <button type="button" class="vt-row-dot vt-r-speak" data-speak="${escapeHtml(ln.zh)}" title="Nghe đọc chậm">🔊</button>
          <button type="button" class="vt-row-dot vt-r-shadow" data-lidx="${idx}" title="Luyện nói câu này">🎤</button>
        </div>
      </div>
    `;
  }).join('') : `<div class="muted" style="padding:18px;text-align:center">Không tìm thấy dòng phụ đề khớp.</div>`;

  listEl.querySelectorAll('.vt-sub-row').forEach(row => {
    row.onclick = (e) => {
      if (e.target.closest('.vt-row-actions')) return;
      const idx = parseInt(row.dataset.lidx, 10);
      if (videoAbMode) {
        if (videoLoopA < 0) { videoLoopA = idx; videoLoopB = idx; showToast(`AB: Đã chọn điểm A (câu ${idx + 1}). Bấm câu B để khóa đoạn lặp.`); }
        else if (idx >= videoLoopA) { videoLoopB = idx; videoAbMode = false; showToast(`🔁 Đang lặp đoạn câu ${videoLoopA + 1} → ${videoLoopB + 1}!`); seekVideoTo(lines[videoLoopA].start || 0); }
        else { videoLoopA = idx; videoLoopB = idx; }
        renderRightTranscriptPanel(curr, lines);
        return;
      }
      seekVideoTo(parseFloat(row.dataset.seek) || 0);
    };
  });
  listEl.querySelectorAll('.vt-r-loop').forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    const idx = parseInt(b.dataset.lidx, 10);
    if (videoLoopA === idx && videoLoopB === idx) { videoLoopA = -1; videoLoopB = -1; showToast('Đã tắt lặp câu'); }
    else { videoLoopA = idx; videoLoopB = idx; seekVideoTo(lines[idx].start || 0); showToast(`🔁 Đang lặp câu #${idx + 1}`); }
    renderRightTranscriptPanel(curr, lines);
  });
  listEl.querySelectorAll('.vt-r-speak').forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget });
  });
  listEl.querySelectorAll('.vt-r-shadow').forEach(b => b.onclick = (e) => {
    e.stopPropagation();
    videoShadowIdx = parseInt(b.dataset.lidx, 10);
    videoStudyTab = 'shadow';
    document.querySelectorAll('.vt-mode-pill').forEach(p => p.classList.toggle('active', p.dataset.vtab === 'shadow'));
    renderTheaterModeArea(curr, lines);
  });
}

/* Render Mode-Specific Interactive Area (Below Player or Bottom Tabs) */
function renderTheaterModeArea(curr, lines) {
  const modeBox = document.getElementById('vt-mode-interactive');
  const bottomCard = document.getElementById('vt-bottom-card');
  if (!modeBox || !bottomCard) return;

  if (videoStudyTab === 'watch') {
    modeBox.classList.add('hidden');
    modeBox.innerHTML = '';
    bottomCard.classList.remove('hidden');
    renderBottomTabsCard(curr, lines);
    return;
  }

  modeBox.classList.remove('hidden');
  bottomCard.classList.add('hidden');

  if (videoStudyTab === 'shadow') {
    if (!lines.length) { modeBox.innerHTML = `<div class="muted">Chưa có phụ đề cho chế độ Phát âm / Shadowing.</div>`; return; }
    videoShadowIdx = Math.max(0, Math.min(lines.length - 1, videoShadowIdx));
    const ln = lines[videoShadowIdx];
    modeBox.innerHTML = `
      <div class="row-between mb-2">
        <span class="badge badge-red">🎤 Luyện phát âm &amp; Shadowing · Câu ${videoShadowIdx + 1} / ${lines.length}</span>
        <span class="muted" style="font-size:0.75rem">${formatClock(ln.start)} → ${formatClock(ln.end || ln.start + 10)}</span>
      </div>
      <div style="text-align:center;padding:12px 6px">
        ${renderRubySegmentedLine(ln.zh, ln.py || '')}
        ${ln.vi ? `<div class="vt-trans-vi" style="font-size:0.95rem">${escapeHtml(ln.vi)}</div>` : ''}
        ${ln.zhMean ? `<div class="vt-trans-zh font-hanzi" style="display:inline-block">🇨🇳 ${escapeHtml(ln.zhMean)}</div>` : ''}
      </div>
      <div class="row mt-2" style="justify-content:center;gap:8px;flex-wrap:wrap">
        <button id="vsh-play-vid" class="btn btn-sm btn-primary">▶ Nghe đoạn video</button>
        <button id="vsh-speak-slow" class="btn btn-sm btn-ghost">🔊 Nghe mẫu 0.85x</button>
        <button id="vsh-rec-btn" class="btn btn-sm ${_vidShadowRecording ? 'btn-danger' : 'btn-accent'}">${_vidShadowRecording ? '⏹ Dừng ghi âm' : '🎙️ Ghi âm giọng đọc (+8 XP)'}</button>
      </div>
      ${_vidShadowUrl ? `<div class="mt-2" style="text-align:center"><audio controls src="${_vidShadowUrl}" style="height:34px;max-width:320px"></audio></div>` : ''}
      <div class="row-between mt-3 pt-2" style="border-top:1px solid var(--border)">
        <button id="vsh-prev" class="btn btn-sm btn-ghost" ${videoShadowIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
        <button id="vsh-next" class="btn btn-sm btn-primary" ${videoShadowIdx >= lines.length - 1 ? 'disabled' : ''}>Câu tiếp theo →</button>
      </div>
    `;
    modeBox.querySelector('#vsh-play-vid').onclick = () => { videoLoopA = videoShadowIdx; videoLoopB = videoShadowIdx; seekVideoTo(ln.start || 0); };
    modeBox.querySelector('#vsh-speak-slow').onclick = (e) => window.AudioEngine.speak(ln.zh, { rate: 0.85, btn: e.currentTarget });
    modeBox.querySelector('#vsh-rec-btn').onclick = () => toggleVideoShadowMic(() => renderTheaterModeArea(curr, lines));
    modeBox.querySelector('#vsh-prev').onclick = () => { videoShadowIdx--; renderTheaterModeArea(curr, lines); };
    modeBox.querySelector('#vsh-next').onclick = () => { videoShadowIdx++; renderTheaterModeArea(curr, lines); };
  } else if (videoStudyTab === 'dictation') {
    if (!lines.length) { modeBox.innerHTML = `<div class="muted">Chưa có phụ đề cho chế độ Nghe &amp; Chép chính tả.</div>`; return; }
    videoDictIdx = Math.max(0, Math.min(lines.length - 1, videoDictIdx));
    const ln = lines[videoDictIdx];
    const cloze = buildClozeForLine(curr, ln);
    const solvedKey = `${curr.id}_${videoDictIdx}`;
    const isSolved = !!videoDictSolved[solvedKey];
    modeBox.innerHTML = `
      <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
        <span class="badge badge-gold">🎧 Luyện nghe &amp; Chép chính tả · Câu ${videoDictIdx + 1} / ${lines.length}</span>
        <div class="subtabs">
          <button class="subtab ${videoDictSubMode === 'cloze' ? 'active' : ''}" data-dsub="cloze">Điền khuyết (Cloze)</button>
          <button class="subtab ${videoDictSubMode === 'type' ? 'active' : ''}" data-dsub="type">Gõ Pinyin / Hán tự</button>
        </div>
      </div>
      <div class="row mb-2" style="justify-content:center;gap:8px">
        <button id="vd-play-vid" class="btn btn-sm btn-primary">▶ Nghe đoạn video</button>
        <button id="vd-speak-slow" class="btn btn-sm btn-ghost">🔊 Đọc chậm 0.8x</button>
        <button id="vd-hint-btn" class="btn btn-sm btn-ghost">💡 Gợi ý nghĩa Việt</button>
      </div>
      <div id="vd-hint-box" class="muted hidden mb-2" style="text-align:center;font-size:0.84rem">🇻🇳 ${escapeHtml(ln.vi || '')}</div>
      ${videoDictSubMode === 'cloze' ? `
        <div class="font-hanzi" style="font-size:1.2rem;font-weight:700;text-align:center;padding:12px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border);margin-bottom:10px">${escapeHtml(cloze.masked)}</div>
        <div class="grid grid-2" style="gap:8px">
          ${cloze.options.map((opt, oi) => `<button type="button" class="opt-btn font-hanzi vd-cloze-opt" data-oi="${oi}" style="font-size:1.08rem">${escapeHtml(opt)}</button>`).join('')}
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
    `;
    modeBox.querySelectorAll('[data-dsub]').forEach(b => b.onclick = () => { videoDictSubMode = b.dataset.dsub; renderTheaterModeArea(curr, lines); });
    modeBox.querySelector('#vd-play-vid').onclick = () => seekVideoTo(ln.start || 0);
    modeBox.querySelector('#vd-speak-slow').onclick = (e) => window.AudioEngine.speak(ln.zh, { rate: 0.8, btn: e.currentTarget });
    modeBox.querySelector('#vd-hint-btn').onclick = () => modeBox.querySelector('#vd-hint-box')?.classList.toggle('hidden');
    modeBox.querySelectorAll('.vd-cloze-opt').forEach(b => b.onclick = () => {
      const oi = parseInt(b.dataset.oi, 10), ok = oi === cloze.ans;
      playFxTone(ok);
      modeBox.querySelectorAll('.vd-cloze-opt').forEach((ob, idx) => { ob.disabled = true; if (idx === cloze.ans) ob.classList.add('correct'); else if (idx === oi && !ok) ob.classList.add('wrong'); });
      const fb = modeBox.querySelector('#vd-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
      fb.textContent = `${ok ? '✓ Chính xác (+10 XP)! ' : '✕ Chưa đúng. '}${ln.zh} (${ln.py}) — ${ln.vi}`;
      if (ok && !videoDictSolved[solvedKey]) { videoDictSolved[solvedKey] = true; addXp(10); recordStudyActivity(1); saveState(); }
    });
    modeBox.querySelector('#vd-type-check')?.addEventListener('click', () => {
      const val = normVideoPinyin(modeBox.querySelector('#vd-type-inp').value);
      if (!val) return;
      const tPy = normVideoPinyin(ln.py), tZh = normVideoPinyin(ln.zh);
      const ok = val === tPy || val === tZh || (tPy && tPy.includes(val) && val.length >= Math.floor(tPy.length * 0.75));
      playFxTone(ok);
      const fb = modeBox.querySelector('#vd-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
      fb.textContent = `${ok ? '✓ Chuẩn xác (+10 XP)! ' : 'Gần đúng rồi! '}Đáp án: ${ln.zh} (${ln.py}) — ${ln.vi}`;
      if (ok && !videoDictSolved[solvedKey]) { videoDictSolved[solvedKey] = true; addXp(10); recordStudyActivity(1); saveState(); }
    });
    modeBox.querySelector('#vd-prev').onclick = () => { videoDictIdx--; renderTheaterModeArea(curr, lines); };
    modeBox.querySelector('#vd-next').onclick = () => { videoDictIdx++; renderTheaterModeArea(curr, lines); };
  } else {
    // Exercises / Study Guide tab
    videoBottomTab = 'quiz';
    modeBox.classList.add('hidden');
    bottomCard.classList.remove('hidden');
    renderBottomTabsCard(curr, lines);
  }
}

function renderBottomTabsCard(curr, lines) {
  const card = document.getElementById('vt-bottom-card');
  if (!card) return;
  const keyVocab = curr.keyVocab || [];
  const quiz = curr.quiz || [];
  const qAnsMap = videoQuizAnswers[curr.id] || {};
  const grammarList = (curr.grammar && curr.grammar.length)
    ? curr.grammar
    : lines.slice(0, 3).filter(l => l.zhMean).map(l => ({ pattern: l.zh.slice(0, 18) + (l.zh.length > 18 ? '…' : ''), meaning: l.zhMean, example: l.zh }));
  const savedNote = (state.videoNotes && state.videoNotes[curr.id]) || '';
  const isWatched = (state.videosDone || []).includes(curr.id);

  let tabBody = '';
  if (videoBottomTab === 'notes') {
    tabBody = `
      ${curr.summaryVi || curr.summaryZh ? `
        <div class="mb-3" style="padding:10px 12px;border-radius:10px;background:var(--surface-2);font-size:0.82rem">
          ${curr.summaryVi ? `<div><strong>🇻🇳 Tóm tắt:</strong> <span class="muted">${escapeHtml(curr.summaryVi)}</span></div>` : ''}
          ${curr.summaryZh ? `<div class="font-hanzi mt-1"><strong>🇨🇳 内容简介：</strong><span class="muted">${escapeHtml(curr.summaryZh)}</span></div>` : ''}
        </div>` : ''}
      <textarea id="vid-note-area" class="input" rows="3" placeholder="Ghi chú từ mới, cấu trúc hoặc cảm nhận của bạn về video này...">${escapeHtml(savedNote)}</textarea>
      <div class="row-between mt-2">
        <button id="vid-mark-done" class="btn btn-sm ${isWatched ? 'btn-accent' : 'btn-ghost'}">${isWatched ? '✅ Đã học xong' : '✓ Đánh dấu đã học (+20 XP)'}</button>
        <button id="vid-save-note" class="btn btn-sm btn-primary">💾 Lưu ghi chú</button>
      </div>
    `;
  } else if (videoBottomTab === 'vocab') {
    tabBody = keyVocab.length ? `
      <div class="row-between mb-2">
        <span class="muted" style="font-size:0.8rem">${keyVocab.length} từ vựng trọng tâm kèm giải thích Việt–Trung</span>
        <button id="vid-save-all-vocab" class="btn btn-sm btn-primary">+ Lưu tất cả vào Sổ từ</button>
      </div>
      <div class="grid grid-2" style="gap:8px">
        ${keyVocab.map(w => `
          <div style="padding:10px 12px;border-radius:11px;background:var(--surface-2);border:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;align-items:flex-start">
            <div style="min-width:0">
              <div class="row" style="gap:6px"><strong class="font-hanzi" style="font-size:1.02rem">${escapeHtml(w.hanzi)}</strong><span style="color:var(--primary);font-size:0.78rem;font-weight:600">${escapeHtml(w.pinyin)}</span></div>
              <div style="font-size:0.8rem;color:var(--text-2)">🇻🇳 ${escapeHtml(w.vi)}</div>
              ${w.zhDef ? `<div class="font-hanzi muted" style="font-size:0.74rem">🇨🇳 ${escapeHtml(w.zhDef)}</div>` : ''}
            </div>
            <div class="row" style="gap:4px">
              <button type="button" class="icon-btn-sm vid-v-speak" data-speak="${escapeHtml(w.hanzi)}">🔊</button>
              <button type="button" class="icon-btn-sm vid-v-save" data-hz="${escapeHtml(w.hanzi)}" data-py="${escapeHtml(w.pinyin)}" data-vi="${escapeHtml(w.vi)}">+</button>
            </div>
          </div>
        `).join('')}
      </div>` : `<p class="muted">Chưa có danh sách từ vựng trọng tâm cho video này.</p>`;
  } else if (videoBottomTab === 'grammar') {
    tabBody = grammarList.length ? `
      <div class="stack" style="gap:8px">
        ${grammarList.map(g => `
          <div style="padding:10px 13px;border-radius:11px;background:var(--surface-2);border-left:3px solid var(--primary)">
            <div class="font-hanzi" style="font-weight:700;font-size:0.9rem;color:var(--primary)">${escapeHtml(g.pattern)}</div>
            <div class="muted" style="font-size:0.8rem;margin-top:2px">${escapeHtml(g.meaning)}</div>
            ${g.example ? `<div class="font-hanzi" style="font-size:0.84rem;margin-top:4px">Ví dụ: <strong>${escapeHtml(g.example)}</strong></div>` : ''}
          </div>
        `).join('')}
      </div>` : `<p class="muted">Chưa có ghi chú ngữ pháp riêng cho video này.</p>`;
  } else {
    tabBody = quiz.length ? `
      <div class="stack" style="gap:10px">
        ${quiz.map((q, qi) => {
          const picked = qAnsMap[qi], answered = picked !== undefined, ok = answered && picked === q.ans;
          return `
            <div style="padding:12px 14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)">
              <div style="font-weight:600;font-size:0.86rem;margin-bottom:8px">Câu ${qi + 1}: ${escapeHtml(q.q)}</div>
              <div class="grid grid-2" style="gap:6px">
                ${q.options.map((o, oi) => {
                  let cls = 'opt-btn vid-q-opt';
                  if (answered) { if (oi === q.ans) cls += ' correct'; else if (oi === picked && !ok) cls += ' wrong'; }
                  return `<button type="button" class="${cls}" data-qi="${qi}" data-oi="${oi}" ${answered ? 'disabled' : ''}>${escapeHtml(o)}</button>`;
                }).join('')}
              </div>
              ${answered ? `<div class="feedback-box ${ok ? 'ok' : 'err'} mt-2" style="font-size:0.8rem">${ok ? '✓ Chính xác! ' : '✕ Chưa đúng. '}${escapeHtml(q.exp)}</div>` : ''}
            </div>`;
        }).join('')}
      </div>` : `<p class="muted">Video tự thêm chưa có bài kiểm tra nhanh.</p>`;
  }

  card.innerHTML = `
    <div class="row-between" style="flex-wrap:wrap;gap:8px">
      <div class="vt-bottom-tabs" style="margin-bottom:0;border-bottom:0">
        <button type="button" class="vt-btab ${videoBottomTab === 'notes' ? 'active' : ''}" data-btab="notes">📝 Ghi chú</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'vocab' ? 'active' : ''}" data-btab="vocab">⭐ Từ vựng (${keyVocab.length})</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'grammar' ? 'active' : ''}" data-btab="grammar">📐 Ngữ pháp</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'quiz' ? 'active' : ''}" data-btab="quiz">🎯 Bài tập (${quiz.length})</button>
      </div>
      <a class="chip-btn" style="text-decoration:none;font-size:0.74rem" href="https://www.youtube.com/watch?v=${encodeURIComponent(curr.youtubeId)}" target="_blank" rel="noopener">Mở trên YouTube ↗</a>
    </div>
    <div style="border-top:1px solid var(--border);margin:0 0 12px"></div>
    ${tabBody}
  `;

  card.querySelectorAll('[data-btab]').forEach(b => b.onclick = () => { videoBottomTab = b.dataset.btab; renderBottomTabsCard(curr, lines); });
  card.querySelector('#vid-save-note')?.addEventListener('click', () => {
    if (!state.videoNotes) state.videoNotes = {};
    state.videoNotes[curr.id] = card.querySelector('#vid-note-area').value;
    saveState(); showToast('💾 Đã lưu ghi chú cá nhân!');
  });
  card.querySelector('#vid-mark-done')?.addEventListener('click', () => {
    if (!Array.isArray(state.videosDone)) state.videosDone = [];
    if (!state.videosDone.includes(curr.id)) {
      state.videosDone.push(curr.id); addXp(20); recordStudyActivity(2);
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      playFxTone(true); saveState(); showToast('🎉 Đã hoàn thành video! +20 XP');
      renderBottomTabsCard(curr, lines);
    }
  });
  const saveWordToCustom = (hz, py, vi) => {
    if (!Array.isArray(state.customVocab)) state.customVocab = [];
    if (state.customVocab.some(w => w.hanzi === hz)) return false;
    state.customVocab.unshift({ id: 'cv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), hanzi: hz, pinyin: py, meaning: vi, pos: 'Video', savedAt: Date.now() });
    return true;
  };
  card.querySelectorAll('.vid-v-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { rate: 0.85, btn: e.currentTarget }));
  card.querySelectorAll('.vid-v-save').forEach(b => b.onclick = () => {
    if (saveWordToCustom(b.dataset.hz, b.dataset.py, b.dataset.vi)) { saveState(); showToast(`⭐ Đã lưu "${b.dataset.hz}"!`); }
    else showToast(`"${b.dataset.hz}" đã có trong Sổ từ.`);
  });
  card.querySelector('#vid-save-all-vocab')?.addEventListener('click', () => {
    let added = 0; keyVocab.forEach(w => { if (saveWordToCustom(w.hanzi, w.pinyin, w.vi)) added++; });
    saveState(); showToast(added ? `⭐ Đã lưu ${added} từ mới vào Sổ từ!` : 'Tất cả từ đã có trong Sổ từ.');
  });
  card.querySelectorAll('.vid-q-opt').forEach(b => b.onclick = () => {
    const qi = parseInt(b.dataset.qi, 10), oi = parseInt(b.dataset.oi, 10);
    if (!videoQuizAnswers[curr.id]) videoQuizAnswers[curr.id] = {};
    videoQuizAnswers[curr.id][qi] = oi;
    const ok = oi === quiz[qi].ans;
    playFxTone(ok);
    if (ok) {
      addXp(12); recordStudyActivity(1);
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      if (!Array.isArray(state.videosDone)) state.videosDone = [];
      if (!state.videosDone.includes(curr.id) && Object.keys(videoQuizAnswers[curr.id]).length >= quiz.length) state.videosDone.push(curr.id);
      saveState();
    }
    renderBottomTabsCard(curr, lines);
  });
}

/* ==================== MAIN PLAYER VIEW (CORODOMO SPLIT-PANE THEATER) ==================== */
function renderVideoTheater(el, curr) {
  videoLoopA = -1; videoLoopB = -1; videoAbMode = false;
  videoActiveLineIdx = -1; videoSyncOffset = 0;
  videoShowSrtBox = false; videoShowTrSearch = false; videoTranscriptQuery = '';
  videoShadowIdx = 0; videoDictIdx = 0;
  const lines = getEffectiveLines(curr);
  const isFav = (state.favoriteVideos || []).includes(curr.id);
  const hasCustomSubs = !!(state.customSubtitles && state.customSubtitles[curr.id]?.length);

  el.innerHTML = `
    <!-- Top Header: Back Arrow + Title | 4 Tactile 3D Mode Tabs -->
    <div class="vt-topbar">
      <div class="vt-title-group">
        <button type="button" id="vt-back-lib" class="vt-back-btn" title="Quay lại thư viện video">←</button>
        <div style="min-width:0">
          <h2 class="vt-title-text">${escapeHtml(curr.title)}</h2>
          <div class="muted" style="font-size:0.74rem">HSK ${curr.hsk} · 📺 ${escapeHtml(curr.channel || 'YouTube')} · 🔊 Tiếng Trung gốc</div>
        </div>
      </div>
      <div class="vt-mode-tabs">
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'watch' ? 'active' : ''}" data-vtab="watch">🎬 Shadowing</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'shadow' ? 'active' : ''}" data-vtab="shadow">🎤 Phát âm</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'dictation' ? 'active' : ''}" data-vtab="dictation">🎧 Nghe &amp; Chép</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'study' ? 'active' : ''}" data-vtab="study">📘 Bài tập</button>
      </div>
    </div>

    <!-- Optional .SRT / .VTT Loader Panel -->
    <div id="vt-srt-panel" class="card hidden mb-3" style="padding:14px">
      <div class="row-between mb-2">
        <strong style="font-size:0.88rem">📄 Nạp phụ đề .SRT / .VTT chạy đồng bộ theo từng giây</strong>
        <label class="btn btn-sm btn-primary" style="cursor:pointer">
          ⬆ Chọn file .SRT / .VTT
          <input id="vid-srt-file" type="file" accept=".srt,.vtt,.txt" class="hidden" />
        </label>
      </div>
      <textarea id="vid-srt-text" class="input" rows="3" placeholder="Dán nội dung .SRT / .VTT hoặc dạng '00:05 你好 | Nǐ hǎo | Xin chào'..."></textarea>
      <div class="row mt-2" style="gap:8px">
        <button id="vid-srt-apply" class="btn btn-sm btn-primary">✓ Áp dụng phụ đề</button>
        ${hasCustomSubs ? `<button id="vid-srt-reset" class="btn btn-sm btn-ghost">↺ Phụ đề mặc định</button>` : ''}
      </div>
    </div>

    <!-- 64% Left Video & Ruby Stage | 36% Right Full-Height Synced Subtitles -->
    <div id="vt-workspace" class="vt-workspace ${videoFocusMode ? 'focus-mode' : ''}">
      <div class="vt-left-col">
        <!-- 16:9 YouTube Player -->
        <div id="yt-player-host" class="video-stage"></div>

        <!-- Centered Ruby Segmented Subtitle Stage directly under player -->
        <div class="vt-sub-stage">
          <div id="vt-sub-stage-body" style="width:100%;display:flex;flex-direction:column;align-items:center"></div>
          <div class="vt-stage-meta">
            <span id="vt-live-status" class="live-status-pill">⏸ Tạm dừng · Space để phát</span>
            <span id="vt-clock" class="muted" style="font-size:0.74rem;font-weight:700">0:00 / 0:00</span>
            <button type="button" id="vt-prev-ln" class="vt-icon-sq" style="width:26px;height:26px" title="Câu trước ([)">⏮</button>
            <button type="button" id="vt-play-btn" class="vt-icon-sq" style="width:26px;height:26px" title="Phát / Tạm dừng (Space)">▶</button>
            <button type="button" id="vt-next-ln" class="vt-icon-sq" style="width:26px;height:26px" title="Câu tiếp (])">⏭</button>
            <button type="button" id="vt-off-m" class="chip-btn" style="padding:2px 6px;font-size:0.68rem">-0.5s</button>
            <span id="vt-off-val" class="muted" style="font-size:0.68rem">0.0s</span>
            <button type="button" id="vt-off-p" class="chip-btn" style="padding:2px 6px;font-size:0.68rem">+0.5s</button>
          </div>
        </div>

        <!-- Clean Action Toolbar (Left: Subtitle Layer Pills | Right: Speed, Fav, Pause-Each, SRT, Focus) -->
        <div class="vt-toolbar">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" id="vt-tg-hz" class="vt-pill-toggle ${videoShowHanzi ? 'on' : ''}">💬 Chữ Hán</button>
            <button type="button" id="vt-tg-py" class="vt-pill-toggle ${videoShowPinyin ? 'on' : ''}">🔤 Pinyin</button>
            <button type="button" id="vt-tg-vi" class="vt-pill-toggle ${videoShowVi ? 'on' : ''}">🇻🇳 Dịch Việt</button>
            <button type="button" id="vt-tg-zh" class="vt-pill-toggle ${videoShowZhMean ? 'on' : ''}">🇨🇳 Giải thích</button>
          </div>
          <div class="row" style="gap:5px;flex-wrap:wrap">
            <select id="vt-speed-sel" class="select" style="width:74px;padding:4px 8px;font-size:0.76rem;height:32px" title="Tốc độ phát">
              ${[0.5, 0.75, 1, 1.25, 1.5].map(r => `<option value="${r}" ${videoSpeed === r ? 'selected' : ''}>${r}x</option>`).join('')}
            </select>
            <button type="button" id="vt-pause-each" class="vt-icon-sq ${videoPauseAfterLine ? 'active' : ''}" title="Tự dừng sau mỗi câu để bạn nhại lại">⏸</button>
            <button type="button" id="vt-fav-btn" class="vt-icon-sq ${isFav ? 'active' : ''}" title="Lưu yêu thích">${isFav ? '♥' : '♡'}</button>
            <button type="button" id="vt-srt-btn" class="vt-icon-sq" title="Nạp phụ đề .SRT / .VTT">📄</button>
            <button type="button" id="vt-focus-btn" class="vt-icon-sq ${videoFocusMode ? 'active' : ''}" title="Chế độ tập trung (Ẩn/hiện cột phụ đề)">⛶</button>
            ${curr._custom ? `<button type="button" id="vt-del-custom" class="vt-icon-sq danger" title="Xóa video tự thêm">🗑</button>` : ''}
          </div>
        </div>

        <!-- Mode Interactive Box (Pronunciation / Dictation) -->
        <div id="vt-mode-interactive" class="card hidden mt-3"></div>

        <!-- Bottom Tabbed Card (Notes · Vocab · Grammar · Quiz) -->
        <div id="vt-bottom-card" class="card mt-3"></div>
      </div>

      <!-- Right-Hand Full-Height Synced Subtitles Panel -->
      <aside class="vt-right-col">
        <div class="vt-sub-header">
          <div class="row" style="gap:6px">
            <strong style="font-size:0.94rem">Phụ đề</strong>
            <span class="badge badge-green" style="font-size:0.68rem" title="Phụ đề 4 lớp đồng bộ theo thời gian thực">✓ Đồng bộ</span>
          </div>
          <div class="row" style="gap:5px">
            <button type="button" id="vt-tr-search-btn" class="vt-icon-sq" title="Tìm từ trong lời thoại">🔍</button>
            <button type="button" id="vt-tr-dl-btn" class="vt-icon-sq" title="Tải xuống phụ đề .SRT">⬇</button>
            <button type="button" id="vt-ab-btn" class="vt-icon-sq" title="Lặp đoạn A-B (Chọn câu A và B để lặp liên tục)" style="font-size:0.7rem">AB</button>
            <button type="button" id="vt-close-right" class="vt-icon-sq danger" title="Đóng bảng phụ đề (Chế độ rạp)">✕</button>
          </div>
        </div>
        <div id="vt-tr-search-wrap" class="hidden" style="padding:8px 10px;border-bottom:1px solid var(--border)">
          <input id="vt-tr-search-inp" class="input" style="padding:6px 10px;font-size:0.8rem" placeholder="Tìm chữ Hán, Pinyin hoặc nghĩa Việt..." />
        </div>
        <div id="vt-sub-list" class="vt-sub-list"></div>
      </aside>
    </div>
  `;

  mountYoutubePlayer(curr.youtubeId, lines);
  renderRubyStageContent();
  renderRightTranscriptPanel(curr, lines);
  renderTheaterModeArea(curr, lines);
  bindVideoKeyboardShortcuts();

  el.querySelector('#vt-back-lib').onclick = () => { stopVideoSync(); videoPageMode = 'library'; renderVideos(); };
  el.querySelectorAll('.vt-mode-pill').forEach(b => b.onclick = () => {
    videoStudyTab = b.dataset.vtab;
    el.querySelectorAll('.vt-mode-pill').forEach(p => p.classList.toggle('active', p.dataset.vtab === videoStudyTab));
    renderTheaterModeArea(curr, lines);
  });

  // Subtitle toggles (update BOTH Ruby stage & Right Transcript without touching YouTube iframe!)
  const bindToggle = (id, getFn, setFn) => {
    const btn = el.querySelector(id);
    if (!btn) return;
    btn.onclick = () => {
      setFn(!getFn());
      btn.classList.toggle('on', getFn());
      renderRubyStageContent();
      renderRightTranscriptPanel(curr, lines);
    };
  };
  bindToggle('#vt-tg-hz', () => videoShowHanzi, v => { videoShowHanzi = v; });
  bindToggle('#vt-tg-py', () => videoShowPinyin, v => { videoShowPinyin = v; });
  bindToggle('#vt-tg-vi', () => videoShowVi, v => { videoShowVi = v; });
  bindToggle('#vt-tg-zh', () => videoShowZhMean, v => { videoShowZhMean = v; });

  el.querySelector('#vt-speed-sel').onchange = (e) => {
    videoSpeed = parseFloat(e.target.value) || 1;
    try { if (_ytPlayer && typeof _ytPlayer.setPlaybackRate === 'function') _ytPlayer.setPlaybackRate(videoSpeed); } catch (err) {}
    showToast(`Tốc độ phát: ${videoSpeed}x`);
  };
  el.querySelector('#vt-play-btn').onclick = () => {
    try { if (_ytPlayer) { if (videoIsPlaying) _ytPlayer.pauseVideo(); else _ytPlayer.playVideo(); } else showToast('Bấm Play trực tiếp trên video YouTube.'); } catch (e) {}
  };
  el.querySelector('#vt-prev-ln').onclick = () => { if (lines.length) seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0); };
  el.querySelector('#vt-next-ln').onclick = () => { if (lines.length) seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0); };
  const updOff = (d) => {
    videoSyncOffset = Math.round((videoSyncOffset + d) * 10) / 10;
    const ov = document.getElementById('vt-off-val');
    if (ov) ov.textContent = `${videoSyncOffset > 0 ? '+' : ''}${videoSyncOffset.toFixed(1)}s`;
  };
  el.querySelector('#vt-off-m').onclick = () => updOff(-0.5);
  el.querySelector('#vt-off-p').onclick = () => updOff(0.5);

  el.querySelector('#vt-pause-each').onclick = (e) => {
    videoPauseAfterLine = !videoPauseAfterLine; _lastAutoPausedLine = -1;
    e.currentTarget.classList.toggle('active', videoPauseAfterLine);
    showToast(videoPauseAfterLine ? '⏸ Đã bật tự dừng sau mỗi câu' : 'Đã tắt tự dừng sau mỗi câu');
  };
  el.querySelector('#vt-fav-btn').onclick = (e) => {
    if (!Array.isArray(state.favoriteVideos)) state.favoriteVideos = [];
    const idx = state.favoriteVideos.indexOf(curr.id);
    if (idx >= 0) { state.favoriteVideos.splice(idx, 1); e.currentTarget.textContent = '♡'; e.currentTarget.classList.remove('active'); }
    else { state.favoriteVideos.push(curr.id); e.currentTarget.textContent = '♥'; e.currentTarget.classList.add('active'); showToast('❤️ Đã lưu vào Yêu thích!'); }
    saveState();
  };
  const toggleFocus = () => {
    videoFocusMode = !videoFocusMode;
    el.querySelector('#vt-workspace')?.classList.toggle('focus-mode', videoFocusMode);
    el.querySelector('#vt-focus-btn')?.classList.toggle('active', videoFocusMode);
  };
  el.querySelector('#vt-focus-btn').onclick = toggleFocus;
  el.querySelector('#vt-close-right').onclick = toggleFocus;

  // Right header tools: Search, Download SRT, AB Loop
  el.querySelector('#vt-tr-search-btn').onclick = (e) => {
    videoShowTrSearch = !videoShowTrSearch;
    e.currentTarget.classList.toggle('active', videoShowTrSearch);
    el.querySelector('#vt-tr-search-wrap')?.classList.toggle('hidden', !videoShowTrSearch);
    if (videoShowTrSearch) el.querySelector('#vt-tr-search-inp')?.focus();
  };
  el.querySelector('#vt-tr-search-inp').oninput = (e) => { videoTranscriptQuery = e.target.value; renderRightTranscriptPanel(curr, lines); };
  el.querySelector('#vt-tr-dl-btn').onclick = () => exportLinesAsSrt(curr, lines);
  el.querySelector('#vt-ab-btn').onclick = (e) => {
    if (videoLoopA >= 0) {
      videoLoopA = -1; videoLoopB = -1; videoAbMode = false;
      e.currentTarget.classList.remove('active');
      showToast('Đã tắt lặp đoạn A–B');
      renderRightTranscriptPanel(curr, lines);
    } else {
      videoAbMode = !videoAbMode;
      e.currentTarget.classList.toggle('active', videoAbMode);
      if (videoAbMode) showToast('AB: Hãy bấm vào câu đầu (A) rồi câu cuối (B) ở cột Phụ đề!');
    }
  };

  // SRT panel
  el.querySelector('#vt-srt-btn').onclick = () => {
    videoShowSrtBox = !videoShowSrtBox;
    el.querySelector('#vt-srt-panel')?.classList.toggle('hidden', !videoShowSrtBox);
  };
  el.querySelector('#vid-srt-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { el.querySelector('#vid-srt-text').value = reader.result || ''; showToast(`Đã đọc ${file.name}!`); };
    reader.readAsText(file, 'UTF-8');
  });
  el.querySelector('#vid-srt-apply')?.addEventListener('click', () => {
    const parsed = parseSrtOrVtt(el.querySelector('#vid-srt-text').value);
    if (!parsed.length) return showToast('Không đọc được định dạng .SRT / .VTT.');
    if (!state.customSubtitles) state.customSubtitles = {};
    state.customSubtitles[curr.id] = parsed; saveState();
    showToast(`✅ Đã nạp ${parsed.length} dòng phụ đề đồng bộ!`);
    renderVideoTheater(el, curr);
  });
  el.querySelector('#vid-srt-reset')?.addEventListener('click', () => {
    if (state.customSubtitles) delete state.customSubtitles[curr.id];
    saveState(); showToast('Đã khôi phục phụ đề mặc định.'); renderVideoTheater(el, curr);
  });
  el.querySelector('#vt-del-custom')?.addEventListener('click', () => {
    state.customVideos = (state.customVideos || []).filter(v => v.id !== curr.id);
    saveState(); videoPageMode = 'library'; showToast('Đã xóa video tự thêm.'); renderVideos();
  });
}

/* ==================== MAIN ENTRY: LIBRARY GRID OR THEATER PLAYER ==================== */
function renderVideos() {
  const el = document.getElementById('view-videos');
  if (!el) return;
  const allVids = getAllVideos();

  if (videoPageMode === 'player') {
    const curr = allVids.find(v => v.id === activeVideoId) || allVids[0];
    if (curr) { renderVideoTheater(el, curr); return; }
    videoPageMode = 'library';
  }

  stopVideoSync();
  const list = getFilteredVideos();
  const catLabels = { cartoon: '🎬 Hoạt hình', story: '📖 Truyện chậm', vlog: '☕ Vlog', movie_recap: '🍿 Review phim' };

  el.innerHTML = `
    <!-- Library Header & Quick Import -->
    <div class="card mb-3" style="padding:16px 18px">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div>
          <h2 style="margin:0;font-size:1.18rem">🎬 Thư viện Học Tiếng Trung Qua Video &amp; Phim</h2>
          <p class="muted" style="margin:3px 0 0;font-size:0.8rem">100% âm thanh tiếng Trung gốc · Phụ đề Ruby Hán tự + Pinyin + Nghĩa Việt + Giải thích tiếng Trung chạy đồng bộ từng giây</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <input id="vid-lib-search" class="input" style="width:220px;padding:7px 11px;font-size:0.82rem" placeholder="🔍 Tìm phim, hoạt hình, kênh..." value="${escapeHtml(videoSearchQuery)}" />
          <button id="vid-toggle-add" class="btn btn-sm btn-primary">+ Thêm video YouTube</button>
        </div>
      </div>

      <div class="subtabs mt-3">
        <button class="subtab ${videoCatFilter === 'all' ? 'active' : ''}" data-vcat="all">Tất cả (${allVids.length})</button>
        <button class="subtab ${videoCatFilter === 'cartoon' ? 'active' : ''}" data-vcat="cartoon">🎬 Hoạt hình</button>
        <button class="subtab ${videoCatFilter === 'story' ? 'active' : ''}" data-vcat="story">📖 Truyện chậm HSK</button>
        <button class="subtab ${videoCatFilter === 'vlog' ? 'active' : ''}" data-vcat="vlog">☕ Vlog &amp; Shadowing</button>
        <button class="subtab ${videoCatFilter === 'movie_recap' ? 'active' : ''}" data-vcat="movie_recap">🍿 Review phim</button>
        <button class="subtab ${videoCatFilter === 'fav' ? 'active' : ''}" data-vcat="fav">❤️ Yêu thích (${(state.favoriteVideos || []).length})</button>
        <button class="subtab ${videoCatFilter === 'custom' ? 'active' : ''}" data-vcat="custom">📂 Của tôi (${(state.customVideos || []).length})</button>
      </div>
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
            <input id="va-title" class="input" required placeholder="Tiêu đề video..." />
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
          <button type="submit" class="btn btn-primary">💾 Lưu &amp; Mở bài học ngay</button>
        </form>
      </div>` : ''}

    ${!list.length ? `
      <div class="card" style="text-align:center;padding:42px">
        <h3>Không có video phù hợp</h3>
        <button id="vid-reset-cat" class="btn btn-primary mt-2">Xem tất cả ${allVids.length} video</button>
      </div>
    ` : `
      <div class="vid-lib-grid">
        ${list.map(v => {
          const done = (state.videosDone || []).includes(v.id);
          const fav = (state.favoriteVideos || []).includes(v.id);
          return `
            <button type="button" class="vid-lib-card" data-open-vid="${escapeHtml(v.id)}">
              <div class="vid-lib-thumb-wrap">
                <img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg" alt="" loading="lazy" />
                <span class="vid-lib-hsk">HSK ${v.hsk}</span>
                ${v.duration ? `<span class="vid-lib-dur">${escapeHtml(v.duration)}</span>` : ''}
              </div>
              <div class="vid-lib-body">
                <div class="row-between" style="font-size:0.72rem">
                  <span class="badge">${catLabels[v.category] || '🎬 Video'}</span>
                  <span>${fav ? '❤️ ' : ''}${done ? '✅ Đã học' : `${(v.lines || []).length} câu thoại`}</span>
                </div>
                <div class="vid-lib-title">${escapeHtml(v.title)}</div>
                <div class="muted" style="font-size:0.74rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📺 ${escapeHtml(v.channel || 'YouTube')}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `}
  `;

  el.querySelectorAll('[data-vcat]').forEach(b => b.onclick = () => { videoCatFilter = b.dataset.vcat; renderVideos(); });
  el.querySelector('#vid-lib-search')?.addEventListener('input', (e) => { videoSearchQuery = e.target.value; renderVideos(); });
  el.querySelector('#vid-toggle-add')?.addEventListener('click', () => { videoShowAddForm = !videoShowAddForm; renderVideos(); });
  el.querySelector('#vid-close-add')?.addEventListener('click', () => { videoShowAddForm = false; renderVideos(); });
  el.querySelector('#vid-reset-cat')?.addEventListener('click', () => { videoCatFilter = 'all'; videoSearchQuery = ''; state.hskFilter = 'all'; renderVideos(); });
  el.querySelectorAll('[data-open-vid]').forEach(card => card.onclick = () => {
    activeVideoId = card.dataset.openVid;
    videoPageMode = 'player';
    videoStudyTab = 'watch';
    videoFocusMode = false;
    renderVideos();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  el.querySelector('#vid-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ytId = extractYoutubeId(el.querySelector('#va-url').value);
    if (!ytId) return showToast('Link YouTube không hợp lệ!');
    const title = el.querySelector('#va-title').value.trim();
    const category = el.querySelector('#va-cat').value;
    const hsk = parseInt(el.querySelector('#va-hsk').value, 10) || 1;
    const rawText = el.querySelector('#va-lines').value.trim();
    let parsedLines = parseSrtOrVtt(rawText);
    if (!parsedLines.length && rawText) {
      parsedLines = rawText.split('\n').map(s => s.trim()).filter(Boolean).map((zh, i) => ({
        start: i * 8, end: (i + 1) * 8, zh, py: '', vi: 'Bấm vào từng chữ Hán để tra nghĩa Việt–Anh', zhMean: ''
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
    videoPageMode = 'player';
    saveState();
    showToast('✅ Đã tạo bài học từ video YouTube!');
    renderVideos();
  });
}
