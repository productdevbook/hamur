# TextareaAutosize

## Intro

A native `textarea` that grows with its text: one line at first, a line more for each line typed, pasted or wrapped, up to `maxRows`, after which it scrolls. `minRows` is the smallest height in rows (1 by default) and `maxRows` the largest (no limit by default). In a browser that supports `field-sizing: content` the browser sizes it, with the bounds written as `min-height` and `max-height` in `lh`; elsewhere the component measures the text in a hidden copy and writes the height. Both give the same height for the same text, and neither writes a width.

It is the Field's control, as Input is: `Field.Label` names it, `Field.Description` and `Field.Error` describe it, and the form gets its text under the Field's `name`. It takes `value` or `defaultValue` with `onValueChange`, and every `textarea` attribute (`placeholder`, `maxlength`, `required`, `readonly`, `wrap`) except `rows`, which it writes itself: the initial text's line count between `minRows` and `maxRows`, so the server markup is already as tall as its hard line breaks. A value set from state is sized before it is painted; a form reset sizes it again once the text is restored. `onHeightChange` is called with the border-box height in pixels after mount and after each change, for a layout that keeps a message list scrolled down. A value written to the element from script fires no event, so call `updateHeight()` through `actionsRef` (in Angular, the directive's template reference) after writing it.

Give it a width, such as `width: 100%`, since the browser path sizes the height only. Set `resize: none` (or `horizontal`): a vertical drag is written over at the next measurement. Use either `minRows` and `maxRows` or your own CSS `min-height` and `max-height`; a prop that is set replaces the CSS bound. Keep the placeholder short: an empty field is as tall as its placeholder. A textarea that should not grow is `<Input render={<textarea />} />`.

## Pattern

A multi-line text input (implicit `role="textbox"` with `aria-multiline` true) whose height follows its text

## Keyboard

TextareaAutosize is a native `<textarea>`; the browser handles its keys. Enter inserts a line break and never submits the form.

## Accessibility

| Part             | Sets                                                                            | So that                                                      |
| ---------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| TextareaAutosize | renders a `<textarea>` with no `role` and no `aria-multiline` attribute         | it is read as the multi-line text field it is                |
| TextareaAutosize | the label, `aria-describedby` and `aria-invalid` of the Field around it         | the textarea is read with its name, hint and error           |
| TextareaAutosize | `rows` from the initial text, then only `height`, `min-height` and `max-height` | it never writes a width, an outline or a padding the app set |

- No live region: a change of height is not announced.
- Text zoom and user text spacing change the line height: the browser path follows at once, the measured path at the next edit or resize, and until then the textarea scrolls.
- Server rendering: `rows` is in the server markup and no inline size; the client's first render is the same.
- Screen readers: read as the native element ("edit, multi line" in NVDA, "edit text" in VoiceOver on macOS).

## Focus order

1. TextareaAutosize is one tab stop.

## Or something else

| Component                     | Pick it when                                                |
| ----------------------------- | ----------------------------------------------------------- |
| [Input](input)                | the text is one line                                        |
| [MentionInput](mention-input) | typing `@` should suggest people or other items in the text |
| [Editable](editable)          | the text is shown as plain text and edited in place         |
| [Field](field)                | the textarea needs a label, a description and an error      |

## Examples

| Example      | How                                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------------------- |
| `hero`       | A message with `minRows` 2 and `maxRows` 6: it grows with each line and scrolls from the seventh.         |
| `controlled` | A bio held by the app, filled and cleared by buttons, with the characters counted in `Field.Description`. |
| `chat`       | A composer that grows to four lines under a message list, kept scrolled down from `onHeightChange`.       |
| `actions`    | A template written to the element from script, sized by `updateHeight()` through `actionsRef`.            |
| `form`       | Required feedback with a default text and `minRows` 3 in a form, a message when it is empty, and a reset. |

## Animation

```css
.TextareaAutosize[data-focused] {
  border-color: oklch(14.5% 0 0deg);
}
.TextareaAutosize[data-invalid] {
  border-color: oklch(57.7% 0.245 27.325deg);
}
```

Nothing animates on its own: the height goes from the old value to the new one in one step. The textarea has Input's data attributes: `data-disabled`, and inside a Field `data-valid`, `data-invalid`, `data-touched`, `data-dirty`, `data-filled` and `data-focused`.
