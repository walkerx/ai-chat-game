/**
 * Shared types for the CCV3 renderer system
 * This file contains types shared between the renderer and its components
 * to avoid circular dependencies
 */

import type { LorebookEntry } from '../lorebook';
import type { ChatMessage } from '@/lib/conversation/types';

// ========================================
// Core Render Types
// ========================================

export interface RenderContext {
  user?: {
    name: string;
    [key: string]: any;
  };
  turnCount?: number;
  chatHistory?: ChatMessage[];
  lorebookEntries?: LorebookEntry[];
  variables?: Record<string, any>;
  activeGreetingIndex?: number;
  userIconName?: string;
}

export interface RenderOptions {
  useJinja?: boolean;
  enableCBS?: boolean;
  enableDecorators?: boolean;
  maxLorebookEntries?: number;
  tokenBudget?: number;
  legacyMode?: boolean;
  cacheTemplates?: boolean;
  parallelProcessing?: boolean;
}

export interface RenderResult {
  success: boolean;
  prompt?: string;
  metadata?: {
    renderTime: number;
    templateSize: number;
    outputSize: number;
    lorebookEntriesUsed: number;
    cbsFunctionsExecuted: string[];
    decoratorsApplied: string[];
    cacheHit?: boolean;
    phases?: {
      preprocessing: number;
      templateRendering: number;
      postprocessing: number;
    };
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface RendererStats {
  totalRenders: number;
  successfulRenders: number;
  failedRenders: number;
  averageRenderTime: number;
  cacheHitRate: number;
  errorsByType: Record<string, number>;
}

// ========================================
// Configuration Types
// ========================================

export interface BuildContextOptions {
  includeLorebook: boolean;
  includeChatHistory: boolean;
  includeUserInfo: boolean;
  includeCharacterInfo: boolean;
  includeMetadata: boolean;
  includeVariables: boolean;
  deepClone: boolean;
  lazyLoad: boolean;
}

export interface ContextSizeInfo {
  keys: number;
  depth: number;
  approximateSize: number;
  nestedKeys: number;
}
