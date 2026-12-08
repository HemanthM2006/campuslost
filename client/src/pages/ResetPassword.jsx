import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../api/auth.js';
import { Button } from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { AuthLayout } from './AuthLayout.jsx';
import styles from './Auth.module.css';

export function ResetPassword() {
  useDocumentTitle('Set new password');
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!token) {
      setServerError('Reset link is missing or incomplete. Request a new password reset.');
      return;
    }
    if (password.length < 8 || password.length > 72) {
      nextErrors.password = 'Password must be 8 to 72 characters';
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setServerError('');
    try {
      await resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      setServerError(err.message || 'Could not reset password.');
      if (err.fields) setErrors(err.fields);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Set new password"
      heroSubtitle="Choose a strong new password of at least 8 characters."
      formHeading="Choose a new password"
    >
      {done ? (
        <div className={styles.form}>
          <div role="status" className={styles.bannerSuccess}>
            Password updated. You can now sign in with your new password.
          </div>
          <Button to="/login" variant="primary" className={styles.submitBtn}>
            Continue to Log in
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className={styles.form}>
          {(!token || serverError) && (
            <div role="alert" className={styles.bannerError}>
              {serverError || 'Reset link is missing or invalid. Request a new reset link.'}
            </div>
          )}

          <TextField
            label="New password"
            type="password"
            required
            maxLength={72}
            autoComplete="new-password"
            placeholder="8 to 72 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />

          <TextField
            label="Confirm new password"
            type="password"
            required
            maxLength={72}
            autoComplete="new-password"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            error={errors.confirmPassword}
          />

          <Button
            type="submit"
            variant="primary"
            disabled={submitting || !token}
            className={styles.submitBtn}
          >
            {submitting ? 'Updating password...' : 'Update password'}
          </Button>

          <p className={styles.switchLine}>
            Need a new link? <Link to="/forgot-password">Request reset again</Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
