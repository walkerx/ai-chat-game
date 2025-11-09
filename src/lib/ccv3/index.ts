/**
 * CCV3 Native Architecture - Main Exports
 * 精简版：合并了多个复杂模块
 */

// 核心服务
export { CCV3CharacterService, characterService } from './character-service';
export { CCV3SessionManager, sessionManager } from './session-manager';

// 精简的模块 - 合并了多个文件
export { AssetManager, assetManager } from './assets';
export { LorebookMatcher, LorebookUpdater, createLorebookMatcher, createLorebookUpdater } from './lorebook';
export { CCV3TemplateEngine, templateEngine } from './template-engine';

// 类型定义
export type { LorebookEntry } from './lorebook';
export type {
  ServiceResponse,
  CharacterSummary,
  CharacterDetail,
  ConversationSummary,
  CreateSessionRequest,
  SendMessageRequest,
  SendMessageResponse,
  CCV3CharacterCard,
  ChatMessage,
  AIProviderConfig,
} from './types';

export * from './schemas';
