import { z } from 'zod';

// === Lorebook Entry Schema ===
export const lorebookEntrySchema = z.object({
  keys: z.array(z.string()).default([]),
  content: z.string().default(''),
  extensions: z.record(z.any()).optional(),
  enabled: z.boolean().default(true),
  insertion_order: z.number().int().min(0).default(0),
  use_regex: z.boolean().default(false),
  constant: z.boolean().default(false)
});

// === Asset Schema ===
export const assetSchema = z.object({
  type: z.enum(['icon', 'image', 'audio']),
  uri: z.string().min(1, 'Asset URI cannot be empty'),
  name: z.string().min(1, 'Asset name cannot be empty'),
  ext: z.string().min(1, 'Asset extension cannot be empty')
});

// === Character Book Schema ===
export const characterBookSchema = z.object({
  name: z.string().min(1, 'Character book name cannot be empty'),
  description: z.string().max(1000, 'Character book description too long').optional(),
  scan_depth: z.number().int().min(0).max(10).default(3),
  token_budget: z.number().int().min(0).max(32000).default(8000),
  recursive_scanning: z.boolean().default(false),
  extensions: z.record(z.any()).optional(),
  entries: z.array(lorebookEntrySchema).default([])
});

// === CCV3 Character Card Schema ===
export const ccv3CharacterCardSchema = z.object({
  spec: z.literal('chara_card_v3', {
    errorMap: () => ({ message: 'CCV3 card must have spec field set to "chara_card_v3"' })
  }),
  spec_version: z.string().min(1, 'Spec version cannot be empty'),
  data: z.object({
    name: z.string().min(1, 'Character name cannot be empty').max(100, 'Character name too long'),
    description: z.string().max(1000, 'Description too long').optional(),
    tags: z.array(z.string()).default([]),
    creator: z.string().optional(),
    character_version: z.string().optional(),
    mes_example: z.string().optional(),
    extensions: z.record(z.any()).optional(),
    system_prompt: z.string().max(2000, 'System prompt too long').default(''),
    post_history_instructions: z.string().optional(),
    first_mes: z.string().max(2000, 'First message too long').default(''),
    alternate_greetings: z.array(z.string()).default([]),
    personality: z.string().max(1000, 'Personality too long').default(''),
    scenario: z.string().max(1000, 'Scenario too long').optional(),
    creator_notes: z.string().optional(),
    character_book: characterBookSchema.optional(),
    assets: z.array(assetSchema).default([]),
    nickname: z.string().optional(),
    creator_notes_multilingual: z.record(z.string()).optional(),
    source: z.array(z.string()).optional(),
    group_only_greetings: z.array(z.string()).optional(),
    creation_date: z.number().optional(),
    modification_date: z.number().optional()
  })
});

// === Chat Message Schema ===
export const chatMessageSchema = z.object({
  id: z.string().min(1, 'Message ID cannot be empty'),
  role: z.enum(['user', 'assistant', 'system'], {
    errorMap: () => ({ message: 'Message role must be user, assistant, or system' })
  }),
  content: z.string().min(1, 'Message content cannot be empty').max(4000, 'Message too long'),
  timestamp: z.coerce.date(),
  metadata: z.object({
    lorebookReferences: z.array(z.string()).optional(),
    tokenCount: z.number().int().min(0).optional(),
    isSummary: z.boolean().optional()
  }).optional()
});

// === Lorebook Context Schema ===
export const lorebookContextSchema = z.object({
  availableEntries: z.array(lorebookEntrySchema),
  activeEntries: z.array(z.object({
    entry: lorebookEntrySchema,
    activationCount: z.number().int().min(0),
    lastActivated: z.coerce.date()
  })),
  matchedKeys: z.instanceof(Set).or(z.array(z.string())),
  maxEntries: z.number().int().min(1).max(10).default(3),
  tokenBudget: z.number().int().min(0).max(5000).default(2000)
});

// === API Request Schemas ===

export const createSessionSchema = z.object({
  characterId: z.string().min(1, 'Character ID cannot be empty'),
  playerName: z.string().min(1, 'Player name cannot be empty').max(50, 'Player name too long'),
  userId: z.string().max(100, 'User ID too long').optional().default('anonymous'),
  initialMessage: z.string().max(4000, 'Initial message too long').optional()
});

export const sendMessageSchema = z.object({
  sessionId: z.string().min(1, 'Session ID cannot be empty'),
  message: z.string().min(1, 'Message cannot be empty').max(4000, 'Message too long')
});

export const listCharactersQuerySchema = z.object({
  userId: z.string().max(100, 'User ID too long').optional()
});

export const listSessionsQuerySchema = z.object({
  userId: z.string().max(100, 'User ID too long').optional(),
  status: z.enum(['active', 'paused', 'completed', 'failed']).optional()
});

// === API Response Schemas ===

export const characterSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().optional(),
  tags: z.array(z.string()),
  filePath: z.string().min(1)
});

export const sessionSummarySchema = z.object({
  id: z.string().min(1),
  characterName: z.string().min(1),
  status: z.enum(['active', 'paused', 'completed', 'failed']),
  lastMessage: z.string().optional(),
  lastActiveAt: z.string(),
  totalMessages: z.number().int().min(0)
});

export const ccv3ChatSessionSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  characterId: z.string().min(1),
  status: z.enum(['active', 'paused', 'completed', 'failed']),
  createdAt: z.coerce.date(),
  lastActiveAt: z.coerce.date(),
  character: z.object({
    name: z.string().min(1),
    personality: z.string().min(1),
    system_prompt: z.string().min(1),
    scenario: z.string().optional(),
    lorebook: z.array(lorebookEntrySchema)
  }),
  conversation: z.object({
    messages: z.array(chatMessageSchema),
    context: z.object({
      compressedHistory: z.string(),
      activeLorebookKeys: z.array(z.string()),
      lorebookInjectionCount: z.number().int().min(0)
    })
  }),
  metadata: z.object({
    totalMessages: z.number().int().min(0),
    tokenUsage: z.number().int().min(0),
    firstGreetingSent: z.boolean()
  })
});

export const sendMessageResponseSchema = z.object({
  success: z.boolean(),
  response: z.object({
    message: chatMessageSchema,
    status: z.enum(['active', 'completed', 'failed']),
    metadata: z.object({
      lorebookActivated: z.array(z.string()).optional(),
      tokensUsed: z.number().int().min(0)
    })
  })
});

// === Error Schema ===
export const errorSchema = z.object({
  error: z.string(),
  message: z.string().optional(),
  code: z.string().optional()
});

// === Type Inference ===
export type CCV3CharacterCard = z.infer<typeof ccv3CharacterCardSchema>;
export type LorebookEntry = z.infer<typeof lorebookEntrySchema>;
export type ChatMessage = z.infer<typeof chatMessageSchema>;
export type CreateSessionRequest = z.infer<typeof createSessionSchema>;
export type SendMessageRequest = z.infer<typeof sendMessageSchema>;
export type CharacterSummary = z.infer<typeof characterSummarySchema>;
export type SessionSummary = z.infer<typeof sessionSummarySchema>;
export type CCV3ChatSession = z.infer<typeof ccv3ChatSessionSchema>;
export type SendMessageResponse = z.infer<typeof sendMessageResponseSchema>;
