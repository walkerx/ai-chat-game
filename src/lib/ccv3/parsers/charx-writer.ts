/**
 * CHARX Writer
 *
 * Creates and writes CHARX (Character Card V3 + Assets) ZIP files.
 * Packages character card data with associated assets.
 *
 * CHARX file structure:
 * - card.json - The CCV3 character card
 * - assets/ - Directory containing additional files
 *   - images/ - Character images
 *   - audio/ - Voice samples
 *   - models/ - 3D models
 *   - fonts/ - Custom fonts
 *   - data/ - Additional data files
 */

import JSZip from 'jszip';
import type { CCV3CharacterCard } from '../ccv3-types';
import type {
  WriteOptions,
  AssetConfig,
  CharacterAsset,
  AssetType,
  ParseMetadata
} from './charx-types';
import { AssetManager } from './asset-manager';

export interface WriteResult {
  success: boolean;
  buffer?: Buffer;
  errors?: Error[];
  metadata?: ParseMetadata;
}

/**
 * Options for asset organization
 */
interface AssetOrganization {
  images: AssetConfig[];
  audio: AssetConfig[];
  video: AssetConfig[];
  models: AssetConfig[];
  fonts: AssetConfig[];
  data: AssetConfig[];
  other: AssetConfig[];
}

export class CHARXWriter {
  private static readonly DEFAULT_COMPRESSION = 6;
  private static readonly ASSET_DIRECTORIES: Record<AssetType, string> = {
    image: 'assets/images',
    audio: 'assets/audio',
    video: 'assets/video',
    model: 'assets/models',
    font: 'assets/fonts',
    data: 'assets/data',
    other: 'assets/other'
  };

  private assetManager: AssetManager;

  constructor() {
    this.assetManager = new AssetManager();
  }

  /**
   * Create a CHARX file from a character card and assets
   */
  async writeCHARX(
    card: CCV3CharacterCard,
    assets: AssetConfig[] = [],
    options: WriteOptions = {}
  ): Promise<WriteResult> {
    const errors: Error[] = [];
    const compressionLevel = options.compression ?? CHARXWriter.DEFAULT_COMPRESSION;

    try {
      const zip = new JSZip();

      // Add character card
      const cardJson = JSON.stringify(card, null, 2);
      zip.file('card.json', cardJson);

      // Organize and add assets
      const organizedAssets = this.organizeAssets(assets);
      let totalSize = cardJson.length;

      for (const [type, files] of Object.entries(organizedAssets)) {
        for (const asset of files) {
          try {
            // Load asset using AssetManager
            const { buffer, metadata } = await this.assetManager.loadFromFile(
              asset.path,
              asset.type,
              { validateIntegrity: true, extractMetadata: true }
            );

            // Determine target path
            const targetPath = this.getTargetPath(asset.path, asset.type);
            zip.file(targetPath, buffer);
            totalSize += buffer.length;

            // Store metadata if available
            if (metadata) {
              const metaPath = `${targetPath}.json`;
              zip.file(metaPath, JSON.stringify(metadata, null, 2));
            }
          } catch (error) {
            errors.push(new Error(`Failed to add asset ${asset.path}: ${error}`));
          }
        }
      }

      // Generate ZIP buffer
      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: compressionLevel }
      });

      const metadata: ParseMetadata = {
        fileSize: buffer.length,
        entriesCount: Object.keys(zip.files).length,
        cardPath: 'card.json',
        assetPaths: assets.map(a => a.path),
        totalSize
      };

      return {
        success: errors.length === 0,
        buffer,
        errors: errors.length > 0 ? errors : undefined,
        metadata
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error : new Error(String(error))]
      };
    }
  }

  /**
   * Create a CHARX file from character card and file paths
   */
  async writeFromFiles(
    card: CCV3CharacterCard,
    assetFiles: string[],
    options: WriteOptions = {}
  ): Promise<WriteResult> {
    const assetConfigs: AssetConfig[] = assetFiles.map(file => ({
      path: file,
      type: this.detectAssetType(file)
    }));

    return this.writeCHARX(card, assetConfigs, options);
  }

  /**
   * Create a CHARX file from character card and asset buffers
   */
  async writeFromBuffers(
    card: CCV3CharacterCard,
    assets: { name: string; buffer: Buffer; type: AssetType }[],
    options: WriteOptions = {}
  ): Promise<WriteResult> {
    const errors: Error[] = [];
    const compressionLevel = options.compression ?? CHARXWriter.DEFAULT_COMPRESSION;

    try {
      const zip = new JSZip();

      // Add character card
      const cardJson = JSON.stringify(card, null, 2);
      zip.file('card.json', cardJson);

      let totalSize = cardJson.length;

      // Add asset buffers
      for (const asset of assets) {
        try {
          const targetPath = this.getTargetPath(asset.name, asset.type);
          zip.file(targetPath, asset.buffer);
          totalSize += asset.buffer.length;
        } catch (error) {
          errors.push(new Error(`Failed to add asset ${asset.name}: ${error}`));
        }
      }

      // Generate ZIP buffer
      const buffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: compressionLevel }
      });

      const metadata: ParseMetadata = {
        fileSize: buffer.length,
        entriesCount: Object.keys(zip.files).length,
        cardPath: 'card.json',
        assetPaths: assets.map(a => a.name),
        totalSize
      };

      return {
        success: errors.length === 0,
        buffer,
        errors: errors.length > 0 ? errors : undefined,
        metadata
      };
    } catch (error) {
      return {
        success: false,
        errors: [error instanceof Error ? error : new Error(String(error))]
      };
    }
  }

  /**
   * Write CHARX file to disk
   */
  async writeToFile(
    outputPath: string,
    card: CCV3CharacterCard,
    assets: AssetConfig[] = [],
    options: WriteOptions = {}
  ): Promise<WriteResult> {
    const result = await this.writeCHARX(card, assets, options);

    if (result.success && result.buffer) {
      const fs = await import('fs/promises');
      await fs.writeFile(outputPath, result.buffer);
    }

    return result;
  }

  /**
   * Organize assets by type
   */
  private organizeAssets(assets: AssetConfig[]): AssetOrganization {
    const organized: AssetOrganization = {
      images: [],
      audio: [],
      video: [],
      models: [],
      fonts: [],
      data: [],
      other: []
    };

    for (const asset of assets) {
      const type = asset.type;
      // Map singular type names to plural property names
      const propertyName = this.getPropertyName(type);
      if (propertyName) {
        (organized as any)[propertyName].push(asset);
      } else {
        organized.other.push(asset);
      }
    }

    return organized;
  }

  /**
   * Map asset type to property name
   */
  private getPropertyName(type: AssetType): string | null {
    const mapping: Record<AssetType, string> = {
      image: 'images',
      audio: 'audio',
      video: 'video',
      model: 'models',
      font: 'fonts',
      data: 'data',
      other: 'other'
    };

    return mapping[type] || null;
  }

  /**
   * Get target path for an asset based on its type
   */
  private getTargetPath(assetPath: string, type: AssetType): string {
    const fileName = assetPath.substring(assetPath.lastIndexOf('/') + 1);
    const directory = CHARXWriter.ASSET_DIRECTORIES[type] || 'assets/other';
    return `${directory}/${fileName}`;
  }

  /**
   * Get file size (placeholder for file system operation)
   */
  private getFileSize(filePath: string): number {
    // This is a placeholder - in a real implementation, you'd read from disk
    // For now, return an estimate
    return 1024;
  }

  /**
   * Detect asset type from file extension
   */
  detectAssetType(filePath: string): AssetType {
    const ext = filePath.substring(filePath.lastIndexOf('.')).toLowerCase();

    if (['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg'].includes(ext)) {
      return 'image';
    }
    if (['.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac'].includes(ext)) {
      return 'audio';
    }
    if (['.mp4', '.webm', '.avi', '.mov'].includes(ext)) {
      return 'video';
    }
    if (['.glb', '.gltf', '.obj', '.fbx', '.dae'].includes(ext)) {
      return 'model';
    }
    if (['.ttf', '.otf', '.woff', '.woff2', '.eot'].includes(ext)) {
      return 'font';
    }
    if (['.json', '.yaml', '.yml', '.csv', '.txt'].includes(ext)) {
      return 'data';
    }

    return 'other';
  }

  /**
   * Validate character card before writing
   */
  validateCard(card: CCV3CharacterCard): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check required fields
    if (!card.spec) {
      errors.push('Missing spec field');
    }
    if (card.spec !== 'chara_card_v3') {
      errors.push('spec must be "chara_card_v3"');
    }
    if (!card.data) {
      errors.push('Missing data field');
    } else {
      if (!card.data.name) {
        errors.push('Missing data.name field');
      }
      if (!card.data.system_prompt) {
        errors.push('Missing data.system_prompt field');
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Optimize assets for CHARX packaging
   */
  async optimizeAssets(
    assets: AssetConfig[],
    options: { maxSize?: number; allowedTypes?: AssetType[] } = {}
  ): Promise<AssetConfig[]> {
    const { maxSize, allowedTypes } = options;
    const optimized: AssetConfig[] = [];

    for (const asset of assets) {
      // Filter by type if specified
      if (allowedTypes && !allowedTypes.includes(asset.type)) {
        continue;
      }

      // TODO: Implement size optimization logic for asset compression
      // Current implementation passes through without optimization
      optimized.push(asset);
    }

    return optimized;
  }
}
