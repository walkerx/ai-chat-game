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

    // TODO: 实现更智能的摘要算法
    // 当前：简单提取关键事件
    const events = messages
      .filter(msg => msg.role !== 'system')
      .slice(-5) // Keep last 5 messages for summary
      .map(msg => msg.content.substring(0, GAME.SUBSTRING_PREVIEW_LENGTH))
      .join('; ');

    return events || '无重要事件';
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
