import type {
  ChangeEventDetails,
  EmojiPickerEmoji,
  EmojiPickerGroup,
  EmojiPickerSelectEventDetails,
  EmojiPickerSkinTone,
  EmojiPickerValueEventDetails,
} from '@hamur/ui-core'

export type {
  EmojiData,
  EmojiPickerCell,
  EmojiPickerEmoji,
  EmojiPickerGroup,
  EmojiPickerRow,
  EmojiPickerSkinTone,
} from '@hamur/ui-core'

/** The context of `<ng-template hamurEmojiPickerListContent let-list>`. */
export interface EmojiPickerListContentContext {
  $implicit: { groups: EmojiPickerGroup[]; count: number }
  /** The groups to render, with the rows of the window. */
  groups: EmojiPickerGroup[]
  /** The number of emoji shown. */
  count: number
}

/** `emojiSelect`: an emoji was chosen; cancel the details to stop the `value` change. */
export interface EmojiPickerEmojiSelectEvent {
  emoji: EmojiPickerEmoji
  details: EmojiPickerSelectEventDetails
}

/** `valueChange`: the chosen emoji changed. */
export interface EmojiPickerValueChangeEvent {
  value: string | null
  details: EmojiPickerValueEventDetails
}

/** `searchChange`: the search text changed. */
export interface EmojiPickerSearchChangeEvent {
  value: string
  details: ChangeEventDetails<string>
}

/** `skinToneChange`: the skin tone changed. */
export interface EmojiPickerSkinToneChangeEvent {
  value: EmojiPickerSkinTone
  details: ChangeEventDetails<string>
}
