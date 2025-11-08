import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';
import { logger } from '@/lib/logger';

interface RouteParams {
  params: {
    id: string;
  };
}

export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const sessionId = params.id;

    logger.info({
      msg: 'GET /api/ccv3/session/[id]',
      action: 'getSession',
      sessionId,
    });

    const gameEngine = getGameEngine();
    const session = gameEngine.getSession(sessionId);

    if (!session) {
      logger.warn({
        msg: 'Session not found',
        action: 'getSession',
        sessionId,
      });

      return NextResponse.json(
        {
          error: 'Session not found',
          message: `No session found with ID: ${sessionId}`,
        },
        { status: 404 }
      );
    }

    // 检查是否是CCV3会话
    if (!session.ccv3Data) {
      logger.warn({
        msg: 'Session is not a CCV3 session',
        action: 'getSession',
        sessionId,
      });

      return NextResponse.json(
        {
          error: 'Not a CCV3 session',
          message: 'The specified session is not a CCV3 character chat session',
        },
        { status: 400 }
      );
    }

    // 检查会话是否已过期（30天不活跃）
    const EXPIRY_DAYS = 30;
    const now = new Date();
    const lastActive = new Date(session.metadata.lastActiveAt);
    const daysSinceLastActive = (now.getTime() - lastActive.getTime()) / (1000 * 60 * 60 * 24);

    if (daysSinceLastActive > EXPIRY_DAYS) {
      logger.warn({
        msg: 'Session has expired',
        action: 'getSession',
        sessionId,
        daysSinceLastActive,
        lastActiveAt: session.metadata.lastActiveAt,
      });

      return NextResponse.json(
        {
          error: 'Session expired',
          message: 'This session has expired due to inactivity',
          lastActiveAt: session.metadata.lastActiveAt,
          expiredAt: lastActive.getTime() + (EXPIRY_DAYS * 24 * 60 * 60 * 1000),
        },
        { status: 410 }
      );
    }

    logger.info({
      msg: 'Session retrieved successfully',
      action: 'getSession',
      sessionId,
      messageCount: session.history.length,
    });

    return NextResponse.json({
      id: session.id,
      userId: session.userId,
      characterId: session.ccv3Data.card.data.name, // 使用角色名作为ID
      status: session.status,
      character: {
        name: session.ccv3Data.card.data.name,
        personality: session.ccv3Data.card.data.personality,
        system_prompt: session.ccv3Data.card.data.system_prompt,
        scenario: session.ccv3Data.card.data.scenario,
      },
      messages: session.history.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        metadata: msg.metadata,
      })),
      metadata: {
        totalMessages: session.history.length,
        tokenUsage: session.metadata.tokensUsed,
        createdAt: session.metadata.createdAt,
        lastActiveAt: session.metadata.lastActiveAt,
      },
    });
  } catch (error) {
    logger.error({
      msg: 'Failed to retrieve session',
      action: 'getSession',
      sessionId: params.id,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: 'Failed to retrieve session',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
