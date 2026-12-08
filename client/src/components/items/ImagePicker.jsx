import { ImagePlus, X } from 'lucide-react';
import { useEffect, useId, useMemo, useState } from 'react';
import styles from './ImagePicker.module.css';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_FILES = 3;

export function ImagePicker({ files, onChange, error, optional = true }) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState('');

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      for (const p of previews) {
        URL.revokeObjectURL(p.url);
      }
    };
  }, [previews]);

  function addPickedFiles(pickedList) {
    if (!pickedList || pickedList.length === 0) return;

    const accepted = [];
    let rejectedMsg = '';

    for (const file of pickedList) {
      if (!ALLOWED_TYPES.has(file.type)) {
        rejectedMsg = 'Only JPEG, PNG, and WebP images are supported.';
        continue;
      }
      if (file.size > MAX_BYTES) {
        rejectedMsg = 'Each photo must be 3 MB or smaller.';
        continue;
      }
      accepted.push(file);
    }

    if (files.length + accepted.length > MAX_FILES) {
      rejectedMsg = 'You can attach up to 3 photos.';
    }

    setLocalError(rejectedMsg);
    if (accepted.length > 0) {
      const next = [...files, ...accepted].slice(0, MAX_FILES);
      onChange(next);
    }
  }

  function handleSelect(e) {
    addPickedFiles(Array.from(e.target.files || []));
    e.target.value = '';
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    if (!dragging) setDragging(true);
  }

  function handleDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    addPickedFiles(Array.from(e.dataTransfer?.files || []));
  }

  function handleRemove(index) {
    setLocalError('');
    onChange(files.filter((_, idx) => idx !== index));
  }

  const displayError = error || localError;

  return (
    <div className={styles.wrap}>
      <div className={styles.labelRow}>
        <label htmlFor={inputId} className={styles.label}>
          Photos
          {optional && <span className={styles.optional}> (optional)</span>}
        </label>
        <span className={styles.count}>
          {files.length}/{MAX_FILES}
        </span>
      </div>

      {files.length < MAX_FILES && (
        <label
          htmlFor={inputId}
          className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''}`}
          onDragEnter={handleDragOver}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <span className={styles.dropIcon} aria-hidden="true">
            <ImagePlus size={22} strokeWidth={1.75} />
          </span>
          <span className={styles.dropTitle}>
            {files.length === 0 ? 'Drop photos here or tap to browse' : 'Drop or tap to add another'}
          </span>
          <span className={styles.dropHint}>
            Up to 3 JPEG, PNG, or WebP images (3 MB max). Location data is stripped automatically.
          </span>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleSelect}
            className="sr-only"
          />
        </label>
      )}

      {previews.length > 0 && (
        <div className={styles.grid}>
          {previews.map((item, idx) => (
            <div key={item.url} className={styles.previewCard}>
              <div className={styles.frame}>
                <img
                  src={item.url}
                  alt={`Selected preview ${idx + 1}`}
                  width={160}
                  height={120}
                  className={styles.img}
                />
                <button
                  type="button"
                  onClick={() => handleRemove(idx)}
                  aria-label={`Remove photo ${idx + 1}`}
                  className={styles.removeBtn}
                >
                  <X size={15} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {displayError && (
        <div role="alert" className={styles.error}>
          {displayError}
        </div>
      )}
    </div>
  );
}
