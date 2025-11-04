'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

export default function HomePage() {
  const [templates, setTemplates] = useState([]);

  useEffect(() => {
    // TODO: 从API获取模板列表
    fetch('/api/templates')
      .then(res => res.json())
      .then(data => setTemplates(data))
      .catch(err => console.error('Failed to load templates:', err));
  }, []);

  return (
    <div className="game-container">
      <header className="text-center py-12">
        <h1 className="text-5xl font-bold mb-4 bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">
          AI文字游戏引擎
        </h1>
        <p className="text-xl text-gray-400 max-w-2xl mx-auto">
          探索无限可能的文字世界，通过AI驱动的智能游戏系统，体验不同类型的互动冒险
        </p>
      </header>

      <div className="mb-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-semibold">游戏模板</h2>
          <Link href="/templates" className="text-blue-400 hover:text-blue-300 transition-colors">
            查看全部 →
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {templates.map((template: any) => (
            <div key={template.id} className="template-card">
              <div className="mb-4">
                <h3 className="text-xl font-semibold mb-2">{template.name}</h3>
                <p className="text-gray-400 text-sm mb-3">{template.description}</p>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <span>{template.world}</span>
                  <span>•</span>
                  <span>v{template.version}</span>
                </div>
              </div>
              <div className="flex gap-2">
                <Link
                  href={`/game?template=${template.id}`}
                  className="flex-1 game-button text-center py-2"
                >
                  开始游戏
                </Link>
                <Link
                  href={`/templates/${template.id}`}
                  className="game-button secondary py-2 px-4"
                >
                  详情
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-gray-900/50 backdrop-blur-sm border border-gray-800 rounded-lg p-8">
        <h2 className="text-2xl font-semibold mb-4">引擎特性</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-blue-500/20 rounded-lg flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <h3 className="font-semibold mb-2">AI驱动</h3>
            <p className="text-gray-400 text-sm">先进的AI技术为每个游戏提供独特的体验</p>
          </div>

          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-purple-500/20 rounded-lg flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h3 className="font-semibold mb-2">多样模板</h3>
            <p className="text-gray-400 text-sm">丰富的游戏类型和世界设定选择</p>
          </div>

          <div className="flex flex-col items-center text-center p-4">
            <div className="w-12 h-12 bg-green-500/20 rounded-lg flex items-center justify-center mb-3">
              <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="font-semibold mb-2">响应式设计</h3>
            <p className="text-gray-400 text-sm">完美适配桌面和移动设备</p>
          </div>
        </div>
      </div>
    </div>
  );
}
