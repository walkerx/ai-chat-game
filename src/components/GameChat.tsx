'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { GameMessage, GameResponse, ChatMessage } from '@/lib/types';

interface GameChatProps {
  sessionId: string;
  playerName: string;
  onBack: () => void;
  isCCV3?: boolean;
  characterName?: string;
  characterPersonality?: string;
  characterLorebook?: any[];
}

export function GameChat({
  sessionId,
  playerName,
  onBack,
  isCCV3 = false,
  characterName,
  characterPersonality,
  characterLorebook
}: GameChatProps) {
  const [messages, setMessages] = useState<GameMessage[]>([]);
  const [currentInput, setCurrentInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [gameStatus, setGameStatus] = useState<'active' | 'completed' | 'failed'>('active');
  const [currentChoices, setCurrentChoices] = useState<GameResponse['choices']>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 滚动到底部
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadSession = useCallback(async () => {
    console.log('开始加载会话:', sessionId);
    try {
      const response = await fetch(`/api/game/session/${sessionId}`);
      console.log('会话响应状态:', response.status);
      if (response.ok) {
        const session = await response.json();
        console.log('会话加载成功:', session);
        setMessages(session.history);
        setGameStatus(session.status);
      } else {
        const error = await response.json();
        console.error('会话加载失败:', error);
      }
    } catch (err) {
      console.error('Failed to load session:', err);
    }
  }, [sessionId]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  const handleSendMessage = async () => {
    if (!currentInput.trim() || isLoading) return;

    const userMessage: GameMessage = {
      id: `msg_${Date.now()}`,
      role: 'user',
      content: currentInput,
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setCurrentInput('');
    setIsLoading(true);
    setError('');

    try {
      const response = await fetch('/api/game/process-turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          input: currentInput,
        }),
      });

      if (!response.ok) {
        throw new Error('处理游戏回合失败');
      }

      const data: GameResponse = await response.json();

      const aiMessage: GameMessage = {
        id: `msg_${Date.now()}_ai`,
        role: 'assistant',
        content: data.description,
        timestamp: new Date(),
        metadata: {
          scene: data.scene,
          choices: data.choices,
        },
      };

      setMessages(prev => [...prev, aiMessage]);
      setCurrentChoices(data.choices);
      setGameStatus(data.status);

      if (data.status !== 'active') {
        setIsLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误');
      setIsLoading(false);
    }

    setIsLoading(false);
  };

  const handleChoiceSelect = async (choice: GameResponse['choices'][0]) => {
    setCurrentInput(choice.text);
    await handleSendMessage();
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className={`flex flex-col h-screen max-h-[100vh] ${isCCV3 ? 'bg-gray-50' : ''}`}>
      {/* Header */}
      <header className={`${isCCV3 ? 'bg-white border-b border-gray-200' : 'bg-gray-900/50 backdrop-blur-sm border-b border-gray-800'} p-4 mb-4`}>
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={onBack}
              className={`${isCCV3 ? 'text-gray-600 hover:text-gray-900' : 'text-gray-400 hover:text-white'} transition-colors mr-4`}
            >
              ← 返回
            </button>
            {isCCV3 && characterName ? (
              <div>
                <h1 className="text-xl font-semibold text-gray-900">
                  Chatting with {characterName}
                </h1>
                {characterPersonality && (
                  <p className="text-sm text-gray-500 mt-1">
                    {characterPersonality.substring(0, 100)}
                    {characterPersonality.length > 100 ? '...' : ''}
                  </p>
                )}
              </div>
            ) : (
              <h1 className="text-xl font-semibold text-gray-400">欢迎，{playerName}</h1>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isCCV3 ? (
              <span className="px-3 py-1 rounded-full text-sm font-medium bg-blue-500/20 text-blue-600">
                CCV3 Chat
              </span>
            ) : (
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                gameStatus === 'active' ? 'bg-green-500/20 text-green-400' :
                gameStatus === 'completed' ? 'bg-blue-500/20 text-blue-400' :
                'bg-red-500/20 text-red-400'
              }`}>
                {gameStatus === 'active' ? '进行中' :
                 gameStatus === 'completed' ? '已完成' : '失败'}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 mb-4">
        <div className="max-w-4xl mx-auto space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`game-message ${message.role === 'user' ? 'user' : 'assistant'}`}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center flex-shrink-0 font-semibold">
                  {message.role === 'user' ? playerName[0] : 'AI'}
                </div>
                <div className="flex-1">
                  <div className="text-gray-400 text-xs mb-1">
                    {message.role === 'user' ? '玩家' : '游戏主持'}
                  </div>
                  <div className="whitespace-pre-wrap">{message.content}</div>
                  {message.metadata?.scene && (
                    <div className="mt-2 text-xs text-gray-500">
                      场景: {message.metadata.scene}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="game-message assistant">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center flex-shrink-0">
                  AI
                </div>
                <div className="flex-1">
                  <div className="text-gray-400 text-xs mb-1">游戏主持</div>
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    <span className="text-gray-500 text-sm ml-2">AI正在思考...</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="game-message bg-red-500/20 border border-red-500/30">
              <div className="text-red-400">{error}</div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Current Choices - Hidden in CCV3 mode */}
      {!isCCV3 && currentChoices.length > 0 && gameStatus === 'active' && (
        <div className="px-4 mb-4">
          <div className="max-w-4xl mx-auto">
            <div className="text-sm text-gray-400 mb-2">可执行操作：</div>
            <div className="grid grid-cols-1 gap-2">
              {currentChoices.map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => handleChoiceSelect(choice)}
                  className="choice-button"
                  disabled={isLoading}
                >
                  <div className="font-medium">{choice.text}</div>
                  <div className="text-sm text-gray-400 mt-1">{choice.consequence}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      {gameStatus === 'active' && (
        <div className={`p-4 ${isCCV3 ? 'bg-white border-t border-gray-200' : 'bg-gray-900/50 backdrop-blur-sm border-t border-gray-800'}`}>
          <div className="max-w-4xl mx-auto flex gap-3">
            <textarea
              value={currentInput}
              onChange={(e) => setCurrentInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={isLoading ? 'AI正在思考中...' : '输入你的行动或对话...'}
              disabled={isLoading}
              className={`flex-1 resize-none ${
                isCCV3
                  ? 'px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent'
                  : 'game-input'
              }`}
              rows={1}
              style={{
                minHeight: '44px',
                maxHeight: '120px',
                height: '44px',
              }}
            />
            <button
              onClick={handleSendMessage}
              disabled={isLoading || !currentInput.trim()}
              className={`px-6 ${
                isCCV3
                  ? 'px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors'
                  : 'game-button px-6'
              }`}
            >
              发送
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
