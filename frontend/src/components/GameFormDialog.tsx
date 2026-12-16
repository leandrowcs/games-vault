import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import type { GameDraft, GameStatus } from '../types/game'
import { gameStatuses } from '../types/game'

interface GameFormDialogProps {
  busy: boolean
  onClose: () => void
  onSave: (draft: GameDraft) => Promise<void>
}

export function GameFormDialog({ busy, onClose, onSave }: GameFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState('')
  const [platforms, setPlatforms] = useState('')
  const [status, setStatus] = useState<GameStatus>('playing')
  const [manualProgress, setManualProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const platformList = platforms.split(',').map((platform) => platform.trim()).filter(Boolean)
    if (platformList.length > 10) {
      setError('Informe no máximo 10 plataformas.')
      return
    }
    setError(null)
    await onSave({
      title: title.trim(),
      providerId: null,
      coverUrl: null,
      platforms: platformList,
      status,
      startedAt: status === 'playing' ? new Date().toISOString().slice(0, 10) : null,
      completedAt: status === 'completed' ? new Date().toISOString().slice(0, 10) : null,
      manualProgress,
      notes: '',
    })
  }

  return (
    <dialog className="app-dialog" ref={dialogRef} onCancel={onClose} onClose={onClose} aria-labelledby="new-game-heading">
      <div className="dialog-header">
        <div>
          <p className="eyebrow">ADICIONAR À BIBLIOTECA</p>
          <h2 id="new-game-heading">Novo jogo</h2>
          <p>O catálogo externo será conectado em uma próxima etapa. Você pode cadastrar manualmente.</p>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="Fechar"><X size={16} /></button>
      </div>
      <form className="dialog-form" onSubmit={handleSubmit}>
        <label className="form-field">
          Nome do jogo
          <input autoFocus maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Ex.: Hollow Knight" required />
        </label>
        <label className="form-field">
          Plataforma
          <input maxLength={120} value={platforms} onChange={(event) => setPlatforms(event.target.value)} placeholder="Ex.: PC, Nintendo Switch" />
          <span className="form-help">Separe várias plataformas por vírgula.</span>
        </label>
        <label className="form-field">
          Estado
          <select value={status} onChange={(event) => setStatus(event.target.value as GameStatus)}>
            {gameStatuses.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <label className="form-field">
          Progresso manual
          <input type="number" min={0} max={100} value={manualProgress} onChange={(event) => setManualProgress(Math.min(100, Math.max(0, Number(event.target.value) || 0)))} />
        </label>
        {error && <div className="inline-alert" role="alert">{error}</div>}
        <div className="dialog-actions">
          <button className="button button-ghost" onClick={onClose} type="button">Cancelar</button>
          <button className="button button-primary" disabled={busy} type="submit">{busy ? 'Salvando…' : 'Adicionar jogo'}</button>
        </div>
      </form>
    </dialog>
  )
}
