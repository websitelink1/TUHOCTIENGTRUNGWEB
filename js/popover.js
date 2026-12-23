/* ==================== CHINESE WORD SEGMENTER & BILINGUAL (VI + EN) HOVER POPOVER ==================== */
(function () {
  let dictIndex = null;
  let maxLen = 4;
  let hideTimer = null;
  let activeEntry = null;
  let activeCtx = null;
  let lookupSeq = 0;
  const translateCache = new Map(); // hanzi -> { vi, en, pinyin }

  function buildIndex() {
    if (dictIndex) return dictIndex;
    dictIndex = new Map();
    maxLen = 1;
    for (const v of (window.DATA.vocab || [])) {
      if (!v.hanzi) continue;
      dictIndex.set(v.hanzi, {
        hanzi: v.hanzi,
        pinyin: v.pinyin,
        pos: v.pos ? `${v.pos} · HSK ${v.hsk}` : `HSK ${v.hsk}`,
        meaning: v.meaning,
        hsk: v.hsk,
        known: true
      });
      if (v.hanzi.length > maxLen) maxLen = Math.min(6, v.hanzi.length);
    }
    for (const [hz, info] of Object.entries(window.DATA.extraDict || {})) {
      if (!dictIndex.has(hz)) {
        dictIndex.set(hz, {
          hanzi: hz,
          pinyin: info.p || info.pinyin || '',
          pos: info.pos || 'Từ phổ thông',
          meaning: info.m || info.meaning || '',
          known: true
        });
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
        tokens.push({
          text: ch,
          isWord: true,
          entry: { hanzi: ch, pinyin: '…', pos: 'Từ ngoài', meaning: '', known: false }
        });
        i++;
      }
    }
    return tokens;
  }

  async function fetchGtxTranslate(text, targetLang) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=zh-CN&tl=${targetLang}&dt=t&dt=rm&q=${encodeURIComponent(text)}`;
      const res = await fetch(url);
      if (!res.ok) return null;
      const data = await res.json();
      const translated = Array.isArray(data?.[0]) ? data[0].map(p => p?.[0] || '').join('').trim() : '';
      let pinyin = '';
      if (Array.isArray(data?.[0])) {
        const rm = data[0].find(p => Array.isArray(p) && typeof p[3] === 'string' && p[3].trim());
        if (rm) pinyin = rm[3].trim();
      }
      return { text: translated, pinyin };
    } catch (e) {
      return null;
    }
  }

  async function fetchMyMemory(text, targetLang) {
    try {
      const pair = targetLang === 'vi' ? 'zh-CN|vi' : 'zh-CN|en';
      const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(pair)}`);
      if (!res.ok) return null;
      const data = await res.json();
      const out = (data?.responseData?.translatedText || '').trim();
      return out ? { text: out, pinyin: '' } : null;
    } catch (e) {
      return null;
    }
  }

  async function translateWordBilingual(hanzi, needVi) {
    const cached = translateCache.get(hanzi);
    if (cached && (!needVi || cached.vi) && cached.en) return cached;

    const result = { ...(cached || { vi: '', en: '', pinyin: '' }) };
    const tasks = [];

    if (!result.en) {
      tasks.push(
        fetchGtxTranslate(hanzi, 'en').then(async r => {
          if (r && r.text) {
            result.en = r.text;
            if (r.pinyin && !result.pinyin) result.pinyin = r.pinyin;
          } else {
            const mm = await fetchMyMemory(hanzi, 'en');
            if (mm && mm.text) result.en = mm.text;
          }
        })
      );
    }
    if (needVi && !result.vi) {
      tasks.push(
        fetchGtxTranslate(hanzi, 'vi').then(async r => {
          if (r && r.text) {
            result.vi = r.text;
            if (r.pinyin && !result.pinyin) result.pinyin = r.pinyin;
          } else {
            const mm = await fetchMyMemory(hanzi, 'vi');
            if (mm && mm.text) result.vi = mm.text;
          }
        })
      );
    }

    await Promise.all(tasks);
    translateCache.set(hanzi, result);
    return result;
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

  function showPopover(target, entry, ctx, autoSpeak = false) {
    const pop = document.getElementById('word-popover');
    if (!pop) return;
    clearTimeout(hideTimer);

    const cached = translateCache.get(entry.hanzi);
    const liveEntry = {
      ...entry,
      pinyin: (entry.pinyin && entry.pinyin !== '…' && entry.pinyin !== '—') ? entry.pinyin : (cached?.pinyin || '…'),
      meaning: entry.meaning || cached?.vi || '',
      meaningEn: cached?.en || ''
    };
    activeEntry = liveEntry;
    activeCtx = ctx || null;

    const hzEl = document.getElementById('wp-hanzi');
    const pyEl = document.getElementById('wp-pinyin');
    const posEl = document.getElementById('wp-pos');
    const viEl = document.getElementById('wp-meaning');
    const enEl = document.getElementById('wp-meaning-en');

    hzEl.innerHTML = window.ToneHelper ? window.ToneHelper.renderColoredHanzi(liveEntry.hanzi, liveEntry.pinyin) : escapeHtml(liveEntry.hanzi);
    pyEl.innerHTML = window.ToneHelper ? window.ToneHelper.renderColoredPinyin(liveEntry.pinyin) : escapeHtml(liveEntry.pinyin);
    posEl.textContent = liveEntry.pos || 'Từ vựng';
    viEl.textContent = liveEntry.meaning ? `🇻🇳 ${liveEntry.meaning}` : '🇻🇳 Đang dịch tiếng Việt...';
    if (enEl) enEl.textContent = liveEntry.meaningEn ? `🇬🇧 ${liveEntry.meaningEn}` : '🇬🇧 Translating...';
    updateSaveBtn(liveEntry.hanzi);

    pop.classList.remove('hidden');
    const r = target.getBoundingClientRect();
    const pw = Math.min(pop.offsetWidth || 284, window.innerWidth - 20);
    const ph = pop.offsetHeight || 180;
    let left = r.left + r.width / 2 - pw / 2;
    left = Math.max(10, Math.min(window.innerWidth - pw - 10, left));
    let top = r.top - ph - 10;
    if (top < 10) top = r.bottom + 10;
    top = Math.max(10, Math.min(window.innerHeight - ph - 10, top));
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    // Speak the single word immediately when picked/clicked
    if (autoSpeak && window.AudioEngine) {
      const spkBtn = document.getElementById('wp-speak-btn');
      window.AudioEngine.speak(liveEntry.hanzi, { rate: 0.85, btn: spkBtn });
    }

    // Fetch missing EN (and VI + Pinyin for unknown Chinese words)
    const needVi = !liveEntry.meaning;
    const needEn = !liveEntry.meaningEn;
    if ((needVi || needEn) && navigator.onLine) {
      const seq = ++lookupSeq;
      translateWordBilingual(liveEntry.hanzi, needVi).then(tr => {
        if (seq !== lookupSeq || !activeEntry || activeEntry.hanzi !== liveEntry.hanzi) return;
        if (tr.pinyin && (activeEntry.pinyin === '…' || activeEntry.pinyin === '—')) {
          activeEntry.pinyin = tr.pinyin;
          pyEl.innerHTML = window.ToneHelper ? window.ToneHelper.renderColoredPinyin(tr.pinyin) : escapeHtml(tr.pinyin);
        }
        if (tr.vi && !activeEntry.meaning) {
          activeEntry.meaning = tr.vi;
          viEl.textContent = `🇻🇳 ${tr.vi}`;
        } else if (!activeEntry.meaning) {
          viEl.textContent = '🇻🇳 Chưa tìm thấy nghĩa (kiểm tra mạng)';
        }
        if (tr.en) {
          activeEntry.meaningEn = tr.en;
          if (enEl) enEl.textContent = `🇬🇧 ${tr.en}`;
        } else if (enEl) {
          enEl.textContent = '';
        }
      });
    } else if (!navigator.onLine) {
      if (!liveEntry.meaning) viEl.textContent = '🇻🇳 Ngoại tuyến — bấm lưu để tự ghi chú';
      if (enEl && !liveEntry.meaningEn) enEl.textContent = '';
    }
  }

  function scheduleHide() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      document.getElementById('word-popover')?.classList.add('hidden');
      if (activeCtx && typeof activeCtx.onHide === 'function') {
        try { activeCtx.onHide(); } catch (e) {}
      }
    }, 260);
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
      sp.title = 'Rê chuột để dịch VI/EN · Bấm để nghe phát âm từ này';
      sp.addEventListener('mouseenter', () => showPopover(sp, tok.entry, ctx, false));
      sp.addEventListener('mouseleave', scheduleHide);
      sp.addEventListener('click', (e) => {
        e.stopPropagation();
        showPopover(sp, tok.entry, ctx, true); // Pick word -> translate VI+EN AND pronounce the single word!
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
      if (activeEntry) window.AudioEngine.speak(activeEntry.hanzi, { rate: 0.85, btn: e.currentTarget });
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
        const combinedMeaning = activeEntry.meaning
          ? (activeEntry.meaningEn ? `${activeEntry.meaning} (${activeEntry.meaningEn})` : activeEntry.meaning)
          : (activeEntry.meaningEn || 'Từ tự lưu từ ví dụ');
        const newId = `cv_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        state.customVocab.unshift({
          id: newId,
          hsk: Number(activeCtx?.hsk) || 1,
          topic: 'Từ lưu ngoài',
          pos: activeEntry.pos || 'Từ vựng ngoài',
          hanzi: hz,
          pinyin: (activeEntry.pinyin && activeEntry.pinyin !== '…') ? activeEntry.pinyin : '—',
          meaning: combinedMeaning,
          exHanzi: activeCtx?.exHanzi || hz,
          exPinyin: activeCtx?.exPinyin || '',
          exVi: activeCtx?.exVi || '',
          exampleQuality: 'curated'
        });
        if (!state.srs) state.srs = {};
        if (!state.srs[newId]) {
          state.srs[newId] = { interval: 0, ease: 2.5, reps: 0, due: Date.now(), lastGrade: 'new' };
        }
        showToast(`⭐ Đã lưu "${hz}" vào Từ lưu ngoài & Flashcard SRS!`);
      }
      saveState();
      if (typeof updateShellMetrics === 'function') updateShellMetrics();
      updateSaveBtn(hz);
      if (activeCtx?.onToggle) activeCtx.onToggle();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#word-popover') && !e.target.closest('.hanzi-token') && !e.target.closest('.vt-word-chip') && !e.target.closest('.vt-sb-word')) {
        pop.classList.add('hidden');
        if (activeCtx && typeof activeCtx.onHide === 'function') {
          try { activeCtx.onHide(); } catch (err) {}
        }
      }
    });
  });

  function showForWord(anchorEl, word, ctx = {}, autoSpeak = false) {
    const dict = buildIndex();
    const fallback = {
      hanzi: word,
      pinyin: ctx.pinyin || '…',
      pos: ctx.pos || (ctx.hsk ? `HSK ${ctx.hsk}` : 'Từ trong video'),
      meaning: ctx.meaning || '',
      known: !!ctx.meaning
    };
    const entry = dict.get(word) || fallback;
    showPopover(anchorEl, entry, ctx, autoSpeak);
  }

  window.WordPopover = { renderTokenized, showForWord, scheduleHide, resetIndex: () => { dictIndex = null; } };
})();
