/* ==================== ERROR CORRECTION, MISTAKES, GRAMMAR & RESOURCES ==================== */
let errMode = 'drills'; // drills | notebook | grammar | resources
let errDrillIdx = 0;

function renderErrors() {
  const el = document.getElementById('view-errors');
  if (!el) return;

  const tabs = `
    <div class="row-between mb-3">
      <div class="subtabs">
        <button class="subtab ${errMode === 'drills' ? 'active' : ''}" data-emode="drills">Sửa lỗi sai (24)</button>
        <button class="subtab ${errMode === 'notebook' ? 'active' : ''}" data-emode="notebook">Sổ lỗi sai (${state.mistakes.length})</button>
        <button class="subtab ${errMode === 'grammar' ? 'active' : ''}" data-emode="grammar">Ngữ pháp (18)</button>
        <button class="subtab ${errMode === 'resources' ? 'active' : ''}" data-emode="resources">Tài liệu HSK</button>
      </div>
    </div>
  `;

  let body = '';
  if (errMode === 'drills') {
    const all = window.DATA.errorCorrection || [];
    const pool = state.hskFilter === 'all' ? all : all.filter(x => String(x.hsk) === state.hskFilter);
    const list = pool.length ? pool : all;
    const cur = list[errDrillIdx % list.length];

    body = cur ? `
      <div class="card" style="max-width:720px;margin:0 auto">
        <div class="row-between mb-2">
          <div class="row"><span class="badge badge-red">HSK ${cur.hsk}</span><span class="badge">${escapeHtml(cur.category)}</span></div>
          <span class="muted">Câu ${(errDrillIdx % list.length) + 1} / ${list.length}</span>
        </div>
        <div style="padding:16px;border-radius:14px;background:var(--danger-soft);border:1px solid color-mix(in srgb,var(--danger) 28%,transparent)">
          <span class="muted" style="font-size:0.74rem;font-weight:700;color:var(--danger)">❌ CÂU SAI THƯỜNG GẶP</span>
          <div class="font-hanzi" style="font-size:1.55rem;font-weight:700;margin-top:4px;text-decoration:line-through;text-decoration-color:var(--danger)">${escapeHtml(cur.wrongHanzi)}</div>
          <div class="muted">${escapeHtml(cur.wrongPinyin)}</div>
          <div style="margin-top:6px;font-size:0.86rem;font-weight:600">Ý muốn nói: ${escapeHtml(cur.intendedVi)}</div>
        </div>
        <p style="font-weight:700;margin:16px 0 8px">Chọn câu sửa ĐÚNG nhất:</p>
        <div class="stack">
          ${cur.options.map((o, i) => `<button class="opt-btn ec-opt font-hanzi" style="font-size:1.05rem" data-idx="${i}">${escapeHtml(o)}</button>`).join('')}
        </div>
        <div id="ec-fb" class="feedback-box hidden"></div>
        <div class="row-between mt-3">
          <button id="ec-prev" class="btn btn-ghost">← Câu trước</button>
          <button id="ec-next" class="btn btn-primary">Câu tiếp →</button>
        </div>
      </div>
    ` : `<div class="card">Chưa có bài tập sửa lỗi.</div>`;
  } else if (errMode === 'notebook') {
    body = `
      <div class="card">
        <div class="row-between mb-2">
          <h2 style="margin:0;font-size:1.15rem">Sổ tay lỗi sai cá nhân</h2>
          ${state.mistakes.length ? `<button id="nb-clear-btn" class="btn btn-sm btn-danger">Xóa toàn bộ</button>` : ''}
        </div>
        ${state.mistakes.length ? `
          <div class="stack">
            ${state.mistakes.map(m => `
              <div class="dialogue-line" style="justify-content:space-between;align-items:center">
                <div>
                  <div class="row" style="gap:6px">
                    <span class="badge badge-gold">${escapeHtml(m.source)}</span>
                    ${m.count > 1 ? `<span class="badge badge-red">Sai ${m.count}x</span>` : ''}
                  </div>
                  <div class="font-hanzi" style="font-size:1.12rem;font-weight:700;margin-top:3px">${escapeHtml(m.hanzi)}</div>
                  ${m.pinyin ? `<div style="color:var(--primary);font-size:0.82rem">${escapeHtml(m.pinyin)}</div>` : ''}
                  <div class="muted">${escapeHtml(m.note)}</div>
                </div>
                <div class="row" style="gap:6px">
                  <button class="icon-btn-sm nb-speak" data-speak="${escapeHtml(m.hanzi)}">🔊</button>
                  <button class="icon-btn-sm nb-del" data-id="${escapeHtml(m.id)}" title="Đã thuộc, xóa">✓</button>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `<p class="muted" style="text-align:center;padding:32px">Tuyệt vời! Sổ lỗi sai đang trống.</p>`}
      </div>
    `;
  } else if (errMode === 'grammar') {
    const all = window.DATA.grammar || [];
    const list = state.hskFilter === 'all' ? all : all.filter(g => String(g.level) === state.hskFilter);
    body = `
      <div class="grid grid-2">
        ${list.map(g => `
          <div class="card">
            <div class="row-between mb-1">
              <span class="badge ${g.level === 1 ? 'badge-green' : g.level === 2 ? 'badge-gold' : 'badge-red'}">${escapeHtml(g.code || ('HSK ' + g.level))}</span>
              <button class="icon-btn-sm gr-speak" data-speak="${escapeHtml(g.sample)}" title="Nghe ví dụ">🔊</button>
            </div>
            <h3 style="margin:4px 0 6px;font-size:1rem">${escapeHtml(g.title)}</h3>
            ${g.formula ? `<div style="padding:8px 11px;border-radius:9px;background:var(--primary-soft);color:var(--primary);font-size:0.82rem;font-weight:700;margin-bottom:8px">${escapeHtml(g.formula)}</div>` : ''}
            <ul style="margin:0 0 8px;padding-left:18px;font-size:0.84rem;color:var(--text-2)">
              ${(g.points || []).map(p => `<li>${escapeHtml(p)}</li>`).join('')}
            </ul>
            ${g.commonMistake ? `<div class="muted" style="font-size:0.78rem;margin-bottom:8px">⚠️ ${escapeHtml(g.commonMistake)}</div>` : ''}
            <div style="padding:10px 12px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border)">
              <div class="font-hanzi" style="font-weight:700;font-size:1.05rem">${escapeHtml(g.sample)}</div>
              ${g.pinyin ? `<div style="font-size:0.8rem;color:var(--primary)">${escapeHtml(g.pinyin)}</div>` : ''}
              ${g.vi ? `<div class="muted" style="font-size:0.8rem">${escapeHtml(g.vi)}</div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } else {
    const res = window.DATA.resources || [];
    body = `
      <div class="grid grid-3">
        ${res.map(r => `
          <div class="card card-hover" style="display:flex;flex-direction:column;justify-content:space-between;gap:12px">
            <div>
              <div class="row-between mb-1">
                <span class="badge badge-red">${r.levels.length === 6 ? 'HSK 1–6' : r.levels.map(l => 'HSK ' + l).join(', ')}</span>
                <span class="muted" style="font-size:0.72rem">${escapeHtml(r.category)}</span>
              </div>
              <h3 style="margin:6px 0;font-size:0.95rem">${escapeHtml(r.title)}</h3>
              <p class="muted" style="margin:0">${escapeHtml(r.desc)}</p>
            </div>
            <div class="row-between" style="padding-top:10px;border-top:1px solid var(--border)">
              <span class="muted" style="font-size:0.75rem">${escapeHtml(r.source)}</span>
              <a href="${escapeHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-ghost">Mở tài liệu →</a>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }

  el.innerHTML = tabs + body;
  el.querySelectorAll('[data-emode]').forEach(b => b.onclick = () => { errMode = b.dataset.emode; renderErrors(); });

  // Drill handlers
  el.querySelectorAll('.ec-opt').forEach(b => b.onclick = () => {
    const all = window.DATA.errorCorrection || [];
    const pool = state.hskFilter === 'all' ? all : all.filter(x => String(x.hsk) === state.hskFilter);
    const list = pool.length ? pool : all;
    const cur = list[errDrillIdx % list.length];
    const idx = parseInt(b.dataset.idx, 10);
    const ok = idx === cur.answerIdx;
    el.querySelectorAll('.ec-opt').forEach((ob, i) => {
      ob.disabled = true;
      if (i === cur.answerIdx) ob.classList.add('correct');
      else if (i === idx && !ok) ob.classList.add('wrong');
    });
    const fb = el.querySelector('#ec-fb');
    fb.className = `feedback-box ${ok ? 'ok' : 'err'}`;
    fb.textContent = (ok ? 'Chính xác! (+10 XP) — ' : 'Chưa đúng. ') + cur.explanation;
    if (ok) addXp(10);
    else addMistake({ source: 'Sửa lỗi sai', hanzi: cur.wrongHanzi, pinyin: cur.wrongPinyin, note: cur.options[cur.answerIdx] });
    recordStudyActivity(1);
    playFxTone(ok);
    saveState();
  });
  el.querySelector('#ec-prev')?.addEventListener('click', () => { errDrillIdx = Math.max(0, errDrillIdx - 1); renderErrors(); });
  el.querySelector('#ec-next')?.addEventListener('click', () => { errDrillIdx++; renderErrors(); });

  // Notebook handlers
  el.querySelectorAll('.nb-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }));
  el.querySelectorAll('.nb-del').forEach(b => b.onclick = () => {
    state.mistakes = state.mistakes.filter(m => m.id !== b.dataset.id);
    saveState(); renderErrors();
  });
  el.querySelector('#nb-clear-btn')?.addEventListener('click', () => {
    if (confirm('Xóa toàn bộ sổ tay lỗi sai?')) { state.mistakes = []; saveState(); renderErrors(); }
  });
  el.querySelectorAll('.gr-speak').forEach(b => b.onclick = (e) => window.AudioEngine.speak(b.dataset.speak, { btn: e.currentTarget }));
}
