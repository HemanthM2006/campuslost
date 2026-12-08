import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { Checkbox } from '../components/ui/Checkbox.jsx';
import { Select } from '../components/ui/Select.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useAuth } from '../context/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { validateEmail } from '../utils/validators.js';
import { AuthLayout } from './AuthLayout.jsx';
import styles from './Auth.module.css';

export function Register() {
  useDocumentTitle('Register');
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    name: '',
    email: '',
    password: '',
    role: 'student',
    usn: '',
    phone: '',
    acceptTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function setField(key, val) {
    setValues((prev) => ({ ...prev, [key]: val }));
    if (errors[key]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const nextErrors = {};
    if (!values.name.trim()) nextErrors.name = 'Name is required';
    const emailErr = validateEmail(values.email);
    if (emailErr) nextErrors.email = emailErr;
    if (!values.password || values.password.length < 8 || values.password.length > 72) {
      nextErrors.password = 'Password must be 8 to 72 characters';
    }
    if (!values.acceptTerms) {
      nextErrors.acceptTerms = 'You must agree to the Terms of Service and Privacy Policy';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    setServerError('');
    setErrors({});
    try {
      await register({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        usn: values.usn.trim(),
        phone: values.phone.trim(),
        acceptTerms: values.acceptTerms,
      });
      navigate('/me', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Could not create account.');
      if (err.fields) setErrors(err.fields);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      heroTitle="Create an account"
      heroSubtitle="Atria campus students and staff."
      formHeading="Account details"
    >
      <form onSubmit={handleSubmit} noValidate className={styles.form}>
        {serverError && (
          <div role="alert" className={styles.bannerError}>
            {serverError}
          </div>
        )}

        <TextField
          label="Full name"
          required
          autoComplete="name"
          placeholder="Ananya Rao"
          value={values.name}
          onChange={(e) => setField('name', e.target.value)}
          error={errors.name}
        />

        <TextField
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@campus.edu"
          value={values.email}
          onChange={(e) => setField('email', e.target.value)}
          error={errors.email}
        />

        <TextField
          label="Password"
          type="password"
          required
          maxLength={72}
          autoComplete="new-password"
          placeholder="8 to 72 characters"
          helper="8 to 72 characters."
          value={values.password}
          onChange={(e) => setField('password', e.target.value)}
          error={errors.password}
        />

        <div className={styles.rowTwo}>
          <Select
            label="Role"
            value={values.role}
            onChange={(e) => setField('role', e.target.value)}
          >
            <option value="student">Student</option>
            <option value="staff">Staff</option>
          </Select>

          <TextField
            label="USN"
            placeholder="Optional"
            value={values.usn}
            onChange={(e) => setField('usn', e.target.value)}
            error={errors.usn}
          />
        </div>

        <TextField
          label="Phone"
          type="tel"
          placeholder="Optional"
          helper="Optional. Never shown publicly on reports."
          value={values.phone}
          onChange={(e) => setField('phone', e.target.value)}
          error={errors.phone}
        />

        <Checkbox
          checked={values.acceptTerms}
          onChange={(e) => setField('acceptTerms', e.target.checked)}
          label={
            <>
              I agree to the <Link to="/terms">Terms of Service</Link> and{' '}
              <Link to="/privacy">Privacy Policy</Link> (required)
            </>
          }
          error={errors.acceptTerms}
        />

        <Button type="submit" variant="primary" disabled={submitting} className={styles.submitBtn}>
          {submitting ? 'Creating account...' : 'Create account'}
        </Button>

        <p className={styles.switchLine}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
