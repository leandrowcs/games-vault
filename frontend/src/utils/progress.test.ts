import { describe, expect, it } from 'vitest'
import { getProgress } from './progress'

describe('getProgress', () => {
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
})
