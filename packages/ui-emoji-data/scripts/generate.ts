import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { groupLabels } from './group-labels'
import { type Annotation, buildBase, buildProbes, buildText, parseAnnotations, parseEmojiTest } from './parse'
import { cldrSource, EMOJI_TEST, EMOJI_VERSION, LOCALES, type Source } from './sources'

const ROOT = resolve(import.meta.dirname, '..')
const CACHE = join(ROOT, '.cache')
export const OUT = join(ROOT, 'src/data')
export const REPORT = join(CACHE, 'report.json')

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

const loaded = new Map<string, Promise<Map<string, Annotation>>>()

function annotationsOf(id: string): Promise<Map<string, Annotation>> {
  let promise = loaded.get(id)
  if (!promise) {
    const { file } = LOCALES.find((locale) => locale.id === id)!
    const base = cldrSource('annotations', file)!
    const derived = cldrSource('annotationsDerived', file)
    promise = Promise.all([fetchSource(base), derived ? fetchSource(derived) : Promise.resolve('')]).then(
      ([baseXml, derivedXml]) => parseAnnotations(derivedXml, parseAnnotations(baseXml)),
    )
    loaded.set(id, promise)
  }
  return promise
}

async function inPool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) await work(items[next++])
    }),
  )
}

export interface LocaleReport {
  id: string
  emojis: number
  fallbacks: number
  translatedGroups: boolean
}

export async function generate(): Promise<LocaleReport[]> {
  const entries = parseEmojiTest(await fetchSource(EMOJI_TEST))
  const { rows, groups, droppedMixedTone } = buildBase(entries)
  const english = await annotationsOf('en')

  await rm(OUT, { recursive: true, force: true })
  await mkdir(OUT, { recursive: true })

  const emojiLines = rows.map((row) => {
    const skins = row.skins ? `, ${JSON.stringify(row.skins)}` : ''
    return `  [${JSON.stringify(row.emoji)}, ${groups.indexOf(row.group)}, ${row.version}${skins}],`
  })
  await writeFile(
    join(OUT, 'base.ts'),
    `import type { EmojiBaseRow } from '../types'\n\nexport const version = ${EMOJI_VERSION}\n\nexport const groups = ${JSON.stringify(groups)}\n\nexport const emojis: EmojiBaseRow[] = [\n${emojiLines.join('\n')}\n]\n`,
  )

  const reports: LocaleReport[] = []
  await inPool(LOCALES, 8, async ({ id, parent }) => {
    const chain: Map<string, Annotation>[] = [await annotationsOf(id)]
    for (let next = parent; next; next = LOCALES.find((locale) => locale.id === next)!.parent) {
      chain.push(await annotationsOf(next))
    }
    const { names, tags, fallbacks } = buildText(rows, chain, english)
    const { labels, translated } = groupLabels(id, parent)
    const source = `import { create } from '../create'\n\nexport default create(\n  ${JSON.stringify(id)},\n  ${JSON.stringify(labels)},\n  [\n${names.map((name) => `    ${JSON.stringify(name)},`).join('\n')}\n  ],\n  [\n${tags.map((tag) => `    ${JSON.stringify(tag)},`).join('\n')}\n  ],\n)\n`
    await writeFile(join(OUT, `${id}.ts`), source)
    reports.push({ id, emojis: rows.length, fallbacks, translatedGroups: translated })
    loaded.delete(id)
  })
  reports.sort((a, b) => b.fallbacks - a.fallbacks)

  const probes = buildProbes(entries)
  await writeFile(
    join(OUT, 'probes.ts'),
    `import type { EmojiProbes } from '../types'\n\nconst probes: EmojiProbes = ${JSON.stringify(probes, null, 2)}\n\nexport default probes\n`,
  )
  await writeFile(REPORT, `${JSON.stringify(reports, null, 2)}\n`)

  console.log(`${rows.length} emojis, ${droppedMixedTone} mixed-tone sequences left out, ${LOCALES.length} locales`)
  for (const { id, fallbacks, emojis } of reports) {
    const share = fallbacks / emojis
    if (share > 0.2) console.log(`${id}: ${Math.round(share * 100)}% of the names come from English`)
  }
  return reports
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate()
