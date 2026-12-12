import type { EmojiData } from '@hamur/ui-core'

const partyParrot: EmojiData['emojis'][number] = {
  name: 'party parrot',
  tags: ['party', 'bird'],
  group: 'custom',
  version: 1,
  id: 'party-parrot',
  src: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 22 22%22%3E%3Ccircle cx=%2211%22 cy=%2211%22 r=%2210%22 fill=%22%2322c55e%22/%3E%3C/svg%3E',
}

export const emojiCategories = [
  ['smileys-emotion', 'Smileys'],
  ['people-body', 'People'],
  ['animals-nature', 'Animals'],
  ['food-drink', 'Food'],
  ['travel-places', 'Travel'],
  ['activities', 'Activities'],
  ['objects', 'Objects'],
  ['symbols', 'Symbols'],
  ['flags', 'Flags'],
  ['custom', 'Custom'],
]

const labels = new Map(emojiCategories.map(([id, label]) => [id, label]))

let loaded: Promise<EmojiData> | undefined

export function loadEmojiData(): Promise<EmojiData> {
  loaded ??= import('@hamur/emoji-data/en').then(({ default: en }) => ({
    ...en,
    groups: [
      ...en.groups.map((group) => ({ ...group, label: labels.get(group.id) ?? group.label })),
      { id: 'custom', label: 'Custom' },
    ],
    emojis: [...en.emojis, partyParrot],
  }))
  return loaded
}
