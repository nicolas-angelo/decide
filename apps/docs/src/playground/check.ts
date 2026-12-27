import assert from 'node:assert/strict'
import { examples, runDecision } from './runner'

for (const example of examples) {
  const output = await runDecision(example.code, example.input)
  assert.ok(output.requests > 0, example.name)
  assert.notEqual(output.result, undefined)
}

const classify = examples[0]!.code
assert.equal(
  (await runDecision(classify, '"An invoice"')).result,
  'billing'
)
assert.equal(
  (await runDecision(classify, '"Sign-in error"')).result,
  'support'
)
await assert.rejects(runDecision(classify, 'bad JSON'), SyntaxError)
await assert.rejects(runDecision('await fetch(input)', '"url"'))
await assert.rejects(runDecision('decision.constructor(input)', '"code"'))
