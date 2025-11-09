/**
 * CCV3 Prompt Renderer - Main Entry Point
 *
 * Implements the 3-tier architecture:
 * 1. Preprocessing Layer - Extract decorators, preprocess CBS
 * 2. Jinja2 Template Layer - Render with @huggingface/jinja
 * 3. Postprocessing Layer - Execute CBS functions, apply decorators
 */

import { Template } from '@huggingface/jinja';
import type { CCV3CharacterCard } from '../ccv3-types';
import type { LorebookEntry } from '../lorebook';
import { CBSPreprocessor } from '../preprocessing/cbs-preprocessor';
import { CBSPostprocessor } from '../postprocessing/cbs-executor';
import { DecoratorPreprocessor } from '../preprocessing/decorator-preprocessor';
import { TemplateBuilder } from '../jinja2/template-builder';
import { ContextBuilder } from '../jinja2/context-builder';
import type { ChatMessage } from '@/lib/conversation/types';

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
  useJinja?: boolean;           // Use @huggingface/jinja (default: true)
  enableCBS?: boolean;          // Enable CBS functions (default: true)
  enableDecorators?: boolean;   // Enable decorators (default: true)
  maxLorebookEntries?: number;  // Max lorebook entries to include
  tokenBudget?: number;         // Token budget for lorebook
  legacyMode?: boolean;         // Use old template engine (default: false)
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
  };
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

/**
 * CCV3 Prompt Renderer - Main facade for rendering character cards
 *
 * This class orchestrates the 3-tier rendering pipeline:
 * 1. Preprocessing: Extract decorators, preprocess CBS syntax
 * 2. Jinja2 Rendering: Use @huggingface/jinja to render templates
 * 3. Postprocessing: Execute CBS functions, apply final transformations
 */
export class CCV3PromptRenderer {
  private cbsPreprocessor: CBSPreprocessor;
  private cbsPostprocessor: CBSPostprocessor;
  private decoratorPreprocessor: DecoratorPreprocessor;
  private templateBuilder: TemplateBuilder;
  private contextBuilder: ContextBuilder;
  private templateCache: Map<string, Template> = new Map();

  constructor() {
    this.cbsPreprocessor = new CBSPreprocessor();
    this.cbsPostprocessor = new CBSPostprocessor();
    this.decoratorPreprocessor = new DecoratorPreprocessor();
    this.templateBuilder = new TemplateBuilder();
    this.contextBuilder = new ContextBuilder();
  }

  /**
   * Render a character card to a prompt string
   */
  async renderCharacterCard(
    character: CCV3CharacterCard,
    context: RenderContext,
    options: RenderOptions = {}
  ): Promise<RenderResult> {
    const startTime = performance.now();
    const optionsWithDefaults = this.getOptionsWithDefaults(options);

    try {
      // Step 1: Preprocessing
      const preprocessed = await this.preprocess(character, context, optionsWithDefaults);

      // Step 2: Jinja2 Template Rendering
      let template: any;
      try {
        template = this.getTemplate(preprocessed.template);
      } catch (templateError) {
        // If template creation fails, use the preprocessed template string directly
        const renderTime = performance.now() - startTime;
        return {
          success: true,
          prompt: preprocessed.template,
          metadata: {
            renderTime,
            templateSize: preprocessed.template.length,
            outputSize: preprocessed.template.length,
            lorebookEntriesUsed: 0,
            cbsFunctionsExecuted: [],
            decoratorsApplied: []
          }
        };
      }

      let rendered: string;
      try {
        rendered = template.render(preprocessed.context);
      } catch (templateError) {
        // If Jinja2 fails to render (e.g., malformed syntax), return the template as-is
        rendered = preprocessed.template;
      }

      // Step 3: Postprocessing
      const final = this.postprocess(rendered, context, optionsWithDefaults);

      const renderTime = performance.now() - startTime;

      return {
        success: true,
        prompt: final,
        metadata: {
          renderTime,
          templateSize: preprocessed.template.length,
          outputSize: final.length,
          lorebookEntriesUsed: preprocessed.context.lorebook?.length || 0,
          cbsFunctionsExecuted: this.cbsPostprocessor.getExecutedFunctions(),
          decoratorsApplied: this.decoratorPreprocessor.getAppliedDecorators()
        }
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'RENDER_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      };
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
   * Get cached or create new template
   */
  private getTemplate(templateString: string): Template {
    const cacheKey = this.generateCacheKey(templateString);
    let template = this.templateCache.get(cacheKey);

    if (!template) {
      template = new Template(templateString);
      this.templateCache.set(cacheKey, template);
    }

    return template;
  }

  /**
   * Generate cache key for template
   */
  private generateCacheKey(template: string): string {
    // Simple hash function for demo - in production, use proper hashing
    let hash = 0;
    for (let i = 0; i < template.length; i++) {
      const char = template.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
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
      legacyMode: options.legacyMode ?? false
    };
  }

  /**
   * Clear template cache
   */
  clearCache(): void {
    this.templateCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats() {
    return {
      entries: this.templateCache.size,
      totalSize: Array.from(this.templateCache.values()).length
    };
  }
}

// Export singleton instance
export const ccv3Renderer = new CCV3PromptRenderer();
