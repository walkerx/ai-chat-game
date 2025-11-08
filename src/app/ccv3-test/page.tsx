'use client'

import { useState } from 'react'

export default function CCV3TestPage() {
  const [file, setFile] = useState<File | null>(null)
  const [cardData, setCardData] = useState<any>(null)
  const [session, setSession] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null
    setFile(selectedFile)
  }

  const loadCard = async () => {
    if (!file) {
      setError('请选择一个文件')
      return
    }

    setLoading(true)
    setError('')

    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/ccv3/load', {
        method: 'POST',
        body: formData
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || '加载失败')
      }

      setCardData(data.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
    } finally {
      setLoading(false)
    }
  }

  const createSession = async () => {
    if (!cardData) {
      setError('请先加载卡片')
      return
    }

    setLoading(true)
    setError('')

    try {
      // 加载测试卡片
      const response = await fetch('/test-ccv3-card.json')
      const cardJson = await response.json()
      const cardDataBase64 = btoa(JSON.stringify(cardJson))

      const createResponse = await fetch('/api/ccv3/create-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          cardData: cardDataBase64,
          playerName: '测试玩家',
          userId: 'test-user'
        })
      })

      const data = await createResponse.json()

      if (!createResponse.ok) {
        throw new Error(data.error || '创建会话失败')
      }

      setSession(data.session)
    } catch (err) {
      setError(err instanceof Error ? err.message : '未知错误')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-purple-900 to-blue-900 p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-8 text-center">
          CCV3 系统测试页面
        </h1>

        <div className="bg-white rounded-lg p-6 shadow-xl mb-6">
          <h2 className="text-2xl font-semibold mb-4">1. 上传 CCV3 角色卡片</h2>
          <div className="space-y-4">
            <input
              type="file"
              accept=".json,.png,.apng,.charx"
              onChange={handleFileChange}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100"
            />
            <button
              onClick={loadCard}
              disabled={!file || loading}
              className="bg-purple-600 text-white px-6 py-2 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? '加载中...' : '加载卡片'}
            </button>
          </div>
        </div>

        {cardData && (
          <div className="bg-white rounded-lg p-6 shadow-xl mb-6">
            <h2 className="text-2xl font-semibold mb-4">2. 卡片信息</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p><strong>名称:</strong> {cardData.name}</p>
                <p><strong>昵称:</strong> {cardData.nickname || '无'}</p>
                <p><strong>创建者:</strong> {cardData.creator}</p>
                <p><strong>版本:</strong> {cardData.version}</p>
              </div>
              <div>
                <p><strong>描述:</strong> {cardData.description}</p>
                <p><strong>标签:</strong> {cardData.tags.join(', ')}</p>
                <p><strong>拥有Lorebook:</strong> {cardData.hasLorebook ? '是' : '否'}</p>
                {cardData.hasLorebook && (
                  <p><strong>Lorebook条目:</strong> {cardData.lorebookEntries} 个</p>
                )}
              </div>
            </div>
            <button
              onClick={createSession}
              disabled={loading}
              className="mt-4 bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {loading ? '创建中...' : '创建游戏会话'}
            </button>
          </div>
        )}

        {session && (
          <div className="bg-white rounded-lg p-6 shadow-xl mb-6">
            <h2 className="text-2xl font-semibold mb-4">3. 会话创建成功</h2>
            <div className="space-y-2">
              <p><strong>会话ID:</strong> {session.id}</p>
              <p><strong>状态:</strong> {session.status}</p>
              <p><strong>模板ID:</strong> {session.templateId}</p>
              <p><strong>玩家:</strong> {session.state.player.name}</p>
              <p><strong>生命值:</strong> {session.state.player.health}/{session.state.player.maxHealth}</p>
              <p><strong>位置:</strong> {session.state.player.location}</p>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            <strong>错误:</strong> {error}
          </div>
        )}

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h2 className="text-xl font-semibold mb-2 text-blue-900">使用说明</h2>
          <ul className="list-disc list-inside space-y-1 text-blue-800">
            <li>支持的文件格式: JSON, PNG, APNG, CHARX</li>
            <li>可以上传现有的 CCV3 角色卡片</li>
            <li>或者使用内置的测试卡片创建会话</li>
            <li>CCV3 系统支持 lorebook 和 CBS 语法</li>
          </ul>
        </div>
      </div>
    </div>
  )
}
