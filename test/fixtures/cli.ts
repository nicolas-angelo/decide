import { createDecisions } from 'decide-ai'
import { mockDecision } from 'decide-ai/testing'
export default createDecisions({
  model: mockDecision(
    ({ state: [{ value: state }] }) =>
      typeof state === 'object' && state !== null && 'ok' in state
  ),
}).boolean('Ready?')
