import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { checkSiteSize } from './check-site-size.ts'

let root: string

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'site-size-'))
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function write(file: string, content: string) {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), content)
}

const budget = (value: unknown) => write('apps/ui/size-budget.json', JSON.stringify(value))

function output(worker: number, maps: number) {
  write('apps/ui/.output/server/index.mjs', 'x'.repeat(worker - 1))
  write('apps/ui/.output/server/chunks/a.mjs', 'x')
  write('apps/ui/.output/server/index.mjs.map', 'x'.repeat(maps))
  write('apps/ui/.output/server/manifest.json', '{}')
}

const limits = { worker: { bytes: 2000 }, maps: { bytes: 3000 } }
const run = () => checkSiteSize(root, 'apps/ui')

describe('the ceilings', () => {
  test('within both, the sizes are the .mjs and the .mjs.map files', () => {
    budget(limits)
    output(2000, 1500)
    expect(run()).toEqual({ code: 0, lines: ['site size: Worker 2,000 B of 2,000 B, maps 1,500 B of 3,000 B'] })
  })

  test('over both, one line each', () => {
    budget(limits)
    output(2500, 3100)
    expect(run()).toEqual({
      code: 1,
      lines: [
        'site size: apps/ui Worker is 2,500 B, 500 B over its ceiling of 2,000 B (apps/ui/size-budget.json); Cloudflare takes 64 MiB',
        'site size: apps/ui source maps are 3,100 B, 100 B over their ceiling of 3,000 B (apps/ui/size-budget.json); Cloudflare takes 60 MiB of maps and the build leaves a larger set out of the upload',
      ],
    })
  })

  test.each([
    [{ worker: { bytes: '58M' }, maps: { bytes: 1 } }, 'worker.bytes must be a positive integer (got "58M")'],
    [{ worker: { bytes: 1 }, maps: { bytes: 0 } }, 'maps.bytes must be a positive integer (got 0)'],
    [{ worker: { bytes: 1 } }, 'maps.bytes must be a positive integer (got undefined)'],
    [{ ...limits, absent: 'elkjs' }, 'absent must be an array of package names (got "elkjs")'],
  ])('a budget of %j is refused', (value, message) => {
    budget(value)
    output(1, 1)
    expect(run()).toEqual({ code: 2, lines: [`apps/ui/size-budget.json: ${message}`] })
  })

  test('a missing budget, a malformed one and a missing build are refused', () => {
    expect(run()).toEqual({ code: 2, lines: ['apps/ui/size-budget.json: not found'] })
    write('apps/ui/size-budget.json', '{')
    expect(run().code).toBe(2)
    expect(run().lines[0]).toStartWith('apps/ui/size-budget.json: not valid JSON (')
    budget(limits)
    expect(run()).toEqual({ code: 2, lines: ['apps/ui/.output/server: holds no .mjs file; build the site first'] })
  })
})

describe('packages that must be absent', () => {
  const module = (path: string, size: number) => ({ path, bytes: size })
  const held = (name: string, path: string, size: number) => ({ name, bytes: size, modules: [module(path, size)] })

  function site(absent?: string[]) {
    budget({ ...limits, ...(absent ? { absent } : {}) })
    output(10, 10)
    write('apps/ui/app/ui-previews/chart.tsx', `export * from '@unovis/react'\n`)
    for (const [name, code] of [
      ['@unovis/react', `export * from '@unovis/ts'\n`],
      ['@unovis/ts', `export * from 'elkjs'\n`],
      ['elkjs', 'export default 1\n'],
    ] as const) {
      write(`apps/ui/node_modules/${name}/package.json`, JSON.stringify({ name, type: 'module', main: 'index.js' }))
      write(`apps/ui/node_modules/${name}/index.js`, code)
    }
    const packages = [
      held('(app)', 'app/ui-previews/chart.tsx', 10),
      held('@unovis/react', 'node_modules/@unovis/react/index.js', 10),
      held('@unovis/ts', 'node_modules/@unovis/ts/index.js', 10),
      held('elkjs', 'node_modules/elkjs/index.js', 1516 * 1024),
    ]
    write(
      'apps/ui/.hamur/analyze/stats.json',
      JSON.stringify({ server: { bytes: 0, gzip: 0, chunks: [{ file: 'index.mjs', bytes: 0, gzip: 0, packages }] } }),
    )
  }

  test('a present one is named with its bytes and the chain of its first importer', () => {
    site(['elkjs'])
    expect(run()).toEqual({
      code: 1,
      lines: [
        "site size: apps/ui's server bundle holds elkjs (1,516 KiB): app/ui-previews/chart.tsx → @unovis/react → @unovis/ts → elkjs",
      ],
    })
  })

  test('an absent one passes', () => {
    site(['maplibre-gl'])
    expect(run().code).toBe(0)
  })

  test('a missing list means none', () => {
    site()
    expect(run().code).toBe(0)
  })

  test('without stats.json the list cannot be checked', () => {
    budget({ ...limits, absent: ['elkjs'] })
    output(10, 10)
    expect(run()).toEqual({
      code: 2,
      lines: ['apps/ui/.hamur/analyze/stats.json: not found; build the site with --analyze=json'],
    })
  })
})
