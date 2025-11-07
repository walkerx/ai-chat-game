/**
 * CCV3 (Character Card V3) - Main Entry Point
 *
 * Orchestrates all CCV3 modules into a cohesive public API for loading
 * character cards, rendering templates with CBS functions, and managing
 * lorebooks with full backward compatibility.
 */

// Core system
export { CCV3System } from './system'

// Core types
export type {
  CCV3System as default
} from './system'

// Re-export key modules for direct access if needed
export * from './parsers'
export * from './template'
export * from './types/character-card'
export * from './types/extensions'
export * from './validation/compat'
export * from './migration/ccv2-to-ccv3'

