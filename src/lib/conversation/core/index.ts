/**
 * Conversation Core
 * 会话核心组件
 */

// Main refactored conversation manager
export { ConversationManager } from './manager';

// Legacy export for backward compatibility
export { ConversationManager as LegacyConversationManager, getSessionManager } from './manager-legacy';