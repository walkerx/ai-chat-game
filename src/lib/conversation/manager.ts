/**
 * CCV3 Native Architecture - Session Manager (Refactored)
 * Session persistence and management using in-memory storage
 */

import { CCV3Session, ChatMessage, LorebookContext, SessionMetadata, ServiceResponse, CreateSessionRequest, LorebookEntry } from './types';
import { ccv3SessionSchema } from '@/lib/character/schemas';
import { CCV3PromptRenderer, type RenderContext, type RenderOptions } from '@/lib/character/ccv3/renderer';
import { createLorebookUpdater } from '@/lib/character/ccv3/lorebook';
import { CharacterService } from '@/lib/character/service';
import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { MessageService } from './message-service';
import { LorebookService } from './lorebook-service';
import { PerformanceMonitor } from './performance-monitor';

/**
 * Session Manager for CCV3 native session handling
 * Refactored for high cohesion and low coupling
 */
export class ConversationManager {
  private sessionStore: Map<string, CCV3Session> = new Map();
  private characterService: CharacterService;
  private readonly SESSION_EXPIRY_DAYS = 30;
  private readonly MAX_MESSAGES_BEFORE_COMPRESSION = 100;

  // Specialized services for better organization
  private messageService = MessageService;
  private lorebookService = LorebookService;
  private performanceMonitor = new PerformanceMonitor();

  constructor() {
    this.characterService = new CharacterService();
  }

  /**
   * Create a new session
   */
  async createSession(request: CreateSessionRequest): Promise<ServiceResponse<CCV3Session>> {
    try {
      const sessionId = this.generateSessionId();
      const now = new Date();

      // Load character to get lorebook entries
      const characterResult = await this.characterService.loadCharacter(request.characterId);
      if (!characterResult.success || !characterResult.data) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Character '${request.characterId}' not found`
          }
        };
      }

      const character = characterResult.data;

      // Get lorebook entries from character
      const lorebookEntries = character.data.character_book?.entries || [];
      const lorebookConfig = character.data.character_book || {};

      const session: CCV3Session = {
        id: sessionId,
        userId: request.userId || 'anonymous',
        characterId: request.characterId,
        status: 'active',
        createdAt: now,
        lastActiveAt: now,
        messages: [],
        lorebookContext: this.lorebookService.createInitialContext(lorebookEntries, lorebookConfig),
        metadata: {
          totalMessages: 0,
          tokenUsage: 0,
          lorebookInjectionCount: 0,
          firstGreetingSent: false,
        },
      };

      // Validate session structure
      const validation = ccv3SessionSchema.safeParse(session);
      if (!validation.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Session validation failed',
            details: { errors: validation.error.errors },
          },
        };
      }

      // Store session
      this.sessionStore.set(sessionId, session);

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Failed to create session: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error },
        },
      };
    }
  }

  /**
   * Get a session by ID
   */
  async getSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    const session = this.sessionStore.get(sessionId);

    if (!session) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`,
          details: { sessionId },
        },
      };
    }

    // Check if session is expired
    if (this.isSessionExpired(session)) {
      session.status = 'expired';
      return {
        success: false,
        error: {
          code: 'SESSION_EXPIRED',
          message: `Session '${sessionId}' has expired`,
          details: { sessionId, lastActiveAt: session.lastActiveAt },
        },
      };
    }

    return { success: true, data: session };
  }

  /**
   * Update a session
   */
  async updateSession(session: CCV3Session): Promise<ServiceResponse<CCV3Session>> {
    try {
      // Validate the session
      const validation = ccv3SessionSchema.safeParse(session);
      if (!validation.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Session validation failed',
            details: { errors: validation.error.errors },
          },
        };
      }

      this.sessionStore.set(session.id, session);
      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Failed to update session: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { sessionId: session.id, error },
        },
      };
    }
  }

  /**
   * Delete a session
   */
  async deleteSession(sessionId: string): Promise<ServiceResponse<void>> {
    const deleted = this.sessionStore.delete(sessionId);

    if (!deleted) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`,
          details: { sessionId },
        },
      };
    }

    return { success: true };
  }

  /**
   * List sessions for a user
   */
  async listSessions(userId?: string, status?: 'active' | 'paused' | 'expired'): Promise<ServiceResponse<{ sessions: CCV3Session[]; total: number }>> {
    const sessions = Array.from(this.sessionStore.values()).filter(session => {
      // Filter by userId if provided
      if (userId && session.userId !== userId) {
        return false;
      }

      // Filter by status if provided
      if (status && session.status !== status) {
        return false;
      }

      return true;
    });

    return {
      success: true,
      data: {
        sessions,
        total: sessions.length,
      },
    };
  }

  /**
   * Update lorebook context for a session
   */
  async updateLorebookContext(sessionId: string, context: Partial<LorebookContext>): Promise<ServiceResponse<CCV3Session>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return result;
    }

    const session = result.data;
    session.lorebookContext = { ...session.lorebookContext, ...context };
    session.lastActiveAt = new Date();

    await this.updateSession(session);
    return { success: true, data: session };
  }

  /**
   * Track lorebook activation
   */
  async trackLorebookActivation(sessionId: string, entry: LorebookEntry): Promise<ServiceResponse<CCV3Session>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return result;
    }

    const session = result.data;

    // Update metadata
    session.metadata.lorebookInjectionCount += 1;
    session.metadata.lastLorebookMatch = entry.keys.join(', ');

    // Use LorebookService to track activation
    session.lorebookContext = this.lorebookService.updateActivation(
      session.lorebookContext,
      [entry]
    );

    await this.updateSession(session);
    return { success: true, data: session };
  }

  /**
   * Mark first greeting as sent
   */
  async markFirstGreetingSent(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return result;
    }

    const session = result.data;
    session.metadata.firstGreetingSent = true;

    await this.updateSession(session);
    return { success: true, data: session };
  }

  /**
   * Get session statistics
   */
  getSessionStats(): {
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    totalMessages: number;
  } {
    const sessions = Array.from(this.sessionStore.values());
    const stats = {
      totalSessions: sessions.length,
      activeSessions: sessions.filter(s => s.status === 'active').length,
      expiredSessions: sessions.filter(s => s.status === 'expired').length,
      totalMessages: sessions.reduce((sum, s) => sum + s.messages.length, 0),
    };

    // Update performance monitor
    this.performanceMonitor.recordSessionStats(stats);

    return stats;
  }

  // =============================================================================
  // Session Cleanup and Memory Management (T041)
  // =============================================================================

  /**
   * Clean up expired sessions with detailed reporting (T041)
   */
  cleanupExpiredSessions(): {
    cleanedCount: number;
    expiredSessions: string[];
    memoryFreed: number;
  } {
    const now = new Date();
    const expiredSessions: string[] = [];
    let totalMessageCount = 0;

    for (const [sessionId, session] of this.sessionStore.entries()) {
      if (this.isSessionExpired(session)) {
        session.status = 'expired';
        expiredSessions.push(sessionId);
        totalMessageCount += session.messages.length;
      }
    }

    // Delete expired sessions to free memory
    for (const sessionId of expiredSessions) {
      this.sessionStore.delete(sessionId);
    }

    const memoryFreed = expiredSessions.length * 1024 + totalMessageCount * 0.5; // Rough estimate

    console.info(
      { cleanedCount: expiredSessions.length, memoryFreed: memoryFreed.toFixed(2) },
      'Cleaned up expired sessions'
    );

    return {
      cleanedCount: expiredSessions.length,
      expiredSessions,
      memoryFreed
    };
  }

  /**
   * Manage memory by removing old expired sessions (T041)
   */
  manageMemory(options: {
    maxExpiredAge?: number; // days
    maxMemoryUsage?: number; // MB
    forceCleanup?: boolean;
  } = {}): {
    totalSessions: number;
    activeSessions: number;
    expiredSessions: number;
    memoryUsage: number;
    cleanedCount: number;
  } {
    const {
      maxExpiredAge = 7,
      maxMemoryUsage = 100, // 100MB limit
      forceCleanup = false
    } = options;

    const stats = this.getSessionStats();
    const sessions = Array.from(this.sessionStore.values());
    const memoryUsage = (sessions.length * 10) + (stats.totalMessages * 0.1); // Rough estimate in MB

    let cleanedCount = 0;

    // Check if cleanup is needed
    if (forceCleanup || memoryUsage > maxMemoryUsage || stats.expiredSessions > 10) {
      const now = new Date();
      const expiredThreshold = new Date(now.getTime() - maxExpiredAge * 24 * 60 * 60 * 1000);

      const sessionsToDelete: string[] = [];

      for (const [sessionId, session] of this.sessionStore.entries()) {
        const isExpired = session.status === 'expired' || this.isSessionExpired(session);
        const isOld = session.lastActiveAt < expiredThreshold;

        if (isExpired && isOld) {
          sessionsToDelete.push(sessionId);
        }
      }

      // Delete old expired sessions
      for (const sessionId of sessionsToDelete) {
        this.sessionStore.delete(sessionId);
      }

      cleanedCount = sessionsToDelete.length;

      console.info(
        {
          threshold: maxExpiredAge,
          memoryUsage: memoryUsage.toFixed(2),
          deleted: cleanedCount
        },
        'Memory management cleanup completed'
      );
    }

    return {
      totalSessions: this.sessionStore.size,
      activeSessions: Array.from(this.sessionStore.values()).filter(s => s.status === 'active').length,
      expiredSessions: Array.from(this.sessionStore.values()).filter(s => s.status === 'expired').length,
      memoryUsage: memoryUsage,
      cleanedCount
    };
  }

  /**
   * Auto-expiry monitoring and cleanup (T041)
   */
  startAutoExpiryMonitor(intervalMinutes: number = 60): NodeJS.Timeout {
    console.info({ intervalMinutes }, 'Starting auto-expiry monitor');

    return setInterval(() => {
      const result = this.cleanupExpiredSessions();

      if (result.cleanedCount > 0) {
        console.info(
          { cleanedCount: result.cleanedCount },
          'Auto-expiry cleanup completed'
        );
      }

      // Also manage memory
      const memoryResult = this.manageMemory();
      if (memoryResult.cleanedCount > 0) {
        console.info(
          { cleanedCount: memoryResult.cleanedCount },
          'Auto memory cleanup completed'
        );
      }
    }, intervalMinutes * 60 * 1000);
  }

  /**
   * Get memory usage statistics (T041)
   */
  getMemoryStats(): {
    totalSessions: number;
    totalMessages: number;
    estimatedMemoryUsage: number; // MB
    sessionBreakdown: {
      active: number;
      paused: number;
      expired: number;
    };
    recommendations: string[];
  } {
    const sessions = Array.from(this.sessionStore.values());
    const totalMessages = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    const estimatedMemoryUsage = (sessions.length * 10) + (totalMessages * 0.1);

    const sessionBreakdown = {
      active: sessions.filter(s => s.status === 'active').length,
      paused: sessions.filter(s => s.status === 'paused').length,
      expired: sessions.filter(s => s.status === 'expired').length
    };

    const recommendations: string[] = [];

    if (sessionBreakdown.expired > 10) {
      recommendations.push('Consider running cleanupExpiredSessions() to remove old expired sessions');
    }

    if (estimatedMemoryUsage > 100) {
      recommendations.push('Memory usage is high, consider reducing max memory or increasing cleanup frequency');
    }

    if (sessions.length > 100) {
      recommendations.push('High session count detected, monitor performance metrics');
    }

    return {
      totalSessions: sessions.length,
      totalMessages,
      estimatedMemoryUsage,
      sessionBreakdown,
      recommendations
    };
  }


  // =============================================================================
  // Private Helper Methods
  // =============================================================================

  /**
   * Generate a unique session ID
   */
  private generateSessionId(): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const randomStr = Math.random().toString(36).substring(2, 8);
    return `sess_${dateStr}_${randomStr}`;
  }

  /**
   * Check if a session is expired
   */
  private isSessionExpired(session: CCV3Session): boolean {
    const now = new Date();
    const expiryDate = new Date(session.lastActiveAt);
    expiryDate.setDate(expiryDate.getDate() + this.SESSION_EXPIRY_DAYS);
    return now > expiryDate;
  }

  /**
   * Compress session history to prevent memory issues
   */
  private compressHistory(session: CCV3Session): void {
    // Keep last 20 messages and create a summary of older ones
    const recentMessages = session.messages.slice(-20);
    const olderMessages = session.messages.slice(0, -20);

    // Create a summary of older messages
    const summary = this.createHistorySummary(olderMessages);

    // Add summary message
    const summaryMessage: ChatMessage = {
      id: `summary_${Date.now()}`,
      role: 'system',
      content: summary,
      timestamp: new Date(),
      metadata: { isSummary: true },
    };

    // Replace messages with summary + recent
    session.messages = [summaryMessage, ...recentMessages];
  }

  /**
   * Create a summary of message history
   */
  private createHistorySummary(messages: ChatMessage[]): string {
    if (messages.length === 0) {
      return 'No previous conversation history.';
    }

    // Simple summary - could be enhanced with AI
    const messageCount = messages.length;
    const userMessages = messages.filter(m => m.role === 'user').length;
    const assistantMessages = messages.filter(m => m.role === 'assistant').length;

    return `Previous conversation (${messageCount} messages: ${userMessages} user, ${assistantMessages} assistant): [compressed for brevity]`;
  }

  /**
   * Send a first message from the character (greeting)
   */
  async sendFirstMessage(sessionId: string, content: string): Promise<ServiceResponse<ChatMessage>> {
    const message: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
    };

    // Add message and get the updated session
    const sessionResult = await this.getSession(sessionId);
    if (!sessionResult.success || !sessionResult.data) {
      return {
        success: false,
        error: sessionResult.error,
      } as any;
    }

    const session = sessionResult.data;
    session.messages.push(message);
    session.lastActiveAt = new Date();
    session.metadata.totalMessages += 1;

    // Save the updated session
    await this.updateSession(session);

    return { success: true, data: message };
  }

  /**
   * Send a message and get AI response
   * Integrates with CCV3PromptRenderer using Jinja2 template engine
   */
  async sendMessage(sessionId: string, userMessage: string): Promise<ServiceResponse<ChatMessage>> {
    console.debug({ sessionId, messageLength: userMessage.length }, 'Processing message with Jinja2 renderer');

    // Step 1: Get session
    const sessionResult = await this.getSession(sessionId);
    if (!sessionResult.success || !sessionResult.data) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session ${sessionId} not found`
        }
      };
    }

    const session = sessionResult.data;

    // Step 2: Get character
    const characterResult = await this.characterService.loadCharacter(session.characterId);
    if (!characterResult.success || !characterResult.data) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Character ${session.characterId} not found`
        }
      };
    }

    const character = characterResult.data;

    // Step 3: Process lorebook entries
    const currentMessageHistory = [
      ...session.messages.map((m: ChatMessage) => `${m.role}: ${m.content}`),
      `user: ${userMessage}`
    ];

    const matchingContext = {
      turnCount: session.metadata?.totalMessages || 0,
      messageHistory: currentMessageHistory,
      tokenBudget: 2000,
      scanDepth: 3,
      recursiveScanning: false
    };

    const lorebookUpdater = createLorebookUpdater();
    const lorebookResult = await lorebookUpdater.update(
      session.lorebookContext?.availableEntries || [],
      matchingContext
    );

    const activeLorebook = lorebookResult.entries.map(e => e.entry);

    // Step 4: Build render context for Jinja2
    const renderContext: RenderContext = {
      user: { name: 'User' },
      turnCount: session.metadata.totalMessages,
      chatHistory: session.messages,
      lorebookEntries: activeLorebook,
      variables: {},
      activeGreetingIndex: 0,
      userIconName: 'user'
    };

    // Step 5: Use CCV3PromptRenderer to render the prompt
    const renderer = CCV3PromptRenderer.getInstance();
    const renderOptions: RenderOptions = {
      useJinja: true,
      enableCBS: true,
      enableDecorators: true,
      maxLorebookEntries: 10,
      tokenBudget: 2000,
      legacyMode: false,
      cacheTemplates: true,
      parallelProcessing: false
    };

    let prompt = '';
    try {
      const renderResult = await renderer.renderCharacterCard(character, renderContext, renderOptions);
      if (renderResult.success && renderResult.prompt) {
        prompt = renderResult.prompt;
      } else {
        console.error({ sessionId, error: renderResult.error }, 'Jinja2 rendering failed');
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: 'Failed to render character prompt',
            details: renderResult.error
          }
        };
      }
    } catch (error) {
      console.error({ sessionId, error }, 'Error during Jinja2 rendering');
      return {
        success: false,
        error: {
          code: 'SESSION_EXPIRED',
          message: error instanceof Error ? error.message : 'Unknown rendering error',
          details: error
        }
      };
    }

    // Step 6: Call AI provider
    const provider = AIProviderFactory.create('openai');
    const aiResponse = await provider.chat({
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: userMessage }
      ],
      model: 'deepseek-v3-1-250821',
      temperature: 0.7,
      maxTokens: 2000,
      sessionId
    });

    // Step 7: Create response message
    const assistantMessage: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      role: 'assistant',
      content: aiResponse.content,
      timestamp: new Date(),
      metadata: {
        tokenCount: aiResponse.usage?.total || 0,
        lorebookReferences: activeLorebook.map(e => e.content.substring(0, 50))
      }
    };

    // Step 8: Update session with messages using MessageService
    const userMessageObj = this.messageService.createUserMessage(userMessage);
    this.messageService.addMessageToSession(session, userMessageObj);
    this.messageService.addMessageToSession(session, assistantMessage);

    // Update lorebook using LorebookService
    if (activeLorebook.length > 0) {
      this.lorebookService.trackActivation(session, activeLorebook);
    }

    // Save session
    await this.updateSession(session);

    console.info({
      sessionId,
      messageId: assistantMessage.id,
      totalMessages: session.metadata.totalMessages,
      lorebookActivations: session.metadata.lorebookInjectionCount
    }, 'Message processed successfully with Jinja2 renderer');

    return { success: true, data: assistantMessage };
  }

  // =============================================================================
  // Session Persistence and Recovery (T030, T035-T037)
  // =============================================================================

  /**
   * Save session to persistent storage (T030)
   * Currently saves to in-memory Map (will be replaced with database in future)
   */
  async saveSession(sessionId: string): Promise<ServiceResponse<void>> {
    try {
      const sessionResult = await this.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      // In MVP, session is already in memory
      // In future, this would save to database
      console.debug({ sessionId }, 'Session saved to storage');

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'SAVE_SESSION_FAILED',
          message: `Failed to save session: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Load session from persistent storage (T030)
   * Currently loads from in-memory Map (will be replaced with database in future)
   */
  async loadSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    try {
      // In MVP, session is already in memory
      // In future, this would load from database
      const result = await this.getSession(sessionId);

      if (result.success && result.data) {
        console.debug({ sessionId }, 'Session loaded from storage');
      }

      return result;
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: `Failed to load session: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Add a message to session history (T035)
   */
  async addMessage(sessionId: string, message: ChatMessage): Promise<ServiceResponse<CCV3Session>> {
    try {
      const result = await this.getSession(sessionId);
      if (!result.success || !result.data) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = result.data;

      // Add message to history
      session.messages.push(message);
      session.lastActiveAt = new Date();

      // Update message count
      session.metadata.totalMessages = (session.metadata.totalMessages || 0) + 1;

      // Update token count if available
      if (message.metadata?.tokenCount) {
        session.metadata.tokenUsage = (session.metadata.tokenUsage || 0) + message.metadata.tokenCount;
      }

      // Compress history if too long
      if (session.messages.length > this.MAX_MESSAGES_BEFORE_COMPRESSION) {
        this.compressHistory(session);
      }

      // Save updated session
      await this.saveSession(sessionId);

      console.debug({
        sessionId,
        messageId: message.id,
        role: message.role,
        totalMessages: session.messages.length
      }, 'Message added to session history');

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'ADD_MESSAGE_FAILED',
          message: `Failed to add message: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Get message history for a session (T035)
   */
  async getHistory(sessionId: string, options: {
    maxMessages?: number;
    includeMetadata?: boolean;
  } = {}): Promise<ServiceResponse<ChatMessage[]>> {
    const { maxMessages = 100, includeMetadata = false } = options;

    try {
      const result = await this.getSession(sessionId);
      if (!result.success || !result.data) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = result.data;
      let messages = [...session.messages];

      // Limit by maxMessages
      if (messages.length > maxMessages) {
        messages = messages.slice(-maxMessages);
      }

      // Optionally strip metadata
      if (!includeMetadata) {
        messages = messages.map(msg => ({
          id: msg.id,
          role: msg.role,
          content: msg.content,
          timestamp: msg.timestamp
        }));
      }

      console.debug({
        sessionId,
        totalMessages: session.messages.length,
        returnedMessages: messages.length
      }, 'Retrieved message history');

      return { success: true, data: messages };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'GET_HISTORY_FAILED',
          message: `Failed to get history: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Track token usage for a session (T036)
   */
  trackTokenUsage(sessionId: string, tokenCount: number): Promise<ServiceResponse<void>> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      return Promise.resolve({
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`
        }
      });
    }

    session.metadata.tokenUsage = (session.metadata.tokenUsage || 0) + tokenCount;
    session.lastActiveAt = new Date();

    console.debug({ sessionId, tokenCount, totalUsage: session.metadata.tokenUsage }, 'Tracked token usage');

    return Promise.resolve({ success: true });
  }

  /**
   * Track lorebook activations for a session (T036)
   */
  trackLorebookActivations(sessionId: string, activations: string[]): Promise<ServiceResponse<void>> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      return Promise.resolve({
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`
        }
      });
    }

    session.metadata.lorebookInjectionCount = (session.metadata.lorebookInjectionCount || 0) + activations.length;
    session.metadata.lastLorebookMatch = activations[0] || 'unknown';
    session.lastActiveAt = new Date();

    console.debug({
      sessionId,
      activationCount: activations.length,
      totalActivations: session.metadata.lorebookInjectionCount
    }, 'Tracked lorebook activations');

    return Promise.resolve({ success: true });
  }

  /**
   * Update session statistics (T036)
   */
  updateStats(sessionId: string, stats: Partial<SessionMetadata>): Promise<ServiceResponse<void>> {
    const session = this.sessionStore.get(sessionId);
    if (!session) {
      return Promise.resolve({
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`
        }
      });
    }

    session.metadata = { ...session.metadata, ...stats };
    session.lastActiveAt = new Date();

    console.debug({ sessionId, updatedStats: stats }, 'Updated session statistics');

    return Promise.resolve({ success: true });
  }

  /**
   * Recover a session from error state (T037)
   */
  async recoverSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    try {
      const result = await this.getSession(sessionId);
      if (!result.success || !result.data) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = result.data;

      // Check if session needs recovery
      if (session.status !== 'active') {
        console.info({ sessionId, currentStatus: session.status }, 'Attempting session recovery');

        // Reset status to active
        session.status = 'active';
        session.lastActiveAt = new Date();

        // Validate session integrity
        const validation = await this.validateSession(session);
        if (!validation.success) {
          return {
            success: false,
            error: {
              code: 'SESSION_RECOVERY_FAILED',
              message: 'Session integrity check failed',
              details: validation.error
            }
          };
        }

        // Save recovered session
        await this.saveSession(sessionId);

        console.info({ sessionId }, 'Session recovered successfully');

        return { success: true, data: session };
      }

      console.debug({ sessionId }, 'Session does not need recovery');

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'SESSION_RECOVERY_FAILED',
          message: `Failed to recover session: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Validate session integrity (T037)
   */
  async validateSession(session: CCV3Session): Promise<ServiceResponse<void>> {
    try {
      // Check required fields
      if (!session.id || !session.userId || !session.characterId) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Session missing required fields',
            details: {
              hasId: !!session.id,
              hasUserId: !!session.userId,
              hasCharacterId: !!session.characterId
            }
          }
        };
      }

      // Check message history integrity
      for (let i = 0; i < session.messages.length; i++) {
        const msg = session.messages[i];
        if (!msg.id || !msg.role || !msg.content || !msg.timestamp) {
          return {
            success: false,
            error: {
              code: 'VALIDATION_FAILED',
              message: `Message at index ${i} is invalid`,
              details: { messageIndex: i, hasId: !!msg.id, hasRole: !!msg.role, hasContent: !!msg.content, hasTimestamp: !!msg.timestamp }
            }
          };
        }
      }

      // Check metadata integrity
      if (!session.metadata) {
        session.metadata = {
          totalMessages: 0,
          tokenUsage: 0,
          lorebookInjectionCount: 0,
          firstGreetingSent: false,
        };
      } else {
        // Ensure required metadata fields exist
        session.metadata.totalMessages = session.metadata.totalMessages || 0;
        session.metadata.tokenUsage = session.metadata.tokenUsage || 0;
        session.metadata.lorebookInjectionCount = session.metadata.lorebookInjectionCount || 0;
      }

      // Check lorebook context
      if (!session.lorebookContext) {
        session.lorebookContext = this.lorebookService.createInitialContext([], {});
      }

      console.debug({ sessionId: session.id, messageCount: session.messages.length }, 'Session validation passed');

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_FAILED',
          message: `Session validation error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error }
        }
      };
    }
  }

  /**
   * Handle session expiry (T037)
   */
  async handleExpiry(sessionId: string): Promise<ServiceResponse<void>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`
        }
      };
    }

    const session = result.data;

    if (this.isSessionExpired(session)) {
      session.status = 'expired';
      session.lastActiveAt = new Date();

      console.info({ sessionId, lastActive: session.lastActiveAt }, 'Session expired');

      // Optionally delete expired session
      // await this.deleteSession(sessionId);
    }

    return { success: true };
  }

  // =============================================================================
  // Performance Monitoring Methods (T040)
  // =============================================================================

  /**
   * Log performance statistics (T040)
   */
  logPerformance(): void {
    const sessionStats = this.getSessionStats();
    const report = this.performanceMonitor.generateReport(sessionStats);

    console.info(report, '=== CCV3 Session Manager Performance Report ===');

    // Log warnings from performance monitor
    if (report.warnings.length > 0) {
      report.warnings.forEach(warning => {
        console.warn(warning);
      });
    }
  }

  /**
   * Get performance statistics (for API access)
   */
  getPerformanceStats() {
    const sessionStats = this.getSessionStats();
    return {
      ...this.performanceMonitor.getMetrics(sessionStats.activeSessions),
      sessionStats
    };
  }

  /**
   * Reset performance metrics
   */
  resetPerformanceMetrics(): void {
    this.performanceMonitor.reset();

    console.info('Performance metrics reset');
  }

  // =============================================================================
  // ConversationManager Factory Pattern
  // =============================================================================
}

// =============================================================================
// Singleton Instance with globalThis persistence
// =============================================================================

/**
 * Global key for storing session manager instance
 * Uses globalThis to persist across Next.js hot reloads
 */
const GLOBAL_CONVERSATION_MANAGER_KEY = '__CCV3_SESSION_MANAGER_INSTANCE__';

/**
 * Get or create session manager singleton
 * Uses globalThis to persist across Next.js hot reloads
 */
export function getSessionManager(): ConversationManager {
  // @ts-ignore - globalThis type extension
  if (!globalThis[GLOBAL_CONVERSATION_MANAGER_KEY]) {
    // @ts-ignore - globalThis type extension
    globalThis[GLOBAL_CONVERSATION_MANAGER_KEY] = new ConversationManager();
    console.info('Created new ConversationManager instance and stored in globalThis');
  }
  // @ts-ignore - globalThis type extension
  const instance = globalThis[GLOBAL_CONVERSATION_MANAGER_KEY] as ConversationManager;
  console.debug({
    sessionCount: instance.getSessionStats().totalSessions
  }, 'Retrieved ConversationManager instance');
  return instance;
}

/**
 * Default session manager instance (backwards compatibility)
 * @deprecated Use getSessionManager() instead
 */
export const conversationManager = getSessionManager();
