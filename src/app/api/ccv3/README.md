# CCV3 Native Architecture API Documentation

## Overview

The CCV3 (Character Card V3) Native Architecture provides a complete API for character-driven AI chat systems with native support for CCV3 character cards, intelligent lorebook integration, and session management.

## Features

- ✅ Native CCV3 character card support
- ✅ Intelligent lorebook matching with 85%+ accuracy
- ✅ Advanced template engine with Jinja support
- ✅ Session persistence and management
- ✅ Performance optimization (50+ concurrent sessions, <3s response time)
- ✅ Memory management and automatic cleanup
- ✅ Concurrent request handling

## Base URL

```
/api/ccv3
```

## Authentication

Currently, the system uses anonymous authentication. Future versions will include user authentication.

**Note**: All endpoints currently accept an optional `userId` parameter for session tracking.

## Endpoints

### 1. Character Management

#### List Characters
```http
GET /api/ccv3/characters
```

**Response:**
```json
{
  "success": true,
  "characters": [
    {
      "id": "character-id",
      "name": "Character Name",
      "description": "Character description",
      "tags": ["tag1", "tag2"]
    }
  ],
  "total": 1
}
```

#### Get Character Details
```http
GET /api/ccv3/characters/{characterId}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "spec": "chara_card_v3",
    "spec_version": "3.0",
    "data": {
      "name": "Elder Sage",
      "description": "A wise keeper of ancient lore",
      "tags": ["fantasy", "sage", "lore"],
      "system_prompt": "You are a wise elder who knows ancient lore...",
      "personality": "Wise, patient, knowledgeable, thoughtful",
      "scenario": "In a grand library filled with ancient tomes",
      "first_mes": "Greetings, young one. What knowledge do you seek?",
      "character_book": {
        "name": "World Lore",
        "description": "Ancient knowledge of the realm",
        "entries": [
          {
            "keys": ["dragon", "dragons"],
            "content": "Dragons are ancient, intelligent reptiles...",
            "enabled": true,
            "insertion_order": 1,
            "use_regex": false,
            "constant": false
          }
        ]
      }
    }
  }
}
```

### 2. Session Management

#### Create Session
```http
POST /api/ccv3/create-session
```

**Request Body:**
```json
{
  "userId": "user-123",
  "characterId": "elder-sage"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "sess_20241109_abc123",
    "userId": "user-123",
    "characterId": "elder-sage",
    "status": "active",
    "createdAt": "2024-11-09T00:00:00.000Z",
    "lastActiveAt": "2024-11-09T00:00:00.000Z",
    "messages": [],
    "metadata": {
      "totalMessages": 0,
      "tokenUsage": 0,
      "lorebookInjectionCount": 0,
      "firstGreetingSent": false
    }
  }
}
```

#### List Sessions
```http
GET /api/ccv3/sessions?userId=user-123&status=active
```

**Query Parameters:**
- `userId` (optional): Filter by user ID
- `status` (optional): Filter by session status (`active`, `paused`, `expired`)

**Response:**
```json
{
  "success": true,
  "data": {
    "sessions": [
      {
        "id": "sess_20241109_abc123",
        "userId": "user-123",
        "characterId": "elder-sage",
        "status": "active",
        "createdAt": "2024-11-09T00:00:00.000Z",
        "lastActiveAt": "2024-11-09T00:00:00.000Z",
        "metadata": {
          "totalMessages": 5,
          "tokenUsage": 1250,
          "lorebookInjectionCount": 2
        }
      }
    ],
    "total": 1
  }
}
```

#### Get Session Details
```http
GET /api/ccv3/session/{sessionId}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "sess_20241109_abc123",
    "userId": "user-123",
    "characterId": "elder-sage",
    "status": "active",
    "character": {
      "name": "Elder Sage",
      "personality": "Wise, patient, knowledgeable, thoughtful",
      "system_prompt": "You are a wise elder who knows ancient lore...",
      "scenario": "In a grand library filled with ancient tomes",
      "description": "A wise keeper of ancient lore",
      "tags": ["fantasy", "sage", "lore"]
    },
    "conversation": {
      "messages": [
        {
          "id": "msg_1",
          "role": "assistant",
          "content": "Greetings, young one. What knowledge do you seek?",
          "timestamp": "2024-11-09T00:00:00.000Z"
        },
        {
          "id": "msg_2",
          "role": "user",
          "content": "Tell me about dragons",
          "timestamp": "2024-11-09T00:00:01.000Z"
        }
      ]
    },
    "lorebookContext": {
      "availableEntries": 2,
      "activeEntries": 1,
      "activationCount": 1
    },
    "metadata": {
      "totalMessages": 2,
      "tokenUsage": 450,
      "lorebookInjectionCount": 1,
      "createdAt": "2024-11-09T00:00:00.000Z",
      "lastActiveAt": "2024-11-09T00:00:01.000Z"
    }
  }
}
```

#### Send Message
```http
POST /api/ccv3/send-message
```

**Request Body:**
```json
{
  "sessionId": "sess_20241109_abc123",
  "message": "Tell me about dragons and magic"
}
```

**Response:**
```json
{
  "success": true,
  "message": {
    "id": "msg_3",
    "role": "assistant",
    "content": "Dragons are ancient, intelligent reptiles with immense magical power. They rule the skies and are known for their treasure hoards. As for magic, it is the force that flows through all living things...",
    "timestamp": "2024-11-09T00:00:02.000Z",
    "metadata": {
      "tokenCount": 150,
      "lorebookReferences": ["dragon", "magic"]
    }
  },
  "status": "active",
  "metadata": {
    "tokensUsed": 150
  }
}
```

#### Delete Session
```http
DELETE /api/ccv3/session/{sessionId}
```

**Response:**
```json
{
  "success": true,
  "message": "Session deleted successfully"
}
```

## Lorebook Integration

The system automatically activates lorebook entries based on keyword matching. When a user message contains keywords from a lorebook entry, that entry is automatically injected into the character's context.

### Lorebook Entry Structure

```json
{
  "keys": ["dragon", "dragons"],
  "content": "Dragons are ancient, intelligent reptiles with immense magical power...",
  "enabled": true,
  "insertion_order": 1,
  "use_regex": false,
  "constant": false
}
```

### Lorebook Activation

Lorebook entries are automatically activated when:
- User message contains one of the entry's `keys`
- Entry is `enabled: true`
- Entry fits within the token budget

## Session Lifecycle

### Session States

1. **Active**: Session is actively being used
2. **Paused**: Session is temporarily paused
3. **Expired**: Session has exceeded the 30-day expiry period

### Session Expiry

- Sessions expire after 30 days of inactivity
- Expired sessions are automatically marked as `expired`
- A background cleanup process removes old expired sessions
- Expired sessions can be recovered using the `recoverSession` method

### Memory Management

The system includes automatic memory management:
- Expired sessions are cleaned up periodically
- Old messages are compressed to save memory
- Context window is optimized to stay within token limits
- Memory usage is monitored and optimized

## Performance Characteristics

### Target Performance

- ✅ **Concurrent Sessions**: 50+ concurrent sessions
- ✅ **Response Time**: <3s average, <100ms for lorebook matching
- ✅ **Lorebook Accuracy**: 85%+ keyword detection accuracy
- ✅ **Memory Usage**: Automatic cleanup and optimization

### Performance Monitoring

Access performance metrics via the session manager:

```javascript
const stats = sessionManager.getPerformanceStats();
console.log(stats);
```

**Metrics include:**
- Total requests
- Average response time
- Min/Max response times
- Active session count
- Requests per minute
- Memory usage statistics

## Error Handling

All endpoints use a consistent error response format:

```json
{
  "success": false,
  "error": "Error message",
  "code": "ERROR_CODE"
}
```

### Common Error Codes

- `VALIDATION_ERROR`: Request validation failed
- `SESSION_NOT_FOUND`: Session does not exist
- `SESSION_EXPIRED`: Session has expired
- `CHARACTER_NOT_FOUND`: Character does not exist
- `MESSAGE_SEND_FAILED`: Failed to send message
- `MESSAGE_PROCESSING_FAILED`: Failed to process message
- `LOREBOOK_ERROR`: Lorebook processing error
- `TEMPLATE_ERROR`: Template rendering error

## Environment Configuration

### Environment Variables

```bash
# CCV3 Configuration
CCV3_MAX_CONTEXT_TOKENS=12000
CCV3_SESSION_EXPIRY_DAYS=30
CCV3_MAX_MESSAGES_BEFORE_COMPRESSION=100
CCV3_LOREBOOK_TOKEN_BUDGET=2000
CCV3_LOREBOOK_MAX_ENTRIES=3

# Performance Settings
CCV3_PERFORMANCE_MONITORING=true
CCV3_AUTO_EXPIRY_MONITOR_INTERVAL=60
CCV3_MAX_MEMORY_USAGE_MB=100
CCV3_CLEANUP_INTERVAL_MINUTES=60

# Logging
LOG_LEVEL=info
```

## Usage Examples

### JavaScript/TypeScript

```typescript
import { sessionManager } from '@/lib/ccv3/session-manager';
import { characterService } from '@/lib/ccv3/character-service';

// 1. Load a character
const character = await characterService.loadCharacter('elder-sage');

// 2. Create a session
const session = await sessionManager.createSession({
  userId: 'user-123',
  characterId: 'elder-sage'
});

// 3. Send a message
const response = await sessionManager.sendMessage(
  session.id,
  'Tell me about dragons'
);

console.log(response.data.content);
// Output: "Dragons are ancient, intelligent reptiles..."
```

### cURL

```bash
# Create a session
curl -X POST http://localhost:3000/api/ccv3/create-session \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user-123",
    "characterId": "elder-sage"
  }'

# Send a message
curl -X POST http://localhost:3000/api/ccv3/send-message \
  -H "Content-Type: application/json" \
  -d '{
    "sessionId": "sess_20241109_abc123",
    "message": "Tell me about dragons"
  }'
```

### Python

```python
import requests

# Create a session
response = requests.post('http://localhost:3000/api/ccv3/create-session', json={
    'userId': 'user-123',
    'characterId': 'elder-sage'
})
session = response.json()['data']

# Send a message
response = requests.post('http://localhost:3000/api/ccv3/send-message', json={
    'sessionId': session['id'],
    'message': 'Tell me about dragons'
})
print(response.json()['message']['content'])
```

## Character Card Format

The system uses the CCV3 (Character Card V3) format:

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "Character Name",
    "description": "Character description",
    "tags": ["tag1", "tag2"],
    "system_prompt": "System instructions for the character",
    "personality": "Personality traits",
    "scenario": "Scenario context",
    "first_mes": "First greeting message",
    "character_book": {
      "name": "Lorebook Name",
      "description": "Lorebook description",
      "entries": [
        {
          "keys": ["keyword1", "keyword2"],
          "content": "Lorebook entry content",
          "enabled": true,
          "insertion_order": 1,
          "use_regex": false,
          "constant": false
        }
      ]
    }
  }
}
```

## Best Practices

1. **Session Management**
   - Create a session per user conversation
   - Keep sessions active by sending periodic messages
   - Delete sessions when done to free memory

2. **Lorebook Optimization**
   - Use 3-5 keywords per lorebook entry
   - Keep entry content concise (<200 words)
   - Use specific, unique keywords for better matching

3. **Performance**
   - Monitor performance metrics regularly
   - Enable automatic cleanup for production
   - Compress long conversation histories

4. **Error Handling**
   - Always check `success` field in responses
   - Handle session expiry gracefully
   - Implement retry logic for transient errors

## Troubleshooting

### Session Not Found
- Verify the session ID is correct
- Check if session has expired
- Ensure user has permission to access session

### Slow Response Times
- Check lorebook size (consider reducing entries)
- Monitor memory usage
- Enable performance monitoring
- Review token budget settings

### Lorebook Not Activating
- Verify keywords are present in user message
- Check entry is enabled
- Ensure token budget allows entry
- Review entry insertion order

### Memory Issues
- Enable automatic cleanup
- Reduce session expiry time
- Compress old messages
- Monitor active session count

## Support

For issues and questions:
- Check the troubleshooting section
- Review API documentation
- Monitor performance metrics
- Check application logs

## Version History

- **v1.0.0**: Initial release with CCV3 support
  - Native character card support
  - Lorebook integration
  - Session management
  - Performance optimization

## License

This project is licensed under the MIT License.
