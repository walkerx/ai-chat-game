/**
 * CCV3 Lorebook - Simplified
 * 合并了：api.ts, matcher.ts, token-budget.ts, decorators.ts, types.ts
 * 保留核心功能但简化设计
 */

import { z } from 'zod';

export const LorebookEntrySchema = z.object({
  keys: z.array(z.string()),
  content: z.string(),
  extensions: z.record(z.any()).optional(),
  enabled: z.boolean().default(true),
  insertion_order: z.number().default(0),
  use_regex: z.boolean().default(false),
  constant: z.boolean().default(false)
});

export type LorebookEntry = z.infer<typeof LorebookEntrySchema> & {
  id?: string | number;
  name?: string;
  comment?: string;
  _decorators?: Map<string, any>;
  _lastMatched?: number;
  _matchCount?: number;
};

export interface MatchingContext {
  turnCount: number;
  messageHistory: string[];
  tokenBudget?: number;
  scanDepth?: number;
  recursiveScanning?: boolean;
}

export interface MatchingResult {
  entry: LorebookEntry;
  matches: boolean;
  score: number;
  tokens: number;
  position?: 'before_char' | 'after_char' | 'both';
  decorators?: Map<string, any>;
}

export class LorebookMatcher {
  private entries: LorebookEntry[] = [];
  private globalEntries: LorebookEntry[] = [];

  addEntry(entry: LorebookEntry): void {
    this.entries.push(entry);
  }

  addGlobalEntry(entry: LorebookEntry): void {
    this.globalEntries.push(entry);
  }

  match(entry: LorebookEntry, context: MatchingContext): MatchingResult {
    // Check if entry is enabled
    if (entry.enabled === false) {
      return {
        entry,
        matches: false,
        score: 0,
        tokens: this.estimateTokens(entry.content)
      };
    }

    // If constant is true, always match (unless use_regex is true, then ignore constant)
    if (entry.constant && !entry.use_regex) {
      const result = {
        entry,
        matches: true,
        score: 1, // Give constant entries a positive score
        tokens: this.estimateTokens(entry.content)
      };
      return result;
    }

    // Get lorebook context for scan_depth
    const lorebookContext = context as any;
    const scanDepth = lorebookContext.scanDepth || 3; // Default scan_depth is 3 per spec

    // Limit messages to scan_depth
    const messagesToScan = context.messageHistory.slice(-scanDepth);
    const content = messagesToScan.join(' ');

    // Apply case sensitivity
    const caseSensitive = (entry as any).case_sensitive;
    const searchContent = caseSensitive ? content : content.toLowerCase();
    const keys = (entry.keys || []).map(k => caseSensitive ? k : k.toLowerCase());
    const secondaryKeys = ((entry as any).secondary_keys || []).map((k: string) =>
      caseSensitive ? k : k.toLowerCase()
    );

    let matches = false;
    let score = 0;

    if (entry.use_regex) {
      // Regex matching
      if (keys.length > 0) {
        matches = keys.some(key => {
          try {
            // For regex, we need to use original content but check case sensitivity
            const testContent = caseSensitive ? content : content.toLowerCase();
            const testKey = caseSensitive ? key : key.toLowerCase();
            const regex = new RegExp(testKey);
            return regex.test(testContent);
          } catch {
            return false;
          }
        });
        // Calculate score based on number of matching regex patterns
        score = keys.filter(key => {
          try {
            const testContent = caseSensitive ? content : content.toLowerCase();
            const testKey = caseSensitive ? key : key.toLowerCase();
            const regex = new RegExp(testKey);
            return regex.test(testContent);
          } catch {
            return false;
          }
        }).length;
      }
    } else {
      // String matching
      if (keys.length > 0) {
        matches = keys.some(key => searchContent.includes(key));
        // Calculate score based on number of matching keys
        score = keys.filter(key => searchContent.includes(key)).length;
      }

      // Check secondary_keys if selective is true
      const selective = (entry as any).selective;
      if (selective && secondaryKeys.length > 0) {
        // All secondary keys must be present
        const allSecondaryPresent = secondaryKeys.every((key: string) =>
          searchContent.includes(key)
        );
        if (!allSecondaryPresent) {
          matches = false;
        }
      }
    }

    return {
      entry,
      matches,
      score,
      tokens: this.estimateTokens(entry.content)
    };
  }

  private estimateTokens(text: string): number {
    return Math.ceil(text.length / 4); // 简单估算
  }

  getAllEntries(): LorebookEntry[] {
    return [...this.entries, ...this.globalEntries];
  }

  clearGlobalEntries(): void {
    this.globalEntries = [];
  }
}

export class LorebookUpdater {
  private matcher = new LorebookMatcher();

  async update(entries: LorebookEntry[], context: MatchingContext) {
    // 执行匹配
    const results = entries.map(entry => this.matcher.match(entry, context));
    const matched = results.filter(r => r.matches);

    // 按得分排序
    matched.sort((a, b) => b.score - a.score);

    // 计算token预算
    const budget = context.tokenBudget || 2000;
    let totalTokens = 0;
    const fittedResults: MatchingResult[] = [];

    for (const result of matched) {
      if (totalTokens + result.tokens <= budget || result.entry.constant) {
        fittedResults.push(result);
        totalTokens += result.tokens;
      } else {
        break;
      }
    }

    return {
      entries: fittedResults,
      totalTokens,
      withinBudget: totalTokens <= budget,
      metadata: {
        entriesMatched: fittedResults.length,
        entriesRejected: results.length - fittedResults.length,
        budgetUsed: totalTokens,
        budgetLimit: budget
      }
    };
  }
}

// 便利函数
export function createLorebookMatcher() {
  return new LorebookMatcher();
}

export function createLorebookUpdater() {
  return new LorebookUpdater();
}
