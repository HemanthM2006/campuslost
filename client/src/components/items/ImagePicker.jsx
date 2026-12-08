import { Camera, ImagePlus, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '../ui/Button.jsx';
import styles from './ImagePicker.module.css';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_FILES = 3;
const MAX_LONG_SIDE = 1600;
const UNSUPPORTED_FORMAT_MSG = "This photo format isn't supported. Try a JPEG or PNG.";

function toJpegFileName(originalName) {
  const base = (originalName || 'photo').replace(/\.[^/.]+$/, '').trim();
  return `${base || 'photo'}.jpg`;
}

async function shrinkImageFile(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    if (!bitmap.width || !bitmap.height) {
      throw new Error('Empty image dimensions');
    }
    const scale = Math.min(1, MAX_LONG_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not get 2D canvas context');
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise((resolve) => {
      canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.85);
    });
    if (!blob) {
      throw new Error('Could not encode image');
    }
    return new File([blob], toJpegFileName(file.name), {
      type: 'image/jpeg',
      lastModified: file.lastModified || Date.now(),
    });
  } finally {
    bitmap.close?.();
  }
}

export function ImagePicker({ files, onChange, error, optional = true }) {
  const inputId = useId();
  const cameraInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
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

  async function addPickedFiles(pickedList) {
    if (processing || !pickedList || pickedList.length === 0) return;

    setProcessing(true);
    setLocalError('');

    try {
      const accepted = [];
      let rejectedMsg = '';

      for (const rawFile of pickedList) {
        let processed;
        try {
          processed = await shrinkImageFile(rawFile);
        } catch {
          rejectedMsg = UNSUPPORTED_FORMAT_MSG;
          continue;
        }

        if (!ALLOWED_TYPES.has(processed.type)) {
          rejectedMsg = 'Only JPEG, PNG, and WebP images are supported.';
          continue;
        }
        if (processed.size > MAX_BYTES) {
          rejectedMsg = 'Each photo must be 3 MB or smaller.';
          continue;
        }
        accepted.push(processed);
      }

      if (files.length + accepted.length > MAX_FILES) {
        rejectedMsg = 'You can attach up to 3 photos.';
      }

      setLocalError(rejectedMsg);
      if (accepted.length > 0) {
        const next = [...files, ...accepted].slice(0, MAX_FILES);
        onChange(next);
      }
    } finally {
      setProcessing(false);
    }
  }

  function handleSelect(e) {
    const picked = Array.from(e.target.files || []);
    e.target.value = '';
    addPickedFiles(picked);
  }

  function handleDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    if (processing) return;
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
    if (processing) return;
    addPickedFiles(Array.from(e.dataTransfer?.files || []));
  }

  function handleRemove(index) {
    if (processing) return;
    setLocalError('');
    onChange(files.filter((_, idx) => idx !== index));
  }

  const displayError = error || localError;
  const canAddMore = files.length < MAX_FILES;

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

      {canAddMore && (
        <>
          <label
            htmlFor={inputId}
            aria-disabled={processing}
            className={`${styles.dropzone} ${dragging ? styles.dropzoneActive : ''} ${
              processing ? styles.dropzoneDisabled : ''
            }`}
            onDragEnter={handleDragOver}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <span className={styles.dropIcon} aria-hidden="true">
              <ImagePlus size={22} strokeWidth={1.75} />
            </span>
            <span className={styles.dropTitle}>
              {processing
                ? 'Preparing photo...'
                : files.length === 0
                ? 'Drop photos here or tap to browse'
                : 'Drop or tap to add another'}
            </span>
            <span className={styles.dropHint}>
              Up to 3 JPEG, PNG, or WebP images (3 MB max). Location data is stripped automatically.
            </span>
            <input
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={processing}
              onChange={handleSelect}
              className="sr-only"
            />
          </label>

          <div className={styles.cameraRow}>
            <Button
              type="button"
              variant="secondary"
              disabled={processing}
              onClick={() => cameraInputRef.current?.click()}
            >
              <Camera size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Take photo</span>
            </Button>
            {processing && (
              <span role="status" className={styles.preparingText}>
                Preparing photo...
              </span>
            )}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              disabled={processing}
              onChange={handleSelect}
              className="sr-only"
            />
          </div>
        </>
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
                  disabled={processing}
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
