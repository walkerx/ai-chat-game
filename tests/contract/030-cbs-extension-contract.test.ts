/**
 * Contract Test: CBS (Curly Braced Syntaxes) Extension
 *
 * Validates that the CBS extension provides:
 * - {{char}} and {{user}} nickname placeholders
 * - {{random}} function for comma-separated values
 * - {{pick}} function for deterministic random
 * - {{roll}} function for random numbers
 * - {{// comment}} and {{comment:}} syntax
 * - {{hidden_key}} and {{reverse}} functions
 * - Integration with template engine
 */

import { describe, it, expect, beforeAll } from '@jest/globals'
import type {
  CharacterCardV3,
  CBSContext,
  CBSExtension
} from '../../src/lib/ccv3/types'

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

describe('CBS Extension Contract', () => {
  let cbsExtension: CBSExtension

  beforeAll(async () => {
    // Import the CBS extension implementation
    // This will be implemented in T034
    const { CCV3CBSExtension } = await import('../../src/lib/ccv3/template/cbs-extension')
    cbsExtension = new CCV3CBSExtension()
  })

  describe('Nickname Placeholders', () => {
    it('should resolve {{char}} to character name', async () => {
      const template = 'Hello, {{char}}!'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Hello, Eleanor!')
    })

    it('should resolve {{user}} to user name', async () => {
      const template = 'Greetings, {{user}}!'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Greetings, Alex!')
    })

    it('should support {{<char>}} syntax', async () => {
      const template = 'Speak, {{<Eleanor>}}!'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Speak, Eleanor!')
    })

    it('should support {{<bot>}} syntax', async () => {
      const template = '{{<bot>}} speaks wisdom.'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Eleanor speaks wisdom.')
    })
  })

  describe('{{random}} Function', () => {
    it('should select random value from comma-separated list', async () => {
      const template = 'You find {{random:sword,shield,potion,gold}}.'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/You find (sword|shield|potion|gold)\./)
    })

    it('should handle spaces in random values', async () => {
      const template = 'The answer is {{random:yes, no, maybe}}.'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/The answer is (yes|no|maybe)\./)
    })

    it('should work with single value', async () => {
      const template = 'You see {{random:dragon}}.'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('You see dragon.')
    })

    it('should handle empty list gracefully', async () => {
      const template = 'Value: {{random:}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Value: ')
    })
  })

  describe('{{pick}} Function', () => {
    it('should provide deterministic random based on turn count', async () => {
      const template = 'Result: {{pick:apple,banana,cherry,date}}'
      const cbsContext1: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }
      const cbsContext2: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 2
      }

      const result1 = await cbsExtension.render(template, cbsContext1)
      const result2 = await cbsExtension.render(template, cbsContext2)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result1.output).toBeDefined()
      expect(result2.output).toBeDefined()
      // Different turn counts should give different results
      expect(result1.output).not.toBe(result2.output)
    })

    it('should be deterministic for same turn count', async () => {
      const template = 'Result: {{pick:red,blue,green}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 5
      }

      const result1 = await cbsExtension.render(template, cbsContext)
      const result2 = await cbsExtension.render(template, cbsContext)

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result1.output).toBe(result2.output)
    })
  })

  describe('{{roll}} Function', () => {
    it('should roll random number from 1 to N', async () => {
      const template = 'You rolled {{roll:6}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      const match = result.output.match(/You rolled (\d+)/)
      expect(match).not.toBeNull()
      if (match) {
        const value = parseInt(match[1])
        expect(value).toBeGreaterThanOrEqual(1)
        expect(value).toBeLessThanOrEqual(6)
      }
    })

    it('should handle dN notation (dice rolls)', async () => {
      const template = 'Dice roll: {{roll:d20}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/Dice roll: \d+/)
    })

    it('should handle 2d6 notation (multiple dice)', async () => {
      const template = 'Two dice: {{roll:2d6}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      const match = result.output.match(/Two dice: (\d+)/)
      expect(match).not.toBeNull()
      if (match) {
        const value = parseInt(match[1])
        expect(value).toBeGreaterThanOrEqual(2)
        expect(value).toBeLessThanOrEqual(12)
      }
    })

    it('should default to d6 when no argument provided', async () => {
      const template = 'Default roll: {{roll}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      const match = result.output.match(/Default roll: (\d+)/)
      expect(match).not.toBeNull()
      if (match) {
        const value = parseInt(match[1])
        expect(value).toBeGreaterThanOrEqual(1)
        expect(value).toBeLessThanOrEqual(6)
      }
    })
  })

  describe('Comment Syntax', () => {
    it('should handle {{// comment}} syntax', async () => {
      const template = 'Visible text {{// This is a comment}} more text'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Visible text  more text')
      expect(result.output).not.toContain('This is a comment')
    })

    it('should handle {{comment: text}} syntax', async () => {
      const template = 'Text {{comment: hidden note}} end'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Text  end')
      expect(result.output).not.toContain('hidden note')
    })

    it('should handle multi-line comments', async () => {
      const template = 'A {{// This is\na multi-line\ncomment}} B'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('A  B')
    })
  })

  describe('Special Functions', () => {
    it('should handle {{hidden_key}} function', async () => {
      const template = 'Secret: {{hidden_key: my_secret}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      // Should output some form of the key (hashed, masked, or hidden)
      expect(result.output).toContain('Secret:')
    })

    it('should handle {{reverse}} function', async () => {
      const template = 'Reversed: {{reverse: hello}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Reversed: olleh')
    })

    it('should reverse character name', async () => {
      const template = '{{reverse: {{char}}}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toBe('enorelE')
    })
  })

  describe('Complex Templates', () => {
    it('should handle multiple CBS functions in one template', async () => {
      const template = `
{{char}} says: "{{random:hello,greetings,salutations}}"
The user {{user}} rolls a {{roll:20}}.
{{// This is a comment}}
Result: {{pick:success,failure,critical}}.
      `.trim()

      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 3
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor says:')
      expect(result.output).toContain('The user Alex rolls a')
      expect(result.output).toContain('Result:')
      expect(result.output).not.toContain('This is a comment')
    })

    it('should handle nested CBS functions', async () => {
      const template = '{{reverse: {{char}} {{user}}}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      // Should reverse the full name
      expect(result.output).toBeDefined()
    })
  })

  describe('Error Handling', () => {
    it('should handle invalid random syntax', async () => {
      const template = '{{random}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      if (result.errors) {
        expect(result.errors.length).toBeGreaterThan(0)
        expect(result.errors[0].code).toBe('CBS_SYNTAX_ERROR')
      }
    })

    it('should handle invalid roll syntax', async () => {
      const template = '{{roll:abc}}'
      const cbsContext: CBSContext = {
        character: mockCharacterCard,
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
    })

    it('should handle missing character data', async () => {
      const template = '{{char}}'
      const cbsContext: CBSContext = {
        character: { ...mockCharacterCard, data: { ...mockCharacterCard.data, name: undefined } },
        user: mockUser,
        turnCount: 1
      }

      const result = await cbsExtension.render(template, cbsContext)

      expect(result.success).toBe(true)
      // Should handle gracefully
      expect(result.output).toBeDefined()
    })
  })

  describe('Turn Count Integration', () => {
    it('should use turn count for deterministic functions', async () => {
      const template = '{{pick:a,b,c,d,e}}'
      const results: string[] = []

      for (let i = 1; i <= 10; i++) {
        const cbsContext: CBSContext = {
          character: mockCharacterCard,
          user: mockUser,
          turnCount: i
        }
        const result = await cbsExtension.render(template, cbsContext)
        expect(result.success).toBe(true)
        results.push(result.output)
      }

      // Should have different results for different turn counts
      const uniqueResults = new Set(results)
      expect(uniqueResults.size).toBeGreaterThan(1)
    })
  })
})
