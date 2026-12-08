const ACTION_LABELS = {
  'claim.approve': 'Approved claim',
  'claim.reject': 'Rejected claim',
  'claim.complete': 'Completed claim handover',
  'item.handover': 'Handed over at desk',
  'item.walkin': 'Logged walk-in item',
  'item.hide': 'Hid report',
  'item.unhide': 'Unhid report',
  'item.close': 'Closed report',
  'item.status': 'Updated report status',
  'item.bulkClose': 'Bulk closed reports',
  'item.bulkHide': 'Bulk hid reports',
  'item.bulkUnhide': 'Bulk unhid reports',
  'flag.resolve': 'Resolved flag',
  'flag.reopen': 'Reopened flag',
  'user.disable': 'Disabled user',
  'user.enable': 'Enabled user',
  'user.makeAdmin': 'Promoted user to Admin',
  'user.update': 'Updated user',
  'system.purgeClosed': 'Purged old closed data',
};

export function formatAuditActionLabel(action) {
  return ACTION_LABELS[action] || action || 'Admin action';
}

export function formatAuditMetaDetail(log) {
  if (!log) return '';
  const m = log.meta || {};
  if (log.action === 'item.handover' && m.collectorUsn) {
    return `USN ${m.collectorUsn} · ID checked`;
  }
  if (log.action === 'claim.reject' && m.note) {
    return `Reason: ${m.note}`;
  }
  if (log.action === 'claim.approve' && m.note) {
    return `Note: ${m.note}`;
  }
  if (log.action === 'item.status' && m.to) {
    return `${m.from || ''} -> ${m.to}`;
  }
  if (
    (log.action === 'item.bulkClose' ||
      log.action === 'item.bulkHide' ||
      log.action === 'item.bulkUnhide') &&
    typeof m.count === 'number'
  ) {
    return `${m.count} report(s)`;
  }
  if (log.action === 'system.purgeClosed' && typeof m.deletedItems === 'number') {
    return `Deleted ${m.deletedItems} item(s), ${m.deletedClaims || 0} claim(s)`;
  }
  return '';
}
