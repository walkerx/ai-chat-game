/**
 * CCV3 Chat Interface
 * Basic chat UI for CCV3 character interactions
 */

'use client';

import { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare, User } from 'lucide-react';

interface Character {
  id: string;
  name: string;
  description: string;
  personality: string;
}

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

interface Session {
  id: string;
  characterId: string;
  status: string;
  character: Character;
  messages: ChatMessage[];
}

export default function CCV3ChatPage() {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [selectedCharacter, setSelectedCharacter] = useState<Character | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [inputMessage, setInputMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages]);

  // Load characters on mount
  useEffect(() => {
    loadCharacters();
  }, []);

  const loadCharacters = async () => {
    try {
      const response = await fetch('/api/ccv3/characters');
      const data = await response.json();

      if (data.success) {
        setCharacters(data.characters);
      } else {
        setError('Failed to load characters');
      }
    } catch (err) {
      setError('Error loading characters');
      console.error(err);
    }
  };

  const createSession = async (characterId: string) => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch('/api/ccv3/create-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          characterId,
          playerName: 'Player',
          userId: 'user-' + Date.now(),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSession(data.session);
        setSelectedCharacter(data.session.character);
      } else {
        setError(data.error || 'Failed to create session');
      }
    } catch (err) {
      setError('Error creating session');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !session || isLoading) return;

    const userMessage = inputMessage.trim();
    setInputMessage('');
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ccv3/send-message', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: session.id,
          message: userMessage,
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSession({
          ...session,
          messages: [
            ...session.messages,
            { role: 'user', content: userMessage, timestamp: new Date().toISOString() },
            data.response.message,
          ],
        });
      } else {
        setError(data.error || 'Failed to send message');
      }
    } catch (err) {
      setError('Error sending message');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const resetChat = () => {
    setSession(null);
    setSelectedCharacter(null);
    setError(null);
  };

  // Character selection view
  if (!session) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">CCV3 Character Chat</h1>
            <p className="text-gray-600">Select a character to start chatting</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-6">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {characters.map((character) => (
              <div
                key={character.id}
                className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow cursor-pointer"
                onClick={() => createSession(character.id)}
              >
                <div className="flex items-center mb-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center">
                    <User className="w-6 h-6 text-purple-600" />
                  </div>
                  <div className="ml-4">
                    <h3 className="text-xl font-semibold text-gray-900">{character.name}</h3>
                  </div>
                </div>
                <p className="text-gray-600 mb-4">{character.description}</p>
                <div className="flex flex-wrap gap-2">
                  {character.personality?.split(',').map((trait, index) => (
                    <span
                      key={index}
                      className="px-2 py-1 bg-purple-100 text-purple-700 text-sm rounded"
                    >
                      {trait.trim()}
                    </span>
                  ))}
                </div>
                {isLoading && selectedCharacter?.id === character.id && (
                  <div className="mt-4 text-sm text-gray-500">Creating session...</div>
                )}
              </div>
            ))}
          </div>

          {characters.length === 0 && !isLoading && (
            <div className="text-center py-12">
              <MessageSquare className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No characters found. Add character cards to the /cards directory.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Chat view
  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100 flex flex-col">
      {/* Chat header */}
      <div className="bg-white shadow-sm border-b border-purple-100 p-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center">
            <button
              onClick={resetChat}
              className="mr-4 px-3 py-1 text-sm text-purple-600 hover:text-purple-800 border border-purple-200 rounded hover:bg-purple-50"
            >
              ← Back
            </button>
            <div className="w-10 h-10 bg-purple-100 rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-purple-600" />
            </div>
            <div className="ml-3">
              <h2 className="text-lg font-semibold text-gray-900">{selectedCharacter?.name}</h2>
              <p className="text-sm text-gray-500">{selectedCharacter?.description}</p>
            </div>
          </div>
          <div className="text-sm text-gray-500">
            Session: {session.id.substring(0, 12)}...
          </div>
        </div>
      </div>

      {/* Chat messages */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="max-w-4xl mx-auto">
          <div className="space-y-4">
            {session.messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[70%] rounded-lg p-4 ${
                    message.role === 'user'
                      ? 'bg-purple-600 text-white'
                      : 'bg-white text-gray-900 shadow-sm'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  <p
                    className={`text-xs mt-2 ${
                      message.role === 'user' ? 'text-purple-200' : 'text-gray-500'
                    }`}
                  >
                    {new Date(message.timestamp).toLocaleTimeString()}
                  </p>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white rounded-lg p-4 shadow-sm">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>
      </div>

      {/* Chat input */}
      <div className="bg-white border-t border-purple-100 p-4">
        <div className="max-w-4xl mx-auto">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded mb-4">
              {error}
            </div>
          )}
          <div className="flex space-x-4">
            <textarea
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Type your message..."
              className="flex-1 resize-none border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              rows={2}
              disabled={isLoading}
            />
            <button
              onClick={sendMessage}
              disabled={!inputMessage.trim() || isLoading}
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              <Send className="w-5 h-5" />
              <span>Send</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
