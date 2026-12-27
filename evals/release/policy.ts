export type Impact = {
  breaking: boolean
  feature: boolean
  fix: boolean
  publishable: boolean
}
export function resolveRelease(i: Impact): Release {
  if (i.breaking) return 'major'
  if (i.feature) return 'minor'
  return i.fix || i.publishable ? 'patch' : 'none'
}
export type Release = 'major' | 'minor' | 'patch' | 'none'
export function conventional(commit: string): Release {
  if (/^\w+(\(.+?\))?!:|^BREAKING CHANGE:/m.test(commit)) return 'major'
  if (/^feat(\(.+?\))?:/.test(commit)) return 'minor'
  if (/^(fix|perf)(\(.+?\))?:/.test(commit)) return 'patch'
  return 'none'
}
