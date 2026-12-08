import { Check, ChevronDown, MapPin, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import styles from './SearchableLocationSelect.module.css';

export function SearchableLocationSelect({ label, zones, value, onChange, error }) {
  const controlId = useId();
  const listboxId = useId();
  const searchInputId = useId();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightIdx, setHighlightIdx] = useState(0);

  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const searchRef = useRef(null);

  const selectedZone = useMemo(() => zones.find((z) => z.id === value) || null, [zones, value]);

  const grouped = useMemo(() => {
    const term = query.trim().toLowerCase();
    const matches = (z) => !term || z.label.toLowerCase().includes(term);

    const indoor = zones.filter((z) => z.indoor && matches(z));
    const outdoor = zones.filter((z) => !z.indoor && matches(z));

    const groups = [];
    if (indoor.length > 0) {
      groups.push({ label: 'Indoor buildings', options: indoor });
    }
    if (outdoor.length > 0) {
      groups.push({ label: 'Gates & grounds', options: outdoor });
    }
    return groups;
  }, [zones, query]);

  const flatOptions = useMemo(() => grouped.flatMap((g) => g.options), [grouped]);

  useEffect(() => {
    if (!open) return undefined;

    requestAnimationFrame(() => searchRef.current?.focus());

    function onPointerDown(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    }

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function openDropdown() {
    setQuery('');
    const currentIndex = zones.findIndex((z) => z.id === value);
    setHighlightIdx(currentIndex >= 0 ? currentIndex : 0);
    setOpen(true);
  }

  function handleSelect(zoneId) {
    onChange(zoneId);
    setOpen(false);
    setQuery('');
    requestAnimationFrame(() => triggerRef.current?.focus());
  }

  function handleKeyDown(e) {
    if (flatOptions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev + 1) % flatOptions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => (prev <= 0 ? flatOptions.length - 1 : prev - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = flatOptions[highlightIdx] || flatOptions[0];
      if (chosen) handleSelect(chosen.id);
    }
  }

  const safeHighlight = highlightIdx < flatOptions.length ? highlightIdx : 0;

  return (
    <div ref={wrapRef} className={styles.field}>
      {label && (
        <label htmlFor={controlId} className={styles.label}>
          {label}
        </label>
      )}

      <div className={styles.anchor}>
        <button
          ref={triggerRef}
          id={controlId}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-invalid={Boolean(error)}
          onClick={() => (open ? setOpen(false) : openDropdown())}
          className={`${styles.trigger} ${error ? styles.triggerError : ''} ${
            !selectedZone ? styles.triggerPlaceholder : ''
          }`}
        >
          <MapPin size={17} strokeWidth={1.75} className={styles.pinIcon} aria-hidden="true" />
          <span className={styles.triggerText}>
            {selectedZone ? selectedZone.label : 'Search campus location...'}
          </span>
          <ChevronDown
            size={18}
            strokeWidth={1.75}
            className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div className={styles.dropdown} onKeyDown={handleKeyDown}>
            <div className={styles.searchBar}>
              <Search size={16} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
              <label htmlFor={searchInputId} className="sr-only">
                Search campus locations
              </label>
              <input
                ref={searchRef}
                id={searchInputId}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlightIdx(0);
                }}
                placeholder="Type building, gate, or ground..."
                className={styles.searchInput}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setHighlightIdx(0);
                    searchRef.current?.focus();
                  }}
                  aria-label="Clear location search"
                  className={styles.clearBtn}
                >
                  <X size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              )}
            </div>

            <div
              id={listboxId}
              role="listbox"
              aria-label="Campus locations"
              className={styles.list}
            >
              {grouped.length === 0 ? (
                <div className={styles.empty}>No matching campus locations</div>
              ) : (
                grouped.map((group) => (
                  <div key={group.label} role="group" aria-label={group.label}>
                    <div className={styles.groupLabel}>{group.label}</div>
                    {group.options.map((z) => {
                      const idx = flatOptions.indexOf(z);
                      const isSelected = z.id === value;
                      const isActive = idx === safeHighlight;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setHighlightIdx(idx)}
                          onClick={() => handleSelect(z.id)}
                          className={`${styles.option} ${isActive ? styles.optionActive : ''} ${
                            isSelected ? styles.optionSelected : ''
                          }`}
                        >
                          <span className={styles.optionLabel}>{z.label}</span>
                          {isSelected && (
                            <Check
                              size={16}
                              strokeWidth={2}
                              className={styles.checkIcon}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
}
