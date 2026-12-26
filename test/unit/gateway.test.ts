import { test, expect } from 'bun:test'
import { resolveModel, defaultModel } from '@/gateway'
import { execute } from '@/execute'
import type { DecisionRequest, DecisionProvider } from '@/protocol'
import { mockDecision } from '@/testing'

const request: DecisionRequest = {
  state: [{ type: 'json', value: { text: 'Help' } }],
  questions: { urgent: { type: 'boolean', instructions: 'Urgent?' } },
}
test('resolve Gateway IDs and preserve supplied decision providers', () => {
  expect(resolveModel(defaultModel).modelId).toBe(defaultModel)
  const model = mockDecision({ urgent: true })
  expect(resolveModel(model)).toBe(model)
})
test('retry transient failures, never retry auth failures or aborted calls', async () => {
  let calls = 0
  const model: DecisionProvider = {
    ...mockDecision({}),
    async doDecide() {
      calls++
      if (calls !== 2)
        throw Object.assign(new Error('provider failure'), {
          isRetryable: calls === 1,
        })
      return {
        answers: { urgent: { type: 'boolean', probability: 0.9 } },
        usage: { inputTokens: 8 },
      }
    },
  }
  await expect(
    execute(model, { ...request, abortSignal: AbortSignal.abort() })
  ).rejects.toThrow()
  expect(calls).toBe(0)
  expect((await execute(model, request)).usage.inputTokens).toBe(8)
  expect(calls).toBe(2)
  await expect(execute(model, request)).rejects.toThrow('provider failure')
  expect(calls).toBe(3)
})
test('allow rounded distributions but reject inconsistent scores', async () => {
  const questions = {
    priority: { type: 'score', criteria: ['low', 'medium', 'high'] },
  } as const
  for (const score of [1, 2]) {
    const model: DecisionProvider = {
      ...mockDecision({}),
      async doDecide() {
        return {
          rounding: { probabilityDecimals: 2, scoreDecimals: 2 },
          answers: {
            priority: {
              type: 'score',
              score,
              probabilities: { 0: 0.33, 1: 0.33, 2: 0.33 },
            },
          },
        }
      },
    }
    const result = execute(model, { ...request, questions })
    if (score === 1) await result
    else await expect(result).rejects.toThrow('Invalid')
  }
})
