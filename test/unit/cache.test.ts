import { expect, test } from 'bun:test'
import {
  createDecisions,
  DecisionsError,
  type DecisionCache,
  type DecisionEvent,
} from '@/index'
import { mockDecision } from '@/testing'

class Store implements DecisionCache {
  entries = new Map<string, string>()
  ttl = 0
  async get(key: string) {
    return JSON.parse(this.entries.get(key) ?? 'null')
  }
  async set(key: string, value: unknown, ttl: number) {
    this.entries.set(key, JSON.stringify(value))
    this.ttl = ttl
  }
  async delete(key: string) {
    this.entries.delete(key)
  }
}
test('shared storage reuses the raw 0.89 result and each caller applies its own probability', async () => {
  const storage = new Store()
  const model = mockDecision({
    answer: { type: 'boolean', probability: 0.89 },
  })
  const events: DecisionEvent[] = []
  const options = {
    model,
    cache: { ttl: '1h', storage },
    telemetry: (e: DecisionEvent) => events.push(e),
  }
  const ai = createDecisions(options)
  const second = createDecisions(options)
  const text = 'Private customer message'
  expect(await ai.is('Spam?', text, { minProbability: 0.7 })).toBe(true)
  await expect(
    second.is('Spam?', text, { minProbability: 0.95 })
  ).rejects.toBeInstanceOf(DecisionsError)
  expect(await second.is('Spam?', text, { minProbability: 0.85 })).toBe(
    true
  )
  expect(events.map(e => e.status)).toEqual([
    'success',
    'cached',
    'cached',
  ])
  expect(model.calls).toHaveLength(1)
  expect(storage.ttl).toBe(3600000)
  const key = [...storage.entries.keys()][0]
  expect(key).toMatch(/^decisions:v1:[a-f0-9]{64}$/)
  expect(storage.entries.get(key)).not.toContain(text)
  await ai.is('Spam?', text, { cacheScope: 'tenant' })
  const other = mockDecision({ answer: false })
  Object.defineProperty(other, 'modelId', { value: 'other' })
  expect(
    await createDecisions({ ...options, model: other }).is('Spam?', text)
  ).toBe(false)
  expect(storage.entries.size).toBe(3)
})
test('invalid or expired entries are replaced and storage errors fail open', async () => {
  const storage = new Store()
  const model = mockDecision({ answer: true })
  const ai = createDecisions({ model, cache: { storage, ttl: 5000 } })
  await ai.is('Spam?', 'message')
  const key = [...storage.entries.keys()][0]
  for (const patch of [
    { expires: 0 },
    { answers: { answer: { type: 'boolean', probability: 42 } } },
  ]) {
    storage.entries.set(
      key,
      JSON.stringify({ ...(await storage.get(key)), ...patch })
    )
    expect(await ai.is('Spam?', 'message')).toBe(true)
  }
  storage.get = async () => {
    throw Error('offline')
  }
  storage.set = async () => {
    throw Error('offline')
  }
  expect(await ai.is('Spam?', 'message')).toBe(true)
  expect(model.calls).toHaveLength(4)
})
