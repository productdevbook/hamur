# SearchField

## Intro

A text field for a search term, with an optional icon and a button that clears it. `Root` holds the term, `value` or `defaultValue`, and calls `onValueChange` before it changes; `Input` is the field, `Icon` a decorative glyph beside it, and `Clear` the button that empties it, rendered only while there is something to clear. There is no label part: put the Root in a Field, and `Field.Label`, `Field.Description` and `Field.Error` name and describe the `Input` as they do any control.

Enter calls `onSearch` with the term, also when it is empty, and then does not submit a surrounding form; without `onSearch`, Enter is the browser's and submits the form. Escape in a filled field clears it and stops there, so a Dialog or a Popover around it stays open until the next Escape; `cancel()` on the `escape-key` change lets the first Escape close the popup instead. Every change has a reason: `none` for typing, `clear-press`, `escape-key` and `form-reset`, and a form reset requests `defaultValue`. The Input is a Field control, so `name`, `required` and the rest of an input's attributes work as on `Input`. Its `type` is `text` with `role="searchbox"`, or `search`; `inputMode` and `enterKeyHint` are `search`, and `autoComplete`, `autoCapitalize`, `autoCorrect` and `spellCheck` are off unless you set them. `loading` sets `data-loading` on every part while results load. A typed IME composition is committed once it ends: Enter and Escape that close it do nothing else.

## Pattern

A search input with a clear button

## Keyboard

| Keys             | Does                                                                     | Part  | Test                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------ | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`          | Calls `onSearch` with the term, and does not submit the form             | Input | `../behavior-tests/src/search-field/SearchFieldInput.test.tsx` "calls onSearch once with the value, reason keyboard, and prevents the default"     |
| `Enter`          | Without `onSearch`, submits the form                                     | Input | `../behavior-tests/src/search-field/SearchFieldInput.test.tsx` "submits the form on Enter without onSearch $name"                                  |
| `Escape`         | Clears a filled field; an empty one leaves the key to what is around it  | Input | `../behavior-tests/src/search-field/SearchFieldInput.test.tsx` "clears a filled field with escape-key, prevents the default and stops propagation" |
| `Escape`         | In a Dialog or a Popover, clears first and closes on the second press    | Input | `../behavior-tests/src/search-field/SearchFieldInput.test.tsx` "clears on the first Escape and keeps $name open, then closes it on the second"     |
| `Tab`            | Skips the clear button, which is not a Tab stop                          | Clear | `../behavior-tests/src/search-field/SearchFieldClear.test.tsx` "is skipped by Tab by default"                                                      |
| `Enter`, `Space` | With `tabindex="0"` on the Clear, clears the field and focuses the Input | Clear | `../behavior-tests/src/search-field/SearchFieldClear.test.tsx` "clears on $name on a Clear with tabIndex 0 and moves focus to the Input"           |

## Accessibility

| Part  | Sets                                                                                                                                     | So that                                                                                                   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Input | `type="text"` with `role="searchbox"`, or `type="search"` with its own role; `inputmode` and `enterkeyhint` `search`; no name of its own | the field is read as a search box with its `Field.Label`, and a phone keyboard shows a Search key         |
| Clear | a `button` of type `button`, `tabindex="-1"`, `aria-controls` the Input's id and the name "Clear search" (`labels`); never `aria-hidden` | a screen reader can still reach and press it, a pointer press keeps focus in the field, and Tab skips it  |
| Icon  | `aria-hidden="true"`, always mounted                                                                                                     | the glyph is not read beside the field's name                                                             |
| Root  | a `div` with `data-filled`, `data-disabled`, `data-readonly` and `data-loading`; `disabled` disables the Input and the Clear             | the field and its button cannot disagree; a read-only field renders no Clear and ignores Enter and Escape |

- Name: give the Clear an `aria-label` or `aria-labelledby` to replace "Clear search", or set `labels` for a translated app.
- Focus: after a press on the Clear, focus is in the Input; the button leaves the document while the field is empty, so focus never drops to the page.
- Announcement: there is no live region, and `loading` writes no `aria-busy`; announce the number of results with the app's own status message (WCAG 4.1.3).
- Target size: the examples draw the Clear at 24 by 24 CSS px, the minimum of WCAG 2.5.8, inside the field's 40 px height.
- Screen readers: how VoiceOver, NVDA and JAWS read `role="searchbox"` against `type="search"`, and the return to the Input after a clear, have not been tested by hand.
- Server rendering: the server writes the Input's attributes and value and, for a filled field, the Clear with `aria-controls`, hidden (`visibility: hidden`) until the page is hydrated.

## Focus order

1. The Input is the only Tab stop; the Clear has `tabindex="-1"` unless you give it a `tabindex`.
2. A pointer press on the Clear keeps focus in the Input, and a clear by any means leaves focus there.
3. Nothing takes focus on mount, on Escape or on a form reset.

## Or something else

| Component                    | Pick it when                                                         |
| ---------------------------- | -------------------------------------------------------------------- |
| [Input](input)               | the field is not a search, or needs no clear button                  |
| [Autocomplete](autocomplete) | the term opens a list of suggestions to pick from                    |
| [Combobox](combobox)         | the field picks a value from a list rather than searching for a term |
| [Field](field)               | a label, a description and errors around any other control           |

## Examples

| Example      | How                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`       | A search in a Field with a label and a description: the Icon, the Input and the Clear; Enter calls `onSearch` and the last term is shown. |
| `filter`     | A controlled `value` filters a list of countries as it changes; Escape or the Clear empties the field and shows them all again.           |
| `controlled` | A controlled `value` with a Reset button outside the field; each change from typing, the Clear or Escape shows its reason.                |
| `form`       | A search in a Form with a `name` and no `onSearch`: Enter submits the form, and its Reset button clears the field through `form-reset`.   |

## Animation

SearchField has nothing to animate: the Clear is mounted and removed at once as the field fills and empties. A fade of the Clear, kept in the document with `keepMounted` and styled on `data-visible`, is the app's CSS.
