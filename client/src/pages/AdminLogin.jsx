import { Clock, KeyRound, ShieldCheck, Tag } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { MapBackdrop } from '../components/ui/MapBackdrop.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useAuth } from '../context/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { validateEmail } from '../utils/validators.js';
import styles from './AdminLogin.module.css';

const DESK_NOTES = [
  { icon: ShieldCheck, text: 'Authorised Campus Security desk staff only' },
  { icon: KeyRound, text: 'Manage sensitive items, claims, flags, and handovers' },
  { icon: Clock, text: 'Security desk: Admin building, Mon-Sat 9:00-17:00' },
];

export function AdminLogin() {
  useDocumentTitle('Security desk / Admin sign in');
  const { user, loginAdmin, sessionExpiredMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/admin';
  const sessionMessage = location.state?.sessionMessage || sessionExpiredMessage || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user?.role === 'admin') {
    return <Navigate to={redirectTo} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = {};
    const emailErr = validateEmail(email);
    if (emailErr) nextErrors.email = emailErr;
    if (!password) nextErrors.password = 'Password is required';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setServerError('');
    setErrors({});
    try {
      await loginAdmin({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Could not sign in as admin.');
      if (err.fields) setErrors(err.fields);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={styles.page}>
      <a href="#main" className="skipLink">
        Skip to content
      </a>
      <header className={styles.topBar}>
        <div className={styles.topBarInner}>
          <Link to="/" className={styles.topBrand}>
            <Tag size={20} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
            <span className={styles.wordmark}>CampusLost</span>
          </Link>
          <Link to="/browse" className={styles.boardLink}>
            Public board
          </Link>
        </div>
      </header>

      <div className={styles.heroWrap}>
        <section aria-labelledby="admin-login-heading" className={styles.hero}>
          <MapBackdrop variant="hero" />
          <div className={styles.heroInner}>
            <h1 id="admin-login-heading" className={styles.heroTitle}>
              Security desk / Admin
            </h1>
            <p className={styles.heroSubtitle}>
              Sign in with your administrator credentials to open the CampusLost Admin portal.
            </p>
          </div>
        </section>
        <div aria-hidden="true" className={styles.heroFade} />
      </div>

      <main id="main" tabIndex={-1} className={styles.container}>
        <div className={styles.splitCard}>
          <aside aria-label="Security desk information" className={styles.mapPanel}>
            <MapBackdrop variant="panel" />
            <div className={styles.mapPanelContent}>
              <div className={styles.panelBrand}>
                <Tag size={20} strokeWidth={1.75} className={styles.logoMark} aria-hidden="true" />
                <span className={styles.panelWordmark}>Admin portal</span>
              </div>

              <p className={styles.promise}>
                Security desk custody, verification, and campus oversight.
              </p>

              <ul className={styles.factList}>
                {DESK_NOTES.map(({ icon: NoteIcon, text }) => (
                  <li key={text} className={styles.factItem}>
                    <NoteIcon size={18} strokeWidth={1.75} className={styles.factIcon} aria-hidden="true" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <section aria-label="Administrator sign in form" className={styles.formCard}>
            <h2 className={styles.formHeading}>Administrator sign in</h2>
            <form onSubmit={handleSubmit} noValidate className={styles.form}>
              {sessionMessage && !serverError && (
                <div role="status" className={styles.bannerError}>
                  {sessionMessage}
                </div>
              )}
              {serverError && (
                <div role="alert" className={styles.bannerError}>
                  {serverError}
                </div>
              )}

              <TextField
                label="Admin email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@campus.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />

              <TextField
                label="Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />

              <Button type="submit" variant="primary" disabled={submitting} className={styles.submitBtn}>
                {submitting ? 'Signing in...' : 'Sign in to Admin portal'}
              </Button>

              <p className={styles.switchLine}>
                Student or staff? <Link to="/login">Sign in to My activity</Link>
              </p>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
