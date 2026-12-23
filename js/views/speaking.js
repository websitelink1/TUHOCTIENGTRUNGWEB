/* ==================== SPEAKING: 1,300 PHRASES, PINYIN CHAT & AI TUTOR ==================== */
let spkMode = 'topics'; // topics | chat | ai
let activeTopicId = 't1';
let topicSearch = '';
let activeChatId = 'greet';
let chatMessages = [];
let chatTurnIdx = 0;
let aiMessages = [
  { role: 'bot', text: '你好！我是你的中文老师 (AI Gia sư Hán Ngữ). Hãy nhắn bằng tiếng Trung, Pinyin không dấu (vd: ni hao, wo xiang xue hanyu) hoặc tiếng Việt — mình sẽ sửa lỗi và phản hồi tự nhiên cho bạn!' }
];

function renderSpeaking() {
  const el = document.getElementById('view-speaking');
  if (!el) return;

  const tabs = `
    <div class="row-between mb-3">
      <div class="subtabs">
        <button class="subtab ${spkMode === 'topics' ? 'active' : ''}" data-smode="topics">12 Chủ đề giao tiếp</button>
        <button class="subtab ${spkMode === 'chat' ? 'active' : ''}" data-smode="chat">💬 Luyện Chat Pinyin</button>
        <button class="subtab ${spkMode === 'ai' ? 'active' : ''}" data-smode="ai">✨ AI Gia sư (Gemini)</button>
      </div>
    </div>
  `;

  if (spkMode === 'topics') {
    const topics = window.DATA.topics || [];
    const filterPhrases = (t) => {
      let arr = state.hskFilter === 'all' ? t.phrases : t.phrases.filter(p => String(p.hsk) === state.hskFilter);
      if (topicSearch) {
        const q = topicSearch.toLowerCase();
        arr = arr.filter(p => p.zh.includes(q) || p.py.toLowerCase().includes(q) || p.vi.toLowerCase().includes(q));
      }
      return arr;
    };
    const curr = topics.find(t => t.id === activeTopicId) || topics[0];
    const phrases = curr ? filterPhrases(curr) : [];
    const totalShown = topics.reduce((s, t) => s + filterPhrases(t).length, 0);

    el.innerHTML = tabs + `
      <div class="split-layout">
        <div class="card" style="padding:14px">
          <div class="row-between mb-2">
            <strong style="font-size:0.88rem">12 Chủ đề</strong>
            <span class="badge badge-green">${totalShown} câu</span>
          </div>
          <input id="spk-search" class="input mb-2" placeholder="Tìm chữ Hán / Pinyin / Việt..." value="${escapeHtml(topicSearch)}" />
          <div class="list-scroll">
            ${topics.map(t => `
              <button class="list-item ${curr && t.id === curr.id ? 'active' : ''}" data-tid="${escapeHtml(t.id)}">
                <span style="font-size:0.82rem;font-weight:600">${escapeHtml(t.title)}</span>
                <span class="badge">${filterPhrases(t).length}</span>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <div class="row-between mb-2">
            <div>
              <h2 style="margin:0;font-size:1.18rem">${escapeHtml(curr?.title || '')}</h2>
              <span class="muted">${phrases.length} mẫu câu giao tiếp thực tiễn</span>
            </div>
            <button id="spk-play-all" class="btn btn-sm btn-primary">▶ Nghe 10 câu đầu</button>
          </div>
          <div class="stack" style="max-height:580px;overflow-y:auto;padding-right:4px">
            ${phrases.slice(0, 120).map(p => `
              <div class="dialogue-line" style="justify-content:space-between;align-items:flex-start">
                <div>
                  <div class="row" style="gap:6px;margin-bottom:2px">
                    <span class="badge badge-green">HSK ${p.hsk}</span>
                    <span class="font-hanzi" style="font-size:1.12rem;font-weight:700">${window.ToneHelper ? window.ToneHelper.renderColoredHanzi(p.zh, p.py) : escapeHtml(p.zh)}</span>
                  </div>
                  ${state.settings.autoPinyin ? `<div style="font-size:0.84rem;color:var(--primary);font-weight:600">${window.ToneHelper ? window.ToneHelper.renderColoredPinyin(p.py) : escapeHtml(p.py)}</div>` : ''}
                  ${state.settings.showMeaning !== false ? `<div class="muted">${escapeHtml(p.vi)}</div>` : ''}
                </div>
                <button class="icon-btn-sm spk-one-btn" data-speak="${escapeHtml(p.zh)}" title="Nghe">🔊</button>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
    el.querySelector('#spk-search').oninput = (e) => { topicSearch = e.target.value; renderSpeaking(); };
    el.querySelectorAll('[data-tid]').forEach(b => b.onclick = () => { activeTopicId = b.dataset.tid; renderSpeaking(); });
    el.querySelectorAll('.spk-one-btn').forEach(b => b.onclick = (e) => { recordStudyActivity(1); window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }); });
    el.querySelector('#spk-play-all')?.addEventListener('click', () => {
      recordStudyActivity(1);
      window.AudioEngine.speakQueue(phrases.slice(0, 10).map(p => p.zh));
    });
  } else if (spkMode === 'chat') {
    const scenarios = window.DATA.pinyinChat || [];
    const sc = scenarios.find(s => s.id === activeChatId) || scenarios[0];
    if (sc && (!chatMessages.length || chatMessages[0]._sc !== sc.id)) {
      activeChatId = sc.id;
      chatTurnIdx = 0;
      const first = sc.turns[0];
      chatMessages = [{ _sc: sc.id, role: 'bot', zh: first.zh || first.botZh, py: first.py || first.botPy, vi: first.vi || first.botVi }];
    }
    const curTurn = sc?.turns?.[chatTurnIdx] || null;

    el.innerHTML = tabs + `
      <div class="split-layout">
        <div class="card" style="padding:14px">
          <strong style="font-size:0.88rem;display:block;margin-bottom:10px">${scenarios.length} Tình huống thực tế</strong>
          <div class="stack">
            ${scenarios.map(s => `
              <button class="list-item ${sc && s.id === sc.id ? 'active' : ''}" data-scid="${escapeHtml(s.id)}">
                <div>
                  <strong style="font-size:0.84rem">${escapeHtml(s.title)}</strong>
                  <div class="muted">${escapeHtml(s.partner || s.desc || s.level || '')}</div>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <div class="row-between mb-2">
            <div>
              <h2 style="margin:0;font-size:1.15rem">${escapeHtml(sc?.title || '')}</h2>
              <span class="muted">Gõ Pinyin không dấu hoặc chọn nhanh câu trả lời bên dưới</span>
            </div>
            <button id="chat-reset-btn" class="btn btn-sm btn-ghost">↻ Bắt đầu lại</button>
          </div>
          <div id="chat-box" class="chat-box">
            ${chatMessages.map(m => `
              <div class="chat-bubble ${m.role}">
                <div class="font-hanzi" style="font-size:1.05rem;font-weight:700">${escapeHtml(m.zh)}</div>
                <div class="muted-py" style="font-size:0.78rem;font-weight:600;color:${m.role === 'user' ? '#fde68a' : 'var(--primary)'}">${escapeHtml(m.py || '')}</div>
                <div style="font-size:0.78rem;opacity:0.85">${escapeHtml(m.vi || '')}</div>
                <button class="icon-btn-sm chat-msg-speak" data-speak="${escapeHtml(m.zh)}" style="margin-top:6px;width:26px;height:26px;font-size:0.72rem">🔊</button>
              </div>
            `).join('')}
          </div>
          ${curTurn && curTurn.replies ? `
            <div class="row mt-2" style="gap:6px">
              ${curTurn.replies.map((r, i) => `<button class="chip-btn chat-quick-reply" data-idx="${i}">${escapeHtml(r.py)} <span class="muted">(${escapeHtml(r.vi)})</span></button>`).join('')}
            </div>` : `<div class="feedback-box ok mt-2">🎉 Hoàn thành đoạn hội thoại! Chọn tình huống khác hoặc bấm bắt đầu lại.</div>`}
          <form id="chat-form" class="row mt-2">
            <input id="chat-input" class="input" style="flex:1" placeholder="Gõ Pinyin (ví dụ: ni hao, wo hen hao, xiexie)..." />
            <button class="btn btn-primary" type="submit">Gửi</button>
          </form>
        </div>
      </div>
    `;
    const box = el.querySelector('#chat-box');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelectorAll('[data-scid]').forEach(b => b.onclick = () => { activeChatId = b.dataset.scid; chatMessages = []; renderSpeaking(); });
    el.querySelector('#chat-reset-btn')?.addEventListener('click', () => { chatMessages = []; renderSpeaking(); });
    el.querySelectorAll('.chat-msg-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }));

    const sendReply = (zh, py, vi) => {
      chatMessages.push({ _sc: sc.id, role: 'user', zh, py, vi });
      recordStudyActivity(1); addXp(5); saveState();
      chatTurnIdx++;
      if (sc.turns[chatTurnIdx]) {
        const nxt = sc.turns[chatTurnIdx];
        const botZh = nxt.zh || nxt.botZh;
        chatMessages.push({ _sc: sc.id, role: 'bot', zh: botZh, py: nxt.py || nxt.botPy, vi: nxt.vi || nxt.botVi });
        window.AudioEngine.speak(botZh);
      }
      renderSpeaking();
    };
    el.querySelectorAll('.chat-quick-reply').forEach(b => b.onclick = () => {
      const r = curTurn.replies[parseInt(b.dataset.idx, 10)];
      sendReply(r.zh, r.py, r.vi);
    });
    el.querySelector('#chat-form').onsubmit = (e) => {
      e.preventDefault();
      const val = el.querySelector('#chat-input').value.trim();
      if (!val || !curTurn) return;
      const norm = val.toLowerCase().replace(/[^a-z\s]/g, '').replace(/\s+/g, ' ');
      const matched = (curTurn.replies || []).find(r => r.py.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, '').includes(norm.split(' ')[0]));
      if (matched) sendReply(matched.zh, matched.py, matched.vi);
      else sendReply(val, val, 'Tin nhắn Pinyin tự soạn');
    };
  } else {
    const hasGemini = !!((state.settings.geminiProxyUrl || '').trim() || (state.settings.geminiApiKey || '').trim());
    el.innerHTML = tabs + `
      <div class="card" style="max-width:780px;margin:0 auto">
        <div class="row-between mb-2">
          <div>
            <h2 style="margin:0;font-size:1.2rem">✨ AI Gia sư tiếng Trung (Gemini)</h2>
            <p class="muted" style="margin:2px 0 0">Hỏi đáp, luyện chat Pinyin, sửa lỗi ngữ pháp tiếng Trung tự động bằng <code>gemini-4-hydrogen</code></p>
          </div>
          <span class="badge ${hasGemini ? 'badge-green' : 'badge-gold'}">${hasGemini ? 'Đã kết nối Gemini' : 'Chưa cấu hình khóa'}</span>
        </div>
        ${!hasGemini ? `
          <div class="feedback-box" style="background:var(--gold-soft);border-color:color-mix(in srgb,var(--gold) 30%,transparent);margin-bottom:12px">
            Để đảm bảo bảo mật trên GitHub Pages, khóa API không được gắn cứng vào trang web. Hãy mở <strong>Cài đặt → Cấu hình Gemini AI</strong> để nhập URL Supabase Edge Function (khuyên dùng) hoặc khóa Gemini cá nhân.
            <button class="btn btn-sm btn-primary mt-2" id="ai-goto-settings">Mở Cài đặt ngay</button>
          </div>` : ''}
        <div id="ai-chat-box" class="chat-box">
          ${aiMessages.map(m => `
            <div class="chat-bubble ${m.role}" style="white-space:pre-wrap">${escapeHtml(m.text)}</div>
          `).join('')}
        </div>
        <form id="ai-form" class="row mt-2">
          <input id="ai-input" class="input" style="flex:1" placeholder="Nhắn tiếng Trung, Pinyin hoặc hỏi ngữ pháp..." ${!hasGemini ? 'disabled' : ''} />
          <button class="btn btn-primary" type="submit" ${!hasGemini ? 'disabled' : ''}>Gửi</button>
        </form>
      </div>
    `;
    const box = el.querySelector('#ai-chat-box');
    if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#ai-goto-settings')?.addEventListener('click', () => navigateTo('settings'));
    el.querySelector('#ai-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = el.querySelector('#ai-input');
      const prompt = inp.value.trim();
      if (!prompt) return;
      inp.value = '';
      aiMessages.push({ role: 'user', text: prompt });
      aiMessages.push({ role: 'bot', text: 'Đang suy nghĩ...' });
      renderSpeaking();
      try {
        const reply = await callGeminiTutor(prompt);
        aiMessages[aiMessages.length - 1] = { role: 'bot', text: reply };
        recordStudyActivity(1); addXp(8); saveState();
      } catch (err) {
        aiMessages[aiMessages.length - 1] = { role: 'bot', text: '⚠️ Lỗi gọi Gemini: ' + err.message };
      }
      renderSpeaking();
    });
  }

  el.querySelectorAll('[data-smode]').forEach(b => b.onclick = () => { spkMode = b.dataset.smode; renderSpeaking(); });
  if (window.lucide) lucide.createIcons();
}

async function callGeminiTutor(userMessage) {
  const sysPrompt = 'Bạn là giáo viên tiếng Trung chuyên dạy người Việt (mục tiêu HSK 1-3, giao tiếp & gõ Pinyin). Luôn trả lời ngắn gọn, thân thiện theo cấu trúc: 1) Phản hồi tiếng Trung + Pinyin + Nghĩa Việt. 2) Nếu người học sai ngữ pháp/từ vựng, sửa nhẹ nhàng và giải thích ngắn gọn bằng tiếng Việt.';
  const proxy = (state.settings.geminiProxyUrl || '').trim().replace(/\/+$/, '');
  const byok = (state.settings.geminiApiKey || '').trim();
  if (proxy) {
    const res = await fetch(proxy, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'tutor', message: userMessage, systemInstruction: sysPrompt })
    });
    if (!res.ok) throw new Error(`Proxy HTTP ${res.status}`);
    const data = await res.json();
    return data.text || 'Không có phản hồi.';
  }
  if (byok) {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': byok },
      body: JSON.stringify({
        model: 'gemini-4-hydrogen',
        system_instruction: sysPrompt,
        input: userMessage
      })
    });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    const txt = (data.steps || []).filter(s => s.type === 'model_output').flatMap(s => s.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n');
    return txt || 'Không nhận được nội dung.';
  }
  throw new Error('Chưa cấu hình Gemini.');
}
