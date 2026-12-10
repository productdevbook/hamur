import { describe, expect, it } from 'vitest'
import { buildLocale, buildProbes, groupId, parseAnnotations, parseEmojiTest } from '../scripts/parse'

const EMOJI_TEST = `# group: Smileys & Emotion

# subgroup: face-smiling
1F600                                                  ; fully-qualified     # 😀 E1.0 grinning face

# group: People & Body

# subgroup: hand-fingers-open
1F44B                                                  ; fully-qualified     # 👋 E0.6 waving hand
1F44B 1F3FB                                            ; fully-qualified     # 👋🏻 E1.0 waving hand: light skin tone
1F44B 1F3FF                                            ; fully-qualified     # 👋🏿 E1.0 waving hand: dark skin tone

# subgroup: hands
1FAF1 1F3FB 200D 1FAF2 1F3FC                           ; fully-qualified     # 🫱🏻‍🫲🏼 E14.0 handshake: light skin tone, medium-light skin tone
1FAF1 200D 1FAF2                                       ; minimally-qualified # 🫱‍🫲 E14.0 handshake

# group: Component

# subgroup: skin-tone
1F3FB                                                  ; component           # 🏻 E1.0 light skin tone

# group: Flags

# subgroup: country-flag
1F1E9 1F1EA                                            ; fully-qualified     # 🇩🇪 E0.6 flag: Germany
`

const ANNOTATIONS = `<ldml><annotations>
<annotation cp="😀">cheerful | face | grin | R&amp;D</annotation>
<annotation cp="😀" type="tts">grinning face</annotation>
<annotation cp="👋">hand | wave</annotation>
<annotation cp="👋" type="tts">waving hand</annotation>
</annotations></ldml>`

describe('parseEmojiTest', () => {
  it('reads code points, status, version, name, group and subgroup', () => {
    const entries = parseEmojiTest(EMOJI_TEST)
    expect(entries[0]).toEqual({
      codePoints: ['1F600'],
      emoji: '😀',
      status: 'fully-qualified',
      version: 1,
      name: 'grinning face',
      group: 'Smileys & Emotion',
      subgroup: 'face-smiling',
    })
    expect(entries.map((entry) => entry.status)).toContain('component')
    expect(entries.find((entry) => entry.name === 'flag: Germany')?.subgroup).toBe('country-flag')
  })
})

describe('parseAnnotations', () => {
  it('splits keywords, takes the tts text as the name and decodes entities', () => {
    const map = parseAnnotations(ANNOTATIONS)
    expect(map.get('😀')).toEqual({ name: 'grinning face', tags: ['cheerful', 'face', 'grin', 'R&D'] })
  })
})

describe('groupId', () => {
  it('slugs a group name', () => {
    expect(groupId('Smileys & Emotion')).toBe('smileys-emotion')
    expect(groupId('Food & Drink')).toBe('food-drink')
  })
})

describe('buildLocale', () => {
  const entries = parseEmojiTest(EMOJI_TEST)
  const english = parseAnnotations(ANNOTATIONS)
  const { data, droppedMixedTone, fallbacks } = buildLocale('en', entries, english, english)

  it('folds single-tone variants into skins and leaves mixed-tone sequences out', () => {
    const wave = data.emojis.find((entry) => entry.emoji === '👋')
    expect(wave?.skins).toEqual({ light: '👋🏻', dark: '👋🏿' })
    expect(data.emojis.some((entry) => entry.emoji === '👋🏻')).toBe(false)
    expect(droppedMixedTone).toBe(1)
  })

  it('drops components and unqualified forms', () => {
    expect(data.emojis.map((entry) => entry.emoji)).toEqual(['😀', '👋', '🇩🇪'])
  })

  it('names from the locale, falls back to the English annotation, then to emoji-test', () => {
    const german = parseAnnotations('<annotation cp="😀" type="tts">grinsendes Gesicht</annotation>')
    const result = buildLocale('de', entries, german, english)
    expect(result.data.emojis[0].name).toBe('grinsendes Gesicht')
    expect(result.data.emojis[0].tags).toBeUndefined()
    expect(result.data.emojis[1].name).toBe('waving hand')
    expect(result.data.emojis[2].name).toBe('flag: Germany')
    expect(result.fallbacks).toBe(2)
    expect(fallbacks).toBe(1)
  })

  it('keeps the Emoji version of the base on each entry', () => {
    expect(data.emojis.map((entry) => entry.version)).toEqual([1, 0.6, 0.6])
  })
})

describe('buildLocale with unqualified bases', () => {
  it('attaches a tone variant whose base has a variation selector the variant lacks', () => {
    const text = `# group: People & Body
# subgroup: hand-fingers-open
1F590 FE0F                                             ; fully-qualified     # 🖐️ E0.7 hand with fingers splayed
1F590 1F3FB                                            ; fully-qualified     # 🖐🏻 E1.0 hand with fingers splayed: light skin tone
`
    const entries = parseEmojiTest(text)
    const { data } = buildLocale('en', entries, new Map(), new Map())
    expect(data.emojis).toHaveLength(1)
    expect(data.emojis[0].skins).toEqual({ light: '🖐🏻' })
  })
})

describe('buildProbes', () => {
  it('takes the first toneless emoji of each version and the first country flag', () => {
    const probes = buildProbes(parseEmojiTest(EMOJI_TEST))
    expect(probes.flag).toBe('🇩🇪')
    expect(probes.versions).toEqual([
      { version: 0.6, emoji: '👋' },
      { version: 1, emoji: '😀' },
    ])
  })

  it('prefers an emoji that is not a ZWJ sequence', () => {
    const text = `# group: Smileys & Emotion
# subgroup: face-neutral-skeptical
1F62E 200D 1F4A8                                       ; fully-qualified     # 😮‍💨 E13.1 face exhaling
1F979                                                  ; fully-qualified     # 🥹 E13.1 face holding back tears
# subgroup: country-flag
1F1E9 1F1EA                                            ; fully-qualified     # 🇩🇪 E0.6 flag: Germany
`
    expect(buildProbes(parseEmojiTest(text)).versions.find((v) => v.version === 13.1)?.emoji).toBe('🥹')
  })
})
