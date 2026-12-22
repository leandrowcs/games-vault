export interface CatalogGame {
  providerId: string
  title: string
  coverUrl: string | null
  platforms: string[]
}

export interface DiscoverGame {
  providerId: string
  title: string
  coverUrl: string | null
  platforms: string[]
  rating: number | null
  releaseDate: string | null
}

export type DiscoverMode = 'trending' | 'rated' | 'releases'

export async function searchIgdbGames(query: string, idToken: string, platform?: string): Promise<CatalogGame[]> {
  const searchParams = new URLSearchParams({ q: query })
  if (platform) searchParams.set('platform', platform)
  const response = await fetch(`/api/games/search?${searchParams.toString()}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('A função IGDB não retornou uma resposta válida. Para testar localmente, use `npx vercel dev` na raiz do projeto.')
  }

  if (!response.ok) {
    throw new Error(readErrorMessage(payload))
  }
  if (!isRecord(payload) || !Array.isArray(payload.games)) {
    throw new Error('O serviço de catálogo retornou uma resposta inválida.')
  }

  return payload.games.map(parseCatalogGame)
}

export async function discoverIgdbGames(mode: DiscoverMode, idToken: string): Promise<DiscoverGame[]> {
  const response = await fetch(`/api/games/discover?mode=${encodeURIComponent(mode)}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  })
  let payload: unknown
  try {
    payload = await response.json()
  } catch {
    throw new Error('A função IGDB não retornou uma resposta válida.')
  }

  if (!response.ok) {
    throw new Error(readErrorMessage(payload))
  }
  if (!isRecord(payload) || !Array.isArray(payload.games)) {
    throw new Error('O serviço de descoberta retornou uma resposta inválida.')
  }

  return payload.games.map((value) => {
    if (
      !isRecord(value)
      || typeof value.providerId !== 'string'
      || typeof value.title !== 'string'
      || (value.coverUrl !== null && typeof value.coverUrl !== 'string')
      || !Array.isArray(value.platforms)
      || !value.platforms.every((platform) => typeof platform === 'string')
      || (value.rating !== null && typeof value.rating !== 'number')
      || (value.releaseDate !== null && typeof value.releaseDate !== 'string')
    ) {
      throw new Error('O serviço de descoberta retornou um jogo em formato inválido.')
    }

    return {
      providerId: value.providerId,
      title: value.title,
      coverUrl: value.coverUrl,
      platforms: value.platforms,
      rating: value.rating,
      releaseDate: value.releaseDate,
    }
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseCatalogGame(value: unknown): CatalogGame {
  if (
    !isRecord(value)
    || typeof value.providerId !== 'string'
    || typeof value.title !== 'string'
    || (value.coverUrl !== null && typeof value.coverUrl !== 'string')
    || !Array.isArray(value.platforms)
    || !value.platforms.every((platform) => typeof platform === 'string')
  ) {
    throw new Error('O serviço de catálogo retornou um jogo em formato inválido.')
  }

  return {
    providerId: value.providerId,
    title: value.title,
    coverUrl: value.coverUrl,
    platforms: value.platforms,
  }
}

function readErrorMessage(value: unknown): string {
  return isRecord(value) && typeof value.error === 'string'
    ? value.error
    : 'Não foi possível consultar o catálogo IGDB.'
}
