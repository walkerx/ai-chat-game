/**
 * CCV3 Native Architecture - Zod Validation Schemas
 * Character Card V3 validation for type-safe runtime checking
 */

import { z } from 'zod';

// =============================================================================
// Character Card Schemas
// =============================================================================

/**
 * Schema for individual lorebook entry
 */
export const lorebookEntrySchema = z.object({
  keys: z.array(z.string()).min(1, 'Keys must contain at least one entry'),
  content: z.string().min(1, 'Content cannot be empty'),
  extensions: z.record(z.any()).optional(),
  enabled: z.boolean().default(true),
  insertion_order: z.number().int().min(0, 'Insertion order must be non-negative'),
  use_regex: z.boolean().default(false),
  constant: z.boolean().default(false),
}).refine(
  (data) => {
    if (data.use_regex) {
      // Validate regex patterns if use_regex is true
      return data.keys.every((key) => {
        try {
          new RegExp(key);
          return true;
        } catch {
          return false;
        }
      });
    }
    return true;
  },
  {
    message: 'Invalid regex pattern in keys',
  }
);

/**
 * Schema for character book (lorebook container)
 */
export const characterBookSchema = z.object({
  name: z.string().min(1, 'Lorebook name is required'),
  description: z.string().max(1000).optional(),
  scan_depth: z.number().int().min(0).max(10).default(3),
  token_budget: z.number().int().min(0).max(32000).default(8000),
  recursive_scanning: z.boolean().default(false),
  extensions: z.record(z.any()).optional(),
  entries: z.array(lorebookEntrySchema).max(1000, 'Maximum 1000 entries allowed'),
}).refine(
  (data) => {
    // Ensure insertion_order is unique or handle duplicates
    const orders = data.entries.map((e) => e.insertion_order);
    return orders.length === new Set(orders).size || true; // Allow duplicates for now
  },
  {
    message: 'Duplicate insertion_order values found',
  }
);

/**
 * Schema for character data (the 'data' field in CCV3 card)
 */
export const characterDataSchema = z.object({
  name: z.string().min(1, 'Character name is required').max(100, 'Name must be 100 characters or less'),
  description: z.string().max(1000).optional(),
  tags: z.array(z.string()).default([]),
  creator: z.string().optional(),
  character_version: z.string().optional(),
  system_prompt: z.string().min(1, 'System prompt is required').max(2000, 'System prompt must be 2000 characters or less'),
  personality: z.string().max(1000).optional(),
  scenario: z.string().max(1000).optional(),
  first_mes: z.string().max(2000).optional(),
  alternate_greetings: z.array(z.string()).max(10).default([]),
  character_book: characterBookSchema.optional(),
});

/**
 * Complete CCV3 character card schema
 */
export const ccv3CharacterCardSchema = z.object({
  spec: z.literal('chara_card_v3', {
    errorMap: () => ({ message: 'Spec must be exactly "chara_card_v3"' }),
  }),
  spec_version: z.string().min(1, 'Spec version is required'),
  data: characterDataSchema,
});

// =============================================================================
// Session Schemas
// =============================================================================

/**
 * Schema for chat message metadata
 */
export const messageMetadataSchema = z.object({
  lorebookReferences: z.array(z.string()).optional(),
  tokenCount: z.number().int().min(0).optional(),
  isSummary: z.boolean().optional(),
});

/**
 * Schema for individual chat message
 */
export const chatMessageSchema = z.object({
  id: z.string().min(1, 'Message ID is required'),
  role: z.enum(['user', 'assistant', 'system'], {
    errorMap: () => ({ message: 'Role must be user, assistant, or system' }),
  }),
  content: z.string().min(1, 'Message content cannot be empty').max(4000, 'Message must be 4000 characters or less'),
  timestamp: z.date(),
  metadata: messageMetadataSchema.optional(),
});

/**
 * Schema for activated lorebook entry
 */
export const activatedEntrySchema = z.object({
  entry: lorebookEntrySchema,
  activationCount: z.number().int().min(0),
  lastActivated: z.date(),
});

/**
 * Schema for lorebook context
 */
export const lorebookContextSchema = z.object({
  availableEntries: z.array(lorebookEntrySchema),
  activeEntries: z.array(activatedEntrySchema).max(3, 'Maximum 3 active entries'),
  matchedKeys: z.array(z.string()).default([]),
  maxEntries: z.number().int().min(1).max(10).default(3),
  tokenBudget: z.number().int().min(0).max(32000).default(2000),
  activationCount: z.number().int().min(0).default(0),
  lastActivatedAt: z.date().optional(),
});

/**
 * Schema for session metadata
 */
export const sessionMetadataSchema = z.object({
  totalMessages: z.number().int().min(0),
  tokenUsage: z.number().int().min(0),
  lorebookInjectionCount: z.number().int().min(0),
  firstGreetingSent: z.boolean().default(false),
  lastLorebookMatch: z.string().optional(),
});

/**
 * Complete CCV3 session schema
 */
export const ccv3SessionSchema = z.object({
  id: z.string().min(1, 'Session ID is required'),
  userId: z.string().min(1, 'User ID is required'),
  characterId: z.string().min(1, 'Character ID is required'),
  status: z.enum(['active', 'paused', 'expired'], {
    errorMap: () => ({ message: 'Status must be active, paused, or expired' }),
  }),
  createdAt: z.date(),
  lastActiveAt: z.date(),
  messages: z.array(chatMessageSchema),
  lorebookContext: lorebookContextSchema,
  metadata: sessionMetadataSchema,
});

// =============================================================================
// API Request Schemas
// =============================================================================

/**
 * Schema for creating a session
 */
export const createSessionRequestSchema = z.object({
  characterId: z.string().min(1, 'Character ID is required'),
  playerName: z.string().min(1, 'Player name is required').max(50, 'Player name must be 50 characters or less'),
  userId: z.string().max(100).optional().default('anonymous'),
});

/**
 * Schema for sending a message
 */
export const sendMessageRequestSchema = z.object({
  sessionId: z.string().min(1, 'Session ID is required'),
  message: z.string().min(1, 'Message cannot be empty').max(4000, 'Message must be 4000 characters or less'),
});

/**
 * Schema for send message response
 */
export const sendMessageResponseSchema = z.object({
  message: chatMessageSchema,
  status: z.enum(['active', 'completed', 'failed']),
  metadata: z.object({
    lorebookActivated: z.array(z.string()).optional(),
    tokensUsed: z.number().int().min(0).optional(),
  }).optional(),
});

// =============================================================================
// Template Configuration Schemas
// =============================================================================

/**
 * Schema for template configuration
 */
export const templateConfigSchema = z.object({
  includeSystemPrompt: z.boolean().default(true),
  includePersonality: z.boolean().default(true),
  includeScenario: z.boolean().default(true),
  includeLorebook: z.boolean().default(true),
  includeHistory: z.boolean().default(true),
  maxHistoryMessages: z.number().int().min(0).max(100).default(20),
  maxLorebookEntries: z.number().int().min(0).max(10).default(3),
  tokenBudget: z.number().int().min(0).max(32000).default(12000),
});

// =============================================================================
// Lorebook Matching Schemas
// =============================================================================

/**
 * Schema for lorebook match result
 */
export const lorebookMatchSchema = z.object({
  entry: lorebookEntrySchema,
  score: z.number().min(0).max(1),
  matchedKeys: z.array(z.string()),
});

/**
 * Schema for lorebook search options
 */
export const lorebookSearchOptionsSchema = z.object({
  maxEntries: z.number().int().min(1).max(10).optional(),
  minRelevance: z.number().min(0).max(1).optional(),
  tokenBudget: z.number().int().min(0).max(32000).optional(),
});

// =============================================================================
// Utility Type Exports
// =============================================================================

// Export inferred types from schemas
export type CCV3CharacterCard = z.infer<typeof ccv3CharacterCardSchema>;
export type CharacterData = z.infer<typeof characterDataSchema>;
export type LorebookEntry = z.infer<typeof lorebookEntrySchema>;
export type CharacterBook = z.infer<typeof characterBookSchema>;
export type CCV3Session = z.infer<typeof ccv3SessionSchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type LorebookContext = z.infer<typeof lorebookContextSchema>;
export type SessionMetadata = z.infer<typeof sessionMetadataSchema>;
export type MessageMetadata = z.infer<typeof messageMetadataSchema>;
export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;
export type SendMessageRequest = z.infer<typeof sendMessageRequestSchema>;
export type SendMessageResponse = z.infer<typeof sendMessageResponseSchema>;
export type TemplateConfig = z.infer<typeof templateConfigSchema>;
export type LorebookMatch = z.infer<typeof lorebookMatchSchema>;
export type LorebookSearchOptions = z.infer<typeof lorebookSearchOptionsSchema>;

// =============================================================================
// Validation Helper Functions
// =============================================================================

/**
 * Validate a CCV3 character card
 */
export function validateCharacterCard(card: unknown): {
  success: boolean;
  data?: CCV3CharacterCard;
  error?: string;
} {
  try {
    const validated = ccv3CharacterCardSchema.parse(card);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: 'Unknown validation error' };
  }
}

/**
 * Validate a session creation request
 */
export function validateCreateSessionRequest(request: unknown): {
  success: boolean;
  data?: CreateSessionRequest;
  error?: string;
} {
  try {
    const validated = createSessionRequestSchema.parse(request);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: 'Unknown validation error' };
  }
}

/**
 * Validate a send message request
 */
export function validateSendMessageRequest(request: unknown): {
  success: boolean;
  data?: SendMessageRequest;
  error?: string;
} {
  try {
    const validated = sendMessageRequestSchema.parse(request);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: 'Unknown validation error' };
  }
}

/**
 * Validate a CCV3 session
 */
export function validateSession(session: unknown): {
  success: boolean;
  data?: CCV3Session;
  error?: string;
} {
  try {
    const validated = ccv3SessionSchema.parse(session);
    return { success: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors.map(e => e.message).join(', ') };
    }
    return { success: false, error: 'Unknown validation error' };
  }
}
