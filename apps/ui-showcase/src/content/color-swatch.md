# ColorSwatch

## Intro

One color, shown and named. The Root is an image (`role="img"`) named by the color: a generated name such as "blue", "dark blue" or "vibrant yellow", with how transparent it is ("red, 50% transparent"), or "No color" for `null`. `color` takes any CSS color string, and two strings that parse to the same color get the same name. The Root sets `--color` and `--color-opaque` for the background you draw, `data-transparent` below alpha 1 and `data-empty` for `null`. `labels` changes the words and `locale` the numbers in them; `getColorName` replaces the generated name, and an `aria-label` or `aria-labelledby` wins over both. Inside a [Color Picker](color-picker) the Root shows the picker's color unless it has its own `color`; the picker's Swatch part is the same component.

## Pattern

Image (`role="img"`) with a text alternative

## Keyboard

Color Swatch takes no focus and has no keys of its own.

## Accessibility

| Part | Sets                                                                                                                      | So that                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Root | `role="img"` and `aria-label` with the color's name, unless it has `aria-label` or `aria-labelledby`; no role description | the color is read as words, once, and not skipped as decoration |
| Root | "No color" (`labels.noColor`) and `data-empty` for `null`                                                                 | an empty value is said, not shown as a blank square             |

- Not colour alone (WCAG 1.4.1): the name says the color, and a transparent color says how transparent it is. The example draws transparency over a checkerboard and `null` as a struck-out square.
- Text next to the swatch: the example's captions ("#6699cc", "Red at 50%", "None") are plain text; the swatch's name says the color in words, so the two do not repeat each other.

## Focus order

1. Color Swatch is not focusable; focus passes over it.

## Or something else

| Component                                  | Pick it when                               |
| ------------------------------------------ | ------------------------------------------ |
| [Color Swatch Picker](color-swatch-picker) | the reader chooses one of several swatches |
| [Color Picker](color-picker)               | the reader edits the color                 |

## Examples

| Example  | How                                                                                                                                  |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `hero`   | Three swatches: `#6699cc` named "blue", a red at 50% named "red, 50% transparent", and `null` named "No color".                      |
| `labels` | `labels` words the names: `colorBlue` as "sky", a `transparentColorName` template ("red, 50% see-through") and "Not set" for `null`. |

## Animation

Color Swatch has no open or close state to animate; transition the background that reads `--color`.
