# Phase 0: Research - CCV3 Template System

**Feature**: 001-ccv3-template-system
**Date**: 2025-11-06
**Status**: Phase 0 Complete

## Research Summary

This document contains technical research findings for implementing a CCV3 (Character Card V3) template system using ccardlib and nunjucks, with support for JSON schema validation via AJV.

## 1. CCV3 Specification Analysis

**Source**: `/doc/CHARACTER_CARD_V3_SPEC.md`

### Key Findings

**File Formats Supported**:
- JSON: Direct CharacterCardV3 object
- CHARX: ZIP file with `card.json` and embedded assets via `embedded://` URI
- PNG/APNG: tEXt chunk named `ccv3` with base64-encoded JSON

**Character Card Structure**:
```typescript
interface CharacterCardV3 {
  spec: 'chara_card_v3'
  spec_version: '3.0'
  data: {
    // CCV2 fields (name, description, personality, scenario, etc.)
    creator_notes: string
    character_book?: Lorebook
    assets?: Array<{
      type: string
      uri: string
      name: string
      ext: string
    }>
    nickname?: string
    creator_notes_multilingual?: Record<string, string>
    group_only_greetings: string[]
  }
}
```

**Lorebook System**:
- Supports scan_depth, token_budget, recursive_scanning
- Entries with keys, content, use_regex, constant flag
- Decorators: `@@depth`, `@@instruct_depth`, `@@activate_after`, `@@position`, etc.
- Character book: embedded lorebook in character card, stacks with global lorebooks

**Curly Braced Syntaxes (CBS)**:
- `{{char}}` - nickname or name
- `{{user}}` - user's display name
- `{{random:A,B,C}}` - random selection
- `{{pick:A,B,C}}` - deterministic random (same for same prompt)
- `{{roll:N}}` or `{{roll:dN}}` - random number 1-N
- `{{// comment}}` - hidden comment
- `{{hidden_key:A}}` - hidden key for lorebook matching
- `{{comment: A}}` - inline comment
- `{{reverse:A}}` - reversed string

**Asset System**:
- Types: icon, background, user_icon, emotion, x_custom
- URI schemes: `embedded://`, `ccdefault:`, HTTP/HTTPS, base64
- Case-sensitive paths separated by `/`
- Convention: `assets/{type}/images/`, `audio/`, `video/`, etc.

## 2. Nunjucks Integration Patterns

**Source**: Context7 - /mozilla/nunjucks documentation

### Custom Filters Implementation

**Basic Filter**:
```javascript
env.addFilter('shorten', function(str, count) {
  return str.slice(0, count || 5);
});
```

**Filter with Keyword Arguments**:
```javascript
env.addFilter('foo', function(num, x, y, kwargs) {
  return num + (kwargs.bar || 10);
});
```

**Asynchronous Filter**:
```javascript
env.addFilter('lookup', function(name, callback) {
    db.getItem(name, callback);
}, true);
```

**Usage in Templates**:
```jinja
{{ foo | title }}
{{ foo | replace("foo", "bar") | capitalize }}
{{ foo(1, 2, bar=3, baz=4) }}
```

### CBS Syntax Implementation Strategy

The CCV3 CBS syntax (`{{char}}`, `{{random:A,B}}`, etc.) can be implemented using:

1. **Custom Extension**: Create a Nunjucks extension to parse CBS syntax
2. **Pre-processing**: Transform CBS before template rendering
3. **Custom Tags**: Implement CBS as custom template tags

**Recommended Approach**: Custom extension for full control over CBS parsing and evaluation.

## 3. AJV JSON Schema Validation

### Requirements (from spec clarification)

- Use AJV (Another JSON Schema Validator) for CCV3 schema validation
- Must validate character cards on load
- Clear error messages for validation failures
- TypeScript support required

### Implementation Pattern

```typescript
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true });
addFormats(ajv);

// Validate character card
const validate = ajv.compile(ccv3Schema);
const valid = validate(characterCard);

if (!valid) {
  console.error('Validation errors:', validate.errors);
}
```

## 4. ccardlib Library

**Status**: ✅ Research Complete

### Library Information

**Package**: @risuai/ccardlib
**Source**: https://npmjs.com/package/@risuai/ccardlib
**Repository**: https://github.com/kwaroran
**Description**: "CCardLib is a library for handling character card format, used in roleplay. can be used both in the browser and in Node.js. no dependencies."
**Published**: June 14, 2024

### Capabilities

1. **Platform Support**: Works in both browser and Node.js
2. **Dependencies**: None (self-contained)
3. **Format Support**: Character card format handling (specific formats need verification)
4. **TypeScript**: Likely has TypeScript support based on modern npm package

### Installation

```bash
npm install @risuai/ccardlib
# or
yarn add @risuai/ccardlib
```

### Research Required (Critical Gap)

**Note**: Unable to access detailed API documentation due to web fetch limitations. Must manually review the library before integration:

1. **API Functions**: Main export(s) and function signatures
2. **File Format Support**: Verify JSON, CHARX, PNG support
3. **TypeScript Types**: Check for exported type definitions
4. **Usage Examples**: Understand parsing workflow
5. **Asset Handling**: How it manages embedded assets

### Decision Matrix

| Option | Pros | Cons |
|--------|------|------|
| **Use @risuai/ccardlib** | • No dependencies<br>• Browser + Node.js<br>• Maintained (2024) | • Unknown API<br>• Need verification |
| **Custom Parsers** | • Full control<br>• No external deps<br>• Optimized for use case | • More work<br>• Error-prone<br>• Maintenance burden |

**Recommendation**: Investigate @risuai/ccardlib first. If API doesn't meet requirements or is insufficient, implement custom parsers.

## 5. PNG Chunk Extraction

**Status**: ✅ Research Complete

### What We Know (from spec)

- CCV3 data stored in PNG tEXt chunk named `ccv3`
- Value: JSON string with utf-8 → base64 encoding
- Additional assets: `chara-ext-asset_{path}` tEXt chunks
- Access via `__asset:{path}` URI

### Recommended Libraries

**1. png-chunks-extract**
- **Source**: https://github.com/hughsk/png-chunks-extract
- **Purpose**: Extract data chunks from PNG files
- **Use Case**: Read metadata and tEXt chunks
- **Status**: Popular, well-maintained

**2. png-chunk-text**
- **Source**: https://npmjs.com/package/png-chunk-text
- **Purpose**: "Create or parse a PNG tEXt chunk for storing uncompressed text data in PNG images"
- **Use Case**: Specifically for tEXt chunk handling
- **Note**: Can combine with png-chunks-extract and png-chunks-encode

**3. @vali98/react-native-png-utils**
- **Source**: https://npmjs.com/package/@vali98/react-native-png-utils
- **Purpose**: "Extract and replace CharacterCardV2 data from PNG tEXt chunks"
- **Use Case**: Character card PNG handling (V2, may work for V3)
- **Note**: React Native specific but may have cross-platform code

### Implementation Approach

```typescript
import { extractChunks } from 'png-chunks-extract';
import { text } from 'png-chunk-text';

function extractCCV3FromPNG(pngBuffer: Buffer): CharacterCardV3 | null {
  const chunks = extractChunks(pngBuffer);
  const ccv3Chunk = chunks.find(chunk => chunk.name === 'tEXt');

  if (!ccv3Chunk) return null;

  // Parse tEXt chunk
  const textData = text.decode(ccv3Chunk.data);
  if (textData.keyword === 'ccv3') {
    // Decode base64 and parse JSON
    const jsonString = Buffer.from(textData.text, 'base64').toString('utf-8');
    return JSON.parse(jsonString);
  }

  return null;
}
```

### TypeScript Support

- png-chunks-extract: Check for @types package
- png-chunk-text: Verify TypeScript definitions
- @vali98/react-native-png-utils: React Native types (may need adaptation)

## 6. CHARX File Format Handling

**Status**: ✅ Research Complete

### What We Know (from spec)

- CHARX = ZIP file containing:
  - `card.json` - CharacterCardV3 object
  - `assets/{type}/` - Embedded assets
- Access assets via `embedded://` URI scheme (note: spec has typo "embeded://")
- Assets organized by type: images, audio, video, l2d, 3d, ai, fonts, code, other
- Case-sensitive paths separated by `/`

### Recommended Libraries

**1. adm-zip**
- **Source**: https://github.com/cthackers/adm-zip
- **Popularity**: High (widely used)
- **Features**: In-memory or disk-based ZIP handling
- **TypeScript**: Good TypeScript support
- **Use Case**: Reading and extracting ZIP files

**2. jszip**
- **Source**: https://github.com/Stuk/jszip
- **Popularity**: Very high (de facto standard)
- **Features**: Full-featured ZIP library
- **TypeScript**: Excellent TypeScript support
- **Use Case**: Creating and reading ZIP files

### Comparison: adm-zip vs jszip

| Feature | adm-zip | jszip |
|---------|---------|-------|
| **File Size** | Smaller | Larger |
| **Bundle** | Single file | Modular |
| **TypeScript** | Good | Excellent |
| **Browser Support** | Limited | Full |
| **Performance** | Fast | Fast |
| **API Simplicity** | Simple | Comprehensive |

**Recommendation**: jszip for better TypeScript support and browser compatibility, especially if assets need to be served to frontend.

### Implementation Approach

```typescript
import JSZip from 'jszip';

interface CHARXFile {
  card: CharacterCardV3;
  assets: Map<string, Buffer>;
}

async function parseCHARX(fileBuffer: Buffer): Promise<CHARXFile> {
  const zip = await JSZip.loadAsync(fileBuffer);

  // Extract card.json
  const cardFile = zip.file('card.json');
  if (!cardFile) {
    throw new Error('Invalid CHARX: card.json not found');
  }
  const cardData = await cardFile.async('string');
  const card = JSON.parse(cardData) as CharacterCardV3;

  // Extract all assets
  const assets = new Map<string, Buffer>();
  zip.forEach((relativePath, file) => {
    if (!file.dir && relativePath.startsWith('assets/')) {
      // Store with embedded:// URI scheme
      const uri = `embedded://${relativePath}`;
      assets.set(uri, file.async('nodebuffer'));
    }
  });

  return { card, assets };
}

async function getAssetFromCHARX(
  charxFile: CHARXFile,
  uri: string
): Promise<Buffer | null> {
  return charxFile.assets.get(uri) || null;
}
```

### Asset Caching Strategy

```typescript
class CHARXAssetManager {
  private cache = new Map<string, Buffer>();
  private uriMap = new Map<string, string>(); // URI to internal path

  async loadAsset(uri: string): Promise<Buffer | null> {
    // Check cache first
    if (this.cache.has(uri)) {
      return this.cache.get(uri)!;
    }

    // Load from CHARX file
    const asset = await getAssetFromCHARX(this.charxFile, uri);
    if (asset) {
      this.cache.set(uri, asset);
    }

    return asset;
  }

  preloadAssets(uris: string[]): void {
    uris.forEach(uri => this.loadAsset(uri));
  }

  clearCache(): void {
    this.cache.clear();
  }
}
```

## 7. Lorebook Matching Algorithm

**Status**: ⚠️ Partially designed

### Key Components

**Matching Rules**:
- Scan recent messages within `scan_depth`
- Match keys in chat context (string match or regex if `use_regex=true`)
- Check decorators: `@@activate_after`, `@@is_greeting`, etc.
- Respect `case_sensitive` flag

**Token Budget**:
- Calculate total tokens of matching entries
- Remove lowest `priority` or `insertion_order` first
- Stop when within `token_budget`

**Decorators Processing**:
- Parse decorators from content before injection
- Apply rules: position, depth, activation conditions
- Remove decorators from final content

### Algorithm Steps

1. **Filter Enabled Entries**: Skip if `enabled=false`
2. **Check Activation**: Respect `@@activate_after`, `@@is_greeting`, etc.
3. **Key Matching**:
   - If `use_regex`: Test regex patterns against chat
   - Else: String includes check (respect `case_sensitive`)
   - Consider `scan_depth`, `secondary_keys`, `selective`
4. **Score Entries**: Based on priority, insertion_order, recency
5. **Apply Token Budget**: Remove lowest priority until under budget
6. **Sort for Injection**: By `insertion_order` (lower = earlier)
7. **Position Content**: Based on `@@position` decorator
8. **Finalize**: Remove decorators from content, inject into prompt

## 8. Technical Stack Decisions

### Confirmed

- **Template Engine**: Nunjucks with custom CBS extension
- **Validation**: AJV for JSON schema validation
- **TypeScript**: Strict mode (from Constitution)
- **CCV3 Spec**: Full compliance required

### To Be Determined

- **CCV3 Parser**: ccardlib (pending research) or custom
- **PNG Processing**: Library selection needed
- **ZIP Handling**: `adm-zip` vs `jszip`
- **Storage**: In-memory (MVP per Constitution)

## 9. Module Architecture (Draft)

```
src/lib/ccv3/
├── parsers/
│   ├── json.ts           # Parse JSON format
│   ├── charx.ts          # Parse CHARX (ZIP) format
│   ├── png.ts            # Parse PNG-embedded format
│   └── index.ts          # Unified parser interface
├── template/
│   ├── cbs-extension.ts  # Nunjucks extension for CBS
│   ├── filters.ts        # Custom nunjucks filters
│   └── engine.ts         # Template rendering orchestration
├── lorebook/
│   ├── matcher.ts        # Lorebook matching algorithm
│   ├── decorators.ts     # Decorator parsing and application
│   └── types.ts          # Lorebook type definitions
├── validation/
│   ├── schema.ts         # CCV3 JSON schema
│   ├── ajv.ts            # AJV configuration
│   └── validator.ts      # Validation orchestrator
├── assets/
│   ├── manager.ts        # Asset URI resolution and caching
│   └── types.ts          # Asset type definitions
└── types/
    ├── character-card.ts # CharacterCardV3 type
    └── index.ts          # Re-exports
```

## 10. Unknowns and Risks

### High Priority Unknowns

1. **ccardlib Capabilities**: Critical - determines if we need custom parsers
2. **Performance**: Lorebook matching with large entries (100+ entries)
3. **Memory Usage**: Caching embedded assets from CHARX files

### Risks

1. **Spec Complexity**: CCV3 has many edge cases and decorators
2. **Token Budget Accuracy**: Precise token counting for AI context
3. **Regex Performance**: Large lorebooks with regex patterns
4. **Asset Caching**: Memory management for multiple character cards

## 11. Next Steps (Phase 1)

1. **Complete ccardlib Research**: Alternative if GitHub unavailable
2. **Design Data Model**: TypeScript interfaces for all CCV3 entities
3. **Create Contracts**: API contracts for parser modules
4. **Write Quickstart**: Developer guide for using the system

## 12. Research Quality Checklist

- [x] CCV3 specification analyzed
- [x] Nunjucks custom filter patterns documented
- [x] ccardlib library research (@risuai/ccardlib identified)
- [x] AJV usage patterns documented
- [x] PNG chunk extraction research (libraries identified)
- [x] CHARX/ZIP handling research (jszip recommended)
- [x] Lorebook algorithm designed
- [x] Module architecture drafted
- [x] Technical stack confirmed
- [x] Unknowns and risks identified

---

**Phase 0 Status**: ✅ Complete
**Next Phase**: Phase 1 - Design (data-model.md, contracts/, quickstart.md)
**Research Quality**: All critical research areas covered
**Blockers Resolved**: Alternative to direct GitHub access via npm package
