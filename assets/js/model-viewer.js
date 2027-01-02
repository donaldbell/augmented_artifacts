// A specimen in 3D, to turn around and measure. Markup: <section data-model="…/model.js"> with a .stage holding a still picture.
// The picture stays until the 3D is ready, and for good if it can't run. three.js is only fetched when the section is about to be seen.
for (const root of document.querySelectorAll('[data-model]')) {
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    start(root).catch((e) => { console.warn(e); root.querySelector('.model-say').textContent = "The 3D view didn't start, so this is a still picture of it."; });
  }, { rootMargin: '500px' }).observe(root);
}

async function start(root) {
  const [THREE, { OrbitControls }, { default: build }] = await Promise.all([import('three'), import('./vendor/OrbitControls.js'), import(new URL(root.dataset.model, document.baseURI))]);
  const stage = root.querySelector('.stage'), still = stage.querySelector('img'), say = root.querySelector('.model-say'), V = (a) => new THREE.Vector3(...a);
  const css = getComputedStyle(document.documentElement), color = (name) => new THREE.Color(css.getPropertyValue(name).trim()), INK = color('--ink');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const canvas = renderer.domElement; canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', `${still.alt}. Arrow keys turn it.`);

  // ---------- the scene ----------
  const scene = new THREE.Scene(); scene.background = color('--paper-deep');
  const camera = new THREE.PerspectiveCamera(30, 1, 20, 30000);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9a58c', 2.1));
  const sun = new THREE.DirectionalLight('#fff', 2.5); sun.position.set(-700, 1700, 1500); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 1.5;
  Object.assign(sun.shadow.camera, { left: -1800, right: 1800, top: 1500, bottom: -1300, near: 100, far: 6000 }); scene.add(sun, sun.target);

  const on = { value: 0 }, picture = { value: null }; let model;
  // With "Photo" on, the front photo is thrown onto the model from where the camera stood.
  function mat(c, roughness = 0.62) {
    const m = new THREE.MeshStandardMaterial({ color: c, roughness, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      const { eye = [0, 0, 1], plane = 0, box = [0, 0, 1, 1] } = model?.photo || {};
      Object.assign(s.uniforms, { ph: picture, on, eye: { value: V(eye) }, plane: { value: plane }, box: { value: new THREE.Vector4(...box) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; varying vec3 wn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwp = (modelMatrix * vec4(position, 1.)).xyz; wn = mat3(modelMatrix) * normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; varying vec3 wn; uniform sampler2D ph; uniform float on; uniform vec3 eye; uniform float plane; uniform vec4 box;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        if (on > .5) {
          vec3 p = eye + (wp - eye) * (plane - eye.z) / (wp.z - eye.z); vec2 u = (p.xy - box.xy) / box.zw;
          if (dot(normalize(wn), normalize(eye - wp)) > .05 && all(greaterThan(u, vec2(0.))) && all(lessThan(u, vec2(1.)))) diffuseColor.rgb = texture2D(ph, u).rgb;
        }`);
    };
    return m;
  }
  model = build(THREE, mat); const { object, floor, sizes, pair, photo } = model; scene.add(object);
  let twin = null; if (pair) { twin = object.clone(); twin.position.set(...pair.step); twin.visible = false; scene.add(twin); }

  const ground = new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), shade = new THREE.Mesh(ground, new THREE.ShadowMaterial({ opacity: 0.22, depthWrite: false })); shade.position.y = floor; shade.receiveShadow = true; scene.add(shade);
  // A 100 mm floor grid that fades out
  const grid = new THREE.Mesh(ground, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ink: { value: INK }, mid: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 p; void main() { p = (modelMatrix * vec4(position, 1.)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 p; uniform vec3 ink; uniform vec2 mid; void main() { vec2 q = p / 100., g = abs(fract(q - .5) - .5) / fwidth(q); float l = 1. - min(min(g.x, g.y), 1.); gl_FragColor = vec4(ink, l * .17 * (1. - smoothstep(500., 1900., length(p - mid)))); }' }));
  grid.position.y = floor - 1; grid.renderOrder = -1; scene.add(grid);   // always under the shadow, and never hidden by it

  // ---------- size lines ----------
  const tags = make('div', { className: 'tags', ariaHidden: 'true' }), line = new THREE.LineBasicMaterial({ color: INK }), over = new THREE.LineBasicMaterial({ color: INK, depthTest: false });
  function sizeLine([a, b, off, text, level], picked) {
    const g = new THREE.Group(), from = V(a), to = V(b), o = V(off); if (level) from.y = to.y = 880;
    const A = from.clone().add(o), B = to.clone().add(o), along = B.clone().sub(A).normalize(), tick = Math.abs(along.y) > 0.9 ? V([1, 0, 0]) : V([0, 1, 0]), pts = [from, A, to, B, A, B];
    for (const e of [A, B]) pts.push(e.clone().addScaledVector(tick, 9).addScaledVector(along, 9), e.clone().addScaledVector(tick, -9).addScaledVector(along, -9));
    const l = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), picked ? over : line); l.renderOrder = picked ? 9 : 0; g.add(l);
    const tag = make('span', { textContent: text, className: picked ? 'picked' : '' }); tags.append(tag); g.userData = { tag, mid: A.lerp(B, 0.5) }; scene.add(g); return g;
  }
  const sets = Object.fromEntries(Object.entries(sizes).map(([name, list]) => [name, list.map((x) => sizeLine(x))])); let showing = null, marks = [], points = [];

  // ---------- drawing, only when something has changed ----------
  const controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.minDistance = 150; controls.maxDistance = 9000; controls.enableZoom = false;
  canvas.style.touchAction = 'pan-y';   // a finger moving up or down still scrolls the page
  // The wheel scrolls the page too, until somebody takes hold of the model.
  stage.addEventListener('pointerdown', () => { controls.enableZoom = true; fly = null; }, true);
  stage.addEventListener('pointerleave', () => { controls.enableZoom = false; });
  let fly = null, queued = false, last = 0; const spot = new THREE.Vector3();
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  function draw(now) {
    queued = false; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (fly) { fly.t = Math.min(1, fly.t + dt / 0.7); const e = 1 - (1 - fly.t) ** 3; camera.position.lerpVectors(fly.from, fly.to, e); controls.target.lerpVectors(fly.look, fly.at, e); if (fly.t === 1) fly = null; else redraw(); }
    controls.update();   // asks for another frame itself, through "change", while it's still gliding
    renderer.render(scene, camera);
    const w = stage.clientWidth, h = stage.clientHeight;
    for (const { tag, mid } of [...(sets[showing] || []), ...marks].map((g) => g.userData)) if (tag) { spot.copy(mid).project(camera); tag.style.transform = `translate(${((spot.x + 1) / 2) * w}px, ${((1 - spot.y) / 2) * h}px) translate(-50%, -50%)`; tag.style.visibility = spot.z > 1 ? 'hidden' : ''; }
  }
  controls.addEventListener('change', redraw);

  // ---------- views ----------
  const views = { Angle: model.angle, Front: [0, 0, 1], End: [1, 0.02, 0.001], Top: [0, 1, 0.001], Back: [0.5, 0.3, -1] };
  // Far enough back that the object and its size lines all fit, whatever the shape of the stage
  function corners() {
    const all = [], p = new THREE.Vector3(), take = (o) => o.traverse((m) => { const a = m.geometry?.attributes.position; if (a) for (let i = 0; i < a.count; i++) all.push(p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); });
    scene.updateMatrixWorld(true); take(object); if (twin?.visible) take(twin); for (const g of sets[showing] || []) take(g); return all;
  }
  function view(name, jump) {
    const all = corners(), at = new THREE.Box3().setFromPoints(all).getCenter(new THREE.Vector3()), out = V(views[name]).normalize(), right = V([0, 1, 0]).cross(out).normalize(), up = out.clone().cross(right), ty = Math.tan((camera.fov * Math.PI) / 360), tx = ty * camera.aspect; let far = 0;
    for (const p of all) { p.sub(at); far = Math.max(far, p.dot(out) + Math.max(Math.abs(p.dot(right)) / tx, Math.abs(p.dot(up)) / ty) * 1.12); }
    const to = at.clone().addScaledVector(out, far); grid.material.uniforms.mid.value.set(at.x, at.z);
    if (jump || calm.matches) { fly = null; camera.position.copy(to); controls.target.copy(at); controls.update(); } else fly = { from: camera.position.clone(), look: controls.target.clone(), to, at, t: 0 };
    last = performance.now(); redraw();
  }
  function show(name) { showing = name; for (const [k, list] of Object.entries(sets)) for (const g of list) { g.visible = k === name; g.userData.tag.hidden = k !== name; } redraw(); }
  function turn(x, y, zoom = 1) {
    fly = null; const s = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)); s.theta += x; s.phi = Math.max(0.05, Math.min(Math.PI - 0.05, s.phi + y)); s.radius = Math.max(controls.minDistance, Math.min(controls.maxDistance, s.radius * zoom));
    camera.position.setFromSpherical(s).add(controls.target); redraw();
  }
  canvas.addEventListener('keydown', (e) => { const by = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.12], ArrowDown: [0, 0.12] }[e.key]; if (by && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); turn(...by); } });

  // ---------- measuring between two points ----------
  const ray = new THREE.Raycaster(); let measuring = false, held = null;
  const wipe = () => { for (const g of marks) { g.userData.tag?.remove(); g.removeFromParent(); } marks = []; points = []; redraw(); };
  canvas.addEventListener('pointerdown', (e) => { held = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!measuring || !held || Math.hypot(e.clientX - held[0], e.clientY - held[1]) > 5) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObjects(twin?.visible ? [object, twin] : [object], true)[0]; if (!hit) return; if (points.length === 2) wipe();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 12), new THREE.MeshBasicMaterial({ color: INK, depthTest: false })); dot.position.copy(hit.point); dot.renderOrder = 9; scene.add(dot); marks.push(dot); points.push(hit.point.clone());
    if (points.length < 2) say.textContent = 'Now the second point.';
    else { const [a, b] = points, d = b.clone().sub(a), mm = (v) => Math.abs(v).toFixed(0); marks.push(sizeLine([a.toArray(), b.toArray(), [0, 0, 0], `${mm(d.length())} mm`], true)); say.textContent = `${mm(d.length())} mm apart: ${mm(d.x)} along, ${mm(d.y)} up, ${mm(d.z)} deep.`; }
    redraw();
  });

  // ---------- buttons ----------
  function make(tag, props) { return Object.assign(document.createElement(tag), props); }
  const button = (text, click, pressed) => { const b = make('button', { type: 'button', textContent: text }); if (pressed !== undefined) b.setAttribute('aria-pressed', pressed); b.addEventListener('click', () => click(b)); return b; };
  const flip = (b) => { const now = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', now); return now; };
  const set = (title, ...buttons) => { const f = make('fieldset', {}); f.append(make('legend', { textContent: title }), ...buttons); return f; };
  const near = button('+', () => turn(0, 0, 0.8)), away = button('−', () => turn(0, 0, 1.25)); near.ariaLabel = 'Closer'; away.ariaLabel = 'Farther away';
  const names = [...Object.keys(sizes), null], sizeButtons = names.map((name, i) => button(name || 'Off', () => { show(name); sizeButtons.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); }, i === 0));
  const extras = [button('Measure', (b) => { measuring = flip(b); stage.classList.toggle('measuring', measuring); wipe(); say.textContent = measuring ? 'Pick two points on the model.' : ''; }, false)];
  if (photo) extras.push(button('Photo', async (b) => {
    const want = flip(b); if (want && !picture.value) { say.textContent = 'Loading the photo…'; try { const t = await new THREE.TextureLoader().loadAsync(photo.src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; picture.value = t; say.textContent = ''; } catch { say.textContent = "The photo didn't load."; flip(b); return; } }
    on.value = b.getAttribute('aria-pressed') === 'true' ? 1 : 0; on.value ? view('Front') : redraw();
  }, false));
  if (pair) extras.push(button(pair.label, (b) => { twin.visible = flip(b); renderer.shadowMap.needsUpdate = true; view('Angle'); }, false));
  const bar = make('div', { className: 'model-bar' }); bar.append(set('View', ...Object.keys(views).map((k) => button(k, () => view(k))), near, away), set('Sizes', ...sizeButtons), set('Inspect', ...extras));

  // ---------- go ----------
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); redraw(); };
  stage.append(canvas, tags); show(names[0]); fit(); renderer.shadowMap.needsUpdate = true; view('Angle', true);
  new ResizeObserver(fit).observe(stage);
  requestAnimationFrame(() => requestAnimationFrame(() => { still.hidden = true; root.classList.add('is-live'); stage.after(bar); }));
}
