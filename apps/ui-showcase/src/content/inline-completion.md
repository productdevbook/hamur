# InlineCompletion

## Intro

A suggestion shown as ghost text after the caret of a text field: the app continues what is typed, and the person takes all of it, takes one word, or types on. The value of the field does not change until the suggestion is accepted, and an accept can be undone. The Root holds the state, the Input is a Textarea Autosize, the Ghost draws the suggestion, and the Accept takes it on a touch screen, whose keyboard has no Tab.

`suggestionAction` gets `{ value }` and a `signal`, and returns the text to offer or a promise of it. It runs once typing has paused for `delay` (300 ms), from `minLength` characters on (1), and the signal is aborted when the text or the caret changes. A result for text that is no longer there is dropped, and a failure shows nothing. Changing `suggestionAction` does not abort a request, removing it does. Pass `suggestion` with `onSuggestionChange` instead to stream it or to ask on your own schedule. `onAccept` and `onDismiss` can be canceled, `actionsRef` gives `accept(unit)`, `dismiss()` and `request()`, and `labels` sets every text.

A suggestion is shown only while the focused field has a collapsed caret at the end of its text. It is hidden while an input method composes (except on Android, whose keyboards compose every word), while the field is read-only, is a password or has an open popup, and while `disabled` is set. No text of a password reaches `suggestionAction`. A `defaultSuggestion` waits for the caret to come to the end of the text. Typing the next characters of the suggestion keeps the rest without another request. After an accept or a dismissal nothing is asked for until more is typed, a suggestion never goes past `maxlength`, and one of spaces alone is not shown.

For one line, render the Input as an `<input>`: it is not sized, and the suggestion is cut at the first line break and clipped at the box. Inside the Root, a `PromptInput.Input` takes the place of `InlineCompletion.Input`.

The component calls no model: the app does. You may not need it at all. A closed list of choices is an [Autocomplete](autocomplete) or a native `<datalist>`, and if the browser's own writing suggestions are enough, a plain `<textarea>` already has them where the browser offers them; the Input turns them off with `writingsuggestions="false"` so the two do not fight over the field.



## Pattern

A multi-line or single-line text field with a suggestion announced through a status region. ARIA has no pattern for ghost text, and `aria-autocomplete="inline"` is not set, since a suggestion is neither selected nor taken on blur.

## Keyboard

Only while a suggestion is shown, no input method composes and no other handler took the key. Otherwise every key is the field's.

| Keys | Does | Part | Test |
| ---- | ---- | ---- | ---- |
| `Tab` | Accepts the whole suggestion; the next `Tab` moves focus, as does one whose `onAccept` is canceled | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "accepts with Tab once and keeps focus, and the next Tab leaves" |
| `ArrowRight` | Accepts the whole suggestion; `ArrowLeft` in a right-to-left field | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "accepts with $forward in $dir" |
| `Control+ArrowRight`, `⌘ArrowRight` | Accepts the next word, mirrored right to left | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "accepts word by word until nothing is left, without another request" |
| `Escape` | Dismisses the suggestion and goes no further, so a Dialog around the field stays open | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "closes only the suggestion with Escape in a Dialog, then the Dialog" |
| `Shift+Tab` | Moves focus back, as always | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "moves focus with Shift+Tab while a suggestion is shown" |
| `Enter` | Left to the field: it breaks the line or sends the typed text only | Input | `../../ui/src/inline-completion/InlineCompletion.test.tsx` "leaves Enter and every modified key to the field" |

## Accessibility

| Part | Sets | So that |
| ---- | ---- | ------- |
| Input | a native `textarea` or `input`, `aria-describedby` a visually hidden key hint, `writingsuggestions="false"` | the keys are known before the first suggestion and one ghost text shows |
| Ghost | `aria-hidden="true"` | the suggestion is not read as part of the value |
| Root | a polite status region as its last child | a suggestion is heard after `announceDelay` (1000 ms), once, and typing cancels it |
| Accept | `type="button"`, `tabindex="-1"`, `aria-label` when it has no text | it has a name and adds no tab stop; keyboard users have `Tab` |

- Name the Input with a `Field.Label`, a `label` or `aria-label`; the placeholder is not a name.
- Give the Ghost a color with 4.5:1 contrast against the field, and `GrayText` under `forced-colors`.
- Make the Accept at least 24 by 24 CSS pixels. A press keeps focus in the field, so the on-screen keyboard stays up.
- `Tab` is taken at most once: a new suggestion is asked for only after more typing, so it never traps focus.
- How NVDA, JAWS and VoiceOver handle the keys and the announcements has not been tested by hand, and neither have Japanese, Chinese and Korean input or the keyboards of iOS and Android.

## Focus order

1. The Input. Focus never leaves it for a suggestion; the Accept is not a tab stop.

## Or something else

| Component | Pick it when |
| --------- | ------------ |
| [Autocomplete](autocomplete) | the text is one of a list of choices, or completes to one |
| [MentionInput](mention-input) | typing `@` should suggest people or other items |
| [PromptInput](prompt-input) | a composer that sends with Enter, with or without suggestions inside it |
| [TextareaAutosize](textarea-autosize) | the field only has to grow with its text |

## Examples

| Example | How |
| ------- | --- |
| `hero` | A reply in a Field whose `suggestionAction` completes a few stock sentences, with an Accept for touch screens. |
| `streaming` | A controlled `suggestion` that the app streams in word by word and clears when the component says it no longer applies. |
| `promptInput` | A `PromptInput.Input` inside the Root: Tab takes the suggestion and Enter sends the typed text. |

## Animation

Nothing animates. The Root, the Input, the Ghost and the Accept have `data-suggestion` while a suggestion is shown, and the Root `data-pending` while `suggestionAction` runs. The Root also carries `--inline-completion-caret-x`, `--inline-completion-caret-y` and `--inline-completion-caret-height` while one is shown, to place an Accept near the caret.

```css
.Ghost {
  color: var(--muted);
}
.Accept[hidden] {
  display: none;
}
@media (pointer: fine) {
  .Accept {
    display: none;
  }
}
@media (forced-colors: active) {
  .Ghost {
    color: GrayText;
  }
}
```
