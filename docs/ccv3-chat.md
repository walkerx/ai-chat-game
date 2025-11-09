# CCV3 Character Chat - User Guide

## Overview

The CCV3 Character Chat feature allows you to have natural conversations with AI characters based on Character Card V3 (CCV3) format. Each character has a unique personality, backstory, and can access lorebook knowledge during conversations.

## Features

### 🎭 Character Conversations
- Chat with AI characters that maintain consistent personas
- Characters respond based on their system prompts, personality, and scenario
- Real-time message exchange with typing indicators

### 📚 Lorebook Integration
- Dynamic knowledge injection based on conversation topics
- Characters reference relevant lore when discussing related topics
- Smart context matching (up to 3 lorebook entries per message)
- Token budget management to optimize responses

### 💾 Session Persistence
- Conversations persist across browser sessions
- Resume chats from where you left off
- 30-day session retention with automatic cleanup
- Multiple independent conversations with different characters

### 🗂️ Session Management
- View all your active chat sessions
- Switch between ongoing conversations
- See conversation history and metadata
- Create new chats or continue existing ones

## Getting Started

### 1. Access Character Chat

Navigate to the Characters page:
```
/characters
```

You'll see:
- **Available Characters**: Browse and start new chats
- **Continue Chatting**: Resume your existing conversations

### 2. Start a New Chat

1. Browse the character list
2. Click "Start Chat" on any character
3. You'll be redirected to the chat interface
4. The character will greet you with their first message

### 3. Continue an Existing Chat

1. On the Characters page, find the "Continue Chatting" section
2. Click on any active session
3. You'll see the full conversation history
4. Continue chatting where you left off

## API Usage

### List Available Characters

```typescript
const response = await fetch('/api/characters');
const data = await response.json();

data.characters.forEach(character => {
  console.log(`${character.name}: ${character.description}`);
});
```

**Response Format:**
```typescript
{
  success: true,
  characters: [
    {
      id: 'character-id',
      name: 'Character Name',
      description: 'Character description',
      tags: ['tag1', 'tag2'],
      filePath: '/cards/character.json'
    }
  ]
}
```

### Create a New Chat Session

```typescript
const response = await fetch('/api/conversations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    characterId: 'character-id',
    playerName: 'YourName',
    userId: 'user-123' // optional, defaults to 'anonymous'
  })
});

const conversation = await response.json();
console.log(`Conversation ID: ${conversation.id}`);
```

### Send a Message

```typescript
const response = await fetch('/api/conversations/conversation-id/messages', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    message: 'Hello, how are you?'
  })
});

const result = await response.json();
console.log(`Character: ${result.message.content}`);
console.log(`Lorebook references: ${result.metadata?.lorebookActivated}`);
```

### Get Conversation Details

```typescript
const response = await fetch('/api/conversations/conversation-id');
const conversation = await response.json();

console.log(`Character: ${conversation.characterName}`);
console.log(`Total messages: ${conversation.totalMessages}`);
console.log(`Status: ${conversation.status}`);
```

### List User Conversations

```typescript
const response = await fetch('/api/conversations?userId=user-123');
const data = await response.json();

data.conversations.forEach(conversation => {
  console.log(`${conversation.characterName}: ${conversation.lastMessage}`);
});
```

## Character Card Format

### Basic Structure

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "Character Name",
    "description": "Brief description",
    "tags": ["tag1", "tag2"],
    "system_prompt": "You are...",
    "personality": "Character traits...",
    "scenario": "Setting description...",
    "first_mes": "Initial greeting message"
  }
}
```

### With Lorebook

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "Elder Sage",
    "description": "A wise keeper of ancient lore",
    "tags": ["fantasy", "sage", "lore"],
    "system_prompt": "You are a wise elder who knows ancient lore.",
    "personality": "Wise, patient, knowledgeable",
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
          "content": "Dragons are ancient, intelligent reptiles with immense magical power...",
          "enabled": true,
          "insertion_order": 1,
          "use_regex": false,
          "constant": true,
          "extensions": {}
        }
      ]
    }
  }
}
```

## Lorebook Best Practices

### 1. Key Selection

**Use specific, unique keywords:**
```json
"keys": ["ancient dragon", "wyrm"]  // Good
"keys": ["the", "and", "a"]        // Bad - too generic
```

**Multiple related keys:**
```json
"keys": ["dragon", "dragons", "wyrm", "wyvern"]
```

### 2. Content Writing

**Be concise and specific:**
```
Good: "Dragons are ancient, intelligent reptiles that rule the skies and hoard treasure."

Avoid: "There are many different types of dragons in the world, and they are interesting creatures that..."
```

**Include context:**
```json
"content": "Dragons are ancient reptiles with immense magical power. They rule the skies and are known for their treasure hoards. Few dare to challenge them."
```

### 3. Entry Configuration

**Constant entries (always relevant):**
```json
"constant": true,
"keys": ["magic system", "mana"]
```

**Conditional entries (topic-dependent):**
```json
"constant": false,
"keys": ["dragon", "combat"]
```

**Entry order matters:**
- `insertion_order` determines priority when multiple entries match
- Lower numbers = higher priority

### 4. Token Budget Management

**Recommended limits:**
- **Total lorebook budget**: 2000 tokens (~8000 characters)
- **Max entries per message**: 3
- **Entry size**: 100-500 tokens each

**Monitor usage:**
```typescript
// Response includes lorebook usage
{
  "response": {
    "message": {
      "metadata": {
        "lorebookActivated": ["reference1", "reference2"],
        "tokenCount": 450
      }
    }
  }
}
```

## Troubleshooting

### Character Not Responding

**Check conversation status:**
```typescript
const response = await fetch('/api/conversations/conversation-id');
const conversation = await response.json();

if (conversation.status !== 'active') {
  console.log(`Conversation status: ${conversation.status}`);
}
```

**Conversation states:**
- `active`: Normal operation
- `paused`: Manually paused
- `expired`: 30 days of inactivity

### "Conversation Not Found" Error

**Possible causes:**
1. Conversation ID is incorrect
2. Conversation expired (30 days of inactivity)
3. Server restart (development mode)

**Solution:**
- Create a new conversation
- Check conversation list for active conversations

### Conversation Expired (410 Error)

```
{
  "error": "Conversation expired",
  "message": "This conversation has expired due to inactivity",
  "lastActiveAt": "2024-01-15T10:30:00.000Z",
  "expiredAt": "2024-02-14T10:30:00.000Z"
}
```

**Solution:** Create a new conversation. Expired conversations cannot be recovered.

### Lorebook Not Activating

**Check entry configuration:**
1. Verify `enabled: true`
2. Check keyword matching (case-insensitive)
3. Ensure entry is within token budget
4. Confirm character has lorebook

**Manual testing:**
```typescript
// Test keyword matching
const text = "I saw a dragon yesterday";
const entries = character.character_book.entries;

entries.forEach(entry => {
  if (entry.enabled) {
    const matches = entry.keys.some(key =>
      text.toLowerCase().includes(key.toLowerCase())
    );
    if (matches) {
      console.log(`Matched: ${entry.content}`);
    }
  }
});
```

### Token Limit Exceeded

**Symptoms:**
- Characters give shorter responses
- Lorebook entries not activated
- Incomplete responses

**Solutions:**
1. Refresh the page (new session)
2. Clear chat history (planned feature)
3. Reduce lorebook size
4. Use shorter messages

## Advanced Usage

### Conversation Metadata

Track conversation analytics:
```typescript
const conversation = await fetch('/api/conversations/conversation-id').then(r => r.json());

console.log({
  totalMessages: conversation.totalMessages,
  status: conversation.status,
  lastActiveAt: conversation.lastActiveAt
});
```

### Custom User IDs

Organize conversations by user:
```typescript
// Create conversation with user ID
await fetch('/api/conversations', {
  method: 'POST',
  body: JSON.stringify({
    characterId: 'character-id',
    playerName: 'PlayerName',
    userId: 'user-123'  // Custom user ID
  })
});

// List conversations for specific user
const conversations = await fetch('/api/conversations?userId=user-123');
```

### Context Compression

**How it works:**
- Last 10 messages kept in full
- Older messages compressed into summary
- Summary regenerated every 20 messages
- Total context limit: 12,000 tokens

**Benefits:**
- Maintains conversation flow
- Preserves character consistency
- Manages token costs
- Enables long conversations

### Error Handling

**Robust client code:**
```typescript
async function sendMessage(conversationId, message) {
  try {
    const response = await fetch(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });

    if (response.status === 404) {
      throw new Error('Conversation not found. Please refresh the page.');
    }

    if (response.status === 410) {
      throw new Error('Conversation expired. Please start a new chat.');
    }

    if (!response.ok) {
      throw new Error(`Error: ${response.statusText}`);
    }

    const result = await response.json();
    return result.message;

  } catch (error) {
    console.error('Failed to send message:', error);
    throw error;
  }
}
```

## Performance Tips

### 1. Message Length
- Keep messages under 500 characters for optimal performance
- Shorter messages = faster responses
- More concise = better lorebook matching

### 2. Lorebook Size
- Start with 10-20 entries
- Monitor token usage
- Remove unused entries
- Use `constant: true` sparingly

### 3. Conversation Management
- Close old conversations to free memory
- Use meaningful user IDs for organization
- Check conversation list periodically

### 4. Rate Limiting
- Avoid rapid-fire messaging
- Wait for responses before sending next message
- Allow time for lorebook processing

## Integration Examples

### React Component

```tsx
import { useState, useEffect } from 'react';

export function CharacterChat({ conversationId }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendMessage = async () => {
    if (!input.trim()) return;

    setLoading(true);
    const userMessage = { role: 'user', content: input };
    setMessages(prev => [...prev, userMessage]);
    setInput('');

    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: input })
      });

      const result = await response.json();
      setMessages(prev => [...prev, result.message]);

    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="messages">
        {messages.map(msg => (
          <div key={msg.id} className={msg.role}>
            {msg.content}
          </div>
        ))}
      </div>

      <div className="input">
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyPress={e => e.key === 'Enter' && sendMessage()}
          disabled={loading}
        />
        <button onClick={sendMessage} disabled={loading}>
          Send
        </button>
      </div>
    </div>
  );
}
```

### Next.js API Route

```typescript
// app/api/proxy-send-message/route.ts
import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { conversationId, message } = await request.json();

    // Forward to conversation API
    const response = await fetch(`${process.env.BASE_URL}/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });

    const data = await response.json();
    return NextResponse.json(data);

  } catch (error) {
    return NextResponse.json(
      { error: 'Proxy error' },
      { status: 500 }
    );
  }
}
```

## FAQ

**Q: Can I create custom characters?**
A: Yes! Add JSON character cards to the `/cards` directory. Follow the CCV3 format shown above.

**Q: How long do conversations last?**
A: Conversations expire after 30 days of inactivity. Active conversations persist until expiry or manual deletion.

**Q: Can multiple users share a character?**
A: Yes, each user maintains independent conversations. Same character, separate chats.

**Q: What's the maximum conversation length?**
A: The system uses context compression to support arbitrarily long conversations. Practically, 1000+ messages.

**Q: Can I export chat history?**
A: Not currently, but you can access all messages through the conversation API.

**Q: How is lorebook matching algorithm works?**
A: Keywords are matched case-insensitively against message content. Up to 3 most relevant entries are selected, considering constant priority, relevance score, and insertion order.

**Q: Can I disable lorebook for a character?**
A: Yes, simply omit the `character_book` property from the character card, or set `enabled: false` on all entries.

**Q: What AI models are supported?**
A: Currently OpenAI GPT-4. Anthropic Claude can be added through the AI provider factory.

## Support

For issues, feature requests, or questions:
1. Check the troubleshooting section above
2. Review the API documentation
3. Examine the source code in `/src/lib/ccv3/`
4. Check the implementation in `/src/app/api/conversations/`

## Changelog

### v1.0.0 (2025-11-08)
- Initial CCV3 character chat implementation
- Basic chat functionality
- Lorebook integration with dynamic context injection
- Session persistence with 30-day expiry
- Session reconnection and recovery
- RESTful API endpoints
- Unit and integration tests

---

**Note**: This feature is part of the AI Chat Game project. For general game information, see the main README.md.
