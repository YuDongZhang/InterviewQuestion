/* 把所有 kotlin 条目的 mermaid 图集中渲染，并把每张图的尺寸/错误回写到 #stats，供 --dump-dom 抓取 */
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
const css = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
const kb = JSON.parse(fs.readFileSync(path.join(root, 'src/data/knowledge.json'), 'utf8'));
const mermaidJs = path.join(root, 'node_modules/mermaid/dist/mermaid.min.js');

const only = process.argv[2];
let html = '';
let n = 0;
const meta = [];
for (const item of kb.kotlin) {
  if (only && !only.split(',').includes(item.seq)) continue;
  const re = /```mermaid\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(item.detail))) {
    n++;
    meta.push({ n, seq: item.seq, code: m[1].trim() });
    html += `<div class="figcase"><div class="figtitle" id="t${n}">#${n} ${item.seq}</div>
      <div class="mermaid-chart" id="fig${n}"><div class="mermaid">${m[1].trim().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</div></div></div>`;
  }
}

const out = path.join(root, '.tmp-kotlin-figs.html');
fs.writeFileSync(out, `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<style>${css}</style>
<style>
body{height:auto;overflow:auto;background:#f8fafc;margin:0;}
.wrap{padding:1rem;max-width:900px;margin:0 auto;}
.figcase{background:#fff;border:1px solid #e2e8f0;border-radius:8px;padding:10px;margin-bottom:14px;}
.figtitle{font:600 12px/1.6 -apple-system,sans-serif;color:#64748b;margin-bottom:6px;}
.mermaid-chart{background:#fff;border:1px solid #eef2f7;border-radius:6px;padding:10px;width:fit-content;margin:0 auto;}
</style>
<script src="file://${mermaidJs.replace(/\\/g, '/')}"></script>
</head><body><div class="wrap">${html}</div>
<div id="stats" style="display:none"></div>
<script>
mermaid.initialize({
  startOnLoad:false, securityLevel:'loose', theme:'base',
  fontFamily:'-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
  themeVariables:{background:'#ffffff',primaryColor:'#eaf0ff',primaryBorderColor:'#4a67e8',primaryTextColor:'#111a2e',lineColor:'#7b8aa3',fontSize:'16px',clusterBkg:'#f7f9fd',clusterBorder:'#cbd6e8',edgeLabelBackground:'#ffffff'},
  flowchart:{curve:'basis',htmlLabels:true,padding:12,wrappingWidth:320,nodeSpacing:34,rankSpacing:52,useMaxWidth:false},
  sequence:{actorMargin:26,boxMargin:12,messageMargin:36,mirrorActors:false,wrap:true,width:178,actorFontSize:17,messageFontSize:16},
});
(async function(){
  const res = [];
  const els = [...document.querySelectorAll('.mermaid')];
  for (let i = 0; i < els.length; i++) {
    const el = els[i];
    const code = el.textContent;
    await new Promise(function(r){ requestAnimationFrame(function(){ requestAnimationFrame(r); }); });
    const box = el.parentElement;
    const id = 'fig' + (i + 1);
    try {
      const { svg } = await mermaid.render(id + '_svg', code);
      box.innerHTML = svg;
      const s = box.querySelector('svg');
      const w = Math.round(s.getBoundingClientRect().width);
      const h = Math.round(s.getBoundingClientRect().height);
      // 取第一个 node label 的实际字号
      const label = s.querySelector('foreignObject div, text');
      const fs2 = label ? parseFloat(getComputedStyle(label).fontSize) : 0;
      res.push({ id, w, h, font: Math.round(fs2), textLen: (s.textContent || '').replace(/\s+/g, '').length });
      var t = document.getElementById('t' + (i + 1)); if (t) t.textContent += ' ' + w + 'x' + h + ' f' + Math.round(fs2 || 0);
    } catch (e) {
      box.innerHTML = '<b style="color:#c00">FAILED: ' + (e.message || '').split('\n')[0] + '</b>';
      res.push({ id, err: (e.message || '').split('\n')[0].slice(0, 100) });
    }
  }
  document.title = 'DONE ' + res.length;
  window.__done = true;
})();
</script></body></html>`, 'utf8');
console.log('written', out, n, 'figs');
