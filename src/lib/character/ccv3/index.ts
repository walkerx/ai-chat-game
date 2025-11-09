/**
 * CCV3 Character Card Standard Module
 * Character Card V3 implementation with lorebook, assets, and template engine
 */

export { AssetManager, assetManager } from './assets';

// Re-export from lorebook (includes LorebookEntry and related types)
export {
  type LorebookEntry,
  type MatchingContext,
  type LorebookUpdater,
  createLorebookUpdater
} from './lorebook';

// Template engine
export { CCV3TemplateEngine, templateEngine } from './template-engine';

// Re-export CCV3-specific types
export type {
  CCV3CharacterCard,
  CharacterData,
  CharacterBook
} from './ccv3-types';
