/* ==================== UNIFIED MANDARIN AUDIO ENGINE (LOCAL MP3 + YOUDAO/GOOGLE/BAIDU MP3 + SAFE WEB SPEECH FALLBACK) ====================
 * v2.14.0 — Root-cause hardened for Windows Chrome/Edge/Safari & Mobile:
 * 1. Priority 1: Local Offline MP3 (audio/l1..l12.mp3 & manifest) — instant inside user gesture
 * 2. Priority 2: Direct MP3 TTS stream (Youdao -> Google Translate TTS -> Baidu TTS) with referrerPolicy='no-referrer'
 *    — bypasses Windows Chrome's broken remote `Google 普通话（中国大陆）` voice (localService:false) that hangs silently!
 *    — runs synchronously inside the user click gesture (ZERO async/await before audio.play())
 * 3. Priority 3: Web Speech API (zh-CN) fallback when offline or audioMode==='native'
 *    — strictly prioritizes localService:true voices over hanging remote voices, with 60ms cancel() anti-deadlock
 * 4. Structured [AUDIO] console telemetry + friendly Vietnamese toast (never fails silently)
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

  function stopAllAudio() {
    queueToken++;
    if (speakDelayTimer) {
      clearTimeout(speakDelayTimer);
      speakDelayTimer = null;
    }
    if (activeAudioEl) {
      try {
        activeAudioEl.onloadedmetadata = null;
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
      // Strongly prefer local OS voices over Chrome's hanging remote Google TTS voices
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

  function splitChunks(text, maxLen = 60) {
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
    try { a.referrerPolicy = 'no-referrer'; } catch (e) {}
    activeAudioEl = a;
    const safeRate = clampRate(rate);
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled && token === queueToken) {
        settled = true;
        try { a.pause(); } catch (e) {}
        logAudio(engineLabel, text, safeRate, engineLabel, 'error', 'reason=timeout');
        onFail();
      }
    }, 4000);

    a.onloadedmetadata = () => {
      try { a.playbackRate = safeRate; } catch (e) {}
    };
    a.onplay = () => {
      settled = true;
      clearTimeout(timer);
      try { a.playbackRate = safeRate; } catch (e) {}
      logAudio(engineLabel, text, safeRate, engineLabel === 'mp3' ? url : engineLabel, 'started');
      if (token === queueToken) setPlayingButton(btn, true);
    };
    a.onended = () => {
      clearTimeout(timer);
      logAudio(engineLabel, text, safeRate, engineLabel === 'mp3' ? url : engineLabel, 'ended');
      if (token === queueToken) {
        setPlayingButton(btn, false);
        if (onDone) onDone();
      }
    };
    a.onerror = () => {
      clearTimeout(timer);
      if (!settled && token === queueToken) {
        settled = true;
        logAudio(engineLabel, text, safeRate, engineLabel, 'error', `reason=media_error_${a.error ? a.error.code : 0}`);
        onFail();
      }
    };

    try {
      a.src = url;
      a.playbackRate = safeRate;
      const p = a.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err) => {
          clearTimeout(timer);
          if (err && err.name === 'AbortError') return;
          if (!settled && token === queueToken) {
            settled = true;
            logAudio(engineLabel, text, safeRate, engineLabel, 'error', `reason=${err?.name || 'play_rejected'}`);
            onFail();
          }
        });
      }
    } catch (err) {
      clearTimeout(timer);
      if (!settled && token === queueToken) {
        settled = true;
        logAudio(engineLabel, text, safeRate, engineLabel, 'error', `reason=${err?.message || 'exception'}`);
        onFail();
      }
    }
  }

  /* Online MP3 TTS chain: Youdao (native zh) -> Google Translate TTS -> Baidu TTS */
  function playOnlineMp3Tts(text, rate, onDone, onAllFailed, token, btn) {
    if (navigator.onLine === false) {
      logAudio('online_mp3', text, clampRate(rate), 'offline', 'error', 'reason=navigator_offline');
      return onAllFailed();
    }
    const chunks = splitChunks(text, 60);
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
      const providers = [
        { label: 'youdao_mp3', url: `https://dict.youdao.com/dictvoice?audio=${enc}&le=zh` },
        { label: 'google_mp3', url: `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=zh-CN&q=${enc}` },
        { label: 'baidu_mp3',  url: `https://fanyi.baidu.com/gettts?lan=zh&text=${enc}&spd=4&source=web` }
      ];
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
        window._currentUtterance = u; // prevent GC cutting off onend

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

    // Chrome/Edge anti-deadlock: wait 60ms after cancel() before calling speak()
    if (hadActiveSpeech) {
      speakDelayTimer = setTimeout(fireSpeak, 60);
    } else {
      fireSpeak();
    }
  }

  function showAudioFailureToast() {
    if (typeof showToast === 'function') {
      showToast('⚠️ Không thể phát âm thanh (đã thử MP3 & giọng zh-CN). Hãy kiểm tra loa trình duyệt, kết nối mạng hoặc mở bằng Microsoft Edge.', 5000);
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

    // Helper: Online MP3 (Youdao -> Google -> Baidu) then Native Web Speech fallback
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

    // 1. Local Offline MP3 (if explicitly passed or matched in Listening / Manifest)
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

    // 2. Native-only override (explicitly chosen by user in Settings)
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

    // 3. Default ('auto' / 'online' / 'gemini'): MP3 TTS (Youdao -> Google -> Baidu) FIRST!
    //    Guaranteed real audible MP3 on Windows Chrome even when local zh-CN SAPI voices are missing
    //    and remote `Google 普通话` hangs silently. Automatically falls back to Web Speech when offline.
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
      showToast('🔊 Đang phát thử âm thanh MP3 tiếng Trung (Youdao / Google TTS)...', 3000);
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
  window.speakText = window.speakChinese; // backward-compatible alias
})();
