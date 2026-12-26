import { AnswerCache, fingerprint, type DecisionCache } from '@/cache'
import { execute as sendToModel } from '@/execute'
import type { Question, Answers } from '@/protocol'
import type { Input, EvaluateOptions } from '@/validation'
export type Request = {
  state: Input
  questions: Record<string, Question>
  options: EvaluateOptions
}
export type DecisionEvent = {
  status: 'success' | 'error' | 'cached' | 'aborted'
  cacheError?: boolean
  durationMs: number
  questions: number
  inputTokens?: number
  outputTokens?: number
}
export type TelemetryHandler = (event: DecisionEvent) => void
export type Controls = {
  timeout?: number
  cache?: {
    ttl: number | string
    maxEntries?: number
    storage?: DecisionCache
  }
  telemetry?: boolean | TelemetryHandler
}

function duration(value: number | string) {
  const match =
    typeof value === 'string' && /^(\d+)(ms|s|m|h|d)$/.exec(value)
  const ms =
    typeof value === 'number'
      ? value
      : match
        ? Number(match[1]) *
          ({ ms: 1, s: 1000, m: 60000, h: 3600000, d: 86400000 }[
            match[2]
          ] ?? 0)
        : 0
  if (!Number.isSafeInteger(ms) || ms <= 0)
    throw new RangeError(
      'Expected positive milliseconds or duration such as 1h'
    )
  return ms
}

export const runtime = Symbol('decisionRuntime')
export function configured(options: EvaluateOptions): EvaluateOptions {
  if (options[runtime]) return options
  return { ...options, [runtime]: new Runtime(options) }
}

export class Runtime {
  private readonly caches = new WeakMap<
    NonNullable<Controls['cache']>,
    AnswerCache
  >()
  constructor(private readonly config: EvaluateOptions) {
    this.cacheFor(config.cache)
  }

  private cacheFor(c: Controls['cache']) {
    if (!c) return
    let cache = this.caches.get(c)
    if (!cache) {
      cache = new AnswerCache(duration(c.ttl), c.storage, c.maxEntries)
      this.caches.set(c, cache)
    }
    return cache
  }

  async send({ state, questions, options }: Request): Promise<Answers> {
    const { model, providerOptions, timeout, telemetry } = options
    const cache = this.cacheFor(options.cache)
    const start = performance.now()
    const event: DecisionEvent = {
      status: 'error',
      questions: Object.keys(questions).length,
      durationMs: 0,
    }
    let signal = options.abortSignal
    let timer: ReturnType<typeof setTimeout> | undefined
    let onAbort: (() => void) | undefined
    try {
      signal?.throwIfAborted()
      if (timeout !== undefined) {
        const controller = new AbortController()
        const ms = duration(timeout)
        if (ms > 2147483647) throw new RangeError('Timeout too large')
        signal = signal
          ? AbortSignal.any([signal, controller.signal])
          : controller.signal
        timer = setTimeout(
          () =>
            controller.abort(
              new DOMException('Decision timed out', 'TimeoutError')
            ),
          ms
        )
      }
      const execute = async () => {
        let key: string | undefined
        if (
          cache &&
          model === this.config.model &&
          providerOptions === this.config.providerOptions
        ) {
          key = await fingerprint({ state, questions, options })
          const hit = await cache.read(key, questions).catch(() => {
            event.cacheError = true
          })
          signal?.throwIfAborted()
          if (hit) {
            event.status = 'cached'
            return hit
          }
        }
        const result = await sendToModel(
          model,
          {
            state: [{ type: 'json', value: state }],
            questions,
            providerOptions,
            abortSignal: signal,
          },
          options.maxRetries
        )
        signal?.throwIfAborted()
        event.status = 'success'
        event.inputTokens = result.usage.inputTokens
        event.outputTokens = result.usage.outputTokens
        if (key)
          await cache
            ?.write(key, result.answers, result.rounding)
            .catch(() => {
              event.cacheError = true
            })
        return result.answers
      }
      const request = execute()
      // Also bound the wait for providers that ignore cancellation.
      return await (signal
        ? Promise.race([
            request,
            new Promise<never>((_, reject) => {
              onAbort = () => reject(signal?.reason)
              if (signal?.aborted) onAbort()
              else
                signal?.addEventListener('abort', onAbort, { once: true })
            }),
          ])
        : request)
    } catch (error) {
      if (signal?.aborted) event.status = 'aborted'
      throw error
    } finally {
      clearTimeout(timer)
      if (onAbort) signal?.removeEventListener('abort', onAbort)
      event.durationMs = performance.now() - start
      if (telemetry) {
        try {
          if (telemetry === true) console.info('decision', event)
          else void Promise.resolve(telemetry(event)).catch(() => {})
        } catch {
          /* telemetry must never replay a decision */
        }
      }
    }
  }
}
