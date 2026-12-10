# MentionInput

## Intro

A text field that suggests people, channels or tags after a trigger character. The value is the field's plain text: typing `@` (the default `trigger`) at the start of a line or after a space opens the popup at the caret, the text from the trigger to the caret filters the `items`, and picking one replaces that text with `itemToInsertText` followed by `insertSuffix` (a space). Nothing is kept beside the text: a mention is ordinary text once it is in, and the field's own undo takes it out again.

`Input` renders a `<textarea>`, or a single-line `<input>` through `render`. `trigger` takes one character or a list, each a string or an object whose query may hold spaces or that counts only at the start of a line; `onQueryChange` reports which trigger is active and its text, so the app can swap the `items` per trigger or fetch them. The popup parts are the ones of a list of suggestions: `Portal`, `Positioner`, `Popup`, `Arrow`, `List`, `Item`, `Empty`, `Group`, `GroupLabel`, `Collection`, `Row` and `Separator`. There is no `open` prop: the popup follows the query, and `onOpenChange` reports why it opened or closed.

## Pattern

Text field with a listbox popup (`aria-autocomplete="list"`)

## Keyboard

| Keys                   | Does                                                                         | Part  | Test                                                                                                                                                            |
| ---------------------- | ---------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ArrowDown`, `ArrowUp` | While open, moves the highlight, skipping disabled items and looping         | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "moves the highlight with ArrowDown and ArrowUp, prevented, skipping the disabled item and looping" |
| `Enter`                | Puts the highlighted item in place of the query                              | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "inserts the highlighted item on Enter and prevents it"                                             |
| `Enter`                | With nothing highlighted, is the field's: a line break, and the popup closes | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "leaves Enter to the field when nothing is highlighted and closes with the query"                   |
| `Escape`               | Closes the popup; typing on in the same query does not open it again         | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "closes on Escape and keeps the query closed while typing in it"                                    |
| `Tab`                  | Never puts an item in; focus moves on and the popup closes                   | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "never inserts on Tab and does not prevent it"                                                      |
| Any key while closed   | Is the field's: the arrows move the caret, `Enter` adds a line               | Input | `../behavior-tests/src/mention-input/MentionInput.test.tsx` "handles no key with the popup closed: ArrowDown keeps the value and opens nothing"                 |

A key with `Control`, `Meta`, `Alt` or `Shift` is never handled, so `Shift`+`Enter` is a line break and `Shift`+`ArrowDown` extends the selection; nothing is handled while an input method composes.

## Accessibility

| Part  | Sets                                                                                                      | So that                                                                                  |
| ----- | --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Input | on a `<textarea>`, no role (it stays a textbox), `aria-autocomplete="list"` and `aria-haspopup="listbox"` | a multi-line field is still read and edited as one, and says it has suggestions          |
| Input | on an `<input>`, `role="combobox"` with `aria-expanded`                                                   | a single-line field is read as an editable combobox that says whether the popup is shown |
| Input | `aria-controls` to the List while the popup is open, `aria-activedescendant` to the highlighted item      | the highlight is read while focus stays in the field                                     |
| List  | `role="listbox"`, named by the app (`aria-label`)                                                         | the suggestions are announced as a list with a name, such as "Teammates"                 |
| Item  | `role="option"`, no `aria-selected`                                                                       | each suggestion is read as an option; nothing is remembered as a selection               |
| Root  | a polite status region after its children: "5 suggestions", "No suggestions", then "@alice inserted"      | the count and the insertion are announced without moving focus; `labels` translates them |

- Name the Input with a label (`<label>`, a Field's Label or `aria-label`); a development warning says so when it has none.
- Escape closes the popup without changing the text (WCAG 1.4.13), and a trigger types itself only in the focused field, never as a shortcut on the page (WCAG 2.1.4).
- Screen readers: how VoiceOver, NVDA and JAWS read the field and its suggestions has not been tested by hand.

## Focus order

1. Focus stays in the Input the whole time; the arrows move a highlight in the list, not focus.
2. Nothing in the popup is a Tab stop, and a press on an item keeps focus and the caret in the field.
3. `Tab` moves on to the next element; the blur closes the popup.

## Or something else

| Component                    | Pick it when                                                 |
| ---------------------------- | ------------------------------------------------------------ |
| [Autocomplete](autocomplete) | the whole field is the query and a suggestion fills it       |
| [Combobox](combobox)         | the value must be one of the items and the selection is kept |
| [Tags Input](tags-input)     | each entry is a separate tag, not text inside a sentence     |

## Examples

| Example    | How                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A comment box: `@` lists six teammates by name and handle, and `itemToInsertText` puts in the handle (`@alice`).                      |
| `triggers` | A message box with `trigger` `@` and `#`: `onQueryChange` swaps the `items` between people and channels, and names the List for each. |

## Coming from @base-ui/react

MentionInput takes Combobox's Positioner, so decision 91 applies (`BREAKING.md`, and [Combobox](combobox)'s section): a Positioner written without its Portal renders in place in the browser's top layer instead of throwing "<MentionInput.Portal> is missing". With a Portal nothing changes, and that stays the default.

```tsx
<MentionInput.Root items={people}>
  <MentionInput.Input />
  <MentionInput.Positioner>
    <MentionInput.Popup>
      <MentionInput.List>…</MentionInput.List>
    </MentionInput.Popup>
  </MentionInput.Positioner>
</MentionInput.Root>
```

In Angular, drop the `ng-template` of the Portal and keep the Positioner where it is.

- The Positioner gets `popover="manual"` once the client binds it, and its inline style resets the browser's popover box; the server HTML has no `popover` attribute. Without a Portal the Positioner stays in the document while closed, hidden.
- Escape, an outside press, nesting and focus return are the same as with a Portal: the browser's light dismiss is not used.
- Open a nested popup the same way: a portaled popup opened from an in-place one renders beneath it, and a development warning says so.
- Browsers without `popover` (Safari before 17, Firefox before 125) keep the Positioner in place, `position: fixed` with `z-index: 2147483000`.
- The Popup follows the caret's character in place as it does with a Portal.

## Animation

```css
.Popup {
  transform-origin: var(--transform-origin);
}

@media (prefers-reduced-motion: no-preference) {
  .Popup {
    transition:
      opacity 120ms,
      transform 120ms;
  }
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
  transform: scale(0.96);
}

.Input[data-trigger] {
  border-color: var(--accent);
}
```

The Positioner's anchor is the trigger character, so `--anchor-width` is one character wide: give the Popup its own width. The Input carries `data-trigger` with the active trigger character while a query is open, for a style per trigger.
