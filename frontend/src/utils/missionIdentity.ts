import type { Mission, MissionDraft } from '../types/game'

type MissionIdentity = Pick<MissionDraft, 'title' | 'chapter'>

export function getMissionKey(mission: MissionIdentity): string {
  const normalize = (value: string) => value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
  return JSON.stringify([normalize(mission.title), normalize(mission.chapter ?? '')])
}

export function assertMissionAvailable(
  candidate: MissionIdentity,
  existing: readonly Pick<Mission, 'id' | 'title' | 'chapter'>[],
  excludedId?: string,
): void {
  const key = getMissionKey(candidate)
  if (existing.some((mission) => mission.id !== excludedId && getMissionKey(mission) === key)) {
    throw new Error(`A missão "${candidate.title.trim()}" já existe neste capítulo.`)
  }
}

export function selectNewMissions(drafts: readonly MissionDraft[], existing: readonly MissionIdentity[]) {
  const seen = new Set(existing.map(getMissionKey))
  const missions: MissionDraft[] = []
  let skipped = 0
  for (const draft of drafts) {
    const key = getMissionKey(draft)
    if (seen.has(key)) {
      skipped += 1
    } else {
      seen.add(key)
      missions.push(draft)
    }
  }
  return { missions, skipped }
}
