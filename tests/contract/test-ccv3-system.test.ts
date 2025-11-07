/**
 * Contract Test: CCV3System Interface
 *
 * Validates the main CCV3System public API that orchestrates all modules
 * into a cohesive interface for loading character cards, rendering templates,
 * and managing lorebooks.
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'

// Mock data for testing
const mockCharacterCard = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character',
    personality: 'Friendly',
    scenario: 'In a test environment',
    creator: 'Test Creator',
    character_version: '1.0.0',
    tags: ['test', 'character'],
    mes_example: 'This is an example message',
    extensions: {
      creator_notes_en: 'Test character for validation',
      voice_id: 'voice_001'
    },
    system_prompt: 'You are a test character.',
    post_history_instructions: 'Always stay in character.',
    first_mes: 'Hello! I am a test character.',
    alternate_greetings: ['Hello!', 'Hi there!'],
    creator_notes: 'Test character for validation'
  }
}

const mockTemplate = `
  Character: {{char}}
  Description: {{description}}
  Personality: {{personality}}
  Scenario: {{scenario}}
`.trim()

const mockChatContext = {
  user: {
    name: 'Test User',
    description: 'A test user'
  },
  recentMessages: [
    { role: 'user', content: 'Hello!' },
    { role: 'assistant', content: 'Hi there!' }
  ],
  turnCount: 1,
  messageCount: 2
}

describe('CCV3System Interface Contract', () => {
  let CCV3System: any

  beforeAll(async () => {
    // Import the CCV3System interface/type
    const module = await import('../../src/lib/ccv3')
    CCV3System = module.CCV3System
  })

  describe('CCV3System Class/Interface', () => {
    it('should be implemented as a class or constructor function', () => {
      expect(CCV3System).toBeDefined()
      expect(typeof CCV3System === 'function' || typeof CCV3System === 'object').toBe(true)
    })

    it('should create an instance with new keyword', () => {
      expect(() => {
        const instance = new CCV3System()
      }).not.toThrow()
    })
  })

  describe('loadCharacterCard Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.loadCharacterCard).toBe('function')
    })

    it('should accept character card data', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard(mockCharacterCard)

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should return success result for valid card', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard(mockCharacterCard)

      if (result.success) {
        expect(result.data).toBeDefined()
        expect(result.data.name).toBe('Test Character')
      }
    })

    it('should handle file paths', async () => {
      const system = new CCV3System()
      // Should accept file paths
      const result = await system.loadCharacterCard('/path/to/card.json')

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should handle buffer data', async () => {
      const system = new CCV3System()
      // Should accept buffer/ArrayBuffer
      const buffer = Buffer.from(JSON.stringify(mockCharacterCard))
      const result = await system.loadCharacterCard(buffer)

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should return error for invalid card', async () => {
      const system = new CCV3System()
      const invalidCard = { spec: 'invalid', data: { name: 'Test' } }
      const result = await system.loadCharacterCard(invalidCard)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
    })

    it('should support multiple formats (JSON, CHARX, PNG)', async () => {
      const system = new CCV3System()
      const formats = [
        mockCharacterCard, // JSON
        '/path/to/card.charx', // CHARX
        '/path/to/card.png' // PNG
      ]

      for (const format of formats) {
        const result = await system.loadCharacterCard(format)
        expect(result).toBeDefined()
      }
    })
  })

  describe('renderPrompt Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.renderPrompt).toBe('function')
    })

    it('should accept template and context', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const result = await system.renderPrompt(mockTemplate, mockChatContext)

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should return rendered output', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const result = await system.renderPrompt(mockTemplate, mockChatContext)

      if (result.success) {
        expect(result.output).toBeDefined()
        expect(typeof result.output).toBe('string')
        expect(result.output).toContain('Test Character')
      }
    })

    it('should apply CBS functions', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const templateWithCBS = `{{char}} says: {{random:Hello,Greetings,Hi}}`
      const result = await system.renderPrompt(templateWithCBS, mockChatContext)

      if (result.success) {
        expect(result.output).toMatch(/Test Character says: (Hello|Greetings|Hi)/)
      }
    })

    it('should support custom variables', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const template = `{{custom_var}}`
      const context = {
        ...mockChatContext,
        variables: { custom_var: 'custom value' }
      }

      const result = await system.renderPrompt(template, context)

      if (result.success) {
        expect(result.output).toContain('custom value')
      }
    })
  })

  describe('getAsset Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.getAsset).toBe('function')
    })

    it('should accept asset URI', async () => {
      const system = new CCV3System()
      const result = await system.getAsset('embedded://avatar.png')

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should return asset data', async () => {
      const system = new CCV3System()
      const result = await system.getAsset('embedded://avatar.png')

      if (result.success) {
        expect(result.data).toBeDefined()
        expect(result.contentType || result.mimeType).toBeDefined()
      }
    })

    it('should support different URI schemes', async () => {
      const system = new CCV3System()
      const uris = [
        'embedded://image.png',
        'ccdefault://avatar.png',
        'https://example.com/image.png',
        'data:image/png;base64,iVBORw0KGgo...'
      ]

      for (const uri of uris) {
        const result = await system.getAsset(uri)
        expect(result).toBeDefined()
      }
    })
  })

  describe('updateLorebook Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.updateLorebook).toBe('function')
    })

    it('should accept lorebook entries', async () => {
      const system = new CCV3System()
      const lorebookEntries = [
        {
          key: 'key1',
          content: 'Content 1',
          priority: 0
        }
      ]

      const result = await system.updateLorebook(lorebookEntries)

      expect(result).toBeDefined()
      expect(result.success || result.error).toBeDefined()
    })

    it('should update active lorebook entries', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const entries = [
        {
          key: 'magic',
          content: 'Magic is a force in this world',
          priority: 10,
          constant: false
        }
      ]

      const result = await system.updateLorebook(entries)

      expect(result.success).toBe(true)
    })
  })

  describe('validateCard Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.validateCard).toBe('function')
    })

    it('should validate character card', async () => {
      const system = new CCV3System()
      const result = await system.validateCard(mockCharacterCard)

      expect(result).toBeDefined()
      expect(result.isValid !== undefined || result.valid !== undefined).toBe(true)
      expect(result.errors || result.error).toBeDefined()
    })

    it('should return true for valid card', async () => {
      const system = new CCV3System()
      const result = await system.validateCard(mockCharacterCard)

      const isValid = result.isValid || result.valid
      expect(isValid).toBe(true)
    })

    it('should return false for invalid card', async () => {
      const system = new CCV3System()
      const invalidCard = { spec: 'invalid', data: { name: 'Test' } }
      const result = await system.validateCard(invalidCard)

      const isValid = result.isValid || result.valid
      expect(isValid).toBe(false)
    })
  })

  describe('getState Method', () => {
    it('should be implemented', () => {
      const system = new CCV3System()
      expect(typeof system.getState).toBe('function')
    })

    it('should return system state', () => {
      const system = new CCV3System()
      const state = system.getState()

      expect(state).toBeDefined()
      expect(state.loadedCards || state.cards).toBeDefined()
      expect(state.cacheStats || state.stats).toBeDefined()
    })

    it('should include loaded character cards', () => {
      const system = new CCV3System()
      system.loadCharacterCard(mockCharacterCard)
      const state = system.getState()

      const cards = state.loadedCards || state.cards
      expect(cards).toBeDefined()
    })

    it('should include cache statistics', () => {
      const system = new CCV3System()
      const state = system.getState()

      expect(state.cacheStats || state.stats).toBeDefined()
      expect(
        state.cacheStats?.templates || state.stats?.templateCache
      ).toBeDefined()
    })
  })

  describe('Event System', () => {
    it('should support event listeners', () => {
      const system = new CCV3System()
      expect(typeof system.on).toBe('function')
      expect(typeof system.emit).toBe('function')
    })

    it('should emit card.loaded event', async () => {
      const system = new CCV3System()
      let eventFired = false

      system.on('card.loaded', (data: any) => {
        eventFired = true
        expect(data).toBeDefined()
        expect(data.name).toBe('Test Character')
      })

      await system.loadCharacterCard(mockCharacterCard)
      expect(eventFired).toBe(true)
    })

    it('should emit template.rendered event', async () => {
      const system = new CCV3System()
      let eventFired = false

      system.on('template.rendered', (data: any) => {
        eventFired = true
        expect(data).toBeDefined()
        expect(data.output).toBeDefined()
      })

      await system.loadCharacterCard(mockCharacterCard)
      await system.renderPrompt(mockTemplate, mockChatContext)
      expect(eventFired).toBe(true)
    })
  })

  describe('Configuration', () => {
    it('should support configuration options', () => {
      const system = new CCV3System({
        enableCaching: true,
        cacheSize: 1024,
        maxCacheEntries: 100
      })

      expect(system).toBeDefined()
    })

    it('should use default configuration if not provided', () => {
      const system = new CCV3System()
      expect(system).toBeDefined()
    })
  })

  describe('Error Handling', () => {
    it('should provide detailed error information', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard({ invalid: 'data' })

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
      expect(result.error?.code || result.error?.message).toBeDefined()
    })

    it('should handle async errors gracefully', async () => {
      const system = new CCV3System()
      const result = await system.renderPrompt('{{invalid}}', mockChatContext)

      expect(result).toBeDefined()
      expect(result.success !== undefined).toBe(true)
    })
  })

  describe('Performance', () => {
    it('should load character cards efficiently', async () => {
      const system = new CCV3System()
      const start = Date.now()

      await system.loadCharacterCard(mockCharacterCard)
      const duration = Date.now() - start

      expect(duration).toBeLessThan(100) // Should load in under 100ms
    })

    it('should render templates efficiently', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(mockCharacterCard)

      const start = Date.now()
      await system.renderPrompt(mockTemplate, mockChatContext)
      const duration = Date.now() - start

      expect(duration).toBeLessThan(100) // Should render in under 100ms
    })
  })
})
