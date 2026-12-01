/* ==========================================================
   Cedric Bassole — site interactions
   ========================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- nav ---------- */
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 10);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  const menu = $('#nav-menu'), toggle = $('#nav-toggle');
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', open);
  });
  $$('.nav__link').forEach(a => a.addEventListener('click', () => { menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded', false); }));

  // active link
  const links = new Map($$('.nav__link').map(a => [a.getAttribute('href').slice(1), a]));
  const spy = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { links.forEach(l => l.classList.remove('is-active')); links.get(e.target.id)?.classList.add('is-active'); }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => spy.observe(s));

  /* ---------- theme ---------- */
  const root = document.documentElement;
  $('#theme-toggle').addEventListener('click', () => {
    const cur = root.dataset.theme || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    const next = cur === 'light' ? 'dark' : 'light';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
    readColors();
  });

  /* ---------- reveal ---------- */
  const revealTargets = $$('.section__head, .about__body, .pillar, .pub, .ind, .proj, .tl, .stack__group, .contact__inner');
  revealTargets.forEach(el => el.classList.add('reveal'));
  const rio = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); rio.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  revealTargets.forEach(el => rio.observe(el));

  /* ---------- publication filters ---------- */
  $$('.chip').forEach(c => c.addEventListener('click', () => {
    $$('.chip').forEach(x => x.classList.toggle('is-active', x === c));
    const f = c.dataset.filter;
    $$('.pub').forEach(p => { p.hidden = !(f === 'all' || p.dataset.type === f); });
  }));

  /* ---------- lightbox / bibtex ---------- */
  const lb = $('#lightbox'), lbImg = $('img', lb), bb = $('#bibbox'), bibText = $('#bib-text');
  const open = el => { el.hidden = false; document.body.style.overflow = 'hidden'; };
  const close = el => { el.hidden = true; document.body.style.overflow = ''; };
  $$('[data-lightbox]').forEach(f => f.addEventListener('click', () => {
    const img = $('img', f); lbImg.src = img.src; lbImg.alt = img.alt; open(lb);
  }));
  $$('[data-bib]').forEach(b => b.addEventListener('click', () => {
    bibText.textContent = $('#' + b.dataset.bib).content.textContent.trim(); open(bb);
  }));
  [lb, bb].forEach(m => {
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('.lightbox__close')) close(m); });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') { close(lb); close(bb); } });
  const copy = async (text, btn, label) => {
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied ✓'; }
    catch (e) { btn.textContent = 'Copy failed'; }
    setTimeout(() => (btn.textContent = label), 1600);
  };
  $('#bib-copy').addEventListener('click', e => copy(bibText.textContent, e.currentTarget, 'Copy'));
  const ce = $('#copy-email'); ce.addEventListener('click', () => copy(ce.dataset.email, ce, 'Copy email'));
  $('#year').textContent = new Date().getFullYear();

  /* ==========================================================
     HERO: bird's-eye-view multi-hypothesis planner
     Ego vehicle on a multi-lane road proposes candidate
     trajectories; each is scored safe / risk / collision against
     the predicted motion of other agents, and the best one is
     selected (a nod to SaNCE + HybridDriveVLA ToT-E).
     ========================================================== */
  const cv = $('#bev'); if (!cv) return;
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, DPR = 1, C = {};

  function readColors() {
    const s = getComputedStyle(root);
    const g = n => s.getPropertyValue(n).trim();
    C = { bg: g('--bg'), line: g('--line'), text3: g('--text-3'), text2: g('--text-2'), safe: g('--safe'), risk: g('--risk'), coll: g('--coll'), best: g('--best'), accent2: g('--accent-2') };
  }
  readColors();

  const LANES = 4;
  let laneH, roadTop, egoX, scroll = 0;
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * DPR; cv.height = H * DPR; ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    laneH = Math.min(58, (H - 56) / LANES);
    roadTop = 44 + (H - 44 - laneH * LANES) / 2;
    egoX = W < 700 ? W * 0.16 : W * 0.3;
  }
  addEventListener('resize', resize); resize();

  const laneY = i => roadTop + laneH * (i + 0.5);
  const rand = (a, b) => a + Math.random() * (b - a);

  // agents move in world-x relative to ego (ego speed = 1)
  const agents = [];
  function spawnAgent(initial) {
    const lane = Math.floor(Math.random() * LANES);
    if (lane === ego.lane && !initial && Math.random() < .5) return;
    const x0 = initial ? rand(-0.2, 1.2) * W : null;
    if (initial && lane === ego.lane && Math.abs(x0 - egoX) < 160) return;
    if (initial && agents.some(o => o.lane === lane && Math.abs(o.x - x0) < 90)) return;
    agents.push({ lane, x: initial ? x0 : (Math.random() < .5 ? W + 80 : -80), v: rand(-0.9, 0.5), y: laneY(lane), len: rand(34, 46), drift: 0 });
  }
  const ego = { lane: 1, y: laneY(1), len: 44 };
  for (let i = 0; i < 9; i++) spawnAgent(true);

  // planner state
  let plan = [], planT = 0, history = [];
  const HORIZON = 2.6; // seconds of look-ahead
  const PX_PER_S = () => Math.max(260, W * 0.28);

  function makePlan() {
    ego.y = laneY(ego.lane);
    const cands = [];
    const targets = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
    const speeds = [0.75, 1, 1.25];
    targets.forEach(dl => speeds.forEach(sp => {
      const tl = ego.lane + dl;
      if (tl < 0 || tl > LANES - 1) return;
      const ty = roadTop + laneH * (tl + 0.5);
      const len = PX_PER_S() * HORIZON * sp * 0.55;
      const pts = [];
      let minD = Infinity;
      for (let k = 0; k <= 24; k++) {
        const t = k / 24;
        const e = t * t * (3 - 2 * t);
        const x = egoX + len * t;
        const y = ego.y + (ty - ego.y) * e;
        pts.push([x, y]);
        agents.forEach(a => {
          const ax = a.x + a.v * PX_PER_S() * HORIZON * t * 0.55; // ego-relative frame
          const d = Math.hypot((ax - x) / 2.2, a.y - y);
          if (d < minD) minD = d;
        });
      }
      const off = ty < roadTop || ty > roadTop + laneH * LANES;
      let cls = minD < laneH * 0.38 || off ? 'coll' : minD < laneH * 0.8 ? 'risk' : 'safe';
      const score = (cls === 'safe' ? 2 : cls === 'risk' ? 0.4 : -3) + sp * 0.6 - Math.abs(dl) * 0.35 + (Number.isInteger(tl) ? 0.4 : -0.3) + minD / laneH * 0.08;
      cands.push({ pts, cls, score, tl, sp });
    }));
    cands.sort((a, b) => b.score - a.score);
    const best = cands[0];
    best.best = true;
    // shuffle draw order but best last
    plan = cands.slice(1).sort(() => Math.random() - .5).concat(best);
    planT = 0;
    return best;
  }
  let chosen = makePlan();
  planT = 1; // first plan fully drawn on first paint
  let laneTarget = ego.lane;

  let last = performance.now(), replanClock = 0, running = true;
  function step(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduceMotion) update(dt);
    draw();
    if (!reduceMotion) requestAnimationFrame(step);
  }

  function update(dt) {
    const speed = PX_PER_S() * 0.55;
    scroll = (scroll + speed * dt) % 60;
    agents.forEach(a => { a.x += (a.v) * speed * dt; });
    for (let i = agents.length - 1; i >= 0; i--) if (agents[i].x < -120 || agents[i].x > W + 120) agents.splice(i, 1);
    // avoid overlaps in same lane
    if (agents.length < 9 && Math.random() < dt * 1.2) spawnAgent(false);

    // ego follows chosen lane smoothly
    const ty = laneY(Math.round(Math.max(0, Math.min(LANES - 1, laneTarget))));
    ego.y += (ty - ego.y) * Math.min(1, dt * 1.4);
    history.push([egoX, ego.y]); if (history.length > 70) history.shift();
    history.forEach(p => (p[0] -= speed * dt));

    planT = Math.min(1, planT + dt * 1.1);
    replanClock += dt;
    if (replanClock > 2.6) {
      replanClock = 0;
      ego.lane = Math.round((ego.y - roadTop) / laneH - 0.5);
      chosen = makePlan();
      laneTarget = Math.round(chosen.tl);
    }
  }

  function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

  function car(x, y, len, fill, stroke, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
    const w = laneH * 0.42;
    roundRect(-len / 2, -w / 2, len, w, 6); ctx.fillStyle = fill; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = stroke; ctx.stroke();
    ctx.globalAlpha = alpha * 0.5; roundRect(len * 0.08, -w / 2 + 3, len * 0.22, w - 6, 3); ctx.fillStyle = stroke; ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = C.line; ctx.globalAlpha = 0.35; ctx.lineWidth = 1;
    const gs = 60;
    ctx.beginPath();
    for (let x = -scroll % gs; x < W; x += gs) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y < H; y += gs) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke(); ctx.globalAlpha = 1;

    // road edges and lane dashes
    ctx.strokeStyle = C.text3; ctx.globalAlpha = 0.55; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(0, roadTop); ctx.lineTo(W, roadTop); ctx.moveTo(0, roadTop + laneH * LANES); ctx.lineTo(W, roadTop + laneH * LANES); ctx.stroke();
    ctx.setLineDash([22, 26]); ctx.lineDashOffset = scroll * 0.8; ctx.globalAlpha = 0.35;
    ctx.beginPath();
    for (let i = 1; i < LANES; i++) { const y = roadTop + laneH * i; ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;

    // agents + their predicted motion
    const speed = PX_PER_S() * 0.55;
    agents.forEach(a => {
      ctx.setLineDash([3, 5]); ctx.strokeStyle = C.accent2; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + a.v * speed * HORIZON, a.y); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = 0.07; ctx.fillStyle = C.accent2; ctx.beginPath(); ctx.arc(a.x, a.y, laneH * 0.6, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
      car(a.x, a.y, a.len, C.bg, C.accent2, 0.9);
    });

    // history
    history.forEach((p, i) => { if (i % 4) return; ctx.globalAlpha = i / history.length * 0.6; ctx.fillStyle = C.text2; ctx.beginPath(); ctx.arc(p[0], p[1], 1.6, 0, 7); ctx.fill(); });
    ctx.globalAlpha = 1;

    // candidate trajectories
    const n = Math.max(2, Math.floor(planT * 25));
    const dy = ego.y - plan[plan.length - 1].pts[0][1];
    plan.forEach(c => {
      const col = c.best ? C.best : C[c.cls];
      ctx.strokeStyle = col; ctx.lineWidth = c.best ? 2.6 : 1.3; ctx.globalAlpha = c.best ? 0.95 : (c.cls === 'coll' ? 0.55 : 0.45);
      ctx.beginPath();
      c.pts.slice(0, n).forEach(([x, y], i) => { const yy = y + dy * (1 - i / 24); i ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); });
      ctx.stroke();
      if (planT >= 1) {
        const [ex, ey] = c.pts[24]; ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(ex, ey, c.best ? 4 : 2.4, 0, 7); ctx.fill();
        if (c.cls === 'coll' && !c.best) { ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 4, ey - 4); ctx.lineTo(ex + 4, ey + 4); ctx.moveTo(ex + 4, ey - 4); ctx.lineTo(ex - 4, ey + 4); ctx.stroke(); }
      }
    });
    ctx.globalAlpha = 1;

    // best label
    if (planT >= 1) {
      const b = plan[plan.length - 1], [bx, by] = b.pts[24];
      ctx.font = '500 11px "JetBrains Mono", monospace'; ctx.fillStyle = C.best; ctx.globalAlpha = .85;
      ctx.fillText(`ToT-E ▸ score ${b.score.toFixed(2)}`, bx + 10, by - 10); ctx.globalAlpha = 1;
    }

    // ego
    ctx.globalAlpha = 0.18; ctx.fillStyle = C.safe; ctx.beginPath(); ctx.arc(egoX, ego.y, laneH * 0.8, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    car(egoX, ego.y, ego.len, C.safe, C.safe, 1);
    ctx.font = '600 10.5px "JetBrains Mono", monospace'; ctx.fillStyle = C.safe;
    ctx.fillText('EGO', egoX - ego.len / 2, ego.y - laneH * 0.36);
  }

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(step));
  else requestAnimationFrame(step);

  // pause when hero offscreen
  if (!reduceMotion) {
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; last = performance.now(); requestAnimationFrame(step); }
      else if (!e.isIntersecting) running = false;
    }).observe(cv);
  }
  addEventListener('resize', () => { if (reduceMotion) draw(); });
})();
