import { d } from 'decide-ai/validation'
import type {
  StandardSchemaV1,
  StandardJSONSchemaV1,
} from '@standard-schema/spec'
import { Experimental_DecisionMockModelV4 as Mock } from 'ai/test'

type Listing = { title: string }
const describeListing = () => ({
  type: 'object',
  properties: { title: { type: 'string' } },
  required: ['title'],
})
export const input: StandardSchemaV1<Listing> &
  StandardJSONSchemaV1<Listing> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    jsonSchema: { input: describeListing, output: describeListing },
    validate(raw) {
      const title =
        raw !== null &&
        typeof raw === 'object' &&
        'title' in raw &&
        typeof raw.title === 'string' &&
        raw.title.trim()
      return title
        ? { value: { title } }
        : { issues: [{ message: 'Title required', path: ['title'] }] }
    },
  },
}
export const check = d.schema({
  spam: d.boolean('Spam?').expect(false, 'No spam').path('title'),
})
export const model = new Mock({
  doDecide: async () => ({
    warnings: [],
    answers: { spam: { type: 'boolean', probability: 0.05 } },
  }),
})
export const target = { target: 'draft-2020-12' }
