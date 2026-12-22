import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { registry } from '../../packages/ui/registry.ts'
import type { AnalyzeStats } from '../../packages/hamur/src/build/analyze.ts'
import { heldPackages, kib } from '../../scripts/ui/lib/server-bundle.ts'
import { cliEnv } from '../utils/cli-env.ts'
import { link } from '../utils/links.ts'

const REPO = join(import.meta.dir, '../..')
const FIXTURE = 'tests/ui/fixtures/server-bundle'
const ISLANDS = ['vue', 'svelte', 'solid', 'angular']
// `@unovis/ts` brings the last three.
const BROWSER_ONLY = [
  ...new Set(registry.flatMap((entry) => entry.browserOnly ?? [])),
  'elkjs',
  'maplibre-gl',
  'leaflet',
]

let root: string
let stats: AnalyzeStats

async function scripts(dir: string) {
  const files = await readdir(dir, { recursive: true })
  const found = files.filter((file) => /\.m?js$/.test(file))
  return (await Promise.all(found.map((file) => readFile(join(dir, file), 'utf8')))).join('\n')
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'server-bundle-'))
  await cp(join(REPO, FIXTURE), root, { recursive: true })
  // The site installs every library the fixture uses.
  await link(join(REPO, 'apps/ui/node_modules'), join(root, 'node_modules'))
  const cli = join(REPO, 'packages/hamur/bin/hamur.ts')
  const build = Bun.spawnSync([process.execPath, cli, 'build', root, '--preset', 'cloudflare', '--analyze=json'], {
    cwd: root,
    env: cliEnv(),
  })
  if (build.exitCode !== 0) throw new Error(`${build.stdout}${build.stderr}`)
  stats = await Bun.file(join(root, '.hamur/analyze/stats.json')).json()
}, 240_000)

afterAll(() => rm(root, { recursive: true, force: true }))

describe('the server output of an app with the kit chart and only islands', () => {
  test('holds the kit chart', () => {
    const modules = stats.server!.chunks.flatMap((chunk) => chunk.packages.flatMap((found) => found.modules))
    expect(modules.some((module) => module.path.endsWith('packages/ui/react/chart.tsx'))).toBe(true)
  })

  test('holds no browser-only package', () => {
    const found = heldPackages(stats.server!, BROWSER_ONLY, root, REPO).map(
      ({ name, bytes, chain }) =>
        `server bundle of ${FIXTURE} holds ${name} (${kib(bytes)}): ${chain.slice(0, -1).join(' → ')}`,
    )
    expect(found).toEqual([])
  })

  test('holds no code of an island, which the client output does', async () => {
    const server = await scripts(join(root, '.output/server'))
    const client = await scripts(join(root, '.output/public'))
    for (const library of ISLANDS) {
      expect(client).toContain(`marker-only-${library}`)
      expect(server).not.toContain(`marker-only-${library}`)
    }
  })
})
