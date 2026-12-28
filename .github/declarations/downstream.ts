import {
  ai,
  defaults,
  POST,
  createRoute,
  review,
} from './emitted/route.js'

const _model: 'typesafe-ai/jev' = ai.model
const check = defaults
  .boolean('Helpful?')
  .expect(true)
  .configure({ timeout: 100 })
const result: boolean = await check.evaluate('Great docs')
const sentiment = ai.options({
  positive: 'Positive',
  negative: 'Negative',
})
const label: 'positive' | 'negative' =
  await sentiment.evaluate('Great docs')
const parsed = {
  input: { text: 'Great docs' },
  checks: { helpful: result, sentiment: label },
}
const output = POST.handle({ input: parsed })
const _valid: { helpful: boolean; sentiment: 'positive' | 'negative' } =
  output
createRoute().handle({ input: parsed })
review.enrich()
review.validate()
review.transform()
// @ts-expect-error Labels remain a literal union after declaration emit.
const _invalid: typeof output.sentiment = 'neutral'
// @ts-expect-error The original parsed input still requires text.
POST.handle({ input: { ...parsed, input: {} } })
