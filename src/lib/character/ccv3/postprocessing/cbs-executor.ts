/**
 * CBS Postprocessor
 *
 * Executes CBS (Curly Braced Syntaxes) functions after Jinja2 rendering.
 * Processes markers like __RANDOM__, __ROLL__, __PICK__ and converts them to final values.
 *
 * 3-tier architecture component:
 * 1. Preprocessing Layer - CBSPreprocessor converts CBS to markers
 * 2. Jinja2 Template Layer - @huggingface/jinja renders templates
 * 3. Postprocessing Layer - This file executes functions
 */

import type { RenderContext } from '../renderer';
import type { CBSContext } from '../preprocessing/cbs-preprocessor';

export interface CBSExecutionResult {
  success: boolean;
  value?: string;
  error?: string;
}

/**
 * Simple random number generator with seeding support
 * Uses linear congruential generator for deterministic results
 */
class RandomNumberGenerator {
  private _seed: number = Date.now();

  /**
   * Seed the random number generator
   */
  seed(seed: number): void {
    this._seed = seed >>> 0; // Convert to unsigned 32-bit integer
  }

  /**
   * Get next random integer in range [min, max)
   */
  nextInt(min: number, max: number): number {
    if (max <= min) {
      return min;
    }

    // Linear congruential generator
    this._seed = (this._seed * 1664525 + 1013904223) >>> 0;

    // Map to range [0, 1)
    const random = this._seed / 0x100000000;

    // Map to [min, max)
    return min + Math.floor(random * (max - min));
  }

  /**
   * Get next random float in range [0, 1)
   */
  nextFloat(): number {
    this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
    return this._seed / 0x100000000;
  }
}

/**
 * CBS Postprocessor
 *
 * Executes CBS functions by pattern matching and replacement.
 * Maintains metadata about executed functions for debugging and analytics.
 */
export class CBSPostprocessor {
  private executedFunctions: string[] = [];
  private rng: RandomNumberGenerator;

  constructor() {
    this.rng = new RandomNumberGenerator();
  }

  /**
   * Process rendered text and execute all CBS functions
   */
  process(text: string, context: RenderContext): string {
    // Reset executed functions tracking
    this.executedFunctions = [];

    let result = text;

    // Execute all CBS function types
    result = this.executeRandomFunctions(result, context);
    result = this.executeRollFunctions(result);
    result = this.executePickFunctions(result, context);
    result = this.processJinjaComments(result);

    // Trim leading/trailing whitespace from template construction
    return result.trim();
  }

  /**
   * Execute random() functions
   * Format: __RANDOM_A_B_C__ → selects one randomly
   */
  private executeRandomFunctions(text: string, context: RenderContext): string {
    // First handle empty markers: __RANDOM__
    text = text.replace(/__RANDOM__/g, (match) => {
      this.executedFunctions.push('random:empty');
      return match; // Keep empty marker
    });

    // Then handle markers with values: __RANDOM_A_B_C__
    return text.replace(/__RANDOM_([^_]+(?:_[^_]+)*)__/g, (match, values) => {
      try {
        // Parse values: "A_B_C" → ["A", "B", "C"], then decode URL encoding
        const list = values.split('_').filter((v: string) => v.length > 0).map((v: string) => decodeURIComponent(v));

        if (list.length === 0) {
          this.executedFunctions.push('random:empty');
          return match; // Keep marker if no valid values
        }

        // Use Math.random() for true randomness (not affected by seed)
        const index = Math.floor(Math.random() * list.length);
        const selected = list[index];

        this.executedFunctions.push(`random:${list.length}options`);
        return selected;
      } catch (error) {
        this.executedFunctions.push('random:error');
        console.error('CBS Random function error:', error);
        return match; // Keep marker on error
      }
    });
  }

  /**
   * Execute pick() functions
   * Format: __PICK_A_B_C__ → deterministic selection based on turn count
   */
  private executePickFunctions(text: string, context: RenderContext): string {
    // First handle empty markers: __PICK__
    text = text.replace(/__PICK__/g, (match) => {
      this.executedFunctions.push('pick:empty');
      return match;
    });

    // Then handle markers with values: __PICK_A_B_C__
    return text.replace(/__PICK_([^_]+(?:_[^_]+)*)__/g, (match, values) => {
      try {
        // Parse values: "A_B_C" → ["A", "B", "C"], then decode URL encoding
        const list = values.split('_').filter((v: string) => v.length > 0).map((v: string) => decodeURIComponent(v));

        if (list.length === 0) {
          this.executedFunctions.push('pick:empty');
          return match;
        }

        // Deterministic selection based on turn count
        const turn = context.turnCount || 0;
        const seed = turn * 9301 + 49297; // Simple linear congruential generator seed

        // Create a new RNG instance for pick to avoid interference
        const pickRng = new RandomNumberGenerator();
        pickRng.seed(seed);

        const index = pickRng.nextInt(0, list.length);
        const selected = list[index];

        this.executedFunctions.push(`pick:${list.length}options@turn${turn}`);
        return selected;
      } catch (error) {
        this.executedFunctions.push('pick:error');
        console.error('CBS Pick function error:', error);
        return match;
      }
    });
  }

  /**
   * Execute roll() functions
   * Format: __ROLL_2d6__ → executes dice notation
   */
  private executeRollFunctions(text: string): string {
    // First handle empty markers: __ROLL__
    text = text.replace(/__ROLL__/g, (match) => {
      this.executedFunctions.push('roll:empty');
      return match;
    });

    // Then handle markers with values: __ROLL_2d6__
    return text.replace(/__ROLL_([^_]+(?:_[^_]+)*)__/g, (match, notation) => {
      try {
        // Parse notation: "2d6", "d20", "1d100", etc.
        const result = this.rollDice(notation);

        this.executedFunctions.push(`roll:${notation}`);
        return result.toString();
      } catch (error) {
        this.executedFunctions.push(`roll:${notation}:error`);
        console.error('CBS Roll function error:', error);
        return '1'; // Return 1 on error
      }
    });
  }

  /**
   * Process Jinja2 comment blocks
   * Removes {# comment #} blocks that were converted from {{comment:}}
   */
  private processJinjaComments(text: string): string {
    // Remove Jinja2 comment blocks
    return text.replace(/\{#[^#]*#\}/g, (match) => {
      this.executedFunctions.push('comment:removed');
      return ''; // Remove comment
    });
  }

  /**
   * Roll dice using standard notation
   * Supports: NdM, dM (where N is number of dice, M is number of sides)
   */
  private rollDice(notation: string): number {
    // Clean and normalize notation
    notation = notation.toLowerCase().replace(/\s+/g, '');

    // Match patterns: NdM, dM
    const match = notation.match(/^(\d*)d(\d+)$/);

    if (!match) {
      throw new Error(`Invalid dice notation: ${notation}`);
    }

    const count = match[1] ? parseInt(match[1], 10) : 1;
    const sides = parseInt(match[2], 10);

    if (count <= 0 || sides <= 0) {
      throw new Error(`Invalid dice parameters: count=${count}, sides=${sides}`);
    }

    if (count > 100) {
      throw new Error(`Too many dice: ${count} (max 100)`);
    }

    if (sides > 1000) {
      throw new Error(`Too many sides: ${sides} (max 1000)`);
    }

    // Roll all dice and sum
    let total = 0;
    for (let i = 0; i < count; i++) {
      // Use Math.random() for true randomness
      const roll = Math.floor(Math.random() * sides) + 1;
      total += roll;
    }

    return total;
  }

  /**
   * Get list of executed functions (for metadata)
   */
  getExecutedFunctions(): string[] {
    return [...this.executedFunctions];
  }

  /**
   * Get statistics about executed functions
   */
  getExecutionStats(): {
    total: number;
    byType: Record<string, number>;
  } {
    const byType: Record<string, number> = {};

    for (const func of this.executedFunctions) {
      const type = func.split(':')[0];
      byType[type] = (byType[type] || 0) + 1;
    }

    return {
      total: this.executedFunctions.length,
      byType
    };
  }

  /**
   * Reset execution tracking (for reuse)
   */
  reset(): void {
    this.executedFunctions = [];
  }
}
