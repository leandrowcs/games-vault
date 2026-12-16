import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ExternalLink, Plus, Trash2, X } from 'lucide-react'
import { addMission, removeMission, updateMission } from '../services/gameRepository'
import type { Game, GameStatus, Mission } from '../types/game'
import { gameStatuses } from '../types/game'
import { getProgress } from '../utils/progress'

interface GameDetailsDialogProps {
  game: Game
  uid: string
  onClose: () => void
  onUpdate: (gameId: string, changes: { status?: GameStatus; manualProgress?: number; notes?: string; startedAt?: string | null; completedAt?: string | null }) => Promise<void>
  onError: (message: string) => void
}

export function GameDetailsDialog({ game, uid, onClose, onUpdate, onError }: GameDetailsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [status, setStatus] = useState(game.status)
  const [manualProgress, setManualProgress] = useState(game.manualProgress)
  const [notes, setNotes] = useState(game.notes)
  const [missionTitle, setMissionTitle] = useState('')
  const [missionChapter, setMissionChapter] = useState('')
  const [missionUrl, setMissionUrl] = useState('')
  const [editingMission, setEditingMission] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  const progress = getProgress(game.missions, manualProgress)
  const completedCount = game.missions.filter((mission) => mission.status === 'completed').length

  async function saveGameDetails() {
    setSaving(true)
    await onUpdate(game.id, {
      status,
      manualProgress,
      notes,
      startedAt: status === 'playing' && !game.startedAt ? new Date().toISOString().slice(0, 10) : game.startedAt,
      completedAt: status === 'completed' && !game.completedAt ? new Date().toISOString().slice(0, 10) : game.completedAt,
    })
    setSaving(false)
  }

  async function handleAddMission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const title = missionTitle.trim()
    if (!title) return
    const referenceUrl = safeHttpsUrl(missionUrl)
    if (missionUrl.trim() && !referenceUrl) {
      onError('O link da missão deve começar com https://')
      return
    }
    setSaving(true)
    try {
      await addMission(uid, game.id, {
        title,
        chapter: missionChapter.trim() || null,
        sortOrder: game.missions.reduce((maximum, mission) => Math.max(maximum, mission.sortOrder), -1000) + 1000,
        status: 'pending',
        referenceUrl,
      })
      setMissionTitle('')
      setMissionChapter('')
      setMissionUrl('')
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível adicionar a missão.')
    } finally {
      setSaving(false)
    }
  }

  async function changeMission(mission: Mission, changes: Parameters<typeof updateMission>[3]) {
    try {
      await updateMission(uid, game.id, mission.id, changes)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível atualizar a missão.')
    }
  }

  async function handleDeleteMission(mission: Mission) {
    try {
      await removeMission(uid, game.id, mission.id)
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível remover a missão.')
    }
  }

  async function moveMission(mission: Mission, direction: -1 | 1) {
    const sorted = [...game.missions].sort((a, b) => a.sortOrder - b.sortOrder)
    const currentIndex = sorted.findIndex((item) => item.id === mission.id)
    const neighbor = sorted[currentIndex + direction]
    if (!neighbor) return
    await Promise.all([
      changeMission(mission, { sortOrder: neighbor.sortOrder }),
      changeMission(neighbor, { sortOrder: mission.sortOrder }),
    ])
  }

  async function handleMissionEdit(event: FormEvent<HTMLFormElement>, mission: Mission) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const title = String(formData.get('title') ?? '').trim()
    const chapter = String(formData.get('chapter') ?? '').trim()
    const rawUrl = String(formData.get('referenceUrl') ?? '').trim()
    const referenceUrl = safeHttpsUrl(rawUrl)
    if (!title) return
    if (rawUrl && !referenceUrl) {
      onError('O link da missão deve começar com https://')
      return
    }
    await changeMission(mission, { title, chapter: chapter || null, referenceUrl })
    setEditingMission(null)
  }

  return (
    <dialog className="app-dialog detail-dialog" ref={dialogRef} onCancel={onClose} onClose={onClose} aria-labelledby="game-detail-heading">
      <div className="dialog-header">
        <div>
          <p className="eyebrow">DETALHES DO JOGO</p>
          <h2 id="game-detail-heading">{game.title}</h2>
          <p>{game.platforms.join(' · ') || 'Plataforma não informada'}</p>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="Fechar"><X size={16} /></button>
      </div>

      <div className="game-detail">
        <div className="detail-progress">
          <div className="progress-track" role="progressbar" aria-label={`Progresso de ${game.title}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${progress}%` }} />
          </div>
          <strong>{progress}%</strong>
        </div>

        <div className="detail-toolbar">
          <label className="form-field">
            Estado
            <select value={status} onChange={(event) => setStatus(event.target.value as GameStatus)}>
              {gameStatuses.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <div className="form-field">
            Missões
            <span className="mission-caption">{completedCount} de {game.missions.length} concluídas</span>
          </div>
        </div>

        {game.missions.length === 0 && (
          <div className="manual-progress">
            <label className="form-field" htmlFor="manual-progress">
              Progresso manual <output htmlFor="manual-progress">{manualProgress}%</output>
              <input id="manual-progress" type="range" min={0} max={100} value={manualProgress} onChange={(event) => setManualProgress(Math.min(100, Math.max(0, Number(event.target.value) || 0)))} />
            </label>
          </div>
        )}

        <div className="mission-heading">
          <h3>Missões</h3>
          <span>{game.missions.length === 0 ? 'Adicione missões para calcular o progresso' : `${game.missions.length} no total`}</span>
        </div>
        {game.missions.length > 0 && (
          <ul className="mission-list">
            {[...game.missions].sort((a, b) => a.sortOrder - b.sortOrder).map((mission, index, list) => (
              <li className={mission.status === 'completed' ? 'mission-row completed' : 'mission-row'} key={mission.id}>
                {editingMission === mission.id ? (
                  <form className="mission-copy mission-edit-form" onSubmit={(event) => handleMissionEdit(event, mission)}>
                    <input name="title" defaultValue={mission.title} aria-label="Nome da missão" maxLength={160} required />
                    <input name="chapter" defaultValue={mission.chapter ?? ''} aria-label="Capítulo ou região" maxLength={120} placeholder="Capítulo ou região" />
                    <input name="referenceUrl" defaultValue={mission.referenceUrl ?? ''} aria-label="Link externo" type="url" placeholder="https://" />
                    <button className="text-button" type="submit">Salvar</button>
                  </form>
                ) : (
                  <>
                    <input
                      className="mission-check"
                      type="checkbox"
                      checked={mission.status === 'completed'}
                      onChange={(event) => void changeMission(mission, { status: event.target.checked ? 'completed' : 'pending' })}
                      aria-label={`Marcar ${mission.title} como ${mission.status === 'completed' ? 'pendente' : 'concluída'}`}
                    />
                    <span className="mission-copy">
                      <span className="mission-name">{mission.title}</span>
                      {mission.chapter && <span className="mission-caption">{mission.chapter}</span>}
                      {mission.referenceUrl && (
                        <a className="reference-link" href={mission.referenceUrl} target="_blank" rel="noopener noreferrer">
                          Abrir guia externo <ExternalLink size={11} />
                        </a>
                      )}
                    </span>
                    <span className="mission-row-actions">
                      <button className="icon-button" disabled={index === 0} onClick={() => void moveMission(mission, -1)} type="button" aria-label={`Mover ${mission.title} para cima`}>↑</button>
                      <button className="icon-button" disabled={index === list.length - 1} onClick={() => void moveMission(mission, 1)} type="button" aria-label={`Mover ${mission.title} para baixo`}>↓</button>
                      <button className="icon-button" onClick={() => setEditingMission(mission.id)} type="button" aria-label={`Editar ${mission.title}`}>✎</button>
                      <button className="icon-button" onClick={() => void handleDeleteMission(mission)} type="button" aria-label={`Excluir ${mission.title}`}><Trash2 size={12} /></button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}

        <form className="mission-add" onSubmit={handleAddMission}>
          <div className="mission-add-fields">
            <label className="form-field">
              <span className="sr-only">Nome da nova missão</span>
              <input maxLength={160} value={missionTitle} onChange={(event) => setMissionTitle(event.target.value)} placeholder="Adicionar missão..." required />
            </label>
            <label className="form-field">
              <span className="sr-only">Capítulo ou região</span>
              <input maxLength={120} value={missionChapter} onChange={(event) => setMissionChapter(event.target.value)} placeholder="Capítulo / região" />
            </label>
          </div>
          <label className="form-field">
            <span className="sr-only">Link de guia externo (opcional)</span>
            <input type="url" maxLength={2048} value={missionUrl} onChange={(event) => setMissionUrl(event.target.value)} placeholder="Link de guia externo (https://)" />
          </label>
          <button className="button button-secondary" disabled={saving} type="submit"><Plus size={14} /> Adicionar missão</button>
        </form>

        <label className="form-field notes-field">
          Notas
          <textarea maxLength={10000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Anotações pessoais sobre este jogo..." />
        </label>
        <button className="button button-primary detail-save" disabled={saving} onClick={() => void saveGameDetails()} type="button">
          {saving ? 'Salvando…' : 'Salvar detalhes'}
        </button>
      </div>
    </dialog>
  )
}

function safeHttpsUrl(value: string): string | null {
  if (!value.trim()) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password && url.toString().length <= 2048
      ? url.toString()
      : null
  } catch {
    return null
  }
}
