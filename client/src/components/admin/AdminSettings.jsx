import { ShieldAlert, Trash2 } from 'lucide-react';
import styles from '../../pages/Admin.module.css';
import { Button } from '../ui/Button.jsx';

export function AdminSettings({ desk, purgePreview, onOpenPurge }) {
  return (
    <div className={styles.settingsGrid}>
      <section aria-label="Security desk configuration" className={styles.card}>
        <h2 className={styles.cardTitle}>Security desk</h2>
        <p className={styles.cardSubhead}>
          Shown on Report lost/found steps and student portal instructions.
        </p>
        <dl className={styles.settingsDl}>
          <div className={styles.settingsRow}>
            <dt>Location</dt>
            <dd>{desk?.name || 'Security desk, Admin building'}</dd>
          </div>
          <div className={styles.settingsRow}>
            <dt>Hours</dt>
            <dd>{desk?.hours || 'Mon to Sat, 9:00 to 17:00'}</dd>
          </div>
          <div className={styles.settingsRow}>
            <dt>Contact email</dt>
            <dd className="mono">{desk?.contactEmail || 'security@campus.edu'}</dd>
          </div>
        </dl>
      </section>

      <section aria-label="Purge closed data" className={styles.dangerCard}>
        <div className={styles.dangerHead}>
          <ShieldAlert
            size={18}
            strokeWidth={1.75}
            className={styles.dangerIcon}
            aria-hidden="true"
          />
          <div>
            <h2 className={styles.cardTitle}>Data retention & purge</h2>
            <p className={styles.cardSubhead}>
              Permanently remove closed, expired, and returned records older than 1 year.
            </p>
          </div>
        </div>

        <div className={styles.previewBox}>
          <span>Eligible for purge right now:</span>
          <strong>
            {purgePreview.loading
              ? 'Calculating...'
              : `${purgePreview.data?.itemsCount ?? 0} report(s) · ${
                  purgePreview.data?.claimsCount ?? 0
                } claim(s) · ${purgePreview.data?.matchesCount ?? 0} match(es) · ${
                  purgePreview.data?.flagsCount ?? 0
                } flag(s)`}
          </strong>
        </div>

        <div>
          <Button size="sm" variant="danger" onClick={onOpenPurge}>
            <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Purge closed data</span>
          </Button>
        </div>
      </section>
    </div>
  );
}
