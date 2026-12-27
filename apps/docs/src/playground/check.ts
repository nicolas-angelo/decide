import { inputTypes } from './bindings'
import assert from 'node:assert/strict'
import { examples, runDecision } from './runner'

for (const example of examples) {
  const output = await runDecision(example.code, example.input)
  assert.ok(output.requests > 0, example.name)
  assert.notEqual(output.result, undefined)
}

const classify = examples[0]!.code
assert.equal(
  (await runDecision(classify, '{"input":"An invoice"}')).result,
  'billing'
)
assert.equal(
  (await runDecision(classify, '{"input":"Sign-in error"}')).result,
  'support'
)
await assert.rejects(runDecision(classify, 'bad JSON'), SyntaxError)
await assert.rejects(runDecision('await fetch(input)', '{"input":"url"}'))
await assert.rejects(
  runDecision('decision.constructor(input)', '{"input":"code"}')
)

import { CompletionContext } from '@codemirror/autocomplete'
import { EditorState } from '@codemirror/state'
import { javascript } from '@codemirror/lang-javascript'
import { suggest } from './completions'

function labels(doc: string, source = '{"input":"test"}') {
  const state = EditorState.create({
    doc,
    extensions: [javascript({ typescript: true })],
  })
  return (
    suggest(
      new CompletionContext(state, doc.length, false),
      inputTypes(source)
    )?.options.map(o => o.label) ?? []
  )
}
const example =
  "const intent = decision.options({ billing: 'Payments' })\n"
assert.deepEqual(labels('d'), ['decision', 'input'])
assert.ok(labels('decision.').includes('classify'))
assert.ok(labels(example + 'int').includes('intent'))
assert.deepEqual(labels(example + 'intent.'), ['evaluate', 'evaluateAll'])
assert.deepEqual(labels(example + 'topic.'), [])
assert.deepEqual(labels("const words = 'text'\nwords."), [])
assert.deepEqual(labels('// decision.'), [])
const messages =
  '{"messages":["refund","help"], "rule":"Requests a refund"}'
assert.deepEqual(labels('m', messages), ['decision', 'messages', 'rule'])
assert.equal(inputTypes(messages).get('messages'), 'string[]')
assert.ok(
  Array.isArray(
    (await runDecision('await decision.filter(messages, rule)', messages))
      .result
  )
)
await assert.rejects(
  runDecision(classify, messages),
  /Unknown variable "input"/
)
await assert.rejects(runDecision(classify, '[]'), /JSON object/)
await assert.rejects(
  runDecision(classify, '{"bad-key":1}'),
  /Invalid input variable/
)
await assert.rejects(runDecision(classify, '{"decision":1}'), /reserved/)
await assert.rejects(runDecision(classify, '{"topic":1}'), /conflict/)
await assert.rejects(
  runDecision("await decision.filter(input,'Refund')", '{"input":"hi"}'),
  /expects an array/
)

assert.ok(labels('decision.').includes('beta'))
assert.deepEqual(labels('decision.beta.'), ['triage'])
const triage = examples.find(item => item.name === 'Triage')!
assert.equal(triage.experimental, true)
const queues = await runDecision(triage.code, triage.input)
assert.equal(queues.requests, 4)
assert.deepEqual(queues.result, {
  editor: [
    'Editor crash bug. Work stopped.',
    'Cosmetic bug in the editor toolbar.',
  ],
  export: ['Export bug. A workaround is available.'],
})
for (const invalid of [
  triage.code.replace('priority: impact', 'priority: area'),
  triage.code.replace('by: area', 'by: area, model: area'),
  triage.code.replace('decision.beta', "decision['beta']"),
  triage.code.replace('decision.beta', 'decision.constructor'),
]) {
  await assert.rejects(runDecision(invalid, triage.input))
}
await assert.rejects(
  runDecision(
    triage.code,
    JSON.stringify({ issues: Array(33).fill('bug') })
  ),
  /32 items/
)
