import { GameSession, GameMessage } from './types';
import { GAME, SESSION } from './constants';

/**
 * 游戏状态管理器
 * 负责状态持久化、快照、恢复
 */
export class GameStateManager {
  private snapshots = new Map<string, GameSnapshot>();

  /**
   * 创建状态快照
   */
  createSnapshot(session: GameSession, saveName?: string): string {
    const snapshot: GameSnapshot = {
      id: `${SESSION.SNAPSHOT_PREFIX}${Date.now()}_${Math.random().toString(36).substring(2, 2 + SESSION.SNAPSHOT_ID_LENGTH)}`,
      sessionId: session.id,
      saveName: saveName || `自动保存 ${new Date().toLocaleString()}`,
      timestamp: new Date(),
      state: {
        ...session.state,
        // 深度复制避免引用
        player: { ...session.state.player },
        npcs: { ...session.state.npcs },
        world: { ...session.state.world },
      },
      history: [...session.history],
      metadata: {
        ...session.metadata,
      },
      compressed: false,
    };

    this.snapshots.set(snapshot.id, snapshot);
    return snapshot.id;
  }

  /**
   * 恢复快照
   */
  restoreSnapshot(snapshotId: string): GameSnapshot | null {
    return this.snapshots.get(snapshotId) || null;
  }

  /**
   * 获取会话的所有快照
   */
  getSessionSnapshots(sessionId: string): GameSnapshot[] {
    return Array.from(this.snapshots.values()).filter(
      snapshot => snapshot.sessionId === sessionId
    );
  }

  /**
   * 删除快照
   */
  deleteSnapshot(snapshotId: string): void {
    this.snapshots.delete(snapshotId);
  }

  /**
   * 压缩历史记录
   */
  compressHistory(
    history: GameMessage[],
    maxTokens: number = GAME.COMPRESSION_MAX_TOKENS
  ): { compressed: GameMessage[]; summary: string } {
    // 估算当前历史token数
    const estimatedTokens = this.estimateTokens(history);

    if (estimatedTokens <= maxTokens) {
      return { compressed: history, summary: '' };
    }

    // 策略：保留最近N回合 + 压缩旧历史
    const keepRecent = GAME.HISTORY_KEEP_RECENT;
    const recent = history.slice(-keepRecent);
    const older = history.slice(0, -keepRecent);

    // 创建摘要
    const summary = this.generateSummary(older);

    // 添加摘要到历史
    const compressed: GameMessage[] = [
      {
        id: 'summary',
        role: 'system',
        content: `历史摘要: ${summary}`,
        timestamp: new Date(),
      },
      ...recent,
    ];

    return { compressed, summary };
  }

  /**
   * 生成历史摘要
   */
  private generateSummary(messages: GameMessage[]): string {
    if (messages.length === 0) {
      return '游戏刚开始';
    }

    // 分析对话内容，提取关键信息
    const keyEvents: string[] = [];
    const playerActions: string[] = [];
    const npcInteractions: string[] = [];
    const locationChanges: string[] = [];
    const itemChanges: string[] = [];

    for (const message of messages) {
      if (message.role === 'assistant') {
        const content = message.content.toLowerCase();

        // 提取位置变化
        if (content.includes('前往') || content.includes('走进') || content.includes('来到')) {
          const locationMatch = content.match(/(?:前往|走进|来到)\s*([^\n。！!]+)/);
          if (locationMatch) {
            locationChanges.push(locationMatch[1].trim());
          }
        }

        // 提取物品获得
        if (content.includes('获得') || content.includes('得到') || content.includes('捡到')) {
          const itemMatch = content.match(/(?:获得|得到|捡到)\s*([^\n。！!]+)/);
          if (itemMatch) {
            itemChanges.push(itemMatch[1].trim());
          }
        }

        // 提取NPC交互
        if (content.includes('对') && content.includes('说')) {
          const npcMatch = content.match(/对\s*([^\n说]+)\s*说/);
          if (npcMatch) {
            npcInteractions.push(npcMatch[1].trim());
          }
        }
      } else if (message.role === 'user') {
        // 记录玩家重要行动
        const action = message.content.trim();
        if (action.length > 0 && action.length < 100) {
          playerActions.push(action);
        }
      }
    }

    // 构建摘要
    const summaryParts: string[] = [];

    if (locationChanges.length > 0) {
      const uniqueLocations = [...new Set(locationChanges)].slice(0, 3);
      summaryParts.push(`位置变化: ${uniqueLocations.join(' → ')}`);
    }

    if (itemChanges.length > 0) {
      const uniqueItems = [...new Set(itemChanges)].slice(0, 5);
      summaryParts.push(`获得物品: ${uniqueItems.join('、')}`);
    }

    if (npcInteractions.length > 0) {
      const uniqueNPCs = [...new Set(npcInteractions)].slice(0, 3);
      summaryParts.push(`NPC交互: ${uniqueNPCs.join('、')}`);
    }

    if (playerActions.length > 0) {
      const recentActions = playerActions.slice(-3);
      summaryParts.push(`玩家行动: ${recentActions.join('; ')}`);
    }

    if (summaryParts.length === 0) {
      return messages.length > 0
        ? `游戏进行了${messages.length}轮对话，玩家在探索世界。`
        : '游戏刚开始，尚未发生重要事件。';
    }

    return summaryParts.join(' | ');
  }

  /**
   * 估算token数量 (粗略)
   */
  private estimateTokens(messages: GameMessage[]): number {
    const totalChars = messages.reduce((sum, msg) => sum + msg.content.length, 0);
    return Math.ceil(totalChars / 4); // 粗略估算
  }

  /**
   * 创建分支点 (Git式分支)
   */
  createBranch(
    baseSnapshotId: string,
    branchName: string
  ): string | null {
    const baseSnapshot = this.snapshots.get(baseSnapshotId);
    if (!baseSnapshot) {
      return null;
    }

    const branchSnapshot: GameSnapshot = {
      ...baseSnapshot,
      id: `${SESSION.BRANCH_PREFIX}${Date.now()}_${Math.random().toString(36).substr(2, SESSION.BRANCH_ID_LENGTH)}`,
      saveName: `分支: ${branchName}`,
      timestamp: new Date(),
      branchFrom: baseSnapshotId,
    };

    this.snapshots.set(branchSnapshot.id, branchSnapshot);
    return branchSnapshot.id;
  }

  /**
   * 比较两个快照差异
   */
  compareSnapshots(snapshotAId: string, snapshotBId: string): SnapshotDiff | null {
    const snapshotA = this.snapshots.get(snapshotAId);
    const snapshotB = this.snapshots.get(snapshotBId);

    if (!snapshotA || !snapshotB) {
      return null;
    }

    return {
      sessionId: snapshotA.sessionId,
      snapshotA: snapshotA.saveName,
      snapshotB: snapshotB.saveName,
      turnDifference: snapshotB.state.turnCount - snapshotA.state.turnCount,
      timeDifference: snapshotB.timestamp.getTime() - snapshotA.timestamp.getTime(),
    };
  }
}

interface GameSnapshot {
  id: string;
  sessionId: string;
  saveName: string;
  timestamp: Date;
  state: GameSession['state'];
  history: GameMessage[];
  metadata: GameSession['metadata'];
  compressed: boolean;
  branchFrom?: string;
}

interface SnapshotDiff {
  sessionId: string;
  snapshotA: string;
  snapshotB: string;
  turnDifference: number;
  timeDifference: number;
}
