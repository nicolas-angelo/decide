export const decideCodeTheme = {
  name: 'decide',
  type: 'dark' as const,
  colors: {
    'editor.foreground': 'var(--syntax-text)',
    'editor.background': 'var(--card)',
  },
  tokenColors: [
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: 'var(--syntax-comment)' },
    },
    {
      scope: [
        'keyword',
        'storage',
        'constant',
        'constant.language.import-export-all',
        'constant.other.option',
        'variable.parameter.option',
      ],
      settings: { foreground: 'var(--syntax-keyword)' },
    },
    {
      scope: ['keyword.control.export'],
      settings: { foreground: 'var(--syntax-export)' },
    },
    {
      scope: [
        'meta.var.expr.js storage.type.js',
        'meta.var.expr.ts storage.type.ts',
        'meta.var.expr.tsx storage.type.tsx',
      ],
      settings: { foreground: 'var(--syntax-variable-keyword)' },
    },
    {
      scope: ['constant.numeric', 'constant.language'],
      settings: { foreground: 'var(--syntax-literal)' },
    },
    {
      scope: [
        'string',
        'entity.name.command.shell',
        'entity.name.function.call.shell',
        'support.function.builtin.shell',
      ],
      settings: { foreground: 'var(--syntax-string)' },
    },
    {
      scope: ['string.unquoted.argument.shell', 'meta.argument.shell'],
      settings: { foreground: 'var(--syntax-text)' },
    },
    {
      scope: [
        'entity.name.function',
        'support.function',
        'variable.function',
        'variable.other.property',
        'variable.other.object.property',
      ],
      settings: { foreground: 'var(--syntax-method)' },
    },
    {
      scope: ['variable'],
      settings: { foreground: 'var(--syntax-declaration)' },
    },
    {
      scope: ['variable.other.constant'],
      settings: { foreground: 'var(--syntax-literal)' },
    },
    {
      scope: [
        'entity.name.tag',
        'entity.name.type',
        'storage.type.primitive',
        'support.class',
        'support.type',
      ],
      settings: { foreground: 'var(--syntax-type)' },
    },
    {
      scope: [
        'entity.other.attribute-name',
        'meta.object-literal.key',
        'support.type.property-name',
        'variable.object.property',
      ],
      settings: { foreground: 'var(--syntax-property)' },
    },
    {
      scope: [
        'keyword.operator.assignment',
        'keyword.operator.type.annotation',
        'meta.brace',
        'punctuation.accessor',
        'punctuation.definition.block',
        'punctuation.definition.parameters',
        'punctuation.separator',
      ],
      settings: { foreground: 'var(--syntax-punctuation)' },
    },
    {
      scope: ['support.type.property-name.json'],
      settings: { foreground: 'var(--syntax-keyword)' },
    },
    {
      scope: ['constant.language.json', 'constant.numeric.json'],
      settings: { foreground: 'var(--syntax-keyword)' },
    },
    {
      scope: ['source.json punctuation.separator'],
      settings: { foreground: 'var(--syntax-text)' },
    },
  ],
}
