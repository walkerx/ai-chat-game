/**
 * CCV3 Native Architecture - Template Engine
 * Prompt composition and AI response generation
 */

import { CCV3CharacterCard, ChatMessage, TemplateContext, CCV3Context, AIProviderConfig, AIChatMessage, LorebookEntry, ServiceResponse, TemplateConfig } from './types';
import { characterService } from './character-service';
import { sessionManager } from './session-manager';
import { lorebookEngine } from './lorebook-engine';
import { AIProvider } from '../ai-providers/base';
import { AIProviderFactory } from '../ai-providers/factory';
import pino from 'pino';

const logger = pino({ name: 'ccv3-template-engine' });

// =============================================================================
// Template Engine
// =============================================================================

/**
 * CCV3 Template Engine for prompt composition (T024-T028)
 * Provides both basic and advanced prompt composition
 */
export class CCV3TemplateEngine {
  private aiProvider: AIProvider;
  private readonly MAX_CONTEXT_TOKENS = 12000;
  private readonly MAX_HISTORY_MESSAGES = 50;

  constructor() {
    // Initialize AI provider (OpenAI by default, can be changed via environment)
    const providerId = (process.env.AI_PROVIDER || 'openai') as 'openai' | 'anthropic';
    const apiKey = process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY;

    this.aiProvider = AIProviderFactory.create(providerId, { apiKey });

    logger.info({ provider: providerId }, 'CCV3 Template Engine initialized with AI provider');
  }

  /**
   * Compose a basic prompt for character response (User Story 1 - MVP)
   * Enhanced with lorebook integration
   */
  composeBasicPrompt(
    character: CCV3CharacterCard,
    messages: ChatMessage[] = [],
    activeLorebook: LorebookEntry[] = []
  ): string {
    // Simple template rendering for MVP
    // TODO: Implement full @huggingface/jinja integration in User Story 3
    let prompt = '';

    if (character.data.system_prompt) {
      prompt += character.data.system_prompt + '\n\n';
    }

    if (character.data.personality) {
      prompt += `Personality: ${character.data.personality}\n\n`;
    }

    if (character.data.scenario) {
      prompt += `Scenario: ${character.data.scenario}\n\n`;
    }

    if (activeLorebook && activeLorebook.length > 0) {
      prompt += 'Relevant Knowledge:\n';
      for (const entry of activeLorebook) {
        prompt += `- ${entry.content}\n`;
      }
      prompt += '\n';
    }

    const history = this.formatConversationHistory(messages);
    if (history) {
      prompt += `Conversation History:\n${history}\n\n`;
    }

    return prompt.trim();
  }

  /**
   * Generate a response from the AI provider
   */
  async generateResponse(
    prompt: string,
    config: AIProviderConfig = {
      model: 'deepseek-v3-1-250821',
      temperature: 0.7,
      maxTokens: 1000,
    }
  ): Promise<ServiceResponse<string>> {
    try {
      // Convert prompt to chat messages format
      const messages: AIChatMessage[] = [
        {
          role: 'system',
          content: prompt,
        }
      ];

      // Call AI provider
      const response = await this.aiProvider.chat({
        messages,
        model: config.model || 'deepseek-v3-1-250821',
        temperature: config.temperature || 0.7,
        maxTokens: config.maxTokens || 1000,
      });

      logger.debug({ model: config.model, tokens: response.usage?.total }, 'AI response generated');

      return {
        success: true,
        data: response.content,
      };
    } catch (error) {
      logger.error({ error }, 'Failed to generate AI response');
      return {
        success: false,
        error: {
          code: 'AI_PROVIDER_ERROR',
          message: `Failed to generate response: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error },
        },
      };
    }
  }

  /**
   * Process a user message and generate character response
   */
  async processMessage(
    sessionId: string,
    userMessage: string
  ): Promise<ServiceResponse<ChatMessage>> {
    try {
      // Get the session
      const sessionResult = await sessionManager.getSession(sessionId);
      if (!sessionResult.success || !sessionResult.data) {
        return {
          success: false,
          error: sessionResult.error,
        };
      }

      const session = sessionResult.data;

      // Get the character
      const characterResult = await characterService.loadCharacter(session.characterId);
      if (!characterResult.success || !characterResult.data) {
        return {
          success: false,
          error: {
            code: 'CHARACTER_NOT_FOUND',
            message: `Character '${session.characterId}' not found`,
          },
        };
      }

      const character = characterResult.data;

      // Create user message
      const userChatMessage: ChatMessage = {
        id: this.generateMessageId(),
        role: 'user',
        content: userMessage,
        timestamp: new Date(),
      };

      // Add user message to session
      await sessionManager.addMessage(sessionId, userChatMessage);

      // Get updated session with history
      const updatedSessionResult = await sessionManager.getSession(sessionId);
      if (!updatedSessionResult.success || !updatedSessionResult.data) {
        return {
          success: false,
          error: updatedSessionResult.error,
        };
      }

      // Search lorebook for relevant entries (User Story 2)
      let activeLorebook: LorebookEntry[] = [];
      if (character.data.character_book && character.data.character_book.entries.length > 0) {
        // Initialize lorebook engine for this character
        await lorebookEngine.initialize(session.characterId, character.data.character_book);

        // Search for relevant lorebook entries
        activeLorebook = await lorebookEngine.searchLorebook(
          userMessage,
          character.data.character_book.entries,
          {
            maxEntries: 3,
            tokenBudget: character.data.character_book.token_budget || 2000,
            minRelevance: 0.5
          }
        );

        logger.debug({
          sessionId,
          userMessage: userMessage.substring(0, 50),
          matchedEntries: activeLorebook.length,
          tokenBudget: character.data.character_book.token_budget || 2000
        }, 'Lorebook search completed');
      }

      // Compose prompt with lorebook context
      const prompt = this.composeBasicPrompt(
        character,
        updatedSessionResult.data.messages,
        activeLorebook
      );

      // Generate AI response
      const aiResponseResult = await this.generateResponse(prompt);
      if (!aiResponseResult.success || !aiResponseResult.data) {
        return {
          success: false,
          error: aiResponseResult.error,
        };
      }

      // Create assistant message with lorebook metadata (T022)
      const assistantChatMessage: ChatMessage = {
        id: this.generateMessageId(),
        role: 'assistant',
        content: aiResponseResult.data,
        timestamp: new Date(),
        metadata: {
          lorebookReferences: activeLorebook.length > 0
            ? activeLorebook.map(entry => entry.content)
            : undefined,
          tokenCount: Math.ceil(aiResponseResult.data.length / 4) // Approximate token count
        }
      };

      // Add assistant message to session
      await sessionManager.addMessage(sessionId, assistantChatMessage);

      return {
        success: true,
        data: assistantChatMessage,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'TEMPLATE_RENDER_FAILED',
          message: `Failed to process message: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { sessionId, userMessage, error },
        },
      };
    }
  }

  /**
   * Format conversation history for template
   */
  private formatConversationHistory(messages: ChatMessage[]): string {
    if (messages.length === 0) {
      return '';
    }

    // Format: role: content
    return messages
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');
  }

  /**
   * Generate a unique message ID
   */
  private generateMessageId(): string {
    const now = new Date();
    const dateStr = now.toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
    const randomStr = Math.random().toString(36).substring(2, 6);
    return `msg_${dateStr}_${randomStr}`;
  }

  // =============================================================================
  // Advanced Template Composition (T026-T028)
  // =============================================================================

  /**
   * Compose advanced prompt using Jinja template (T026)
   */
  composePrompt(
    character: CCV3CharacterCard,
    messages: ChatMessage[] = [],
    activeLorebook: LorebookEntry[] = [],
    options: {
      includeHistory?: boolean;
      tokenBudget?: number;
      format?: 'jinja' | 'simple';
    } = {}
  ): string {
    const { includeHistory = true, tokenBudget = this.MAX_CONTEXT_TOKENS, format = 'jinja' } = options;

    if (format === 'jinja') {
      return this.renderJinjaTemplate(character, messages, activeLorebook, { includeHistory, tokenBudget });
    }

    // Fallback to simple format
    return this.composeBasicPrompt(character, messages, activeLorebook);
  }

  /**
   * Render Jinja template with character and context data (T026)
   */
  private renderJinjaTemplate(
    character: CCV3CharacterCard,
    messages: ChatMessage[],
    activeLorebook: LorebookEntry[],
    options: { includeHistory: boolean; tokenBudget: number }
  ): string {
    try {
      // Prepare template variables
      const templateVars = {
        character_system_prompt: character.data.system_prompt || '',
        character_personality: character.data.personality || '',
        character_scenario: character.data.scenario || '',
        character_name: character.data.name || '',
        character_description: character.data.description || '',
        lorebook_entries: activeLorebook || [],
        conversation_history: options.includeHistory ? this.formatMessages(messages) : '',
        current_turn: messages.length,
        total_messages: messages.length
      };

      // Simple Jinja-like rendering (using template string interpolation)
      // In a full implementation, this would use @huggingface/jinja
      let result = CCV3_PROMPT_TEMPLATE;

      // Replace template variables
      for (const [key, value] of Object.entries(templateVars)) {
        const placeholder = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
        if (typeof value === 'string') {
          result = result.replace(placeholder, value);
        } else if (Array.isArray(value)) {
          result = result.replace(placeholder, value.join('\n'));
        } else {
          result = result.replace(placeholder, String(value));
        }
      }

      // Handle conditional blocks
      result = this.handleConditionals(result, templateVars);

      return result.trim();
    } catch (error) {
      logger.error({ error }, 'Failed to render Jinja template');
      // Fallback to simple prompt
      return this.composeBasicPrompt(character, messages, activeLorebook);
    }
  }

  /**
   * Handle Jinja conditional blocks (T026)
   */
  private handleConditionals(template: string, vars: Record<string, unknown>): string {
    // Handle {%- if ... %} blocks
    const ifRegex = /{%-?\s*if\s+(\w+)\s*-?%}([\s\S]*?){%-?\s*endif\s*-?%}/g;
    return template.replace(ifRegex, (match, condition, content) => {
      const value = vars[condition];
      if (value && (typeof value === 'string' ? value.length > 0 : true)) {
        // Recursively process the content
        return this.handleConditionals(content, vars);
      }
      return '';
    });
  }

  /**
   * Include conversation history in prompt (T027)
   */
  includeHistory(
    messages: ChatMessage[],
    options: {
      maxMessages?: number;
      maxTokens?: number;
      includeSystem?: boolean;
      summaryThreshold?: number;
    } = {}
  ): string {
    const {
      maxMessages = this.MAX_HISTORY_MESSAGES,
      maxTokens = 8000,
      includeSystem = false,
      summaryThreshold = 20
    } = options;

    return this.formatMessages(messages, {
      maxMessages,
      maxTokens,
      includeSystem,
      summaryThreshold
    });
  }

  /**
   * Format messages for template injection (T027)
   */
  formatMessages(
    messages: ChatMessage[],
    options: {
      maxMessages?: number;
      maxTokens?: number;
      includeSystem?: boolean;
      summaryThreshold?: number;
    } = {}
  ): string {
    const {
      maxMessages = this.MAX_HISTORY_MESSAGES,
      maxTokens = 8000,
      includeSystem = false,
      summaryThreshold = 20
    } = options;

    if (messages.length === 0) {
      return '';
    }

    // Filter messages
    let filteredMessages = messages.filter(msg => {
      if (msg.role === 'system' && !includeSystem) {
        return false;
      }
      return true;
    });

    // Limit by message count
    if (filteredMessages.length > maxMessages) {
      filteredMessages = filteredMessages.slice(-maxMessages);
    }

    // Format and calculate tokens
    let totalTokens = 0;
    const formattedMessages: string[] = [];

    for (const msg of filteredMessages) {
      const formatted = `${msg.role.toUpperCase()}: ${msg.content}`;
      const tokenCount = this.calculateTokenCount(formatted);

      if (totalTokens + tokenCount > maxTokens && formattedMessages.length > 0) {
        break;
      }

      formattedMessages.push(formatted);
      totalTokens += tokenCount;
    }

    return formattedMessages.join('\n\n');
  }

  /**
   * Handle context window for long conversations (T027)
   */
  handleContextWindow(
    messages: ChatMessage[],
    tokenBudget: number = this.MAX_CONTEXT_TOKENS
  ): {
    history: string;
    summary?: string;
    trimmed: boolean;
  } {
    const totalTokens = this.calculateTokenCount(this.formatMessages(messages));

    if (totalTokens <= tokenBudget) {
      return {
        history: this.formatMessages(messages),
        trimmed: false
      };
    }

    // Need to compress history
    const recentMessages = messages.slice(-20);
    const recentHistory = this.formatMessages(recentMessages);
    const recentTokens = this.calculateTokenCount(recentHistory);

    if (recentTokens <= tokenBudget) {
      return {
        history: recentHistory,
        summary: this.summarizeMessages(messages.slice(0, -20)),
        trimmed: true
      };
    }

    // Compress recent messages too
    return {
      history: this.formatMessages(recentMessages, { maxMessages: 10, maxTokens: tokenBudget }),
      summary: this.summarizeMessages(messages.slice(0, -10)),
      trimmed: true
    };
  }

  /**
   * Calculate token count for text (T028)
   */
  calculateTokenCount(text: string): number {
    // Approximate: 1 token ≈ 4 characters for English text
    // This is a rough estimate; in production, use tiktoken or similar
    return Math.ceil(text.length / 4);
  }

  /**
   * Optimize context within token budget (T028)
   */
  optimizeContext(
    character: CCV3CharacterCard,
    messages: ChatMessage[],
    activeLorebook: LorebookEntry[],
    tokenBudget: number = this.MAX_CONTEXT_TOKENS
  ): {
    character: Partial<CCV3CharacterCard>;
    messages: ChatMessage[];
    lorebook: LorebookEntry[];
    totalTokens: number;
  } {
    // Calculate current token usage
    const characterText = `${character.data.system_prompt} ${character.data.personality || ''} ${character.data.scenario || ''}`;
    const characterTokens = this.calculateTokenCount(characterText);

    const historyText = this.formatMessages(messages);
    const historyTokens = this.calculateTokenCount(historyText);

    const lorebookText = activeLorebook.map(e => e.content).join('\n');
    const lorebookTokens = this.calculateTokenCount(lorebookText);

    const totalTokens = characterTokens + historyTokens + lorebookTokens;

    if (totalTokens <= tokenBudget) {
      return {
        character,
        messages,
        lorebook: activeLorebook,
        totalTokens
      };
    }

    // Optimize by reducing lorebook first
    let optimizedLorebook = [...activeLorebook];
    let remainingBudget = tokenBudget - characterTokens - historyTokens;
    let optimizedTokens = characterTokens + historyTokens;

    // Remove least relevant lorebook entries
    optimizedLorebook = optimizedLorebook
      .sort((a, b) => (a.insertion_order || 0) - (b.insertion_order || 0))
      .slice(0, Math.floor(remainingBudget / 100)); // Rough estimate

    optimizedTokens += this.calculateTokenCount(optimizedLorebook.map(e => e.content).join('\n'));

    // If still over budget, reduce history
    if (optimizedTokens > tokenBudget) {
      const maxHistoryTokens = tokenBudget - characterTokens - this.calculateTokenCount(optimizedLorebook.map(e => e.content).join('\n'));
      const optimizedHistory = this.formatMessages(messages, { maxTokens: maxHistoryTokens });
      const optimizedMessages = this.parseMessagesFromText(optimizedHistory);

      return {
        character,
        messages: optimizedMessages,
        lorebook: optimizedLorebook,
        totalTokens: this.calculateTokenCount(optimizedHistory) + characterTokens + this.calculateTokenCount(optimizedLorebook.map(e => e.content).join('\n'))
      };
    }

    return {
      character,
      messages,
      lorebook: optimizedLorebook,
      totalTokens: optimizedTokens
    };
  }

  /**
   * Trim content to fit budget (T028)
   */
  trimToBudget(text: string, tokenBudget: number): string {
    const tokens = this.calculateTokenCount(text);
    if (tokens <= tokenBudget) {
      return text;
    }

    // Calculate how many characters we can keep
    const maxChars = tokenBudget * 4; // 4 chars per token
    return text.slice(0, maxChars);
  }

  /**
   * Summarize old messages for compression (T027)
   */
  private summarizeMessages(messages: ChatMessage[]): string {
    if (messages.length === 0) {
      return '';
    }

    // Simple summary: extract key topics from conversation
    const topics = new Set<string>();
    for (const msg of messages) {
      // Extract keywords (simple approach)
      const words = msg.content.toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter(word => word.length > 4);

      words.slice(0, 5).forEach(word => topics.add(word));
    }

    return `Summary of earlier conversation (${messages.length} messages). Key topics: ${Array.from(topics).slice(0, 10).join(', ')}`;
  }

  // =============================================================================
  // Context Compression Methods (T039)
  // =============================================================================

  /**
   * Compress conversation history to maintain context window (T039)
   * Keeps recent messages and summarizes older ones
   */
  compressHistory(messages: ChatMessage[], options: {
    maxRecentMessages?: number;
    tokenBudget?: number;
  } = {}): {
    recentMessages: ChatMessage[];
    summary: string;
    totalTokens: number;
  } {
    const {
      maxRecentMessages = 10,
      tokenBudget = 8000 // Reserve tokens for character, lorebook, etc.
    } = options;

    if (messages.length <= maxRecentMessages) {
      const tokens = this.calculateTokenCount(this.formatMessages(messages));
      return {
        recentMessages: messages,
        summary: '',
        totalTokens: tokens
      };
    }

    // Split into recent and old messages
    const recentMessages = messages.slice(-maxRecentMessages);
    const oldMessages = messages.slice(0, -maxRecentMessages);

    // Summarize old messages
    const summary = this.summarizeMessages(oldMessages);

    // Calculate total tokens
    const recentTokens = this.calculateTokenCount(this.formatMessages(recentMessages));
    const summaryTokens = this.calculateTokenCount(summary);
    const totalTokens = recentTokens + summaryTokens;

    // If still over budget, trim recent messages
    let finalRecentMessages = recentMessages;
    if (totalTokens > tokenBudget) {
      const maxRecent = Math.max(3, Math.floor(tokenBudget / (recentTokens / recentMessages.length)));
      finalRecentMessages = recentMessages.slice(-maxRecent);
      const newRecentTokens = this.calculateTokenCount(this.formatMessages(finalRecentMessages));
      const newTotalTokens = newRecentTokens + summaryTokens;

      logger.debug(
        {
          originalMessages: messages.length,
          compressedMessages: finalRecentMessages.length,
          hasSummary: true,
          originalTokens: this.calculateTokenCount(this.formatMessages(messages)),
          compressedTokens: newTotalTokens
        },
        'Compressed conversation history to fit token budget'
      );

      return {
        recentMessages: finalRecentMessages,
        summary,
        totalTokens: newTotalTokens
      };
    }

    logger.debug(
      {
        originalMessages: messages.length,
        compressedMessages: finalRecentMessages.length,
        hasSummary: true,
        originalTokens: this.calculateTokenCount(this.formatMessages(messages)),
        totalTokens
      },
      'Compressed conversation history with summary'
    );

    return {
      recentMessages: finalRecentMessages,
      summary,
      totalTokens
    };
  }

  /**
   * Maintain context window by intelligently trimming content (T039)
   * Preserves most important parts of the conversation
   */
  maintainContextWindow(messages: ChatMessage[], options: {
    maxTokens?: number;
    preserveRoles?: ('user' | 'assistant' | 'system')[];
    minRecentMessages?: number;
  } = {}): ChatMessage[] {
    const {
      maxTokens = this.MAX_CONTEXT_TOKENS,
      preserveRoles = ['user', 'assistant', 'system'],
      minRecentMessages = 5
    } = options;

    // First, try simple truncation
    const totalTokens = this.calculateTokenCount(this.formatMessages(messages));
    if (totalTokens <= maxTokens) {
      return messages;
    }

    logger.info(
      { totalTokens, maxTokens, messageCount: messages.length },
      'Maintaining context window - compression needed'
    );

    // Try compression with summary
    const compressed = this.compressHistory(messages, {
      tokenBudget: maxTokens
    });

    if (compressed.totalTokens <= maxTokens) {
      // Reconstruct messages with summary
      const result: ChatMessage[] = [];

      // Add summary as system message if it exists
      if (compressed.summary) {
        result.push({
          id: 'summary-' + Date.now(),
          role: 'system',
          content: compressed.summary,
          timestamp: new Date(),
          metadata: { isSummary: true }
        });
      }

      // Add recent messages
      result.push(...compressed.recentMessages);

      return result;
    }

    // If compression still too large, do aggressive trimming
    // Keep only the most recent messages from preserved roles
    const recentFromPreservedRoles = messages
      .filter(msg => preserveRoles.includes(msg.role))
      .slice(-minRecentMessages);

    logger.warn(
      {
        originalCount: messages.length,
        trimmedCount: recentFromPreservedRoles.length,
        originalTokens: totalTokens
      },
      'Aggressively trimmed context to fit token budget'
    );

    return recentFromPreservedRoles;
  }

  /**
   * Parse formatted messages back to ChatMessage array (helper)
   */
  private parseMessagesFromText(text: string): ChatMessage[] {
    const messages: ChatMessage[] = [];
    const parts = text.split(/\n\n+/);

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i].trim();
      if (!part) continue;

      const match = part.match(/^(USER|ASSISTANT|SYSTEM):\s*(.+)/s);
      if (match) {
        messages.push({
          id: `parsed-${i}`,
          role: match[1].toLowerCase() as 'user' | 'assistant' | 'system',
          content: match[2],
          timestamp: new Date()
        });
      }
    }

    return messages;
  }
}

// =============================================================================
// Template Definition
// =============================================================================

/**
 * CCV3 Prompt Template - Native format optimized for character chat
 */
const CCV3_PROMPT_TEMPLATE = `
{%- if character_system_prompt -%}
{{ character_system_prompt }}
{%- endif -%}

{%- if character_personality %}
Personality: {{ character_personality }}
{%- endif -%}

{%- if character_scenario %}
Scenario: {{ character_scenario }}
{%- endif -%}

{%- if lorebook_entries and lorebook_entries|length > 0 %}
Relevant Knowledge:
{%- for entry in lorebook_entries %}
- {{ entry.content }}
{%- endfor %}
{%- endif -%}

{%- if conversation_history %}
Conversation History:
{{ conversation_history }}
{%- endif -%}
`.trim();

// =============================================================================
// Singleton Instance
// =============================================================================

/**
 * Default template engine instance
 */
export const templateEngine = new CCV3TemplateEngine();
