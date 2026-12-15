import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import { buildCodes, buildGroup, groupByCode, parseMetadata } from './parse'
import { LIBPHONENUMBER_VERSION, METADATA, type Source } from './sources'

const ROOT = resolve(import.meta.dirname, '..')
const CACHE = join(ROOT, '.cache')
export const OUT = join(ROOT, 'src/data')
export const REPORT = join(CACHE, 'report.json')

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

async function fetchSource(source: Source): Promise<string> {
  const file = join(
    CACHE,
    `${sha256(Buffer.from(source.url)).slice(0, 16)}-${source.url.split('/').pop()}`,
  )
  if (existsSync(file)) {
    const cached = await readFile(file)
    if (sha256(cached) === source.sha256) return cached.toString('utf8')
  }
  const response = await fetch(source.url)
  if (!response.ok) throw new Error(`${source.url}: ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const actual = sha256(bytes)
  if (actual !== source.sha256) {
    throw new Error(`${source.url}: sha256 is ${actual}, the pinned one is ${source.sha256}`)
  }
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, bytes)
  return Buffer.from(bytes).toString('utf8')
}

export interface Size {
  raw: number
  gzip: number
  brotli: number
}

export function measure(text: string): Size {
  const bytes = Buffer.from(text)
  return {
    raw: bytes.length,
    gzip: gzipSync(bytes, { level: 9 }).length,
    brotli: brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length,
  }
}

export interface Report {
  version: string
  regions: number
  callingCodes: number
  nonGeographic: number
  sizes: {
    all: Size
    codes: Size
    medianGroup: Size & { callingCode: string }
    group1: Size
    group44: Size
    groupsSeparately: Size
  }
}

const module = (data: unknown, types: string) =>
  `import type { PhoneMetadata } from '${types}'\n\nconst data: PhoneMetadata = ${JSON.stringify(data, null, 2)}\n\nexport default data\n`

export async function generate(): Promise<Report> {
  const territories = parseMetadata(await fetchSource(METADATA))
  const groups = groupByCode(territories)

  await rm(OUT, { recursive: true, force: true })
  await mkdir(join(OUT, 'groups'), { recursive: true })

  const built = new Map<string, ReturnType<typeof buildGroup>>()
  for (const [code, group] of groups) {
    const data = buildGroup(group)
    built.set(code, data)
    await writeFile(join(OUT, 'groups', `${code}.ts`), module(data, '../../types'))
    for (const territory of group) {
      if (territory.id.startsWith('+')) continue
      await writeFile(
        join(OUT, `${territory.id}.ts`),
        `export { default } from './groups/${code}'\n`,
      )
    }
  }
  const codes = buildCodes(territories)
  await writeFile(join(OUT, 'codes.ts'), module(codes, '../types'))
  const order = [...groups.keys()].sort((a, b) => Number(a) - Number(b))
  await writeFile(
    join(OUT, 'all.ts'),
    `import type { PhoneMetadata } from '../types'\n${order.map((code) => `import g${code} from './groups/${code}'`).join('\n')}\n\nconst data: PhoneMetadata = {\n${order.map((code) => `  ...g${code},`).join('\n')}\n}\n\nexport default data\n`,
  )

  const sized = order.map((code) => ({ code, size: measure(JSON.stringify(built.get(code))) }))
  const byBrotli = [...sized].sort((a, b) => a.size.brotli - b.size.brotli)
  const median = byBrotli[Math.floor(byBrotli.length / 2)]
  const all = Object.assign({}, ...order.map((code) => built.get(code)))
  const sum = (key: keyof Size) => sized.reduce((total, entry) => total + entry.size[key], 0)
  const report: Report = {
    version: LIBPHONENUMBER_VERSION,
    regions: territories.filter((territory) => !territory.id.startsWith('+')).length,
    callingCodes: groups.size,
    nonGeographic: territories.filter((territory) => territory.id.startsWith('+')).length,
    sizes: {
      all: measure(JSON.stringify(all)),
      codes: measure(JSON.stringify(codes)),
      medianGroup: { ...median.size, callingCode: median.code },
      group1: sized.find((entry) => entry.code === '1')!.size,
      group44: sized.find((entry) => entry.code === '44')!.size,
      groupsSeparately: { raw: sum('raw'), gzip: sum('gzip'), brotli: sum('brotli') },
    },
  }
  await mkdir(CACHE, { recursive: true })
  await writeFile(REPORT, `${JSON.stringify(report, null, 2)}\n`)
  console.log(
    `libphonenumber ${report.version}: ${report.regions} regions, ${report.callingCodes} calling codes, ${report.nonGeographic} non-geographic`,
  )
  for (const [name, size] of Object.entries(report.sizes)) {
    console.log(`${name}: ${size.raw} raw, ${size.gzip} gzip, ${size.brotli} brotli`)
  }
  return report
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate()
