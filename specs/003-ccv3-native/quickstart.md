# CCV3 Native Quick Start Guide

**Feature**: CCV3 Native Architecture Redesign
**Version**: 1.0.0
**Date**: 2025-11-08

## Overview

The CCV3 Native system provides a streamlined, chat-focused architecture for character interactions using Character Card V3 format. Unlike the game engine, CCV3 is designed for natural conversation with AI characters.

## Key Differences from Game Engine

| Aspect | Game Engine | CCV3 Native |
|--------|-------------|-------------|
| **Purpose** | Choice-based games with scenes | Natural character chat |
| **Response Format** | choices + scene + status | Plain text responses |
| **Template System** | 4-layer (base/genre/world/instance) | Native CCV3 format |
| **Lorebook** | Not used | Core feature with smart matching |
| **State Management** | Player stats, inventory | Conversation context |
| **Complexity** | High (game mechanics) | Low (conversation focused) |

## Architecture

```
┌─────────────────────────────────────┐
│  CCV3 Native System                 │
│                                     │
│  ┌──────────────┐                  │
│  │ Character    │ Load & validate  │
│  │ Service      │ CCV3 cards       │
│  └──────┬───────┘                  │
│         │                          │
│  ┌──────▼───────┐                  │
│  │ Template     │ Compose prompts  │
│  │ Engine       │ with @huggingface│
│  └──────┬───────┘ Jinja            │
│         │                          │
│  ┌──────▼───────┐                  │
│  │ Lorebook     │ Keyword matching │
│  │ Engine       │ + relevance      │
│  └──────┬───────┘ scoring          │
│         │                          │
│  ┌──────▼───────┐                  │
│  │ Session      │ Persist chats    │
│  │ Manager      │ Track metadata   │
│  └──────────────┘                  │
└─────────────────────────────────────┘
         │
         ▼
┌──────────────────────┐
│  AI Provider         │
│  (OpenAI/Claude)     │
└──────────────────────┘
```

## Quick Start

### 1. Create a Character Card

Create a JSON file in `/cards/` directory following CCV3 format:

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "Elder Sage",
    "description": "A wise keeper of ancient lore",
    "tags": ["fantasy", "sage", "lore"],
    "system_prompt": "You are a wise elder who knows ancient lore. Answer questions with wisdom and patience.",
    "personality": "Wise, patient, knowledgeable, thoughtful",
    "scenario": "In a grand library filled with ancient tomes",
    "first_mes": "Greetings, young one. What knowledge do you seek?",
    "character_book": {
      "name": "World Lore",
      "description": "Ancient knowledge of the realm",
      "scan_depth": 3,
      "token_budget": 2000,
      "recursive_scanning": true,
      "entries": [
        {
          "keys": ["dragon", "dragons"],
          "content": "Dragons are ancient, intelligent reptiles with immense magical power. They rule the skies and are known for their treasure hoards.",
          "enabled": true,
          "insertion_order": 1,
          "use_regex": false,
          "constant": false
        },
        {
          "keys": ["magic", "magical"],
          "content": "Magic is the force that flows through all living things. It can be channeled through study, innate talent, or divine blessing.",
          "enabled": true,
          "insertion_order": 2,
          "use_regex": false,
          "constant": false
        }
      ]
    }
  }
}
```

Save as `/cards/elder-sage.json`

### 2. Start a Chat Session

**API Call:**

```bash
curl -X POST http://localhost:3000/api/ccv3/create-session \
  -H "Content-Type: application/json" \
  -d '{
    "characterId": "elder-sage",
    "playerName": "PlayerOne",
    "userId": "user123"
  }'
```

**Response:**

```json
{
  "success": true,
  "session": {
    "id": "sess_20231108_abc123",
    "userId": "user123",
    "characterId": "elder-sage",
    "status": "active",
    "createdAt": "2023-11-08T10:30:00.000Z",
    "lastActiveAt": "2023-11-08T10:30:00.000Z",
    "character": {
      "name": "Elder Sage",
      "personality": "Wise, patient, knowledgeable, thoughtful",
      "system_prompt": "You are a wise elder who knows ancient lore...",
      "scenario": "In a grand library filled with ancient tomes",
      "lorebook": [...]
    },
    "conversation": {
      "messages": [
        {
          "id": "msg_20231108_001",
          "role": "assistant",
          "content": "Greetings, young one. What knowledge do you seek?",
          "timestamp": "2023-11-08T10:30:00.000Z"
        }
      ]
    },
    "metadata": {
      "totalMessages": 1,
      "tokenUsage": 150,
      "firstGreetingSent": true
    }
  }
}
```

### 3. Send a Message

**API Call:**

```bash
curl -X POST http://localhost:3000/api/ccv3/send-message \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "sess_20231108_abc123",
    "message": "Can you tell me about dragons?"
  }'
```

**Response:**

```json
{
  "success": true,
  "response": {
    "message": {
      "id": "msg_20231108_002",
      "role": "assistant",
      "content": "Ah, dragons! One of my favorite subjects. Dragons are ancient, intelligent reptiles with immense magical power. They rule the skies and are known for their treasure hoards. What specific aspect of dragons interests you?",
      "timestamp": "2023-11-08T10:32:00.000Z",
      "metadata": {
        "lorebookReferences": ["Dragons are ancient, intelligent reptiles..."],
        "tokenCount": 200
      }
    },
    "status": "active",
    "metadata": {
      "lorebookActivated": ["Dragons are ancient, intelligent reptiles..."],
      "tokensUsed": 350
    }
  }
}
```

## Core Components

### CCV3 Template Engine

```typescript
import { CCV3TemplateEngine } from '@/lib/ccv3/template-engine';

const engine = new CCV3TemplateEngine();

const prompt = engine.composePrompt({
  character: characterCard,
  history: messages,
  activeLorebook: matchedEntries
});
```

**Template Structure:**

```jinja2
{{ character.system_prompt }}

{% if character.personality %}
Personality: {{ character.personality }}
{% endif %}

{% if character.scenario %}
Scenario: {{ character.scenario }}
{% endif %}

{% if lorebook_entries %}
📚 Relevant Knowledge:
{% for entry in lorebook_entries %}
- {{ entry.content }}
{% endfor %}
{% endif %}

{% if compressed_history %}
Previous conversation summary:
{{ compressed_history }}
{% endif %}
```

### Lorebook Engine

```typescript
import { CCV3LorebookEngine } from '@/lib/ccv3/lorebook-engine';

const lorebookEngine = new CCV3LorebookEngine();

const matches = await lorebookEngine.searchLorebook(
  userMessage,
  characterBook.entries,
  {
    maxEntries: 3,
    tokenBudget: 2000,
    minRelevance: 0.7
  }
);
```

**Matching Algorithm:**

1. **Keyword Matching** (primary, 80% of cases)
   - Inverted index lookup
   - TF-IDF scoring
   - Word boundary bonus
   - O(log n) performance

2. **Semantic Similarity** (fallback, 20% of cases)
   - Vector similarity
   - Cosine similarity
   - Hybrid scoring

3. **Selection & Injection**
   - Sort by hybrid score
   - Apply token budget
   - Add to prompt context

### Session Manager

```typescript
import { CCV3SessionManager } from '@/lib/ccv3/session-manager';

const sessionManager = new CCV3SessionManager();

// Create session
const session = await sessionManager.createSession({
  characterId: 'elder-sage',
  playerName: 'PlayerOne',
  userId: 'user123'
});

// Send message
const response = await sessionManager.sendMessage(session.id, userMessage);

// Get session
const sessionData = await sessionManager.getSession(session.id);
```

## API Reference

### Character Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/ccv3/characters` | List all characters |
| GET | `/api/ccv3/characters/{id}` | Get character details |

### Session Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/ccv3/create-session` | Create new session |
| GET | `/api/ccv3/sessions` | List user sessions |
| GET | `/api/ccv3/session/{id}` | Get session details |
| POST | `/api/ccv3/send-message` | Send message |
| DELETE | `/api/ccv3/session/{id}` | Delete session |

## Best Practices

### 1. Character Card Creation

- **Keep `system_prompt` focused** (max 2000 chars)
- **Use descriptive `tags`** for categorization
- **Write clear `first_mes`** as opening message
- **Test personality** with multiple conversations

### 2. Lorebook Writing

- **Use specific keywords** (avoid generic terms)
- **Keep content concise** (100-500 tokens per entry)
- **Set appropriate `insertion_order`** (1 = highest priority)
- **Use `constant: true`** sparingly (always include)
- **Test keyword matching** before deployment

**Example Good Lorebook Entry:**

```json
{
  "keys": ["ancient dragon", "wyrm"],
  "content": "Ancient dragons, or wyrms, are the eldest of dragon-kind. They possess vast knowledge and can live for thousands of years.",
  "enabled": true,
  "insertion_order": 1,
  "use_regex": false,
  "constant": false
}
```

**Example Bad Lorebook Entry:**

```json
{
  "keys": ["the", "and", "a"],
  "content": "This is a long entry with many details about various things that might be somewhat relevant to some topics...",
  "enabled": true,
  "insertion_order": 5,
  "use_regex": false,
  "constant": true
}
```

### 3. Performance Optimization

- **Limit lorebook entries** (max 100 per character)
- **Monitor token usage** (keep under 12,000 total)
- **Use session management** (close inactive sessions)
- **Cache character cards** (automatic after first load)

### 4. Error Handling

Always handle these error cases:

```typescript
try {
  const response = await sendMessage(sessionId, message);
  // Handle response
} catch (error) {
  if (error.code === 'SESSION_NOT_FOUND') {
    // Session expired or invalid
    // Prompt user to create new session
  } else if (error.code === 'SESSION_EXPIRED') {
    // Session expired after 30 days
    // Show expired message
  } else if (error.code === 'VALIDATION_ERROR') {
    // Invalid request data
    // Show form validation errors
  }
}
```

## Testing

### Unit Tests

```bash
npm test -- ccv3
```

### Integration Tests

```bash
npm run test:integration
```

### End-to-End Tests

```bash
npm run test:e2e:ccv3
```

## Migration from Game Engine

If migrating from game engine CCV3 adapter:

1. **Remove adapter conversion** - Use CCV3 native format directly
2. **Update response handling** - Expect plain text, not game choices
3. **Add lorebook integration** - Enable character book for knowledge
4. **Update API calls** - Use `/api/ccv3/*` endpoints
5. **Test thoroughly** - Verify character behavior matches expectations

## Troubleshooting

### Character Not Responding

```bash
# Check session status
curl /api/ccv3/session/{sessionId}

# Verify character exists
curl /api/ccv3/characters/{characterId}
```

### Lorebook Not Activating

```typescript
// Check keyword matching
const matches = lorebookEngine.searchLorebook(
  userMessage,
  characterBook.entries
);

console.log('Matched entries:', matches);
```

### Token Limit Exceeded

- Reduce lorebook size
- Compress conversation history
- Use shorter messages
- Implement context summarization

## Next Steps

1. **Set up character cards** in `/cards/` directory
2. **Create test session** with your character
3. **Test conversation flow** and lorebook activation
4. **Monitor token usage** and optimize
5. **Deploy to production** when ready

## Support

- Documentation: See `/specs/003-ccv3-native/`
- API Reference: See `/specs/003-ccv3-native/contracts/openapi.yaml`
- Data Model: See `/specs/003-ccv3-native/data-model.md`

---

**Happy Chatting!** 🎉
