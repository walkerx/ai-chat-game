/**
 * Parser Factory Implementation
 *
 * Creates parser instances and provides universal parsing capabilities
 */

import type { Parser, FileFormat, ParserFactory, UniversalParser, ParseResult, CharacterCardV3 } from '../types'
import { JSONParser } from './json'
import { CHARXParser } from './index'
import { PNGParser } from './index'
import { UnsupportedFormatError } from '../types/errors'

/**
 * Factory for creating parser instances
 */
export class ParserFactoryImpl implements ParserFactory {
  private jsonParser: JSONParser | null = null
  private charxParser: CHARXParser | null = null
  private pngParser: PNGParser | null = null

  /**
   * Create parser for specific format
   */
  createParser(format: FileFormat): Parser {
    switch (format) {
      case 'json':
        if (!this.jsonParser) {
          this.jsonParser = new JSONParser()
        }
        return this.jsonParser

      case 'charx':
        if (!this.charxParser) {
          this.charxParser = new CHARXParser()
        }
        return this.charxParser

      case 'png':
        if (!this.pngParser) {
          this.pngParser = new PNGParser()
        }
        return this.pngParser

      default:
        throw new UnsupportedFormatError(
          `Unsupported file format: ${format}`,
          format
        )
    }
  }

  /**
   * Create auto-detecting universal parser
   */
  createUniversalParser(): UniversalParser {
    return new UniversalParserImpl(this)
  }

  /**
   * Get parser for file based on extension
   */
  getParserForFile(filename: string): Parser | null {
    const lower = filename.toLowerCase()

    if (lower.endsWith('.json') || lower.endsWith('.char')) {
      return this.createParser('json')
    }

    if (lower.endsWith('.charx') || lower.endsWith('.zip')) {
      return this.createParser('charx')
    }

    if (lower.endsWith('.png')) {
      return this.createParser('png')
    }

    return null
  }
}

/**
 * Universal parser with auto-detection
 */
class UniversalParserImpl implements UniversalParser {
  private factory: ParserFactoryImpl

  constructor(factory: ParserFactoryImpl) {
    this.factory = factory
  }

  /**
   * Parse file with automatic format detection
   */
  async parse(input: string | Buffer | object, filename?: string): Promise<ParseResult<CharacterCardV3>> {
    // Try to detect format from filename first
    if (filename) {
      const format = this.detectFormatInternal(input, filename)
      if (format) {
        const parser = this.factory.createParser(format)
        return parser.parse(input) as Promise<ParseResult<CharacterCardV3>>
      }
    }

    // Try to detect format from input content
    const format = this.detectFormatInternal(input)
    if (format) {
      const parser = this.factory.createParser(format)
      return parser.parse(input) as Promise<ParseResult<CharacterCardV3>>
    }

    // Unable to detect format
    return {
      success: false,
      format: 'json' as FileFormat,
      errors: [
        {
          code: 'INVALID_FORMAT',
          message: 'Unable to detect file format',
          field: 'format'
        }
      ]
    }
  }

  /**
   * Detect file format from input and/or filename
   */
  detectFormat(input: string | Buffer | object, filename?: string): FileFormat {
    const detected = this.detectFormatInternal(input, filename)
    if (!detected) {
      throw new UnsupportedFormatError('Unable to detect file format', {
        input: typeof input,
        filename
      })
    }
    return detected
  }

  /**
   * Detect file format from input and/or filename (internal implementation)
   */
  private detectFormatInternal(input: string | Buffer | object, filename?: string): FileFormat | null {
    // Try filename first
    if (filename) {
      const parser = this.factory.getParserForFile(filename)
      if (parser) {
        const detected = parser.detectFormat(filename)
        if (detected) {
          return detected
        }
      }
    }

    // Try to detect from content
    if (typeof input === 'string') {
      // Try to detect JSON
      if (input.trim().startsWith('{') || input.trim().startsWith('[')) {
        try {
          const parsed = JSON.parse(input)
          if (parsed && typeof parsed === 'object' && 'spec' in parsed && parsed.spec === 'chara_card_v3') {
            return 'json'
          }
        } catch (e) {
          // Not valid JSON
        }
      }
    } else if (Buffer.isBuffer(input)) {
      // Try to detect PNG (check for PNG signature)
      if (input.length >= 8) {
        const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
        if (input.slice(0, 8).equals(pngSignature)) {
          return 'png'
        }
      }

      // Try to detect ZIP (for CHARX)
      if (input.length >= 4) {
        const zipSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04])
        if (input.slice(0, 4).equals(zipSignature)) {
          return 'charx'
        }
      }

      // Try to detect JSON
      try {
        const str = input.toString('utf-8')
        const parsed = JSON.parse(str)
        if (parsed && typeof parsed === 'object' && 'spec' in parsed && parsed.spec === 'chara_card_v3') {
          return 'json'
        }
      } catch (e) {
        // Not valid JSON
      }
    } else if (typeof input === 'object' && input !== null) {
      // Check if it's already a parsed object
      if ('spec' in input && input.spec === 'chara_card_v3') {
        return 'json'
      }
    }

    return null
  }
}

/**
 * Default singleton factory instance
 */
let defaultFactory: ParserFactoryImpl | null = null

export function getParserFactory(): ParserFactoryImpl {
  if (!defaultFactory) {
    defaultFactory = new ParserFactoryImpl()
  }
  return defaultFactory
}
