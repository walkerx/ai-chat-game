/**
 * CCV3 Native Architecture - Refactored Conversation Manager
 * Orchestrates multiple specialized services for session management
 *
 * Updated to use Context layer for dynamic prompt rendering and lorebook activation
 */

import { CCV3Session, ChatMessage, LorebookContext, CreateSessionRequest, ServiceResponse, LorebookEntry } from '../types';
import { CharacterService } from '@/lib/character/service';
import { LorebookService } from '../services/messaging';
import { PerformanceMonitor } from '../utils';
import { SessionLifecycleService } from '../services/lifecycle';
import { MessageProcessingService } from '../services/messaging';
import { ContextMessageService } from '../services/messaging/context-message-service';
import { SessionMaintenanceService } from '../services/maintenance';

// Import Context layer components
import { ContextManager } from '@/lib/context';
import { CCV3CoreEngine } from '@/lib/core/ccv3';

/**
 * Refactored Conversation Manager - Orchestrates specialized services
 * Follows Single Responsibility Principle with high cohesion and low coupling
 *
 * Now integrates with Context layer for dynamic prompt management
 */
export class ConversationManager {
  private characterService: CharacterService;
  private lorebookService = LorebookService;
  private performanceMonitor = new PerformanceMonitor();

  // Specialized services for different responsibilities
  private sessionLifecycle: SessionLifecycleService;
  private messageProcessing: MessageProcessingService; // Legacy - kept for compatibility
  private contextMessageService: ContextMessageService; // New context-aware service
  private sessionMaintenance: SessionMaintenanceService;

  // Context layer components
  private contextManager: ContextManager;
  private ccv3CoreEngine: CCV3CoreEngine;

  constructor(useContextLayer: boolean = true) {
    this.characterService = new CharacterService();

    // Initialize Context layer components
    this.contextManager = new ContextManager();
    this.ccv3CoreEngine = new CCV3CoreEngine();

    // Initialize services with proper dependency injection
    this.sessionLifecycle = new SessionLifecycleService(this.characterService);
    this.messageProcessing = new MessageProcessingService(); // Legacy service
    this.contextMessageService = new ContextMessageService(this.contextManager, this.ccv3CoreEngine);
    this.sessionMaintenance = new SessionMaintenanceService(this.sessionLifecycle);
  }

  /**
   * Create a new session
   */
  async createSession(request: CreateSessionRequest): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionLifecycle.createSession(request);

      // Track performance
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('createSession', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('createSession', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get session by ID
   */
  async getSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionLifecycle.getSession(sessionId);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('getSession', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('getSession', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Update session
   */
  async updateSession(session: CCV3Session): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionLifecycle.updateSession(session);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('updateSession', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('updateSession', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Delete session and clean up associated context
   */
  async deleteSession(sessionId: string): Promise<ServiceResponse<void>> {
    const startTime = performance.now();

    try {
      // Clean up context first
      await this.contextMessageService.cleanupSession(sessionId);

      const result = await this.sessionLifecycle.deleteSession(sessionId);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('deleteSession', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('deleteSession', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * List sessions
   */
  async listSessions(
    userId?: string,
    status?: 'active' | 'paused' | 'expired'
  ): Promise<ServiceResponse<{ sessions: CCV3Session[]; total: number }>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionLifecycle.listSessions(userId, status);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('listSessions', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('listSessions', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Update lorebook context
   */
  async updateLorebookContext(
    sessionId: string,
    context: Partial<LorebookContext>
  ): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return sessionResult;
      }

      const session = sessionResult.data;

      // Update lorebook context
      session.lorebookContext = {
        ...session.lorebookContext,
        ...context
      };

      const result = await this.sessionLifecycle.updateSession(session);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('updateLorebookContext', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('updateLorebookContext', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Track lorebook activation
   */
  async trackLorebookActivation(
    sessionId: string,
    entry: LorebookEntry
  ): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return sessionResult;
      }

      const session = sessionResult.data;

      // Add to activated entries if not already present
      const existingEntry = session.lorebookContext.activatedEntries.find(e => e.id === entry.id);
      if (!existingEntry) {
        session.lorebookContext.activatedEntries.push(entry);
      }

      // Update trigger count
      const currentCount = session.lorebookContext.triggerCounts.get(entry.id) || 0;
      session.lorebookContext.triggerCounts.set(entry.id, currentCount + 1);
      session.lorebookContext.lastActivatedAt.set(entry.id, new Date());

      const result = await this.sessionLifecycle.updateSession(session);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('trackLorebookActivation', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('trackLorebookActivation', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Mark first greeting as sent
   */
  async markFirstGreetingSent(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return sessionResult;
      }

      const session = sessionResult.data;

      // Mark as sent (you might want to add a flag to the session)
      session.lastActiveAt = new Date();

      const result = await this.sessionLifecycle.updateSession(session);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('markFirstGreetingSent', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('markFirstGreetingSent', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Send first message (character greeting)
   */
  async sendFirstMessage(sessionId: string, content: string): Promise<ServiceResponse<ChatMessage>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = sessionResult.data;
      const result = await this.messageProcessing.sendFirstMessage(session);

      // Update session in lifecycle service
      if (result.success) {
        await this.sessionLifecycle.updateSession(session);
      }

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('sendFirstMessage', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('sendFirstMessage', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Send user message and get AI response using Context layer
   */
  async sendMessage(sessionId: string, userMessage: string): Promise<ServiceResponse<ChatMessage>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = sessionResult.data;

      // Use the new Context-aware message service
      const result = await this.contextMessageService.sendMessage(session, userMessage);

      // Update session in lifecycle service
      if (result.success) {
        await this.sessionLifecycle.updateSession(session);
      }

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('sendMessage', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('sendMessage', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Add message to session
   */
  async addMessage(sessionId: string, message: ChatMessage): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return sessionResult;
      }

      const session = sessionResult.data;
      const result = await this.messageProcessing.addMessage(session, message);

      // Update session in lifecycle service if successful
      if (result.success && result.data) {
        await this.sessionLifecycle.updateSession(result.data);
        return {
          success: true,
          data: result.data
        };
      }

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('addMessage', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('addMessage', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get conversation history
   */
  async getHistory(
    sessionId: string,
    options: {
      limit?: number;
      offset?: number;
      includeSystem?: boolean;
    } = {}
  ): Promise<ServiceResponse<{
    messages: ChatMessage[];
    total: number;
    hasMore: boolean;
  }>> {
    const startTime = performance.now();

    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      const session = sessionResult.data;
      const result = await this.messageProcessing.getHistory(session, options);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('getHistory', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('getHistory', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Cleanup expired sessions
   */
  async cleanupExpiredSessions(): Promise<ServiceResponse<{
    deletedCount: number;
    freedMemory: number;
  }>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionMaintenance.cleanupExpiredSessions();

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('cleanupExpiredSessions', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('cleanupExpiredSessions', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get memory statistics
   */
  async getMemoryStats(): Promise<ServiceResponse<{
    totalSessions: number;
    totalMessages: number;
    memoryUsage: number;
    compressionCount: number;
  }>> {
    return this.sessionMaintenance.manageMemory();
  }

  /**
   * Start auto-expiry monitor
   */
  startAutoExpiryMonitor(intervalMinutes: number = 30): void {
    setInterval(async () => {
      await this.cleanupExpiredSessions();
    }, intervalMinutes * 60 * 1000);
  }

  /**
   * Recover session
   */
  async recoverSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    const startTime = performance.now();

    try {
      const result = await this.sessionMaintenance.recoverSession(sessionId);

      const endTime = performance.now();
      this.performanceMonitor.trackOperation('recoverSession', endTime - startTime);

      return result;
    } catch (error) {
      const endTime = performance.now();
      this.performanceMonitor.trackOperation('recoverSession', endTime - startTime, true);

      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Validate session
   */
  async validateSession(session: CCV3Session): Promise<ServiceResponse<void>> {
    return this.sessionMaintenance.validateSession(session);
  }

  /**
   * Handle expiry
   */
  async handleExpiry(sessionId: string): Promise<ServiceResponse<void>> {
    return this.sessionMaintenance.handleExpiry(sessionId);
  }

  /**
   * Get session statistics
   */
  async getSessionStats(): Promise<ServiceResponse<{
    total: number;
    active: number;
    expired: number;
    totalMessages: number;
    averageMessagesPerSession: number;
  }>> {
    return this.sessionLifecycle.getSessionStats();
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    return this.performanceMonitor.getStats();
  }

  /**
   * Reset performance metrics
   */
  resetPerformanceMetrics(): void {
    this.performanceMonitor.reset();
  }

  /**
   * Get context information for a session
   */
  async getContextInfo(sessionId: string): Promise<{
    contextId?: string;
    tokenUsage?: any;
    activatedLorebook?: any[];
  } | null> {
    return await this.contextMessageService.getContextInfo(sessionId);
  }

  /**
   * Get context layer statistics
   */
  async getContextStatistics(): Promise<{
    contextStats: any;
    characterCacheSize: number;
    activeSessions: number;
  }> {
    return await this.contextMessageService.getStatistics();
  }

  /**
   * Cleanup all contexts (useful for maintenance)
   */
  async cleanupAllContexts(): Promise<void> {
    // Get all sessions and clean up their contexts
    const sessionsResult = await this.listSessions();
    if (sessionsResult.success && sessionsResult.data) {
      for (const session of sessionsResult.data) {
        await this.contextMessageService.cleanupSession(session.id);
      }
    }
  }
}