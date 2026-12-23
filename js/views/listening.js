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

// Tone Ear Trainer state
let toneDrillIdx = 0;
let toneScore = { ok: 0, total: 0, streak: 0 };
const TONE_TRAINER_DRILLS = [
  { group: 'Thanh 1–4 (ma)', target: 0, options: [
    { hz: '妈', py: 'mā', vi: 'Mẹ (Thanh 1)' },
    { hz: '麻', py: 'má', vi: 'Tê / cây gai (Thanh 2)' },
    { hz: '马', py: 'mǎ', vi: 'Con ngựa (Thanh 3)' },
    { hz: '骂', py: 'mà', vi: 'Mắng (Thanh 4)' }
  ]},
  { group: 'Thanh 1–4 (ma)', target: 2, options: [
    { hz: '妈', py: 'mā', vi: 'Mẹ (Thanh 1)' },
    { hz: '麻', py: 'má', vi: 'Tê / cây gai (Thanh 2)' },
    { hz: '马', py: 'mǎ', vi: 'Con ngựa (Thanh 3)' },
    { hz: '骂', py: 'mà', vi: 'Mắng (Thanh 4)' }
  ]},
  { group: 'Thanh 3 vs 4 (mai)', target: 0, options: [
    { hz: '买', py: 'mǎi', vi: 'Mua (Thanh 3)' },
    { hz: '卖', py: 'mài', vi: 'Bán (Thanh 4)' }
  ]},
  { group: 'Thanh 3 vs 4 (mai)', target: 1, options: [
    { hz: '买', py: 'mǎi', vi: 'Mua (Thanh 3)' },
    { hz: '卖', py: 'mài', vi: 'Bán (Thanh 4)' }
  ]},
  { group: 'Thanh 1 vs 4 (shu)', target: 0, options: [
    { hz: '书', py: 'shū', vi: 'Sách (Thanh 1)' },
    { hz: '树', py: 'shù', vi: 'Cây (Thanh 4)' }
  ]},
  { group: 'Thanh 1 vs 2 (ting)', target: 1, options: [
    { hz: '听', py: 'tīng', vi: 'Nghe (Thanh 1)' },
    { hz: '停', py: 'tíng', vi: 'Dừng lại (Thanh 2)' }
  ]},
  { group: 'Thanh 2 vs 3 (xue)', target: 0, options: [
    { hz: '学', py: 'xué', vi: 'Học (Thanh 2)' },
    { hz: '雪', py: 'xuě', vi: 'Tuyết (Thanh 3)' }
  ]},
  { group: 'Thanh 1 vs 2 (chuang)', target: 1, options: [
    { hz: '窗', py: 'chuāng', vi: 'Cửa sổ (Thanh 1)' },
    { hz: '床', py: 'chuáng', vi: 'Cái giường (Thanh 2)' }
  ]},
  { group: 'Thanh 3 vs 4 (wen)', target: 1, options: [
    { hz: '吻', py: 'wěn', vi: 'Hôn (Thanh 3)' },
    { hz: '问', py: 'wèn', vi: 'Hỏi (Thanh 4)' }
  ]},
  { group: 'Thanh 1–4 (shi)', target: 3, options: [
    { hz: '师', py: 'shī', vi: 'Thầy (Thanh 1)' },
    { hz: '十', py: 'shí', vi: 'Số 10 (Thanh 2)' },
    { hz: '使', py: 'shǐ', vi: 'Khiến cho (Thanh 3)' },
    { hz: '是', py: 'shì', vi: 'Là (Thanh 4)' }
  ]},
  { group: 'Cặp dễ nhầm (số 4 vs 10)', target: 0, options: [
    { hz: '四', py: 'sì', vi: 'Số 4 (Thanh 4)' },
    { hz: '十', py: 'shí', vi: 'Số 10 (Thanh 2)' }
  ]},
  { group: 'Cặp dễ nhầm (ngủ vs sủi cảo)', target: 0, options: [
    { hz: '睡觉', py: 'shuìjiào', vi: 'Ngủ (4–4)' },
    { hz: '水饺', py: 'shuǐjiǎo', vi: 'Sủi cảo (3–3)' }
  ]},
  { group: 'Cặp dễ nhầm (đôi mắt vs mắt kính)', target: 1, options: [
    { hz: '眼睛', py: 'yǎnjing', vi: 'Đôi mắt (3–nhẹ)' },
    { hz: '眼镜', py: 'yǎnjìng', vi: 'Mắt kính (3–4)' }
  ]},
  { group: 'Cặp dễ nhầm (luyện tập vs liên hệ)', target: 0, options: [
    { hz: '练习', py: 'liànxí', vi: 'Luyện tập (4–2)' },
    { hz: '联系', py: 'liánxì', vi: 'Liên hệ (2–4)' }
  ]}
];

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

  detailEl.querySelectorAll('.lst-rate-btn').forEach(b => b.onclick = () => {
    state.listeningRate = parseFloat(b.dataset.rate);
    const ap = detailEl.querySelector('#listen-audio-player');
    if (ap) ap.playbackRate = state.listeningRate;
    saveState();
    renderListeningDetail(list);
  });
  detailEl.querySelector('#lst-loop-btn').onclick = () => { listenLoop = !listenLoop; renderListeningDetail(list); };
  detailEl.querySelector('#lst-shadow-btn').onclick = () => toggleShadowRecording(() => renderListeningDetail(list));

  const playCurrent = (btn) => {
    try {
      recordStudyActivity(1);
      const ap = detailEl.querySelector('#listen-audio-player');
      if (ap && hasMp3) {
        if (!ap.paused) { ap.pause(); return; }
        window.AudioEngine.stop();
        ap.loop = listenLoop;
        ap.playbackRate = state.listeningRate || 1;
        ap.play().catch(() => window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, btn }));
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
    <div class="row-between mb-3">
      <div class="subtabs">
        <button class="subtab ${listenStudioTab === 'lessons' ? 'active' : ''}" data-ltab="lessons">🎧 ${lang === 'en' ? 'Listening Lab' : 'Luyện nghe'} (${(window.DATA.listening || []).length})</button>
        <button class="subtab ${listenStudioTab === 'tones' ? 'active' : ''}" data-ltab="tones">🎯 ${lang === 'en' ? 'Tone Ear Trainer' : 'Phân biệt Thanh điệu'}</button>
      </div>
    </div>
  `;

  if (listenStudioTab === 'tones') {
    const drill = TONE_TRAINER_DRILLS[toneDrillIdx % TONE_TRAINER_DRILLS.length];
    const targetObj = drill.options[drill.target];
    el.innerHTML = studioTabs + `
      <div class="card" style="max-width:660px;margin:0 auto">
        <div class="row-between mb-2">
          <span class="badge badge-red">${escapeHtml(drill.group)}</span>
          <span class="muted">Đúng: <strong>${toneScore.ok}/${toneScore.total}</strong> · Chuỗi: 🔥 ${toneScore.streak}</span>
        </div>
        <div style="text-align:center;padding:22px 12px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border)">
          <div style="font-size:2.4rem">👂</div>
          <p class="muted" style="margin:6px 0 12px">Bấm nghe rồi chọn đúng chữ & thanh điệu bạn vừa nghe được:</p>
          <button id="tone-play-btn" class="btn btn-primary btn-lg">🔊 Nghe phát âm</button>
        </div>
        <div class="grid grid-2 mt-3" style="gap:10px">
          ${drill.options.map((o, i) => `
            <button class="opt-btn tone-opt" data-idx="${i}">
              <div class="font-hanzi" style="font-size:1.35rem;font-weight:700">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(o.hz, o.py) : escapeHtml(o.hz)} <span style="font-size:0.9rem;font-family:inherit">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(o.py) : escapeHtml(o.py)}</span></div>
              <div class="muted" style="font-size:0.78rem">${escapeHtml(o.vi)}</div>
            </button>
          `).join('')}
        </div>
        <div id="tone-fb" class="feedback-box hidden"></div>
        <div class="mt-3 row-between">
          <button id="tone-prev" class="btn btn-ghost">← Câu trước</button>
          <button id="tone-next" class="btn btn-primary">Câu tiếp theo →</button>
        </div>
      </div>
    `;
    el.querySelectorAll('[data-ltab]').forEach(b => b.onclick = () => { listenStudioTab = b.dataset.ltab; renderListening(); });
    el.querySelector('#tone-play-btn').onclick = (e) => window.AudioEngine.speak(targetObj.hz, { rate: 0.85, btn: e.currentTarget });
    el.querySelectorAll('.tone-opt').forEach(b => b.onclick = () => {
      const idx = parseInt(b.dataset.idx, 10);
      const ok = idx === drill.target;
      toneScore.total++;
      if (ok) { toneScore.ok++; toneScore.streak++; addXp(8); }
      else { toneScore.streak = 0; addMistake({ source: 'Thanh điệu', hanzi: targetObj.hz, pinyin: targetObj.py, note: targetObj.vi }); }
      recordStudyActivity(1); playFxTone(ok); saveState();
      el.querySelectorAll('.tone-opt').forEach((ob, i) => {
        ob.disabled = true;
        if (i === drill.target) ob.classList.add('correct');
        else if (i === idx && !ok) ob.classList.add('wrong');
      });
      const fb = el.querySelector('#tone-fb');
      fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
      fb.textContent = `${ok ? 'Chuẩn xác! (+8 XP)' : 'Chưa đúng.'} Đáp án: ${targetObj.hz} (${targetObj.py}) — ${targetObj.vi}`;
    });
    el.querySelector('#tone-prev').onclick = () => { toneDrillIdx = (toneDrillIdx - 1 + TONE_TRAINER_DRILLS.length) % TONE_TRAINER_DRILLS.length; renderListening(); };
    el.querySelector('#tone-next').onclick = () => { toneDrillIdx++; renderListening(); };
    return;
  }

  const list = getFilteredListeningList();
  if (!list.length) {
    el.innerHTML = studioTabs + `<div class="card" style="text-align:center;padding:42px"><h3>Không tìm thấy bài nghe phù hợp</h3><button class="btn btn-primary mt-2" id="lst-reset-filter">Hiện tất cả</button></div>`;
    el.querySelectorAll('[data-ltab]').forEach(b => b.onclick = () => { listenStudioTab = b.dataset.ltab; renderListening(); });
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
