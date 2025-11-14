/**
 * Character Management Module
 * Character card loading, validation, and management
 */

export { CharacterService, characterService } from './service';

// Re-export from schemas (includes types)
export {
  ccv3CharacterCardSchema,
  characterDataSchema,
  createSessionRequestSchema,
  sendMessageRequestSchema,
  validateCreateSessionRequest,
  validateSendMessageRequest,
  validateCharacterCard,
  type CCV3CharacterCard,
  type CharacterData,
  type LorebookEntry,
  type CharacterBook,
  type CreateSessionRequest,
  type SendMessageRequest
} from './schemas';

// Re-export CCV3 sub-module
// export * as CCV3 from './ccv3';
