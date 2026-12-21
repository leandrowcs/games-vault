import { gameStatuses, type Game, type GameStatus } from '../types/game'
import { getMainMissions, getProgress } from './progress'

export interface LibraryGameGroup {
  status: GameStatus
  label: string
  games: Game[]
}

function compareTitles(left: Game, right: Game): number {
  return left.title.localeCompare(right.title, 'pt-BR', { sensitivity: 'base' })
}

export function groupGamesByStatus(games: readonly Game[]): LibraryGameGroup[] {
  const statusOrder: GameStatus[] = [
    'playing',
    'completed',
    ...gameStatuses.map((status) => status.id).filter((status) => status !== 'playing' && status !== 'completed'),
  ]

  return statusOrder.flatMap((status) => {
    const statusGames = games.filter((game) => game.status === status)
    if (statusGames.length === 0) return []

    const sortedGames =
      status === 'playing'
        ? [...statusGames].sort((left, right) => {
            const leftProgress = getProgress(getMainMissions(left.missions), left.manualProgress)
            const rightProgress = getProgress(getMainMissions(right.missions), right.manualProgress)
            return rightProgress - leftProgress || compareTitles(left, right)
          })
        : [...statusGames].sort(compareTitles)

    return [{
      status,
      label: gameStatuses.find((candidate) => candidate.id === status)?.label ?? status,
      games: sortedGames,
    }]
  })
}
