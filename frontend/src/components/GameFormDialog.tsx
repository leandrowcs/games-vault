import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { firebaseAuth } from '../lib/firebase'
import { searchIgdbGames, type CatalogGame } from '../services/igdb'
import type { GameDraft, GameStatus } from '../types/game'
import { gameStatuses } from '../types/game'

const manualPlatformOptions = [
  'PC',
  'PlayStation 5',
  'PlayStation 4',
  'Nintendo Switch 2',
  'Nintendo Switch',
  'Xbox Series X|S',
  'Xbox One',
]

const searchPlatformOptions = [
  'PC (Microsoft Windows)',
  'Mac',
  'Linux',
  'PlayStation 5',
  'PlayStation 4',
  'PlayStation 3',
  'Nintendo Switch 2',
  'Nintendo Switch',
  'Xbox Series X|S',
  'Xbox One',
  'Xbox 360',
]

interface GameFormDialogProps {
  busy: boolean
  initialGame?: CatalogGame | null
  onClose: () => void
  onSave: (draft: GameDraft) => Promise<void>
}

export function GameFormDialog({ busy, initialGame = null, onClose, onSave }: GameFormDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [title, setTitle] = useState(initialGame?.title ?? '')
  const [platformOptions, setPlatformOptions] = useState<string[]>(
    initialGame?.platforms.length ? initialGame.platforms : manualPlatformOptions,
  )
  const [platforms, setPlatforms] = useState<string[]>(initialGame?.platforms ?? [])
  const [providerId, setProviderId] = useState<string | null>(initialGame?.providerId ?? null)
  const [coverUrl, setCoverUrl] = useState<string | null>(initialGame?.coverUrl ?? null)
  const [status, setStatus] = useState<GameStatus>('playing')
  const [manualProgress, setManualProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [catalogQuery, setCatalogQuery] = useState('')
  const [catalogPlatform, setCatalogPlatform] = useState('')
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
    if (platforms.length === 0) {
      setError('Selecione pelo menos uma plataforma.')
      return
    }
    setError(null)
    await onSave({
      title: title.trim(),
      providerId,
      coverUrl,
      platforms,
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
      const results = catalogPlatform
        ? await searchIgdbGames(query, idToken, catalogPlatform)
        : await searchIgdbGames(query, idToken)
      setCatalogResults(results)
      setCatalogSearched(true)
    } catch (cause) {
      setCatalogError(cause instanceof Error ? cause.message : 'Não foi possível pesquisar no catálogo IGDB.')
    } finally {
      setCatalogBusy(false)
    }
  }

  function selectCatalogGame(game: CatalogGame) {
    setTitle(game.title)
    setPlatformOptions(game.platforms.length > 0 ? game.platforms : manualPlatformOptions)
    setPlatforms(game.platforms)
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
          <label className="form-field catalog-platform-field">
            Plataforma
            <select value={catalogPlatform} onChange={(event) => setCatalogPlatform(event.target.value)}>
              <option value="">Todas</option>
              {searchPlatformOptions.map((platform) => (
                <option key={platform} value={platform}>{platform}</option>
              ))}
            </select>
          </label>
          <button className="button button-ghost" disabled={catalogBusy} type="submit">
            {catalogBusy ? 'Buscando…' : 'Buscar'}
          </button>
        </form>
        <p className="catalog-search-note">A busca não exige título exato; exibe até 15 resultados. Metadados e capas: IGDB.</p>
        {catalogError && <p className="catalog-message" role="alert">{catalogError}</p>}
        {catalogSearched && catalogResults.length === 0 && (
          <p className="catalog-message" role="status">Nenhum resultado encontrado. Você pode preencher os dados manualmente.</p>
        )}
        {catalogResults.length > 0 && (
          <ul className="catalog-results" aria-label={`Resultados da busca (${catalogResults.length})`}>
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
        <fieldset className="platform-picker">
          <legend>Plataformas</legend>
          <div className="platform-checkboxes">
            {platformOptions.map((platform) => {
              const checked = platforms.includes(platform)
              return (
                <label className="platform-checkbox" key={platform}>
                  <input
                    checked={checked}
                    disabled={checked && platforms.length === 1}
                    onChange={(event) => {
                      setPlatforms((current) => event.target.checked
                        ? [...current, platform]
                        : current.filter((selected) => selected !== platform))
                      setError(null)
                    }}
                    type="checkbox"
                  />
                  <span>{platform}</span>
                </label>
              )
            })}
          </div>
          <span className="form-help">Selecione pelo menos uma plataforma.</span>
        </fieldset>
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
