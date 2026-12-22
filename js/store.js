/* ==================== CORE STORE, SM-2 SRS & PERSISTENCE ==================== */
window.DATA = {
  vocab: [],
  listening: [],
  topics: [],
  exams: [],
  errorCorrection: [],
  hskFill: [],
  resources: [],
  grammar: [],
  pinyinChat: [],
  extraDict: {},
  extraBank: [],
  festivals: {},
  syllabus: null,
  worldShop: null,
  audioManifest: {}
};

const ACCOUNTS_KEY = 'han_ngu_studio_accounts_v1';
const CURRENT_USER_KEY = 'han_ngu_studio_current_user_v1';
const LEGACY_KEY = 'han_ngu_studio_v1';

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function defaultState() {
  return {
    xp: 0,
    dailyXp: 0,
    dailyDate: todayKey(),
    masteredIds: [],
    reviewIds: [],
    srs: {},              // id -> { interval, ease, reps, due, lastGrade }
    completedLessons: [], // unit ids ['u1', ...]
    listeningDone: [],
    mistakes: [],         // { id, source, hanzi, pinyin, note, ts }
    examBestScores: {},   // "1_1" -> { score, max, pct, ts }
    customVocab: [],      // saved external words from hover popover
    studyHistory: {},     // YYYY-MM-DD -> { activities, seconds }
    studySeconds: 0,
    dailyStudySeconds: 0,
    hskFilter: 'all',
    listeningRate: 0.85,
    settings: {
      theme: 'light',
      dailyGoal: 100,
      hanziScale: 1,
      autoPinyin: true,
      showMeaning: true,
      autoSpeakFc: false,
      sfx: true,
      audioMode: 'auto',
      festivalTheme: 'auto',
      uiLang: 'vi',
      geminiProxyUrl: '',
      geminiApiKey: ''
    },
    examHistory: [], // { ts, level, examNo, score, max, passed }
    world: {
      coins: 150,
      totalEarned: 150,
      biome: 'wood',
      nightMode: false,
      gridSnap: true,
      vehiclesActive: true,
      lastDailyClaim: '',
      inventory: { st_house: 1, nt_bamboo: 2, st_lantern: 2, np_scholar: 1, pt_cat: 1 },
      cart: [],         // [{ id, qty }]
      placed: [         // { uid, id, x, y, flip }
        { uid: 'init_1', id: 'st_house',   x: 6, y: 3, flip: false },
        { uid: 'init_2', id: 'nt_bamboo',  x: 4, y: 2, flip: false },
        { uid: 'init_3', id: 'st_lantern', x: 5, y: 4, flip: false },
        { uid: 'init_4', id: 'st_lantern', x: 7, y: 4, flip: false },
        { uid: 'init_5', id: 'np_scholar', x: 6, y: 5, flip: false },
        { uid: 'init_6', id: 'pt_cat',     x: 8, y: 5, flip: false }
      ]
    }
  };
}

let accounts = {};
let currentUser = null;
let state = defaultState();
let _lastActiveAt = Date.now();
let _studyTimerId = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function progressKeyFor(user) {
  return user ? `han_ngu_studio_progress_v1_${user}` : LEGACY_KEY;
}

/* ---- IndexedDB Backup Layer ---- */
function openStudioDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error('No IndexedDB'));
    const req = indexedDB.open('HanNguStudioDB', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('tts_cache')) db.createObjectStore('tts_cache');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut(storeName, key, val) {
  try {
    const db = await openStudioDB();
    return new Promise((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (e) { return false; }
}

async function idbGet(storeName, key) {
  try {
    const db = await openStudioDB();
    return new Promise((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch (e) { return null; }
}

function loadAccounts() {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    accounts = raw ? JSON.parse(raw) : {};
    if (typeof accounts !== 'object' || !accounts) accounts = {};
  } catch (e) { accounts = {}; }
  try {
    const saved = localStorage.getItem(CURRENT_USER_KEY);
    currentUser = (saved && accounts[saved]) ? saved : null;
  } catch (e) { currentUser = null; }
}

function saveAccounts() {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
    if (currentUser) localStorage.setItem(CURRENT_USER_KEY, currentUser);
    else localStorage.removeItem(CURRENT_USER_KEY);
    idbPut('kv', 'accounts_backup', accounts);
  } catch (e) {}
}

function mergeState(parsed) {
  const base = defaultState();
  const s = {
    ...base,
    ...(parsed || {}),
    settings: { ...base.settings, ...((parsed && parsed.settings) || {}) }
  };
  if (s.dailyDate !== todayKey()) {
    s.dailyDate = todayKey();
    s.dailyXp = 0;
    s.dailyStudySeconds = 0;
  }
  if (!Array.isArray(s.masteredIds)) s.masteredIds = [];
  if (!Array.isArray(s.reviewIds)) s.reviewIds = [];
  if (!Array.isArray(s.completedLessons)) s.completedLessons = [];
  if (!Array.isArray(s.listeningDone)) s.listeningDone = [];
  if (!Array.isArray(s.mistakes)) s.mistakes = [];
  if (!Array.isArray(s.customVocab)) s.customVocab = [];
  if (!s.srs || typeof s.srs !== 'object') s.srs = {};
  if (!s.examBestScores || typeof s.examBestScores !== 'object') s.examBestScores = {};
  if (!s.studyHistory || typeof s.studyHistory !== 'object') s.studyHistory = {};
  if (!Array.isArray(s.examHistory)) s.examHistory = [];
  if (!s.world || typeof s.world !== 'object') s.world = defaultState().world;
  if (typeof s.world.coins !== 'number') s.world.coins = 150;
  if (!s.world.inventory || typeof s.world.inventory !== 'object') s.world.inventory = {};
  if (!Array.isArray(s.world.cart)) s.world.cart = [];
  if (!Array.isArray(s.world.placed)) s.world.placed = [];
  if (!s.world.biome) s.world.biome = 'wood';
  if (s.settings.showMeaning === undefined) s.settings.showMeaning = true;
  if (!s.settings.uiLang) s.settings.uiLang = 'vi';
  return s;
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(progressKeyFor(currentUser));
    if (!raw && !currentUser) raw = localStorage.getItem('han_ngu_studio_progress_v1_guest');
  } catch (e) {}
  try {
    state = mergeState(raw ? JSON.parse(raw) : null);
  } catch (e) {
    state = defaultState();
  }
}

function saveState(skipCloud = false) {
  try {
    const str = JSON.stringify(state);
    localStorage.setItem(progressKeyFor(currentUser), str);
    idbPut('kv', `state_${currentUser || 'guest'}`, state);
  } catch (e) {}
  updateShellMetrics();
  if (!skipCloud && typeof scheduleCloudSync === 'function') scheduleCloudSync();
}

/* ---- SM-2 Spaced Repetition Scheduler ---- */
function srsGradeWord(id, grade) {
  // grade: 0 = Again, 1 = Hard, 2 = Good, 3 = Easy
  const now = Date.now();
  const DAY = 86400000;
  const cur = state.srs[id] || { interval: 0, ease: 2.5, reps: 0, due: 0 };
  let { interval, ease, reps } = cur;

  if (grade === 0) {
    reps = 0;
    interval = 0;
    ease = Math.max(1.3, ease - 0.2);
    cur.due = now + 10 * 60 * 1000; // 10 min
    if (!state.reviewIds.includes(id)) state.reviewIds.push(id);
    state.masteredIds = state.masteredIds.filter(x => x !== id);
  } else if (grade === 1) {
    interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
    reps += 1;
    ease = Math.max(1.3, ease - 0.15);
    cur.due = now + interval * DAY;
    if (!state.reviewIds.includes(id)) state.reviewIds.push(id);
  } else if (grade === 2) {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 3;
    else interval = Math.round(interval * ease);
    reps += 1;
    cur.due = now + interval * DAY;
    state.reviewIds = state.reviewIds.filter(x => x !== id);
    if (!state.masteredIds.includes(id)) state.masteredIds.push(id);
  } else {
    if (reps === 0) interval = 4;
    else interval = Math.round(Math.max(4, interval) * ease * 1.3);
    reps += 1;
    ease = Math.min(3.2, ease + 0.15);
    cur.due = now + interval * DAY;
    state.reviewIds = state.reviewIds.filter(x => x !== id);
    if (!state.masteredIds.includes(id)) state.masteredIds.push(id);
  }

  state.srs[id] = { interval, ease: +ease.toFixed(2), reps, due: cur.due, lastGrade: grade };
  addXp(grade === 0 ? 2 : 6);
  recordStudyActivity(1);
  saveState();
}

function getSrsDueIds() {
  const now = Date.now();
  return Object.entries(state.srs)
    .filter(([, meta]) => meta && meta.due && meta.due <= now)
    .map(([id]) => id);
}

function previewSrsIntervals(id) {
  const cur = state.srs[id] || { interval: 0, ease: 2.5, reps: 0 };
  const hard = cur.reps === 0 ? '1 ngày' : `${Math.max(1, Math.round(cur.interval * 1.2))} ngày`;
  const good = cur.reps === 0 ? '1 ngày' : cur.reps === 1 ? '3 ngày' : `${Math.round(cur.interval * cur.ease)} ngày`;
  const easy = cur.reps === 0 ? '4 ngày' : `${Math.round(Math.max(4, cur.interval) * cur.ease * 1.3)} ngày`;
  return { again: '10 phút', hard, good, easy };
}

/* ---- XP, Mistakes, Streak & Study Timer ---- */
function getStreakMultiplier() {
  const streak = computeStudyStreak().current;
  return +(1 + Math.min(10, Math.max(0, streak)) * 0.1).toFixed(1); // 1.0x → 2.0x
}

function addXp(amount) {
  if (state.dailyDate !== todayKey()) {
    state.dailyDate = todayKey();
    state.dailyXp = 0;
    state.dailyStudySeconds = 0;
  }
  state.xp = (state.xp || 0) + amount;
  state.dailyXp = (state.dailyXp || 0) + amount;
  // Convert study XP into World Coins (Xu) with streak multiplier!
  if (!state.world) state.world = defaultState().world;
  const mult = getStreakMultiplier();
  const earned = Math.max(1, Math.round(amount * mult));
  state.world.coins = (state.world.coins || 0) + earned;
  state.world.totalEarned = (state.world.totalEarned || 0) + earned;
}

function addMistake(item) {
  const key = `${item.source}:${item.hanzi}`;
  const existing = state.mistakes.find(m => `${m.source}:${m.hanzi}` === key);
  if (existing) {
    existing.count = (existing.count || 1) + 1;
    existing.ts = Date.now();
  } else {
    state.mistakes.unshift({
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      source: item.source || 'Luyện tập',
      hanzi: item.hanzi || '',
      pinyin: item.pinyin || '',
      note: item.note || '',
      count: 1,
      ts: Date.now()
    });
    if (state.mistakes.length > 200) state.mistakes.length = 200;
  }
}

function recordStudyActivity(count = 1) {
  const k = todayKey();
  if (!state.studyHistory[k]) state.studyHistory[k] = { activities: 0, seconds: 0 };
  if (typeof state.studyHistory[k] === 'number') {
    state.studyHistory[k] = { activities: state.studyHistory[k], seconds: 0 };
  }
  state.studyHistory[k].activities += count;
}

function computeStudyStreak() {
  const activeDates = Object.entries(state.studyHistory || {})
    .filter(([, v]) => (typeof v === 'number' ? v : (v.activities || v.seconds)) > 0)
    .map(([d]) => d)
    .sort();
  if (!activeDates.length) return { current: 0, best: 0, totalDays: 0, studiedToday: false };

  const set = new Set(activeDates);
  const studiedToday = set.has(todayKey());
  let current = 0;
  const cursor = new Date();
  if (!studiedToday) cursor.setDate(cursor.getDate() - 1);
  while (set.has(todayKey(cursor))) {
    current++;
    cursor.setDate(cursor.getDate() - 1);
  }
  let best = 0, run = 0, prev = null;
  for (const dStr of activeDates) {
    const dt = new Date(dStr + 'T12:00:00');
    if (prev && Math.round((dt - prev) / 86400000) === 1) run++;
    else run = 1;
    if (run > best) best = run;
    prev = dt;
  }
  return { current, best, totalDays: activeDates.length, studiedToday };
}

function formatDuration(totalSec) {
  const s = Math.max(0, Math.floor(totalSec || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}g ${m}p`;
  if (m > 0) return `${m}p`;
  return `${s}s`;
}

function markUserActive() { _lastActiveAt = Date.now(); }

function startStudyTimer() {
  if (_studyTimerId) return;
  ['pointerdown', 'keydown', 'scroll'].forEach(ev =>
    document.addEventListener(ev, markUserActive, { passive: true })
  );
  _studyTimerId = setInterval(() => {
    if (document.hidden) return;
    if (Date.now() - _lastActiveAt > 90000) return; // pause after 90s idle
    if (state.dailyDate !== todayKey()) {
      state.dailyDate = todayKey();
      state.dailyXp = 0;
      state.dailyStudySeconds = 0;
    }
    state.studySeconds = (state.studySeconds || 0) + 10;
    state.dailyStudySeconds = (state.dailyStudySeconds || 0) + 10;
    const k = todayKey();
    if (!state.studyHistory[k]) state.studyHistory[k] = { activities: 0, seconds: 0 };
    if (typeof state.studyHistory[k] === 'number') {
      state.studyHistory[k] = { activities: state.studyHistory[k], seconds: 0 };
    }
    state.studyHistory[k].seconds = (state.studyHistory[k].seconds || 0) + 10;
    if (state.dailyStudySeconds % 30 === 0) saveState(true);
    const tEl = document.getElementById('topbar-time');
    if (tEl) tEl.textContent = formatDuration(state.dailyStudySeconds);
  }, 10000);
}

/* ---- Toast & Feedback Sound ---- */
let _toastTimer = null;
function showToast(msg, duration = 3000) {
  const el = document.getElementById('toast');
  const txt = document.getElementById('toast-msg');
  if (!el || !txt) return;
  txt.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.add('hidden'), duration);
}

function playFxTone(ok = true) {
  if (!state.settings.sfx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = ok ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(ok ? 587 : 220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(ok ? 880 : 165, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  } catch (e) {}
}

/* ---- Apply Preferences & Update Shell ---- */
function applyPreferences() {
  const theme = state.settings.theme === 'dark' ? 'dark' : 'light';
  document.body.setAttribute('data-theme', theme);
  const scale = Number(state.settings.hanziScale) || 1;
  document.documentElement.style.setProperty('--hanzi-scale', String(scale));
  const toggleBtn = document.getElementById('theme-toggle-btn');
  if (toggleBtn) {
    toggleBtn.innerHTML = `<i data-lucide="${theme === 'dark' ? 'sun' : 'moon'}"></i>`;
    if (window.lucide) lucide.createIcons();
  }
  if (typeof applyFestivalTheme === 'function') applyFestivalTheme();
  if (typeof applyShellI18n === 'function') applyShellI18n();
}

function updateShellMetrics() {
  const goal = Math.max(20, Number(state.settings.dailyGoal) || 100);
  const pct = Math.min(100, Math.round(((state.dailyXp || 0) / goal) * 100));
  const xpTxt = document.getElementById('sidebar-xp-text');
  const xpBar = document.getElementById('sidebar-xp-bar');
  if (xpTxt) xpTxt.textContent = `${state.dailyXp || 0} / ${goal} XP`;
  if (xpBar) xpBar.style.width = `${pct}%`;

  const streak = computeStudyStreak();
  const sEl = document.getElementById('topbar-streak');
  if (sEl) sEl.textContent = String(streak.current);
  const tEl = document.getElementById('topbar-time');
  if (tEl) tEl.textContent = formatDuration(state.dailyStudySeconds || 0);

  const dueEl = document.getElementById('nav-srs-due');
  if (dueEl) dueEl.textContent = String(getSrsDueIds().length);
  const coinEl = document.getElementById('nav-world-coins');
  if (coinEl) coinEl.textContent = `${(state.world && state.world.coins) || 0} Xu`;
  const mEl = document.getElementById('nav-mistake-count');
  if (mEl) mEl.textContent = String((state.mistakes || []).length);

  const av = document.getElementById('sidebar-avatar');
  const un = document.getElementById('sidebar-user-name');
  const ss = document.getElementById('sidebar-sync-status');
  if (currentUser && accounts[currentUser]) {
    const name = accounts[currentUser].displayName || currentUser;
    if (av) av.textContent = name.charAt(0).toUpperCase();
    if (un) un.textContent = name;
    if (ss) ss.textContent = (typeof isCloudEnabled === 'function' && isCloudEnabled()) ? '☁️ Đồng bộ Đám mây' : 'Lưu trên trình duyệt';
  } else {
    if (av) av.textContent = '?';
    if (un) un.textContent = 'Đăng nhập / Đăng ký';
    if (ss) ss.textContent = 'Đồng bộ nhiều thiết bị';
  }
}

/* ---- Export / Import Full Backup ---- */
function buildBackupPayload() {
  return {
    app: 'han-ngu-studio',
    version: 2,
    exportedAt: new Date().toISOString(),
    accounts,
    currentUser,
    progress: Object.fromEntries(
      [...Object.keys(accounts), 'guest'].map(u => [u, localStorage.getItem(progressKeyFor(u === 'guest' ? null : u))])
    ),
    currentState: state
  };
}

function restoreBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('File JSON không đúng định dạng đối tượng sao lưu.');
  }
  const hasAppData = payload.accounts && typeof payload.accounts === 'object' && !Array.isArray(payload.accounts);
  const hasStateData = (payload.currentState && typeof payload.currentState === 'object') || typeof payload.xp === 'number';
  if (!hasAppData && !hasStateData) {
    throw new Error('File JSON thiếu dữ liệu tài khoản hoặc tiến trình hợp lệ.');
  }
  if (hasAppData) {
    // Validate each account entry safely
    const safeAccounts = {};
    for (const [k, v] of Object.entries(payload.accounts)) {
      if (typeof k === 'string' && k.length <= 60 && v && typeof v === 'object') {
        safeAccounts[k] = {
          displayName: String(v.displayName || k).slice(0, 80),
          passwordHash: typeof v.passwordHash === 'string' ? v.passwordHash : ''
        };
      }
    }
    accounts = { ...accounts, ...safeAccounts };
    if (payload.progress && typeof payload.progress === 'object') {
      Object.entries(payload.progress).forEach(([u, raw]) => {
        if (typeof raw === 'string') {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              localStorage.setItem(progressKeyFor(u === 'guest' ? null : u), JSON.stringify(mergeState(parsed)));
            }
          } catch (e) { /* skip corrupted account snapshot */ }
        }
      });
    }
    if (payload.currentUser && accounts[payload.currentUser]) currentUser = payload.currentUser;
    saveAccounts();
    loadState();
  } else {
    state = mergeState(payload.currentState || payload);
    saveState();
  }
  applyPreferences();
  if (typeof renderActiveView === 'function') renderActiveView();
}
