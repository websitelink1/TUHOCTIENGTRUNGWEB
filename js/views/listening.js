/* ==================== LISTENING LAB (300 ITEMS · TOPICS · SUBTITLES) ==================== */
let activeListenId = 'l1';
let listenSourceFilter = 'all'; // all | mp3 | todo
let listenTopicFilter = 'all';  // all | greetings | shopping | directions | food | work | daily
let showSubHanzi = false;
let showSubPinyin = false;
let showSubVi = false;

const LISTEN_TOPICS = {
  greetings:  { labelVi: 'Chào hỏi & Giới thiệu', labelEn: 'Greetings', re: /你好|再见|谢谢|叫|名字|认识|朋友|学生|老师|家|爸爸|妈妈|姐姐|哥哥|弟弟|妹妹|岁|人/ },
  shopping:   { labelVi: 'Mua sắm & Giá cả', labelEn: 'Shopping', re: /买|卖|钱|块|元|毛|贵|便宜|衣服|鞋|商店|超市|手机|电脑|书/ },
  directions: { labelVi: 'Hỏi đường & Di chuyển', labelEn: 'Directions', re: /走|去|来|哪儿|哪里|远|近|车|出租|地铁|机场|医院|学校|路|左|右|前|后|楼|电梯/ },
  food:       { labelVi: 'Nhà hàng & Ăn uống', labelEn: 'Food & Dining', re: /吃|喝|饭|菜|面|茶|水|咖啡|牛奶|苹果|西瓜|杯|饿|渴|好吃|点|饭店|厨房/ },
  work:       { labelVi: 'Công việc & Học tập', labelEn: 'Work & Study', re: /工作|公司|开会|上班|老板|电脑|电话|发|作业|考试|学习|汉语|中文|写|读|问|懂|问题|打算/ }
};

function classifyListenTopic(item) {
  const txt = `${item.title || ''} ${item.hanzi || ''}`;
  for (const [k, cfg] of Object.entries(LISTEN_TOPICS)) {
    if (cfg.re.test(txt)) return k;
  }
  return 'daily';
}

function normalizePinyinInput(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function renderListening() {
  const el = document.getElementById('view-listening');
  if (!el) return;
  const lang = getLang();

  let list = (window.DATA.listening || []).map(x => ({ ...x, _topic: classifyListenTopic(x) }));
  if (state.hskFilter !== 'all') list = list.filter(x => String(x.hsk) === state.hskFilter);
  if (listenTopicFilter !== 'all') list = list.filter(x => x._topic === listenTopicFilter);
  if (listenSourceFilter === 'mp3') list = list.filter(x => !!x.audioPath);
  else if (listenSourceFilter === 'todo') list = list.filter(x => !state.listeningDone.includes(x.id));

  if (!list.length) {
    el.innerHTML = `<div class="card" style="text-align:center;padding:42px"><h3>Không tìm thấy bài nghe phù hợp</h3><button class="btn btn-primary mt-2" id="lst-reset-filter">Hiện tất cả</button></div>`;
    el.querySelector('#lst-reset-filter').onclick = () => { listenSourceFilter = 'all'; listenTopicFilter = 'all'; renderListening(); };
    return;
  }

  const curr = list.find(x => x.id === activeListenId) || list[0];
  activeListenId = curr.id;
  const doneCount = list.filter(x => state.listeningDone.includes(x.id)).length;
  const mp3Count = list.filter(x => x.audioPath).length;
  const hasMp3 = !!curr.audioPath;
  const hasZhVoice = !!window.AudioEngine.findChineseVoice();
  const anySubOn = showSubHanzi || showSubPinyin || showSubVi;

  el.innerHTML = `
    <div class="split-layout">
      <div class="card" style="padding:14px">
        <div class="row-between mb-2">
          <strong style="font-size:0.88rem">${escapeHtml(t('listen.listTitle'))}</strong>
          <span class="badge badge-green">${doneCount}/${list.length}</span>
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
        <div class="list-scroll">
          ${list.map(it => {
            const done = state.listeningDone.includes(it.id);
            return `
              <button class="list-item ${it.id === curr.id ? 'active' : ''}" data-lid="${escapeHtml(it.id)}">
                <div style="min-width:0">
                  <div class="row" style="gap:5px">
                    <span class="badge">HSK ${it.hsk}</span>
                    ${it.audioPath ? '<span class="badge badge-green">MP3</span>' : ''}
                    <span class="muted" style="font-size:0.7rem">${it.type === 'dictation' ? 'Pinyin' : 'MC'}</span>
                  </div>
                  <div style="font-size:0.82rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px">${escapeHtml(it.title)}</div>
                </div>
                <span>${done ? '✅' : '○'}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="card">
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
          </div>
          ${hasMp3 ? `<div class="mt-2"><audio id="listen-audio-player" controls src="${escapeHtml(curr.audioPath)}" style="width:100%;max-width:440px;height:38px"></audio></div>` : ''}

          <div class="row mt-3" style="justify-content:center;gap:6px">
            <button id="lst-sub-hz" class="chip-btn ${showSubHanzi ? 'chip-active' : ''}">${showSubHanzi ? '👁 ' : ''}${escapeHtml(t('listen.subHanzi'))}</button>
            <button id="lst-sub-py" class="chip-btn ${showSubPinyin ? 'chip-active' : ''}">${showSubPinyin ? '👁 ' : ''}${escapeHtml(t('listen.subPinyin'))}</button>
            <button id="lst-sub-vi" class="chip-btn ${showSubVi ? 'chip-active' : ''}">${showSubVi ? '👁 ' : ''}${escapeHtml(t('listen.subVi'))}</button>
          </div>

          ${anySubOn ? `
            <div class="mt-2" style="padding:12px 14px;border-radius:12px;background:var(--surface);border:1px solid var(--border);text-align:left">
              ${showSubHanzi ? `<div class="font-hanzi" style="font-size:calc(1.25rem * var(--hanzi-scale));font-weight:700">${escapeHtml(curr.hanzi)}</div>` : ''}
              ${showSubPinyin ? `<div style="color:var(--primary);font-size:0.9rem;font-weight:600;margin-top:2px">${escapeHtml(curr.pinyin)}</div>` : ''}
              ${showSubVi ? `<div class="muted" style="margin-top:2px">${escapeHtml(curr.vi)}</div>` : ''}
            </div>` : ''}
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
      </div>
    </div>
  `;

  el.querySelector('#lst-topic-sel').onchange = (e) => { listenTopicFilter = e.target.value; renderListening(); };
  el.querySelector('#lst-filter-sel').onchange = (e) => { listenSourceFilter = e.target.value; renderListening(); };
  el.querySelectorAll('[data-lid]').forEach(b => b.onclick = () => {
    window.AudioEngine.stop();
    activeListenId = b.dataset.lid;
    showSubHanzi = false; showSubPinyin = false; showSubVi = false;
    renderListening();
  });
  el.querySelectorAll('.lst-rate-btn').forEach(b => b.onclick = () => {
    state.listeningRate = parseFloat(b.dataset.rate);
    const ap = el.querySelector('#listen-audio-player');
    if (ap) ap.playbackRate = state.listeningRate;
    saveState();
    renderListening();
  });
  el.querySelector('#lst-play-btn').onclick = (e) => {
    try {
      recordStudyActivity(1);
      const ap = el.querySelector('#listen-audio-player');
      if (ap && hasMp3) {
        if (!ap.paused) { ap.pause(); return; }
        window.AudioEngine.stop();
        ap.playbackRate = state.listeningRate || 1;
        ap.play().catch(() => window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, btn: e.currentTarget }));
      } else {
        window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, audioPath: curr.audioPath, btn: e.currentTarget });
      }
    } catch (err) {
      showToast('Không thể phát âm thanh: ' + err.message);
    }
  };
  el.querySelector('#lst-rewind-btn').onclick = () => {
    const ap = el.querySelector('#listen-audio-player');
    if (ap && hasMp3) {
      ap.currentTime = Math.max(0, ap.currentTime - 5);
      ap.play().catch(() => {});
    } else {
      window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate });
    }
  };
  el.querySelector('#lst-sub-hz').onclick = () => { showSubHanzi = !showSubHanzi; renderListening(); };
  el.querySelector('#lst-sub-py').onclick = () => { showSubPinyin = !showSubPinyin; renderListening(); };
  el.querySelector('#lst-sub-vi').onclick = () => { showSubVi = !showSubVi; renderListening(); };

  const markResult = (ok, msg) => {
    const fb = el.querySelector('#lst-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = msg;
    playFxTone(ok);
    recordStudyActivity(1);
    if (ok) {
      if (!state.listeningDone.includes(curr.id)) {
        state.listeningDone.push(curr.id);
        addXp(12);
      }
    } else {
      addMistake({ source: 'Luyện nghe', hanzi: curr.hanzi, pinyin: curr.pinyin, note: curr.vi });
    }
    saveState();
  };

  el.querySelectorAll('.lst-opt').forEach(b => b.onclick = () => {
    const idx = parseInt(b.dataset.idx, 10);
    const ansIdx = curr.answerIdx ?? curr.ans ?? 0;
    const ok = idx === ansIdx;
    el.querySelectorAll('.lst-opt').forEach((ob, i) => {
      ob.disabled = true;
      if (i === ansIdx) ob.classList.add('correct');
      else if (i === idx && !ok) ob.classList.add('wrong');
    });
    markResult(ok, (ok ? 'Chính xác! ' : 'Chưa đúng. ') + (curr.explanation || `${curr.hanzi} — ${curr.vi}`));
  });
  el.querySelector('#lst-dict-check')?.addEventListener('click', () => {
    const raw = el.querySelector('#lst-dict-input').value;
    if (!raw.trim()) return;
    const got = normalizePinyinInput(raw);
    const target = normalizePinyinInput(curr.pinyin);
    const ok = got === target;
    markResult(ok, ok
      ? `Chuẩn xác! "${curr.hanzi}" — ${curr.pinyin} (${curr.vi})`
      : `Gần đúng rồi! Đáp án chuẩn: ${curr.pinyin} (${curr.hanzi} — ${curr.vi})`);
  });

  const idx = list.findIndex(x => x.id === curr.id);
  el.querySelector('#lst-prev').onclick = () => {
    window.AudioEngine.stop();
    activeListenId = list[(idx - 1 + list.length) % list.length].id;
    showSubHanzi = false; showSubPinyin = false; showSubVi = false;
    renderListening();
  };
  el.querySelector('#lst-next').onclick = () => {
    window.AudioEngine.stop();
    activeListenId = list[(idx + 1) % list.length].id;
    showSubHanzi = false; showSubPinyin = false; showSubVi = false;
    renderListening();
  };
  if (window.lucide) lucide.createIcons();
}
