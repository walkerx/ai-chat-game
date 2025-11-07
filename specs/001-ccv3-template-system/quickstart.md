# Quickstart Guide: CCV3 Template System

**Version**: 1.0.0
**Feature**: 001-ccv3-template-system
**Last Updated**: 2025-11-06

## Overview

This guide helps you get started with the CCV3 (Character Card V3) template system for AI-driven text-based games. The system enables dynamic context generation using character cards with full CCV3 specification support.

## Installation

### Prerequisites

- Node.js 18+ (for fetch API and ES modules)
- TypeScript 5.x (strict mode)
- Project with template system architecture (4-layer: base/genre/world/instance)

### Package Dependencies

```bash
npm install nunjucks ajv jszip
npm install @risuai/ccardlib  # Character card parser
npm install png-chunks-extract  # PNG metadata extraction
npm install zod  # Runtime type validation
```

### TypeScript Configuration

```json
{
  "compilerOptions": {
    "strict": true,
    "esModuleInterop": true,
    "moduleResolution": "node",
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "target": "ES2022",
    "module": "ES2022"
  },
  "include": ["src/**/*"]
}
```

## Basic Usage

### 1. Initialize CCV3 System

```typescript
import { createCCV3System } from './lib/ccv3'

// Create system instance
const ccv3 = createCCV3System()

// Optional: Configure system
ccv3.updateConfig({
  validation: {
    strict: true,
    validateOnLoad: true
  },
  template: {
    maxTokens: 12000,
    enableDebugOutput: true
  },
  lorebook: {
    defaultScanDepth: 10,
    defaultTokenBudget: 2000
  }
})
```

### 2. Load a Character Card

#### From JSON File

```typescript
import { readFile } from 'fs/promises'

const cardBuffer = await readFile('characters/hero.json')
const instance = await ccv3.loadCharacterCardFromBuffer(
  cardBuffer,
  'json',
  { validate: true, preloadAssets: true }
)

console.log(`Loaded: ${instance.card.data.name}`)
```

#### From CHARX File

```typescript
const charxBuffer = await readFile('characters/warrior.charx')
const instance = await ccv3.loadCharacterCardFromBuffer(
  charxBuffer,
  'charx',
  { validate: true, loadLorebook: true }
)

// Access embedded assets
const assets = ccv3.getAvailableAssets(instance)
console.log('Available assets:', assets)

// Get specific asset
const portrait = await ccv3.getAsset(instance, 'embedded://assets/icon/images/main.png')
```

#### From PNG File

```typescript
const pngBuffer = await readFile('characters/mage.png')
const instance = await ccv3.loadCharacterCardFromBuffer(
  pngBuffer,
  'png',
  { validate: true }
)
```

### 3. Render with Templates

```typescript
import { ChatMessage } from './types'

// Prepare chat context
const chatHistory: ChatMessage[] = [
  { role: 'system', content: 'You are in a fantasy adventure.' },
  { role: 'user', content: 'Enter the tavern' }
]

// Render prompt with character
const result = await ccv3.renderPrompt(
  instance,
  'fantasy-adventure',  // Template ID from 4-layer system
  chatHistory,
  {
    includeLorebook: true,
    lorebookBudget: 2000,
    templateVariables: {
      characterMood: 'cautious',
      timeOfDay: 'evening'
    }
  }
)

if (result.success) {
  console.log('Rendered prompt:', result.prompt)
  console.log('Token count:', result.metadata.tokenCount)
  console.log('Lorebook entries used:', result.metadata.lorebookEntriesUsed)
} else {
  console.error('Render failed:', result.errors)
}
```

## File Format Examples

### JSON Format

```json
{
  "spec": "chara_card_v3",
  "spec_version": "3.0",
  "data": {
    "name": "Eldara the Mage",
    "description": "A powerful sorceress from the Northern Towers",
    "personality": "Wise, mysterious, protective of her secrets",
    "scenario": "The user meets Eldara in her tower laboratory",
    "creator_notes": "Use archaic speech patterns",
    "nickname": "Eldara",
    "character_book": {
      "scan_depth": 10,
      "token_budget": 2000,
      "entries": [
        {
          "keys": ["magic", "spells", "arcane"],
          "content": "Eldara specializes in ice magic. She can create barriers of frozen energy.",
          "enabled": true,
          "priority": 1,
          "insertion_order": 1
        }
      ]
    },
    "assets": [
      {
        "type": "icon",
        "uri": "embedded://assets/icon/images/main.png",
        "name": "portrait",
        "ext": "png"
      }
    ]
  }
}
```

### CHARX File Structure

```
hero.charx (ZIP archive)
├── card.json
└── assets/
    ├── icon/
    │   └── images/
    │       └── main.png
    ├── background/
    │   └── images/
    │       └── tower.png
    └── audio/
        └── voice/
            └── greeting.mp3
```

Access assets with URIs:
- `embedded://assets/icon/images/main.png`
- `embedded://assets/background/images/tower.png`
- `embedded://assets/audio/voice/greeting.mp3`

### PNG Format

Character card data stored in PNG tEXt chunk named `ccv3`:
- Base64-encoded JSON
- Assets stored in additional tEXt chunks: `chara-ext-asset_{path}`
- Access via `embedded://{path}` URIs

## CBS (Curly Braced Syntaxes) Usage

The template system supports CCV3 CBS syntax in template strings:

```typescript
// Template with CBS
const template = `
{{char}} looks at you with {{char.mood}} eyes.

{% if char.nickname %}
"You may call me {{char.nickname}}," she says.
{% else %}
"I am {{char.name}}," she declares.
{% endif %}

The tavern is {{random:quiet,busy,empty}} tonight.

{{// This is a hidden comment, not rendered }}
`

// Render with CBS evaluation
const result = await ccv3.renderPrompt(
  instance,
  template,  // Can be string or template ID
  chatHistory
)

// CBS Functions Available:
// {{char}} - Character name or nickname
// {{user}} - User's display name
// {{random:A,B,C}} - Random selection
// {{pick:A,B,C}} - Deterministic random
// {{roll:d6}} - Random number 1-6
// {{comment: text}} - Inline comment
// {{reverse: text}} - Reversed text
```

## Lorebook Integration

### Lorebook Structure

```typescript
interface LorebookEntry {
  keys: string[]              // Trigger keys
  content: string            // Entry content with decorators
  enabled: boolean           // Include in matching
  use_regex: boolean         // Use regex matching
  case_sensitive: boolean   // Case-sensitive matching
  priority: number          // Higher = more important
  insertion_order: number   // Order when inserting
  constants?: boolean       // Always active
}

interface Lorebook {
  scan_depth: number         // How many messages to scan
  token_budget: number       // Max tokens for lorebook
  recursive_scanning: boolean
  entries: LorebookEntry[]
  global_entries?: LorebookEntry[]  // Global lorebook
}
```

### Decorator Usage

```typescript
// Entry with decorators
{
  "keys": ["tavern", "inn", "bar"],
  "content": "The Warm Lantern Inn. Known for its @depth(3) mulled wine and friendly @activate_after(5) barkeep. @position(before) It has been @is_greeting() the heart of the town for decades.",
  "enabled": true,
  "priority": 2,
  "insertion_order": 1
}

// Decorators:
// @depth(N) - Only trigger at specified scan depth
// @activate_after(N) - Activate after N messages
// @position(before|after) - Position in prompt
// @is_greeting() - Only in greeting messages
```

### Matching Context

```typescript
const context = {
  recentMessages: [
    { role: 'user', content: 'Enter the tavern' },
    { role: 'assistant', content: 'You step into a warm tavern' }
  ],
  scanDepth: 10,
  tokenBudget: 2000
}

// Update lorebook with context
const update = await ccv3.updateLorebook(instance, context)
console.log('Matched entries:', update.matchedEntries)
console.log('Total tokens:', update.totalTokens)
console.log('Within budget:', update.withinBudget)
```

## Template Engine Integration

### 4-Layer Template System

CCV3 integrates as the **Instance Config Layer**:

```typescript
import { PromptTemplate } from './templates'

const fantasyAdventure: PromptTemplate = {
  id: 'fantasy-adventure',
  version: '1.0.0',
  layers: {
    base: { /* Universal game rules */ },
    genre: { /* Fantasy mechanics */ },
    world: { /* Specific setting */ },
    instance: { /* CCV3 character card */ }
  },
  responseSchema: z.object({
    description: z.string(),
    choices: z.array(z.string()).min(2).max(4),
    scene: z.string(),
    status: z.enum(['continue', 'end', 'combat'])
  })
}
```

### Template Variables

Pass CCV3 data as template variables:

```typescript
const templateVariables = {
  character: {
    name: instance.card.data.name,
    description: instance.card.data.description,
    personality: instance.card.data.personality,
    scenario: instance.card.data.scenario,
    nickname: instance.card.data.nickname
  },
  lorebook: update.entries,  // Matched lorebook entries
  assets: ccv3.getAvailableAssets(instance)
}

const result = await ccv3.renderPrompt(
  instance,
  'fantasy-adventure',
  chatHistory,
  { templateVariables }
)
```

## API Reference

### Core Methods

#### `loadCharacterCard(source, options?)`
Load character card from various sources.

**Parameters:**
- `source`: File path, Buffer, or CharacterCardV3 object
- `options`: LoadOptions (validate, strict, preloadAssets, loadLorebook, cache, timeout)

**Returns:** Promise<CharacterCardInstance>

#### `renderPrompt(instance, template, chatContext, options?)`
Render prompt with character card.

**Parameters:**
- `instance`: CharacterCardInstance from loadCharacterCard
- `template`: Template string or ID
- `chatContext`: Array of ChatMessage objects
- `options`: RenderOptions (locale, maxTokens, includeLorebook, templateVariables, debug)

**Returns:** Promise<RenderResult>

#### `updateLorebook(instance, context)`
Update lorebook with new context.

**Parameters:**
- `instance`: CharacterCardInstance
- `context`: MatchingContext (recentMessages, scanDepth, tokenBudget)

**Returns:** Promise<LorebookUpdateResult>

#### `getAsset(instance, uri)`
Retrieve asset by URI.

**Parameters:**
- `instance`: CharacterCardInstance
- `uri`: AssetURI string

**Returns:** Promise<Asset | null>

### Error Handling

```typescript
try {
  const instance = await ccv3.loadCharacterCardFromFile('card.json')
  const result = await ccv3.renderPrompt(instance, template, history)
} catch (error) {
  if (error instanceof CharacterCardLoadError) {
    console.error('Failed to load card:', error.code, error.message)
    console.error('Source:', error.source)
  } else if (error instanceof TemplateRenderError) {
    console.error('Template error:', error.code, error.message)
    console.error('Template:', error.template)
  } else if (error instanceof LorebookError) {
    console.error('Lorebook error:', error.code)
    console.error('Entry:', error.entryId)
  }
}
```

## Common Patterns

### Pattern 1: Full Workflow

```typescript
async function processTurn(
  characterPath: string,
  templateId: string,
  userInput: string
): Promise<string> {
  // 1. Load character
  const cardBuffer = await readFile(characterPath)
  const instance = await ccv3.loadCharacterCardFromBuffer(
    cardBuffer,
    'auto',  // Auto-detect format
    { validate: true, loadLorebook: true }
  )

  // 2. Prepare context
  const chatHistory = getChatHistory()  // From session
  chatHistory.push({ role: 'user', content: userInput })

  // 3. Update lorebook
  const lorebookUpdate = await ccv3.updateLorebook(instance, {
    recentMessages: chatHistory.slice(-10),
    scanDepth: 10,
    tokenBudget: 2000
  })

  // 4. Render
  const result = await ccv3.renderPrompt(
    instance,
    templateId,
    chatHistory,
    {
      includeLorebook: true,
      lorebookBudget: lorebookUpdate.token_budget,
      templateVariables: {
        lorebookEntries: lorebookUpdate.entries
      }
    }
  )

  if (!result.success) {
    throw new Error(`Render failed: ${result.errors?.map(e => e.message).join(', ')}`)
  }

  return result.prompt!
}
```

### Pattern 2: Multiple Characters

```typescript
async function loadCharacterParty(characters: string[]): Promise<CharacterCardInstance[]> {
  const instances: CharacterCardInstance[] = []

  for (const charPath of characters) {
    const buffer = await readFile(charPath)
    const instance = await ccv3.loadCharacterCardFromBuffer(
      buffer,
      'auto',
      { validate: true, loadLorebook: true }
    )
    instances.push(instance)
  }

  return instances
}

// Use in scene
const party = await loadCharacterParty(['warrior.json', 'mage.json', 'rogue.json'])
const combinedLorebook = party.map(p => p.lorebook.entries).flat()
```

### Pattern 3: Asset Preloading

```typescript
async function preloadCharacterAssets(instance: CharacterCardInstance): Promise<void> {
  const assets = ccv3.getAvailableAssets(instance)

  // Preload all assets in background
  ccv3.preloadAssets(assets).catch(error => {
    console.error('Asset preload failed:', error)
  })

  // Or load specific assets
  for (const uri of assets) {
    if (uri.includes('portrait') || uri.includes('icon')) {
      await ccv3.getAsset(instance, uri)
    }
  }
}
```

## Best Practices

### 1. Validation

```typescript
// Always validate on load for production
const instance = await ccv3.loadCharacterCard(source, {
  validate: true,
  strict: true
})

// Get validation metadata
const metadata = ccv3.getMetadata(instance)
console.log('Validated:', metadata.validationTime, 'ms')
```

### 2. Performance

```typescript
// Cache compiled templates
ccv3.updateConfig({
  template: {
    cacheCompiledTemplates: true
  }
})

// Limit concurrent operations
ccv3.updateConfig({
  performance: {
    maxConcurrentLoads: 5,
    maxConcurrentRenders: 3
  }
})

// Monitor stats
const stats = ccv3.getStats()
console.log('Cache hit rate:', stats.cacheHitRate)
console.log('Average render time:', stats.averageRenderTime)
```

### 3. Memory Management

```typescript
// Clear cache when needed
ccv3.clearCache()

// Remove specific character
ccv3.unloadCharacterCard(instance.id)

// Check memory usage
const stats = ccv3.getStats()
console.log('Memory usage:', stats.memoryUsage)
```

### 4. Error Recovery

```typescript
async function robustLoadCard(source: string): Promise<CharacterCardInstance | null> {
  try {
    return await ccv3.loadCharacterCard(source, { validate: true })
  } catch (error) {
    if (error instanceof CharacterCardLoadError) {
      // Try with relaxed validation
      if (error.code === 'VALIDATION_FAILED') {
        console.warn('Validation failed, trying with relaxed mode')
        return await ccv3.loadCharacterCard(source, { validate: false })
      }

      // Try different format
      if (error.code === 'UNSUPPORTED_FORMAT') {
        console.warn('Format not supported, skipping')
        return null
      }
    }

    throw error
  }
}
```

## Troubleshooting

### Common Issues

**1. Validation Fails**
```typescript
// Error: VALIDATION_FAILED
// Solution: Check CCV3 schema compliance
// - spec must be 'chara_card_v3'
// - spec_version must be '3.0'
// - All required fields present
```

**2. Template Rendering Timeout**
```typescript
// Error: TIMEOUT
// Solution: Increase timeout or reduce context
const result = await ccv3.renderPrompt(
  instance,
  template,
  context,
  { timeout: 10000 }  // 10 seconds
)
```

**3. Lorebook Token Budget Exceeded**
```typescript
// Error: LOREBOOK_ERROR with code 'TOKEN_BUDGET_EXCEEDED'
// Solution: Reduce scanDepth or tokenBudget
const update = await ccv3.updateLorebook(instance, {
  ...context,
  tokenBudget: 1000  // Reduced from 2000
})
```

**4. Asset Not Found**
```typescript
// Error: ASSET_NOT_FOUND
// Solution: Check URI format
// Valid: embedded://path, ccdefault:, http://, https://, data:
// Invalid: file://, ftp://
```

### Debug Mode

```typescript
// Enable debug output
ccv3.updateConfig({
  template: {
    enableDebugOutput: true
  },
  logging: {
    level: 'debug',
    logSlowOperations: true,
    slowThreshold: 100  // Log operations >100ms
  }
})

// Check recent errors
const stats = ccv3.getStats()
console.log('Error count:', stats.errorCount)
```

## Integration Examples

### With Game Engine

```typescript
import { GameEngine } from './game-engine'
import { CCV3System } from './ccv3'

class GameEngineWithCCV3 {
  private ccv3: CCV3System
  private characters: Map<string, CharacterCardInstance> = new Map()

  async createSession(
    templateId: string,
    characterCardPath: string
  ): Promise<string> {
    // Load character
    const buffer = await readFile(characterCardPath)
    const instance = await this.ccv3.loadCharacterCardFromBuffer(
      buffer,
      'auto',
      { validate: true, loadLorebook: true }
    )

    this.characters.set(sessionId, instance)

    // Create session
    return await this.gameEngine.createSession(templateId, {
      character: instance.card.data,
      lorebook: instance.lorebook.entries
    })
  }

  async processTurn(
    sessionId: string,
    userInput: string
  ): Promise<GameResponse> {
    const instance = this.characters.get(sessionId)
    if (!instance) throw new Error('Character not found')

    // Update lorebook
    const history = await this.gameEngine.getHistory(sessionId)
    const update = await this.ccv3.updateLorebook(instance, {
      recentMessages: history.slice(-10),
      scanDepth: 10,
      tokenBudget: 2000
    })

    // Render with CCV3 context
    const result = await this.ccv3.renderPrompt(
      instance,
      await this.gameEngine.getTemplateId(sessionId),
      history,
      {
        includeLorebook: true,
        lorebookBudget: update.token_budget
      }
    )

    // Process with game engine
    return await this.gameEngine.processTurn(
      sessionId,
      userInput,
      { ccv3Prompt: result.prompt }
    )
  }
}
```

## Advanced Topics

### Custom CBS Extensions

```typescript
// Add custom CBS function
const cbsExtension = {
  tags: ['myfunction'],

  parse: function(parser, nodes, lexer) {
    // Parse CBS syntax
    const tok = parser.nextToken()
    const args = parser.parseSignature(null, true)
    parser.advanceAfterBlockEnd(tok.value)
    return new nodes.CallExtension(this, 'run', args)
  },

  run: function(context, ...args) {
    // Custom function implementation
    return 'Custom CBS output'
  }
}

// Register with nunjucks
env.addExtension('MyCBS', cbsExtension)
```

### Custom Validators

```typescript
// Custom AJV validator
const customValidator = {
  async: true,
  _opts: { allErrors: true, verbose: true },
  validate: async function(data: unknown) {
    // Custom validation logic
    const errors = []

    if (!isValid(data)) {
      errors.push({ field: 'name', message: 'Invalid character' })
    }

    return { valid: errors.length === 0, errors }
  }
}

ccv3.setCustomValidator(customValidator)
```

## Next Steps

After completing this quickstart:

1. **Review Contracts**: Study the API contracts in `contracts/` directory
2. **Examine Data Model**: See full TypeScript interfaces in `data-model.md`
3. **Create Tasks**: Run `/speckit.tasks` to generate implementation tasks
4. **Begin Implementation**: Start with the highest priority tasks

## Resources

- **CCV3 Specification**: `/doc/CHARACTER_CARD_V3_SPEC.md`
- **API Contracts**: `contracts/` directory
- **Data Model**: `data-model.md`
- **Research**: `research.md`
- **Implementation Plan**: `plan.md`

## Support

For questions or issues:
1. Check contract files for API details
2. Review data model for type definitions
3. Consult research document for technical background
4. Create implementation tasks with `/speckit.tasks`

---

**Status**: Phase 1 Complete ✓
**Next Phase**: Phase 2 - Implementation Tasks (`/speckit.tasks`)
