/**
 * CCV3 (Character Card V3) - Main Entry Point
 *
 * Orchestrates all CCV3 modules into a cohesive public API for loading
 * character cards, rendering templates with CBS functions, and managing
 * lorebooks with full backward compatibility.
 */

// Core system
export { CCV3System } from './system'
export { CCV3SystemFactory, createFactory, createSystem, createDevelopmentSystem, createProductionSystem, createTestingSystem } from './factory'

// Core types
export type {
  CCV3System as default
} from './system'

// Re-export parsers (selective to avoid ambiguity)
export { CHARXParser } from './parsers/charx'
export { PNGParser } from './parsers/png'
export { JSONParser } from './parsers/json'

// Re-export other modules
export * from './template'
export * from './types/extensions'
export * from './validation/compat'
export * from './migration/ccv2-to-ccv3'

// Re-export types (selective to avoid conflicts with parsers)
export type {
  CharacterCardV3,
  CharacterAsset,
  Lorebook,
  LorebookEntry,
  LorebookPosition,
  FileFormat,
  ParseMetadata,
  ParseResult,
  ParseError,
  ParseWarning,
  CHARXFile,
  CBSContext,
  ChatMessage,
  TemplateRenderContext,
  TemplateRenderResult,
  RenderError
} from './types/character-card'

// Re-export asset management system
export { CCV3AssetManager } from './assets/manager'
export type { AssetManager, AssetManagerConfig, AssetManagerStats } from './assets/types'
export type {
  AssetURI,
  BaseAsset,
  AssetType,
  ImageAsset,
  AudioAsset
} from './assets/types'

