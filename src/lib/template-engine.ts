import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { logger } from './logger';
import { z } from 'zod';

/**
 * 提示词模板引擎 - 核心组件
 * 负责组装提示词、压缩上下文、调用AI
 */
export class PromptTemplateEngine {
  private readonly MAX_CONTEXT_TOKENS = 12000; // GPT-4 上下文窗口
  private readonly KEEP_RECENT_TURNS = 10; // 保留最近N回合完整历史

  /**
   * 组装完整的提示词
   */
  composePrompt(context: GameContext): string {
    const { template, session, currentInput, compressedHistory } = context;
    const { layers } = template;

    // 1. 系统提示词 - 角色定义和规则
    const systemPrompt = this.buildSystemPrompt(layers, session);

    // 2. 压缩后的历史对话
    const historyContext = this.buildHistoryContext(compressedHistory);

    // 3. 当前状态
    const stateContext = this.buildStateContext(session);

    // 4. 用户输入
    const userPrompt = currentInput
      ? `\n玩家输入: ${currentInput}\n\n请根据玩家输入，返回结构化的游戏响应。`
      : `\n请开始游戏，描述当前场景并给出选择。`;

    return [
      systemPrompt,
      '\n' + '='.repeat(80) + '\n',
      stateContext,
      '\n' + '='.repeat(80) + '\n',
      historyContext,
      '\n' + '='.repeat(80) + '\n',
      userPrompt
    ].join('\n');
  }

  /**
   * 构建系统提示词
   */
  private buildSystemPrompt(layers: PromptTemplate['layers'], session: GameContext['session']): string {
    const { base, genre, world, instance } = layers;

    return [
      `# 游戏主设定 (Game Master Persona)`,
      `你是游戏主持人(DM)，负责引导一场${genre.name}游戏。`,
      `世界设定：${world.name}`,
      `世界描述：${world.description}`,
      `氛围风格：${world.atmosphere}`,
      ``,
      `# 基础规则 (Base Rules)`,
      ...base.rules.map(rule => `• ${rule}`),
      ``,
      `# 游戏类型机制 (${genre.name})`,
      `游戏循环：${genre.gameLoop}`,
      `胜利条件：${genre.victoryConditions.join(' / ')}`,
      `失败条件：${genre.failureConditions.join(' / ')}`,
      ...genre.specialMechanics.map(mechanic => `• ${mechanic}`),
      ``,
      `# 世界设定细节`,
      `可用地点：${world.locations.join(', ')}`,
      `世界主题：${world.themes.join(', ')}`,
      ``,
      `# 玩家信息`,
      `玩家名称：${instance.playerName}`,
      `初始位置：${instance.startingLocation}`,
      `叙事风格：${instance.narrativeStyle}`,
      ``,
      `# 角色一致性规则`,
      `1. 始终保持角色一致性，不要偏离游戏设定`,
      `2. 遵守游戏规则，不要允许超出规则的操作`,
      `3. 描述要有趣且引人入胜，符合${world.atmosphere}氛围`,
      `4. 保持合理的难度平衡`,
      `5. 使用${instance.narrativeStyle}的叙事风格`,
      ``,
      `# 响应格式要求`,
      `你必须返回严格的JSON格式，包含以下字段：`,
      `{`,
      `  "description": "场景描述，150-300字"`,
      `  "choices": [{"text": "选择文本", "consequence": "选择后果"}]`,
      `  "scene": "当前场景名称"`,
      `  "status": "active | completed | failed"`,
      `  "message": "可选的提示信息"`,
      `}`,
      ``,
      `记住：不要在JSON之外添加任何文本！`,
    ].join('\n');
  }

  /**
   * 构建状态上下文
   */
  private buildStateContext(session: GameContext['session']): string {
    const { player, npcs, turnCount, world } = session.state;

    return [
      `# 当前游戏状态`,
      `回合数：${turnCount}`,
      ``,
      `# 玩家状态`,
      `名称：${player.name}`,
      `位置：${player.location}`,
      `生命值：${player.health}/${player.maxHealth}`,
      `背包：${player.inventory.join(', ') || '无'}`,
      `属性：${Object.entries(player.stats).map(([k, v]) => `${k}:${v}`).join(', ')}`,
      ``,
      `# NPC状态`,
      ...Object.values(npcs).map(npc =>
        `• ${npc.name}: ${npc.description}${npc.dialogue ? ` (说: "${npc.dialogue}")` : ''}`
      ),
      ``,
      `# 世界状态`,
      ...Object.entries(world).map(([k, v]) => `${k}: ${JSON.stringify(v)}`),
    ].join('\n');
  }

  /**
   * 构建历史上下文 - 智能压缩
   */
  private buildHistoryContext(history: GameMessage[]): string {
    if (history.length === 0) {
      return '# 游戏尚未开始';
    }

    const recent = history.slice(-this.KEEP_RECENT_TURNS);
    const older = history.slice(0, -this.KEEP_RECENT_TURNS);

    const context = [
      `# 最近的对话 (${recent.length} 回合)`,
      ...recent.map(msg => this.formatMessage(msg)),
    ];

    if (older.length > 0) {
      const summary = this.summarizeHistory(older);
      context.unshift(
        `# 历史摘要 (前${older.length}回合)`,
        summary,
        '\n' + '-'.repeat(80) + '\n'
      );
    }

    return context.join('\n');
  }

  /**
   * 格式化单条消息
   */
  private formatMessage(msg: GameMessage): string {
    const role = msg.role === 'user' ? '玩家' : msg.role === 'assistant' ? 'DM' : '系统';
    return `${role}: ${msg.content}`;
  }

  /**
   * 历史摘要 - 压缩长历史
   */
  private summarizeHistory(messages: GameMessage[]): string {
    // TODO: 实现更智能的摘要算法
    // 当前：简单截取关键信息
    const keyEvents = messages
      .filter(msg => msg.role !== 'system')
      .slice(-5)
      .map(msg => this.formatMessage(msg))
      .join('\n');

    return keyEvents || '无重要历史事件';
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
