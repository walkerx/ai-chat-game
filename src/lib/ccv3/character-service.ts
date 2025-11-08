/**
 * CCV3 Native Architecture - Character Service
 * Character card loading, validation, and management
 */

import { promises as fs } from 'fs';
import path from 'path';
import { CCV3CharacterCard, CharacterSummary, CharacterDetail, ServiceResponse } from './types';
import { validateCharacterCard, CCV3CharacterCard as ValidatedCharacterCard } from './schemas';
import { CCV3Error, CCV3ErrorCode } from './types';

/**
 * Character Service for CCV3 native character management
 */
export class CCV3CharacterService {
  private characterCache: Map<string, ValidatedCharacterCard> = new Map();
  private cardsDirectory: string;

  constructor(cardsDirectory: string = path.join(process.cwd(), 'cards')) {
    this.cardsDirectory = cardsDirectory;
  }

  /**
   * Load and validate a CCV3 character card from file
   */
  async loadCharacter(characterId: string): Promise<ServiceResponse<ValidatedCharacterCard>> {
    try {
      // Check cache first
      const cached = this.characterCache.get(characterId);
      if (cached) {
        return { success: true, data: cached };
      }

      // Try to load from file
      const filePath = this.getCharacterFilePath(characterId);
      const fileContent = await fs.readFile(filePath, 'utf-8');
      const characterData = JSON.parse(fileContent);

      // Validate the character card
      const validation = validateCharacterCard(characterData);
      if (!validation.success || !validation.data) {
        return {
          success: false,
          error: {
            code: 'INVALID_CHARACTER_CARD',
            message: validation.error || 'Character card validation failed',
            details: { characterId, filePath },
          },
        };
      }

      // Cache the validated character
      this.characterCache.set(characterId, validation.data);

      return { success: true, data: validation.data };
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        return {
          success: false,
          error: {
            code: 'CHARACTER_NOT_FOUND',
            message: `Character '${characterId}' not found`,
            details: { characterId },
          },
        };
      }

      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Failed to load character: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { characterId, error },
        },
      };
    }
  }

  /**
   * Get a list of all available characters
   */
  async getCharacterList(userId?: string): Promise<ServiceResponse<{ characters: CharacterSummary[]; total: number }>> {
    try {
      const characters = await this.scanCharactersDirectory();
      const summaries: CharacterSummary[] = [];

      for (const character of characters) {
        try {
          const characterData = await this.loadCharacter(character.id);
          if (characterData.success && characterData.data) {
            summaries.push(this.createCharacterSummary(character.id, characterData.data));
          }
        } catch (error) {
          // Skip characters that fail to load
          console.warn(`Failed to load character ${character.id}:`, error);
        }
      }

      return {
        success: true,
        data: {
          characters: summaries,
          total: summaries.length,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Failed to get character list: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { error },
        },
      };
    }
  }

  /**
   * Get detailed character information
   */
  async getCharacterById(characterId: string): Promise<ServiceResponse<CharacterDetail>> {
    try {
      const result = await this.loadCharacter(characterId);
      if (!result.success || !result.data) {
        return {
          success: false,
          error: result.error,
        };
      }

      const detail: CharacterDetail = {
        spec: result.data.spec,
        spec_version: result.data.spec_version,
        data: result.data.data,
      };

      return { success: true, data: detail };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: `Failed to get character details: ${error instanceof Error ? error.message : 'Unknown error'}`,
          details: { characterId, error },
        },
      };
    }
  }

  /**
   * Validate a character card without loading from file
   */
  validateCCV3Card(cardData: unknown): ServiceResponse<ValidatedCharacterCard> {
    const validation = validateCharacterCard(cardData);
    if (!validation.success || !validation.data) {
      return {
        success: false,
        error: {
          code: 'INVALID_CHARACTER_CARD',
          message: validation.error || 'Character card validation failed',
          details: { cardData },
        },
      };
    }

    return { success: true, data: validation.data };
  }

  /**
   * Clear the character cache
   */
  clearCache(): void {
    this.characterCache.clear();
  }

  /**
   * Get cache size
   */
  getCacheSize(): number {
    return this.characterCache.size;
  }

  /**
   * Remove a character from cache
   */
  removeFromCache(characterId: string): boolean {
    return this.characterCache.delete(characterId);
  }

  // =============================================================================
  // Private Helper Methods
  // =============================================================================

  /**
   * Get the file path for a character
   */
  private getCharacterFilePath(characterId: string): string {
    return path.join(this.cardsDirectory, `${characterId}.json`);
  }

  /**
   * Scan the cards directory for character files
   */
  private async scanCharactersDirectory(): Promise<Array<{ id: string; filePath: string }>> {
    try {
      const files = await fs.readdir(this.cardsDirectory);
      const characterFiles = files.filter(file => file.endsWith('.json'));

      return characterFiles.map(file => {
        const id = file.replace('.json', '');
        return {
          id,
          filePath: path.join(this.cardsDirectory, file),
        };
      });
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
        // Cards directory doesn't exist, return empty list
        return [];
      }
      throw error;
    }
  }

  /**
   * Create a character summary from validated data
   */
  private createCharacterSummary(characterId: string, character: ValidatedCharacterCard): CharacterSummary {
    return {
      id: characterId,
      name: character.data.name,
      description: character.data.description,
      tags: character.data.tags,
      personality: character.data.personality,
      file_path: this.getCharacterFilePath(characterId),
    };
  }

  /**
   * Check if a character exists (without loading)
   */
  async characterExists(characterId: string): Promise<boolean> {
    try {
      const filePath = this.getCharacterFilePath(characterId);
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

/**
 * Default character service instance
 */
export const characterService = new CCV3CharacterService();

// =============================================================================
// Export Types
// =============================================================================

export type { ValidatedCharacterCard };
