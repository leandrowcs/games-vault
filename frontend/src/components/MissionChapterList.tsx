import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import type { Mission } from '../types/game'
import type { MissionChapter } from '../utils/missionChapters'
import { MissionCategoryIcon } from './MissionCategoryIcon'

interface MissionChapterListProps {
  chapters: readonly MissionChapter[]
  renderMission: (mission: Mission, index: number, missions: readonly Mission[]) => ReactNode
}

export function MissionChapterList({ chapters, renderMission }: MissionChapterListProps) {
  const id = useId()
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(() => new Set())
  const allExpanded = chapters.every((chapter) => expandedChapters.has(chapter.key))
  const allCollapsed = chapters.every((chapter) => !expandedChapters.has(chapter.key))

  function toggleChapter(key: string) {
    setExpandedChapters((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <div className="mission-chapters">
      <div className="mission-chapter-actions">
        <button className="text-button" type="button" disabled={allExpanded} onClick={() => setExpandedChapters(new Set(chapters.map((chapter) => chapter.key)))}>Expandir todos</button>
        <button className="text-button" type="button" disabled={allCollapsed} onClick={() => setExpandedChapters(new Set())}>Recolher todos</button>
      </div>
      {chapters.map((chapter) => {
        const expanded = expandedChapters.has(chapter.key)
        const chapterId = `${id}-${encodeURIComponent(chapter.key)}`
        return (
          <section className="mission-chapter" key={chapter.key} aria-labelledby={`${chapterId}-heading`}>
            <h4 id={`${chapterId}-heading`}>
              <button
                className="mission-chapter-toggle"
                type="button"
                aria-expanded={expanded}
                aria-controls={`${chapterId}-missions`}
                onClick={() => toggleChapter(chapter.key)}
              >
                <ChevronDown size={16} aria-hidden="true" />
                <span>{chapter.label}</span>
              </button>
            </h4>
            <div className="mission-chapter-progress">
              <div className="mission-chapter-count"><span>{chapter.completed}/{chapter.missions.length} concluídas</span><strong>{chapter.percentage}%</strong></div>
              <div className="progress-track" role="progressbar" aria-label={`Progresso de ${chapter.label}`} aria-valuenow={chapter.percentage} aria-valuemin={0} aria-valuemax={100} aria-valuetext={`${chapter.completed} de ${chapter.missions.length} missões concluídas`}>
                <span style={{ width: `${chapter.percentage}%` }} />
              </div>
            </div>
            <div className="mission-chapter-categories" id={`${chapterId}-missions`} hidden={!expanded}>
              {chapter.categories.map((category) => (
                <section className="mission-chapter-category" key={category.category} aria-labelledby={`${chapterId}-${category.category}-heading`}>
                  <div className="mission-chapter-category-heading">
                    <h5 className="category-label" id={`${chapterId}-${category.category}-heading`}><MissionCategoryIcon category={category.category} /><span>{category.label}</span></h5>
                    <span>{category.completed}/{category.total} concluídas</span>
                  </div>
                  <ul className="mission-list" aria-label={`${category.label} — ${chapter.label}`}>
                    {category.missions.map((mission, index) => renderMission(mission, index, category.missions))}
                  </ul>
                </section>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
