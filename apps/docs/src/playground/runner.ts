import { bindings } from './bindings'
import { parse, type parseExpression } from '@babel/parser'
import {
  createDecisions,
  type DecisionProvider,
} from '../../../../dist/index.js'
import { mockDecision } from '../../../../dist/testing.js'

const ticket = JSON.stringify(
  { input: 'I was charged twice. Can I get a refund?' },
  null,
  2
)
const topics = `{
  billing: 'Invoices, charges and refunds',
  support: 'Sign-in problems or errors',
  other: 'Anything else',
}`
const inbox = JSON.stringify(
  {
    messages: [
      'Can I get a refund?',
      'I get an error at sign-in.',
      'Do you offer a student discount?',
      'Please send the invoice.',
    ],
  },
  null,
  2
)

export const examples = [
  {
    name: 'Classify ticket',
    code: `const topic = decision.options(${topics})

await topic.evaluate(input)`,
    input: ticket,
  },
  {
    name: 'Detect refund',
    code: `await decision.is(
  'The customer wants a refund',
  input,
)`,
    input: ticket,
  },
  {
    name: 'Score urgency',
    code: `const urgency = decision.score({
  instructions: 'How disruptive is the issue?',
  levels: [
    'Minor inconvenience',
    'Workaround available',
    'Unable to work',
  ],
})

await urgency.evaluate(input)`,
    input: JSON.stringify(
      { input: 'Our team is unable to work.' },
      null,
      2
    ),
  },
  {
    name: 'Assess ticket',
    code: `const assessment = decision.schema({
  refund: decision.boolean('Wants a refund'),
  topic: decision.options({
    billing: 'Charges and refunds',
    support: 'Sign-in errors',
    other: 'Anything else',
  }),
})

await assessment.evaluate(input)`,
    input: ticket,
  },
  {
    name: 'Group messages',
    code: `const topics = ${topics}

await decision.categorize(messages, topics)`,
    input: inbox,
  },
  {
    name: 'Filter requests',
    code: `await decision.filter(messages, 'Requests a refund')`,
    input: inbox,
  },
  {
    name: 'Triage',
    experimental: true,
    code: `const area = decision.options({
  editor: 'Editor and formatting bugs',
  export: 'Export and download bugs',
})
const impact = decision.score({
  instructions: 'How disruptive is the bug?',
  levels: ['Cosmetic', 'Workaround available', 'Work stopped'],
})

await decision.beta.triage(issues, {
  by: area,
  priority: impact,
  include: decision.boolean('Reports a bug'),
})`,
    input: JSON.stringify(
      {
        issues: [
          'Cosmetic bug in the editor toolbar.',
          'Export bug. A workaround is available.',
          'Editor crash bug. Work stopped.',
          'Can I suggest a feature?',
        ],
      },
      null,
      2
    ),
  },
]

// Illustrative probabilities for a local keyword match, never a network model.
function words(text: string) {
  return (
    text
      .toLowerCase()
      .match(/[a-z]{3,}/g)
      ?.map(word =>
        word.replace(/(?:ed|s)$/, '').replace(/^charg$/, 'charge')
      )
      .filter(
        word =>
          !['the', 'and', 'for', 'want', 'customer', 'request'].includes(
            word
          )
      ) ?? []
  )
}

function createPreview() {
  let count = 0
  let probabilities: Record<string, number> = {}
  const model = mockDecision(({ question, state }) => {
    count++
    const terms = new Set(words(JSON.stringify(state[0].value)))
    function matches(description: string) {
      return words(description).filter(term => terms.has(term)).length
    }
    if (question.type === 'boolean') {
      const probability = matches(question.instructions) ? 0.92 : 0.08
      probabilities = { true: probability, false: 1 - probability }
      return { type: 'boolean', probability }
    }
    const entries = Object.entries(question.criteria)
    const hits = entries.map(([key, label]) => matches(key + ' ' + label))
    const best = Math.max(...hits)
    const index = best
      ? hits.indexOf(best)
      : Math.max(
          0,
          entries.findIndex(([key]) => /^(other|fallback)$/i.test(key))
        )
    probabilities = Object.fromEntries(
      entries.map(([key], i) => [
        key,
        entries.length === 1
          ? 1
          : i === index
            ? 0.9
            : 0.1 / (entries.length - 1),
      ])
    )
    if (question.type === 'choice') {
      return { type: 'choice', choice: entries[index]![0], probabilities }
    }
    const score = Object.values(probabilities).reduce(
      (sum, p, i) => sum + i * p,
      0
    )
    return { type: 'score', score, probabilities }
  })
  return {
    decision: createDecisions<DecisionProvider>({ model }),
    stats: () => ({
      requests: model.calls.length,
      probabilities: count === 1 ? probabilities : {},
    }),
  }
}

type Expression = Extract<
  ReturnType<typeof parseExpression>,
  { type: 'AwaitExpression' }
>['argument']
type Preview = ReturnType<typeof createPreview>['decision']
type Definition = ReturnType<
  Preview['boolean' | 'options' | 'score' | 'schema']
>

function checkSize(value: unknown) {
  if (JSON.stringify(value).length > 16000)
    throw new Error('Use a smaller input or definition.')
  return value
}

function labels(value: unknown) {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    !Object.keys(value).length ||
    Object.keys(value).length > 32 ||
    !Object.values(value).every(item => typeof item === 'string')
  ) {
    throw new Error(
      'Provide 1–32 category names with string descriptions.'
    )
  }
  return value as Record<string, string>
}

export async function runDecision(
  code: string,
  input: string,
  preview: ReturnType<typeof createPreview> = createPreview()
) {
  if (code.length > 8000 || input.length > 16000)
    throw new Error('Use a smaller example.')
  const start = performance.now()
  const { decision, stats } = preview
  const data = bindings(input)
  const definitions = new Map<string, Definition>()
  const { program } = parse(code, {
    sourceType: 'module',
    plugins: ['typescript'],
  })
  if (program.body.length > 16)
    throw new Error('Use at most 16 statements.')

  // Interpret only data literals and explicitly listed Decide operations.
  // No eval, property lookup on user data, callbacks or provider overrides.
  function literal(node: Expression, depth = 0): unknown {
    if (depth > 12) throw new Error('Too many nested values.')
    switch (node.type) {
      case 'StringLiteral':
      case 'NumericLiteral':
      case 'BooleanLiteral':
        return node.value
      case 'NullLiteral':
        return null
      case 'Identifier':
        if (data.has(node.name)) return data.get(node.name)
        throw new Error(
          'Unknown variable "' +
            node.name +
            '". Define it in Input or declare it with const.'
        )
      case 'ArrayExpression':
        if (node.elements.length > 32)
          throw new Error('Limit lists to 32 items.')
        return checkSize(
          node.elements.map(item => {
            if (!item || item.type === 'SpreadElement')
              throw new Error('Use plain array items.')
            return literal(item, depth + 1)
          })
        )
      case 'ObjectExpression':
        if (node.properties.length > 32)
          throw new Error('Limit objects to 32 fields.')
        return checkSize(
          Object.fromEntries(
            node.properties.map(prop => {
              if (prop.type !== 'ObjectProperty' || prop.computed)
                throw new Error('Use plain fields.')
              const key =
                prop.key.type === 'Identifier'
                  ? prop.key.name
                  : prop.key.type === 'StringLiteral'
                    ? prop.key.value
                    : ''
              if (!key || Object.hasOwn(Object.prototype, key))
                throw new Error('Unsupported field: ' + key)
              return [key, literal(prop.value as Expression, depth + 1)]
            })
          )
        )
      default:
        throw new Error(
          'Use JSON values or previously declared constants.'
        )
    }
  }

  function call(node: Expression) {
    if (
      node.type !== 'CallExpression' ||
      node.callee.type !== 'MemberExpression' ||
      node.callee.computed ||
      node.callee.property.type !== 'Identifier' ||
      node.arguments.some(arg => arg.type === 'SpreadElement')
    ) {
      throw new Error(
        'Call a Decide method directly, e.g. await topic.evaluate(input).'
      )
    }
    const target = node.callee.object
    const beta =
      target.type === 'MemberExpression' &&
      !target.computed &&
      target.object.type === 'Identifier' &&
      target.object.name === 'decision' &&
      target.property.type === 'Identifier' &&
      target.property.name === 'beta'
    if (target.type !== 'Identifier' && !beta)
      throw new Error('Unsupported decision target.')
    return {
      name: target.type === 'Identifier' ? target.name : 'decision.beta',
      method: node.callee.property.name,
      args: node.arguments as Expression[],
    }
  }

  function checks(arg: Extract<Expression, { type: 'ObjectExpression' }>) {
    if (arg.properties.length > 16)
      throw new Error('Limit schemas to 16 checks.')
    const fields = arg.properties.map(prop => {
      if (
        prop.type !== 'ObjectProperty' ||
        prop.computed ||
        prop.key.type !== 'Identifier' ||
        Object.hasOwn(Object.prototype, prop.key.name)
      )
        throw new Error('Use named checks.')
      const value = prop.value as Expression
      const field =
        value.type === 'Identifier'
          ? definitions.get(value.name)
          : define(value, true)
      if (!field || 'shape' in field)
        throw new Error('Use a boolean, options or score check.')
      return [prop.key.name, field] as const
    })
    return Object.fromEntries(fields)
  }

  function define(node: Expression, nested = false): Definition {
    const { name, method, args } = call(node)
    if (name !== 'decision' || args.length !== 1)
      throw new Error('Use a single definition argument.')
    const arg = args[0]!
    if (
      !nested &&
      method === 'schema' &&
      arg.type === 'ObjectExpression'
    ) {
      return decision.schema(checks(arg))
    }
    const value = literal(arg)
    if (method === 'boolean' && typeof value === 'string')
      return decision.boolean(value)
    if (method === 'options') return decision.options(labels(value))
    if (
      method === 'score' &&
      value &&
      typeof value === 'object' &&
      'levels' in value &&
      Array.isArray(value.levels) &&
      value.levels.length <= 32 &&
      value.levels.every(x => typeof x === 'string')
    ) {
      return decision.score({
        levels: value.levels,
        instructions:
          'instructions' in value && typeof value.instructions === 'string'
            ? value.instructions
            : '',
      })
    }
    throw new Error(
      'Define a boolean, options, score or schema. Use await for execution.'
    )
  }

  async function execute(node: Expression) {
    const { name, method, args } = call(node)
    if (name === 'decision.beta' && method === 'triage') {
      const [source, policy] = args
      if (
        args.length !== 2 ||
        !source ||
        policy?.type !== 'ObjectExpression'
      )
        throw new Error('Use triage(items, { by, priority, include }).')
      const items = literal(source)
      if (!Array.isArray(items) || items.length > 32)
        throw new Error('triage() expects up to 32 items.')
      const { by, priority, include, ...extra } = checks(policy)
      if (
        !by ||
        !('categorize' in by) ||
        !priority ||
        !('rank' in priority) ||
        (include && !('filter' in include)) ||
        Object.keys(extra).length
      )
        throw new Error(
          'Use options for by, score for priority and an optional boolean for include.'
        )
      return decision.beta.triage(items, { by, priority, include })
    }
    const values = args.map(arg => literal(arg))
    const [first, second] = values
    const definition:
      | {
          evaluate(input: unknown): Promise<unknown>
          evaluateAll(inputs: unknown[]): Promise<unknown>
        }
      | undefined = definitions.get(name)
    if (!definition && name !== 'decision')
      throw new Error('Unknown decision definition "' + name + '".')
    if (
      ['evaluateAll', 'filter', 'categorize'].includes(method) &&
      (!Array.isArray(first) || first.length > 32)
    )
      throw new Error(
        method +
          '() expects an array of up to 32 items as its first argument.'
      )
    if (definition && values.length === 1) {
      if (method === 'evaluate') return definition.evaluate(first)
      if (
        method === 'evaluateAll' &&
        Array.isArray(first) &&
        first.length <= 32
      )
        return definition.evaluateAll(first)
    }
    if (name === 'decision' && values.length === 2) {
      if (method === 'is' && typeof first === 'string')
        return decision.is(first, second)
      if (method === 'choose')
        return decision.choose(first, labels(second))
      if (method === 'classify') {
        if (
          Array.isArray(second) &&
          second.length <= 32 &&
          second.every(x => typeof x === 'string')
        ) {
          return decision.classify(first, second)
        }
        return decision.classify(first, labels(second))
      }
      if (Array.isArray(first) && first.length <= 32) {
        if (method === 'filter' && typeof second === 'string')
          return decision.filter(first, second)
        if (method === 'categorize')
          return decision.categorize(first, labels(second))
      }
    }
    throw new Error(
      'Unsupported playground call. Choose an example to see the supported syntax.'
    )
  }

  let result: unknown
  for (const statement of program.body) {
    if (
      statement.type === 'VariableDeclaration' &&
      statement.kind === 'const' &&
      statement.declarations.length === 1
    ) {
      const { id, init } = statement.declarations[0]!
      if (
        id.type !== 'Identifier' ||
        !init ||
        id.name === 'decision' ||
        data.has(id.name)
      ) {
        throw new Error(
          'Use a named constant that does not conflict with decision or an input variable.'
        )
      }
      if (init.type === 'CallExpression')
        definitions.set(id.name, define(init))
      else {
        result =
          init.type === 'AwaitExpression'
            ? await execute(init.argument)
            : literal(init)
        data.set(id.name, result)
      }
    } else if (statement.type === 'ExpressionStatement') {
      const node = statement.expression
      result =
        node.type === 'Identifier'
          ? literal(node)
          : await execute(
              node.type === 'AwaitExpression' ? node.argument : node
            )
    } else
      throw new Error('Use const declarations and an awaited decision.')
  }
  if (result === undefined || !stats().requests)
    throw new Error('Finish with an awaited decision.')
  return {
    result,
    ...stats(),
    duration: Math.round(performance.now() - start),
  }
}
