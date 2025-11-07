declare module 'png-chunks-extract' {
  interface PNGChunk {
    name: string
    data: Buffer
  }

  export function extractChunks(buffer: Buffer): PNGChunk[]
}
