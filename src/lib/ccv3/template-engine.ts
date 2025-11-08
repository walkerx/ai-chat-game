/**
 * CCV3 Native Architecture - Template Engine
 * Prompt composition and AI response generation
 */

import { CCV3CharacterCard, ChatMessage, TemplateContext, CCV3Context, AIProviderConfig, AIChatMessage, LorebookEntry, ServiceResponse } from './types';
import { characterService } from './character-service';
import { sessionManager } from './session-manager';

// =============================================================================
// Template Engine
// =============================================================================

/**
 * CCV3 Template Engine for prompt composition
 */
export class CCV3TemplateEngine {
  private aiProvider: 'openai' | 'anthropic' = 'openai';

  constructor() {
    // Template engine initialization
  }

  /**
   * Compose a basic prompt for character response (User Story 1 - MVP)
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
      model: 'gpt-4',
      temperature: 0.8,
      maxTokens: 1000,
    }
  ): Promise<ServiceResponse<string>> {
    try {
      // For now, return a mock response to complete User Story 1
      // TODO: Integrate with actual AI provider in future iterations
      const mockResponse = this.generateMockResponse(prompt);

      return {
        success: true,
        data: mockResponse,
      };
    } catch (error) {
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

      // Compose prompt
      const prompt = this.composeBasicPrompt(
        character,
        updatedSessionResult.data.messages
      );

      // Generate AI response
      const aiResponseResult = await this.generateResponse(prompt);
      if (!aiResponseResult.success || !aiResponseResult.data) {
        return {
          success: false,
          error: aiResponseResult.error,
        };
      }

      // Create assistant message
      const assistantChatMessage: ChatMessage = {
        id: this.generateMessageId(),
        role: 'assistant',
        content: aiResponseResult.data,
        timestamp: new Date(),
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
   * Generate a mock response (for User Story 1 MVP)
   */
  private generateMockResponse(prompt: string): string {
    // Simple mock response - TODO: Replace with actual AI integration
    const responses = [
      "I understand what you're asking. Let me think about this carefully.",
      "That's an interesting question. Based on my knowledge and experience, I'd say...",
      "I appreciate you sharing that with me. Here's my perspective on the matter:",
      "Thank you for the question. I believe the answer depends on several factors...",
    ];

    return responses[Math.floor(Math.random() * responses.length)];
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
