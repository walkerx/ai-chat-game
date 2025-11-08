import { NextRequest, NextResponse } from 'next/server';
import { getCCV3Adapter } from '@/lib/ccv3-adapter-simple';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { error: '未提供文件' },
        { status: 400 }
      );
    }

    // 读取文件
    const buffer = Buffer.from(await file.arrayBuffer());

    // 检测文件格式
    let format: 'json' | 'png' | 'charx';
    if (file.name.endsWith('.json')) {
      format = 'json';
    } else if (file.name.endsWith('.charx')) {
      format = 'charx';
    } else if (file.name.endsWith('.png') || file.name.endsWith('.apng')) {
      format = 'png';
    } else {
      return NextResponse.json(
        { error: '不支持的文件格式。请使用 JSON、PNG、APNG 或 CHARX 格式。' },
        { status: 400 }
      );
    }

    // 使用适配器加载卡片
    const adapter = getCCV3Adapter();
    const cardData = await adapter.loadCardFromBuffer(buffer, format);

    return NextResponse.json({
      success: true,
      data: {
        name: cardData.card.data.name,
        description: cardData.card.data.description,
        nickname: cardData.card.data.nickname,
        creator: cardData.card.data.creator,
        version: cardData.card.data.character_version,
        tags: cardData.card.data.tags,
        assets: null, // 简化适配器当前不支持资产
        hasLorebook: false, // 简化适配器当前不支持lorebook
        lorebookEntries: 0,
        systemPrompt: cardData.systemPrompt,
      }
    });
  } catch (error) {
    console.error('加载 CCV3 卡片失败:', error);
    return NextResponse.json(
      {
        error: '加载 CCV3 卡片失败',
        message: error instanceof Error ? error.message : '未知错误'
      },
      { status: 500 }
    );
  }
}
