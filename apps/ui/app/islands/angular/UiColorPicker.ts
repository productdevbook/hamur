import { Component } from '@angular/core'
import {
  ColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerChannelSlider,
  ColorPickerChannelSliderThumb,
  ColorPickerInput,
  ColorPickerSwatch,
} from '@hamur/ui/angular/color-picker/color-picker'

// shadcn has no Color Picker; the content follows the headless Color Picker's demo.
@Component({
  selector: 'ui-color-picker-demo',
  imports: [
    ColorPicker,
    ColorPickerArea,
    ColorPickerAreaThumb,
    ColorPickerChannelSlider,
    ColorPickerChannelSliderThumb,
    ColorPickerInput,
    ColorPickerSwatch,
  ],
  template: `
    <div uiColorPicker aria-label="Background" defaultValue="#3366ff" class="w-64">
      <div uiColorPickerArea>
        <div uiColorPickerAreaThumb></div>
      </div>
      <div uiColorPickerChannelSlider channel="hue">
        <div uiColorPickerChannelSliderThumb></div>
      </div>
      <div uiColorPickerChannelSlider channel="alpha">
        <div uiColorPickerChannelSliderThumb></div>
      </div>
      <div class="flex items-center gap-2">
        <div uiColorPickerSwatch></div>
        <input uiColorPickerInput aria-label="Hex" />
      </div>
    </div>
  `,
})
export default class Example {}
