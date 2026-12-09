import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { changePassword, deleteMe, updateMe } from '../api/auth.js';
import { PageHero } from '../components/layout/PageHero.jsx';
import { Button } from '../components/ui/Button.jsx';
import { ConfirmDialog } from '../components/ui/ConfirmDialog.jsx';
import { TextField } from '../components/ui/TextField.jsx';
import { useAuth } from '../context/useAuth.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import styles from './Settings.module.css';

export function Settings() {
  useDocumentTitle('Settings');
  const { user, updateUser, refresh } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [usn, setUsn] = useState(user?.usn || '');
  const [profileErrors, setProfileErrors] = useState({});
  const [profileStatus, setProfileStatus] = useState('');
  const [profileBannerError, setProfileBannerError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordStatus, setPasswordStatus] = useState('');
  const [passwordBannerError, setPasswordBannerError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const [emailNotifications, setEmailNotifications] = useState(user?.emailNotifications !== false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [notifStatus, setNotifStatus] = useState('');
  const [notifError, setNotifError] = useState('');

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteDialogError, setDeleteDialogError] = useState('');

  const isAdminAccount = user?.role === 'admin';

  async function handleProfileSubmit(e) {
    e.preventDefault();
    const trimmedName = name.trim();
    const errs = {};
    if (!trimmedName) errs.name = 'Name is required.';
    else if (trimmedName.length > 100) errs.name = 'Name must be at most 100 characters.';
    if (phone.trim().length > 30) errs.phone = 'Phone must be at most 30 characters.';
    if (usn.trim().length > 40) errs.usn = 'USN / ID must be at most 40 characters.';

    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      setProfileStatus('');
      return;
    }

    setSavingProfile(true);
    setProfileErrors({});
    setProfileStatus('');
    setProfileBannerError('');
    try {
      const res = await updateMe({
        name: trimmedName,
        phone: phone.trim(),
        usn: usn.trim(),
      });
      if (res?.user) {
        updateUser(res.user);
        setName(res.user.name || '');
        setPhone(res.user.phone || '');
        setUsn(res.user.usn || '');
      }
      setProfileStatus('Profile saved.');
    } catch (err) {
      setProfileBannerError(err.message || 'Could not save your profile.');
      if (err?.fields) setProfileErrors(err.fields);
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!currentPassword) errs.currentPassword = 'Current password is required.';
    if (!newPassword || newPassword.length < 8 || newPassword.length > 72) {
      errs.newPassword = 'Password must be 8 to 72 characters.';
    } else if (newPassword === currentPassword) {
      errs.newPassword = 'New password must be different from your current password.';
    }
    if (confirmPassword !== newPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(errs).length > 0) {
      setPasswordErrors(errs);
      setPasswordStatus('');
      return;
    }

    setChangingPassword(true);
    setPasswordErrors({});
    setPasswordStatus('');
    setPasswordBannerError('');
    try {
      const res = await changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus(
        res?.message || 'Password updated. Other signed-in devices have been logged out.'
      );
    } catch (err) {
      setPasswordBannerError(err.message || 'Could not update your password.');
      if (err?.fields) setPasswordErrors(err.fields);
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleNotificationToggle(e) {
    const nextValue = e.target.checked;
    setEmailNotifications(nextValue);
    setSavingNotifications(true);
    setNotifStatus('');
    setNotifError('');
    try {
      const res = await updateMe({ emailNotifications: nextValue });
      if (res?.user) {
        updateUser(res.user);
        setEmailNotifications(res.user.emailNotifications !== false);
      }
      setNotifStatus(nextValue ? 'Email notifications turned on.' : 'Email notifications turned off.');
    } catch (err) {
      setEmailNotifications(!nextValue);
      setNotifError(err.message || 'Could not update email preferences.');
    } finally {
      setSavingNotifications(false);
    }
  }

  async function handleDeleteAccount() {
    if (!deletePassword) {
      setDeleteDialogError('Enter your current password to confirm account deletion.');
      return;
    }
    setDeletingAccount(true);
    setDeleteDialogError('');
    try {
      await deleteMe(deletePassword);
      setDeleteDialogOpen(false);
      setDeletePassword('');
      await refresh();
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteDialogError(
        err?.fields?.password || err.message || 'Could not delete your account.'
      );
    } finally {
      setDeletingAccount(false);
    }
  }

  return (
    <div className={styles.page}>
      <PageHero
        title="Settings"
        subtitle="Manage your profile details, password, email alerts, and account."
        size="sm"
      />

      <div className={styles.container}>
        <section aria-labelledby="profile-heading" className={styles.card}>
          <h2 id="profile-heading" className={styles.sectionTitle}>
            Profile
          </h2>
          <form onSubmit={handleProfileSubmit} noValidate className={styles.form}>
            {profileBannerError && (
              <div role="alert" className={styles.errorBanner}>
                {profileBannerError}
              </div>
            )}
            {profileStatus && (
              <div role="status" className={styles.successBanner}>
                {profileStatus}
              </div>
            )}

            <TextField
              label="Full name"
              required
              hideRequiredLabel
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (profileErrors.name) setProfileErrors((prev) => ({ ...prev, name: '' }));
              }}
              error={profileErrors.name}
            />

            <TextField
              label="Campus email"
              type="email"
              value={user?.email || ''}
              disabled
              readOnly
              helper="Your registered email address cannot be changed."
            />

            <div className={styles.rowTwo}>
              <TextField
                label="Phone"
                optional
                maxLength={30}
                autoComplete="tel"
                placeholder="e.g. 9876543210"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (profileErrors.phone) setProfileErrors((prev) => ({ ...prev, phone: '' }));
                }}
                error={profileErrors.phone}
              />
              <TextField
                label="USN or Staff ID"
                optional
                maxLength={40}
                placeholder="e.g. 1AT22CS045"
                value={usn}
                onChange={(e) => {
                  setUsn(e.target.value);
                  if (profileErrors.usn) setProfileErrors((prev) => ({ ...prev, usn: '' }));
                }}
                error={profileErrors.usn}
              />
            </div>

            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save profile'}
              </Button>
            </div>
          </form>
        </section>

        <section aria-labelledby="password-heading" className={styles.card}>
          <h2 id="password-heading" className={styles.sectionTitle}>
            Password
          </h2>
          {isAdminAccount ? (
            <p className={styles.note}>
              The Security desk admin password is managed in the server environment (
              <code>ADMIN_PASSWORD</code>).
            </p>
          ) : (
            <form onSubmit={handlePasswordSubmit} noValidate className={styles.form}>
              {passwordBannerError && (
                <div role="alert" className={styles.errorBanner}>
                  {passwordBannerError}
                </div>
              )}
              {passwordStatus && (
                <div role="status" className={styles.successBanner}>
                  {passwordStatus}
                </div>
              )}

              <TextField
                label="Current password"
                type="password"
                required
                hideRequiredLabel
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  if (passwordErrors.currentPassword) {
                    setPasswordErrors((prev) => ({ ...prev, currentPassword: '' }));
                  }
                }}
                error={passwordErrors.currentPassword}
              />

              <div className={styles.rowTwo}>
                <TextField
                  label="New password"
                  type="password"
                  required
                  hideRequiredLabel
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  helper="8 to 72 characters."
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (passwordErrors.newPassword) {
                      setPasswordErrors((prev) => ({ ...prev, newPassword: '' }));
                    }
                  }}
                  error={passwordErrors.newPassword}
                />
                <TextField
                  label="Confirm new password"
                  type="password"
                  required
                  hideRequiredLabel
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (passwordErrors.confirmPassword) {
                      setPasswordErrors((prev) => ({ ...prev, confirmPassword: '' }));
                    }
                  }}
                  error={passwordErrors.confirmPassword}
                />
              </div>

              <div className={styles.actions}>
                <Button type="submit" variant="secondary" disabled={changingPassword}>
                  {changingPassword ? 'Updating...' : 'Update password'}
                </Button>
              </div>
            </form>
          )}
        </section>

        <section aria-labelledby="notifications-heading" className={styles.card}>
          <h2 id="notifications-heading" className={styles.sectionTitle}>
            Notifications
          </h2>
          {notifError && (
            <div role="alert" className={styles.errorBanner}>
              {notifError}
            </div>
          )}
          <label className={styles.toggleRow}>
            <input
              type="checkbox"
              checked={emailNotifications}
              disabled={savingNotifications}
              onChange={handleNotificationToggle}
              className={styles.checkbox}
            />
            <span className={styles.toggleText}>
              <span className={styles.toggleLabel}>Email notifications</span>
              <span className={styles.toggleHelper}>
                Send email updates for possible matches, new claims, decisions, and claim messages.
              </span>
            </span>
          </label>
          {notifStatus && (
            <p role="status" className={styles.inlineStatus}>
              {notifStatus}
            </p>
          )}
        </section>

        <section aria-labelledby="danger-heading" className={`${styles.card} ${styles.dangerCard}`}>
          <h2 id="danger-heading" className={styles.sectionTitle}>
            Danger zone
          </h2>
          {isAdminAccount ? (
            <p className={styles.note}>
              The fixed Security desk admin account cannot be deleted from Settings.
            </p>
          ) : (
            <>
              <p className={styles.note}>
                Deleting your account closes your open reports, withdraws your active claims, and
                removes your profile permanently.
              </p>
              <div className={styles.actions}>
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => {
                    setDeleteDialogError('');
                    setDeletePassword('');
                    setDeleteDialogOpen(true);
                  }}
                >
                  Delete my account
                </Button>
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Delete my account"
        message="This closes your open reports, withdraws your active claims, and deletes your account permanently."
        confirmLabel="Delete my account"
        confirmVariant="danger"
        busy={deletingAccount}
        onConfirm={handleDeleteAccount}
        onCancel={() => {
          if (!deletingAccount) {
            setDeleteDialogOpen(false);
            setDeletePassword('');
            setDeleteDialogError('');
          }
        }}
      >
        <TextField
          label="Current password"
          type="password"
          required
          autoComplete="current-password"
          placeholder="Enter your password to confirm"
          value={deletePassword}
          onChange={(e) => {
            setDeletePassword(e.target.value);
            if (deleteDialogError) setDeleteDialogError('');
          }}
          error={deleteDialogError}
        />
      </ConfirmDialog>
    </div>
  );
}
