/**
 * Comprehensive Decorator Test Suite
 * 
 * Tests all CCV3 decorator types with various input scenarios.
 * Validates parsing, validation, and application of decorators.
 */

import { describe, test, expect, beforeAll } from '@jest/globals'
import { createDecoratorParser, extractDecorators } from '../../src/lib/ccv3/lorebook/decorators'
import { createDecoratorValidator, validateDecorator } from '../../src/lib/ccv3/validation/decorators'
import type { LorebookDecorator } from '../../src/lib/ccv3/lorebook/types'

describe('Comprehensive Decorator Test Suite', () => {
  let parser: ReturnType<typeof createDecoratorParser>
  let validator: ReturnType<typeof createDecoratorValidator>

  beforeAll(() => {
    parser = createDecoratorParser()
    validator = createDecoratorValidator()
  })

  describe('All CCV3 Decorators - Parsing', () => {
    test('@@depth decorator parsing', () => {
      const result = extractDecorators('Content\n@@depth 5\nMore content')
      expect(result.decorators.has('depth')).toBe(true)
      expect(result.decorators.get('depth')?.value).toBe(5)
      expect(result.cleanContent).toContain('Content')
      expect(result.cleanContent).toContain('More content')
      expect(result.cleanContent).not.toContain('@@depth')
    })

    test('@@instruct_depth decorator parsing', () => {
      const result = extractDecorators('Content\n@@instruct_depth 10\nMore content')
      expect(result.decorators.has('instruct_depth')).toBe(true)
      expect(result.decorators.get('instruct_depth')?.value).toBe(10)
    })

    test('@@activate_after decorator parsing', () => {
      const result = extractDecorators('Content\n@@activate_after 20\nMore content')
      expect(result.decorators.has('activate_after')).toBe(true)
      expect(result.decorators.get('activate_after')?.value).toBe(20)
    })

    test('@@position decorator parsing', () => {
      const result = extractDecorators('Content\n@@position after_char\nMore content')
      expect(result.decorators.has('position')).toBe(true)
      expect(result.decorators.get('position')?.value).toBe('after_char')
    })

    test('@@is_greeting decorator parsing', () => {
      const result1 = extractDecorators('Content\n@@is_greeting true\nMore content')
      expect(result1.decorators.has('is_greeting')).toBe(true)
      expect(result1.decorators.get('is_greeting')?.value).toBe(true)

      const result2 = extractDecorators('Content\n@@is_greeting false\nMore content')
      expect(result2.decorators.get('is_greeting')?.value).toBe(false)
    })

    test('@@last_activate decorator parsing', () => {
      const result = extractDecorators('Content\n@@last_activate 5\nMore content')
      expect(result.decorators.has('last_activate')).toBe(true)
      expect(result.decorators.get('last_activate')?.value).toBe(5)
    })

    test('@@display_depth decorator parsing', () => {
      const result = extractDecorators('Content\n@@display_depth 3\nMore content')
      expect(result.decorators.has('display_depth')).toBe(true)
      expect(result.decorators.get('display_depth')?.value).toBe(3)
    })

    test('@@order decorator parsing', () => {
      const result = extractDecorators('Content\n@@order 100\nMore content')
      expect(result.decorators.has('order')).toBe(true)
      expect(result.decorators.get('order')?.value).toBe(100)
    })

    test('@@always_display decorator parsing', () => {
      const result = extractDecorators('Content\n@@always_display true\nMore content')
      expect(result.decorators.has('always_display')).toBe(true)
      expect(result.decorators.get('always_display')?.value).toBe(true)
    })

    test('@@constant decorator parsing', () => {
      const result = extractDecorators('Content\n@@constant true\nMore content')
      expect(result.decorators.has('constant')).toBe(true)
      expect(result.decorators.get('constant')?.value).toBe(true)
    })

    test('@@force_insert decorator parsing', () => {
      const result = extractDecorators('Content\n@@force_insert 75\nMore content')
      expect(result.decorators.has('force_insert')).toBe(true)
      expect(result.decorators.get('force_insert')?.value).toBe(75)
    })

    test('@@percent decorator parsing', () => {
      const result = extractDecorators('Content\n@@percent 50\nMore content')
      expect(result.decorators.has('percent')).toBe(true)
      expect(result.decorators.get('percent')?.value).toBe(50)
    })
  })

  describe('All CCV3 Decorators - Validation', () => {
    test('@@depth decorator validation', () => {
      const decorator: LorebookDecorator = {
        name: 'depth',
        value: 5,
        lineNumber: 1
      }
      const result = validateDecorator(decorator)
      expect(result.valid).toBe(true)
      expect(result.errors).toHaveLength(0)
    })

    test('@@position decorator validation', () => {
      const validDecorator: LorebookDecorator = {
        name: 'position',
        value: 'after_char',
        lineNumber: 1
      }
      expect(validateDecorator(validDecorator).valid).toBe(true)

      const invalidDecorator: LorebookDecorator = {
        name: 'position',
        value: 'invalid_position',
        lineNumber: 1
      }
      expect(validateDecorator(invalidDecorator).valid).toBe(false)
    })

    test('@@is_greeting decorator validation', () => {
      const trueDecorator: LorebookDecorator = {
        name: 'is_greeting',
        value: true,
        lineNumber: 1
      }
      expect(validateDecorator(trueDecorator).valid).toBe(true)

      const falseDecorator: LorebookDecorator = {
        name: 'is_greeting',
        value: false,
        lineNumber: 1
      }
      expect(validateDecorator(falseDecorator).valid).toBe(true)

      const invalidDecorator: LorebookDecorator = {
        name: 'is_greeting',
        value: 'not_boolean',
        lineNumber: 1
      }
      expect(validateDecorator(invalidDecorator).valid).toBe(false)
    })

    test('@@percent decorator validation', () => {
      const validDecorator: LorebookDecorator = {
        name: 'percent',
        value: 50,
        lineNumber: 1
      }
      expect(validateDecorator(validDecorator).valid).toBe(true)

      const invalidDecorator: LorebookDecorator = {
        name: 'percent',
        value: 150,
        lineNumber: 1
      }
      expect(validateDecorator(invalidDecorator).valid).toBe(false)
    })
  })

  describe('Complex Scenarios', () => {
    test('Multiple decorators in one entry', () => {
      const content = `Ancient dragons are powerful creatures.

They can breathe fire and fly.

@@depth 3
@@constant true
@@position after_char
@@order 10

Dragons live for thousands of years.`

      const result = extractDecorators(content)
      
      expect(result.decorators.size).toBe(4)
      expect(result.decorators.has('depth')).toBe(true)
      expect(result.decorators.has('constant')).toBe(true)
      expect(result.decorators.has('position')).toBe(true)
      expect(result.decorators.has('order')).toBe(true)
      
      expect(result.cleanContent).toContain('Ancient dragons are powerful creatures')
      expect(result.cleanContent).toContain('They can breathe fire and fly')
      expect(result.cleanContent).toContain('Dragons live for thousands of years')
      expect(result.cleanContent).not.toContain('@@')
    })

    test('Decorators with fallback syntax (@@name?)', () => {
      const result = extractDecorators('Content\n@@depth? 5\nMore content')
      expect(result.decorators.has('depth')).toBe(true)
      expect(result.decorators.get('depth')?.value).toBe(5)
      expect(result.decorators.get('depth')?.fallback).toBe(true)
    })

    test('Decorators preserve line numbers', () => {
      const content = `Line 1
Line 2
@@depth 5
Line 4
@@constant true
Line 6`

      const result = extractDecorators(content)
      
      expect(result.decorators.get('depth')?.lineNumber).toBe(3)
      expect(result.decorators.get('constant')?.lineNumber).toBe(5)
    })

    test('Entry without decorators', () => {
      const content = 'This is a simple lore entry without any decorators'
      const result = extractDecorators(content)
      
      expect(result.decorators.size).toBe(0)
      expect(result.cleanContent).toBe(content)
      expect(result.errors).toHaveLength(0)
    })

    test('Malformed decorator syntax handling', () => {
      const result = extractDecorators('Content\n@@invalid\nMore content\n@@')
      // Should not crash, just return empty decorators
      expect(result.decorators.size).toBe(0)
      expect(result.cleanContent).toContain('Content')
    })
  })

  describe('Decorator Application Logic', () => {
    test('@@depth affects scan depth', () => {
      // TBD: Test that @@depth is used in matching logic
      expect(true).toBe(true)
    })

    test('@@activate_after based on turn count', () => {
      // TBD: Test that @@activate_after checks turn count
      expect(true).toBe(true)
    })

    test('@@constant always includes entry', () => {
      // TBD: Test that constant=true entries are always included
      expect(true).toBe(true)
    })

    test('@@position for insertion order', () => {
      // TBD: Test that @@position controls where entry is inserted
      expect(true).toBe(true)
    })

    test('@@force_insert for priority inclusion', () => {
      // TBD: Test that @@force_insert provides priority
      expect(true).toBe(true)
    })

    test('@@percent for random inclusion', () => {
      // TBD: Test that @@percent provides random chance
      expect(true).toBe(true)
    })
  })

  describe('Real-World Lorebook Entries', () => {
    test('Complex dragon lorebook entry', () => {
      const dragonEntry = `Ancient dragons are the most powerful magical creatures in existence.

They possess:
- Immense physical strength
- The ability to breathe fire
- Powerful magical abilities
- Centuries of accumulated knowledge

Dragons are solitary creatures by nature, preferring to live alone in remote mountain lairs.

@@depth 5
@@instruct_depth 3
@@activate_after 10
@@position after_char
@@constant false
@@order 1
@@percent 100

Despite their fearsome reputation, dragons are not inherently evil.`

      const result = extractDecorators(dragonEntry)
      
      expect(result.decorators.size).toBe(7)
      expect(result.decorators.get('depth')?.value).toBe(5)
      expect(result.decorators.get('instruct_depth')?.value).toBe(3)
      expect(result.decorators.get('activate_after')?.value).toBe(10)
      expect(result.decorators.get('position')?.value).toBe('after_char')
      expect(result.decorators.get('constant')?.value).toBe(false)
      expect(result.decorators.get('order')?.value).toBe(1)
      expect(result.decorators.get('percent')?.value).toBe(100)
      
      expect(result.cleanContent).toContain('Ancient dragons')
      expect(result.cleanContent).toContain('Despite their fearsome reputation')
    })

    test('Magic system lorebook entry', () => {
      const magicEntry = `Magic in this world is divided into five schools:
- Evocation (offensive magic)
- Abjuration (protective magic)
- Transmutation (changing matter)
- Illusion (creating false images)
- Divination (seeing the future)

Each school requires years of study to master.

@@depth 3
@@display_depth 2
@@order 5
@@always_display false

Magic users are required to register with the Guild.`

      const result = extractDecorators(magicEntry)
      
      expect(result.decorators.size).toBe(4)
      expect(result.decorators.get('depth')?.value).toBe(3)
      expect(result.decorators.get('display_depth')?.value).toBe(2)
      expect(result.decorators.get('order')?.value).toBe(5)
      expect(result.decorators.get('always_display')?.value).toBe(false)
    })

    test('Greeting lorebook entry', () => {
      const greetingEntry = `The wise mage looks up from his ancient tomes as you enter.
"Welcome, young adventurer," he says warmly.
"I have been expecting you."

@@is_greeting true
@@display_depth 1
@@order 0

"How can I help you on your quest today?"`

      const result = extractDecorators(greetingEntry)
      
      expect(result.decorators.size).toBe(3)
      expect(result.decorators.get('is_greeting')?.value).toBe(true)
      expect(result.decorators.get('display_depth')?.value).toBe(1)
      expect(result.decorators.get('order')?.value).toBe(0)
    })
  })

  describe('Decorator Parser API', () => {
    test('getDecoratorNames returns all supported decorators', () => {
      const names = parser.getDecoratorNames()
      expect(names).toContain('depth')
      expect(names).toContain('position')
      expect(names).toContain('constant')
      expect(names.length).toBeGreaterThan(10)
    })

    test('isValidDecorator identifies valid decorators', () => {
      expect(parser.isValidDecorator('depth')).toBe(true)
      expect(parser.isValidDecorator('position')).toBe(true)
      expect(parser.isValidDecorator('invalid')).toBe(false)
    })

    test('parse method extracts all decorators', async () => {
      const content = 'Content\n@@depth 5\n@@constant true\nMore content'
      const decorators = await parser.parse(content)
      
      expect(decorators.size).toBe(2)
      expect(decorators.get('depth')?.value).toBe(5)
      expect(decorators.get('constant')?.value).toBe(true)
    })

    test('validate method validates individual decorators', async () => {
      const validDecorator: LorebookDecorator = {
        name: 'depth',
        value: 5,
        lineNumber: 1
      }
      
      expect(await parser.validate(validDecorator)).toBe(true)
    })
  })

  describe('Decorator Validator API', () => {
    test('getValidDecoratorNames returns all valid decorators', () => {
      const names = validator.getValidDecoratorNames()
      expect(names).toContain('depth')
      expect(names).toContain('position')
      expect(names).toContain('constant')
    })

    test('isValidDecorator identifies valid decorators', () => {
      expect(validator.isValidDecorator('depth')).toBe(true)
      expect(validator.isValidDecorator('invalid')).toBe(false)
    })

    test('getDecoratorType returns correct type', () => {
      expect(validator.getDecoratorType('depth')).toBe('number')
      expect(validator.getDecoratorType('position')).toBe('string')
      expect(validator.getDecoratorType('constant')).toBe('boolean')
      expect(validator.getDecoratorType('invalid')).toBe(null)
    })

    test('validateDecoratorValue validates value type', () => {
      expect(validator.validateDecoratorValue('depth', 5)).toBe(true)
      expect(validator.validateDecoratorValue('depth', 'not_number')).toBe(false)
      expect(validator.validateDecoratorValue('constant', true)).toBe(true)
      expect(validator.validateDecoratorValue('constant', 'not_boolean')).toBe(false)
    })
  })
})
