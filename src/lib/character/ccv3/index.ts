/**
 * CCV3 Character Card Standard Module
 * Character Card V3 implementation with lorebook, assets, and template engine
 *
 * Refactored Architecture:
 * - CCV3CoreEngine: Focused on character parsing and processing
 * - CCV3TemplateEngine: Legacy template rendering (deprecated)
 * - Context layer: Dynamic prompt management moved to separate module
 */

export { AssetManager, assetManager } from './assets';

// Re-export from lorebook (includes LorebookEntry and related types)
export {
  type LorebookEntry,
  type MatchingContext,
  type LorebookUpdater,
  createLorebookUpdater
} from './lorebook';

// Note: CCV3CoreEngine has been moved to @/lib/core/ccv3 for better separation of concerns
// This avoids domain mixing between character-specific logic and core processing capabilities

// Legacy Template Engine - Deprecated, use Context layer instead
export { CCV3TemplateEngine, templateEngine } from './template-engine';

export type {
  TemplateConfig,
  RenderContext,
  RenderResult,
  AIConfig,
  LorebookConfig,
  TemplateEngineConfig,
  ProcessMessageRequest,
  ProcessMessageResult,
  TemplateEngineErrorCode
} from './template-engine';

// Re-export CCV3-specific types
export type {
  CCV3CharacterCard,
  CharacterData,
  CharacterBook
} from './ccv3-types';
