import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

test('version bumps cannot invalidate a manifest formatting exemption', () => {
  const path = resolve(import.meta.dirname, 'reports/format-baseline.json')
  const files = Object.keys(JSON.parse(readFileSync(path, 'utf8')))
  expect(files.filter((file) => file.endsWith('/package.json'))).toEqual([])
})

test('one valid input cannot hide a missing package', () => {
  const result = spawnSync(
    'bun',
    ['scripts/ui/format.ts', 'packages/ui-core/package.json', 'packages/ui-renamed'],
    { cwd: resolve(import.meta.dirname, '../..'), encoding: 'utf8' },
  )
  expect(result.status).toBe(1)
  expect(result.stderr).toContain('Missing format input: packages/ui-renamed')
})
