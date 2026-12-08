import { useEffect, useRef } from 'react';
import { useMeta } from '../../context/MetaContext.jsx';
import { Select } from '../ui/Select.jsx';
import { TextField } from '../ui/TextField.jsx';
import styles from './LocationFields.module.css';

export function LocationFields({
  zone,
  floor,
  locationDetail,
  onChange,
  errors = {},
  whereLabel = 'Where',
}) {
  const { zones, floors, isIndoor } = useMeta();
  const detailRef = useRef(null);
  const prevZoneRef = useRef(zone);

  const indoor = isIndoor(zone);
  const isOther = zone === 'other';

  useEffect(() => {
    if (prevZoneRef.current !== 'other' && zone === 'other') {
      detailRef.current?.focus();
    }
    prevZoneRef.current = zone;
  }, [zone]);

  function handleZoneChange(e) {
    const nextZone = e.target.value;
    const nextIndoor = isIndoor(nextZone);
    onChange({
      zone: nextZone,
      floor: nextIndoor ? floor : '',
      locationDetail,
    });
  }

  function handleFloorChange(e) {
    onChange({
      zone,
      floor: e.target.value,
      locationDetail,
    });
  }

  function handleDetailChange(e) {
    onChange({
      zone,
      floor,
      locationDetail: e.target.value,
    });
  }

  return (
    <div className={styles.group}>
      <Select
        label={whereLabel}
        required
        value={zone}
        onChange={handleZoneChange}
        error={errors.zone}
      >
        <option value="">Select campus location</option>
        {zones.map((z) => (
          <option key={z.id} value={z.id}>
            {z.label}
          </option>
        ))}
      </Select>

      {indoor && (
        <Select
          label="Floor"
          helper="Optional. Pick a floor if known."
          value={floor}
          onChange={handleFloorChange}
          error={errors.floor}
        >
          <option value="">Floor not specified</option>
          {floors.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </Select>
      )}

      <TextField
        ref={detailRef}
        label="Location detail"
        required={isOther}
        placeholder="e.g. near the water cooler"
        helper={
          isOther
            ? 'Required when location is Other (max 120 characters).'
            : 'Optional landmark or bench note (max 120 characters).'
        }
        maxLength={120}
        value={locationDetail}
        onChange={handleDetailChange}
        error={errors.locationDetail}
      />
    </div>
  );
}
