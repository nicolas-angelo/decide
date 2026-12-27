// Synthetic fixtures describe complete, single-file changes. These hints
// are deliberately narrow and cannot establish arbitrary Git API changes.
export function evidence(input: { commit: string; diff: string }) {
  const lines = input.diff.split('\n')
  const file = lines[2].slice(6)
  const distributed = /^(dist\/|skills\/|README\.md$|package\.json$)/.test(
    file
  )
  const side = (prefix: string) =>
    lines
      .slice(4)
      .filter(l => l.startsWith(prefix))
      .map(l => l.slice(1))
      .filter(l => !l.trim().startsWith('//'))
  const before = side('-'),
    after = side('+')
  const names = (source: string[]) =>
    source.flatMap(line => {
      const match =
        /^export (?:declare )?(?:function|const|interface|class|type|enum) (\w+)/.exec(
          line
        )
      if (match) return [match[1]]
      const list = /^export \{([^}]+)\}/.exec(line)
      return list
        ? list[1].split(',').map(s =>
            s
              .trim()
              .split(/\s+as\s+/)
              .pop()!
          )
        : []
    })
  const oldNames = names(before),
    newNames = names(after)
  const declarations = file.endsWith('.d.ts')
  return {
    ...input,
    file,
    distributed,
    ...(declarations
      ? {
          addedExports: newNames.filter(n => !oldNames.includes(n)),
          removedExports: oldNames.filter(n => !newNames.includes(n)),
          previousDeclarations: before,
          currentDeclarations: after,
        }
      : {}),
  }
}
