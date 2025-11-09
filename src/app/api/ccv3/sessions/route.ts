import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/ccv3/session-manager';
import { SessionSummary } from '@/lib/ccv3/types';

/**
 * GET /api/ccv3/sessions
 * List all CCV3 chat sessions for a user (T031)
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

    // Get all sessions from the session manager
    const allSessions = Array.from((sessionManager as any).sessionStore.values());

    // Filter by userId
    const userSessions = allSessions.filter(session => session.userId === userId);

    // Convert to SessionSummary format
    const sessionSummaries: SessionSummary[] = userSessions.map(session => {
      // Get the last message from history
      const lastMessage = session.messages.length > 0
        ? session.messages[session.messages.length - 1].content
        : undefined;

      return {
        id: session.id,
        characterName: session.characterId,
        status: session.status,
        lastMessage,
        lastActiveAt: session.lastActiveAt.toISOString(),
        totalMessages: session.messages.length,
      };
    });

    // Sort by lastActiveAt descending (most recent first)
    sessionSummaries.sort((a, b) => {
      return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
    });

    return NextResponse.json({
      success: true,
      sessions: sessionSummaries,
      total: sessionSummaries.length,
    });
  } catch (error) {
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
