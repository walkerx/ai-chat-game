/**
 * Conversation Management - Type Definitions
 * Session and conversation types
 */

// =============================================================================
// Core Session Types
// =============================================================================

/**
 * Persistent conversation instance between user and character
 */
export interface CCV3Session {
  id: string;
  userId: string;
  characterId: string;
  status: 'active' | 'paused' | 'expired';
  createdAt: Date;
  lastActiveAt: Date;
  messages: ChatMessage[];
  lorebookContext: LorebookContext;
  metadata: SessionMetadata;
}

/**
 * Individual message in conversation
 */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: MessageMetadata;
}

/**
 * Message metadata for tracking and analytics
 */
export interface MessageMetadata {
  lorebookReferences?: string[];
  tokenCount?: number;
  isSummary?: boolean;
}

/**
 * Runtime state for lorebook matching and activation
 */
export interface LorebookContext {
  availableEntries: any[];
  activeEntries: ActivatedEntry[];
  matchedKeys: string[];
  maxEntries: number;
  tokenBudget: number;
  activationCount: number;
  lastActivatedAt?: Date;
  scanDepth?: number;
  recursiveScanning?: boolean;
}

/**
 * Currently activated lorebook entry with tracking
 */
export interface ActivatedEntry {
  entry: any;
  activationCount: number;
  lastActivated: Date;
}

/**
 * Usage statistics and session analytics
 */
export interface SessionMetadata {
  totalMessages: number;
  tokenUsage: number;
  lorebookInjectionCount: number;
  firstGreetingSent: boolean;
  lastLorebookMatch?: string;
}

// =============================================================================
// API Request/Response Types
// =============================================================================

/**
 * Send message request
 */
export interface SendMessageRequest {
  sessionId: string;
  message: string;
}

/**
 * Send message response
 */
export interface SendMessageResponse {
  message: ChatMessage;
  status: 'active' | 'completed' | 'failed';
  metadata?: {
    lorebookActivated?: string[];
    tokensUsed?: number;
  };
}

// =============================================================================
// Service Response Types
// =============================================================================

/**
 * Generic service response
 */
export interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: CCV3Error;
}

/**
 * CCV3-specific error codes
 */
export type CCV3ErrorCode =
  | 'SESSION_NOT_FOUND'
  | 'SESSION_EXPIRED'
  | 'SESSION_INVALID_STATE'
  | 'LOREBOOK_ENTRY_INVALID'
  | 'LOREBOOK_MATCH_FAILED'
  | 'TEMPLATE_RENDER_FAILED'
  | 'AI_PROVIDER_ERROR'
  | 'MESSAGE_PROCESSING_FAILED'
  | 'SAVE_SESSION_FAILED'
  | 'LOAD_SESSION_FAILED'
  | 'ADD_MESSAGE_FAILED'
  | 'GET_HISTORY_FAILED'
  | 'SESSION_RECOVERY_FAILED'
  | 'VALIDATION_FAILED'
  | 'VALIDATION_ERROR'
  | 'INTERNAL_ERROR'
  | 'TEMPLATE_ERROR';

export interface CCV3Error {
  code: CCV3ErrorCode;
  message: string;
  details?: any;
}

// Re-export CreateSessionRequest from character module
export type { CreateSessionRequest } from '@/lib/character/schemas';

// Re-export LorebookEntry from character module
export type { LorebookEntry } from '@/lib/character/schemas';

/**
 * Conversation summary for listing
 */
export interface ConversationSummary {
  id: string;
  characterName: string;
  status: 'active' | 'paused' | 'expired';
  lastMessage?: string;
  lastActiveAt: Date;
  totalMessages: number;
}
