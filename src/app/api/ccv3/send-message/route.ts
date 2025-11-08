import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/ccv3/session-manager';
import { validateSendMessageRequest } from '@/lib/ccv3/schemas';
import { SendMessageResponse } from '@/lib/ccv3/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // Validate request
    const validation = validateSendMessageRequest(body);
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

    return NextResponse.json(response);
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
