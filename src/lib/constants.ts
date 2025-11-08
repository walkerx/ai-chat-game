/**
 * Centralized constants for the AI Chat Game
 * Consolidates all magic numbers for better maintainability
 */

/** Logging Configuration */
export const LOGGING = {
  DEFAULT_DELAY: 1000, // ms - Delay for retry attempts
} as const;

/** Template Engine Configuration */
export const TEMPLATE_ENGINE = {
  MAX_CONTEXT_TOKENS: 12000, // GPT-4 context window limit
  KEEP_RECENT_TURNS: 10, // Number of recent turns to keep in full
  MAX_CACHE_SIZE: 1000, // Maximum template cache size
  MAX_MEMORY_BYTES: 100 * 1024 * 1024, // 100MB max memory for cache
  STRING_POOL_MAX_SIZE: 5000, // Maximum strings in string pool
  PERFORMANCE_PROFILING_ENABLED: process.env.NODE_ENV === 'development', // Enable performance profiling in dev
  MAX_PERFORMANCE_MEASUREMENTS: 10000, // Maximum performance measurements to retain
} as const;

/** Game Configuration */
export const GAME = {
  // Player Stats
  DEFAULT_HEALTH: 100,
  DEFAULT_MANA: 50,
  DEFAULT_STAMINA: 100,
  DEFAULT_SANITY: 80,
  DEFAULT_STRENGTH: 10,
  DEFAULT_AGILITY: 10,
  DEFAULT_INTELLIGENCE: 10,
  DEFAULT_CHARISMA: 10,
  DEFAULT_OBSERVATION: 10,
  DEFAULT_LOGIC: 10,
  DEFAULT_INTUITION: 10,
  DEFAULT_PERSUASION: 10,

  // UI Limits
  DESCRIPTION_MIN_LENGTH: 50,
  DESCRIPTION_MAX_LENGTH: 500,
  CHOICES_MIN_COUNT: 2,
  CHOICES_MAX_COUNT: 4,
  HISTORY_KEEP_RECENT: 10,
  SUBSTRING_PREVIEW_LENGTH: 100,

  // Compression
  COMPRESSION_MAX_TOKENS: 8000,
} as const;

/** AI Configuration */
export const AI = {
  // Default model settings
  DEFAULT_MAX_TOKENS: 800,
  ALTERNATIVE_MAX_TOKENS: 1000,

  // Generation parameters
  DEFAULT_TOP_P: 0.95,
  DEFAULT_TEMPERATURE: 0.7,
} as const;

/** Session Configuration */
export const SESSION = {
  // ID generation
  TIMESTAMP_PREFIX: 'session_',
  MESSAGE_PREFIX: 'msg_',
  BRANCH_PREFIX: 'branch_',
  SNAPSHOT_PREFIX: 'snapshot_',

  // Random string generation
  SESSION_ID_LENGTH: 9,
  MESSAGE_ID_LENGTH: 5,
  BRANCH_ID_LENGTH: 9,
  SNAPSHOT_ID_LENGTH: 9,
} as const;

/** HTTP Status Codes */
export const HTTP_STATUS = {
  OK: 200,
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
} as const;
