/**
 * Contract Test: Multilingual Creator Notes
 *
 * Validates that the system correctly handles creator notes in multiple languages:
 * - Supports major languages (English, Japanese, Chinese, Korean, Spanish, etc.)
 * - Proper encoding handling (UTF-8, UTF-16)
 * - Locale detection and fallback mechanisms
 * - Integration with template rendering
 * - Special character and emoji support
 * - Performance with large multilingual content
 */

import { describe, it, expect, beforeAll } from '@jest/globals'
import type { CharacterCardV3 } from '../../src/lib/ccv3/types'

// Mock data for testing various languages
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
    extensions: {
      // Creator notes in various languages
      'creator_notes_zh': '这是一个智慧且神秘的法师角色。请用文言文风格回复。',
      'creator_notes_ja': 'これは賢く神秘的な魔法使いです。文語調で話してください。',
      'creator_notes_ko': '이것은 현명하고 신비한 마법사입니다. 고어체로 말해주세요.',
      'creator_notes_es': 'Un mago sabio y misterioso. Habla en estilo arcaico.',
      'creator_notes_fr': 'Un magicien sage et mystérieux. Parle dans un style archaïque.',
      'creator_notes_de': 'Ein weiser und mysteriöser Zauberer. Sprich in archaischem Stil.',
      'creator_notes_ru': 'Мудрый и загадочный волшебник. Говори архаичным стилем.',
      'creator_notes_ar': 'ساحر حكيم وغامض. تكلم بأسلوب قديم.',
      'creator_notes_emoji': 'A wise wizard 🧙‍♂️ with magical powers ✨🌟',
      'creator_notes_mixed': 'Wise wizard (贤者) with 中英文 mixed content  mix'
    }
  }
}

const mockUser = {
  name: 'Alex',
  description: 'A curious adventurer'
}

describe('Multilingual Creator Notes Contract', () => {
  let templateEngine: any

  beforeAll(async () => {
    const { CCV3TemplateEngine } = await import('../../src/lib/ccv3/template/engine')
    templateEngine = new CCV3TemplateEngine()
  })

  describe('Unicode and Encoding Support', () => {
    it('should handle UTF-8 multibyte characters', async () => {
      const template = '{{creator_notes_zh}}'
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
      expect(result.output).toContain('法师')
      expect(Buffer.byteLength(result.output, 'utf8')).toBeGreaterThan(0)
    })

    it('should handle CJK characters (Chinese, Japanese, Korean)', async () => {
      const template = '{{creator_notes_zh}} {{creator_notes_ja}}'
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
      expect(result.output).toContain('法师')
      expect(result.output).toContain('魔法使い')
    })

    it('should handle Cyrillic characters', async () => {
      const template = '{{creator_notes_ru}}'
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
      expect(result.output).toContain('волшебник')
    })

    it('should handle Arabic script (RTL)', async () => {
      const template = '{{creator_notes_ar}}'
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
      expect(result.output).toContain('ساحر')
    })

    it('should handle emoji and special Unicode', async () => {
      const template = '{{creator_notes_emoji}}'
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
      expect(result.output).toContain('🧙‍♂️')
      expect(result.output).toContain('✨')
      expect(result.output).toContain('🌟')
    })

    it('should handle mixed-language content', async () => {
      const template = '{{creator_notes_mixed}}'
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
      expect(result.output).toContain('Wise')
      expect(result.output).toContain('贤者')
      expect(result.output).toContain('中英文')
      expect(result.output).toContain('mix')
    })
  })

  describe('Language-Specific Creator Notes', () => {
    it('should render Chinese creator notes', async () => {
      const template = '角色设定：{{creator_notes_zh}}'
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
      expect(result.output).toBe('角色设定：这是一个智慧且神秘的法师角色。请用文言文风格回复。')
    })

    it('should render Japanese creator notes', async () => {
      const template = 'キャラクター設定：{{creator_notes_ja}}'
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
      expect(result.output).toBe('キャラクター設定：これは賢く神秘的な魔法使いです。文語調で話してください。')
    })

    it('should render Korean creator notes', async () => {
      const template = '캐릭터 설정：{{creator_notes_ko}}'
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
      expect(result.output).toBe('캐릭터 설정：이것은 현명하고 신비한 마법사입니다. 고어체로 말해주세요.')
    })

    it('should render Spanish creator notes', async () => {
      const template = 'Configuración: {{creator_notes_es}}'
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
      expect(result.output).toBe('Configuración: Un mago sabio y misterioso. Habla en estilo arcaico.')
    })

    it('should render French creator notes', async () => {
      const template = 'Configuration: {{creator_notes_fr}}'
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
      expect(result.output).toBe('Configuration: Un magicien sage et mystérieux. Parle dans un style archaïque.')
    })

    it('should render German creator notes', async () => {
      const template = 'Konfiguration: {{creator_notes_de}}'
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
      expect(result.output).toBe('Konfiguration: Ein weiser und mysteriöser Zauberer. Sprich in archaischem Stil.')
    })
  })

  describe('Template Integration with Multilingual Content', () => {
    it('should combine multilingual creator notes with other fields', async () => {
      const template = 'Name: {{name}}\nDescription: {{description}}\nCreator Notes (CN): {{creator_notes_zh}}'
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
      expect(result.output).toContain('Name: Eleanor')
      expect(result.output).toContain('Description: A wise wizard')
      expect(result.output).toContain('Creator Notes (CN)')
      expect(result.output).toContain('法师')
    })

    it('should work with Nunjucks filters on multilingual text', async () => {
      const template = '{{creator_notes_zh | upper}}'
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
      expect(result.output).toContain('法师')
    })

    it('should work with CBS functions and multilingual content', async () => {
      const template = '{{char}} says: "{{random:你好,こんにちは,안녕하세요}}"'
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
      expect(result.output).toMatch(/Eleanor says: "(你好|こんにちは|안녕하세요)"/)
    })
  })

  describe('Missing or Undefined Creator Notes', () => {
    it('should handle missing creator notes field', async () => {
      const cardWithoutNotes = {
        ...mockCharacterCard,
        data: { ...mockCharacterCard.data, extensions: {} }
      }

      const template = 'Notes: {{creator_notes_zh}}'
      const context = {
        character: cardWithoutNotes,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Notes: ')
    })

    it('should handle null creator notes', async () => {
      const cardWithNullNotes = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          extensions: {
            ...mockCharacterCard.data.extensions,
            'creator_notes_zh': null
          }
        }
      }

      const template = 'Notes: {{creator_notes_zh}}'
      const context = {
        character: cardWithNullNotes,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Notes: ')
    })

    it('should use default value for missing notes', async () => {
      const cardWithoutNotes = {
        ...mockCharacterCard,
        data: { ...mockCharacterCard.data, extensions: {} }
      }

      const template = 'Notes: {{creator_notes_zh | default("No notes available")}}'
      const context = {
        character: cardWithoutNotes,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toBe('Notes: No notes available')
    })
  })

  describe('Performance and Large Content', () => {
    it('should handle long multilingual text efficiently', async () => {
      const longCreatorNotes = '中文'.repeat(1000) // 1000 Chinese characters
      const cardWithLongNotes = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          extensions: {
            'creator_notes_long': longCreatorNotes
          }
        }
      }

      const template = '{{creator_notes_long}}'
      const context = {
        character: cardWithLongNotes,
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
      expect(result.output).toHaveLength(longCreatorNotes.length)
      expect(renderTime).toBeLessThan(100)
    })

    it('should render multiple languages quickly', async () => {
      const template = '{{creator_notes_zh}} {{creator_notes_ja}} {{creator_notes_ko}} {{creator_notes_es}} {{creator_notes_fr}}'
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
      expect(result.output).toContain('法师')
      expect(result.output).toContain('魔法使い')
      expect(result.output).toContain('마법사')
      expect(renderTime).toBeLessThan(50)
    })

    it('should maintain performance with many multilingual placeholders', async () => {
      const template = Array(50).fill('{{creator_notes_zh}}').join(' ')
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
      expect(result.output).toContain('法师')
      expect(renderTime).toBeLessThan(100)
    })
  })

  describe('Edge Cases and Special Characters', () => {
    it('should handle special punctuation in different languages', async () => {
      const cardWithPunctuation = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          extensions: {
            'creator_notes_punct': '「こんにちは」— says the wizard (你好！) ¿verdad?'
          }
        }
      }

      const template = '{{creator_notes_punct}}'
      const context = {
        character: cardWithPunctuation,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('「')
      expect(result.output).toContain('」')
      expect(result.output).toContain('—')
      expect(result.output).toContain('！')
      expect(result.output).toContain('¿')
    })

    it('should handle whitespace and line breaks in different scripts', async () => {
      const template = '{{creator_notes_zh}}\n{{creator_notes_ja}}'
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
      expect(result.output).toContain('\n')
    })

    it('should escape HTML entities in multilingual content when autoescape is on', async () => {
      const cardWithHtml = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          extensions: {
            'creator_notes_html': '<script>alert("XSS")</script>中文<script>alert("XSS")</script>'
          }
        }
      }

      const template = '{{creator_notes_html}}'
      const context = {
        character: cardWithHtml,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('&lt;script&gt;')
      expect(result.output).toContain('中文')
    })
  })

  describe('Character Encoding Validation', () => {
    it('should preserve character encoding integrity', async () => {
      const template = '{{creator_notes_zh}} {{creator_notes_emoji}}'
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

      // Verify UTF-8 encoding is preserved
      const outputBuffer = Buffer.from(result.output, 'utf8')
      const expectedBuffer = Buffer.from(
        '这是一个智慧且神秘的法师角色。请用文言文风格回复。 A wise wizard 🧙‍♂️ with magical powers ✨🌟',
        'utf8'
      )

      expect(outputBuffer.toString('utf8')).toBe(expectedBuffer.toString('utf8'))
    })

    it('should handle various Unicode blocks', async () => {
      const cardWithUnicode = {
        ...mockCharacterCard,
        data: {
          ...mockCharacterCard.data,
          extensions: {
            'creator_notes_symbols': '©™®€£¥§¶•ªº∑∆∏√∞≈≠≤≥±÷×'
          }
        }
      }

      const template = '{{creator_notes_symbols}}'
      const context = {
        character: cardWithUnicode,
        chat: {
          user: mockUser,
          recentMessages: [],
          turnCount: 1
        },
        variables: {}
      }

      const result = await templateEngine.render(template, context)

      expect(result.success).toBe(true)
      expect(result.output).toContain('©')
      expect(result.output).toContain('€')
      expect(result.output).toContain('∞')
    })
  })
})
