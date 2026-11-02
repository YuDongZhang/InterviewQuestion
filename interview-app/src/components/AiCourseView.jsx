import React, { useEffect, useMemo, useRef, useState } from 'react';
import MarkdownView from './MarkdownView';

// 把扁平的条目按 chapter 分组，保持原始顺序
const groupByChapter = (items) => {
  const out = [];
  let cur = null;
  for (const it of items) {
    const title = it.chapter || '未分章';
    if (!cur || cur.title !== title) {
      cur = { title, items: [] };
      out.push(cur);
    }
    cur.items.push(it);
  }
  return out;
};

const AiCourseView = ({ items = [] }) => {
  const chapters = useMemo(() => groupByChapter(items), [items]);
  const [activeSeq, setActiveSeq] = useState(items[0]?.seq || '');
  const mainRef = useRef(null);
  const tocRef = useRef(null);

  // 滚动时高亮目录里当前这一节。滚动发生在 .main-content 上，
  // 所以观察者的 root 必须是视口（传元素反而算不准）
  useEffect(() => {
    if (!items.length) return undefined;
    // 老浏览器 / jsdom 里没有 IntersectionObserver，退化成不高亮
    if (typeof IntersectionObserver === 'undefined') return undefined;

    const sections = [...(mainRef.current?.querySelectorAll('[data-seq]') || [])];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSeq(visible[0].target.dataset.seq);
      },
      { rootMargin: '-8% 0px -72% 0px', threshold: 0 },
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, [items]);

  // 支持 #sec-0-3 这种直达链接
  useEffect(() => {
    const m = /^#sec-(\d+-\d+)$/.exec(typeof window !== 'undefined' ? window.location.hash : '');
    if (!m) return;
    const el = mainRef.current?.querySelector(`[data-seq="${m[1]}"]`);
    if (el) {
      requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
      setActiveSeq(m[1]);
    }
  }, [items]);

  const jumpTo = (seq) => {
    const el = mainRef.current?.querySelector(`[data-seq="${seq}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const backToToc = () => {
    tocRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const totalChars = useMemo(
    () => items.reduce((s, x) => s + (x.detail || '').length, 0),
    [items],
  );

  if (!items.length) {
    return (
      <div className="course-empty">
        <h2>AI 课程还没开始写</h2>
        <p>用 scripts/ai/ 下的流水线把内容合并进来，这里就会自动出现。</p>
      </div>
    );
  }

  return (
    <div className="course-view">
      <header className="course-head">
        <div>
          <div className="course-kicker">知识学习 · 不是面试题</div>
          <h1>AI · 从入门到精通</h1>
          <p className="course-sub">
            按顺序读，每节配一张能拖着转的 3D 图。先看懂概念，再谈实现。
          </p>
        </div>
        <div className="course-stats">
          <span><b>{chapters.length}</b> 章</span>
          <span><b>{items.length}</b> 节</span>
          <span><b>{(totalChars / 10000).toFixed(1)}</b> 万字</span>
        </div>
      </header>

      <nav className="course-toc" aria-label="课程目录" ref={tocRef}>
        <div className="toc-head">
          <span className="toc-title">本节目录</span>
          <span className="toc-hint">点标题直接跳过去</span>
        </div>
        <div className="toc-grid">
          {chapters.map((ch) => (
            <div className="toc-group" key={ch.title}>
              <div className="toc-chapter">{ch.title}</div>
              <div className="toc-items">
                {ch.items.map((it) => (
                  <button
                    type="button"
                    key={it.seq}
                    className={`toc-item ${activeSeq === it.seq ? 'active' : ''}`}
                    onClick={() => jumpTo(it.seq)}
                    title={it.question}
                  >
                    <span className="toc-seq">{it.seq}</span>
                    <span className="toc-label">{it.question}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <article className="course-main" ref={mainRef}>
        {chapters.map((ch) => (
          <section className="course-chapter" key={ch.title}>
            <h2 className="course-chapter-title">{ch.title}</h2>
            {ch.items.map((it) => (
              <section className="course-section" key={it.seq} data-seq={it.seq}>
                <header className="course-section-head">
                  <span className="course-section-seq">{it.seq}</span>
                  <h3>{it.question}</h3>
                </header>
                <div className="course-section-meta">
                  {it.level && <span className={`course-tag tag-${it.level}`}>{it.level}</span>}
                  {it.prereq && <span className="course-prereq">前置 · {it.prereq}</span>}
                </div>
                {it.answer && (
                  <div className="course-lead">
                    <MarkdownView>{it.answer}</MarkdownView>
                  </div>
                )}
                <MarkdownView>{it.detail}</MarkdownView>
              </section>
            ))}
          </section>
        ))}
        <footer className="course-foot">
          当前进度：第 {chapters.length} 章 / 全课 16 章。后面章节按大纲顺序补。
        </footer>
      </article>

      <button type="button" className="course-back-toc" onClick={backToToc} title="回到目录">
        ↑ 目录
      </button>
    </div>
  );
};

export default AiCourseView;
