/**
 * Integration Test: CCV3 System
 *
 * Tests the complete CCV3 system including parsing, validation, and template rendering
 */

import { describe, it, expect, beforeAll, beforeEach, afterEach } from '@jest/globals'
import { createCCV3System, getDefaultCCV3System, isCharacterCardV3, isLorebook, getCurrentTimestamp, formatConfig, validateConfig } from '../../src/lib/ccv3'
import type { SystemConfig, CharacterCardV3, Lorebook } from '../../src/lib/ccv3'

// Sample valid CCV3 character card for testing
const SAMPLE_CHARACTER_CARD: CharacterCardV3 = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character for integration testing',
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
    group_only_greetings: [],
    nickname: undefined,
    creator_notes_multilingual: undefined,
    source: undefined,
    creation_date: undefined,
    modification_date: undefined,
    avatar: 'embedded://avatar.png',
    image: 'embedded://image.png',
    chat: 'ccdefault:Tavern',
    spec_version_name: 'Character Card V3',
    talkativeness: 1,
    fav: true
  }
}

// Sample valid lorebook for testing
const SAMPLE_LOREBOOK: Lorebook = {
  extensions: {},
  entries: [
    {
      keys: ['test entry'],
      content: 'This is a test lorebook entry',
      extensions: {},
      enabled: true,
      insertion_order: 0,
      use_regex: false,
      name: 'Test Entry',
      id: 'test-1'
    }
  ]
}

describe('CCV3 System Integration', () => {
  let system: ReturnType<typeof createCCV3System>

  beforeEach(() => {
    // Create a fresh system instance for each test
    system = createCCV3System()
  })

  afterEach(() => {
    // Clean up after each test
    system.clearCache()
  })

  describe('System Creation', () => {
    it('should create a new CCV3 system instance', () => {
      expect(system).toBeDefined()
      expect(typeof system.validateCharacterCard).toBe('function')
      expect(typeof system.validateLorebook).toBe('function')
      expect(typeof system.getStats).toBe('function')
    })

    it('should use default configuration when no config provided', () => {
      const system = createCCV3System()
      const config = system.getConfig()
      expect(config.validation.strict).toBe(true)
      expect(config.template.maxTokens).toBe(12000)
    })

    it('should accept custom configuration', () => {
      const customConfig: Partial<SystemConfig> = {
        validation: {
          strict: false,
          allowUnknownFields: true,
          coerceTypes: false
        },
        template: {
          maxTokens: 8000,
          strictRendering: false,
          enableDebugOutput: true
        }
      }
      const system = createCCV3System({ config: customConfig })
      const config = system.getConfig()
      expect(config.validation.strict).toBe(false)
      expect(config.template.maxTokens).toBe(8000)
    })

    it('should get default system instance', () => {
      const defaultSystem = getDefaultCCV3System()
      expect(defaultSystem).toBeDefined()
    })
  })

  describe('Configuration Management', () => {
    it('should return current configuration', () => {
      const config = system.getConfig()
      expect(config).toHaveProperty('validation')
      expect(config).toHaveProperty('template')
      expect(config).toHaveProperty('lorebook')
      expect(config).toHaveProperty('caching')
      expect(config).toHaveProperty('performance')
    })

    it('should update configuration', () => {
      system.updateConfig({
        template: {
          maxTokens: 5000,
          strictRendering: false,
          enableDebugOutput: true
        }
      })
      const config = system.getConfig()
      expect(config.template.maxTokens).toBe(5000)
      expect(config.template.strictRendering).toBe(false)
    })
  })

  describe('Character Card Validation', () => {
    it('should validate a valid character card', async () => {
      const result = await system.validateCharacterCard(SAMPLE_CHARACTER_CARD)
      expect(result).toBeDefined()
      expect(result.valid).toBe(true)
    })

    it('should reject an invalid character card', async () => {
      const invalidCard = {
        spec: 'chara_card_v2', // Wrong spec
        spec_version: '2.0',
        data: {}
      }
      await expect(system.validateCharacterCard(invalidCard)).rejects.toThrow()
    })

    it('should reject an object without spec field', async () => {
      const invalidCard = {
        spec_version: '3.0',
        data: {}
      }
      await expect(system.validateCharacterCard(invalidCard)).rejects.toThrow()
    })

    it('should reject null or undefined', async () => {
      await expect(system.validateCharacterCard(null)).rejects.toThrow()
      await expect(system.validateCharacterCard(undefined)).rejects.toThrow()
    })
  })

  describe('Lorebook Validation', () => {
    it('should validate a valid lorebook', async () => {
      const result = await system.validateLorebook(SAMPLE_LOREBOOK)
      expect(result).toBeDefined()
      expect(result.valid).toBe(true)
    })

    it('should reject an invalid lorebook', async () => {
      const invalidLorebook = {
        entries: 'not an array'
      }
      await expect(system.validateLorebook(invalidLorebook)).rejects.toThrow()
    })

    it('should reject a lorebook without entries field', async () => {
      const invalidLorebook = {
        data: {}
      }
      await expect(system.validateLorebook(invalidLorebook)).rejects.toThrow()
    })
  })

  describe('System Statistics', () => {
    it('should return system statistics', () => {
      const stats = system.getStats()
      expect(stats).toBeDefined()
      expect(stats).toHaveProperty('validator')
      expect(stats).toHaveProperty('cache')
      expect(stats).toHaveProperty('performance')
      expect(stats).toHaveProperty('version')
    })

    it('should track validator statistics', () => {
      const stats = system.getStats()
      expect(stats.validator).toHaveProperty('schemas')
      expect(stats.validator).toHaveProperty('compiledSchemas')
      expect(stats.validator).toHaveProperty('cacheSize')
    })

    it('should track cache configuration', () => {
      const stats = system.getStats()
      expect(stats.cache).toHaveProperty('enabled')
      expect(stats.cache).toHaveProperty('maxSize')
      expect(stats.cache).toHaveProperty('hitRate')
    })

    it('should track performance metrics', () => {
      const stats = system.getStats()
      expect(stats.performance).toHaveProperty('uptime')
      expect(stats.performance.uptime).toBeGreaterThanOrEqual(0)
    })

    it('should report version information', () => {
      const stats = system.getStats()
      expect(stats.version).toHaveProperty('ccv3')
      expect(stats.version).toHaveProperty('schema')
      expect(stats.version.ccv3).toBe('3.0')
      expect(stats.version.schema).toBe('1.0.0')
    })
  })

  describe('Cache Management', () => {
    it('should clear cache', () => {
      system.clearCache()
      // Cache clearing should not throw
      expect(() => system.clearCache()).not.toThrow()
    })

    it('should reset system', () => {
      system.reset()
      // Reset should not throw
      expect(() => system.reset()).not.toThrow()
    })
  })

  describe('Utility Functions', () => {
    it('should detect character card v3', () => {
      const result = isCharacterCardV3(SAMPLE_CHARACTER_CARD)
      expect(result).toBe(true)
    })

    it('should detect invalid character card', () => {
      const result = isCharacterCardV3({
        spec: 'chara_card_v2',
        spec_version: '2.0',
        data: {}
      })
      expect(result).toBe(false)
    })

    it('should detect lorebook', () => {
      const result = isLorebook(SAMPLE_LOREBOOK)
      expect(result).toBe(true)
    })

    it('should get current timestamp', () => {
      const timestamp = getCurrentTimestamp()
      expect(typeof timestamp).toBe('number')
      expect(timestamp).toBeGreaterThan(0)
    })

    it('should format configuration', () => {
      const config = system.getConfig()
      const formatted = formatConfig(config)
      expect(typeof formatted).toBe('string')
      expect(formatted).toContain('validation')
    })

    it('should validate system configuration', () => {
      const config = system.getConfig()
      const result = validateConfig(config)
      expect(result).toBe(true)
    })

    it('should reject invalid configuration', () => {
      const result = validateConfig(null)
      expect(result).toBe(false)
    })
  })
})
