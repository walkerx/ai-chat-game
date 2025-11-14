import { NextRequest, NextResponse } from 'next/server';
import { characterService } from '@/lib/character';

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id: characterId } = params;

    if (!characterId) {
      return NextResponse.json(
        {
          success: false,
          error: 'Character ID is required',
        },
        { status: 400 }
      );
    }

    const result = await characterService.getCharacterById(characterId);

    if (!result.success || !result.data) {
      return NextResponse.json(
        {
          success: false,
          error: result.error?.message || 'Character not found',
          code: result.error?.code || 'CHARACTER_NOT_FOUND',
        },
        { status: 404 }
      );
    }

    const response = {
      success: true,
      character: result.data,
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
