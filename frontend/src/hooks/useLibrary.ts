import { useEffect, useState } from 'react'
import { subscribeToLibrary, type SyncState } from '../services/gameRepository'
import type { Game } from '../types/game'

interface LibraryState extends SyncState {
  uid: string | null
  games: Game[]
  loading: boolean
  error: string | null
}

function emptyState(uid: string | null): LibraryState {
  return {
    uid,
    games: [],
    loading: Boolean(uid),
    error: null,
    pendingWrites: false,
    fromCache: true,
  }
}

export function useLibrary(uid: string | null) {
  const [state, setState] = useState<LibraryState>(() => emptyState(uid))

  useEffect(() => {
    if (!uid) {
      return
    }

    return subscribeToLibrary(
      uid,
      (games, syncState) => setState({ uid, ...syncState, games, loading: false, error: null }),
      (error) => setState((current) => ({
        ...(current.uid === uid ? current : emptyState(uid)),
        loading: false,
        error: error.message,
      })),
    )
  }, [uid])

  return state.uid === uid ? state : emptyState(uid)
}
