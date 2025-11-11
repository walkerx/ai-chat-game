import { NextRequest, NextResponse } from 'next/server';
import { getSessionManager } from '@/lib/conversation';
import { characterService, validateCreateSessionRequest } from '@/lib/character';
import { ConversationSummary } from '@/lib/conversation';

/**
 * GET /api/conversations
 * List all CCV3 chat conversations for a user
 *
 * Query Parameters:
 * - userId (optional): Filter conversations by user ID (defaults to 'anonymous')
 *
 * Returns:
 * - 200: List of ConversationSummary objects
 * - 500: Server error
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId') || 'anonymous';

    // Get all sessions from the session manager
    const sessionManager = getSessionManager();
    const allSessions = Array.from((sessionManager as any).sessionStore.values()) as any[];

    // Filter by userId
    const userSessions = allSessions.filter(session => (session as any).userId === userId);

    // Convert to ConversationSummary format
    const conversationSummaries: ConversationSummary[] = userSessions.map(session => {
      const s = session as any;
      // Get the last message from history
      const lastMessage = s.messages.length > 0
        ? s.messages[s.messages.length - 1].content
        : undefined;

      return {
        id: s.id,
        characterName: s.characterId,
        status: s.status,
        lastMessage,
        lastActiveAt: s.lastActiveAt.toISOString(),
        totalMessages: s.messages.length,
      };
    });

    // Sort by lastActiveAt descending (most recent first)
    conversationSummaries.sort((a, b) => {
      return new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime();
    });

    return NextResponse.json({
      success: true,
      conversations: conversationSummaries,
      total: conversationSummaries.length,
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

/**
 * POST /api/conversations
 * Create a new CCV3 chat conversation
 *
 * Request Body:
 * - characterId: string (required)
 * - userId: string (optional, defaults to 'anonymous')
 *
 * Returns:
 * - 201: Created conversation
 * - 400: Invalid request
 * - 404: Character not found
 * - 500: Server error
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate request
    const validation = validateCreateSessionRequest(body);
    if (!validation.success || !validation.data) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error || 'Invalid request data',
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }

    // Check if character exists
    const characterResult = await characterService.loadCharacter(validation.data.characterId);
    if (!characterResult.success || !characterResult.data) {
      return NextResponse.json(
        {
          success: false,
          error: 'Character not found',
          code: 'CHARACTER_NOT_FOUND',
        },
        { status: 404 }
      );
    }

    // Create session
    const sessionManager = getSessionManager();
    const sessionResult = await sessionManager.createSession(validation.data);

    if (!sessionResult.success || !sessionResult.data) {
      return NextResponse.json(
        {
          success: false,
          error: sessionResult.error?.message || 'Failed to create session',
          code: sessionResult.error?.code || 'SESSION_CREATION_FAILED',
        },
        { status: 500 }
      );
    }

    // If character has a first message, add it to the session
    if (characterResult.data.data.first_mes) {
      const firstMessageResult = await sessionManager.sendFirstMessage(
        sessionResult.data.id,
        characterResult.data.data.first_mes
      );

      if (firstMessageResult.success && firstMessageResult.data) {
        // sendFirstMessage already adds the message to the session
        // Just update the session data to include the new message
        sessionResult.data = (await sessionManager.getSession(sessionResult.data.id)).data!;
      }
    } else {
      // Get updated session data
      sessionResult.data = (await sessionManager.getSession(sessionResult.data.id)).data!;
    }

    const response = {
      success: true,
      session: sessionResult.data,
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
