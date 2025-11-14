/**
 * CCV3 - Lorebook Service
 * Lorebook处理服务 - 封装Lorebook相关逻辑
 */

import { LorebookContext, LorebookEntry } from '../../types/types';

export class LorebookService {
  /**
   * 创建初始Lorebook上下文
   */
  static createInitialContext(
    entries: LorebookEntry[],
    config: any = {}
  ): LorebookContext {
    return {
      availableEntries: entries,
      activeEntries: [],
      matchedKeys: [],
      maxEntries: config?.max_entries || 3,
      tokenBudget: config?.token_budget || 2000,
      activationCount: 0,
      scanDepth: config?.scan_depth || 3,
      recursiveScanning: config?.recursive_scanning || false,
    };
  }

  /**
   * 更新Lorebook激活
   */
  static updateActivation(
    context: LorebookContext,
    entries: LorebookEntry[]
  ): LorebookContext {
    if (entries.length === 0) {
      return context;
    }

    const now = new Date();
    const updatedActiveEntries = [...(context.activeEntries || [])];

    // 更新或添加条目
    for (const entry of entries) {
      const existingIndex = updatedActiveEntries.findIndex(
        ae => ae.entry.content === entry.content
      );

      if (existingIndex >= 0) {
        // 更新现有条目
        updatedActiveEntries[existingIndex] = {
          entry,
          activationCount: updatedActiveEntries[existingIndex].activationCount + 1,
          lastActivated: now,
        };
      } else {
        // 添加新条目
        updatedActiveEntries.push({
          entry,
          activationCount: 1,
          lastActivated: now,
        });
      }
    }

    // 按最近激活时间排序并限制数量
    const sortedEntries = updatedActiveEntries
      .sort((a, b) => b.lastActivated.getTime() - a.lastActivated.getTime())
      .slice(0, context.maxEntries);

    return {
      ...context,
      activeEntries: sortedEntries,
      activationCount: context.activationCount + entries.length,
      lastActivatedAt: now,
    };
  }

  /**
   * 追踪Lorebook激活
   */
  static trackActivation(
    session: any,
    entries: LorebookEntry[]
  ): void {
    if (entries.length === 0) return;

    // 更新元数据
    session.metadata.lorebookInjectionCount =
      (session.metadata.lorebookInjectionCount || 0) + 1;
    session.metadata.lastLorebookMatch = entries[0]?.keys?.join(', ') || 'unknown';

    // 更新上下文
    session.lorebookContext = this.updateActivation(session.lorebookContext, entries);
  }

  /**
   * 获取活跃的Lorebook条目
   */
  static getActiveEntries(context: LorebookContext): LorebookEntry[] {
    return (context.activeEntries || []).map(ae => ae.entry);
  }

  /**
   * 获取Lorebook统计
   */
  static getLorebookStats(context: LorebookContext): {
    availableCount: number;
    activeCount: number;
    totalActivations: number;
    hasActiveEntries: boolean;
  } {
    return {
      availableCount: context.availableEntries?.length || 0,
      activeCount: context.activeEntries?.length || 0,
      totalActivations: context.activationCount || 0,
      hasActiveEntries: (context.activeEntries?.length || 0) > 0,
    };
  }
}
