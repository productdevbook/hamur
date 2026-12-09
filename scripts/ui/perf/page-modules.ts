/**
 * Where a page-size entry's bytes go: the minified bytes of each module of the build of a set
 * (`page-size.ts`'s sets), grouped into buckets by path, largest first.
 *
 *   bun scripts/ui/perf/page-modules.ts <column>,... <set>,... [--modules <min bytes>]
 *     [--grep <text>,...] [--dump <module path>,...]
 *
 * `--grep` prints whether the output holds each text, with the code around its first match;
 * `--dump` prints a module's code from the output.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PAGE_SETS } from './page-sets'
import type { Plugin } from 'vite'
import { bundle, columns, EXTERNAL, moduleSizes } from './size'

const DIR = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(DIR, '../../..')
const OUT = resolve(DIR, '.size/page-modules')

const [columnArg = 'next-react,vue', setArg = 'dialog,page'] = process.argv.slice(2)
const modulesIndex = process.argv.indexOf('--modules')
const threshold = modulesIndex === -1 ? Infinity : Number(process.argv[modulesIndex + 1])
const grepIndex = process.argv.indexOf('--grep')
const needles = grepIndex === -1 ? [] : process.argv[grepIndex + 1].split(',')
const dumpIndex = process.argv.indexOf('--dump')
const dumps = dumpIndex === -1 ? [] : process.argv[dumpIndex + 1].split(',')

const clean = (id: string) => relative(ROOT, id.replace(/^\0/, '').replace(/\?.*$/, ''))

function bucket(id: string) {
  const path = clean(id)
  const pkg = path.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)
  if (pkg) return `npm:${pkg[1]}`
  const m = path.match(/^packages\/ui-([^/]+)\/src\/(.*)$/)
  if (!m) return path
  const [, dir, rest] = m
  const name = dir === 'react' ? 'react-next' : dir
  const parts = rest.split('/')
  if (parts.length === 1) return `${name}/${parts[0].replace(/\.(tsx?|svelte|vue)$/, '')}`
  return `${name}/${parts[0]}`
}

const selected = columns.filter((c) => columnArg.split(',').includes(c.id))
rmSync(OUT, { recursive: true, force: true })
const jobs: { column: (typeof selected)[number]; set: string; file: string }[] = []
for (const column of selected) {
  const dir = resolve(OUT, column.id)
  mkdirSync(dir, { recursive: true })
  for (const set of setArg.split(',')) {
    const file = resolve(dir, `${set}.ts`)
    writeFileSync(file, PAGE_SETS[set].map((c) => `export * from '${column.pkg}/${c}'\n`).join(''))
    jobs.push({ column, set, file })
  }
}
/** Each module's importers in the module graph, to read why a module is in a build. */
let importers = new Map<string, readonly string[]>()
const graph: Plugin = {
  name: 'page-modules-graph',
  generateBundle() {
    importers = new Map()
    for (const id of this.getModuleIds()) importers.set(id, this.getModuleInfo(id)?.importers ?? [])
  },
}

for (const { column, set, file } of jobs) {
  const chunks = await bundle(
    [...column.plugins(), graph],
    { [set]: file },
    resolve(OUT, 'out'),
    EXTERNAL,
  )
  const sizes = moduleSizes(chunks)
  const buckets = new Map<string, number>()
  let total = 0
  for (const [id, size] of sizes) {
    buckets.set(bucket(id), (buckets.get(bucket(id)) ?? 0) + size.min)
    total += size.min
  }
  console.log(`== ${column.id} · ${set}: ${Math.round(total)} B min`)
  for (const path of dumps) {
    const code = chunks.map((c) => c.code).join('\n')
    const start = code.indexOf(`// ${path}\n`)
    const end = code.indexOf('\n//', start + 1)
    console.log(`D ${column.id} ${set} ${path}\n${start === -1 ? '' : code.slice(start, end)}`)
  }
  for (const needle of needles) {
    const code = chunks.map((c) => c.code).join('\n')
    const at = code.indexOf(needle)
    const around = at === -1 ? '' : JSON.stringify(code.slice(Math.max(0, at - 120), at + 120))
    console.log(`G ${column.id} ${set} ${needle}: ${at !== -1} ${around}`)
  }
  for (const [name, min] of [...buckets].toSorted((a, b) => b[1] - a[1])) {
    if (min >= 300) console.log(`B ${column.id} ${set} ${Math.round(min)} ${name}`)
  }
  for (const [id, size] of [...sizes].toSorted((a, b) => b[1].min - a[1].min)) {
    if (size.min < threshold) continue
    const by = (importers.get(id) ?? []).filter((i) => sizes.has(i)).map(clean)
    console.log(`M ${column.id} ${set} ${Math.round(size.min)} ${clean(id)} <- ${by.join(' ')}`)
  }
}
