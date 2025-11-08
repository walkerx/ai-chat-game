<!--
  Sync Impact Report - Constitution Update
  ========================================
  Version Change: 1.0.0 → 1.1.0 (CCV3 Native Architecture Clarification)

  Modified Principles:
  - Principle I (Template-First Architecture): Clarified scope to distinguish between game engine templates and CCV3 native chat templates

  Added Sections: N/A

  Removed Sections: N/A

  Templates Updated: ✅ 3 files
  - .specify/templates/plan-template.md: Constitution Check updated with clarification on CCV3 system
  - .specify/templates/spec-template.md: No changes needed - already technology-agnostic
  - .specify/templates/tasks-template.md: No changes needed - already aligned

  Templates Verified: ✅ 2 files
  - .specify/templates/plan-template.md: Checked for CCV3-related violations
  - .specify/templates/spec-template.md: Verified specification quality standards

  Documentation Updated: ⚠ 2 files (manual review recommended)
  - README.md: May need updates to reflect CCV3 architecture
  - docs/ccv3-chat.md: New documentation for CCV3 native system

  Follow-up TODOs:
  - Review README.md for outdated references to game engine templates
  - Ensure CCV3 documentation aligns with new constitution clarity

  Compliance Validation: ✅ PASSED
  - Principle I now clearly distinguishes game engine vs CCV3 architecture
  - All 5 principles maintained with appropriate scope clarification
  - Technical standards and workflow remain unchanged
  - No remaining bracketed placeholders
--># AI Chat Game Engine Constitution

## Core Principles

### I. Domain-Specific Template Architecture
For choice-based games, the game engine MUST use a 4-layer template system: base rules (universal mechanics), genre rules (game type specific), world setting (environment specific), and instance config (player specific). For character chat systems (CCV3), native template architectures MUST be used that are optimized for conversational AI rather than game mechanics. Each template MUST be self-contained and independently testable. Template composition MUST follow clear precedence rules with instance config overriding world setting, which overrides genre rules, which overrides base rules. **Rationale**: This architecture enables rapid game creation and conversational character interactions, maintains clear separation of concerns, and allows for maximum reusability across different game types and interaction modes. Different domains (games vs chat) require different architectural approaches for optimal performance and maintainability.

### II. Type-Safe AI Integration
All AI interactions MUST use TypeScript with strict mode enabled. All AI provider responses MUST be validated against Zod schemas before processing. AI provider interfaces MUST be generic and provider-agnostic (OpenAI, Anthropic, etc.). All AI prompts and responses MUST be typed using TypeScript interfaces. **Rationale**: Type safety prevents runtime errors, schema validation ensures AI output consistency, and provider abstraction allows easy switching between AI services without code changes.

### III. Modular Single Responsibility
Each module MUST have a single, well-defined responsibility: GameEngine (session/turn management), TemplateEngine (prompt composition/validation), AIProviderFactory (AI service abstraction), and TemplateRepository (template storage). For CCV3, modules MUST include CCV3CharacterService, CCV3TemplateEngine, CCV3LorebookEngine, and CCV3SessionManager. Modules MUST NOT depend on internal details of other modules and MUST interact only through public interfaces. **Rationale**: Clear separation of concerns makes the codebase maintainable, testable, and allows independent development of different components.

### IV. Validation at Every Boundary
All external inputs (user input, AI responses, API calls) MUST be validated using Zod schemas before processing. All API endpoints MUST validate request and response payloads. Template schemas MUST validate AI response structure before state updates. **Rationale**: Validation prevents invalid state, improves error messages, and ensures data integrity throughout the system.

### V. Simplicity and Iterative Enhancement
Start with the simplest possible solution that works. Add complexity only when requirements demand it. Current MVP MUST use in-memory storage before adding database persistence. Follow YAGNI principles - don't implement features until they are explicitly needed. **Rationale**: Simplicity reduces bugs, speeds development, and makes the system easier to understand and maintain. The project can evolve incrementally as needs grow.

## Technical Standards

All code MUST follow these technical requirements: Use TypeScript strict mode with noImplicitAny enabled. All public APIs MUST have TypeScript type definitions. ESLint and Prettier configuration MUST be enforced. All AI provider integrations MUST use the AIProvider interface pattern from factory.ts. Zod schemas MUST validate all data entering or leaving the system. Maximum context window for AI prompts MUST be 12,000 tokens with automatic compression of older history. Error handling MUST use structured error objects with clear error codes and messages. For CCV3 chat system, template engines SHOULD use @huggingface/jinja for flexible prompt composition.

## Development Workflow

All features MUST follow this workflow: 1) Create feature branch from main, 2) Write user stories with acceptance criteria, 3) Implement core functionality, 4) Add validation and error handling, 5) Test with ESLint and TypeScript compiler, 6) Update documentation, 7) Create pull request with description of changes. Game templates MUST follow the 4-layer template architecture and include Zod response schema. CCV3 native systems MUST use their own template architecture optimized for conversational AI. All AI provider additions MUST implement the AIProvider interface. All changes MUST be backward compatible or versioned appropriately.

**Version**: 1.1.0 | **Ratified**: 2025-11-06 | **Last Amended**: 2025-11-08
