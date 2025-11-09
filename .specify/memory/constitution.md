<!--
  Sync Impact Report - Constitution Update
  ========================================
  Version Change: 1.1.0 → 1.2.0 (DDD Module Architecture & Conversation Terminology)

  Modified Principles:
  - Principle I (Template-First Architecture): Updated to reference conversation module instead of session terminology
  - Principle III (Modular Single Responsibility): Comprehensive rewrite to reflect DDD-inspired architecture with character as root aggregate and ccv3 as submodule, conversation module for chat sessions

  Added Sections: N/A

  Removed Sections: N/A

  Templates Updated: ✅ 2 files
  - .specify/templates/plan-template.md: Updated Constitution Check references to reflect new module structure
  - .specify/templates/spec-template.md: No changes needed - already technology-agnostic
  - .specify/templates/tasks-template.md: No changes needed - already aligned

  Templates Verified: ✅ 3 files
  - .specify/templates/plan-template.md: Verified module structure references align with new architecture
  - .specify/templates/spec-template.md: Verified specification quality standards remain valid
  - .specify/templates/tasks-template.md: Verified task organization patterns remain applicable

  Documentation Updated: ⚠ 1 file (manual review recommended)
  - README.md: Architecture section reflects new DDD structure with character/conversation modules

  Follow-up TODOs:
  - Verify all internal documentation uses "conversation" terminology consistently
  - Update any architecture diagrams to reflect new module hierarchy

  Compliance Validation: ✅ PASSED
  - Principle III now reflects DDD-inspired architecture (character root → ccv3 submodule, conversation module)
  - All 5 principles maintained with updated terminology and module structure
  - Technical standards enhanced to include DDD module patterns
  - No remaining bracketed placeholders
--># AI Chat Game Engine Constitution

## Core Principles

### I. Domain-Specific Template Architecture
For choice-based games, the game engine MUST use a 4-layer template system: base rules (universal mechanics), genre rules (game type specific), world setting (environment specific), and instance config (player specific). For character chat systems (CCV3), native template architectures MUST be used that are optimized for conversational AI rather than game mechanics. Each template MUST be self-contained and independently testable. Template composition MUST follow clear precedence rules with instance config overriding world setting, which overrides genre rules, which overrides base rules. **Rationale**: This architecture enables rapid game creation and conversational character interactions, maintains clear separation of concerns, and allows for maximum reusability across different game types and interaction modes. Different domains (games vs chat) require different architectural approaches for optimal performance and maintainability.

### II. Type-Safe AI Integration
All AI interactions MUST use TypeScript with strict mode enabled. All AI provider responses MUST be validated against Zod schemas before processing. AI provider interfaces MUST be generic and provider-agnostic (OpenAI, Anthropic, etc.). All AI prompts and responses MUST be typed using TypeScript interfaces. **Rationale**: Type safety prevents runtime errors, schema validation ensures AI output consistency, and provider abstraction allows easy switching between AI services without code changes.

### III. DDD-Inspired Modular Architecture
The codebase MUST follow Domain-Driven Design principles with clear bounded contexts. For character management, the character module is the root aggregate with ccv3 as a submodule implementing the Character Card V3 standard (including lorebook and assets). For conversation management, a separate conversation module handles chat sessions and message persistence. Each module MUST have a single, well-defined responsibility and clear public API: character module (CharacterService, type definitions, validation schemas), conversation module (ConversationManager, session handling, message management). Modules MUST interact through public interfaces only and MUST NOT depend on internal details of other modules. CCV3 components (lorebook, template engine, assets) MUST be properly nested under character/ccv3/ following the submodule pattern. **Rationale**: DDD patterns provide clear module boundaries, improve maintainability through logical separation of concerns, and make the codebase more scalable as features grow. The character→ccv3 hierarchy properly encapsulates the standard implementation within the character domain.

### IV. Validation at Every Boundary
All external inputs (user input, AI responses, API calls) MUST be validated using Zod schemas before processing. All API endpoints MUST validate request and response payloads. Template schemas MUST validate AI response structure before state updates. **Rationale**: Validation prevents invalid state, improves error messages, and ensures data integrity throughout the system.

### V. Simplicity and Iterative Enhancement
Start with the simplest possible solution that works. Add complexity only when requirements demand it. Current MVP MUST use in-memory storage before adding database persistence. Follow YAGNI principles - don't implement features until they are explicitly needed. **Rationale**: Simplicity reduces bugs, speeds development, and makes the system easier to understand and maintain. The project can evolve incrementally as needs grow.

## Technical Standards

All code MUST follow these technical requirements: Use TypeScript strict mode with noImplicitAny enabled. All public APIs MUST have TypeScript type definitions. ESLint and Prettier configuration MUST be enforced. All AI provider integrations MUST use the AIProvider interface pattern from factory.ts. Zod schemas MUST validate all data entering or leaving the system. Maximum context window for AI prompts MUST be 12,000 tokens with automatic compression of older history. Error handling MUST use structured error objects with clear error codes and messages. Module structure MUST follow DDD patterns: character module (with ccv3 submodule), conversation module, and any future bounded contexts. All module interactions MUST use dependency injection or factory patterns to maintain loose coupling.

## Development Workflow

All features MUST follow this workflow: 1) Create feature branch from main, 2) Write user stories with acceptance criteria, 3) Implement core functionality following DDD module patterns, 4) Add validation and error handling, 5) Test with ESLint and TypeScript compiler, 6) Update documentation, 7) Create pull request with description of changes. Game templates MUST follow the 4-layer template architecture and include Zod response schema. CCV3 native systems MUST use their own template architecture optimized for conversational AI. All AI provider additions MUST implement the AIProvider interface. Module organization MUST respect bounded contexts: character-related code in character module (with ccv3 for Character Card V3), conversation-related code in conversation module. All changes MUST be backward compatible or versioned appropriately.

**Version**: 1.2.0 | **Ratified**: 2025-11-06 | **Last Amended**: 2025-11-09
