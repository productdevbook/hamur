# TokenField

## Intro

A text field in which some runs of the text are tokens: a person, a command, a tag. The caret steps over a token in one press, `Backspace` removes it whole, it copies as its text and it carries a value of your own beside it. The component is experimental: how screen readers and mobile keyboards behave with it has not been tested by hand.

Use the platform when it is enough. Plain text belongs in a `<textarea>` or an `<input>`, which undo, spell check and read without any script; a list of addresses in one box can be `<input type="email" multiple>`. Take TokenField only when a run of the text has to behave as one piece.

The value is a list of segments, `{ type: 'text', text }` and `{ type: 'token', text, kind?, value? }`, held in `value` or `defaultValue` and reported by `onValueChange`. With `items`, a `trigger` (`@` by default, one character or a list, or `null` for the text at the caret) opens a list at the caret, and `itemToToken` says what the picked item becomes. `tokenize` turns typed or pasted text into tokens at a space. A form submits the plain text, or what `getFormValue` returns.

`Input` is an editing `div` whose content the component owns, so nothing may be rendered inside it: style tokens with `[data-token]`, `[data-kind]` and the attributes `getTokenProps` adds. A token cannot hold a button, a menu or a component of yours. The popup parts are `Portal`, `Positioner`, `Popup`, `Arrow`, `List`, `Item`, `Empty`, `Group`, `GroupLabel`, `Collection`, `Row` and `Separator`.

A value that came through the clipboard holds what the clipboard held: treat a token's `value` as untrusted.



## Pattern

Editable text box; with suggestions, a listbox popup (`aria-autocomplete="list"`)

## Keyboard

| Keys                      | Does                                                                 | Part  | Test                                                                                                          |
| ------------------------- | -------------------------------------------------------------------- | ----- | ------------------------------------------------------------------------------------------------------------- |
| `ArrowLeft`, `ArrowRight` | Moves over a token in one step; with `Shift`, selects it             | Input | `../../ui/src/token-field/TokenField.test.tsx` "steps over adjacent tokens with one press each, to both ends" |
| `Backspace`, `Delete`     | Removes a whole token beside the caret                               | Input | `../../ui/src/token-field/TokenField.test.tsx` "removes a whole token with one $name and says so"             |
| `ArrowDown`, `ArrowUp`    | While open, moves the highlight                                      | Input | `../../ui/src/token-field/TokenField.test.tsx` "inserts the highlighted item as a token on Enter and says so" |
| `Enter`                   | While open, puts the highlighted item in place of the query          | Input | `../../ui/src/token-field/TokenField.test.tsx` "inserts the highlighted item as a token on Enter and says so" |
| `Enter`                   | While closed, submits: `onSubmit`, else the form's submit button     | Input | `../../ui/src/token-field/TokenField.test.tsx` "presses the submit button of the form on one line"            |
| `Shift+Enter`             | Breaks the line of a multiline field that has `onSubmit`             | Input | `../../ui/src/token-field/TokenField.test.tsx` "submits with onSubmit, and Shift+Enter breaks the line"       |
| `Escape`                  | Closes the popup; typing on in the same query does not open it again | Input | `../../ui/src/token-field/TokenField.test.tsx` "closes on Escape and keeps that query closed"                 |
| `Tab`                     | Never puts an item in; focus moves on                                | Input | `../../ui/src/token-field/TokenField.test.tsx` "never inserts on Tab and does not prevent it"                 |
| `Control+Z`, `⌘Z`         | Undo; with `Shift`, or `Control+Y`, redo                             | Input | `../../ui/src/token-field/TokenField.test.tsx` "undoes with the platform shortcut"                            |

Nothing is handled while an input method composes, and the field writes nothing to its content until the composition ends.

## Accessibility

| Part  | Sets                                                                                             | So that                                                    |
| ----- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------- |
| Input | `role="textbox"`, with `aria-multiline` and `aria-placeholder`                                   | the field is read as a text field                          |
| Input | on one line with `items`, `role="combobox"` with `aria-expanded`                                 | a single-line field says whether the suggestions are shown |
| Input | with `items`, `aria-autocomplete="list"`, `aria-controls` and `aria-activedescendant` while open | the highlight is read while focus stays in the field       |
| Input | when read-only, `contenteditable="false"`, `tabindex="0"` and `aria-readonly`                    | the content can be read and copied, and not changed        |
| Root  | a polite status region: the number of suggestions, "… inserted", "… removed"                     | changes are announced without moving focus                 |
| Root  | an assertive status region: "…, token" as the caret moves beside one                             | a token is read as one piece                               |

- Name the Input with `aria-label`, `aria-labelledby` or a Field's Label (`nativeLabel` false); a development warning says so when it has none.
- A token is told apart by more than its colour: give it a border, and keep the selected one visible in forced colors.
- Screen readers: how VoiceOver, NVDA, JAWS and TalkBack read the field, its tokens and its suggestions has not been tested by hand.

## Focus order

1. The Input is one tab stop. A token is never focusable.
2. Focus stays in the Input while the list is open; a press on an item keeps focus and caret.
3. `Tab` moves on; the popup closes.

## Or something else

| Component                     | Pick it when                                                          |
| ----------------------------- | --------------------------------------------------------------------- |
| [MentionInput](mention-input) | the value stays plain text in a native field                          |
| [TagsInput](tags-input)       | each entry is a separate tag beside the field, not part of a sentence |
| [Combobox](combobox)          | the value must be one of the items                                    |

## Examples

| Example    | How                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| `hero`     | A prompt box: `@` lists teammates and `/` at the start of a line lists commands, and `itemToToken` gives each its `kind`. |
| `tokenize` | A note whose `#tags` become tokens at a space or on paste, with the tags read from the value.                             |
| `form`     | A required recipient field in a Form that submits the picked handles through `getFormValue`, and resets.                  |

## Animation

The Popup animates as Combobox's does; the field itself has nothing to animate. The placeholder is yours to paint from `data-placeholder`.

```css
.Input[data-empty]::before {
  content: attr(data-placeholder);
  position: absolute;
  pointer-events: none;
}

.Input [data-token] {
  border: 1px solid;
  box-decoration-break: clone;
}

.Popup[data-starting-style],
.Popup[data-ending-style] {
  opacity: 0;
}
```
