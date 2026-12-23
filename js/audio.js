/* ==================== UNIFIED MANDARIN AUDIO ENGINE (MP3 OFFLINE + WEB SPEECH ZH-CN + SAFE FALLBACK) ====================
 * Root-cause hardened for Chrome, Edge, Safari & Mobile:
 * 1. Dedicated local MP3 playback (never races with gesture-unlock silent WAV!)
 * 2. Direct Web Speech API (zh-CN) with Chrome/Edge cancel()+60ms anti-deadlock & resume()
 *    — works even before getVoices() finishes by always setting utter.lang = 'zh-CN'
 *    — NEVER blocked by async proxy fetches in 'auto' mode (preserves user gesture!)
 * 3. External TTS fallback + friendly Vietnamese error toast (never fails silently)
 * 4. Structured [AUDIO] console telemetry for QA verification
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
    if (!Number.isFinite(n)) return 0.9;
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
    return document.getElementById('tts-audio-el') ||
      window._sharedTtsAudio ||
      (window._sharedTtsAudio = Object.assign(new Audio(), { referrerPolicy: 'no-referrer', preload: 'auto' }));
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

  function stopAllAudio() {
    queueToken++;
    if (speakDelayTimer) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
    if (activeAudioEl) {
      try {
        activeAudioEl.onplay = null;
        activeAudioEl.onended = null;
        activeAudioEl.onerror = null;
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
      if (name.includes('natural') || name.includes('online')) s += 30;
      if (name.includes('xiaoxiao') || name.includes('yunxi') || name.includes('google') || name.includes('tingting')) s += 15;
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

  function splitChunks(text, maxLen = 65) {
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
    a.muted = false;
    a.volume = 1;
    a.referrerPolicy = 'no-referrer';
    activeAudioEl = a;
    const safeRate = clampRate(rate);
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled && token === queueToken) {
        settled = true;
        try { a.pause(); } catch (e) {}
        logAudio(engineLabel, text, safeRate, url, 'error', 'reason=timeout');
        onFail();
      }
    }, 4500);

    a.onplay = () => {
      settled = true;
      clearTimeout(timer);
      logAudio(engineLabel, text, safeRate, url, 'started');
      if (token === queueToken) setPlayingButton(btn, true);
    };
    a.onended = () => {
      clearTimeout(timer);
      logAudio(engineLabel, text, safeRate, url, 'ended');
      if (token === queueToken) {
        setPlayingButton(btn, false);
        if (onDone) onDone();
      }
    };
    a.onerror = () => {
      clearTimeout(timer);
      if (!settled && token === queueToken) {
        settled = true;
        logAudio(engineLabel, text, safeRate, url, 'error', 'reason=media_error');
        onFail();
      }
    };

    try {
      a.src = url;
      a.load();
      a.playbackRate = safeRate;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          clearTimeout(timer);
          if (!settled && token === queueToken) {
            settled = true;
            logAudio(engineLabel, text, safeRate, url, 'error', `reason=${err?.name || 'play_rejected'}`);
            onFail();
          }
        });
      }
    } catch (err) {
      clearTimeout(timer);
      if (!settled && token === queueToken) {
        settled = true;
        logAudio(engineLabel, text, safeRate, url, 'error', `reason=${err?.message || 'exception'}`);
        onFail();
      }
    }
  }

  function playExternalFallback(text, rate, onDone, token, btn) {
    if (!navigator.onLine) {
      setPlayingButton(btn, false);
      showToast('⚠️ Trình duyệt chưa có giọng tiếng Trung zh-CN và đang ngoại tuyến. Hãy thử Chrome/Edge hoặc cài gói giọng nói tiếng Trung.', 5000);
      logAudio('tts', text, clampRate(rate), 'none', 'error', 'reason=offline_no_voice');
      if (onDone) onDone();
      return;
    }
    const chunks = splitChunks(text, 65);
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
      const urls = [
        `https://dict.youdao.com/dictvoice?audio=${enc}&le=zh`,
        `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=zh-CN&q=${enc}`
      ];
      let uIdx = 0;
      function tryUrl() {
        if (token !== queueToken) return;
        if (uIdx >= urls.length) {
          setPlayingButton(btn, false);
          showToast('⚠️ Trình duyệt chưa hỗ trợ giọng tiếng Trung zh-CN — hãy mở bằng Microsoft Edge / Chrome hoặc kiểm tra cài đặt gói giọng nói.', 5000);
          logAudio('tts', text, clampRate(rate), 'external', 'error', 'reason=all_fallbacks_failed');
          if (onDone) onDone();
          return;
        }
        playUrlAudio(urls[uIdx++], rate, nextChunk, tryUrl, token, btn, 'external', seg);
      }
      tryUrl();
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
    const voiceName = zhVoice ? `${zhVoice.name} (${zhVoice.lang})` : 'zh-CN (system)';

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
        window._currentUtterance = u; // prevent GC cutting off onend

        let started = false;
        const watch = setTimeout(() => {
          if (!started && token === queueToken) {
            try { window.speechSynthesis.cancel(); } catch (e) {}
            logAudio('tts', text, safeRate, voiceName, 'error', 'reason=start_timeout');
            onFail();
          }
        }, 2200);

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

    // Chrome/Edge anti-deadlock: wait 60ms after cancel() before calling speak()
    if (hadActiveSpeech) {
      speakDelayTimer = setTimeout(fireSpeak, 60);
    } else {
      fireSpeak();
    }
  }

  function speakChinese(text, opts = {}) {
    const clean = String(text || '').trim();
    if (!clean) return;
    unlockAudioGesture();

    const rate = clampRate(opts.rate ?? (typeof state !== 'undefined' ? state.listeningRate : 0.9) ?? 0.9);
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

    // 1. Local Offline MP3 (if explicitly passed or matched in Listening / Manifest)
    const mp3 = skipMp3 ? null : findLocalMp3(clean, explicitPath);
    if (mp3 && mode !== 'native') {
      playUrlAudio(
        mp3,
        rate,
        onDone,
        () => {
          // Automatic fallback to native Web Speech zh-CN if MP3 fails!
          if (token === queueToken) {
            speakNative(clean, rate, onDone, token, btn, () => playExternalFallback(clean, rate, onDone, token, btn), false);
          }
        },
        token,
        btn,
        'mp3',
        clean
      );
      return;
    }

    // 2. Online-only override
    if (mode === 'online') {
      playExternalFallback(clean, rate, onDone, token, btn);
      return;
    }

    // 3. Direct Web Speech API (zh-CN) — synchronous/60ms inside user gesture!
    speakNative(
      clean,
      rate,
      onDone,
      token,
      btn,
      () => {
        if (mode === 'native') {
          setPlayingButton(btn, false);
          showToast('⚠️ Trình duyệt chưa hỗ trợ giọng tiếng Trung zh-CN — hãy thử Chrome/Edge hoặc kiểm tra cài đặt gói giọng nói.', 5000);
          if (onDone) onDone();
        } else {
          playExternalFallback(clean, rate, onDone, token, btn);
        }
      },
      hadActiveSpeech
    );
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
        rate: opts.rate ?? (typeof state !== 'undefined' ? state.listeningRate : 0.9),
        keepQueue: true,
        onDone: () => { if (token === queueToken) setTimeout(next, 280); }
      });
    }
    next();
  }

  function testAudio(btn) {
    const zhVoice = findChineseVoice();
    const msg = zhVoice
      ? `🔊 Đang kiểm tra loa bằng giọng ${zhVoice.name} (${zhVoice.lang})...`
      : '🔊 Đang kiểm tra loa (zh-CN mặc định / dự phòng)...';
    showToast(msg, 3000);
    speakChinese('你好，欢迎来到汉语工作室！', { rate: 0.9, btn });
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
  window.speakText = window.speakChinese; // backward-compatible alias
})();
