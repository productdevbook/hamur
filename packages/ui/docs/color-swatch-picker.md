# Color Swatch Picker

A row of color swatches of which one is checked, such as a palette.

## Usage

Write one `ColorSwatchPickerItem` per color, with `value` the item's color. The checked item gets a ring with a gap and the focused one the radio's focus ring. The radio group, its arrow keys, the names of the colors and the form value come from the headless [Color Swatch Picker](/docs/color-swatch-picker). Inside a [Color Picker](/ui/components/color-picker) it sets the picker's color.

## Examples

| Example | Shows                                          |
| ------- | ---------------------------------------------- |
| Default | Six colors with the blue one checked at first. |

## Notes

shadcn/ui has no Color Swatch Picker, so this item takes Base UI's component ID as its slug and one name per Base UI part. Its items are 24px, drawn over a checkerboard like [Color Swatch](/ui/components/color-swatch).
