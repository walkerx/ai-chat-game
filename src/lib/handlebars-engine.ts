import Handlebars from 'handlebars';
import { logger } from './logger';
import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { z } from 'zod';

/**
 * Handlebars-based Template Engine (借鉴 SillyTavern 模式)
 * 关键特性：
 * 1. 预编译缓存 (避免重复编译)
 * 2. 自定义Helpers (业务逻辑)
 * 3. Partials支持 (模板复用)
 * 4. 高性能渲染
 */
export class HandlebarsTemplateEngine {
  private compiledTemplates = new Map<string, HandlebarsTemplateDelegate>();
  private readonly MAX_CACHE_SIZE = 1000;
  private readonly KEEP_RECENT_TURNS = 10;
  private readonly MAX_CONTEXT_TOKENS = 12000;

  constructor() {
    this.registerHelpers();
    this.registerPartials();
    logger.info({
      msg: 'HandlebarsTemplateEngine initialized',
      action: 'constructor',
      cacheSize: this.compiledTemplates.size,
    });
  }

  /**
   * 注册自定义helpers (借鉴SillyTavern的经验)
   */
  private registerHelpers(): void {
    // 格式化数字
    Handlebars.registerHelper('formatNumber', (value: number) => {
      return new Intl.NumberFormat().format(value);
    });

    // 条件等于
    Handlebars.registerHelper('if_eq', (a: any, b: any, options: any) => {
      return a === b ? options.fn(this) : options.inverse(this);
    });

    // 列表连接
    Handlebars.registerHelper('join', (arr: any[], separator: string) => {
      return Array.isArray(arr) ? arr.join(separator) : '';
    });

    // 玩家状态格式化 - 游戏专用Helper
    Handlebars.registerHelper('healthBar', (current: number, max: number) => {
      const percentage = Math.round((current / max) * 100);
      return `${current}/${max} (${percentage}%)`;
    });

    // 物品列表显示
    Handlebars.registerHelper('inventoryList', (inventory: string[]) => {
      return inventory.length > 0 ? inventory.join(', ') : '无';
    });

    // 属性格式化
    Handlebars.registerHelper('formatStats', (stats: Record<string, number>) => {
      return Object.entries(stats)
        .map(([k, v]) => `${k}:${v}`)
        .join(', ');
    });

    // 条件渲染NPC信息
    Handlebars.registerHelper('renderNPCs', (npcs: Record<string, any>) => {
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

    // 格式化世界状态
    Handlebars.registerHelper('renderWorldState', (world: Record<string, any>) => {
      if (!world || Object.keys(world).length === 0) {
        return '无世界状态';
      }
      return Object.entries(world)
        .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
        .join('\n');
    });

    // 消息格式化
    Handlebars.registerHelper('formatMessage', (msg: GameMessage) => {
      const role = msg.role === 'user' ? '玩家' : msg.role === 'assistant' ? 'DM' : '系统';
      return `${role}: ${msg.content}`;
    });

    // 回合数格式化
    Handlebars.registerHelper('turnCount', (count: number) => {
      return `第${count}回合`;
    });

    logger.debug({
      msg: 'Handlebars helpers registered',
      action: 'registerHelpers',
    });
  }

  /**
   * 注册partials (模板片段复用)
   */
  private registerPartials(): void {
    // 玩家状态partial
    Handlebars.registerPartial('playerStatus', `
# 玩家状态
名称：{{player.name}}
位置：{{player.location}}
生命值：{{healthBar player.health player.maxHealth}}
背包：{{inventoryList player.inventory}}
属性：{{formatStats player.stats}}
    `.trim());

    // NPC状态partial
    Handlebars.registerPartial('npcStatus', `
# NPC状态
{{#each npcs}}
- {{this.name}}: {{this.description}}
  {{#if this.dialogue}}「{{this.dialogue}}」{{/if}}
{{/each}}
    `.trim());

    // 世界状态partial
    Handlebars.registerPartial('worldStatus', `
# 世界状态
{{renderWorldState world}}
    `.trim());

    // 历史消息partial
    Handlebars.registerPartial('historyMessages', `
# 最近的对话 ({{recentMessages.length}} 回合)
{{#each recentMessages}}
**{{this.role}}**: {{this.content}}
{{/each}}
    `.trim());

    // 游戏状态partial
    Handlebars.registerPartial('gameState', `
# 当前游戏状态
回合数：{{turnCount session.state.turnCount}}

{{> playerStatus session.state.player}}
{{> npcStatus session.state.npcs}}
{{> worldStatus session.state.world}}
    `.trim());

    logger.debug({
      msg: 'Handlebars partials registered',
      action: 'registerPartials',
    });
  }

  /**
   * 编译并缓存模板 (关键优化!)
   */
  private compileTemplate(templateKey: string, templateContent: string): HandlebarsTemplateDelegate {
    // 检查缓存
    if (this.compiledTemplates.has(templateKey)) {
      return this.compiledTemplates.get(templateKey)!;
    }

    // 缓存满时，清理最旧的 (LRU模拟)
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

    // 预编译模板
    const compiled = Handlebars.compile(templateContent, {
      noEscape: true, // 我们控制所有输出，不需要escape
      strict: true,   // 严格模式，变量未定义会报错
    });

    // 缓存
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
   * 构建系统提示模板
   */
  private getSystemPromptTemplate(): string {
    return `
# 游戏主设定 (Game Master Persona)
你是{{genre.name}}游戏主持人。
世界设定：{{world.name}}
世界描述：{{world.description}}
氛围风格：{{world.atmosphere}}

# 基础规则
{{#each base.rules}}
• {{this}}
{{/each}}

# 游戏类型机制
游戏循环：{{genre.gameLoop}}
胜利条件：{{join genre.victoryConditions " / "}}
失败条件：{{join genre.failureConditions " / "}}
{{#each genre.specialMechanics}}
• {{this}}
{{/each}}

# 世界设定细节
可用地点：{{join world.locations ", "}}
世界主题：{{join world.themes ", "}}

# 玩家信息
玩家名称：{{instance.playerName}}
初始位置：{{instance.startingLocation}}
叙事风格：{{instance.narrativeStyle}}

# 角色一致性规则
1. 始终保持角色一致性，不要偏离游戏设定
2. 遵守游戏规则，不要允许超出规则的操作
3. 描述要有趣且引人入胜，符合{{world.atmosphere}}氛围
4. 保持合理的难度平衡
5. 使用{{instance.narrativeStyle}}的叙事风格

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
   * 构建用户输入模板
   */
  private getUserInputTemplate(): string {
    return `
{{#if currentInput}}
玩家输入: {{currentInput}}

请根据玩家输入，返回结构化的游戏响应。
{{else}}
请开始游戏，描述当前场景并给出选择。
{{/if}}
    `.trim();
  }

  /**
   * 组装完整的提示词 (借鉴SillyTavern的prompt构建模式)
   */
  composePrompt(context: GameContext): string {
    const { template, session, currentInput, compressedHistory } = context;
    const { layers } = template;

    // 系统提示 (使用缓存!)
    const systemPromptKey = `system_${template.id}_v${template.version}`;
    const systemTemplate = this.getSystemPromptTemplate();
    const systemCompiled = this.compileTemplate(systemPromptKey, systemTemplate);

    const systemPrompt = systemCompiled({
      base: layers.base,
      genre: layers.genre,
      world: layers.world,
      instance: layers.instance,
    });

    // 历史上下文
    const historyTemplate = `{{> historyMessages}}`;
    const historyCompiled = this.compileTemplate('history', historyTemplate);
    const historyContext = historyCompiled({
      recentMessages: compressedHistory.slice(-this.KEEP_RECENT_TURNS),
    });

    // 用户输入
    const userInputTemplate = this.getUserInputTemplate();
    const userInputCompiled = this.compileTemplate('userInput', userInputTemplate);
    const userInput = userInputCompiled({ currentInput });

    // 组装最终提示
    return [
      systemPrompt,
      '\n' + '='.repeat(80) + '\n',
      `{{> gameState}}`,
      '\n' + '='.repeat(80) + '\n',
      historyContext,
      '\n' + '='.repeat(80) + '\n',
      userInput,
    ].join('\n');
  }

  /**
   * 验证AI返回的响应
   */
  validateResponse(
    response: string,
    schema: z.ZodType<GameResponse>
  ): GameResponse {
    try {
      // 清理AI返回的内容
      let cleaned = response.trim();

      // 移除markdown代码块标记
      cleaned = cleaned.replace(/^```json\s*/g, '');
      cleaned = cleaned.replace(/^```\s*/g, '');
      cleaned = cleaned.replace(/\s*```$/g, '');

      // 尝试提取JSON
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

      // 如果解析失败，创建一个fallback响应
      throw new ResponseValidationError(
        `AI返回格式无效: ${error instanceof Error ? error.message : '未知错误'}`
      );
    }
  }

  /**
   * 估算token数量 (粗略估算)
   */
  estimateTokens(text: string): number {
    return Math.ceil(text.length / 4);
  }

  /**
   * 获取缓存统计
   */
  getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.compiledTemplates.size,
      maxSize: this.MAX_CACHE_SIZE,
    };
  }

  /**
   * 清空缓存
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
 * 自定义错误类
 */
export class ResponseValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResponseValidationError';
  }
}
