import nunjucks from 'nunjucks';
import { logger } from './logger';
import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { z } from 'zod';
import { TEMPLATE_ENGINE } from './constants';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { LRUCache } from './cache/lru-manager';
import { CacheMetrics } from './cache/cache-metrics';
import { StringPool } from './cache/string-pool';
import { PerformanceProfiler, PerformanceTimer } from './cache/performance-profiler';
import { SchemaLoader } from './loaders/schema-loader';

/**
 * Optimized Nunjucks-based Template Engine with LRU caching and performance monitoring
 * Key features:
 * 1. Template fragment pre-compilation with LRU cache
 * 2. Custom Filters (business logic)
 * 3. Template inheritance (template reuse)
 * 4. High performance rendering with string pooling
 * 5. Performance profiling and metrics tracking
 */
export class NunjucksTemplateEngine {
  private templateCache: LRUCache<string, nunjucks.Template>;
  private nunjucksEngine: nunjucks.Environment;
  private readonly KEEP_RECENT_TURNS = TEMPLATE_ENGINE.KEEP_RECENT_TURNS;
  private readonly MAX_CONTEXT_TOKENS = TEMPLATE_ENGINE.MAX_CONTEXT_TOKENS;
  private validationSchemas = new Map<string, any>();
  private cacheMetrics: CacheMetrics;
  private stringPool: StringPool;
  private performanceProfiler: PerformanceProfiler;
  private schemaLoader: SchemaLoader;

  constructor() {
    // Initialize performance monitoring
    this.cacheMetrics = new CacheMetrics('template-cache');
    this.stringPool = new StringPool(TEMPLATE_ENGINE.STRING_POOL_MAX_SIZE);
    this.performanceProfiler = new PerformanceProfiler(
      TEMPLATE_ENGINE.MAX_PERFORMANCE_MEASUREMENTS,
      TEMPLATE_ENGINE.PERFORMANCE_PROFILING_ENABLED
    );

    // Initialize LRU cache with performance tracking
    this.templateCache = new LRUCache<string, nunjucks.Template>(
      TEMPLATE_ENGINE.MAX_CACHE_SIZE,
      TEMPLATE_ENGINE.MAX_MEMORY_BYTES,
      this.cacheMetrics
    );

    // Initialize schema loader for async schema loading
    const schemasDir = path.join(process.cwd(), 'src/templates/schemas');
    this.schemaLoader = new SchemaLoader({ schemasDir });

    // Start background schema loading (non-blocking)
    // Use setTimeout to prevent blocking initialization
    setTimeout(() => {
      this.schemaLoader.loadAllSchemas().catch(error => {
        logger.error({
          msg: 'Background schema loading failed',
          action: 'constructor',
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      });
    }, 0);

    // Configure Nunjucks environment
    this.nunjucksEngine = nunjucks.configure('src/templates', {
      autoescape: false,
      throwOnUndefined: false,
      watch: false, // Disable watching in production
    });

    this.loadValidationSchemas();
    this.registerFilters();

    logger.info({
      msg: 'Optimized NunjucksTemplateEngine initialized',
      action: 'constructor',
      templatePath: 'src/templates',
      maxCacheSize: TEMPLATE_ENGINE.MAX_CACHE_SIZE,
      maxMemoryBytes: TEMPLATE_ENGINE.MAX_MEMORY_BYTES,
      stringPoolMaxSize: TEMPLATE_ENGINE.STRING_POOL_MAX_SIZE,
      asyncSchemaLoading: 'enabled',
    });
  }

  /**
   * Load JSON Schema validation files
   */
  private loadValidationSchemas(): void {
    try {
      const schemasDir = path.join(process.cwd(), 'src/templates/schemas');
      const schemaFiles = fs.readdirSync(schemasDir);
      
      for (const file of schemaFiles) {
        if (file.endsWith('.json')) {
          const schemaPath = path.join(schemasDir, file);
          const schemaContent = fs.readFileSync(schemaPath, 'utf-8');
          const schema = JSON.parse(schemaContent);
          const schemaName = file.replace('.json', '');
          this.validationSchemas.set(schemaName, schema);
          
          logger.debug({
            msg: 'Validation schema loaded',
            action: 'loadValidationSchemas',
            schemaName,
            schemaPath,
          });
        }
      }
    } catch (error) {
      logger.error({
        msg: 'Failed to load validation schemas',
        action: 'loadValidationSchemas',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }

  /**
   * Register custom filters (business logic)
   */
  private registerFilters(): void {
    // Format number
    this.nunjucksEngine.addFilter('formatNumber', (value: number) => {
      return new Intl.NumberFormat().format(value);
    });

    // Conditional equal
    this.nunjucksEngine.addFilter('if_eq', (a: any, b: any) => a === b);

    // Join array
    this.nunjucksEngine.addFilter('join', (arr: any[], separator: string) => {
      return Array.isArray(arr) ? arr.join(separator) : '';
    });

    // Health bar formatting
    this.nunjucksEngine.addFilter('healthBar', (current: number, max: number) => {
      const percentage = Math.round((current / max) * 100);
      return `${current}/${max} (${percentage}%)`;
    });

    // Inventory list
    this.nunjucksEngine.addFilter('inventoryList', (inventory: string[]) => {
      return inventory && inventory.length > 0 ? inventory.join(', ') : '无';
    });

    // Format stats
    this.nunjucksEngine.addFilter('formatStats', (stats: Record<string, number>) => {
      return Object.entries(stats)
        .map(([k, v]) => `${k}:${v}`)
        .join(', ');
    });

    // Render NPCs
    this.nunjucksEngine.addFilter('renderNPCs', (npcs: Record<string, any>) => {
      if (!npcs || Object.keys(npcs).length === 0) {
        return '无NPC';
      }
      return Object.values(npcs)
        .map((npc: any) => {
          const dialogue = npc.dialogue ? ` (说: "${npc.dialogue}")` : '';
          return `• ${npc.name}: ${npc.description}${dialogue}`;
        })
        .join('\n');
    });

    // Render world state
    this.nunjucksEngine.addFilter('renderWorldState', (world: Record<string, any>) => {
      if (!world || Object.keys(world).length === 0) {
        return '无世界状态';
      }
      return Object.entries(world)
        .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join('\n');
    });

    // Format message
    this.nunjucksEngine.addFilter('formatMessage', (msg: GameMessage) => {
      const role = msg.role === 'user' ? '玩家' : msg.role === 'assistant' ? 'DM' : '系统';
      return `${role}: ${msg.content}`;
    });

    // Turn count
    this.nunjucksEngine.addFilter('turnCount', (count: number) => {
      return `第${count}回合`;
    });

    // Validation filters
    this.registerValidationFilters();

    logger.debug({
      msg: 'Nunjucks filters registered',
      action: 'registerFilters',
    });
  }

  /**
   * Register validation filters for JSON Schema validation
   */
  private registerValidationFilters(): void {
    // Type validation filter
    this.nunjucksEngine.addFilter('validateType', (value: any, expectedType: string) => {
      if (expectedType === 'string') return typeof value === 'string';
      if (expectedType === 'number') return typeof value === 'number';
      if (expectedType === 'boolean') return typeof value === 'boolean';
      if (expectedType === 'object') return typeof value === 'object' && value !== null && !Array.isArray(value);
      if (expectedType === 'array') return Array.isArray(value);
      return false;
    });

    // Required fields validation
    this.nunjucksEngine.addFilter('validateRequired', (obj: any, requiredFields: string[]) => {
      if (!obj || typeof obj !== 'object') return false;
      return requiredFields.every(field => obj.hasOwnProperty(field));
    });

    // Array length validation
    this.nunjucksEngine.addFilter('validateArrayLength', (arr: any[], min: number, max?: number) => {
      if (!Array.isArray(arr)) return false;
      if (arr.length < min) return false;
      if (max !== undefined && arr.length > max) return false;
      return true;
    });

    // Schema validation filter
    this.nunjucksEngine.addFilter('validateSchema', (data: any, schemaName: string) => {
      const schema = this.validationSchemas.get(schemaName);
      if (!schema) {
        logger.warn({
          msg: 'Schema not found for validation',
          action: 'validateSchema',
          schemaName,
        });
        return false;
      }

      // Basic validation - in a real implementation, you would use a JSON Schema validator
      try {
        return this.validateAgainstSchema(data, schema);
      } catch (error) {
        logger.error({
          msg: 'Schema validation failed',
          action: 'validateSchema',
          schemaName,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        return false;
      }
    });
  }

  /**
   * Basic JSON Schema validation implementation
   */
  private validateAgainstSchema(data: any, schema: any): boolean {
    // Check type
    if (schema.type && typeof data !== schema.type) {
      return false;
    }

    // Check required properties
    if (schema.required && Array.isArray(schema.required)) {
      for (const prop of schema.required) {
        if (!(prop in data)) {
          return false;
        }
      }
    }

    // Check properties
    if (schema.properties && typeof data === 'object') {
      for (const [prop, propSchema] of Object.entries(schema.properties as any)) {
        if (prop in data) {
          if (!this.validateAgainstSchema(data[prop], propSchema)) {
            return false;
          }
        }
      }
    }

    // Check array constraints
    if (schema.type === 'array') {
      if (!Array.isArray(data)) return false;
      if (schema.minItems && data.length < schema.minItems) return false;
      if (schema.maxItems && data.length > schema.maxItems) return false;
      if (schema.items) {
        for (const item of data) {
          if (!this.validateAgainstSchema(item, schema.items)) {
            return false;
          }
        }
      }
    }

    return true;
  }

  /**
   * Generate SHA-256 hash of template content for cache key
   */
  private generateContentHash(content: string): string {
    return crypto.createHash('sha256').update(content).digest('hex');
  }

  /**
   * Compile and cache template with LRU cache and performance monitoring
   */
  private compileTemplate(templateKey: string, templateContent: string): nunjucks.Template {
    const timer = this.performanceProfiler.startTimer('compile', templateKey);

    try {
      // Check cache first (with content hash for accuracy)
      const contentHash = this.generateContentHash(templateContent);
      const cacheKey = `${templateKey}:${contentHash}`;

      const cached = this.templateCache.get(cacheKey);
      if (cached) {
        timer.stop({ hit: true });
        return cached;
      }

      // Pre-compile template with performance tracking
      const compiled = nunjucks.compile(templateContent, this.nunjucksEngine);

      // Estimate size in bytes
      const sizeBytes = Buffer.byteLength(templateContent, 'utf-8');

      // Cache with LRU eviction and memory management
      this.templateCache.set(cacheKey, compiled, sizeBytes);

      logger.debug({
        msg: 'Template compiled and cached',
        action: 'templateCompiled',
        templateKey,
        cacheKey,
        sizeBytes,
        cacheSize: this.templateCache.size,
        hitRate: this.cacheMetrics.getHitRate(),
      });

      timer.stop({ hit: false, compiled: true });

      return compiled;
    } catch (error) {
      timer.stop({ error: true });
      throw error;
    }
  }

  /**
   * Get user input template content
   */
  private getUserInputTemplate(): string {
    return `
{% if currentInput %}
玩家输入: {{ currentInput }}

请根据玩家输入，返回结构化的游戏响应。
{% else %}
请开始游戏，描述当前场景并给出选择。
{% endif %}
    `.trim();
  }

  /**
   * Compose full prompt using template files with string pooling
   */
  composePrompt(context: GameContext): string {
    const { template, session, currentInput, compressedHistory } = context;
    const { layers } = template;
    const timer = this.performanceProfiler.startTimer('render', 'composePrompt');

    try {
      // Use string pool for common fragments
      const separator = this.stringPool.intern('\n' + '='.repeat(80) + '\n');
      const gameStateHeader = this.stringPool.intern('# 当前游戏状态\n回合数：');
      const newLine = this.stringPool.intern('\n\n');

      // System prompt - use base template with game-specific template
      const baseTemplatePath = `base/base.njk`;
      const systemPrompt = this.nunjucksEngine.render(baseTemplatePath, {
        base: layers.base,
        genre: layers.genre,
        world: layers.world,
        instance: layers.instance,
      });

      // History context - use shared partial template
      const historyContext = this.nunjucksEngine.render('shared/history-messages.njk', {
        recentMessages: compressedHistory.slice(-this.KEEP_RECENT_TURNS),
      });

      // User input
      const userInputTemplate = this.getUserInputTemplate();
      const userInputCompiled = this.compileTemplate('userInput', userInputTemplate);
      const userInput = userInputCompiled.render({ currentInput });

      // Game state - combine shared partials
      const playerStatus = this.nunjucksEngine.render('shared/player-status.njk', {
        player: session.state.player,
      });

      const npcStatus = this.nunjucksEngine.render('shared/npc-status.njk', {
        npcs: session.state.npcs,
      });

      const worldStatus = this.nunjucksEngine.render('shared/world-status.njk', {
        world: session.state.world,
      });

      // Add characters and locations if available
      let charactersInfo = '';
      let locationsInfo = '';

      if (layers.world && layers.world.characters) {
        charactersInfo = this.nunjucksEngine.render('shared/characters.njk', {
          world: layers.world,
          npcs: session.state.npcs,
        });
      }

      if (layers.world && (layers.world.locations || layers.world.locationDetails)) {
        locationsInfo = this.nunjucksEngine.render('shared/locations.njk', {
          world: layers.world,
          currentLocation: session.state.currentLocation,
        });
      }

      const gameState = `${gameStateHeader}${session.state.turnCount}${newLine}${playerStatus}${newLine}${npcStatus}${newLine}${worldStatus}${newLine}${charactersInfo}${newLine}${locationsInfo}`.trim();

      // Assemble final prompt with interned strings
      return [
        systemPrompt,
        separator,
        gameState,
        separator,
        historyContext,
        separator,
        userInput,
      ].join('\n');
    } catch (error) {
      logger.error({
        msg: 'Failed to compose prompt',
        action: 'composePrompt',
        error: error instanceof Error ? error.message : 'Unknown error',
        templateId: template.id,
      });

      throw new Error(`模板渲染失败: ${error instanceof Error ? error.message : '未知错误'}`);
    } finally {
      timer.stop({ operation: 'composePrompt' });
    }
  }

  /**
   * Validate AI response
   */
  validateResponse(
    response: string,
    schema: z.ZodType<GameResponse>
  ): GameResponse {
    try {
      // Clean AI response
      let cleaned = response.trim();

      // Remove markdown code block markers
      cleaned = cleaned.replace(/^```json\s*/g, '');
      cleaned = cleaned.replace(/^```\s*/g, '');
      cleaned = cleaned.replace(/\s*```$/g, '');

      // Try to extract JSON
      let jsonStr = cleaned;
      const firstBrace = cleaned.indexOf('{');
      const lastBrace = cleaned.lastIndexOf('}');

      if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
        jsonStr = cleaned.substring(firstBrace, lastBrace + 1);
      }

      logger.debug({
        msg: 'AI response before parsing',
        action: 'validateResponse',
        rawResponse: response,
        cleanedJson: jsonStr,
      });

      const parsed = JSON.parse(jsonStr);
      return schema.parse(parsed);
    } catch (error) {
      logger.error({
        msg: 'AI response validation failed',
        action: 'validateResponse',
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
        originalResponse: response,
      });

      throw new ResponseValidationError(
        `AI返回格式无效: ${error instanceof Error ? error.message : '未知错误'}`
      );
    }
  }

  /**
   * Estimate token count
   */
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * Get validation schema
   */
  getValidationSchema(schemaName: string): any {
    return this.validationSchemas.get(schemaName);
  }

  /**
   * Validate data against schema
   * Uses async schema loader with fallback to synchronous loading
   */
  async validateData(data: any, schemaName: string): Promise<{ valid: boolean; errors?: string[] }> {
    // Try to get schema from loader first
    let schema = this.schemaLoader.getSchema(schemaName);

    // If not loaded yet, use fallback
    if (!schema) {
      schema = this.validationSchemas.get(schemaName);
    }

    if (!schema) {
      return {
        valid: false,
        errors: [`Schema '${schemaName}' not found`]
      };
    }

    try {
      const isValid = this.validateAgainstSchema(data, schema);
      return {
        valid: isValid,
        errors: isValid ? [] : ['Validation failed']
      };
    } catch (error) {
      return {
        valid: false,
        errors: [error instanceof Error ? error.message : 'Unknown validation error']
      };
    }
  }

  /**
   * Get cache performance statistics
   */
  getCacheStats(): Record<string, any> {
    return {
      cache: {
        size: this.templateCache.size,
        maxSize: TEMPLATE_ENGINE.MAX_CACHE_SIZE,
        memoryBytes: this.templateCache.memoryBytes,
        maxMemoryBytes: TEMPLATE_ENGINE.MAX_MEMORY_BYTES,
      },
      metrics: this.cacheMetrics.toJSON(),
      stringPool: this.stringPool.getStats(),
      performance: this.performanceProfiler.toJSON(),
      schemaLoader: {
        status: this.getSchemaLoaderStatus(),
        schemaCount: this.schemaLoader.getSchemaCount(),
      },
    };
  }

  /**
   * Clear the template cache
   */
  clearCache(): void {
    this.templateCache.clear();
    this.cacheMetrics.reset();
    logger.info({
      msg: 'Template cache cleared',
      action: 'clearCache',
    });
  }

  /**
   * Invalidate cache for a specific template key
   * Useful when template files are modified
   * @param templateKey The template key to invalidate
   */
  invalidateTemplateCache(templateKey: string): void {
    // Note: Since we use content hash in cache keys,
    // we can't easily remove by template key alone
    // This is a limitation of the current implementation
    // In production, you might want to use file watching
    // or explicit cache versioning

    logger.warn({
      msg: 'Template cache invalidation requested for specific key',
      action: 'invalidateTemplateCache',
      templateKey,
      note: 'Content-hash based cache requires full clear',
    });

    // For now, clear entire cache
    // In production, implement file watching or versioning
    this.clearCache();
  }

  /**
   * Get cache entries for debugging
   * Returns a sample of cache keys (not values to avoid memory bloat)
   */
  getCacheDebugInfo(): { totalEntries: number; sampleKeys: string[]; memoryBytes: number } {
    const sampleKeys: string[] = [];
    let count = 0;

    // Sample first 10 keys for debugging
    for (const key of this.templateCache.keys()) {
      if (count < 10) {
        sampleKeys.push(key);
        count++;
      }
    }

    return {
      totalEntries: this.templateCache.size,
      sampleKeys,
      memoryBytes: this.templateCache.memoryBytes,
    };
  }

  /**
   * Get string pool statistics
   */
  getStringPoolStats(): Record<string, any> {
    return this.stringPool.getStats();
  }

  /**
   * Check if performance profiling is enabled
   */
  isPerformanceProfilingEnabled(): boolean {
    return this.performanceProfiler.isEnabled();
  }

  /**
   * Get schema loader status
   */
  getSchemaLoaderStatus(): { isLoading: boolean; schemaCount: number } {
    return this.schemaLoader.getStatus();
  }

  /**
   * Ensure schemas are loaded (with fallback handling)
   * Waits for async loading to complete if needed
   */
  async ensureSchemasLoaded(timeoutMs: number = 10000): Promise<boolean> {
    const status = this.schemaLoader.getStatus();

    // If already loaded, return true
    if (!status.isLoading && status.schemaCount > 0) {
      return true;
    }

    // If loading, wait for completion
    if (status.isLoading) {
      try {
        await Promise.race([
          this.schemaLoader.loadAllSchemas(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Schema loading timeout')), timeoutMs)
          ),
        ]);
        return true;
      } catch (error) {
        logger.warn({
          msg: 'Schema loading failed or timed out',
          action: 'ensureSchemasLoaded',
          error: error instanceof Error ? error.message : 'Unknown error',
          fallback: 'Using synchronous schema loading',
        });

        // Fallback to synchronous loading
        this.loadValidationSchemas();
        return this.schemaLoader.getSchemaCount() > 0;
      }
    }

    // If not loaded yet, try synchronous fallback
    logger.info({
      msg: 'Schemas not yet loaded, using synchronous fallback',
      action: 'ensureSchemasLoaded',
    });
    this.loadValidationSchemas();
    return this.schemaLoader.getSchemaCount() > 0;
  }
}

/**
 * Custom error class
 */
export class ResponseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResponseValidationError';
  }
}
