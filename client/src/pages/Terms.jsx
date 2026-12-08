import { PageHero } from '../components/layout/PageHero.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './StaticPage.module.css';

export function Terms() {
  useDocumentTitle('Terms of service');
  const { desk } = useMeta();

  return (
    <div className={styles.page}>
      <PageHero
        title="Terms of service"
        subtitle="Last updated: 8 Dec 2026 · Atria CampusLost"
        size="sm"
      />

      <div className={styles.container}>
        <article className={styles.card}>
          <ol className={styles.sections}>
            <li>
              <h2>Who can use CampusLost</h2>
              <p>
                CampusLost is for current students and staff of the Atria campus using a valid college email address.
              </p>
            </li>
            <li>
              <h2>Honest reporting</h2>
              <p>
                You agree to report only genuine lost or found items, describe them accurately, and pick the real campus location where the item was lost or found.
              </p>
            </li>
            <li>
              <h2>No false claims</h2>
              <p>
                Submitting false claims, guessing ownership details, or harassing another user is prohibited. Accounts involved in false claims or abuse may be suspended by an administrator.
              </p>
            </li>
            <li>
              <h2>Custody and handover</h2>
              <p>
                CampusLost is a campus notice board and does not take physical custody of items. Handover takes place either at {desk?.name || 'the Security desk, Admin building'} or directly between the finder and the owner on campus.
              </p>
            </li>
            <li>
              <h2>Sensitive items</h2>
              <p>
                Found ID cards, wallets, phones, keys, and laptops must be handed in at {desk?.name || 'the Security desk, Admin building'}. Only an administrator approves claims for sensitive or desk-held items, and claimants must show a valid college ID at pickup.
              </p>
            </li>
            <li>
              <h2>Admin moderation</h2>
              <p>
                CampusLost administrators may edit, close, expire, or remove reports and resolve flags to keep listings accurate and safe.
              </p>
            </li>
            <li>
              <h2>Report expiry</h2>
              <p>
                Unclaimed open or matched reports automatically expire after the configured retention period (<span className="mono">60</span> days by default).
              </p>
            </li>
            <li>
              <h2>Limitation of liability</h2>
              <p>
                CampusLost is provided as a student-built campus utility without warranty. Neither the developers nor the college guarantee that a lost item will be recovered.
              </p>
            </li>
            <li>
              <h2>Changes to these terms</h2>
              <p>
                These terms may be updated as campus procedures change. Continued use of the board after updates means you accept the revised terms.
              </p>
            </li>
            <li>
              <h2>Contact</h2>
              <p>
                Questions about these terms or a desk-held item can be sent to{' '}
                <a href={`mailto:${desk?.contactEmail || 'security@campus.edu'}`}>
                  {desk?.contactEmail || 'security@campus.edu'}
                </a>
                .
              </p>
            </li>
          </ol>

          <p className={styles.draftNote}>
            This policy is a student project draft and should be reviewed by the college before real use.
          </p>
        </article>
      </div>
    </div>
  );
}
