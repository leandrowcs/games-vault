import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { firestore } from '../lib/firebase'
import { guideSources, missionCategories, missionStatuses } from '../types/game'
import type {
  Game,
  GameChanges,
  GameDraft,
  GameRecord,
  GameStatus,
  Guide,
  GuideDraft,
  Mission,
  MissionChanges,
  MissionDraft,
  MissionStatus,
} from '../types/game'

export interface SyncState {
  pendingWrites: boolean
  fromCache: boolean
}

const statusValues: readonly string[] = ['playing', 'backlog', 'paused', 'completed', 'abandoned']
const missionStatusValues: readonly string[] = missionStatuses.map(({ id }) => id)
const missionCategoryValues: readonly string[] = missionCategories.map(({ id }) => id)
const guideSourceValues: readonly string[] = guideSources.map(({ id }) => id)

function database() {
  if (!firestore) throw new Error('Firebase não está configurado neste ambiente.')
  return firestore
}

function parseGame(id: string, value: DocumentData): Game {
  if (
    typeof value.title !== 'string' ||
    typeof value.manualProgress !== 'number' ||
    typeof value.notes !== 'string' ||
    !Array.isArray(value.platforms) ||
    !value.platforms.every((platform: unknown) => typeof platform === 'string') ||
    typeof value.status !== 'string' ||
    !statusValues.includes(value.status) ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) {
    throw new Error(`O jogo ${id} contém dados inválidos.`)
  }

  return {
    id,
    title: value.title,
    providerId: typeof value.providerId === 'string' ? value.providerId : null,
    coverUrl: typeof value.coverUrl === 'string' ? value.coverUrl : null,
    platforms: value.platforms,
    status: value.status as GameStatus,
    startedAt: typeof value.startedAt === 'string' ? value.startedAt : null,
    completedAt: typeof value.completedAt === 'string' ? value.completedAt : null,
    manualProgress: value.manualProgress,
    notes: value.notes,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    missions: [],
    guides: [],
  }
}

function parseMission(id: string, value: DocumentData): Mission {
  if (
    typeof value.title !== 'string' ||
    typeof value.sortOrder !== 'number' ||
    typeof value.status !== 'string' ||
    !missionStatusValues.includes(value.status) ||
    (value.category !== undefined && (typeof value.category !== 'string' || !missionCategoryValues.includes(value.category))) ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) {
    throw new Error(`A missão ${id} contém dados inválidos.`)
  }

  return {
    id,
    title: value.title,
    chapter: typeof value.chapter === 'string' ? value.chapter : null,
    category: missionCategories.find(({ id: categoryId }) => categoryId === value.category)?.id ?? 'main',
    sortOrder: value.sortOrder,
    status: value.status as MissionStatus,
    referenceUrl: typeof value.referenceUrl === 'string' ? value.referenceUrl : null,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

function parseGuide(id: string, value: DocumentData): Guide {
  if (
    typeof value.title !== 'string' ||
    typeof value.source !== 'string' ||
    !guideSourceValues.includes(value.source) ||
    typeof value.url !== 'string' ||
    !isSafeHttpsUrl(value.url) ||
    typeof value.language !== 'string' ||
    typeof value.createdAt !== 'string' ||
    typeof value.updatedAt !== 'string'
  ) {
    throw new Error(`O guia ${id} contém dados inválidos.`)
  }

  function isSafeHttpsUrl(value: string): boolean {
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !url.username && !url.password && url.toString().length <= 2048
    } catch {
      return false
    }
  }

  const source = guideSources.find(({ id: sourceId }) => sourceId === value.source)
  if (!source) throw new Error(`O guia ${id} contém uma fonte inválida.`)

  return {
    id,
    title: value.title,
    source: source.id,
    url: value.url,
    platform: typeof value.platform === 'string' ? value.platform : null,
    language: value.language,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  }
}

export function subscribeToLibrary(
  uid: string,
  onChange: (games: Game[], syncState: SyncState) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  const db = database()
  const gamesRef = collection(db, 'users', uid, 'games')
  const missionListeners = new Map<string, Unsubscribe>()
  const guideListeners = new Map<string, Unsubscribe>()
  const missionsByGame = new Map<string, Mission[]>()
  const guidesByGame = new Map<string, Guide[]>()
  const missionSyncByGame = new Map<string, SyncState>()
  const guideSyncByGame = new Map<string, SyncState>()
  let games: Game[] = []
  let gamesSync: SyncState = { pendingWrites: false, fromCache: true }
  let disposed = false

  function emit() {
    if (disposed) return
    const missionSync = [...missionSyncByGame.values()]
    const guideSync = [...guideSyncByGame.values()]
    onChange(
      games.map((game) => ({
        ...game,
        missions: [...(missionsByGame.get(game.id) ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
        guides: [...(guidesByGame.get(game.id) ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      })),
      {
        pendingWrites:
          gamesSync.pendingWrites ||
          missionSync.some((sync) => sync.pendingWrites) ||
          guideSync.some((sync) => sync.pendingWrites),
        fromCache:
          gamesSync.fromCache ||
          missionSync.some((sync) => sync.fromCache) ||
          guideSync.some((sync) => sync.fromCache),
      },
    )
  }

  const unsubscribeGames = onSnapshot(
    gamesRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      try {
        games = snapshot.docs
          .map((gameDocument) => parseGame(gameDocument.id, gameDocument.data()))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
        gamesSync = {
          pendingWrites: snapshot.metadata.hasPendingWrites,
          fromCache: snapshot.metadata.fromCache,
        }

        const gameIds = new Set(games.map((game) => game.id))
        for (const [gameId, unsubscribe] of missionListeners) {
          if (!gameIds.has(gameId)) {
            unsubscribe()
            missionListeners.delete(gameId)
            missionsByGame.delete(gameId)
            missionSyncByGame.delete(gameId)
          }
        }
        for (const [gameId, unsubscribe] of guideListeners) {
          if (!gameIds.has(gameId)) {
            unsubscribe()
            guideListeners.delete(gameId)
            guidesByGame.delete(gameId)
            guideSyncByGame.delete(gameId)
          }
        }

        for (const game of games) {
          if (!missionListeners.has(game.id)) {
            const missionsRef = collection(db, 'users', uid, 'games', game.id, 'missions')
            const unsubscribe = onSnapshot(
              missionsRef,
              { includeMetadataChanges: true },
              (snapshot) => {
                try {
                  missionsByGame.set(
                    game.id,
                    snapshot.docs.map((mission) => parseMission(mission.id, mission.data())),
                  )
                  missionSyncByGame.set(game.id, {
                    pendingWrites: snapshot.metadata.hasPendingWrites,
                    fromCache: snapshot.metadata.fromCache,
                  })
                  emit()
                } catch (error) {
                  onError(error instanceof Error ? error : new Error('Não foi possível ler as missões.'))
                }
              },
              onError,
            )
            missionListeners.set(game.id, unsubscribe)
          }

          if (!guideListeners.has(game.id)) {
            const guidesRef = collection(db, 'users', uid, 'games', game.id, 'guides')
            const unsubscribe = onSnapshot(
              guidesRef,
              { includeMetadataChanges: true },
              (snapshot) => {
                try {
                  guidesByGame.set(
                    game.id,
                    snapshot.docs.map((guide) => parseGuide(guide.id, guide.data())),
                  )
                  guideSyncByGame.set(game.id, {
                    pendingWrites: snapshot.metadata.hasPendingWrites,
                    fromCache: snapshot.metadata.fromCache,
                  })
                  emit()
                } catch (error) {
                  onError(error instanceof Error ? error : new Error('Não foi possível ler os guias.'))
                }
              },
              onError,
            )
            guideListeners.set(game.id, unsubscribe)
          }
        }

        emit()
      } catch (error) {
        onError(error instanceof Error ? error : new Error('Não foi possível ler a biblioteca.'))
      }
    },
    onError,
  )

  return () => {
    disposed = true
    unsubscribeGames()
    for (const unsubscribe of missionListeners.values()) unsubscribe()
    for (const unsubscribe of guideListeners.values()) unsubscribe()
    missionListeners.clear()
    guideListeners.clear()
  }
}

export async function createGame(uid: string, draft: GameDraft): Promise<string> {
  const db = database()
  const gameRef = doc(collection(db, 'users', uid, 'games'))
  const now = new Date().toISOString()
  const record: GameRecord = { ...draft, createdAt: now, updatedAt: now }
  await setDoc(gameRef, record)
  return gameRef.id
}

export async function updateGame(uid: string, gameId: string, changes: GameChanges): Promise<void> {
  await updateDoc(doc(database(), 'users', uid, 'games', gameId), {
    ...changes,
    updatedAt: new Date().toISOString(),
  })
}

export async function addMission(uid: string, gameId: string, draft: MissionDraft): Promise<void> {
  const db = database()
  const missionRef = doc(collection(db, 'users', uid, 'games', gameId, 'missions'))
  const now = new Date().toISOString()
  await setDoc(missionRef, { ...draft, createdAt: now, updatedAt: now })
}

export async function importMissions(uid: string, gameId: string, drafts: MissionDraft[]): Promise<void> {
  const db = database()
  if (drafts.length === 0 || drafts.length > 100) {
    throw new Error('Importe entre 1 e 100 missões por vez.')
  }

  const missionsRef = collection(db, 'users', uid, 'games', gameId, 'missions')
  const batch = writeBatch(db)
  const now = new Date().toISOString()
  for (const draft of drafts) {
    batch.set(doc(missionsRef), { ...draft, createdAt: now, updatedAt: now })
  }
  await batch.commit()
}

export async function updateMission(
  uid: string,
  gameId: string,
  missionId: string,
  changes: MissionChanges,
): Promise<void> {
  await updateDoc(doc(database(), 'users', uid, 'games', gameId, 'missions', missionId), {
    ...changes,
    updatedAt: new Date().toISOString(),
  })
}

export async function removeMission(uid: string, gameId: string, missionId: string): Promise<void> {
  await deleteDoc(doc(database(), 'users', uid, 'games', gameId, 'missions', missionId))
}

export async function addGuide(uid: string, gameId: string, draft: GuideDraft): Promise<void> {
  const db = database()
  const guideRef = doc(collection(db, 'users', uid, 'games', gameId, 'guides'))
  const now = new Date().toISOString()
  await setDoc(guideRef, { ...draft, createdAt: now, updatedAt: now })
}

export async function removeGuide(uid: string, gameId: string, guideId: string): Promise<void> {
  await deleteDoc(doc(database(), 'users', uid, 'games', gameId, 'guides', guideId))
}
