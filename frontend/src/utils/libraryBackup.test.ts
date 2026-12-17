import { describe, expect, it } from 'vitest'
import { createLibraryBackup } from './libraryBackup'
import type { Game } from '../types/game'

const game: Game = {
  id: 'game-1',
  title: 'Sample game',
  providerId: null,
  coverUrl: null,
  platforms: ['PC'],
  status: 'playing',
  startedAt: null,
  completedAt: null,
  manualProgress: 42,
  notes: 'Player note',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  missions: [
    { id: 'later', title: 'Later', chapter: null, category: 'main', sortOrder: 20, status: 'pending', referenceUrl: null, createdAt: '', updatedAt: '' },
    { id: 'first', title: 'First', chapter: null, category: 'main', sortOrder: 10, status: 'completed', referenceUrl: 'https://example.com', createdAt: '', updatedAt: '' },
  ],
  guides: [
    { id: 'guide-later', title: 'Later guide', source: 'other', url: 'https://example.com/later', platform: null, language: 'en', createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '' },
    { id: 'guide-first', title: 'First guide', source: 'ign', url: 'https://example.com/first', platform: 'PS5', language: 'en', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '' },
  ],
}

describe('createLibraryBackup', () => {
  it('exports progress, notes and missions in display order without mutating the library', () => {
    const backup = createLibraryBackup([game], '2026-03-01T00:00:00.000Z')

    expect(backup).toMatchObject({
      format: 'games-vault',
      version: 1,
      generatedAt: '2026-03-01T00:00:00.000Z',
      games: [{
        id: 'game-1',
        manualProgress: 42,
        notes: 'Player note',
        missions: [{ id: 'first' }, { id: 'later' }],
        guides: [{ id: 'guide-later' }, { id: 'guide-first' }],
      }],
    })
    expect(game.missions[0]?.id).toBe('later')
  })
})
