import { test, expect } from 'bun:test'
test('built CLI loads a TypeScript definition and reads JSON', async () => {
  const proc = Bun.spawn(
    ['bun', 'dist/cli.js', 'run', 'test/fixtures/cli.ts', '--json'],
    { stdin: new Blob(['{"ok":true}']), stdout: 'pipe' }
  )
  expect(await new Response(proc.stdout).text()).toBe('true\n')
  expect(await proc.exited).toBe(0)
})
