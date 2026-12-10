import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildLocale, buildProbes, parseAnnotations, parseEmojiTest } from './parse'
import { cldrSource, EMOJI_TEST, LOCALES, type Source } from './sources'

const ROOT = resolve(import.meta.dirname, '..')
const CACHE = join(ROOT, '.cache')
export const OUT = join(ROOT, 'src/data')

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

async function fetchSource(source: Source): Promise<string> {
  const file = join(CACHE, `${sha256(Buffer.from(source.url)).slice(0, 16)}-${source.url.split('/').pop()}`)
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

async function annotationsOf(locale: (typeof LOCALES)[number]) {
  const [base, derived] = await Promise.all([
    fetchSource(cldrSource('annotations', locale)),
    fetchSource(cldrSource('annotationsDerived', locale)),
  ])
  return parseAnnotations(derived, parseAnnotations(base))
}

export async function generate(): Promise<void> {
  const entries = parseEmojiTest(await fetchSource(EMOJI_TEST))
  const annotations = new Map(await Promise.all(LOCALES.map(async (locale) => [locale, await annotationsOf(locale)] as const)))
  const english = annotations.get('en')!

  await mkdir(OUT, { recursive: true })
  for (const locale of LOCALES) {
    const { data, droppedMixedTone, fallbacks } = buildLocale(locale, entries, annotations.get(locale)!, english)
    const lines = data.emojis.map((emoji) => `    ${JSON.stringify(emoji)}`).join(',\n')
    const head = `  locale: ${JSON.stringify(data.locale)},\n  version: ${data.version},\n  groups: ${JSON.stringify(data.groups)},`
    const source = `import type { EmojiData } from '../types'\n\nconst data: EmojiData = {\n${head}\n  emojis: [\n${lines},\n  ],\n}\n\nexport default data\n`
    await writeFile(join(OUT, `${locale}.ts`), source)
    console.log(`${locale}: ${data.emojis.length} emojis, ${fallbacks} named from English, ${droppedMixedTone} mixed-tone sequences left out`)
  }

  const probes = buildProbes(entries)
  await writeFile(
    join(OUT, 'probes.ts'),
    `import type { EmojiProbes } from '../types'\n\nconst probes: EmojiProbes = ${JSON.stringify(probes, null, 2)}\n\nexport default probes\n`,
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate()
