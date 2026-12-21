export interface CatalogGame {
  providerId: string
  title: string
  coverUrl: string | null
  platforms: string[]
}

export const catalogPlatforms = [
  { id: 'ps5', label: 'PlayStation 5' },
  { id: 'ps4', label: 'PlayStation 4' },
  { id: 'xboxSeries', label: 'Xbox Series X|S' },
  { id: 'xboxOne', label: 'Xbox One' },
  { id: 'switch', label: 'Nintendo Switch' },
  { id: 'pc', label: 'PC' },
] as const

export type CatalogPlatform = typeof catalogPlatforms[number]['id']

export async function searchIgdbGames(
  query: string,
  idToken: string,
  platform?: CatalogPlatform,
): Promise<CatalogGame[]> {
  const platformQuery = platform ? `&platform=${platform}` : ''
  const response = await fetch(`/api/games/search?q=${encodeURIComponent(query)}${platformQuery}`, {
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
