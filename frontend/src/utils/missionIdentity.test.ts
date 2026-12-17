import { describe, expect, it } from 'vitest'
import type { MissionDraft } from '../types/game'
import { assertMissionAvailable, getMissionKey, selectNewMissions } from './missionIdentity'

const draft: MissionDraft = { title: 'Find the map', chapter: 'Act 1', category: 'main', status: 'pending', referenceUrl: null, sortOrder: 0 }

describe('mission identity', () => {
  it('normalizes case, Unicode and repeated whitespace in titles and chapters', () => {
    expect(getMissionKey({ title: '  ＦＩＮＤ\t the  map ', chapter: ' ACT\n1 ' })).toBe(getMissionKey(draft))
    expect(getMissionKey({ ...draft, chapter: ' ' })).toBe(getMissionKey({ ...draft, chapter: null }))
  })

  it('keeps different chapters and delimiter-containing names distinct', () => {
    expect(getMissionKey({ ...draft, chapter: 'Act 2' })).not.toBe(getMissionKey(draft))
    expect(getMissionKey({ title: 'A|B', chapter: 'C' })).not.toBe(getMissionKey({ title: 'A', chapter: 'B|C' }))
  })

  it('blocks a matching identity but allows editing the same record', () => {
    const existing = [{ ...draft, id: 'saved' }]
    expect(() => assertMissionAvailable(draft, existing)).toThrow('já existe neste capítulo')
    expect(() => assertMissionAvailable(draft, existing, 'saved')).not.toThrow()
    expect(() => assertMissionAvailable({ ...draft, chapter: 'Act 2' }, existing)).not.toThrow()
  })

  it('skips saved missions across categories and repeated candidates without changing saved progress', () => {
    const existing = [{ ...draft, status: 'completed' as const }]
    const original = structuredClone(existing)
    const newMission = { ...draft, title: 'Explore the cave' }
    const result = selectNewMissions([
      { ...draft, category: 'side', title: '  FIND the map ' },
      newMission,
      { ...newMission, title: 'EXPLORE  THE CAVE' },
    ], existing)
    expect(result).toEqual({ missions: [newMission], skipped: 2 })
    expect(existing).toEqual(original)
  })
})
