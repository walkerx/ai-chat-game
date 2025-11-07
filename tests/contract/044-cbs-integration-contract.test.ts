/**
 * Contract Test: CBS Features Integration
 *
 * Validates end-to-end integration of all CBS (Curly Braced Syntaxes) features:
 * - Full template rendering pipeline (Nunjucks → CBS Extension → Output)
 * - Multiple CBS functions working together in complex templates
 * - CBS functions with character card data, chat context, and variables
 * - Performance and reliability under realistic workloads
 * - Error handling and edge cases in integrated system
 * - Special nickname placeholders with CBS functions
 */

import { describe, it, expect, beforeAll } from '@jest/globals'
import type { CharacterCardV3 } from '../../src/lib/ccv3/types'

const mockCharacterCard: CharacterCardV3 = {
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
      favorite_spell: 'Mystical Shield',
      magical_ability: 'Divination',
      alignment: 'Lawful Good',
      creator_notes_en: 'Eleanor is a powerful wizard who speaks in riddles. Use archaic language.',
      creator_notes_ja: 'エレノアは謎めいた言葉で話す強力な魔法使いです。古語を使用して話してください。'
    }
  }
}

const mockUser = {
  name: 'Alexandra',
  description: 'A curious adventurer seeking ancient knowledge'
}

describe('CBS Integration Contract', () => {
  let templateEngine: any

  beforeAll(async () => {
    const { CCV3TemplateEngine } = await import('../../src/lib/ccv3/template/engine')
    templateEngine = new CCV3TemplateEngine()
  })

  describe('Full Template Rendering Pipeline', () => {
    it('should render template with character data and CBS functions', async () => {
      const template = `
        Character: {{name}}
        Description: {{description}}
        Personality: {{personality}}
        Eleanor says: {{random:Hello,Greetings,Welcome}}, {{user}}!
        Today's spell: {{favorite_spell}}
        The wizard {{<Eleanor>}} uses {{pick:mystical,arcane,divine}} magic.
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [
            { role: 'user', content: 'What can you teach me?' },
            { role: 'assistant', content: 'I can teach you the ways of magic.' }
          ],
          turnCount: 5,
          messageCount: 10
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Character: Eleanor the Wise')
      expect(result.output).toContain('Eleanor says:')
      expect(result.output).toMatch(/Eleanor says: (Hello|Greetings|Welcome), Alexandra!/)
      expect(result.output).toContain('Today\'s spell: Mystical Shield')
      expect(result.output).toMatch(/The wizard Eleanor the Wise uses (mystical|arcane|divine) magic\./)
    })

    it('should handle complex template with multiple CBS functions', async () => {
      const template = `
        {{char}} the wizard speaks:
        "{{random:Wisdom is the light,Knowledge is power,The arcane flows through all}}"

        Rolling for spell power: {{roll:1d20}}
        Choosing spell: {{pick:Fireball,Healing,Shield,Teleport}}

        Turn {{chat.turn_count}}: {{user}} encounters {{char}}
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 3
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor the Wise the wizard speaks:')
      expect(result.output).toMatch(/"(Wisdom is the light|Knowledge is power|The arcane flows through all)"/)
      expect(result.output).toMatch(/Rolling for spell power: \d+/)
      expect(result.output).toMatch(/Choosing spell: (Fireball|Healing|Shield|Teleport)/)
      expect(result.output).toMatch(/Turn 3: Alexandra encounters Eleanor the Wise/)
    })

    it('should work with chat history and lorebook', async () => {
      const template = `
        Context: You are {{char}}, a wise wizard.
        User: {{user.name}} has asked about magic.
        Recent: {{chat.recentMessages | length}} messages in conversation.
        Alts: {{alternate_greetings | join(", ")}}
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [
            { role: 'user', content: 'Tell me about magic' },
            { role: 'assistant', content: 'Magic is the art of bending reality.' },
            { role: 'user', content: 'How do I learn it?' }
          ],
          turnCount: 7,
          messageCount: 15
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Context: You are Eleanor the Wise, a wise wizard.')
      expect(result.output).toContain('User: Alexandra has asked about magic.')
      expect(result.output).toContain('Recent: 3 messages in conversation.')
      expect(result.output).toContain('Alts: Greetings, seeker of knowledge.')
    })
  })

  describe('CBS Functions Combination', () => {
    it('should combine nickname placeholders with CBS functions', async () => {
      const template = `
        {{<bot>}} ({{char}}) rolls dice: {{roll:2d6}} + {{roll:1d4}}
        Random greeting: {{random:Wise {{<user>}},Greetings {{<Alexandra>}},Hello there}}
        {{<Eleanor>}} picks: {{pick:magic,wisdom,mysteries}}
      `.trim()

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
      expect(result.output).toMatch(/Eleanor the Wise \(Eleanor the Wise\) rolls dice: \d+ \+ \d+/)
      expect(result.output).toMatch(/Random greeting: (Wise Alexandra|Greetings Alexandra|Hello there)/)
      expect(result.output).toMatch(/Eleanor the Wise picks: (magic|wisdom|mysteries)/)
    })

    it('should use CBS functions with conditional logic', async () => {
      const template = `
        {% if chat.turn_count > 5 %}
          Veteran wizard {{<bot>}} says: "You've come far, {{user}}."
        {% else %}
          Newcomer {{<user>}} meets {{char}} for the first time.
        {% endif %}
        Special: {{roll:1d100}} - {{<bot>}}'s wisdom level
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 10
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Veteran wizard Eleanor the Wise says:')
      expect(result.output).toContain('You\'ve come far, Alexandra.')
      expect(result.output).toMatch(/Special: \d+ - Eleanor the Wise's wisdom level/)
    })

    it('should handle nested CBS functions', async () => {
      const template = `
        {{<bot>}}'s daily spell: {{pick:{{roll:1d3}}d{{roll:1d6}}}}
        Mystical number: {{roll:1d{{random:4,6,8}}}}
      `.trim()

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
      expect(result.output).toMatch(/Eleanor the Wise's daily spell: \d+d\d+/)
      expect(result.output).toMatch(/Mystical number: \d+/)
    })
  })

  describe('Performance Under Load', () => {
    it('should maintain performance with many CBS function calls', async () => {
      const template = `
        {{char}} cast spells:
        {{1}}: {{roll:1d20}} - {{pick:Fireball,Ice Blast,Lightning}}
        {{2}}: {{roll:1d20}} - {{pick:Heal,Shield,Teleport}}
        {{3}}: {{roll:1d20}} - {{pick:Divination,Enchant,Transmute}}
        {{4}}: {{roll:1d20}} - {{pick:Summon,Invisibility,Strength}}
        {{5}}: {{roll:1d20}} - {{pick:Protection,Reveal,Control}}
        Random quote: "{{random:Wield the arcane,Seek ancient wisdom,Trust in magic}}"
      `.trim()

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
      expect(renderTime).toBeLessThan(100)
      expect(result.output).toMatch(/\d+: \d+ -/)
    })

    it('should handle concurrent CBS operations efficiently', async () => {
      const template = `
        Multiple rolls: {{roll:1d20}} {{roll:1d20}} {{roll:1d20}} {{roll:1d20}} {{roll:1d20}}
        Multiple picks: {{pick:A,B,C}} {{pick:X,Y,Z}} {{pick:1,2,3}}
        Multiple randoms: {{random:H1,H2}} {{random:W1,W2}} {{random:M1,M2}}
      `.trim()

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
      expect((result.output.match(/\d+/g) || []).length).toBe(5)
    })
  })

  describe('Error Handling in Integration', () => {
    it('should handle invalid CBS function gracefully', async () => {
      const template = `
        Valid: {{roll:1d6}}
        Invalid: {{invalid_function:notfound}}
        Valid again: {{random:A,B,C}}
      `.trim()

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
      expect(result.output).toContain('Valid:')
      expect(result.output).toContain('Valid again:')
    })

    it('should handle missing variables in CBS functions', async () => {
      const template = `
        Character: {{char}}
        Random: {{random:{{undefined_var}}}}
        Pick: {{pick:{{missing_field}}}}
      `.trim()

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
      expect(result.output).toContain('Character: Eleanor the Wise')
    })

    it('should handle malformed CBS syntax', async () => {
      const template = `
        {{roll:1d6}
        {{roll 1d6}}
        {{roll::}}
        {{roll:d6}}
        Valid: {{random:A,B,C}}
      `.trim()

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
      expect(result.output).toContain('Valid:')
    })
  })

  describe('Real-World Scenarios', () => {
    it('should handle complete character card with CBS', async () => {
      const template = `
        === CHARACTER PROFILE ===
        Name: {{char}} ({{<bot>}})
        User: {{<user>}}

        Description: {{description}}
        Personality: {{personality}}

        === GAME MECHANICS ===
        Spell Power: {{roll:3d6}}
        Wisdom: {{roll:1d20 + 5}}
        Random Ability: {{pick:Divination,Illusion,Healing,Protective Magic}}

        === INTERACTION ===
        Greeting: {{random:{{alternate_greetings | first}},{{alternate_greetings | last}}}}
        Special Message: "{{random:{{personality | truncate:20}}...}}"

        === CREATOR NOTES ===
        English: {{creator_notes_en}}
        Japanese: {{creator_notes_ja}}
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [
            { role: 'user', content: 'I seek knowledge' },
            { role: 'assistant', content: 'Knowledge is the greatest treasure.' }
          ],
          turnCount: 2,
          messageCount: 4
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('=== CHARACTER PROFILE ===')
      expect(result.output).toContain('Name: Eleanor the Wise (Eleanor the Wise)')
      expect(result.output).toContain('User: Alexandra')
      expect(result.output).toContain('Description: A wise and ancient wizard')
      expect(result.output).toContain('=== GAME MECHANICS ===')
      expect(result.output).toMatch(/Spell Power: \d+/)
      expect(result.output).toMatch(/Wisdom: \d+/)
      expect(result.output).toMatch(/Random Ability: (Divination|Illusion|Healing|Protective Magic)/)
    })

    it('should generate dynamic game content', async () => {
      const template = `
        {{<bot>}} the Wizard's Turn {{chat.turn_count}}

        {{<user>}} approaches with: {{random:curiosity,determination,desperation}}

        {{<bot>}} responds with {{pick:an ancient riddle,a cryptic warning,a mystical vision}}:
        "{{random:
          The path you seek is shrouded in mystery,
          Wisdom comes to those who wait,
          The answer lies within your heart,
          Magic flows through all living things
        }}"

        Rolling for interaction: {{roll:1d20}} (Difficulty: 15)
        {% if chat.turn_count < 5 %}
        [Tutorial Mode] - {{<bot>}} speaks slowly and clearly.
        {% endif %}
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 3
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor the Wise the Wizard\'s Turn 3')
      expect(result.output).toMatch(/Eleanor the Wise responds with (an ancient riddle|a cryptic warning|a mystical vision):/)
      expect(result.output).toMatch(/Rolling for interaction: \d+ \(Difficulty: 15\)/)
      expect(result.output).toContain('[Tutorial Mode]')
    })

    it('should integrate with custom variables', async () => {
      const template = `
        {{char}}'s Adventure Log - Entry #{{turn_count}}

        Player: {{<user>}}
        Location: {{location | default("Ancient Library")}}
        Mood: {{mood}}

        Actions taken: {{actions | length}}
        Spells cast: {{spells_cast | default(0)}}

        Random event: {{random:{{event_type | default("mystical")}}}}
        Challenge rating: {{roll:1d{{difficulty | default(20)}}}}
      `.trim()

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 5
        },
        variables: {
          location: 'Tower of Winds',
          mood: 'Mysterious',
          actions: ['Explored', 'Investigated', 'Discovered'],
          spells_cast: 3,
          event_type: 'arcane',
          difficulty: 12
        }
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('Eleanor the Wise\'s Adventure Log - Entry #5')
      expect(result.output).toContain('Player: Alexandra')
      expect(result.output).toContain('Location: Tower of Winds')
      expect(result.output).toContain('Mood: Mysterious')
      expect(result.output).toContain('Actions taken: 3')
      expect(result.output).toMatch(/Spells cast: 3/)
      expect(result.output).toMatch(/Challenge rating: \d+/)
    })
  })

  describe('Cache and Optimization', () => {
    it('should cache templates with CBS functions', async () => {
      const template = `{{char}} says: "Hello" to {{user}}`

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      // First render
      const start1 = Date.now()
      const result1 = await templateEngine.render(template, context)
      const time1 = Date.now() - start1

      // Second render (should use cache)
      const start2 = Date.now()
      const result2 = await templateEngine.render(template, context)
      const time2 = Date.now() - start2

      expect(result1.success).toBe(true)
      expect(result2.success).toBe(true)
      expect(result2.output).toBe(result1.output)
      expect(time2).toBeLessThan(time1)

      // Check cache stats
      const cacheStats = templateEngine.getCacheStats()
      expect(cacheStats.entries).toBeGreaterThan(0)
    })

    it('should clear cache when requested', async () => {
      const template = `{{char}} test`

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      await templateEngine.render(template, context)
      templateEngine.clearCache()

      const cacheStats = templateEngine.getCacheStats()
      expect(cacheStats.entries).toBe(0)
    })
  })

  describe('Metadata and Debugging', () => {
    it('should return render metadata', async () => {
      const template = `{{char}} {{user}} {{random:A,B,C}}`

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context, {
        includeMetadata: true
      })

      expect(result.success).toBe(true)
      expect(result.metadata).toBeDefined()
      expect(result.metadata?.renderTime).toBeGreaterThanOrEqual(0)
      expect(result.metadata?.templateSize).toBe(template.length)
      expect(result.metadata?.outputSize).toBe(result.output.length)
    })

    it('should track variable access', async () => {
      const template = `{{name}} {{personality}} {{scenario}}`

      const context = {
        character: mockCharacterCard,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context, {
        includeMetadata: true
      })

      expect(result.success).toBe(true)
      expect(result.metadata?.variablesAccessed).toBeGreaterThan(0)
    })
  })
})
