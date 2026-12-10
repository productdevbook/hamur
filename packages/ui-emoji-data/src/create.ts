import { emojis, groups, version } from './data/base'
import type { EmojiData, EmojiEntry, EmojiSkinTone } from './types'

const TONES: EmojiSkinTone[] = ['light', 'medium-light', 'medium', 'medium-dark', 'dark']

export function create(locale: string, labels: string[], names: string[], tags: string[]): EmojiData {
  return {
    locale,
    version,
    groups: groups.map((id, index) => ({ id, label: labels[index] })),
    emojis: emojis.map(([emoji, group, since, skins], index) => {
      const entry: EmojiEntry = { emoji, name: names[index], group: groups[group], version: since }
      if (tags[index]) entry.tags = tags[index].split('|')
      if (skins) {
        entry.skins = {}
        TONES.forEach((tone, at) => {
          if (skins[at]) entry.skins![tone] = skins[at]
        })
      }
      return entry
    }),
  }
}
