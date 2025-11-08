import { NextRequest, NextResponse } from 'next/server';
import { characterService } from '@/lib/ccv3/character-service';
import { CharacterListResponse } from '@/lib/ccv3/types';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId') || undefined;

    const result = await characterService.getCharacterList(userId);

    if (!result.success || !result.data) {
      return NextResponse.json(
        {
          success: false,
          error: result.error?.message || 'Failed to fetch characters',
          code: result.error?.code || 'FETCH_ERROR',
        },
        { status: 500 }
      );
    }

    const response = {
      success: true,
      characters: result.data.characters,
      total: result.data.total,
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
