export type Json =
  string | number | boolean | null | readonly Json[] | Input
export type Input = { readonly [key: string]: Json | undefined }
export type Question =
  | { type: 'boolean'; instructions: string }
  | {
      type: 'choice'
      criteria: Record<string, string>
      instructions?: string
    }
  | { type: 'score'; criteria: readonly string[]; instructions?: string }
type Distribution = Record<string, number>
export type Answer = { confidence?: number } & (
  | { type: 'boolean'; probability: number }
  | { type: 'choice'; choice: string; probabilities?: Distribution }
  | { type: 'score'; score: number; probabilities?: Distribution }
)
export type Answers = Record<string, Answer>
export type DecisionRequest = {
  state: readonly [{ type: 'json'; value: Input }]
  questions: Record<string, Question>
  abortSignal?: AbortSignal
  providerOptions?: Record<string, Input>
}
export type Rounding = {
  probabilityDecimals?: number
  scoreDecimals?: number
}
export type DecisionResponse = {
  answers: Record<string, Answer | { type: 'refusal' | 'box' }>
  providerMetadata?: Record<string, unknown>
  usage?: { inputTokens?: number; outputTokens?: number }
  rounding?: Rounding
}

// Structural subset of the V4 protocol. The caller owns the provider instance.
export interface DecisionProvider {
  readonly specificationVersion: 'v4'
  readonly provider: string
  readonly modelId: string
  readonly supportedQuestionTypes: readonly string[]
  doDecide(request: DecisionRequest): PromiseLike<DecisionResponse>
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'unsupported_model'
      | 'unsupported_question'
      | 'invalid_request'
      | 'invalid_response'
      | 'refusal' = 'invalid_response',
    readonly questionIds: string[] = []
  ) {
    super(message)
    this.name = 'ProviderError'
  }
}
