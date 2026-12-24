/**
 * Bundles the entries of a built package that call something at their top level (`enableActions()`)
 * with Rolldown, as an app that imports them does, and names those whose call the bundle lost: a
 * module that only re-exports others is skipped under `sideEffects: false`, its own calls with it.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { Rolldown } from 'tsdown'

type Exports = Record<string, string | Record<string, string>>

const TOP_LEVEL_CALL = /^[\w$.]+\(/m
const CODE = /\.m?jsx?$/

function entryModules(dist: string, exports: Exports): string[] {
  const targets = Object.values(exports).flatMap((value) =>
    typeof value === 'string'
      ? [value]
      : Object.entries(value).flatMap(([condition, path]) => (condition === 'types' ? [] : [path])),
  )
  const files = targets.flatMap((target) => {
    if (!target.includes('*')) return [resolve(dist, target)]
    const [before, after] = target.split('*')
    return readdirSync(resolve(dist, before)).map((name) => resolve(dist, before, name + after))
  })
  return [...new Set(files)].filter((file) => CODE.test(file) && existsSync(file))
}

async function bundleOf(dist: string, entry: string, names: string) {
  const bundle = await Rolldown.rolldown({
    input: 'entry',
    logLevel: 'silent',
    transform: { jsx: 'preserve' },
    shimMissingExports: true,
    external: (id) => id !== 'entry' && !id.startsWith('.') && !id.startsWith(dist),
    plugins: [
      {
        name: 'entry',
        resolveId: (id) => (id === 'entry' ? '\0entry' : undefined),
        load: (id) => {
          if (id === '\0entry') return `export ${names} from ${JSON.stringify(entry)}`
          return id.endsWith('.svelte') ? 'export default {}' : undefined
        },
      },
    ],
  })
  try {
    const { output } = await bundle.generate({ format: 'esm' })
    return output[0]
  } finally {
    await bundle.close()
  }
}

/**
 * The first name whose import alone loses the calls; another export of the entry can keep them. A
 * name that comes from another package renders no module here, and has none to lose.
 */
async function losingName(dist: string, entry: string): Promise<string | undefined> {
  const { exports } = await bundleOf(dist, entry, '*')
  for (const name of exports) {
    const { modules } = await bundleOf(dist, entry, `{ ${name} }`)
    const kept = Object.values(modules).some((module) => module.code)
    if (kept && !modules[entry]?.code) return name
  }
  return undefined
}

export async function droppedEntries(dist: string, exports: Exports): Promise<string[]> {
  const dropped: string[] = []
  for (const entry of entryModules(dist, exports)) {
    if (!TOP_LEVEL_CALL.test(readFileSync(entry, 'utf8'))) continue
    const name = await losingName(dist, entry)
    if (name) dropped.push(`${relative(dist, entry)} (import { ${name} })`)
  }
  return dropped
}
