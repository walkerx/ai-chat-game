/**
 * Character Management - Type Definitions
 * Base character types and interfaces
 */

import { z } from 'zod';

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
  description?: string;
  tags: string[];
  creator?: string;
  character_version?: string;
  system_prompt: string;
  personality?: string;
  scenario?: string;
  first_mes?: string;
  alternate_greetings?: string[];
  character_book?: CharacterBook;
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

// =============================================================================
// Error Types
// =============================================================================

/**
 * CCV3-specific error codes
 */
export type CCV3ErrorCode =
  | 'CHARACTER_NOT_FOUND'
  | 'INVALID_CHARACTER_CARD'
  | 'VALIDATION_ERROR';

export interface CCV3Error {
  code: CCV3ErrorCode;
  message: string;
  details?: any;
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
