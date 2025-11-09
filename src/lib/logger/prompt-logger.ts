/**
 * 提示词日志记录器
 * 记录每次发送给LLM的提示词内容，帮助调试和分析对话
 */

import * as fs from 'fs';
import * as path from 'path';
import * as Sentry from '@sentry/nextjs';

export interface PromptLogEntry {
  timestamp: string;
  sessionId: string;
  messageId: string;
  provider: string;
  model: string;
  request: any;  // 原始的ChatRequest对象
  response: any; // 原始的响应对象
  metadata?: Record<string, any>;
}

export class PromptLogger {
  private logFilePath: string;
  private logDir: string;

  constructor(logFileName: string = 'prompts.log') {
    this.logDir = path.join(process.cwd(), 'logs');
    this.logFilePath = path.join(this.logDir, logFileName);

    // 确保日志目录存在
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  /**
   * 记录提示词日志
   */
  async logPrompt(entry: PromptLogEntry): Promise<void> {
    try {
      const logLine = this.formatLogEntry(entry);
      await fs.promises.appendFile(this.logFilePath, logLine + '\n', 'utf8');

      // 同时发送到Sentry
      Sentry.logger.info(
        `AI ${entry.provider} - ${entry.model} (${entry.response?.usage?.total_tokens || 0} tokens)`,
        {
          sessionId: entry.sessionId,
          messageId: entry.messageId,
          model: entry.model,
          tokenCount: entry.response?.usage?.total_tokens || 0,
          request: {
            model: entry.request.model,
            messagesCount: entry.request.messages?.length || 0,
            temperature: entry.request.temperature,
          },
          response: {
            hasUsage: !!entry.response?.usage,
            finishReason: entry.response?.choices?.[0]?.finish_reason,
          }
        }
      );

    } catch (error) {
      console.error('Failed to write prompt log:', error);
      // 将错误发送到Sentry
      Sentry.captureException(error, {
        extra: { sessionId: entry.sessionId, messageId: entry.messageId }
      });
    }
  }

  /**
   * 批量记录提示词日志
   */
  async logPrompts(entries: PromptLogEntry[]): Promise<void> {
    try {
      const logLines = entries.map(entry => this.formatLogEntry(entry)).join('\n') + '\n';
      await fs.promises.appendFile(this.logFilePath, logLines, 'utf8');

      // 批量发送到Sentry
      entries.forEach(entry => {
        Sentry.logger.info(
          `AI ${entry.provider} - ${entry.model} (${entry.response?.usage?.total_tokens || 0} tokens)`,
          {
            sessionId: entry.sessionId,
            messageId: entry.messageId,
            model: entry.model,
            tokenCount: entry.response?.usage?.total_tokens || 0,
          }
        );
      });

    } catch (error) {
      console.error('Failed to write prompt logs:', error);
      Sentry.captureException(error);
    }
  }

  /**
   * 格式化日志条目
   */
  private formatLogEntry(entry: PromptLogEntry): string {
    const timestamp = new Date(entry.timestamp).toISOString();
    const metadataStr = entry.metadata
      ? `\nMetadata: ${JSON.stringify(entry.metadata, null, 2)}`
      : '';

    return [
      '='.repeat(80),
      `[${timestamp}] 会话ID: ${entry.sessionId}`,
      `消息ID: ${entry.messageId}`,
      `AI提供商: ${entry.provider} (模型: ${entry.model})`,
      '',
      '--- Request ---',
      JSON.stringify(entry.request, null, 2),
      '',
      '--- Response ---',
      JSON.stringify(entry.response, null, 2),
      '='.repeat(80),
      metadataStr,
      ''
    ].join('\n');
  }

  /**
   * 获取日志文件路径
   */
  getLogFilePath(): string {
    return this.logFilePath;
  }

  /**
   * 检查日志文件是否存在
   */
  logFileExists(): boolean {
    return fs.existsSync(this.logFilePath);
  }

  /**
   * 获取日志文件大小（字节）
   */
  getLogFileSize(): number {
    if (fs.existsSync(this.logFilePath)) {
      const stats = fs.statSync(this.logFilePath);
      return stats.size;
    }
    return 0;
  }

  /**
   * 清空日志文件
   */
  async clearLog(): Promise<void> {
    try {
      await fs.promises.writeFile(this.logFilePath, '', 'utf8');
    } catch (error) {
      console.error('Failed to clear prompt log:', error);
      throw error;
    }
  }

  /**
   * 读取最近的N条日志记录
   */
  async readRecentLogs(count: number = 50): Promise<string> {
    try {
      if (!fs.existsSync(this.logFilePath)) {
        return '日志文件不存在';
      }

      const content = await fs.promises.readFile(this.logFilePath, 'utf8');
      const lines = content.split('\n');

      if (lines.length <= count * 20) { // 假设每条记录约20行
        return content;
      }

      const startIndex = Math.max(0, lines.length - count * 20);
      return lines.slice(startIndex).join('\n');
    } catch (error) {
      console.error('Failed to read prompt log:', error);
      return '读取日志文件失败';
    }
  }
}

// 导出单例
export const promptLogger = new PromptLogger();
