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
          {externalLinks.map((link) => (
            <li key={link.id}>
              <a
                className="nav-item nav-external-link"
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                title={link.hint}
              >
                <span>{link.label}</span>
                <span className="nav-external-arrow" aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
