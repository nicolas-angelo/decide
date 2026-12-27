import assert from 'node:assert/strict'
import { ALL } from './api'

const origin = 'https://decide.example'
const jar = new Map<string, string>()
const cookies = {
  get: (name: string) => ({ value: jar.get(name) }),
  set: (
    name: string,
    value: string,
    options: { httpOnly: boolean; secure: boolean }
  ) => {
    assert.ok(options.httpOnly && options.secure)
    jar.set(name, value)
  },
  delete: (name: string) => jar.delete(name),
}
function call(query = '', body?: unknown, from = origin) {
  const url = new URL('/api/playground?' + query, origin)
  const request = new Request(
    url,
    body
      ? {
          method: 'POST',
          body: JSON.stringify(body),
          headers: { origin: from, 'Content-Type': 'application/json' },
        }
      : {}
  )
  return ALL({ request, url, cookies } as unknown as Parameters<
    typeof ALL
  >[0])
}

const previous = globalThis.fetch
const env = {
  VERCEL_APP_CLIENT_ID: 'test-app',
  VERCEL_APP_CLIENT_SECRET: 'fake-secret',
  PLAYGROUND_ORIGIN: origin,
}
const saved = new Map(Object.keys(env).map(key => [key, process.env[key]]))
Object.assign(process.env, env)
let calls = 0
try {
  globalThis.fetch = (async (
    url: RequestInfo | URL,
    init?: RequestInit
  ) => {
    const path = new URL(String(url)).pathname
    if (path === '/login/oauth/token')
      return Response.json({
        access_token: 'test-credential',
        expires_in: 3600,
      })
    if (path === '/login/oauth/token/revoke') return Response.json({})
    const headers = new Headers(init?.headers)
    assert.equal(headers.get('authorization'), 'Bearer test-credential')
    if (path === '/v2/teams')
      return Response.json({ teams: [{ id: 'team_1', name: 'Example' }] })
    assert.equal(path, '/v4/ai/decision-model')
    assert.equal(headers.get('x-vercel-ai-gateway-team'), 'team_1')
    const [key] = Object.keys(JSON.parse(String(init?.body)).questions)
    calls++
    return Response.json({
      answers: { [key!]: { type: 'boolean', probability: 0.95 } },
    })
  }) as typeof fetch
  const start = async () =>
    new URL((await call('action=login')).headers.get('location')!)
  const first = await start()
  assert.equal(first.searchParams.get('code_challenge_method'), 'S256')
  await call('action=callback&state=invalid&code=test')
  assert.ok(!jar.has('decide_session'))
  const state = (await start()).searchParams.get('state')
  const callback = await call(
    'action=callback&state=' + state + '&code=test'
  )
  assert.equal(callback.headers.get('location'), '/playground')
  assert.ok(!jar.get('decide_session')!.includes('test-credential'))
  assert.deepEqual(await (await call()).json(), {
    teams: [{ id: 'team_1', name: 'Example' }],
  })
  const body = {
    team: 'team_1',
    code: "await decision.is('Refund?',input)",
    input: '{"input":"Please refund"}',
  }
  assert.equal(
    (await call('action=run', body, 'https://other.example')).status,
    403
  )
  assert.equal(
    (await call('action=run', { ...body, team: 'team_other' })).status,
    400
  )
  assert.equal(calls, 0)
  const result = await (await call('action=run', body)).json()
  assert.equal(result.result, true, JSON.stringify(result))
  assert.equal(calls, 1)
  await call('action=logout', {})
  assert.equal((await call('action=run', body)).status, 401)
} finally {
  globalThis.fetch = previous
  for (const [name, value] of saved)
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
}
