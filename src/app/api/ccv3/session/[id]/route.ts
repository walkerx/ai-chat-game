import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/ccv3/session-manager';
import { characterService } from '@/lib/ccv3/character-service';

interface RouteParams {
  params: {
    id: string;
  };
}

/**
 * GET /api/ccv3/session/[id]
 * Get session details (T032)
 */
export async function GET(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const sessionId = params.id;

    // Get session from session manager
    const result = await sessionManager.getSession(sessionId);

    if (!result.success || !result.data) {
      return NextResponse.json(
        {
          error: 'Session not found',
          message: result.error?.message || `No session found with ID: ${sessionId}`,
        },
        { status: 404 }
      );
    }

    const session = result.data;

    // Get character details
    const characterResult = await characterService.loadCharacter(session.characterId);
    const character = characterResult.success ? characterResult.data : null;

    return NextResponse.json({
      id: session.id,
      userId: session.userId,
      characterId: session.characterId,
      status: session.status,
      character: character ? {
        name: character.data.name,
        personality: character.data.personality,
        system_prompt: character.data.system_prompt,
        scenario: character.data.scenario,
        description: character.data.description,
        tags: character.data.tags,
      } : null,
      conversation: {
        messages: session.messages.map(msg => ({
          id: msg.id,
          role: msg.role,
          content: msg.content,
          timestamp: msg.timestamp,
          metadata: msg.metadata,
        })),
      },
      lorebookContext: session.lorebookContext ? {
        availableEntries: session.lorebookContext.availableEntries?.length || 0,
        activeEntries: session.lorebookContext.activeEntries?.length || 0,
        activationCount: session.lorebookContext.activationCount || 0,
      } : null,
      metadata: {
        totalMessages: session.metadata.totalMessages || 0,
        tokenUsage: session.metadata.tokenUsage || 0,
        lorebookInjectionCount: session.metadata.lorebookInjectionCount || 0,
        createdAt: session.createdAt,
        lastActiveAt: session.lastActiveAt,
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to retrieve session',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/ccv3/session/[id]
 * Delete a session (T034)
 */
export async function DELETE(
  request: NextRequest,
  { params }: RouteParams
) {
  try {
    const sessionId = params.id;

    const result = await sessionManager.deleteSession(sessionId);

    if (!result.success) {
      return NextResponse.json(
        {
          error: 'Failed to delete session',
          message: result.error?.message || 'Unknown error',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'Session deleted successfully',
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to delete session',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
