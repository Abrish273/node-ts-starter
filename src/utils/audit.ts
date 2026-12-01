/**
 * Audit logging utilities following Harbor guide
 * Every user or staff action writes one audit line
 */
import { logAudit } from '../logger/logger.js';

export type ActorType = 'USER' | 'ADMIN' | 'SYSTEM';
export type ActionType = 'CREATE' | 'READ' | 'UPDATE' | 'DELETE';
export type OutcomeType = 'SUCCESS' | 'FAILURE';

export interface AuditEvent {
  area: string;
  action: string;
  actorType: ActorType;
  actionType: ActionType;
  outcome: OutcomeType;
  targetType: string;
  targetId: string;
  changes?: string[];
  reason?: string;
  message: string;
}

/**
 * Log user authentication event
 */
export function auditUserLogin(data: {
  userId: string;
  email: string;
  outcome: OutcomeType;
  reason?: string;
}): void {
  logAudit(
    'audit.user.login',
    {
      actorType: 'USER',
      action: 'READ',
      outcome: data.outcome,
      targetType: 'SESSION',
      targetId: data.userId,
      reason: data.reason,
    },
    `user login ${data.outcome.toLowerCase()}: ${data.email}`,
  );
}

/**
 * Log user logout event
 */
export function auditUserLogout(data: { userId: string; email: string }): void {
  logAudit(
    'audit.user.logout',
    {
      actorType: 'USER',
      action: 'DELETE',
      outcome: 'SUCCESS',
      targetType: 'SESSION',
      targetId: data.userId,
    },
    `user logged out: ${data.email}`,
  );
}

/**
 * Log resource creation
 */
export function auditResourceCreated(data: {
  userId: string;
  resourceId: string;
  resourceType: string;
}): void {
  logAudit(
    'audit.resource.created',
    {
      actorType: 'USER',
      action: 'CREATE',
      outcome: 'SUCCESS',
      targetType: data.resourceType.toUpperCase(),
      targetId: data.resourceId,
    },
    `resource created: ${data.resourceType}`,
  );
}

/**
 * Log resource update
 */
export function auditResourceUpdated(data: {
  userId: string;
  resourceId: string;
  resourceType: string;
  changes: string[];
}): void {
  logAudit(
    'audit.resource.updated',
    {
      actorType: 'USER',
      action: 'UPDATE',
      outcome: 'SUCCESS',
      targetType: data.resourceType.toUpperCase(),
      targetId: data.resourceId,
      changes: data.changes,
    },
    `resource updated: ${data.resourceType}`,
  );
}

/**
 * Log resource deletion
 */
export function auditResourceDeleted(data: {
  userId: string;
  resourceId: string;
  resourceType: string;
}): void {
  logAudit(
    'audit.resource.deleted',
    {
      actorType: 'USER',
      action: 'DELETE',
      outcome: 'SUCCESS',
      targetType: data.resourceType.toUpperCase(),
      targetId: data.resourceId,
    },
    `resource deleted: ${data.resourceType}`,
  );
}
