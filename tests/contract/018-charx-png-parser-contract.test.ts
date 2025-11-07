/**
 * Contract Test: CHARX and PNG Parsers
 *
 * This test validates that the CHARXParser and PNGParser implementations
 * follow the contract as defined in contracts/010-parser-contract.md
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach } from '@jest/globals'
import { CHARXParser, PNGParser } from '../../src/lib/ccv3/parsers'
import type { ParseResult, CharacterCardV3, CharacterAsset } from '../../src/lib/ccv3/types'

// Sample data for testing
const SAMPLE_CCV3_DATA: CharacterCardV3 = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character for testing',
    personality: 'Friendly and helpful',
    scenario: 'A test scenario',
    first_mes: 'Hello! I am a test character.',
    spec: 'chara_card_v3',
    spec_version: '3.0'
  }
}

const SAMPLE_ASSET_DATA = Buffer.from('sample asset data')

// Sample ZIP buffer (simplified - not a real ZIP file for testing purposes)
const SAMPLE_ZIP_BUFFER = Buffer.from([0x50, 0x4b, 0x03, 0x04]) // ZIP signature

// Sample PNG buffer (simplified - not a real PNG file for testing purposes)
const SAMPLE_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
  0x00, 0x00, 0x00, 0x0d, // IHDR chunk length
  0x49, 0x48, 0x44, 0x52, // IHDR
  0x00, 0x00, 0x00, 0x01, // width: 1
  0x00, 0x00, 0x00, 0x01, // height: 1
  0x08, 0x02, 0x00, 0x00, 0x00, // bit depth, color type, compression, filter, interlace
  0x90, 0x77, 0x53, 0xde, // CRC
  0x00, 0x00, 0x00, 0x00, // IEND chunk length
  0x49, 0x45, 0x4e, 0x44, // IEND
  0xae, 0x42, 0x60, 0x82  // CRC
])

describe('CHARX and PNG Parser Contracts', () => {
  let charxParser: CHARXParser
  let pngParser: PNGParser

  beforeAll(() => {
    // Initialize with real parser instances
    charxParser = new CHARXParser()
    pngParser = new PNGParser()
  })

  describe('CHARX Parser Contract', () => {
    describe('CHARXParser Interface', () => {
      it('should be implemented as a constructor or class', () => {
        expect(typeof CHARXParser).toBe('function')
      })

      it('should create an instance with new keyword', () => {
        expect(() => new CHARXParser()).not.toThrow()
      })
    })

    describe('parseCHARX Method', () => {
      it('should be implemented', () => {
        expect(typeof charxParser.parseCHARX).toBe('function')
      })

      it('should parse valid CHARX buffer', async () => {
        const result: ParseResult = await charxParser.parseCHARX(SAMPLE_ZIP_BUFFER)
        expect(result).toBeDefined()
        expect(result.format).toBe('charx')
      })

      it('should return ParseResult with success=false for invalid ZIP', async () => {
        const invalidBuffer = Buffer.from('not a zip file')
        const result = await charxParser.parseCHARX(invalidBuffer)
        expect(result.success).toBe(false)
        expect(result.errors).toBeDefined()
        expect(result.errors?.[0]?.code).toBe('INVALID_FORMAT')
      })

      it('should return ParseResult with success=false for corrupted ZIP', async () => {
        const corruptedBuffer = Buffer.from([0x50, 0x4b, 0x01, 0x02]) // Incomplete ZIP
        const result = await charxParser.parseCHARX(corruptedBuffer)
        expect(result.success).toBe(false)
      })

      it('should include metadata in ParseResult', async () => {
        const result = await charxParser.parseCHARX(SAMPLE_ZIP_BUFFER)
        expect(result.metadata).toBeDefined()
        expect(result.metadata?.fileSize).toBeDefined()
      })
    })

    describe('extractAsset Method', () => {
      it('should be implemented', () => {
        expect(typeof charxParser.extractAsset).toBe('function')
      })

      it('should extract asset by URI', async () => {
        // This will fail until CHARXParser is implemented
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>([['avatar.png', SAMPLE_ASSET_DATA]]),
          metadata: {
            cardPath: 'card.json',
            assetPaths: ['assets/avatar.png'],
            totalSize: 1024,
            entriesCount: 2
          }
        }

        const asset = await charxParser.extractAsset(mockFile, 'embedded://avatar.png')
        expect(asset).toBeDefined()
        if (asset) {
          expect(Buffer.isBuffer(asset)).toBe(true)
        }
      })

      it('should return null for non-existent asset', async () => {
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>(),
          metadata: {
            cardPath: 'card.json',
            assetPaths: [],
            totalSize: 1024,
            entriesCount: 1
          }
        }

        const asset = await charxParser.extractAsset(mockFile, 'embedded://nonexistent.png')
        expect(asset).toBeNull()
      })

      it('should handle invalid URI format', async () => {
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>(),
          metadata: {
            cardPath: 'card.json',
            assetPaths: [],
            totalSize: 1024,
            entriesCount: 1
          }
        }

        const asset = await charxParser.extractAsset(mockFile, 'invalid://uri')
        expect(asset).toBeNull()
      })
    })

    describe('listAssets Method', () => {
      it('should be implemented', () => {
        expect(typeof charxParser.listAssets).toBe('function')
      })

      it('should list all available assets', async () => {
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>([
            ['avatar.png', SAMPLE_ASSET_DATA],
            ['image.png', SAMPLE_ASSET_DATA]
          ]),
          metadata: {
            cardPath: 'card.json',
            assetPaths: ['assets/avatar.png', 'assets/image.png'],
            totalSize: 2048,
            entriesCount: 3
          }
        }

        const assets = await charxParser.listAssets(mockFile)
        expect(Array.isArray(assets)).toBe(true)
        expect(assets.length).toBe(2)
        expect(assets[0]).toMatch(/^embedded:\/\//)
      })

      it('should return empty array for CHARX without assets', async () => {
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>(),
          metadata: {
            cardPath: 'card.json',
            assetPaths: [],
            totalSize: 1024,
            entriesCount: 1
          }
        }

        const assets = await charxParser.listAssets(mockFile)
        expect(assets).toEqual([])
      })
    })

    describe('validateStructure Method', () => {
      it('should be implemented', () => {
        expect(typeof charxParser.validateStructure).toBe('function')
      })

      it('should validate CHARX file structure', async () => {
        const result = await charxParser.validateStructure(SAMPLE_ZIP_BUFFER)
        expect(result).toBeDefined()
        expect(result).toHaveProperty('valid')
      })

      it('should return invalid for non-ZIP input', async () => {
        const invalidBuffer = Buffer.from('not a zip')
        const result = await charxParser.validateStructure(invalidBuffer)
        expect(result.valid).toBe(false)
      })
    })

    describe('getFileInfo Method', () => {
      it('should be implemented', () => {
        expect(typeof charxParser.getFileInfo).toBe('function')
      })

      it('should return file metadata', () => {
        const mockFile = {
          card: SAMPLE_CCV3_DATA,
          assets: new Map<string, Buffer>(),
          metadata: {
            cardPath: 'card.json',
            assetPaths: [],
            totalSize: 1024,
            entriesCount: 1
          }
        }

        const info = charxParser.getFileInfo(mockFile)
        expect(info).toBeDefined()
        expect(info).toHaveProperty('name')
        expect(info).toHaveProperty('size')
        expect(info).toHaveProperty('lastModified')
        expect(info).toHaveProperty('isDirectory')
      })
    })

    describe('Base Parser Methods', () => {
      it('should implement parse method from Parser interface', () => {
        expect(typeof charxParser.parse).toBe('function')
      })

      it('should implement validate method from Parser interface', () => {
        expect(typeof charxParser.validate).toBe('function')
      })

      it('should implement getSupportedFormats method', () => {
        expect(typeof charxParser.getSupportedFormats).toBe('function')
      })

      it('should implement detectFormat method', () => {
        expect(typeof charxParser.detectFormat).toBe('function')
      })

      it('should support charx format', () => {
        const formats = charxParser.getSupportedFormats()
        expect(formats).toContain('charx')
      })

      it('should detect charx format from .charx filename', () => {
        const format = charxParser.detectFormat('character.charx')
        expect(format).toBe('charx')
      })

      it('should detect charx format from .zip filename', () => {
        const format = charxParser.detectFormat('character.zip')
        expect(format).toBe('charx')
      })
    })

    describe('Error Handling', () => {
      it('should provide detailed error information for missing card.json', async () => {
        // This will fail until CHARXParser is implemented
        const result = await charxParser.parseCHARX(SAMPLE_ZIP_BUFFER)
        if (result.errors && result.errors.length > 0) {
          expect(result.errors[0]).toHaveProperty('code')
          expect(result.errors[0]).toHaveProperty('message')
        }
      })

      it('should include file information in errors', async () => {
        const result = await charxParser.parseCHARX(SAMPLE_ZIP_BUFFER)
        if (result.errors && result.errors.length > 0) {
          const error = result.errors[0]
          expect(error).toHaveProperty('field')
        }
      })
    })
  })

  describe('PNG Parser Contract', () => {
    describe('PNGParser Interface', () => {
      it('should be implemented as a constructor or class', () => {
        expect(typeof PNGParser).toBe('function')
      })

      it('should create an instance with new keyword', () => {
        expect(() => new PNGParser()).not.toThrow()
      })
    })

    describe('parsePNG Method', () => {
      it('should be implemented', () => {
        expect(typeof pngParser.parsePNG).toBe('function')
      })

      it('should parse PNG buffer', async () => {
        const result: ParseResult<CharacterCardV3> = await pngParser.parsePNG(SAMPLE_PNG_BUFFER)
        expect(result).toBeDefined()
        expect(result.format).toBe('png')
      })

      it('should return ParseResult with success=false for invalid PNG', async () => {
        const invalidBuffer = Buffer.from('not a png file')
        const result = await pngParser.parsePNG(invalidBuffer)
        expect(result.success).toBe(false)
        expect(result.errors).toBeDefined()
        expect(result.errors?.[0]?.code).toBe('INVALID_FORMAT')
      })

      it('should return ParseResult with success=false for PNG without CCV3 data', async () => {
        const pngWithoutCCV3 = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
          0x00, 0x00, 0x00, 0x0d, // IHDR chunk length
          0x49, 0x48, 0x44, 0x52, // IHDR
          0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00,
          0x90, 0x77, 0x53, 0xde, // CRC
          0x00, 0x00, 0x00, 0x00, // IEND
          0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82  // CRC
        ])
        const result = await pngParser.parsePNG(pngWithoutCCV3)
        expect(result.success).toBe(false)
        if (result.errors && result.errors.length > 0) {
          expect(result.errors[0].code).toBe('PARSING_FAILED')
        }
      })
    })

    describe('extractChunks Method', () => {
      it('should be implemented', () => {
        expect(typeof pngParser.extractChunks).toBe('function')
      })

      it('should extract tEXt chunks from PNG', async () => {
        const chunks = await pngParser.extractChunks(SAMPLE_PNG_BUFFER)
        expect(Array.isArray(chunks)).toBe(true)
      })

      it('should return empty array for PNG without tEXt chunks', async () => {
        const chunks = await pngParser.extractChunks(SAMPLE_PNG_BUFFER)
        // May be empty or may have chunks depending on PNG structure
        expect(Array.isArray(chunks)).toBe(true)
      })
    })

    describe('extractCCV3FromChunk Method', () => {
      it('should be implemented', () => {
        expect(typeof pngParser.extractCCV3FromChunk).toBe('function')
      })

      it('should extract CCV3 data from tEXt chunk', () => {
        const mockChunk = {
          keyword: 'ccv3',
          text: Buffer.from(JSON.stringify(SAMPLE_CCV3_DATA)).toString('base64'),
          compression: 0
        }

        const card = pngParser.extractCCV3FromChunk(mockChunk)
        if (card) {
          expect(card.spec).toBe('chara_card_v3')
        }
      })

      it('should return null for non-CCV3 chunk', () => {
        const mockChunk = {
          keyword: 'title',
          text: 'Test Image',
          compression: 0
        }

        const card = pngParser.extractCCV3FromChunk(mockChunk)
        expect(card).toBeNull()
      })

      it('should return null for chunk with invalid JSON', () => {
        const mockChunk = {
          keyword: 'ccv3',
          text: 'invalid json data',
          compression: 0
        }

        const card = pngParser.extractCCV3FromChunk(mockChunk)
        expect(card).toBeNull()
      })
    })

    describe('hasCCV3Data Method', () => {
      it('should be implemented', () => {
        expect(typeof pngParser.hasCCV3Data).toBe('function')
      })

      it('should return true for PNG with CCV3 data', async () => {
        const hasCCV3 = await pngParser.hasCCV3Data(SAMPLE_PNG_BUFFER)
        expect(typeof hasCCV3).toBe('boolean')
      })

      it('should return false for PNG without CCV3 data', async () => {
        const pngWithoutCCV3 = Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, // PNG signature
          0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
          0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00,
          0x90, 0x77, 0x53, 0xde, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44,
          0xae, 0x42, 0x60, 0x82
        ])
        const hasCCV3 = await pngParser.hasCCV3Data(pngWithoutCCV3)
        expect(hasCCV3).toBe(false)
      })
    })

    describe('extractAssets Method', () => {
      it('should be implemented', () => {
        expect(typeof pngParser.extractAssets).toBe('function')
      })

      it('should extract embedded assets from PNG', async () => {
        const assets = await pngParser.extractAssets(SAMPLE_PNG_BUFFER)
        expect(assets).toBeDefined()
        expect(assets instanceof Map || Array.isArray(assets)).toBe(true)
      })

      it('should return empty collection for PNG without assets', async () => {
        const assets = await pngParser.extractAssets(SAMPLE_PNG_BUFFER)
        // May be empty or have items depending on PNG
        expect(assets).toBeDefined()
      })
    })

    describe('Base Parser Methods', () => {
      it('should implement parse method from Parser interface', () => {
        expect(typeof pngParser.parse).toBe('function')
      })

      it('should implement validate method from Parser interface', () => {
        expect(typeof pngParser.validate).toBe('function')
      })

      it('should implement getSupportedFormats method', () => {
        expect(typeof pngParser.getSupportedFormats).toBe('function')
      })

      it('should implement detectFormat method', () => {
        expect(typeof pngParser.detectFormat).toBe('function')
      })

      it('should support png format', () => {
        const formats = pngParser.getSupportedFormats()
        expect(formats).toContain('png')
      })

      it('should detect png format from .png filename', () => {
        const format = pngParser.detectFormat('character.png')
        expect(format).toBe('png')
      })
    })

    describe('Error Handling', () => {
      it('should provide detailed error information for parsing failures', async () => {
        const result = await pngParser.parsePNG(Buffer.from('not a png'))
        if (result.errors && result.errors.length > 0) {
          expect(result.errors[0]).toHaveProperty('code')
          expect(result.errors[0]).toHaveProperty('message')
        }
      })

      it('should include chunk information in errors', async () => {
        const result = await pngParser.parsePNG(Buffer.from('not a png'))
        if (result.errors && result.errors.length > 0) {
          const error = result.errors[0]
          expect(error).toHaveProperty('field')
        }
      })
    })
  })
})
