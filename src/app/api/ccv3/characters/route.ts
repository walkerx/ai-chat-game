import { NextRequest, NextResponse } from 'next/server';
import { getCCV3CharacterService } from '@/lib/ccv3-character-service';
import { logger } from '@/lib/logger';

export async function GET(request: NextRequest) {
  try {
    logger.info({
      msg: 'GET /api/ccv3/characters',
      action: 'listCharacters',
    });

    const characterService = getCCV3CharacterService();
    const characters = await characterService.listCharacters();

    logger.info({
      msg: 'Characters listed successfully',
      action: 'listCharacters',
      characterCount: characters.length,
    });

    return NextResponse.json({
      characters,
    });
  } catch (error) {
    logger.error({
      msg: 'Failed to list characters',
      action: 'listCharacters',
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    });

    return NextResponse.json(
      {
        error: 'Failed to list characters',
        message: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
