/* ==================== STANDALONE FLOATING GEMINI AI TUTOR ====================
 * Always available on every screen via the floating "✨ AI" button.
 * - Uses owner's Supabase Edge Function (DEFAULT_GEMINI_PROXY) when deployed,
 *   OR the learner's own Gemini API key (saved locally in browser only).
 * - If neither is configured yet, provides an instant Smart Local Lookup across
 *   the 2,195 SHZ words, 18 grammar cards, and 24 error drills so the assistant
 *   is genuinely helpful immediately without exposing any API key.
 */
(function () {
  // Optional: Site owner can paste their deployed Supabase Edge Function URL here
  // (e.g. 'https://owfxtdmikhvebevadkoo.supabase.co/functions/v1/gemini-tutor')
  // so every visitor gets Gemini AI automatically with zero exposed API key.
  const DEFAULT_GEMINI_PROXY = '';

  const QUICK_PROMPTS = [
    'Phân biệt 二 và 两 kèm ví dụ',
    'Cách dùng câu chữ 把 trong HSK 3',
    'Sửa giúp mình câu: 我学习汉语在图书馆',
    'Cho mình 3 câu giao tiếp khi gọi món ăn'
  ];

  let drawerOpen = false;
  let showKeyForm = false;
  let busy = false;
  let messages = [
    {
      role: 'bot',
      text: '你好！Mình là Gia sư AI Hán Ngữ. Bạn có thể hỏi bất cứ lúc nào về từ vựng, ngữ pháp HSK 1–3, sửa câu tiếng Trung hoặc cách nói tự nhiên!',
      zhSample: '你好！有什么问题都可以问我。'
    }
  ];

  function getProxyUrl() {
    return (DEFAULT_GEMINI_PROXY || (state.settings && state.settings.geminiProxyUrl) || '').trim().replace(/\/+$/, '');
  }

  function getApiKey() {
    return ((state.settings && state.settings.geminiApiKey) || '').trim();
  }

  function isGeminiConnected() {
    return !!(getProxyUrl() || getApiKey());
  }

  async function askGemini(userMessage) {
    const sysPrompt = 'Bạn là giáo viên tiếng Trung chuyên dạy người Việt (chuẩn HSK 3.0 từ HSK 1–3, tập trung giao tiếp & gõ Pinyin). Trả lời ngắn gọn, dễ hiểu bằng tiếng Việt kèm Chữ Hán + Pinyin chuẩn thanh điệu + Nghĩa Việt. Nếu người học gửi câu tiếng Trung, hãy sửa lỗi và giải thích rõ ràng.';
    const proxy = getProxyUrl();
    const key = getApiKey();

    if (proxy) {
      const res = await fetch(proxy, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'tutor', message: userMessage, systemInstruction: sysPrompt })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return data.text || 'Không có phản hồi.';
    }

    if (key) {
      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          model: 'gemini-4-hydrogen',
          system_instruction: sysPrompt,
          input: userMessage
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      const txt = (data.steps || [])
        .filter(s => s.type === 'model_output')
        .flatMap(s => s.content || [])
        .filter(c => c.type === 'text')
        .map(c => c.text)
        .join('\n');
      return txt || 'Không nhận được nội dung.';
    }

    // Graceful Smart Local Assistant fallback when Gemini key/proxy isn't configured yet
    return localSmartAnswer(userMessage);
  }

  function localSmartAnswer(query) {
    const q = String(query || '').trim().toLowerCase();
    const vocab = window.DATA.vocab || [];
    const grammar = window.DATA.grammar || [];
    const errors = window.DATA.errorCorrection || [];

    // 1. Check grammar matches
    const gHit = grammar.find(g =>
      q.includes((g.code || '').toLowerCase()) ||
      (g.title || '').toLowerCase().split(/\s+/).some(w => w.length >= 2 && q.includes(w)) ||
      /把|被|比|得|过|才|就|虽然|因为|除了|不但|吗|了|两|二/.test(query) && (g.title + g.formula).includes((query.match(/把|被|比|得|过|才|就|虽然|因为|除了|不但|吗|了|两|二/) || [''])[0])
    );
    if (gHit) {
      return `📘 **${gHit.title}**\n• Công thức: ${gHit.formula || ''}\n• Lưu ý: ${(gHit.points || []).join(' ')}\n• Ví dụ: ${gHit.sample} (${gHit.pinyin || ''}) — ${gHit.vi || ''}\n\n💡 Bấm biểu tượng 🔑 ở góc trên để kết nối Gemini AI cho câu trả lời tự do chuyên sâu hơn.`;
    }

    // 2. Check error drills
    const eHit = errors.find(e => query.includes(e.wrongHanzi.replace(/[。！？]/g, '')) || q.includes((e.category || '').toLowerCase()));
    if (eHit) {
      return `✅ **Câu sửa đúng:** ${eHit.options[eHit.answerIdx]}\n❌ Câu sai: ${eHit.wrongHanzi}\n💡 Giải thích: ${eHit.explanation}`;
    }

    // 3. Search local 2,195 SHZ vocabulary bank
    const vHits = vocab.filter(v =>
      query.includes(v.hanzi) ||
      v.hanzi.includes(query.trim()) ||
      (v.pinyin || '').toLowerCase() === q ||
      (q.length >= 3 && (v.meaning || '').toLowerCase().includes(q))
    ).slice(0, 4);

    if (vHits.length) {
      return vHits.map(v =>
        `• **${v.hanzi}** (${v.pinyin}) [HSK ${v.hsk} · ${v.pos}]: ${v.meaning}\n  Ví dụ: ${v.exHanzi} — ${v.exVi}`
      ).join('\n\n') + '\n\n💡 Bấm 🔑 ở góc trên để kết nối Gemini AI cho hội thoại tự do.';
    }

    return `Mình đã tra kho 2.195 từ vựng & 18 điểm ngữ pháp nhưng chưa thấy kết quả khớp trực tiếp cho "${query}".\n\n👉 Bấm nút **🔑 Kết nối Gemini** ở góc trên khung chat để nhập Gemini API Key cá nhân và hỏi đáp tự do mọi câu hỏi tiếng Trung!`;
  }

  function extractFirstChinese(text) {
    const m = String(text || '').match(/[\u4e00-\u9fff][\u4e00-\u9fff，。！？、；：]{1,30}/);
    return m ? m[0] : '';
  }

  function renderDrawer() {
    const drawer = document.getElementById('ai-drawer');
    const fab = document.getElementById('ai-fab');
    if (!drawer || !fab) return;

    drawer.classList.toggle('hidden', !drawerOpen);
    fab.classList.toggle('active', drawerOpen);
    if (!drawerOpen) return;

    const connected = isGeminiConnected();
    drawer.innerHTML = `
      <div class="ai-drawer-head">
        <div>
          <strong style="font-size:0.95rem">✨ Gia sư AI Hán Ngữ</strong>
          <div class="muted" style="font-size:0.72rem">${connected ? 'Đã kết nối Gemini 4 Hydrogen' : 'Chế độ tra cứu nhanh · Bấm 🔑 để bật Gemini AI'}</div>
        </div>
        <div class="row" style="gap:5px">
          <button id="aid-key-toggle" class="icon-btn-sm" title="Kết nối Gemini API Key cá nhân">🔑</button>
          <button id="aid-clear" class="icon-btn-sm" title="Xóa đoạn chat">🗑</button>
          <button id="aid-close" class="icon-btn-sm" title="Đóng">✕</button>
        </div>
      </div>

      ${showKeyForm ? `
        <div class="ai-key-bar">
          <label class="muted" style="font-size:0.72rem;display:block;margin-bottom:4px">Gemini API Key cá nhân (chỉ lưu trên trình duyệt của bạn):</label>
          <div class="row" style="gap:6px">
            <input id="aid-key-input" type="password" class="input" style="flex:1;padding:6px 9px;font-size:0.8rem" placeholder="AIza..." value="${escapeHtml(getApiKey())}" />
            <button id="aid-key-save" class="btn btn-sm btn-primary">Lưu</button>
          </div>
        </div>` : ''}

      <div id="aid-msgs" class="ai-drawer-msgs">
        ${messages.map(m => {
          const zh = m.zhSample || (m.role === 'bot' ? extractFirstChinese(m.text) : '');
          return `
            <div class="chat-bubble ${m.role}" style="white-space:pre-wrap;font-size:0.84rem">
              <div>${escapeHtml(m.text)}</div>
              ${zh ? `<button class="icon-btn-sm aid-speak" data-speak="${escapeHtml(zh)}" style="margin-top:6px;width:26px;height:26px;font-size:0.7rem" title="Nghe phát âm">🔊</button>` : ''}
            </div>
          `;
        }).join('')}
      </div>

      <div class="ai-quick-chips">
        ${QUICK_PROMPTS.map(p => `<button class="chip-btn aid-quick" style="font-size:0.72rem;padding:4px 9px" data-q="${escapeHtml(p)}">${escapeHtml(p)}</button>`).join('')}
      </div>

      <form id="aid-form" class="ai-drawer-form">
        <input id="aid-input" class="input" style="flex:1;padding:8px 10px;font-size:0.84rem" placeholder="Hỏi từ vựng, ngữ pháp, sửa câu..." ${busy ? 'disabled' : ''} />
        <button class="btn btn-primary btn-sm" type="submit" ${busy ? 'disabled' : ''}>${busy ? '...' : 'Gửi'}</button>
      </form>
    `;

    const msgBox = drawer.querySelector('#aid-msgs');
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    drawer.querySelector('#aid-close').onclick = () => { drawerOpen = false; renderDrawer(); };
    drawer.querySelector('#aid-key-toggle').onclick = () => { showKeyForm = !showKeyForm; renderDrawer(); };
    drawer.querySelector('#aid-clear').onclick = () => {
      messages = [messages[0]];
      renderDrawer();
    };
    drawer.querySelector('#aid-key-save')?.addEventListener('click', () => {
      state.settings.geminiApiKey = drawer.querySelector('#aid-key-input').value.trim();
      showKeyForm = false;
      saveState();
      showToast(state.settings.geminiApiKey ? '✨ Đã kết nối Gemini AI!' : 'Đã xóa khóa Gemini.');
      renderDrawer();
    });
    drawer.querySelectorAll('.aid-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }));
    drawer.querySelectorAll('.aid-quick').forEach(b => b.onclick = () => sendPrompt(b.dataset.q));
    drawer.querySelector('#aid-form').onsubmit = (e) => {
      e.preventDefault();
      const val = drawer.querySelector('#aid-input').value.trim();
      if (val) sendPrompt(val);
    };
  }

  async function sendPrompt(text) {
    if (busy || !text) return;
    busy = true;
    messages.push({ role: 'user', text });
    messages.push({ role: 'bot', text: 'Đang suy nghĩ...' });
    renderDrawer();
    try {
      const reply = await askGemini(text);
      messages[messages.length - 1] = { role: 'bot', text: reply };
      recordStudyActivity(1); addXp(5); saveState();
    } catch (err) {
      messages[messages.length - 1] = { role: 'bot', text: '⚠️ Không kết nối được Gemini: ' + err.message };
    } finally {
      busy = false;
      renderDrawer();
    }
  }

  function open(prefill = '') {
    drawerOpen = true;
    renderDrawer();
    if (prefill) {
      const inp = document.getElementById('aid-input');
      if (inp) { inp.value = prefill; inp.focus(); }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const fab = document.getElementById('ai-fab');
    if (fab) fab.addEventListener('click', () => { drawerOpen = !drawerOpen; renderDrawer(); });
  });

  window.GeminiTutor = { ask: askGemini, open, isConnected: isGeminiConnected };
})();
