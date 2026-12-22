/* ==================== PINYIN TONE COLORIZER & HANZI WRITING PAD ====================
 * Tone colors follow the widely adopted Mandarin learner palette:
 *   Tone 1 (ā ē ī ō ū ǖ) — Red     (high & flat)
 *   Tone 2 (á é í ó ú ǘ) — Amber   (rising)
 *   Tone 3 (ǎ ě ǐ ǒ ǔ ǚ) — Emerald (dipping)
 *   Tone 4 (à è ì ò ù ǜ) — Blue    (falling)
 *   Tone 5 (neutral)     — Muted
 */
(function () {
  const TONE_RE = {
    1: /[āēīōūǖĀĒĪŌŪǕ]/,
    2: /[áéíóúǘÁÉÍÓÚǗ]/,
    3: /[ǎěǐǒǔǚǍĚǏǑǓǙ]/,
    4: /[àèìòùǜÀÈÌÒÙǛ]/
  };

  function detectSyllableTone(syllable) {
    if (!syllable) return 5;
    for (let t = 1; t <= 4; t++) {
      if (TONE_RE[t].test(syllable)) return t;
    }
    return 5;
  }

  function splitPinyinSyllables(py) {
    const clean = String(py || '').trim();
    if (!clean) return [];
    // Split on spaces/hyphens/apostrophes while preserving readability
    return clean.split(/[\s\-']+/).filter(Boolean);
  }

  function getSyllableTones(pinyin) {
    return splitPinyinSyllables(pinyin).map(detectSyllableTone);
  }

  function renderColoredPinyin(pinyin) {
    if (!state.settings.toneColors) return escapeHtml(pinyin || '');
    const tokens = String(pinyin || '').match(/([^\s\-']+|[\s\-']+)/g) || [];
    return tokens.map(tok => {
      if (/^[\s\-']+$/.test(tok)) return escapeHtml(tok);
      const tone = detectSyllableTone(tok);
      return `<span class="tone-${tone}">${escapeHtml(tok)}</span>`;
    }).join('');
  }

  function renderColoredHanzi(hanzi, pinyin) {
    if (!state.settings.toneColors) return escapeHtml(hanzi || '');
    const chars = Array.from(String(hanzi || ''));
    const tones = getSyllableTones(pinyin);
    let ti = 0;
    return chars.map(ch => {
      if (/[\u4e00-\u9fff]/.test(ch)) {
        const tone = tones[ti] || 5;
        ti++;
        return `<span class="tone-${tone}">${escapeHtml(ch)}</span>`;
      }
      return escapeHtml(ch);
    }).join('');
  }

  function renderToneLegend() {
    if (!state.settings.toneColors) return '';
    return `
      <div class="tone-legend">
        <span><i class="tone-dot tone-bg-1"></i>1 (ā)</span>
        <span><i class="tone-dot tone-bg-2"></i>2 (á)</span>
        <span><i class="tone-dot tone-bg-3"></i>3 (ǎ)</span>
        <span><i class="tone-dot tone-bg-4"></i>4 (à)</span>
        <span><i class="tone-dot tone-bg-5"></i>Nhẹ</span>
      </div>
    `;
  }

  /* ---- Interactive HTML5 Tianzige (田字格) Writing Canvas ---- */
  let _activePadCleanup = null;

  function attachWritingPad(canvas, guideChar = '') {
    if (!canvas) return null;
    if (typeof _activePadCleanup === 'function') {
      _activePadCleanup();
      _activePadCleanup = null;
    }
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;
    ctx.scale(dpr, dpr);

    let showGuide = true;
    let drawing = false;
    let strokes = [];
    let current = [];

    function redraw() {
      const dark = document.body.getAttribute('data-theme') === 'dark';
      ctx.clearRect(0, 0, size, size);
      // Background
      ctx.fillStyle = dark ? '#111827' : '#fffdf9';
      ctx.fillRect(0, 0, size, size);

      // Tianzige dashed cross + diagonals
      ctx.save();
      ctx.strokeStyle = dark ? 'rgba(148,163,184,0.22)' : 'rgba(200,30,30,0.22)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(size / 2, 0); ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2); ctx.lineTo(size, size / 2);
      ctx.moveTo(0, 0); ctx.lineTo(size, size);
      ctx.moveTo(size, 0); ctx.lineTo(0, size);
      ctx.stroke();
      ctx.restore();

      // Ghost trace character
      if (showGuide && guideChar) {
        ctx.save();
        ctx.font = `600 ${Math.round(size * 0.72)}px "Noto Sans SC", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = dark ? 'rgba(241,245,249,0.12)' : 'rgba(20,23,31,0.10)';
        ctx.fillText(guideChar, size / 2, size / 2 + 6);
        ctx.restore();
      }

      // User ink strokes
      ctx.save();
      ctx.strokeStyle = dark ? '#f8fafc' : '#14171f';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const s of [...strokes, current]) {
        if (s.length < 2) continue;
        ctx.beginPath();
        ctx.moveTo(s[0].x, s[0].y);
        for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: pt.clientX - r.left, y: pt.clientY - r.top };
    }

    const start = (e) => {
      e.preventDefault();
      drawing = true;
      current = [getPos(e)];
    };
    const move = (e) => {
      if (!drawing) return;
      e.preventDefault();
      current.push(getPos(e));
      redraw();
    };
    const end = () => {
      if (!drawing) return;
      drawing = false;
      if (current.length > 1) strokes.push(current);
      current = [];
      redraw();
    };

    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('touchend', end);

    _activePadCleanup = () => {
      window.removeEventListener('pointerup', end);
      window.removeEventListener('touchend', end);
    };

    redraw();
    return {
      clear: () => { strokes = []; current = []; redraw(); },
      undo: () => { strokes.pop(); redraw(); },
      toggleGuide: () => { showGuide = !showGuide; redraw(); return showGuide; },
      setChar: (ch) => { guideChar = ch; strokes = []; current = []; redraw(); },
      destroy: () => { if (_activePadCleanup) { _activePadCleanup(); _activePadCleanup = null; } }
    };
  }

  window.ToneHelper = {
    detectSyllableTone,
    renderColoredPinyin,
    renderColoredHanzi,
    renderToneLegend,
    attachWritingPad
  };
})();
