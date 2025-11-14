/**
 * Message Factory for generating message IDs and creating messages
 */

import { ChatMessage } from '../../types/types';

export class MessageFactory {
  /**
   * Generate unique message ID
   */
  static generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Create user message
   */
  static createUserMessage(content: string): ChatMessage {
    return {
      id: this.generateMessageId(),
      role: 'user',
      content,
      timestamp: new Date(),
    };
  }

  /**
   * Create assistant message
   */
  static createAssistantMessage(content: string, metadata?: any): ChatMessage {
    return {
      id: this.generateMessageId(),
      role: 'assistant',
      content,
      timestamp: new Date(),
      metadata,
    };
  }

  /**
   * Validate message format
   */
  static validateMessage(message: ChatMessage): { success: boolean; error?: string } {
    if (!message.id) {
      return { success: false, error: 'Message ID is required' };
    }

    if (!message.role || !['user', 'assistant', 'system'].includes(message.role)) {
      return { success: false, error: 'Invalid message role' };
    }

    if (!message.content) {
      return { success: false, error: 'Message content is required' };
    }

    if (!message.timestamp) {
      return { success: false, error: 'Message timestamp is required' };
    }

    return { success: true };
  }
}