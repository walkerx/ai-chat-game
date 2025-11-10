/**
 * CHARX File Format - Type Definitions
 *
 * CHARX is a ZIP-based format for packaging Character Card V3 data
 * along with associated assets (images, audio, 3D models, fonts, etc.)
 */

import type { CCV3CharacterCard } from '../ccv3-types';

// =============================================================================
// Core CHARX Types
// =============================================================================

/**
 * Result of parsing a CHARX file
 */
export interface ParseResult<T = any> {
  success: boolean;
  data?: T;
  format?: string;
  errors?: ParseError[];
  metadata?: ParseMetadata;
}

/**
 * Detailed error information
 */
export interface ParseError {
  code: string;
  message: string;
  field?: string;
  line?: number;
  column?: number;
  details?: any;
}

/**
 * Metadata about the parsed file
 */
export interface ParseMetadata {
  fileSize: number;
  entriesCount: number;
  cardPath?: string;
  assetPaths: string[];
  totalSize: number;
  [key: string]: any;
}

/**
 * Character asset with metadata
 */
export interface CharacterAsset {
  name: string;
  uri: string;
  type: AssetType;
  size: number;
  data: Buffer;
  metadata?: AssetMetadata;
}

/**
 * Type of asset
 */
export type AssetType =
  | 'image'
  | 'audio'
  | 'video'
  | 'model'
  | 'font'
  | 'data'
  | 'other';

/**
 * Asset metadata
 */
export interface AssetMetadata {
  mimeType?: string;
  width?: number;
  height?: number;
  duration?: number;
  format?: string;
  encoding?: string;
  customFields?: Record<string, any>;
}

/**
 * File information
 */
export interface FileInfo {
  name: string;
  size: number;
  lastModified: Date;
  isDirectory: boolean;
}

/**
 * CHARX file structure after parsing
 */
export interface CHARXFile {
  card: CCV3CharacterCard;
  assets: Map<string, Buffer>;
  metadata: ParseMetadata;
}

/**
 * Options for writing a CHARX file
 */
export interface WriteOptions {
  compression?: number;
  includeAssets?: boolean;
  assetTypes?: AssetType[];
  customMetadata?: Record<string, any>;
}

/**
 * Asset inclusion configuration
 */
export interface AssetConfig {
  path: string;
  type: AssetType;
  metadata?: AssetMetadata;
}
