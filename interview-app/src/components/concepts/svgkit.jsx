import { useEffect, useRef, useState } from 'react';

// 演示只在视口内跑：滚出屏幕、或者整节被收起（display:none）时自动停，省电也省 CPU
export const useInView = () => {
  const ref = useRef(null);
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((es) => setInView(es[0].isIntersecting), { threshold: 0.06 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView];
};

// 每帧回调一次 dt（秒）。jsdom 里没有 rAF 就不启动，首帧静态画面照样画出来
export const useTicker = (active, onTick) => {
  const cb = useRef(onTick);
  cb.current = onTick;
  useEffect(() => {
    if (!active) return undefined;
    if (typeof requestAnimationFrame !== 'function') return undefined;
    let raf = 0;
    let last = 0;
    const loop = (t) => {
      const dt = last ? Math.min(0.08, (t - last) / 1000) : 0.016;
      last = t;
      cb.current(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
};

// 固定种子的伪随机：每次刷新页面看到的散点一模一样，截图对比才有意义
export const makeRandom = (seed = 1) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

export const fmt = (v, digits = 2) => {
  if (!Number.isFinite(v)) return '∞';
  const a = Math.abs(v);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) return v.toExponential(1);
  return v.toFixed(digits);
};

// 把 [lo,hi] 线性映射到像素区间
export const scaleOf = (lo, hi, p0, p1) => (v) => p0 + ((v - lo) / (hi - lo)) * (p1 - p0);
