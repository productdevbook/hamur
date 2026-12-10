import { Component } from '@angular/core'
import { Slider } from '@hamur/ui-angular/slider'

@Component({
  selector: 'slider-edge-alignment-example',
  imports: [Slider],
  template: `
    <div hamurSliderRoot class="slider" thumbAlignment="edge" [defaultValue]="25">
      <div hamurSliderControl class="slider-control">
        <div hamurSliderTrack class="slider-track">
          <div hamurSliderIndicator class="slider-indicator"></div>
          <div hamurSliderThumb aria-label="Volume" class="slider-thumb"></div>
        </div>
      </div>
    </div>
  `,
})
export default class Example {}
