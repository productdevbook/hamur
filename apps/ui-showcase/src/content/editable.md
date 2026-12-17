# Editable

## Intro

A text shown in place that turns into a field when pressed. `Root` holds the committed text, `value` or `defaultValue`, and calls `onValueChange` once per save with a changed text; `Preview` shows it, or the `placeholder` while it is empty, and `Input` replaces the Preview while editing. `EditTrigger`, `SubmitTrigger` and `CancelTrigger` are optional buttons that edit, save and cancel; the EditTrigger is shown while not editing and the other two while editing.

`activationMode` says what starts an edit from the Preview: a click (the default), a double-click, focus, or nothing but the EditTrigger. Enter saves and Escape cancels; `submitMode` says whether Enter, focus leaving the Root, both or neither saves. Render the Input as a `textarea` for a multiline value: Enter types a line break and Control+Enter or Meta+Enter saves, and `autoResize` sizes it to its text. A save is refused by `cancel()` in `onValueChange`, by `required` with an empty text, or by the Input's own constraints such as `pattern`: the edit stays open with the text, the Input gets `aria-invalid` and `data-rejected`, and the refusal is announced. With a `name`, a hidden input submits the committed text. The draft is `inputValue` with `onInputValueChange`, and the editing state `editing` with `onEditingChange`.

A text that saves to a server takes `valueChangeAction`: an async function called after `onValueChange` with the new text and the same details, plus a `signal`. While its promise is pending, the parts get `data-pending` and the `Preview` shows the new text. When it resolves, the text is kept; when it rejects or throws, the `Preview` and a reopened `Input` show the last confirmed text again and `onActionError` is called with the reason (without it, the browser's reportError gets it). The action runs once per save, never while typing or on a cancel; an edit that is open when a save fails keeps its draft. A change made while one is pending waits for it, and a later change replaces the waiting one. `details.cancel()` in `onValueChange` stops the action. A controlled Editable shows its `value` prop again once nothing is pending, so update your state inside the action. In React the action runs inside a Transition (startTransition).

```tsx
<Editable.Root
  defaultValue={name}
  valueChangeAction={async (next, { signal }) => {
    const response = await fetch('/api/name', {
      method: 'PUT',
      body: JSON.stringify({ name: next }),
      signal,
    })
    if (!response.ok) throw new Error('Could not save.')
  }}
  onActionError={() => setError('Could not save. The name is back to its last saved text.')}
>
  <Editable.Preview />
  <Editable.Input />
</Editable.Root>
```

## Pattern

A button that shows a value and turns into a text field

## Keyboard

| Keys             | Does                                                               | Part          | Test                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Starts an edit, with the text selected                             | Preview       | `../behavior-tests/src/editable/Editable.test.tsx` "$name on the Preview starts an edit, reason trigger-press"                               |
| `Enter`          | Saves the text once, and does not submit the form                  | Input         | `../behavior-tests/src/editable/Editable.test.tsx` "Enter commits once, reason keyboard, and does not submit the form"                       |
| `Control+Enter`  | In a textarea, saves the text; Enter alone types a line break      | Input         | `../behavior-tests/src/editable/Editable.test.tsx` "Enter in a textarea types a line break; Ctrl+Enter commits the text with LF line breaks" |
| `Escape`         | Cancels the edit and restores the text                             | Input         | `../behavior-tests/src/editable/Editable.test.tsx` "Escape restores the value, reason escape-key, calling preventDefault"                    |
| `Tab`            | Leaving the Root saves the text; moving to Save or Cancel does not | Input         | `../behavior-tests/src/editable/Editable.test.tsx` "Tab from the Input to the SubmitTrigger is not a blur"                                   |
| `Enter`, `Space` | Starts an edit                                                     | EditTrigger   | `../behavior-tests/src/editable/Editable.test.tsx` "Enter and Space on the EditTrigger start an edit, reason trigger-press"                  |
| `Enter`, `Space` | Saves the text                                                     | SubmitTrigger | `../behavior-tests/src/editable/Editable.test.tsx` "the SubmitTrigger commits, reason submit-press"                                          |
| `Enter`, `Space` | Cancels the edit and restores the text                             | CancelTrigger | `../behavior-tests/src/editable/Editable.test.tsx` "the CancelTrigger restores the value, reason cancel-press"                               |

## Accessibility

| Part          | Sets                                                                                                                         | So that                                                                                     |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Preview       | a `span` with `role="button"`, named by the Field label and its own text, and described by the Field's description and error | a reader hears "Display name Ada Lovelace, button" and knows a press edits it               |
| Preview       | with `activationMode="none"`, no role and no `tabindex`                                                                      | text that only the EditTrigger edits is read as text, not as a button that does nothing     |
| Input         | an `input` of type `text`, or a `textarea`, named by the Field label; `aria-invalid` while a save is refused                 | the field is read with its label, and a refused save is heard on the field                  |
| EditTrigger   | a `button` named "Edit" and the Field label; while it is shown it is the Tab stop and the Preview is at `tabindex="-1"`      | the component is one Tab stop, and the button says what it edits                            |
| SubmitTrigger | a `button` named "Save" and the Field label; a mousedown on it is prevented                                                  | a press saves without first moving focus out of the Input                                   |
| CancelTrigger | a `button` named "Cancel" and the Field label; a mousedown on it is prevented                                                | a press cancels without first saving on blur                                                |
| Root          | one polite `role="status"` region after the Root, and with a `name` a hidden input with the committed text                   | a refused save is announced ("Not saved", or the Input's own message), and the form gets it |

- Labels: the triggers' names and the refusal announcement come from `labels`, so a translated app passes its own.
- Focus: after Enter, Escape or a trigger, focus returns to the Tab stop, the Preview or the EditTrigger; after a blur it stays where it went. `finalFocus` changes that.
- Target size: the examples keep an empty Preview at least 24 by 24 CSS px and draw the triggers 24 by 24, the minimum of WCAG 2.5.8; the Preview shows a border on hover and a ring on focus.
- Screen readers: starting, saving and cancelling are not announced, since the focus move reads the field or the new text. How VoiceOver, NVDA, JAWS and TalkBack read the Preview and the refusal has not been tested by hand.
- Server rendering: the Preview with its role, `tabindex` and name, and the hidden input, are rendered on the server.
- Pending sets no `aria-busy` and announces nothing, and a pending Editable stays focusable and operable.
- A rejected action rolls the text back, which a screen reader reads as a plain state change. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): render it in the Field's error, or call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. The Preview is the Tab stop, or the EditTrigger when there is one; Tab onto the Preview starts nothing unless `activationMode` is `focus`.
2. While editing, the Input takes focus with its text selected, then Save and Cancel follow it in the Tab order.
3. Focus leaving the Root saves the text, and Enter, Escape and the triggers return focus to the Tab stop.

## Or something else

| Component                | Pick it when                                                          |
| ------------------------ | --------------------------------------------------------------------- |
| [Input](input)           | the text is always a field, as in a form filled in from top to bottom |
| [Field](field)           | a label, a description and errors around any other control            |
| [Tags Input](tags-input) | the value is a list of short texts, each edited as a tag              |
| [Dialog](dialog)         | the edit needs more than one field, or a confirmation                 |

## Examples

| Example     | How                                                                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`      | A display name in a Field with a label and a description: a press, Enter or Space starts an edit, Enter saves and Escape cancels.                      |
| `multiline` | A bio in a `textarea` with `autoResize`: Enter types a line break, Control+Enter or Meta+Enter saves, and the Preview keeps the line breaks.           |
| `triggers`  | A project title with `activationMode="dblclick"`: a double-click or the EditTrigger starts an edit, and the SubmitTrigger and CancelTrigger end it.    |
| `form`      | A username in a Form: `required` refuses an empty save, `cancel()` in `onValueChange` refuses other characters, and the hidden input submits the text. |

## Animation

Editable has nothing to animate: the Input replaces the Preview at once, so the field is focused in the same press. A transition on the Preview's hover, such as a fade of its border, is the app's CSS.
