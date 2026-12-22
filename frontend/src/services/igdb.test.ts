import { afterEach, describe, expect, it, vi } from 'vitest'
import { discoverIgdbGames, searchIgdbGames } from './igdb'

describe('searchIgdbGames', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('discoverIgdbGames', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('requests a discovery mode and parses supported-platform results', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({
        games: [{
          providerId: '167',
          title: 'Example',
          coverUrl: 'https://images.igdb.com/example.jpg',
          platforms: ['PlayStation 5', 'Nintendo Switch 2'],
          rating: 88,
          releaseDate: '2026-06-12',
        }],
      }), { status: 200 })))

      await expect(discoverIgdbGames('rated', 'id-token')).resolves.toEqual([{
        providerId: '167',
        title: 'Example',
        coverUrl: 'https://images.igdb.com/example.jpg',
        platforms: ['PlayStation 5', 'Nintendo Switch 2'],
        rating: 88,
        releaseDate: '2026-06-12',
      }])
    })

    it('surfaces discovery errors', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
        JSON.stringify({ error: 'O catálogo IGDB está indisponível.' }),
        { status: 503 },
      )))

      await expect(discoverIgdbGames('trending', 'id-token')).rejects.toThrow(
        'O catálogo IGDB está indisponível.',
      )
    })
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
    expect(fetchMock).toHaveBeenCalledWith('/api/games/search?q=Hollow+Knight', {
      headers: { Authorization: 'Bearer id-token' },
    })
  })

  it('includes the selected platform in the catalog search request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ games: [] }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await expect(searchIgdbGames('Stray', 'id-token', 'PlayStation 5')).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledWith('/api/games/search?q=Stray&platform=PlayStation+5', {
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
