import { Component } from '@angular/core'
import {
  ColorSwatchPicker,
  ColorSwatchPickerItem,
} from '@hamur/ui/angular/color-swatch-picker/color-swatch-picker'

// shadcn has no Color Swatch Picker; the content follows the headless Color Swatch Picker's demo.
@Component({
  selector: 'ui-color-swatch-picker-demo',
  imports: [ColorSwatchPicker, ColorSwatchPickerItem],
  template: `
    <div uiColorSwatchPicker aria-label="Palette" defaultValue="#3366ff">
      @for (color of colors; track color) {
        <span uiColorSwatchPickerItem [value]="color"></span>
      }
    </div>
  `,
})
export default class Example {
  colors = ['#ef4444', '#f59e0b', '#22c55e', '#3366ff', '#8b5cf6', '#ec4899']
}
