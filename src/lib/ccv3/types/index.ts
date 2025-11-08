/**
 * CCV3 Type System - Re-exports
 *
 * Central export point for all CCV3 type definitions.
 * This file provides a clean public API surface for types.
 */

// Core CCV3 types
export type {
  CharacterCardV3,
  CharacterAsset,
  AssetType,
  Lorebook,
  LorebookEntry,
  LorebookPosition
} from './character-card'

// Parser and parsing results
export type {
  ParserInput,
  ParseResult,
  ParseMetadata,
  ParseError,
  ParseWarning,
  CHARXFile,
  CHARXFileMetadata,
  CHARXFileInfo,
  FileFormat
} from './character-card'

// CBS (Curly Braced Syntaxes) types
export type {
  CBSContext,
  CBSRenderResult,
  CBSExtension,
  CBSFunctionHandler,
  CBSFunctionName,
  CBSExtensionConfig,
  NicknamePlaceholder,
  NicknameResolution,
  CommentSyntax,
  ExtractedComment,
  RandomSelectionResult,
  DiceRollResult,
  CBSFunctionCall,
  ProcessingOptions,
  CBSError,
  CBSErrorCode
} from './cbs'

// Template render context types
export type {
  TemplateEngine,
  TemplateRenderContext,
  ChatContext,
  GlobalLorebookContext,
  RenderResult,
  RenderError,
  RenderWarning,
  RenderMetadata,
  RenderOptions,
  CompressedChatHistory,
  ChatHistoryWithCompression,
  TemplateUserData,
  TemplateCharacterData,
  TemplateVariableAccessor,
  CBSContextConverter
} from './context'

// Lorebook matching types
export type {
  MatchingContext,
  MatchingResult,
  MatchingStrategy
} from './character-card'

// Validation types
export type {
  ValidationResult,
  ValidationError,
  ValidateFunction,
  FormatValidator,
  KeywordDefinition,
  AJVValidator
} from './character-card'

// Asset management types
export type {
  AssetManager,
  AssetURI
} from './character-card'

// Parser interfaces
export type {
  Parser,
  JSONParser,
  CHARXParser,
  PNGParser,
  PNGChunk,
  PNGTextChunk,
  ParserFactory,
  UniversalParser
} from './character-card'

// Integration types
export type {
  CharacterCardInstance
} from './character-card'

// Type guards
export {
  isCharacterCardV3,
  isLorebook,
  isLorebookEntry
} from './character-card'
