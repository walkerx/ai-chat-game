import { PromptTemplateEngine } from './template-engine';
import { AIProviderFactory } from './ai-providers/factory';
import { logger, createChildLogger } from './logger';
import {
  GameContext,
  GameSession,
  GameMessage,
  GameResponse,
  PromptTemplate,
} from './types';
import { GAME, SESSION, LOGGING } from './constants';
import { getCCV3Adapter, type CCV3CardData } from './ccv3-adapter';
import * as fs from 'fs';
import * as path from 'path';

/**
 * 游戏引擎核心类
 * 负责管理游戏循环、状态转换、AI交互
 * 使用globalThis确保在Next.js开发模式下也能持久化
 */
export class GameEngine {
  private templateEngine: PromptTemplateEngine;
  private sessionStore: Map<string, GameSession>;

  constructor() {
    this.templateEngine = new PromptTemplateEngine();
    this.sessionStore = new Map();

    // 设置内存压力监听器，自动管理缓存
    this.setupMemoryPressureListener();

    logger.info({
      msg: 'GameEngine initialized with performance monitoring',
      action: 'constructor',
      sessionStoreSize: this.sessionStore.size,
      memoryMonitoring: 'enabled',
    });
  }

  /**
   * 使用 CCV3 角色卡片创建新游戏会话
   */
  async createSessionFromCCV3(
    ccv3Card: CCV3CardData,
    playerName: string,
    userId: string
  ): Promise<GameSession> {
    logger.info({
      msg: 'Creating session from CCV3 card',
      action: 'createSessionFromCCV3',
      characterName: ccv3Card.card.data.name,
      playerName,
      userId,
    });

    // 使用适配器将 CCV3 转换为游戏模板
    const adapter = getCCV3Adapter();
    const template = adapter.convertToGameTemplate(ccv3Card);

    // 初始化玩家状态
    const initialPlayer = {
      id: `player_${Date.now()}`,
      name: playerName,
      stats: template.layers.instance.initialStats,
      inventory: template.layers.instance.initialItems,
      location: template.layers.instance.startingLocation,
      health: GAME.DEFAULT_HEALTH,
      maxHealth: GAME.DEFAULT_HEALTH,
    };

    // 初始化NPC
    const npcs = template.layers.world.characters.reduce((acc, char) => {
      acc[char.id] = {
        ...char,
        dialogue: '',
      };
      return acc;
    }, {} as Record<string, any>);

    const sessionId = `${SESSION.TIMESTAMP_PREFIX}${Date.now()}_${Math.random().toString(36).substring(2, 2 + SESSION.SESSION_ID_LENGTH)}`;

    const session: GameSession = {
      id: sessionId,
      userId,
      templateId: template.id,
      status: 'active',
      state: {
        player: initialPlayer,
        npcs,
        world: {},
        turnCount: 0,
      },
      history: [],
      metadata: {
        createdAt: new Date(),
        lastActiveAt: new Date(),
        tokensUsed: 0,
        totalTurns: 0,
      },
      aiProvider: 'openai',
      // CCV3 特定数据
      ccv3Data: {
        card: ccv3Card.card as any,
        adapter: {
          systemPrompt: ccv3Card.systemPrompt,
        },
      },
    };

    // 存储会话
    this.sessionStore.set(session.id, session);
    logger.debug({
      msg: 'CCV3 Session saved',
      action: 'saveSession',
      sessionId: session.id,
    });

    // 异步初始化游戏场景
    setTimeout(async () => {
      try {
        const initialResponse = await this.processTurnInternal(session, undefined);
        this.addMessageToHistory(session, 'assistant', initialResponse.description);
      } catch (error) {
        logger.error({
          msg: 'CCV3 AI initialization failed',
          action: 'initializeSceneFailed',
          sessionId: session.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        this.addMessageToHistory(session, 'assistant', '欢迎来到游戏！请输入您的行动。');
      }
    }, LOGGING.DEFAULT_DELAY);

    return session;
  }

  /**
   * 创建新游戏会话（传统模板方式）
   */
  async createSession(
    template: PromptTemplate,
    playerName: string,
    userId: string
  ): Promise<GameSession> {
    // 初始化玩家状态
    const initialPlayer = {
      id: `player_${Date.now()}`,
      name: playerName,
      stats: template.layers.instance.initialStats,
      inventory: template.layers.instance.initialItems,
      location: template.layers.instance.startingLocation,
      health: GAME.DEFAULT_HEALTH,
      maxHealth: GAME.DEFAULT_HEALTH,
    };

    // 初始化NPC
    const npcs = template.layers.world.characters.reduce((acc, char) => {
      acc[char.id] = {
        ...char,
        dialogue: '',
      };
      return acc;
    }, {} as Record<string, any>);

    const sessionId = `${SESSION.TIMESTAMP_PREFIX}${Date.now()}_${Math.random().toString(36).substring(2, 2 + SESSION.SESSION_ID_LENGTH)}`;
    logger.info({
      msg: 'Creating session',
      action: 'createSession',
      sessionId,
      playerName,
      userId,
      templateId: template.id,
    });

    const session: GameSession = {
      id: sessionId,
      userId,
      templateId: template.id,
      status: 'active',
      state: {
        player: initialPlayer,
        npcs,
        world: {},
        turnCount: 0,
      },
      history: [],
      metadata: {
        createdAt: new Date(),
        lastActiveAt: new Date(),
        tokensUsed: 0,
        totalTurns: 0,
      },
      aiProvider: 'openai',
    };

    // 存储会话
    this.sessionStore.set(session.id, session);
    logger.debug({
      msg: 'Session saved',
      action: 'saveSession',
      sessionId: session.id,
      sessionStoreSize: this.sessionStore.size,
      allSessionIds: Array.from(this.sessionStore.keys()),
    });

    // 异步初始化游戏 - 不阻塞session创建
    // 使用setTimeout在后台生成第一个场景
    setTimeout(async () => {
      try {
        logger.info({
          msg: 'Background initializing scene',
          action: 'initializeScene',
          sessionId: session.id,
        });
        const initialResponse = await this.processTurnInternal(
          session,
          undefined
        );
        logger.info({
          msg: 'Initial scene generated successfully',
          action: 'sceneInitialized',
          sessionId: session.id,
        });
        this.addMessageToHistory(session, 'assistant', initialResponse.description);
      } catch (error) {
        logger.error({
          msg: 'AI initialization failed',
          action: 'initializeSceneFailed',
          sessionId: session.id,
          error: error instanceof Error ? error.message : 'Unknown error',
          stack: error instanceof Error ? error.stack : undefined,
        });
        this.addMessageToHistory(session, 'assistant', '欢迎来到游戏！请输入您的行动。');
      }
    }, LOGGING.DEFAULT_DELAY);

    return session;
  }

  /**
   * 处理玩家输入
   */
  async processTurn(
    sessionId: string,
    input: string
  ): Promise<GameResponse> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (session.status !== 'active') {
      throw new Error(`Cannot process turn: session is ${session.status}`);
    }

    // 添加玩家输入到历史
    this.addMessageToHistory(session, 'user', input);

    try {
      const response = await this.processTurnInternal(session, input);

      // 更新会话状态
      session.metadata.totalTurns++;
      session.state.turnCount++;
      session.metadata.lastActiveAt = new Date();

      return response;
    } catch (error) {
      logger.error({
        msg: 'Turn processing failed',
        action: 'processTurnFailed',
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  /**
   * 内部回合处理逻辑
   * 集成性能监控和内存管理
   */
  private async processTurnInternal(
    session: GameSession,
    input?: string
  ): Promise<GameResponse> {
    const turnStartTime = Date.now();

    // 获取模板
    const template = this.getTemplate(session.templateId);
    if (!template) {
      throw new Error(`Template not found: ${session.templateId}`);
    }

    // 构建游戏上下文
    const context: GameContext = {
      template,
      session,
      currentInput: input,
      compressedHistory: this.compressHistory(session.history),
    };

    // 性能监控：记录模板渲染时间
    const renderStartTime = Date.now();
    let prompt: string;
    try {
      // 组装提示词 (使用优化的模板引擎)
      prompt = this.templateEngine.composePrompt(context);
    } catch (error) {
      logger.error({
        msg: 'Template rendering failed',
        action: 'processTurnInternal',
        sessionId: session.id,
        error: error instanceof Error ? error.message : 'Unknown error',
        renderTimeMs: Date.now() - renderStartTime,
      });
      throw error;
    }
    const renderTimeMs = Date.now() - renderStartTime;

    // 创建AI消息
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      {
        role: 'user',
        content: prompt,
      },
    ];

    // 调用AI
    const aiProvider = AIProviderFactory.create(session.aiProvider, {
      baseURL: process.env.OPENAI_BASE_URL,
    });
    const aiResponse = await aiProvider.chat({
      messages,
      model: template.aiParameters.model,
      temperature: template.aiParameters.temperature,
      maxTokens: template.aiParameters.maxTokens,
      topP: template.aiParameters.topP,
    });

    // 记录token使用
    if (aiResponse.usage) {
      session.metadata.tokensUsed += aiResponse.usage.total;
    }

    // 验证和解析AI响应
    const parsedResponse = this.templateEngine.validateResponse(
      aiResponse.content,
      template.responseSchema
    );

    // 添加AI响应到历史
    this.addMessageToHistory(session, 'assistant', parsedResponse.description);

    // 记录性能指标
    const totalTurnTime = Date.now() - turnStartTime;
    logger.debug({
      msg: 'Turn processing completed',
      action: 'processTurnInternal',
      sessionId: session.id,
      totalTurnTimeMs: totalTurnTime,
      renderTimeMs,
      templateRenderPercentage: Math.round((renderTimeMs / totalTurnTime) * 100),
      tokensUsed: aiResponse.usage?.total || 0,
    });

    return parsedResponse;
  }

  /**
   * 保存会话到持久化存储
   */
  async saveSession(sessionId: string): Promise<void> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    try {
      const storageDir = path.join(process.cwd(), 'data', 'sessions');
      await fs.promises.mkdir(storageDir, { recursive: true });

      const sessionFile = path.join(storageDir, `${sessionId}.json`);
      const sessionData = JSON.stringify(session, null, 2);

      await fs.promises.writeFile(sessionFile, sessionData, 'utf-8');

      logger.info({
        msg: 'Session saved to persistent storage',
        action: 'saveSession',
        sessionId,
        filePath: sessionFile,
        sizeBytes: sessionData.length,
      });
    } catch (error) {
      logger.error({
        msg: 'Failed to save session to persistent storage',
        action: 'saveSession',
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * 加载会话
   */
  async loadSession(sessionId: string): Promise<GameSession | null> {
    try {
      const storageDir = path.join(process.cwd(), 'data', 'sessions');
      const sessionFile = path.join(storageDir, `${sessionId}.json`);

      const sessionData = await fs.promises.readFile(sessionFile, 'utf-8');
      const session = JSON.parse(sessionData) as GameSession;

      // 恢复Date对象
      session.metadata.createdAt = new Date(session.metadata.createdAt);
      session.metadata.lastActiveAt = new Date(session.metadata.lastActiveAt);
      session.history = session.history.map(msg => ({
        ...msg,
        timestamp: new Date(msg.timestamp),
      }));

      // 恢复lorebook context中的日期
      if (session.lorebookContext?.lastActivatedAt) {
        session.lorebookContext.lastActivatedAt = new Date(session.lorebookContext.lastActivatedAt);
      }

      logger.info({
        msg: 'Session loaded from persistent storage',
        action: 'loadSession',
        sessionId,
        filePath: sessionFile,
        turnCount: session.state.turnCount,
        historyLength: session.history.length,
      });

      return session;
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        logger.info({
          msg: 'Session not found in persistent storage',
          action: 'loadSession',
          sessionId,
        });
        return null;
      }

      logger.error({
        msg: 'Failed to load session from persistent storage',
        action: 'loadSession',
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * 添加消息到历史
   */
  private addMessageToHistory(
    session: GameSession,
    role: GameMessage['role'],
    content: string
  ): void {
    const message: GameMessage = {
      id: `${SESSION.MESSAGE_PREFIX}${Date.now()}_${Math.random().toString(36).substr(2, SESSION.MESSAGE_ID_LENGTH)}`,
      role,
      content,
      timestamp: new Date(),
    };

    session.history.push(message);
  }

  /**
   * 压缩历史
   */
  private compressHistory(history: GameMessage[]): GameMessage[] {
    // TODO: 实现智能压缩算法
    // 当前：返回最近10条非系统消息
    return history
      .filter(msg => msg.role !== 'system')
      .slice(-GAME.HISTORY_KEEP_RECENT);
  }

  /**
   * 获取模板
   */
  private getTemplate(templateId: string): PromptTemplate | null {
    // 从模板仓库获取
    const { templateRepository } = require('./templates');
    return templateRepository.getTemplate(templateId);
  }

  /**
   * 关闭引擎，清理资源
   */
  async shutdown(): Promise<void> {
    logger.info({
      msg: 'Shutting down game engine, saving all active sessions',
      action: 'shutdown',
      activeSessionCount: this.sessionStore.size,
    });

    // 保存所有活跃会话
    const savePromises = Array.from(this.sessionStore.values())
      .filter(session => session.status === 'active')
      .map(session => this.saveSession(session.id));

    try {
      await Promise.all(savePromises);
      logger.info({
        msg: 'All active sessions saved successfully',
        action: 'shutdown',
        savedSessionCount: savePromises.length,
      });
    } catch (error) {
      logger.error({
        msg: 'Failed to save some sessions during shutdown',
        action: 'shutdown',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }

    this.sessionStore.clear();
  }

  /**
   * 获取特定session
   */
  getSession(sessionId: string): GameSession | null {
    return this.sessionStore.get(sessionId) || null;
  }

  /**
   * 列出用户的CCV3聊天会话
   * 自动过滤已过期的会话（30天不活跃）
   */
  listUserCCV3Sessions(userId: string): GameSession[] {
    // 清理过期会话
    this.cleanupExpiredSessions();

    return Array.from(this.sessionStore.values())
      .filter(session => {
        // 检查是否是CCV3会话
        if (!session.ccv3Data) return false;

        // 检查用户匹配
        if (session.userId !== userId) return false;

        // 检查是否过期
        return !this.isSessionExpired(session);
      })
      .sort((a, b) => b.metadata.lastActiveAt.getTime() - a.metadata.lastActiveAt.getTime());
  }

  /**
   * 列出用户的所有会话（游戏模板 + CCV3）
   * 自动过滤已过期的会话（30天不活跃）
   */
  listUserSessions(userId: string): GameSession[] {
    // 清理过期会话
    this.cleanupExpiredSessions();

    return Array.from(this.sessionStore.values())
      .filter(session => {
        // 检查用户匹配
        if (session.userId !== userId) return false;

        // 检查是否过期
        return !this.isSessionExpired(session);
      })
      .sort((a, b) => b.metadata.lastActiveAt.getTime() - a.metadata.lastActiveAt.getTime());
  }

  /**
   * 删除会话
   */
  deleteSession(sessionId: string): boolean {
    const deleted = this.sessionStore.delete(sessionId);
    if (deleted) {
      logger.debug({
        msg: 'Session deleted',
        action: 'deleteSession',
        sessionId,
        sessionStoreSize: this.sessionStore.size,
      });
    }
    return deleted;
  }

  /**
   * 更新会话状态
   */
  updateSessionStatus(sessionId: string, status: 'active' | 'paused' | 'completed' | 'failed'): boolean {
    const session = this.sessionStore.get(sessionId);
    if (session) {
      session.status = status;
      session.metadata.lastActiveAt = new Date();
      logger.debug({
        msg: 'Session status updated',
        action: 'updateSessionStatus',
        sessionId,
        newStatus: status,
      });
      return true;
    }
    return false;
  }

  /**
   * 检查会话是否已过期（30天不活跃）
   */
  private isSessionExpired(session: GameSession): boolean {
    const EXPIRY_DAYS = 30;
    const now = new Date();
    const lastActive = new Date(session.metadata.lastActiveAt);
    const daysSinceLastActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24);

    return daysSinceLastActive > EXPIRY_DAYS;
  }

  /**
   * 清理过期的会话
   * 自动删除30天不活跃的会话以释放内存
   */
  private cleanupExpiredSessions(): void {
    const beforeCount = this.sessionStore.size;
    const expiredSessions: string[] = [];

    for (const [sessionId, session] of this.sessionStore.entries()) {
      if (this.isSessionExpired(session)) {
        expiredSessions.push(sessionId);
      }
    }

    // 删除过期会话
    for (const sessionId of expiredSessions) {
      this.sessionStore.delete(sessionId);
    }

    if (expiredSessions.length > 0) {
      const afterCount = this.sessionStore.size;
      logger.info({
        msg: 'Cleaned up expired sessions',
        action: 'cleanupExpiredSessions',
        expiredCount: expiredSessions.length,
        beforeCount,
        afterCount,
        expiredSessionIds: expiredSessions,
      });
    }
  }

  /**
   * 获取所有会话ID（用于调试）
   */
  getAllSessionIds(): string[] {
    return Array.from(this.sessionStore.keys());
  }

  /**
   * 获取会话存储统计信息
   */
  getSessionStoreStats(): {
    totalSessions: number;
    ccv3Sessions: number;
    activeSessions: number;
    expiredSessions: number;
  } {
    let ccv3Sessions = 0;
    let activeSessions = 0;
    let expiredSessions = 0;

    for (const session of this.sessionStore.values()) {
      if (session.ccv3Data) ccv3Sessions++;
      if (session.status === 'active') activeSessions++;
      if (this.isSessionExpired(session)) expiredSessions++;
    }

    return {
      totalSessions: this.sessionStore.size,
      ccv3Sessions,
      activeSessions,
      expiredSessions,
    };
  }

  /**
   * 获取模板引擎缓存统计和性能指标
   * 用于监控和优化资源使用
   */
  getTemplateEngineStats(): Record<string, any> {
    const cacheStats = this.templateEngine.getCacheStats();
    const memUsage = process.memoryUsage();

    return {
      cache: cacheStats,
      memory: {
        heapUsedMB: Math.round((memUsage.heapUsed / 1024 / 1024) * 100) / 100,
        heapTotalMB: Math.round((memUsage.heapTotal / 1024 / 1024) * 100) / 100,
        externalMB: Math.round((memUsage.external / 1024 / 1024) * 100) / 100,
        rssMB: Math.round((memUsage.rss / 1024 / 1024) * 100) / 100,
      },
      sessions: this.getSessionStoreStats(),
    };
  }

  /**
   * 清理模板缓存以释放内存
   * 在内存压力高时调用
   */
  clearTemplateCache(): void {
    logger.info({
      msg: 'Clearing template cache to free memory',
      action: 'clearTemplateCache',
    });
    this.templateEngine.clearCache();
  }

  /**
   * 设置内存压力监听器
   * 自动在内存使用过高时清理缓存
   */
  setupMemoryPressureListener(): void {
    if (typeof process !== 'undefined' && process.on) {
      // 监听内存压力事件
      process.on('warning', (warning) => {
        if (warning.name === 'MaxListenersExceededWarning') {
          return; // 忽略监听器警告
        }
      });

      // 定期检查内存使用情况
      const MEMORY_CHECK_INTERVAL = 5 * 60 * 1000; // 5分钟
      setInterval(() => {
        const memUsage = process.memoryUsage();
        const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;

        // 如果堆内存使用超过80%，清理缓存
        if (heapUsedPercent > 80) {
          logger.warn({
            msg: 'High memory usage detected, clearing template cache',
            action: 'memoryPressureCheck',
            heapUsedMB: Math.round((memUsage.heapUsed / 1024 / 1024) * 100) / 100,
            heapUsedPercent: Math.round(heapUsedPercent),
          });
          this.clearTemplateCache();
        }
      }, MEMORY_CHECK_INTERVAL);

      logger.debug({
        msg: 'Memory pressure listener setup complete',
        action: 'setupMemoryPressureListener',
        checkIntervalMs: MEMORY_CHECK_INTERVAL,
      });
    }
  }
}

// 使用globalThis确保在Next.js热重载时也能持久化
const GLOBAL_GAME_ENGINE_KEY = '__GAME_ENGINE_INSTANCE__';

// 获取或创建单例实例
export function getGameEngine(): GameEngine {
  // @ts-ignore - globalThis类型扩展
  if (!globalThis[GLOBAL_GAME_ENGINE_KEY]) {
    // @ts-ignore - globalThis类型扩展
    globalThis[GLOBAL_GAME_ENGINE_KEY] = new GameEngine();
    logger.info({
      msg: 'Created new GameEngine instance and stored in globalThis',
      action: 'createEngineInstance',
    });
  }
  // @ts-ignore - globalThis类型扩展
  const instance = globalThis[GLOBAL_GAME_ENGINE_KEY] as GameEngine;
  logger.debug({
    msg: 'Retrieved GameEngine instance',
    action: 'getEngineInstance',
    sessionCount: instance.getAllSessionIds().length,
  });
  return instance;
}
