import { describe, expect, it } from 'vitest'
import type { Mission } from '../types/game'
import { getMissionChapters } from './missionChapters'

function mission(id: string, chapter: string | null, sortOrder: number, status: Mission['status'] = 'pending', category: Mission['category'] = 'main'): Mission {
  return { id, title: id, chapter, sortOrder, status, category, referenceUrl: null, createdAt: '', updatedAt: '' }
}

describe('getMissionChapters', () => {
  it('preserves saved order within and between chapters without changing the source', () => {
    const missions = [
      mission('fourth', 'Capítulo 10', 4000),
      mission('second', 'Capítulo 2', 2000),
      mission('third', 'Capítulo 10', 3000),
      mission('first', 'Capítulo 2', 1000),
    ]
    const original = structuredClone(missions)
    const groups = getMissionChapters(Object.freeze(missions))

    expect(groups.map((group) => group.label)).toEqual(['Capítulo 2', 'Capítulo 10'])
    expect(groups.map((group) => group.missions.map((item) => item.id))).toEqual([['first', 'second'], ['third', 'fourth']])
    expect(missions).toEqual(original)
  })

  it('counts only completed missions and calculates independent chapter progress', () => {
    const groups = getMissionChapters([
      mission('one', 'Floresta', 0, 'completed'),
      mission('two', 'Floresta', 1, 'in-progress'),
      mission('three', 'Floresta', 2),
      mission('four', 'Castelo', 3, 'completed'),
      mission('five', 'Deserto', 4),
    ])

    expect(groups.map(({ label, completed, percentage }) => ({ label, completed, percentage }))).toEqual([
      { label: 'Floresta', completed: 1, percentage: 33 },
      { label: 'Castelo', completed: 1, percentage: 100 },
      { label: 'Deserto', completed: 0, percentage: 0 },
    ])
  })

  it('keeps missions with no chapter and trims grouping whitespace without losing records', () => {
    const groups = getMissionChapters([
      mission('one', null, 0),
      mission('two', '', 1),
      mission('three', '  ', 2),
      mission('four', ' Ato I ', 3),
      mission('five', 'Ato I', 4),
      mission('six', 'Sem capítulo', 5),
    ])

    expect(groups.map((group) => [group.key, group.missions.length])).toEqual([['', 3], ['Ato I', 2], ['Sem capítulo', 1]])
    expect(groups[0].label).toBe('Sem capítulo')
    expect(groups.flatMap((group) => group.missions)).toHaveLength(6)
  })

  it('updates groups and progress when missions are completed or moved to another chapter', () => {
    const initial = [mission('one', 'Ato I', 0), mission('two', 'Ato II', 1, 'completed')]
    expect(getMissionChapters(initial).map((group) => group.percentage)).toEqual([0, 100])

    const updated = initial.map((item) => ({ ...item, chapter: 'Ato II', status: 'completed' as const }))
    const groups = getMissionChapters(updated)
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ label: 'Ato II', completed: 2, percentage: 100 })
    expect(groups[0].missions).toHaveLength(2)
    expect(getMissionChapters(updated.slice(1))[0].missions).toHaveLength(1)
  })

  it('returns no chapter groups for games without missions', () => {
    expect(getMissionChapters([])).toEqual([])
  })

  it('groups every mission type in category order while keeping the saved mission order', () => {
    const missions = [
      mission('side-two', 'Ato I', 60, 'completed', 'side'),
      mission('other', 'Ato I', 0, 'pending', 'other'),
      mission('collectible', 'Ato I', 10, 'pending', 'collectible'),
      mission('side-one', 'Ato I', 20, 'pending', 'side'),
      mission('achievement', 'Ato I', 30, 'pending', 'achievement'),
      mission('main', 'Ato I', 40),
      mission('challenge', 'Ato I', 50, 'pending', 'challenge'),
    ]
    const original = structuredClone(missions)
    const [chapter] = getMissionChapters(Object.freeze(missions))

    expect(chapter.categories.map((group) => group.category)).toEqual(['main', 'side', 'challenge', 'collectible', 'achievement', 'other'])
    expect(chapter.categories.map((group) => group.missions.map((item) => item.id))).toEqual([
      ['main'], ['side-one', 'side-two'], ['challenge'], ['collectible'], ['achievement'], ['other'],
    ])
    expect(chapter.categories[1]).toMatchObject({ label: 'Missões secundárias', completed: 1, total: 2 })
    expect(chapter.categories.flatMap((group) => group.missions)).toHaveLength(missions.length)
    expect(missions).toEqual(original)
  })

  it('keeps categories local to each chapter and omits empty groups', () => {
    const chapters = getMissionChapters([
      mission('first-main', 'Ato I', 0, 'completed'),
      mission('first-side', 'Ato I', 1, 'pending', 'side'),
      mission('second-side', 'Ato II', 2, 'completed', 'side'),
      mission('unchaptered', null, 3, 'pending', 'collectible'),
    ])

    expect(chapters.map((chapter) => chapter.categories.map((group) => group.missions.map((item) => item.id)))).toEqual([
      [['first-main'], ['first-side']], [['second-side']], [['unchaptered']],
    ])
    expect(chapters.map((chapter) => chapter.percentage)).toEqual([50, 100, 0])
  })

  it('moves a mission to its edited category without changing chapter progress', () => {
    const missions = [mission('one', 'Ato I', 0, 'completed'), mission('two', 'Ato I', 1, 'pending', 'side')]
    const [before] = getMissionChapters(missions)
    const [after] = getMissionChapters(missions.map((item) => ({ ...item, category: 'side' as const })))

    expect(before.categories).toHaveLength(2)
    expect(after.categories).toHaveLength(1)
    expect(after.categories[0]).toMatchObject({ category: 'side', total: 2, completed: 1 })
    expect(after.percentage).toBe(before.percentage)
  })
})
