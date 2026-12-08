import { Compass, GraduationCap, Shield, Tag } from 'lucide-react';
import { PageHero } from '../components/layout/PageHero.jsx';
import { MapBackdrop } from '../components/ui/MapBackdrop.jsx';
import styles from './Auth.module.css';

const CAMPUS_FACTS = [
  { icon: Compass, text: 'Reports are matched automatically' },
  { icon: Shield, text: 'Sensitive items stay at the Security desk' },
  { icon: GraduationCap, text: 'Free for Atria students & staff' },
];

export function AuthLayout({ heroTitle, heroSubtitle, formHeading, children }) {
  return (
    <div className={styles.page}>
      <PageHero title={heroTitle} subtitle={heroSubtitle} size="sm" />

      <div className={styles.container}>
        <div className={styles.splitCard}>
          <aside aria-label="About CampusLost" className={styles.mapPanel}>
            <MapBackdrop variant="panel" />
            <div className={styles.mapPanelContent}>
              <div className={styles.brand}>
                <Tag size={20} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
                <span className={styles.wordmark}>CampusLost</span>
              </div>

              <p className={styles.promise}>
                Lost it on campus? Someone probably found it.
              </p>

              <ul className={styles.factList}>
                {CAMPUS_FACTS.map(({ icon: FactIcon, text }) => (
                  <li key={text} className={styles.factItem}>
                    <FactIcon size={18} strokeWidth={1.75} className={styles.factIcon} aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <section aria-label={formHeading} className={styles.formCard}>
            <h2 className={styles.formHeading}>{formHeading}</h2>
            {children}
          </section>
        </div>
      </div>
    </div>
  );
}
