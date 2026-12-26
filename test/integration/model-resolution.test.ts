import { createGateway } from '@ai-sdk/gateway'
import { createTypeSafeAi } from '@ai-sdk/typesafe-ai'
import { expect, test } from 'bun:test'
import { createDecisions } from 'decide-ai'

test('SDK decision providers handle their own transport', async () => {
  const direct = createTypeSafeAi({
    apiKey: 'mock',
    fetch: Object.assign(
      async () =>
        Response.json({
          model: 'jev-1.16.0',
          answers: { answer: { type: 'noul', noul: 0.96 } },
          usage: { input_tokens: 1, output_tokens: 1 },
        }),
      { preconnect: fetch.preconnect }
    ),
  }).decisionModel('jev-1.16.0')
  const gateway = createGateway({
    apiKey: 'mock',
    fetch: Object.assign(
      async () =>
        Response.json({
          answers: { answer: { type: 'boolean', probability: 0.98 } },
          warnings: [],
          usage: { inputTokens: 1, outputTokens: 1 },
        }),
      { preconnect: fetch.preconnect }
    ),
  }).decisionModel('typesafe-ai/jev')
  for (const model of [direct, gateway]) {
    const decision = createDecisions({ model })
    expect(decision.model).toBe(model)
    expect(await decision.is('Urgent?', 'Help!')).toBe(true)
  }
})
