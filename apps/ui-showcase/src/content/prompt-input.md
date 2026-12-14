# PromptInput

## Intro

The composer of a chat: a `form` (Root) with a growing `textarea` (Input) and a button that sends the message and, while the reply runs, stops it (Submit). Enter sends and Shift+Enter breaks the line (`submitMode="enter"`); `"mod-enter"` sends with Control or Command+Enter and leaves Enter to the line; `"none"` sends only from the Submit; the default `"auto"` is `enter`, and `mod-enter` on a touch screen, whose keyboard has no Shift+Enter. No key sends while an input method composes.

`onSubmit` gets the message (`text` and `files`) and can keep the draft with `eventDetails.cancel()`; otherwise the field is cleared at once. `submitAction` runs the reply: while its promise is pending the status is `submitted`, the Submit turns into a stop button, and a stop aborts the `signal` it gets. If it fails, the text and files come back into an empty field, and the error goes to `onActionError` (or `reportError`). An application that streams on its own passes `status` (`ready`, `submitted`, `streaming`, `error`) and `onStop` instead. `history` lists the user's earlier messages: ArrowUp at the very start of the field recalls them, ArrowDown at the very end walks back to the draft. `stopOnEscape` makes Escape in the field stop the reply. `actionsRef` gives `submit()`, `stop()` and `insertText()`.

The Input is a Textarea Autosize (`minRows`, `maxRows`, `onHeightChange`) and the Field's control, named `message` in the form. A File Upload placed inside the Root adds its files to the message and is emptied once it is sent. A Mention Input can be the Input's `render`. `labels` sets every text the component adds.

## Pattern

A form with a multi-line text field and a submit button that becomes a stop button while a reply is pending

## Keyboard

| Keys                      | Does                                                                                     | Part  | Test                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `Enter`                   | Sends the message, in `enter` mode; never while an input method composes                  | Input | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "sends on Enter, clears the field and announces it"                               |
| `Shift+Enter`             | Inserts a line break                                                                     | Input | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "breaks the line on Shift+Enter and does not send an empty message"                |
| `Control+Enter`, `⌘Enter` | Sends the message, in `mod-enter` mode, where `Enter` inserts a line break               | Input | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "describes the modifier keys in mod-enter mode and nothing in none mode"           |
| `ArrowUp`, `ArrowDown`    | At the start or end of the text, recalls an earlier message or goes back to the draft     | Input | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "recalls earlier messages with ArrowUp at the start and the draft with ArrowDown" |
| `Escape`                  | Stops the reply, with `stopOnEscape`; otherwise left to the page                         | Input | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "stops on Escape only with stopOnEscape"                                          |
| `Enter`, `Space`          | On the Submit: sends, or stops while busy                                                | Submit | `../behavior-tests/src/prompt-input/PromptInput.test.tsx` "turns the Submit into a stop button while streaming and stops on a press"       |

An empty field or a disabled Submit blocks `Enter` without inserting a line break. `ArrowUp` in the middle of the text moves the caret, as in any textarea.

## Accessibility

| Part   | Sets                                                                                                                   | So that                                                                    |
| ------ | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Root   | a native `form`; a polite status region as its last child: "Message sent", "Stopped", "Message not sent", the history | a send, a stop and a failure are heard without moving focus                |
| Input  | a native `textarea` named `message`, `aria-describedby` a visually hidden key description ("Press Enter to send, Shift+Enter for a new line") | the keys that send are read with the field                                 |
| Submit | a native `button`: `type="submit"` to send, `type="button"` to stop; `aria-label` "Send message" or "Stop response" when it has no text | the one button says what a press does now                                  |
| Submit | `aria-disabled` instead of `disabled` while it cannot act                                                              | it keeps its place in the tab order and focus is never lost                |

- Name the Input: a `Field.Label`, a `label` or `aria-label`; the placeholder is not a name.
- A press of the Submit keeps focus in the Input, so a person types the next message at once.
- The reply's own text is the application's: a log with `role="log"`, or announcements of its own, is outside the component. The status region says only what the component did.
- Server rendering: the key description, the status region and the Submit's name are in the server markup; the key description follows the pointer type once the page runs.
- Screen readers: the key description is read as the field's description ("edit, multi line, Press Enter to send" in NVDA); how VoiceOver and JAWS read the stop button's renaming has not been tested by hand.

## Focus order

1. Any parts placed before the Input, such as a File Upload's Trigger.
2. The Input.
3. The Submit, also while it is stopping or disabled.

## Or something else

| Component                              | Pick it when                                                   |
| -------------------------------------- | -------------------------------------------------------------- |
| [TextareaAutosize](textarea-autosize)  | the text is sent by a separate form, with no Enter to send      |
| [MentionInput](mention-input)          | the message suggests people after `@`; render it as the Input   |
| [FileUpload](file-upload)              | files are sent without a message                               |

## Examples

| Example       | How                                                                                                                                         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`        | A chat whose `submitAction` streams a reply word by word and honors the `signal`; the Submit stops it and the sent messages are the `history`. |
| `attachments` | A File Upload inside the Root and `submitMode="mod-enter"`: the files go with the text and are emptied once it is sent.                      |

## Animation

```css
.Submit[data-action='stop'] .SendIcon,
.Submit[data-action='send'] .StopIcon {
  display: none;
}
.Submit[data-disabled] {
  opacity: 0.45;
}
```

Nothing animates on its own. The Root has `data-status`, `data-busy`, `data-empty`, `data-disabled` and `data-pending`; the Submit `data-action` (`send` or `stop`), `data-busy` and `data-disabled`; the Input Textarea Autosize's and Input's attributes.
