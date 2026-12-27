import { test, expect } from 'bun:test'
import { execute } from '@/cli'
import { mockDecision } from '@/testing'
import { createDecisions } from '@/index'

test('CLI evaluates inline questions with the configured model', async () => {
  const decision = createDecisions({
    model: mockDecision(({ question }) =>
      question.type === 'boolean'
        ? false
        : question.type === 'score'
          ? 0.5
          : 'patch'
    ),
  })
  const run = (...args: string[]) =>
    execute(args, async () => 'change', decision)
  expect(await run('is', 'Breaking?', '--quiet')).toEqual({ code: 1 })
  for (const cmd of ['classify', 'choose'])
    expect((await run(cmd, 'patch', 'minor')).text).toBe('patch')
  expect((await run('score', 'Risk', 'low', 'high')).text).toBe('0.5')
  expect(
    JSON.parse((await run('is', 'Breaking?', '--detailed')).text!)
  ).toMatchObject({ value: false })
  await expect(run('is', 'Breaking?', '--json')).rejects.toThrow()
})
