/**
 * PNG Parser Implementation
 *
 * Parses CCV3 character cards from PNG format
 * Character card data is stored in tEXt chunk named 'ccv3'
 * Base64-encoded JSON in the text field
 */

import { extractChunks } from 'png-chunks-extract'
import type {
  PNGParser as IPNGParser,
  PNGChunk,
  PNGTextChunk,
  ParseResult,
  ParseError,
  ParseWarning,
  CharacterCardV3,
  ValidationResult
} from '../types'
import { CharacterCardLoadError, ParseError as ParseErrorClass } from '../types/errors'
import { CCV3Validator } from '../validation/validator'
import pino from 'pino'

const logger = pino({ name: 'ccv3-png-parser' })

/**
 * PNG Parser for CCV3 character cards
 *
 * PNG files can contain CCV3 data in tEXt chunks:
 * - 'ccv3' chunk: base64-encoded JSON of the character card
 * - 'chara-ext-asset_{path}' chunks: embedded assets
 */
export class PNGParser implements IPNGParser {
  private validator: CCV3Validator

  constructor(validator?: CCV3Validator) {
    this.validator = validator || new CCV3Validator()
  }

  /**
   * Parse PNG buffer into CharacterCardV3
   */
  async parsePNG(buffer: Buffer): Promise<ParseResult<CharacterCardV3>> {
    const startTime = Date.now()
    const errors: ParseError[] = []
    const warnings: ParseWarning[] = []

    logger.debug({ size: buffer.length }, 'Starting PNG parse')

    try {
      // Extract chunks first to validate PNG format
      const chunks = await this.extractChunks(buffer)

      // If no chunks returned, it's not a valid PNG
      if (chunks.length === 0) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'Invalid PNG file format',
              field: 'png'
            }
          ],
          metadata: {
            parsingTime: Date.now() - startTime
          }
        }
      }

      // Check if PNG has CCV3 data
      const hasCCV3 = await this.hasCCV3Data(buffer)
      if (!hasCCV3) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'PARSING_FAILED',
              message: 'PNG does not contain CCV3 data in tEXt chunk',
              field: 'png'
            }
          ],
          metadata: {
            parsingTime: Date.now() - startTime
          }
        }
      }

      // Find ccv3 chunk
      const ccv3Chunk = chunks.find(chunk => chunk.name === 'tEXt' && this.isCCV3Chunk(chunk))
      if (!ccv3Chunk) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'MISSING_FIELD',
              message: 'ccv3 tEXt chunk not found',
              field: 'tEXt.ccv3'
            }
          ]
        }
      }

      // Parse tEXt chunk
      const chunkInfo = this.parseTextChunk(ccv3Chunk)
      if (!chunkInfo) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'Failed to parse tEXt chunk',
              field: 'tEXt.ccv3'
            }
          ]
        }
      }

      // Check if this is the ccv3 chunk
      if (chunkInfo.keyword !== 'ccv3') {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'INVALID_FIELD',
              message: `Expected 'ccv3' keyword, found '${chunkInfo.keyword}'`,
              field: 'tEXt.keyword',
              value: chunkInfo.keyword
            }
          ]
        }
      }

      // Decode base64 JSON
      let jsonString: string
      try {
        jsonString = Buffer.from(chunkInfo.text, 'base64').toString('utf-8')
      } catch (err) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'Failed to decode base64 JSON from tEXt chunk',
              field: 'tEXt.text'
            }
          ]
        }
      }

      // Parse JSON
      let cardData: unknown
      try {
        cardData = JSON.parse(jsonString)
      } catch (err) {
        return {
          success: false,
          format: 'png',
          errors: [
            {
              code: 'INVALID_FORMAT',
              message: 'Invalid JSON in ccv3 tEXt chunk',
              field: 'tEXt.text'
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
          format: 'png',
          errors: parseErrors
        }
      }

      logger.debug(
        { cardName: validationResult.data?.data.name, parsingTime: Date.now() - startTime },
        'PNG parse complete'
      )

      return {
        success: true,
        format: 'png',
        data: validationResult.data as CharacterCardV3,
        warnings,
        metadata: {
          fileSize: buffer.length,
          parsingTime: Date.now() - startTime
        }
      }
    } catch (error) {
      const err = error as Error
      logger.error({ error: err.message }, 'PNG parse failed')

      return {
        success: false,
        format: 'png',
        errors: [
          {
            code: 'PARSING_FAILED',
            message: err.message || 'Failed to parse PNG file',
            field: 'png'
          }
        ],
        metadata: {
          parsingTime: Date.now() - startTime
        }
      }
    }
  }

  /**
   * Extract all PNG chunks
   */
  async extractChunks(buffer: Buffer): Promise<PNGTextChunk[]> {
    try {
      const chunks = extractChunks(buffer)
      return chunks.map(chunk => {
        if (chunk.name === 'tEXt') {
          const textInfo = this.parseTextChunk({ name: chunk.name, data: chunk.data })
          if (textInfo) {
            return {
              name: chunk.name,
              data: chunk.data,
              keyword: textInfo.keyword,
              text: textInfo.text,
              compression: 0
            }
          }
        }
        // Return a default text chunk for non-tEXt chunks
        return {
          name: chunk.name,
          data: chunk.data,
          keyword: chunk.name,
          text: '',
          compression: 0
        }
      })
    } catch (err) {
      logger.error({ error: err }, 'Failed to extract PNG chunks')
      // Return empty array instead of throwing to match test expectations
      return []
    }
  }

  /**
   * Check if a chunk is a CCV3-related chunk
   */
  isCCV3Chunk(chunk: PNGChunk): boolean {
    if (chunk.name !== 'tEXt') {
      return false
    }

    try {
      const chunkInfo = this.parseTextChunk(chunk)
      if (!chunkInfo) {
        return false
      }

      // Check for ccv3 or chara-ext-asset prefix
      return (
        chunkInfo.keyword === 'ccv3' ||
        chunkInfo.keyword.startsWith('chara-ext-asset_')
      )
    } catch {
      return false
    }
  }

  /**
   * Parse a tEXt chunk
   */
  parseTextChunk(chunk: PNGChunk): { keyword: string; text: string } | null {
    try {
      // tEXt chunk format: keyword (null-terminated) + text (latin-1)
      const data = chunk.data

      // Find null terminator
      let nullIndex = -1
      for (let i = 0; i < data.length; i++) {
        if (data[i] === 0) {
          nullIndex = i
          break
        }
      }

      if (nullIndex === -1) {
        throw new Error('No null terminator found in tEXt chunk')
      }

      // Extract keyword and text
      const keyword = data.slice(0, nullIndex).toString('latin1')
      const text = data.slice(nullIndex + 1).toString('latin1')

      return { keyword, text }
    } catch (err) {
      logger.error({ error: err }, 'Failed to parse tEXt chunk')
      return null
    }
  }

  /**
   * Extract CCV3 data from chunk
   */
  extractCCV3FromChunk(chunk: PNGTextChunk): CharacterCardV3 | null {
    if (chunk.keyword !== 'ccv3') {
      return null
    }

    try {
      const jsonString = Buffer.from(chunk.text, 'base64').toString('utf-8')
      return JSON.parse(jsonString) as CharacterCardV3
    } catch (err) {
      logger.error({ error: err }, 'Failed to extract CCV3 from chunk')
      return null
    }
  }

  /**
   * Check if PNG buffer contains CCV3 data
   */
  async hasCCV3Data(buffer: Buffer): Promise<boolean> {
    try {
      const chunks = await this.extractChunks(buffer)
      return chunks.some(chunk => this.isCCV3Chunk(chunk))
    } catch (err) {
      logger.error({ error: err }, 'Failed to check for CCV3 data')
      return false
    }
  }

  /**
   * Extract assets from PNG tEXt chunks
   */
  async extractAssets(buffer: Buffer): Promise<Map<string, Buffer>> {
    const assets = new Map<string, Buffer>()

    try {
      const chunks = await this.extractChunks(buffer)

      // Find asset chunks
      for (const chunk of chunks) {
        if (chunk.name === 'tEXt') {
          const chunkInfo = this.parseTextChunk(chunk)
          if (chunkInfo && chunkInfo.keyword.startsWith('chara-ext-asset_')) {
            // Extract path from keyword
            const path = chunkInfo.keyword.replace('chara-ext-asset_', '')

            try {
              // Decode base64 data
              const data = Buffer.from(chunkInfo.text, 'base64')
              assets.set(`embedded://${path}`, data)
            } catch (err) {
              logger.warn({ path, error: err }, 'Failed to decode asset from chunk')
            }
          }
        }
      }

      logger.debug({ assetCount: assets.size }, 'Extracted assets from PNG')
      return assets
    } catch (err) {
      logger.error({ error: err }, 'Failed to extract assets from PNG')
      return assets
    }
  }

  /**
   * Parse input (from Parser interface)
   */
  async parse(input: string | Buffer | object): Promise<ParseResult<CharacterCardV3>> {
    if (Buffer.isBuffer(input)) {
      return this.parsePNG(input)
    } else {
      return {
        success: false,
        format: 'png',
        errors: [
          {
            code: 'INVALID_FORMAT',
            message: 'PNG parser requires Buffer input',
            field: 'input'
          }
        ]
      }
    }
  }

  /**
   * Validate data (from Parser interface)
   */
  async validate(data: unknown): Promise<ValidationResult<CharacterCardV3>> {
    try {
      if (Buffer.isBuffer(data)) {
        const result = await this.parsePNG(data)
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
            message: 'Expected Buffer for PNG validation',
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
  getSupportedFormats(): Array<'png'> {
    return ['png']
  }

  /**
   * Detect format from filename (from Parser interface)
   */
  detectFormat(filename: string): 'png' | null {
    const lower = filename.toLowerCase()
    if (lower.endsWith('.png') || lower.endsWith('.apng')) {
      return 'png'
    }
    return null
  }
}
