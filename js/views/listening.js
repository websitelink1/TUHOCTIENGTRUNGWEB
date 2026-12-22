/* ==================== LISTENING VIEW (300 ITEMS) ==================== */
let activeListenId = 'l1';
let listenSourceFilter = 'all'; // all | mp3 | todo
let listenScriptShown = false;

function normalizePinyinInput(s) {
  return String(s || '').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

function renderListening() {
  const el = document.getElementById('view-listening');
  if (!el) return;

  let list = window.DATA.listening || [];
  if (state.hskFilter !== 'all') list = list.filter(x => String(x.hsk) === state.hskFilter);
  if (listenSourceFilter === 'mp3') list = list.filter(x => !!x.audioPath);
  else if (listenSourceFilter === 'todo') list = list.filter(x => !state.listeningDone.includes(x.id));

  if (!list.length) {
    el.innerHTML = `<div class="card" style="text-align:center;padding:42px"><h3>Không tìm thấy bài nghe phù hợp</h3><button class="btn btn-primary mt-2" id="lst-reset-filter">Hiện tất cả</button></div>`;
    el.querySelector('#lst-reset-filter').onclick = () => { listenSourceFilter = 'all'; renderListening(); };
    return;
  }

  const curr = list.find(x => x.id === activeListenId) || list[0];
  activeListenId = curr.id;
  const doneCount = list.filter(x => state.listeningDone.includes(x.id)).length;
  const mp3Count = list.filter(x => x.audioPath).length;
  const hasMp3 = !!curr.audioPath;

  el.innerHTML = `
    <div class="split-layout">
      <div class="card" style="padding:14px">
        <div class="row-between mb-2">
          <strong style="font-size:0.88rem">Danh sách bài nghe</strong>
          <span class="badge badge-green">${doneCount}/${list.length} xong</span>
        </div>
        <select id="lst-filter-sel" class="select mb-2">
          <option value="all" ${listenSourceFilter === 'all' ? 'selected' : ''}>Tất cả bài (${list.length})</option>
          <option value="mp3" ${listenSourceFilter === 'mp3' ? 'selected' : ''}>MP3 Offline chuẩn (${mp3Count})</option>
          <option value="todo" ${listenSourceFilter === 'todo' ? 'selected' : ''}>Chưa hoàn thành</option>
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
                    <span class="muted" style="font-size:0.7rem">${it.type === 'dictation' ? 'Chép Pinyin' : 'Nghe hiểu'}</span>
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
            <span class="badge ${hasMp3 ? 'badge-green' : 'badge-gold'}">${hasMp3 ? '🎵 MP3 Offline chuẩn' : '🔊 Phát âm tự động (TTS)'}</span>
          </div>
          <div class="row" style="gap:4px">
            ${[0.65, 0.85, 1.0, 1.2].map(r => `<button class="chip-btn lst-rate-btn" data-rate="${r}" style="${(state.listeningRate || 0.85) === r ? 'background:var(--primary);color:#fff;border-color:var(--primary)' : ''}">${r}x</button>`).join('')}
          </div>
        </div>

        <h2 style="margin:6px 0 14px;font-size:1.25rem">${escapeHtml(curr.title)}</h2>

        <div style="padding:20px;border-radius:16px;background:var(--surface-2);border:1px solid var(--border);text-align:center">
          <button id="lst-play-btn" class="btn btn-primary btn-lg">
            <i data-lucide="volume-2"></i> Nghe đoạn ghi âm
          </button>
          ${hasMp3 ? `<div class="mt-2"><audio id="listen-audio-player" controls src="${escapeHtml(curr.audioPath)}" style="width:100%;max-width:420px;height:38px"></audio></div>` : ''}
          <div class="mt-2">
            <button id="lst-toggle-script" class="btn btn-sm btn-ghost">${listenScriptShown ? 'Ẩn chữ Hán & Pinyin' : 'Hiện chữ Hán & Pinyin'}</button>
          </div>
          <div id="lst-script-box" class="mt-2 ${listenScriptShown ? '' : 'hidden'}" style="padding:12px;border-radius:12px;background:var(--surface);border:1px solid var(--border);text-align:left">
            <div class="font-hanzi" style="font-size:1.25rem;font-weight:700">${escapeHtml(curr.hanzi)}</div>
            <div style="color:var(--primary);font-size:0.9rem;font-weight:600">${escapeHtml(curr.pinyin)}</div>
            <div class="muted">${escapeHtml(curr.vi)}</div>
          </div>
        </div>

        <div class="mt-3">
          ${curr.type === 'dictation' ? `
            <strong style="font-size:0.92rem">Nghe và gõ lại phiên âm Pinyin (có dấu hoặc không dấu đều được):</strong>
            <div class="row mt-2">
              <input id="lst-dict-input" class="input" style="flex:1" placeholder="Ví dụ: jintian tianqi hen hao" />
              <button id="lst-dict-check" class="btn btn-accent">Kiểm tra</button>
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
          <button id="lst-prev" class="btn btn-ghost">← Bài trước</button>
          <button id="lst-next" class="btn btn-primary">Bài tiếp theo →</button>
        </div>
      </div>
    </div>
  `;

  el.querySelector('#lst-filter-sel').onchange = (e) => { listenSourceFilter = e.target.value; renderListening(); };
  el.querySelectorAll('[data-lid]').forEach(b => b.onclick = () => {
    window.AudioEngine.stop();
    activeListenId = b.dataset.lid;
    listenScriptShown = false;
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
    recordStudyActivity(1);
    const ap = el.querySelector('#listen-audio-player');
    if (ap && hasMp3) {
      window.AudioEngine.stop();
      ap.currentTime = 0;
      ap.playbackRate = state.listeningRate || 0.85;
      ap.play().catch(() => window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, btn: e.currentTarget }));
    } else {
      window.AudioEngine.speak(curr.hanzi, { rate: state.listeningRate, audioPath: curr.audioPath, btn: e.currentTarget });
    }
  };
  el.querySelector('#lst-toggle-script').onclick = () => {
    listenScriptShown = !listenScriptShown;
    renderListening();
  };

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
      saveState();
    } else {
      addMistake({ source: 'Luyện nghe', hanzi: curr.hanzi, pinyin: curr.pinyin, note: curr.vi });
      saveState();
    }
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
    listenScriptShown = false;
    renderListening();
  };
  el.querySelector('#lst-next').onclick = () => {
    window.AudioEngine.stop();
    activeListenId = list[(idx + 1) % list.length].id;
    listenScriptShown = false;
    renderListening();
  };
  if (window.lucide) lucide.createIcons();
}
