import { NextRequest, NextResponse } from 'next/server';
import { sessionManager } from '@/lib/ccv3/session-manager';
import { characterService } from '@/lib/ccv3/character-service';
import { validateCreateSessionRequest } from '@/lib/ccv3/schemas';
import { SessionCreateResponse } from '@/lib/ccv3/types';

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
