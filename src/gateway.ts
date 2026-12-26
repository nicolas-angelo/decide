import { gateway, type GatewayDecisionModelId } from '@ai-sdk/gateway'
import type { DecisionProvider } from '@/protocol'

// Exclude the SDK's open string fallback to preserve literal ID checking.
export type DecisionModelId = Extract<
  GatewayDecisionModelId,
  `${string}/${string}`
>
export const defaultModel = 'typesafe-ai/jev' satisfies DecisionModelId
export function resolveModel(
  model: DecisionModelId | DecisionProvider
): DecisionProvider {
  return typeof model === 'string' ? gateway.decisionModel(model) : model
}
