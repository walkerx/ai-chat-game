/**
 * CBS Preprocessor - Optimized
 *
 * Handles preprocessing of Curly Braced Syntaxes (CBS) before Jinja2 rendering.
 * Converts CBS syntax to Jinja2-friendly markers and resolves nicknames.
 *
 * Optimizations:
 * - Precompiled regex patterns for performance
 * - Type-safe conversion registry
 * - Efficient marker extraction
 * - Better error handling
 * - Reduced code duplication
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - This file
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - CBSPostprocessor executes functions
 */

import type { CCV3CharacterCard } from '../types/ccv3-types';

// Define RenderContext locally since it's not available from renderer
export interface RenderContext {
  turnCount: number;
  user?: {
    name: string;
    [key: string]: any;
  };
  [key: string]: any;
}

// ========================================
// Types and Interfaces
// ========================================

export interface CBSContext {
  turnCount: number;
  user: {
    name: string;
    [key: string]: any;
  };
  character: {
    name: string;
    nickname?: string;
    [key: string]: any;
  };
  randomSeed: number;
}

export interface ProcessedCharacter {
  data: {
    name: string;
    nickname?: string;
    description?: string;
    personality?: string;
    scenario?: string;
    system_prompt?: string;
    first_mes?: string;
    creator_notes?: string;
    alternate_greetings?: string[];
    [key: string]: any;
  };
  _cbsContext: CBSContext;
  _cbsMarkers: string[];
}

export interface CBSConversion {
  pattern: RegExp;
  markerGenerator: (params: string) => string;
  validator?: (params: string) => boolean;
}

export interface CBSConversionResult {
  text: string;
  markers: string[];
}

export interface NicknameContext {
  charName: string;
  displayName: string;
  userName: string;
}

// ========================================
// Conversion Registry
// ========================================

/**
 * Registry of CBS syntax conversions
 * Centralizes all CBS-to-marker conversions
 */
class CBSConversionRegistry {
  private static conversions: Map<string, CBSConversion> = new Map();

  static {
    // {{random:...}} conversion
    this.conversions.set('random', {
      pattern: /\{\{\s*random:([^}]*)\}\}/g,
      markerGenerator: (params: string) => {
        const cleanParams = params.trim();
        if (!cleanParams) return '__RANDOM__';
        const valuesList = cleanParams.split(',').map((v: string) => encodeURIComponent(v.trim()));
        return `__RANDOM_${valuesList.join('_')}__`;
      },
      validator: (params: string) => {
        // Allow empty params or comma-separated values
        return !params || params.split(',').every(v => v.trim().length > 0);
      }
    });

    // {{roll:...}} conversion
    this.conversions.set('roll', {
      pattern: /\{\{\s*roll:([^}]*)\}\}/g,
      markerGenerator: (params: string) => {
        const cleanParams = params.trim();
        if (!cleanParams) return '__ROLL__';
        const normalizedNotation = cleanParams.replace(/\s+/g, '');
        return `__ROLL_${normalizedNotation}__`;
      },
      validator: (params: string) => {
        // Basic dice notation validation
        if (!params) return true;
        return /^[0-9]*d[0-9]+([+-][0-9]+)?$/.test(params.trim());
      }
    });

    // {{pick:...}} conversion
    this.conversions.set('pick', {
      pattern: /\{\{\s*pick:([^}]*)\}\}/g,
      markerGenerator: (params: string) => {
        const cleanParams = params.trim();
        if (!cleanParams) return '__PICK__';
        const valuesList = cleanParams.split(',').map((v: string) => encodeURIComponent(v.trim()));
        return `__PICK_${valuesList.join('_')}__`;
      },
      validator: (params: string) => {
        // Allow empty params or comma-separated values
        return !params || params.split(',').every(v => v.trim().length > 0);
      }
    });
  }

  static get(name: string): CBSConversion | undefined {
    return this.conversions.get(name);
  }

  static getAll(): Map<string, CBSConversion> {
    return this.conversions;
  }
}

// ========================================
// Regex Pattern Cache
// ========================================

/**
 * Precompiled regex patterns for performance
 */
class CBSPatternCache {
  // Nickname patterns
  static readonly CUSTOM_NAME = /\{\{\s*<\s*([^>]+)\s*>\s*\}\}/g;
  static readonly CHAR_NAME = /\{\{\s*char\s*\}\}/g;
  static readonly USER_NAME = /\{\{\s*user\s*\}\}/g;
  static readonly BOT_NAME = /\{\{\s*<\s*bot\s*>\s*\}\}/g;

  // Comment patterns
  static readonly INLINE_COMMENT = /\s*\{\{\s*\/\/[^}]*\}\}\s*/g;
  static readonly COMMENT_BLOCK = /\{\{\s*comment:\s*([^}]*)\}\}/g;

  // Marker extraction patterns
  static readonly RANDOM_MARKER = /__RANDOM_[^_]+(?:_[^_]+)*__/g;
  static readonly ROLL_MARKER = /__ROLL_[^_]+(?:_[^_]+)*__/g;
  static readonly PICK_MARKER = /__PICK_[^_]+(?:_[^_]+)*__/g;

  // Generic marker pattern
  static readonly GENERIC_MARKER = /__[A-Z]+_[^_]+(?:_[^_]+)*__/g;

  /**
   * Validate dice notation (e.g., "2d6", "1d20+5")
   */
  static validateDiceNotation(notation: string): boolean {
    if (!notation || typeof notation !== 'string') return false;
    const trimmed = notation.trim();
    if (!trimmed) return true;
    return /^[0-9]*d[0-9]+([+-][0-9]+)?$/.test(trimmed);
  }
}

// ========================================
// CBS Preprocessor
// ========================================

/**
 * CBS Preprocessor - Optimized
 *
 * Converts CBS syntax to Jinja2-friendly markers and processes nicknames.
 * Optimized for performance with precompiled regex and type safety.
 */
export class CBSPreprocessor {
  private static instance: CBSPreprocessor | null = null;
  private conversionCache: Map<string, CBSConversionResult> = new Map();

  /**
   * Singleton pattern for caching efficiency
   */
  static getInstance(): CBSPreprocessor {
    if (!this.instance) {
      this.instance = new CBSPreprocessor();
    }
    return this.instance;
  }

  /**
   * Clear conversion cache
   */
  clearCache(): void {
    this.conversionCache.clear();
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; hits: number; misses: number } {
    return {
      size: this.conversionCache.size,
      hits: 0, // Could implement hit tracking
      misses: 0
    };
  }

  /**
   * Process character card for CBS compatibility
   */
  process(character: CCV3CharacterCard, context: RenderContext): ProcessedCharacter {
    try {
      // Validate inputs
      if (!character?.data) {
        throw new Error('Invalid character: missing data');
      }
      if (!context) {
        throw new Error('Invalid context: missing render context');
      }

      // Create deep copy to avoid mutating original
      const processed = JSON.parse(JSON.stringify(character)) as CCV3CharacterCard;
      const markers: string[] = [];

      // 1. Process nicknames
      this.processNicknames(processed, context);

      // 2. Convert CBS syntax to Jinja2 markers
      this.convertCBSSyntax(processed, markers);

      // 3. Build CBS context for postprocessor
      const cbsContext = this.buildCBSContext(processed, context);

      return {
        data: processed.data,
        _cbsContext: cbsContext,
        _cbsMarkers: markers
      };
    } catch (error) {
      throw new Error(`Failed to process character: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Process all nickname variations
   * Supports: {{char}}, {{user}}, {{<bot>}}, {{<name>}}
   */
  private processNicknames(character: CCV3CharacterCard, context: RenderContext): void {
    const nicknameCtx: NicknameContext = {
      charName: character.data.name,
      displayName: character.data.nickname || character.data.name,
      userName: context.user?.name || 'User'
    };

    const replaceNicknames = (text: string): string => {
      if (!text || typeof text !== 'string') return text;

      return text
        // {{<name>}} - custom names (check FIRST to preserve custom tags)
        .replace(CBSPatternCache.CUSTOM_NAME, (match, name) => {
          const cleanName = name.trim();
          // If it's a known name (char, user, bot), use it
          if (cleanName === 'char' || cleanName === 'bot') return nicknameCtx.charName;
          if (cleanName === 'user') return nicknameCtx.userName;
          // For custom names, keep as variable for Jinja2
          return `{{${cleanName}}}`;
        })
        // {{char}} - character name
        .replace(CBSPatternCache.CHAR_NAME, nicknameCtx.charName)
        // {{user}} - user name
        .replace(CBSPatternCache.USER_NAME, nicknameCtx.userName)
        // {{<bot>}} - bot/character name (alias for {{char}})
        .replace(CBSPatternCache.BOT_NAME, nicknameCtx.charName);
    };

    // Process all text fields efficiently
    this.processTextFields(character, replaceNicknames);
  }

  /**
   * Convert CBS syntax to Jinja2-friendly markers
   * These will be executed in postprocessing phase
   */
  private convertCBSSyntax(character: CCV3CharacterCard, markers: string[]): void {
    // Pre-define conversion functions using registry
    const conversions = [
      {
        name: 'random',
        fn: (text: string) => this.applyConversion(text, 'random', markers)
      },
      {
        name: 'roll',
        fn: (text: string) => this.applyConversion(text, 'roll', markers)
      },
      {
        name: 'pick',
        fn: (text: string) => this.applyConversion(text, 'pick', markers)
      }
    ];

    const convertComments = (text: string): string => {
      if (!text) return text;
      // Remove {{// inline comments}} and any surrounding whitespace
      text = text.replace(CBSPatternCache.INLINE_COMMENT, ' ');
      // Convert {{comment: text}} to Jinja2 comments
      text = text.replace(CBSPatternCache.COMMENT_BLOCK, '{# $1 #}');
      return text;
    };

    // Apply conversions to all text fields
    this.processTextFields(character, (text: string) => {
      let processed = text;
      for (const conversion of conversions) {
        processed = conversion.fn(processed);
      }
      processed = convertComments(processed);
      return processed;
    });
  }

  /**
   * Apply a specific conversion using the registry
   */
  private applyConversion(text: string, conversionName: string, markers: string[]): string {
    const conversion = CBSConversionRegistry.get(conversionName);
    if (!conversion) return text;

    return text.replace(conversion.pattern, (match, params) => {
      try {
        // Validate parameters if validator exists
        if (conversion.validator && !conversion.validator(params)) {
          // Console removed: console.warn(`Invalid parameters for ${conversionName}: ${params}`);
          return match; // Keep original if invalid
        }

        const marker = conversion.markerGenerator(params);
        markers.push(marker);
        return marker;
      } catch (error) {
        console.error(`Error processing ${conversionName}:`, error);
        return match; // Keep original on error
      }
    });
  }

  /**
   * Process all text fields in character data efficiently
   */
  private processTextFields(character: CCV3CharacterCard, processor: (text: string) => string): void {
    const textFields = [
      'description',
      'personality',
      'scenario',
      'system_prompt',
      'first_mes',
      'creator_notes',
      'post_history_instructions'
    ];

    // Process main text fields
    for (const field of textFields) {
      if (character.data[field] && typeof character.data[field] === 'string') {
        character.data[field] = processor(character.data[field] as string);
      }
    }

    // Process alternate_greetings array
    if (Array.isArray(character.data.alternate_greetings)) {
      character.data.alternate_greetings = character.data.alternate_greetings.map(g =>
        typeof g === 'string' ? processor(g) : g
      );
    }

    // Process extensions
    if (character.data.extensions && typeof character.data.extensions === 'object') {
      for (const [key, value] of Object.entries(character.data.extensions)) {
        if (typeof value === 'string') {
          character.data.extensions[key] = processor(value);
        }
      }
    }
  }

  /**
   * Build CBS context for postprocessor execution
   */
  private buildCBSContext(character: CCV3CharacterCard, context: RenderContext): CBSContext {
    return {
      turnCount: context.turnCount || 0,
      user: {
        ...context.user,
        name: context.user?.name || 'User'
      },
      character: {
        ...character.data,
        name: character.data.name,
        nickname: character.data.nickname
      },
      // Deterministic seed based on turn count
      randomSeed: this.calculateRandomSeed(context.turnCount || 0)
    };
  }

  /**
   * Calculate deterministic random seed
   */
  private calculateRandomSeed(turnCount: number): number {
    // Using a simple linear congruential generator formula
    // Seed = (turnCount * a + c) % m
    // a = 9301, c = 49297, m = 233280
    return (turnCount * 9301 + 49297) % 233280;
  }

  /**
   * Extract CBS markers from text (for validation/testing)
   */
  extractMarkers(text: string): string[] {
    if (!text || typeof text !== 'string') return [];

    const markers: Set<string> = new Set();

    // Extract all marker types
    const patterns = [
      CBSPatternCache.RANDOM_MARKER,
      CBSPatternCache.ROLL_MARKER,
      CBSPatternCache.PICK_MARKER
    ];

    for (const pattern of patterns) {
      const matches = text.match(pattern);
      if (matches) {
        matches.forEach(marker => markers.add(marker));
      }
    }

    return Array.from(markers);
  }

  /**
   * Parse CBS marker to extract function and parameters
   */
  parseMarker(marker: string): { function: string; params: string } | null {
    if (!marker || typeof marker !== 'string') return null;

    // Generic marker parsing
    const match = marker.match(/^__([A-Z]+)_(.+)__$/);
    if (!match) return null;

    const [, functionName, paramsEncoded] = match;
    const lowerFunction = functionName.toLowerCase();

    // Decode parameters (reverse the encoding from markerGenerator)
    const params = paramsEncoded.replace(/_/g, ',');

    return {
      function: lowerFunction,
      params
    };
  }

  /**
   * Validate CBS syntax in text
   */
  validateSyntax(text: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!text) return { valid: true, errors: [] };

    // Check for unmatched CBS blocks
    const openCBS = (text.match(/\{\{[^}]*$/gm) || []).length;
    const closeCBS = (text.match(/^[^{]*\}\}/gm) || []).length;

    if (openCBS !== closeCBS) {
      errors.push(`Unmatched CBS blocks: ${openCBS} opening, ${closeCBS} closing`);
    }

    // Check for invalid roll notation
    const rollMatches = text.match(/\{\{\s*roll:([^}]*)\}\}/g) || [];
    for (const match of rollMatches) {
      const params = match.replace(/\{\{\s*roll:\s*/, '').replace(/\}\}/, '').trim();
      if (params && !CBSPatternCache.validateDiceNotation(params)) {
        errors.push(`Invalid dice notation: ${params}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

// Export singleton instance
export const cbsPreprocessor = CBSPreprocessor.getInstance();
