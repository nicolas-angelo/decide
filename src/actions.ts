import {
  attempt,
  isDecisionsError,
  isProviderIssue,
  type DecisionsError,
  type SafeResult,
} from '@/errors'
import { Batch, scheduler } from '@/batch'
import {
  Check,
  overrides,
  settings,
  type Shape,
  type Output,
  type Detail,
  type Details,
  d,
  type EvaluateOptions,
  type Input,
} from '@/validation'

export type Adapter<T> = (settings: EvaluateOptions) => T
type Options = Partial<EvaluateOptions>
type Mode = 'simple' | 'detailed'
type Request<M extends Mode> = Options & { output?: M }
type Response<M, T, D> = M extends 'detailed' ? D : T
type Choices<K extends string> = Record<K, string> | Check<K>
function resolveCategories<K extends string>(
  categories: readonly K[] | Choices<K>
) {
  const names =
    categories instanceof Check && categories.question.type === 'choice'
      ? Object.keys(categories.question.criteria)
      : Array.isArray(categories)
        ? categories
        : Object.keys(categories)
  if (!names.length || new Set(names).size !== names.length)
    throw new TypeError('Expected distinct category names')
  const choices = (
    Array.isArray(categories)
      ? Object.fromEntries(names.map(key => [key, key]))
      : categories
  ) as Choices<K>
  return { names, choices }
}

type Scale = Check<number> | Parameters<typeof d.score>[0]
type CollectionOptions = Options & { batchSize?: number }
type TriageOptions<
  K extends string,
  M extends Mode,
> = CollectionOptions & {
  by: Check<K>
  priority: Check<number>
  include?: Check<boolean>
  output?: M
}
type TriageRow<T, K extends string> = {
  item: T
  category: K
  priority: number
  probability: number | undefined
  confidence: number | undefined
}
type TriageResult<T, K extends string, M extends Mode> = {
  [C in K]: Response<M, T, TriageRow<T, C>>[]
}
type Assessment<T> = {
  evaluateDetailed: (
    input: Input,
    options: EvaluateOptions
  ) => Promise<Details<T>>
  evaluate: (input: Input, options: EvaluateOptions) => Promise<NoInfer<T>>
}
export type BranchContext<K extends string = string> = {
  choice: K
  probability: number | undefined
  confidence: number | undefined
  probabilities?: Readonly<Record<K, number>>
}
export type BranchHandler<T, R = unknown, K extends string = string> = (
  input: T,
  context: BranchContext<K>
) => R
type Described<T, R = unknown, K extends string = string> = {
  description: string
  run: BranchHandler<T, R, K>
}
type Branch<T, K extends string = string> =
  string | BranchHandler<T, unknown, K> | Described<T, unknown, K>
function handlerFactory<K extends string>() {
  function handler<T, R>(
    fn: BranchHandler<T, R, K>
  ): BranchHandler<T, R, K>
  function handler<T, R>(fn: Described<T, R, K>): Described<T, R, K>
  function handler<T>(fn: Branch<T, K>) {
    return fn
  }
  return handler
}
export const defineBranchHandler = handlerFactory<string>()
export type ErrorHandler<T, E = unknown> = (
  error: DecisionsError,
  input: T
) => E
export function defineErrorHandler<T, E>(handler: ErrorHandler<T, E>) {
  return handler
}
type BranchOptions<T, M extends Mode, E> = Request<M> & {
  onError?: ErrorHandler<T, E>
}
type Result<B> = B extends string
  ? undefined
  : B extends (...args: never[]) => infer R
    ? Awaited<R>
    : B extends { run: infer F }
      ? Result<F>
      : never

type BoundSchema<S extends Shape> = Omit<
  ReturnType<typeof d.schema<S>>,
  'evaluate' | 'evaluateDetailed' | 'safeEvaluate'
> & {
  configure(next: Options): BoundSchema<S>
  evaluate<M extends Mode = 'simple'>(
    input: unknown,
    opts?: Request<M>
  ): Promise<Response<M, Output<S>, Details<Output<S>>>>
  safeEvaluate<M extends Mode = 'simple'>(
    input: unknown,
    opts?: Request<M>
  ): Promise<SafeResult<Response<M, Output<S>, Details<Output<S>>>>>
  evaluateDetailed(
    input: unknown,
    opts?: Options
  ): Promise<Details<Output<S>>>
  evaluateAll<M extends Mode = 'simple'>(
    items: readonly unknown[],
    opts?: CollectionOptions & { output?: M }
  ): Promise<Response<M, Output<S>, Details<Output<S>>>[]>
}

function state(input: unknown): Input {
  if (input === undefined)
    throw new TypeError('Decision input is required')
  if (typeof input === 'object' && input !== null && !Array.isArray(input))
    return input as Input
  return { value: input as Input[string] }
}

export function actions(defaults: EvaluateOptions) {
  async function evaluate<T, M extends Mode = 'simple'>(
    schema: Assessment<T>,
    input: unknown,
    options?: Request<M>
  ): Promise<Response<M, T, Details<T>>> {
    const settings = {
      ...defaults,
      ...options,
      [overrides]: options?.[overrides] ?? options ?? {},
    }
    const result =
      options?.output === 'detailed'
        ? await schema.evaluateDetailed(state(input), settings)
        : await schema.evaluate(state(input), settings)
    return result as Response<M, T, Details<T>>
  }

  async function single<
    T extends boolean | string | number,
    M extends Mode,
  >(
    input: unknown,
    check: Check<T>,
    options?: Request<M>
  ): Promise<Response<M, T, Detail<T>>> {
    const result = await evaluate(
      d.schema({ answer: check }),
      input,
      options
    )
    return result.answer as Response<M, T, Detail<T>>
  }

  function is<M extends Mode = 'simple'>(
    input: unknown,
    question: Check<boolean>,
    options?: Request<M>
  ): Promise<Response<M, boolean, Detail<boolean>>>
  function is<M extends Mode = 'simple'>(
    question: string | Check<boolean>,
    input: unknown,
    options?: Request<M>
  ): Promise<Response<M, boolean, Detail<boolean>>>
  function is<M extends Mode = 'simple'>(
    question: unknown,
    input: unknown,
    options?: Request<M>
  ) {
    if (input instanceof Check)
      return single(question, input as Check<boolean>, options)
    if (typeof question !== 'string' && !(question instanceof Check))
      throw new TypeError('Expected a boolean definition or question')
    return single(
      input,
      typeof question === 'string'
        ? d.boolean(question)
        : (question as Check<boolean>),
      options
    )
  }

  async function choose<K extends string, M extends Mode = 'simple'>(
    input: unknown,
    choices: Choices<K>,
    options?: Request<M>
  ) {
    if (!(choices instanceof Check) && !Object.keys(choices).length)
      throw new TypeError('Expected at least one choice')
    return single(
      input,
      choices instanceof Check ? choices : d.options(choices),
      options
    )
  }
  async function classify<
    const K extends string,
    M extends Mode = 'simple',
  >(
    input: unknown,
    categories: readonly K[] | Choices<K>,
    options?: Request<M>
  ) {
    return choose(input, resolveCategories(categories).choices, options)
  }

  function weigh<M extends Mode = 'simple'>(
    input: unknown,
    scale: Scale,
    options?: Request<M>
  ) {
    return single(
      input,
      scale instanceof Check ? scale : d.score(scale),
      options
    )
  }

  function branchMethod<S extends boolean>(safe: S) {
    return async function dispatch<
      T,
      K extends string,
      B,
      M extends Mode = 'simple',
      E = never,
    >(
      input: T,
      branches: B & Record<K, Branch<T, NoInfer<K>>>,
      options?: BranchOptions<T, M, E> & {
        choices?: Check<K>
      }
    ) {
      type R = Result<B[keyof B]>

      type Success = {
        value: R
        choice: keyof B & string
        probability: number | undefined
        confidence: number | undefined
        probabilities?: Record<keyof B & string, number>
      }
      type Recovery = [E] extends [never]
        ? never
        : {
            value: Awaited<E>
            choice: undefined
            probability: undefined
            confidence: undefined
            probabilities: undefined
          }
      type Out = Response<M, R | Awaited<E>, Success | Recovery>
      type ResultType = S extends true ? SafeResult<Out> : Out
      function success(data: Out): ResultType {
        return (safe ? { success: true, data } : data) as ResultType
      }
      const { choices: definition, onError, ...opts } = options ?? {}
      const entries = Object.entries<Branch<T, K>>(branches)
      const criteria = Object.fromEntries(
        entries.map(([key, branch]) => {
          if (typeof branch === 'string') {
            if (!branch.trim())
              throw new TypeError('Expected a description for ' + key)
            return [key, branch]
          }
          if (typeof branch !== 'function')
            return [key, branch.description]
          return [
            key,
            key === 'fallback'
              ? 'None of the other options match the input.'
              : key,
          ]
        })
      )
      let choices: Choices<K> =
        definition ?? (criteria as Record<K, string>)
      if (definition?.question.type === 'choice') {
        const original = definition.question.criteria
        const overrides = entries.filter(
          ([key, branch]) =>
            typeof branch === 'string' ||
            (key === 'fallback' && !Object.hasOwn(original, key))
        )
        if (overrides.length) {
          const descriptions = Object.fromEntries(
            overrides.map(([key]) => [key, criteria[key]])
          )
          choices = Object.assign(
            new Check<K>(definition.question),
            definition,
            {
              question: {
                ...definition.question,
                criteria: { ...original, ...descriptions },
              },
            }
          )
        }
      }
      function cancelled() {
        return (
          opts.abortSignal?.aborted ||
          defaults.abortSignal?.aborted ||
          definition?.[settings]?.abortSignal?.aborted
        )
      }
      let choice: K
      let confidence: number | undefined
      let probabilities: Record<K, number> | undefined
      try {
        const selected = await choose<K, 'detailed'>(input, choices, {
          ...opts,
          output: 'detailed',
        })
        choice = selected.value
        confidence = selected.confidence
        probabilities = (selected as { probabilities?: Record<K, number> })
          .probabilities
      } catch (error) {
        if (!isDecisionsError(error)) throw error
        if (
          cancelled() ||
          !error.issues.every(isProviderIssue) ||
          !onError
        ) {
          if (safe) return { success: false, error } as ResultType
          throw error
        }
        const value = await onError(error, input)
        return success(
          (opts.output === 'detailed'
            ? {
                value,
                choice: undefined,
                probability: undefined,
                confidence: undefined,
                probabilities: undefined,
              }
            : value) as Out
        )
      }
      opts.abortSignal?.throwIfAborted()
      defaults.abortSignal?.throwIfAborted()
      definition?.[settings]?.abortSignal?.throwIfAborted()
      if (!Object.hasOwn(branches, choice))
        throw new TypeError('Missing branch: ' + choice)
      const branch: Branch<T, K> = branches[choice]
      const run =
        typeof branch === 'string'
          ? undefined
          : typeof branch === 'function'
            ? branch
            : branch.run
      const context = {
        choice,
        probability: probabilities?.[choice],
        confidence,
        probabilities,
      }
      const value = await run?.(input, { ...context })
      return success(
        (opts.output === 'detailed' ? { value, ...context } : value) as Out
      )
    }
  }
  const dispatch = branchMethod(false)

  async function collect<T, R>(
    items: readonly T[],
    { batchSize = 16, ...overrides }: CollectionOptions,
    fn: (item: T, opts: Options) => Promise<R>
  ) {
    if (!Number.isSafeInteger(batchSize) || batchSize < 1)
      throw new RangeError('Expected positive batchSize')
    const results: R[] = []
    for (let i = 0; i < items.length; i += batchSize) {
      const opts = { ...overrides, [scheduler]: new Batch() }
      results.push(
        ...(await Promise.all(
          items.slice(i, i + batchSize).map(item => fn(item, opts))
        ))
      )
    }
    return results
  }

  const api = {
    is,
    choose,
    classify,
    weigh,
    branch: dispatch,
    evaluate,
    safeEvaluate<T, M extends Mode = 'simple'>(
      schema: Assessment<T>,
      input: unknown,
      opts?: Request<M>
    ) {
      return attempt(() => evaluate(schema, input, opts))
    },
    evaluateAll<T, M extends Mode = 'simple'>(
      schema: Assessment<T>,
      items: readonly unknown[],
      options: CollectionOptions & { output?: M } = {}
    ) {
      return collect(items, options, (item, opts) =>
        evaluate(schema, item, { ...opts, output: options.output })
      )
    },
    use<T>(adapter: Adapter<T>) {
      return adapter({ ...defaults })
    },
    async filter<T>(
      items: readonly T[],
      question: string | Check<boolean>,
      options: CollectionOptions = {}
    ) {
      const keep = await collect(items, options, (item, opts) =>
        is(question, item, opts)
      )
      return items.filter((_, i) => keep[i])
    },
    async rank<T>(
      items: readonly T[],
      criterion: string | Scale,
      options: CollectionOptions = {}
    ) {
      const scale =
        typeof criterion === 'string'
          ? d.score({
              instructions: criterion,
              levels: [
                'The item does not meet the criterion',
                'The item has a weak connection to the criterion',
                'The item meets part of the criterion',
                'The item meets the criterion with minor gaps',
                'The item fully meets the criterion',
              ],
            })
          : criterion
      const scores = await collect(items, options, (item, opts) =>
        weigh(item, scale, opts)
      )
      return items
        .map((item, i) => ({ item, score: scores[i] }))
        .sort((a, b) => b.score - a.score)
        .map(({ item }) => item)
    },
    async categorize<T, const K extends string>(
      items: readonly T[],
      categories: readonly K[] | Choices<K>,
      options: CollectionOptions = {}
    ): Promise<Record<K, T[]>> {
      const { names, choices } = resolveCategories(categories)
      const result = Object.fromEntries(
        names.map(key => [key, [] as T[]])
      ) as Record<K, T[]>
      const keys = await collect(items, options, (item, opts) =>
        choose(item, choices, opts)
      )
      items.forEach((item, i) => result[keys[i]].push(item))
      return result
    },
  }

  const safe = {
    is<M extends Mode = 'simple'>(
      ...args:
        | [
            question: string | Check<boolean>,
            input: unknown,
            options?: Request<M>,
          ]
        | [input: unknown, question: Check<boolean>, options?: Request<M>]
    ) {
      const [first, second, options] = args
      return attempt(() =>
        second instanceof Check
          ? is(first, second, options)
          : is(first as string | Check<boolean>, second, options)
      )
    },
    choose<K extends string, M extends Mode = 'simple'>(
      input: unknown,
      choices: Choices<K>,
      opts?: Request<M>
    ) {
      return attempt(() => choose(input, choices, opts))
    },
    classify<const K extends string, M extends Mode = 'simple'>(
      input: unknown,
      categories: readonly K[] | Choices<K>,
      opts?: Request<M>
    ) {
      return attempt(() => classify(input, categories, opts))
    },
    weigh<M extends Mode = 'simple'>(
      input: unknown,
      scale: Scale,
      opts?: Request<M>
    ) {
      return attempt(() => weigh(input, scale, opts))
    },
    branch: branchMethod(true),
    evaluate: api.safeEvaluate,
    evaluateAll<T, M extends Mode = 'simple'>(
      schema: Assessment<T>,
      items: readonly unknown[],
      opts?: CollectionOptions & { output?: M }
    ) {
      return attempt(() => api.evaluateAll(schema, items, opts))
    },
    filter<T>(
      items: readonly T[],
      question: string | Check<boolean>,
      opts?: CollectionOptions
    ) {
      return attempt(() => api.filter(items, question, opts))
    },
    rank<T>(
      items: readonly T[],
      criterion: string | Scale,
      opts?: CollectionOptions
    ) {
      return attempt(() => api.rank(items, criterion, opts))
    },
    categorize<T, const K extends string>(
      items: readonly T[],
      categories: readonly K[] | Choices<K>,
      opts?: CollectionOptions
    ) {
      return attempt(() => api.categorize(items, categories, opts))
    },
  }

  function bind<T extends string | number | boolean>(
    check: Check<T>,
    config: Options
  ) {
    // Keep the private symbol out of the inferred public intersection.
    Object.assign(check, { [settings]: config })
    return Object.assign(check, {
      configure<C extends Check<T>>(this: C, next: Options): C {
        return Object.assign(
          Object.create(Object.getPrototypeOf(this)),
          this,
          {
            [settings]: { ...this[settings], ...next },
          }
        )
      },
      evaluate<M extends Mode = 'simple'>(
        this: Check<T>,
        input: unknown,
        opts?: Request<M>
      ) {
        return single(input, this, opts)
      },
      safeEvaluate<M extends Mode = 'simple'>(
        this: Check<T>,
        input: unknown,
        opts?: Request<M>
      ) {
        return attempt(() => single(input, this, opts))
      },
      evaluateAll<M extends Mode = 'simple'>(
        this: Check<T>,
        items: readonly unknown[],
        opts: CollectionOptions & { output?: M } = {}
      ) {
        return collect(items, opts, (item, o) =>
          single(item, this, { ...o, output: opts.output })
        )
      },
    })
  }

  function schema<S extends Shape>(
    shape: S,
    config: Options = {}
  ): BoundSchema<S> {
    const raw = d.schema(shape)
    function request<M extends Mode>(opts?: Request<M>): Request<M> {
      const call = opts && overrides in opts ? opts[overrides] : opts
      return {
        ...config,
        ...call,
        [overrides]: call ?? {},
        [scheduler]: opts?.[scheduler],
        output: opts?.output,
      }
    }
    return {
      ...raw,
      configure(next: Options) {
        return schema(shape, { ...config, ...next })
      },
      evaluate<M extends Mode = 'simple'>(
        input: unknown,
        opts?: Request<M>
      ) {
        return api.evaluate(raw, input, request(opts))
      },
      safeEvaluate<M extends Mode = 'simple'>(
        input: unknown,
        opts?: Request<M>
      ) {
        return api.safeEvaluate(raw, input, request(opts))
      },
      evaluateDetailed(input: unknown, opts?: Options) {
        return api.evaluate(
          raw,
          input,
          request({ ...opts, output: 'detailed' })
        )
      },
      evaluateAll<M extends Mode = 'simple'>(
        items: readonly unknown[],
        opts: CollectionOptions & { output?: M } = {}
      ) {
        return api.evaluateAll(raw, items, {
          ...request(opts),
          batchSize: opts.batchSize,
        })
      },
    }
  }

  async function triage<T, K extends string, M extends Mode = 'simple'>(
    items: readonly T[],
    { by, priority, include, output, ...options }: TriageOptions<K, M>
  ): Promise<TriageResult<T, K, M>> {
    const { names } = resolveCategories(by)
    const checks = schema({
      category: by,
      priority,
      ...(include && { include }),
    })
    const results = await checks.evaluateAll(items, {
      ...options,
      output: 'detailed',
    })
    const groups = Object.fromEntries(
      names.map(key => [key, []])
    ) as Record<K, TriageRow<T, K>[]>
    results.forEach((result, i) => {
      if (result.include?.value === false) return
      const { value: category, confidence } = result.category
      const probability =
        'probability' in result.category
          ? result.category.probability
          : undefined
      groups[category].push({
        item: items[i],
        category,
        priority: result.priority.value,
        probability,
        confidence,
      })
    })
    return Object.fromEntries(
      names.map(key => {
        const rows = groups[key as K].sort(
          (a, b) => b.priority - a.priority
        )
        return [
          key,
          output === 'detailed' ? rows : rows.map(row => row.item),
        ]
      })
    ) as TriageResult<T, K, M>
  }

  return {
    ...api,
    beta: {
      triage,
      safe: {
        triage<T, K extends string, M extends Mode = 'simple'>(
          items: readonly T[],
          options: TriageOptions<K, M>
        ) {
          return attempt(() => triage(items, options))
        },
      },
    },
    safe,
    schema,
    boolean(question: string, config: Options = {}) {
      return Object.assign(bind(d.boolean(question), config), {
        filter<T>(
          this: Check<boolean>,
          items: readonly T[],
          opts?: CollectionOptions
        ) {
          return api.filter(items, this, opts)
        },
      })
    },
    score(scale: Parameters<typeof d.score>[0], config: Options = {}) {
      return Object.assign(bind(d.score(scale), config), {
        rank<T>(
          this: Check<number>,
          items: readonly T[],
          opts?: CollectionOptions
        ) {
          return api.rank(items, this, opts)
        },
      })
    },
    options<K extends string>(
      choices: Record<K, string>,
      config: Options | string = {}
    ) {
      const check = d.options(
        choices,
        typeof config === 'string' ? config : undefined
      )
      return Object.assign(
        bind(check, typeof config === 'string' ? {} : config),
        {
          handler: handlerFactory<K>(),
          categorize<T>(
            this: Check<K>,
            items: readonly T[],
            opts?: CollectionOptions
          ) {
            return api.categorize(items, this, opts)
          },
          branch<
            T,
            B extends Record<K, Branch<T, K>> & {
              fallback?: Branch<T, K | 'fallback'>
            },
            M extends Mode = 'simple',
            E = never,
          >(
            this: Check<K>,
            input: T,
            handlers: B,
            opts?: BranchOptions<T, M, E>
          ) {
            return dispatch<T, K, B, M, E>(input, handlers, {
              ...opts,
              choices: this,
            })
          },
        }
      )
    },
  }
}
