import React, { useEffect, useMemo, useRef, useState } from 'react';
import MarkdownView from './MarkdownView';

// 一节的真实高度中位数约 5780px ≈ 正文字符数 × 1.8（实测 135 节拟合）。
// 屏外正文还没挂载时用它撑高度，滚动条比例、#sec 锚点落点才不会跳。
const estimateHeight = (it) => {
  const chars = (it.answer || '').length + (it.detail || '').length;
  return Math.max(600, Math.min(16000, Math.round(chars * 1.8)));
};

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

// 展开 / 收起后让 mermaid 按新宽度重新适配一次
const nudgeLayout = () => {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new window.Event('resize'))));
};

const AiCourseView = ({ items = [] }) => {
  const chapters = useMemo(() => groupByChapter(items), [items]);
  const [activeSeq, setActiveSeq] = useState(items[0]?.seq || '');
  // 哪些「章」被收起（按章标题记）。章收起＝整章只剩一行标题
  const [closedChapters, setClosedChapters] = useState({});
  // 哪些小节被收起。默认全展开，先看得到内容
  const [closedSections, setClosedSections] = useState({});
  // 广播给正文里的小标题：{ open, n }，n 变一次就执行一次
  const [foldCommand, setFoldCommand] = useState(null);
  // 单节级别的「把这一节里的标题全展开」：{ [seq]: n }，n 变一次就展开一次
  const [sectionOpenAll, setSectionOpenAll] = useState({});
  const foldSeq = useRef(0);
  const mainRef = useRef(null);
  const tocRef = useRef(null);
  // 只挂载滚到附近的正文。135 节全量挂载会一次性造 4 万+ DOM 节点（约 1 秒长任务），
  // 屏外只留等高占位；jsdom（端到端校验）没有 IntersectionObserver，就全量挂载。
  const [extraMounted, setExtraMounted] = useState({});

  // 首屏先挂前两节；带锚点进来时把目标那一节也提前挂上，
  // 否则 #demo-xxx 找不到元素（#sec-xxx 只有头也能滚，但正文要尽快跟上）。
  // 这是 items 的纯函数，直接在渲染期算，不必用 effect 触发二次渲染。
  const baseMounted = useMemo(() => {
    const seed = {};
    if (!items.length) return seed;
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    const sec = /^#sec-(\d+-\d+)$/.exec(hash);
    const demo = /^#demo-([\w-]+)$/.exec(hash);
    if (typeof IntersectionObserver === 'undefined') {
      items.forEach((it) => { seed[it.seq] = true; });
    } else {
      items.slice(0, 2).forEach((it) => { seed[it.seq] = true; });
    }
    if (sec) seed[sec[1]] = true;
    if (demo) {
      const hit = items.find((it) => (it.detail || '').includes('```demo-' + demo[1]));
      if (hit) seed[hit.seq] = true;
    }
    return seed;
  }, [items]);
  const mountedBodies = useMemo(
    () => ({ ...baseMounted, ...extraMounted }),
    [baseMounted, extraMounted]
  );

  // 滚到附近再挂正文；挂过一次就留在 DOM 里，避免反复卸载重建 WebGL / mermaid。
  useEffect(() => {
    if (!items.length || typeof IntersectionObserver === 'undefined') return undefined;
    const sections = [...(mainRef.current?.querySelectorAll('[data-seq]') || [])];
    const io = new IntersectionObserver(
      (entries) => {
        const hits = entries.filter((e) => e.isIntersecting).map((e) => e.target.dataset.seq).filter(Boolean);
        if (hits.length) {
          setExtraMounted((prev) => {
            const next = { ...prev };
            let changed = false;
            hits.forEach((s) => { if (!next[s]) { next[s] = true; changed = true; } });
            return changed ? next : prev;
          });
        }
        entries.forEach((e) => { if (e.isIntersecting) io.unobserve(e.target); });
      },
      { rootMargin: '1000px 0px' }
    );
    sections.forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [items]);

  const allOpen =
    items.every((it) => !closedSections[it.seq]) &&
    chapters.every((ch) => !closedChapters[ch.title]);

  const chapterOf = (seq) => chapters.find((ch) => ch.items.some((it) => it.seq === seq))?.title;

  // 展开某节时，先确保它所在的章是打开的，否则点开也看不见
  const openChapterOf = (seq) => {
    const title = chapterOf(seq);
    if (!title) return;
    setClosedChapters((s) => {
      if (!s[title]) return s;
      const next = { ...s };
      delete next[title];
      return next;
    });
  };

  const openInnerHeadings = (seq) => {
    setSectionOpenAll((s) => ({ ...s, [seq]: (s[seq] || 0) + 1 }));
  };

  const toggleChapter = (title) => {
    setClosedChapters((s) => {
      const next = { ...s };
      if (next[title]) delete next[title];
      else next[title] = true;
      return next;
    });
    nudgeLayout();
  };

  const toggleSection = (seq) => {
    const reopening = !!closedSections[seq];
    setClosedSections((s) => {
      const next = { ...s };
      if (next[seq]) delete next[seq];
      else next[seq] = true;
      return next;
    });
    // 展开整节时，把这一节里的 ## / ### 也一起展开——不这样的话点开还是一屏标题
    if (reopening) {
      openChapterOf(seq);
      openInnerHeadings(seq);
    }
    nudgeLayout();
  };

  const toggleAll = () => {
    const nextOpen = !allOpen;
    const next = {};
    const nextChapters = {};
    if (!nextOpen) {
      items.forEach((it) => { next[it.seq] = true; });
      chapters.forEach((ch) => { nextChapters[ch.title] = true; });
    }
    setClosedSections(next);
    setClosedChapters(nextChapters);
    // 折叠命令要广播到每一节正文，所以这时把屏外未挂载的也补齐
    setExtraMounted((prev) => {
      const all = { ...prev };
      items.forEach((it) => { all[it.seq] = true; });
      return all;
    });
    // 用递增序号而不是时间戳：同一毫秒内连点两次也要能触发
    foldSeq.current += 1;
    setFoldCommand({ open: nextOpen, n: foldSeq.current });
    nudgeLayout();
  };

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

  // 支持 #sec-0-3 这种直达链接：目标节若已收起，先展开再滚过去
  useEffect(() => {
    const m = /^#sec-(\d+-\d+)$/.exec(typeof window !== 'undefined' ? window.location.hash : '');
    if (!m) return;
    const el = mainRef.current?.querySelector(`[data-seq="${m[1]}"]`);
    if (el) {
      setClosedSections((s) => {
        if (!s[m[1]]) return s;
        const next = { ...s };
        delete next[m[1]];
        return next;
      });
      setActiveSeq(m[1]);
      openChapterOf(m[1]);
      openInnerHeadings(m[1]);
      requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
    }
  }, [items]);

  // 支持 #demo-kv 这种直达某个演示的链接：先展开它所在的节，再滚过去
  // 只执行一次：滚动会触发视口内的演示重渲染，而 items 每次重渲染都是新引用，
  // 不加这个闸门会变成「渲染 → 滚动 → 渲染」的死循环
  const demoHashDone = useRef(false);
  useEffect(() => {
    if (demoHashDone.current) return;
    const m = /^#demo-([\w-]+)$/.exec(typeof window !== 'undefined' ? window.location.hash : '');
    if (!m) return;
    const el = mainRef.current?.querySelector(`#demo-${m[1]}`);
    if (!el) return;
    demoHashDone.current = true;
    const seq = el.closest('[data-seq]')?.getAttribute('data-seq');
    if (seq) {
      setClosedSections((s) => {
        if (!s[seq]) return s;
        const next = { ...s };
        delete next[seq];
        return next;
      });
      setActiveSeq(seq);
      openChapterOf(seq);
      openInnerHeadings(seq);
    }
    // 演示是 SVG，等一帧布局稳定再滚，否则 scrollIntoView 会停在偏上一点的位置
    setTimeout(() => el.scrollIntoView({ block: 'start' }), 160);
    // 屏外正文是按需挂载的：目标节还没挂上时要再试，否则 #demo-xxx 会落到空处
  }, [items, mountedBodies]);

  const jumpTo = (seq) => {
    const el = mainRef.current?.querySelector(`[data-seq="${seq}"]`);
    if (!el) return;
    setClosedSections((s) => {
      if (!s[seq]) return s;
      const next = { ...s };
      delete next[seq];
      return next;
    });
    setActiveSeq(seq);
    openChapterOf(seq);
    openInnerHeadings(seq);
    requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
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
            按顺序读，每节配一张能点、能拖、会动的图。先看懂概念，再谈实现。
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
          <button type="button" className="toc-fold-all" onClick={toggleAll}>
            {allOpen ? '全部收起' : '全部展开'}
          </button>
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
        {chapters.map((ch) => {
          const chClosed = !!closedChapters[ch.title];
          return (
            <section className={`course-chapter${chClosed ? ' is-closed' : ''}`} key={ch.title}>
              {/* 章标题也能收：整章只剩这一行，扫目录时更快 */}
              <header
                className="course-chapter-head"
                role="button"
                tabIndex={0}
                aria-expanded={!chClosed}
                title={chClosed ? '点标题展开这一章' : '点标题收起这一章'}
                onClick={() => toggleChapter(ch.title)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleChapter(ch.title);
                  }
                }}
              >
                <span className="course-caret" aria-hidden="true" />
                <h2 className="course-chapter-title">{ch.title}</h2>
                <span className="course-chapter-count">{ch.items.length} 节</span>
                <button
                  type="button"
                  className="fold-pill course-chapter-pill"
                  aria-expanded={!chClosed}
                  aria-label={`${chClosed ? '展开' : '收起'}「${ch.title}」`}
                  title={chClosed ? '展开这一章' : '收起这一章'}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleChapter(ch.title);
                  }}
                >
                  {chClosed ? '展开' : '收起'}
                  <span className="fold-pill-caret" aria-hidden="true" />
                </button>
              </header>
              <div className="course-chapter-body" hidden={chClosed}>
                {ch.items.map((it) => {
                  const closed = !!closedSections[it.seq];
                  return (
                    <section
                      className={`course-section${closed ? ' is-closed' : ''}`}
                      key={it.seq}
                      data-seq={it.seq}
                      style={{ containIntrinsicSize: `auto ${estimateHeight(it)}px` }}
                    >
                      <header
                        className="course-section-head"
                        role="button"
                        tabIndex={0}
                        aria-expanded={!closed}
                        title={closed ? '点标题展开这一节' : '点标题收起这一节'}
                        onClick={() => toggleSection(it.seq)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            toggleSection(it.seq);
                          }
                        }}
                      >
                        <span className="course-caret" aria-hidden="true" />
                        <span className="course-section-seq">{it.seq}</span>
                        <h3>{it.question}</h3>
                        {/* 标题行整体可点，这一枚是给「不知道该点哪」的人看的明示按钮 */}
                        <button
                          type="button"
                          className="fold-pill course-section-pill"
                          aria-expanded={!closed}
                          aria-label={`${closed ? '展开' : '收起'}「${it.question}」`}
                          title={closed ? '展开这一节' : '收起这一节'}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSection(it.seq);
                          }}
                        >
                          {closed ? '展开' : '收起'}
                          <span className="fold-pill-caret" aria-hidden="true" />
                        </button>
                      </header>
                      {/* 屏外只留等高占位；滚到附近才挂正文。已挂过的用 hidden 收起，
                          避免反复卸载重建 WebGL 上下文和 mermaid 图 */}
                      {mountedBodies[it.seq] ? (
                        <div className="course-section-body" hidden={closed}>
                          <div className="course-section-meta">
                            {it.level && <span className={`course-tag tag-${it.level}`}>{it.level}</span>}
                            {it.prereq && <span className="course-prereq">前置 · {it.prereq}</span>}
                          </div>
                          {it.answer && (
                            <div className="course-lead">
                              <MarkdownView>{it.answer}</MarkdownView>
                            </div>
                          )}
                          <MarkdownView
                            collapsible
                            foldCommand={foldCommand}
                            openAllSignal={sectionOpenAll[it.seq] || 0}
                          >{it.detail}</MarkdownView>
                        </div>
                      ) : (
                        <div className="course-section-placeholder" style={{ height: estimateHeight(it) }}>
                          <span>本节内容将在滚动到附近时展开</span>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            </section>
          );
        })}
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
