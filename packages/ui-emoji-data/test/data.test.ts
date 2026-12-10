import { describe, expect, it } from 'vitest'
import { GROUP_IDS } from '../scripts/group-labels'
import { EMOJI_VERSION, LOCALES } from '../scripts/sources'

const TONES = ['light', 'medium-light', 'medium', 'medium-dark', 'dark']

const NAMES = [...LOCALES, 'probes']
const modules = Object.fromEntries(
  await Promise.all(NAMES.map(async (name) => [name, (await import(`../src/data/${name}.ts`)).default as any])),
)
const load = (name: string) => modules[name]

describe.each(LOCALES.map((locale) => ({ locale })))('$locale', ({ locale }) => {
  const data = load(locale)

  it('declares its locale and the Emoji version', () => {
    expect(data.locale).toBe(locale)
    expect(data.version).toBe(EMOJI_VERSION)
  })

  it('lists the nine groups with a label each', () => {
    expect(data.groups.map((group: any) => group.id)).toEqual(GROUP_IDS)
    for (const group of data.groups) expect(group.label.length).toBeGreaterThan(0)
  })

  it('has one unique emoji per entry, each in a listed group, with a name and a numeric version', () => {
    const emojis = data.emojis.map((entry: any) => entry.emoji)
    expect(new Set(emojis).size).toBe(emojis.length)
    expect(emojis.length).toBeGreaterThan(1800)
    const groups = new Set(GROUP_IDS as readonly string[])
    for (const entry of data.emojis) {
      expect(groups.has(entry.group)).toBe(true)
      expect(entry.name.length).toBeGreaterThan(0)
      expect(entry.version).toBeGreaterThan(0)
      expect(entry.version).toBeLessThanOrEqual(EMOJI_VERSION)
    }
  })

  it('has no shortcodes', () => {
    expect(data.emojis.some((entry: any) => 'shortcodes' in entry)).toBe(false)
  })

  it('keeps skin variants as strings under the five tone keys, none of them a listed emoji', () => {
    const listed = new Set(data.emojis.map((entry: any) => entry.emoji))
    let skinned = 0
    for (const entry of data.emojis) {
      if (!entry.skins) continue
      skinned++
      for (const [tone, emoji] of Object.entries<string>(entry.skins)) {
        expect(TONES).toContain(tone)
        expect(listed.has(emoji)).toBe(false)
      }
    }
    expect(skinned).toBeGreaterThan(300)
  })
})

describe('en', () => {
  const data = load('en')

  it('names a few known emoji', () => {
    const find = (emoji: string) => data.emojis.find((entry: any) => entry.emoji === emoji)
    expect(find('😀')).toMatchObject({ name: 'grinning face', group: 'smileys-emotion', version: 1 })
    expect(find('😀').tags).toContain('smile')
    expect(Object.keys(find('👋').skins)).toEqual(TONES)
    expect(Object.keys(find('👫').skins)).toEqual(TONES)
    expect(find('🇩🇪')).toMatchObject({ name: 'flag: Germany', group: 'flags' })
  })

  it('includes the newest Emoji version', () => {
    expect(data.emojis.some((entry: any) => entry.version === EMOJI_VERSION)).toBe(true)
  })
})

describe('probes', () => {
  const probes = load('probes')

  it('has one emoji per Emoji version, ascending, each taken from the data', () => {
    const versions = probes.versions.map((probe: any) => probe.version)
    expect(versions).toEqual([...versions].sort((a: number, b: number) => a - b))
    expect(versions.at(-1)).toBe(EMOJI_VERSION)
    expect(versions).toContain(0.6)
    const en = load('en')
    for (const probe of probes.versions) {
      const entry = en.emojis.find((e: any) => e.emoji === probe.emoji)
      expect(entry?.version).toBe(probe.version)
    }
  })

  it('has a country flag', () => {
    expect([...probes.flag].length).toBe(2)
    expect(load('en').emojis.find((entry: any) => entry.emoji === probes.flag)?.group).toBe('flags')
  })
})
