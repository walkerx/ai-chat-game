import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';
import { templateRepository } from '@/lib/templates';

export async function POST(request: NextRequest) {
  try {
    const { templateId, playerName } = await request.json();

    if (!templateId || !playerName) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 获取模板
    const template = templateRepository.getTemplate(templateId);
    if (!template) {
      return NextResponse.json(
        { error: '模板不存在' },
        { status: 404 }
      );
    }

    // 获取单例GameEngine实例
    const gameEngine = getGameEngine();

    // 创建会话
    const session = await gameEngine.createSession(
      template,
      playerName,
      'anonymous' // TODO: 实现用户系统
    );

    return NextResponse.json(session);
  } catch (error) {
    console.error('创建会话失败:', error);
    return NextResponse.json(
      { error: '创建会话失败' },
      { status: 500 }
    );
  }
}
