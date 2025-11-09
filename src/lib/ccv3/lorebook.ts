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
    // 简单的关键词匹配
    const content = context.messageHistory.slice(-5).join(' ').toLowerCase();
    const keys = entry.keys.map(k => k.toLowerCase());

    let matches = false;
    let score = 0;

    if (entry.use_regex) {
      // 简单正则匹配
      matches = keys.some(key => {
        try {
          const regex = new RegExp(key, 'i');
          return regex.test(content);
        } catch {
          return false;
        }
      });
    } else {
      // 关键词匹配
      matches = keys.some(key => content.includes(key));
    }

    if (matches) {
      // 计算匹配得分（匹配关键词数量）
      score = keys.filter(key => content.includes(key)).length;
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
