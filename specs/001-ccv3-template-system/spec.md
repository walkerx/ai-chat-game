# Feature Specification: CCV3 Template System

**Feature Branch**: `001-ccv3-template-system`
**Created**: 2025-11-06
**Status**: Draft
**Input**: User description: "引入https://github.com/kwaroran/ccardlib 实现一套基于nunjucks的，支持 @doc/CHARACTER_CARD_V3_SPEC.md 规范的动态上下文模版系统"

## Clarifications

### Session 2025-11-06

- **Q**: For CCV3 character card validation (FR-002), which validation approach should we use?
- **A**: Use AJV (Another JSON Schema Validator) for all CCV3 schema validation - this provides industry-standard JSON schema validation with excellent TypeScript support

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Load and Parse CCV3 Character Cards (Priority: P1)

A user wants to load a character card in CCV3 format (JSON, CHARX, or PNG-embedded) and have the system parse and validate all its components including character data, lorebook entries, creator notes, and assets.

**Why this priority**: This is the foundation feature - without the ability to load and parse CCV3 cards, no other functionality can work. This must work reliably for all CCV3 file formats.

**Independent Test**: Given a CCV3 character card file, when the user loads it through the system, then the system successfully parses the card data, validates it against the CCV3 specification, and makes all components (character data, lorebook, assets, creator notes) available for template rendering.

**Acceptance Scenarios**:

1. **Given** a valid CCV3 JSON file, **When** the user loads it, **Then** the system parses and validates the card data, lorebook entries, creator notes, and assets according to the CCV3 specification.

2. **Given** a CHARX file with embedded assets, **When** the user loads it, **Then** the system extracts the card data from card.json and makes all embedded assets accessible via the embedded:// URI scheme.

3. **Given** a PNG file with embedded CCV3 data, **When** the user loads it, **Then** the system extracts the ccv3 chunk and reconstructs the character card object with all fields intact.

4. **Given** an invalid or corrupted CCV3 file, **When** the user attempts to load it, **Then** the system displays a clear error message indicating what validation failed.

---

### User Story 2 - Render Character Prompts with Nunjucks Templates (Priority: P1)

A user wants to create and use nunjucks templates that dynamically inject character card data, chat context, and lorebook entries to generate AI prompts for character interactions.

**Why this priority**: This is the core value proposition - the ability to render dynamic, context-aware prompts that incorporate the character card data, conversation history, and lorebook content in a flexible, maintainable way.

**Independent Test**: Given a character card loaded with all its data, a nunjucks template, and a chat context, when the user triggers prompt generation, then the system renders the template with all CCV3 fields (name, description, personality, scenario, etc.), chat history, and matching lorebook entries interpolated into the template.

**Acceptance Scenarios**:

1. **Given** a character card with filled fields (name, description, personality, scenario, first_mes), **When** a nunjucks template references these fields using {{name}}, {{description}}, {{personality}}, {{scenario}}, {{first_mes}}, **Then** the template renders with the actual values from the character card.

2. **Given** a character card with a lorebook containing enabled entries, **When** the template includes lorebook content, **Then** the system automatically injects matching lorebook entries based on the chat context and lorebook rules (scan_depth, token_budget, etc.).

3. **Given** a template that includes conditional logic and loops, **When** the system renders the template, **Then** all nunjucks control structures (if/for/endif/endfor) work correctly and render the appropriate content based on the character card data.

4. **Given** a template that uses filters and custom functions, **When** rendering occurs, **Then** nunjucks filters are applied correctly to format text (uppercase, lowercase, date formatting, etc.) and any custom functions are executed as defined.

---

### User Story 3 - Support CCV3 Special Features (Priority: P1)

A user wants the system to support CCV3-specific features including nickname placeholders, curly braced syntaxes (CBS), creator notes, and multilingual support.

**Why this priority**: These are essential CCV3 specification features that users expect. Without them, the system cannot claim true CCV3 compliance and users will be unable to use character cards created with other CCV3-compatible applications.

**Independent Test**: Given a CCV3 character card with nickname, creator notes (including multilingual versions), and using CBS syntax, when the template renders, then all CCV3 features work exactly as specified in the CCV3 documentation.

**Acceptance Scenarios**:

1. **Given** a character card with a nickname field set, **When** the template contains {{char}}, {{<char>}}, or {{<bot>}}, **Then** these placeholders are replaced with the nickname value instead of the character name.

2. **Given** a template with CBS syntax like {{user}}, {{random:Hello,Hi}}, {{roll:6}}, **When** the template renders, **Then** the system replaces these with the appropriate values according to the CCV3 specification.

3. **Given** a character card with creator_notes and creator_notes_multilingual, **When** rendering, **Then** the system displays the appropriate language version based on the user's locale, with a fallback to the English version.

4. **Given** a character card with a lorebook using decorators like @@depth, @@instruct_depth, @@activate_after, **When** rendering, **Then** the decorators are properly parsed and applied according to the CCV3 specification.

---

### User Story 4 - Manage Lorebook Entries Dynamically (Priority: P2)

A user wants the system to intelligently manage lorebook entries by automatically injecting relevant entries based on chat context while respecting the lorebook's scanning rules, token budget, and entry priorities.

**Why this priority**: Lorebook integration is critical for rich character interactions. Users need the system to automatically surface relevant lore without manual intervention, while maintaining the token budget and entry ordering rules.

**Independent Test**: Given a character card with a lorebook containing multiple entries with different keys, priorities, and decorators, when the chat context changes, then the system automatically updates which lorebook entries are included in the rendered template based on the current context.

**Acceptance Scenarios**:

1. **Given** a lorebook with entries that have scan_depth=3, **When** the chat has 5 recent messages, **Then** only entries with keys appearing in the last 3 messages are considered for injection.

2. **Given** a lorebook with token_budget=500, **When** the sum of all matching entry contents exceeds 500 tokens, **Then** the system automatically removes the lowest priority entries first until the budget is met.

3. **Given** a lorebook entry with @@activate_after 5, **When** the character has spoken fewer than 5 messages, **Then** the entry is not injected regardless of key matches.

4. **Given** a lorebook entry with use_regex=true, **When** matching against the chat context, **Then** the entry is considered a match if the chat content matches the regex pattern in the keys field.

---

### User Story 5 - Support Character Book Integration (Priority: P2)

A user wants to create, edit, and manage character-specific lorebooks that are stored within the character card and can be stacked with global lorebooks.

**Why this priority**: Character-specific lorebooks are a key feature of CCV3, allowing creators to embed lore directly in the character card rather than managing separate lorebook files. This improves portability and ease of use.

**Independent Test**: Given a character card with an embedded character book, when the user interacts with the character, then the character book entries are automatically loaded, merged with any global lorebook, and applied according to their rules.

**Acceptance Scenarios**:

1. **Given** a character card with character_book field containing entries, **When** the character card loads, **Then** the character book entries are immediately available and used for lore injection.

2. **Given** both a character book and a global lorebook, **When** determining which entries to inject, **Then** entries from both sources are considered together, and the system applies rules from each source appropriately.

3. **Given** a character book entry with insertion_order=1 and a global lorebook entry with insertion_order=2, **When** rendering, **Then** the character book entry is placed before the global lorebook entry in the prompt.

4. **Given** a character book entry marked as constant=true, **When** rendering, **Then** the entry is always included regardless of key matches or context.

---

### User Story 6 - Handle Assets and Media References (Priority: P3)

A user wants the system to manage character assets (icons, backgrounds, emotion images, audio, etc.) embedded in CHARX files or referenced via URIs, and make them available to the game engine.

**Why this priority**: Character cards often include visual and audio assets that enhance the user experience. Proper asset management makes the system compatible with full-featured character card editors and viewers.

**Independent Test**: Given a character card with various assets (icon, background, user_icon, emotion), when the system loads the card, then all assets are accessible through their URIs and the system can retrieve or display them as needed.

**Acceptance Scenarios**:

1. **Given** a CHARX file with an icon asset at 'assets/icon/images/main.png', **When** the card loads, **Then** the icon is accessible via embedded://assets/icon/images/main.png URI.

2. **Given** a character card with multiple icon assets, **When** determining which to use as the main icon, **Then** the system uses the asset with type='icon' and name='main' as specified in the CCV3 spec.

3. **Given** a character card with HTTP/HTTPS asset URLs, **When** the system needs to access these assets, **Then** it can download and cache the assets for local use.

4. **Given** a character card with ccdefault: URIs, **When** the system renders the card, **Then** it uses the default asset appropriate for that type (e.g., the PNG itself for icon type).

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST be able to load and parse CCV3 character cards from JSON, CHARX, and PNG-embedded formats according to the CCV3 specification.
- **FR-002**: System MUST validate all loaded character card data against the CCV3 schema using AJV (Another JSON Schema Validator) and reject invalid cards with clear error messages.
- **FR-003**: System MUST provide a nunjucks-based template rendering engine that can access all CCV3 character card fields.
- **FR-004**: System MUST support all CCV3 curly braced syntaxes (CBS) including {{char}}, {{user}}, {{random}}, {{pick}}, {{roll}}, and comment/hidden_key syntaxes.
- **FR-005**: System MUST automatically inject lorebook entries into templates based on chat context, respecting scan_depth, token_budget, recursive_scanning, and entry priority/insertion_order rules.
- **FR-006**: System MUST support all lorebook entry fields including use_regex, case_sensitive, constant, and optional fields (name, id, comment, priority).
- **FR-007**: System MUST properly parse and apply lorebook decorators including @@depth, @@instruct_depth, @@activate_after, @@position, and all other CCV3-defined decorators.
- **FR-008**: System MUST handle creator_notes including multilingual versions (creator_notes_multilingual) and display the appropriate language based on user locale.
- **FR-009**: System MUST support nickname field and replace {{char}}, {{<char>}}, and {{<bot>}} placeholders with the nickname value.
- **FR-010**: System MUST make character assets accessible through their URIs (embedded:// for CHARX, HTTP/HTTPS for remote assets, ccdefault: for defaults).
- **FR-011**: System MUST preserve backward compatibility and allow saving non-spec fields in the extensions field.
- **FR-012**: System MUST support character book (lorebook embedded in character card) and enable stacking with global lorebooks.
- **FR-013**: System MUST handle edge cases gracefully including invalid regex patterns, missing assets, exceeded token budgets, and malformed data.
- **FR-014**: System MUST provide clear error messages and logging for debugging template rendering and lorebook matching issues.
- **FR-015**: System MUST optimize performance by caching compiled templates and lorebook lookups to minimize rendering time.

### Key Entities

- **Character Card (CCV3)**: The complete character data structure including name, description, tags, personality, scenario, first_mes, alternate_greetings, creator_notes, character_book, assets, and other CCV3 fields.
- **Lorebook**: A collection of lore entries that can be either global (standalone) or character-specific (embedded in character card), containing keys, content, extensions, and configuration like scan_depth and token_budget.
- **Lorebook Entry**: Individual lore items with fields like keys (or regex patterns), content to inject, enabled status, insertion order, case sensitivity, constant flag, and optional metadata.
- **Template**: A nunjucks-based template that defines how character card data, chat context, and lorebook entries are combined to generate AI prompts.
- **Render Context**: The runtime data structure containing the current character card, chat history, matching lorebook entries, and user settings used during template rendering.
- **Asset**: Media files (images, audio, video, fonts, etc.) associated with a character card, accessed via URIs and supporting multiple types (icon, background, emotion, user_icon, etc.).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can successfully load and parse 100% of CCV3-compliant character cards in JSON, CHARX, and PNG formats without data loss.
- **SC-002**: Template rendering completes within 100ms for character cards with up to 100 lorebook entries and 50 lines of chat history.
- **SC-003**: Lorebook matching accuracy is 100% - all entries that should match based on CCV3 rules are included, and all entries that shouldn't match are excluded.
- **SC-004**: The system correctly applies all CCV3 decorators, with 100% compliance to the specification for depth, activation, and positioning rules.
- **SC-005**: Template rendering produces valid output for all valid character cards and templates, with meaningful error messages for invalid inputs.
- **SC-006**: Memory usage remains stable during extended use, with automatic cleanup of cached templates and lorebook lookups.
- **SC-007**: The system maintains 95%+ compatibility with character cards created in other CCV3-compliant applications.
- **SC-008**: Users can customize templates and override default behavior without modifying the core system code.
