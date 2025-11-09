'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { CharacterSummary } from '@/lib/character/types';

export default function CharactersPage() {
  const [characters, setCharacters] = useState<CharacterSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/characters')
      .then(res => res.json())
      .then(data => {
        setCharacters(data.characters || []);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load characters:', err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 text-white p-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mx-auto"></div>
            <p className="mt-4 text-gray-400">加载角色中...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-6xl mx-auto p-8">
        <div className="mb-8">
          <Link href="/" className="text-purple-400 hover:text-purple-300 transition-colors">
            ← 返回首页
          </Link>
        </div>

        <header className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4 bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
            CCV3 角色聊天
          </h1>
          <p className="text-xl text-gray-400 max-w-2xl mx-auto">
            选择一个角色，开始与AI进行自然对话
          </p>
        </header>

        {characters.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400">暂无角色</p>
            <p className="text-sm text-gray-500 mt-2">
              请将角色卡片放在 <code className="bg-gray-800 px-2 py-1 rounded">/cards</code> 目录中
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {characters.map((character) => (
              <div key={character.id} className="bg-gray-900/50 backdrop-blur-sm border border-gray-800 rounded-lg p-6 hover:border-purple-800 transition-colors">
                <div className="mb-4">
                  <h3 className="text-xl font-semibold mb-2">{character.name}</h3>
                  <p className="text-gray-400 text-sm mb-3 line-clamp-3">
                    {character.description}
                  </p>
                  {character.tags && character.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {character.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-1 bg-purple-900/30 text-purple-300 text-xs rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <Link
                  href={`/chat/${character.id}`}
                  className="block w-full bg-purple-600 hover:bg-purple-700 text-white text-center py-3 rounded-lg transition-colors"
                >
                  开始聊天
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
