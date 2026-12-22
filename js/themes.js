/* ==================== FESTIVE THEME ENGINE ==================== */
let _festAnimId = null;
let _festWishIdx = 0;

function detectAutoFestival() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if ((m === 12 && d >= 20) || (m === 12 && d <= 26)) return 'christmas';
  if ((m === 12 && d >= 29) || (m === 1 && d <= 5)) return 'newyear';
  if ((m === 1 && d >= 20) || (m === 2 && d <= 20)) return 'tet';
  if (m === 9 && d >= 10 && d <= 30) return 'midautumn';
  if (m === 11 && d >= 15 && d <= 22) return 'teachersday';
  if (m === 8 && d >= 1 && d <= 28) return 'qixi';
  if (m === 5 && d >= 25 || (m === 6 && d <= 20)) return 'dragonboat';
  return 'default';
}

function getActiveFestival() {
  const mode = (state.settings && state.settings.festivalTheme) || 'auto';
  const key = mode === 'auto' ? detectAutoFestival() : mode;
  const all = window.DATA.festivals || {};
  return { key, ...(all[key] || all.default || { name: 'Mặc định', icon: '汉', badge: 'Hán Ngữ', wishes: [] }) };
}

function applyFestivalTheme() {
  const fest = getActiveFestival();
  document.body.setAttribute('data-festival', fest.key);
  const logo = document.getElementById('brand-logo-char');
  if (logo) logo.textContent = fest.emblem || fest.char || fest.icon || '汉';
  const iconEl = document.getElementById('topbar-fest-icon');
  const lblEl = document.getElementById('topbar-fest-label');
  if (iconEl) iconEl.textContent = fest.icon || '🏮';
  if (lblEl) lblEl.textContent = fest.key === 'default' ? 'Lễ hội' : (fest.shortName || fest.name || 'Lễ hội');
  startFestivalParticles(fest);
}

function cycleFestivalWish() {
  const fest = getActiveFestival();
  if (!fest.wishes || !fest.wishes.length) return;
  _festWishIdx = (_festWishIdx + 1) % fest.wishes.length;
}

function getCurrentFestivalWish() {
  const fest = getActiveFestival();
  const wishes = (fest.wishes && fest.wishes.length) ? fest.wishes : [{
    zh: '学而时习之，不亦说乎',
    py: 'Xué ér shí xí zhī, bú yì yuè hū',
    vi: 'Học mà thường xuyên ôn luyện, chẳng phải rất vui sao!'
  }];
  return wishes[_festWishIdx % wishes.length];
}

function startFestivalParticles(fest) {
  const canvas = document.getElementById('festival-canvas');
  if (!canvas) return;
  if (_festAnimId) { cancelAnimationFrame(_festAnimId); _festAnimId = null; }
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!fest || fest.key === 'default') return;
  const symbols = {
    tet: ['🌸', '🏮', '✨'],
    midautumn: ['🌕', '✨', '🏮'],
    dragonboat: ['🍃', '🎋'],
    qixi: ['💗', '✨'],
    christmas: ['❄️', '✨'],
    newyear: ['✨', '🎊'],
    teachersday: ['🍂', '✨']
  }[fest.key] || ['✨'];

  const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  resize();
  window.addEventListener('resize', resize, { once: true });

  const particles = Array.from({ length: 18 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    vy: 0.35 + Math.random() * 0.55,
    vx: (Math.random() - 0.5) * 0.35,
    size: 12 + Math.random() * 10,
    sym: symbols[Math.floor(Math.random() * symbols.length)],
    alpha: 0.2 + Math.random() * 0.35
  }));

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.y += p.vy;
      p.x += p.vx;
      if (p.y > canvas.height + 24) { p.y = -20; p.x = Math.random() * canvas.width; }
      if (p.x < -20) p.x = canvas.width + 16;
      if (p.x > canvas.width + 20) p.x = -16;
      ctx.globalAlpha = p.alpha;
      ctx.font = `${p.size}px sans-serif`;
      ctx.fillText(p.sym, p.x, p.y);
    }
    _festAnimId = requestAnimationFrame(tick);
  }
  tick();
}
