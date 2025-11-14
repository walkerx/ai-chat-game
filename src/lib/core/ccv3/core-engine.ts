/**
 * CCV3 Core Engine - Focused on Character Processing Only
 *
 * This is the refactored version of CCV3TemplateEngine that focuses solely on
 * character parsing, validation, and core processing capabilities.
 * Session management and AI orchestration have been moved to appropriate layers.
 */

import {
  ICharacter,
  ILorebookEntry,
  IAppError,
  ErrorCode
} from '@/lib/shared';

// Import our new context components
import {
  DynamicRenderer,
  LorebookActivator,
  createDynamicRenderer,
  createLorebookActivator,
  defaultOptimizationConfig,
  type ITemplate,
  type MatchingConfig
} from '@/lib/context';

// Legacy imports for compatibility
import { CCV3CharacterCard } from '@/lib/character/types';

/**
 * CCV3 Core Engine configuration
 */
export interface CoreEngineConfig {
  maxTokenEstimate?: number;
  enableCaching?: boolean;
  optimizationSettings?: Partial<typeof defaultOptimizationConfig>;
  matchingConfig?: Partial<MatchingConfig>;
}

/**
 * Character parsing result
 */
export interface ParsedCharacter {
  character: ICharacter;
  lorebookEntries: ILorebookEntry[];
  templates: ITemplate[];
  metadata: {
    version: string;
    sourceFormat: 'ccv3' | 'charx' | 'other';
    parsedAt: Date;
    validationWarnings: string[];
  };
}

/**
 * Character validation result
 */
export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  score: number; // 0-100
}

/**
 * CCV3 Core Engine - Focused solely on character processing
 */
export class CCV3CoreEngine {
  private dynamicRenderer: DynamicRenderer;
  private lorebookActivator: LorebookActivator;

  constructor(config: CoreEngineConfig = {}) {
    const optimizationConfig = {
      ...defaultOptimizationConfig,
      ...config.optimizationSettings
    };

    this.dynamicRenderer = createDynamicRenderer(optimizationConfig);
    this.lorebookActivator = createLorebookActivator(config.matchingConfig);
  }

  /**
   * Parse character data from various formats
   */
  async parseCharacter(characterData: any): Promise<ParsedCharacter> {
    try {
      const startTime = Date.now();

      // Determine format and parse
      let parsed: CCV3CharacterCard;
      let sourceFormat: 'ccv3' | 'charx' | 'other' = 'other';

      if (characterData.spec === 'chara' || characterData.ext?.data) {
        // CCV3 format
        parsed = this.parseCCV3Format(characterData);
        sourceFormat = 'ccv3';
      } else if (characterData.chara) {
        // CharX format
        parsed = this.parseCharXFormat(characterData);
        sourceFormat = 'charx';
      } else {
        throw new Error('Unsupported character format');
      }

      // Validate parsed data
      const validation = this.validateCharacter(parsed);

      // Convert to common interfaces
      const character = this.convertToICharacter(parsed);
      const lorebookEntries = this.convertToILorebookEntries(parsed.data?.lorebook || []);
      const templates = this.convertToITemplates(parsed);

      // Preprocess templates for better performance
      if (templates.length > 0) {
        await this.dynamicRenderer.preprocessTemplates(templates);
      }

      return {
        character,
        lorebookEntries,
        templates,
        metadata: {
          version: parsed.spec || 'unknown',
          sourceFormat,
          parsedAt: new Date(),
          validationWarnings: validation.warnings
        }
      };
    } catch (error) {
      throw new Error(`Character parsing failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Validate character data
   */
  validateCharacter(characterData: any): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let score = 100;

    // Basic structure validation
    if (!characterData) {
      errors.push('Character data is null or undefined');
      return { isValid: false, errors, warnings, score: 0 };
    }

    // Name validation
    if (!characterData.data?.name) {
      errors.push('Character name is required');
      score -= 30;
    }

    // Description validation
    if (!characterData.data?.description || characterData.data.description.length < 10) {
      warnings.push('Character description is missing or too short');
      score -= 10;
    }

    // First message validation
    if (!characterData.data?.first_mes) {
      warnings.push('First message is missing');
      score -= 10;
    }

    // Lorebook validation
    if (characterData.data?.lorebook) {
      const lorebookValidation = this.validateLorebookEntries(characterData.data.lorebook);
      warnings.push(...lorebookValidation.warnings);
      score -= lorebookValidation.scorePenalty;
    }

    // Format-specific validation
    if (characterData.spec === 'chara') {
      const ccv3Validation = this.validateCCV3Format(characterData);
      errors.push(...ccv3Validation.errors);
      warnings.push(...ccv3Validation.warnings);
      score -= ccv3Validation.scorePenalty;
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      score: Math.max(0, score)
    };
  }

  /**
   * Render templates with character context
   */
  async renderTemplate(
    templateId: string,
    character: ICharacter,
    context: Record<string, any> = {}
  ): Promise<{ content: string; tokenCount: number }> {
    // Get template from character data or use default
    const template = this.getTemplateById(templateId, character);
    if (!template) {
      throw new Error(`Template with id ${templateId} not found`);
    }

    // Merge character data with context
    const mergedContext = {
      character: character,
      ...context
    };

    // Render using dynamic renderer
    const result = await this.dynamicRenderer.renderTemplate(template, mergedContext);

    return {
      content: result.content,
      tokenCount: result.tokenCount
    };
  }

  /**
   * Get engine statistics
   */
  getStatistics(): {
    cacheStatistics: any;
    activationStatistics: any;
  } {
    return {
      cacheStatistics: this.dynamicRenderer.getCacheStatistics(),
      activationStatistics: this.lorebookActivator.getActivationHistory().size
    };
  }

  /**
   * Clear all caches
   */
  clearCaches(): void {
    this.dynamicRenderer.clearCaches();
    this.lorebookActivator.clearActivationHistory();
  }

  // Private helper methods

  private parseCCV3Format(data: any): CCV3CharacterCard {
    // CCV3 format parsing logic
    return {
      spec: 'chara',
      data: {
        name: data.data?.name || '',
        description: data.data?.description || '',
        personality: data.data?.personality || '',
        scenario: data.data?.scenario || '',
        first_mes: data.data?.first_mes || '',
        mes_example: data.data?.mes_example || '',
        background: data.data?.background || {},
        lorebook: data.data?.lorebook || []
      },
      ...data
    };
  }

  private parseCharXFormat(data: any): CCV3CharacterCard {
    // CharX format parsing logic
    const chara = data.chara;
    return {
      spec: 'chara',
      data: {
        name: chara.name || '',
        description: chara.desc || '',
        personality: chara.personality || '',
        scenario: chara.scenario || '',
        first_mes: chara.first_mes || '',
        mes_example: chara.example_dialogue || '',
        background: data.background || {},
        lorebook: data.world_info?.lorebook || []
      }
    };
  }

  private convertToICharacter(parsed: CCV3CharacterCard): ICharacter {
    return {
      id: parsed.data?.name?.toLowerCase().replace(/\s+/g, '_') || 'unknown',
      name: parsed.data?.name || 'Unknown',
      description: parsed.data?.description || '',
      personality: parsed.data?.personality || '',
      background: parsed.data?.background || {},
      firstMessage: parsed.data?.first_mes || '',
      messageExamples: parsed.data?.mes_example || '',
      avatar: parsed.data?.avatar || '',
      tags: parsed.data?.tags || [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
  }

  private convertToILorebookEntries(lorebookData: any): ILorebookEntry[] {
    if (!Array.isArray(lorebookData)) {
      return [];
    }

    return lorebookData.map((entry, index) => ({
      id: entry.id || index,
      keys: Array.isArray(entry.keys) ? entry.keys : [entry.key || ''].filter(Boolean),
      content: entry.content || '',
      enabled: entry.enabled !== false,
      insertion_order: entry.insertion_order || index,
      use_regex: entry.use_regex || false,
      constant: entry.constant || false,
      name: entry.name || `Entry ${index + 1}`,
      comment: entry.comment || '',
      priority: entry.priority || 0,
      selective: entry.selective || false,
      secondary_keys: entry.secondary_keys || [],
      position: entry.position || 'before_char',
      tokens: this.estimateTokens(entry.content || '')
    }));
  }

  private convertToITemplates(parsed: CCV3CharacterCard): ITemplate[] {
    const templates: ITemplate[] = [];

    // Add system message template
    if (parsed.data?.description) {
      templates.push({
        id: 'system_prompt',
        type: 'system',
        content: `You are ${parsed.data.name}. ${parsed.data.description}`,
        variables: ['name', 'description']
      });
    }

    // Add first message template
    if (parsed.data?.first_mes) {
      templates.push({
        id: 'first_message',
        type: 'character',
        content: parsed.data.first_mes,
        variables: []
      });
    }

    return templates;
  }

  private getTemplateById(templateId: string, character: ICharacter): ITemplate | null {
    // In a real implementation, this would look up templates from character data
    // For now, return a basic template structure
    const templates: Record<string, ITemplate> = {
      'system_prompt': {
        id: 'system_prompt',
        type: 'system',
        content: `You are ${character.name}. ${character.description}`,
        variables: ['name', 'description']
      },
      'first_message': {
        id: 'first_message',
        type: 'character',
        content: character.firstMessage,
        variables: []
      }
    };

    return templates[templateId] || null;
  }

  private validateLorebookEntries(lorebookData: any): { warnings: string[]; scorePenalty: number } {
    const warnings: string[] = [];
    let scorePenalty = 0;

    if (!Array.isArray(lorebookData)) {
      return { warnings: ['Lorebook is not an array'], scorePenalty: 5 };
    }

    lorebookData.forEach((entry, index) => {
      if (!entry.keys || !Array.isArray(entry.keys) || entry.keys.length === 0) {
        warnings.push(`Lorebook entry ${index + 1} has no valid keys`);
        scorePenalty += 2;
      }

      if (!entry.content || entry.content.trim().length === 0) {
        warnings.push(`Lorebook entry ${index + 1} has empty content`);
        scorePenalty += 3;
      }
    });

    return { warnings, scorePenalty };
  }

  private validateCCV3Format(data: any): { errors: string[]; warnings: string[]; scorePenalty: number } {
    const errors: string[] = [];
    const warnings: string[] = [];
    let scorePenalty = 0;

    if (!data.data) {
      errors.push('CCV3 format requires data field');
      scorePenalty += 20;
    }

    return { errors, warnings, scorePenalty };
  }

  private estimateTokens(text: string): number {
    // Rough estimation: 4 characters per token
    return Math.ceil(text.length / 4);
  }
}