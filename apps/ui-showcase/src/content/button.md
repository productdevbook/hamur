# Button

## Intro

A button that can render as another tag or stay focusable while disabled. It keeps button semantics and keyboard activation whatever element it renders.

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
