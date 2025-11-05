import nunjucks from 'nunjucks';
import { logger } from './logger';
import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { z } from 'zod';
import { TEMPLATE_ENGINE } from './constants';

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

  constructor() {
    // Configure Nunjucks environment
    this.nunjucksEngine = nunjucks.configure({
      autoescape: false,
      throwOnUndefined: false,
    });

    this.registerFilters();
    this.registerTemplates();
    logger.info({
      msg: 'NunjucksTemplateEngine initialized',
      action: 'constructor',
      cacheSize: this.compiledTemplates.size,
    });
  }

  /**
   * Register custom filters (similar to Handlebars helpers)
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

    logger.debug({
      msg: 'Nunjucks filters registered',
      action: 'registerFilters',
    });
  }

  /**
   * Register inline templates (similar to partials)
   */
  private registerTemplates(): void {
    // Player status template
    const playerStatus = `
# 玩家状态
名称：{{ player.name }}
位置：{{ player.location }}
生命值：{{ player.health | healthBar(player.maxHealth) }}
背包：{{ player.inventory | inventoryList }}
属性：{{ player.stats | formatStats }}
    `.trim();

    // NPC status template
    const npcStatus = `
# NPC状态
{% for npc_id, npc in npcs %}
- {{ npc.name }}: {{ npc.description }}{% if npc.dialogue %}「{{ npc.dialogue }}」{% endif %}
{% endfor %}
    `.trim();

    // World status template
    const worldStatus = `
# 世界状态
{{ world | renderWorldState }}
    `.trim();

    // History messages template
    const historyMessages = `
# 最近的对话 ({{ recentMessages.length }} 回合)
{% for msg in recentMessages %}
**{{ msg.role }}**: {{ msg.content }}
{% endfor %}
    `.trim();

    // Game state template
    const gameState = `
# 当前游戏状态
回合数：{{ session.state.turnCount | turnCount }}

{{ self.playerStatus(session.state.player) }}
{{ self.npcStatus(session.state.npcs) }}
{{ self.worldStatus(session.state.world) }}
    `.trim();

    // Pre-compile and cache templates
    this.compileTemplate('playerStatus', playerStatus);
    this.compileTemplate('npcStatus', npcStatus);
    this.compileTemplate('worldStatus', worldStatus);
    this.compileTemplate('historyMessages', historyMessages);
    this.compileTemplate('gameState', gameState);

    logger.debug({
      msg: 'Nunjucks templates registered',
      action: 'registerTemplates',
    });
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
   * Build system prompt template
   */
  private getSystemPromptTemplate(): string {
    return `
# 游戏主设定 (Game Master Persona)
你是{{ genre.name }}游戏主持人。
世界设定：{{ world.name }}
世界描述：{{ world.description }}
氛围风格：{{ world.atmosphere }}

# 基础规则
{% for rule in base.rules %}
• {{ rule }}
{% endfor %}

# 游戏类型机制
游戏循环：{{ genre.gameLoop }}
胜利条件：{{ genre.victoryConditions | join(" / ") }}
失败条件：{{ genre.failureConditions | join(" / ") }}
{% for mechanic in genre.specialMechanics %}
• {{ mechanic }}
{% endfor %}

# 世界设定细节
可用地点：{{ world.locations | join(", ") }}
世界主题：{{ world.themes | join(", ") }}

# 玩家信息
玩家名称：{{ instance.playerName }}
初始位置：{{ instance.startingLocation }}
叙事风格：{{ instance.narrativeStyle }}

# 角色一致性规则
1. 始终保持角色一致性，不要偏离游戏设定
2. 遵守游戏规则，不要允许超出规则的操作
3. 描述要有趣且引人入胜，符合{{ world.atmosphere }}氛围
4. 保持合理的难度平衡
5. 使用{{ instance.narrativeStyle }}的叙事风格

# 响应格式要求
你必须返回严格的JSON格式，包含以下字段：
{
  "description": "场景描述，150-300字",
  "choices": [{"text": "选择文本", "consequence": "选择后果"}],
  "scene": "当前场景名称",
  "status": "active | completed | failed",
  "message": "可选的提示信息"
}

记住：不要在JSON之外添加任何文本！
    `.trim();
  }

  /**
   * Build user input template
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
   * Compose full prompt
   */
  composePrompt(context: GameContext): string {
    const { template, session, currentInput, compressedHistory } = context;
    const { layers } = template;

    // System prompt
    const systemPromptKey = `system_${template.id}_v${template.version}`;
    const systemTemplate = this.getSystemPromptTemplate();
    const systemCompiled = this.compileTemplate(systemPromptKey, systemTemplate);

    const systemPrompt = systemCompiled.render({
      base: layers.base,
      genre: layers.genre,
      world: layers.world,
      instance: layers.instance,
    });

    // History context
    const historyTemplate = this.compiledTemplates.get('historyMessages')!;
    const historyContext = historyTemplate.render({
      recentMessages: compressedHistory.slice(-this.KEEP_RECENT_TURNS),
    });

    // User input
    const userInputTemplate = this.getUserInputTemplate();
    const userInputCompiled = this.compileTemplate('userInput', userInputTemplate);
    const userInput = userInputCompiled.render({ currentInput });

    // Assemble final prompt
    return [
      systemPrompt,
      '\n' + '='.repeat(80) + '\n',
      '{{ self.gameState(session) }}',
      '\n' + '='.repeat(80) + '\n',
      historyContext,
      '\n' + '='.repeat(80) + '\n',
      userInput,
    ].join('\n');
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
