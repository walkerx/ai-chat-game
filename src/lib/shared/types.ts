/**
 * Common type definitions and utility types
 */

// =============================================================================
// Basic Types
// =============================================================================

export type ProviderType = 'openai' | 'anthropic' | 'custom';
export type MessageRole = 'user' | 'assistant' | 'system';
export type PromptType = 'chat_response' | 'system_prompt' | 'character_first_message' | 'character_greeting';
export type OperationStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type LogLevel = 'error' | 'warn' | 'info' | 'debug';
export type CacheType = 'memory' | 'redis' | 'database';
export type DatabaseType = 'memory' | 'sqlite' | 'postgresql' | 'mongodb';

// =============================================================================
// Utility Types
// =============================================================================

export type Optional<T> = T | null;
export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;
export type PartialFields<T, K extends keyof T> = Partial<Pick<T, K>> & Omit<T, K>;

// =============================================================================
// Function Types
// =============================================================================

export type EventHandler<T = any> = (event: T) => void | Promise<void>;
export type AsyncCallback<T = any> = (error?: Error | null, result?: T) => void;
export type AsyncFunction<T = any, A extends any[] = []> = (...args: A) => Promise<T>;

// =============================================================================
// Generic Configuration Types
// =============================================================================

export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface SortOptions {
  field: string;
  direction: 'asc' | 'desc';
}

export interface FilterOptions {
  status?: OperationStatus;
  dateFrom?: Date;
  dateTo?: Date;
  search?: string;
  tags?: string[];
  creator?: string;
  characterId?: string;
}

// =============================================================================
// Performance Monitoring Types
// =============================================================================

export interface PerformanceMetrics {
  responseTime: number;
  tokenCount: number;
  lorebookMatches: number;
  contextSize: number;
  cacheHitRate: number;
  memoryUsage: number;
  timestamp: Date;
}

export interface PerformanceStats {
  averageResponseTime: number;
  minResponseTime: number;
  maxResponseTime: number;
  totalRequests: number;
  totalTokensUsed: number;
  averageTokensPerRequest: number;
  cacheHitRate: number;
  errorRate: number;
  uptime: number;
}

// =============================================================================
// Validation Types
// =============================================================================

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  code: string;
  message: string;
  value?: any;
}

export interface ValidationWarning {
  field: string;
  code: string;
  message: string;
  value?: any;
}

// =============================================================================
// Event Types
// =============================================================================

export interface SystemEvent {
  type: string;
  timestamp: Date;
  data: any;
  source?: string;
}

export interface SessionEvent {
  type: 'session_created' | 'session_updated' | 'session_deleted' | 'session_expired';
  sessionId: string;
  timestamp: Date;
  data?: any;
}

export interface MessageEvent {
  type: 'message_sent' | 'message_received' | 'message_failed';
  sessionId: string;
  messageId?: string;
  timestamp: Date;
  data?: any;
}

export interface ContextEvent {
  type: 'context_created' | 'context_updated' | 'context_rendered' | 'context_destroyed';
  contextId: string;
  timestamp: Date;
  data?: any;
}

// =============================================================================
// HTTP Response Types
// =============================================================================

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: ApiError;
  message?: string;
  timestamp: Date;
  requestId?: string;
}

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  stack?: string;
  statusCode: number;
}

export interface PaginationResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

// =============================================================================
// Search and Filtering Types
// =============================================================================

export interface SearchRequest {
  query?: string;
  filters?: FilterOptions;
  sort?: SortOptions;
  pagination?: PaginationOptions;
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  query: string;
  searchTime: number;
  suggestions?: string[];
}

// =============================================================================
// Configuration Types
// =============================================================================

export interface EnvironmentConfig {
  NODE_ENV: 'development' | 'production' | 'test';
  PORT?: number;
  HOST?: string;
  LOG_LEVEL?: LogLevel;
}

export interface FeatureFlags {
  enableCaching: boolean;
  enableMetrics: boolean;
  enableSecurityFiltering: boolean;
  enableRateLimiting: boolean;
  enablePerformanceMonitoring: boolean;
}

// =============================================================================
// Batch Processing Types
// =============================================================================

export interface BatchRequest<T> {
  id: string;
  data: T;
  options?: any;
}

export interface BatchResult<T> {
  id: string;
  success: boolean;
  data?: T;
  error?: string;
  processingTime: number;
}

export interface BatchOperation<T> {
  requests: BatchRequest<T>[];
  options?: {
    maxConcurrency?: number;
    timeout?: number;
    failFast?: boolean;
  };
}

// =============================================================================
// Migration and Backup Types
// =============================================================================

export interface MigrationResult {
  success: boolean;
  migrated: number;
  failed: number;
  errors: MigrationError[];
  duration: number;
}

export interface MigrationError {
  sessionId?: string;
  characterId?: string;
  error: string;
  originalError?: any;
}

export interface BackupResult {
  success: boolean;
  filePath: string;
  size: number;
  itemCount: number;
  timestamp: Date;
}

// =============================================================================
// Logging Types
// =============================================================================

export interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: Date;
  context?: Record<string, any>;
  stack?: string;
  requestId?: string;
}

export interface LogContext {
  sessionId?: string;
  characterId?: string;
  messageId?: string;
  userId?: string;
  requestId?: string;
  operation?: string;
  duration?: number;
}

// =============================================================================
// Type Utilities
// =============================================================================

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type DeepReadonly<T> = {
  readonly [P in keyof T]: T[P] extends object ? DeepReadonly<T[P]> : T[P];
};

export type Mutable<T> = {
  -readonly [P in keyof T]: T[P];
};

// Helper type to extract array element type
export type ArrayElement<T> = T extends (infer U)[] ? U : never;

// Helper type to extract promise resolved type
export type PromiseType<T> = T extends Promise<infer U> ? U : never;

// Helper type to extract function return type
export type ReturnType<T> = T extends (...args: any[]) => infer R ? R : never;

// Helper type to extract function parameter types
export type Parameters<T> = T extends (...args: infer P) => any ? P : never;

// Helper type for async function parameters
export type AsyncParameters<T> = T extends (...args: any[]) => Promise<any> ? Parameters<T> : never;