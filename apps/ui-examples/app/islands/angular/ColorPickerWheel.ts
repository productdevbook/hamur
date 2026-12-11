import { Component } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'

@Component({
  selector: 'color-picker-wheel-example',
  imports: [ColorPicker],
  template: `
    <div hamurColorPickerRoot class="color-picker" aria-label="Highlight" defaultValue="#6699cc">
      <div hamurColorPickerWheel class="color-picker-wheel">
        <div hamurColorPickerWheelThumb class="color-picker-thumb color-picker-wheel-thumb"></div>
      </div>
      <div class="color-picker-row">
        <div hamurColorPickerSwatch class="color-swatch"></div>
        <span hamurColorPickerValue class="color-picker-value"></span>
      </div>
    </div>
  `,
})
export default class Example {}
