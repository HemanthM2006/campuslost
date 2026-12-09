import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Check,
  Clock,
  Hand,
  Lock,
  Pencil,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useMeta } from '../../context/MetaContext.jsx';
import { formatDate, toDateInputValue, todayInputMax } from '../../utils/format.js';
import { validateItemForm, validateItemStep } from '../../utils/validators.js';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { TextArea } from '../ui/TextArea.jsx';
import { TextField } from '../ui/TextField.jsx';
import { CategoryIcon, getCategoryTint } from './categoryVisuals.jsx';
import { ImagePicker } from './ImagePicker.jsx';
import { PhotoFrame } from './PhotoFrame.jsx';
import { SearchableLocationSelect } from './SearchableLocationSelect.jsx';
import styles from './ItemForm.module.css';

const STEPS_CREATE = [
  { id: 1, title: 'What', shortTitle: 'What' },
  { id: 2, title: 'Where & when', shortTitle: 'Where' },
  { id: 3, title: 'Photo & submit', shortTitle: 'Submit' },
];

const STEPS_EDIT = [
  { id: 1, title: 'What', shortTitle: 'What' },
  { id: 2, title: 'Where & when', shortTitle: 'Where' },
  { id: 3, title: 'Review & save', shortTitle: 'Save' },
];

const STEP1_FIELDS = new Set(['category', 'title', 'description', 'color', 'brand']);
const STEP2_FIELDS = new Set(['zone', 'floor', 'locationDetail', 'date', 'hiddenDetail', 'heldAt']);

function getYesterdayInput() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toDateInputValue(d);
}

export function ItemForm({
  type,
  mode = 'create',
  existingImages = [],
  initialValues = {},
  onSubmit,
  submitting = false,
  serverError,
}) {
  const {
    categories,
    zones,
    floors,
    desk,
    categoryLabel,
    formatLocation,
    isIndoor,
    isSensitiveCategory,
  } = useMeta();

  const isEdit = mode === 'edit';
  const STEPS = isEdit ? STEPS_EDIT : STEPS_CREATE;
  const isFound = type === 'found';
  const todayValue = todayInputMax();
  const yesterdayValue = getYesterdayInput();

  const initialCategory = initialValues.category || '';
  const initialSensitive = isSensitiveCategory(initialCategory);

  const [values, setValues] = useState({
    title: initialValues.title || '',
    category: initialCategory,
    description: initialValues.description || '',
    color: initialValues.color || '',
    brand: initialValues.brand || '',
    zone: initialValues.zone || '',
    floor: initialValues.floor || '',
    locationDetail: initialValues.locationDetail || '',
    date: initialValues.date || todayValue,
    hiddenDetail: initialValues.hiddenDetail || '',
    heldAt: initialSensitive ? 'at-desk' : initialValues.heldAt || 'with-finder',
  });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState(1);
  const [customDateOpen, setCustomDateOpen] = useState(
    Boolean(initialValues.date && initialValues.date !== todayValue && initialValues.date !== yesterdayValue)
  );

  const cardTopRef = useRef(null);
  const detailInputRef = useRef(null);
  const customDateInputRef = useRef(null);

  const sensitive = isSensitiveCategory(values.category);
  const effectiveHeldAt = sensitive ? 'at-desk' : values.heldAt;
  const indoor = isIndoor(values.zone);
  const isOtherZone = values.zone === 'other';

  function clearFieldError(keys) {
    setErrors((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const k of keys) {
        if (next[k]) {
          delete next[k];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  function setField(key, val) {
    setValues((prev) => ({ ...prev, [key]: val }));
    clearFieldError([key]);
  }

  function handleCategorySelect(categoryId) {
    const nextSensitive = isSensitiveCategory(categoryId);
    setValues((prev) => ({
      ...prev,
      category: categoryId,
      heldAt: nextSensitive ? 'at-desk' : prev.heldAt,
    }));
    clearFieldError(['category']);
  }

  function handleZoneChange(nextZone) {
    const nextIndoor = isIndoor(nextZone);
    setValues((prev) => ({
      ...prev,
      zone: nextZone,
      floor: nextIndoor ? prev.floor : '',
    }));
    clearFieldError(['zone', 'floor', 'locationDetail']);
    if (nextZone === 'other') {
      requestAnimationFrame(() => detailInputRef.current?.focus());
    }
  }

  function scrollCardIntoView() {
    cardTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function handleNext() {
    const stepErrors = validateItemStep(step, values, { isIndoor });
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      scrollCardIntoView();
      return;
    }
    setErrors({});
    setStep((prev) => Math.min(3, prev + 1));
    scrollCardIntoView();
  }

  function handleBack() {
    setErrors({});
    setStep((prev) => Math.max(1, prev - 1));
    scrollCardIntoView();
  }

  function goToStep(targetStep) {
    if (targetStep === step) return;
    if (targetStep < step) {
      setErrors({});
      setStep(targetStep);
      scrollCardIntoView();
      return;
    }
    // Validate sequential steps before jumping forward
    for (let s = step; s < targetStep; s += 1) {
      const stepErrors = validateItemStep(s, values, { isIndoor });
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setStep(s);
        scrollCardIntoView();
        return;
      }
    }
    setErrors({});
    setStep(targetStep);
    scrollCardIntoView();
  }

  function handleQuickDate(preset) {
    if (preset === 'today') {
      setCustomDateOpen(false);
      setField('date', todayValue);
    } else if (preset === 'yesterday') {
      setCustomDateOpen(false);
      setField('date', yesterdayValue);
    } else {
      setCustomDateOpen(true);
      requestAnimationFrame(() => customDateInputRef.current?.focus());
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (step < 3) {
      handleNext();
      return;
    }
    const clientErrors = validateItemForm(values, { isIndoor });
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      const firstKey = Object.keys(clientErrors)[0];
      if (STEP1_FIELDS.has(firstKey)) setStep(1);
      else if (STEP2_FIELDS.has(firstKey)) setStep(2);
      scrollCardIntoView();
      return;
    }

    if (isEdit) {
      const payload = {
        title: values.title.trim(),
        category: values.category,
        description: values.description.trim(),
        color: values.color.trim(),
        brand: values.brand.trim(),
        zone: values.zone,
        floor: indoor ? values.floor : '',
        locationDetail: values.locationDetail.trim(),
        date: values.date,
      };
      if (isFound) {
        payload.hiddenDetail = values.hiddenDetail.trim();
        payload.heldAt = effectiveHeldAt;
      }

      try {
        await onSubmit(payload);
      } catch (err) {
        if (err?.fields) {
          setErrors(err.fields);
          const firstField = Object.keys(err.fields)[0];
          if (STEP1_FIELDS.has(firstField)) setStep(1);
          else if (STEP2_FIELDS.has(firstField)) setStep(2);
          else setStep(3);
        }
      }
      return;
    }

    const formData = new FormData();
    formData.append('type', type);
    formData.append('title', values.title.trim());
    formData.append('category', values.category);
    formData.append('description', values.description.trim());
    if (values.color.trim()) formData.append('color', values.color.trim());
    if (values.brand.trim()) formData.append('brand', values.brand.trim());
    formData.append('zone', values.zone);
    if (values.floor && indoor) {
      formData.append('floor', values.floor);
    }
    if (values.locationDetail.trim()) {
      formData.append('locationDetail', values.locationDetail.trim());
    }
    formData.append('date', values.date);

    if (isFound) {
      if (values.hiddenDetail.trim()) {
        formData.append('hiddenDetail', values.hiddenDetail.trim());
      }
      formData.append('heldAt', effectiveHeldAt);
    }

    for (const file of files) {
      formData.append('images', file);
    }

    try {
      await onSubmit(formData);
    } catch (err) {
      if (err?.fields) {
        setErrors(err.fields);
        const firstField = Object.keys(err.fields)[0];
        if (STEP1_FIELDS.has(firstField)) setStep(1);
        else if (STEP2_FIELDS.has(firstField)) setStep(2);
        else setStep(3);
      }
    }
  }

  const dateMode = customDateOpen
    ? 'custom'
    : values.date === todayValue
    ? 'today'
    : values.date === yesterdayValue
    ? 'yesterday'
    : 'custom';

  const summaryDate =
    values.date === todayValue
      ? `Today (${formatDate(values.date)})`
      : values.date === yesterdayValue
      ? `Yesterday (${formatDate(values.date)})`
      : formatDate(values.date);

  const summaryLocation = formatLocation({
    zone: values.zone,
    floor: indoor ? values.floor : '',
    locationDetail: values.locationDetail,
  });

  const deskName = desk?.name || 'Security desk, Admin building';
  const deskHours = desk?.hours || 'Mon to Sat, 9:00 to 17:00';
  const progressPercent = `${Math.round((step / STEPS.length) * 100)}%`;

  return (
    <form ref={cardTopRef} onSubmit={handleSubmit} noValidate className={styles.card}>
      <div className={styles.progressWrap}>
        <nav aria-label="Form steps" className={styles.stepList}>
          {STEPS.map((s, idx) => {
            const isCurrent = s.id === step;
            const isDone = s.id < step;
            return (
              <div key={s.id} className={styles.stepEntry}>
                {idx > 0 && (
                  <span className={styles.stepDot} aria-hidden="true">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => goToStep(s.id)}
                  aria-current={isCurrent ? 'step' : undefined}
                  className={`${styles.stepBtn} ${isCurrent ? styles.stepBtnActive : ''} ${
                    isDone ? styles.stepBtnDone : ''
                  }`}
                >
                  <span className={styles.stepNum}>
                    {isDone ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : s.id}
                  </span>
                  <span className={styles.stepTitleLong}>{s.title}</span>
                  <span className={styles.stepTitleShort}>{s.shortTitle}</span>
                </button>
              </div>
            );
          })}
        </nav>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step}
          aria-label={`Step ${step} of ${STEPS.length}: ${STEPS[step - 1].title}`}
          className={styles.progressTrack}
        >
          <div className={styles.progressFill} style={{ width: progressPercent }} />
        </div>
      </div>

      {serverError && (
        <div role="alert" className={styles.bannerError}>
          {serverError}
        </div>
      )}

      {step === 1 && (
        <div className={styles.stepBody}>
          {isEdit && (
            <div className={styles.readOnlyNote}>
              Report type: <strong>{isFound ? 'Found item' : 'Lost item'}</strong> (cannot be
              changed)
            </div>
          )}

          <fieldset className={styles.categoryFieldset}>
            <legend className={styles.fieldLegend}>Category</legend>
            <p className={styles.categoryLegendNote}>
              <Lock size={13} strokeWidth={2} aria-hidden="true" />
              <span>Sensitive: handed to the Security desk</span>
            </p>
            <div role="radiogroup" aria-label="Item category" className={styles.categoryGrid}>
              {categories.map((c) => {
                const selected = values.category === c.id;
                const tint = getCategoryTint(c.id, c.sensitive);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => handleCategorySelect(c.id)}
                    className={`${styles.categoryTile} ${selected ? styles.categoryTileSelected : ''}`}
                  >
                    {c.sensitive && (
                      <span
                        className={styles.sensitiveBadge}
                        title="Sensitive item: desk custody required"
                        aria-hidden="true"
                      >
                        <Lock size={11} strokeWidth={2} />
                      </span>
                    )}
                    <span className={`${styles.tileIconWrap} ${styles[`tint_${tint}`]}`}>
                      <CategoryIcon category={c.id} size={20} />
                    </span>
                    <span className={styles.tileLabel}>{c.label}</span>
                  </button>
                );
              })}
            </div>
            {errors.category && (
              <div role="alert" className={styles.fieldError}>
                {errors.category}
              </div>
            )}
          </fieldset>

          <TextField
            label="Item title"
            required
            hideRequiredLabel
            maxLength={80}
            counter={`${values.title.length}/80`}
            placeholder="e.g. Blue Milton steel water bottle"
            value={values.title}
            onChange={(e) => setField('title', e.target.value)}
            error={errors.title}
          />

          <TextArea
            label="Description"
            required
            hideRequiredLabel
            maxLength={1000}
            rows={3}
            counter={`${values.description.length}/1000`}
            helper={
              isFound
                ? 'Describe it in general terms. Leave out serial numbers, contents, stickers or marks. Put those in the private detail field so you can check the real owner.'
                : undefined
            }
            placeholder={
              isFound
                ? 'Where and how you found it (keep identifying details for the private field).'
                : 'Distinguishing marks, stickers, case, or where you last had it.'
            }
            value={values.description}
            onChange={(e) => setField('description', e.target.value)}
            error={errors.description}
          />

          <div className={styles.rowTwo}>
            <TextField
              label="Color"
              optional
              maxLength={40}
              counter={`${values.color.length}/40`}
              placeholder="e.g. Black"
              value={values.color}
              onChange={(e) => setField('color', e.target.value)}
              error={errors.color}
            />
            <TextField
              label="Brand"
              optional
              maxLength={60}
              counter={`${values.brand.length}/60`}
              placeholder="e.g. Casio"
              value={values.brand}
              onChange={(e) => setField('brand', e.target.value)}
              error={errors.brand}
            />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className={styles.stepBody}>
          <SearchableLocationSelect
            label={isFound ? 'Where did you find it?' : 'Where did you lose it?'}
            zones={zones}
            value={values.zone}
            onChange={handleZoneChange}
            error={errors.zone}
          />

          {indoor && (
            <Select
              label="Floor"
              optional
              value={values.floor}
              onChange={(e) => setField('floor', e.target.value)}
              error={errors.floor}
            >
              <option value="">Floor not specified</option>
              {floors.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </Select>
          )}

          <TextField
            ref={detailInputRef}
            label="Location detail"
            required={isOtherZone}
            optional={!isOtherZone}
            hideRequiredLabel
            maxLength={120}
            counter={`${values.locationDetail.length}/120`}
            placeholder={
              isOtherZone
                ? 'Describe the campus spot clearly'
                : 'e.g. near the water cooler or 2nd row bench'
            }
            helper={isOtherZone ? 'Required when location is Other.' : undefined}
            value={values.locationDetail}
            onChange={(e) => setField('locationDetail', e.target.value)}
            error={errors.locationDetail}
          />

          <div className={styles.dateGroup}>
            <div className={styles.dateHeader}>
              <span className={styles.fieldLegend}>{isFound ? 'Date found' : 'Date lost'}</span>
              <span className={styles.datePreview}>{formatDate(values.date)}</span>
            </div>

            <div className={styles.dateButtons} role="group" aria-label="Quick date selection">
              <button
                type="button"
                aria-pressed={dateMode === 'today'}
                onClick={() => handleQuickDate('today')}
                className={`${styles.quickDateBtn} ${
                  dateMode === 'today' ? styles.quickDateActive : ''
                }`}
              >
                Today
              </button>
              <button
                type="button"
                aria-pressed={dateMode === 'yesterday'}
                onClick={() => handleQuickDate('yesterday')}
                className={`${styles.quickDateBtn} ${
                  dateMode === 'yesterday' ? styles.quickDateActive : ''
                }`}
              >
                Yesterday
              </button>
              <button
                type="button"
                aria-pressed={dateMode === 'custom'}
                onClick={() => handleQuickDate('custom')}
                className={`${styles.quickDateBtn} ${
                  dateMode === 'custom' ? styles.quickDateActive : ''
                }`}
              >
                <Calendar size={15} strokeWidth={1.75} aria-hidden="true" />
                <span>Pick a date</span>
              </button>
            </div>

            {dateMode === 'custom' && (
              <div className={styles.customDateRow}>
                <label htmlFor="report-custom-date" className="sr-only">
                  {isFound ? 'Date found' : 'Date lost'}
                </label>
                <input
                  ref={customDateInputRef}
                  id="report-custom-date"
                  type="date"
                  max={todayValue}
                  value={values.date}
                  onChange={(e) => setField('date', e.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  className={`${styles.dateInput} ${errors.date ? styles.dateInputError : ''}`}
                />
              </div>
            )}

            {errors.date && (
              <div role="alert" className={styles.fieldError}>
                {errors.date}
              </div>
            )}
          </div>

          {isFound && (
            <>
              <fieldset className={styles.custodyFieldset}>
                <legend className={styles.fieldLegend}>Where is the item now?</legend>
                {sensitive && (
                  <p className={styles.sensitiveWhy}>
                    <Lock size={14} strokeWidth={2} aria-hidden="true" />
                    <span>
                      {categoryLabel(values.category)} is a sensitive item, so Security desk custody
                      is required until verified pickup.
                    </span>
                  </p>
                )}

                <div className={styles.custodyGrid}>
                  <button
                    type="button"
                    disabled={sensitive}
                    aria-pressed={effectiveHeldAt === 'with-finder'}
                    onClick={() => setField('heldAt', 'with-finder')}
                    className={`${styles.custodyCard} ${
                      effectiveHeldAt === 'with-finder' ? styles.custodyCardSelected : ''
                    }`}
                  >
                    <span className={styles.custodyHead}>
                      <Hand size={18} strokeWidth={1.75} aria-hidden="true" />
                      <span>With me</span>
                    </span>
                    <span className={styles.custodyCopy}>
                      {sensitive
                        ? 'Not available for ID cards, wallets, phones, keys, or laptops.'
                        : 'I will keep it safe and hand it over when a claim is approved.'}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={effectiveHeldAt === 'at-desk'}
                    onClick={() => setField('heldAt', 'at-desk')}
                    className={`${styles.custodyCard} ${
                      effectiveHeldAt === 'at-desk' ? styles.custodyCardSelected : ''
                    }`}
                  >
                    <span className={styles.custodyHead}>
                      <Building2 size={18} strokeWidth={1.75} aria-hidden="true" />
                      <span>Handed to the desk</span>
                    </span>
                    <span className={styles.custodyCopy}>Dropped off at {deskName}.</span>
                  </button>
                </div>

                <div className={styles.deskStrip}>
                  <Clock size={15} strokeWidth={1.75} className={styles.deskIcon} aria-hidden="true" />
                  <span>
                    {deskName} · {deskHours}
                  </span>
                </div>
              </fieldset>

              <TextArea
                label="Hidden detail"
                optional
                maxLength={300}
                rows={2}
                counter={`${values.hiddenDetail.length}/300`}
                placeholder="e.g. Scratch on the cap, initials inside, or last 3 digits of USN"
                helper="Only you and the Security desk see this field. It stays hidden from public view and is used to verify genuine claims."
                value={values.hiddenDetail}
                onChange={(e) => setField('hiddenDetail', e.target.value)}
                error={errors.hiddenDetail}
              />
            </>
          )}
        </div>
      )}

      {step === 3 && (
        <div className={styles.stepBody}>
          {isEdit ? (
            <div className={styles.readOnlyPhotos}>
              <span className={styles.fieldLegend}>Photos (read-only)</span>
              <p className={styles.readOnlySub}>
                Attached photos cannot be changed when editing a report.
              </p>
              {existingImages.length > 0 ? (
                <div className={styles.readOnlyPhotoGrid}>
                  {existingImages.map((img, idx) => (
                    <PhotoFrame
                      key={img.path || idx}
                      src={img.path}
                      alt={img.alt || `Photo ${idx + 1}`}
                      category={values.category}
                      size="full"
                    />
                  ))}
                </div>
              ) : (
                <p className={styles.readOnlySub}>No photos attached to this report.</p>
              )}
            </div>
          ) : (
            <ImagePicker files={files} onChange={setFiles} error={errors.images} optional />
          )}

          <section aria-label="Report summary" className={styles.summaryBox}>
            <div className={styles.summarySection}>
              <div className={styles.summaryHeader}>
                <span className={styles.summaryHeading}>1. What</span>
                <button type="button" onClick={() => goToStep(1)} className={styles.editBtn}>
                  <Pencil size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </div>
              <div className={styles.summaryItemHead}>
                <span
                  className={`${styles.summaryIcon} ${
                    styles[`tint_${getCategoryTint(values.category, sensitive)}`]
                  }`}
                >
                  <CategoryIcon category={values.category} size={16} />
                </span>
                <span className={styles.summaryTitle}>{values.title.trim()}</span>
                <span className={styles.summaryCat}>{categoryLabel(values.category)}</span>
              </div>
              <p className={styles.summaryDesc}>{values.description.trim()}</p>
              {(values.color.trim() || values.brand.trim()) && (
                <p className={styles.summaryMeta}>
                  {[values.color.trim(), values.brand.trim()].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>

            <div className={styles.summaryDivider} />

            <div className={styles.summarySection}>
              <div className={styles.summaryHeader}>
                <span className={styles.summaryHeading}>2. Where & when</span>
                <button type="button" onClick={() => goToStep(2)} className={styles.editBtn}>
                  <Pencil size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Edit</span>
                </button>
              </div>
              <p className={styles.summaryLine}>
                <strong>{summaryLocation}</strong> · {summaryDate}
              </p>
              {values.locationDetail.trim() && values.zone !== 'other' && (
                <p className={styles.summaryMeta}>Note: {values.locationDetail.trim()}</p>
              )}
              {isFound && (
                <p className={styles.summaryMeta}>
                  Custody:{' '}
                  {effectiveHeldAt === 'at-desk'
                    ? `Handed to the desk (${deskName})`
                    : 'With me'}
                  {values.hiddenDetail.trim() ? ` · Hidden detail saved` : ''}
                </p>
              )}
            </div>
          </section>

          <div className={styles.deskStrip}>
            <Clock size={15} strokeWidth={1.75} className={styles.deskIcon} aria-hidden="true" />
            <span>
              {deskName} · {deskHours}
            </span>
          </div>
        </div>
      )}

      <div className={styles.actionBar}>
        {step > 1 ? (
          <Button type="button" variant="secondary" onClick={handleBack} className={styles.backBtn}>
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>Back</span>
          </Button>
        ) : (
          <span />
        )}

        {step < 3 ? (
          <Button
            key="next-btn"
            type="button"
            variant="primary"
            onClick={handleNext}
            className={styles.nextBtn}
          >
            <span>Next</span>
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
          </Button>
        ) : (
          <Button
            key="submit-btn"
            type="submit"
            variant="primary"
            disabled={submitting}
            className={styles.submitBtn}
          >
            {isEdit
              ? submitting
                ? 'Saving changes...'
                : 'Save changes'
              : submitting
              ? 'Submitting...'
              : isFound
              ? 'Submit found report'
              : 'Submit lost report'}
          </Button>
        )}
      </div>
    </form>
  );
}
