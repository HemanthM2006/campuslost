import { X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { completeDeskHandover, createWalkInItem } from '../../api/admin.js';
import { useMeta } from '../../context/MetaContext.jsx';
import { todayInputMax } from '../../utils/format.js';
import { ImagePicker } from '../items/ImagePicker.jsx';
import { SearchableLocationSelect } from '../items/SearchableLocationSelect.jsx';
import { Button } from '../ui/Button.jsx';
import { DateField } from '../ui/DateField.jsx';
import { Select } from '../ui/Select.jsx';
import { TextArea } from '../ui/TextArea.jsx';
import { TextField } from '../ui/TextField.jsx';
import styles from './DeskDialogs.module.css';

export function HandoverDialog({ item, onClose, onCompleted }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const [collectorUsn, setCollectorUsn] = useState('');
  const [idVerified, setIdVerified] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [prevId, setPrevId] = useState(item?._id);
  if (item?._id !== prevId) {
    setPrevId(item?._id);
    setCollectorUsn('');
    setIdVerified(false);
    setError('');
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (item && !el.open) el.showModal();
    else if (!item && el.open) el.close();
  }, [item]);

  async function handleSubmit(e) {
    e.preventDefault();
    const usn = collectorUsn.trim();
    if (!usn) {
      setError("Enter the collector's USN.");
      return;
    }
    if (!idVerified) {
      setError('Confirm you verified their physical college ID.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const res = await completeDeskHandover(item._id, {
        collectorUsn: usn,
        idVerified: true,
      });
      await onCompleted?.(res.item);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not record handover.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
      className={styles.dialog}
    >
      <form onSubmit={handleSubmit} noValidate className={styles.inner}>
        <div className={styles.head}>
          <h2 id={headingId} className={styles.title}>
            Mark handed over
          </h2>
          <button
            type="button"
            aria-label="Close handover dialog"
            disabled={busy}
            onClick={onClose}
            className={styles.closeBtn}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className={styles.desc}>
          Record handover for <strong>{item?.refCode}</strong> ({item?.title}). Your admin name and
          the current time will be saved automatically.
        </p>

        {error && (
          <div role="alert" className={styles.errorBox}>
            {error}
          </div>
        )}

        <TextField
          label="Collector's USN"
          hideRequiredLabel
          required
          maxLength={40}
          placeholder="e.g. 1AT23CS014"
          value={collectorUsn}
          onChange={(e) => {
            setCollectorUsn(e.target.value);
            if (error) setError('');
          }}
        />

        <label className={styles.checkRow}>
          <input
            type="checkbox"
            checked={idVerified}
            onChange={(e) => {
              setIdVerified(e.target.checked);
              if (error) setError('');
            }}
          />
          <span>I verified the student&apos;s physical Atria college ID matches this USN.</span>
        </label>

        <div className={styles.actions}>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Saving...' : 'Confirm handover'}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

export function WalkInDialog({ open, onClose, onCreated }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const { categories, zones, floors, isIndoor } = useMeta();

  const today = todayInputMax();
  const [values, setValues] = useState({
    title: '',
    category: '',
    description: '',
    color: '',
    brand: '',
    zone: '',
    floor: '',
    locationDetail: '',
    date: today,
    hiddenDetail: '',
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);

  const [wasOpen, setWasOpen] = useState(open);
  if (open && !wasOpen) {
    setWasOpen(true);
    setValues({
      title: '',
      category: '',
      description: '',
      color: '',
      brand: '',
      zone: '',
      floor: '',
      locationDetail: '',
      date: todayInputMax(),
      hiddenDetail: '',
    });
    setFiles([]);
    setErrors({});
    setServerError('');
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  function setField(k, v) {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErr = {};
    if (!values.title.trim()) nextErr.title = 'Enter an item title';
    if (!values.category) nextErr.category = 'Select a category';
    if (!values.description.trim()) nextErr.description = 'Enter a short description';
    if (!values.zone) nextErr.zone = 'Select where it was found';
    if (values.zone === 'other' && !values.locationDetail.trim()) {
      nextErr.locationDetail = 'Describe the location when choosing Other';
    }
    if (!values.date) nextErr.date = 'Choose a date';

    if (Object.keys(nextErr).length > 0) {
      setErrors(nextErr);
      return;
    }

    const fd = new FormData();
    fd.append('title', values.title.trim());
    fd.append('category', values.category);
    fd.append('description', values.description.trim());
    if (values.color.trim()) fd.append('color', values.color.trim());
    if (values.brand.trim()) fd.append('brand', values.brand.trim());
    fd.append('zone', values.zone);
    if (values.floor && isIndoor(values.zone)) fd.append('floor', values.floor);
    if (values.locationDetail.trim()) fd.append('locationDetail', values.locationDetail.trim());
    fd.append('date', values.date);
    if (values.hiddenDetail.trim()) fd.append('hiddenDetail', values.hiddenDetail.trim());
    for (const f of files) fd.append('images', f);

    setBusy(true);
    setServerError('');
    try {
      const res = await createWalkInItem(fd);
      await onCreated?.(res.item);
      onClose();
    } catch (err) {
      setServerError(err.message || 'Could not log walk-in item.');
      if (err.fields) setErrors(err.fields);
    } finally {
      setBusy(false);
    }
  }

  const indoor = isIndoor(values.zone);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
      className={`${styles.dialog} ${styles.walkInDialog}`}
    >
      <form onSubmit={handleSubmit} noValidate className={styles.inner}>
        <div className={styles.head}>
          <h2 id={headingId} className={styles.title}>
            Log walk-in found item
          </h2>
          <button
            type="button"
            aria-label="Close walk-in form"
            disabled={busy}
            onClick={onClose}
            className={styles.closeBtn}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className={styles.desc}>
          Items logged here are marked <strong>Handed to Security desk</strong> immediately.
        </p>

        {serverError && (
          <div role="alert" className={styles.errorBox}>
            {serverError}
          </div>
        )}

        <div className={styles.twoCol}>
          <TextField
            label="Item title"
            hideRequiredLabel
            required
            maxLength={80}
            counter={`${values.title.length}/80`}
            placeholder="e.g. Black leather wallet"
            value={values.title}
            onChange={(e) => setField('title', e.target.value)}
            error={errors.title}
          />
          <Select
            label="Category"
            hideRequiredLabel
            required
            value={values.category}
            onChange={(e) => setField('category', e.target.value)}
            error={errors.category}
          >
            <option value="">Select category</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </div>

        <TextArea
          label="Description"
          hideRequiredLabel
          required
          rows={2}
          maxLength={1000}
          counter={`${values.description.length}/1000`}
          placeholder="Visible traits and condition"
          value={values.description}
          onChange={(e) => setField('description', e.target.value)}
          error={errors.description}
        />

        <div className={styles.twoCol}>
          <TextField
            label="Color"
            optional
            maxLength={40}
            value={values.color}
            onChange={(e) => setField('color', e.target.value)}
          />
          <TextField
            label="Brand"
            optional
            maxLength={60}
            value={values.brand}
            onChange={(e) => setField('brand', e.target.value)}
          />
        </div>

        <SearchableLocationSelect
          label="Where found"
          zones={zones}
          value={values.zone}
          onChange={(z) => {
            setValues((prev) => ({ ...prev, zone: z, floor: isIndoor(z) ? prev.floor : '' }));
            if (errors.zone) {
              setErrors((prev) => {
                const next = { ...prev };
                delete next.zone;
                return next;
              });
            }
          }}
          error={errors.zone}
        />

        <div className={styles.twoCol}>
          {indoor && (
            <Select
              label="Floor"
              optional
              value={values.floor}
              onChange={(e) => setField('floor', e.target.value)}
            >
              <option value="">Not specified</option>
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </Select>
          )}
          <TextField
            label="Location detail"
            optional={values.zone !== 'other'}
            maxLength={120}
            placeholder="Near counter / bench"
            value={values.locationDetail}
            onChange={(e) => setField('locationDetail', e.target.value)}
            error={errors.locationDetail}
          />
          <DateField
            label="Date found"
            hideRequiredLabel
            required
            max={today}
            value={values.date}
            onChange={(e) => setField('date', e.target.value)}
            error={errors.date}
          />
        </div>

        <TextArea
          label="Hidden detail"
          optional
          rows={2}
          maxLength={300}
          counter={`${values.hiddenDetail.length}/300`}
          placeholder="Private detail for owner verification (kept off public board)"
          value={values.hiddenDetail}
          onChange={(e) => setField('hiddenDetail', e.target.value)}
        />

        <ImagePicker files={files} onChange={setFiles} error={errors.images} optional />

        <div className={styles.actions}>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {busy ? 'Logging item...' : 'Log walk-in item'}
          </Button>
        </div>
      </form>
    </dialog>
  );
}

export function PurgeDialog({ open, preview, busy, onConfirm, onClose }) {
  const dialogRef = useRef(null);
  const headingId = useId();
  const [typed, setTyped] = useState('');

  const [wasOpen, setWasOpen] = useState(open);
  if (open && !wasOpen) {
    setWasOpen(true);
    setTyped('');
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const canPurge = typed.trim() === 'PURGE';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={headingId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current && !busy) onClose();
      }}
      className={styles.dialog}
    >
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id={headingId} className={styles.title}>
            Purge old closed data
          </h2>
          <button
            type="button"
            aria-label="Close purge confirmation"
            disabled={busy}
            onClick={onClose}
            className={styles.closeBtn}
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <p className={styles.desc}>
          This permanently deletes closed, expired, and returned records older than 1 year:
        </p>

        <ul className={styles.purgeList}>
          <li>
            <strong>{preview?.itemsCount ?? 0}</strong> old report(s)
          </li>
          <li>
            <strong>{preview?.claimsCount ?? 0}</strong> linked claim(s)
          </li>
          <li>
            <strong>{preview?.matchesCount ?? 0}</strong> linked match(es)
          </li>
          <li>
            <strong>{preview?.flagsCount ?? 0}</strong> linked flag(s)
          </li>
        </ul>

        <TextField
          label="Type PURGE to confirm"
          hideRequiredLabel
          required
          placeholder="PURGE"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />

        <div className={styles.actions}>
          <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={busy || !canPurge}
            onClick={() => onConfirm(typed.trim())}
          >
            {busy ? 'Purging...' : 'Delete old data'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
