import { useEffect, useRef } from 'react'
import type { Mission, MissionDraft } from '../types/game'
import { getMissionKey, selectNewMissions } from '../utils/missionIdentity'
import { getCategoryProgress } from '../utils/progress'
import { MissionCategoryIcon } from './MissionCategoryIcon'

interface MissionImportConfirmationProps {
  gameTitle: string
  drafts: readonly MissionDraft[]
  existing: readonly Mission[]
  busy: boolean
  error: string | null
  onCancel: () => void
  onConfirm: (missions: MissionDraft[], skipped: number) => void
}

export function MissionImportConfirmation({ gameTitle, drafts, existing, busy, error, onCancel, onConfirm }: MissionImportConfirmationProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const { missions, skipped } = selectNewMissions(drafts, existing)
  const categories = getCategoryProgress(missions)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  return (
    <dialog
      className="app-dialog mission-import-confirmation"
      ref={dialogRef}
      aria-labelledby="mission-import-confirm-heading"
      aria-describedby="mission-import-confirm-description"
      aria-busy={busy}
      onCancel={(event) => { event.preventDefault(); if (!busy) onCancel() }}
      onClose={() => { if (!busy) onCancel() }}
    >
      <div className="dialog-header">
        <div>
          <h2 id="mission-import-confirm-heading">Confirmar importação</h2>
          <p>{gameTitle}</p>
        </div>
      </div>
      <div className="mission-import-confirm-body">
        <p id="mission-import-confirm-description">
          {missions.length > 0
            ? `${missions.length} novas missões serão adicionadas nas categorias abaixo. Confirme para salvar.`
            : 'Todas as missões desta lista já estão cadastradas. Não há novas missões para importar.'}
        </p>
        {skipped > 0 && <p>{skipped} missões já existentes serão ignoradas. Suas categorias e seu progresso serão mantidos.</p>}
        {categories.length > 0 && (
          <ul className="mission-import-category-summary" aria-label="Categorias da importação">
            {categories.map((category) => (
              <li key={category.category}>
                <span className="category-label"><MissionCategoryIcon category={category.category} /><span>{category.label}</span></span>
                <strong>{category.total}</strong>
              </li>
            ))}
          </ul>
        )}
        {missions.length > 0 && (
          <details className="mission-import-preview">
            <summary>Ver missões que serão adicionadas</summary>
            <ul>
              {missions.map((mission) => (
                <li key={getMissionKey(mission)}><strong>{mission.title}</strong><span>{mission.chapter || 'Sem capítulo'}</span></li>
              ))}
            </ul>
          </details>
        )}
        {error && <p className="catalog-message" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="button button-ghost" type="button" disabled={busy} onClick={onCancel}>{missions.length > 0 ? 'Cancelar' : 'Voltar'}</button>
          <button className="button button-primary" type="button" disabled={busy || missions.length === 0} onClick={() => onConfirm(missions, skipped)}>
            {busy ? 'Importando…' : 'Confirmar importação'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
