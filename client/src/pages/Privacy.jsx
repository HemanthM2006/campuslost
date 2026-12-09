import { PageHero } from '../components/layout/PageHero.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './StaticPage.module.css';

export function Privacy() {
  useDocumentTitle('Privacy policy');
  const { desk } = useMeta();

  return (
    <div className={styles.page}>
      <PageHero
        title="Privacy policy"
        subtitle="Last updated: 8 Dec 2026 · How report and verification details are handled"
        size="sm"
      />

      <div className={styles.container}>
        <article className={styles.card}>
          <ol className={styles.sections}>
            <li>
              <h2>What we collect</h2>
              <p>
                We store your name, college email address, role, optional USN and phone number, any lost or found reports you submit (including campus zone, floor, and uploaded photos), and claim answers and messages.
              </p>
            </li>
            <li>
              <h2>Why we collect it</h2>
              <p>
                This information is used solely to display campus reports, match lost and found items, verify ownership during claims, and notify you about matches, claims, and messages.
              </p>
            </li>
            <li>
              <h2>Public vs. private fields</h2>
              <p>
                Public reports show the item details, campus location, date, and your display name. Your email address, phone number, and finder hidden details are never shown on public listings. Photos of sensitive items are hidden from everyone except the reporter and administrators.
              </p>
            </li>
            <li>
              <h2>Photo metadata removal</h2>
              <p>
                When you upload a photo, the server strips all EXIF and GPS location metadata and re-encodes the image before saving it.
              </p>
            </li>
            <li>
              <h2>Claim messages</h2>
              <p>
                Messages sent inside a claim thread are visible only to the claimant, the finder of that item, and campus administrators.
              </p>
            </li>
            <li>
              <h2>Retention</h2>
              <p>
                Open and matched reports expire automatically after the retention period (<span className="mono">60</span> days by default). Closed, expired, and returned records are eligible for deletion after one year.
              </p>
            </li>
            <li>
              <h2>Cookies</h2>
              <p>
                CampusLost sets one HTTP-only session cookie to keep you signed in. There are no advertising cookies, third-party trackers, or analytics scripts.
              </p>
            </li>
            <li>
              <h2>Your rights</h2>
              <p>
                You can view and edit your open or matched reports and withdraw pending claims from My activity, and delete your account at any time from Settings. Deleting your account closes your open reports and removes your user profile.
              </p>
            </li>
            <li>
              <h2>Contact</h2>
              <p>
                For privacy or data requests, email{' '}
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
