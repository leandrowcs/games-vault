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
})
