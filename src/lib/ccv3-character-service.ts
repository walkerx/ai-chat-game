import fs from 'fs';
import path from 'path';
import { CCV3CharacterCard, CharacterSummary } from './types';
import {
  ccv3CharacterCardSchema,
  type CCV3CharacterCard as ZodCCV3CharacterCard,
  type CharacterSummary as ZodCharacterSummary
} from './ccv3-schemas';

const CARDS_DIRECTORY = '@cards';

export class CCV3CharacterService {
  private static instance: CCV3CharacterService;
  private characterCache: Map<string, CCV3CharacterCard> = new Map();
  private lastScan: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  private constructor() {}

  public static getInstance(): CCV3CharacterService {
    if (!CCV3CharacterService.instance) {
      CCV3CharacterService.instance = new CCV3CharacterService();
    }
    return CCV3CharacterService.instance;
  }

  /**
   * List all available CCV3 character cards
   */
  public async listCharacters(): Promise<CharacterSummary[]> {
    try {
      // Check if we need to rescan
      const now = Date.now();
      if (now - this.lastScan < this.CACHE_DURATION && this.characterCache.size > 0) {
        return Array.from(this.characterCache.values()).map((card) => ({
          id: this.getCharacterIdFromFile(card),
          name: card.data.name,
          description: card.data.description || '',
          tags: card.data.tags || [],
          filePath: this.getCharacterFilePath(card)
        }));
      }

      // Clear cache and rescan
      this.characterCache.clear();

      const cardsDir = path.resolve(process.cwd(), CARDS_DIRECTORY);

      // Check if cards directory exists
      if (!fs.existsSync(cardsDir)) {
        console.warn(`Cards directory not found: ${cardsDir}`);
        return [];
      }

      // Get all .json files
      const files = fs.readdirSync(cardsDir)
        .filter(file => file.endsWith('.json') || file.endsWith('.charx'));

      const characters: CharacterSummary[] = [];

      for (const file of files) {
        try {
          const filePath = path.join(cardsDir, file);
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          const cardData = JSON.parse(fileContent);

          // Validate with Zod
          const validatedCard = ccv3CharacterCardSchema.parse(cardData);

          // Cache the card
          this.characterCache.set(file, validatedCard);

          // Add to results
          characters.push({
            id: this.getCharacterIdFromFilename(file),
            name: validatedCard.data.name,
            description: validatedCard.data.description || '',
            tags: validatedCard.data.tags || [],
            filePath: `${CARDS_DIRECTORY}/${file}`
          });
        } catch (error) {
          console.error(`Error loading character card ${file}:`, error);
          // Skip invalid cards but continue processing others
        }
      }

      this.lastScan = now;
      return characters;
    } catch (error) {
      console.error('Error listing character cards:', error);
      return [];
    }
  }

  /**
   * Get a character by ID
   */
  public async getCharacterById(characterId: string): Promise<CCV3CharacterCard | null> {
    try {
      // Check cache first
      const filename = this.getFilenameFromId(characterId);
      if (this.characterCache.has(filename)) {
        return this.characterCache.get(filename)!;
      }

      // Load from file
      const card = await this.loadCharacterCard(characterId);
      if (card) {
        this.characterCache.set(this.getFilenameFromId(characterId), card);
      }
      return card;
    } catch (error) {
      console.error(`Error loading character ${characterId}:`, error);
      return null;
    }
  }

  /**
   * Load and validate a CCV3 character card
   */
  public async loadCharacterCard(characterId: string): Promise<CCV3CharacterCard | null> {
    try {
      const filename = this.getFilenameFromId(characterId);
      const filePath = path.resolve(process.cwd(), CARDS_DIRECTORY, filename);

      // Check if file exists
      if (!fs.existsSync(filePath)) {
        console.error(`Character card not found: ${filePath}`);
        return null;
      }

      // Read and parse file
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const cardData = JSON.parse(fileContent);

      // Validate with Zod schema
      const validatedCard = ccv3CharacterCardSchema.parse(cardData);

      return validatedCard;
    } catch (error) {
      console.error(`Error loading character card ${characterId}:`, error);
      return null;
    }
  }

  /**
   * Validate a CCV3 character card object
   */
  public validateCharacterCard(cardData: unknown): {
    success: boolean;
    data?: CCV3CharacterCard;
    errors?: string[];
  } {
    try {
      const validatedCard = ccv3CharacterCardSchema.parse(cardData);
      return {
        success: true,
        data: validatedCard
      };
    } catch (error) {
      if (error instanceof Error && 'issues' in error) {
        const zodError = error as any;
        const errors = zodError.issues.map((issue: any) =>
          `${issue.path.join('.')}: ${issue.message}`
        );
        return {
          success: false,
          errors
        };
      }
      return {
        success: false,
        errors: ['Unknown validation error']
      };
    }
  }

  /**
   * Extract character name from card
   */
  public getCharacterName(card: CCV3CharacterCard): string {
    return card.data.name;
  }

  /**
   * Extract character persona (personality + system_prompt)
   */
  public getCharacterPersona(card: CCV3CharacterCard): string {
    const parts = [];
    if (card.data.personality) {
      parts.push(`Personality: ${card.data.personality}`);
    }
    if (card.data.scenario) {
      parts.push(`Scenario: ${card.data.scenario}`);
    }
    return parts.join('\n\n');
  }

  /**
   * Extract system prompt for AI
   */
  public getSystemPrompt(card: CCV3CharacterCard): string {
    return card.data.system_prompt;
  }

  /**
   * Get first message from card
   */
  public getFirstMessage(card: CCV3CharacterCard): string {
    return card.data.first_mes;
  }

  /**
   * Get alternate greetings
   */
  public getAlternateGreetings(card: CCV3CharacterCard): string[] {
    return card.data.alternate_greetings || [];
  }

  /**
   * Get lorebook entries from card
   */
  public getLorebookEntries(card: CCV3CharacterCard) {
    return card.data.character_book?.entries || [];
  }

  /**
   * Check if character has lorebook
   */
  public hasLorebook(card: CCV3CharacterCard): boolean {
    return this.getLorebookEntries(card).length > 0;
  }

  /**
   * Get character ID from filename
   */
  private getCharacterIdFromFilename(filename: string): string {
    // Remove extension and return as-is for now
    // In a real implementation, you might want to sanitize or transform this
    return filename.replace(/\.(json|charx)$/, '');
  }

  /**
   * Get filename from character ID
   */
  private getFilenameFromId(characterId: string): string {
    // Add .json extension if not present
    if (characterId.endsWith('.json') || characterId.endsWith('.charx')) {
      return characterId;
    }
    return `${characterId}.json`;
  }

  /**
   * Get character ID from card (for internal use)
   */
  private getCharacterIdFromFile(card: CCV3CharacterCard): string {
    // This is a placeholder - in a real implementation, you might use
    // a hash of the card content or another unique identifier
    return card.data.name.toLowerCase().replace(/\s+/g, '-');
  }

  /**
   * Get file path for character card (for internal use)
   */
  private getCharacterFilePath(card: CCV3CharacterCard): string {
    // This is a placeholder - in a real implementation, you might track
    // which file the card was loaded from
    return `${CARDS_DIRECTORY}/${this.getCharacterIdFromFile(card)}.json`;
  }

  /**
   * Clear the character cache
   */
  public clearCache(): void {
    this.characterCache.clear();
    this.lastScan = 0;
  }

  /**
   * Get cache statistics
   */
  public getCacheStats(): { size: number; lastScan: number } {
    return {
      size: this.characterCache.size,
      lastScan: this.lastScan
    };
  }
}

// Export singleton instance
export const getCCV3CharacterService = () => CCV3CharacterService.getInstance();
