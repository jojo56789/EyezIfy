// Animated background behind the app: drifting glow orbs, aurora bands or floating dust.
// Drawn small on a canvas and blurred by CSS, so it costs little. Colors follow the theme
// (--a1/--a2, which also follow the cover when that setting is on).

// Smooth wandering position (0..1) for orb number `seed` at time t; stays away from the edges.
export function orbAt(seed, t) {
  return {
    x: 0.5 + 0.36 * Math.sin(t * 0.13 * (1 + seed * 0.11) + seed * 2.1) * Math.cos(t * 0.05 + seed),
    y: 0.5 + 0.34 * Math.cos(t * 0.11 * (1 + seed * 0.07) + seed * 1.3),
  };
}

export function createAmbient(canvas) {
  const ctx = canvas.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let opts = { mode: 'off', intensity: 0.5, speed: 0.4 };
  let colors = ['#ffae42', '#ff5a36', '#ffae42'];
  let target = 0; // music pulse, 0..~1.5
  let level = 0;
  let t = Math.random() * 100;
  let last = 0;
  let raf = 0;
  let colorsAt = 0;

  const orbs = Array.from({ length: 6 }, (_, i) => ({ seed: i * 1.7 + 0.3, r: 0.22 + (i % 3) * 0.07, c: i % 3 }));
  const dust = Array.from({ length: 80 }, () => ({
    x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 1.6, v: 0.3 + Math.random(), p: Math.random() * 6.28, c: Math.floor(Math.random() * 3),
  }));

  function resize() {
    const scale = opts.mode === 'dust' ? 0.6 : 0.3; // orbs/aurora are blurred anyway: draw small
    canvas.width = Math.max(1, Math.floor(innerWidth * scale));
    canvas.height = Math.max(1, Math.floor(innerHeight * scale));
    canvas.style.filter = opts.mode === 'dust' ? 'blur(0.6px)' : 'blur(40px) saturate(1.2)';
    canvas.style.zIndex = opts.mode === 'dust' ? '50' : ''; // dust floats over the panels; glows stay behind
  }

  function readColors(now) {
    if (now - colorsAt < 500) return;
    colorsAt = now;
    const cs = getComputedStyle(document.documentElement);
    const a1 = cs.getPropertyValue('--a1').trim() || colors[0];
    const a2 = cs.getPropertyValue('--a2').trim() || colors[1];
    colors = [a1, a2, a1]; // only the theme's two colors, so nothing off-theme shows up
  }

  function draw(dt, now) {
    readColors(now);
    level += (target - level) * 0.15;
    const boost = 1 + Math.min(level, 1.5) * 0.5;
    t += (dt / 1000) * (0.1 + opts.speed * 1.4);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';

    if (opts.mode === 'orbs') {
      for (const o of orbs) {
        const { x, y } = orbAt(o.seed, t);
        const r = Math.max(w, h) * o.r * (0.92 + 0.08 * Math.sin(t * 0.6 + o.seed)) * Math.sqrt(boost);
        const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r);
        g.addColorStop(0, colors[o.c]);
        g.addColorStop(1, 'transparent');
        ctx.globalAlpha = Math.min(1, opts.intensity * 0.45 * boost);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    } else if (opts.mode === 'aurora') {
      ctx.lineCap = 'round';
      for (let b = 0; b < 3; b++) {
        ctx.globalAlpha = Math.min(1, opts.intensity * 0.5 * boost);
        ctx.strokeStyle = colors[b];
        ctx.lineWidth = h * (0.1 + 0.03 * Math.sin(t * 0.4 + b)) * boost;
        ctx.beginPath();
        for (let x = -10; x <= w + 10; x += 6) {
          const k = x / w;
          const y = h * (0.28 + b * 0.17) + Math.sin(k * 3.2 + t * 0.45 + b * 1.7) * h * 0.09 + Math.sin(k * 7 - t * 0.3 + b) * h * 0.03;
          x === -10 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (opts.mode === 'dust') {
      for (const d of dust) {
        d.y -= (dt / 1000) * d.v * 0.012 * (0.3 + opts.speed * 2);
        d.x += Math.sin(t * 0.5 + d.p) * 0.0002;
        if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
        ctx.globalAlpha = Math.min(1, opts.intensity * (0.35 + 0.35 * Math.sin(t * 1.5 + d.p)) * boost);
        ctx.fillStyle = colors[d.c];
        ctx.beginPath();
        ctx.arc(d.x * w, d.y * h, d.s * (canvas.width / innerWidth) * 2 * Math.sqrt(boost), 0, 6.283);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 33) return; // ~30 fps is plenty for slow motion
    const dt = Math.min(100, now - last);
    last = now;
    draw(dt, now);
  }

  function restart() {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas.hidden = opts.mode === 'off';
    if (canvas.hidden) return;
    resize();
    if (reduce.matches) draw(0, performance.now()); // one still frame, no motion
    else raf = requestAnimationFrame(frame);
  }

  addEventListener('resize', () => { if (!canvas.hidden) resize(); });
  reduce.addEventListener('change', restart);

  return {
    set(next) {
      const modeChanged = next.mode !== opts.mode;
      opts = { ...opts, ...next };
      if (modeChanged) restart();
    },
    // v = loudness relative to the song's recent average (1 = normal)
    pulse(v) { target = Math.max(0, Math.min(1.5, (v - 1) * 1.2)); },
    quiet() { target = 0; },
  };
}
