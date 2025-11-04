import { NextRequest, NextResponse } from 'next/server';
import { templateRepository } from '@/lib/templates';

export async function GET(request: NextRequest) {
  try {
    const templates = templateRepository.getTemplatesList();
    return NextResponse.json(templates);
  } catch (error) {
    console.error('获取模板列表失败:', error);
    return NextResponse.json(
      { error: '获取模板列表失败' },
      { status: 500 }
    );
  }
}
