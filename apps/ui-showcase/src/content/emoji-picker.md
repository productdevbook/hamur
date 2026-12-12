# EmojiPicker

## Intro

A searchable grid of emoji. The picker holds no emoji of its own and fetches nothing: `data` is an object of groups and emoji, or a function that returns one or a promise of one, and it shows the Loading part while a function runs and the Error part when it fails. `Root` holds the search, the skin tone and, with `selectable`, the chosen value; `Search` filters by the start of a word in the name, tags and shortcodes (text in a script without spaces, such as Han, Kana or Thai, matches anywhere), `Categories` and `Category` scroll to a group, `Viewport` holds the scrolling `List`, and `SkinTone` with its `SkinToneItem` radios applies a tone to every emoji that has variants. `ActiveEmoji` previews the highlighted emoji in place.

`List` renders the groups of the window by default, and a function child receives them to render `Group`, `GroupLabel`, `Row` and `Item` yourself. A chosen emoji calls `onEmojiSelect`; with `selectable` it is also the `value` (its glyph, or a custom emoji's `id`), and a `name` submits it with a form through a hidden input. `recent` shows the recently chosen emoji as the first group, `groups` limits and orders the groups, and `emojiVersion` hides what the platform cannot draw (`auto` detects it once mounted). Only the rows near the scroll position are rendered while `virtualized` is on, which is the default.

The root sets `data-loading`, `data-empty`, `data-searching`, `data-disabled`, `data-readonly` and `data-required`; an `Item` sets `data-highlighted`, `data-selected`, `data-custom` and `data-disabled`.

## Pattern

Grid with one roving tab stop, and a search field that hands focus to it

## Keyboard

| Keys | Does | Part | Test |
| ---- | ---- | ---- | ---- |
| `ArrowDown` | From the search, moves into the grid | Search | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves from the search into the grid with Down" |
| `ArrowUp` | From the first row, moves back to the search | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves back to the search with Up from the first row" |
| `ArrowRight`, `ArrowLeft`, `ArrowDown`, `ArrowUp` | Moves one emoji along the line or one row, keeping the column; Left and Right swap in right-to-left | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves along and down the grid with the arrow keys" |
| `ArrowDown` | On a shorter last row, stops at its last emoji | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "keeps the column on Down and clamps to the last emoji of a shorter row" |
| `ArrowLeft`, `ArrowRight` | In right-to-left, Left goes to the next emoji | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "swaps Left and Right in right-to-left" |
| `Home`, `End` | Moves to the first or last emoji of the line | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves to the ends of the line with Home and End" |
| `Control+Home`, `Control+End` | Moves to the first or last emoji | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves to the first and last emoji with Control+Home and Control+End" |
| `PageDown`, `PageUp` | Moves five rows and stops at the ends | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves by pages with Page Down and Page Up" |
| `Tab`, `Shift+Tab` | The grid is one Tab stop: one press leaves it, and Shift+Tab returns to the last focused emoji | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "leaves the grid with one Tab and enters it on the tab stop" |
| Characters | Moves focus to the search and types the character | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves a printable key typed in the grid to the search and types it" |
| `Control+A` | A key with a modifier stays with the page | List | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "leaves a key with a modifier in the grid alone" |
| `Enter`, `Space` | Chooses the focused emoji | Item | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "calls onEmojiSelect with the emoji on a click, Enter and Space" |
| `Escape` | In a filled search, clears it; an empty one leaves the key to what is around it | Search | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "clears a filled search with Escape and leaves an empty one to the host" |
| `ArrowLeft`, `ArrowRight` | On a skin tone, moves the choice to the next or previous tone | SkinToneItem | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "moves the checked tone with the arrow keys" |
| `ArrowDown`, `ArrowRight`, `Enter` | With `keepSearchFocus`, moves the highlight and chooses while focus stays in the search | Search | `../behavior-tests/src/emoji-picker/EmojiPicker.test.tsx` "makes the search a combobox that points at the highlighted emoji" |

## Accessibility

| Part | Sets | So that |
| ---- | ---- | ------- |
| List | `role="grid"`, `aria-rowcount` and `aria-colcount` with the totals, named by `labels.emoji` | the grid is read as one widget and says how large it is, also while only some rows are rendered |
| Group | `role="rowgroup"` named after its label with `aria-label`; the `GroupLabel` is `aria-hidden` | each group is read once, by its name |
| Row | `role="row"` with a one-based `aria-rowindex` | a row says where it is when its neighbours are not rendered |
| Item | `role="gridcell"` with `aria-label` the emoji's name, a one-based `aria-colindex` and `lang` the data's locale | an emoji is read by its name, not by the glyph, and in the data's language |
| Item | `aria-selected` `true` or `false` on every emoji of a `selectable` picker only | the chosen emoji is read as selected; the highlighted one is not |
| Search | `type="search"` with the name `labels.search`; with `keepSearchFocus`, `role="combobox"`, `aria-haspopup="grid"` and `aria-activedescendant` the highlighted emoji | the field is named, and a reader follows the highlight while focus stays in it |
| SkinTone | `role="radiogroup"` with `labels.skinTone`; each `SkinToneItem` is `role="radio"` with `aria-checked` and one tab stop | the tone is chosen as one setting, by name |
| Categories | `role="toolbar"`; each `Category` is a button named after its group with `aria-current` while in view | the groups are reachable without scrolling |
| Root | one polite `role="status"` region after it: "N emoji found", "No emoji found" or the load failure | a result count is announced when the list changes (WCAG 4.1.3) |

- Focus: one Tab stop in the grid, on the last focused emoji, else the first; `Down` from the search enters it and a printable key returns to the search. A row that holds focus stays rendered while virtualized.
- Names: emoji names come from the data's `name`; give the picker's own texts through `labels` for a translated app.
- Preview: there is no tooltip with the name; `ActiveEmoji` shows the highlighted emoji in place (WCAG 1.4.13).
- Target size: the examples draw each emoji in a 32 CSS px row, past the 24 px of WCAG 2.5.8.
- Screen readers: how NVDA, JAWS, VoiceOver and TalkBack read the grid, the count announcements and the `keepSearchFocus` combobox has not been tested by hand.
- Server rendering: the server writes the grid when `data` is an object, and the Loading part when it is a function.

## Focus order

1. The Search is the first stop, then the Category buttons, then the grid as one stop, then the skin tones as one stop.
2. `Down` from the Search moves into the grid; `Up` from the first row and any printable key return to the Search.
3. Nothing takes focus on mount or when the data arrives; with `keepSearchFocus` focus never leaves the Search.

## Or something else

| Component | Pick it when |
| --------- | ------------ |
| [Combobox](combobox) | the list is text to pick from, not a grid of glyphs |
| [GridList](grid-list) | each cell holds its own buttons, links or fields |
| [SearchField](search-field) | you need only a search term with a clear button |
| [Popover](popover) | the picker opens from a button and closes when an emoji is chosen |

## Examples

| Example | How |
| ------- | --- |
| `EmojiPicker` | Search, categories, the grid built from the `List` function child, the active emoji and the skin tones; the chosen emoji joins the recent group. |
| `EmojiPickerPopover` | The picker in a Popover from a button; choosing an emoji shows it on the button and closes the popover. |

## Animation

EmojiPicker has nothing to animate: the grid, its groups and the clear button are mounted and removed at once as the data loads and the search changes.
