import { getGameEngine } from './game-engine';
import { getCCV3CharacterService } from './ccv3-character-service';
import { getCCV3Adapter } from './ccv3-adapter';
import { ChatMessage, LorebookEntry, LorebookContext } from './types';
import {
  ccv3CharacterCardSchema,
  type CCV3CharacterCard,
  type CreateSessionRequest,
  type SendMessageRequest,
  type SendMessageResponse,
  type ChatMessage as ZodChatMessage,
  type CCV3ChatSession
} from './ccv3-schemas';
import { AIProviderFactory } from './ai-providers/factory';
import { logger, createChildLogger } from './logger';

const MAX_CONTEXT_MESSAGES = 10;
const SUMMARY_INTERVAL = 20;
const MAX_LOREBOOK_ENTRIES = 3;
const LOREBOOK_TOKEN_BUDGET = 2000;
const MAX_CONTEXT_TOKENS = 12000;

export class CCV3ChatService {
  private gameEngine = getGameEngine();
  private characterService = getCCV3CharacterService();

  /**
   * 创建CCV3聊天会话
   */
  async createSession(request: CreateSessionRequest): Promise<CCV3ChatSession> {
    const log = createChildLogger({ action: 'createSession' });
    log.info({
      msg: 'Creating CCV3 chat session',
      characterId: request.characterId,
      playerName: request.playerName,
      userId: request.userId || 'anonymous',
    });

    // 加载并验证角色卡片
    const characterCard = await this.characterService.getCharacterById(request.characterId);
    if (!characterCard) {
      throw new Error(`Character not found: ${request.characterId}`);
    }

    // 转换为适配器期望的格式 (确保所有必需字段都有值)
    const ccv3Data = {
      card: {
        spec: characterCard.spec,
        spec_version: characterCard.spec_version,
        data: {
          name: characterCard.data.name,
          description: characterCard.data.description || '',
          tags: characterCard.data.tags || [],
          creator: characterCard.data.creator || 'Unknown',
          character_version: characterCard.data.character_version || '1.0.0',
          system_prompt: characterCard.data.system_prompt || '',
          personality: characterCard.data.personality || '',
          scenario: characterCard.data.scenario || '',
          creator_notes: characterCard.data.creator_notes || '',
          first_mes: characterCard.data.first_mes || '你好！',
          alternate_greetings: characterCard.data.alternate_greetings || [],
          assets: characterCard.data.assets || []
        }
      },
      systemPrompt: characterCard.data.system_prompt || ''
    };

    // 创建游戏会话
    const gameSession = await this.gameEngine.createSessionFromCCV3(
      ccv3Data,
      request.playerName,
      request.userId || 'anonymous'
    );

    // 转换为CCV3聊天会话格式
    const ccv3Session = await this.convertToCCV3ChatSession(
      gameSession,
      characterCard as Required<CCV3CharacterCard>,
      request
    );

    log.info({
      msg: 'CCV3 chat session created',
      sessionId: ccv3Session.id,
      characterName: characterCard.data.name,
    });

    return ccv3Session;
  }

  /**
   * 发送消息并获取角色响应
   */
  async sendMessage(request: SendMessageRequest): Promise<SendMessageResponse> {
    const log = createChildLogger({ action: 'sendMessage' });
    const sessionId = request.sessionId;

    log.info({
      msg: 'Processing message',
      sessionId,
      messageLength: request.message.length,
    });

    // 获取游戏会话
    const gameSession = this.gameEngine.getSession(sessionId);
    if (!gameSession) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    if (gameSession.status !== 'active') {
      throw new Error(`Session is not active: ${gameSession.status}`);
    }

    // 添加用户消息到历史
    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: 'user',
      content: request.message,
      timestamp: new Date(),
    };

    gameSession.history.push({
      id: userMessage.id,
      role: userMessage.role,
      content: userMessage.content,
      timestamp: userMessage.timestamp,
    });

    // 更新会话元数据
    gameSession.metadata.totalTurns++;
    gameSession.metadata.lastActiveAt = new Date();
    gameSession.metadata.tokensUsed += this.estimateTokenCount(request.message);

    // Initialize lorebook tracking in metadata if not present
    if (!gameSession.metadata.lorebookInjectionCount) {
      gameSession.metadata.lorebookInjectionCount = 0;
    }

    try {
      // 构建CCV3聊天上下文
      const context = this.buildCCV3Context(gameSession);

      // 生成AI响应
      const response = await this.generateAIResponse(context);

      // Update lorebook context tracking
      if (gameSession.lorebookContext) {
        const { activeLorebookEntries } = context;

        // Update activation statistics
        gameSession.lorebookContext.activationCount += activeLorebookEntries.length;
        gameSession.lorebookContext.lastActivatedAt = new Date();

        // Track which entries were activated
        if (activeLorebookEntries.length > 0) {
          if (!gameSession.lorebookContext.activatedEntryIds) {
            gameSession.lorebookContext.activatedEntryIds = new Set();
          }

          // Add activated entry IDs to tracking set
          for (const entry of activeLorebookEntries) {
            // Create a simple ID from the entry content hash
            const entryId = this.createEntryId(entry);
            gameSession.lorebookContext.activatedEntryIds.add(entryId);
          }
        }

        // Update metadata
        gameSession.metadata.lorebookInjectionCount += activeLorebookEntries.length;
      }

      // 添加角色响应到历史
      const assistantMessage: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        role: 'assistant',
        content: response.content,
        timestamp: new Date(),
        metadata: {
          lorebookReferences: response.lorebookReferences,
          tokenCount: response.tokensUsed,
          lorebookActivated: gameSession.lorebookContext?.activeEntries?.length || 0,
        },
      };

      gameSession.history.push({
        id: assistantMessage.id,
        role: assistantMessage.role,
        content: assistantMessage.content,
        timestamp: assistantMessage.timestamp,
        metadata: assistantMessage.metadata,
      });

      log.info({
        msg: 'Message processed successfully',
        sessionId,
        tokensUsed: response.tokensUsed,
        lorebookActivated: response.lorebookReferences?.length || 0,
        totalLorebookInjections: gameSession.metadata.lorebookInjectionCount,
      });

      return {
        success: true,
        response: {
          message: assistantMessage,
          status: 'active',
          metadata: {
            lorebookActivated: response.lorebookReferences,
            tokensUsed: response.tokensUsed,
          },
        },
      };
    } catch (error) {
      log.error({
        msg: 'Failed to generate AI response',
        sessionId,
        error: error instanceof Error ? error.message : 'Unknown error',
      });

      // 添加错误消息
      const errorMessage: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        role: 'assistant',
        content: '抱歉，我遇到了一些问题。请稍后再试。',
        timestamp: new Date(),
      };

      gameSession.history.push({
        id: errorMessage.id,
        role: errorMessage.role,
        content: errorMessage.content,
        timestamp: errorMessage.timestamp,
      });

      throw error;
    }
  }

  /**
   * 提取lorebook关键词 with sophisticated scoring algorithm
   */
  extractLorebookKeys(text: string, lorebookEntries: LorebookEntry[]): {
    matchedKeys: string[];
    matchedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      score: number;
      relevanceScore: number;
    }>;
  } {
    const matchedKeys: Set<string> = new Set();
    const matchedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      score: number;
      relevanceScore: number;
    }> = [];
    const lowerText = text.toLowerCase();

    for (const entry of lorebookEntries) {
      if (!entry.enabled) continue;

      let entryMatches: Array<{ key: string; relevanceScore: number }> = [];

      for (const key of entry.keys) {
        if (entry.use_regex) {
          try {
            // 编译正则表达式
            const regex = new RegExp(key, 'i');
            if (regex.test(lowerText)) {
              // 对于正则匹配，添加完整的匹配信息
              matchedEntries.push({
                entry,
                matchedKey: key,
                score: entry.constant ? 10 : 1,
                relevanceScore: 1.0,
              });
              matchedKeys.add(key);
              break; // 找到匹配就跳出
            }
          } catch (error) {
            // 正则表达式无效，记录错误但继续
            console.warn(`Invalid regex pattern in lorebook entry: ${key}`, error);
          }
        } else {
          // Enhanced key matching with relevance scoring
          const lowerKey = key.toLowerCase();
          if (lowerText.includes(lowerKey)) {
            // Calculate relevance score based on multiple factors
            const relevanceScore = this.calculateKeyRelevance(lowerText, lowerKey, entry);
            entryMatches.push({ key, relevanceScore });
            matchedKeys.add(key);
          }
        }
      }

      // If entry has matches, add it with the best match score
      if (entryMatches.length > 0) {
        // Sort matches by relevance and take the best
        entryMatches.sort((a, b) => b.relevanceScore - a.relevanceScore);
        const bestMatch = entryMatches[0];

        // Calculate final score: constant priority + relevance + insertion order bonus
        const baseScore = entry.constant ? 10 : 1;
        const relevanceScore = bestMatch.relevanceScore;
        const insertionBonus = Math.max(0, 10 - entry.insertion_order / 10); // Earlier entries get slight bonus
        const finalScore = baseScore + relevanceScore + insertionBonus;

        matchedEntries.push({
          entry,
          matchedKey: bestMatch.key,
          score: finalScore,
          relevanceScore
        });
      }
    }

    // Sort by final score (constant + relevance + insertion order)
    matchedEntries.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.entry.insertion_order - b.entry.insertion_order;
    });

    return {
      matchedKeys: Array.from(matchedKeys),
      matchedEntries
    };
  }

  /**
   * Calculate relevance score for a key match
   */
  private calculateKeyRelevance(text: string, key: string, entry: LorebookEntry): number {
    let score = 1;

    // Word boundary bonus - higher score if key is a whole word
    const wordBoundaryPattern = new RegExp(`\\b${this.escapeRegex(key)}\\b`, 'i');
    if (wordBoundaryPattern.test(text)) {
      score += 2;
    }

    // Key length bonus - longer keys are more specific
    score += Math.min(key.length / 10, 1);

    // Position bonus - earlier in text gets slightly higher score
    const position = text.indexOf(key.toLowerCase());
    if (position >= 0) {
      score += Math.max(0, 1 - (position / text.length));
    }

    // Multiple key matches bonus - if entry has multiple matching keys
    const matchingKeyCount = entry.keys.filter(k =>
      text.includes(k.toLowerCase())
    ).length;
    if (matchingKeyCount > 1) {
      score += matchingKeyCount * 0.5;
    }

    return score;
  }

  /**
   * Escape special regex characters
   */
  private escapeRegex(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * 更新lorebook上下文 with enhanced scoring
   */
  updateLorebookContext(
    matchedKeys: string[],
    matchedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      score: number;
      relevanceScore: number;
    }>,
    lorebookEntries: LorebookEntry[]
  ): {
    activeEntries: LorebookEntry[];
    activatedCount: number;
    totalTokenEstimate: number;
    selectedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      relevanceScore: number;
    }>;
  } {
    // Calculate token estimate for lorebook content
    const calculateTokenEstimate = (entries: LorebookEntry[]): number => {
      return entries.reduce((total, entry) => {
        return total + this.estimateTokenCount(entry.content);
      }, 0);
    };

    // Select top entries within token budget using knapsack-like algorithm
    const selectedEntries: Array<{
      entry: LorebookEntry;
      matchedKey: string;
      relevanceScore: number;
    }> = [];
    let totalTokens = 0;

    for (const { entry, matchedKey, relevanceScore } of matchedEntries) {
      const entryTokens = this.estimateTokenCount(entry.content);

      // Check if adding this entry would exceed token budget
      if (totalTokens + entryTokens > LOREBOOK_TOKEN_BUDGET &&
          selectedEntries.length > 0) {
        break;
      }

      selectedEntries.push({ entry, matchedKey, relevanceScore });
      totalTokens += entryTokens;

      // Stop if we've reached max entries
      if (selectedEntries.length >= MAX_LOREBOOK_ENTRIES) {
        break;
      }
    }

    return {
      activeEntries: selectedEntries.map(s => s.entry),
      activatedCount: selectedEntries.length,
      totalTokenEstimate: totalTokens,
      selectedEntries
    };
  }

  /**
   * 压缩历史记录
   */
  compressHistory(messages: ChatMessage[]): {
    recentMessages: ChatMessage[];
    compressedSummary?: string;
  } {
    if (messages.length <= MAX_CONTEXT_MESSAGES) {
      return {
        recentMessages: messages.slice(-MAX_CONTEXT_MESSAGES),
      };
    }

    // 需要压缩
    const recentMessages = messages.slice(-MAX_CONTEXT_MESSAGES);
    const olderMessages = messages.slice(0, -MAX_CONTEXT_MESSAGES);

    // 生成压缩摘要
    const summary = this.generateHistorySummary(olderMessages);

    return {
      recentMessages,
      compressedSummary: summary,
    };
  }

  /**
   * 构建CCV3聊天上下文
   */
  private buildCCV3Context(session: any): {
    character: CCV3CharacterCard;
    messages: ChatMessage[];
    compressedHistory?: string;
    activeLorebookEntries: LorebookEntry[];
  } {
    if (!session.ccv3Data) {
      throw new Error('Session does not contain CCV3 data');
    }

    const character = session.ccv3Data.card as CCV3CharacterCard;
    const messages: ChatMessage[] = session.history.map((msg: any) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      timestamp: new Date(msg.timestamp),
      metadata: msg.metadata,
    }));

    // 压缩历史
    const { recentMessages, compressedSummary } = this.compressHistory(messages);

    // 提取最新的用户消息用于lorebook匹配
    const lastUserMessage = messages.filter(m => m.role === 'user').slice(-1)[0];
    let activeLorebookEntries: LorebookEntry[] = [];

    if (lastUserMessage && this.characterService.hasLorebook(character)) {
      const lorebookEntries = this.characterService.getLorebookEntries(character);
      const { matchedKeys, matchedEntries } = this.extractLorebookKeys(lastUserMessage.content, lorebookEntries);
      const { activeEntries, selectedEntries } = this.updateLorebookContext(matchedKeys, matchedEntries, lorebookEntries);
      activeLorebookEntries = activeEntries;

      // Store lorebook context in session for tracking
      if (!session.lorebookContext) {
        session.lorebookContext = {
          availableEntries: lorebookEntries,
          activeEntries: activeLorebookEntries,
          matchedKeys,
          matchedEntries: selectedEntries,
          activationCount: 0,
          lastActivatedAt: null
        };
      } else {
        // Update existing context
        session.lorebookContext.activeEntries = activeLorebookEntries;
        session.lorebookContext.matchedKeys = matchedKeys;
        session.lorebookContext.matchedEntries = selectedEntries;
      }
    }

    return {
      character,
      messages: recentMessages,
      compressedHistory: compressedSummary,
      activeLorebookEntries,
    };
  }

  /**
   * 生成AI响应
   */
  private async generateAIResponse(context: {
    character: CCV3CharacterCard;
    messages: ChatMessage[];
    compressedHistory?: string;
    activeLorebookEntries: LorebookEntry[];
  }): Promise<{
    content: string;
    lorebookReferences?: string[];
    tokensUsed: number;
  }> {
    // 构建系统提示
    const systemPrompt = this.buildSystemPrompt(context);

    // 构建对话历史
    const messages = [
      { role: 'user' as const, content: systemPrompt },
      ...context.messages.slice(-10).map(msg => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content,
      })),
    ];

    // 获取AI提供者
    const provider = AIProviderFactory.create('openai');

    // 调用AI
    const response = await provider.chat({
      messages,
      model: 'deepseek-v3-1-250821',
      temperature: 0.8,
      maxTokens: 1000,
    });

    const content = response.content;
    const tokensUsed = response.usage?.total || this.estimateTokenCount(content);

    return {
      content,
      lorebookReferences: context.activeLorebookEntries.map(e =>
        e.content.substring(0, 50)
      ),
      tokensUsed,
    };
  }

  /**
   * 构建系统提示
   */
  private buildSystemPrompt(context: {
    character: CCV3CharacterCard;
    compressedHistory?: string;
    activeLorebookEntries: LorebookEntry[];
  }): string {
    const { character, compressedHistory, activeLorebookEntries } = context;

    const parts = [];

    // 角色系统提示
    parts.push(character.data.system_prompt);

    // 角色描述
    if (character.data.personality) {
      parts.push(`Personality: ${character.data.personality}`);
    }

    // 场景
    if (character.data.scenario) {
      parts.push(`Scenario: ${character.data.scenario}`);
    }

    // 聊天历史摘要
    if (compressedHistory) {
      parts.push(`\nPrevious conversation summary:\n${compressedHistory}`);
    }

    // Enhanced lorebook injection
    if (activeLorebookEntries.length > 0) {
      parts.push('\n📚 Relevant Knowledge (activated by conversation):');

      let totalTokenCount = 0;
      for (let i = 0; i < activeLorebookEntries.length; i++) {
        const entry = activeLorebookEntries[i];
        const entryTokens = this.estimateTokenCount(entry.content);

        // Check if adding this entry would exceed token budget
        if (totalTokenCount + entryTokens > LOREBOOK_TOKEN_BUDGET && i > 0) {
          parts.push(`\n[Additional knowledge available but token limit reached]`);
          break;
        }

        // Format entry with context
        const entryNumber = i + 1;
        const entryContext = entry.constant ? ' (constant/important)' : '';
        parts.push(
          `\n${entryNumber}. Knowledge:${entryContext}\n   ${entry.content}`
        );

        totalTokenCount += entryTokens;
      }

      parts.push(
        `\n📋 Instructions:`,
        `- Incorporate this knowledge naturally into your response when appropriate`,
        `- Stay in character while sharing relevant information`,
        `- If the user asks about topics covered in the lorebook, use this knowledge`
      );
    }

    // Enhanced response guidance
    parts.push(
      '\n💬 Response Guidelines:',
      `- Stay true to the character\'s personality and background`,
      `- Keep responses concise (under 200 words)`,
      `- Be engaging and conversational`,
      '- Reference lorebook knowledge when contextually appropriate'
    );

    return parts.join('\n\n');
  }

  /**
   * 生成历史摘要
   */
  private generateHistorySummary(messages: ChatMessage[]): string {
    if (messages.length === 0) return '';

    // 简单摘要：提取关键信息
    const keyMessages = messages.filter(m => m.role === 'user' || m.role === 'assistant');
    const summaryText = keyMessages
      .slice(-10)
      .map(m => `${m.role === 'user' ? 'User' : 'Character'}: ${m.content.substring(0, 100)}`)
      .join('\n');

    return summaryText;
  }

  /**
   * 估算token数量
   */
  private estimateTokenCount(text: string): number {
    // 简单估算：1 token ≈ 4个字符
    return Math.ceil(text.length / 4);
  }

  /**
   * Create a unique ID for a lorebook entry
   */
  private createEntryId(entry: LorebookEntry): string {
    // Simple hash function using keys and insertion order
    const keyString = entry.keys.join(',');
    const contentHash = this.simpleHash(entry.content);
    return `entry_${entry.insertion_order}_${contentHash}`;
  }

  /**
   * Simple hash function for creating entry IDs
   */
  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Extract compressed history from session
   * Looks for summary messages in the history
   */
  private extractCompressedHistory(gameSession: any): string {
    // Look for summary messages in history
    const summaryMessages = gameSession.history.filter((msg: any) =>
      msg.metadata?.isSummary === true
    );

    if (summaryMessages.length > 0) {
      // Return the most recent summary
      const latestSummary = summaryMessages[summaryMessages.length - 1];
      return latestSummary.content;
    }

    return '';
  }

  /**
   * Validate session for reconnection
   * Checks if session is valid, active, and not expired
   */
  async validateSessionForReconnection(sessionId: string): Promise<{
    valid: boolean;
    session?: any;
    error?: string;
    statusCode?: number;
  }> {
    // Get the game session
    const gameSession = this.gameEngine.getSession(sessionId);

    if (!gameSession) {
      return {
        valid: false,
        error: 'Session not found',
        statusCode: 404
      };
    }

    // Check if it's a CCV3 session
    if (!gameSession.ccv3Data) {
      return {
        valid: false,
        error: 'Not a CCV3 session',
        statusCode: 400
      };
    }

    // Check if session is active
    if (gameSession.status !== 'active') {
      return {
        valid: false,
        error: `Session is not active: ${gameSession.status}`,
        statusCode: 400
      };
    }

    // Check if session has expired (30 days)
    const EXPIRY_DAYS = 30;
    const now = new Date();
    const lastActive = new Date(gameSession.metadata.lastActiveAt);
    const daysSinceLastActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceLastActive > EXPIRY_DAYS) {
      return {
        valid: false,
        error: 'Session expired due to inactivity',
        statusCode: 410,
        session: {
          lastActiveAt: gameSession.metadata.lastActiveAt,
          expiredAt: lastActive.getTime() + (EXPIRY_DAYS * 24 * 60 * 60 * 1000)
        }
      };
    }

    return {
      valid: true,
      session: gameSession
    };
  }

  /**
   * 转换为CCV3聊天会话
   */
  private async convertToCCV3ChatSession(
    gameSession: any,
    characterCard: CCV3CharacterCard,
    request: CreateSessionRequest
  ): Promise<CCV3ChatSession> {
    // Zod parse applies defaults, so we can safely assert the type
    const card = characterCard as Required<CCV3CharacterCard>;
    return {
      id: gameSession.id,
      userId: gameSession.userId,
      characterId: request.characterId,
      status: gameSession.status,
      createdAt: gameSession.metadata.createdAt,
      lastActiveAt: gameSession.metadata.lastActiveAt,
      character: {
        name: card.data.name,
        personality: card.data.personality,
        system_prompt: card.data.system_prompt,
        scenario: card.data.scenario || '',
        lorebook: this.characterService.getLorebookEntries(card),
      },
      conversation: {
        messages: gameSession.history,
        context: {
          compressedHistory: this.extractCompressedHistory(gameSession),
          activeLorebookKeys: gameSession.lorebookContext?.matchedKeys || [],
          lorebookInjectionCount: gameSession.metadata.lorebookInjectionCount || 0,
        },
      },
      metadata: {
        totalMessages: gameSession.history.length,
        tokenUsage: gameSession.metadata.tokensUsed,
        firstGreetingSent: gameSession.history.length > 0,
      },
    };
  }
}

// 导出单例
export const ccv3ChatService = new CCV3ChatService();
