/**
 * Context-aware Message Processing Service
 *
 * This service delegates prompt rendering and lorebook activation to the Context layer,
 * following our refactored architecture where Conversation focuses on session management
 * and Context handles dynamic rendering.
 */

import { CCV3Session, ChatMessage, ServiceResponse } from '../../types';
import { IContextManager, IDynamicContext, CreateContextRequest, ContextUpdates } from '@/lib/context';
import { CCV3CoreEngine, ParsedCharacter } from '@/lib/core/ccv3';
import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { IChatMessage, ICharacter } from '@/lib/shared';
import { MessageFactory } from './message-service-factory';

/**
 * Context-aware Message Processing Service
 * Delegates dynamic rendering to Context layer while focusing on session management
 */
export class ContextMessageService {
  private aiProviderFactory: AIProviderFactory;
  private messageFactory = MessageFactory;
  private contextManager: IContextManager;
  private ccv3CoreEngine: CCV3CoreEngine;

  // Cache for parsed characters to avoid re-parsing
  private characterCache: Map<string, ParsedCharacter> = new Map();

  // Session to context mapping
  private sessionContextMap: Map<string, string> = new Map();

  constructor(contextManager: IContextManager, ccv3CoreEngine: CCV3CoreEngine) {
    this.contextManager = contextManager;
    this.ccv3CoreEngine = ccv3CoreEngine;
    this.aiProviderFactory = new AIProviderFactory();
  }

  /**
   * Send the first message (character greeting)
   */
  async sendFirstMessage(session: CCV3Session): Promise<ServiceResponse<ChatMessage>> {
    try {
      if (session.messages.length > 0) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Session already has messages'
          }
        };
      }

      // Get or create context for this session
      const context = await this.getOrCreateContext(session);
      if (!context) {
        return {
          success: false,
          error: {
            code: 'CONTEXT_ERROR',
            message: 'Failed to create or retrieve context for session'
          }
        };
      }

      // Create greeting message
      const greetingMessage: ChatMessage = {
        id: this.messageFactory.generateMessageId(),
        role: 'assistant',
        content: session.characterCard.data.first_mes || 'Hello!',
        timestamp: new Date(),
        metadata: {
          contextId: context.id,
          model: 'gpt-3.5-turbo',
          temperature: 0.7
        }
      };

      // Add to session
      session.messages.push(greetingMessage);
      session.metadata.totalTurns = 1;
      session.lastActiveAt = new Date();

      // Update context with greeting
      await this.contextManager.updateContext(context.id, {
        messageHistory: this.convertToIChatMessages(session.messages),
        turnCount: 1
      });

      return {
        success: true,
        data: greetingMessage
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
   * Process user message and generate AI response using Context layer
   */
  async sendMessage(
    session: CCV3Session,
    userMessage: string
  ): Promise<ServiceResponse<ChatMessage>> {
    try {
      // Get or create context for this session
      let context = await this.getOrCreateContext(session);
      if (!context) {
        return {
          success: false,
          error: {
            code: 'CONTEXT_ERROR',
            message: 'Failed to create or retrieve context for session'
          }
        };
      }

      // Create user message
      const userChatMessage: ChatMessage = {
        id: this.messageFactory.generateMessageId(),
        role: 'user',
        content: userMessage,
        timestamp: new Date(),
        metadata: {
          contextId: context.id
        }
      };

      // Add user message to session
      session.messages.push(userChatMessage);

      // Update context with user message and history
      context = await this.contextManager.updateContext(context.id, {
        userMessage,
        messageHistory: this.convertToIChatMessages(session.messages),
        turnCount: session.messages.filter(m => m.role === 'user').length
      });

      // Render prompt using Context layer
      const renderedPrompt = await this.contextManager.renderPrompt(context.id, 'chat_response');

      // Call AI provider with rendered prompt
      const aiResponse = await this.aiProviderFactory.getProvider('openai').chat([
        {
          role: 'system',
          content: 'You are an AI assistant participating in a role-play conversation. Stay in character and respond naturally.',
        },
        {
          role: 'user',
          content: renderedPrompt.content
        }
      ], {
        model: 'gpt-3.5-turbo',
        temperature: 0.7,
        maxTokens: 1000
      });

      // Create AI response message
      const aiChatMessage: ChatMessage = {
        id: this.messageFactory.generateMessageId(),
        role: 'assistant',
        content: aiResponse.content,
        timestamp: new Date(),
        metadata: {
          contextId: context.id,
          model: 'gpt-3.5-turbo',
          temperature: 0.7,
          tokenCount: renderedPrompt.tokenCount,
          renderTime: renderedPrompt.renderTime,
          lorebookReferences: renderedPrompt.lorebookActivated
        }
      };

      // Add AI response to session
      session.messages.push(aiChatMessage);
      session.metadata.totalTurns += 1;
      session.lastActiveAt = new Date();

      // Update context with AI response
      await this.contextManager.updateContext(context.id, {
        messageHistory: this.convertToIChatMessages(session.messages),
        turnCount: session.messages.filter(m => m.role === 'user').length
      });

      return {
        success: true,
        data: aiChatMessage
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
   * Get context information for a session
   */
  async getContextInfo(sessionId: string): Promise<{
    contextId?: string;
    tokenUsage?: any;
    activatedLorebook?: any[];
  } | null> {
    const contextId = this.sessionContextMap.get(sessionId);
    if (!contextId) {
      return null;
    }

    try {
      const context = await this.contextManager.getContext(contextId);
      if (!context) {
        return null;
      }

      const [tokenUsage, activatedLorebook] = await Promise.all([
        this.contextManager.getTokenUsage(contextId),
        this.contextManager.getActiveLorebook(contextId)
      ]);

      return {
        contextId,
        tokenUsage,
        activatedLorebook
      };
    } catch (error) {
      console.error('Failed to get context info:', error);
      return null;
    }
  }

  /**
   * Clean up context when session is deleted
   */
  async cleanupSession(sessionId: string): Promise<void> {
    const contextId = this.sessionContextMap.get(sessionId);
    if (contextId) {
      try {
        await this.contextManager.destroyContext(contextId);
        this.sessionContextMap.delete(sessionId);
      } catch (error) {
        console.error('Failed to cleanup context for session:', sessionId, error);
      }
    }
  }

  /**
   * Get performance statistics
   */
  async getStatistics(): Promise<{
    contextStats: any;
    characterCacheSize: number;
    activeSessions: number;
  }> {
    const contextStats = this.contextManager.getStatistics?.() || {
      totalContexts: 0,
      activeContexts: 0,
      totalRenders: 0,
      averageRenderTime: 0,
      cacheHitRate: 0
    };

    return {
      contextStats,
      characterCacheSize: this.characterCache.size,
      activeSessions: this.sessionContextMap.size
    };
  }

  // Private helper methods

  private async getOrCreateContext(session: CCV3Session): Promise<IDynamicContext | null> {
    // Check if we already have a context for this session
    const existingContextId = this.sessionContextMap.get(session.id);
    if (existingContextId) {
      const context = await this.contextManager.getContext(existingContextId);
      if (context) {
        return context;
      }
    }

    // Parse character data (with caching)
    let parsedCharacter = this.characterCache.get(session.characterCard.id);
    if (!parsedCharacter) {
      try {
        parsedCharacter = await this.ccv3CoreEngine.parseCharacter(session.characterCard);
        this.characterCache.set(session.characterCard.id, parsedCharacter);
      } catch (error) {
        console.error('Failed to parse character:', error);
        return null;
      }
    }

    // Create new context
    try {
      const createContextRequest: CreateContextRequest = {
        sessionId: session.id,
        characterId: session.characterId,
        characterData: parsedCharacter.character,
        lorebookEntries: parsedCharacter.lorebookEntries,
        tokenBudget: 2000, // Default token budget
        initialVariables: new Map([
          ['character_name', parsedCharacter.character.name],
          ['session_start', session.createdAt.toISOString()],
          ['current_date', new Date().toISOString()]
        ])
      };

      const context = await this.contextManager.createContext(createContextRequest);
      this.sessionContextMap.set(session.id, context.id);

      return context;
    } catch (error) {
      console.error('Failed to create context:', error);
      return null;
    }
  }

  private convertToIChatMessages(messages: ChatMessage[]): IChatMessage[] {
    return messages.map(msg => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      timestamp: msg.timestamp,
      metadata: msg.metadata
    }));
  }
}