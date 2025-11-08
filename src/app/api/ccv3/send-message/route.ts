import { NextRequest, NextResponse } from 'next/server';
import { ccv3ChatService } from '@/lib/ccv3-chat';
import { sendMessageSchema } from '@/lib/ccv3-schemas';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  try {
    const data = await request.json();

    // 验证请求数据
    const validatedData = sendMessageSchema.parse(data);

    logger.info({
      msg: 'POST /api/ccv3/send-message',
      action: 'sendMessage',
      sessionId: validatedData.sessionId,
      messageLength: validatedData.message.length,
    });

    // 发送消息并获取响应
    const result = await ccv3ChatService.sendMessage(validatedData);

    logger.info({
      msg: 'Message sent successfully',
      action: 'sendMessage',
      sessionId: validatedData.sessionId,
      responseLength: result.response.message.content.length,
      tokensUsed: result.response.metadata.tokensUsed,
    });

    return NextResponse.json(result);
  } catch (error) {
    logger.error({
      msg: 'Failed to send message',
      action: 'sendMessage',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    // 处理验证错误
    if (error instanceof Error && 'issues' in error) {
      return NextResponse.json(
        {
          error: 'Validation failed',
          message: 'Invalid request data',
        },
        { status: 400 }
      );
    }

    // 处理会话未找到错误
    if (error instanceof Error && error.message.includes('not found')) {
      return NextResponse.json(
        {
          error: 'Session not found',
          message: error.message,
        },
        { status: 404 }
      );
    }

    // 处理会话非活跃状态错误
    if (error instanceof Error && error.message.includes('not active')) {
      return NextResponse.json(
        {
          error: 'Session not active',
          message: error.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      {
        error: 'Failed to send message',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
