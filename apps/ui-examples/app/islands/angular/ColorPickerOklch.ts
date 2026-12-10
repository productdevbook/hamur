import { Component } from '@angular/core'
import { ColorPicker } from '@hamur/ui-angular/color-picker'

@Component({
  selector: 'color-picker-oklch-example',
  imports: [ColorPicker],
  template: `
    <div
      hamurColorPickerRoot
      class="color-picker"
      aria-label="Brand green"
      colorSpace="oklch"
      gamut="display-p3"
      format="oklch"
      defaultValue="oklch(70% 0.15 150)"
    >
      <div hamurColorPickerArea class="color-picker-area">
        <div hamurColorPickerAreaThumb class="color-picker-thumb"></div>
      </div>
      <div hamurColorPickerChannelSlider channel="hue" class="color-picker-slider">
        <div hamurColorPickerChannelSliderThumb class="color-picker-thumb"></div>
      </div>
      <dl class="color-picker-values">
        <dt>OKLCH</dt>
        <dd><span hamurColorPickerValue class="color-picker-value"></span></dd>
        <dt>Display P3</dt>
        <dd><span hamurColorPickerValue class="color-picker-value" format="display-p3"></span></dd>
      </dl>
    </div>
  `,
})
export default class Example {}
