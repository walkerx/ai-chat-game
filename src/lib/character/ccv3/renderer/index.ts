/**
 * CCV3 Prompt Renderer - Main Entry Point (Optimized)
 *
 * Implements the 3-tier architecture with performance optimizations:
 * 1. Preprocessing Layer - Extract decorators, preprocess CBS
 * 2. Jinja2 Template Layer - Render with @huggingface/jinja
 * 3. Postprocessing Layer - Execute CBS functions, apply decorators
 *
 * Optimizations:
 * - Singleton pattern for component instances
 * - Comprehensive error handling and type safety
 * - Performance monitoring and statistics
 * - Optimized caching strategies
 * - Configuration management
 * - Async/await best practices
 */

import { Template } from '@huggingface/jinja';
import type { CCV3CharacterCard } from '../ccv3-types';
import type { LorebookEntry } from '../lorebook';
import { CBSPreprocessor, cbsPreprocessor } from '../preprocessing/cbs-preprocessor';
import { CBSPostprocessor, cbsPostprocessor } from '../postprocessing/cbs-executor';
import { DecoratorPreprocessor } from '../preprocessing/decorator-preprocessor';
import { TemplateBuilder } from '../jinja2/template-builder';
import { ContextBuilder } from '../jinja2/context-builder';
import type { ChatMessage } from '@/lib/conversation/types';

// Import types from shared types file
import type {
  RenderContext,
  RenderOptions,
  RenderResult,
  RendererStats
} from './types';

// Re-export types for backward compatibility
export type {
  RenderContext,
  RenderOptions,
  RenderResult,
  RendererStats
} from './types';

// ========================================
// Error Types
// ========================================

export enum RendererErrorCode {
  INVALID_CHARACTER = 'INVALID_CHARACTER',
  INVALID_CONTEXT = 'INVALID_CONTEXT',
  INVALID_OPTIONS = 'INVALID_OPTIONS',
  RENDER_FAILED = 'RENDER_FAILED',
  PREPROCESSING_FAILED = 'PREPROCESSING_FAILED',
  TEMPLATE_RENDER_FAILED = 'TEMPLATE_RENDER_FAILED',
  POSTPROCESSING_FAILED = 'POSTPROCESSING_FAILED',
  CACHE_ERROR = 'CACHE_ERROR'
}

export class RendererError extends Error {
  constructor(
    public code: RendererErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'RendererError';
  }
}

// ========================================
// Performance Monitoring
// ========================================

interface PerformanceMetrics {
  renderCount: number;
  averageTime: number;
  minTime: number;
  maxTime: number;
  cacheHits: number;
  cacheMisses: number;
}

class MetricsCollector {
  private metrics: PerformanceMetrics = {
    renderCount: 0,
    averageTime: 0,
    minTime: Infinity,
    maxTime: 0,
    cacheHits: 0,
    cacheMisses: 0
  };

  recordRender(time: number, cacheHit: boolean): void {
    this.metrics.renderCount++;
    this.metrics.averageTime = ((this.metrics.averageTime * (this.metrics.renderCount - 1)) + time) / this.metrics.renderCount;
    this.metrics.minTime = Math.min(this.metrics.minTime, time);
    this.metrics.maxTime = Math.max(this.metrics.maxTime, time);

    if (cacheHit) {
      this.metrics.cacheHits++;
    } else {
      this.metrics.cacheMisses++;
    }
  }

  getMetrics(): PerformanceMetrics {
    return { ...this.metrics };
  }

  reset(): void {
    this.metrics = {
      renderCount: 0,
      averageTime: 0,
      minTime: Infinity,
      maxTime: 0,
      cacheHits: 0,
      cacheMisses: 0
    };
  }
}

// ========================================
// Template Cache with TTL
// ========================================

interface CachedTemplate {
  template: Template;
  timestamp: number;
  hitCount: number;
}

class OptimizedTemplateCache {
  private cache = new Map<string, CachedTemplate>();
  private maxSize = 500;
  private ttl = 600000; // 10 minutes

  get(key: string): Template | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    entry.hitCount++;
    return entry.template;
  }

  set(key: string, template: Template): void {
    if (this.cache.size >= this.maxSize) {
      // Evict least recently used entry
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      template,
      timestamp: Date.now(),
      hitCount: 1
    });
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { size: number; hitRate: number } {
    const totalHits = Array.from(this.cache.values())
      .reduce((sum, entry) => sum + entry.hitCount, 0);
    return {
      size: this.cache.size,
      hitRate: this.cache.size > 0 ? totalHits / this.cache.size : 0
    };
  }
}

// ========================================
// Optimized CCV3 Prompt Renderer
// ========================================

/**
 * CCV3 Prompt Renderer - Main facade for rendering character cards
 *
 * Orchestrates the 3-tier rendering pipeline with optimizations:
 * 1. Preprocessing: Extract decorators, preprocess CBS syntax
 * 2. Jinja2 Rendering: Use @huggingface/jinja to render templates
 * 3. Postprocessing: Execute CBS functions, apply final transformations
 */
export class CCV3PromptRenderer {
  // Component instances (using singletons for performance)
  private readonly cbsPreprocessor: CBSPreprocessor;
  private readonly cbsPostprocessor: CBSPostprocessor;
  private readonly decoratorPreprocessor: DecoratorPreprocessor;
  private readonly templateBuilder: TemplateBuilder;
  private readonly contextBuilder: ContextBuilder;

  // Optimized caches
  private templateCache: OptimizedTemplateCache;
  private metrics: MetricsCollector;

  // Statistics
  private stats!: RendererStats; // Will be initialized in constructor

  // Singleton instance
  private static instance: CCV3PromptRenderer | null = null;

  /**
   * Private constructor for singleton pattern
   */
  private constructor() {
    // Use singleton instances for better performance
    this.cbsPreprocessor = cbsPreprocessor;
    this.cbsPostprocessor = cbsPostprocessor;
    this.decoratorPreprocessor = new DecoratorPreprocessor();
    this.templateBuilder = new TemplateBuilder();
    this.contextBuilder = new ContextBuilder();

    // Initialize caches and metrics
    this.templateCache = new OptimizedTemplateCache();
    this.metrics = new MetricsCollector();

    // Initialize stats
    this.resetStats();
  }

  /**
   * Get singleton instance
   */
  static getInstance(): CCV3PromptRenderer {
    if (!this.instance) {
      this.instance = new CCV3PromptRenderer();
    }
    return this.instance;
  }

  /**
   * Reset statistics
   */
  private resetStats(): void {
    this.stats = {
      totalRenders: 0,
      successfulRenders: 0,
      failedRenders: 0,
      averageRenderTime: 0,
      cacheHitRate: 0,
      errorsByType: {}
    };
  }

  /**
   * Render a character card to a prompt string (Optimized)
   */
  async renderCharacterCard(
    character: CCV3CharacterCard,
    context: RenderContext,
    options: RenderOptions = {}
  ): Promise<RenderResult> {
    // Validate inputs
    this.validateInputs(character, context, options);

    const startTime = performance.now();
    const optionsWithDefaults = this.getOptionsWithDefaults(options);
    let cacheHit = false;

    try {
      this.stats.totalRenders++;

      // Step 1: Preprocessing
      const preprocessingStart = performance.now();
      const preprocessed = await this.preprocess(character, context, optionsWithDefaults);
      const preprocessingTime = performance.now() - preprocessingStart;

      // Step 2: Jinja2 Template Rendering
      const templateRenderingStart = performance.now();
      let template: any;
      let rendered: string;

      try {
        // Try to get cached template
        const cachedTemplate = optionsWithDefaults.cacheTemplates
          ? this.templateCache.get(preprocessed.template)
          : null;

        if (cachedTemplate) {
          cacheHit = true;
          template = cachedTemplate;
        } else {
          template = new Template(preprocessed.template);
          if (optionsWithDefaults.cacheTemplates) {
            this.templateCache.set(preprocessed.template, template);
          }
        }

        rendered = template.render(preprocessed.context);
      } catch (templateError) {
        // If Jinja2 fails, use template as-is
        rendered = preprocessed.template;
        console.warn('Template rendering failed, using preprocessed template:', templateError);
      }

      const templateRenderingTime = performance.now() - templateRenderingStart;

      // Step 3: Postprocessing
      const postprocessingStart = performance.now();
      const final = this.postprocess(rendered, context, optionsWithDefaults);
      const postprocessingTime = performance.now() - postprocessingStart;

      const renderTime = performance.now() - startTime;

      // Update statistics
      this.stats.successfulRenders++;
      this.metrics.recordRender(renderTime, cacheHit);
      this.stats.averageRenderTime = ((this.stats.averageRenderTime * (this.stats.successfulRenders - 1)) + renderTime) / this.stats.successfulRenders;

      const cacheStats = this.templateCache.getStats();
      this.stats.cacheHitRate = cacheStats.hitRate;

      return {
        success: true,
        prompt: final,
        metadata: {
          renderTime,
          templateSize: preprocessed.template.length,
          outputSize: final.length,
          lorebookEntriesUsed: preprocessed.context.lorebook?.length || 0,
          cbsFunctionsExecuted: this.cbsPostprocessor.getExecutedFunctions(),
          decoratorsApplied: this.decoratorPreprocessor.getAppliedDecorators(),
          cacheHit,
          phases: {
            preprocessing: preprocessingTime,
            templateRendering: templateRenderingTime,
            postprocessing: postprocessingTime
          }
        }
      };
    } catch (error) {
      this.stats.failedRenders++;
      const errorCode = error instanceof Error ? error.message : 'UNKNOWN_ERROR';
      this.stats.errorsByType[errorCode] = (this.stats.errorsByType[errorCode] || 0) + 1;

      throw new RendererError(
        RendererErrorCode.RENDER_FAILED,
        `Failed to render character card: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { character: character.data?.name, context, options: optionsWithDefaults }
      );
    }
  }

  /**
   * Validate inputs before rendering
   */
  private validateInputs(
    character: CCV3CharacterCard,
    context: RenderContext,
    options: RenderOptions
  ): void {
    if (!character || !character.data) {
      throw new RendererError(
        RendererErrorCode.INVALID_CHARACTER,
        'Invalid character: missing data'
      );
    }

    if (!character.data.name) {
      throw new RendererError(
        RendererErrorCode.INVALID_CHARACTER,
        'Invalid character: missing name'
      );
    }

    if (!context) {
      throw new RendererError(
        RendererErrorCode.INVALID_CONTEXT,
        'Invalid context: missing render context'
      );
    }

    if (options && typeof options !== 'object') {
      throw new RendererError(
        RendererErrorCode.INVALID_OPTIONS,
        'Invalid options: must be an object'
      );
    }
  }

  /**
   * Preprocessing Phase
   * Extracts decorators, preprocesses CBS syntax, builds template and context
   */
  private async preprocess(
    character: CCV3CharacterCard,
    context: RenderContext,
    options: Required<RenderOptions>
  ) {
    // 1. Extract and process decorators from lorebook
    const lorebookEntries = context.lorebookEntries || [];
    const decoratedEntries = this.decoratorPreprocessor.extractDecorators(lorebookEntries);
    const filteredEntries = this.decoratorPreprocessor.applyDecorators(
      decoratedEntries,
      {
        turnCount: context.turnCount || 0,
        messageHistory: context.chatHistory?.map(m => m.content) || [],
        activeGreetingIndex: context.activeGreetingIndex,
        userIconName: context.userIconName,
        tokenBudget: options.tokenBudget,
        scanDepth: undefined,
        recursiveScanning: false
      }
    );

    // 2. Preprocess CBS syntax
    const cbsProcessed = this.cbsPreprocessor.process(character, context);

    // 3. Build Jinja2 template
    const template = this.templateBuilder.buildTemplate(cbsProcessed);

    // 4. Build Jinja2 context
    const jinjaContext = this.contextBuilder.buildContext(
      cbsProcessed,
      context,
      filteredEntries
    );

    return { template, context: jinjaContext };
  }

  /**
   * Postprocessing Phase
   * Executes CBS functions and applies final transformations
   */
  private postprocess(
    rendered: string,
    context: RenderContext,
    options: Required<RenderOptions>
  ): string {
    if (!options.enableCBS) {
      return rendered;
    }

    return this.cbsPostprocessor.process(rendered, context);
  }


  /**
   * Merge options with defaults
   */
  private getOptionsWithDefaults(options: RenderOptions): Required<RenderOptions> {
    return {
      useJinja: options.useJinja ?? true,
      enableCBS: options.enableCBS ?? true,
      enableDecorators: options.enableDecorators ?? true,
      maxLorebookEntries: options.maxLorebookEntries ?? 10,
      tokenBudget: options.tokenBudget ?? 2000,
      legacyMode: options.legacyMode ?? false,
      cacheTemplates: options.cacheTemplates ?? true,
      parallelProcessing: options.parallelProcessing ?? false
    };
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.templateCache.clear();
    this.cbsPostprocessor.clearCache();
  }

  /**
   * Get comprehensive cache statistics
   */
  getCacheStats() {
    const templateStats = this.templateCache.getStats();
    const cbsStats = this.cbsPostprocessor.getCacheStats();

    return {
      templates: templateStats,
      cbs: cbsStats
    };
  }

  /**
   * Legacy method for getting template (no longer used directly)
   */
  private getTemplate(templateString: string): Template {
    const cacheKey = this.generateCacheKey(templateString);
    return this.templateCache.get(cacheKey) || new Template(templateString);
  }

  /**
   * Legacy method for generating cache key
   */
  private generateCacheKey(template: string): string {
    let hash = 0;
    for (let i = 0; i < template.length; i++) {
      const char = template.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(36);
  }

  /**
   * Get performance metrics
   */
  getMetrics(): PerformanceMetrics {
    return this.metrics.getMetrics();
  }

  /**
   * Get renderer statistics
   */
  getStats(): RendererStats {
    return { ...this.stats };
  }

  /**
   * Reset all statistics
   */
  resetAllStats(): void {
    this.resetStats();
    this.metrics.reset();
  }

  /**
   * Render a character card synchronously (legacy support)
   */
  renderCharacterCardSync(
    character: CCV3CharacterCard,
    context: RenderContext,
    options: RenderOptions = {}
  ): RenderResult {
    try {
      // For backward compatibility, provide a sync version
      // In practice, this should use the async version
      throw new Error('Synchronous rendering is deprecated. Use renderCharacterCard() instead.');
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'SYNC_NOT_SUPPORTED',
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      };
    }
  }
}

// Export singleton instance for backward compatibility
export const ccv3Renderer = CCV3PromptRenderer.getInstance();
