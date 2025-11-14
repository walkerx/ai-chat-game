/**
 * Asset Manager
 *
 * Handles loading, processing, and metadata extraction for character assets.
 * Supports images, audio, video, 3D models, fonts, and data files.
 */

import type { AssetType, AssetMetadata } from './charx-types';

export interface AssetProcessor {
  type: AssetType;
  validate(buffer: Buffer): Promise<boolean>;
  extractMetadata(buffer: Buffer): Promise<AssetMetadata>;
  optimize?(buffer: Buffer, options?: any): Promise<Buffer>;
}

export interface AssetLoadOptions {
  validateIntegrity?: boolean;
  extractMetadata?: boolean;
  optimize?: boolean;
  maxSize?: number;
  allowedTypes?: AssetType[];
}

/**
 * Image Asset Processor
 */
class ImageProcessor implements AssetProcessor {
  type: AssetType = 'image';

  async validate(buffer: Buffer): Promise<boolean> {
    // Check for common image file signatures
    const signatures = {
      png: [0x89, 0x50, 0x4E, 0x47],
      jpg: [0xFF, 0xD8, 0xFF],
      gif: [0x47, 0x49, 0x46, 0x38],
      webp: [0x52, 0x49, 0x46, 0x46],
      bmp: [0x42, 0x4D]
    };

    for (const [format, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return true;
      }
    }

    return false;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    const metadata: AssetMetadata = {
      mimeType: this.detectMimeType(buffer),
      format: this.detectFormat(buffer),
      customFields: {}
    };

    // Try to extract dimensions (simplified)
    try {
      // This is a simplified implementation
      // In production, you'd use a library like sharp or image-size
      metadata.width = undefined;
      metadata.height = undefined;
    } catch (error) {
      // Ignore errors in metadata extraction
    }

    return metadata;
  }

  private checkSignature(buffer: Buffer, signature: number[]): boolean {
    if (buffer.length < signature.length) {
      return false;
    }

    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        return false;
      }
    }

    return true;
  }

  private detectMimeType(buffer: Buffer): string | undefined {
    const signatures: Record<string, number[]> = {
      'image/png': [0x89, 0x50, 0x4E, 0x47],
      'image/jpeg': [0xFF, 0xD8, 0xFF],
      'image/gif': [0x47, 0x49, 0x46, 0x38],
      'image/webp': [0x52, 0x49, 0x46, 0x46]
    };

    for (const [mime, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return mime;
      }
    }

    return 'image/*';
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const formats: Record<string, number[]> = {
      png: [0x89, 0x50, 0x4E, 0x47],
      jpg: [0xFF, 0xD8, 0xFF],
      jpeg: [0xFF, 0xD8, 0xFF],
      gif: [0x47, 0x49, 0x46, 0x38],
      webp: [0x52, 0x49, 0x46, 0x46]
    };

    for (const [format, sig] of Object.entries(formats)) {
      if (this.checkSignature(buffer, sig)) {
        return format;
      }
    }

    return undefined;
  }
}

/**
 * Audio Asset Processor
 */
class AudioProcessor implements AssetProcessor {
  type: AssetType = 'audio';

  async validate(buffer: Buffer): Promise<boolean> {
    // Check for common audio file signatures
    const signatures = {
      mp3: [0x49, 0x44, 0x33], // ID3
      wav: [0x52, 0x49, 0x46, 0x46],
      ogg: [0x4F, 0x67, 0x67, 0x53],
      flac: [0x66, 0x4C, 0x61, 0x43]
    };

    for (const [format, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return true;
      }
    }

    return false;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    return {
      mimeType: this.detectMimeType(buffer),
      format: this.detectFormat(buffer),
      customFields: {}
    };
  }

  private checkSignature(buffer: Buffer, signature: number[]): boolean {
    if (buffer.length < signature.length) {
      return false;
    }

    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        return false;
      }
    }

    return true;
  }

  private detectMimeType(buffer: Buffer): string | undefined {
    const signatures: Record<string, number[]> = {
      'audio/mpeg': [0x49, 0x44, 0x33],
      'audio/wav': [0x52, 0x49, 0x46, 0x46],
      'audio/ogg': [0x4F, 0x67, 0x67, 0x53],
      'audio/flac': [0x66, 0x4C, 0x61, 0x43]
    };

    for (const [mime, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return mime;
      }
    }

    return 'audio/*';
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const formats: Record<string, number[]> = {
      mp3: [0x49, 0x44, 0x33],
      wav: [0x52, 0x49, 0x46, 0x46],
      ogg: [0x4F, 0x67, 0x67, 0x53],
      flac: [0x66, 0x4C, 0x61, 0x43]
    };

    for (const [format, sig] of Object.entries(formats)) {
      if (this.checkSignature(buffer, sig)) {
        return format;
      }
    }

    return undefined;
  }
}

/**
 * Video Asset Processor
 */
class VideoProcessor implements AssetProcessor {
  type: AssetType = 'video';

  async validate(buffer: Buffer): Promise<boolean> {
    // Check for common video file signatures
    const signatures = {
      mp4: [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70],
      webm: [0x1A, 0x45, 0xDF, 0xA3],
      avi: [0x52, 0x49, 0x46, 0x46]
    };

    for (const [format, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return true;
      }
    }

    return false;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    return {
      mimeType: this.detectMimeType(buffer),
      format: this.detectFormat(buffer),
      customFields: {}
    };
  }

  private checkSignature(buffer: Buffer, signature: number[]): boolean {
    if (buffer.length < signature.length) {
      return false;
    }

    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        return false;
      }
    }

    return true;
  }

  private detectMimeType(buffer: Buffer): string | undefined {
    const signatures: Record<string, number[]> = {
      'video/mp4': [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70],
      'video/webm': [0x1A, 0x45, 0xDF, 0xA3],
      'video/avi': [0x52, 0x49, 0x46, 0x46]
    };

    for (const [mime, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return mime;
      }
    }

    return 'video/*';
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const formats: Record<string, number[]> = {
      mp4: [0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70],
      webm: [0x1A, 0x45, 0xDF, 0xA3],
      avi: [0x52, 0x49, 0x46, 0x46]
    };

    for (const [format, sig] of Object.entries(formats)) {
      if (this.checkSignature(buffer, sig)) {
        return format;
      }
    }

    return undefined;
  }
}

/**
 * 3D Model Asset Processor
 */
class ModelProcessor implements AssetProcessor {
  type: AssetType = 'model';

  async validate(buffer: Buffer): Promise<boolean> {
    // Check for common 3D model signatures
    const content = buffer.toString('utf8');
    // Check for glTF JSON
    if (content.includes('"asset"') && content.includes('"version"')) {
      return true;
    }
    // Check for text-based formats
    if (
      content.includes('glTF') ||
      content.includes('dae') ||
      content.includes('v ') || // OBJ vertices
      content.includes('fbx')
    ) {
      return true;
    }
    return false;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    return {
      mimeType: 'model/*',
      format: this.detectFormat(buffer),
      customFields: {}
    };
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const content = buffer.toString('utf8');
    if (content.includes('"asset"') && content.includes('"version"')) {
      return 'glTF';
    }
    if (content.includes('dae')) return 'Collada';
    if (content.includes('v ')) return 'OBJ';
    if (content.includes('fbx')) return 'FBX';
    return undefined;
  }
}

/**
 * Font Asset Processor
 */
class FontProcessor implements AssetProcessor {
  type: AssetType = 'font';

  async validate(buffer: Buffer): Promise<boolean> {
    // Check for common font file signatures
    const signatures = {
      ttf: [0x00, 0x01, 0x00, 0x00, 0x00], // TrueType
      otf: [0x4F, 0x54, 0x54, 0x4F], // OpenType
      woff: [0x77, 0x4F, 0x46, 0x46], // WOFF
      woff2: [0x77, 0x4F, 0x46, 0x32] // WOFF2
    };

    for (const [format, sig] of Object.entries(signatures)) {
      if (this.checkSignature(buffer, sig)) {
        return true;
      }
    }

    return false;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    return {
      mimeType: this.detectMimeType(buffer) || 'font/*',
      format: this.detectFormat(buffer),
      customFields: {}
    };
  }

  private checkSignature(buffer: Buffer, signature: number[]): boolean {
    if (buffer.length < signature.length) {
      return false;
    }

    for (let i = 0; i < signature.length; i++) {
      if (buffer[i] !== signature[i]) {
        return false;
      }
    }

    return true;
  }

  private detectMimeType(buffer: Buffer): string | undefined {
    const formats: Record<string, number[]> = {
      'font/ttf': [0x00, 0x01, 0x00, 0x00, 0x00],
      'font/otf': [0x4F, 0x54, 0x54, 0x4F],
      'font/woff': [0x77, 0x4F, 0x46, 0x46],
      'font/woff2': [0x77, 0x4F, 0x46, 0x32]
    };

    for (const [mime, sig] of Object.entries(formats)) {
      if (this.checkSignature(buffer, sig)) {
        return mime;
      }
    }

    return undefined;
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const formats: Record<string, number[]> = {
      ttf: [0x00, 0x01, 0x00, 0x00, 0x00],
      otf: [0x4F, 0x54, 0x54, 0x4F],
      woff: [0x77, 0x4F, 0x46, 0x46],
      woff2: [0x77, 0x4F, 0x46, 0x32]
    };

    for (const [format, sig] of Object.entries(formats)) {
      if (this.checkSignature(buffer, sig)) {
        return format;
      }
    }

    return undefined;
  }
}

/**
 * Data File Processor
 */
class DataProcessor implements AssetProcessor {
  type: AssetType = 'data';

  async validate(buffer: Buffer): Promise<boolean> {
    // Data files are generally considered valid
    // We can try to parse as JSON/YAML to validate
    try {
      const text = buffer.toString('utf8');
      JSON.parse(text); // Try parsing as JSON
      return true;
    } catch {
      // Not JSON, but could be other data formats
      return true; // Accept as valid data file
    }
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    const format = this.detectFormat(buffer);
    return {
      mimeType: 'application/octet-stream',
      format,
      customFields: {}
    };
  }

  private detectFormat(buffer: Buffer): string | undefined {
    const text = buffer.toString('utf8').trim();
    if (text.startsWith('{') || text.startsWith('[')) return 'json';
    if (text.startsWith('---')) return 'yaml';
    if (text.includes(',') && text.includes('\n')) return 'csv';
    return 'text';
  }
}

/**
 * Generic Processor for Unknown Types
 */
class GenericProcessor implements AssetProcessor {
  type: AssetType = 'other';

  async validate(buffer: Buffer): Promise<boolean> {
    // Generic files are generally considered valid
    return buffer.length > 0;
  }

  async extractMetadata(buffer: Buffer): Promise<AssetMetadata> {
    return {
      mimeType: 'application/octet-stream',
      customFields: {}
    };
  }
}

/**
 * Asset Manager
 *
 * Main class for managing and processing character assets
 */
export class AssetManager {
  private processors: Map<AssetType, AssetProcessor> = new Map();

  constructor() {
    // Register default processors
    this.registerProcessor(new ImageProcessor());
    this.registerProcessor(new AudioProcessor());
    this.registerProcessor(new VideoProcessor());
    this.registerProcessor(new ModelProcessor());
    this.registerProcessor(new FontProcessor());
    this.registerProcessor(new DataProcessor());
    this.registerProcessor(new GenericProcessor());
  }

  /**
   * Register a custom asset processor
   */
  registerProcessor(processor: AssetProcessor): void {
    this.processors.set(processor.type, processor);
  }

  /**
   * Get processor for asset type
   */
  getProcessor(type: AssetType): AssetProcessor | undefined {
    return this.processors.get(type);
  }

  /**
   * Load and validate asset from file path
   */
  async loadFromFile(
    filePath: string,
    type: AssetType,
    options: AssetLoadOptions = {}
  ): Promise<{ buffer: Buffer; metadata?: AssetMetadata }> {
    const fs = await import('fs/promises');
    const buffer = await fs.readFile(filePath);

    return this.loadFromBuffer(buffer, type, options);
  }

  /**
   * Load and validate asset from buffer
   */
  async loadFromBuffer(
    buffer: Buffer,
    type: AssetType,
    options: AssetLoadOptions = {}
  ): Promise<{ buffer: Buffer; metadata?: AssetMetadata }> {
    const processor = this.getProcessor(type);

    if (!processor) {
      throw new Error(`No processor found for asset type: ${type}`);
    }

    // Validate integrity if requested
    if (options.validateIntegrity !== false) {
      const isValid = await processor.validate(buffer);
      if (!isValid) {
        throw new Error(`Invalid ${type} asset`);
      }
    }

    let processedBuffer = buffer;

    // Optimize if requested
    if (options.optimize && processor.optimize) {
      processedBuffer = await processor.optimize(buffer);
    }

    // Extract metadata if requested
    let metadata: AssetMetadata | undefined;
    if (options.extractMetadata !== false) {
      metadata = await processor.extractMetadata(buffer);
    }

    return {
      buffer: processedBuffer,
      metadata
    };
  }

  /**
   * Batch load multiple assets
   */
  async loadBatch(
    assets: { path?: string; buffer?: Buffer; type: AssetType }[],
    options: AssetLoadOptions = {}
  ): Promise<Array<{ buffer: Buffer; metadata?: AssetMetadata }>> {
    const results = [];

    for (const asset of assets) {
      try {
        let buffer: Buffer;

        if (asset.path) {
          const fs = await import('fs/promises');
          buffer = await fs.readFile(asset.path);
        } else if (asset.buffer) {
          buffer = asset.buffer;
        } else {
          throw new Error('Asset must have either path or buffer');
        }

        const result = await this.loadFromBuffer(buffer, asset.type, options);
        results.push(result);
      } catch (error) {
        throw new Error(
          `Failed to load asset: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    return results;
  }

  /**
   * Get supported asset types
   */
  getSupportedTypes(): AssetType[] {
    return Array.from(this.processors.keys());
  }

  /**
   * Check if asset type is supported
   */
  isTypeSupported(type: AssetType): boolean {
    return this.processors.has(type);
  }

  /**
   * Validate asset without loading
   */
  async validate(buffer: Buffer, type: AssetType): Promise<boolean> {
    const processor = this.getProcessor(type);
    if (!processor) {
      return false;
    }

    return processor.validate(buffer);
  }

  /**
   * Extract metadata from asset
   */
  async extractMetadata(buffer: Buffer, type: AssetType): Promise<AssetMetadata> {
    const processor = this.getProcessor(type);
    if (!processor) {
      throw new Error(`No processor found for asset type: ${type}`);
    }

    return processor.extractMetadata(buffer);
  }

  /**
   * Optimize asset
   */
  async optimize(buffer: Buffer, type: AssetType, options?: any): Promise<Buffer> {
    const processor = this.getProcessor(type);
    if (!processor || !processor.optimize) {
      return buffer; // Return original if no optimizer
    }

    return processor.optimize(buffer, options);
  }
}
