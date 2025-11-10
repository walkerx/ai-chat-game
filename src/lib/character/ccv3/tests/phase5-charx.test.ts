/**
 * Phase 5 - CHARX File Format Tests
 *
 * Tests CHARXReader and CHARXWriter for zip-based character cards.
 * Verifies packaging and extraction of character cards with assets.
 */

import { CHARXReader, CHARXWriter } from '../parsers';
import type { CCV3CharacterCard, CharacterData } from '../ccv3-types';
import type { AssetConfig } from '../parsers/charx-types';

describe('CHARX File Format', () => {
  let reader: CHARXReader;
  let writer: CHARXWriter;

  beforeEach(() => {
    reader = new CHARXReader();
    writer = new CHARXWriter();
  });

  describe('CHARXReader', () => {
    const createTestCard = (): CCV3CharacterCard => ({
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: 'Test Character',
        description: 'A test character for CHARX testing',
        tags: ['test', 'charx'],
        system_prompt: 'You are a test character.',
        personality: 'Friendly and helpful',
        scenario: 'Testing scenario',
        first_mes: 'Hello! I am a test character.'
      }
    });

    it('should create instance', () => {
      expect(reader).toBeInstanceOf(CHARXReader);
    });

    it('should get supported formats', () => {
      const formats = reader.getSupportedFormats();
      expect(formats).toContain('charx');
      expect(formats).toContain('zip');
    });

    it('should detect charx format from filename', () => {
      expect(reader.detectFormat('character.charx')).toBe('charx');
      expect(reader.detectFormat('character.zip')).toBe('charx');
      expect(reader.detectFormat('character.png')).toBeNull();
    });

    it('should validate ZIP structure', () => {
      const validZip = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
      const result = reader.validateStructure(validZip);
      expect(result.valid).toBe(true);

      const invalidZip = Buffer.from('not a zip');
      const invalidResult = reader.validateStructure(invalidZip);
      expect(invalidResult.valid).toBe(false);
      expect(invalidResult.errors?.length).toBeGreaterThan(0);
    });

    it('should reject non-ZIP buffer', async () => {
      const result = await reader.parseBuffer(Buffer.from('not a zip'));

      expect(result.success).toBe(false);
      expect(result.format).toBe('charx');
      expect(result.errors?.length).toBeGreaterThan(0);
      if (result.errors) {
        expect(result.errors[0].code).toBe('INVALID_FORMAT');
      }
    });

    it('should detect asset type from extension', () => {
      // Images
      expect(reader['detectAssetType']('image.png')).toBe('image');
      expect(reader['detectAssetType']('avatar.jpg')).toBe('image');
      expect(reader['detectAssetType']('picture.gif')).toBe('image');

      // Audio
      expect(reader['detectAssetType']('voice.mp3')).toBe('audio');
      expect(reader['detectAssetType']('sound.wav')).toBe('audio');

      // Video
      expect(reader['detectAssetType']('clip.mp4')).toBe('video');

      // Models
      expect(reader['detectAssetType']('model.glb')).toBe('model');

      // Fonts
      expect(reader['detectAssetType']('font.ttf')).toBe('font');

      // Data
      expect(reader['detectAssetType']('data.json')).toBe('data');

      // Other
      expect(reader['detectAssetType']('file.unknown')).toBe('other');
    });

    it('should check if path is valid asset', () => {
      expect(reader['isValidAsset']('image.png')).toBe(true);
      expect(reader['isValidAsset']('audio.mp3')).toBe(true);
      expect(reader['isValidAsset']('file.json')).toBe(true);
      expect(reader['isValidAsset']('directory/')).toBe(false);
      expect(reader['isValidAsset']('file')).toBe(false);
    });
  });

  describe('CHARXWriter', () => {
    const createTestCard = (): CCV3CharacterCard => ({
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: 'Test Character',
        description: 'A test character for CHARX testing',
        tags: ['test', 'charx'],
        system_prompt: 'You are a test character.',
        personality: 'Friendly and helpful',
        scenario: 'Testing scenario',
        first_mes: 'Hello! I am a test character.'
      }
    });

    it('should create instance', () => {
      expect(writer).toBeInstanceOf(CHARXWriter);
    });

    it('should write minimal CHARX without assets', async () => {
      const card = createTestCard();
      const result = await writer.writeCHARX(card);

      expect(result.success).toBe(true);
      expect(result.buffer).toBeDefined();
      expect(result.buffer?.length).toBeGreaterThan(0);
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.cardPath).toBe('card.json');
    });

    it('should write CHARX with compression option', async () => {
      const card = createTestCard();
      const result = await writer.writeCHARX(card, [], { compression: 9 });

      expect(result.success).toBe(true);
      expect(result.buffer).toBeDefined();
    });

    it('should validate character card', () => {
      const validCard = createTestCard();
      const validResult = writer.validateCard(validCard);
      expect(validResult.valid).toBe(true);
      expect(validResult.errors).toHaveLength(0);

      const invalidCard = { spec: 'invalid', data: {} } as any;
      const invalidResult = writer.validateCard(invalidCard);
      expect(invalidResult.valid).toBe(false);
      expect(invalidResult.errors.length).toBeGreaterThan(0);
    });

    it('should detect asset type from file extension', () => {
      expect(writer['detectAssetType']('image.png')).toBe('image');
      expect(writer['detectAssetType']('audio.mp3')).toBe('audio');
      expect(writer['detectAssetType']('video.mp4')).toBe('video');
      expect(writer['detectAssetType']('model.glb')).toBe('model');
      expect(writer['detectAssetType']('font.ttf')).toBe('font');
      expect(writer['detectAssetType']('data.json')).toBe('data');
      expect(writer['detectAssetType']('file.xyz')).toBe('other');
    });

    it('should organize assets by type', () => {
      const assets: AssetConfig[] = [
        { path: 'image.png', type: 'image' },
        { path: 'audio.mp3', type: 'audio' },
        { path: 'font.ttf', type: 'font' }
      ];

      const organized = writer['organizeAssets'](assets);

      expect(organized.images).toHaveLength(1);
      expect(organized.audio).toHaveLength(1);
      expect(organized.fonts).toHaveLength(1);
    });

    it('should get target path for assets', () => {
      expect(writer['getTargetPath']('image.png', 'image')).toBe('assets/images/image.png');
      expect(writer['getTargetPath']('audio.mp3', 'audio')).toBe('assets/audio/audio.mp3');
      expect(writer['getTargetPath']('model.glb', 'model')).toBe('assets/models/model.glb');
      expect(writer['getTargetPath']('font.ttf', 'font')).toBe('assets/fonts/font.ttf');
      expect(writer['getTargetPath']('data.json', 'data')).toBe('assets/data/data.json');
      expect(writer['getTargetPath']('file.xyz', 'other')).toBe('assets/other/file.xyz');
    });

    it('should write CHARX with asset buffers', async () => {
      const card = createTestCard();
      const assets = [
        { name: 'image.png', buffer: Buffer.from('fake image data'), type: 'image' as const },
        { name: 'audio.mp3', buffer: Buffer.from('fake audio data'), type: 'audio' as const }
      ];

      const result = await writer.writeFromBuffers(card, assets);

      expect(result.success).toBe(true);
      expect(result.buffer).toBeDefined();
      expect(result.errors).toBeUndefined();
    });

    it('should handle write errors gracefully', async () => {
      // This should succeed even without actual files
      const card = createTestCard();
      const result = await writer.writeCHARX(card, []);

      expect(result.success).toBe(true);
    });
  });

  describe('Round-trip Test', () => {
    it('should write and read back character card', async () => {
      const originalCard: CCV3CharacterCard = {
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Test Character',
          description: 'A test character',
          tags: ['test'],
          system_prompt: 'You are a test character.',
          personality: 'Friendly',
          scenario: 'Test scenario',
          first_mes: 'Hello!'
        }
      };

      // Write to buffer
      const writeResult = await writer.writeCHARX(originalCard);
      expect(writeResult.success).toBe(true);
      expect(writeResult.buffer).toBeDefined();

      if (!writeResult.buffer) {
        throw new Error('No buffer returned from write');
      }

      // Read from buffer
      const readResult = await reader.parseBuffer(writeResult.buffer);
      expect(readResult.success).toBe(true);
      expect(readResult.data).toBeDefined();
      expect(readResult.format).toBe('charx');

      if (readResult.data) {
        expect(readResult.data.card.spec).toBe(originalCard.spec);
        expect(readResult.data.card.data.name).toBe(originalCard.data.name);
        expect(readResult.data.card.data.description).toBe(originalCard.data.description);
      }
    });
  });
});
