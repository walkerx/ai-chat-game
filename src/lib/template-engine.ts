import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { logger } from './logger';
import { HandlebarsTemplateEngine } from './handlebars-engine';
import { z } from 'zod';

/**
 * 提示词模板引擎 - 核心组件
 * 负责组装提示词、压缩上下文、调用AI
 *
 * 优化版本：使用 Handlebars 模板引擎 (借鉴 SillyTavern)
 */
export class PromptTemplateEngine {
  private readonly MAX_CONTEXT_TOKENS = 12000; // GPT-4 上下文窗口
  private readonly KEEP_RECENT_TURNS = 10; // 保留最近N回合完整历史
  private readonly handlebarsEngine: HandlebarsTemplateEngine;

  constructor() {
    // 使用 Handlebars 引擎替代字符串拼接
    this.handlebarsEngine = new HandlebarsTemplateEngine();
    logger.info({
      msg: 'PromptTemplateEngine initialized with Handlebars',
      action: 'constructor',
      engine: 'handlebars',
    });
  }

  /**
   * 组装完整的提示词 (使用 Handlebars)
   */
  composePrompt(context: GameContext): string {
    // 委托给 Handlebars 引擎处理
    return this.handlebarsEngine.composePrompt(context);
  }

  /**
   * 验证AI返回的响应 (使用 Handlebars 引擎)
   */
  validateResponse(
    response: string,
    schema: z.ZodType<GameResponse>
  ): GameResponse {
    return this.handlebarsEngine.validateResponse(response, schema);
  }

  /**
   * 估算token数量 (粗略估算)
   */
  estimateTokens(text: string): number {
    return this.handlebarsEngine.estimateTokens(text);
  }

  /**
   * 获取 Handlebars 引擎缓存统计
   */
  getCacheStats(): { size: number; maxSize: number } {
    return this.handlebarsEngine.getCacheStats();
  }

  /**
   * 清空缓存
   */
  clearCache(): void {
    this.handlebarsEngine.clearCache();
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
