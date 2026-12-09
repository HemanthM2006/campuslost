import { getCategory, getZone } from '../config/campus.js';

function formatShortName(name) {
  const cleaned = String(name || '').trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

export function publicTitle(item, viewer = null) {
  if (!item) return '';
  const isAdmin = Boolean(viewer && viewer.role === 'admin');
  const reporterId =
    item.reporter && typeof item.reporter === 'object' && item.reporter._id
      ? item.reporter._id.toString()
      : item.reporter
        ? item.reporter.toString()
        : null;
  const viewerId = viewer?._id ? viewer._id.toString() : null;
  const isOwner = Boolean(viewerId && reporterId && viewerId === reporterId);
  if (item.isSensitive && item.type === 'found' && !isOwner && !isAdmin) {
    const categoryLabel = getCategory(item.category)?.label || 'Item';
    const zoneLabel = getZone(item.zone)?.label || item.zone || 'campus';
    return `${categoryLabel} found at ${zoneLabel}`;
  }
  return item.title || '';
}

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
    emailNotifications: u.emailNotifications !== false,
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

  if (!isOwner && !isAdmin && obj.reporter && typeof obj.reporter === 'object' && obj.reporter.name) {
    obj.reporter.name = formatShortName(obj.reporter.name);
  }

  const rawImages = Array.isArray(obj.images) ? obj.images : [];
  const isHiddenSensitiveFound = Boolean(obj.isSensitive && obj.type === 'found' && !isOwner && !isAdmin);
  if (isHiddenSensitiveFound) {
    obj.title = publicTitle(obj, viewer);
    obj.images = [];
    obj.imagesHidden = rawImages.length > 0;
    obj.color = '';
    obj.brand = '';
    obj.description = '';
    obj.detailsHidden = true;
  } else {
    obj.images = rawImages;
    obj.imagesHidden = false;
    obj.detailsHidden = false;
  }

  if (includeHiddenDetail && (isOwner || isAdmin) && rawHidden !== undefined) {
    obj.hiddenDetail = rawHidden;
  }

  if (!isAdmin) {
    delete obj.handover;
    delete obj.approvedClaim;
    delete obj.isHidden;
    delete obj.isDemo;
    delete obj.__v;
  }

  obj.isOwner = isOwner;
  return obj;
}
