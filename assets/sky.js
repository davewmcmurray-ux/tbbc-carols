/* Animated crayon night sky, drawn behind the song words.
   Same ideas as the night-sky slide video: drifting blue tints, thick crayon
   bands, dark scratches, pale lines, twinkling crayon stars and the odd
   shooting star. Everything repeats every 10 seconds. */
(function () {
  const canvas = document.getElementById('sky');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const LOOP = 10;            // seconds
  const BOIL_RATE = 6.6;      // wobble frames per second (stop-motion feel)
  let W = 0, H = 0, dpr = 1, scene = null, lastKey = '', mode = 'dark', active = true;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // A gently curved stroke rising to the right, in pixels.
  function stroke(r, x0, y0, ang, len, bend, n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const x = x0 + Math.cos(ang) * len * t;
      const y = y0 - Math.sin(ang) * len * t + Math.sin(t * Math.PI) * bend;
      pts.push([x, y]);
    }
    return pts;
  }

  function build() {
    const r = rng(20261224);
    const area = W * H, m = Math.min(W, H);
    const count = (k, lo, hi) => Math.max(lo, Math.min(hi, Math.round(area / k)));
    const deg = (a) => a * Math.PI / 180;
    const sweep = (n, lenLo, lenHi, bendAmt, curvedEvery) => Array.from({ length: n }, (_, i) =>
      stroke(r, r() * W * 1.1 - W * 0.15, r() * H * 1.1, deg(24 + r() * 14),
        (lenLo + r() * (lenHi - lenLo)) * Math.max(W, H),
        (i % curvedEvery ? (r() < 0.5 ? -1 : 1) * bendAmt * m * (0.6 + r() * 0.6) : (r() - 0.5) * 0.03 * m), 9));
    const stars = [];
    const nStars = count(8500, 22, 70);
    let guard = 0;
    while (stars.length < nStars && guard++ < 2000) {
      const x = r() * W, y = r() * H;
      if (stars.some((s) => (s.x - x) ** 2 + (s.y - y) ** 2 < (m * 0.07) ** 2)) continue;
      const sz = [4, 4, 5, 5, 6, 7, 8, 11, 13][Math.floor(r() * 9)];
      stars.push({ x, y, s: sz, k: 1 + (stars.length % 3), o: r() * 6.28, rot: r() * Math.PI, arms: sz > 9 ? 4 : (stars.length % 2 ? 2 : 3) });
    }
    const shoot = [0.6, 3.9, 7.0].map((t0, i) => {
      const len = Math.max(W, H) * (0.22 + r() * 0.08);
      const x0 = W * (0.05 + r() * 0.5), y0 = H * (0.05 + r() * 0.55);
      const ang = deg(-(20 + r() * 12));
      return { t0, col: ['#F7E6A8', '#CFE2FF', '#F6C6A4'][i], pts: stroke(r, x0, y0, ang, len, len * 0.04, 6) };
    });
    return {
      thick: sweep(count(45000, 6, 16), 0.3, 0.6, 0.12, 3),
      dark: sweep(count(40000, 8, 22), 0.25, 0.5, 0.05, 2),
      lines: sweep(count(26000, 10, 30), 0.18, 0.45, 0.1, 2),
      stars, shoot,
      blobs: [[0.18, 0.2, 0.7, 0, 0], [0.85, 0.35, 0.65, 1, 2.1], [0.5, 0.85, 0.8, 2, 4.2], [0.1, 0.7, 0.55, 1, 1.3]],
    };
  }

  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = Math.round(Math.max(window.innerHeight, document.documentElement.clientHeight) * 1.15);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    scene = build(); lastKey = '';
  }

  function rgba(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  function crayon(pts, col, alpha, width, rough, passes, seed) {
    let total = 0;
    for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    for (let k = 0; k < passes; k++) {
      const r = rng(seed * 7919 + k * 131);
      const ox = (r() - 0.5) * rough * 2, oy = (r() - 0.5) * rough * 2;
      ctx.beginPath();
      ctx.moveTo(pts[0][0] + ox, pts[0][1] + oy);
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
        const segs = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 14));
        for (let s = 1; s <= segs; s++) {
          const u = s / segs;
          ctx.lineTo(x0 + (x1 - x0) * u + ox + (r() - 0.5) * rough, y0 + (y1 - y0) * u + oy + (r() - 0.5) * rough);
        }
      }
      ctx.strokeStyle = rgba(col, (0.3 + r() * 0.35) * alpha);
      ctx.lineWidth = width * (0.5 + r() * 0.7);
      ctx.stroke();
    }
  }

  function shootingStar(st, t, boil) {
    const head = Math.min(1, Math.max(0, (t - st.t0) / 0.7));
    const tailT = Math.min(1, Math.max(0, (t - st.t0 - 0.35) / 1.55));
    const ease = (x) => 1 - Math.pow(1 - x, 2.2);
    const inout = (x) => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    const hd = ease(head), tl = Math.min(hd, inout(tailT));
    if (hd - tl < 0.002) return;
    const pts = st.pts, cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1];
    const at = (s) => { let i = 1; while (i < cum.length - 1 && cum[i] < s) i++; const u = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u]; };
    const s0 = tl * total, s1 = hd * total, steps = Math.max(2, Math.ceil((s1 - s0) / 9));
    ctx.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      const r = rng(boil * 104729 + k * 131 + 7);
      let prev = at(s0);
      for (let i = 1; i <= steps; i++) {
        const u = i / steps, p = at(s0 + (s1 - s0) * u);
        const q = [p[0] + (r() - 0.5) * 2, p[1] + (r() - 0.5) * 2];
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]);
        ctx.strokeStyle = rgba(st.col, (0.35 + r() * 0.4) * (0.08 + 0.92 * u * u));
        ctx.lineWidth = 4 * (0.35 + 0.75 * u) * (0.7 + r() * 0.5);
        ctx.stroke(); prev = q;
      }
    }
  }

  function draw(t) {
    const boil = Math.floor(t * BOIL_RATE);
    const ph = (t / LOOP) * Math.PI * 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const light = mode === 'light';
    if (!light) {
      const cols = ['#2C86A8', '#4A4FC0', '#2F72D0'];
      for (const [x, y, rad, ci, o] of scene.blobs) {
        const cx = (x + 0.08 * Math.cos(ph + o)) * W, cy = (y + 0.06 * Math.sin(ph + o * 1.7)) * H, rr = rad * Math.max(W, H);
        const a = 0.16 * (0.7 + 0.3 * Math.sin(ph + o * 2));
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
        g.addColorStop(0, rgba(cols[ci], a)); g.addColorStop(0.5, rgba(cols[ci], a * 0.5)); g.addColorStop(1, rgba(cols[ci], 0));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      }
    }
    scene.thick.forEach((p, i) => crayon(p, light ? '#9DB4DC' : '#3A5EA8', light ? 0.14 : 0.4, 3, 5, 9, i + 1 + boil * 977));
    if (!light) scene.dark.forEach((p, i) => crayon(p, '#050E22', 0.6, 7, 6, 2, i + 101 + boil * 977));
    scene.lines.forEach((p, i) => crayon(p, light ? '#7F9BCF' : '#B4C8E8', light ? 0.2 : 0.4, 2.5, 4, 2, i + 301 + boil * 977));
    // crayon stars
    scene.stars.forEach((s, idx) => {
      const r = rng(idx * 977 + boil * 104729 + 3);
      const bright = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ph * s.k + s.o));
      const col = light ? '#E2B33C' : '#FFF2C4';
      const a0 = light ? 0.6 : 0.62;
      for (let a = 0; a < s.arms; a++) {
        const ang = s.rot + (a / s.arms) * Math.PI;
        for (let p = 0; p < 2; p++) {
          const len = s.s * (0.8 + r() * 0.4);
          ctx.beginPath();
          ctx.moveTo(s.x - Math.cos(ang) * len + (r() - 0.5) * 2.5, s.y - Math.sin(ang) * len + (r() - 0.5) * 2.5);
          ctx.quadraticCurveTo(s.x + (r() - 0.5) * 2.5, s.y + (r() - 0.5) * 2.5, s.x + Math.cos(ang) * len + (r() - 0.5) * 2.5, s.y + Math.sin(ang) * len + (r() - 0.5) * 2.5);
          ctx.strokeStyle = rgba(col, (0.3 + r() * 0.35) * a0 * bright);
          ctx.lineWidth = Math.max(1.2, s.s * 0.22) * (0.7 + r() * 0.5);
          ctx.stroke();
        }
      }
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(1.2, s.s * 0.18), 0, 6.283);
      ctx.fillStyle = rgba(col, 0.5 * a0 * bright); ctx.fill();
    });
    if (!light) scene.shoot.forEach((st) => shootingStar(st, t, boil));
  }

  function shootingActive(t) {
    return mode !== 'light' && scene.shoot.some((s) => t >= s.t0 && t <= s.t0 + 2);
  }

  function frame(now) {
    if (!document.hidden && active) {
      const t = reduce.matches ? 2.5 : (now / 1000) % LOOP;
      const key = mode + ':' + (shootingActive(t) ? t.toFixed(2) : Math.floor(t * BOIL_RATE));
      if (key !== lastKey) { lastKey = key; draw(t); }
    }
    requestAnimationFrame(frame);
  }

  window.carolSky = { setMode(m) { mode = m; lastKey = ''; }, setActive(a) { if (a !== active) { active = a; lastKey = ''; } } };
  mode = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  resize();
  // Phones resize the viewport as the address bar hides; only rebuild when the width
  // changes or the height grows a lot, so the stars don't jump while scrolling.
  let rt, lastW = W, lastH = H;
  window.addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      const w = window.innerWidth, h = window.innerHeight;
      if (w !== lastW || h > lastH + 120) { resize(); lastW = W; lastH = H; }
    }, 150);
  });
  requestAnimationFrame(frame);
})();
