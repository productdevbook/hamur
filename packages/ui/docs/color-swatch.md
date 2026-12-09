# Color Swatch

A small square that shows one color, named by it.

## Usage

Pass `color`, any CSS color string, or `null` for none. The swatch is an image named by the color (for example "Dark blue"), draws a checkerboard under a transparent color and has a dashed border while empty. Inside a [Color Picker](/ui/components/color-picker) it shows the picker's color unless `color` is given; the name comes from the headless [Color Swatch](/docs/color-swatch).

## Examples

| Example | Shows                                                       |
| ------- | ----------------------------------------------------------- |
| Default | Four swatches: red, blue, a half transparent blue and none. |

## Notes

shadcn/ui has no Color Swatch, so this item takes Base UI's component ID as its slug. The square is 24px; change its size with `className`.
