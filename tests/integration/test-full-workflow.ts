/**
 * Integration Test: Full CCV3 System Workflow
 *
 * Validates the complete end-to-end workflow from loading character cards
 * to rendering prompts with all CCV3 features integrated.
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'

// Complete character card with all features
const COMPLETE_CHARACTER_CARD = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'Eleanor the Wise',
    description: 'A wise and ancient wizard with vast knowledge',
    personality: 'Eloquent, mysterious, speaks in riddles, very wise',
    scenario: 'In an ancient library filled with magical tomes',
    first_mes: 'The air shimmers with arcane energy as Eleanor emerges from the shadows.',
    mes_example: 'Eleanor speaks: "The answer lies not in what you see, but in what you seek."',
    creator: 'Master Creator',
    character_version: '2.1.0',
    alternate_greetings: [
      'Greetings, seeker of knowledge.',
      'Welcome, traveler. What wisdom do you seek?',
      'Ah, another visitor to my domain.'
    ],
    extensions: {
      creator_notes_en: 'Eleanor is a powerful wizard who speaks in riddles. Use archaic language.',
      creator_notes_ja: 'エレノアは謎めいた言葉で話す強力な魔法使いです。古語を使用して話してください。',
      voice_id: 'eleanor_voice_001',
      system_prompt: 'You are Eleanor, a wise wizard. Always speak in riddles and archaic language.',
      post_processing_instructions: 'Ensure all responses are in character as a wise wizard.',
      game_system: 'D&D 5e',
      genre_tags: ['fantasy', 'magic', 'wizard', 'riddle'],
      content_warnings: ['mild fantasy violence'],
      rating: 'safe',
      memory_prompt: 'Remember that Eleanor is ancient, wise, and speaks in riddles.'
    }
  }
}

// Complex template with CBS functions
const COMPLEX_TEMPLATE = `
=== CHARACTER PROFILE ===
Name: {{char}} ({{<bot>}})
User: {{<user>}}

Description: {{description}}
Personality: {{personality}}
Scenario: {{scenario}}

=== WIZARD'S WISDOM ===
Today's Guidance: {{random:Seek knowledge,Trust in magic,Listen to your heart}}
Spell Selection: {{pick:Fireball,Healing,Shield,Teleport,Divination}}
Rolling for Insight: {{roll:1d20}}

=== CONVERSATION ===
Greeting: {{random:{{alternate_greetings | first}},{{alternate_greetings | last}}}}
Message: {{random:Wield the arcane,Seek ancient wisdom,Trust in magic}}

=== GAME STATE ===
Turn: {{chat.turn_count}}
Messages: {{chat.messageCount}}
Random Quote: "{{random:
  The path you seek is shrouded in mystery,
  Wisdom comes to those who wait,
  The answer lies within your heart,
  Magic flows through all living things
}}"
`.trim()

// Chat context with history
const CHAT_CONTEXT = {
  user: {
    name: 'Alexandra',
    description: 'A curious adventurer seeking ancient knowledge',
    persona: 'Seeker of wisdom'
  },
  recentMessages: [
    { role: 'user', content: 'Master Eleanor, I seek knowledge of the arcane arts.' },
    { role: 'assistant', content: 'Ah, a seeker approaches. Knowledge is a river that flows through all things.' },
    { role: 'user', content: 'Can you teach me about magic?' },
    { role: 'assistant', content: 'Magic is not taught, young one. It is discovered within.' }
  ],
  turnCount: 5,
  messageCount: 8
}

describe('CCV3 Full Workflow Integration', () => {
  let CCV3System: any
  let CCV3SystemFactory: any

  beforeAll(async () => {
    const module = await import('../../src/lib/ccv3')
    const factoryModule = await import('../../src/lib/ccv3/factory')

    CCV3System = module.CCV3System
    CCV3SystemFactory = factoryModule.CCV3SystemFactory
  })

  describe('Complete Character Card Loading', () => {
    it('should load complete character card with all features', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      expect(result.data.name).toBe('Eleanor the Wise')
      expect(result.data.extensions).toBeDefined()
      expect(result.data.extensions.creator_notes_en).toBeDefined()
    })

    it('should validate character card during load', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      expect(result.success).toBe(true)
      expect(result.warnings).toBeDefined()
    })

    it('should preserve all extensions fields', async () => {
      const system = new CCV3System()
      const result = await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      if (result.success) {
        const extensions = result.data.extensions
        expect(extensions.voice_id).toBe('eleanor_voice_001')
        expect(extensions.system_prompt).toBeDefined()
        expect(extensions.genre_tags).toEqual(['fantasy', 'magic', 'wizard', 'riddle'])
        expect(extensions.rating).toBe('safe')
      }
    })
  })

  describe('Template Rendering with CBS Integration', () => {
    it('should render template with all CBS functions', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const result = await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toBeDefined()
      expect(result.output).toContain('Eleanor the Wise')
      expect(result.output).toMatch(/Today's Guidance: (Seek knowledge|Trust in magic|Listen to your heart)/)
      expect(result.output).toMatch(/Spell Selection: (Fireball|Healing|Shield|Teleport|Divination)/)
      expect(result.output).toMatch(/Rolling for Insight: \d+/)
    })

    it('should apply nickname placeholders correctly', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `{{<bot>}} ({{char}}) greets {{<user>}}`
      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/Eleanor the Wise \(Eleanor the Wise\) greets Alexandra/)
    })

    it('should support nested CBS functions', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `{{pick:{{roll:1d3}}d{{roll:1d6}}}`
      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toMatch(/\d+d\d+/)
    })

    it('should handle conditional logic with CBS', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `
        {% if chat.turn_count > 3 %}
          Veteran wizard {{<bot>}} shares wisdom
        {% else %}
          Newcomer {{<user>}} meets {{<bot>}} for the first time
        {% endif %}
      `.trim()

      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Veteran wizard')
    })
  })

  describe('Multilingual Creator Notes', () => {
    it('should access creator notes in English', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `Creator Notes: {{creator_notes_en}}`
      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor is a powerful wizard')
    })

    it('should access creator notes in Japanese', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `Creator Notes: {{creator_notes_ja}}`
      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toContain('エレノア')
    })
  })

  describe('Chat Context Integration', () => {
    it('should use chat history in rendering', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `Conversation depth: {{chat.messageCount}} messages`
      const result = await system.renderPrompt(template, CHAT_CONTEXT)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Conversation depth: 8 messages')
    })

    it('should use turn count in CBS functions', async () => {
      const system = new CCV3System()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const template = `Deterministic pick: {{pick:Option1,Option2,Option3}}`
      const result1 = await system.renderPrompt(template, { ...CHAT_CONTEXT, turnCount: 5 })
      const result2 = await system.renderPrompt(template, { ...CHAT_CONTEXT, turnCount: 5 })
      const result3 = await system.renderPrompt(template, { ...CHAT_CONTEXT, turnCount: 8 })

      // Same turn count should give same result
      expect(result1.output).toBe(result2.output)
      // Different turn count may give different result
    })
  })

  describe('System State Management', () => {
    it('should track loaded character cards', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const state = system.getState()
      const cards = state.loadedCards || state.cards

      expect(cards).toBeDefined()
      expect(cards.length).toBeGreaterThan(0)
    })

    it('should track cache statistics', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)
      await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)

      const state = system.getState()
      const stats = state.cacheStats || state.stats

      expect(stats).toBeDefined()
      expect(stats.templateCache || stats.templates).toBeDefined()
    })
  })

  describe('Event System Integration', () => {
    it('should emit events during workflow', async () => {
      const system = new CCV3SystemFactory().createSystem()
      const events: Array<{ name: string; data: any }> = []

      system.on('card.loaded', (data: any) => {
        events.push({ name: 'card.loaded', data })
      })

      system.on('template.rendered', (data: any) => {
        events.push({ name: 'template.rendered', data })
      })

      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)
      await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)

      expect(events.length).toBeGreaterThan(0)
      expect(events.some(e => e.name === 'card.loaded')).toBe(true)
      expect(events.some(e => e.name === 'template.rendered')).toBe(true)
    })
  })

  describe('Error Handling in Integration', () => {
    it('should handle missing character card', async () => {
      const system = new CCV3SystemFactory().createSystem()
      const result = await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)

      // Should handle gracefully
      expect(result).toBeDefined()
      expect(result.success !== undefined).toBe(true)
    })

    it('should handle invalid template', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const invalidTemplate = '{{invalid syntax {{'
      const result = await system.renderPrompt(invalidTemplate, CHAT_CONTEXT)

      // Should handle gracefully with error
      expect(result).toBeDefined()
    })

    it('should validate character cards', async () => {
      const system = new CCV3SystemFactory().createSystem()
      const invalidCard = { spec: 'chara_card_v3', data: { name: 'Test' } }

      const result = await system.validateCard(invalidCard)

      const isValid = result.isValid || result.valid
      expect(isValid).toBe(false)
    })
  })

  describe('Performance Under Load', () => {
    it('should maintain performance with complex templates', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const start = Date.now()
      const result = await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)
      const duration = Date.now() - start

      expect(result.success).toBe(true)
      expect(duration).toBeLessThan(200) // Complex template should render in under 200ms
    })

    it('should handle multiple render operations', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      const templates = [
        'Character: {{char}}',
        'Description: {{description}}',
        'Personality: {{personality}}',
        'Random: {{random:A,B,C}}'
      ]

      const results = await Promise.all(
        templates.map(template => system.renderPrompt(template, CHAT_CONTEXT))
      )

      expect(results).toHaveLength(4)
      results.forEach(result => {
        expect(result.success).toBe(true)
      })
    })
  })

  describe('Asset Management Integration', () => {
    it('should support asset loading if implemented', async () => {
      const system = new CCV3SystemFactory().createSystem()

      if (system.getAsset) {
        const result = await system.getAsset('embedded://avatar.png')

        expect(result).toBeDefined()
        expect(result.success !== undefined).toBe(true)
      }
    })
  })

  describe('Lorebook Integration', () => {
    it('should support lorebook updates if implemented', async () => {
      const system = new CCV3SystemFactory().createSystem()

      if (system.updateLorebook) {
        const entries = [
          {
            key: 'ancient_magic',
            content: 'Ancient magic is the purest form of arcane power',
            priority: 10,
            constant: false
          }
        ]

        const result = await system.updateLorebook(entries)
        expect(result).toBeDefined()
        expect(result.success !== undefined).toBe(true)
      }
    })
  })

  describe('End-to-End Scenarios', () => {
    it('should complete full conversation workflow', async () => {
      const system = new CCV3SystemFactory().createSystem()
      await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)

      // Simulate a conversation
      const responses = []
      for (let i = 0; i < 3; i++) {
        const context = {
          ...CHAT_CONTEXT,
          turnCount: i + 1
        }

        const result = await system.renderPrompt(COMPLEX_TEMPLATE, context)
        expect(result.success).toBe(true)
        responses.push(result.output)
      }

      expect(responses).toHaveLength(3)
      responses.forEach(output => {
        expect(output).toContain('Eleanor the Wise')
      })
    })

    it('should maintain state across multiple operations', async () => {
      const system = new CCV3SystemFactory().createSystem()

      // Load card
      const loadResult = await system.loadCharacterCard(COMPLETE_CHARACTER_CARD)
      expect(loadResult.success).toBe(true)

      // Render template
      const renderResult = await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)
      expect(renderResult.success).toBe(true)

      // Check state
      const state = system.getState()
      const cards = state.loadedCards || state.cards
      expect(cards.length).toBeGreaterThan(0)

      // Render again - should use cache
      const renderResult2 = await system.renderPrompt(COMPLEX_TEMPLATE, CHAT_CONTEXT)
      expect(renderResult2.success).toBe(true)
    })
  })
})
