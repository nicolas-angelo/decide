import { isDecisionsError, isValidationIssue } from '@/errors'
import { actions } from '@/actions'
import { configured } from '@/runtime'
import type {
  Standard,
  JSONStandard,
  SchemaIssue,
  InferInput,
  InferOutput,
  JsonOptions,
} from '@/schema-spec'
import { defaultModel } from '@/gateway'
import type { DecisionModel } from '@/validation'
import {
  d,
  overrides,
  type EvaluateOptions,
  type Input,
  type Output,
  type Shape,
} from '@/validation'

export type Schema<I, O> = Standard<I, O> & JSONStandard<I, O>
type Mode = 'validate' | 'transform' | 'enrich'
type Result<M extends Mode, I, O> = M extends 'validate'
  ? I
  : M extends 'enrich'
    ? { input: I; checks: O }
    : O
type Decisions<S extends Shape> = {
  shape: S
  evaluate(input: Input, options: EvaluateOptions): Promise<Output<S>>
}

const metadata = { version: 1, vendor: 'decide-ai' } as const

function record(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && !Array.isArray(value)
  )
}

function objectJSON(properties: Record<string, unknown>) {
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }
}

/** Structural validation only. Exporting or validating an existing decision never invokes a provider. */
export function outputSchema<S extends Shape>(
  shape: S
): Schema<Output<S>, Output<S>> {
  const properties = Object.entries(shape).map(([key, { question }]) => {
    switch (question.type) {
      case 'boolean':
        return [key, { type: 'boolean' }] as const
      case 'choice':
        return [
          key,
          { type: 'string', enum: Object.keys(question.criteria) },
        ] as const
      case 'score':
        return [
          key,
          {
            type: 'number',
            minimum: 0,
            maximum: question.criteria.length - 1,
          },
        ] as const
      default:
        throw new TypeError('Unsupported decision type')
    }
  })
  const json = () =>
    objectJSON(structuredClone(Object.fromEntries(properties)))
  return {
    '~standard': {
      ...metadata,
      jsonSchema: { input: json, output: json },
      validate(value) {
        if (!record(value))
          return { issues: [{ message: 'Expected a decision object' }] }
        const issues: SchemaIssue[] = []
        for (const [key, field] of properties) {
          const v = value[key]
          const valid =
            field.type === 'boolean'
              ? typeof v === 'boolean'
              : field.type === 'string'
                ? typeof v === 'string' && field.enum.includes(v)
                : typeof v === 'number' &&
                  v >= field.minimum &&
                  v <= field.maximum
          if (!Object.hasOwn(value, key) || !valid)
            issues.push({ path: [key], message: 'Invalid decision value' })
        }
        for (const key of Object.keys(value))
          if (!Object.hasOwn(shape, key))
            issues.push({
              path: [key],
              message: 'Unexpected decision field',
            })
        return issues.length ? { issues } : { value: value as Output<S> }
      },
    },
  }
}

type Settings<I extends Standard, M extends Mode> = { input?: I; mode?: M }

export function standard<
  S extends Shape,
  I extends Standard = Standard<Input>,
  M extends Mode = 'transform',
>(
  schema: Decisions<S>,
  options: EvaluateOptions & Settings<I, M>
): Schema<InferInput<I>, Result<M, InferOutput<I>, Output<S>>> {
  const { input, mode, ...settings } = {
    ...options,
    ...configured(options),
  }
  const decisions = outputSchema(schema.shape)['~standard'].jsonSchema
  function convert(side: 'input' | 'output', opts: JsonOptions) {
    if (!input) return { type: 'object' }
    const json = (
      input['~standard'] as Standard['~standard'] &
        Partial<JSONStandard['~standard']>
    ).jsonSchema
    if (!json)
      throw new TypeError(
        'Input schema lacks Standard JSON Schema support'
      )
    return json[side](opts)
  }
  return {
    '~standard': {
      ...metadata,
      jsonSchema: {
        input: opts => convert('input', opts),
        output: opts =>
          mode === 'validate'
            ? convert('output', opts)
            : mode === 'enrich'
              ? objectJSON({
                  input: convert('output', opts),
                  checks: decisions.output(opts),
                })
              : decisions.output(opts),
      },
      async validate(raw, opts) {
        const parsed = input
          ? await input['~standard'].validate(raw, opts)
          : { value: raw }
        if (parsed.issues) return parsed
        const data = parsed.value
        if (!record(data))
          return { issues: [{ message: 'Expected an input object' }] }
        try {
          const checks = await schema.evaluate(data as Input, settings)
          const result =
            mode === 'validate'
              ? data
              : mode === 'enrich'
                ? { input: data, checks }
                : checks
          return {
            value: result as Result<M, InferOutput<I>, Output<S>>,
          }
        } catch (error) {
          if (
            isDecisionsError(error) &&
            error.issues.every(isValidationIssue)
          )
            return {
              issues: error.issues.map(({ path, message }) => ({
                path,
                message,
              })),
            }
          throw error
        }
      },
    },
  }
}

type Bind = <
  S extends Shape,
  I extends Standard = Standard<Input>,
  M extends Mode = 'transform',
>(
  schema: Decisions<S>,
  settings?: Settings<I, M> & Partial<EvaluateOptions>
) => Schema<InferInput<I>, Result<M, InferOutput<I>, Output<S>>>
function createBinder(options: EvaluateOptions) {
  const bind: Bind = (schema, settings) =>
    standard(schema, {
      ...options,
      ...settings,
      [overrides]: settings ?? {},
    })

  function input<I extends Standard>(schema: I) {
    function checks<S extends Shape>(shape: S) {
      const decisions = d.schema(shape)
      // Emit the plain values in consumer declarations, without bound check methods.
      type Values = { [K in keyof S]: S[K]['output'] }
      const output: Schema<Values, Values> = decisions.output
      function finish<M extends Mode>(mode: M) {
        return (
          overrides?: Partial<EvaluateOptions>
        ): Schema<InferInput<I>, Result<M, InferOutput<I>, Values>> =>
          bind<S, I, M>(decisions, { ...overrides, input: schema, mode })
      }
      return {
        output,
        validate: finish('validate'),
        transform: finish('transform'),
        enrich: finish('enrich'),
      }
    }
    return {
      checks,
      validate: <S extends Shape>(
        shape: S,
        overrides?: Partial<EvaluateOptions>
      ) => checks(shape).validate(overrides),
      transform: <S extends Shape>(
        shape: S,
        overrides?: Partial<EvaluateOptions>
      ) => checks(shape).transform(overrides),
      enrich: <S extends Shape>(
        shape: S,
        overrides?: Partial<EvaluateOptions>
      ) => checks(shape).enrich(overrides),
    }
  }
  return Object.assign(bind, { input })
}

export type DecisionInstance<M extends DecisionModel = DecisionModel> =
  ReturnType<typeof actions> &
    ReturnType<typeof createBinder> & { readonly model: M }

export function createDecisions<const M extends DecisionModel>(
  options: Omit<EvaluateOptions, 'model'> & { model: M }
): DecisionInstance<M>
export function createDecisions(
  options?: Omit<EvaluateOptions, 'model'> & { model?: undefined }
): DecisionInstance<typeof defaultModel>
export function createDecisions(options: Partial<EvaluateOptions> = {}) {
  const model = options.model ?? defaultModel
  const config = configured({ ...options, model })
  return Object.assign(createBinder(config), actions(config), { model })
}
