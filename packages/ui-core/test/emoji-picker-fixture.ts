import type { EmojiData } from '../src/emoji-picker'

const tones = (base: string, codes: string[]) => ({
  light: base + codes[0],
  'medium-light': base + codes[1],
  medium: base + codes[2],
  'medium-dark': base + codes[3],
  dark: base + codes[4],
})

const T = ['\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}']

export const emojiFixture: EmojiData = {
  locale: 'en',
  version: 15,
  groups: [
    { id: 'smileys', label: 'Smileys' },
    { id: 'people', label: 'People' },
    { id: 'food', label: 'Food' },
    { id: 'flags', label: 'Flags' },
    { id: 'custom', label: 'Custom' },
  ],
  emojis: [
    { emoji: '😀', name: 'grinning face', tags: ['smile', 'happy'], shortcodes: [':grinning:'], group: 'smileys', version: 1 },
    { emoji: '😃', name: 'grinning face with big eyes', tags: ['smile', 'happy'], group: 'smileys', version: 1 },
    { emoji: '😄', name: 'grinning face with smiling eyes', tags: ['smile'], group: 'smileys', version: 1 },
    { emoji: '😁', name: 'beaming face with smiling eyes', tags: ['grin'], group: 'smileys', version: 1 },
    { emoji: '😂', name: 'face with tears of joy', tags: ['laugh', 'tears'], group: 'smileys', version: 1 },
    { emoji: '🙂', name: 'slightly smiling face', tags: ['smile'], group: 'smileys', version: 1 },
    { emoji: '😉', name: 'winking face', tags: ['wink'], group: 'smileys', version: 1 },
    { emoji: '😍', name: 'smiling face with heart-eyes', tags: ['love'], group: 'smileys', version: 1 },
    { emoji: '😢', name: 'crying face', tags: ['sad', 'tear'], group: 'smileys', version: 1 },
    { emoji: '🥲', name: 'smiling face with tear', tags: ['smile', 'tear'], group: 'smileys', version: 13 },
    { emoji: '🫠', name: 'melting face', tags: ['melt'], group: 'smileys', version: 14 },
    { emoji: '🫨', name: 'shaking face', tags: ['shake'], group: 'smileys', version: 15 },
    { emoji: '👋', name: 'waving hand', tags: ['hello', 'wave'], group: 'people', version: 1, skins: tones('👋', T) },
    { emoji: '👍', name: 'thumbs up', tags: ['like', 'yes'], group: 'people', version: 1, skins: tones('👍', T) },
    { emoji: '👎', name: 'thumbs down', tags: ['dislike', 'no'], group: 'people', version: 1, skins: tones('👎', T) },
    { emoji: '👏', name: 'clapping hands', tags: ['applause'], group: 'people', version: 1, skins: tones('👏', T) },
    { emoji: '🙏', name: 'folded hands', tags: ['please', 'thanks'], group: 'people', version: 1, skins: tones('🙏', T) },
    { emoji: '💪', name: 'flexed biceps', tags: ['strong'], group: 'people', version: 1, skins: tones('💪', T) },
    { emoji: '🧑', name: 'person', tags: ['adult'], group: 'people', version: 5, skins: tones('🧑', T) },
    { emoji: '🫶', name: 'heart hands', tags: ['love'], group: 'people', version: 14, skins: tones('🫶', T) },
    { emoji: '🍎', name: 'red apple', tags: ['fruit'], group: 'food', version: 1 },
    { emoji: '🍌', name: 'banana', tags: ['fruit'], group: 'food', version: 1 },
    { emoji: '🍕', name: 'pizza', tags: ['cheese'], group: 'food', version: 1 },
    { emoji: '🍔', name: 'hamburger', tags: ['burger'], group: 'food', version: 1 },
    { emoji: '🍣', name: 'sushi', tags: ['fish'], group: 'food', version: 1 },
    { emoji: '🍩', name: 'doughnut', tags: ['sweet'], group: 'food', version: 1 },
    { emoji: '☕', name: 'hot beverage', tags: ['coffee', 'tea'], group: 'food', version: 4 },
    { emoji: '🫐', name: 'blueberries', tags: ['fruit'], group: 'food', version: 13 },
    { emoji: '🇹🇷', name: 'flag: Türkiye', tags: ['turkey', 'turkiye'], group: 'flags', version: 2 },
    { emoji: '🇩🇪', name: 'flag: Germany', tags: ['german'], group: 'flags', version: 2 },
    { emoji: '🇯🇵', name: 'flag: Japan', tags: ['japanese'], group: 'flags', version: 2 },
    { emoji: '🇧🇷', name: 'flag: Brazil', tags: ['brazilian'], group: 'flags', version: 2 },
    { name: 'party parrot', tags: ['party', 'bird'], group: 'custom', version: 1, id: 'party-parrot', src: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' },
  ],
}

export function createLargeEmojiFixture(groups: number, perGroup: number): EmojiData {
  const data: EmojiData = { locale: 'en', version: 15, groups: [], emojis: [] }
  for (let group = 0; group < groups; group += 1) {
    data.groups.push({ id: `group-${group}`, label: `Group ${group}` })
    for (let index = 0; index < perGroup; index += 1) {
      data.emojis.push({
        emoji: String.fromCodePoint(0x1f300 + group * perGroup + index),
        name: `emoji ${group}-${index}`,
        tags: [index % 2 === 0 ? 'even' : 'odd'],
        group: `group-${group}`,
        version: 1,
      })
    }
  }
  return data
}
