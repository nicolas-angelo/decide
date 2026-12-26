import { valid } from '@/execute'
import { record, type Answers, type Rounding } from '@/protocol'
import type { Request } from '@/runtime'

/** Values must round-trip as JSON. TTL is in milliseconds. */
export interface DecisionCache {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown, ttl: number): Promise<void>
  delete(key: string): Promise<void>
}

class MemoryCache implements DecisionCache {
  private entries = new Map<string, unknown>()
  constructor(private capacity: number) {}
  async get(key: string) {
    return this.entries.get(key)
  }
  async set(key: string, value: unknown) {
    if (!this.entries.has(key) && this.entries.size >= this.capacity)
      this.entries.delete(this.entries.keys().next().value!)
    this.entries.set(key, value)
  }
  async delete(key: string) {
    this.entries.delete(key)
  }
}

export async function fingerprint({ state, questions, options }: Request) {
  const { model, cacheScope, providerOptions } = options
  const identity =
    typeof model === 'string' ? model : [model.provider, model.modelId]
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      identity,
      cacheScope,
      providerOptions,
      questions,
      state,
    ])
  )
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return (
    'decisions:v1:' +
    Array.from(hash, n => n.toString(16).padStart(2, '0')).join('')
  )
}

export class AnswerCache {
  private storage: DecisionCache
  constructor(
    private ttl: number,
    storage?: DecisionCache,
    capacity = 256
  ) {
    if (!Number.isSafeInteger(capacity) || capacity < 1)
      throw new RangeError('Expected positive maxEntries')
    this.storage = storage ?? new MemoryCache(capacity)
  }
  async read(key: string, questions: Request['questions']) {
    const entry = await this.storage.get(key)
    if (entry == null) return
    if (
      record(entry) &&
      typeof entry.created === 'number' &&
      typeof entry.expires === 'number' &&
      Math.min(entry.expires, entry.created + this.ttl) > Date.now() &&
      valid(
        entry.answers,
        questions,
        entry.rounding as Rounding | undefined
      )
    )
      return entry.answers
    await this.storage.delete(key)
  }
  async write(key: string, answers: Answers, rounding?: Rounding) {
    const created = Date.now()
    await this.storage.set(
      key,
      { created, expires: created + this.ttl, answers, rounding },
      this.ttl
    )
  }
}
