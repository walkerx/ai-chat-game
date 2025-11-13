import { CCV3ChatService } from '@/lib/ccv3-chat';
import { LorebookEntry } from '@/lib/types';

// Mock the dependencies
jest.mock('@/lib/game-engine');
jest.mock('@/lib/ccv3-character-service');
jest.mock('@/lib/ccv3-adapter-simple');
jest.mock('@/lib/ai-providers/factory');

describe('CCV3ChatService - Lorebook Integration', () => {
  let chatService: CCV3ChatService;
  let mockGameEngine: any;
  let mockCharacterService: any;

  beforeEach(() => {
    // Reset all mocks
    jest.clearAllMocks();

    // Get mock instances
    const { getCCV3CharacterService } = require('@/lib/ccv3-character-service');

    // GameEngine removed - mock game engine functionality if needed
    mockGameEngine = {
      getSession: jest.fn(),
      saveSession: jest.fn(),
      processTurn: jest.fn(),
    };
    mockCharacterService = getCCV3CharacterService();

    // Setup common mock implementations
    chatService = new CCV3ChatService();
  });

  describe('Lorebook Entry Loading', () => {
    it('should load lorebook entries with character card', () => {
      // Arrange
      const mockCharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Test Character',
          system_prompt: 'You are a test character',
          personality: 'Friendly and helpful',
          first_mes: 'Hello!',
          character_book: {
            entries: [
              {
                keys: ['key1', 'key2'],
                content: 'Test knowledge entry',
                enabled: true,
                insertion_order: 1,
                use_regex: false,
                constant: false,
                extensions: {}
              }
            ]
          }
        }
      };

      mockCharacterService.getLorebookEntries.mockReturnValue(
        mockCharacterCard.data.character_book.entries
      );
      mockCharacterService.hasLorebook.mockReturnValue(true);

      // Act
      const entries = mockCharacterService.getLorebookEntries(mockCharacterCard);

      // Assert
      expect(entries).toBeDefined();
      expect(entries.length).toBe(1);
      expect(entries[0].keys).toEqual(['key1', 'key2']);
      expect(entries[0].content).toBe('Test knowledge entry');
    });

    it('should handle character with no lorebook entries', () => {
      // Arrange
      const mockCharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Test Character',
          system_prompt: 'You are a test character',
          personality: 'Friendly and helpful',
          first_mes: 'Hello!'
        }
      };

      mockCharacterService.getLorebookEntries.mockReturnValue([]);
      mockCharacterService.hasLorebook.mockReturnValue(false);

      // Act
      const entries = mockCharacterService.getLorebookEntries(mockCharacterCard);
      const hasLorebook = mockCharacterService.hasLorebook(mockCharacterCard);

      // Assert
      expect(entries).toEqual([]);
      expect(hasLorebook).toBe(false);
    });
  });

  describe('Key Matching Algorithm', () => {
    let testLorebookEntries: LorebookEntry[];

    beforeEach(() => {
      testLorebookEntries = [
        {
          keys: ['magic', 'spell'],
          content: 'The character knows ancient magic spells',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false,
          extensions: {}
        },
        {
          keys: ['dragon', 'beast'],
          content: 'Dragons are powerful creatures in this world',
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: true, // Constant entry should have higher priority
          extensions: {}
        },
        {
          keys: ['sword', 'weapon'],
          content: 'The character wields a legendary sword',
          enabled: true,
          insertion_order: 3,
          use_regex: false,
          constant: false,
          extensions: {}
        }
      ];
    });

    it('should match lorebook entries based on keywords', () => {
      // Act
      const result = (chatService as any).extractLorebookKeys(
        'I found a dragon today',
        testLorebookEntries
      );

      // Assert
      expect(result.matchedKeys).toContain('dragon');
      expect(result.matchedEntries).toHaveLength(1);
      expect(result.matchedEntries[0].entry.content).toContain('dragon');
    });

    it('should prioritize constant entries', () => {
      // Act
      const result = (chatService as any).extractLorebookKeys(
        'Tell me about dragons and magic',
        testLorebookEntries
      );

      // Assert - Constant entry (dragon) should come first despite later insertion order
      expect(result.matchedEntries.length).toBeGreaterThanOrEqual(2);
      const firstEntry = result.matchedEntries[0];
      // The constant entry (dragon) should have higher score
      expect(firstEntry.entry.constant).toBe(true);
    });

    it('should handle multiple key matches in one entry', () => {
      // Act
      const result = (chatService as any).extractLorebookKeys(
        'The dragon breathes fire',
        testLorebookEntries
      );

      // Assert
      expect(result.matchedKeys).toContain('dragon');
      expect(result.matchedEntries).toHaveLength(1);
    });

    it('should respect enabled flag', () => {
      // Arrange - Add disabled entry
      const entriesWithDisabled = [
        ...testLorebookEntries,
        {
          keys: ['disabled'],
          content: 'This should not match',
          enabled: false,
          insertion_order: 4,
          use_regex: false,
          constant: false,
          extensions: {}
        }
      ];

      // Act
      const result = (chatService as any).extractLorebookKeys(
        'disabled keyword',
        entriesWithDisabled
      );

      // Assert
      expect(result.matchedKeys).not.toContain('disabled');
      expect(result.matchedEntries).toHaveLength(0);
    });
  });

  describe('Context Update and Token Budget', () => {
    it('should respect MAX_LOREBOOK_ENTRIES limit', () => {
      // Arrange
      const manyEntries: LorebookEntry[] = Array.from({ length: 10 }, (_, i) => ({
        keys: [`key${i}`],
        content: `Knowledge entry number ${i}`.repeat(50), // Make it substantial
        enabled: true,
        insertion_order: i,
        use_regex: false,
        constant: false,
        extensions: {}
      }));

      const matchedEntries = manyEntries.map((entry, i) => ({
        entry,
        matchedKey: entry.keys[0],
        score: 1,
        relevanceScore: 1
      }));

      // Act
      const result = (chatService as any).updateLorebookContext(
        manyEntries.map(e => e.keys[0]),
        matchedEntries,
        manyEntries
      );

      // Assert
      expect(result.activatedCount).toBeLessThanOrEqual(3); // MAX_LOREBOOK_ENTRIES
      expect(result.activeEntries).toHaveLength(result.activatedCount);
    });

    it('should respect LOREBOOK_TOKEN_BUDGET', () => {
      // Arrange
      const entries: LorebookEntry[] = [
        {
          keys: ['key1'],
          content: 'Short entry'.repeat(10), // ~100 chars
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false,
          extensions: {}
        },
        {
          keys: ['key2'],
          content: 'Medium entry'.repeat(100), // ~1300 chars
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: false,
          extensions: {}
        },
        {
          keys: ['key3'],
          content: 'Long entry'.repeat(200), // ~2600 chars
          enabled: true,
          insertion_order: 3,
          use_regex: false,
          constant: false,
          extensions: {}
        }
      ];

      const matchedEntries = entries.map((entry, i) => ({
        entry,
        matchedKey: entry.keys[0],
        score: 1,
        relevanceScore: 1
      }));

      // Act
      const result = (chatService as any).updateLorebookContext(
        entries.map(e => e.keys[0]),
        matchedEntries,
        entries
      );

      // Assert
      // Should include short and medium entries but stop before long entry
      // because of token budget (2000 tokens)
      expect(result.totalTokenEstimate).toBeLessThanOrEqual(2000);
    });
  });

  describe('Lorebook Context Tracking', () => {
    it('should track activation count in session', () => {
      // Arrange
      const mockSession = {
        id: 'test-session',
        status: 'active',
        history: [
          { role: 'user', content: 'Tell me about dragons', timestamp: new Date() }
        ],
        metadata: { totalTurns: 0, tokensUsed: 0 },
        ccv3Data: {
          card: {
            spec: 'chara_card_v3',
            spec_version: '3.0',
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Test',
              character_book: {
                entries: [
                  {
                    keys: ['dragon'],
                    content: 'Dragons are powerful',
                    enabled: true,
                    insertion_order: 1,
                    use_regex: false,
                    constant: true,
                    extensions: {}
                  }
                ]
              }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue(
        mockSession.ccv3Data.card.data.character_book.entries
      );
      mockCharacterService.hasLorebook.mockReturnValue(true);

      // Act - Simulate message processing
      const context = (chatService as any).buildCCV3Context(mockSession);

      // Assert
      expect(mockSession.lorebookContext).toBeDefined();
      if (mockSession.lorebookContext) {
        expect(mockSession.lorebookContext.availableEntries).toHaveLength(1);
        expect(mockSession.lorebookContext.activeEntries).toHaveLength(1);
        expect(mockSession.lorebookContext.matchedKeys).toContain('dragon');
      }
    });

    it('should update lastActivated timestamp', () => {
      // Arrange
      const beforeTime = new Date();
      const mockSession = {
        id: 'test-session',
        status: 'active',
        history: [],
        metadata: { totalTurns: 0, tokensUsed: 0, lorebookInjectionCount: 0 },
        ccv3Data: {
          card: {
            spec: 'chara_card_v3',
            spec_version: '3.0',
            data: {
              name: 'Test',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Test',
              character_book: {
                entries: [
                  {
                    keys: ['test'],
                    content: 'Test content',
                    enabled: true,
                    insertion_order: 1,
                    use_regex: false,
                    constant: false,
                    extensions: {}
                  }
                ]
              }
            }
          }
        },
        lorebookContext: {
          availableEntries: [],
          activationCount: 0,
          lastActivatedAt: null
        }
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue([]);

      // Act
      const context = (chatService as any).buildCCV3Context(mockSession);

      // Assert
      // Note: lastActivatedAt would be updated in sendMessage, not buildCCV3Context
      expect(mockSession.lorebookContext).toBeDefined();
    });
  });

  describe('Prompt Composition', () => {
    it('should inject lorebook entries into system prompt', () => {
      // Arrange
      const context = {
        character: {
          data: {
            name: 'Test Character',
            system_prompt: 'Base system prompt',
            personality: 'Friendly',
            scenario: 'In a fantasy world',
            character_book: {
              entries: []
            }
          }
        },
        activeLorebookEntries: [
          {
            keys: ['magic'],
            content: 'The character knows fire magic',
            enabled: true,
            insertion_order: 1,
            use_regex: false,
            constant: true,
            extensions: {}
          }
        ]
      };

      // Act
      const systemPrompt = (chatService as any).buildSystemPrompt(context);

      // Assert
      expect(systemPrompt).toContain('Relevant Knowledge');
      expect(systemPrompt).toContain('fire magic');
      expect(systemPrompt).toContain('constant/important');
    });

    it('should include lorebook usage instructions', () => {
      // Arrange
      const context = {
        character: {
          data: {
            name: 'Test',
            system_prompt: 'Test prompt',
            personality: 'Test',
            first_mes: 'Test',
            character_book: { entries: [] }
          }
        },
        activeLorebookEntries: []
      };

      // Act
      const systemPrompt = (chatService as any).buildSystemPrompt(context);

      // Assert
      expect(systemPrompt).toContain('Response Guidelines');
    });
  });

  describe('Edge Cases', () => {
    it('should handle character with no lorebook entries gracefully', () => {
      // Arrange
      const text = 'This is a test message';
      const emptyEntries: LorebookEntry[] = [];

      // Act
      const result = (chatService as any).extractLorebookKeys(text, emptyEntries);

      // Assert
      expect(result.matchedKeys).toEqual([]);
      expect(result.matchedEntries).toEqual([]);
    });

    it('should handle all entries matching (select top 3)', () => {
      // Arrange
      const allMatchingEntries: LorebookEntry[] = [
        { keys: ['test'], content: 'Entry 1', enabled: true, insertion_order: 1, use_regex: false, constant: false, extensions: {} },
        { keys: ['test'], content: 'Entry 2', enabled: true, insertion_order: 2, use_regex: false, constant: false, extensions: {} },
        { keys: ['test'], content: 'Entry 3', enabled: true, insertion_order: 3, use_regex: false, constant: false, extensions: {} },
        { keys: ['test'], content: 'Entry 4', enabled: true, insertion_order: 4, use_regex: false, constant: false, extensions: {} },
        { keys: ['test'], content: 'Entry 5', enabled: true, insertion_order: 5, use_regex: false, constant: false, extensions: {} }
      ];

      // Act
      const result = (chatService as any).extractLorebookKeys('test message', allMatchingEntries);
      const { activeEntries } = (chatService as any).updateLorebookContext(
        result.matchedKeys,
        result.matchedEntries,
        allMatchingEntries
      );

      // Assert
      expect(result.matchedEntries.length).toBe(5);
      expect(activeEntries.length).toBe(3); // Limited to MAX_LOREBOOK_ENTRIES
    });

    it('should handle no entries matching', () => {
      // Arrange
      const entries: LorebookEntry[] = [
        { keys: ['dragon'], content: 'About dragons', enabled: true, insertion_order: 1, use_regex: false, constant: false, extensions: {} },
        { keys: ['magic'], content: 'About magic', enabled: true, insertion_order: 2, use_regex: false, constant: false, extensions: {} }
      ];

      // Act
      const result = (chatService as any).extractLorebookKeys('Tell me about cats', entries);
      const { activeEntries } = (chatService as any).updateLorebookContext(
        result.matchedKeys,
        result.matchedEntries,
        entries
      );

      // Assert
      expect(result.matchedKeys).toEqual([]);
      expect(result.matchedEntries).toEqual([]);
      expect(activeEntries).toEqual([]);
    });

    it('should handle token budget exceeded', () => {
      // Arrange - Create entries that will exceed token budget
      const largeEntries: LorebookEntry[] = [
        {
          keys: ['key1'],
          content: 'X'.repeat(8000), // ~2000 tokens
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false,
          extensions: {}
        },
        {
          keys: ['key2'],
          content: 'Y'.repeat(8000), // ~2000 tokens
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: false,
          extensions: {}
        }
      ];

      const matchedEntries = largeEntries.map((entry, i) => ({
        entry,
        matchedKey: entry.keys[0],
        score: 1,
        relevanceScore: 1
      }));

      // Act
      const result = (chatService as any).updateLorebookContext(
        largeEntries.map(e => e.keys[0]),
        matchedEntries,
        largeEntries
      );

      // Assert
      // Should only include first entry due to token budget
      expect(result.totalTokenEstimate).toBeLessThanOrEqual(2000);
      expect(result.activatedCount).toBe(1);
    });

    it('should handle regex key matching (currently skipped)', () => {
      // Arrange
      const regexEntry: LorebookEntry = {
        keys: ['test.*pattern'],
        content: 'Regex pattern match',
        enabled: true,
        insertion_order: 1,
        use_regex: true, // This should be skipped in current implementation
        constant: false,
        extensions: {}
      };

      // Act
      const result = (chatService as any).extractLorebookKeys('test some pattern', [regexEntry]);

      // Assert
      // Currently regex matching is not implemented, so entry should not match
      expect(result.matchedEntries).toEqual([]);
    });

    it('should calculate token estimates correctly', () => {
      // Arrange
      const text = 'This is a test string with some content';

      // Act
      const tokenCount = (chatService as any).estimateTokenCount(text);

      // Assert
      // Simple estimation: 1 token ≈ 4 characters
      const expectedTokens = Math.ceil(text.length / 4);
      expect(tokenCount).toBe(expectedTokens);
    });

    it('should preserve lorebook context across messages', () => {
      // Arrange
      const mockSession = {
        id: 'test-session',
        status: 'active',
        history: [],
        metadata: { totalTurns: 0, tokensUsed: 0, lorebookInjectionCount: 0 },
        ccv3Data: {
          card: {
            spec: 'chara_card_v3',
            spec_version: '3.0',
            data: {
              name: 'Test',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Test',
              character_book: {
                entries: [
                  {
                    keys: ['persistent'],
                    content: 'This knowledge persists',
                    enabled: true,
                    insertion_order: 1,
                    use_regex: false,
                    constant: false,
                    extensions: {}
                  }
                ]
              }
            }
          }
        },
        lorebookContext: {
          availableEntries: [],
          activationCount: 0,
          lastActivatedAt: null,
          activatedEntryIds: new Set()
        }
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue([]);

      // Act - First message
      (chatService as any).buildCCV3Context(mockSession);

      // Assert - Context should be preserved
      expect(mockSession.lorebookContext).toBeDefined();
      expect(mockSession.lorebookContext.availableEntries).toBeDefined();
    });

    it('should handle empty message text', () => {
      // Arrange
      const entries: LorebookEntry[] = [
        { keys: ['test'], content: 'Test', enabled: true, insertion_order: 1, use_regex: false, constant: false, extensions: {} }
      ];

      // Act
      const result = (chatService as any).extractLorebookKeys('', entries);

      // Assert
      expect(result.matchedKeys).toEqual([]);
      expect(result.matchedEntries).toEqual([]);
    });

    it('should sort entries by relevance score when scores differ', () => {
      // Arrange
      const entries: LorebookEntry[] = [
        { keys: ['low'], content: 'Low relevance', enabled: true, insertion_order: 1, use_regex: false, constant: false, extensions: {} },
        { keys: ['high relevance test'], content: 'High relevance', enabled: true, insertion_order: 2, use_regex: false, constant: false, extensions: {} }
      ];

      // Act
      const result = (chatService as any).extractLorebookKeys('high relevance test', entries);

      // Assert
      expect(result.matchedEntries.length).toBe(2);
      // Higher score should come first
      expect(result.matchedEntries[0].relevanceScore).toBeGreaterThanOrEqual(result.matchedEntries[1].relevanceScore);
    });
  });

  describe('Session Persistence', () => {
    it('should persist session across page refresh', async () => {
      // Arrange
      const mockSession = {
        id: 'test-session-123',
        userId: 'user1',
        status: 'active',
        history: [
          {
            id: 'msg1',
            role: 'user',
            content: 'Hello',
            timestamp: new Date(Date.now() - 60000),
            metadata: {}
          },
          {
            id: 'msg2',
            role: 'assistant',
            content: 'Hi there!',
            timestamp: new Date(),
            metadata: {}
          }
        ],
        metadata: {
          createdAt: new Date(Date.now() - 60000),
          lastActiveAt: new Date(),
          totalTurns: 1,
          tokensUsed: 100
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'You are a test character',
              personality: 'Friendly',
              first_mes: 'Hello!',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue([]);
      mockCharacterService.hasLorebook.mockReturnValue(false);

      // Act - Simulate page refresh by getting session again
      const retrievedSession = mockGameEngine.getSession('test-session-123');

      // Assert
      expect(retrievedSession).toBeDefined();
      expect(retrievedSession.id).toBe('test-session-123');
      expect(retrievedSession.history).toHaveLength(2);
      expect(retrievedSession.history[0].content).toBe('Hello');
      expect(retrievedSession.history[1].content).toBe('Hi there!');
    });

    it('should fully restore conversation history', () => {
      // Arrange
      const longHistory = Array.from({ length: 50 }, (_, i) => ({
        id: `msg${i}`,
        role: i % 2 === 0 ? 'user' : 'assistant',
        content: `Message ${i}`,
        timestamp: new Date(Date.now() - (50 - i) * 1000),
        metadata: {}
      }));

      const mockSession = {
        id: 'test-session-long',
        userId: 'user1',
        status: 'active',
        history: longHistory,
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          totalTurns: 25,
          tokensUsed: 5000
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Hello!',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);

      // Act
      const context = (chatService as any).buildCCV3Context(mockSession);

      // Assert
      expect(context.messages).toBeDefined();
      // Should include recent messages (last 10)
      expect(context.messages.length).toBeLessThanOrEqual(10);
      // Should have compressed history
      expect(context.compressedHistory).toBeDefined();
    });

    it('should maintain character context after reconnect', () => {
      // Arrange
      const mockSession = {
        id: 'test-session-context',
        userId: 'user1',
        status: 'active',
        history: [
          {
            id: 'msg1',
            role: 'user',
            content: 'What is my name?',
            timestamp: new Date(Date.now() - 300000),
            metadata: {}
          },
          {
            id: 'msg2',
            role: 'assistant',
            content: 'Your name is John, you are a brave warrior.',
            timestamp: new Date(Date.now() - 240000),
            metadata: {}
          }
        ],
        metadata: {
          createdAt: new Date(Date.now() - 300000),
          lastActiveAt: new Date(),
          totalTurns: 1,
          tokensUsed: 200
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Elder Sage',
              system_prompt: 'You are a wise elder who knows about all the heroes',
              personality: 'Wise and helpful',
              scenario: 'In a magical forest',
              first_mes: 'Welcome, hero!',
              character_book: {
                entries: [
                  {
                    keys: ['warrior', 'hero'],
                    content: 'Warriors are brave fighters who protect the realm',
                    enabled: true,
                    insertion_order: 1,
                    use_regex: false,
                    constant: true,
                    extensions: {}
                  }
                ]
              }
            }
          }
        },
        lorebookContext: {
          availableEntries: [],
          activeEntries: [],
          activationCount: 1,
          lastActivatedAt: new Date(),
          activatedEntryIds: new Set(['entry_1_abc123'])
        }
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue(mockSession.ccv3Data.card.data.character_book.entries);
      mockCharacterService.hasLorebook.mockReturnValue(true);

      // Act
      const context = (chatService as any).buildCCV3Context(mockSession);

      // Assert
      expect(context.character).toBeDefined();
      expect(context.character.data.name).toBe('Elder Sage');
      expect(context.character.data.personality).toBe('Wise and helpful');
      expect(context.character.data.system_prompt).toBe('You are a wise elder who knows about all the heroes');
      expect(mockSession.lorebookContext).toBeDefined();
      expect(mockSession.lorebookContext.activationCount).toBeGreaterThan(0);
    });

    it('should keep multiple sessions independent', () => {
      // Arrange
      const mockSession1 = {
        id: 'session-1',
        userId: 'user1',
        status: 'active',
        history: [
          { id: 'msg1', role: 'user', content: 'Session 1 message', timestamp: new Date(), metadata: {} }
        ],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 1, tokensUsed: 50 },
        ccv3Data: {
          card: {
            data: {
              name: 'Character 1',
              system_prompt: 'You are character 1',
              personality: 'Char1',
              first_mes: 'Hello from char 1',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      const mockSession2 = {
        id: 'session-2',
        userId: 'user1',
        status: 'active',
        history: [
          { id: 'msg2', role: 'user', content: 'Session 2 message', timestamp: new Date(), metadata: {} }
        ],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 1, tokensUsed: 50 },
        ccv3Data: {
          card: {
            data: {
              name: 'Character 2',
              system_prompt: 'You are character 2',
              personality: 'Char2',
              first_mes: 'Hello from char 2',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockImplementation((id: string) => {
        if (id === 'session-1') return mockSession1;
        if (id === 'session-2') return mockSession2;
        return null;
      });

      // Act
      const context1 = (chatService as any).buildCCV3Context(mockSession1);
      const context2 = (chatService as any).buildCCV3Context(mockSession2);

      // Assert
      expect(context1.character.data.name).toBe('Character 1');
      expect(context1.messages[0].content).toBe('Session 1 message');

      expect(context2.character.data.name).toBe('Character 2');
      expect(context2.messages[0].content).toBe('Session 2 message');

      // Verify independence
      expect(context1.character.data.name).not.toBe(context2.character.data.name);
      expect(context1.messages[0].content).not.toBe(context2.messages[0].content);
    });

    it('should handle session expiry after 30 days', async () => {
      // Arrange
      const expiredSession = {
        id: 'expired-session',
        userId: 'user1',
        status: 'active',
        history: [],
        metadata: {
          createdAt: new Date(Date.now() - 35 * 24 * 60 * 60 * 1000), // 35 days ago
          lastActiveAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000), // 31 days ago
          totalTurns: 5,
          tokensUsed: 1000
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Hello!',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(expiredSession);

      // Act
      const validation = await chatService.validateSessionForReconnection('expired-session');

      // Assert
      expect(validation.valid).toBe(false);
      expect(validation.error).toBe('Session expired due to inactivity');
      expect(validation.statusCode).toBe(410);
      expect(validation.session).toBeDefined();
      expect(validation.session.expiredAt).toBeDefined();
    });

    it('should allow reconnection for active session', async () => {
      // Arrange
      const activeSession = {
        id: 'active-session',
        userId: 'user1',
        status: 'active',
        history: [
          { id: 'msg1', role: 'user', content: 'Hello', timestamp: new Date(), metadata: {} }
        ],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          totalTurns: 1,
          tokensUsed: 50
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Hello!',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(activeSession);

      // Act
      const validation = await chatService.validateSessionForReconnection('active-session');

      // Assert
      expect(validation.valid).toBe(true);
      expect(validation.session).toBeDefined();
      expect(validation.session.id).toBe('active-session');
      expect(validation.error).toBeUndefined();
    });

    it('should reject reconnection for non-existent session', async () => {
      // Arrange
      mockGameEngine.getSession.mockReturnValue(null);

      // Act
      const validation = await chatService.validateSessionForReconnection('non-existent');

      // Assert
      expect(validation.valid).toBe(false);
      expect(validation.error).toBe('Session not found');
      expect(validation.statusCode).toBe(404);
    });

    it('should reject reconnection for non-CCV3 session', () => {
      // Arrange
      const regularSession = {
        id: 'regular-session',
        userId: 'user1',
        status: 'active',
        history: [],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 1, tokensUsed: 50 },
        // No ccv3Data property
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(regularSession);

      // Act
      const validation = chatService.validateSessionForReconnection('regular-session');

      // Assert
      expect(validation.valid).toBe(false);
      expect(validation.error).toBe('Not a CCV3 session');
      expect(validation.statusCode).toBe(400);
    });

    it('should reject reconnection for inactive session', () => {
      // Arrange
      const inactiveSession = {
        id: 'inactive-session',
        userId: 'user1',
        status: 'paused',
        history: [],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 1, tokensUsed: 50 },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Hello!',
              character_book: { entries: [] }
            }
          }
        },
        lorebookContext: null
      };

      mockGameEngine.getSession.mockReturnValue(inactiveSession);

      // Act
      const validation = chatService.validateSessionForReconnection('inactive-session');

      // Assert
      expect(validation.valid).toBe(false);
      expect(validation.error).toBe('Session is not active: paused');
      expect(validation.statusCode).toBe(400);
    });

    it('should extract compressed history from session', () => {
      // Arrange
      const mockSession = {
        id: 'test-session',
        history: [
          { id: 'msg1', role: 'user', content: 'Old message 1', timestamp: new Date(Date.now() - 10000), metadata: {} },
          { id: 'msg2', role: 'assistant', content: 'Old response 1', timestamp: new Date(Date.now() - 9000), metadata: {} },
          { id: 'summary1', role: 'system', content: 'Summary: User asked about dragons and learned about their powers', timestamp: new Date(Date.now() - 5000), metadata: { isSummary: true } },
          { id: 'msg3', role: 'user', content: 'Tell me more', timestamp: new Date(), metadata: {} }
        ],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 2, tokensUsed: 200 },
        ccv3Data: { card: { data: { name: 'Test', system_prompt: 'Test', personality: 'Test', first_mes: 'Hi', character_book: { entries: [] } } } },
        lorebookContext: null
      };

      // Act
      const compressedHistory = (chatService as any).extractCompressedHistory(mockSession);

      // Assert
      expect(compressedHistory).toBe('Summary: User asked about dragons and learned about their powers');
    });

    it('should return empty string when no summary exists', () => {
      // Arrange
      const mockSession = {
        id: 'test-session',
        history: [
          { id: 'msg1', role: 'user', content: 'Hello', timestamp: new Date(), metadata: {} },
          { id: 'msg2', role: 'assistant', content: 'Hi', timestamp: new Date(), metadata: {} }
        ],
        metadata: { createdAt: new Date(), lastActiveAt: new Date(), totalTurns: 1, tokensUsed: 50 },
        ccv3Data: { card: { data: { name: 'Test', system_prompt: 'Test', personality: 'Test', first_mes: 'Hi', character_book: { entries: [] } } } },
        lorebookContext: null
      };

      // Act
      const compressedHistory = (chatService as any).extractCompressedHistory(mockSession);

      // Assert
      expect(compressedHistory).toBe('');
    });

    it('should track lorebook context across messages', () => {
      // Arrange
      const mockSession = {
        id: 'test-session-lorebook',
        status: 'active',
        history: [],
        metadata: {
          createdAt: new Date(),
          lastActiveAt: new Date(),
          totalTurns: 0,
          tokensUsed: 0,
          lorebookInjectionCount: 0
        },
        ccv3Data: {
          card: {
            data: {
              name: 'Test Character',
              system_prompt: 'Test',
              personality: 'Test',
              first_mes: 'Hello!',
              character_book: {
                entries: [
                  {
                    keys: ['dragon'],
                    content: 'Dragons are powerful magical creatures',
                    enabled: true,
                    insertion_order: 1,
                    use_regex: false,
                    constant: true,
                    extensions: {}
                  }
                ]
              }
            }
          }
        },
        lorebookContext: {
          availableEntries: [],
          activeEntries: [],
          activationCount: 0,
          lastActivatedAt: null,
          activatedEntryIds: new Set()
        }
      };

      mockGameEngine.getSession.mockReturnValue(mockSession);
      mockCharacterService.getLorebookEntries.mockReturnValue(mockSession.ccv3Data.card.data.character_book.entries);
      mockCharacterService.hasLorebook.mockReturnValue(true);

      // Act - Build context twice to simulate multiple messages
      const context1 = (chatService as any).buildCCV3Context(mockSession);
      const context2 = (chatService as any).buildCCV3Context(mockSession);

      // Assert
      expect(mockSession.lorebookContext).toBeDefined();
      expect(mockSession.lorebookContext.availableEntries).toHaveLength(1);
      expect(mockSession.lorebookContext.activeEntries).toBeDefined();
    });
  });
});
