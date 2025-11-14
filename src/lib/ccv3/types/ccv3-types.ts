/**
 * CCV3 Native Architecture - Type Definitions
 * Character Card V3 native system for conversational AI
 */

// =============================================================================
// Core Character Types
// =============================================================================

/**
 * Character Card V3 - Direct representation from JSON
 */
export interface CCV3CharacterCard {
  spec: 'chara_card_v3';
  spec_version: string;
  data: CharacterData;
}

export interface CharacterData {
  name: string;
  nickname?: string;
  description?: string;
  tags: string[];
  creator?: string;
  character_version?: string;
  system_prompt: string;
  personality?: string;
  scenario?: string;
  first_mes?: string;
  creator_notes?: string;
  post_history_instructions?: string;
  alternate_greetings?: string[];
  character_book?: CharacterBook;
  extensions?: Record<string, any>;
  // Index signature for dynamic property access
  [key: string]: any;
}

// =============================================================================
// Lorebook Types
// =============================================================================

/**
 * Individual knowledge entry with context-aware activation
 */
export interface LorebookEntry {
  keys: string[];
  content: string;
  extensions?: Record<string, any>;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
}

/**
 * Container for lorebook entries and configuration
 */
export interface CharacterBook {
  name: string;
  description?: string;
  scan_depth: number;
  token_budget: number;
  recursive_scanning: boolean;
  extensions?: Record<string, any>;
  entries: LorebookEntry[];
}

// =============================================================================
// Session Types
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
  availableEntries: LorebookEntry[];
  activeEntries: ActivatedEntry[];
  matchedKeys: string[];
  maxEntries: number;
  tokenBudget: number;
  activationCount: number;
  lastActivatedAt?: Date;
}

/**
 * Currently activated lorebook entry with tracking
 */
export interface ActivatedEntry {
  entry: LorebookEntry;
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
// Template Context Types
// =============================================================================

/**
 * Template context for prompt composition
 */
export interface TemplateContext {
  character: {
    system_prompt: string;
    personality?: string;
    scenario?: string;
  };
  lorebook_entries?: LorebookEntry[];
  compressed_history?: string;
  conversation_context?: {
    previousMessages: ChatMessage[];
    totalMessages: number;
  };
}

/**
 * Complete CCV3 context for template engine
 */
export interface CCV3Context {
  template: TemplateContext;
  settings: {
    maxTokens: number;
    temperature: number;
    model: string;
  };
  session: {
    id: string;
    userId: string;
    characterId: string;
    status: string;
  };
}

// =============================================================================
// API Request/Response Types
// =============================================================================

/**
 * Create session request
 */
export interface CreateSessionRequest {
  characterId: string;
  playerName: string;
  userId?: string;
}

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
// Template Configuration Types
// =============================================================================

/**
 * Template engine configuration options
 */
export interface TemplateConfig {
  includeSystemPrompt: boolean;
  includePersonality: boolean;
  includeScenario: boolean;
  includeLorebook: boolean;
  includeHistory: boolean;
  maxHistoryMessages: number;
  maxLorebookEntries: number;
  tokenBudget: number;
}

// =============================================================================
// Utility Types
// =============================================================================

/**
 * Character summary for listing
 */
export interface CharacterSummary {
  id: string;
  name: string;
  description?: string;
  tags: string[];
  personality?: string;
  file_path: string;
}

/**
 * Character details with full lorebook
 */
export interface CharacterDetail {
  spec: string;
  spec_version: string;
  data: CharacterData;
}

/**
 * Conversation summary for listing
 * @deprecated Use ConversationSummary from '@/lib/conversation' instead
 */
export interface ConversationSummary {
  id: string;
  characterName: string;
  status: 'active' | 'paused' | 'expired';
  lastMessage?: string;
  lastActiveAt: Date;
  totalMessages: number;
}

// =============================================================================
// AI Provider Types
// =============================================================================

/**
 * AI provider configuration
 */
export interface AIProviderConfig {
  model: string;
  temperature: number;
  maxTokens: number;
  apiKey?: string;
  baseURL?: string;
}

/**
 * AI chat message format
 */
export interface AIChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

// =============================================================================
// Error Types
// =============================================================================

/**
 * CCV3-specific error codes
 */
export type CCV3ErrorCode =
  | 'CHARACTER_NOT_FOUND'
  | 'INVALID_CHARACTER_CARD'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_EXPIRED'
  | 'SESSION_INVALID_STATE'
  | 'LOREBOOK_ENTRY_INVALID'
  | 'LOREBOOK_MATCH_FAILED'
  | 'TEMPLATE_RENDER_FAILED'
  | 'AI_PROVIDER_ERROR'
  | 'VALIDATION_ERROR'
  | 'MESSAGE_PROCESSING_FAILED'
  | 'SAVE_SESSION_FAILED'
  | 'LOAD_SESSION_FAILED'
  | 'ADD_MESSAGE_FAILED'
  | 'GET_HISTORY_FAILED'
  | 'SESSION_RECOVERY_FAILED'
  | 'VALIDATION_FAILED';

/**
 * CCV3 error with code and message
 */
export interface CCV3Error {
  code: CCV3ErrorCode;
  message: string;
  details?: any;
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
 * Character service responses
 */
export interface CharacterListResponse {
  characters: CharacterSummary[];
  total: number;
}

export interface CharacterDetailResponse {
  character: CharacterDetail;
}

/**
 * Conversation service responses
 */
export interface ConversationListResponse {
  conversations: ConversationSummary[];
  total: number;
}

export interface ConversationCreateResponse {
  conversation: CCV3Session;
}

// =============================================================================
// Lorebook Matching Types
// =============================================================================

/**
 * Lorebook match result
 */
export interface LorebookMatch {
  entry: LorebookEntry;
  score: number;
  matchedKeys: string[];
}

/**
 * Lorebook search options
 */
export interface LorebookSearchOptions {
  maxEntries?: number;
  minRelevance?: number;
  tokenBudget?: number;
}

// =============================================================================
// Performance Types
// =============================================================================

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  responseTime: number;
  tokenCount: number;
  lorebookMatches: number;
  contextSize: number;
}

/**
 * Session statistics
 */
export interface SessionStats {
  totalSessions: number;
  activeSessions: number;
  averageResponseTime: number;
  totalTokenUsage: number;
  totalLorebookActivations: number;
}
