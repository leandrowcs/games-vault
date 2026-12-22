import { afterEach, describe, expect, it, vi } from 'vitest'
import searchHandler from '../../api/games/search'
import discoverHandler from '../../api/games/discover'

class TestResponse {
  headers = new Map<string, string>()
  statusCode = 200
  body: unknown

  setHeader(name: string, value: string) {
    this.headers.set(name, value)
  }

  status(code: number) {
    this.statusCode = code
    return this
  }

  json(body: unknown) {
    this.body = body
  }
}

function createGoogleIdToken(provider = 'google.com') {
  const claims = {
    aud: 'games-vault-test',
    iss: 'https://securetoken.google.com/games-vault-test',
    sub: 'user-123',
    firebase: { sign_in_provider: provider },
  }
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  return `header.${payload}.signature`
}

describe('IGDB serverless search', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('authenticates Google sessions and returns normalized IGDB metadata', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'firebase-public-key')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'games-vault-test')
    vi.stubEnv('TWITCH_CLIENT_ID', 'twitch-client-id')
    vi.stubEnv('TWITCH_CLIENT_SECRET', 'twitch-client-secret')
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [{ localId: 'user-123' }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'twitch-access-token', expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([{
        id: 456,
        name: 'Hollow Knight',
        cover: { image_id: 'co1rgi' },
        platforms: [{ name: 'PC' }, { name: 'Nintendo Switch' }],
      }]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const response = new TestResponse()

    await searchHandler({
      method: 'GET',
      query: { q: 'Hollow Knight' },
      headers: { authorization: `Bearer ${createGoogleIdToken()}` },
    }, response)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      games: [{
        providerId: '456',
        title: 'Hollow Knight',
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1rgi.jpg',
        platforms: ['PC', 'Nintendo Switch'],
      }],
    })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      body: expect.stringContaining('limit 15;'),
    })
    expect(JSON.stringify(response.body)).not.toContain('twitch-access-token')
  })

  it('filters a broader IGDB search by platform before returning up to 15 games', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'firebase-public-key')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'games-vault-test')
    vi.stubEnv('TWITCH_CLIENT_ID', 'platform-filter-client-id')
    vi.stubEnv('TWITCH_CLIENT_SECRET', 'twitch-client-secret')
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [{ localId: 'user-123' }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'twitch-access-token', expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        ...Array.from({ length: 15 }, (_, index) => ({
          id: index + 1,
          name: `PC result ${index + 1}`,
          cover: null,
          platforms: [{ name: 'PC (Microsoft Windows)' }],
        })),
        {
          id: 16,
          name: 'Stray',
          cover: { image_id: 'straycover' },
          platforms: [{ name: 'PlayStation 5' }, { name: 'PlayStation 4' }],
        },
      ]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const response = new TestResponse()

    await searchHandler({
      method: 'GET',
      query: { q: 'Stray', platform: 'PlayStation 5' },
      headers: { authorization: `Bearer ${createGoogleIdToken()}` },
    }, response)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      games: [{
        providerId: '16',
        title: 'Stray',
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/straycover.jpg',
        platforms: ['PlayStation 5', 'PlayStation 4'],
      }],
    })
    expect(fetchMock.mock.calls[2][1]).toMatchObject({
      body: expect.stringContaining('limit 100;'),
    })
  })

  it('filters discoveries to PlayStation 5 and Nintendo Switch 2', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'firebase-public-key')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'games-vault-test')
    vi.stubEnv('TWITCH_CLIENT_ID', 'twitch-client-id')
    vi.stubEnv('TWITCH_CLIENT_SECRET', 'twitch-client-secret')
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [{ localId: 'user-123' }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: 'twitch-access-token', expires_in: 3600 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([
        {
          id: 501,
          name: 'Supported title',
          cover: { image_id: 'co1234' },
          platforms: [{ name: 'PlayStation 5' }, { name: 'Nintendo Switch 2' }],
          rating: 91.4,
          rating_count: 200,
          first_release_date: 1790000000,
        },
        {
          id: 502,
          name: 'PC only',
          cover: null,
          platforms: [{ name: 'PC (Microsoft Windows)' }],
          rating: 95,
        },
      ]), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    const response = new TestResponse()

    await discoverHandler({
      method: 'GET',
      query: { mode: 'rated' },
      headers: { authorization: `Bearer ${createGoogleIdToken()}` },
    }, response)

    expect(response.statusCode).toBe(200)
    expect(response.body).toEqual({
      games: [{
        providerId: '501',
        title: 'Supported title',
        coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co1234.jpg',
        platforms: ['PlayStation 5', 'Nintendo Switch 2'],
        rating: 91,
        releaseDate: '2026-09-21',
      }],
    })
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })

  it('rejects non-Google sessions before calling external services', async () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'firebase-public-key')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'games-vault-test')
    vi.stubEnv('TWITCH_CLIENT_ID', 'twitch-client-id')
    vi.stubEnv('TWITCH_CLIENT_SECRET', 'twitch-client-secret')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = new TestResponse()

    await searchHandler({
      method: 'GET',
      query: { q: 'Hollow Knight' },
      headers: { authorization: `Bearer ${createGoogleIdToken('password')}` },
    }, response)

    expect(response.statusCode).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
