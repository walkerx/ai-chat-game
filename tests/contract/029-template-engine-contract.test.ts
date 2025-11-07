/**
 * Contract Test: Template Engine
 *
 * Validates that the template engine can:
 * - Render nunjucks templates with character card data
 * - Apply custom filters
 * - Inject chat context
 * - Handle template caching
 * - Provide proper error handling
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'
import type {
  CharacterCardV3,
  TemplateEngine,
  TemplateRenderContext,
  RenderResult
} from '../../src/lib/ccv3/types'

// Mock data for testing
const mockCharacterCard: CharacterCardV3 = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Test Character',
    description: 'A test character for validation',
    personality: 'Friendly and helpful',
    scenario: 'A magical forest',
    first_mes: 'Welcome, traveler!',
    mes_example: 'The character greets warmly',
    creator: 'Test Creator',
    character_version: '1.0.0',
    alternate_greetings: ['Hello!', 'Hi there!', 'Greetings!'],
    extensions: {
      voice_id: 'voice_001',
      posture: 'standing'
    }
  }
}

const mockChatContext = {
  userName: 'Player One',
  userDescription: 'A brave adventurer',
  recentMessages: [
    { role: 'user', content: 'What do you see?' },
    { role: 'assistant', content: 'I see a winding path ahead.' }
  ],
  turnCount: 5
}

const basicTemplate = `
Name: {{name}}
Description: {{description}}
Personality: {{personality}}
Scenario: {{scenario}}
{{#if first_mes}}
First Message: {{first_mes}}
{{/if}}
`

const filteredTemplate = `
User: {{user.name}}
Character: {{name | capitalize}}
Description: {{description | truncate(50)}}
`

describe('Template Engine Contract', () => {
  let templateEngine: TemplateEngine

  beforeAll(async () => {
    // Import the template engine implementation
    // This will be implemented in T035-T036
    const { CCV3TemplateEngine } = await import('../../src/lib/ccv3/template/engine')
    templateEngine = new CCV3TemplateEngine()
  })

  describe('Basic Template Rendering', () => {
    it('should render basic template with character data', async () => {
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(basicTemplate, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Name: Test Character')
      expect(result.output).toContain('Description: A test character for validation')
      expect(result.output).toContain('Personality: Friendly and helpful')
      expect(result.output).toContain('Scenario: A magical forest')
      expect(result.output).toContain('First Message: Welcome, traveler!')
    })

    it('should handle templates with missing optional fields', async () => {
      const minimalCard = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          first_mes: undefined
        }
      }

      const context: TemplateRenderContext = {
        character: minimalCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(basicTemplate, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Name: Test Character')
      expect(result.output).toContain('Description: A test character for validation')
    })
  })

  describe('Custom Filter Support', () => {
    it('should apply capitalize filter', async () => {
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(filteredTemplate, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Character: Test Character')
    })

    it('should apply truncate filter', async () => {
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(filteredTemplate, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Description: A test character for validation')
    })

    it('should handle multiple filters in chain', async () => {
      const template = '{{description | truncate(20) | capitalize}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output.trim()).toBe('A test character...')
    })
  })

  describe('Chat Context Injection', () => {
    it('should inject user data into template', async () => {
      const template = 'User: {{user.name}} - {{user.description}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('User: Player One')
      expect(result.output).toContain('A brave adventurer')
    })

    it('should inject turn count into template', async () => {
      const template = 'Turn: {{turn_count}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Turn: 5')
    })

    it('should access recent messages', async () => {
      const template = 'Last user message: {{chat.recentMessages[0].content}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Last user message: What do you see?')
    })
  })

  describe('Template Caching', () => {
    it('should cache compiled templates for performance', async () => {
      const template = '{{name}} says hello'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      // Render the same template twice
      const startTime1 = Date.now()
      const result1 = await templateEngine.render(template, context)
      const time1 = Date.now() - startTime1

      const startTime2 = Date.now()
      const result2 = await templateEngine.render(template, context)
      const time2 = Date.now() - startTime2

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result1.output).toBe(result2.output)
      // Second render should be faster (cached)
      expect(time2).toBeLessThan(time1)
    })

    it('should support custom cache key', async () => {
      const template = '{{name}}'
      const cacheKey = 'custom-key-123'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context, { cacheKey })

      expect(result.success).toBe(true)
      expect(result.output).toContain('Test Character')
    })
  })

  describe('Error Handling', () => {
    it('should handle template compilation errors', async () => {
      const invalidTemplate = '{{name} // Missing closing brace'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(invalidTemplate, context)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.length).toBeGreaterThan(0)
    })

    it('should handle missing template variables', async () => {
      const template = '{{nonexistentField}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      // Should render empty string for missing variable
      expect(result.output).toBe('')
    })

    it('should provide detailed error messages', async () => {
      const invalidTemplate = '{{invalid | filterThatDoesNotExist}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(invalidTemplate, context)

      expect(result.success).toBe(false)
      if (result.errors) {
        result.errors.forEach(error => {
          expect(error.message).toBeDefined()
          expect(error.code).toBeDefined()
        })
      }
    })
  })

  describe('Performance Requirements', () => {
    it('should render template within 100ms', async () => {
      const template = `
{{name}}
{{description}}
{{personality}}
{{scenario}}
{{#each alternate_greetings}}
- {{this}}
{{/each}}
      `.trim()

      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const startTime = Date.now()
      const result = await templateEngine.render(template, context)
      const renderTime = Date.now() - startTime

      expect(result.success).toBe(true)
      expect(renderTime).toBeLessThan(100)
    })

    it('should handle large templates efficiently', async () => {
      const largeTemplate = Array(100).fill('{{name}}').join('\n')
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const startTime = Date.now()
      const result = await templateEngine.render(largeTemplate, context)
      const renderTime = Date.now() - startTime

      expect(result.success).toBe(true)
      expect(renderTime).toBeLessThan(200)
    })
  })

  describe('Custom Variables', () => {
    it('should accept custom variables in context', async () => {
      const template = 'Custom: {{custom_var}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {
          custom_var: 'custom_value'
        }
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Custom: custom_value')
    })
  })

  describe('Metadata', () => {
    it('should return render metadata', async () => {
      const template = '{{name}}'
      const context: TemplateRenderContext = {
        character: mockCharacterCard,
        chat: mockChatContext,
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.metadata).toBeDefined()
      expect(result.metadata?.renderTime).toBeDefined()
      expect(result.metadata?.templateSize).toBeDefined()
    })
  })
})
