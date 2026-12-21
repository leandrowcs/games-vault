import { missionCategories, type Mission, type MissionCategory } from '../types/game'

export interface CategoryProgress {
  category: MissionCategory
  label: string
  completed: number
  total: number
  percentage: number
}

export function getMainMissions<T extends Pick<Mission, 'category'>>(missions: readonly T[]): T[] {
  return missions.filter((mission) => mission.category === 'main')
}

export function getProgress(
  missions: readonly Pick<Mission, 'status'>[],
  manualProgress: number,
): number {
  if (missions.length === 0) {
    return Math.round(Math.min(100, Math.max(0, manualProgress)))
  }

  const completed = missions.filter((mission) => mission.status === 'completed').length
  return Math.round((completed / missions.length) * 100)
}

export function getCategoryProgress(
  missions: readonly Pick<Mission, 'category' | 'status'>[],
): CategoryProgress[] {
  return missionCategories.flatMap(({ id, label }) => {
    const categoryMissions = missions.filter((mission) => mission.category === id)
    if (categoryMissions.length === 0) return []
    const completed = categoryMissions.filter((mission) => mission.status === 'completed').length
    return [{
      category: id,
      label,
      completed,
      total: categoryMissions.length,
      percentage: Math.round((completed / categoryMissions.length) * 100),
    }]
  })
}
