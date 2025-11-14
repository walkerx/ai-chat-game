/**
 * Decorator Parser
 *
 * Extracts and parses @@decorator syntax from lorebook entries.
 * Supports decorators like @@depth, @@activate_after, @@constant, @@position.
 */

import type { LorebookEntry } from '../lorebook';

// Define interfaces locally to avoid circular imports
export interface LorebookDecorator {
  name: string;
  value?: string;
  lineNumber: number;
}

export interface DecoratedLorebookEntry extends LorebookEntry {
  _parsedDecorators?: ParsedDecorator[];
  _cleanContent?: string;
}

export interface ParsedDecorator extends LorebookDecorator {
  name: string;
  value?: string;
  lineNumber: number;
  rawValue?: string;
  numericValue?: number;
  booleanValue?: boolean;
}

/**
 * Parse @@decorator syntax from lorebook content
 */
export class DecoratorParser {
  /**
   * Parse all decorators from lorebook entry content
   */
  parseDecorators(entry: LorebookEntry): ParsedDecorator[] {
    const decorators: ParsedDecorator[] = [];
    const content = entry.content || '';

    // Match @@decorator_name[:value] patterns
    // Decorators can appear anywhere in the content
    // Value can contain spaces when at end of content
    const decoratorPattern = /@@([a-zA-Z_][a-zA-Z0-9_]*)(?::([^@\n]+))?/g;
    let match: RegExpExecArray | null;

    while ((match = decoratorPattern.exec(content)) !== null) {
      const name = match[1].trim();
      const rawValue = match[2]?.trim();
      const lineNumber = this.calculateLineNumber(content, match.index);

      const decorator: ParsedDecorator = {
        name,
        value: rawValue,
        lineNumber,
        rawValue
      };

      // Parse value based on decorator type
      this.parseDecoratorValue(decorator);

      decorators.push(decorator);
    }

    return decorators;
  }

  /**
   * Extract clean content (content without decorators)
   */
  extractCleanContent(entry: LorebookEntry): string {
    const content = entry.content || '';
    // Remove all @@decorator patterns
    // Use a two-step process: first find all decorators, then remove them with their immediate values
    let result = content;
    result = result.replace(/@@[a-zA-Z_][a-zA-Z0-9_]*(?::[^\s@]+)?/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return result;
  }

  /**
   * Calculate line number where decorator appears
   */
  private calculateLineNumber(content: string, characterIndex: number): number {
    let lineNumber = 1;
    for (let i = 0; i < characterIndex && i < content.length; i++) {
      if (content[i] === '\n') {
        lineNumber++;
      }
    }
    return lineNumber;
  }

  /**
   * Parse decorator value based on decorator name
   */
  private parseDecoratorValue(decorator: ParsedDecorator): void {
    const value = decorator.value;

    // Handle constant decorator specially (no value needed)
    if (decorator.name.toLowerCase() === 'constant') {
      decorator.booleanValue = true;
      return;
    }

    if (!value) {
      return;
    }

    // Parse based on decorator type
    switch (decorator.name.toLowerCase()) {
      case 'depth':
      case 'activate_after':
      case 'position':
        // Numeric values
        const num = parseInt(value, 10);
        if (!isNaN(num)) {
          decorator.numericValue = num;
        }
        break;

      case 'user':
      case 'char':
      case 'bot':
        // String values (names)
        decorator.value = value;
        break;

      default:
        // Default: treat as string
        decorator.value = value;
    }
  }

  /**
   * Get all unique decorator names found in entries
   */
  getAllDecoratorNames(entries: LorebookEntry[]): string[] {
    const names = new Set<string>();
    for (const entry of entries) {
      const decorators = this.parseDecorators(entry);
      for (const decorator of decorators) {
        names.add(decorator.name);
      }
    }
    return Array.from(names).sort();
  }
}
