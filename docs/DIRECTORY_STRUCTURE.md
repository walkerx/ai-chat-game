# Directory Structure - Refactored Architecture

## 📁 Overview

The refactored architecture follows clean separation of concerns with clearly defined module boundaries.

## 🏗️ Module Organization

### `/src/lib/shared/` - Common Contracts
**Purpose**: Resolve circular dependencies and provide common interfaces
- `interfaces.ts` - Core interfaces (IChatMessage, ICharacter, etc.)
- `types.ts` - Common type definitions and utility types
- `errors.ts` - Centralized error handling
- `index.ts` - Single entry point for shared contracts

### `/src/lib/core/` - Domain-Independent Components
**Purpose**: Core processing engines without domain dependencies
- `ccv3/` - CCV3 character parsing and processing engine
  - `core-engine.ts` - Focused character processing (MOVED from character/)
  - `index.ts` - CCV3 core exports
- `index.ts` - Main core module exports

### `/src/lib/context/` - Dynamic Prompt Management
**Purpose**: Handle dynamic rendering and prompt composition
- `types.ts` - Context interfaces and type definitions
- `context-manager.ts` - Context lifecycle and management
- `dynamic-renderer.ts` - Template processing with caching
- `lorebook-activator.ts` - Intelligent lorebook activation
- `index.ts` - Context module exports

### `/src/lib/conversation/` - Session Management
**Purpose**: Conversation session lifecycle and coordination
- `core/`
  - `manager.ts` - Session orchestration (UPDATED to use Context)
- `services/` - Specialized conversation services
- `types.ts` - Conversation-specific types

### `/src/lib/character/` - Character Domain
**Purpose**: Character-specific business logic and data models
- `ccv3/` - CCV3 format-specific implementations
  - `template-engine.ts` - Legacy template rendering (deprecated)
  - `lorebook.ts` - Lorebook processing logic
  - `types.ts` - CCV3 type definitions
  - `index.ts` - Character module exports (UPDATED)
- `service.ts` - Character business logic

## 🎯 Key Architectural Improvements

### 1. Clear Separation of Concerns
- **Core Layer**: Domain-independent processing engines
- **Context Layer**: Dynamic prompt rendering and optimization
- **Conversation Layer**: Session management and orchestration
- **Character Layer**: Domain-specific character logic

### 2. Dependency Flow
```
Conversation → Context → Core
    ↓           ↓        ↓
Shared Interfaces ←←←←←←←←←
```

### 3. Module Boundaries
- **No circular dependencies** through shared interfaces
- **Single responsibility** for each module
- **Dependency injection** for testability
- **Factory patterns** for clean instantiation

## 🔄 Migration Benefits

### Before (Mixed Responsibilities)
```
character/ccv3/template-engine.ts (689 lines)
├── Template rendering ✓
├── Session management ❌
├── AI orchestration ❌
├── Lorebook processing ❌
└── Business logic ❌
```

### After (Clean Separation)
```
core/ccv3/core-engine.ts
└── Character parsing & processing ✓

context/
├── context-manager.ts → Session context lifecycle ✓
├── dynamic-renderer.ts → Template rendering ✓
└── lorebook-activator.ts → Lorebook activation ✓

conversation/core/manager.ts
└── Session orchestration ✓
```

## 📦 Import Patterns

### Recommended Imports
```typescript
// Core processing engines
import { CCV3CoreEngine } from '@/lib/core/ccv3';

// Context layer for dynamic rendering
import { ContextManager, DynamicRenderer } from '@/lib/context';

// Shared interfaces to avoid circular deps
import { ICharacter, IChatMessage } from '@/lib/shared';

// Conversation management
import { ConversationManager } from '@/lib/conversation/core/manager';
```

### Avoid Anti-Patterns
```typescript
// ❌ Don't import across layers directly
import { ContextManager } from '@/lib/character/ccv3'; // Wrong

// ❌ Don't create circular dependencies
import { ConversationManager } from '@/lib/conversation'; // From context

// ✅ Use shared interfaces instead
import { ICharacter } from '@/lib/shared'; // Correct
```

## 🧪 Testing Strategy

### Unit Tests (Per Module)
```typescript
// Core engine tests
describe('CCV3CoreEngine', () => {
  // Test character parsing, validation, template extraction
});

// Context layer tests
describe('ContextManager', () => {
  // Test context lifecycle, rendering, optimization
});

// Conversation tests
describe('ConversationManager', () => {
  // Test session management, message flow
});
```

### Integration Tests
```typescript
describe('Character → Context → Conversation Flow', () => {
  // Test complete user interaction flow
});
```

## 🔮 Future Extensibility

The new structure supports:
- **Multiple character formats**: Add new core engines in `/src/lib/core/`
- **Different context strategies**: Extend context layer
- **Alternative conversation patterns**: Expand conversation services
- **Plugin architecture**: Easy to add new processing modules

This architecture provides a solid foundation for future enhancements while maintaining clean boundaries and testability.