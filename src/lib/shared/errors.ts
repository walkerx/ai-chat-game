/**
 * Centralized error definitions and error handling utilities
 */

import { ErrorCode } from './interfaces';

// =============================================================================
// Error Classes
// =============================================================================

export class AppError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly details?: any;
  public readonly timestamp: Date;
  public readonly requestId?: string;

  constructor(
    code: ErrorCode,
    message: string,
    details?: any,
    statusCode: number = 500,
    requestId?: string
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
    this.timestamp = new Date();
    this.requestId = requestId;

    // Maintains proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AppError);
    }
  }

  toJSON(): Record<string, any> {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
      statusCode: this.statusCode,
      timestamp: this.timestamp,
      requestId: this.requestId,
      stack: this.stack
    };
  }

  toString(): string {
    return `${this.name}: ${this.message} (${this.code})`;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, field?: string, details?: any) {
    super(
      ErrorCode.VALIDATION_ERROR,
      message,
      { field, ...details },
      400
    );
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, resource?: string, details?: any) {
    super(
      ErrorCode.NOT_FOUND,
      message,
      { resource, ...details },
      404
    );
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string, details?: any) {
    super(
      ErrorCode.AUTHENTICATION_ERROR,
      message,
      details,
      401
    );
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string, details?: any) {
    super(
      ErrorCode.PERMISSION_DENIED,
      message,
      details,
      403
    );
  }
}

export class ConflictError extends AppError {
  constructor(message: string, details?: any) {
    super(
      ErrorCode.INVALID_SESSION_STATE,
      message,
      details,
      409
    );
  }
}

export class RateLimitError extends AppError {
  constructor(message: string, details?: any) {
    super(
      ErrorCode.AI_RATE_LIMIT_EXCEEDED,
      message,
      details,
      429
    );
  }

  public get retryAfter(): number {
    return parseInt(this.details?.retryAfter || '60');
  }
}

export class TimeoutError extends AppError {
  constructor(message: string, timeout?: number, details?: any) {
    super(
      ErrorCode.REQUEST_TIMEOUT,
      message,
      { timeout, ...details },
      408
    );
  }
}

export class NetworkError extends AppError {
  constructor(message: string, statusCode?: number, details?: any) {
    super(
      ErrorCode.NETWORK_ERROR,
      message,
      details,
      statusCode || 500
    );
  }
}

// =============================================================================
// Error Factory Functions
// =============================================================================

export function createError(
  code: ErrorCode,
  message?: string,
  details?: any,
  statusCode?: number,
  requestId?: string
): AppError {
  const errorMessages: Record<ErrorCode, string> = {
    // Character errors
    [ErrorCode.CHARACTER_NOT_FOUND]: 'Character not found',
    [ErrorCode.INVALID_CHARACTER_CARD]: 'Invalid character card format',
    [ErrorCode.CHARACTER_PARSE_FAILED]: 'Failed to parse character card',
    [ErrorCode.CHARACTER_VALIDATION_FAILED]: 'Character validation failed',

    // Session errors
    [ErrorCode.SESSION_NOT_FOUND]: 'Conversation session not found',
    [ErrorCode.SESSION_EXPIRED]: 'Conversation session has expired',
    [ErrorCode.INVALID_SESSION_STATE]: 'Invalid session state for operation',
    [ErrorCode.SESSION_CREATION_FAILED]: 'Failed to create conversation session',

    // Context errors
    [ErrorCode.CONTEXT_NOT_FOUND]: 'Context not found',
    [ErrorCode.CONTEXT_CREATION_FAILED]: 'Failed to create context',
    [ErrorCode.CONTEXT_UPDATE_FAILED]: 'Failed to update context',
    [ErrorCode.PROMPT_RENDER_FAILED]: 'Failed to render prompt',

    // Lorebook errors
    [ErrorCode.LOREBOOK_ENTRY_INVALID]: 'Invalid lorebook entry',
    [ErrorCode.LOREBOOK_MATCH_FAILED]: 'Lorebook matching failed',
    [ErrorCode.LOREBOOK_ACTIVATION_FAILED]: 'Lorebook activation failed',

    // Template errors
    [ErrorCode.TEMPLATE_NOT_FOUND]: 'Template not found',
    [ErrorCode.TEMPLATE_RENDER_FAILED]: 'Template rendering failed',
    [ErrorCode.TEMPLATE_VALIDATION_FAILED]: 'Template validation failed',

    // AI Provider errors
    [ErrorCode.AI_PROVIDER_ERROR]: 'AI provider error',
    [ErrorCode.AI_RATE_LIMIT_EXCEEDED]: 'AI rate limit exceeded',
    [ErrorCode.AI_QUOTA_EXCEEDED]: 'AI quota exceeded',
    [ErrorCode.AI_AUTHENTICATION_FAILED]: 'AI provider authentication failed',
    [ErrorCode.AI_MODEL_NOT_FOUND]: 'AI model not found',

    // Storage errors
    [ErrorCode.STORAGE_ERROR]: 'Storage operation failed',
    [ErrorCode.DATABASE_CONNECTION_FAILED]: 'Database connection failed',
    [ErrorCode.CACHE_ERROR]: 'Cache operation failed',

    // Network errors
    [ErrorCode.NETWORK_ERROR]: 'Network communication error',
    [ErrorCode.TIMEOUT_ERROR]: 'Request timeout',
    [ErrorCode.REQUEST_TIMEOUT]: 'Request timeout',

    // General errors
    [ErrorCode.VALIDATION_ERROR]: 'Input validation failed',
    [ErrorCode.AUTHENTICATION_ERROR]: 'Authentication failed',
    [ErrorCode.AUTHORIZATION_ERROR]: 'Authorization failed',
    [ErrorCode.PERMISSION_DENIED]: 'Permission denied',
    [ErrorCode.NOT_FOUND]: 'Resource not found',
    [ErrorCode.INTERNAL_ERROR]: 'Internal server error',
    [ErrorCode.UNKNOWN_ERROR]: 'Unknown error occurred'
  };

  return new AppError(
    code,
    message || errorMessages[code] || 'An error occurred',
    details,
    statusCode,
    requestId
  );
}

// =============================================================================
// Specialized Error Creators
// =============================================================================

export function createValidationError(
  message: string,
  field?: string,
  details?: any
): ValidationError {
  return new ValidationError(message, field, details);
}

export function createNotFoundError(
  message: string,
  resource?: string,
  details?: any
): NotFoundError {
  return new NotFoundError(message, resource, details);
}

export function createUnauthorizedError(
  message: string,
  details?: any
): UnauthorizedError {
  return new UnauthorizedError(message, details);
}

export function createForbiddenError(
  message: string,
  details?: any
): ForbiddenError {
  return new ForbiddenError(message, details);
}

export function createConflictError(
  message: string,
  details?: any
): ConflictError {
  return new ConflictError(message, details);
}

export function createRateLimitError(
  message: string,
  retryAfter?: number,
  details?: any
): RateLimitError {
  return new RateLimitError(message, {
    retryAfter: retryAfter?.toString() || '60',
    ...details
  });
}

export function createTimeoutError(
  message: string,
  timeout?: number,
  details?: any
): TimeoutError {
  return new TimeoutError(message, timeout, details);
}

export function createNetworkError(
  message: string,
  statusCode?: number,
  details?: any
): NetworkError {
  return new NetworkError(message, statusCode, details);
}

// =============================================================================
// Error Handling Utilities
// =============================================================================

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function getErrorCode(error: unknown): ErrorCode {
  return isAppError(error) ? error.code : ErrorCode.UNKNOWN_ERROR;
}

export function getErrorMessage(error: unknown): string {
  if (isAppError(error)) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Unknown error occurred';
}

export function getErrorStatusCode(error: unknown): number {
  if (isAppError(error)) {
    return error.statusCode;
  }
  if (error instanceof Error) {
    return 500;
  }
  return 500;
}

export function logError(error: unknown, context?: Record<string, any>): void {
  const errorInfo = {
    message: getErrorMessage(error),
    code: getErrorCode(error),
    statusCode: getErrorStatusCode(error),
    stack: error instanceof Error ? error.stack : undefined,
    timestamp: new Date(),
    context
  };

  // Log to console in development, external service in production
  if (process.env.NODE_ENV === 'development') {
    console.error('Error:', errorInfo);
  }

  // TODO: Integrate with external logging service
  // await loggingService.error(errorInfo);
}

export function wrapError(error: unknown, code: ErrorCode, message?: string): AppError {
  if (isAppError(error)) {
    return error;
  }

  return createError(
    code,
    message || `Wrapped error: ${getErrorMessage(error)}`,
    { originalError: error }
  );
}

// =============================================================================
// Error Recovery Utilities
// =============================================================================

export function isRetryableError(error: unknown): boolean {
  if (!isAppError(error)) {
    return false;
  }

  const retryableCodes = [
    ErrorCode.NETWORK_ERROR,
    ErrorCode.TIMEOUT_ERROR,
    ErrorCode.REQUEST_TIMEOUT,
    ErrorCode.AI_RATE_LIMIT_EXCEEDED,
    ErrorCode.CACHE_ERROR,
    ErrorCode.STORAGE_ERROR
  ];

  return retryableCodes.includes(error.code);
}

export function getRetryDelay(error: unknown, attempt: number): number {
  if (!isAppError(error)) {
    return 1000; // Default 1 second
  }

  switch (error.code) {
    case ErrorCode.AI_RATE_LIMIT_EXCEEDED:
      return (error as RateLimitError).retryAfter * 1000;
    case ErrorCode.TIMEOUT_ERROR:
      return Math.min(1000 * Math.pow(2, attempt), 30000); // Exponential backoff, max 30s
    case ErrorCode.NETWORK_ERROR:
      return Math.min(1000 * Math.pow(2, attempt), 10000); // Exponential backoff, max 10s
    default:
      return 1000; // Default 1 second
  }
}

export function shouldRetry(error: unknown, attempt: number, maxAttempts: number): boolean {
  return isRetryableError(error) && attempt < maxAttempts;
}

// =============================================================================
// Error Transformation
// =============================================================================

export function transformToApiError(error: unknown): ApiError {
  if (isAppError(error)) {
    return {
      code: error.code,
      message: error.message,
      details: error.details,
      statusCode: error.statusCode,
      stack: error.stack
    };
  }

  if (error instanceof Error) {
    return {
      code: ErrorCode.UNKNOWN_ERROR,
      message: error.message,
      details: { stack: error.stack },
      statusCode: 500,
      stack: error.stack
    };
  }

  return {
    code: ErrorCode.UNKNOWN_ERROR,
    message: 'Unknown error occurred',
    statusCode: 500
  };
}

// =============================================================================
// Type Guards
// =============================================================================

export interface ApiError {
  code: string;
  message: string;
  details?: any;
  statusCode: number;
  stack?: string;
}

export function isApiError(obj: any): obj is ApiError {
  return obj &&
    typeof obj === 'object' &&
    typeof obj.code === 'string' &&
    typeof obj.message === 'string' &&
    typeof obj.statusCode === 'number';
}