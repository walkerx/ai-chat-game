import { PromptTemplateEngine } from './template-engine';
import { AIProviderFactory } from './ai-providers/factory';
import {
  GameContext,
  GameSession,
  GameMessage,
  GameResponse,
  PromptTemplate,
} from './types';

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
    console.log('GameEngine constructor called, sessionStore size:', this.sessionStore.size);
  }

  /**
   * 创建新游戏会话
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
      health: 100,
      maxHealth: 100,
    };

    // 初始化NPC
    const npcs = template.layers.world.characters.reduce((acc, char) => {
      acc[char.id] = {
        ...char,
        dialogue: '',
      };
      return acc;
    }, {} as Record<string, any>);

    const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log('创建会话:', sessionId, '玩家:', playerName);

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
    console.log('会话已保存，当前sessionStore大小:', this.sessionStore.size);
    console.log('所有会话ID:', Array.from(this.sessionStore.keys()));

    // 异步初始化游戏 - 不阻塞session创建
    // 使用setTimeout在后台生成第一个场景
    setTimeout(async () => {
      try {
        console.log('后台生成初始场景...', session.id);
        const initialResponse = await this.processTurnInternal(
          session,
          undefined
        );
        console.log('初始场景生成成功');
        this.addMessageToHistory(session, 'assistant', initialResponse.description);
      } catch (error) {
        console.error('AI初始化失败:', error);
        this.addMessageToHistory(session, 'assistant', '欢迎来到游戏！请输入您的行动。');
      }
    }, 100);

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
      console.error('处理回合失败:', error);
      throw error;
    }
  }

  /**
   * 内部回合处理逻辑
   */
  private async processTurnInternal(
    session: GameSession,
    input?: string
  ): Promise<GameResponse> {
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

    // 组装提示词
    const prompt = this.templateEngine.composePrompt(context);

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

    return parsedResponse;
  }

  /**
   * 获取会话
   */
  getSession(sessionId: string): GameSession | undefined {
    console.log('尝试获取会话:', sessionId);
    console.log('当前sessionStore大小:', this.sessionStore.size);
    console.log('所有会话ID:', Array.from(this.sessionStore.keys()));
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      console.log('未找到会话:', sessionId);
    }
    return session;
  }

  /**
   * 获取用户的所有会话
   */
  getUserSessions(userId: string): GameSession[] {
    return Array.from(this.sessionStore.values()).filter(
      session => session.userId === userId
    );
  }

  /**
   * 保存会话到持久化存储
   */
  async saveSession(sessionId: string): Promise<void> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    // TODO: 实现持久化到数据库
    console.log('保存会话:', sessionId);
  }

  /**
   * 加载会话
   */
  async loadSession(sessionId: string): Promise<GameSession | null> {
    // TODO: 从数据库加载
    console.log('加载会话:', sessionId);
    return null;
  }

  /**
   * 删除会话
   */
  deleteSession(sessionId: string): void {
    this.sessionStore.delete(sessionId);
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
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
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
      .slice(-10);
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
    // TODO: 保存所有活跃会话
    console.log('关闭游戏引擎，保存会话...');
    this.sessionStore.clear();
  }

  /**
   * 获取当前存储的所有session ID（调试用）
   */
  getAllSessionIds(): string[] {
    return Array.from(this.sessionStore.keys());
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
    console.log('创建新的GameEngine实例并存储到globalThis');
  }
  // @ts-ignore - globalThis类型扩展
  const instance = globalThis[GLOBAL_GAME_ENGINE_KEY] as GameEngine;
  console.log('获取GameEngine实例，当前session数量:', instance.getAllSessionIds().length);
  return instance;
}
