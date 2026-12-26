import { createDecisions, type EvaluateOptions } from 'decide-ai'

const routes = {
  billing: 'Charges, payments, refunds and invoices',
  engineering: 'Software defects, crashes and technical failures',
  sales: 'Evaluating plans, demos, pricing and purchasing new seats',
}
export type Route = keyof typeof routes
export function liveModel() {
  const model = process.env.DECISION_MODEL?.trim()
  if (!model || !process.env.AI_GATEWAY_API_KEY?.trim())
    throw new Error(
      'Live runs require DECISION_MODEL and AI_GATEWAY_API_KEY'
    )
  return model
}

export function router(model: EvaluateOptions['model']) {
  const topic = createDecisions({
    model,
    maxRetries: 0,
    timeout: 4500,
  }).options(routes)
  return async (input: string) => {
    const result = await topic.branch(
      input,
      {
        billing: () => 'billing' as const,
        engineering: () => 'engineering' as const,
        sales: () => 'sales' as const,
      },
      { output: 'detailed' }
    )
    const probability = result.probability
    if (probability === undefined)
      throw new Error(
        'Routing requires a model that returns choice probabilities'
      )
    return { branch: result.value, probability }
  }
}

export function applyThreshold(
  result: { branch: Route; probability: number },
  minProb: number
) {
  return result.probability >= minProb ? result.branch : 'review'
}
