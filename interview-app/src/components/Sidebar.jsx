import React from 'react';
import { SETS, SET_IDS, sidebarCategories } from '../config/categories';
import { externalLinksFor } from '../config/externalLinks';

const Sidebar = ({ activeCategory, onSelectCategory, mode, onSwitchMode }) => {
  const categories = sidebarCategories(mode);
  const externalLinks = externalLinksFor(mode);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="mode-toggle">
          {SET_IDS.map((setId) => (
            <button
              key={setId}
              className={`toggle-btn ${mode === setId ? 'active' : ''}`}
              onClick={() => onSwitchMode(setId)}
            >
              {SETS[setId].label}
            </button>
          ))}
        </div>
      </div>
      <nav className="sidebar-nav">
        <ul>
          {categories.map((category) => (
            <li key={category.id}>
              <button
                className={`nav-item ${activeCategory === category.id ? 'active' : ''}`}
                onClick={() => onSelectCategory(category.id)}
              >
                {category.label}
              </button>
            </li>
          ))}
          {externalLinks.length > 0 && (
            <li className="sidebar-separator" aria-hidden="true" />
          )}
          {/* 默认在当前页跳转：预览面板/沙箱 iframe 常不允许 target="_blank" 弹新标签，
              那样点击会完全没反应。想保留主应用时用 Ctrl/⌘(或中键)+点击，浏览器会原生新开标签。 */}
          {externalLinks.map((link) => (
            <li key={link.id}>
              <a
                className="nav-item nav-external-link"
                href={link.href}
                title={link.hint}
              >
                <span>{link.label}</span>
                <span className="nav-external-arrow" aria-hidden="true">→</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
