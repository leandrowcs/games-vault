import { afterEach, describe, expect, it, vi } from 'vitest'
import searchHandler from '../../api/games/search'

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
      query: { q: 'Hollow Knight', platform: 'ps5' },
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
    expect(fetchMock.mock.calls[2][1].body).toContain('where platforms = (167); limit 30;')
    expect(JSON.stringify(response.body)).not.toContain('twitch-access-token')
  })

  it('rejects unknown platform filters before calling external services', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const response = new TestResponse()

    await searchHandler({
      method: 'GET',
      query: { q: 'Stray', platform: 'unknown' },
      headers: { authorization: `Bearer ${createGoogleIdToken()}` },
    }, response)

    expect(response.statusCode).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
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
