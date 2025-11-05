import { GameContext, GameResponse, PromptTemplate, GameMessage } from './types';
import { logger } from './logger';
import { NunjucksTemplateEngine } from './handlebars-engine';
import { z } from 'zod';
import { TEMPLATE_ENGINE } from './constants';

/**
 * 提示词模板引擎 - 核心组件
 * 负责组装提示词、压缩上下文、调用AI
 *
 * 优化版本：使用 Nunjucks 模板引擎 (Next.js 兼容)
 */
export class PromptTemplateEngine {
  private readonly MAX_CONTEXT_TOKENS = TEMPLATE_ENGINE.MAX_CONTEXT_TOKENS;
  private readonly KEEP_RECENT_TURNS = TEMPLATE_ENGINE.KEEP_RECENT_TURNS;
  private readonly nunjucksEngine: NunjucksTemplateEngine;

  constructor() {
    this.nunjucksEngine = new NunjucksTemplateEngine();
    logger.info({
      msg: 'PromptTemplateEngine initialized with Nunjucks',
      action: 'constructor',
      engine: 'nunjucks',
    });
  }

  /**
   * 组装完整的提示词 (使用 Nunjucks)
   */
  composePrompt(context: GameContext): string {
    return this.nunjucksEngine.composePrompt(context);
  }

  /**
   * 验证AI返回的响应 (使用 Nunjucks 引擎)
   */
  validateResponse(
    response: string,
    schema: z.ZodType<GameResponse>
  ): GameResponse {
    return this.nunjucksEngine.validateResponse(response, schema);
  }

  /**
   * 估算token数量 (粗略估算)
   */
  estimateTokens(text: string): number {
    return this.nunjucksEngine.estimateTokens(text);
  }

  /**
   * 获取 Nunjucks 引擎缓存统计
   */
  getCacheStats(): { size: number; maxSize: number } {
    return this.nunjucksEngine.getCacheStats();
  }

  /**
   * 清空缓存
   */
  clearCache(): void {
    this.nunjucksEngine.clearCache();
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
