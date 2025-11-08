/**
 * CCV3 Native Architecture - Main Exports
 * Character Card V3 native system for conversational AI
 */

// Core services
export { CCV3CharacterService, characterService } from './character-service';
export { CCV3SessionManager, sessionManager } from './session-manager';

// Re-export types from schemas (includes both zod schemas and inferred types)
export type {
  // Character types
  CCV3CharacterCard as CharacterCard,
  CharacterData,
  CharacterBook,
  LorebookEntry,

  // Session types
  CCV3Session,
  ChatMessage,
  LorebookContext,
  SessionMetadata,
  MessageMetadata,

  // API types
  CreateSessionRequest,
  SendMessageRequest,
  SendMessageResponse,
  TemplateConfig,
  LorebookMatch,
  LorebookSearchOptions,
} from './schemas';

// Re-export additional types from types file
export type {
  // Service response types
  ServiceResponse,
  CharacterSummary,
  CharacterDetail,
  SessionSummary,

  // Additional API types
  SessionCreateResponse,
  SessionListResponse,
  CharacterListResponse,

  // Error types
  CCV3Error,
  CCV3ErrorCode,

  // AI Provider types
  AIProviderConfig,
  AIChatMessage,

  // Performance types
  PerformanceMetrics,
  SessionStats,
} from './types';

// Note: Template engine and lorebook engine will be exported once implemented
// export { CCV3TemplateEngine } from './template-engine';
// export { CCV3LorebookEngine } from './lorebook-engine';
