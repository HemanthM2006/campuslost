export function validateEmail(email) {
  if (!email || !email.trim()) return 'Email is required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address';
  }
  return '';
}

export function validateItemStep(step, values, { isIndoor }) {
  const fields = {};

  if (step === 1) {
    if (!values.category) fields.category = 'Pick a category';

    const title = values.title?.trim() || '';
    if (!title) fields.title = 'Enter a short item title';
    else if (title.length > 80) fields.title = 'Title must be 80 characters or fewer';

    const description = values.description?.trim() || '';
    if (!description) fields.description = 'Add a short description';
    else if (description.length > 1000) {
      fields.description = 'Description must be 1000 characters or fewer';
    }

    if ((values.color?.trim() || '').length > 40) {
      fields.color = 'Color must be 40 characters or fewer';
    }
    if ((values.brand?.trim() || '').length > 60) {
      fields.brand = 'Brand must be 60 characters or fewer';
    }
  }

  if (step === 2) {
    if (!values.zone) fields.zone = 'Select a campus location';
    if (values.floor && !isIndoor(values.zone)) {
      fields.floor = 'Floor is only allowed for indoor zones';
    }
    const detail = values.locationDetail?.trim() || '';
    if (values.zone === 'other' && !detail) {
      fields.locationDetail = 'Describe the location when choosing Other';
    } else if (detail.length > 120) {
      fields.locationDetail = 'Location detail must be 120 characters or fewer';
    }

    if (!values.date) {
      fields.date = 'Choose a date';
    } else {
      const selected = new Date(`${values.date}T00:00:00`);
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (Number.isNaN(selected.getTime())) {
        fields.date = 'Choose a valid date';
      } else if (selected.getTime() > today.getTime()) {
        fields.date = 'Date cannot be in the future';
      }
    }

    if ((values.hiddenDetail?.trim() || '').length > 300) {
      fields.hiddenDetail = 'Hidden detail must be 300 characters or fewer';
    }
  }

  return fields;
}

export function validateItemForm(values, { isIndoor }) {
  return {
    ...validateItemStep(1, values, { isIndoor }),
    ...validateItemStep(2, values, { isIndoor }),
  };
}

export function validateClaimForm(values) {
  const fields = {};
  if (!values.identifyingDetails?.trim()) {
    fields.identifyingDetails = 'Identifying details are required';
  } else if (values.identifyingDetails.trim().length < 20) {
    fields.identifyingDetails = 'Please write at least 20 characters describing the item';
  }

  if (!values.zone) {
    fields.zone = 'Select where you lost the item';
  } else if (values.zone === 'other' && !values.locationDetail?.trim()) {
    fields.locationDetail = 'Describe the location when choosing Other';
  }

  if (!values.whenLost?.trim()) {
    fields.whenLost = 'Enter approximately when you lost the item';
  }

  return fields;
}
