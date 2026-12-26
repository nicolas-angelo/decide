import type {
  DecisionRequest as Request,
  DecisionProvider,
  Answer,
  Question,
} from '@/protocol'
type Fixture = string | number | boolean | Answer
export type MockCall = Pick<Request, 'state' | 'questions'>
export type MockQuestion = {
  id: string
  question: Question
  state: Request['state']
}

function answerFor(
  id: string,
  question: Question,
  value: Fixture
): Answer {
  if (typeof value === 'object' && value !== null) return value
  if (question.type === 'boolean' && typeof value === 'boolean')
    return { type: 'boolean', probability: value ? 1 : 0 }
  if (
    question.type === 'choice' &&
    typeof value === 'string' &&
    Object.hasOwn(question.criteria, value)
  ) {
    return {
      type: 'choice',
      choice: value,
      probabilities: Object.fromEntries(
        Object.keys(question.criteria).map(key => [
          key,
          Number(key === value),
        ])
      ),
    }
  }
  if (question.type === 'score' && typeof value === 'number') {
    const score = value
    if (score >= 0 && score <= question.criteria.length - 1) {
      const probabilities = Object.fromEntries(
        question.criteria.map((_, i) => [
          i,
          Math.max(0, 1 - Math.abs(score - i)),
        ])
      )
      return { type: 'score', score, probabilities }
    }
  }
  throw new TypeError(
    'Missing or invalid ' + question.type + ' fixture for ' + id
  )
}

/** Return a local decision model. For batched dynamic IDs, answer each question via a callback. */
export function mockDecision(
  fixtures:
    | Readonly<Record<string, Fixture>>
    | ((request: MockQuestion) => Fixture | Promise<Fixture>)
): DecisionProvider & { calls: MockCall[] } {
  const calls: MockCall[] = []
  return {
    calls,
    specificationVersion: 'v4',
    provider: 'mock',
    modelId: 'mock-decision',
    supportedQuestionTypes: ['boolean', 'choice', 'score'],
    async doDecide({ state, questions }) {
      calls.push({ state, questions })
      const answers = await Promise.all(
        Object.entries(questions).map(async ([id, question]) => {
          const value =
            typeof fixtures === 'function'
              ? await fixtures({ id, question, state })
              : Object.hasOwn(fixtures, id)
                ? fixtures[id]
                : undefined
          if (value === undefined)
            throw new TypeError('Missing fixture for ' + id)
          return [id, answerFor(id, question, value)] as const
        })
      )
      return { warnings: [], answers: Object.fromEntries(answers) }
    },
  }
}
