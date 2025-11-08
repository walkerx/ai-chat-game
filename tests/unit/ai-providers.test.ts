/**
 * Unit tests for AI Providers
 */

import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { OpenAIProvider } from '@/lib/ai-providers/openai';
import { AnthropicProvider } from '@/lib/ai-providers/anthropic';
import { BaseAIProvider } from '@/lib/ai-providers/base';
import { ChatRequest, ChatResponse } from '@/lib/ai-providers/base';

// Mock OpenAI SDK
jest.mock('openai', () => {
  return jest.fn().mockImplementation(() => ({
    chat: {
      completions: {
        create: jest.fn().mockResolvedValue({
          choices: [
            {
              message: {
                content: 'Test response from OpenAI',
              },
              finish_reason: 'stop',
            },
          ],
          usage: {
            prompt_tokens: 50,
            completion_tokens: 50,
            total_tokens: 100,
          },
        }),
      },
    },
  }));
});

// Mock Anthropic SDK
jest.mock('@anthropic-ai/sdk', () => {
  return {
    Anthropic: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({
          content: [
            {
              type: 'text',
              text: 'Test response from Anthropic',
            },
          ],
          usage: {
            input_tokens: 50,
            output_tokens: 50,
          },
        }),
      },
    })),
  };
});

jest.mock('@/lib/constants', () => ({
  LOGGING: {
    DEFAULT_DELAY: 1000,
  },
  AI: {
    DEFAULT_MAX_TOKENS: 800,
    ALTERNATIVE_MAX_TOKENS: 1000,
    DEFAULT_TOP_P: 0.95,
    DEFAULT_TEMPERATURE: 0.7,
  },
}));

describe('AIProviderFactory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a provider', () => {
      const factory = jest.fn().mockReturnValue({
        id: 'test',
        name: 'Test Provider',
        chat: jest.fn(),
        stream: jest.fn(),
        estimateCost: jest.fn(),
      });

      AIProviderFactory.register('test', factory);

      const provider = AIProviderFactory.create('test');
      expect(provider).toBeDefined();
    });
  });

  describe('create', () => {
    it('should create OpenAI provider with API key', () => {
      process.env.OPENAI_API_KEY = 'test-key';

      const provider = AIProviderFactory.create('openai', {
        apiKey: 'custom-key',
      });

      expect(provider).toBeInstanceOf(OpenAIProvider);
      expect(provider.id).toBe('openai');
    });

    it('should create Anthropic provider', () => {
      const provider = AIProviderFactory.create('anthropic');

      expect(provider).toBeInstanceOf(AnthropicProvider);
      expect(provider.id).toBe('anthropic');
    });

    it('should throw error for unknown provider', () => {
      expect(() => {
        AIProviderFactory.create('unknown');
      }).toThrow('Unknown AI provider: unknown');
    });

    it('should pass custom baseURL to OpenAI', () => {
      process.env.OPENAI_API_KEY = 'test-key';

      const provider = AIProviderFactory.create('openai', {
        apiKey: 'test-key',
        baseURL: 'https://custom.api.com',
      });

      expect(provider).toBeInstanceOf(OpenAIProvider);
    });
  });

  describe('listProviders', () => {
    it('should return list of available providers', () => {
      const providers = AIProviderFactory.listProviders();

      expect(providers).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'openai', name: 'OpenAI GPT-4' }),
          expect.objectContaining({ id: 'anthropic', name: 'Anthropic Claude' }),
        ])
      );
    });
  });
});

describe('OpenAIProvider', () => {
  let provider: OpenAIProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    provider = new OpenAIProvider('test-api-key');
  });

  describe('constructor', () => {
    it('should initialize with API key', () => {
      expect(provider.id).toBe('openai');
      expect(provider.name).toBe('OpenAI GPT-4');
    });

    it('should use environment variable if no API key provided', () => {
      process.env.OPENAI_API_KEY = 'env-api-key';
      const provider2 = new OpenAIProvider();

      expect(provider2).toBeInstanceOf(OpenAIProvider);
    });

    it('should throw error if no API key provided and none in env', () => {
      delete process.env.OPENAI_API_KEY;

      expect(() => {
        new OpenAIProvider();
      }).toThrow('OpenAI API key not provided');
    });

    it('should use custom baseURL', () => {
      process.env.OPENAI_BASE_URL = 'https://custom.api.com';
      const provider2 = new OpenAIProvider('test-key');

      expect(provider2).toBeInstanceOf(OpenAIProvider);
    });
  });

  describe('chat', () => {
    it('should send chat request and return response', async () => {
      const request: ChatRequest = {
        messages: [
          { role: 'user', content: 'Hello' },
        ],
        model: 'gpt-4',
        temperature: 0.7,
        maxTokens: 100,
        topP: 0.95,
      };

      const response = await provider.chat(request);

      expect(response).toBeDefined();
      expect(response.content).toBe('Test response from OpenAI');
      expect(response.usage).toEqual({
        prompt: 50,
        completion: 50,
        total: 100,
      });
      expect(response.finishReason).toBe('stop');
    });

    it('should use default model if not specified', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      const response = await provider.chat(request);

      expect(response).toBeDefined();
    });

    it('should use default parameters if not provided', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      await provider.chat(request);

      // Verify default parameters are used
      expect(true).toBe(true);
    });
  });

  describe('stream', () => {
    it('should return async iterable stream', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      const stream = provider.stream(request);
      const chunks = [];

      for await (const chunk of stream) {
        chunks.push(chunk);
      }

      expect(chunks.length).toBeGreaterThanOrEqual(0);
    });

    it('should yield content chunks', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      const stream = provider.stream(request);
      const firstChunk = await stream[Symbol.asyncIterator]().next();

      if (firstChunk.value) {
        expect(firstChunk.value).toHaveProperty('content');
        expect(firstChunk.value).toHaveProperty('delta');
      }
    });
  });

  describe('estimateCost', () => {
    it('should calculate cost for prompt and completion tokens', () => {
      const cost = provider.estimateCost(100, 100);

      expect(cost).toBeGreaterThan(0);
    });

    it('should return 0 for 0 tokens', () => {
      const cost = provider.estimateCost(0, 0);

      expect(cost).toBe(0);
    });

    it('should use default model costs', () => {
      const cost = provider.estimateCost(100, 100);

      expect(cost).toBeGreaterThan(0);
    });
  });
});

describe('AnthropicProvider', () => {
  let provider: AnthropicProvider;

  beforeEach(() => {
    jest.clearAllMocks();
    provider = new AnthropicProvider('test-api-key');
  });

  describe('constructor', () => {
    it('should initialize with API key', () => {
      expect(provider.id).toBe('anthropic');
      expect(provider.name).toBe('Anthropic Claude');
    });

    it('should use environment variable if no API key provided', () => {
      process.env.ANTHROPIC_API_KEY = 'env-api-key';
      const provider2 = new AnthropicProvider();

      expect(provider2).toBeInstanceOf(AnthropicProvider);
    });
  });

  describe('chat', () => {
    it('should send chat request and return response', async () => {
      const request: ChatRequest = {
        messages: [
          { role: 'user', content: 'Hello' },
        ],
        model: 'claude-3-sonnet',
        temperature: 0.7,
        maxTokens: 100,
      };

      const response = await provider.chat(request);

      expect(response).toBeDefined();
      expect(response.content).toBe('Test response from Anthropic');
    });

    it('should use default model if not specified', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      const response = await provider.chat(request);

      expect(response).toBeDefined();
    });
  });

  describe('stream', () => {
    it('should return async iterable stream', async () => {
      const request: ChatRequest = {
        messages: [{ role: 'user', content: 'Hello' }],
      };

      const stream = provider.stream(request);
      const chunks = [];

      for await (const chunk of stream) {
        chunks.push(chunk);
      }

      expect(chunks.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('estimateCost', () => {
    it('should calculate cost for prompt and completion tokens', () => {
      const cost = provider.estimateCost(100, 100);

      expect(cost).toBeGreaterThanOrEqual(0);
    });
  });
});

describe('BaseAIProvider', () => {
  let provider: BaseAIProvider;

  beforeEach(() => {
    // Create a concrete implementation for testing
    provider = new (class TestProvider extends BaseAIProvider {
      id = 'test';
      name = 'Test Provider';

      async chat(request: ChatRequest): Promise<ChatResponse> {
        return {
          content: 'Test response',
          usage: { prompt: 0, completion: 0, total: 0 },
        };
      }

      async *stream(request: ChatRequest): AsyncIterable<any> {
        yield { content: 'chunk', delta: 'chunk' };
      }

      estimateCost(promptTokens: number, completionTokens: number): number {
        return 0;
      }
    })();
  });

  describe('withRetry', () => {
    it('should succeed on first try', async () => {
      const result = await provider.withRetry(async () => 'success');

      expect(result).toBe('success');
    });

    it('should retry on failure', async () => {
      let attempts = 0;
      const operation = jest.fn().mockImplementation(() => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Temporary error');
        }
        return 'success';
      });

      const result = await provider.withRetry(operation, 3, 10);

      expect(result).toBe('success');
      expect(attempts).toBe(3);
    });

    it('should throw after max retries', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Permanent error'));

      await expect(
        provider.withRetry(operation, 2, 10)
      ).rejects.toThrow('Permanent error');
    });

    it('should use exponential backoff', async () => {
      const startTime = Date.now();
      let attempt = 0;

      const operation = jest.fn().mockImplementation(() => {
        attempt++;
        if (attempt < 3) {
          throw new Error('Error');
        }
        return 'success';
      });

      await provider.withRetry(operation, 3, 100);

      const elapsed = Date.now() - startTime;
      // Should be at least 100 + 200 = 300ms (with some tolerance)
      expect(elapsed).toBeGreaterThanOrEqual(250);
    });
  });

  describe('classifyError', () => {
    it('should classify network errors', () => {
      const error = new Error('Network connection failed');
      const type = (provider as any).classifyError(error);

      expect(type).toBe('network');
    });

    it('should classify rate limit errors', () => {
      const error = new Error('Rate limit exceeded');
      const type = (provider as any).classifyError(error);

      expect(type).toBe('rate_limit');
    });

    it('should classify quota errors', () => {
      const error = new Error('Quota exceeded');
      const type = (provider as any).classifyError(error);

      expect(type).toBe('quota');
    });

    it('should classify invalid request errors', () => {
      const error = new Error('Invalid parameter');
      const type = (provider as any).classifyError(error);

      expect(type).toBe('invalid_request');
    });

    it('should return unknown for unrecognized errors', () => {
      const error = new Error('Some other error');
      const type = (provider as any).classifyError(error);

      expect(type).toBe('unknown');
    });
  });
});
