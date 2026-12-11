import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { forgotPassword } from '../api/auth.js';
import { Button } from '../components/ui/Button.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useMeta } from '../context/MetaContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { validateEmail } from '../utils/validators.js';
import { AuthLayout } from './AuthLayout.jsx';
import styles from './Auth.module.css';

export function ForgotPassword() {
  useDocumentTitle('Reset password');
  const navigate = useNavigate();
  const { directPasswordReset } = useMeta();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    const emailErr = validateEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }

    setSubmitting(true);
    setError('');
    setServerError('');
    setSuccessMsg('');
    try {
      const res = await forgotPassword(email.trim());
      if (res?.devResetPath) {
        navigate(res.devResetPath);
        return;
      }
      setSuccessMsg(
        res?.message || 'If an account matches that email, a password reset link has been sent.'
      );
    } catch (err) {
      if (err?.fields?.email) {
        setError(err.fields.email);
      } else {
        setServerError(err.message || 'Could not request password reset.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Reset password"
      heroSubtitle={
        directPasswordReset
          ? 'Enter your registered email to create a new password.'
          : 'Enter your campus account email to receive a 30-minute reset link.'
      }
      formHeading="Forgot your password?"
    >
      <form onSubmit={handleSubmit} noValidate className={styles.form}>
        {serverError && (
          <div role="alert" className={styles.bannerError}>
            {serverError}
          </div>
        )}
        {successMsg && (
          <div role="status" className={styles.bannerSuccess}>
            {successMsg}
          </div>
        )}

        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@gmail.com or you@atria.edu"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError('');
          }}
          error={error}
        />

        <Button type="submit" variant="primary" disabled={submitting} className={styles.submitBtn}>
          {directPasswordReset
            ? submitting
              ? 'Checking account...'
              : 'Reset password'
            : submitting
              ? 'Sending reset link...'
              : 'Send reset link'}
        </Button>

        <p className={styles.switchLine}>
          Remembered your password? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
