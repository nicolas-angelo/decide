import { parse } from '@babel/parser'

export function bindings(source: string): Map<string, unknown> {
  if (source.length > 16000) throw new Error('Use a smaller JSON input.')
  let value: unknown
  try {
    value = JSON.parse(source)
  } catch (error) {
    throw new SyntaxError(
      'Invalid JSON in Input. ' + (error as Error).message,
      { cause: error }
    )
  }
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error(
      'Input must be a JSON object, e.g. {"input": "Hello"} or {"messages": ["Hello"]}.'
    )
  const entries = Object.entries(value)
  if (entries.length > 32)
    throw new Error('Use at most 32 input variables.')
  for (const [name] of entries) {
    if (name === 'decision')
      throw new Error('"decision" is reserved. Rename the input variable.')
    try {
      if (!/^[a-zA-Z_$][\w$]*$/.test(name)) throw new Error()
      parse('const ' + name + ' = 0', { sourceType: 'module' })
    } catch {
      throw new Error(
        'Invalid input variable "' +
          name +
          '". Use a valid identifier like messages.'
      )
    }
  }
  return new Map(entries)
}

function typeName(value: unknown, depth = 0): string {
  if (value === null) return 'null'
  if (typeof value !== 'object') return typeof value
  if (depth >= 4) return 'unknown'
  if (Array.isArray(value)) {
    const types = [...new Set(value.map(v => typeName(v, depth + 1)))]
    return types.length > 1
      ? '(' + types.join(' | ') + ')[]'
      : (types[0] ?? 'unknown') + '[]'
  }
  return (
    '{ ' +
    Object.entries(value)
      .map(
        ([key, v]) => JSON.stringify(key) + ': ' + typeName(v, depth + 1)
      )
      .join('; ') +
    ' }'
  )
}

export function inputTypes(source: string) {
  const types = new Map<string, string>()
  try {
    for (const [name, value] of bindings(source))
      types.set(name, typeName(value))
  } catch {
    // Incomplete JSON is expected while editing. Run reports the error.
  }
  return types
}
