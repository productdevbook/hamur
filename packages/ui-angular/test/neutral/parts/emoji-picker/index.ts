import {
  EmojiPickerActiveEmoji,
  EmojiPickerCategories,
  EmojiPickerCategory,
  EmojiPickerEmpty,
  EmojiPickerError,
  EmojiPickerGroup,
  EmojiPickerGroupLabel,
  EmojiPickerItem,
  EmojiPickerList,
  EmojiPickerLoading,
  EmojiPickerRoot,
  EmojiPickerRow,
  EmojiPickerSearch,
  EmojiPickerSearchClear,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneItem,
  EmojiPickerViewport,
} from '../../../../src/emoji-picker'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const EmojiPicker = {
  Root: part(EmojiPickerRoot, 'div', {
    onEmojiSelect: ['emojiSelect', (event) => [event.emoji, event.details]],
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onSearchChange: ['searchChange', (event) => [event.value, event.details]],
    onSkinToneChange: ['skinToneChange', (event) => [event.value, event.details]],
  }),
  Search: part(EmojiPickerSearch, 'input'),
  SearchClear: part(EmojiPickerSearchClear, 'button'),
  Categories: part(EmojiPickerCategories, 'div'),
  Category: part(EmojiPickerCategory, 'button'),
  Viewport: part(EmojiPickerViewport, 'div'),
  Loading: part(EmojiPickerLoading, 'div'),
  Error: part(EmojiPickerError, 'div'),
  Empty: part(EmojiPickerEmpty, 'div'),
  List: part(EmojiPickerList, 'div'),
  Group: part(EmojiPickerGroup, 'div'),
  GroupLabel: part(EmojiPickerGroupLabel, 'div'),
  Row: part(EmojiPickerRow, 'div'),
  Item: part(EmojiPickerItem, 'div'),
  ActiveEmoji: part(EmojiPickerActiveEmoji, 'div'),
  SkinTone: part(EmojiPickerSkinTone, 'div'),
  SkinToneItem: part(EmojiPickerSkinToneItem, 'button'),
}
