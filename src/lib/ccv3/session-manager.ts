/**
 * CCV3 Native Architecture - Session Manager
 * Session persistence and management using in-memory storage
 */

import { CCV3Session, ChatMessage, LorebookContext, SessionMetadata, ServiceResponse, CreateSessionRequest, CCV3Error, CCV3ErrorCode, LorebookEntry } from './types';
import { ccv3SessionSchema, CreateSessionRequest as ValidatedCreateSessionRequest } from './schemas';

/**
 * Session Manager for CCV3 native session handling
 */
export class CCV3SessionManager {
  private sessionStore: Map<string, CCV3Session> = new Map();
  private readonly SESSION_EXPIRY_DAYS = 30;
  private readonly MAX_MESSAGES_BEFORE_COMPRESSION = 100;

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

    return { success: true, data: message };
  }

  /**
   * Send a message and get AI response (placeholder for User Story 1)
   */
  async sendMessage(sessionId: string, userMessage: string): Promise<ServiceResponse<ChatMessage>> {
    const result = await this.getSession(sessionId);
    if (!result.success || !result.data) {
      return {
        success: false,
        error: {
          code: 'SESSION_NOT_FOUND',
          message: `Session '${sessionId}' not found`,
          details: { sessionId },
        },
      };
    }

    const session = result.data;

    // Add user message
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: 'user',
      content: userMessage,
      timestamp: new Date(),
    };

    session.messages.push(userMsg);
    session.lastActiveAt = new Date();
    session.metadata.totalMessages += 1;

    // TODO: Implement AI response generation in User Story 1
    // For now, return a placeholder response
    const assistantMsg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      role: 'assistant',
      content: 'I am here to chat with you! (AI response generation coming in User Story 1)',
      timestamp: new Date(),
    };

    session.messages.push(assistantMsg);
    session.lastActiveAt = new Date();
    session.metadata.totalMessages += 1;

    return { success: true, data: assistantMsg };
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

/**
 * Default session manager instance
 */
export const sessionManager = new CCV3SessionManager();
