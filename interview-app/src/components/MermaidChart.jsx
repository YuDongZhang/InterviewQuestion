import React, { useEffect, useRef, useState, useCallback } from 'react';

// mermaid 体积较大，按需动态加载，避免拖慢首屏
let mermaidPromise = null;
const loadMermaid = () => {
  if (!mermaidPromise) {
    mermaidPromise = import('mermaid').then((mod) => {
      const mermaid = mod.default || mod;
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'loose',
        theme: 'base',
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif',
        themeVariables: {
          background: '#ffffff',
          primaryColor: '#eaf0ff',
          primaryBorderColor: '#4a67e8',
          primaryTextColor: '#111a2e',
          lineColor: '#7b8aa3',
          secondaryColor: '#f4f7fe',
          tertiaryColor: '#eaf3fd',
          fontSize: '16px',
          clusterBkg: '#f7f9fd',
          clusterBorder: '#cbd6e8',
          edgeLabelBackground: '#ffffff',
          noteBkgColor: '#fffbea',
          noteBorderColor: '#f0d38a',
          actorBkg: '#eaf0ff',
          actorBorder: '#4a67e8',
          actorTextColor: '#111a2e',
          actorFontSize: 17,
          signalColor: '#4a67e8',
          signalTextColor: '#111a2e',
          messageFontSize: 16,
          noteFontSize: 15,
          labelBoxBkgColor: '#eaf0ff',
        },
        // useMaxWidth: false —— 让 SVG 按自然尺寸输出，再由下面的 fit() 按容器等比放大，
        // 否则 mermaid 会把 svg 锁死在自然宽度，宽屏上显得很小
        flowchart: {
          curve: 'basis',
          htmlLabels: true,
          padding: 12,
          wrappingWidth: 320,
          nodeSpacing: 34,
          rankSpacing: 52,
          useMaxWidth: false,
        },
        sequence: {
          actorMargin: 26,
          boxMargin: 12,
          messageMargin: 36,
          mirrorActors: false,
          wrap: true,
          width: 178,
          diagramMarginX: 8,
          diagramMarginY: 16,
          useMaxWidth: false,
        },
      });
      return mermaid;
    });
  }
  return mermaidPromise;
};

// mermaid.render 会往 document 里塞临时节点，多个实例同时跑会互相干扰，
// 而且 AI 课程一页有 166 张图，全量并发会把主线程堵十几秒。排队串行执行。
let renderTail = Promise.resolve();
const queueRender = (fn) => {
  const job = renderTail.then(fn, fn);
  renderTail = job.catch(() => {});
  return job;
};

// 放大区间：小图最多放到 2.2 倍，宽图最少缩到 0.85 倍；同时限制最大高度，避免窄图被拉成一长条
const MAX_SCALE = 2.2;
const MIN_SCALE = 0.85;
const MAX_HEIGHT = 1000;

const readSize = (svg) => {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width && vb.height) return { w: vb.width, h: vb.height };
  const rect = svg.getBoundingClientRect();
  return { w: rect.width, h: rect.height };
};

let seq = 0;

const MermaidChart = ({ code }) => {
  const holderRef = useRef(null);
  const zoomRef = useRef(null);
  const chartRef = useRef(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(false);
  const [ready, setReady] = useState(false);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');

  // 按容器可用宽度等比缩放 svg（含字号一起放大）
  const fit = useCallback((scope) => {
    const box = scope || holderRef.current;
    const svg = box?.querySelector('svg');
    if (!box || !svg) return;
    const { w, h } = readSize(svg);
    const avail = box.clientWidth;
    if (!w || !avail) return;
    let scale = Math.min(Math.max(avail / w, MIN_SCALE), MAX_SCALE);
    // 高度兜底：竖长的图别被拉到一米高
    if (h * scale > MAX_HEIGHT) scale = Math.max(MAX_HEIGHT / h, 0.5);
    svg.style.maxWidth = 'none';
    svg.style.width = `${Math.round(w * scale)}px`;
    svg.style.height = `${Math.round(h * scale)}px`;
  }, []);

  // 屏外的图先不画：只占一个占位高度，滚到附近再真正解析 + 出图。
  // jsdom（校验脚本）没有 IntersectionObserver，直接当「已可见」走原路径。
  useEffect(() => {
    if (near) return undefined;
    const box = chartRef.current;
    if (!box || typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '600px 0px' }
    );
    io.observe(box);
    return () => io.disconnect();
  }, [near]);

  useEffect(() => {
    if (!near) return undefined;
    let cancelled = false;
    setLoading(true);
    setError('');

    queueRender(() => {
      if (cancelled) return Promise.resolve(null);
      return loadMermaid().then(async (mermaid) => {
        const id = `mermaid-svg-${++seq}`;
        const { svg } = await mermaid.render(id, code);
        return svg;
      });
    })
      .then((svg) => {
        if (cancelled || !svg || !holderRef.current) return;
        holderRef.current.innerHTML = svg;
        setLoading(false);
        setReady(true);
        // 等布局稳定后再量
        requestAnimationFrame(() => fit());
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err?.message || '图表渲染失败');
        setLoading(false);
        setReady(true);
      });

    return () => {
      cancelled = true;
    };
  }, [near, code, fit]);

  // 窗口尺寸变化时重新适配
  useEffect(() => {
    const onResize = () => {
      fit();
      if (zoom) fit(zoomRef.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fit, zoom]);

  // 容器宽度变化时也要重新适配：小标题折叠 / 展开、目录层数变化都会改变可用宽度。
  // 只靠 window resize 兜不住这些情况（折叠时容器宽度是 0，得等展开后再量一次）。
  useEffect(() => {
    const box = holderRef.current;
    if (!box || typeof ResizeObserver === 'undefined') return undefined;
    let lastW = 0;
    const ro = new ResizeObserver(() => {
      const w = box.clientWidth;
      if (!w || w === lastW) return;
      lastW = w;
      fit();
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [fit]);

  // 全屏查看：按视口把图铺到最大
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setZoom(false);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    const inner = zoomRef.current;
    const source = holderRef.current?.querySelector('svg');
    if (inner && source) {
      inner.innerHTML = '';
      const clone = source.cloneNode(true);
      clone.removeAttribute('style');
      inner.appendChild(clone);
      const { w, h } = readSize(clone);
      const scale = Math.min((window.innerWidth * 0.92) / w, (window.innerHeight * 0.84) / h, 2.6);
      clone.style.maxWidth = 'none';
      clone.style.width = `${Math.round(w * scale)}px`;
      clone.style.height = `${Math.round(h * scale)}px`;
    }

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [zoom]);

  if (error) {
    return (
      <div className="mermaid-chart mermaid-chart-error">
        <div className="mermaid-error-title">图表渲染失败</div>
        <pre className="mermaid-error-code">{code}</pre>
        <div className="mermaid-error-msg">{error}</div>
      </div>
    );
  }

  return (
    <>
      <div
        ref={chartRef}
        className={`mermaid-chart${ready ? '' : ' is-pending'}`}
        onClick={() => !loading && setZoom(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !loading) setZoom(true);
        }}
        title="点击放大查看"
      >
        {loading && (
          <div className="mermaid-loading">
            {near ? '图表绘制中…' : '滚动到此处时绘制'}
          </div>
        )}
        <div ref={holderRef} className="mermaid-canvas" />
        {!loading && (
          <div className="mermaid-hint">
            {/④/.test(code)
              ? '读法：从左到右，换行接续 · 点击图片可全屏放大'
              : '点击图片可全屏放大'}
          </div>
        )}
      </div>

      {zoom && (
        <div className="mermaid-zoom" onClick={() => setZoom(false)}>
          <div ref={zoomRef} className="mermaid-zoom-inner" />
          <div className="mermaid-zoom-hint">点击任意处或按 Esc 关闭</div>
        </div>
      )}
    </>
  );
};

export default MermaidChart;
