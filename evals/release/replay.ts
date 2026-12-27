import type { Impact, Release } from './policy'
export type Answers = Record<
  keyof Impact,
  { value: boolean; probability?: number }
>
type Row = {
  id: string
  release: Release
  composed: Release | null
  answers: Answers | null
  direct: Release | null
  choice: { probability?: number } | null
}

// The weakest required judgment, not a joint probability.
// Either a fix or a distributed change is sufficient to establish patch.
export function strength({
  breaking: b,
  feature: f,
  fix: x,
  publishable: p,
}: Answers) {
  const major = b.probability ?? 0
  if (b.value) return major
  const minor = Math.min(major, f.probability ?? 0)
  if (f.value) return minor
  const fix = x.probability ?? 0,
    published = p.probability ?? 0
  return Math.min(
    minor,
    x.value || p.value
      ? Math.max(x.value ? fix : 0, p.value ? published : 0)
      : Math.min(fix, published)
  )
}
export function report(rows: Row[]) {
  if (!rows.length) throw Error('No completed cases')
  const methods = ['direct', 'composed', 'agreement'] as const
  return methods.flatMap(method =>
    [0, 0.6, 0.7, 0.8, 0.9, 0.95].map(threshold => {
      const accepted = rows.filter(r => {
        const direct =
          !!r.choice && (r.choice.probability ?? 0) >= threshold
        const composed = !!r.answers && strength(r.answers) >= threshold
        if (method === 'direct') return direct
        if (method === 'composed') return composed
        return direct && composed && r.direct === r.composed
      })
      const mistakes = accepted.filter(
        r => r.release !== (method === 'direct' ? r.direct : r.composed)
      )
      return {
        method,
        threshold,
        accepted: accepted.length,
        review: rows.length - accepted.length,
        coverage: accepted.length / rows.length,
        accuracy: accepted.length
          ? 1 - mistakes.length / accepted.length
          : null,
        mistakes: mistakes.map(r => r.id),
      }
    })
  )
}
if (import.meta.main) {
  const file = process.argv[2]
  if (!file) throw Error('Pass the path of a release snapshot')
  const { rows, errors } = await Bun.file(file).json()
  if (errors?.length) throw Error('Replay requires a complete snapshot')
  console.table(
    report(
      rows.map(
        (r: Row & { both?: Pick<Row, 'answers' | 'composed'> | null }) =>
          'both' in r
            ? {
                ...r,
                answers: r.both?.answers ?? null,
                composed: r.both?.composed ?? null,
              }
            : r
      )
    )
  )
}
