import { Component } from '@angular/core'
import { Slider } from '@hamur/ui-angular/slider'

@Component({
  selector: 'slider-range-slider-example',
  imports: [Slider],
  template: `
    <div hamurSliderRoot class="slider" [defaultValue]="[25, 45]">
      <div hamurSliderControl class="slider-control">
        <div hamurSliderTrack class="slider-track">
          <div hamurSliderIndicator class="slider-indicator"></div>
          <div hamurSliderThumb [index]="0" aria-label="Minimum value" class="slider-thumb"></div>
          <div hamurSliderThumb [index]="1" aria-label="Maximum value" class="slider-thumb"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
