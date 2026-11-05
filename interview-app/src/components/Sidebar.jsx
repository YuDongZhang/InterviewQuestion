import React from 'react';
import { SETS, SET_IDS, sidebarCategories } from '../config/categories';

const Sidebar = ({ activeCategory, onSelectCategory, mode, onSwitchMode }) => {
  const categories = sidebarCategories(mode);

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
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
