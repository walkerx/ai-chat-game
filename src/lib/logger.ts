import pino from 'pino';

/**
 * Logger configuration for AI Chat Game
 * Uses Pino for high-performance structured logging
 */
export const logger = pino({
  // Dynamic log level based on environment
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',

  // Pretty print for development, JSON for production
  transport: process.env.NODE_ENV === 'production'
    ? undefined
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
          singleLine: false,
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
