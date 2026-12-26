import { gateway } from '@ai-sdk/gateway'
import {
  createDecisions,
  type DecisionModel,
  type DecisionModelId,
} from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'

const id: DecisionModelId = 'typesafe-ai/jev'
const decision = createDecisions({ model: id })
const mock: DecisionModel = mockDecision({})
decision.boolean('Urgent?', { model: mock })
createDecisions({ model: gateway.decisionModel('typesafe-ai/jev') })
declare const envId: string
createDecisions({ model: gateway.decisionModel(envId) })
// @ts-expect-error plain strings are not checked decision model IDs
createDecisions({ model: envId })
// @ts-expect-error misspelled ID
createDecisions({ model: 'typesafe-ai/jevv' })
// @ts-expect-error language models cannot decide
createDecisions({ model: gateway.languageModel('openai/gpt-4o') })
// @ts-expect-error inline overrides also require decision model IDs
await decision.is('Urgent?', 'Hello', { model: 'openai/gpt-4o' })

import { typeSafeAi } from '@ai-sdk/typesafe-ai'
import { expectTypeOf } from 'bun:test'
const jev = typeSafeAi.decisionModel('jev-1.16.0')
const gw = gateway.decisionModel('typesafe-ai/jev')
expectTypeOf(createDecisions({ model: jev }).model).toEqualTypeOf<
  typeof jev
>()
expectTypeOf(createDecisions({ model: gw }).model).toEqualTypeOf<
  typeof gw
>()
expectTypeOf(createDecisions().model).toEqualTypeOf<'typesafe-ai/jev'>()
