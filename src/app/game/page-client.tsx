'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { GameChat } from '@/components/GameChat';

export default function GamePageClient() {
  const searchParams = useSearchParams();
  const templateId = searchParams.get('template');
  const [session, setSession] = useState<any>(null);
  const [playerName, setPlayerName] = useState('');
  const [gameStarted, setGameStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    console.log('GamePage 加载，templateId:', templateId);
  }, [templateId]);

  const handleStartGame = async () => {
    if (!playerName.trim()) {
      setError('请输入角色名称');
      return;
    }

    setLoading(true);
    setError('');

    try {
      console.log('开始创建游戏会话...', { templateId, playerName });
      const response = await fetch('/api/game/create-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId,
          playerName,
        }),
      });

      console.log('创建会话响应状态:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.error('创建会话失败:', errorData);
        throw new Error(errorData.error || '创建游戏失败');
      }

      const data = await response.json();
      console.log('创建会话成功:', data);

      setSession(data);
      setGameStarted(true);
    } catch (err) {
      console.error('创建游戏出错:', err);
      setError(err instanceof Error ? err.message : '未知错误');
    } finally {
      setLoading(false);
    }
  };

  if (!templateId) {
    return (
      <div className="game-container">
        <div className="text-center py-12">
          <h1 className="text-3xl font-bold mb-4">未选择游戏模板</h1>
          <p className="text-gray-400 mb-6">请先选择一个游戏模板</p>
          <Link href="/" className="game-button">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  if (!gameStarted) {
    return (
      <div className="game-container">
        <div className="max-w-md mx-auto bg-gray-900/50 backdrop-blur-sm border border-gray-800 rounded-lg p-8 mt-12">
          <h1 className="text-3xl font-bold mb-6 text-center">开始新游戏</h1>

          <div className="mb-6">
            <label className="block text-sm font-medium mb-2">
              角色名称
            </label>
            <input
              type="text"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="输入你的角色名称"
              className="game-input w-full"
              maxLength={20}
            />
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-3">
            <Link
              href="/"
              className="flex-1 game-button secondary text-center py-3"
            >
              返回
            </Link>
            <button
              onClick={handleStartGame}
              disabled={loading}
              className="flex-1 game-button py-3"
            >
              {loading ? '创建中...' : '开始游戏'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="game-container">
      {session && (
        <GameChat
          sessionId={session.id}
          playerName={session.state.player.name}
          onBack={() => window.location.href = '/'}
        />
      )}
    </div>
  );
}
