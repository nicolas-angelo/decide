import {
  ProviderError,
  record,
  type Answers,
  type DecisionRequest,
  type DecisionProvider,
  type Rounding,
} from '@/protocol'
import { resolveModel, type DecisionModelId } from '@/gateway'

function errorBound(decimals?: number) {
  if (decimals === undefined) return 0
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 15)
    throw new ProviderError('Invalid rounding precision')
  return 0.5 * 10 ** -decimals
}

function probability(p: unknown): p is number {
  return typeof p === 'number' && p >= 0 && p <= 1
}

// Apply the same checks on provider responses and untrusted cache reads.
export function valid(
  answers: unknown,
  questions: DecisionRequest['questions'],
  rounding?: Rounding
): answers is Answers {
  if (
    !record(answers) ||
    Object.keys(answers).length !== Object.keys(questions).length
  )
    return false
  const tolerance = 1e-6
  const delta = errorBound(rounding?.probabilityDecimals)
  const scoreDelta = errorBound(rounding?.scoreDecimals)
  return Object.entries(questions).every(([id, q]) => {
    const a = answers[id]
    if (!Object.hasOwn(answers, id) || !record(a) || a.type !== q.type)
      return false
    if (a.confidence !== undefined && !probability(a.confidence))
      return false
    if (q.type === 'boolean') return probability(a.probability)
    if (
      q.type === 'choice' &&
      (typeof a.choice !== 'string' ||
        !Object.hasOwn(q.criteria, a.choice))
    )
      return false
    if (
      q.type === 'score' &&
      (typeof a.score !== 'number' ||
        !Number.isFinite(a.score) ||
        a.score < 0 ||
        a.score > q.criteria.length - 1)
    )
      return false
    const ps = a.probabilities
    if (ps === undefined) return true
    const keys = Object.keys(q.criteria)
    if (!record(ps) || Object.keys(ps).length !== keys.length) return false
    let sum = 0,
      mean = 0,
      highest = 0
    for (const [i, k] of keys.entries()) {
      const p = ps[k]
      if (!Object.hasOwn(ps, k) || !probability(p)) return false
      sum += p
      mean += i * p
      highest = Math.max(highest, p)
    }
    const n = keys.length
    if (Math.abs(sum - 1) > tolerance + n * delta) return false
    return q.type === 'choice'
      ? highest - (ps[a.choice as string] as number) <=
          tolerance + 2 * delta
      : Math.abs(mean - (a.score as number)) <=
          tolerance + scoreDelta + (delta * n * (n - 1)) / 2
  })
}

function pause(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted()
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort)
      resolve()
    }, ms)
    function abort() {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    signal?.addEventListener('abort', abort, { once: true })
  })
}

// V4 adapters key native confidence by question ID, including batched IDs.
function withConfidence(
  answers: Answers,
  metadata?: Record<string, unknown>
): Answers {
  if (!metadata) return answers
  const maps = Object.values(metadata).flatMap(entry =>
    record(entry) && record(entry.confidence) ? [entry.confidence] : []
  )
  if (!maps.length) return answers
  return Object.fromEntries(
    Object.entries(answers).map(([id, answer]) => {
      const signals = maps
        .filter(map => Object.hasOwn(map, id))
        .map(map => map[id])
        .filter(probability)
      const confidence =
        answer.confidence ??
        (signals.length === 1 ? signals[0] : undefined)
      return [
        id,
        confidence === undefined ? answer : { ...answer, confidence },
      ]
    })
  )
}

export async function execute(
  model: DecisionProvider | DecisionModelId,
  request: DecisionRequest,
  retries = 2
) {
  const provider = resolveModel(model)
  if (
    provider.specificationVersion !== 'v4' ||
    typeof provider.doDecide !== 'function'
  )
    throw new ProviderError(
      'Expected a V4 decision model',
      'unsupported_model'
    )
  if (!Number.isSafeInteger(retries) || retries < 0)
    throw new RangeError('Expected non-negative maxRetries')
  for (const q of Object.values(request.questions)) {
    if (!provider.supportedQuestionTypes.includes(q.type))
      throw new ProviderError(
        'Unsupported question: ' + q.type,
        'unsupported_question'
      )
    if (q.type === 'choice' && !Object.keys(q.criteria).length)
      throw new ProviderError('Empty choices', 'invalid_request')
  }
  const signal = request.abortSignal
  for (let attempt = 0; ; attempt++) {
    signal?.throwIfAborted()
    try {
      const result = await provider.doDecide(request)
      const refused = Object.keys(request.questions).filter(
        id => result?.answers?.[id]?.type === 'refusal'
      )
      if (refused.length)
        throw new ProviderError(
          'Model refused to answer',
          'refusal',
          refused
        )
      if (
        !result ||
        !valid(result.answers, request.questions, result.rounding)
      )
        throw new ProviderError('Invalid decision response')
      return {
        answers: withConfidence(result.answers, result.providerMetadata),
        rounding: result.rounding,
        usage: result.usage ?? {},
      }
    } catch (error) {
      if (
        attempt >= retries ||
        !record(error) ||
        error.isRetryable !== true
      )
        throw error
      await pause(Math.min(250 * 2 ** attempt, 4000), signal)
    }
  }
}
