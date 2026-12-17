# Emoji Picker

A searchable grid of emoji with category buttons and a skin tone, for a reaction or a message composer.

## Usage

Put `EmojiPickerSearch` (with an optional `EmojiPickerSearchClear`), `EmojiPickerCategories` of `EmojiPickerCategory` buttons, an `EmojiPickerViewport` and optionally `EmojiPickerActiveEmoji` and an `EmojiPickerSkinTone` of `EmojiPickerSkinToneItem` radios in `EmojiPicker`. The Viewport holds the `EmojiPickerLoading`, `EmojiPickerError` and `EmojiPickerEmpty` notes and an `EmojiPickerList`, whose function child (a slot in Vue, a snippet in Svelte, an `ng-template hamurEmojiPickerListContent` in Angular) is given the groups of the window to render as `EmojiPickerGroup` > `EmojiPickerGroupLabel` and `EmojiPickerRow` > `EmojiPickerItem`. `data` is the emoji: an object, or a function that returns one or a promise of one, which `@hamur/emoji-data` provides for each locale (`import('@hamur/emoji-data/en')`, name this package in your app's dependencies). `onEmojiSelect`, `selectable`, `recent`, `groups`, `columns` and the rest come from the headless [Emoji Picker](/docs/emoji-picker).

## Examples

| Example | Shows                                                                                                 |
| ------- | ----------------------------------------------------------------------------------------------------- |
| Default | Search with a clear button, category buttons, the grid, the highlighted emoji and the six skin tones. |

## Notes

The picker takes the [Popover](/ui/components/popover)'s surface at 320 CSS pixels, the Search is the [Input](/ui/components/input)'s box at 32 CSS pixels and the clear button the [Button](/ui/components/button)'s ghost variant with an X. A Row is 32 CSS pixels high and a GroupLabel 28, the sizes the grid measures to scroll, and a Row has eight columns, the Root's default `columns`: set another number on both. The grid is one Tab stop; the Search hands focus to it with Arrow Down. The highlighted emoji has the accent background, the chosen one of a `selectable` picker a ring, the group in view a bar under its button, and the skin tone chosen a ring with a gap, so no state shows by colour alone. Put it in a [Popover](/ui/components/popover) with `ring-0 shadow-none` on the picker for a button that opens it. Give the Search and the Categories their names through `labels` for a translated app. This item takes Base UI's component ID as its slug and one name per Base UI part.
