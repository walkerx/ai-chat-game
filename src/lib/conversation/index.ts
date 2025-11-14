/**
 * Conversation Management Module
 * Session persistence and management with refactored architecture
 */

// Core components
export { ConversationManager, LegacyConversationManager, getSessionManager } from './core';

// Services by category
export { SessionLifecycleService } from './services/lifecycle';
export { MessageProcessingService, MessageService, MessageFactory, LorebookService } from './services/messaging';
export { SessionMaintenanceService } from './services/maintenance';

// Utility classes
export { PerformanceMonitor, type PerformanceMetrics } from './utils';

// Type definitions
export * from './types';
