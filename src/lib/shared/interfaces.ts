/**
 * Core interfaces shared across the application
 * These interfaces resolve circular dependencies and provide common contracts
 */

// =============================================================================
// Core Message Interfaces
// =============================================================================

export interface IChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: IMessageMetadata;
}

export interface IMessageMetadata {
  lorebookReferences?: string[];
  tokenCount?: number;
  isSummary?: boolean;
  renderTime?: number;
  cacheHits?: number;
  model?: string;
  temperature?: number;
}

// =============================================================================
// Character Data Interfaces
// =============================================================================

export interface ICharacter {
  id: string;
  name: string;
  description?: string;
  system_prompt: string;
  personality?: string;
  scenario?: string;
  first_mes?: string;
  creator_notes?: string;
  post_history_instructions?: string;
  alternate_greetings?: string[];
  character_book?: ICharacterBook;
  extensions?: Record<string, any>;
  avatar?: string;
  tags?: string[];
  creator?: string;
  character_version?: string;
}

export interface ICharacterBook {
  name: string;
  description?: string;
  scan_depth: number;
  token_budget: number;
  recursive_scanning: boolean;
  extensions?: Record<string, any>;
  entries: ILorebookEntry[];
}

export interface ILorebookEntry {
  keys: string[];
  content: string;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
  id?: string | number;
  name?: string;
  comment?: string;
  priority?: number;
  selective?: boolean;
  secondary_keys?: string[];
  trigger_count?: number;
  position?: 'before_char' | 'after_char' | 'both';
}

// =============================================================================
// Session and Context Interfaces
// =============================================================================

export interface ISession {
  id: string;
  userId: string;
  characterId: string;
  status: 'active' | 'paused' | 'expired';
  createdAt: Date;
  lastActiveAt: Date;
  contextId?: string;
  settings?: ISessionSettings;
}

export interface ISessionSettings {
  model: string;
  temperature: number;
  maxTokens: number;
  tokenBudget: number;
  optimizationLevel: 'conservative' | 'balanced' | 'aggressive';
}

// =============================================================================
// AI Provider Interfaces
// =============================================================================

export interface IAIProvider {
  id: string;
  name: string;
  chat(request: IChatRequest): Promise<IChatResponse>;
  validateConfig(config: IAIConfig): boolean;
}

export interface IChatRequest {
  messages: IChatMessage[];
  model: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
}

export interface IChatResponse {
  content: string;
  role: 'assistant';
  usage?: ITokenUsage;
  finishReason?: string;
  model: string;
}

export interface ITokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface IAIConfig {
  provider: 'openai' | 'anthropic' | 'custom';
  model: string;
  temperature: number;
  maxTokens: number;
  apiKey?: string;
  baseURL?: string;
  timeout?: number;
}

// =============================================================================
// Processing and Rendering Interfaces
// =============================================================================

export interface ILorebookMatch {
  entry: ILorebookEntry;
  matches: boolean;
  score: number;
  tokens: number;
  position?: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
  context?: string;
  confidence?: number;
}

export interface IMatchingContext {
  turnCount: number;
  messageHistory: string[];
  tokenBudget?: number;
  scanDepth?: number;
  recursiveScanning?: boolean;
  currentMessage?: string;
  previousMessages?: string[];
}

export interface ITemplateContext {
  character: ICharacter;
  messages: IChatMessage[];
  lorebookEntries?: ILorebookEntry[];
  variables?: Map<string, any>;
  settings?: IRenderSettings;
}

export interface IRenderSettings {
  maxTokens: number;
  includeSystemPrompt: boolean;
  includePersonality: boolean;
  includeScenario: boolean;
  includeLorebook: boolean;
  includeHistory: boolean;
  maxHistoryMessages: number;
  compressionEnabled: boolean;
  optimizationEnabled: boolean;
}

// =============================================================================
// Service and Utility Interfaces
// =============================================================================

export interface IServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: IAppError;
  timestamp: Date;
}

export interface IAppError {
  code: string;
  message: string;
  details?: any;
  stack?: string;
}

export interface IPaginationResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface IFilterOptions {
  status?: string;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
  tags?: string[];
  creator?: string;
}

export interface ISortOptions {
  field: string;
  direction: 'asc' | 'desc';
}

// =============================================================================
// Configuration and Settings
// =============================================================================

export interface IApplicationConfig {
  ai: IAIConfig;
  database: IDatabaseConfig;
  cache: ICacheConfig;
  logging: ILoggingConfig;
  security: ISecurityConfig;
}

export interface IDatabaseConfig {
  type: 'memory' | 'sqlite' | 'postgresql' | 'mongodb';
  connectionString?: string;
  options?: Record<string, any>;
}

export interface ICacheConfig {
  type: 'memory' | 'redis' | 'database';
  ttl: number;
  maxSize?: number;
  enabled: boolean;
}

export interface ILoggingConfig {
  level: 'error' | 'warn' | 'info' | 'debug';
  enabled: boolean;
  format: 'json' | 'text';
}

export interface ISecurityConfig {
  rateLimiting: IRateLimitConfig;
  contentFiltering: IContentFilterConfig;
  inputValidation: IValidationConfig;
}

export interface IRateLimitConfig {
  enabled: boolean;
  requestsPerMinute: number;
  requestsPerHour: number;
  tokensPerHour: number;
}

export interface IContentFilterConfig {
  enabled: boolean;
  blockedWords: string[];
  blockedPatterns: RegExp[];
  maxMessageLength: number;
}

export interface IValidationConfig {
  maxCharacterNameLength: number;
  maxMessageLength: number;
  allowedImageFormats: string[];
  maxImageSize: number;
}

// =============================================================================
// Type Guards and Utilities
// =============================================================================

export function isChatMessage(obj: any): obj is IChatMessage {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    ['user', 'assistant', 'system'].includes(obj.role) &&
    typeof obj.content === 'string' &&
    obj.timestamp instanceof Date;
}

export function isCharacter(obj: any): obj is ICharacter {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    typeof obj.system_prompt === 'string';
}

export function isValidSessionStatus(status: string): status is 'active' | 'paused' | 'expired' {
  return ['active', 'paused', 'expired'].includes(status);
}

export function isValidMessageRole(role: string): role is 'user' | 'assistant' | 'system' {
  return ['user', 'assistant', 'system'].includes(role);
}

// =============================================================================
// Error Codes Enum
// =============================================================================

export enum ErrorCode {
  // Character errors
  CHARACTER_NOT_FOUND = 'CHARACTER_NOT_FOUND',
  INVALID_CHARACTER_CARD = 'INVALID_CHARACTER_CARD',
  CHARACTER_PARSE_FAILED = 'CHARACTER_PARSE_FAILED',
  CHARACTER_VALIDATION_FAILED = 'CHARACTER_VALIDATION_FAILED',

  // Session errors
  SESSION_NOT_FOUND = 'SESSION_NOT_FOUND',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  INVALID_SESSION_STATE = 'INVALID_SESSION_STATE',
  SESSION_CREATION_FAILED = 'SESSION_CREATION_FAILED',

  // Context errors
  CONTEXT_NOT_FOUND = 'CONTEXT_NOT_FOUND',
  CONTEXT_CREATION_FAILED = 'CONTEXT_CREATION_FAILED',
  CONTEXT_UPDATE_FAILED = 'CONTEXT_UPDATE_FAILED',
  PROMPT_RENDER_FAILED = 'PROMPT_RENDER_FAILED',

  // Lorebook errors
  LOREBOOK_ENTRY_INVALID = 'LOREBOOK_ENTRY_INVALID',
  LOREBOOK_MATCH_FAILED = 'LOREBOOK_MATCH_FAILED',
  LOREBOOK_ACTIVATION_FAILED = 'LOREBOOK_ACTIVATION_FAILED',

  // Template errors
  TEMPLATE_NOT_FOUND = 'TEMPLATE_NOT_FOUND',
  TEMPLATE_RENDER_FAILED = 'TEMPLATE_RENDER_FAILED',
  TEMPLATE_VALIDATION_FAILED = 'TEMPLATE_VALIDATION_FAILED',

  // AI Provider errors
  AI_PROVIDER_ERROR = 'AI_PROVIDER_ERROR',
  AI_RATE_LIMIT_EXCEEDED = 'AI_RATE_LIMIT_EXCEEDED',
  AI_QUOTA_EXCEEDED = 'AI_QUOTA_EXCEEDED',
  AI_AUTHENTICATION_FAILED = 'AI_AUTHENTICATION_FAILED',
  AI_MODEL_NOT_FOUND = 'AI_MODEL_NOT_FOUND',

  // Storage errors
  STORAGE_ERROR = 'STORAGE_ERROR',
  DATABASE_CONNECTION_FAILED = 'DATABASE_CONNECTION_FAILED',
  CACHE_ERROR = 'CACHE_ERROR',

  // Network errors
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  REQUEST_TIMEOUT = 'REQUEST_TIMEOUT',

  // General errors
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  AUTHORIZATION_ERROR = 'AUTHORIZATION_ERROR',
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  NOT_FOUND = 'NOT_FOUND',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR'
}