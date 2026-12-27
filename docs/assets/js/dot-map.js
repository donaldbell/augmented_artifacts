// Draws a city from its street furniture: one dot per object, no streets.
// Markup: <section data-dot-map="bollards"> with a canvas, "which" and "where" radios and a caption.
for (const root of document.querySelectorAll('[data-dot-map]')) setUp(root);

function setUp(root) {
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const caption = root.querySelector('.map-caption');
  const css = getComputedStyle(document.documentElement);
  const color = (name) => css.getPropertyValue(name).trim();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let map, view, frame;

  root.classList.add('is-live');

  // The data is only fetched when the map is about to be seen.
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const s = document.createElement('script');
    s.src = root.dataset.src;
    s.onload = () => { map = unpack(window.FIELD_MAPS[root.dataset.dotMap]); view = target(); draw(); };
    s.onerror = () => { caption.textContent = "The map didn't load. Reload the page to try again."; };
    document.head.append(s);
  }, { rootMargin: '600px' }).observe(canvas);

  root.addEventListener('change', (e) => {
    say();
    if (map) e.target.name.endsWith('where') ? travel() : draw();
  });
  new ResizeObserver(() => { if (map) { view = target(); draw(); } }).observe(canvas);
  say();

  function picked(kind) { return root.querySelector(`input[name$="${kind}"]:checked`); }

  function say() {
    caption.textContent = [picked('which').dataset.note, picked('where').dataset.note].filter(Boolean).join(' ');
  }

  function unpack(raw) {
    const groups = {};
    for (const [key, { n, d }] of Object.entries(raw.groups)) {
      const bytes = atob(d), xy = new Uint16Array(n * 2);
      let cell = 0, i = 0;
      for (let k = 0; k < n; k++) {
        let gap = 0, scale = 1, byte;
        do { byte = bytes.charCodeAt(i++); gap += (byte & 127) * scale; scale *= 128; } while (byte > 127);
        cell += gap;
        xy[k * 2] = cell % raw.w; xy[k * 2 + 1] = Math.floor(cell / raw.w);
      }
      groups[key] = xy;
    }
    return { ...raw, groups };
  }

  // A view is a centre and a width, both in grid steps.
  function target() {
    const { at, width } = picked('where').dataset;
    const ratio = canvas.clientWidth / canvas.clientHeight;
    if (!at) return { x: map.w / 2, y: map.h / 2, w: Math.max(map.w, map.h * ratio) };
    const [lon, lat] = at.split(',').map(Number);
    const mLat = 111320, mLon = mLat * Math.cos(map.origin.lat * Math.PI / 180);
    const x = (lon - map.origin.lon) * mLon, y = (lat - map.origin.lat) * mLat;
    return {
      x: ((x + y) * Math.SQRT1_2 - map.u0) / map.grid,
      y: ((x - y) * Math.SQRT1_2 - map.v0) / map.grid,
      w: width / map.grid,
    };
  }

  function travel() {
    cancelAnimationFrame(frame);
    const from = view, to = target();
    if (calm.matches) { view = to; return draw(); }
    const start = performance.now(), ease = (t) => 1 - (1 - t) ** 3;
    const step = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / 700)), k = ease(t);
      const w = from.w * (to.w / from.w) ** k;                   // even-feeling zoom
      const p = from.w === to.w ? k : (from.w - w) / (from.w - to.w);
      view = { x: from.x + (to.x - from.x) * p, y: from.y + (to.y - from.y) * p, w };
      draw();
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  function draw() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.round(canvas.clientWidth * dpr), H = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.clearRect(0, 0, W, H);
    const scale = W / view.w, left = view.x - view.w / 2, top = view.y - H / scale / 2;
    const near = Math.min(1, map.w / view.w / 12);               // 0 = whole city, 1 = street level
    const on = (picked('which').dataset.groups || '').split(' ').filter(Boolean);
    const plot = (key, fill, alpha, size) => {
      const xy = map.groups[key], half = size / 2;
      ctx.fillStyle = fill; ctx.globalAlpha = alpha;
      for (let i = 0; i < xy.length; i += 2) {
        const x = (xy[i] - left) * scale, y = (xy[i + 1] - top) * scale;
        if (x > -size && y > -size && x < W + size && y < H + size) ctx.fillRect(x - half, y - half, size, size);
      }
    };
    const base = (0.9 + near * 1.6) * dpr * (map.total < 10000 ? 2.4 : 1);   // a short list needs bigger dots
    for (const key in map.groups) if (!on.includes(key)) plot(key, on.length ? color('--steel-soft') : color('--ink'), (on.length ? 0.32 : 0.5) + near * 0.35, base);
    for (const key of on) {
      const few = map.groups[key].length;                        // rare models need a bigger dot to be seen at all
      plot(key, color('--brick'), few > 20000 ? 0.5 + near * 0.4 : 0.9, base * (few < 1000 ? 3 : few < 10000 ? 1.7 : 1.1));
    }
    ctx.globalAlpha = 1;
    root.dataset.drawn = `${on.join('+') || 'all'}@${Math.round(view.w)}`;
  }
}
