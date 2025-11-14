/**
 * Session Maintenance Service
 * Handles session cleanup, expiry, recovery, and validation
 */

import { CCV3Session, ServiceResponse } from './types';
import { SessionLifecycleService } from './session-lifecycle-service';

export class SessionMaintenanceService {
  private sessionLifecycle: SessionLifecycleService;
  private readonly SESSION_EXPIRY_DAYS = 30;

  constructor(sessionLifecycle: SessionLifecycleService) {
    this.sessionLifecycle = sessionLifecycle;
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<ServiceResponse<{
    deletedCount: number;
    freedMemory: number;
  }>> {
    try {
      const sessions = this.sessionLifecycle.getAllSessions();
      const expiredSessions = sessions.filter(session => this.isSessionExpired(session));

      let totalMessages = 0;
      for (const session of expiredSessions) {
        totalMessages += session.messages.length;
        this.sessionLifecycle.storeSession(session);
      }

      const memoryFreed = expiredSessions.length * 1024 + totalMessages * 0.5; // Rough estimate

      // Delete expired sessions
      for (const session of expiredSessions) {
        await this.sessionLifecycle.deleteSession(session.id);
      }

      return {
        success: true,
        data: {
          deletedCount: expiredSessions.length,
          freedMemory: memoryFreed
        }
      };

    } catch (error) {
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
   * Manage memory usage
   */
  async manageMemory(): Promise<ServiceResponse<{
    totalSessions: number;
    totalMessages: number;
    memoryUsage: number;
    compressionCount: number;
  }>> {
    try {
      const sessions = this.sessionLifecycle.getAllSessions();
      const totalMessages = sessions.reduce((sum, session) => sum + session.messages.length, 0);
      const compressionCount = sessions.filter(s => s.messages.length > 100).length;

      // Rough memory usage estimate
      const memoryUsage = sessions.length * 1024 + totalMessages * 0.5; // KB

      return {
        success: true,
        data: {
          totalSessions: sessions.length,
          totalMessages,
          memoryUsage,
          compressionCount
        }
      };

    } catch (error) {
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
   * Recover a session from error state
   */
  async recoverSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    try {
      const sessionResult = await this.sessionLifecycle.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `Session '${sessionId}' not found for recovery`
          }
        };
      }

      const session = sessionResult.data;

      // Only attempt recovery for specific error states
      const recoverableStatuses = ['failed', 'corrupted'];
      if (!recoverableStatuses.includes(session.status)) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: `Session status '${session.status}' is not recoverable`
          }
        };
      }

      // Basic recovery steps
      if (session.messages.length === 0 && session.metadata.totalTurns > 0) {
        // Recovery: Reset turn count if no messages exist
        session.metadata.totalTurns = 0;
      }

      // Fix invalid lorebook context
      if (!session.lorebookContext) {
        session.lorebookContext = {
          activatedEntries: [],
          triggerCounts: new Map(),
          lastActivatedAt: new Map()
        };
      }

      // Set status to active
      session.status = 'active';
      session.lastActiveAt = new Date();

      // Update session
      const updateResult = await this.sessionLifecycle.updateSession(session);
      if (!updateResult.success) {
        return updateResult;
      }

      return {
        success: true,
        data: session
      };

    } catch (error) {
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
   * Validate session integrity
   */
  async validateSession(session: CCV3Session): Promise<ServiceResponse<void>> {
    try {
      // Basic validation
      if (!session.id || !session.userId || !session.characterId) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing required session fields'
          }
        };
      }

      // Validate timestamps
      if (session.createdAt > session.lastActiveAt) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid timestamps: createdAt cannot be after lastActiveAt'
          }
        };
      }

      // Validate messages array
      if (!Array.isArray(session.messages)) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Messages must be an array'
          }
        };
      }

      // Validate message sequence
      for (let i = 0; i < session.messages.length - 1; i++) {
        if (session.messages[i].timestamp > session.messages[i + 1].timestamp) {
          return {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Message timestamps must be in chronological order'
            }
          };
        }
      }

      // Validate lorebook context
      if (!session.lorebookContext) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing lorebook context'
          }
        };
      }

      // Validate metadata
      if (!session.metadata) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Missing session metadata'
          }
        };
      }

      // Validate numeric fields
      if (session.metadata.tokensUsed < 0 || session.metadata.totalTurns < 0) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Token usage and turn count must be non-negative'
          }
        };
      }

      return {
        success: true,
        data: undefined
      };

    } catch (error) {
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
   * Handle session expiry
   */
  async handleExpiry(sessionId: string): Promise<ServiceResponse<void>> {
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

      // Mark as expired
      session.status = 'expired';

      // Update session
      const updateResult = await this.sessionLifecycle.updateSession(session);
      if (!updateResult.success) {
        return updateResult;
      }

      // Optionally delete expired sessions immediately
      // await this.sessionLifecycle.deleteSession(sessionId);

      return {
        success: true,
        data: undefined
      };

    } catch (error) {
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
   * Check if session is expired
   */
  isSessionExpired(session: CCV3Session): boolean {
    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() - this.SESSION_EXPIRY_DAYS);
    return session.lastActiveAt < expiryThreshold;
  }

  /**
   * Get maintenance statistics
   */
  async getMaintenanceStats(): Promise<ServiceResponse<{
    recoverableSessions: number;
    invalidSessions: number;
    expiredSessions: number;
    memoryUsage: number;
  }>> {
    try {
      const sessions = this.sessionLifecycle.getAllSessions();

      let recoverableCount = 0;
      let invalidCount = 0;
      let expiredCount = 0;

      for (const session of sessions) {
        // Check expired
        if (this.isSessionExpired(session)) {
          expiredCount++;
        }

        // Check validation
        const validation = await this.validateSession(session);
        if (!validation.success) {
          invalidCount++;

          // Check if recoverable
          if (['failed', 'corrupted'].includes(session.status)) {
            recoverableCount++;
          }
        }
      }

      // Calculate memory usage
      const totalMessages = sessions.reduce((sum, s) => sum + s.messages.length, 0);
      const memoryUsage = sessions.length * 1024 + totalMessages * 0.5;

      return {
        success: true,
        data: {
          recoverableSessions: recoverableCount,
          invalidSessions: invalidCount,
          expiredSessions: expiredCount,
          memoryUsage
        }
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }
}