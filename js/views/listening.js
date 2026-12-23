/* ==================== LISTENING STUDIO (450 ITEMS + TONE TRAINER + SHADOWING) ==================== */
let listenStudioTab = 'lessons'; // lessons | tones
let activeListenId = 'l1';
let listenSourceFilter = 'all';  // all | mp3 | todo
let listenTopicFilter = 'all';   // all | greetings | shopping | directions | food | work | daily
let listenLoop = false;
let showSubHanzi = false;
let showSubPinyin = false;
let showSubVi = false;
let _listenListScrollTop = 0;

// Browser-side Shadowing Recorder (MediaRecorder)
let _shadowRecorder = null;
let _shadowChunks = [];
let _shadowRecording = false;
let _shadowAudioUrl = null;

// Tone Ear Trainer state (uses unambiguous 2-syllable words so TTS always hits exact tones cleanly)
let toneDrillIdx = 0;
let toneTargetIdx = 0;
let toneAnswered = false;
let toneScore = { ok: 0, total: 0, streak: 0 };
const TONE_TRAINER_DRILLS = [
  { group: 'Thanh 1–4 (ma · m)', options: [
    { hz: '妈妈', py: 'māma',    vi: 'Mẹ (Thanh 1 – nhẹ)' },
    { hz: '麻烦', py: 'máfan',   vi: 'Phiền phức (Thanh 2 – nhẹ)' },
    { hz: '马上', py: 'mǎshàng', vi: 'Ngay lập tức (Thanh 3 – 4)' },
    { hz: '骂人', py: 'màrén',   vi: 'Mắng người (Thanh 4 – 2)' }
  ]},
  { group: 'Thanh 3 vs 4 (mǎi / mài)', options: [
    { hz: '买菜', py: 'mǎicài',  vi: 'Mua rau / đi chợ (3 – 4)' },
    { hz: '卖菜', py: 'màicài',  vi: 'Bán rau (4 – 4)' }
  ]},
  { group: 'Thanh 1 vs 4 (shū / shù)', options: [
    { hz: '看书', py: 'kànshū',  vi: 'Đọc sách (4 – 1)' },
    { hz: '大树', py: 'dàshù',   vi: 'Cây to (4 – 4)' }
  ]},
  { group: 'Thanh 1 vs 2 (tīng / tíng)', options: [
    { hz: '听歌', py: 'tīnggē',  vi: 'Nghe nhạc (1 – 1)' },
    { hz: '停车', py: 'tíngchē', vi: 'Đỗ xe (2 – 1)' }
  ]},
  { group: 'Thanh 2 vs 3 (xué / xuě)', options: [
    { hz: '学习', py: 'xuéxí',   vi: 'Học tập (2 – 2)' },
    { hz: '下雪', py: 'xiàxuě',  vi: 'Tuyết rơi (4 – 3)' }
  ]},
  { group: 'Thanh 1 vs 2 (chuāng / chuáng)', options: [
    { hz: '窗户', py: 'chuānghu', vi: 'Cửa sổ (1 – nhẹ)' },
    { hz: '起床', py: 'qǐchuáng', vi: 'Thức dậy (3 – 2)' }
  ]},
  { group: 'Thanh 3 vs 4 (wěn / wèn)', options: [
    { hz: '稳定', py: 'wěndìng', vi: 'Ổn định (3 – 4)' },
    { hz: '请问', py: 'qǐngwèn', vi: 'Xin hỏi (3 – 4, 问 thanh 4)' }
  ]},
  { group: 'Thanh 1–4 (shī / shí / shǐ / shì)', options: [
    { hz: '老师', py: 'lǎoshī',   vi: 'Giáo viên (师 thanh 1)' },
    { hz: '时间', py: 'shíjiān',  vi: 'Thời gian (时 thanh 2)' },
    { hz: '开始', py: 'kāishǐ',   vi: 'Bắt đầu (始 thanh 3)' },
    { hz: '事情', py: 'shìqing',  vi: 'Sự việc (事 thanh 4)' }
  ]},
  { group: 'Cặp số dễ nhầm (sìshí / shísì)', options: [
    { hz: '四十', py: 'sìshí',   vi: 'Số 40 (4 – 2)' },
    { hz: '十四', py: 'shísì',   vi: 'Số 14 (2 – 4)' }
  ]},
  { group: 'Cặp dễ nhầm (shuìjiào / shuǐjiǎo)', options: [
    { hz: '睡觉', py: 'shuìjiào', vi: 'Đi ngủ (4 – 4)' },
    { hz: '水饺', py: 'shuǐjiǎo', vi: 'Sủi cảo (3 – 3, biến điệu 2–3)' }
  ]},
  { group: 'Cặp dễ nhầm (yǎnjing / yǎnjìng)', options: [
    { hz: '眼睛', py: 'yǎnjing', vi: 'Đôi mắt (3 – nhẹ)' },
    { hz: '眼镜', py: 'yǎnjìng', vi: 'Mắt kính (3 – 4)' }
  ]},
  { group: 'Cặp dễ nhầm (liànxí / liánxì)', options: [
    { hz: '练习', py: 'liànxí',  vi: 'Luyện tập (4 – 2)' },
    { hz: '联系', py: 'liánxì',  vi: 'Liên hệ (2 – 4)' }
  ]}
];

function selectToneDrill(idx) {
  window.AudioEngine.stop();
  toneDrillIdx = ((idx % TONE_TRAINER_DRILLS.length) + TONE_TRAINER_DRILLS.length) % TONE_TRAINER_DRILLS.length;
  const opts = TONE_TRAINER_DRILLS[toneDrillIdx].options;
  toneTargetIdx = Math.floor(Math.random() * opts.length);
  toneAnswered = false;
}

const LISTEN_TOPICS = {
  greetings:  { labelVi: 'Chào hỏi & Giới thiệu', labelEn: 'Greetings', re: /你好|再见|谢谢|叫|名字|认识|朋友|学生|老师|家|爸爸|妈妈|姐姐|哥哥|弟弟|妹妹|岁|人/ },
  shopping:   { labelVi: 'Mua sắm & Giá cả', labelEn: 'Shopping', re: /买|卖|钱|块|元|毛|贵|便宜|衣服|鞋|商店|超市|手机|电脑|书|价格|打折/ },
  directions: { labelVi: 'Hỏi đường & Di chuyển', labelEn: 'Directions', re: /走|去|来|哪儿|哪里|远|近|车|出租|地铁|机场|医院|学校|路|左|右|前|后|楼|电梯|火车|飞机/ },
  food:       { labelVi: 'Nhà hàng & Ăn uống', labelEn: 'Food & Dining', re: /吃|喝|饭|菜|面|茶|水|咖啡|牛奶|苹果|西瓜|杯|饿|渴|好吃|点|饭店|厨房|味道|甜|辣/ },
  work:       { labelVi: 'Công việc & Học tập', labelEn: 'Work & Study', re: /工作|公司|开会|上班|老板|电脑|电话|发|作业|考试|学习|汉语|中文|写|读|问|懂|问题|打算|安排|经理/ }
};

function classifyListenTopic(item) {
  const txt = `${item.title || ''} ${item.hanzi || ''}`;
  for (const [k, cfg] of Object.entries(LISTEN_TOPICS)) {
    if (cfg.re.test(txt)) return k;
  }
  return 'daily';
}

function getFilteredListeningList() {
  let list = (window.DATA.listening || []).map(x => ({ ...x, _topic: classifyListenTopic(x) }));
  if (state.hskFilter !== 'all') list = list.filter(x => String(x.hsk) === state.hskFilter);
  if (listenTopicFilter !== 'all') list = list.filter(x => x._topic === listenTopicFilter);
  if (listenSourceFilter === 'mp3') list = list.filter(x => !!x.audioPath);
  else if (listenSourceFilter === 'todo') list = list.filter(x => !state.listeningDone.includes(x.id));
  return list;
}

function normalizePinyinInput(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

async function toggleShadowRecording(onUpdate) {
  if (_shadowRecording && _shadowRecorder) {
    try { _shadowRecorder.stop(); } catch (e) {}
    _shadowRecording = false;
    onUpdate();
    return;
  }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Trình duyệt không hỗ trợ ghi âm micro (cần HTTPS hoặc Chrome/Edge mới).');
    return;
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    _shadowChunks = [];
    _shadowRecorder = new MediaRecorder(stream);
    _shadowRecorder.ondataavailable = (e) => { if (e.data.size > 0) _shadowChunks.push(e.data); };
    _shadowRecorder.onstop = () => {
      stream.getTracks().forEach(tr => tr.stop());
      if (_shadowAudioUrl) URL.revokeObjectURL(_shadowAudioUrl);
      const blob = new Blob(_shadowChunks, { type: _shadowRecorder.mimeType || 'audio/webm' });
      _shadowAudioUrl = URL.createObjectURL(blob);
      _shadowRecording = false;
      recordStudyActivity(1); addXp(5); saveState();
      onUpdate();
    };
    _shadowRecorder.start();
    _shadowRecording = true;
    onUpdate();
  } catch (err) {
    showToast('Không truy cập được micro: hãy cấp quyền micro trên trình duyệt để luyện Shadowing.');
  }
}

/* Update ONLY the right-hand detail card — never rebuilds or scrolls the left list! */
function renderListeningDetail(list) {
  const detailEl = document.getElementById('lst-detail-card');
  if (!detailEl || !list.length) return;

  const curr = list.find(x => x.id === activeListenId) || list[0];
  activeListenId = curr.id;
  const hasMp3 = !!curr.audioPath;
  const hasZhVoice = !!window.AudioEngine.findChineseVoice();
  const anySubOn = showSubHanzi || showSubPinyin || showSubVi;

  // Sync active highlight & checkmark in existing left sidebar without touching scrollTop
  const listEl = document.getElementById('lst-sidebar-list');
  if (listEl) {
    listEl.querySelectorAll('[data-lid]').forEach(btn => {
      const id = btn.dataset.lid;
      btn.classList.toggle('active', id === curr.id);
      const checkSpan = btn.querySelector('.lst-done-mark');
      if (checkSpan) checkSpan.textContent = state.listeningDone.includes(id) ? '✅' : '○';
    });
  }
  const doneBadge = document.getElementById('lst-done-badge');
  if (doneBadge) {
    const doneCount = list.filter(x => state.listeningDone.includes(x.id)).length;
    doneBadge.textContent = `${doneCount}/${list.length}`;
  }

  detailEl.innerHTML = `
    <div class="row-between mb-2">
      <div class="row">
        <span class="badge badge-red">HSK ${curr.hsk}</span>
        <span class="badge ${hasMp3 ? 'badge-green' : 'badge-gold'}">${hasMp3 ? '🎵 MP3 Offline' : '🔊 TTS Auto'}</span>
      </div>
      <div class="row" style="gap:4px">
        ${[0.75, 1, 1.25].map(r => `<button class="chip-btn lst-rate-btn ${(state.listeningRate || 1) === r ? 'chip-active' : ''}" data-rate="${r}">${r}x</button>`).join('')}
      </div>
    </div>

    ${(!hasMp3 && !hasZhVoice) ? `
      <div class="feedback-box mb-2" style="background:var(--gold-soft);border-color:color-mix(in srgb,var(--gold) 30%,transparent);color:var(--gold)">
        ${escapeHtml(t('listen.noVoiceWarn'))}
      </div>` : ''}

    <h2 style="margin:6px 0 14px;font-size:1.22rem">${escapeHtml(curr.title)}</h2>

    <div style="padding:18px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border);text-align:center">
      <div class="row" style="justify-content:center;gap:8px">
        <button id="lst-play-btn" class="btn btn-primary btn-lg">
          <i data-lucide="play"></i> ${escapeHtml(t('listen.playPause'))}
        </button>
        <button id="lst-rewind-btn" class="btn btn-ghost" title="Rewind 5s">
          <i data-lucide="rotate-ccw"></i> ${escapeHtml(t('listen.rewind'))}
        </button>
        <button id="lst-loop-btn" class="chip-btn ${listenLoop ? 'chip-active' : ''}" title="Lặp lại câu đang nghe">🔁 Lặp</button>
      </div>
      ${hasMp3 ? `<div class="mt-2"><audio id="listen-audio-player" controls ${listenLoop ? 'loop' : ''} src="${escapeHtml(curr.audioPath)}" style="width:100%;max-width:440px;height:38px"></audio></div>` : ''}

      <div class="row mt-3" style="justify-content:center;gap:6px">
        <button id="lst-sub-hz" class="chip-btn ${showSubHanzi ? 'chip-active' : ''}">${showSubHanzi ? '👁 ' : ''}${escapeHtml(t('listen.subHanzi'))}</button>
        <button id="lst-sub-py" class="chip-btn ${showSubPinyin ? 'chip-active' : ''}">${showSubPinyin ? '👁 ' : ''}${escapeHtml(t('listen.subPinyin'))}</button>
        <button id="lst-sub-vi" class="chip-btn ${showSubVi ? 'chip-active' : ''}">${showSubVi ? '👁 ' : ''}${escapeHtml(t('listen.subVi'))}</button>
      </div>

      ${anySubOn ? `
        <div class="mt-2" style="padding:12px 14px;border-radius:12px;background:var(--surface);border:1px solid var(--border);text-align:left">
          ${showSubHanzi ? `<div class="font-hanzi" style="font-size:calc(1.25rem * var(--hanzi-scale));font-weight:700">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(curr.hanzi, curr.pinyin) : escapeHtml(curr.hanzi)}</div>` : ''}
          ${showSubPinyin ? `<div style="color:var(--primary);font-size:0.9rem;font-weight:600;margin-top:2px">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(curr.pinyin) : escapeHtml(curr.pinyin)}</div>` : ''}
          ${showSubVi ? `<div class="muted" style="margin-top:2px">${escapeHtml(curr.vi)}</div>` : ''}
        </div>` : ''}

      <div class="mt-3 pt-2" style="border-top:1px dashed var(--border);display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap">
        <button id="lst-shadow-btn" class="btn btn-sm ${_shadowRecording ? 'btn-danger' : 'btn-ghost'}">
          ${_shadowRecording ? '⏹ Dừng ghi âm' : '🎙️ Luyện nhại giọng (Shadowing)'}
        </button>
        ${_shadowAudioUrl ? `<audio controls src="${_shadowAudioUrl}" style="height:32px;max-width:240px"></audio>` : `<span class="muted" style="font-size:0.74rem">Ghi âm giọng đọc của bạn để đối chiếu với âm thanh mẫu</span>`}
      </div>
    </div>

    <div class="mt-3">
      ${curr.type === 'dictation' ? `
        <strong style="font-size:0.92rem">${escapeHtml(t('listen.dictPrompt'))}</strong>
        <div class="row mt-2">
          <input id="lst-dict-input" class="input" style="flex:1" placeholder="jintian tianqi hen hao" />
          <button id="lst-dict-check" class="btn btn-accent">${escapeHtml(t('listen.check'))}</button>
        </div>
      ` : `
        <strong style="font-size:0.92rem">${escapeHtml(curr.question || 'Chọn đáp án đúng nhất:')}</strong>
        <div class="stack mt-2">
          ${(curr.options || []).map((o, i) => `<button class="opt-btn lst-opt" data-idx="${i}">${escapeHtml(o)}</button>`).join('')}
        </div>
      `}
      <div id="lst-fb" class="feedback-box hidden"></div>
    </div>

    <div class="mt-3 row-between">
      <button id="lst-prev" class="btn btn-ghost">${escapeHtml(t('listen.prev'))}</button>
      <button id="lst-next" class="btn btn-primary">${escapeHtml(t('listen.next'))}</button>
    </div>
  `;

  const initAp = detailEl.querySelector('#listen-audio-player');
  if (initAp) {
    initAp.playbackRate = Math.max(0.5, Math.min(1.5, state.listeningRate || 1));
    initAp.loop = listenLoop;
  }

  detailEl.querySelectorAll('.lst-rate-btn').forEach(b => b.onclick = () => {
    state.listeningRate = Math.max(0.5, Math.min(1.5, parseFloat(b.dataset.rate) || 1));
    const ap = detailEl.querySelector('#listen-audio-player');
    if (ap) ap.playbackRate = state.listeningRate;
    detailEl.querySelectorAll('.lst-rate-btn').forEach(btn => {
      btn.classList.toggle('chip-active', parseFloat(btn.dataset.rate) === state.listeningRate);
    });
    saveState();
  });
  detailEl.querySelector('#lst-loop-btn').onclick = () => {
    listenLoop = !listenLoop;
    const ap = detailEl.querySelector('#listen-audio-player');
    if (ap) ap.loop = listenLoop;
    const lb = detailEl.querySelector('#lst-loop-btn');
    if (lb) lb.classList.toggle('chip-active', listenLoop);
  };
  detailEl.querySelector('#lst-shadow-btn').onclick = () => toggleShadowRecording(() => renderListeningDetail(list));

  const playCurrent = (btn) => {
    try {
      recordStudyActivity(1);
      const ap = detailEl.querySelector('#listen-audio-player');
      if (ap && hasMp3) {
        if (!ap.paused) { ap.pause(); return; }
        window.AudioEngine.stop();
        ap.loop = listenLoop;
        ap.playbackRate = Math.max(0.5, Math.min(1.5, state.listeningRate || 1));
        ap.onended = () => {
          console.log(`[AUDIO] engine=mp3, text="${curr.hanzi.slice(0, 40)}", rate=${ap.playbackRate}, voice=${curr.audioPath}, status=ended`);
        };
        ap.onerror = () => {
          console.log(`[AUDIO] engine=mp3, text="${curr.hanzi.slice(0, 40)}", rate=${ap.playbackRate}, voice=${curr.audioPath}, status=error, fallback=tts`);
          window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, btn, skipMp3: true });
        };
        ap.play()
          .then(() => {
            console.log(`[AUDIO] engine=mp3, text="${curr.hanzi.slice(0, 40)}", rate=${ap.playbackRate}, voice=${curr.audioPath}, status=started`);
          })
          .catch((err) => {
            if (err && err.name === 'AbortError') return;
            console.log(`[AUDIO] engine=mp3, text="${curr.hanzi.slice(0, 40)}", rate=${ap.playbackRate}, voice=${curr.audioPath}, status=error, reason=${err?.name || 'rejected'}, fallback=tts`);
            window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, btn, skipMp3: true });
          });
      } else {
        window.AudioEngine.speak(curr.hanzi, {
          rate: state.listeningRate,
          audioPath: curr.audioPath,
          btn,
          onDone: () => { if (listenLoop && window._activeView === 'listening' && activeListenId === curr.id) setTimeout(() => playCurrent(null), 650); }
        });
      }
    } catch (err) {
      showToast('Không thể phát âm thanh: ' + err.message);
    }
  };
  detailEl.querySelector('#lst-play-btn').onclick = (e) => playCurrent(e.currentTarget);
  detailEl.querySelector('#lst-rewind-btn').onclick = () => {
    const ap = detailEl.querySelector('#listen-audio-player');
    if (ap && hasMp3) { ap.currentTime = Math.max(0, ap.currentTime - 5); ap.play().catch(() => {}); }
    else window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate });
  };
  detailEl.querySelector('#lst-sub-hz').onclick = () => { showSubHanzi = !showSubHanzi; renderListeningDetail(list); };
  detailEl.querySelector('#lst-sub-py').onclick = () => { showSubPinyin = !showSubPinyin; renderListeningDetail(list); };
  detailEl.querySelector('#lst-sub-vi').onclick = () => { showSubVi = !showSubVi; renderListeningDetail(list); };

  const markResult = (ok, msg) => {
    const fb = detailEl.querySelector('#lst-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = msg;
    playFxTone(ok);
    recordStudyActivity(1);
    if (ok) {
      if (!state.listeningDone.includes(curr.id)) {
        state.listeningDone.push(curr.id);
        addXp(12);
      }
      if (window.Engagement) window.Engagement.trackQuest('listen', 1);
      const btn = document.querySelector(`#lst-sidebar-list [data-lid="${curr.id}"] .lst-done-mark`);
      if (btn) btn.textContent = '✅';
    } else {
      addMistake({ source: 'Luyện nghe', hanzi: curr.hanzi, pinyin: curr.pinyin, note: curr.vi });
    }
    saveState();
  };

  detailEl.querySelectorAll('.lst-opt').forEach(b => b.onclick = () => {
    const idx = parseInt(b.dataset.idx, 10);
    const ansIdx = curr.answerIdx ?? curr.ans ?? 0;
    const ok = idx === ansIdx;
    detailEl.querySelectorAll('.lst-opt').forEach((ob, i) => {
      ob.disabled = true;
      if (i === ansIdx) ob.classList.add('correct');
      else if (i === idx && !ok) ob.classList.add('wrong');
    });
    markResult(ok, (ok ? 'Chính xác! ' : 'Chưa đúng. ') + (curr.explanation || `${curr.hanzi} — ${curr.vi}`));
  });
  detailEl.querySelector('#lst-dict-check')?.addEventListener('click', () => {
    const raw = detailEl.querySelector('#lst-dict-input').value;
    if (!raw.trim()) return;
    const ok = normalizePinyinInput(raw) === normalizePinyinInput(curr.pinyin);
    markResult(ok, ok
      ? `Chuẩn xác! "${curr.hanzi}" — ${curr.pinyin} (${curr.vi})`
      : `Gần đúng rồi! Đáp án chuẩn: ${curr.pinyin} (${curr.hanzi} — ${curr.vi})`);
  });

  const idx = list.findIndex(x => x.id === curr.id);
  detailEl.querySelector('#lst-prev').onclick = () => {
    window.AudioEngine.stop();
    activeListenId = list[(idx - 1 + list.length) % list.length].id;
    showSubHanzi = false; showSubPinyin = false; showSubVi = false;
    renderListeningDetail(list);
    document.querySelector('#lst-sidebar-list .list-item.active')?.scrollIntoView({ block: 'nearest' });
  };
  detailEl.querySelector('#lst-next').onclick = () => {
    window.AudioEngine.stop();
    activeListenId = list[(idx + 1) % list.length].id;
    showSubHanzi = false; showSubPinyin = false; showSubVi = false;
    renderListeningDetail(list);
    document.querySelector('#lst-sidebar-list .list-item.active')?.scrollIntoView({ block: 'nearest' });
  };
  if (window.lucide) lucide.createIcons();
}

function renderListening() {
  const el = document.getElementById('view-listening');
  if (!el) return;
  const existingScroll = el.querySelector('#lst-sidebar-list');
  if (existingScroll) _listenListScrollTop = existingScroll.scrollTop;
  const lang = getLang();

  const studioTabs = `
    <div class="row-between mb-3" style="flex-wrap:wrap;gap:8px">
      <div class="subtabs">
        <button class="subtab ${listenStudioTab === 'lessons' ? 'active' : ''}" data-ltab="lessons">🎧 ${lang === 'en' ? 'Listening Lab' : 'Luyện nghe'} (${(window.DATA.listening || []).length})</button>
        <button class="subtab ${listenStudioTab === 'tones' ? 'active' : ''}" data-ltab="tones">🎯 ${lang === 'en' ? 'Tone Ear Trainer' : 'Phân biệt Thanh điệu'}</button>
      </div>
      <div class="row" style="gap:6px">
        <button type="button" id="lst-test-audio-btn" class="btn btn-sm btn-ghost" title="Kiểm tra nhanh loa tiếng Trung (zh-CN)">🔊 Kiểm tra loa (Test Audio)</button>
        <button type="button" id="lst-test-mp3-btn" class="btn btn-sm btn-ghost" title="Kiểm tra file MP3 Offline (l1.mp3)">🎵 Thử MP3</button>
      </div>
    </div>
  `;

  if (listenStudioTab === 'tones') {
    const drill = TONE_TRAINER_DRILLS[toneDrillIdx % TONE_TRAINER_DRILLS.length];
    if (toneTargetIdx < 0 || toneTargetIdx >= drill.options.length) {
      toneTargetIdx = Math.floor(Math.random() * drill.options.length);
    }
    const targetObj = drill.options[toneTargetIdx];
    el.innerHTML = studioTabs + `
      <div class="card" style="max-width:680px;margin:0 auto">
        <div class="row-between mb-2">
          <div class="row" style="gap:6px">
            <span class="badge badge-red">${escapeHtml(drill.group)}</span>
            <span class="muted" style="font-size:0.78rem">Bài ${(toneDrillIdx % TONE_TRAINER_DRILLS.length) + 1}/${TONE_TRAINER_DRILLS.length}</span>
          </div>
          <span class="muted">Đúng: <strong>${toneScore.ok}/${toneScore.total}</strong> · Chuỗi: 🔥 ${toneScore.streak}</span>
        </div>
        <div style="text-align:center;padding:22px 12px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border)">
          <div style="font-size:2.4rem">👂</div>
          <p class="muted" style="margin:6px 0 12px">Bấm nghe rồi chọn đúng từ & thanh điệu bạn vừa nghe được:</p>
          <button id="tone-play-btn" class="btn btn-primary btn-lg">🔊 Nghe phát âm</button>
        </div>
        <div class="grid grid-2 mt-3" style="gap:10px">
          ${drill.options.map((o, i) => `
            <div style="position:relative">
              <button class="opt-btn tone-opt w-full" data-idx="${i}" style="padding-right:46px">
                <div class="font-hanzi" style="font-size:1.35rem;font-weight:700">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(o.hz, o.py) : escapeHtml(o.hz)} <span style="font-size:0.9rem;font-family:inherit">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(o.py) : escapeHtml(o.py)}</span></div>
                <div class="muted" style="font-size:0.78rem">${escapeHtml(o.vi)}</div>
              </button>
              <button type="button" class="icon-btn-sm tone-cmp-speak hidden" data-speak="${escapeHtml(o.hz)}" title="Nghe so sánh từ này" style="position:absolute;top:50%;right:10px;transform:translateY(-50%)">🔊</button>
            </div>
          `).join('')}
        </div>
        <div id="tone-fb" class="feedback-box hidden"></div>
        <div class="mt-3 row-between">
          <button id="tone-prev" class="btn btn-ghost">← Câu trước</button>
          <button id="tone-next" class="btn btn-primary">Câu tiếp theo →</button>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-ltab]').forEach(b => b.onclick = () => { window.AudioEngine.stop(); listenStudioTab = b.dataset.ltab; renderListening(); });
    el.querySelector('#lst-test-audio-btn')?.addEventListener('click', (e) => window.AudioEngine.testAudio(e.currentTarget));
    el.querySelector('#lst-test-mp3-btn')?.addEventListener('click', (e) => window.AudioEngine.speak('你好，我叫大卫，我是学生。', { audioPath: 'audio/l1.mp3', rate: state.listeningRate || 1, btn: e.currentTarget }));
    el.querySelector('#tone-play-btn').onclick = (e) => {
      window.AudioEngine.stop();
      window.AudioEngine.speak(targetObj.hz, { rate: 0.85, btn: e.currentTarget });
    };
    el.querySelectorAll('.tone-cmp-speak').forEach(sb => sb.onclick = (e) => {
      e.stopPropagation();
      window.AudioEngine.stop();
      window.AudioEngine.speak(sb.dataset.speak, { rate: 0.85, btn: e.currentTarget });
    });
    el.querySelectorAll('.tone-opt').forEach(b => b.onclick = () => {
      if (toneAnswered) return;
      toneAnswered = true;
      const idx = parseInt(b.dataset.idx, 10);
      const ok = idx === toneTargetIdx;
      toneScore.total++;
      if (ok) { toneScore.ok++; toneScore.streak++; addXp(8); if (window.Engagement) window.Engagement.trackQuest('listen', 1); }
      else { toneScore.streak = 0; addMistake({ source: 'Thanh điệu', hanzi: targetObj.hz, pinyin: targetObj.py, note: targetObj.vi }); }
      recordStudyActivity(1); playFxTone(ok); saveState();
      el.querySelectorAll('.tone-opt').forEach((ob, i) => {
        ob.disabled = true;
        if (i === toneTargetIdx) ob.classList.add('correct');
        else if (i === idx && !ok) ob.classList.add('wrong');
      });
      el.querySelectorAll('.tone-cmp-speak').forEach(sb => sb.classList.remove('hidden'));
      const fb = el.querySelector('#tone-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
      fb.textContent = `${ok ? 'Chuẩn xác! (+8 XP)' : 'Chưa đúng.'} Đáp án: ${targetObj.hz} (${targetObj.py}) — ${targetObj.vi}. Bấm 🔊 trên từng đáp án để nghe so sánh!`;
    });
    el.querySelector('#tone-prev').onclick = () => { selectToneDrill(toneDrillIdx - 1); renderListening(); };
    el.querySelector('#tone-next').onclick = () => { selectToneDrill(toneDrillIdx + 1); renderListening(); };
    return;
  }

  const list = getFilteredListeningList();
  if (!list.length) {
    el.innerHTML = studioTabs + `<div class="card" style="text-align:center;padding:42px"><h3>Không tìm thấy bài nghe phù hợp</h3><button class="btn btn-primary mt-2" id="lst-reset-filter">Hiện tất cả</button></div>`;
    el.querySelectorAll('[data-ltab]').forEach(b => b.onclick = () => { listenStudioTab = b.dataset.ltab; renderListening(); });
  el.querySelector('#lst-test-audio-btn')?.addEventListener('click', (e) => window.AudioEngine.testAudio(e.currentTarget));
  el.querySelector('#lst-test-mp3-btn')?.addEventListener('click', (e) => window.AudioEngine.speak('你好，我叫大卫，我是学生。', { audioPath: 'audio/l1.mp3', rate: state.listeningRate || 1, btn: e.currentTarget }));
    el.querySelector('#lst-reset-filter').onclick = () => { listenSourceFilter = 'all'; listenTopicFilter = 'all'; renderListening(); };
    return;
  }

  const curr = list.find(x => x.id === activeListenId) || list[0];
  activeListenId = curr.id;
  const doneCount = list.filter(x => state.listeningDone.includes(x.id)).length;
  const mp3Count = list.filter(x => x.audioPath).length;

  el.innerHTML = studioTabs + `
    <div class="split-layout">
      <div class="card" style="padding:14px">
        <div class="row-between mb-2">
          <strong style="font-size:0.88rem">${escapeHtml(t('listen.listTitle'))}</strong>
          <span id="lst-done-badge" class="badge badge-green">${doneCount}/${list.length}</span>
        </div>
        <select id="lst-topic-sel" class="select mb-2">
          <option value="all" ${listenTopicFilter === 'all' ? 'selected' : ''}>${escapeHtml(t('listen.allTopics'))}</option>
          ${Object.entries(LISTEN_TOPICS).map(([k, cfg]) => `<option value="${k}" ${listenTopicFilter === k ? 'selected' : ''}>${escapeHtml(lang === 'en' ? cfg.labelEn : cfg.labelVi)}</option>`).join('')}
          <option value="daily" ${listenTopicFilter === 'daily' ? 'selected' : ''}>${lang === 'en' ? 'Daily life & Weather' : 'Đời sống & Thời tiết'}</option>
        </select>
        <select id="lst-filter-sel" class="select mb-2">
          <option value="all" ${listenSourceFilter === 'all' ? 'selected' : ''}>${escapeHtml(t('listen.allItems'))} (${list.length})</option>
          <option value="mp3" ${listenSourceFilter === 'mp3' ? 'selected' : ''}>${escapeHtml(t('listen.mp3Only'))} (${mp3Count})</option>
          <option value="todo" ${listenSourceFilter === 'todo' ? 'selected' : ''}>${escapeHtml(t('listen.todoOnly'))}</option>
        </select>
        <div id="lst-sidebar-list" class="list-scroll">
          ${list.map(it => {
            const done = state.listeningDone.includes(it.id);
            return `
              <button type="button" class="list-item ${it.id === curr.id ? 'active' : ''}" data-lid="${escapeHtml(it.id)}">
                <div style="min-width:0">
                  <div class="row" style="gap:5px">
                    <span class="badge">HSK ${it.hsk}</span>
                    ${it.audioPath ? '<span class="badge badge-green">MP3</span>' : ''}
                    <span class="muted" style="font-size:0.7rem">${it.type === 'dictation' ? 'Pinyin' : 'MC'}</span>
                  </div>
                  <div style="font-size:0.82rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px">${escapeHtml(it.title)}</div>
                </div>
                <span class="lst-done-mark">${done ? '✅' : '○'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div id="lst-detail-card" class="card"></div>
    </div>
  `;

  el.querySelectorAll('[data-ltab]').forEach(b => b.onclick = () => { listenStudioTab = b.dataset.ltab; renderListening(); });
  el.querySelector('#lst-test-audio-btn')?.addEventListener('click', (e) => window.AudioEngine.testAudio(e.currentTarget));
  el.querySelector('#lst-test-mp3-btn')?.addEventListener('click', (e) => window.AudioEngine.speak('你好，我叫大卫，我是学生。', { audioPath: 'audio/l1.mp3', rate: state.listeningRate || 1, btn: e.currentTarget }));
  el.querySelector('#lst-topic-sel').onchange = (e) => { listenTopicFilter = e.target.value; _listenListScrollTop = 0; renderListening(); };
  el.querySelector('#lst-filter-sel').onchange = (e) => { listenSourceFilter = e.target.value; _listenListScrollTop = 0; renderListening(); };

  const sidebarList = el.querySelector('#lst-sidebar-list');
  if (sidebarList) {
    sidebarList.scrollTop = _listenListScrollTop;
    requestAnimationFrame(() => { sidebarList.scrollTop = _listenListScrollTop; });
    sidebarList.addEventListener('scroll', () => { _listenListScrollTop = sidebarList.scrollTop; }, { passive: true });
    // Event delegation: selecting a lesson updates ONLY the right card, NEVER rebuilds the left list!
    sidebarList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lid]');
      if (!btn) return;
      window.AudioEngine.stop();
      activeListenId = btn.dataset.lid;
      showSubHanzi = false; showSubPinyin = false; showSubVi = false;
      renderListeningDetail(list);
    });
  }

  renderListeningDetail(list);
}
