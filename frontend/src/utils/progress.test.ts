import { describe, expect, it } from 'vitest'
import { getCategoryProgress, getMainMissions, getProgress } from './progress'

describe('getProgress', () => {
  it('uses only main missions when selecting progress missions', () => {
    expect(getMainMissions([
      { category: 'main', status: 'completed' },
      { category: 'side', status: 'completed' },
      { category: 'challenge', status: 'pending' },
    ])).toEqual([{ category: 'main', status: 'completed' }])
  })

  it('uses the saved manual percentage when there are no missions', () => {
    expect(getProgress([], 37)).toBe(37)
  })

  it('clamps manual progress to the supported range', () => {
    expect(getProgress([], -5)).toBe(0)
    expect(getProgress([], 140)).toBe(100)
  })

  it('derives progress from completed missions when the list is not empty', () => {
    expect(getProgress([{ status: 'completed' }, { status: 'pending' }, { status: 'pending' }], 80)).toBe(33)
    expect(getProgress([{ status: 'completed' }, { status: 'completed' }], 0)).toBe(100)
  })

  it('calculates independent progress for mission categories', () => {
    expect(getCategoryProgress([
      { category: 'main', status: 'completed' },
      { category: 'main', status: 'in-progress' },
      { category: 'side', status: 'pending' },
    ])).toEqual([
      { category: 'main', label: 'História principal', completed: 1, total: 2, percentage: 50 },
      { category: 'side', label: 'Missões secundárias', completed: 0, total: 1, percentage: 0 },
    ])
  })
})
