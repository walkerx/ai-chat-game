/**
 * Context Manager Implementation
 *
 * Provides dynamic prompt management and rendering capabilities.
 * Handles lorebook activation, template processing, and token optimization.
 */

import {
  IDynamicContext,
  IContextManager,
  CreateContextRequest,
  ContextUpdates,
  ContextQueryOptions,
  RenderedPrompt,
  TokenUsage,
  ContextLifecycleEvent,
  OptimizationConfig,
  defaultOptimizationConfig
} from './types';
import {
  IChatMessage,
  ICharacter,
  ILorebookEntry,
  IRenderSettings,
  IAppError,
  ErrorCode
} from '@/lib/shared';

/**
 * Context Manager implementation
 */
export class ContextManager implements IContextManager {
  private contexts: Map<string, IDynamicContext> = new Map();
  private eventHandlers: Set<(event: ContextLifecycleEvent) => void> = new Set();

  constructor(
    private readonly config: Partial<OptimizationConfig> = {}
  ) {}

  /**
   * Create a new dynamic context
   */
  async createContext(request: CreateContextRequest): Promise<IDynamicContext> {
    try {
      const contextId = request.contextId || this.generateId();

      // Check if context already exists
      if (this.contexts.has(contextId)) {
        throw new Error(`Context with id ${contextId} already exists`);
      }

      // Optimization configuration
      const optimizationSettings = {
        ...defaultOptimizationConfig,
        ...request.optimizationSettings,
        ...this.config
      };

      // Create context object
      const context: IDynamicContext = {
        // Identity
        id: contextId,
        sessionId: request.sessionId,
        characterId: request.characterId,

        // Dynamic rendering state
        renderVariables: new Map(request.initialVariables || []),
        templateCache: new Map(),
        lastRenderedAt: undefined,

        // Lorebook activation state
        activatedLorebook: [],
        availableLorebook: request.lorebookEntries || [],
        matchHistory: [],
        lorebookStats: {
          totalEntries: request.lorebookEntries?.length || 0,
          activatedCount: 0,
          averageScore: 0,
          topKeywords: [],
          activationFrequency: new Map()
        },

        // Conversation context (runtime)
        messageHistory: [],
        turnCount: 0,
        currentMessage: undefined,

        // Resource management
        tokenBudget: request.tokenBudget || optimizationSettings.maxTokens,
        tokensUsed: 0,
        optimizationSettings,

        // Performance tracking
        renderStats: {
          totalRenders: 0,
          averageRenderTime: 0,
          minRenderTime: Infinity,
          maxRenderTime: 0,
          cacheHitRate: 0,
          averageTokensUsed: 0,
          totalTokensUsed: 0,
          lastRenderAt: new Date(),
          rendersByType: new Map(),
          performanceByHour: new Map()
        },
        cacheStats: {
          templateCacheSize: 0,
          templateCacheHits: 0,
          templateCacheMisses: 0,
          templateCacheHitRate: 0,
          lorebookCacheSize: 0,
          lorebookCacheHits: 0,
          lorebookCacheMisses: 0,
          lorebookCacheHitRate: 0,
          variableCacheSize: 0,
          variableCacheHits: 0,
          variableCacheMisses: 0,
          variableCacheHitRate: 0
        },

        // Metadata
        createdAt: new Date(),
        lastUpdated: new Date(),
        version: '1.0.0'
      };

      // Store context
      this.contexts.set(contextId, context);

      // Emit created event
      await this.emitEvent({
        type: 'created',
        contextId,
        sessionId: context.sessionId,
        characterId: context.characterId,
        timestamp: new Date(),
        data: {
          tokenBudget: context.tokenBudget,
          lorebookCount: context.availableLorebook.length,
          initialVariables: context.renderVariables
        }
      });

      return context;
    } catch (error) {
      await this.handleError(error, 'createContext', { request });
      throw error;
    }
  }

  /**
   * Update an existing context
   */
  async updateContext(contextId: string, updates: ContextUpdates): Promise<IDynamicContext> {
    try {
      const context = await this.getContext(contextId);
      if (!context) {
        throw new Error(`Context with id ${contextId} not found`);
      }

      const startTime = Date.now();
      const oldValues = this.captureOldValues(context, updates);

      // Update message history if provided
      if (updates.messageHistory) {
        context.messageHistory = updates.messageHistory;
        context.turnCount = updates.turnCount || context.turnCount;
      }

      // Update current message if provided
      if (updates.userMessage) {
        context.currentMessage = updates.userMessage;
      }

      // Update render variables if provided
      if (updates.variables) {
        context.renderVariables = new Map([...context.renderVariables, ...updates.variables]);
      }

      // Update token budget if provided
      if (updates.tokenBudget !== undefined) {
        context.tokenBudget = updates.tokenBudget;
      }

      // Update optimization settings if provided
      if (updates.optimizationSettings) {
        context.optimizationSettings = { ...context.optimizationSettings, ...updates.optimizationSettings };
      }

      // Force refresh if requested
      if (updates.forceRefresh) {
        context.templateCache.clear();
      }

      // Update timestamps
      context.lastUpdated = new Date();

      // Emit updated event
      const changes = Object.keys(updates).filter(key => updates[key as keyof ContextUpdates] !== undefined);
      await this.emitEvent({
        type: 'updated',
        contextId,
        sessionId: context.sessionId,
        characterId: context.characterId,
        timestamp: new Date(),
        duration: Date.now() - startTime,
        data: {
          changes,
          updatedFields: changes,
          oldValues,
          newValues: this.captureNewValues(context, changes)
        }
      });

      return context;
    } catch (error) {
      await this.handleError(error, 'updateContext', { contextId, updates });
      throw error;
    }
  }

  /**
   * Destroy a context
   */
  async destroyContext(contextId: string): Promise<void> {
    try {
      const context = await this.getContext(contextId);
      if (!context) {
        return; // Already destroyed or never existed
      }

      // Clear all caches and maps
      context.renderVariables.clear();
      context.templateCache.clear();
      context.activatedLorebook = [];
      context.matchHistory = [];

      // Remove from storage
      this.contexts.delete(contextId);

      // Emit destroyed event
      await this.emitEvent({
        type: 'destroyed',
        contextId,
        sessionId: context.sessionId,
        characterId: context.characterId,
        timestamp: new Date(),
        data: {
          reason: 'cleanup',
          finalStats: context.renderStats
        }
      });
    } catch (error) {
      await this.handleError(error, 'destroyContext', { contextId });
      throw error;
    }
  }

  /**
   * Get a context by ID
   */
  async getContext(contextId: string): Promise<IDynamicContext | null> {
    return this.contexts.get(contextId) || null;
  }

  /**
   * Get active lorebook entries for a context
   */
  async getActiveLorebook(contextId: string): Promise<any[]> {
    const context = this.getContext(contextId);
    if (!context) {
      throw new Error(`Context with id ${contextId} not found`);
    }
    return context.activatedLorebook;
  }

  /**
   * Get token usage information for a context
   */
  async getTokenUsage(contextId: string): Promise<TokenUsage> {
    const context = this.getContext(contextId);
    if (!context) {
      throw new Error(`Context with id ${contextId} not found`);
    }

    const available = context.tokenBudget - context.tokensUsed;
    const percentage = (context.tokensUsed / context.tokenBudget) * 100;

    return {
      budget: context.tokenBudget,
      used: context.tokensUsed,
      available,
      percentage,
      breakdown: {
        system: 0, // To be calculated based on actual usage
        lorebook: context.activatedLorebook.reduce((sum, entry) => sum + (entry.tokens || 0), 0),
        history: this.calculateHistoryTokens(context.messageHistory),
        character: 0, // To be calculated based on character data
        template: 0, // To be calculated based on template rendering
        variables: 0, // To be calculated based on variable resolution
        optimization: 0 // To be calculated based on optimization applied
      }
    };
  }

  /**
   * Batch create contexts
   */
  async createContextsBatch(requests: CreateContextRequest[]): Promise<IDynamicContext[]> {
    const contexts: IDynamicContext[] = [];

    for (const request of requests) {
      const context = await this.createContext(request);
      contexts.push(context);
    }

    return contexts;
  }

  /**
   * Render a prompt for a context
   */
  async renderPrompt(contextId: string, templateType: string): Promise<RenderedPrompt> {
    throw new Error('renderPrompt method not implemented yet - requires DynamicRenderer');
  }

  /**
   * Pre-render a context
   */
  async preRenderContext(contextId: string): Promise<any> {
    throw new Error('preRenderContext method not implemented yet - requires DynamicRenderer');
  }

  /**
   * Batch render prompts
   */
  async renderPromptsBatch(contextIds: string[], templateType: string): Promise<RenderedPrompt[]> {
    const prompts: RenderedPrompt[] = [];

    for (const contextId of contextIds) {
      const prompt = await this.renderPrompt(contextId, templateType);
      prompts.push(prompt);
    }

    return prompts;
  }

  /**
   * Add event listener
   */
  addEventListener(handler: (event: ContextLifecycleEvent) => void): void {
    this.eventHandlers.add(handler);
  }

  /**
   * Remove event listener
   */
  removeEventListener(handler: (event: ContextLifecycleEvent) => void): void {
    this.eventHandlers.delete(handler);
  }

  /**
   * Get all contexts
   */
  getAllContexts(): IDynamicContext[] {
    return Array.from(this.contexts.values());
  }

  /**
   * Get context statistics
   */
  getStatistics(): {
    totalContexts: number;
    activeContexts: number;
    totalRenders: number;
    averageRenderTime: number;
    cacheHitRate: number;
  } {
    const contexts = this.getAllContexts();
    const activeContexts = contexts.filter(ctx =>
      Date.now() - ctx.lastUpdated.getTime() < 30 * 60 * 1000 // 30 minutes
    ).length;

    const totalRenders = contexts.reduce((sum, ctx) => sum + ctx.renderStats.totalRenders, 0);
    const averageRenderTime = contexts.reduce((sum, ctx) => sum + ctx.renderStats.averageRenderTime, 0) / contexts.length || 0;
    const cacheHitRate = contexts.reduce((sum, ctx) => sum + ctx.renderStats.cacheHitRate, 0) / contexts.length || 0;

    return {
      totalContexts: contexts.length,
      activeContexts,
      totalRenders,
      averageRenderTime,
      cacheHitRate
    };
  }

  // Private helper methods

  private generateId(): string {
    return `ctx_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private async emitEvent(event: ContextLifecycleEvent): Promise<void> {
    for (const handler of this.eventHandlers) {
      try {
        await handler(event);
      } catch (error) {
        console.error('Error in context event handler:', error);
      }
    }
  }

  private async handleError(error: any, operation: string, context: any): Promise<void> {
    const appError: IAppError = {
      code: ErrorCode.CONTEXT_ERROR,
      message: `Context manager error in ${operation}`,
      details: error instanceof Error ? error.message : String(error),
      timestamp: new Date(),
      context
    };

    await this.emitEvent({
      type: 'error',
      contextId: context.contextId || 'unknown',
      sessionId: context.sessionId || 'unknown',
      characterId: context.characterId || 'unknown',
      timestamp: new Date(),
      data: {
        error: appError,
        operation
      }
    });
  }

  private captureOldValues(context: IDynamicContext, updates: ContextUpdates): Record<string, any> {
    const oldValues: Record<string, any> = {};

    if (updates.tokenBudget !== undefined) {
      oldValues.tokenBudget = context.tokenBudget;
    }
    if (updates.turnCount !== undefined) {
      oldValues.turnCount = context.turnCount;
    }

    return oldValues;
  }

  private captureNewValues(context: IDynamicContext, changes: string[]): Record<string, any> {
    const newValues: Record<string, any> = {};

    for (const change of changes) {
      (newValues as any)[change] = (context as any)[change];
    }

    return newValues;
  }

  private calculateHistoryTokens(messages: IChatMessage[]): number {
    // Rough estimation: average 4 characters per token
    const totalCharacters = messages.reduce((sum, msg) => sum + msg.content.length, 0);
    return Math.ceil(totalCharacters / 4);
  }
}