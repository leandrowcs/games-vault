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

declare const process: {
  env: Record<string, string | undefined>
}

type DiscoverMode = 'trending' | 'rated' | 'releases'

class ApiFailure extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message)
  }
}

let cachedTwitchToken: { value: string; expiresAt: number } | null = null

export default async function handler(request: ApiRequest, response: ApiResponse) {
  response.setHeader('Cache-Control', 'no-store')

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET')
    return response.status(405).json({ error: 'Método não permitido.' })
  }

  const rawMode = request.query?.mode
  const mode: DiscoverMode =
    rawMode === 'rated' || rawMode === 'releases' ? rawMode : 'trending'

  const apiKey = process.env.VITE_FIREBASE_API_KEY
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID
  const clientId = process.env.TWITCH_CLIENT_ID
  const clientSecret = process.env.TWITCH_CLIENT_SECRET
  if (!apiKey || !projectId || !clientId || !clientSecret) {
    return response.status(503).json({ error: 'A descoberta IGDB ainda não está configurada no servidor.' })
  }

  const authorization = request.headers?.authorization
  const idToken = typeof authorization === 'string' && authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : ''
  const userId = idToken.length <= 8192 ? getGoogleTokenSubject(idToken, projectId) : null
  if (!userId) {
    return response.status(401).json({ error: 'Entre com sua conta Google para ver os destaques.' })
  }

  try {
    if (!await verifyFirebaseIdToken(idToken, apiKey, userId)) {
      return response.status(401).json({ error: 'Sua sessão expirou. Entre novamente para ver os destaques.' })
    }

    const accessToken = await getTwitchAccessToken(clientId, clientSecret)
    const games = await discoverIgdb(mode, clientId, accessToken)
    return response.status(200).json({ games })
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
  if (cachedTwitchToken && cachedTwitchToken.expiresAt > Date.now() + 60_000) {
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
    value: payload.access_token,
    expiresAt: Date.now() + payload.expires_in * 1000,
  }
  return cachedTwitchToken.value
}

async function discoverIgdb(mode: DiscoverMode, clientId: string, accessToken: string) {
  const now = Math.floor(Date.now() / 1000)
  const sixMonthsAgo = now - (180 * 24 * 60 * 60)
  const eighteenMonthsAhead = now + (548 * 24 * 60 * 60)
  const sort =
    mode === 'rated' ? 'rating desc'
      : mode === 'releases' ? 'first_release_date asc'
        : 'hypes desc'
  const where =
    mode === 'rated' ? ' where rating != null & rating_count >= 20'
      : mode === 'releases' ? ` where first_release_date >= ${sixMonthsAgo} & first_release_date <= ${eighteenMonthsAhead}`
        : ''
  const queryParts = [
    'fields name,cover.image_id,platforms.name,first_release_date,rating,rating_count,hypes',
  ]
  if (where) queryParts.push(where.trim())
  queryParts.push(`sort ${sort}`)
  queryParts.push('limit 50')

  let result: Response
  try {
    result = await fetch('https://api.igdb.com/v4/games', {
      method: 'POST',
      headers: {
        'Client-ID': clientId,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'text/plain',
      },
      body: `${queryParts.join('; ')};`,
    })
  } catch {
    throw new ApiFailure(502, 'Não foi possível consultar os destaques IGDB.')
  }

  if (result.status === 429) throw new ApiFailure(503, 'O catálogo IGDB está temporariamente limitado. Tente novamente.')
  if (!result.ok) throw new ApiFailure(502, 'O catálogo IGDB não conseguiu concluir a consulta.')

  const payload: unknown = await result.json()
  if (!Array.isArray(payload)) throw new ApiFailure(502, 'O catálogo IGDB retornou dados inválidos.')

  return payload.flatMap((value) => {
    if (
      !isRecord(value)
      || typeof value.id !== 'number'
      || !Number.isSafeInteger(value.id)
      || typeof value.name !== 'string'
      || value.name.trim().length === 0
      || value.name.length > 160
    ) return []

    const platforms = Array.isArray(value.platforms)
      ? value.platforms.flatMap((platform) =>
        isRecord(platform) && typeof platform.name === 'string' ? [platform.name] : [],
      )
      : []
    const supportedPlatforms = platforms.filter((platform) =>
      /playstation 5|ps5/i.test(platform) || /nintendo switch 2|switch 2/i.test(platform),
    )
    if (supportedPlatforms.length === 0) return []

    const cover = isRecord(value.cover)
      && typeof value.cover.image_id === 'string'
      && /^[a-zA-Z0-9]+$/.test(value.cover.image_id)
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${value.cover.image_id}.jpg`
      : null
    const rating = typeof value.rating === 'number' && Number.isFinite(value.rating)
      ? Math.round(value.rating)
      : null
    const releaseDate = typeof value.first_release_date === 'number'
      ? new Date(value.first_release_date * 1000).toISOString().slice(0, 10)
      : null

    return [{
      providerId: String(value.id),
      title: value.name,
      coverUrl: cover,
      platforms: supportedPlatforms,
      rating,
      releaseDate,
    }]
  }).slice(0, 12)
}
