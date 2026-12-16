import type { Mission } from '../types/game'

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
