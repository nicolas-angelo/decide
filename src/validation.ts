import {
  configured,
  runtime,
  type Runtime,
  type Controls,
} from '@/runtime'
import { Batch, scheduler, compatible } from '@/batch'
import { outputSchema } from '@/standard'
import type {
  Question,
  DecisionProvider,
  Input,
  DecisionRequest,
} from '@/protocol'
import type { DecisionModelId } from '@/gateway'
export type { Input } from '@/protocol'
export type { DecisionModelId } from '@/gateway'
export type DecisionModel = DecisionModelId | DecisionProvider
type Value = string | boolean | number
type Path = (string | number)[]
import {
  attempt,
  DecisionsError,
  providerFailure,
  type ValidationIssue,
} from '@/errors'
import { record } from '@/protocol'
export {
  DecisionsError,
  isDecisionsError,
  type DecisionsIssue,
  type Issue,
  type SafeResult,
  type ValidationIssue,
  type DecisionIssue,
} from '@/errors'
type Rule = (
  | { code: 'invalid_value'; expected: Value }
  | { code: 'too_small'; minimum: number }
) & { passes: (value: Value) => boolean; message?: string }
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  maximumFractionDigits: 4,
})
export const overrides = Symbol('call overrides')
export const settings = Symbol('definition settings')
export class Check<T extends Value> {
  declare readonly output: T
  constructor(
    readonly question: Question,
    readonly selection?: string[],
    readonly errorPath?: Path,
    readonly rule?: Rule
  ) {}

  readonly [settings]?: Partial<EvaluateOptions>

  protected copy(changes: object): this {
    return Object.assign(
      Object.create(Object.getPrototypeOf(this)),
      this,
      changes
    )
  }

  fields(first: string, ...rest: string[]) {
    return this.copy({ selection: [...new Set([first, ...rest])].sort() })
  }

  path(first: string, ...rest: Path) {
    return this.copy({ errorPath: [first, ...rest] })
  }

  expect(expected: T, message?: string) {
    return this.require({
      code: 'invalid_value',
      expected,
      passes: value => value === expected,
      message,
    })
  }

  gte(minimum: T extends number ? number : never, message?: string) {
    return this.require({
      code: 'too_small',
      minimum,
      passes: value => typeof value === 'number' && value >= minimum,
      message,
    })
  }

  private require(rule: Rule) {
    if (this.rule)
      throw new TypeError('Only one expectation per check is supported')
    return this.copy({ rule })
  }
}

export type Shape = Record<string, Check<Value>>
export type Output<S extends Shape> = { [K in keyof S]: S[K]['output'] }
export type EvaluateOptions = Controls & {
  [overrides]?: Partial<EvaluateOptions>
  [runtime]?: Runtime
  cacheScope?: string
  batching?: boolean | 'shared' | 'isolated'
  [scheduler]?: Batch
  model: DecisionModel
  minProbability?: number
  abortSignal?: AbortSignal
  maxRetries?: number
  providerOptions?: DecisionRequest['providerOptions']
}

function compile(shape: Shape, input: Input, options: EvaluateOptions) {
  type Entry = [string, Check<Value>, number | undefined]
  const groups: {
    key: string
    state: Input
    options: EvaluateOptions
    entries: Entry[]
  }[] = []
  for (const [id, check] of Object.entries(shape)) {
    const config = {
      ...options,
      ...check[settings],
      ...options[overrides],
    }
    if (Object.hasOwn(config, 'confidence'))
      throw new TypeError(
        'Rename the confidence threshold to minProbability'
      )
    const { minProbability } = config
    if (
      minProbability !== undefined &&
      !(minProbability >= 0.5 && minProbability <= 1)
    )
      throw new RangeError('minProbability must be between 0.5 and 1')
    const fields = check.selection
    const key = JSON.stringify(fields ?? null)
    let group =
      config.batching === false
        ? undefined
        : groups.find(g => g.key === key && compatible(g.options, config))
    if (!group) {
      const state = fields
        ? Object.fromEntries(
            fields.map(field => {
              if (
                !Object.hasOwn(input, field) ||
                input[field] === undefined
              )
                throw new TypeError('Missing field: ' + field)
              return [field, input[field]]
            })
          )
        : input
      group = { key, state, options: config, entries: [] }
      groups.push(group)
    }
    group.entries.push([id, check, minProbability])
  }
  return groups
}

export type Detail<T> = [T] extends [boolean]
  ? { value: T; probability: number; confidence?: number }
  : [T] extends [number]
    ? {
        value: T
        probabilities?: Record<number, number>
        confidence?: number
      }
    : {
        value: T
        probability: number | undefined
        probabilities?: Record<T & string, number>
        confidence?: number
      }

export type Details<T> = { [K in keyof T]: Detail<T[K]> }

async function evaluate<S extends Shape>(
  shape: S,
  input: Input,
  options: EvaluateOptions,
  detailed = false
): Promise<Output<S> | Details<Output<S>>> {
  options = configured(options)
  const issues: ValidationIssue[] = []
  const values: [string, unknown][] = []
  const batch = options[scheduler] ?? new Batch()
  const groups = compile(shape, input, options)
  const results = await Promise.all(
    groups.map(async ({ state, entries, options }) => {
      const questions = Object.fromEntries(
        entries.map(([id, check]) => [id, check.question])
      )
      const answers = await batch
        .run({ state, questions, options })
        .catch(cause => {
          const ids =
            record(cause) && Array.isArray(cause.questionIds)
              ? cause.questionIds
              : []
          const paths = entries
            .filter(([id]) => ids.includes(id))
            .map(([id, check]) => check.errorPath ?? [id])
          throw providerFailure(
            cause,
            typeof options.model === 'string'
              ? 'gateway'
              : options.model.provider,
            options.abortSignal?.aborted,
            paths
          )
        })
      return { entries, answers }
    })
  )
  for (const { entries, answers } of results) {
    for (const [id, check, minProbability] of entries) {
      const answer = answers[id]
      let value: Value
      let selectedProbability: number | undefined
      switch (answer.type) {
        case 'boolean':
          value = answer.probability > 0.5
          selectedProbability = Math.max(
            answer.probability,
            1 - answer.probability
          )
          if (selectedProbability === 0.5)
            throw new DecisionsError([
              {
                code: 'tied_decision',
                path: check.errorPath ?? [id],
                probability: selectedProbability,
                message: 'Tied decision: ' + id,
              },
            ])
          break
        case 'choice':
          value = answer.choice
          selectedProbability = answer.probabilities?.[value]
          break
        case 'score': {
          value = answer.score
          // A score is a mean. For thresholds use the mass on the same side as the mean.
          const rule = check.rule
          if (rule && answer.probabilities) {
            const passes = rule.passes(value)
            selectedProbability = Object.entries(
              answer.probabilities
            ).reduce(
              (sum, [index, p]) =>
                sum + (rule.passes(Number(index)) === passes ? p : 0),
              0
            )
          }
          break
        }
        default:
          throw new DecisionsError([
            {
              code: 'invalid_response',
              message: 'Unexpected answer: ' + id,
              path: check.errorPath ?? [id],
            },
          ])
      }
      if (
        minProbability !== undefined &&
        (answer.type !== 'score' || check.rule) &&
        (selectedProbability === undefined ||
          selectedProbability < minProbability)
      ) {
        const expected = percent.format(minProbability)
        throw new DecisionsError([
          {
            code: 'insufficient_probability',
            path: check.errorPath ?? [id],
            minimum: minProbability,
            probability: selectedProbability,
            ...(answer.type === 'choice' ? { choice: answer.choice } : {}),
            message:
              selectedProbability === undefined
                ? 'Expected at least ' +
                  expected +
                  ' probability, but the provider supplied no probabilities'
                : 'Expected at least ' +
                  expected +
                  ' probability, received ' +
                  percent.format(selectedProbability),
          },
        ])
      }
      if (detailed) {
        const detail = {
          value,
          ...(answer.confidence !== undefined
            ? { confidence: answer.confidence }
            : {}),
          ...(answer.type !== 'score'
            ? { probability: selectedProbability }
            : {}),
          ...(answer.type !== 'boolean'
            ? { probabilities: answer.probabilities }
            : {}),
        }
        values.push([id, detail])
      } else values.push([id, value])
      if (check.rule && !check.rule.passes(value)) {
        const rule = check.rule
        const path = check.errorPath ?? [id]
        if (rule.code === 'too_small') {
          issues.push({
            code: rule.code,
            minimum: rule.minimum,
            received: value as number,
            path,
            message:
              rule.message ??
              'Expected at least ' + rule.minimum + ', received ' + value,
          })
        } else {
          issues.push({
            code: rule.code,
            expected: rule.expected,
            received: value,
            path,
            message:
              rule.message ??
              'Expected ' + rule.expected + ', received ' + value,
          })
        }
      }
    }
  }
  if (issues.length) throw new DecisionsError(issues)
  return Object.fromEntries(values) as Output<S>
}

export const d = {
  boolean: (instructions: string) =>
    new Check<boolean>({ type: 'boolean', instructions }),
  options: <K extends string>(
    criteria: Record<K, string>,
    instructions = 'Choose the option that best matches the input.'
  ) => new Check<K>({ type: 'choice', criteria, instructions }),
  score({
    levels,
    instructions,
  }: {
    levels: readonly string[]
    instructions?: string
  }) {
    if (
      levels.length < 2 ||
      levels.some(level => !level.trim()) ||
      new Set(levels.map(level => level.trim())).size !== levels.length
    )
      throw new TypeError(
        'Provide at least two distinct level descriptions'
      )
    return new Check<number>({
      type: 'score',
      criteria: [...levels],
      instructions,
    })
  },
  schema<S extends Shape>(shape: S) {
    if (!Object.keys(shape).length)
      throw new TypeError('Expected at least one check')
    const output = outputSchema(shape)
    return {
      shape,
      output,
      toJSONSchema: () =>
        output['~standard'].jsonSchema.output({ target: 'draft-2020-12' }),
      evaluate: (input: Input, options: EvaluateOptions) =>
        evaluate(shape, input, options) as Promise<Output<S>>,
      safeEvaluate: (input: Input, options: EvaluateOptions) =>
        attempt(
          () => evaluate(shape, input, options) as Promise<Output<S>>
        ),
      evaluateDetailed: (input: Input, options: EvaluateOptions) =>
        evaluate(shape, input, options, true) as Promise<
          Details<Output<S>>
        >,
    }
  },
  evaluate<T>(
    schema: {
      evaluate(input: Input, options: EvaluateOptions): Promise<T>
    },
    input: Input,
    options: EvaluateOptions
  ) {
    return schema.evaluate(input, options)
  },
}
