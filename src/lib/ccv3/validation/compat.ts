/**
 * Backward Compatibility Handler for CCV2 to CCV3 Migration
 *
 * This module provides utilities to handle backward compatibility between
 * CCV2 (Character Card V2) and CCV3 formats, enabling seamless migration
 * and validation of legacy character cards.
 */

import { z } from 'zod'
import type { StandardExtensions, ExtensionValue } from '../types/extensions'
import { validateExtensions } from '../types/extensions'
import { CCV3Error } from '../types/errors'

// ============================================================================
// CCV2 to CCV3 Migration Types
// ============================================================================

/**
 * CCV2 card structure (legacy format)
 */
export interface CCV2Card {
  spec: 'chara_card_v2' | 'character_card_v2'
  spec_version: string
  data: {
    name: string
    description?: string
    personality?: string
    scenario?: string
    first_mes?: string
    mes_example?: string
    creator_comment?: string
    system_prompt?: string
    post_history_instructions?: string
    creator?: string
    character_version?: string
    tags?: string[]
    // CCV2 extensions were not standardized, stored as arbitrary fields
    [key: string]: unknown
  }
}

/**
 * Migration result with warnings
 */
export interface MigrationResult {
  success: boolean
  migratedCard?: StandardExtensions
  warnings: string[]
  errors?: string[]
}

// ============================================================================
// CCV2 Field Mappings
// ============================================================================

/**
 * Mapping of CCV2 fields to CCV3 extensions
 */
const CCV2_TO_CCv3_MAPPINGS: Record<string, { target: string; description: string; deprecated?: boolean }> = {
  creator_comment: {
    target: 'creator_notes_en',
    description: 'Creator comments moved to creator_notes_en',
    deprecated: true
  },
  description_big: {
    target: 'description_big',
    description: 'Extended description (moved to extensions)',
    deprecated: true
  },
  personality_big: {
    target: 'personality_big',
    description: 'Extended personality (moved to extensions)',
    deprecated: true
  },
  scenario_big: {
    target: 'scenario_big',
    description: 'Extended scenario (moved to extensions)',
    deprecated: true
  },
  first_mes_big: {
    target: 'first_mes_big',
    description: 'Extended first message (moved to extensions)',
    deprecated: true
  },
  mes_example_big: {
    target: 'mes_example_big',
    description: 'Extended message example (moved to extensions)',
    deprecated: true
  }
}

/**
 * Fields that should remain in main data object in CCV3
 */
const PRESERVED_DATA_FIELDS = new Set([
  'name',
  'description',
  'personality',
  'scenario',
  'first_mes',
  'mes_example',
  'creator',
  'character_version',
  'alternate_greetings',
  'system_prompt',
  'post_history_instructions',
  'tags'
])

// ============================================================================
// Migration Functions
// ============================================================================

/**
 * Migrate a CCV2 card to CCV3 extensions format
 */
export function migrateCCV2ToCCV3(ccv2Card: CCV2Card): MigrationResult {
  const warnings: string[] = []
  const migratedData: StandardExtensions = {}

  // Check if this is actually a CCV2 card
  if (!isCCV2Card(ccv2Card)) {
    return {
      success: false,
      warnings,
      errors: ['Card is not a valid CCV2 format']
    }
  }

  // Migrate known CCV2 fields to extensions
  for (const [key, value] of Object.entries(ccv2Card.data)) {
    // Skip preserved fields that remain in data object
    if (PRESERVED_DATA_FIELDS.has(key)) {
      continue
    }

    // Check if this is a known CCV2 field that maps to CCV3
    if (key in CCV2_TO_CCv3_MAPPINGS) {
      const mapping = CCV2_TO_CCv3_MAPPINGS[key]
      migratedData[mapping.target as keyof StandardExtensions] = value as ExtensionValue
      warnings.push(`Migrated "${key}" to "${mapping.target}": ${mapping.description}`)
    } else {
      // Unknown field - preserve in extensions with warning
      migratedData[key as keyof StandardExtensions] = value as ExtensionValue
      warnings.push(`Preserved unknown field "${key}" in extensions`)
    }
  }

  // Add migration metadata
  migratedData._migration_info = {
    source_spec: ccv2Card.spec,
    source_version: ccv2Card.spec_version,
    migrated_at: new Date().toISOString(),
    warnings_count: warnings.length
  } as ExtensionValue

  // Validate the migrated extensions
  const validation = validateExtensions(migratedData)

  if (!validation.success) {
    return {
      success: false,
      warnings,
      errors: [`Migration validation failed: ${(validation as any).error.message}`]
    }
  }

  return {
    success: true,
    migratedCard: validation.data,
    warnings
  }
}

/**
 * Validate a card for backward compatibility
 */
export function validateBackwardCompatibility(card: unknown): {
  isValid: boolean
  format: 'ccv2' | 'ccv3' | 'unknown'
  warnings: string[]
  errors?: string[]
} {
  const warnings: string[] = []

  // Try to parse as CCV2
  const ccv2Schema = z.object({
    spec: z.enum(['chara_card_v2', 'character_card_v2']),
    spec_version: z.string(),
    data: z.object({
      name: z.string()
    })
  })

  const ccv2Result = ccv2Schema.safeParse(card)

  if (ccv2Result.success) {
    return {
      isValid: true,
      format: 'ccv2',
      warnings: ['CCV2 format detected - consider migrating to CCV3']
    }
  }

  // Try to parse as CCV3
  const ccv3Schema = z.object({
    spec: z.enum(['chara_card_v3']),
    spec_version: z.string(),
    data: z.object({
      name: z.string()
    })
  })

  const ccv3Result = ccv3Schema.safeParse(card)

  if (ccv3Result.success) {
    return {
      isValid: true,
      format: 'ccv3',
      warnings
    }
  }

  return {
    isValid: false,
    format: 'unknown',
    warnings,
    errors: ['Card is not a valid CCV2 or CCV3 format']
  }
}

/**
 * Check if a card is a CCV2 card
 */
export function isCCV2Card(card: unknown): card is CCV2Card {
  const schema = z.object({
    spec: z.enum(['chara_card_v2', 'character_card_v2']),
    spec_version: z.string(),
    data: z.object({
      name: z.string()
    })
  })

  return schema.safeParse(card).success
}

/**
 * Check if a card is a CCV3 card
 */
export function isCCV3Card(card: unknown): boolean {
  const schema = z.object({
    spec: z.enum(['chara_card_v3']),
    spec_version: z.string(),
    data: z.object({
      name: z.string()
    })
  })

  return schema.safeParse(card).success
}

/**
 * Get migration recommendations for a CCV2 card
 */
export function getMigrationRecommendations(card: CCV2Card): string[] {
  const recommendations: string[] = []

  // Check for deprecated fields
  for (const key of Object.keys(card.data)) {
    if (key in CCV2_TO_CCv3_MAPPINGS) {
      const mapping = CCV2_TO_CCv3_MAPPINGS[key]
      recommendations.push(
        `Field "${key}" is deprecated in CCV3. Use "${mapping.target}" in extensions instead.`
      )
    }
  }

  // Check for missing CCV3 required fields
  if (!card.data.alternate_greetings) {
    recommendations.push(
      'CCV3 requires alternate_greetings field. Consider adding empty array if not used.'
    )
  }

  if (!card.data.character_version) {
    recommendations.push(
      'CCV3 recommends character_version field for versioning.'
    )
  }

  // Check for extensions
  const extensionFields = Object.keys(card.data).filter(
    key => !PRESERVED_DATA_FIELDS.has(key) && !(key in CCV2_TO_CCv3_MAPPINGS)
  )

  if (extensionFields.length > 0) {
    recommendations.push(
      `Found ${extensionFields.length} custom fields. These will be preserved in extensions.`
    )
  }

  return recommendations
}

/**
 * Migrate CCV2 creator comments to multilingual format
 */
export function migrateCreatorComments(
  creatorComment: string,
  targetLocale: string = 'en'
): Record<string, string> {
  return {
    [`creator_notes_${targetLocale}`]: creatorComment
  }
}

/**
 * Extract all migration warnings from a migrated card
 */
export function extractMigrationWarnings(
  migratedCard: StandardExtensions
): string[] {
  const warnings: string[] = []

  // Check for deprecated fields in migrated data
  for (const [key, value] of Object.entries(migratedCard)) {
    if (key === '_migration_info') {
      continue
    }

    // Check if this field is known to be deprecated
    const isDeprecated = Object.values(CCV2_TO_CCv3_MAPPINGS).some(
      mapping => mapping.target === key && mapping.deprecated
    )

    if (isDeprecated) {
      warnings.push(`Field "${key}" is deprecated in CCV3`)
    }
  }

  return warnings
}

/**
 * Create a migration report
 */
export function createMigrationReport(
  originalCard: CCV2Card,
  migrationResult: MigrationResult
): {
  summary: string
  details: {
    sourceFormat: string
    sourceVersion: string
    warningsCount: number
    errorsCount: number
    recommendations: string[]
  }
} {
  const recommendations = migrationResult.success
    ? getMigrationRecommendations(originalCard)
    : []

  return {
    summary: migrationResult.success
      ? `Migration successful with ${migrationResult.warnings.length} warnings`
      : `Migration failed with ${migrationResult.errors?.length || 0} errors`,
    details: {
      sourceFormat: originalCard.spec,
      sourceVersion: originalCard.spec_version,
      warningsCount: migrationResult.warnings.length,
      errorsCount: migrationResult.errors?.length || 0,
      recommendations
    }
  }
}

// ============================================================================
// Compatibility Validation Schema
// ============================================================================

/**
 * Schema for validating cards with backward compatibility
 */
export const CompatibleCardSchema = z.union([
  // CCV3 card schema (primary)
  z.object({
    spec: z.literal('chara_card_v3'),
    spec_version: z.string(),
    data: z.object({
      name: z.string(),
      description: z.string().optional(),
      personality: z.string().optional(),
      scenario: z.string().optional(),
      first_mes: z.string().optional(),
      mes_example: z.string().optional(),
      creator: z.string().optional(),
      character_version: z.string().optional(),
      alternate_greetings: z.array(z.string()).optional(),
      system_prompt: z.string().optional(),
      post_history_instructions: z.string().optional(),
      tags: z.array(z.string()).optional(),
      extensions: z.record(z.any()).optional()
    })
  }),
  // CCV2 card schema (legacy)
  z.object({
    spec: z.enum(['chara_card_v2', 'character_card_v2']),
    spec_version: z.string(),
    data: z.object({
      name: z.string(),
      description: z.string().optional(),
      personality: z.string().optional(),
      scenario: z.string().optional(),
      first_mes: z.string().optional(),
      mes_example: z.string().optional(),
      creator: z.string().optional(),
      character_version: z.string().optional(),
      creator_comment: z.string().optional(),
      system_prompt: z.string().optional(),
      post_history_instructions: z.string().optional(),
      tags: z.array(z.string()).optional()
    }).passthrough() // Allow additional fields for CCV2
  })
])

/**
 * Safe parse function that handles both CCV2 and CCV3
 */
export function safeParseCompatibleCard(card: unknown): {
  success: boolean
  data?: z.infer<typeof CompatibleCardSchema>
  error?: z.ZodError
  format?: 'ccv2' | 'ccv3' | 'unknown'
  warnings?: string[]
} {
  const result = CompatibleCardSchema.safeParse(card)

  if (!result.success) {
    return {
      success: false,
      error: result.error,
      format: 'unknown'
    }
  }

  const warnings: string[] = []
  let format: 'ccv2' | 'ccv3'

  // Add format-specific warnings
  if (result.data.spec === 'chara_card_v3') {
    format = 'ccv3'
    // CCV3 - no warnings by default
  } else {
    format = 'ccv2'
    // CCV2 - warn about legacy format
    warnings.push('CCV2 format detected - consider migrating to CCV3')
  }

  return {
    success: true,
    data: result.data,
    format,
    warnings: warnings.length > 0 ? warnings : undefined
  }
}
