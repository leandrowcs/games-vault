import type { Game } from '../types/game'

export function createLibraryBackup(games: readonly Game[], generatedAt = new Date().toISOString()) {
  return {
    format: 'games-vault',
    version: 1,
    generatedAt,
    games: games.map(({ missions, ...game }) => ({
      ...game,
      missions: [...missions].sort((a, b) => a.sortOrder - b.sortOrder),
    })),
  }
}
