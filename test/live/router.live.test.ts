/**
 * One live routing request through AI Gateway.
 * Skipped unless LIVE_TESTS=1 and both DECISION_MODEL and
 * AI_GATEWAY_API_KEY are present. Run with LIVE_TESTS=1 bun run test:live.
 */
import { gateway } from '@ai-sdk/gateway'
import { test, expect } from 'bun:test'
import { router, liveModel, applyThreshold } from '../fixtures/router.js'

const enabled =
  process.env.LIVE_TESTS === '1' &&
  Boolean(process.env.DECISION_MODEL?.trim()) &&
  Boolean(process.env.AI_GATEWAY_API_KEY?.trim())

test.skipIf(!enabled)(
  'one live request reaches a handler and the review policy',
  async () => {
    const result = await router(gateway.decisionModel(liveModel()))(
      'I was billed twice. Please refund the duplicate charge.'
    )
    expect(['billing', 'engineering', 'sales']).toContain(result.branch)
    expect(result.probability).toBeGreaterThanOrEqual(0)
    expect(result.probability).toBeLessThanOrEqual(1)
    expect(applyThreshold(result, result.probability)).toBe(result.branch)
    // Replay locally with a lower probability so the fallback is deterministic.
    expect(applyThreshold({ ...result, probability: 0.79 }, 0.8)).toBe(
      'review'
    )
  }
)
