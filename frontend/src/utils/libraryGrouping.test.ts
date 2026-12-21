import { describe, expect, it } from 'vitest'
import type { Game } from '../types/game'
import { groupGamesByStatus } from './libraryGrouping'

function makeGame(id: string, title: string, status: Game['status'], manualProgress = 0): Game {
  return {
    id,
    title,
    providerId: null,
    coverUrl: null,
    platforms: [],
    status,
    startedAt: null,
    completedAt: null,
    manualProgress,
    notes: '',
    createdAt: '',
    updatedAt: '',
    missions: [],
    guides: [],
  }
}

describe('groupGamesByStatus', () => {
  it('puts playing first, completed second, and sorts the remaining groups after them', () => {
    const groups = groupGamesByStatus([
      makeGame('abandoned', 'A', 'abandoned'),
      makeGame('completed', 'Zelda', 'completed'),
      makeGame('paused', 'Mario', 'paused'),
      makeGame('backlog', 'Hades', 'backlog'),
    ])

    expect(groups.map((group) => group.status)).toEqual(['completed', 'backlog', 'paused', 'abandoned'])
  })

  it('sorts playing by descending progress and every other group alphabetically', () => {
    const groups = groupGamesByStatus([
      makeGame('playing-z', 'Zelda', 'playing', 20),
      makeGame('playing-a', 'Aventura', 'playing', 80),
      makeGame('completed-z', 'Zelda', 'completed'),
      makeGame('completed-a', 'Aventura', 'completed'),
    ])

    expect(groups[0].games.map((game) => game.title)).toEqual(['Aventura', 'Zelda'])
    expect(groups[1].games.map((game) => game.title)).toEqual(['Aventura', 'Zelda'])
  })
})
