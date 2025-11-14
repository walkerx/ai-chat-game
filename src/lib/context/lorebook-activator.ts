/**
 * Lorebook Activator Implementation
 *
 * Handles intelligent lorebook entry activation based on context relevance.
 * Provides keyword matching, scoring algorithms, and activation management.
 */

import {
  ActivatedLorebookEntry,
  LorebookMatch,
  LorebookStats,
  MatchingContext
} from './types';
import {
  ILorebookEntry,
  IChatMessage,
  IAppError,
  ErrorCode
} from '@/lib/shared';

/**
 * Matching configuration
 */
export interface MatchingConfig {
  enableRegexMatching: boolean;
  enableKeywordMatching: boolean;
  enableSecondaryKeys: boolean;
  scoreThreshold: number;
  maxActivations: number;
  caseSensitive: boolean;
  prioritizeConstants: boolean;
}

/**
 * Default matching configuration
 */
export const defaultMatchingConfig: MatchingConfig = {
  enableRegexMatching: true,
  enableKeywordMatching: true,
  enableSecondaryKeys: true,
  scoreThreshold: 0.3,
  maxActivations: 10,
  caseSensitive: false,
  prioritizeConstants: true
};

/**
 * Lorebook Activator implementation
 */
export class LorebookActivator {
  private readonly config: MatchingConfig;
  private activationHistory: Map<string, Date> = new Map();

  constructor(config: Partial<MatchingConfig> = {}) {
    this.config = { ...defaultMatchingConfig, ...config };
  }

  /**
   * Activate lorebook entries based on matching context
   */
  async activateEntries(
    entries: ILorebookEntry[],
    context: MatchingContext
  ): Promise<ActivatedLorebookEntry[]> {
    const startTime = Date.now();

    try {
      // Filter enabled entries
      const enabledEntries = entries.filter(entry => entry.enabled);
      if (enabledEntries.length === 0) {
        return [];
      }

      // Perform matching
      const matches = await this.performMatching(enabledEntries, context);

      // Sort by score and priority
      const sortedMatches = matches.sort((a, b) => {
        // Constants always come first if configured
        if (this.config.prioritizeConstants) {
          if (a.entry.constant && !b.entry.constant) return -1;
          if (!a.entry.constant && b.entry.constant) return 1;
        }

        // Then by score
        if (b.score !== a.score) {
          return b.score - a.score;
        }

        // Finally by priority and insertion order
        const priorityDiff = (b.entry.priority || 0) - (a.entry.priority || 0);
        if (priorityDiff !== 0) {
          return priorityDiff;
        }

        return a.entry.insertion_order - b.entry.insertion_order;
      });

      // Apply max activations limit
      const limitedMatches = sortedMatches.slice(0, this.config.maxActivations);

      // Convert to activated entries
      const activatedEntries: ActivatedLorebookEntry[] = limitedMatches.map(match => {
        const activated: ActivatedLorebookEntry = {
          ...match.entry,
          activationCount: this.getActivationCount(match.entry.id),
          lastActivated: new Date(),
          matchScore: match.score,
          position: this.determinePosition(match.entry),
          matchedKeys: match.matchedKeys,
          contextScore: this.calculateContextScore(match, context),
          priority: match.entry.priority
        };

        // Update activation history
        this.activationHistory.set(match.entry.id.toString(), new Date());

        return activated;
      });

      return activatedEntries;
    } catch (error) {
      throw new Error(`Lorebook activation failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get activation statistics for entries
   */
  async getActivationStats(entries: ILorebookEntry[]): Promise<LorebookStats> {
    const totalEntries = entries.length;
    let totalScore = 0;
    const keywordFrequency = new Map<string, number>();
    let lastActivationDate: Date | undefined;

    for (const entry of entries) {
      const activationCount = this.getActivationCount(entry.id);
      if (activationCount > 0) {
        totalScore += activationCount;

        // Track keyword frequency
        for (const keyword of entry.keys) {
          keywordFrequency.set(keyword, (keywordFrequency.get(keyword) || 0) + activationCount);
        }

        // Track last activation
        const lastActivated = this.activationHistory.get(entry.id.toString());
        if (lastActivated && (!lastActivationDate || lastActivated > lastActivationDate)) {
          lastActivationDate = lastActivated;
        }
      }
    }

    const activatedCount = Array.from(this.activationHistory.keys()).length;
    const averageScore = totalEntries > 0 ? totalScore / totalEntries : 0;

    // Get top keywords
    const topKeywords = Array.from(keywordFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([keyword]) => keyword);

    return {
      totalEntries,
      activatedCount,
      averageScore,
      topKeywords,
      lastActivationAt: lastActivationDate,
      activationFrequency: new Map(this.activationHistory)
    };
  }

  /**
   * Clear activation history
   */
  clearActivationHistory(): void {
    this.activationHistory.clear();
  }

  /**
   * Get activation history
   */
  getActivationHistory(): Map<string, Date> {
    return new Map(this.activationHistory);
  }

  // Private helper methods

  private async performMatching(
    entries: ILorebookEntry[],
    context: MatchingContext
  ): Promise<LorebookMatch[]> {
    const matches: LorebookMatch[] = [];

    for (const entry of entries) {
      const match = await this.matchEntry(entry, context);
      if (match.matches) {
        matches.push(match);
      }
    }

    return matches;
  }

  private async matchEntry(entry: ILorebookEntry, context: MatchingContext): Promise<LorebookMatch> {
    const startTime = Date.now();
    let matches = false;
    let score = 0;
    let matchedKeys: string[] = [];

    try {
      // Check if this is a constant entry (always active)
      if (entry.constant) {
        matches = true;
        score = 1.0;
        matchedKeys = ['constant'];
      } else {
        // Perform keyword matching
        if (this.config.enableKeywordMatching) {
          const keywordMatch = await this.matchKeywords(entry, context);
          if (keywordMatch.matches) {
            matches = true;
            score = Math.max(score, keywordMatch.score);
            matchedKeys.push(...keywordMatch.matchedKeys);
          }
        }

        // Perform regex matching
        if (this.config.enableRegexMatching && entry.use_regex) {
          const regexMatch = await this.matchRegex(entry, context);
          if (regexMatch.matches) {
            matches = true;
            score = Math.max(score, regexMatch.score);
            if (regexMatch.matchedKeys.length > matchedKeys.length) {
              matchedKeys = regexMatch.matchedKeys;
            }
          }
        }

        // Check secondary keys
        if (this.config.enableSecondaryKeys && entry.selective && entry.secondary_keys) {
          const secondaryMatch = await this.matchSecondaryKeys(entry, context);
          if (secondaryMatch.matches) {
            score = Math.max(score, secondaryMatch.score * 0.5); // Lower weight for secondary keys
          }
        }
      }

      // Apply score threshold
      if (score < this.config.scoreThreshold) {
        matches = false;
      }

      const tokens = this.estimateTokenCount(entry.content);

      return {
        entry,
        matches,
        score,
        tokens,
        position: entry.position || 'before_char',
        matchedKeys: Array.from(new Set(matchedKeys)), // Remove duplicates
        context: this.extractContext(matchedKeys, context),
        confidence: this.calculateConfidence(score, matchedKeys.length),
        activationReason: matches ? this.determineActivationReason(matchedKeys, score) : undefined
      };
    } catch (error) {
      throw new Error(`Entry matching failed for entry ${entry.id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async matchKeywords(entry: ILorebookEntry, context: MatchingContext): Promise<{
    matches: boolean;
    score: number;
    matchedKeys: string[];
  }> {
    const searchText = this.prepareSearchText(context);
    const matchedKeys: string[] = [];
    let totalMatches = 0;
    let possibleMatches = 0;

    for (const key of entry.keys) {
      possibleMatches++;
      const regex = new RegExp(
        this.escapeRegex(key),
        this.config.caseSensitive ? 'g' : 'gi'
      );

      const matches = searchText.match(regex);
      if (matches && matches.length > 0) {
        matchedKeys.push(key);
        totalMatches += matches.length;
      }
    }

    const score = possibleMatches > 0 ? totalMatches / possibleMatches : 0;

    return {
      matches: matchedKeys.length > 0,
      score: Math.min(score, 1.0),
      matchedKeys
    };
  }

  private async matchRegex(entry: ILorebookEntry, context: MatchingContext): Promise<{
    matches: boolean;
    score: number;
    matchedKeys: string[];
  }> {
    if (!entry.use_regex || !entry.keys || entry.keys.length === 0) {
      return { matches: false, score: 0, matchedKeys: [] };
    }

    const searchText = this.prepareSearchText(context);
    const matchedKeys: string[] = [];

    for (const key of entry.keys) {
      try {
        const regex = new RegExp(key, this.config.caseSensitive ? 'g' : 'gi');
        if (regex.test(searchText)) {
          matchedKeys.push(key);
        }
      } catch (error) {
        // Skip invalid regex patterns
        continue;
      }
    }

    return {
      matches: matchedKeys.length > 0,
      score: matchedKeys.length / Math.max(entry.keys.length, 1),
      matchedKeys
    };
  }

  private async matchSecondaryKeys(entry: ILorebookEntry, context: MatchingContext): Promise<{
    matches: boolean;
    score: number;
    matchedKeys: string[];
  }> {
    if (!entry.secondary_keys || entry.secondary_keys.length === 0) {
      return { matches: false, score: 0, matchedKeys: [] };
    }

    const searchText = this.prepareSearchText(context);
    const matchedKeys: string[] = [];

    for (const key of entry.secondary_keys) {
      const regex = new RegExp(
        this.escapeRegex(key),
        this.config.caseSensitive ? 'g' : 'gi'
      );

      if (regex.test(searchText)) {
        matchedKeys.push(key);
      }
    }

    return {
      matches: matchedKeys.length > 0,
      score: matchedKeys.length / Math.max(entry.secondary_keys.length, 1),
      matchedKeys
    };
  }

  private prepareSearchText(context: MatchingContext): string {
    const parts: string[] = [];

    // Add current message
    if (context.userMessage) {
      parts.push(context.userMessage);
    }

    // Add recent message history
    if (context.messageHistory && context.messageHistory.length > 0) {
      const recentMessages = context.messageHistory.slice(-5); // Last 5 messages
      for (const message of recentMessages) {
        parts.push(message.content);
      }
    }

    // Add current context variables
    if (context.contextVariables) {
      for (const [key, value] of context.contextVariables.entries()) {
        if (typeof value === 'string') {
          parts.push(value);
        }
      }
    }

    return parts.join(' ').toLowerCase();
  }

  private escapeRegex(text: string): string {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  private determinePosition(entry: ILorebookEntry): 'before_char' | 'after_char' | 'both' {
    return entry.position || 'before_char';
  }

  private calculateContextScore(match: LorebookMatch, context: MatchingContext): number {
    // Basic context scoring based on match position and recency
    let score = match.score;

    // Boost recent activations
    const activationRecency = this.getActivationRecency(match.entry.id);
    if (activationRecency < 300) { // Within 5 minutes
      score *= 1.2;
    } else if (activationRecency < 3600) { // Within 1 hour
      score *= 1.1;
    }

    return Math.min(score, 1.0);
  }

  private calculateConfidence(score: number, matchedKeys: number): number {
    // Confidence based on score strength and number of matched keys
    const scoreConfidence = score;
    const keyConfidence = Math.min(matchedKeys / 3, 1.0); // Normalize to max 3 keys

    return (scoreConfidence + keyConfidence) / 2;
  }

  private determineActivationReason(matchedKeys: string[], score: number): string {
    if (matchedKeys.includes('constant')) {
      return 'constant_entry';
    }
    if (score > 0.8) {
      return 'strong_keyword_match';
    }
    if (score > 0.5) {
      return 'moderate_keyword_match';
    }
    return 'weak_keyword_match';
  }

  private extractContext(matchedKeys: string[], context: MatchingContext): string {
    // Extract relevant context around matched keywords
    const searchText = this.prepareSearchText(context);
    const contexts: string[] = [];

    for (const key of matchedKeys.slice(0, 3)) { // Limit to top 3 keys
      const regex = new RegExp(
        this.escapeRegex(key),
        this.config.caseSensitive ? 'gi' : 'gi'
      );

      const match = searchText.match(regex);
      if (match && match.index !== undefined) {
        const start = Math.max(0, match.index - 50);
        const end = Math.min(searchText.length, match.index + key.length + 50);
        const contextSnippet = searchText.substring(start, end);
        contexts.push(contextSnippet);
      }
    }

    return contexts.join(' ... ');
  }

  private getActivationCount(entryId: string | number): number {
    const historyKey = entryId.toString();
    return this.activationHistory.has(historyKey) ? 1 : 0; // Simple count - could be enhanced
  }

  private getActivationRecency(entryId: string | number): number {
    const lastActivation = this.activationHistory.get(entryId.toString());
    if (!lastActivation) {
      return Infinity;
    }

    return Math.floor((Date.now() - lastActivation.getTime()) / 1000); // seconds
  }

  private estimateTokenCount(text: string): number {
    // Rough estimation: average 4 characters per token
    return Math.ceil(text.length / 4);
  }
}