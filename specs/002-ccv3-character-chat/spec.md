# Feature Specification: Direct Character Chat with CCV3

**功能分支**: `002-ccv3-character-chat`
**Created**: 2025-11-08
**Status**: Draft
**Input**: User description: "实现提供一个角色可以直接开启聊天。它是加载 @cards/【Idol Project X】.json 的ccv3的提示词，系统支持用户通过聊天实现ccv3卡的各种功能。"

**中文版本**: [spec-zh.md](./spec-zh.md)

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Direct Character Chat (Priority: P1)

A user wants to directly start a conversation with a CCV3 character without going through game template selection or complex setup.

**Why this priority**: This is the core functionality - users should be able to immediately interact with a character using their CCV3 card. It's the primary value proposition of the feature.

**Independent Test**: Can be fully tested by loading a CCV3 character card and sending a message to receive an in-character response that follows the card's persona and lore.

**Acceptance Scenarios**:

1. **Given** a user is on the character selection page with a CCV3 character loaded, **When** they click "Start Chat", **Then** they are taken to a chat interface with the character and the character sends their first message following the first_mes from the card.

2. **Given** a user is in a chat session with a CCV3 character, **When** they type a message and send it, **Then** the character responds in a way that reflects their personality, lore, and system prompt from the CCV3 card.

3. **Given** a user sends multiple messages in a chat session, **When** the conversation continues, **Then** the character maintains consistency with their defined personality, remembers context from the conversation, and references their lorebook when appropriate.

---

### User Story 2 - Lorebook Integration (Priority: P2)

A user expects the character to demonstrate knowledge from the CCV3 card's lorebook during conversation, accessing relevant entries based on conversation context.

**Why this priority**: Lorebook integration is a key differentiator of CCV3 cards - it allows characters to have deep, contextual knowledge. Without this, the feature would be just a basic chatbot with a persona.

**Independent Test**: Can be tested by asking questions that should trigger specific lorebook entries and verifying the character references accurate information from those entries.

**Acceptance Scenarios**:

1. **Given** a CCV3 character has lorebook entries loaded, **When** a user asks a question that matches lorebook entry keys, **Then** the character's response includes or is informed by the relevant lorebook content.

2. **Given** a conversation references a topic in the lorebook, **When** the character responds, **Then** the response should demonstrate knowledge consistent with the lorebook entries, respecting the character's background and world.

3. **Given** a character has multiple lorebook entries, **When** the conversation context changes, **Then** the system should prioritize and integrate the most relevant lorebook entries into the character's responses.

---

### User Story 3 - Session Persistence and Reconnection (Priority: P3)

A user should be able to return to a previous chat session and continue the conversation from where they left off, with all context preserved.

**Why this priority**: Conversation persistence provides continuity and allows users to maintain ongoing relationships with characters. This is important for user engagement and retention.

**Independent Test**: Can be tested by starting a chat, sending messages, then refreshing the page or returning later to verify the conversation history is preserved and the character remembers previous interactions.

**Acceptance Scenarios**:

1. **Given** a user has an active chat session, **When** they refresh the page or close and reopen the browser, **Then** they return to the same chat session with all previous messages visible and the character maintains conversation context.

2. **Given** a user starts a chat session, **When** they close the tab and return later, **Then** the session data persists and the character acknowledges previous conversation points when appropriate.

3. **Given** multiple chat sessions exist for a user, **When** they return to the application, **Then** they can see their previous sessions and resume any one of them.

---

### Edge Cases

- **Invalid Character Card**: What happens when a CCV3 card is malformed or missing required fields? The system should provide clear error messages and refuse to load the character.
- **Character Card Not Found**: How does the system handle when the specified character card file doesn't exist or cannot be loaded?
- **Long Conversation**: How does the system handle very long conversations that might exceed token limits? The system should maintain important context while preventing performance degradation.
- **Concurrent Users**: What happens if multiple users try to chat with the same character card simultaneously? Each user should get their own independent session.
- **Lorebook Overload**: When a character has extensive lorebook entries, how does the system prioritize and inject relevant content without overwhelming the conversation?
- **Character Consistency**: How does the system ensure the character maintains their defined personality and doesn't drift or become inconsistent over time?
- **Rate Limiting**: What happens if a user sends messages too rapidly? The system should prevent abuse while allowing natural conversation flow.
- **Empty or Minimal Character Card**: How does the system handle a CCV3 card with minimal data (no lorebook, basic persona)?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST allow users to load CCV3 character cards from specified file paths (e.g., @cards/【Idol Project X】.json) and parse the character data including persona, description, lorebook, and system prompt.

- **FR-002**: System MUST provide a direct chat interface that allows users to immediately start a conversation with a loaded CCV3 character without additional game template selection or complex setup steps.

- **FR-003**: System MUST generate character responses that adhere to the personality, tone, and behavioral patterns defined in the CCV3 card's system_prompt, personality field, and scenario.

- **FR-004**: System MUST integrate lorebook entries from the CCV3 character book into the conversation context, referencing relevant entries based on conversation topics and maintaining character knowledge consistency.

- **FR-005**: System MUST create and maintain unique chat sessions for each user-character interaction, with each session having a distinct ID and independent conversation state.

- **FR-006**: System MUST persist chat session data including message history, character state, and conversation context, allowing users to resume previous conversations.

- **FR-007**: System MUST send an initial greeting message based on the character's first_mes or alternate_greetings when a new chat session begins.

- **FR-008**: System MUST validate CCV3 character cards to ensure all required fields are present and provide clear error messages when cards are malformed or invalid.

- **FR-009**: System MUST maintain conversation context across multiple message exchanges, allowing the character to reference previous parts of the conversation and maintain narrative continuity.

- **FR-010**: System MUST respect character card specifications including creator notes, post_history_instructions, and mes_example when generating character responses.

### Key Entities

- **CCV3 Character Card**: A structured data file containing character information including name, description, personality, system prompt, first message, lorebook entries, and metadata. Loaded from @cards directory and parsed into usable character data.

- **Character Chat Session**: A unique conversation instance between a user and a character, containing session ID, message history, character state, lorebook context, and conversation metadata. Independent per user-character pair.

- **Chat Message**: Individual message in the conversation with role (user/assistant), content, timestamp, and optional metadata. Each message contributes to the conversation context and character memory.

- **Lorebook Entry**: Knowledge item from the character's character_book containing keys, content, and insertion order. Referenced dynamically during conversation based on topic relevance.

- **Character Persona**: The combined personality definition from the CCV3 card including personality field, system_prompt, scenario, and creator notes that guide the character's responses and behavior.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can start a chat with a CCV3 character within 30 seconds of loading a character card, from initial access to receiving the character's first message.

- **SC-002**: 95% of character responses accurately reflect the personality and behavior defined in the CCV3 card, as verified by test scenarios using various character types and personalities.

- **SC-003**: When lorebook entries are present in a character card, 90% of relevant questions trigger appropriate lorebook integration in character responses, maintaining knowledge consistency.

- **SC-004**: Chat sessions persist reliably across page refreshes and browser restarts, with 100% of message history and conversation context preserved when users return within 30 days.

- **SC-005**: The system handles concurrent chat sessions with the same character card without interference, with each user receiving independent, contextually appropriate responses.

- **SC-006**: Invalid or malformed CCV3 character cards are detected and rejected with clear error messages 100% of the time, preventing system crashes or unexpected behavior.

- **SC-007**: Character responses maintain consistency with the defined persona throughout extended conversations (20+ message exchanges), with less than 5% of responses showing significant personality drift.

- **SC-008**: Users can successfully resume previous chat sessions 100% of the time, with character responses demonstrating awareness of conversation history where appropriate.
