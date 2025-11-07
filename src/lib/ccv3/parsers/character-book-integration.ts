/**
 * Character Book Parser Integration
 *
 * Integrates character book parsing with CCV3 character card parsers.
 * This module provides utilities for parsers to extract, validate, and
 * process character books from character cards.
 */

import pino from 'pino'
import type {
  CharacterCardV3,
  CharacterBook,
  LorebookEntry,
  ParseWarning
} from '../types/character-card'
import { getGlobalCharacterBookLifecycleManager } from '../lorebook/lifecycle'

// Configure logger
const logger = pino({
  name: 'ccv3-parser-character-book',
  level: process.env.LOG_LEVEL || 'info'
})

/**
 * Character book extraction result
 */
export interface CharacterBookExtractionResult {
  characterBook: CharacterBook | null
  warnings: ParseWarning[]
  hasCharacterBook: boolean
}

/**
 * Options for character book extraction
 */
export interface CharacterBookExtractionOptions {
  validateEntries?: boolean
  autoLoadIntoCache?: boolean
  characterId?: string
  setDefaults?: boolean
}

/**
 * Default extraction options
 */
const DEFAULT_EXTRACTION_OPTIONS: Required<CharacterBookExtractionOptions> = {
  validateEntries: true,
  autoLoadIntoCache: false,
  characterId: '',
  setDefaults: true
}

/**
 * Extract character book from character card
 */
export function extractCharacterBookFromCard(
  card: CharacterCardV3,
  options?: CharacterBookExtractionOptions
): CharacterBookExtractionResult {
  const opts = { ...DEFAULT_EXTRACTION_OPTIONS, ...options }
  const warnings: ParseWarning[] = []

  logger.debug(
    { hasLorebook: !!card.data.character_book },
    'Extracting character book from card'
  )

  // Try to get character_book from data
  let characterBook = card.data.character_book

  // Fallback: check extensions
  if (!characterBook && card.data.extensions) {
    const extensions = card.data.extensions as Record<string, unknown>
    if (extensions.lorebook) {
      characterBook = extensions.lorebook as CharacterBook
      warnings.push({
        code: 'DEPRECATED_LOREBOOK_LOCATION',
        message: 'Lorebook found in extensions, use data.character_book instead',
        field: 'data.extensions.lorebook'
      })
    }
  }

  // Handle missing character book
  if (!characterBook) {
    logger.debug('No character book found in card')
    return {
      characterBook: null,
      warnings,
      hasCharacterBook: false
    }
  }

  // Set defaults if requested
  if (opts.setDefaults) {
    characterBook = setCharacterBookDefaults(characterBook)
  }

  // Validate character book if requested
  if (opts.validateEntries) {
    const validationWarnings = validateCharacterBook(characterBook, card)
    warnings.push(...validationWarnings)
  }

  // Auto-load into cache if requested
  if (opts.autoLoadIntoCache && opts.characterId) {
    loadCharacterBookIntoCache(opts.characterId, characterBook)
  }

  logger.info(
    {
      entryCount: characterBook.entries.length,
      hasExtensions: !!characterBook.extensions
    },
    'Successfully extracted character book'
  )

  return {
    characterBook,
    warnings,
    hasCharacterBook: true
  }
}

/**
 * Set default values for character book
 */
function setCharacterBookDefaults(book: CharacterBook): CharacterBook {
  return {
    ...book,
    extensions: {
      version: 1,
      scanning_depth: 10,
      token_budget: 2000,
      ...book.extensions
    }
  }
}

/**
 * Validate character book entries
 */
function validateCharacterBook(book: CharacterBook, card: CharacterCardV3): ParseWarning[] {
  const warnings: ParseWarning[] = []

  // Check entries array
  if (!Array.isArray(book.entries)) {
    warnings.push({
      code: 'INVALID_CHARACTER_BOOK',
      message: 'Character book entries must be an array',
      field: 'data.character_book.entries'
    })
    return warnings
  }

  // Validate each entry
  for (let i = 0; i < book.entries.length; i++) {
    const entry = book.entries[i]
    const entryPrefix = `data.character_book.entries[${i}]`

    // Check for required fields
    if (!entry.keys || !Array.isArray(entry.keys) || entry.keys.length === 0) {
      warnings.push({
        code: 'MISSING_ENTRY_KEYS',
        message: `Entry at index ${i} has no keys`,
        field: `${entryPrefix}.keys`
      })
    }

    if (!entry.content || entry.content.trim().length === 0) {
      warnings.push({
        code: 'EMPTY_ENTRY_CONTENT',
        message: `Entry at index ${i} has empty content`,
        field: `${entryPrefix}.content`
      })
    }

    // Check for valid insertion order
    if (typeof entry.insertion_order !== 'number' || entry.insertion_order < 0) {
      warnings.push({
        code: 'INVALID_INSERTION_ORDER',
        message: `Entry at index ${i} has invalid insertion_order`,
        field: `${entryPrefix}.insertion_order`
      })
    }

    // Check for duplicate IDs
    if (entry.id) {
      const duplicateIndex = book.entries.findIndex((e, idx) => idx !== i && e.id === entry.id)
      if (duplicateIndex !== -1) {
        warnings.push({
          code: 'DUPLICATE_ENTRY_ID',
          message: `Entry at index ${i} has duplicate ID with entry at index ${duplicateIndex}`,
          field: `${entryPrefix}.id`
        })
      }
    }

    // Check for duplicate keys
    if (entry.keys) {
      for (const key of entry.keys) {
        const duplicateIndices = book.entries
          .map((e, idx) => ({ e, idx }))
          .filter(({ e, idx }) => idx !== i && e.keys.includes(key))

        if (duplicateIndices.length > 0) {
          const duplicateIndex = duplicateIndices[0].idx
          warnings.push({
            code: 'DUPLICATE_ENTRY_KEY',
            message: `Key "${key}" at index ${i} also appears at index ${duplicateIndex}`,
            field: `${entryPrefix}.keys`
          })
        }
      }
    }
  }

  // Validate extensions
  if (book.extensions) {
    if (typeof book.extensions.version !== 'number') {
      warnings.push({
        code: 'INVALID_EXTENSION_VERSION',
        message: 'Character book extensions.version must be a number',
        field: 'data.character_book.extensions.version'
      })
    }

    if (typeof book.extensions.scanning_depth !== 'number' || book.extensions.scanning_depth < 0) {
      warnings.push({
        code: 'INVALID_SCANNING_DEPTH',
        message: 'Character book extensions.scanning_depth must be a non-negative number',
        field: 'data.character_book.extensions.scanning_depth'
      })
    }

    if (typeof book.extensions.token_budget !== 'number' || book.extensions.token_budget < 0) {
      warnings.push({
        code: 'INVALID_TOKEN_BUDGET',
        message: 'Character book extensions.token_budget must be a non-negative number',
        field: 'data.character_book.extensions.token_budget'
      })
    }
  }

  if (warnings.length > 0) {
    logger.warn(
      { warningCount: warnings.length, cardName: card.data.name },
      'Character book validation completed with warnings'
    )
  } else {
    logger.debug('Character book validation passed')
  }

  return warnings
}

/**
 * Load character book into cache
 */
function loadCharacterBookIntoCache(characterId: string, book: CharacterBook): void {
  try {
    const lifecycleManager = getGlobalCharacterBookLifecycleManager()
    lifecycleManager.loadBook(characterId, {
      spec: 'chara_card_v3',
      spec_version: '3.0',
      data: {
        name: `Character ${characterId}`,
        description: '',
        tags: [],
        creator: '',
        character_version: '1.0.0',
        mes_example: '',
        extensions: {},
        system_prompt: '',
        post_history_instructions: '',
        first_mes: '',
        alternate_greetings: [],
        personality: '',
        scenario: '',
        creator_notes: '',
        character_book: book,
        assets: [],
        group_only_greetings: []
      }
    } as CharacterCardV3)

    logger.debug(
      { characterId, entryCount: book.entries.length },
      'Loaded character book into cache'
    )
  } catch (error) {
    logger.error(
      {
        characterId,
        error: error instanceof Error ? error.message : error
      },
      'Failed to load character book into cache'
    )
  }
}

/**
 * Process character book entries with decorators
 */
export function processCharacterBookEntries(
  entries: LorebookEntry[],
  options?: {
    parseDecorators?: boolean
    extractKeys?: boolean
  }
): {
  processedEntries: LorebookEntry[]
  decoratorsFound: number
  warnings: string[]
} {
  const opts = {
    parseDecorators: true,
    extractKeys: true,
    ...options
  }

  const warnings: string[] = []
  let decoratorsFound = 0

  const processedEntries = entries.map((entry, index) => {
    let processedEntry = { ...entry }

    // TODO: Parse decorators if needed
    // This would integrate with the decorator parser from T062
    if (opts.parseDecorators) {
      // decoratorsFound += decoratorCount
    }

    // TODO: Extract keys from content if needed
    if (opts.extractKeys && (!entry.keys || entry.keys.length === 0)) {
      warnings.push(`Entry at index ${index} has no keys to match against`)
    }

    return processedEntry
  })

  return {
    processedEntries,
    decoratorsFound,
    warnings
  }
}

/**
 * Get character book statistics
 */
export function getCharacterBookStats(book: CharacterBook): {
  entryCount: number
  constantEntryCount: number
  regexEntryCount: number
  beforeCharCount: number
  afterCharCount: number
  averageContentLength: number
  totalContentLength: number
} {
  const entries = book.entries

  return {
    entryCount: entries.length,
    constantEntryCount: entries.filter(e => e.constant).length,
    regexEntryCount: entries.filter(e => e.use_regex).length,
    beforeCharCount: entries.filter(e => (e as any).position === 'before_char').length,
    afterCharCount: entries.filter(e => (e as any).position === 'after_char').length,
    averageContentLength: entries.length > 0
      ? entries.reduce((sum, e) => sum + e.content.length, 0) / entries.length
      : 0,
    totalContentLength: entries.reduce((sum, e) => sum + e.content.length, 0)
  }
}

/**
 * Export character book as JSON string
 */
export function exportCharacterBook(book: CharacterBook, pretty: boolean = true): string {
  return JSON.stringify(book, null, pretty ? 2 : 0)
}

/**
 * Check if a character card has a character book
 */
export function hasCharacterBook(card: CharacterCardV3): boolean {
  return !!card.data.character_book ||
    !!(card.data.extensions && (card.data.extensions as any).lorebook)
}
