import { NextRequest, NextResponse } from 'next/server';
import { ccv3ChatService } from '@/lib/ccv3-chat';
import { createSessionSchema } from '@/lib/ccv3-schemas';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();

    // 验证请求数据
    const validatedData = createSessionSchema.parse(data);

    logger.info({
      msg: 'POST /api/ccv3/create-session',
      action: 'createSession',
      characterId: validatedData.characterId,
      playerName: validatedData.playerName,
      userId: validatedData.userId,
    });

    // 创建会话
    const session = await ccv3ChatService.createSession(validatedData);

    logger.info({
      msg: 'Session created successfully',
      action: 'createSession',
      sessionId: session.id,
      characterName: session.character.name,
    });

    return NextResponse.json({
      success: true,
      session: {
        id: session.id,
        character: {
          name: session.character.name,
          personality: session.character.personality,
          system_prompt: session.character.system_prompt,
        },
        status: session.status,
        messages: session.conversation.messages,
        metadata: session.metadata,
      },
    });
  } catch (error) {
    logger.error({
      msg: 'Failed to create session',
      action: 'createSession',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    // 处理验证错误
    if (error instanceof Error && 'issues' in error) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          message: 'Invalid request data',
          details: error,
        },
        { status: 400 }
      );
    }

    // 处理字符未找到错误
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        {
          error: 'Character not found',
          message: error.message,
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        error: 'Failed to create session',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

