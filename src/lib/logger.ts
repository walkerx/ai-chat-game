import pino from 'pino';

/**
 * Logger configuration for AI Chat Game
 * Simplified to avoid worker thread issues with pino-pretty
 *
 * FIXED: No transport configuration to prevent worker thread errors
 * - Direct stderr output to avoid thread-stream issues
 * - Simple, reliable logging
 */
export const logger = pino({
  // Dynamic log level based on environment
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'info',

  // NO TRANSPORT - Write directly to stderr to avoid worker thread issues
  // This prevents "Error: the worker has exited" errors

  // Remove sensitive information from logs
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.apiKey',
      'OPENAI_API_KEY',
      'ANTHROPIC_API_KEY',
      'sessionId',
      'userId',
      'password',
      'token',
    ],
    remove: true,
  },

  // Custom base metadata
  base: {
    service: 'ai-chat-game',
    version: '1.0.0',
  },

  // Timestamp format
  timestamp: pino.stdTimeFunctions.isoTime,

  // Enable formatters for better readability
  formatters: {
    level(label: string) {
      return { level: label };
    },
  },
});

// Safe logger wrapper to catch worker thread errors
export const safeLog = {
  debug: (obj: object | string, msg?: string) => {
    try {
      if (msg) logger.debug(obj as any, msg);
      else logger.debug(obj);
    } catch (err) {
      if (!(err as Error).message?.includes('worker')) throw err;
    }
  },
  info: (obj: object | string, msg?: string) => {
    try {
      if (msg) logger.info(obj as any, msg);
      else logger.info(obj);
    } catch (err) {
      if (!(err as Error).message?.includes('worker')) throw err;
    }
  },
  warn: (obj: object | string, msg?: string) => {
    try {
      if (msg) logger.warn(obj as any, msg);
      else logger.warn(obj);
    } catch (err) {
      if (!(err as Error).message?.includes('worker')) throw err;
    }
  },
  error: (obj: object | string, msg?: string) => {
    try {
      if (msg) logger.error(obj as any, msg);
      else logger.error(obj);
    } catch (err) {
      if (!(err as Error).message?.includes('worker')) throw err;
    }
  },
};

// Create a child logger with additional context
export const createChildLogger = (context: Record<string, any>) => {
  return logger.child(context);
};

export default logger;
