import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { GROUP_IDS } from './group-labels'
import {
  type Annotation,
  buildBase,
  buildLabels,
  buildProbes,
  buildText,
  capitalize,
  localeChain,
  parseAnnotations,
  parseCharacterLabels,
  parseEmojiTest,
  parseParentLocales,
} from './parse'
import { cldrSource, EMOJI_TEST, EMOJI_VERSION, LOCALES, type Source } from './sources'

const ROOT = resolve(import.meta.dirname, '..')
const CACHE = join(ROOT, '.cache')
export const OUT = join(ROOT, 'src/data')
export const REPORT = join(CACHE, 'report.json')

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

const RETRY_DELAYS = [1000, 4000, 15000]

async function download(url: string): Promise<Uint8Array> {
  for (let attempt = 0; ; attempt++) {
    let failure: unknown
    try {
      const response = await fetch(url)
      if (response.ok) return new Uint8Array(await response.arrayBuffer())
      failure = new Error(`${url}: ${response.status}`)
      if (response.status < 500 && response.status !== 429) attempt = RETRY_DELAYS.length
    } catch (error) {
      failure = error
    }
    if (attempt >= RETRY_DELAYS.length) throw failure
    await delay(RETRY_DELAYS[attempt])
  }
}

async function fetchSource(source: Source): Promise<string> {
  const file = join(CACHE, `${sha256(Buffer.from(source.url)).slice(0, 16)}-${source.url.split('/').pop()}`)
  if (existsSync(file)) {
    const cached = await readFile(file)
    if (sha256(cached) === source.sha256) return cached.toString('utf8')
  }
  const bytes = await download(source.url)
  const actual = sha256(bytes)
  if (actual !== source.sha256) {
    throw new Error(`${source.url}: sha256 is ${actual}, the pinned one is ${source.sha256}`)
  }
  await mkdir(CACHE, { recursive: true })
  await writeFile(file, bytes)
  return Buffer.from(bytes).toString('utf8')
}

const annotations = new Map<string, Promise<Map<string, Annotation>>>()
const characterLabels = new Map<string, Promise<Map<string, string>>>()

function annotationsOf(code: string): Promise<Map<string, Annotation>> {
  let promise = annotations.get(code)
  if (!promise) {
    const base = cldrSource('annotations', code)
    const derived = cldrSource('annotationsDerived', code)
    promise = Promise.all([base ? fetchSource(base) : '', derived ? fetchSource(derived) : '']).then(
      ([baseXml, derivedXml]) => parseAnnotations(derivedXml, parseAnnotations(baseXml)),
    )
    annotations.set(code, promise)
  }
  return promise
}

function labelsOf(code: string): Promise<Map<string, string>> {
  let promise = characterLabels.get(code)
  if (!promise) {
    const main = cldrSource('main', code)
    promise = (main ? fetchSource(main) : Promise.resolve('')).then((xml) => parseCharacterLabels(xml))
    characterLabels.set(code, promise)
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
  nativeLabels: number
}

export async function generate(): Promise<LocaleReport[]> {
  const entries = parseEmojiTest(await fetchSource(EMOJI_TEST))
  const { rows, groups, droppedMixedTone } = buildBase(entries)
  const parents = parseParentLocales(await fetchSource(cldrSource('supplemental', 'supplementalData')!))
  const english = await annotationsOf('en')
  const root = await labelsOf('root')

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
  await inPool(LOCALES, 8, async ({ id, file }) => {
    const codes = localeChain(file, parents)
    const chain = await Promise.all(codes.filter((code) => code !== 'root').map(annotationsOf))
    const { names, tags, fallbacks } = buildText(rows, chain, english)
    const { labels, native } = buildLabels(await Promise.all(codes.filter((code) => code !== 'root').map(labelsOf)), root)
    const source = `import { create } from '../create'\n\nexport default create(\n  ${JSON.stringify(id)},\n  ${JSON.stringify(labels.map((label) => capitalize(label, id)))},\n  [\n${names.map((name) => `    ${JSON.stringify(name)},`).join('\n')}\n  ],\n  [\n${tags.map((tag) => `    ${JSON.stringify(tag)},`).join('\n')}\n  ],\n)\n`
    await writeFile(join(OUT, `${id}.ts`), source)
    reports.push({ id, emojis: rows.length, fallbacks, nativeLabels: native })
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
  const complete = reports.filter((report) => report.nativeLabels === GROUP_IDS.length).length
  console.log(`${complete} of ${reports.length} locales have a native label for every group`)
  return reports
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate()
