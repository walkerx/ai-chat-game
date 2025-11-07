/**
 * CCV2 to CCV3 Migration Utilities
 *
 * Comprehensive migration tools for converting Character Card V2 format
 * to Character Card V3 format with full validation, reporting, and
 * batch processing capabilities.
 */

import { z } from 'zod'
import { migrateCCV2ToCCV3 } from '../validation/compat'
import type { CCV2Card } from '../validation/compat'
import { CCV3Error } from '../types/errors'
import { validateExtensions } from '../types/extensions'

// ============================================================================
// Migration Configuration
// ============================================================================

/**
 * Migration options and configuration
 */
export interface MigrationOptions {
  /** Target CCV3 spec version */
  targetVersion?: string
  /** Whether to preserve CCV2 fields as extensions */
  preserveUnknownFields?: boolean
  /** Whether to add empty alternate_greetings if missing */
  addEmptyAlternateGreetings?: boolean
  /** Default character version if not specified */
  defaultCharacterVersion?: string
  /** Whether to validate extensions during migration */
  validateExtensions?: boolean
  /** Locale for creator notes migration */
  creatorNotesLocale?: string
}

/**
 * Default migration options
 */
const DEFAULT_MIGRATION_OPTIONS: Required<MigrationOptions> = {
  targetVersion: '3.0',
  preserveUnknownFields: true,
  addEmptyAlternateGreetings: true,
  defaultCharacterVersion: '1.0.0',
  validateExtensions: true,
  creatorNotesLocale: 'en'
}

// ============================================================================
// Migration Result Types
// ============================================================================

/**
 * Detailed migration result with full reporting
 */
export interface CCV3MigrationResult {
  /** Whether migration was successful */
  success: boolean
  /** The migrated CCV3 card data */
  migratedData?: Record<string, unknown>
  /** List of warnings during migration */
  warnings: string[]
  /** List of errors during migration */
  errors: string[]
  /** Migration statistics */
  statistics: {
    fieldsMigrated: number
    fieldsPreserved: number
    fieldsDeprecated: number
    warningsCount: number
    errorsCount: number
  }
  /** Migration metadata */
  metadata: {
    sourceSpec: string
    sourceVersion: string
    targetVersion: string
    migratedAt: string
    migrationDuration: number
    optionsUsed: Required<MigrationOptions>
  }
}

/**
 * Batch migration result
 */
export interface BatchMigrationResult {
  /** Total cards processed */
  total: number
  /** Successful migrations */
  successful: number
  /** Failed migrations */
  failed: number
  /** Results for each card */
  results: Array<{
    index: number
    success: boolean
    sourceName?: string
    result: CCV3MigrationResult
  }>
  /** Overall statistics */
  statistics: {
    totalFieldsMigrated: number
    totalWarnings: number
    totalErrors: number
    averageMigrationTime: number
  }
}

// ============================================================================
// Migration Schema
// ============================================================================

/**
 * Schema for CCV2 card validation
 */
const CCV2CardSchema = z.object({
  spec: z.enum(['chara_card_v2', 'character_card_v2']),
  spec_version: z.string(),
  data: z.object({
    name: z.string(),
    description: z.string().optional(),
    personality: z.string().optional(),
    scenario: z.string().optional(),
    first_mes: z.string().optional(),
    mes_example: z.string().optional(),
    creator_comment: z.string().optional(),
    creator: z.string().optional(),
    character_version: z.string().optional(),
    system_prompt: z.string().optional(),
    post_history_instructions: z.string().optional(),
    alternate_greetings: z.array(z.string()).optional(),
    tags: z.array(z.string()).optional()
  }).passthrough()
})

// ============================================================================
// Core Migration Function
// ============================================================================

/**
 * Migrate a CCV2 card to CCV3 format
 */
export function migrateToCCV3(
  ccv2Card: unknown,
  options: MigrationOptions = {}
): CCV3MigrationResult {
  const startTime = Date.now()
  const opts = { ...DEFAULT_MIGRATION_OPTIONS, ...options }
  const warnings: string[] = []
  const errors: string[] = []

  try {
    // Parse and validate CCV2 card
    const parseResult = CCV2CardSchema.safeParse(ccv2Card)

    if (!parseResult.success) {
      return {
        success: false,
        warnings,
        errors: [`Invalid CCV2 card: ${parseResult.error.message}`],
        statistics: {
          fieldsMigrated: 0,
          fieldsPreserved: 0,
          fieldsDeprecated: 0,
          warningsCount: 0,
          errorsCount: 1
        },
        metadata: {
          sourceSpec: 'unknown',
          sourceVersion: 'unknown',
          targetVersion: opts.targetVersion,
          migratedAt: new Date().toISOString(),
          migrationDuration: Date.now() - startTime,
          optionsUsed: opts
        }
      }
    }

    const card = parseResult.data
    const migratedData: Record<string, unknown> = {}
    let fieldsMigrated = 0
    let fieldsPreserved = 0
    let fieldsDeprecated = 0

    // Start building CCV3 card
    migratedData['spec'] = 'chara_card_v3'
    migratedData['spec_version'] = opts.targetVersion

    // Migrate data object
    const data: Record<string, unknown> = {}

    // Required field
    data['name'] = card.data.name

    // Optional standard fields (copy directly if present)
    const directFields = [
      'description',
      'personality',
      'scenario',
      'first_mes',
      'mes_example',
      'creator',
      'system_prompt',
      'post_history_instructions',
      'tags'
    ]

    for (const field of directFields) {
      if (card.data[field] !== undefined) {
        data[field] = card.data[field]
      }
    }

    // Handle character_version
    if (card.data.character_version) {
      data['character_version'] = card.data.character_version
    } else {
      data['character_version'] = opts.defaultCharacterVersion
      warnings.push('Added default character_version')
    }

    // Handle alternate_greetings
    if (card.data.alternate_greetings) {
      data['alternate_greetings'] = card.data.alternate_greetings
    } else if (opts.addEmptyAlternateGreetings) {
      data['alternate_greetings'] = []
      warnings.push('Added empty alternate_greetings array')
    }

    migratedData['data'] = data

    // Create extensions object
    const extensions: Record<string, unknown> = {}

    // Migrate creator_comment to creator_notes
    if (card.data.creator_comment) {
      const locale = opts.creatorNotesLocale || 'en'
      extensions[`creator_notes_${locale}`] = card.data.creator_comment
      fieldsMigrated++
      fieldsDeprecated++
      warnings.push(`Migrated creator_comment to creator_notes_${locale}`)
    }

    // Check for deprecated big fields
    const deprecatedFields = ['description_big', 'personality_big', 'scenario_big', 'first_mes_big', 'mes_example_big']

    for (const field of deprecatedFields) {
      if (card.data[field] !== undefined) {
        extensions[field] = card.data[field]
        fieldsMigrated++
        fieldsDeprecated++
        warnings.push(`Migrated deprecated field ${field} to extensions`)
      }
    }

    // Preserve unknown/custom fields
    if (opts.preserveUnknownFields) {
      const knownFields = new Set([
        ...directFields,
        'name',
        'character_version',
        'alternate_greetings',
        'creator_comment',
        ...deprecatedFields
      ])

      for (const [key, value] of Object.entries(card.data)) {
        if (!knownFields.has(key)) {
          extensions[key] = value
          fieldsPreserved++
        }
      }

      if (fieldsPreserved > 0) {
        warnings.push(`Preserved ${fieldsPreserved} custom fields in extensions`)
      }
    }

    // Add migration metadata
    extensions['_migration_info'] = {
      source_spec: card.spec,
      source_version: card.spec_version,
      migrated_at: new Date().toISOString(),
      migration_options: opts
    }

    ;(migratedData as any)['data']['extensions'] = extensions

    // Validate extensions if requested
    if (opts.validateExtensions) {
      const validation = validateExtensions(extensions)

      if (!validation.success) {
        errors.push(`Extension validation failed: ${(validation as any).error.message}`)
      }
    }

    const migrationDuration = Date.now() - startTime

    return {
      success: errors.length === 0,
      migratedData: errors.length === 0 ? migratedData : undefined,
      warnings,
      errors,
      statistics: {
        fieldsMigrated,
        fieldsPreserved,
        fieldsDeprecated,
        warningsCount: warnings.length,
        errorsCount: errors.length
      },
      metadata: {
        sourceSpec: card.spec,
        sourceVersion: card.spec_version,
        targetVersion: opts.targetVersion,
        migratedAt: new Date().toISOString(),
        migrationDuration,
        optionsUsed: opts
      }
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return {
      success: false,
      warnings,
      errors: [`Migration error: ${errorMessage}`],
      statistics: {
        fieldsMigrated: 0,
        fieldsPreserved: 0,
        fieldsDeprecated: 0,
        warningsCount: warnings.length,
        errorsCount: 1
      },
      metadata: {
        sourceSpec: 'unknown',
        sourceVersion: 'unknown',
        targetVersion: opts.targetVersion,
        migratedAt: new Date().toISOString(),
        migrationDuration: Date.now() - startTime,
        optionsUsed: opts
      }
    }
  }
}

// ============================================================================
// Batch Migration
// ============================================================================

/**
 * Migrate multiple CCV2 cards to CCV3 format
 */
export async function batchMigrateToCCV3(
  cards: unknown[],
  options: MigrationOptions = {},
  onProgress?: (progress: { current: number; total: number; result?: CCV3MigrationResult }) => void
): Promise<BatchMigrationResult> {
  const results: BatchMigrationResult['results'] = []
  let totalFieldsMigrated = 0
  let totalWarnings = 0
  let totalErrors = 0
  let totalMigrationTime = 0
  const total = cards.length

  for (let i = 0; i < cards.length; i++) {
    const card = cards[i]
    const result = migrateToCCV3(card, options)

    // Extract source name if available
    let sourceName: string | undefined
    try {
      const parsed = CCV2CardSchema.parse(card)
      sourceName = parsed.data.name
    } catch {
      // Ignore parsing errors for name extraction
    }

    results.push({
      index: i,
      success: result.success,
      sourceName,
      result
    })

    // Aggregate statistics
    totalFieldsMigrated += result.statistics.fieldsMigrated
    totalWarnings += result.statistics.warningsCount
    totalErrors += result.statistics.errorsCount
    totalMigrationTime += result.metadata.migrationDuration

    // Report progress
    if (onProgress) {
      onProgress({
        current: i + 1,
        total,
        result
      })
    }

    // Allow event loop to process other events for large batches
    if (i % 100 === 0) {
      await new Promise(resolve => setTimeout(resolve, 0))
    }
  }

  const successful = results.filter(r => r.success).length
  const failed = total - successful

  return {
    total,
    successful,
    failed,
    results,
    statistics: {
      totalFieldsMigrated,
      totalWarnings,
      totalErrors,
      averageMigrationTime: total > 0 ? totalMigrationTime / total : 0
    }
  }
}

// ============================================================================
// Migration Report
// ============================================================================

/**
 * Generate a detailed migration report
 */
export function generateMigrationReport(result: CCV3MigrationResult): string {
  const lines: string[] = []

  lines.push('='.repeat(80))
  lines.push('CCV2 to CCV3 Migration Report')
  lines.push('='.repeat(80))
  lines.push('')

  // Status
  lines.push(`Status: ${result.success ? '✓ SUCCESS' : '✗ FAILED'}`)
  lines.push(`Migration Time: ${result.metadata.migrationDuration}ms`)
  lines.push(`Migrated At: ${result.metadata.migratedAt}`)
  lines.push('')

  // Source information
  lines.push('Source Information:')
  lines.push(`  Spec: ${result.metadata.sourceSpec}`)
  lines.push(`  Version: ${result.metadata.sourceVersion}`)
  lines.push(`  Target Version: ${result.metadata.targetVersion}`)
  lines.push('')

  // Statistics
  lines.push('Migration Statistics:')
  lines.push(`  Fields Migrated: ${result.statistics.fieldsMigrated}`)
  lines.push(`  Fields Preserved: ${result.statistics.fieldsPreserved}`)
  lines.push(`  Deprecated Fields: ${result.statistics.fieldsDeprecated}`)
  lines.push(`  Total Warnings: ${result.statistics.warningsCount}`)
  lines.push(`  Total Errors: ${result.statistics.errorsCount}`)
  lines.push('')

  // Warnings
  if (result.warnings.length > 0) {
    lines.push('Warnings:')
    for (const warning of result.warnings) {
      lines.push(`  ⚠ ${warning}`)
    }
    lines.push('')
  }

  // Errors
  if (result.errors.length > 0) {
    lines.push('Errors:')
    for (const error of result.errors) {
      lines.push(`  ✗ ${error}`)
    }
    lines.push('')
  }

  // Options used
  lines.push('Migration Options:')
  lines.push(`  Preserve Unknown Fields: ${result.metadata.optionsUsed.preserveUnknownFields}`)
  lines.push(`  Add Empty Alternate Greetings: ${result.metadata.optionsUsed.addEmptyAlternateGreetings}`)
  lines.push(`  Default Character Version: ${result.metadata.optionsUsed.defaultCharacterVersion}`)
  lines.push(`  Validate Extensions: ${result.metadata.optionsUsed.validateExtensions}`)

  lines.push('')
  lines.push('='.repeat(80))

  return lines.join('\n')
}

/**
 * Generate a batch migration summary report
 */
export function generateBatchMigrationReport(result: BatchMigrationResult): string {
  const lines: string[] = []

  lines.push('='.repeat(80))
  lines.push('Batch CCV2 to CCV3 Migration Report')
  lines.push('='.repeat(80))
  lines.push('')

  // Summary
  lines.push('Summary:')
  lines.push(`  Total Cards: ${result.total}`)
  lines.push(`  Successful: ${result.successful}`)
  lines.push(`  Failed: ${result.failed}`)
  lines.push(`  Success Rate: ${((result.successful / result.total) * 100).toFixed(2)}%`)
  lines.push('')

  // Statistics
  lines.push('Overall Statistics:')
  lines.push(`  Total Fields Migrated: ${result.statistics.totalFieldsMigrated}`)
  lines.push(`  Total Warnings: ${result.statistics.totalWarnings}`)
  lines.push(`  Total Errors: ${result.statistics.totalErrors}`)
  lines.push(`  Average Migration Time: ${result.statistics.averageMigrationTime.toFixed(2)}ms`)
  lines.push('')

  // Failed migrations
  const failedResults = result.results.filter(r => !r.success)

  if (failedResults.length > 0) {
    lines.push('Failed Migrations:')
    for (const failure of failedResults) {
      lines.push(`  [${failure.index}] ${failure.sourceName || 'Unknown'}: ${failure.result.errors.join(', ')}`)
    }
    lines.push('')
  }

  // Top warnings
  const allWarnings = result.results.flatMap(r => r.result.warnings)
  const warningCounts = new Map<string, number>()

  for (const warning of allWarnings) {
    warningCounts.set(warning, (warningCounts.get(warning) || 0) + 1)
  }

  if (warningCounts.size > 0) {
    lines.push('Most Common Warnings:')
    const sortedWarnings = Array.from(warningCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)

    for (const [warning, count] of sortedWarnings) {
      lines.push(`  (${count}x) ${warning}`)
    }
  }

  lines.push('')
  lines.push('='.repeat(80))

  return lines.join('\n')
}

// ============================================================================
// Validation Helpers
// ============================================================================

/**
 * Validate that a migrated card is properly formatted
 */
export function validateMigratedCard(migratedData: unknown): {
  isValid: boolean
  errors: string[]
} {
  const errors: string[] = []

  // Check basic structure
  const schema = z.object({
    spec: z.literal('chara_card_v3'),
    spec_version: z.string(),
    data: z.object({
      name: z.string(),
      character_version: z.string(),
      alternate_greetings: z.array(z.string()).optional()
    })
  })

  const result = schema.safeParse(migratedData)

  if (!result.success) {
    errors.push(`Validation failed: ${result.error.message}`)
  }

  return {
    isValid: errors.length === 0,
    errors
  }
}

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Check if a card needs migration from CCV2 to CCV3
 */
export function needsMigration(card: unknown): boolean {
  const schema = z.object({
    spec: z.string()
  })

  const result = schema.safeParse(card)

  if (!result.success) {
    return false
  }

  return result.data.spec === 'chara_card_v2' || result.data.spec === 'character_card_v2'
}

/**
 * Get migration estimate for a CCV2 card
 */
export function estimateMigrationComplexity(card: unknown): {
  complexity: 'low' | 'medium' | 'high'
  estimatedTime: number
  warnings: string[]
} {
  const warnings: string[] = []
  let complexity: 'low' | 'medium' | 'high' = 'low'

  try {
    const parsed = CCV2CardSchema.parse(card)
    const data = parsed.data

    // Check for deprecated fields
    const deprecatedFields = ['description_big', 'personality_big', 'scenario_big', 'first_mes_big', 'mes_example_big']
    const hasDeprecatedFields = deprecatedFields.some(field => data[field] !== undefined)

    if (hasDeprecatedFields) {
      warnings.push('Card contains deprecated fields')
      complexity = 'medium'
    }

    // Check for custom fields
    const knownFields = new Set([
      'name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example',
      'creator_comment', 'creator', 'character_version', 'system_prompt',
      'post_history_instructions', 'alternate_greetings', 'tags',
      ...deprecatedFields
    ])

    const customFields = Object.keys(data).filter(key => !knownFields.has(key))

    if (customFields.length > 5) {
      warnings.push(`Card has ${customFields.length} custom fields`)
      complexity = 'high'
    } else if (customFields.length > 0) {
      complexity = 'medium'
    }

    // Check for creator_comment (requires special handling)
    if (data.creator_comment) {
      warnings.push('Creator comment requires multilingual migration')
    }

  } catch (error) {
    warnings.push('Card validation failed - migration may not be possible')
    complexity = 'high'
  }

  // Estimate migration time (ms)
  const baseTime = 50
  const complexityMultiplier = complexity === 'low' ? 1 : complexity === 'medium' ? 2 : 3
  const estimatedTime = baseTime * complexityMultiplier

  return {
    complexity,
    estimatedTime,
    warnings
  }
}
