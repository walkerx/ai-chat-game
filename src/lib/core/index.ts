/**
 * Core Module - Domain-Independent Components
 *
 * This module contains core processing engines that are not tied to specific domains.
 * These components can be reused across different parts of the application.
 */

// Export CCV3 Core Engine
export * from './ccv3';

// Re-export commonly used types for convenience
export type {
  CoreEngineConfig,
  ParsedCharacter,
  ValidationResult
} from './ccv3';