/**
 * Session Lifecycle Service
 * Handles session creation, persistence, and basic lifecycle operations
 */

import { CCV3Session, CreateSessionRequest, ServiceResponse } from '../../types';
import { ccv3SessionSchema } from '@/lib/character/schemas';
import { CharacterService } from '@/lib/character/service';

export class SessionLifecycleService {
  private sessionStore: Map<string, CCV3Session> = new Map();
  private characterService: CharacterService;
  private readonly SESSION_EXPIRY_DAYS = 30;

  constructor(characterService: CharacterService) {
    this.characterService = characterService;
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

      const session: CCV3Session = {
        id: sessionId,
        userId: request.userId,
        characterId: request.characterId,
        status: 'active',
        createdAt: now,
        lastActiveAt: now,
        messages: [],
        metadata: {
          tokenUsage: 0,
          totalMessages: 0
        },
        lorebookContext: {
          availableEntries: [],
          activeEntries: [],
          triggerCounts: {},
          lastActivatedAt: {}
        }
      };

      // Validate session structure
      const validationResult = ccv3SessionSchema.safeParse(session);
      if (!validationResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_FAILED',
            message: 'Invalid session structure created',
            details: validationResult.error.issues
          }
        };
      }

      this.sessionStore.set(sessionId, session);

      return {
        success: true,
        data: session
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      };
    }
  }

  /**
   * Get session by ID
   */
  async getSession(sessionId: string): Promise<ServiceResponse<CCV3Session>> {
    try {
      const session = this.sessionStore.get(sessionId);

      if (!session) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      return {
        success: true,
        data: session
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Update session in storage
   */
  async updateSession(session: CCV3Session): Promise<ServiceResponse<CCV3Session>> {
    try {
      const existingSession = this.sessionStore.get(session.id);
      if (!existingSession) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${session.id}' not found`
          }
        };
      }

      // Update last active timestamp
      session.lastActiveAt = new Date();

      // Validate session structure
      const validationResult = ccv3SessionSchema.safeParse(session);
      if (!validationResult.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid session structure',
            details: validationResult.error.issues
          }
        };
      }

      this.sessionStore.set(session.id, session);

      return {
        success: true,
        data: session
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Delete session
   */
  async deleteSession(sessionId: string): Promise<ServiceResponse<void>> {
    try {
      const exists = this.sessionStore.has(sessionId);
      if (!exists) {
        return {
          success: false,
          error: {
            code: 'SESSION_NOT_FOUND',
            message: `Session '${sessionId}' not found`
          }
        };
      }

      this.sessionStore.delete(sessionId);

      return {
        success: true,
        data: undefined
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * List sessions with optional filtering
   */
  async listSessions(
    userId?: string,
    status?: 'active' | 'paused' | 'expired'
  ): Promise<ServiceResponse<{ sessions: CCV3Session[]; total: number }>> {
    try {
      let sessions = Array.from(this.sessionStore.values());

      // Apply filters
      if (userId) {
        sessions = sessions.filter(session => session.userId === userId);
      }

      if (status) {
        if (status === 'expired') {
          const expiredThreshold = new Date();
          expiredThreshold.setDate(expiredThreshold.getDate() - this.SESSION_EXPIRY_DAYS);
          sessions = sessions.filter(session => session.lastActiveAt < expiredThreshold);
        } else {
          sessions = sessions.filter(session => session.status === status);
        }
      }

      // Sort by last active descending
      sessions.sort((a, b) => b.lastActiveAt.getTime() - a.lastActiveAt.getTime());

      return {
        success: true,
        data: {
          sessions,
          total: sessions.length
        }
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Generate unique session ID
   */
  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 15);
    return `ccv3_${timestamp}_${random}`;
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
   * Get session statistics
   */
  async getSessionStats(): Promise<ServiceResponse<{
    total: number;
    active: number;
    expired: number;
    totalMessages: number;
    averageMessagesPerSession: number;
  }>> {
    try {
      const sessions = Array.from(this.sessionStore.values());
      const expiredThreshold = new Date();
      expiredThreshold.setDate(expiredThreshold.getDate() - this.SESSION_EXPIRY_DAYS);

      const activeSessions = sessions.filter(s => !this.isSessionExpired(s));
      const expiredSessions = sessions.filter(s => this.isSessionExpired(s));
      const totalMessages = sessions.reduce((sum, s) => sum + s.messages.length, 0);

      return {
        success: true,
        data: {
          total: sessions.length,
          active: activeSessions.length,
          expired: expiredSessions.length,
          totalMessages,
          averageMessagesPerSession: sessions.length > 0 ? totalMessages / sessions.length : 0
        }
      };

    } catch (error) {
      return {
        success: false,
        error: {
          code: 'LOAD_SESSION_FAILED',
          message: error instanceof Error ? error.message : 'Unknown error'
        }
      };
    }
  }

  /**
   * Get all sessions (for internal use)
   */
  getAllSessions(): CCV3Session[] {
    return Array.from(this.sessionStore.values());
  }

  /**
   * Store session directly (for internal use)
   */
  storeSession(session: CCV3Session): void {
    this.sessionStore.set(session.id, session);
  }
}