export const gameStatuses = [
  { id: 'playing', label: 'Jogando' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'paused', label: 'Pausado' },
  { id: 'completed', label: 'Concluído' },
  { id: 'abandoned', label: 'Abandonado' },
] as const

export type GameStatus = (typeof gameStatuses)[number]['id']
export type MissionStatus = 'pending' | 'completed'

export interface Mission {
  id: string
  title: string
  chapter: string | null
  sortOrder: number
  status: MissionStatus
  referenceUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface GameRecord {
  title: string
  providerId: string | null
  coverUrl: string | null
  platforms: string[]
  status: GameStatus
  startedAt: string | null
  completedAt: string | null
  manualProgress: number
  notes: string
  createdAt: string
  updatedAt: string
}

export interface Game extends GameRecord {
  id: string
  missions: Mission[]
}

export type GameDraft = Omit<GameRecord, 'createdAt' | 'updatedAt'>
export type GameChanges = Partial<GameDraft>

export interface MissionDraft {
  title: string
  chapter: string | null
  sortOrder: number
  status: MissionStatus
  referenceUrl: string | null
}

export type MissionChanges = Partial<Omit<MissionDraft, 'sortOrder'> & { sortOrder: number }>
