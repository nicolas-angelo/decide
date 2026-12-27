import { expect, test } from 'bun:test'
import { cases } from '../../evals/release/dataset'
import { resolveRelease, conventional } from '../../evals/release/policy'

test('release fixtures are balanced, unique and consistent with policy', () => {
  expect(new Set(cases.map(c => c.id)).size).toBe(40)
  for (const label of ['major', 'minor', 'patch', 'none']) {
    expect(cases.filter(c => c.release === label)).toHaveLength(10)
  }
  for (const c of cases) expect(resolveRelease(c.expected)).toBe(c.release)
})
test('release policy takes the highest impact and the baseline respects breaking markers', () => {
  const all = {
    breaking: true,
    feature: true,
    fix: true,
    publishable: true,
  }
  expect(resolveRelease(all)).toBe('major')
  expect(resolveRelease({ ...all, breaking: false })).toBe('minor')
  expect(conventional('fix(api)!: remove option')).toBe('major')
  expect(conventional('feat(api): expose option')).toBe('minor')
  expect(conventional('fix: correct typo')).toBe('patch')
  expect(conventional('test: extend coverage')).toBe('none')
})
