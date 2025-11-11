import { NextRequest, NextResponse } from 'next/server';
import { getSessionManager } from '@/lib/conversation';
import { validateSendMessageRequest } from '@/lib/character/schemas';

/**
 * GET /api/conversations/[id]/messages
 * Get all messages for a conversation
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    // Get session from session manager
    const sessionManager = getSessionManager();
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

    return NextResponse.json({
      success: true,
      sessionId: session.id,
      messages: session.messages.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        metadata: msg.metadata,
      })),
      total: session.messages.length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: 'Failed to retrieve messages',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/conversations/[id]/messages
 * Send a new message to a conversation
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await request.json();

    // Add sessionId from URL params
    const requestData = {
      ...body,
      sessionId: params.id,
    };

    // Validate request (expecting { message: string })
    const validation = validateSendMessageRequest(requestData);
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

    // Send message
    const sessionManager = getSessionManager();
    const result = await sessionManager.sendMessage(
      validation.data.sessionId,
      validation.data.message
    );

    if (!result.success || !result.data) {
      return NextResponse.json(
        {
          success: false,
          error: result.error?.message || 'Failed to send message',
          code: result.error?.code || 'MESSAGE_SEND_FAILED',
        },
        { status: 500 }
      );
    }

    const response = {
      success: true,
      message: result.data,
      status: 'active' as const,
      metadata: {
        tokensUsed: result.data.metadata?.tokenCount || 0,
      },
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
