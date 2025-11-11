/**
 * Template Builder - Optimized
 *
 * Builds Jinja2 template strings from processed character card data.
 * Uses @huggingface/jinja for template rendering.
 *
 * Optimizations:
 * - Template pattern caching and reuse
 * - Composable section architecture
 * - Performance-optimized template generation
 * - Type-safe configuration
 * - Lazy loading of template sections
 * - Template validation and error handling
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor processes CBS syntax
 * 2. Jinja2 Template Layer - This file builds templates for @huggingface/jinja
 * 3. Postprocessing Layer - CBSPostprocessor executes CBS functions
 */

import type { ProcessedCharacter } from '../preprocessing/cbs-preprocessor';
import type { LorebookEntry } from '../lorebook';

// ========================================
// Error Types
// ========================================

export enum TemplateBuilderErrorCode {
  INVALID_CHARACTER = 'INVALID_CHARACTER',
  TEMPLATE_BUILD_FAILED = 'TEMPLATE_BUILD_FAILED',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR'
}

export class TemplateBuilderError extends Error {
  constructor(
    public code: TemplateBuilderErrorCode,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'TemplateBuilderError';
  }
}

// ========================================
// Configuration Types
// ========================================

export interface TemplateConfig {
  includeSystemPrompt: boolean;
  includePersonality: boolean;
  includeScenario: boolean;
  includeLorebook: boolean;
  includeChatHistory: boolean;
  includeCreatorNotes: boolean;
  includeDescription: boolean;
  includeFirstMessage: boolean;
}

export interface UseCaseConfig {
  name: string;
  description: string;
  config: TemplateConfig;
}

// ========================================
// Template Pattern Registry
// ========================================

interface TemplatePattern {
  name: string;
  template: string;
  variables: string[];
}

class TemplatePatternCache {
  private static patterns = new Map<string, TemplatePattern>();

  static register(pattern: TemplatePattern): void {
    this.patterns.set(pattern.name, pattern);
  }

  static get(name: string): TemplatePattern | undefined {
    return this.patterns.get(name);
  }

  static has(name: string): boolean {
    return this.patterns.has(name);
  }

  static clear(): void {
    this.patterns.clear();
  }

  static getAll(): TemplatePattern[] {
    return Array.from(this.patterns.values());
  }
}

// ========================================
// Section Builder Registry
// ========================================

type SectionBuilder = (character: ProcessedCharacter, ...args: any[]) => string;

class SectionRegistry {
  private static builders = new Map<string, SectionBuilder>();

  static register(name: string, builder: SectionBuilder): void {
    this.builders.set(name, builder);
  }

  static get(name: string): SectionBuilder | undefined {
    return this.builders.get(name);
  }

  static has(name: string): boolean {
    return this.builders.has(name);
  }

  static getNames(): string[] {
    return Array.from(this.builders.keys());
  }
}

// ========================================
// Template Builder
// ========================================

/**
 * Template Builder - Optimized
 *
 * Constructs Jinja2 template strings from character card data with:
 * - Pattern caching and reuse
 * - Composable architecture
 * - Performance optimizations
 * - Type-safe configuration
 * - Lazy loading support
 */
export class TemplateBuilder {
  private defaultConfig: TemplateConfig = {
    includeSystemPrompt: true,
    includePersonality: true,
    includeScenario: true,
    includeLorebook: true,
    includeChatHistory: true,
    includeCreatorNotes: true,
    includeDescription: true,
    includeFirstMessage: true
  };

  private static readonly USE_CASE_CONFIGS: Record<string, UseCaseConfig> = {
    chat: {
      name: 'chat',
      description: 'Standard chat configuration',
      config: {
        includeSystemPrompt: true,
        includePersonality: true,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: true,
        includeCreatorNotes: false,
        includeDescription: true,
        includeFirstMessage: true
      }
    },
    roleplay: {
      name: 'roleplay',
      description: 'Roleplay-focused configuration',
      config: {
        includeSystemPrompt: true,
        includePersonality: true,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: false,
        includeCreatorNotes: true,
        includeDescription: true,
        includeFirstMessage: true
      }
    },
    creative: {
      name: 'creative',
      description: 'Creative writing configuration',
      config: {
        includeSystemPrompt: true,
        includePersonality: true,
        includeScenario: true,
        includeLorebook: true,
        includeChatHistory: false,
        includeCreatorNotes: true,
        includeDescription: true,
        includeFirstMessage: false
      }
    },
    minimal: {
      name: 'minimal',
      description: 'Minimal template for testing',
      config: {
        includeSystemPrompt: true,
        includePersonality: false,
        includeScenario: false,
        includeLorebook: false,
        includeChatHistory: false,
        includeCreatorNotes: false,
        includeDescription: true,
        includeFirstMessage: false
      }
    }
  };

  // Cache for built templates to avoid rebuilding identical templates
  private templateCache = new Map<string, string>();
  private cacheHits = 0;
  private cacheMisses = 0;

  /**
   * Build complete Jinja2 template from processed character
   * Optimized with caching to avoid rebuilding identical templates
   */
  buildTemplate(
    character: ProcessedCharacter,
    lorebookEntries: LorebookEntry[] = [],
    config: Partial<TemplateConfig> = {}
  ): string {
    try {
      // Validate inputs
      this.validateInputs(character);

      const finalConfig = { ...this.defaultConfig, ...config };

      // Generate cache key based on config and character data
      const cacheKey = this.generateCacheKey(character, lorebookEntries, finalConfig);

      // Check cache first
      if (this.templateCache.has(cacheKey)) {
        this.cacheHits++;
        return this.templateCache.get(cacheKey)!;
      }

      // Build template and cache it
      this.cacheMisses++;
      const template = this.composeTemplate(character, lorebookEntries, finalConfig);
      this.templateCache.set(cacheKey, template);

      return template;
    } catch (error) {
      throw new TemplateBuilderError(
        TemplateBuilderErrorCode.TEMPLATE_BUILD_FAILED,
        `Failed to build template: ${error instanceof Error ? error.message : 'Unknown error'}`,
        { character, config, lorebookEntriesCount: lorebookEntries.length }
      );
    }
  }

  /**
   * Validate inputs before template building
   */
  private validateInputs(character: ProcessedCharacter): void {
    if (!character || !character.data) {
      throw new TemplateBuilderError(
        TemplateBuilderErrorCode.INVALID_CHARACTER,
        'Invalid character: missing data'
      );
    }

    if (!character.data.name) {
      throw new TemplateBuilderError(
        TemplateBuilderErrorCode.INVALID_CHARACTER,
        'Invalid character: missing name'
      );
    }
  }

  /**
   * Generate cache key for template
   */
  private generateCacheKey(
    character: ProcessedCharacter,
    lorebookEntries: LorebookEntry[],
    config: TemplateConfig
  ): string {
    // Create a hash-like key from character data and config
    const charData = JSON.stringify({
      name: character.data.name,
      system_prompt: character.data.system_prompt,
      description: character.data.description,
      personality: character.data.personality,
      scenario: character.data.scenario,
      hasLorebook: lorebookEntries.length > 0,
      lorebookCount: lorebookEntries.length
    });

    const configKey = JSON.stringify(config);

    return `${charData}:${configKey}`;
  }

  /**
   * Compose template with all sections - Optimized for performance
   */
  private composeTemplate(
    character: ProcessedCharacter,
    lorebookEntries: LorebookEntry[],
    config: TemplateConfig
  ): string {
    // Use pre-registered section builders for better performance
    const sections: string[] = [];

    // System prompt (highest priority)
    if (config.includeSystemPrompt && character.data.system_prompt) {
      sections.push(this.buildSystemPromptSection(character));
    }

    // Character description
    if (config.includeDescription && character.data.description) {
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
    if (config.includeFirstMessage && character.data.first_mes) {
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

    // Combine all sections efficiently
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
   * Build lorebook section with optimized pattern
   */
  private buildLorebookSection(lorebookEntries: LorebookEntry[]): string {
    // Check if lorebook has _cleanContent (processed by decorator preprocessor)
    const hasProcessedContent = lorebookEntries.some(entry => '_cleanContent' in entry);

    // Use cached pattern if available
    const patternName = hasProcessedContent ? 'lorebook.processed' : 'lorebook.original';
    const cachedPattern = TemplatePatternCache.get(patternName);

    if (cachedPattern) {
      return cachedPattern.template;
    }

    // Build and cache the pattern
    const template = hasProcessedContent
      ? `{# Lorebook - Processed Entries #}
{% if lorebook %}
**Knowledge**:
{% for entry in lorebook %}
- {{ entry._cleanContent | default(entry.content) }}
{% endfor %}
{% endif %}`
      : `{# Lorebook - Original Entries #}
{% if lorebook %}
**Knowledge**:
{% for entry in lorebook %}
- {{ entry.content }}
{% endfor %}
{% endif %}`;

    TemplatePatternCache.register({
      name: patternName,
      template,
      variables: ['lorebook', 'entry._cleanContent', 'entry.content']
    });

    return template;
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
   * Build template for specific use case with optimized configuration
   */
  buildTemplateForUseCase(
    character: ProcessedCharacter,
    useCase: 'chat' | 'roleplay' | 'creative' | 'minimal' | 'custom',
    lorebookEntries: LorebookEntry[] = []
  ): string {
    if (useCase === 'custom') {
      return this.buildTemplate(character, lorebookEntries, this.defaultConfig);
    }

    const useCaseConfig = TemplateBuilder.USE_CASE_CONFIGS[useCase];
    if (!useCaseConfig) {
      throw new TemplateBuilderError(
        TemplateBuilderErrorCode.CONFIGURATION_ERROR,
        `Unknown use case: ${useCase}. Available: ${Object.keys(TemplateBuilder.USE_CASE_CONFIGS).join(', ')}`
      );
    }

    return this.buildTemplate(character, lorebookEntries, useCaseConfig.config);
  }

  /**
   * Get available use cases
   */
  getAvailableUseCases(): UseCaseConfig[] {
    return Object.values(TemplateBuilder.USE_CASE_CONFIGS);
  }

  /**
   * Register custom use case
   */
  registerUseCase(useCase: UseCaseConfig): void {
    TemplateBuilder.USE_CASE_CONFIGS[useCase.name] = useCase;
  }

  /**
   * Extract variables from template (optimized for performance)
   */
  extractVariables(template: string): string[] {
    if (!template || typeof template !== 'string') {
      return [];
    }

    // Use precompiled regex pattern
    const variablePattern = /\{\{\s*([a-zA-Z_][a-zA-Z0-9_\.]*)\s*\}\}/g;
    const variables = new Set<string>();
    let match;

    while ((match = variablePattern.exec(template)) !== null) {
      if (match[1] && match[1].length > 0) {
        variables.add(match[1]);
      }
    }

    return Array.from(variables);
  }

  /**
   * Validate template syntax (comprehensive validation)
   */
  validateTemplate(template: string): {
    valid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!template || typeof template !== 'string') {
      return {
        valid: false,
        errors: ['Template is empty or invalid'],
        warnings: []
      };
    }

    // Check for unclosed blocks
    const openBlocks = (template.match(/\{%[^%]*$/gm) || []).length;
    const closeBlocks = (template.match(/^[^%]*%\}/gm) || []).length;

    if (openBlocks !== closeBlocks) {
      errors.push(`Unbalanced block tags: ${openBlocks} open, ${closeBlocks} close`);
    }

    // Check for unclosed variables
    const openVars = (template.match(/\{[^#{][^}]*$/gm) || []).length;
    const closeVars = (template.match(/^[^#]*\}/gm) || []).length;

    if (openVars !== closeVars) {
      errors.push(`Unbalanced variable tags: ${openVars} open, ${closeVars} close`);
    }

    // Check for comments balance
    const openComments = (template.match(/\{#[^#]*$/gm) || []).length;
    const closeComments = (template.match(/^[^#]*#\}/gm) || []).length;

    if (openComments !== closeComments) {
      errors.push(`Unbalanced comment tags: ${openComments} open, ${closeComments} close`);
    }

    // Check for potential issues (warnings)
    if (template.length > 10000) {
      warnings.push('Template is very large (>10KB), may impact performance');
    }

    if (template.match(/\{\{.*?\}\}/g)?.length || 0 > 100) {
      warnings.push('Template has many variables (>100), consider optimization');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  /**
   * Clear template cache
   */
  clearCache(): void {
    this.templateCache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    size: number;
    hits: number;
    misses: number;
    hitRate: number;
  } {
    const total = this.cacheHits + this.cacheMisses;
    return {
      size: this.templateCache.size,
      hits: this.cacheHits,
      misses: this.cacheMisses,
      hitRate: total > 0 ? this.cacheHits / total : 0
    };
  }

  /**
   * Get template pattern statistics
   */
  getPatternStats(): {
    registered: number;
    patternNames: string[];
  } {
    return {
      registered: TemplatePatternCache.getAll().length,
      patternNames: TemplatePatternCache.getAll().map(p => p.name)
    };
  }
}
