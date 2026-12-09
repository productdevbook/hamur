# TagGroup

## Intro

A set of tags that are shown, removed or selected, with no text field. `Root` holds the tags, one `Tag` per value, each holding a `TagContent` with a `TagText` and an optional `TagRemove`; `Empty` shows while there are none.

The group does not keep its tags: `onRemove` receives the values to remove, from a remove button or from Delete or Backspace on a focused tag, and the app drops them. When the focused tag is selected, every selected removable tag goes in one call. With `selectable`, a press or Space selects a tag, `multiple` allows several and Ctrl+A selects every enabled one; `disallowEmptySelection` keeps the last one, and `onAction` on a tag runs on Enter. With `allowMove`, Ctrl+X and Ctrl+V move a tag and `onItemMove` reorders them.

The Root carries `data-selectable`, `data-multiple`, `data-disabled` and `data-empty`; a tag and its parts carry `data-selected`, `data-highlighted`, `data-disabled` and `data-removable`.

## Pattern

A grid of tags

## Keyboard

| Keys                          | Does                                                                         | Part      | Test                                                                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowRight`, `ArrowLeft`     | Moves to the next or previous tag and stops at the ends                      | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Right and Left move through the tags and stop at the ends"                             |
| `Control+Home`, `Control+End` | Moves to the first or last tag                                               | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Ctrl+Home and Ctrl+End go to the first and the last tag"                               |
| Letters                       | Moves to the next tag whose text starts with the typed characters            | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "typeahead focuses the next tag whose text starts with the typed characters"            |
| `Space`                       | With `selectable`, selects or clears the focused tag                         | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Space toggles the selection, reason keyboard"                                          |
| `Control+A`                   | With `multiple`, selects every enabled tag                                   | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Ctrl+A selects every enabled tag when multiple"                                        |
| `Enter`                       | Calls the tag's `onAction`                                                   | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Enter calls onAction on the tag"                                                       |
| `Delete`, `Backspace`         | Calls `onRemove` with the focused tag, then focuses the next one             | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "$key on a tag calls onRemove with it, reason keyboard, and focus goes to the next tag" |
| `Tab`                         | From a tag, reaches its remove button, then leaves the group                 | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Tab from a tag reaches its TagRemove, then leaves the group"                           |
| `Enter`                       | Removes the tag and focuses the next one                                     | TagRemove | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "a TagRemove pressed with Enter while focused moves focus to the next tag"              |
| `Control+X`, `Control+V`      | With `allowMove`, picks up the focused tag and calls `onItemMove` at another | Tag       | `../behavior-tests/src/tag-group/TagGroup.test.tsx` "Ctrl+X then Ctrl+V on a target calls onItemMove, reason keyboard"                      |

## Accessibility

| Part       | Sets                                                                                                                | So that                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Root       | `role="grid"` with `aria-multiselectable` when `multiple`; `role="group"` with `data-empty` while there are no tags | the tags are one composite with one Tab stop; a development build warns without a name |
| Tag        | `role="row"`, one tab stop on the first enabled tag; `aria-selected` when selectable; `aria-disabled` when disabled | a reader hears which tags are selected and which cannot be changed                     |
| TagContent | `role="gridcell"`, the row's only element child                                                                     | each row has exactly one cell, as the grid pattern needs                               |
| TagText    | the row's name, `String(value)` when it has no children                                                             | a tag is read by its text, not by its remove button                                    |
| TagRemove  | a `button` named "Remove {tag}"; `aria-disabled` without `onRemove`; a mousedown on it is prevented                 | the button says what it removes, and a press does not move focus                       |
| Empty      | rendered only while there are no tags                                                                               | an empty group says so instead of showing nothing                                      |

- Announcements: one polite `role="status"` region after the Root says a removal, a selection and a move ("bug removed"); its texts come from `labels`.
- Focus: removing a tag focuses the next tag, the previous one after the last, or the Root after the only one.
- Target size: the examples draw each remove button 24 by 24 CSS px, the minimum of WCAG 2.5.8; a selected tag is outlined and checked, and a disabled one dashed, so neither differs by color only.
- Screen readers: the roles are those of the WAI-ARIA grid pattern; how VoiceOver, NVDA, JAWS and TalkBack read the rows and the selection has not been tested by hand.
- Server rendering: the first enabled tag carries `tabindex="0"` in the server markup.

## Focus order

1. The group is one Tab stop, on the first enabled tag; the arrow keys and typeahead move between tags.
2. Tab from a tag reaches its remove button, then leaves the group.
3. A disabled Root has no Tab stop.

## Or something else

| Component                        | Pick it when                                                     |
| -------------------------------- | ---------------------------------------------------------------- |
| [Tags Input](tags-input)         | the reader types the tags                                        |
| [Toggle Group](toggle-group)     | the choices are buttons in a toolbar row, with no removal        |
| [Checkbox Group](checkbox-group) | the choices are a form's options, each with its own label        |
| [Grid List](grid-list)           | each row holds more than a tag: several cells or several buttons |

## Examples

| Example   | How                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`    | Labels with remove buttons: `onRemove` drops them, `Empty` shows when none are left, and a button puts them back.                      |
| `filters` | Status filters with `selectable` and `multiple`: a press or Space toggles one, a selected tag shows a check, and Archived is disabled. |

## Animation

```css
@media (prefers-reduced-motion: no-preference) {
  .TagGroupTagContent {
    transition:
      background-color 150ms,
      border-color 150ms;
  }
}
```

A tag's selection changes its colors through `data-selected`; with reduced motion they change at once. Tags added or removed by the app need no animation.
