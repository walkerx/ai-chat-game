/**
 * Processing Module Index
 * 
 * Exports all processing components for CCV3 character card processing.
 * This module provides CBS preprocessing/postprocessing, decorator handling,
 * and lorebook indexing capabilities.
 */

// CBS (Curly Braced Syntax) Processing
export {
  CBSPostprocessor,
  CBSPostprocessorError,
  CBSPostprocessorErrorCode,
  cbsPostprocessor,
  type CBSExecutionResult,
  type ExecutionStats,
  type ExecutionMetadata
} from './cbs-executor';

export {
  CBSPreprocessor,
  cbsPreprocessor,
  type CBSContext,
  type ProcessedCharacter,
  type CBSConversion,
  type CBSConversionResult,
  type NicknameContext,
  type RenderContext
} from './cbs-preprocessor';

// Decorator Processing
export {
  DecoratorParser,
  type ParsedDecorator
} from './decorator-parser';

export {
  DecoratorEvaluator,
  type EvaluationResult
} from './decorator-evaluator';

export {
  DecoratorPreprocessor,
  type DecoratedLorebookEntry,
  type LorebookDecorator,
  type MatchingContext
} from './decorator-preprocessor';

// Lorebook Indexing
export {
  LorebookIndexer,
  type LorebookIndex,
  type IndexOptions
} from './lorebook-indexer';