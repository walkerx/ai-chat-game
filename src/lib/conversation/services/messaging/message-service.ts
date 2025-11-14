/**
 * CCV3 - Message Service
 * 消息处理服务 - 封装消息相关逻辑
 */

import { ChatMessage } from '../../types/types';

export class MessageService {
  /**
   * 创建用户消息
   */
  static createUserMessage(content: string): ChatMessage {
    return {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      role: 'user',
      content,
      timestamp: new Date(),
    };
  }

  /**
   * 创建助手消息
   */
  static createAssistantMessage(content: string, metadata?: any): ChatMessage {
    return {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      role: 'assistant',
      content,
      timestamp: new Date(),
      metadata,
    };
  }

  /**
   * 创建系统消息
   */
  static createSystemMessage(content: string, metadata?: any): ChatMessage {
    return {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      role: 'system',
      content,
      timestamp: new Date(),
      metadata,
    };
  }

  /**
   * 添加消息到会话
   */
  static addMessageToSession(session: any, message: ChatMessage): void {
    session.messages.push(message);
    session.lastActiveAt = new Date();
    session.metadata.totalMessages += 1;

    // 更新token使用量
    if (message.metadata?.tokenCount) {
      session.metadata.tokenUsage += message.metadata.tokenCount;
    }
  }

  /**
   * 构建消息历史用于上下文
   */
  static buildMessageHistory(messages: ChatMessage[]): string[] {
    return messages.map(m => `${m.role}: ${m.content}`);
  }

  /**
   * 压缩历史消息
   */
  static compressHistory(messages: ChatMessage[], maxMessages: number = 20): {
    summary: ChatMessage;
    recent: ChatMessage[];
  } {
    if (messages.length <= maxMessages) {
      throw new Error('History compression not needed - message count within limit');
    }

    const recent = messages.slice(-maxMessages);
    const older = messages.slice(0, -maxMessages);

    // 创建摘要
    const userCount = older.filter(m => m.role === 'user').length;
    const assistantCount = older.filter(m => m.role === 'assistant').length;

    const summaryContent = `Previous conversation (${older.length} messages: ${userCount} user, ${assistantCount} assistant): [compressed for brevity]`;

    const summary: ChatMessage = {
      id: `summary_${Date.now()}`,
      role: 'system',
      content: summaryContent,
      timestamp: new Date(),
      metadata: { isSummary: true },
    };

    return { summary, recent };
  }

  /**
   * 计算消息统计
   */
  static getMessageStats(messages: ChatMessage[]): {
    total: number;
    user: number;
    assistant: number;
    system: number;
    totalTokens: number;
  } {
    const stats = {
      total: messages.length,
      user: messages.filter(m => m.role === 'user').length,
      assistant: messages.filter(m => m.role === 'assistant').length,
      system: messages.filter(m => m.role === 'system').length,
      totalTokens: 0,
    };

    // 计算总token数
    for (const message of messages) {
      if (message.metadata?.tokenCount) {
        stats.totalTokens += message.metadata.tokenCount;
      }
    }

    return stats;
  }

  /**
   * 验证消息完整性
   */
  static validateMessage(message: ChatMessage): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!message.id) errors.push('Message ID is required');
    if (!message.role || !['user', 'assistant', 'system'].includes(message.role)) {
      errors.push('Message role must be user, assistant, or system');
    }
    if (!message.content || message.content.trim().length === 0) {
      errors.push('Message content cannot be empty');
    }
    if (!message.timestamp) {
      errors.push('Message timestamp is required');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}
