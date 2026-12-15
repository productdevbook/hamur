import type { PhoneMetadata, PhoneNumberFormat, PhoneRegion } from '../src/types'

const TYPES = [
  'fixedLine',
  'mobile',
  'pager',
  'tollFree',
  'premiumRate',
  'sharedCost',
  'personalNumber',
  'voip',
  'uan',
  'voicemail',
] as const

const squash = (text: string) => (/\n/.test(text) ? text.replace(/\s+/g, '') : text.trim())

function decode(text: string) {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function attributes(tag: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const match of tag.matchAll(/([A-Za-z]+)="([^"]*)"/g))
    result[match[1]] = decode(squash(match[2]))
  return result
}

function element(body: string, name: string): string | undefined {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(body)
  return match ? decode(squash(match[1])) : undefined
}

/** `7,[9-11]` → `[7, 9, 10, 11]`. */
export function parseLengths(text: string): number[] {
  const lengths: number[] = []
  for (const part of text.split(',')) {
    const range = /^\[(\d+)-(\d+)\]$/.exec(part)
    if (range) {
      for (let length = Number(range[1]); length <= Number(range[2]); length += 1)
        lengths.push(length)
    } else if (part !== '') lengths.push(Number(part))
  }
  return lengths
}

function stripComments(xml: string) {
  return xml.replace(/<!--[\s\S]*?-->/g, '')
}

/** The national prefix rule with `$NP` and `$FG` resolved, or nothing when it adds no text. */
export function resolvePrefixRule(rule: string | undefined, nationalPrefix: string | undefined) {
  if (rule === undefined) return undefined
  const resolved = rule.replace(/\$NP/g, nationalPrefix ?? '').replace(/\$FG/g, '$1')
  return resolved === '$1' ? undefined : resolved
}

export interface Territory extends PhoneRegion {
  id: string
}

export function parseTerritory(source: string): Territory {
  const open = /<territory\s[^>]*>/.exec(source)![0]
  const attrs = attributes(open)
  const body = source.slice(open.length)
  const territory: Territory = {
    id: attrs.id === '001' ? `+${attrs.countryCode}` : attrs.id,
    callingCode: attrs.countryCode,
  }
  if (attrs.internationalPrefix) territory.internationalPrefix = attrs.internationalPrefix
  if (attrs.nationalPrefix) territory.nationalPrefix = attrs.nationalPrefix
  if (attrs.mainCountryForCode === 'true') territory.main = true
  const lengths = new Set<number>()
  const patterns: string[] = []
  for (const type of TYPES) {
    const desc = new RegExp(`<${type}>([\\s\\S]*?)</${type}>`).exec(body)
    if (!desc) continue
    const possible = /<possibleLengths\s[^>]*>/.exec(desc[1])
    if (possible) {
      for (const length of parseLengths(attributes(possible[0]).national ?? '')) lengths.add(length)
    }
    const pattern = element(desc[1], 'nationalNumberPattern')
    if (pattern && pattern !== 'NA') patterns.push(pattern)
  }
  territory.lengths = [...lengths].sort((a, b) => a - b)
  if (
    attrs.nationalPrefixForParsing &&
    (attrs.nationalPrefixForParsing !== attrs.nationalPrefix || attrs.nationalPrefixTransformRule)
  ) {
    territory.nationalPrefixForParsing = attrs.nationalPrefixForParsing
  }
  if (attrs.nationalPrefixTransformRule) {
    territory.nationalPrefixTransformRule = attrs.nationalPrefixTransformRule
  }
  if (attrs.leadingDigits) territory.leadingDigits = attrs.leadingDigits
  const formats: PhoneNumberFormat[] = []
  for (const match of body.matchAll(/<numberFormat\s[^>]*>[\s\S]*?<\/numberFormat>/g)) {
    const tag = /<numberFormat\s[^>]*>/.exec(match[0])![0]
    const own = attributes(tag)
    const inner = match[0].slice(tag.length)
    const intl = element(inner, 'intlFormat')
    if (intl === 'NA') continue
    const format: PhoneNumberFormat = { pattern: own.pattern, format: element(inner, 'format')! }
    if (intl !== undefined && intl !== format.format) format.intlFormat = intl
    const leading = [...inner.matchAll(/<leadingDigits>([\s\S]*?)<\/leadingDigits>/g)].map(
      (entry) => decode(squash(entry[1])),
    )
    if (leading.length > 0) format.leadingDigits = leading
    const rule = resolvePrefixRule(
      own.nationalPrefixFormattingRule ?? attrs.nationalPrefixFormattingRule,
      attrs.nationalPrefix,
    )
    if (rule) format.nationalPrefixRule = rule
    const optional =
      own.nationalPrefixOptionalWhenFormatting ?? attrs.nationalPrefixOptionalWhenFormatting
    if (optional === 'true') format.nationalPrefixOptional = true
    formats.push(format)
  }
  if (formats.length > 0) territory.formats = formats
  if (patterns.length > 0)
    territory.pattern = patterns.length === 1 ? patterns[0] : patterns.join('|')
  return territory
}

/** Every territory of `PhoneNumberMetadata.xml`, in the file's order. */
export function parseMetadata(xml: string): Territory[] {
  const territories: Territory[] = []
  for (const match of stripComments(xml).matchAll(/<territory\s[\s\S]*?<\/territory>/g)) {
    territories.push(parseTerritory(match[0]))
  }
  return territories
}

/** The territories grouped by calling code, the main region first, the rest in the file's order. */
export function groupByCode(territories: readonly Territory[]): Map<string, Territory[]> {
  const groups = new Map<string, Territory[]>()
  for (const territory of territories) {
    const group = groups.get(territory.callingCode) ?? []
    group.push(territory)
    groups.set(territory.callingCode, group)
  }
  for (const [code, group] of groups) {
    group.sort((a, b) => Number(Boolean(b.main)) - Number(Boolean(a.main)))
    if (group.length > 1 && !group[0].main) throw new Error(`+${code} has no main region`)
  }
  return groups
}

const strip = ({ id: _, ...region }: Territory): PhoneRegion => region

/** A calling code's module: every field of its regions; the pattern only where it tells a region apart. */
export function buildGroup(group: readonly Territory[]): PhoneMetadata {
  const shared = group.length > 1
  const result: PhoneMetadata = {}
  for (const territory of group) {
    const region = strip(territory)
    if (!shared || region.main || region.leadingDigits) delete region.pattern
    result[territory.id] = region
  }
  return result
}

/** The `codes` module: the calling code and the prefixes of every region. */
export function buildCodes(territories: readonly Territory[]): PhoneMetadata {
  const result: PhoneMetadata = {}
  for (const territory of territories) {
    const region: PhoneRegion = { callingCode: territory.callingCode }
    if (territory.internationalPrefix) region.internationalPrefix = territory.internationalPrefix
    if (territory.nationalPrefix) region.nationalPrefix = territory.nationalPrefix
    if (territory.main) region.main = true
    result[territory.id] = region
  }
  return result
}
