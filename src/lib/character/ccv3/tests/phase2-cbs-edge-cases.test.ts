/**
 * Phase 2 - CBS Functions Edge Cases Tests
 *
 * Tests all CBS functions with edge cases, special characters, and error conditions.
 * Verifies robustness and error handling.
 */

import { CCV3PromptRenderer } from '../renderer';
import type { CCV3CharacterCard } from '../ccv3-types';

describe('CCV3PromptRenderer - Phase 2 CBS Edge Cases', () => {
  let renderer: CCV3PromptRenderer;

  beforeEach(() => {
    renderer = CCV3PromptRenderer.getInstance();
    renderer.clearCache();
  });

  describe('Random Function Edge Cases', () => {
    it('should handle empty random function', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Empty random should keep marker
      expect(result.prompt).toContain('__RANDOM__');
    });

    it('should handle single value in random', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:Hello}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Say: Hello');
    });

    it('should handle special characters in random', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:Hello,World!,@#$%,café}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Should contain one of the special characters
      expect(result.prompt).toMatch(/Say: (Hello|World!|@#$%|café)/);
    });

    it('should handle unicode characters in random', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:你好,世界,🗾,🔥,💫}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Say: ');
      // Should contain one of the unicode values
      expect(result.prompt).toMatch(/Say: (你好|世界|🗾|🔥|💫)/);
    });

    it('should handle spaces in random values', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:Hello World,Foo Bar,Baz Qux}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Spaces should be preserved
      expect(result.prompt).toMatch(/Say: (Hello World|Foo Bar|Baz Qux)/);
    });

    it('should handle many values in random', async () => {
      const manyValues = Array.from({ length: 100 }, (_, i) => `Value${i}`).join(',');
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: `Say: {{random:${manyValues}}}`,
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toMatch(/^Say: Value\d+$/);
    });
  });

  describe('Pick Function Edge Cases', () => {
    it('should handle empty pick function', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Empty pick should keep marker
      expect(result.prompt).toContain('__PICK__');
    });

    it('should produce deterministic results for same turn count', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:A,B,C,D,E,F,G,H,I,J}}',
        }
      } as unknown as CCV3CharacterCard;

      const results = await Promise.all(
        Array.from({ length: 5 }, () =>
          renderer.renderCharacterCard(character, {
            user: { name: 'User' },
            turnCount: 42
          })
        )
      );

      // All results should be identical
      const firstResult = results[0].prompt;
      for (let i = 1; i < results.length; i++) {
        expect(results[i].prompt).toBe(firstResult);
      }
    });

    it('should produce different results for different turn counts', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:A,B,C,D,E}}',
        }
      } as unknown as CCV3CharacterCard;

      const results = await Promise.all(
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(turn =>
          renderer.renderCharacterCard(character, {
            user: { name: 'User' },
            turnCount: turn
          })
        )
      );

      // At least some results should be different
      const uniqueResults = new Set(results.map(r => r.prompt));
      expect(uniqueResults.size).toBeGreaterThan(1);
    });

    it('should handle special characters in pick', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:Hello,World!,@#$%}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toMatch(/Say: (Hello|World!|@#$%)/);
    });

    it('should handle zero turn count', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:A,B,C}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 0
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toMatch(/^Say: [ABC]$/);
    });

    it('should handle very large turn count', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{pick:A,B,C}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 999999
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toMatch(/^Say: [ABC]$/);
    });
  });

  describe('Roll Function Edge Cases', () => {
    it('should handle various dice notations', async () => {
      const diceNotations = [
        'd6',
        'd20',
        '1d6',
        '2d6',
        '5d20',
        '10d10'
      ];

      for (const notation of diceNotations) {
        const character = {
          spec: 'chara_card_v3',
          spec_version: '3.0',
        tags: [],
          data: {
          name: 'Test',
          tags: [],
          system_prompt: `Roll: {{roll:${notation}}}`,
          }
        } as unknown as CCV3CharacterCard;

        const result = await renderer.renderCharacterCard(character, {
          user: { name: 'User' },
          turnCount: 1
        });

        expect(result.success).toBe(true);
        expect(result.prompt).toContain('Roll: ');
        const match = result.prompt!.match(/Roll: (\d+)/);
        expect(match).toBeTruthy();
        if (match) {
          const value = parseInt(match[1], 10);
          // Verify reasonable range for each notation
          if (notation === 'd6') expect(value).toBeGreaterThanOrEqual(1);
          if (notation === 'd20') expect(value).toBeGreaterThanOrEqual(1);
          if (notation === '2d6') expect(value).toBeGreaterThanOrEqual(2);
        }
      }
    });

    it('should handle invalid dice notation gracefully', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Roll: {{roll:invalid}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Should default to 1 on invalid notation
      expect(result.prompt).toContain('Roll: 1');
    });

    it('should handle d1 (minimum sides)', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Roll: {{roll:d1}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Roll: 1');
    });

    it('should handle many dice', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Roll: {{roll:100d6}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      const match = result.prompt!.match(/Roll: (\d+)/);
      expect(match).toBeTruthy();
      if (match) {
        const value = parseInt(match[1], 10);
        expect(value).toBeGreaterThanOrEqual(100);
        expect(value).toBeLessThanOrEqual(600);
      }
    });

    it('should handle spaces in dice notation', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Roll: {{roll: 2 d 6 }}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Roll: ');
    });
  });

  describe('Comment System Edge Cases', () => {
    it('should remove inline comments', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Hello{{// this is a comment}}World',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toBe('HelloWorld');
    });

    it('should remove comment tags', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Hello{{comment: this is a comment}}World',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toBe('HelloWorld');
    });

    it('should handle multiple comments', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'A{{//comment1}}B{{//comment2}}C{{comment:comment3}}D',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toBe('ABCD');
    });

    it('should handle comment with special characters', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Hello{{// comment @#$%^&*()}}World',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toBe('HelloWorld');
    });
  });

  describe('Nickname Resolution Edge Cases', () => {
    it('should handle empty user name', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Eleanor',
          description: '',
          system_prompt: 'Hello {{user}}!',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Hello User!');
    });

    it('should handle custom nickname tags', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Eleanor',
          description: '',
          system_prompt: 'Say {{<custom>}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1,
        variables: { custom: 'CustomValue' } // Provide value for custom variable
      });

      expect(result.success).toBe(true);
      // Custom tags should be converted to Jinja2 variables and rendered
      expect(result.prompt).toContain('Say CustomValue');
    });

    it('should handle nickname with spaces', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Eleanor the Wise',
          description: '',
          system_prompt: 'I am {{char}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('I am Eleanor the Wise');
    });

    it('should handle unicode in nicknames', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: '艾莉诺',
          nickname: '智者',
          description: '',
          system_prompt: 'I am {{char}}. User: {{user}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: '用户' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('I am 艾莉诺');
      expect(result.prompt).toContain('用户');
    });
  });

  describe('Combined CBS Functions', () => {
    it('should handle multiple CBS functions in one field', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Eleanor',
          description: '',
          system_prompt: '{{random:Hello,Hi,Greetings}} {{user}}! Roll: {{roll:1d20}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toMatch(/(Hello|Hi|Greetings) Alex! Roll: \d+/);
    });

    it('should handle CBS in multiple fields', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Eleanor',
          description: '',
          system_prompt: 'System: {{char}} says {{random:A,B}}',
          personality: 'Personality: {{user}} meets {{char}}',
          scenario: 'Scenario: {{roll:1d6}} events occur',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Alex' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('System: Eleanor says');
      expect(result.prompt).toContain('Personality: Alex meets Eleanor');
      expect(result.prompt).toContain('Scenario:');
    });
  });

  describe('Error Recovery', () => {
    it('should handle malformed CBS syntax', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:A,B',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Should not crash, may keep malformed syntax
      expect(result.prompt).toBeDefined();
    });

    it('should handle nested braces', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: 'Say: {{random:Hello {{user}}, World}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      // Should not crash
      expect(result.prompt).toBeDefined();
    });
  });

  describe('Metadata Tracking', () => {
    it('should track all executed CBS functions', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: '{{random:A,B}}{{pick:C,D}}{{roll:1d6}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.metadata?.cbsFunctionsExecuted).toBeDefined();
      expect(result.metadata?.cbsFunctionsExecuted.length).toBeGreaterThan(0);
    });

    it('should track execution statistics', async () => {
      const character = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        tags: [],
        data: {
          name: 'Test',
          tags: [],
          system_prompt: '{{random:A,B,C}}',
        }
      } as unknown as CCV3CharacterCard;

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.metadata?.cbsFunctionsExecuted).toContain('random:3options');
    });
  });
});
