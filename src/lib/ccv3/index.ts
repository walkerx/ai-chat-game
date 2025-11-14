/**
 * CCV3 Core Engine - Domain-Independent Character Processing
 *
 * This module provides character parsing and processing capabilities
 * without any dependencies on session management or conversation logic.
 * It focuses solely on character data parsing, validation, and template extraction.
 */

export { CCV3CoreEngine } from './core-engine';

// Export parsers for different character formats
export * from './parsers';

// Export processing components
export * from './processing';

// Export asset management
export * from './assets';

// Export lorebook processing
export * from './lorebook';

// Export localization support
export * from './localization';

// Export type definitions
export * from './types';

export type {
  CoreEngineConfig,
  ParsedCharacter,
  ValidationResult
} from './core-engine';