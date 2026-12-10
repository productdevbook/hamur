export type EmojiSkinTone = 'light' | 'medium-light' | 'medium' | 'medium-dark' | 'dark'

export interface EmojiGroup {
  id: string
  label: string
}

export interface EmojiEntry {
  emoji?: string
  name: string
  tags?: string[]
  shortcodes?: string[]
  group: string
  version: number
  skins?: Partial<Record<EmojiSkinTone, string>>
  id?: string
  src?: string
}

export interface EmojiData {
  locale: string
  version: number
  groups: EmojiGroup[]
  emojis: EmojiEntry[]
}

export interface EmojiProbes {
  flag: string
  versions: { version: number; emoji: string }[]
}

export type EmojiBaseRow = [emoji: string, group: number, version: number, skins?: string[]]
