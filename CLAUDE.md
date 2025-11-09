# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an **AI-driven text-based game engine** built with Next.js 14, TypeScript, and Tailwind CSS. It uses AI models (OpenAI GPT-4 and Anthropic Claude) to generate interactive narrative experiences through prompt templates. The engine supports multiple game genres including fantasy adventure, mystery detective, and survival horror.

## Common Commands

```bash
# Development
npm run dev              # Start development server (http://localhost:3000)
npm run build            # Build production bundle
npm start               # Start production server

# Quality Checks
npm run lint            # Run ESLint
npm run typecheck       # Run TypeScript compiler check (no emit)
./start.sh              # Full dev setup script with checks

# Single Commands
npx tsc --noEmit        # Run typecheck independently
npx next lint           # Run lint independently
```

## Environment Configuration

Required environment variables in `.env.local`:

```bash
# Required - AI API Keys
OPENAI_API_KEY=sk-...           # Get from https://platform.openai.com/api-keys
ANTHROPIC_API_KEY=sk-ant-...    # Get from https://console.anthropic.com/

# Optional
OPENAI_BASE_URL=https://api.openai.com/v1  # For custom OpenAI-compatible endpoints
DATABASE_URL=postgresql://...                # Future: PostgreSQL integration
NEXT_PUBLIC_SUPABASE_URL=...                 # Future: Supabase integration
```

## High-Level Architecture

### Core Components

**1. Game Engine** (`src/lib/game-engine.ts`)

- Single instance using globalThis for persistence across Next.js hot reloads
- Manages game sessions, turn processing, and state transitions
- Key method: `createSession()` → `processTurn()` → returns `GameResponse`
- Session storage: In-memory Map (will be replaced with database)

**2. Template System** (`src/lib/templates/`)

- **4-layer architecture**: Base Rules → Genre Rules → World Setting → Instance Config
- TemplateRepository singleton stores all available game templates
- Each template includes Zod validation schema for AI responses
- Built-in templates: `fantasy-adventure`, `mystery-detective`, `survival-horror`

**3. Template Engine** (`src/lib/template-engine.ts`)

- Composes prompts from template layers + game context
- Handles context compression (keeps last 10 turns + summary of older history)
- Validates AI responses against template schema using Zod
- MAX_CONTEXT_TOKENS: 12,000 (GPT-4 limit)

**4. AI Provider Factory** (`src/lib/ai-providers/factory.ts`)

- Provider-agnostic interface for multiple AI services
- Currently supports: OpenAI, Anthropic
- Easily extensible for new providers

### Data Flow

```text
Player Input → API Route → GameEngine.processTurn()
    ↓
TemplateEngine.composePrompt() builds context-aware prompt
    ↓
AIProvider.chat() calls OpenAI/Anthropic
    ↓
TemplateEngine.validateResponse() validates with Zod schema
    ↓
GameResponse returned to UI (description, choices, scene, status)
```

### API Routes (Next.js App Router)

#### CCV3 Character Chat
- `GET /api/characters` - List available characters
- `GET /api/characters/[id]` - Get character details
- `GET /api/conversations` - List user conversations
- `POST /api/conversations` - Create new conversation
- `GET /api/conversations/[id]` - Get conversation details
- `DELETE /api/conversations/[id]` - Delete conversation
- `GET /api/conversations/[id]/messages` - Get conversation messages
- `POST /api/conversations/[id]/messages` - Send message to character

#### Game Engine (Legacy)
- `POST /api/game/create-session` - Initialize new game from template
- `POST /api/game/process-turn` - Send player input, get AI response
- `GET /api/game/session/[id]` - Retrieve session state
- `GET /api/templates` - List available game templates

### Session Structure (Game Engine)

```typescript
GameSession {
  id: string
  userId: string
  templateId: string
  status: 'active' | 'paused' | 'completed' | 'failed'
  state: {
    player: { stats, inventory, location, health }
    npcs: { [id]: NPCState }
    world: Record<string, any>
    turnCount: number
  }
  history: GameMessage[]  // Full conversation log
  metadata: { tokensUsed, totalTurns, createdAt }
}
```

### Conversation Structure (CCV3 Character Chat)

```typescript
CCV3Session {
  id: string
  userId: string
  characterId: string
  status: 'active' | 'paused' | 'expired'
  createdAt: Date
  lastActiveAt: Date
  messages: ChatMessage[]  // Full chat history
  lorebookContext: LorebookContext
  metadata: SessionMetadata
}
```

### Key Types

**Game Engine** (`src/lib/types.ts`):
- `GameSession` - Complete session state
- `GameResponse` - AI output format (description, choices, scene, status)
- `PromptTemplate` - 4-layer template definition with Zod schema
- `GameContext` - Runtime context passed to template engine

**CCV3 Character Chat** (`src/lib/ccv3/types.ts`):
- `CCV3Session` - Complete conversation state
- `ChatMessage` - Individual message in conversation
- `CCV3CharacterCard` - Character Card V3 format
- `LorebookEntry` - Knowledge base entry
- `ConversationSummary` - Conversation list item

## Development Patterns

### Adding a New Game Template

1. Create file in `src/lib/templates/my-template.ts`

2. Define 4 layers:

   ```typescript
   const myTemplate: PromptTemplate = {
     id: 'my-template',
     version: '1.0.0',
     layers: {
       base: { /* universal rules */ },
       genre: { /* game type mechanics */ },
       world: { /* setting details */ },
       instance: { /* player-specific config */ }
     },
     responseSchema: z.object({ /* expected AI output */ }),
     aiParameters: { model, temperature, maxTokens }
   }
   ```

3. Register in `src/lib/templates/index.ts`

### Adding a New AI Provider

1. Implement `AIProvider` interface in `src/lib/ai-providers/`
2. Register in `AIProviderFactory` (factory.ts)
3. Provider must implement: `chat(messages, config)` → response

### Session Persistence

**Current**: In-memory Map in `CCV3SessionManager.sessionStore` and `GameEngine.sessionStore`

- Persists during dev mode via globalThis singleton
- Lost on server restart

**Planned**: Database integration (PostgreSQL + Prisma)

- Prisma already in dependencies (v5.8.1)
- `GameEngine.saveSession()` and `loadSession()` have TODO comments

## Project Structure

```text
src/
├── app/                      # Next.js 14 App Router
│   ├── api/                  # API routes
│   │   ├── characters/       # Character management
│   │   │   ├── route.ts      # GET /api/characters
│   │   │   └── [id]/
│   │   │       └── route.ts  # GET /api/characters/:id
│   │   └── conversations/    # Conversation management
│   │       ├── route.ts      # GET, POST /api/conversations
│   │       └── [id]/
│   │           ├── route.ts  # GET, DELETE /api/conversations/:id
│   │           └── messages/
│   │               └── route.ts # GET, POST /api/conversations/:id/messages
│   ├── characters/          # Character listing page
│   ├── chat/[id]/           # Chat interface page
│   └── page.tsx            # Home page
├── components/
│   └── GameChat.tsx        # Chat interface component
├── lib/
│   ├── ccv3/               # CCV3 character chat system
│   │   ├── session-manager.ts
│   │   ├── character-service.ts
│   │   ├── ai-provider.ts
│   │   ├── types.ts
│   │   └── schemas.ts
│   ├── ai-providers/       # AI provider implementations
│   ├── templates/          # Game templates (4-layer system)
│   ├── game-engine.ts      # Core game engine
│   ├── template-engine.ts  # Prompt composition & validation
│   ├── game-state-manager.ts # Session state utilities
│   └── types.ts           # TypeScript definitions
└── styles/
    └── globals.css        # Tailwind styles
```

## Development Notes

- **Single Instance**: GameEngine uses globalThis singleton - don't create multiple instances
- **Context Compression**: TemplateEngine automatically compresses old history to stay under token limits
- **Response Validation**: All AI responses validated with Zod before returning to client
- **No Database Yet**: Currently uses in-memory storage - sessions lost on restart
- **Anonymous Users**: No authentication system yet - hardcoded 'anonymous' userId

## Future Roadmap

From README.md:

- v1.1: User auth, database persistence, save/load, custom templates UI
- v2.0: Multiplayer, real-time collaboration, template marketplace

## Dependencies

Key packages:

- `next@14.1.0` - React framework
- `openai@4.26.0` - OpenAI SDK
- `@anthropic-ai/sdk@0.20.0` - Anthropic SDK
- `zod@3.22.4` - Schema validation
- `prisma@5.8.1` - ORM (not yet integrated)
- `lucide-react@0.314.0` - Icons
- `tailwindcss@3.4.1` - Styling

## Active Technologies
- TypeScript 5.0+ with strict mode enabled (project standard) + Next.js 14, React 18, OpenAI SDK 4.x, Anthropic SDK 0.20.x, Zod 3.22+ for validation (002-ccv3-character-chat)
- In-memory Map for MVP (following Constitution V), transitioning to database later (002-ccv3-character-chat)
- TypeScript 5.0+ with strict mode enabled + Next.js 14, React 18, OpenAI SDK 4.x, Anthropic SDK 0.20.x, Zod 3.22+ (003-ccv3-native)
- In-memory Map (MVP) → PostgreSQL (future roadmap) (003-ccv3-native)

## Recent Changes
- 002-ccv3-character-chat: Added TypeScript 5.0+ with strict mode enabled (project standard) + Next.js 14, React 18, OpenAI SDK 4.x, Anthropic SDK 0.20.x, Zod 3.22+ for validation
