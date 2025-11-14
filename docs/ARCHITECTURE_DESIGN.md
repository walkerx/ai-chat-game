# AI Chat Game Engine - Architecture Design Document

## 📋 Table of Contents

1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Entity Relationships](#entity-relationships)
4. [Current Design Analysis](#current-design-analysis)
5. [Proposed Refactoring](#proposed-refactoring)
6. [Implementation Roadmap](#implementation-roadmap)
7. [Design Principles](#design-principles)
8. [API Specification](#api-specification)
9. [Performance Considerations](#performance-considerations)
10. [Security Considerations](#security-considerations)

## 🎯 Overview

The AI Chat Game Engine is a Next.js 14-based application that enables interactive narrative experiences through AI-driven character conversations. The system processes Character Card V3 (CCV3) format and manages dynamic conversation sessions.

### Core Components

- **Character Management**: Loading and parsing CCV3 character cards
- **Conversation System**: Managing chat sessions and message history
- **Template Engine**: Dynamic prompt generation and rendering
- **Lorebook System**: Knowledge base activation and matching
- **AI Integration**: Communication with AI providers (OpenAI, Anthropic)

## 🏗️ System Architecture

### Current Directory Structure

```
src/lib/
├── character/                    # Character data management
│   ├── service.ts               # Character CRUD operations
│   ├── schemas.ts               # Character validation schemas
│   ├── types.ts                 # Character type definitions
│   └── ccv3/                     # CCV3 processing engine
│       ├── ccv3-types.ts        # CCV3 type definitions
│       ├── template-engine.ts   # Template processing (212 lines)
│       ├── lorebook.ts          # Lorebook matching algorithm
│       ├── parsers/             # Character data parsers
│       ├── preprocessing/       # Data preprocessing
│       ├── renderer/            # Template rendering
│       └── assets.ts            # Asset management
├── conversation/                # Conversation management
│   ├── core/                    # Core conversation logic
│   │   ├── manager.ts           # Main conversation manager
│   │   └── manager-legacy.ts    # Legacy conversation manager
│   ├── services/                # Service layer
│   │   ├── lifecycle/           # Session lifecycle management
│   │   ├── messaging/           # Message processing services
│   │   │   └── lorebook-service.ts # Lorebook state management (119 lines)
│   │   └── maintenance/         # Session maintenance
│   ├── types/                   # Conversation type definitions
│   └── utils/                   # Utility functions
├── ai-providers/                # AI provider implementations
└── templates/                   # Game templates (16 files, unused)
```

## 🎯 Entity Relationships

### Entity Responsibility Matrix

| Entity | Core Responsibilities | Current Location | Issues |
|--------|---------------------|------------------|---------|
| **Conversation** | Session lifecycle, persistence, message storage | `conversation/core/manager.ts` | ✅ Well designed |
| **Character** | Static character data, configuration | `character/service.ts` | ✅ Clear responsibility |
| **CCV3 Template Engine** | Template rendering, lorebook processing | `character/ccv3/template-engine.ts` | ❌ Mixed responsibilities |
| **Lorebook Matcher** | Knowledge base matching algorithms | `character/ccv3/lorebook.ts` | ✅ Focused on matching |
| **Lorebook Service** | Session state management | `conversation/services/messaging/lorebook-service.ts` | ❌ Duplicate functionality |

### Dependency Analysis

```mermaid
graph TD
    A[Conversation Manager] --> B[CCV3 Template Engine]
    A --> C[Lorebook Service]
    B --> D[Conversation Types]
    D --> B

    subgraph "Character Module"
        E[Character Service] --> B
        F[CCV3 Types] --> B
    end

    subgraph "Conversation Module"
        G[Lorebook Service] --> D
        H[Message Processing] --> D
    end

    style A fill:#2196f3,color:#fff
    style B fill:#4caf50,color:#fff
    style C fill:#ff9800,color:#fff
    style D fill:#f44336,color:#fff
```

**Critical Issue**: Circular dependency between CCV3 and Conversation modules.

## 🔍 Current Design Analysis

### Strengths

1. **Service Layer Design**
   ```typescript
   // ✅ Good service separation in conversation module
   export { SessionLifecycleService } from './services/lifecycle';
   export { MessageProcessingService, MessageService, MessageFactory, LorebookService } from './services/messaging';
   export { SessionMaintenanceService } from './services/maintenance';
   ```

2. **Type Safety**
   - Comprehensive TypeScript type definitions
   - Zod validation schemas
   - Strong error handling patterns

3. **Performance Optimization**
   - Regex pattern caching in template engine
   - Token estimation and budgeting
   - Efficient lorebook indexing

### Critical Issues

#### 1. **Circular Dependencies** (High Priority)
```typescript
// character/ccv3/template-engine.ts:13
import { ChatMessage } from '@/lib/conversation/types';

// conversation/core/manager.ts
import { createLorebookUpdater } from '@/lib/character/ccv3/lorebook';
```

#### 2. **Mixed Responsibilities** (High Priority)
```typescript
// ❌ CCV3TemplateEngine has conflicting concerns
export class CCV3TemplateEngine {
  // Rendering logic (low-level concern)
  private renderer: TemplateRenderer;

  // Session management logic (high-level concern)
  async processMessage(sessionId: string, userMessage: string): Promise<ProcessMessageResult> {
    const session = await this.conversationManagerInstance.getSession(sessionId);
  }
}
```

#### 3. **Duplicate Lorebook Implementations** (Medium Priority)
- **CCV3 LorebookMatcher** (212 lines): Complex matching algorithms
- **Conversation LorebookService** (119 lines): Session state management

#### 4. **Dependency Inversion Violations** (Medium Priority)
```typescript
// ❌ Concrete dependencies instead of abstractions
constructor(
  private config: TemplateEngineConfig,
  private lorebookUpdater: LorebookUpdater,
  private conversationManagerInstance?: any,  // Concrete dependency
  private characterServiceInstance?: any       // Concrete dependency
)
```

#### 5. **Unused Components** (Low Priority)
- `src/templates/` directory with 16 template files, no imports found
- Performance monitoring methods not implemented

## 🚀 Proposed Refactoring

### Vision: Clean Architecture with Context Entity

```mermaid
graph TB
    subgraph "Application Layer"
        A[Conversation Manager]
        B[Character Service]
        C[API Routes]
    end

    subgraph "Context Layer (NEW)"
        D[Context Manager]
        E[Dynamic Renderer]
        F[Lorebook Activator]
        G[Template Processor]
    end

    subgraph "Domain Layer"
        H[CCV3 Core Engine]
        I[Character Entities]
        J[Lorebook Entities]
        K[Template Entities]
    end

    subgraph "Infrastructure Layer"
        L[AI Providers]
        M[Storage]
        N[File System]
    end

    A --> D
    B --> H
    C --> A
    D --> E
    D --> F
    D --> G
    E --> H
    F --> H
    G --> H
    H --> I
    H --> J
    H --> K
    A --> L
    A --> M
    B --> N

    style D fill:#4caf50,color:#fff
    style A fill:#2196f3,color:#fff
    style H fill:#ff9800,color:#fff
```

### New Entity Design

#### Context Entity
```typescript
// src/lib/context/context-manager.ts
export interface IContextManager {
  createContext(request: CreateContextRequest): Promise<DynamicContext>
  updateContext(contextId: string, updates: ContextUpdates): Promise<DynamicContext>
  renderPrompt(contextId: string, templateType: PromptType): Promise<RenderedPrompt>
  destroyContext(contextId: string): Promise<void>
}

export class ContextManager implements IContextManager {
  constructor(
    private renderer: IDynamicRenderer,
    private lorebookActivator: ILorebookActivator,
    private tokenOptimizer: ITokenOptimizer
  ) {}

  async renderPrompt(contextId: string, templateType: PromptType): Promise<RenderedPrompt> {
    const context = await this.getContext(contextId);

    // 1. Template selection
    const template = await this.renderer.selectTemplate(context, templateType);

    // 2. Variable resolution
    const resolved = await this.renderer.resolveVariables(template, context);

    // 3. Lorebook activation
    const activatedLorebook = await this.lorebookActivator.activate(
      context.messageHistory,
      context.availableLorebook
    );

    // 4. Final composition
    const composed = await this.renderer.compose(resolved, activatedLorebook);

    // 5. Token optimization
    const optimized = await this.tokenOptimizer.optimize(composed, context.tokenBudget);

    return optimized;
  }
}
```

#### Simplified Conversation Manager
```typescript
// src/lib/conversation/core/manager.ts (refactored)
export class ConversationManager {
  constructor(
    private contextManager: IContextManager,
    private sessionStore: ISessionStore,
    private messageStore: IMessageStore,
    private aiProvider: IAIProvider
  ) {}

  async sendMessage(sessionId: string, userMessage: string): Promise<ChatMessage> {
    // 1. Session management (Conversation responsibility)
    const session = await this.sessionStore.getSession(sessionId);

    // 2. Context creation/update (delegate to Context)
    let context = await this.contextManager.getContext(session.contextId);
    if (!context) {
      context = await this.contextManager.createContext({
        sessionId,
        characterId: session.characterId
      });
    }

    const updatedContext = await this.contextManager.updateContext(context.id, {
      userMessage,
      messageHistory: session.messages
    });

    // 3. Prompt rendering (delegate to Context)
    const renderedPrompt = await this.contextManager.renderPrompt(
      updatedContext.id,
      'chat_response'
    );

    // 4. AI communication (Conversation responsibility)
    const aiResponse = await this.aiProvider.chat({
      messages: [{ role: 'user', content: renderedPrompt.content }]
    });

    // 5. Response storage (Conversation responsibility)
    const responseMessage = this.createMessage(aiResponse.content);
    await this.messageStore.addMessage(sessionId, responseMessage);

    return responseMessage;
  }
}
```

### New Directory Structure

```
src/lib/
├── context/                     # NEW: Context management layer
│   ├── context-manager.ts       # Dynamic context management
│   ├── renderer/                # Template rendering engines
│   │   ├── dynamic-renderer.ts
│   │   ├── template-processor.ts
│   │   └── variable-resolver.ts
│   ├── lorebook/                # Lorebook activation
│   │   ├── lorebook-activator.ts
│   │   ├── matching-strategy.ts
│   │   └── token-optimizer.ts
│   ├── types.ts                 # Context type definitions
│   └── index.ts                 # Context exports
├── ccv3/                        # REFACTORED: CCV3 core engine
│   ├── core/                    # Core CCV3 processing
│   │   ├── character-parser.ts
│   │   ├── lorebook-matcher.ts
│   │   └── asset-manager.ts
│   ├── types.ts                 # CCV3 type definitions
│   └── index.ts                 # CCV3 exports
├── character/                   # SIMPLIFIED: Character data management
│   ├── service.ts               # Character CRUD operations
│   ├── types.ts                 # Character type definitions
│   └── schemas.ts               # Character validation schemas
├── conversation/                # SIMPLIFIED: Conversation management
│   ├── core/
│   │   └── manager.ts           # Simplified conversation manager
│   ├── stores/                  # Data persistence
│   │   ├── session-store.ts
│   │   └── message-store.ts
│   └── types.ts                 # Conversation type definitions
└── ai-providers/                # AI provider implementations
```

## 📋 Implementation Roadmap

### Phase 1: Critical Issues (2-3 weeks)

#### 1.1 Resolve Circular Dependencies
```typescript
// Define shared interfaces in independent module
// src/lib/shared/interfaces.ts
export interface IChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

// Update imports to use shared interfaces
// character/ccv3/template-engine.ts
import { IChatMessage } from '@/lib/shared/interfaces';

// conversation/types/types.ts
export interface ChatMessage extends IChatMessage {
  metadata?: MessageMetadata;
}
```

#### 1.2 Extract Context Interface
```typescript
// src/lib/context/types.ts
export interface IDynamicContext {
  id: string;
  sessionId: string;
  characterId: string;

  // Dynamic rendering state
  renderVariables: Map<string, any>;
  templateCache: Map<string, string>;

  // Lorebook activation state
  activatedLorebook: ActivatedLorebookEntry[];
  availableLorebook: LorebookEntry[];

  // Conversation context
  messageHistory: IChatMessage[];
  turnCount: number;

  // Resource management
  tokenBudget: number;
  tokensUsed: number;
}
```

### Phase 2: Context Entity Implementation (3-4 weeks)

#### 2.1 Context Manager Core
```typescript
// src/lib/context/context-manager.ts
export class ContextManager implements IContextManager {
  private contexts: Map<string, IDynamicContext> = new Map();

  async createContext(request: CreateContextRequest): Promise<IDynamicContext> {
    const context: IDynamicContext = {
      id: this.generateId(),
      sessionId: request.sessionId,
      characterId: request.characterId,
      renderVariables: new Map(),
      templateCache: new Map(),
      activatedLorebook: [],
      availableLorebook: request.lorebookEntries,
      messageHistory: [],
      turnCount: 0,
      tokenBudget: request.tokenBudget || 2000,
      tokensUsed: 0,
      createdAt: new Date(),
      lastUpdated: new Date()
    };

    this.contexts.set(context.id, context);
    return context;
  }

  async updateContext(contextId: string, updates: ContextUpdates): Promise<IDynamicContext> {
    const context = this.contexts.get(contextId);
    if (!context) {
      throw new Error(`Context ${contextId} not found`);
    }

    // Update message history
    if (updates.userMessage) {
      context.messageHistory.push({
        id: this.generateId(),
        role: 'user',
        content: updates.userMessage,
        timestamp: new Date()
      });
      context.turnCount++;
    }

    // Update lorebook activation
    if (context.availableLorebook.length > 0) {
      context.activatedLorebook = await this.activateLorebookForContext(
        context.availableLorebook,
        context.messageHistory
      );
    }

    context.lastUpdated = new Date();
    this.contexts.set(contextId, context);
    return context;
  }
}
```

#### 2.2 Dynamic Renderer Implementation
```typescript
// src/lib/context/renderer/dynamic-renderer.ts
export class DynamicRenderer implements IDynamicRenderer {
  async renderPrompt(context: IDynamicContext, templateType: PromptType): Promise<RenderedPrompt> {
    // 1. Load character data
    const character = await this.loadCharacter(context.characterId);

    // 2. Build base template
    const baseTemplate = this.buildBaseTemplate(character);

    // 3. Inject lorebook
    const lorebookContent = this.activatedLorebookToString(context.activatedLorebook);
    const templateWithLorebook = baseTemplate.replace('{{ lorebook }}', lorebookContent);

    // 4. Add conversation history
    const historyText = this.formatConversationHistory(context.messageHistory);
    const finalTemplate = templateWithLorebook.replace('{{ history }}', historyText);

    // 5. Token optimization
    const optimizedContent = await this.optimizeForTokens(finalTemplate, context.tokenBudget);

    return {
      content: optimizedContent,
      tokenCount: this.estimateTokens(optimizedContent),
      lorebookActivated: context.activatedLorebook.map(e => e.content.substring(0, 50)),
      renderTime: Date.now(),
      templateType
    };
  }
}
```

### Phase 3: Refactor Existing Components (2-3 weeks)

#### 3.1 Simplify CCV3 Template Engine
```typescript
// src/lib/ccv3/core/template-engine.ts (refactored)
export class CCV3TemplateEngine {
  // Focus only on CCV3-specific template processing
  private parser: CharacterParser;
  private lorebookMatcher: LorebookMatcher;
  private assetManager: AssetManager;

  parseCharacter(cardData: any): ParsedCharacter {
    return this.parser.parse(cardData);
  }

  matchLorebook(entries: LorebookEntry[], context: MatchingContext): LorebookMatch[] {
    return this.lorebookMatcher.match(entries, context);
  }

  // Remove conversation-specific methods
  // Remove processMessage, getSession dependencies
}
```

#### 3.2 Refactor Conversation Manager
```typescript
// src/lib/conversation/core/manager.ts (refactored)
export class ConversationManager {
  constructor(
    private contextManager: IContextManager,
    private sessionStore: ISessionStore,
    private messageStore: IMessageStore,
    private aiProvider: IAIProvider,
    private ccv3Engine: ICCV3Engine
  ) {}

  async sendMessage(sessionId: string, userMessage: string): Promise<ChatMessage> {
    // 1. Session management
    const session = await this.sessionStore.getSession(sessionId);

    // 2. Context management (delegate to Context layer)
    let context = await this.contextManager.getContext(session.contextId);
    if (!context) {
      const character = await this.ccv3Engine.parseCharacter(session.characterData);
      context = await this.contextManager.createContext({
        sessionId,
        characterId: session.characterId,
        lorebookEntries: character.lorebookEntries
      });
    }

    const updatedContext = await this.contextManager.updateContext(context.id, {
      userMessage,
      messageHistory: await this.messageStore.getMessageHistory(sessionId)
    });

    // 3. Prompt rendering (delegate to Context layer)
    const renderedPrompt = await this.contextManager.renderPrompt(
      updatedContext.id,
      'chat_response'
    );

    // 4. AI communication
    const aiResponse = await this.aiProvider.chat({
      messages: [{ role: 'user', content: renderedPrompt.content }]
    });

    // 5. Response storage
    const responseMessage = this.createMessage(aiResponse.content, renderedPrompt.metadata);
    await this.messageStore.addMessage(sessionId, responseMessage);

    return responseMessage;
  }
}
```

### Phase 4: Cleanup and Optimization (1-2 weeks)

#### 4.1 Remove Duplicate Code
```typescript
// Remove src/lib/conversation/services/messaging/lorebook-service.ts
// Functionality moved to Context layer

// Consolidate type definitions
// Move duplicate types to src/lib/shared/types.ts
```

#### 4.2 Remove Unused Components
```bash
# Verify templates directory usage
grep -r "templates/" src/ --include="*.ts" --include="*.tsx"

# Remove if unused (after verification)
rm -rf src/templates/
```

#### 4.3 Update Tests
```typescript
// Update existing tests to work with new architecture
// Add tests for Context entity
// Add integration tests for refactored components
```

## 📏 Design Principles

### SOLID Principles Applied

1. **Single Responsibility Principle (SRP)**
   - **Conversation**: Session management only
   - **Context**: Dynamic prompt rendering only
   - **Character**: Static data management only
   - **CCV3**: Core processing algorithms only

2. **Open/Closed Principle (OCP)**
   ```typescript
   // Extensible renderer architecture
   interface IDynamicRenderer {
     renderPrompt(context: IDynamicContext, templateType: PromptType): Promise<RenderedPrompt>
   }

   class AdvancedDynamicRenderer implements IDynamicRenderer {
     // Advanced rendering implementation
   }
   ```

3. **Liskov Substitution Principle (LSP)**
   ```typescript
   // All AI providers implement same interface
   interface IAIProvider {
     chat(request: ChatRequest): Promise<ChatResponse>;
   }
   ```

4. **Interface Segregation Principle (ISP)**
   ```typescript
   // Focused interfaces instead of monolithic ones
   interface IContextManager { createContext, updateContext, renderPrompt, destroyContext }
   interface IRenderer { selectTemplate, resolveVariables, compose }
   interface ILorebookActivator { activate, trackActivation }
   ```

5. **Dependency Inversion Principle (DIP)**
   ```typescript
   // High-level modules depend on abstractions
   export class ConversationManager {
     constructor(
       private contextManager: IContextManager,  // Abstraction
       private aiProvider: IAIProvider            // Abstraction
     ) {}
   }
   ```

### Clean Architecture Principles

1. **Dependency Rule**: Dependencies point inward
   ```mermaid
   graph TD
     A[Frameworks & Drivers] --> B[Interface Adapters]
     B --> C[Application Business Rules]
     C --> D[Entities]
   ```

2. **Independent of Frameworks**: Core logic doesn't depend on Next.js or specific libraries

3. **Independent of UI**: Business logic separate from presentation

4. **Independent of Database**: Can swap storage implementations

5. **Testable**: All components can be unit tested in isolation

## 🔌 API Specification

### Context Management APIs

```typescript
// Context creation
POST /api/context/create
{
  "sessionId": "session_123",
  "characterId": "character_456",
  "tokenBudget": 2000
}

// Context update
PUT /api/context/{contextId}
{
  "userMessage": "Hello, how are you?",
  "messageHistory": [...]
}

// Prompt rendering
POST /api/context/{contextId}/render
{
  "templateType": "chat_response"
}

// Response
{
  "content": "Rendered prompt content...",
  "tokenCount": 1500,
  "lorebookActivated": ["entry1", "entry2"],
  "renderTime": 45,
  "metadata": {
    "variablesResolved": 12,
    "cacheHits": 3
  }
}
```

### Conversation Management APIs

```typescript
// Send message (simplified)
POST /api/conversations/{sessionId}/messages
{
  "message": "Hello!"
}

// Response
{
  "id": "msg_123",
  "role": "assistant",
  "content": "Hello! How can I help you?",
  "timestamp": "2024-01-14T10:30:00Z",
  "metadata": {
    "lorebookActivated": ["background_knowledge"],
    "tokenCount": 50
  }
}
```

## ⚡ Performance Considerations

### Token Optimization Strategy

```typescript
export interface TokenOptimizationConfig {
  maxTokens: number;
  compressionThreshold: number;
  priorityOrder: ('system' | 'lorebook' | 'history')[];
}

export class TokenOptimizer {
  optimize(content: string, budget: number, config: TokenOptimizationConfig): OptimizedContent {
    // 1. Calculate current token usage
    const currentTokens = this.estimateTokens(content);

    if (currentTokens <= budget) {
      return { content, tokenCount: currentTokens, compressed: false };
    }

    // 2. Apply compression strategies
    return this.applyCompression(content, budget, config);
  }

  private applyCompression(content: string, budget: number, config: TokenOptimizationConfig): OptimizedContent {
    // History compression (keep recent messages)
    // Lorebook prioritization (keep high-scoring entries)
    // Template minimization (remove whitespace, optimize variables)
  }
}
```

### Caching Strategy

```typescript
export interface CacheConfig {
  templateCacheSize: number;
  lorebookCacheTTL: number;
  contextCacheTTL: number;
}

export class ContextCache {
  private templateCache = new Map<string, RenderedTemplate>();
  private lorebookCache = new Map<string, ActivatedLorebookEntry[]>();
  private contextCache = new Map<string, IDynamicContext>();

  getCachedTemplate(key: string): RenderedTemplate | null {
    const cached = this.templateCache.get(key);
    if (cached && !this.isExpired(cached)) {
      return cached;
    }
    return null;
  }
}
```

### Performance Metrics

```typescript
export interface PerformanceMetrics {
  renderTime: number;
  tokenCount: number;
  lorebookMatches: number;
  cacheHitRate: number;
  memoryUsage: number;
}

export class PerformanceMonitor {
  trackOperation(name: string, duration: number, metadata: any): void {
    // Track performance metrics
    // Store in time-series database
    // Trigger alerts for performance issues
  }
}
```

## 🔒 Security Considerations

### Input Validation

```typescript
export class InputValidator {
  validateCharacterCard(data: any): ValidationResult {
    // Validate CCV3 card structure
    // Check for malicious content
    // Validate file sizes and formats
  }

  validateUserMessage(message: string): ValidationResult {
    // Check message length limits
    // Filter inappropriate content
    // Validate formatting
  }
}
```

### Rate Limiting

```typescript
export interface RateLimitConfig {
  messagesPerMinute: number;
  sessionsPerUser: number;
  tokensPerHour: number;
}

export class RateLimiter {
  checkLimit(userId: string, operation: OperationType): Promise<boolean> {
    // Implement rate limiting logic
    // Use Redis for distributed limiting
    // Return appropriate HTTP headers
  }
}
```

### Content Filtering

```typescript
export class ContentFilter {
  filterPrompt(content: string): FilteredContent {
    // Remove or flag inappropriate content
    // Apply safety filters
    // Log filtering decisions
  }
}
```

## 📈 Success Metrics

### Architecture Quality Metrics

| Metric | Current | Target | Measurement |
|--------|---------|---------|-------------|
| Circular Dependencies | 2 | 0 | Static analysis |
| Code Duplication | ~20% | <5% | Code analysis tools |
| Test Coverage | Unknown | >80% | Coverage reports |
| Build Time | ~30s | <20s | Build metrics |
| Type Errors | 48 | 0 | TypeScript compiler |

### Performance Metrics

| Metric | Current | Target | Measurement |
|--------|---------|---------|-------------|
| Prompt Render Time | Unknown | <100ms | Performance monitoring |
| Token Usage Efficiency | Unknown | >90% | Token analysis |
| Cache Hit Rate | Unknown | >70% | Cache statistics |
| Memory Usage | Unknown | <100MB | Memory profiling |

---

**Document Version**: 1.0
**Last Updated**: 2024-01-14
**Next Review**: 2024-02-14

This architecture design document will be updated as the refactoring progresses and new requirements emerge.