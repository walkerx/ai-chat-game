import pino from 'pino';

/**
 * Logger configuration for AI Chat Game
 * Simplified high-performance logging without pino-pretty
 * 
 * Features:
 * - Direct stderr output for maximum performance
 * - No worker thread dependencies
 * - Automatic sensitive information filtering
 * - Environment-based log levels
 */
export const logger = pino({
  // Dynamic log level based on environment
  level: process.env.NODE_ENV === 'production' ? 'warn' : 'info',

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

// Create a child logger with additional context
export const createChildLogger = (context: Record<string, any>) => {
  return logger.child(context);
};

export default logger;
