# Implementation Guidelines

## 📋 Overview

This document provides detailed implementation guidelines for refactoring the AI Chat Game Engine to introduce the Context entity and resolve current architectural issues.

## 🎯 Implementation Phases

### Phase 1: Foundation Setup (Week 1-2)

#### 1.1 Create Shared Interfaces

**File**: `src/lib/shared/interfaces.ts`
```typescript
/**
 * Core interfaces shared across the application
 */

export interface IChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  metadata?: MessageMetadata;
}

export interface IMessageMetadata {
  lorebookReferences?: string[];
  tokenCount?: number;
  isSummary?: boolean;
  renderTime?: number;
  cacheHits?: number;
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
}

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
```

#### 1.2 Create Type Definitions

**File**: `src/lib/shared/types.ts`
```typescript
/**
 * Common type definitions
 */

export type ProviderType = 'openai' | 'anthropic';
export type MessageRole = 'user' | 'assistant' | 'system';
export type PromptType = 'chat_response' | 'system_prompt' | 'character_first_message';
export type OperationStatus = 'pending' | 'processing' | 'completed' | 'failed';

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
}
```

#### 1.3 Create Error Handling

**File**: `src/lib/shared/errors.ts`
```typescript
/**
 * Centralized error definitions
 */

export enum ErrorCode {
  // Character errors
  CHARACTER_NOT_FOUND = 'CHARACTER_NOT_FOUND',
  INVALID_CHARACTER_CARD = 'INVALID_CHARACTER_CARD',
  CHARACTER_PARSE_FAILED = 'CHARACTER_PARSE_FAILED',

  // Conversation errors
  SESSION_NOT_FOUND = 'SESSION_NOT_FOUND',
  SESSION_EXPIRED = 'SESSION_EXPIRED',
  INVALID_SESSION_STATE = 'INVALID_SESSION_STATE',

  // Context errors
  CONTEXT_NOT_FOUND = 'CONTEXT_NOT_FOUND',
  CONTEXT_CREATION_FAILED = 'CONTEXT_CREATION_FAILED',
  PROMPT_RENDER_FAILED = 'PROMPT_RENDER_FAILED',

  // AI Provider errors
  AI_PROVIDER_ERROR = 'AI_PROVIDER_ERROR',
  AI_RATE_LIMIT_EXCEEDED = 'AI_RATE_LIMIT_EXCEEDED',
  AI_QUOTA_EXCEEDED = 'AI_QUOTA_EXCEEDED',

  // General errors
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR'
}

export class AppError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public details?: any,
    public statusCode: number = 500
  ) {
    super(message);
    this.name = 'AppError';
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      message: this.message,
      details: this.details,
      statusCode: this.statusCode
    };
  }
}

export function createError(code: ErrorCode, message?: string, details?: any): AppError {
  const messages: Record<ErrorCode, string> = {
    [ErrorCode.CHARACTER_NOT_FOUND]: 'Character not found',
    [ErrorCode.INVALID_CHARACTER_CARD]: 'Invalid character card format',
    [ErrorCode.CHARACTER_PARSE_FAILED]: 'Failed to parse character card',
    [ErrorCode.SESSION_NOT_FOUND]: 'Conversation session not found',
    [ErrorCode.SESSION_EXPIRED]: 'Conversation session has expired',
    [ErrorCode.INVALID_SESSION_STATE]: 'Invalid session state',
    [ErrorCode.CONTEXT_NOT_FOUND]: 'Context not found',
    [ErrorCode.CONTEXT_CREATION_FAILED]: 'Failed to create context',
    [ErrorCode.PROMPT_RENDER_FAILED]: 'Failed to render prompt',
    [ErrorCode.AI_PROVIDER_ERROR]: 'AI provider error',
    [ErrorCode.AI_RATE_LIMIT_EXCEEDED]: 'AI rate limit exceeded',
    [ErrorCode.AI_QUOTA_EXCEEDED]: 'AI quota exceeded',
    [ErrorCode.VALIDATION_ERROR]: 'Validation error',
    [ErrorCode.INTERNAL_ERROR]: 'Internal server error',
    [ErrorCode.NETWORK_ERROR]: 'Network error',
    [ErrorCode.TIMEOUT_ERROR]: 'Request timeout'
  };

  return new AppError(code, message || messages[code], details);
}
```

### Phase 2: Context Entity Implementation (Week 3-4)

#### 2.1 Context Types Definition

**File**: `src/lib/context/types.ts`
```typescript
import { IChatMessage, ILorebookEntry, ICharacter } from '@/lib/shared/interfaces';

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

  // Conversation context (runtime)
  messageHistory: IChatMessage[];
  turnCount: number;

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
}

export interface ActivatedLorebookEntry extends ILorebookEntry {
  activationCount: number;
  lastActivated: Date;
  matchScore: number;
  position: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
}

export interface LorebookMatch {
  entry: ILorebookEntry;
  matches: boolean;
  score: number;
  tokens: number;
  position?: 'before_char' | 'after_char' | 'both';
  matchedKeys: string[];
  context?: string;
}

export interface RenderedTemplate {
  content: string;
  templateId: string;
  variables: Map<string, any>;
  tokenCount: number;
  renderTime: number;
  cacheHit: boolean;
}

export interface RenderedPrompt {
  content: string;
  tokenCount: number;
  lorebookActivated: string[];
  templateType: string;
  renderTime: number;
  metadata: {
    variablesResolved: number;
    cacheHits: number;
    compressionRatio?: number;
    optimizationApplied: string[];
  };
}

export interface OptimizationConfig {
  maxTokens: number;
  compressionThreshold: number;
  priorityOrder: ('system' | 'lorebook' | 'history')[];
  enableHistoryCompression: boolean;
  enableLorebookPrioritization: boolean;
  enableTemplateOptimization: boolean;
}

export interface RenderStatistics {
  totalRenders: number;
  averageRenderTime: number;
  cacheHitRate: number;
  averageTokensUsed: number;
  lastRenderAt: Date;
}

export interface CacheStatistics {
  templateCacheSize: number;
  templateCacheHits: number;
  templateCacheMisses: number;
  lorebookCacheSize: number;
  lorebookCacheHits: number;
  lorebookCacheMisses: number;
}

export interface CreateContextRequest {
  sessionId: string;
  characterId: string;
  characterData?: ICharacter;
  lorebookEntries?: ILorebookEntry[];
  tokenBudget?: number;
  optimizationSettings?: OptimizationConfig;
}

export interface ContextUpdates {
  userMessage?: string;
  messageHistory?: IChatMessage[];
  turnCount?: number;
  tokenBudget?: number;
  optimizationSettings?: OptimizationConfig;
}
```

#### 2.2 Context Manager Implementation

**File**: `src/lib/context/context-manager.ts`
```typescript
import { IDynamicContext, IContextManager, CreateContextRequest, ContextUpdates } from './types';
import { IDynamicRenderer } from './renderer/dynamic-renderer';
import { ILorebookActivator } from './lorebook/lorebook-activator';
import { ITokenOptimizer } from './optimizer/token-optimizer';
import { AppError, ErrorCode } from '@/lib/shared/errors';
import { v4 as uuidv4 } from 'uuid';

export class ContextManager implements IContextManager {
  private contexts: Map<string, IDynamicContext> = new Map();
  private contextStats: Map<string, RenderStatistics> = new Map();

  constructor(
    private renderer: IDynamicRenderer,
    private lorebookActivator: ILorebookActivator,
    private tokenOptimizer: ITokenOptimizer
  ) {}

  async createContext(request: CreateContextRequest): Promise<IDynamicContext> {
    try {
      const contextId = uuidv4();

      const context: IDynamicContext = {
        id: contextId,
        sessionId: request.sessionId,
        characterId: request.characterId,

        // Dynamic rendering state
        renderVariables: new Map([
          ['character_name', request.characterData?.name || 'Unknown'],
          ['current_date', new Date().toISOString().split('T')[0]],
          ['turn_count', 0]
        ]),
        templateCache: new Map(),

        // Lorebook activation state
        activatedLorebook: [],
        availableLorebook: request.lorebookEntries || [],
        matchHistory: [],

        // Conversation context
        messageHistory: [],
        turnCount: 0,

        // Resource management
        tokenBudget: request.tokenBudget || 2000,
        tokensUsed: 0,
        optimizationSettings: request.optimizationSettings || this.getDefaultOptimizationConfig(),

        // Performance tracking
        renderStats: {
          totalRenders: 0,
          averageRenderTime: 0,
          cacheHitRate: 0,
          averageTokensUsed: 0,
          lastRenderAt: new Date()
        },
        cacheStats: {
          templateCacheSize: 0,
          templateCacheHits: 0,
          templateCacheMisses: 0,
          lorebookCacheSize: 0,
          lorebookCacheHits: 0,
          lorebookCacheMisses: 0
        },

        // Metadata
        createdAt: new Date(),
        lastUpdated: new Date()
      };

      this.contexts.set(contextId, context);
      return context;

    } catch (error) {
      throw createError(ErrorCode.CONTEXT_CREATION_FAILED, 'Failed to create context', error);
    }
  }

  async updateContext(contextId: string, updates: ContextUpdates): Promise<IDynamicContext> {
    const context = this.contexts.get(contextId);
    if (!context) {
      throw createError(ErrorCode.CONTEXT_NOT_FOUND, `Context ${contextId} not found`);
    }

    try {
      // Update message history
      if (updates.userMessage) {
        const userMessage: IChatMessage = {
          id: uuidv4(),
          role: 'user',
          content: updates.userMessage,
          timestamp: new Date()
        };

        context.messageHistory.push(userMessage);
        context.turnCount++;
        context.renderVariables.set('turn_count', context.turnCount);
      }

      // Update provided message history
      if (updates.messageHistory) {
        context.messageHistory = updates.messageHistory;
        context.turnCount = updates.messageHistory.length;
        context.renderVariables.set('turn_count', context.turnCount);
      }

      // Activate lorebook based on current context
      if (context.availableLorebook.length > 0) {
        context.activatedLorebook = await this.lorebookActivator.activate(
          context.availableLorebook,
          {
            messageHistory: context.messageHistory,
            turnCount: context.turnCount,
            tokenBudget: context.tokenBudget - context.tokensUsed
          }
        );

        // Update match history
        context.matchHistory = context.activatedLorebook.map(entry => ({
          entry: entry,
          matches: true,
          score: entry.matchScore,
          tokens: this.estimateTokens(entry.content),
          matchedKeys: entry.matchedKeys
        }));
      }

      // Update settings
      if (updates.tokenBudget) {
        context.tokenBudget = updates.tokenBudget;
      }

      if (updates.optimizationSettings) {
        context.optimizationSettings = updates.optimizationSettings;
      }

      context.lastUpdated = new Date();
      this.contexts.set(contextId, context);
      return context;

    } catch (error) {
      throw createError(ErrorCode.INTERNAL_ERROR, 'Failed to update context', error);
    }
  }

  async renderPrompt(contextId: string, templateType: string): Promise<RenderedPrompt> {
    const context = this.contexts.get(contextId);
    if (!context) {
      throw createError(ErrorCode.CONTEXT_NOT_FOUND, `Context ${contextId} not found`);
    }

    const startTime = Date.now();

    try {
      // Render the prompt
      const renderedPrompt = await this.renderer.renderPrompt(context, templateType);

      // Update statistics
      const renderTime = Date.now() - startTime;
      this.updateRenderStatistics(contextId, renderTime, renderedPrompt.tokenCount, renderedPrompt.metadata.cacheHits > 0);

      // Update cache statistics
      this.updateCacheStatistics(contextId, renderedPrompt.metadata.cacheHits);

      context.lastRenderedAt = new Date();
      context.tokensUsed = renderedPrompt.tokenCount;

      return renderedPrompt;

    } catch (error) {
      throw createError(ErrorCode.PROMPT_RENDER_FAILED, 'Failed to render prompt', error);
    }
  }

  async destroyContext(contextId: string): Promise<void> {
    const context = this.contexts.get(contextId);
    if (!context) {
      return; // Context already destroyed or doesn't exist
    }

    // Clean up resources
    context.renderVariables.clear();
    context.templateCache.clear();
    context.activatedLorebook = [];
    context.matchHistory = [];

    // Remove from memory
    this.contexts.delete(contextId);
    this.contextStats.delete(contextId);
  }

  async getContext(contextId: string): Promise<IDynamicContext | null> {
    return this.contexts.get(contextId) || null;
  }

  async getActiveLorebook(contextId: string): Promise<ActivatedLorebookEntry[]> {
    const context = this.contexts.get(contextId);
    return context?.activatedLorebook || [];
  }

  async getTokenUsage(contextId: string): Promise<TokenUsage> {
    const context = this.contexts.get(contextId);
    if (!context) {
      throw createError(ErrorCode.CONTEXT_NOT_FOUND, `Context ${contextId} not found`);
    }

    return {
      budget: context.tokenBudget,
      used: context.tokensUsed,
      available: context.tokenBudget - context.tokensUsed,
      percentage: (context.tokensUsed / context.tokenBudget) * 100
    };
  }

  // Batch operations
  async createContextsBatch(requests: CreateContextRequest[]): Promise<IDynamicContext[]> {
    const contexts: IDynamicContext[] = [];

    for (const request of requests) {
      const context = await this.createContext(request);
      contexts.push(context);
    }

    return contexts;
  }

  async renderPromptsBatch(contextIds: string[], templateType: string): Promise<RenderedPrompt[]> {
    const prompts: RenderedPrompt[] = [];

    for (const contextId of contextIds) {
      const prompt = await this.renderPrompt(contextId, templateType);
      prompts.push(prompt);
    }

    return prompts;
  }

  // Private helper methods
  private getDefaultOptimizationConfig(): OptimizationConfig {
    return {
      maxTokens: 2000,
      compressionThreshold: 1800,
      priorityOrder: ['system', 'lorebook', 'history'],
      enableHistoryCompression: true,
      enableLorebookPrioritization: true,
      enableTemplateOptimization: true
    };
  }

  private estimateTokens(text: string): number {
    // Simple token estimation (4 characters = 1 token average)
    return Math.ceil(text.length / 4);
  }

  private updateRenderStatistics(contextId: string, renderTime: number, tokenCount: number, cacheHit: boolean): void {
    const stats = this.contextStats.get(contextId) || {
      totalRenders: 0,
      averageRenderTime: 0,
      cacheHitRate: 0,
      averageTokensUsed: 0,
      lastRenderAt: new Date()
    };

    stats.totalRenders++;
    stats.averageRenderTime = (stats.averageRenderTime * (stats.totalRenders - 1) + renderTime) / stats.totalRenders;
    stats.averageTokensUsed = (stats.averageTokensUsed * (stats.totalRenders - 1) + tokenCount) / stats.totalRenders;
    stats.cacheHitRate = cacheHit ? (stats.cacheHitRate * (stats.totalRenders - 1) + 1) / stats.totalRenders : (stats.cacheHitRate * (stats.totalRenders - 1)) / stats.totalRenders;
    stats.lastRenderAt = new Date();

    this.contextStats.set(contextId, stats);
  }

  private updateCacheStatistics(contextId: string, cacheHits: number): void {
    const context = this.contexts.get(contextId);
    if (!context) return;

    context.cacheStats.templateCacheHits += cacheHits;
    context.cacheStats.templateCacheMisses += cacheHits > 0 ? 0 : 1;
  }
}

export interface TokenUsage {
  budget: number;
  used: number;
  available: number;
  percentage: number;
}
```

#### 2.3 Dynamic Renderer Implementation

**File**: `src/lib/context/renderer/dynamic-renderer.ts`
```typescript
import { IDynamicRenderer, IDynamicContext } from '../types';
import { ITemplateProcessor } from './template-processor';
import { IVariableResolver } from './variable-resolver';
import { RenderedPrompt } from '../types';
import { AppError, ErrorCode } from '@/lib/shared/errors';

export class DynamicRenderer implements IDynamicRenderer {
  constructor(
    private templateProcessor: ITemplateProcessor,
    private variableResolver: IVariableResolver
  ) {}

  async renderPrompt(context: IDynamicContext, templateType: string): Promise<RenderedPrompt> {
    const startTime = Date.now();

    try {
      // 1. Select base template
      const baseTemplate = await this.templateProcessor.selectTemplate(context, templateType);

      // 2. Resolve variables
      const resolvedTemplate = await this.variableResolver.resolve(baseTemplate, context);

      // 3. Inject lorebook
      const lorebookContent = this.injectLorebook(context.activatedLorebook);
      const templateWithLorebook = resolvedTemplate.replace('{{ lorebook }}', lorebookContent);

      // 4. Add conversation history
      const historyText = this.formatConversationHistory(context.messageHistory);
      const finalTemplate = templateWithLorebook.replace('{{ history }}', historyText);

      // 5. Apply final formatting
      const content = this.finalizeTemplate(finalTemplate, context);

      const renderTime = Date.now() - startTime;
      const tokenCount = this.estimateTokens(content);

      return {
        content,
        tokenCount,
        lorebookActivated: context.activatedLorebook.map(e => e.content.substring(0, 50)),
        templateType,
        renderTime,
        metadata: {
          variablesResolved: context.renderVariables.size,
          cacheHits: 0, // Will be updated by context manager
          compressionRatio: undefined,
          optimizationApplied: []
        }
      };

    } catch (error) {
      throw createError(ErrorCode.PROMPT_RENDER_FAILED, 'Failed to render prompt', error);
    }
  }

  private injectLorebook(activatedLorebook: any[]): string {
    if (activatedLorebook.length === 0) {
      return '';
    }

    const lorebookSections = activatedLorebook.map(entry => {
      let content = entry.content;

      if (entry.comment) {
        content += `\n\n[${entry.comment}]`;
      }

      return content;
    });

    return '\n=== MANDATORY INSTRUCTIONS - MUST FOLLOW ===\n' +
           lorebookSections.join('\n\n') +
           '\n=== END MANDATORY INSTRUCTIONS ===\n';
  }

  private formatConversationHistory(messages: any[]): string {
    if (messages.length === 0) {
      return '';
    }

    return messages
      .slice(-10) // Keep only last 10 messages for context
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');
  }

  private finalizeTemplate(template: string, context: IDynamicContext): string {
    // Final cleanup and formatting
    return template
      .replace(/\n{3,}/g, '\n\n') // Reduce excessive newlines
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }
}
```

### Phase 3: Refactor Existing Components (Week 5-6)

#### 3.1 Refactor Conversation Manager

**File**: `src/lib/conversation/core/manager.ts` (refactored)
```typescript
import { IContextManager } from '@/lib/context/context-manager';
import { ISessionStore } from '@/lib/conversation/stores/session-store';
import { IMessageStore } from '@/lib/conversation/stores/message-store';
import { IAIProvider } from '@/lib/ai-providers/interfaces';
import { ICCV3Engine } from '@/lib/ccv3/interfaces';
import { AppError, ErrorCode } from '@/lib/shared/errors';
import { IChatMessage } from '@/lib/shared/interfaces';

export class ConversationManager {
  constructor(
    private contextManager: IContextManager,
    private sessionStore: ISessionStore,
    private messageStore: IMessageStore,
    private aiProvider: IAIProvider,
    private ccv3Engine: ICCV3Engine
  ) {}

  async sendMessage(sessionId: string, userMessage: string): Promise<IChatMessage> {
    try {
      // 1. Session management
      const session = await this.sessionStore.getSession(sessionId);
      if (!session) {
        throw createError(ErrorCode.SESSION_NOT_FOUND, `Session ${sessionId} not found`);
      }

      // 2. Get message history
      const messageHistory = await this.messageStore.getMessageHistory(sessionId);

      // 3. Context management
      let context = await this.contextManager.getContext(session.contextId);

      if (!context) {
        // Create context if it doesn't exist
        const parsedCharacter = await this.ccv3Engine.parseCharacter(session.characterData);

        context = await this.contextManager.createContext({
          sessionId,
          characterId: session.characterId,
          characterData: parsedCharacter,
          lorebookEntries: parsedCharacter.lorebookEntries,
          tokenBudget: session.tokenBudget || 2000
        });

        // Update session with context ID
        await this.sessionStore.updateSession(sessionId, { contextId: context.id });
      }

      // 4. Update context with new message
      const updatedContext = await this.contextManager.updateContext(context.id, {
        userMessage,
        messageHistory: [...messageHistory, {
          id: this.generateId(),
          role: 'user',
          content: userMessage,
          timestamp: new Date()
        }],
        turnCount: messageHistory.length + 1
      });

      // 5. Render prompt
      const renderedPrompt = await this.contextManager.renderPrompt(
        updatedContext.id,
        'chat_response'
      );

      // 6. AI communication
      const aiResponse = await this.aiProvider.chat({
        messages: [{ role: 'user', content: renderedPrompt.content }],
        model: session.model,
        temperature: session.temperature,
        maxTokens: session.maxTokens
      });

      // 7. Create response message
      const responseMessage: IChatMessage = {
        id: this.generateId(),
        role: 'assistant',
        content: aiResponse.content,
        timestamp: new Date(),
        metadata: {
          lorebookReferences: renderedPrompt.lorebookActivated,
          tokenCount: aiResponse.usage?.total || renderedPrompt.tokenCount,
          renderTime: renderedPrompt.renderTime
        }
      };

      // 8. Store message
      await this.messageStore.addMessage(sessionId, responseMessage);

      // 9. Update session
      await this.sessionStore.updateSession(sessionId, {
        lastActiveAt: new Date(),
        totalMessages: session.totalMessages + 1,
        totalTokensUsed: session.totalTokensUsed + (responseMessage.metadata?.tokenCount || 0)
      });

      return responseMessage;

    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw createError(ErrorCode.INTERNAL_ERROR, 'Failed to send message', error);
    }
  }

  async createSession(request: CreateSessionRequest): Promise<CCV3Session> {
    try {
      const session: CCV3Session = {
        id: this.generateId(),
        userId: request.userId || 'anonymous',
        characterId: request.characterId,
        status: 'active',
        createdAt: new Date(),
        lastActiveAt: new Date(),
        messages: [],
        characterData: null, // Will be loaded when needed
        contextId: null, // Will be created when needed
        model: request.model || 'gpt-4',
        temperature: request.temperature || 0.7,
        maxTokens: request.maxTokens || 2000,
        tokenBudget: request.tokenBudget || 2000,
        totalMessages: 0,
        totalTokensUsed: 0
      };

      await this.sessionStore.createSession(session);
      return session;

    } catch (error) {
      throw createError(ErrorCode.INTERNAL_ERROR, 'Failed to create session', error);
    }
  }

  async getSession(sessionId: string): Promise<CCV3Session> {
    const session = await this.sessionStore.getSession(sessionId);
    if (!session) {
      throw createError(ErrorCode.SESSION_NOT_FOUND, `Session ${sessionId} not found`);
    }
    return session;
  }

  async getMessageHistory(sessionId: string): Promise<IChatMessage[]> {
    return await this.messageStore.getMessageHistory(sessionId);
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

export interface CreateSessionRequest {
  userId?: string;
  characterId: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  tokenBudget?: number;
}

export interface CCV3Session {
  id: string;
  userId: string;
  characterId: string;
  status: 'active' | 'paused' | 'expired';
  createdAt: Date;
  lastActiveAt: Date;
  messages: IChatMessage[];
  characterData: any;
  contextId: string | null;
  model: string;
  temperature: number;
  maxTokens: number;
  tokenBudget: number;
  totalMessages: number;
  totalTokensUsed: number;
}
```

#### 3.2 Refactor CCV3 Template Engine

**File**: `src/lib/ccv3/core/template-engine.ts` (refactored)
```typescript
import { ICharacterParser } from './character-parser';
import { ILorebookMatcher } from './lorebook-matcher';
import { IAssetManager } from './asset-manager';
import { AppError, ErrorCode } from '@/lib/shared/errors';

export class CCV3TemplateEngine {
  constructor(
    private characterParser: ICharacterParser,
    private lorebookMatcher: ILorebookMatcher,
    private assetManager: IAssetManager
  ) {}

  parseCharacter(cardData: any): ParsedCharacter {
    try {
      // Validate input
      if (!cardData || typeof cardData !== 'object') {
        throw createError(ErrorCode.INVALID_CHARACTER_CARD, 'Invalid character card data');
      }

      // Parse core character data
      const character = this.characterParser.parse(cardData);

      // Process lorebook entries
      character.lorebookEntries = character.lorebookEntries?.map(entry => ({
        ...entry,
        id: this.generateId(),
        parsedContent: this.preprocessContent(entry.content)
      })) || [];

      // Validate and process assets
      if (character.assets) {
        character.processedAssets = await this.assetManager.processAssets(character.assets);
      }

      return character;

    } catch (error) {
      throw createError(ErrorCode.CHARACTER_PARSE_FAILED, 'Failed to parse character', error);
    }
  }

  matchLorebook(entries: any[], context: any): LorebookMatch[] {
    try {
      return this.lorebookMatcher.match(entries, context);
    } catch (error) {
      throw createError(ErrorCode.INTERNAL_ERROR, 'Failed to match lorebook', error);
    }
  }

  validateCharacter(cardData: any): ValidationResult {
    return this.characterParser.validate(cardData);
  }

  private preprocessContent(content: string): string {
    // Preprocess lorebook content for better matching
    return content
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private generateId(): string {
    return `${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

export interface ParsedCharacter {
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
  character_book?: any;
  extensions?: Record<string, any>;
  lorebookEntries: any[];
  processedAssets?: any;
}

export interface LorebookMatch {
  entry: any;
  matches: boolean;
  score: number;
  tokens: number;
  matchedKeys: string[];
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}
```

### Phase 4: Testing and Validation (Week 7-8)

#### 4.1 Unit Tests for Context Manager

**File**: `tests/unit/context/context-manager.test.ts`
```typescript
import { ContextManager } from '@/lib/context/context-manager';
import { MockDynamicRenderer } from '../../mocks/dynamic-renderer';
import { MockLorebookActivator } from '../../mocks/lorebook-activator';
import { MockTokenOptimizer } from '../../mocks/token-optimizer';
import { ErrorCode } from '@/lib/shared/errors';

describe('ContextManager', () => {
  let contextManager: ContextManager;
  let mockRenderer: MockDynamicRenderer;
  let mockLorebookActivator: MockLorebookActivator;
  let mockTokenOptimizer: MockTokenOptimizer;

  beforeEach(() => {
    mockRenderer = new MockDynamicRenderer();
    mockLorebookActivator = new MockLorebookActivator();
    mockTokenOptimizer = new MockTokenOptimizer();

    contextManager = new ContextManager(
      mockRenderer,
      mockLorebookActivator,
      mockTokenOptimizer
    );
  });

  describe('createContext', () => {
    it('should create a new context with default values', async () => {
      const request = {
        sessionId: 'session_123',
        characterId: 'character_456'
      };

      const context = await contextManager.createContext(request);

      expect(context.id).toBeDefined();
      expect(context.sessionId).toBe('session_123');
      expect(context.characterId).toBe('character_456');
      expect(context.tokenBudget).toBe(2000); // Default value
      expect(context.turnCount).toBe(0);
      expect(context.messageHistory).toEqual([]);
      expect(context.activatedLorebook).toEqual([]);
    });

    it('should use provided token budget', async () => {
      const request = {
        sessionId: 'session_123',
        characterId: 'character_456',
        tokenBudget: 5000
      };

      const context = await contextManager.createContext(request);
      expect(context.tokenBudget).toBe(5000);
    });
  });

  describe('updateContext', () => {
    it('should update context with user message', async () => {
      // First create a context
      const context = await contextManager.createContext({
        sessionId: 'session_123',
        characterId: 'character_456'
      });

      // Update with user message
      const updatedContext = await contextManager.updateContext(context.id, {
        userMessage: 'Hello!'
      });

      expect(updatedContext.turnCount).toBe(1);
      expect(updatedContext.messageHistory).toHaveLength(1);
      expect(updatedContext.messageHistory[0].content).toBe('Hello!');
      expect(updatedContext.messageHistory[0].role).toBe('user');
    });

    it('should activate lorebook entries', async () => {
      const lorebookEntries = [
        {
          keys: ['hello', 'greeting'],
          content: 'Hello there!',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false
        }
      ];

      const context = await contextManager.createContext({
        sessionId: 'session_123',
        characterId: 'character_456',
        lorebookEntries
      });

      const updatedContext = await contextManager.updateContext(context.id, {
        userMessage: 'Hello everyone!'
      });

      expect(updatedContext.activatedLorebook).toHaveLength(1);
      expect(updatedContext.activatedLorebook[0].matchedKeys).toContain('hello');
    });
  });

  describe('renderPrompt', () => {
    it('should render prompt successfully', async () => {
      const context = await contextManager.createContext({
        sessionId: 'session_123',
        characterId: 'character_456'
      });

      const renderedPrompt = await contextManager.renderPrompt(context.id, 'chat_response');

      expect(renderedPrompt.content).toBeDefined();
      expect(renderedPrompt.tokenCount).toBeGreaterThan(0);
      expect(renderedPrompt.templateType).toBe('chat_response');
    });

    it('should throw error for non-existent context', async () => {
      await expect(
        contextManager.renderPrompt('non-existent-id', 'chat_response')
      ).rejects.toThrow('Context non-existent-id not found');
    });
  });
});
```

#### 4.2 Integration Tests

**File**: `tests/integration/conversation-flow.test.ts`
```typescript
import { ConversationManager } from '@/lib/conversation/core/manager';
import { ContextManager } from '@/lib/context/context-manager';
import { MockSessionStore } from '../../mocks/session-store';
import { MockMessageStore } from '../../mocks/message-store';
import { MockAIProvider } from '../../mocks/ai-provider';
import { MockCCV3Engine } from '../../mocks/ccv3-engine';

describe('Conversation Flow Integration', () => {
  let conversationManager: ConversationManager;
  let mockSessionStore: MockSessionStore;
  let mockMessageStore: MockMessageStore;
  let mockAIProvider: MockAIProvider;
  let mockCCV3Engine: MockCCV3Engine;
  let contextManager: ContextManager;

  beforeEach(async () => {
    mockSessionStore = new MockSessionStore();
    mockMessageStore = new MockMessageStore();
    mockAIProvider = new MockAIProvider();
    mockCCV3Engine = new MockCCV3Engine();
    contextManager = new ContextManager(
      mockDynamicRenderer,
      mockLorebookActivator,
      mockTokenOptimizer
    );

    conversationManager = new ConversationManager(
      contextManager,
      mockSessionStore,
      mockMessageStore,
      mockAIProvider,
      mockCCV3Engine
    );

    // Create a test session
    await conversationManager.createSession({
      characterId: 'test-character'
    });
  });

  it('should handle complete conversation flow', async () => {
    const sessionId = 'test-session';

    // Send first message
    const response1 = await conversationManager.sendMessage(sessionId, 'Hello!');
    expect(response1.role).toBe('assistant');
    expect(response1.content).toBeDefined();

    // Send second message
    const response2 = await conversationManager.sendMessage(sessionId, 'How are you?');
    expect(response2.role).toBe('assistant');
    expect(response2.content).toBeDefined();

    // Verify message history
    const history = await conversationManager.getMessageHistory(sessionId);
    expect(history).toHaveLength(4); // 2 user + 2 assistant messages
  });

  it('should handle lorebook activation', async () => {
    const sessionId = 'test-session-with-lorebook';

    // Mock character with lorebook
    const characterWithLorebook = {
      id: 'test-character',
      name: 'Test Character',
      lorebookEntries: [
        {
          keys: ['test'],
          content: 'This is test lorebook content',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false
        }
      ]
    };

    mockCCV3Engine.setMockCharacter(characterWithLorebook);

    // Send message that should activate lorebook
    const response = await conversationManager.sendMessage(sessionId, 'This is a test');

    expect(response.metadata?.lorebookReferences).toContain('This is test lore');
  });
});
```

## 🎯 Migration Strategy

### Database Migration Script

**File**: `scripts/migrate-to-context.ts`
```typescript
import { ContextManager } from '../src/lib/context/context-manager';
import { SessionStore } from '../src/lib/conversation/stores/session-store';
import { CCV3Engine } from '../src/lib/ccv3/core/template-engine';

async function migrateSessionsToContext() {
  console.log('Starting migration to Context-based architecture...');

  const sessionStore = new SessionStore();
  const contextManager = new ContextManager(/* dependencies */);
  const ccv3Engine = new CCV3Engine(/* dependencies */);

  try {
    // Get all existing sessions
    const sessions = await sessionStore.getAllSessions();
    console.log(`Found ${sessions.length} sessions to migrate`);

    let migratedCount = 0;
    let errorCount = 0;

    for (const session of sessions) {
      try {
        // Parse character data
        const character = await ccv3Engine.parseCharacter(session.characterData);

        // Create context
        const context = await contextManager.createContext({
          sessionId: session.id,
          characterId: session.characterId,
          characterData: character,
          lorebookEntries: character.lorebookEntries,
          tokenBudget: session.tokenBudget || 2000
        });

        // Update session with context ID
        await sessionStore.updateSession(session.id, {
          contextId: context.id,
          migrated: true,
          migratedAt: new Date()
        });

        migratedCount++;
        console.log(`✅ Migrated session ${session.id}`);

      } catch (error) {
        errorCount++;
        console.error(`❌ Failed to migrate session ${session.id}:`, error);

        // Log error for manual review
        await sessionStore.updateSession(session.id, {
          migrationError: error.message,
          migrationFailedAt: new Date()
        });
      }
    }

    console.log(`\nMigration completed:`);
    console.log(`✅ Successfully migrated: ${migratedCount} sessions`);
    console.log(`❌ Failed migrations: ${errorCount} sessions`);

  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

// Run migration
if (require.main === module) {
  migrateSessionsToContext();
}
```

### Backward Compatibility Layer

**File**: `src/lib/legacy/compatibility.ts`
```typescript
import { ConversationManager } from '@/lib/conversation/core/manager';
import { ContextManager } from '@/lib/context/context-manager';

/**
 * Legacy compatibility layer for existing API consumers
 */
export class LegacyConversationManager {
  private newManager: ConversationManager;

  constructor(dependencies: LegacyDependencies) {
    // Map legacy dependencies to new architecture
    const contextManager = new ContextManager(
      dependencies.contextManagerDependencies.renderer,
      dependencies.contextManagerDependencies.lorebookActivator,
      dependencies.contextManagerDependencies.tokenOptimizer
    );

    this.newManager = new ConversationManager(
      contextManager,
      dependencies.sessionStore,
      dependencies.messageStore,
      dependencies.aiProvider,
      dependencies.ccv3Engine
    );
  }

  // Maintain existing API surface
  async sendMessage(sessionId: string, userMessage: string): Promise<any> {
    // Delegate to new implementation
    return this.newManager.sendMessage(sessionId, userMessage);
  }

  async createSession(request: any): Promise<any> {
    // Convert legacy request format to new format
    const newRequest = {
      userId: request.userId || 'anonymous',
      characterId: request.characterId,
      model: request.model || 'gpt-4',
      temperature: request.temperature || 0.7,
      maxTokens: request.maxTokens || 2000,
      tokenBudget: request.tokenBudget || 2000
    };

    return this.newManager.createSession(newRequest);
  }

  // Other legacy methods...
}

export interface LegacyDependencies {
  contextManagerDependencies: {
    renderer: any;
    lorebookActivator: any;
    tokenOptimizer: any;
  };
  sessionStore: any;
  messageStore: any;
  aiProvider: any;
  ccv3Engine: any;
}
```

## 📋 Testing Checklist

### Pre-Migration Testing
- [ ] All existing tests pass
- [ ] Performance benchmarks established
- [ ] Test data backup completed
- [ ] Rollback plan documented

### Migration Testing
- [ ] Database migration scripts tested
- [ ] Data integrity validated
- [ ] Performance impact measured
- [ ] Error handling tested

### Post-Migration Testing
- [ ] All new tests pass
- [ ] Integration tests updated
- [ ] Performance targets met
- [ ] Monitoring dashboard updated

---

**Implementation Timeline**: 8 weeks total
**Risk Level**: Medium (manageable with proper testing)
**Success Criteria**: All critical issues resolved, performance maintained or improved