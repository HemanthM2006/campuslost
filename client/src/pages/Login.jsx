import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useAuth } from '../context/useAuth.js';
import { useMeta } from '../context/MetaContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { validateEmail } from '../utils/validators.js';
import { AuthLayout } from './AuthLayout.jsx';
import styles from './Auth.module.css';

export function Login() {
  useDocumentTitle('Log in');
  const { login, sessionExpiredMessage } = useAuth();
  const { passwordResetEnabled } = useMeta();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/me';
  const sessionMessage = location.state?.sessionMessage || sessionExpiredMessage || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Could not log in.');
      if (err.fields) setErrors(err.fields);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Log in"
      heroSubtitle="Sign in to report lost or found items and manage claims."
      formHeading="Account sign in"
    >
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
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@campus.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />

        <TextField
          label="Password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Enter your password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        {passwordResetEnabled && (
          <div className={styles.forgotRow}>
            <Link to="/forgot-password" className={styles.forgotLink}>
              Forgot password?
            </Link>
          </div>
        )}

        <Button type="submit" variant="primary" disabled={submitting} className={styles.submitBtn}>
          {submitting ? 'Logging in...' : 'Log in'}
        </Button>

        <p className={styles.switchLine}>
          Need an account? <Link to="/register">Register</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
