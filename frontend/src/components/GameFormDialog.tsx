import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { firebaseAuth } from '../lib/firebase'
import { catalogPlatforms, searchIgdbGames, type CatalogGame, type CatalogPlatform } from '../services/igdb'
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
  const [providerId, setProviderId] = useState<string | null>(null)
  const [coverUrl, setCoverUrl] = useState<string | null>(null)
  const [status, setStatus] = useState<GameStatus>('playing')
  const [manualProgress, setManualProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogPlatform, setCatalogPlatform] = useState<CatalogPlatform | 'all'>('all')
  const [catalogResults, setCatalogResults] = useState<CatalogGame[]>([])
  const [catalogError, setCatalogError] = useState<string | null>(null)
  const [catalogBusy, setCatalogBusy] = useState(false)
  const [catalogSearched, setCatalogSearched] = useState(false)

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
      providerId,
      coverUrl,
      platforms: platformList,
      status,
      startedAt: status === 'playing' ? new Date().toISOString().slice(0, 10) : null,
      completedAt: status === 'completed' ? new Date().toISOString().slice(0, 10) : null,
      manualProgress,
      notes: '',
    })
  }

  async function handleCatalogSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = catalogQuery.trim()
    if (query.length < 2) {
      setCatalogError('Digite pelo menos 2 caracteres para pesquisar.')
      return
    }

    const user = firebaseAuth?.currentUser
    if (!user) {
      setCatalogError('Entre com sua conta Google para pesquisar no catálogo.')
      return
    }

    setCatalogBusy(true)
    setCatalogError(null)
    setCatalogResults([])
    setCatalogSearched(false)
    try {
      const idToken = await user.getIdToken()
      setCatalogResults(await searchIgdbGames(query, idToken, catalogPlatform === 'all' ? undefined : catalogPlatform))
      setCatalogSearched(true)
    } catch (cause) {
      setCatalogError(cause instanceof Error ? cause.message : 'Não foi possível pesquisar no catálogo IGDB.')
    } finally {
      setCatalogBusy(false)
    }
  }

  function selectCatalogGame(game: CatalogGame) {
    setTitle(game.title)
    setPlatforms(game.platforms.join(', '))
    setProviderId(game.providerId)
    setCoverUrl(game.coverUrl)
    setCatalogQuery(game.title)
    setCatalogResults([])
    setCatalogSearched(false)
    setCatalogError(null)
  }

  return (
    <dialog className="app-dialog" ref={dialogRef} onCancel={onClose} onClose={onClose} aria-labelledby="new-game-heading">
      <div className="dialog-header">
        <div>
          <p className="eyebrow">ADICIONAR À BIBLIOTECA</p>
          <h2 id="new-game-heading">Novo jogo</h2>
          <p>Pesquise no catálogo para preencher os dados ou cadastre manualmente.</p>
        </div>
        <button className="icon-button" onClick={onClose} type="button" aria-label="Fechar"><X size={16} /></button>
      </div>
      <section className="catalog-search" aria-label="Busca de jogos no catálogo IGDB">
        <form className="catalog-search-form" onSubmit={handleCatalogSearch}>
          <label className="form-field">
            Buscar jogo
            <input
              autoFocus
              maxLength={80}
              value={catalogQuery}
              onChange={(event) => setCatalogQuery(event.target.value)}
              placeholder="Ex.: Hollow Knight"
              type="search"
            />
          </label>
          <label className="form-field">
            Plataforma
            <select
              value={catalogPlatform}
              onChange={(event) => setCatalogPlatform(event.target.value as CatalogPlatform | 'all')}
            >
              <option value="all">Todas</option>
              {catalogPlatforms.map((platform) => (
                <option key={platform.id} value={platform.id}>{platform.label}</option>
              ))}
            </select>
          </label>
          <button className="button button-ghost" disabled={catalogBusy} type="submit">
            {catalogBusy ? 'Buscando…' : 'Buscar'}
          </button>
        </form>
        <p className="catalog-search-note">Até 30 resultados. Filtre pela plataforma para encontrar a versão desejada. Metadados e capas: IGDB.</p>
        {catalogError && <p className="catalog-message" role="alert">{catalogError}</p>}
        {catalogSearched && catalogResults.length === 0 && (
          <p className="catalog-message" role="status">Nenhum resultado encontrado. Você pode preencher os dados manualmente.</p>
        )}
        {catalogResults.length > 0 && (
          <ul className="catalog-results" aria-label="Resultados da busca">
            {catalogResults.map((game) => (
              <li key={game.providerId}>
                <button className="catalog-result" onClick={() => selectCatalogGame(game)} type="button">
                  {game.coverUrl && <img src={game.coverUrl} alt="" loading="lazy" />}
                  <span className="catalog-result-info">
                    <span className="catalog-result-title">{game.title}</span>
                    <span className="catalog-result-platforms">{game.platforms.join(' · ') || 'Plataforma não informada'}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <form className="dialog-form" onSubmit={handleSubmit}>
        <label className="form-field">
          Nome do jogo
          <input
            maxLength={160}
            value={title}
            onChange={(event) => {
              setTitle(event.target.value)
              setProviderId(null)
              setCoverUrl(null)
            }}
            placeholder="Ex.: Hollow Knight"
            required
          />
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
