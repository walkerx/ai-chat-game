# API Contracts Overview

**Feature**: 001-ccv3-template-system
**Date**: 2025-11-06
**Status**: Phase 1 - Design

## Contract Architecture

This directory contains API contracts for all modules in the CCV3 template system. Each contract defines the public interface, inputs, outputs, and error conditions for a module.

## Contract Files

### Core Contracts

- **`000-overview.md`** - This file (overview and architecture)
- **`010-parser-contract.md`** - Character card parser interfaces
- **`020-validator-contract.md`** - AJV validation contracts
- **`030-template-engine-contract.md`** - Template rendering contracts
- **`040-lorebook-contract.md`** - Lorebook matching contracts
- **`050-asset-manager-contract.md`** - Asset management contracts
- **`060-ccv3-system-contract.md`** - Main public API contract

## Design Principles

### 1. Interface Segregation

Each contract defines a minimal, focused interface with single responsibility:
- **Parsers**: Only parse and validate format-specific data
- **Validators**: Only validate against schemas
- **Template Engine**: Only render templates
- **Lorebook Engine**: Only match entries

### 2. Error Handling

All contracts define error conditions:
```typescript
interface ContractResult<T> {
  success: boolean
  data?: T
  errors?: ContractError[]
}

interface ContractError {
  code: string
  message: string
  field?: string
  value?: unknown
}
```

### 3. Type Safety

All contracts use TypeScript with strict mode:
- No `any` types in public interfaces
- Generic type parameters for flexibility
- Type guards for runtime validation

### 4. Async/Await

All I/O operations are async:
- File system operations
- Network requests
- Template rendering
- Validation

### 5. Modularity

Contracts are independent:
- Can implement any contract without others
- Dependency injection for cross-module communication
- Clear boundaries between modules

## Contract Testing

Each contract should have:
- **Contract tests** in `tests/contract/`
- Mock implementations
- Validation of inputs/outputs
- Error condition testing

## Implementation Guidelines

When implementing a contract:

1. **Follow the interface exactly** - No additional optional parameters
2. **Implement all methods** - No partial implementations
3. **Handle all error cases** - Return proper error objects
4. **Type safety** - Use generic types, no `any`
5. **Documentation** - Document complex logic

## Dependencies Between Contracts

```
CCV3System
    ↓ (uses)
Parser (json|charx|png)
    ↓ (validates with)
Validator (AJV)
    ↓ (renders with)
TemplateEngine
    ↓ (manages)
AssetManager
    ↓ (matches)
LorebookEngine
```

## Versioning

Contracts are versioned:
- Major version bump: Breaking changes
- Minor version bump: New features, backward compatible
- Patch version bug: fixes, backward compatible

Current version: **1.0.0**

## Contract Evolution

As the system evolves:

1. **Add new contracts** for new features
2. **Extend existing contracts** with optional methods
3. **Never break existing contracts** - create new ones
4. **Deprecate old contracts** with migration guides

## Next Steps

After reviewing contracts:
1. Validate with team/stakeholders
2. Create implementation tasks
3. Begin coding (Phase 2)
