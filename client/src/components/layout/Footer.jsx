import { Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useMeta } from '../../context/MetaContext.jsx';
import styles from './Footer.module.css';

const CURRENT_YEAR = new Date().getFullYear();

export function Footer() {
  const { desk } = useMeta();
  const year = CURRENT_YEAR;

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.columns}>
          <div className={styles.col}>
            <div className={styles.brand}>
              <Tag size={18} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
              <span className={styles.wordmark}>CampusLost</span>
            </div>
            <p className={styles.blurb}>
              Lost and found board for the Atria campus. Match reports cleanly and verify handovers
              with college ID.
            </p>
          </div>

          <div className={styles.col}>
            <h2 className={styles.heading}>Links</h2>
            <nav aria-label="Footer navigation" className={styles.linkList}>
              <Link to="/browse" className={styles.link}>
                Browse reports
              </Link>
              <Link to="/report/lost" className={styles.link}>
                Report lost item
              </Link>
              <Link to="/report/found" className={styles.link}>
                Report found item
              </Link>
              <Link to="/terms" className={styles.link}>
                Terms of service
              </Link>
              <Link to="/privacy" className={styles.link}>
                Privacy policy
              </Link>
            </nav>
          </div>

          <div className={styles.col}>
            <h2 className={styles.heading}>Security desk</h2>
            <div className={styles.deskInfo}>
              <p className={styles.deskLine}>Admin building</p>
              <p className={styles.deskLine}>Mon-Sat, 9:00-17:00</p>
              {desk?.contactEmail ? (
                <a href={`mailto:${desk.contactEmail}`} className={styles.link}>
                  {desk.contactEmail}
                </a>
              ) : (
                <a href="mailto:security@campus.edu" className={styles.link}>
                  security@campus.edu
                </a>
              )}
            </div>
          </div>
        </div>

        <div className={styles.bottom}>
          <span>Atria Campus Lost and Found</span>
          <span className={styles.year}>{year}</span>
        </div>
      </div>
    </footer>
  );
}
