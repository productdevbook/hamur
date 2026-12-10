import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { REPORT } from '../scripts/generate'
import { GROUP_IDS } from '../scripts/group-labels'
import { EMOJI_VERSION, LOCALES, MAX_FALLBACK_SHARE } from '../scripts/sources'

const TONES = ['light', 'medium-light', 'medium', 'medium-dark', 'dark']

const modules: Record<string, any> = Object.fromEntries(
  await Promise.all(
    [...LOCALES.map((locale) => locale.id), 'probes'].map(async (name) => [name, (await import(`../src/data/${name}.ts`)).default]),
  ),
)
const base = await import('../src/data/base.ts')
const load = (name: string) => modules[name]

describe('base', () => {
  it('lists the Emoji version, nine groups and one row per emoji', () => {
    expect(base.version).toBe(EMOJI_VERSION)
    expect(base.groups).toEqual(GROUP_IDS)
    expect(base.emojis.length).toBeGreaterThan(1800)
    const emojis = base.emojis.map((row) => row[0])
    expect(new Set(emojis).size).toBe(emojis.length)
  })
})

describe('locales', () => {
  it('ships every locale of the source list', () => {
    expect(LOCALES.length).toBeGreaterThan(100)
  })

  it('leaves no locale mostly untranslated', () => {
    const report: { id: string; emojis: number; fallbacks: number }[] = JSON.parse(readFileSync(REPORT, 'utf8'))
    expect(report.map((row) => row.id).sort()).toEqual(LOCALES.map((locale) => locale.id).sort())
    const over = report.filter((row) => row.fallbacks / row.emojis > MAX_FALLBACK_SHARE).map((row) => row.id)
    expect(over).toEqual([])
  })
})

describe.each(LOCALES.map((locale) => ({ locale: locale.id })))('$locale', ({ locale }) => {
  const data = load(locale)

  it('is a full EmojiData of its own locale and the Emoji version', () => {
    expect(data.locale).toBe(locale)
    expect(data.version).toBe(EMOJI_VERSION)
    expect(data.groups.map((group: any) => group.id)).toEqual(GROUP_IDS)
    for (const group of data.groups) expect(group.label.length).toBeGreaterThan(0)
    expect(data.emojis).toHaveLength(base.emojis.length)
  })

  it('names every emoji, in the order of the base, with a version and a listed group', () => {
    const groups = new Set(GROUP_IDS as readonly string[])
    data.emojis.forEach((entry: any, index: number) => {
      if (entry.emoji !== base.emojis[index][0] || !entry.name || !groups.has(entry.group) || !(entry.version > 0)) {
        throw new Error(`${locale}[${index}] is ${JSON.stringify(entry)}`)
      }
    })
  })

  it('has no shortcodes and skin variants only under the five tone keys', () => {
    expect(data.emojis.some((entry: any) => 'shortcodes' in entry)).toBe(false)
    for (const entry of data.emojis) {
      for (const [tone, emoji] of Object.entries<string>(entry.skins ?? {})) {
        expect(TONES).toContain(tone)
        expect(emoji.length).toBeGreaterThan(0)
      }
    }
  })
})

describe('en', () => {
  const data = load('en')
  const find = (emoji: string) => data.emojis.find((entry: any) => entry.emoji === emoji)

  it('names a few known emoji', () => {
    expect(find('😀')).toMatchObject({ name: 'grinning face', group: 'smileys-emotion', version: 1 })
    expect(find('😀').tags).toContain('smile')
    expect(Object.keys(find('👋').skins)).toEqual(TONES)
    expect(Object.keys(find('👫').skins)).toEqual(TONES)
    expect(find('🇩🇪')).toMatchObject({ name: 'flag: Germany', group: 'flags' })
  })

  it('includes the newest Emoji version', () => {
    expect(data.emojis.some((entry: any) => entry.version === EMOJI_VERSION)).toBe(true)
  })

  it('lists no skin variant as an emoji of its own', () => {
    const listed = new Set(data.emojis.map((entry: any) => entry.emoji))
    for (const entry of data.emojis) {
      for (const emoji of Object.values<string>(entry.skins ?? {})) expect(listed.has(emoji)).toBe(false)
    }
    expect(data.emojis.filter((entry: any) => entry.skins).length).toBeGreaterThan(300)
  })
})

describe('regional variants', () => {
  it('differ from their parent where CLDR does', () => {
    const names = (id: string) => load(id).emojis.map((entry: any) => entry.name).join('\n')
    expect(names('pt-PT')).not.toBe(names('pt'))
    expect(names('es-419')).not.toBe(names('es'))
    expect(names('zh-Hant')).not.toBe(names('zh'))
  })
})

describe('group labels', () => {
  const report: { id: string; nativeLabels: number }[] = JSON.parse(readFileSync(REPORT, 'utf8'))

  it('come from CLDR in the locale itself where it has them', () => {
    expect(load('de').groups[5].label).toBe('Aktivit\u00e4ten')
    expect(load('de').groups[3].label).toBe('Essen & Trinken')
    expect(report.find((row) => row.id === 'de')?.nativeLabels).toBe(GROUP_IDS.length)
  })

  it('start with a capital where the script has case', () => {
    expect(load('en').groups.map((group: any) => group.label)).toEqual([
      'Smiley',
      'Person',
      'Animal or nature',
      'Food & drink',
      'Travel or place',
      'Activity',
      'Object',
      'Symbol',
      'Flags',
    ])
    expect(load('tr').groups[5].label).toBe('Aktivite')
    for (const { id } of LOCALES) {
      for (const { label } of load(id).groups) expect(label.charAt(0)).toBe(label.charAt(0).toLocaleUpperCase(id))
    }
  })

  it('resolve through the parent chain', () => {
    expect(load('pt-PT').groups.map((group: any) => group.label)).toHaveLength(GROUP_IDS.length)
    expect(report.find((row) => row.id === 'zh-Hant-HK')?.nativeLabels).toBeGreaterThan(0)
  })
})

describe('probes', () => {
  const probes = load('probes')

  it('has one emoji per Emoji version, ascending, each taken from the data', () => {
    const versions = probes.versions.map((probe: any) => probe.version)
    expect(versions).toEqual([...versions].sort((a: number, b: number) => a - b))
    expect(versions.at(-1)).toBe(EMOJI_VERSION)
    expect(versions).toContain(0.6)
    for (const probe of probes.versions) {
      const entry = load('en').emojis.find((e: any) => e.emoji === probe.emoji)
      expect(entry?.version).toBe(probe.version)
    }
  })

  it('has a country flag', () => {
    expect([...probes.flag].length).toBe(2)
    expect(load('en').emojis.find((entry: any) => entry.emoji === probes.flag)?.group).toBe('flags')
  })
})
