# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Redesign the CCV3 (Character Card V3) system to use its own native template architecture instead of being converted to the game's 4-layer template system. The new system will support direct CCV3 card loading, native conversational responses, intelligent lorebook integration, and session persistence while maintaining clean separation from the game engine components. Key architectural shift: moving from adapter pattern (convert CCV3→GameTemplate) to native CCV3 template system that directly processes character cards for chat-based interactions.

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: TypeScript 5.0+ with strict mode enabled
**Primary Dependencies**: Next.js 14, React 18, OpenAI SDK 4.x, Anthropic SDK 0.20.x, Zod 3.22+
**Storage**: In-memory Map (MVP) → PostgreSQL (future roadmap)
**Testing**: Jest + React Testing Library (existing test patterns)
**Target Platform**: Web application (Next.js server + browser client)
**Project Type**: Single web application
**Performance Goals**: 50+ concurrent sessions, <3s average response time, 100ms lorebook matching
**Constraints**: 12,000-32,000 AI model token limits, 85%+ lorebook accuracy, 99%+ session availability
**Scale/Scope**: Support multiple characters, 1000+ messages per session, 100+ lorebook entries per character

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Template Architecture (Principle I)**: ❌ **VIOLATION** - This feature creates a native CCV3 template system that does NOT use the 4-layer game template architecture. **Justification**: CCV3 is a chat/character format, not a game format. Converting it to the 4-layer system (base/genre/world/instance) creates unnecessary complexity and loses the native simplicity of CCV3. The game engine templates are designed for choice-based games with choices/scenes/status, while CCV3 is for natural conversation. A separate, simpler template system for CCV3 is architecturally appropriate and reduces complexity.

**Type Safety (Principle II)**: ✅ **COMPLIANT** - All AI interactions use TypeScript strict mode, Zod schemas validate all responses, existing AIProvider interface pattern maintained, and CCV3-specific types defined.

**Modular Design (Principle III)**: ✅ **COMPLIANT** - Key modules: CCV3CharacterService (load/validate cards), CCV3TemplateEngine (compose prompts), CCV3LorebookService (search/activate entries), CCV3SessionManager (persist sessions). Each has single responsibility, interacting only through public interfaces.

**Validation Coverage (Principle IV)**: ✅ **COMPLIANT** - Zod schemas validate all inputs (character cards, session creation, messages), API endpoints validate requests/responses, AI responses validated before processing, character card validation at load time.

**Simplicity First (Principle V)**: ✅ **COMPLIANT** - Starting with in-memory storage for MVP, simple native CCV3 format without conversion, adding complexity only as requirements demand (e.g., database persistence in future roadmap).

**Compliance**: One violation (Template Architecture) justified in Complexity Tracking below. Remaining principles fully compliant.

---

## Constitution Check (Re-evaluation after Phase 1)

*GATE: Must pass before declaring Phase 1 complete*

**Template Architecture (Principle I)**: ❌ **VIOLATION** (unchanged) - Native CCV3 system intentionally separate from 4-layer game templates. Justified: Chat/character format requires different architecture than choice-based games. Reduces complexity, improves maintainability.

**Type Safety (Principle II)**: ✅ **COMPLIANT** - Design confirms TypeScript strict mode, Zod validation, and AIProvider interface usage. All data models defined with proper typing.

**Modular Design (Principle III)**: ✅ **COMPLIANT** - CCV3CharacterService, CCV3TemplateEngine, CCV3LorebookEngine, CCV3SessionManager each have single responsibility. Clean module boundaries defined in data model.

**Validation Coverage (Principle IV)**: ✅ **COMPLIANT** - OpenAPI contracts show validation at all API boundaries. Zod schemas validate character cards, sessions, messages, and responses.

**Simplicity First (Principle V)**: ✅ **COMPLIANT** - In-memory storage for MVP, native CCV3 format without conversion, incremental complexity. Quickstart guide demonstrates simple usage patterns.

**Final Compliance**: One justified violation remains. All other principles validated. Ready for implementation.

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature]/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->

```text
# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)
src/
├── models/
├── services/
├── cli/
└── lib/

tests/
├── contract/
├── integration/
└── unit/

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)
backend/
├── src/
│   ├── models/
│   ├── services/
│   └── api/
└── tests/

frontend/
├── src/
│   ├── components/
│   ├── pages/
│   └── services/
└── tests/

# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)
api/
└── [same as backend above]

ios/ or android/
└── [platform-specific structure: feature modules, UI flows, platform tests]
```

**Structure Decision**: Using existing Next.js 14 single web application structure with new CCV3-specific module under src/lib/ccv3/:

```text
src/
├── lib/
│   ├── ccv3/                    # NEW: Native CCV3 system
│   │   ├── template-engine.ts   # CCV3 template processing
│   │   ├── lorebook-engine.ts   # Intelligent lorebook matching
│   │   ├── session-manager.ts   # Session persistence
│   │   ├── character-service.ts # Character card loading/validation
│   │   ├── types.ts            # CCV3-specific types
│   │   └── schemas.ts          # Zod validation schemas
│   ├── ai-providers/           # Existing (OpenAI, Anthropic)
│   └── game-engine.ts          # Existing (separate from CCV3)
├── app/
│   ├── api/
│   │   ├── ccv3/              # NEW: CCV3 API routes
│   │   │   ├── characters/
│   │   │   ├── sessions/
│   │   │   └── [id]/
│   │   └── game/              # Existing (separate from CCV3)
│   └── ccv3-chat/             # NEW: CCV3 chat UI
└── tests/
    ├── unit/
    │   └── ccv3/              # NEW: Unit tests for CCV3
    └── integration/
        └── ccv3-chat-e2e.test.ts  # NEW: End-to-end tests
```

This structure maintains clean separation between CCV3 chat system and existing game engine while reusing common infrastructure (AI providers, testing, Next.js setup).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Native CCV3 template system instead of 4-layer game template | CCV3 is a chat/character format designed for natural conversation, not game mechanics. The 4-layer system (base/genre/world/instance) adds unnecessary abstraction for simple text-based character chats. | Converting CCV3 to game templates requires mapping conversational responses to game choices/scenes/status, creating complexity without value. The conversion layer complicates debugging, adds token overhead, and limits CCV3-specific features. A native system is simpler, more maintainable, and better aligned with CCV3's purpose. |
