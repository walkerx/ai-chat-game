/**
 * CCV3 Native Architecture - Session Manager
 * Session persistence and management using in-memory storage
 */

import { CCV3Session, ChatMessage, LorebookContext, SessionMetadata, ServiceResponse, CreateSessionRequest, CCV3Error, CCV3ErrorCode, LorebookEntry } from './types';
import { ccv3SessionSchema, CreateSessionRequest as ValidatedCreateSessionRequest } from './schemas';
import { templateEngine } from './template-engine';
import { lorebookEngine } from './lorebook-engine';
import pino from 'pino';

const logger = pino({ name: 'ccv3-session-manager' });

/**
 * Session Manager for CCV3 native session handling
 */
export class CCV3SessionManager {
  private sessionStore: Map<string, CCV3Session> = new Map();
  private readonly SESSION_EXPIRY_DAYS = 30;
  private readonly MAX_MESSAGES_BEFORE_COMPRESSION = 100;

  // Performance monitoring (T040)
  private performanceMetrics = {
    totalRequests: 0,
    totalResponseTime: 0,
    averageResponseTime: 0,
    minResponseTime: Infinity,
    maxResponseTime: 0,
    activeSessions: 0,
    requestsPerMinute: 0,
    lastMinuteRequests: [] as number[]
  };
  private requestTimestamps: number[] = [];

  /**
   * Create a new session
   */
  async createSession(request: CreateSessionRequest | ValidatedCreateSessionRequest): Promise<ServiceResponse<CCV3Session>> {
    try {
      const sessionId = this.generateSessionId();
      const now = new Date();

      const session: CCV3Session = {
        id: sessionId,
        userId: request.userId || 'anonymous',
        characterId: request.characterId,
        status: 'active',
        createdAt: now,
        lastActiveAt: now,
        messages: [],
        lorebookContext: this.createInitialLorebookContext(),
        metadata: this.createInitialMetadata(),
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
   * Add a message to a session
   */
  async addMessage(sessionId: string, message: ChatMessage): Promise<ServiceResponse<CCV3Session>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return result;
    }

    const session = result.data;

    // Add message
    session.messages.push(message);
    session.lastActiveAt = new Date();
    session.metadata.totalMessages += 1;

    // Check if we need to compress history
    if (session.messages.length > this.MAX_MESSAGES_BEFORE_COMPRESSION) {
      this.compressHistory(session);
    }

    // Update session
    await this.updateSession(session);

    return { success: true, data: session };
  }

  /**
   * Get message history for a session
   */
  async getHistory(sessionId: string): Promise<ServiceResponse<ChatMessage[]>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error,
      };
    }

    return { success: true, data: result.data.messages };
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

    // Update lorebook context
    const existingIndex = session.lorebookContext.activeEntries.findIndex(
      ae => ae.entry.content === entry.content
    );

    if (existingIndex >= 0) {
      // Update existing activation
      session.lorebookContext.activeEntries[existingIndex].activationCount += 1;
      session.lorebookContext.activeEntries[existingIndex].lastActivated = new Date();
    } else {
      // Add new activation
      session.lorebookContext.activeEntries.push({
        entry,
        activationCount: 1,
        lastActivated: new Date(),
      });
    }

    session.lorebookContext.activationCount += 1;
    session.lorebookContext.lastActivatedAt = new Date();

    await this.updateSession(session);
    return { success: true, data: session };
  }

  /**
   * Track token usage
   */
  async trackTokenUsage(sessionId: string, tokens: number): Promise<ServiceResponse<CCV3Session>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return result;
    }

    const session = result.data;
    session.metadata.tokenUsage += tokens;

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
   * Clean up expired sessions
   */
  cleanupExpiredSessions(): number {
    const now = new Date();
    let cleaned = 0;

    for (const [sessionId, session] of this.sessionStore.entries()) {
      if (this.isSessionExpired(session)) {
        session.status = 'expired';
        cleaned++;
      }
    }

    return cleaned;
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
    return {
      totalSessions: sessions.length,
      activeSessions: sessions.filter(s => s.status === 'active').length,
      expiredSessions: sessions.filter(s => s.status === 'expired').length,
      totalMessages: sessions.reduce((sum, s) => sum + s.messages.length, 0),
    };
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

    logger.info(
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

      logger.info(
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
    logger.info({ intervalMinutes }, 'Starting auto-expiry monitor');

    return setInterval(() => {
      const result = this.cleanupExpiredSessions();

      if (result.cleanedCount > 0) {
        logger.info(
          { cleanedCount: result.cleanedCount },
          'Auto-expiry cleanup completed'
        );
      }

      // Also manage memory
      const memoryResult = this.manageMemory();
      if (memoryResult.cleanedCount > 0) {
        logger.info(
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
  // Concurrent Request Handling (T042)
  // =============================================================================

  /**
   * Session-level locks for concurrent request handling (T042)
   */
  private sessionLocks = new Map<string, Promise<void>>();

  /**
   * Execute an operation with a session lock to prevent conflicts (T042)
   */
  async withSessionLock<T>(sessionId: string, operation: () => Promise<T>): Promise<T> {
    // Get or create a lock promise for this session
    const existingLock = this.sessionLocks.get(sessionId);

    if (existingLock) {
      // Wait for the existing lock to complete
      await existingLock;
    }

    // Create a new lock promise
    let resolveLock: () => void;
    const lockPromise = new Promise<void>(resolve => {
      resolveLock = resolve;
    });

    this.sessionLocks.set(sessionId, lockPromise);

    try {
      // Execute the operation
      return await operation();
    } finally {
      // Release the lock
      this.sessionLocks.delete(sessionId);
      resolveLock!();
    }
  }

  /**
   * Handle concurrent operations with automatic locking (T042)
   */
  async handleConcurrent<T>(sessionId: string, operation: () => Promise<T>): Promise<T> {
    return this.measureResponseTime(
      () => this.withSessionLock(sessionId, operation),
      `concurrent_operation_${sessionId}`
    );
  }

  /**
   * Prevent conflicting session updates (T042)
   */
  async safeUpdateSession(sessionId: string, updateFn: (session: CCV3Session) => Promise<void>): Promise<ServiceResponse<CCV3Session>> {
    return this.handleConcurrent(sessionId, async () => {
      const result = await this.getSession(sessionId);
      if (!result.success || !result.data) {
        return result;
      }

      const session = result.data;
      await updateFn(session);
      return this.updateSession(session);
    });
  }

  /**
   * Get lock status for debugging (T042)
   */
  getLockStatus(): {
    lockedSessions: number;
    lockedSessionIds: string[];
  } {
    return {
      lockedSessions: this.sessionLocks.size,
      lockedSessionIds: Array.from(this.sessionLocks.keys())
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
   * Create initial lorebook context
   */
  private createInitialLorebookContext(): LorebookContext {
    return {
      availableEntries: [],
      activeEntries: [],
      matchedKeys: [],
      maxEntries: 3,
      tokenBudget: 2000,
      activationCount: 0,
    };
  }

  /**
   * Create initial session metadata
   */
  private createInitialMetadata(): SessionMetadata {
    return {
      totalMessages: 0,
      tokenUsage: 0,
      lorebookInjectionCount: 0,
      firstGreetingSent: false,
    };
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
   * Integrates with template engine and tracks lorebook activations (T022)
   */
  async sendMessage(sessionId: string, userMessage: string): Promise<ServiceResponse<ChatMessage>> {
    logger.debug({ sessionId, messageLength: userMessage.length }, 'Processing message');

    // Use template engine to process the message (includes lorebook integration)
    const responseResult = await templateEngine.processMessage(sessionId, userMessage);

    if (!responseResult.success || !responseResult.data) {
      logger.error({ sessionId, error: responseResult.error }, 'Failed to process message');
      return {
        success: false,
        error: responseResult.error || {
          code: 'MESSAGE_PROCESSING_FAILED',
          message: 'Failed to process message'
        }
      };
    }

    const assistantMessage = responseResult.data;

    // Update session with lorebook activation tracking (T022)
    const sessionResult = await this.getSession(sessionId);
    if (sessionResult.success && sessionResult.data) {
      const session = sessionResult.data;

      // Track that a message was sent
      session.metadata.totalMessages += 1;
      session.metadata.tokenUsage += assistantMessage.metadata?.tokenCount || 0;

      // Update lorebook metadata in session context
      if (assistantMessage.metadata?.lorebookReferences) {
        session.metadata.lorebookInjectionCount = (session.metadata.lorebookInjectionCount || 0) + 1;
        session.metadata.lastLorebookMatch = assistantMessage.metadata.lorebookReferences[0] || 'unknown';
      }

      // Update lorebook context in session
      if (session.lorebookContext) {
        session.lorebookContext.activationCount += 1;
        session.lorebookContext.lastActivatedAt = new Date();

        // Update active entries if available
        if (assistantMessage.metadata?.lorebookReferences) {
          const matchedEntries = session.lorebookContext.activeEntries || [];
          for (const ref of assistantMessage.metadata.lorebookReferences) {
            const existingIndex = matchedEntries.findIndex(
              entry => entry.entry.name === ref || entry.entry.content.includes(ref.substring(0, 50))
            );

            if (existingIndex >= 0) {
              matchedEntries[existingIndex].activationCount += 1;
              matchedEntries[existingIndex].lastActivated = new Date();
            } else {
              // This shouldn't happen with the current implementation,
              // but we track it anyway for completeness
              matchedEntries.push({
                entry: {
                  id: `tracked-${Date.now()}`,
                  name: ref.substring(0, 50),
                  content: ref,
                  keys: [],
                  enabled: true,
                  insertion_order: 0,
                  use_regex: false,
                  constant: false
                },
                activationCount: 1,
                lastActivated: new Date(),
                score: 0.0
              });
            }
          }

          // Keep only the most recent 10 activations
          session.lorebookContext.activeEntries = matchedEntries
            .sort((a, b) => b.lastActivated.getTime() - a.lastActivated.getTime())
            .slice(0, 10);
        }
      }

      await this.updateSession(session);

      logger.info({
        sessionId,
        messageId: assistantMessage.id,
        totalMessages: session.metadata.totalMessages,
        lorebookActivations: session.metadata.lorebookInjectionCount
      }, 'Message processed successfully');
    }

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
      logger.debug({ sessionId }, 'Session saved to storage');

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
        logger.debug({ sessionId }, 'Session loaded from storage');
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

      logger.debug({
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

      logger.debug({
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

    logger.debug({ sessionId, tokenCount, totalUsage: session.metadata.tokenUsage }, 'Tracked token usage');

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

    logger.debug({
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

    logger.debug({ sessionId, updatedStats: stats }, 'Updated session statistics');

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
        logger.info({ sessionId, currentStatus: session.status }, 'Attempting session recovery');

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

        logger.info({ sessionId }, 'Session recovered successfully');

        return { success: true, data: session };
      }

      logger.debug({ sessionId }, 'Session does not need recovery');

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
        session.metadata = this.createInitialMetadata();
      } else {
        // Ensure required metadata fields exist
        session.metadata.totalMessages = session.metadata.totalMessages || 0;
        session.metadata.tokenUsage = session.metadata.tokenUsage || 0;
        session.metadata.lorebookInjectionCount = session.metadata.lorebookInjectionCount || 0;
      }

      // Check lorebook context
      if (!session.lorebookContext) {
        session.lorebookContext = this.createInitialLorebookContext();
      }

      logger.debug({ sessionId: session.id, messageCount: session.messages.length }, 'Session validation passed');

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

      logger.info({ sessionId, lastActive: session.lastActiveAt }, 'Session expired');

      // Optionally delete expired session
      // await this.deleteSession(sessionId);
    }

    return { success: true };
  }

  // =============================================================================
  // Performance Monitoring Methods (T040)
  // =============================================================================

  /**
   * Measure response time for an operation (T040)
   */
  measureResponseTime<T>(operation: () => Promise<T>, operationName: string): Promise<T> {
    const startTime = performance.now();
    this.updateRequestCount();

    return (async () => {
      try {
        const result = await operation();
        const endTime = performance.now();
        const responseTime = endTime - startTime;

        this.recordResponseTime(responseTime);

        logger.debug(
          { operation: operationName, responseTime: responseTime.toFixed(2) },
          'Operation completed'
        );

        return result;
      } catch (error) {
        const endTime = performance.now();
        const responseTime = endTime - startTime;

        this.recordResponseTime(responseTime);

        logger.error(
          { operation: operationName, responseTime: responseTime.toFixed(2), error },
          'Operation failed'
        );

        throw error;
      }
    })();
  }

  /**
   * Track performance metrics (T040)
   */
  trackMetrics(): {
    totalRequests: number;
    averageResponseTime: number;
    minResponseTime: number;
    maxResponseTime: number;
    activeSessions: number;
    requestsPerMinute: number;
    uptime: number;
  } {
    const now = Date.now();
    const uptime = now - (this.performanceMetrics as any).startTime || now;

    // Initialize start time if not set
    if (!(this.performanceMetrics as any).startTime) {
      (this.performanceMetrics as any).startTime = now;
    }

    // Update active sessions count
    this.performanceMetrics.activeSessions = Array.from(this.sessionStore.values())
      .filter(s => s.status === 'active').length;

    // Update requests per minute
    this.updateRequestCount();

    const metrics = {
      totalRequests: this.performanceMetrics.totalRequests,
      averageResponseTime: this.performanceMetrics.averageResponseTime,
      minResponseTime: this.performanceMetrics.minResponseTime === Infinity
        ? 0
        : this.performanceMetrics.minResponseTime,
      maxResponseTime: this.performanceMetrics.maxResponseTime,
      activeSessions: this.performanceMetrics.activeSessions,
      requestsPerMinute: this.performanceMetrics.requestsPerMinute,
      uptime
    };

    logger.info(metrics, 'Performance metrics snapshot');

    return metrics;
  }

  /**
   * Log performance statistics (T040)
   */
  logPerformance(): void {
    const metrics = this.trackMetrics();

    const stats = {
      requestMetrics: {
        total: metrics.totalRequests,
        perMinute: metrics.requestsPerMinute,
        averageTime: `${metrics.averageResponseTime.toFixed(2)}ms`,
        minTime: `${metrics.minResponseTime.toFixed(2)}ms`,
        maxTime: `${metrics.maxResponseTime.toFixed(2)}ms`
      },
      sessionMetrics: {
        active: metrics.activeSessions,
        total: this.sessionStore.size
      },
      uptime: {
        seconds: (metrics.uptime / 1000).toFixed(2),
        formatted: this.formatUptime(metrics.uptime)
      }
    };

    logger.info(stats, '=== CCV3 Session Manager Performance Report ===');

    // Log warnings for performance issues
    if (metrics.averageResponseTime > 3000) {
      logger.warn('Average response time is high (>3s)', { averageResponseTime: metrics.averageResponseTime });
    }

    if (metrics.requestsPerMinute > 100) {
      logger.warn('High request rate detected (>100/min)', { requestsPerMinute: metrics.requestsPerMinute });
    }

    if (metrics.activeSessions > 50) {
      logger.warn('High number of active sessions (>50)', { activeSessions: metrics.activeSessions });
    }
  }

  /**
   * Get performance statistics (for API access)
   */
  getPerformanceStats() {
    return {
      ...this.trackMetrics(),
      sessionStats: this.getSessionStats()
    };
  }

  /**
   * Reset performance metrics
   */
  resetPerformanceMetrics(): void {
    this.performanceMetrics = {
      totalRequests: 0,
      totalResponseTime: 0,
      averageResponseTime: 0,
      minResponseTime: Infinity,
      maxResponseTime: 0,
      activeSessions: 0,
      requestsPerMinute: 0,
      lastMinuteRequests: []
    };
    this.requestTimestamps = [];

    logger.info('Performance metrics reset');
  }

  // =============================================================================
  // Private Helper Methods for Performance Monitoring
  // =============================================================================

  private recordResponseTime(responseTime: number): void {
    this.performanceMetrics.totalRequests += 1;
    this.performanceMetrics.totalResponseTime += responseTime;
    this.performanceMetrics.averageResponseTime =
      this.performanceMetrics.totalResponseTime / this.performanceMetrics.totalRequests;
    this.performanceMetrics.minResponseTime = Math.min(
      this.performanceMetrics.minResponseTime,
      responseTime
    );
    this.performanceMetrics.maxResponseTime = Math.max(
      this.performanceMetrics.maxResponseTime,
      responseTime
    );
  }

  private updateRequestCount(): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;

    // Add current timestamp
    this.requestTimestamps.push(now);

    // Remove old timestamps
    this.requestTimestamps = this.requestTimestamps.filter(t => t > oneMinuteAgo);

    // Calculate requests per minute
    this.performanceMetrics.requestsPerMinute = this.requestTimestamps.length;
  }

  private formatUptime(uptimeMs: number): string {
    const seconds = Math.floor(uptimeMs / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) {
      return `${days}d ${hours % 24}h ${minutes % 60}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    } else {
      return `${seconds}s`;
    }
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

/**
 * Default session manager instance
 */
export const sessionManager = new CCV3SessionManager();
