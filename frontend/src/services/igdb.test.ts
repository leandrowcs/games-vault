import { afterEach, describe, expect, it, vi } from 'vitest'
import { searchIgdbGames } from './igdb'

describe('searchIgdbGames', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sends the Google ID token and parses catalog results', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      games: [{
        providerId: '123',
        title: 'Hollow Knight',
        coverUrl: 'https://images.igdb.com/cover.jpg',
        platforms: ['PC'],
      }],
    }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchIgdbGames('Hollow Knight', 'id-token')).resolves.toEqual([{
      providerId: '123',
      title: 'Hollow Knight',
      coverUrl: 'https://images.igdb.com/cover.jpg',
      platforms: ['PC'],
    }])
    expect(fetchMock).toHaveBeenCalledWith('/api/games/search?q=Hollow%20Knight', {
      headers: { Authorization: 'Bearer id-token' },
    })
  })

  it('includes the selected platform in the catalog request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ games: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchIgdbGames('Stray', 'id-token', 'ps5')).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledWith('/api/games/search?q=Stray&platform=ps5', {
      headers: { Authorization: 'Bearer id-token' },
    })
  })

  it('surfaces catalog errors and rejects malformed results', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'IGDB indisponível.' }), { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ games: [{ title: 'Broken result' }] }), { status: 200 })))

    await expect(searchIgdbGames('Game', 'id-token')).rejects.toThrow('IGDB indisponível.')
    await expect(searchIgdbGames('Game', 'id-token')).rejects.toThrow('formato inválido')
  })
})
