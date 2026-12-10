import { Component } from '@angular/core'
import { AngleSlider } from '@hamur/ui-angular/angle-slider'

@Component({
  selector: 'angle-slider-example',
  imports: [AngleSlider],
  template: `
    <div hamurAngleSliderRoot class="angle-slider" [defaultValue]="120">
      <div hamurAngleSliderLabel>Rotation</div>
      <div hamurAngleSliderControl class="angle-slider-control">
        <div hamurAngleSliderIndicator class="angle-slider-indicator"></div>
        @for (value of ticks; track value) {
          <div hamurAngleSliderMarker class="angle-slider-marker" [value]="value"></div>
        }
        <output hamurAngleSliderValue class="angle-slider-value"></output>
        <div hamurAngleSliderThumb class="slider-thumb angle-slider-thumb"></div>
      </div>
    </div>
  `,
})
export default class Example {
  ticks = Array.from({ length: 12 }, (_, index) => index * 30)
}
