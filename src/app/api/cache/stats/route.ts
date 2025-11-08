import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';
import { HTTP_STATUS } from '@/lib/constants';

/**
 * GET /api/cache/stats
 * 获取模板引擎缓存统计和性能指标
 *
 * 返回缓存命中率、内存使用、性能数据等监控信息
 */
export async function GET(request: NextRequest) {
  try {
    const gameEngine = getGameEngine();
    const stats = gameEngine.getTemplateEngineStats();

    return NextResponse.json({
      success: true,
      data: stats,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Failed to get cache stats:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve cache statistics',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}

/**
 * POST /api/cache/stats
 * 执行缓存管理操作
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { action } = body;

    const gameEngine = getGameEngine();

    switch (action) {
      case 'clear':
        gameEngine.clearTemplateCache();
        return NextResponse.json({
          success: true,
          message: 'Cache cleared successfully',
        });

      case 'stats':
      default:
        const stats = gameEngine.getTemplateEngineStats();
        return NextResponse.json({
          success: true,
          data: stats,
          timestamp: new Date().toISOString(),
        });
    }
  } catch (error) {
    console.error('Cache stats operation failed:', error);

    return NextResponse.json(
      {
        success: false,
        error: 'Cache operation failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );
  }
}
