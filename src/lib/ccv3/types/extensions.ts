/**
 * CCV3 Extensions Field Type Definitions
 *
 * Defines the structure and validation for CCV3 extensions field,
 * which allows backward compatibility and extensibility for custom fields.
 */

import { z } from 'zod'

// ============================================================================
// Extension Field Types
// ============================================================================

/**
 * Base extension field value types
 */
export type ExtensionValue =
  | string
  | number
  | boolean
  | null
  | ExtensionObject
  | ExtensionArray
  | Date

/**
 * Extension object structure
 */
export interface ExtensionObject {
  [key: string]: ExtensionValue
}

/**
 * Extension array structure
 */
export interface ExtensionArray extends Array<ExtensionValue> {}

// ============================================================================
// Standard CCV3 Extension Fields
// ============================================================================

/**
 * Standard CCV3 extension field definitions
 */
export interface StandardExtensions {
  // Creator Notes (multilingual)
  creator_notes_en?: string
  creator_notes_ja?: string
  creator_notes_zh?: string
  creator_notes_ko?: string
  creator_notes_es?: string
  creator_notes_fr?: string
  creator_notes_de?: string
  creator_notes_ru?: string
  creator_notes_ar?: string

  // Character attributes
  fav?: boolean
  tags?: string[]
  description_big?: string
  personality_big?: string
  scenario_big?: string
  first_mes_big?: string
  mes_example_big?: string

  // Voice and speech
  voice_id?: string
  voice_url?: string
  tts_voice?: string
  tts_voice_id?: string

  // Chat settings
  system_prompt?: string
  post_history_instructions?: string
  spec_description?: string

  // Game-specific extensions
  game_system?: string
  genre_tags?: string[]
  content_warnings?: string[]
  rating?: 'safe' | 'suggestive' | 'nsfw'

  // Post-processing
  post_processing_instructions?: string
  memory_prompt?: string

  // Character book integration
  character_book_name?: string
  character_book_enabled?: boolean

  // Alternative descriptions
  description_note?: string
  personality_note?: string
  scenario_note?: string

  // Any additional custom fields
  [key: string]: ExtensionValue | undefined
}

// ============================================================================
// Zod Validation Schemas
// ============================================================================

/**
 * Base extension value schema
 */
export const ExtensionValueSchema: z.ZodType<ExtensionValue> = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
  z.date(),
  z.lazy(() => ExtensionObjectSchema),
  z.lazy(() => ExtensionArraySchema)
])

/**
 * Extension object schema
 */
export const ExtensionObjectSchema: z.ZodType<ExtensionObject> = z.record(
  z.string(),
  ExtensionValueSchema
)

/**
 * Extension array schema
 */
export const ExtensionArraySchema: z.ZodType<ExtensionArray> = z.array(
  ExtensionValueSchema
)

/**
 * Full extensions field schema
 */
export const ExtensionsSchema = z.record(z.string(), ExtensionValueSchema)
  .optional()
  .default({})

/**
 * Standard extensions schema with validation
 */
export const StandardExtensionsSchema: z.ZodType<StandardExtensions> = z.object({
  // Creator notes
  creator_notes_en: z.string().optional(),
  creator_notes_ja: z.string().optional(),
  creator_notes_zh: z.string().optional(),
  creator_notes_ko: z.string().optional(),
  creator_notes_es: z.string().optional(),
  creator_notes_fr: z.string().optional(),
  creator_notes_de: z.string().optional(),
  creator_notes_ru: z.string().optional(),
  creator_notes_ar: z.string().optional(),

  // Character attributes
  fav: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
  description_big: z.string().optional(),
  personality_big: z.string().optional(),
  scenario_big: z.string().optional(),
  first_mes_big: z.string().optional(),
  mes_example_big: z.string().optional(),

  // Voice and speech
  voice_id: z.string().optional(),
  voice_url: z.string().url().optional(),
  tts_voice: z.string().optional(),
  tts_voice_id: z.string().optional(),

  // Chat settings
  system_prompt: z.string().optional(),
  post_history_instructions: z.string().optional(),
  spec_description: z.string().optional(),

  // Game-specific
  game_system: z.string().optional(),
  genre_tags: z.array(z.string()).optional(),
  content_warnings: z.array(z.string()).optional(),
  rating: z.enum(['safe', 'suggestive', 'nsfw']).optional(),

  // Post-processing
  post_processing_instructions: z.string().optional(),
  memory_prompt: z.string().optional(),

  // Character book
  character_book_name: z.string().optional(),
  character_book_enabled: z.boolean().optional(),

  // Alternative descriptions
  description_note: z.string().optional(),
  personality_note: z.string().optional(),
  scenario_note: z.string().optional()
}).catchall(ExtensionValueSchema)

// ============================================================================
// Extension Field Helper Functions
// ============================================================================

/**
 * Check if an extension field exists
 */
export function hasExtension(
  extensions: StandardExtensions | undefined,
  key: string
): boolean {
  return extensions !== undefined && key in extensions
}

/**
 * Get an extension field value with type safety
 */
export function getExtension<T = ExtensionValue>(
  extensions: StandardExtensions | undefined,
  key: string
): T | undefined {
  if (!extensions || !(key in extensions)) {
    return undefined
  }
  return extensions[key] as T
}

/**
 * Set an extension field value
 */
export function setExtension<T extends ExtensionValue = ExtensionValue>(
  extensions: StandardExtensions | undefined,
  key: string,
  value: T
): StandardExtensions {
  const result = extensions || {}
  result[key] = value
  return result
}

/**
 * Get multilingual creator notes based on locale preference
 */
export function getCreatorNote(
  extensions: StandardExtensions | undefined,
  locales: string[] = ['en']
): string | undefined {
  if (!extensions) {
    return undefined
  }

  // Try each locale in order
  for (const locale of locales) {
    const note = getExtension<string>(extensions, `creator_notes_${locale}`)
    if (note) {
      return note
    }
  }

  // Fallback to English
  return extensions.creator_notes_en
}

/**
 * Get all creator notes as a record
 */
export function getAllCreatorNotes(
  extensions: StandardExtensions | undefined
): Record<string, string> {
  const result: Record<string, string> = {}
  if (!extensions) {
    return result
  }

  for (const [key, value] of Object.entries(extensions)) {
    if (key.startsWith('creator_notes_') && typeof value === 'string') {
      const locale = key.replace('creator_notes_', '')
      result[locale] = value
    }
  }

  return result
}

/**
 * Validate extensions object
 */
export function validateExtensions(
  extensions: unknown
): { success: true; data: StandardExtensions } | {
  success: false
  error: z.ZodError
} {
  const result = StandardExtensionsSchema.safeParse(extensions)
  return result as any
}

/**
 * Validate extension value
 */
export function validateExtensionValue(value: unknown): {
  success: true
  data: ExtensionValue
} | {
  success: false
  error: z.ZodError
} {
  const result = ExtensionValueSchema.safeParse(value)
  return result as any
}

/**
 * Type guard for extension object
 */
export function isExtensionObject(value: unknown): value is ExtensionObject {
  return ExtensionObjectSchema.safeParse(value).success
}

/**
 * Type guard for extension array
 */
export function isExtensionArray(value: unknown): value is ExtensionArray {
  return ExtensionArraySchema.safeParse(value).success
}

// ============================================================================
// Extension Field Definitions
// ============================================================================

/**
 * Well-known CCV3 extension fields with descriptions
 */
export const CCV3_EXTENSION_FIELDS: Record<string, {
  description: string
  type: 'string' | 'number' | 'boolean' | 'array' | 'object' | 'date'
  deprecated?: boolean
  alternatives?: string[]
}> = {
  creator_notes_en: {
    description: 'Creator notes in English',
    type: 'string'
  },
  creator_notes_ja: {
    description: 'Creator notes in Japanese',
    type: 'string'
  },
  creator_notes_zh: {
    description: 'Creator notes in Chinese',
    type: 'string'
  },
  creator_notes_ko: {
    description: 'Creator notes in Korean',
    type: 'string'
  },
  creator_notes_es: {
    description: 'Creator notes in Spanish',
    type: 'string'
  },
  creator_notes_fr: {
    description: 'Creator notes in French',
    type: 'string'
  },
  creator_notes_de: {
    description: 'Creator notes in German',
    type: 'string'
  },
  creator_notes_ru: {
    description: 'Creator notes in Russian',
    type: 'string'
  },
  creator_notes_ar: {
    description: 'Creator notes in Arabic',
    type: 'string'
  },
  fav: {
    description: 'Favorite character flag',
    type: 'boolean'
  },
  tags: {
    description: 'Character tags for categorization',
    type: 'array'
  },
  description_big: {
    description: 'Extended description (deprecated, use description field)',
    type: 'string',
    deprecated: true,
    alternatives: ['description']
  },
  personality_big: {
    description: 'Extended personality (deprecated, use personality field)',
    type: 'string',
    deprecated: true,
    alternatives: ['personality']
  },
  voice_id: {
    description: 'Voice synthesis identifier',
    type: 'string'
  },
  voice_url: {
    description: 'Voice sample URL',
    type: 'string'
  },
  system_prompt: {
    description: 'System prompt for the character',
    type: 'string'
  },
  post_history_instructions: {
    description: 'Instructions for post-processing chat history',
    type: 'string'
  },
  game_system: {
    description: 'Game system this character is designed for',
    type: 'string'
  },
  genre_tags: {
    description: 'Genre tags for the character',
    type: 'array'
  },
  content_warnings: {
    description: 'Content warnings for the character',
    type: 'array'
  },
  rating: {
    description: 'Content rating',
    type: 'string'
  },
  memory_prompt: {
    description: 'Prompt for memory system',
    type: 'string'
  },
  character_book_enabled: {
    description: 'Whether character book is enabled',
    type: 'boolean'
  }
}
