import { AuditLog } from '../models/AuditLog.js';

export async function recordAudit({ actor, action, targetType, targetId, meta = {} }) {
  return AuditLog.create({
    actor,
    action,
    targetType,
    targetId,
    meta,
  });
}
