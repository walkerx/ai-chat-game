import { Suspense } from 'react';
import GamePageClient from './page-client';

export default function GamePage() {
  return (
    <Suspense fallback={<div className="game-container"><div className="text-center py-12">加载中...</div></div>}>
      <GamePageClient />
    </Suspense>
  );
}
