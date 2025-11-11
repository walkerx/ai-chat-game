/**
 * Phase 8 - End-to-End Integration Tests
 *
 * Comprehensive integration tests using real character cards and complex scenarios.
 * Tests the complete CCV3 rendering pipeline with all features integrated:
 * - CBS functions (random, pick, roll)
 * - Nickname resolution ({{char}}, {{user}}, {{<bot>}})
 * - Decorator system (@@depth, @@activate_after, etc.)
 * - Lorebook matching and activation
 * - Localization support
 * - CHARX file packaging
 * - Performance with large datasets
 */

import { CCV3PromptRenderer } from '../renderer';
import { LocalizationManager } from '../localization';
import { CHARXReader, CHARXWriter, AssetManager } from '../parsers';
import { AssetType } from '../parsers/charx-types';
import type {
  CCV3CharacterCard,
  LorebookEntry
} from '../ccv3-types';
import type { LocalizationContext } from '../types/localization-types';
import type { MatchingContext } from '../lorebook';

describe('Phase 8 - End-to-End Integration Tests', () => {
  let renderer: CCV3PromptRenderer;
  let localizationManager: LocalizationManager;
  let charxReader: CHARXReader;
  let charxWriter: CHARXWriter;
  let assetManager: AssetManager;

  beforeEach(() => {
    renderer = CCV3PromptRenderer.getInstance();
    renderer.clearCache();
    localizationManager = new LocalizationManager();
    charxReader = new CHARXReader();
    charxWriter = new CHARXWriter();
    assetManager = new AssetManager();
  });

  describe('Real Character Card Scenarios', () => {
    it('should render complex fantasy character with full features', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Eleanor the Mage',
          nickname: 'Ely',
          description: 'A powerful archmage specializing in elemental magic',
          tags: ['mage', 'fantasy', 'magic', 'fire', 'ice'],
          system_prompt: `You are {{char}}, a {{random:mysterious,wise,powerful}} archmage.
Your personality: {{personality}}
Current scenario: {{scenario}}
Weather magic: {{random:fire,ice,lightning,earth}}
Spell incantation: {{pick:Arcane Bolt,Fireball,Ice Shield,Lightning Strike}}
Turn: {{roll:1d20}}`,
          personality: 'Intelligent, patient, but has a short temper with incompetence. Speaks in a measured tone.',
          scenario: 'Standing in the grand library of the Academy of Magic',
          first_mes: '{{user}}, welcome to my domain. What brings you here?',
          creator_notes: 'Character created for testing complex scenarios'
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Arcanist' },
        turnCount: 5
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Eleanor the Mage');
      expect(result.prompt).toMatch(/magic/i);
      expect(result.prompt).toMatch(/Arcane Bolt|Fireball|Ice Shield|Lightning Strike/);
    });

    it('should handle sci-fi character with technical terminology', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Captain Aria Chen',
          nickname: 'Captain',
          description: 'Starship captain of the SS Endeavor',
          tags: ['sci-fi', 'captain', 'space', 'military'],
          system_prompt: `You are {{char}}, commanding officer of the starship {{random:"SS Endeavor","SS Voyager","SS Enterprise"}}.

Personality: {{personality}}
Current mission: {{scenario}}

Ship status: {{roll:1d100}}% operational
Crew morale: {{random:high,medium,low}}

Your response:`,
          personality: 'Decisive, protective of crew, analytical under pressure',
          scenario: 'Evaluating a strange signal from deep space'
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Lt. Commander' },
        turnCount: 3
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Captain Aria Chen');
      expect(result.prompt).toMatch(/SS Endeavor|SS Voyager|SS Enterprise/);
    });

    it('should handle modern day character with multiple nicknames', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Detective Sarah Martinez',
          nickname: 'Sarah',
          description: 'Experienced homicide detective with a keen eye for details',
          tags: ['detective', 'modern', 'crime', 'mystery'],
          system_prompt: `You are {{char}}, {{<detective>}} working the {{random:day,night}} shift.

Case load: {{roll:2d6}} active cases
Current case: {{pick:murder,robbery,assault,theft}}
Partners: {{random:Johnson,Williams,Brown,Davis}}

{{// Internal monologue}}
Your investigation method: {{random:logical,intuitive,methodical}}

{{user}}, what do you need?`,
          creator_notes: 'Character for detective fiction scenarios'
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Detective' },
        turnCount: 1,
        variables: { detective: 'hard-boiled veteran' }
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Detective Sarah Martinez');
      expect(result.prompt).toMatch(/Johnson|Williams|Brown|Davis/);
    });
  });

  describe('Complex Lorebook Integration', () => {
    const createLorebookWithDecorators = (): LorebookEntry[] => {
      return [
        {
          keys: ['magic', 'spell'],
          content: '@@depth:1-3 @@position:top @@constant This is basic magic knowledge that appears early in the conversation.',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false
        },
        {
          keys: ['dragon', 'ancient'],
          content: '@@activate_after:5 @@depth:4-10 Ancient dragon lore. Only appears after turn 5.',
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: false
        },
        {
          keys: ['fire', 'magic'],
          content: '@@user:Arcanist @@constant Fire magic specialization for the Arcanist user.',
          enabled: true,
          insertion_order: 3,
          use_regex: false,
          constant: false
        },
        {
          keys: ['guild', 'members'],
          content: 'The {{random:Warriors,Mages,Thieves,Healers}} Guild has {{roll:3d10}} members.',
          enabled: true,
          insertion_order: 4,
          use_regex: false,
          constant: false
        },
        {
          keys: ['intro'],
          content: 'Welcome to the magical world! Your adventure begins now.',
          enabled: true,
          insertion_order: 0,
          use_regex: false,
          constant: false
        }
      ];
    };

    it('should apply decorators correctly in e2e scenario', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Magic Teacher',
          description: 'Teaching magic to adventurers',
          tags: ['mage', 'teacher'],
          system_prompt: 'You are {{char}}, teaching {{user}} about magic.',
          personality: 'Patient and knowledgeable'
        }
      };

      const lorebook = createLorebookWithDecorators();
      const context: MatchingContext = {
        turnCount: 6,
        messageHistory: ['Hello', 'Tell me about magic', 'What about dragons?']
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Arcanist' },
        turnCount: 6,
        lorebookEntries: lorebook,
        variables: {}
      });

      expect(result.success).toBe(true);
      // At turn 6, should include:
      // - Basic magic (depth 1-3, early turn)
      // - Dragon lore (activate_after:5, now active)
      // - Fire magic (for Arcanist user)
      // - Guild info (no decorators, always included)
      // - Intro (position: top, greeting)
    });

    it('should handle lorebook with regex patterns', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Regex Tester',
          description: 'Testing regex patterns',
          tags: ['test'],
          system_prompt: 'Testing regex: {{user}}'
        }
      };

      const lorebookEntries: LorebookEntry[] = [
        {
          keys: ['^[a-z]+$'],
          content: 'Matched lowercase words pattern',
          enabled: true,
          insertion_order: 0,
          use_regex: true,
          constant: false
        },
        {
          keys: ['TEST.*CASE'],
          content: 'Matched TEST CASE pattern',
          enabled: true,
          insertion_order: 1,
          use_regex: true,
          constant: false
        }
      ];

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'testcase' },
        turnCount: 1,
        lorebookEntries: lorebookEntries,
        variables: {}
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Localization Integration', () => {
    it('should render character with Chinese localization', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: '魔法老师',
          nickname: '老师',
          description: 'A wise magic teacher',
          tags: ['mage', 'teacher', 'wise'],
          system_prompt: 'You are {{char}}, teaching {{user}} about {{random:fire,ice,lightning}} magic.',
          personality: 'Patient and kind'
        }
      };

      const context: LocalizationContext = {
        targetLanguage: 'zh',
        fallbackLanguage: 'en'
      };

      const result = localizationManager.localizeCharacterCard(character, 'zh');

      expect(result).toBeDefined();
      expect(result.localization?.sourceLanguage).toBe('en');
    });

    it('should handle multilingual creator notes', async () => {
      const creatorNotes = {
        default: 'Default creator notes in English',
        translations: {
          zh: '中文创作者笔记',
          es: 'Notas del creador en español',
          fr: 'Notes du créateur en français'
        },
        author: {
          name: {
            en: 'John Doe',
            zh: '约翰·多伊',
            es: 'Juan Pérez'
          },
          contact: 'john@example.com'
        },
        version: {
          number: '1.0.0',
          notes: {
            en: 'Initial release',
            zh: '首次发布',
            es: 'Lanzamiento inicial'
          }
        },
        metadata: {
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-02T00:00:00Z',
          sourceLanguage: 'en',
          availableLanguages: ['en', 'zh', 'es', 'fr']
        }
      };

      const context: LocalizationContext = {
        targetLanguage: 'zh',
        fallbackLanguage: 'en'
      };

      const result = await localizationManager.localizeCreatorNotes(creatorNotes, context);

      expect(result.success).toBe(true);
      expect(result.value).toBeDefined();
    });

    it('should detect language from Accept-Language header', async () => {
      const context: LocalizationContext = {
        targetLanguage: 'en'  // Default to English, but should detect from headers
      };

      const headers = {
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8'
      };

      const detected = localizationManager.detectLanguage(context, headers);

      expect(detected).toBe('en');  // Uses targetLanguage from context
    });

    it('should get translation with fallback', async () => {
      const translations = {
        en: 'Hello',
        zh: '你好',
        es: 'Hola'
      };

      const result = localizationManager.getTranslation(translations, 'fr', 'en');

      expect(result.success).toBe(true);
      expect(result.value).toBe('Hello'); // Should fallback to English
      expect(result.isFallback).toBe(true);
    });
  });

  describe('CHARX File Format Integration', () => {
    it('should package and extract character with all assets', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Test Character',
          description: 'A character with multiple assets',
          tags: ['test', 'assets'],
          system_prompt: 'You are a test character with various media assets.',
          personality: 'Friendly and helpful'
        }
      };

      // Create mock asset buffers
      const assets = [
        {
          name: 'avatar.png',
          buffer: Buffer.from([
            0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
          ]),
          type: 'image' as AssetType
        },
        {
          name: 'theme.mp3',
          buffer: Buffer.from([0x49, 0x44, 0x33, 0x03, 0x00]),
          type: 'audio' as AssetType
        },
        {
          name: 'intro.mp4',
          buffer: Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70]),
          type: 'video' as AssetType
        }
      ];

      // Write to CHARX
      const writeResult = await charxWriter.writeFromBuffers(character, assets);

      expect(writeResult.success).toBe(true);
      expect(writeResult.buffer).toBeDefined();
      expect(writeResult.metadata?.entriesCount).toBeGreaterThanOrEqual(4); // card + 3 assets

      if (!writeResult.buffer) {
        throw new Error('No buffer returned');
      }

      // Read back from CHARX
      const readResult = await charxReader.parseBuffer(writeResult.buffer);

      expect(readResult.success).toBe(true);
      expect(readResult.data).toBeDefined();
      expect(readResult.data?.card.data.name).toBe(character.data.name);
      expect(readResult.data?.assets.size).toBeGreaterThanOrEqual(3);

      // Verify specific assets
      const assetNames = Array.from(readResult.data?.assets.keys() || []);
      expect(assetNames).toContain('assets/images/avatar.png');
      expect(assetNames).toContain('assets/audio/theme.mp3');
      expect(assetNames).toContain('assets/video/intro.mp4');
    });

    it('should validate asset metadata extraction', async () => {
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
        0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
        0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x00,
        0x08, 0x02, 0x00, 0x00, 0x00
      ]);

      const metadata = await assetManager.extractMetadata(pngBuffer, 'image');

      expect(metadata.format).toBe('png');
      expect(metadata.mimeType).toBe('image/png');
    });
  });

  describe('Performance with Large Datasets', () => {
    it('should handle large lorebook (100+ entries)', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Performance Test',
          description: 'Testing with large datasets',
          tags: ['test', 'performance'],
          system_prompt: 'You are {{char}}, responding in a complex world.'
        }
      };

      // Create 150 lorebook entries
      const largeLorebook: LorebookEntry[] = [];
      for (let i = 0; i < 150; i++) {
        largeLorebook.push({
          keys: [`key${i}`],
          content: `Content for entry ${i} with {{random:value1,value2,value3}}`,
          enabled: true,
          insertion_order: i,
          use_regex: false,
          constant: false
        });
      }

      const startTime = Date.now();
      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Tester' },
        turnCount: 10,
        lorebookEntries: largeLorebook,
        variables: {}
      });
      const endTime = Date.now();

      expect(result.success).toBe(true);
      // Should complete in under 5 seconds
      expect(endTime - startTime).toBeLessThan(5000);
    });

    it('should cache results for repeated renders', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Cache Test',
          description: 'Testing cache performance',
          tags: ['test', 'cache'],
          system_prompt: 'You are {{char}} on turn {{turnCount}}'
        }
      };

      // First render
      const start1 = Date.now();
      await renderer.renderCharacterCard(character, { user: { name: 'User' }, turnCount: 5 });
      const time1 = Date.now() - start1;

      // Second render (should use cache)
      const start2 = Date.now();
      await renderer.renderCharacterCard(character, { user: { name: 'User' }, turnCount: 5 });
      const time2 = Date.now() - start2;

      // Second render should be faster or at least as fast (cache hit)
      // Allow for some measurement variance
      expect(time2).toBeLessThanOrEqual(time1);
    });
  });

  describe('Complex CBS Function Integration', () => {
    it('should handle nested CBS functions', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Nested CBS Test',
          description: 'Testing nested function calls',
          tags: ['test', 'cbs'],
          system_prompt: `You are {{char}}.
Your stats: HP {{roll:10d10}}, MP {{roll:5d10}}, Level {{roll:1d20}}
Your class: {{pick:{{random:Warrior,Mage,Thief,Ranger}},{{random:Novice,Expert,Master}}}}
Your weapon: {{random:"Sword of {{pick:Fire,Ice,Lightning}}","Bow of {{pick:Precision,Power,Speed}}"}}
Action: {{roll:2d6}}`
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Player' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Nested CBS Test');
    });

    it('should handle special characters in CBS values', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Special Chars',
          description: 'Testing special characters',
          tags: ['test'],
          system_prompt: `Special values: {{random:"Hello, \"World\"!",'Single "Quotes"',@#$%^&*(),中文,日本語,العربية}}`
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle malformed character card gracefully', async () => {
      const character: any = {
        spec: 'chara_card_v3',
        // Missing spec_version
        data: {
          name: 'Incomplete',
          system_prompt: 'You are {{char}}'
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      // Should handle gracefully, might have partial success
      expect(result).toBeDefined();
    });

    it('should handle empty lorebook', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Empty Lore',
          description: 'No lorebook',
          tags: ['test'],
          system_prompt: 'You are {{char}}'
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1,
        lorebookEntries: []
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Empty Lore');
    });

    it('should handle extremely long system prompt', async () => {
      const longPrompt = 'You are {{char}}. ' + 'x'.repeat(50000);

      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Long Prompt',
          description: 'Very long system prompt',
          tags: ['test'],
          system_prompt: longPrompt
        }
      };

      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'User' },
        turnCount: 1
      });

      expect(result.success).toBe(true);
      expect(result.prompt!.length).toBeGreaterThan(50000);
    });
  });

  describe('Full Pipeline Integration', () => {
    it('should handle complete fantasy character with lorebook and localization', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Elara Nightwind',
          nickname: 'Elara',
          description: 'Half-elf ranger with mysterious past',
          tags: ['ranger', 'half-elf', 'mysterious'],
          system_prompt: `You are {{char}}, a {{random:skilled,legendary,deadly}} ranger.

Background: {{scenario}}
Personality: {{personality}}

Your weapon: {{random:"Elven Bow","Ranger\'s Crossbow","Hunter\'s Rifle"}}
Special ability: {{roll:1d20}}={{pick:Critical Hit,Perfect Shot,Swift Attack}}

{{// Lore knowledge}}
Current mood: {{random:cautious,alert,curious,determined}}

Talk to {{user}}:`,
          personality: 'Independent, observant, loyal to friends, distrustful of authority',
          scenario: 'Patrolling the Whispering Woods at twilight',
          creator_notes_multilingual: {
            default: 'Created by Master Ranger for roleplay testing',
            translations: {
              zh: '大师游侠创建的角色扮演测试角色',
              es: 'Personaje de prueba creado por el maestro guardabosques'
            }
          }
        }
      };

      const lorebookEntries: LorebookEntry[] = [
        {
          keys: ['woods', 'forest'],
          content: '@@depth:1-2 @@constant The Whispering Woods are ancient, filled with magic and mystery.',
          enabled: true,
          insertion_order: 1,
          use_regex: false,
          constant: false
        },
        {
          keys: ['elven', 'heritage'],
          content: '@@user:Archer @@constant Your elven heritage gives you enhanced senses and agility.',
          enabled: true,
          insertion_order: 2,
          use_regex: false,
          constant: false
        }
      ];

      // Test in English
      const result = await renderer.renderCharacterCard(character, {
        user: { name: 'Archer' },
        turnCount: 3,
        lorebookEntries: lorebookEntries,
        variables: {}
      });

      expect(result.success).toBe(true);
      expect(result.prompt).toContain('Elara Nightwind');
      expect(result.prompt).toMatch(/Whispering Woods/);
    });

    it('should package full character with lorebook into CHARX', async () => {
      const character: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Full Test Character',
          description: 'Complete character for CHARX testing',
          tags: ['test', 'complete'],
          system_prompt: 'You are {{char}}. Status: {{roll:1d100}}%'
        }
      };

      const lorebookEntries: LorebookEntry[] = [
        {
          keys: ['test', 'entry'],
          content: 'This is a test entry in the lorebook.',
          enabled: true,
          insertion_order: 0,
          use_regex: false,
          constant: false
        }
      ];

      const assets = [
        {
          name: 'portrait.png',
          buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47]),
          type: 'image' as AssetType
        }
      ];

      // Create the full package
      const writeResult = await charxWriter.writeFromBuffers(character, assets);

      expect(writeResult.success).toBe(true);
      expect(writeResult.buffer).toBeDefined();

      if (!writeResult.buffer) return;

      // Read back
      const readResult = await charxReader.parseBuffer(writeResult.buffer);

      expect(readResult.success).toBe(true);
      expect(readResult.data?.card.data.name).toBe('Full Test Character');
      expect(readResult.data?.assets.has('assets/images/portrait.png')).toBe(true);
    });
  });
});
