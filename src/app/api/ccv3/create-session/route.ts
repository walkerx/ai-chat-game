import { NextRequest, NextResponse } from 'next/server';
import { getCCV3Adapter } from '@/lib/ccv3-adapter-simple';
import { getGameEngine } from '@/lib/game-engine';

export async function POST(request: NextRequest) {
  try {
    const { cardData, playerName, userId = 'anonymous' } = await request.json();

    if (!cardData || !playerName) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 使用适配器加载卡片
    const adapter = getCCV3Adapter();
    const buffer = Buffer.from(cardData, 'base64');
    const format = 'json'; // 从 base64 加载默认为 JSON 格式

    const ccv3Card = await adapter.loadCardFromBuffer(buffer, format);

    // 获取游戏引擎
    const gameEngine = getGameEngine();

    // 创建会话
    const session = await gameEngine.createSessionFromCCV3(
      ccv3Card,
      playerName,
      userId
    );

    return NextResponse.json({
      success: true,
      session: {
        id: session.id,
        status: session.status,
        templateId: session.templateId,
        metadata: session.metadata,
        state: {
          player: {
            name: session.state.player.name,
            health: session.state.player.health,
            maxHealth: session.state.player.maxHealth,
            stats: session.state.player.stats,
            inventory: session.state.player.inventory,
            location: session.state.player.location
          }
        }
      }
    });
  } catch (error) {
    console.error('创建 CCV3 会话失败:', error);
    return NextResponse.json(
      {
        error: '创建 CCV3 会话失败',
        message: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
}
