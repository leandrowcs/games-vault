export const gameStatuses = [
  { id: 'playing', label: 'Jogando' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'paused', label: 'Pausado' },
  { id: 'completed', label: 'Concluído' },
  { id: 'abandoned', label: 'Abandonado' },
] as const

export type GameStatus = (typeof gameStatuses)[number]['id']

export const missionCategories = [
  { id: 'main', label: 'História principal' },
  { id: 'side', label: 'Missões secundárias' },
  { id: 'challenge', label: 'Desafios' },
  { id: 'collectible', label: 'Colecionáveis' },
  { id: 'achievement', label: 'Troféus e conquistas' },
  { id: 'other', label: 'Outros' },
] as const

export type MissionCategory = (typeof missionCategories)[number]['id']
export type MissionStatus = 'pending' | 'in-progress' | 'completed'

export const missionStatuses = [
  { id: 'pending', label: 'Não iniciada' },
  { id: 'in-progress', label: 'Em andamento' },
  { id: 'completed', label: 'Concluída' },
] as const satisfies readonly { id: MissionStatus; label: string }[]

export const guideSources = [
  { id: 'official', label: 'Oficial' },
  { id: 'ign', label: 'IGN' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'strategywiki', label: 'StrategyWiki' },
  { id: 'gamefaqs', label: 'GameFAQs' },
  { id: 'other', label: 'Outro' },
] as const

export type GuideSource = (typeof guideSources)[number]['id']

export interface Mission {
  id: string
  title: string
  chapter: string | null
  category: MissionCategory
  sortOrder: number
  status: MissionStatus
  referenceUrl: string | null
  createdAt: string
  updatedAt: string
}

export interface Guide {
  id: string
  title: string
  source: GuideSource
  url: string
  platform: string | null
  language: string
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
  guides: Guide[]
}

export type GameDraft = Omit<GameRecord, 'createdAt' | 'updatedAt'>
export type GameChanges = Partial<GameDraft>

export interface MissionDraft {
  title: string
  chapter: string | null
  category: MissionCategory
  sortOrder: number
  status: MissionStatus
  referenceUrl: string | null
}

export type MissionChanges = Partial<Omit<MissionDraft, 'sortOrder'> & { sortOrder: number }>

export interface GuideDraft {
  title: string
  source: GuideSource
  url: string
  platform: string | null
  language: string
}
