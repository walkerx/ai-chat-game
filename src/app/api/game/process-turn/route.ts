import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';

export async function POST(request: NextRequest) {
  try {
    const { sessionId, input } = await request.json();

    if (!sessionId || input === undefined) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 获取单例GameEngine实例
    const gameEngine = getGameEngine();

    const response = await gameEngine.processTurn(sessionId, input);

    return NextResponse.json(response);
  } catch (error) {
    console.error('处理回合失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '处理失败' },
      { status: 500 }
    );
  }
}
