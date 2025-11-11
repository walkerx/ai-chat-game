/**
 * CCV3 Template Engine - Refactored for Performance, Maintainability, and Type Safety
 * Improvements:
 * - Separated concerns (rendering vs orchestration)
 * - Added configuration management
 * - Improved type safety
 * - Fixed regex performance issues
 * - Better error handling
 * - Proper dependency injection
 */

import { z } from 'zod';
import { LorebookEntry, MatchingContext, LorebookUpdater, createLorebookUpdater } from './lorebook';
import { ChatMessage } from '@/lib/conversation/types';
import { AIProviderFactory } from '@/lib/ai-providers/factory';
import { CCV3CharacterCard } from '@/lib/character/types';

// ========================================
// Types and Interfaces
// ========================================

export interface TemplateConfig {
  name: string;
  description: string;
  content: string;
  variables?: Record<string, any>;
  filters?: Record<string, (value: any) => any>;
}

export interface RenderContext {
  variables: Record<string, any>;
  filters: Map<string, (value: any) => any>;
}

export interface RenderResult {
  output: string;
  tokenCount: number;
}

export interface AIConfig {
  provider: 'openai' | 'anthropic';
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface LorebookConfig {
  tokenBudget: number;
  scanDepth: number;
  recursiveScanning: boolean;
}

export interface TemplateEngineConfig {
  ai: AIConfig;
  lorebook: LorebookConfig;
  rendering: {
    maxTokenEstimate: number;
    contextHistoryLimit: number;
  };
}

export interface ProcessMessageRequest {
  sessionId: string;
  userMessage: string;
}

export interface ProcessMessageResult {
  success: boolean;
  data?: ChatMessage;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}

// Re-export for backward compatibility
export type { CCV3CharacterCard } from '@/lib/character/types';

// ========================================
// Error Handling
// ========================================

export enum TemplateEngineErrorCode {
  SESSION_NOT_FOUND = 'SESSION_NOT_FOUND',
  CHARACTER_NOT_FOUND = 'CHARACTER_NOT_FOUND',
  LOREBOOK_ERROR = 'LOREBOOK_ERROR',
  AI_PROVIDER_ERROR = 'AI_PROVIDER_ERROR',
  RENDERING_ERROR = 'RENDERING_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR'
}

export class TemplateEngineError extends Error {
  constructor(
    public code: TemplateEngineErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'TemplateEngineError';
  }
}

// ========================================
// Regex Pattern Cache
// ========================================

class RegexPatternCache {
  private static patterns = new Map<string, RegExp>();

  static get(pattern: string, flags: string = 'g'): RegExp {
    const key = `${flags}:${pattern}`;
    if (!this.patterns.has(key)) {
      this.patterns.set(key, new RegExp(pattern, flags));
    }
    return this.patterns.get(key)!;
  }

  static clear(): void {
    this.patterns.clear();
  }
}

// ========================================
// Token Calculator
// ========================================

class TokenCalculator {
  /**
   * Calculate token count using tiktoken if available, otherwise use estimation
   */
  static async calculate(text: string, model: string): Promise<number> {
    // For now, always use estimation since tiktoken is not installed
    // In production, install tiktoken: npm install tiktoken
    return this.estimate(text);
  }

  /**
   * Estimate token count - more accurate than simple character division
   * Based on average token-to-character ratio for English text
   */
  static estimate(text: string): number {
    if (!text || text.length === 0) return 0;
    // Average: 1 token ≈ 3.5 characters for English text
    return Math.ceil(text.length / 3.5);
  }

  /**
   * Quick estimation for real-time use
   */
  static quickEstimate(text: string): number {
    return Math.ceil(text.length / 4);
  }
}

// ========================================
// Variable Resolver
// ========================================

class VariableResolver {
  constructor(private variables: Map<string, any>) {}

  resolve(path: string, context: Record<string, any>): any {
    const parts = path.split('.');
    let value = context;

    for (const part of parts) {
      if (value && typeof value === 'object' && part in value) {
        value = value[part];
      } else {
        // Fallback to instance variables
        return this.variables.get(path);
      }
    }

    return value;
  }
}

// ========================================
// Template Renderer (Core Responsibility)
// ========================================

export class TemplateRenderer {
  private variableResolver: VariableResolver;
  private variablePattern = RegexPatternCache.get('\\{\\{\\s*([\\w.]+)\\s*\\}\\}', 'g');
  private filterPattern = RegexPatternCache.get('\\{\\{\\s*([\\w.]+)\\s*\\|([\\w\\s]+)\\s*\\}\\}', 'g');
  private conditionPattern = RegexPatternCache.get('\\{\\%\\s*if\\s+([\\w.]+)\\s*\\%\\}([\\s\\S]*?)\\{\\%\\s*endif\\s*\\%\\}', 'g');
  private loopPattern = RegexPatternCache.get('\\{\\%\\s*for\\s+(\\w+)\\s+in\\s+([\\w.]+)\\s*\\%\\}([\\s\\S]*?)\\{\\%\\s*endfor\\s*\\%\\}', 'g');

  constructor(
    private filters: Map<string, (value: any) => any>,
    private variables: Map<string, any> = new Map()
  ) {
    this.variableResolver = new VariableResolver(this.variables);
  }

  /**
   * Render template with optimizations
   */
  async render(
    template: string,
    context: Record<string, any> = {}
  ): Promise<RenderResult> {
    if (!template) {
      return { output: '', tokenCount: 0 };
    }

    let output = template;

    // Single-pass variable replacement
    output = this.replaceVariables(output, context);

    // Process filters
    output = this.processFilters(output, context);

    // Process conditions
    output = await this.processConditions(output, context);

    // Process loops
    output = await this.processLoops(output, context);

    return {
      output: output.trim(),
      tokenCount: TokenCalculator.quickEstimate(output)
    };
  }

  private replaceVariables(template: string, context: Record<string, any>): string {
    return template.replace(this.variablePattern, (_match, varName) => {
      const value = this.variableResolver.resolve(varName, context);
      return value?.toString() || '';
    });
  }

  private processFilters(template: string, context: Record<string, any>): string {
    return template.replace(this.filterPattern, (_match, varName, filterName) => {
      const value = this.variableResolver.resolve(varName, context);
      const filter = this.filters.get(filterName.trim());

      if (filter) {
        return filter(value)?.toString() || '';
      }

      return value?.toString() || '';
    });
  }

  private async processConditions(template: string, context: Record<string, any>): Promise<string> {
    return template.replace(this.conditionPattern, (_match, condition, content) => {
      const value = this.variableResolver.resolve(condition, context);
      return value ? content : '';
    });
  }

  private async processLoops(template: string, context: Record<string, any>): Promise<string> {
    return template.replace(this.loopPattern, (_match, itemName, listPath, content) => {
      const list = this.variableResolver.resolve(listPath, context) || [];

      if (!Array.isArray(list) || list.length === 0) {
        return '';
      }

      return list.map(item => this.renderLoopItem(content, item, itemName)).join('');
    });
  }

  private renderLoopItem(content: string, item: any, itemName: string): string {
    // Optimized single-pass replacement for loop items
    let itemContent = content;

    // Replace {{ itemName.property }}
    itemContent = itemContent.replace(
      new RegExp(`\\{\\{\\s*${itemName}\\.([\\w.]+)\\s*\\}\\}`, 'g'),
      (_match, prop) => this.getNestedValue(item, prop)?.toString() || ''
    );

    // Replace {{ itemName }}
    itemContent = itemContent.replace(
      new RegExp(`\\{\\{\\s*${itemName}\\s*\\}\\}`, 'g'),
      item?.toString() || ''
    );

    return itemContent;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  /**
   * Register a custom filter
   */
  registerFilter(name: string, fn: (value: any) => any): void {
    this.filters.set(name, fn);
  }

  /**
   * Get a filter by name
   */
  getFilter(name: string): ((value: any) => any) | undefined {
    return this.filters.get(name);
  }

  /**
   * Set a variable
   */
  setVariable(name: string, value: any): void {
    this.variables.set(name, value);
  }

  /**
   * Get a variable
   */
  getVariable(name: string): any {
    return this.variables.get(name);
  }

  /**
   * Set multiple variables
   */
  setVariables(vars: Record<string, any>): void {
    for (const [k, v] of Object.entries(vars)) {
      this.setVariable(k, v);
    }
  }
}

// ========================================
// AI Orchestrator
// ========================================

export class AIOrchestrator {
  constructor(private config: AIConfig) {}

  async processMessage(
    prompt: string,
    userMessage: string,
    sessionId: string
  ): Promise<{ content: string; usage?: { total: number } }> {
    const provider = AIProviderFactory.create(this.config.provider);

    return provider.chat({
      messages: [
        { role: 'system', content: prompt },
        { role: 'user', content: userMessage }
      ],
      model: this.config.model,
      temperature: this.config.temperature,
      maxTokens: this.config.maxTokens,
      sessionId
    });
  }
}

// ========================================
// Lorebook Processor
// ========================================

export class LorebookProcessor {
  constructor(private updater: LorebookUpdater) {}

  async process(
    entries: LorebookEntry[],
    context: MatchingContext
  ): Promise<{ content: string; entries: LorebookEntry[] }> {
    const result = await this.updater.update(entries, context);

    if (result.entries.length === 0) {
      return { content: '', entries: [] };
    }

    const content = result.entries.map(e => {
      let entryContent = e.entry.content;
      if (e.entry.comment) {
        entryContent += `\n\n[${e.entry.comment}]`;
      }
      return entryContent;
    }).join('\n\n');

    return {
      content,
      entries: result.entries.map(e => e.entry)
    };
  }
}

// ========================================
// Main Template Engine
// ========================================

export class CCV3TemplateEngine {
  private renderer: TemplateRenderer;
  private orchestrator: AIOrchestrator;
  private lorebookProcessor: LorebookProcessor;

  constructor(
    private config: TemplateEngineConfig,
    private lorebookUpdater: LorebookUpdater,
    private conversationManagerInstance?: any,
    private characterServiceInstance?: any
  ) {
    // Initialize components with dependency injection
    this.renderer = new TemplateRenderer(
      new Map([
        ['upper', (v: any) => v?.toString().toUpperCase()],
        ['lower', (v: any) => v?.toString().toLowerCase()],
        ['trim', (v: any) => v?.toString().trim()],
        ['default', (v: any, d?: any) => v ?? d],
        ['json', (v: any) => JSON.stringify(v, null, 2)],
        ['length', (v: any) => (Array.isArray(v) || typeof v === 'string') ? v.length : 0],
        ['quote', (v: any) => `"${v?.toString() || ''}"`],
        ['br', () => '\n'],
        ['paragraph', (v: any) => {
          const text = v?.toString() || '';
          return text.split('\n').map((line: string) => line.trim()).filter(Boolean).join('\n\n');
        }]
      ])
    );

    this.orchestrator = new AIOrchestrator(this.config.ai);
    this.lorebookProcessor = new LorebookProcessor(this.lorebookUpdater);
  }

  /**
   * Render template with lorebook integration
   */
  async render(
    template: string,
    context: Record<string, any> = {},
    lorebookEntries?: LorebookEntry[],
    lorebookContext?: MatchingContext
  ): Promise<string> {
    const result = await this.renderer.render(template, context);

    // Integrate lorebook if available
    if (lorebookEntries && lorebookContext) {
      const lorebook = await this.lorebookProcessor.process(lorebookEntries, lorebookContext);
      result.output = result.output.replace('{{ lorebook }}', lorebook.content);
    }

    return result.output;
  }

  /**
   * Compose basic prompt from character and messages
   */
  composeBasicPrompt(
    character: CCV3CharacterCard,
    messages: ChatMessage[] = [],
    activeLorebook: LorebookEntry[] = []
  ): string {
    const parts: string[] = [];

    if (character.data?.system_prompt) {
      parts.push(character.data.system_prompt);
    }

    if (character.data?.personality) {
      parts.push(`Personality: ${character.data.personality}`);
    }

    if (character.data?.scenario) {
      parts.push(`Scenario: ${character.data.scenario}`);
    }

    if (activeLorebook && activeLorebook.length > 0) {
      parts.push('\n=== MANDATORY INSTRUCTIONS - MUST FOLLOW ===\n');
      for (const entry of activeLorebook) {
        parts.push(`\n${entry.content}\n`);
      }
      parts.push('\n=== END MANDATORY INSTRUCTIONS ===\n');
    }

    const history = this.formatConversationHistory(messages);
    if (history) {
      parts.push(`Conversation History:\n${history}`);
    }

    return parts.filter(p => p.trim()).join('\n\n').trim();
  }

  private formatConversationHistory(messages: ChatMessage[]): string {
    if (messages.length === 0) {
      return '';
    }
    return messages.map(msg => `${msg.role}: ${msg.content}`).join('\n');
  }

  /**
   * Calculate token count with improved accuracy
   */
  async calculateTokenCount(text: string): Promise<number> {
    return TokenCalculator.calculate(text, this.config.ai.model);
  }

  /**
   * Process message through full pipeline
   */
  async processMessage(
    sessionId: string,
    userMessage: string
  ): Promise<ProcessMessageResult> {
    try {
      // Use console for logging since PromptLogger doesn't have debug/log methods
      console.debug({ sessionId }, 'Processing message with AI');

      // Step 1: Get session
      const sessionResult = await this.conversationManagerInstance.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        throw new TemplateEngineError(
          TemplateEngineErrorCode.SESSION_NOT_FOUND,
          `Session ${sessionId} not found`
        );
      }

      const session = sessionResult.data;

      // Step 2: Get character
      const characterResult = await this.characterServiceInstance.loadCharacter(session.characterId);
      if (!characterResult.success || !characterResult.data) {
        throw new TemplateEngineError(
          TemplateEngineErrorCode.CHARACTER_NOT_FOUND,
          `Character ${session.characterId} not found`
        );
      }

      const character = characterResult.data;

      // Step 3: Process lorebook
      const currentMessageHistory = [
        ...session.messages.map((m: ChatMessage) => `${m.role}: ${m.content}`),
        `user: ${userMessage}`
      ];

      const matchingContext: MatchingContext = {
        turnCount: session.metadata?.totalMessages || 0,
        messageHistory: currentMessageHistory,
        tokenBudget: this.config.lorebook.tokenBudget,
        scanDepth: this.config.lorebook.scanDepth,
        recursiveScanning: this.config.lorebook.recursiveScanning
      };

      console.log('=== LOREBOOK DEBUG ===', {
        sessionId,
        totalMessages: session.messages.length,
        userMessage,
        messageHistory: matchingContext.messageHistory,
        availableEntriesCount: session.lorebookContext?.availableEntries?.length || 0,
        scanDepth: matchingContext.scanDepth
      });

      const lorebookResult = await this.lorebookProcessor.process(
        session.lorebookContext?.availableEntries || [],
        matchingContext
      );

      console.log('=== LOREBOOK RESULT ===', {
        sessionId,
        availableEntries: session.lorebookContext?.availableEntries?.length || 0,
        matchedEntries: lorebookResult.entries.length,
        entries: lorebookResult.entries.map(e => ({
          id: e.id,
          comment: e.comment,
          constant: e.constant,
          use_regex: e.use_regex,
          keys: e.keys
        }))
      });

      // Step 4: Compose prompt
      const newMessages = [
        ...session.messages,
        {
          id: `user_${Date.now()}`,
          role: 'user' as const,
          content: userMessage,
          timestamp: new Date()
        }
      ];

      const prompt = this.composeBasicPrompt(
        character,
        newMessages,
        lorebookResult.entries
      );

      console.log('=== COMPOSED PROMPT PREVIEW ===', {
        sessionId,
        lorebookEntriesCount: lorebookResult.entries.length,
        promptLength: prompt.length,
        hasLorebook: prompt.includes('Relevant Knowledge:'),
        promptPreview: prompt.substring(0, 500)
      });

      // Step 5: Call AI provider
      const aiResponse = await this.orchestrator.processMessage(
        prompt,
        userMessage,
        sessionId
      );

      // Step 6: Create response message
      const responseMessage: ChatMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
        role: 'assistant',
        content: aiResponse.content,
        timestamp: new Date(),
        metadata: {
          tokenCount: aiResponse.usage?.total || 0,
          lorebookReferences: lorebookResult.entries.map(e => e.content.substring(0, 50))
        }
      };

      console.debug({
        sessionId,
        messageCount: session.messages.length + 1,
        lorebookCount: lorebookResult.entries.length
      }, 'Composed prompt for AI');

      return {
        success: true,
        data: responseMessage
      };

    } catch (error) {
      console.error({ sessionId, error }, 'Failed to process message');

      if (error instanceof TemplateEngineError) {
        return {
          success: false,
          error: {
            code: error.code,
            message: error.message,
            details: error.details
          }
        };
      }

      return {
        success: false,
        error: {
          code: TemplateEngineErrorCode.RENDERING_ERROR,
          message: error instanceof Error ? error.message : 'Unknown error',
          details: error
        }
      };
    }
  }

  /**
   * Get the template renderer instance
   */
  getRenderer(): TemplateRenderer {
    return this.renderer;
  }

  /**
   * Get the AI orchestrator instance
   */
  getOrchestrator(): AIOrchestrator {
    return this.orchestrator;
  }
}

// ========================================
// Default Configuration
// ========================================

const DEFAULT_CONFIG: TemplateEngineConfig = {
  ai: {
    provider: 'openai',
    model: 'deepseek-v3-1-250821',
    temperature: 0.7,
    maxTokens: 2000
  },
  lorebook: {
    tokenBudget: 2000,
    scanDepth: 3,
    recursiveScanning: false
  },
  rendering: {
    maxTokenEstimate: 4000,
    contextHistoryLimit: 10
  }
};

// ========================================
// Factory and Export
// ========================================

export function createTemplateEngine(
  config: Partial<TemplateEngineConfig> = {},
  customDeps?: {
    lorebookUpdater?: LorebookUpdater;
    conversationManager?: any;
    characterService?: any;
    providerFactory?: any;
    promptLogger?: any;
  }
): CCV3TemplateEngine {
  // Merge with defaults
  const fullConfig: TemplateEngineConfig = {
    ai: { ...DEFAULT_CONFIG.ai, ...config.ai },
    lorebook: { ...DEFAULT_CONFIG.lorebook, ...config.lorebook },
    rendering: { ...DEFAULT_CONFIG.rendering, ...config.rendering }
  };

  // Create or use provided dependencies
  const lorebookUpdater = customDeps?.lorebookUpdater || createLorebookUpdater();
  const conversationManagerInstance = customDeps?.conversationManager;
  const characterServiceInstance = customDeps?.characterService;

  return new CCV3TemplateEngine(
    fullConfig,
    lorebookUpdater,
    conversationManagerInstance,
    characterServiceInstance
  );
}

// Export single instance for backward compatibility
export const templateEngine = createTemplateEngine();
