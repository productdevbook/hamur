# Toggle

## Intro

A two-state button that can be on or off. It is a native `<button>` that stays pressed, alone or inside a ToggleGroup.

## Pattern

Toggle button

## Keyboard

Toggle has no keys of its own; as a native `<button>` it takes `Enter` and `Space` from the browser.

## Accessibility

| Part   | Sets                                            | So that                                     |
| ------ | ----------------------------------------------- | ------------------------------------------- |
| Toggle | `aria-pressed` from `pressed`                   | a screen reader says whether it is on       |
| Toggle | renders a `<button>` while `nativeButton` is on | it is reached and activated like any button |

## Focus order

1. Toggle is one tab stop; inside a ToggleGroup the group decides which toggle takes it.

## Or something else

Pick by what the state means.

| Component                   | Pick it when                                     |
| --------------------------- | ------------------------------------------------ |
| [Switch](switch)            | the control turns a setting on or off right away |
| [Checkbox](checkbox)        | the choice is part of a form                     |
| [ToggleGroup](toggle-group) | several toggles share one value                  |

## Examples

| Example | How                                                                    |
| ------- | ---------------------------------------------------------------------- |
| `hero`  | A "Favorite" icon button with an `aria-label` that fills when pressed. |

## Animation

Toggle has no open or close state to animate; style `data-pressed` and `data-disabled` directly.
