# Button

## Intro

A button that can render as another tag or stay focusable while disabled. It keeps button semantics and keyboard activation whatever element it renders.

A button that runs a request takes `clickAction`: an async function called after your click handler with the click event and its details, which carry a `signal`. While its promise is pending, the button gets `data-pending` and `aria-disabled`, stays focusable and ignores further clicks, so a double click runs it once. When it rejects or throws, the button works again and `onActionError` is called with the reason (without it, the browser's reportError gets it). `event.preventDefault()` in the click handler stops the action. In React the action runs inside a Transition (startTransition).

## Pattern

Button

## Keyboard

| Keys             | Does                                                                                          | Part   | Test                                                                                                                        |
| ---------------- | --------------------------------------------------------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------- |
| `Enter`, `Space` | Activates the button with a real click, also when it renders an element other than `<button>` | Button | `src/button/Button.test.tsx` "custom element: applies button semantics and dispatches real clicks from keyboard activation" |
| `Space`          | On an element rendered as a link, activates it without scrolling the page                     | Button | `src/button/Button.test.tsx` "custom link element: Space activates the link without scrolling the page"                     |

## Accessibility

| Part   | Sets                                                                                                  | So that                                                       |
| ------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Button | `role="button"` and `tabindex="0"` when `nativeButton` is off                                         | another element is still read and reached as a button         |
| Button | `disabled`, or `aria-disabled="true"` when it is not a native button or `focusableWhenDisabled` is on | a screen reader says it is unavailable                        |
| Button | keeps focus when disabled with `focusableWhenDisabled`                                                | focus does not jump away while a button shows a loading state |

- A pending button sets `aria-disabled`, not `disabled` or `aria-busy`, so it keeps focus; pending announces nothing.
- A rejected action changes nothing a screen reader reads except that the button is enabled again. Describe the failure in text (WCAG 3.3.1) that assistive technology reads without moving focus (WCAG 4.1.3): call `announce(text, 'assertive')` from [Live Announcer](live-announcer) in `onActionError`. A visible "Saving…" or "Saved" is yours to announce politely.

## Focus order

1. Button is one tab stop. Disabled, it leaves the tab order unless `focusableWhenDisabled` is on.

## Or something else

Pick by what pressing it changes.

| Component        | Pick it when                          |
| ---------------- | ------------------------------------- |
| [Toggle](toggle) | the button stays pressed or unpressed |
| [Switch](switch) | the button turns a setting on or off  |
| [Menu](menu)     | the button opens a list of actions    |

## Examples

| Example   | How                                                                                            |
| --------- | ---------------------------------------------------------------------------------------------- |
| `hero`    | A plain button.                                                                                |
| `loading` | `focusableWhenDisabled` keeps focus on the button while it is disabled during a loading state. |

## Animation

Button has no open or close state to animate; style `data-disabled` directly.
