<!--
  Sync Impact Report - Constitution Update
  ========================================
  Version Change: NEW → 1.0.0 (Initial Constitution Creation)

  Modified Principles: N/A (Initial creation)
  - Created 5 new core principles aligned with project architecture

  Added Sections:
  - Core Principles (5 principles)
  - Technical Standards
  - Development Workflow

  Removed Sections: N/A

  Templates Updated: ✅ 2 files
  - .specify/templates/plan-template.md: Updated Constitution Check section with 5 specific gates
  - README.md: Enhanced development standards section with constitution references

  Templates Verified: ✅ 1 file
  - .specify/templates/tasks-template.md: No updates needed - already aligned with validation-first approach

  Documentation Updated: ✅ 1 file
  - README.md: Added comprehensive development standards aligned with constitution

  Follow-up TODOs: None - All placeholder tokens successfully replaced

  Compliance Validation: ✅ PASSED
  - All 5 principles defined with MUST/SHOULD language
  - Clear rationales provided for each principle
  - Technical standards and workflow defined
  - No remaining bracketed placeholders
  - All dependent templates updated and verified
--># AI Chat Game Engine Constitution

## Core Principles

### I. Template-First Architecture
The game engine MUST use a分层 template system for all game logic. Templates MUST have four distinct layers: base rules (universal mechanics), genre rules (game type specific), world setting (environment specific), and instance config (player specific). Each template MUST be self-contained and independently testable. Template composition MUST follow clear precedence rules with instance config overriding world setting, which overrides genre rules, which overrides base rules. **Rationale**: This architecture enables rapid game creation, maintains clear separation of concerns, and allows for maximum reusability across different game types and scenarios.

### II. Type-Safe AI Integration
All AI interactions MUST use TypeScript with strict mode enabled. All AI provider responses MUST be validated against Zod schemas before processing. AI provider interfaces MUST be generic and provider-agnostic (OpenAI, Anthropic, etc.). All AI prompts and responses MUST be typed using TypeScript interfaces. **Rationale**: Type safety prevents runtime errors, schema validation ensures AI output consistency, and provider abstraction allows easy switching between AI services without code changes.

### III. Modular Single Responsibility
Each module MUST have a single, well-defined responsibility: GameEngine (session/turn management), TemplateEngine (prompt composition/validation), AIProviderFactory (AI service abstraction), and TemplateRepository (template storage). Modules MUST NOT depend on internal details of other modules and MUST interact only through public interfaces. **Rationale**: Clear separation of concerns makes the codebase maintainable, testable, and allows independent development of different components.

### IV. Validation at Every Boundary
All external inputs (user input, AI responses, API calls) MUST be validated using Zod schemas before processing. All API endpoints MUST validate request and response payloads. Template schemas MUST validate AI response structure before state updates. **Rationale**: Validation prevents invalid state, improves error messages, and ensures data integrity throughout the system.

### V. Simplicity and Iterative Enhancement
Start with the simplest possible solution that works. Add complexity only when requirements demand it. Current MVP MUST use in-memory storage before adding database persistence. Follow YAGNI principles - don't implement features until they are explicitly needed. **Rationale**: Simplicity reduces bugs, speeds development, and makes the system easier to understand and maintain. The project can evolve incrementally as needs grow.

## Technical Standards

All code MUST follow these technical requirements: Use TypeScript strict mode with noImplicitAny enabled. All public APIs MUST have TypeScript type definitions. ESLint and Prettier configuration MUST be enforced. All AI provider integrations MUST use the AIProvider interface pattern from factory.ts. Zod schemas MUST validate all data entering or leaving the system. Maximum context window for AI prompts MUST be 12,000 tokens with automatic compression of older history. Error handling MUST use structured error objects with clear error codes and messages.

## Development Workflow

All features MUST follow this workflow: 1) Create feature branch from main, 2) Write user stories with acceptance criteria, 3) Implement core functionality, 4) Add validation and error handling, 5) Test with ESLint and TypeScript compiler, 6) Update documentation, 7) Create pull request with description of changes. All new game templates MUST follow the 4-layer template architecture and include Zod response schema. All AI provider additions MUST implement the AIProvider interface. All changes MUST be backward compatible or versioned appropriately.

**Version**: 1.0.0 | **Ratified**: 2025-11-06 | **Last Amended**: 2025-11-06
