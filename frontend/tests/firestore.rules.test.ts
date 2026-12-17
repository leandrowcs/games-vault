import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, doc, getDocs, setDoc } from 'firebase/firestore'

const projectId = 'demo-gamesvault'
const validGame = {
  title: 'Sample game',
  providerId: null,
  coverUrl: null,
  platforms: ['PC'],
  status: 'playing',
  startedAt: null,
  completedAt: null,
  manualProgress: 20,
  notes: '',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}
const validMission = {
  title: 'Complete the opening',
  chapter: 'Chapter 1',
  category: 'main',
  sortOrder: 0,
  status: 'pending',
  referenceUrl: 'https://example.com/guide',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}
const validGuide = {
  title: 'Guia oficial',
  source: 'official',
  url: 'https://example.com/guide',
  platform: 'PlayStation 5',
  language: 'pt-BR',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('Firestore owner isolation', () => {
  let environment: RulesTestEnvironment

  function googleContext(uid: string) {
    return environment.authenticatedContext(uid, {
      firebase: { sign_in_provider: 'google.com' },
    })
  }

  beforeAll(async () => {
    environment = await initializeTestEnvironment({
      projectId,
      firestore: {
        rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8'),
      },
    })
  })

  beforeEach(async () => environment.clearFirestore())
  afterAll(async () => environment?.cleanup())

  it('allows the owner to create games, missions and guide links', async () => {
    const db = googleContext('alice').firestore()
    const gameRef = doc(db, 'users/alice/games/game-1')
    await assertSucceeds(setDoc(gameRef, validGame))
    await assertSucceeds(setDoc(doc(gameRef, 'missions/mission-1'), validMission))
    await assertSucceeds(setDoc(doc(gameRef, 'guides/guide-1'), validGuide))
    await assertSucceeds(getDocs(collection(db, 'users/alice/games')))
  })

  it('denies anonymous and cross-user reads and writes', async () => {
    const anonymousDb = environment.unauthenticatedContext().firestore()
    const otherUserDb = googleContext('bob').firestore()
    const anonymousGame = doc(anonymousDb, 'users/alice/games/game-1')
    const otherUserGame = doc(otherUserDb, 'users/alice/games/game-1')
    const otherUserGuide = doc(otherUserDb, 'users/alice/games/game-1/guides/guide-1')

    await assertFails(getDocs(collection(anonymousDb, 'users/alice/games')))
    await assertFails(setDoc(anonymousGame, validGame))
    await assertFails(getDocs(collection(otherUserDb, 'users/alice/games')))
    await assertFails(setDoc(otherUserGame, validGame))
    await assertFails(setDoc(otherUserGuide, validGuide))
  })

  it('rejects invalid progress, untrusted guide URLs and unknown fields', async () => {
    const db = googleContext('alice').firestore()
    const gameRef = doc(db, 'users/alice/games/game-1')
    const missionRef = doc(db, 'users/alice/games/game-1/missions/mission-1')

    await assertFails(setDoc(gameRef, { ...validGame, manualProgress: 101 }))
    await assertFails(setDoc(gameRef, { ...validGame, admin: true }))
    await assertFails(setDoc(missionRef, { ...validMission, referenceUrl: 'javascript:alert(1)' }))
    await assertFails(setDoc(missionRef, { ...validMission, status: 'finished' }))
    await assertFails(setDoc(missionRef, { ...validMission, category: 'secret' }))
    await assertFails(setDoc(doc(db, 'users/alice/games/game-1/guides/guide-1'), {
      ...validGuide,
      url: 'javascript:alert(1)',
    }))
    await assertSucceeds(setDoc(doc(db, 'users/alice/games/game-1/missions/in-progress'), {
      ...validMission,
      status: 'in-progress',
    }))
    await expect(setDoc(gameRef, validGame)).resolves.toBeUndefined()
  })

  it('denies sessions authenticated with providers other than Google', async () => {
    const db = environment.authenticatedContext('alice', {
      firebase: { sign_in_provider: 'password' },
    }).firestore()

    await assertFails(setDoc(doc(db, 'users/alice/games/game-1'), validGame))
  })
})
