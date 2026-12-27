import { expect, test } from 'bun:test'
import { report, strength } from '../../evals/release/replay'
import { holdout } from '../../evals/release/holdout'
import { cases } from '../../evals/release/dataset'
import { evidence } from '../../evals/release/evidence'
import { resolveRelease } from '../../evals/release/policy'
const answers = {
  breaking: { value: false, probability: 0.85 },
  feature: { value: false, probability: 0.8 },
  fix: { value: true, probability: 0.6 },
  publishable: { value: true, probability: 0.95 },
}
test('the threshold uses only necessary evidence', () => {
  expect(strength(answers)).toBe(0.8)
  expect(
    strength({ ...answers, breaking: { value: true, probability: 0.92 } })
  ).toBe(0.92)
  expect(strength({ ...answers, feature: { value: false } })).toBe(0)
  expect(
    strength({
      ...answers,
      fix: { value: false, probability: 0.6 },
      publishable: { value: false, probability: 0.95 },
    })
  ).toBe(0.6)
})
test('ties go to review and abstentions stay in the coverage denominator', () => {
  const row = {
    id: 'a',
    answers,
    composed: 'patch',
    direct: 'minor',
    choice: { probability: 0.9 },
    release: 'patch',
  } as const
  const results = report([
    row,
    {
      ...row,
      id: 'b',
      choice: null,
      direct: null,
      answers: null,
      composed: null,
    },
  ]).filter(r => r.threshold === 0.8)
  expect(results[0]).toMatchObject({
    coverage: 0.5,
    accuracy: 0,
    mistakes: ['a'],
  })
  expect(results[1]).toMatchObject({ review: 1, accuracy: 1 })
  expect(results[2]).toMatchObject({ accepted: 0, accuracy: null })
})
test('holdout uses fresh diffs and separates public declarations from comment text', () => {
  const diffs = new Set(cases.map(c => c.input.diff))
  for (const c of holdout) {
    expect(diffs.has(c.input.diff)).toBeFalse()
    diffs.add(c.input.diff)
    expect(resolveRelease(c.expected)).toBe(c.release)
  }
  for (const c of holdout.filter(
    c => c.input.commit === 'refactor: expose API'
  )) {
    expect(evidence(c.input).addedExports).toEqual(['flush'])
  }
})
