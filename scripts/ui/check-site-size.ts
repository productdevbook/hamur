/**
 * The ceilings of a built site's server bundle, from `<site>/size-budget.json`: the bytes of every
 * `.mjs` and of every `.mjs.map` below `.output/server`, and the packages `absent` names, read from
 * `.hamur/analyze/stats.json` (`hamur build --analyze=json`).
 *
 *   bun scripts/ui/check-site-size.ts [--site apps/ui]
 *
 * Exit 0 within, 1 over a ceiling or with an absent package, 2 without a readable budget or build.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { AnalyzeStats } from '../../packages/hamur/src/build/analyze.ts'
import { heldPackages, kib } from './lib/server-bundle.ts'

interface Budget {
  worker: { bytes: number }
  maps: { bytes: number }
  absent?: string[]
}

export interface SiteSize {
  code: 0 | 1 | 2
  lines: string[]
}

class Unreadable extends Error {}

const bytes = (count: number) => `${count.toLocaleString('en-US')} B`

function readJson(root: string, file: string, hint = ''): unknown {
  let text: string
  try {
    text = readFileSync(join(root, file), 'utf8')
  } catch {
    throw new Unreadable(`${file}: not found${hint}`)
  }
  try {
    return JSON.parse(text)
  } catch (error) {
    throw new Unreadable(`${file}: not valid JSON (${(error as Error).message})`)
  }
}

function readBudget(root: string, file: string): Budget {
  const budget = readJson(root, file) as Partial<Budget> | null
  for (const key of ['worker', 'maps'] as const) {
    const value: unknown = budget?.[key]?.bytes
    if (!Number.isInteger(value) || (value as number) <= 0) {
      throw new Unreadable(`${file}: ${key}.bytes must be a positive integer (got ${JSON.stringify(value)})`)
    }
  }
  const absent: unknown = budget!.absent
  if (absent !== undefined && !(Array.isArray(absent) && absent.every((name) => typeof name === 'string'))) {
    throw new Unreadable(`${file}: absent must be an array of package names (got ${JSON.stringify(absent)})`)
  }
  return budget as Budget
}

function measure(root: string, output: string) {
  const dir = join(root, output)
  const files = existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }) : []
  const sum = (suffix: string) =>
    files.filter((file) => file.endsWith(suffix)).reduce((total, file) => total + statSync(join(dir, file)).size, 0)
  if (!files.some((file) => file.endsWith('.mjs'))) {
    throw new Unreadable(`${output}: holds no .mjs file; build the site first`)
  }
  return { worker: sum('.mjs'), maps: sum('.mjs.map') }
}

export function checkSiteSize(root: string, site: string): SiteSize {
  try {
    const file = `${site}/size-budget.json`
    const budget = readBudget(root, file)
    const size = measure(root, `${site}/.output/server`)
    const lines: string[] = []
    const { worker, maps } = budget
    if (size.worker > worker.bytes) {
      lines.push(
        `site size: ${site} Worker is ${bytes(size.worker)}, ${bytes(size.worker - worker.bytes)} over its ceiling of ` +
          `${bytes(worker.bytes)} (${file}); Cloudflare takes 64 MiB`,
      )
    }
    if (size.maps > maps.bytes) {
      lines.push(
        `site size: ${site} source maps are ${bytes(size.maps)}, ${bytes(size.maps - maps.bytes)} over their ceiling of ` +
          `${bytes(maps.bytes)} (${file}); Cloudflare takes 60 MiB of maps and the build leaves a larger set out of the upload`,
      )
    }
    if (budget.absent?.length) {
      const statsFile = `${site}/.hamur/analyze/stats.json`
      const stats = readJson(root, statsFile, '; build the site with --analyze=json') as AnalyzeStats | null
      if (!stats?.server) throw new Unreadable(`${statsFile}: holds no server bundle`)
      for (const held of heldPackages(stats.server, budget.absent, resolve(root, site), root)) {
        lines.push(
          `site size: ${site}'s server bundle holds ${held.name} (${kib(held.bytes)}): ${held.chain.join(' → ')}`,
        )
      }
    }
    if (lines.length) return { code: 1, lines }
    return {
      code: 0,
      lines: [
        `site size: Worker ${bytes(size.worker)} of ${bytes(worker.bytes)}, maps ${bytes(size.maps)} of ${bytes(maps.bytes)}`,
      ],
    }
  } catch (error) {
    if (!(error instanceof Unreadable)) throw error
    return { code: 2, lines: [error.message] }
  }
}

if (import.meta.main) {
  const at = process.argv.indexOf('--site')
  const site = (at === -1 ? undefined : process.argv[at + 1]) ?? 'apps/ui'
  const { code, lines } = checkSiteSize(resolve(import.meta.dirname, '../..'), site)
  for (const line of lines) (code === 0 ? console.log : console.error)(line)
  process.exitCode = code
}
