import { useEffect, useState } from 'react'
import { Gamepad2, RotateCw } from 'lucide-react'
import type { Game } from '../types/game'
import { gameStatuses } from '../types/game'

interface GameArtworkProps {
  game: Pick<Game, 'title' | 'coverUrl' | 'status'>
  index: number
  onOpen: () => void
}

export function GameArtwork(props: GameArtworkProps) {
  // A synchronized URL starts a fresh request, including after an earlier failure.
  return <ArtworkSource key={props.game.coverUrl} {...props} />
}

function ArtworkSource({ game, index, onOpen }: GameArtworkProps) {
  const [failed, setFailed] = useState(false)
  const statusLabel = gameStatuses.find((status) => status.id === game.status)?.label ?? 'Backlog'

  useEffect(() => {
    if (!failed) return
    const retry = () => setFailed(false)
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [failed])

  return (
    <div className="game-artwork">
      <button className={`game-art art-tone-${index % 4}`} onClick={onOpen} type="button" aria-label={`Abrir ${game.title}`}>
        {game.coverUrl && !failed ? (
          <img
            src={game.coverUrl}
            alt=""
            loading={index < 3 ? 'eager' : 'lazy'}
            onError={() => setFailed(true)}
          />
        ) : (
          <span className="art-placeholder">
            <Gamepad2 size={34} />
            <span>{failed ? 'CAPA INDISPONÍVEL' : <>GAMES<br />VAULT</>}</span>
          </span>
        )}
        <span className={`status-badge status-${game.status}`}>{statusLabel}</span>
        <span className="art-open" aria-hidden="true">↗</span>
      </button>
      {failed && game.coverUrl && (
        <div className="cover-recovery">
          <button className="text-button" type="button" onClick={() => setFailed(false)} aria-label={`Recarregar capa de ${game.title}`}>
            <RotateCw size={14} aria-hidden="true" /> Recarregar capa
          </button>
          {game.coverUrl.startsWith('https://') && (
            <a className="text-button" href={game.coverUrl} target="_blank" rel="noreferrer" aria-label={`Abrir imagem de ${game.title} em outra aba`}>Abrir imagem ↗</a>
          )}
        </div>
      )}
    </div>
  )
}
