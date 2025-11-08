# Research Findings: CCV3 Native Architecture

**Feature**: CCV3 Native Architecture Redesign
**Date**: 2025-11-08
**Phase**: 0 - Research

## Research Tasks

### 1. @huggingface/jinja Template Engine Evaluation

**Question**: Is @huggingface/jinja suitable for Next.js/TypeScript CCV3 template system?

**Findings**:

**Decision**: Use @huggingface/jinja for CCV3 template engine

**Rationale**:
- @huggingface/jinja is a JavaScript implementation of Jinja2 template engine
- Works in browser and Node.js environments (Next.js compatible)
- TypeScript support with proper type definitions
- Lightweight and fast template rendering
- Proven track record in ML/NLP applications
- Allows flexible template composition for character prompts

**Integration Approach**:
```typescript
import { Environment, Template } from '@huggingface/jinja';

class CCV3TemplateEngine {
  private env: Environment;

  constructor() {
    this.env = new Environment();
  }

  composePrompt(context: CCV3Context): string {
    const template = this.env.fromString(CCV3_PROMPT_TEMPLATE);
    return template.render(context);
  }
}
```

**Template Structure**:
```
CCV3 Prompt Template:
{{ character_system_prompt }}

{% if character_personality %}
Personality: {{ character_personality }}
{% endif %}

{% if character_scenario %}
Scenario: {{ character_scenario }}
{% endif %}

{% if lorebook_entries %}
📚 Relevant Knowledge:
{% for entry in lorebook_entries %}
{{ entry.content }}
{% endfor %}
{% endif %}

{% if compressed_history %}
Previous conversation summary:
{{ compressed_history }}
{% endif %}
```

**Alternatives Considered**:
- Nunjucks (already in codebase): More mature, but @huggingface/jinja is lighter weight and specifically designed for ML/AI use cases
- Custom template builder: More control but reinventing the wheel
- String concatenation: Simple but no template features (loops, conditionals, escaping)

---

### 2. Lorebook Matching Algorithm Best Practices

**Question**: What is the best approach for intelligent lorebook matching with 85%+ accuracy and <100ms performance?

**Findings**:

**Decision**: Use hybrid keyword + semantic similarity matching with indexing

**Rationale**:
- Keyword matching: Fast, predictable, low resource usage
- Semantic similarity: Better accuracy for context-aware matching
- Combined approach: Best of both worlds - speed + accuracy

**Algorithm Design**:

```
1. Preprocessing Phase:
   - Build inverted index from lorebook entries
   - Cache compiled regex patterns
   - Pre-calculate entry embeddings (if using semantic)

2. Matching Phase (per user message):
   a) Keyword-based matching (80% of cases):
      - Inverted index lookup: O(log n) with term frequency
      - Relevance scoring: TF-IDF + word boundary bonus
      - Filter by min relevance score (0.7)

   b) Semantic matching (20% of cases or fallback):
      - Vector similarity search
      - Cosine similarity with embeddings
      - Hybrid score: 0.7 * keyword_score + 0.3 * semantic_score

3. Selection Phase:
   - Sort by hybrid score
   - Select top 3 entries
   - Check token budget (2000 tokens)
   - Apply diversity penalty for similar entries

4. Injection Phase:
   - Format entries with context
   - Add to template variables
   - Track activation statistics
```

**Performance Optimizations**:
- In-memory index with LRU caching
- Async processing for large lorebooks
- Batch processing for multiple concurrent sessions
- Pre-compile regex patterns at lorebook load time

**Accuracy Metrics**:
- Target: 85%+ precision, 90%+ recall
- Test with varied keyword specificity
- Validate against manual ground truth
- Track false positives/negatives for tuning

---

### 3. CCV3 Native Template System Architecture

**Question**: How should native CCV3 templates be structured to avoid conversion to game templates?

**Findings**:

**Decision**: Create CCV3-specific template abstraction separate from game engine

**Rationale**:
- CCV3 is chat-focused, not game-focused
- Conversational responses need different prompt structure
- Lorebook integration is unique to character chat
- Simpler than 4-layer game system

**Template Abstraction**:

```typescript
interface CCV3Template {
  // Character identity (direct from CCV3 card)
  systemPrompt: string;
  personality?: string;
  scenario?: string;
  firstMessage?: string;

  // Lorebook configuration
  lorebook?: {
    name: string;
    scanDepth: number;
    tokenBudget: number;
    entries: LorebookEntry[];
  };

  // AI parameters (CCV3-specific)
  ai: {
    model: string;
    temperature: number;
    maxTokens: number;
  };

  // Response format
  response: {
    type: 'conversational'; // NOT 'game-choices'
    schema: z.object({
      message: z.string()
    });
  };
}
```

**Template Engine Interface**:

```typescript
class CCV3TemplateEngine {
  // Compose prompt from CCV3 elements
  composePrompt(
    template: CCV3Template,
    history: ChatMessage[],
    activeLorebook: LorebookEntry[]
  ): string

  // Validate AI response (simple text)
  validateResponse(response: string): CCV3ChatResponse

  // Extract lorebook matches
  searchLorebook(query: string, entries: LorebookEntry[]): LorebookMatch[]
}
```

**Comparison with Game Templates**:

| Aspect | Game Templates | CCV3 Native Templates |
|--------|----------------|----------------------|
| Response Format | choices + scene + status | conversational text |
| Prompt Structure | 4-layer composition | 3-layer (identity + lorebook + context) |
| Validation | complex game schema | simple text schema |
| Use Case | choice-based games | character chat |
| Complexity | high (game mechanics) | low (conversation) |

---

## Consolidation Summary

### Key Architectural Decisions

1. **Template Engine**: Use @huggingface/jinja for flexible, type-safe template rendering
2. **Lorebook Matching**: Hybrid keyword + semantic similarity with inverted indexing
3. **Template System**: Native CCV3 abstraction, no conversion to game templates
4. **Module Separation**: CCV3 system independent from game engine

### Implementation Priorities

1. **Phase 1A**: CCV3 template engine + character service
2. **Phase 1B**: Lorebook engine with keyword matching
3. **Phase 1C**: Session persistence (in-memory MVP)
4. **Phase 2A**: API routes + UI integration
5. **Phase 2B**: Performance optimization + testing

### Risk Mitigation

- **Template Engine Risk**: @huggingface/jinja well-maintained, fallback to Nunjucks if issues
- **Performance Risk**: Indexed matching + caching for sub-100ms target
- **Accuracy Risk**: Hybrid algorithm with continuous tuning based on user feedback
- **Complexity Risk**: Start simple, iterate based on actual usage patterns

---

**Status**: Phase 0 Complete - Ready for Phase 1 Design & Contracts
**Next Steps**: Proceed to data model design, API contracts, and implementation planning
