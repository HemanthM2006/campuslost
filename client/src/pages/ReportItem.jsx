import { ChevronDown, HelpCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { createItem, getItem } from '../api/items.js';
import { ItemForm } from '../components/items/ItemForm.jsx';
import { PageHero } from '../components/layout/PageHero.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './ReportItem.module.css';

export function ReportItem({ type }) {
  const isFound = type === 'found';
  useDocumentTitle(isFound ? 'Report found item' : 'Report lost item');

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const forLostId = isFound ? searchParams.get('forLost') || '' : '';
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [forLostItem, setForLostItem] = useState(null);
  const activeForLostItem = forLostId && forLostItem?._id === forLostId ? forLostItem : null;

  useEffect(() => {
    if (!forLostId) return undefined;
    let cancelled = false;
    getItem(forLostId)
      .then((res) => {
        if (cancelled) return;
        const item = res?.item;
        if (
          item &&
          !item.isHidden &&
          item.type === 'lost' &&
          ['open', 'matched'].includes(item.status) &&
          !item.isOwner
        ) {
          setForLostItem(item);
        } else {
          setForLostItem(null);
        }
      })
      .catch(() => {
        if (!cancelled) setForLostItem(null);
      });
    return () => {
      cancelled = true;
    };
  }, [forLostId]);

  const initialValues = {
    category: searchParams.get('category') || '',
    zone: searchParams.get('zone') || '',
    floor: searchParams.get('floor') || '',
  };

  async function handleSubmit(formData) {
    setSubmitting(true);
    setServerError('');
    try {
      if (isFound && activeForLostItem?._id) {
        formData.append('forLost', activeForLostItem._id);
      }
      const res = await createItem(formData);
      navigate(`/items/${res.item._id}`);
    } catch (err) {
      setServerError(err.message || 'Could not submit report.');
      throw err;
    } finally {
      setSubmitting(false);
    }
  }

  const nextSteps = isFound
    ? [
        'We compare your report against active lost reports automatically.',
        'Your hidden detail stays private and helps verify genuine claims.',
        'Sensitive items stay at the Security desk until ID-checked pickup.',
      ]
    : [
        'We compare your description, campus zone, and date against found items.',
        'You receive a notification whenever a likely match appears.',
        'Submit a claim with identifying proof and bring your college ID to collect.',
      ];

  return (
    <div className={styles.page}>
      <PageHero
        title={isFound ? 'Report a found item' : 'Report a lost item'}
        subtitle={
          isFound
            ? 'Takes under a minute. Help the owner verify and claim it.'
            : 'Takes under a minute. We match automatically against found reports.'
        }
        size="sm"
      />

      <div className={styles.container}>
        <div className={styles.shell}>
          {activeForLostItem && (
            <div className={styles.forLostBanner}>
              You&apos;re reporting that you found: <strong>{activeForLostItem.title}</strong> (
              {activeForLostItem.refCode}). The owner will be notified.
            </div>
          )}
          <div className={styles.howBar}>
            <button
              type="button"
              aria-expanded={guideOpen}
              aria-controls="report-how-it-works"
              onClick={() => setGuideOpen((prev) => !prev)}
              className={styles.howToggle}
            >
              <span className={styles.howLeft}>
                <HelpCircle size={16} strokeWidth={1.75} className={styles.howIcon} aria-hidden="true" />
                <span>How it works</span>
              </span>
              <ChevronDown
                size={16}
                strokeWidth={1.75}
                className={`${styles.howChevron} ${guideOpen ? styles.howChevronOpen : ''}`}
                aria-hidden="true"
              />
            </button>

            {guideOpen && (
              <div id="report-how-it-works" className={styles.howPanel}>
                <ol className={styles.stepList}>
                  {nextSteps.map((step, idx) => (
                    <li key={step} className={styles.stepItem}>
                      <span className={styles.stepNum}>{idx + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>

          <ItemForm
            key={type}
            type={type}
            initialValues={initialValues}
            onSubmit={handleSubmit}
            submitting={submitting}
            serverError={serverError}
          />
        </div>
      </div>
    </div>
  );
}
