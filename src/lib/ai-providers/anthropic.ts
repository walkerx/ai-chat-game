import Anthropic from '@anthropic-ai/sdk';
import { BaseAIProvider, ChatRequest, ChatResponse, StreamChunk } from './base';
import { AI } from '../constants';

export class AnthropicProvider extends BaseAIProvider {
  id = 'anthropic';
  name = 'Anthropic Claude';
  private client: Anthropic;
  private costPerToken = {
    'claude-3-opus': { prompt: 0.000015, completion: 0.000075 },
    'claude-3-sonnet': { prompt: 0.000003, completion: 0.000015 },
    'claude-3-haiku': { prompt: 0.00000025, completion: 0.00000125 },
  };

  constructor(apiKey?: string) {
    super();

    if (!apiKey && !process.env.ANTHROPIC_API_KEY) {
      throw new Error('Anthropic API key not provided');
    }

    this.client = new Anthropic({
      apiKey: apiKey || process.env.ANTHROPIC_API_KEY,
    });
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    return this.withRetry(async () => {
      // 转换格式：OpenAI -> Anthropic
      const systemMessage = request.messages.find(m => m.role === 'system');
      const conversationMessages = request.messages.filter(m => m.role !== 'system');

      const response = await this.client.messages.create({
        model: request.model || 'claude-3-sonnet-20240229',
        system: systemMessage?.content || '',
        messages: conversationMessages.map(msg => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content as string,
        })),
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? AI.ALTERNATIVE_MAX_TOKENS,
      });

      const content = response.content[0];
      if (!content || content.type !== 'text') {
        throw new Error('Invalid response from Anthropic');
      }

      return {
        content: content.text,
        usage: response.usage ? {
          prompt: response.usage.input_tokens,
          completion: response.usage.output_tokens,
          total: response.usage.input_tokens + response.usage.output_tokens,
        } : undefined,
        finishReason: response.stop_reason || undefined,
      };
    });
  }

  async *stream(request: ChatRequest): AsyncIterable<StreamChunk> {
    // Anthropic支持流式响应
    const systemMessage = request.messages.find(m => m.role === 'system');
    const conversationMessages = request.messages.filter(m => m.role !== 'system');

    const stream = await this.client.messages.create({
      model: request.model || 'claude-3-sonnet-20240229',
      system: systemMessage?.content || '',
      messages: conversationMessages.map(msg => ({
        role: msg.role as 'user' | 'assistant',
        content: msg.content as string,
      })),
      temperature: request.temperature ?? 0.7,
      max_tokens: request.maxTokens ?? 1000,
      stream: true,
    });

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta' && chunk.delta.type === 'text_delta') {
        yield {
          content: chunk.delta.text,
          delta: chunk.delta.text,
        };
      }
    }
  }

  estimateCost(promptTokens: number, completionTokens: number): number {
    // 默认使用 claude-3-sonnet
    const model = 'claude-3-sonnet';
    const costs = this.costPerToken[model as keyof typeof this.costPerToken] || this.costPerToken['claude-3-sonnet'];

    return promptTokens * costs.prompt + completionTokens * costs.completion;
  }
}
