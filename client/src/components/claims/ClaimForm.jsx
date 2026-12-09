import { useState } from 'react';
import { useMeta } from '../../context/MetaContext.jsx';
import { validateClaimForm } from '../../utils/validators.js';
import { LocationFields } from '../items/LocationFields.jsx';
import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';
import { TextArea } from '../ui/TextArea.jsx';
import { TextField } from '../ui/TextField.jsx';
import styles from './ClaimForm.module.css';

export function ClaimForm({
  myLostItems = [],
  defaultLostItemId = '',
  onSubmit,
  submitting = false,
  serverError,
}) {
  const { formatLocation } = useMeta();

  const [identifyingDetails, setIdentifyingDetails] = useState('');
  const [zone, setZone] = useState('');
  const [floor, setFloor] = useState('');
  const [locationDetail, setLocationDetail] = useState('');
  const [whenLost, setWhenLost] = useState('');
  const [lostItemId, setLostItemId] = useState(defaultLostItemId);
  const [errors, setErrors] = useState({});

  function clearError(key) {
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
    const clientErrors = validateClaimForm({
      identifyingDetails,
      zone,
      locationDetail,
      whenLost,
    });
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    const baseLocation = formatLocation({ zone, floor, locationDetail });
    const whereLost =
      zone !== 'other' && locationDetail.trim()
        ? `${baseLocation} (${locationDetail.trim()})`
        : baseLocation;

    try {
      await onSubmit({
        lostItem: lostItemId || undefined,
        answers: {
          identifyingDetails: identifyingDetails.trim(),
          whereLost,
          whenLost: whenLost.trim(),
        },
      });
    } catch (err) {
      if (err?.fields) {
        setErrors(err.fields);
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      {serverError && (
        <div role="alert" className={styles.bannerError}>
          {serverError}
        </div>
      )}

      <TextArea
        label="Identifying details"
        required
        rows={4}
        minLength={20}
        maxLength={1000}
        placeholder="Describe unique marks, contents, serial number, wallpaper, stickers, or scratches that prove this item is yours."
        helper="At least 20 characters."
        value={identifyingDetails}
        onChange={(e) => {
          setIdentifyingDetails(e.target.value);
          clearError('identifyingDetails');
        }}
        error={errors.identifyingDetails || errors['answers.identifyingDetails']}
      />

      <LocationFields
        zone={zone}
        floor={floor}
        locationDetail={locationDetail}
        whereLabel="Where did you lose it?"
        onChange={(loc) => {
          setZone(loc.zone);
          setFloor(loc.floor);
          setLocationDetail(loc.locationDetail);
          setErrors((prev) => {
            const next = { ...prev };
            delete next.zone;
            delete next.floor;
            delete next.locationDetail;
            return next;
          });
        }}
        errors={errors}
      />

      <TextField
        label="When did you lose it?"
        required
        maxLength={200}
        placeholder="e.g. Tuesday 10 Dec around 2:30 PM"
        value={whenLost}
        onChange={(e) => {
          setWhenLost(e.target.value);
          clearError('whenLost');
        }}
        error={errors.whenLost || errors['answers.whenLost']}
      />

      {myLostItems.length > 0 && (
        <Select
          label="Link one of your lost reports"
          helper="Optional. Linking your lost report marks it returned automatically when the handover completes."
          value={lostItemId}
          onChange={(e) => setLostItemId(e.target.value)}
          error={errors.lostItem}
        >
          <option value="">Do not link a lost report</option>
          {myLostItems.map((item) => (
            <option key={item._id} value={item._id}>
              {item.refCode} - {item.title}
            </option>
          ))}
        </Select>
      )}

      <div className={styles.actions}>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Submitting claim...' : 'Submit claim'}
        </Button>
      </div>
    </form>
  );
}
