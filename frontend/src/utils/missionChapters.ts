import type { Mission } from '../types/game'
import { getCategoryProgress, getProgress, type CategoryProgress } from './progress'

export interface MissionChapterCategory extends CategoryProgress {
  missions: Mission[]
}

export interface MissionChapter {
  key: string
  label: string
  missions: Mission[]
  categories: MissionChapterCategory[]
  completed: number
  percentage: number
}

export function getMissionChapters(missions: readonly Mission[]): MissionChapter[] {
  const groups = new Map<string, Mission[]>()
  for (const mission of [...missions].sort((a, b) => a.sortOrder - b.sortOrder)) {
    const chapter = mission.chapter?.trim() || ''
    const group = groups.get(chapter)
    if (group) group.push(mission)
    else groups.set(chapter, [mission])
  }

  return [...groups].map(([chapter, chapterMissions]) => ({
    key: chapter,
    label: chapter || 'Sem capítulo',
    missions: chapterMissions,
    categories: getCategoryProgress(chapterMissions).map((category) => ({
      ...category,
      missions: chapterMissions.filter((mission) => mission.category === category.category),
    })),
    completed: chapterMissions.filter((mission) => mission.status === 'completed').length,
    percentage: getProgress(chapterMissions, 0),
  }))
}
