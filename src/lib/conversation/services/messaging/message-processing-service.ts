/**
 * Message Processing Service
 * Handles message processing, AI interaction, and history management
 */

import { CCV3Session, ChatMessage, ServiceResponse } from '../../types';
import { CCV3PromptRenderer, type RenderContext } from '@/lib/character/ccv3/renderer';
import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { LorebookService } from './lorebook-service';
import { MessageFactory } from './message-service-factory';

export class MessageProcessingService {
  private aiProviderFactory: AIProviderFactory;
  private messageFactory = MessageFactory;
  private lorebookService = LorebookService;
  private readonly MAX_MESSAGES_BEFORE_COMPRESSION = 100;

  constructor() {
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

      // Create greeting message
      const greetingMessage: ChatMessage = {
        id: this.messageFactory.generateMessageId(),
        role: 'assistant',
        content: session.characterCard.data.first_mes || 'Hello!',
        timestamp: new Date()
      };

      // Add to session
      session.messages.push(greetingMessage);
      session.metadata.totalTurns = 1;
      session.lastActiveAt = new Date();

      return {
        success: true,
        data: greetingMessage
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
   * Process user message and generate AI response
   */
  async sendMessage(
    session: CCV3Session,
    userMessage: string
  ): Promise<ServiceResponse<ChatMessage>> {
    try {
      // Create user message
      const userChatMessage: ChatMessage = {
        id: this.messageService.generateMessageId(),
        role: 'user',
        content: userMessage,
        timestamp: new Date()
      };

      // Add user message to session
      session.messages.push(userChatMessage);

      // Prepare render context
      const renderContext: RenderContext = {
        session,
        userMessage,
        renderOptions: {
          includeActivatedLorebook: true,
          includeHistory: true,
          maxHistoryMessages: 50
        }
      };

      // Render prompt using CCV3 renderer
      const renderer = new CCV3PromptRenderer();
      const renderResult = await renderer.render(renderContext);

      if (!renderResult.success || !renderResult.data) {
        return {
          success: false,
          error: {
            code: 'TEMPLATE_ERROR',
            message: renderResult.error?.message || 'Failed to render template',
            details: renderResult.error?.details
          }
        };
      }

      // Call AI provider
      const aiResponse = await this.aiProviderFactory.getProvider('openai').chat([
        {
          role: 'system',
          content: renderResult.data.prompt
        },
        {
          role: 'user',
          content: userMessage
        }
      ], {
        model: session.characterCard.data.system_prompt || 'gpt-3.5-turbo',
        temperature: 0.7,
        maxTokens: 1000
      });

      // Create assistant message
      const assistantMessage: ChatMessage = {
        id: this.messageService.generateMessageId(),
        role: 'assistant',
        content: aiResponse.content,
        timestamp: new Date()
      };

      // Add assistant message to session
      session.messages.push(assistantMessage);

      // Update session metadata
      session.metadata.totalTurns += 1;
      session.metadata.tokensUsed += aiResponse.usage?.total_tokens || 0;
      session.lastActiveAt = new Date();

      // Track lorebook activations
      await this.trackLorebookActivations(session, renderResult.data.activatedLorebook || []);

      // Compress history if needed
      if (session.messages.length > this.MAX_MESSAGES_BEFORE_COMPRESSION) {
        await this.compressHistory(session);
      }

      return {
        success: true,
        data: assistantMessage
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
   * Add message to session
   */
  async addMessage(session: CCV3Session, message: ChatMessage): Promise<ServiceResponse<CCV3Session>> {
    try {
      // Validate message
      const messageValidation = this.messageService.validateMessage(message);
      if (!messageValidation.success) {
        return {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid message format',
            details: messageValidation.error
          }
        };
      }

      // Add message
      session.messages.push(message);
      session.lastActiveAt = new Date();

      // Update stats based on message role
      if (message.role === 'user' || message.role === 'assistant') {
        session.metadata.totalTurns = Math.ceil(session.messages.filter(m => m.role !== 'system').length / 2);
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
   * Get conversation history
   */
  async getHistory(
    session: CCV3Session,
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
    try {
      const { limit = 50, offset = 0, includeSystem = false } = options;

      let messages = [...session.messages];

      // Filter system messages if requested
      if (!includeSystem) {
        messages = messages.filter(m => m.role !== 'system');
      }

      // Sort by timestamp (should already be sorted, but ensure)
      messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

      // Apply pagination
      const total = messages.length;
      const paginatedMessages = messages.slice(offset, offset + limit);
      const hasMore = offset + limit < total;

      return {
        success: true,
        data: {
          messages: paginatedMessages,
          total,
          hasMore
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
   * Compress conversation history
   */
  private async compressHistory(session: CCV3Session): Promise<void> {
    if (session.messages.length < this.MAX_MESSAGES_BEFORE_COMPRESSION) {
      return;
    }

    // Keep system messages and recent messages
    const recentMessages = session.messages.slice(-50);
    const systemMessages = session.messages.filter(m => m.role === 'system');

    // Create summary of older messages
    const olderMessages = session.messages.slice(0, session.messages.length - 50);
    const summary = await this.createHistorySummary(olderMessages);

    // Rebuild message history
    session.messages = [
      ...systemMessages,
      {
        id: this.messageService.generateMessageId(),
        role: 'system',
        content: `[Conversation History Summary]\n${summary}`,
        timestamp: new Date()
      },
      ...recentMessages
    ];
  }

  /**
   * Create summary of conversation history
   */
  private async createHistorySummary(messages: ChatMessage[]): Promise<string> {
    const userMessages = messages.filter(m => m.role === 'user');
    const assistantMessages = messages.filter(m => m.role === 'assistant');

    return `Conversation contains ${userMessages.length} user messages and ${assistantMessages.length} assistant responses. ` +
           `Topics discussed: ${this.extractTopics(messages).join(', ')}. ` +
           `Session started ${messages[0]?.timestamp.toLocaleDateString() || 'recently'}.`;
  }

  /**
   * Extract topics from messages
   */
  private extractTopics(messages: ChatMessage[]): string[] {
    // Simple topic extraction - could be enhanced with NLP
    const topics: string[] = [];
    const allText = messages.map(m => m.content).join(' ').toLowerCase();

    // Common conversation topics
    const topicKeywords = [
      'character', 'story', 'world', 'lore', 'background',
      'personality', 'appearance', 'skills', 'abilities',
      'relationship', 'emotion', 'feeling', 'thought'
    ];

    topicKeywords.forEach(keyword => {
      if (allText.includes(keyword)) {
        topics.push(keyword);
      }
    });

    return topics.slice(0, 5); // Limit to top 5 topics
  }

  /**
   * Track lorebook activations
   */
  private async trackLorebookActivations(
    session: CCV3Session,
    activatedLorebook: any[]
  ): Promise<void> {
    for (const activation of activatedLorebook) {
      const entry = session.lorebookContext.activatedEntries.find(
        e => e.id === activation.entryId
      );

      if (entry) {
        // Update trigger count
        const currentCount = session.lorebookContext.triggerCounts.get(entry.id) || 0;
        session.lorebookContext.triggerCounts.set(entry.id, currentCount + 1);
        session.lorebookContext.lastActivatedAt.set(entry.id, new Date());
        session.metadata.lorebookInjectionCount++;
      }
    }
  }
}