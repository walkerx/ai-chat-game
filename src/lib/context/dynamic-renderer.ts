/**
 * Dynamic Renderer Implementation
 *
 * Handles template processing, variable resolution, and prompt composition.
 * Provides optimized rendering with caching and token management.
 */

import {
  RenderedTemplate,
  RenderedPrompt,
  OptimizationConfig,
  RenderPromptMetadata,
  PerformanceMetrics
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
 * Template definition interface
 */
export interface ITemplate {
  id: string;
  type: string;
  content: string;
  variables: string[];
  metadata?: Record<string, any>;
}

/**
 * Variable resolver interface
 */
export interface IVariableResolver {
  resolve(variable: string, context: any): any;
  resolveAll(variables: string[], context: any): Map<string, any>;
}

/**
 * Template cache entry
 */
interface TemplateCacheEntry {
  content: string;
  variables: string[];
  createdAt: Date;
  lastUsed: Date;
  usageCount: number;
}

/**
 * Dynamic Renderer implementation
 */
export class DynamicRenderer {
  private templateCache: Map<string, TemplateCacheEntry> = new Map();
  private renderCache: Map<string, RenderedTemplate> = new Map();

  constructor(
    private readonly config: OptimizationConfig,
    private readonly variableResolver?: IVariableResolver
  ) {}

  /**
   * Render a template with given context
   */
  async renderTemplate(
    template: ITemplate,
    context: any
  ): Promise<RenderedTemplate> {
    const startTime = Date.now();

    try {
      // Check cache first
      const cacheKey = this.generateCacheKey(template, context);
      const cached = this.renderCache.get(cacheKey);
      if (cached) {
        return {
          ...cached,
          cacheHit: true
        };
      }

      // Resolve variables
      const variables = await this.resolveVariables(template.variables, context);

      // Process template content
      let content = template.content;
      for (const [key, value] of variables.entries()) {
        content = content.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), String(value));
      }

      // Calculate token count (rough estimation)
      const tokenCount = this.estimateTokenCount(content);

      const result: RenderedTemplate = {
        content,
        templateId: template.id,
        variables,
        tokenCount,
        renderTime: Date.now() - startTime,
        cacheHit: false
      };

      // Cache the result
      this.cacheRenderResult(cacheKey, result);

      return result;
    } catch (error) {
      throw new Error(`Template rendering failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Compose a complete prompt from multiple templates
   */
  async composePrompt(
    templates: ITemplate[],
    context: any,
    activatedLorebook: ILorebookEntry[] = []
  ): Promise<RenderedPrompt> {
    const startTime = Date.now();
    const performanceMetrics: PerformanceMetrics = {
      renderTime: 0,
      tokenCount: 0,
      lorebookMatches: activatedLorebook.length,
      contextSize: JSON.stringify(context).length,
      cacheHitRate: 0,
      memoryUsage: 0,
      timestamp: new Date()
    };

    try {
      // Render all templates
      const renderedTemplates: RenderedTemplate[] = [];
      let totalTokens = 0;
      let cacheHits = 0;

      for (const template of templates) {
        const rendered = await this.renderTemplate(template, context);
        renderedTemplates.push(rendered);
        totalTokens += rendered.tokenCount;
        if (rendered.cacheHit) cacheHits++;
      }

      // Combine rendered content
      let content = renderedTemplates.map(t => t.content).join('\n\n');

      // Inject activated lorebook entries
      if (activatedLorebook.length > 0) {
        const lorebookSection = await this.renderLorebookSection(activatedLorebook, context);
        content += '\n\n' + lorebookSection;
        totalTokens += this.estimateTokenCount(lorebookSection);
      }

      // Apply token optimization if needed
      if (this.config.enableTemplateOptimization && totalTokens > this.config.compressionThreshold) {
        content = await this.optimizeForTokens(content, totalTokens, this.config.maxTokens);
        totalTokens = this.estimateTokenCount(content);
      }

      const cacheHitRate = templates.length > 0 ? cacheHits / templates.length : 0;

      performanceMetrics.renderTime = Date.now() - startTime;
      performanceMetrics.tokenCount = totalTokens;
      performanceMetrics.cacheHitRate = cacheHitRate;

      const metadata: RenderPromptMetadata = {
        variablesResolved: renderedTemplates.reduce((sum, t) => sum + t.variables.size, 0),
        cacheHits,
        compressionRatio: this.config.enableTemplateOptimization ? totalTokens / this.config.compressionThreshold : undefined,
        optimizationApplied: this.config.enableTemplateOptimization ? ['token_compression'] : [],
        lorebookStats: {
          activatedCount: activatedLorebook.length,
          totalTokens: activatedLorebook.reduce((sum, entry) => sum + (entry.tokens || 0), 0),
          topEntries: activatedLorebook.slice(0, 5).map(entry => entry.id?.toString() || 'unknown')
        },
        performanceMetrics: {
          templateRenderTime: performanceMetrics.renderTime,
          lorebookActivationTime: 0, // To be calculated by lorebook activator
          optimizationTime: 0, // To be calculated if optimization is applied
          totalTime: performanceMetrics.renderTime
        }
      };

      return {
        content,
        tokenCount: totalTokens,
        lorebookActivated: activatedLorebook.map(entry => entry.id?.toString() || 'unknown'),
        templateType: templates[0]?.type || 'unknown',
        renderTime: performanceMetrics.renderTime,
        metadata
      };
    } catch (error) {
      throw new Error(`Prompt composition failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Pre-process templates for better performance
   */
  async preprocessTemplates(templates: ITemplate[]): Promise<void> {
    for (const template of templates) {
      // Extract variables from template content
      const variableRegex = /\{\{(\w+)\}\}/g;
      const variables: string[] = [];
      let match;

      while ((match = variableRegex.exec(template.content)) !== null) {
        const variable = match[1];
        if (!variables.includes(variable)) {
          variables.push(variable);
        }
      }

      // Cache template metadata
      const cacheEntry: TemplateCacheEntry = {
        content: template.content,
        variables,
        createdAt: new Date(),
        lastUsed: new Date(),
        usageCount: 0
      };

      this.templateCache.set(template.id, cacheEntry);
    }
  }

  /**
   * Clear caches
   */
  clearCaches(): void {
    this.templateCache.clear();
    this.renderCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStatistics(): {
    templateCacheSize: number;
    renderCacheSize: number;
    cacheHitRate: number;
    memoryUsage: number;
  } {
    const totalRenders = Array.from(this.renderCache.values()).reduce((sum, entry) => sum + entry.renderTime, 0);
    const totalCacheHits = Array.from(this.renderCache.values()).filter(entry => entry.cacheHit).length;
    const cacheHitRate = this.renderCache.size > 0 ? totalCacheHits / this.renderCache.size : 0;

    return {
      templateCacheSize: this.templateCache.size,
      renderCacheSize: this.renderCache.size,
      cacheHitRate,
      memoryUsage: this.calculateMemoryUsage()
    };
  }

  // Private helper methods

  private async resolveVariables(variables: string[], context: any): Promise<Map<string, any>> {
    const resolved = new Map<string, any>();

    if (this.variableResolver) {
      const resolvedVars = this.variableResolver.resolveAll(variables, context);
      for (const [key, value] of resolvedVars.entries()) {
        resolved.set(key, value);
      }
    } else {
      // Default variable resolution
      for (const variable of variables) {
        resolved.set(variable, this.extractVariableFromContext(variable, context));
      }
    }

    return resolved;
  }

  private extractVariableFromContext(variable: string, context: any): any {
    // Simple dot notation access
    const parts = variable.split('.');
    let value = context;

    for (const part of parts) {
      if (value && typeof value === 'object' && part in value) {
        value = value[part];
      } else {
        return `{{${variable}}}`; // Return original if not found
      }
    }

    return value;
  }

  private async renderLorebookSection(lorebookEntries: ILorebookEntry[], context: any): Promise<string> {
    if (lorebookEntries.length === 0) {
      return '';
    }

    const sections: string[] = [];

    for (const entry of lorebookEntries) {
      // Simple template processing for lorebook content
      let content = entry.content;
      const variableRegex = /\{\{(\w+)\}\}/g;
      let match;

      while ((match = variableRegex.exec(content)) !== null) {
        const variable = match[1];
        const value = this.extractVariableFromContext(variable, context);
        content = content.replace(new RegExp(`\\{\\{${variable}\\}\\}`, 'g'), String(value));
      }

      sections.push(content);
    }

    return sections.join('\n\n');
  }

  private async optimizeForTokens(content: string, currentTokens: number, maxTokens: number): Promise<string> {
    if (currentTokens <= maxTokens) {
      return content;
    }

    // Simple optimization: truncate content if it's too long
    const compressionRatio = maxTokens / currentTokens;
    const targetLength = Math.floor(content.length * compressionRatio);

    // Try to truncate at sentence boundaries
    const sentences = content.split('. ');
    let optimized = '';

    for (const sentence of sentences) {
      if (optimized.length + sentence.length + 2 <= targetLength) {
        optimized += (optimized ? '. ' : '') + sentence;
      } else {
        break;
      }
    }

    return optimized || content.substring(0, targetLength);
  }

  private generateCacheKey(template: ITemplate, context: any): string {
    // Simple cache key generation - in production, use more sophisticated hashing
    const contextHash = JSON.stringify(context);
    return `${template.id}_${contextHash}`;
  }

  private cacheRenderResult(key: string, result: RenderedTemplate): void {
    // Simple LRU - in production, implement proper cache management
    if (this.renderCache.size > 100) {
      const firstKey = this.renderCache.keys().next().value;
      this.renderCache.delete(firstKey);
    }

    this.renderCache.set(key, result);
  }

  private estimateTokenCount(text: string): number {
    // Rough estimation: average 4 characters per token
    // In production, use proper token counting library
    return Math.ceil(text.length / 4);
  }

  private calculateMemoryUsage(): number {
    // Rough estimation of memory usage
    const templateMemory = Array.from(this.templateCache.values()).reduce((sum, entry) =>
      sum + entry.content.length * 2, 0); // Unicode characters ~2 bytes
    const renderMemory = Array.from(this.renderCache.values()).reduce((sum, entry) =>
      sum + entry.content.length * 2, 0);

    return templateMemory + renderMemory;
  }
}