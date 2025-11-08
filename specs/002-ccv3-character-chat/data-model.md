# Data Model: CCV3 Direct Character Chat

**Date**: 2025-11-08
**Feature**: 002-ccv3-character-chat

## Core Entities

### 1. CCV3CharacterCard

Represents a loaded CCV3 character card with all associated data.

```typescript
interface CCV3CharacterCard {
  spec: string; // "chara_card_v3"
  spec_version: string; // "3.0"
  data: {
    name: string;
    description: string;
    tags: string[];
    creator: string;
    character_version: string;
    mes_example: string;
    extensions: Record<string, any>;
    system_prompt: string;
    post_history_instructions: string;
    first_mes: string;
    alternate_greetings: string[];
    personality: string;
    scenario: string;
    creator_notes: string;
    character_book: {
      name: string;
      description: string;
      scan_depth: number;
      token_budget: number;
      recursive_scanning: boolean;
      extensions: Record<string, any>;
      entries: LorebookEntry[];
    };
    assets: Asset[];
    nickname?: string;
    creator_notes_multilingual?: Record<string, string>;
    source?: string[];
    group_only_greetings?: string[];
    creation_date?: number;
    modification_date?: number;
  };
}

interface LorebookEntry {
  keys: string[];
  content: string;
  extensions: Record<string, any>;
  enabled: boolean;
  insertion_order: number;
  use_regex: boolean;
  constant: boolean;
}

interface Asset {
  type: 'icon' | 'image' | 'audio';
  uri: string;
  name: string;
  ext: string;
}
```

**Validation Rules**:
- Required fields: `name`, `system_prompt`, `personality`, `first_mes`
- Optional: `lorebook`, `assets`, `creator_notes`
- String length limits: name (100 chars), description (1000 chars), system_prompt (2000 chars)

---

### 2. CCV3ChatSession

Extends the existing GameSession with CCV3-specific state.

```typescript
interface CCV3ChatSession extends GameSession {
  id: string;
  userId: string;
  characterId: string; // Reference to CCV3 card
  status: 'active' | 'paused' | 'completed' | 'failed';
  createdAt: Date;
  lastActiveAt: Date;
  
  // CCV3-specific state
  character: {
    name: string;
    personality: string;
    system_prompt: string;
    scenario: string;
    lorebook: LorebookEntry[];
  };
  
  conversation: {
    messages: ChatMessage[];
    context: {
      compressedHistory: string;
      activeLorebookKeys: string[];
      lorebookInjectionCount: number;
    };
  };
  
  metadata: {
    totalMessages: number;
    tokenUsage: number;
    firstGreetingSent: boolean;
  };
}
```

**Validation Rules**:
- Session ID: timestamp + random string format
- User ID: required, max 100 chars
- Message count: unlimited but context-compressed
- Active lorebook keys: max 10 entries to prevent overflow

---

### 3. ChatMessage

Individual message in the CCV3 chat conversation.

```typescript
interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
  
  // Metadata
  metadata?: {
    // Optional: which lorebook entries were referenced
    lorebookReferences?: string[];
    // Optional: tokens used for this message
    tokenCount?: number;
    // Optional: context summary if message was compressed
    isSummary?: boolean;
  };
}
```

**Validation Rules**:
- Role: must be one of 'user', 'assistant', 'system'
- Content: required, max 4000 chars
- Timestamp: ISO 8601 format
- Summary messages: marked with `isSummary: true`

---

### 4. LorebookContext

Manages which lorebook entries are active in the current conversation.

```typescript
interface LorebookContext {
  // All available lorebook entries for the character
  availableEntries: LorebookEntry[];
  
  // Currently active entries (loaded in context)
  activeEntries: {
    entry: LorebookEntry;
    activationCount: number; // How many times referenced
    lastActivated: Date;
  }[];
  
  // Keys that have been matched in conversation
  matchedKeys: Set<string>;
  
  // Context injection strategy
  maxEntries: number; // Max entries to inject (default: 3)
  tokenBudget: number; // Max tokens for lorebook context
}
```

**Validation Rules**:
- Max entries: 3-5 entries to balance depth vs token limit
- Token budget: 1000-2000 tokens depending on model
- Matched keys: cached for session lifetime

---

## State Transitions

### Session Lifecycle

```mermaid
graph TD
    A[Create Session] --> B[Load Character]
    B --> C[Validate CCV3 Card]
    C --> D[Send First Greeting]
    D --> E[Active: Processing Messages]
    E --> F[User Sends Message]
    F --> G[Extract Lorebook Keys]
    G --> H[Update Context]
    H --> I[Generate AI Response]
    I --> J[Validate Response]
    J --> K[Add to History]
    K --> E
    L[User Pauses] --> M[Persist Session]
    N[User Resumes] --> E
    O[Session Complete] --> P[Archive Session]
```

### Lorebook Activation Flow

1. **User Message Received**
2. **Extract Keywords**: Parse user message for lorebook keys
3. **Match Entries**: Find lorebook entries with matching keys
4. **Rank by Relevance**: Score entries by key match count and recency
5. **Select Top Entries**: Choose top 3 entries within token budget
6. **Inject into Context**: Add selected entries to system prompt
7. **Update State**: Mark entries as active, increment counters

---

## Data Flow

### Message Processing Pipeline

```
1. User Input
   ↓
2. Sanitize & Validate (Zod)
   ↓
3. Add to Session History
   ↓
4. Compress Old Messages (if needed)
   ↓
5. Extract Lorebook Keys
   ↓
6. Update Lorebook Context
   ↓
7. Compose System Prompt
   - Character persona
   - Active lorebook entries
   - Conversation history (compressed)
   ↓
8. Call AI Provider (OpenAI/Anthropic)
   ↓
9. Validate Response (Zod)
   ↓
10. Extract New Lorebook Keys
    ↓
11. Update Session State
    ↓
12. Return to Client
```

---

## Storage Schema (Future)

When migrating from in-memory to database:

```sql
-- CCV3 Character Cards (metadata only, full JSON in file system)
CREATE TABLE ccv3_characters (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  file_path TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW
);

-- Chat Sessions
CREATE TABLE ccv3_chat_sessions (
  id UUID PRIMARY KEY,
  user_id VARCHAR(100) NOT NULL,
  character_id UUID REFERENCES ccv3_characters(id),
  status VARCHAR(20) NOT NULL,
  character_state JSONB NOT NULL,
  metadata JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  last_active_at TIMESTAMP DEFAULT NOW()
);

-- Chat Messages
CREATE TABLE ccv3_chat_messages (
  id UUID PRIMARY KEY,
  session_id UUID REFERENCES ccv3_chat_sessions(id),
  role VARCHAR(20) NOT NULL,
  content TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Lorebook Context Snapshots
CREATE TABLE lorebook_contexts (
  id UUID PRIMARY KEY,
  session_id UUID REFERENCES ccv3_chat_sessions(id),
  active_entries JSONB NOT NULL,
  matched_keys TEXT[] NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Type Safety

All data models are defined as TypeScript interfaces and validated with Zod schemas:

```typescript
// Example: CCV3 Character Card Validation
import { z } from 'zod';

export const lorebookEntrySchema = z.object({
  keys: z.array(z.string()).min(1),
  content: z.string().min(1),
  extensions: z.record(z.any()).optional(),
  enabled: z.boolean(),
  insertion_order: z.number().int().min(0),
  use_regex: z.boolean(),
  constant: z.boolean()
});

export const ccv3CharacterCardSchema = z.object({
  spec: z.literal('chara_card_v3'),
  spec_version: z.string(),
  data: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000),
    system_prompt: z.string().min(1).max(2000),
    personality: z.string().min(1).max(1000),
    first_mes: z.string().min(1).max(2000),
    // ... other fields with appropriate validation
  })
});

export type CCV3CharacterCard = z.infer<typeof ccv3CharacterCardSchema>;
```

---

## Summary

**Key Entities**:
1. `CCV3CharacterCard` - Character data with lorebook
2. `CCV3ChatSession` - Session state and metadata
3. `ChatMessage` - Individual messages with lorebook references
4. `LorebookContext` - Dynamic lorebook entry selection

**Key Patterns**:
- Type-safe with TypeScript + Zod validation
- Context compression for long conversations
- Dynamic lorebook injection based on keywords
- State transitions managed by session lifecycle
- Future-proof schema for database migration

---

**Created**: 2025-11-08
**Status**: Complete - Ready for implementation
