/**
 * CBS Preprocessor
 *
 * Handles preprocessing of Curly Braced Syntaxes (CBS) before Jinja2 rendering.
 * Converts CBS syntax to Jinja2-friendly markers and resolves nicknames.
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - This file
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - CBSPostprocessor executes functions
 */

import type { CCV3CharacterCard } from '../ccv3-types';
import type { RenderContext } from '../renderer';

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

/**
 * CBS Preprocessor
 *
 * Converts CBS syntax to Jinja2-friendly markers and processes nicknames.
 * Uses simple string replacement with regex patterns for efficiency.
 */
export class CBSPreprocessor {
  /**
   * Process character card for CBS compatibility
   */
  process(character: CCV3CharacterCard, context: RenderContext): ProcessedCharacter {
    // Create deep copy to avoid mutating original
    const processed = JSON.parse(JSON.stringify(character)) as CCV3CharacterCard;
    const markers: string[] = [];

    // 1. Process nicknames ({{char}}, {{user}}, {{<bot>}}, {{<custom>}})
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
  }

  /**
   * Process all nickname variations
   * Supports: {{char}}, {{user}}, {{<bot>}}, {{<name>}}
   */
  private processNicknames(
    character: CCV3CharacterCard,
    context: RenderContext
  ): void {
    // {{char}} should use the character NAME, not nickname
    const charName = character.data.name;
    // Use nickname only for display purposes in some contexts
    const displayName = character.data.nickname || character.data.name;
    const userName = context.user?.name || 'User';

    // Create nickname replacement function
    const replaceNicknames = (text: string): string => {
      if (!text) return text;

      return text
        // {{<name>}} - custom names (check FIRST to preserve custom tags)
        .replace(/\{\{\s*<\s*([^>]+)\s*>\s*\}\}/g, (match, name) => {
          const cleanName = name.trim();
          // If it's a known name (char, user, bot), use it
          if (cleanName === 'char' || cleanName === 'bot') return charName;
          if (cleanName === 'user') return userName;
          // For custom names, keep as variable for Jinja2
          return `{{${cleanName}}}`;
        })
        // {{char}} - character name
        .replace(/\{\{\s*char\s*\}\}/g, charName)
        // {{user}} - user name
        .replace(/\{\{\s*user\s*\}\}/g, userName)
        // {{<bot>}} - bot/character name (alias for {{char}})
        .replace(/\{\{\s*<\s*bot\s*>\s*\}\}/g, charName);
    };

    // Process all text fields
    const fieldsToProcess = [
      'description',
      'personality',
      'scenario',
      'system_prompt',
      'first_mes',
      'creator_notes',
      'post_history_instructions'
    ];

    for (const field of fieldsToProcess) {
      if (character.data[field]) {
        character.data[field] = replaceNicknames(character.data[field] as string);
      }
    }

    // Process alternate_greetings array
    if (character.data.alternate_greetings) {
      character.data.alternate_greetings = character.data.alternate_greetings.map(g =>
        replaceNicknames(g)
      );
    }

    // Process extensions if present
    if (character.data.extensions) {
      for (const [key, value] of Object.entries(character.data.extensions)) {
        if (typeof value === 'string') {
          character.data.extensions[key] = replaceNicknames(value);
        }
      }
    }
  }

  /**
   * Convert CBS syntax to Jinja2-friendly markers
   * These will be executed in postprocessing phase
   */
  private convertCBSSyntax(character: CCV3CharacterCard, markers: string[]): void {
    // Convert {{random:}} to __RANDOM__ markers
    const convertRandom = (text: string): string => {
      return text.replace(/\{\{\s*random:([^}]*)\}\}/g, (match, values) => {
        const cleanValues = values.trim();
        if (!cleanValues) {
          const marker = '__RANDOM__';
          markers.push(marker);
          return marker;
        }
        // Split by comma, then URL-encode each value to preserve spaces and special characters
        const valuesList = cleanValues.split(',').map((v: string) => encodeURIComponent(v.trim()));
        const marker = `__RANDOM_${valuesList.join('_')}__`;
        markers.push(marker);
        return marker;
      });
    };

    // Convert {{roll:}} to __ROLL__ markers
    const convertRoll = (text: string): string => {
      return text.replace(/\{\{\s*roll:([^}]*)\}\}/g, (match, notation) => {
        const cleanNotation = notation.trim();
        if (!cleanNotation) {
          const marker = '__ROLL__';
          markers.push(marker);
          return marker;
        }
        // Remove all spaces from notation to normalize it
        const normalizedNotation = cleanNotation.replace(/\s+/g, '');
        const marker = `__ROLL_${normalizedNotation}__`;
        markers.push(marker);
        return marker;
      });
    };

    // Convert {{pick:}} to __PICK__ markers
    const convertPick = (text: string): string => {
      return text.replace(/\{\{\s*pick:([^}]*)\}\}/g, (match, values) => {
        const cleanValues = values.trim();
        if (!cleanValues) {
          const marker = '__PICK__';
          markers.push(marker);
          return marker;
        }
        // Split by comma, then URL-encode each value to preserve spaces and special characters
        const valuesList = cleanValues.split(',').map((v: string) => encodeURIComponent(v.trim()));
        const marker = `__PICK_${valuesList.join('_')}__`;
        markers.push(marker);
        return marker;
      });
    };

    // Convert {{// comment}} to Jinja2 comment blocks
    const convertComments = (text: string): string => {
      // Remove {{// inline comments}} and any surrounding whitespace
      text = text.replace(/\s*\{\{\s*\/\/[^}]*\}\}\s*/g, '');
      // Convert {{comment: text}} to Jinja2 comments
      text = text.replace(/\{\{\s*comment:\s*([^}]*)\}\}/g, '{# $1 #}');
      return text;
    };

    // Apply conversions to all text fields
    const fieldsToProcess = [
      'description',
      'personality',
      'scenario',
      'system_prompt',
      'first_mes',
      'creator_notes',
      'post_history_instructions'
    ];

    for (const field of fieldsToProcess) {
      if (character.data[field]) {
        let content = character.data[field] as string;
        content = convertRandom(content);
        content = convertRoll(content);
        content = convertPick(content);
        content = convertComments(content);
        character.data[field] = content;
      }
    }

    // Process alternate_greetings array
    if (character.data.alternate_greetings) {
      character.data.alternate_greetings = character.data.alternate_greetings.map(g => {
        let content = g;
        content = convertRandom(content);
        content = convertRoll(content);
        content = convertPick(content);
        content = convertComments(content);
        return content;
      });
    }

    // Process extensions if present
    if (character.data.extensions) {
      for (const [key, value] of Object.entries(character.data.extensions)) {
        if (typeof value === 'string') {
          let content = value;
          content = convertRandom(content);
          content = convertRoll(content);
          content = convertPick(content);
          content = convertComments(content);
          character.data.extensions[key] = content;
        }
      }
    }
  }

  /**
   * Build CBS context for postprocessor execution
   */
  private buildCBSContext(
    character: CCV3CharacterCard,
    context: RenderContext
  ): CBSContext {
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
      randomSeed: (context.turnCount || 0) * 9301 + 49297
    };
  }

  /**
   * Extract CBS markers from text (for validation/testing)
   */
  extractMarkers(text: string): string[] {
    const markers: string[] = [];

    // Extract __RANDOM__ markers
    const randomMatches = text.match(/__RANDOM_[^_]+(?:_[^_]+)*__/g);
    if (randomMatches) markers.push(...randomMatches);

    // Extract __ROLL__ markers
    const rollMatches = text.match(/__ROLL_[^_]+(?:_[^_]+)*__/g);
    if (rollMatches) markers.push(...rollMatches);

    // Extract __PICK__ markers
    const pickMatches = text.match(/__PICK_[^_]+(?:_[^_]+)*__/g);
    if (pickMatches) markers.push(...pickMatches);

    return markers;
  }

  /**
   * Parse CBS marker to extract function and parameters
   */
  parseMarker(marker: string): { function: string; params: string } | null {
    // __RANDOM_A_B_C__
    const randomMatch = marker.match(/^__RANDOM_(.+)__$/);
    if (randomMatch) {
      return {
        function: 'random',
        params: randomMatch[1].replace(/_/g, ',')
      };
    }

    // __ROLL_2d6__
    const rollMatch = marker.match(/^__ROLL_(.+)__$/);
    if (rollMatch) {
      return {
        function: 'roll',
        params: rollMatch[1]
      };
    }

    // __PICK_A_B_C__
    const pickMatch = marker.match(/^__PICK_(.+)__$/);
    if (pickMatch) {
      return {
        function: 'pick',
        params: pickMatch[1].replace(/_/g, ',')
      };
    }

    return null;
  }
}
