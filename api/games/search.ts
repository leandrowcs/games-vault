interface ApiRequest {
  method?: string
  query?: Record<string, string | string[] | undefined>
  headers?: Record<string, string | string[] | undefined>
}

interface ApiResponse {
  setHeader(name: string, value: string): void
  status(code: number): ApiResponse
  json(body: unknown): void
}

interface IgdbGame {
  id: number
  name: string
  cover: { image_id: string } | null
  platforms: string[]
}

declare const process: {
  env: Record<string, string | undefined>
}

class ApiFailure extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message)
  }
}

let cachedTwitchToken: { clientId: string; value: string; expiresAt: number } | null = null

export default async function handler(request: ApiRequest, response: ApiResponse) {
  response.setHeader('Cache-Control', 'no-store')

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Método não permitido.' })
  }

  const query = request.query?.q
  if (typeof query !== 'string' || query.trim().length < 2 || query.length > 80) {
    return response.status(400).json({ error: 'Informe um título com 2 a 80 caracteres.' })
  }
  const platform = request.query?.platform
  if (platform !== undefined && (typeof platform !== 'string' || platform.trim().length === 0 || platform.length > 80)) {
    return response.status(400).json({ error: 'Informe uma plataforma válida para filtrar a busca.' })
  }

  const apiKey = process.env.VITE_FIREBASE_API_KEY
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID
  const clientId = process.env.TWITCH_CLIENT_ID
  const clientSecret = process.env.TWITCH_CLIENT_SECRET
  if (!apiKey || !projectId || !clientId || !clientSecret) {
    return response.status(503).json({ error: 'A busca IGDB ainda não está configurada no servidor.' })
  }

  const authorization = request.headers?.authorization
  const idToken = typeof authorization === 'string' && authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : ''
  const userId = idToken.length <= 8192 ? getGoogleTokenSubject(idToken, projectId) : null
  if (!userId) {
    return response.status(401).json({ error: 'Entre com sua conta Google para pesquisar.' })
  }

  try {
    if (!await verifyFirebaseIdToken(idToken, apiKey, userId)) {
      return response.status(401).json({ error: 'Sua sessão expirou. Entre novamente para pesquisar.' })
    }

    const accessToken = await getTwitchAccessToken(clientId, clientSecret)
    const games = await searchIgdb(query.trim(), clientId, accessToken, platform?.trim() ?? null)
    return response.status(200).json({
      games: games.slice(0, 15).map((game) => ({
        providerId: String(game.id),
        title: game.name,
        coverUrl: game.cover
          ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg`
          : null,
        platforms: game.platforms,
      })),
    })
  } catch (error) {
    if (error instanceof ApiFailure) {
      return response.status(error.statusCode).json({ error: error.message })
    }
    return response.status(502).json({ error: 'O catálogo IGDB está indisponível. Tente novamente mais tarde.' })
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getGoogleTokenSubject(idToken: string, projectId: string): string | null {
  const segments = idToken.split('.')
  if (segments.length !== 3) return null

  try {
    const payload = segments[1].replace(/-/g, '+').replace(/_/g, '/')
    const claims: unknown = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '=')))
    if (
      !isRecord(claims)
      || !isRecord(claims.firebase)
      || claims.aud !== projectId
      || claims.iss !== `https://securetoken.google.com/${projectId}`
      || typeof claims.sub !== 'string'
      || claims.firebase.sign_in_provider !== 'google.com'
    ) {
      return null
    }
    return claims.sub
  } catch {
    return null
  }
}

async function verifyFirebaseIdToken(idToken: string, apiKey: string, userId: string): Promise<boolean> {
  let result: Response
  try {
    result = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    })
  } catch {
    throw new ApiFailure(503, 'Não foi possível validar a sessão. Tente novamente.')
  }

  if (result.status === 400 || result.status === 401) return false
  if (!result.ok) throw new ApiFailure(503, 'Não foi possível validar a sessão. Tente novamente.')

  const payload: unknown = await result.json()
  if (!isRecord(payload) || !Array.isArray(payload.users)) return false
  return payload.users.some((user) => isRecord(user) && user.localId === userId)
}

async function getTwitchAccessToken(clientId: string, clientSecret: string): Promise<string> {
  if (cachedTwitchToken?.clientId === clientId && cachedTwitchToken.expiresAt > Date.now() + 60_000) {
    return cachedTwitchToken.value
  }

  let result: Response
  try {
    result = await fetch('https://id.twitch.tv/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: 'client_credentials',
      }),
    })
  } catch {
    throw new ApiFailure(503, 'Não foi possível autenticar com o catálogo IGDB.')
  }

  if (!result.ok) throw new ApiFailure(503, 'As credenciais do catálogo IGDB não foram aceitas.')
  const payload: unknown = await result.json()
  if (!isRecord(payload) || typeof payload.access_token !== 'string' || typeof payload.expires_in !== 'number') {
    throw new ApiFailure(503, 'O provedor IGDB retornou uma resposta de autenticação inválida.')
  }

  cachedTwitchToken = {
    clientId,
    value: payload.access_token,
    expiresAt: Date.now() + payload.expires_in * 1000,
  }
  return cachedTwitchToken.value
}

async function searchIgdb(
  query: string,
  clientId: string,
  accessToken: string,
  platform: string | null,
): Promise<IgdbGame[]> {
  const escapedQuery = query.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, ' ')
  const candidateLimit = platform ? 100 : 15
  let result: Response
  try {
    result = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'text/plain',
      },
      body: `search "${escapedQuery}"; fields name,cover.image_id,platforms.name; limit ${candidateLimit};`,
    })
  } catch {
    throw new ApiFailure(502, 'Não foi possível consultar o catálogo IGDB.')
  }

  if (result.status === 429) throw new ApiFailure(503, 'O catálogo IGDB está temporariamente limitado. Tente novamente.')
  if (!result.ok) throw new ApiFailure(502, 'O catálogo IGDB não conseguiu concluir a busca.')

  const payload: unknown = await result.json()
  if (!Array.isArray(payload)) throw new ApiFailure(502, 'O catálogo IGDB retornou dados inválidos.')

  const games = payload.slice(0, candidateLimit).map((value) => {
    if (
      !isRecord(value)
      || typeof value.id !== 'number'
      || !Number.isSafeInteger(value.id)
      || typeof value.name !== 'string'
      || value.name.trim().length === 0
      || value.name.length > 160
    ) {
      throw new ApiFailure(502, 'O catálogo IGDB retornou dados inválidos.')
    }

    const cover = isRecord(value.cover)
      && typeof value.cover.image_id === 'string'
      && /^[a-zA-Z0-9]+$/.test(value.cover.image_id)
      ? { image_id: value.cover.image_id }
      : null
    const platforms = Array.isArray(value.platforms)
      ? value.platforms
        .flatMap((platform) => isRecord(platform) && typeof platform.name === 'string' ? [platform.name] : [])
        .slice(0, 10)
      : []

    return { id: value.id, name: value.name, cover, platforms }
  })
  if (!platform) return games

  const normalizedPlatform = normalizePlatform(platform)
  return games.filter((game) =>
    game.platforms.some((gamePlatform) => normalizePlatform(gamePlatform) === normalizedPlatform),
  )
}

function normalizePlatform(platform: string): string {
  return platform.toLocaleLowerCase().replace(/[^a-z0-9]/g, '')
}
