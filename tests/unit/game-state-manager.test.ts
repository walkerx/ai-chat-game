/**
 * Unit tests for GameStateManager
 */

import { GameStateManager } from '@/lib/game-state-manager';
import { GameSession, GameMessage } from '@/lib/types';
import { GAME, SESSION } from '@/lib/constants';

// Mock constants
jest.mock('@/lib/constants', () => ({
  GAME: {
    COMPRESSION_MAX_TOKENS: 8000,
    HISTORY_KEEP_RECENT: 10,
  },
  SESSION: {
    SNAPSHOT_PREFIX: 'snapshot_',
    SNAPSHOT_ID_LENGTH: 9,
  },
}));

describe('GameStateManager', () => {
  let stateManager: GameStateManager;

  beforeEach(() => {
    stateManager = new GameStateManager();
  });

  describe('createSnapshot', () => {
    it('should create a snapshot with generated ID', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100, mana: 50 },
            inventory: ['item1'],
            location: 'location1',
            health: 100,
            maxHealth: 100,
          },
          npcs: { npc1: { id: 'npc1', name: 'NPC1', description: 'Desc', dialogue: 'Hello' } },
          world: { key: 'value' },
          turnCount: 5,
        },
        history: [],
        metadata: {
          createdAt: new Date('2024-01-01'),
          lastActiveAt: new Date('2024-01-01'),
          tokensUsed: 100,
          totalTurns: 5,
        },
        aiProvider: 'openai',
      };

      const snapshotId = stateManager.createSnapshot(mockSession);

      expect(snapshotId).toBeDefined();
      expect(snapshotId).toMatch(/^snapshot_/);

      const snapshot = stateManager.restoreSnapshot(snapshotId);
      expect(snapshot).toBeDefined();
      expect(snapshot!.sessionId).toBe('session_123');
      expect(snapshot!.saveName).toContain('自动保存');
    });

    it('should create snapshot with custom name', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100 },
            inventory: [],
            location: 'loc',
            health: 100,
            maxHealth: 100,
          },
          npcs: {},
          world: {},
          turnCount: 0,
        },
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          tokensUsed: 0,
          totalTurns: 0,
        },
        aiProvider: 'openai',
      };

      const snapshotId = stateManager.createSnapshot(mockSession, 'My Custom Save');

      const snapshot = stateManager.restoreSnapshot(snapshotId);
      expect(snapshot!.saveName).toBe('My Custom Save');
    });

    it('should create deep copy of session state', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100, mana: 50 },
            inventory: ['item1'],
            location: 'location1',
            health: 100,
            maxHealth: 100,
          },
          npcs: { npc1: { id: 'npc1', name: 'NPC1', description: 'Desc', dialogue: 'Hello' } },
          world: { key: 'value' },
          turnCount: 5,
        },
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          tokensUsed: 0,
          totalTurns: 0,
        },
        aiProvider: 'openai',
      };

      const snapshotId = stateManager.createSnapshot(mockSession);
      const snapshot = stateManager.restoreSnapshot(snapshotId)!;

      // Verify deep copy - modifying snapshot shouldn't affect original
      snapshot.state.player.stats.health = 50;
      expect(mockSession.state.player.stats.health).toBe(100);
    });
  });

  describe('restoreSnapshot', () => {
    it('should return snapshot if found', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100 },
            inventory: [],
            location: 'loc',
            health: 100,
            maxHealth: 100,
          },
          npcs: {},
          world: {},
          turnCount: 0,
        },
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          tokensUsed: 0,
          totalTurns: 0,
        },
        aiProvider: 'openai',
      };

      const snapshotId = stateManager.createSnapshot(mockSession);
      const snapshot = stateManager.restoreSnapshot(snapshotId);

      expect(snapshot).toBeDefined();
      expect(snapshot!.id).toBe(snapshotId);
    });

    it('should return null if snapshot not found', () => {
      const snapshot = stateManager.restoreSnapshot('nonexistent');
      expect(snapshot).toBeNull();
    });
  });

  describe('getSessionSnapshots', () => {
    it('should return all snapshots for a session', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100 },
            inventory: [],
            location: 'loc',
            health: 100,
            maxHealth: 100,
          },
          npcs: {},
          world: {},
          turnCount: 0,
        },
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          tokensUsed: 0,
          totalTurns: 0,
        },
        aiProvider: 'openai',
      };

      const snapshotId1 = stateManager.createSnapshot(mockSession, 'Save 1');
      const snapshotId2 = stateManager.createSnapshot(mockSession, 'Save 2');

      const snapshots = stateManager.getSessionSnapshots('session_123');

      expect(snapshots).toHaveLength(2);
      expect(snapshots.map(s => s.id)).toContain(snapshotId1);
      expect(snapshots.map(s => s.id)).toContain(snapshotId2);
    });

    it('should return empty array if no snapshots for session', () => {
      const snapshots = stateManager.getSessionSnapshots('nonexistent');
      expect(snapshots).toEqual([]);
    });
  });

  describe('deleteSnapshot', () => {
    it('should delete snapshot if it exists', () => {
      const mockSession: GameSession = {
        id: 'session_123',
        userId: 'user1',
        templateId: 'template1',
        status: 'active',
        state: {
          player: {
            id: 'player1',
            name: 'Test Player',
            stats: { health: 100 },
            inventory: [],
            location: 'loc',
            health: 100,
            maxHealth: 100,
          },
          npcs: {},
          world: {},
          turnCount: 0,
        },
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          tokensUsed: 0,
          totalTurns: 0,
        },
        aiProvider: 'openai',
      };

      const snapshotId = stateManager.createSnapshot(mockSession);
      expect(stateManager.restoreSnapshot(snapshotId)).toBeDefined();

      stateManager.deleteSnapshot(snapshotId);
      expect(stateManager.restoreSnapshot(snapshotId)).toBeNull();
    });
  });

  describe('compressHistory', () => {
    it('should not compress if within token limit', () => {
      const history: GameMessage[] = Array.from({ length: 5 }, (_, i) => ({
        id: `msg_${i}`,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i}`,
        timestamp: new Date(),
      }));

      const result = stateManager.compressHistory(history, 8000);

      expect(result.compressed).toEqual(history);
      expect(result.summary).toBe('');
    });

    it('should compress history if over token limit', () => {
      // Create history with many messages
      const history: GameMessage[] = Array.from({ length: 20 }, (_, i) => ({
        id: `msg_${i}`,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `This is message number ${i} with some content to increase token count`,
        timestamp: new Date(),
      }));

      const result = stateManager.compressHistory(history, 8000);

      expect(result.compressed.length).toBeLessThan(history.length);
      expect(result.summary).toBeTruthy();
      expect(result.summary).toContain('历史摘要:');
    });

    it('should keep recent messages when compressing', () => {
      const history: GameMessage[] = Array.from({ length: 15 }, (_, i) => ({
        id: `msg_${i}`,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i}`,
        timestamp: new Date(Date.now() + i * 1000),
      }));

      const result = stateManager.compressHistory(history, 8000);

      // Should have summary + recent messages
      expect(result.compressed.length).toBeGreaterThan(0);
      expect(result.compressed[0].role).toBe('system');
    });

    it('should use default maxTokens from constants', () => {
      const history: GameMessage[] = Array.from({ length: 20 }, (_, i) => ({
        id: `msg_${i}`,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i}`,
        timestamp: new Date(),
      }));

      const result = stateManager.compressHistory(history);

      expect(result.summary).toBeTruthy();
    });
  });

  describe('generateSummary', () => {
    it('should generate summary from messages', () => {
      const messages: GameMessage[] = [
        {
          id: 'msg_1',
          role: 'user',
          content: 'I found a sword',
          timestamp: new Date(),
        },
        {
          id: 'msg_2',
          role: 'assistant',
          content: 'You examine the ancient sword',
          timestamp: new Date(),
        },
      ];

      // Access private method through any type
      const summary = (stateManager as any).generateSummary(messages);

      expect(summary).toBeTruthy();
      expect(typeof summary).toBe('string');
      expect(summary.length).toBeGreaterThan(0);
    });

    it('should handle empty messages array', () => {
      const messages: GameMessage[] = [];

      const summary = (stateManager as any).generateSummary(messages);

      expect(summary).toBeTruthy();
      expect(summary).toContain('历史摘要:');
    });
  });

  describe('estimateTokens', () => {
    it('should estimate token count for messages', () => {
      const messages: GameMessage[] = [
        {
          id: 'msg_1',
          role: 'user',
          content: 'This is a test message',
          timestamp: new Date(),
        },
      ];

      const tokenCount = (stateManager as any).estimateTokens(messages);

      expect(tokenCount).toBeGreaterThan(0);
    });

    it('should return 0 for empty array', () => {
      const messages: GameMessage[] = [];
      const tokenCount = (stateManager as any).estimateTokens(messages);

      expect(tokenCount).toBe(0);
    });
  });
});
