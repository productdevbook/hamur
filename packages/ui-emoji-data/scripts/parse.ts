import type { EmojiData, EmojiEntry, EmojiProbes, EmojiSkinTone } from '../src/types'
import { GROUP_IDS, GROUP_LABELS } from './group-labels'
import { EMOJI_VERSION, type LOCALES } from './sources'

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

const ANNOTATION = /<annotation\s+cp="([^"]*)"([^>]*)>([^<]*)<\/annotation>/g

export function stripVariationSelector(text: string): string {
  return text.replaceAll('️', '')
}

export function parseAnnotations(xml: string, into: Map<string, Annotation> = new Map()): Map<string, Annotation> {
  for (const match of xml.matchAll(ANNOTATION)) {
    const cp = decode(match[1])
    const value = decode(match[3]).trim()
    const entry = into.get(cp) ?? {}
    if (/\btype="tts"/.test(match[2])) entry.name = value
    else entry.tags = value.split('|').map((tag) => tag.trim()).filter(Boolean)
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

export interface BuildResult {
  data: EmojiData
  droppedMixedTone: number
  fallbacks: number
}

export function buildLocale(
  locale: (typeof LOCALES)[number],
  entries: TestEntry[],
  annotations: Map<string, Annotation>,
  english: Map<string, Annotation>,
): BuildResult {
  const kept = entries.filter((entry) => entry.status === 'fully-qualified' && entry.group !== 'Component')
  const baseKeys = new Set(kept.filter((entry) => tonesOf(entry).length === 0).map((entry) => sequenceKey(entry.codePoints)))

  const emojis: EmojiEntry[] = []
  const bySequence = new Map<string, EmojiEntry>()
  const skinned: { base: string; tone: EmojiSkinTone; emoji: string }[] = []
  let droppedMixedTone = 0
  let fallbacks = 0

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
    const key = stripVariationSelector(entry.emoji)
    const own = annotations.get(key)
    const fallback = english.get(key)
    if (!own?.name) fallbacks++
    const out: EmojiEntry = {
      emoji: entry.emoji,
      name: own?.name ?? fallback?.name ?? entry.name,
      group: groupId(entry.group),
      version: entry.version,
    }
    const tags = own?.name ? own.tags : fallback?.tags
    if (tags && tags.length > 0) out.tags = tags
    emojis.push(out)
    bySequence.set(sequenceKey(entry.codePoints), out)
  }

  for (const { base, tone, emoji } of skinned) {
    const target = bySequence.get(base)!
    target.skins ??= {}
    target.skins[tone] = emoji
  }

  for (const entry of emojis) {
    if (entry.skins) {
      const ordered: NonNullable<EmojiEntry['skins']> = {}
      for (const tone of TONE_ORDER) if (entry.skins[tone]) ordered[tone] = entry.skins[tone]
      entry.skins = ordered
    }
  }

  const labels = GROUP_LABELS[locale]
  return {
    data: {
      locale,
      version: EMOJI_VERSION,
      groups: GROUP_IDS.map((id, index) => ({ id, label: labels[index] })),
      emojis,
    },
    droppedMixedTone,
    fallbacks,
  }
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
