import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import MermaidChart from './MermaidChart';

const isMermaid = (className) => /language-mermaid/.test(className || '');

const getCodeText = (node) => {
  const raw = node?.props?.children;
  if (Array.isArray(raw)) return raw.join('');
  return String(raw ?? '');
};

// 统一 markdown 渲染入口：支持 GFM，并把 ```mermaid 代码块换成真实图表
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
          return <pre>{preChildren}</pre>;
        },
      }}
    >
      {children || ''}
    </ReactMarkdown>
  </div>
);

export default MarkdownView;
