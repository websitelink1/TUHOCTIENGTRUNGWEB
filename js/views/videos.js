/* ==================== VIDEO IMMERSION THEATER (YOUTUBE + HTML5 · OVERLAY · RUBY HOVER · 简/繁 · 4 MODES) ==================== */
let videoPageMode = 'library'; // library | player
let activeVideoId = 'v1_01';
let activeVideoLessonId = 'all'; // all | vl1..vl5
let videoLevelFilter = 'all';    // all | 1 | 2 | 3
let videoTopicFilter = 'all';    // all | topic string
let videoCatFilter = 'synced';   // synced | all | todo | done | fav | custom
let videoPageLimit = 24;
let videoSearchQuery = '';
const _subsCache = {};           // videoId -> normalized cues[]
let videoStudyTab = 'shadowing'; // shadowing | pronunciation | listening | exercises
let videoBottomTab = 'notes';    // notes | vocab | grammar | quiz
let videoShowSubs = true;
let videoShowPinyin = true;
let videoShowTrans = true;
let videoShowZhMean = true;
let videoScript = 'hans';        // hans (简) | hant (繁)
let videoAbDisplayMode = 0;      // 0: Hán + Dịch | 1: Hán + Pinyin + Dịch | 2: Chỉ Chữ Hán
let videoSpeed = 1;
let videoSubScale = 1;
let videoAutoScroll = true;
let videoPauseAfterLine = false;
let videoFocusMode = false;
let videoSyncOffset = 0;
let videoLoopA = -1;
let videoLoopB = -1;
let videoActiveLineIdx = -1;
let videoIsPlaying = false;
let videoListeningPeek = false;
let videoTranscriptQuery = '';
let videoShowTrSearch = false;
let videoShowSrtBox = false;
let videoShowSettingsBox = false;
let videoShowAddForm = false;
let videoQuizAnswers = {};
let _lastAutoPausedLine = -1;
let _pausedByHover = false;

// Pronunciation & Dictation state
let videoShadowIdx = 0;
let _vidShadowRec = null;
let _vidShadowChunks = [];
let _vidShadowRecording = false;
let _vidShadowUrl = null;
let videoDictIdx = 0;
let videoDictSubMode = 'cloze';
let videoDictSolved = {};

// Player engine refs (YouTube IFrame API or HTML5 <video>)
let _ytPlayer = null;
let _html5VideoEl = null;
let _ytApiLoading = false;
let _ytReadyCbs = [];
let _videoSyncTimer = null;
let _videoRafId = null;
let _ytFallbackTimer = null;
let _activeLinesRef = [];
let _activeVideoRef = null;
let _videoKeyHandlerBound = false;
let _vocabSetCache = null;

/* High-frequency Simplified -> Traditional Chinese mapping (covers HSK 1–3 & video scripts) */
const S2T_MAP = {
  '这':'這','个':'個','们':'們','说':'說','话':'話','请':'請','问':'問','谢':'謝','对':'對','没':'沒','关':'關','系':'係','见':'見','欢':'歡','来':'來','国':'國','汉':'漢','语':'語','学':'學','习':'習','师':'師','医':'醫','开':'開','车':'車','飞':'飛','机':'機','电':'電','脑':'腦','视':'視','听':'聽','写':'寫','读':'讀','书':'書','买':'買','卖':'賣','钱':'錢','块':'塊','点':'點','钟':'鐘','时':'時','间':'間','现':'現','气':'氣','热':'熱','爱':'愛','兴':'興','乐':'樂','认':'認','识':'識','觉':'覺','会':'會','样':'樣','么':'麼','里':'裡','边':'邊','东':'東','后':'後','进':'進','过':'過','还':'還','让':'讓','给':'給','帮':'幫','诉':'訴','准':'準','备':'備','试':'試','题':'題','错':'錯','难':'難','简':'簡','单':'單','复':'複','练':'練','级':'級','结':'結','经':'經','验':'驗','决':'決','选':'選','择':'擇','检':'檢','发':'發','变':'變','历':'歷','馆':'館','图':'圖','词':'詞','笔':'筆','记':'記','纸':'紙','张':'張','条':'條','双':'雙','只':'隻','辆':'輛','场':'場','铁':'鐵','远':'遠','长':'長','轻':'輕','旧':'舊','干':'乾','净':'淨','静':'靜','乱':'亂','坏':'壞','贵':'貴','饭':'飯','面':'麵','饮':'飲','鱼':'魚','鸡':'雞','苹':'蘋','运':'運','动':'動','锻':'鍛','炼':'煉','体':'體','头':'頭','脚':'腳','药':'藥','护':'護','妈':'媽','爷':'爺','姐':'姊','儿':'兒','孙':'孫','亲':'親','邻':'鄰','总':'總','统':'統','员':'員','业':'業','务':'務','办':'辦','议':'議','厅':'廳','银':'銀','邮':'郵','园':'園','树':'樹','风':'風','云':'雲','阳':'陽','蓝':'藍','红':'紅','绿':'綠','黄':'黃','颜':'顏','声':'聲','画':'畫','游':'遊','戏':'戲','剧':'劇','赛':'賽','赢':'贏','输':'輸','实':'實','际':'際','确':'確','标':'標','须':'須','应':'應','该':'該','愿':'願','梦':'夢','计':'計','划':'劃','败':'敗','坚':'堅','弃':'棄','担':'擔','紧':'緊','骄':'驕','满':'滿','谅':'諒','释':'釋','忆':'憶','联':'聯','络':'絡','网':'網','号':'號','码':'碼','闻':'聞','报':'報','导':'導','评':'評','论':'論','区':'區','节':'節','庆':'慶','贺':'賀','礼':'禮','带':'帶','脱':'脫','扫':'掃','齐':'齊','丢':'丟','设':'設','环':'環','约':'約','资':'資','数':'數','万':'萬','亿':'億','两':'兩','几':'幾','岁':'歲','周':'週','签':'簽','证':'證','队':'隊','迟':'遲','辞':'辭','职':'職','录':'錄','毕':'畢','适':'適','惯':'慣','调':'調','丰':'豐','惊':'驚','悬':'懸','侦':'偵','线':'線','怀':'懷','转':'轉','终':'終','于':'於','虽':'雖','为':'為','仅':'僅','无':'無','尽':'儘','则':'則','却':'卻','并':'並','与':'與','离':'離','从':'從','将':'將','刚':'剛','尔':'爾','马':'馬','赶':'趕','别':'別','极':'極','较':'較','独':'獨','团':'團','伙':'夥','侠':'俠','猫':'貓','猪':'豬','鸭':'鴨','鸟':'鳥','虫':'蟲','龙':'龍','闹':'鬧','温':'溫','凉':'涼','湿':'濕','咸':'鹹','饿':'餓','饱':'飽','骑':'騎','举':'舉','摆':'擺','挂':'掛','贴':'貼','念':'唸','讲':'講','谈':'談','骂':'罵','夸':'誇','赞':'讚','骗':'騙','抢':'搶','赔':'賠','领':'領','换':'換','订':'訂','台':'臺','湾':'灣','广':'廣','苏':'蘇','达':'達','众':'眾','艺':'藝','术':'術','据':'據','软':'軟','键':'鍵','盘':'盤','摄':'攝','麦':'麥','灯':'燈','户':'戶','门':'門','锁':'鎖','钥':'鑰','伞':'傘','锅':'鍋','裤':'褲','袜':'襪','镜':'鏡','表':'錶','链':'鏈','处':'處','层':'層','楼':'樓','桥':'橋','岛':'島','滩':'灘','顶':'頂','墙':'牆','厨':'廚','卫':'衛','柜':'櫃','帘':'簾'
};

function toTraditional(text) {
  if (!text) return '';
  let out = '';
  for (const ch of String(text)) out += S2T_MAP[ch] || ch;
  return out;
}

function getDisplayHanzi(cue) {
  if (!cue) return '';
  if (videoScript === 'hant') return cue.zhTrad || toTraditional(cue.zh || '');
  return cue.zh || '';
}

function normalizeCue(raw, idx) {
  if (!raw || typeof raw !== 'object') return null;
  const zh = String(raw.zh || raw.text || '').trim();
  if (!zh) return null;
  const start = Number(raw.start);
  const end = Number(raw.end);
  const safeStart = Number.isFinite(start) && start >= 0 ? start : idx * 8;
  const safeEnd = Number.isFinite(end) && end > safeStart ? end : safeStart + 8;
  return {
    id: raw.id || `cue_${idx + 1}`,
    start: safeStart,
    end: safeEnd,
    zh,
    zhTrad: raw.zhTrad ? String(raw.zhTrad) : '',
    pinyin: String(raw.pinyin || raw.py || '').trim(),
    translation: String(raw.translation || raw.vi || '').trim(),
    translationEn: String(raw.translationEn || raw.en || '').trim(),
    zhMean: String(raw.zhMean || '').trim(),
    tokens: Array.isArray(raw.tokens) ? raw.tokens : null
  };
}

function stopVideoSync() {
  if (_videoSyncTimer) { clearInterval(_videoSyncTimer); _videoSyncTimer = null; }
  if (_videoRafId) { cancelAnimationFrame(_videoRafId); _videoRafId = null; }
  if (_ytFallbackTimer) { clearTimeout(_ytFallbackTimer); _ytFallbackTimer = null; }
  videoIsPlaying = false;
  _pausedByHover = false;
  try { if (_ytPlayer && typeof _ytPlayer.pauseVideo === 'function') _ytPlayer.pauseVideo(); } catch (e) {}
  try { if (_html5VideoEl && !_html5VideoEl.paused) _html5VideoEl.pause(); } catch (e) {}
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

function isDirectVideoUrl(input) {
  const s = String(input || '').trim();
  return /^(https?:\/\/|blob:|data:video\/)/i.test(s) && /(\.mp4|\.webm|\.ogg|\.m4v)(\?|$)/i.test(s) || /^blob:/i.test(s);
}

function parseTimecodeToSec(tc) {
  const clean = String(tc || '').trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

/* Safe parser for .SRT, .VTT, JSON cue arrays, and simple timestamped lines */
function parseSubtitlesSafe(rawText) {
  try {
    const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!text) return { ok: false, error: 'Nội dung phụ đề trống.', cues: [] };

    // 1. JSON cue array support: [{ id, start, end, zh, zhTrad?, pinyin, translation, tokens? }]
    if (text.startsWith('[') || text.startsWith('{')) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.cues) ? parsed.cues : (Array.isArray(parsed.lines) ? parsed.lines : []));
      const cues = arr.map((r, i) => normalizeCue(r, i)).filter(Boolean);
      if (!cues.length) return { ok: false, error: 'JSON hợp lệ nhưng không tìm thấy trường "zh" trong mảng phụ đề.', cues: [] };
      return { ok: true, format: 'JSON', cues };
    }

    // 2. SRT / WebVTT support
    const cleaned = text.replace(/^WEBVTT[^\n]*\n+/i, '');
    const blocks = cleaned.split(/\n{2,}/);
    const out = [];
    const tcRe = /(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d{1,3})?)/;
    for (const blk of blocks) {
      const rows = blk.split('\n').map(r => r.trim()).filter(Boolean);
      const tcIdx = rows.findIndex(r => tcRe.test(r));
      if (tcIdx !== -1) {
        const m = rows[tcIdx].match(tcRe);
        const start = parseTimecodeToSec(m[1]);
        const end = Math.max(start + 0.8, parseTimecodeToSec(m[2]));
        const body = rows.slice(tcIdx + 1).map(r => r.replace(/<[^>]+>/g, '').trim()).filter(Boolean);
        if (!body.length) continue;
        const pyLike = body[1] && /[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(body[1]) && !/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(body[1]);
        out.push(normalizeCue({
          start: Math.round(start * 10) / 10,
          end: Math.round(end * 10) / 10,
          zh: body[0],
          pinyin: pyLike ? body[1] : '',
          translation: body[2] || (!pyLike ? (body[1] || '') : ''),
          zhMean: body[3] || ''
        }, out.length));
      }
    }
    if (out.length) return { ok: true, format: 'SRT/VTT', cues: out };

    // 3. Simple timestamped lines: "00:05 你好 | Nǐ hǎo | Xin chào"
    const simpleRe = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.+)$/;
    for (const line of text.split('\n').map(l => l.trim()).filter(Boolean)) {
      const m = line.match(simpleRe);
      if (!m) continue;
      const start = parseTimecodeToSec(m[1]);
      const parts = m[2].split('|').map(p => p.trim());
      if (parts[0]) {
        out.push(normalizeCue({ start, end: start + 6, zh: parts[0], pinyin: parts[1] || '', translation: parts[2] || '', zhMean: parts[3] || '' }, out.length));
      }
    }
    for (let i = 0; i < out.length - 1; i++) {
      if (out[i + 1].start > out[i].start) out[i].end = out[i + 1].start;
    }
    if (out.length) return { ok: true, format: 'TEXT', cues: out };

    return { ok: false, error: 'Định dạng file không hợp lệ. Vui lòng dùng .SRT, .VTT, JSON cue chuẩn hoặc dòng "00:05 Chữ Hán | Pinyin | Nghĩa".', cues: [] };
  } catch (err) {
    return { ok: false, error: 'Lỗi đọc phụ đề: ' + (err?.message || 'File bị hỏng hoặc sai cú pháp.'), cues: [] };
  }
}

function exportLinesAsSrt(video, lines) {
  const fmt = (s) => {
    const ms = Math.round((s % 1) * 1000);
    const total = Math.floor(s);
    return `${String(Math.floor(total / 3600)).padStart(2, '0')}:${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };
  const body = (lines || []).map((l, i) =>
    `${i + 1}\n${fmt(l.start || 0)} --> ${fmt(l.end || (l.start || 0) + 8)}\n${getDisplayHanzi(l)}${l.pinyin ? '\n' + l.pinyin : ''}${l.translation ? '\n' + l.translation : ''}`
  ).join('\n\n');
  const blob = new Blob([body], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${video.id}-subtitles.srt`;
  a.click();
  showToast('⬇ Đã tải xuống file phụ đề .SRT!');
}

/* Word segmentation & Pinyin syllable mapper */
function getVocabWordSet() {
  if (_vocabSetCache && _vocabSetCache.size > 0) return _vocabSetCache;
  _vocabSetCache = new Set();
  (window.DATA.vocab || []).forEach(v => { if (v.hanzi && v.hanzi.length >= 2) _vocabSetCache.add(v.hanzi); });
  return _vocabSetCache;
}

function splitPinyinSyllables(py) {
  if (!py) return [];
  const cleaned = py.replace(/[.,!?;:"'“”‘’()（）—–…，。！？、；：]/g, ' ');
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  const result = [];
  for (const tok of tokens) {
    for (const sp of tok.split("'")) {
      const m = sp.match(/[bcdfghjklmnpqrstwxyz]*[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+(?:ng(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|n(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ])|r(?![aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]))?/gi);
      if (m && m.length) m.forEach(s => result.push(s));
      else if (sp) result.push(sp);
    }
  }
  return result;
}

function segmentCueTokens(cue) {
  // Prefer explicit cue.tokens if provided in standard cue JSON
  if (Array.isArray(cue.tokens) && cue.tokens.length) {
    return cue.tokens.map(tk => ({
      isWord: /[\u4e00-\u9fff]/.test(tk.word || ''),
      word: tk.word || '',
      display: videoScript === 'hant' ? toTraditional(tk.word || '') : (tk.word || ''),
      pinyin: tk.pinyin || '',
      meaning: tk.meaning || '',
      pos: tk.pos || '',
      hsk: tk.hsk || ''
    }));
  }
  const zh = cue.zh || '';
  const dispZh = getDisplayHanzi(cue);
  const dict = getVocabWordSet();
  const syls = splitPinyinSyllables(cue.pinyin);
  const hanziCount = (zh.match(/[\u4e00-\u9fff]/g) || []).length;
  const canMap = syls.length === hanziCount && hanziCount > 0;
  let sylCursor = 0;
  const out = [];

  for (let i = 0; i < zh.length; ) {
    const ch = zh[i];
    if (/[\u4e00-\u9fff]/.test(ch)) {
      let len = 1;
      if (i + 3 <= zh.length && dict.has(zh.slice(i, i + 3))) len = 3;
      else if (i + 2 <= zh.length && dict.has(zh.slice(i, i + 2))) len = 2;
      const word = zh.slice(i, i + len);
      const display = dispZh.slice(i, i + len) || (videoScript === 'hant' ? toTraditional(word) : word);
      const wordPy = canMap ? syls.slice(sylCursor, sylCursor + len).join(' ') : '';
      sylCursor += len;
      out.push({ isWord: true, word, display, pinyin: wordPy, meaning: '', pos: '', hsk: '' });
      i += len;
    } else {
      out.push({ isWord: false, word: ch, display: ch, pinyin: '' });
      i++;
    }
  }
  return out;
}

function renderInteractiveWordBox(cue) {
  const tokens = segmentCueTokens(cue);
  const hasMappedPy = tokens.some(t => t.isWord && t.pinyin);
  const chips = tokens.map(tk => {
    if (!tk.isWord) return `<span class="vt-punct font-hanzi">${escapeHtml(tk.display)}</span>`;
    const colored = (window.ToneHelper && tk.pinyin) ? window.ToneHelper.renderColoredHanzi(tk.display, tk.pinyin) : escapeHtml(tk.display);
    return `<button type="button" class="vt-word-chip" data-word="${escapeHtml(tk.word)}" data-py="${escapeHtml(tk.pinyin)}" data-meaning="${escapeHtml(tk.meaning)}" data-pos="${escapeHtml(tk.pos)}" data-hsk="${escapeHtml(tk.hsk)}">
      <ruby><span class="vt-word-hanzi font-hanzi">${colored}</span>${videoShowPinyin && tk.pinyin ? `<rt>${escapeHtml(tk.pinyin)}</rt>` : ''}</ruby>
    </button>`;
  }).join('');
  const fallbackPy = (videoShowPinyin && !hasMappedPy && cue.pinyin)
    ? `<div style="width:100%;font-size:0.8rem;color:rgba(255,255,255,0.84);margin-bottom:3px;font-weight:500">${escapeHtml(cue.pinyin)}</div>` : '';
  return `<div class="vt-ruby-pill">${fallbackPy}${chips}</div>`;
}

function renderSidebarClickableHanzi(cue) {
  const tokens = segmentCueTokens(cue);
  return tokens.map(tk => {
    if (!tk.isWord) return escapeHtml(tk.display);
    return `<span class="vt-sb-word" data-word="${escapeHtml(tk.word)}" data-py="${escapeHtml(tk.pinyin)}" data-meaning="${escapeHtml(tk.meaning)}" data-pos="${escapeHtml(tk.pos)}" data-hsk="${escapeHtml(tk.hsk)}">${escapeHtml(tk.display)}</span>`;
  }).join('');
}

/* Unified Media Controls (works seamlessly for BOTH YouTube IFrame API & HTML5 <video>) */
function getPlayerCurrentTime() {
  try {
    if (_html5VideoEl) return _html5VideoEl.currentTime || 0;
    if (_ytPlayer && typeof _ytPlayer.getCurrentTime === 'function') return _ytPlayer.getCurrentTime() || 0;
  } catch (e) {}
  return 0;
}
function getPlayerDuration() {
  try {
    if (_html5VideoEl) return _html5VideoEl.duration || 0;
    if (_ytPlayer && typeof _ytPlayer.getDuration === 'function') return _ytPlayer.getDuration() || 0;
  } catch (e) {}
  return 0;
}
function playActiveMedia() {
  try {
    if (_html5VideoEl) { _html5VideoEl.play().catch(() => {}); return true; }
    if (_ytPlayer && typeof _ytPlayer.playVideo === 'function') { _ytPlayer.playVideo(); return true; }
  } catch (e) {}
  return false;
}
function pauseActiveMedia() {
  try {
    if (_html5VideoEl) { _html5VideoEl.pause(); return true; }
    if (_ytPlayer && typeof _ytPlayer.pauseVideo === 'function') { _ytPlayer.pauseVideo(); return true; }
  } catch (e) {}
  return false;
}
function setActiveMediaRate(rate) {
  try {
    if (_html5VideoEl) _html5VideoEl.playbackRate = rate;
    if (_ytPlayer && typeof _ytPlayer.setPlaybackRate === 'function') _ytPlayer.setPlaybackRate(rate);
  } catch (e) {}
}
function seekVideoTo(sec) {
  const target = Math.max(0, (sec || 0) - (videoSyncOffset || 0));
  _lastAutoPausedLine = -1;
  _pausedByHover = false;
  try {
    if (_html5VideoEl) {
      _html5VideoEl.currentTime = target;
      _html5VideoEl.play().catch(() => {});
      updateLiveSubtitleStage(target, _html5VideoEl.duration || 0);
      return;
    }
    if (_ytPlayer && typeof _ytPlayer.seekTo === 'function') {
      _ytPlayer.seekTo(target, true);
      if (typeof _ytPlayer.playVideo === 'function') _ytPlayer.playVideo();
      updateLiveSubtitleStage(target, getPlayerDuration());
      return;
    }
  } catch (e) {}
  // Even before YouTube finishes handshake, immediately sync visual highlight to that timestamp!
  updateLiveSubtitleStage(target, 0);
  showToast('Bấm Play trên video YouTube để phát tiếp từ mốc ' + formatClock(target));
}

function handleWordHoverStart(el, cue, autoSpeak) {
  const autoPauseHover = state.settings.videoAutoPauseHover !== false;
  if (autoPauseHover && videoIsPlaying) {
    _pausedByHover = true;
    pauseActiveMedia();
  }
  const word = el.dataset.word;
  const ctx = {
    pinyin: el.dataset.py || '',
    meaning: el.dataset.meaning || '',
    pos: el.dataset.pos || '',
    hsk: el.dataset.hsk || (_activeVideoRef?.hsk || 1),
    exHanzi: cue?.zh || '',
    exPinyin: cue?.pinyin || '',
    exVi: cue?.translation || '',
    onHide: () => {
      if (_pausedByHover && state.settings.videoAutoPauseHover !== false) {
        _pausedByHover = false;
        playActiveMedia();
      }
    }
  };
  if (window.WordPopover && typeof window.WordPopover.showForWord === 'function') {
    window.WordPopover.showForWord(el, word, ctx, autoSpeak);
  } else if (autoSpeak && window.AudioEngine) {
    window.AudioEngine.speak(word, { rate: 0.85 });
  }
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
  sc.onerror = () => { _ytApiLoading = false; };
  document.head.appendChild(sc);
}

function getAllVideos() {
  const base = window.DATA.videos || [];
  const custom = (state.customVideos || []).map(v => ({ ...v, _custom: true }));
  return [...custom, ...base];
}

function isVideoSynced(v) {
  return v.syncStatus === 'synced' || v.subtitleSource === 'youtube_real_cc' || (v.cueCount >= 10) || (v.lines && v.lines.length >= 10) || !!(state.customSubtitles && state.customSubtitles[v.id]?.length);
}

function getFilteredVideos() {
  let list = getAllVideos();
  const effLvl = videoLevelFilter !== 'all' ? videoLevelFilter : state.hskFilter;
  if (effLvl !== 'all') list = list.filter(v => String(v.hsk) === String(effLvl));
  if (videoTopicFilter !== 'all') list = list.filter(v => (v.topic || '') === videoTopicFilter);
  if (activeVideoLessonId !== 'all') {
    const lessons = (window.DATA.videoLessons && window.DATA.videoLessons.lessons) || [];
    const lObj = lessons.find(l => l.id === activeVideoLessonId);
    if (lObj && Array.isArray(lObj.videoIds)) {
      const idSet = new Set(lObj.videoIds);
      list = list.filter(v => idSet.has(v.id));
    }
  }
  if (videoCatFilter === 'custom') list = list.filter(v => v._custom);
  else if (videoCatFilter === 'synced') list = list.filter(v => isVideoSynced(v));
  else if (videoCatFilter === 'todo') list = list.filter(v => !(state.videosDone || []).includes(v.id));
  else if (videoCatFilter === 'done') list = list.filter(v => (state.videosDone || []).includes(v.id));
  else if (videoCatFilter === 'fav') list = list.filter(v => (state.favoriteVideos || []).includes(v.id));
  else if (videoCatFilter !== 'all') list = list.filter(v => v.category === videoCatFilter);
  if (videoSearchQuery.trim()) {
    const q = videoSearchQuery.trim().toLowerCase();
    list = list.filter(v =>
      (v.title || '').toLowerCase().includes(q) ||
      (v.channel || '').toLowerCase().includes(q) ||
      (v.topic || '').toLowerCase().includes(q) ||
      (v.summaryVi || '').toLowerCase().includes(q) ||
      (v.summaryZh || '').toLowerCase().includes(q)
    );
  }
  return list;
}

function getEffectiveLines(video) {
  const customSubs = (state.customSubtitles && state.customSubtitles[video.id]) || null;
  const raw = (Array.isArray(customSubs) && customSubs.length)
    ? customSubs
    : (_subsCache[video.id] || video.lines || []);
  return raw.map((r, i) => normalizeCue(r, i)).filter(Boolean);
}

async function ensureSubtitlesLoaded(video, onLoaded) {
  if (!video || !video.subtitleFile) return;
  if (_subsCache[video.id] || (state.customSubtitles && state.customSubtitles[video.id]?.length)) return;
  try {
    const res = await fetch(video.subtitleFile);
    if (!res.ok) return;
    const raw = await res.json();
    if (Array.isArray(raw) && raw.length) {
      _subsCache[video.id] = raw;
      if (typeof onLoaded === 'function' && _activeVideoRef && _activeVideoRef.id === video.id) {
        onLoaded(getEffectiveLines(video));
      }
    }
  } catch (e) {}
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
      if (videoIsPlaying) pauseActiveMedia();
      else playActiveMedia();
    } else if (e.key === '[' && lines.length) {
      seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0);
    } else if (e.key === ']' && lines.length) {
      seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0);
    } else if ((e.key === 'r' || e.key === 'R') && lines.length) {
      seekVideoTo(lines[videoActiveLineIdx >= 0 ? videoActiveLineIdx : 0].start || 0);
    }
  });
}

function renderVideoOverlayContent() {
  const ov = document.getElementById('vt-video-overlay');
  if (!ov) return;
  const lines = _activeLinesRef || [];
  const blind = videoStudyTab === 'listening' && !videoListeningPeek;
  if (!videoShowSubs || blind || !lines.length) {
    ov.classList.add('hidden');
    return;
  }
  const ln = videoActiveLineIdx >= 0 ? lines[videoActiveLineIdx] : lines[0];
  ov.classList.remove('hidden');
  ov.innerHTML = `
    ${videoShowPinyin && ln.pinyin ? `<div class="vt-ov-py">${escapeHtml(ln.pinyin)}</div>` : ''}
    <div class="vt-ov-zh font-hanzi">${escapeHtml(getDisplayHanzi(ln))}</div>
  `;
}

function renderRubyStageContent() {
  const stage = document.getElementById('vt-sub-stage-body');
  if (!stage) return;
  const lines = _activeLinesRef || [];
  if (!lines.length) {
    stage.innerHTML = `<div style="padding:12px 16px;border-radius:12px;background:var(--surface-2);border:1px dashed var(--border-strong);text-align:center">
      <div style="font-weight:700;font-size:0.88rem">⚠️ Chưa có phụ đề chuẩn</div>
      <div class="muted" style="font-size:0.78rem;margin:3px 0 8px">Video này chưa có transcript/SRT thật trên YouTube — hệ thống không bịa phụ đề giả.</div>
      <button type="button" id="vt-empty-srt-btn" class="btn btn-sm btn-primary">📄 Nạp file phụ đề .SRT / .VTT từ máy</button>
    </div>`;
    stage.querySelector('#vt-empty-srt-btn')?.addEventListener('click', () => {
      videoShowSrtBox = true;
      document.getElementById('vt-srt-panel')?.classList.remove('hidden');
      document.getElementById('vt-srt-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
    return;
  }
  const blind = videoStudyTab === 'listening' && !videoListeningPeek;
  if (blind) {
    stage.innerHTML = `
      <div style="padding:14px 18px;border-radius:12px;background:var(--surface-2);border:1px dashed var(--border-strong)">
        <div style="font-size:0.9rem;font-weight:700">🎧 Chế độ Luyện nghe (Đang ẩn phụ đề &amp; bản dịch)</div>
        <div class="muted" style="font-size:0.78rem;margin:4px 0 10px">Tập trung nghe âm thanh tiếng Trung gốc, sau đó bấm nút bên dưới để đối chiếu.</div>
        <button type="button" id="vt-peek-btn" class="btn btn-sm btn-primary">👁 Hé xem phụ đề câu này</button>
      </div>
    `;
    stage.querySelector('#vt-peek-btn')?.addEventListener('click', () => {
      videoListeningPeek = true;
      renderVideoOverlayContent();
      renderRubyStageContent();
    });
    return;
  }
  const ln = videoActiveLineIdx >= 0 ? lines[videoActiveLineIdx] : lines[0];
  const uiLang = typeof getLang === 'function' ? getLang() : 'vi';
  const transText = (uiLang === 'en' && ln.translationEn) ? ln.translationEn : ln.translation;

  stage.innerHTML = `
    ${videoShowSubs ? renderInteractiveWordBox(ln) : '<div class="muted" style="font-size:0.82rem">Đã ẩn phụ đề (Bật lại nút <strong>Subtitles</strong> bên dưới)</div>'}
    ${videoShowTrans && transText ? `<div class="vt-trans-vi">${escapeHtml(transText)}</div>` : ''}
    ${videoShowZhMean && ln.zhMean ? `<div class="vt-trans-zh font-hanzi">🇨🇳 ${escapeHtml(videoScript === 'hant' ? toTraditional(ln.zhMean) : ln.zhMean)}</div>` : ''}
  `;
  stage.querySelectorAll('.vt-word-chip').forEach(btn => {
    btn.addEventListener('mouseenter', () => handleWordHoverStart(btn, ln, false));
    btn.addEventListener('mouseleave', () => window.WordPopover?.scheduleHide?.());
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handleWordHoverStart(btn, ln, true);
    });
  });
}

function updateLiveSubtitleStage(curTime, totalDur) {
  const lines = _activeLinesRef || [];
  const adjTime = Math.max(0, (curTime || 0) + (videoSyncOffset || 0));
  // Binary / linear match with zero-flicker hold across brief silence pauses between cues
  let idx = lines.findIndex(l => adjTime >= l.start && adjTime < (l.end || l.start + 10));
  if (idx === -1 && lines.length) {
    if (adjTime < lines[0].start) idx = -1;
    else {
      // Hold the most recent spoken cue during short silence gaps instead of flashing back to line 0
      for (let i = lines.length - 1; i >= 0; i--) {
        if (adjTime >= lines[i].start) { idx = i; break; }
      }
    }
  }

  const clockEl = document.getElementById('vt-clock');
  if (clockEl) clockEl.textContent = `${formatClock(curTime)} / ${formatClock(totalDur || (lines.length ? lines[lines.length - 1].end : 0))}`;
  const statusEl = document.getElementById('vt-live-status');
  if (statusEl) {
    statusEl.innerHTML = videoIsPlaying
      ? '<span class="live-dot"></span> Đang đồng bộ theo thoại'
      : '⏸ Tạm dừng · Space để phát';
  }
  const pBtn = document.getElementById('vt-play-btn');
  if (pBtn) pBtn.textContent = videoIsPlaying ? '⏸' : '▶';

  // Pause after each line (Shadowing pause)
  if (videoPauseAfterLine && videoIsPlaying && videoActiveLineIdx >= 0 && lines[videoActiveLineIdx]) {
    const curEnd = lines[videoActiveLineIdx].end || (lines[videoActiveLineIdx].start + 10);
    if (adjTime >= curEnd - 0.15 && _lastAutoPausedLine !== videoActiveLineIdx) {
      _lastAutoPausedLine = videoActiveLineIdx;
      pauseActiveMedia();
      showToast('⏸ Tự dừng cuối câu để bạn nhại lại — bấm Space để tiếp tục!');
    }
  }

  if (idx !== videoActiveLineIdx) {
    videoActiveLineIdx = idx;
    if (videoStudyTab === 'listening') videoListeningPeek = false;
    if (idx !== _lastAutoPausedLine) _lastAutoPausedLine = -1;
    renderVideoOverlayContent();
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

function mountMediaPlayer(curr, lines) {
  stopVideoSync();
  _activeVideoRef = curr;
  _activeLinesRef = lines || [];
  videoActiveLineIdx = -1;
  _lastAutoPausedLine = -1;
  _html5VideoEl = null;
  try { if (_ytPlayer && typeof _ytPlayer.destroy === 'function') _ytPlayer.destroy(); } catch (e) {}
  _ytPlayer = null;

  const host = document.getElementById('yt-player-host');
  if (!host) return;

  // Keep the bottom video overlay inside .video-stage
  const overlayHtml = `<div id="vt-video-overlay" class="vt-video-overlay"></div>`;

  // Branch A: Direct HTML5 <video> file or URL
  if (curr.videoUrl) {
    host.innerHTML = `<video id="vt-html5-video" controls playsinline src="${escapeHtml(curr.videoUrl)}" style="position:absolute;inset:0;width:100%;height:100%;background:#000"></video>${overlayHtml}`;
    _html5VideoEl = document.getElementById('vt-html5-video');
    if (_html5VideoEl) {
      _html5VideoEl.playbackRate = videoSpeed || 1;
      _html5VideoEl.addEventListener('play', () => { videoIsPlaying = true; startRealtimeSyncLoop(); updateLiveSubtitleStage(_html5VideoEl.currentTime, _html5VideoEl.duration); });
      _html5VideoEl.addEventListener('pause', () => { videoIsPlaying = false; updateLiveSubtitleStage(_html5VideoEl.currentTime, _html5VideoEl.duration); });
      _html5VideoEl.addEventListener('timeupdate', () => {
        updateLiveSubtitleStage(_html5VideoEl.currentTime || 0, _html5VideoEl.duration || 0);
      });
      _html5VideoEl.addEventListener('error', () => {
        host.innerHTML = `<div class="vt-offline-box">⚠️ Không phát được tệp/link video trực tiếp này. Hãy kiểm tra lại đường dẫn MP4/WebM hoặc dùng phụ đề tương tác bên dưới.</div>`;
      });
    }
    return;
  }

  // Branch B: YouTube Embed (with graceful offline notice)
  if (!navigator.onLine) {
    host.innerHTML = `<div class="vt-offline-box">📡 Bạn đang ngoại tuyến (Offline) nên không thể tải trình phát YouTube. Bạn vẫn có thể học đầy đủ với phụ đề tương tác, tra từ điển và tải video MP4 cục bộ ở mục <strong>+ Thêm video</strong>!</div>${overlayHtml}`;
    return;
  }

  host.innerHTML = `<div id="yt-player-inner"></div>${overlayHtml}`;

  _ytFallbackTimer = setTimeout(() => {
    if (_ytPlayer || !document.getElementById('yt-player-inner')) return;
    const originParam = (location.protocol === 'http:' || location.protocol === 'https:')
      ? `&origin=${encodeURIComponent(location.origin)}` : '';
    const inner = document.getElementById('yt-player-inner');
    if (inner) {
      inner.outerHTML = `<iframe src="https://www.youtube.com/embed/${encodeURIComponent(curr.youtubeId)}?enablejsapi=1&rel=0&modestbranding=1&hl=zh-CN&cc_load_policy=1&cc_lang_pref=zh-Hans${originParam}"
        title="Chinese Immersion Video" referrerpolicy="strict-origin-when-cross-origin"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
    }
  }, 3500);

  ensureYtApi(() => {
    const inner = document.getElementById('yt-player-inner');
    if (!inner || window._activeView !== 'videos' || videoPageMode !== 'player') return;
    if (_ytFallbackTimer) { clearTimeout(_ytFallbackTimer); _ytFallbackTimer = null; }
    try {
      const playerVars = {
        enablejsapi: 1, rel: 0, modestbranding: 1,
        hl: 'zh-CN', cc_load_policy: (lines && lines.length) ? 0 : 1, cc_lang_pref: 'zh-Hans', playsinline: 1
      };
      if (location.protocol === 'http:' || location.protocol === 'https:') playerVars.origin = location.origin;
      _ytPlayer = new window.YT.Player('yt-player-inner', {
        videoId: curr.youtubeId, width: '100%', height: '100%', playerVars,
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
            try { updateLiveSubtitleStage(ev.target.getCurrentTime(), ev.target.getDuration()); } catch (e) {}
          },
          onError: () => {
            showToast('⚠️ Video YouTube hiện không khả dụng để nhúng — bạn có thể bấm "Mở trên YouTube ↗" hoặc học trực tiếp với phụ đề & TTS.');
          }
        }
      });
    } catch (e) {}
  });
}

/* Unified 150ms real-time sync directly from YT.Player.getCurrentTime() or HTML5 <video>.currentTime (zero self-counting timer) */
function startRealtimeSyncLoop() {
  if (_videoSyncTimer) clearInterval(_videoSyncTimer);
  _videoSyncTimer = setInterval(() => {
    if (window._activeView !== 'videos' || videoPageMode !== 'player') { stopVideoSync(); return; }
    let cur = 0, dur = 0;
    if (_html5VideoEl) {
      cur = _html5VideoEl.currentTime || 0;
      dur = _html5VideoEl.duration || 0;
    } else if (_ytPlayer && typeof _ytPlayer.getCurrentTime === 'function') {
      try { cur = _ytPlayer.getCurrentTime() || 0; dur = _ytPlayer.getDuration() || 0; } catch (e) { return; }
    } else {
      return;
    }

    if (videoLoopA >= 0 && _activeLinesRef[videoLoopA]) {
      const bIdx = videoLoopB >= videoLoopA ? videoLoopB : videoLoopA;
      const startT = Math.max(0, (_activeLinesRef[videoLoopA].start || 0) - videoSyncOffset);
      const endT = (_activeLinesRef[bIdx]?.end || (_activeLinesRef[bIdx]?.start || 0) + 10) - videoSyncOffset;
      if (cur >= endT || cur < Math.max(0, startT - 0.6)) {
        try {
          if (_html5VideoEl) _html5VideoEl.currentTime = startT;
          else if (_ytPlayer) _ytPlayer.seekTo(startT, true);
        } catch (e) {}
      }
    }
    updateLiveSubtitleStage(cur, dur);
  }, 150);
}

async function toggleVideoShadowMic(onUpdate) {
  if (_vidShadowRecording && _vidShadowRec) {
    try { _vidShadowRec.stop(); } catch (e) {}
    _vidShadowRecording = false;
    onUpdate();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('⚠️ Trình duyệt không hỗ trợ ghi âm micro (MediaRecorder). Bạn vẫn có thể nghe mẫu chậm để đọc theo!');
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
    showToast('⚠️ Chưa được cấp quyền Micro — hãy bật quyền Micro trên trình duyệt để luyện phát âm.');
  }
}

function buildClozeForLine(video, ln) {
  const kv = (video.keyVocab || []).find(w => ln.zh.includes(w.hanzi));
  let target = kv ? kv.hanzi : '';
  if (!target) {
    const cands = (ln.zh.match(/[\u4e00-\u9fff]{2}/g) || []);
    target = cands[Math.floor(cands.length / 2)] || ln.zh.slice(0, 2);
  }
  const dispTarget = videoScript === 'hant' ? toTraditional(target) : target;
  const dispFull = getDisplayHanzi(ln);
  const masked = dispFull.replace(dispTarget, ' ( _____ ) ');
  const pool = [...(video.keyVocab || []).map(w => w.hanzi), ...(window.DATA.vocab || []).filter(v => v.hsk <= (video.hsk || 3) && v.hanzi.length === target.length).slice(0, 30).map(v => v.hanzi)]
    .filter(w => w && w !== target)
    .map(w => videoScript === 'hant' ? toTraditional(w) : w);
  const dist = [...new Set(pool)].sort(() => 0.5 - Math.random()).slice(0, 3);
  const options = [dispTarget, ...dist].sort(() => 0.5 - Math.random());
  return { target: dispTarget, masked, options, ans: options.indexOf(dispTarget) };
}

/* Render Right-Hand Transcript Rows (Hoverable words + Click to seek!) */
function renderRightTranscriptPanel(curr, lines) {
  const listEl = document.getElementById('vt-sub-list');
  if (!listEl) return;
  const q = videoTranscriptQuery.trim().toLowerCase();
  const shown = lines.map((ln, idx) => ({ ln, idx })).filter(({ ln }) =>
    !q ||
    (ln.zh || '').toLowerCase().includes(q) ||
    getDisplayHanzi(ln).toLowerCase().includes(q) ||
    (ln.pinyin || '').toLowerCase().includes(q) ||
    (ln.translation || '').toLowerCase().includes(q)
  );

  // AB Display Mode: 0 = Hán + Dịch | 1 = Hán + Pinyin + Dịch | 2 = Chỉ Chữ Hán
  const showRowPy = (videoAbDisplayMode === 1);
  const showRowTrans = (videoAbDisplayMode !== 2) && videoShowTrans;

  listEl.innerHTML = shown.length ? shown.map(({ ln, idx }) => {
    const isLooped = videoLoopA >= 0 && idx >= videoLoopA && idx <= (videoLoopB >= videoLoopA ? videoLoopB : videoLoopA);
    return `
      <div class="vt-sub-row ${idx === videoActiveLineIdx ? 'active' : ''}" data-lidx="${idx}" data-seek="${ln.start || 0}" style="${isLooped ? 'outline:1.5px dashed var(--gold);' : ''}">
        <div class="vt-sub-time">${formatClock(ln.start)}</div>
        <div style="flex:1;min-width:0;padding-right:48px">
          <div class="vt-sub-zh font-hanzi">${renderSidebarClickableHanzi(ln)}</div>
          ${showRowPy && ln.pinyin ? `<div class="vt-sub-py">${escapeHtml(ln.pinyin)}</div>` : ''}
          ${showRowTrans && ln.translation ? `<div class="vt-sub-vi">${escapeHtml(ln.translation)}</div>` : ''}
        </div>
        <div class="vt-row-actions">
          <button type="button" class="vt-row-dot vt-r-loop ${isLooped ? 'active' : ''}" data-lidx="${idx}" title="Lặp câu này">🔁</button>
          <button type="button" class="vt-row-dot vt-r-speak" data-speak="${escapeHtml(ln.zh)}" title="Nghe đọc chậm">🔊</button>
          <button type="button" class="vt-row-dot vt-r-shadow" data-lidx="${idx}" title="Luyện phát âm câu này">🎤</button>
        </div>
      </div>
    `;
  }).join('') : `<div class="muted" style="padding:18px;text-align:center">${videoTranscriptQuery ? `Không tìm thấy dòng phụ đề khớp với "${escapeHtml(videoTranscriptQuery)}".` : '⚠️ <strong>Chưa có phụ đề chuẩn</strong> — Video này chưa có transcript thật trên YouTube. Bấm nút <strong>📄</strong> để nạp file <code>.SRT</code> / <code>.VTT</code> từ máy.'}</div>`;

  // Fast event delegation (handles 400+ cues smoothly with zero lag!)
  if (!listEl._delegated) {
    listEl._delegated = true;
    listEl.addEventListener('mouseover', (e) => {
      const wEl = e.target.closest('.vt-sb-word');
      if (!wEl) return;
      const row = wEl.closest('.vt-sub-row');
      const idx = row ? parseInt(row.dataset.lidx, 10) : -1;
      handleWordHoverStart(wEl, _activeLinesRef[idx], false);
    });
    listEl.addEventListener('mouseout', (e) => {
      if (e.target.closest('.vt-sb-word')) window.WordPopover?.scheduleHide?.();
    });
    listEl.addEventListener('click', (e) => {
      const wEl = e.target.closest('.vt-sb-word');
      if (wEl) {
        e.stopPropagation();
        const row = wEl.closest('.vt-sub-row');
        const idx = row ? parseInt(row.dataset.lidx, 10) : -1;
        handleWordHoverStart(wEl, _activeLinesRef[idx], true);
        return;
      }
      const loopBtn = e.target.closest('.vt-r-loop');
      if (loopBtn) {
        e.stopPropagation();
        const idx = parseInt(loopBtn.dataset.lidx, 10);
        if (videoLoopA === idx && videoLoopB === idx) { videoLoopA = -1; videoLoopB = -1; showToast('Đã tắt lặp câu'); }
        else { videoLoopA = idx; videoLoopB = idx; seekVideoTo(_activeLinesRef[idx]?.start || 0); showToast(`🔁 Đang lặp câu #${idx + 1}`); }
        renderRightTranscriptPanel(_activeVideoRef, _activeLinesRef);
        return;
      }
      const spkBtn = e.target.closest('.vt-r-speak');
      if (spkBtn) {
        e.stopPropagation();
        window.AudioEngine.speak(spkBtn.dataset.speak, { rate: 0.85, btn: spkBtn });
        return;
      }
      const shBtn = e.target.closest('.vt-r-shadow');
      if (shBtn) {
        e.stopPropagation();
        videoShadowIdx = parseInt(shBtn.dataset.lidx, 10);
        videoStudyTab = 'pronunciation';
        document.querySelectorAll('.vt-mode-pill').forEach(p => p.classList.toggle('active', p.dataset.vtab === 'pronunciation'));
        renderTheaterModeArea(_activeVideoRef, _activeLinesRef);
        return;
      }
      const row = e.target.closest('.vt-sub-row');
      if (row) seekVideoTo(parseFloat(row.dataset.seek) || 0);
    });
  }
}

function renderTheaterModeArea(curr, lines) {
  const modeBox = document.getElementById('vt-mode-interactive');
  const bottomCard = document.getElementById('vt-bottom-card');
  if (!modeBox || !bottomCard) return;

  renderVideoOverlayContent();
  renderRubyStageContent();

  if (videoStudyTab === 'shadowing') {
    modeBox.classList.add('hidden');
    modeBox.innerHTML = '';
    bottomCard.classList.remove('hidden');
    renderBottomTabsCard(curr, lines);
    return;
  }

  modeBox.classList.remove('hidden');
  bottomCard.classList.add('hidden');

  if (videoStudyTab === 'pronunciation') {
    if (!lines.length) { modeBox.innerHTML = `<div class="muted">Chưa có phụ đề cho chế độ Pronunciation.</div>`; return; }
    videoShadowIdx = Math.max(0, Math.min(lines.length - 1, videoShadowIdx));
    const ln = lines[videoShadowIdx];
    const hasZhVoice = !!(window.AudioEngine && window.AudioEngine.findChineseVoice && window.AudioEngine.findChineseVoice());
    modeBox.innerHTML = `
      <div class="row-between mb-2">
        <span class="badge badge-green">🎤 Pronunciation · Câu ${videoShadowIdx + 1} / ${lines.length}</span>
        <span class="muted" style="font-size:0.75rem">${formatClock(ln.start)} → ${formatClock(ln.end)}</span>
      </div>
      ${!hasZhVoice ? `<div class="feedback-box mb-2" style="background:var(--gold-soft);color:var(--gold);font-size:0.78rem">⚠️ Trình duyệt chưa có giọng <code>zh-CN</code> cài sẵn — hệ thống sẽ dùng âm thanh dự phòng hoặc đoạn video gốc.</div>` : ''}
      <div style="text-align:center;padding:10px 6px">
        ${renderInteractiveWordBox(ln)}
        ${ln.translation ? `<div class="vt-trans-vi" style="font-size:0.95rem">${escapeHtml(ln.translation)}</div>` : ''}
      </div>
      <div class="row mt-2" style="justify-content:center;gap:8px;flex-wrap:wrap">
        <button id="vsh-play-vid" class="btn btn-sm btn-primary">▶ Nghe trong video</button>
        <button id="vsh-speak-slow" class="btn btn-sm btn-ghost">🔊 Nghe mẫu 0.85x</button>
        <button id="vsh-rec-btn" class="btn btn-sm ${_vidShadowRecording ? 'btn-danger' : 'btn-accent'}">${_vidShadowRecording ? '⏹ Dừng ghi âm' : '🎙️ Ghi âm & So sánh (+8 XP)'}</button>
      </div>
      ${_vidShadowUrl ? `<div class="mt-2" style="text-align:center"><audio controls src="${_vidShadowUrl}" style="height:34px;max-width:320px"></audio></div>` : ''}
      <div class="row-between mt-3 pt-2" style="border-top:1px solid var(--border)">
        <button id="vsh-prev" class="btn btn-sm btn-ghost" ${videoShadowIdx <= 0 ? 'disabled' : ''}>← Câu trước</button>
        <button id="vsh-next" class="btn btn-sm btn-primary" ${videoShadowIdx >= lines.length - 1 ? 'disabled' : ''}>Câu tiếp theo →</button>
      </div>
    `;
    modeBox.querySelectorAll('.vt-word-chip').forEach(btn => {
      btn.addEventListener('mouseenter', () => handleWordHoverStart(btn, ln, false));
      btn.addEventListener('mouseleave', () => window.WordPopover?.scheduleHide?.());
      btn.addEventListener('click', (e) => { e.stopPropagation(); handleWordHoverStart(btn, ln, true); });
    });
    modeBox.querySelector('#vsh-play-vid').onclick = () => { videoLoopA = videoShadowIdx; videoLoopB = videoShadowIdx; seekVideoTo(ln.start || 0); };
    modeBox.querySelector('#vsh-speak-slow').onclick = (e) => window.AudioEngine.speak(ln.zh, { rate: 0.85, btn: e.currentTarget });
    modeBox.querySelector('#vsh-rec-btn').onclick = () => toggleVideoShadowMic(() => renderTheaterModeArea(curr, lines));
    modeBox.querySelector('#vsh-prev').onclick = () => { videoShadowIdx--; renderTheaterModeArea(curr, lines); };
    modeBox.querySelector('#vsh-next').onclick = () => { videoShadowIdx++; renderTheaterModeArea(curr, lines); };
  } else if (videoStudyTab === 'listening') {
    if (!lines.length) { modeBox.innerHTML = `<div class="muted">Chưa có phụ đề cho chế độ Listening.</div>`; return; }
    videoDictIdx = Math.max(0, Math.min(lines.length - 1, videoDictIdx));
    const ln = lines[videoDictIdx];
    const cloze = buildClozeForLine(curr, ln);
    const solvedKey = `${curr.id}_${videoDictIdx}`;
    const isSolved = !!videoDictSolved[solvedKey];
    modeBox.innerHTML = `
      <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
        <span class="badge badge-gold">🎧 Listening &amp; Dictation · Câu ${videoDictIdx + 1} / ${lines.length}</span>
        <div class="subtabs">
          <button class="subtab ${videoDictSubMode === 'cloze' ? 'active' : ''}" data-dsub="cloze">Điền khuyết (Cloze)</button>
          <button class="subtab ${videoDictSubMode === 'type' ? 'active' : ''}" data-dsub="type">Gõ Pinyin / Hán tự</button>
        </div>
      </div>
      <div class="row mb-2" style="justify-content:center;gap:8px">
        <button id="vd-play-vid" class="btn btn-sm btn-primary">▶ Nghe đoạn video</button>
        <button id="vd-speak-slow" class="btn btn-sm btn-ghost">🔊 Đọc chậm 0.8x</button>
        <button id="vd-hint-btn" class="btn btn-sm btn-ghost">💡 Gợi ý dịch</button>
      </div>
      <div id="vd-hint-box" class="muted hidden mb-2" style="text-align:center;font-size:0.84rem">🇻🇳 ${escapeHtml(ln.translation || '')}</div>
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
      <div id="vd-fb" class="feedback-box ${isSolved ? 'ok' : 'hidden'} mt-2">${isSolved ? `✓ Đã hoàn thành: ${escapeHtml(getDisplayHanzi(ln))} (${escapeHtml(ln.pinyin)})` : ''}</div>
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
      fb.textContent = `${ok ? '✓ Chính xác (+10 XP)! ' : '✕ Chưa đúng. '}${getDisplayHanzi(ln)} (${ln.pinyin}) — ${ln.translation}`;
      if (ok && !videoDictSolved[solvedKey]) { videoDictSolved[solvedKey] = true; addXp(10); recordStudyActivity(1); saveState(); }
    });
    modeBox.querySelector('#vd-type-check')?.addEventListener('click', () => {
      const val = normVideoPinyin(modeBox.querySelector('#vd-type-inp').value);
      if (!val) return;
      const tPy = normVideoPinyin(ln.pinyin), tZh = normVideoPinyin(ln.zh);
      const ok = val === tPy || val === tZh || (tPy && tPy.includes(val) && val.length >= Math.floor(tPy.length * 0.75));
      playFxTone(ok);
      const fb = modeBox.querySelector('#vd-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'} mt-2`;
      fb.textContent = `${ok ? '✓ Chuẩn xác (+10 XP)! ' : 'Gần đúng rồi! '}Đáp án: ${getDisplayHanzi(ln)} (${ln.pinyin}) — ${ln.translation}`;
      if (ok && !videoDictSolved[solvedKey]) { videoDictSolved[solvedKey] = true; addXp(10); recordStudyActivity(1); saveState(); }
    });
    modeBox.querySelector('#vd-prev').onclick = () => { videoDictIdx--; renderTheaterModeArea(curr, lines); };
    modeBox.querySelector('#vd-next').onclick = () => { videoDictIdx++; renderTheaterModeArea(curr, lines); };
  } else {
    // Exercises tab -> open Quiz + auto-generated dialogue exercises directly
    videoBottomTab = 'quiz';
    modeBox.classList.add('hidden');
    bottomCard.classList.remove('hidden');
    renderBottomTabsCard(curr, lines);
  }
}

function buildExercisesForVideo(curr, lines) {
  if (Array.isArray(curr.quiz) && curr.quiz.length) return curr.quiz;
  // Auto-generate exercises directly from video dialogue lines (for custom videos)
  const generated = [];
  for (let i = 0; i < Math.min(3, lines.length); i++) {
    const ln = lines[i];
    if (!ln.translation) continue;
    const others = lines.filter((_, j) => j !== i && _.translation).map(x => x.translation).slice(0, 3);
    if (others.length < 1) continue;
    const opts = [ln.translation, ...others].sort(() => 0.5 - Math.random());
    generated.push({
      q: `Câu "${getDisplayHanzi(ln)}" có nghĩa là gì?`,
      options: opts,
      ans: opts.indexOf(ln.translation),
      exp: `${getDisplayHanzi(ln)} (${ln.pinyin}) = ${ln.translation}`
    });
  }
  return generated;
}

function renderBottomTabsCard(curr, lines) {
  const card = document.getElementById('vt-bottom-card');
  if (!card) return;
  const keyVocab = curr.keyVocab || [];
  const quiz = buildExercisesForVideo(curr, lines);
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
          ${curr.summaryZh ? `<div class="font-hanzi mt-1"><strong>🇨🇳 内容简介：</strong><span class="muted">${escapeHtml(videoScript === 'hant' ? toTraditional(curr.summaryZh) : curr.summaryZh)}</span></div>` : ''}
        </div>` : ''}
      <textarea id="vid-note-area" class="input" rows="3" placeholder="Ghi chú từ mới, cấu trúc hay hoặc câu thoại tâm đắc...">${escapeHtml(savedNote)}</textarea>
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
              <div class="row" style="gap:6px"><strong class="font-hanzi" style="font-size:1.02rem">${escapeHtml(videoScript === 'hant' ? toTraditional(w.hanzi) : w.hanzi)}</strong><span style="color:var(--primary);font-size:0.78rem;font-weight:600">${escapeHtml(w.pinyin)}</span></div>
              <div style="font-size:0.8rem;color:var(--text-2)">🇻🇳 ${escapeHtml(w.vi)}</div>
              ${w.zhDef ? `<div class="font-hanzi muted" style="font-size:0.74rem">🇨🇳 ${escapeHtml(videoScript === 'hant' ? toTraditional(w.zhDef) : w.zhDef)}</div>` : ''}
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
            <div class="font-hanzi" style="font-weight:700;font-size:0.9rem;color:var(--primary)">${escapeHtml(videoScript === 'hant' ? toTraditional(g.pattern) : g.pattern)}</div>
            <div class="muted" style="font-size:0.8rem;margin-top:2px">${escapeHtml(g.meaning)}</div>
            ${g.example ? `<div class="font-hanzi" style="font-size:0.84rem;margin-top:4px">Ví dụ: <strong>${escapeHtml(videoScript === 'hant' ? toTraditional(g.example) : g.example)}</strong></div>` : ''}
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
      </div>` : `<p class="muted">Hãy nạp phụ đề có bản dịch để hệ thống tự sinh bài tập nhanh cho video này.</p>`;
  }

  card.innerHTML = `
    <div class="row-between" style="flex-wrap:wrap;gap:8px">
      <div class="vt-bottom-tabs" style="margin-bottom:0;border-bottom:0">
        <button type="button" class="vt-btab ${videoBottomTab === 'notes' ? 'active' : ''}" data-btab="notes">📝 Ghi chú</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'vocab' ? 'active' : ''}" data-btab="vocab">⭐ Từ vựng (${keyVocab.length})</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'grammar' ? 'active' : ''}" data-btab="grammar">📐 Ngữ pháp</button>
        <button type="button" class="vt-btab ${videoBottomTab === 'quiz' ? 'active' : ''}" data-btab="quiz">🎯 Bài tập (${quiz.length})</button>
      </div>
      ${curr.youtubeId ? `<a class="chip-btn" style="text-decoration:none;font-size:0.74rem" href="https://www.youtube.com/watch?v=${encodeURIComponent(curr.youtubeId)}" target="_blank" rel="noopener">Mở trên YouTube ↗</a>` : ''}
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
    state.customVocab.unshift({ id: 'cv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), hsk: curr.hsk || 1, topic: 'Từ lưu ngoài', hanzi: hz, pinyin: py, meaning: vi, pos: 'Video', savedAt: Date.now() });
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

/* ==================== MAIN THEATER VIEW ==================== */
function renderVideoTheater(el, curr) {
  videoLoopA = -1; videoLoopB = -1;
  videoActiveLineIdx = -1; videoSyncOffset = 0;
  videoShowSrtBox = false; videoShowSettingsBox = false;
  videoShowTrSearch = false; videoTranscriptQuery = '';
  videoShadowIdx = 0; videoDictIdx = 0; videoListeningPeek = false;
  videoScript = state.settings.videoScript || 'hans';
  videoSubScale = Number(state.settings.videoSubSize) || 1;
  const lines = getEffectiveLines(curr);
  const isFav = (state.favoriteVideos || []).includes(curr.id);
  const hasCustomSubs = !!(state.customSubtitles && state.customSubtitles[curr.id]?.length);
  const needsLazyLoad = !lines.length && !!curr.subtitleFile && !hasCustomSubs;
  const totalCueHint = lines.length || curr.cueCount || 0;
  const autoPauseHover = state.settings.videoAutoPauseHover !== false;
  const abLabels = ['Hán+Dịch', 'Hán+Py+Dịch', 'Chỉ Hán'];

  el.innerHTML = `
    <!-- Top Bar: ← Back + Truncated Title | 4 Tactile Mode Pills -->
    <div class="vt-topbar">
      <div class="vt-title-group">
        <button type="button" id="vt-back-lib" class="vt-back-btn" title="Quay lại thư viện video" aria-label="Quay lại">←</button>
        <div style="min-width:0">
          <h2 class="vt-title-text" title="${escapeHtml(curr.title)}">${escapeHtml(curr.title)}</h2>
          <div id="vt-meta-subline" class="muted" style="font-size:0.73rem">HSK ${curr.hsk} · ${escapeHtml(curr.topic || 'Giao tiếp')} · 📺 ${escapeHtml(curr.channel || 'Video')} · ${hasCustomSubs ? `📄 ${totalCueHint} câu (.SRT/.VTT đã nạp)` : (isVideoSynced(curr) ? `✅ Full Sync Sub · ${totalCueHint} câu lời thoại thực` : '⚠️ Chưa có phụ đề chuẩn (bấm 📄 để nạp .SRT/.VTT)')}</div>
        </div>
      </div>
      <div class="vt-mode-tabs">
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'shadowing' ? 'active' : ''}" data-vtab="shadowing">🎬 Shadowing</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'pronunciation' ? 'active' : ''}" data-vtab="pronunciation">🎤 Pronunciation</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'listening' ? 'active' : ''}" data-vtab="listening">🎧 Listening</button>
        <button type="button" class="vt-mode-pill ${videoStudyTab === 'exercises' ? 'active' : ''}" data-vtab="exercises">📋 Exercises</button>
      </div>
    </div>

    <!-- Optional .SRT / .VTT / .JSON Cue Importer -->
    <div id="vt-srt-panel" class="card hidden mb-3" style="padding:14px">
      <div class="row-between mb-2" style="flex-wrap:wrap;gap:8px">
        <strong style="font-size:0.88rem">📄 Nhập phụ đề thực (.SRT / .VTT / JSON cue chuẩn)</strong>
        <label class="btn btn-sm btn-primary" style="cursor:pointer">
          ⬆ Chọn file .SRT / .VTT / .JSON
          <input id="vid-srt-file" type="file" accept=".srt,.vtt,.json,.txt" class="hidden" />
        </label>
      </div>
      <textarea id="vid-srt-text" class="input" rows="3" placeholder="Dán nội dung .SRT / .VTT, mảng JSON [{start,end,zh,pinyin,translation}] hoặc '00:05 你好 | Nǐ hǎo | Xin chào'..."></textarea>
      <div id="vt-srt-err" class="feedback-box err hidden mt-2" style="font-size:0.8rem"></div>
      <div class="row mt-2" style="gap:8px">
        <button id="vid-srt-apply" class="btn btn-sm btn-primary">✓ Áp dụng phụ đề</button>
        ${hasCustomSubs ? `<button id="vid-srt-reset" class="btn btn-sm btn-ghost">↺ Phụ đề mặc định</button>` : ''}
      </div>
    </div>

    <!-- Optional Video Settings Drawer -->
    <div id="vt-settings-panel" class="card hidden mb-3" style="padding:14px">
      <div class="row-between mb-2">
        <strong style="font-size:0.88rem">⚙️ Cài đặt phát &amp; Phụ đề</strong>
        <button type="button" id="vt-set-close" class="btn btn-sm btn-ghost">Đóng</button>
      </div>
      <div class="grid grid-2" style="gap:10px;font-size:0.84rem">
        <div class="row-between">
          <span>Tốc độ phát</span>
          <select id="vt-speed-sel" class="select" style="width:110px">
            ${[0.5, 0.75, 1, 1.25, 1.5].map(r => `<option value="${r}" ${videoSpeed === r ? 'selected' : ''}>${r}x</option>`).join('')}
          </select>
        </div>
        <div class="row-between">
          <span>Cỡ chữ phụ đề</span>
          <select id="vt-size-sel" class="select" style="width:110px">
            <option value="0.88" ${videoSubScale === 0.88 ? 'selected' : ''}>Nhỏ gọn</option>
            <option value="1" ${videoSubScale === 1 ? 'selected' : ''}>Tiêu chuẩn</option>
            <option value="1.18" ${videoSubScale === 1.18 ? 'selected' : ''}>Lớn rõ</option>
          </select>
        </div>
        <label class="row-between" style="cursor:pointer">
          <span>Tự dừng video khi di chuột vào từ</span>
          <input id="vt-set-hover-pause" type="checkbox" ${autoPauseHover ? 'checked' : ''} />
        </label>
        <label class="row-between" style="cursor:pointer">
          <span>Tự dừng cuối mỗi câu (Shadowing)</span>
          <input id="vt-set-pause-line" type="checkbox" ${videoPauseAfterLine ? 'checked' : ''} />
        </label>
        <label class="row-between" style="cursor:pointer">
          <span>Tự cuộn danh sách phụ đề</span>
          <input id="vt-set-autoscroll" type="checkbox" ${videoAutoScroll ? 'checked' : ''} />
        </label>
        <label class="row-between" style="cursor:pointer">
          <span>Hiện giải thích tiếng Trung (🇨🇳)</span>
          <input id="vt-set-zhmean" type="checkbox" ${videoShowZhMean ? 'checked' : ''} />
        </label>
      </div>
    </div>

    <!-- Main Split-Pane: 64% Left Video + Interactive Word Box | 36% Right Subtitles Sidebar -->
    <div id="vt-workspace" class="vt-workspace ${videoFocusMode ? 'focus-mode' : ''}" style="--vt-sub-scale:${videoSubScale}">
      <div class="vt-left-col">
        <!-- 16:9 Media Stage + Bottom Video Overlay -->
        <div id="yt-player-host" class="video-stage"></div>

        <!-- Interactive Word Box + Translation directly below video -->
        <div class="vt-sub-stage">
          <div id="vt-sub-stage-body" style="width:100%;display:flex;flex-direction:column;align-items:center"></div>
          <div class="vt-stage-meta">
            <span id="vt-live-status" class="live-status-pill">⏸ Tạm dừng · Space để phát</span>
            <span id="vt-clock" class="muted" style="font-size:0.74rem;font-weight:700">0:00 / 0:00</span>
            <button type="button" id="vt-prev-ln" class="vt-icon-sq" style="width:26px;height:26px" title="Câu trước ([)">⏮</button>
            <button type="button" id="vt-play-btn" class="vt-icon-sq" style="width:26px;height:26px" title="Phát / Tạm dừng (Space)">▶</button>
            <button type="button" id="vt-next-ln" class="vt-icon-sq" style="width:26px;height:26px" title="Câu tiếp (])">⏭</button>
            <button type="button" id="vt-off-m" class="chip-btn" style="padding:2px 6px;font-size:0.68rem" title="Lùi phụ đề 0.5s">-0.5s</button>
            <span id="vt-off-val" class="muted" style="font-size:0.68rem">0.0s</span>
            <button type="button" id="vt-off-p" class="chip-btn" style="padding:2px 6px;font-size:0.68rem" title="Tiến phụ đề 0.5s">+0.5s</button>
          </div>
        </div>

        <!-- Bottom Action Toolbar (Matches Design: Left Subtitles/Translation/简繁 | Right Icons) -->
        <div class="vt-toolbar">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <button type="button" id="vt-tg-subs" class="vt-pill-toggle ${videoShowSubs ? 'on' : ''}">💬 Subtitles</button>
            <button type="button" id="vt-tg-trans" class="vt-pill-toggle ${videoShowTrans ? 'on' : ''}">🌐 Translation</button>
            <div class="vt-script-group" role="group" aria-label="Giản thể / Phồn thể">
              <button type="button" id="vt-script-hans" class="vt-script-btn ${videoScript === 'hans' ? 'active' : ''}" title="Chữ Giản thể (简体)">简</button>
              <button type="button" id="vt-script-hant" class="vt-script-btn ${videoScript === 'hant' ? 'active' : ''}" title="Chữ Phồn thể (繁體)">繁</button>
            </div>
          </div>
          <div class="row" style="gap:5px;flex-wrap:wrap">
            <button type="button" id="vt-fav-btn" class="vt-icon-sq ${isFav ? 'active' : ''}" title="Lưu yêu thích">${isFav ? '♥' : '♡'}</button>
            <button type="button" id="vt-dl-srt" class="vt-icon-sq" title="Tải file phụ đề .SRT">⬇</button>
            <button type="button" id="vt-loop-cur" class="vt-icon-sq" title="Tự lặp lại câu đang phát">🔁</button>
            <button type="button" id="vt-srt-btn" class="vt-icon-sq" title="Nhập file phụ đề .SRT / .VTT / .JSON">📄</button>
            <button type="button" id="vt-settings-btn" class="vt-icon-sq" title="Cài đặt tốc độ, cỡ chữ & tự dừng khi hover">⚙️</button>
            <button type="button" id="vt-focus-btn" class="vt-icon-sq danger ${videoFocusMode ? 'active' : ''}" title="Ẩn / Hiện bảng phụ đề">✕</button>
            ${curr._custom ? `<button type="button" id="vt-del-custom" class="vt-icon-sq danger" title="Xóa video tự thêm">🗑</button>` : ''}
          </div>
        </div>

        <!-- Mode Interactive Box (Pronunciation / Listening) -->
        <div id="vt-mode-interactive" class="card hidden mt-3"></div>

        <!-- Bottom Tabbed Card (Notes · Vocab · Grammar · Exercises) -->
        <div id="vt-bottom-card" class="card mt-3"></div>
      </div>

      <!-- Right-Hand Full-Height Synced Subtitles Sidebar -->
      <aside class="vt-right-col">
        <div class="vt-sub-header">
          <div class="row" style="gap:6px">
            <strong style="font-size:0.94rem">Subtitles</strong>
            <span class="vt-verified-badge" title="${hasCustomSubs ? 'Phụ đề .SRT/.VTT/.JSON do bạn nạp' : 'Phụ đề biên soạn học tập — bấm 📄 để nạp file .SRT/.VTT chuẩn từ video'}">✓</span>
          </div>
          <div class="row" style="gap:5px">
            <button type="button" id="vt-tr-search-btn" class="vt-icon-sq" title="Tìm từ trong lời thoại">🔍</button>
            <button type="button" id="vt-tr-dl-btn" class="vt-icon-sq" title="Tải xuống phụ đề .SRT">⬇</button>
            <button type="button" id="vt-ab-btn" class="vt-icon-sq" title="Đổi chế độ hiển thị: ${abLabels[videoAbDisplayMode]}" style="font-size:0.7rem">AB</button>
            <button type="button" id="vt-close-right" class="vt-icon-sq danger" title="Đóng cột phụ đề">×</button>
          </div>
        </div>
        <div id="vt-tr-search-wrap" class="hidden" style="padding:8px 10px;border-bottom:1px solid var(--border)">
          <input id="vt-tr-search-inp" class="input" style="padding:6px 10px;font-size:0.8rem" placeholder="Tìm chữ Hán, Pinyin hoặc nghĩa..." />
        </div>
        <div id="vt-sub-list" class="vt-sub-list"></div>
      </aside>
    </div>
  `;

  mountMediaPlayer(curr, lines);
  renderVideoOverlayContent();
  renderRubyStageContent();
  renderRightTranscriptPanel(curr, lines);
  renderTheaterModeArea(curr, lines);
  bindVideoKeyboardShortcuts();

  // Lazy-load per-video subtitle JSON if not cached yet (keeps initial page load ultra fast!)
  if (needsLazyLoad) {
    const sbList = document.getElementById('vt-sub-list');
    if (sbList) sbList.innerHTML = `<div class="muted" style="padding:24px;text-align:center">⏳ Đang tải ${totalCueHint || ''} câu phụ đề đồng bộ thực...</div>`;
    ensureSubtitlesLoaded(curr, (loadedLines) => {
      _activeLinesRef = loadedLines;
      videoActiveLineIdx = -1;
      renderVideoOverlayContent();
      renderRubyStageContent();
      renderRightTranscriptPanel(curr, loadedLines);
      renderTheaterModeArea(curr, loadedLines);
      const ml = document.getElementById('vt-meta-subline');
      if (ml) ml.textContent = `HSK ${curr.hsk} · ${curr.topic || 'Giao tiếp'} · 📺 ${curr.channel || 'Video'} · ✅ Full Sync Sub · ${loadedLines.length} câu lời thoại thực`;
    });
  }

  el.querySelector('#vt-back-lib').onclick = () => { stopVideoSync(); videoPageMode = 'library'; renderVideos(); };
  el.querySelectorAll('.vt-mode-pill').forEach(b => b.onclick = () => {
    videoStudyTab = b.dataset.vtab;
    videoListeningPeek = false;
    el.querySelectorAll('.vt-mode-pill').forEach(p => p.classList.toggle('active', p.dataset.vtab === videoStudyTab));
    renderTheaterModeArea(curr, lines);
  });

  // Left toolbar pills: Subtitles, Translation, 简/繁
  el.querySelector('#vt-tg-subs').onclick = (e) => {
    videoShowSubs = !videoShowSubs;
    e.currentTarget.classList.toggle('on', videoShowSubs);
    renderVideoOverlayContent();
    renderRubyStageContent();
  };
  el.querySelector('#vt-tg-trans').onclick = (e) => {
    videoShowTrans = !videoShowTrans;
    e.currentTarget.classList.toggle('on', videoShowTrans);
    renderRubyStageContent();
    renderRightTranscriptPanel(curr, lines);
  };
  const setScript = (sc) => {
    videoScript = sc;
    state.settings.videoScript = sc;
    saveState();
    el.querySelector('#vt-script-hans').classList.toggle('active', sc === 'hans');
    el.querySelector('#vt-script-hant').classList.toggle('active', sc === 'hant');
    renderVideoOverlayContent();
    renderRubyStageContent();
    renderRightTranscriptPanel(curr, lines);
    renderTheaterModeArea(curr, lines);
    showToast(sc === 'hant' ? 'Đã chuyển sang chữ Phồn thể (繁體)' : 'Đã chuyển sang chữ Giản thể (简体)');
  };
  el.querySelector('#vt-script-hans').onclick = () => setScript('hans');
  el.querySelector('#vt-script-hant').onclick = () => setScript('hant');

  // Playback transport
  el.querySelector('#vt-play-btn').onclick = () => { if (videoIsPlaying) pauseActiveMedia(); else playActiveMedia(); };
  el.querySelector('#vt-prev-ln').onclick = () => { if (lines.length) seekVideoTo(lines[Math.max(0, (videoActiveLineIdx > 0 ? videoActiveLineIdx - 1 : 0))].start || 0); };
  el.querySelector('#vt-next-ln').onclick = () => { if (lines.length) seekVideoTo(lines[Math.min(lines.length - 1, Math.max(0, videoActiveLineIdx + 1))].start || 0); };
  const updOff = (d) => {
    videoSyncOffset = Math.round((videoSyncOffset + d) * 10) / 10;
    const ov = document.getElementById('vt-off-val');
    if (ov) ov.textContent = `${videoSyncOffset > 0 ? '+' : ''}${videoSyncOffset.toFixed(1)}s`;
  };
  el.querySelector('#vt-off-m').onclick = () => updOff(-0.5);
  el.querySelector('#vt-off-p').onclick = () => updOff(0.5);

  // Right toolbar icons
  el.querySelector('#vt-fav-btn').onclick = (e) => {
    if (!Array.isArray(state.favoriteVideos)) state.favoriteVideos = [];
    const idx = state.favoriteVideos.indexOf(curr.id);
    if (idx >= 0) { state.favoriteVideos.splice(idx, 1); e.currentTarget.textContent = '♡'; e.currentTarget.classList.remove('active'); }
    else { state.favoriteVideos.push(curr.id); e.currentTarget.textContent = '♥'; e.currentTarget.classList.add('active'); showToast('❤️ Đã lưu vào Yêu thích!'); }
    saveState();
  };
  el.querySelector('#vt-dl-srt').onclick = () => exportLinesAsSrt(curr, lines);
  el.querySelector('#vt-tr-dl-btn').onclick = () => exportLinesAsSrt(curr, lines);
  el.querySelector('#vt-loop-cur').onclick = (e) => {
    if (!lines.length) return;
    const curIdx = videoActiveLineIdx >= 0 ? videoActiveLineIdx : 0;
    if (videoLoopA >= 0) {
      videoLoopA = -1; videoLoopB = -1;
      e.currentTarget.classList.remove('active');
      showToast('Đã tắt tự lặp câu');
    } else {
      videoLoopA = curIdx; videoLoopB = curIdx;
      e.currentTarget.classList.add('active');
      seekVideoTo(lines[curIdx].start || 0);
      showToast(`🔁 Đang tự lặp câu #${curIdx + 1}`);
    }
    renderRightTranscriptPanel(curr, lines);
  };

  // Settings drawer
  el.querySelector('#vt-settings-btn').onclick = (e) => {
    videoShowSettingsBox = !videoShowSettingsBox;
    e.currentTarget.classList.toggle('active', videoShowSettingsBox);
    el.querySelector('#vt-settings-panel')?.classList.toggle('hidden', !videoShowSettingsBox);
  };
  el.querySelector('#vt-set-close').onclick = () => {
    videoShowSettingsBox = false;
    el.querySelector('#vt-settings-btn')?.classList.remove('active');
    el.querySelector('#vt-settings-panel')?.classList.add('hidden');
  };
  el.querySelector('#vt-speed-sel').onchange = (e) => {
    videoSpeed = parseFloat(e.target.value) || 1;
    setActiveMediaRate(videoSpeed);
    showToast(`Tốc độ phát: ${videoSpeed}x`);
  };
  el.querySelector('#vt-size-sel').onchange = (e) => {
    videoSubScale = parseFloat(e.target.value) || 1;
    state.settings.videoSubSize = videoSubScale;
    saveState();
    document.getElementById('vt-workspace')?.style.setProperty('--vt-sub-scale', String(videoSubScale));
  };
  el.querySelector('#vt-set-hover-pause').onchange = (e) => {
    state.settings.videoAutoPauseHover = e.target.checked;
    saveState();
  };
  el.querySelector('#vt-set-pause-line').onchange = (e) => {
    videoPauseAfterLine = e.target.checked;
    _lastAutoPausedLine = -1;
  };
  el.querySelector('#vt-set-autoscroll').onchange = (e) => { videoAutoScroll = e.target.checked; };
  el.querySelector('#vt-set-zhmean').onchange = (e) => { videoShowZhMean = e.target.checked; renderRubyStageContent(); };

  // Focus / close sidebar
  const toggleFocus = () => {
    videoFocusMode = !videoFocusMode;
    el.querySelector('#vt-workspace')?.classList.toggle('focus-mode', videoFocusMode);
    el.querySelector('#vt-focus-btn')?.classList.toggle('active', videoFocusMode);
  };
  el.querySelector('#vt-focus-btn').onclick = toggleFocus;
  el.querySelector('#vt-close-right').onclick = toggleFocus;

  // Sidebar Search & AB Display Mode toggle
  el.querySelector('#vt-tr-search-btn').onclick = (e) => {
    videoShowTrSearch = !videoShowTrSearch;
    e.currentTarget.classList.toggle('active', videoShowTrSearch);
    el.querySelector('#vt-tr-search-wrap')?.classList.toggle('hidden', !videoShowTrSearch);
    if (videoShowTrSearch) el.querySelector('#vt-tr-search-inp')?.focus();
  };
  el.querySelector('#vt-tr-search-inp').oninput = (e) => {
    videoTranscriptQuery = e.target.value;
    renderRightTranscriptPanel(curr, lines);
  };
  el.querySelector('#vt-ab-btn').onclick = (e) => {
    videoAbDisplayMode = (videoAbDisplayMode + 1) % 3;
    e.currentTarget.classList.toggle('active', videoAbDisplayMode !== 0);
    e.currentTarget.title = `Chế độ hiển thị: ${abLabels[videoAbDisplayMode]}`;
    renderRightTranscriptPanel(curr, lines);
    showToast(`AB · Chế độ danh sách phụ đề: ${abLabels[videoAbDisplayMode]}`);
  };

  // SRT / VTT / JSON Cue importer with strict try/catch
  el.querySelector('#vt-srt-btn').onclick = () => {
    videoShowSrtBox = !videoShowSrtBox;
    el.querySelector('#vt-srt-panel')?.classList.toggle('hidden', !videoShowSrtBox);
  };
  el.querySelector('#vid-srt-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const errBox = el.querySelector('#vt-srt-err');
    errBox?.classList.add('hidden');
    try {
      const reader = new FileReader();
      reader.onload = () => {
        el.querySelector('#vid-srt-text').value = reader.result || '';
        showToast(`Đã đọc tệp ${file.name} — bấm "Áp dụng phụ đề"!`);
      };
      reader.onerror = () => {
        if (errBox) { errBox.textContent = 'Không thể đọc tệp từ máy.'; errBox.classList.remove('hidden'); }
      };
      reader.readAsText(file, 'UTF-8');
    } catch (err) {
      if (errBox) { errBox.textContent = 'Lỗi đọc tệp: ' + err.message; errBox.classList.remove('hidden'); }
    }
  });
  el.querySelector('#vid-srt-apply')?.addEventListener('click', () => {
    const errBox = el.querySelector('#vt-srt-err');
    const res = parseSubtitlesSafe(el.querySelector('#vid-srt-text').value);
    if (!res.ok) {
      if (errBox) { errBox.textContent = res.error; errBox.classList.remove('hidden'); }
      showToast('⚠️ ' + res.error);
      return;
    }
    errBox?.classList.add('hidden');
    if (!state.customSubtitles) state.customSubtitles = {};
    state.customSubtitles[curr.id] = res.cues;
    saveState();
    showToast(`✅ Đã nạp ${res.cues.length} câu phụ đề (${res.format}) đồng bộ thời gian thực!`);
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

/* ==================== LIBRARY GRID VIEW ==================== */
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
  const lang = typeof getLang === 'function' ? getLang() : 'vi';
  const hskCounts = {
    all: allVids.length,
    1: allVids.filter(v => Number(v.hsk) === 1).length,
    2: allVids.filter(v => Number(v.hsk) === 2).length,
    3: allVids.filter(v => Number(v.hsk) === 3).length
  };
  const allTopics = [...new Set(allVids.map(v => v.topic).filter(Boolean))];
  const list = getFilteredVideos();
  const visibleList = list.slice(0, videoPageLimit);
  const syncedTotal = allVids.filter(v => isVideoSynced(v)).length;

  el.innerHTML = `
    <div class="card mb-3" style="padding:16px 18px">
      <div class="row-between" style="flex-wrap:wrap;gap:10px">
        <div>
          <h2 style="margin:0;font-size:1.18rem">🎬 ${lang === 'en' ? 'Hán Ngữ Studio · Video Immersion Library' : 'Hán Ngữ Studio · Kho Video Học Tiếng Trung HSK 1–3'}</h2>
          <p class="muted" style="margin:3px 0 0;font-size:0.8rem">${lang === 'en' ? `${allVids.length} verified videos (${syncedTotal} Full Sync Sub) · Lazy-loaded per-video subtitles + Hover SRS` : `${allVids.length} video thật không trùng lặp (${syncedTotal} video Full Sync Sub ✓) · Tải phụ đề từng video siêu nhẹ`}</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <input id="vid-lib-search" class="input" style="width:210px;padding:7px 11px;font-size:0.82rem" placeholder="${lang === 'en' ? '🔍 Search title, channel...' : '🔍 Tìm tiêu đề, kênh, chủ đề...'}" value="${escapeHtml(videoSearchQuery)}" />
          <select id="vid-topic-sel" class="select" style="width:180px;padding:7px 10px;font-size:0.82rem">
            <option value="all" ${videoTopicFilter === 'all' ? 'selected' : ''}>${lang === 'en' ? 'All topics' : 'Tất cả chủ đề'}</option>
            ${allTopics.map(tp => `<option value="${escapeHtml(tp)}" ${videoTopicFilter === tp ? 'selected' : ''}>${escapeHtml(tp)}</option>`).join('')}
          </select>
          <button id="vid-toggle-add" class="btn btn-sm btn-primary">${lang === 'en' ? '+ Add Video / MP4' : '+ Thêm video / MP4'}</button>
        </div>
      </div>

      <!-- HSK 1–3 Level Filter Pills (HSK 1 / HSK 2 / HSK 3) -->
      <div class="row mt-3" style="gap:6px;flex-wrap:wrap">
        <button type="button" class="chip-btn vid-lvl-btn ${videoLevelFilter === 'all' ? 'chip-active' : ''}" data-vlvl="all">${lang === 'en' ? 'All' : 'Tất cả'} (${hskCounts.all})</button>
        <button type="button" class="chip-btn vid-lvl-btn ${videoLevelFilter === '1' ? 'chip-active' : ''}" data-vlvl="1">HSK 1 (${hskCounts[1]})</button>
        <button type="button" class="chip-btn vid-lvl-btn ${videoLevelFilter === '2' ? 'chip-active' : ''}" data-vlvl="2">HSK 2 (${hskCounts[2]})</button>
        <button type="button" class="chip-btn vid-lvl-btn ${videoLevelFilter === '3' ? 'chip-active' : ''}" data-vlvl="3">HSK 3 (${hskCounts[3]})</button>
      </div>

      <!-- Status Filter Tabs -->
      <div class="subtabs mt-2">
        <button class="subtab ${videoCatFilter === 'synced' ? 'active' : ''}" data-vcat="synced">✅ Full Sync Sub (${syncedTotal})</button>
        <button class="subtab ${videoCatFilter === 'all' ? 'active' : ''}" data-vcat="all">${lang === 'en' ? 'All' : 'Tất cả'} (${allVids.length})</button>
        <button class="subtab ${videoCatFilter === 'todo' ? 'active' : ''}" data-vcat="todo">🆕 ${lang === 'en' ? 'Not watched' : 'Chưa học'}</button>
        <button class="subtab ${videoCatFilter === 'done' ? 'active' : ''}" data-vcat="done">🎓 ${lang === 'en' ? 'Completed' : 'Đã hoàn thành'} (${(state.videosDone || []).length})</button>
        <button class="subtab ${videoCatFilter === 'fav' ? 'active' : ''}" data-vcat="fav">❤️ ${lang === 'en' ? 'Favorites' : 'Yêu thích'} (${(state.favoriteVideos || []).length})</button>
        <button class="subtab ${videoCatFilter === 'custom' ? 'active' : ''}" data-vcat="custom">📂 ${lang === 'en' ? 'My Videos' : 'Của tôi'} (${(state.customVideos || []).length})</button>
      </div>
    </div>

    ${videoShowAddForm ? `
      <div class="card mb-3">
        <div class="row-between mb-2">
          <h3 style="margin:0;font-size:0.98rem">➕ Thêm video YouTube hoặc tệp video MP4/WebM kèm phụ đề</h3>
          <button id="vid-close-add" class="btn btn-sm btn-ghost">Đóng</button>
        </div>
        <form id="vid-add-form" class="stack" style="gap:10px">
          <div class="grid grid-2" style="gap:10px">
            <input id="va-url" class="input" placeholder="Dán link YouTube hoặc link .mp4/.webm trực tiếp..." />
            <input id="va-title" class="input" required placeholder="Tiêu đề video..." />
          </div>
          <div class="row" style="gap:10px;flex-wrap:wrap">
            <label class="btn btn-sm btn-ghost" style="cursor:pointer">
              📁 Hoặc chọn file .MP4/.WebM từ máy
              <input id="va-local-video" type="file" accept="video/*" class="hidden" />
            </label>
            <span id="va-local-name" class="muted" style="font-size:0.78rem"></span>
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
          <textarea id="va-lines" class="input" rows="3" placeholder="(Tùy chọn) Dán phụ đề .SRT / .VTT / JSON cue chuẩn hoặc '00:05 你好 | Nǐ hǎo | Xin chào'..."></textarea>
          <button type="submit" class="btn btn-primary">💾 Lưu &amp; Mở trình học video</button>
        </form>
      </div>` : ''}

    ${!list.length ? `
      <div class="card" style="text-align:center;padding:42px">
        <h3>Không có video phù hợp</h3>
        <button id="vid-reset-cat" class="btn btn-primary mt-2">Xem tất cả ${allVids.length} video</button>
      </div>
    ` : `
      <div class="vid-lib-grid">
        ${visibleList.map(v => {
          const done = (state.videosDone || []).includes(v.id);
          const fav = (state.favoriteVideos || []).includes(v.id);
          const synced = isVideoSynced(v);
          const cuesN = v.cueCount || (v.lines ? v.lines.length : 0);
          const thumb = v.youtubeId
            ? `<img src="https://i.ytimg.com/vi/${encodeURIComponent(v.youtubeId)}/mqdefault.jpg" alt="" loading="lazy" />`
            : `<div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:2rem">🎬 MP4</div>`;
          return `
            <button type="button" class="vid-lib-card" data-open-vid="${escapeHtml(v.id)}">
              <div class="vid-lib-thumb-wrap">
                ${thumb}
                <span class="vid-lib-hsk">HSK ${v.hsk}</span>
                ${v.duration ? `<span class="vid-lib-dur">${escapeHtml(v.duration)}</span>` : ''}
              </div>
              <div class="vid-lib-body">
                <div class="row-between" style="font-size:0.72rem;gap:4px">
                  <span class="badge" style="max-width:52%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(v.topic || 'Giao tiếp')}</span>
                  <span>${fav ? '❤️ ' : ''}${done ? '✅ Đã học' : (synced ? `Full Sync Sub ✓ · ${cuesN} câu` : '⚠️ Chưa có phụ đề chuẩn')}</span>
                </div>
                <div class="vid-lib-title">${escapeHtml(v.title)}</div>
                <div class="muted" style="font-size:0.74rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">📺 ${escapeHtml(v.channel || 'Video')}</div>
              </div>
            </button>
          `;
        }).join('')}
      </div>
      ${list.length > visibleList.length ? `
        <div class="mt-3" style="text-align:center">
          <button type="button" id="vid-load-more" class="btn btn-ghost">Xem thêm video (${visibleList.length} / ${list.length}) ↓</button>
        </div>` : ''}
    `}
  `;

  el.querySelectorAll('.vid-lvl-btn').forEach(b => b.onclick = () => { videoLevelFilter = b.dataset.vlvl; videoPageLimit = 24; renderVideos(); });
  el.querySelector('#vid-topic-sel')?.addEventListener('change', (e) => { videoTopicFilter = e.target.value; videoPageLimit = 24; renderVideos(); });
  el.querySelectorAll('[data-vcat]').forEach(b => b.onclick = () => { videoCatFilter = b.dataset.vcat; videoPageLimit = 24; renderVideos(); });
  el.querySelector('#vid-lib-search')?.addEventListener('input', (e) => { videoSearchQuery = e.target.value; videoPageLimit = 24; renderVideos(); });
  el.querySelector('#vid-load-more')?.addEventListener('click', () => { videoPageLimit += 24; renderVideos(); });
  el.querySelector('#vid-toggle-add')?.addEventListener('click', () => { videoShowAddForm = !videoShowAddForm; renderVideos(); });
  el.querySelector('#vid-close-add')?.addEventListener('click', () => { videoShowAddForm = false; renderVideos(); });
  el.querySelector('#vid-reset-cat')?.addEventListener('click', () => { activeVideoLessonId = 'all'; videoLevelFilter = 'all'; videoTopicFilter = 'all'; videoCatFilter = 'all'; videoSearchQuery = ''; state.hskFilter = 'all'; renderVideos(); });
  el.querySelectorAll('[data-open-vid]').forEach(card => card.onclick = () => {
    activeVideoId = card.dataset.openVid;
    videoPageMode = 'player';
    videoStudyTab = 'shadowing';
    videoFocusMode = false;
    renderVideos();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  let pendingLocalVideoUrl = '';
  el.querySelector('#va-local-video')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    pendingLocalVideoUrl = URL.createObjectURL(file);
    const lbl = el.querySelector('#va-local-name');
    if (lbl) lbl.textContent = `✓ Đã chọn: ${file.name}`;
    const titleInp = el.querySelector('#va-title');
    if (titleInp && !titleInp.value.trim()) titleInp.value = file.name.replace(/\.[^.]+$/, '');
  });

  el.querySelector('#vid-add-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawUrl = el.querySelector('#va-url').value.trim();
    const ytId = extractYoutubeId(rawUrl);
    const directUrl = pendingLocalVideoUrl || (isDirectVideoUrl(rawUrl) ? rawUrl : '');
    if (!ytId && !directUrl) {
      return showToast('⚠️ Hãy dán link YouTube, link .MP4/.WebM hoặc chọn tệp video từ máy!');
    }
    const title = el.querySelector('#va-title').value.trim();
    const category = el.querySelector('#va-cat').value;
    const hsk = parseInt(el.querySelector('#va-hsk').value, 10) || 1;
    const rawText = el.querySelector('#va-lines').value.trim();
    let parsedLines = [];
    if (rawText) {
      const res = parseSubtitlesSafe(rawText);
      if (res.ok) parsedLines = res.cues;
      else {
        parsedLines = rawText.split('\n').map(s => s.trim()).filter(Boolean).map((zh, i) => normalizeCue({ start: i * 8, end: (i + 1) * 8, zh, translation: '' }, i));
      }
    }
    const newVid = {
      id: 'cvid_' + Date.now(),
      youtubeId: ytId || '',
      videoUrl: directUrl || '',
      title,
      channel: directUrl ? 'Video HTML5 cục bộ / trực tiếp' : 'YouTube tự thêm',
      category, hsk,
      summaryVi: 'Video tiếng Trung do bạn thêm vào thư viện cá nhân.',
      summaryZh: '', keyVocab: [], lines: parsedLines, quiz: []
    };
    if (!Array.isArray(state.customVideos)) state.customVideos = [];
    state.customVideos.unshift(newVid);
    activeVideoId = newVid.id;
    videoShowAddForm = false;
    videoPageMode = 'player';
    videoStudyTab = 'shadowing';
    saveState();
    showToast('✅ Đã tạo bài học video!');
    renderVideos();
  });
}

// Expose safe test hooks for automated QA inspection
window.VideoStudio = { parseSubtitlesSafe, toTraditional, segmentCueTokens };
