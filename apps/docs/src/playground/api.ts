import type { APIRoute } from 'astro'
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from 'node:crypto'
import { livePreview } from './gateway'
import { runDecision } from './runner'

export const prerender = false
const random = () => randomBytes(32).toString('base64url')
const hash = (s: string) => createHash('sha256').update(s).digest()
const endpoint = 'https://api.vercel.com/login/oauth/token'
const path = '/api/playground'
const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
}
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers })
const redirect = (location: string) =>
  new Response(null, { status: 303, headers: { ...headers, location } })
type Team = { id: string; name: string }
type Session = { token: string }

export const ALL: APIRoute = async ({ request, cookies, url }) => {
  const id = process.env.VERCEL_APP_CLIENT_ID
  const secret = process.env.VERCEL_APP_CLIENT_SECRET
  const origin = process.env.PLAYGROUND_ORIGIN
  const action = url.searchParams.get('action')
  const failed = () => redirect('/playground?login=failed')
  if (
    !id ||
    !secret ||
    !origin ||
    origin !== url.origin ||
    (!origin.startsWith('https://') && url.hostname !== 'localhost')
  ) {
    if (request.method === 'GET' && !action)
      return json({ teams: [], configured: false })
    if (action === 'login')
      return redirect('/playground?login=unavailable')
    return json(
      { error: 'Vercel login is not configured for this site.' },
      503
    )
  }
  const options = {
    path,
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax' as const,
  }
  const key = hash('decide-playground:' + secret)
  function save(name: string, data: object, ttl: number) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    cipher.setAAD(Buffer.from(name))
    const body = Buffer.from(
      JSON.stringify({ data, expires: Date.now() + ttl * 1000 })
    )
    const encrypted = Buffer.concat([
      iv,
      cipher.update(body),
      cipher.final(),
      cipher.getAuthTag(),
    ])
    cookies.set(name, encrypted.toString('base64url'), {
      ...options,
      maxAge: ttl,
    })
  }
  function read<T>(name: string): T | undefined {
    const value = cookies.get(name)?.value
    if (!value) return
    try {
      const bytes = Buffer.from(value, 'base64url')
      const decipher = createDecipheriv(
        'aes-256-gcm',
        key,
        bytes.subarray(0, 12)
      )
      decipher.setAAD(Buffer.from(name))
      decipher.setAuthTag(bytes.subarray(-16))
      const { expires, data } = JSON.parse(
        Buffer.concat([
          decipher.update(bytes.subarray(12, -16)),
          decipher.final(),
        ]).toString()
      )
      if (expires > Date.now()) return data
    } catch {
      return
    }
  }
  const callback = origin + path + '?action=callback'
  if (request.method === 'GET') {
    if (action === 'login') {
      const state = random(),
        verifier = random()
      save('decide_login', { state, verifier }, 600)
      return redirect(
        'https://vercel.com/oauth/authorize?' +
          new URLSearchParams({
            client_id: id,
            redirect_uri: callback,
            response_type: 'code',
            scope: 'openid',
            state,
            code_challenge_method: 'S256',
            code_challenge: hash(verifier).toString('base64url'),
          })
      )
    }
    if (action === 'callback') {
      const login = read<{ state: string; verifier: string }>(
        'decide_login'
      )
      cookies.delete('decide_login', options)
      const code = url.searchParams.get('code')
      if (!login || !code || login.state !== url.searchParams.get('state'))
        return failed()
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
          body: new URLSearchParams({
            client_id: id,
            client_secret: secret,
            code,
            redirect_uri: callback,
            code_verifier: login.verifier,
            grant_type: 'authorization_code',
          }),
        })
        if (!res.ok) return failed()
        const { access_token: token, expires_in: expires } =
          await res.json()
        if (
          typeof token !== 'string' ||
          !token ||
          !Number.isFinite(expires) ||
          expires <= 0
        )
          return failed()
        const teams = await getTeams(token)
        if (!teams.length) return redirect('/playground?login=permissions')
        save('decide_session', { token }, Math.min(3600, expires))
        return redirect('/playground')
      } catch {
        return failed()
      }
    }
    const session = read<Session>('decide_session')
    if (!session) return json({ teams: [] })
    try {
      return json({ teams: await getTeams(session.token) })
    } catch {
      return json(
        { error: 'Could not load Vercel teams. Sign in again.' },
        401
      )
    }
  }
  if (
    request.method !== 'POST' ||
    request.headers.get('origin') !== origin
  )
    return json({ error: 'Invalid origin.' }, 403)
  const session = read<Session>('decide_session')
  if (action === 'logout') {
    cookies.delete('decide_session', options)
    if (session)
      await fetch(endpoint + '/revoke', {
        method: 'POST',
        headers: {
          Authorization:
            'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
        },
        body: new URLSearchParams({ token: session.token }),
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      }).catch(() => {})
    return json({ teams: [] })
  }
  if (!session)
    return json({ error: 'Sign in again to use Gateway.' }, 401)
  if (
    action !== 'run' ||
    request.headers.get('content-type') !== 'application/json' ||
    Number(request.headers.get('content-length')) > 100000
  )
    return json({ error: 'Invalid request.' }, 400)
  try {
    const { code, input, team } = await request.json()
    if (
      typeof code !== 'string' ||
      typeof input !== 'string' ||
      typeof team !== 'string' ||
      !(await getTeams(session.token)).some(t => t.id === team)
    )
      return json({ error: 'Select an authorized Vercel team.' }, 400)
    const preview = livePreview(session.token, team)
    try {
      return json(await runDecision(code, input, preview))
    } catch (error) {
      if (!preview.stats().requests && error instanceof Error)
        return json({ error: error.message }, 400)
      return json(
        {
          error:
            'Gateway request failed. Check your team access, credits and input. Each run allows up to 8 requests.',
        },
        502
      )
    }
  } catch {
    return json(
      { error: 'Unable to run this decision. Check your session.' },
      400
    )
  }
}
async function getTeams(token: string): Promise<Team[]> {
  const response = await fetch(
    'https://api.vercel.com/v2/teams?limit=100',
    {
      headers: { Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    }
  )
  if (!response.ok) throw new Error('Missing team access')
  return (await response.json()).teams.map(({ id, name }: Team) => ({
    id,
    name,
  }))
}
