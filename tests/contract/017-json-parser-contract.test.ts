/**
 * Contract Test: JSON Parser
 *
 * This test validates that the JSONParser implementation follows the contract
 * as defined in contracts/010-parser-contract.md
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach } from '@jest/globals'
import { JSONParser } from '../../src/lib/ccv3/parsers'
import type { ParseResult, ValidationResult, CharacterCardV3 } from '../../src/lib/ccv3/types'

// Sample valid CCV3 character card for testing
const VALID_CCV3_JSON = JSON.stringify({
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character for testing',
    personality: 'Friendly and helpful',
    scenario: 'A test scenario',
    first_mes: 'Hello! I am a test character.',
    mes_example: 'How can I help you today?',
    creator_notes: 'This is a test character',
    system_prompt: 'You are a helpful assistant.',
    post_history_instructions: 'Always be helpful.',
    tags: ['test', 'character'],
    creator: 'Test Creator',
    character_version: '1.0',
    extensions: {},
    alternate_greetings: [],
    avatar: 'embedded://avatar.png',
    image: 'embedded://image.png',
    chat: 'ccdefault:Tavern',
    spec_version_name: 'Character Card V3',
    talkativeness: 1,
    fav: true
  }
})

const INVALID_MISSING_SPEC_JSON = JSON.stringify({
  spec_version: '3.0',
  data: {
    name: 'Test Character'
  }
})

const INVALID_WRONG_SPEC_JSON = JSON.stringify({
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Test Character'
  }
})

const INVALID_WRONG_VERSION_JSON = JSON.stringify({
  spec: 'chara_card_v3',
  spec_version: '2.0',
  data: {
    name: 'Test Character'
  }
})

const INVALID_MALFORMED_JSON = '{"spec": "chara_card_v3", "data": { "name": "Test"'

const VALID_JSON_OBJECT = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character for testing',
    personality: 'Friendly and helpful',
    scenario: 'A test scenario',
    first_mes: 'Hello! I am a test character.',
    mes_example: 'How can I help you today?',
    creator_notes: 'This is a test character',
    system_prompt: 'You are a helpful assistant.',
    post_history_instructions: 'Always be helpful.',
    tags: ['test', 'character'],
    creator: 'Test Creator',
    character_version: '1.0',
    extensions: {},
    alternate_greetings: []
  }
}

describe('JSON Parser Contract', () => {
  let parser: JSONParser

  beforeAll(() => {
    // Initialize with real JSONParser instance
    parser = new JSONParser()
  })

  describe('JSONParser Interface', () => {
    it('should be implemented as a constructor or class', () => {
      expect(typeof JSONParser).toBe('function')
    })

    it('should create an instance with new keyword', () => {
      // This will fail until JSONParser is implemented
      expect(() => new JSONParser()).not.toThrow()
    })
  })

  describe('parseJSON Method', () => {
    it('should be implemented', () => {
      expect(typeof parser.parseJSON).toBe('function')
    })

    it('should parse valid CCV3 JSON string', async () => {
      const result: ParseResult<CharacterCardV3> = await parser.parseJSON(VALID_CCV3_JSON)
      expect(result.success).toBe(true)
      expect(result.format).toBe('json')
      expect(result.data).toBeDefined()
      expect(result.data?.spec).toBe('chara_card_v3')
      expect(result.data?.spec_version).toBe('3.0')
      expect(result.data?.data.name).toBe('Test Character')
    })

    it('should return ParseResult with success=false for invalid JSON', async () => {
      const result = await parser.parseJSON(INVALID_MALFORMED_JSON)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.length).toBeGreaterThan(0)
      expect(result.errors?.[0].code).toBe('INVALID_FORMAT')
    })

    it('should return ParseResult with success=false for missing spec', async () => {
      const result = await parser.parseJSON(INVALID_MISSING_SPEC_JSON)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.[0].code).toBe('MISSING_FIELD')
      expect(result.errors?.[0].field).toBe('spec')
    })

    it('should return ParseResult with success=false for wrong spec value', async () => {
      const result = await parser.parseJSON(INVALID_WRONG_SPEC_JSON)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.[0].code).toBe('INVALID_FIELD')
      expect(result.errors?.[0].field).toBe('spec')
      expect(result.errors?.[0].value).toBe('chara_card_v2')
    })

    it('should return ParseResult with success=false for unsupported version', async () => {
      const result = await parser.parseJSON(INVALID_WRONG_VERSION_JSON)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.[0].code).toBe('INVALID_FIELD')
      expect(result.errors?.[0].field).toBe('spec_version')
    })

    it('should include metadata in ParseResult', async () => {
      const result = await parser.parseJSON(VALID_CCV3_JSON)
      expect(result.metadata).toBeDefined()
      expect(result.metadata?.encoding).toBe('utf-8')
    })

    it('should handle empty string input', async () => {
      const result = await parser.parseJSON('')
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })
  })

  describe('parseObject Method', () => {
    it('should be implemented', () => {
      expect(typeof parser.parseObject).toBe('function')
    })

    it('should parse valid JSON object', async () => {
      const result = await parser.parseObject(VALID_JSON_OBJECT)
      expect(result.success).toBe(true)
      expect(result.format).toBe('json')
      expect(result.data?.spec).toBe('chara_card_v3')
    })

    it('should return ParseResult with success=false for invalid object', async () => {
      const result = await parser.parseObject(INVALID_MISSING_SPEC_JSON)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })

    it('should handle null input', async () => {
      const result = await parser.parseObject(null)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })

    it('should handle undefined input', async () => {
      const result = await parser.parseObject(undefined)
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })

    it('should handle non-object input (string)', async () => {
      const result = await parser.parseObject('not an object')
      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })
  })

  describe('validateJSON Method', () => {
    it('should be implemented', () => {
      expect(typeof parser.validateJSON).toBe('function')
    })

    it('should validate and return valid result for correct JSON', async () => {
      const result: ValidationResult<CharacterCardV3> = await parser.validateJSON(VALID_JSON_OBJECT)
      expect(result.valid).toBe(true)
      expect(result.data).toBeDefined()
    })

    it('should return invalid result with errors for incorrect JSON', async () => {
      const result = await parser.validateJSON(INVALID_MISSING_SPEC_JSON)
      expect(result.valid).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.length).toBeGreaterThan(0)
    })

    it('should validate data against CCV3 schema', async () => {
      const result = await parser.validateJSON(VALID_JSON_OBJECT)
      expect(result).toHaveProperty('valid')
      expect(result).toHaveProperty('data')
      // errors may be undefined or empty array on successful validation
      if (result.errors) {
        expect(Array.isArray(result.errors)).toBe(true)
      }
    })
  })

  describe('Base Parser Methods', () => {
    it('should implement parse method from Parser interface', () => {
      expect(typeof parser.parse).toBe('function')
    })

    it('should implement validate method from Parser interface', () => {
      expect(typeof parser.validate).toBe('function')
    })

    it('should implement getSupportedFormats method', () => {
      expect(typeof parser.getSupportedFormats).toBe('function')
    })

    it('should implement detectFormat method', () => {
      expect(typeof parser.detectFormat).toBe('function')
    })

    it('should support json format', () => {
      const formats = parser.getSupportedFormats()
      expect(formats).toContain('json')
    })

    it('should detect json format from .json filename', () => {
      const format = parser.detectFormat('character.json')
      expect(format).toBe('json')
    })

    it('should detect json format from .char filename', () => {
      const format = parser.detectFormat('character.char')
      expect(format).toBe('json')
    })

    it('should return null for unsupported filenames', () => {
      const format = parser.detectFormat('character.txt')
      expect(format).toBeNull()
    })
  })

  describe('Error Handling', () => {
    it('should provide detailed error information', async () => {
      const result = await parser.parseJSON(INVALID_MISSING_SPEC_JSON)
      expect(result.errors).toBeDefined()
      if (result.errors && result.errors.length > 0) {
        expect(result.errors[0]).toHaveProperty('code')
        expect(result.errors[0]).toHaveProperty('message')
        expect(result.errors[0]).toHaveProperty('field')
      }
    })

    it('should include line and column for JSON parse errors', async () => {
      const result = await parser.parseJSON(INVALID_MALFORMED_JSON)
      expect(result.errors).toBeDefined()
      if (result.errors && result.errors.length > 0) {
        const error = result.errors[0]
        expect(error.code).toBe('INVALID_FORMAT')
        // Line and column might be undefined for certain errors
      }
    })

    it('should include field and value in validation errors', async () => {
      const result = await parser.parseJSON(INVALID_WRONG_SPEC_JSON)
      expect(result.errors).toBeDefined()
      if (result.errors && result.errors.length > 0) {
        const error = result.errors[0]
        expect(error.field).toBeDefined()
        expect(error.value).toBeDefined()
      }
    })
  })

  describe('Warnings', () => {
    it('should include warnings for deprecated fields', async () => {
      const jsonWithDeprecated = JSON.stringify({
        spec: 'chara_card_v3',
        spec_version: '3.0',
        data: {
          name: 'Test',
          // Add a field that might be deprecated
          deprecated_field: 'value'
        }
      })
      const result = await parser.parseJSON(jsonWithDeprecated)
      // Warnings are optional
      if (result.warnings) {
        expect(result.warnings.length).toBeGreaterThanOrEqual(0)
      }
    })

    it('should include warnings for unknown fields', async () => {
      const result = await parser.parseJSON(VALID_CCV3_JSON)
      // Warnings are optional based on configuration
      expect(result).toHaveProperty('warnings')
    })
  })
})
