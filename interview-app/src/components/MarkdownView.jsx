import React from 'react';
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

// 统一 markdown 渲染入口：GFM + ```mermaid 图表 + ```demo-xxx 3D 演示
const MarkdownView = ({ children, className = '' }) => (
  <div className={`markdown-body ${className}`.trim()}>
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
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
      }}
    >
      {children || ''}
    </ReactMarkdown>
  </div>
);

export default MarkdownView;
