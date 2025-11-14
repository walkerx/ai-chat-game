/**
 * Shared interfaces and utilities
 * This module resolves circular dependencies by providing common contracts
 */

// Export all shared interfaces
export * from './interfaces';
export * from './types';
export * from './errors';

// Re-export commonly used types for convenience
export type {
  IChatMessage as ChatMessage,
  ICharacter as Character,
  ISession as Session,
  ILorebookEntry as LorebookEntry,
  IAIProvider as AIProvider,
  IChatRequest as ChatRequest,
  IChatResponse as ChatResponse,
  IAppError as AppError,
  IServiceResponse as ServiceResponse,
  IRenderSettings as RenderSettings
} from './interfaces';