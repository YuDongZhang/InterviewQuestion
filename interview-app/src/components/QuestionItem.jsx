import React, { useState, useEffect, useRef } from 'react';
import MarkdownView from './MarkdownView';
import { marked } from 'marked';

const TOOLBAR_COLORS = [
  '#000000', '#434343', '#666666', '#999999',
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#0ea5e9', '#6366f1', '#a855f7', '#ec4899',
];

// 老数据是手写 HTML（<br> + 实体），新数据是 markdown，两种格式都要能正常显示
const HTML_TAG_RE = /<\/?(?:br|hr|p|div|span|b|strong|i|em|u|s|h[1-6]|ul|ol|li|table|thead|tbody|tr|td|th|caption|code|pre|blockquote|a|img|font|sub|sup)\b[^>]*>/i;
const MD_BLOCK_RE = /^\s{0,3}(?:#{1,6}\s|[-*+]\s|\d+\.\s|>\s|\|.*\|)/m;
const MD_INLINE_RE = /(\*\*[^*\n]+\*\*)|(`[^`\n]+`)/;

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const renderAnswerHtml = (text) => {
  if (!text) return '';
  // 已经是 HTML 的直接用（保持老数据表现不变）
  if (HTML_TAG_RE.test(text)) return text;
  // 看起来像 markdown 就按 markdown 渲染
  if (MD_BLOCK_RE.test(text) || MD_INLINE_RE.test(text)) {
    return marked.parse(text, { breaks: true, gfm: true });
  }
  return escapeHtml(text).replace(/\n/g, '<br>');
};

const QuestionItem = ({ data, onUpdate, onDelete, onInsert, isBatchMode, isSelected, onSelect }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState(data);
  const [showDetail, setShowDetail] = useState(false);
  const [showLab, setShowLab] = useState(false);
  const [showHeadings, setShowHeadings] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const answerRef = useRef(null);

  useEffect(() => {
    setEditData(data);
  }, [data]);

  useEffect(() => {
    if (isEditing && answerRef.current) {
      answerRef.current.innerHTML = renderAnswerHtml(editData.answer);
    }
  }, [isEditing]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.heading-dropdown-wrapper')) setShowHeadings(false);
      if (!e.target.closest('.color-dropdown-wrapper')) setShowColorPicker(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleOpen = () => {
    if (!isEditing && !isBatchMode) setIsOpen(!isOpen);
  };

  const toggleDetail = (e) => {
    e.stopPropagation();
    setShowDetail(!showDetail);
  };

  const toggleLab = (e) => {
    e.stopPropagation();
    setShowLab(!showLab);
  };

  const handleEditClick = (e) => {
    e.stopPropagation();
    setIsEditing(true);
    setIsOpen(true);
  };

  const handleSaveClick = (e) => {
    e.stopPropagation();
    const updatedData = { ...editData };
    if (answerRef.current) {
      updatedData.answer = answerRef.current.innerHTML;
    }
    onUpdate(updatedData);
    setIsEditing(false);
    setShowHeadings(false);
    setShowColorPicker(false);
  };

  const handleCancelClick = (e) => {
    e.stopPropagation();
    setEditData(data);
    setIsEditing(false);
    setShowHeadings(false);
    setShowColorPicker(false);
  };

  const handleDeleteClick = (e) => {
    e.stopPropagation();
    onDelete();
  };

  const handleInsertClick = (e) => {
    e.stopPropagation();
    onInsert();
  };

  const handleChange = (field, value) => {
    setEditData({ ...editData, [field]: value });
  };

  const execFormat = (command, value = null) => {
    answerRef.current?.focus();
    document.execCommand(command, false, value);
  };

  const looksLikeMarkdown = (text) => {
    return /^#{1,6}\s|^\s*[-*+]\s|^\s*\d+\.\s|^\s*>|```|\*\*.+\*\*|^\|.+\|/m.test(text);
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (text && looksLikeMarkdown(text)) {
      const converted = marked.parse(text, { breaks: true, gfm: true });
      document.execCommand('insertHTML', false, converted);
    } else if (html) {
      document.execCommand('insertHTML', false, html);
    } else if (text) {
      document.execCommand('insertText', false, text);
    }
  };

  return (
    <div
      className={`question-item ${isOpen ? 'open' : ''} ${isEditing ? 'editing' : ''} ${isBatchMode ? 'batch-mode' : ''}`}
      onClick={isBatchMode ? onSelect : toggleOpen}
    >
      <div className="question-header">
        {isBatchMode && (
          <div className="checkbox-wrapper">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={onSelect}
              onClick={(e) => e.stopPropagation()}
              className="batch-checkbox"
            />
          </div>
        )}

        {isEditing ? (
          <input
            className="edit-input title-input"
            value={editData.question}
            onChange={(e) => handleChange('question', e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder="输入题目..."
          />
        ) : (
          <>
            {data.seq && (
              <span className={`q-seq q-level-${data.level || 'default'}`}>{data.seq}</span>
            )}
            <h3 className="question-title">{data.question}</h3>
          </>
        )}

        {!isBatchMode && (
          <div className="header-controls">
            {!isEditing ? (
              <>
                <button className="icon-btn insert-btn" onClick={handleInsertClick} title="在下方插入新题">➕</button>
                <button className="icon-btn edit-btn" onClick={handleEditClick} title="编辑">✎</button>
                <button className="icon-btn delete-btn" onClick={handleDeleteClick} title="删除">🗑️</button>
                <span className="toggle-icon">{isOpen ? '−' : '+'}</span>
              </>
            ) : (
              <div className="edit-actions">
                <button className="save-btn" onClick={handleSaveClick}>保存</button>
                <button className="cancel-btn" onClick={handleCancelClick}>取消</button>
              </div>
            )}
          </div>
        )}
      </div>

      {isOpen && !isBatchMode && (
        <div className="question-content" onClick={(e) => e.stopPropagation()}>
          {data.chapter && (
            <div className="q-meta">
              <span className="q-meta-chapter">{data.chapter}</span>
              {data.level && <span className={`q-meta-level q-level-${data.level}`}>{data.level}</span>}
              {data.prereq && <span className="q-meta-prereq">前置：{data.prereq}</span>}
              {data.lab && <span className="q-meta-lab">含动手验证</span>}
            </div>
          )}
          <div className="answer-section">
            <div className="answer-header">
              <h4>参考答案：</h4>
              {isEditing && (
                <div className="rich-toolbar">
                  <div className="toolbar-item heading-dropdown-wrapper">
                    <button
                      className="toolbar-btn heading-btn"
                      onClick={() => { setShowHeadings(!showHeadings); setShowColorPicker(false); }}
                    >
                      标题 <span className="dropdown-arrow">▾</span>
                    </button>
                    {showHeadings && (
                      <div className="toolbar-dropdown heading-menu">
                        {[1, 2, 3, 4, 5, 6].map(i => (
                          <button
                            key={i}
                            className="heading-option"
                            onMouseDown={(e) => {
                              e.preventDefault();
                              execFormat('formatBlock', `h${i}`);
                              setShowHeadings(false);
                            }}
                          >
                            <span style={{ fontSize: `${1.5 - i * 0.12}rem`, fontWeight: 600 }}>
                              H{i} 标题{i}
                            </span>
                          </button>
                        ))}
                        <button
                          className="heading-option"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            execFormat('formatBlock', 'p');
                            setShowHeadings(false);
                          }}
                        >
                          <span>正文</span>
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="toolbar-divider" />
                  <button
                    className="toolbar-btn bold-btn"
                    onMouseDown={(e) => { e.preventDefault(); execFormat('bold'); }}
                    title="加粗"
                  >
                    <b>B</b>
                  </button>
                  <button
                    className="toolbar-btn italic-btn"
                    onMouseDown={(e) => { e.preventDefault(); execFormat('italic'); }}
                    title="斜体"
                  >
                    <i>I</i>
                  </button>
                  <button
                    className="toolbar-btn underline-btn"
                    onMouseDown={(e) => { e.preventDefault(); execFormat('underline'); }}
                    title="下划线"
                  >
                    <u>U</u>
                  </button>
                  <div className="toolbar-item color-dropdown-wrapper">
                    <button
                      className="toolbar-btn color-btn"
                      onClick={() => { setShowColorPicker(!showColorPicker); setShowHeadings(false); }}
                      title="字体颜色"
                    >
                      <span className="color-a">A</span>
                    </button>
                    {showColorPicker && (
                      <div className="toolbar-dropdown color-palette">
                        {TOOLBAR_COLORS.map(c => (
                          <button
                            key={c}
                            className="color-swatch"
                            style={{ backgroundColor: c }}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              execFormat('foreColor', c);
                              setShowColorPicker(false);
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            {isEditing ? (
              <div
                key="editor"
                ref={answerRef}
                className="rich-editor"
                contentEditable
                suppressContentEditableWarning
                onInput={() => handleChange('answer', answerRef.current.innerHTML)}
                onPaste={handlePaste}
              />
            ) : (
              <div key="display" className="answer-text">
                {data.answer ? (
                  <div className="answer-html" dangerouslySetInnerHTML={{ __html: renderAnswerHtml(data.answer) }} />
                ) : (
                  <p className="no-answer">暂无答案</p>
                )}
              </div>
            )}
          </div>

          {(data.detail || isEditing) && (
            <div className="detail-section-wrapper">
              {!isEditing && (
                <button className="detail-toggle-btn" onClick={toggleDetail}>
                  {showDetail ? '收起详解' : '查看详解'}
                </button>
              )}

              {(showDetail || isEditing) && (
                <div className="detail-content">
                  <h4>详解：</h4>
                  {isEditing ? (
                    <textarea
                      className="edit-textarea"
                      value={editData.detail}
                      onChange={(e) => handleChange('detail', e.target.value)}
                      placeholder="输入详解..."
                      rows={15}
                    />
                  ) : (
                    <MarkdownView>{data.detail}</MarkdownView>
                  )}
                </div>
              )}
            </div>
          )}

          {data.lab && (
            <div className="lab-section-wrapper">
              <button className="lab-toggle-btn" onClick={toggleLab}>
                {showLab ? '收起动手验证' : '查看动手验证'}
              </button>

              {showLab && (
                <div className="lab-content">
                  <h4>动手验证：</h4>
                  <MarkdownView>{data.lab}</MarkdownView>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default QuestionItem;
