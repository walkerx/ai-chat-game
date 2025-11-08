# Implementation Plan: CCV3 Template System

**Branch**: `001-ccv3-template-system` | **Date**: 2025-11-06 | **Spec**: `/specs/001-ccv3-template-system/spec.md`
**Input**: Feature specification from `/specs/001-ccv3-template-system/spec.md`

**Status**: Phase 1 Complete - Proceeding to Phase 2

## Summary

Implement a nunjucks-based dynamic context template system supporting CCV3 (Character Card V3) specification. The system will use ccardlib for character card parsing, AJV for JSON schema validation, and custom nunjucks extensions for CCV3-specific features including CBS (Curly Braced Syntaxes), lorebook matching with decorators, and multi-format support (JSON, CHARX, PNG-embedded).

**Primary Requirement**: Enable AI-driven text-based games to use CCV3 character cards for dynamic prompt generation with full spec compliance.

**Technical Approach (from Phase 0 Research)**:
- **Parsing**: @risuai/ccardlib library with custom fallbacks for specific formats
- **Template Engine**: Nunjucks with custom CBS extension for {{char}}, {{random}}, {{roll}}, etc.
- **Validation**: AJV (Another JSON Schema Validator) for CCV3 schema validation
- **File Formats**: JSON (direct), CHARX (ZIP with embedded:// assets), PNG (tEXt chunk base64)
- **Lorebook System**: Custom matching algorithm with decorator support (@@depth, @@activate_after, etc.)
- **Assets**: embedded:// URI resolution for CHARX files, ccdefault: for defaults

## Technical Context

**Language/Version**: TypeScript 5.x with strict mode (from Constitution)
**Primary Dependencies**: nunjucks, @risuai/ccardlib, ajv, jszip, png-chunks-extract
**Storage**: In-memory Map (MVP per Constitution - database in future roadmap)
**Testing**: Jest with TypeScript support, @types/node
**Target Platform**: Node.js 18+ (server-side rendering for Next.js app)
**Project Type**: Single project (TypeScript library integrated into Next.js app)
**Performance Goals**: <100ms template render time, <12K token context window
**Constraints**: Must respect 12,000 token limit (GPT-4), support 100+ lorebook entries
**Scale/Scope**: Support multiple concurrent game sessions, 50+ character cards loaded

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Template Architecture (Principle I)**: YES - The system extends the existing 4-layer template system (base/genre/world/instance). CCV3 character cards will integrate as an instance config layer, with character data, lorebook, and CBS syntax providing player-specific context. Precedence: instance (CCV3) > world setting > genre rules > base rules.

**Type Safety (Principle II)**: YES - All code uses TypeScript with strict mode. CCV3 data models fully typed. All AI interactions validated with Zod schemas (from Constitution). External inputs (character cards) validated with AJV. Template rendering outputs validated before state updates.

**Modular Design (Principle III)**: YES - Clear module boundaries:
- **Parsers**: JSON/CHARX/PNG format handling
- **Template Engine**: Nunjucks + CBS extension
- **Lorebook Engine**: Matching algorithm + decorator system
- **Validation**: AJV schema validation
- **Asset Manager**: URI resolution + caching
- All modules interact through public interfaces only.

**Validation Coverage (Principle IV)**: YES - Multi-layer validation:
- Input validation: AJV for CCV3 cards, file format checks
- Template validation: Zod schemas for AI responses
- API validation: Request/response payload validation
- Runtime validation: Lorebook matching, asset availability

**Simplicity First (Principle V)**: YES - MVP approach:
- In-memory storage (no database yet)
- Focus on core features before advanced decorators
- Use @risuai/ccardlib instead of custom parsers (if suitable)
- Progressive enhancement: JSON → CHARX → PNG → full decorator support

**Compliance**: ✅ All gates pass - No violations

## Project Structure

### Documentation (this feature)

```text
specs/001-ccv3-template-system/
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

**Structure Decision**: Single project (TypeScript library integrated into Next.js app)

```text
src/
├── lib/ccv3/                # CCV3 Template System
│   ├── parsers/             # Format-specific parsers
│   │   ├── json.ts
│   │   ├── charx.ts
│   │   ├── png.ts
│   │   └── index.ts
│   ├── template/            # Nunjucks integration
│   │   ├── cbs-extension.ts
│   │   ├── filters.ts
│   │   └── engine.ts
│   ├── lorebook/            # Lorebook matching
│   │   ├── matcher.ts
│   │   ├── decorators.ts
│   │   └── types.ts
│   ├── validation/          # AJV validation
│   │   ├── schema.ts
│   │   ├── ajv.ts
│   │   └── validator.ts
│   ├── assets/              # Asset management
│   │   ├── manager.ts
│   │   └── types.ts
│   ├── types/               # TypeScript definitions
│   │   ├── character-card.ts
│   │   └── index.ts
│   └── index.ts             # Public API

tests/
├── unit/                    # Unit tests
├── integration/             # Integration tests
└── contract/                # API contract tests
```

**Rationale**: Single library approach keeps CCV3 system modular and reusable. Can be used by game engine and potentially exposed to frontend if needed. Clear separation of concerns with well-defined public interfaces.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations - all constitutional principles satisfied with no complexity tracking required.

## Research Phase Completion

**Phase 0 Status**: ✅ **COMPLETE**
- ✅ CCV3 specification fully analyzed
- ✅ Technical stack confirmed (TypeScript, nunjucks, AJV, ccardlib)
- ✅ Library selections made (@risuai/ccardlib, jszip, png-chunks-extract)
- ✅ Module architecture designed
- ✅ Lorebook matching algorithm specified
- ✅ CBS syntax implementation strategy defined
- ✅ All critical research areas covered

**Key Research Findings**:
1. **ccardlib**: Use @risuai/ccardlib (npm), verify API before integration
2. **PNG Handling**: png-chunks-extract + png-chunk-text for tEXt chunk parsing
3. **CHARX Format**: jszip for ZIP handling, embedded:// URI scheme
4. **Validation**: AJV for CCV3 schema validation (per clarification)
5. **Template Engine**: Nunjucks with custom CBS extension
6. **Lorebook**: Custom matching with decorator parsing

**Phase 1 Status**: ✅ **COMPLETE**
- ✅ Create data-model.md with TypeScript interfaces
- ✅ Design API contracts in contracts/ directory (7 contracts created)
- ✅ Write quickstart.md developer guide
- ✅ Review and validate design decisions

**Phase 1 Deliverables**:
1. **data-model.md** - Complete TypeScript interfaces for all CCV3 entities
2. **contracts/000-overview.md** - Contract architecture and design principles
3. **contracts/010-parser-contract.md** - Parser module API (JSON/CHARX/PNG)
4. **contracts/020-validator-contract.md** - AJV validation API
5. **contracts/030-template-engine-contract.md** - Template engine with CBS support
6. **contracts/040-lorebook-contract.md** - Lorebook matching and decorator system
7. **contracts/050-asset-manager-contract.md** - Asset management API
8. **contracts/060-ccv3-system-contract.md** - Main public API interface
9. **quickstart.md** - Comprehensive developer guide with examples

**Phase 2** (Next):
- [ ] Generate tasks.md via /speckit.tasks
- [ ] Begin implementation
