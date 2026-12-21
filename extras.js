/* Extras: goal planner, wealth journey, theme switch.
   Illustrations only - no promised returns. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const nf = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const inr = n => nf.format(Math.round(n));
  const short = n => n >= 1e7 ? '₹' + (n / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr'
    : n >= 1e5 ? '₹' + (n / 1e5).toFixed(1).replace(/\.0$/, '') + ' L' : inr(n);
  // value of a monthly SIP paid at the start of each month (same maths as the calculators)
  const fv = (m, rate, years) => {
    const r = rate / 12 / 100, n = years * 12;
    return r === 0 ? m * n : m * ((Math.pow(1 + r, n) - 1) / r) * (1 + r);
  };

  /* ================= 1) Goal planner ================= */
  (function planner() {
    const amount = $('#gp-amount'); if (!amount) return;
    const goal = $('#gp-goal'), years = $('#gp-years');
    const out = { sip: $('#gp-sip'), inv: $('#gp-inv'), gain: $('#gp-gain'), bi: $('#gp-bar-inv'), bg: $('#gp-bar-gain'), wa: $('#gp-wa') };
    let rate = 10, shown = 0, raf = 0;

    // make each dropdown exactly as wide as its text
    const ruler = document.createElement('span');
    ruler.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0';
    document.body.appendChild(ruler);
    const fit = sel => {
      const cs = getComputedStyle(sel);
      ruler.style.font = cs.font;
      ruler.textContent = sel.options[sel.selectedIndex].text;
      sel.style.width = Math.ceil(ruler.getBoundingClientRect().width + 54) + 'px';
    };

    function paint(v) { out.sip.textContent = inr(v); }
    function update() {
      const target = +amount.value, y = +years.value;
      const per = fv(1, rate, y);
      const sip = Math.max(100, Math.round(target / per / 100) * 100);
      const invested = sip * 12 * y;
      const gain = Math.max(0, target - invested);
      out.inv.textContent = short(invested);
      out.gain.textContent = short(gain);
      const total = invested + gain || 1;
      out.bi.style.width = (invested / total * 100).toFixed(1) + '%';
      out.bg.style.width = (gain / total * 100).toFixed(1) + '%';
      const label = amount.options[amount.selectedIndex].text;
      const msg = `Hi Parthasarathi, I want ${label} for ${goal.value} in ${y} years. Can we plan this?`;
      out.wa.href = 'https://wa.me/917609952853?text=' + encodeURIComponent(msg);
      cancelAnimationFrame(raf);
      if (reduce) { shown = sip; paint(sip); return; }
      const from = shown, t0 = performance.now();
      (function step(now) {
        const p = Math.min(1, (now - t0) / 520), e = 1 - Math.pow(1 - p, 3);
        shown = from + (sip - from) * e; paint(shown);
        if (p < 1) raf = requestAnimationFrame(step);
      })(t0);
    }
    [amount, goal, years].forEach(s => s.addEventListener('change', () => { fit(s); update(); }));
    $$('.gp-rates button').forEach(b => b.addEventListener('click', () => {
      rate = +b.dataset.r; $$('.gp-rates button').forEach(x => x.classList.toggle('on', x === b)); update();
    }));
    const init = () => { [amount, goal, years].forEach(fit); update(); };
    init();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => [amount, goal, years].forEach(fit));
    addEventListener('resize', () => [amount, goal, years].forEach(fit));
  })();

  /* ================= 2) Wealth journey ================= */
  (function journey() {
    const sec = $('#journey'); if (!sec) return;
    const svg = $('.jr-chart', sec);
    const NS = 'http://www.w3.org/2000/svg';
    const SIP = 10000, RATE = 12, YEARS = 25;
    const W = 800, H = 340, L = 44, R = 20, T = 18, B = 34;
    const maxV = fv(SIP, RATE, YEARS) * 1.04;
    const X = t => L + (t / YEARS) * (W - L - R);
    const Y = v => T + (1 - v / maxV) * (H - T - B);
    const el = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; };

    // grid + year labels
    const grid = $('.jr-grid', sec);
    [0, 5, 10, 15, 20, 25].forEach(y => {
      el('line', { x1: X(y), x2: X(y), y1: T, y2: H - B }, grid);
      el('text', { x: X(y), y: H - 12, 'text-anchor': 'middle' }, grid).textContent = y === 0 ? 'Start' : y + 'y';
    });

    // curves
    let dv = '', di = '';
    for (let i = 0; i <= YEARS * 4; i++) {
      const t = i / 4, x = X(t).toFixed(1);
      dv += (i ? 'L' : 'M') + x + ' ' + Y(fv(SIP, RATE, t)).toFixed(1);
      di += (i ? 'L' : 'M') + x + ' ' + Y(SIP * 12 * t).toFixed(1);
    }
    const base = ` L${X(YEARS)} ${H - B} L${X(0)} ${H - B} Z`;
    $('.jr-line', sec).setAttribute('d', dv);
    $('.jr-area', sec).setAttribute('d', dv + base);
    $('.jr-inv', sec).setAttribute('d', di);
    $('.jr-inv-area', sec).setAttribute('d', di + base);

    // reveal-by-scroll clip
    const defs = $('defs', svg);
    const cp = el('clipPath', { id: 'jrClip' }, defs);
    const cr = el('rect', { x: 0, y: 0, width: 0, height: H }, cp);
    ['.jr-line', '.jr-area', '.jr-inv', '.jr-inv-area'].forEach(s => $(s, sec).setAttribute('clip-path', 'url(#jrClip)'));

    // milestone marks
    const marks = $('.jr-marks', sec);
    const ms = [5, 10, 15, 20, 25].map(y => {
      const g = el('g', { class: 'jr-mark' }, marks);
      el('circle', { cx: X(y), cy: Y(fv(SIP, RATE, y)), r: 5 }, g);
      const tx = el('text', { x: X(y), y: Y(fv(SIP, RATE, y)) - 13 }, g); tx.textContent = short(fv(SIP, RATE, y));
      return { y, g };
    });

    const dot = $('.jr-dot', sec);
    const ry = $('#jr-y'), ri = $('#jr-inv'), rv = $('#jr-val'), story = $('#jr-story');
    const lines = [
      [0, 'Start small. A habit matters more than the amount.'],
      [0.12, 'The first years feel slow. That is normal.'],
      [0.4, 'In this illustration, the gap between invested and assumed value starts to widen.'],
      [0.7, 'Staying invested through ups and downs is what this illustration depends on.'],
      [0.96, 'After 25 years, steady monthly investing is the part you control.']
    ];
    let cur = -1;
    function set(p) {
      const t = p * YEARS, x = X(t), v = fv(SIP, RATE, t);
      cr.setAttribute('width', x);
      dot.setAttribute('cx', x); dot.setAttribute('cy', Y(v));
      ry.textContent = Math.round(t);
      ri.textContent = short(SIP * 12 * Math.round(t));
      rv.textContent = short(fv(SIP, RATE, Math.round(t)));
      ms.forEach(m => m.g.classList.toggle('on', t >= m.y - 0.01));
      let k = 0; lines.forEach((l, i) => { if (p >= l[0]) k = i; });
      if (k !== cur) {
        cur = k;
        if (reduce) story.textContent = lines[k][1];
        else { story.classList.add('swap'); setTimeout(() => { story.textContent = lines[k][1]; story.classList.remove('swap'); }, 160); }
      }
    }
    if (reduce) { set(1); return; }
    let tick = false;
    function onScroll() {
      tick = false;
      const r = sec.getBoundingClientRect();
      const span = sec.offsetHeight - innerHeight;
      set(Math.max(0, Math.min(1, -r.top / span)));
    }
    addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
    addEventListener('resize', onScroll);
    onScroll();
  })();

  /* ================= 3) Theme switch ================= */
  (function theme() {
    const btn = $('#theme-btn'); if (!btn) return;
    const isDark = () => root.getAttribute('data-theme') === 'dark';
    const sync = () => {
      btn.setAttribute('aria-pressed', isDark());
      btn.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme');
    };
    const apply = dark => {
      if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
      try { localStorage.setItem('psfs-theme', dark ? 'dark' : 'light'); } catch (e) {}
      sync();
    };
    sync();
    btn.addEventListener('click', () => {
      const next = !isDark();
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const end = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
      if (!reduce && document.startViewTransition) {
        const vt = document.startViewTransition(() => apply(next));
        vt.ready.then(() => {
          root.animate(
            { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${end}px at ${cx}px ${cy}px)`] },
            { duration: 750, easing: 'cubic-bezier(.65,0,.25,1)', pseudoElement: '::view-transition-new(root)' }
          );
        }).catch(() => {});
      } else {
        root.classList.add('theme-anim');
        apply(next);
        setTimeout(() => root.classList.remove('theme-anim'), 700);
      }
    });
  })();
})();
