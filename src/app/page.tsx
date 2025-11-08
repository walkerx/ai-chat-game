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

      <div className="mb-8">
        <div className="bg-gradient-to-r from-purple-900/50 to-blue-900/50 backdrop-blur-sm border border-purple-800 rounded-lg p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h2 className="text-2xl font-semibold mb-2">🤖 CCV3角色聊天</h2>
              <p className="text-gray-300">与AI角色进行自然对话，体验基于CCV3格式的智能角色扮演</p>
            </div>
            <Link href="/characters" className="game-button text-center py-3 px-6 bg-purple-600 hover:bg-purple-700">
              开始聊天 →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-black/20 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 bg-purple-500/20 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h3 className="font-semibold text-sm">角色扮演</h3>
              </div>
              <p className="text-gray-400 text-xs">每个角色都有独特的个性、背景故事和对话风格</p>
            </div>

            <div className="bg-black/20 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 bg-blue-500/20 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <h3 className="font-semibold text-sm">动态知识</h3>
              </div>
              <p className="text-gray-400 text-xs">根据对话内容自动引用角色相关的知识库条目</p>
            </div>

            <div className="bg-black/20 rounded-lg p-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 bg-green-500/20 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                  </svg>
                </div>
                <h3 className="font-semibold text-sm">会话持久化</h3>
              </div>
              <p className="text-gray-400 text-xs">聊天历史自动保存，可随时继续之前的对话</p>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-purple-800/50">
            <Link href="/characters" className="text-purple-400 hover:text-purple-300 text-sm transition-colors">
              浏览角色列表 →
            </Link>
          </div>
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
