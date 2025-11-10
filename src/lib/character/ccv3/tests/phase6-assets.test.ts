/**
 * Phase 6 - Asset Management Tests
 *
 * Tests AssetManager for handling various media types:
 * - Images (PNG, JPEG, GIF, WebP)
 * - Audio (MP3, WAV, OGG, FLAC)
 * - Video (MP4, WebM, AVI)
 * - 3D Models (glTF, OBJ, FBX)
 * - Fonts (TTF, OTF, WOFF, WOFF2)
 * - Data Files (JSON, YAML, CSV)
 */

import { AssetManager, AssetProcessor } from '../parsers/asset-manager';
import type { AssetType, AssetMetadata } from '../parsers/charx-types';

describe('AssetManager', () => {
  let manager: AssetManager;

  beforeEach(() => {
    manager = new AssetManager();
  });

  describe('Initialization', () => {
    it('should create AssetManager instance', () => {
      expect(manager).toBeInstanceOf(AssetManager);
    });

    it('should register all default processors', () => {
      const expectedTypes: AssetType[] = [
        'image',
        'audio',
        'video',
        'model',
        'font',
        'data',
        'other'
      ];

      for (const type of expectedTypes) {
        expect(manager.isTypeSupported(type)).toBe(true);
      }
    });

    it('should return supported types', () => {
      const supportedTypes = manager.getSupportedTypes();
      expect(supportedTypes).toContain('image');
      expect(supportedTypes).toContain('audio');
      expect(supportedTypes).toContain('video');
      expect(supportedTypes).toContain('model');
      expect(supportedTypes).toContain('font');
      expect(supportedTypes).toContain('data');
    });
  });

  describe('Image Processing', () => {
    it('should validate PNG signature', async () => {
      // PNG signature: 89 50 4E 47 0D 0A 1A 0A
      const pngBuffer = Buffer.from([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
      ]);

      const isValid = await manager.validate(pngBuffer, 'image');
      expect(isValid).toBe(true);
    });

    it('should validate JPEG signature', async () => {
      // JPEG signature: FF D8 FF
      const jpegBuffer = Buffer.from([0xFF, 0xD8, 0xFF]);

      const isValid = await manager.validate(jpegBuffer, 'image');
      expect(isValid).toBe(true);
    });

    it('should validate GIF signature', async () => {
      // GIF signature: 47 49 46 38
      const gifBuffer = Buffer.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

      const isValid = await manager.validate(gifBuffer, 'image');
      expect(isValid).toBe(true);
    });

    it('should extract image metadata', async () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4E, 0x47]);

      const metadata = await manager.extractMetadata(pngBuffer, 'image');

      expect(metadata.mimeType).toBe('image/png');
      expect(metadata.format).toBe('png');
    });

    it('should reject invalid image data', async () => {
      const invalidBuffer = Buffer.from('not an image');

      const isValid = await manager.validate(invalidBuffer, 'image');
      expect(isValid).toBe(false);
    });
  });

  describe('Audio Processing', () => {
    it('should validate MP3 signature', async () => {
      // MP3 ID3 signature: 49 44 33
      const mp3Buffer = Buffer.from([0x49, 0x44, 0x33]);

      const isValid = await manager.validate(mp3Buffer, 'audio');
      expect(isValid).toBe(true);
    });

    it('should validate WAV signature', async () => {
      // WAV signature: 52 49 46 46
      const wavBuffer = Buffer.from([0x52, 0x49, 0x46, 0x46]);

      const isValid = await manager.validate(wavBuffer, 'audio');
      expect(isValid).toBe(true);
    });

    it('should validate OGG signature', async () => {
      // OGG signature: 4F 67 67 53
      const oggBuffer = Buffer.from([0x4F, 0x67, 0x67, 0x53]);

      const isValid = await manager.validate(oggBuffer, 'audio');
      expect(isValid).toBe(true);
    });

    it('should extract audio metadata', async () => {
      const mp3Buffer = Buffer.from([0x49, 0x44, 0x33]);

      const metadata = await manager.extractMetadata(mp3Buffer, 'audio');

      expect(metadata.mimeType).toBe('audio/mpeg');
      expect(metadata.format).toBe('mp3');
    });
  });

  describe('Video Processing', () => {
    it('should validate MP4 signature', async () => {
      // MP4 signature: 00 00 00 18 66 74 79 70
      const mp4Buffer = Buffer.from([
        0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70
      ]);

      const isValid = await manager.validate(mp4Buffer, 'video');
      expect(isValid).toBe(true);
    });

    it('should validate WebM signature', async () => {
      // WebM signature: 1A 45 DF A3
      const webmBuffer = Buffer.from([0x1A, 0x45, 0xDF, 0xA3]);

      const isValid = await manager.validate(webmBuffer, 'video');
      expect(isValid).toBe(true);
    });

    it('should extract video metadata', async () => {
      const mp4Buffer = Buffer.from([
        0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70
      ]);

      const metadata = await manager.extractMetadata(mp4Buffer, 'video');

      expect(metadata.mimeType).toBe('video/mp4');
      expect(metadata.format).toBe('mp4');
    });
  });

  describe('3D Model Processing', () => {
    it('should validate glTF format', async () => {
      const gltfBuffer = Buffer.from('{"asset":{"version":"2.0"},"scenes":[],"nodes":[],"meshes":[]}');

      const isValid = await manager.validate(gltfBuffer, 'model');
      expect(isValid).toBe(true);
    });

    it('should validate OBJ format', async () => {
      const objBuffer = Buffer.from('v 1.0 2.0 3.0\nf 1 2 3');

      const isValid = await manager.validate(objBuffer, 'model');
      expect(isValid).toBe(true);
    });

    it('should extract model metadata', async () => {
      const gltfBuffer = Buffer.from('{"asset":{"version":"2.0"}}');

      const metadata = await manager.extractMetadata(gltfBuffer, 'model');

      expect(metadata.format).toBe('glTF');
    });
  });

  describe('Font Processing', () => {
    it('should validate TTF signature', async () => {
      // TTF signature: 00 01 00 00 00
      const ttfBuffer = Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00]);

      const isValid = await manager.validate(ttfBuffer, 'font');
      expect(isValid).toBe(true);
    });

    it('should validate WOFF signature', async () => {
      // WOFF signature: 77 4F 46 46
      const woffBuffer = Buffer.from([0x77, 0x4F, 0x46, 0x46]);

      const isValid = await manager.validate(woffBuffer, 'font');
      expect(isValid).toBe(true);
    });

    it('should extract font metadata', async () => {
      const ttfBuffer = Buffer.from([0x00, 0x01, 0x00, 0x00, 0x00]);

      const metadata = await manager.extractMetadata(ttfBuffer, 'font');

      expect(metadata.mimeType).toBe('font/ttf');
      expect(metadata.format).toBe('ttf');
    });
  });

  describe('Data File Processing', () => {
    it('should validate JSON format', async () => {
      const jsonBuffer = Buffer.from('{"key": "value"}');

      const isValid = await manager.validate(jsonBuffer, 'data');
      expect(isValid).toBe(true);
    });

    it('should validate YAML format', async () => {
      const yamlBuffer = Buffer.from('---\nkey: value');

      const isValid = await manager.validate(yamlBuffer, 'data');
      expect(isValid).toBe(true);
    });

    it('should validate CSV format', async () => {
      const csvBuffer = Buffer.from('col1,col2,col3\nval1,val2,val3');

      const isValid = await manager.validate(csvBuffer, 'data');
      expect(isValid).toBe(true);
    });

    it('should extract data metadata', async () => {
      const jsonBuffer = Buffer.from('{"key": "value"}');

      const metadata = await manager.extractMetadata(jsonBuffer, 'data');

      expect(metadata.format).toBe('json');
    });
  });

  describe('Generic Processing', () => {
    it('should validate generic file', async () => {
      const genericBuffer = Buffer.from('some arbitrary data');

      const isValid = await manager.validate(genericBuffer, 'other');
      expect(isValid).toBe(true);
    });

    it('should extract generic metadata', async () => {
      const genericBuffer = Buffer.from('some arbitrary data');

      const metadata = await manager.extractMetadata(genericBuffer, 'other');

      expect(metadata.mimeType).toBe('application/octet-stream');
    });
  });

  describe('Load from Buffer', () => {
    it('should load and validate image from buffer', async () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4E, 0x47]);

      const result = await manager.loadFromBuffer(pngBuffer, 'image', {
        validateIntegrity: true,
        extractMetadata: true
      });

      expect(result.buffer).toBe(pngBuffer);
      expect(result.metadata).toBeDefined();
      expect(result.metadata?.format).toBe('png');
    });

    it('should fail validation for invalid buffer', async () => {
      const invalidBuffer = Buffer.from('not a valid file');

      await expect(
        manager.loadFromBuffer(invalidBuffer, 'image', {
          validateIntegrity: true
        })
      ).rejects.toThrow('Invalid image asset');
    });

    it('should load without validation if disabled', async () => {
      const invalidBuffer = Buffer.from('not a valid file');

      const result = await manager.loadFromBuffer(invalidBuffer, 'image', {
        validateIntegrity: false
      });

      expect(result.buffer).toBe(invalidBuffer);
    });

    it('should load without metadata extraction if disabled', async () => {
      const pngBuffer = Buffer.from([0x89, 0x50, 0x4E, 0x47]);

      const result = await manager.loadFromBuffer(pngBuffer, 'image', {
        extractMetadata: false
      });

      expect(result.metadata).toBeUndefined();
    });
  });

  describe('Batch Loading', () => {
    it('should load multiple assets in batch', async () => {
      const assets = [
        { buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47]), type: 'image' as AssetType },
        { buffer: Buffer.from([0x49, 0x44, 0x33]), type: 'audio' as AssetType },
        { buffer: Buffer.from('{"key": "value"}'), type: 'data' as AssetType }
      ];

      const results = await manager.loadBatch(assets, {
        validateIntegrity: true,
        extractMetadata: true
      });

      expect(results).toHaveLength(3);
      expect(results[0].metadata?.format).toBe('png');
      expect(results[1].metadata?.format).toBe('mp3');
      expect(results[2].metadata?.format).toBe('json');
    });

    it('should fail on invalid asset in batch', async () => {
      const assets = [
        { buffer: Buffer.from([0x89, 0x50, 0x4E, 0x47]), type: 'image' as AssetType },
        { buffer: Buffer.from('invalid'), type: 'audio' as AssetType } // Invalid audio
      ];

      await expect(
        manager.loadBatch(assets, { validateIntegrity: true })
      ).rejects.toThrow();
    });
  });

  describe('Custom Processors', () => {
    it('should register custom processor', async () => {
      class CustomProcessor implements AssetProcessor {
        type: AssetType = 'other';

        async validate(buffer: Buffer): Promise<boolean> {
          return buffer.toString() === 'custom';
        }

        async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
          return { mimeType: 'custom/type', format: 'custom', customFields: {} };
        }
      }

      const customProcessor = new CustomProcessor();
      manager.registerProcessor(customProcessor);

      const customBuffer = Buffer.from('custom');
      const isValid = await manager.validate(customBuffer, 'other');
      expect(isValid).toBe(true);
    });

    it('should load buffer with custom processor', async () => {
      class CustomProcessor implements AssetProcessor {
        type: AssetType = 'other';

        async validate(buffer: Buffer): Promise<boolean> {
          return buffer.toString() === 'custom';
        }

        async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
          return { mimeType: 'custom/type', format: 'custom', customFields: {} };
        }
      }

      const customProcessor = new CustomProcessor();
      manager.registerProcessor(customProcessor);

      const customBuffer = Buffer.from('custom');
      const result = await manager.loadFromBuffer(customBuffer, 'other', {
        validateIntegrity: true
      });

      expect(result.metadata?.format).toBe('custom');
    });
  });

  describe('Type Support', () => {
    it('should check if type is supported', () => {
      expect(manager.isTypeSupported('image')).toBe(true);
      expect(manager.isTypeSupported('audio')).toBe(true);
      expect(manager.isTypeSupported('video')).toBe(true);
      expect(manager.isTypeSupported('model')).toBe(true);
      expect(manager.isTypeSupported('font')).toBe(true);
      expect(manager.isTypeSupported('data')).toBe(true);
      expect(manager.isTypeSupported('other')).toBe(true);
    });

    it('should handle unsupported type', async () => {
      // @ts-ignore - Testing with invalid type
      expect(manager.isTypeSupported('unsupported')).toBe(false);
    });
  });
});
