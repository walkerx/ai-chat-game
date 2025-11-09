/**
 * Template Builder
 *
 * Builds Jinja2 template strings from processed character card data.
 * Uses @huggingface/jinja for template rendering.
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor processes CBS syntax
 * 2. Jinja2 Template Layer - This file builds templates for @huggingface/jinja
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { ProcessedCharacter } from '../preprocessing/cbs-preprocessor';
import type { LorebookEntry } from '../lorebook';

export interface TemplateConfig {
  includeSystemPrompt: boolean;
  includePersonality: boolean;
  includeScenario: boolean;
  includeLorebook: boolean;
  includeChatHistory: boolean;
  includeCreatorNotes: boolean;
}

/**
 * Template Builder
 *
 * Constructs Jinja2 template strings from character card data.
 * Supports flexible configuration for different rendering scenarios.
 */
export class TemplateBuilder {
  private defaultConfig: TemplateConfig = {
    includeSystemPrompt: true,
    includePersonality: true,
    includeScenario: true,
    includeLorebook: true,
    includeChatHistory: true,
    includeCreatorNotes: true
  };

  /**
   * Build complete Jinja2 template from processed character
   */
  buildTemplate(
    character: ProcessedCharacter,
    lorebookEntries: LorebookEntry[] = [],
    config: Partial<TemplateConfig> = {}
  ): string {
    const finalConfig = { ...this.defaultConfig, ...config };
    const template = this.composeTemplate(character, lorebookEntries, finalConfig);

    return template;
  }

  /**
   * Compose template with all sections
   */
  private composeTemplate(
    character: ProcessedCharacter,
    lorebookEntries: LorebookEntry[],
    config: TemplateConfig
  ): string {
    const sections: string[] = [];

    // System prompt (highest priority)
    if (config.includeSystemPrompt && character.data.system_prompt) {
      sections.push(this.buildSystemPromptSection(character));
    }

    // Character description
    if (character.data.description) {
      sections.push(this.buildDescriptionSection(character));
    }

    // Personality
    if (config.includePersonality && character.data.personality) {
      sections.push(this.buildPersonalitySection(character));
    }

    // Scenario
    if (config.includeScenario && character.data.scenario) {
      sections.push(this.buildScenarioSection(character));
    }

    // First message (greeting)
    if (character.data.first_mes) {
      sections.push(this.buildFirstMessageSection(character));
    }

    // Creator notes
    if (config.includeCreatorNotes && character.data.creator_notes) {
      sections.push(this.buildCreatorNotesSection(character));
    }

    // Lorebook
    if (config.includeLorebook && lorebookEntries.length > 0) {
      sections.push(this.buildLorebookSection(lorebookEntries));
    }

    // Chat history
    if (config.includeChatHistory) {
      sections.push(this.buildChatHistorySection());
    }

    // Combine all sections
    return sections.join('\n\n');
  }

  /**
   * Build system prompt section
   */
  private buildSystemPromptSection(character: ProcessedCharacter): string {
    return `{# System Prompt #}
${character.data.system_prompt}`;
  }

  /**
   * Build description section
   */
  private buildDescriptionSection(character: ProcessedCharacter): string {
    return `{# Character Description #}
${character.data.description}`;
  }

  /**
   * Build personality section
   */
  private buildPersonalitySection(character: ProcessedCharacter): string {
    const nickname = character.data.nickname
      ? ` (also known as ${character.data.nickname})`
      : '';

    return `{# Personality #}
**Character**: ${character.data.name}${nickname}
**Personality**: ${character.data.personality}`;
  }

  /**
   * Build scenario section
   */
  private buildScenarioSection(character: ProcessedCharacter): string {
    return `{# Scenario #}
**Scenario**: ${character.data.scenario}`;
  }

  /**
   * Build first message section
   */
  private buildFirstMessageSection(character: ProcessedCharacter): string {
    return `{# First Message #}
${character.data.first_mes}`;
  }

  /**
   * Build creator notes section
   */
  private buildCreatorNotesSection(character: ProcessedCharacter): string {
    return `{# Creator Notes #}
**Creator Notes**: ${character.data.creator_notes}`;
  }

  /**
   * Build lorebook section
   */
  private buildLorebookSection(lorebookEntries: LorebookEntry[]): string {
    // Check if lorebook has _cleanContent (processed by decorator preprocessor)
    const hasProcessedContent = lorebookEntries.some(entry => '_cleanContent' in entry);

    if (hasProcessedContent) {
      return `{# Lorebook - Processed Entries #}
{% if lorebook %}
**Knowledge**:
{% for entry in lorebook %}
- {{ entry._cleanContent | default(entry.content) }}
{% endfor %}
{% endif %}`;
    }

    // Fallback to original content
    return `{# Lorebook - Original Entries #}
{% if lorebook %}
**Knowledge**:
{% for entry in lorebook %}
- {{ entry.content }}
{% endfor %}
{% endif %}`;
  }

  /**
   * Build chat history section
   */
  private buildChatHistorySection(): string {
    return `{# Chat History #}
{% if chat_history %}
**Conversation History**:
{% for msg in chat_history %}
**{{ msg.role }}**: {{ msg.content }}
{% endfor %}
{% endif %}`;
  }

  /**
   * Build minimal template (for testing/simple cases)
   */
  buildMinimalTemplate(character: ProcessedCharacter): string {
    return [
      character.data.system_prompt,
      character.data.description,
      character.data.personality,
      character.data.scenario
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  /**
   * Build template for specific use case
   */
  buildTemplateForUseCase(
    character: ProcessedCharacter,
    useCase: 'chat' | 'roleplay' | 'creative' | 'custom',
    lorebookEntries: LorebookEntry[] = []
  ): string {
    const configs = {
      chat: {
        includeSystemPrompt: true,
        includePersonality: true,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: true,
        includeCreatorNotes: false
      },
      roleplay: {
        includeSystemPrompt: true,
        includePersonality: true,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: false,
        includeCreatorNotes: true
      },
      creative: {
        includeSystemPrompt: true,
        includePersonality: false,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: false,
        includeCreatorNotes: true
      },
      custom: this.defaultConfig
    };

    return this.buildTemplate(character, lorebookEntries, configs[useCase]);
  }

  /**
   * Extract variables from template (for analysis/debugging)
   */
  extractVariables(template: string): string[] {
    // Match {{ variable }} patterns
    const matches = template.match(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.]*)\s*\}\}/g) || [];
    const variables = matches.map(match => {
      const varMatch = match.match(/\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.]*)\s*\}\}/);
      return varMatch ? varMatch[1] : '';
    });

    // Remove duplicates and empty strings
    return [...new Set(variables)].filter(v => v.length > 0);
  }

  /**
   * Validate template syntax
   */
  validateTemplate(template: string): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    // Check for unclosed blocks
    const openBlocks = (template.match(/\{%[^%]*$/gm) || []).length;
    const closeBlocks = (template.match(/^[^%]*%\}/gm) || []).length;

    if (openBlocks !== closeBlocks) {
      errors.push(`Unbalanced block tags: ${openBlocks} open, ${closeBlocks} close`);
    }

    // Check for unclosed variables
    const openVars = (template.match(/\{#[^#]*$/gm) || []).length;
    const closeVars = (template.match(/^[^#]*#\}/gm) || []).length;

    if (openVars !== closeVars) {
      errors.push(`Unbalanced variable tags: ${openVars} open, ${closeVars} close`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}
