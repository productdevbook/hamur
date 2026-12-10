import { createHash } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LOCALES } from './sources'

const CLDR = 'https://raw.githubusercontent.com/unicode-org/cldr/release-49/common'

async function hash(kind: string, file: string): Promise<string | undefined> {
  const response = await fetch(`${CLDR}/${kind}/${file}.xml`)
  if (response.status === 404) return undefined
  if (!response.ok) throw new Error(`${kind}/${file}: ${response.status}`)
  return createHash('sha256').update(new Uint8Array(await response.arrayBuffer())).digest('hex')
}

const pins: Record<string, string> = {}
const jobs = LOCALES.flatMap(({ file }) => ['annotations', 'annotationsDerived'].map((kind) => [kind, file] as const))
for (let at = 0; at < jobs.length; at += 12) {
  await Promise.all(
    jobs.slice(at, at + 12).map(async ([kind, file]) => {
      const sha256 = await hash(kind, file)
      if (sha256) pins[`${kind}/${file}`] = sha256
    }),
  )
}
const sorted = Object.fromEntries(Object.entries(pins).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(join(import.meta.dirname, 'cldr-pins.json'), `${JSON.stringify(sorted, null, 2)}\n`)
console.log(`${Object.keys(sorted).length} pins`)
