// Constants moved inline for simplification

export interface ChatRequest {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  sessionId?: string; // 用于日志记录
}

export interface ChatResponse {
  content: string;
  usage?: {
    prompt: number;
    completion: number;
    total: number;
  };
  finishReason?: string;
}

export interface StreamChunk {
  content: string;
  delta: string;
}

export interface AIProvider {
  id: string;
  name: string;
  chat(request: ChatRequest): Promise<ChatResponse>;
  stream(request: ChatRequest): AsyncIterable<StreamChunk>;
  estimateCost(promptTokens: number, completionTokens: number): number;
}

/**
 * AI提供商抽象基类
 */
export abstract class BaseAIProvider implements AIProvider {
  abstract id: string;
  abstract name: string;

  abstract chat(request: ChatRequest): Promise<ChatResponse>;
  abstract stream(request: ChatRequest): AsyncIterable<StreamChunk>;
  abstract estimateCost(promptTokens: number, completionTokens: number): number;

  /**
   * 重试机制
   */
  protected async withRetry<T>(
    operation: () => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000
  ): Promise<T> {
    let lastError: Error = new Error('Unknown error');

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');

        if (attempt === maxRetries) {
          break;
        }

        // 指数退避
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, attempt - 1)));
      }
    }

    throw lastError;
  }

  /**
   * 错误分类和处理
   */
  protected classifyError(error: any): 'network' | 'rate_limit' | 'quota' | 'invalid_request' | 'unknown' {
    const message = error.message?.toLowerCase() || '';

    if (message.includes('network') || message.includes('fetch')) {
      return 'network';
    }
    if (message.includes('rate limit') || message.includes('too many requests')) {
      return 'rate_limit';
    }
    if (message.includes('quota') || message.includes('billing')) {
      return 'quota';
    }
    if (message.includes('invalid') || message.includes('parameter')) {
      return 'invalid_request';
    }

    return 'unknown';
  }
}
