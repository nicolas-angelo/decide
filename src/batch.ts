import { runtime, Runtime } from '@/runtime'
import type { Request } from '@/runtime'
import type { Question, Answers } from '@/protocol'
import type { EvaluateOptions } from '@/validation'
type Questions = Record<string, Question>
type Pending = Request & {
  resolve: (answers: Answers) => void
  reject: (error: unknown) => void
}

function send(request: Request) {
  return (request.options[runtime] ?? new Runtime(request.options)).send(
    request
  )
}

async function flush(items: Pending[]) {
  try {
    const first = items[0]
    if (items.length === 1) return first.resolve(await send(first))
    const same = items.every(item => item.state === first.state)
    const state = same
      ? first.state
      : Object.fromEntries(
          items.map((item, i) => ['input' + i, item.state])
        )
    const questions: Questions = {}
    const mappings = items.map(({ questions: original }, i) =>
      Object.entries(original).map(([key, q], j) => {
        const id = 'q' + i + '_' + j
        questions[id] = same
          ? q
          : {
              ...q,
              instructions:
                'Use only input' +
                i +
                ' from state. ' +
                (q.instructions ?? ''),
            }
        return [key, id] as const
      })
    )
    const answers = await send({
      state,
      questions,
      options: first.options,
    })
    items.forEach((item, i) =>
      item.resolve(
        Object.fromEntries(
          mappings[i].map(([key, id]) => [key, answers[id]])
        )
      )
    )
  } catch (error) {
    for (const item of items) item.reject(error)
  }
}

// One queue per evaluation or explicitly scoped parse. Never share across callers.
export class Batch {
  private pending: Pending[][] = []
  run(request: Request): Promise<Answers> {
    const { options, state } = request
    if (options.batching === false) return send(request)
    return new Promise((resolve, reject) => {
      const item = { ...request, resolve, reject }
      const group = this.pending.find(([first]) => {
        const a = first.options
        return (
          compatible(a, options) &&
          (first.state === state ||
            options.batching === 'shared' ||
            options.batching === true)
        )
      })
      if (group) {
        group.push(item)
        return
      }
      if (!this.pending.length)
        queueMicrotask(() => {
          const groups = this.pending
          this.pending = []
          for (const group of groups) void flush(group)
        })
      this.pending.push([item])
    })
  }
}
export const scheduler = Symbol('scheduler')

export function compatible(a: EvaluateOptions, options: EvaluateOptions) {
  return (
    a.model === options.model &&
    a[runtime] === options[runtime] &&
    a.timeout === options.timeout &&
    a.telemetry === options.telemetry &&
    a.cache === options.cache &&
    a.cacheScope === options.cacheScope &&
    a.abortSignal === options.abortSignal &&
    a.providerOptions === options.providerOptions &&
    a.maxRetries === options.maxRetries &&
    a.batching === options.batching
  )
}
