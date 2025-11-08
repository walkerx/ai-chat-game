# Data Model: CCV3 Native Architecture

**Feature**: CCV3 Native Architecture Redesign
**Date**: 2025-11-08
**Phase**: 1 - Design & Contracts

## Core Entities

### 1. CCV3CharacterCard

**Purpose**: Direct representation of CCV3 character card format

**Fields**:
- `spec: 'chara_card_v3'` (constant)
- `spec_version: string` (e.g., "3.0")
- `data: CharacterData`

**CharacterData**:
- `name: string` (required, max 100 chars)
- `description?: string` (optional, max 1000 chars)
- `tags: string[]` (array of character tags)
- `creator?: string` (author of card)
- `character_version?: string` (version identifier)
- `system_prompt: string` (required, max 2000 chars) - Core character definition
- `personality?: string` (optional, max 1000 chars) - Character traits
- `scenario?: string` (optional, max 1000 chars) - Setting context
- `first_mes?: string` (optional, max 2000 chars) - Opening message
- `alternate_greetings: string[]` (array of alternative openings)
- `character_book?: CharacterBook` (optional lorebook)

**Validation Rules**:
- `name` is required and must be unique per card
- `system_prompt` is required for character definition
- `spec` must exactly match "chara_card_v3"
- `tags` are optional but help with character categorization
- `first_mes` serves as default greeting if no user message provided

**State Transitions**:
```
Unloaded → Validated → Cached → Active Session
       ↓
    Invalid (validation failed)
```

---

### 2. LorebookEntry

**Purpose**: Individual knowledge entries with context-aware activation

**Fields**:
- `keys: string[]` (keywords that trigger this entry)
- `content: string` (the knowledge content to inject)
- `extensions?: Record<string, any>` (metadata/extra data)
- `enabled: boolean` (whether entry is active)
- `insertion_order: number` (priority: lower = higher priority)
- `use_regex: boolean` (if true, keys are regex patterns)
- `constant: boolean` (always include regardless of context)

**Validation Rules**:
- `keys` must contain at least one non-empty string
- `content` must be non-empty when enabled
- `insertion_order` must be non-negative integer
- `use_regex` with invalid regex patterns should be handled gracefully
- Maximum 1000 entries per character book

**State Transitions**:
```
Available → Matched → Activated → Injected → Expired
     ↓
   Disabled
```

**Relationships**:
- Belongs to exactly one CharacterBook
- Can be activated multiple times per session
- Activation tracked in session metadata

---

### 3. CharacterBook

**Purpose**: Container for lorebook entries and configuration

**Fields**:
- `name: string` (required) - Name of lorebook
- `description?: string` (optional, max 1000 chars)
- `scan_depth: number` (0-10, default 3) - How many messages back to scan
- `token_budget: number` (0-32000, default 8000) - Max tokens for lorebook
- `recursive_scanning: boolean` (default false) - Scan previous summaries
- `extensions?: Record<string, any>` (metadata)
- `entries: LorebookEntry[]` (array of knowledge entries)

**Validation Rules**:
- `scan_depth` controls how far back to look for keyword matches
- `token_budget` limits total lorebook content per AI call
- `entries` can be empty but must be valid if present
- `name` is required and helps identify the lorebook

**State Transitions**:
```
Empty → Populated → Configured → Active
    ↓
   Invalid
```

---

### 4. CCV3Session

**Purpose**: Persistent conversation instance between user and character

**Fields**:
- `id: string` (unique session identifier)
- `userId: string` (owner of session)
- `characterId: string` (reference to character card)
- `status: 'active' | 'paused' | 'expired'` (session state)
- `createdAt: Date` (when session started)
- `lastActiveAt: Date` (last message timestamp)
- `messages: ChatMessage[]` (full conversation history)
- `lorebookContext: LorebookContext` (current lorebook state)
- `metadata: SessionMetadata` (usage statistics)

**Validation Rules**:
- `id` must be unique across all sessions
- `userId` cannot be null/empty
- `characterId` must reference existing character
- `messages` ordered chronologically
- `lastActiveAt` updated on each message
- Sessions auto-expire after 30 days of inactivity

**State Transitions**:
```
Active → Paused → Expired
  ↓         ↓
  Failed (error state)
```

**Relationships**:
- Belongs to one user (one-to-many)
- Uses one character (one-to-one)
- Contains many messages (one-to-many)
- References one lorebook context (one-to-one)

---

### 5. ChatMessage

**Purpose**: Individual message in conversation

**Fields**:
- `id: string` (unique message ID)
- `role: 'user' | 'assistant' | 'system'` (sender type)
- `content: string` (message text, max 4000 chars)
- `timestamp: Date` (when message created)
- `metadata?: MessageMetadata` (optional extra data)

**MessageMetadata**:
- `lorebookReferences?: string[]` (activated lorebook entry summaries)
- `tokenCount?: number` (tokens used for this message)
- `isSummary?: boolean` (if this is a compressed history summary)

**Validation Rules**:
- `id` must be unique per session
- `role` determines who sent message
- `content` must be non-empty
- `timestamp` set automatically on creation
- `metadata` is optional but tracked when available

**State Transitions**:
```
Created → In History → Archived (when compressed)
```

**Relationships**:
- Belongs to one CCV3Session (many-to-one)
- Ordered by timestamp within session

---

### 6. LorebookContext

**Purpose**: Runtime state for lorebook matching and activation

**Fields**:
- `availableEntries: LorebookEntry[]` (all entries in character book)
- `activeEntries: ActivatedEntry[]` (currently activated entries)
- `matchedKeys: string[]` (keywords matched in last message)
- `maxEntries: number` (3, maximum to activate per message)
- `tokenBudget: number` (2000, max tokens for injection)
- `activationCount: number` (total activations this session)
- `lastActivatedAt?: Date` (timestamp of last activation)

**ActivatedEntry**:
- `entry: LorebookEntry` (the actual entry)
- `activationCount: number` (times activated)
- `lastActivated: Date` (last activation time)

**Validation Rules**:
- `activeEntries` capped at `maxEntries`
- Total token count of active entries ≤ `tokenBudget`
- Activation history tracked for analytics
- Context reset on new message processing

**State Transitions**:
```
Idle → Matching → Activated → Expired
    ↓
   Reset
```

---

### 7. SessionMetadata

**Purpose**: Usage statistics and session analytics

**Fields**:
- `totalMessages: number` (count of all messages)
- `tokenUsage: number` (cumulative tokens consumed)
- `lorebookInjectionCount: number` (total lorebook activations)
- `firstGreetingSent: boolean` (if initial message sent)
- `lastLorebookMatch?: string` (last matched keyword)

**Validation Rules**:
- Counters increment only, never decrement
- `tokenUsage` includes prompt + response tokens
- `lorebookInjectionCount` increments per activated entry
- All metrics persist across session resume

**State Transitions**:
```
Initial → Updated → Persisted
```

---

## Entity Relationships Diagram

```
┌─────────────────────┐
│   CCV3CharacterCard │
│                     │
│  system_prompt      │
│  personality        │
│  scenario           │
│  character_book ────┼──┐
└─────────────────────┘  │
         │                │
         │ has one        │
         ▼                │
┌─────────────────────┐   │
│    CharacterBook    │   │
│                     │   │
│  entries: [] ───────┼───┘
│  scan_depth         │
│  token_budget       │
└─────────────────────┘
         │
         │ contains
         ▼
    ┌──────────────┐
    │ LorebookEntry│
    │              │
    │ keys: []     │
    │ content      │
    │ enabled      │
    └──────────────┘

┌─────────────────────┐
│     CCV3Session     │
│                     │
│  id                 │
│  userId             │
│  characterId ───────┼──┐
│  status             │  │
│  messages: [] ──────┼──┼──┐
│  lorebookContext    │  │  │
│  metadata           │  │  │
└─────────────────────┘  │  │
         │                │  │
         │ uses            │  │
         │ belongs to      │  │
         ▼                │  │
    ┌──────────┐          │  │
    │  User    │          │  │
    │          │          │  │
    └──────────┘          │  │
                         │  │
    ┌─────────────────────┘  │
    │                       │
    ▼                       │
┌──────────────┐            │
│ ChatMessage  │            │
│              │            │
│  id          │            │
│  role        │            │
│  content     │            │
│  timestamp   │            │
└──────────────┘            │
                            │
    ┌───────────────────────┘
    │
    ▼
┌───────────────┐
│  Message      │
│  Metadata     │
│               │
│  lorebookRefs │
│  tokenCount   │
└───────────────┘
```

---

## Validation Schemas (Zod)

All entities validated using Zod schemas:

```typescript
// CCV3CharacterCard
export const ccv3CharacterCardSchema = z.object({
  spec: z.literal('chara_card_v3'),
  spec_version: z.string(),
  data: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional(),
    tags: z.array(z.string()).default([]),
    system_prompt: z.string().max(2000),
    personality: z.string().max(1000).optional(),
    scenario: z.string().max(1000).optional(),
    first_mes: z.string().max(2000).optional(),
    character_book: characterBookSchema.optional()
  })
});

// Additional schemas follow same pattern...
```

---

## Data Flow

```
1. Load Character Card
   CCV3CharacterCard (JSON) → Validate → Store in Memory

2. Create Session
   User Request → CCV3Session → Initialize Context

3. Process Message
   User Input → Extract Keywords → Match Lorebook →
   Compose Prompt → Call AI → Validate Response →
   Store Message → Update Context

4. Persist Session
   In-Memory (MVP) → Database (Future)
```

---

## Storage Strategy (MVP → Future)

**MVP (Current)**:
- In-memory Map storage
- Session lost on server restart
- Simple and fast for development

**Future (Roadmap)**:
- PostgreSQL database
- Prisma ORM
- Redis for session caching
- Indexed queries for performance

---

**Status**: Data model complete and validated
**Next**: API contract definitions
