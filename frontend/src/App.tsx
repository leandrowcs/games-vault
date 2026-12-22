import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Download, Gamepad2, LibraryBig, LogOut, Plus, Search, ShieldCheck } from 'lucide-react'
import { signOut } from 'firebase/auth'
import { firebaseAuth, isFirebaseConfigured } from './lib/firebase'
import { useAuth } from './hooks/useAuth'
import { useLibrary } from './hooks/useLibrary'
import { createGame, updateGame } from './services/gameRepository'
import type { Game, GameDraft, GameStatus } from './types/game'
import { gameStatuses } from './types/game'
import { getMainMissions, getProgress } from './utils/progress'
import { groupGamesByStatus } from './utils/libraryGrouping'
import { createLibraryBackup } from './utils/libraryBackup'
import { getPlatformBrand } from './utils/platformBrand'
import { GameDetailsDialog } from './components/GameDetailsDialog'
import { GameFormDialog } from './components/GameFormDialog'
import { GameArtwork } from './components/GameArtwork'
import { PlatformTags } from './components/PlatformTags'
import { SignInScreen } from './components/SignInScreen'
import { WelcomeDecoration } from './components/WelcomeDecoration'
import { discoverIgdbGames, type DiscoverGame, type DiscoverMode } from './services/igdb'
import './App.css'

type View = 'overview' | 'library'
type StatusFilter = GameStatus | 'all'

function App() {
  const { user, loading: authLoading, error: authError } = useAuth()
  const [view, setView] = useState<View>('overview')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [showAddGame, setShowAddGame] = useState(false)
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [discoveryMode, setDiscoveryMode] = useState<DiscoverMode>('trending')
  const [discoveryGames, setDiscoveryGames] = useState<Record<DiscoverMode, DiscoverGame[]>>({
    trending: [],
    rated: [],
    releases: [],
  })
  const [discoveryLoaded, setDiscoveryLoaded] = useState<Record<DiscoverMode, boolean>>({
    trending: false,
    rated: false,
    releases: false,
  })
  const [discoveryAttempt, setDiscoveryAttempt] = useState(0)
  const [discoveryLoading, setDiscoveryLoading] = useState(false)
  const [discoveryError, setDiscoveryError] = useState<string | null>(null)
  const [initialCatalogGame, setInitialCatalogGame] = useState<DiscoverGame | null>(null)
  const library = useLibrary(user?.uid ?? null)

  useEffect(() => {
    if (!user || view !== 'overview') return
    if (discoveryLoaded[discoveryMode]) {
      return
    }

    let cancelled = false
    async function loadDiscoveries() {
      setDiscoveryLoading(true)
      setDiscoveryError(null)
      try {
        const idToken = await firebaseAuth!.currentUser!.getIdToken()
        const games = await discoverIgdbGames(discoveryMode, idToken)
        if (!cancelled) {
          setDiscoveryGames((current) => ({ ...current, [discoveryMode]: games }))
          setDiscoveryLoaded((current) => ({ ...current, [discoveryMode]: true }))
        }
      } catch (error) {
        if (!cancelled) {
          setDiscoveryError(error instanceof Error ? error.message : 'Não foi possível carregar os destaques.')
        }
      } finally {
        if (!cancelled) setDiscoveryLoading(false)
      }
    }
    void loadDiscoveries()
    return () => {
      cancelled = true
    }
  }, [discoveryAttempt, discoveryLoaded, discoveryMode, user, view])

  function selectDiscoveryMode(mode: DiscoverMode) {
    setDiscoveryMode(mode)
    setDiscoveryLoading(!discoveryLoaded[mode])
    setDiscoveryError(null)
  }

  const filteredGames = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return library.games.filter((game) => {
      const matchesStatus = filter === 'all' || game.status === filter
      const matchesQuery =
        !normalizedQuery ||
        game.title.toLocaleLowerCase().includes(normalizedQuery) ||
        game.platforms.some((platform) => platform.toLocaleLowerCase().includes(normalizedQuery))
      return matchesStatus && matchesQuery
    })
  }, [filter, library.games, query])

  const libraryGroups = useMemo(() => groupGamesByStatus(filteredGames), [filteredGames])

  const selectedGame = library.games.find((game) => game.id === selectedGameId) ?? null
  const playingGames = library.games.filter((game) => game.status === 'playing')
  const completedGames = library.games.filter((game) => game.status === 'completed')
  const averageProgress =
    library.games.length === 0
      ? 0
      : Math.round(
          library.games.reduce(
            (total, game) => total + getProgress(getMainMissions(game.missions), game.manualProgress),
            0,
          ) / library.games.length,
        )

  async function handleAddGame(draft: GameDraft) {
    if (!user) return
    setSaving(true)
    setActionError(null)
    try {
      const gameId = await createGame(user.uid, draft)
      setShowAddGame(false)
      setInitialCatalogGame(null)
      setSelectedGameId(gameId)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível salvar o jogo.')
    } finally {
      setSaving(false)
    }
  }

  async function handleUpdateGame(gameId: string, changes: Partial<GameDraft>) {
    if (!user) return
    setActionError(null)
    try {
      await updateGame(user.uid, gameId, changes)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível atualizar o jogo.')
    }
  }

  async function handleSignOut() {
    if (!firebaseAuth) return
    try {
      await signOut(firebaseAuth)
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Não foi possível sair da conta.')
    }
  }

  function handleExport() {
    const backup = createLibraryBackup(library.games)
    const file = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `games-vault-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  if (!isFirebaseConfigured) return <FirebaseSetupScreen />
  if (authLoading) return <LoadingScreen label="Conectando à sua conta…" />
  if (!user) return <SignInScreen initialError={authError} />

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#inicio" aria-label="Games Vault início">
          <img className="brand-image" src="/games-vault-logo.svg" alt="" />
          <span>GAMES<span className="brand-light">VAULT</span></span>
        </a>

        <div className="sidebar-label">MENU</div>
        <nav className="main-nav" aria-label="Navegação principal">
          <button
            className={view === 'overview' ? 'nav-item active' : 'nav-item'}
            onClick={() => setView('overview')}
            type="button"
          >
            <Gamepad2 size={18} />
            <span>Visão geral</span>
          </button>
          <button
            className={view === 'library' ? 'nav-item active' : 'nav-item'}
            onClick={() => setView('library')}
            type="button"
          >
            <LibraryBig size={18} />
            <span>Minha biblioteca</span>
            <span className="nav-count">{library.games.length}</span>
          </button>
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-tip">
          <span className="tip-icon"><ShieldCheck size={16} /></span>
          <p>Seu progresso é privado e salvo na sua conta.</p>
        </div>
        <button className="account-button" onClick={handleSignOut} type="button">
          <span className="avatar">{(user.email?.[0] ?? 'J').toUpperCase()}</span>
          <span className="account-copy">
            <strong>{user.displayName || user.email}</strong>
            <small>Sair da conta</small>
          </span>
          <LogOut size={16} />
        </button>
      </aside>

      <main className={view === 'overview' ? 'main-content overview-main' : 'main-content'} id="inicio">
        <header className="topbar">
          <div className="breadcrumb">
            <img className="topbar-logo" src="/games-vault-logo.svg" alt="" />
            <span>Games Vault</span>
            <span className="breadcrumb-divider">/</span>
            {view === 'overview' ? 'Visão geral' : 'Biblioteca'}
          </div>
          <div className="topbar-actions">
            <span className={library.pendingWrites ? 'sync-status pending' : 'sync-status'} aria-live="polite">
              <span className="sync-dot" />
              {library.pendingWrites ? 'Sincronizando' : library.fromCache ? 'Cache local' : 'Sincronizado'}
            </span>
            <button className="button button-ghost button-small export-button" onClick={handleExport} type="button" disabled={library.loading}>
              <Download size={15} /> Exportar
            </button>
            <button className="button button-primary button-small" onClick={() => setShowAddGame(true)} type="button">
              <Plus size={16} /> Adicionar jogo
            </button>
          </div>
        </header>

        <div className={view === 'overview' ? 'page-content overview-page' : 'page-content'}>
          <section className="welcome-row">
            <div>
              <p className="eyebrow">SEU ESPAÇO DE JOGO</p>
              <h1>{view === 'overview' ? 'Sua jornada, em um só lugar.' : 'Minha biblioteca'}</h1>
            </div>
            <WelcomeDecoration />
          </section>

          {actionError && (
            <div className="inline-alert" role="alert">
              <span>{actionError}</span>
              <button onClick={() => setActionError(null)} type="button" aria-label="Fechar mensagem">×</button>
            </div>
          )}
          {library.error && <div className="inline-alert" role="alert">{library.error}</div>}

          {view === 'overview' && (
            <section className="stats-grid" aria-label="Resumo da biblioteca">
              <StatCard label="Na biblioteca" value={library.games.length} detail="jogos acompanhados" icon={<LibraryBig size={18} />} />
              <StatCard label="Jogando agora" value={playingGames.length} detail="aventuras em andamento" icon={<Gamepad2 size={18} />} accent />
              <StatCard label="Concluídos" value={completedGames.length} detail="jogos finalizados" icon={<span className="stat-trophy">✦</span>} />
              <StatCard label="Progresso médio" value={`${averageProgress}%`} detail="em todos os seus jogos" icon={<span className="stat-progress">↗</span>} />
            </section>
          )}

          {view === 'overview' && (
            <section className="section-block playing-section" aria-labelledby="playing-heading">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">CONTINUE DE ONDE PAROU</p>
                  <h2 id="playing-heading">Jogando agora</h2>
                </div>
                <button className="text-button" onClick={() => { setFilter('playing'); setView('library') }} type="button">
                  Ver biblioteca <span aria-hidden="true">→</span>
                </button>
              </div>
              {library.loading ? (
                <div className="overview-playing-scroll">
                  <LoadingScreen label="Carregando sua biblioteca…" compact />
                </div>
              ) : playingGames.length > 0 ? (
                <div className="overview-playing-scroll">
                  <div className="game-grid">
                    {playingGames.map((game, index) => (
                      <GameCard key={game.id} game={game} index={index} onOpen={() => setSelectedGameId(game.id)} />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="overview-playing-scroll">
                  <EmptyState
                    hasGames={library.games.length > 0}
                    onAdd={() => setShowAddGame(true)}
                    onLibrary={() => { setFilter('all'); setView('library') }}
                  />
                </div>
              )}
            </section>
          )}

          {view === 'overview' && (
            <section className="section-block discovery-section" aria-labelledby="discovery-heading">
              <div className="section-heading discovery-heading">
                <div>
                  <p className="eyebrow">PS5 + NINTENDO SWITCH 2</p>
                  <h2 id="discovery-heading">Lançamentos e jogos em destaque</h2>
                </div>
                <div className="discovery-tabs" aria-label="Categoria de destaque">
                  <button
                    className={discoveryMode === 'trending' ? 'filter-chip selected' : 'filter-chip'}
                    onClick={() => selectDiscoveryMode('trending')}
                    type="button"
                  >
                    Em alta
                  </button>
                  <button
                    className={discoveryMode === 'rated' ? 'filter-chip selected' : 'filter-chip'}
                    onClick={() => selectDiscoveryMode('rated')}
                    type="button"
                  >
                    Bem avaliados
                  </button>
                  <button
                    className={discoveryMode === 'releases' ? 'filter-chip selected' : 'filter-chip'}
                    onClick={() => selectDiscoveryMode('releases')}
                    type="button"
                  >
                    Lançamentos
                  </button>
                </div>
              </div>

              {discoveryLoading ? (
                <LoadingScreen label="Buscando destaques…" compact />
              ) : discoveryError ? (
                <div className="discovery-message" role="alert">
                  <span>{discoveryError}</span>
                  <button
                    className="text-button"
                    onClick={() => {
                      setDiscoveryError(null)
                      setDiscoveryAttempt((current) => current + 1)
                    }}
                    type="button"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : discoveryGames[discoveryMode].length > 0 ? (
                <div className="discovery-grid">
                  {discoveryGames[discoveryMode].map((game) => (
                    <DiscoveryCard
                      key={game.providerId}
                      game={game}
                      onAdd={() => {
                        setInitialCatalogGame(game)
                        setShowAddGame(true)
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div className="discovery-message" role="status">
                  Nenhum destaque disponível para estas plataformas no momento.
                </div>
              )}
            </section>
          )}

          {view === 'library' && (
            <section className="section-block library-section" aria-labelledby="library-heading">
              <div className="section-heading library-heading">
                <h2 id="library-heading">Todos os jogos</h2>
                <label className="search-field">
                  <Search size={17} />
                  <span className="sr-only">Buscar jogo ou plataforma</span>
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar jogo..." />
                  <kbd>/</kbd>
                </label>
              </div>

              <div className="filter-row" aria-label="Filtrar por estado">
                <button className={filter === 'all' ? 'filter-chip selected' : 'filter-chip'} onClick={() => setFilter('all')} type="button">
                  Todos <span>{library.games.length}</span>
                </button>
                {gameStatuses.map((status) => {
                  const count = library.games.filter((game) => game.status === status.id).length
                  return (
                    <button
                      className={filter === status.id ? 'filter-chip selected' : 'filter-chip'}
                      key={status.id}
                      onClick={() => setFilter(status.id)}
                      type="button"
                    >
                      {status.label} <span>{count}</span>
                    </button>
                  )
                })}
              </div>

              {library.loading ? (
                <LoadingScreen label="Carregando sua biblioteca…" compact />
              ) : filteredGames.length > 0 ? (
                <div className="library-groups">
                  {libraryGroups.map((group) => (
                    <section className="library-status-group" key={group.status} aria-labelledby={`library-${group.status}`}>
                      <div className="library-group-heading">
                        <h3 id={`library-${group.status}`}>{group.label}</h3>
                        <span>{group.games.length}</span>
                      </div>
                      <div className="game-grid">
                        {group.games.map((game, index) => (
                          <GameCard key={game.id} game={game} index={index} onOpen={() => setSelectedGameId(game.id)} />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              ) : (
                <div className="empty-filter">
                  <p>{query || filter !== 'all' ? 'Nenhum jogo encontrado com esses filtros.' : 'Sua biblioteca está pronta para começar.'}</p>
                  <button className="text-button" onClick={() => { setFilter('all'); setQuery('') }} type="button">Limpar filtros</button>
                </div>
              )}
            </section>
          )}

          <footer className="page-footer">
            <span>GAMES VAULT <span className="footer-dot">•</span> SEU PROGRESSO, SUAS REGRAS</span>
            <span>Catálogo manual disponível</span>
          </footer>
        </div>
      </main>

      {showAddGame && (
        <GameFormDialog
          busy={saving}
          initialGame={initialCatalogGame}
          onClose={() => {
            setShowAddGame(false)
            setInitialCatalogGame(null)
          }}
          onSave={handleAddGame}
        />
      )}
      {selectedGame && (
        <GameDetailsDialog
          game={selectedGame}
          uid={user.uid}
          onClose={() => setSelectedGameId(null)}
          onUpdate={handleUpdateGame}
          onError={setActionError}
        />
      )}
    </div>
  )
}

function StatCard({ label, value, detail, icon, accent = false }: {
  label: string
  value: string | number
  detail: string
  icon: ReactNode
  accent?: boolean
}) {
  return (
    <article className={accent ? 'stat-card stat-card-accent' : 'stat-card'}>
      <div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div>
      <strong className="stat-value">{value}</strong>
      <span className="stat-detail">{detail}</span>
    </article>
  )
}

function GameCard({ game, index, onOpen }: { game: Game; index: number; onOpen: () => void }) {
  const mainMissions = getMainMissions(game.missions)
  const progress = getProgress(mainMissions, game.manualProgress)
  const primaryBrand = game.platforms.map(getPlatformBrand).find(Boolean)
  return (
    <article className={`game-card${primaryBrand ? ` game-card-${primaryBrand}` : ''}`}>
      <GameArtwork game={game} index={index} onOpen={onOpen} />
      <div className="game-card-body">
        <div className="game-title-row">
          <button className="game-title" onClick={onOpen} type="button">{game.title}</button>
          <PlatformTags platforms={game.platforms} />
        </div>
        <div className="progress-label"><span>Progresso</span><strong>{progress}%</strong></div>
        <div className="progress-track" role="progressbar" aria-label={`Progresso de ${game.title}`} aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progress}%` }} />
        </div>
        <div className="game-card-meta">
          <span>{mainMissions.length ? `${mainMissions.filter((mission) => mission.status === 'completed').length}/${mainMissions.length} missões principais` : 'Progresso manual'}</span>
          <button className="card-open" onClick={onOpen} type="button">Detalhes <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </article>
  )
}

function DiscoveryCard({ game, onAdd }: { game: DiscoverGame; onAdd: () => void }) {
  const primaryBrand = game.platforms.map(getPlatformBrand).find(Boolean)
  return (
    <article className={`discovery-card${primaryBrand ? ` game-card-${primaryBrand}` : ''}`}>
      <div className="discovery-cover">
        {game.coverUrl ? (
          <img src={game.coverUrl} alt={`Capa de ${game.title}`} loading="lazy" />
        ) : (
          <div className="art-placeholder">
            <Gamepad2 size={25} />
            <span>{game.title}</span>
          </div>
        )}
        {game.rating !== null && (
          <span className="discovery-rating" aria-label={`Avaliação ${game.rating} de 100`}>
            <span aria-hidden="true">★</span> {game.rating}
          </span>
        )}
      </div>
      <div className="discovery-card-body">
        <h3>{game.title}</h3>
        <PlatformTags platforms={game.platforms} className="discovery-platform-tags" />
        {game.releaseDate && <span className="discovery-date">Lançamento: {formatDiscoveryDate(game.releaseDate)}</span>}
        <button className="button button-secondary discovery-add" onClick={onAdd} type="button">
          <Plus size={15} /> Adicionar
        </button>
      </div>
    </article>
  )
}

function formatDiscoveryDate(value: string) {
  const date = new Date(`${value}T12:00:00`)
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

function EmptyState({ hasGames, onAdd, onLibrary }: { hasGames: boolean; onAdd: () => void; onLibrary: () => void }) {
  return (
    <div className="empty-state">
      <div className="empty-illustration"><Gamepad2 size={27} /></div>
      <div>
        <h3>{hasGames ? 'Nenhum jogo em andamento' : 'Nenhuma aventura por aqui ainda'}</h3>
        <p>{hasGames ? 'Escolha um título da biblioteca para continuar sua jornada.' : 'Adicione um jogo para começar a acompanhar missões e progresso.'}</p>
      </div>
      {hasGames ? (
        <button className="button button-secondary" onClick={onLibrary} type="button">Ver biblioteca</button>
      ) : (
        <button className="button button-secondary" onClick={onAdd} type="button"><Plus size={16} /> Adicionar primeiro jogo</button>
      )}
    </div>
  )
}

function LoadingScreen({ label, compact = false }: { label: string; compact?: boolean }) {
  return (
    <div className={compact ? 'loading-state compact' : 'loading-screen'} role="status">
      <span className="loading-spinner" />
      <span>{label}</span>
    </div>
  )
}

function FirebaseSetupScreen() {
  return (
    <main className="setup-screen">
      <div className="setup-card">
        <img className="brand-image" src="/games-vault-logo.svg" alt="" />
        <p className="eyebrow">CONFIGURAÇÃO NECESSÁRIA</p>
        <h1>Conecte seu Firebase</h1>
        <p>Crie um app Web no Firebase Console e preencha as variáveis em <code>frontend/.env.local</code>. A biblioteca e o progresso ficam isolados na sua conta.</p>
        <ul>
          <li>VITE_FIREBASE_API_KEY</li>
          <li>VITE_FIREBASE_AUTH_DOMAIN</li>
          <li>VITE_FIREBASE_PROJECT_ID</li>
          <li>VITE_FIREBASE_APP_ID</li>
        </ul>
        <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Abrir Firebase Console ↗</a>
      </div>
    </main>
  )
}

export default App
