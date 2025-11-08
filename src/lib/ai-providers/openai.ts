import OpenAI from 'openai';
import { BaseAIProvider, ChatRequest, ChatResponse, StreamChunk } from './base';
import { AI } from '../constants';

export class OpenAIProvider extends BaseAIProvider {
  id = 'openai';
  name = 'OpenAI GPT-4';
  private client: OpenAI;
  private costPerToken = {
    'gpt-4': { prompt: 0.00003, completion: 0.00006 },
    'gpt-4-turbo': { prompt: 0.00001, completion: 0.00003 },
    'gpt-3.5-turbo': { prompt: 0.0000005, completion: 0.0000015 },
  };

  constructor(apiKey?: string, baseURL?: string) {
    super();

    if (!apiKey && !process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not provided');
    }

    // 支持自定义baseURL（用于自托管或代理）
    const customBaseURL = baseURL || process.env.OPENAI_BASE_URL;

    this.client = new OpenAI({
      apiKey: apiKey || process.env.OPENAI_API_KEY,
      ...(customBaseURL && { baseURL: customBaseURL }),
    });
  }

  async chat(request: ChatRequest): Promise<ChatResponse> {
    return this.withRetry(async () => {
      const response = await this.client.chat.completions.create({
        model: request.model || 'deepseek-v3-1-250821',
        messages: request.messages,
        temperature: request.temperature ?? 0.7,
        max_tokens: request.maxTokens ?? AI.ALTERNATIVE_MAX_TOKENS,
        top_p: request.topP ?? 1,
      });

      const choice = response.choices[0];
      if (!choice) {
        throw new Error('No response from OpenAI');
      }

      return {
        content: choice.message.content || '',
        usage: response.usage ? {
          prompt: response.usage.prompt_tokens,
          completion: response.usage.completion_tokens,
          total: response.usage.total_tokens,
        } : undefined,
        finishReason: choice.finish_reason,
      };
    });
  }

  async *stream(request: ChatRequest): AsyncIterable<StreamChunk> {
    const stream = await this.client.chat.completions.create({
      model: request.model || 'deepseek-v3-1-250821',
      messages: request.messages,
      temperature: request.temperature ?? 0.7,
      max_tokens: request.maxTokens ?? 1000,
      top_p: request.topP ?? 1,
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        yield {
          content,
          delta: content,
        };
      }
    }
  }

  estimateCost(promptTokens: number, completionTokens: number): number {
    // 默认使用 deepseek-v3-1-250821
    const model = 'deepseek-v3-1-250821';
    const costs = this.costPerToken[model as keyof typeof this.costPerToken] || this.costPerToken['gpt-4'];

    return promptTokens * costs.prompt + completionTokens * costs.completion;
  }
}
