import type { EmojiProbes, EmojiSkinTone } from '../src/types'
import { GROUP_IDS, GROUP_TYPES } from './group-labels'

export interface TestEntry {
  codePoints: string[]
  emoji: string
  status: string
  version: number
  name: string
  group: string
  subgroup: string
}

export interface Annotation {
  name?: string
  tags?: string[]
}

const TONE_CODE_POINTS: Record<string, EmojiSkinTone> = {
  '1F3FB': 'light',
  '1F3FC': 'medium-light',
  '1F3FD': 'medium',
  '1F3FE': 'medium-dark',
  '1F3FF': 'dark',
}

const TONE_ORDER: EmojiSkinTone[] = ['light', 'medium-light', 'medium', 'medium-dark', 'dark']

const LINE = /^([0-9A-F]+(?: [0-9A-F]+)*)\s*;\s*([a-z-]+)\s*#\s*\S+\s+E(\d+\.\d+)\s+(.+)$/

export function parseEmojiTest(text: string): TestEntry[] {
  const entries: TestEntry[] = []
  let group = ''
  let subgroup = ''
  for (const line of text.split('\n')) {
    if (line.startsWith('# group: ')) group = line.slice('# group: '.length).trim()
    else if (line.startsWith('# subgroup: ')) subgroup = line.slice('# subgroup: '.length).trim()
    if (line.startsWith('#')) continue
    const match = LINE.exec(line)
    if (!match) continue
    const codePoints = match[1].split(' ')
    entries.push({
      codePoints,
      emoji: String.fromCodePoint(...codePoints.map((hex) => parseInt(hex, 16))),
      status: match[2],
      version: Number(match[3]),
      name: match[4].trim(),
      group,
      subgroup,
    })
  }
  return entries
}

const ENTITY = /&(amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#\d+);/g
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replace(ENTITY, (_match, entity: string) => {
    if (entity[0] !== '#') return NAMED[entity]
    const code = entity[1] === 'x' ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10)
    return String.fromCodePoint(code)
  })
}

const INHERIT = '\u2191\u2191\u2191'
const EMPTY = '\u2205\u2205\u2205'

const ANNOTATION = /<annotation\s+cp="([^"]*)"([^>]*)>([^<]*)<\/annotation>/g

export function stripVariationSelector(text: string): string {
  return text.replaceAll('️', '')
}

export function parseAnnotations(xml: string, into: Map<string, Annotation> = new Map()): Map<string, Annotation> {
  for (const match of xml.matchAll(ANNOTATION)) {
    const cp = decode(match[1])
    const value = decode(match[3]).trim()
    if (value === INHERIT) continue
    const empty = value === EMPTY
    const entry = into.get(cp) ?? {}
    if (/\btype="tts"/.test(match[2])) entry.name = empty ? '' : value
    else entry.tags = empty ? [] : value.split('|').map((tag) => tag.trim()).filter(Boolean)
    into.set(cp, entry)
  }
  return into
}

export function groupId(name: string): string {
  return name.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '')
}

function tonesOf(entry: TestEntry): EmojiSkinTone[] {
  return entry.codePoints.filter((hex) => hex in TONE_CODE_POINTS).map((hex) => TONE_CODE_POINTS[hex])
}

function sequenceKey(codePoints: string[]): string {
  return codePoints.filter((hex) => hex !== 'FE0F').join(' ')
}

function withoutTones(entry: TestEntry): string {
  return sequenceKey(entry.codePoints.filter((hex) => !(hex in TONE_CODE_POINTS)))
}

export interface BaseRow {
  emoji: string
  key: string
  group: string
  version: number
  name: string
  skins?: string[]
}

export interface BaseResult {
  rows: BaseRow[]
  groups: string[]
  droppedMixedTone: number
}

export function buildBase(entries: TestEntry[]): BaseResult {
  const kept = entries.filter((entry) => entry.status === 'fully-qualified' && entry.group !== 'Component')
  const baseKeys = new Set(kept.filter((entry) => tonesOf(entry).length === 0).map((entry) => sequenceKey(entry.codePoints)))

  const rows: BaseRow[] = []
  const bySequence = new Map<string, BaseRow>()
  const skinned: { base: string; tone: EmojiSkinTone; emoji: string }[] = []
  let droppedMixedTone = 0

  for (const entry of kept) {
    const tones = new Set(tonesOf(entry))
    if (tones.size > 1) {
      droppedMixedTone++
      continue
    }
    const base = withoutTones(entry)
    if (tones.size === 1 && baseKeys.has(base)) {
      skinned.push({ base, tone: [...tones][0], emoji: entry.emoji })
      continue
    }
    const row: BaseRow = {
      emoji: entry.emoji,
      key: stripVariationSelector(entry.emoji),
      group: groupId(entry.group),
      version: entry.version,
      name: entry.name,
    }
    rows.push(row)
    bySequence.set(sequenceKey(entry.codePoints), row)
  }

  for (const { base, tone, emoji } of skinned) {
    const target = bySequence.get(base)!
    target.skins ??= ['', '', '', '', '']
    target.skins[TONE_ORDER.indexOf(tone)] = emoji
  }

  const groups = [...new Set(rows.map((row) => row.group))]
  return { rows, groups, droppedMixedTone }
}

export interface Text {
  names: string[]
  tags: string[]
  fallbacks: number
}

export function buildText(rows: BaseRow[], chain: Map<string, Annotation>[], english: Map<string, Annotation>): Text {
  const names: string[] = []
  const tags: string[] = []
  let fallbacks = 0
  for (const row of rows) {
    const name = resolve(chain, row.key, 'name')
    if (name) {
      names.push(name)
      tags.push((resolve(chain, row.key, 'tags') ?? []).join('|'))
      continue
    }
    fallbacks++
    names.push(english.get(row.key)?.name || row.name)
    tags.push((english.get(row.key)?.tags ?? []).join('|'))
  }
  return { names, tags, fallbacks }
}

function resolve(chain: Map<string, Annotation>[], key: string, field: 'name'): string | undefined
function resolve(chain: Map<string, Annotation>[], key: string, field: 'tags'): string[] | undefined
function resolve(chain: Map<string, Annotation>[], key: string, field: 'name' | 'tags') {
  for (const map of chain) {
    const value = map.get(key)?.[field]
    if (value !== undefined) return value
  }
  return undefined
}

export function buildProbes(entries: TestEntry[]): EmojiProbes {
  const candidates = entries.filter(
    (entry) => entry.status === 'fully-qualified' && entry.group !== 'Component' && tonesOf(entry).length === 0,
  )
  const first = new Map<number, TestEntry>()
  for (const entry of candidates) {
    const current = first.get(entry.version)
    if (!current || (current.codePoints.includes('200D') && !entry.codePoints.includes('200D'))) {
      first.set(entry.version, entry)
    }
  }
  const flag = candidates.find((entry) => entry.subgroup === 'country-flag')
  if (!flag) throw new Error('emoji-test.txt has no country-flag subgroup')
  return {
    flag: flag.emoji,
    versions: [...first.entries()].sort((a, b) => a[0] - b[0]).map(([version, entry]) => ({ version, emoji: entry.emoji })),
  }
}

export function parseParentLocales(xml: string): Map<string, string> {
  const parents = new Map<string, string>()
  const block = /<parentLocales>([\s\S]*?)<\/parentLocales>/.exec(xml)
  if (!block) throw new Error('supplementalData.xml has no default parentLocales block')
  for (const match of block[1].matchAll(/<parentLocale\s+parent="([^"]+)"[^>]*\slocales="([^"]+)"/g)) {
    for (const locale of match[2].split(/\s+/)) parents.set(locale, match[1])
  }
  return parents
}

export function localeChain(code: string, parents: Map<string, string>): string[] {
  const chain = [code]
  for (let current = code; current !== 'root'; ) {
    const truncated = current.includes('_') ? current.slice(0, current.lastIndexOf('_')) : 'root'
    current = parents.get(current) ?? truncated
    chain.push(current)
  }
  return chain
}

export function parseCharacterLabels(xml: string, into: Map<string, string> = new Map()): Map<string, string> {
  const block = /<characterLabels>([\s\S]*?)<\/characterLabels>/.exec(xml)
  if (!block) return into
  for (const match of block[1].matchAll(/<characterLabel\s+type="([^"]+)"([^>]*)>([^<]*)<\/characterLabel>/g)) {
    if (/\balt=/.test(match[2])) continue
    const value = decode(match[3]).trim()
    if (value === INHERIT) continue
    into.set(match[1], value === EMPTY ? '' : value)
  }
  return into
}

export interface Labels {
  labels: string[]
  native: number
}

export function buildLabels(chain: Map<string, string>[], root: Map<string, string>): Labels {
  let native = 0
  const labels = GROUP_IDS.map((id) => {
    const type = GROUP_TYPES[id]
    for (const map of chain) {
      const value = map.get(type)
      if (value) {
        native++
        return value
      }
    }
    const value = root.get(type)
    if (!value) throw new Error(`CLDR root has no character label ${type}`)
    return value
  })
  return { labels, native }
}

export function capitalize(label: string, locale: string): string {
  const first = label.codePointAt(0)
  if (first === undefined) return label
  const head = String.fromCodePoint(first)
  return head.toLocaleUpperCase(locale) + label.slice(head.length)
}
