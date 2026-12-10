import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { localeChain, parseParentLocales } from './parse'
import { type Kind, LOCALES } from './sources'

const CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common'

async function fetchBytes(kind: Kind, file: string): Promise<Uint8Array | undefined> {
  const response = await fetch(`${CLDR}/${kind}/${file}.xml`)
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`${kind}/${file}: ${response.status}`)
  return new Uint8Array(await response.arrayBuffer())
}

const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

const pins: Record<string, string> = {}
const supplemental = (await fetchBytes('supplemental', 'supplementalData'))!
pins['supplemental/supplementalData'] = hash(supplemental)
const parents = parseParentLocales(new TextDecoder().decode(supplemental))

const codes = new Set(LOCALES.flatMap(({ file }) => localeChain(file, parents)))
const jobs = [...codes].flatMap((code) =>
  code === 'root'
    ? [['main', code] as const]
    : (['annotations', 'annotationsDerived', 'main'] as const).map((kind) => [kind, code] as const),
)
for (let at = 0; at < jobs.length; at += 12) {
  await Promise.all(
    jobs.slice(at, at + 12).map(async ([kind, file]) => {
      const bytes = await fetchBytes(kind, file)
      if (bytes) pins[`${kind}/${file}`] = hash(bytes)
    }),
  )
}
const sorted = Object.fromEntries(Object.entries(pins).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(join(import.meta.dirname, 'cldr-pins.json'), `${JSON.stringify(sorted, null, 2)}\n`)
console.log(`${Object.keys(sorted).length} pins`)
