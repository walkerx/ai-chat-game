/**
 * CHARX Reader
 *
 * Reads and parses CHARX (Character Card V3 + Assets) ZIP files.
 * Extracts character card data and associated assets.
 *
 * CHARX file structure:
 * - card.json (or character.json) - The CCV3 character card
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
  ParseResult,
  CHARXFile,
  CharacterAsset,
  AssetType,
  ParseError,
  ParseMetadata,
  FileInfo
} from './charx-types';

export class CHARXReader {
  private static readonly CARD_PATHS = ['card.json', 'character.json'];
  private static readonly VALID_ASSET_EXTENSIONS = [
    // Images
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg',
    // Audio
    '.mp3', '.wav', '.ogg', '.m4a', '.flac', '.aac',
    // Video
    '.mp4', '.webm', '.avi', '.mov',
    // 3D Models
    '.glb', '.gltf', '.obj', '.fbx', '.dae',
    // Fonts
    '.ttf', '.otf', '.woff', '.woff2', '.eot',
    // Data
    '.json', '.yaml', '.yml', '.csv', '.txt'
  ];

  /**
   * Parse a CHARX file from a buffer
   */
  async parseBuffer(buffer: Buffer): Promise<ParseResult<CHARXFile>> {
    const errors: ParseError[] = [];
    const metadata: ParseMetadata = {
      fileSize: buffer.length,
      entriesCount: 0,
      assetPaths: [],
      totalSize: 0
    };

    try {
      // Validate ZIP format
      const zipValidation = this.validateStructure(buffer);
      if (!zipValidation.valid) {
        errors.push({
          code: 'INVALID_FORMAT',
          message: 'Not a valid ZIP file'
        });
        return {
          success: false,
          format: 'charx',
          errors,
          metadata
        };
      }

      // Load ZIP file
      const zip = await JSZip.loadAsync(buffer);
      metadata.entriesCount = Object.keys(zip.files).length;

      // Find and parse character card
      const cardResult = await this.extractCard(zip);
      if (!cardResult.success) {
        return {
          success: false,
          format: 'charx',
          errors: cardResult.errors,
          metadata
        };
      }

      // Extract assets
      const assetsResult = await this.extractAssets(zip);
      metadata.assetPaths = assetsResult.assetPaths;
      metadata.totalSize = metadata.fileSize;

      // Build CHARX file structure
      const charxFile: CHARXFile = {
        card: cardResult.data!,
        assets: assetsResult.assets,
        metadata: {
          ...metadata,
          cardPath: cardResult.cardPath
        }
      };

      return {
        success: true,
        data: charxFile,
        format: 'charx',
        metadata: charxFile.metadata
      };
    } catch (error) {
      errors.push({
        code: 'PARSING_FAILED',
        message: error instanceof Error ? error.message : 'Unknown error',
        details: error
      });

      return {
        success: false,
        format: 'charx',
        errors,
        metadata
      };
    }
  }

  /**
   * Extract character card from ZIP
   */
  private async extractCard(zip: JSZip): Promise<ParseResult<CCV3CharacterCard> & { cardPath?: string }> {
    const errors: ParseError[] = [];

    // Try to find card.json or character.json
    let cardPath: string | undefined;
    let cardContent: string | undefined;

    for (const path of CHARXReader.CARD_PATHS) {
      const file = zip.file(path);
      if (file) {
        cardPath = path;
        cardContent = await file.async('string');
        break;
      }
    }

    if (!cardContent) {
      errors.push({
        code: 'MISSING_CARD',
        message: 'Character card (card.json or character.json) not found in archive',
        field: 'card'
      });

      return {
        success: false,
        errors
      };
    }

    // Parse JSON
    try {
      const cardData = JSON.parse(cardContent);

      // Validate CCV3 format
      if (cardData.spec !== 'chara_card_v3') {
        errors.push({
          code: 'INVALID_FORMAT',
          message: 'Not a valid Character Card V3 file',
          field: 'spec',
          details: { spec: cardData.spec }
        });
      }

      if (errors.length > 0) {
        return {
          success: false,
          errors
        };
      }

      return {
        success: true,
        data: cardData as CCV3CharacterCard,
        cardPath
      };
    } catch (error) {
      errors.push({
        code: 'INVALID_JSON',
        message: 'Failed to parse character card JSON',
        field: 'card',
        details: error instanceof Error ? error.message : String(error)
      });

      return {
        success: false,
        errors
      };
    }
  }

  /**
   * Extract all assets from ZIP
   */
  private async extractAssets(zip: JSZip): Promise<{ assets: Map<string, Buffer>, assetPaths: string[] }> {
    const assets = new Map<string, Buffer>();
    const assetPaths: string[] = [];

    for (const [path, file] of Object.entries(zip.files)) {
      // Skip directories and the card file
      if (file.dir || CHARXReader.CARD_PATHS.includes(path)) {
        continue;
      }

      // Check if it's a valid asset
      if (this.isValidAsset(path)) {
        try {
          const buffer = await file.async('arraybuffer');
          assets.set(path, Buffer.from(buffer));
          assetPaths.push(path);
        } catch (error) {
          // Skip invalid assets but continue processing
          // Console removed: console.warn(`Failed to extract asset ${path}:`, error);
        }
      }
    }

    return { assets, assetPaths };
  }

  /**
   * Extract a specific asset by URI
   */
  async extractAsset(file: CHARXFile, uri: string): Promise<Buffer | null> {
    // Parse URI (e.g., "embedded://images/avatar.png")
    if (!uri.startsWith('embedded://')) {
      return null;
    }

    const assetPath = uri.substring('embedded://'.length);

    // Try exact match
    if (file.assets.has(assetPath)) {
      return file.assets.get(assetPath)!;
    }

    // Try with assets/ prefix
    const prefixedPath = `assets/${assetPath}`;
    if (file.assets.has(prefixedPath)) {
      return file.assets.get(prefixedPath)!;
    }

    return null;
  }

  /**
   * List all available assets
   */
  async listAssets(file: CHARXFile): Promise<string[]> {
    const assets: string[] = [];

    for (const path of file.assets.keys()) {
      // Convert to URI format
      if (path.startsWith('assets/')) {
        assets.push(`embedded://${path.substring('assets/'.length)}`);
      } else {
        assets.push(`embedded://${path}`);
      }
    }

    return assets.sort();
  }

  /**
   * Get file information
   */
  getFileInfo(file: CHARXFile): FileInfo {
    return {
      name: 'character.charx',
      size: file.metadata.totalSize,
      lastModified: new Date(),
      isDirectory: false
    };
  }

  /**
   * Validate ZIP file structure
   */
  validateStructure(buffer: Buffer): { valid: boolean; errors?: ParseError[] } {
    const errors: ParseError[] = [];

    // Check ZIP signature
    const isZip = buffer.length >= 4 &&
      buffer[0] === 0x50 && // P
      buffer[1] === 0x4b && // K
      buffer[2] === 0x03 && // 3
      buffer[3] === 0x04;  // 4

    if (!isZip) {
      errors.push({
        code: 'INVALID_FORMAT',
        message: 'Invalid ZIP file signature',
        field: 'file'
      });
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined
    };
  }

  /**
   * Check if a file path is a valid asset
   */
  private isValidAsset(path: string): boolean {
    // Must not be a directory
    if (path.endsWith('/')) {
      return false;
    }

    // Must have a valid extension
    const extension = path.substring(path.lastIndexOf('.')).toLowerCase();
    return CHARXReader.VALID_ASSET_EXTENSIONS.includes(extension);
  }

  /**
   * Detect asset type from file extension
   */
  detectAssetType(path: string): AssetType {
    const ext = path.substring(path.lastIndexOf('.')).toLowerCase();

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
   * Get supported formats
   */
  getSupportedFormats(): string[] {
    return ['charx', 'zip'];
  }

  /**
   * Detect format from filename
   */
  detectFormat(filename: string): string | null {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.charx') || lower.endsWith('.zip')) {
      return 'charx';
    }
    return null;
  }

  /**
   * Parse from file path (convenience method)
   */
  async parseFile(filePath: string): Promise<ParseResult<CHARXFile>> {
    const fs = await import('fs/promises');
    const buffer = await fs.readFile(filePath);
    return this.parseBuffer(buffer);
  }
}
