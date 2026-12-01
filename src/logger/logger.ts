/**
 * Pino logger module following Harbor guide standards
 * - JSON output to stdout
 * - Request context propagation
 * - Event-based logging (area.action.result)
 * - Sensitive field masking
 */
import pino from 'pino';

import { REDACT_PATHS } from '../config/redact.config.js';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';
const LOG_PRETTY = process.env.LOG_PRETTY === 'true' && !IS_PRODUCTION;

/**
 * Base pino logger instance
 */
export const logger = pino({
  level: LOG_LEVEL,
  formatters: {
    level: (label) => {
      return { level: label };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: REDACT_PATHS,
    censor: '****',
  },
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
  transport: LOG_PRETTY
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: process.env.SERVICE_NAME || 'api-starter',
    channel: process.env.LOG_CHANNEL || 'backend-portfolio',
  },
});

/**
 * Create a component-specific logger (for background jobs, workers, etc.)
 *
 * @param component - Component name (e.g., 'export-worker', 'outbox-publisher')
 * @returns Logger instance with component field
 */
export function componentLogger(component: string): pino.Logger {
  return logger.child({ component });
}

/**
 * Log audit events following Harbor standards
 *
 * @param event - Audit event in format: audit.<area>.<action>
 * @param data - Audit data with actorType, action, outcome, etc.
 * @param message - Human-readable message
 */
export function logAudit(
  event: string,
  data: {
    actorType: 'USER' | 'ADMIN' | 'SYSTEM';
    action: 'CREATE' | 'READ' | 'UPDATE' | 'DELETE';
    outcome: 'SUCCESS' | 'FAILURE';
    targetType: string;
    targetId: string;
    changes?: string[];
    reason?: string;
  },
  message: string,
): void {
  logger.info(
    {
      event,
      ...data,
    },
    message,
  );
}
