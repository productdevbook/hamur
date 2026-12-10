import { describe, expect, it } from 'vitest'
import { buildBase, buildProbes, buildText, groupId, parseAnnotations, parseEmojiTest } from '../scripts/parse'
import { groupLabels } from '../scripts/group-labels'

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

describe('groupLabels', () => {
  it('uses the table, then the parent, then English', () => {
    expect(groupLabels('de').translated).toBe(true)
    expect(groupLabels('pt-PT', 'pt')).toMatchObject({ translated: true })
    expect(groupLabels('sw')).toMatchObject({ translated: false, labels: groupLabels('en').labels })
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
