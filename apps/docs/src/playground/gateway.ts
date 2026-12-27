import { createGateway } from '@ai-sdk/gateway'
import {
  defaultModel,
  createDecisions,
  type DecisionProvider,
} from '../../../../dist/index.js'

export function livePreview(token: string, team: string) {
  const gateway = createGateway({
    apiKey: token,
    teamIdOrSlug: team,
    fetch: (url, init) => {
      const headers = new Headers(init?.headers)
      headers.delete('x-vercel-oidc-token')
      return fetch(url, { ...init, headers, redirect: 'error' })
    },
  })
  const model: DecisionProvider = gateway.decisionModel(defaultModel)
  let requests = 0
  let count = 0
  let probabilities: Record<string, number> = {}
  const limited: DecisionProvider = {
    provider: model.provider,
    modelId: model.modelId,
    specificationVersion: 'v4',
    supportedQuestionTypes: model.supportedQuestionTypes,
    async doDecide(request) {
      if (requests >= 8) throw new Error('Request limit reached')
      requests++
      const result = await model.doDecide(request)
      for (const answer of Object.values(result.answers)) {
        count++
        if (answer.type === 'boolean')
          probabilities = {
            true: answer.probability,
            false: 1 - answer.probability,
          }
        else if ('probabilities' in answer)
          probabilities = answer.probabilities ?? {}
      }
      return result
    },
  }
  return {
    decision: createDecisions({
      model: limited,
      timeout: 15000,
      maxRetries: 0,
    }),
    stats: () => ({
      requests,
      probabilities: count === 1 ? probabilities : {},
    }),
  }
}
