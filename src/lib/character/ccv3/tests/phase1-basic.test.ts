/**
 * Phase 1 Basic Functionality Test
 *
 * Tests the core CCV3 rendering pipeline with a simple character card.
 * Verifies 3-tier architecture: Preprocessing → Jinja2 → Postprocessing
 */

import { CCV3PromptRenderer } from '../renderer';
import type { CCV3CharacterCard } from '../ccv3-types';

// Simple test character card
const testCharacter: CCV3CharacterCard = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Eleanor',
    nickname: 'The Wise One',
    description: 'A wise wizard who has lived for centuries.',
    tags: [],
    personality: 'Eleanor is {{char}}, a wise wizard. She says: "{{random:Hello,Greetings,Welcome}}, {{user}}!"',
    scenario: 'In an ancient library filled with magical tomes.',
    system_prompt: 'You are {{char}}, a wise wizard who has lived for centuries.',
    first_mes: 'The wizard Eleanor appears. She looks up from her ancient tome.',
    creator_notes: 'This character was created by TestMaster.',
    alternate_greetings: [
      'Eleanor nods gracefully.',
      'The wizard smiles warmly.'
    ]
  }
};

describe('CCV3PromptRenderer - Phase 1 Basic Tests', () => {
  let renderer: CCV3PromptRenderer;

  beforeEach(() => {
    renderer = CCV3PromptRenderer.getInstance();
    // Clear cache before each test to avoid interference
    renderer.clearCache();
  });

  describe('Basic Rendering', () => {
    it('should render a simple character card without errors', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toBeDefined();
      expect(result.prompt?.length).toBeGreaterThan(0);
    });

    it('should include character name in rendered prompt', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Eleanor');
    });

    it('should resolve nicknames correctly', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      // {{char}} should be replaced with character name
      expect(result.prompt).toContain('Eleanor');
      // {{user}} should be replaced with user name
      expect(result.prompt).toContain('Alex');
    });
  });

  describe('CBS Functions', () => {
    it('should handle random function', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      // Should contain one of the random options
      expect(result.prompt).toMatch(/Hello|Greetings|Welcome/);
    });

    it('should handle pick function deterministically', async () => {
      const characterWithPick: CCV3CharacterCard = {
        ...testCharacter,
        data: {
          ...testCharacter.data,
          // Use ONLY pick function, no random function
          personality: '{{pick:Hello,Greetings,Welcome}}',
          scenario: 'In an ancient library. The wizard says: "{{pick:Hello,Greetings,Welcome}}"'
        }
      };

      const result1 = await renderer.renderCharacterCard(characterWithPick, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      const result2 = await renderer.renderCharacterCard(characterWithPick, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result1.success).toBe(true);
      expect(result2.success).toBe(true);
      // Same turn count should produce same result
      expect(result1.prompt).toBe(result2.prompt);
    });

    it('should handle roll function', async () => {
      const characterWithRoll: CCV3CharacterCard = {
        ...testCharacter,
        data: {
          ...testCharacter.data,
          first_mes: 'The wizard rolls for power: {{roll:2d6}}'
        }
      };

      const result = await renderer.renderCharacterCard(characterWithRoll, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);

      // Should contain a number between 2 and 12
      const rollMatch = result.prompt?.match(/rolls for power: (\d+)/);
      expect(rollMatch).toBeTruthy();
      if (rollMatch) {
        const rollValue = parseInt(rollMatch[1], 10);
        expect(rollValue).toBeGreaterThanOrEqual(2);
        expect(rollValue).toBeLessThanOrEqual(12);
      }
    });
  });

  describe('Metadata', () => {
    it('should return render metadata', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.renderTime).toBeGreaterThan(0);
      expect(result.metadata?.templateSize).toBeGreaterThan(0);
      expect(result.metadata?.outputSize).toBeGreaterThan(0);
    });

    it('should track CBS functions executed', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.metadata?.cbsFunctionsExecuted).toBeDefined();
      // Should have executed at least one random function
      expect(result.metadata?.cbsFunctionsExecuted.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid character card gracefully', async () => {
      const invalidCharacter = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {}
      } as any;

      const result = await renderer.renderCharacterCard(invalidCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      // Should not crash, but may return minimal result
      expect(result).toBeDefined();
    });

    it('should handle empty context', async () => {
      const result = await renderer.renderCharacterCard(testCharacter, {});

      expect(result.success).toBe(true);
      expect(result.prompt).toBeDefined();
    });
  });

  describe('Cache', () => {
    it('should use template cache for performance', async () => {
      // First render
      const result1 = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      // Second render with same character (should use cache)
      const result2 = await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      const stats = renderer.getCacheStats();
      expect(stats.templates.size + stats.cbs.size).toBeGreaterThan(0);
    });

    it('should clear cache when requested', async () => {
      await renderer.renderCharacterCard(testCharacter, {
        user: { name: 'Alex' },
        turnCount: 5
      });

      renderer.clearCache();

      const stats = renderer.getCacheStats();
      expect(stats.templates.size + stats.cbs.size).toBe(0);
    });
  });
});
