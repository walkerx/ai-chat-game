import pino from 'pino';

/**
 * Logger configuration for AI Chat Game
 * Uses Pino for high-performance structured logging
 *
 * FIXED: Configured to work in Next.js environment
 * - Uses synchronous logging to avoid worker thread issues
 * - No thread-stream based transports that cause crashes
 */
export const logger = pino({
  // Dynamic log level based on environment
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'debug',

  // CRITICAL: Use synchronous transport to avoid worker thread issues
  // In development, use pretty printing without thread-stream
  // In production, use simple JSON output to stderr
  transport: process.env.NODE_ENV === 'production'
    ? {
        target: 'pino/file',
        options: {
          destination: 2, // stderr
          sync: true, // Synchronous logging to prevent worker thread issues
        },
      }
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
          singleLine: false,
          sync: true, // Synchronous in dev too for consistency
        },
      },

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
    level(label) {
      return { level: label };
    },
  },
});

// Create a child logger with additional context
export const createChildLogger = (context: Record<string, any>) => {
  return logger.child(context);
};

export default logger;
