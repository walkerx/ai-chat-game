/**
 * Context Module Entry Point
 *
 * Provides dynamic prompt management and rendering capabilities.
 * This module handles the separation between conversation (session management)
 * and context (dynamic rendering) concerns.
 */

// Export types and interfaces
export * from './types';

// Export main implementations
export { ContextManager } from './context-manager';
export { DynamicRenderer } from './dynamic-renderer';
export { LorebookActivator, defaultMatchingConfig } from './lorebook-activator';

// Export renderer components
export * from './renderers';

// Export factory functions for easy instantiation
export function createContextManager(config?: Partial<import('./types').OptimizationConfig>): ContextManager {
  return new ContextManager(config);
}

export function createDynamicRenderer(
  config: import('./types').OptimizationConfig,
  variableResolver?: import('./dynamic-renderer').IVariableResolver
): DynamicRenderer {
  return new DynamicRenderer(config, variableResolver);
}

export function createLorebookActivator(config?: Partial<import('./lorebook-activator').MatchingConfig>): LorebookActivator {
  return new LorebookActivator(config);
}

// Re-export commonly used types for convenience
export type {
  IDynamicContext,
  IContextManager,
  CreateContextRequest,
  ContextUpdates,
  RenderedPrompt,
  TokenUsage,
  OptimizationConfig
} from './types';

export type {
  ITemplate,
  IVariableResolver
} from './dynamic-renderer';

export type {
  MatchingConfig
} from './lorebook-activator';

export { defaultOptimizationConfig } from './types';