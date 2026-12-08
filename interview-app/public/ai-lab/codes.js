/* ai-lab 教程页「配套代码」面板：在每个知识点下挂真实脚本入口，点开直接看文件内容。
   依赖 vite dev 只读接口 /api/lab-file?p=local-lab/xxx.py（白名单目录，防穿越）。 */
(function () {
  var REPO_PREFIX = 'E:/webprojects/InterviewQuestion/';

  // page -> panelId -> 代码条目
  var MAP = {
    'stage0.html': {
      'p-docker': [
        { p: 'stage0-lab/Dockerfile', d: '分层顺序：依赖先装、源码最后拷' },
        { p: 'stage0-lab/Dockerfile.bad', d: '反例：先拷源码，缓存全废' },
        { p: 'stage0-lab/docker-compose.yml', d: '一键起服务，映射 8000' },
        { p: 'stage0-lab/.dockerignore', d: '排除 venv/缓存/日志' }
      ],
      'p-req': [
        { p: 'stage0-lab/main.py', d: 'FastAPI 三道闸：422 / 504 / 500' }
      ],
      'p-rent': [
        { p: 'stage0-lab/README.md', d: '租卡三个坑 + 三态实测记录' }
      ]
    },
    'stage1.html': {
      'p-tok': [{ p: 'local-lab/demo_tokenizer.py', d: '真实分词：token≠字≠字节' }],
      'p-soft': [
        { p: 'local-lab/demo_softmax.py', d: '固定 logits 变温度看分布' },
        { p: 'local-lab/demo_generate.py', d: '温度 0.2 / 1.2 各 5 次存证' }
      ],
      'p-ctx': [{ p: 'local-lab/demo_context.py', d: '按 token 预算截旧历史' }],
      'p-vram': [
        { p: 'local-lab/demo_vram.py', d: '权重 + KV + 激活显存账本' },
        { p: 'local-lab/hf_client.py', d: '本地 transformers 加载与生成' }
      ],
      'p-ft': [{ p: 'local-lab/README.md', d: '微调三选对照 + 何时不该微调' }]
    },
    'stage2.html': {
      'p-json': [{ p: 'local-lab/demo_structured.py', d: 'Pydantic 校验 + 带错重试 + 兜底' }],
      'p-rag': [
        { p: 'local-lab/demo_rag.py', d: '向量路 + 关键词路 RRF 混合检索' },
        { p: 'local-lab/embed_client.py', d: 'bge-small-zh 编码 + 归一化' },
        { p: 'local-lab/check_retrieval.py', d: 'recall@k / MRR / nDCG 实测' }
      ],
      'p-agent': [
        { p: 'local-lab/demo_agent.py', d: 'tool_call 循环 + 四重护栏 + 幂等' },
        { p: 'local-lab/demo_resilience.py', d: '熔断降级 / 路由 / 成本记账' }
      ],
      'p-eval': [
        { p: 'local-lab/demo_eval.py', d: '50 条题集通过率 + 失败归类' },
        { p: 'local-lab/data/golden_set.jsonl', d: '50 条 golden set 原始数据' }
      ]
    },
    'stage3.html': {
      'p-quant': [{ p: 'local-lab/demo_quant.py', d: '量化体积对照 + 位宽建议' }],
      'p-edge': [{ p: 'local-lab/demo_quant.py', d: '端侧 vs 云取舍（同文件）' }],
      'p-ops': [{ p: 'local-lab/demo_quant.py', d: '算子兼容坑（同文件）' }]
    },
    'stage4.html': {
      'p-batch': [{ p: 'local-lab/demo_capacity.py', d: '静态批 vs 连续批口径' }],
      'p-curve': [{ p: 'local-lab/demo_capacity.py', d: '并发 → 吞吐 / P95 曲线' }],
      'p-cap': [{ p: 'local-lab/demo_capacity.py', d: '算卡数：QPS×token 除单卡' }]
    },
    'stage5.html': {
      'p-repo': [{ p: 'local-lab/README.md', d: '一页纸交付说明与数字置顶' }],
      'p-cut': [{ p: 'local-lab/README.md', d: '砍范围不砍阶段的落点' }],
      'p-funnel': [{ p: 'local-lab/README.md', d: '面试口径与缺口清单' }]
    },
    'math.html': {
      'p-dot': [
        { p: 'local-lab/demo_math.py', d: '余弦相似度手算' },
        { p: 'local-lab/demo_rag.py', d: '点积在检索里的真实用法' }
      ],
      'p-gd': [{ p: 'local-lab/demo_math.py', d: '学习率轨迹与发散' }],
      'p-over': [{ p: 'local-lab/demo_math.py', d: '过拟合与早停拐点' }]
    }
  };

  var CSS = [
    '.lc-block{margin:18px 0 6px;border:1px solid #cdebE4;background:linear-gradient(180deg,#f2fdf9,#ffffff);border-radius:14px;padding:12px 14px}',
    '.lc-head{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:800;color:#0f766e}',
    '.lc-note{font-weight:600;font-size:11.5px;color:#7c8b9a}',
    '.lc-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
    '.lc-chip{display:flex;flex-direction:column;align-items:flex-start;gap:2px;border:1.5px solid #99e0d3;background:#fff;color:#0f766e;border-radius:10px;padding:7px 12px;font-size:13px;font-weight:800;cursor:pointer;transition:.15s}',
    '.lc-chip:hover{border-color:#0d9488;box-shadow:0 6px 16px rgba(13,148,136,.18);transform:translateY(-1px)}',
    '.lc-chip small{font-weight:600;font-size:11.5px;color:#5b6b7c}',
    '.lc-mask{position:fixed;inset:0;background:rgba(15,23,42,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px}',
    '.lc-dialog{width:min(1000px,100%);max-height:88vh;display:flex;flex-direction:column;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 30px 80px rgba(15,23,42,.4)}',
    '.lc-dlg-head{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #e2e8f2;background:#f8fafc}',
    '.lc-dlg-path{font-family:ui-monospace,Consolas,monospace;font-size:13px;font-weight:800;color:#0f172a;flex:1;word-break:break-all}',
    '.lc-meta{font-size:11.5px;color:#8a93a8;font-variant-numeric:tabular-nums}',
    '.lc-x{border:0;background:#ef4444;color:#fff;border-radius:8px;width:28px;height:28px;font-size:14px;font-weight:800;cursor:pointer}',
    '.lc-actions{display:flex;gap:8px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid #e2e8f2}',
    '.lc-btn{border:1.5px solid #99e0d3;background:#fff;color:#0f766e;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:800;line-height:1.5;text-decoration:none;outline:none;cursor:pointer}',
    '.lc-btn:hover{background:#ecfdf5}',
    '.lc-btn.primary{background:#0d9488;border-color:#0d9488;color:#fff}',
    '.lc-btn.primary:hover{background:#0f766e}',
    '.lc-body{overflow:auto;flex:1;background:#0f172a}',
    '.lc-code{display:table;width:100%;border-collapse:collapse;font-family:ui-monospace,Consolas,Menlo,monospace;font-size:12.5px;line-height:1.65}',
    '.lc-row{display:table-row}',
    '.lc-no{display:table-cell;width:1%;padding:0 10px 0 14px;text-align:right;color:#475569;user-select:none;border-right:1px solid #1e293b;white-space:nowrap}',
    '.lc-src{display:table-cell;padding:0 16px;color:#e2e8f0;white-space:pre-wrap;word-break:break-word}',
    '.lc-err{padding:24px;color:#fca5a5;font-size:13px}',
    '.lc-mode{border:1.5px solid #cbd5e1;border-radius:8px;padding:5px 8px;font-size:12px;font-weight:800;color:#334155;background:#fff;outline:none;cursor:pointer}',
    '.lc-out{margin-top:12px;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#fff}',
    '.lc-out-head{display:flex;align-items:center;gap:12px;padding:8px 12px;background:#0f172a;color:#cbd5e1;font-size:12px;font-weight:800}',
    '.lc-out-head .ok{color:#34d399}.lc-out-head .bad{color:#f87171}.lc-out-head .warn{color:#fbbf24}',
    '.lc-out pre{margin:0;padding:12px 14px;font-family:ui-monospace,Consolas,Menlo,monospace;font-size:12.5px;line-height:1.62;white-space:pre-wrap;word-break:break-word;background:#fff;color:#0f172a;max-height:48vh;overflow:auto}',
    '.lc-out pre.err{background:#fef2f2;color:#b91c1c;border-top:1px dashed #fecaca;max-height:18vh}',
    '.lc-copy{border:1px solid #475569;background:transparent;color:#e2e8f0;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:700;cursor:pointer}',
    '.lc-copy:hover{background:#1e293b}',
    '.lc-hint{font-size:11.5px;color:#8a93a8;align-self:center}',
    '.lc-toast{position:fixed;left:50%;bottom:36px;transform:translateX(-50%);background:#0f172a;color:#fff;border-radius:10px;padding:8px 16px;font-size:13px;font-weight:700;z-index:10000;opacity:0;transition:.2s;pointer-events:none}',
    '.lc-toast.on{opacity:1;bottom:52px}',
    '@media(max-width:640px){.lc-src{font-size:11.5px}.lc-no{padding:0 6px}}'
  ].join('\n');

  function injectCss() {
    var s = document.createElement('style');
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function toast(msg) {
    var el = document.getElementById('lcToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'lcToast';
      el.className = 'lc-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('on'); }, 1600);
  }

  function copy(text, okMsg) {
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast(okMsg); } catch (e) { toast('复制失败，请手动选择'); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, fallback);
    } else {
      fallback();
    }
  }

  function runCmd(rel) {
    if (rel.indexOf('local-lab/') === 0 && /\.py$/.test(rel)) {
      return 'cd E:\\webprojects\\InterviewQuestion\\local-lab; .venv\\Scripts\\python.exe ' + rel.split('/').pop();
    }
    if (rel === 'stage0-lab/main.py') {
      return 'cd E:\\webprojects\\InterviewQuestion\\stage0-lab; .venv\\Scripts\\python.exe -m uvicorn main:app --port 8000';
    }
    return null;
  }

  var cache = {};

  function loadCode(rel) {
    if (cache[rel]) return Promise.resolve(cache[rel]);
    return fetch('/api/lab-file?p=' + encodeURIComponent(rel), { signal: AbortSignal.timeout(15000) })
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d.ok) throw new Error(d.error || '读取失败');
        cache[rel] = d;
        return d;
      });
  }

  function openDialog(rel, desc) {
    var mask = document.createElement('div');
    mask.className = 'lc-mask';
    var cmd = runCmd(rel);
    var runnable = rel.indexOf('local-lab/') === 0 && /\.py$/.test(rel);
    mask.innerHTML =
      '<div class="lc-dialog" role="dialog" aria-label="配套代码">' +
        '<div class="lc-dlg-head"><span class="lc-dlg-path">' + esc(rel) + '</span>' +
          '<span class="lc-meta" id="lcMeta">加载中…</span>' +
          '<button class="lc-x" title="关闭">✕</button></div>' +
        '<div class="lc-actions">' +
          '<button class="lc-btn" data-act="path">复制路径</button>' +
          '<button class="lc-btn" data-act="vscode">在 VS Code 打开</button>' +
          (runnable ? '<select class="lc-mode" id="lcMode"><option value="fast">退化模式（快）</option><option value="real">真实后端（慢）</option></select>' : '') +
          (runnable ? '<button class="lc-btn primary" id="lcRun">▶ 运行看输出</button>' : '') +
          (cmd ? '<button class="lc-btn" data-act="run">复制命令</button>' : '') +
          (rel.endsWith('.py') && !runnable ? '<span class="lc-hint">常驻服务脚本，需手动起 uvicorn</span>' : '') +
          '<button class="lc-btn" data-act="all">复制全文</button>' +
        '</div>' +
        '<div class="lc-body" id="lcBody"><div class="lc-err">加载中…</div></div>' +
      '</div>';
    document.body.appendChild(mask);

    function close() { mask.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
    mask.querySelector('.lc-x').addEventListener('click', close);

    var abs = REPO_PREFIX + rel;
    var body = mask.querySelector('#lcBody');
    var meta = mask.querySelector('#lcMeta');
    var raw = '';

    mask.querySelectorAll('.lc-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        var act = b.dataset.act;
        if (act === 'path') copy(abs, '已复制路径：' + rel);
        if (act === 'vscode') window.location.href = 'vscode://file/' + abs + ':1';
        if (act === 'run' && cmd) copy(cmd, '已复制运行命令');
        if (act === 'all') copy(raw, '已复制全文');
      });
    });

    loadCode(rel).then(function (d) {
      raw = d.text;
      var lines = d.text.replace(/\r\n/g, '\n').split('\n');
      meta.textContent = lines.length + ' 行 · ' + (d.bytes / 1024).toFixed(1) + ' KB';
      body.innerHTML =
        '<div id="lcCodeWrap">' +
        '<div class="lc-code">' +
        lines.map(function (ln, i) {
          return '<div class="lc-row"><span class="lc-no">' + (i + 1) + '</span>' +
            '<span class="lc-src">' + (esc(ln) || ' ') + '</span></div>';
        }).join('') +
        '</div></div>';
    }).catch(function (err) {
      body.innerHTML = '<div class="lc-err">读取失败：' + esc(err.message) +
        '<br>确认 dev server 在运行（npm run dev），且文件在 local-lab / stage0-lab 目录下。</div>';
    });

    /* ---------- 运行脚本：调 /api/lab-run，输出回填到弹窗 ---------- */
    var runBtn = mask.querySelector('#lcRun');
    var modeSel = mask.querySelector('#lcMode');
    var running = false;

    function renderOut(data) {
      var box = mask.querySelector('#lcOut');
      if (!box) {
        box = document.createElement('div');
        box.className = 'lc-out';
        box.id = 'lcOut';
        body.appendChild(box);
      }
      var badge;
      if (data.timedOut) badge = '<span class="warn">⏱ 超过 180s 被终止</span>';
      else if (data.ok) badge = '<span class="ok">✓ 退出码 0</span>';
      else badge = '<span class="bad">✗ 退出码 ' + esc(String(data.code)) + '</span>';
      var secs = (data.ms / 1000).toFixed(1);
      box.innerHTML =
        '<div class="lc-out-head">' + badge +
          '<span>耗时 ' + secs + ' s</span>' +
          '<span>模式 ' + (data.mode === 'real' ? '真实后端' : '退化模式') + '</span>' +
          (data.truncated ? '<span class="warn">输出已截断</span>' : '') +
          '<span style="flex:1"></span>' +
          '<button class="lc-copy" id="lcBack">← 看代码</button>' +
          '<button class="lc-copy" id="lcCopyOut">复制输出</button>' +
        '</div>' +
        (data.stdout
          ? '<pre>' + esc(data.stdout) + '</pre>'
          : '<pre style="color:#8a93a8">（stdout 无输出）</pre>') +
        (data.stderr ? '<pre class="err">' + esc(data.stderr) + '</pre>' : '');
      var cp = box.querySelector('#lcCopyOut');
      if (cp) cp.addEventListener('click', function () { copy([data.stdout, data.stderr].filter(Boolean).join('\n'), '已复制输出'); });
      var back = box.querySelector('#lcBack');
      var wrap = mask.querySelector('#lcCodeWrap');
      if (wrap) wrap.style.display = 'none';
      box.style.margin = '12px';
      body.scrollTop = 0;
      if (back) back.addEventListener('click', function () {
        box.style.display = 'none';
        if (wrap) wrap.style.display = '';
        body.scrollTop = 0;
      });
    }

    if (runBtn) {
      runBtn.addEventListener('click', function () {
        if (running) return;
        running = true;
        runBtn.disabled = true;
        var old = runBtn.textContent;
        runBtn.textContent = '运行中…';
        var mode = modeSel ? modeSel.value : 'fast';
        var pending = mask.querySelector('#lcOut');
        if (pending) pending.remove();
        var wrap0 = mask.querySelector('#lcCodeWrap');
        if (wrap0) wrap0.style.display = 'none';
        var box0 = document.createElement('div');
        box0.className = 'lc-out';
        box0.id = 'lcOut';
        box0.style.margin = '12px';
        box0.innerHTML = '<div class="lc-out-head"><span class="warn">⏳ 运行中…</span>' +
          '<span>模式 ' + (mode === 'real' ? '真实后端（首次加载模型，约 20–60s）' : '退化模式') + '</span></div>' +
          '<pre style="color:#64748b">脚本已启动，等待 stdout…（上限 180s，超时会被终止）</pre>';
        body.appendChild(box0);
        body.scrollTop = 0;
        fetch('/api/lab-run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p: rel, mode: mode }),
          signal: AbortSignal.timeout(200000),
        })
          .then(function (r) { return r.json(); })
          .then(function (d) {
            if (!d.ok && d.error && !d.stdout && !d.stderr) {
              renderOut({ ok: false, code: -1, ms: 0, mode: mode, stdout: '', stderr: d.error });
            } else {
              renderOut(d);
            }
          })
          .catch(function (err) {
            renderOut({ ok: false, code: -1, ms: 0, mode: mode, stdout: '', stderr: '请求失败：' + err.message });
          })
          .finally(function () {
            running = false;
            runBtn.disabled = false;
            runBtn.textContent = old;
          });
      });
    }

    // ?code=xxx&run=1 打开即自动跑一遍，方便把“跑给你看”的链接直接发人
    try {
      var q = new URLSearchParams(window.location.search);
      if (runBtn && q.get('run') === '1' && q.get('code') === rel) setTimeout(function () { runBtn.click(); }, 300);
    } catch (e) {}
  }

  function buildBlock(items) {
    var box = document.createElement('div');
    box.className = 'lc-block';
    var head = document.createElement('div');
    head.className = 'lc-head';
    head.innerHTML = '<span>⌨ 配套代码</span><span class="lc-note">本机真实文件 · 点开可直接看、可复制运行</span>';
    box.appendChild(head);
    var chips = document.createElement('div');
    chips.className = 'lc-chips';
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.className = 'lc-chip';
      b.title = it.p;
      b.innerHTML = '<span>' + esc(it.p.split('/').pop()) + '</span><small>' + esc(it.d || '') + '</small>';
      b.addEventListener('click', function () { openDialog(it.p, it.d); });
      chips.appendChild(b);
    });
    box.appendChild(chips);
    return box;
  }

  function mount() {
    if (document.documentElement.dataset.lcMounted === '1') return;
    document.documentElement.dataset.lcMounted = '1';
    var page = (location.pathname.split('/').pop() || 'index.html');
    var pages = MAP[page];
    if (!pages) return;
    injectCss();
    Object.keys(pages).forEach(function (pid) {
      var panel = document.getElementById(pid);
      if (!panel) return;
      var docBody = panel.querySelector('.doc-body');
      if (!docBody) return;
      var items = pages[pid];
      var jump = document.createElement('button');
      jump.className = 'jump';
      jump.textContent = '⌨ 看配套代码';
      jump.addEventListener('click', function () {
        var block = docBody.querySelector('.lc-block');
        if (block) block.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      docBody.appendChild(jump);
      docBody.appendChild(buildBlock(items));
    });

    // 深链接：/ai-lab/stage2.html?code=local-lab/demo_rag.py 直接弹开该文件
    var want = new URLSearchParams(location.search).get('code');
    if (want) openDialog(want, '');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})();
