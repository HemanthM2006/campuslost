import { useRef } from 'react';
import styles from './Tabs.module.css';

export function Tabs({ tabs, activeTab, onChange }) {
  const btnRefs = useRef([]);

  function handleKeyDown(e, index) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (index + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const target = tabs[nextIndex];
      onChange(target.id);
      btnRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <div role="tablist" className={styles.list}>
      {tabs.map((tab, idx) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            ref={(el) => {
              btnRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            tabIndex={isActive ? 0 : -1}
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={`${styles.tab} ${isActive ? styles.active : ''}`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && tab.count !== null && (
              <span className={styles.count}>
                <span className="sr-only"> (</span>
                {tab.count}
                <span className="sr-only">)</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
