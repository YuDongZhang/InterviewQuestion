/* ai-lab 共享引擎：渲染 / 相机 / 标签 / 场景切换 / 主循环（定时器驱动，绕开 rAF 节流） */
window.LabCore = function () {
  var stage = document.getElementById('stage');
  var renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);
  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f7fb);
  var camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xdde3ee, 0.95));
  var dl = new THREE.DirectionalLight(0xffffff, 0.65); dl.position.set(6, 12, 8); scene.add(dl);
  var grid = new THREE.GridHelper(60, 60, 0xd3dae6, 0xe4e9f2); grid.position.y = -0.01; scene.add(grid);

  var cam = { r: 16, th: 0.4, ph: 1.1, ty: 2 }, camT = { r: 16, th: 0.4, ph: 1.1, ty: 2 };
  var presets = {}, groups = {}, updates = {}, picks = {}, active = null;
  function applyCam() {
    cam.r += (camT.r - cam.r) * 0.1; cam.th += (camT.th - cam.th) * 0.15;
    cam.ph += (camT.ph - cam.ph) * 0.15; cam.ty += (camT.ty - cam.ty) * 0.1;
    camera.position.set(cam.r * Math.sin(cam.ph) * Math.sin(cam.th), cam.r * Math.cos(cam.ph), cam.r * Math.sin(cam.ph) * Math.cos(cam.th));
    camera.lookAt(0, cam.ty, 0);
  }
  var drag = null;
  renderer.domElement.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, moved: 0 }; });
  window.addEventListener('pointermove', function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    camT.th -= dx * 0.005; camT.ph = Math.max(0.2, Math.min(1.45, camT.ph - dy * 0.005));
  });
  window.addEventListener('pointerup', function (e) { if (drag && drag.moved < 6 && picks[active]) picks[active](e); drag = null; });
  renderer.domElement.addEventListener('wheel', function (e) { e.preventDefault(); camT.r = Math.max(5, Math.min(60, camT.r * (1 + e.deltaY * 0.001))); }, { passive: false });

  function label(text, opt) {
    opt = opt || {};
    var size = opt.size || 44, color = opt.color || '#17203a', pad = 14;
    function draw(t) {
      var cv = document.createElement('canvas'), x = cv.getContext('2d');
      x.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
      var w = Math.ceil(x.measureText(t).width) + pad * 2, h = size + pad * 2;
      cv.width = w; cv.height = h;
      x.font = 'bold ' + size + 'px "Microsoft YaHei",sans-serif';
      if (opt.bg) { x.fillStyle = opt.bg; x.fillRect(0, 0, w, h); }
      x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(t, pad, h / 2);
      var tex = new THREE.CanvasTexture(cv); tex.minFilter = THREE.LinearFilter;
      return { tex: tex, w: w, h: h };
    }
    var d = draw(text);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.tex, transparent: true, depthTest: false }));
    var wh = opt.h || 0.7; sp.scale.set(d.w / d.h * wh, wh, 1);
    sp.userData.setText = function (t) {
      var old = sp.material.map, nd = draw(t);
      sp.material.map = nd.tex; sp.scale.set(nd.w / nd.h * wh, wh, 1);
      if (old) old.dispose();
    };
    return sp;
  }
  function box(w, h, d, color) { return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: color })); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  var PALETTE = [0x2563eb, 0x0d9488, 0xf59e0b, 0xef4444, 0x8b5cf6, 0xec4899, 0x10b981];

  var ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  function hit(e, objs) {
    var r = renderer.domElement.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1; mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(mouse, camera);
    return ray.intersectObjects(objs)[0] || null;
  }

  function add(key, preset, update, pick) {
    groups[key] = new THREE.Group(); groups[key].visible = false; scene.add(groups[key]);
    presets[key] = preset; updates[key] = update; picks[key] = pick;
  }
  function activate(key) {
    active = key;
    document.querySelectorAll('.tab').forEach(function (x) { x.classList.toggle('on', x.dataset.s === key); });
    document.querySelectorAll('.panel').forEach(function (p) { p.classList.toggle('on', p.id === 'p-' + key); });
    document.querySelectorAll('.demo-ctl').forEach(function (c) { c.classList.toggle('on', c.dataset.s === key); });
    Object.keys(groups).forEach(function (k) { groups[k].visible = (k === key); });
    var p = presets[key]; camT = { r: p.r, th: p.th, ph: p.ph, ty: p.ty };
  }
  document.querySelectorAll('.tab').forEach(function (t) { t.addEventListener('click', function () { activate(t.dataset.s); }); });

  function resize() { var w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  window.addEventListener('resize', resize);

  var last = performance.now();
  function step(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    applyCam();
    if (active && updates[active]) updates[active](dt);
    renderer.render(scene, camera);
  }
  resize();
  step(performance.now());
  setInterval(function () { step(performance.now()); }, 33);

  return { add: add, activate: activate, groups: groups, label: label, box: box, lerp: lerp, PALETTE: PALETTE, hit: hit, scene: scene, camera: camera, renderer: renderer, stage: stage, resize: resize, getActive: function () { return active; } };
};