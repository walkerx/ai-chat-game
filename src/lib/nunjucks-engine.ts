import nunjucks from 'nunjucks';
import { logger } from './logger';
import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { z } from 'zod';
import { TEMPLATE_ENGINE } from './constants';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Nunjucks-based Template Engine (Next.js compatible)
 * Key features:
 * 1. Pre-compilation caching (avoids repeated compilation)
 * 2. Custom Filters (business logic)
 * 3. Template inheritance (template reuse)
 * 4. High performance rendering
 */
export class NunjucksTemplateEngine {
  private compiledTemplates = new Map<string, nunjucks.Template>();
  private nunjucksEngine: nunjucks.Environment;
  private readonly MAX_CACHE_SIZE = TEMPLATE_ENGINE.MAX_CACHE_SIZE;
  private readonly KEEP_RECENT_TURNS = TEMPLATE_ENGINE.KEEP_RECENT_TURNS;
  private readonly MAX_CONTEXT_TOKENS = TEMPLATE_ENGINE.MAX_CONTEXT_TOKENS;
  private validationSchemas = new Map<string, any>();

  constructor() {
    // Configure Nunjucks environment to use src/templates directory
    this.nunjucksEngine = nunjucks.configure('src/templates', {
      autoescape: false,
      throwOnUndefined: false,
      watch: false, // Disable watching in production
    });

    this.loadValidationSchemas();
    this.registerFilters();
    logger.info({
      msg: 'NunjucksTemplateEngine initialized',
      action: 'constructor',
      templatePath: 'src/templates',
      cacheSize: this.compiledTemplates.size,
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
   * Compile and cache template
   */
  private compileTemplate(templateKey: string, templateContent: string): nunjucks.Template {
    // Check cache
    if (this.compiledTemplates.has(templateKey)) {
      return this.compiledTemplates.get(templateKey)!;
    }

    // Cache full - clean oldest (LRU simulation)
    if (this.compiledTemplates.size >= this.MAX_CACHE_SIZE) {
      const firstKey = this.compiledTemplates.keys().next().value;
      if (firstKey !== undefined) {
        this.compiledTemplates.delete(firstKey);
        logger.debug({
          msg: 'Template cache cleaned',
          action: 'cacheEviction',
          removed: firstKey,
        });
      }
    }

    // Pre-compile template
    const compiled = nunjucks.compile(templateContent, this.nunjucksEngine);

    // Cache
    this.compiledTemplates.set(templateKey, compiled);
    logger.debug({
      msg: 'Template compiled and cached',
      action: 'templateCompiled',
      templateKey,
      cacheSize: this.compiledTemplates.size,
    });

    return compiled;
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
   * Compose full prompt using template files
   */
  composePrompt(context: GameContext): string {
    const { template, session, currentInput, compressedHistory } = context;
    const { layers } = template;

    try {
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

      const gameState = `
# 当前游戏状态
回合数：${session.state.turnCount}

${playerStatus}

${npcStatus}

${worldStatus}

${charactersInfo}

${locationsInfo}
      `.trim();

      // Assemble final prompt
      return [
        systemPrompt,
        '\n' + '='.repeat(80) + '\n',
        gameState,
        '\n' + '='.repeat(80) + '\n',
        historyContext,
        '\n' + '='.repeat(80) + '\n',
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
   * Get cache stats
   */
  getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.compiledTemplates.size,
      maxSize: this.MAX_CACHE_SIZE,
    };
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.compiledTemplates.clear();
    logger.info({
      msg: 'Template cache cleared',
      action: 'clearCache',
    });
  }

  /**
   * Get validation schema
   */
  getValidationSchema(schemaName: string): any {
    return this.validationSchemas.get(schemaName);
  }

  /**
   * Validate data against schema
   */
  validateData(data: any, schemaName: string): { valid: boolean; errors?: string[] } {
    const schema = this.validationSchemas.get(schemaName);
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
