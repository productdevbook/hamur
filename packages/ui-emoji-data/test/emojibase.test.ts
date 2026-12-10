import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)

interface Emojibase {
  emoji: string
  label: string
  group?: number
  version: number
  skins?: { emoji: string }[]
}

const DIRECTORIES: Record<string, string> = {
  bn: 'bn',
  da: 'da',
  de: 'de',
  en: 'en',
  'en-GB': 'en-gb',
  es: 'es',
  et: 'et',
  fi: 'fi',
  fr: 'fr',
  hi: 'hi',
  hu: 'hu',
  it: 'it',
  ja: 'ja',
  ko: 'ko',
  lt: 'lt',
  ms: 'ms',
  nl: 'nl',
  no: 'nb',
  pl: 'pl',
  pt: 'pt',
  ru: 'ru',
  sv: 'sv',
  th: 'th',
  uk: 'uk',
  vi: 'vi',
  zh: 'zh',
  'zh-Hant': 'zh-hant',
}
const LOCALES = Object.keys(DIRECTORIES)
const loaded: Record<string, any> = Object.fromEntries(
  await Promise.all(LOCALES.map(async (locale) => [locale, (await import(`../src/data/${locale}.ts`)).default])),
)
const MIN_NAME_AGREEMENT = 0.9

describe.each(LOCALES.map((locale) => ({ locale })))('against emojibase-data: $locale', ({ locale }) => {
  const ours = loaded[locale]
  const theirs: Emojibase[] = JSON.parse(readFileSync(require.resolve(`emojibase-data/${DIRECTORIES[locale]}/data.json`), 'utf8'))
  const byEmoji = new Map(theirs.map((entry) => [entry.emoji, entry]))

  it('lists the same emoji as emojibase, except what is newer than its data', () => {
    const missing = ours.emojis.filter((entry: any) => !byEmoji.has(entry.emoji) && entry.version <= 17)
    expect(missing.map((entry: any) => entry.emoji)).toEqual([])
  })

  it('gives the same Emoji version for each emoji', () => {
    const differing = ours.emojis.filter((entry: any) => {
      const other = byEmoji.get(entry.emoji)
      return other && other.version !== entry.version
    })
    expect(differing.map((entry: any) => entry.emoji)).toEqual([])
  })

  it('gives the same single-tone variants', () => {
    const differing = ours.emojis.filter((entry: any) => {
      const other = byEmoji.get(entry.emoji)
      if (!other?.skins || !entry.skins) return false
      const expected = new Set(other.skins.map((skin) => skin.emoji))
      return Object.values<string>(entry.skins).some((skin) => !expected.has(skin))
    })
    expect(differing.map((entry: any) => entry.emoji)).toEqual([])
  })

  it('names most emoji as emojibase does', () => {
    const shared = ours.emojis.filter((entry: any) => byEmoji.has(entry.emoji))
    const same = shared.filter((entry: any) => byEmoji.get(entry.emoji)!.label === entry.name)
    expect(same.length / shared.length).toBeGreaterThan(MIN_NAME_AGREEMENT)
  })
})
