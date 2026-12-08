export function sanitizeUser(userDoc) {
  if (!userDoc) return null;
  const u = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    usn: u.usn || '',
    phone: u.phone || '',
    isBanned: Boolean(u.isBanned),
    acceptedTermsAt: u.acceptedTermsAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function serializeItem(itemDoc, viewer = null, { includeHiddenDetail = false } = {}) {
  if (!itemDoc) return null;
  const obj = typeof itemDoc.toObject === 'function' ? itemDoc.toObject() : { ...itemDoc };

  const rawHidden = obj.hiddenDetail;
  delete obj.hiddenDetail;

  let reporterId = null;
  if (obj.reporter && typeof obj.reporter === 'object' && obj.reporter._id) {
    reporterId = obj.reporter._id.toString();
    obj.reporter = {
      _id: obj.reporter._id,
      name: obj.reporter.name,
      role: obj.reporter.role,
    };
  } else if (obj.reporter) {
    reporterId = obj.reporter.toString();
  }

  const viewerId = viewer?._id ? viewer._id.toString() : null;
  const isOwner = Boolean(viewerId && reporterId && viewerId === reporterId);
  const isAdmin = Boolean(viewer && viewer.role === 'admin');

  if (obj.isSensitive && !isOwner && !isAdmin) {
    obj.images = [];
    obj.imagesHidden = true;
  } else {
    obj.images = Array.isArray(obj.images) ? obj.images : [];
    obj.imagesHidden = false;
  }

  if (includeHiddenDetail && (isOwner || isAdmin) && rawHidden !== undefined) {
    obj.hiddenDetail = rawHidden;
  }

  if (!isAdmin) {
    delete obj.handover;
  }

  obj.isOwner = isOwner;
  return obj;
}
