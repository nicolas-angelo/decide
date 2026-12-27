import { inputTypes } from './bindings'
import {
  autocompletion,
  type CompletionContext,
  type Completion,
} from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'

const definitions = {
  boolean: '(condition)',
  options: '(categories)',
  score: '({ levels, instructions })',
  schema: '(checks)',
}
const methods = {
  ...definitions,
  beta: 'Experimental',
  is: '(condition, input)',
  classify: '(input, categories)',
  choose: '(input, options)',
  filter: '(items, condition)',
  categorize: '(items, categories)',
}
const evaluations = { evaluate: '(input)', evaluateAll: '(items)' }

export function suggest(
  context: CompletionContext,
  inputs: ReadonlyMap<string, string>
) {
  const { state, pos } = context
  const tree = syntaxTree(state)
  const token = tree.resolveInner(pos, -1)
  if (/String|Comment|Template|VariableDefinition/.test(token.name))
    return null
  const word = context.matchBefore(/[\w$]*/)!
  const member = context.matchBefore(
    /(decision\s*\.\s*beta|[\w$]+)\s*\.\s*[\w$]*$/
  )
  if (!member && !word.text && !context.explicit) return null
  const variables = new Map<string, boolean>()
  for (
    let node = tree.topNode.firstChild;
    node && node.to <= pos;
    node = node.nextSibling
  ) {
    if (node.name !== 'VariableDeclaration' || !node.getChild('const'))
      continue
    const name = node.getChild('VariableDefinition')
    if (!name || name.to >= word.from) continue
    const callee = node
      .getChild('CallExpression')
      ?.getChild('MemberExpression')
    const match =
      callee &&
      /^decision\s*\.\s*(\w+)$/.exec(
        state.sliceDoc(callee.from, callee.to)
      )
    variables.set(
      state.sliceDoc(name.from, name.to),
      Boolean(match && Object.hasOwn(definitions, match[1]!))
    )
  }
  let options: Completion[]
  if (member) {
    const receiver = member.text.split('.')[0]!.trim()
    const entries = /^decision\s*\.\s*beta\s*\./.test(member.text)
      ? { triage: '(items, { by, priority, include? })' }
      : receiver === 'decision'
        ? methods
        : variables.get(receiver)
          ? evaluations
          : null
    if (!entries) return null
    options = Object.entries(entries).map(([label, detail]) => ({
      label,
      detail,
      type: 'method',
    }))
  } else {
    if (
      /\.\s*$/.test(state.sliceDoc(Math.max(0, word.from - 20), word.from))
    )
      return null
    options = Array.from(
      new Set(['decision', ...inputs.keys(), ...variables.keys()])
    ).map(label => ({
      label,
      type: 'variable',
      detail: inputs.get(label),
    }))
  }
  return { from: word.from, options, validFor: /^[\w$]*$/ }
}

export const decideAutocomplete = (source: string) => {
  const inputs = inputTypes(source)
  return autocompletion({
    override: [context => suggest(context, inputs)],
    icons: false,
  })
}
