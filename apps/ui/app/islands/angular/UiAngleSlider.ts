import { Component } from '@angular/core'
import {
  AngleSlider,
  AngleSliderControl,
  AngleSliderIndicator,
  AngleSliderLabel,
  AngleSliderMarker,
  AngleSliderThumb,
  AngleSliderValue,
} from '@hamur/ui/angular/angle-slider/angle-slider'

@Component({
  selector: 'ui-angle-slider-demo',
  imports: [
    AngleSlider,
    AngleSliderControl,
    AngleSliderIndicator,
    AngleSliderLabel,
    AngleSliderMarker,
    AngleSliderThumb,
    AngleSliderValue,
  ],
  template: `
    <div uiAngleSlider [defaultValue]="120">
      <div uiAngleSliderLabel>Rotation</div>
      <div uiAngleSliderControl>
        <div uiAngleSliderIndicator></div>
        @for (value of ticks; track value) {
          <div uiAngleSliderMarker [value]="value"></div>
        }
        <output uiAngleSliderValue></output>
        <div uiAngleSliderThumb></div>
      </div>
    </div>
  `,
})
export default class Example {
  ticks = Array.from({ length: 12 }, (_, index) => index * 30)
}
