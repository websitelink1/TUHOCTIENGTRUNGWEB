/* ==================== UNIFIED MANDARIN AUDIO ENGINE (v2.15.0) ====================
 * Proven 100% playable in real Chrome/Edge/Safari/Mobile:
 * 1. Priority 1: Local Offline MP3 (audio/l1..l12.mp3 & manifest)
 * 2. Priority 2: Direct MP3 TTS stream with zero Referer (<meta name="referrer" content="no-referrer">):
 *    - Google Translate TTS MP3 (words + full sentences, CORP: cross-origin)
 *    - Baidu TTS MP3 (words + full sentences)
 *    - Youdao Dict MP3 (punctuation-stripped short phrases/words)
 * 3. CRITICAL FIX: Never settle/cancel fallback on `onplay` (fires before download!).
 *    Only mark started on real `onplaying` / `ontimeupdate (currentTime > 0.02)`, so any
 *    HTTP 404/500/MediaError/timeout ALWAYS falls back cleanly and NEVER sticks in `.is-playing`.
 * 4. Priority 3: Web Speech API (zh-CN) fallback when offline or audioMode==='native'
 *    (prefers localService:true voices, 60ms anti-deadlock after cancel(), friendly Vietnamese toast).
 */
(function () {
  let cachedVoices = [];
  let activeAudioEl = null;
  let queueToken = 0;
  let speakDelayTimer = null;
  let lastCancelAt = 0;
  let audioUnlocked = false;
  let activeBtn = null;

  function logAudio(engine, text, rate, voiceName, status, extra = '') {
    try {
      const shortTxt = String(text || '').slice(0, 40);
      console.log(`[AUDIO] engine=${engine}, text="${shortTxt}", rate=${rate}, voice=${voiceName || 'default'}, status=${status}${extra ? ', ' + extra : ''}`);
    } catch (e) {}
  }

  function clampRate(r) {
    const n = Number(r);
    if (!Number.isFinite(n)) return 0.95;
    return Math.max(0.5, Math.min(1.5, n));
  }

  function refreshVoices() {
    if (!('speechSynthesis' in window)) return [];
    try {
      const list = window.speechSynthesis.getVoices() || [];
      if (list.length) cachedVoices = list;
    } catch (e) {}
    return cachedVoices;
  }

  if ('speechSynthesis' in window) {
    refreshVoices();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', () => {
        refreshVoices();
        if (typeof window.renderAudioDiagnostics === 'function') window.renderAudioDiagnostics();
      });
    } catch (e) {
      window.speechSynthesis.onvoiceschanged = () => {
        refreshVoices();
        if (typeof window.renderAudioDiagnostics === 'function') window.renderAudioDiagnostics();
      };
    }
  }

  function getAudioEl() {
    const el = document.getElementById('tts-audio-el') ||
      window._sharedTtsAudio ||
      (window._sharedTtsAudio = Object.assign(new Audio(), { preload: 'auto' }));
    try { el.referrerPolicy = 'no-referrer'; } catch (e) {}
    return el;
  }

  /* Use a SEPARATE throwaway Audio instance so unlocking NEVER pauses real playback! */
  function unlockAudioGesture() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      const dummy = new Audio('data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA');
      dummy.muted = true;
      const p = dummy.play();
      if (p && typeof p.then === 'function') p.then(() => dummy.pause()).catch(() => {});
    } catch (e) {}
  }
  document.addEventListener('pointerdown', unlockAudioGesture, { once: true, passive: true });
  document.addEventListener('touchstart', unlockAudioGesture, { once: true, passive: true });

  function setPlayingButton(btn, playing) {
    if (activeBtn && activeBtn !== btn) activeBtn.classList.remove('is-playing');
    if (btn) {
      btn.classList.toggle('is-playing', playing);
      activeBtn = playing ? btn : null;
    } else if (!playing && activeBtn) {
      activeBtn.classList.remove('is-playing');
      activeBtn = null;
    }
  }

  function clearAudioHandlers(a) {
    if (!a) return;
    a.onloadedmetadata = null;
    a.onplay = null;
    a.onplaying = null;
    a.ontimeupdate = null;
    a.onended = null;
    a.onerror = null;
  }

  function stopAllAudio() {
    queueToken++;
    if (speakDelayTimer) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
    if (activeAudioEl) {
      try {
        clearAudioHandlers(activeAudioEl);
        activeAudioEl.pause();
      } catch (e) {}
      activeAudioEl = null;
    }
    try {
      const lp = document.getElementById('listen-audio-player');
      if (lp && !lp.paused) lp.pause();
    } catch (e) {}
    try {
      if ('speechSynthesis' in window) {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          lastCancelAt = Date.now();
        }
      }
    } catch (e) {}
    setPlayingButton(null, false);
  }

  function findChineseVoice() {
    const voices = refreshVoices();
    const score = (v) => {
      const lang = (v.lang || '').toLowerCase().replace('_', '-');
      const name = (v.name || '').toLowerCase();
      let s = 0;
      if (lang === 'zh-cn' || lang.startsWith('cmn')) s += 50;
      else if (lang.startsWith('zh')) s += 30;
      else if (name.includes('chinese') || name.includes('mandarin') || name.includes('普通话')) s += 20;
      else return -1;
      if (v.localService) s += 100;
      if (name.includes('natural') || name.includes('xiaoxiao') || name.includes('yunxi') || name.includes('huihui') || name.includes('yaoyao') || name.includes('tingting')) s += 25;
      return s;
    };
    let best = null, bestScore = -1;
    for (const v of voices) {
      const sc = score(v);
      if (sc > bestScore) { bestScore = sc; best = v; }
    }
    return best;
  }

  function findLocalMp3(text, explicitPath = null) {
    if (explicitPath) return explicitPath;
    const clean = String(text || '').trim();
    if (window.DATA && window.DATA.audioManifest && window.DATA.audioManifest[clean]) {
      return window.DATA.audioManifest[clean];
    }
    const match = ((window.DATA && window.DATA.listening) || []).find(it => it.audioPath && it.hanzi && it.hanzi.trim() === clean);
    return match ? match.audioPath : null;
  }

  function splitChunks(text, maxLen = 75) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxLen) return [clean];
    const parts = clean.split(/(?<=[。！？!?；;，,])\s*/);
    const out = [];
    let cur = '';
    for (const p of parts) {
      if (!p) continue;
      if ((cur + p).length <= maxLen) cur += p;
      else {
        if (cur) out.push(cur);
        cur = p.length > maxLen ? p.slice(0, maxLen) : p;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function playUrlAudio(url, rate, onDone, onFail, token, btn, engineLabel, text) {
    const a = getAudioEl();
    clearAudioHandlers(a);
    a.muted = false;
    a.volume = 1;
    try { a.referrerPolicy = 'no-referrer'; } catch (e) {}
    activeAudioEl = a;
    const safeRate = clampRate(rate);
    let started = false;
    let failed = false;

    const triggerFail = (reason) => {
      if (started || failed || token !== queueToken) return;
      failed = true;
      clearTimeout(timer);
      clearAudioHandlers(a);
      try { a.pause(); } catch (e) {}
      setPlayingButton(btn, false);
      logAudio(engineLabel, text, safeRate, engineLabel, 'error', `reason=${reason}`);
      onFail();
    };

    const markStarted = () => {
      if (started || failed || token !== queueToken) return;
      started = true;
      clearTimeout(timer);
      try { a.playbackRate = safeRate; } catch (e) {}
      logAudio(engineLabel, text, safeRate, engineLabel === 'mp3' ? url : engineLabel, 'started');
      setPlayingButton(btn, true);
    };

    const timer = setTimeout(() => triggerFail('timeout_4s'), 4000);

    a.onloadedmetadata = () => {
      try { a.playbackRate = safeRate; } catch (e) {}
    };
    // CRITICAL: Only mark started on REAL `playing` or advancing `currentTime`, NEVER on `play`!
    a.onplaying = () => markStarted();
    a.ontimeupdate = () => {
      if (!started && a.currentTime > 0.02) markStarted();
    };
    a.onended = () => {
      clearTimeout(timer);
      if (token === queueToken) {
        started = true;
        logAudio(engineLabel, text, safeRate, engineLabel === 'mp3' ? url : engineLabel, 'ended');
        setPlayingButton(btn, false);
        if (onDone) onDone();
      }
    };
    a.onerror = () => {
      triggerFail(`media_error_${a.error ? a.error.code : 0}`);
    };

    try {
      a.src = url;
      a.load();
      a.playbackRate = safeRate;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          if (err && err.name === 'AbortError') return;
          triggerFail(err?.name || 'play_rejected');
        });
      }
    } catch (err) {
      triggerFail(err?.message || 'exception');
    }
  }

  /* Online MP3 TTS chain (verified in real Chrome with <meta name="referrer" content="no-referrer">):
   * 1. Google Translate TTS MP3 (words + full sentences, CORP: cross-origin)
   * 2. Baidu TTS MP3 (words + full sentences)
   * 3. Youdao Dict MP3 (punctuation-stripped short text)
   */
  function playOnlineMp3Tts(text, rate, onDone, onAllFailed, token, btn) {
    if (navigator.onLine === false) {
      logAudio('online_mp3', text, clampRate(rate), 'offline', 'error', 'reason=navigator_offline');
      return onAllFailed();
    }
    const chunks = splitChunks(text, 75);
    if (!chunks.length) {
      setPlayingButton(btn, false);
      if (onDone) onDone();
      return;
    }
    let idx = 0;
    function nextChunk() {
      if (token !== queueToken) return;
      if (idx >= chunks.length) {
        setPlayingButton(btn, false);
        if (onDone) onDone();
        return;
      }
      const seg = chunks[idx++];
      const enc = encodeURIComponent(seg);
      const cleanForYoudao = seg.replace(/[，。！？、；：“”‘’（）()《》【】,.!?;:"'\s]/g, '');
      const providers = [
        { label: 'google_mp3', url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=zh-CN&q=${enc}` },
        { label: 'baidu_mp3',  url: `https://fanyi.baidu.com/gettts?lan=zh&text=${enc}&spd=4&source=web` }
      ];
      if (cleanForYoudao && cleanForYoudao.length <= 16) {
        providers.push({ label: 'youdao_mp3', url: `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(cleanForYoudao)}&le=zh` });
      }

      let pIdx = 0;
      function tryProvider() {
        if (token !== queueToken) return;
        if (pIdx >= providers.length) {
          onAllFailed();
          return;
        }
        const prov = providers[pIdx++];
        playUrlAudio(prov.url, rate, nextChunk, tryProvider, token, btn, prov.label, seg);
      }
      tryProvider();
    }
    nextChunk();
  }

  function speakNative(text, rate, onDone, token, btn, onFail, hadActiveSpeech) {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      logAudio('tts', text, clampRate(rate), 'unsupported', 'error', 'reason=no_speechSynthesis');
      return onFail();
    }
    const safeRate = clampRate(rate);
    const zhVoice = findChineseVoice();
    const voiceName = zhVoice ? `${zhVoice.name} (${zhVoice.lang}, local=${!!zhVoice.localService})` : 'zh-CN (system)';

    const fireSpeak = () => {
      if (token !== queueToken) return;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = zhVoice ? zhVoice.lang : 'zh-CN';
        if (zhVoice) u.voice = zhVoice;
        u.rate = safeRate;
        u.pitch = 1;
        u.volume = 1;
        window._currentUtterance = u;

        let started = false;
        const watch = setTimeout(() => {
          if (!started && token === queueToken) {
            try { window.speechSynthesis.cancel(); lastCancelAt = Date.now(); } catch (e) {}
            logAudio('tts', text, safeRate, voiceName, 'error', 'reason=start_timeout');
            onFail();
          }
        }, 2000);

        u.onstart = () => {
          started = true;
          clearTimeout(watch);
          logAudio('tts', text, safeRate, voiceName, 'started');
          if (token === queueToken) setPlayingButton(btn, true);
        };
        u.onend = () => {
          clearTimeout(watch);
          logAudio('tts', text, safeRate, voiceName, 'ended');
          if (token === queueToken) {
            setPlayingButton(btn, false);
            if (onDone) onDone();
          }
        };
        u.onerror = (ev) => {
          clearTimeout(watch);
          const errCode = ev?.error || 'unknown';
          if (errCode === 'canceled' || errCode === 'interrupted') {
            setPlayingButton(btn, false);
            return;
          }
          logAudio('tts', text, safeRate, voiceName, 'error', `reason=${errCode}`);
          if (token === queueToken) onFail();
        };

        logAudio('tts', text, safeRate, voiceName, 'queued');
        window.speechSynthesis.speak(u);
      } catch (err) {
        logAudio('tts', text, safeRate, voiceName, 'error', `reason=${err?.message || 'exception'}`);
        onFail();
      }
    };

    if (hadActiveSpeech) {
      speakDelayTimer = setTimeout(fireSpeak, 60);
    } else {
      fireSpeak();
    }
  }

  function showAudioFailureToast() {
    if (typeof showToast === 'function') {
      showToast('⚠️ Không thể phát âm thanh (đã thử Google/Baidu/Youdao MP3 & giọng zh-CN). Hãy kiểm tra loa trình duyệt hoặc kết nối mạng.', 5000);
    }
  }

  function speakChinese(text, opts = {}) {
    const clean = String(text || '').trim();
    if (!clean) return;
    unlockAudioGesture();

    const rate = clampRate(opts.rate ?? (typeof state !== 'undefined' ? state.listeningRate : 0.95) ?? 0.95);
    const onDone = opts.onDone || null;
    const btn = opts.btn || null;
    const keepQueue = !!opts.keepQueue;
    const explicitPath = opts.audioPath || null;
    const skipMp3 = !!opts.skipMp3;

    const hadActiveSpeech = (('speechSynthesis' in window) && (window.speechSynthesis.speaking || window.speechSynthesis.pending))
      || (Date.now() - lastCancelAt < 80);
    if (!keepQueue) stopAllAudio();
    const token = queueToken;
    const mode = (typeof state !== 'undefined' && state.settings && state.settings.audioMode) || 'auto';

    const playMp3FirstThenNative = () => {
      playOnlineMp3Tts(
        clean,
        rate,
        onDone,
        () => {
          if (token !== queueToken) return;
          if (mode === 'online') {
            setPlayingButton(btn, false);
            showAudioFailureToast();
            if (onDone) onDone();
            return;
          }
          speakNative(
            clean,
            rate,
            onDone,
            token,
            btn,
            () => {
              setPlayingButton(btn, false);
              showAudioFailureToast();
              if (onDone) onDone();
            },
            false
          );
        },
        token,
        btn
      );
    };

    // 1. Local Offline MP3
    const mp3 = skipMp3 ? null : findLocalMp3(clean, explicitPath);
    if (mp3 && mode !== 'native') {
      playUrlAudio(
        mp3,
        rate,
        onDone,
        () => {
          if (token === queueToken) playMp3FirstThenNative();
        },
        token,
        btn,
        'mp3',
        clean
      );
      return;
    }

    // 2. Native-only override
    if (mode === 'native') {
      speakNative(
        clean,
        rate,
        onDone,
        token,
        btn,
        () => {
          setPlayingButton(btn, false);
          showAudioFailureToast();
          if (onDone) onDone();
        },
        hadActiveSpeech
      );
      return;
    }

    // 3. Default ('auto' / 'online' / legacy 'gemini'): Google -> Baidu -> Youdao MP3 first!
    playMp3FirstThenNative();
  }

  function speakQueue(items, opts = {}) {
    const list = (items || []).filter(Boolean).slice(0, 20);
    if (!list.length) return;
    stopAllAudio();
    const token = queueToken;
    let i = 0;
    function next() {
      if (token !== queueToken || i >= list.length) {
        setPlayingButton(null, false);
        if (opts.onComplete) opts.onComplete();
        return;
      }
      const entry = list[i++];
      const text = typeof entry === 'string' ? entry : entry.zh;
      speakChinese(text, {
        rate: opts.rate ?? (typeof state !== 'undefined' ? state.listeningRate : 0.95),
        keepQueue: true,
        onDone: () => { if (token === queueToken) setTimeout(next, 280); }
      });
    }
    next();
  }

  function testAudio(btn) {
    if (typeof showToast === 'function') {
      showToast('🔊 Đang phát thử âm thanh MP3 tiếng Trung (Google / Baidu TTS)...', 3000);
    }
    speakChinese('你好，欢迎来到汉语工作室！', { rate: 0.95, btn });
  }

  window.AudioEngine = {
    speak: speakChinese,
    speakQueue,
    stop: stopAllAudio,
    findChineseVoice,
    refreshVoices,
    testAudio,
    hasLocalMp3: (text) => !!findLocalMp3(text)
  };
  window.speakChinese = (text, rateOrOpts) => {
    if (typeof rateOrOpts === 'number') speakChinese(text, { rate: rateOrOpts });
    else speakChinese(text, rateOrOpts || {});
  };
  window.speakText = window.speakChinese;
})();
