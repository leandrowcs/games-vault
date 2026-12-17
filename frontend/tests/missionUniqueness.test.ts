import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, disableNetwork, doc, enableNetwork, getDoc, getDocsFromServer, setDoc, type Firestore } from 'firebase/firestore'
import { addMission, importMissions, removeMission, updateMission } from '../src/services/gameRepository'
import type { MissionDraft } from '../src/types/game'

const connection = vi.hoisted(() => ({ firestore: null as Firestore | null }))
vi.mock('../src/lib/firebase', () => ({ get firestore() { return connection.firestore } }))

const game = {
  title: 'Test game', providerId: null, coverUrl: null, platforms: ['PC'], status: 'playing',
  startedAt: null, completedAt: null, manualProgress: 0, notes: '',
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
}
const mission: MissionDraft = { title: 'Find the map', chapter: 'Act 1', category: 'main', status: 'pending', referenceUrl: null, sortOrder: 0 }

describe.skipIf(!process.env.FIRESTORE_EMULATOR_HOST)('mission uniqueness with Firestore', () => {
  let environment: RulesTestEnvironment
  let firstClient: Firestore
  let secondClient: Firestore

  beforeAll(async () => {
    environment = await initializeTestEnvironment({
      projectId: 'demo-gamesvault-mission-uniqueness',
      firestore: { rules: readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8') },
    })
    const token = { firebase: { sign_in_provider: 'google.com' } }
    firstClient = environment.authenticatedContext('alice', token).firestore() as unknown as Firestore
    secondClient = environment.authenticatedContext('alice', token).firestore() as unknown as Firestore
  })

  beforeEach(async () => {
    await environment.clearFirestore()
    connection.firestore = firstClient
    await setDoc(doc(firstClient, 'users/alice/games/game-1'), game)
  })

  afterAll(async () => { connection.firestore = null; await environment?.cleanup() })

  function missionsRef() { return collection(firstClient, 'users/alice/games/game-1/missions') }

  async function seedMission(id: string, changes: Partial<MissionDraft> = {}) {
    const record = { ...mission, ...changes, createdAt: game.createdAt, updatedAt: game.updatedAt }
    await setDoc(doc(missionsRef(), id), record)
    return record
  }

  it('rejects manual duplicates of legacy records, including different categories', async () => {
    const original = await seedMission('legacy', { status: 'completed' })
    await expect(addMission('alice', 'game-1', { ...mission, title: ' FIND  THE MAP ', chapter: ' act 1 ', category: 'side' })).rejects.toThrow('já existe')
    expect((await getDocsFromServer(missionsRef())).size).toBe(1)
    expect((await getDoc(doc(missionsRef(), 'legacy'))).data()).toEqual(original)
  })

  it('imports only new missions and preserves existing progress on repeated imports', async () => {
    const original = await seedMission('legacy', { status: 'completed', referenceUrl: 'https://example.com/saved' })
    const drafts = [mission, { ...mission, title: 'Explore the cave' }]
    await expect(importMissions('alice', 'game-1', drafts)).resolves.toEqual({ imported: 1, skipped: 1 })
    await expect(importMissions('alice', 'game-1', drafts)).resolves.toEqual({ imported: 0, skipped: 2 })
    expect((await getDocsFromServer(missionsRef())).size).toBe(2)
    expect((await getDoc(doc(missionsRef(), 'legacy'))).data()).toEqual(original)
  })

  it('blocks title and chapter collisions during edits but permits editing the same record', async () => {
    await seedMission('one')
    await seedMission('two', { title: 'Explore the cave', sortOrder: 1000 })
    await expect(updateMission('alice', 'game-1', 'two', { title: 'FIND THE MAP' })).rejects.toThrow('já existe')
    await expect(updateMission('alice', 'game-1', 'one', { ...mission, status: 'completed' })).resolves.toBeUndefined()
    await updateMission('alice', 'game-1', 'two', { title: mission.title, chapter: 'Act 2' })
    await expect(updateMission('alice', 'game-1', 'two', { chapter: 'ACT 1' })).rejects.toThrow('já existe')
    expect((await getDoc(doc(missionsRef(), 'one'))).data()?.status).toBe('completed')
  })

  it('prevents two clients from adding the same identity at the same time', async () => {
    const first = addMission('alice', 'game-1', mission)
    connection.firestore = secondClient
    const second = addMission('alice', 'game-1', { ...mission, title: 'FIND THE MAP' })
    const results = await Promise.allSettled([first, second])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1)
    expect((await getDocsFromServer(missionsRef())).size).toBe(1)
  })

  it('serializes simultaneous imports and reports which mission was skipped', async () => {
    const first = importMissions('alice', 'game-1', [mission])
    connection.firestore = secondClient
    const second = importMissions('alice', 'game-1', [mission])
    const results = await Promise.all([first, second])
    expect(results.reduce((total, result) => total + result.imported, 0)).toBe(1)
    expect(results.reduce((total, result) => total + result.skipped, 0)).toBe(1)
    expect((await getDocsFromServer(missionsRef())).size).toBe(1)
  })

  it('prevents concurrent edits from giving two records the same identity', async () => {
    await seedMission('one')
    await seedMission('two', { title: 'Explore the cave', sortOrder: 1000 })
    const first = updateMission('alice', 'game-1', 'one', { title: 'New title' })
    connection.firestore = secondClient
    const second = updateMission('alice', 'game-1', 'two', { title: 'New title' })
    const results = await Promise.allSettled([first, second])
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
    const snapshot = await getDocsFromServer(missionsRef())
    expect(snapshot.size).toBe(2)
    expect(snapshot.docs.filter((item) => item.data().title === 'New title')).toHaveLength(1)
  })

  it('scopes uniqueness to each game and continues denying access to another user', async () => {
    await setDoc(doc(firstClient, 'users/alice/games/game-2'), game)
    await addMission('alice', 'game-1', mission)
    await expect(addMission('alice', 'game-2', mission)).resolves.toBeUndefined()
    await expect(addMission('bob', 'game-1', mission)).rejects.toMatchObject({ code: 'permission-denied' })
  })

  it('fails without writing when the server cannot verify existing missions', async () => {
    await disableNetwork(firstClient)
    try {
      await expect(addMission('alice', 'game-1', mission)).rejects.toThrow('Conecte-se à internet')
    } finally {
      await enableNetwork(firstClient)
    }
    expect((await getDocsFromServer(missionsRef())).size).toBe(0)
  }, 15000)

  it('allows adding an identity again after deleting its mission', async () => {
    await seedMission('one')
    await removeMission('alice', 'game-1', 'one')
    await addMission('alice', 'game-1', mission)
    expect((await getDocsFromServer(missionsRef())).size).toBe(1)
  })
})
