# Clipboard

## Intro

A button that copies a text, such as a command, a link or a code. `Root` holds the `value`: a string, or a function called once per press, in the click, that returns the text or a promise of it, so a text made at that moment (a new number, a link with a fresh token) is what lands on the clipboard. `Trigger` writes it; `Input` shows it in a read-only field that selects itself on focus, `Value` shows it as text, and `Label` names both. `Indicator` sits inside the Trigger and carries the icon or the text for each status, hidden from screen readers.

The status goes from `idle` to `copying` on a press, then to `copied` or `failed`, and back to `idle` after `timeout` milliseconds (2000; Infinity keeps the result until the next press). Every part has `data-copying`, `data-copied` or `data-failed` while it lasts, so the Indicator's content is picked with CSS. `onStatusChange` reports each change with its reason, and a failed one with why: no clipboard in the browser, a write the browser refused (no permission, an insecure page), a value function that threw or a promise that rejected, or another write error. A status region inside the Root says "Copied" or "Copy failed"; `labels` translate it and the Trigger's "Copy".

## Pattern

A button that copies a text, with the result announced

## Keyboard

Clipboard has no keys of its own. The Trigger is a native button, so `Enter` and `Space` press it; `Tab` reaches the Input, which selects its whole value, and a copy from the keyboard there counts as copied too.

## Accessibility

| Part      | Sets                                                                                                                       | So that                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Trigger   | a `button` of type `button` named by its text, or "Copy" (`labels`) when it has none, followed by the Label                | the name says what is copied and never changes, so focus stays put and nothing is re-read |
| Indicator | `aria-hidden="true"`                                                                                                       | the icon or the word for each status is not read inside the button's name                 |
| Root      | a `div` with no role, and a visually hidden polite, atomic status region as its last child, empty until a result           | "Copied" or "Copy failed" is announced once, without moving focus (WCAG 4.1.3)            |
| Input     | `type="text"`, `readonly`, the value, named by the Label; it selects its value on focus and stays focusable while disabled | the text can be read, selected and copied by hand when the browser refuses the write      |
| Label     | a `label` for the Input, and part of the Trigger's name                                                                    | the field and the button are named by the same visible words                              |
| Value     | a `span` with the value                                                                                                    | a command or a code reads as text in the flow, with the button after it                   |

- Status: the Trigger writes no `aria-pressed`, `aria-live` or `aria-busy`; the result is the region's alone, so it is said once.
- Failure: a browser may refuse the write, for example on a page that is not served over HTTPS or without the permission; the parts then show `data-failed` and the region says "Copy failed", so the failure is never shown by an icon alone (WCAG 1.4.1).
- Disabled: `disabled` disables the Trigger and puts `data-disabled` on every part; `focusableWhenDisabled` keeps it in the Tab order.
- Server rendering: the server writes the Trigger's name and an empty region, and reads no clipboard. In Svelte a Trigger with text is named "Copy" until the page hydrates.
- Screen readers: how VoiceOver, NVDA and JAWS announce the region after a press has not been tested by hand.

## Focus order

1. The Input, when there is one, then the Trigger: each one Tab stop.
2. Focus stays on the Trigger through the press, the result and the return to `idle`.
3. Nothing takes focus on mount or after a result.

## Or something else

| Component        | Pick it when                                                                     |
| ---------------- | -------------------------------------------------------------------------------- |
| [Button](button) | the press does something other than copy a text                                  |
| [Input](input)   | the text is for the person to edit, not to copy                                  |
| [Toast](toast)   | the result of the copy needs a visible message that outlasts the button's status |

## Examples

| Example     | How                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------- |
| `hero`      | An install command in a Value with an icon-only Trigger; the Indicator shows a check while copied, a cross if not.  |
| `link`      | A share link in a read-only Input named by a Label, an icon Trigger, and a line showing each status and its reason. |
| `generated` | A value function that makes a new ticket number on each press; the line shows the number and the status.            |

## Animation

```css
.Indicator[data-copied] .check {
  animation: pop 150ms ease-out;
}
```

Clipboard has no open or close state; each status is a data attribute on every part while it lasts, so a transition on `data-copied` or `data-failed` animates the Indicator's swap.
