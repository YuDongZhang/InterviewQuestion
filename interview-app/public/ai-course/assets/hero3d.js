/* AI 应用工程 · 章节首屏 3D 场景（three.js）
   每章一个场景，只表达这一章的主线，不做装饰；文字一律交给下面的 HTML 图例，3D 里不放字。
   懒加载：画布进入视口才加载 three；不可见、标签页隐藏、用户暂停时全部停帧。
   不支持 WebGL 时整块退化成静态渐变，正文不受影响。 */
(function () {
  'use strict';

  var hero = document.querySelector('[data-hero]');
  if (!hero) return;

  var canvas = hero.querySelector('canvas');
  var steps = hero.querySelectorAll('.hero-step');
  var toggle = hero.querySelector('.hero-toggle');
  var kind = hero.getAttribute('data-hero');
  var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function hex(str) {
    str = String(str || '').trim();
    var m = str.match(/rgba?\(([^)]+)\)/);
    if (m) {
      var p = m[1].split(',').map(function (v) { return parseFloat(v); });
      return ((p[0] | 0) << 16) | ((p[1] | 0) << 8) | (p[2] | 0);
    }
    var s = str.replace('#', '');
    if (s.length === 3) s = s.split('').map(function (c) { return c + c; }).join('');
    var n = parseInt(s, 16);
    return isNaN(n) ? 0x0ea5e9 : n;
  }

  function palette() {
    var cs = getComputedStyle(document.documentElement);
    function pick(name, fallback) {
      var v = cs.getPropertyValue(name);
      return hex(v && v.trim() ? v : fallback);
    }
    return {
      accent: pick('--accent-color', '#0ea5e9'),
      faint: pick('--text-faint', '#94a3b8'),
      muted: pick('--text-secondary', '#64748b'),
      border: pick('--border-color', '#e2e8f0'),
      success: pick('--success-color', '#22c55e'),
      warn: pick('--warn-color', '#f59e0b'),
      danger: pick('--danger-color', '#ef4444')
    };
  }

  function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  function angDiff(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function base(THREE, cam, fov) {
    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(fov || 30, 2, 0.1, 100);
    camera.position.set(cam[0], cam[1], cam[2]);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xe0f2fe, 1.2));
    var sun = new THREE.DirectionalLight(0xffffff, 1.1);
    sun.position.set(4, 6, 8);
    scene.add(sun);
    return { scene: scene, camera: camera };
  }

  function solid(THREE, extra) {
    var o = { color: 0xffffff, roughness: 0.45, metalness: 0.05 };
    for (var k in extra) o[k] = extra[k];
    return new THREE.MeshStandardMaterial(o);
  }

  /* 第 1 章：一次请求的七个交接点 —— 光点沿链路走，走到的节点亮起 */
  function pipeline(THREE, pal) {
    var b = base(THREE, [0, 0.9, 9.6], 30);
    var group = new THREE.Group();
    b.scene.add(group);

    var N = 7, pts = [];
    for (var i = 0; i < N; i++) {
      var u = i / (N - 1);
      pts.push(new THREE.Vector3((u - 0.5) * 11.4, Math.sin(u * Math.PI * 2) * 1.15, Math.cos(u * Math.PI * 2) * 1.1));
    }
    var curve = new THREE.CatmullRomCurve3(pts);
    group.add(new THREE.Mesh(
      new THREE.TubeGeometry(curve, 140, 0.055, 8),
      new THREE.MeshBasicMaterial({ color: pal.faint })
    ));

    var nodes = pts.map(function (p) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.78, 0.78), solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 }));
      m.position.copy(p);
      m.rotation.set(0.5, 0.7, 0.2);
      group.add(m);
      return m;
    });

    var dot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), new THREE.MeshBasicMaterial({ color: pal.accent }));
    dot.add(new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshBasicMaterial({ color: pal.accent, transparent: true, opacity: 0.2 })));
    group.add(dot);

    var DUR = 9;
    return {
      scene: b.scene, camera: b.camera, count: N, fitW: 12.8, fitH: 5.15,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var f = u * (N - 1);
        var i = Math.min(N - 2, Math.floor(f));
        var k = f - i;
        // 光点浮在链路外侧，贴着方块走时不会被方块挡住
        dot.position.lerpVectors(pts[i], pts[i + 1], ease(k));
        dot.position.y += 0.62;
        dot.position.z += 0.55;
        var active = k < 0.5 ? i : i + 1;
        nodes.forEach(function (n, j) {
          var on = j === active;
          n.material.color.setHex(on ? pal.accent : pal.border);
          n.material.emissiveIntensity = on ? 0.45 : 0;
          n.scale.setScalar(on ? 1.2 : 1);
        });
        group.rotation.y = Math.sin(t * 0.22) * 0.28;
        return active;
      }
    };
  }

  /* 第 2 章：预填充一次读完，解码一个一个吐 —— 方阵先整体点亮，再逐个变亮 */
  function tokens(THREE, pal) {
    var b = base(THREE, [0, 0.35, 8.9], 30);
    var COLS = 13, ROWS = 4, GAP = 0.82, N = COLS * ROWS;
    var mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), solid(THREE), N);
    b.scene.add(mesh);

    var dummy = new THREE.Object3D();
    var cIdle = new THREE.Color(pal.border);
    var cWarm = new THREE.Color(pal.accent).lerp(new THREE.Color(0xffffff), 0.32);
    var cHot = new THREE.Color(pal.accent);
    var cDone = new THREE.Color(pal.success);

    function place(i, s, dy) {
      var c = i % COLS, r = Math.floor(i / COLS);
      dummy.position.set((c - (COLS - 1) / 2) * GAP, ((ROWS - 1) / 2 - r) * GAP + (dy || 0), 0);
      dummy.scale.setScalar(s);
      dummy.rotation.set(0.35, 0.5, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    var DUR = 9;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 11.4, fitH: 4.77,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var lit, mode;
        if (u < 0.22) { mode = 0; lit = Math.floor(ease(u / 0.22) * N); }
        else if (u < 0.85) { mode = 1; lit = Math.min(N, Math.floor((u - 0.22) / 0.63 * N) + 1); }
        else { mode = 2; lit = N; }

        for (var i = 0; i < N; i++) {
          var s = 1, col = cIdle, dy = 0;
          if (mode === 0) {
            if (i < lit) col = cWarm;
          } else if (mode === 1) {
            if (i < lit - 1) col = cWarm;
            else if (i === lit - 1) { col = cHot; s = 1.26; dy = 0.14; }
          } else {
            col = cDone;
            s = 1 + Math.sin((u - 0.85) / 0.15 * Math.PI) * 0.12;
          }
          place(i, s, dy);
          mesh.setColorAt(i, col);
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        b.scene.rotation.y = Math.sin(t * 0.2) * 0.2;
        return mode;
      }
    };
  }

  /* 第 3 章：窗口是预算 —— 方块往框里堆，堆满后最底下一层先被挤出去 */
  function windowScene(THREE, pal) {
    var b = base(THREE, [0, 0.75, 7.9], 30);
    var group = new THREE.Group();
    b.scene.add(group);

    var COLS = 4, ROWS = 3, BW = 1.15, BH = 0.62, GX = 0.22, GY = 0.2;
    var W = COLS * BW + (COLS - 1) * GX + 0.5;
    var H = ROWS * BH + (ROWS - 1) * GY + 0.5;
    var frameMat = new THREE.LineBasicMaterial({ color: pal.muted });
    var frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, 1.3)), frameMat);
    group.add(frame);

    var geo = new THREE.BoxGeometry(BW, BH, 0.9);
    var cBlock = new THREE.Color(pal.accent).lerp(new THREE.Color(0xffffff), 0.58);
    var cols = [];
    for (var c = 0; c < COLS; c++) cols.push([]);
    var dying = [];
    var state = 0, timer = 0;
    var TICK = 0.5;

    function slotY(row) { return row * (BH + GY) - (H - 0.5) / 2 + BH / 2; }
    function slotX(col) { return (col - (COLS - 1) / 2) * (BW + GX); }

    function spawn() {
      var c = 0;
      for (var i = 1; i < COLS; i++) if (cols[i].length < cols[c].length) c = i;
      if (cols[c].length >= ROWS) return false;
      var m = new THREE.Mesh(geo, solid(THREE, { color: cBlock, transparent: true, opacity: 1, emissive: pal.accent, emissiveIntensity: 0.75 }));
      var y = slotY(cols[c].length);
      m.position.set(slotX(c), y + 4.4, 0);
      m.userData = { y: y, evict: 0 };
      group.add(m);
      cols[c].push(m);
      return true;
    }

    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 6.8, fitH: 4.23,
      step: function (t, dt) {
        timer += dt;
        if (state === 0) {
          if (timer >= TICK) {
            timer = 0;
            if (!spawn()) { state = 1; timer = 0; }
          }
        } else if (state === 1) {
          if (timer >= 0.8) {
            state = 2;
            timer = 0;
            cols.forEach(function (col) {
              dying.push(col.shift());
              col.forEach(function (m, i) { m.userData.y = slotY(i); });
            });
          }
        } else if (timer >= 1.15) {
          state = 0;
          timer = 0;
        }

        cols.forEach(function (col) {
          col.forEach(function (m) {
            m.position.y += (m.userData.y - m.position.y) * Math.min(1, dt * 9);
            m.material.emissiveIntensity = Math.max(0, m.material.emissiveIntensity - dt * 0.9);
          });
        });
        for (var i = dying.length - 1; i >= 0; i--) {
          var d = dying[i];
          d.userData.evict += dt;
          var k = d.userData.evict / 0.9;
          d.position.y -= dt * 2.3;
          d.material.opacity = Math.max(0, 1 - k);
          if (k >= 1) { group.remove(d); d.material.dispose(); dying.splice(i, 1); }
        }

        frameMat.color.setHex(state === 1 ? pal.warn : state === 2 ? pal.danger : pal.muted);
        group.rotation.y = Math.sin(t * 0.22) * 0.26;
        group.rotation.x = Math.sin(t * 0.17) * 0.06;
        return state;
      }
    };
  }

  /* 第 4 章：Agent 是一个圈 —— 光点绕环走，经过「想 / 调工具 / 看结果」，调工具时外面的工具被推亮 */
  function loop(THREE, pal) {
    var b = base(THREE, [0, 0, 10.6], 30);
    var group = new THREE.Group();
    b.scene.add(group);

    var R = 2.1;
    group.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 8, 120), new THREE.MeshBasicMaterial({ color: pal.faint })));

    var stations = [90, 210, 330].map(function (deg, i) {
      var a = deg * Math.PI / 180;
      var m = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 16), solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 }));
      m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      group.add(m);
      return { mesh: m, a: a, i: i };
    });

    var callStation = stations[1];
    var outward = new THREE.Vector3(Math.cos(callStation.a), Math.sin(callStation.a), 0);
    var lineMat = new THREE.LineBasicMaterial({ color: pal.faint });
    var tools = [];
    for (var k = 0; k < 3; k++) {
      var ang = callStation.a + (k - 1) * 0.55;
      var p = new THREE.Vector3(Math.cos(ang) * (R + 1.6), Math.sin(ang) * (R + 1.6), (k - 1) * 0.7);
      var m = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), solid(THREE, { emissive: pal.success, emissiveIntensity: 0 }));
      m.position.copy(p);
      m.rotation.set(0.4, 0.6, 0.1);
      group.add(m);
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([callStation.mesh.position.clone(), p]), lineMat));
      tools.push({ mesh: m, base: p.clone() });
    }

    var marker = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 16), new THREE.MeshBasicMaterial({ color: pal.accent }));
    marker.add(new THREE.Mesh(new THREE.SphereGeometry(0.52, 16, 12), new THREE.MeshBasicMaterial({ color: pal.accent, transparent: true, opacity: 0.18 })));
    group.add(marker);

    var DUR = 7.5;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 9.2, fitH: 5.68,
      step: function (t) {
        var a = Math.PI / 2 - (t % DUR) / DUR * Math.PI * 2;
        marker.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);

        var active = 0, best = 99;
        stations.forEach(function (s) {
          var d = Math.abs(angDiff(a, s.a));
          if (d < best) { best = d; active = s.i; }
          s.mesh.material.emissiveIntensity = 0;
          s.mesh.scale.setScalar(1);
        });
        var on = stations[active];
        on.mesh.material.color.setHex(pal.accent);
        on.mesh.material.emissiveIntensity = 0.45;
        on.mesh.scale.setScalar(1.22);
        stations.forEach(function (s) { if (s !== on) s.mesh.material.color.setHex(pal.border); });

        var calling = active === 1 ? 1 : 0;
        tools.forEach(function (tl, i) {
          tl.mesh.material.emissiveIntensity = calling * 0.85;
          var push = calling * (0.22 + 0.1 * Math.sin(t * 6 + i));
          tl.mesh.position.copy(tl.base).addScaledVector(outward, push);
        });

        group.rotation.y = Math.sin(t * 0.25) * 0.3;
        return active;
      }
    };
  }

  /* 第 5 章：端云协同 —— 设备里的小模型接住大部分请求，复杂请求上云，断网时全部留在端侧 */
  function edge(THREE, pal) {
    var b = base(THREE, [0, 0.35, 10.2], 30);
    var group = new THREE.Group();
    b.scene.add(group);

    // 设备（车机 / 手机）：一个线框盒子，里面是端侧小模型
    var DEV = new THREE.Vector3(-2.45, -0.6, 0);
    var devFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.3, 2.3, 1.7)),
      new THREE.LineBasicMaterial({ color: pal.muted })
    );
    devFrame.position.copy(DEV);
    group.add(devFrame);

    var local = new THREE.Group();
    local.position.copy(DEV);
    for (var i = 0; i < 4; i++) {
      var lm = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.56, 0.56),
        solid(THREE, { color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.22 })
      );
      lm.position.set((i % 2 - 0.5) * 0.8, (Math.floor(i / 2) - 0.5) * 0.8, 0);
      lm.rotation.set(0.4, 0.6, 0.1);
      local.add(lm);
    }
    group.add(local);

    // 云端大模型：右上一团球
    var CLOUD = new THREE.Vector3(2.95, 1.2, 0);
    var cloud = new THREE.Group();
    cloud.position.copy(CLOUD);
    var blobs = [[0, 0, 0, 0.62], [0.64, 0.12, 0.1, 0.46], [-0.6, 0.08, -0.1, 0.44], [0.14, 0.5, 0, 0.4], [0.26, -0.42, 0.1, 0.38]];
    var cloudMats = [];
    blobs.forEach(function (bl) {
      var mat = solid(THREE, { color: 0xffffff, emissive: pal.accent, emissiveIntensity: 0 });
      var sp = new THREE.Mesh(new THREE.SphereGeometry(bl[3], 24, 16), mat);
      sp.position.set(bl[0], bl[1], bl[2]);
      cloud.add(sp);
      cloudMats.push(mat);
    });
    group.add(cloud);

    // 端云链路
    var linkMat = new THREE.LineBasicMaterial({ color: pal.faint });
    group.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        DEV.clone().add(new THREE.Vector3(1.65, 1.15, 0)),
        CLOUD.clone().add(new THREE.Vector3(-0.72, -0.2, 0))
      ]),
      linkMat
    ));

    // 请求光点：一部分在端侧闭环，一部分上云
    var IN = new THREE.Vector3(-4.75, 0.35, 0);
    var N = 10, dots = [];
    for (var k = 0; k < N; k++) {
      var d = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: pal.accent }));
      group.add(d);
      dots.push({ mesh: d, phase: k / N, idx: k });
    }

    function along(p0, p1, t) { return new THREE.Vector3().lerpVectors(p0, p1, t); }

    var DUR = 12;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 10.2, fitH: 5.45,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var mode = u < 0.5 ? 0 : u < 0.78 ? 1 : 2;   // 0 端侧为主 · 1 上云高亮 · 2 断网兜底
        var offline = mode === 2;

        local.rotation.y = t * 0.6;
        cloudMats.forEach(function (m) {
          m.color.setHex(offline ? pal.border : 0xffffff);
          m.emissiveIntensity = offline ? 0 : (mode === 1 ? 0.5 : 0.16);
        });
        linkMat.color.setHex(offline ? pal.border : pal.faint);

        dots.forEach(function (d) {
          var p = (t * 0.26 + d.phase) % 1;
          var goCloud = !offline && (mode === 1 ? d.idx % 2 === 0 : d.idx % 4 === 0);
          var pos;
          if (goCloud) {
            if (p < 0.25) pos = along(IN, DEV, ease(p / 0.25));
            else if (p < 0.55) pos = along(DEV, CLOUD, ease((p - 0.25) / 0.3));
            else if (p < 0.8) pos = along(CLOUD, DEV, ease((p - 0.55) / 0.25));
            else pos = along(DEV, IN, ease((p - 0.8) / 0.2));
          } else if (p < 0.3) {
            pos = along(IN, DEV, ease(p / 0.3));
          } else if (p < 0.75) {
            var q = (p - 0.3) / 0.45;
            pos = new THREE.Vector3(DEV.x + Math.cos(q * Math.PI * 2) * 1.0, DEV.y + Math.sin(q * Math.PI * 2) * 0.6, 0.55);
          } else {
            pos = along(DEV, IN, ease((p - 0.75) / 0.25));
          }
          d.mesh.position.copy(pos);
          d.mesh.material.color.setHex(goCloud ? pal.warn : pal.accent);
        });

        group.rotation.y = Math.sin(t * 0.2) * 0.16;
        return mode;
      }
    };
  }

  /* 第 6 章：车机座舱 —— 四个座位，主驾一路会话；主副驾同时说话时两路并行；
     最后底下一排车按批次点亮，表示模型 OTA 的灰度放量 */
  function cabin(THREE, pal) {
    var b = base(THREE, [0, 0.25, 8.6], 30);
    var group = new THREE.Group();
    // 内容 y 范围约 -1.72 ~ 2.47，整体下移让画面重心居中
    group.position.y = -0.38;
    b.scene.add(group);

    var SX = [-3.0, -1.0, 1.0, 3.0], SY = 0.35;
    var CORE = new THREE.Vector3(0, 2.05, 0);

    // 四个座位
    var seats = SX.map(function (x) {
      var m = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.62, 0.9),
        solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
      );
      m.position.set(x, SY, 0);
      group.add(m);
      // 靠背
      var back = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.3, 0.2),
        solid(THREE, { color: pal.border })
      );
      back.position.set(x, SY + 0.44, -0.36);
      group.add(back);
      return m;
    });

    // 助手核心
    var core = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      solid(THREE, { color: 0xffffff, emissive: pal.accent, emissiveIntensity: 0.2 })
    );
    core.position.copy(CORE);
    group.add(core);

    // 每个座位到核心的连线
    var links = seats.map(function (s) {
      var mat = new THREE.LineBasicMaterial({ color: pal.border });
      group.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([s.position.clone(), CORE.clone()]),
        mat
      ));
      return mat;
    });

    // 两路语音光点
    var dots = [0, 1].map(function () {
      var d = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), new THREE.MeshBasicMaterial({ color: pal.accent }));
      d.add(new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 12), new THREE.MeshBasicMaterial({ color: pal.accent, transparent: true, opacity: 0.2 })));
      group.add(d);
      return d;
    });

    // 底下一排车：OTA 灰度批次
    var N = 8, fleet = [];
    for (var i = 0; i < N; i++) {
      var m = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.44, 0.6),
        solid(THREE, { color: pal.border, emissive: pal.success, emissiveIntensity: 0 })
      );
      m.position.set((i - (N - 1) / 2) * 1.0, -1.5, 0);
      group.add(m);
      fleet.push(m);
    }

    var DUR = 12;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 8.2, fitH: 4.6,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var mode = u < 0.32 ? 0 : u < 0.64 ? 1 : 2;
        var speaking = mode === 0 ? [0] : mode === 1 ? [0, 1] : [];

        seats.forEach(function (s, i) {
          var on = speaking.indexOf(i) >= 0;
          var col = i === 0 ? pal.accent : pal.warn;
          s.material.color.setHex(on ? col : pal.border);
          s.material.emissive.setHex(on ? col : pal.accent);
          s.material.emissiveIntensity = on ? 0.35 + 0.2 * Math.sin(t * 5 + i) : 0;
          s.scale.setScalar(on ? 1.06 : 1);
          links[i].color.setHex(on ? col : pal.border);
        });

        core.material.emissiveIntensity = speaking.length ? 0.45 : 0.16;

        dots.forEach(function (d, k) {
          var seat = speaking[k];
          if (seat === undefined) { d.visible = false; return; }
          d.visible = true;
          var p = (t * 0.7 + k * 0.37) % 1;
          d.position.lerpVectors(seats[seat].position, CORE, ease(p));
          d.position.y += 0.12;
          var col = seat === 0 ? pal.accent : pal.warn;
          d.material.color.setHex(col);
          d.children[0].material.color.setHex(col);
        });

        // OTA 灰度：1 → 2 → 4 → 8
        var lit = 0;
        if (mode === 2) {
          var k2 = (u - 0.64) / 0.36;
          lit = k2 < 0.2 ? 1 : k2 < 0.45 ? 2 : k2 < 0.72 ? 4 : N;
        }
        fleet.forEach(function (m, i) {
          var on = i < lit;
          m.material.color.setHex(on ? pal.success : pal.border);
          m.material.emissiveIntensity = on ? 0.4 : 0;
          m.scale.setScalar(on ? 1.08 : 1);
        });

        group.rotation.y = Math.sin(t * 0.2) * 0.18;
        return mode;
      }
    };
  }

  /* 第 7 章：训练一条线 —— 标注样本一批批喂进网络，损失曲线往下画，
     训完压小成一个小方块落到设备（车机 / 手机）里 */
  function train(THREE, pal) {
    var b = base(THREE, [0, 0.3, 9.6], 30);
    var group = new THREE.Group();
    // 内容 y 范围约 -1.25 ~ 2.5，整体下移让画面重心居中
    group.position.y = -0.62;
    b.scene.add(group);

    // 左：标注数据池
    var POOL = new THREE.Vector3(-4.0, -0.2, 0);
    var pool = [];
    for (var i = 0; i < 12; i++) {
      var pm = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, 0.4),
        solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
      );
      pm.position.set(POOL.x + ((i % 3) - 1) * 0.56, POOL.y + (Math.floor(i / 3) - 1.5) * 0.56, 0);
      pm.rotation.set(0.35, 0.5, 0);
      group.add(pm);
      pool.push(pm);
    }

    // 中：网络 = 四层，逐层收窄
    var NET = new THREE.Vector3(0, -0.2, 0);
    var layers = [];
    for (var L = 0; L < 4; L++) {
      var lm = new THREE.Mesh(
        new THREE.BoxGeometry(2.5 - L * 0.36, 0.3, 1.5),
        solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
      );
      lm.position.set(NET.x, NET.y + (L - 1.5) * 0.5, 0);
      group.add(lm);
      layers.push(lm);
    }

    // 上：损失曲线，训练阶段逐步画出来
    var SEG = 120, RAD = 6, PER = RAD * 6;
    var lossPts = [];
    for (var k = 0; k <= 60; k++) {
      var u = k / 60;
      lossPts.push(new THREE.Vector3(
        -2.7 + u * 5.4,
        1.55 + 0.95 * Math.exp(-u * 4.5) + 0.07 * Math.sin(u * 26) * Math.exp(-u * 2.5),
        0
      ));
    }
    var lossGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lossPts), SEG, 0.05, RAD);
    lossGeo.setDrawRange(0, 0);
    var loss = new THREE.Mesh(lossGeo, new THREE.MeshBasicMaterial({ color: pal.accent }));
    group.add(loss);

    // 右：设备线框 + 落进去的小模型
    var DEV = new THREE.Vector3(4.0, -0.2, 0);
    var frameMat = new THREE.LineBasicMaterial({ color: pal.muted });
    var frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.9, 1.5, 1.2)), frameMat);
    frame.position.copy(DEV);
    group.add(frame);

    var chip = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.62, 0.62),
      solid(THREE, { color: pal.success, emissive: pal.success, emissiveIntensity: 0.3 })
    );
    chip.rotation.set(0.4, 0.6, 0.1);
    chip.position.copy(DEV);
    chip.scale.setScalar(0.001);
    chip.visible = false;
    group.add(chip);

    // 样本光点：数据池 → 网络
    var N = 8, dots = [], lanes = [];
    for (var d = 0; d < N; d++) {
      var dm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshBasicMaterial({ color: pal.accent }));
      group.add(dm);
      dots.push({ mesh: dm, phase: d / N });
      lanes.push({
        from: new THREE.Vector3(POOL.x + 0.95, POOL.y + ((d % 4) - 1.5) * 0.34, 0.25),
        to: new THREE.Vector3(NET.x - 1.35, NET.y + ((d % 4) - 1.5) * 0.3, 0.25)
      });
    }

    var DUR = 12;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 10.6, fitH: 4.7,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var mode = u < 0.3 ? 0 : u < 0.72 ? 1 : 2;   // 0 喂数据 · 1 训练 · 2 导出落地

        // 喂数据阶段样本最密，训练阶段继续但变淡，导出阶段停
        dots.forEach(function (d, i) {
          d.mesh.visible = mode !== 2;
          var p = (t * 0.45 + d.phase) % 1;
          d.mesh.position.lerpVectors(lanes[i].from, lanes[i].to, ease(p));
          d.mesh.material.color.setHex(mode === 0 ? pal.accent : pal.faint);
        });

        pool.forEach(function (m, i) {
          m.material.emissiveIntensity = mode === 0 ? 0.18 + 0.24 * (0.5 + 0.5 * Math.sin(t * 4 + i)) : 0;
        });

        // 损失曲线：训练阶段逐步画出来，之后保持
        var prog = mode === 0 ? 0 : mode === 1 ? (u - 0.3) / 0.42 : 1;
        lossGeo.setDrawRange(0, Math.floor(Math.min(1, prog) * SEG) * PER);

        layers.forEach(function (lm, i) {
          lm.material.color.setHex(mode === 0 ? pal.border : pal.accent);
          lm.material.emissiveIntensity = mode === 1 ? 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(t * 5 - i * 0.9)) : 0;
        });

        // 导出：压小的小方块从网络飞到设备里
        var k2 = mode === 2 ? Math.min(1, (u - 0.72) / 0.14) : 0;
        chip.visible = k2 > 0;
        chip.scale.setScalar(Math.max(0.001, ease(k2)));
        chip.position.set(DEV.x - (1 - ease(k2)) * 2.6, DEV.y, 0);
        chip.material.emissiveIntensity = k2 >= 1 ? 0.35 + 0.2 * Math.sin(t * 4) : 0.3;
        frameMat.color.setHex(k2 >= 1 ? pal.success : pal.muted);

        group.rotation.y = Math.sin(t * 0.2) * 0.16;
        return mode;
      }
    };
  }

  /* 第 8 章：评测 —— 样本喂给裁判，裁判打分，分数柱过线才放行 */
  function evalScene(THREE, pal) {
    var b = base(THREE, [0, 0.3, 9.6], 30);
    var group = new THREE.Group();
    group.position.y = -0.55;
    b.scene.add(group);

    // 左：评测样本池
    var POOL = new THREE.Vector3(-4.0, -0.1, 0);
    var pool = [];
    for (var i = 0; i < 12; i++) {
      var pm = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.4, 0.4),
        solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
      );
      pm.position.set(POOL.x + ((i % 3) - 1) * 0.56, POOL.y + (Math.floor(i / 3) - 1.5) * 0.56, 0);
      pm.rotation.set(0.35, 0.5, 0);
      group.add(pm);
      pool.push(pm);
    }

    // 中：裁判
    var JUDGE = new THREE.Vector3(0, -0.1, 0);
    var judge = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.9, 0),
      solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
    );
    judge.position.copy(JUDGE);
    group.add(judge);

    var ringMat = new THREE.MeshBasicMaterial({ color: pal.faint });
    var ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.03, 8, 48), ringMat);
    ring.position.copy(JUDGE);
    group.add(ring);

    // 右：五条分数柱 + 一条阈值线
    var BASE = new THREE.Vector3(3.5, -1.35, 0);
    var HEIGHTS = [0.55, 1.65, 2.25, 0.85, 1.85];
    var THRESH = 1.2;
    var bars = [];
    for (var k = 0; k < HEIGHTS.length; k++) {
      var bm = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 1, 0.42),
        solid(THREE, { color: pal.accent, emissive: pal.accent, emissiveIntensity: 0 })
      );
      bm.position.set(BASE.x + (k - 2) * 0.56, BASE.y, 0);
      bm.scale.y = 0.001;
      group.add(bm);
      bars.push(bm);
    }
    var line = new THREE.Mesh(
      new THREE.BoxGeometry(3.1, 0.045, 0.12),
      new THREE.MeshBasicMaterial({ color: pal.warn })
    );
    line.position.set(BASE.x, BASE.y + THRESH, 0.3);
    group.add(line);

    // 样本光点：样本池 → 裁判
    var N = 8, dots = [], lanes = [];
    for (var d = 0; d < N; d++) {
      var dm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshBasicMaterial({ color: pal.accent }));
      group.add(dm);
      dots.push({ mesh: dm, phase: d / N });
      lanes.push({
        from: new THREE.Vector3(POOL.x + 0.95, POOL.y + ((d % 4) - 1.5) * 0.34, 0.25),
        to: new THREE.Vector3(JUDGE.x - 1.15, JUDGE.y + ((d % 4) - 1.5) * 0.28, 0.25)
      });
    }

    var DUR = 12;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 10.6, fitH: 4.7,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var mode = u < 0.3 ? 0 : u < 0.68 ? 1 : 2;   // 0 送样本 · 1 裁判打分 · 2 过线放行

        dots.forEach(function (dt, i) {
          dt.mesh.visible = mode === 0;
          var p = (t * 0.5 + dt.phase) % 1;
          dt.mesh.position.lerpVectors(lanes[i].from, lanes[i].to, ease(p));
        });

        pool.forEach(function (m, i) {
          m.material.emissiveIntensity = mode === 0 ? 0.18 + 0.24 * (0.5 + 0.5 * Math.sin(t * 4 + i)) : 0;
        });

        // 裁判：打分阶段转动并发亮
        judge.rotation.y = t * (mode === 1 ? 1.6 : 0.5);
        judge.material.color.setHex(mode === 0 ? pal.border : pal.accent);
        judge.material.emissiveIntensity = mode === 1 ? 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(t * 5)) : 0;
        ring.scale.setScalar(mode === 1 ? 1 + 0.06 * Math.sin(t * 4) : 1);
        ringMat.color.setHex(mode === 1 ? pal.accent : pal.faint);

        // 分数柱：打分阶段升起，过线阶段定色
        var prog = mode === 0 ? 0 : mode === 1 ? Math.min(1, (u - 0.3) / 0.3) : 1;
        bars.forEach(function (bm, i) {
          var h = Math.max(0.001, HEIGHTS[i] * ease(prog));
          bm.scale.y = h;
          bm.position.y = BASE.y + h / 2;
          var pass = HEIGHTS[i] >= THRESH;
          var col = mode === 2 ? (pass ? pal.success : pal.danger) : pal.accent;
          bm.material.color.setHex(col);
          bm.material.emissive.setHex(col);
          bm.material.emissiveIntensity = mode === 2 && pass ? 0.3 + 0.15 * Math.sin(t * 4 + i) : 0;
        });

        group.rotation.y = Math.sin(t * 0.2) * 0.14;
        return mode;
      }
    };
  }

  /* 第 9 章：检索增强 —— 长文档切成块，召回离问题最近的几块，送进上下文窗口 */
  function ragScene(THREE, pal) {
    var b = base(THREE, [0, 0.3, 9.6], 30);
    var group = new THREE.Group();
    group.position.y = -0.5;
    b.scene.add(group);

    // 左：一份长文档，切成 8 块（初始贴合）
    var DOC_X = -4.5, TIGHT = 0.27, LOOSE = 0.4;
    var chunks = [];
    for (var i = 0; i < 8; i++) {
      var cm = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.0, 0.5),
        solid(THREE, { color: pal.border, emissive: pal.accent, emissiveIntensity: 0 })
      );
      cm.position.set(DOC_X + i * TIGHT, -0.1, 0);
      group.add(cm);
      chunks.push(cm);
    }

    // 中：向量空间里的资料点
    var CLOUD = new THREE.Vector3(0, -0.1, 0);
    var PTS = [
      [-0.9, 0.55], [0.15, 0.75], [0.95, 0.35], [-0.55, -0.35], [0.35, -0.6],
      [-1.05, -0.8], [1.05, -0.75], [0.7, 0.95], [-0.2, 0.15], [0.5, 0.05],
      [-0.75, 0.95], [1.0, -0.2], [-0.1, -0.95], [0.25, 0.35], [-0.95, 0.1]
    ];
    var NEAR = [8, 13, 9];   // 离问题最近的三个点
    var cloud = [];
    PTS.forEach(function (pt) {
      var m = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 12, 10),
        new THREE.MeshBasicMaterial({ color: pal.faint })
      );
      m.position.set(CLOUD.x + pt[0], CLOUD.y + pt[1], 0);
      group.add(m);
      cloud.push(m);
    });

    // 问题光点
    var QUES = new THREE.Vector3(CLOUD.x + 0.12, CLOUD.y + 0.3, 0.3);
    var qdot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: pal.warn }));
    qdot.position.set(QUES.x, QUES.y + 1.6, 0.3);
    group.add(qdot);

    // 右：上下文窗口线框 + 被选中的资料块
    var WIN = new THREE.Vector3(3.9, -0.1, 0);
    var frameMat = new THREE.LineBasicMaterial({ color: pal.muted });
    var frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.0, 1.6, 1.2)), frameMat);
    frame.position.copy(WIN);
    group.add(frame);

    var picked = NEAR.map(function (idx, n) {
      var pm = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 1.1, 0.2),
        solid(THREE, { color: pal.accent, emissive: pal.accent, emissiveIntensity: 0.15 })
      );
      pm.position.copy(cloud[idx].position);
      pm.visible = false;
      group.add(pm);
      return { mesh: pm, from: cloud[idx].position.clone(), to: new THREE.Vector3(WIN.x + (n - 1) * 0.6, WIN.y, 0) };
    });

    var DUR = 12;
    return {
      scene: b.scene, camera: b.camera, count: 3, fitW: 10.6, fitH: 4.7,
      step: function (t) {
        var u = (t % DUR) / DUR;
        var mode = u < 0.3 ? 0 : u < 0.68 ? 1 : 2;   // 0 切分 · 1 召回与重排 · 2 送进上下文

        // 切分：长文档裂成小块，之后保持
        var cut = mode === 0 ? Math.min(1, u / 0.18) : 1;
        chunks.forEach(function (m, i) {
          m.position.x = DOC_X + i * (TIGHT + (LOOSE - TIGHT) * ease(cut));
          m.material.emissiveIntensity = mode === 0 ? 0.2 * (0.5 + 0.5 * Math.sin(t * 5 - i * 0.7)) : 0;
        });

        // 召回：问题点落下，最近的三个点亮
        var land = mode === 0 ? 0 : Math.min(1, (u - 0.3) / 0.16);
        qdot.visible = mode >= 1;
        qdot.position.set(QUES.x, QUES.y + (1 - ease(land)) * 1.6, 0.3);

        cloud.forEach(function (m, i) {
          var isNear = NEAR.indexOf(i) >= 0;
          if (mode === 2) {
            m.material.color.setHex(isNear ? pal.accent : pal.faint);
          } else if (mode === 1 && isNear && land >= 1) {
            m.material.color.setHex(pal.accent);
          } else {
            m.material.color.setHex(pal.faint);
          }
          m.scale.setScalar(mode === 1 && isNear && land >= 1 ? 1.35 + 0.15 * Math.sin(t * 5 + i) : 1);
        });

        // 送进上下文：被选中的块飞进窗口
        var fly = mode === 2 ? Math.min(1, (u - 0.68) / 0.16) : 0;
        picked.forEach(function (p, n) {
          p.mesh.visible = fly > 0;
          var e = ease(Math.max(0, Math.min(1, fly - n * 0.12)));
          p.mesh.position.lerpVectors(p.from, p.to, e);
          p.mesh.scale.setScalar(0.35 + 0.65 * e);
        });
        frameMat.color.setHex(fly >= 1 ? pal.success : pal.muted);

        group.rotation.y = Math.sin(t * 0.2) * 0.14;
        return mode;
      }
    };
  }

  var SCENES = { pipeline: pipeline, tokens: tokens, window: windowScene, loop: loop, edge: edge, cabin: cabin, train: train, eval: evalScene, rag: ragScene };
  if (!SCENES[kind]) return;

  function setLegend(i) {
    for (var n = 0; n < steps.length; n++) steps[n].classList.toggle('on', n === i);
  }

  function boot(THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch (e) {
      hero.classList.add('no-webgl');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    var view = SCENES[kind](THREE, palette());
    var t = 0, last = 0, raf = 0;
    var running = !REDUCED, visible = true;

    function resize() {
      var w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      var aspect = w / h;
      view.camera.aspect = aspect;
      // 画布变窄时自动把镜头拉远，保证整条链路/整个环都在画面里
      var half = Math.tan(view.camera.fov * Math.PI / 360);
      var zh = (view.fitH / 2) / half;
      var zw = (view.fitW / 2) / (half * aspect);
      view.camera.position.z = Math.max(zh, zw);
      view.camera.lookAt(0, 0, 0);
      view.camera.updateProjectionMatrix();
      if (!running) renderer.render(view.scene, view.camera);
    }

    function frame(now) {
      raf = 0;
      if (!running || !visible) return;
      var dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      t += dt;
      setLegend(view.step(t, dt));
      renderer.render(view.scene, view.camera);
      raf = requestAnimationFrame(frame);
    }

    function kick() {
      if (running && visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    function setRunning(on) {
      running = on;
      if (toggle) {
        toggle.textContent = on ? '暂停' : '播放';
        toggle.setAttribute('aria-pressed', on ? 'false' : 'true');
      }
      if (on) kick();
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    setLegend(view.step(0, 0));
    resize();
    renderer.render(view.scene, view.camera);
    hero.classList.add('ready');
    setRunning(!REDUCED);

    if (window.ResizeObserver) new ResizeObserver(resize).observe(hero);
    else window.addEventListener('resize', resize);

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) kick();
        else if (raf) { cancelAnimationFrame(raf); raf = 0; }
      }, { threshold: 0.05 }).observe(hero);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      else kick();
    });

    if (toggle) toggle.addEventListener('click', function () { setRunning(!running); });
  }

  // 画布进视口才拉 three（约 730KB），不拖慢首屏
  function load() {
    import('./vendor/three.module.min.js').then(boot).catch(function () {
      hero.classList.add('no-webgl');
    });
  }

  if (window.IntersectionObserver) {
    var once = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      once.disconnect();
      load();
    }, { rootMargin: '200px' });
    once.observe(hero);
  } else {
    load();
  }
})();
