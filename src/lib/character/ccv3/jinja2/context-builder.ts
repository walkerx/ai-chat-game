/**
 * Context Builder
 *
 * Builds context objects for @huggingface/jinja template rendering.
 * Prepares all data that templates can reference.
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor processes CBS syntax
 * 2. Jinja2 Template Layer - This file builds context for @huggingface/jinja
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { ProcessedCharacter } from '../preprocessing/cbs-preprocessor';
import type { RenderContext } from '../renderer';
import type { LorebookEntry } from '../lorebook';
import type { ChatMessage } from '@/lib/conversation/types';

export interface BuildContextOptions {
  includeLorebook: boolean;
  includeChatHistory: boolean;
  includeUserInfo: boolean;
  includeCharacterInfo: boolean;
  includeMetadata: boolean;
}

/**
 * Context Builder
 *
 * Constructs context objects containing all data needed for Jinja2 rendering.
 * Ensures all template variables are available and properly structured.
 */
export class ContextBuilder {
  private defaultOptions: BuildContextOptions = {
    includeLorebook: true,
    includeChatHistory: true,
    includeUserInfo: true,
    includeCharacterInfo: true,
    includeMetadata: true
  };

  /**
   * Build complete Jinja2 context from processed character and render context
   */
  buildContext(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    lorebookEntries: LorebookEntry[] = [],
    options: Partial<BuildContextOptions> = {}
  ): Record<string, any> {
    const finalOptions = { ...this.defaultOptions, ...options };
    const context: Record<string, any> = {};

    // Add character information
    if (finalOptions.includeCharacterInfo) {
      context.name = character.data.name;
      context.nickname = character.data.nickname;
      context.description = character.data.description;
      context.personality = character.data.personality;
      context.scenario = character.data.scenario;
      context.system_prompt = character.data.system_prompt;
      context.first_mes = character.data.first_mes;
      context.creator_notes = character.data.creator_notes;
      context.alternate_greetings = character.data.alternate_greetings;

      // Add all character data fields
      context.character = {
        ...character.data,
        name: character.data.name
      };
    }

    // Add user information
    if (finalOptions.includeUserInfo && renderContext.user) {
      context.user = {
        ...renderContext.user,
        name: renderContext.user.name
      };
    }

    // Add turn count
    context.turn_count = renderContext.turnCount || 0;

    // Add chat history
    if (finalOptions.includeChatHistory && renderContext.chatHistory) {
      context.chat_history = renderContext.chatHistory.map(msg => ({
        role: msg.role,
        content: msg.content
      }));
    }

    // Add lorebook entries
    if (finalOptions.includeLorebook && lorebookEntries.length > 0) {
      context.lorebook = this.formatLorebookEntries(lorebookEntries);
    }

    // Add custom variables (flattened to root context for easy access)
    const variables = renderContext.variables || {};
    context.variables = variables;
    // Also flatten variables to root context for {{custom}} syntax
    Object.assign(context, variables);

    // Add metadata
    if (finalOptions.includeMetadata) {
      context.metadata = {
        turnCount: renderContext.turnCount || 0,
        userIconName: renderContext.userIconName,
        activeGreetingIndex: renderContext.activeGreetingIndex,
        hasChatHistory: (renderContext.chatHistory?.length || 0) > 0,
        lorebookEntryCount: lorebookEntries.length
      };
    }

    // Add CBS context (for potential use in templates)
    context._cbsContext = character._cbsContext;

    return context;
  }

  /**
   * Format lorebook entries for template rendering
   */
  private formatLorebookEntries(entries: LorebookEntry[]): any[] {
    return entries.map(entry => {
      // Check if entry has been processed by decorator preprocessor
      if ('_cleanContent' in entry && entry._cleanContent) {
        return {
          ...entry,
          content: entry._cleanContent, // Use clean content if available
          _originalContent: entry.content // Keep original for reference
        };
      }

      return entry;
    });
  }

  /**
   * Build minimal context (for testing/simple cases)
   */
  buildMinimalContext(
    character: ProcessedCharacter,
    renderContext: RenderContext
  ): Record<string, any> {
    return {
      name: character.data.name,
      system_prompt: character.data.system_prompt,
      personality: character.data.personality,
      scenario: character.data.scenario,
      turn_count: renderContext.turnCount || 0
    };
  }

  /**
   * Build context for specific use case
   */
  buildContextForUseCase(
    character: ProcessedCharacter,
    renderContext: RenderContext,
    useCase: 'chat' | 'roleplay' | 'creative' | 'custom',
    lorebookEntries: LorebookEntry[] = []
  ): Record<string, any> {
    const options = {
      chat: {
        includeLorebook: true,
        includeChatHistory: true,
        includeUserInfo: true,
        includeCharacterInfo: true,
        includeMetadata: true
      },
      roleplay: {
        includeLorebook: true,
        includeChatHistory: false,
        includeUserInfo: true,
        includeCharacterInfo: true,
        includeMetadata: true
      },
      creative: {
        includeLorebook: true,
        includeChatHistory: false,
        includeUserInfo: true,
        includeCharacterInfo: false,
        includeMetadata: false
      },
      custom: this.defaultOptions
    };

    return this.buildContext(character, renderContext, lorebookEntries, options[useCase]);
  }

  /**
   * Extract context variables (for analysis/debugging)
   */
  extractContextVariables(context: Record<string, any>): string[] {
    const variables: string[] = [];

    const extractFromObject = (obj: any, prefix = ''): void => {
      if (obj === null || obj === undefined) return;

      if (typeof obj === 'object' && !Array.isArray(obj)) {
        for (const [key, value] of Object.entries(obj)) {
          const fullKey = prefix ? `${prefix}.${key}` : key;
          if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
            extractFromObject(value, fullKey);
          } else {
            variables.push(fullKey);
          }
        }
      } else {
        variables.push(prefix);
      }
    };

    extractFromObject(context);
    return [...new Set(variables)].sort();
  }

  /**
   * Get context size (for performance monitoring)
   */
  getContextSize(context: Record<string, any>): {
    keys: number;
    depth: number;
    approximateSize: number;
  } {
    let depth = 0;
    let approximateSize = 0;

    const measureDepth = (obj: any, currentDepth = 1): void => {
      depth = Math.max(depth, currentDepth);

      if (obj === null || obj === undefined) return;
      if (typeof obj === 'string') {
        approximateSize += obj.length;
        return;
      }
      if (typeof obj === 'number') {
        approximateSize += 8;
        return;
      }
      if (typeof obj === 'boolean') {
        approximateSize += 4;
        return;
      }
      if (Array.isArray(obj)) {
        for (const item of obj) {
          measureDepth(item, currentDepth + 1);
        }
        return;
      }
      if (typeof obj === 'object') {
        for (const value of Object.values(obj)) {
          measureDepth(value, currentDepth + 1);
        }
      }
    };

    measureDepth(context);

    return {
      keys: Object.keys(context).length,
      depth,
      approximateSize
    };
  }

  /**
   * Validate context for required template variables
   */
  validateContext(
    context: Record<string, any>,
    requiredVariables: string[]
  ): {
    valid: boolean;
    missing: string[];
    extra: string[];
  } {
    const contextVars = this.extractContextVariables(context);
    const missing = requiredVariables.filter(v => !contextVars.includes(v));
    const extra = contextVars.filter(v => !requiredVariables.includes(v));

    return {
      valid: missing.length === 0,
      missing,
      extra
    };
  }
}
