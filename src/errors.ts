import { ProviderError, record } from '@/protocol'

type Value = string | boolean | number
type Path = (string | number)[]
type BaseIssue = { path: Path; message: string }
export type ValidationIssue = BaseIssue &
  (
    | { code: 'invalid_value'; expected: Value; received: Value }
    | { code: 'too_small'; minimum: number; received: number }
  )
type ProbabilityIssue = BaseIssue &
  (
    | {
        code: 'insufficient_probability'
        minimum: number
        probability: number | undefined
        choice?: string
      }
    | { code: 'tied_decision'; probability: number }
  )
type ProviderIssue = BaseIssue & { provider?: string } & (
    | {
        code: 'api_error'
        statusCode?: number
        isRetryable?: boolean
        generationId?: string
      }
    | {
        code:
          | 'refusal'
          | 'invalid_response'
          | 'unsupported_question'
          | 'unsupported_model'
          | 'invalid_request'
          | 'timeout'
          | 'aborted'
      }
  )
export type DecisionIssue = ProbabilityIssue | ProviderIssue
export type DecisionsIssue = ValidationIssue | DecisionIssue
export type Issue = DecisionsIssue
const marker = Symbol.for('decide-ai/DecisionsError')
export class DecisionsError extends Error {
  readonly name = 'DecisionsError'
  constructor(
    readonly issues: DecisionsIssue[],
    options?: ErrorOptions
  ) {
    super(issues.map(i => i.message).join('; '), options)
    Object.defineProperty(this, marker, { value: true })
  }
  static isInstance(value: unknown): value is DecisionsError {
    return (
      record(value) &&
      Reflect.get(value, marker) === true &&
      Array.isArray(value.issues)
    )
  }
}
export const isDecisionsError = DecisionsError.isInstance
export function isValidationIssue(
  issue: DecisionsIssue
): issue is ValidationIssue {
  return issue.code === 'invalid_value' || issue.code === 'too_small'
}
export function isProviderIssue(
  issue: DecisionsIssue
): issue is ProviderIssue {
  return (
    !isValidationIssue(issue) &&
    issue.code !== 'insufficient_probability' &&
    issue.code !== 'tied_decision'
  )
}

function providerCode(
  cause: unknown,
  name: unknown,
  status: number | undefined,
  aborted: boolean
): ProviderIssue['code'] {
  if (aborted || name === 'AbortError') return 'aborted'
  if (name === 'TimeoutError' || status === 408 || status === 504)
    return 'timeout'
  if (cause instanceof ProviderError) return cause.code
  if (name === 'AI_DecisionRefusalError') return 'refusal'
  if (
    name === 'AI_InvalidResponseDataError' ||
    name === 'AI_JSONParseError' ||
    name === 'GatewayResponseError'
  )
    return 'invalid_response'
  if (name === 'AI_DecisionUnsupportedQuestionTypeError')
    return 'unsupported_question'
  if (
    name === 'AI_NoSuchModelError' ||
    name === 'AI_UnsupportedModelVersionError' ||
    name === 'GatewayModelNotFoundError'
  )
    return 'unsupported_model'
  if (
    name === 'AI_InvalidArgumentError' ||
    name === 'GatewayInvalidRequestError'
  )
    return 'invalid_request'
  return 'api_error'
}
function apiMessage(status?: number) {
  switch (status) {
    case 401:
      return 'Authentication failed'
    case 403:
      return 'Access denied'
    case 429:
      return 'Rate limit exceeded'
    default:
      return 'Decision provider failed'
  }
}
export function providerFailure(
  cause: unknown,
  provider: string,
  aborted = false,
  paths: Path[] = []
) {
  const source = record(cause) ? cause : {}
  const statusCode =
    typeof source.statusCode === 'number' ? source.statusCode : undefined
  const code = providerCode(cause, source.name, statusCode, aborted)
  const messages = {
    api_error: apiMessage(statusCode),
    refusal: 'The model declined to answer',
    invalid_response: 'Invalid decision response',
    unsupported_question: 'Unsupported question type',
    unsupported_model: 'Unsupported decision model',
    invalid_request: 'Invalid decision request',
    timeout: 'Decision timed out',
    aborted: 'Decision cancelled',
  }
  const issues = (paths.length ? paths : [[]]).map(
    (path): ProviderIssue => {
      const common = { path, provider, message: messages[code] }
      if (code !== 'api_error') return { ...common, code }
      return {
        ...common,
        code,
        statusCode,
        isRetryable:
          typeof source.isRetryable === 'boolean'
            ? source.isRetryable
            : undefined,
        generationId:
          typeof source.generationId === 'string'
            ? source.generationId
            : undefined,
      }
    }
  )
  return new DecisionsError(issues, { cause })
}
export type SafeResult<T> =
  { success: true; data: T } | { success: false; error: DecisionsError }
export async function attempt<T>(
  run: () => Promise<T>
): Promise<SafeResult<T>> {
  try {
    return { success: true, data: await run() }
  } catch (error) {
    if (isDecisionsError(error)) return { success: false, error }
    throw error
  }
}
