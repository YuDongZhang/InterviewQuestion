import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MermaidChart from './MermaidChart';
import ConceptDemo from './concepts/ConceptDemo';

const isMermaid = (className) => /language-mermaid/.test(className || '');

// ```demo-gradient 这类代码块会被换成真实的 three.js 演示
const getDemoId = (className) => {
  const m = /language-demo-([\w-]+)/.exec(className || '');
  return m ? m[1] : null;
};

const getCodeText = (node) => {
  const raw = node?.props?.children;
  if (Array.isArray(raw)) return raw.join('');
  return String(raw ?? '');
};

const MD_COMPONENTS = {
  pre({ children: preChildren }) {
    const child = React.Children.toArray(preChildren)[0];
    const className = child?.props?.className || '';
    if (isMermaid(className)) {
      return <MermaidChart code={getCodeText(child).replace(/\n$/, '')} />;
    }
    const demoId = getDemoId(className);
    if (demoId) {
      return <ConceptDemo id={demoId} />;
    }
    return <pre>{preChildren}</pre>;
  },
};

const MarkdownCore = ({ text }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>
    {text || ''}
  </ReactMarkdown>
);

// 标题里的行内代码 / 加重要照常渲染，但不该被 <p> 包起来
const InlineMarkdown = ({ text }) => (
  <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ p: ({ children }) => <>{children}</> }}>
    {text || ''}
  </ReactMarkdown>
);

const FENCE_RE = /^\s*(`{3,}|~{3,})/;
const HEADING_RE = /^\s*(#{2,3})\s+(.*)$/;

// 按 ## / ### 把正文切成「标题 + 正文」块，好让每个小标题单独折叠。
// 代码围栏里的 # 只是注释，不能当标题，所以要跟踪围栏状态。
const splitByHeading = (md) => {
  const lines = String(md || '').split('\n');
  const blocks = [];
  let cur = { level: 0, title: '', body: [] };
  let fence = '';

  for (const line of lines) {
    const fm = FENCE_RE.exec(line);
    if (fm) {
      const mark = fm[1][0];
      if (!fence) fence = mark;
      else if (fence === mark) fence = '';
      cur.body.push(line);
      continue;
    }

    if (!fence) {
      const hm = HEADING_RE.exec(line);
      if (hm) {
        if (cur.level || cur.body.join('').trim()) blocks.push(cur);
        cur = { level: hm[1].length, title: hm[2].trim(), body: [] };
        continue;
      }
    }

    cur.body.push(line);
  }

  if (cur.level || cur.body.join('').trim()) blocks.push(cur);
  return blocks;
};

// 展开 / 收起后，mermaid 需要按新宽度重新适配一次。
// R3F 的 canvas 靠 ResizeObserver 自己会跟上，mermaid 只听 window resize。
const nudgeLayout = () => {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new window.Event('resize'))));
};

// 展开一个标题时，把它下面的子标题一起展开：点「展开」就该看到全部内容，
// 而不是展开 h2 之后还得逐个去点下面的 h3。
const descendantIndexes = (blocks, i) => {
  const out = [];
  const lv = blocks[i].level;
  for (let j = i + 1; j < blocks.length; j++) {
    const bl = blocks[j].level;
    if (!bl) continue;            // 无标题的正文块跟着父级走，不用管
    if (bl <= lv) break;          // 遇到同级或更高级，说明这一支结束了
    out.push(j);
  }
  return out;
};

// 统一 markdown 渲染入口：GFM + ```mermaid 图表 + ```demo-xxx 3D 演示
// collapsible=true 时，## / ### 小标题变成可折叠的头
// openAllSignal 变化一次 = 把这一篇里所有小标题都展开（整节展开时用）
const MarkdownView = ({ children, className = '', collapsible = false, foldCommand = null, openAllSignal = 0 }) => {
  const blocks = useMemo(() => (collapsible ? splitByHeading(children) : null), [children, collapsible]);

  // 记录「哪些块被收起了」，默认全展开——进来先看得到内容
  const [closed, setClosed] = useState({});

  // 目录上的「全部收起 / 全部展开」通过这个命令广播到每一处正文
  const commandSeq = foldCommand?.n || 0;
  useEffect(() => {
    if (!foldCommand || !blocks) return;
    const next = {};
    if (!foldCommand.open) blocks.forEach((b, i) => { if (b.level) next[i] = true; });
    setClosed(next);
    nudgeLayout();
  }, [commandSeq]);

  // 整节标题展开时，把这一节正文里的小标题也全部展开
  useEffect(() => {
    if (!openAllSignal || !blocks) return;
    setClosed({});
    nudgeLayout();
  }, [openAllSignal]);

  // open=false 只收起这一层；open=true 连同下面的子标题一起展开
  const setBlock = (i, open) => {
    setClosed((s) => {
      const next = { ...s };
      if (open) {
        delete next[i];
        descendantIndexes(blocks, i).forEach((j) => { delete next[j]; });
      } else {
        next[i] = true;
      }
      return next;
    });
    nudgeLayout();
  };

  // closed[i] 为真说明当前是收起的，点一下要展开（且连带子级）
  const toggle = (i) => setBlock(i, !!closed[i]);

  if (!blocks) {
    return (
      <div className={`markdown-body ${className}`.trim()}>
        <MarkdownCore text={children} />
      </div>
    );
  }

  return (
    <div className={`markdown-body md-split ${className}`.trim()}>
      {blocks.map((b, i) => {
        if (!b.level) {
          return <MarkdownCore key={`b-${i}`} text={b.body.join('\n')} />;
        }
        const open = !closed[i];
        const Head = b.level === 2 ? 'h2' : 'h3';
        // 底下还挂着子标题时，按钮写「展开全部」——点了确实会把子级一起打开
        const hasChild = descendantIndexes(blocks, i).length > 0;
        const openLabel = hasChild ? '展开全部' : '展开';
        return (
          <section className={`md-fold md-fold-l${b.level}${open ? '' : ' is-closed'}`} key={`h-${i}`}>
            <Head className="md-fold-head">
              <button
                type="button"
                className="md-fold-toggle"
                aria-expanded={open}
                onClick={() => toggle(i)}
              >
                <span className="md-fold-caret" aria-hidden="true" />
                <span className="md-fold-title">
                  <InlineMarkdown text={b.title} />
                </span>
              </button>
              {/* 标题右侧再挂一个文字按钮：光看左边的小箭头不容易反应到能点 */}
              <button
                type="button"
                className="fold-pill md-fold-pill"
                aria-expanded={open}
                aria-label={`${open ? '收起' : openLabel}「${b.title}」`}
                title={open ? '收起这一段' : hasChild ? '展开这一段（含下面的小标题）' : '展开这一段'}
                onClick={() => toggle(i)}
              >
                {open ? '收起' : openLabel}
                <span className="fold-pill-caret" aria-hidden="true" />
              </button>
            </Head>
            {/* 用 hidden 而不是卸载：3D 演示反复卸载会重建 WebGL 上下文，mermaid 也会重渲染 */}
            <div className="md-fold-body" hidden={!open}>
              <MarkdownCore text={b.body.join('\n')} />
            </div>
          </section>
        );
      })}
    </div>
  );
};

export default MarkdownView;
