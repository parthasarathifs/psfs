/* Modern motion layer. Runs only when the visitor allows motion.
   Nothing here changes text, calculators or disclosures. */
(() => {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---- 1. Word-by-word headline reveal ---- */
  function mask(n, i) {
    const m = document.createElement('span');
    m.className = 'mw';
    m.setAttribute('aria-hidden', 'true');
    const s = document.createElement('span');
    s.style.setProperty('--d', (i * 70) + 'ms');
    m.appendChild(s);
    return { m, s };
  }
  function splitHeading(el) {
    if (el.dataset.mSplit) return;
    el.dataset.mSplit = '1';
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    let i = 0;
    [...el.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(' ')); return; }
          const { m, s } = mask(p, i++);
          s.textContent = p;
          frag.appendChild(m);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) {
        const { m, s } = mask(n, i++);
        n.replaceWith(m);
        s.appendChild(n);
      }
    });
  }
  const headings = $$('.hero h1, .section-head h2');
  headings.forEach(splitHeading);

  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('mw-in'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -12% 0px', threshold: 0.1 });

  // Wait for the first-visit loading screen to finish before the hero headline plays
  // (the loading screen adds "loaded" to <html> when it starts fading out)
  let waited = 0, began = false;
  (function start() {
    const loading = root.classList.contains('preload') && !root.classList.contains('loaded');
    if (loading && waited < 4500) { waited += 100; return setTimeout(start, 100); }
    if (began) return;
    began = true;
    const go = () => { root.classList.add('m-on'); headings.forEach(h => io.observe(h)); };
    // let the loading screen fade a little before the words rise
    if (root.classList.contains('preload')) setTimeout(go, 350); else go();
  })();

  /* ---- 2. Navigation hides on scroll down, returns on scroll up ---- */
  const nav = $('#nav');
  const menu = $('#mobile-menu');
  let lastY = scrollY, ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY, d = y - lastY;
      const menuOpen = menu && menu.classList.contains('open');
      if (nav) {
        if (y < 240 || d < -4 || menuOpen) nav.classList.remove('nav-hide');
        else if (d > 6) nav.classList.add('nav-hide');
      }
      lastY = y;
      ticking = false;
    });
  }, { passive: true });

  /* ---- 3. Ribbon speeds up while you scroll fast ---- */
  const track = $('.ribbon-track');
  let anim = null;
  if (track && track.getAnimations) {
    const pick = () => (anim = track.getAnimations()[0] || null);
    setTimeout(pick, 400);
    let v = 0, prev = scrollY;
    let running = false;
    addEventListener('scroll', () => {
      v = Math.min(Math.abs(scrollY - prev), 80); prev = scrollY;
      if (!running) { running = true; requestAnimationFrame(loop); }
    }, { passive: true });
    function loop() {
      if (!anim) pick();
      if (anim) {
        const target = 1 + v * 0.12;
        anim.playbackRate += (target - anim.playbackRate) * 0.12;
      }
      v *= 0.9;
      if (v > 0.05 || (anim && Math.abs(anim.playbackRate - 1) > 0.01)) requestAnimationFrame(loop);
      else { running = false; if (anim) anim.playbackRate = 1; }
    }
  }

  /* ---- 4. Hero glow follows the cursor, photo drifts on scroll ---- */
  const hero = $('.hero');
  if (hero) {
    const glow = document.createElement('div');
    glow.className = 'm-glow';
    glow.setAttribute('aria-hidden', 'true');
    hero.prepend(glow);
    if (fine) {
      let gt = false, gx = 0, gy = 0;
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        gx = e.clientX - r.left; gy = e.clientY - r.top;
        if (gt) return; gt = true;
        requestAnimationFrame(() => { glow.style.transform = 'translate3d(' + gx.toFixed(0) + 'px,' + gy.toFixed(0) + 'px,0)'; gt = false; });
      }, { passive: true });
    }
    let pt = false;
    addEventListener('scroll', () => {
      if (pt || scrollY > innerHeight * 1.2) return;
      pt = true;
      requestAnimationFrame(() => { hero.style.setProperty('--py', Math.min(scrollY * 0.05, 26) + 'px'); pt = false; });
    }, { passive: true });
  }

  /* ---- 5. Magnetic buttons (mouse only) ---- */
  if (fine) {
    $$('.btn-gold, .btn-ghost-light, .btn-navy').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const y = (e.clientY - (r.top + r.height / 2)) * 0.32;
        b.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', () => { b.style.translate = '0 0'; });
    });
  }

  /* ---- 6. Floating gold sparkles in the hero ---- */
  (function sparkles() {
    const hero = $('.hero');
    if (!hero) return;
    const cv = document.createElement('canvas');
    cv.className = 'm-sparks';
    cv.setAttribute('aria-hidden', 'true');
    hero.prepend(cv);
    const ctx = cv.getContext('2d');
    let w = 0, h = 0, dots = [], running = false, raf = 0;
    const count = innerWidth < 700 ? 14 : 26;
    const dpr = 1;
    const sprite = document.createElement('canvas'); sprite.width = sprite.height = 32;
    { const sc = sprite.getContext('2d'), g = sc.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, 'rgba(231,200,120,1)'); g.addColorStop(1, 'rgba(231,200,120,0)');
      sc.fillStyle = g; sc.fillRect(0, 0, 32, 32); }
    function size() {
      w = hero.clientWidth; h = hero.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function make() {
      return { x: Math.random() * w, y: Math.random() * h, r: 0.8 + Math.random() * 2.2,
        vy: 0.12 + Math.random() * 0.35, vx: (Math.random() - 0.5) * 0.18,
        ph: Math.random() * 6.28, sp: 0.012 + Math.random() * 0.02 };
    }
    function frame() {
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.y -= d.vy; d.x += d.vx + Math.sin(d.ph) * 0.15; d.ph += d.sp;
        if (d.y < -10) { d.y = h + 10; d.x = Math.random() * w; }
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(d.ph * 2));
        ctx.globalAlpha = a;
        ctx.drawImage(sprite, d.x - d.r * 4, d.y - d.r * 4, d.r * 8, d.r * 8);
      }
      raf = requestAnimationFrame(frame);
    }
    size();
    dots = Array.from({ length: count }, make);
    addEventListener('resize', () => { size(); dots.forEach(d => { d.x = Math.min(d.x, w); d.y = Math.min(d.y, h); }); });
    // run only while the hero is on screen
    new IntersectionObserver(es => {
      const on = es[0].isIntersecting;
      if (on && !running) { running = true; raf = requestAnimationFrame(frame); }
      else if (!on && running) { running = false; cancelAnimationFrame(raf); }
    }).observe(hero);
  })();

  /* ---- 7. "Five simple steps": line draws while scrolling + steps pop in ---- */
  (function steps() {
    const ol = $('.steps');
    if (!ol) return;
    ol.classList.add('m-steps');
    const items = $$('li', ol);
    items.forEach((li, i) => li.style.setProperty('--i', i));
    new IntersectionObserver((es, o) => {
      if (es[0].isIntersecting) { ol.classList.add('m-steps-in'); o.disconnect(); }
    }, { threshold: 0.25 }).observe(ol);
    let t = false;
    function draw() {
      t = false;
      const r = ol.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      ol.style.setProperty('--p', p.toFixed(3));
    }
    addEventListener('scroll', () => { if (!t) { t = true; requestAnimationFrame(draw); } }, { passive: true });
    draw();
  })();
})();
