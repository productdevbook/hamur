import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { frameworks } from '../registry.ts'

const RENDER = join(import.meta.dirname, 'server-html/render.ts')
const FIXTURES = join(import.meta.dirname, 'fixtures/server-html')
const out = mkdtempSync(join(tmpdir(), 'browser-only-'))

afterAll(() => rmSync(out, { recursive: true, force: true }))

describe('server render', () => {
  it.each(frameworks)(
    'renders the %s chart to its recorded HTML',
    (framework) => {
      const html = join(out, `${framework}.html`)
      const run = spawnSync('bun', [RENDER, framework, html], { encoding: 'utf8' })
      if (run.status !== 0) throw new Error(run.stderr || run.stdout || String(run.error))
      const fixture = join(FIXTURES, `${framework}-chart.html`)
      if (!existsSync(fixture)) {
        throw new Error(`${fixture} is not recorded; the server HTML is:\n${readFileSync(html, 'utf8')}`)
      }
      expect(readFileSync(html, 'utf8')).toBe(readFileSync(fixture, 'utf8'))
    },
    60_000,
  )
})
