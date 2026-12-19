# ColorSwatchPicker

## Intro

A choice of preset colors. The Root is a radio group and each `Item` is a radio named by its color ("vibrant blue"), or by its `aria-label` when the color stands for a token ("Info"). The checked item is the one whose color equals the value after parsing, so `#F00` checks the item `#ff0000`; the value is the item's `value` string, or `null` when nothing is checked, and each item sets `--color` for its background. The checked item is the group's one Tab stop; the arrows move to the next or previous item and check it, wrapping unless `loopFocus` is false, and `Space` checks the focused item. `onValueChange` reports `item-press`, `keyboard` or `none` (a form reset).

Alone, the Root takes `name`, `form`, `required`, `readOnly` and `disabled`, and a hidden input submits the value, or an empty string for `null`; in a [Field](field) it takes the label, the description and the errors. Inside a [Color Picker](color-picker) it sets the picker's value instead (reason `item-press`), checks the item equal to the picker's color, follows the picker's `readOnly` and `disabled`, and submits nothing of its own. An `Item` with `disabled` is skipped by the arrows.

## Pattern

Radio group (APG, roving tabindex)

## Keyboard

| Keys                      | Does                                                                            | Part | Test                                                                                                                                                 |
| ------------------------- | ------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tab`                     | Moves into the group on the checked item, or the first one when none is checked | Root | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "makes the checked item the tab stop"                                         |
| `ArrowRight`, `ArrowDown` | Moves to the next item and checks it; from the last it wraps to the first       | Item | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "moves and checks with the arrows, wrapping by default, and reports keyboard" |
| `ArrowLeft`, `ArrowUp`    | Moves to the previous item and checks it; in RTL `ArrowLeft` moves forward      | Item | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "mirrors Left and Right in RTL"                                               |
| Arrows at an end          | Stop at the first and last item with `loopFocus={false}`                        | Root | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "does not wrap with loopFocus={false}"                                        |
| `Space`                   | Checks the focused item                                                         | Item | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "checks the focused item with Space, and does nothing on Enter"               |
| `Enter`                   | Nothing: a swatch is a radio, not a button                                      | Item | `../behavior-tests/src/color-swatch-picker/ColorSwatchPicker.test.tsx` "checks the focused item with Space, and does nothing on Enter"               |

## Accessibility

| Part | Sets                                                                                                                                   | So that                                                                |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Root | `role="radiogroup"`, `aria-readonly`, `aria-required`, `aria-disabled`; its name from `Field.Label`, `aria-label` or `aria-labelledby` | the swatches are read as one choice with its name and state            |
| Item | `role="radio"`, `aria-checked`, `aria-label` with the color's name ("vibrant blue", "red, 50% transparent")                            | each swatch says its color, not only shows it                          |
| Item | an `aria-label` of your own wins over the color name                                                                                   | a token name ("Info", "Danger") is read where the color stands for one |
| Item | `aria-disabled` and `tabindex="-1"` on a disabled item                                                                                 | a disabled swatch stays in the group and the arrows skip it            |

- Not colour alone (WCAG 1.4.1): every item has a name, and the example rings the checked swatch and draws a dashed outline on the focused one.
- Target size: the example draws every swatch at 32 by 32 CSS px, above the 24 by 24 of WCAG 2.5.8.
- Screen readers: the pattern is a plain radio group; how VoiceOver, NVDA, JAWS and TalkBack read a generated color name such as "grayish purple" has not been tested by hand.
- Server rendering: the items and their names are rendered on the server; the Tab stop is set once the items have registered after mount.

## Focus order

1. The group is one Tab stop: the checked item, or the first item that is not disabled when nothing is checked. Nothing takes focus on mount, and Tab into the group checks nothing.
2. The arrows move focus to the item they check.
3. A read-only group keeps its Tab stop and checks nothing; a disabled one has none.

## Or something else

| Component                    | Pick it when                              |
| ---------------------------- | ----------------------------------------- |
| [Color Picker](color-picker) | any color can be chosen, not only presets |
| [Radio Group](radio-group)   | the choices are words, not colors         |
| [Color Swatch](color-swatch) | the color is only shown                   |

## Examples

| Example | How                                                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `hero`  | Six design tokens from Danger to Brand, each swatch named by its token, in a group labelled "Accent token", with the chosen token under it.    |
| `form`  | A required picker in a [Field](field) of a [Form](form): Save without a choice shows the Field error, a chosen token submits `accent=#46a758`. |
| `grid`  | Twelve swatches in a grid with `loopFocus={false}` and Yellow `disabled`: the arrows skip Yellow and stop at the last swatch.                  |

## Animation

Color Swatch Picker has no open or close state to animate; transition the checked ring through `data-checked` and `data-unchecked`.
