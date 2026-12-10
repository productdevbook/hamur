import { describe, expect, it } from 'vitest'
import {
  buildBase,
  buildLabels,
  buildProbes,
  buildText,
  capitalize,
  groupId,
  localeChain,
  parseAnnotations,
  parseCharacterLabels,
  parseEmojiTest,
  parseParentLocales,
} from '../scripts/parse'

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

describe('buildBase', () => {
  const entries = parseEmojiTest(EMOJI_TEST)
  const { rows, groups, droppedMixedTone } = buildBase(entries)

  it('folds single-tone variants into skins and leaves mixed-tone sequences out', () => {
    const wave = rows.find((row) => row.emoji === '👋')
    expect(wave?.skins).toEqual(['👋🏻', '', '', '', '👋🏿'])
    expect(rows.some((row) => row.emoji === '👋🏻')).toBe(false)
    expect(droppedMixedTone).toBe(1)
  })

  it('drops components and unqualified forms and lists the groups in file order', () => {
    expect(rows.map((row) => row.emoji)).toEqual(['😀', '👋', '🇩🇪'])
    expect(groups).toEqual(['smileys-emotion', 'people-body', 'flags'])
  })

  it('keeps the Emoji version of the base on each row', () => {
    expect(rows.map((row) => row.version)).toEqual([1, 0.6, 0.6])
  })

  it('attaches a tone variant whose base has a variation selector the variant lacks', () => {
    const text = `# group: People & Body
# subgroup: hand-fingers-open
1F590 FE0F                                             ; fully-qualified     # 🖐️ E0.7 hand with fingers splayed
1F590 1F3FB                                            ; fully-qualified     # 🖐🏻 E1.0 hand with fingers splayed: light skin tone
`
    const result = buildBase(parseEmojiTest(text))
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].skins).toEqual(['🖐🏻', '', '', '', ''])
  })
})

describe('buildText', () => {
  const { rows } = buildBase(parseEmojiTest(EMOJI_TEST))
  const english = parseAnnotations(ANNOTATIONS)

  it('names from the locale', () => {
    const text = buildText(rows, [english], english)
    expect(text.names).toEqual(['grinning face', 'waving hand', 'flag: Germany'])
    expect(text.tags[0]).toBe('cheerful|face|grin|R&D')
    expect(text.fallbacks).toBe(1)
  })

  it('falls back to the English annotation, then to emoji-test, and counts it', () => {
    const german = parseAnnotations('<annotation cp="😀" type="tts">grinsendes Gesicht</annotation>')
    const text = buildText(rows, [german], english)
    expect(text.names).toEqual(['grinsendes Gesicht', 'waving hand', 'flag: Germany'])
    expect(text.tags).toEqual(['', 'hand|wave', ''])
    expect(text.fallbacks).toBe(2)
  })

  it('reads a regional variant first and its parent next, skipping inherit markers', () => {
    const variant = parseAnnotations(
      '<annotation cp="😀" type="tts">grinning face (UK)</annotation><annotation cp="👋" type="tts">\u2191\u2191\u2191</annotation><annotation cp="👋">\u2191\u2191\u2191</annotation>',
    )
    const text = buildText(rows, [variant, english], english)
    expect(text.names).toEqual(['grinning face (UK)', 'waving hand', 'flag: Germany'])
    expect(text.tags[1]).toBe('hand|wave')
    expect(text.fallbacks).toBe(1)
  })

  it('treats an empty marker as no value', () => {
    const empty = parseAnnotations('<annotation cp="😀">\u2205\u2205\u2205</annotation><annotation cp="😀" type="tts">smile</annotation>')
    expect(empty.get('😀')).toEqual({ name: 'smile', tags: [] })
  })
})

const SUPPLEMENTAL = `<supplementalData>
<parentLocales>
<parentLocale parent="root" localeRules="nonlikelyScript" locales="sr_Latn zh_Hant"/>
<parentLocale parent="en_001" locales="en_GB en_AU"/>
<parentLocale parent="no" locales="nb nn no_NO"/>
</parentLocales>
<parentLocales component="collations">
<parentLocale parent="zh_Hant" locales="yue"/>
</parentLocales>
</supplementalData>`

describe('parseParentLocales', () => {
  const parents = parseParentLocales(SUPPLEMENTAL)

  it('reads the default block only', () => {
    expect(parents.get('en_GB')).toBe('en_001')
    expect(parents.get('nn')).toBe('no')
    expect(parents.get('zh_Hant')).toBe('root')
    expect(parents.has('yue')).toBe(false)
  })

  it('builds a chain by explicit parent, then by truncation, up to root', () => {
    expect(localeChain('en_GB', parents)).toEqual(['en_GB', 'en_001', 'en', 'root'])
    expect(localeChain('zh_Hant_HK', parents)).toEqual(['zh_Hant_HK', 'zh_Hant', 'root'])
    expect(localeChain('nn', parents)).toEqual(['nn', 'no', 'root'])
    expect(localeChain('sr_Latn', parents)).toEqual(['sr_Latn', 'root'])
    expect(localeChain('de', parents)).toEqual(['de', 'root'])
  })
})

describe('character labels', () => {
  const xml = `<ldml><characterLabels>
<characterLabelPattern type="all">{0} all</characterLabelPattern>
<characterLabel type="activities">Aktivit\u00e4ten</characterLabel>
<characterLabel type="food_drink">Essen &amp; Trinken</characterLabel>
<characterLabel type="flags" alt="variant">Fahnen</characterLabel>
<characterLabel type="objects">\u2191\u2191\u2191</characterLabel>
</characterLabels></ldml>`

  it('reads labels, decodes entities, skips alternates and inherit markers', () => {
    const labels = parseCharacterLabels(xml)
    expect([...labels]).toEqual([
      ['activities', 'Aktivit\u00e4ten'],
      ['food_drink', 'Essen & Trinken'],
    ])
  })

  it('takes each group from the chain, then from root, and counts the native ones', () => {
    const root = new Map(
      ['smiley', 'person', 'animals_nature', 'food_drink', 'travel_places', 'activities', 'objects', 'symbols', 'flags'].map((type) => [type, `root ${type}`]),
    )
    const result = buildLabels([parseCharacterLabels(xml)], root)
    expect(result.labels[3]).toBe('Essen & Trinken')
    expect(result.labels[5]).toBe('Aktivit\u00e4ten')
    expect(result.labels[8]).toBe('root flags')
    expect(result.native).toBe(2)
  })
})

describe('capitalize', () => {
  it('upper-cases the first letter by the rules of the locale', () => {
    expect(capitalize('animal or nature', 'en')).toBe('Animal or nature')
    expect(capitalize('izmir', 'en')).toBe('Izmir')
    expect(capitalize('izmir', 'tr')).toBe('\u0130zmir')
  })

  it('handles a first letter outside the BMP and leaves scripts without case alone', () => {
    expect(capitalize('\u{1E922}x', 'ff-Adlm')).toBe('\u{1E900}x')
    expect(capitalize('\u65D7', 'ja')).toBe('\u65D7')
    expect(capitalize('\u{1F3F3} flag', 'en')).toBe('\u{1F3F3} flag')
    expect(capitalize('', 'en')).toBe('')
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
