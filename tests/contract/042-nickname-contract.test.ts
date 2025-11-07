/**
 * Contract Test: Nickname Handling
 *
 * Validates that the nickname placeholder system works correctly:
 * - {{char}} resolves to character name
 * - {{user}} resolves to user name
 * - {{<character_name>}} resolves to specified name
 * - {{<bot>}} resolves to character name
 * - Handles missing names gracefully
 * - Works with CBS extension integration
 */

import { describe, it, expect, beforeAll } from '@jest/globals'
import type { CharacterCardV3 } from '../../src/lib/ccv3/types'

// Mock data for testing
const mockCharacterCard: CharacterCardV3 = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Eleanor',
    description: 'A wise wizard',
    personality: 'Eloquent and mysterious',
    scenario: 'In an ancient library',
    first_mes: 'The air shimmers with magical energy.',
    mes_example: 'Eleanor speaks in riddles.',
    creator: 'Test Creator',
    character_version: '1.0.0',
    alternate_greetings: ['Greetings, seeker.', 'Welcome, traveler.'],
    extensions: {}
  }
}

const mockUser = {
  name: 'Alex',
  description: 'A curious adventurer'
}

describe('Nickname Contract', () => {
  let templateEngine: any

  beforeAll(async () => {
    const { CCV3TemplateEngine } = await import('../../src/lib/ccv3/template/engine')
    templateEngine = new CCV3TemplateEngine()
  })

  describe('{{char}} Placeholder', () => {
    it('should resolve to character name', async () => {
      const template = 'Hello {{char}}!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Hello Eleanor!')
    })

    it('should handle missing character name', async () => {
      const cardWithoutName = {
        ...mockCharacterCard,
        data: { ...mockCharacterCard.data, name: undefined }
      }

      const template = 'Hello {{char}}!'
      const context = {
        character: cardWithoutName,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Hello !')
    })

    it('should work in multiple places in template', async () => {
      const template = '{{char}} says: "Hello!" {{char}} is wise.'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor says: "Hello!" Eleanor is wise.')
    })
  })

  describe('{{user}} Placeholder', () => {
    it('should resolve to user name', async () => {
      const template = 'Greetings, {{user}}!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Greetings, Alex!')
    })

    it('should handle missing user name', async () => {
      const userWithoutName = {
        name: undefined
      }

      const template = 'Greetings, {{user}}!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: userWithoutName,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Greetings, !')
    })
  })

  describe('{{<character_name>}} Placeholder', () => {
    it('should resolve to specified character name', async () => {
      const template = 'Speak, {{<Eleanor>}}!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Speak, Eleanor!')
    })

    it('should work with different character names', async () => {
      const template = 'Meet {{<Seraphina>}} the great!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Meet Seraphina the great!')
    })

    it('should work with multiple angle bracket placeholders', async () => {
      const template = '{{<Eleanor>}} meets {{<Alex>}} in the library.'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor meets Alex in the library.')
    })
  })

  describe('{{<bot>}} Placeholder', () => {
    it('should resolve to character name', async () => {
      const template = '{{<bot>}} speaks wisdom.'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor speaks wisdom.')
    })

    it('should work in various contexts', async () => {
      const template = 'The wise {{<bot>}} says: "Welcome."'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('The wise Eleanor says: "Welcome."')
    })
  })

  describe('Combined Placeholders', () => {
    it('should handle {{char}} and {{user}} together', async () => {
      const template = '{{char}} greets {{user}} warmly.'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor greets Alex warmly.')
    })

    it('should handle all placeholder types in one template', async () => {
      const template = '{{<bot>}} ({{char}}) says hello to {{user}}.'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor (Eleanor) says hello to Alex.')
    })

    it('should work with CBS functions', async () => {
      const template = '{{char}} {{random:welcomes,greets}} {{user}}!'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/Eleanor (welcomes|greets) Alex!/)
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty template', async () => {
      const template = ''
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('')
    })

    it('should handle template with only placeholders', async () => {
      const template = '{{char}}{{user}}'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('EleanorAlex')
    })

    it('should handle special characters in names', async () => {
      const cardWithSpecialChars = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          name: 'Élèanör\'Mäc'
        }
      }

      const template = 'Hello {{char}}!'
      const context = {
        character: cardWithSpecialChars,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      // Nunjucks autoescape is on, so single quote is escaped to &#39;
      expect(result.output).toContain('Élèanör&#39;Mäc')
    })
  })

  describe('Performance', () => {
    it('should resolve nicknames quickly', async () => {
      const template = '{{char}} {{user}} {{<bot>}} {{<Eleanor>}}'
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const startTime = Date.now()
      const result = await templateEngine.render(template, context)
      const renderTime = Date.now() - startTime

      expect(result.success).toBe(true)
      expect(renderTime).toBeLessThan(50)
    })

    it('should handle many nickname replacements efficiently', async () => {
      const template = Array(100).fill('{{char}}').join(' ')
      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const startTime = Date.now()
      const result = await templateEngine.render(template, context)
      const renderTime = Date.now() - startTime

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor')
      expect(renderTime).toBeLessThan(100)
    })
  })
})
