# Color Picker

A color area, channel sliders, a wheel and text inputs that edit one color, inline or in a popup.

## Usage

Write the surfaces you want inside `ColorPicker`: `ColorPickerArea` and `ColorPickerChannelSlider` each with their thumb, `ColorPickerWheel` with `ColorPickerWheelThumb`, `ColorPickerInput` for the text, `ColorPickerChannelInput` for one channel, `ColorPickerSwatch`, `ColorPickerValue` and `ColorPickerEyeDropper`. Add a `ColorPickerTrigger` and put the surfaces in `ColorPickerPortal` > `ColorPickerPositioner` > `ColorPickerPopup` to open them in a popup; `ColorPickerClose` closes it. The gradients, the keys, the names read out for a color, the formats and the form value come from the headless [Color Picker](/docs/color-picker).

## Examples

| Example | Shows                                                              |
| ------- | ------------------------------------------------------------------ |
| Default | An area, hue and alpha sliders, a swatch and the hex input inline. |

## Notes

shadcn/ui has no Color Picker, so this item takes Base UI's component ID as its slug and one name per Base UI part. Every thumb is a white ring with a dark outline inside and out, so it reads on any color; the alpha slider and the swatches sit on a checkerboard so a transparent color shows. The popup is [Popover](/ui/components/popover)'s, and Trigger, Close and EyeDropper take [Button](/ui/components/button)'s variants. [Color Swatch](/ui/components/color-swatch) and [Color Swatch Picker](/ui/components/color-swatch-picker) work alone and inside the picker.
