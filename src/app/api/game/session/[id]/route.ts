import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // 获取单例GameEngine实例
    const gameEngine = getGameEngine();

    const session = gameEngine.getSession(params.id);

    if (!session) {
      return NextResponse.json(
        { error: '会话不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json(session);
  } catch (error) {
    console.error('获取会话失败:', error);
    return NextResponse.json(
      { error: '获取会话失败' },
      { status: 500 }
    );
  }
}
