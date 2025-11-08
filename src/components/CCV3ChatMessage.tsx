'use client';

import { ChatMessage } from '@/lib/types';

interface CCV3ChatMessageProps {
  message: ChatMessage;
  isLatest?: boolean;
}

export default function CCV3ChatMessage({ message, isLatest }: CCV3ChatMessageProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  const formatTime = (date: Date) => {
    try {
      const d = new Date(date);
      return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    } catch {
      return '';
    }
  };

  const getLorebookIndicator = () => {
    if (message.metadata?.lorebookReferences && message.metadata.lorebookReferences.length > 0) {
      return (
        <div className="lorebook-indicator">
          <span className="text-xs text-blue-600">
            📚 {message.metadata.lorebookReferences.length} lorebook reference(s)
          </span>
        </div>
      );
    }
    return null;
  };

  if (isSystem) {
    return (
      <div className="message system-message flex justify-center my-2">
        <div className="bg-gray-100 text-gray-600 text-sm px-3 py-1 rounded-full">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`message ${isUser ? 'user-message' : 'assistant-message'} mb-4`}>
      <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
        <div
          className={`
            max-w-[80%] rounded-lg px-4 py-2
            ${isUser
              ? 'bg-blue-600 text-white'
              : 'bg-gray-100 text-gray-900 border border-gray-200'
            }
            ${isLatest ? 'animate-pulse-subtle' : ''}
          `}
        >
          {/* 角色标识 */}
          <div className={`text-xs mb-1 ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>
            {isUser ? 'You' : 'Character'}
          </div>

          {/* 消息内容 */}
          <div className="message-content whitespace-pre-wrap break-words">
            {message.content}
          </div>

          {/* 元数据 */}
          <div className={`mt-2 text-xs flex gap-2 ${isUser ? 'text-blue-100' : 'text-gray-500'}`}>
            <span className="timestamp">{formatTime(message.timestamp)}</span>
            {message.metadata?.tokenCount && (
              <span className="token-count">
                {message.metadata.tokenCount} tokens
              </span>
            )}
            {isLatest && (
              <span className="status">
                {isUser ? 'sent' : 'typing...'}
              </span>
            )}
          </div>

          {/* Lorebook引用指示器 */}
          {getLorebookIndicator()}
        </div>
      </div>
    </div>
  );
}
