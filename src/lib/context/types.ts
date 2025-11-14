/**
 * Context entity type definitions
 * Context handles dynamic prompt generation and rendering
 */

import { IChatMessage, ILorebookEntry, ICharacter, IRenderSettings, IMatchingContext, IAppError } from '@/lib/shared';
import { ErrorCode } from '@/lib/shared/errors';

// =============================================================================
// Core Context Interface
// =============================================================================

export interface IContextManager {
  // Context lifecycle
  createContext(request: CreateContextRequest): Promise<IDynamicContext>;
  updateContext(contextId: string, updates: ContextUpdates): Promise<IDynamicContext>;
  destroyContext(contextId: string): Promise<void>;

  // Rendering operations
  renderPrompt(contextId: string, templateType: string): Promise<RenderedPrompt>;
  preRenderContext(contextId: string): Promise<any>;

  // State queries
  getContext(contextId: string): Promise<IDynamicContext | null>;
  getActiveLorebook(contextId: string): Promise<any[]>;
  getTokenUsage(contextId: string): Promise<TokenUsage>;

  // Batch operations
  createContextsBatch(requests: CreateContextRequest[]): Promise<IDynamicContext[]>;
  renderPromptsBatch(contextIds: string[], templateType: string): Promise<RenderedPrompt[]>;

  // Optional methods
  getStatistics?(): {
    totalContexts: number;
    activeContexts: number;
    totalRenders: number;
    averageRenderTime: number;
    cacheHitRate: number;
  };
}

export interface IDynamicContext {
  // Identity
  id: string;
  sessionId: string;
  characterId: string;

  // Dynamic rendering state
  renderVariables: Map<string, any>;
  templateCache: Map<string, RenderedTemplate>;
  lastRenderedAt?: Date;

  // Lorebook activation state
  activatedLorebook: ActivatedLorebookEntry[];
  availableLorebook: ILorebookEntry[];
  matchHistory: LorebookMatch[];
  lorebookStats: LorebookStats;

  // Conversation context (runtime)
  messageHistory: IChatMessage[];
  turnCount: number;
  currentMessage?: string;

  // Resource management
  tokenBudget: number;
  tokensUsed: number;
  optimizationSettings: OptimizationConfig;

  // Performance tracking
  renderStats: RenderStatistics;
  cacheStats: CacheStatistics;

  // Metadata
  createdAt: Date;
  lastUpdated: Date;
  version?: string;
}

// =============================================================================
// Activated Lorebook Entry
// =============================================================================

export interface ActivatedLorebookEntry extends ILorebookEntry {
  activationCount: number;
  lastActivated: Date;
  matchScore: number;
  position: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
  contextScore?: number;
  priority?: number;
}

// =============================================================================
// Lorebook Match Result
// =============================================================================

export interface LorebookMatch {
  entry: ILorebookEntry;
  matches: boolean;
  score: number;
  tokens: number;
  position?: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
  context?: string;
  confidence?: number;
  activationReason?: string;
}

export interface LorebookStats {
  totalEntries: number;
  activatedCount: number;
  averageScore: number;
  topKeywords: string[];
  lastActivationAt?: Date;
  activationFrequency: Map<string, number>;
}

// =============================================================================
// Rendered Template
// =============================================================================

export interface RenderedTemplate {
  content: string;
  templateId: string;
  variables: Map<string, any>;
  tokenCount: number;
  renderTime: number;
  cacheHit: boolean;
  compressionRatio?: number;
}

// =============================================================================
// Rendered Prompt
// =============================================================================

export interface RenderedPrompt {
  content: string;
  tokenCount: number;
  lorebookActivated: string[];
  templateType: string;
  renderTime: number;
  metadata: RenderPromptMetadata;
}

export interface RenderPromptMetadata {
  variablesResolved: number;
  cacheHits: number;
  compressionRatio?: number;
  optimizationApplied: string[];
  lorebookStats: {
    activatedCount: number;
    totalTokens: number;
    topEntries: string[];
  };
  performanceMetrics: {
    templateRenderTime: number;
    lorebookActivationTime: number;
    optimizationTime: number;
    totalTime: number;
  };
}

// =============================================================================
// Optimization Configuration
// =============================================================================

export interface OptimizationConfig {
  maxTokens: number;
  compressionThreshold: number;
  priorityOrder: ('system' | 'lorebook' | 'history' | 'character')[];
  enableHistoryCompression: boolean;
  enableLorebookPrioritization: boolean;
  enableTemplateOptimization: boolean;
  enableVariableCaching: boolean;
  aggressiveMode: boolean;
}

export const defaultOptimizationConfig: OptimizationConfig = {
  maxTokens: 2000,
  compressionThreshold: 1800,
  priorityOrder: ['system', 'lorebook', 'history', 'character'],
  enableHistoryCompression: true,
  enableLorebookPrioritization: true,
  enableTemplateOptimization: true,
  enableVariableCaching: true,
  aggressiveMode: false
};

// =============================================================================
// Context Management Requests and Updates
// =============================================================================

export interface CreateContextRequest {
  sessionId: string;
  characterId: string;
  characterData?: ICharacter;
  lorebookEntries?: ILorebookEntry[];
  tokenBudget?: number;
  optimizationSettings?: OptimizationConfig;
  initialVariables?: Map<string, any>;
  contextId?: string;
}

export interface ContextUpdates {
  userMessage?: string;
  messageHistory?: IChatMessage[];
  turnCount?: number;
  tokenBudget?: number;
  optimizationSettings?: OptimizationConfig;
  variables?: Map<string, any>;
  forceRefresh?: boolean;
}

export interface ContextQueryOptions {
  includeStats?: boolean;
  includeHistory?: boolean;
  includeLorebook?: boolean;
  includeVariables?: boolean;
  maxHistoryLength?: number;
}

// =============================================================================
// Performance Statistics
// =============================================================================

export interface RenderStatistics {
  totalRenders: number;
  averageRenderTime: number;
  minRenderTime: number;
  maxRenderTime: number;
  cacheHitRate: number;
  averageTokensUsed: number;
  totalTokensUsed: number;
  lastRenderAt: Date;
  rendersByType: Map<string, number>;
  performanceByHour: Map<string, number>;
}

export interface CacheStatistics {
  templateCacheSize: number;
  templateCacheHits: number;
  templateCacheMisses: number;
  templateCacheHitRate: number;
  lorebookCacheSize: number;
  lorebookCacheHits: number;
  lorebookCacheMisses: number;
  lorebookCacheHitRate: number;
  variableCacheSize: number;
  variableCacheHits: number;
  variableCacheMisses: number;
  variableCacheHitRate: number;
}

export interface PerformanceMetrics {
  renderTime: number;
  tokenCount: number;
  lorebookMatches: number;
  contextSize: number;
  cacheHitRate: number;
  memoryUsage: number;
  timestamp: Date;
}

// =============================================================================
// Token Usage Tracking
// =============================================================================

export interface TokenUsage {
  budget: number;
  used: number;
  available: number;
  percentage: number;
  breakdown: TokenBreakdown;
}

export interface TokenBreakdown {
  system: number;
  lorebook: number;
  history: number;
  character: number;
  template: number;
  variables: number;
  optimization: number;
}

// =============================================================================
// Context Lifecycle Events
// =============================================================================

export interface ContextLifecycleEvent {
  type: 'created' | 'updated' | 'rendered' | 'destroyed' | 'error';
  contextId: string;
  sessionId: string;
  characterId: string;
  timestamp: Date;
  data?: any;
  duration?: number;
}

export interface ContextCreatedEvent extends ContextLifecycleEvent {
  type: 'created';
  data: {
    tokenBudget: number;
    lorebookCount: number;
    initialVariables: Map<string, any>;
  };
}

export interface ContextUpdatedEvent extends ContextLifecycleEvent {
  type: 'updated';
  data: {
    changes: string[];
    updatedFields: string[];
    oldValues?: Record<string, any>;
    newValues?: Record<string, any>;
  };
}

export interface ContextRenderedEvent extends ContextLifecycleEvent {
  type: 'rendered';
  data: {
    templateType: string;
    tokenCount: number;
    renderTime: number;
    cacheHits: number;
    lorebookActivatedCount: number;
  };
}

export interface ContextDestroyedEvent extends ContextLifecycleEvent {
  type: 'destroyed';
  data: {
    reason: 'session_ended' | 'timeout' | 'cleanup' | 'error';
    finalStats: RenderStatistics;
  };
}

export interface ContextErrorEvent extends ContextLifecycleEvent {
  type: 'error';
  data: {
    error: IAppError;
    operation?: string;
    recoveryAttempted?: boolean;
  };
}

// =============================================================================
// Context Validation
// =============================================================================

export interface ContextValidationRule {
  name: string;
  description: string;
  validator: (context: IDynamicContext) => ValidationResult;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ContextValidationError[];
  warnings: ContextValidationWarning[];
  score: number; // 0-100
}

export interface ContextValidationError {
  field: string;
  code: string;
  message: string;
  severity: 'low' | 'medium' | 'high';
  value?: any;
  suggestion?: string;
}

export interface ContextValidationWarning {
  field: string;
  code: string;
  message: string;
  impact: 'low' | 'medium' | 'high';
  value?: any;
  recommendation?: string;
}

// =============================================================================
// Context Comparison and Diff
// =============================================================================

export interface ContextDiff {
  added: string[];
  removed: string[];
  modified: string[];
  unchanged: string[];
  summary: string;
}

export interface ContextComparisonResult {
  identical: boolean;
  differences: ContextDiff;
  similarityScore: number;
  comparisonTime: number;
}

// =============================================================================
// Context Serialization
// =============================================================================

export interface SerializedContext {
  id: string;
  sessionId: string;
  characterId: string;
  renderVariables: Record<string, any>;
  templateCache: Record<string, string>;
  lastRenderedAt?: string;
  activatedLorebook: SerializedActivatedLorebookEntry[];
  availableLorebook: SerializedLorebookEntry[];
  matchHistory: SerializedLorebookMatch[];
  lorebookStats: LorebookStats;
  messageHistory: SerializedChatMessage[];
  turnCount: number;
  currentMessage?: string;
  tokenBudget: number;
  tokensUsed: number;
  optimizationSettings: OptimizationConfig;
  renderStats: RenderStatistics;
  cacheStats: CacheStatistics;
  createdAt: string;
  lastUpdated: string;
  version?: string;
}

export interface SerializedActivatedLorebookEntry {
  id: string | number;
  keys: string[];
  content: string;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
  name?: string;
  comment?: string;
  priority?: number;
  selective?: boolean;
  secondary_keys?: string[];
  position: 'before_char' | 'after_char' | 'both';
  activationCount: number;
  lastActivated: string;
  matchScore: number;
  matchedKeys: string[];
  contextScore?: number;
}

export interface SerializedLorebookEntry {
  id: string | number;
  keys: string[];
  content: string;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
  name?: string;
  comment?: string;
  priority?: number;
  selective?: boolean;
  secondary_keys?: string[];
  position?: 'before_char' | 'after_char' | 'both';
}

export interface SerializedLorebookMatch {
  entry: SerializedLorebookEntry;
  matches: boolean;
  score: number;
  tokens: number;
  position?: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
  context?: string;
  confidence?: number;
  activationReason?: string;
}

export interface SerializedChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  metadata?: {
    lorebookReferences?: string[];
    tokenCount?: number;
    isSummary?: boolean;
    renderTime?: number;
    cacheHits?: number;
    model?: string;
    temperature?: number;
  };
}

// =============================================================================
// Type Guards
// =============================================================================

export function isDynamicContext(obj: any): obj is IDynamicContext {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    typeof obj.sessionId === 'string' &&
    typeof obj.characterId === 'string' &&
    obj.renderVariables instanceof Map &&
    obj.templateCache instanceof Map &&
    Array.isArray(obj.activatedLorebook) &&
    Array.isArray(obj.availableLorebook) &&
    Array.isArray(obj.messageHistory) &&
    typeof obj.turnCount === 'number' &&
    typeof obj.tokenBudget === 'number' &&
    typeof obj.tokensUsed === 'number' &&
    obj.createdAt instanceof Date &&
    obj.lastUpdated instanceof Date;
}

export function isActivatedLorebookEntry(obj: any): obj is ActivatedLorebookEntry {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.id === 'string' &&
    Array.isArray(obj.keys) &&
    typeof obj.content === 'string' &&
    typeof obj.enabled === 'boolean' &&
    typeof obj.activationCount === 'number' &&
    obj.lastActivated instanceof Date &&
    typeof obj.matchScore === 'number' &&
    Array.isArray(obj.matchedKeys);
}

export function isRenderedPrompt(obj: any): obj is RenderedPrompt {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.content === 'string' &&
    typeof obj.tokenCount === 'number' &&
    typeof obj.templateType === 'string' &&
    typeof obj.renderTime === 'number' &&
    Array.isArray(obj.lorebookActivated) &&
    obj.metadata &&
    typeof obj.metadata === 'object';
}

export function isValidOptimizationConfig(obj: any): obj is OptimizationConfig {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.maxTokens === 'number' &&
    typeof obj.compressionThreshold === 'number' &&
    Array.isArray(obj.priorityOrder) &&
    typeof obj.enableHistoryCompression === 'boolean' &&
    typeof obj.enableLorebookPrioritization === 'boolean' &&
    typeof obj.enableTemplateOptimization === 'boolean' &&
    typeof obj.enableVariableCaching === 'boolean';
}

// =============================================================================
// Utility Types
// =============================================================================

export type ContextEventHandler = (event: ContextLifecycleEvent) => void;
export type ContextFilter = (context: IDynamicContext) => boolean;
export type ContextTransformer = (context: IDynamicContext) => IDynamicContext;
export type ContextValidator = (context: IDynamicContext) => Promise<ValidationResult>;

// Helper type for context operations
export type ContextOperation<T = IDynamicContext> = (context: IDynamicContext) => T;
export type AsyncContextOperation<T = IDynamicContext> = (context: IDynamicContext) => Promise<T>;

// Type for context updates
export type ContextUpdate = Partial<IDynamicContext>;
export type ContextUpdateFn = (context: IDynamicContext) => Partial<IDynamicContext> | void;