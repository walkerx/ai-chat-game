# Quick Start Guide: CCV3 Direct Character Chat

**Version**: 1.0.0
**Date**: 2025-11-08
**Feature**: 002-ccv3-character-chat

## Overview

This feature allows users to directly chat with CCV3 character cards without using game templates. Characters are loaded from the `@cards` directory and respond based on their persona, lorebook, and system prompts.

## Prerequisites

- Node.js 18+
- Next.js 14+ (already in project)
- TypeScript 5.0+ (already in project)
- CCV3 character cards in `@cards` directory

## Installation & Setup

### 1. Add CCV3 Character Cards

Place your CCV3 character cards in the `@cards` directory:

```bash
# Create cards directory if it doesn't exist
mkdir -p @cards

# Copy your character cards
cp /path/to/your/character.json @cards/MyCharacter.json
```

**Supported formats**: `.json`, `.png`, `.apng`, `.charx`

### 2. Install Dependencies

No new dependencies required. The feature uses:
- `zod` for validation (already installed)
- `openai` SDK (already installed)
- `@anthropic-ai/sdk` (already installed)

### 3. Environment Variables

Ensure these are set in `.env.local`:

```bash
# Required
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...

# Optional
OPENAI_BASE_URL=https://api.openai.com/v1
```

## API Usage

### Create a Chat Session

```typescript
const response = await fetch('/api/conversations', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    characterId: 'my-character',
    playerName: 'Player1',
    userId: 'user123'
  })
});

const session = await response.json();
// Returns: { id, character, status, messages, ... }
```

### Send a Message

```typescript
const response = await fetch('/api/conversations/ID/messages', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    sessionId: 'session-id-here',
    message: 'Hello, character!'
  })
});

const result = await response.json();
// Returns: { success, response: { message, status, metadata } }
```

### Get Session

```typescript
const response = await fetch('/api/conversations/session-id-here');
const session = await response.json();
// Returns full session with message history
```

## Frontend Integration

### Character Selection Page

Create `/src/app/characters/page.tsx`:

```tsx
'use client';

import { useState, useEffect } from 'react';

export default function CharactersPage() {
  const [characters, setCharacters] = useState([]);

  useEffect(() => {
    fetch('/api/characters')
      .then(res => res.json())
      .then(data => setCharacters(data.characters));
  }, []);

  const startChat = async (characterId: string) => {
    const response = await fetch('/api/conversations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        characterId,
        playerName: 'Player1',
        userId: 'user123'
      })
    });
    
    const session = await response.json();
    // Redirect to chat: /ccv3-chat?id=${session.id}
    window.location.href = `/ccv3-chat?id=${session.id}`;
  };

  return (
    <div>
      <h1>Select a Character</h1>
      {characters.map((char: any) => (
        <div key={char.id}>
          <h2>{char.name}</h2>
          <p>{char.description}</p>
          <button onClick={() => startChat(char.id)}>
            Start Chat
          </button>
        </div>
      ))}
    </div>
  );
}
```

### Chat Interface

Create `/src/app/ccv3-chat/page.tsx`:

```tsx
'use client';

import { useState, useEffect, useRef } from 'react';
import { ChatMessage } from '@/lib/types';

export default function CCV3Chat({ searchParams }: { searchParams: { id?: string } }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const sessionId = searchParams.id;

  useEffect(() => {
    if (sessionId) {
      // Load session
      fetch(`/api/conversations/${sessionId}`)
        .then(res => res.json())
        .then(session => setMessages(session.messages));
    }
  }, [sessionId]);

  const sendMessage = async () => {
    if (!input.trim()) return;

    const userMessage: ChatMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/conversations/ID/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: input
        })
      });

      const result = await response.json();
      setMessages(prev => [...prev, result.response.message]);
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="chat-container">
      <div className="messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`message ${msg.role}`}>
            <div className="role">{msg.role}</div>
            <div className="content">{msg.content}</div>
          </div>
        ))}
        {isLoading && <div className="loading">Character is typing...</div>}
        <div ref={messagesEndRef} />
      </div>
      
      <div className="input-area">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
          placeholder="Type your message..."
          disabled={isLoading}
        />
        <button onClick={sendMessage} disabled={isLoading}>
          Send
        </button>
      </div>
    </div>
  );
}
```

## Backend Implementation

### 1. Create CCV3 Session Service

Create `/src/lib/ccv3-chat.ts`:

```typescript
import { getGameEngine } from './game-engine';
import { getCCV3Adapter } from './ccv3-adapter-simple';
import { z } from 'zod';

export const createSessionSchema = z.object({
  characterId: z.string(),
  playerName: z.string(),
  userId: z.string().optional().default('anonymous'),
  initialMessage: z.string().optional()
});

export async function createCCV3Session(data: z.infer<typeof createSessionSchema>) {
  const validated = createSessionSchema.parse(data);
  
  // Load character card
  const adapter = getCCV3Adapter();
  const characterPath = `@cards/${validated.characterId}.json`;
  // Load and parse character card...
  
  // Create session via GameEngine
  const gameEngine = getGameEngine();
  const session = await gameEngine.createSessionFromCCV3(
    ccv3Card,
    validated.playerName,
    validated.userId
  );
  
  return session;
}
```

### 2. Create API Routes

Create `/src/app/api/conversations/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { createCCV3Session } from '@/lib/ccv3-chat';

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();
    const session = await createCCV3Session(data);
    
    return NextResponse.json({
      success: true,
      session: {
        id: session.id,
        character: {
          name: session.state.player.name
        },
        status: session.status,
        messages: session.history
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create session', message: error.message },
      { status: 500 }
    );
  }
}
```

## Testing

### Unit Tests

```bash
# Test character service
npm test -- ccv3-character.test.ts

# Test chat session
npm test -- ccv3-chat.test.ts
```

### Integration Tests

```typescript
// tests/integration/ccv3-chat-e2e.test.ts
describe('CCV3 Chat E2E', () => {
  it('should create session and exchange messages', async () => {
    const session = await createCCV3Session({
      characterId: 'test-character',
      playerName: 'TestPlayer'
    });
    
    expect(session.id).toBeDefined();
    expect(session.status).toBe('active');
    
    // Send message and get response
    const response = await sendMessage(session.id, 'Hello!');
    expect(response.success).toBe(true);
    expect(response.response.message.role).toBe('assistant');
  });
});
```

### Manual Testing

1. Start dev server: `npm run dev`
2. Open: `http://localhost:3000/characters`
3. Select a character
4. Start chatting!

## Troubleshooting

### Character Card Not Loading

- Check file path: must be in `@cards` directory
- Verify JSON format: must be valid CCV3 format
- Check file permissions: must be readable

### Session Not Found

- Ensure session ID is correct
- Check if session expired (default: 30 days)
- Verify user ID matches session owner

### AI Response Errors

- Check API keys are valid
- Verify character has `system_prompt` defined
- Check token limits (12,000 max)

## Best Practices

### Lorebook Usage

- Keep lorebook entries concise (< 500 chars each)
- Use specific, unique keys for entries
- Limit to 20-30 entries per character
- Test key matching with various conversation topics

### Performance

- Context automatically compresses after 20+ messages
- Monitor token usage in session metadata
- Limit concurrent sessions per user (e.g., 10)
- Use pagination for long conversation history

### Error Handling

```typescript
try {
  const response = await fetch('/api/conversations/ID/messages', {
    method: 'POST',
    body: JSON.stringify({ sessionId, message })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message);
  }
  
  const result = await response.json();
  return result;
} catch (error) {
  console.error('Chat error:', error);
  // Show user-friendly error message
}
```

## Next Steps

After implementation:

1. **Add authentication** - Implement user accounts
2. **Database persistence** - Replace in-memory storage
3. **Character favorites** - Let users bookmark characters
4. **Chat export** - Download conversation history
5. **Multi-character sessions** - Chat with multiple characters
6. **Voice chat** - Add speech-to-text and text-to-speech

## Resources

- **CCV3 Specification**: [Link to CCV3 docs]
- **API Documentation**: [Link to OpenAPI spec]
- **Character Examples**: See `/test-ccv3-card.json`

---

**Need Help?**
- Check the [troubleshooting guide](#troubleshooting)
- Review the [API contracts](./contracts/openapi.yaml)
- See the [data model](./data-model.md) for details

**Created**: 2025-11-08
**Version**: 1.0.0
