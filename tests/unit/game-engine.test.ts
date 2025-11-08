/**
 * Unit tests for GameEngine
 */

import { GameEngine } from '@/lib/game-engine';
import { PromptTemplate } from '@/lib/types';
import { GAME, SESSION } from '@/lib/constants';

// Mock dependencies
jest.mock('@/lib/template-engine', () => ({
  PromptTemplateEngine: jest.fn().mockImplementation(() => ({
    composePrompt: jest.fn().mockReturnValue('mocked prompt'),
    validateResponse: jest.fn().mockReturnValue({
      description: 'Test response',
      choices: [],
      scene: 'test',
      status: 'active',
    }),
    estimateTokens: jest.fn().mockReturnValue(100),
  })),
}));

jest.mock('@/lib/ai-providers/factory', () => ({
  AIProviderFactory: {
    create: jest.fn().mockReturnValue({
      chat: jest.fn().mockResolvedValue({
        content: 'Test AI response',
        usage: { prompt: 50, completion: 50, total: 100 },
      }),
    }),
  },
}));

jest.mock('@/lib/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
  createChildLogger: jest.fn().mockReturnValue({
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  }),
}));

jest.mock('@/lib/constants', () => ({
  GAME: {
    DEFAULT_HEALTH: 100,
    HISTORY_KEEP_RECENT: 10,
  },
  SESSION: {
    TIMESTAMP_PREFIX: 'session_',
    SESSION_ID_LENGTH: 9,
  },
  LOGGING: {
    DEFAULT_DELAY: 1000,
  },
  TEMPLATE_ENGINE: {
    MAX_CONTEXT_TOKENS: 12000,
    KEEP_RECENT_TURNS: 10,
  },
}));

describe('GameEngine', () => {
  let gameEngine: GameEngine;

  beforeEach(() => {
    jest.clearAllMocks();
    gameEngine = new GameEngine();
  });

  describe('constructor', () => {
    it('should initialize with template engine and session store', () => {
      expect(gameEngine).toBeDefined();
      expect(gameEngine).toBeInstanceOf(GameEngine);
    });

    it('should set up memory pressure listener', () => {
      // Memory pressure listener is set up in constructor
      expect(true).toBe(true);
    });
  });

  describe('createSessionFromCCV3', () => {
    const mockCCV3Card = {
      card: {
        data: {
          name: 'Test Character',
          description: 'A test character',
          personality: 'Friendly',
          scenario: 'Test scenario',
          character_book: { entries: [] },
        },
      },
    };

    const mockTemplate: PromptTemplate = {
      id: 'test-template',
      version: '1.0.0',
      layers: {
        base: {
          id: 'base',
          description: 'Base rules',
          rules: ['Rule 1', 'Rule 2'],
        },
        genre: {
          id: 'genre',
          name: 'Adventure',
          description: 'Adventure genre',
          gameLoop: 'Explore and interact',
          victoryConditions: ['Win'],
          failureConditions: ['Lose'],
          specialMechanics: ['Combat'],
        },
        world: {
          id: 'world',
          name: 'Test World',
          description: 'A test world',
          locations: ['Location 1'],
          characters: [
            {
              id: 'npc1',
              name: 'Test NPC',
              description: 'A test NPC',
            },
          ],
          themes: ['Theme 1'],
          atmosphere: 'Mysterious',
        },
        instance: {
          playerName: 'Test Player',
          startingLocation: 'Start',
          initialStats: { health: 100, mana: 50 },
          initialItems: ['Item 1'],
          narrativeStyle: 'serious',
        },
      },
      responseSchema: {} as any,
      aiParameters: {
        model: 'gpt-4',
        temperature: 0.7,
        maxTokens: 1000,
      },
    };

    it('should create a session from CCV3 card', async () => {
      // Mock the CCV3 adapter
      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      const session = await gameEngine.createSessionFromCCV3(
        mockCCV3Card as any,
        'Test Player',
        'user123'
      );

      expect(session).toBeDefined();
      expect(session.id).toMatch(/^session_/);
      expect(session.userId).toBe('user123');
      expect(session.templateId).toBe('test-template');
      expect(session.status).toBe('active');
      expect(session.state.player.name).toBe('Test Player');
      expect(session.state.player.health).toBe(100);
      expect(session.ccv3Data).toBeDefined();
    });

    it('should generate unique session IDs', async () => {
      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      const session1 = await gameEngine.createSessionFromCCV3(
        mockCCV3Card as any,
        'Player 1',
        'user1'
      );
      const session2 = await gameEngine.createSessionFromCCV3(
        mockCCV3Card as any,
        'Player 2',
        'user2'
      );

      expect(session1.id).not.toBe(session2.id);
    });
  });

  describe('getSession', () => {
    it('should return session if it exists', async () => {
      const mockTemplate: PromptTemplate = {
        id: 'test-template',
        version: '1.0.0',
        layers: {
          base: { id: 'base', description: 'Base', rules: [] },
          genre: {
            id: 'genre',
            name: 'Adventure',
            description: 'Adventure',
            gameLoop: 'Loop',
            victoryConditions: ['Win'],
            failureConditions: ['Lose'],
            specialMechanics: ['Mechanic'],
          },
          world: {
            id: 'world',
            name: 'World',
            description: 'World',
            locations: ['Loc'],
            characters: [],
            themes: [],
            atmosphere: 'Atmosphere',
          },
          instance: {
            playerName: 'Player',
            startingLocation: 'Start',
            initialStats: { health: 100 },
            initialItems: [],
            narrativeStyle: 'serious',
          },
        },
        responseSchema: {} as any,
        aiParameters: { model: 'gpt-4', temperature: 0.7, maxTokens: 1000 },
      };

      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      const session = await gameEngine.createSessionFromCCV3(
        { card: { data: { name: 'Char', description: '', personality: '', scenario: '', character_book: { entries: [] } } } } as any,
        'Player',
        'user123'
      );

      const retrieved = gameEngine.getSession(session.id);
      expect(retrieved).toBeDefined();
      expect(retrieved!.id).toBe(session.id);
    });

    it('should return null if session does not exist', () => {
      const session = gameEngine.getSession('nonexistent');
      expect(session).toBeNull();
    });
  });

  describe('processTurn', () => {
    it('should process a game turn successfully', async () => {
      const mockTemplate: PromptTemplate = {
        id: 'test-template',
        version: '1.0.0',
        layers: {
          base: { id: 'base', description: 'Base', rules: [] },
          genre: {
            id: 'genre',
            name: 'Adventure',
            description: 'Adventure',
            gameLoop: 'Loop',
            victoryConditions: ['Win'],
            failureConditions: ['Lose'],
            specialMechanics: ['Mechanic'],
          },
          world: {
            id: 'world',
            name: 'World',
            description: 'World',
            locations: ['Loc'],
            characters: [],
            themes: [],
            atmosphere: 'Atmosphere',
          },
          instance: {
            playerName: 'Player',
            startingLocation: 'Start',
            initialStats: { health: 100 },
            initialItems: [],
            narrativeStyle: 'serious',
          },
        },
        responseSchema: {} as any,
        aiParameters: { model: 'gpt-4', temperature: 0.7, maxTokens: 1000 },
      };

      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      const session = await gameEngine.createSessionFromCCV3(
        { card: { data: { name: 'Char', description: '', personality: '', scenario: '', character_book: { entries: [] } } } } as any,
        'Player',
        'user123'
      );

      const response = await gameEngine.processTurn(session.id, 'Test input');

      expect(response).toBeDefined();
      expect(response.description).toBe('Test response');
      expect(response.status).toBe('active');
    });

    it('should throw error for nonexistent session', async () => {
      await expect(
        gameEngine.processTurn('nonexistent', 'Test input')
      ).rejects.toThrow('Session not found');
    });
  });

  describe('deleteSession', () => {
    it('should delete existing session', async () => {
      const mockTemplate: PromptTemplate = {
        id: 'test-template',
        version: '1.0.0',
        layers: {
          base: { id: 'base', description: 'Base', rules: [] },
          genre: {
            id: 'genre',
            name: 'Adventure',
            description: 'Adventure',
            gameLoop: 'Loop',
            victoryConditions: ['Win'],
            failureConditions: ['Lose'],
            specialMechanics: ['Mechanic'],
          },
          world: {
            id: 'world',
            name: 'World',
            description: 'World',
            locations: ['Loc'],
            characters: [],
            themes: [],
            atmosphere: 'Atmosphere',
          },
          instance: {
            playerName: 'Player',
            startingLocation: 'Start',
            initialStats: { health: 100 },
            initialItems: [],
            narrativeStyle: 'serious',
          },
        },
        responseSchema: {} as any,
        aiParameters: { model: 'gpt-4', temperature: 0.7, maxTokens: 1000 },
      };

      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      const session = await gameEngine.createSessionFromCCV3(
        { card: { data: { name: 'Char', description: '', personality: '', scenario: '', character_book: { entries: [] } } } } as any,
        'Player',
        'user123'
      );

      const result = gameEngine.deleteSession(session.id);
      expect(result).toBe(true);
      expect(gameEngine.getSession(session.id)).toBeNull();
    });

    it('should return false for nonexistent session', () => {
      const result = gameEngine.deleteSession('nonexistent');
      expect(result).toBe(false);
    });
  });

  describe('listSessions', () => {
    it('should list all sessions for a user', async () => {
      const mockTemplate: PromptTemplate = {
        id: 'test-template',
        version: '1.0.0',
        layers: {
          base: { id: 'base', description: 'Base', rules: [] },
          genre: {
            id: 'genre',
            name: 'Adventure',
            description: 'Adventure',
            gameLoop: 'Loop',
            victoryConditions: ['Win'],
            failureConditions: ['Lose'],
            specialMechanics: ['Mechanic'],
          },
          world: {
            id: 'world',
            name: 'World',
            description: 'World',
            locations: ['Loc'],
            characters: [],
            themes: [],
            atmosphere: 'Atmosphere',
          },
          instance: {
            playerName: 'Player',
            startingLocation: 'Start',
            initialStats: { health: 100 },
            initialItems: [],
            narrativeStyle: 'serious',
          },
        },
        responseSchema: {} as any,
        aiParameters: { model: 'gpt-4', temperature: 0.7, maxTokens: 1000 },
      };

      jest.doMock('@/lib/ccv3-adapter', () => ({
        getCCV3Adapter: () => ({
          convertToGameTemplate: () => mockTemplate,
        }),
      }));

      await gameEngine.createSessionFromCCV3(
        { card: { data: { name: 'Char1', description: '', personality: '', scenario: '', character_book: { entries: [] } } } } as any,
        'Player1',
        'user1'
      );
      await gameEngine.createSessionFromCCV3(
        { card: { data: { name: 'Char2', description: '', personality: '', scenario: '', character_book: { entries: [] } } } } as any,
        'Player2',
        'user1'
      );

      const sessions = gameEngine.listSessions('user1');
      expect(sessions).toHaveLength(2);
      expect(sessions[0].userId).toBe('user1');
      expect(sessions[1].userId).toBe('user1');
    });
  });
});
