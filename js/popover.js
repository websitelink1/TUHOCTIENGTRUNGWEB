/* ==================== CHINESE WORD SEGMENTER & HOVER POPOVER ==================== */
(function () {
  let dictIndex = null;
  let maxLen = 4;
  let hideTimer = null;
  let activeEntry = null;
  let activeCtx = null;

  function buildIndex() {
    if (dictIndex) return dictIndex;
    dictIndex = new Map();
    maxLen = 1;
    for (const v of (window.DATA.vocab || [])) {
      if (!v.hanzi) continue;
      dictIndex.set(v.hanzi, { hanzi: v.hanzi, pinyin: v.pinyin, pos: v.pos || 'HSK ' + v.hsk, meaning: v.meaning });
      if (v.hanzi.length > maxLen) maxLen = Math.min(6, v.hanzi.length);
    }
    for (const [hz, info] of Object.entries(window.DATA.extraDict || {})) {
      if (!dictIndex.has(hz)) {
        dictIndex.set(hz, { hanzi: hz, pinyin: info.p || info.pinyin || '', pos: info.pos || 'Từ phổ thông', meaning: info.m || info.meaning || '' });
        if (hz.length > maxLen) maxLen = Math.min(6, hz.length);
      }
    }
    return dictIndex;
  }

  function segment(sentence) {
    const dict = buildIndex();
    const s = String(sentence || '');
    const tokens = [];
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (!/[\u4e00-\u9fff]/.test(ch)) {
        tokens.push({ text: ch, isWord: false });
        i++;
        continue;
      }
      let matched = null;
      for (let len = Math.min(maxLen, s.length - i); len >= 1; len--) {
        const sub = s.slice(i, i + len);
        if (dict.has(sub)) {
          matched = { text: sub, isWord: true, entry: dict.get(sub) };
          i += len;
          break;
        }
      }
      if (matched) tokens.push(matched);
      else {
        tokens.push({ text: ch, isWord: true, entry: { hanzi: ch, pinyin: '—', pos: 'Hán tự', meaning: 'Chưa có trong từ điển nhanh — bấm lưu để tự ghi chú.' } });
        i++;
      }
    }
    return tokens;
  }

  function isSaved(hanzi) {
    return (state.customVocab || []).some(v => v.hanzi === hanzi);
  }

  function updateSaveBtn(hanzi) {
    const btn = document.getElementById('wp-save-btn');
    if (!btn) return;
    if (isSaved(hanzi)) {
      btn.textContent = '✓ Đã lưu — Bấm để bỏ';
      btn.className = 'btn btn-ghost btn-sm w-full';
    } else {
      btn.textContent = '+ Lưu vào Từ lưu ngoài';
      btn.className = 'btn btn-primary btn-sm w-full';
    }
  }

  function showPopover(target, entry, ctx) {
    const pop = document.getElementById('word-popover');
    if (!pop) return;
    clearTimeout(hideTimer);
    activeEntry = entry;
    activeCtx = ctx || null;
    document.getElementById('wp-hanzi').textContent = entry.hanzi;
    document.getElementById('wp-pinyin').textContent = entry.pinyin || '—';
    document.getElementById('wp-pos').textContent = entry.pos || 'Từ vựng';
    document.getElementById('wp-meaning').textContent = entry.meaning || '';
    updateSaveBtn(entry.hanzi);

    pop.classList.remove('hidden');
    const r = target.getBoundingClientRect();
    const pw = 270, ph = pop.offsetHeight || 160;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(12, Math.min(window.innerWidth - pw - 12, left));
    let top = r.top - ph - 10;
    if (top < 12) top = r.bottom + 10;
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      document.getElementById('word-popover')?.classList.add('hidden');
    }, 220);
  }

  function renderTokenized(container, sentence, ctx) {
    if (!container) return;
    const tokens = segment(sentence);
    container.innerHTML = '';
    for (const tok of tokens) {
      if (!tok.isWord) {
        container.appendChild(document.createTextNode(tok.text));
        continue;
      }
      const sp = document.createElement('span');
      sp.className = 'hanzi-token' + (isSaved(tok.text) ? ' saved-token' : '');
      sp.textContent = tok.text;
      sp.addEventListener('mouseenter', () => showPopover(sp, tok.entry, ctx));
      sp.addEventListener('mouseleave', scheduleHide);
      sp.addEventListener('click', (e) => {
        e.stopPropagation();
        showPopover(sp, tok.entry, ctx);
      });
      container.appendChild(sp);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const pop = document.getElementById('word-popover');
    if (!pop) return;
    pop.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    pop.addEventListener('mouseleave', scheduleHide);
    document.getElementById('wp-speak-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (activeEntry) window.AudioEngine.speak(activeEntry.hanzi, { btn: e.currentTarget });
    });
    document.getElementById('wp-save-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!activeEntry) return;
      const hz = activeEntry.hanzi;
      const idx = state.customVocab.findIndex(v => v.hanzi === hz);
      if (idx !== -1) {
        state.customVocab.splice(idx, 1);
        showToast(`Đã bỏ "${hz}" khỏi Từ lưu ngoài`);
      } else {
        state.customVocab.unshift({
          id: `cv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          hsk: activeCtx?.hsk || 1,
          topic: 'Từ lưu ngoài',
          pos: activeEntry.pos || 'Từ vựng ngoài',
          hanzi: hz,
          pinyin: activeEntry.pinyin || '—',
          meaning: activeEntry.meaning || 'Từ tự lưu từ ví dụ',
          exHanzi: activeCtx?.exHanzi || hz,
          exPinyin: activeCtx?.exPinyin || '',
          exVi: activeCtx?.exVi || '',
          exampleQuality: 'curated'
        });
        showToast(`⭐ Đã lưu "${hz}" vào mục Từ lưu ngoài!`);
      }
      saveState();
      updateSaveBtn(hz);
      if (activeCtx?.onToggle) activeCtx.onToggle();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#word-popover') && !e.target.closest('.hanzi-token')) {
        pop.classList.add('hidden');
      }
    });
  });

  window.WordPopover = { renderTokenized, resetIndex: () => { dictIndex = null; } };
})();
