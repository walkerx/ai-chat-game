import { NextRequest, NextResponse } from 'next/server';
import { getGameEngine } from '@/lib/game-engine';
import { SessionSummary } from '@/lib/types';
import { logger } from '@/lib/logger';

/**
 * GET /api/ccv3/sessions
 * List all CCV3 chat sessions for a user
 *
 * Query Parameters:
 * - userId (optional): Filter sessions by user ID (defaults to 'anonymous')
 *
 * Returns:
 * - 200: List of SessionSummary objects
 * - 500: Server error
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId') || 'anonymous';

    logger.info({
      msg: 'GET /api/ccv3/sessions',
      action: 'listSessions',
      userId,
    });

    // Get the game engine instance
    const gameEngine = getGameEngine();

    // Get all CCV3 sessions for the user
    const sessions = gameEngine.listUserCCV3Sessions(userId);

    // Convert to SessionSummary format
    const sessionSummaries: SessionSummary[] = sessions.map(session => {
      // Get the last message from history
      const lastMessage = session.history.length > 0
        ? session.history[session.history.length - 1].content
        : undefined;

      // Extract character name from CCV3 data
      const characterName = session.ccv3Data?.card?.data?.name || 'Unknown Character';

      return {
        id: session.id,
        characterName,
        status: session.status,
        lastMessage,
        lastActiveAt: session.metadata.lastActiveAt.toISOString(),
        totalMessages: session.history.length,
      };
    });

    // Sort by lastActiveAt descending (most recent first)
    sessionSummaries.sort((a, b) => {
      return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
    });

    logger.info({
      msg: 'Sessions listed successfully',
      action: 'listSessions',
      userId,
      sessionCount: sessionSummaries.length,
    });

    return NextResponse.json({
      success: true,
      sessions: sessionSummaries,
      total: sessionSummaries.length,
    });
  } catch (error) {
    logger.error({
      msg: 'Failed to list sessions',
      action: 'listSessions',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        success: false,
        error: 'Failed to list sessions',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
