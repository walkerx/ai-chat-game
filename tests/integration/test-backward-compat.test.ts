/**
 * Integration Tests: Backward Compatibility
 *
 * Validates CCV2 to CCV3 migration, backward compatibility handling,
 * and extension field system integration.
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals'
import {
  migrateCCV2ToCCV3,
  validateBackwardCompatibility,
  isCCV2Card,
  isCCV3Card,
  getMigrationRecommendations,
  createMigrationReport,
  safeParseCompatibleCard,
  CompatibleCardSchema
} from '../../src/lib/ccv3/validation/compat'
import {
  migrateToCCV3,
  batchMigrateToCCV3,
  generateMigrationReport,
  generateBatchMigrationReport,
  validateMigratedCard,
  needsMigration,
  estimateMigrationComplexity
} from '../../src/lib/ccv3/migration/ccv2-to-ccv3'
import type { StandardExtensions } from '../../src/lib/ccv3/types/extensions'

// Test data: CCV2 cards
const CCV2_BASIC_CARD = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Test Character',
    description: 'A test character',
    personality: 'Friendly and helpful',
    scenario: 'In a cozy tavern',
    creator: 'Test Creator',
    character_version: '1.0.0'
  }
}

const CCV2_WITH_DEPRECATED_FIELDS = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Eleanor the Wise',
    description: 'A wise wizard',
    personality: 'Eloquent and mysterious',
    scenario: 'In an ancient library',
    creator_comment: 'This character speaks in riddles',
    description_big: 'A wise and ancient wizard with vast knowledge of arcane arts',
    personality_big: 'Eloquently speaks in riddles, very wise, mysterious aura, knows ancient secrets',
    creator: 'Master Creator',
    character_version: '2.0.0',
    system_prompt: 'You are a wise wizard',
    post_history_instructions: 'Always speak in riddles'
  }
}

const CCV2_WITH_CUSTOM_FIELDS = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Mystic Warrior',
    description: 'A brave fighter',
    personality: 'Courageous and loyal',
    favorite_weapon: 'Dragon Slayer',
    magical_ability: 'Fire Magic',
    guild_affiliation: 'Knights of the Round',
    custom_tag: 'rare_character',
    creator: 'Game Master',
    character_version: '1.5.0'
  }
}

const CCV2_MINIMAL = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Minimal Character'
  }
}

// Test data: CCV3 card for comparison
const CCV3_BASIC_CARD = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'CCV3 Character',
    description: 'A CCV3 character',
    personality: 'Modern and efficient',
    scenario: 'In a digital realm',
    creator: 'CCV3 Creator',
    character_version: '3.0.0',
    alternate_greetings: ['Hello there!', 'Greetings!'],
    extensions: {
      creator_notes_en: 'This is a CCV3 character',
      voice_id: 'voice_001'
    }
  }
}

// Invalid card
const INVALID_CARD = {
  spec: 'invalid_format',
  data: {
    name: 'Invalid'
  }
}

describe('Backward Compatibility Integration', () => {
  describe('CCV2 to CCV3 Migration', () => {
    it('should migrate basic CCV2 card', () => {
      const result = migrateCCV2ToCCV3(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.migratedCard).toBeDefined()
      expect(result.warnings.length).toBeGreaterThanOrEqual(0)
      expect(result.errors).toBeUndefined()
    })

    it('should migrate deprecated fields to extensions', () => {
      const result = migrateCCV2ToCCV3(CCV2_WITH_DEPRECATED_FIELDS)

      expect(result.success).toBe(true)
      expect(result.migratedCard?.creator_notes_en).toBe('This character speaks in riddles')
      expect(result.migratedCard?.description_big).toBe('A wise and ancient wizard with vast knowledge of arcane arts')
      expect(result.migratedCard?.personality_big).toBe('Eloquently speaks in riddles, very wise, mysterious aura, knows ancient secrets')
    })

    it('should preserve custom fields in extensions', () => {
      const result = migrateCCV2ToCCV3(CCV2_WITH_CUSTOM_FIELDS)

      expect(result.success).toBe(true)
      expect(result.migratedCard?.favorite_weapon).toBe('Dragon Slayer')
      expect(result.migratedCard?.magical_ability).toBe('Fire Magic')
      expect(result.migratedCard?.guild_affiliation).toBe('Knights of the Round')
      expect(result.migratedCard?.custom_tag).toBe('rare_character')
    })

    it('should handle minimal CCV2 card', () => {
      const result = migrateCCV2ToCCV3(CCV2_MINIMAL)

      expect(result.success).toBe(true)
      expect(result.migratedCard).toBeDefined()
    })

    it('should reject invalid CCV2 card', () => {
      const result = migrateCCV2ToCCV3(INVALID_CARD)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.length).toBeGreaterThan(0)
    })

    it('should add migration metadata', () => {
      const result = migrateCCV2ToCCV3(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.migratedCard?._migration_info).toBeDefined()
      expect(result.migratedCard?._migration_info.source_spec).toBe('chara_card_v2')
      expect(result.migratedCard?._migration_info.migrated_at).toBeDefined()
    })
  })

  describe('Card Format Detection', () => {
    it('should detect CCV2 cards correctly', () => {
      expect(isCCV2Card(CCV2_BASIC_CARD)).toBe(true)
      expect(isCCV2Card(CCV2_WITH_DEPRECATED_FIELDS)).toBe(true)
      expect(isCCV2Card(CCV3_BASIC_CARD)).toBe(false)
      expect(isCCV2Card(INVALID_CARD)).toBe(false)
    })

    it('should detect CCV3 cards correctly', () => {
      expect(isCCV3Card(CCV3_BASIC_CARD)).toBe(true)
      expect(isCCV3Card(CCV2_BASIC_CARD)).toBe(false)
      expect(isCCV3Card(INVALID_CARD)).toBe(false)
    })

    it('should validate backward compatibility', () => {
      const result = validateBackwardCompatibility(CCV2_BASIC_CARD)

      expect(result.isValid).toBe(true)
      expect(result.format).toBe('ccv2')
      expect(result.warnings.length).toBeGreaterThan(0)
    })

    it('should validate CCV3 cards', () => {
      const result = validateBackwardCompatibility(CCV3_BASIC_CARD)

      expect(result.isValid).toBe(true)
      expect(result.format).toBe('ccv3')
    })

    it('should reject invalid cards', () => {
      const result = validateBackwardCompatibility(INVALID_CARD)

      expect(result.isValid).toBe(false)
      expect(result.format).toBe('unknown')
    })
  })

  describe('Migration Recommendations', () => {
    it('should provide recommendations for CCV2 cards', () => {
      const recommendations = getMigrationRecommendations(CCV2_WITH_DEPRECATED_FIELDS)

      expect(recommendations.length).toBeGreaterThan(0)
      expect(recommendations.some(r => r.includes('creator_comment'))).toBe(true)
      expect(recommendations.some(r => r.includes('alternate_greetings'))).toBe(true)
    })

    it('should recommend character_version', () => {
      const recommendations = getMigrationRecommendations(CCV2_MINIMAL)

      expect(recommendations.some(r => r.includes('character_version'))).toBe(true)
    })

    it('should count custom fields', () => {
      const recommendations = getMigrationRecommendations(CCV2_WITH_CUSTOM_FIELDS)

      expect(recommendations.some(r => r.includes('custom fields'))).toBe(true)
    })
  })

  describe('Migration Report', () => {
    it('should generate migration report', () => {
      const migrationResult = migrateCCV2ToCCV3(CCV2_WITH_DEPRECATED_FIELDS)
      const report = createMigrationReport(CCV2_WITH_DEPRECATED_FIELDS, migrationResult)

      expect(report.summary).toBeDefined()
      expect(report.details).toBeDefined()
      expect(report.details.sourceFormat).toBe('chara_card_v2')
      expect(report.details.warningsCount).toBe(migrationResult.warnings.length)
    })

    it('should include recommendations in report', () => {
      const migrationResult = migrateCCV2ToCCV3(CCV2_BASIC_CARD)
      const report = createMigrationReport(CCV2_BASIC_CARD, migrationResult)

      expect(report.details.recommendations.length).toBeGreaterThan(0)
    })
  })

  describe('Compatible Card Parsing', () => {
    it('should parse CCV2 cards with CompatibleCardSchema', () => {
      const result = safeParseCompatibleCard(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      expect(result.format).toBe('ccv2')
    })

    it('should parse CCV3 cards with CompatibleCardSchema', () => {
      const result = safeParseCompatibleCard(CCV3_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.data).toBeDefined()
      expect(result.format).toBe('ccv3')
    })

    it('should return warnings for CCV2 cards', () => {
      const result = safeParseCompatibleCard(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.warnings).toBeDefined()
      expect(result.warnings?.length).toBeGreaterThan(0)
    })

    it('should not return warnings for CCV3 cards by default', () => {
      const result = safeParseCompatibleCard(CCV3_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.warnings).toBeUndefined()
    })

    it('should reject invalid cards', () => {
      const result = safeParseCompatibleCard(INVALID_CARD)

      expect(result.success).toBe(false)
      expect(result.error).toBeDefined()
      expect(result.format).toBe('unknown')
    })
  })
})

describe('CCV2 to CCV3 Migration Utilities', () => {
  describe('Single Card Migration', () => {
    it('should migrate CCV2 card to CCV3 format', () => {
      const result = migrateToCCV3(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.migratedData).toBeDefined()
      expect(result.migratedData?.spec).toBe('chara_card_v3')
      expect(result.migratedData?.spec_version).toBe('3.0')
      expect(result.migratedData?.data?.name).toBe('Test Character')
    })

    it('should add default character_version if missing', () => {
      const result = migrateToCCV3(CCV2_MINIMAL)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.character_version).toBe('1.0.0')
      expect(result.warnings).toContain('Added default character_version')
    })

    it('should add empty alternate_greetings if missing', () => {
      const result = migrateToCCV3(CCV2_MINIMAL)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.alternate_greetings).toEqual([])
      expect(result.warnings).toContain('Added empty alternate_greetings array')
    })

    it('should migrate creator_comment to creator_notes', () => {
      const result = migrateToCCV3(CCV2_WITH_DEPRECATED_FIELDS)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.extensions?.creator_notes_en).toBe('This character speaks in riddles')
      expect(result.statistics.fieldsDeprecated).toBeGreaterThan(0)
    })

    it('should preserve custom fields in extensions', () => {
      const result = migrateToCCV3(CCV2_WITH_CUSTOM_FIELDS)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.extensions?.favorite_weapon).toBe('Dragon Slayer')
      expect(result.migratedData?.data?.extensions?.magical_ability).toBe('Fire Magic')
      expect(result.statistics.fieldsPreserved).toBeGreaterThan(0)
    })

    it('should handle migration errors gracefully', () => {
      const result = migrateToCCV3(INVALID_CARD)

      expect(result.success).toBe(false)
      expect(result.errors).toBeDefined()
      expect(result.errors?.length).toBeGreaterThan(0)
    })

    it('should include migration metadata', () => {
      const result = migrateToCCV3(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.metadata).toBeDefined()
      expect(result.metadata.sourceSpec).toBe('chara_card_v2')
      expect(result.metadata.targetVersion).toBe('3.0')
      expect(result.metadata.migratedAt).toBeDefined()
      expect(result.metadata.migrationDuration).toBeGreaterThanOrEqual(0)
    })

    it('should track statistics correctly', () => {
      const result = migrateToCCV3(CCV2_WITH_DEPRECATED_FIELDS)

      expect(result.success).toBe(true)
      expect(result.statistics.fieldsMigrated).toBeGreaterThanOrEqual(0)
      expect(result.statistics.fieldsPreserved).toBeGreaterThanOrEqual(0)
      expect(result.statistics.fieldsDeprecated).toBeGreaterThanOrEqual(0)
      expect(result.statistics.warningsCount).toBe(result.warnings.length)
    })

    it('should respect migration options', () => {
      const result = migrateToCCV3(CCV2_WITH_CUSTOM_FIELDS, {
        preserveUnknownFields: false
      })

      expect(result.success).toBe(true)
      // Fields should not be preserved
      expect(result.migratedData?.data?.extensions?.favorite_weapon).toBeUndefined()
    })
  })

  describe('Batch Migration', () => {
    it('should migrate multiple cards', async () => {
      const cards = [
        CCV2_BASIC_CARD,
        CCV2_WITH_DEPRECATED_FIELDS,
        CCV2_WITH_CUSTOM_FIELDS
      ]

      const result = await batchMigrateToCCV3(cards)

      expect(result.total).toBe(3)
      expect(result.successful).toBe(3)
      expect(result.failed).toBe(0)
      expect(result.results).toHaveLength(3)
      expect(result.statistics.totalFieldsMigrated).toBeGreaterThan(0)
    })

    it('should handle mixed valid and invalid cards', async () => {
      const cards = [
        CCV2_BASIC_CARD,
        INVALID_CARD,
        CCV2_WITH_CUSTOM_FIELDS
      ]

      const result = await batchMigrateToCCV3(cards)

      expect(result.total).toBe(3)
      expect(result.successful).toBe(2)
      expect(result.failed).toBe(1)
    })

    it('should report progress during batch migration', async () => {
      const cards = Array(5).fill(CCV2_BASIC_CARD)
      const progressUpdates: Array<{ current: number; total: number }> = []

      await batchMigrateToCCV3(cards, {}, (progress) => {
        progressUpdates.push(progress)
      })

      expect(progressUpdates).toHaveLength(5)
      expect(progressUpdates[0].current).toBe(1)
      expect(progressUpdates[4].current).toBe(5)
    })

    it('should calculate average migration time', async () => {
      const cards = [CCV2_BASIC_CARD, CCV2_WITH_CUSTOM_FIELDS]

      const result = await batchMigrateToCCV3(cards)

      expect(result.statistics.averageMigrationTime).toBeGreaterThanOrEqual(0)
    })
  })

  describe('Migration Reports', () => {
    it('should generate detailed migration report', () => {
      const result = migrateToCCV3(CCV2_WITH_DEPRECATED_FIELDS)
      const report = generateMigrationReport(result)

      expect(report).toContain('CCV2 to CCV3 Migration Report')
      expect(report).toContain('Status:')
      expect(report).toContain('Source Information:')
      expect(report).toContain('Migration Statistics:')
      expect(report).toContain('Warnings:')
    })

    it('should generate batch migration report', async () => {
      const cards = [CCV2_BASIC_CARD, CCV2_WITH_CUSTOM_FIELDS]
      const result = await batchMigrateToCCV3(cards)
      const report = generateBatchMigrationReport(result)

      expect(report).toContain('Batch CCV2 to CCV3 Migration Report')
      expect(report).toContain('Summary:')
      expect(report).toContain('Total Cards: 2')
      expect(report).toContain('Overall Statistics:')
    })
  })

  describe('Validation Helpers', () => {
    it('should validate migrated card structure', () => {
      const migrationResult = migrateToCCV3(CCV2_BASIC_CARD)

      if (migrationResult.success && migrationResult.migratedData) {
        const validation = validateMigratedCard(migrationResult.migratedData)

        expect(validation.isValid).toBe(true)
        expect(validation.errors).toHaveLength(0)
      }
    })

    it('should identify cards that need migration', () => {
      expect(needsMigration(CCV2_BASIC_CARD)).toBe(true)
      expect(needsMigration(CCV3_BASIC_CARD)).toBe(false)
      expect(needsMigration(INVALID_CARD)).toBe(false)
    })

    it('should estimate migration complexity', () => {
      const estimate1 = estimateMigrationComplexity(CCV2_BASIC_CARD)
      expect(estimate1.complexity).toBeDefined()
      expect(estimate1.estimatedTime).toBeGreaterThan(0)
      expect(Array.isArray(estimate1.warnings)).toBe(true)

      const estimate2 = estimateMigrationComplexity(CCV2_WITH_DEPRECATED_FIELDS)
      expect(estimate2.complexity).toBe('medium' || 'high')

      const estimate3 = estimateMigrationComplexity(CCV2_WITH_CUSTOM_FIELDS)
      expect(estimate3.complexity).toBeDefined()
    })
  })

  describe('Extension Field Integration', () => {
    it('should integrate with extension field system', () => {
      const result = migrateToCCV3(CCV2_WITH_CUSTOM_FIELDS)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.extensions).toBeDefined()
      expect(result.migratedData?.data?.extensions).toBeInstanceOf(Object)
    })

    it('should validate migrated extensions', () => {
      const result = migrateToCCV3(CCV2_WITH_CUSTOM_FIELDS)

      expect(result.success).toBe(true)

      if (result.migratedData?.data?.extensions) {
        const extensions = result.migratedData.data.extensions as StandardExtensions

        // Check that extensions have the correct structure
        expect(typeof extensions).toBe('object')
      }
    })

    it('should add migration info to extensions', () => {
      const result = migrateToCCV3(CCV2_BASIC_CARD)

      expect(result.success).toBe(true)
      expect(result.migratedData?.data?.extensions?._migration_info).toBeDefined()
    })
  })

  describe('Error Handling', () => {
    it('should handle invalid input gracefully', () => {
      const result = migrateToCCV3(null)
      expect(result.success).toBe(false)
      expect(result.errors?.length).toBeGreaterThan(0)
    })

    it('should handle malformed card data', () => {
      const malformedCard = {
        spec: 'chara_card_v2',
        data: {
          // Missing name
        }
      }

      const result = migrateToCCV3(malformedCard)
      expect(result.success).toBe(false)
    })

    it('should track all errors', () => {
      const result = migrateToCCV3(INVALID_CARD)

      expect(result.errors?.length).toBeGreaterThan(0)
      expect(result.statistics.errorsCount).toBe(result.errors?.length)
    })
  })
})

describe('End-to-End Backward Compatibility', () => {
  it('should handle complete migration workflow', () => {
    // Step 1: Detect format
    const compatibility = validateBackwardCompatibility(CCV2_WITH_DEPRECATED_FIELDS)
    expect(compatibility.isValid).toBe(true)
    expect(compatibility.format).toBe('ccv2')

    // Step 2: Get recommendations
    const recommendations = getMigrationRecommendations(CCV2_WITH_DEPRECATED_FIELDS)
    expect(recommendations.length).toBeGreaterThan(0)

    // Step 3: Migrate
    const migration = migrateToCCV3(CCV2_WITH_DEPRECATED_FIELDS)
    expect(migration.success).toBe(true)

    // Step 4: Validate result
    if (migration.migratedData) {
      const validation = validateMigratedCard(migration.migratedData)
      expect(validation.isValid).toBe(true)
    }

    // Step 5: Check extensions
    if (migration.migratedData?.data?.extensions) {
      const extensions = migration.migratedData.data.extensions
      expect(extensions.creator_notes_en).toBeDefined()
      expect(extensions.description_big).toBeDefined()
    }
  })

  it('should maintain data integrity during migration', () => {
    const migration = migrateToCCV3(CCV2_WITH_CUSTOM_FIELDS)

    expect(migration.success).toBe(true)

    if (migration.migratedData) {
      // Check required fields are preserved
      expect(migration.migratedData.data.name).toBe('Mystic Warrior')
      expect(migration.migratedData.data.description).toBe('A brave fighter')
      expect(migration.migratedData.data.personality).toBe('Courageous and loyal')

      // Check custom fields are in extensions
      expect(migration.migratedData.data.extensions.favorite_weapon).toBe('Dragon Slayer')
      expect(migration.migratedData.data.extensions.magical_ability).toBe('Fire Magic')
    }
  })
})
