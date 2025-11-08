# Feature Specification: CCV3 Native Architecture Redesign

**Feature Branch**: `003-ccv3-native`
**Created**: 2025-11-08
**Status**: Draft
**Input**: User description: "重新设计CCV3架构，使用自己的模板系统, 模版引擎考虑使用@huggingface/jinja"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Create and Use Native CCV3 Character Templates (Priority: P1)

As a content creator, I want to create CCV3 character cards that work natively without conversion, so I can have direct control over my character's behavior and lorebook without unnecessary complexity.

**Why this priority**: This is the core functionality that enables the entire CCV3 system. Without native template support, the system relies on complex and unnecessary format conversions.

**Independent Test**: Can be tested by creating a CCV3 character card, loading it into the system, and having a basic conversation that respects the character's persona without any game-like choices or mechanics.

**Acceptance Scenarios**:

1. **Given** a CCV3 character card with system_prompt, personality, and scenario, **When** the system loads the card, **Then** it should use the card's native fields directly without converting to a different template format.

2. **Given** a loaded CCV3 character card, **When** a user starts a chat, **Then** the character should respond using its natural conversational style (text responses) rather than structured game-like choices.

3. **Given** a CCV3 character card with first_mes defined, **When** a new session is created, **Then** the character should send its first_mes as the opening message.

---

### User Story 2 - Intelligent Lorebook Integration (Priority: P1)

As a character creator, I want my character's lorebook entries to be automatically referenced when relevant, so the character can provide accurate and contextual information during conversations.

**Why this priority**: Lorebook is a core CCV3 feature that allows rich world-building. Without proper lorebook support, CCV3 characters lose their primary advantage over simple chatbots.

**Independent Test**: Can be tested by creating a character with lorebook entries containing specific keywords, then mentioning those keywords in conversation and verifying the character naturally incorporates the lorebook information.

**Acceptance Scenarios**:

1. **Given** a character card with lorebook entries, **When** a user mentions a keyword from an entry, **Then** the system should inject the relevant lorebook content into the conversation context.

2. **Given** multiple matching lorebook entries, **When** a user message triggers them, **Then** the system should prioritize and select the most relevant entries based on context and relevance scoring.

3. **Given** a conversation with lorebook activation, **When** the character responds, **Then** the response should naturally incorporate the lorebook knowledge while maintaining the character's voice.

---

### User Story 3 - Template Engine Flexibility (Priority: P2)

As a developer, I want a powerful template engine that allows fine-grained control over prompt composition, so I can optimize how character data, conversation history, and lorebook are combined for AI generation.

**Why this priority**: The template engine is the foundation that determines how all character data is assembled. Flexibility here enables future enhancements without architectural changes.

**Independent Test**: Can be tested by creating custom template configurations that affect prompt composition, then verifying that character responses change according to the template settings.

**Acceptance Scenarios**:

1. **Given** a template engine with configurable parameters, **When** template settings are modified, **Then** the prompt composition should reflect those changes in subsequent AI responses.

2. **Given** conversation history, lorebook, and character data, **When** the template engine processes them, **Then** it should produce a coherent, well-structured prompt for the AI model.

---

### User Story 4 - Session Persistence and Management (Priority: P2)

As a user, I want my conversations to persist across browser sessions, so I can return to long conversations with characters without losing context.

**Why this priority**: Conversation persistence is expected for any modern chat system. Without it, the user experience is broken.

**Independent Test**: Can be tested by starting a conversation, closing the browser, reopening it, and verifying the full conversation history and character state are preserved.

**Acceptance Scenarios**:

1. **Given** an active conversation with multiple messages, **When** the user returns after a period of inactivity, **Then** all messages and character context should be available for continuation.

2. **Given** a conversation session, **When** the system tracks metadata, **Then** token usage, lorebook activation history, and session statistics should be accessible via API.

3. **Given** multiple user sessions, **When** users access their session list, **Then** they should see all their active conversations with character information and last activity timestamps.

---

### User Story 5 - Performance and Scalability (Priority: P3)

As a system administrator, I want the CCV3 system to handle multiple concurrent sessions efficiently, so users experience fast response times even during peak usage.

**Why this priority**: Performance directly impacts user satisfaction and determines whether the system can scale to support more users.

**Independent Test**: Can be tested by creating multiple concurrent sessions and measuring response times and system resource usage.

**Acceptance Scenarios**:

1. **Given** 10 concurrent chat sessions, **When** all sessions receive messages simultaneously, **Then** the system should process all requests within acceptable time limits without degradation.

2. **Given** a session with extensive conversation history, **When** the user continues the conversation, **Then** the response time should remain consistent regardless of history length (through intelligent context management).

3. **Given** high lorebook activity, **When** the system processes lorebook searches, **Then** the matching algorithm should complete within the overall response time budget.

---

### Edge Cases

- What happens when a CCV3 character card has malformed or missing required fields?
- How does the system handle lorebook entries that exceed token budget limits?
- What occurs when AI provider API calls fail or timeout during active conversations?
- How does the system behave with very large character cards (high token count)?
- What happens when conversation history becomes so long it approaches AI model context limits?
- How are invalid lorebook entries (bad regex, empty content) handled?
- What occurs when a session expires due to inactivity?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST support native CCV3 character card format directly without conversion to other template systems
- **FR-002**: System MUST use CCV3's native response format (conversational text) rather than game-style structured choices
- **FR-003**: System MUST implement intelligent lorebook matching with keyword detection and relevance scoring
- **FR-004**: System MUST provide a template engine that composes prompts from character data, conversation history, and active lorebook entries
- **FR-005**: System MUST persist conversation sessions with full history, metadata, and lorebook activation tracking
- **FR-006**: System MUST support session recovery after browser close/reopen with complete context preservation
- **FR-007**: System MUST manage token budgets dynamically to prevent AI model context overflow
- **FR-008**: System MUST provide a clean separation between CCV3-specific functionality and general game engine components
- **FR-009**: System MUST validate CCV3 character cards at load time with clear error messages for invalid data
- **FR-010**: System MUST track and expose lorebook usage statistics including activation counts and match accuracy
- **FR-011**: System MUST implement context compression for long conversations while preserving critical information
- **FR-012**: System MUST support multiple concurrent sessions per user with proper isolation

### Key Entities

- **CCV3CharacterCard**: A character definition in CCV3 format containing system_prompt, personality, scenario, first_mes, and optional lorebook
- **LorebookEntry**: Individual knowledge entries with keywords, content, and metadata for context-aware activation
- **CCV3Session**: A conversation instance linking a user to a specific character with persistent history and metadata
- **ChatMessage**: Individual messages in a conversation with role (user/assistant), content, and optional metadata
- **TemplateContext**: The assembled context used for AI prompt generation, including character data, history, and active lorebook

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can create and load CCV3 character cards without any format conversion, verified by direct field mapping from CCV3 to internal representation
- **SC-002**: System generates conversational responses in text format without structured game choices, confirmed by 100% of responses being natural language
- **SC-003**: Lorebook entries activate with 85%+ accuracy when relevant keywords are mentioned in user messages
- **SC-004**: System maintains conversation context for sessions up to 1000+ messages through intelligent compression
- **SC-005**: Session persistence survives browser close/reopen with zero data loss for active sessions
- **SC-006**: Template engine assembles prompts within token budget limits, preventing AI model errors due to context overflow
- **SC-007**: System supports 50+ concurrent sessions per server instance with average response time under 3 seconds
- **SC-008**: 95% of CCV3 character cards load successfully without conversion errors or format incompatibilities
- **SC-009**: Lorebook matching completes within 100ms for characters with 100+ entries
- **SC-010**: System provides 99%+ availability for session persistence and retrieval operations

## Assumptions

- CCV3 character cards are provided in valid JSON format following the chara_card_v3 specification
- Users have access to CCV3 character cards created by themselves or third parties
- AI provider APIs (OpenAI, Anthropic, etc.) are available and reliable for text generation
- Token limits for AI models are approximately 12,000-32,000 tokens depending on provider
- Users expect natural conversation flow similar to modern chat applications
- Lorebook entries are primarily text-based knowledge with optional keyword triggers
- Session data persists in server-side storage accessible across browser sessions
- Multiple users can use the same character card independently with separate conversation histories
