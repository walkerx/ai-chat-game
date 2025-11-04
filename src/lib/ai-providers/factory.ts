import { AIProvider } from './base';
import { OpenAIProvider } from './openai';
import { AnthropicProvider } from './anthropic';

/**
 * AI提供商工厂
 */
export class AIProviderFactory {
  private static providers = new Map<string, () => AIProvider>();

  static register(id: string, factory: () => AIProvider): void {
    this.providers.set(id, factory);
  }

  static create(providerId: string, config?: { apiKey?: string; baseURL?: string }): AIProvider {
    const factory = this.providers.get(providerId);
    if (!factory) {
      throw new Error(`Unknown AI provider: ${providerId}`);
    }

    if (providerId === 'openai') {
      return new (require('./openai').OpenAIProvider)(config?.apiKey, config?.baseURL);
    }

    return factory();
  }

  static listProviders(): { id: string; name: string }[] {
    return [
      { id: 'openai', name: 'OpenAI GPT-4' },
      { id: 'anthropic', name: 'Anthropic Claude' },
    ];
  }
}

// 注册默认提供商
AIProviderFactory.register('openai', () => new OpenAIProvider());
AIProviderFactory.register('anthropic', () => new AnthropicProvider());
