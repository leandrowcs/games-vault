import { describe, expect, it } from 'vitest'
import { parseMissionImport } from './missionImport'

describe('parseMissionImport', () => {
  it('parses a plain checklist and removes common list markers', () => {
    expect(parseMissionImport('- [ ] First mission\n2. Second mission', 'main', -1000)).toEqual([
      {
        title: 'First mission',
        chapter: null,
        category: 'main',
        sortOrder: 0,
        status: 'pending',
        referenceUrl: null,
      },
      {
        title: 'Second mission',
        chapter: null,
        category: 'main',
        sortOrder: 1000,
        status: 'pending',
        referenceUrl: null,
      },
    ])
  })

  it('parses JSON mission details and accepts per-item categories', () => {
    expect(parseMissionImport(JSON.stringify({
      missions: [{
        title: 'Find the map',
        chapter: 'Act 1',
        category: 'collectible',
        referenceUrl: 'https://example.com/map',
      }],
    }), 'main', 500)).toEqual([{
      title: 'Find the map',
      chapter: 'Act 1',
      category: 'collectible',
      sortOrder: 1500,
      status: 'pending',
      referenceUrl: 'https://example.com/map',
    }])
  })

  it('rejects duplicate entries and non-HTTPS references', () => {
    expect(() => parseMissionImport('Same mission\nSame mission', 'main', 0)).toThrow('aparece mais de uma vez')
    expect(() => parseMissionImport(JSON.stringify([{ title: 'Mission', referenceUrl: 'http://example.com' }]), 'main', 0))
      .toThrow('HTTPS')
  })

  it('rejects equivalent names and chapters regardless of category or whitespace', () => {
    expect(() => parseMissionImport(JSON.stringify({ missions: [
      { title: 'Find the map', chapter: 'Act 1', category: 'main' },
      { title: '  FIND  THE MAP ', chapter: ' ACT  1 ', category: 'side' },
    ] }), 'main', 0)).toThrow('aparece mais de uma vez')
  })

  it('allows the same title in different chapters and avoids delimiter collisions', () => {
    expect(parseMissionImport(JSON.stringify({ missions: [
      { title: 'Mission', chapter: 'Act 1' },
      { title: 'Mission', chapter: 'Act 2' },
      { title: 'A|B', chapter: 'C' },
      { title: 'A', chapter: 'B|C' },
    ] }), 'main', -1000)).toHaveLength(4)
  })

  it('uses the selected category only as a fallback unless an override is requested', () => {
    const json = JSON.stringify({ missions: [{ title: 'Operation', category: 'side' }, { title: 'No category' }] })
    expect(parseMissionImport(json, 'challenge', 0).map((mission) => mission.category)).toEqual(['side', 'challenge'])
    expect(parseMissionImport(json, 'challenge', 0, true).map((mission) => mission.category)).toEqual(['challenge', 'challenge'])
  })

  it('preserves chapter and reference when overriding the import category', () => {
    const json = JSON.stringify({ missions: [{ title: 'Operation', chapter: 'Act 1', category: 'side', referenceUrl: 'https://example.com/guide' }] })
    expect(parseMissionImport(json, 'challenge', 0, true)[0]).toMatchObject({
      title: 'Operation', chapter: 'Act 1', category: 'challenge', referenceUrl: 'https://example.com/guide',
    })
  })
})
