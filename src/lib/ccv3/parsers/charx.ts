/**
 * CHARX Parser Implementation
 *
 * Parses CCV3 character cards from CHARX format (ZIP archives)
 * Supports embedded assets via embedded:// URI scheme
 */

import JSZip from 'jszip'
import type {
  CHARXParser as ICHARXParser,
  ParseResult,
  ParseError,
  ParseWarning,
  CHARXFile,
  CharacterCardV3,
  ValidationResult
} from '../types'
import { CharacterCardLoadError, ParseError as ParseErrorClass } from '../types/errors'
import { CCV3Validator } from '../validation/validator'
import pino from 'pino'

const logger = pino({ name: 'ccv3-charx-parser' })

/**
 * CHARX Parser for CCV3 character cards
 *
 * CHARX is a ZIP format containing:
 * - card.json: The character card data
 * - assets/: Embedded assets
 */
export class CHARXParser implements ICHARXParser {
  private validator: CCV3Validator

  constructor(validator?: CCV3Validator) {
    this.validator = validator || new CCV3Validator()
  }

  /**
   * Parse CHARX (ZIP) buffer into CHARXFile structure
   */
  async parseCHARX(buffer: Buffer): Promise<ParseResult<CHARXFile>> {
    const startTime = Date.now()
    const errors: ParseError[] = []
    const warnings: ParseWarning[] = []

    logger.debug({ size: buffer.length }, 'Starting CHARX parse')

    try {
      // Load ZIP file
      const zip = await JSZip.loadAsync(buffer)

      // Validate ZIP structure
      const structureValidation = await this.validateStructure(buffer)
      if (!structureValidation.valid) {
        // Convert ValidationError to ParseError
        const errors: ParseError[] = (structureValidation.errors || []).map(err => ({
          code: err.keyword || 'VALIDATION_ERROR',
          message: err.message,
          field: err.instancePath
        }))
        return {
          success: false,
          format: 'charx',
          errors: errors.length > 0 ? errors : [
            {
              code: 'INVALID_FORMAT',
              message: 'Invalid CHARX file structure'
            }
          ]
        }
      }

      // Extract card.json
      const cardFile = zip.file('card.json')
      if (!cardFile) {
        return {
          success: false,
          format: 'charx',
          errors: [
            {
              code: 'MISSING_FIELD',
              message: 'card.json not found in CHARX file',
              field: 'card.json'
            }
          ]
        }
      }

      // Parse card.json
      const cardJsonString = await cardFile.async('string')
      let cardData: unknown
      try {
        cardData = JSON.parse(cardJsonString)
      } catch (err) {
        return {
          success: false,
          format: 'charx',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'card.json is not valid JSON',
              field: 'card.json'
            }
          ]
        }
      }

      // Validate using AJV validator
      const validationResult = await this.validator.validateCharacterCard(cardData)

      if (!validationResult.valid) {
        const parseErrors: ParseError[] =
          validationResult.errors?.map((err) => ({
            code: 'VALIDATION_FAILED',
            message: err.message,
            field: err.instancePath
          })) || []

        return {
          success: false,
          format: 'charx',
          errors: parseErrors
        }
      }

      // Extract assets
      const assets = new Map<string, Buffer>()
      const assetPaths: string[] = []

      zip.forEach((relativePath, file) => {
        if (!file.dir && relativePath.startsWith('assets/')) {
          const uri = `embedded://${relativePath}`
          assetPaths.push(uri)

          // Load asset asynchronously
          file.async('nodebuffer').then((buffer) => {
            assets.set(uri, buffer)
          })
        }
      })

      // Wait for all assets to load
      const assetFiles = Array.from(Object.values(zip.files))
        .filter((f: any) => !f.dir && f.name.startsWith('assets/'))

      await Promise.all(
        assetFiles.map((f: any) =>
          (f as any).async('nodebuffer').then((buf: Buffer) => assets.set(`embedded://${f.name}`, buf))
        )
      )

      // Build result
      const result: CHARXFile = {
        card: validationResult.data as CharacterCardV3,
        assets,
        metadata: {
          cardPath: 'card.json',
          assetPaths,
          totalSize: buffer.length,
          entriesCount: assetFiles.length
        }
      }

      logger.debug(
        { cardName: result.card.data.name, assetCount: assets.size, parsingTime: Date.now() - startTime },
        'CHARX parse complete'
      )

      return {
        success: true,
        format: 'charx',
        data: result,
        warnings,
        metadata: {
          fileSize: buffer.length,
          parsingTime: Date.now() - startTime
        }
      }
    } catch (error) {
      const err = error as Error
      logger.error({ error: err.message }, 'CHARX parse failed')

      // Check if it's a ZIP format error
      const isZipError = err.message?.includes('zip') ||
                        err.message?.includes('ZIP') ||
                        err.message?.includes('central directory')

      return {
        success: false,
        format: 'charx',
        errors: [
          {
            code: isZipError ? 'INVALID_FORMAT' : 'PARSING_FAILED',
            message: err.message || 'Failed to parse CHARX file',
            field: 'charx'
          }
        ],
        metadata: {
          parsingTime: Date.now() - startTime
        }
      }
    }
  }

  /**
   * Extract a specific asset from CHARX file
   */
  async extractAsset(file: CHARXFile, uri: string): Promise<Buffer | null> {
    // Check if URI uses embedded:// scheme
    if (!uri.startsWith('embedded://')) {
      logger.warn({ uri }, 'URI does not use embedded:// scheme')
      return null
    }

    // Remove embedded:// prefix to get path
    const path = uri.replace('embedded://', '')

    // Get from assets map
    const asset = file.assets.get(uri)
    if (asset) {
      logger.debug({ uri, size: asset.length }, 'Asset extracted')
      return asset
    }

    logger.warn({ uri }, 'Asset not found in CHARX file')
    return null
  }

  /**
   * List all available assets in CHARX file
   */
  async listAssets(file: CHARXFile): Promise<string[]> {
    return Array.from(file.assets.keys())
  }

  /**
   * Validate CHARX file structure
   */
  async validateStructure(buffer: Buffer): Promise<ValidationResult<CHARXFile>> {
    const errors: ParseError[] = []

    try {
      const zip = await JSZip.loadAsync(buffer)

      // Check for required card.json
      if (!zip.file('card.json')) {
        return {
          valid: false,
          data: undefined,
          errors: [
            {
              instancePath: '',
              schemaPath: '',
              keyword: 'required',
              message: 'card.json is required in CHARX file',
              params: {}
            }
          ]
        }
      }

      return { valid: true, data: undefined }
    } catch (err) {
      return {
        valid: false,
        data: undefined,
        errors: [
          {
            instancePath: '',
            schemaPath: '',
            keyword: 'format',
            message: 'Invalid ZIP file format',
            params: {}
          }
        ]
      }
    }
  }

  /**
   * Get file information from CHARX file
   */
  getFileInfo(file: CHARXFile) {
    return {
      name: file.card.data.name || 'unknown',
      size: file.metadata.totalSize,
      lastModified: new Date(),
      isDirectory: false
    }
  }

  /**
   * Parse input (from Parser interface)
   */
  async parse(input: string | Buffer | object): Promise<ParseResult<CHARXFile>> {
    if (Buffer.isBuffer(input)) {
      return this.parseCHARX(input)
    } else {
      return {
        success: false,
        format: 'charx',
        errors: [
          {
            code: 'INVALID_FORMAT',
            message: 'CHARX parser requires Buffer input',
            field: 'input'
          }
        ]
      }
    }
  }

  /**
   * Validate data (from Parser interface)
   */
  async validate(data: unknown): Promise<ValidationResult<CHARXFile>> {
    // For CHARX, we need to parse first, then validate the card
    try {
      if (Buffer.isBuffer(data)) {
        const result = await this.parseCHARX(data)
        if (result.success && result.data) {
          return {
            valid: true,
            data: result.data
          }
        }
      }

      return {
        valid: false,
        data: undefined,
        errors: [
          {
            instancePath: '',
            schemaPath: '',
            keyword: 'type',
            message: 'Expected Buffer for CHARX validation',
            params: {}
          }
        ]
      }
    } catch (error) {
      return {
        valid: false,
        data: undefined,
        errors: [
          {
            instancePath: '',
            schemaPath: '',
            keyword: 'validation',
            message: error instanceof Error ? error.message : 'Validation failed',
            params: {}
          }
        ]
      }
    }
  }

  /**
   * Get supported formats (from Parser interface)
   */
  getSupportedFormats(): Array<'charx'> {
    return ['charx']
  }

  /**
   * Detect format from filename (from Parser interface)
   */
  detectFormat(filename: string): 'charx' | null {
    const lower = filename.toLowerCase()
    if (lower.endsWith('.charx') || lower.endsWith('.zip')) {
      return 'charx'
    }
    return null
  }
}
